/**
 * M6-14 — Engine event model and dispatcher evidence (GAQ-08-06, `writing-block (57).md` §3–§6).
 *
 * The specification's rules are all counting rules, so this file never asserts on a log line:
 *  - §6.3 「单个回调异常不得影响其他回调」 is `delivered === 2` plus one `HANDLER_THREW` record;
 *  - §6.4 「不得无限递归重新触发相同事件」 is `blockedRounds > 0` with a bounded `published` total;
 *  - §5.4 「取消订阅不得破坏 Dispatcher」 is a still-working dispatcher after every handle was closed;
 *  - §5.5 is `droppedOutOfScope`, and §6.1 is `filtered` — i.e. work that was *not* paid for.
 *
 * No DOM class is referenced: `signal` and `clock` are duck-typed here exactly as a host supplies
 * them, which keeps `environment: 'node'` honest.
 */

import { describe, it, expect } from 'vitest'
import {
  ENGINE_EVENT_DOMAINS,
  EVENT_SCHEMA_VERSION,
  createEngineEventDispatcher,
  domainOf,
  severityOf,
} from './events'
import type { EngineEvent, EventFilter, HandlerFailureRecord } from './events'
import { createManualClock } from '../performance/perf-clock'

/* ── fakes ────────────────────────────────────────────────────────────────────────── */

/** The narrowest stand-in for `AbortSignal`, so no DOM global is needed. */
function fakeSignal() {
  const handlers: Array<() => void> = []
  let aborted = false
  return {
    signal: {
      get aborted() {
        return aborted
      },
      addEventListener(_type: 'abort', listener: () => void) {
        handlers.push(listener)
      },
      removeEventListener(_type: 'abort', listener: () => void) {
        const index = handlers.indexOf(listener)
        if (index >= 0) handlers.splice(index, 1)
      },
    },
    abort() {
      aborted = true
      for (const handler of handlers.slice()) handler()
    },
    listeners: () => handlers.length,
  }
}

function dispatcherHarness(init: { maxRounds?: number; engineId?: string } = {}) {
  const manual = createManualClock(500)
  const failures: HandlerFailureRecord[] = []
  const dispatcher = createEngineEventDispatcher({
    engineId: init.engineId ?? 'engine-1',
    clock: manual.clock,
    source: 'runtime',
    ...(init.maxRounds === undefined ? {} : { maxRounds: init.maxRounds }),
    onError: (record) => void failures.push(record),
  })
  return { dispatcher, manual, failures }
}

/* ── §3 the event ─────────────────────────────────────────────────────────────────── */

describe('§3 event shape', () => {
  it('publishes exactly the nine public fields, plus metadata only when given', () => {
    const { dispatcher } = dispatcherHarness()
    const plain = dispatcher.publish({ type: 'scene.changed' })
    expect(Object.keys(plain).sort()).toEqual([
      'engineId',
      'id',
      'payload',
      'sequence',
      'source',
      'timestamp',
      'type',
      'version',
    ])

    const rich = dispatcher.publish({
      type: 'scene.changed',
      payload: { sceneId: 's-1' },
      metadata: { origin: 'plugin' },
    })
    expect(Object.keys(rich).sort()).toEqual([
      'engineId',
      'id',
      'metadata',
      'payload',
      'sequence',
      'source',
      'timestamp',
      'type',
      'version',
    ])
    expect(rich.metadata).toEqual({ origin: 'plugin' })
    expect(EVENT_SCHEMA_VERSION).toBe(1)
  })

  it('fills the four fields the adapter owns (§3.3/§3.4)', () => {
    const { dispatcher, manual } = dispatcherHarness({ engineId: 'engine-7' })
    const event = dispatcher.publish({ type: 'frame.started', payload: 1 })
    expect(event).toMatchObject({
      id: 'engine-7#1',
      engineId: 'engine-7',
      sequence: 1,
      version: 0,
      source: 'runtime',
      timestamp: 500,
    })
    manual.advance(250)
    expect(dispatcher.publish({ type: 'frame.started' }).timestamp).toBe(750)
  })

  it('freezes the envelope so a callback cannot rewrite the event (§3.4)', () => {
    const { dispatcher } = dispatcherHarness()
    const seen: Array<() => void> = []
    const event = dispatcher.publish({ type: 'engine.ready' })
    expect(Object.isFrozen(event)).toBe(true)
    seen.push(() => {
      // Strict-mode assignment to a frozen property throws rather than silently corrupting history.
      ;(event as { sequence: number }).sequence = 99
    })
    for (const attempt of seen) expect(attempt).toThrow(TypeError)
    expect(event.sequence).toBe(1)
  })

  it('keeps sequence monotonic per engine and never moves it backwards (§3.3)', () => {
    const { dispatcher, failures } = dispatcherHarness()
    const published = [1, 2, 3].map(() => dispatcher.publish({ type: 'scene.changed' }).sequence)
    expect(published).toEqual([1, 2, 3])
    // Re-publishing an older Core event may not rewind the counter, but still allocates a slot.
    expect(dispatcher.publish({ type: 'scene.changed', sequence: 2 }).sequence).toBe(4)
    expect(dispatcher.stats().sequence).toBe(4)
    expect(failures).toEqual([])
  })

  it('treats a caller-supplied sequence ahead of the counter (§3.3 replay)', () => {
    const { dispatcher } = dispatcherHarness()
    expect(dispatcher.publish({ type: 'scene.changed', sequence: 40 }).sequence).toBe(40)
    expect(dispatcher.publish({ type: 'scene.changed' }).sequence).toBe(41)
  })
})

