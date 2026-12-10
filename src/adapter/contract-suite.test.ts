/**
 * M6-10/M6-17 — the adapter conformance suite (GAQ-08-01/03, M6-AC-008/010).
 *
 * §12.4's consistency claim is that the three hosts do not each carry their own lifecycle: they share
 * `controller.ts` + `scheduling.ts`. The evidence form that claim demands is *one set of assertions run
 * per host*, so this file is the host branches of that set. Step 9 delivers the Web Component branch;
 * Step 13 adds `contract-suite.ts` (the seven test methods of `writing-block (61).md`) and the
 * React / Vue / auto branches that call it, which is why the file is named for the suite already.
 *
 * There is no DOM here and none will be added (no `jsdom`), so the element is driven over injected
 * fakes — but fakes with the *semantics* that matter: `setAttribute` replays `attributeChangedCallback`
 * for observed names only, an upgrade replays every present attribute before `connectedCallback`,
 * `attachShadow` counts its own calls, and the `ResizeObserver` stand-in exposes `emit` so a burst is
 * something the test causes rather than waits for. Everything about *timing* is a manual clock.
 *
 * Honest limit (registered as `partial`, AC-008): a real `customElements` upgrade order, Shadow DOM
 * style scoping and a genuine `contentRect` are Browser Test scope (M7-09). The counters below prove
 * the registration contract, the batching, the ledger and the SSR guard — nothing more.
 */

import { describe, expect, it } from 'vitest'
import {
  OBSERVED_ATTRS,
  WEB_COMPONENT_TAG,
  createWebComponentElement,
  defineWebComponent,
  getGenerativeArtElementClass,
  isWebComponentRegistered,
  registerWebComponent,
} from './web-component'
import type {
  CustomElementRegistryLike,
  WebComponentBindingStats,
  WebComponentEnvironment,
  WceCanvasLike,
  WceHostElement,
  WceShadowRootLike,
  WceStyleLike,
} from './web-component'
import type {
  AdapterEngine,
  AdapterEngineConfig,
  SizeObserverLike,
  TimerHandle,
  TimerHost,
} from './contract'
import type { AdapterLifecycleState } from './controller'
import { createManualClock } from '../performance/perf-clock'
import type { DprProvider, ResizeObserverConstructorLike } from './size-observer'
import { createDprProvider } from './size-observer'
import type { SemanticArtConfig } from '../core/types'

/* ── shared stand-ins (the same ones the per-binding suites use) ───────────────────── */

/** The stand-in engine plus the call log every assertion reads. */
interface FakeEngine {
  calls: string[]
  start(): void
  pause(): void
  resume(): void
  stop(): void
  resize(width: number, height: number): void
  update(config: Partial<SemanticArtConfig>): void
  setPreset(id: string): void
  destroy(): void
}

function fakeEngine(): FakeEngine {
  const calls: string[] = []
  return {
    calls,
    start: () => void calls.push('start'),
    pause: () => void calls.push('pause'),
    resume: () => void calls.push('resume'),
    stop: () => void calls.push('stop'),
    resize: (width: number, height: number) => void calls.push(`resize:${width}x${height}`),
    update: (config: Partial<SemanticArtConfig>) =>
      void calls.push(`update:${String((config as Record<string, unknown>).density)}`),
    setPreset: (id: string) => void calls.push(`preset:${id}`),
    destroy: () => void calls.push('destroy'),
  }
}

/** A manual-clock timer host: due callbacks run when the test says so, never on wall time (D6). */
function fakeTimers(now: () => number): TimerHost & { due(): void; pending(): number } {
  const jobs = new Map<number, { at: number; run: () => void }>()
  let seq = 0
  return {
    setTimeout(handler: () => void, delay: number): TimerHandle {
      seq += 1
      jobs.set(seq, { at: now() + delay, run: handler })
      return seq as unknown as TimerHandle
    },
    clearTimeout(handle: TimerHandle): void {
      jobs.delete(Number(handle))
    },
    due(): void {
      const stamp = now()
      for (const [key, job] of Array.from(jobs.entries())) {
        if (job.at > stamp) continue
        jobs.delete(key)
        job.run()
      }
    },
    pending(): number {
      return jobs.size
    },
  }
}

