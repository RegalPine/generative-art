/**
 * M6-12 — Size/DPR service evidence (GAQ-08-08, `writing-block (59).md` §3/§5/§6/§8/§10).
 *
 * Every claim below is a **counting claim** read out of `stats()`, because plan decision D6 forbids
 * wall-clock assertions: "one resize per burst" is proven by `notifications === 1`, "no leak" by
 * `outstanding === 0`, "validation is a gate" by `rejected === 1 && notifications === 0`.
 *
 * The environment is injected everywhere (`ResizeObserverCtor`, `windowLike`, `clock`, `timerHost`),
 * which is also what makes these tests legal under `environment: 'node'` — nothing here reaches for
 * a DOM global, and the same code path is what a browser host will run.
 */

import { describe, it, expect } from 'vitest'
import {
  DEFAULT_MAX_DPR,
  buildViewport,
  createDprProvider,
  createSizeObserver,
  readDpr,
  resolvePixelRatio,
  toLogicalSize,
  toPhysicalSize,
  validateSize,
  withDpr,
} from './size-observer'
import type {
  MediaQueryListLike,
  ResizeEntryLike,
  ResizeObserverConstructorLike,
  Size2D,
  SizedObservation,
  WindowLike,
} from './size-observer'
import type { CanvasLike, SizeObserverLike, TimerHandle, TimerHost } from './contract'
import { createManualClock } from '../performance/perf-clock'
import type { ManualClock } from '../performance/perf-clock'

/* ── fakes ────────────────────────────────────────────────────────────────────────── */

interface RoInstance extends SizeObserverLike {
  observes: number
  unobserves: number
  disconnects: number
  emit(size: Size2D): void
  emitBorderBox(size: Size2D): void
  emitNothing(): void
}

/** A constructible stand-in for `ResizeObserver`, kept as a function so `new` works in node. */
function fakeObserverCtor(): { ctor: ResizeObserverConstructorLike; instances: RoInstance[] } {
  const instances: RoInstance[] = []
  const create = function (
    callback: (entries: readonly ResizeEntryLike[]) => void,
  ): SizeObserverLike {
    const instance: RoInstance = {
      observes: 0,
      unobserves: 0,
      disconnects: 0,
      observe: () => void (instance.observes += 1),
      unobserve: () => void (instance.unobserves += 1),
      disconnect: () => void (instance.disconnects += 1),
      emit: (size) => callback([{ contentRect: { width: size.width, height: size.height } }]),
      emitBorderBox: (size) =>
        callback([{ borderBoxSize: [{ inlineSize: size.width, blockSize: size.height }] }]),
      emitNothing: () => callback([]),
    }
    instances.push(instance)
    return instance
  }
  return { ctor: create as unknown as ResizeObserverConstructorLike, instances }
}

/** A timer host driven by the same manual clock, so `advance()` is the only way time moves. */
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

function fakeCanvas(init: Size2D = { width: 300, height: 300 }): CanvasLike & {
  clientWidth: number
  clientHeight: number
  rectReads: number
  resize(size: Size2D): void
} {
  const canvas = {
    width: init.width,
    height: init.height,
    clientWidth: init.width,
    clientHeight: init.height,
    rectReads: 0,
    getBoundingClientRect() {
      canvas.rectReads += 1
      return { width: canvas.clientWidth, height: canvas.clientHeight }
    },
    resize(size: Size2D) {
      canvas.clientWidth = size.width
      canvas.clientHeight = size.height
    },
  }
  return canvas
}

interface FakeWindow {
  devicePixelRatio?: number
  innerWidth?: number
  innerHeight?: number
  resizeListeners: number
  resizeRemoved: number
  handlers: Array<() => void>
  addEventListener(type: 'resize', listener: () => void): void
  removeEventListener(type: 'resize', listener: () => void): void
  matchMedia?(query: string): MediaQueryListLike
  fireResize(): void
}

