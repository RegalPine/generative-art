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
import type { ColorStageOutput, MaterialStageOutput } from '../domain'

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

/**
 * Appearance wiring (line color / width). The invariant that matters is two-sided: an
 * appearance-free run must still produce the pre-appearance constants, and a run with one must
 * produce the override *inside* the StageResult — so the pipeline hash/caching sees it too.
 */
describe('Appearance overrides reach the stages', () => {
  const runWith = (appearance?: Parameters<typeof createColorStage>[0]) =>
    createSemanticPipeline([
      createGeometryStage(),
      createPatternStage(),
      createLayoutStage(),
      createMotionStage(),
      createColorStage(appearance),
      createMaterialStage(appearance),
    ]).run(input(0.5)).results

  const colorOut = (r: ReturnType<typeof runWith>) => r.color!.value as ColorStageOutput
  const materialOut = (r: ReturnType<typeof runWith>) => r.material!.value as MaterialStageOutput

  it('without appearance the defaults survive untouched (baseline guard)', () => {
    const plain = runWith()
    expect(colorOut(plain).colors[0]).toBe('hsl(210, 70%, 45%)')
    expect(materialOut(plain).materials[0]?.lineWidth).toBe(1.2)
    expect(materialOut(plain).materials[0]?.blendMode).toBe('screen')
    expect(plain).toEqual(runWith(undefined))
  })

  it('a lone color flattens the ramp to that color', () => {
    const colors = colorOut(runWith({ color: '#ff0000' })).colors
    expect(colors).toHaveLength(12)
    expect(new Set(colors)).toEqual(new Set(['#ff0000']))
  })

  it('two colors build an OKLab ramp and the material layer carries it through', () => {
    const r = runWith({ color: '#ff0000', colorSecondary: '#0000ff' })
    const colors = colorOut(r).colors
    expect(new Set(colors).size).toBeGreaterThan(1)
    expect(colors[0]).toMatch(/^rgb\(/)
    // the material stage resolves per-layer color from the color layer, not from the constant
    expect(materialOut(r).materials[0]?.color).toBe(colors[0])
  })

  it('an unmixable color degrades to flat instead of to black', () => {
    // `orange` is paintable by the browser but parseCSSColor cannot read it; silently mixing it
    // with a second endpoint would produce rgb(0,0,0) strokes.
    const colors = colorOut(runWith({ color: 'orange', colorSecondary: '#0000ff' })).colors
    expect(new Set(colors)).toEqual(new Set(['orange']))
  })

  it('lineWidth and blendMode override the material defaults', () => {
    const materials = materialOut(runWith({ lineWidth: 6, blendMode: 'multiply' })).materials
    expect(new Set(materials.map((m) => m.lineWidth))).toEqual(new Set([6]))
    expect(new Set(materials.map((m) => m.blendMode))).toEqual(new Set(['multiply']))
  })

  it('appearance participates in the stage input hash (cache must not collide)', () => {
    const ctx = { semantic: normalizeSemantic({}) } as never
    const base = createColorStage()
    const colored = createColorStage({ color: '#ff0000' })
    const thick = createMaterialStage({ lineWidth: 8 })
    const plainMaterial = createMaterialStage()
    expect(base.buildInput(ctx, {})).not.toEqual(colored.buildInput(ctx, {}))
    expect(plainMaterial.buildInput(ctx, {})).not.toEqual(thick.buildInput(ctx, {}))
    expect(thick.buildInput(ctx, {})).toMatchObject({ lineWidth: 8 })
  })
})
