/**
 * M3-11 — Minimal cross-backend conformance vocabulary (node, pure data).
 *
 * These are the *shapes* used to record whether a renderer backend conforms to the
 * semantic contract of a scene under a given tolerance. The module holds NO DOM and NO
 * executable harness — the actual run-evidence lives in `canvas2d.conformance.test.ts`
 * (a `.test.ts`, so it is exempt from the production forbidden-optimization scan). Keeping
 * the vocabulary separate lets the WebGL/WebGPU milestones (M3-03/04) register honest
 * `not-verified` records without pretending pixel parity they have not demonstrated.
 */

/** A backend identifier the conformance registry understands. */
export type ConformanceBackend = 'canvas2d' | 'webgl' | 'webgpu'

/**
 * How strict a comparison is. `order` checks the materialized paint sequence only;
 * `style` additionally compares the resolved per-layer style; `pixels` (deferred to the
 * browser-evidence milestone) would compare rasterized output within {@link Tolerance}.
 */
export type ConformanceDimension = 'order' | 'style' | 'pixels'

/** Numeric tolerance for a conformance comparison (structural checks leave it undefined). */
export interface Tolerance {
  /** Max absolute per-channel / per-value deviation allowed. */
  readonly maxAbsolute?: number
  /** Relative deviation budget, when relevant. */
  readonly relative?: number
}

/** A single named check inside a conformance case and its outcome. */
export interface ConformanceCheck {
  readonly name: string
  readonly dimension: ConformanceDimension
  readonly passed: boolean
  /** Human-readable reason recorded on failure (never fabricate a pass). */
  readonly detail?: string
  readonly tolerance?: Tolerance
}

/** An evidence pointer for a check — a test id or artifact path, not a claim of pixels. */
export interface ConformanceEvidence {
  readonly source: string
  readonly artifact?: string
}

/** One conformance scenario a backend is expected to reproduce. */
export interface ConformanceCase {
  readonly id: string
  /** Preset / scene descriptor the case exercises (e.g. `flow`). */
  readonly subject: string
  readonly dimensions: readonly ConformanceDimension[]
}

/** Per-backend conformance status. `not-verified` MUST NOT be reported as supported. */
export interface BackendConformanceRecord {
  readonly backend: ConformanceBackend
  readonly status: 'verified' | 'not-verified'
  readonly caseId: string
  readonly checks: readonly ConformanceCheck[]
  readonly evidence: readonly ConformanceEvidence[]
  /** Why a backend is `not-verified` (deferred milestone), so the gap is explicit. */
  readonly note?: string
}

/** The single conformance case this slice runs with real evidence: default flow order. */
export const FLOW_ORDER_CASE: ConformanceCase = {
  id: 'conformance:flow-order',
  subject: 'flow',
  dimensions: ['order', 'style'],
}

/**
 * The honest registry snapshot for the M3 vertical slice. Only Canvas2D carries
 * `verified` evidence here; WebGL/WebGPU are listed `not-verified` (deferred M3-03/04),
 * satisfying IMPLEMENTATION_PLAN §9.6 ("未验证不得声称支持").
 */
export const M3_CONFORMANCE_REGISTRY: readonly BackendConformanceRecord[] = [
  {
    backend: 'canvas2d',
    status: 'verified',
    caseId: FLOW_ORDER_CASE.id,
    checks: [],
    evidence: [{ source: 'src/renderer/conformance/canvas2d.conformance.test.ts' }],
  },
  {
    backend: 'webgl',
    status: 'not-verified',
    caseId: FLOW_ORDER_CASE.id,
    checks: [],
    evidence: [],
    note: 'Deferred to M3-03; browser pixel evidence not yet authorized.',
  },
  {
    backend: 'webgpu',
    status: 'not-verified',
    caseId: FLOW_ORDER_CASE.id,
    checks: [],
    evidence: [],
    note: 'Deferred to M3-04; browser pixel evidence not yet authorized.',
  },
]