/* ── §4/§6.2 the classification tables are data ───────────────────────────────────── */

describe('§4 domains and §6.2 severity', () => {
  it('knows the ten domains and rejects anything else', () => {
    expect(ENGINE_EVENT_DOMAINS).toHaveLength(10)
    expect(ENGINE_EVENT_DOMAINS).toEqual([
      'engine',
      'runtime',
      'scene',
      'renderer',
      'frame',
      'resource',
      'worker',
      'performance',
      'quality',
      'extension',
    ])
    expect(domainOf('renderer.lost')).toBe('renderer')
    expect(domainOf('extension.loaded')).toBe('extension')
    expect(domainOf('vendor.custom')).toBeNull()
    expect(domainOf('undotted')).toBeNull()
  })

  it('maps severity from the name and defaults to normal, never to low (§6.2)', () => {
    expect(severityOf('frame.failed')).toBe('critical')
    expect(severityOf('renderer.context.lost')).toBe('critical')
    expect(severityOf('engine.error.raised')).toBe('critical')
    expect(severityOf('transaction.completed')).toBe('high')
    expect(severityOf('renderer.selected')).toBe('normal')
    expect(severityOf('performance.metrics.updated')).toBe('low')
    expect(severityOf('frame.metrics')).toBe('best-effort')
    expect(severityOf('scene.changed')).toBe('normal')
  })
})

/* ── §5/§6.1 subscription and filtering ───────────────────────────────────────────── */

