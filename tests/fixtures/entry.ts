/**
 * Browser bundle entry — esbuild bundles this into an IIFE that Playwright injects into the page.
 *
 * Only re-exports the public engine surface used by the smoke specs. Keeping the import inside
 * `tests/` means the built artifact and this source are never scanned by `check-forbidden.mjs`
 * (which only inspects committed `src/**` lines).
 */
import { createGenerativeArt } from '../../src/index'

declare const window: unknown

;(window as { createGenerativeArt?: typeof createGenerativeArt }).createGenerativeArt =
  createGenerativeArt
