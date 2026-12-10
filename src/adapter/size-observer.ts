/**
 * M6-12 — Size, DPR and host-container adaptation (GAQ-08-08, `writing-block (59).md` §2–§8, §10).
 *
 * §2.4 is the reason this file exists: 「不得由 React、Vue 和 Web Component 分别实现不同的 DPR
 * 计算规则」. So the three host bindings of this slice share the *one* size/DPR service defined
 * here, and those numbers are computed nowhere else.
 *
 * What the specification turns into code:
 *  - §3.6 validation is a gate, not a report: a non-finite, negative or over-budget observation is
 *    counted in `stats()` and **never** reaches the renderer (`非法输入不得传播至 Renderer`).
 *  - §5.2 prefers `ResizeObserver`, §5.3 says a window listener alone is *not* enough, §5.4 ranks
 *    the fallbacks (window resize → explicit `refreshSize()` → opt-in polling). The constructor is
 *    injected, so nothing here dereferences a DOM global and `environment: 'node'` stays honest.
 *  - §5.5 puts normalisation and validation *before* the coordinator; §8.4 forbids a no-op resize
 *    from re-allocating anything or bumping the version. Both are counters, so a test can read them.
 *  - §8.5 zero size is a legal container state: applied once, marked `zeroSized`/`visible: false`,
 *    and never interpreted as a dispose.
 *  - §10.1/§10.2 merge a burst inside one scheduling window while keeping the **final effective
 *    size and its version**; §10.3 refuses to merge operations with their own transaction boundary.
 *  - §6.2/§6.4/§6.6: DPR is a policy with a cap, re-read rather than sampled once, and a change
 *    only costs anything when the *effective* value actually moved.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PerfClock } from '../performance/perf-clock'
import type { CanvasLike, DprSource, SizeObserverLike, TimerHandle, TimerHost } from './contract'

/* ── §3 the unified size model ────────────────────────────────────────────────────── */

/** §3.1 verbatim. */
export interface Size2D {
  readonly width: number
  readonly height: number
}

/** §3.2 verbatim. */
export interface Rect2D extends Size2D {
  readonly x: number
  readonly y: number
}

/** §3.3 verbatim — `version` is what §10.1 requires a merged resize to preserve. */
export interface HostSizeSnapshot {
  readonly hostId: string
  readonly version: number
  readonly contentSize: Size2D
  readonly borderBoxSize: Size2D
  readonly contentRect: Rect2D
  readonly timestamp: number
  readonly visible: boolean
}

/** §3.4 verbatim. The two literal fields keep the coordinate contract non-negotiable. */
export interface ViewportDescriptor {
  readonly version: number
  readonly logicalSize: Size2D
  readonly physicalSize: Size2D
  readonly pixelRatio: number
  readonly origin: 'top-left'
  readonly coordinateSpace: 'viewport'
}

/** The triple §10.1 says must survive a merge: size, ratio and version together. */
export interface SizedObservation extends Size2D {
  readonly dpr: number
  readonly version: number
  /** §8.5 — legal, but not a drawable viewport. */
  readonly zeroSized: boolean
  readonly timestamp: number
}

/** §3.6 — one reason per rule the spec states. */
export type SizeIssue = 'NON_FINITE' | 'NEGATIVE' | 'INVALID_RATIO' | 'BUDGET_EXCEEDED'

/** Collect, never throw: the caller decides whether an observation is worth propagating. */
export function validateSize(
  size: Size2D,
  options: { readonly dpr?: number; readonly maxPixels?: number } = {},
): readonly SizeIssue[] {
  const issues: SizeIssue[] = []
  const values = [size.width, size.height]
  if (options.dpr !== undefined) values.push(options.dpr)
  if (values.some((value) => !Number.isFinite(value))) issues.push('NON_FINITE')
  if (size.width < 0 || size.height < 0) issues.push('NEGATIVE')
  // A ratio of 0 collapses every physical size, which is how a canvas ends up unpaintable.
  if (options.dpr !== undefined && !(options.dpr > 0)) issues.push('INVALID_RATIO')
  const ratio = options.dpr !== undefined && options.dpr > 0 ? options.dpr : 1
  if (
    options.maxPixels !== undefined &&
    Number.isFinite(size.width) &&
    Number.isFinite(size.height) &&
    size.width * size.height * ratio * ratio > options.maxPixels
  ) {
    issues.push('BUDGET_EXCEEDED')
  }
  return issues
}

