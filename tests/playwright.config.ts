import { defineConfig, devices } from '@playwright/test'
import type { Project, TestProject } from '@playwright/test'

/**
 * M7 — cross-environment / browser test platform (IMPLEMENTATION_PLAN §13, GAP-015).
 *
 * Isolated sub-package: this config lives under `tests/` with its own package.json so it is
 * structurally invisible to the `src/` guardrails (`m6.conformance.test.ts` only walks `src/**`,
 * `check-forbidden.mjs` only scans `-- src`) and to the published bundle. The node vitest baseline
 * (`npm run test`) never sees these specs.
 *
 * Directory → project map (docs/testing/TEST_ARCHITECTURE.md §WP→project→目录):
 *   browser/    → smoke / core browser assertions       (chromium, gate candidate)
 *   contract/   → renderer cross-backend conformance     (M7-05)
 *   integration/→ Worker + OffscreenCanvas real hand-off (M7-06; forbidden literals live here)
 *   visual/     → golden-image visual regression         (M7-07)
 *   compat/     → browser matrix / DPR / reduced-motion  (M7-09)
 *
 * Cost & flakiness gates (§13.7):
 *   - chromium is always on; firefox/webkit are OPT-IN via `PW_MATRIX=1` (M7-09) so PR CI stays
 *     fast and the non-blocking `browser-tests` job (installs chromium only) is unaffected.
 *   - `grepInvert: /@quarantine/` keeps Quarantined specs out of the "passed" signal (they must be
 *     triaged in docs/testing/QUARANTINE.md, never silently counted green).
 */

const matrix = !!process.env.PW_MATRIX
const chromium = devices['Desktop Chrome']

// Base per-directory projects, all on chromium (the only guaranteed-installed browser in CI).
const projects: Project[] = [
  { name: 'chromium', testDir: './browser', use: { ...chromium } },
  { name: 'contract', testDir: './contract', use: { ...chromium } },
  { name: 'integration', testDir: './integration', use: { ...chromium } },
  {
    name: 'visual',
    testDir: './visual',
    // Golden images under tests/visual/golden/canvas2d/dpr1/<fixtureId>.png (committed, approval-gated).
    // This batch is chromium-only, so a literal backend/dpr segment is accurate (avoids token quirks).
    snapshotPathTemplate: 'visual/golden/canvas2d/dpr1/{arg}{ext}',
    expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
    use: { ...chromium },
  },
  { name: 'compat', testDir: './compat', use: { ...chromium } },
]

// M7-09 full matrix: opt-in only, scoped to compat/, to avoid combinatorial CI cost.
const matrixProjects: TestProject[] = matrix
  ? [
      { name: 'firefox', testDir: './compat', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit', testDir: './compat', use: { ...devices['Desktop Safari'] } },
    ]
  : []

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  grepInvert: /@quarantine/,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    headless: true,
    // Deterministic, device-independent baseline for assertions.
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  },
  projects: [...projects, ...matrixProjects],
})
