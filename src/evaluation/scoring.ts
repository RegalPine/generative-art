/**
 * M5-09 — Composite scoring kernel (GAQ-11-09).
 *
 * Three invariants this file exists to enforce (each has a dedicated regression test):
 *  1. §6.5  Score / Confidence / Coverage are SEPARATE axes. Confidence NEVER
 *     multiplies into `score`; coverage only decides whether a score is admitted at
 *     all (null below threshold), never scales its magnitude.
 *  2. §6.2  The composite is a weighted mean over `enabled ∩ scored` ONLY; a missing
 *     (not-applicable / not-verified) dimension is re-normalised out, NEVER imputed as 0.
 *  3. §7.4 / §11.4  A `critical` finding sets `gate: 'fail'` but the numeric `score`
 *     is PRESERVED (not zeroed). Gate and score are independent judgements — the gate
 *     must not swallow the score, and the score must not override the gate.
 *
 * The 0–100 band below is UNCALIBRATED (`calibration: 'uncalibrated'` is a literal type
 * so no caller can mistake it for a validated aesthetic standard).
 */

import type {
  DimensionId,
  DimensionResult,
  EvaluationFinding,
  EvaluationInput,
  EvaluationProfile,
  TargetKind,
} from './types'

/** Coverage bundle — GAQ-11-09 §6.6 (:432-442), transcribed. */
export interface EvaluationCoverage {
  readonly applicableDimensions: number
  readonly evaluatedDimensions: number
  readonly skippedDimensions: number
  readonly failedDimensions: number
  readonly coverageRatio: number
  readonly missingDimensions: readonly DimensionId[]
}

/** Quality gate — separate from the numeric score (§7.4). */
export type QualityGate = 'pass' | 'warn' | 'fail' | 'inconclusive'

/** Uncalibrated band — GAQ-11-09 §6.3 five levels. */
export type Band = 'excellent' | 'good' | 'acceptable' | 'needs-improvement' | 'poor'

/** The full assessment record. */
export interface QualityAssessment {
  readonly evaluationId: string
  readonly target: {
    readonly type: TargetKind
    readonly targetId: string
    readonly sceneSnapshotId: string
  }
  readonly score: number | null
  readonly band: Band | null
  readonly calibration: 'uncalibrated'
  readonly confidence: number
  readonly coverage: EvaluationCoverage
  readonly gate: QualityGate
  readonly findings: readonly EvaluationFinding[]
  readonly recommendations: readonly string[]
  readonly limitations: readonly string[]
}

/** Minimum share of enabled dimensions that must be scored for a number to be admitted. */
const MIN_COVERAGE_RATIO = 0.4

/** §6.3 boundaries: ≥90 excellent / ≥75 good / ≥60 acceptable / ≥40 needs-improvement / else poor. */
export function bandOf(score: number): Band {
  if (score >= 90) return 'excellent'
  if (score >= 75) return 'good'
  if (score >= 60) return 'acceptable'
  if (score >= 40) return 'needs-improvement'
  return 'poor'
}

export interface CompositeResult {
  readonly score: number | null
  readonly excluded: readonly { id: DimensionId; reason: 'not-applicable' | 'not-verified' }[]
  readonly normalizedWeights: Readonly<Partial<Record<DimensionId, number>>>
}

/**
 * Weighted mean over `enabled ∩ scored`. A dimension outside the intersection is
 * EXCLUDED and its weight re-distributed — never counted as zero (§6.2).
 */
export function compositeScore(
  results: readonly DimensionResult[],
  profile: EvaluationProfile,
): CompositeResult {
  const byId = new Map(results.map((r) => [r.dimension, r]))
  const excluded: { id: DimensionId; reason: 'not-applicable' | 'not-verified' }[] = []
  let weightSum = 0
  let acc = 0
  const usedWeights: Partial<Record<DimensionId, number>> = {}

  for (const id of profile.enabled) {
    const r = byId.get(id)
    const w = profile.weights[id] ?? 0
    if (!r || r.outcome.state !== 'scored' || w <= 0) {
      if (r && r.outcome.state !== 'scored') {
        excluded.push({
          id,
          reason: r.outcome.state === 'not-applicable' ? 'not-applicable' : 'not-verified',
        })
      }
      continue
    }
    weightSum += w
    acc += w * r.outcome.score
    usedWeights[id] = w
  }

  if (weightSum === 0) {
    return { score: null, excluded, normalizedWeights: {} }
  }
  // re-normalise so the composite stays on the 0–100 scale despite excluded dims.
  const normalized: Partial<Record<DimensionId, number>> = {}
  for (const [id, w] of Object.entries(usedWeights)) normalized[id as DimensionId] = w / weightSum
  return { score: Math.round(acc / weightSum), excluded, normalizedWeights: normalized }
}

