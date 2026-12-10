/**
 * M5-06 — AdaptivePerformance characterization (locks the coarse public
 * controller's current thresholds so `DEFAULT_QUALITY_POLICY` stays anchored to
 * the SAME vocabulary rather than minting a second set of numbers).
 */

import { describe, expect, it } from 'vitest'
import { DEFAULT_ADAPTIVE_CONFIG, createAdaptivePerformance } from './adaptive'

describe('DEFAULT_ADAPTIVE_CONFIG — five locked values', () => {
  it('downgrade at 24 fps after 60 frames', () => {
    expect(DEFAULT_ADAPTIVE_CONFIG.downgradeThreshold).toBe(24)
    expect(DEFAULT_ADAPTIVE_CONFIG.downgradeFrames).toBe(60)
  })
  it('upgrade at 55 fps after 120 frames', () => {
    expect(DEFAULT_ADAPTIVE_CONFIG.upgradeThreshold).toBe(55)
    expect(DEFAULT_ADAPTIVE_CONFIG.upgradeFrames).toBe(120)
  })
  it('spans tier 0..3', () => {
    expect(DEFAULT_ADAPTIVE_CONFIG.minTier).toBe(0)
    expect(DEFAULT_ADAPTIVE_CONFIG.maxTier).toBe(3)
  })
})

describe('AdaptivePerformance.update() — threshold semantics', () => {
  it('60 sub-24fps frames downgrade one tier', () => {
    const a = createAdaptivePerformance(2)
    for (let i = 0; i < 60; i++) a.update(10)
    expect(a.tier).toBe(1)
  })

  it('120 above-55fps frames upgrade one tier', () => {
    const a = createAdaptivePerformance(0)
    for (let i = 0; i < 120; i++) a.update(60)
    expect(a.tier).toBe(1)
  })

  it('in-range FPS leaves tier untouched', () => {
    const a = createAdaptivePerformance(2)
    for (let i = 0; i < 200; i++) a.update(40) // between 24 and 55
    expect(a.tier).toBe(2)
  })
})

describe('AdaptivePerformance callbacks', () => {
  it('setTier fires onTierChange with the clamped value', () => {
    const seen: number[] = []
    const a = createAdaptivePerformance(1, undefined, (t) => seen.push(t))
    a.setTier(3)
    expect(a.tier).toBe(3)
    expect(seen).toEqual([3])
  })

  it('setTier clamps out-of-range requests', () => {
    const a = createAdaptivePerformance(1)
    a.setTier(99)
    expect(a.tier).toBe(3)
  })
})
