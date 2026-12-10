/**
 * Web Component Adapter — custom element `<generative-art>` (M6-10 upgrade, GAQ-08-03).
 *
 * Usage:
 *   <generative-art preset="flow" density="0.6" energy="0.4"></generative-art>
 *
 * Attributes:
 *   - preset: Preset name (default: "flow")
 *   - seed: Random seed (default: random)
 *   - renderer: Renderer type (auto|canvas2d|webgl|webgpu)
 *   - animated: Whether to animate (true|false, default: true)
 *   - density, complexity, energy, softness, depth, rhythm, turbulence, focus: Semantic params
 *
 * What M6-10 changed, and what it deliberately did not. The element is now a *host shell* over the
 * same kernel the React and Vue bindings use (§12.4 「Adapter 不得复制 Core Runtime」): the lifecycle
 * decisions belong to `../controller`, the coalescing to `../scheduling`, the size/DPR reading to
 * `../size-observer`, and the attribute→work classification to `../config-diff`. The four callback
 * names, the observed-attribute list, the attribute parsing and the public exports are kept verbatim,
 * so the only behavioural deltas are the three the work package mandates:
 *  - §12.3 / the measured defect at the old `:71-79`: an attribute change no longer runs
 *    `destroyInstance()` + `initInstance()`. Changes are enqueued as one mergeable `config.change`
 *    signal (§7.2 lists that type as mergeable) and collapsed into a single pass per batch, so N
 *    attribute writes cost **one** engine call — or exactly **one** rebind when the diff contains a
 *    rebuild field. `adapterStats().initCount` is the counter that proves it.
 *  - §13.5 / the old `:165-181`: the `ResizeObserver` callback no longer calls `instance.resize`
 *    directly. Observations go through M6-12's merge window and M6-15's queue, so a
 *    `(300,300,dpr1) → (300,300,dpr2) → (301,300,dpr2)` burst is one `resize`, and §3.6-invalid
 *    sizes are refused and counted instead of reaching the engine.
 *  - `adoptedCallback` exists now (the element was previously silent about being moved between
 *    documents), and the shadow style is a module constant injected exactly once by the idempotent
 *    `ensureSurface()` — reconnecting does not append a second `<style>` or a second `<canvas>`.
 *
 * Attribute *parsing* is byte-for-byte the old one (including `seed`'s truthiness test and
 * `renderer`'s unchecked cast), because Step 11 is this slice's only authorised behaviour change and
 * M6-10's scope is the callback wiring, not input validation.
 *
 * Evidence boundary (AC-008 = `partial`, honest): the suite drives this class through injected fakes —
 * a `Map`-based custom-element registry, a fake `HTMLElement` and a fake `ResizeObserver`. That proves
 * the registration contract, the batching, the ledger and the SSR guard. It does **not** prove real
 * `customElements` upgrade timing, Shadow DOM style scoping, or a real `contentRect`, all of which are
 * Browser Test scope (M7-09). `blockedReason` is recorded in the M6 conformance registry.
 *
 * Kept INTERNAL beyond the four names `src/index.ts` already re-exports — Step 12 owns the export audit.
 */

import type { GenerativeArtConfig, SemanticArtConfig } from '../../core/types'
import { createGenerativeArt } from '../../core/runtime'
import type { PerfClock } from '../../performance/perf-clock'
import { createAdapterLifecycleController } from '../controller'
import type {
  AdapterControllerStats,
  AdapterLifecycleController,
  AdapterLifecycleState,
} from '../controller'
import { diffConfiguration } from '../config-diff'
import type { ComparableConfig } from '../config-diff'
import type {
  AdapterEngine,
  AdapterEngineConfig,
  AdapterHost,
  CanvasLike,
  DprSource,
  SizeObserverLike,
  TimerHandle,
  TimerHost,
} from '../contract'
import { DEFAULT_MAX_DPR, createDprProvider, createSizeObserver, readDpr } from '../size-observer'
import type {
  HostSizeObserverHandle,
  ResizeObserverConstructorLike,
  SizedObservation,
  WindowLike,
} from '../size-observer'
import { createUpdateScheduler, mergeSizeObservation } from '../scheduling'
import type {
  CoalescingPolicy,
  NotificationBatch,
  ResizeCandidate,
  ResizeReason,
  SizeMergePolicy,
  UpdateScheduler,
} from '../scheduling'
import type { EngineOwnership } from '../ownership'

