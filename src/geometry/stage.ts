/**
 * M1-02 — Geometry Stage adapter (GAP-008: Geometry lands in the pipeline).
 *
 * Wraps {@link DefaultGeometryGenerator} so the geometry layer becomes a
 * `SemanticStage` whose output is plain data (control-point arrays only —
 * no `Geometry`/`ArtCurve` instances, so the result is hashable and serializable
 * for M2/M4). Semantic routing (per `src/domain/stage.ts`):
 * `density` → curve count, `complexity` → wave frequency, `energy` → amplitude.
 *
 * Depends only on `src/domain` + this layer's internals (no renderer / runtime).
 */

import { DefaultGeometryGenerator } from './generator'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { GeometryCurveData, GeometryStageOutput } from '../domain/outputs'

const TAU = Math.PI * 2

/** Sample resolution along each wave curve (matches the legacy flow builder). */
const STEPS = 80

/**
 * The geometry stage. Deterministic + cacheable: identical (semantic, seed)
 * inputs always produce identical control points.
 */
export function createGeometryStage(): SemanticStage<GeometryStageOutput> {
  const generator = new DefaultGeometryGenerator()
  return {
    id: 'geometry' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx: StageContext) => ({
      density: ctx.semantic.density,
      complexity: ctx.semantic.complexity,
      energy: ctx.semantic.energy,
    }),
    execute: (_input: unknown, ctx: StageContext): GeometryStageOutput => {
      const { density, complexity, energy } = ctx.semantic
      // density 0.5 → 12 curves (matches legacy flow); monotonic in density.
      const count = Math.max(1, Math.round(density * 24))
      // complexity 0.5 → frequency 3; energy 0.5 → amplitude 0.03.
      const frequency = complexity * 6
      const amplitude = energy * 0.06
      const basePhase = ((ctx.stageSeed % 100_000) / 100_000) * TAU
      const phaseStep = Math.PI / 6

      const curves: GeometryCurveData[] = []
      for (let i = 0; i < count; i++) {
        const baseY = count === 1 ? 0.5 : 0.08 + (i / (count - 1)) * 0.84
        const phase = basePhase + i * phaseStep
        const geometry = generator.generate(
          {
            type: 'wave',
            startX: 0,
            startY: baseY,
            endX: 1,
            endY: baseY,
            amplitude,
            frequency,
            phase,
          },
          ctx.stageSeed,
        )
        const controlPoints = geometry.sample(STEPS + 1)
        curves.push({ id: `flow-${i}`, controlPoints })
      }
      return { count, curves }
    },
  }
}
