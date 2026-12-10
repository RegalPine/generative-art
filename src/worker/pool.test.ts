/**
 * M4-03/04 — Worker pool orchestration tests (node, in-process fake transport).
 *
 * Exercises concurrency bounds, cancellation, timeout, idempotent-only retry, crash
 * isolation, backpressure and leak/settle accounting — the AC-003/004/005/008/010
 * evidence at the pool layer. A hand-rolled manual clock replaces wall time (no
 * `vi.useFakeTimers`); the fake transport only ever shares references (never clones),
 * so no banned literal is required to drive a response.
 */

import { describe, expect, it } from 'vitest'
import { makeEnvelope } from './envelope'
import type { ProtocolEnvelope } from './envelope'
import { createScheduler } from './scheduler'
import { createWorkerPool } from './pool'
import type { PoolResult, WorkerPoolDeps, WorkerTimers } from './pool'
import { createTask } from './task'
import type { WorkerHandle, WorkerTransport } from './transport'

/** Yield to the microtask queue so the pool's deferred pump runs (and settles). */
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

interface TestHandle extends WorkerHandle {
  posted: ProtocolEnvelope[]
  respond(taskId: string, attempt: number, payload: unknown): void
  respondLast(payload: unknown): void
  crash(): void
}

interface FakeOpts {
  spawnFails?: boolean
  autoRespond?: boolean
}

function createFakeTransport(opts: FakeOpts = {}) {
  const state = { nextId: 1, spawnCount: 0 }
  const handles: TestHandle[] = []
  interface Reg {
    onMsg: ((e: ProtocolEnvelope) => void) | null
    onErr: ((raw: unknown) => void) | null
    alive: boolean
  }
  const regs = new Map<number, Reg>()

  const transport: WorkerTransport = {
    spawn(): WorkerHandle | null {
      if (opts.spawnFails) return null
      const id = state.nextId++
      state.spawnCount++
      const reg: Reg = { onMsg: null, onErr: null, alive: true }
      regs.set(id, reg)
      const posted: ProtocolEnvelope[] = []
      const h: TestHandle = {
        instanceId: id,
        get alive(): boolean {
          return reg.alive
        },
        post(env: ProtocolEnvelope): void {
          posted.push(env)
          if (opts.autoRespond) {
            reg.onMsg?.(
              makeEnvelope({
                taskId: env.taskId,
                kind: 'response',
                attempt: env.attempt,
                payload: { echo: env.payload },
                createdAt: 0,
              }),
            )
          }
        },
        terminate(): void {
          reg.alive = false
        },
        posted,
        respond(taskId, attempt, payload) {
          reg.onMsg?.(makeEnvelope({ taskId, kind: 'response', attempt, payload, createdAt: 0 }))
        },
        respondLast(payload) {
          const last = posted[posted.length - 1]
          if (last) this.respond(last.taskId, last.attempt, payload)
        },
        crash() {
          reg.alive = false
          reg.onErr?.(new Error('boom'))
        },
      }
      handles.push(h)
      return h
    },
    onMessage(handle, cb) {
      const reg = regs.get(handle.instanceId)
      if (reg) reg.onMsg = cb
    },
    onError(handle, cb) {
      const reg = regs.get(handle.instanceId)
      if (reg) reg.onErr = cb
    },
    dispose(handle) {
      const reg = regs.get(handle.instanceId)
      if (reg) reg.alive = false
    },
  }

  return {
    transport,
    handles,
    spawnCount: () => state.spawnCount,
    handleFor(taskId: string): TestHandle | undefined {
      return handles.find((h) => h.posted.some((e) => e.taskId === taskId))
    },
  }
}