/** Web Component tag name */
export const WEB_COMPONENT_TAG = 'generative-art'

/** Semantic attribute names */
const SEMANTIC_ATTRS = [
  'density',
  'complexity',
  'energy',
  'softness',
  'depth',
  'rhythm',
  'turbulence',
  'focus',
] as const

/**
 * §12.3's attribute surface, frozen. Exposed because a custom element's observed list must be
 * statically enumerable by the host, and because a test should assert the list rather than retype it.
 */
export const OBSERVED_ATTRS: readonly string[] = Object.freeze([
  'preset',
  'seed',
  'renderer',
  'animated',
  ...SEMANTIC_ATTRS,
])

/**
 * The shadow stylesheet, lifted to a module constant (M6-10) so "injected once" is checkable: the
 * string exists exactly one time in the bundle, and `styleInjections` may never exceed
 * `surfaceCreations`.
 */
const SHADOW_STYLE_TEXT = `
      :host {
        display: block;
        position: relative;
        width: 300px;
        height: 300px;
      }
      canvas {
        width: 100%;
        height: 100%;
      }
    `

const DEFAULT_PRESET = 'flow'

/** GenerativeArt Web Component instance type */
export type GenerativeArtElement = HTMLElement

type RendererChoice = NonNullable<GenerativeArtConfig['renderer']>

/* ── host seams (§2 environment neutrality) ───────────────────────────────────────── */

/** The canvas-shaped node the element creates; `CanvasLike` covers what the controller reads. */
export interface WceCanvasLike extends CanvasLike {
  style: Record<string, string>
}

/** The style node the element creates — one field is written, so one field is declared. */
export interface WceStyleLike {
  textContent: string
}

/** `ShadowRoot`, narrowed to the single call the element makes. */
export interface WceShadowRootLike {
  appendChild(child: unknown): unknown
}

/** What the element implementation may ask of its base class, real or fake. */
export interface WceHostElement {
  attachShadow(init: { mode: 'open' }): WceShadowRootLike
  getAttribute(name: string): string | null
}

/** `customElements`, narrowed to the two calls this module makes. */
export interface CustomElementRegistryLike {
  define(name: string, ctor: CustomElementConstructor): void
  get(name: string): CustomElementConstructor | undefined
}

/**
 * Everything the element borrows from its environment, injected as one object so the same class body
 * runs in a browser and in a node test. Absent capabilities degrade rather than throw (§5.4's ladder,
 * §18.2's "unavailable instead of an exception").
 */
export interface WebComponentEnvironment {
  createCanvas(): WceCanvasLike
  createStyle(): WceStyleLike
  /** §13.5 rung 1. Absent ⇒ M6-12 falls back to `window-resize` / `manual`. */
  readonly ResizeObserverCtor?: ResizeObserverConstructorLike
  readonly windowLike?: WindowLike
  readonly dpr?: DprSource
  readonly clock?: PerfClock
  readonly timers?: TimerHost
  /** §20.3: the batch window for attribute-driven work. Needs `timers` to mean anything. */
  readonly windowMs?: number
  readonly sizeMergeWindowMs?: number
  readonly sizeMergePolicy?: SizeMergePolicy
  readonly coalescing?: CoalescingPolicy
  readonly maxQueueLength?: number
  readonly maxDpr?: number
  readonly ownership?: EngineOwnership
  readonly createEngine?: (config: AdapterEngineConfig) => AdapterEngine
  readonly onError?: (error: unknown) => void
}

/** The registration outcome, so a caller can tell "defined" from "already there" from "no registry". */
export interface WebComponentDefinition {
  readonly tag: string
  readonly outcome: 'defined' | 'already-registered' | 'unsupported-environment'
  readonly ctor: CustomElementConstructor | null
}

/* ── per-element diagnostics (§20.4: complexity is proven by counts, never by a stopwatch) ── */

