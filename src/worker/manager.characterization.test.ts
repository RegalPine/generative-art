/**
 * M4 characterization — locks the EXISTING WorkerManager + protocol behaviour in node.
 *
 * These are the measuring stick for the future M4-05 rewiring (do not "fix" them to match
 * the new pool — they assert what `manager.ts` / `protocol.ts` do TODAY so any change is a
 * deliberate, reviewed decision).
 *
 * IMPORTANT evidence note: the M4 plan assumed `send()` resolves a `{ fallback: true }`
 * object in node. The real code (`manager.ts:89-91`) throws `'No workers available'` when
 * `workers.length === 0` — and in node `initialize()` early-returns at `manager.ts:53`
 * (`typeof Worker === 'undefined'`), so the pool is always empty and `mainThreadFallback`
 * (only reached when workers exist but all are busy) is UNREACHABLE here. This test locks
 * that true rejection, not the plan's guess.
 */

import { describe, expect, it } from 'vitest'
import { DEFAULT_WORKER_CONFIG, WorkerManager, createWorkerManager } from './manager'
import { createWorkerRequest, createWorkerResponse, getTransferables } from './protocol'

describe('M4 characterization — WorkerManager in a node (no-Worker) host', () => {
  it('initialize() is a no-op: no workers, unavailable', () => {
    const mgr = new WorkerManager()
    mgr.initialize()
    expect(mgr.isAvailable()).toBe(false)
    expect(mgr.workerCount).toBe(0)
  })

  it('a fresh manager (never initialized) also reports 0 workers', () => {
    const mgr = createWorkerManager({ maxWorkers: 4 })
    expect(mgr.workerCount).toBe(0)
    expect(mgr.isAvailable()).toBe(false)
  })

  it('send() REJECTS with "No workers available" — the fallback path is unreachable in node', async () => {
    const mgr = new WorkerManager()
    mgr.initialize()
    await expect(mgr.send('computeField', { positions: new Float32Array(4) })).rejects.toThrow(
      /No workers available/,
    )
  })

  it('dispose() is idempotent and never throws', () => {
    const mgr = new WorkerManager()
    mgr.initialize()
    expect(() => {
      mgr.dispose()
      mgr.dispose()
    }).not.toThrow()
    expect(mgr.workerCount).toBe(0)
  })

  it('DEFAULT_WORKER_CONFIG advertises maxWorkers = 2', () => {
    expect(DEFAULT_WORKER_CONFIG.maxWorkers).toBe(2)
  })
})

describe('M4 characterization — protocol shapes the perf.bench gate relies on', () => {
  it('createWorkerRequest returns { id, type, payload, timestamp } with NO version field', () => {
    const req = createWorkerRequest(7, 'computeField', { positions: new Float32Array(4) })
    expect(Object.keys(req).sort()).toEqual(['id', 'payload', 'timestamp', 'type'])
    expect(req.id).toBe(7)
    expect(req.type).toBe('computeField')
  })

  it('createWorkerResponse carries an error key (undefined when absent) and no version', () => {
    const res = createWorkerResponse(1, 'result', { ok: true })
    expect(Object.keys(res).sort()).toEqual(['error', 'id', 'payload', 'timestamp', 'type'])
    expect(res.error).toBeUndefined()
  })

  it('getTransferables accepts a version-less response literal and returns [] for plain payloads', () => {
    // Mirrors perf.bench.test.ts:396-416 — a bare { id, type, payload, timestamp } object
    // (no `version`) MUST remain assignable and callable, or the blocking bench goes red.
    const res = createWorkerResponse(2, 'result', { count: 3 })
    expect(getTransferables(res)).toEqual([])
  })

  it('getTransferables surfaces the ArrayBuffer backing a typed-array payload member', () => {
    const buffer = new ArrayBuffer(8)
    const res = createWorkerResponse(3, 'result', { vectors: new Float32Array(buffer) })
    const transferables = getTransferables(res)
    expect(transferables).toHaveLength(1)
    expect(transferables[0]).toBe(buffer)
  })
})
