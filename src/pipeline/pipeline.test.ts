import { describe, it, expect } from 'vitest'
import type { SemanticLayerId } from '../domain/seed'
import type {
  StageContext,
  StageDeterminism,
  StageDependency,
  StageKind,
  SemanticStage,
} from '../domain/stage'
import { createSemanticPipeline } from './pipeline'
import { stableStringify } from './hash'
import { PipelineError } from '../domain/errors'

interface StageOpts {
  deps?: StageDependency[]
  determinism?: StageDeterminism
  cacheable?: boolean
  kind?: StageKind
  version?: string
}

/** Build a deterministic test stage whose input depends only on named semantic keys. */
function makeStage(
  id: SemanticLayerId,
  usedKeys: (keyof StageContext['semantic'])[],
  execute: (ctx: StageContext) => unknown,
  opts: StageOpts = {},
): SemanticStage<unknown> {
  return {
    id,
    version: opts.version ?? '1.0.0',
    dependencies: opts.deps ?? [],
    determinism: opts.determinism ?? 'DETERMINISTIC',
    cacheable: opts.cacheable ?? true,
    kind: opts.kind ?? 'static',
    buildInput: (ctx) => {
      const declared: Record<string, number> = {}
      for (const k of usedKeys) declared[k] = ctx.semantic[k]
      return declared
    },
    execute: (_input, ctx) => execute(ctx),
  }
}

const viewport = { width: 800, height: 600 }
const baseInput = {
  semantic: { density: 0.5, complexity: 0.5, focus: 0.5, softness: 0.5 },
  seed: 42,
  viewport,
}

describe('Semantic Pipeline — graph validation', () => {
  it('rejects a dependency cycle', () => {
    const a = makeStage(
      'geometry',
      ['density'],
      () => 1,
      { deps: [{ stageId: 'color', required: true }] },
    )
    const b = makeStage(
      'color',
      ['focus'],
      () => 2,
      { deps: [{ stageId: 'geometry', required: true }] },
    )
    expect(() => createSemanticPipeline([a, b])).toThrowError(PipelineError)
    try {
      createSemanticPipeline([a, b])
    } catch (err) {
      expect((err as PipelineError).reason).toBe('DEPENDENCY_CYCLE')
    }
  })

  it('rejects a required dependency that is not registered', () => {
    const orphan = makeStage(
      'layout',
      ['density'],
      () => 1,
      { deps: [{ stageId: 'pattern', required: true }] },
    )
    let caught: PipelineError | undefined
    try {
      createSemanticPipeline([orphan])
    } catch (err) {
      caught = err as PipelineError
    }
    expect(caught?.reason).toBe('DEPENDENCY_MISSING')
  })

  it('rejects duplicate stage ids', () => {
    const a = makeStage('geometry', ['density'], () => 1)
    const b = makeStage('geometry', ['complexity'], () => 2)
    let caught: PipelineError | undefined
    try {
      createSemanticPipeline([a, b])
    } catch (err) {
      caught = err as PipelineError
    }
    expect(caught?.reason).toBe('DEPENDENCY_UNDECLARED')
  })
})

describe('Semantic Pipeline — deterministic order', () => {
  const buildGraph = (): SemanticStage<unknown>[] => [
    makeStage('color', ['focus'], (ctx) => ({ focus: ctx.semantic.focus })),
    makeStage(
      'geometry',
      ['density'],
      (ctx) => ({ density: ctx.semantic.density }),
    ),
    makeStage(
      'pattern',
      ['complexity'],
      (ctx) => ({ complexity: ctx.semantic.complexity }),
      { deps: [{ stageId: 'geometry', required: true }] },
    ),
    makeStage(
      'layout',
      ['density'],
      () => ({ ok: true }),
      { deps: [{ stageId: 'pattern', required: true }, { stageId: 'color', required: false }] },
    ),
    makeStage(
      'motion',
      ['complexity'],
      () => ({ moved: true }),
      { deps: [{ stageId: 'layout', required: true }] },
      { kind: 'dynamic', determinism: 'TIME_DEPENDENT', cacheable: false },
    ),
  ]

  it('produces the same FULL output regardless of registration order', () => {
    const forward = createSemanticPipeline(buildGraph())
    const reversed = createSemanticPipeline([...buildGraph()].reverse())

    const r1 = forward.run(baseInput, { mode: 'FULL' })
    const r2 = reversed.run(baseInput, { mode: 'FULL' })

    expect(r1.order).toEqual(r2.order)
    expect(r1.results).toEqual(r2.results)
  })

  it('respects declared dependency order, not array order', () => {
    const pipeline = createSemanticPipeline(buildGraph())
    const order = pipeline.run(baseInput).order
    expect(order.indexOf('geometry')).toBeLessThan(order.indexOf('pattern'))
    expect(order.indexOf('pattern')).toBeLessThan(order.indexOf('layout'))
    expect(order.indexOf('layout')).toBeLessThan(order.indexOf('motion'))
    expect(order.indexOf('color')).toBeLessThan(order.indexOf('layout'))
  })
})

describe('Semantic Pipeline — transactional commit', () => {
  it('preserves prior results when cancelled mid-run', () => {
    const controller = new AbortController()
    let armAbort = false
    const stages = [
      makeStage('geometry', ['density'], (ctx) => ({ density: ctx.semantic.density })),
      makeStage('color', ['focus'], () => 'c1'),
      makeStage(
        'layout',
        ['density'],
        (ctx) => {
          if (armAbort) controller.abort()
          return ctx.semantic
        },
        { deps: [{ stageId: 'geometry', required: true }] },
      ),
    ]
    const pipeline = createSemanticPipeline(stages)

    // First, a clean run establishes committed state.
    const first = pipeline.run(baseInput, { mode: 'FULL' })
    const committedBefore = pipeline.getCommitted()

    // Second, a run that aborts inside "layout" must not replace the commit.
    armAbort = true
    let caught: PipelineError | undefined
    try {
      pipeline.run({ ...baseInput, semantic: { ...baseInput.semantic, density: 0.9 } }, {
        mode: 'FULL',
        signal: controller.signal,
      })
    } catch (err) {
      caught = err as PipelineError
    }
    expect(caught?.reason).toBe('CANCELLED')
    expect(pipeline.getCommitted()).toBe(committedBefore)
    expect(pipeline.getCommitted()).toEqual(first.results)
  })

  it('preserves prior results when a stage throws (STAGE_FAILED)', () => {
    let fail = false
    const stages = [
      makeStage('geometry', ['density'], () => {
        if (fail) throw new Error('boom')
        return 'g'
      }),
      makeStage('color', ['focus'], () => 'c'),
    ]
    const pipeline = createSemanticPipeline(stages)
    const committedBefore = pipeline.run(baseInput).results

    fail = true
    let caught: PipelineError | undefined
    try {
      pipeline.run(baseInput, { mode: 'FULL' })
    } catch (err) {
      caught = err as PipelineError
    }
    expect(caught?.reason).toBe('STAGE_FAILED')
    expect(pipeline.getCommitted()).toBe(committedBefore)
  })
})

describe('hash — stableStringify', () => {
  it('sorts object keys for canonical output', () => {
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }))
  })

  it('throws on function values instead of silently dropping them', () => {
    expect(() => stableStringify({ fn: () => 1 })).toThrow(TypeError)
  })
})