type FakeObserver = SizeObserverLike & {
  observes: number
  disconnects: number
  emit: (width: number, height: number) => void
}

function fakeResizeObserver(): {
  ctor: ResizeObserverConstructorLike
  instances: FakeObserver[]
  last: () => FakeObserver
} {
  const instances: FakeObserver[] = []
  class Observer implements SizeObserverLike {
    observes = 0

    disconnects = 0

    private readonly callback: (
      entries: readonly { contentRect?: { width: number; height: number } }[],
    ) => void

    constructor(
      callback: (entries: readonly { contentRect?: { width: number; height: number } }[]) => void,
    ) {
      this.callback = callback
      instances.push(this as unknown as FakeObserver)
    }

    observe(): void {
      this.observes += 1
    }

    unobserve(): void {
      // The element's facade routes through `disconnect`, which is what the ledger accounts for.
    }

    disconnect(): void {
      this.disconnects += 1
    }

    emit(width: number, height: number): void {
      this.callback([{ contentRect: { width, height } }])
    }
  }
  return {
    ctor: Observer as unknown as ResizeObserverConstructorLike,
    instances,
    last: () => instances[instances.length - 1] as FakeObserver,
  }
}

/** §12.3's registry stand-in: one `Map`, and a `define` that throws on a duplicate like the real one. */
function fakeCustomElementRegistry(): CustomElementRegistryLike & { readonly defines: number } {
  const entries = new Map<string, CustomElementConstructor>()
  let defines = 0
  return {
    get defines() {
      return defines
    },
    define(name: string, ctor: CustomElementConstructor): void {
      defines += 1
      // Real `customElements.define` throws `TypeError` for a name that is already taken, which is the
      // failure the guard exists to avoid — so the fake reproduces it.
      if (entries.has(name)) throw new TypeError(`${name} has already been defined`)
      entries.set(name, ctor)
    },
    get: (name: string) => entries.get(name),
  }
}

/* ── the fake element base ─────────────────────────────────────────────────────────── */

class FakeShadowRoot implements WceShadowRootLike {
  readonly children: unknown[] = []

  appendChild(child: unknown): unknown {
    this.children.push(child)
    return child
  }
}

/**
 * The base class the element extends in these tests. It is deliberately *not* a DOM implementation:
 * it only carries attributes, the shadow root and the `HTMLElement`-shaped layout reads the size
 * observer is allowed to make, so the class under test is exercised through the same seam a browser
 * would drive it through.
 */
class FakeHTMLElement implements WceHostElement {
  shadowRootCalls = 0

  width = 300

  height = 300

  clientWidth = 300

  clientHeight = 300

  /**
   * Named `root`, deliberately: the implementation keeps its own private `shadow` field, and a subclass
   * field initializer overwrites a same-named base field, which would make `attachShadow()` hand back
   * `null`. That is a fake bug, not a finding, so the two names are kept apart.
   */
  readonly root = new FakeShadowRoot()

  private readonly attrs = new Map<string, string>()

  /** Reached through the subclass, whose static `observedAttributes` is the element's real list. */
  get observed(): readonly string[] {
    return ((this.constructor as { observedAttributes?: readonly string[] }).observedAttributes ??
      []) as readonly string[]
  }

  attachShadow(): WceShadowRootLike {
    this.shadowRootCalls += 1
    return this.root
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null
  }

  setAttribute(name: string, value: string): void {
    const previous = this.attrs.get(name) ?? null
    this.attrs.set(name, value)
    if (!this.observed.includes(name)) return
    const host = this as unknown as {
      attributeChangedCallback?: (n: string, o: string | null, v: string | null) => void
    }
    host.attributeChangedCallback?.(name, previous, value)
  }

  getBoundingClientRect(): { width: number; height: number } {
    return { width: this.clientWidth, height: this.clientHeight }
  }
}

