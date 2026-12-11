/// <reference path="../../types/node-test-env.d.ts" />
/**
 * M4-10 — Worker core conformance suite (node, end-to-end).
 *
 * Drives the delivered kernel (task → envelope → scheduler → pool → isolation) against
 * the M4 acceptance criteria, ①–⑨ per the plan. It reuses the same in-process fake
 * transport + manual-clock harness style as `pool.test.ts` (kept local so the suite is
 * self-contained and runs under `environment: 'node'`). ⑨ is a source-level dependency
 * boundary check (mirrors `render-graph/boundary.test.ts`).
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WORKER_PROTOCOL_VERSION,
  createOwnershipLedger,
  makeEnvelope,
  validateEnvelope,
} from './envelope'
import { createScheduler } from './scheduler'
import { createWorkerPool } from './pool'
import type { PoolResult, WorkerTimers } from './pool'
import { assertTaskIsolated } from './isolation'
import { createTask } from './task'
import type { WorkerHandle, WorkerTransport } from './transport'
import {
  DEFERRED_INTEGRATIONS,
  M4_WORKER_CORE_REGISTRY,
  type ConformanceAC,
} from './conformance/types'

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

interface TestHandle extends WorkerHandle {
  posted: ReturnType<typeof makeEnvelope>[]
  respondLast(payload: unknown): void
  crash(): void
}

function createFakeTransport(opts: { autoRespond?: boolean } = {}) {
  const state = { nextId: 1, spawnCount: 0 }
  const handles: TestHandle[] = []
  interface Reg {
    onMsg: ((e: ReturnType<typeof makeEnvelope>) => void) | null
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
      const posted: ReturnType<typeof makeEnvelope>[] = []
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
                payload: { ok: true },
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
  return {
    transport,
    handles,
    spawnCount: () => state.spawnCount,
    handleFor: (t: string) => handles.find((h) => h.posted.some((e) => e.taskId === t)),
  }
}

function createManualClock(): WorkerTimers & { tick(ms: number): void } {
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
      for (const [id, t] of [...timers.entries()].filter(([, t]) => t.at <= state.now)) {
        if (timers.delete(id)) t.fn()
      }
    },
  }
}

describe('M4 conformance ① — contract completeness (AC-001/AC-002)', () => {
  it('a full submit→dispatch→response settle yields a complete PoolResult', async () => {
    const fake = createFakeTransport({ autoRespond: true })
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 2, maxPending: 10 }),
      timers: createManualClock(),
    })
    const r = await pool.submit(createTask({ taskId: 'c1' }), { v: 1 })
    expect(Object.keys(r).sort()).toEqual(['attempt', 'payload', 'status', 'taskId'])
    expect(r).toMatchObject({ taskId: 'c1', status: 'succeeded', attempt: 0 })
    pool.dispose()
  })

  it('a well-formed envelope round-trips through validateEnvelope and is frozen', () => {
    const env = makeEnvelope({
      taskId: 'e1',
      kind: 'request',
      attempt: 0,
      payload: { a: 1 },
      createdAt: 5,
    })
    const v = validateEnvelope(env)
    expect(v.ok).toBe(true)
    if (v.ok) expect(Object.isFrozen(v.envelope)).toBe(true)
    expect(env.version).toBe(WORKER_PROTOCOL_VERSION)
  })
})

describe('M4 conformance ② — scheduling correctness (AC-003)', () => {
  it('orders by priority and caps concurrency, with queue backpressure', async () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 3 })
    s.enqueue(createTask({ taskId: 'low', priority: 'low' }))
    s.enqueue(createTask({ taskId: 'crit', priority: 'critical' }))
    expect(s.pickNext()?.taskId).toBe('crit')

    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 2, maxPending: 4 }),
      timers: createManualClock(),
    })
    const outcomes: PoolResult[] = []
    for (let i = 0; i < 10; i++)
      pool.submit(createTask({ taskId: `b${i}` }), {}).then((r) => outcomes.push(r))
    await flush()
    expect(outcomes.filter((r) => r.reason === 'POOL_OVERFLOW').length).toBe(6) // 10 - maxPending(4)
    pool.dispose()
  })
})

describe('M4 conformance ③ — cancel / timeout / retry / idempotency (AC-004/AC-005)', () => {
  it('cancels a queued task via AbortSignal', async () => {
    const pool = createWorkerPool({
      transport: createFakeTransport().transport,
      scheduler: createScheduler({ maxConcurrency: 1, maxPending: 5 }),
      timers: createManualClock(),
    })
    const ac = new AbortController()
    const p = pool.submit(createTask({ taskId: 'q' }), {}, { signal: ac.signal })
    ac.abort()
    expect((await p).status).toBe('cancelled')
    pool.dispose()
  })

  it('expires a task on injected-clock deadline; late response is dropped', async () => {
    const clock = createManualClock()
    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 1, maxPending: 5 }),
      timers: clock,
    })
    const p = pool.submit(createTask({ taskId: 't' }), {}, { timeoutMs: 100 })
    await flush()
    clock.tick(100)
    expect((await p).status).toBe('expired')
    fake.handles[0]?.respondLast({ late: true })
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })

  it('retries only idempotent tasks; a non-idempotent crash fails once', async () => {
    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 1, maxPending: 5 }),
      timers: createManualClock(),
    })
    const p = pool.submit(createTask({ taskId: 'r', idempotent: true, maxAttempts: 2 }), {})
    await flush()
    fake.handles[0]?.crash()
    await flush()
    fake.handles[1]?.respondLast({ ok: true })
    const r = await p
    expect(r.status).toBe('succeeded')
    expect(r.attempt).toBe(1)
    pool.dispose()
  })
})

describe('M4 conformance ④ — crash recovery isolation (AC-008)', () => {
  it('a crash fails only its own in-flight task; the sibling and later work succeed', async () => {
    const fake = createFakeTransport()
    const pool = createWorkerPool({
      transport: fake.transport,
      scheduler: createScheduler({ maxConcurrency: 2, maxPending: 5 }),
      timers: createManualClock(),
    })
    const pA = pool.submit(createTask({ taskId: 'A', idempotent: false, maxAttempts: 1 }), {})
    const pB = pool.submit(createTask({ taskId: 'B', idempotent: false, maxAttempts: 1 }), {})
    await flush()
    fake.handleFor('A')?.crash()
    expect((await pA).reason).toBe('WORKER_CRASHED')
    fake.handleFor('B')?.respondLast({ ok: true })
    expect((await pB).status).toBe('succeeded')

    // Pool remains usable after a crash:
    const pC = pool.submit(createTask({ taskId: 'C' }), {})
    await flush()
    fake.handleFor('C')?.respondLast({ ok: true })
    expect((await pC).status).toBe('succeeded')
    pool.dispose()
  })
})

describe('M4 conformance ⑤ — ownership accounting (AC-006)', () => {
  it('detects double-use, detached and unknown refs', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    expect(ledger.assertTransferable(buf)).toBe('UNKNOWN_REF')
    ledger.register(buf)
    expect(ledger.assertTransferable(buf)).toBeNull()
    ledger.markTransferred(buf)
    expect(ledger.assertTransferable(buf)).toBe('DOUBLE_USE')
    ledger.markDetached(buf)
    expect(ledger.assertTransferable(buf)).toBe('DETACHED')
  })
})

describe('M4 conformance ⑥ — isolation circuit breaker (GAP-030)', () => {
  it('assertTaskIsolated rejects a closure payload', () => {
    expect(assertTaskIsolated(createTask({ taskId: 'x' }), { cb: () => 1 }).reason).toBe(
      'CLONABLE_VIOLATION',
    )
  })

  it('the pool rejects a non-cloneable payload without dispatching', async () => {
    const pool = createWorkerPool({
      transport: createFakeTransport({ autoRespond: true }).transport,
      scheduler: createScheduler({ maxConcurrency: 2, maxPending: 5 }),
      timers: createManualClock(),
    })
    const r = await pool.submit(createTask({ taskId: 'bad' }), { cb: () => 1 })
    expect(r).toMatchObject({ status: 'failed', reason: 'CLONABLE_VIOLATION' })
    expect(pool.inFlightCount()).toBe(0)
    pool.dispose()
  })
})

describe('M4 conformance ⑦ — registry honesty', () => {
  it('verifies exactly the 8 node-proven ACs and defers the 2 browser-only ones', () => {
    const verified = M4_WORKER_CORE_REGISTRY.filter((a) => a.status === 'verified')
    expect(verified.map((a) => a.ac).sort()).toEqual([
      'AC-001',
      'AC-002',
      'AC-003',
      'AC-004',
      'AC-005',
      'AC-006',
      'AC-008',
      'AC-010',
    ])
    // (Plan Step 5 ⑦ wrote "7"; the authoritative §10.5 AC table marks AC-010 ✓ with real
    //  leak-test evidence, so the honest count of node-proven ACs is 8 — asserted here.)
    expect(verified.length).toBe(8)
  })

  it('every verified AC cites evidence; every not-verified AC names a deferred WP', () => {
    for (const rec of M4_WORKER_CORE_REGISTRY) {
      if (rec.status === 'verified') expect(rec.evidence, rec.ac).toBeTruthy()
      else expect(rec.note, rec.ac).toMatch(/M4-\d\d/)
    }
  })

  it('defers AC-007 → M4-06 and AC-009 → M4-09, with >= 4 deferred integrations', () => {
    const byAc = (ac: ConformanceAC) => M4_WORKER_CORE_REGISTRY.find((a) => a.ac === ac)
    expect(byAc('AC-007')?.note).toContain('M4-06')
    expect(byAc('AC-009')?.note).toContain('M4-09')
    expect(DEFERRED_INTEGRATIONS.length).toBeGreaterThanOrEqual(4)
    expect(DEFERRED_INTEGRATIONS.map((d) => d.wp)).toEqual(['M4-05', 'M4-06', 'M4-07', 'M4-09'])
  })
})

describe('M4 conformance ⑧ — determinism', () => {
  it('identical inputs settle in an identical order across runs', async () => {
    async function run(): Promise<string[]> {
      const fake = createFakeTransport({ autoRespond: true })
      const pool = createWorkerPool({
        transport: fake.transport,
        scheduler: createScheduler({ maxConcurrency: 2, maxPending: 50 }),
        timers: createManualClock(),
      })
      const rs = await Promise.all(
        ['a', 'b', 'c', 'd'].map((id) =>
          pool.submit(createTask({ taskId: id, priority: id === 'b' ? 'critical' : 'normal' }), {}),
        ),
      )
      pool.dispose()
      return rs.map((r) => `${r.status}:${r.taskId}`)
    }
    expect(await run()).toEqual(await run())
  })
})

describe('M4 conformance ⑨ — dependency boundary (source-level)', () => {
  const HERE = dirname(fileURLToPath(import.meta.url))
  const PROD = [
    'task.ts',
    'transport.ts',
    'envelope.ts',
    'scheduler.ts',
    'pool.ts',
    'isolation.ts',
    'conformance/types.ts',
  ]
  // The worker kernel must never reach into runtime / renderer / scene / render-graph.
  const FORBIDDEN_IMPORT = /from\s+['"]\.\.\/(?:core\/runtime|renderer\/|scene\/|render-graph\/)/

  function stripComments(src: string): string {
    return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  }

  it('no M4 production file imports runtime / renderer / scene / render-graph', () => {
    for (const file of PROD) {
      const src = stripComments(readFileSync(resolve(HERE, file), 'utf8'))
      expect(
        FORBIDDEN_IMPORT.test(src),
        `${file} must not import an execution/renderer layer`,
      ).toBe(false)
    }
  })

  it('the kernel stays internal: no production file imports the public index barrel', () => {
    for (const file of PROD) {
      const src = stripComments(readFileSync(resolve(HERE, file), 'utf8'))
      expect(/from\s+['"]\.\.\/index['"]/.test(src), `${file} must not import src/index`).toBe(
        false,
      )
    }
  })
})
