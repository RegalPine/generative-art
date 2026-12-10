/**
 * M6-02 — Preset stability grading (ADR-IMP-015 §5 Option C, mechanism only).
 *
 * The engine ships 60 built-in presets while the public promise historically covered 8.
 * ADR-IMP-015 decides *which number the README should claim* — that decision is still
 * `Proposed` and its prerequisite (ADR-IMP-014 visual-quality criteria) lands in M7.
 * What M6 can deliver without pre-empting that ruling is the **mechanism**: a graded,
 * queryable exposure of the gap, so the 52-preset difference stops being invisible.
 *
 * Deliberate non-actions:
 *  - `PresetSchema` gains no required field and `built-in.ts` is not edited (1,192 lines,
 *    and `preset-baseline.test.ts:161/178/212-214` anchor its 60-item contract). Grading
 *    is a side table keyed by id, so GAP-007 stays `identified`.
 *  - Nothing is registered into the global `presetRegistry` here; this module reads the
 *    pure `BUILT_IN_PRESETS` array only. Importing it therefore has zero lifecycle effect.
 *  - The README's advertised count is untouched — see the ADR's own migration path.
 *
 * The grade vocabulary mirrors `Stability` in `src/extension/types.ts` structurally, but
 * is re-declared locally: `src/preset/**` must not depend on `src/extension/**` (the
 * dependency runs the other way — extensions describe presets).
 */

import type { PresetSchema } from './types'
import {
  AURORA_PRESET,
  ATMOSPHERE_PRESET,
  BUILT_IN_PRESETS,
  FLOW_PRESET,
  MESH_PRESET,
  ORGANIC_PRESET,
  ORBITAL_PRESET,
  RIBBON_PRESET,
  WAVE_PRESET,
} from './built-in'

/** Two grades, no third: deprecation is a lifecycle concern, not a promise level. */
export type PresetStability = 'verified' | 'experimental'

/**
 * The presets the README has always stood behind, taken from their *named exports*
 * rather than re-typed strings — a renamed id moves with the object it belongs to.
 */
export const VERIFIED_PRESET_IDS: readonly string[] = Object.freeze([
  FLOW_PRESET.id,
  AURORA_PRESET.id,
  WAVE_PRESET.id,
  RIBBON_PRESET.id,
  ORGANIC_PRESET.id,
  ORBITAL_PRESET.id,
  MESH_PRESET.id,
  ATMOSPHERE_PRESET.id,
])

/** Every built-in id, in declaration order. */
export const BUILT_IN_PRESET_IDS: readonly string[] = Object.freeze(
  BUILT_IN_PRESETS.map((preset) => preset.id),
)

const VERIFIED_SET: ReadonlySet<string> = new Set(VERIFIED_PRESET_IDS)
const BUILT_IN_SET: ReadonlySet<string> = new Set(BUILT_IN_PRESET_IDS)

/**
 * Everything shipped but not promised: the remaining 52. Derived, not hand-listed, so a
 * newly added built-in preset is `experimental` by default — the honest direction of
 * failure for an omission (an ungraded preset never acquires a promise).
 */
export const EXPERIMENTAL_PRESET_IDS: readonly string[] = Object.freeze(
  BUILT_IN_PRESET_IDS.filter((id) => !VERIFIED_SET.has(id)),
)

/**
 * The headline numbers of ADR-IMP-015 written down as a compile-time literal, so the
 * drift is *asserted* instead of implied. `stability.test.ts` re-derives these from the
 * arrays above and fails if the two facts ever disagree.
 */
export const PRESET_STABILITY_SUMMARY = {
  verified: 8,
  experimental: 52,
  total: 60,
} as const

/**
 * Grade one preset id, or `undefined` when the id is not a graded built-in.
 *
 * `undefined` rather than a default grade on purpose: a typo in a call site must not be
 * laundered into `experimental` (which reads like "we checked it") or into `verified`.
 * Callers that need a total function use {@link stabilityOrExperimental}.
 */
export function classifyPresetStability(id: string): PresetStability | undefined {
  if (!BUILT_IN_SET.has(id)) return undefined
  return VERIFIED_SET.has(id) ? 'verified' : 'experimental'
}

/** Total variant: unknown ids degrade to `experimental` (never to a promise). */
export function stabilityOrExperimental(id: string): PresetStability {
  return classifyPresetStability(id) ?? 'experimental'
}

/** Is this id one of the eight the engine promises? Unknown ids answer `false`. */
export function isVerifiedPreset(id: string): boolean {
  return VERIFIED_SET.has(id)
}

/** Built-in ids carrying the requested grade, in declaration order. */
export function listPresetsByStability(stability: PresetStability): readonly string[] {
  return stability === 'verified' ? VERIFIED_PRESET_IDS : EXPERIMENTAL_PRESET_IDS
}

/** The preset objects themselves, for hosts that render a catalogue UI. */
export function listPresetSchemasByStability(stability: PresetStability): readonly PresetSchema[] {
  const wanted = new Set(listPresetsByStability(stability))
  return BUILT_IN_PRESETS.filter((preset) => wanted.has(preset.id))
}

/** Per-preset grade table, useful for serialising the whole claim into a manifest. */
export function presetStabilityTable(): Readonly<Record<string, PresetStability>> {
  const table: Record<string, PresetStability> = {}
  for (const id of BUILT_IN_PRESET_IDS) {
    table[id] = VERIFIED_SET.has(id) ? 'verified' : 'experimental'
  }
  return table
}

/**
 * Does `preset` come from the graded built-in set? False for user-registered presets,
 * which have no grade until their author declares one through the extension manifest.
 */
export function isGradedPreset(preset: PresetSchema): boolean {
  return BUILT_IN_PRESET_IDS.includes(preset.id)
}