describe('§5 subscription', () => {
  it('delivers on an exact type, on a domain wildcard and on the star', () => {
    const { dispatcher } = dispatcherHarness()
    const exact: string[] = []
    const wildcard: string[] = []
    const everything: string[] = []
    dispatcher.subscribe('scene.changed', (event) => void exact.push(event.type))
    dispatcher.subscribe('renderer.*', (event) => void wildcard.push(event.type))
    dispatcher.subscribe('*', (event) => void everything.push(event.type))

    dispatcher.publish({ type: 'scene.changed' })
    dispatcher.publish({ type: 'renderer.lost' })
    expect(exact).toEqual(['scene.changed'])
    expect(wildcard).toEqual(['renderer.lost'])
    expect(everything).toEqual(['scene.changed', 'renderer.lost'])
  })

  it('returns the four-member subscription handle (§5.1)', () => {
    const { dispatcher } = dispatcherHarness()
    const sub = dispatcher.subscribe('engine.ready', () => undefined)
    expect(Object.keys(sub).sort()).toEqual(['active', 'eventType', 'id', 'unsubscribe'])
    expect(sub).toMatchObject({ active: true, eventType: 'engine.ready' })
    sub.unsubscribe()
    expect(sub.active).toBe(false)
  })

  it('retires a `once` subscription after its single delivery (§5.3)', () => {
    const { dispatcher } = dispatcherHarness()
    const seen: number[] = []
    dispatcher.subscribe('frame.started', (event) => void seen.push(event.sequence), { once: true })
    dispatcher.publish({ type: 'frame.started' })
    dispatcher.publish({ type: 'frame.started' })
    expect(seen).toEqual([1])
    expect(dispatcher.stats()).toMatchObject({
      onceRetired: 1,
      delivered: 1,
      activeSubscriptions: 0,
    })
  })

  it('orders a round by priority, then severity, then registration (§6.2)', () => {
    const { dispatcher } = dispatcherHarness()
    const order: string[] = []
    dispatcher.subscribe('frame.failed', () => void order.push('default-low'), { priority: -1 })
    dispatcher.subscribe('frame.failed', () => void order.push('high-priority'), { priority: 10 })
    dispatcher.subscribe('frame.failed', () => void order.push('plain'))
    dispatcher.subscribe('frame.metrics', () => void order.push('best-effort'), { priority: 10 })
    dispatcher.publish({ type: 'frame.failed' })
    expect(order).toEqual(['high-priority', 'plain', 'default-low'])
  })

  it('filters before the callback on all eight dimensions (§6.1)', () => {
    const { dispatcher } = dispatcherHarness()
    const hits: string[] = []
    const cases: Array<[string, EventFilter]> = [
      ['scene.a', { domain: 'scene' }],
      ['scene.a', { sceneId: 's-9' }],
      ['scene.a', { nodeId: 'n-1' }],
      ['scene.a', { engineId: 'nope' }],
      ['renderer.a', { rendererId: 'r-1' }],
      ['renderer.a', { rendererId: 'other' }],
      ['frame.metrics', { severity: 'best-effort' }],
      ['engine.a', { predicate: (event) => event.sequence === 1 }],
      ['engine.a', { eventType: 'engine.a', engineId: 'other-engine' }],
    ]
    for (const [name, filter] of cases) {
      dispatcher.subscribe(name, () => void hits.push(name), { filter })
    }
    dispatcher.publish({ type: 'scene.a', payload: { sceneId: 's-9', nodeId: 'n-1' } })
    dispatcher.publish({ type: 'renderer.a', payload: { rendererId: 'r-1' } })
    dispatcher.publish({ type: 'frame.metrics' })
    dispatcher.publish({ type: 'engine.a', engineId: 'other-engine' })

    // Five dimensions let an event through, three rejected it; the sixth (`eventType`) is the
    // registration key itself, and `nodeId`/`sceneId` are read out of the payload without a cast.
    expect(hits).toEqual([
      'scene.a',
      'scene.a',
      'scene.a',
      'renderer.a',
      'frame.metrics',
      'engine.a',
    ])
    expect(dispatcher.stats().filtered).toBe(3)
  })

  it('accepts a bare predicate as the filter shortcut (§5.3)', () => {
    const { dispatcher } = dispatcherHarness()
    const seen: number[] = []
    dispatcher.subscribe('*', (event) => void seen.push(event.sequence), {
      filter: (event) => event.sequence % 2 === 0,
    })
    for (let index = 0; index < 4; index += 1) dispatcher.publish({ type: 'frame.metrics' })
    expect(seen).toEqual([2, 4])
    // A `*` subscription is not a filter bypass: the two rejected rounds are counted, not delivered.
    expect(dispatcher.stats()).toMatchObject({ filtered: 2, delivered: 2 })
  })

  it('filters a domain wildcard the same way as an exact subscription (§5.2/§6.1)', () => {
    const { dispatcher } = dispatcherHarness()
    const seen: string[] = []
    dispatcher.subscribe('scene.*', (event) => void seen.push(event.type), {
      filter: { sceneId: 'keep' },
    })
    dispatcher.publish({ type: 'scene.changed', payload: { sceneId: 'keep' } })
    dispatcher.publish({ type: 'scene.changed', payload: { sceneId: 'drop' } })
    dispatcher.publish({ type: 'renderer.selected' })
    expect(seen).toEqual(['scene.changed'])
    expect(dispatcher.stats()).toMatchObject({ filtered: 1 })
  })

  it('is idempotent on unsubscribe and leaves the neighbours alone (§5.4)', () => {
    const { dispatcher } = dispatcherHarness()
    const kept: number[] = []
    const dropped: number[] = []
    const sub = dispatcher.subscribe('scene.changed', (event) => void dropped.push(event.sequence))
    dispatcher.subscribe('scene.changed', (event) => void kept.push(event.sequence))
    sub.unsubscribe()
    sub.unsubscribe()
    expect(dispatcher.stats().unsubscribes).toBe(1)

    dispatcher.publish({ type: 'scene.changed' })
    expect(dropped).toEqual([])
    expect(kept).toEqual([1])
    // The dispatcher survives the teardown: it is still publishable and still counts.
    expect(dispatcher.stats().disposed).toBe(false)
  })

  it('honours an abort signal, before and after subscribing (§5.3)', () => {
    const { dispatcher } = dispatcherHarness()
    const late = fakeSignal()
    const seen: number[] = []
    dispatcher.subscribe('scene.changed', (event) => void seen.push(event.sequence), {
      signal: late.signal,
    })
    dispatcher.publish({ type: 'scene.changed' })
    late.abort()
    dispatcher.publish({ type: 'scene.changed' })
    expect(seen).toEqual([1])

    const already = fakeSignal()
    already.abort()
    const sub = dispatcher.subscribe('scene.changed', () => void seen.push(99), {
      signal: already.signal,
    })
    expect(sub.active).toBe(false)
    dispatcher.publish({ type: 'scene.changed' })
    expect(seen).toEqual([1])
  })

  it('retires subscriptions from a stale generation without delivering (§5.5)', () => {
    const { dispatcher } = dispatcherHarness()
    const stale: number[] = []
    const fresh: number[] = []
    dispatcher.subscribe('frame.started', (event) => void stale.push(event.sequence), {
      scope: {
        ownerId: 'owner',
        bindingId: 'binding-1',
        resourceScope: 'scope-1',
        generation: 1,
        engineId: 'engine-1',
      },
    })
    dispatcher.subscribe('frame.started', (event) => void fresh.push(event.sequence), {
      scope: {
        ownerId: 'owner',
        bindingId: 'binding-2',
        resourceScope: 'scope-1',
        generation: 2,
        engineId: 'engine-1',
      },
    })
    dispatcher.setGeneration(2)
    dispatcher.setGeneration(1) // never moves backwards
    dispatcher.publish({ type: 'frame.started' })
    expect(stale).toEqual([])
    expect(fresh).toEqual([1])
    expect(dispatcher.stats().droppedOutOfScope).toBe(1)
  })
})

