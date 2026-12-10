/**
 * M6-09 — The Vue binding (GAQ-08-03, `writing-block (54).md`).
 *
 * `createVueBinding(hooks)` receives Vue's reactivity primitives as duck contracts (`ref`,
 * `shallowRef`, `markRaw`, `watchEffect`, `onScopeDispose`, and optionally `provide`/`inject`) and
 * imports nothing from Vue. Same reason as the React side: zero new dependencies, and the fake is a
 * test rather than a comment.
 *
 * Spec clause → implementation → evidence:
 *  - §4.2 "使用 `shallowRef` 管理 Engine Instance … 不允许 `reactive(engine)`": the engine is handed to
 *    `shallowRef` (with `markRaw` when the host has it). A host that only offers `ref()` gets the
 *    engine **outside** the reactive system instead, because deep-wrapping is the thing the spec
 *    forbids. `handle.engineRefKind` reports which of `shallow` / `shallow-marked` / `plain` was used,
 *    so the choice is observable per binding.
 *  - §4.3 / §4.4: only derived values enter cells — lifecycle status, readiness, the versioned state
 *    snapshot and a selector projection. The snapshot comes from M6-14's bridge, which returns the
 *    *same* object reference while the version is unchanged, so `cell.value` stops moving and Vue
 *    schedules nothing (counted in `stateDeduped`).
 *  - §6.1–§6.7: `useGenerativeArt` (spec name `useEngine`, both exposed), `useEngineState`,
 *    `useEngineStatus`, `useEngineReady`, `useEngineEvent`, `useEngineSelector` are implemented.
 *    `useSceneSnapshot` (§6.5) is **not**: `GenerativeArt` exposes no scene reader, so a snapshot
 *    composable would be a facade over nothing. The omission is recorded in the M6 conformance
 *    registry with that reason rather than papered over.
 *  - §7.1 / §7.2: setup creates cells and a watcher description only. `host.acquire()`,
 *    `createSizeObserver` and `createGenerativeArt` are reached from the watcher body or
 *    `handle.mount()`, i.e. after the client mounted. `stats().deferredMounts` counts the runs that
 *    found no surface, and a controller's own `domTouches` stays 0 until then.
 *  - §7.3 / §7.4: every resource a composable creates (watcher stop, status subscription, size
 *    observer, state bridge, selector subscription, event subscription) is registered with
 *    `onScopeDispose` when a scope exists — and, when it does not, stays reachable through
 *    `binding.disposeAll()` / `handle.dispose()`, which is the spec's "组件外部使用应提供明确的手动
 *    dispose 机制". Release order is reverse-of-creation, and re-disposing is a no-op (§16.3/§16.4).
 *  - §10.1 / §10.2 / §10.3: the watcher reads `source.get()` with no deep option, and the change is
 *    classified by the shared `diffConfiguration` — so an equal-but-fresh config object is a no-op that
 *    enqueues nothing, a semantic change becomes one `engine.update`, a preset id becomes
 *    `engine.setPreset`, and only a rebuild-class field costs a new binding.
 *  - §11.1 / §11.2: the Vue queue and the engine queue are separate. N watcher runs inside one
 *    scheduling window produce one timer (`redundantScheduleRequests` counts the suppressed asks), one
 *    batch, and one engine call per merge key — never one engine call per re-run. Without a window and
 *    a timer host there is nothing to wait for, so the enqueue site drains: a binding that only ever
 *    queues would look healthy while the engine stood still.
 *  - §15.1 / §15.2: handlers are read at delivery time from a shallow cell, and a burst is folded by
 *    the scheduler's notification slot, so `latestOnly` coalescing is measured by `coalesced`.
 *  - §15.3: a throwing handler is reported through `onError` as an `AdapterError` and never reaches
 *    the engine call.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import { createGenerativeArt } from '../../core/runtime'
import type { GenerativeArtConfig } from '../../core/types'
import type { PerfClock } from '../../performance/perf-clock'
import { createAdapterLifecycleController } from '../controller'
import type {
  AdapterControllerStats,
  AdapterLifecycleController,
  AdapterLifecycleState,
  AdapterStateListener,
} from '../controller'
import { diffConfiguration, mergeSemantic } from '../config-diff'
import type { ComparableConfig } from '../config-diff'
import { AdapterError } from '../contract'
import type {
  AdapterEngine,
  AdapterEngineConfig,
  AdapterHost,
  AdapterSemanticPatch,
  CanvasLike,
  DprSource,
  SizeObserverLike,
  TimerHost,
} from '../contract'
import type { EngineEvent, EngineEventDispatcher } from '../events'
import type { EngineOwnership } from '../ownership'
import { createSizeObserver } from '../size-observer'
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
import { createStateBridge } from '../bridge'
import type { EngineStateBridge, EngineStateStore, VersionedSnapshot } from '../bridge'

/* ── host ducks ───────────────────────────────────────────────────────────────────── */

/** Vue's `Ref` / `ShallowRef`, narrowed to the only member this binding touches. */
export interface VueRefCell<T> {
  value: T
}

export interface VueRefFactory {
  <T>(initial: T): VueRefCell<T>
}

/** §10.4: the flush mode is the host's decision; `post` is the default this binding asks for. */
export type VueFlushMode = 'pre' | 'post' | 'sync'

export type VueCleanupRegistrar = (fn: () => void) => void

export type VueStopHandle = () => void

