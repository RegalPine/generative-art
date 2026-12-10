/**
 * M5-08 — Objective dimension evaluators (VQ-01/02/03/04/05).
 *
 * Every evaluator reads ONLY the `SceneSnapshot` node set (type-only import — no
 * runtime value from `scene/`) plus `parseHexColor` for VQ-05. All are pure,
 * deterministic, DOM-free, and capped at `evidenceClass: 'E1'` (structural, not
 * pixel-sampled): we never claim E2/E3/E4 without a rasterized image or expert review.
 *
 * The five remaining dimensions are produced by explicit `notVerifiedResult` /
 * `notApplicableResult` factories — a HONEST boundary, not a shortfall to hide:
 *  - VQ-06 material rendering, VQ-08 harmony, VQ-09 perceptual clarity, VQ-10 originality
 *    need image evidence (E2) and expert review (E4) → deferred to M7-10.
 *  - VQ-07 motion needs MULTI-frame snapshots (M2-03 defines single-frame only) → M7-05/M7-10.
 *
 * Determinism: numeric series are sorted before any reduction; nodes are walked in
 * id-lexicographic order so the composite never depends on array insertion order.
 */

import { parseHexColor } from '../material/color'
import type {
  DimensionEvaluator,
  DimensionId,
  DimensionMetric,
  DimensionResult,
  EvidenceClass,
  EvaluationInput,
} from './types'

/** We never exceed E1 here — no image, no expert. */
const E1: EvidenceClass = 'E1'

function clamp01(x: number): number {
  if (Number.isNaN(x)) return 0
  return x < 0 ? 0 : x > 1 ? 1 : x
}

function mean(xs: readonly number[]): number {
  if (xs.length === 0) return 0
  let s = 0
  for (const x of xs) s += x
  return s / xs.length
}

/** population std-dev (deterministic; input order-independent). */
function stdDev(xs: readonly number[]): number {
  if (xs.length < 2) return 0
  const m = mean(xs)
  let acc = 0
  for (const x of xs) acc += (x - m) * (x - m)
  return Math.sqrt(acc / xs.length)
}

/** A sample-size-driven confidence in [0.2, 1] — monotonic non-decreasing in n. */
function sampleConfidence(n: number): number {
  return clamp01(Math.max(0.2, n / 24))
}