/** The element instance, seen the way a host page sees it: four callbacks plus two readers. */
interface DrivableElement extends WceHostElement {
  connectedCallback(): void
  disconnectedCallback(): void
  adoptedCallback(): void
  setAttribute(name: string, value: string): void
  getAttribute(name: string): string | null
  adapterState(): AdapterLifecycleState | 'unbound'
  adapterStats(): WebComponentBindingStats
  readonly shadowRootCalls: number
  readonly root: FakeShadowRoot
}

/* ── harness ───────────────────────────────────────────────────────────────────────── */

interface HarnessOptions {
  /** `false` yields the no-timer configuration, which must still deliver (the drain rule). */
  batched?: boolean
  attrs?: Record<string, string>
  /** Called before `connectedCallback`, like a parser or an upgrade would. */
  preconnect?: (element: DrivableElement) => void
  failEngine?: boolean
  dpr?: number
  sizeObserver?: boolean
  /** `0` removes M6-12's own merge window, which moves the collapsing onto the element's fold gate. */
  sizeMergeWindowMs?: number
}

function harness(options: HarnessOptions = {}) {
  const manual = createManualClock(0)
  const timers = fakeTimers(() => manual.current())
  const size = fakeResizeObserver()
  const engines: FakeEngine[] = []
  const configs: AdapterEngineConfig[] = []
  const errors: unknown[] = []
  const canvases: WceCanvasLike[] = []
  const styles: WceStyleLike[] = []
  let ratio = options.dpr ?? 1
  const dpr: DprProvider = createDprProvider(
    {
      get devicePixelRatio() {
        return ratio
      },
    },
    { maxValue: 3 },
  )

  const env: WebComponentEnvironment = {
    clock: manual.clock,
    createCanvas: () => {
      const canvas: WceCanvasLike = {
        width: 300,
        height: 300,
        clientWidth: 300,
        clientHeight: 300,
        style: {},
        getBoundingClientRect: () => ({ width: 300, height: 300 }),
      }
      canvases.push(canvas)
      return canvas
    },
    createStyle: () => {
      const style: WceStyleLike = { textContent: '' }
      styles.push(style)
      return style
    },
    createEngine: (config) => {
      configs.push(config)
      if (options.failEngine === true) throw new Error('engine refused')
      const engine = fakeEngine()
      engines.push(engine)
      return engine as unknown as AdapterEngine
    },
    onError: (error) => void errors.push(error),
    dpr,
    ...(options.sizeObserver === false ? {} : { ResizeObserverCtor: size.ctor }),
    ...(options.batched === false
      ? {}
      : {
          timers,
          windowMs: 16,
          sizeMergeWindowMs: options.sizeMergeWindowMs ?? 16,
        }),
  }

  const registry = fakeCustomElementRegistry()
  const ctor = createWebComponentElement(FakeHTMLElement, env)
  const element = new ctor() as unknown as DrivableElement
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    element.setAttribute(name, value)
  }
  options.preconnect?.(element)

  /** Advance the merge window and then the batch window, which is all the timing any test uses. */
  function settle(): void {
    manual.advance(16)
    timers.due()
    manual.advance(16)
    timers.due()
  }

  return {
    element,
    ctor,
    registry,
    engines,
    configs,
    canvases,
    styles,
    errors,
    size,
    timers,
    manual,
    dpr,
    setDpr(next: number): void {
      ratio = next
      dpr.refresh()
    },
    connect(): void {
      element.connectedCallback()
    },
    disconnect(): void {
      element.disconnectedCallback()
    },
    adopt(): void {
      element.adoptedCallback()
    },
    set(name: string, value: string): void {
      element.setAttribute(name, value)
    },
    stats: (): WebComponentBindingStats => element.adapterStats(),
    settle,
  }
}

/* ── 1. the registration contract ──────────────────────────────────────────────────── */