/* ── §7 logical ↔ physical mapping ────────────────────────────────────────────────── */

/**
 * §7.1's default 1:1 logical↔CSS mapping plus the DPR step; §7.2 asks for integer device pixels, so
 * the edges are rounded rather than truncated (a cut 1.5 px border leaves a visible seam).
 */
export function toPhysicalSize(logical: Size2D, dpr: number): Size2D {
  return { width: Math.round(logical.width * dpr), height: Math.round(logical.height * dpr) }
}

/** Inverse of {@link toPhysicalSize}; rounding means the round trip need not be exact (§7.3). */
export function toLogicalSize(physical: Size2D, dpr: number): Size2D {
  const ratio = dpr > 0 ? dpr : 1
  return { width: physical.width / ratio, height: physical.height / ratio }
}

/** §8.2 — a viewport update is atomic: one object, one version, never a half-applied pair. */
export function buildViewport(logical: Size2D, dpr: number, version: number): ViewportDescriptor {
  return {
    version,
    logicalSize: { width: logical.width, height: logical.height },
    physicalSize: toPhysicalSize(logical, dpr),
    pixelRatio: dpr,
    origin: 'top-left',
    coordinateSpace: 'viewport',
  }
}

/* ── §6 DPR ───────────────────────────────────────────────────────────────────────── */

/** §6.2 verbatim. */
export type PixelRatioPolicy = 'device' | 'fixed' | 'capped' | 'adaptive'

/** §6.3 verbatim. */
export interface PixelRatioOptions {
  readonly policy?: PixelRatioPolicy
  readonly fixedValue?: number
  readonly maxValue?: number
  readonly minValue?: number
}

/** The narrowest media-query shape a host can supply; optional so a server can omit it. */
export interface MediaQueryListLike {
  readonly matches: boolean
  addEventListener?(type: 'change', listener: () => void): void
  removeEventListener?(type: 'change', listener: () => void): void
}

export interface WindowLike {
  readonly devicePixelRatio?: number
  readonly innerWidth?: number
  readonly innerHeight?: number
  addEventListener?(type: 'resize', listener: () => void): void
  removeEventListener?(type: 'resize', listener: () => void): void
  matchMedia?(query: string): MediaQueryListLike
}

/** Core's own default (`core/runtime.ts:186`), reused so the two paths cannot drift. */
export const DEFAULT_MAX_DPR = 2

/**
 * §6.4: read the ratio, validate it (§3.6 wants finite and positive) and cap it. A missing or
 * absurd `windowLike` yields `1` — the honest "no display information" answer, and the reason this
 * is safe to call on a server.
 */
export function readDpr(win: WindowLike | undefined, maxDpr: number = DEFAULT_MAX_DPR): number {
  const device = win?.devicePixelRatio
  const raw = typeof device === 'number' && Number.isFinite(device) && device > 0 ? device : 1
  const cap = Number.isFinite(maxDpr) && maxDpr > 0 ? maxDpr : DEFAULT_MAX_DPR
  return Math.min(raw, cap)
}

/** The full §6.2/§6.3 policy resolution. */
export function resolvePixelRatio(
  win: WindowLike | undefined,
  options: PixelRatioOptions = {},
): number {
  const min = options.minValue !== undefined && options.minValue > 0 ? options.minValue : 0.25
  const max =
    options.maxValue !== undefined && options.maxValue > 0 ? options.maxValue : DEFAULT_MAX_DPR
  const value =
    options.policy === 'fixed'
      ? options.fixedValue !== undefined && options.fixedValue > 0
        ? options.fixedValue
        : 1
      : // `adaptive` in M6 is a capped read: the quality loop that would lower it further lives in
        // Core (`runtime.ts:207`), which this slice is not permitted to touch.
        readDpr(win, max)
  return Math.min(Math.max(value, min), max)
}

