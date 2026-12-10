/**
 * M6-15 — Notification and update scheduling (GAQ-08-10 performance spec,
 * `writing-block (60).md` §7, §8.1, §9.1/§9.4, §10.1–§10.4).
 *
 * The adapter is allowed to *coalesce* notifications and forbidden to change their meaning, and this
 * file is where that line is drawn in code:
 *  - §7.1 — six policies; M6 implements `immediate`, `batched` (a timer window) and `latest-wins`
 *    through `coalescing`, and says so instead of pretending to support all six.
 *  - §7.2 — three semantic classes. `NON_DISCARDABLE` is exactly the specification's six entries, and
 *    an unrecognised type classifies as non-discardable: refusing to drop the unknown is the only
 *    safe default. 「不得将不可丢弃事件错误地应用 latest-wins 或 throttle」 is enforced by the class
 *    check inside {@link UpdateScheduler.enqueue}, not by a comment.
 *  - §7.3 — the batch carries `batchId`, `generation`, `createdAt`, `events` and its policy; the
 *    queue is length-bounded, generations can be cancelled, and merged items keep their origin and
 *    version (§10.1's "保留最终有效尺寸和对应版本号").
 *  - §7.4 — four timestamps per task: Core produced it, the adapter received it, it was enqueued,
 *    and the callback ran. They are recorded separately, so "the UI was slow" and "Core was slow"
 *    remain distinguishable.
 *  - §9.1 — no second render loop. This scheduler owns exactly one timer handle at a time, guarded
 *    by a `flushScheduled` flag, and the timer is injected; it never calls an engine itself.
 *  - §10.1/§10.2 — a burst of size observations collapses to one apply; §10.3 refuses to collapse
 *    operations with their own transaction boundary, which is why {@link mergeSizeObservation}
 *    answers `null` for those reasons rather than flattening them.
 *
 * Every improvement is proven with counters (`enqueueCount`, `appliedCount`, `droppedCount`,
 * `flushes`), never with a wall-clock threshold — plan decision D6.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PerfClock } from '../performance/perf-clock'
import type { SizedObservation } from './size-observer'
import type { TimerHandle, TimerHost } from './contract'

/* ── §7.2 semantic classes ────────────────────────────────────────────────────────── */

/** §7.2 verbatim — the six events that may never be discarded. */
export const NON_DISCARDABLE: readonly string[] = Object.freeze([
  'engine.error',
  'lifecycle.transition',
  'transaction.result',
  'resource.failure',
  'renderer.failure',
  'task.failure',
] as const)

/** §7.2 — mergeable: a newer value legitimately replaces an older one. */
export const MERGEABLE: readonly string[] = Object.freeze([
  'resize.observation',
  'config.change',
  'state.snapshot',
  'progress.latest',
] as const)

/** §7.2 — sampleable: losing a sample costs diagnostics, never correctness. */
export const SAMPLEABLE: readonly string[] = Object.freeze([
  'frame.diagnostics',
  'performance.sample',
  'debug.high-frequency',
] as const)

export type UpdateEventClass = 'non-discardable' | 'mergeable' | 'sampleable'

/**
 * Classify by name. Anything unknown becomes `non-discardable`: this module may not drop what it
 * cannot prove is droppable.
 */
export function classOf(type: string): UpdateEventClass {
  if ((NON_DISCARDABLE as readonly string[]).includes(type)) return 'non-discardable'
  if ((MERGEABLE as readonly string[]).includes(type)) return 'mergeable'
  if ((SAMPLEABLE as readonly string[]).includes(type)) return 'sampleable'
  return 'non-discardable'
}

/** §7.3 verbatim, plus `tasks` because the adapter needs the work, not only the event. */
export interface NotificationBatch<T = unknown> {
  readonly batchId: string
  readonly generation: number
  readonly createdAt: number
  readonly events: readonly UpdateTask<T>[]
  readonly coalescingPolicy: CoalescingPolicy
}

/* ── the task ─────────────────────────────────────────────────────────────────────── */

/** §7.1's policy set. `microtask`/`animationFrame`/`throttled` are declared, not implemented. */
export type CoalescingPolicy = 'none' | 'latest-wins' | 'merge'

/** What the host must do when a task is applied. `resize`/`semantic`/`preset` are the engine calls. */
export type UpdateKind =
  | 'semantic'
  | 'preset'
  | 'resize'
  | 'pixel-ratio'
  | 'lifecycle'
  | 'transaction'
  | 'error'
  | 'notification'
  | 'custom'

