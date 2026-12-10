/**
 * M5-10 — fault-injection stress for the performance kernel. node-only, deterministic.
 *
 * All "stress" here means volume through INJECTED clocks/seeds, not wall-clock load.
 * No `toBeLessThan(wall-clock)` assertion appears anywhere (GAP-028 discipline): we
 * assert BOUNDEDNESS (buffer caps, eviction keeps bytes ≤ max), MONOTONICITY (dropped
 * count never decreases), and CONSTANT switch counts (hysteresis/cooldown suppress
 * oscillation), not timing.
 */

import { describe, it, expect } from 'vitest'
import { createCollector, type MetricSample, type SamplingPolicy } from './metrics'
import { createManualClock } from './perf-clock'
import { createSeed } from '../core/seed'
import { contentHashOf, cacheKeyOf, createBoundedCache } from './cache'
import { evaluateBudget, type PerformanceBudget } from './budget'
import { createAdaptiveGovernor } from './degradation'
import { computeFrameStats } from './frame-stats'
import type { QualitySignal } from './quality-policy'

function sample(i: number, critical = false): MetricSample {
  return { name: 'gaq.test.metric', value: i, at: i, provenance: 'measured', critical }
}

describe('stress — collector buffer boundedness', () => {
  it('10万帧注入 → buffer 有界 + droppedCount 单调 + critical 保留', () => {
    const m = createManualClock(0)
    const policy: SamplingPolicy = { mode: 'always', maxBufferSize: 128 }
    const c = createCollector(policy, m.clock, createSeed(1))
    let lastDropped = 0
    for (let i = 0; i < 100000; i++) {
      m.advance(1)
      c.record(sample(i, i % 50 === 0))
      expect(c.snapshot().length).toBeLessThanOrEqual(128)
      const d = c.droppedCount()
      expect(d).toBeGreaterThanOrEqual(lastDropped)
      lastDropped = d
    }
    expect(c.isFull()).toBe(true)
    expect(c.droppedCount()).toBeGreaterThan(0)
  })
})

describe('stress — rate-limited acceptance cap', () => {
  it('100× 突发 → accepted ≤ maxSamplesPerSecond(同秒窗口)', () => {
    const m = createManualClock(0)
    const policy: SamplingPolicy = {
      mode: 'rate-limited',
      maxSamplesPerSecond: 10,
      maxBufferSize: 100000,
    }
    const c = createCollector(policy, m.clock, createSeed(2))
    for (let i = 0; i < 1000; i++) c.record(sample(i)) // all at t=0
    expect(c.snapshot().length).toBeLessThanOrEqual(10)
    // next second window admits up to 10 more
    m.advance(1000)
    for (let i = 0; i < 1000; i++) c.record(sample(i))
    expect(c.snapshot().length).toBeLessThanOrEqual(20)
  })
})

describe('stress — probabilistic sampling determinism', () => {
  it('同 seed 两次接受序列全等', () => {
    const run = () => {
      const m = createManualClock(0)
      const c = createCollector(
        { mode: 'probabilistic', probability: 0.3, maxBufferSize: 100000 },
        m.clock,
        createSeed(7),
      )
      for (let i = 0; i < 500; i++) c.record(sample(i))
      return c.snapshot().map((s) => s.value)
    }
    expect(run()).toEqual(run())
  })
})

describe('stress — governor oscillation is suppressed to a constant', () => {
  it('1万帧交替 starving/headroom → tier 变化次数远小于帧数', () => {
    const m = createManualClock(0)
    const gov = createAdaptiveGovernor({ initialTier: 2, clock: m.clock })
    const starving: QualitySignal[] = [
      { kind: 'dropped-ratio', value: 0.5, confidence: 'measured', at: 0 },
    ]
    const headroom: QualitySignal[] = [
      { kind: 'dropped-ratio', value: 0.0, confidence: 'measured', at: 0 },
    ]
    const badStats = computeFrameStats([500, 500, 500, 500], { targetFps: 60 })
    const goodStats = computeFrameStats([16, 16, 16, 16], { targetFps: 60 })
    let tierChanges = 0
    let prev = gov.tier()
    for (let f = 0; f < 10000; f++) {
      m.advance(50)
      const starvingFrame = f % 2 === 0
      gov.observe(starvingFrame ? starving : headroom, starvingFrame ? badStats : goodStats)
      if (gov.tier() !== prev) {
        tierChanges += 1
        prev = gov.tier()
      }
    }
    // hysteresis + cooldown keep switches bounded; alternating evidence never sustains a window
    expect(tierChanges).toBeLessThan(50)
    expect(Math.abs(gov.tier() - 2)).toBeLessThanOrEqual(1)
  })
})

