/**
 * M5-01 — Performance Budget Model (GAQ-06-01 §6/§7/§8).
 *
 * This module is the *data model* for the performance governance slice. It
 * defines the vocabulary (scope / window / priority / action / provenance), the
 * immutable {@link PerformanceBudget} shape, a scene-complexity grading model,
 * and pure functions that derive budgets from the *existing* tier configuration
 * (``getTierConfig``) rather than inventing a fifth constant table.
 *
 * Honesty rules baked into the types (GAQ-12-03 §8.7 / GAQ-06-06 §5.2):
 *  - `target` / `warningThreshold` / `hardLimit` are ALL optional. When a value
 *    has not been measured we simply DO NOT write it — we never fill a guessed
 *    number. Absence is the honest signal, not a fabricated threshold.
 *  - ``evaluateBudget`` distinguishes `not-measured` from `within`: an
 *    `Unavailable` observation must NEVER collapse into a green verdict.
 *  - ``PROVISIONAL_FRAME_BUDGETS`` are transcribed from the GAQ-06-01 §7.2
 *    *example* table and carry `provenance: 'estimated'` — not a single
 *    `'measured'` is emitted by this batch (nothing here is calibrated yet).
 *
 * spec↔code deviation (registered): the specs name `PerformanceBudget` /
 * `QualityLevel` / `MetricSample` but none existed in code before this slice
 * (`grep -rn "QualityLevel\|PerformanceBudget\|MetricSample" src` = 0). We
 * introduce them here; `BudgetProvenance` is intentionally *identical* to the
 * `Provenance` union already emitted by `src/benchmarks/render-path.bench.ts:37`
 * so the two do not drift. It is re-declared (not imported) because
 * `src/performance/` must not reference the `src/benchmarks/` whitelist at
 * runtime; the conformance suite reconciles the two vocabularies by literal.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`, so the 167-symbol
 * snapshot holds, and `src/performance/index.ts` stays byte-for-byte unchanged.
 */

import type { PerformanceTier } from './tier'
import { getTierConfig } from './tier'

/** Budget scope — GAQ-06-01 §6.2 (eight values). */
export type BudgetScope =
  'runtime' | 'pipeline' | 'layer' | 'scene' | 'frame' | 'renderer' | 'worker' | 'resource'

/** Measurement window type — GAQ-06-01 §6.2. */
export type BudgetWindowType = 'single' | 'rolling' | 'percentile'

/** Budget priority — GAQ-06-01 §6.2 (four values). */
export type BudgetPriority = 'critical' | 'high' | 'normal' | 'low'

/** Action taken when a budget is crossed — GAQ-06-01 §6 (:380-388). */
export type BudgetAction = 'observe' | 'warn' | 'degrade' | 'reject' | 'cancel'

/**
 * Provenance of a budget / metric value. Kept *identical* to
 * `src/benchmarks/render-path.bench.ts:37` `'measured' | 'estimated' | 'derived' | 'Unavailable'`
 * (see header note on why it is re-declared rather than imported).
 */
export type BudgetProvenance = 'measured' | 'estimated' | 'derived' | 'Unavailable'

/** A budget measurement window descriptor — GAQ-06-01 §6.2. Immutable. */
export interface BudgetWindow {
  readonly type: BudgetWindowType
  readonly durationMs?: number
  readonly percentile?: number
}

/**
 * A single performance budget — GAQ-06-01 §6.2. Immutable.
 *
 * `target` / `warningThreshold` / `hardLimit` are all optional ON PURPOSE: an
 * unmeasured axis records no number rather than a guess. `sourceRef` points to
 * the GAQ clause or an existing `perf-baseline.json` field path so every budget
 * is traceable to where its (optional) numbers came from.
 */
export interface PerformanceBudget {
  readonly budgetId: string
  readonly scope: BudgetScope
  readonly metric: string
  readonly target?: number
  readonly warningThreshold?: number
  readonly hardLimit?: number
  readonly unit: 'ms' | 'count' | 'bytes' | 'ratio' | 'fps'
  readonly window?: BudgetWindow
  readonly priority: BudgetPriority
  readonly action: BudgetAction
  readonly provenance: BudgetProvenance
  readonly sourceRef: string
}

/**
 * The canonical metric-id vocabulary. These 9 names are transcribed verbatim
 * from the metrics ALREADY emitted by `src/benchmarks/render-path.bench.ts:46-54`
 * (`gaq.<domain>.<metric>` naming per GAQ-06-02 §4.3). Production defines the
 * ids; the benchmarks reference them — never the reverse. The conformance suite
 * asserts the metric catalogue is a superset of this list to prevent a "fifth
 * drifting vocabulary" from silently growing.
 */