/** Nodes walked in a canonical (id-lexicographic) order for stable reductions. */
function orderedNodes(input: EvaluationInput) {
  return [...input.snapshot.nodes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

function scored(
  dimension: DimensionId,
  score: number,
  confidence: number,
  metrics: readonly DimensionMetric[],
  rationale: string,
): DimensionResult {
  return {
    dimension,
    outcome: { state: 'scored', score: Math.round(score), confidence },
    rationale,
    metrics,
    findings: [],
  }
}

/** GAQ-11-01 §6.3 — a dimension that does not apply is NOT scored zero. */
export function notApplicableResult(dimension: DimensionId, reason: string): DimensionResult {
  return {
    dimension,
    outcome: { state: 'not-applicable', reason },
    rationale: reason,
    metrics: [],
    findings: [],
  }
}

/** A dimension we cannot honestly verify this slice — carries an explicit blocker. */
export function notVerifiedResult(dimension: DimensionId, blocker: string): DimensionResult {
  return {
    dimension,
    outcome: { state: 'not-verified', blocker },
    rationale: blocker,
    metrics: [],
    findings: [],
  }
}

// ─── VQ-01 geometric form ────────────────────────────────────────────────────

export const evaluateGeometricForm: DimensionEvaluator = {
  id: 'VQ-01',
  evaluate(input) {
    const pointCounts: number[] = []
    let withBounds = 0
    for (const node of orderedNodes(input)) {
      for (const c of node.components) {
        if (c.kind !== 'geometry') continue
        pointCounts.push(c.data.controlPoints.length)
        if (c.data.localBounds !== undefined) withBounds += 1
      }
    }
    const n = pointCounts.length
    if (n === 0) return notApplicableResult('VQ-01', 'no geometry components in snapshot')

    const rich = pointCounts.filter((p) => p >= 3).length / n
    const boundsRatio = withBounds / n
    const avgPoints = mean(pointCounts)
    const score = 100 * clamp01(0.7 * rich + 0.3 * boundsRatio)
    return scored(
      'VQ-01',
      score,
      sampleConfidence(n),
      [
        {
          id: 'vq01.component_count',
          value: n,
          direction: 'diagnostic-only',
          unit: 'count',
          evidenceClass: E1,
        },
        {
          id: 'vq01.avg_control_points',
          value: avgPoints,
          direction: 'higher-is-better',
          unit: 'count',
          evidenceClass: E1,
        },
        {
          id: 'vq01.bounds_coverage',
          value: boundsRatio,
          direction: 'higher-is-better',
          unit: 'ratio',
          evidenceClass: E1,
        },
      ],
      'form richness from control-point density + bounds presence',
    )
  },
}

// ─── VQ-02 pattern structure ─────────────────────────────────────────────────

export const evaluatePatternStructure: DimensionEvaluator = {
  id: 'VQ-02',
  evaluate(input) {
    const influences: number[] = []
    for (const node of orderedNodes(input)) {
      for (const c of node.components) {
        if (c.kind !== 'pattern') continue
        influences.push(c.data.influence)
      }
    }
    const n = influences.length
    if (n < 2)
      return notApplicableResult('VQ-02', 'fewer than two pattern components; dispersion undefined')

    const sorted = [...influences].sort((a, b) => a - b)
    const m = mean(sorted)
    const cv = m !== 0 ? stdDev(sorted) / Math.abs(m) : 0
    const score = 100 * Math.tanh(cv * 1.5)
    return scored(
      'VQ-02',
      score,
      sampleConfidence(n),
      [
        {
          id: 'vq02.influence_cv',
          value: cv,
          direction: 'higher-is-better',
          unit: 'ratio',
          evidenceClass: E1,
        },
        {
          id: 'vq02.influence_count',
          value: n,
          direction: 'diagnostic-only',
          unit: 'count',
          evidenceClass: E1,
        },
      ],
      'pattern structure rewarded by influence dispersion (not a flat distribution)',
    )
  },
}

// ─── VQ-03 spatial composition ───────────────────────────────────────────────

export const evaluateSpatialComposition: DimensionEvaluator = {
  id: 'VQ-03',
  evaluate(input) {
    const xs: number[] = []
    const ys: number[] = []
    for (const node of orderedNodes(input)) {
      if (!node.visible) continue
      const [x, y] = node.transform.position
      xs.push(x)
      ys.push(y)
    }
    const n = xs.length
    if (n === 0) return notApplicableResult('VQ-03', 'no visible nodes with positions')

    const { width, height } = input.viewport
    const cx = width / 2
    const cy = height / 2
    const centroidX = mean(xs)
    const centroidY = mean(ys)
    const halfDiag = Math.sqrt(cx * cx + cy * cy) || 1
    const offsetRatio = clamp01(Math.sqrt((centroidX - cx) ** 2 + (centroidY - cy) ** 2) / halfDiag)

    // quadrant coverage relative to canvas centre
    const quadrants = new Set<number>()
    for (let i = 0; i < n; i++) {
      const qx = (xs[i] ?? 0) >= cx ? 1 : 0
      const qy = (ys[i] ?? 0) >= cy ? 2 : 0
      quadrants.add(qx + qy)
    }
    const quadrantRatio = quadrants.size / 4
    const score = 100 * clamp01(0.6 * (1 - offsetRatio) + 0.4 * quadrantRatio)
    return scored(
      'VQ-03',
      score,
      sampleConfidence(n),
      [
        {
          id: 'vq03.centroid_offset_ratio',
          value: offsetRatio,
          direction: 'lower-is-better',
          unit: 'ratio',
          evidenceClass: E1,
        },
        {
          id: 'vq03.quadrant_coverage',
          value: quadrantRatio,
          direction: 'higher-is-better',
          unit: 'ratio',
          evidenceClass: E1,
        },
      ],
      'balance measured by centroid pull toward canvas centre + quadrant spread',
    )
  },
}

// ─── VQ-04 visual hierarchy ──────────────────────────────────────────────────

export const evaluateVisualHierarchy: DimensionEvaluator = {
  id: 'VQ-04',
  evaluate(input) {
    const zIndexes: number[] = []
    const weights: number[] = []
    for (const node of orderedNodes(input)) {
      for (const c of node.components) {
        if (c.kind !== 'layout') continue
        zIndexes.push(c.data.zIndex)
        weights.push(c.data.weight)
      }
    }
    const n = zIndexes.length
    if (n === 0) return notApplicableResult('VQ-04', 'no layout components')

    const distinctZ = new Set(zIndexes).size / n
    const wSorted = [...weights].sort((a, b) => a - b)
    const weightSpan = (wSorted[n - 1] ?? 0) - (wSorted[0] ?? 0)
    const weightNorm = clamp01(weightSpan)
    const score = 100 * clamp01(0.5 * distinctZ + 0.5 * weightNorm)
    return scored(
      'VQ-04',
      score,
      sampleConfidence(n),
      [
        {
          id: 'vq04.zindex_levels',
          value: new Set(zIndexes).size,
          direction: 'higher-is-better',
          unit: 'count',
          evidenceClass: E1,
        },
        {
          id: 'vq04.weight_span',
          value: weightSpan,
          direction: 'higher-is-better',
          unit: 'index',
          evidenceClass: E1,
        },
      ],
      'hierarchy clarity from distinct stacking levels + weight spread',
    )
  },
}

// ─── VQ-05 color expression ──────────────────────────────────────────────────

/** Rec.709 relative luminance in [0,1] from an RGB triple. */
function luminanceOf(cssColor: string): number {
  const { r, g, b } = parseHexColor(cssColor)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

export const evaluateColorExpression: DimensionEvaluator = {
  id: 'VQ-05',
  evaluate(input) {
    const lums: number[] = []
    const distinct = new Set<string>()
    for (const node of orderedNodes(input)) {
      for (const c of node.components) {
        if (c.kind !== 'color') continue
        lums.push(c.data.luminance ?? luminanceOf(c.data.color))
        distinct.add(c.data.color)
      }
    }
    const n = lums.length
    if (n === 0) return notApplicableResult('VQ-05', 'no color components')

    const sorted = [...lums].sort((a, b) => a - b)
    const lumSpread = (sorted[n - 1] ?? 0) - (sorted[0] ?? 0)
    const distinctRatio = distinct.size / n
    const score = 100 * clamp01(0.5 * clamp01(lumSpread) + 0.5 * distinctRatio)
    return scored(
      'VQ-05',
      score,
      sampleConfidence(n),
      [
        {
          id: 'vq05.luminance_spread',
          value: lumSpread,
          direction: 'higher-is-better',
          unit: 'ratio',
          evidenceClass: E1,
        },
        {
          id: 'vq05.distinct_colors',
          value: distinct.size,
          direction: 'higher-is-better',
          unit: 'count',
          evidenceClass: E1,
        },
      ],
      'color expression from luminance dynamic range + palette diversity',
    )
  },
}

/** The five objective evaluators the node kernel ships this slice. */
export const OBJECTIVE_EVALUATORS: readonly DimensionEvaluator[] = [
  evaluateGeometricForm,
  evaluatePatternStructure,
  evaluateSpatialComposition,
  evaluateVisualHierarchy,
  evaluateColorExpression,
]

/**
 * The five deferred dimensions as honest `not-verified` results. Each names the
 * capability it is missing and the WP that unlocks it. These are NOT scored 0.
 */
export const DEFERRED_DIMENSION_RESULTS: readonly DimensionResult[] = [
  notVerifiedResult('VQ-06', '材质表现需图像证据(E2)与真实渲染 → 延后 M7-10'),
  notVerifiedResult('VQ-07', '运动表现需多帧时序快照(M2-03 仅单帧)→ 延后 M7-05/M7-10'),
  notVerifiedResult('VQ-08', '整体协调需专家主观评审(E4)与参考数据集 → 延后 M7-10'),
  notVerifiedResult('VQ-09', '感知清晰需像素级图像分析(E2)→ 延后 M7-10'),
  notVerifiedResult('VQ-10', '艺术原创性需专家评审(E4)+ 参考语料比对 → 延后 M7-10'),
]

/** Convenience: dimension ids covered by an evaluator set. */
export function evaluatedDimensionIds(
  evaluators: readonly DimensionEvaluator[],
): readonly DimensionId[] {
  return evaluators.map((e) => e.id)
}
