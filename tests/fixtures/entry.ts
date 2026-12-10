/**
 * Browser bundle entry — esbuild bundles this into an IIFE that Playwright injects into the page.
 *
 * Only re-exports the public engine surface used by the browser specs. Keeping the import inside
 * `tests/` means the built artifact and this source are never scanned by `check-forbidden.mjs`
 * (which only inspects committed `src/**` lines).
 */
import { createGenerativeArt } from '../../src/index'
import { resolveSelection } from '../../src/renderer/selection'
import { isWebGPUAvailable } from '../../src/renderer/webgpu/pipeline'
import { isOffscreenCanvasAvailable } from '../../src/renderer/offscreen'
import { listRendererDefinitions } from '../../src/renderer/registry'

declare const window: unknown

const w = window as {
  createGenerativeArt?: typeof createGenerativeArt
  __gaProbe?: unknown
}
w.createGenerativeArt = createGenerativeArt

// Surface used by M7-05 (renderer conformance / fallback) and M7-09 (compat matrix) specs.
// Not part of the public API — a test-only probe exposed on the bundled window.
w.__gaProbe = {
  resolveSelection,
  isWebGPUAvailable,
  isOffscreenCanvasAvailable,
  listRendererDefinitions,
}
