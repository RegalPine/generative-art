import { test, expect } from '@playwright/test'
import { loadEngine, renderProbe, probeSelection, probeCapabilities } from '../fixtures/harness'

/**
 * M7-05 · Renderer conformance / backend-fallback (GAQ-09-05, M7-AC-005).
 *
 * Real-browser conformance of the selector + fallback brain (`src/renderer/selection.ts`). In this
 * build WebGL/WebGPU are not conformance-verified, so a specific request MUST downgrade to
 * canvas2d (`fallbackUsed: true`) and still rasterize non-blank pixels — a live browser proves the
 * fallback path produces output, which the node stub never can (RSK-IMP-022).
 *
 * Honest boundary: real WebGL/WebGPU pixel output is `not-verifiable` on a GPU-less CI runner; we
 * assert only the *graceful degradation* contract, never fake GPU pixels. `describe.skipIf` is not
 * used because degradation must hold regardless of capability.
 */

const backends = ['webgl', 'webgpu'] as const

test.describe('M7-05 renderer backend fallback conformance (GAQ-09-05)', () => {
  test('unverified backends resolve to canvas2d with fallbackUsed signal', async ({ page }) => {
    await loadEngine(page)
    for (const backend of backends) {
      const sel = await probeSelection(page, backend, 'preferred')
      expect(sel.rendererId, `${backend} should downgrade to canvas2d`).toBe('canvas2d')
      expect(sel.fallbackUsed, `${backend} should report fallbackUsed`).toBe(true)
      expect(sel.codes).toContain('backend-fallback')
      expect(sel.ok).toBe(true)
    }
  })

  test('canvas2d fallback still rasterizes non-blank, deterministic pixels', async ({ page }) => {
    await loadEngine(page)
    const a = await renderProbe(page, { preset: 'flow', seed: 4242, renderer: 'webgl', animated: true })
    const b = await renderProbe(page, { preset: 'flow', seed: 4242, renderer: 'webgl', animated: true })
    expect(a.canvasWidth).toBe(320)
    expect(a.totalPixels).toBe(320 * 240)
    expect(a.nonBlank).toBeGreaterThan(0) // real pixels via the canvas2d fallback
    expect(a.hash).toBe(b.hash) // same seed ⇒ same frame
    expect(a.nonBlank).toBe(b.nonBlank)
  })

  test('auto pins to canvas2d (not a fallback) in this slice', async ({ page }) => {
    await loadEngine(page)
    const sel = await probeSelection(page, 'auto', 'preferred')
    expect(sel.rendererId).toBe('canvas2d')
    expect(sel.fallbackUsed, 'auto is not counted as a downgrade').toBe(false)
  })

  test('capability probe reports booleans without throwing', async ({ page }) => {
    await loadEngine(page)
    const caps = await probeCapabilities(page)
    expect(typeof caps.canvas2d).toBe('boolean')
    expect(typeof caps.webgl2).toBe('boolean')
    expect(typeof caps.webgpu).toBe('boolean')
    expect(typeof caps.offscreen).toBe('boolean')
    // canvas2d must be available in a real browser (the whole point vs the node stub).
    expect(caps.canvas2d).toBe(true)
  })
})