/** The reactivity primitives a Vue host injects. `ref`/`watchEffect` are the minimum. */
export interface VueBindingHooks {
  readonly ref: VueRefFactory
  readonly shallowRef?: VueRefFactory
  readonly markRaw?: <T>(value: T) => T
  readonly watchEffect: (
    effect: (onCleanup: VueCleanupRegistrar) => void,
    options?: { readonly flush?: VueFlushMode },
  ) => VueStopHandle
  readonly onScopeDispose?: (fn: () => void) => void
  readonly provide?: <T>(key: string, value: T) => void
  readonly inject?: <T>(key: string) => T | undefined
}

/**
 * A reactive source read as `{ get(): T }`, so this module never needs Vue's getter-form types.
 * Reading inside the watcher body is what keeps the dependency tracked.
 */
export interface ReactiveSource<T> {
  get(): T
}

/** §4.2: which of the allowed encapsulations this binding actually got. */
export type VueEngineRefKind = 'none' | 'shallow' | 'shallow-marked' | 'plain'

export type VueBindingStatus = AdapterLifecycleState | 'unbound'

/* ── options, props, surface ──────────────────────────────────────────────────────── */

export type VueEngineFactory = (config: AdapterEngineConfig) => AdapterEngine

/** The one boundary where a {@link CanvasLike} becomes what Core's config expects. */
function createRuntimeEngine(config: AdapterEngineConfig): AdapterEngine {
  const { target, ...rest } = config
  return createGenerativeArt({
    ...rest,
    target: target as unknown as GenerativeArtConfig['target'],
  })
}

export interface VueBindingOptions {
  readonly ownerId?: string
  readonly clock?: PerfClock
  readonly timers?: TimerHost
  readonly createEngine?: VueEngineFactory
  readonly ResizeObserverCtor?: ResizeObserverConstructorLike
  readonly windowLike?: WindowLike
  readonly dpr?: DprSource
  readonly maxDpr?: number
  readonly sizeMergeWindowMs?: number
  readonly sizeMergePolicy?: SizeMergePolicy
  readonly windowMs?: number
  readonly coalescing?: CoalescingPolicy
  readonly maxQueueLength?: number
  readonly ownership?: EngineOwnership
  readonly autoStart?: boolean
  readonly flush?: VueFlushMode
  readonly events?: EngineEventDispatcher
  /** §15.2 batch window for state/event notifications; needs `timers` to auto-run. */
  readonly eventWindowMs?: number
  readonly onError?: (error: AdapterError) => void
}

export interface VueControllerProps extends ComparableConfig {
  readonly autoStart?: boolean
  readonly onReady?: (engine: AdapterEngine) => void
  readonly onError?: (error: AdapterError) => void
  readonly onSize?: (observation: SizedObservation) => void
}

export interface VueEventOptions {
  readonly once?: boolean
  readonly priority?: number
  /** §15.2 "高频事件 … 节流 / 批量通知": fold a burst to its newest event in the window. */
  readonly latestOnly?: boolean
}

export interface VueControllerHandle {
  /** `true` while no live, mounted binding exists — a server render, or a host ref not attached yet. */
  readonly unavailable: boolean
  readonly bindingId: string | null
  /** §6.3: a reactive lifecycle status, not a per-event notification. */
  readonly status: VueRefCell<VueBindingStatus>
  /** §6.7: usable, which is deliberately *not* "a frame was presented". */
  readonly ready: VueRefCell<boolean>
  /** §4.2's engine cell; `null` until mount, cleared on release. */
  readonly engineRef: VueRefCell<AdapterEngine | null>
  readonly engineRefKind: VueEngineRefKind
  state(): VueBindingStatus
  controller(): AdapterLifecycleController | null
  engine(): AdapterEngine | null
  update(patch: AdapterSemanticPatch): boolean
  setPreset(id: string): boolean
  resize(width: number, height: number): boolean
  refreshSize(): boolean
  flush(): number
  pause(): boolean
  resume(): boolean
  /** §7.2/§14.2: the client-side entry point, typically from `onMounted`. Idempotent. */
  mount(): boolean
  /** Open a fresh binding after one reported `unavailable` — a mount attempt is one-shot. */
  retry(): boolean
  subscribe(listener: AdapterStateListener): () => void
  size(): SizedObservation | null
  stats(): AdapterControllerStats | null
  /** §7.4/§16.4: manual release for component-less use; `true` only for the call that did it. */
  dispose(): boolean
  disposed(): boolean
}

export interface VueBindingStats {
  readonly composables: number
  readonly watchers: number
  readonly watchRuns: number
  readonly watchCleanups: number
  readonly watchStops: number
  readonly deferredMounts: number
  readonly bindings: number
  readonly rebindings: number
  readonly releases: number
  readonly engineCreations: number
  readonly engineDisposals: number
  readonly shallowEngineRefs: number
  readonly plainEngineRefs: number
  readonly markRawApplied: number
  readonly patchEnqueues: number
  readonly patchApplies: number
  readonly presetSwitches: number
  readonly lifecycleMoves: number
  readonly resizeEnqueues: number
  readonly resizeApplies: number
  readonly coalescedResizes: number
  readonly refusedResizes: number
  readonly flushes: number
  readonly statusUpdates: number
  readonly statusDeduped: number
  readonly stateUpdates: number
  readonly stateDeduped: number
  readonly storeBridges: number
  readonly storeSubscribes: number
  readonly storeReleases: number
  readonly selectorSubscriptions: number
  readonly eventSubscriptions: number
  readonly refusedEventSubscriptions: number
  readonly eventDeliveries: number
  readonly scopeCleanups: number
  readonly manualDisposes: number
  readonly staleCallbacks: number
  readonly unreleasedBindings: number
  readonly initDurationMs: number
  readonly cleanupDurationMs: number
  readonly errors: number
  /** Live bindings as a gauge rather than a cumulative total (§20.4's Binding Count, Vue side). */
  readonly openBindings: number
}