export const GAQ_METRIC_IDS: readonly string[] = [
  'gaq.runtime.initialization.duration',
  'gaq.scene.build.duration',
  'gaq.renderer.frame.cpu_duration',
  'gaq.renderer.frame.gpu_duration',
  'gaq.renderer.frame.interval',
  'gaq.renderer.frame.draw_call_count',
  'gaq.renderer.frame.shadow_op_count',
  'gaq.renderer.frame.point_allocation_count',
  'gaq.scene.layer_count',
]

/**
 * Derive budgets from the *existing* tier configuration (no new constant table).
 *
 * Every budget here is `provenance: 'derived'` because the numbers are a
 * mechanical projection of `getTierConfig(tier)` fields, not independently
 * measured thresholds. This intentionally does NOT fabricate `target` /
 * `warning` / `hard` triples: `hardLimit` equals the tier's own cap (that IS a
 * real structural limit of the config), while `target` is left unset unless the
 * tier config carries an explicit goal (`targetFps`).
 */
export function budgetsForTier(tier: PerformanceTier): readonly PerformanceBudget[] {
  const cfg = getTierConfig(tier)
  return [
    {
      budgetId: `frame.geometry-count.t${tier}`,
      scope: 'frame',
      metric: 'gaq.renderer.frame.geometry_count',
      hardLimit: cfg.maxGeometryCount,
      unit: 'count',
      priority: 'high',
      action: 'degrade',
      provenance: 'derived',
      sourceRef: `getTierConfig(${tier}).maxGeometryCount`,
    },
    {
      budgetId: `frame.target-fps.t${tier}`,
      scope: 'frame',
      metric: 'gaq.renderer.frame.interval',
      target: cfg.targetFps,
      unit: 'fps',
      window: { type: 'rolling', durationMs: 1000 },
      priority: 'critical',
      action: 'degrade',
      provenance: 'derived',
      sourceRef: `getTierConfig(${tier}).targetFps`,
    },
    {
      budgetId: `frame.geometry-segments.t${tier}`,
      scope: 'frame',
      metric: 'gaq.renderer.frame.segment_count',
      hardLimit: cfg.geometrySegments,
      unit: 'count',
      priority: 'normal',
      action: 'warn',
      provenance: 'derived',
      sourceRef: `getTierConfig(${tier}).geometrySegments`,
    },
    {
      budgetId: `renderer.max-dpr.t${tier}`,
      scope: 'renderer',
      metric: 'gaq.renderer.dpr',
      hardLimit: cfg.maxDpr,
      unit: 'ratio',
      priority: 'high',
      action: 'degrade',
      provenance: 'derived',
      sourceRef: `getTierConfig(${tier}).maxDpr`,
    },
  ]
}

/**
 * Scene complexity profile — GAQ-06-01 §8.2 (:469-491). Twelve optional counts;
 * estimate-only fields tolerate the `'Unavailable'` sentinel (unknown ≠ zero).
 */
export interface SceneComplexityProfile {
  readonly nodeCount?: number
  readonly geometryCount?: number
  readonly vertexCount?: number
  readonly indexCount?: number
  readonly pathCommandCount?: number
  readonly patternInstanceCount?: number
  readonly materialCount?: number
  readonly textureCount?: number
  readonly animatedNodeCount?: number
  readonly renderPassCount?: number
  readonly estimatedDrawCallCount?: number | 'Unavailable'
  readonly estimatedResourceBytes?: number | 'Unavailable'
}

/** Complexity grade — GAQ-06-01 §8.3 (:498-507). */
export type ComplexityGrade = 'C0' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5'

/**
 * A single complexity band boundary. §8.3 forbids grading on node count alone,
 * so a band compares three axes (nodeCount / drawCall / estimatedBytes) and the
 * profile qualifies for the band only when it stays at-or-below every axis cap.
 */
export interface ComplexityBand {
  readonly grade: ComplexityGrade
  readonly maxNodeCount: number
  readonly maxDrawCallCount: number
  readonly maxEstimatedBytes: number
}

/**
 * Default complexity bands (GAQ-06-01 §8.3 C0–C5). Monotonically increasing,
 * non-overlapping. These are *structural bands* used only to bucket a profile
 * into a grade; they are not performance thresholds and carry no measured claim.
 */
