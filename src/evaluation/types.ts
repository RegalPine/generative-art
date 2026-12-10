/**
 * M5-08 — Visual-quality evaluation type vocabulary (GAQ-11-01).
 *
 * This directory is a NEW module authorised by GAP-020 (`resolutionStrategy: new`).
 * It stands up the MINIMAL, honest evaluation kernel: the ten-dimension enum is
 * complete, but only five dimensions (VQ-01/02/03/04/05) have an objective, node-only
 * evaluator this slice. The remaining five are honest `not-verified` outcomes pointing
 * at deferred work packages (M7-10 reference dataset / expert review, M7-05 motion).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`; there is intentionally no
 * `index.ts` barrel here (avoids a zero-reference barrel, TD-005). Import the three
 * concrete files directly.
 *
 * Dependency discipline (locked by the Step-7 boundary test): only `import type` from
 * `../scene/*` (never a runtime value), reuse `parseHexColor` from `../material/color`,
 * and never reach into runtime / renderer / render-graph / worker / benchmarks.
 */

import type { SceneSnapshot } from '../scene/scene-snapshot'
import type { Seed } from '../core/seed'

/** The ten visual-quality dimensions (GAQ-11-01 §6.1). Enum completeness ≠ implementation. */
export type DimensionId =
  'VQ-01' | 'VQ-02' | 'VQ-03' | 'VQ-04' | 'VQ-05' | 'VQ-06' | 'VQ-07' | 'VQ-08' | 'VQ-09' | 'VQ-10'

/**
 * A dimension's outcome — GAQ-11-01 §6.3 (:419-430). "Not Applicable" is NOT a zero
 * score: the three states are kept separate so a missing dimension never drags the
 * composite average toward zero.
 */
export type DimensionOutcome =
  | { readonly state: 'scored'; readonly score: number; readonly confidence: number }
  | { readonly state: 'not-applicable'; readonly reason: string }
  | { readonly state: 'not-verified'; readonly blocker: string }

/** Evaluation target granularity — GAQ-11-01 §3.1 (L0–L4). */
export type TargetKind =
  'semantic-element' | 'visual-component' | 'scene' | 'artwork' | 'artwork-collection'

/** Metric polarity — GAQ-11-09 §6.4 (five directions; a raw number means nothing without one). */
export type MetricDirection =
  'higher-is-better' | 'lower-is-better' | 'target-range' | 'context-dependent' | 'diagnostic-only'

/** Evidence strength — GAQ-11-01 §8.1 (E0 weakest … E4 expert-verified). */
export type EvidenceClass = 'E0' | 'E1' | 'E2' | 'E3' | 'E4'

/** A single measurable signal feeding a dimension. */
export interface DimensionMetric {
  readonly id: string
  readonly value: number | null
  readonly direction: MetricDirection
  readonly unit: string
  readonly evidenceClass: EvidenceClass
}

/** A finding produced by an evaluator. Identity = (code, dimension, sortedTargets) — §8.3. */
export interface EvaluationFinding {
  readonly code: string
  readonly severity: 'info' | 'minor' | 'major' | 'critical'
  readonly dimension: DimensionId
  readonly detail: string
  readonly affectedTargetIds: readonly string[]
}

/** One dimension's full result. */
export interface DimensionResult {
  readonly dimension: DimensionId
  readonly outcome: DimensionOutcome
  readonly rationale: string
  readonly metrics: readonly DimensionMetric[]
  readonly findings: readonly EvaluationFinding[]
}

/**
 * Weighting profile — GAQ-11-09 §6.2 (:359-385). Weights MUST come from an explicit
 * profile, never be hidden inside an evaluator implementation.
 */
export interface EvaluationProfile {
  readonly profileId: string
  readonly weights: Readonly<Partial<Record<DimensionId, number>>>
  readonly enabled: readonly DimensionId[]
}

/** Dimensions the node kernel can compute this slice: exactly the five objective ones. */
export const DEFAULT_EVALUATION_PROFILE: EvaluationProfile = {
  profileId: 'm5-default-uncalibrated',
  // five equal weights, summing to 1 — each 0 < w ≤ 1.
  weights: { 'VQ-01': 0.2, 'VQ-02': 0.2, 'VQ-03': 0.2, 'VQ-04': 0.2, 'VQ-05': 0.2 },
  enabled: ['VQ-01', 'VQ-02', 'VQ-03', 'VQ-04', 'VQ-05'],
}

/** Input to an evaluation. `frames` is reserved for the deferred motion dimension (VQ-07). */
export interface EvaluationInput {
  readonly snapshot: SceneSnapshot
  readonly viewport: { readonly width: number; readonly height: number }
  readonly frames?: readonly SceneSnapshot[]
  readonly palette?: readonly string[]
  readonly seed: Seed
}

/**
 * A pluggable evaluator. The ONLY extension seam in this slice is a plain ARRAY of
 * these injected into `assessQuality` — no runtime plugin loader (rejected alternative).
 */
export interface DimensionEvaluator {
  readonly id: DimensionId
  evaluate(input: EvaluationInput): DimensionResult
}
