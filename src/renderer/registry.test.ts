import { describe, it, expect } from 'vitest'
import {
  resolveRendererType,
  createRendererById,
  getRendererDefinition,
  listRendererDefinitions,
  registerRenderer,
} from './registry'

/**
 * M3-01 — Renderer Registry / Factory contract tests (node, no DOM).
 *
 * Proves GAP-005 is honoured without changing the default output: every request
 * stays pinned to Canvas2D this slice, while WebGL/WebGPU remain registered but
 * honestly flagged as not-yet-conforming.
 */
describe('renderer registry (M3-01)', () => {
  it("resolves 'auto' to canvas2d (default must not drift to WebGL in a browser)", () => {
    expect(resolveRendererType('auto')).toBe('canvas2d')
  })

  it('resolves an explicit canvas2d request to canvas2d', () => {
    expect(resolveRendererType('canvas2d')).toBe('canvas2d')
  })

  it("pins 'webgl'/'webgpu' to canvas2d this slice (not yet conformance-verified)", () => {
    expect(resolveRendererType('webgl')).toBe('canvas2d')
    expect(resolveRendererType('webgpu')).toBe('canvas2d')
  })

  it('creates a renderer instance by resolved id', () => {
    const renderer = createRendererById(resolveRendererType('auto'))
    expect(renderer.type).toBe('canvas2d')
    expect(renderer.capabilities.type).toBe('canvas2d')
  })

  it('registers the three built-in backends with honest conformance flags', () => {
    const defs = listRendererDefinitions()
    expect(defs.map((d) => d.id).sort()).toEqual(['canvas2d', 'webgl', 'webgpu'])
    expect(getRendererDefinition('canvas2d')?.conformsThisSlice).toBe(true)
    expect(getRendererDefinition('webgl')?.conformsThisSlice).toBe(false)
    expect(getRendererDefinition('webgpu')?.conformsThisSlice).toBe(false)
  })

  it('reports declared capabilities without assuming from the backend name', () => {
    // Canvas2D honestly declares no GPU instancing support.
    expect(getRendererDefinition('canvas2d')?.capabilities.supportsInstancing).toBe(false)
    expect(getRendererDefinition('canvas2d')?.capabilities.supportsGlow).toBe(true)
  })

  it('rejects duplicate registration so a backend cannot be silently shadowed', () => {
    expect(() =>
      registerRenderer({
        id: 'canvas2d',
        capabilities: getRendererDefinition('canvas2d')!.capabilities,
        conformsThisSlice: true,
        create: () => createRendererById('canvas2d'),
      }),
    ).toThrow(/already registered/)
  })
})
