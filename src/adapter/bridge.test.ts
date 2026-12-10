/**
 * M6-14 — State bridge evidence (GAQ-08-06 §7/§8, `writing-block (60).md` §7.1, §8.1/§8.2).
 *
 * The bridge is the only place this slice claims "a host re-render was avoided", so the claims are
 * read out of counters and out of reference identity:
 *  - §7.4 / §8.1 — two `latestSnapshot()` calls return the **same object** (`toBe`) even though the
 *    fake store allocates a fresh object on every read: that is a memo, not a pass-through;
 *  - §8.3 — N bridge subscribers cost **one** store subscription, and the store is only released by
 *    the last one to leave (or by `dispose()`, when the host asked for that policy);
 *  - §8.4 — a selector runs once per snapshot version, and `equals` is the second gate that keeps an
 *    unchanged projection from reaching the framework at all;
 *  - §7.1 — with a scheduler injected, five store changes become one listener round.
 */

import { describe, it, expect } from 'vitest'
import { createStateBridge } from './bridge'
import type { BridgeListenerFailure, EngineStateStore, VersionedSnapshot } from './bridge'
import { createUpdateScheduler } from './scheduling'
import { createManualClock } from '../performance/perf-clock'

/* ── fakes ────────────────────────────────────────────────────────────────────────── */

interface Snapshot extends VersionedSnapshot {
  readonly version: number
  readonly value: number
  readonly sceneId: string
}

/**
 * A store that *allocates on every read*, which is the realistic worst case (Core builds a snapshot
 * object per `getSnapshot()`), and the only way to prove the bridge memoises instead of forwarding.
 */
function fakeStore(initial: Snapshot) {
  let snapshot = initial
  const listeners = new Set<() => void>()
  const ledger = { reads: 0, allocations: 0, subscribes: 0, releases: 0, notifications: 0 }
  const store: EngineStateStore<Snapshot> & {
    set(next: Snapshot): void
    ledger(): typeof ledger
  } = {
    getSnapshot(): Snapshot {
      ledger.reads += 1
      ledger.allocations += 1
      return { ...snapshot }
    },
    subscribe(listener: () => void): () => void {
      ledger.subscribes += 1
      listeners.add(listener)
      let open = true
      return () => {
        if (!open) return
        open = false
        ledger.releases += 1
        listeners.delete(listener)
      }
    },
    set(next: Snapshot): void {
      snapshot = next
      ledger.notifications += 1
      for (const listener of Array.from(listeners)) listener()
    },
    ledger: () => ledger,
  }
  return store
}

function bridgeHarness(
  init: {
    releaseOnLastUnsubscribe?: boolean
    version?: number
    scheduler?: boolean
  } = {},
) {
  const manual = createManualClock(0)
  const failures: BridgeListenerFailure[] = []
  const store = fakeStore({ version: init.version ?? 1, value: 10, sceneId: 's-1' })
  const scheduler =
    init.scheduler === true
      ? createUpdateScheduler<unknown>({ clock: manual.clock, apply: () => undefined })
      : undefined
  const bridge = createStateBridge(store, scheduler, {
    clock: manual.clock,
    ...(init.releaseOnLastUnsubscribe === undefined
      ? {}
      : { releaseOnLastUnsubscribe: init.releaseOnLastUnsubscribe }),
    onError: (record) => void failures.push(record),
  })
  return { bridge, store, manual, failures, scheduler }
}

/* ── §7.4 / §8.1 stable snapshot ───────────────────────────────────────────────────── */

describe('§8.1 stable snapshot', () => {
  it('hands back the same reference while the version has not moved', () => {
    const { bridge, store } = bridgeHarness()
    const first = bridge.latestSnapshot()
    const second = bridge.latestSnapshot()
    const third = bridge.getSnapshot()

    // The store allocated three times; the bridge gave out one object twice.
    expect(store.ledger().allocations).toBe(3)
    expect(second).toBe(first)
    expect(third).toBe(first)
    expect(bridge.stats()).toMatchObject({ reads: 3, stableHits: 2, publishes: 1, version: 1 })
  })

  it('publishes a new reference exactly when the version moves', () => {
    const { bridge, store } = bridgeHarness()
    const before = bridge.latestSnapshot()
    store.set({ version: 2, value: 20, sceneId: 's-1' })
    const after = bridge.latestSnapshot()
    expect(after).not.toBe(before)
    expect(after).toMatchObject({ version: 2, value: 20 })
    expect(bridge.stats()).toMatchObject({ publishes: 2, stableHits: 0 })

    store.set({ version: 2, value: 30, sceneId: 's-1' })
    // Same version means the bridge may not claim a change it cannot see (§7.4).
    expect(bridge.latestSnapshot()).toBe(after)
    expect(bridge.stats()).toMatchObject({ publishes: 2, stableHits: 1 })
  })

  it('is read-only by contract: the bridge never writes to the store', () => {
    const { bridge, store } = bridgeHarness()
    const snapshot = bridge.latestSnapshot()
    store.set({ version: 5, value: 50, sceneId: 's-2' })
    expect(snapshot).toMatchObject({ version: 1, value: 10 })
  })
})

