/**
 * M6-11 — The one Adapter lifecycle controller (GAQ-08-01, `writing-block (56).md` §3, §11, §12,
 * §14; `writing-block (52).md` §5.3, §6).
 *
 * This file is the single shared substrate for React, Vue and the custom element (§12.4 "Adapter 不得
 * 复制 Core Runtime", plan decision D4): a host binding supplies an {@link AdapterHost} and gets a
 * controller, and the three framework paths then run the same contract suite in Step 9. What the
 * controller guarantees, and what `controller.test.ts` proves with a fake host and counters:
 *
 *  - **11 states, table-driven** (§3.1 verbatim). The transition graph is data
 *    ({@link ADAPTER_TRANSITIONS}), so the test can compare each state's outgoing edge set
 *    item-by-item instead of trusting this paragraph.
 *  - **`ready` ≠ `active`** (§3.2): an initialised engine is not yet a host that is driving it.
 *  - **Deferred Initialization** (§13, plan §12.4): `host.acquire()` is called from `mount()` and
 *    nowhere earlier, so importing and constructing costs zero DOM touches (`stats().domTouches`).
 *  - **One engine per binding** — `createEngine` is called at most once; a second `mount()` is a
 *    no-op (§14.3 "bind 已绑定时幂等").
 *  - **`destroy()` is idempotent and leaves no outstanding observer** (§2.3, §9, §14.3): the
 *    cleanup ledger drains host bindings first, then engine disposal, and reports a
 *    `CleanupSummary` rather than logging.
 *  - **Generation guard** (§11.2/§11.3): every mount/destroy bumps `generation`; a callback holding
 *    an older token is dropped by {@link AdapterLifecycleController.settle} and counted, never applied.
 *
 * Borrowed engines are never disposed (§4.3/§6.3), and `shared` ownership is refused up front
 * because M6 ships no lease manager (§4.4, §5.4).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PresetConfig, SemanticArtConfig } from '../core/types'
import type { PerfClock } from '../performance/perf-clock'
import { AdapterError } from './contract'
import type {
  AdapterEngine,
  AdapterEngineConfig,
  AdapterHost,
  AdapterSemanticPatch,
  CanvasLike,
  DprSource,
  SizeObservation,
  SizeObserverLike,
} from './contract'
import type { CleanupLedger, CleanupReport, EngineOwnership, SupportedOwnership } from './ownership'
import type { CleanupSummary } from './ownership'
import { assertSupportedOwnership, createCleanupLedger, summarizeCleanup } from './ownership'

/** Wall-clock fallback, used only when no clock is injected (timestamps, never a threshold). */
const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/* ── §3.1 state machine ───────────────────────────────────────────────────────────── */

/** §3.1 verbatim — eleven states, in the specification's own order. */
export type AdapterLifecycleState =
  | 'created'
  | 'acquiring'
  | 'binding'
  | 'initializing'
  | 'ready'
  | 'active'
  | 'suspended'
  | 'unbinding'
  | 'releasing'
  | 'failed'
  | 'disposed'

export const ADAPTER_LIFECYCLE_STATES: readonly AdapterLifecycleState[] = Object.freeze([
  'created',
  'acquiring',
  'binding',
  'initializing',
  'ready',
  'active',
  'suspended',
  'unbinding',
  'releasing',
  'failed',
  'disposed',
] as const)

/**
 * Adjacency table. `Record` makes a missing row a compile error; the Step-6 test asserts each row.
 * Every edge beyond §3.3's nominal diagram exists to serve a rule the same spec states in words:
 *  - `→ failed` from every non-terminal state (§3.3 "任何状态都可能进入 failed");
 *  - `failed → releasing | disposed` (§3.3 "失败状态仍应允许执行受控清理");
 *  - `acquiring/binding/initializing → unbinding` so a teardown that races initialisation can
 *    unwind what was already taken instead of leaking it (§14.1 "Initialize 与 Dispose 同时发生");
 *  - `created → disposed` because destroying a never-mounted binding is legal and must be a no-op
 *    (§14.3 "dispose 已销毁时幂等");
 *  - `ready → unbinding` since a host may unmount before it ever started driving (§12.3).
 */
