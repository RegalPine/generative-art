/**
 * M6-15 — Update/notification scheduling evidence (GAQ-08-10, `writing-block (60).md` §7, §9.1, §10).
 *
 * The scheduler's whole promise is "fewer host callbacks, same meaning", so every test here counts
 * callbacks rather than measuring time (plan decision D6). The four claims the plan names are pinned
 * individually:
 *  - a hundred semantic patches in one frame cost **one** `apply` with **one** event;
 *  - a full queue still delivers `engine.error`, and delivers it **before** the mergeable backlog;
 *  - a cancelled generation neither runs its queued work nor accepts new work;
 *  - the (300,300,dpr1) → (300,300,dpr2) → (301,300,dpr2) jitter collapses to **one** resize that
 *    keeps the final size, the highest ratio and the newest version.
 *
 * The timer host is injected, so "one flush per window" is a counter assertion, not a sleep.
 */

import { describe, it, expect } from 'vitest'
import {
  MERGEABLE,
  NON_DISCARDABLE,
  NON_MERGEABLE_RESIZE_REASONS,
  SAMPLEABLE,
  classOf,
  createUpdateScheduler,
  mergeSizeObservation,
} from './scheduling'
import type {
  CoalescingPolicy,
  NotificationBatch,
  ResizeCandidate,
  UpdateKind,
  UpdateScheduler,
  UpdateTask,
} from './scheduling'
import type { SizedObservation } from './size-observer'
import type { TimerHandle, TimerHost } from './contract'
import { createManualClock } from '../performance/perf-clock'
import type { ManualClock } from '../performance/perf-clock'

/* ── fakes ────────────────────────────────────────────────────────────────────────── */

/** Same hand-driven timer host as `size-observer.test.ts`, duplicated so no test imports a test. */
function fakeTimers(clock: ManualClock) {
  interface Pending {
    handle: TimerHandle
    due: number
    handler: () => void
  }
  const pending: Pending[] = []
  let seq = 0
  let fired = 0
  let cleared = 0
  const host: TimerHost = {
    setTimeout(handler, delay) {
      seq += 1
      const handle = seq as unknown as TimerHandle
      pending.push({ handle, due: clock.current() + Math.max(delay, 0), handler })
      return handle
    },
    clearTimeout(handle) {
      const index = pending.findIndex((item) => item.handle === handle)
      if (index < 0) return
      pending.splice(index, 1)
      cleared += 1
    },
  }
  function advance(ms: number): void {
    clock.advance(ms)
    for (;;) {
      const due = pending
        .filter((item) => item.due <= clock.current())
        .sort((left, right) => left.due - right.due)
      const next = due[0]
      if (next === undefined) return
      const index = pending.indexOf(next)
      if (index >= 0) pending.splice(index, 1)
      fired += 1
      next.handler()
    }
  }
  return {
    host,
    advance,
    scheduled: () => pending.length,
    fired: () => fired,
    cleared: () => cleared,
  }
}

function makeTask<T>(
  kind: UpdateKind,
  type: string,
  generation: number,
  payload?: T,
  mergeKey?: string,
): UpdateTask<T> {
  return { kind, type, generation, payload, mergeKey }
}

function schedulerHarness<T>(
  init: {
    coalescing?: CoalescingPolicy
    maxQueueLength?: number
    windowMs?: number
    withTimers?: boolean
    applyThrows?: boolean
  } = {},
) {
  const manual = createManualClock(200)
  const timers = fakeTimers(manual)
  const batches: Array<NotificationBatch<T>> = []
  const failures: Array<{ cause: unknown; batchId: string }> = []
  let applyCalls = 0
  const scheduler: UpdateScheduler<T> = createUpdateScheduler<T>({
    clock: manual.clock,
    coalescing: init.coalescing ?? 'none',
    maxQueueLength: init.maxQueueLength ?? 64,
    windowMs: init.windowMs ?? 0,
    ...(init.withTimers === false ? {} : { timerHost: timers.host }),
    apply: (batch) => {
      applyCalls += 1
      // `applyThrows` models one broken host callback, not a permanently broken host: only the first
      // batch explodes, so the test can prove the scheduler keeps running afterwards.
      if (init.applyThrows === true && applyCalls === 1) throw new Error('host apply exploded')
      batches.push(batch)
    },
    onError: (cause, batchId) => void failures.push({ cause, batchId }),
  })
  return { scheduler, manual, timers, batches, failures, applyCalls: () => applyCalls }
}

