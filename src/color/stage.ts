/**
 * M1-06 — Color Stage adapter (GAP-008: Color lands in the pipeline).
 *
 * Produces the flow palette as plain data. The visible `colors` are the exact
 * `hsl(...)` strings the legacy flow builder emitted (so a default run stays
 * structurally identical), while `luminance` genuinely exercises the color
 * engine — {@link interpolateOKLab} → {@link parseCSSColor} → {@link rgbToOKLab}
 * — and memoizes the resolved OKLab lightness into the StageResult.
 *
 * Depends on `src/domain` + the color engine re-exported by this directory; it
 * never imports the renderer or runtime.
 */

import { interpolateOKLab, parseCSSColor, rgbToOKLab } from '../material/color'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { ColorStageOutput, GeometryStageOutput } from '../domain/outputs'

/** Flow accent endpoints used to derive OKLab luminance (deep blue → pale blue). */
const DEEP = '#2a6bd4'
const PALE = '#cfe8ff'

export function createColorStage(): SemanticStage<ColorStageOutput> {
  return {
    id: 'color' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [{ stageId: 'geometry', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: () => ({ hue: 210 }),
    execute: (_input: unknown, ctx: StageContext): ColorStageOutput => {
      const geometry = ctx.upstream.geometry as GeometryStageOutput | undefined
      const count = geometry?.count ?? 0
      const colors: string[] = []
      const weights: number[] = []
      const luminance: number[] = []
      for (let i = 0; i < count; i++) {
        const f = count <= 1 ? 1 : 1 - Math.abs(i / (count - 1) - 0.5) * 2
        weights.push(f)
        // Matches the legacy flow color formula exactly.
        colors.push(`hsl(210, 70%, ${45 + f * 20}%)`)
        const mixed = interpolateOKLab(DEEP, PALE, f)
        luminance.push(rgbToOKLab(parseCSSColor(mixed)).L)
      }
      return { colors, weights, luminance }
    },
  }
}
