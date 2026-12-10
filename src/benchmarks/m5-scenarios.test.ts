import { describe, it, expect } from 'vitest'
import {
  M5_SCENARIO_SET,
  M5_ENV_CONTRACT,
  collectableScenarios,
  scenariosByGrade,
  type StressDimension,
} from './m5-scenarios'
import { BENCH_SCENARIOS } from './fixtures'
import { listPresets } from '../preset/registry'
import type { ComplexityGrade } from '../performance/budget'

/**
 * M5-07 scenario-table guard. Pure structural / coverage assertions — no timing.
 */

const ALL_GRADES: readonly ComplexityGrade[] = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5']
const ALL_STRESS: readonly StressDimension[] = [
  'layer-count',
  'geometry',
  'pattern-density',
  'material',
  'motion',
  'composition-depth',
  'worker',
  'gpu',
]

describe('M5_SCENARIO_SET — composition', () => {
  it('恰好 10 项', () => {
    expect(M5_SCENARIO_SET.length).toBe(10)
  })
  it('id 唯一', () => {
    const ids = M5_SCENARIO_SET.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('覆盖 C0–C5 各 ≥1', () => {
    for (const g of ALL_GRADES) {
      expect(scenariosByGrade(g).length, `grade ${g}`).toBeGreaterThanOrEqual(1)
    }
  })
  it('覆盖 §11.3 八类 stressDimension 各 ≥1', () => {
    for (const d of ALL_STRESS) {
      expect(
        M5_SCENARIO_SET.filter((s) => s.stressDimension === d).length,
        `stress ${d}`,
      ).toBeGreaterThanOrEqual(1)
    }
  })
  it('所有 preset 存在于内置注册表 (不发明 preset)', () => {
    const known = new Set(listPresets())
    for (const s of M5_SCENARIO_SET) {
      expect(known.has(s.preset), `preset ${s.preset}`).toBe(true)
    }
  })
})

describe('M5_SCENARIO_SET — measurement boundary honesty', () => {
  it('collectableScenarios 恰 8 项 (过滤掉 worker/gpu)', () => {
    expect(collectableScenarios().length).toBe(8)
  })
  it('两个 not-verifiable 项均有非空 blockedReason', () => {
    const blocked = M5_SCENARIO_SET.filter((s) => s.measurable === 'not-verifiable')
    expect(blocked.length).toBe(2)
    for (const s of blocked) {
      expect(typeof s.blockedReason).toBe('string')
      expect((s.blockedReason ?? '').length).toBeGreaterThan(0)
    }
  })
  it('collectable 项不含 not-verifiable', () => {
    expect(collectableScenarios().some((s) => s.measurable === 'not-verifiable')).toBe(false)
  })
})

describe('M5_ENV_CONTRACT — fixed environment anchor', () => {
  it('rasterizationIncluded 恒 false (防误当 GPU 结论)', () => {
    expect(M5_ENV_CONTRACT.rasterizationIncluded).toBe(false)
    expect(M5_ENV_CONTRACT.node).toBe(true)
  })
})

describe('既有 baseline 硬锚保护', () => {
  it('fixtures.BENCH_SCENARIOS.length === 4 (未受 M5-07 影响)', () => {
    // render-path.baseline.test.ts:150 asserts results.length === 4 over BENCH_SCENARIOS.
    // M5-07 stands up a separate table, so this must remain exactly 4.
    expect(BENCH_SCENARIOS.length).toBe(4)
  })
})