/** A size observation, so the merge tests read like the spec's examples. */
function observation(
  width: number,
  height: number,
  dpr: number,
  version: number,
  timestamp = version,
): SizedObservation {
  return { width, height, dpr, version, zeroSized: false, timestamp }
}

/* ── §7.2 semantic classes are data ───────────────────────────────────────────────── */

describe('§7.2 event classes', () => {
  it('carries the specification’s six non-discardable types verbatim', () => {
    expect(NON_DISCARDABLE).toEqual([
      'engine.error',
      'lifecycle.transition',
      'transaction.result',
      'resource.failure',
      'renderer.failure',
      'task.failure',
    ])
    expect(SAMPLEABLE).toEqual(['frame.diagnostics', 'performance.sample', 'debug.high-frequency'])
    expect(MERGEABLE).toContain('state.snapshot')
    // The three classes partition the vocabulary, so nothing is accidentally droppable.
    expect(NON_DISCARDABLE.some((type) => MERGEABLE.includes(type))).toBe(false)
    expect(NON_DISCARDABLE.some((type) => SAMPLEABLE.includes(type))).toBe(false)
  })

  it('classifies an unrecognised type as non-discardable', () => {
    expect(classOf('engine.error')).toBe('non-discardable')
    expect(classOf('resize.observation')).toBe('mergeable')
    expect(classOf('frame.diagnostics')).toBe('sampleable')
    expect(classOf('extension.brand-new')).toBe('non-discardable')
  })
})

/* ── coalescing ───────────────────────────────────────────────────────────────────── */

describe('coalescing', () => {
  it('turns a hundred semantic patches in one frame into one update (§7.1 latest-wins)', () => {
    const { scheduler, batches } = schedulerHarness<number>({ coalescing: 'latest-wins' })
    for (let index = 0; index < 100; index += 1) {
      scheduler.enqueue(makeTask('semantic', 'config.change', 1, index, 'semantic:density'))
    }
    scheduler.flush()

    // `batches.length === 1` is the update() call count; the single event is the newest payload.
    expect(batches).toHaveLength(1)
    expect(batches[0]?.events).toHaveLength(1)
    expect(batches[0]?.events[0]?.payload).toBe(99)
    expect(scheduler.stats()).toMatchObject({
      enqueued: 100,
      applied: 1,
      coalesced: 99,
      dropped: 0,
      lastBatchSize: 1,
      queueLength: 0,
    })
  })

  it('never applies latest-wins to a non-discardable event, even with the same merge key (§7.2)', () => {
    const { scheduler, batches } = schedulerHarness<string>({ coalescing: 'latest-wins' })
    for (const message of ['a', 'b', 'c']) {
      scheduler.enqueue(makeTask('error', 'engine.error', 1, message, 'error:once'))
    }
    scheduler.flush()
    expect(batches[0]?.events.map((event) => event.payload)).toEqual(['a', 'b', 'c'])
    expect(scheduler.stats()).toMatchObject({
      coalesced: 0,
      applied: 3,
      nonDiscardableDelivered: 3,
    })
  })

  it('keeps everything under the `none` policy, which is what an explicit-flush host asks for', () => {
    const { scheduler, batches } = schedulerHarness<number>({
      coalescing: 'none',
      maxQueueLength: 200,
    })
    for (let index = 0; index < 100; index += 1) {
      scheduler.enqueue(makeTask('semantic', 'config.change', 1, index, 'semantic:density'))
    }
    scheduler.flush()
    expect(batches[0]?.events).toHaveLength(100)
    expect(scheduler.stats()).toMatchObject({ coalesced: 0, applied: 100, maxQueueObserved: 100 })
  })

  it('runs the notification slot once per flush however large the burst (§7.1 batched)', () => {
    const { scheduler, timers } = schedulerHarness({ windowMs: 16 })
    let runs = 0
    for (let index = 0; index < 10; index += 1)
      scheduler.notify('state.snapshot', () => void (runs += 1))
    expect(runs).toBe(0)
    expect(scheduler.stats()).toMatchObject({ coalesced: 9, scheduleRequests: 1 })
    timers.advance(16)
    expect(runs).toBe(1)

    // A second key is a second slot, not another run of the first one.
    let other = 0
    scheduler.notify('resize.observation', () => void (other += 1))
    scheduler.flush()
    expect(runs).toBe(1)
    expect(other).toBe(1)
  })
})