function fakeWindow(
  init: { devicePixelRatio?: number; matchMedia?: (q: string) => MediaQueryListLike } = {},
): FakeWindow {
  const win: FakeWindow = {
    devicePixelRatio: init.devicePixelRatio,
    innerWidth: 1280,
    innerHeight: 800,
    resizeListeners: 0,
    resizeRemoved: 0,
    handlers: [],
    addEventListener(_type, listener) {
      win.resizeListeners += 1
      win.handlers.push(listener)
    },
    removeEventListener(_type, listener) {
      win.resizeRemoved += 1
      const index = win.handlers.indexOf(listener)
      if (index >= 0) win.handlers.splice(index, 1)
    },
    fireResize() {
      for (const handler of win.handlers.slice()) handler()
    },
    ...(init.matchMedia === undefined ? {} : { matchMedia: init.matchMedia }),
  }
  return win
}

/** Media queries are recorded, so re-arming (the precise §6.6 detector) is observable. */
function fakeMediaQueries() {
  const queries: Array<{ query: string; handlers: Array<() => void>; removed: number }> = []
  const matchMedia = (query: string): MediaQueryListLike => {
    const entry = { query, handlers: [] as Array<() => void>, removed: 0 }
    queries.push(entry)
    return {
      matches: false,
      addEventListener(_type, listener) {
        entry.handlers.push(listener)
      },
      removeEventListener(_type, listener) {
        const index = entry.handlers.indexOf(listener)
        if (index >= 0) entry.handlers.splice(index, 1)
        entry.removed += 1
      },
    }
  }
  return {
    matchMedia,
    queries,
    /** Fire every handler of one armed query — what the browser does when the ratio crosses it. */
    emit(index: number): void {
      for (const handler of queries[index]?.handlers.slice() ?? []) handler()
    },
  }
}

function observerHarness(
  init: {
    size?: Size2D
    dpr?: number
    mergeWindowMs?: number
    maxPixels?: number
    fallback?: boolean
    withObserver?: boolean
    withTimers?: boolean
    windowLike?: WindowLike
    pollIntervalMs?: number
  } = {},
) {
  const manual = createManualClock(1_000)
  const timers = fakeTimers(manual)
  const ro = fakeObserverCtor()
  const canvas = fakeCanvas(init.size)
  const observations: SizedObservation[] = []
  const handle = createSizeObserver(canvas, {
    clock: manual.clock,
    hostId: 'host-1',
    ...(init.dpr === undefined ? {} : { dpr: init.dpr }),
    ...(init.mergeWindowMs === undefined ? {} : { mergeWindowMs: init.mergeWindowMs }),
    ...(init.maxPixels === undefined ? {} : { maxPixels: init.maxPixels }),
    ...(init.fallback === undefined ? {} : { fallback: init.fallback }),
    ...(init.windowLike === undefined ? {} : { windowLike: init.windowLike }),
    ...(init.pollIntervalMs === undefined ? {} : { pollIntervalMs: init.pollIntervalMs }),
    ...(init.withObserver === false ? {} : { ResizeObserverCtor: ro.ctor }),
    ...(init.withTimers === false ? {} : { timerHost: timers.host }),
    onSize: (size) => void observations.push(size),
  })
  return { handle, clock: manual, timers, ro, canvas, observations }
}

/* ── §3.6 validation gate ─────────────────────────────────────────────────────────── */

describe('validateSize / §3.6', () => {
  it('reports one issue per violated rule and none for a legal observation', () => {
    expect(validateSize({ width: 300, height: 200 }, { dpr: 2 })).toEqual([])
    expect(validateSize({ width: Number.NaN, height: 200 })).toEqual(['NON_FINITE'])
    expect(validateSize({ width: -1, height: 200 })).toEqual(['NEGATIVE'])
    expect(validateSize({ width: 300, height: 200 }, { dpr: 0 })).toEqual(['INVALID_RATIO'])
    // One issue per rule: Infinity violates finiteness (the ratio is positive), -2 violates sign.
    expect(validateSize({ width: 300, height: 200 }, { dpr: Number.POSITIVE_INFINITY })).toEqual([
      'NON_FINITE',
    ])
    expect(validateSize({ width: 300, height: 200 }, { dpr: -2 })).toEqual(['INVALID_RATIO'])
    expect(validateSize({ width: 300, height: 200 }, { dpr: 2, maxPixels: 100_000 })).toEqual([
      'BUDGET_EXCEEDED',
    ])
  })

  it('counts pixels at the physical scale, not the logical one', () => {
    // 100×100 logical at dpr 2 is 40 000 device pixels: over a 30 000 budget, under a 50 000 one.
    expect(validateSize({ width: 100, height: 100 }, { dpr: 2, maxPixels: 30_000 })).toContain(
      'BUDGET_EXCEEDED',
    )
    expect(validateSize({ width: 100, height: 100 }, { dpr: 2, maxPixels: 50_000 })).toEqual([])
  })
})