export interface WebComponentBindingStats {
  readonly connects: number
  readonly disconnects: number
  readonly adopts: number
  /** Observed attribute writes that actually changed value. A same-value write is dropped at the
   * callback gate — the browser does not deliver one either, so the counter never sees churn. */
  readonly attributeChanges: number
  /** Changes seen while no binding was live (during an upgrade, or after a disconnect): intent kept, no
   * engine touched. This is the counter that separates M6-10 from the old rebuild-per-attribute code. */
  readonly detachedChanges: number
  /** Changes whose diff came back empty (§10.3 "No-op 不触发无意义的 Pipeline 重算"). */
  readonly noOpChanges: number
  readonly surfaceCreations: number
  readonly styleInjections: number
  readonly redundantSurfaces: number
  readonly bindings: number
  readonly releases: number
  /** Rebinds caused by a rebuild-class field (`seed` / `renderer` / `maxDpr`). */
  readonly rebuilds: number
  readonly redundantOpens: number
  /** `mount()` refused because no surface could be built — the element's answer to a headless host. */
  readonly deferredMounts: number
  /** `mount()` reached the host and was refused (no scope, or the engine factory threw). */
  readonly failedMounts: number
  /** Engine creations observed through this element, which is the "N attributes = 1 init" witness. */
  readonly initCount: number
  readonly configEnqueues: number
  readonly patchEnqueues: number
  readonly patchApplies: number
  readonly presetSwitches: number
  readonly lifecycleMoves: number
  readonly resizeEnqueues: number
  readonly resizeApplies: number
  readonly coalescedResizes: number
  /** Resizes stopped at the binding: a zero box (§8.5 suspends instead of blanking) or a controller
   * that no longer accepts a resize. Either way the engine was not told to reallocate. */
  readonly refusedResizes: number
  readonly flushes: number
  readonly staleCallbacks: number
  readonly errors: number
  readonly state: AdapterLifecycleState | 'unbound'
  /** The controller's own ledger, or `null` while the element is unbound. */
  readonly controller: AdapterControllerStats | null
}

interface WceBindingBox {
  controller: AdapterLifecycleController
  scheduler: UpdateScheduler<unknown>
  readonly bindingId: string
  /** What the binding last *applied*, which is the only honest left-hand side of a diff. */
  applied: ComparableConfig
  pending: ResizeCandidate | null
  lastDpr: number
  sizeHandle: HostSizeObserverHandle | null
  alive: boolean
}

/** The per-element ledger, mutable inside the class and frozen on the way out. */
type WceCounters = {
  -readonly [K in keyof Omit<WebComponentBindingStats, 'state' | 'controller'>]: number
}

function initialStats(): WceCounters {
  return {
    connects: 0,
    disconnects: 0,
    adopts: 0,
    attributeChanges: 0,
    detachedChanges: 0,
    noOpChanges: 0,
    surfaceCreations: 0,
    styleInjections: 0,
    redundantSurfaces: 0,
    bindings: 0,
    releases: 0,
    rebuilds: 0,
    redundantOpens: 0,
    deferredMounts: 0,
    failedMounts: 0,
    initCount: 0,
    configEnqueues: 0,
    patchEnqueues: 0,
    patchApplies: 0,
    presetSwitches: 0,
    lifecycleMoves: 0,
    resizeEnqueues: 0,
    resizeApplies: 0,
    coalescedResizes: 0,
    refusedResizes: 0,
    flushes: 0,
    staleCallbacks: 0,
    errors: 0,
  }
}

/* ── the shared engine factory (§12.4: the adapter adds no dialect) ────────────────── */

function createEngineFromConfig(config: AdapterEngineConfig): AdapterEngine {
  const { target, ...rest } = config
  return createGenerativeArt({
    ...rest,
    target: target as unknown as GenerativeArtConfig['target'],
  })
}

/** The browser's answer to the old code's `console.error('Failed to initialize generative-art:', err)`. */
function logFailure(error: unknown): void {
  console.error(`Failed to initialize ${WEB_COMPONENT_TAG}:`, error)
}

/** A host-provided reporter must never be able to break the element, so its failure is swallowed. */
function reportFailure(report: (error: unknown) => void, error: unknown): void {
  try {
    report(error)
  } catch {
    // §15.1: a host whose error handler throws has already lost the argument; the element keeps running.
  }
}