/* ── §7.2 capacity outranked by criticality ───────────────────────────────────────── */

describe('queue capacity', () => {
  it('delivers engine.error on a full queue, ahead of the mergeable backlog (§7.2)', () => {
    const { scheduler, batches } = schedulerHarness({ maxQueueLength: 3 })
    scheduler.enqueue(makeTask('notification', 'frame.diagnostics', 1))
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    scheduler.enqueue(makeTask('notification', 'performance.sample', 1))
    const outcome = scheduler.enqueue(makeTask('error', 'engine.error', 1))

    expect(outcome).toEqual({ accepted: true, merged: false, dropped: 1, reason: null })
    scheduler.flush()
    expect(batches[0]?.events.map((event) => event.type)).toEqual([
      'engine.error',
      'config.change',
      'performance.sample',
    ])
    expect(scheduler.stats()).toMatchObject({ dropped: 1, nonDiscardableDelivered: 1 })
  })

  it('refuses a sample when only critical work is queued, instead of dropping the error', () => {
    const { scheduler } = schedulerHarness({ maxQueueLength: 2 })
    scheduler.enqueue(makeTask('error', 'engine.error', 1))
    scheduler.enqueue(makeTask('lifecycle', 'lifecycle.transition', 1))
    const outcome = scheduler.enqueue(makeTask('notification', 'frame.diagnostics', 1))
    expect(outcome).toEqual({ accepted: false, merged: false, dropped: 1, reason: 'capacity' })
    expect(scheduler.pending().map((item) => item.task.type)).toEqual([
      'engine.error',
      'lifecycle.transition',
    ])
  })

  it('lets capacity yield to the six, and counts that (§7.2 outranks a performance knob)', () => {
    const { scheduler, batches } = schedulerHarness({ maxQueueLength: 2 })
    for (const type of NON_DISCARDABLE) scheduler.enqueue(makeTask('error', type, 1))
    // Only the four that had to exceed the limit are counted; the first two fitted.
    expect(scheduler.stats()).toMatchObject({ hardOverflow: 4, dropped: 0, queueLength: 6 })
    scheduler.flush()
    // FIFO inside a class is preserved, so the ordering the host relies on survives the overflow.
    expect(batches[0]?.events.map((event) => event.type)).toEqual([...NON_DISCARDABLE])
  })

  it('orders classes critical-first and FIFO inside each class (§7.3 necessary order)', () => {
    const { scheduler, batches } = schedulerHarness()
    scheduler.enqueue(makeTask('notification', 'performance.sample', 1))
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    scheduler.enqueue(makeTask('error', 'engine.error', 1))
    scheduler.enqueue(makeTask('semantic', 'resize.observation', 1))
    scheduler.enqueue(makeTask('error', 'transaction.result', 1))
    scheduler.flush()
    expect(batches[0]?.events.map((event) => event.type)).toEqual([
      'engine.error',
      'transaction.result',
      'config.change',
      'resize.observation',
      'performance.sample',
    ])
  })
})

