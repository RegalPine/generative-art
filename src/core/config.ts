/**
 * Configuration normalization and resolution.
 *
 * Priority chain (low → high):
 *   Default → Preset → Theme → CSS → Data Attribute → JavaScript → Runtime update()
 */

import type { AppearanceConfig, GenerativeArtConfig, SemanticArtConfig } from './types'
import { normalizeAppearance, type AppearanceParameters } from '../domain/appearance'

/** Default semantic configuration values */
export const DEFAULT_SEMANTIC: Required<SemanticArtConfig> = {
  density: 0.5,
  complexity: 0.5,
  energy: 0.5,
  softness: 0.5,
  depth: 0.5,
  rhythm: 0.5,
  turbulence: 0.5,
  focus: 0.5,
}

/** Clamp a value to [0, 1] range */
function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Normalize semantic config, filling defaults and clamping values */
export function normalizeSemanticConfig(
  config: Partial<SemanticArtConfig> | undefined,
): Required<SemanticArtConfig> {
  const merged = { ...DEFAULT_SEMANTIC, ...config }
  return {
    density: clamp01(merged.density),
    complexity: clamp01(merged.complexity),
    energy: clamp01(merged.energy),
    softness: clamp01(merged.softness),
    depth: clamp01(merged.depth),
    rhythm: clamp01(merged.rhythm),
    turbulence: clamp01(merged.turbulence),
    focus: clamp01(merged.focus),
  }
}

/**
 * Normalize appearance overrides into the plain-data descriptor the stages read.
 *
 * @remarks
 * Unlike {@link normalizeSemanticConfig} the result keeps absent fields absent:
 * "not configured" and "configured to the layer's own default" must stay
 * distinguishable, otherwise an empty config would pin every preset to one color
 * and one width. Validation (trim, clamp, drop non-finite) lives in
 * `domain/appearance.ts`.
 */
export function normalizeAppearanceConfig(config?: AppearanceConfig): AppearanceParameters {
  return normalizeAppearance(config)
}

/** Normalize full GenerativeArtConfig with defaults */
export function normalizeConfig(config: GenerativeArtConfig): Required<
  Omit<GenerativeArtConfig, 'target' | 'preset' | 'semantic' | 'appearance'>
> & {
  target: GenerativeArtConfig['target']
  preset: GenerativeArtConfig['preset']
  semantic: Required<SemanticArtConfig>
  appearance: AppearanceParameters
} {
  return {
    target: config.target,
    preset: config.preset,
    seed: config.seed ?? Date.now(),
    renderer: config.renderer ?? 'auto',
    maxDpr: config.maxDpr ?? 2,
    animated: config.animated ?? true,
    semantic: normalizeSemanticConfig(config.semantic),
    appearance: normalizeAppearanceConfig(config.appearance),
  }
}
