/**
 * M6-08 — The React binding (GAQ-08-02, `writing-block (53).md`).
 *
 * `createReactBinding(hooks)` hands back hooks that a real React module can call while importing
 * nothing from React: §13.1 of the lifecycle spec's three primitives (`useRef`/`useEffect`/`useMemo`)
 * plus React 18's `useSyncExternalStore` (§8.2 "React 18 及以上版本优先采用 useSyncExternalStore") are
 * injected as duck contracts. That is what lets this slice add a React adapter with zero new
 * dependencies — and what makes the behaviour tested instead of merely intended.
 *
 * Spec clause → implementation → evidence:
 *  - §5.1 / §15.1 / §23.1 "禁止在 React Render 阶段创建 Engine Instance": the engine is created only
 *    inside an effect, only through `controller.mount()` → `host.acquire()`. `stats().domTouches`
 *    stays 0 until the first effect runs. A host ref that is still `null` defers the mount entirely
 *    (`stats().deferredMounts`) — the handle reads `unavailable`/`unbound` and no error is reported,
 *    which is §18.2's answer for SSR as well as the plan's host-missing case.
 *  - §13.5 size: the observer is created in the effect and released by the same cleanup, through
 *    M6-12's `createSizeObserver`, and the queue is M6-15's — so a burst is merged, invalid sizes are
 *    rejected by §3.6, and N observations cost one `engine.resize`. Work that lands after unmount is
 *    counted in `staleCallbacks` instead of being applied (§23.15).
 *  - §14.2 / §14.3 Strict Mode: the effect body is re-entrant by construction. No global flag
 *    short-circuits the second run; the first run's cleanup destroys its controller and the second
 *    opens a fresh one (`rebindings` counts those cycles). A destroyed controller cannot be
 *    resurrected, which is why `retry()` replaces rather than re-mounts.
 *  - §16.2 / §16.3 / §16.4: props are compared by field through the shared `diffConfiguration`, so a
 *    fresh object literal with equal values costs a render and nothing else. A semantic change routes
 *    to `engine.update`; only `seed`/`renderer`/`maxDpr` (and an opaque preset object) rebind. Batching
 *    needs a window *and* a timer host; without them the enqueue site drains the queue, since a task
 *    that never flushes would leave the binding looking healthy while the engine never moved.
 *  - §8.2 / §8.3 / §12: `useEngineState` and `useEngineSelector` sit on the M6-14 bridge, which owns
 *    snapshot stability and the `equals` second gate. A bridge is created on first subscribe (never
 *    during render) and disposed in the cleanup, so a Strict Mode cycle cannot end up listening to a
 *    disposed bridge.
 *  - §10.3 "使用经过验证的最新回调引用策略": handlers live in a per-component memo cell refreshed by a
 *    deps-less effect, so an inline arrow neither re-subscribes (§23.4) nor invokes a stale closure
 *    (§10.3's last sentence).
 *  - §20.4: `stats()` reports both render counts the spec separates (provider-side `renders`,
 *    read-only `consumerRenders`), the binding/subscription counts, initialization and cleanup duration
 *    (measured on the injected clock — plan decision D6 keeps thresholds out of the tests), plus the
 *    stale-callback count and the unreleased-binding count.
 *
 * Not claimed: `EngineProvider` (needs `createContext`, a React value this slice may not import),
 * `useTransition`/`Suspense` (the spec itself marks §15.3/§15.4 optional), and §10.4's `throttleMs`
 * for arbitrary event types — only `latestOnly` is implemented, against the injected timer host.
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
import {
  configSignature,
  diffConfiguration,
  mergeSemantic,
  semanticSignature,
} from '../config-diff'
import type { ComparableConfig } from '../config-diff'
import { AdapterError } from '../contract'
import type {
  AdapterEngine,
  AdapterEngineConfig,
  AdapterHost,
  AdapterSemanticPatch,
  CanvasLike,
  DprSource,
  HostRef,
  HostHooks,
  SizeObserverLike,
  TimerHandle,
  TimerHost,
} from '../contract'
import type { EngineEvent, EngineEventDispatcher, EventFilter } from '../events'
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
import type { BridgeStats, EngineStateBridge, EngineStateStore, VersionedSnapshot } from '../bridge'

/* ── host ducks ───────────────────────────────────────────────────────────────────── */