/* ── §8.2 / §8.3 subscription ─────────────────────────────────────────────────────── */

describe('§8.2 subscription', () => {
  it('gives a new subscriber the current snapshot instead of a guess', () => {
    const { bridge, store } = bridgeHarness()
    store.set({ version: 2, value: 20, sceneId: 's-1' })
    const seen: Snapshot[] = []
    bridge.subscribe((snapshot) => void seen.push(snapshot))
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ version: 2, value: 20 })
  })

  it('delivers on every store change, and stops when the handle is closed', () => {
    const { bridge, store, manual } = bridgeHarness()
    manual.advance(10)
    const versions: number[] = []
    const off = bridge.subscribe((snapshot) => void versions.push(snapshot.version))
    store.set({ version: 2, value: 20, sceneId: 's-1' })
    manual.advance(10)
    store.set({ version: 3, value: 30, sceneId: 's-1' })
    expect(versions).toEqual([1, 2, 3])

    off()
    off() // §8.2 idempotent cleanup
    store.set({ version: 4, value: 40, sceneId: 's-1' })
    expect(versions).toEqual([1, 2, 3])
    expect(bridge.stats()).toMatchObject({ listeners: 0, listenerRounds: 2 })
  })

  it('shares one store subscription across many bridge subscribers (§8.3)', () => {
    const { bridge, store } = bridgeHarness()
    const a: number[] = []
    const b: number[] = []
    const offA = bridge.subscribe((snapshot) => void a.push(snapshot.version))
    const offB = bridge.subscribe((snapshot) => void b.push(snapshot.version))
    expect(store.ledger().subscribes).toBe(1)
    expect(bridge.stats().attached).toBe(true)

    store.set({ version: 2, value: 20, sceneId: 's-1' })
    expect(a).toEqual([1, 2])
    expect(b).toEqual([1, 2])

    offA()
    expect(bridge.stats()).toMatchObject({ attached: true, listeners: 1 })
    expect(store.ledger().releases).toBe(0)
    offB()
    // The last one out closes the underlying bridge, and only once (§8.3).
    expect(store.ledger().releases).toBe(1)
    expect(bridge.stats().attached).toBe(false)
  })

  it('can be told to keep the store open until dispose (§8.3 policy)', () => {
    const { bridge, store } = bridgeHarness({ releaseOnLastUnsubscribe: false })
    const off = bridge.subscribe(() => undefined)
    off()
    expect(bridge.stats()).toMatchObject({ attached: true })
    expect(store.ledger().releases).toBe(0)
    expect(bridge.dispose()).toBe(true)
    expect(store.ledger().releases).toBe(1)
  })

  it('contains a throwing listener and names it in a record (§8.2)', () => {
    const { bridge, store, manual, failures } = bridgeHarness()
    manual.advance(40)
    const survivors: number[] = []
    bridge.subscribe(() => {
      throw new Error('render failed')
    })
    bridge.subscribe((snapshot) => void survivors.push(snapshot.value))
    store.set({ version: 2, value: 20, sceneId: 's-1' })

    expect(survivors).toEqual([10, 20])
    // The initial hand-off is isolated too, so the round count stays at the one store-driven round.
    expect(bridge.stats()).toMatchObject({ listenerFailures: 2, listenerRounds: 1 })
    expect(failures).toEqual([
      { listenerId: 'listener-1', cause: 'render failed', version: 1, at: 40 },
      { listenerId: 'listener-1', cause: 'render failed', version: 2, at: 40 },
    ])
    // The store is untouched by the failure, and the bridge keeps serving.
    expect(store.ledger().notifications).toBe(1)
  })

  it('stops delivering once the bridge is closed, and says so only on the first close', () => {
    const { bridge, store } = bridgeHarness()
    const seen: number[] = []
    bridge.subscribe((snapshot) => void seen.push(snapshot.version))
    expect(bridge.dispose()).toBe(true)
    expect(bridge.dispose()).toBe(false)
    expect(bridge.stats()).toMatchObject({ disposed: true, listeners: 0, attached: false })

    store.set({ version: 9, value: 90, sceneId: 's-1' })
    expect(seen).toEqual([1])
    // A late mount gets an inert handle rather than an exception.
    const late: number[] = []
    const off = bridge.subscribe((snapshot) => void late.push(snapshot.version))
    expect(late).toEqual([])
    expect(() => off()).not.toThrow()
  })
})

