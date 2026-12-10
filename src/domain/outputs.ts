/**
 * M1-02~07 — The plain-data output contracts of the six semantic stages.
 *
 * These live in `src/domain/` (a zero-dependency leaf) so that every layer
 * `stage.ts` can import the type it PRODUCES and the types it READS from
 * `ctx.upstream` without creating cross-layer runtime edges. All shapes are
 * plain data (numbers / strings / `{x,y}` points) — hashable, serializable, and
 * free of closures — as required by the Stage contract.
 *
 * Semantic routing recap (single source: `src/domain/stage.ts` header):
 * - geometry:  density→count, complexity→frequency, energy→amplitude
 * - pattern:   complexity→octaves, turbulence→scale
 * - layout:    focus→ordering, plus rhythm spacing
 * - motion:    energy/rhythm/turbulence→per-curve offsets (dynamic, uncached)
 * - color:     palette per index (hsl constants) + center-out weight
 * - material:  softness→blur, depth→opacity (via semanticToMaterialOverrides)
 */

/** Minimal structural 2D point (mirrors `geometry.Point` without importing it). */
export interface SemanticPoint {
  readonly x: number
  readonly y: number
}

export interface GeometryCurveData {
  readonly id: string
  readonly controlPoints: readonly SemanticPoint[]
}

export interface GeometryStageOutput {
  readonly count: number
  readonly curves: readonly GeometryCurveData[]
}

export interface PatternStageOutput {
  /** One scalar influence in [-1, 1] per upstream geometry curve. */
  readonly influences: readonly number[]
}

export interface LayoutStageOutput {
  readonly count: number
  /** Center-out emphasis factor in [0, 1] (drives color lightness + opacity). */
  readonly weights: readonly number[]
  /** Paint order per curve. */
  readonly zIndex: readonly number[]
  /** Rhythm-derived spacing per curve. */
  readonly spacing: readonly number[]
}

export interface MotionStageOutput {
  /** Per-curve vertical offset at the current time (empty-safe for static frames). */
  readonly offsets: readonly number[]
}

export interface ColorStageOutput {
  /** Resolved CSS color per curve (index-aligned with geometry curves). */
  readonly colors: readonly string[]
  /** Center-out weight per curve (mirrors layout, kept for the color→material edge). */
  readonly weights: readonly number[]
  /** OKLab lightness per resolved color (memoized from the color engine). */
  readonly luminance: readonly number[]
}

export interface ResolvedMaterialData {
  readonly color: string
  readonly opacity: number
  readonly blur: number
  readonly blendMode: string
  readonly lineWidth: number
}

export interface MaterialStageOutput {
  readonly materials: readonly ResolvedMaterialData[]
}