/** React 18's `useSyncExternalStore`, narrowed to what §8.2 asks of it. */
export interface ReactStoreHook {
  <T>(
    subscribe: (onChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T,
  ): T
}

/** §13.1's three primitives, plus the optional React 18 store hook. */
export interface ReactHostHooks extends HostHooks {
  useSyncExternalStore?: ReactStoreHook
}

/** The engine factory, injected so a test counts initializations instead of trusting a comment. */
export type EngineFactory = (config: AdapterEngineConfig) => AdapterEngine

/** Production default: the config reaches `createGenerativeArt` unchanged (§12.4 — no dialect). */
export function createRuntimeEngine(config: AdapterEngineConfig): AdapterEngine {
  const { target, ...rest } = config
  return createGenerativeArt({
    ...rest,
    target: target as unknown as GenerativeArtConfig['target'],
  })
}

/* ── options, props, surface ──────────────────────────────────────────────────────── */

export interface ReactBindingOptions {
  readonly ownerId?: string
  readonly clock?: PerfClock
  readonly timers?: TimerHost
  readonly createEngine?: EngineFactory
  /** §13.5 rung 1. Absent ⇒ M6-12's ladder degrades to `window-resize` / `manual`. */
  readonly ResizeObserverCtor?: ResizeObserverConstructorLike
  readonly windowLike?: WindowLike
  readonly dpr?: DprSource
  readonly maxDpr?: number
  /** §13.5 "对连续尺寸变化进行合理合并" — the window itself belongs to M6-12. */
  readonly sizeMergeWindowMs?: number
  readonly sizeMergePolicy?: SizeMergePolicy
  /** §20.3 batch window for props-driven work; `0` means flush-on-demand only. */
  readonly windowMs?: number
  readonly coalescing?: CoalescingPolicy
  readonly maxQueueLength?: number
  readonly ownership?: EngineOwnership
  readonly autoStart?: boolean
  readonly events?: EngineEventDispatcher
  readonly onError?: (error: AdapterError) => void
}

export interface ReactControllerProps extends ComparableConfig {
  readonly autoStart?: boolean
  readonly onReady?: (engine: AdapterEngine) => void
  readonly onError?: (error: AdapterError) => void
  readonly onSize?: (observation: SizedObservation) => void
}

export type ReactBindingStatus = AdapterLifecycleState | 'unbound'

export interface ReactControllerHandle {
  /** `true` while no live, mounted binding exists — an SSR render, or a host ref still `null`. */
  readonly unavailable: boolean
  readonly bindingId: string | null
  state(): ReactBindingStatus
  controller(): AdapterLifecycleController | null
  engine(): AdapterEngine | null
  /** Queue a semantic patch; N calls inside one window cost one `engine.update` (§20.3). */
  update(patch: AdapterSemanticPatch): boolean
  setPreset(id: string): boolean
  resize(width: number, height: number): boolean
  /** §5.4 rung 3 — an explicit pull, merged like any other observation. */
  refreshSize(): boolean
  /** Run the queued work now; returns how many items the batch carried. */
  flush(): number
  pause(): boolean
  resume(): boolean
  /** Open a fresh binding after one reported `unavailable` (§14.2: a mount attempt is one-shot). */
  retry(): boolean
  subscribe(listener: AdapterStateListener): () => void
  size(): SizedObservation | null
  stats(): AdapterControllerStats | null
}

export interface ReactBindingStats {
  readonly renders: number
  /** §20.4 Consumer Render Count — renders of the components that only read (§9/§10/§12 hooks). */
  readonly consumerRenders: number
  /** §18.2 / §5.1 — mount attempts that found no host, i.e. the deferred-SSR path. */
  readonly deferredMounts: number
  /** A props diff that arrived while no binding existed; refused by design, never silently dropped. */
  readonly unmountedDiffs: number
  readonly bindings: number
  readonly rebindings: number
  readonly releases: number
  readonly engineCreations: number
  readonly engineDisposals: number
  readonly patchEnqueues: number
  readonly patchApplies: number
  readonly presetSwitches: number
  readonly lifecycleMoves: number
  readonly resizeEnqueues: number
  readonly resizeApplies: number
  readonly coalescedResizes: number
  readonly refusedResizes: number
  readonly flushes: number
  readonly memos: number
  readonly signatures: number
  readonly storeBridges: number
  readonly storeSubscribes: number
  readonly storeReleases: number
  readonly eventSubscriptions: number
  readonly refusedEventSubscriptions: number
  readonly eventDeliveries: number
  readonly coalescedEvents: number
  /** §20.4 Binding Count, as a gauge rather than a cumulative total. */
  readonly openBindings: number
  /** §20.4 Stale Callback Count — work that arrived after its binding was gone. */
  readonly staleCallbacks: number
  /** §20.4 Unreleased Binding Count — cleanups that left an observer or subscription behind. */
  readonly unreleasedBindings: number
  /** §20.4 Initialization / Cleanup Duration, measured on the injected clock. */
  readonly initDurationMs: number
  readonly cleanupDurationMs: number
  /** §9.1 — notifications that were not a lifecycle move, i.e. re-renders the adapter refused. */
  readonly statusDeduped: number
  readonly statusUpdates: number
  readonly errors: number
}

/** §8.2's triple, for a host that calls its own `useSyncExternalStore`. */
export interface ReactStoreTriple<S> {
  subscribe(onChange: () => void): () => void
  getSnapshot(): S
  getServerSnapshot(): S
  bridgeStats(): BridgeStats | null
  dispose(): boolean
}

export interface ReactEventOptions {
  readonly once?: boolean
  readonly priority?: number
  readonly filter?: EventFilter | ((event: EngineEvent) => boolean)
  /** §10.4 `latestOnly`: coalesce a burst to its newest event inside the gate window. */
  readonly latestOnly?: boolean
  readonly gateWindowMs?: number
}

export interface SelectorSubscriptionRef<T> {
  current(): T
  subscribe(listener: (value: T) => void): () => void
  dispose(): void
}

export interface ReactBinding {
  useGenerativeArtController<T extends CanvasLike>(
    hostRef: HostRef<T>,
    props: ReactControllerProps,
  ): ReactControllerHandle
  useEngineStore<S extends VersionedSnapshot>(
    store: EngineStateStore<S>,
    options?: { readonly serverSnapshot?: S },
  ): ReactStoreTriple<S>
  /** §8.2 verbatim: `useEngineState(store)`. */
  useEngineState<S extends VersionedSnapshot>(
    store: EngineStateStore<S>,
    options?: { readonly serverSnapshot?: S },
  ): S
  /** §12.2 verbatim: pure selector + optional equality function. */
  useEngineSelector<S extends VersionedSnapshot, T>(
    store: EngineStateStore<S>,
    selector: (snapshot: S) => T,
    equalityFn?: (previous: T, next: T) => boolean,
  ): T
  /** §9.1 — lifecycle state only, never "every runtime event". */
  useEngineStatus(handle: ReactControllerHandle): ReactBindingStatus
  /** §9.2 — usable, which is *not* the same claim as "a frame was presented". */
  useEngineReady(handle: ReactControllerHandle): boolean
  /** §10.1/§10.2 — subscribe after mount, unsubscribe on unmount, always run the latest handler. */
  useEngineEvent(
    type: string,
    handler: (event: EngineEvent) => void,
    options?: ReactEventOptions,
  ): void
  stats(): ReactBindingStats
}

/* ── internals ────────────────────────────────────────────────────────────────────── */

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

interface MutableStats {
  renders: number
  consumerRenders: number
  deferredMounts: number
  unmountedDiffs: number
  bindings: number
  rebindings: number
  releases: number
  engineCreations: number
  engineDisposals: number
  patchEnqueues: number
  patchApplies: number
  presetSwitches: number
  lifecycleMoves: number
  resizeEnqueues: number
  resizeApplies: number
  coalescedResizes: number
  refusedResizes: number
  flushes: number
  memos: number
  signatures: number
  storeBridges: number
  storeSubscribes: number
  storeReleases: number
  eventSubscriptions: number
  refusedEventSubscriptions: number
  eventDeliveries: number
  coalescedEvents: number
  staleCallbacks: number
  unreleasedBindings: number
  initDurationMs: number
  cleanupDurationMs: number
  statusDeduped: number
  statusUpdates: number
  errors: number
}

function initialStats(): MutableStats {
  return {
    renders: 0,
    consumerRenders: 0,
    deferredMounts: 0,
    unmountedDiffs: 0,
    bindings: 0,
    rebindings: 0,
    releases: 0,
    engineCreations: 0,
    engineDisposals: 0,
    patchEnqueues: 0,
    patchApplies: 0,
    presetSwitches: 0,
    lifecycleMoves: 0,
    resizeEnqueues: 0,
    resizeApplies: 0,
    coalescedResizes: 0,
    refusedResizes: 0,
    flushes: 0,
    memos: 0,
    signatures: 0,
    storeBridges: 0,
    storeSubscribes: 0,
    storeReleases: 0,
    eventSubscriptions: 0,
    refusedEventSubscriptions: 0,
    eventDeliveries: 0,
    coalescedEvents: 0,
    staleCallbacks: 0,
    unreleasedBindings: 0,
    initDurationMs: 0,
    cleanupDurationMs: 0,
    statusDeduped: 0,
    statusUpdates: 0,
    errors: 0,
  }
}

interface BindingBox {
  controller: AdapterLifecycleController
  scheduler: UpdateScheduler<unknown>
  readonly bindingId: string
  sizeHandle: HostSizeObserverHandle | null
  pending: ResizeCandidate | null
  lastDpr: number
  accumulated: AdapterSemanticPatch
  baseline: ComparableConfig
  alive: boolean
  readyReported: boolean
  mounted: boolean
}

interface StoreLink<S extends VersionedSnapshot> {
  subscribe(onChange: () => void): () => void
  read(): S
  select<T>(
    selector: (snapshot: S) => T,
    equals: ((previous: T, next: T) => boolean) | undefined,
  ): SelectorSubscriptionRef<T>
  dispose(): boolean
  stats(): BridgeStats | null
}

/**
 * One lazily-created bridge per mount. The bridge's own §8.3 policy releases the store subscription
 * when the last listener leaves; `dispose()` is the unmount path that releases the bridge object, and
 * a later subscribe builds a new one — which is the difference between a Strict Mode cycle that keeps
 * working and one that silently goes deaf.
 */
function createStoreLink<S extends VersionedSnapshot>(
  store: EngineStateStore<S>,
  counters: MutableStats,
  clock: PerfClock,
  onBridgeError: (cause: string, version: number) => void,
): StoreLink<S> {
  let bridge: EngineStateBridge<S> | null = null

  function ensure(): EngineStateBridge<S> {
    if (bridge !== null && !bridge.stats().disposed) return bridge
    bridge = createStateBridge<S>(store, undefined, {
      clock,
      onError: (failure) => {
        // §8.2 already isolated the listener; the host is told, the store never is.
        counters.errors += 1
        onBridgeError(failure.cause, failure.version)
      },
    })
    counters.storeBridges += 1
    return bridge
  }

  return {
    subscribe(onChange: () => void): () => void {
      const created = ensure()
      counters.storeSubscribes += 1
      const off = created.subscribe(() => onChange())
      return () => {
        counters.storeReleases += 1
        off()
      }
    },
    read(): S {
      // `useSyncExternalStore` reads during render, i.e. possibly before any effect attached a bridge.
      return bridge === null || bridge.stats().disposed
        ? store.getSnapshot()
        : bridge.latestSnapshot()
    },
    select<T>(
      selector: (snapshot: S) => T,
      equals: ((previous: T, next: T) => boolean) | undefined,
    ): SelectorSubscriptionRef<T> {
      return ensure().select<T>({
        select: selector,
        ...(equals === undefined ? {} : { equals }),
      })
    },
    dispose(): boolean {
      if (bridge === null) return false
      const released = bridge.dispose()
      counters.storeReleases += released ? 1 : 0
      bridge = null
      return released
    },
    stats(): BridgeStats | null {
      return bridge === null ? null : bridge.stats()
    },
  }
}

/** §10.4's `latestOnly`, without a Core emitter to lean on: one gate, one injected timer host. */
function createLatestGate(
  timers: TimerHost | undefined,
  windowMs: number,
  deliver: (event: EngineEvent) => void,
): { push(event: EngineEvent): number; cancel(): void } {
  let pending: EngineEvent | null = null
  let handle: TimerHandle | null = null
  let coalesced = 0
  return {
    push(event: EngineEvent): number {
      if (timers === undefined) {
        deliver(event)
        return coalesced
      }
      if (pending !== null) coalesced += 1
      pending = event
      if (handle === null) {
        handle = timers.setTimeout(() => {
          handle = null
          const next = pending
          pending = null
          if (next !== null) deliver(next)
        }, windowMs)
      }
      return coalesced
    },
    cancel(): void {
      if (handle !== null && timers !== undefined) timers.clearTimeout(handle)
      handle = null
      pending = null
    },
  }
}

/* ── the binding ──────────────────────────────────────────────────────────────────── */

/** Build a React binding against one host's hook implementations. Zero `import 'react'`. */
export function createReactBinding(
  hooks: ReactHostHooks,
  options: ReactBindingOptions = {},
): ReactBinding {
  const clock = options.clock ?? SYSTEM_CLOCK
  const factory = options.createEngine ?? createRuntimeEngine
  const counters = initialStats()
  const live = new Set<BindingBox>()

  function report(props: ReactControllerProps | null | undefined, error: AdapterError): void {
    counters.errors += 1
    props?.onError?.(error)
    options.onError?.(error)
  }

  /**
   * §16.2's delivery guarantee. A window plus a timer host is what makes batching possible; with
   * neither, an enqueued task would sit in the queue forever and the engine would silently never move.
   * So the default (no `timers`) configuration drains at the point of enqueueing, and the batching
   * configuration keeps the collapse the scheduler is there to provide.
   */
  const batched = options.timers !== undefined && (options.windowMs ?? 0) > 0
  function drain(box: BindingBox): void {
    if (!batched) box.scheduler.flush()
  }

  function routeSize(box: BindingBox, observation: SizedObservation): void {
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
      // §10.3 — the pair carries two transactions, so the queued one runs before this one is queued.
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
    drain(box)
  }

  function applyBatch(
    box: BindingBox,
    props: ReactControllerProps | null,
    batch: NotificationBatch<unknown>,
  ): void {
    counters.flushes += 1
    if (!box.alive) {
      // §23.15 — the timer outlived the component. Counted, never applied.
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
        const want = event.payload === true
        const moved = want ? box.controller.resume() : box.controller.pause()
        if (moved) counters.lifecycleMoves += 1
      }
    }
  }