export const ADAPTER_TRANSITIONS: Readonly<
  Record<AdapterLifecycleState, readonly AdapterLifecycleState[]>
> = {
  created: ['acquiring', 'disposed', 'failed'],
  acquiring: ['binding', 'unbinding', 'failed'],
  binding: ['initializing', 'unbinding', 'failed'],
  initializing: ['ready', 'unbinding', 'failed'],
  ready: ['active', 'unbinding', 'failed'],
  active: ['suspended', 'unbinding', 'failed'],
  suspended: ['active', 'unbinding', 'failed'],
  unbinding: ['releasing', 'failed'],
  releasing: ['disposed', 'failed'],
  failed: ['releasing', 'disposed'],
  disposed: [],
}

/** Legal outgoing edges of a state. */
export function allowedAdapterTransitions(
  from: AdapterLifecycleState,
): readonly AdapterLifecycleState[] {
  return ADAPTER_TRANSITIONS[from]
}

/** Non-throwing question: may a binding move from `from` to `to`? */
export function canTransitionAdapter(
  from: AdapterLifecycleState,
  to: AdapterLifecycleState,
): boolean {
  return ADAPTER_TRANSITIONS[from].includes(to)
}

/** Terminal state — nothing may follow it (§3.1). */
export function isTerminalAdapterState(state: AdapterLifecycleState): boolean {
  return state === 'disposed'
}

/** Assert a move, throwing `AdapterError('INVALID_LIFECYCLE_TRANSITION')` (GAQ-ADL-004). */
export function assertAdapterTransition(
  from: AdapterLifecycleState,
  to: AdapterLifecycleState,
): void {
  if (canTransitionAdapter(from, to)) return
  throw new AdapterError(
    'INVALID_LIFECYCLE_TRANSITION',
    `Adapter binding cannot move ${from} → ${to} (§3.3)`,
    { from, to, allowed: ADAPTER_TRANSITIONS[from].length },
  )
}

/** States in which an engine exists and may legitimately receive work. */
const ENGINE_LIVE_STATES: readonly AdapterLifecycleState[] = ['ready', 'active', 'suspended']

/** §11.2 verbatim. */
export interface GenerationToken {
  readonly ownerId: string
  readonly bindingId: string
  readonly generation: number
}

/* ── controller surface ───────────────────────────────────────────────────────────── */

export interface AdapterControllerOptions {
  /** `shared` is refused (§4.4); defaults to `owned`. */
  readonly ownership?: EngineOwnership
  /** Overrides the binding id; defaults to `<ownerId>#binding-<n>`. */
  readonly bindingId?: string
  readonly preset?: string | PresetConfig
  readonly semantic?: SemanticArtConfig
  readonly seed?: number
  readonly renderer?: GenerativeArtConfigRenderer
  readonly animated?: boolean
  readonly maxDpr?: number
  /** When `false`, `mount()` stops at `ready` — §3.2 keeps those two states apart. */
  readonly autoStart?: boolean
  readonly clock?: PerfClock
  /** Every refusal and every listener failure is reported here instead of thrown at the host. */
  readonly onError?: (error: AdapterError) => void
}

type GenerativeArtConfigRenderer = NonNullable<AdapterEngineConfig['renderer']>

/** Everything the controller counted. Complexity and cleanliness claims read these, not a stopwatch. */
export interface AdapterControllerStats {
  readonly state: AdapterLifecycleState
  readonly generation: number
  readonly ownership: SupportedOwnership
  /** `host.acquire()` calls — must be 0 before the first `mount()`. */
  readonly domTouches: number
  readonly engineCreations: number
  readonly engineDisposals: number
  readonly engineStarts: number
  readonly enginePauses: number
  readonly engineResumes: number
  readonly engineUpdates: number
  readonly engineSetPresets: number
  readonly engineResizes: number
  readonly observerCreations: number
  readonly observerDisconnections: number
  /** The leak ledger: must be 0 after `destroy()` (§2.3). */
  readonly outstandingObservers: number
  readonly dprSubscriptions: number
  readonly dprUnsubscriptions: number
  readonly openSubscriptions: number
  readonly notifications: number
  readonly listenerFailures: number
  readonly staleDropped: number
  readonly disposeAttempts: number
  readonly refused: number
  readonly pendingCleanup: readonly string[]
}

