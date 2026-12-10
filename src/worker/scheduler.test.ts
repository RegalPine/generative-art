/**
 * M4-03 — Scheduler tests (node). AC-003 evidence for ordering + backpressure.
 *
 * Pure-logic: no handles, no timers, no DOM. Records are built with `createTask`
 * (so `seq` is monotonic across the file) and enqueued as-is — the scheduler does
 * not inspect lifecycle state, only `(priority, seq)`.
 */

import { describe, expect, it } from 'vitest'
import { createScheduler } from './scheduler'
import { createTask } from './task'

describe('M4-03 bounded queue + backpressure', () => {
  it('refuses admission once maxPending is reached and leaves size unchanged', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 3 })
    expect(s.enqueue(createTask({ taskId: 'a' }))).toBe(true)
    expect(s.enqueue(createTask({ taskId: 'b' }))).toBe(true)
    expect(s.enqueue(createTask({ taskId: 'c' }))).toBe(true)
    expect(s.isFull()).toBe(true)
    expect(s.enqueue(createTask({ taskId: 'd' }))).toBe(false)
    expect(s.size()).toBe(3)
  })

  it('reports isFull at the boundary and never grows past the bound', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 1 })
    expect(s.isFull()).toBe(false)
    s.enqueue(createTask({ taskId: 'x' }))
    expect(s.isFull()).toBe(true)
    expect(s.enqueue(createTask({ taskId: 'y' }))).toBe(false)
    expect(s.size()).toBe(1)
  })

  it('picking frees a slot so a later enqueue succeeds again', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 1 })
    s.enqueue(createTask({ taskId: 'only' }))
    expect(s.enqueue(createTask({ taskId: 'overflow' }))).toBe(false)
    const picked = s.pickNext()
    expect(picked?.taskId).toBe('only')
    expect(s.size()).toBe(0)
    expect(s.enqueue(createTask({ taskId: 'now-fits' }))).toBe(true)
  })
})

describe('M4-03 priority + FIFO ordering', () => {
  it('dequeues critical before normal before low regardless of arrival order', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 10 })
    s.enqueue(createTask({ taskId: 'low-1', priority: 'low' }))
    s.enqueue(createTask({ taskId: 'crit-1', priority: 'critical' }))
    s.enqueue(createTask({ taskId: 'norm-1', priority: 'normal' }))
    s.enqueue(createTask({ taskId: 'crit-2', priority: 'critical' }))
    const order: string[] = []
    let n: ReturnType<typeof s.pickNext>
    while ((n = s.pickNext())) order.push(n.taskId)
    expect(order).toEqual(['crit-1', 'crit-2', 'norm-1', 'low-1'])
  })

  it('same priority preserves FIFO by seq', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 10 })
    const ids = ['f1', 'f2', 'f3', 'f4']
    for (const id of ids) s.enqueue(createTask({ taskId: id, priority: 'normal' }))
    const order: string[] = []
    let n: ReturnType<typeof s.pickNext>
    while ((n = s.pickNext())) order.push(n.taskId)
    expect(order).toEqual(ids)
  })
})

describe('M4-03 remove / drain / maxConcurrency', () => {
  it('remove pulls a still-queued task by id and returns it', () => {
    const s = createScheduler({ maxConcurrency: 1, maxPending: 5 })
    s.enqueue(createTask({ taskId: 'keep' }))
    s.enqueue(createTask({ taskId: 'drop' }))
    const removed = s.remove('drop')
    expect(removed?.taskId).toBe('drop')
    expect(s.size()).toBe(1)
    expect(s.remove('missing')).toBeNull()
  })

  it('drain empties the queue and hands back every record', () => {
    const s = createScheduler({ maxConcurrency: 2, maxPending: 5 })
    s.enqueue(createTask({ taskId: 'a' }))
    s.enqueue(createTask({ taskId: 'b' }))
    const all = s.drain()
    expect(all.map((t) => t.taskId).sort()).toEqual(['a', 'b'])
    expect(s.size()).toBe(0)
    expect(s.pickNext()).toBeNull()
  })

  it('exposes the concurrency ceiling the pool must honor', () => {
    expect(createScheduler({ maxConcurrency: 4, maxPending: 8 }).maxConcurrency()).toBe(4)
  })

  it('clamps degenerate config to sane floors', () => {
    // maxConcurrency < 1 is meaningless; maxPending < 1 would admit nothing.
    const s = createScheduler({ maxConcurrency: 0, maxPending: -5 })
    expect(s.maxConcurrency()).toBeGreaterThanOrEqual(1)
    expect(s.enqueue(createTask({ taskId: 'z' }))).toBe(false) // maxPending floored to 0
  })
})
