/**
 * M4-03 — Bounded Priority Scheduler (pure, deterministic, node-safe).
 *
 * A single scheduling concern with no I/O: order queued {@link WorkerTaskRecord}s by
 * `(priority, seq)` and refuse admission once the pending queue is full. This is where
 * M4-AC-003's "bounded concurrency + backpressure" lives at the decision layer — the
 * pool consults {@link TaskScheduler.maxConcurrency} for its in-flight cap and treats a
 * `false` from {@link TaskScheduler.enqueue} as a `POOL_OVERFLOW` rejection rather than
 * growing an unbounded array.
 *
 * Deliberately holds NO timers, NO worker handles, NO DOM/Worker references and reads
 * neither `Date.now()` nor `Math.random()`: order is a total function of the immutable
 * record's `priority` and monotonic `seq`, so the same enqueue sequence always dequeues
 * the same way (deterministic; the pool's stress/conformance suites rely on this).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`, so the 167-symbol snapshot holds.
 */

import { PRIORITY_ORDER } from './task'
import type { WorkerTaskRecord } from './task'

/** Ordering: priority tier first (`critical < normal < low`), then FIFO by `seq`. */
function byPriorityThenSeq(a: WorkerTaskRecord, b: WorkerTaskRecord): number {
  const tier = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  return tier !== 0 ? tier : a.seq - b.seq
}

export interface TaskScheduler {
  /**
   * Insert a task; returns `false` (and leaves the queue untouched) when admission would
   * exceed `maxPending` — the caller surfaces that as `POOL_OVERFLOW`.
   */
  enqueue(task: WorkerTaskRecord): boolean
  /** Pop the highest-priority, oldest task; `null` when empty. */
  pickNext(): WorkerTaskRecord | null
  /** Current pending count (queued, not yet dispatched). */
  size(): number
  /** True when `enqueue` would be refused. */
  isFull(): boolean
  /** Remove a still-queued task by id (cancellation before dispatch); `null` if absent. */
  remove(taskId: string): WorkerTaskRecord | null
  /** Remove and return every queued task (dispose); leaves `size()` at 0. */
  drain(): WorkerTaskRecord[]
  /** The concurrency ceiling the pool must honor when dispatching. */
  maxConcurrency(): number
}

/**
 * Create a scheduler bounded by `maxConcurrency` in-flight slots and `maxPending` queued
 * tasks. No aging / starvation re-paging: strictly `(priority, seq)` so behaviour is
 * predictable and testable; a `low` task can be starved by a steady `critical` stream,
 * which is an accepted trade-off for this deterministic slice.
 */
export function createScheduler(opts: {
  maxConcurrency: number
  maxPending: number
}): TaskScheduler {
  const maxConcurrency = Math.max(1, Math.floor(opts.maxConcurrency))
  const maxPending = Math.max(0, Math.floor(opts.maxPending))
  let queue: WorkerTaskRecord[] = []

  return {
    enqueue(task: WorkerTaskRecord): boolean {
      if (queue.length >= maxPending) return false
      queue.push(task)
      // `seq` is unique per record, so this comparator is a total order (no instability).
      queue = queue.sort(byPriorityThenSeq)
      return true
    },
    pickNext(): WorkerTaskRecord | null {
      return queue.shift() ?? null
    },
    size(): number {
      return queue.length
    },
    isFull(): boolean {
      return queue.length >= maxPending
    },
    remove(taskId: string): WorkerTaskRecord | null {
      const idx = queue.findIndex((t) => t.taskId === taskId)
      if (idx < 0) return null
      const [removed] = queue.splice(idx, 1)
      return removed ?? null
    },
    drain(): WorkerTaskRecord[] {
      const all = queue
      queue = []
      return all
    },
    maxConcurrency(): number {
      return maxConcurrency
    },
  }
}
