/**
 * Preset material → appearance bridge — the **middle level** of the approved
 * three-level chain (user `appearance` > `preset.material` > built-in defaults).
 *
 * `PresetSchema.material` used to be a dead declaration: all 60 built-in presets
 * state a `material`, yet `runtime.ts` never read it (GAP-007), so every preset
 * rendered with whatever its stage / builder hardcoded. This module is the single
 * place that turns such a declaration into the plain-data
 * {@link AppearanceParameters} the two build paths already consume — the pipeline
 * stages on one side, `scene/appearance-override.ts` on the other. Nothing here
 * knows about renderers or the runtime; the runtime resolves the chain once per
 * rebuild and hands the result down.
 *
 * Deliberately narrow — only the fields the appearance channel can express are
 * projected:
 * - `material.color.value` → `color`, `material.color.secondary` → `colorSecondary`
 *   (the ramp endpoints come from the same declaration);
 * - `material.lineWidth` → `lineWidth`;
 * - `material.blendMode` → `blendMode`.
 *
 * `opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth` are **not**
 * projected: {@link AppearanceParameters} has no such fields, and inventing them
 * here would silently widen the public appearance contract. They stay declared-only
 * (still registered as an open gap), which is a smaller and more honest step than
 * half-wiring a material model.
 *
 * Preset data is not trusted any more than user input is: the projection runs
 * through {@link normalizeAppearance}, so a blank color is dropped and an
 * out-of-range `lineWidth` is clamped exactly as it would be for a user.
 */

import { DEFAULT_APPEARANCE, normalizeAppearance } from '../domain/appearance'
import type { AppearanceParameters } from '../domain/appearance'
import type { MaterialConfig } from '../material/types'

/**
 * Project the appearance-bearing fields of a preset material declaration.
 *
 * @returns {@link DEFAULT_APPEARANCE} when the preset declares no material, so a
 *   material-free preset keeps its own hardcoded look byte-for-byte.
 */
export function presetMaterialToAppearance(material?: MaterialConfig | null): AppearanceParameters {
  if (!material) return DEFAULT_APPEARANCE
  return normalizeAppearance({
    color: material.color?.value,
    colorSecondary: material.color?.secondary,
    lineWidth: material.lineWidth,
    blendMode: material.blendMode,
  })
}

/**
 * Resolve the three-level chain into the single appearance the stages / override
 * see.
 *
 * @remarks
 * `lineWidth` and `blendMode` merge **field by field** (the user only has to state
 * what they want to change). The color pair is resolved **as a pair** instead,
 * because `colorSecondary` is defined relative to `color` ("the ramp's other
 * endpoint"):
 * - the user states `color` → the whole pair is theirs, and a preset `secondary`
 *   is dropped rather than paired with a foreign base (that would paint a gradient
 *   nobody asked for);
 * - the user states only `colorSecondary` → the preset base is kept, since an
 *   endpoint without a base is not a color at all.
 *
 * Both inputs are already normalized, so the result is only re-frozen — no
 * validation happens here.
 */
export function resolveAppearance(
  material: MaterialConfig | null | undefined,
  user: AppearanceParameters,
): AppearanceParameters {
  const preset = presetMaterialToAppearance(material)
  const userStatesBase = user.color !== undefined
  return normalizeAppearance({
    color: user.color ?? preset.color,
    colorSecondary: userStatesBase
      ? user.colorSecondary
      : (user.colorSecondary ?? preset.colorSecondary),
    lineWidth: user.lineWidth ?? preset.lineWidth,
    blendMode: user.blendMode ?? preset.blendMode,
  })
}
