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
  AdapterSemanticPatch,
  CanvasLike,
  HostRef,
  SizeObserverLike,
  TimerHandle,
  TimerHost,
} from './contract'
import type { AdapterLifecycleState } from './controller'
import type { AdapterLifecycleController } from './controller'
import { createManualClock } from '../performance/perf-clock'
import type { DprProvider, ResizeObserverConstructorLike } from './size-observer'
import { createDprProvider } from './size-observer'
import type { GenerativeArt, SemanticArtConfig } from '../core/types'
import { ADAPTER_CONTRACT_TESTS, runAdapterContractSuite } from './contract-suite'
import type { AdapterContractDriver, AdapterContractFixture } from './contract-suite'
import { createReactBinding } from './react/hooks'
import type { ReactBinding, ReactControllerHandle, ReactHostHooks } from './react/hooks'
import { createVueBinding } from './vue/composables'
import type {
  ReactiveSource,
  VueBinding,
  VueBindingHooks,
  VueControllerHandle,
  VueControllerProps,
} from './vue/composables'
import { createEngineEventDispatcher } from './events'
import { autoInit } from './auto'
import type { AutoInitResult } from './auto'
import type { EngineOwnership } from './ownership'
import { createStubCanvas, createStubContext, installStubEnvironment } from '../benchmarks/fixtures'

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

/* ── 8. one suite, four host paths (M6-17 · AC-006/007/008/010) ──────────────────────── */

/**
 * §12.4's consistency claim is only checkable if the assertions exist once, so this section hands
 * `contract-suite.ts`'s seven checks to all four host paths. What a path contributes is a fixture — its
 * own engine/canvas/observer seams plus the binding's public surface, and nothing internal.
 *
 * Fidelity boundary, stated rather than implied: the suite needs a *usable* host, not a faithful
 * scheduler. The two fakes below are deliberately minimal (slot-positioned `useRef`, a `watchEffect` that
 * runs once and is re-run by hand); the claims about hook order, Strict Mode, coalescing windows and
 * re-render cost are made where they belong, in `react/hooks.test.ts` and `vue/composables.test.ts`.
 * AC-006/007 stay `partial` for the reason the registry gives — there is no framework runtime here.
 */

/**
 * One flat call log for every engine a fixture creates, so "N host writes cost 1 engine call" stays a
 * statement about the engine rather than about per-instance bookkeeping. `notify` lets a host path that
 * does bridge engine events (React/Vue) publish through the real dispatcher instead of faking a list.
 */
function createEngineLedger(notify: (kind: string) => void): {
  readonly calls: string[]
  readonly engines: AdapterEngine[]
  create(): AdapterEngine
  alive(): boolean
  arm(): void
} {
  const calls: string[] = []
  const engines: AdapterEngine[] = []
  const destroyed = new Set<number>()
  const failure = { armed: false }

  function create(): AdapterEngine {
    if (failure.armed) throw new Error('engine factory refused')
    const index = engines.length
    calls.push('create')
    const engine = {
      start: () => void calls.push('start'),
      pause: () => void calls.push('pause'),
      resume: () => void calls.push('resume'),
      stop: () => void calls.push('stop'),
      resize: (width: number, height: number) => {
        calls.push(`resize:${width}x${height}`)
        notify('scene.changed')
      },
      update: (config: Partial<SemanticArtConfig>) =>
        void calls.push(`update:${String((config as Record<string, unknown>).density)}`),
      setPreset: (id: string) => void calls.push(`preset:${id}`),
      resetAppearance: () => void calls.push('resetAppearance'),
      destroy: () => {
        destroyed.add(index)
        calls.push('destroy')
      },
    } as unknown as AdapterEngine
    engines.push(engine)
    return engine
  }

  return {
    calls,
    engines,
    create,
    alive(): boolean {
      if (engines.length === 0) return false
      return !destroyed.has(engines.length - 1)
    },
    arm(): void {
      failure.armed = true
    },
  }
}

function contractCanvas(width = 260, height = 180): CanvasLike {
  return {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    getBoundingClientRect: () => ({ width, height }),
  }
}

/** Read an unknown host-reported failure as something with a `code`. */
function asReported(error: unknown): { readonly code: string } {
  const code = (error as { code?: unknown } | null | undefined)?.code
  return { code: typeof code === 'string' ? code : 'ENGINE_FACTORY_REFUSED' }
}

