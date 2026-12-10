import { describe, expect, it } from 'vitest'
import {
  buildMemoryReport,
  checkAllocation,
  createMemoryBudget,
  probeGcCapability,
  type MemoryReading,
} from './memory'

const budget = {
  softLimitBytes: 100,
  hardLimitBytes: 1000,
  currentEstimatedBytes: 0,
  reservedBytes: 0,
}

describe('checkAllocation — six pressure tiers (§9.4)', () => {
  it('normal well under soft', () => {
    const r = checkAllocation(budget, 50, true)
    expect(r.pressure).toBe('normal')
    expect(r.verdict).toBe('accept')
    expect(r.admit).toBe(true)
  })
  it('near-soft at 0.9×soft', () => {
    expect(checkAllocation(budget, 95, true).pressure).toBe('near-soft')
  })
  it('exact soft is NOT over-soft (boundary)', () => {
    const r = checkAllocation(budget, 100, true)
    expect(r.pressure).not.toBe('over-soft')
    expect(r.verdict).toBe('accept')
  })
  it('over-soft above soft', () => {
    const r = checkAllocation(budget, 150, true)
    expect(r.pressure).toBe('over-soft')
    expect(r.verdict).toBe('warn-soft')
    expect(r.admit).toBe(true)
  })
  it('near-hard just below hard', () => {
    expect(checkAllocation(budget, 950, true).pressure).toBe('near-hard')
  })
  it('exact hard still admits (boundary)', () => {
    expect(checkAllocation(budget, 1000, true).admit).toBe(true)
  })
  it('over hard → reject + admit false (§9.4 no silent failure)', () => {
    // existing usage pushes the total past hard, but the request itself could fit
    // in an emptied budget → over-hard (recoverable), not unrecoverable.
    const r = checkAllocation({ ...budget, currentEstimatedBytes: 800 }, 300, true)
    expect(r.pressure).toBe('over-hard')
    expect(r.verdict).toBe('reject-hard')
    expect(r.admit).toBe(false)
  })
  it('unrecoverable when a single request exceeds hard', () => {
    const r = checkAllocation(budget, 2000, true)
    expect(r.pressure).toBe('unrecoverable')
    expect(r.admit).toBe(false)
  })
  it('unaccounted (estimated=false) is refused, never silent', () => {
    const r = checkAllocation(budget, 10, false)
    expect(r.verdict).toBe('reject-unaccounted')
    expect(r.admit).toBe(false)
  })
})

describe('createMemoryBudget — idempotent reservations (§9.5)', () => {
  it('reserve then release returns reservedBytes to 0', () => {
    const acct = createMemoryBudget({
      budgetId: 'b',
      scope: 'gpu',
      softLimitBytes: 100,
      hardLimitBytes: 1000,
    })
    const r = acct.reserve('r1', 60)
    expect(acct.snapshot().reservedBytes).toBe(60)
    r.release()
    expect(acct.snapshot().reservedBytes).toBe(0)
  })
  it('double release never drives reservedBytes negative', () => {
    const acct = createMemoryBudget({
      budgetId: 'b',
      scope: 'gpu',
      softLimitBytes: 100,
      hardLimitBytes: 1000,
    })
    const r = acct.reserve('r1', 60)
    r.release()
    r.release()
    expect(acct.snapshot().reservedBytes).toBe(0)
  })
  it('commit(actual < reserved) refunds the difference', () => {
    const acct = createMemoryBudget({
      budgetId: 'b',
      scope: 'cache',
      softLimitBytes: 1000,
      hardLimitBytes: 2000,
    })
    const r = acct.reserve('r1', 200)
    r.commit(120)
    const snap = acct.snapshot()
    expect(snap.currentEstimatedBytes).toBe(120)
    expect(snap.reservedBytes).toBe(0)
  })
  it('snapshot returns a fresh object each call (immutable view)', () => {
    const acct = createMemoryBudget({
      budgetId: 'b',
      scope: 'cache',
      softLimitBytes: 100,
      hardLimitBytes: 1000,
    })
    const a = acct.snapshot()
    const b = acct.snapshot()
    expect(a).not.toBe(b)
    expect(a).toEqual(b)
  })
})

describe('probeGcCapability + buildMemoryReport — GAP-048 honesty', () => {
  it('empty host → exposeGc false, collect null', () => {
    const cap = probeGcCapability({})
    expect(cap.exposeGc).toBe(false)
    expect(cap.collect).toBeNull()
  })
  it('host with gc → exposeGc true, collect wired', () => {
    let called = 0
    const cap = probeGcCapability({ gc: () => called++ })
    expect(cap.exposeGc).toBe(true)
    cap.collect?.()
    expect(called).toBe(1)
  })
  it('no GC → report not-verified with liveBytes Unavailable (no fake PASS)', () => {
    const before: MemoryReading = { domain: 'js-heap', bytes: 1000, provenance: 'estimated' }
    const after: MemoryReading = { domain: 'js-heap', bytes: 1500, provenance: 'estimated' }
    const report = buildMemoryReport({ before, after, gc: probeGcCapability({}) })
    expect(report.state).toBe('not-verified')
    expect(report.liveBytes).toBe('Unavailable')
    expect(report.gcAvailable).toBe(false)
    // the delta trend is preserved but never laundered into "live bytes"
    expect(report.allocationDeltaBytes).toBe(500)
  })
  it('WITH GC → measured state, liveBytes is a number (no silent downgrade)', () => {
    const after: MemoryReading = { domain: 'js-heap', bytes: 800, provenance: 'measured' }
    const report = buildMemoryReport({ after, gc: probeGcCapability({ gc: () => {} }) })
    expect(report.state).toBe('measured')
    expect(report.liveBytes).toBe(800)
  })
  it('estimated → measured upgrade requires a real GC (never implicit)', () => {
    const noGc = buildMemoryReport({
      after: { domain: 'js-heap', bytes: 10, provenance: 'estimated' },
      gc: probeGcCapability({}),
    })
    expect(noGc.state).toBe('not-verified')
  })
})