/* ── generations ──────────────────────────────────────────────────────────────────── */

describe('generations', () => {
  it('drops a cancelled generation’s queued work and refuses its late arrivals (§7.3)', () => {
    const { scheduler, batches } = schedulerHarness<number>()
    scheduler.enqueue(makeTask('semantic', 'config.change', 1, 10, 'stale'))
    scheduler.enqueue(makeTask('semantic', 'state.snapshot', 1, 11, 'snapshot'))
    scheduler.enqueue(makeTask('semantic', 'config.change', 2, 20, 'stale'))
    expect(scheduler.cancelGeneration(1)).toBe(2)
    expect(scheduler.stats()).toMatchObject({ cancelled: 2, pendingGenerations: [2] })

    expect(scheduler.enqueue(makeTask('semantic', 'config.change', 1, 12, 'stale'))).toEqual({
      accepted: false,
      merged: false,
      dropped: 0,
      reason: 'stale-generation',
    })
    scheduler.flush()
    expect(batches).toHaveLength(1)
    expect(batches[0]?.events.map((event) => event.payload)).toEqual([20])
    expect(batches[0]?.generation).toBe(2)
  })

  it('is idempotent and reports zero removals for an unknown generation', () => {
    const { scheduler } = schedulerHarness()
    scheduler.enqueue(makeTask('semantic', 'config.change', 3))
    expect(scheduler.cancelGeneration(3)).toBe(1)
    expect(scheduler.cancelGeneration(3)).toBe(0)
    expect(scheduler.flush()).toBeNull()
  })
})

/* ── §9.1 one flush per window ────────────────────────────────────────────────────── */

describe('flush scheduling', () => {
  it('collapses ten flush requests into one timer and one apply (§9.1 no second loop)', () => {
    const { scheduler, timers, batches } = schedulerHarness({ windowMs: 16 })
    // The enqueue already armed the flush; nine further asks must not arm a second timer.
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    for (let index = 0; index < 9; index += 1) expect(scheduler.requestFlush()).toBe(false)
    expect(scheduler.stats()).toMatchObject({
      flushScheduled: true,
      scheduleRequests: 1,
      redundantScheduleRequests: 9,
    })
    expect(timers.scheduled()).toBe(1)

    timers.advance(16)
    expect(batches).toHaveLength(1)
    expect(scheduler.stats()).toMatchObject({ flushScheduled: false, flushes: 1, applied: 1 })
    expect(timers.scheduled()).toBe(0)
  })

  it('asks for nothing when no timer host was injected — explicit flush still works', () => {
    const { scheduler, batches } = schedulerHarness({ withTimers: false, windowMs: 16 })
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    expect(scheduler.requestFlush()).toBe(false)
    expect(scheduler.flush()).not.toBeNull()
    expect(batches).toHaveLength(1)
  })

  it('defers a flush requested from inside an apply instead of nesting (§6.4 re-entry)', () => {
    const manual = createManualClock(0)
    const seen: number[] = []
    const scheduler = createUpdateScheduler<number>({
      clock: manual.clock,
      apply: () => {
        seen.push(1)
        // A host that re-enters (e.g. an event callback enqueueing and flushing) gets refused.
        expect(scheduler.flush()).toBeNull()
      },
    })
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    scheduler.flush()
    expect(seen).toEqual([1])
    expect(scheduler.stats()).toMatchObject({ reentrantFlushes: 1, flushes: 1 })
  })

  it('survives a throwing apply and reports the batch that failed', () => {
    const { scheduler, failures, batches } = schedulerHarness({ applyThrows: true })
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    // The batch is still handed back (the host must be able to see what it failed to apply), but it
    // never reached the recorded apply list.
    expect(scheduler.flush()?.batchId).toBe('batch-1')
    expect(batches).toHaveLength(0)
    expect(failures).toHaveLength(1)
    expect(failures[0]?.batchId).toBe('batch-1')
    expect(scheduler.stats()).toMatchObject({ applyFailures: 1, applied: 0 })

    // The scheduler is not stranded: the next batch runs normally.
    scheduler.enqueue(makeTask('semantic', 'config.change', 1, undefined, 'later'))
    const batch = scheduler.flush()
    expect(batch?.batchId).toBe('batch-2')
    expect(batches.map((item) => item.batchId)).toEqual(['batch-2'])
    expect(scheduler.stats()).toMatchObject({ applied: 1, flushes: 2, applyFailures: 1 })
  })
})