/** {@link DprSource} plus the lifecycle and counters §6.1's `PixelRatioProvider` also requires. */
export interface DprProvider extends DprSource {
  /** §6.1: unlike an arbitrary host source, a provider is always observable. */
  subscribe(listener: (dpr: number) => void): () => void
  /** Re-read the ratio and notify only if the *effective* value changed (§6.6 step 1). */
  refresh(): number
  dispose(): void
  stats(): DprProviderStats
}

export interface DprProviderStats {
  readonly reads: number
  readonly changes: number
  readonly listeners: number
  readonly subscriptions: number
  readonly unsubscriptions: number
  readonly source: 'matchMedia' | 'resize' | 'manual'
}

/**
 * §6.5: DPR is not a constant — browser zoom and moving between displays change it, so reading it
 * once at init is wrong. `matchMedia('(resolution: Ndppx)')` is the precise detector and the window
 * `resize` event is the coarse one; both are optional capabilities of the injected window, and with
 * neither present the provider still answers `get()` (§2 environment neutrality).
 */
export function createDprProvider(
  win: WindowLike | undefined,
  options: PixelRatioOptions = {},
): DprProvider {
  const listeners = new Set<(dpr: number) => void>()
  let current = resolvePixelRatio(win, options)
  let reads = 1
  let changes = 0
  let subscriptions = 0
  let unsubscriptions = 0
  let disposed = false
  let media: MediaQueryListLike | null = null
  let resizeListener: (() => void) | null = null
  const mediaQuery = (ratio: number): string => `(resolution: ${ratio}dppx)`

  function onRatio(): void {
    reads += 1
    const next = resolvePixelRatio(win, options)
    // §6.6 begins with an effective-value comparison, so an equal re-read is not a change.
    if (next === current) return
    current = next
    changes += 1
    for (const listener of Array.from(listeners)) listener(next)
  }

  /** The armed query describes one exact ratio, so it must be re-armed after an effective change. */
  function onMediaChange(): void {
    const previous = current
    const stale = media
    onRatio()
    // §6.6 step 1, once more: a ratio crossing that the cap flattens changed nothing effective, and
    // re-subscribing to an identical query would be pure churn on the host's listener list.
    if (current === previous) return
    stale?.removeEventListener?.('change', onMediaChange)
    if (disposed || win?.matchMedia === undefined) return
    const next = win.matchMedia(mediaQuery(current))
    media = next
    next.addEventListener?.('change', onMediaChange)
  }

  const source: DprProviderStats['source'] =
    win?.matchMedia !== undefined
      ? 'matchMedia'
      : win?.addEventListener !== undefined
        ? 'resize'
        : 'manual'

  if (win?.matchMedia !== undefined) {
    media = win.matchMedia(mediaQuery(current))
    media.addEventListener?.('change', onMediaChange)
  } else if (win?.addEventListener !== undefined) {
    resizeListener = onRatio
    win.addEventListener('resize', resizeListener)
  }

  return {
    get(): number {
      reads += 1
      return current
    },
    subscribe(listener: (dpr: number) => void): () => void {
      subscriptions += 1
      listeners.add(listener)
      let open = true
      return () => {
        if (!open) return
        open = false
        unsubscriptions += 1
        listeners.delete(listener)
      }
    },
    refresh(): number {
      onRatio()
      return current
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      // §5.6 parity with the size side: dispose is idempotent and leaves no listener behind.
      media?.removeEventListener?.('change', onMediaChange)
      if (resizeListener !== null) win?.removeEventListener?.('resize', resizeListener)
      media = null
      resizeListener = null
      listeners.clear()
    },
    stats(): DprProviderStats {
      return {
        reads,
        changes,
        listeners: listeners.size,
        subscriptions,
        unsubscriptions,
        source,
      }
    },
  }
}

