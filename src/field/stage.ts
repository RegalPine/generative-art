/**
 * M1-03 — Pattern Stage adapter (GAP-008: Pattern lands in the pipeline).
 *
 * ADR-IMP-010 maps the target `pattern` layer onto the `field/` sub-domain. The
 * stage builds a fractal-noise source and SAMPLES it into a plain array of scalar
 * influences — the field instance itself never crosses the Stage boundary, so the
 * result stays hashable and free of closures. Semantic routing:
 * `complexity` → octave count, `turbulence` → sampling scale.
 *
 * Depends only on `src/domain` + this layer's internals.
 */

import { createFractalNoise } from './fractal'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { GeometryStageOutput, PatternStageOutput } from '../domain/outputs'

export function createPatternStage(): SemanticStage<PatternStageOutput> {
  return {
    id: 'pattern' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [{ stageId: 'geometry', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx: StageContext) => ({
      complexity: ctx.semantic.complexity,
      turbulence: ctx.semantic.turbulence,
    }),
    execute: (_input: unknown, ctx: StageContext): PatternStageOutput => {
      const geometry = ctx.upstream.geometry as GeometryStageOutput | undefined
      const count = geometry?.count ?? 1
      const noise = createFractalNoise({
        seed: ctx.stageSeed,
        octaves: 1 + Math.round(ctx.semantic.complexity * 3),
        scale: 1 + ctx.semantic.turbulence * 4,
      })
      const influences: number[] = []
      for (let i = 0; i < count; i++) {
        const curve = geometry?.curves[i]
        const mid = curve?.controlPoints[Math.floor(curve.controlPoints.length / 2)] ?? {
          x: i / count,
          y: 0.5,
        }
        influences.push(noise.sample(mid.x, mid.y + i * 0.1))
      }
      return { influences }
    },
  }
}