export interface VueBinding {
  /** §6.1's `useEngine`, plan-named: one composable owns one binding. */
  useGenerativeArt(
    host: ReactiveSource<CanvasLike | null>,
    source: ReactiveSource<VueControllerProps>,
  ): VueControllerHandle
  /** §6.1 verbatim name, same implementation. */
  useEngine(
    host: ReactiveSource<CanvasLike | null>,
    source: ReactiveSource<VueControllerProps>,
  ): VueControllerHandle
  /** §5.3: publish a handle down the tree without a global singleton (§3.2). */
  provideEngine(handle: VueControllerHandle): void
  /** §5.4/§6.1: read the injected engine, or `null` when nothing provided it. */
  useEngineInstance(): AdapterEngine | null
  /** §6.2: the versioned snapshot, updated only when the version moved. */
  useEngineState<S extends VersionedSnapshot>(store: EngineStateStore<S>): VueRefCell<S>
  /** §6.6: a projection, gated by `equals`, kept current by the bridge's selector cache. */
  useEngineSelector<S extends VersionedSnapshot, T>(
    store: EngineStateStore<S>,
    selector: (snapshot: S) => T,
    equals?: (previous: T, next: T) => boolean,
  ): VueRefCell<T>
  /** §6.3 / §6.7: the handle's own cells, exposed under the spec's names. */
  useEngineStatus(handle: VueControllerHandle): VueRefCell<VueBindingStatus>
  useEngineReady(handle: VueControllerHandle): VueRefCell<boolean>
  /** §6.4 + §15.1/§15.2: auto-subscribe, auto-unsubscribe, latest handler, optional folding. */
  useEngineEvent(
    type: string,
    handler: (event: EngineEvent) => void,
    options?: VueEventOptions,
  ): void
  /** Run the queued notification slots now (the component-less answer to a timer host). */
  flushNotifications(): number
  /** §7.4 component-less cleanup path for the standalone composables. Idempotent. */
  disposeAll(): number
  stats(): VueBindingStats
}

/* ── internals ────────────────────────────────────────────────────────────────────── */

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }
const INJECTION_KEY = 'gaq.adapter.engine'

interface MutableVueStats {
  composables: number
  watchers: number
  watchRuns: number
  watchCleanups: number
  watchStops: number
  deferredMounts: number
  bindings: number
  rebindings: number
  releases: number
  engineCreations: number
  engineDisposals: number
  shallowEngineRefs: number
  plainEngineRefs: number
  markRawApplied: number
  patchEnqueues: number
  patchApplies: number
  presetSwitches: number
  lifecycleMoves: number
  resizeEnqueues: number
  resizeApplies: number
  coalescedResizes: number
  refusedResizes: number
  flushes: number
  statusUpdates: number
  statusDeduped: number
  stateUpdates: number
  stateDeduped: number
  storeBridges: number
  storeSubscribes: number
  storeReleases: number
  selectorSubscriptions: number
  eventSubscriptions: number
  refusedEventSubscriptions: number
  eventDeliveries: number
  scopeCleanups: number
  manualDisposes: number
  staleCallbacks: number
  unreleasedBindings: number
  initDurationMs: number
  cleanupDurationMs: number
  errors: number
}

function initialStats(): MutableVueStats {
  return {
    composables: 0,
    watchers: 0,
    watchRuns: 0,
    watchCleanups: 0,
    watchStops: 0,
    deferredMounts: 0,
    bindings: 0,
    rebindings: 0,
    releases: 0,
    engineCreations: 0,
    engineDisposals: 0,
    shallowEngineRefs: 0,
    plainEngineRefs: 0,
    markRawApplied: 0,
    patchEnqueues: 0,
    patchApplies: 0,
    presetSwitches: 0,
    lifecycleMoves: 0,
    resizeEnqueues: 0,
    resizeApplies: 0,
    coalescedResizes: 0,
    refusedResizes: 0,
    flushes: 0,
    statusUpdates: 0,
    statusDeduped: 0,
    stateUpdates: 0,
    stateDeduped: 0,
    storeBridges: 0,
    storeSubscribes: 0,
    storeReleases: 0,
    selectorSubscriptions: 0,
    eventSubscriptions: 0,
    refusedEventSubscriptions: 0,
    eventDeliveries: 0,
    scopeCleanups: 0,
    manualDisposes: 0,
    staleCallbacks: 0,
    unreleasedBindings: 0,
    initDurationMs: 0,
    cleanupDurationMs: 0,
    errors: 0,
  }
}

interface VueBindingBox {
  controller: AdapterLifecycleController
  scheduler: UpdateScheduler<unknown>
  readonly bindingId: string
  sizeHandle: HostSizeObserverHandle | null
  pending: ResizeCandidate | null
  lastDpr: number
  accumulated: AdapterSemanticPatch
  alive: boolean
  mounted: boolean
  readyReported: boolean
  statusOff: (() => void) | null
}