/**
 * The smallest host that can carry the binding: one component, one hook list, positional `useRef`, a
 * commit phase that runs due effect bodies and remembers their cleanups. `reset()` is React's "new
 * component instance", which is what a changed `key` buys the ownership run.
 */
function createCompactReact(): {
  hooks: ReactHostHooks
  render<T>(component: () => T): T
  commit(): void
  release(): void
  reset(): void
} {
  interface Slot {
    deps: readonly unknown[] | undefined
    body: (() => void | (() => void)) | null
    cleanup: (() => void) | null
    due: (() => void | (() => void)) | null
  }
  const refs: Array<HostRef<unknown>> = []
  const slots: Slot[] = []
  const memos: Array<{ deps: readonly unknown[] | undefined; value: unknown }> = []
  const cursor = { ref: 0, effect: 0, memo: 0 }
  const queue: number[] = []

  const same = (
    previous: readonly unknown[] | undefined,
    next: readonly unknown[] | undefined,
  ): boolean => {
    if (previous === undefined || next === undefined) return false
    return (
      previous.length === next.length &&
      previous.every((entry, index) => Object.is(entry, next[index]))
    )
  }

  const hooks: ReactHostHooks = {
    useRef<T>(initial: T | null): HostRef<T> {
      const index = cursor.ref
      cursor.ref += 1
      const existing = refs[index]
      if (existing !== undefined) return existing as HostRef<T>
      const created: HostRef<T> = { current: initial }
      refs[index] = created
      return created
    },
    useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
      const index = cursor.effect
      cursor.effect += 1
      let slot = slots[index]
      if (slot === undefined) {
        slot = { deps: undefined, body: null, cleanup: null, due: null }
        slots[index] = slot
      }
      const first = slot.body === null
      slot.body = effect
      if (first || !same(slot.deps, deps)) {
        slot.deps = deps
        slot.due = effect
        queue.push(index)
      }
    },
    useMemo<T>(factory: () => T, deps?: readonly unknown[]): T {
      const index = cursor.memo
      cursor.memo += 1
      const slot = memos[index]
      if (slot !== undefined && same(slot.deps, deps)) return slot.value as T
      const value = factory()
      memos[index] = { deps, value }
      return value
    },
  }

  return {
    hooks,
    render<T>(component: () => T): T {
      cursor.ref = 0
      cursor.effect = 0
      cursor.memo = 0
      return component()
    },
    commit(): void {
      for (const index of queue.splice(0, queue.length)) {
        const slot = slots[index]
        if (slot === undefined || slot.due === null) continue
        const off = slot.due()
        slot.due = null
        slot.cleanup = typeof off === 'function' ? off : null
      }
    },
    release(): void {
      for (const slot of slots) {
        slot.cleanup?.()
        slot.cleanup = null
        slot.due = null
      }
      queue.length = 0
    },
    reset(): void {
      refs.length = 0
      slots.length = 0
      memos.length = 0
      queue.length = 0
    },
  }
}

/** The minimum reactivity a composable needs: cells, an eagerly-run effect, a scope to dispose into. */
function createCompactVue(): { hooks: VueBindingHooks; stop(): void } {
  const cleanups: Array<() => void> = []
  const provided = new Map<string, unknown>()
  const hooks: VueBindingHooks = {
    ref: <T>(value: T) => ({ value }),
    shallowRef: <T>(value: T) => ({ value }),
    markRaw: <T>(value: T) => value,
    watchEffect(effect) {
      const registrar = (fn: () => void): void => void cleanups.push(fn)
      effect(registrar)
      return () => {
        for (const fn of cleanups.splice(0, cleanups.length)) fn()
      }
    },
    onScopeDispose: (fn) => void cleanups.push(fn),
    provide: <T>(key: string, value: T) => void provided.set(key, value),
    inject: <T>(key: string) => provided.get(key) as T | undefined,
  }
  return {
    hooks,
    stop(): void {
      for (const fn of cleanups.splice(0, cleanups.length)) fn()
    },
  }
}

/** The controller-side ledger: observers, subscriptions and DPR listeners still open. */
function outstandingFrom(stats: AdapterControllerStatsLike | null | undefined): number {
  if (stats === null || stats === undefined) return 0
  return (
    stats.outstandingObservers +
    stats.openSubscriptions +
    stats.dprSubscriptions -
    stats.dprUnsubscriptions
  )
}