/* ── §5 the size observer ─────────────────────────────────────────────────────────── */

/** The RO entry shape, narrowed to what §5.2 needs (content box, optionally border box). */
export interface ResizeEntryLike {
  readonly contentRect?: {
    readonly width: number
    readonly height: number
    readonly x?: number
    readonly y?: number
  }
  readonly borderBoxSize?: readonly { readonly inlineSize: number; readonly blockSize: number }[]
}

/**
 * §5.2's constructor, injected. Declaring it as a `new` signature (instead of importing the DOM
 * `ResizeObserver` type) is what lets this module be imported on a server without touching a global.
 */
export interface ResizeObserverConstructorLike {
  new (callback: (entries: readonly ResizeEntryLike[]) => void): SizeObserverLike
}

/** §5.4's ladder, as data so a test can assert which rung was taken. */
export type SizeSourceMode = 'resize-observer' | 'window-resize' | 'manual'

export interface SizeObserverOptions {
  readonly ResizeObserverCtor?: ResizeObserverConstructorLike
  readonly windowLike?: WindowLike
  /** §5.4 — allow the window-resize rung when no `ResizeObserver` was supplied. */
  readonly fallback?: boolean
  readonly onSize?: (size: SizedObservation) => void
  readonly clock?: PerfClock
  readonly timerHost?: TimerHost
  /** §10.2 — burst coalescing window; `0` means apply immediately. */
  readonly mergeWindowMs?: number
  readonly hostId?: string
  readonly dpr?: number
  readonly maxPixels?: number
  /** §5.4 rung 4 — opt-in only, and this module refuses an unbounded default. */
  readonly pollIntervalMs?: number
}

export interface SizeObserverStats {
  readonly mode: SizeSourceMode
  readonly notifications: number
  readonly rejected: number
  readonly noOp: number
  readonly merged: number
  readonly pendingCount: number
  readonly version: number
  readonly observes: number
  readonly unobserves: number
  readonly disconnects: number
  readonly zeroApplied: number
  readonly dprUpdates: number
  /** The leak ledger: `disconnect()` must take this to 0 (§5.6). */
  readonly outstanding: number
  readonly windowListeners: number
  readonly lastIssues: readonly SizeIssue[]
}

export interface HostSizeObserverHandle {
  readonly mode: SizeSourceMode
  /** §3.3 — the last snapshot that was actually applied, or `null` before the first one. */
  snapshot(): HostSizeSnapshot | null
  /** What the merge window has collected so far, not yet applied. */
  pending(): SizedObservation | null
  /** Apply the pending observation now (§10.4 "Explicit Flush"). */
  flush(): SizedObservation | null
  /** §5.4 rung 3 — an explicit pull, always available. */
  refreshSize(): SizedObservation | null
  /** §6.6 — feed a DPR change in; it re-applies the current size under a new version. */
  setDpr(next: number): boolean
  disconnect(): void
  stats(): SizeObserverStats
}

/**
 * Observe one target. Nothing is read from the environment: the `ResizeObserver` constructor, the
 * window, the clock and the timers are all parameters, so one code path serves node and browser.
 */
