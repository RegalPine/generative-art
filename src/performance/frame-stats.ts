/**
 * M5-02 — Frame-time statistics kernel (GAP-032 fix; GAQ-06-01 §7.3).
 *
 * GAP-032: the existing `FPSMonitor` reports only an *arithmetic-mean* FPS, so a
 * single 500ms stall hidden among 99 smooth frames still reads as "≈ 56 FPS —
 * fine". This module is the pure-function *kernel* that computes the six-item
 * statistics GAQ-06-01 §7.3 requires: Average / P50 / P95 / P99 / Dropped Frame
 * Ratio / Long Frame Count.
 *
 * It intentionally COEXISTS with `monitor.ts` and does NOT import or modify it
 * (touching `monitor.ts` risks the `perf.bench.test.ts` wall-clock assertions;
 * wiring the percentiles back into the public `FPSMonitorState` is deferred to
 * the M5-06 Runtime-wiring window). `frameStatsFromMonitor` is provided so a
 * caller can hand a monitor's interval window in for reconciliation without
 * this module depending on the monitor at runtime.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

/** Six-item frame-time statistics. All-NaN when there are no samples. */
export interface FrameStats {
  readonly sampleCount: number
  readonly average: number
  readonly p50: number
  readonly p95: number
  readonly p99: number
  readonly maxInterval: number
  readonly droppedRatio: number
  readonly longFrameCount: number
}

/**
 * Empty result: `sampleCount === 0` and every statistic is NaN (NOT 0 — a "0 ms
 * max, 0 dropped" would falsely advertise a perfect, stutter-free frame).
 */
export const EMPTY_FRAME_STATS: FrameStats = {
  sampleCount: 0,
  average: NaN,
  p50: NaN,
  p95: NaN,
  p99: NaN,
  maxInterval: NaN,
  droppedRatio: NaN,
  longFrameCount: 0,
}

/**
 * Percentile via linear interpolation on an already-sorted-ascending array
 * (nearest-rank / linear method). `q` is clamped to [0, 100]. Empty input → NaN
 * (never 0). The caller owns the sort so the function stays pure.
 */
export function percentile(sortedAsc: readonly number[], q: number): number {
  if (sortedAsc.length === 0) return NaN
  const clamped = Math.max(0, Math.min(100, q))
  if (sortedAsc.length === 1) return sortedAsc[0] as number
  const rank = (clamped / 100) * (sortedAsc.length - 1)
  const low = Math.floor(rank)
  const high = Math.ceil(rank)
  if (low === high) return sortedAsc[low] as number
  const lo = sortedAsc[low] as number
  const hi = sortedAsc[high] as number
  return lo + (hi - lo) * (rank - low)
}

/** Options for {@link computeFrameStats}. */
export interface FrameStatsOptions {
  /** Target frame rate; targetInterval = 1000 / targetFps. */
  readonly targetFps: number
  /** A frame counts as "long" when interval > factor × targetInterval (default 2). */
  readonly longFrameFactor?: number
}

/**
 * Compute the six-item statistics from raw frame intervals (ms).
 *
 *  - `droppedRatio` = fraction of intervals > 2 × targetInterval.
 *  - `longFrameCount` = count of intervals > longFrameFactor × targetInterval.
 *  - `average` = arithmetic mean interval (ms); NOT converted to FPS here so the
 *    caller keeps full control of units (reconciles against `monitor.ts`).
 * Does not sort the caller's array (copies before sorting).
 */
export function computeFrameStats(
  intervalsMs: readonly number[],
  opts: FrameStatsOptions,
): FrameStats {
  if (intervalsMs.length === 0) return EMPTY_FRAME_STATS
  const targetInterval = 1000 / opts.targetFps
  const factor = opts.longFrameFactor ?? 2

  const sorted = intervalsMs.slice().sort((a, b) => a - b)
  let sum = 0
  let dropped = 0
  let longCount = 0
  let max = sorted[0] as number
  for (const v of intervalsMs) {
    sum += v
    if (v > 2 * targetInterval) dropped += 1
    if (v > factor * targetInterval) longCount += 1
    if (v > max) max = v
  }
  const n = intervalsMs.length
  return {
    sampleCount: n,
    average: sum / n,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    maxInterval: max,
    droppedRatio: dropped / n,
    longFrameCount: longCount,
  }
}

/**
 * Reconciliation helper: compute stats over a window array a monitor would have
 * produced. No import of `monitor.ts` — the caller passes the intervals in.
 */
export function frameStatsFromMonitor(intervals: readonly number[], targetFps: number): FrameStats {
  return computeFrameStats(intervals, { targetFps })
}