/** §9.2/§6.7: ready is "usable", which is not the same claim as "a frame was presented". */
function isReadyState(state: VueBindingStatus): boolean {
  return state === 'ready' || state === 'active' || state === 'suspended'
}

/** §16.3's rebuild class: fields Core cannot absorb on a live instance. */
function pickConfig(config: ComparableConfig): ComparableConfig {
  return {
    ...(config.preset === undefined ? {} : { preset: config.preset }),
    ...(config.semantic === undefined ? {} : { semantic: config.semantic }),
    ...(config.seed === undefined ? {} : { seed: config.seed }),
    ...(config.renderer === undefined ? {} : { renderer: config.renderer }),
    ...(config.animated === undefined ? {} : { animated: config.animated }),
    ...(config.maxDpr === undefined ? {} : { maxDpr: config.maxDpr }),
  }
}

/* ── the binding ──────────────────────────────────────────────────────────────────── */

/** Build a Vue binding against one host's reactivity primitives. Zero `import 'vue'`. */
export function createVueBinding(
  hooks: VueBindingHooks,
  options: VueBindingOptions = {},
): VueBinding {
  const clock = options.clock ?? SYSTEM_CLOCK
  const factory = options.createEngine ?? createRuntimeEngine
  const counters = initialStats()
  const live = new Set<VueBindingBox>()
  /** §7.4: everything this binding created, released in reverse order, once. */
  const resources: Array<() => void> = []
  let scopeAttached = false
  let bindingDisposed = false

  function toCell<T>(initial: T): VueRefCell<T> {
    // §4.3: only derived values land in a cell, and always the shallow one when the host has it.
    const cell = hooks.shallowRef === undefined ? hooks.ref(initial) : hooks.shallowRef(initial)
    return cell
  }

  /**
   * Bookkeeping that a host must never be able to proxy. §4.2 forbids a deep reactive wrapper around the
   * engine, and the binding box *contains* the engine through its controller, so putting the box in a
   * `ref()` on a host without `shallowRef` would reach the same object through the back door.
   */
  function plainCell<T>(initial: T): VueRefCell<T> {
    return { value: initial }
  }

  function report(props: VueControllerProps | null | undefined, error: AdapterError): void {
    counters.errors += 1
    props?.onError?.(error)
    options.onError?.(error)
  }

  /**
   * Same delivery guarantee as the React side (§16.2): folding needs a window *and* a timer host, and
   * without them the enqueue site has to drain. A queue nobody flushes is the worst kind of healthy-
   * looking binding — the watcher runs, the counters move, and the engine never hears anything.
   */
  const batched = options.timers !== undefined && (options.windowMs ?? 0) > 0
  function drain(box: VueBindingBox): void {
    if (!batched) box.scheduler.flush()
  }

  function track(release: () => void): void {
    resources.push(release)
  }

  function attachScope(): void {
    if (scopeAttached || hooks.onScopeDispose === undefined) return
    scopeAttached = true
    hooks.onScopeDispose(() => {
      counters.scopeCleanups += 1
      releaseResources()
    })
  }

  function releaseResources(): number {
    const list = resources.splice(0, resources.length)
    let done = 0
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const release = list[index]
      if (release === undefined) continue
      release()
      done += 1
    }
    return done
  }

  /** §15.2/§11.1: notification folding reuses M6-15's slot instead of a second gate implementation. */
  const notifier: UpdateScheduler<unknown> | null =
    options.timers === undefined || (options.eventWindowMs ?? 0) <= 0
      ? null
      : createUpdateScheduler<unknown>({
          clock,
          timerHost: options.timers,
          windowMs: options.eventWindowMs ?? 0,
          coalescing: 'latest-wins',
          // Only notification slots are used here; nothing is ever enqueued as ordered work.
          apply: () => undefined,
          onError: (cause) => {
            // §15.1 has no "the host's notification threw" bucket; BINDING is the family that
            // describes a binding whose applied state diverged from what the host asked for.
            report(
              undefined,
              new AdapterError('BINDING_CONFLICT', 'Notification slot failed', {
                cause: String(cause),
              }),
            )
          },
        })

  /* ── size + batch plumbing (shared shape with the React binding) ──────────────────── */

  function routeSize(box: VueBindingBox, observation: SizedObservation): void {
    counters.resizeEnqueues += 1
    const reason: ResizeReason =
      observation.dpr !== box.lastDpr ? 'pixel-ratio-change' : 'container-resize'
    box.lastDpr = observation.dpr
    const incoming: ResizeCandidate = { size: observation, reason }
    const folded = mergeSizeObservation(
      box.pending,
      incoming,
      options.sizeMergePolicy ?? 'final-size',
    )
    if (folded === null) {
      box.scheduler.flush()
      box.pending = incoming
    } else {
      if (folded !== incoming) counters.coalescedResizes += 1
      box.pending = folded
    }
    box.scheduler.enqueue({
      kind: 'resize',
      type: 'resize.observation',
      generation: box.controller.generation(),
      mergeKey: `${box.bindingId}#size`,
      payload: box.pending.size,
    })
    // `onSize` is reported from the batch, not from here: the host is promised the *folded* size, and
    // telling it about every raw observation would make §13.5's merging invisible from the outside.
    drain(box)
  }

  function applyBatch(
    box: VueBindingBox,
    props: VueControllerProps | null,
    batch: NotificationBatch<unknown>,
  ): void {
    counters.flushes += 1
    if (!box.alive) {
      // The timer outlived the scope. Counted, never applied (§23.15's rule, Vue side).
      counters.staleCallbacks += 1
      return
    }
    for (const event of batch.events) {
      if (event.kind === 'resize') {
        const size = event.payload as SizedObservation | undefined
        if (size === undefined) continue
        if (box.controller.resize(size.width, size.height)) counters.resizeApplies += 1
        else counters.refusedResizes += 1
        box.pending = null
        props?.onSize?.(size)
        continue
      }
      if (event.kind === 'semantic') {
        const patch = event.payload as AdapterSemanticPatch | undefined
        if (patch === undefined) continue
        if (box.controller.update(patch)) {
          counters.patchApplies += 1
          box.accumulated = {}
        }
        continue
      }
      if (event.kind === 'preset') {
        const id = event.payload
        if (typeof id !== 'string') continue
        if (box.controller.setPreset(id)) counters.presetSwitches += 1
        continue
      }
      if (event.kind === 'lifecycle') {
        const moved = event.payload === true ? box.controller.resume() : box.controller.pause()
        if (moved) counters.lifecycleMoves += 1
      }
    }
  }

  function makeSizeFacade(box: VueBindingBox, target: CanvasLike): SizeObserverLike {
    const handle = createSizeObserver(target, {
      clock,
      ...(options.ResizeObserverCtor === undefined
        ? {}
        : { ResizeObserverCtor: options.ResizeObserverCtor }),
      ...(options.windowLike === undefined
        ? {}
        : { windowLike: options.windowLike, fallback: true }),
      ...(options.timers === undefined ? {} : { timerHost: options.timers }),
      ...(options.sizeMergeWindowMs === undefined
        ? {}
        : { mergeWindowMs: options.sizeMergeWindowMs }),
      hostId: box.bindingId,
      dpr: options.dpr?.get() ?? 1,
      onSize: (observation) => {
        if (!box.alive) {
          counters.staleCallbacks += 1
          return
        }
        routeSize(box, observation)
      },
    })
    box.sizeHandle = handle
    return {
      observe: () => undefined,
      unobserve: () => undefined,
      disconnect: () => handle.disconnect(),
    }
  }

  function queueSemantic(box: VueBindingBox, patch: AdapterSemanticPatch): boolean {
    if (!box.alive) {
      counters.staleCallbacks += 1
      return false
    }
    box.accumulated = mergeSemantic(box.accumulated, patch)
    counters.patchEnqueues += 1
    box.scheduler.enqueue({
      kind: 'semantic',
      type: 'config.change',
      generation: box.controller.generation(),
      mergeKey: `${box.bindingId}#semantic`,
      payload: box.accumulated,
    })
    drain(box)
    return true
  }

  /** §4.2: the only place the engine is allowed to meet Vue's reactivity. */
  function makeEngineCell(): { cell: VueRefCell<AdapterEngine | null>; kind: VueEngineRefKind } {
    if (hooks.shallowRef !== undefined) {
      counters.shallowEngineRefs += 1
      return {
        cell: hooks.shallowRef<AdapterEngine | null>(null),
        kind: hooks.markRaw === undefined ? 'shallow' : 'shallow-marked',
      }
    }
    // A `ref()` would deep-proxy the instance, which §4.2 forbids outright, so the engine stays a
    // plain value. The host loses reactivity on the reference; it keeps the reference.
    counters.plainEngineRefs += 1
    return { cell: { value: null }, kind: 'plain' }
  }

  function open(
    host: ReactiveSource<CanvasLike | null>,
    propsRef: { current: VueControllerProps | null },
    props: VueControllerProps,
    engineCell: VueRefCell<AdapterEngine | null>,
    status: VueRefCell<VueBindingStatus>,
    ready: VueRefCell<boolean>,
  ): VueBindingBox {
    const startedAt = clock.now()
    const ownerId = options.ownerId ?? 'vue'
    counters.bindings += 1
    const bindingId = `${ownerId}#binding-${counters.bindings}`
    const box: VueBindingBox = {
      controller: null as unknown as AdapterLifecycleController,
      scheduler: null as unknown as UpdateScheduler<unknown>,
      bindingId,
      sizeHandle: null,
      pending: null,
      lastDpr: options.dpr?.get() ?? 1,
      accumulated: {},
      alive: true,
      mounted: false,
      readyReported: false,
      statusOff: null,
    }

    box.scheduler = createUpdateScheduler<unknown>({
      clock,
      ...(options.timers === undefined ? {} : { timerHost: options.timers }),
      coalescing: options.coalescing ?? 'merge',
      ...(options.maxQueueLength === undefined ? {} : { maxQueueLength: options.maxQueueLength }),
      windowMs: options.windowMs ?? 0,
      apply: (batch) => applyBatch(box, propsRef.current, batch),
      onError: (cause, batchId) => {
        report(propsRef.current, new AdapterError('BINDING_CONFLICT', String(cause), { batchId }))
      },
    })

    const hostDuck: AdapterHost = {
      ownerId,
      // §7.2: reached only from `mount()`, i.e. only after the component is on the client.
      acquire: () => host.get(),
      createEngine: (config) => {
        counters.engineCreations += 1
        return factory(config)
      },
      createSizeObserver: (target) => makeSizeFacade(box, target),
      ...(options.dpr === undefined ? {} : { dpr: options.dpr }),
      ...(options.timers === undefined ? {} : { timers: options.timers }),
    }

    const maxDpr = props.maxDpr ?? options.maxDpr
    box.controller = createAdapterLifecycleController(hostDuck, {
      bindingId,
      ownership: options.ownership ?? 'owned',
      clock,
      autoStart: props.autoStart ?? options.autoStart ?? true,
      ...(props.preset === undefined ? {} : { preset: props.preset }),
      ...(props.semantic === undefined ? {} : { semantic: props.semantic }),
      ...(props.seed === undefined ? {} : { seed: props.seed }),
      ...(props.renderer === undefined ? {} : { renderer: props.renderer }),
      ...(props.animated === undefined ? {} : { animated: props.animated }),
      ...(maxDpr === undefined ? {} : { maxDpr }),
      onError: (error) => report(propsRef.current, error),
    })

    // §6.3: one lifecycle subscription per binding feeds the status cell, and the cell only moves when
    // the state actually moved — a notification per frame would be an update per frame.
    //
    // The gate reads a local, never the cell. `open()` runs inside the host's watcher, and reading
    // `status.value` there would register this very run as a subscriber of the cell it is about to
    // write; the write would then re-schedule the run, so a mount would cost a second, pointless pass.
    let lastStatus: VueBindingStatus = 'unbound'

    function seedStatus(next: VueBindingStatus): void {
      lastStatus = next
      status.value = next
      ready.value = isReadyState(next)
    }

    function publishStatus(next: VueBindingStatus): void {
      if (next === lastStatus) {
        counters.statusDeduped += 1
        return
      }
      lastStatus = next
      status.value = next
      ready.value = isReadyState(next)
      counters.statusUpdates += 1
    }

    box.statusOff = box.controller.subscribe((view) => publishStatus(view.state))
    // The state at creation is not a transition, so seed the cell instead of waiting for a notification.
    seedStatus(box.controller.state())

    box.mounted = box.controller.mount()
    counters.initDurationMs += Math.max(0, clock.now() - startedAt)
    // Re-seed after the attempt: the subscription covers moves, and this covers the terminal case where
    // the mount refused without ever notifying.
    seedStatus(box.controller.state())
    if (box.mounted) {
      live.add(box)
      const engine = box.controller.engine()
      if (engine !== null) {
        // §4.2 rules 1–2: the instance reaches Vue only through `shallowRef` + `markRaw`.
        const raw = hooks.markRaw === undefined ? engine : hooks.markRaw(engine)
        if (hooks.markRaw !== undefined) counters.markRawApplied += 1
        engineCell.value = raw
        if (!box.readyReported) {
          box.readyReported = true
          props.onReady?.(engine)
        }
      }
    }
    return box
  }

  function close(box: VueBindingBox): void {
    const startedAt = clock.now()
    box.alive = false
    live.delete(box)
    box.statusOff?.()
    box.statusOff = null
    box.scheduler.dispose()
    box.controller.destroy()
    counters.releases += 1
    const after = box.controller.stats()
    counters.engineDisposals += after.engineDisposals
    if (after.outstandingObservers !== 0 || after.openSubscriptions !== 0) {
      counters.unreleasedBindings += 1
    }
    counters.cleanupDurationMs += Math.max(0, clock.now() - startedAt)
  }

  /* ── §6.1 the owning composable ───────────────────────────────────────────────────── */

  function useGenerativeArt(
    host: ReactiveSource<CanvasLike | null>,
    source: ReactiveSource<VueControllerProps>,
  ): VueControllerHandle {
    counters.composables += 1
    attachScope()

    const propsRef: { current: VueControllerProps | null } = { current: null }
    const boxRef: VueRefCell<VueBindingBox | null> = plainCell<VueBindingBox | null>(null)
    const status = toCell<VueBindingStatus>('unbound')
    const ready = toCell(false)
    const engine = makeEngineCell()
    let applied: ComparableConfig | null = null
    let released = false

    function releaseBox(): void {
      const box = boxRef.value
      if (box === null) return
      close(box)
      boxRef.value = null
      engine.cell.value = null
      status.value = 'unbound'
      ready.value = false
    }

    function openBox(config: VueControllerProps): void {
      propsRef.current = config
      const box = open(host, propsRef, config, engine.cell, status, ready)
      boxRef.value = box
      applied = pickConfig(config)
      if (!box.mounted) {
        // The controller refused: either the host vanished between the watcher run and the mount, or
        // engine creation threw. §14.3 keeps that visible through `unavailable` instead of an exception.
        report(
          config,
          box.controller.error() ??
            new AdapterError('INVALID_LIFECYCLE_TRANSITION', 'Mount refused', {
              bindingId: box.bindingId,
            }),
        )
      }
    }

    /** §10.1's Config Diff → Configuration Patch, on the shared classifier. */
    function applyDiff(config: VueControllerProps): void {
      const box = boxRef.value
      if (box === null || applied === null) return
      const diff = diffConfiguration(applied, config)
      applied = pickConfig(config)
      if (diff.isEmpty) return
      if (diff.rebuild.length > 0) {
        // §10.1: these fields have no runtime setter, so the honest answer is a new binding. The Vue
        // watcher owns that decision (unlike React, where the memo dependency does it).
        releaseBox()
        counters.rebindings += 1
        openBox(config)
        return
      }
      if (diff.presetId !== null) {
        box.scheduler.enqueue({
          kind: 'preset',
          type: 'config.change',
          generation: box.controller.generation(),
          mergeKey: `${box.bindingId}#preset`,
          payload: diff.presetId,
        })
        drain(box)
      }
      if (diff.patch !== null) queueSemantic(box, diff.patch)
      if (diff.animated !== null) {
        box.scheduler.enqueue({
          kind: 'lifecycle',
          type: 'lifecycle.transition',
          generation: box.controller.generation(),
          payload: diff.animated,
        })
        drain(box)
      }
    }

    // §10.3: no `deep`, `flush: 'post'` by default (§10.4 — size-dependent work runs after DOM update).
    const stop = hooks.watchEffect(
      (onCleanup) => {
        onCleanup(() => {
          counters.watchCleanups += 1
        })
        const config = source.get()
        propsRef.current = config
        counters.watchRuns += 1
        const surface = host.get()
        if (boxRef.value === null) {
          if (surface === null) {
            // §7.2/§14.2: still setup, or the element is not attached. Nothing was created.
            counters.deferredMounts += 1
            applied = pickConfig(config)
            return
          }
          openBox(config)
          return
        }
        applyDiff(config)
      },
      { flush: options.flush ?? 'post' },
    )
    counters.watchers += 1

    track(() => {
      stop()
      counters.watchStops += 1
    })
    track(() => releaseBox())

    /** §7.2/§14.2: the client-side entry point, and the answer to a refused first attempt. */
    function mountNow(): boolean {
      const box = boxRef.value
      if (box !== null) return box.mounted
      const config = source.get()
      if (host.get() === null) {
        counters.deferredMounts += 1
        return false
      }
      openBox(config)
      return boxRef.value?.mounted ?? false
    }

    /** A mount attempt is one-shot on the controller, so a retry replaces rather than re-mounts. */
    function retryNow(): boolean {
      const box = boxRef.value
      if (box !== null && box.mounted) return false
      releaseBox()
      return mountNow()
    }

    const handle: VueControllerHandle = {
      get unavailable(): boolean {
        const box = boxRef.value
        return box === null || !box.mounted
      },
      get bindingId(): string | null {
        return boxRef.value?.bindingId ?? null
      },
      status,
      ready,
      engineRef: engine.cell,
      engineRefKind: engine.kind,
      state(): VueBindingStatus {
        return boxRef.value?.controller.state() ?? 'unbound'
      },
      controller(): AdapterLifecycleController | null {
        return boxRef.value?.controller ?? null
      },
      engine(): AdapterEngine | null {
        return boxRef.value?.controller.engine() ?? null
      },
      update(patch: AdapterSemanticPatch): boolean {
        const box = boxRef.value
        if (box === null) {
          counters.staleCallbacks += 1
          return false
        }
        return queueSemantic(box, patch)
      },
      setPreset(id: string): boolean {
        const box = boxRef.value
        if (box === null || !box.alive) {
          counters.staleCallbacks += 1
          return false
        }
        return box.controller.setPreset(id)
      },
      resize(width: number, height: number): boolean {
        const box = boxRef.value
        if (box === null || !box.alive) {
          counters.staleCallbacks += 1
          return false
        }
        const snapshot = box.sizeHandle?.snapshot()
        routeSize(box, {
          width,
          height,
          dpr: box.controller.dpr(),
          version: (snapshot?.version ?? 0) + 1,
          zeroSized: width === 0 || height === 0,
          timestamp: clock.now(),
        })
        return true
      },
      refreshSize(): boolean {
        const observation = boxRef.value?.sizeHandle?.refreshSize()
        return observation !== undefined && observation !== null
      },
      flush(): number {
        const batch = boxRef.value?.scheduler.flush()
        return batch?.events.length ?? 0
      },
      pause(): boolean {
        const box = boxRef.value
        if (box === null || !box.alive) return false
        const moved = box.controller.pause()
        if (moved) counters.lifecycleMoves += 1
        return moved
      },
      resume(): boolean {
        const box = boxRef.value
        if (box === null || !box.alive) return false
        const moved = box.controller.resume()
        if (moved) counters.lifecycleMoves += 1
        return moved
      },
      mount(): boolean {
        return mountNow()
      },
      retry(): boolean {
        return retryNow()
      },
      subscribe(listener: AdapterStateListener): () => void {
        const off = boxRef.value?.controller.subscribe(listener)
        return off ?? (() => undefined)
      },
      size(): SizedObservation | null {
        const box = boxRef.value
        const snapshot = box?.sizeHandle?.snapshot()
        if (box === null || snapshot === null || snapshot === undefined) return null
        return {
          width: snapshot.contentSize.width,
          height: snapshot.contentSize.height,
          dpr: box.controller.dpr(),
          version: snapshot.version,
          zeroSized: !snapshot.visible,
          timestamp: snapshot.timestamp,
        }
      },
      stats(): AdapterControllerStats | null {
        return boxRef.value?.controller.stats() ?? null
      },
      dispose(): boolean {
        if (released) return false
        released = true
        counters.manualDisposes += 1
        stop()
        counters.watchStops += 1
        releaseBox()
        return true
      },
      disposed(): boolean {
        return released
      },
    }

    return handle
  }

  /* ── §6.2 / §6.6 state and selection ──────────────────────────────────────────────── */

  function useEngineState<S extends VersionedSnapshot>(store: EngineStateStore<S>): VueRefCell<S> {
    attachScope()
    const out = toCell<S>(store.getSnapshot())
    const bridge: EngineStateBridge<S> = createStateBridge<S>(store, notifier ?? undefined, {
      clock,
      onError: (failure) => {
        // §15.3: a listener that threw is an adapter-visible failure, not an engine failure, and the
        // cell it was meant to update is the binding whose state diverged.
        report(
          undefined,
          new AdapterError('BINDING_CONFLICT', 'State listener failed', {
            listenerId: failure.listenerId,
            version: failure.version,
          }),
        )
      },
    })
    counters.storeBridges += 1
    const off = bridge.subscribe((snapshot) => {
      // §4.4: the bridge hands back the same reference while the version is unchanged, so this
      // comparison is an identity test and Vue schedules nothing on a false hit.
      if (snapshot === out.value) {
        counters.stateDeduped += 1
        return
      }
      out.value = snapshot
      counters.stateUpdates += 1
    })
    counters.storeSubscribes += 1
    track(() => {
      off()
      bridge.dispose()
      counters.storeReleases += 1
    })
    return out
  }

  function useEngineSelector<S extends VersionedSnapshot, T>(
    store: EngineStateStore<S>,
    selector: (snapshot: S) => T,
    equals?: (previous: T, next: T) => boolean,
  ): VueRefCell<T> {
    attachScope()
    const bridge = createStateBridge<S>(store, notifier ?? undefined, {
      clock,
      onError: (failure) => {
        report(
          undefined,
          new AdapterError('BINDING_CONFLICT', 'Selector listener failed', {
            listenerId: failure.listenerId,
            version: failure.version,
          }),
        )
      },
    })
    counters.storeBridges += 1
    // §6.6: the selector stays pure and the subscription is the bridge's cached projection, so the
    // re-evaluation count is bounded by snapshot versions rather than by component updates.
    const projection = bridge.select<T>(
      equals === undefined ? { select: selector } : { select: selector, equals },
    )
    counters.selectorSubscriptions += 1
    const out = toCell<T>(projection.current())
    const off = projection.subscribe((value) => {
      out.value = value
      counters.stateUpdates += 1
    })
    counters.storeSubscribes += 1
    track(() => {
      off()
      projection.dispose()
      bridge.dispose()
      counters.storeReleases += 1
    })
    return out
  }

  /* ── §6.4 events ──────────────────────────────────────────────────────────────────── */

  function useEngineEvent(
    type: string,
    handler: (event: EngineEvent) => void,
    eventOptions: VueEventOptions = {},
  ): void {
    attachScope()
    // §15.1: the subscription holds a shallow cell rather than the closure it was created with, so a
    // handler that is re-created by the host is picked up without a re-subscribe.
    const delegate: { handler: (event: EngineEvent) => void } = { handler }
    const dispatcher = options.events
    if (dispatcher === undefined) {
      // §5.2 presupposes an event source; this slice wired no Core emitter, so the refusal is counted
      // instead of pretending a subscription exists.
      counters.refusedEventSubscriptions += 1
      return
    }
    const deliver = (event: EngineEvent): void => {
      counters.eventDeliveries += 1
      try {
        delegate.handler(event)
      } catch (cause) {
        // §15.3: an event callback must not damage the dispatcher or the engine call.
        report(
          undefined,
          new AdapterError('BINDING_CONFLICT', 'Event handler failed', {
            type,
            cause: String(cause),
          }),
        )
      }
    }
    let latest: EngineEvent | null = null
    const subscription = dispatcher.subscribe(
      type,
      (event) => {
        if (eventOptions.latestOnly !== true || notifier === null) {
          deliver(event)
          return
        }
        // §15.2: fold to the newest event of the window, then one delivery per flush.
        latest = event
        notifier.notify(`evt#${type}`, () => {
          const pending = latest
          latest = null
          if (pending !== null) deliver(pending)
        })
      },
      {
        ...(eventOptions.once === undefined ? {} : { once: eventOptions.once }),
        ...(eventOptions.priority === undefined ? {} : { priority: eventOptions.priority }),
      },
    )
    counters.eventSubscriptions += 1
    track(() => subscription.unsubscribe())
  }

  /* ── §5.3 / §5.4 the injection seam ───────────────────────────────────────────────── */

  function provideEngine(handle: VueControllerHandle): void {
    hooks.provide?.(INJECTION_KEY, handle)
  }

  function useEngineInstance(): AdapterEngine | null {
    const injected = hooks.inject?.<VueControllerHandle>(INJECTION_KEY)
    return injected?.engine() ?? null
  }

  return {
    useGenerativeArt,
    useEngine: useGenerativeArt,
    provideEngine,
    useEngineInstance,
    useEngineState,
    useEngineSelector,
    useEngineStatus: (handle: VueControllerHandle): VueRefCell<VueBindingStatus> => handle.status,
    useEngineReady: (handle: VueControllerHandle): VueRefCell<boolean> => handle.ready,
    useEngineEvent,
    flushNotifications(): number {
      if (notifier === null) return 0
      const batch = notifier.flush()
      return batch?.events.length ?? 0
    },
    disposeAll(): number {
      if (bindingDisposed) return 0
      bindingDisposed = true
      return releaseResources()
    },
    stats(): VueBindingStats {
      return { ...counters, openBindings: live.size }
    },
  }
}
