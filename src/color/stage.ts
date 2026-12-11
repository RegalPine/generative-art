/**
 * M1-06 — Color Stage adapter (GAP-008: Color lands in the pipeline).
 *
 * Produces the flow palette as plain data. The visible `colors` are the exact
 * `hsl(...)` strings the legacy flow builder emitted (so a default run stays
 * structurally identical), while `luminance` genuinely exercises the color
 * engine — {@link interpolateOKLab} → {@link parseCSSColor} → {@link rgbToOKLab}
 * — and memoizes the resolved OKLab lightness into the StageResult.
 *
 * Since the appearance wiring, the palette is an **override target**: handing the
 * stage an {@link AppearanceParameters} with `color` replaces the blue ramp with
 * that color (flat), and adding `colorSecondary` turns it into a perceptual
 * OKLab ramp between the two endpoints. No appearance → the formula below is
 * untouched, which is what keeps the M1 baseline byte-identical.
 *
 * Depends on `src/domain` + the color engine re-exported by this directory; it
 * never imports the renderer or runtime.
 */

import { interpolateOKLab, isParseableCSSColor, parseCSSColor, rgbToOKLab } from '../material/color'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { AppearanceParameters } from '../domain/appearance'
import type { ColorStageOutput, GeometryStageOutput } from '../domain/outputs'

/** Flow accent endpoints used to derive OKLab luminance (deep blue → pale blue). */
const DEEP = '#2a6bd4'
const PALE = '#cfe8ff'

/**
 * Build the color stage.
 *
 * @param appearance stroke/gradient overrides; `color` wins over the flow ramp.
 *   A ramp additionally needs both endpoints in a format {@link parseCSSColor}
 *   understands (`#hex` / `rgb()` / `hsl()`), otherwise the stage degrades to the
 *   flat `color` — a CSS color the browser can paint but the engine cannot mix
 *   (e.g. `orange`) is never silently turned into black.
 */
export function createColorStage(
  appearance?: AppearanceParameters,
): SemanticStage<ColorStageOutput> {
  const color = appearance?.color
  const secondary = color !== undefined ? appearance?.colorSecondary : undefined
  const ramp =
    color !== undefined &&
    secondary !== undefined &&
    isParseableCSSColor(color) &&
    isParseableCSSColor(secondary)

  return {
    id: 'color' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [{ stageId: 'geometry', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: () => ({
      hue: 210,
      color: color ?? null,
      secondary: ramp ? (secondary ?? null) : null,
    }),
    execute: (_input: unknown, ctx: StageContext): ColorStageOutput => {
      const geometry = ctx.upstream.geometry as GeometryStageOutput | undefined
      const count = geometry?.count ?? 0
      const colors: string[] = []
      const weights: number[] = []
      const luminance: number[] = []
      for (let i = 0; i < count; i++) {
        const f = count <= 1 ? 1 : 1 - Math.abs(i / (count - 1) - 0.5) * 2
        weights.push(f)
        if (color !== undefined) {
          // Appearance override: flat color, or OKLab ramp when mixable.
          const css = ramp ? interpolateOKLab(color, secondary as string, f) : color
          colors.push(css)
          luminance.push(rgbToOKLab(parseCSSColor(css)).L)
          continue
        }
        // Matches the legacy flow color formula exactly.
        colors.push(`hsl(210, 70%, ${45 + f * 20}%)`)
        const mixed = interpolateOKLab(DEEP, PALE, f)
        luminance.push(rgbToOKLab(parseCSSColor(mixed)).L)
      }
      return { colors, weights, luminance }
    },
  }
}
