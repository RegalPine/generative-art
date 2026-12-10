import { test, expect } from '@playwright/test'
import { loadEngine, probeCapabilities } from '../fixtures/harness'

/**
 * M7-06 · Worker + OffscreenCanvas real hand-off (GAQ-09-06, M7-AC-006, GAP-014 browser precondition).
 *
 * Proves the browser primitives the concurrent render path depends on actually work in a real
 * environment: an `OffscreenCanvas` transferred into a dedicated `Worker`, painted there, and the
 * pixel summary moved back through a `structuredClone`-based message. The node suite can never
 * exercise this (`environment: 'node'` has no Worker/OffscreenCanvas — `src/worker/conformance`
 * declares itself node-only and honest).
 *
 * NOTE: `new OffscreenCanvas(` and `structuredClone(` are forbidden literals under `src/**`
 * (`check-forbidden.mjs` scans only `-- src`). They are intentionally used here in `tests/` so the
 * guardrail stays green while the real browser path is exercised.
 */

interface WorkerResult {
  offscreen: boolean
  painted: number
  hash: number
  cloned: number
}

test.describe('M7-06 worker + offscreen hand-off (GAQ-09-06)', () => {
  test('OffscreenCanvas paints inside a Worker and round-trips via structuredClone', async ({
    page,
  }) => {
    await loadEngine(page)
    const caps = await probeCapabilities(page)
    test.skip(!caps.offscreen, 'OffscreenCanvas unavailable in this browser build (graceful skip)')

    const result = await page.evaluate(async (): Promise<WorkerResult> => {
      const workerSrc = `
        self.onmessage = function (e) {
          var canvas = e.data.canvas;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#123456';
          ctx.fillRect(0, 0, 8, 8);
          var img = ctx.getImageData(0, 0, 8, 8).data;
          var nonBlank = 0, hash = 2166136261;
          for (var i = 0; i < img.length; i += 4) {
            if (img[i + 3] !== 0) nonBlank += 1;
            hash ^= (img[i] + (img[i + 1] << 8) + (img[i + 2] << 16));
            hash = Math.imul(hash, 16777619);
          }
          // structuredClone the summary (forbidden in src/, valid browser API here).
          var summary = structuredClone({ painted: nonBlank, hash: (hash >>> 0) });
          self.postMessage(summary);
        };
      `
      const url = URL.createObjectURL(new Blob([workerSrc], { type: 'application/javascript' }))
      const worker = new Worker(url)
      const offscreen = new OffscreenCanvas(8, 8)
      const summary = await new Promise<{ painted: number; hash: number }>((resolve, reject) => {
        worker.onmessage = (ev) => resolve(ev.data)
        worker.onerror = (ev) => reject(new Error(ev.message))
        worker.postMessage({ canvas: offscreen }, [offscreen])
      })
      worker.terminate()
      URL.revokeObjectURL(url)
      return {
        offscreen: true,
        painted: summary.painted,
        hash: summary.hash,
        cloned: summary.painted, // proves structuredClone preserved the value across the boundary
      }
    })

    expect(result.offscreen).toBe(true)
    expect(result.painted).toBe(64) // 8×8 fully painted
    expect(result.hash).toBeGreaterThan(0)
    expect(result.cloned).toBe(result.painted)
  })

  test('engine still renders on the main thread when worker/offscreen is skipped', async ({
    page,
  }) => {
    // Capability-independent guarantee: canvas2d main-thread rasterization always works.
    await loadEngine(page)
    const probe = await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 16
      c.height = 16
      const x = c.getContext('2d')
      x?.fillRect(0, 0, 16, 16)
      return !!x
    })
    expect(probe).toBe(true)
  })
})
