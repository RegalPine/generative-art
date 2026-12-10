/**
 * M5-06 — Runtime characterization anchor (locks GAP-013 CURRENT state).
 *
 * `runtime.ts:207` hardcodes `quality: { tier: 0, dpr, maxGeometryCount: 1000 }`
 * on every rendered frame — this is the GAP-013 defect (tier 0 whose real cap in
 * `tier.ts:37` is 50, not 1000; and tier is never derived from detection).
 *
 * This test does NOT assert the kernel is wired — it asserts the OPPOSITE: that
 * the wiring has NOT happened yet, pinning the exact hardcoded value so that if
 * anyone later replaces `runtime.ts:207` (the intended fix), THIS test goes red
 * and forces an explicit review (per the plan's "measurement ruler for the
 * future wiring" intent). It aligns with `architecture-gaps.md` GAP-013 解除条件.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  BENCH_VIEWPORT,
  FIXED_SEED,
  createStubCanvas,
  createStubContext,
  installStubEnvironment,
} from '../benchmarks/fixtures'
import { createGenerativeArt } from '../core/runtime'
import { Canvas2DRenderer } from '../renderer/canvas2d'
import type { RenderFrameContext, RenderScene } from '../renderer/types'

interface Captured {
  quality: RenderFrameContext['quality'] | null
}

describe('runtime quality wiring — GAP-013 current state (NOT wired)', () => {
  let originalRender: (scene: RenderScene, context: RenderFrameContext) => void
  const captured: Captured = { quality: null }

  beforeAll(() => {
    originalRender = Canvas2DRenderer.prototype.render
    Canvas2DRenderer.prototype.render = function patched(
      this: Canvas2DRenderer,
      scene: RenderScene,
      context: RenderFrameContext,
    ): void {
      if (captured.quality === null) captured.quality = context.quality
      originalRender.call(this, scene, context)
    }
  })

  afterAll(() => {
    Canvas2DRenderer.prototype.render = originalRender
  })

  it('the frame context still carries the hardcoded tier 0 / maxGeometryCount 1000', () => {
    const env = installStubEnvironment(BENCH_VIEWPORT.dpr)
    const { ctx } = createStubContext()
    const { canvas } = createStubCanvas(ctx, {
      width: BENCH_VIEWPORT.width,
      height: BENCH_VIEWPORT.height,
    })
    captured.quality = null

    const instance = createGenerativeArt({
      target: canvas,
      preset: 'flow',
      seed: FIXED_SEED,
      animated: true,
    })
    instance.start()
    const first = env.nextFrame()
    expect(first).toBeDefined()
    first?.(16.6667)
    instance.destroy()
    env.teardown()

    expect(captured.quality).not.toBeNull()
    // GAP-013 defect pinned exactly:
    expect(captured.quality?.tier).toBe(0)
    expect(captured.quality?.maxGeometryCount).toBe(1000)
    expect(captured.quality?.dpr).toBe(BENCH_VIEWPORT.dpr)
  })
})
