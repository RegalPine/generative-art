/**
 * M5-02 — FPSMonitor characterization (locks GAP-032 CURRENT state).
 *
 * `monitor.ts` computes an *arithmetic mean of instantaneous FPS* and exposes no
 * percentile fields. `frame-stats.ts` now ships the P50/P95/P99 kernel, but
 * routing it into the public `FPSMonitorState` is a deferred M5-06 wiring task
 * (it would touch the `perf.bench.test.ts:353` wall-clock target). This test
 * pins the present shape so that wiring cannot happen silently.
 */

import { describe, expect, it } from 'vitest'
import { FPSMonitor, createFPSMonitor } from './monitor'

describe('FPSMonitor — GAP-032 current state (mean FPS only)', () => {
  it('a uniform 16ms cadence reports fps === averageFps === 62.5', () => {
    const m = createFPSMonitor(60)
    m.start()
    for (let i = 1; i <= 120; i++) m.tick(i * 16)
    expect(m.fps).toBeCloseTo(62.5, 5)
    expect(m.averageFps).toBeCloseTo(62.5, 5)
  })

  it('min/max FPS equal the mean on a uniform stream (extrema == average)', () => {
    const m = new FPSMonitor(60)
    m.start()
    for (let i = 1; i <= 120; i++) m.tick(i * 16)
    expect(m.minFps).toBeCloseTo(62.5, 5)
    expect(m.maxFps).toBeCloseTo(62.5, 5)
  })

  it('getState exposes exactly 6 keys and NO p50/p95/p99 (the GAP-032 gap)', () => {
    const m = createFPSMonitor(60)
    m.start()
    m.tick(16)
    const keys = Object.keys(m.getState()).sort()
    expect(keys).toEqual(
      ['averageFps', 'frameCount', 'fps', 'isRunning', 'maxFps', 'minFps'].sort(),
    )
    expect(keys).not.toContain('p50')
    expect(keys).not.toContain('p95')
    expect(keys).not.toContain('p99')
    expect(keys).not.toContain('droppedRatio')
  })

  it('a 500ms stall barely moves the reported average (why the kernel is needed)', () => {
    const m = createFPSMonitor(60)
    m.start()
    for (let i = 1; i < 60; i++) m.tick(i * 16)
    m.tick(60 * 16 + 500) // one long frame
    // the mean of instantaneous FPS stays high despite the stall
    expect(m.averageFps).toBeGreaterThan(50)
  })
})