type AdapterControllerStatsLike = Pick<
  ReturnType<AdapterLifecycleController['stats']>,
  'outstandingObservers' | 'openSubscriptions' | 'dprSubscriptions' | 'dprUnsubscriptions'
>

/* ── react ─────────────────────────────────────────────────────────────────────────── */

function createReactFixture(): AdapterContractFixture {
  const manual = createManualClock(0)
  const timers = fakeTimers(() => manual.current())
  const size = fakeResizeObserver()
  const dpr = createDprProvider(
    {
      get devicePixelRatio() {
        return 1
      },
    },
    { maxValue: 3 },
  )
  const dispatcher = createEngineEventDispatcher({ engineId: 'suite-react', clock: manual.clock })
  const ledger = createEngineLedger((kind) => void dispatcher.publish({ type: kind }))
  const events: string[] = []
  const errors: Array<{ readonly code: string }> = []
  const react = createCompactReact()
  const hostRef: HostRef<CanvasLike> = { current: contractCanvas() }
  let binding: ReactBinding | null = null
  let handle: ReactControllerHandle | null = null
  let controller: AdapterLifecycleController | null = null
  let current: EngineOwnership | null = null
  let notifications = 0

  function component(): void {
    if (binding === null) return
    handle = binding.useGenerativeArtController(hostRef, { preset: 'flow' })
    binding.useEngineEvent('scene.changed', (event) => void events.push(event.type))
  }

  function open(next: EngineOwnership): void {
    if (binding === null || next !== current) {
      react.release()
      react.reset()
      current = next
      binding = createReactBinding(react.hooks, {
        clock: manual.clock,
        timers,
        windowMs: 16,
        createEngine: () => ledger.create(),
        ResizeObserverCtor: size.ctor,
        dpr,
        events: dispatcher,
        ownership: next,
        onError: (error) => void errors.push(error),
      })
    }
    react.render(component)
    react.commit()
    controller = handle?.controller() ?? controller
  }

  return {
    host: 'react',
    mount(ownership: EngineOwnership = 'owned'): void {
      open(ownership)
    },
    unmount(): void {
      react.release()
    },
    update(patch: AdapterSemanticPatch): void {
      handle?.update(patch)
    },
    setPreset(id: string): void {
      handle?.setPreset(id)
    },
    resize(width: number, height: number): void {
      handle?.resize(width, height)
    },
    pause(): void {
      handle?.pause()
    },
    resume(): void {
      handle?.resume()
    },
    flush(): number {
      return handle?.flush() ?? 0
    },
    subscribe(listener: () => void): () => void {
      if (handle === null) return () => undefined
      return handle.subscribe(() => {
        notifications += 1
        listener()
      })
    },
    calls: () => ledger.calls,
    events: () => events,
    notifications: () => notifications,
    creations: () => ledger.engines.length,
    engineAlive: () => ledger.alive(),
    outstanding: () => outstandingFrom(controller?.stats()),
    state: () => handle?.state() ?? 'unbound',
    lastError: () => errors[errors.length - 1] ?? null,
    armFailure: () => ledger.arm(),
  }
}

/* ── vue ───────────────────────────────────────────────────────────────────────────── */

