/**
 * M6-14 — The state bridge (GAQ-08-06, `writing-block (57).md` §7, §8; GAQ-08-10,
 * `writing-block (60).md` §7.1, §8.1, §8.2).
 *
 * A framework re-render is paid for in object identity: React bails out when `getSnapshot()` answers
 * with the same reference, and Vue's effect does not need to re-run at all. That is the whole point of
 * this file, and each clause of the two specs becomes one measurable behaviour:
 *  - §7.4 / §8.1 — 「相同逻辑状态不得在每次读取时无条件创建新对象」: {@link latestSnapshot} keys the
 *    memo on the snapshot's own `version`, so a store that *does* allocate a fresh object per read
 *    still hands the host the identical reference while the version has not moved. The test proves the
 *    memo rather than a pass-through by making the store allocate.
 *  - §7.3 — the bridge adds no mutability of its own and never copies (copying would defeat §8.1's
 *    不变数据复用 / 结构共享); read-only is carried by the type surface.
 *  - §8.2 — `subscribe()` returns a cleanup function, `dispose()` is idempotent, and a listener that
 *    throws cannot damage the Core store: the failure is contained and counted.
 *  - §8.3 — several components on one engine share one underlying bridge; the store subscription is
 *    attached lazily and released with the last live subscriber, and the refcount is visible in stats.
 *  - §8.4 — a selector must be pure and its cache scoped, so {@link select} memoizes per selector
 *    instance, re-evaluates only on a version change, and uses `equals` to stop an unchanged projection
 *    from reaching a framework update at all (`writing-block (60).md` §4.3/§5.2 say the same for the
 *    two hosts, which is exactly why this lives in the shared layer instead of per host).
 *  - §7.1 of the performance spec — notification policy: without a scheduler the bridge is
 *    `immediate`, with one it is `batched`, and a burst collapses into a single listener round.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PerfClock } from '../performance/perf-clock'

/** The minimum a bridge needs from a snapshot: a version that moves when the state moves (§7.4). */
export interface VersionedSnapshot {
  readonly version: number
}

/** §7's Engine State Store, as the adapter sees it — read and subscribe, nothing else. */
export interface EngineStateStore<S> {
  getSnapshot(): S
  subscribe(listener: () => void): () => void
}

/** §8.4 verbatim. */
export interface StateSelector<T, S> {
  select(snapshot: S): T
  equals?(previous: T, next: T): boolean
}

/** The scheduler seam: `UpdateScheduler.notify` satisfies this, and `undefined` means immediate. */
export interface BridgeScheduler {
  notify(key: string, task: () => void): void
}

export type BridgeListener<S> = (snapshot: S) => void

export interface StateBridgeOptions {
  readonly clock?: PerfClock
  /** §8.3 — release the store subscription when the last bridge subscriber goes away. */
  readonly releaseOnLastUnsubscribe?: boolean
  readonly onError?: (failure: BridgeListenerFailure) => void
}

export interface BridgeListenerFailure {
  readonly listenerId: string
  readonly cause: string
  readonly version: number
  readonly at: number
}

export interface BridgeStats {
  readonly version: number
  /** Reads served from the memo, i.e. the §8.1 stable-snapshot wins. */
  readonly reads: number
  readonly stableHits: number
  readonly publishes: number
  readonly storeNotifications: number
  readonly listenerRounds: number
  readonly listenerFailures: number
  readonly listeners: number
  readonly selectorEvaluations: number
  readonly selectorCacheHits: number
  readonly suppressedByEquals: number
  readonly attached: boolean
  readonly disposed: boolean
}

export interface SelectorSubscription<T> {
  /** The cached projection; recomputed only when the snapshot version moved (§8.2 cache scoping). */
  current(): T
  subscribe(listener: (value: T) => void): () => void
  /** How many times the selector actually ran — the number a cache claim is measured against. */
  evaluations(): number
  /** Release the underlying bridge subscription; idempotent. */
  dispose(): void
}

export interface EngineStateBridge<S> {
  /** §8.1's name, kept verbatim for consumers reading the spec next to this file. */
  getSnapshot(): S
  /** The same contract, named the way the host bindings call it: a stable snapshot, not a new one. */
  latestSnapshot(): S
  subscribe(listener: BridgeListener<S>): () => void
  select<T>(selector: StateSelector<T, S>): SelectorSubscription<T>
  /** Idempotent; `true` only for the call that actually detached from the store. */
  dispose(): boolean
  stats(): BridgeStats
}

/** Wall-clock fallback for failure records only; no threshold reads it (plan decision D6). */
const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/**
 * Bridge one Core state store to one or many host bindings. The generic is deliberately only
 * `{ version: number }`: the bridge must not know the shape of a snapshot, because knowing it is how
 * per-framework snapshot copies get written (§2.4's "不得分别实现" argument applied to state).
 */
