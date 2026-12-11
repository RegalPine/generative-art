/**
 * Appearance contract — the **non-semantic** visual knobs of the pipeline.
 *
 * `SemanticParameters` deliberately carries only the eight 0~1 intent knobs, so
 * nothing there can answer "which color are the strokes" or "how thick are the
 * lines". Those answers used to be frozen inside the stages themselves
 * (`color/stage.ts` hardcoded `hsl(210, 70%, …)`, `material/stage.ts` hardcoded
 * `lineWidth: 1.2`), which left the renderer below fully capable
 * (`DrawCommand.style.color` / `style.lineWidth` are real inputs to Canvas2D,
 * WebGL and WebGPU) while the entry above had no way to reach it. This module is
 * that missing entry: a plain-data, hashable override descriptor.
 *
 * Contract:
 * - **Every field is an override, not a default.** An absent (or invalid, hence
 *   dropped) field means "inherit whatever the layer already produces", so the
 *   normalized empty object reproduces pre-appearance output exactly.
 * - Lives in `src/domain/` (zero-dependency leaf) so every layer `stage.ts` can
 *   read it without creating cross-layer runtime edges — same rationale as
 *   `outputs.ts`.
 * - {@link BlendMode} is declared **here** rather than in `src/material/types.ts`
 *   because both `core` (the public config surface) and `material` (the layer that
 *   emits it) need it, and `material` already depends on `core`: declaring it in
 *   `material` would add a `core ↔ material` cycle for nothing. `material` now
 *   re-exports the name, so the public export set is unchanged.
 * - `AppearanceParameters.blendMode` stays a `string` even though the union lives
 *   one file away: the material layer legitimately produces `ExtendedBlendMode`
 *   values (`difference`, `exclusion`, …) that {@link BlendMode} — the set a *user*
 *   may request through the public config — does not cover. Narrowing this field to
 *   the union would make the domain contract lie about its own outputs.
 */

/**
 * Blend modes selectable through the public configuration.
 *
 * Kept as a union (not `string`) so a typo is a compile error instead of a silent
 * fallback to the renderer's default composite op.
 */
export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'
  | 'hard-light'
  | 'color-dodge'
  | 'color-burn'

/** Overridable appearance of the generated artwork (all fields optional). */
export interface AppearanceParameters {
  /** Stroke color for every element (any CSS color). Wins over the layer palette. */
  readonly color?: string
  /**
   * Second endpoint of the color ramp, only meaningful together with `color`:
   * the layer interpolates `color` → `colorSecondary` along its own weight
   * gradient. With `color` alone the output is a flat color.
   */
  readonly colorSecondary?: string
  /** Stroke width in DIP. Applies to line/curve commands (not point radii or bands). */
  readonly lineWidth?: number
  /** Blend mode name; unknown names degrade to the renderer's default composite op. */
  readonly blendMode?: string
}

/** Sanity bounds for `lineWidth` — a hairline up to a solid block. */
const MIN_LINE_WIDTH = 0.1
const MAX_LINE_WIDTH = 512

/** No overrides — every layer keeps its own produced appearance. */
export const DEFAULT_APPEARANCE: AppearanceParameters = Object.freeze({})

/** Trimmed, non-empty string or `undefined` (an empty color/blend name is meaningless). */
function readToken(input: string | undefined): string | undefined {
  if (typeof input !== 'string') return undefined
  const trimmed = input.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Validate and freeze a partial appearance input.
 *
 * @remarks
 * Non-finite / out-of-range `lineWidth` is clamped into [{@link MIN_LINE_WIDTH},
 * {@link MAX_LINE_WIDTH}]; a non-finite value is dropped instead (mirroring how
 * `normalizeSemantic` refuses to propagate NaN). Dropping a field keeps the layer
 * default intact, which is what makes an empty result behave like "no appearance
 * configured" rather than "appearance configured to nothing".
 */
export function normalizeAppearance(
  input?: Partial<AppearanceParameters> | null,
): AppearanceParameters {
  const out: { -readonly [K in keyof AppearanceParameters]: AppearanceParameters[K] } = {}

  const color = readToken(input?.color)
  if (color !== undefined) out.color = color
  const secondary = readToken(input?.colorSecondary)
  if (secondary !== undefined) out.colorSecondary = secondary

  const rawWidth = input?.lineWidth
  if (typeof rawWidth === 'number' && Number.isFinite(rawWidth)) {
    out.lineWidth = Math.min(MAX_LINE_WIDTH, Math.max(MIN_LINE_WIDTH, rawWidth))
  }

  const blendMode = readToken(input?.blendMode)
  if (blendMode !== undefined) out.blendMode = blendMode

  return Object.freeze(out)
}

/** Field-by-field equality for change detection (same spirit as `sameSemantic`). */
export function sameAppearance(a: AppearanceParameters, b: AppearanceParameters): boolean {
  if (a === b) return true
  return (
    a.color === b.color &&
    a.colorSecondary === b.colorSecondary &&
    a.lineWidth === b.lineWidth &&
    a.blendMode === b.blendMode
  )
}
