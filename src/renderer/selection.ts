/**
 * M3-05 — Renderer Selection Policy.
 *
 * Turns a config request (`config.renderer`) + a policy into a deterministic,
 * backend-neutral decision. This is the "selector + fallback" brain that GAP-005
 * needs, WITHOUT the runtime default drifting:
 *
 *   - `'preferred'` — the requested backend is best-effort; when it is not yet
 *     conformance-verified it transparently falls back to Canvas2D and reports
 *     `fallbackUsed: true` + a diagnostic (honest downgrade).
 *   - `'strict'`    — the requested backend is a hard requirement. If it is not
 *     conformance-verified we DO NOT silently fall back: `ok: false` with an error
 *     diagnostic, so callers can fail loudly (IMPLEMENTATION_PLAN §9.3 M3-05).
 *
 * `detectBestRenderer()` (browser capability probe) is consulted for diagnostics
 * only — it is intentionally NOT used to pick the backend this slice, because on a
 * browser with WebGL it would resolve `'auto'` to an unverified backend and change
 * the default output (breaking the M1-equivalence guardrail). Full browser-side
 * auto-selection lands with the WebGL/WebGPU wiring (M3-03 / M3-04).
 */

import type { RendererBackendId, RendererRequest } from './registry'
import { resolveRendererType, getRendererDefinition } from './registry'
import { detectBestRenderer } from './capabilities'

export type SelectionPolicy = 'preferred' | 'strict'

export interface SelectionDiagnostic {
  readonly code: string
  readonly severity: 'info' | 'warning' | 'error'
  readonly message: string
}

export interface SelectionResult {
  /** Backend that will actually be used. For a strict failure this echoes the request. */
  readonly rendererId: RendererBackendId
  readonly requested: RendererRequest
  /** True only when a specific (non-`'auto'`) request was downgraded to Canvas2D. */
  readonly fallbackUsed: boolean
  /** False only under `'strict'` when a required backend is not conformance-verified. */
  readonly ok: boolean
  readonly diagnostics: readonly SelectionDiagnostic[]
}

/**
 * Resolve a backend selection under a policy. Pure and node-deterministic: no DOM,
 * no canvas context, no `Math.random`.
 */
export function resolveSelection(
  requested: RendererRequest,
  policy: SelectionPolicy = 'preferred',
): SelectionResult {
  const resolved = resolveRendererType(requested)
  const diagnostics: SelectionDiagnostic[] = []

  // `'auto'` has no specific target: resolving it to Canvas2D is not a fallback.
  const isSpecific = requested !== 'auto'
  const downgraded = isSpecific && requested !== resolved
  const targetDef = isSpecific ? getRendererDefinition(requested) : undefined

  if (requested === 'auto') {
    const browserPreferred = safeDetectBest()
    if (browserPreferred && browserPreferred !== 'canvas2d') {
      diagnostics.push({
        code: 'auto-pinned-canvas2d',
        severity: 'info',
        message: `'auto' pinned to canvas2d this slice; browser probe suggested "${browserPreferred}" (WebGL/WebGPU wiring deferred to M3-03/04)`,
      })
    }
  }

  if (downgraded) {
    const label = targetDef ? requested : `${requested} (unregistered)`
    if (policy === 'strict') {
      return {
        rendererId: requested,
        requested,
        fallbackUsed: false,
        ok: false,
        diagnostics: [
          {
            code: 'strict-backend-unavailable',
            severity: 'error',
            message: `strict mode: "${label}" is not conformance-verified this build; refusing implicit fallback`,
          },
        ],
      }
    }
    diagnostics.push({
      code: 'backend-fallback',
      severity: 'warning',
      message: `"${label}" is not conformance-verified this slice; falling back to canvas2d`,
    })
  }

  return {
    rendererId: resolved,
    requested,
    fallbackUsed: downgraded,
    ok: true,
    diagnostics,
  }
}

/** Wrap the browser-only probe so node tests and SSR never throw on it. */
function safeDetectBest(): ReturnType<typeof detectBestRenderer> | undefined {
  try {
    return detectBestRenderer()
  } catch {
    return undefined
  }
}