/* ── §6.3 / §6.4 failure containment ──────────────────────────────────────────────── */

describe('§6.3 callback isolation', () => {
  it('lets a throwing handler neither block its neighbours nor break the dispatcher', () => {
    const { dispatcher, failures } = dispatcherHarness()
    const survivors: string[] = []
    dispatcher.subscribe('scene.changed', () => {
      throw new Error('subscriber exploded')
    })
    dispatcher.subscribe('scene.changed', () => void survivors.push('second'))
    dispatcher.subscribe('scene.changed', () => void survivors.push('third'))

    expect(() => dispatcher.publish({ type: 'scene.changed' })).not.toThrow()
    expect(survivors).toEqual(['second', 'third'])
    expect(dispatcher.stats()).toMatchObject({ delivered: 2, handlerFailures: 1 })
    expect(failures[0]).toEqual({
      subscriptionId: 'engine-1#sub-1',
      eventType: 'scene.changed',
      sequence: 1,
      code: 'HANDLER_THREW',
      cause: 'subscriber exploded',
    })

    // Still usable afterwards, which is the "不得破坏 Dispatcher" half of the clause.
    dispatcher.publish({ type: 'scene.changed' })
    expect(survivors).toEqual(['second', 'third', 'second', 'third'])
  })

  it('records a bounded diagnostic tail instead of an unbounded log (§6.3)', () => {
    const { dispatcher, failures } = dispatcherHarness()
    dispatcher.subscribe('scene.changed', () => {
      throw new Error('always')
    })
    for (let index = 0; index < 40; index += 1) dispatcher.publish({ type: 'scene.changed' })
    expect(dispatcher.stats().handlerFailures).toBe(40)
    // The host callback sees everything; the dispatcher’s own tail is what stays bounded.
    expect(failures).toHaveLength(40)
    expect(dispatcher.failures()).toHaveLength(32)
    expect(dispatcher.failures()[0]?.sequence).toBe(9)
    expect(dispatcher.failures()[31]?.sequence).toBe(40)
  })
})

