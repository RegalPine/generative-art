/**
 * M4-02 — Versioned envelope + ownership ledger tests (node).
 *
 * AC-002 (protocol version & validation) and AC-006 (Transferable ownership, logic
 * equivalent) at the pure-logic layer. Runs under `environment: 'node'` with no
 * Worker/DOM globals; ArrayBuffer references stand in for real transferables so the
 * ledger is exercised by object identity, not by a live clone boundary.
 */

import { describe, expect, it } from 'vitest'
import {
  WORKER_PROTOCOL_VERSION,
  createOwnershipLedger,
  makeEnvelope,
  validateEnvelope,
} from './envelope'
import type { ProtocolEnvelopeKind } from './envelope'

function validShape(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: WORKER_PROTOCOL_VERSION,
    taskId: 'task-1',
    kind: 'request',
    attempt: 0,
    payload: { points: new ArrayBuffer(16) },
    createdAt: 1000,
    ...overrides,
  }
}

describe('M4-02 protocol version constant', () => {
  it('advertises an honest v1 baseline (no fabricated versions)', () => {
    expect(WORKER_PROTOCOL_VERSION).toBe(1)
  })
})

describe('M4-02 validateEnvelope — structured diagnostics, never throws', () => {
  it('accepts a well-formed envelope and returns a frozen payload-carrying record', () => {
    const res = validateEnvelope(validShape())
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.envelope.taskId).toBe('task-1')
      expect(res.envelope.kind).toBe('request')
      expect(Object.isFrozen(res.envelope)).toBe(true)
    }
  })

  it('rejects an unsupported version with VERSION_UNSUPPORTED', () => {
    const res = validateEnvelope(validShape({ version: 99 }))
    expect(res).toMatchObject({ ok: false, reason: 'VERSION_UNSUPPORTED' })
  })

  it('rejects an unknown kind with UNKNOWN_KIND', () => {
    const res = validateEnvelope(validShape({ kind: 'bogus' }))
    expect(res).toMatchObject({ ok: false, reason: 'UNKNOWN_KIND' })
  })

  it('rejects non-object / array / null messages with MALFORMED', () => {
    for (const bad of [null, undefined, 42, 'str', [1, 2, 3]]) {
      expect(validateEnvelope(bad)).toMatchObject({ ok: false, reason: 'MALFORMED' })
    }
  })

  it('rejects a missing/mistyped required field with MALFORMED', () => {
    const missingVersion = validShape()
    delete missingVersion.version
    expect(validateEnvelope(missingVersion)).toMatchObject({ ok: false, reason: 'MALFORMED' })
    expect(validateEnvelope(validShape({ taskId: 5 }))).toMatchObject({
      ok: false,
      reason: 'MALFORMED',
    })
  })

  it('accepts every legal kind', () => {
    for (const kind of ['request', 'response', 'cancel', 'ack'] as ProtocolEnvelopeKind[]) {
      expect(validateEnvelope(validShape({ kind })).ok).toBe(true)
    }
  })
})

describe('M4-02 validateEnvelope — GAP-030 clonable circuit breaker', () => {
  it('rejects a payload carrying a function with CLONABLE_VIOLATION', () => {
    const res = validateEnvelope(validShape({ payload: { cb: () => 1 } }))
    expect(res).toMatchObject({ ok: false, reason: 'CLONABLE_VIOLATION' })
  })

  it('rejects a payload carrying a Symbol value with CLONABLE_VIOLATION', () => {
    const res = validateEnvelope(validShape({ payload: { s: Symbol('nope') } }))
    expect(res).toMatchObject({ ok: false, reason: 'CLONABLE_VIOLATION' })
  })

  it('rejects a payload carrying a WeakMap with CLONABLE_VIOLATION', () => {
    const res = validateEnvelope(validShape({ payload: { w: new WeakMap() } }))
    expect(res).toMatchObject({ ok: false, reason: 'CLONABLE_VIOLATION' })
  })

  it('rejects a payload carrying an own Symbol key (clone would drop it)', () => {
    const payload = { [Symbol('k')]: 1 }
    const res = validateEnvelope(validShape({ payload }))
    expect(res).toMatchObject({ ok: false, reason: 'CLONABLE_VIOLATION' })
  })

  it('accepts a moderately deep plain-object payload (no violation)', () => {
    const deep = { a: { b: { c: { d: { e: 1 } } } } }
    expect(validateEnvelope(validShape({ payload: deep })).ok).toBe(true)
  })

  it('accepts a self-referential payload (clone supports cycles)', () => {
    const cyc: Record<string, unknown> = { a: 1 }
    cyc.self = cyc
    expect(validateEnvelope(validShape({ payload: cyc })).ok).toBe(true)
  })

  it('treats a missing payload as acceptable (undefined is a valid unknown)', () => {
    const shape = validShape()
    delete shape.payload
    expect(validateEnvelope(shape).ok).toBe(true)
  })
})

