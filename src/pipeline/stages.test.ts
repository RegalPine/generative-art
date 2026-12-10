import { describe, it, expect } from 'vitest'
import { createGeometryStage } from '../geometry/stage'
import { createPatternStage } from '../field/stage'
import { createLayoutStage } from '../composition/stage'
import { createColorStage } from '../color/stage'
import { createMotionStage } from '../motion/stage'
import { createMaterialStage } from '../material/stage'
import { createSemanticPipeline, type PipelineInput } from './pipeline'
import { stableStringify } from './hash'
import { normalizeSemantic } from '../domain/semantic'
import type { SemanticStage } from '../domain/stage'
import type { SemanticLayerId } from '../domain/seed'

const input = (density: number): PipelineInput => ({
  semantic: normalizeSemantic({
    density,
    complexity: 0.5,
    energy: 0.5,
    focus: 0.5,
    softness: 0.5,
    depth: 0.5,
    rhythm: 0.5,
    turbulence: 0.5,
  }),
  seed: 99,
  viewport: { width: 800, height: 600 },
  time: 0,
  delta: 16,
  tier: 0,
})

const allStages = (): SemanticStage<unknown>[] => [
  createGeometryStage(),
  createPatternStage(),
  createLayoutStage(),
  createColorStage(),
  createMotionStage(),
  createMaterialStage(),
]

function values(pipelineInput: PipelineInput): Record<string, unknown> {
  const results = createSemanticPipeline(allStages()).run(pipelineInput).results
  const out: Record<string, unknown> = {}
  for (const [id, r] of Object.entries(results)) out[id] = r?.value
  return out
}

describe('Six-layer Stage contract (M1-AC-004)', () => {
  const ids: SemanticLayerId[] = ['geometry', 'pattern', 'layout', 'color', 'motion', 'material']

  it('every layer is present with a matching id and declared deps', () => {
    const stages = allStages()
    expect(stages.map((s) => s.id).sort()).toEqual([...ids].sort())
    // Non-leaf layers must declare at least one dependency (real DAG wiring).
    for (const s of stages) {
      if (s.id !== 'geometry' && s.id !== 'color') {
        expect(s.dependencies.length).toBeGreaterThan(0)
      }
    }
    expect(stages.find((s) => s.id === 'motion')?.kind).toBe('dynamic')
    expect(stages.find((s) => s.id === 'motion')?.cacheable).toBe(false)
  })

  it('is deterministic: same seed produces deep-equal layer outputs', () => {
    expect(values(input(0.5))).toEqual(values(input(0.5)))
  })

  it('results are frozen and every output is plain, hashable data (no functions/closures)', () => {
    const results = createSemanticPipeline(allStages()).run(input(0.62)).results
    for (const id of ids) {
      const result = results[id]
      expect(result, `layer ${id}`).toBeDefined()
      expect(Object.isFrozen(result)).toBe(true)
      // stableStringify throws on function/symbol → passing proves plain data.
      expect(() => stableStringify(result!.value)).not.toThrow()
    }
  })

  it('density drives geometry count monotonically (GAP-001 pre-wiring)', () => {
    const low = (values(input(0.05)).geometry as { count: number }).count
    const mid = (values(input(0.5)).geometry as { count: number }).count
    const high = (values(input(0.95)).geometry as { count: number }).count
    expect(low).toBeLessThan(mid)
    expect(mid).toBeLessThan(high)
    expect(mid).toBe(12) // default reproduces the legacy flow layer count
  })
})
