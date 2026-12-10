import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import type { Page } from '@playwright/test'

/**
 * Shared browser-test harness (M7 platform base).
 *
 * Bundles the real engine (`tests/fixtures/entry.ts` → `src/index.ts`) into a classic-script IIFE
 * once per process, so every spec can inject it over `file://`/`about:blank` and drive a live
 * `<canvas>`. Lives under `tests/` ⇒ structurally invisible to the `src/` guardrails and to the
 * published bundle. The `src` vitest baseline never imports this file.
 */

const here = path.dirname(fileURLToPath(import.meta.url))
const entryPath = path.join(here, 'entry.ts')
export const BUNDLE_PATH = path.join(here, '../.out/engine.iife.js')

let built = false

/** Ensure the engine IIFE bundle exists on disk; returns its absolute path. Idempotent per process. */
export async function ensureEngineBundle(): Promise<string> {
  if (built && fs.existsSync(BUNDLE_PATH)) return BUNDLE_PATH
  fs.mkdirSync(path.dirname(BUNDLE_PATH), { recursive: true })
  await build({
    entryPoints: [entryPath],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    outfile: BUNDLE_PATH,
    logLevel: 'silent',
  })
  built = true
  if (!fs.existsSync(BUNDLE_PATH)) throw new Error(`bundle not produced at ${BUNDLE_PATH}`)
  return BUNDLE_PATH
}

/**
 * Source for a page-side deterministic single-frame renderer, injected via `page.evaluate`.
 * Installs a one-shot rAF stub (first frame fires at t = 0, then no-ops) so exactly one
 * animation frame is painted ⇒ same seed produces identical pixels. Returns a probe object.
 *
 * Serialized as a string and wrapped at call sites (page.evaluate needs a self-contained fn).
 */
export const RENDER_PROBE_SRC = `
function renderProbe(cfg) {
  var W = cfg.width || 320;
  var H = cfg.height || 240;
  var win = window;
  var canvas = document.createElement('canvas');
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  document.body.appendChild(canvas);

  var originalRaf = win.requestAnimationFrame;
  var fired = false;
  win.requestAnimationFrame = function (cb) {
    if (!fired) { fired = true; cb(0); }
    return 0;
  };

  var instance = win.createGenerativeArt({
    target: canvas,
    preset: cfg.preset,
    seed: cfg.seed,
    renderer: cfg.renderer || 'canvas2d',
    animated: !!cfg.animated,
    maxDpr: cfg.maxDpr || 1,
  });
  instance.start();
  win.requestAnimationFrame = originalRaf;

  var ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable in browser');
  var w = canvas.width, h = canvas.height;
  var data = ctx.getImageData(0, 0, w, h).data;

  var nonBlank = 0, hash = 2166136261;
  for (var i = 0; i < data.length; i += 4) {
    var r = data[i], g = data[i + 1], bl = data[i + 2], al = data[i + 3];
    if (al !== 0 && !(r === 0 && g === 0 && bl === 0)) nonBlank += 1;
    hash ^= (r + (g << 8) + (bl << 16) + (al << 24));
    hash = Math.imul(hash, 16777619);
  }
  instance.destroy();
  canvas.remove();
  return { nonBlank: nonBlank, hash: (hash >>> 0), totalPixels: (data.length / 4) | 0, canvasWidth: w, canvasHeight: h };
}
`

/** Frame probe shape returned by `renderProbe` inside the page. */
export interface FrameProbe {
  nonBlank: number
  hash: number
  totalPixels: number
  canvasWidth: number
  canvasHeight: number
}

/** Config accepted by the page-side deterministic renderer. */
export interface ProbeConfig {
  preset: string
  seed: number
  width?: number
  height?: number
  renderer?: string
  animated?: boolean
  maxDpr?: number
}

/**
 * Load the bundled engine + the render probe into a fresh blank page. Idempotent per call site.
 */
export async function loadEngine(page: Page): Promise<void> {
  await page.goto('about:blank')
  await page.addScriptTag({ path: await ensureEngineBundle() })
  await page.addScriptTag({ content: RENDER_PROBE_SRC })
}

/**
 * Run one deterministic frame for `cfg` in the page and return the pixel probe.
 * Requires `loadEngine(page)` first.
 */
export async function renderProbe(page: Page, cfg: ProbeConfig): Promise<FrameProbe> {
  return page.evaluate((c: ProbeConfig) => {
    const win = window as unknown as { renderProbe: (x: ProbeConfig) => FrameProbe }
    return win.renderProbe(c)
  }, cfg)
}

/** Plain (serializable) shape of a `SelectionResult` returned from the page. */
export interface SelectionProbe {
  rendererId: string
  fallbackUsed: boolean
  ok: boolean
  codes: string[]
}

/**
 * Call `resolveSelection(requested, policy)` inside the page via the exposed probe and return a
 * plain result. Functions cannot cross the `page.evaluate` boundary, so the call happens in-page.
 */
export async function probeSelection(
  page: Page,
  requested: string,
  policy: string = 'preferred',
): Promise<SelectionProbe> {
  return page.evaluate(
    ([req, pol]) => {
      const probe = (window as unknown as {
        __gaProbe: {
          resolveSelection: (r: string, p: string) => {
            rendererId: string
            fallbackUsed: boolean
            ok: boolean
            diagnostics: { code: string }[]
          }
        }
      }).__gaProbe
      const r = probe.resolveSelection(req, pol)
      return {
        rendererId: r.rendererId,
        fallbackUsed: r.fallbackUsed,
        ok: r.ok,
        codes: r.diagnostics.map((d) => d.code),
      }
    },
    [requested, policy],
  )
}

/** Report which real browser capabilities the current environment exposes (no fns cross-boundary). */
export async function probeCapabilities(page: Page): Promise<Record<string, boolean>> {
  return page.evaluate(() => {
    const probe = (window as unknown as {
      __gaProbe: { isWebGPUAvailable: () => boolean; isOffscreenCanvasAvailable: () => boolean }
    }).__gaProbe
    const c2d = !!document.createElement('canvas').getContext('2d')
    let webgl2 = false
    try {
      webgl2 = !!document.createElement('canvas').getContext('webgl2')
    } catch {
      webgl2 = false
    }
    return {
      canvas2d: c2d,
      webgl2,
      webgpu: probe.isWebGPUAvailable(),
      offscreen: probe.isOffscreenCanvasAvailable(),
    }
  })
}