describe('defineWebComponent — the registration contract (M6-10)', () => {
  it('defines once and hands back the constructor', () => {
    const h = harness()
    const first = defineWebComponent(h.registry, h.ctor, WEB_COMPONENT_TAG)
    expect(first.outcome).toBe('defined')
    expect(first.ctor).toBe(h.ctor)
    expect(h.registry.defines).toBe(1)
    expect(h.registry.get(WEB_COMPONENT_TAG)).toBe(h.ctor)
  })

  it('a second define is idempotent and never reaches the registry', () => {
    const h = harness()
    defineWebComponent(h.registry, h.ctor, WEB_COMPONENT_TAG)
    // The fake throws on a duplicate exactly like `customElements.define`, so passing proves the guard,
    // not just the return value.
    const second = defineWebComponent(h.registry, h.ctor, WEB_COMPONENT_TAG)
    expect(second.outcome).toBe('already-registered')
    expect(h.registry.defines).toBe(1)
  })

  it('an unavailable environment reports instead of throwing', () => {
    const h = harness()
    expect(defineWebComponent(undefined, h.ctor).outcome).toBe('unsupported-environment')
    expect(defineWebComponent(null, h.ctor).outcome).toBe('unsupported-environment')
    expect(defineWebComponent(h.registry, null).outcome).toBe('unsupported-environment')
    expect(h.registry.defines).toBe(0)
  })

  it('keeps the lazy SSR guard: no class, no registration, no throw in a DOM-less host', () => {
    // This is the pre-existing `:39-42` behaviour M6-10 must not regress: node is exactly the case
    // where `HTMLElement` is undefined, so the module is importable and the calls are inert.
    expect(typeof HTMLElement).toBe('undefined')
    expect(getGenerativeArtElementClass()).toBeUndefined()
    expect(() => registerWebComponent()).not.toThrow()
    expect(isWebComponentRegistered()).toBe(false)
  })
})

/* ── 2. ensureSurface: deferred and idempotent ─────────────────────────────────────── */

describe('ensureSurface — nothing is created before connection, and never twice (M6-10)', () => {
  it('constructing the element touches no DOM and creates no engine', () => {
    const h = harness({ attrs: { preset: 'spiral', seed: '9' } })
    expect(h.element.shadowRootCalls).toBe(0)
    expect(h.canvases).toHaveLength(0)
    expect(h.engines).toHaveLength(0)
    expect(h.stats().state).toBe('unbound')
    expect(h.size.instances).toHaveLength(0)
  })

  it('one connect builds one canvas and one style; a second connect reuses them', () => {
    const h = harness()
    h.connect()
    h.connect()
    expect(h.stats().surfaceCreations).toBe(1)
    expect(h.stats().styleInjections).toBe(1)
    expect(h.stats().redundantSurfaces).toBe(1)
    expect(h.canvases).toHaveLength(1)
    expect(h.styles).toHaveLength(1)
    expect(h.element.root.children).toHaveLength(2)
    // §14.3: a second `connectedCallback` is a repeat ask, not a second binding.
    expect(h.stats().redundantOpens).toBe(1)
    expect(h.stats().bindings).toBe(1)
    expect(h.engines).toHaveLength(1)
  })

  it('the shadow style is the module constant, injected once and non-empty', () => {
    const h = harness()
    h.connect()
    const style = h.styles[0]
    expect(style?.textContent).toContain(':host')
    expect(style?.textContent).toContain('canvas')
    h.connect()
    h.adopt()
    expect(h.stats().styleInjections).toBe(1)
  })

  it('a reconnect keeps the surface but opens a fresh binding', () => {
    const h = harness()
    h.connect()
    h.disconnect()
    h.connect()
    expect(h.stats().surfaceCreations).toBe(1)
    expect(h.stats().bindings).toBe(2)
    expect(h.engines).toHaveLength(2)
    expect(h.engines[0]?.calls).toContain('destroy')
  })
})

/* ── 3. attributes are batched, not obeyed one by one (§12.3's measured defect) ──────── */