  /** The one seam where a size source is built, so no host ever writes its own DPR arithmetic. */
  function makeSizeFacade(
    box: BindingBox,
    propsRef: HostRef<ReactControllerProps>,
    target: CanvasLike,
  ): SizeObserverLike {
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
        routeSize(box, observation)
        if (box.alive) propsRef.current?.onSize?.(observation)
      },
    })
    box.sizeHandle = handle
    return {
      // M6-12's handle observes at construction; the controller only needs the ledger's release.
      observe: () => undefined,
      unobserve: () => undefined,
      disconnect: () => handle.disconnect(),
    }
  }

  function open(
    hostRef: HostRef<CanvasLike>,
    propsRef: HostRef<ReactControllerProps>,
    props: ReactControllerProps,
  ): BindingBox {
    const startedAt = clock.now()
    const ownerId = options.ownerId ?? 'react'
    counters.bindings += 1
    const bindingId = `${ownerId}#binding-${counters.bindings}`
    const box: BindingBox = {
      controller: null as unknown as AdapterLifecycleController,
      scheduler: null as unknown as UpdateScheduler<unknown>,
      bindingId,
      sizeHandle: null,
      pending: null,
      lastDpr: options.dpr?.get() ?? 1,
      accumulated: {},
      baseline: {},
      alive: true,
      readyReported: false,
      mounted: false,
    }

    box.scheduler = createUpdateScheduler<unknown>({
      clock,
      ...(options.timers === undefined ? {} : { timerHost: options.timers }),
      coalescing: options.coalescing ?? 'merge',
      ...(options.maxQueueLength === undefined ? {} : { maxQueueLength: options.maxQueueLength }),
      windowMs: options.windowMs ?? 0,
      apply: (batch) => applyBatch(box, propsRef.current, batch),
      onError: (cause, batchId) => {
        // §15.1 has no "the host's apply threw" bucket; BINDING is the family that describes a binding
        // whose applied state diverged from what the host asked for, with the real cause along.
        report(propsRef.current, new AdapterError('BINDING_CONFLICT', String(cause), { batchId }))
      },
    })

    const host: AdapterHost = {
      ownerId,
      // §5.1: this call *is* the render-phase separation — it happens nowhere else.
      acquire: () => hostRef.current,
      createEngine: (config) => {
        counters.engineCreations += 1
        return factory(config)
      },
      createSizeObserver: (target) => makeSizeFacade(box, propsRef, target),
      ...(options.dpr === undefined ? {} : { dpr: options.dpr }),
      ...(options.timers === undefined ? {} : { timers: options.timers }),
    }

    const maxDpr = props.maxDpr ?? options.maxDpr
    box.controller = createAdapterLifecycleController(host, {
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

    box.baseline = pickConfig(props)
    box.mounted = box.controller.mount()
    counters.initDurationMs += Math.max(0, clock.now() - startedAt)
    if (box.mounted) {
      live.add(box)
      const engine = box.controller.engine()
      if (engine !== null && !box.readyReported) {
        box.readyReported = true
        // §4.2 constraint 6: `onReady` never runs during render — this is an effect body.
        propsRef.current?.onReady?.(engine)
      }
    }
    return box
  }

  function close(box: BindingBox): void {
    const startedAt = clock.now()
    box.alive = false
    live.delete(box)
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

  /** §16.3's rebuild class: fields Core cannot absorb on a live instance. */
  function rebuildKey(config: ComparableConfig): string {
    return [
      config.seed === undefined ? '' : String(config.seed),
      config.renderer ?? '',
      config.maxDpr === undefined ? '' : String(config.maxDpr),
      typeof config.preset === 'object' && config.preset !== null ? 'object' : 'id',
    ].join('#')
  }

  function useGenerativeArtController<T extends CanvasLike>(
    hostRef: HostRef<T>,
    props: ReactControllerProps,
  ): ReactControllerHandle {
    counters.renders += 1

    const propsRef = hooks.useRef<ReactControllerProps>(props)
    const boxRef = hooks.useRef<BindingBox | null>(null)
    const everMounted = hooks.useRef(false)
    const surface = hostRef as HostRef<CanvasLike>
    // `HostRef.current` is nullable because it models an unattached DOM ref. The listener set and the
    // controller attachment are seeded once per component and never cleared, so they live in a memo
    // cell instead: same lifetime, total type, no `null` guard on every read.
    const slots = hooks.useMemo(
      () => ({
        listeners: new Set<AdapterStateListener>(),
        controller: null as AdapterLifecycleController | null,
        off: null as (() => void) | null,
      }),
      [],
    )

    // §10.3 / §23.4 — the latest props land in a ref after every render, so nothing re-subscribes for
    // a new arrow-function identity and no invocation reads an outdated closure.
    hooks.useEffect(() => {
      propsRef.current = props
    })

    function sync(): void {
      const target = boxRef.current?.controller ?? null
      if (target === slots.controller) return
      slots.off?.()
      slots.off = null
      slots.controller = target
      if (target !== null) {
        slots.off = target.subscribe((view) => {
          for (const listener of Array.from(slots.listeners)) listener(view)
        })
      }
    }

    function release(): void {
      const box = boxRef.current
      if (box === null) return
      close(box)
      boxRef.current = null
      sync()
    }

    function mount(): void {
      if (boxRef.current !== null) return
      // §18.2 / §5.1: an unattached host ref is the *normal* state of a server render and of the first
      // commit before a ref is filled. Building a controller anyway would call `mount()` on it, and the
      // controller's honest answer to "no surface" is `RESOURCE_SCOPE_NOT_FOUND` — so an SSR render
      // would report an error nobody asked for and land the binding in `failed`. Deferring instead keeps
      // the handle `unavailable`/`unbound` and leaves `retry()` the way to complete the mount.
      if (surface.current === null) {
        counters.deferredMounts += 1
        return
      }
      if (everMounted.current) counters.rebindings += 1
      everMounted.current = true
      // The props ref is seeded on the first render and never cleared, so the closure only ever
      // supplies that initial value — the engine is configured from the render that mounted it.
      boxRef.current = open(surface, propsRef, propsRef.current ?? props)
      sync()
    }

    function queueSemantic(patch: AdapterSemanticPatch): boolean {
      const box = boxRef.current
      if (box === null || !box.alive) {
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

    const handle: ReactControllerHandle = {
      get unavailable(): boolean {
        const box = boxRef.current
        return box === null || !box.mounted
      },
      get bindingId(): string | null {
        return boxRef.current?.bindingId ?? null
      },
      state(): ReactBindingStatus {
        return boxRef.current?.controller.state() ?? 'unbound'
      },
      controller(): AdapterLifecycleController | null {
        return boxRef.current?.controller ?? null
      },
      engine(): AdapterEngine | null {
        return boxRef.current?.controller.engine() ?? null
      },
      update(patch: AdapterSemanticPatch): boolean {
        return queueSemantic(patch)
      },
      setPreset(id: string): boolean {
        const box = boxRef.current
        if (box === null || !box.alive) {
          counters.staleCallbacks += 1
          return false
        }
        return box.controller.setPreset(id)
      },
      resize(width: number, height: number): boolean {
        const box = boxRef.current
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
        // M6-12's rung 3 pulls the target and re-publishes through `onSize`, i.e. through the merge.
        const observation = boxRef.current?.sizeHandle?.refreshSize()
        return observation !== undefined && observation !== null
      },
      flush(): number {
        const batch = boxRef.current?.scheduler.flush()
        return batch?.events.length ?? 0
      },
      pause(): boolean {
        const box = boxRef.current
        if (box === null || !box.alive) return false
        const moved = box.controller.pause()
        if (moved) counters.lifecycleMoves += 1
        return moved
      },
      resume(): boolean {
        const box = boxRef.current
        if (box === null || !box.alive) return false
        const moved = box.controller.resume()
        if (moved) counters.lifecycleMoves += 1
        return moved
      },
      retry(): boolean {
        if (boxRef.current !== null && boxRef.current.mounted) return false
        release()
        mount()
        return boxRef.current?.mounted ?? false
      },
      subscribe(listener: AdapterStateListener): () => void {
        slots.listeners.add(listener)
        sync()
        let subscribed = true
        return () => {
          if (!subscribed) return
          subscribed = false
          slots.listeners.delete(listener)
        }
      },
      size(): SizedObservation | null {
        const box = boxRef.current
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
        return boxRef.current?.controller.stats() ?? null
      },
    }

    const rebuild = hooks.useMemo(() => {
      counters.memos += 1
      counters.signatures += 1
      return rebuildKey(props)
    }, [props.seed, props.renderer, props.maxDpr, typeof props.preset])
    // `props.preset` and not `typeof props.preset`: §16.3 puts a preset **id** in the patch class, so
    // `'flow' → 'spiral'` has to move the dependency or the effect below never learns about it and the
    // engine keeps rendering the old preset. The object form is handled by `rebuild` above.
    const signature = hooks.useMemo(() => {
      counters.memos += 1
      counters.signatures += 1
      return configSignature(props)
    }, [rebuild, semanticSignature(props.semantic), props.preset, props.animated])

    // Effect A — the binding's life, keyed on the rebuild class only.
    hooks.useEffect(() => {
      mount()
      return () => release()
    }, [rebuild])

    // Effect B — the patch class. Its first run only measures the diff against what the engine was
    // created with, which is the same config, so it stays silent (§16.2).
    hooks.useEffect(() => {
      const box = boxRef.current
      if (box === null) {
        // Not §23.15's stale callback: nothing was ever mounted, so nothing arrived too late. The props
        // are not lost either — `mount()` configures the engine from the latest props object, which is
        // exactly why a deferred SSR render needs no replay of its declarative config.
        counters.unmountedDiffs += 1
        return
      }
      const diff = diffConfiguration(box.baseline, props)
      if (diff.isEmpty) return
      box.baseline = pickConfig(props)
      if (diff.rebuild.length > 0) {
        // The classifier asked for a new binding. `rebuildKey` should already have produced one, so
        // arriving here means a rebuild-class field moved without changing the key this binding
        // watches — report it instead of patching a config Core cannot absorb (§16.3).
        report(
          props,
          new AdapterError('BINDING_CONFLICT', 'Config change requires a new binding', {
            fields: diff.rebuild.length,
            generation: box.controller.generation(),
          }),
        )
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
      if (diff.patch !== null) queueSemantic(diff.patch)
      if (diff.animated !== null) {
        box.scheduler.enqueue({
          kind: 'lifecycle',
          type: 'lifecycle.transition',
          generation: box.controller.generation(),
          payload: diff.animated,
        })
        drain(box)
      }
    }, [signature])

    return handle
  }

  /* ── §8.2 external store ─────────────────────────────────────────────────────────── */

  function useEngineStore<S extends VersionedSnapshot>(
    store: EngineStateStore<S>,
    storeOptions: { readonly serverSnapshot?: S } = {},
  ): ReactStoreTriple<S> {
    // §20.4 separates the two render counts, so the read-only side is counted on its own. It is a
    // counter, not a side effect: nothing here touches the host.
    counters.consumerRenders += 1
    const optionsRef = hooks.useRef(storeOptions)
    hooks.useEffect(() => {
      optionsRef.current = storeOptions
    })
    const link = hooks.useMemo(
      () => createStoreLink(store, counters, clock, () => undefined),
      [store],
    )
    const triple = hooks.useMemo<ReactStoreTriple<S>>(
      () => ({
        subscribe: (onChange: () => void) => link.subscribe(onChange),
        getSnapshot: () => link.read(),
        getServerSnapshot: () => optionsRef.current?.serverSnapshot ?? link.read(),
        bridgeStats: () => link.stats(),
        dispose: () => link.dispose(),
      }),
      [link],
    )
    hooks.useEffect(() => () => link.dispose(), [link])
    return triple
  }

  function useEngineState<S extends VersionedSnapshot>(
    store: EngineStateStore<S>,
    storeOptions: { readonly serverSnapshot?: S } = {},
  ): S {
    const triple = useEngineStore(store, storeOptions)
    if (hooks.useSyncExternalStore !== undefined) {
      return hooks.useSyncExternalStore(
        triple.subscribe,
        triple.getSnapshot,
        triple.getServerSnapshot,
      )
    }
    return triple.getSnapshot()
  }

  function useEngineSelector<S extends VersionedSnapshot, T>(
    store: EngineStateStore<S>,
    selector: (snapshot: S) => T,
    equalityFn?: (previous: T, next: T) => boolean,
  ): T {
    counters.consumerRenders += 1
    // A memo cell rather than refs: the projection below is long-lived and must read the *current*
    // selector without re-subscribing when its identity changes (§12.3, §23.4). The cell is seeded on
    // the first render and only ever overwritten, so the reads stay total.
    const delegate = hooks.useMemo(
      () =>
        ({ selector, equals: equalityFn }) as {
          selector: (snapshot: S) => T
          equals: ((previous: T, next: T) => boolean) | undefined
        },
      [],
    )
    hooks.useEffect(() => {
      delegate.selector = selector
      delegate.equals = equalityFn
    })
    const link = hooks.useMemo(
      () => createStoreLink(store, counters, clock, () => undefined),
      [store],
    )
    const subRef = hooks.useRef<SelectorSubscriptionRef<T> | null>(null)
    // One projection per component, delegating through refs: an inline selector on the next render
    // neither re-subscribes nor loses the versioned cache (§12.3 "选择结果应尽量保持稳定引用").
    function ensureSelector(): SelectorSubscriptionRef<T> {
      const existing = subRef.current
      if (existing !== null) return existing
      const created = link.select<T>(
        (snapshot: S) => delegate.selector(snapshot),
        (previous: T, next: T) => {
          // `equals` may appear or disappear between renders, so the gate is read at call time and
          // falls back to the §12.4 default rather than to the bridge's own.
          const compare = delegate.equals
          return compare === undefined ? Object.is(previous, next) : compare(previous, next)
        },
      )
      subRef.current = created
      return created
    }
    hooks.useEffect(
      () => () => {
        const created = subRef.current
        if (created !== null) {
          created.dispose()
          subRef.current = null
        }
        link.dispose()
      },
      [link],
    )
    const read = (): T => subRef.current?.current() ?? selector(store.getSnapshot())
    if (hooks.useSyncExternalStore !== undefined) {
      return hooks.useSyncExternalStore(
        (onChange: () => void) => ensureSelector().subscribe(() => onChange()),
        read,
        read,
      )
    }
    return read()
  }

  /* ── §9 status / ready ───────────────────────────────────────────────────────────── */

  function createStatusSource(handle: ReactControllerHandle) {
    const listeners = new Set<() => void>()
    let current = handle.state()
    let off: (() => void) | null = null
    return {
      getSnapshot: (): ReactBindingStatus => current,
      subscribe(onChange: () => void): () => void {
        listeners.add(onChange)
        if (off === null) {
          off = handle.subscribe((view) => {
            if (view.state === current) {
              // §9.1: a notification that is not a lifecycle move must not cost a re-render.
              counters.statusDeduped += 1
              return
            }
            current = view.state
            counters.statusUpdates += 1
            for (const listener of Array.from(listeners)) listener()
          })
        }
        return () => {
          listeners.delete(onChange)
          if (listeners.size === 0 && off !== null) {
            off()
            off = null
          }
        }
      },
    }
  }

  function useEngineStatus(handle: ReactControllerHandle): ReactBindingStatus {
    counters.consumerRenders += 1
    // Deps are deliberately empty (§23.4): a fresh props object every render means a fresh `handle`
    // literal, and re-creating the source would re-subscribe on every render for no reason. The handle
    // stays valid because every member of it reads the live binding box instead of closing over one.
    const source = hooks.useMemo(() => createStatusSource(handle), [])
    if (hooks.useSyncExternalStore !== undefined) {
      return hooks.useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
    }
    return source.getSnapshot()
  }

  function useEngineReady(handle: ReactControllerHandle): boolean {
    const status = useEngineStatus(handle)
    // §9.2/§9.3: ready means usable. `active` is running and `suspended` was running — all three are
    // past initialization, and none of them claims a frame was presented.
    return status === 'ready' || status === 'active' || status === 'suspended'
  }

  /* ── §10 events ──────────────────────────────────────────────────────────────────── */

  function useEngineEvent(
    type: string,
    handler: (event: EngineEvent) => void,
    eventOptions: ReactEventOptions = {},
  ): void {
    counters.consumerRenders += 1
    // Same memo cell as the selector: the subscription outlives every handler closure, so the handler is
    // read at delivery time (§10.3 "使用经过验证的最新回调引用策略").
    const delegate = hooks.useMemo(
      () => ({ handler }) as { handler: (event: EngineEvent) => void },
      [],
    )
    hooks.useEffect(() => {
      delegate.handler = handler
    })

    hooks.useEffect(() => {
      const dispatcher = options.events
      if (dispatcher === undefined) {
        // §5.2 presupposes an event source; this slice wired no Core emitter, so the binding counts
        // the refusal rather than pretending a subscription exists.
        counters.refusedEventSubscriptions += 1
        return
      }
      // The gate is per subscription, which is what makes its coalescing attributable to this hook.
      let coalesced = 0
      const gate =
        eventOptions.latestOnly === true
          ? createLatestGate(options.timers, eventOptions.gateWindowMs ?? 0, (event) => {
              counters.eventDeliveries += 1
              delegate.handler(event)
            })
          : null
      const subscription = dispatcher.subscribe(
        type,
        (event) => {
          if (gate === null) {
            counters.eventDeliveries += 1
            delegate.handler(event)
            return
          }
          const total = gate.push(event)
          counters.coalescedEvents += Math.max(0, total - coalesced)
          coalesced = total
        },
        {
          ...(eventOptions.once === undefined ? {} : { once: eventOptions.once }),
          ...(eventOptions.priority === undefined ? {} : { priority: eventOptions.priority }),
          ...(eventOptions.filter === undefined ? {} : { filter: eventOptions.filter }),
        },
      )
      counters.eventSubscriptions += 1
      return () => {
        gate?.cancel()
        subscription.unsubscribe()
      }
      // `eventOptions` is deliberately not a dep: §10.3 asks for one subscription whose handler is
      // read fresh at delivery time, and an inline options object would otherwise re-subscribe.
    }, [type])
  }

  return {
    useGenerativeArtController,
    useEngineStore,
    useEngineState,
    useEngineSelector,
    useEngineStatus,
    useEngineReady,
    useEngineEvent,
    stats(): ReactBindingStats {
      return { ...counters, openBindings: live.size }
    },
  }
}

/** The host-facing field subset of a props object, so a diff baseline never carries callbacks. */
function pickConfig(props: ComparableConfig): ComparableConfig {
  return {
    ...(props.preset === undefined ? {} : { preset: props.preset }),
    ...(props.semantic === undefined ? {} : { semantic: props.semantic }),
    ...(props.seed === undefined ? {} : { seed: props.seed }),
    ...(props.renderer === undefined ? {} : { renderer: props.renderer }),
    ...(props.animated === undefined ? {} : { animated: props.animated }),
    ...(props.maxDpr === undefined ? {} : { maxDpr: props.maxDpr }),
  }
}