/** The read-only projection listeners see (§3.4 "状态字段必须通过只读接口暴露"). */
export interface AdapterControllerView {
  readonly bindingId: string
  readonly ownerId: string
  readonly state: AdapterLifecycleState
  readonly generation: number
  readonly ownership: SupportedOwnership
  readonly error: AdapterError | null
}

export type AdapterStateListener = (view: AdapterControllerView) => void

export interface AdapterLifecycleController {
  readonly bindingId: string
  readonly ownerId: string
  /** §14.3: `true` when this call performed the mount, `false` when it was already mounted. */
  mount(): boolean
  update(patch: AdapterSemanticPatch): boolean
  setPreset(id: string): boolean
  resize(width: number, height: number): boolean
  pause(): boolean
  resume(): boolean
  /** Idempotent; `null` when the binding was already disposed. */
  destroy(): CleanupSummary | null
  subscribe(listener: AdapterStateListener): () => void
  state(): AdapterLifecycleState
  generation(): number
  /** Snapshot of the current token, for hosts that start an async operation. */
  token(): GenerationToken
  isStale(token: GenerationToken): boolean
  /** Apply an async result only if its generation is still current (§11.3). */
  settle<T>(token: GenerationToken, work: () => T): T | undefined
  /** The engine, when one exists and the binding is alive — borrowed hosts need this. */
  engine(): AdapterEngine | null
  /** Last device pixel ratio read from the host's {@link DprSource}. */
  dpr(): number
  /** The refusal that ended the last failed operation, or the last listener failure. */
  error(): AdapterError | null
  stats(): AdapterControllerStats
  cleanup(): CleanupSummary | null
}

/** §9.1 phases that belong to the host binding, i.e. everything the Adapter created itself. */
const HOST_CLEANUP_PHASES = [
  'quiesce',
  'unbind',
  'cancel',
  'unsubscribe',
  'release-adapter-resources',
] as const

/** §9.1 phases that touch the engine and its lease, i.e. the ownership-sensitive half. */
const ENGINE_CLEANUP_PHASES = ['release-lease', 'dispose-owned-engine', 'finalize'] as const

/**
 * Build a controller for one host binding. No DOM global is referenced: the host supplies the
 * surface, the engine factory and whichever optional capabilities it has, and the controller
 * guarantees the ordering, the ledger and the generation discipline.
 */
