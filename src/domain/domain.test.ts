import { describe, it, expect } from 'vitest'
import { normalizeSemantic, DEFAULT_SEMANTIC_PARAMETERS, type SemanticParameters } from './semantic'
import { deriveStageSeed, SEMANTIC_LAYER_IDS, type SemanticLayerId } from './seed'
import { createPipelineError, PipelineError, type PipelineErrorReason } from './errors'

describe('normalizeSemantic (GAP-024)', () => {
  it('is deterministic: identical inputs yield deep-equal outputs', () => {
    const input = { density: 0.3, energy: 0.9 }
    expect(normalizeSemantic(input)).toEqual(normalizeSemantic(input))
  })

  it('falls back to the neutral default for non-finite values', () => {
    const result = normalizeSemantic({
      density: Number.NaN,
      complexity: Number.POSITIVE_INFINITY,
      energy: Number.NEGATIVE_INFINITY,
    })
    expect(result.density).toBe(0.5)
    expect(result.complexity).toBe(0.5)
    expect(result.energy).toBe(0.5)
    // no NaN leaks through
    for (const key of Object.keys(result) as (keyof SemanticParameters)[]) {
      expect(Number.isFinite(result[key])).toBe(true)
    }
  })

  it('clamps finite values into [0, 1]', () => {
    const result = normalizeSemantic({ density: 2, focus: -3 })
    expect(result.density).toBe(1)
    expect(result.focus).toBe(0)
  })

  it('returns the neutral default for undefined input, frozen', () => {
    const result = normalizeSemantic()
    expect(result).toEqual(DEFAULT_SEMANTIC_PARAMETERS)
    expect(Object.isFrozen(result)).toBe(true)
  })
})

describe('deriveStageSeed (order-independence)', () => {
  it('is a pure function of (masterSeed, layerId)', () => {
    expect(deriveStageSeed(42, 'geometry')).toBe(deriveStageSeed(42, 'geometry'))
    expect(deriveStageSeed(42, 'geometry')).not.toBe(deriveStageSeed(43, 'geometry'))
  })

  it('produces the same result regardless of the order layers are derived in', () => {
    const forward = SEMANTIC_LAYER_IDS.map((id) => deriveStageSeed(1337, id))
    const reversed = [...SEMANTIC_LAYER_IDS].reverse().map((id) => deriveStageSeed(1337, id))
    // align by layer id, not by call order
    const a = Object.fromEntries(SEMANTIC_LAYER_IDS.map((id, i) => [id, forward[i]]))
    const b = Object.fromEntries(
      [...SEMANTIC_LAYER_IDS].reverse().map((id, i) => [id, reversed[i]]),
    )
    expect(a).toEqual(b)
  })

  it('yields distinct sub-seeds across the six layers', () => {
    const seeds = SEMANTIC_LAYER_IDS.map((id) => deriveStageSeed(7, id))
    expect(new Set(seeds).size).toBe(SEMANTIC_LAYER_IDS.length)
  })

  it('treats the SemanticLayerId set as closed (exactly six values)', () => {
    const expected: readonly SemanticLayerId[] = [
      'geometry',
      'pattern',
      'layout',
      'motion',
      'color',
      'material',
    ]
    expect(SEMANTIC_LAYER_IDS).toEqual(expected)
    expect(SEMANTIC_LAYER_IDS).toHaveLength(6)
  })
})

describe('createPipelineError', () => {
  it('carries a machine-readable reason and Error identity', () => {
    const reason: PipelineErrorReason = 'DEPENDENCY_CYCLE'
    const err = createPipelineError(reason, 'a→b→a')
    expect(err).toBeInstanceOf(PipelineError)
    expect(err).toBeInstanceOf(Error)
    expect(err.reason).toBe(reason)
    expect(err.name).toBe('PipelineError')
  })

  it('preserves an optional cause', () => {
    const cause = new Error('boom')
    const err = createPipelineError('STAGE_FAILED', 'geometry failed', cause)
    expect(err.cause).toBe(cause)
  })
})
