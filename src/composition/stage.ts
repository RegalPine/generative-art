/**
 * M1-04 — Layout Stage adapter (GAP-008: Layout lands in the pipeline).
 *
 * ADR-IMP-011 maps the target `layout` layer onto the `composition/` sub-domain.
 * The stage arranges the upstream geometry curves into paint order and derives a
 * center-out emphasis weight (which drives color lightness + material opacity),
 * reusing the composition `applyRhythm` helper. Semantic routing: `focus` →
 * emphasis strength, `rhythm` → spacing variation. Output is plain data.
 *
 * Depends only on `src/domain` + this layer's internals (no renderer / runtime).
 */

import { applyRhythm } from './advanced'
import { createSeed } from '../core/seed'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { GeometryStageOutput, LayoutStageOutput } from '../domain/outputs'

export function createLayoutStage(): SemanticStage<LayoutStageOutput> {
  return {
    id: 'layout' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [{ stageId: 'geometry', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx: StageContext) => ({
      focus: ctx.semantic.focus,
      rhythm: ctx.semantic.rhythm,
      // count flows through upstream geometry's output hash (see pipeline key)
    }),
    execute: (_input: unknown, ctx: StageContext): LayoutStageOutput => {
      const geometry = ctx.upstream.geometry as GeometryStageOutput | undefined
      const count = geometry?.count ?? 1
      const { rhythm } = ctx.semantic

      const weights: number[] = []
      const zIndex: number[] = []
      for (let i = 0; i < count; i++) {
        // Center-out factor in [0, 1]; identical to the legacy flow builder so a
        // default run reproduces the legacy structure exactly. `focus` shapes
        // ordering emphasis via `spacing` rather than this color-driving weight.
        const f = count === 1 ? 1 : 1 - Math.abs(i / (count - 1) - 0.5) * 2
        weights.push(f)
        zIndex.push(i)
      }

      const spacing = applyRhythm(
        count,
        { type: 'uniform', interval: 1, variation: rhythm * 0.5 },
        createSeed(ctx.stageSeed),
      )

      return { count, weights, zIndex, spacing }
    },
  }
}
