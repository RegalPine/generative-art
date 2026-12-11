/**
 * CSS Variable parser — reads --ga-* variables from DOM.
 *
 * SSR-safe: only accesses DOM when explicitly called.
 * Supports hot-update via MutationObserver / getComputedStyle polling.
 *
 * Core variables:
 *   --ga-density, --ga-complexity, --ga-energy, --ga-softness,
 *   --ga-depth, --ga-rhythm, --ga-turbulence, --ga-focus
 *
 * Appearance variables:
 *   --ga-color, --ga-color-secondary, --ga-line-width
 *
 * `--ga-blend-mode` deliberately does not exist: compositing interacts with the layer stack and
 * the post-process pipeline, so it stays a programmatic `appearance.blendMode` where the
 * `BlendMode` union can actually reject a typo.
 */

import type { GenerativeArtConfig, SemanticArtConfig } from '../core/types'

/** The public appearance config shape, as it appears on `GenerativeArtConfig`. */
type Appearance = NonNullable<GenerativeArtConfig['appearance']>

/** What `parseCSSVariables` returns: the intent knobs, plus appearance only when one is set. */
type CSSVariableRead = Partial<SemanticArtConfig> & {
  appearance?: Appearance
}

/**
 * Writable projection of {@link Appearance}.
 *
 * The public shape is readonly because it is a *snapshot* handed to the pipeline (its fields feed
 * `inputHash`), but the loops below build one up field by field, so they need the mutable form. The
 * readonly type is restored at the return boundary.
 */
type MutableAppearance = { -readonly [K in keyof Appearance]: Appearance[K] }

/** CSS variable name → semantic config key mapping */
const CSS_VAR_MAP: Record<string, keyof SemanticArtConfig> = {
  '--ga-density': 'density',
  '--ga-complexity': 'complexity',
  '--ga-energy': 'energy',
  '--ga-softness': 'softness',
  '--ga-depth': 'depth',
  '--ga-rhythm': 'rhythm',
  '--ga-turbulence': 'turbulence',
  '--ga-focus': 'focus',
}

/**
 * CSS variable name → appearance config key mapping.
 *
 * Kept apart from `CSS_VAR_MAP` because the two groups are not the same kind of number: the eight
 * intent knobs are normalized to [0, 1], whereas a color is an opaque token and a line width is an
 * unbounded pixel value. Sharing one map would route them through `parseFloat` + `clamp01` and
 * silently turn `#f00` into `NaN` and `3` into `1`.
 */
const APPEARANCE_VAR_MAP: Record<string, keyof Appearance> = {
  '--ga-color': 'color',
  '--ga-color-secondary': 'colorSecondary',
  '--ga-line-width': 'lineWidth',
}

/** All CSS variable names (intent + appearance) */
export const CSS_VARIABLES = [...Object.keys(CSS_VAR_MAP), ...Object.keys(APPEARANCE_VAR_MAP)]

/** The appearance subset, for hosts that build a control panel and must not clamp these. */
export const APPEARANCE_VARIABLES = Object.keys(APPEARANCE_VAR_MAP)

/** Parse CSS variables from an element's computed style */
export function parseCSSVariables(element: HTMLElement): CSSVariableRead {
  const computed = getComputedStyle(element)
  const config: CSSVariableRead = {}

  for (const [cssVar, key] of Object.entries(CSS_VAR_MAP)) {
    const rawValue = computed.getPropertyValue(cssVar).trim()
    if (rawValue) {
      const value = parseFloat(rawValue)
      if (!isNaN(value)) {
        config[key] = clamp01(value)
      }
    }
  }

  const appearance: MutableAppearance = {}
  let hasAppearance = false
  for (const [cssVar, key] of Object.entries(APPEARANCE_VAR_MAP)) {
    const rawValue = computed.getPropertyValue(cssVar).trim()
    if (!rawValue) continue
    if (key === 'lineWidth') {
      const width = parseFloat(rawValue)
      // A non-positive width makes the layer invisible rather than thin, so it is rejected
      // outright and the preset's own default survives.
      if (Number.isFinite(width) && width > 0) {
        appearance.lineWidth = width
        hasAppearance = true
      }
      continue
    }
    if (key === 'colorSecondary') {
      appearance.colorSecondary = rawValue
    } else {
      appearance.color = rawValue
    }
    hasAppearance = true
  }
  // Absent rather than empty: `{}` would still count as an appearance patch downstream.
  if (hasAppearance) config.appearance = appearance

  return config
}

/** Clamp value to [0, 1] */
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/** Create a CSS variable observer that calls back on changes */
export function createCSSObserver(
  element: HTMLElement,
  onChange: (config: CSSVariableRead) => void,
): { start(): void; stop(): void } {
  let lastValues: CSSVariableRead = {}
  let intervalId: ReturnType<typeof setInterval> | null = null

  function check(): void {
    const current = parseCSSVariables(element)
    const changed = hasChanged(lastValues, current)
    if (changed) {
      lastValues = current
      onChange(current)
    }
  }

  return {
    start(): void {
      // Poll every 200ms for CSS variable changes
      intervalId = setInterval(check, 200)
    },
    stop(): void {
      if (intervalId !== null) {
        clearInterval(intervalId)
        intervalId = null
      }
    },
  }
}

/** Check if two config objects differ */
function hasChanged(a: CSSVariableRead, b: CSSVariableRead): boolean {
  // `Object.values`, not `Object.keys`: the maps are keyed by CSS variable name (`--ga-density`)
  // while the parsed config is keyed by config field (`density`). Reading `a['--ga-density']` on
  // both sides is always `undefined`, so the old comparison never reported a change and the
  // observer was silently inert for every variable.
  for (const key of Object.values(CSS_VAR_MAP)) {
    if (a[key] !== b[key]) return true
  }
  // Without the appearance loop a recolour would still be missed, since all intent keys stay equal.
  for (const key of Object.values(APPEARANCE_VAR_MAP)) {
    if (a.appearance?.[key] !== b.appearance?.[key]) return true
  }
  return false
}

/**
 * Generate CSS variable declarations from a config.
 *
 * Accepts the appearance patch as well, so a host can round-trip
 * `parseCSSVariables` → mutate → `semanticToCSSVariables` without losing the color.
 */
export function semanticToCSSVariables(
  config: SemanticArtConfig & { appearance?: Appearance },
): string {
  const lines: string[] = []
  for (const [cssVar, key] of Object.entries(CSS_VAR_MAP)) {
    const value = config[key]
    if (value !== undefined) {
      lines.push(`${cssVar}: ${value}`)
    }
  }
  const appearance = config.appearance
  if (appearance !== undefined) {
    for (const [cssVar, key] of Object.entries(APPEARANCE_VAR_MAP)) {
      const value = appearance[key as keyof typeof appearance]
      if (value !== undefined) {
        lines.push(`${cssVar}: ${value}`)
      }
    }
  }
  return lines.join(';\n')
}
