import { describe, expect, it } from 'vitest'
import { createSeed } from '../core/seed'
import { GAQ_METRIC_IDS } from './budget'
import { createManualClock } from './perf-clock'
import {
  M5_METRIC_CATALOGUE,
  M5_METRIC_NAMES,
  type MetricSample,
  type SamplingPolicy,
} from './metrics'
import { createCollector } from './metrics'

function sample(
  name: string,
  value: number | 'Unavailable',
  at = 0,
  critical?: boolean,
): MetricSample {
  return { name, value, at, provenance: 'measured', ...(critical ? { critical: true } : {}) }
}

describe('M5_METRIC_CATALOGUE — vocabulary superset of GAQ_METRIC_IDS', () => {
  it('is a superset of the 9 render-path ids (prevents drift)', () => {
    for (const id of GAQ_METRIC_IDS) expect(M5_METRIC_NAMES).toContain(id)
  })
  it('adds the frame-stat ids GAQ-06-01 §7.3 needs', () => {
    expect(M5_METRIC_NAMES).toContain('gaq.performance.frame.p95')
    expect(M5_METRIC_NAMES).toContain('gaq.performance.frame.dropped_ratio')
    expect(M5_METRIC_NAMES).toContain('gaq.performance.frame.long_count')
  })
  it('every definition has a name, unit, domain and type', () => {
    for (const d of M5_METRIC_CATALOGUE) {
      expect(d.name.length).toBeGreaterThan(0)
      expect(d.unit.length).toBeGreaterThan(0)
      expect(d.domain).toBeTruthy()
      expect(d.type).toBeTruthy()
    }
  })
  it('names are unique', () => {
    expect(new Set(M5_METRIC_NAMES).size).toBe(M5_METRIC_NAMES.length)
  })
})

describe('createCollector — always mode', () => {
  it('records every sample', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 10 }, clock, createSeed(1))
    for (let i = 0; i < 5; i++) c.record(sample('gaq.x', i, i))
    expect(c.snapshot()).toHaveLength(5)
    expect(c.droppedCount()).toBe(0)
  })
  it('snapshot preserves insertion order', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 10 }, clock, createSeed(1))
    c.record(sample('a', 1))
    c.record(sample('b', 2))
    expect(c.snapshot().map((s) => s.name)).toEqual(['a', 'b'])
  })
  it('snapshot returns a defensive copy', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 10 }, clock, createSeed(1))
    c.record(sample('a', 1))
    const snap = c.snapshot() as MetricSample[]
    snap.push(sample('b', 2))
    expect(c.snapshot()).toHaveLength(1)
  })
})

describe('createCollector — probabilistic sampling determinism', () => {
  it('same seed → identical accept sequence', () => {
    const policy: SamplingPolicy = { mode: 'probabilistic', probability: 0.5, maxBufferSize: 100 }
    const { clock } = createManualClock(0)
    const a = createCollector(policy, clock, createSeed(42))
    const b = createCollector(policy, createManualClock(0).clock, createSeed(42))
    for (let i = 0; i < 50; i++) {
      a.record(sample('m', i, i))
      b.record(sample('m', i, i))
    }
    expect(a.snapshot().map((s) => s.value)).toEqual(b.snapshot().map((s) => s.value))
  })
  it('probability 1 accepts all; probability 0 accepts none', () => {
    const { clock } = createManualClock(0)
    const full = createCollector(
      { mode: 'probabilistic', probability: 1, maxBufferSize: 100 },
      clock,
      createSeed(7),
    )
    const none = createCollector(
      { mode: 'probabilistic', probability: 0, maxBufferSize: 100 },
      clock,
      createSeed(7),
    )
    for (let i = 0; i < 20; i++) {
      full.record(sample('m', i))
      none.record(sample('m', i))
    }
    expect(full.snapshot()).toHaveLength(20)
    expect(none.snapshot()).toHaveLength(0)
  })
})

describe('createCollector — rate-limited sampling', () => {
  it('caps accepts per second under an advancing clock', () => {
    const m = createManualClock(0)
    const c = createCollector(
      { mode: 'rate-limited', maxSamplesPerSecond: 5, maxBufferSize: 100 },
      m.clock,
      createSeed(1),
    )
    for (let i = 0; i < 10; i++) c.record(sample('m', i, 0))
    expect(c.snapshot()).toHaveLength(5) // 10 attempts in one window → 5 kept
    m.advance(1000) // next window
    for (let i = 0; i < 10; i++) c.record(sample('m', i, 1000))
    expect(c.snapshot()).toHaveLength(10) // +5
  })
  it('accept sequence is deterministic given the clock schedule', () => {
    const build = () => {
      const m = createManualClock(0)
      const c = createCollector(
        { mode: 'rate-limited', maxSamplesPerSecond: 3, maxBufferSize: 100 },
        m.clock,
        createSeed(1),
      )
      const accepted: number[] = []
      for (let i = 0; i < 9; i++) {
        const before = c.snapshot().length
        c.record(sample('m', i, Math.floor(i / 3) * 1000))
        if (c.snapshot().length > before) accepted.push(i)
      }
      return accepted
    }
    expect(build()).toEqual(build())
  })
})

describe('createCollector — bounded buffer + drop counting (§7.4)', () => {
  it('buffer never exceeds maxBufferSize', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 4 }, clock, createSeed(1))
    for (let i = 0; i < 100; i++) c.record(sample('m', i))
    expect(c.snapshot().length).toBeLessThanOrEqual(4)
    expect(c.isFull()).toBe(true)
  })
  it('overflow increments droppedCount monotonically', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 2 }, clock, createSeed(1))
    c.record(sample('m', 1))
    c.record(sample('m', 2))
    const d0 = c.droppedCount()
    c.record(sample('m', 3))
    c.record(sample('m', 4))
    expect(c.droppedCount()).toBe(d0 + 2)
  })
  it('critical samples survive when the buffer is full of non-critical ones', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 3 }, clock, createSeed(1))
    c.record(sample('a', 1))
    c.record(sample('b', 2))
    c.record(sample('c', 3))
    c.record(sample('critical', 99, 0, true))
    const names = c.snapshot().map((s) => s.name)
    expect(names).toContain('critical')
    expect(names).not.toContain('a') // oldest non-critical evicted
  })
  it('isFull reflects the cap', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 1 }, clock, createSeed(1))
    expect(c.isFull()).toBe(false)
    c.record(sample('a', 1))
    expect(c.isFull()).toBe(true)
  })
})

describe('createCollector — session cap', () => {
  it('stops accepting past maxSessionDurationMs and counts the drop', () => {
    const m = createManualClock(0)
    const c = createCollector(
      { mode: 'always', maxBufferSize: 100, maxSessionDurationMs: 1000 },
      m.clock,
      createSeed(1),
    )
    c.record(sample('a', 1, 500))
    m.advance(2000)
    const before = c.droppedCount()
    c.record(sample('b', 2, 2500))
    expect(c.droppedCount()).toBe(before + 1)
    expect(c.snapshot().map((s) => s.name)).toEqual(['a'])
  })
})

describe('MetricSample — Unavailable is preserved, not coerced', () => {
  it('a sample carrying "Unavailable" round-trips unchanged', () => {
    const { clock } = createManualClock(0)
    const c = createCollector({ mode: 'always', maxBufferSize: 10 }, clock, createSeed(1))
    c.record(sample('gaq.renderer.frame.gpu_duration', 'Unavailable'))
    expect(c.snapshot()[0]?.value).toBe('Unavailable')
  })
})
