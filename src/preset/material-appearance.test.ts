/**
 * The middle level of the appearance chain: `preset.material` → {@link AppearanceParameters}.
 *
 * These are pure projections, so the tests need no DOM and no renderer: what matters is
 * (a) which declaration fields survive the projection, (b) that preset data is validated
 * exactly like user input, and (c) the precedence rules of `resolveAppearance` — including
 * the one rule that is *not* a plain field-by-field merge (the color pair).
 */

import { describe, expect, it } from 'vitest'
import { presetMaterialToAppearance, resolveAppearance } from './material-appearance'
import { DEFAULT_APPEARANCE, normalizeAppearance } from '../domain/appearance'
import { AURORA_PRESET, FLOW_PRESET } from './built-in'

describe('presetMaterialToAppearance', () => {
  it('projects exactly the fields the appearance channel can express', () => {
    expect(
      presetMaterialToAppearance({
        color: { value: '#123456', secondary: '#654321' },
        lineWidth: 3,
        blendMode: 'multiply',
      }),
    ).toEqual({ color: '#123456', colorSecondary: '#654321', lineWidth: 3, blendMode: 'multiply' })
  })

  it('reads the real built-in declarations (the GAP-007 evidence, now live)', () => {
    // FLOW_PRESET declares a gradient too, which the channel cannot express — it must
    // not leak into the projection as some invented field.
    expect(presetMaterialToAppearance(FLOW_PRESET.material)).toEqual({
      color: '#4488cc',
      blendMode: 'normal',
    })
    expect(presetMaterialToAppearance(AURORA_PRESET.material)).toEqual({
      color: '#44cc88',
      blendMode: 'screen',
    })
  })

  it('returns the shared empty override for a preset without material', () => {
    // Identity matters: callers rely on the empty override being a no-op so a
    // material-free preset keeps its own constants byte-for-byte.
    expect(presetMaterialToAppearance(undefined)).toBe(DEFAULT_APPEARANCE)
    expect(presetMaterialToAppearance(null)).toBe(DEFAULT_APPEARANCE)
    expect(presetMaterialToAppearance({})).toEqual({})
  })

  it('validates preset data exactly like user input', () => {
    // A blank color is meaningless, and a declaration is not a licence to bypass the
    // lineWidth bounds.
    expect(presetMaterialToAppearance({ color: { value: '   ' }, lineWidth: 9999 })).toEqual({
      lineWidth: 512,
    })
    expect(presetMaterialToAppearance({ lineWidth: Number.NaN })).toEqual({})
    expect(presetMaterialToAppearance({ color: { value: ' #abc ' } })).toEqual({ color: '#abc' })
  })
})

describe('resolveAppearance', () => {
  const material = {
    color: { value: '#4488cc', secondary: '#88ccff' },
    lineWidth: 3,
    blendMode: 'multiply' as const,
  }

  it('with no user override the preset declaration is the whole appearance', () => {
    expect(resolveAppearance(material, normalizeAppearance({}))).toEqual(
      presetMaterialToAppearance(material),
    )
  })

  it('with no preset material the user override is the whole appearance', () => {
    const user = normalizeAppearance({ color: '#ff0000', lineWidth: 8 })
    expect(resolveAppearance(undefined, user)).toEqual(user)
    expect(resolveAppearance(null, DEFAULT_APPEARANCE)).toEqual({})
  })

  it('lineWidth / blendMode merge field by field — the user only states what changes', () => {
    expect(resolveAppearance(material, normalizeAppearance({ lineWidth: 8 }))).toEqual({
      color: '#4488cc',
      colorSecondary: '#88ccff',
      lineWidth: 8,
      blendMode: 'multiply',
    })
  })

  it('a user base color takes the whole pair: the preset endpoint is dropped', () => {
    // Pairing '#ff0000' with the preset's '#88ccff' would paint a gradient nobody asked
    // for, so the pair belongs to whoever states the base.
    expect(resolveAppearance(material, normalizeAppearance({ color: '#ff0000' }))).toEqual({
      color: '#ff0000',
      lineWidth: 3,
      blendMode: 'multiply',
    })
  })

  it('a lone user endpoint keeps the preset base (an endpoint alone is not a color)', () => {
    expect(resolveAppearance(material, normalizeAppearance({ colorSecondary: '#00ff00' }))).toEqual(
      { color: '#4488cc', colorSecondary: '#00ff00', lineWidth: 3, blendMode: 'multiply' },
    )
  })

  it('the result is frozen, like every other appearance descriptor', () => {
    const resolved = resolveAppearance(material, normalizeAppearance({}))
    expect(Object.isFrozen(resolved)).toBe(true)
  })
})
