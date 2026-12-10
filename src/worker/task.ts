/**
 * M4-01 — Worker Task Model & Lifecycle State Machine.
 *
 * GAQ-05-01 asks for an explicit Worker Task / Instance / Pool distinction with a
 * well-defined task lifecycle. This module supplies the vocabulary (kind, priority,
 * state, dispatch mode) and the transition table (shape-mirror of
 * `src/core/lifecycle.ts:20-35`) so `pool.ts` and the M4-10 conformance suite can
 * reason about tasks as immutable records with legal/illegal moves rather than
 * mutable objects with implicit state.
 *
 * Kept INTERNAL on purpose: none of these symbols are re-exported from
 * `src/index.ts`, so the public API snapshot surface is untouched (M4 constraint).
 *
 * Dispatch modes are defined locally because IMPLEMENTATION_PLAN §10.2 asserts
 * M1-09 already declared SYNC / ASYNC / WORKER / AUTO, but `grep -rn "ExecutionMode" src`
 * returns zero hits — a spec↔code drift that Step 6 registers in the gap ledger.
 * We model only what this slice needs (`sync | worker | auto`); ASYNC is reserved
 * for M4-05 wiring and is intentionally not defined here.
 *
 * Determinism: `seq` is a module-level monotonic counter — NOT `Date.now()` — so
 * two identical runs replay identically. This also fixes, at the vocabulary level,
 * the `field.ts:148` / `motion.ts:91` `Date.now()`-as-id footgun for future migrations.
 *
 * Forbidden-optimization hygiene (`check-forbidden.mjs`): this file uses zero of the
 * banned literals; comments name structured clone without a trailing `(`, and never
 * construct a typed array or an OffscreenCanvas instance.
 */

/**
 * Whether the task is intended for a compute worker (payload offload) or a render
 * worker (OffscreenCanvas paint). Only `compute` is dispatchable in this slice;
 * `render` requires M4-06 (which is deferred — see plan §10.3).
 */
export type WorkerTaskKind = 'compute' | 'render'

/** Lifecycle states a Worker task moves through. */
export type WorkerTaskState =
  'pending' | 'queued' | 'dispatched' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'expired'

/**
 * Exhaustive legal transitions, mirroring `core/lifecycle.ts:20-35`. Terminal
 * states (`succeeded` / `cancelled`) have empty arrays so any transition out of
 * them is rejected by {@link assertTaskTransition}. `failed` / `expired` allow
 * re-queue for the pool's idempotent-retry path only; that gating lives in
 * {@link retryTask}, not here.
 */
const TASK_TRANSITIONS: Record<WorkerTaskState, readonly WorkerTaskState[]> = {
  pending: ['queued', 'cancelled'],
  queued: ['dispatched', 'cancelled'],
  dispatched: ['running', 'failed', 'cancelled', 'expired'],
  running: ['succeeded', 'failed', 'cancelled', 'expired'],
  succeeded: [],
  failed: ['queued'],
  cancelled: [],
  expired: ['queued'],
}

/** Scheduler order key: strictly `critical < normal < low`. Named to avoid magic tuning. */
export type WorkerTaskPriority = 'critical' | 'normal' | 'low'

export const PRIORITY_ORDER: Record<WorkerTaskPriority, number> = {
  critical: 0,
  normal: 1,
  low: 2,
}

/**
 * Dispatch mode vocabulary. PLAN §10.2 claims M1-09 defined this but the type is
 * absent from `src/`; we register the gap here and keep the surface minimal.
 * `auto` is preferred/strict selection delegated to a future policy layer (M4-05).
 */
export type DispatchMode = 'sync' | 'worker' | 'auto'

/** Immutable Worker task descriptor. */
export interface WorkerTaskRecord {
  readonly taskId: string
  readonly kind: WorkerTaskKind
  readonly priority: WorkerTaskPriority
  readonly state: WorkerTaskState
  readonly seq: number
  readonly idempotent: boolean
  readonly deadlineAt?: number
  readonly attempt: number
  readonly maxAttempts: number
  readonly identityKey: string
}

/** True when the state has no outgoing transitions (pool can settle its promise). */
export function isTerminalTaskState(state: WorkerTaskState): boolean {
  return TASK_TRANSITIONS[state].length === 0
}

/** Returns whether `from → to` is a legal transition. */
export function canTaskTransition(from: WorkerTaskState, to: WorkerTaskState): boolean {
  return TASK_TRANSITIONS[from].includes(to)
}

/** Throws when `from → to` is not a legal transition (surfaces the reason for pool branching). */
export function assertTaskTransition(from: WorkerTaskState, to: WorkerTaskState): void {
  if (!canTaskTransition(from, to)) {
    throw new Error(`Illegal task transition: ${from} -> ${to}`)
  }
}

/**
 * Only `compute` tasks are dispatchable in this slice. Render tasks would need
 * OffscreenCanvas integration (M4-06, deferred). Marking them not-dispatchable
 * keeps the pool from silently accepting work it cannot honor.
 */
export function isDispatchableKind(kind: WorkerTaskKind): boolean {
  return kind === 'compute'
}

/** Module-level monotonic counter — no `Date.now()`, no `Math.random()`. */
let taskSeq = 0

/**
 * Create a new immutable task record in `pending` state. Defaults:
 * `kind='compute'`, `priority='normal'`, `idempotent=true`, `maxAttempts=1`
 * (i.e. no retries unless the caller opts in), `attempt=0`.
 */
export function createTask(params: {
  readonly taskId: string
  readonly kind?: WorkerTaskKind
  readonly priority?: WorkerTaskPriority
  readonly idempotent?: boolean
  readonly deadlineAt?: number
  readonly maxAttempts?: number
}): WorkerTaskRecord {
  const seq = taskSeq++
  const attempt = 0
  const base: WorkerTaskRecord = {
    taskId: params.taskId,
    kind: params.kind ?? 'compute',
    priority: params.priority ?? 'normal',
    state: 'pending',
    seq,
    idempotent: params.idempotent ?? true,
    attempt,
    maxAttempts: params.maxAttempts ?? 1,
    identityKey: `${params.taskId}:${attempt}`,
  }
  const record: WorkerTaskRecord =
    params.deadlineAt !== undefined ? { ...base, deadlineAt: params.deadlineAt } : base
  return Object.freeze(record)
}

/**
 * Return a NEW frozen record advanced to `next`; the input record is never mutated.
 * Throws on an illegal transition.
 */
export function advanceTask(rec: WorkerTaskRecord, next: WorkerTaskState): WorkerTaskRecord {
  assertTaskTransition(rec.state, next)
  return Object.freeze({ ...rec, state: next })
}

/**
 * Retry-gate: only idempotent tasks may retry, and only while `attempt+1 < maxAttempts`.
 * Legal only from `failed` or `expired` (see {@link TASK_TRANSITIONS}); moves the
 * record back to `queued` with `attempt` incremented and `identityKey` recomputed.
 */
export function retryTask(rec: WorkerTaskRecord): WorkerTaskRecord {
  if (!rec.idempotent) {
    throw new Error(`Illegal retry: task ${rec.taskId} is not idempotent`)
  }
  if (rec.attempt + 1 >= rec.maxAttempts) {
    throw new Error(`Retry exhausted for task ${rec.taskId} (attempt=${rec.attempt})`)
  }
  assertTaskTransition(rec.state, 'queued')
  const nextAttempt = rec.attempt + 1
  return Object.freeze({
    ...rec,
    state: 'queued' as WorkerTaskState,
    attempt: nextAttempt,
    identityKey: `${rec.taskId}:${nextAttempt}`,
  })
}