function createVueFixture(): AdapterContractFixture {
  const manual = createManualClock(0)
  const timers = fakeTimers(() => manual.current())
  const size = fakeResizeObserver()
  const dpr = createDprProvider(
    {
      get devicePixelRatio() {
        return 1
      },
    },
    { maxValue: 3 },
  )
  const dispatcher = createEngineEventDispatcher({ engineId: 'suite-vue', clock: manual.clock })
  const ledger = createEngineLedger((kind) => void dispatcher.publish({ type: kind }))
  const events: string[] = []
  const errors: Array<{ readonly code: string }> = []
  const vue = createCompactVue()
  const canvas = contractCanvas()
  const host: ReactiveSource<CanvasLike | null> = { get: () => canvas }
  const props: ReactiveSource<VueControllerProps> = { get: () => ({ preset: 'flow' }) }
  let binding: VueBinding | null = null
  let handle: VueControllerHandle | null = null
  let controller: AdapterLifecycleController | null = null
  let current: EngineOwnership | null = null
  let notifications = 0

  function open(next: EngineOwnership): void {
    if (binding === null || next !== current) {
      handle?.dispose()
      vue.stop()
      current = next
      binding = createVueBinding(vue.hooks, {
        clock: manual.clock,
        timers,
        windowMs: 16,
        createEngine: () => ledger.create(),
        ResizeObserverCtor: size.ctor,
        dpr,
        events: dispatcher,
        ownership: next,
        onError: (error) => void errors.push(error),
      })
      binding.useEngineEvent('scene.changed', (event) => void events.push(event.type))
      handle = binding.useGenerativeArt(host, props)
    }
    const live = handle
    if (live === null) return
    live.mount()
    controller = live.controller() ?? controller
  }

  return {
    host: 'vue',
    mount(ownership: EngineOwnership = 'owned'): void {
      open(ownership)
    },
    unmount(): void {
      handle?.dispose()
    },
    update(patch: AdapterSemanticPatch): void {
      handle?.update(patch)
    },
    setPreset(id: string): void {
      handle?.setPreset(id)
    },
    resize(width: number, height: number): void {
      handle?.resize(width, height)
    },
    pause(): void {
      handle?.pause()
    },
    resume(): void {
      handle?.resume()
    },
    flush(): number {
      return handle?.flush() ?? 0
    },
    subscribe(listener: () => void): () => void {
      if (handle === null) return () => undefined
      return handle.subscribe(() => {
        notifications += 1
        listener()
      })
    },
    calls: () => ledger.calls,
    events: () => events,
    notifications: () => notifications,
    creations: () => ledger.engines.length,
    engineAlive: () => ledger.alive(),
    outstanding: () => outstandingFrom(controller?.stats()),
    state: () => handle?.state() ?? 'unbound',
    lastError: () => errors[errors.length - 1] ?? null,
    armFailure: () => ledger.arm(),
  }
}

/* ── web component ─────────────────────────────────────────────────────────────────── */

/**
 * Its own environment rather than §1–§7's `harness()`, because the suite has to arm a failure and switch
 * ownership *after* the element exists, and `WebComponentEnvironment`'s members are readonly by design.
 * Everything else — the base class, the observer, the timer and clock discipline — is the same.
 */
function createWceFixture(): AdapterContractFixture {
  const manual = createManualClock(0)
  const timers = fakeTimers(() => manual.current())
  const size = fakeResizeObserver()
  const dpr = createDprProvider(
    {
      get devicePixelRatio() {
        return 1
      },
    },
    { maxValue: 3 },
  )
  const ledger = createEngineLedger(() => undefined)
  const errors: Array<{ readonly code: string }> = []
  const ownershipRef = { value: undefined as EngineOwnership | undefined }
  const env: WebComponentEnvironment = {
    clock: manual.clock,
    timers,
    windowMs: 16,
    sizeMergeWindowMs: 16,
    dpr,
    ResizeObserverCtor: size.ctor,
    get ownership() {
      return ownershipRef.value
    },
    createCanvas: (): WceCanvasLike => ({
      width: 300,
      height: 300,
      clientWidth: 300,
      clientHeight: 300,
      style: {},
      getBoundingClientRect: () => ({ width: 300, height: 300 }),
    }),
    createStyle: (): WceStyleLike => ({ textContent: '' }),
    createEngine: () => ledger.create(),
    onError: (error) => void errors.push(asReported(error)),
  }
  const ctor = createWebComponentElement(FakeHTMLElement, env)
  const element = new ctor() as unknown as DrivableElement

  /** Advance the merge window, then the batch window — the only timing this path is given. */
  function settle(): void {
    manual.advance(16)
    timers.due()
    manual.advance(16)
    timers.due()
  }

  function observersOpen(): number {
    let open = 0
    for (const observer of size.instances) open += observer.observes - observer.disconnects
    return open
  }

  return {
    host: 'web-component',
    mount(ownership: EngineOwnership = 'owned'): void {
      ownershipRef.value = ownership
      element.connectedCallback()
    },
    unmount(): void {
      element.disconnectedCallback()
    },
    update(patch: AdapterSemanticPatch): void {
      element.setAttribute('density', String(patch.density ?? 0.5))
      settle()
    },
    setPreset(id: string): void {
      element.setAttribute('preset', id)
      settle()
    },
    resize(width: number, height: number): void {
      if (element.adapterState() === 'unbound') return
      size.last().emit(width, height)
      settle()
    },
    pause(): void {
      element.setAttribute('animated', 'false')
      settle()
    },
    resume(): void {
      element.setAttribute('animated', 'true')
      settle()
    },
    flush(): number {
      const before = element.adapterStats().flushes
      settle()
      return element.adapterStats().flushes - before
    },
    subscribe: () => () => undefined,
    calls: () => ledger.calls,
    events: () => [],
    notifications: () => 0,
    creations: () => ledger.engines.length,
    engineAlive: () => ledger.alive(),
    outstanding(): number {
      const stats = element.adapterStats()
      return observersOpen() + dpr.stats().listeners + Math.max(0, stats.bindings - stats.releases)
    },
    state: () => element.adapterState(),
    lastError: () => errors[errors.length - 1] ?? null,
    armFailure: () => ledger.arm(),
  }
}

