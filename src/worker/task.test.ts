/**
 * M4-01 — Task model & lifecycle tests (node).
 *
 * AC-001 (Worker Task lifecycle) evidence at the pure-logic level: the full
 * state-transition matrix, monotonic `seq`, immutable `advanceTask`, and the
 * idempotent-only retry gate. Kept in a `.test.ts` so it runs under vitest's
 * `environment: 'node'` without touching any browser Worker global.
 */

import { describe, expect, it } from 'vitest'
import {
  PRIORITY_ORDER,
  advanceTask,
  assertTaskTransition,
  canTaskTransition,
  createTask,
  isDispatchableKind,
  isTerminalTaskState,
  retryTask,
} from './task'
import type { WorkerTaskRecord, WorkerTaskState } from './task'

const ALL_STATES: readonly WorkerTaskState[] = [
  'pending',
  'queued',
  'dispatched',
  'running',
  'succeeded',
  'failed',
  'cancelled',
  'expired',
]

function toFailed(taskId: string, opts: { idempotent?: boolean; maxAttempts?: number } = {}) {
  let t = createTask({
    taskId,
    idempotent: opts.idempotent,
    maxAttempts: opts.maxAttempts,
  })
  t = advanceTask(t, 'queued')
  t = advanceTask(t, 'dispatched')
  t = advanceTask(t, 'running')
  return advanceTask(t, 'failed')
}

describe('M4-01 task transition table — exhaustive matrix', () => {
  it('happy path pending → queued → dispatched → running → succeeded is legal', () => {
    expect(canTaskTransition('pending', 'queued')).toBe(true)
    expect(canTaskTransition('queued', 'dispatched')).toBe(true)
    expect(canTaskTransition('dispatched', 'running')).toBe(true)
    expect(canTaskTransition('running', 'succeeded')).toBe(true)
  })

  it('cancellation is legal from every pre-terminal active state', () => {
    for (const s of ['pending', 'queued', 'dispatched', 'running'] as WorkerTaskState[]) {
      expect(canTaskTransition(s, 'cancelled')).toBe(true)
    }
  })

  it('timeout (expired) only reachable from dispatched / running', () => {
    expect(canTaskTransition('pending', 'expired')).toBe(false)
    expect(canTaskTransition('queued', 'expired')).toBe(false)
    expect(canTaskTransition('dispatched', 'expired')).toBe(true)
    expect(canTaskTransition('running', 'expired')).toBe(true)
  })

  it('retry path: failed / expired may re-queue; succeeded / cancelled may not', () => {
    expect(canTaskTransition('failed', 'queued')).toBe(true)
    expect(canTaskTransition('expired', 'queued')).toBe(true)
    expect(canTaskTransition('succeeded', 'queued')).toBe(false)
    expect(canTaskTransition('cancelled', 'queued')).toBe(false)
  })

  it('terminal states admit no outgoing transition', () => {
    for (const from of ['succeeded', 'cancelled'] as WorkerTaskState[]) {
      for (const to of ALL_STATES) {
        expect(canTaskTransition(from, to)).toBe(false)
      }
    }
  })

  it('no accidental reachability (sweep of every (from,to) pair)', () => {
    // Snapshot the transition table so future edits are visible in review, not silently
    // accepted by a lax test. Every legal edge is enumerated exactly once here.
    const legal = new Set<string>()
    for (const from of ALL_STATES) {
      for (const to of ALL_STATES) {
        if (canTaskTransition(from, to)) legal.add(`${from}->${to}`)
      }
    }
    expect([...legal].sort()).toEqual(
      [
        'dispatched->cancelled',
        'dispatched->expired',
        'dispatched->failed',
        'dispatched->running',
        'expired->queued',
        'failed->queued',
        'pending->cancelled',
        'pending->queued',
        'queued->cancelled',
        'queued->dispatched',
        'running->cancelled',
        'running->expired',
        'running->failed',
        'running->succeeded',
      ].sort(),
    )
  })

  it('assertTaskTransition throws with a legible reason', () => {
    expect(() => assertTaskTransition('succeeded', 'queued')).toThrow(
      /Illegal task transition: succeeded -> queued/,
    )
    expect(() => assertTaskTransition('pending', 'succeeded')).toThrow(
      /Illegal task transition: pending -> succeeded/,
    )
  })
})