/* ── §7 logical ↔ physical ────────────────────────────────────────────────────────── */

describe('§7 size mapping', () => {
  it('rounds device pixels instead of truncating them (§7.2)', () => {
    expect(toPhysicalSize({ width: 101, height: 101 }, 1.5)).toEqual({ width: 152, height: 152 })
    expect(toPhysicalSize({ width: 300, height: 150 }, 2)).toEqual({ width: 600, height: 300 })
  })

  it('inverts within the rounding error, and defends against a zero ratio', () => {
    const logical = toLogicalSize(toPhysicalSize({ width: 101, height: 101 }, 1.5), 1.5)
    expect(Math.abs(logical.width - 101)).toBeLessThanOrEqual(1)
    expect(toLogicalSize({ width: 200, height: 100 }, 0)).toEqual({ width: 200, height: 100 })
  })

  it('builds one atomic viewport with the coordinate contract fixed (§3.4/§8.2)', () => {
    const viewport = buildViewport({ width: 320, height: 180 }, 2, 7)
    expect(viewport).toEqual({
      version: 7,
      logicalSize: { width: 320, height: 180 },
      physicalSize: { width: 640, height: 360 },
      pixelRatio: 2,
      origin: 'top-left',
      coordinateSpace: 'viewport',
    })
  })
})

/* ── §6 DPR ───────────────────────────────────────────────────────────────────────── */