/** Deterministic manual clock — no wall time, no fake-timers. */
function createManualClock(): WorkerTimers & {
  tick(ms: number): void
  pending(): number
} {
  const timers = new Map<number, { at: number; fn: () => void }>()
  const state = { now: 0, nextId: 1 }
  return {
    setTimeout(fn, ms) {
      const id = state.nextId++
      timers.set(id, { at: state.now + ms, fn })
      return id
    },
    clearTimeout(id) {
      timers.delete(id)
    },
    tick(ms) {
      state.now += ms
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= state.now)
        .sort((a, b) => a[1].at - b[1].at)
      for (const [id, t] of due) {
        if (timers.delete(id)) t.fn()
      }
    },
    pending() {
      return timers.size
    },
  }
}

function makePool(
  deps: Partial<WorkerPoolDeps> & Pick<WorkerPoolDeps, 'transport' | 'scheduler' | 'timers'>,
) {
  return createWorkerPool(deps)
}

describe('M4-03 pool happy path', () => {
  it('runs a compute task submit → dispatch → response → succeeded (AC-001)', async () => {
    const fake = createFakeTransport({ autoRespond: true })
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 10 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const result = await pool.submit(createTask({ taskId: 'ok' }), { v: 1 })
    expect(result).toEqual({
      taskId: 'ok',
      status: 'succeeded',
      attempt: 0,
      payload: { echo: { v: 1 } },
    })
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('rejects a non-cloneable payload with CLONABLE_VIOLATION before consuming a slot (GAP-030)', async () => {
    const fake = createFakeTransport({ autoRespond: true })
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 10 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const result = await pool.submit(createTask({ taskId: 'bad' }), { cb: () => 1 })
    expect(result).toMatchObject({ taskId: 'bad', status: 'failed', reason: 'CLONABLE_VIOLATION' })
    expect(pool.inFlightCount()).toBe(0)
    expect(scheduler.size()).toBe(0)
    pool.dispose()
  })
})

describe('M4-03 concurrency bound + backpressure', () => {
  it('never exceeds maxConcurrency in-flight over 1000 tasks (AC-003)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 1000 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const results: Promise<PoolResult>[] = []
    for (let i = 0; i < 1000; i++) results.push(pool.submit(createTask({ taskId: `t${i}` }), { i }))

    let peak = 0
    for (let iter = 0; iter < 4000; iter++) {
      await flush()
      peak = Math.max(peak, pool.inFlightCount())
      if (pool.inFlightCount() === 0 && scheduler.size() === 0) break
      for (const h of fake.handles) h.respondLast({ done: true })
    }
    const all = await Promise.all(results)

    expect(all.every((r) => r.status === 'succeeded')).toBe(true)
    expect(peak).toBeLessThanOrEqual(2)
    expect(fake.handles.length).toBeLessThanOrEqual(2)
    expect(scheduler.size()).toBe(0)
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('backpressures a synchronous submit-burst purely against the queue (AC-003)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 10 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const outcomes: PoolResult[] = []
    const pending: Promise<PoolResult>[] = []
    for (let i = 0; i < 200; i++) {
      const p = pool.submit(createTask({ taskId: `o${i}` }), {})
      p.then((r) => outcomes.push(r))
      pending.push(p)
    }
    await flush()

    const overflow = outcomes.filter((r) => r.reason === 'POOL_OVERFLOW').length
    expect(overflow).toBe(190) // deferred pump: only 10 queued before rejection
    expect(scheduler.size() + pool.inFlightCount()).toBe(10)
    expect(pool.inFlightCount()).toBe(2) // capped by maxConcurrency on dispatch

    pool.dispose() // force-settle the 10 accepted as cancelled
    const all = await Promise.all(pending)
    expect(
      all.every(
        (r) => r.status === 'succeeded' || r.status === 'cancelled' || r.reason === 'POOL_OVERFLOW',
      ),
    ).toBe(true)
  })
})

describe('M4-04 cancellation', () => {
  it('cancels a queued task before dispatch (AC-004)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 10 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const ac = new AbortController()
    const p = pool.submit(createTask({ taskId: 'q' }), {}, { signal: ac.signal })
    ac.abort() // synchronously, before the deferred pump dispatches it
    const r = await p

    expect(r).toEqual({ taskId: 'q', status: 'cancelled', attempt: 0, reason: 'CANCELLED' })
    expect(scheduler.size()).toBe(0)
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('cancels a dispatched task and discards a late response (no double settle) (AC-004)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const ac = new AbortController()
    const p = pool.submit(createTask({ taskId: 'run' }), {}, { signal: ac.signal })
    await flush() // dispatch
    expect(pool.inFlightCount()).toBe(1)

    ac.abort()
    const r = await p
    expect(r).toMatchObject({ taskId: 'run', status: 'cancelled', reason: 'CANCELLED' })
    expect(pool.inFlightCount()).toBe(0)

    fake.handles[0]?.respondLast({ late: true }) // stale response after cancel
    await flush()
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })
})

describe('M4-04 timeout', () => {
  it('expires a task when the injected clock passes its deadline (AC-004)', async () => {
    const clock = createManualClock()
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: clock })

    const p = pool.submit(createTask({ taskId: 'slow' }), {}, { timeoutMs: 100 })
    await flush() // dispatch + arm the timer
    expect(clock.pending()).toBe(1)
    expect(pool.inFlightCount()).toBe(1)

    clock.tick(100) // fires the timeout → expired (maxAttempts=1, no retry)
    const r = await p
    expect(r).toEqual({ taskId: 'slow', status: 'expired', attempt: 0, reason: 'TIMEOUT' })
    expect(pool.inFlightCount()).toBe(0)
    expect(clock.pending()).toBe(0)

    fake.handles[0]?.respondLast({ late: true }) // response after expiry
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('retries on timeout when idempotent and budgeted (AC-005)', async () => {
    const clock = createManualClock()
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: clock })

    const task = createTask({ taskId: 'retry-to', idempotent: true, maxAttempts: 2 })
    const p = pool.submit(task, {}, { timeoutMs: 50 })
    await flush()
    clock.tick(50) // first attempt times out → retry (re-queue)
    await flush() // pump re-dispatches on a reused handle
    expect(pool.inFlightCount()).toBe(1)

    fake.handles[0]?.respondLast({ ok: true })
    const r = await p
    expect(r.status).toBe('succeeded')
    expect(r.attempt).toBe(1)
    pool.dispose()
  })
})

