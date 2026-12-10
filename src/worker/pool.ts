/**
 * M4-03/04 — Worker Pool Orchestration (node-safe, transport-injected).
 *
 * This is the M4 execution core: it joins the {@link TaskScheduler} (ordering +
 * backpressure), a {@link WorkerTransport} seam (in-process fake in this slice),
 * the {@link ./envelope} protocol and injected {@link WorkerTimers}, and implements the
 * lifecycle the plan names: submit → enqueue → dispatch → await → (idempotent) retry →
 * settle, plus cancellation (AbortSignal), timeout (injected clock), crash isolation and
 * budgeted recovery (M4-AC-003/004/005/008/010).
 *
 * Design choices worth flagging for review:
 *  - `submit` RESOLVES a {@link PoolResult} for every settled outcome (success, cancel,
 *    timeout, crash-exhausted, overflow) rather than rejecting. A rejecting promise would
 *    surface thousands of unhandled rejections in the leak-stress suite; a resolved
 *    tagged result keeps "all tasks settle, no dangling promise" auditable (AC-010).
 *  - Pumping is deferred to a microtask. A synchronous submit-burst therefore backpressures
 *    purely against the scheduler queue, so admission is a deterministic function of
 *    `maxPending` alone (the stress suite pins the exact overflow count).
 *  - One task occupies one handle for its whole life, so in-flight concurrency is capped
 *    at `scheduler.maxConcurrency()` and live handles at `maxWorkers` (defaults to the same).
 *  - Crash isolation is `handleId → Set<taskId>`: a crash only affects that handle's
 *    in-flight tasks; other handles finish untouched. Respawn (replacement) is budgeted.
 *  - Nothing here imports runtime/renderer/scene/render-graph — "worker crash never
 *    pollutes Runtime" is enforced structurally and locked by the boundary test (Step 5).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`, so the 167-symbol snapshot holds.
 */

import { makeEnvelope, validateEnvelope, createOwnershipLedger } from './envelope'
import type { ProtocolEnvelope } from './envelope'
import { advanceTask, retryTask } from './task'
import type { WorkerTaskRecord } from './task'
import type { TaskScheduler } from './scheduler'
import type { WorkerHandle, WorkerTransport } from './transport'

export type WorkerErrorReason =
  | 'WORKER_CRASHED'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'POOL_OVERFLOW'
  | 'CLONABLE_VIOLATION'
  | 'RESPAWN_EXHAUSTED'

export type PoolStatus = 'succeeded' | 'failed' | 'cancelled' | 'expired'

export interface PoolResult {
  readonly taskId: string
  readonly status: PoolStatus
  readonly attempt: number
  readonly payload?: unknown
  readonly reason?: WorkerErrorReason
}

/** Injected timer surface; tests supply a hand-rolled manual clock (no fake-timers). */
export interface WorkerTimers {
  setTimeout(fn: () => void, ms: number): number
  clearTimeout(id: number): void
}

export interface SubmitOptions {
  readonly signal?: AbortSignal
  readonly timeoutMs?: number
}

export interface WorkerPoolDeps {
  readonly transport: WorkerTransport
  readonly scheduler: TaskScheduler
  readonly timers: WorkerTimers
  /** Reserved for M4-05 retry backoff jitter; unused in this deterministic slice. */
  readonly seed?: { next(): number }
  readonly maxWorkers?: number
  readonly respawnBudget?: number
}

export interface WorkerPool {
  submit(task: WorkerTaskRecord, payload: unknown, opts?: SubmitOptions): Promise<PoolResult>
  /** Explicitly retire a (crashed) handle, fail/retry its in-flight work, budget a rebuild. */
  recover(handle: WorkerHandle): void
  dispose(): void
  inFlightCount(): number
  handleCount(): number
}

interface Job {
  task: WorkerTaskRecord
  payload: unknown
  opts: SubmitOptions
  resolve: (r: PoolResult) => void
  timerId: number | null
  onAbort: (() => void) | null
  handleId: number | null
}

