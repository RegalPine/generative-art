import { describe, it, expect } from 'vitest'
import {
  toAdapterCapabilities,
  presetRequirementsFor,
  negotiateForBackend,
} from './capability-bridge'
import { getRendererDefinition } from './registry'

/**
 * M3-06 — Capability bridge & honest degradation (node).
 *
 * Proves the two capability faces reconcile correctly and that an unsupported feature
 * is reported honestly (never disguised as supported).
 */
describe('capability bridge (M3-06)', () => {
  it('derives contract-face capabilities from the reported runtime flags', () => {
    const adapter = toAdapterCapabilities(getRendererDefinition('canvas2d')!.capabilities)
    expect(adapter.rendererId).toBe('canvas2d')
    expect(adapter.backend).toBe('canvas2d')
    expect(adapter.features).toContain('path-rendering')
    expect(adapter.features).toContain('blend-mode')
    expect(adapter.features).toContain('filter') // canvas2d supportsBlur
    expect(adapter.features).not.toContain('custom-shader') // only GPU backends claim shaders
    expect(adapter.limits.maxTextureSize).toBe(4096)
  })

  it("an explicit webgl mapping reports 'custom-shader' as a feature", () => {
    const adapter = toAdapterCapabilities(getRendererDefinition('webgl')!.capabilities)
    expect(adapter.backend).toBe('webgl')
    expect(adapter.features).toContain('custom-shader')
  })

  it('maps flow requirements and defaults for unknown presets (read-only)', () => {
    const flow = presetRequirementsFor('flow')
    expect(flow.needsGlow).toBe(true)
    expect(flow.blendModes).toContain('screen')
    // Unknown preset falls back to a Canvas2D-satisfiable default.
    expect(negotiateForBackend('canvas2d', 'nope')?.supported).toBe(true)
  })

  it('canvas2d honestly reports FULL support for the flow preset', () => {
    const result = negotiateForBackend('canvas2d', 'flow')
    expect(result?.supported).toBe(true)
    expect(result?.degraded).toBe(false)
    expect(result?.unsupported).toEqual([])
  })

  it('webgl honestly reports a glow shortfall rather than pretending support', () => {
    // WEBGL_CAPABILITIES.supportsGlow is false, but flow needs glow → degraded, not faked.
    const result = negotiateForBackend('webgl', 'flow')
    expect(result?.supported).toBe(false)
    expect(result?.degraded).toBe(true)
    expect(result?.unsupported).toContain('glow')
    expect(result?.fallbacks).toContain('no-glow')
  })
})