export function createAdapterLifecycleController(
  host: AdapterHost,
  options: AdapterControllerOptions = {},
): AdapterLifecycleController {
  const clock = options.clock ?? SYSTEM_CLOCK
  const ownership = assertSupportedOwnership(options.ownership ?? 'owned')
  const onError = options.onError
  const bindingId = options.bindingId ?? `${host.ownerId}#binding-1`

  const ledger: CleanupLedger = createCleanupLedger({ ownerId: host.ownerId, clock, ownership })
  const listeners = new Set<AdapterStateListener>()

  let state: AdapterLifecycleState = 'created'
  let generation = 0
  let engine: AdapterEngine | null = null
  let surface: CanvasLike | null = null
  let observer: SizeObserverLike | null = null
  let lastSize: SizeObservation | null = null
  let dpr = 1
  let lastError: AdapterError | null = null
  let reports: CleanupReport[] = []

  const counters = {
    domTouches: 0,
    engineCreations: 0,
    engineDisposals: 0,
    engineStarts: 0,
    enginePauses: 0,
    engineResumes: 0,
    engineUpdates: 0,
    engineSetPresets: 0,
    engineResizes: 0,
    observerCreations: 0,
    observerDisconnections: 0,
    dprSubscriptions: 0,
    dprUnsubscriptions: 0,
    notifications: 0,
    listenerFailures: 0,
    staleDropped: 0,
    disposeAttempts: 0,
    refused: 0,
  }

  function view(): AdapterControllerView {
    return Object.freeze({
      bindingId,
      ownerId: host.ownerId,
      state,
      generation,
      ownership,
      error: lastError,
    })
  }

  /**
   * One listener invocation, with its failure kept inside the controller's own accounting. Both
   * paths go through here — the notification round *and* the view handed to a fresh subscriber —
   * otherwise a subscriber that throws on the very first frame would break the host's `subscribe()`
   * call while a subscriber that throws later would be isolated, which is not a contract anyone could
   * rely on (§9.5 applied to notifications).
   */
  function deliver(listener: AdapterStateListener, snapshot: AdapterControllerView): void {
    try {
      listener(snapshot)
    } catch (cause) {
      // §15.2 has no dedicated listener code, and the situation the CONCURRENCY category describes
      // — a lifecycle operation starting inside another one (§14.1) — is exactly what a re-entrant
      // listener is, so that code carries it with the real cause.
      counters.listenerFailures += 1
      report(
        new AdapterError('CONCURRENT_LIFECYCLE_OPERATION', 'A state listener threw', {
          bindingId,
          cause: cause instanceof Error ? cause.message : String(cause),
        }),
      )
    }
  }

  function notify(): void {
    counters.notifications += 1
    // A frozen snapshot: a listener that unsubscribes mid-notify must not disturb this round.
    const snapshot = view()
    for (const listener of Array.from(listeners)) deliver(listener, snapshot)
  }

  function report(error: AdapterError): void {
    lastError = error
    if (onError !== undefined) onError(error)
  }

  function move(next: AdapterLifecycleState): void {
    assertAdapterTransition(state, next)
    state = next
    notify()
  }

  /** §11.3 — an operation is only committable while its binding, generation and state all match. */
  function isCurrent(token: GenerationToken): boolean {
    return (
      token.bindingId === bindingId &&
      token.generation === generation &&
      !isTerminalAdapterState(state)
    )
  }

  function engineConfig(target: CanvasLike): AdapterEngineConfig {
    const config: AdapterEngineConfig = {
      target,
      ...(options.preset !== undefined ? { preset: options.preset } : {}),
      ...(options.semantic !== undefined ? { semantic: options.semantic } : {}),
      ...(options.seed !== undefined ? { seed: options.seed } : {}),
      ...(options.renderer !== undefined ? { renderer: options.renderer } : {}),
      ...(options.animated !== undefined ? { animated: options.animated } : {}),
      ...(options.maxDpr !== undefined ? { maxDpr: options.maxDpr } : {}),
    }
    return config
  }

  /** The single place a size becomes an engine call, so observers and hosts agree. */
  function applySize(width: number, height: number): boolean {
    if (engine === null || !ENGINE_LIVE_STATES.includes(state)) return false
    lastSize = { width, height }
    engine.resize(width, height)
    counters.engineResizes += 1
    return true
  }

  function bindHostCapabilities(target: CanvasLike): void {
    if (host.createSizeObserver !== undefined) {
      observer = host.createSizeObserver(target, (size) => {
        // Observers may outlive a suspension; `applySize` is the gate, not this callback.
        applySize(size.width, size.height)
      })
      counters.observerCreations += 1
      const created = observer
      ledger.register({
        id: `${bindingId}#size-observer`,
        kind: 'SizeObserver',
        phase: 'release-adapter-resources',
        release: () => {
          created.disconnect()
          counters.observerDisconnections += 1
          observer = null
        },
      })
    }
    const source: DprSource | undefined = host.dpr
    if (source?.subscribe !== undefined) {
      const stop = source.subscribe((next) => {
        dpr = next
        // A DPR change only re-applies the size; the merge policy is Step 7's business.
        if (lastSize !== null) applySize(lastSize.width, lastSize.height)
      })
      counters.dprSubscriptions += 1
      ledger.register({
        id: `${bindingId}#dpr-subscription`,
        kind: 'DprSubscription',
        phase: 'unsubscribe',
        release: () => {
          stop()
          counters.dprUnsubscriptions += 1
        },
      })
    }
    dpr = source?.get() ?? dpr
  }

  function mount(): boolean {
    if (state !== 'created') return false // §14.3: mounting twice is idempotent, not a rebuild.
    lastError = null
    generation += 1
    try {
      move('acquiring')
      surface = host.acquire()
      counters.domTouches += 1
      if (surface === null) {
        throw new AdapterError(
          'RESOURCE_SCOPE_NOT_FOUND',
          `Host "${host.ownerId}" has no surface yet; the binding stays unmounted`,
          { ownerId: host.ownerId, phase: 'acquiring' },
        )
      }
      move('binding')
      bindHostCapabilities(surface)
      move('initializing')
      engine = host.createEngine(engineConfig(surface))
      counters.engineCreations += 1
      const created = engine
      ledger.register({
        id: `${bindingId}#engine`,
        kind: 'Engine',
        phase: 'dispose-owned-engine',
        // §4.5: only an owner disposes; a borrowed engine is skipped by the ledger instead.
        requiresOwnership: 'owned',
        dependsOn: [`${bindingId}#size-observer`, `${bindingId}#dpr-subscription`],
        release: () => {
          created.destroy()
          counters.engineDisposals += 1
          engine = null
        },
      })
      move('ready')
      if (options.autoStart !== false) {
        move('active')
        created.start()
        counters.engineStarts += 1
      }
      return true
    } catch (cause) {
      const error =
        cause instanceof AdapterError
          ? cause
          : // §15.2 carries no dedicated "host factory threw" code; the acquisition of the engine is
            // a resource lookup, so `RESOURCE_SCOPE_NOT_FOUND` is the closest honest bucket and the
            // phase it died in rides along in `details`.
            new AdapterError('RESOURCE_SCOPE_NOT_FOUND', String(cause), {
              bindingId,
              phase: state,
            })
      counters.refused += 1
      report(error)
      // §3.3: failure is survivable — land in `failed` so a later `destroy()` can clean up.
      if (canTransitionAdapter(state, 'failed')) move('failed')
      return false
    }
  }

  /** `false` means "not applicable right now" — a silent no-op, never a thrown surprise. */
  function withEngine(run: (target: AdapterEngine) => void): boolean {
    if (engine === null || !ENGINE_LIVE_STATES.includes(state)) {
      counters.refused += 1
      return false
    }
    run(engine)
    return true
  }

  function update(patch: AdapterSemanticPatch): boolean {
    return withEngine((target) => {
      target.update(patch)
      counters.engineUpdates += 1
    })
  }

  function setPreset(id: string): boolean {
    return withEngine((target) => {
      target.setPreset(id)
      counters.engineSetPresets += 1
    })
  }

  function resize(width: number, height: number): boolean {
    if (engine === null || !ENGINE_LIVE_STATES.includes(state)) {
      counters.refused += 1
      return false
    }
    return applySize(width, height)
  }

  function pause(): boolean {
    if (state === 'suspended') return false
    if (state !== 'active' || engine === null) {
      counters.refused += 1
      return false
    }
    move('suspended')
    engine.pause()
    counters.enginePauses += 1
    return true
  }

  function resume(): boolean {
    if (state === 'active') return false
    if (engine === null) {
      counters.refused += 1
      return false
    }
    if (state === 'suspended') {
      move('active')
      engine.resume()
      counters.engineResumes += 1
      return true
    }
    if (state === 'ready') {
      // §3.2: ready → active is "the host starts driving it", i.e. a start, not a resume.
      move('active')
      engine.start()
      counters.engineStarts += 1
      return true
    }
    counters.refused += 1
    return false
  }

  /** §12.4 + §9.1: quiesce → unbind host bindings → release engine → finalize. */
  function destroy(): CleanupSummary | null {
    counters.disposeAttempts += 1
    if (state === 'disposed') return null
    // §11.3: whatever is still in flight from this generation is now stale by construction.
    generation += 1
    if (state === 'created') {
      move('disposed')
      listeners.clear()
      return summarizeCleanup(reports)
    }
    if (state === 'failed') {
      // §3.3: failure is not an escape hatch from cleanup — the phases still run.
      move('releasing')
      reports = reports.concat(ledger.runPhases(HOST_CLEANUP_PHASES, ownership))
      reports = reports.concat(ledger.runPhases(ENGINE_CLEANUP_PHASES, ownership))
      detach()
      move('disposed')
      listeners.clear()
      return summarizeCleanup(reports)
    }
    move('unbinding')
    reports = reports.concat(ledger.runPhases(HOST_CLEANUP_PHASES, ownership))
    move('releasing')
    reports = reports.concat(ledger.runPhases(ENGINE_CLEANUP_PHASES, ownership))
    detach()
    move('disposed')
    // The last `disposed` notification still has to reach the host (it is how a render learns the
    // binding is gone); only then may the controller drop every callback it was handed.
    listeners.clear()
    return summarizeCleanup(reports)
  }

  /**
   * §4.3/§4.6 — the binding lets go of everything it referenced, *whether or not* the release phase
   * was allowed to dispose it. A borrowed engine is skipped by the ledger because its owner keeps
   * using it, but this binding is still gone: holding the reference would leave the controller able
   * to drive an engine whose teardown belongs to somebody else. `engineDisposals` is what records
   * that a real disposal happened; a null `engine()` only records that the detach happened.
   */
  function detach(): void {
    engine = null
    observer = null
    surface = null
    lastSize = null
  }

  function subscribe(listener: AdapterStateListener): () => void {
    listeners.add(listener)
    // Hand the newcomer the current view: a late subscriber must not start from a stale guess.
    deliver(listener, view())
    let open = true
    return () => {
      if (!open) return
      open = false
      listeners.delete(listener)
    }
  }

  return {
    bindingId,
    ownerId: host.ownerId,
    mount,
    update,
    setPreset,
    resize,
    pause,
    resume,
    destroy,
    subscribe,
    state: () => state,
    generation: () => generation,
    token: () => ({ ownerId: host.ownerId, bindingId, generation }),
    isStale: (token) => !isCurrent(token),
    settle<T>(token: GenerationToken, work: () => T): T | undefined {
      if (!isCurrent(token)) {
        // §11.5: an un-cancellable operation must still not commit a stale result.
        counters.staleDropped += 1
        return undefined
      }
      return work()
    },
    engine: () => engine,
    dpr: () => dpr,
    error: () => lastError,
    stats(): AdapterControllerStats {
      return {
        state,
        generation,
        ownership,
        domTouches: counters.domTouches,
        engineCreations: counters.engineCreations,
        engineDisposals: counters.engineDisposals,
        engineStarts: counters.engineStarts,
        enginePauses: counters.enginePauses,
        engineResumes: counters.engineResumes,
        engineUpdates: counters.engineUpdates,
        engineSetPresets: counters.engineSetPresets,
        engineResizes: counters.engineResizes,
        observerCreations: counters.observerCreations,
        observerDisconnections: counters.observerDisconnections,
        outstandingObservers: counters.observerCreations - counters.observerDisconnections,
        dprSubscriptions: counters.dprSubscriptions,
        dprUnsubscriptions: counters.dprUnsubscriptions,
        openSubscriptions: listeners.size,
        notifications: counters.notifications,
        listenerFailures: counters.listenerFailures,
        staleDropped: counters.staleDropped,
        disposeAttempts: counters.disposeAttempts,
        refused: counters.refused,
        pendingCleanup: ledger.pending(),
      }
    },
    cleanup(): CleanupSummary | null {
      return reports.length === 0 ? null : summarizeCleanup(reports)
    },
  }
}
