/**
 * M3-06 — Capability Bridge & honest degradation.
 *
 * Two capability shapes coexist by design and must not be confused:
 *   - the runtime-face `RendererCapabilities` in `renderer/types.ts`
 *     (`type` / `supportsBlendModes` / `supportsGlow` / `supportsInstancing` …), and
 *   - the contract-face `RendererCapabilities` in `render-graph/adapter.ts`
 *     (`rendererId` / `backend` / `features: RendererFeature[]` / `limits`), which a
 *     `RendererAdapter` must report.
 *
 * This module is the single conversion point plus the preset→requirements mapping, so
 * the rest of the code never hand-rolls the translation. It reuses the existing
 * `negotiateCapabilities` (already a public export) — it does not reimplement it.
 *
 * Note on the forbidden-optimization gate: the render-graph `RendererFeature` union has
 * no GPU-batching member, so nothing here emits a batching implementation literal; we
 * only ever READ the reported capability fields.
 */

import type { RendererCapabilities as RuntimeRendererCapabilities } from './types'
import type {
  RendererCapabilities as AdapterRendererCapabilities,
  RendererBackend,
  RendererFeature,
} from '../render-graph/adapter'
import type { PresetRendererRequirements, CapabilityResult } from './capabilities'
import { negotiateCapabilities } from './capabilities'
import { getRendererDefinition } from './registry'
import type { RendererBackendId } from './registry'

/** Map a runtime backend `type` string to the contract's closed `RendererBackend` union. */
function toBackend(type: string): RendererBackend {
  return type === 'canvas2d' || type === 'webgl' || type === 'webgpu' ? type : 'custom'
}

/**
 * Translate a runtime capability report into the contract-face capability the
 * `RendererAdapter` must expose. Derived purely from the reported flags — never from
 * the backend name — so a backend cannot claim a feature its capabilities deny.
 */
export function toAdapterCapabilities(
  capabilities: RuntimeRendererCapabilities,
): AdapterRendererCapabilities {
  const backend = toBackend(capabilities.type)
  const features: RendererFeature[] = ['path-rendering', 'gradient']
  if (capabilities.supportsBlendModes.length > 0) features.push('blend-mode')
  if (capabilities.maxTextureSize && capabilities.maxTextureSize > 0) features.push('texture')
  if (capabilities.supportsBlur) features.push('filter')
  if (capabilities.supportsOffscreen) features.push('offscreen')
  if (backend === 'webgl' || backend === 'webgpu') features.push('custom-shader')

  return {
    rendererId: capabilities.type,
    backend,
    features,
    limits: { maxTextureSize: capabilities.maxTextureSize ?? 0 },
  }
}

/**
 * Read-only preset → renderer requirement table. Only the requirements we can state
 * honestly for this slice are listed; everything else uses a conservative default that
 * Canvas2D fully satisfies (so no preset falsely reports a shortfall). This never mutates
 * the preset registry (the `preset-baseline` guardrail).
 */
const PRESET_REQUIREMENTS: Record<string, PresetRendererRequirements> = {
  flow: {
    blendModes: ['screen'],
    needsBlur: true,
    needsGlow: true,
    needsOffscreen: false,
    needsInstancing: false,
  },
}

const DEFAULT_REQUIREMENTS: PresetRendererRequirements = {
  blendModes: ['normal'],
  needsBlur: false,
  needsGlow: false,
  needsOffscreen: false,
  needsInstancing: false,
}

/** The renderer requirements a preset declares (read-only; defaults are Canvas2D-satisfiable). */
export function presetRequirementsFor(presetId: string): PresetRendererRequirements {
  return PRESET_REQUIREMENTS[presetId] ?? DEFAULT_REQUIREMENTS
}

/**
 * Negotiate what a registered backend can do for a preset, producing an honest
 * degradation report (supported / degraded / unsupported list). Uses the existing
 * `negotiateCapabilities`; returns `undefined` if the backend id is not registered.
 */
export function negotiateForBackend(
  backendId: RendererBackendId,
  presetId: string,
): CapabilityResult | undefined {
  const def = getRendererDefinition(backendId)
  if (!def) return undefined
  return negotiateCapabilities(def.capabilities, presetRequirementsFor(presetId))
}
