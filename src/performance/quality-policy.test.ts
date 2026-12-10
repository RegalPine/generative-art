import { describe, expect, it } from 'vitest'
import {
  DEFAULT_QUALITY_POLICY,
  QUALITY_TRANSITIONS,
  assertQualityTransition,
  canQualityTransition,
  classifyCondition,
  type QualitySignal,
} from './quality-policy'
import { createManualClock, fixedClock } from './perf-clock'
import { computeFrameStats } from './frame-stats'

function sig(
  kind: QualitySignal['kind'],
  value: number | 'Unavailable',
  confidence: QualitySignal['confidence'] = 'measured',
  at = 0,
): QualitySignal {
  return { kind, value, confidence, at }
}

describe('classifyCondition — honesty (§5.2)', () => {
  it('all Unavailable + no stats → "unknown" (never healthy/critical)', () => {
    const c = classifyCondition(
      [
        sig('frame-interval', 'Unavailable', 'unknown'),
        sig('dropped-ratio', 'Unavailable', 'unknown'),
      ],
      DEFAULT_QUALITY_POLICY,
      null,
      fixedClock(0),
    )
    expect(c).toBe('unknown')
  })

  it('empty signals + null stats → "unknown"', () => {
    expect(classifyCondition([], DEFAULT_QUALITY_POLICY, null, fixedClock(0))).toBe('unknown')
  })

  it('unknown-confidence signals are ignored, not read as zero', () => {
    const c = classifyCondition(
      [sig('dropped-ratio', 0.9, 'unknown')],
      DEFAULT_QUALITY_POLICY,
      null,
      fixedClock(0),
    )
    expect(c).toBe('unknown')
  })
})

describe('classifyCondition — distribution-driven (§5.4, not instantaneous FPS)', () => {
  const { clock } = createManualClock(0)

  it('high dropped ratio → "critical"', () => {
    const stats = computeFrameStats([16.67, 16.67, 16.67, 100, 100], { targetFps: 60 })
    // droppedRatio = 2/5 = 0.4 >= 0.25
    expect(classifyCondition([], DEFAULT_QUALITY_POLICY, stats, clock)).toBe('critical')
  })

  it('moderate dropped ratio → "degraded"', () => {
    const stats = computeFrameStats([16.67, 16.67, 16.67, 16.67, 40], { targetFps: 60 })
    // droppedRatio = 1/5 = 0.2 >= 0.05, < 0.25
    expect(classifyCondition([], DEFAULT_QUALITY_POLICY, stats, clock)).toBe('degraded')
  })

  it('clean frames → "healthy"', () => {
    const stats = computeFrameStats(
      Array.from({ length: 60 }, () => 16.67),
      { targetFps: 60 },
    )
    expect(classifyCondition([], DEFAULT_QUALITY_POLICY, stats, clock)).toBe('healthy')
  })

  it('renderer-error signal forces "critical"', () => {
    const stats = computeFrameStats(
      Array.from({ length: 10 }, () => 16.67),
      { targetFps: 60 },
    )
    expect(
      classifyCondition([sig('renderer-error', 1)], DEFAULT_QUALITY_POLICY, stats, clock),
    ).toBe('critical')
  })

  it('high memory-pressure forces "critical" even with clean frames', () => {
    const stats = computeFrameStats(
      Array.from({ length: 10 }, () => 16.67),
      { targetFps: 60 },
    )
    expect(
      classifyCondition([sig('memory-pressure', 0.95)], DEFAULT_QUALITY_POLICY, stats, clock),
    ).toBe('critical')
  })

  it('stats with zero sampleCount → "unknown"', () => {
    const empty = computeFrameStats([], { targetFps: 60 })
    expect(
      classifyCondition([sig('dropped-ratio', 0.5)], DEFAULT_QUALITY_POLICY, empty, clock),
    ).toBe('unknown')
  })
})

describe('classifyCondition — stats-null signal fallback', () => {
  const { clock } = createManualClock(0)
  it('dropped-ratio signal only → uses thresholds', () => {
    expect(
      classifyCondition([sig('dropped-ratio', 0.3)], DEFAULT_QUALITY_POLICY, null, clock),
    ).toBe('critical')
    expect(
      classifyCondition([sig('dropped-ratio', 0.1)], DEFAULT_QUALITY_POLICY, null, clock),
    ).toBe('degraded')
    expect(
      classifyCondition([sig('dropped-ratio', 0.0)], DEFAULT_QUALITY_POLICY, null, clock),
    ).toBe('healthy')
  })
})

describe('QUALITY_TRANSITIONS / assertQualityTransition (§6.1)', () => {
  it('nominal → recovering is ILLEGAL (must pass through degraded)', () => {
    expect(canQualityTransition('nominal', 'recovering')).toBe(false)
    expect(() => assertQualityTransition('nominal', 'recovering')).toThrow()
  })

  it('degraded → recovering is legal', () => {
    expect(() => assertQualityTransition('degraded', 'recovering')).not.toThrow()
  })

  it('self-transitions are always allowed', () => {
    for (const s of Object.keys(QUALITY_TRANSITIONS) as (keyof typeof QUALITY_TRANSITIONS)[]) {
      expect(() => assertQualityTransition(s, s)).not.toThrow()
    }
  })

  it('every state can reach "locked" and "disabled" (except themselves)', () => {
    for (const s of Object.keys(QUALITY_TRANSITIONS) as (keyof typeof QUALITY_TRANSITIONS)[]) {
      if (s === 'locked' || s === 'disabled') continue
      expect(QUALITY_TRANSITIONS[s]).toContain('locked')
      expect(QUALITY_TRANSITIONS[s]).toContain('disabled')
    }
  })
})

describe('DEFAULT_QUALITY_POLICY — anchors adaptive.ts, no 2nd vocabulary', () => {
  it('is enabled with a 60fps target', () => {
    expect(DEFAULT_QUALITY_POLICY.enabled).toBe(true)
    expect(DEFAULT_QUALITY_POLICY.targetFrameRate).toBe(60)
  })

  it('degradation window ≈ 60 frames @60fps (adaptive downgradeFrames)', () => {
    expect(DEFAULT_QUALITY_POLICY.degradationDurationMs).toBe(1000)
  })

  it('recovery window ≈ 120 frames @60fps (adaptive upgradeFrames)', () => {
    expect(DEFAULT_QUALITY_POLICY.recoveryDurationMs).toBe(2000)
  })

  it('recovery window > degradation window (hysteresis asymmetry)', () => {
    expect(DEFAULT_QUALITY_POLICY.recoveryDurationMs).toBeGreaterThan(
      DEFAULT_QUALITY_POLICY.degradationDurationMs,
    )
  })

  it('floors at "degraded" and caps at "nominal"', () => {
    expect(DEFAULT_QUALITY_POLICY.minimumQuality).toBe('degraded')
    expect(DEFAULT_QUALITY_POLICY.maximumQuality).toBe('nominal')
  })
})