describe('§6 DPR policy', () => {
  it('caps at Core’s default and degrades to 1 without display information (§6.4)', () => {
    expect(DEFAULT_MAX_DPR).toBe(2)
    expect(readDpr(undefined)).toBe(1)
    expect(readDpr({ devicePixelRatio: 3 })).toBe(2)
    expect(readDpr({ devicePixelRatio: 1.5 })).toBe(1.5)
    expect(readDpr({ devicePixelRatio: 0 })).toBe(1)
    expect(readDpr({ devicePixelRatio: Number.NaN })).toBe(1)
  })

  it('ignores an absurd cap rather than clamping everything to it', () => {
    expect(readDpr({ devicePixelRatio: 1.5 }, 0)).toBe(1.5)
    expect(readDpr({ devicePixelRatio: 4 }, Number.NaN)).toBe(2)
  })

  it('resolves all four policies against min/max (§6.2/§6.3/§6.4)', () => {
    const win: WindowLike = { devicePixelRatio: 3 }
    expect(resolvePixelRatio(win, { policy: 'device' })).toBe(2)
    expect(resolvePixelRatio(win, { policy: 'capped', maxValue: 1.25 })).toBe(1.25)
    // A fixed request is still capped: §6.4's ceiling outranks the caller's number.
    expect(resolvePixelRatio(win, { policy: 'fixed', fixedValue: 3, maxValue: 2 })).toBe(2)
    expect(resolvePixelRatio(win, { policy: 'fixed' })).toBe(1)
    expect(resolvePixelRatio(win, { policy: 'adaptive', maxValue: 1.5 })).toBe(1.5)
    expect(resolvePixelRatio(win, { policy: 'capped', maxValue: 4, minValue: 5 })).toBe(4)
  })

  it('re-arms the media query and counts only effective changes (§6.5/§6.6)', () => {
    const media = fakeMediaQueries()
    const win = fakeWindow({ devicePixelRatio: 2, matchMedia: media.matchMedia })
    const received: number[] = []
    const provider = createDprProvider(win)
    expect(provider.stats().source).toBe('matchMedia')
    expect(provider.get()).toBe(2)
    expect(media.queries[0]?.query).toBe('(resolution: 2dppx)')

    provider.subscribe((dpr) => void received.push(dpr))
    // A re-read of the same ratio is not a change, so no listener round is paid for — and the query
    // that is already armed still describes the effective value, so it is not re-subscribed either.
    media.emit(0)
    expect(received).toEqual([])
    expect(provider.stats().changes).toBe(0)
    expect(media.queries).toHaveLength(1)
    expect(media.queries[0]?.handlers).toHaveLength(1)

    win.devicePixelRatio = 1
    media.emit(0)
    expect(received).toEqual([1])
    expect(provider.get()).toBe(1)
    // §6.6: the armed query described the *old* ratio, so it must have been re-armed.
    expect(media.queries).toHaveLength(2)
    expect(media.queries[1]?.query).toBe('(resolution: 1dppx)')
    expect(media.queries[0]?.handlers).toHaveLength(0)
    expect(provider.stats().changes).toBe(1)
  })

  it('falls back to the window resize rung, then to manual (§6.5 capability ladder)', () => {
    const win = fakeWindow({ devicePixelRatio: 1 })
    const provider = createDprProvider(win)
    expect(provider.stats().source).toBe('resize')
    const seen: number[] = []
    provider.subscribe((dpr) => void seen.push(dpr))
    win.devicePixelRatio = 3
    win.fireResize()
    expect(seen).toEqual([2]) // still capped by maxValue
    expect(provider.stats().changes).toBe(1)
    // A crossing that the cap absorbs must not look like a change to the host.
    win.devicePixelRatio = 4
    win.fireResize()
    expect(seen).toEqual([2])
    expect(createDprProvider(undefined).stats().source).toBe('manual')
    provider.dispose()
    expect(win.handlers).toHaveLength(0)
    expect(win.resizeRemoved).toBe(1)
  })

  it('counts subscriptions and releases listeners once (§5.6 parity)', () => {
    const provider = createDprProvider(fakeWindow({ devicePixelRatio: 2 }))
    const off = provider.subscribe(() => undefined)
    expect(provider.stats()).toMatchObject({ listeners: 1, subscriptions: 1, unsubscriptions: 0 })
    off()
    off() // idempotent
    expect(provider.stats()).toMatchObject({ listeners: 0, unsubscriptions: 1 })
    provider.dispose()
    provider.dispose()
    expect(provider.stats().listeners).toBe(0)
  })
})

/* ── §5 the observer ──────────────────────────────────────────────────────────────── */