describe('M4-01 createTask — seq monotonicity, immutability, defaults', () => {
  it('assigns strictly increasing seq across calls', () => {
    const t1 = createTask({ taskId: 'a' })
    const t2 = createTask({ taskId: 'b' })
    const t3 = createTask({ taskId: 'c' })
    expect(t2.seq).toBeGreaterThan(t1.seq)
    expect(t3.seq).toBeGreaterThan(t2.seq)
  })

  it('applies documented defaults (compute / normal / idempotent / maxAttempts=1)', () => {
    const t = createTask({ taskId: 'default' })
    expect(t.kind).toBe('compute')
    expect(t.priority).toBe('normal')
    expect(t.idempotent).toBe(true)
    expect(t.maxAttempts).toBe(1)
    expect(t.attempt).toBe(0)
    expect(t.state).toBe('pending')
    expect(t.deadlineAt).toBeUndefined()
  })

  it('identityKey follows `${taskId}:${attempt}` (starts at 0)', () => {
    const t = createTask({ taskId: 'xyz' })
    expect(t.identityKey).toBe('xyz:0')
  })

  it('the returned record is Object.frozen', () => {
    const t = createTask({ taskId: 'frozen' })
    expect(Object.isFrozen(t)).toBe(true)
  })

  it('optional deadlineAt round-trips when provided', () => {
    const t = createTask({ taskId: 'dl', deadlineAt: 42 })
    expect(t.deadlineAt).toBe(42)
  })

  it('accepts explicit kind / priority / idempotent / maxAttempts overrides', () => {
    const t = createTask({
      taskId: 'cfg',
      kind: 'render',
      priority: 'critical',
      idempotent: false,
      maxAttempts: 3,
    })
    expect(t.kind).toBe('render')
    expect(t.priority).toBe('critical')
    expect(t.idempotent).toBe(false)
    expect(t.maxAttempts).toBe(3)
  })
})

describe('M4-01 advanceTask — new record every time, input never mutated', () => {
  it('returns a NEW frozen record and preserves the original', () => {
    const t = createTask({ taskId: 'adv' })
    const t2 = advanceTask(t, 'queued')
    expect(t2.state).toBe('queued')
    expect(t.state).toBe('pending')
    expect(t2).not.toBe(t)
    expect(Object.isFrozen(t2)).toBe(true)
  })

  it('preserves every other field (seq / identityKey / etc.) across transitions', () => {
    const t = createTask({ taskId: 'keep' })
    const t2 = advanceTask(t, 'queued')
    expect(t2.seq).toBe(t.seq)
    expect(t2.identityKey).toBe(t.identityKey)
    expect(t2.taskId).toBe(t.taskId)
    expect(t2.maxAttempts).toBe(t.maxAttempts)
  })

  it('throws on illegal transition', () => {
    const t = createTask({ taskId: 'bad' })
    expect(() => advanceTask(t, 'succeeded')).toThrow(
      /Illegal task transition: pending -> succeeded/,
    )
  })
})

describe('M4-01 retryTask — idempotent-only + attempt budget + identityKey recomputed', () => {
  it('rejects retry on non-idempotent tasks with a legible reason', () => {
    const failed = toFailed('n', { idempotent: false, maxAttempts: 5 })
    expect(() => retryTask(failed)).toThrow(/not idempotent/)
  })

  it('rejects retry when the attempt budget is exhausted', () => {
    const failed = toFailed('cap', { maxAttempts: 1 })
    expect(() => retryTask(failed)).toThrow(/Retry exhausted/)
  })

  it('advances attempt and recomputes identityKey on a legal retry', () => {
    const failed = toFailed('ok', { maxAttempts: 3 })
    const retried = retryTask(failed)
    expect(retried.state).toBe('queued')
    expect(retried.attempt).toBe(1)
    expect(retried.identityKey).toBe('ok:1')
    expect(retried.seq).toBe(failed.seq)
    expect(Object.isFrozen(retried)).toBe(true)
  })

  it('allows a second retry up to the budget', () => {
    const failed = toFailed('twice', { maxAttempts: 3 })
    const r1 = retryTask(failed)
    // Walk r1 back into failed to attempt retry #2.
    let cur: WorkerTaskRecord = advanceTask(r1, 'dispatched')
    cur = advanceTask(cur, 'running')
    cur = advanceTask(cur, 'failed')
    const r2 = retryTask(cur)
    expect(r2.attempt).toBe(2)
    expect(r2.identityKey).toBe('twice:2')
  })
})

describe('M4-01 helpers', () => {
  it('isDispatchableKind: compute=true, render=false (M4-06 deferred)', () => {
    expect(isDispatchableKind('compute')).toBe(true)
    expect(isDispatchableKind('render')).toBe(false)
  })

  it('isTerminalTaskState: only succeeded / cancelled have no outgoing edges', () => {
    expect(isTerminalTaskState('succeeded')).toBe(true)
    expect(isTerminalTaskState('cancelled')).toBe(true)
    expect(isTerminalTaskState('failed')).toBe(false) // retry-able
    expect(isTerminalTaskState('expired')).toBe(false) // timeout-retry-able
    expect(isTerminalTaskState('pending')).toBe(false)
    expect(isTerminalTaskState('queued')).toBe(false)
    expect(isTerminalTaskState('dispatched')).toBe(false)
    expect(isTerminalTaskState('running')).toBe(false)
  })

  it('PRIORITY_ORDER strictly ranks critical < normal < low', () => {
    expect(PRIORITY_ORDER.critical).toBeLessThan(PRIORITY_ORDER.normal)
    expect(PRIORITY_ORDER.normal).toBeLessThan(PRIORITY_ORDER.low)
  })
})