/** A unit of work. `type` decides its §7.2 class, `kind` decides what the host does with it. */
export interface UpdateTask<T = unknown> {
  readonly id?: string
  readonly kind: UpdateKind
  readonly type: string
  readonly generation: number
  /** Items sharing a merge key collapse under `latest-wins` / `merge`. */
  readonly mergeKey?: string
  readonly payload?: T
  /** §7.4 — the two timestamps only Core can supply. */
  readonly occurredAt?: number
  readonly receivedAt?: number
}

/** A task plus the timestamps this module owns (§7.4's enqueue and execution moments). */
export interface QueuedTask<T = unknown> {
  readonly task: UpdateTask<T>
  readonly class: UpdateEventClass
  readonly enqueuedAt: number
  readonly batchId: string
  appliedAt?: number
}

export interface SchedulerOptions<T = unknown> {
  readonly clock: PerfClock
  /** Without a timer host the scheduler is explicit-flush only (`requestFlush` still works). */
  readonly timerHost?: TimerHost
  readonly coalescing?: CoalescingPolicy
  readonly maxQueueLength?: number
  /** How long one batch may sit before it must run; `0` means "only when flushed". */
  readonly windowMs?: number
  readonly apply: (batch: NotificationBatch<T>) => void
  readonly onError?: (cause: unknown, batchId: string) => void
}

export interface SchedulerStats {
  readonly enqueued: number
  readonly applied: number
  readonly coalesced: number
  readonly dropped: number
  readonly refused: number
  readonly cancelled: number
  readonly nonDiscardableDelivered: number
  readonly hardOverflow: number
  readonly flushes: number
  readonly scheduleRequests: number
  readonly redundantScheduleRequests: number
  readonly reentrantFlushes: number
  readonly applyFailures: number
  readonly flushScheduled: boolean
  readonly queueLength: number
  readonly maxQueueObserved: number
  readonly pendingGenerations: readonly number[]
  readonly lastBatchSize: number
  readonly disposed: boolean
}

export interface UpdateScheduler<T = unknown> {
  /** §7.2/§7.3 — never silently drops a non-discardable task. */
  enqueue(task: UpdateTask<T>): EnqueueOutcome
  /** Ask for one flush; the `flushScheduled` guard makes N asks cost one timer (§9.1). */
  requestFlush(): boolean
  /** Run the batch now. Re-entrant calls are refused rather than nested (§6.4 of the event spec). */
  flush(): NotificationBatch<T> | null
  /** §7.3 — drop everything belonging to a stale generation, and refuse its later arrivals. */
  cancelGeneration(generation: number): number
  /** Pending tasks, oldest first, for a host that wants to inspect rather than guess. */
  pending(): readonly QueuedTask<T>[]
  /**
   * The bridge seam (`BridgeScheduler` in `bridge.ts`): many store changes, one listener round.
   * Implemented as a latest-wins slot, so it can never fan out into N framework updates.
   */
  notify(key: string, task: () => void): void
  stats(): SchedulerStats
  dispose(): void
}

export interface EnqueueOutcome {
  readonly accepted: boolean
  readonly merged: boolean
  readonly dropped: number
  readonly reason: 'stale-generation' | 'capacity' | 'disposed' | null
}

/** §10.1 — the merged resize must keep the final effective size *and* its version. */
export type SizeMergePolicy = 'final-size' | 'max-area' | 'first'

/** §8.3's four reasons, extended with §10.3's four operations that must not be merged. */
export type ResizeReason =
  | 'container-resize'
  | 'pixel-ratio-change'
  | 'manual'
  | 'restore'
  | 'surface-ownership-transfer'
  | 'renderer-switch'
  | 'device-lost-recovery'
  | 'explicit-export-size'

/** §10.3 verbatim: these carry independent business meaning, so a merge would erase a transaction. */
export const NON_MERGEABLE_RESIZE_REASONS: readonly ResizeReason[] = Object.freeze([
  'surface-ownership-transfer',
  'renderer-switch',
  'device-lost-recovery',
  'explicit-export-size',
] as const)

export interface ResizeCandidate {
  readonly size: SizedObservation
  readonly reason: ResizeReason
}

/**
 * Fold two size observations into the one that should reach the renderer, or answer `null` to mean
 * "these are two transactions, apply them separately" (§10.3). `final-size` keeps the incoming
 * triple (§10.1), `max-area` keeps whichever covers more pixels, `first` keeps the original.
 */
