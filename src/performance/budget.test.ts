/**
 * M5-01 — budget model unit tests (node, pure logic).
 *
 * These lock: the derived-from-tier budgets (and the GAP-013 contradiction that
 * tier0's real geometry cap is 50, NOT the 1000 `runtime.ts:207` currently
 * hardcodes), the target/warning/hard separation, the honest `not-measured`
 * verdict for `Unavailable` observations, complexity grading on three axes, and
 * the "no measured provisional budget" honesty red line.
 */

import { describe, expect, it } from 'vitest'
import {
  GAQ_METRIC_IDS,
  M5_COMPLEXITY_BANDS,
  PROVISIONAL_FRAME_BUDGETS,
  assertBudgetInheritance,
  budgetIsCalibrated,
  budgetsForTier,
  evaluateBudget,
  gradeComplexity,
  type BudgetHierarchy,
  type PerformanceBudget,
} from './budget'

describe('budgetsForTier — derived from getTierConfig (no 5th constant table)', () => {
  it('tier0 geometry cap = 50 (anchors tier.ts:37)', () => {
    const b = budgetsForTier(0).find((x) => x.metric === 'gaq.renderer.frame.geometry_count')
    expect(b?.hardLimit).toBe(50)
  })

  it('tier2 geometry cap = 1000 (anchors tier.ts:67)', () => {
    const b = budgetsForTier(2).find((x) => x.metric === 'gaq.renderer.frame.geometry_count')
    expect(b?.hardLimit).toBe(1000)
  })

  it('GAP-013: tier0 has NO budget with hardLimit 1000 (1000 belongs to tier2)', () => {
    // runtime.ts:207 hardcodes { tier: 0, maxGeometryCount: 1000 } — this proves
    // that pairing is inconsistent with the tier config the kernel derives from.
    const tier0 = budgetsForTier(0)
    expect(tier0.some((x) => x.hardLimit === 1000)).toBe(false)
  })

  it('every derived budget carries provenance "derived" and a sourceRef', () => {
    for (const b of budgetsForTier(3)) {
      expect(b.provenance).toBe('derived')
      expect(b.sourceRef.length).toBeGreaterThan(0)
    }
  })
})

describe('PerformanceBudget §6.3 — target / warning / hard separation', () => {
  const all = [0, 1, 2, 3].flatMap((t) => budgetsForTier(t as 0 | 1 | 2 | 3))

  it('no budget sets target === hardLimit on the same axis', () => {
    for (const b of all) {
      if (typeof b.target === 'number' && typeof b.hardLimit === 'number') {
        expect(b.target).not.toBe(b.hardLimit)
      }
    }
  })

  it('declared thresholds are monotonic: target < warning <= hard', () => {
    for (const b of all) {
      const { target, warningThreshold, hardLimit } = b
      if (typeof warningThreshold === 'number' && typeof hardLimit === 'number') {
        expect(warningThreshold).toBeLessThanOrEqual(hardLimit)
      }
      if (typeof target === 'number' && typeof warningThreshold === 'number') {
        expect(target).toBeLessThanOrEqual(warningThreshold)
      }
    }
  })
})

describe('evaluateBudget — five states + Unavailable honesty', () => {
  const budget: PerformanceBudget = {
    budgetId: 't',
    scope: 'frame',
    metric: 'gaq.renderer.frame.cpu_duration',
    target: 8,
    warningThreshold: 12,
    hardLimit: 16,
    unit: 'ms',
    priority: 'high',
    action: 'degrade',
    provenance: 'estimated',
    sourceRef: 'test',
  }

  it("Unavailable observation → 'not-measured' + 'observe' (never 'within')", () => {
    const v = evaluateBudget(budget, 'Unavailable')
    expect(v.state).toBe('not-measured')
    expect(v.action).toBe('observe')
    expect(v.reason).toBe('unavailable-signal')
  })

  it('within target → "within" + "target-met"', () => {
    expect(evaluateBudget(budget, 5).state).toBe('within')
  })

  it('over target but under hard → "warning", NOT "exceeded" (§6.3 :342-344)', () => {
    const v = evaluateBudget(budget, 14)
    expect(v.state).toBe('warning')
    expect(v.reason).toBe('warning-crossed')
  })

  it('over hard → "exceeded" + budget action preserved', () => {
    const v = evaluateBudget(budget, 20)
    expect(v.state).toBe('exceeded')
    expect(v.action).toBe('degrade')
    expect(v.limit).toBe(16)
  })

  it('budget declaring no threshold → "not-measured" + "no-threshold-declared"', () => {
    const bare: PerformanceBudget = {
      budgetId: 'bare',
      scope: 'frame',
      metric: 'gaq.x',
      unit: 'count',
      priority: 'low',
      action: 'observe',
      provenance: 'estimated',
      sourceRef: 'test',
    }
    const v = evaluateBudget(bare, 999)
    expect(v.state).toBe('not-measured')
    expect(v.reason).toBe('no-threshold-declared')
  })
})