/* ── auto (the Real Engine path, GAQ-09-01 §3.3) ───────────────────────────────────── */

/**
 * `autoInit` is the one host path that reaches `createGenerativeArt`, so it is where the suite's
 * "not only mocks" obligation (§3.3) is discharged. The DOM is the same node-side stand-in
 * `runtime.characterization.test.ts` uses — a stub context, a stub canvas, a manual rAF queue — plus the
 * two names `autoInit`/`parseCSSVariables` genuinely need.
 */
function installAutoDom(): {
  canvas: HTMLCanvasElement
  frames: { nextFrame(): ((time: number) => void) | undefined }
  restore(): void
} {
  const g = globalThis as unknown as Record<string, unknown>
  const previous = { ctor: g['HTMLCanvasElement'], computed: g['getComputedStyle'] }
  const StubCanvas = function StubCanvas(): void {}
  g['HTMLCanvasElement'] = StubCanvas
  g['getComputedStyle'] = () => ({ getPropertyValue: () => '' })
  const environment = installStubEnvironment(1)
  const { ctx } = createStubContext()
  const { canvas } = createStubCanvas(ctx, { width: 300, height: 220 })
  const shape = canvas as unknown as Record<string, unknown>
  shape['getAttribute'] = (name: string): string | null =>
    name === 'data-generative-art' ? 'flow' : null
  Object.setPrototypeOf(canvas, (StubCanvas as unknown as { prototype: object }).prototype)
  return {
    canvas,
    frames: environment,
    restore(): void {
      environment.teardown()
      g['HTMLCanvasElement'] = previous.ctor
      g['getComputedStyle'] = previous.computed
    },
  }
}