/* ── the element ───────────────────────────────────────────────────────────────────── */

/**
 * Build the element class against an injected base and environment. Pure with respect to globals:
 * nothing here reads `HTMLElement`, `document` or `customElements`, which is what lets a node test
 * construct the identical class body over fakes instead of a second, parallel implementation.
 */
export function createWebComponentElement(
  base: abstract new (...args: never[]) => WceHostElement,
  env: WebComponentEnvironment,
): CustomElementConstructor & (new () => WceHostElement) {
  const clock: PerfClock = env.clock ?? { now: () => Date.now() }
  const maxDpr = env.maxDpr ?? DEFAULT_MAX_DPR
  const dprSource: DprSource | undefined =
    env.dpr ??
    (env.windowLike === undefined ? undefined : { get: () => readDpr(env.windowLike, maxDpr) })
  const factory = env.createEngine ?? createEngineFromConfig
  // Same delivery rule as the React and Vue bindings: folding needs a window *and* a timer host, and
  // without them the enqueue site has to drain, or the queue would look healthy while the engine sat still.
  const batched = env.timers !== undefined && (env.windowMs ?? 0) > 0
  const Base = base as unknown as new () => WceHostElement
  let bindingSeq = 0

  class GenerativeArtElementImpl extends Base {
    private shadow: WceShadowRootLike | null = null
    private canvas: WceCanvasLike | null = null
    private box: WceBindingBox | null = null
    private readonly counters = initialStats()

    static get observedAttributes(): readonly string[] {
      return OBSERVED_ATTRS
    }

    /* ── lifecycle: all four delegate to the controller + scheduler ──────────────────── */

    connectedCallback(): void {
      this.counters.connects += 1
      this.ensureSurface()
      this.openBinding()
    }

    disconnectedCallback(): void {
      this.counters.disconnects += 1
      // §2.3: one call closes the whole ledger — the controller releases the size observer, the DPR
      // subscription and the engine in dependency order, and `outstandingObservers` lands at 0.
      this.closeBinding()
    }

    /** §12.3's fix: an attribute write is an intent, not a rebuild. */
    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
      if (oldValue === newValue) return
      if (!(OBSERVED_ATTRS as readonly string[]).includes(name)) return
      this.counters.attributeChanges += 1
      if (this.box === null || !this.box.alive) {
        // During an upgrade the browser replays every present attribute before `connectedCallback`.
        // Recording the intent instead of acting on it is precisely what makes "N attributes = 1 init"
        // structural: `openBinding()` reads the attributes, so the first mount already carries the
        // whole configuration and there is nothing left to apply.
        this.counters.detachedChanges += 1
        return
      }
      this.queueConfig()
    }

    /**
     * `adoptedCallback` (M6-10): the element moved between documents. The surface survives, but the
     * binding may not have been running (a disconnected adopt), so re-ensure and re-open idempotently
     * rather than assuming — the counters make the difference visible.
     */
    adoptedCallback(): void {
      this.counters.adopts += 1
      this.ensureSurface()
      this.openBinding()
    }

    /* ── read-only diagnostics ───────────────────────────────────────────────────────── */

    adapterState(): AdapterLifecycleState | 'unbound' {
      const box = this.box
      return box === null || !box.alive ? 'unbound' : box.controller.state()
    }

    adapterStats(): WebComponentBindingStats {
      const box = this.box
      return {
        ...this.counters,
        state: box === null || !box.alive ? 'unbound' : box.controller.state(),
        controller: box === null ? null : box.controller.stats(),
      }
    }

    /* ── surface ─────────────────────────────────────────────────────────────────────── */

    /** Idempotent by construction (§12.3): a second call costs a counter, not a second `<canvas>`. */
    private ensureSurface(): WceCanvasLike | null {
      if (this.canvas !== null) {
        this.counters.redundantSurfaces += 1
        return this.canvas
      }
      if (this.shadow === null) {
        this.shadow = this.attachShadow({ mode: 'open' })
      }
      const style = env.createStyle()
      style.textContent = SHADOW_STYLE_TEXT
      this.shadow.appendChild(style)
      const canvas = env.createCanvas()
      canvas.style.width = '100%'
      canvas.style.height = '100%'
      canvas.style.display = 'block'
      this.shadow.appendChild(canvas)
      this.canvas = canvas
      this.counters.surfaceCreations += 1
      this.counters.styleInjections += 1
      return canvas
    }

    /* ── binding ─────────────────────────────────────────────────────────────────────── */

    /** One binding per live connection. A second call is refused, not honoured (§14.3 idempotence). */
    private openBinding(): boolean {
      const current = this.box
      if (current !== null && current.alive) {
        this.counters.redundantOpens += 1
        return false
      }
      const surface = this.canvas
      if (surface === null) {
        this.counters.deferredMounts += 1
        return false
      }
      const config = this.readConfig()
      bindingSeq += 1
      const bindingId = `${WEB_COMPONENT_TAG}#binding-${bindingSeq}`
      const box: WceBindingBox = {
        controller: null as unknown as AdapterLifecycleController,
        scheduler: null as unknown as UpdateScheduler<unknown>,
        bindingId,
        applied: config,
        pending: null,
        lastDpr: dprSource?.get() ?? 1,
        sizeHandle: null,
        alive: true,
      }

      box.scheduler = createUpdateScheduler<unknown>({
        clock,
        ...(env.timers === undefined ? {} : { timerHost: env.timers }),
        coalescing: env.coalescing ?? 'merge',
        ...(env.maxQueueLength === undefined ? {} : { maxQueueLength: env.maxQueueLength }),
        windowMs: env.windowMs ?? 0,
        apply: (batch) => this.applyBatch(box, batch),
        onError: (cause, batchId) => this.fail(cause, batchId),
      })

      const host: AdapterHost = {
        ownerId: WEB_COMPONENT_TAG,
        // Deferred Initialization: `acquire` is reached only from `mount()`, never during construction.
        acquire: () => this.canvas,
        createEngine: (engineConfig) => {
          this.counters.initCount += 1
          return factory(engineConfig)
        },
        createSizeObserver: (target) => this.makeSizeFacade(box, target),
        ...(dprSource === undefined ? {} : { dpr: dprSource }),
        ...(env.timers === undefined ? {} : { timers: env.timers }),
      }

      this.box = box
      this.counters.bindings += 1
      box.controller = createAdapterLifecycleController(host, {
        bindingId,
        ownership: env.ownership ?? 'owned',
        clock,
        // `animated="false"` must not start the loop, which is the old code's behaviour expressed
        // through the one controller option that means the same thing (§3.2 keeps ready/active apart).
        autoStart: config.animated !== false,
        preset: config.preset,
        ...(config.semantic === undefined ? {} : { semantic: config.semantic }),
        ...(config.seed === undefined ? {} : { seed: config.seed }),
        ...(config.renderer === undefined ? {} : { renderer: config.renderer }),
        ...(config.animated === undefined ? {} : { animated: config.animated }),
        maxDpr,
        onError: (error) => this.fail(error),
      })

      const mounted = box.controller.mount()
      // The config the mount just applied is the diff baseline for every later attribute write.
      box.applied = this.readConfig()
      if (!mounted) {
        // A failed mount is survivable, but not from an *open* binding: whatever `mount()` already
        // registered in its ledger — the size observer, the DPR subscription — has to be released, or a
        // refused first mount would leak exactly what the ownership ledger exists to account for.
        // Closing here is also what makes a later `connectedCallback` able to retry at all, since the
        // controller itself cannot be resurrected out of `failed`.
        this.counters.failedMounts += 1
        this.closeBinding()
      }
      return mounted
    }

    private closeBinding(): void {
      const box = this.box
      if (box === null) return
      this.box = null
      if (!box.alive) return
      box.alive = false
      box.scheduler.dispose()
      box.controller.destroy()
      this.counters.releases += 1
    }

    /* ── attributes → config ─────────────────────────────────────────────────────────── */

    /** The old `initInstance()`'s parsing, verbatim, expressed as a comparable config record. */
    private readConfig(): ComparableConfig {
      const preset = this.getAttribute('preset')
      const seedRaw = this.getAttribute('seed')
      const renderer = this.getAttribute('renderer')
      const animatedRaw = this.getAttribute('animated')
      const semantic = this.readSemantic()
      const seed = seedRaw ? Number(seedRaw) : undefined
      return {
        preset: preset ?? DEFAULT_PRESET,
        ...(seed === undefined || Number.isNaN(seed) ? {} : { seed }),
        renderer: (renderer ?? 'auto') as RendererChoice,
        animated: animatedRaw !== 'false',
        ...(Object.keys(semantic).length === 0 ? {} : { semantic }),
        maxDpr,
      }
    }

    private readSemantic(): Partial<SemanticArtConfig> {
      const config: Record<string, number> = {}
      for (const attr of SEMANTIC_ATTRS) {
        const value = this.getAttribute(attr)
        if (value !== null) config[attr] = Number(value)
      }
      return config as Partial<SemanticArtConfig>
    }

    /**
     * Collapse the whole attribute burst into one mergeable signal. The payload is deliberately empty:
     * `applyConfig` re-reads the attributes, so the batch applies what the DOM says *now* — the reason
     * a dropped item under queue pressure costs nothing, since the intent is not stored in the queue.
     */
    private queueConfig(): void {
      const box = this.box
      if (box === null || !box.alive) {
        this.counters.staleCallbacks += 1
        return
      }
      const diff = diffConfiguration(box.applied, this.readConfig())
      if (diff.isEmpty) {
        this.counters.noOpChanges += 1
        return
      }
      this.counters.configEnqueues += 1
      box.scheduler.enqueue({
        kind: 'transaction',
        type: 'config.change',
        generation: box.controller.generation(),
        mergeKey: `${box.bindingId}#config`,
      })
      if (!batched) this.flushNow(box)
    }

    private flushNow(box: WceBindingBox): void {
      if (!box.alive) return
      box.scheduler.flush()
    }

    /* ── batch application ───────────────────────────────────────────────────────────── */

    /** §7.3's ordering, honoured: a rebind must see the final size, so config runs before resize. */
    private applyBatch(box: WceBindingBox, batch: NotificationBatch<unknown>): void {
      this.counters.flushes += 1
      if (!box.alive || this.box !== box) {
        this.counters.staleCallbacks += 1
        return
      }
      let size: SizedObservation | null = null
      let configTouched = false
      for (const event of batch.events) {
        if (event.kind === 'resize') {
          const payload = event.payload as SizedObservation | undefined
          if (payload !== undefined) size = payload
          continue
        }
        configTouched = true
      }
      if (configTouched) this.applyConfig()
      if (size !== null && this.box !== null && this.box.alive) this.applySize(this.box, size)
    }

    /** One pass per batch, classified by the shared diff — the single source of the work decision. */
    private applyConfig(): void {
      const box = this.box
      if (box === null || !box.alive) {
        this.counters.staleCallbacks += 1
        return
      }
      const next = this.readConfig()
      const diff = diffConfiguration(box.applied, next)
      if (diff.isEmpty) {
        this.counters.noOpChanges += 1
        return
      }
      if (diff.rebuild.length > 0) {
        // The old code rebuilt once *per* rebuild-class attribute. This rebuilds once for the batch.
        this.counters.rebuilds += 1
        this.closeBinding()
        this.openBinding()
        return
      }
      if (diff.patch !== null) {
        this.counters.patchEnqueues += 1
        if (box.controller.update(diff.patch)) this.counters.patchApplies += 1
      }
      if (diff.presetId !== null) {
        if (box.controller.setPreset(diff.presetId)) this.counters.presetSwitches += 1
      }
      if (diff.animated !== null) {
        const moved = diff.animated ? box.controller.resume() : box.controller.pause()
        if (moved) this.counters.lifecycleMoves += 1
      }
      box.applied = next
    }

    private applySize(box: WceBindingBox, size: SizedObservation): void {
      if (box.controller.resize(size.width, size.height)) this.counters.resizeApplies += 1
      else this.counters.refusedResizes += 1
      box.pending = null
    }

    /* ── size observation (§13.5 merged, §3.6 validated, §10.4 DPR jitter) ────────────── */

    private routeSize(box: WceBindingBox, observation: SizedObservation): void {
      if (!box.alive || this.box !== box) {
        this.counters.staleCallbacks += 1
        return
      }
      // The old `:171-177` `width > 0 && height > 0` guard is kept on purpose. `validateSize` only
      // rejects illegal values, §8.5 treats a zero box as the legal "not visible" state that a host
      // suspends with, and `controller.resize()` checks nothing — so handing a 0×0 buffer to the engine
      // is a decision this binding has to make, and the answer is no.
      if (observation.zeroSized === true || observation.width <= 0 || observation.height <= 0) {
        this.counters.refusedResizes += 1
        return
      }
      this.counters.resizeEnqueues += 1
      const reason: ResizeReason =
        observation.dpr !== box.lastDpr ? 'pixel-ratio-change' : 'container-resize'
      box.lastDpr = observation.dpr
      const incoming: ResizeCandidate = { size: observation, reason }
      const folded = mergeSizeObservation(
        box.pending,
        incoming,
        env.sizeMergePolicy ?? 'final-size',
      )
      if (folded === null) {
        // §10.3: these are two transactions, so the pending pair must not be folded away.
        this.flushNow(box)
        box.pending = incoming
      } else {
        if (folded !== incoming) this.counters.coalescedResizes += 1
        box.pending = folded
      }
      box.scheduler.enqueue({
        kind: 'resize',
        type: 'resize.observation',
        generation: box.controller.generation(),
        mergeKey: `${box.bindingId}#size`,
        payload: box.pending.size,
      })
      if (!batched) this.flushNow(box)
    }

    /**
     * The controller owns the observer it is handed, so `destroy()` reaches `disconnect()` through
     * this facade. The real observation lives in M6-12; the element observes **itself** because `:host`
     * is what carries the box, which is the old code's target choice kept intact.
     */
    private makeSizeFacade(box: WceBindingBox, target: CanvasLike): SizeObserverLike {
      // §13.5 rung 1 observes the element, because `:host` owns the box — the old code's target choice,
      // kept. The canvas the controller hands back is the fallback reader for a host whose element
      // carries no layout information of its own, which is exactly the bare-fake case in the suite.
      const element = this as unknown as CanvasLike
      const observed: CanvasLike =
        element.clientWidth !== undefined || element.getBoundingClientRect !== undefined
          ? element
          : target
      const handle = createSizeObserver(observed, {
        clock,
        ...(env.ResizeObserverCtor === undefined
          ? {}
          : { ResizeObserverCtor: env.ResizeObserverCtor }),
        ...(env.windowLike === undefined ? {} : { windowLike: env.windowLike, fallback: true }),
        ...(env.timers === undefined ? {} : { timerHost: env.timers }),
        ...(env.sizeMergeWindowMs === undefined ? {} : { mergeWindowMs: env.sizeMergeWindowMs }),
        hostId: box.bindingId,
        dpr: dprSource?.get() ?? 1,
        onSize: (observation) => this.routeSize(box, observation),
      })
      box.sizeHandle = handle
      return {
        observe: () => undefined,
        unobserve: () => undefined,
        disconnect: () => handle.disconnect(),
      }
    }

    private fail(cause: unknown, batchId?: string): void {
      this.counters.errors += 1
      reportFailure(env.onError ?? logFailure, batchId === undefined ? cause : { cause, batchId })
    }
  }

  return GenerativeArtElementImpl as unknown as CustomElementConstructor &
    (new () => WceHostElement)
}

