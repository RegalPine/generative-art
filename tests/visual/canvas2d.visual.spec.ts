import { test, expect } from '@playwright/test'
import { ensureEngineBundle } from '../fixtures/harness'

/**
 * M7-07 · Visual regression baseline (GAQ-09-07, M7-AC-007, GAP-016 residual).
 *
 * Golden-image comparison using Playwright's NATIVE `toHaveScreenshot` (no hand-written pixel
 * comparator — avoiding治理 self-proliferation). Goldens live under
 * `tests/visual/golden/<browser>/<name>.png` (see `snapshotPathTemplate` in playwright.config.ts)
 * and `golden/index.json` records the generating environment + input fingerprint per fixture.
 *
 * Scale control (§13.7): the first batch is only a handful of representative presets on
 * `chromium + canvas2d + dpr1`. Cross-platform pixels are NOT byte-comparable, so CI stays
 * NON-BLOCKING and the baseline is honestly labelled `landed-unverified` until a GPU-stable
 * environment produces an approved, reproducible set. Overwriting goldens requires approval
 * (GAQ-12-03 §20); `--update-snapshots` must never be used to mask a real regression.
 */

const FIXTURES = [
  { id: 'flow-seed20261209', preset: 'flow', seed: 20261209 },
  { id: 'waves-seed20261209', preset: 'waves', seed: 20261209 },
  { id: 'mesh-seed20261209', preset: 'mesh', seed: 20261209 },
]

async function mountStableFrame(page: import('@playwright/test').Page, preset: string, seed: number) {
  await page.goto('about:blank')
  await page.setContent('<canvas id="ga" width="320" height="240" style="width:320px;height:240px"></canvas>')
  await page.addScriptTag({ path: await ensureEngineBundle() })
  await page.evaluate(
    ([p, s]) => {
      const win = window as unknown as {
        createGenerativeArt: (c: unknown) => { start(): void }
        requestAnimationFrame: (cb: (t: number) => void) => number
      }
      const orig = win.requestAnimationFrame
      let fired = false
      win.requestAnimationFrame = ((cb: (t: number) => void) => {
        if (!fired) {
          fired = true
          cb(0)
        }
        return 0
      }) as typeof win.requestAnimationFrame
      const canvas = document.getElementById('ga') as HTMLCanvasElement
      win.createGenerativeArt({
        target: canvas,
        preset: p,
        seed: s,
        renderer: 'canvas2d',
        animated: true,
        maxDpr: 1,
      }).start()
      win.requestAnimationFrame = orig
    },
    [preset, seed] as const,
  )
}

test.describe('M7-07 canvas2d visual regression (GAQ-09-07)', () => {
  for (const fx of FIXTURES) {
    test(`golden ${fx.id}`, async ({ page }) => {
      await mountStableFrame(page, fx.preset, fx.seed)
      await expect(page.locator('#ga')).toHaveScreenshot(`${fx.id}.png`, {
        maxDiffPixelRatio: 0.01,
      })
    })
  }
})