function createAutoFixture(dom: {
  canvas: HTMLCanvasElement
  frames: { nextFrame(): ((time: number) => void) | undefined }
}): AdapterContractFixture {
  const calls: string[] = []
  const engines: GenerativeArt[] = []
  const released = new Set<number>()
  let result: AutoInitResult | null = null
  let mounted = false

  /**
   * The scan hands back an engine it has already started, so the log is written from what the wrapper can
   * actually witness: `create` when the instance appears, `start` when a frame is queued behind it. Every
   * later method is logged as it is forwarded, and the map keeps the wrapper so `destroy()` stays counted.
   */
  function instrument(instances: Map<HTMLCanvasElement, GenerativeArt>): void {
    for (const [key, engine] of Array.from(instances.entries())) {
      const index = engines.length
      engines.push(engine)
      calls.push('create')
      if (dom.frames.nextFrame() !== undefined) calls.push('start')
      const logged: GenerativeArt = {
        start: () => {
          calls.push('start')
          engine.start()
        },
        pause: () => {
          calls.push('pause')
          engine.pause()
        },
        resume: () => {
          calls.push('resume')
          engine.resume()
        },
        stop: () => {
          calls.push('stop')
          engine.stop()
        },
        resize: (width: number, height: number) => {
          calls.push(`resize:${width}x${height}`)
          engine.resize(width, height)
        },
        update: (config: Partial<SemanticArtConfig>) => {
          calls.push('update')
          engine.update(config)
        },
        setPreset: (id: string) => {
          calls.push(`preset:${id}`)
          engine.setPreset(id)
        },
        resetAppearance: () => {
          calls.push('resetAppearance')
          engine.resetAppearance()
        },
        destroy: () => {
          calls.push('destroy')
          released.add(index)
          engine.destroy()
        },
      }
      instances.set(key, logged)
    }
  }

  function current(): GenerativeArt | null {
    if (result === null) return null
    for (const engine of result.instances.values()) return engine
    return null
  }

  return {
    host: 'auto',
    mount(): void {
      // One scan per binding: `autoInit` is a one-shot, and re-asking for the same result is what a
      // consumer holding the `AutoInitResult` does. The §4.3 claim tested here is "one engine per canvas".
      if (mounted) return
      const root = { querySelectorAll: () => [dom.canvas] } as unknown as Document
      result = autoInit(root)
      mounted = true
      if (result !== null) instrument(result.instances)
    },
    unmount(): void {
      result?.destroy()
    },
    update(patch: AdapterSemanticPatch): void {
      current()?.update(patch)
    },
    setPreset(id: string): void {
      current()?.setPreset(id)
    },
    resize(width: number, height: number): void {
      current()?.resize(width, height)
    },
    pause(): void {
      current()?.pause()
    },
    resume(): void {
      current()?.resume()
    },
    flush(): number {
      const frame = dom.frames.nextFrame()
      if (frame === undefined) return 0
      frame(16)
      return 1
    },
    subscribe: () => () => undefined,
    calls: () => calls,
    events: () => [],
    notifications: () => 0,
    creations: () => engines.length,
    engineAlive: () => engines.length > 0 && !released.has(engines.length - 1),
    outstanding: () => result?.instances.size ?? 0,
    state(): AdapterLifecycleState | 'unbound' {
      if (!mounted) return 'unbound'
      return engines.length > 0 && released.has(engines.length - 1) ? 'disposed' : 'active'
    },
    lastError: () => null,
    armFailure(): void {
      // Nothing to arm: this path takes no engine factory. Recorded as `not-verified` for
      // `testErrorPropagation` rather than simulated by breaking the canvas.
    },
  }
}

/**
 * What each of the two narrower paths structurally cannot exercise, with the reason the conformance
 * registry repeats. A skip is allowed; an unexplained skip is a failure.
 */
const WCE_NOT_APPLICABLE: NonNullable<AdapterContractDriver['notApplicable']> = {
  testStateSubscription:
    'The element takes attributes in and answers through `adapterState()`/`adapterStats()` — a poll ' +
    'surface. It exposes no subscriber seam of its own (the observable lives on the controller), so ' +
    '"a move reached the host" is not a claim this path can make.',
  testEventSubscription:
    'M6-10 does not bridge `EngineEvent` onto the element: a real host would use ' +
    '`CustomEvent`/`dispatchEvent`, which is Browser Test scope (M7-09). Nothing here publishes an event, ' +
    'so the check would only be measuring an absence.',
}

const AUTO_NOT_APPLICABLE: NonNullable<AdapterContractDriver['notApplicable']> = {
  testStateSubscription:
    '`AutoInitResult` is `{instances, destroy}` — there is no listener to register, so the notification ' +
    'contract is unreachable here (it is proven on the react/vue paths).',
  testEventSubscription:
    'autoInit wires no event dispatcher; the engines it creates render through their own animation loop.',
  testOwnership:
    'The path always owns what it scans: `destroy()` disposes every instance it created and there is no ' +
    'ownership knob to turn (§4.5 is exercised on the three binding paths).',
  testErrorPropagation:
    'FINDING, not a fixture shortcut: `autoInit` has no failure channel and no per-element isolation, so ' +
    'an engine that throws during the scan escapes the call. M6-16 was the only authorized behavior ' +
    'change in this slice, so it is recorded here instead of patched.',
}

