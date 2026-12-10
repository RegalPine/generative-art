/**
 * M1-07 — Material Stage adapter (GAP-008: Material lands in the pipeline).
 *
 * This is the first PRODUCTION call site of {@link semanticToMaterialOverrides}
 * and {@link resolveMaterial} (previously dead code). It turns the color layer's
 * palette + the center-out weight into a resolved, plain-data material descriptor
 * per curve. Semantic routing: `softness` → blur, `depth` → opacity range.
 * Depends only on `src/domain` + this layer's internals (no renderer / runtime).
 */

import { resolveMaterial, semanticToMaterialOverrides } from './resolver'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type {
  ColorStageOutput,
  MaterialStageOutput,
  ResolvedMaterialData,
} from '../domain/outputs'

export function createMaterialStage(): SemanticStage<MaterialStageOutput> {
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
    }),
    execute: (_input: unknown, ctx: StageContext): MaterialStageOutput => {
      const color = ctx.upstream.color as ColorStageOutput | undefined
      const colors = color?.colors ?? []
      const weights = color?.weights ?? []
      const overrides = semanticToMaterialOverrides({
        softness: ctx.semantic.softness,
        depth: ctx.semantic.depth,
      })
      const materialCtx = {
        time: ctx.time,
        seed: ctx.stageSeed,
        viewport: { width: ctx.viewport.width, height: ctx.viewport.height },
        semantic: { softness: ctx.semantic.softness, depth: ctx.semantic.depth },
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
            blendMode: 'screen',
            blur: overrides.blur,
          },
          materialCtx,
        )
        materials.push({
          color: resolved.color,
          opacity: resolved.opacity,
          blur: resolved.blur,
          blendMode: resolved.blendMode,
          lineWidth: 1.2,
        })
      }
      return { materials }
    },
  }
}