describe('M4-04 retry + crash recovery', () => {
  it('retries an idempotent task after a crash via a respawned handle (AC-005/AC-008)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const task = createTask({ taskId: 'retry', idempotent: true, maxAttempts: 3 })
    const p = pool.submit(task, { v: 42 })
    await flush()
    expect(fake.handles.length).toBe(1)

    fake.handles[0]?.crash() // kill the first handle mid-flight
    await flush() // pump respawns a replacement and re-dispatches (attempt 1)
    expect(fake.handles.length).toBe(2)
    expect(pool.inFlightCount()).toBe(1)

    fake.handles[1]?.respondLast({ echo: { v: 42 } })
    const r = await p
    expect(r.status).toBe('succeeded')
    expect(r.attempt).toBe(1)
    pool.dispose()
  })

  it('does NOT retry a non-idempotent crash (AC-005)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const task = createTask({ taskId: 'once', idempotent: false, maxAttempts: 5 })
    const p = pool.submit(task, {})
    await flush()
    fake.handles[0]?.crash()
    const r = await p
    expect(r).toMatchObject({
      taskId: 'once',
      status: 'failed',
      reason: 'WORKER_CRASHED',
      attempt: 0,
    })
    // no respawn happens because there is nothing left to dispatch
    expect(fake.spawnCount()).toBe(1)
    pool.dispose()
  })

  it('isolates a crash to one handle: the sibling still completes (AC-008)', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const pA = pool.submit(createTask({ taskId: 'A', idempotent: false, maxAttempts: 1 }), {})
    const pB = pool.submit(createTask({ taskId: 'B', idempotent: false, maxAttempts: 1 }), {})
    await flush()
    expect(pool.inFlightCount()).toBe(2)

    fake.handleFor('A')?.crash()
    const rA = await pA
    expect(rA).toMatchObject({ taskId: 'A', status: 'failed', reason: 'WORKER_CRASHED' })

    fake.handleFor('B')?.respondLast({ ok: true })
    const rB = await pB
    expect(rB).toMatchObject({ taskId: 'B', status: 'succeeded' })
    pool.dispose()
  })
})

