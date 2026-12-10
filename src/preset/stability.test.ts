/**
 * M6-02 — Preset stability grading: the 8 vs 60 differential, made explicit.
 *
 * ADR-IMP-015 §12 V1 requires that the three `preset-baseline.test.ts` anchors stay
 * untouched; this test therefore only ever *reads* the global registry, and its central
 * assertion is the arithmetic ADR-IMP-015 is arguing about: 60 registered − 8 verified =
 * 52 experimental, with no id counted twice and none missing.
 */

import { describe, it, expect } from 'vitest'
import {
  BUILT_IN_PRESET_IDS,
  EXPERIMENTAL_PRESET_IDS,
  PRESET_STABILITY_SUMMARY,
  VERIFIED_PRESET_IDS,
  classifyPresetStability,
  isGradedPreset,
  isVerifiedPreset,
  listPresetSchemasByStability,
  listPresetsByStability,
  presetStabilityTable,
  stabilityOrExperimental,
} from './stability'
import { BUILT_IN_PRESETS, FLOW_PRESET } from './built-in'
import { listPresets, presetRegistry } from './registry'

describe('M6-02 the graded differential (ADR-IMP-015 §5 Option C)', () => {
  const registered = listPresets().length
  const verified = listPresetsByStability('verified').length

  it('spells out the numbers the ADR is arguing about', () => {
    expect(registered).toBe(60)
    expect(verified).toBe(8)
    expect(registered - verified).toBe(52)
  })

  it('agrees between the compile-time summary and the derived arrays', () => {
    expect(PRESET_STABILITY_SUMMARY.verified).toBe(VERIFIED_PRESET_IDS.length)
    expect(PRESET_STABILITY_SUMMARY.experimental).toBe(EXPERIMENTAL_PRESET_IDS.length)
    expect(PRESET_STABILITY_SUMMARY.total).toBe(BUILT_IN_PRESET_IDS.length)
    expect(PRESET_STABILITY_SUMMARY.verified + PRESET_STABILITY_SUMMARY.experimental).toBe(
      PRESET_STABILITY_SUMMARY.total,
    )
  })

  it('does not disturb the 60-item baseline just by being imported', () => {
    expect(presetRegistry.list()).toHaveLength(PRESET_STABILITY_SUMMARY.total)
    expect(new Set(presetRegistry.list())).toEqual(new Set(BUILT_IN_PRESET_IDS))
  })

  it('covers every built-in exactly once across the two grades', () => {
    const union = [...VERIFIED_PRESET_IDS, ...EXPERIMENTAL_PRESET_IDS]
    expect(union).toHaveLength(BUILT_IN_PRESET_IDS.length)
    expect(new Set(union)).toEqual(new Set(BUILT_IN_PRESET_IDS))
    expect(VERIFIED_PRESET_IDS.filter((id) => EXPERIMENTAL_PRESET_IDS.includes(id))).toEqual([])
  })

  it('grades the eight historically advertised presets, and only those', () => {
    expect([...VERIFIED_PRESET_IDS].sort()).toEqual(
      ['atmosphere', 'aurora', 'flow', 'mesh', 'organic', 'orbital', 'ribbon', 'wave'].sort(),
    )
    for (const id of VERIFIED_PRESET_IDS) {
      expect(classifyPresetStability(id)).toBe('verified')
      expect(isVerifiedPreset(id)).toBe(true)
    }
  })

  it('keeps the remaining fifty-two reachable but un-promised', () => {
    expect(EXPERIMENTAL_PRESET_IDS).toHaveLength(52)
    for (const id of EXPERIMENTAL_PRESET_IDS.slice(0, 5)) {
      expect(classifyPresetStability(id)).toBe('experimental')
      expect(isVerifiedPreset(id)).toBe(false)
    }
  })
})

describe('M6-02 classification API', () => {
  it('answers undefined for ids it has never seen (no laundered promise)', () => {
    expect(classifyPresetStability('flow-2')).toBeUndefined()
    expect(classifyPresetStability('')).toBeUndefined()
  })

  it('degrades unknown ids to experimental in the total variant only', () => {
    expect(stabilityOrExperimental('flow-2')).toBe('experimental')
    expect(stabilityOrExperimental('flow')).toBe('verified')
  })

  it('exposes a complete per-id table', () => {
    const table = presetStabilityTable()
    expect(Object.keys(table)).toHaveLength(PRESET_STABILITY_SUMMARY.total)
    expect(Object.values(table).filter((grade) => grade === 'verified')).toHaveLength(
      PRESET_STABILITY_SUMMARY.verified,
    )
    expect(table[FLOW_PRESET.id]).toBe('verified')
  })

  it('maps grades back onto preset objects', () => {
    const verified = listPresetSchemasByStability('verified')
    expect(verified).toHaveLength(PRESET_STABILITY_SUMMARY.verified)
    expect(verified.map((preset) => preset.id).sort()).toEqual([...VERIFIED_PRESET_IDS].sort())
    expect(listPresetSchemasByStability('experimental')).toHaveLength(
      PRESET_STABILITY_SUMMARY.experimental,
    )
    for (const preset of [...verified, ...listPresetSchemasByStability('experimental')]) {
      expect(isGradedPreset(preset)).toBe(true)
    }
    expect(isGradedPreset({ ...FLOW_PRESET, id: 'user-made' })).toBe(false)
  })

  it('never hands out the module-level arrays for mutation', () => {
    expect(Object.isFrozen(VERIFIED_PRESET_IDS)).toBe(true)
    expect(Object.isFrozen(EXPERIMENTAL_PRESET_IDS)).toBe(true)
    expect(Object.isFrozen(BUILT_IN_PRESET_IDS)).toBe(true)
    expect(() => {
      ;(listPresetsByStability('verified') as unknown as string[]).push('injected')
    }).toThrow(TypeError)
    expect(listPresetsByStability('verified')).toHaveLength(PRESET_STABILITY_SUMMARY.verified)
  })

  it('derives ids from the same objects the registry holds (no string drift)', () => {
    expect(BUILT_IN_PRESETS.map((preset) => preset.id)).toEqual([...BUILT_IN_PRESET_IDS])
    expect(new Set(BUILT_IN_PRESET_IDS).size).toBe(PRESET_STABILITY_SUMMARY.total)
  })
})