export function createWorkerPool(deps: WorkerPoolDeps): WorkerPool {
  const { transport, scheduler, timers } = deps
  const maxWorkers = (): number => deps.maxWorkers ?? scheduler.maxConcurrency()
  const respawnBudget = deps.respawnBudget ?? Math.max(1, maxWorkers())

  const handles = new Map<number, WorkerHandle>()
  const handleTasks = new Map<number, Set<string>>()
  const freeIds: number[] = []
  const jobs = new Map<string, Job>()
  const ledger = createOwnershipLedger()

  let inflight = 0
  let respawnsUsed = 0
  let crashedSlots = 0
  let clock = 0
  let disposed = false
  let pumpScheduled = false

  function schedulePump(): void {
    if (pumpScheduled || disposed) return
    pumpScheduled = true
    void Promise.resolve().then(() => {
      pumpScheduled = false
      pump()
    })
  }

  function registerHandle(h: WorkerHandle): void {
    handles.set(h.instanceId, h)
    handleTasks.set(h.instanceId, new Set<string>())
    transport.onMessage(h, (env: ProtocolEnvelope) => onMessage(h.instanceId, env))
    transport.onError(h, () => onError(h.instanceId))
  }

  function retireHandle(id: number): void {
    handles.delete(id)
    handleTasks.delete(id)
    const i = freeIds.indexOf(id)
    if (i >= 0) freeIds.splice(i, 1)
  }

  function acquireHandle(): WorkerHandle | null {
    while (freeIds.length) {
      const id = freeIds.pop()
      if (id === undefined) break
      const h = handles.get(id)
      if (h && h.alive) return h
      retireHandle(id) // dead handle sitting in the free list
    }
    if (handles.size >= maxWorkers()) return null
    // Replacing a crashed handle is a respawn and is budgeted; warm-up spawns are free.
    if (crashedSlots > 0) {
      if (respawnsUsed >= respawnBudget) return null
      respawnsUsed++
      crashedSlots--
    }
    const h = transport.spawn()
    if (!h) return null
    registerHandle(h)
    return h
  }

  function detachHandle(job: Job): void {
    const id = job.handleId
    if (id === null) return
    handleTasks.get(id)?.delete(job.task.taskId)
    inflight--
    const h = handles.get(id)
    if (h && h.alive) freeIds.push(id) // reuse only if still alive
    job.handleId = null
  }

  function clearTimer(job: Job): void {
    if (job.timerId !== null) {
      timers.clearTimeout(job.timerId)
      job.timerId = null
    }
  }

  function removeAbort(job: Job): void {
    if (job.onAbort && job.opts.signal) job.opts.signal.removeEventListener('abort', job.onAbort)
    job.onAbort = null
  }

  /** Terminal settle: detach, forget, resolve. `partial` carries status/payload/reason. */
  function settle(job: Job, partial: Omit<PoolResult, 'taskId' | 'attempt'>): void {
    clearTimer(job)
    detachHandle(job)
    jobs.delete(job.task.taskId)
    removeAbort(job)
    job.resolve({ taskId: job.task.taskId, attempt: job.task.attempt, ...partial })
    schedulePump()
  }

  function startTask(job: Job, h: WorkerHandle): void {
    const dispatched = advanceTask(job.task, 'dispatched')
    job.task = dispatched
    job.handleId = h.instanceId
    handleTasks.get(h.instanceId)?.add(dispatched.taskId)
    inflight++
    // Request payload was clone-checked at submit; encode the current attempt for matching.
    const env = makeEnvelope({
      taskId: dispatched.taskId,
      kind: 'request',
      attempt: dispatched.attempt,
      payload: job.payload,
      createdAt: clock++,
    })
    if (job.opts.timeoutMs !== undefined) {
      job.timerId = timers.setTimeout(() => onTimeout(dispatched.taskId), job.opts.timeoutMs)
    }
    h.post(env)
  }

  function handleFailure(
    job: Job,
    failState: 'failed' | 'expired',
    reason: WorkerErrorReason,
  ): void {
    clearTimer(job)
    const failed = advanceTask(job.task, failState)
    job.task = failed
    detachHandle(job)
    if (failed.idempotent && failed.attempt + 1 < failed.maxAttempts) {
      const requeued = retryTask(failed)
      job.task = requeued
      job.handleId = null
      if (!scheduler.enqueue(requeued)) {
        // Lost admission on the retry slot → report the original failure.
        settle(job, { status: failState, reason })
        return
      }
      schedulePump()
      return
    }
    settle(job, { status: failState, reason })
  }

  function onMessage(handleId: number, env: ProtocolEnvelope): void {
    if (disposed) return
    const v = validateEnvelope(env)
    if (!v.ok) return // non-conforming / garbage → drop
    const job = jobs.get(v.envelope.taskId)
    if (!job || job.handleId !== handleId) return // late / cross-talk / id reuse → drop
    if (v.envelope.attempt !== job.task.attempt) return // stale attempt from a prior retry
    settle(job, { status: 'succeeded', payload: v.envelope.payload })
  }

  function onTimeout(taskId: string): void {
    if (disposed) return
    const job = jobs.get(taskId)
    if (!job) return
    job.timerId = null
    handleFailure(job, 'expired', 'TIMEOUT')
  }

  function onError(handleId: number): void {
    if (disposed) return
    if (!handles.has(handleId)) return
    recover(handles.get(handleId) as WorkerHandle)
  }

  function recover(h: WorkerHandle): void {
    if (disposed) return
    const ids = handleTasks.get(h.instanceId)
    if (ids) {
      for (const taskId of [...ids]) {
        const job = jobs.get(taskId)
        if (job) handleFailure(job, 'failed', 'WORKER_CRASHED')
      }
    }
    try {
      h.terminate()
    } catch {
      /* a dead handle may throw on terminate; recovery must not abort */
    }
    retireHandle(h.instanceId)
    crashedSlots++
    schedulePump()
  }

  function handleAbort(taskId: string): void {
    if (disposed) return
    const job = jobs.get(taskId)
    if (!job) return
    if (job.handleId === null) {
      scheduler.remove(taskId)
      settle(job, { status: 'cancelled', reason: 'CANCELLED' })
      return
    }
    job.task = advanceTask(job.task, 'cancelled')
    settle(job, { status: 'cancelled', reason: 'CANCELLED' })
  }

  function pump(): void {
    while (!disposed) {
      if (inflight >= scheduler.maxConcurrency()) break
      if (scheduler.size() === 0) break
      const h = acquireHandle()
      if (!h) break // no handle capacity right now; retry when a slot frees or a respawn lands
      const next = scheduler.pickNext()
      if (!next) {
        freeIds.push(h.instanceId)
        break
      }
      const job = jobs.get(next.taskId)
      if (!job) continue // task was cancelled between enqueue and dispatch
      startTask(job, h)
    }
    drainRemaining()
  }

  /**
   * Fail-fast for stranded work: once the pool has lost every handle (crashes with the
   * respawn budget spent, or an environment that cannot spawn at all) and nothing is in
   * flight, no queued task can ever be dispatched — so drain and settle them
   * `RESPAWN_EXHAUSTED` instead of leaking a pending promise (AC-010).
   */
  function drainRemaining(): void {
    if (disposed || inflight > 0 || handles.size > 0) return
    if (scheduler.size() === 0) return
    for (const rec of scheduler.drain()) {
      const job = jobs.get(rec.taskId)
      if (!job) continue
      clearTimer(job)
      jobs.delete(job.task.taskId)
      removeAbort(job)
      job.resolve({
        taskId: job.task.taskId,
        status: 'failed',
        attempt: job.task.attempt,
        reason: 'RESPAWN_EXHAUSTED',
      })
    }
  }

  function submit(
    task: WorkerTaskRecord,
    payload: unknown,
    opts: SubmitOptions = {},
  ): Promise<PoolResult> {
    if (disposed) {
      return Promise.resolve({
        taskId: task.taskId,
        status: 'cancelled',
        attempt: task.attempt,
        reason: 'CANCELLED',
      })
    }
    // GAP-030 pre-flight: refuse a payload that could not cross a clone boundary.
    const probe = makeEnvelope({
      taskId: task.taskId,
      kind: 'request',
      attempt: task.attempt,
      payload,
      createdAt: clock++,
    })
    const v = validateEnvelope(probe)
    if (!v.ok) {
      return Promise.resolve({
        taskId: task.taskId,
        status: 'failed',
        attempt: task.attempt,
        reason: 'CLONABLE_VIOLATION',
      })
    }
    const queued = advanceTask(task, 'queued')
    if (!scheduler.enqueue(queued)) {
      return Promise.resolve({
        taskId: task.taskId,
        status: 'failed',
        attempt: task.attempt,
        reason: 'POOL_OVERFLOW',
      })
    }
    let resolve!: (r: PoolResult) => void
    const promise = new Promise<PoolResult>((res) => {
      resolve = res
    })
    const job: Job = {
      task: queued,
      payload,
      opts,
      resolve,
      timerId: null,
      onAbort: null,
      handleId: null,
    }
    jobs.set(queued.taskId, job)
    if (opts.signal) {
      if (opts.signal.aborted) {
        scheduler.remove(queued.taskId)
        jobs.delete(queued.taskId)
        resolve({
          taskId: queued.taskId,
          status: 'cancelled',
          attempt: queued.attempt,
          reason: 'CANCELLED',
        })
        return promise
      }
      const onAbort = (): void => handleAbort(queued.taskId)
      opts.signal.addEventListener('abort', onAbort)
      job.onAbort = onAbort
    }
    schedulePump()
    return promise
  }

  function dispose(): void {
    if (disposed) return
    disposed = true
    scheduler.drain()
    const all = [...jobs.values()]
    jobs.clear()
    for (const job of all) {
      clearTimer(job)
      removeAbort(job)
      job.resolve({
        taskId: job.task.taskId,
        status: 'cancelled',
        attempt: job.task.attempt,
        reason: 'CANCELLED',
      })
    }
    for (const h of handles.values()) {
      try {
        h.terminate()
      } catch {
        /* terminate must be idempotent-safe; swallow during teardown */
      }
    }
    handles.clear()
    handleTasks.clear()
    freeIds.length = 0
    inflight = 0
    ledger.reset()
  }

  return {
    submit,
    recover,
    dispose,
    inFlightCount: () => inflight,
    handleCount: () => handles.size,
  }
}
