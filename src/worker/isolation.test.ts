/**
 * M4-08 — Isolation boundary tests (node).
 *
 * AC-006/GAP-030 circuit breaker + error fence + honest environment probe. All pure
 * logic; no Worker/DOM is constructed. `reportWorkerEnvironment` is asserted against the
 * real node test host (`workerAvailable: false`).
 */

import { describe, expect, it } from 'vitest'
import { assertTaskIsolated, reportWorkerEnvironment, toSafeWorkerError } from './isolation'
import { WORKER_PROTOCOL_VERSION } from './envelope'
import { createTask } from './task'

const task = createTask({ taskId: 'iso' })

describe('M4-08 assertTaskIsolated — GAP-030 clone circuit breaker', () => {
  it('rejects a payload carrying a function', () => {
    expect(assertTaskIsolated(task, { cb: () => 1 })).toMatchObject({
      ok: false,
      reason: 'CLONABLE_VIOLATION',
    })
  })

  it('rejects a payload carrying a Symbol value', () => {
    expect(assertTaskIsolated(task, { s: Symbol('x') })).toMatchObject({
      reason: 'CLONABLE_VIOLATION',
    })
  })

  it('rejects a payload carrying an own Symbol key', () => {
    expect(assertTaskIsolated(task, { [Symbol('k')]: 1 })).toMatchObject({
      reason: 'CLONABLE_VIOLATION',
    })
  })

  it('rejects a WeakMap member', () => {
    expect(assertTaskIsolated(task, { w: new WeakMap() })).toMatchObject({
      reason: 'CLONABLE_VIOLATION',
    })
  })

  it('accepts plain data and clone-safe builtins', () => {
    expect(
      assertTaskIsolated(task, {
        n: 1,
        s: 'a',
        arr: [1, 2],
        buf: new ArrayBuffer(8),
        d: new Date(0),
      }),
    ).toEqual({
      ok: true,
    })
  })

  it('accepts a cyclic plain graph (clone supports cycles)', () => {
    const cyc: Record<string, unknown> = { a: 1 }
    cyc.self = cyc
    expect(assertTaskIsolated(task, cyc).ok).toBe(true)
  })
})

describe('M4-08 toSafeWorkerError — error fence, no host leak', () => {
  it('maps an AbortError to CANCELLED with a generic message', () => {
    const err = new Error('operation aborted')
    err.name = 'AbortError'
    const safe = toSafeWorkerError(err)
    expect(safe).toEqual({
      reason: 'CANCELLED',
      code: 'worker.cancelled',
      message: 'Worker task was cancelled',
    })
  })

  it('maps a timeout-shaped message to TIMEOUT', () => {
    expect(toSafeWorkerError(new Error('timeout of 100ms exceeded')).reason).toBe('TIMEOUT')
  })

  it('maps a DataCloneError string to CLONABLE_VIOLATION', () => {
    expect(toSafeWorkerError('could not be cloned').reason).toBe('CLONABLE_VIOLATION')
  })

  it('maps an ErrorEvent-like object (type:error) to WORKER_CRASHED by default', () => {
    const fakeEvent = { type: 'error', message: 'Script error at http://host/file.js:1:1' }
    const safe = toSafeWorkerError(fakeEvent)
    expect(safe).toEqual({
      reason: 'WORKER_CRASHED',
      code: 'worker.crashed',
      message: 'Worker terminated unexpectedly',
    })
    // the host URL from the original message must not leak into the safe shape
    expect(JSON.stringify(safe)).not.toContain('http://host')
  })

  it('handles null / undefined / plain string without throwing', () => {
    for (const raw of [null, undefined, 'boom', 42]) {
      expect(toSafeWorkerError(raw)).toEqual({
        reason: 'WORKER_CRASHED',
        code: 'worker.crashed',
        message: 'Worker terminated unexpectedly',
      })
    }
  })
})

describe('M4-08 reportWorkerEnvironment — honest probe', () => {
  it('reports a node host with no Worker and the honest protocol version', () => {
    const report = reportWorkerEnvironment()
    expect(report.kind).toBe('node')
    expect(report.workerAvailable).toBe(false)
    expect(report.protocolVersion).toBe(WORKER_PROTOCOL_VERSION)
  })
})