/* ── §7.3 / §7.4 batch and timestamps ─────────────────────────────────────────────── */

describe('batch identity and timestamps', () => {
  it('carries §7.3’s five fields and §7.4’s four timestamps', () => {
    const { scheduler, manual } = schedulerHarness<number>()
    manual.advance(10)
    const task = makeTask<number>('semantic', 'config.change', 4, 7, 'density')
    const stamped: UpdateTask<number> = { ...task, occurredAt: 5, receivedAt: 8 }
    manual.advance(5)
    scheduler.enqueue(stamped)

    const queued = scheduler.pending()
    expect(queued).toHaveLength(1)
    // enqueue-time and origin stamps are recorded separately, never overwritten.
    expect(queued[0]).toMatchObject({ enqueuedAt: 215, class: 'mergeable', batchId: 'task-1' })
    expect(queued[0]?.task).toMatchObject({ occurredAt: 5, receivedAt: 8 })
    expect(queued[0]?.appliedAt).toBeUndefined()

    manual.advance(20)
    const batch = scheduler.flush()
    expect(batch).toMatchObject({
      batchId: 'batch-1',
      generation: 4,
      createdAt: 235,
      coalescingPolicy: 'none',
    })
    expect(queued[0]?.appliedAt).toBe(235)
    expect(scheduler.stats()).toMatchObject({
      pendingGenerations: [],
      lastBatchSize: 1,
      maxQueueObserved: 1,
    })
  })

  it('names every pending generation exactly once, newest order aside', () => {
    const { scheduler } = schedulerHarness()
    scheduler.enqueue(makeTask('semantic', 'config.change', 2))
    scheduler.enqueue(makeTask('semantic', 'config.change', 2))
    scheduler.enqueue(makeTask('error', 'engine.error', 1))
    expect(scheduler.stats().pendingGenerations).toEqual([2, 1])
  })
})

/* ── dispose ──────────────────────────────────────────────────────────────────────── */

describe('dispose', () => {
  it('drains the queue, cancels the pending timer and refuses further work', () => {
    const { scheduler, timers } = schedulerHarness({ windowMs: 16 })
    scheduler.enqueue(makeTask('semantic', 'config.change', 1))
    scheduler.notify('state.snapshot', () => expect.unreachable('must not run after dispose'))
    expect(timers.scheduled()).toBe(1)

    scheduler.dispose()
    scheduler.dispose()
    expect(timers.scheduled()).toBe(0)
    expect(timers.cleared()).toBe(1)
    expect(scheduler.stats()).toMatchObject({
      disposed: true,
      queueLength: 0,
      flushScheduled: false,
    })
    expect(scheduler.enqueue(makeTask('semantic', 'config.change', 1)).reason).toBe('disposed')
    expect(scheduler.requestFlush()).toBe(false)
    expect(scheduler.flush()).toBeNull()
    scheduler.notify('state.snapshot', () => expect.unreachable('must not run after dispose'))
    // enqueue, requestFlush, flush and notify all refuse, and every refusal is counted.
    expect(scheduler.stats().refused).toBe(4)
  })
})

/* ── §10 size merge ───────────────────────────────────────────────────────────────── */