describe('§6.4 re-entry', () => {
  it('drains a handler’s publish as a later round rather than recursing', () => {
    const { dispatcher } = dispatcherHarness()
    const order: string[] = []
    dispatcher.subscribe('scene.changed', (event) => {
      order.push(`scene:${event.sequence}`)
      dispatcher.publish({ type: 'renderer.selected' })
    })
    dispatcher.subscribe(
      'renderer.selected',
      (event) => void order.push(`renderer:${event.sequence}`),
    )
    dispatcher.publish({ type: 'scene.changed' })
    expect(order).toEqual(['scene:1', 'renderer:2'])
    expect(dispatcher.stats()).toMatchObject({
      published: 2,
      reentrantEvents: 1,
      maxRoundObserved: 2,
    })
  })

  it('stops a self-propagating handler at the round limit and reports it (§6.4)', () => {
    const { dispatcher, failures } = dispatcherHarness({ maxRounds: 3 })
    let deliveries = 0
    dispatcher.subscribe<unknown>('frame.metrics', (event) => {
      deliveries += 1
      dispatcher.publish({ type: 'frame.metrics', payload: (event.payload as number) + 1 })
    })
    dispatcher.publish({ type: 'frame.metrics', payload: 0 })

    expect(deliveries).toBe(3)
    expect(dispatcher.stats()).toMatchObject({ published: 4, blockedRounds: 1 })
    expect(failures).toHaveLength(1)
    expect(failures[0]?.code).toBe('ROUND_LIMIT')
    // The dropped tail is not silently discarded — its payload is visible in the record.
    expect(failures[0]?.cause).toContain('round 4 exceeds maxRounds 3')
  })

  it('refuses to re-queue the identical event inside its own dispatch', () => {
    const { dispatcher, failures } = dispatcherHarness()
    const loops: string[] = []
    dispatcher.subscribe('scene.changed', () => {
      dispatcher.publish({ type: 'renderer.selected', id: 'dup' })
      dispatcher.publish({ type: 'renderer.selected', id: 'dup' })
    })
    dispatcher.subscribe('renderer.selected', (event) => void loops.push(event.id))
    dispatcher.publish({ type: 'scene.changed' })
    expect(loops).toEqual(['dup'])
    expect(dispatcher.stats()).toMatchObject({ reentrantEvents: 2 })
    expect(failures[0]?.code).toBe('RECURSION_BLOCKED')
  })
})

/* ── dispose ──────────────────────────────────────────────────────────────────────── */

describe('dispose', () => {
  it('stops delivery, keeps the counters and stays idempotent', () => {
    const { dispatcher } = dispatcherHarness()
    const seen: EngineEvent[] = []
    dispatcher.subscribe('scene.changed', (event) => void seen.push(event))
    dispatcher.publish({ type: 'scene.changed' })
    dispatcher.dispose()
    dispatcher.dispose()

    const before = dispatcher.stats()
    const late = dispatcher.publish({ type: 'scene.changed' })
    expect(late.sequence).toBe(2) // the ledger keeps moving; only delivery stops
    expect(seen).toHaveLength(1)
    expect(dispatcher.stats()).toMatchObject({
      disposed: true,
      activeSubscriptions: 0,
      blockedRounds: before.blockedRounds + 1,
      delivered: before.delivered,
    })
    // A subscription made after disposal is inert from the start.
    const late2 = dispatcher.subscribe('scene.changed', () => void seen.push(late))
    expect(late2.active).toBe(false)
    dispatcher.publish({ type: 'scene.changed' })
    expect(seen).toHaveLength(1)
  })
})