describe('M4-04 respawn budget + no capacity', () => {
  it('honors respawnBudget: stops replacing after the budget, settles the rest RESPAWN_EXHAUSTED', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    const pool = makePool({
      transport: fake.transport,
      scheduler,
      timers: createManualClock(),
      respawnBudget: 0,
    })

    const pA = pool.submit(createTask({ taskId: 'A', idempotent: true, maxAttempts: 3 }), {})
    const pB = pool.submit(createTask({ taskId: 'B', idempotent: true, maxAttempts: 3 }), {})
    await flush()
    expect(fake.spawnCount()).toBe(1)
    expect(pool.inFlightCount()).toBe(1)

    fake.handles[0]?.crash() // no respawn allowed (budget 0)
    await flush()

    const [rA, rB] = await Promise.all([pA, pB])
    expect(rA).toMatchObject({ taskId: 'A', status: 'failed', reason: 'RESPAWN_EXHAUSTED' })
    expect(rB).toMatchObject({ taskId: 'B', status: 'failed', reason: 'RESPAWN_EXHAUSTED' })
    expect(fake.spawnCount()).toBe(1) // never replaced
    expect(scheduler.size()).toBe(0)
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('reports RESPAWN_EXHAUSTED when the environment cannot spawn any handle', async () => {
    const fake = createFakeTransport({ spawnFails: true })
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 5 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const p = pool.submit(createTask({ taskId: 'orphan', idempotent: true, maxAttempts: 3 }), {})
    await flush()
    const r = await p
    expect(r).toMatchObject({ taskId: 'orphan', status: 'failed', reason: 'RESPAWN_EXHAUSTED' })
    expect(pool.handleCount()).toBe(0)
    expect(scheduler.size()).toBe(0)
    pool.dispose()
  })
})

describe('M4-04 leak accounting + determinism', () => {
  it('settles 2000 tasks with no residual queue, handle or in-flight work (AC-010)', async () => {
    const fake = createFakeTransport({ autoRespond: true })
    const scheduler = createScheduler({ maxConcurrency: 3, maxPending: 5000 })
    const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })

    const ps: Promise<PoolResult>[] = []
    for (let i = 0; i < 2000; i++) ps.push(pool.submit(createTask({ taskId: `L${i}` }), { i }))
    const all = await Promise.all(ps)

    expect(all).toHaveLength(2000)
    expect(all.every((r) => r.status === 'succeeded')).toBe(true)
    expect(scheduler.size()).toBe(0)
    expect(pool.inFlightCount()).toBe(0)
    expect(pool.handleCount()).toBeLessThanOrEqual(3)
    pool.dispose()
  })

  it('produces an identical settle sequence for identical inputs (AC-008 determinism)', async () => {
    async function runOnce(): Promise<string[]> {
      const fake = createFakeTransport({ autoRespond: true })
      const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 100 })
      const pool = makePool({ transport: fake.transport, scheduler, timers: createManualClock() })
      const ids = ['a', 'b', 'c', 'd', 'e', 'f']
      const ps = ids.map((id, i) =>
        pool.submit(createTask({ taskId: id, priority: i % 2 === 0 ? 'critical' : 'normal' }), {
          k: id,
        }),
      )
      const rs = await Promise.all(ps)
      pool.dispose()
      return rs.map((r) => `${r.status}:${r.taskId}`)
    }

    expect(await runOnce()).toEqual(await runOnce())
  })
})