describe('mergeSizeObservation', () => {
  it('lists the four operations that must not be folded together (§10.3)', () => {
    expect([...NON_MERGEABLE_RESIZE_REASONS].sort()).toEqual(
      [
        'device-lost-recovery',
        'explicit-export-size',
        'renderer-switch',
        'surface-ownership-transfer',
      ].sort(),
    )
  })

  it('collapses the size + DPR jitter into one resize carrying the final triple (§10.1/§10.4)', () => {
    const frames: ResizeCandidate[] = [
      { size: observation(300, 300, 1, 1), reason: 'container-resize' },
      { size: observation(300, 300, 2, 2), reason: 'pixel-ratio-change' },
      { size: observation(301, 300, 2, 3), reason: 'container-resize' },
    ]
    let resizes = 0
    const applied: ResizeCandidate[] = []
    const manual = createManualClock(0)
    const scheduler = createUpdateScheduler<ResizeCandidate>({
      clock: manual.clock,
      coalescing: 'merge',
      apply: (batch) => {
        for (const event of batch.events) {
          resizes += 1
          if (event.payload !== undefined) applied.push(event.payload)
        }
      },
    })

    // The host folds each new observation into the candidate it already owes the engine, and keeps
    // handing that one slot to the scheduler: three frames in, one `resize()` out.
    let last: ResizeCandidate | null = null
    for (const frame of frames) {
      const merged: ResizeCandidate | null = mergeSizeObservation(last, frame)
      const folded: ResizeCandidate = merged ?? frame
      last = folded
      scheduler.enqueue(makeTask('resize', 'resize.observation', 1, folded, 'size'))
    }
    scheduler.flush()
    expect(resizes).toBe(1)
    expect(applied[0]?.size).toMatchObject({ width: 301, height: 300, dpr: 2, version: 3 })
    expect(scheduler.stats()).toMatchObject({
      coalesced: 2,
      applied: 1,
      lastBatchSize: 1,
      queueLength: 0,
    })
  })

  it('keeps the higher ratio rather than letting a late low-dpr frame shrink the buffer (§10.4)', () => {
    const last: ResizeCandidate = { size: observation(320, 240, 2, 5), reason: 'container-resize' }
    const incoming: ResizeCandidate = { size: observation(320, 240, 1, 6), reason: 'restore' }
    const merged = mergeSizeObservation(last, incoming)
    expect(merged?.size.dpr).toBe(2)
    expect(merged?.size.version).toBe(6)
    // The surviving triple no longer matches the incoming frame, so the host is told it owes a
    // pixel-ratio application rather than a plain container resize (§10.4).
    expect(merged?.reason).toBe('pixel-ratio-change')
  })

  it('honours the three merge policies', () => {
    const first: ResizeCandidate = { size: observation(200, 200, 1, 1), reason: 'container-resize' }
    const second: ResizeCandidate = { size: observation(400, 100, 1, 2), reason: 'manual' }
    expect(mergeSizeObservation(first, second, 'final-size')?.size.width).toBe(400)
    expect(mergeSizeObservation(first, second, 'first')?.size.width).toBe(200)
    // Equal areas keep the earlier candidate, so `max-area` is deterministic.
    expect(mergeSizeObservation(first, second, 'max-area')?.size.width).toBe(200)
    expect(
      mergeSizeObservation(
        first,
        { size: observation(500, 200, 1, 3), reason: 'manual' },
        'max-area',
      )?.size.width,
    ).toBe(500)
  })

  it('refuses to fold an operation with its own transaction boundary (§10.3)', () => {
    const plain: ResizeCandidate = { size: observation(300, 300, 2, 1), reason: 'container-resize' }
    for (const reason of NON_MERGEABLE_RESIZE_REASONS) {
      const special: ResizeCandidate = { size: observation(300, 300, 2, 2), reason }
      expect(mergeSizeObservation(plain, special)).toBeNull()
      expect(mergeSizeObservation(special, plain)).toBeNull()
    }
    // With nothing merged yet, the first candidate is simply the result.
    expect(mergeSizeObservation(null, plain)).toBe(plain)
  })
})
