/**
 * M1-05 — Motion Stage adapter (GAP-008: Motion lands in the pipeline).
 *
 * Wraps {@link createMotion} (WaveMotion / DriftMotion — closed-form where
 * possible) so the motion layer is a `SemanticStage`. It is explicitly marked
 * `kind: 'dynamic'` + `determinism: 'TIME_DEPENDENT'` and NOT cacheable, so the
 * pipeline always recomputes it and never serves a stale frame. Semantic routing:
 * `energy` → amplitude, `rhythm` → oscillation strength (consumed by WaveMotion).
 * Output is a plain per-curve offset array.
 *
 * Depends only on `src/domain` + this layer's internals (no renderer / runtime).
 */

import { createMotion } from './motions'
import type { MotionState } from './types'
import type { SemanticStage, StageContext } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'
import type { LayoutStageOutput, MotionStageOutput } from '../domain/outputs'

function baseState(): MotionState {
  return {
    position: { x: 0, y: 0 },
    rotation: 0,
    scale: { x: 1, y: 1 },
    velocity: { x: 0, y: 0 },
    angularVelocity: 0,
    opacity: 1,
  }
}

export function createMotionStage(): SemanticStage<MotionStageOutput> {
  return {
    id: 'motion' satisfies SemanticLayerId,
    version: '1.0.0',
    dependencies: [{ stageId: 'layout', required: true }],
    determinism: 'TIME_DEPENDENT',
    cacheable: false,
    kind: 'dynamic',
    buildInput: (ctx: StageContext) => ({
      energy: ctx.semantic.energy,
      rhythm: ctx.semantic.rhythm,
      turbulence: ctx.semantic.turbulence,
      time: ctx.time,
    }),
    execute: (_input: unknown, ctx: StageContext): MotionStageOutput => {
      const layout = ctx.upstream.layout as LayoutStageOutput | undefined
      const count = layout?.count ?? 0
      const motionCtx = {
        time: ctx.time,
        delta: ctx.delta,
        seed: ctx.stageSeed,
        viewport: { width: ctx.viewport.width, height: ctx.viewport.height },
        semantic: {
          energy: ctx.semantic.energy,
          rhythm: ctx.semantic.rhythm,
          turbulence: ctx.semantic.turbulence,
        },
      }
      const offsets: number[] = []
      for (let i = 0; i < count; i++) {
        const motion = createMotion({
          type: 'wave',
          amplitude: ctx.semantic.energy * 0.05,
          frequency: 1 + ctx.semantic.turbulence * 2,
          phase: (i / Math.max(1, count)) * Math.PI * 2,
          axis: 'y',
        })
        const next = motion.update(baseState(), motionCtx)
        offsets.push(next.position.y)
      }
      return { offsets }
    },
  }
}