/* ── the browser path (lazy + SSR-guarded, exactly as before) ───────────────────────── */

/** Internal class — only created in browser environments */
let _GenerativeArtElementClass: (CustomElementConstructor & (new () => HTMLElement)) | undefined

/** The globals the browser path needs, read through one narrowed object instead of bare references. */
interface BrowserScope {
  readonly document?: {
    createElement(tag: string): unknown
  }
  readonly window?: WindowLike
  readonly ResizeObserver?: ResizeObserverConstructorLike
  readonly customElements?: CustomElementRegistryLike
  readonly setTimeout?: (handler: () => void, delay: number) => TimerHandle
  readonly clearTimeout?: (handle: TimerHandle) => void
}

const DEFAULT_WINDOW_MS = 16
const DEFAULT_SIZE_MERGE_WINDOW_MS = 16

/**
 * The browser-side environment, built lazily so importing this module on a server touches no global.
 * One DPR provider per document, shared by every element instance: the ratio is a display property,
 * not a binding property, and the controller subscribes and unsubscribes per binding through its own
 * ledger, so nothing here leaks when an element disconnects.
 */
function browserEnvironment(): WebComponentEnvironment {
  const scope = globalThis as unknown as BrowserScope
  const win = scope.window
  const dpr =
    win === undefined
      ? undefined
      : win.matchMedia !== undefined
        ? createDprProvider(win, { maxValue: DEFAULT_MAX_DPR })
        : { get: () => readDpr(win, DEFAULT_MAX_DPR) }
  const timers: TimerHost | undefined =
    scope.setTimeout !== undefined && scope.clearTimeout !== undefined
      ? {
          setTimeout: (handler, delay) => scope.setTimeout?.(handler, delay) as TimerHandle,
          clearTimeout: (handle) => scope.clearTimeout?.(handle),
        }
      : undefined
  return {
    createCanvas: () => {
      const canvas = scope.document?.createElement('canvas')
      return canvas as unknown as WceCanvasLike
    },
    createStyle: () => {
      const style = scope.document?.createElement('style')
      return style as unknown as WceStyleLike
    },
    ...(scope.ResizeObserver === undefined ? {} : { ResizeObserverCtor: scope.ResizeObserver }),
    ...(win === undefined ? {} : { windowLike: win }),
    ...(dpr === undefined ? {} : { dpr }),
    ...(timers === undefined
      ? {}
      : { timers, windowMs: DEFAULT_WINDOW_MS, sizeMergeWindowMs: DEFAULT_SIZE_MERGE_WINDOW_MS }),
  }
}