export function mergeSizeObservation(
  last: ResizeCandidate | null,
  incoming: ResizeCandidate,
  policy: SizeMergePolicy = 'final-size',
): ResizeCandidate | null {
  if (last === null) return incoming
  if (
    NON_MERGEABLE_RESIZE_REASONS.includes(last.reason) ||
    NON_MERGEABLE_RESIZE_REASONS.includes(incoming.reason)
  ) {
    return null
  }
  const keep =
    policy === 'first'
      ? last
      : policy === 'max-area'
        ? last.size.width * last.size.height >= incoming.size.width * incoming.size.height
          ? last
          : incoming
        : incoming
  // §6.6/§10.4: the pixel ratio is compared, not blindly overwritten — a lower ratio arriving late
  // must not silently shrink the drawing buffer that a higher one already established.
  const dpr = Math.max(last.size.dpr, incoming.size.dpr)
  return {
    size: {
      ...keep.size,
      dpr,
      // §10.1 — the version of a merged resize is the newest of the pair.
      version: Math.max(last.size.version, incoming.size.version),
      timestamp: Math.max(last.size.timestamp, incoming.size.timestamp),
    },
    // §10.4: a DPR step inside the window is still a `pixel-ratio-change`, which the host must apply.
    reason: keep.size.dpr === dpr ? keep.reason : 'pixel-ratio-change',
  }
}

const CLASS_RANK: Readonly<Record<UpdateEventClass, number>> = {
  'non-discardable': 0,
  mergeable: 1,
  sampleable: 2,
}

/**
 * One queue per host binding. The scheduler never calls an engine: `apply` is the host's own
 * function, which is what keeps §9.1's "no second render loop" true by construction.
 */