describe('M4-02 makeEnvelope — frozen, injected clock, version default', () => {
  it('defaults the version to WORKER_PROTOCOL_VERSION when omitted', () => {
    const env = makeEnvelope({ taskId: 'a', kind: 'ack', attempt: 0, payload: null, createdAt: 7 })
    expect(env.version).toBe(WORKER_PROTOCOL_VERSION)
    expect(env.createdAt).toBe(7)
    expect(Object.isFrozen(env)).toBe(true)
  })

  it('honours an explicit version override', () => {
    const env = makeEnvelope({
      taskId: 'a',
      kind: 'request',
      attempt: 2,
      payload: 1,
      createdAt: 9,
      version: 1,
    })
    expect(env.attempt).toBe(2)
  })

  it('round-trips through validateEnvelope', () => {
    const env = makeEnvelope({
      taskId: 'rt',
      kind: 'response',
      attempt: 1,
      payload: { ok: true },
      createdAt: 12,
    })
    const res = validateEnvelope(env)
    expect(res.ok).toBe(true)
  })
})

describe('M4-02 OwnershipLedger — AC-006 double-use / detach accounting', () => {
  it('starts untracked; assertTransferable reports UNKNOWN_REF', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    expect(ledger.isTracked(buf)).toBe(false)
    expect(ledger.assertTransferable(buf)).toBe('UNKNOWN_REF')
  })

  it('registers as owned and permits a first transfer', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    expect(ledger.stateOf(buf)).toBe('owned')
    expect(ledger.assertTransferable(buf)).toBeNull()
  })

  it('flags a second transfer of a transferred ref as DOUBLE_USE', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    ledger.markTransferred(buf)
    expect(ledger.stateOf(buf)).toBe('transferred')
    expect(ledger.assertTransferable(buf)).toBe('DOUBLE_USE')
  })

  it('reports DETACHED after a detached buffer is used', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    ledger.markDetached(buf)
    expect(ledger.stateOf(buf)).toBe('detached')
    expect(ledger.assertTransferable(buf)).toBe('DETACHED')
  })

  it('allows owned → borrowed → transferred transitions', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    ledger.markBorrowed(buf)
    expect(ledger.stateOf(buf)).toBe('borrowed')
    ledger.markTransferred(buf)
    expect(ledger.stateOf(buf)).toBe('transferred')
  })

  it('transferred → detached is the only exit; detached is terminal', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    ledger.markTransferred(buf)
    ledger.markDetached(buf)
    expect(() => ledger.markBorrowed(buf)).toThrow(
      /Illegal ownership transition: detached -> borrowed/,
    )
    expect(() => ledger.markTransferred(buf)).toThrow(
      /Illegal ownership transition: detached -> transferred/,
    )
  })

  it('rejects an illegal transition (detached cannot go back to owned) by throwing', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf, 'detached')
    expect(() => ledger.markBorrowed(buf)).toThrow(/Illegal ownership transition/)
  })

  it('release() stops tracking; operations on an untracked ref throw', () => {
    const ledger = createOwnershipLedger()
    const buf = new ArrayBuffer(8)
    ledger.register(buf)
    expect(ledger.size()).toBe(1)
    ledger.release(buf)
    expect(ledger.isTracked(buf)).toBe(false)
    expect(ledger.size()).toBe(0)
    expect(() => ledger.markTransferred(buf)).toThrow(/untracked ref/)
  })

  it('reset() clears the whole ledger (dispose hygiene, AC-010)', () => {
    const ledger = createOwnershipLedger()
    ledger.register(new ArrayBuffer(4))
    ledger.register(new ArrayBuffer(4))
    expect(ledger.size()).toBe(2)
    ledger.reset()
    expect(ledger.size()).toBe(0)
  })
})