export const M5_COMPLEXITY_BANDS: readonly ComplexityBand[] = [
  { grade: 'C0', maxNodeCount: 50, maxDrawCallCount: 20, maxEstimatedBytes: 256 * 1024 },
  { grade: 'C1', maxNodeCount: 200, maxDrawCallCount: 100, maxEstimatedBytes: 1024 * 1024 },
  { grade: 'C2', maxNodeCount: 1000, maxDrawCallCount: 500, maxEstimatedBytes: 8 * 1024 * 1024 },
  { grade: 'C3', maxNodeCount: 5000, maxDrawCallCount: 2000, maxEstimatedBytes: 32 * 1024 * 1024 },
  {
    grade: 'C4',
    maxNodeCount: 20000,
    maxDrawCallCount: 10000,
    maxEstimatedBytes: 128 * 1024 * 1024,
  },
  {
    grade: 'C5',
    maxNodeCount: Number.POSITIVE_INFINITY,
    maxDrawCallCount: Number.POSITIVE_INFINITY,
    maxEstimatedBytes: Number.POSITIVE_INFINITY,
  },
]

/** Resolve `'Unavailable'`/undefined numeric axes down (unknown contributes 0). */
function axisOrZero(v: number | 'Unavailable' | undefined): number {
  return typeof v === 'number' ? v : 0
}

/**
 * Grade a scene profile against the bands (pure). Scans C0→C5 and returns the
 * first band whose caps are all >= the profile; C5 is unbounded so it is always
 * reachable. Uses three axes together, never node count alone (§8.3).
 */
export function gradeComplexity(
  profile: SceneComplexityProfile,
  bands: readonly ComplexityBand[] = M5_COMPLEXITY_BANDS,
): ComplexityGrade {
  const nodes = axisOrZero(profile.nodeCount)
  const draws = axisOrZero(profile.estimatedDrawCallCount)
  const bytes = axisOrZero(profile.estimatedResourceBytes)
  for (const band of bands) {
    if (
      nodes <= band.maxNodeCount &&
      draws <= band.maxDrawCallCount &&
      bytes <= band.maxEstimatedBytes
    ) {
      return band.grade
    }
  }
  // Unreachable with a well-formed band list (C5 is infinite); fall back to the
  // highest grade rather than throwing so grading is total.
  return bands[bands.length - 1]?.grade ?? 'C5'
}

/** Verdict state after evaluating a budget against an observation. */
export type BudgetVerdictState = 'within' | 'warning' | 'exceeded' | 'not-measured'

/** Machine-readable reason for a verdict (auditable, GAQ-06-06 §5.2 aligned). */
export type BudgetVerdictReason =
  'target-met' | 'warning-crossed' | 'hard-crossed' | 'no-threshold-declared' | 'unavailable-signal'

/** Result of evaluating a single budget. `observed`/`limit` omitted when n/a. */
export interface BudgetVerdict {
  readonly state: BudgetVerdictState
  readonly action: BudgetAction
  readonly reason: BudgetVerdictReason
  readonly observed?: number
  readonly limit?: number
}

/**
 * Evaluate a budget against an observation.
 *
 * Discipline (GAQ-06-06 §5.2 :264-275 — "Unknown must not be read as zero"):
 *  - `observed === 'Unavailable'` → `state: 'not-measured'`, `action: 'observe'`.
 *  - a budget that declares NO threshold → `not-measured` + `no-threshold-declared`.
 *  - over `hardLimit` → `exceeded`; else over `warningThreshold` (or over `target`
 *    when no warning is declared) → `warning`; else `within`.
 *  - exceeding `target` but NOT `hardLimit` must yield `warning`, never `exceeded`
 *    (§6.3 :342-344 — target and hard limit are separate axes).
 */
export function evaluateBudget(
  b: PerformanceBudget,
  observed: number | 'Unavailable',
): BudgetVerdict {
  if (observed === 'Unavailable') {
    return { state: 'not-measured', action: 'observe', reason: 'unavailable-signal' }
  }
  const hasHard = typeof b.hardLimit === 'number'
  const hasWarn = typeof b.warningThreshold === 'number'
  const hasTarget = typeof b.target === 'number'
  if (!hasHard && !hasWarn && !hasTarget) {
    return {
      state: 'not-measured',
      action: 'observe',
      reason: 'no-threshold-declared',
      observed,
    }
  }
  if (hasHard && observed > (b.hardLimit as number)) {
    return {
      state: 'exceeded',
      action: b.action,
      reason: 'hard-crossed',
      observed,
      limit: b.hardLimit,
    }
  }
  const warnBound = hasWarn
    ? (b.warningThreshold as number)
    : hasTarget
      ? (b.target as number)
      : undefined
  if (warnBound !== undefined && observed > warnBound) {
    return {
      state: 'warning',
      action: b.action === 'observe' ? 'warn' : b.action,
      reason: 'warning-crossed',
      observed,
      limit: warnBound,
    }
  }
  return { state: 'within', action: 'observe', reason: 'target-met', observed }
}

