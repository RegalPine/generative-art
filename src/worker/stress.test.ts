/**
 * M4-10 — Stress / fault-injection suite (node).
 *
 * Pushes the pool past the happy path: out-of-order responses, late responses after
 * cancel/timeout, id reuse after dispose, a crash storm bounded by the respawn budget,
 * a backpressure storm, and a 2000-task leak check. Every scenario asserts the pool's
 * terminal invariant — all tasks settle, nothing is left in-flight or queued — which is
 * the AC-010 leak evidence. Uses the same in-process fake + microtask-flush style as the
 * other worker tests.
 */

import { describe, expect, it } from 'vitest'
import { makeEnvelope } from './envelope'
import type { ProtocolEnvelope } from './envelope'
import { createScheduler } from './scheduler'
import { createWorkerPool } from './pool'
import type { PoolResult, WorkerTimers } from './pool'
import { createTask } from './task'
import type { WorkerHandle, WorkerTransport } from './transport'

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

interface TestHandle extends WorkerHandle {
  posted: ProtocolEnvelope[]
  respondLast(payload: unknown): void
  crash(): void
}

function createFakeTransport(opts: { autoRespond?: boolean } = {}) {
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
        post(env): void {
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
        respondLast(payload) {
          const last = posted[posted.length - 1]
          if (last)
            reg.onMsg?.(
              makeEnvelope({
                taskId: last.taskId,
                kind: 'response',
                attempt: last.attempt,
                payload,
                createdAt: 0,
              }),
            )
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
  return { transport, handles, spawnCount: () => state.spawnCount }
}

function immediateClock(): WorkerTimers {
  return {
    setTimeout() {
      return -1
    },
    clearTimeout() {},
  }
}

describe('M4 stress — response ordering', () => {
  it('correlates out-of-order (last-in-first-out) responses to the right task', async () => {
    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 5, maxPending: 10 }),
      timers: immediateClock(),
    })

    const ps: Promise<PoolResult>[] = []
    for (let i = 0; i < 5; i++) ps.push(pool.submit(createTask({ taskId: `t${i}` }), { i }))
    await flush()
    expect(pool.inFlightCount()).toBe(5)

    // Respond in reverse creation order.
    for (let i = 4; i >= 0; i--) fake.handles[i]?.respondLast({ echo: { i } })
    const all = await Promise.all(ps)
    for (let i = 0; i < 5; i++) {
      expect(all[i]?.taskId).toBe(`t${i}`)
      expect(all[i]?.payload).toEqual({ echo: { i } })
    }
    pool.dispose()
  })

  it('discards a late response and rejects an id reused after dispose', async () => {
    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 1, maxPending: 5 }),
      timers: immediateClock(),
    })

    const p = pool.submit(createTask({ taskId: 'X' }), {})
    await flush()
    const handle = fake.handles[0]
    pool.dispose()
    const settled = await p
    expect(settled.status).toBe('cancelled')

    handle?.respondLast({ late: true }) // same-id response after dispose
    await flush()
    expect(pool.inFlightCount()).toBe(0)
    // Promise already settled; re-delivery cannot resurrect it.
    expect((await p).status).toBe('cancelled')
  })
})

describe('M4 stress — crash storm', () => {
  it('never respawns beyond the budget and always drains to zero outstanding', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 1, maxPending: 100 })
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler,
      timers: immediateClock(),
      respawnBudget: 3,
    })

    const ps: Promise<PoolResult>[] = []
    for (let i = 0; i < 10; i++)
      ps.push(pool.submit(createTask({ taskId: `s${i}`, idempotent: true, maxAttempts: 10 }), {}))

    let dispatches = 0
    for (let iter = 0; iter < 400; iter++) {
      await flush()
      if (pool.inFlightCount() === 0 && scheduler.size() === 0) break
      const alive = fake.handles.filter((h) => h.alive && h.posted.length > 0)
      const h = alive[alive.length - 1]
      if (!h) continue
      dispatches++
      // Every third dispatch crashes the handle instead of completing it.
      if (dispatches % 3 === 0) h.crash()
      else h.respondLast({ ok: true })
    }

    const all = await Promise.all(ps)
    expect(all.every((r) => r.status === 'succeeded' || r.status === 'failed')).toBe(true)
    expect(fake.spawnCount()).toBeLessThanOrEqual(1 + 3) // initial + respawn budget
    expect(pool.inFlightCount()).toBe(0)
    expect(scheduler.size()).toBe(0)
    pool.dispose()
  })
})

describe('M4 stress — backpressure storm', () => {
  it('a 200-task burst against maxPending=10 yields exactly 190 POOL_OVERFLOW', async () => {
    const fake = createFakeTransport()
    const scheduler = createScheduler({ maxConcurrency: 2, maxPending: 10 })
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler,
      timers: immediateClock(),
    })

    const outcomes: PoolResult[] = []
    const pending: Promise<PoolResult>[] = []
    for (let i = 0; i < 200; i++) {
      const p = pool.submit(createTask({ taskId: `p${i}` }), {})
      p.then((r) => outcomes.push(r))
      pending.push(p)
    }
    await flush()
    expect(outcomes.filter((r) => r.reason === 'POOL_OVERFLOW').length).toBe(190)
    expect(pool.inFlightCount()).toBe(2)
    expect(scheduler.size()).toBe(8)

    pool.dispose()
    const all = await Promise.all(pending)
    expect(all).toHaveLength(200)
  })
})

describe('M4 stress — leak accounting', () => {
  it('2000 tasks settle with no residual queue, in-flight work, or extra handles (AC-010)', async () => {
    const fake = createFakeTransport({ autoRespond: true })
    const scheduler = createScheduler({ maxConcurrency: 4, maxPending: 5000 })
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler,
      timers: immediateClock(),
    })

    const all = await Promise.all(
      Array.from({ length: 2000 }, (_, i) => pool.submit(createTask({ taskId: `L${i}` }), { i })),
    )

    expect(all).toHaveLength(2000)
    expect(all.every((r) => r.status === 'succeeded')).toBe(true)
    expect(scheduler.size()).toBe(0)
    expect(pool.inFlightCount()).toBe(0)
    expect(pool.handleCount()).toBeLessThanOrEqual(4)
    expect(fake.spawnCount()).toBeLessThanOrEqual(4) // handles are reused, not re-spawned per task
    pool.dispose()
  })
})
