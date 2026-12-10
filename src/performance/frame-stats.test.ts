import { describe, expect, it } from 'vitest'
import {
  EMPTY_FRAME_STATS,
  computeFrameStats,
  frameStatsFromMonitor,
  percentile,
} from './frame-stats'

/** mean of per-frame instantaneous FPS — what `monitor.ts` reports as `fps`. */
function meanInstantaneousFps(intervals: readonly number[]): number {
  let sum = 0
  for (const x of intervals) sum += 1000 / x
  return sum / intervals.length
}

describe('percentile', () => {
  it('empty array → NaN (never 0)', () => {
    expect(percentile([], 50)).toBeNaN()
  })
  it('single element → that element', () => {
    expect(percentile([16.67], 99)).toBeCloseTo(16.67, 5)
  })
  it('median of [1,2,3,4,5]', () => {
    expect(percentile([1, 2, 3, 4, 5], 50)).toBeCloseTo(3, 5)
  })
  it('is monotonic in q (higher q → value never decreases)', () => {
    const data = Array.from({ length: 100 }, (_, i) => i + 1)
    let prev = -Infinity
    for (const q of [0, 10, 25, 50, 75, 90, 95, 99, 100]) {
      const v = percentile(data, q)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })
  it('clamps out-of-range q to [0,100]', () => {
    const data = [10, 20, 30]
    expect(percentile(data, -50)).toBe(percentile(data, 0))
    expect(percentile(data, 999)).toBe(percentile(data, 100))
  })
  it('q=100 → max', () => {
    expect(percentile([1, 2, 3, 100], 100)).toBe(100)
  })
})

describe('computeFrameStats — GAP-032 fix evidence', () => {
  // 59 smooth frames + one 500ms stall, sized to monitor's default 60 window.
  const stalled = [...Array.from({ length: 59 }, () => 16.67), 500]

  it('empty input → EMPTY_FRAME_STATS (all NaN, sampleCount 0)', () => {
    const s = computeFrameStats([], { targetFps: 60 })
    expect(s).toBe(EMPTY_FRAME_STATS)
    expect(s.sampleCount).toBe(0)
    expect(s.average).toBeNaN()
    expect(s.droppedRatio).toBeNaN()
  })

  it('empty stats are NOT a fake "perfect 0-stutter" report', () => {
    const s = computeFrameStats([], { targetFps: 60 })
    expect(s.maxInterval).toBeNaN()
    expect(s.maxInterval).not.toBe(0)
    expect(s.p50).not.toBe(0)
  })

  it('average FPS alone MASKS the stall (the GAP-032 bug)', () => {
    // monitor-style mean of instantaneous FPS stays comfortably > 50 ...
    expect(meanInstantaneousFps(stalled)).toBeGreaterThan(50)
    // ... while the interval distribution exposes the stall.
    const s = computeFrameStats(stalled, { targetFps: 60 })
    expect(s.maxInterval).toBe(500)
    expect(s.p99).toBeGreaterThan(100) // far above the ~16.67 median
    expect(s.longFrameCount).toBe(1)
    expect(s.droppedRatio).toBeGreaterThan(0)
  })

  it('droppedRatio counts intervals > 2x target interval', () => {
    const s = computeFrameStats([16.67, 16.67, 16.67, 40], { targetFps: 60 })
    // target interval 16.667, 2x = 33.33; only 40 exceeds → 1/4
    expect(s.droppedRatio).toBeCloseTo(0.25, 5)
  })

  it('longFrameCount honors longFrameFactor', () => {
    const data = [16.67, 16.67, 60]
    const f2 = computeFrameStats(data, { targetFps: 60, longFrameFactor: 2 })
    const f4 = computeFrameStats(data, { targetFps: 60, longFrameFactor: 4 })
    expect(f2.longFrameCount).toBe(1) // 60 > 33.33
    expect(f4.longFrameCount).toBe(0) // 60 <= 66.67
  })

  it('sampleCount equals input length', () => {
    expect(computeFrameStats(stalled, { targetFps: 60 }).sampleCount).toBe(60)
  })

  it('average is the arithmetic mean interval (ms)', () => {
    const s = computeFrameStats([10, 20, 30], { targetFps: 60 })
    expect(s.average).toBeCloseTo(20, 5)
  })

  it('does not mutate the caller array', () => {
    const data = [30, 10, 20]
    const copy = data.slice()
    computeFrameStats(data, { targetFps: 60 })
    expect(data).toEqual(copy)
  })
})

describe('frameStatsFromMonitor — reconciliation with monitor.ts math', () => {
  it('uniform 60-frame sequence: mean-interval→fps matches monitor avgFps (<1e-9)', () => {
    const interval = 1000 / 60
    const intervals = Array.from({ length: 60 }, () => interval)
    const stats = frameStatsFromMonitor(intervals, 60)
    // When all intervals are equal, 1000/mean(interval) == mean(1000/interval).
    const fpsFromStats = 1000 / stats.average
    const fpsFromMonitor = meanInstantaneousFps(intervals)
    expect(Math.abs(fpsFromStats - fpsFromMonitor)).toBeLessThan(1e-9)
  })

  it('delegates to computeFrameStats', () => {
    const a = frameStatsFromMonitor([16.67, 16.67, 500], 60)
    const b = computeFrameStats([16.67, 16.67, 500], { targetFps: 60 })
    expect(a).toEqual(b)
  })
})