describe('createSizeObserver / §5 + §8 + §10', () => {
  it('takes the ResizeObserver rung and applies one normalised snapshot (§5.2/§5.5)', () => {
    const { handle, ro, observations, clock } = observerHarness({ dpr: 2 })
    expect(handle.mode).toBe('resize-observer')
    expect(handle.stats().outstanding).toBe(1)
    expect(ro.instances).toHaveLength(1)
    expect(ro.instances[0]?.observes).toBe(1)
    expect(handle.snapshot()).toBeNull()

    clock.advance(120)
    ro.instances[0]?.emit({ width: 400, height: 300 })

    const snapshot = handle.snapshot()
    expect(snapshot).not.toBeNull()
    expect(snapshot).toEqual({
      hostId: 'host-1',
      version: 1,
      contentSize: { width: 400, height: 300 },
      // §5.2: the content box is what was measured, and the module never invents a border box.
      borderBoxSize: { width: 400, height: 300 },
      contentRect: { x: 0, y: 0, width: 400, height: 300 },
      timestamp: 1_120,
      visible: true,
    })
    expect(observations).toEqual([
      {
        width: 400,
        height: 300,
        dpr: 2,
        version: 1,
        zeroSized: false,
        timestamp: 1_120,
      },
    ])
  })

  it('accepts a border-box-only entry and ignores unusable ones (§5.2)', () => {
    const { handle, ro } = observerHarness()
    ro.instances[0]?.emitBorderBox({ width: 250, height: 120 })
    expect(handle.stats().notifications).toBe(1)
    expect(handle.snapshot()?.contentSize).toEqual({ width: 250, height: 120 })

    ro.instances[0]?.emitNothing()
    ro.instances[0]?.emit({ width: Number.NaN, height: 100 })
    expect(handle.stats()).toMatchObject({ notifications: 1, rejected: 1 })
    expect(handle.stats().lastIssues).toEqual(['NON_FINITE'])
  })

  it('refuses an illegal observation before the renderer instead of propagating it (§3.6)', () => {
    const { handle, ro } = observerHarness({ maxPixels: 100_000 })
    ro.instances[0]?.emit({ width: 900, height: 900 })
    expect(handle.stats()).toMatchObject({ notifications: 0, rejected: 1, version: 0 })
    expect(handle.stats().lastIssues).toEqual(['BUDGET_EXCEEDED'])
    expect(handle.snapshot()).toBeNull()
  })

  it('treats an identical observation as a no-op: no version bump, no re-render (§8.4)', () => {
    const { handle, ro, observations } = observerHarness()
    ro.instances[0]?.emit({ width: 300, height: 300 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    expect(handle.stats()).toMatchObject({ noOp: 2, notifications: 1, version: 1 })
    expect(observations).toHaveLength(1)
  })

  it('applies a zero container once and marks it invisible, never disposed (§8.5)', () => {
    const { handle, ro, observations } = observerHarness()
    ro.instances[0]?.emit({ width: 0, height: 0 })
    expect(handle.stats()).toMatchObject({ notifications: 1, zeroApplied: 1, version: 1 })
    expect(handle.snapshot()?.visible).toBe(false)
    expect(observations[0]?.zeroSized).toBe(true)

    ro.instances[0]?.emit({ width: 0, height: 0 })
    expect(handle.stats().noOp).toBe(1)

    ro.instances[0]?.emit({ width: 240, height: 160 })
    expect(handle.snapshot()).toMatchObject({ visible: true, version: 2 })
  })

  it('collapses a burst inside the merge window into one final resize (§10.1/§10.2)', () => {
    const { handle, timers, ro } = observerHarness({ mergeWindowMs: 16 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    ro.instances[0]?.emit({ width: 320, height: 300 })
    ro.instances[0]?.emit({ width: 310, height: 300 })
    expect(handle.stats()).toMatchObject({ notifications: 0, merged: 2, pendingCount: 1 })
    expect(handle.pending()).toMatchObject({ width: 310, height: 300 })
    expect(timers.scheduled()).toBe(1)

    timers.advance(16)
    // One apply for three observations, carrying the final size and a fresh version.
    expect(handle.stats()).toMatchObject({ notifications: 1, version: 1, pendingCount: 0 })
    expect(handle.snapshot()?.contentSize).toEqual({ width: 310, height: 300 })
  })

  it('lets an explicit flush take the batch early and cancels its timer (§10.4)', () => {
    const { handle, timers, ro } = observerHarness({ mergeWindowMs: 16 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    expect(handle.flush()).toMatchObject({ width: 300, height: 300, version: 1 })
    expect(timers.scheduled()).toBe(0)
    expect(handle.flush()).toBeNull()
    timers.advance(16)
    expect(handle.stats().notifications).toBe(1)
  })

  it('re-applies the current size under a new version when the ratio moves (§6.6)', () => {
    const { handle, ro, observations } = observerHarness({ dpr: 1 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    expect(handle.setDpr(1)).toBe(false) // §6.6 step 1: an equal ratio costs nothing
    expect(handle.setDpr(Number.NaN)).toBe(false)
    expect(handle.setDpr(0)).toBe(false)
    expect(handle.stats()).toMatchObject({ dprUpdates: 0, notifications: 1 })

    expect(handle.setDpr(2)).toBe(true)
    expect(handle.stats()).toMatchObject({ dprUpdates: 1, notifications: 2, version: 2 })
    expect(observations[1]).toMatchObject({ width: 300, height: 300, dpr: 2, version: 2 })
  })

  it('keeps one observer per target and one disconnect on the ledger (§5.6)', () => {
    const { handle, ro, timers } = observerHarness({ mergeWindowMs: 16 })
    ro.instances[0]?.emit({ width: 300, height: 300 })
    handle.disconnect()
    handle.disconnect()
    const instance = ro.instances[0]
    expect(instance).toMatchObject({ observes: 1, unobserves: 1, disconnects: 1 })
    expect(handle.stats()).toMatchObject({ disconnects: 1, outstanding: 0, pendingCount: 0 })
    expect(timers.scheduled()).toBe(0)

    // A callback that still lands after teardown must not resurrect the pipeline.
    instance?.emit({ width: 800, height: 600 })
    expect(handle.stats().notifications).toBe(0)
    expect(handle.refreshSize()).toBeNull()
  })

  it('falls back to window resize only when asked, and removes the listener on disconnect (§5.3/§5.4)', () => {
    const win = fakeWindow({ devicePixelRatio: 1 })
    const { handle, canvas } = observerHarness({
      size: { width: 300, height: 300 },
      fallback: true,
      withObserver: false,
      windowLike: win,
    })
    expect(handle.mode).toBe('window-resize')
    expect(handle.stats().windowListeners).toBe(1)

    canvas.resize({ width: 640, height: 480 })
    win.fireResize()
    expect(handle.snapshot()?.contentSize).toEqual({ width: 640, height: 480 })

    handle.disconnect()
    expect(win.resizeRemoved).toBe(1)
    expect(handle.stats().windowListeners).toBe(0)
  })

  it('declines to invent a fallback: no ResizeObserver and no opt-in means manual (§5.4)', () => {
    const { handle, canvas, timers } = observerHarness({
      size: { width: 200, height: 100 },
      withObserver: false,
      withTimers: false,
    })
    expect(handle.mode).toBe('manual')
    expect(handle.stats()).toMatchObject({ notifications: 0, observes: 0, outstanding: 1 })
    expect(handle.refreshSize()).toMatchObject({ width: 200, height: 100, version: 1 })
    expect(handle.stats().notifications).toBe(1)
    expect(timers.scheduled()).toBe(0)
    expect(canvas.rectReads).toBe(1)
  })

  it('polls only when an interval is supplied, and stops polling on disconnect (§5.4 no unbounded poll)', () => {
    const { handle, canvas, timers } = observerHarness({ pollIntervalMs: 50, withObserver: false })
    expect(timers.scheduled()).toBe(1)
    canvas.resize({ width: 500, height: 400 })
    timers.advance(50)
    expect(handle.stats().notifications).toBe(1)
    expect(timers.scheduled()).toBe(1) // the next tick was armed

    handle.disconnect()
    expect(timers.scheduled()).toBe(0)
    canvas.resize({ width: 700, height: 500 })
    timers.advance(500)
    expect(handle.stats().notifications).toBe(1)
    expect(timers.fired()).toBe(1)
  })

  it('never schedules a poll by default (§5.4 forbids unbounded polling)', () => {
    const { timers } = observerHarness({ withObserver: false, withTimers: true })
    expect(timers.scheduled()).toBe(0)
  })
})

/* ── §6.6 the atomic re-scale helper ──────────────────────────────────────────────── */

describe('withDpr', () => {
  const base: SizedObservation = {
    width: 300,
    height: 200,
    dpr: 1,
    version: 4,
    zeroSized: false,
    timestamp: 10,
  }

  it('produces a new triple and leaves the source untouched', () => {
    const next = withDpr(base, 2)
    expect(next).toMatchObject({ dpr: 2, width: 300, height: 200, version: 4 })
    expect(base.dpr).toBe(1)
  })

  it('keeps the previous ratio instead of throwing on an unusable one (§3.6)', () => {
    expect(withDpr(base, 0).dpr).toBe(1)
    expect(withDpr(base, Number.NaN).dpr).toBe(1)
    expect(withDpr(base, Number.POSITIVE_INFINITY).dpr).toBe(1)
  })
})