describe('PROVISIONAL_FRAME_BUDGETS — honesty red line', () => {
  it('not a single budget is "measured"', () => {
    expect(PROVISIONAL_FRAME_BUDGETS.every((b) => b.provenance !== 'measured')).toBe(true)
  })

  it('budgetIsCalibrated is false for every provisional entry', () => {
    expect(PROVISIONAL_FRAME_BUDGETS.every((b) => budgetIsCalibrated(b) === false)).toBe(true)
  })

  it('the GPU-exec entry is explicitly Unavailable (unmeasurable in node)', () => {
    const gpu = PROVISIONAL_FRAME_BUDGETS.find(
      (b) => b.metric === 'gaq.renderer.frame.gpu_duration',
    )
    expect(gpu?.provenance).toBe('Unavailable')
  })
})

describe('gradeComplexity — three axes, never node count alone (§8.3)', () => {
  it('tiny profile → C0', () => {
    expect(gradeComplexity({ nodeCount: 10 })).toBe('C0')
  })

  it('exact C0 upper bound is inclusive', () => {
    expect(
      gradeComplexity({
        nodeCount: 50,
        estimatedDrawCallCount: 20,
        estimatedResourceBytes: 256 * 1024,
      }),
    ).toBe('C0')
  })

  it('one node over C0 cap bumps to C1', () => {
    expect(gradeComplexity({ nodeCount: 51 })).toBe('C1')
  })

  it('draw-call axis can independently raise the grade even with few nodes', () => {
    // 10 nodes but 600 draw calls exceeds C0/C1/C2 draw caps → lands in C3
    expect(gradeComplexity({ nodeCount: 10, estimatedDrawCallCount: 600 })).toBe('C3')
  })

  it('unbounded profile → C5', () => {
    expect(gradeComplexity({ nodeCount: Infinity })).toBe('C5')
  })

  it('bands are monotonic non-decreasing and non-overlapping', () => {
    for (let i = 1; i < M5_COMPLEXITY_BANDS.length; i++) {
      const prev = M5_COMPLEXITY_BANDS[i - 1] as (typeof M5_COMPLEXITY_BANDS)[number]
      const cur = M5_COMPLEXITY_BANDS[i] as (typeof M5_COMPLEXITY_BANDS)[number]
      expect(cur.maxNodeCount).toBeGreaterThan(prev.maxNodeCount)
      expect(cur.maxDrawCallCount).toBeGreaterThanOrEqual(prev.maxDrawCallCount)
      expect(cur.maxEstimatedBytes).toBeGreaterThanOrEqual(prev.maxEstimatedBytes)
    }
  })
})

describe('assertBudgetInheritance — child may not exceed parent (§6.4)', () => {
  const table: Record<string, PerformanceBudget> = {
    root: {
      budgetId: 'root',
      scope: 'scene',
      metric: 'gaq.scene.total',
      hardLimit: 100,
      unit: 'count',
      priority: 'critical',
      action: 'reject',
      provenance: 'derived',
      sourceRef: 'test',
    },
    okChild: {
      budgetId: 'okChild',
      scope: 'layer',
      metric: 'gaq.layer',
      hardLimit: 50,
      unit: 'count',
      priority: 'high',
      action: 'degrade',
      provenance: 'derived',
      sourceRef: 'test',
    },
    badChild: {
      budgetId: 'badChild',
      scope: 'layer',
      metric: 'gaq.layer2',
      hardLimit: 500,
      unit: 'count',
      priority: 'high',
      action: 'degrade',
      provenance: 'derived',
      sourceRef: 'test',
    },
  }
  const hierarchy: BudgetHierarchy = {
    rootId: 'root',
    parentOf: { root: null, okChild: 'root', badChild: 'root' },
  }

  it('returns only the offending child id', () => {
    expect(assertBudgetInheritance(hierarchy, table)).toEqual(['badChild'])
  })

  it('well-formed tree yields no violations', () => {
    const clean: Record<string, PerformanceBudget> = {
      root: table.root as PerformanceBudget,
      okChild: table.okChild as PerformanceBudget,
    }
    expect(
      assertBudgetInheritance({ rootId: 'root', parentOf: { root: null, okChild: 'root' } }, clean),
    ).toEqual([])
  })
})

describe('GAQ_METRIC_IDS — canonical vocabulary', () => {
  it('holds the 9 render-path.bench emitted ids', () => {
    expect(GAQ_METRIC_IDS).toHaveLength(9)
    expect(GAQ_METRIC_IDS).toContain('gaq.renderer.frame.cpu_duration')
    expect(GAQ_METRIC_IDS).toContain('gaq.renderer.frame.gpu_duration')
    expect(GAQ_METRIC_IDS).toContain('gaq.scene.layer_count')
  })
})
