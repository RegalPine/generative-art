/**
 * M1-01 — Semantic domain contract (single source of truth).
 *
 * `SemanticParameters` is the authoritative shape of the 8 user-facing semantic
 * knobs. Every projection that previously inlined these fields
 * (`core/types.ts`, `field/types.ts`, `composition/types.ts`, `motion/types.ts`,
 * `material/types.ts`) now references this type — closing GAP-025.
 *
 * `normalizeSemantic` clamps each field to [0, 1] and — unlike the legacy
 * `clamp01` — maps non-finite input (NaN / ±Infinity) back to the neutral
 * default 0.5 instead of propagating NaN — closing GAP-024.
 *
 * This module is a zero-dependency leaf (imports no other `src/` module).
 */

/** The eight semantic parameters, all normalized to the closed range [0, 1]. */
export interface SemanticParameters {
  /** 0~1 — Visual density of geometry */
  readonly density: number
  /** 0~1 — Structural complexity */
  readonly complexity: number
  /** 0~1 — Energy / motion intensity */
  readonly energy: number
  /** 0~1 — Softness of edges and transitions */
  readonly softness: number
  /** 0~1 — Depth perception intensity */
  readonly depth: number
  /** 0~1 — Visual rhythm strength */
  readonly rhythm: number
  /** 0~1 — Turbulence / noise intensity */
  readonly turbulence: number
  /** 0~1 — Focus / attention strength */
  readonly focus: number
}

/** Keys of {@link SemanticParameters} as a closed tuple (used for exhaustive normalization). */
const SEMANTIC_KEYS = [
  'density',
  'complexity',
  'energy',
  'softness',
  'depth',
  'rhythm',
  'turbulence',
  'focus',
] as const satisfies readonly (keyof SemanticParameters)[]

/** Neutral defaults shared across the engine (frozen — never mutated in place). */
export const DEFAULT_SEMANTIC_PARAMETERS: SemanticParameters = Object.freeze({
  density: 0.5,
  complexity: 0.5,
  energy: 0.5,
  softness: 0.5,
  depth: 0.5,
  rhythm: 0.5,
  turbulence: 0.5,
  focus: 0.5,
})

/**
 * Normalize a partial semantic input into fully-populated, clamped parameters.
 *
 * @remarks
 * Non-finite values (NaN / ±Infinity) and missing keys fall back to the neutral
 * default 0.5; finite values are clamped to [0, 1]. This makes the result always
 * safe to feed into downstream geometry counts and interpolation factors
 * (GAP-024).
 */
export function normalizeSemantic(input?: Partial<SemanticParameters>): SemanticParameters {
  const out: { -readonly [K in keyof SemanticParameters]: number } = {
    density: 0,
    complexity: 0,
    energy: 0,
    softness: 0,
    depth: 0,
    rhythm: 0,
    turbulence: 0,
    focus: 0,
  }
  for (const key of SEMANTIC_KEYS) {
    const raw = input?.[key]
    out[key] =
      typeof raw === 'number' && Number.isFinite(raw)
        ? Math.min(1, Math.max(0, raw))
        : DEFAULT_SEMANTIC_PARAMETERS[key]
  }
  return Object.freeze(out)
}