/**
 * Provisional frame-budget set — transcribed from the GAQ-06-01 §7.2 :394-422
 * *60fps allocation example*. Every entry is `provenance: 'estimated'` and its
 * `sourceRef` flags it as an uncalibrated example. **This batch emits zero
 * `'measured'` budgets**; `budgetIsCalibrated` returns false for all of them.
 */
export const PROVISIONAL_FRAME_BUDGETS: readonly PerformanceBudget[] = [
  {
    budgetId: 'frame.total.60fps',
    scope: 'frame',
    metric: 'gaq.renderer.frame.interval',
    target: 16.67,
    unit: 'ms',
    window: { type: 'rolling', durationMs: 1000 },
    priority: 'critical',
    action: 'degrade',
    provenance: 'estimated',
    sourceRef: 'GAQ-06-01 §7.2 (example table, uncalibrated)',
  },
  {
    budgetId: 'frame.scene-update.60fps',
    scope: 'frame',
    metric: 'gaq.runtime.frame.update_duration',
    target: 4,
    unit: 'ms',
    priority: 'high',
    action: 'warn',
    provenance: 'estimated',
    sourceRef: 'GAQ-06-01 §7.2 (example table, uncalibrated)',
  },
  {
    budgetId: 'frame.render-submit.60fps',
    scope: 'frame',
    metric: 'gaq.renderer.frame.cpu_duration',
    target: 8,
    unit: 'ms',
    priority: 'high',
    action: 'degrade',
    provenance: 'estimated',
    sourceRef: 'GAQ-06-01 §7.2 (example table, uncalibrated)',
  },
  {
    budgetId: 'frame.resource-prep.60fps',
    scope: 'frame',
    metric: 'gaq.resource.prep_duration',
    target: 2,
    unit: 'ms',
    priority: 'normal',
    action: 'observe',
    provenance: 'estimated',
    sourceRef: 'GAQ-06-01 §7.2 (example table, uncalibrated)',
  },
  {
    budgetId: 'frame.headroom.60fps',
    scope: 'frame',
    metric: 'gaq.renderer.frame.headroom_duration',
    target: 2.67,
    unit: 'ms',
    priority: 'low',
    action: 'observe',
    provenance: 'estimated',
    sourceRef: 'GAQ-06-01 §7.2 (example table, uncalibrated)',
  },
  {
    budgetId: 'frame.gpu-exec.60fps',
    scope: 'frame',
    metric: 'gaq.renderer.frame.gpu_duration',
    unit: 'ms',
    priority: 'high',
    action: 'observe',
    provenance: 'Unavailable',
    sourceRef: 'GAQ-06-01 §7.2 — GPU exec time unmeasurable in node (RSK-IMP-022)',
  },
]

/** True only for budgets backed by a real measurement (never estimated/derived). */
export function budgetIsCalibrated(b: PerformanceBudget): boolean {
  return b.provenance === 'measured'
}

/**
 * A budget hierarchy node — GAQ-06-01 §6.4. `children` are budgetIds whose
 * numeric caps must not exceed this node's `hardLimit` (a child budget may not
 * silently permit more work than its parent allows).
 */
export interface BudgetHierarchy {
  readonly rootId: string
  readonly parentOf: Readonly<Record<string, string | null>>
}

/**
 * Audit child-vs-parent budget inheritance. Returns the ids of any budget whose
 * `hardLimit` exceeds its parent's `hardLimit` (does not throw — the violations
 * are meant to be logged, GAQ-06-01 §6.4). Missing limits are skipped.
 */
export function assertBudgetInheritance(
  root: BudgetHierarchy,
  table: Readonly<Record<string, PerformanceBudget>>,
): readonly string[] {
  const violations: string[] = []
  for (const [id, parentId] of Object.entries(root.parentOf)) {
    if (parentId === null || parentId === undefined) continue
    const child = table[id]
    const parent = table[parentId]
    if (!child || !parent) continue
    if (
      typeof child.hardLimit === 'number' &&
      typeof parent.hardLimit === 'number' &&
      child.hardLimit > parent.hardLimit
    ) {
      violations.push(id)
    }
  }
  // The root id itself never violates (no parent); guard against a root id that
  // was declared as a child of a non-existent parent (dangling reference).
  if (!(root.rootId in table) && root.rootId in root.parentOf) {
    violations.push(root.rootId)
  }
  return violations
}