function createGenerativeArtElementClass(): CustomElementConstructor & (new () => HTMLElement) {
  if (typeof HTMLElement === 'undefined') {
    throw new Error('HTMLElement is not available (SSR environment)')
  }
  return createWebComponentElement(
    HTMLElement as unknown as abstract new (...args: never[]) => WceHostElement,
    browserEnvironment(),
  ) as unknown as CustomElementConstructor & (new () => HTMLElement)
}

/** Get the Web Component class (lazily created, SSR-safe) */
export function getGenerativeArtElementClass():
  (CustomElementConstructor & (new () => HTMLElement)) | undefined {
  if (typeof HTMLElement === 'undefined') return undefined
  if (!_GenerativeArtElementClass) {
    _GenerativeArtElementClass = createGenerativeArtElementClass()
  }
  return _GenerativeArtElementClass
}

/**
 * Define `ctor` under `tag` at most once. §12.3's idempotence claim is a *return value* here instead
 * of a `try/catch` around a `TypeError`, which is also what makes the second-`define` case testable.
 */
export function defineWebComponent(
  registry: CustomElementRegistryLike | undefined | null,
  ctor: CustomElementConstructor | null,
  tagName: string = WEB_COMPONENT_TAG,
): WebComponentDefinition {
  if (registry === undefined || registry === null || ctor === null) {
    return { tag: tagName, outcome: 'unsupported-environment', ctor: null }
  }
  if (registry.get(tagName) !== undefined) {
    return { tag: tagName, outcome: 'already-registered', ctor: registry.get(tagName) ?? null }
  }
  registry.define(tagName, ctor)
  return { tag: tagName, outcome: 'defined', ctor }
}

/** Register the web component */
export function registerWebComponent(tagName = WEB_COMPONENT_TAG): void {
  if (typeof customElements === 'undefined') return

  const ElementClass = getGenerativeArtElementClass()
  if (!ElementClass) return

  // D3: the old symbol now delegates to the new kernel, so the idempotence rule lives in exactly one
  // place. Behavior is unchanged — the pre-`define` `get()` lookup is what the old `if` did.
  defineWebComponent(customElements as unknown as CustomElementRegistryLike, ElementClass, tagName)
}

/** Check if the web component is registered */
export function isWebComponentRegistered(tagName = WEB_COMPONENT_TAG): boolean {
  if (typeof customElements === 'undefined') return false
  return customElements.get(tagName) !== undefined
}
