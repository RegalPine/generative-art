import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

/**
 * M7-01-01 · Canvas2D browser smoke assertion (TD-007 / GAP-015 / M7-AC-007 groundwork).
 *
 * This is the FIRST assertion in the repository that exercises REAL browser rasterization
 * (a live `<canvas>` + `getImageData`). The `src/` suite runs under `environment: 'node'` with a
 * call-recording stub context (see `src/renderer/conformance/canvas2d.conformance.test.ts:56`),
 * which never produces pixels (RSK-IMP-022). Proving the plan-driven paint path actually rasterizes
 * non-empty output in a browser is the minimal, honest capability M7-01 is allowed to claim.
 *
 * Determinism note: the engine animates via `requestAnimationFrame`, whose timestamp is
 * non-deterministic. We install a one-shot rAF stub that fires the first frame at a fixed `t = 0`
 * and then no-ops, so exactly one deterministic frame is painted (same seed ⇒ same pixels).
 *
 * Boundary (measurement not taken here): WebGL/WebGPU backends and DPR>1 scaling are NOT covered
 * by this smoke — they belong to M7-05 / M7-09. No Golden image is asserted — pixel-exact baselines
 * are M7-07. This spec only asserts (1) non-blank rasterization and (2) same-seed frame equality.
 */

const here = path.dirname(fileURLToPath(import.meta.url))
const entryPath = path.resolve(here, '../fixtures/entry.ts')
const outDir = path.join(here, '.out')
const bundlePath = path.join(outDir, 'engine.iife.js')

test.beforeAll(async () => {
  fs.mkdirSync(outDir, { recursive: true })
  // Bundle the real engine (src/index) into a classic-script IIFE so it can be injected over file://.
  await build({
    entryPoints: [entryPath],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    outfile: bundlePath,
    logLevel: 'silent',
  })
  expect(fs.existsSync(bundlePath)).toBe(true)
})

interface FrameProbe {
  nonBlank: number
  hash: number
  totalPixels: number
  canvasWidth: number
}

test.describe('M7-01-01 Canvas2D browser smoke (GAP-015, TD-007)', () => {
  test('real <canvas> rasterizes non-blank output and is same-seed deterministic', async ({
    page,
  }) => {
    await page.goto('about:blank')
    await page.addScriptTag({ path: bundlePath })

    const { a, b } = await page.evaluate((): { a: FrameProbe; b: FrameProbe } => {
      const W = 320
      const H = 240
      const win = window as unknown as {
        createGenerativeArt: (cfg: unknown) => {
          start(): void
          destroy(): void
        }
        requestAnimationFrame: (cb: (t: number) => void) => number
      }

      function renderOneFrame(seed: number): FrameProbe {
        const canvas = document.createElement('canvas')
        canvas.style.width = `${W}px`
        canvas.style.height = `${H}px`
        document.body.appendChild(canvas)

        // One-shot rAF stub: fire the first frame at t = 0, then no-op (single deterministic frame).
        const originalRaf = win.requestAnimationFrame
        let fired = false
        win.requestAnimationFrame = ((cb: (t: number) => void) => {
          if (!fired) {
            fired = true
            cb(0)
          }
          return 0
        }) as typeof win.requestAnimationFrame

        const instance = win.createGenerativeArt({
          target: canvas,
          preset: 'flow',
          seed,
          renderer: 'canvas2d',
          animated: true,
          maxDpr: 1,
        })
        instance.start()
        win.requestAnimationFrame = originalRaf

        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('2D context unavailable in browser')
        const { width, height } = canvas
        const data = ctx.getImageData(0, 0, width, height).data

        let nonBlank = 0
        let hash = 2166136261
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]!
          const g = data[i + 1]!
          const bl = data[i + 2]!
          const al = data[i + 3]!
          if (al !== 0 && !(r === 0 && g === 0 && bl === 0)) nonBlank += 1
          // FNV-1a over the RGBA quad (order-sensitive ⇒ also catches draw-order drift).
          hash ^= (r + (g << 8) + (bl << 16) + (al << 24))
          hash = Math.imul(hash, 16777619)
        }

        instance.destroy()
        canvas.remove()
        return {
          nonBlank,
          hash: hash >>> 0,
          totalPixels: (data.length / 4) | 0,
          canvasWidth: width,
        }
      }

      return { a: renderOneFrame(1234), b: renderOneFrame(1234) }
    })

    // (0) DPR=1 with maxDpr:1 ⇒ backing store equals CSS width (real layout was measured).
    expect(a.canvasWidth).toBe(320)
    expect(a.totalPixels).toBe(320 * 240)

    // (1) Real rasterization: the node stub can never satisfy this.
    expect(a.nonBlank).toBeGreaterThan(0)

    // (2) Same-seed determinism across two independent renderings.
    expect(a.hash).toBe(b.hash)
    expect(a.nonBlank).toBe(b.nonBlank)
  })
})
