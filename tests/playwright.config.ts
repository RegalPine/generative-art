import { defineConfig, devices } from '@playwright/test'

/**
 * M7-01 — cross-environment / browser test platform (IMPLEMENTATION_PLAN §13, GAP-015).
 *
 * Isolated sub-package: this config lives under `tests/` with its own package.json so it is
 * structurally invisible to the `src/` guardrails (`m6.conformance.test.ts` only walks `src/**`,
 * `check-forbidden.mjs` only scans `-- src`) and to the published bundle. The node vitest baseline
 * (`npm run test`) never sees these specs.
 *
 * Gate status: chromium is the only candidate project this round; firefox/webkit and the GPU
 * backends are deferred to M7-09/M7-05 (no real GPU on CI runners → RSK-IMP-022). The CI job is
 * intentionally NON-BLOCKING (`continue-on-error: true`) until M7-11 graduates the browser lane.
 */
export default defineConfig({
  testDir: './browser',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    headless: true,
    // Deterministic, device-independent baseline for the smoke assertions.
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Deferred to M7-09 (compatibility matrix). Kept commented so the scaffold is explicit:
    // { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