describe('the seven contract checks, once per host path (M6-17)', () => {
  /** §4.1 verbatim: the suite is the spec's, not a local invention. */
  it("carries exactly §4.1's seven methods", () => {
    expect(ADAPTER_CONTRACT_TESTS).toEqual([
      'testInitialization',
      'testLifecycle',
      'testStateSubscription',
      'testEventSubscription',
      'testOwnership',
      'testCleanup',
      'testErrorPropagation',
    ])
  })

  function failuresOf(report: {
    results: readonly { test: string; outcome: string; detail: string }[]
  }) {
    return report.results
      .filter((result) => result.outcome === 'failed')
      .map((result) => `${result.test}: ${result.detail}`)
  }

  function driver(
    name: string,
    scope: 'react' | 'vue' | 'web-component' | 'auto',
    createFixture: () => AdapterContractFixture,
    notApplicable?: AdapterContractDriver['notApplicable'],
  ): AdapterContractDriver {
    return {
      adapterName: name,
      adapterVersion: 'M6',
      scope,
      createFixture,
      ...(notApplicable === undefined ? {} : { notApplicable }),
    }
  }

  it('react: seven for seven', async () => {
    const report = await runAdapterContractSuite(
      driver('react-binding', 'react', createReactFixture),
    )
    expect(failuresOf(report)).toEqual([])
    expect(report.passed).toBe(7)
    expect(report.notApplicable).toBe(0)
    expect(report.allPassed).toBe(true)
  })

  it('vue: seven for seven', async () => {
    const report = await runAdapterContractSuite(driver('vue-binding', 'vue', createVueFixture))
    expect(failuresOf(report)).toEqual([])
    expect(report.passed).toBe(7)
    expect(report.notApplicable).toBe(0)
    expect(report.allPassed).toBe(true)
  })

  it('web component: five applies, two are declared unreachable with a reason', async () => {
    const report = await runAdapterContractSuite(
      driver('generative-art element', 'web-component', createWceFixture, WCE_NOT_APPLICABLE),
    )
    expect(failuresOf(report)).toEqual([])
    expect(report.passed).toBe(5)
    expect(report.notApplicable).toBe(2)
    expect(report.allPassed).toBe(true)
  })

  it('auto: the real engine, three checks, four declared unreachable', async () => {
    const dom = installAutoDom()
    let report: Awaited<ReturnType<typeof runAdapterContractSuite>> | null = null
    try {
      report = await runAdapterContractSuite(
        driver('autoInit', 'auto', () => createAutoFixture(dom), AUTO_NOT_APPLICABLE),
      )
    } finally {
      dom.restore()
    }
    const settled = report as NonNullable<typeof report>
    expect(failuresOf(settled)).toEqual([])
    expect(settled.passed).toBe(3)
    expect(settled.notApplicable).toBe(4)
    expect(settled.allPassed).toBe(true)
    // §3.3: this is the run whose engine was never a mock — `createGenerativeArt` really ran.
    const initialization = settled.results.find((result) => result.test === 'testInitialization')
    expect(initialization?.outcome).toBe('passed')
    expect(initialization?.detail).toContain('one engine')
    // And the finding stays written down, rather than being skipped silently.
    expect(
      settled.results.find((result) => result.test === 'testErrorPropagation')?.reason,
    ).toContain('no failure channel')
  })

  it('a skip without a reason is reported as a failure, never as a pass', async () => {
    const report = await runAdapterContractSuite(
      driver('stub-host', 'react', createReactFixture, { testCleanup: '   ' }),
    )
    const skipped = report.results.find((result) => result.test === 'testCleanup')
    expect(skipped?.outcome).toBe('failed')
    expect(report.allPassed).toBe(false)
  })

  it('the same checks give the same shape of answer: one create, one destroy, a closed ledger', async () => {
    const dom = installAutoDom()
    try {
      const reports = await Promise.all([
        runAdapterContractSuite(driver('react', 'react', createReactFixture)),
        runAdapterContractSuite(driver('vue', 'vue', createVueFixture)),
        runAdapterContractSuite(
          driver('wce', 'web-component', createWceFixture, WCE_NOT_APPLICABLE),
        ),
        runAdapterContractSuite(
          driver('auto', 'auto', () => createAutoFixture(dom), AUTO_NOT_APPLICABLE),
        ),
      ])
      for (const report of reports) {
        // Every path can at least say "one engine, created before anything else", and none of them is
        // allowed to *pass* a cleanup check it cannot make: it passes or is declared unreachable.
        expect(report.results.find((result) => result.test === 'testInitialization')?.outcome).toBe(
          'passed',
        )
        expect(report.results.find((result) => result.test === 'testCleanup')?.outcome).oneOf([
          'passed',
          'not-applicable',
        ])
        expect(report.failed).toBe(0)
      }
    } finally {
      dom.restore()
    }
  })
})