describe('stress — cache byte bound + pinned + dedup under load', () => {
  it('多 entry 超容量 → totalBytes ≤ maxBytes;pinned 永不出;factory 去重', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    for (let i = 0; i < 1000; i++) {
      m.advance(1)
      c.set(
        cacheKeyOf({ namespace: 'x', resourceType: 'geometry', parts: [String(i)], version: 'v' }),
        i,
        { bytes: 10 },
      )
      expect(c.totalBytes()).toBeLessThanOrEqual(100)
    }
    // pin one, then hammer — the pinned entry must survive
    const pinned = cacheKeyOf({
      namespace: 'x',
      resourceType: 'geometry',
      parts: ['PIN'],
      version: 'v',
    })
    c.set(pinned, -1, { bytes: 10, pinned: true })
    for (let i = 0; i < 500; i++) {
      m.advance(1)
      c.set(
        cacheKeyOf({ namespace: 'x', resourceType: 'geometry', parts: [`f${i}`], version: 'v' }),
        i,
        { bytes: 10 },
      )
    }
    expect(c.has(pinned)).toBe(true)

    // concurrent dedup: factory runs once per resident key
    let calls = 0
    const k = cacheKeyOf({ namespace: 'x', resourceType: 'buffer', parts: ['dup'], version: 'v' })
    const factory = () => (++calls, calls)
    c.getOrCreate(k, factory, { bytes: 5 })
    c.getOrCreate(k, factory, { bytes: 5 })
    c.getOrCreate(k, factory, { bytes: 5 })
    expect(calls).toBe(1)
  })
})

describe('stress — budget boundary never misjudges equality', () => {
  const b: PerformanceBudget = {
    budgetId: 'b1',
    scope: 'frame',
    metric: 'gaq.test',
    unit: 'ms',
    priority: 'normal',
    action: 'degrade',
    provenance: 'derived',
    sourceRef: 'test',
    target: 50,
    warningThreshold: 80,
    hardLimit: 100,
  }
  it('exact soft/hard equality is not over-reacted', () => {
    expect(evaluateBudget(b, 50).state).toBe('within') // == target
    expect(evaluateBudget(b, 80).state).toBe('within') // == warning, not >
    expect(evaluateBudget(b, 100).state).toBe('warning') // == hard, not exceeded
    expect(evaluateBudget(b, 101).state).toBe('exceeded')
  })
  it("'Unavailable' × 100 → not-measured × 100 (no fake PASS)", () => {
    let notMeasured = 0
    for (let i = 0; i < 100; i++) {
      if (evaluateBudget(b, 'Unavailable').state === 'not-measured') notMeasured += 1
    }
    expect(notMeasured).toBe(100)
  })
})

describe('stress — contentHashOf avalanche under injected randomness', () => {
  it('100 组单字符改动 → ≥99 组 hash 变化', () => {
    const seed = createSeed(20261209)
    const alpha = 'abcdefghijklmnopqrstuvwxyz0123456789'
    let changed = 0
    for (let i = 0; i < 100; i++) {
      const base = `payload-${Math.floor(seed.next() * 1e6)}`
      const idx = Math.floor(seed.next() * base.length)
      const origChar = base.charAt(idx)
      const replacement = alpha.charAt(Math.floor(seed.next() * alpha.length))
      const mutated =
        base.slice(0, idx) + (replacement === origChar ? 'Z' : replacement) + base.slice(idx + 1)
      if (contentHashOf([base]) !== contentHashOf([mutated])) changed += 1
    }
    expect(changed).toBeGreaterThanOrEqual(99)
  })
})
