import { describe, it, expect } from 'vitest'
import { resolveSelection } from './selection'

/**
 * M3-05 — Selection policy tests (node, deterministic).
 *
 * Locks the GAP-005 contract: config is honoured, the default never drifts off
 * Canvas2D this slice, and strict mode refuses implicit fallback.
 */
describe('renderer selection policy (M3-05)', () => {
  it("'auto' resolves to canvas2d with no fallback (default stability)", () => {
    const r = resolveSelection('auto', 'preferred')
    expect(r.rendererId).toBe('canvas2d')
    expect(r.ok).toBe(true)
    expect(r.fallbackUsed).toBe(false)
  })

  it("explicit 'canvas2d' is used directly (no fallback)", () => {
    const r = resolveSelection('canvas2d', 'preferred')
    expect(r.rendererId).toBe('canvas2d')
    expect(r.fallbackUsed).toBe(false)
    expect(r.ok).toBe(true)
  })

  it("'webgl' under preferred honestly falls back to canvas2d with a warning", () => {
    const r = resolveSelection('webgl', 'preferred')
    expect(r.rendererId).toBe('canvas2d')
    expect(r.fallbackUsed).toBe(true)
    expect(r.ok).toBe(true)
    expect(
      r.diagnostics.some((d) => d.code === 'backend-fallback' && d.severity === 'warning'),
    ).toBe(true)
  })

  it("'webgpu' under strict does NOT silently fall back (ok=false, error diagnostic)", () => {
    const r = resolveSelection('webgpu', 'strict')
    expect(r.ok).toBe(false)
    expect(r.fallbackUsed).toBe(false)
    expect(r.rendererId).toBe('webgpu') // echoes the demanded backend
    expect(
      r.diagnostics.some((d) => d.code === 'strict-backend-unavailable' && d.severity === 'error'),
    ).toBe(true)
  })

  it("'canvas2d' under strict is honoured (it is the conformed backend)", () => {
    const r = resolveSelection('canvas2d', 'strict')
    expect(r.ok).toBe(true)
    expect(r.rendererId).toBe('canvas2d')
  })

  it('default policy is preferred (non-strict)', () => {
    const r = resolveSelection('webgl')
    expect(r.fallbackUsed).toBe(true)
    expect(r.ok).toBe(true)
  })
})
