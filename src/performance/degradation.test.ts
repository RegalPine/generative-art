import { describe, expect, it } from 'vitest'
import {
  GOVERNED_TIER_PARAMETER,
  M5_DEGRADATION_TABLE,
  NON_DEGRADABLE_PARAMETERS,
  createAdaptiveGovernor,
  type LockSet,
} from './degradation'
import { DEFAULT_QUALITY_POLICY } from './quality-policy'
import { createManualClock } from './perf-clock'
import { computeFrameStats, type FrameStats } from './frame-stats'
import type { PerformanceTier } from './tier'

const cleanStats = (n = 60): FrameStats =>
  computeFrameStats(
    Array.from({ length: n }, () => 16.67),
    { targetFps: 60 },
  )
const criticalStats = (n = 60): FrameStats =>
  computeFrameStats(
    Array.from({ length: n }, () => 50),
    { targetFps: 60 },
  )

describe('M5_DEGRADATION_TABLE (§9.3) — table shape', () => {
  it('every step is within {-1, 0, 1} (single-step constraint, §7.3)', () => {
    for (const r of M5_DEGRADATION_TABLE) {
      expect([-1, 0, 1]).toContain(r.step)
    }
  })

  it('rule ids are unique', () => {
    const ids = M5_DEGRADATION_TABLE.map((r) => r.ruleId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('covers all five conditions', () => {
    const conds = new Set(M5_DEGRADATION_TABLE.map((r) => r.condition))
    for (const c of ['healthy', 'degraded', 'critical', 'recovering', 'unknown'] as const) {
      expect(conds.has(c)).toBe(true)
    }
  })
})

describe('decision table across PerfCondition × tier combos', () => {
  it('tier 0 never downgrades below 0 (critical at floor)', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 0, clock: m.clock })
    for (let i = 0; i < 200; i++) {
      m.advance(16)
      g.observe([], criticalStats())
    }
    expect(g.tier()).toBe(0)
  })

  it('sustained critical from tier 2 walks down one step at a time to 0', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 2, clock: m.clock })
    for (let i = 0; i < 400; i++) {
      m.advance(16)
      g.observe([], criticalStats())
    }
    expect(g.tier()).toBe(0)
    // No single event changed the tier by more than 1.
    for (const e of g.events()) {
      expect(Math.abs(e.toTier - e.fromTier)).toBeLessThanOrEqual(1)
    }
  })
})

describe('honesty: unknown causes no adjustment (§5.2)', () => {
  it('all-Unavailable evidence keeps the tier', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 2, clock: m.clock })
    let first = true
    for (let i = 0; i < 200; i++) {
      m.advance(16)
      const d = g.observe(
        [{ kind: 'dropped-ratio', value: 'Unavailable', confidence: 'unknown', at: m.current() }],
        null,
      )
      if (first) first = false
      expect(d.toTier ?? d.event.toTier).toBe(2)
      expect(d.event.toTier).toBe(2)
    }
    expect(g.tier()).toBe(2)
    expect(g.events().every((e) => e.toTier === e.fromTier)).toBe(true)
  })
})

describe('user lock (§8.1 + §11.4)', () => {
  const locked: LockSet = { isLocked: (id) => id === GOVERNED_TIER_PARAMETER }

  it('200 starving frames while locked → tier identity + skippedLocked + state "locked"', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 2, clock: m.clock, locks: locked })
    for (let i = 0; i < 200; i++) {
      m.advance(16)
      g.observe([], criticalStats())
    }
    expect(g.tier()).toBe(2)
    expect(g.state()).toBe('locked')
    const evs = g.events()
    expect(evs.every((e) => e.skippedLocked.length > 0)).toBe(true)
    expect(evs.every((e) => e.reason === 'locked-by-user')).toBe(true)
  })

  it('recovery never crosses the lock either', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 1, clock: m.clock, locks: locked })
    for (let i = 0; i < 300; i++) {
      m.advance(16)
      g.observe([], cleanStats())
    }
    expect(g.tier()).toBe(1)
    expect(g.state()).toBe('locked')
  })
})

describe('hysteresis (§8.3) — degrade and recover use separate windows', () => {
  it('per-frame alternation (healthy/degraded) causes ≤1 tier change over 500 frames', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({ initialTier: 2, clock: m.clock })
    let changes = 0
    let prevTier: PerformanceTier = 2
    for (let i = 0; i < 500; i++) {
      m.advance(16)
      // alternate clean (healthy) and critical (bad) every frame → no sustained window
      g.observe([], i % 2 === 0 ? criticalStats() : cleanStats())
      if (g.tier() !== prevTier) {
        changes++
        prevTier = g.tier()
      }
    }
    expect(changes).toBeLessThanOrEqual(1)
  })

  it('cooldown blocks an immediate reverse move', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({
      initialTier: 2,
      clock: m.clock,
      policy: { ...DEFAULT_QUALITY_POLICY, cooldownMs: 100000 }, // huge cooldown
    })
    // drive a downgrade
    for (let i = 0; i < 200; i++) {
      m.advance(16)
      g.observe([], criticalStats())
    }
    const tierAfterDown = g.tier()
    expect(tierAfterDown).toBeLessThan(2)
    // now feed long healthy stream — restore is blocked by cooldown
    for (let i = 0; i < 300; i++) {
      m.advance(16)
      g.observe([], cleanStats())
    }
    expect(g.tier()).toBe(tierAfterDown)
    const cooldownEvents = g.events().filter((e) => e.reason === 'cooldown')
    expect(cooldownEvents.length).toBeGreaterThan(0)
  })
})

describe('determinism — same clock schedule → identical event sequence', () => {
  it('two drives over 500 frames produce field-for-field equal events', () => {
    const drive = () => {
      const m = createManualClock(0)
      const g = createAdaptiveGovernor({ initialTier: 3, clock: m.clock })
      for (let i = 0; i < 500; i++) {
        m.advance(16)
        // deterministic condition sequence, no randomness
        const stats = i < 250 ? criticalStats() : cleanStats()
        g.observe(
          [{ kind: 'long-frame-count', value: i % 7, confidence: 'measured', at: m.current() }],
          stats,
        )
      }
      return g.events().map((e) => ({ ...e, inputs: e.inputs.length }))
    }
    expect(drive()).toEqual(drive())
  })
})

describe('NON_DEGRADABLE_PARAMETERS (§11.2)', () => {
  it('carries semantic / composition guards, is non-empty', () => {
    expect(NON_DEGRADABLE_PARAMETERS.length).toBeGreaterThan(0)
    expect(NON_DEGRADABLE_PARAMETERS).toContain('seed')
  })
})

describe('disabled policy', () => {
  it('never changes tier when policy.enabled is false', () => {
    const m = createManualClock(0)
    const g = createAdaptiveGovernor({
      initialTier: 2,
      clock: m.clock,
      policy: { ...DEFAULT_QUALITY_POLICY, enabled: false },
    })
    for (let i = 0; i < 200; i++) {
      m.advance(16)
      g.observe([], criticalStats())
    }
    expect(g.tier()).toBe(2)
    expect(g.state()).toBe('disabled')
  })
})