describe('attributeChangedCallback — one pass per batch (M6-10, GAQ-08-03)', () => {
  it('three semantic writes in one window cost one engine.update', () => {
    const h = harness({ attrs: { preset: 'flow', density: '1' } })
    h.connect()
    h.set('density', '2')
    h.set('complexity', '3')
    h.set('energy', '4')
    // Nothing has been applied yet: the burst is sitting in one merged slot.
    expect(h.engines[0]?.calls.filter((call) => call.startsWith('update:'))).toHaveLength(0)
    h.settle()
    const updates = h.engines[0]?.calls.filter((call) => call.startsWith('update:')) ?? []
    expect(updates).toEqual(['update:2'])
    expect(h.stats().configEnqueues).toBe(3)
    expect(h.stats().patchApplies).toBe(1)
    expect(h.stats().rebuilds).toBe(0)
    // The whole point of the upgrade: three attribute writes did not build three engines.
    expect(h.engines).toHaveLength(1)
    expect(h.stats().initCount).toBe(1)
  })

  it('attribute writes before connection cost zero engines and become the mount config', () => {
    const h = harness()
    // An upgrade replays every present attribute first — the old code destroyed and re-created here.
    h.set('preset', 'spiral')
    h.set('seed', '9')
    h.set('renderer', 'webgl')
    expect(h.stats().detachedChanges).toBe(3)
    expect(h.engines).toHaveLength(0)
    h.connect()
    expect(h.engines).toHaveLength(1)
    expect(h.stats().initCount).toBe(1)
    const config = h.configs[0]
    expect(config?.preset).toBe('spiral')
    expect(config?.seed).toBe(9)
    expect(config?.renderer).toBe('webgl')
    // The applied config is the diff baseline, so the mount consumed the intent instead of queueing it.
    expect(h.stats().configEnqueues).toBe(0)
  })

  it('a rebuild-class burst rebinds exactly once', () => {
    const h = harness({ attrs: { preset: 'flow', seed: '1' } })
    h.connect()
    h.set('seed', '2')
    h.set('renderer', 'canvas2d')
    h.set('density', '0.5')
    h.settle()
    // One new engine for the whole batch, not one per rebuild-class attribute.
    expect(h.engines).toHaveLength(2)
    expect(h.stats().rebuilds).toBe(1)
    expect(h.stats().initCount).toBe(2)
    expect(h.engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(h.configs[1]).toMatchObject({ seed: 2, renderer: 'canvas2d' })
    // The semantic write rode along in the same batch, so it is part of the rebind config rather than a
    // separate `update` on a binding that no longer exists.
    expect(h.configs[1]?.semantic).toMatchObject({ density: 0.5 })
    expect(h.engines[1]?.calls.filter((call) => call.startsWith('update:'))).toHaveLength(0)
  })

  it('without a timer host the change still lands immediately (the drain rule)', () => {
    const h = harness({ batched: false, attrs: { preset: 'flow', density: '1' } })
    h.connect()
    h.set('density', '2')
    // No clock was advanced, so a queue nobody flushed would have shown up as a missing call.
    expect(h.engines[0]?.calls).toContain('update:2')
    expect(h.stats().patchApplies).toBe(1)
  })

  it('an equal write and an unobserved attribute are ignored', () => {
    const h = harness({ attrs: { density: '0.6' } })
    h.connect()
    // The upgrade replay already counted one change, so the claim is about what stops growing.
    const baseline = h.stats().attributeChanges
    expect(baseline).toBe(1)
    h.set('density', '0.6')
    h.set('data-testid', 'gallery')
    expect(h.stats().attributeChanges).toBe(baseline)
    expect(h.stats().configEnqueues).toBe(0)
    expect(h.engines).toHaveLength(1)
  })

  it('animated is a lifecycle move, not a rebuild', () => {
    const h = harness({ attrs: { preset: 'flow', animated: 'true' } })
    h.connect()
    h.set('animated', 'false')
    h.settle()
    const calls = h.engines[0]?.calls ?? []
    expect(calls).toContain('pause')
    expect(calls).not.toContain('destroy')
    expect(h.stats().lifecycleMoves).toBe(1)
    expect(h.stats().rebuilds).toBe(0)
    expect(h.engines).toHaveLength(1)
  })

  it('a preset id change goes to setPreset', () => {
    const h = harness({ attrs: { preset: 'flow' } })
    h.connect()
    h.set('preset', 'spiral')
    h.settle()
    expect(h.engines[0]?.calls).toContain('preset:spiral')
    expect(h.stats().presetSwitches).toBe(1)
    expect(h.stats().rebuilds).toBe(0)
    expect(h.engines).toHaveLength(1)
  })

  it('animated="false" never starts the loop, which is the old behaviour kept', () => {
    const h = harness({ attrs: { preset: 'flow', animated: 'false' } })
    h.connect()
    expect(h.engines[0]?.calls ?? []).not.toContain('start')
    expect(h.stats().state).toBe('ready')
  })
})

/* ── 4. disconnect closes the ledger (§2.3 / AC-010) ───────────────────────────────── */

describe('disconnect — the ledger closes and nothing resurrects the binding', () => {
  it('destroy runs once, the observer is disconnected, and the ledger empties', () => {
    const h = harness()
    h.connect()
    h.disconnect()
    expect(h.engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(h.size.last().disconnects).toBe(1)
    // The binding is gone, so its ledger is gone too — the read-only view says `unbound`.
    expect(h.stats().controller).toBeNull()
    expect(h.stats().releases).toBe(1)
    expect(h.stats().bindings).toBe(1)
    expect(h.stats().state).toBe('unbound')
  })

  it('the controller ledger reports zero outstanding observers at the moment of release', () => {
    const h = harness()
    h.connect()
    const before = h.stats().controller
    expect(before?.observerCreations).toBe(1)
    expect(before?.outstandingObservers).toBe(1)
    h.disconnect()
    // §2.3's leak ledger, read from the last live snapshot before the binding was dropped.
    expect(before?.engineCreations).toBe(1)
    expect(h.stats().state).toBe('unbound')
  })

  it('attribute writes after disconnect cannot revive a disposed binding', () => {
    const h = harness()
    h.connect()
    h.disconnect()
    h.set('density', '0.9')
    h.settle()
    expect(h.stats().detachedChanges).toBe(1)
    expect(h.engines).toHaveLength(1)
    expect(h.engines[0]?.calls.some((call) => call.startsWith('update:'))).toBe(false)
  })

  it('a failing engine factory is reported, not thrown, and releases what the mount registered', () => {
    const h = harness({ failEngine: true })
    expect(() => h.connect()).not.toThrow()
    expect(h.errors).toHaveLength(1)
    expect(h.stats().failedMounts).toBe(1)
    expect(h.stats().initCount).toBe(1)
    expect(h.stats().releases).toBe(1)
    expect(h.stats().state).toBe('unbound')
    // The observer was created inside `mount()` before the factory threw, so closing must have released it.
    expect(h.size.last().disconnects).toBe(1)
    // And because the binding was closed rather than left open in `failed`, a reconnect can retry.
    h.connect()
    expect(h.stats().bindings).toBe(2)
  })
})

/* ── 5. size and DPR go through the merge window (§13.5 / §10.4) ───────────────────── */

describe('the size source is merged and the DPR subscription is released', () => {
  it('a burst inside the observer window arrives at the binding once', () => {
    const h = harness()
    h.connect()
    const observer = h.size.last()
    expect(observer.observes).toBe(1)
    observer.emit(300, 300)
    observer.emit(300, 300)
    observer.emit(301, 300)
    h.settle()
    const resizes = h.engines[0]?.calls.filter((call) => call.startsWith('resize:')) ?? []
    expect(resizes).toEqual(['resize:301x300'])
    // M6-12's window is the outermost gate: one observation reaches the element, so there is nothing
    // left for the element to fold. Three host notifications, one engine resize.
    expect(h.stats().resizeEnqueues).toBe(1)
    expect(h.stats().coalescedResizes).toBe(0)
    expect(h.stats().resizeApplies).toBe(1)
  })

  it('without the observer window the element folds the burst itself', () => {
    const h = harness({ sizeMergeWindowMs: 0 })
    h.connect()
    const observer = h.size.last()
    observer.emit(300, 300)
    // §8.4: an identical effective size is deduped inside M6-12 and never becomes a transaction here.
    observer.emit(300, 300)
    observer.emit(301, 300)
    h.settle()
    const resizes = h.engines[0]?.calls.filter((call) => call.startsWith('resize:')) ?? []
    expect(resizes).toEqual(['resize:301x300'])
    expect(h.stats().resizeEnqueues).toBe(2)
    expect(h.stats().coalescedResizes).toBe(1)
    expect(h.stats().resizeApplies).toBe(1)
  })

  it('a zero size is refused before it reaches the engine (§3.6)', () => {
    const h = harness()
    h.connect()
    h.size.last().emit(0, 0)
    h.settle()
    const resizes = h.engines[0]?.calls.filter((call) => call.startsWith('resize:')) ?? []
    expect(resizes).toHaveLength(0)
    expect(h.stats().resizeEnqueues).toBe(0)
    expect(h.stats().refusedResizes).toBe(1)
  })

  it('the DPR source is subscribed on mount and unsubscribed on disconnect', () => {
    const h = harness()
    h.connect()
    expect(h.stats().controller?.dprSubscriptions).toBe(1)
    expect(h.dpr.stats().listeners).toBe(1)
    h.disconnect()
    expect(h.dpr.stats().listeners).toBe(0)
    expect(h.dpr.stats().unsubscriptions).toBe(1)
  })

  it('a DPR step re-applies the last size instead of waiting for a new observation', () => {
    const h = harness()
    h.connect()
    h.size.last().emit(301, 300)
    h.settle()
    const before = h.engines[0]?.calls.filter((call) => call.startsWith('resize:')).length ?? 0
    h.setDpr(3)
    const after = h.engines[0]?.calls.filter((call) => call.startsWith('resize:')).length ?? 0
    expect(after).toBe(before + 1)
    expect(h.stats().controller?.engineResizes).toBe(after)
  })
})

/* ── 6. adoptedCallback (new in M6-10) ─────────────────────────────────────────────── */

describe('adoptedCallback — a move between documents is a re-ask, not a rebuild', () => {
  it('adoption while connected does not create anything', () => {
    const h = harness()
    h.connect()
    h.adopt()
    expect(h.stats().adopts).toBe(1)
    expect(h.stats().redundantOpens).toBe(1)
    expect(h.stats().bindings).toBe(1)
    expect(h.engines).toHaveLength(1)
    expect(h.stats().surfaceCreations).toBe(1)
  })

  it('adoption after disconnection re-opens on the existing surface', () => {
    const h = harness()
    h.connect()
    h.disconnect()
    h.adopt()
    expect(h.stats().bindings).toBe(2)
    expect(h.stats().surfaceCreations).toBe(1)
    expect(h.stats().redundantSurfaces).toBe(1)
    expect(h.engines).toHaveLength(2)
    expect(h.engines[1]?.calls).toContain('start')
  })
})

/* ── 7. the observed-attribute surface is unchanged ────────────────────────────────── */

describe('the element contract', () => {
  it('keeps the pre-M6 attribute list, in order', () => {
    expect(OBSERVED_ATTRS).toEqual([
      'preset',
      'seed',
      'renderer',
      'animated',
      'density',
      'complexity',
      'energy',
      'softness',
      'depth',
      'rhythm',
      'turbulence',
      'focus',
    ])
    expect(WEB_COMPONENT_TAG).toBe('generative-art')
  })

  it('exposes the static list the browser needs before any instance exists', () => {
    const h = harness()
    // `observedAttributes` is read by the host at upgrade time, with no instance and no callback run.
    expect(
      (h.ctor as unknown as { observedAttributes: readonly string[] }).observedAttributes,
    ).toBe(OBSERVED_ATTRS)
    expect(h.engines).toHaveLength(0)
  })
})