/** Build the coverage bundle for the enabled set. */
export function coverageOf(
  results: readonly DimensionResult[],
  profile: EvaluationProfile,
): EvaluationCoverage {
  const byId = new Map(results.map((r) => [r.dimension, r]))
  let applicable = 0
  let evaluated = 0
  let skipped = 0
  let failed = 0
  const missing: DimensionId[] = []
  for (const id of profile.enabled) {
    const r = byId.get(id)
    if (!r || r.outcome.state === 'not-applicable') {
      skipped += 1
      missing.push(id)
      continue
    }
    applicable += 1
    if (r.outcome.state === 'scored') evaluated += 1
    else if (r.outcome.state === 'not-verified') {
      failed += 1
      missing.push(id)
    }
  }
  const denom = profile.enabled.length || 1
  return {
    applicableDimensions: applicable,
    evaluatedDimensions: evaluated,
    skippedDimensions: skipped,
    failedDimensions: failed,
    coverageRatio: evaluated / denom,
    missingDimensions: missing,
  }
}

/** §8.3 finding identity = (code, dimension, sorted target ids). Dedup across results. */
export function aggregateFindings(
  results: readonly DimensionResult[],
): readonly EvaluationFinding[] {
  const seen = new Set<string>()
  const out: EvaluationFinding[] = []
  for (const r of results) {
    for (const f of r.findings) {
      const key = `${f.code}|${f.dimension}|${[...f.affectedTargetIds].sort().join(',')}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(f)
    }
  }
  return out
}

/**
 * Confidence aggregates the per-dimension confidence and grows with coverage — but is
 * kept INDEPENDENT of `score` (§6.5). Changing confidence never changes the score value.
 */
function confidenceOf(results: readonly DimensionResult[], coverage: EvaluationCoverage): number {
  const scored = results.filter((r) => r.outcome.state === 'scored')
  const base =
    scored.length === 0
      ? 0
      : mean(scored.map((r) => (r.outcome.state === 'scored' ? r.outcome.confidence : 0)))
  return Math.round(clamp01(base * (0.5 + 0.5 * coverage.coverageRatio)) * 100) / 100
}

function mean(xs: readonly number[]): number {
  if (xs.length === 0) return 0
  let s = 0
  for (const x of xs) s += x
  return s / xs.length
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

/**
 * Run the full chain: evaluate → composite → coverage → gate. Score, confidence and
 * coverage are computed on SEPARATE axes; the gate reflects findings, not the number.
 */
export function assessQuality(
  input: EvaluationInput,
  evaluators: readonly { evaluate(i: EvaluationInput): DimensionResult }[],
  profile: EvaluationProfile,
): QualityAssessment {
  const results = evaluators.map((e) => e.evaluate(input))
  const composite = compositeScore(results, profile)
  const coverage = coverageOf(results, profile)
  const findings = aggregateFindings(results)

  const limitations: string[] = [
    'band 边界未经真实基准校准,不视为已验证的通用审美标准(GAQ-11-09 §6.3)',
    '仅 5/10 维度可客观计算;VQ-06/07/08/09/10 not-verified',
  ]
  for (const m of coverage.missingDimensions)
    limitations.push(`维度 ${m} 未纳入综合分(重新归一,未补零)`)

  // §11.4 gate independence: a critical finding FAILS the gate WITHOUT zeroing the score.
  const hasCritical = findings.some((f) => f.severity === 'critical')
  const hasMajor = findings.some((f) => f.severity === 'major')

  // Coverage below threshold → score is not admitted (null), gate inconclusive.
  const score = coverage.coverageRatio < MIN_COVERAGE_RATIO ? null : composite.score
  let gate: QualityGate
  if (score === null) gate = 'inconclusive'
  else if (hasCritical) gate = 'fail'
  else if (hasMajor) gate = 'warn'
  else gate = 'pass'

  const recommendations: string[] =
    coverage.coverageRatio < MIN_COVERAGE_RATIO
      ? ['样本维度过少,先补齐可计算维度再解读综合分']
      : findings.map((f) => `修复 ${f.dimension} 的 ${f.code}`)

  return {
    // deterministic id derived from the snapshot content hash + profile — never Date.now.
    evaluationId: `eval:${input.snapshot.contentHash}:${profile.profileId}`,
    target: {
      type: 'scene',
      targetId: input.snapshot.sceneId,
      sceneSnapshotId: input.snapshot.contentHash,
    },
    score,
    band: score === null ? null : bandOf(score),
    calibration: 'uncalibrated',
    confidence: confidenceOf(results, coverage),
    coverage,
    gate,
    findings,
    recommendations,
    limitations,
  }
}
