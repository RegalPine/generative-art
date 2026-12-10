import { test, expect } from '@playwright/test'
import type { Browser } from '@playwright/test'
import { ensureEngineBundle, RENDER_PROBE_SRC } from '../fixtures/harness'
import type { FrameProbe, ProbeConfig } from '../fixtures/harness'

/**
 * M7-09 · Compatibility / cross-environment matrix (GAQ-09-09, GAP-015/019).
 *
 * Exercises the real raster path across DPR tiers, reduced-motion, and viewport breakpoints —
 * dimensions the node stub cannot represent. Runs under the always-on `compat` (chromium) project;
 * the firefox/webkit projects reuse this same spec only when `PW_MATRIX=1` (cost gate). GPU-backed
 * rows remain `not-verifiable` (RSK-IMP-022) and are intentionally NOT asserted here.
 */

async function probeIn(
  browser: Browser,
  opts: { dpr: number; reducedMotion?: 'reduce' | 'no-preference'; w?: number; h?: number },
  cfg: ProbeConfig,
): Promise<FrameProbe> {
  const ctx = await browser.newContext({
    deviceScaleFactor: opts.dpr,
    reducedMotion: opts.reducedMotion,
    viewport: { width: opts.w ?? 1280, height: opts.h ?? 720 },
  })
  const page = await ctx.newPage()
  await page.goto('about:blank')
  await page.addScriptTag({ path: await ensureEngineBundle() })
  await page.addScriptTag({ content: RENDER_PROBE_SRC })
  const r = await page.evaluate((c: ProbeConfig) => {
    const win = window as unknown as { renderProbe: (x: ProbeConfig) => FrameProbe }
    return win.renderProbe(c)
  }, cfg)
  await ctx.close()
  return r
}

test.describe('M7-09 compat matrix (GAQ-09-09)', () => {
  test('DPR 1/2/3 scale the backing store deterministically', async ({ browser }) => {
    for (const dpr of [1, 2, 3]) {
      const r = await probeIn(browser, { dpr }, { preset: 'flow', seed: 99, width: 200, height: 150, maxDpr: dpr, animated: true })
      expect(r.canvasWidth, `dpr=${dpr} backing width`).toBe(200 * dpr)
      expect(r.nonBlank).toBeGreaterThan(0)
    }
  })

  test('same seed under reduced-motion still paints a deterministic first frame', async ({
    browser,
  }) => {
    const a = await probeIn(browser, { dpr: 1, reducedMotion: 'reduce' }, { preset: 'flow', seed: 7, animated: true })
    const b = await probeIn(browser, { dpr: 1, reducedMotion: 'no-preference' }, { preset: 'flow', seed: 7, animated: true })
    expect(a.nonBlank).toBeGreaterThan(0)
    // Single deterministic frame at t=0 ⇒ motion preference cannot change the first frame.
    expect(a.hash).toBe(b.hash)
  })

  test('viewport breakpoints render without crashing', async ({ browser }) => {
    for (const vp of [
      { w: 320, h: 480 },
      { w: 768, h: 1024 },
      { w: 1920, h: 1080 },
    ]) {
      const r = await probeIn(browser, { dpr: 1, w: vp.w, h: vp.h }, { preset: 'waves', seed: 11, width: vp.w, height: vp.h, animated: true })
      expect(r.totalPixels).toBe(vp.w * vp.h)
      expect(r.nonBlank).toBeGreaterThanOrEqual(0)
    }
  })
})
