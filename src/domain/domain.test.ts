import { describe, it, expect } from 'vitest'
import { normalizeSemantic, DEFAULT_SEMANTIC_PARAMETERS, type SemanticParameters } from './semantic'
import { deriveStageSeed, SEMANTIC_LAYER_IDS, type SemanticLayerId } from './seed'
import { createPipelineError, PipelineError, type PipelineErrorReason } from './errors'
import { normalizeAppearance, sameAppearance, DEFAULT_APPEARANCE } from './appearance'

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

describe('normalizeAppearance (line color / width overrides)', () => {
  it('keeps every unset field unset — an empty result means "no override"', () => {
    for (const input of [undefined, null, {}, { color: '' }, { color: '   ' }]) {
      expect(normalizeAppearance(input)).toEqual({})
    }
    expect(normalizeAppearance()).toEqual(DEFAULT_APPEARANCE)
  })

  it('trims tokens but never rewrites them', () => {
    const result = normalizeAppearance({ color: '  #f00  ', blendMode: '  screen ' })
    expect(result.color).toBe('#f00')
    expect(result.blendMode).toBe('screen')
  })

  it('is not a color validator: an unknown token still reaches the layer', () => {
    // Rejecting here would silently restore the default palette, which is a worse
    // failure mode than letting the browser/renderer decide.
    expect(normalizeAppearance({ color: 'not-a-color' }).color).toBe('not-a-color')
  })

  it('drops a non-finite lineWidth but clamps a finite one into [0.1, 512]', () => {
    expect(normalizeAppearance({ lineWidth: Number.NaN })).toEqual({})
    expect(normalizeAppearance({ lineWidth: Number.POSITIVE_INFINITY })).toEqual({})
    expect(normalizeAppearance({ lineWidth: '3' as unknown as number })).toEqual({})
    expect(normalizeAppearance({ lineWidth: 0 }).lineWidth).toBe(0.1)
    expect(normalizeAppearance({ lineWidth: 4096 }).lineWidth).toBe(512)
    expect(normalizeAppearance({ lineWidth: 3 }).lineWidth).toBe(3)
  })

  it('is deterministic and frozen, like normalizeSemantic', () => {
    const input = { color: '#abc', colorSecondary: '#def', lineWidth: 2, blendMode: 'overlay' }
    const result = normalizeAppearance(input)
    expect(result).toEqual(normalizeAppearance(input))
    expect(Object.isFrozen(result)).toBe(true)
  })

  it('stays plain data (hashable by the stage cache, no methods or prototypes)', () => {
    const result = normalizeAppearance({ color: '#abc', lineWidth: 2 })
    expect(JSON.parse(JSON.stringify(result))).toEqual({ color: '#abc', lineWidth: 2 })
    expect(Object.getOwnPropertySymbols(result)).toEqual([])
  })
})

describe('sameAppearance', () => {
  it('compares field-by-field, not by identity', () => {
    expect(
      sameAppearance(
        normalizeAppearance({ color: '#f00' }),
        normalizeAppearance({ color: '#f00' }),
      ),
    ).toBe(true)
    expect(
      sameAppearance(
        normalizeAppearance({ color: '#f00' }),
        normalizeAppearance({ color: '#00f' }),
      ),
    ).toBe(false)
  })

  it('distinguishes an unset field from a set one (needed for update() change detection)', () => {
    expect(sameAppearance(DEFAULT_APPEARANCE, normalizeAppearance({ lineWidth: 1 }))).toBe(false)
    expect(sameAppearance(DEFAULT_APPEARANCE, normalizeAppearance({}))).toBe(true)
  })
})