export function createUpdateScheduler<T = unknown>(
  options: SchedulerOptions<T>,
): UpdateScheduler<T> {
  const clock = options.clock
  const policy = options.coalescing ?? 'none'
  const maxQueueLength = options.maxQueueLength ?? 64
  const windowMs = options.windowMs ?? 0
  const queue: QueuedTask<T>[] = []
  /** Tasks waiting for a slot: the collapse happens before they ever enter the queue. */
  const latestWins = new Map<string, () => void>()
  const cancelled = new Set<number>()
  let batchSeq = 0
  let flushScheduled = false
  let handle: TimerHandle | null = null
  let dispatching = false
  let maxQueueObserved = 0
  let lastBatchSize = 0
  let disposed = false
  let idSeq = 0

  const counters = {
    enqueued: 0,
    applied: 0,
    coalesced: 0,
    dropped: 0,
    refused: 0,
    cancelled: 0,
    nonDiscardableDelivered: 0,
    hardOverflow: 0,
    scheduleRequests: 0,
    redundantScheduleRequests: 0,
    reentrantFlushes: 0,
    applyFailures: 0,
    flushes: 0,
  }

  function enqueue(task: UpdateTask<T>): EnqueueOutcome {
    if (disposed) {
      counters.refused += 1
      return { accepted: false, merged: false, dropped: 0, reason: 'disposed' }
    }
    if (cancelled.has(task.generation)) {
      // §7.3 — a cancelled generation stays cancelled, so a late-arriving item cannot resurrect it.
      counters.refused += 1
      return { accepted: false, merged: false, dropped: 0, reason: 'stale-generation' }
    }
    const semanticClass = classOf(task.type)
    const key = task.mergeKey ?? task.type
    if (semanticClass !== 'non-discardable' && policy !== 'none') {
      const existing = queue.findIndex(
        (item) =>
          item.class !== 'non-discardable' && (item.task.mergeKey ?? item.task.type) === key,
      )
      if (existing >= 0) {
        const previous = queue[existing]
        if (previous !== undefined) {
          // Both mergeable modes replace the older item; `merge` folds what can be folded, and a
          // resize pair goes through `mergeSizeObservation` in the host so §10.1's version survives.
          queue.splice(existing, 1, { ...previous, task, enqueuedAt: clock.now() })
          counters.coalesced += 1
          counters.enqueued += 1
          return { accepted: true, merged: true, dropped: 1, reason: null }
        }
      }
    }

    let dropped = 0
    if (queue.length >= maxQueueLength) {
      // §7.2/§7.3 — make room from the droppable classes first, oldest wins, never from the six.
      const victim = queue.findIndex((item) => item.class !== 'non-discardable')
      if (victim >= 0) {
        queue.splice(victim, 1)
        dropped = 1
        counters.dropped += 1
      } else if (semanticClass === 'sampleable') {
        // A full queue of critical work: the sample is what gives way, not the error.
        counters.dropped += 1
        return { accepted: false, merged: false, dropped: 1, reason: 'capacity' }
      } else {
        // Capacity is a performance knob; §7.2 outranks it. Let the queue exceed it and count that.
        counters.hardOverflow += 1
      }
    }

    idSeq += 1
    queue.push({
      task,
      class: semanticClass,
      enqueuedAt: clock.now(),
      // Identity is per item, so a diagnostic can name the entry that was dropped or merged.
      batchId: `task-${idSeq}`,
    })
    maxQueueObserved = Math.max(maxQueueObserved, queue.length)
    counters.enqueued += 1
    if (windowMs > 0 && options.timerHost !== undefined) requestFlush()
    return { accepted: true, merged: false, dropped, reason: null }
  }

  function requestFlush(): boolean {
    if (disposed || options.timerHost === undefined) {
      if (disposed) counters.refused += 1
      return false
    }
    if (flushScheduled) {
      // §9.1 — N asks in one window cost one timer, and the extra asks are counted, not hidden.
      counters.redundantScheduleRequests += 1
      return false
    }
    flushScheduled = true
    counters.scheduleRequests += 1
    handle = options.timerHost.setTimeout(() => {
      flushScheduled = false
      handle = null
      flush()
    }, windowMs)
    return true
  }

  function flush(): NotificationBatch<T> | null {
    if (disposed) {
      counters.refused += 1
      return null
    }
    if (dispatching) {
      // §6.4 (event spec): a flush triggered from inside an applied task is deferred, not nested.
      counters.reentrantFlushes += 1
      return null
    }
    if (handle !== null && options.timerHost !== undefined) {
      options.timerHost.clearTimeout(handle)
      handle = null
    }
    flushScheduled = false
    if (queue.length === 0 && latestWins.size === 0) return null
    batchSeq += 1
    const batchId = `batch-${batchSeq}`
    // §7.3 — necessary order is kept: classes first (critical before mergeable), FIFO inside each.
    const ordered = queue
      .slice()
      .sort((left, right) => CLASS_RANK[left.class] - CLASS_RANK[right.class])
    queue.length = 0
    const createdAt = clock.now()
    // §7.3 gives a batch one generation: the highest-priority item's, since that is the one whose
    // delivery the host cannot afford to lose.
    const generation = ordered[0]?.task.generation ?? 0
    const batch: NotificationBatch<T> = {
      batchId,
      generation,
      createdAt,
      coalescingPolicy: policy,
      events: ordered.map((item) => item.task),
    }
    dispatching = true
    counters.flushes += 1
    lastBatchSize = ordered.length
    let critical = 0
    for (const item of ordered) {
      if (item.class === 'non-discardable') critical += 1
      // §7.4's fourth timestamp, taken before the host callback so a throwing host stays visible.
      item.appliedAt = clock.now()
    }
    try {
      options.apply(batch)
      counters.applied += ordered.length
      counters.nonDiscardableDelivered += critical
    } catch (cause) {
      // One bad apply must not strand the scheduler: the batch is reported and the next one still runs.
      counters.applyFailures += 1
      options.onError?.(cause, batchId)
    } finally {
      dispatching = false
    }
    // Notification slots run after the ordered work, once each, whatever the burst size was (§7.1).
    const slots = Array.from(latestWins.values())
    latestWins.clear()
    for (const run of slots) {
      try {
        run()
      } catch (cause) {
        options.onError?.(cause, batchId)
      }
    }
    return batch
  }

  function cancelGeneration(generation: number): number {
    cancelled.add(generation)
    let removed = 0
    for (let index = queue.length - 1; index >= 0; index -= 1) {
      if (queue[index]?.task.generation === generation) {
        queue.splice(index, 1)
        removed += 1
      }
    }
    counters.cancelled += removed
    return removed
  }

  function notify(key: string, task: () => void): void {
    if (disposed) {
      counters.refused += 1
      return
    }
    // Latest-wins by key: the store may have moved ten times, the framework hears about it once.
    if (latestWins.has(key)) counters.coalesced += 1
    latestWins.set(key, task)
    if (windowMs > 0 && options.timerHost !== undefined) requestFlush()
  }

  return {
    enqueue,
    requestFlush,
    flush,
    cancelGeneration,
    pending: () => queue.slice(),
    notify,
    stats(): SchedulerStats {
      return {
        ...counters,
        flushScheduled,
        queueLength: queue.length,
        maxQueueObserved,
        pendingGenerations: Array.from(new Set(queue.map((item) => item.task.generation))),
        lastBatchSize,
        disposed,
      }
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      if (handle !== null && options.timerHost !== undefined) {
        options.timerHost.clearTimeout(handle)
        handle = null
      }
      flushScheduled = false
      queue.length = 0
      latestWins.clear()
      cancelled.clear()
    },
  }
}