/* ── §8.4 selectors ───────────────────────────────────────────────────────────────── */

describe('§8.4 selectors', () => {
  it('evaluates a selector once per snapshot version', () => {
    const { bridge, store } = bridgeHarness()
    let runs = 0
    const sub = bridge.select({
      select: (snapshot) => {
        runs += 1
        return snapshot.value
      },
    })
    expect(sub.current()).toBe(10)
    expect(sub.current()).toBe(10)
    expect(sub.evaluations()).toBe(1)
    // The selector body itself ran once, not once per `current()` call.
    expect(runs).toBe(1)

    store.set({ version: 2, value: 20, sceneId: 's-1' })
    expect(sub.current()).toBe(20)
    expect(sub.evaluations()).toBe(2)
    expect(runs).toBe(2)
    // The other reads were served from the versioned cache (§8.2 cache scoping).
    expect(bridge.stats()).toMatchObject({ selectorEvaluations: 2, selectorCacheHits: 3 })
  })

  it('suppresses an unchanged projection through equals, and honours the default Object.is', () => {
    const { bridge, store } = bridgeHarness()
    const custom: number[] = []
    const plain: number[] = []
    const sub = bridge.select({
      // Deliberately allocates: only `equals` can keep this from looking like a change.
      select: (snapshot) => ({ value: snapshot.value }),
      equals: (previous, next) => previous.value === next.value,
    })
    sub.subscribe((value) => void custom.push(value.value))
    bridge
      .select({ select: (snapshot) => ({ value: snapshot.value }) })
      .subscribe((value) => void plain.push(value.value))

    store.set({ version: 2, value: 10, sceneId: 's-2' })
    store.set({ version: 3, value: 10, sceneId: 's-3' })
    // The projection never changed, so the framework subscriber hears about it exactly once.
    expect(custom).toEqual([10])
    expect(bridge.stats().suppressedByEquals).toBe(2)
    // Without `equals`, a fresh object is a change — which is why §8.4 asks for a pure selector.
    expect(plain).toEqual([10, 10, 10])
  })

  it('releases its own bridge subscription and is idempotent', () => {
    const { bridge, store } = bridgeHarness()
    const sub = bridge.select({ select: (snapshot) => snapshot.value })
    expect(bridge.stats().listeners).toBe(1)
    sub.dispose()
    sub.dispose()
    expect(bridge.stats()).toMatchObject({ listeners: 0, attached: false })
    expect(store.ledger().releases).toBe(1)
  })

  it('caches per selector instance, never across instances (§8.2 cache scoping)', () => {
    const { bridge } = bridgeHarness()
    const shared = { select: (snapshot: Snapshot) => snapshot.value }
    const first = bridge.select(shared)
    const second = bridge.select(shared)
    first.current()
    second.current()
    expect(first.evaluations()).toBe(1)
    expect(second.evaluations()).toBe(1)
  })
})

/* ── §7.1 notification policy ─────────────────────────────────────────────────────── */

describe('§7.1 notification policy', () => {
  it('is immediate without a scheduler: one round per store change', () => {
    const { bridge, store } = bridgeHarness()
    const seen: number[] = []
    bridge.subscribe((snapshot) => void seen.push(snapshot.version))
    for (let version = 2; version <= 6; version += 1) {
      store.set({ version, value: version * 10, sceneId: 's-1' })
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6])
    expect(bridge.stats()).toMatchObject({ storeNotifications: 5, listenerRounds: 5 })
  })

  it('is batched with a scheduler: five store changes, one listener round', () => {
    const { bridge, store, scheduler } = bridgeHarness({ scheduler: true })
    const seen: number[] = []
    bridge.subscribe((snapshot) => void seen.push(snapshot.version))
    for (let version = 2; version <= 6; version += 1) {
      store.set({ version, value: version * 10, sceneId: 's-1' })
    }
    // Only the initial hand-off has landed; the burst is still a pending notification slot.
    expect(seen).toEqual([1])
    expect(bridge.stats()).toMatchObject({ listenerRounds: 0, storeNotifications: 5 })
    expect(scheduler?.stats()).toMatchObject({ coalesced: 4 })

    scheduler?.flush()
    expect(seen).toEqual([1, 6])
    expect(bridge.stats()).toMatchObject({
      storeNotifications: 5,
      listenerRounds: 1,
      publishes: 2,
      reads: 2,
    })
  })
})