export function createStateBridge<S extends VersionedSnapshot>(
  store: EngineStateStore<S>,
  scheduler?: BridgeScheduler,
  options: StateBridgeOptions = {},
): EngineStateBridge<S> {
  const clock = options.clock ?? SYSTEM_CLOCK
  const releaseOnLastUnsubscribe = options.releaseOnLastUnsubscribe ?? true
  const onError = options.onError
  const listeners = new Map<string, BridgeListener<S>>()
  let cached: S | null = null
  let detach: (() => void) | null = null
  let disposed = false
  let listenerSeq = 0
  let suppressed = 0

  const counters = {
    reads: 0,
    stableHits: 0,
    publishes: 0,
    storeNotifications: 0,
    listenerRounds: 0,
    listenerFailures: 0,
    selectorEvaluations: 0,
    selectorCacheHits: 0,
  }

  /**
   * §7.4: "没有状态变化时,允许返回同一个 Snapshot 对象引用". The version is the only legitimate
   * identity test available without knowing the snapshot's shape, and it is what §8.1 asks for
   * (版本化 Snapshot).
   */
  function latestSnapshot(): S {
    counters.reads += 1
    const raw = store.getSnapshot()
    if (cached !== null && cached.version === raw.version) {
      counters.stableHits += 1
      // Hand back the memo, not `raw`: this reference equality is what lets a host bail out.
      return cached
    }
    cached = raw
    counters.publishes += 1
    return raw
  }

  /**
   * §8.2 — one host callback, isolated: a failing subscriber may not reach the Core store, may not
   * skip its neighbours, and is not silently swallowed (it is named in a record).
   */
  function isolate(id: string, version: number, run: () => void): void {
    try {
      run()
    } catch (cause) {
      counters.listenerFailures += 1
      onError?.({
        listenerId: id,
        cause: cause instanceof Error ? cause.message : String(cause),
        version,
        at: clock.now(),
      })
    }
  }

  function invoke(id: string, listener: BridgeListener<S>, snapshot: S): void {
    isolate(id, snapshot.version, () => listener(snapshot))
  }

  function deliver(): void {
    if (disposed) return
    const snapshot = latestSnapshot()
    counters.listenerRounds += 1
    // A frozen list: a listener that unsubscribes during this round must not skip its neighbour.
    for (const [id, listener] of Array.from(listeners)) invoke(id, listener, snapshot)
  }

  function requestDelivery(): void {
    if (scheduler === undefined) {
      deliver()
      return
    }
    // §7.1 batched: ten store changes in one window become one framework update round.
    scheduler.notify('state.snapshot', deliver)
  }

  function attach(): void {
    if (detach !== null || disposed) return
    detach = store.subscribe(() => {
      counters.storeNotifications += 1
      requestDelivery()
    })
  }

  function maybeDetach(): void {
    if (detach === null || listeners.size !== 0) return
    // §8.3 — the underlying bridge resource closes only after the last live subscriber is gone, and
    // only if the host asked for that policy; otherwise `dispose()` remains the single release point.
    if (!releaseOnLastUnsubscribe) return
    detach()
    detach = null
  }

  function subscribe(listener: BridgeListener<S>): () => void {
    if (disposed) {
      // A disposed bridge hands out an inert handle rather than throwing at a late mount (§8.2).
      return () => undefined
    }
    listenerSeq += 1
    const id = `listener-${listenerSeq}`
    listeners.set(id, listener)
    attach()
    // Hand the new subscriber the current snapshot — isolated, because a late mount that renders
    // badly must not throw into whoever called `subscribe()` (§8.2).
    const snapshot = latestSnapshot()
    invoke(id, listener, snapshot)
    let open = true
    return () => {
      if (!open) return
      open = false
      listeners.delete(id)
      maybeDetach()
    }
  }

  /**
   * §8.4 — one cache slot per selector instance. The projection is recomputed only when the snapshot
   * version moved, and a subscriber is only called when `equals` says the projection actually changed:
   * that second gate is what keeps a high-frequency store notification from becoming a framework
   * render (`writing-block (60).md` §4.3 for React, §5.2 for Vue — the same rule, one implementation).
   */
  function select<T>(selector: StateSelector<T, S>): SelectorSubscription<T> {
    let cachedSource: S | null = null
    let cachedValue: T | undefined
    let hasCachedValue = false
    let lastPublished: T | undefined
    let publishedOnce = false
    let evaluations = 0
    let released = false
    const subscribers = new Map<string, (value: T) => void>()
    let subSeq = 0

    function project(): T {
      const snapshot = latestSnapshot()
      // The flag — not `cachedValue !== undefined` — is the gate, so a selector legitimately
      // projecting `undefined` still gets its cache hit (§8.4 asks for a pure selector, not a
      // truthy one).
      if (cachedSource !== null && cachedSource.version === snapshot.version && hasCachedValue) {
        // §60 §8.2 — the cache is versioned, so an unchanged snapshot never re-runs the selector.
        counters.selectorCacheHits += 1
        return cachedValue as T
      }
      cachedSource = snapshot
      cachedValue = selector.select(snapshot)
      hasCachedValue = true
      evaluations += 1
      counters.selectorEvaluations += 1
      return cachedValue
    }

    const offBridge = subscribe((snapshot) => {
      const next = project()
      if (publishedOnce) {
        const same =
          selector.equals !== undefined
            ? selector.equals(lastPublished as T, next)
            : Object.is(lastPublished, next)
        if (same) {
          suppressed += 1
          return
        }
      }
      publishedOnce = true
      lastPublished = next
      for (const [id, listener] of subscribers) {
        isolate(id, snapshot.version, () => listener(next))
      }
    })

    return {
      current: project,
      subscribe(listener: (value: T) => void): () => void {
        subSeq += 1
        const id = `selector-sub-${subSeq}`
        subscribers.set(id, listener)
        const snapshot = latestSnapshot()
        isolate(id, snapshot.version, () => listener(project()))
        return () => {
          subscribers.delete(id)
        }
      },
      evaluations: () => evaluations,
      dispose(): void {
        if (released) return
        released = true
        subscribers.clear()
        offBridge()
      },
    }
  }

  return {
    getSnapshot: latestSnapshot,
    latestSnapshot,
    subscribe,
    select,
    dispose(): boolean {
      if (disposed) return false
      disposed = true
      listeners.clear()
      if (detach !== null) {
        detach()
        detach = null
      }
      return true
    },
    stats(): BridgeStats {
      return {
        ...counters,
        version: cached?.version ?? 0,
        suppressedByEquals: suppressed,
        listeners: listeners.size,
        attached: detach !== null,
        disposed,
      }
    },
  }
}