export function createSizeObserver(
  target: CanvasLike,
  options: SizeObserverOptions = {},
): HostSizeObserverHandle {
  const clock: PerfClock = options.clock ?? { now: () => Date.now() }
  const hostId = options.hostId ?? 'host'
  const mergeWindowMs = options.mergeWindowMs ?? 0
  const pollIntervalMs = options.pollIntervalMs
  const onSize = options.onSize
  let dpr = options.dpr !== undefined && options.dpr > 0 ? options.dpr : 1
  let mode: SizeSourceMode = 'manual'
  let observer: SizeObserverLike | null = null
  let windowAttached = false
  let pollHandle: TimerHandle | null = null
  let mergeHandle: TimerHandle | null = null
  let applied: HostSizeSnapshot | null = null
  let pending: SizedObservation | null = null
  let version = 0
  let disconnected = false

  const counters = {
    notifications: 0,
    rejected: 0,
    noOp: 0,
    merged: 0,
    observes: 0,
    unobserves: 0,
    disconnects: 0,
    zeroApplied: 0,
    dprUpdates: 0,
    lastIssues: [] as readonly SizeIssue[],
  }

  /** §3.6 — the gate in front of everything downstream. */
  function accept(size: Size2D, ratio: number): boolean {
    const issues = validateSize(size, { dpr: ratio, maxPixels: options.maxPixels })
    counters.lastIssues = issues
    if (issues.length === 0) return true
    counters.rejected += 1
    return false
  }

  function isNoOp(size: Size2D, ratio: number): boolean {
    const previous = applied?.contentSize
    return (
      previous !== undefined &&
      previous.width === size.width &&
      previous.height === size.height &&
      ratio === dpr
    )
  }

  function asObservation(snapshot: HostSizeSnapshot): SizedObservation {
    return {
      width: snapshot.contentSize.width,
      height: snapshot.contentSize.height,
      dpr,
      version: snapshot.version,
      zeroSized: !snapshot.visible,
      timestamp: snapshot.timestamp,
    }
  }

  function apply(size: Size2D): SizedObservation {
    const zeroSized = size.width === 0 || size.height === 0
    version += 1
    const contentSize: Size2D = { width: size.width, height: size.height }
    applied = {
      hostId,
      version,
      contentSize,
      // §5.2: the default observation box is the content box. This module never claims a
      // border-box measurement it did not take, so the two fields agree by construction.
      borderBoxSize: { width: size.width, height: size.height },
      contentRect: { x: 0, y: 0, width: size.width, height: size.height },
      timestamp: clock.now(),
      // §8.5: zero size means "not visible" — how a host suspends instead of disposing.
      visible: !zeroSized,
    }
    if (zeroSized) counters.zeroApplied += 1
    const observation = asObservation(applied)
    onSize?.(observation)
    counters.notifications += 1
    return observation
  }

  /** The single funnel every source passes through (§5.5: normalise → validate → coordinate). */
  function ingest(size: Size2D): SizedObservation | null {
    if (disconnected) return null
    if (!accept(size, dpr)) return null
    if (isNoOp(size, dpr)) {
      // §8.4 — identical effective size: no re-allocation, no version bump, no re-render.
      counters.noOp += 1
      return applied === null ? null : asObservation(applied)
    }
    if (mergeWindowMs > 0 && options.timerHost !== undefined) {
      if (pending !== null) {
        // §10.2 — the newest observation wins; the earlier one is what got merged away.
        counters.merged += 1
        pending = { ...pending, width: size.width, height: size.height }
      } else {
        pending = {
          width: size.width,
          height: size.height,
          dpr,
          version,
          zeroSized: size.width === 0 || size.height === 0,
          timestamp: clock.now(),
        }
        mergeHandle = options.timerHost.setTimeout(() => {
          mergeHandle = null
          flush()
        }, mergeWindowMs)
      }
      return null
    }
    return apply(size)
  }

  function readTarget(): Size2D {
    const rect = target.getBoundingClientRect?.()
    const width = rect?.width ?? target.clientWidth ?? target.width
    const height = rect?.height ?? target.clientHeight ?? target.height
    return { width, height }
  }

  function flush(): SizedObservation | null {
    const merged = pending
    if (merged === null) return null
    pending = null
    if (mergeHandle !== null && options.timerHost !== undefined) {
      options.timerHost.clearTimeout(mergeHandle)
      mergeHandle = null
    }
    return apply({ width: merged.width, height: merged.height })
  }

  function onWindowResize(): void {
    ingest(readTarget())
  }

  function disconnect(): void {
    if (disconnected) return
    disconnected = true
    // §5.6 — one disconnect per observer, even if teardown is retried by two host paths.
    // The target is un-observed first so a re-entrant callback in the same task cannot re-enter
    // through this observer after `disconnect()` has returned.
    observer?.unobserve(target)
    counters.unobserves += 1
    observer?.disconnect()
    observer = null
    counters.disconnects += 1
    if (windowAttached) {
      options.windowLike?.removeEventListener?.('resize', onWindowResize)
      windowAttached = false
    }
    if (pollHandle !== null && options.timerHost !== undefined) {
      options.timerHost.clearTimeout(pollHandle)
      pollHandle = null
    }
    if (mergeHandle !== null && options.timerHost !== undefined) {
      options.timerHost.clearTimeout(mergeHandle)
      mergeHandle = null
    }
    pending = null
  }

  if (options.ResizeObserverCtor !== undefined) {
    const Ctor = options.ResizeObserverCtor
    // §5.5: the callback normalises and validates; it never renders.
    const created = new Ctor((entries) => {
      const entry = entries[0]
      if (entry === undefined) return
      const border = entry.borderBoxSize?.[0]
      const width = entry.contentRect?.width ?? border?.inlineSize
      const height = entry.contentRect?.height ?? border?.blockSize
      if (width === undefined || height === undefined) return
      ingest({ width, height })
    })
    observer = created
    mode = 'resize-observer'
    // §5.6: 重复 Bind 不得产生重复 Observer — one observer, and one `observe()` for one target.
    created.observe(target)
    counters.observes += 1
  } else if (options.fallback === true && options.windowLike?.addEventListener !== undefined) {
    // §5.3: a fallback rung, never the only mechanism — `mode` records which one is live.
    mode = 'window-resize'
    windowAttached = true
    options.windowLike.addEventListener('resize', onWindowResize)
  }

  // §5.4 rung 4: opt-in only. An unbounded high-frequency poll is explicitly forbidden, so there is
  // no default interval anywhere in this module.
  if (pollIntervalMs !== undefined && pollIntervalMs > 0 && options.timerHost !== undefined) {
    const timerHost = options.timerHost
    const tick = (): void => {
      if (disconnected) return
      ingest(readTarget())
      pollHandle = timerHost.setTimeout(tick, pollIntervalMs)
    }
    pollHandle = timerHost.setTimeout(tick, pollIntervalMs)
  }

  const handle: HostSizeObserverHandle = {
    get mode() {
      return mode
    },
    snapshot: () => applied,
    pending: () => pending,
    flush,
    refreshSize: () => ingest(readTarget()),
    setDpr(next: number): boolean {
      // §6.6's comparison first: an equal ratio must not cost a resize at all.
      if (!Number.isFinite(next) || next <= 0 || next === dpr || disconnected) return false
      dpr = next
      counters.dprUpdates += 1
      const size = applied?.contentSize
      if (size === undefined) return true
      // Steps 2–4: recompute the physical size and re-publish under a fresh version.
      apply(size)
      return true
    },
    disconnect,
    stats(): SizeObserverStats {
      return {
        mode,
        notifications: counters.notifications,
        rejected: counters.rejected,
        noOp: counters.noOp,
        merged: counters.merged,
        pendingCount: pending === null ? 0 : 1,
        version,
        observes: counters.observes,
        unobserves: counters.unobserves,
        disconnects: counters.disconnects,
        zeroApplied: counters.zeroApplied,
        dprUpdates: counters.dprUpdates,
        outstanding: disconnected ? 0 : 1,
        windowListeners: windowAttached ? 1 : 0,
        lastIssues: counters.lastIssues,
      }
    },
  }

  return handle
}

/**
 * §6.6 step 2 — the resize a DPR change owes the renderer, as one atomic triple. An unusable ratio
 * is answered with the previous one instead of an exception: §3.6 asks for illegal values to stop
 * here, and a size pipeline should not throw at a host binding.
 */
export function withDpr(observation: SizedObservation, nextDpr: number): SizedObservation {
  const ratio = Number.isFinite(nextDpr) && nextDpr > 0 ? nextDpr : observation.dpr
  return { ...observation, dpr: ratio }
}
