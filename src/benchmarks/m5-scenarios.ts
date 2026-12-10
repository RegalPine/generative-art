/**
 * M5-07 — Fixed benchmark scenario set (GAQ-06-01 §8.3 C0–C5, IMPLEMENTATION_PLAN §11.3).
 *
 * This is a SEPARATE table from `fixtures.ts:BENCH_SCENARIOS`. The existing
 * baseline hard-anchor `render-path.baseline.test.ts` asserts `results.length === 4`
 * over `BENCH_SCENARIOS`, so M5-07 MUST NOT append to it — instead we stand up a
 * 10-scenario table here and emit it under a coexisting schema (`gaq.perf-baseline/2`).
 *
 * Measurement boundary is explicit per scenario (G5 pass condition: "CPU/GPU/memory
 * metrics carry a clear measurement boundary"). The two scenarios that need a real
 * Worker pool / GPU rasterization context are honestly marked `not-verifiable` —
 * node produces NO numbers for them, we do not fake a measurement (RSK-IMP-022 /
 * GAQ-06-01 §5.3).
 *
 * Lives under `src/benchmarks/` (the NON_PROD whitelist), so referencing production
 * types and the shared fixed-environment constants is allowed here.
 */

import type { ComplexityGrade } from '../performance/budget'
import { BENCH_FRAMES, BENCH_VIEWPORT, FIXED_SEED } from './fixtures'

/** The eight stress dimensions GAQ-06-01 §8.3 / §11.3 asks a scenario set to expose. */
export type StressDimension =
  | 'layer-count'
  | 'geometry'
  | 'pattern-density'
  | 'material'
  | 'motion'
  | 'composition-depth'
  | 'worker'
  | 'gpu'

/** Whether node can honestly produce a number for this scenario. */
export type Measurability =
  /** CPU-side command-submission cost is collectable in node (stub context). */
  | 'node-cpu'
  /** Only structural facts (node/geometry counts) are collectable, not timing. */
  | 'node-structural'
  /** Requires a real Worker/GPU context — NOT collectable in node; no number produced. */
  | 'not-verifiable'

/** A single M5-07 benchmark scenario definition. */
export interface M5PerfScenario {
  readonly id: string
  readonly title: string
  /** C0–C5 complexity band (reused from `budget.ts`, not re-defined). */
  readonly complexityClass: ComplexityGrade
  /** MUST reference an existing built-in preset id (no invented presets). */
  readonly preset: string
  readonly configOverrides: Readonly<Record<string, number | boolean | string>>
  readonly stressDimension: StressDimension
  readonly expectedSceneFacts: {
    readonly layers?: number
    readonly geometryCount?: number
    readonly vertexCount?: number
  }
  readonly measurable: Measurability
  /** Required (non-empty) whenever `measurable === 'not-verifiable'`. */
  readonly blockedReason?: string
}

/**
 * Shared fixed environment — reuses the M0 constants rather than introducing a
 * second set (PGOV-022). `rasterizationIncluded: false` is the honest boundary:
 * stub contexts are no-op, so CPU timings are command-submission only, never GPU.
 */
export const M5_ENV_CONTRACT: {
  readonly node: true
  readonly seed: typeof FIXED_SEED
  readonly viewport: typeof BENCH_VIEWPORT
  readonly frames: typeof BENCH_FRAMES
  readonly rasterizationIncluded: false
} = {
  node: true,
  seed: FIXED_SEED,
  viewport: BENCH_VIEWPORT,
  frames: BENCH_FRAMES,
  rasterizationIncluded: false,
}

/**
 * The 10-scenario set (§11.3 named list). Every stress dimension is covered by at
 * least one scenario; every complexity band C0–C5 is represented. `preset` values
 * are drawn from the real built-in registry (`src/preset/built-in.ts`).
 */
export const M5_SCENARIO_SET: readonly M5PerfScenario[] = [
  {
    id: 'small-scene',
    title: '最小场景 (baseline)',
    complexityClass: 'C0',
    preset: 'flow',
    configOverrides: {},
    stressDimension: 'composition-depth',
    expectedSceneFacts: { layers: 4 },
    measurable: 'node-structural',
  },
  {
    id: 'high-motion',
    title: '高运动密度',
    complexityClass: 'C1',
    preset: 'organic',
    configOverrides: {},
    stressDimension: 'motion',
    expectedSceneFacts: { layers: 8 },
    measurable: 'node-cpu',
  },
  {
    id: 'medium-scene',
    title: '中等场景',
    complexityClass: 'C2',
    preset: 'wave',
    configOverrides: {},
    stressDimension: 'layer-count',
    expectedSceneFacts: { layers: 12 },
    measurable: 'node-cpu',
  },
  {
    id: 'high-pattern',
    title: '高图案密度',
    complexityClass: 'C3',
    preset: 'moire',
    configOverrides: {},
    stressDimension: 'pattern-density',
    expectedSceneFacts: { geometryCount: 200 },
    measurable: 'node-cpu',
  },
  {
    id: 'high-material',
    title: '高材质开销',
    complexityClass: 'C3',
    preset: 'atmosphere',
    configOverrides: {},
    stressDimension: 'material',
    expectedSceneFacts: { layers: 16 },
    measurable: 'node-structural',
  },
  {
    id: 'multi-layer',
    title: '多层组合深度',
    complexityClass: 'C3',
    preset: 'orbital',
    configOverrides: {},
    stressDimension: 'composition-depth',
    expectedSceneFacts: { layers: 7 },
    measurable: 'node-cpu',
  },
  {
    id: 'high-geometry',
    title: '高几何负载',
    complexityClass: 'C4',
    preset: 'hilbert',
    configOverrides: {},
    stressDimension: 'geometry',
    expectedSceneFacts: { geometryCount: 500, vertexCount: 10000 },
    measurable: 'node-cpu',
  },
  {
    id: 'large-scene',
    title: '大规模场景',
    complexityClass: 'C4',
    preset: 'mesh',
    configOverrides: {},
    stressDimension: 'layer-count',
    expectedSceneFacts: { layers: 20 },
    measurable: 'node-cpu',
  },
  {
    id: 'worker-intensive',
    title: 'Worker 密集 (不可测)',
    complexityClass: 'C5',
    preset: 'dragon',
    configOverrides: {},
    stressDimension: 'worker',
    expectedSceneFacts: {},
    measurable: 'not-verifiable',
    blockedReason:
      'node 无 Worker 上下文;Worker 卸载的真实收益须浏览器 E4 度量(RSK-IMP-022 / GAQ-06-01 §5.3),本批不产数字、不假测',
  },
  {
    id: 'gpu-intensive',
    title: 'GPU 密集 (不可测)',
    complexityClass: 'C5',
    preset: 'torusknot',
    configOverrides: {},
    stressDimension: 'gpu',
    expectedSceneFacts: {},
    measurable: 'not-verifiable',
    blockedReason:
      'node 无 GPU 上下文;光栅化成本不可测,且合批/实例化优化被 check-forbidden 硬禁 + 后端 M3-03/04 未交付(RSK-IMP-022 / GAQ-06-01 §5.3),本批不产数字',
  },
]

/** All scenarios in one complexity band. */
export function scenariosByGrade(grade: ComplexityGrade): readonly M5PerfScenario[] {
  return M5_SCENARIO_SET.filter((s) => s.complexityClass === grade)
}

/** The subset that node can honestly collect (drops `not-verifiable` scenarios). */
export function collectableScenarios(): readonly M5PerfScenario[] {
  return M5_SCENARIO_SET.filter((s) => s.measurable !== 'not-verifiable')
}
