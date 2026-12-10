import { describe, it, expect } from 'vitest'
import type { SemanticStage } from '../domain/stage'
import type { SemanticParameters } from '../domain/semantic'
import { createSemanticPipeline, type PipelineInput } from './pipeline'

// A fixed six-layer DAG where `density` reaches only {geometry → pattern → layout}
// (+ the always-dynamic `motion`), while `color` and `material` depend on other
// knobs. Changing `density` therefore must NOT recompute color/material.
function makeStages(): SemanticStage<unknown>[] {
  const geometry: SemanticStage<unknown> = {
    id: 'geometry',
    version: '1',
    dependencies: [],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx) => ({ density: ctx.semantic.density }),
    execute: (_i, ctx) => ({ count: Math.round(ctx.semantic.density * 100) + ctx.stageSeed }),
  }
  const color: SemanticStage<unknown> = {
    id: 'color',
    version: '1',
    dependencies: [],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx) => ({ focus: ctx.semantic.focus }),
    execute: (_i, ctx) => ({ hue: Math.round(ctx.semantic.focus * 360) }),
  }
  const pattern: SemanticStage<unknown> = {
    id: 'pattern',
    version: '1',
    dependencies: [{ stageId: 'geometry', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx) => ({ complexity: ctx.semantic.complexity }),
    execute: (_i, ctx) => ({
      cells: ((ctx.upstream.geometry as { count: number }).count % 7) + ctx.semantic.complexity,
    }),
  }
  const layout: SemanticStage<unknown> = {
    id: 'layout',
    version: '1',
    dependencies: [{ stageId: 'pattern', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx) => ({ density: ctx.semantic.density }),
    execute: (_i, ctx) => ({
      placed: (ctx.upstream.pattern as { cells: number }).cells * ctx.semantic.density,
    }),
  }
  const motion: SemanticStage<unknown> = {
    id: 'motion',
    version: '1',
    dependencies: [{ stageId: 'layout', required: true }],
    determinism: 'TIME_DEPENDENT',
    cacheable: false,
    kind: 'dynamic',
    buildInput: () => ({}),
    execute: (_i, ctx) => ({
      offset: (ctx.upstream.layout as { placed: number }).placed + ctx.time,
    }),
  }
  const material: SemanticStage<unknown> = {
    id: 'material',
    version: '1',
    dependencies: [{ stageId: 'color', required: true }],
    determinism: 'DETERMINISTIC',
    cacheable: true,
    kind: 'static',
    buildInput: (ctx) => ({ softness: ctx.semantic.softness }),
    execute: (_i, ctx) => ({
      blur: (ctx.upstream.color as { hue: number }).hue * ctx.semantic.softness,
    }),
  }
  return [geometry, color, pattern, layout, motion, material]
}

function valueMap(
  results: Record<string, { value: unknown } | undefined>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(results)) out[k] = v?.value
  return out
}

const SEEDS = [1, 2, 3, 4, 5, 6]
const SCENARIOS: Array<[Partial<SemanticParameters>, Partial<SemanticParameters>]> = [
  [{ density: 0.2 }, { density: 0.8 }],
  [{ density: 0.9 }, { density: 0.1 }],
]

function toInput(seed: number, semantic: Partial<SemanticParameters>): PipelineInput {
  return {
    seed,
    viewport: { width: 640, height: 480 },
    time: 0,
    delta: 16,
    tier: 0,
    semantic: { complexity: 0.4, focus: 0.6, softness: 0.3, ...semantic },
  }
}

describe('FULL == INCREMENTAL equivalence (M1-AC-006)', () => {
  for (const seed of SEEDS) {
    for (const [before, after] of SCENARIOS) {
      it(`seed=${seed}: INCREMENTAL(density ${before.density}→${after.density}) equals a cold FULL`, () => {
        const inputA = toInput(seed, before)
        const inputB = toInput(seed, after)

        // Cold reference: full recompute from scratch on state B.
        const reference = createSemanticPipeline(makeStages()).run(inputB, { mode: 'FULL' })

        // Incremental path: FULL(A) then INCREMENTAL(B) on one live pipeline.
        const pipeline = createSemanticPipeline(makeStages())
        pipeline.run(inputA, { mode: 'FULL' })
        const incremental = pipeline.run(inputB, { mode: 'INCREMENTAL' })

        expect(valueMap(incremental.results)).toEqual(valueMap(reference.results))

        // Only the density-reachable subgraph (+ dynamic motion) is recomputed.
        expect(incremental.recomputed).toContain('geometry')
        expect(incremental.recomputed).toContain('pattern')
        expect(incremental.recomputed).toContain('layout')
        expect(incremental.recomputed).toContain('motion')
        expect(incremental.recomputed).not.toContain('color')
        expect(incremental.recomputed).not.toContain('material')
      })
    }
  }
})

describe('INCREMENTAL with no semantic change recomputes only dynamic layers', () => {
  it('reuses every cached static stage', () => {
    const pipeline = createSemanticPipeline(makeStages())
    const input = toInput(7, { density: 0.5 })
    pipeline.run(input, { mode: 'FULL' })
    const incr = pipeline.run(input, { mode: 'INCREMENTAL' })
    expect(incr.recomputed).toEqual(['motion'])
  })
})
