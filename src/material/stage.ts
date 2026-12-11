/**
 * M1-07 — Material Stage adapter (GAP-008: Material lands in the pipeline).
 *
 * This is the first PRODUCTION call site of {@link semanticToMaterialOverrides}
 * and {@link resolveMaterial} (previously dead code). It turns the color layer's
 * palette + the center-out weight into a resolved, plain-data material descriptor
 * per curve. Semantic routing: `softness` → blur, `depth` → opacity range.
 * Depends only on `src/domain` + this layer's internals (no renderer / runtime).
 *
 * `lineWidth` and `blendMode` used to be constants here (the pipeline could not
 * answer "how thick is a line"). They are now **defaults that an
 * {@link AppearanceParameters} override**, so an appearance-free run still
 * produces `1.2` / `screen` exactly as before.
 */

import { resolveMaterial, semanticToMaterialOverrides } from './resolver'
import type { BlendMode } from './types'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { AppearanceParameters } from '../domain/appearance'
import type { ColorStageOutput, MaterialStageOutput, ResolvedMaterialData } from '../domain/outputs'

/** Flow default stroke width (DIP) — the pre-appearance constant. */
const DEFAULT_FLOW_LINE_WIDTH = 1.2
/** Flow default composite blend — the pre-appearance constant. */
const DEFAULT_FLOW_BLEND_MODE: BlendMode = 'screen'

/**
 * Build the material stage.
 *
 * @param appearance `lineWidth` / `blendMode` overrides; absent fields keep the
 *   flow defaults. Colors are not resolved here — they arrive from the color layer.
 */
export function createMaterialStage(
  appearance?: AppearanceParameters,
): SemanticStage<MaterialStageOutput> {
  const lineWidth = appearance?.lineWidth ?? DEFAULT_FLOW_LINE_WIDTH
  // `AppearanceParameters.blendMode` is deliberately a plain string even though
  // `src/domain/appearance.ts` owns the {@link BlendMode} union: a stage may be fed a
  // name that only `ExtendedBlendMode` covers, and the renderer's own
  // `map[mode] ?? 'source-over'` fallback is the right place to absorb that — not a
  // throw inside a stage. Public callers are still narrowed by `AppearanceConfig`.
  const blendMode = (appearance?.blendMode ?? DEFAULT_FLOW_BLEND_MODE) as BlendMode

  return {
    id: 'material' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [
      { stageId: 'motion', required: true },
      { stageId: 'color', required: true },
    ],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx: StageContext) => ({
      softness: ctx.semantic.softness,
      depth: ctx.semantic.depth,
      lineWidth,
      blendMode,
    }),
    execute: (input: unknown, ctx: StageContext): MaterialStageOutput => {
      const color = ctx.upstream.color as ColorStageOutput | undefined
      const colors = color?.colors ?? []
      const weights = color?.weights ?? []
      const { softness, depth } = input as { softness: number; depth: number }
      const overrides = semanticToMaterialOverrides({ softness, depth })
      const materialCtx = {
        time: ctx.time,
        seed: ctx.stageSeed,
        viewport: { width: ctx.viewport.width, height: ctx.viewport.height },
        semantic: { softness, depth },
      }

      const materials: ResolvedMaterialData[] = []
      for (let i = 0; i < colors.length; i++) {
        const weight = weights[i] ?? 0
        const resolved = resolveMaterial(
          {
            color: { value: colors[i] as string },
            // Flow opacity is the center-out weight (matches the legacy builder);
            // `depth`/`softness` drive blur via the resolved material instead.
            opacity: 0.2 + weight * 0.6,
            blendMode,
            blur: overrides.blur,
          },
          materialCtx,
        )
        materials.push({
          color: resolved.color,
          opacity: resolved.opacity,
          blur: resolved.blur,
          blendMode: resolved.blendMode,
          lineWidth,
        })
      }
      return { materials }
    },
  }
}
