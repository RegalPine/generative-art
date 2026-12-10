/**
 * M4-10 — Worker Core Conformance Registry (pure data).
 *
 * Mirrors `src/renderer/conformance/types.ts`: a small, honest record of which M4
 * acceptance criteria are actually demonstrated by the node-logic slice delivered in
 * Steps 1–4, and which are explicitly deferred. A `verified` status means the AC is
 * exercised by real tests under `environment: 'node'`; `not-verified` carries a note
 * pointing at the specific deferred work package. This registry is INTERNAL (not
 * re-exported) and asserts NOTHING about browser execution — that evidence (OffscreenCanvas
 * render, GPU resource lifecycle) does not exist yet, so claiming it would be dishonest.
 */

/** M4 acceptance criteria AC-001 … AC-010 (IMPLEMENTATION_PLAN §10.5). */
export type ConformanceAC =
  | 'AC-001'
  | 'AC-002'
  | 'AC-003'
  | 'AC-004'
  | 'AC-005'
  | 'AC-006'
  | 'AC-007'
  | 'AC-008'
  | 'AC-009'
  | 'AC-010'

/**
 * `verified` = proven by node-logic tests in this slice; `not-verified` = not yet proven
 * (deferred browser/E4 evidence), with a `note` naming the blocking work package.
 */
export type ConformanceStatus = 'verified' | 'not-verified'

export interface ACRecord {
  readonly ac: ConformanceAC
  readonly status: ConformanceStatus
  /** Test files that demonstrate a `verified` AC. */
  readonly evidence?: string
  /** Reason + deferred WP carried by a `not-verified` AC. */
  readonly note?: string
}

/** An integration deliberately excluded from this slice, with its blocking reason. */
export interface DeferredIntegration {
  readonly wp: string
  readonly reason: string
}

/**
 * Honest AC coverage. Verified (8): AC-001/002/003/004/005/006/008/010. Not-verified (2):
 * AC-007 (OffscreenCanvas render → M4-06) and AC-009 (GPU/CPU resource lifecycle → M4-09).
 * AC-006 is a node-logic equivalent (ownership accounting), not a live `postMessage`
 * transfer — the `evidence` string says so explicitly.
 */
export const M4_WORKER_CORE_REGISTRY: readonly ACRecord[] = [
  {
    ac: 'AC-001',
    status: 'verified',
    evidence:
      'src/worker/task.test.ts (full transition matrix) + src/worker/pool.test.ts (settle lifecycle)',
  },
  {
    ac: 'AC-002',
    status: 'verified',
    evidence:
      'src/worker/envelope.test.ts (version + validate matrix) + m4.conformance.test.ts (round-trip)',
  },
  {
    ac: 'AC-003',
    status: 'verified',
    evidence:
      'src/worker/scheduler.test.ts + src/worker/pool.test.ts (concurrency bound + backpressure)',
  },
  {
    ac: 'AC-004',
    status: 'verified',
    evidence: 'src/worker/pool.test.ts (AbortSignal cancel + injected-clock timeout)',
  },
  {
    ac: 'AC-005',
    status: 'verified',
    evidence:
      'src/worker/task.test.ts (retryTask gate) + src/worker/pool.test.ts (idempotent-only retry)',
  },
  {
    ac: 'AC-006',
    status: 'verified',
    evidence:
      'src/worker/envelope.test.ts (OwnershipLedger double-use / detach) — node-logic equivalent of Transferable ownership, not a live postMessage transfer',
  },
  {
    ac: 'AC-007',
    status: 'not-verified',
    note: 'OffscreenCanvas worker render — deferred to M4-06 (needs M3-07 + browser E4; OffscreenCanvas construction is gated)',
  },
  {
    ac: 'AC-008',
    status: 'verified',
    evidence:
      'src/worker/pool.test.ts (crash isolation) + src/worker/stress.test.ts (crash storm + respawn budget)',
  },
  {
    ac: 'AC-009',
    status: 'not-verified',
    note: 'GPU/CPU resource lifecycle — deferred to M4-09 (needs M4-07 + a real GPU context)',
  },
  {
    ac: 'AC-010',
    status: 'verified',
    evidence:
      'src/worker/pool.test.ts (settle clears queue + in-flight) + src/worker/stress.test.ts (2000-task leak + ledger reset)',
  },
]

/** Integrations deliberately out of scope for the M4 node-core slice. */
export const DEFERRED_INTEGRATIONS: readonly DeferredIntegration[] = [
  {
    wp: 'M4-05',
    reason: 'Pipeline worker offload — needs M2-09 serialization + browser E4 (GAP-030)',
  },
  {
    wp: 'M4-06',
    reason: 'OffscreenCanvas integration — needs M3-07; the OffscreenCanvas construct is gated',
  },
  { wp: 'M4-07', reason: 'Resource transfer / GPU ownership — needs M3-07' },
  { wp: 'M4-09', reason: 'Unified resource lifecycle & caching — needs M4-07' },
]
