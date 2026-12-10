/**
 * M5-06 — Adaptive quality decision kernel (GAQ-06-06 §4/§5/§6; GAP-013 kernel).
 *
 * This is the *kernel* for adaptive quality control. It intentionally
 * COEXISTS with the public `AdaptivePerformance` (which does a coarse
 * "instantaneous-FPS → ±tier" move) and does NOT replace or wire into it. The
 * actual Runtime wiring (replacing the hardcoded `{ tier: 0 }` at
 * `runtime.ts:207`) is deferred: the render backends currently read nothing off
 * `quality.tier` (only `plan-adapter.ts:161` passes it through), so wiring now
 * would only inject cross-environment uncertainty and break the byte-for-byte
 * M1 equivalence invariant — see the `runtime.characterization.test.ts` anchor.
 *
 * What this kernel adds that did NOT exist before:
 *  - the five-parameter-priority model (§4.1) that forbids auto-tuning of
 *    user-locked / semantic-critical / visual-critical parameters;
 *  - a five-state {@link PerfCondition} classifier (§5.3) driven by the frame
 *    *distribution* (P95 / dropped ratio), never a single instantaneous FPS
 *    (§5.4), and which returns `'unknown'` — NOT `healthy`/`critical` — when the
 *    evidence is `Unavailable` (§5.2 「Unknown 不得解释为零」);
 *  - an eight-state {@link QualityState} machine with an explicit transition
 *    table (§6.1), modelled on `core/lifecycle.ts`.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { FrameStats } from './frame-stats'
import type { PerformanceBudget } from './budget'
import type { PerfClock } from './perf-clock'

/** Parameter priority — GAQ-06-06 §4.1 (top three must never auto-adjust). */
export type QualityParameterPriority =
  'user-locked' | 'semantic-critical' | 'visual-critical' | 'adaptive' | 'optional'

/** Data-driven condition classification — GAQ-06-06 §5.3 (:280-296). */
export type PerfCondition = 'healthy' | 'degraded' | 'critical' | 'recovering' | 'unknown'

/** Signal confidence — GAQ-06-06 §5.2 (:254-275). */
export type QualitySignalConfidence = 'measured' | 'estimated' | 'unknown'

/**
 * A quality-control input signal. `kind` is the node-reachable subset of §5.1's
 * eight signal classes. `value` may be the `'Unavailable'` sentinel.
 */
export interface QualitySignal {
  readonly kind:
    | 'frame-interval'
    | 'dropped-ratio'
    | 'long-frame-count'
    | 'memory-pressure'
    | 'worker-queue-depth'
    | 'renderer-error'
  readonly value: number | 'Unavailable'
  readonly confidence: QualitySignalConfidence
  readonly at: number
}

/** Quality-control machine state — GAQ-06-06 §6.1 (eight states). */
export type QualityState =
  | 'initializing'
  | 'nominal'
  | 'observing'
  | 'degrading'
  | 'degraded'
  | 'recovering'
  | 'locked'
  | 'disabled'

/** Legal transitions — modelled on `core/lifecycle.ts:20-35`. */
export const QUALITY_TRANSITIONS: Readonly<Record<QualityState, readonly QualityState[]>> = {
  initializing: ['nominal', 'observing', 'degrading', 'degraded', 'locked', 'disabled'],
  // NOTE: `nominal → recovering` is deliberately absent (a machine must pass
  // through a degraded/observing state before it can "recover").
  nominal: ['nominal', 'observing', 'degrading', 'degraded', 'locked', 'disabled'],
  observing: ['nominal', 'observing', 'degrading', 'degraded', 'recovering', 'locked', 'disabled'],
  degrading: ['degraded', 'degrading', 'observing', 'nominal', 'locked', 'disabled'],
  degraded: ['degraded', 'recovering', 'degrading', 'observing', 'nominal', 'locked', 'disabled'],
  recovering: ['nominal', 'degraded', 'degrading', 'observing', 'recovering', 'locked', 'disabled'],
  locked: ['nominal', 'observing', 'degrading', 'degraded', 'disabled'],
  disabled: ['initializing', 'nominal', 'observing', 'locked'],
}

/** Throw if `from → to` is not a legal {@link QualityState} transition. */
export function assertQualityTransition(from: QualityState, to: QualityState): void {
  if (from === to) return
  const allowed = QUALITY_TRANSITIONS[from]
  if (!allowed.includes(to)) {
    throw new Error(`Illegal quality transition: ${from} -> ${to}`)
  }
}

/** True if `from → to` is legal (non-throwing sibling of the assert). */
export function canQualityTransition(from: QualityState, to: QualityState): boolean {
  return from === to || QUALITY_TRANSITIONS[from].includes(to)
}

/** Policy knobs — GAQ-06-06 §9.1 (:481-500). */
export interface QualityPolicy {
  readonly policyId: string
  readonly enabled: boolean
  readonly targetFrameRate?: number
  readonly observationWindowMs: number
  readonly degradationDurationMs: number
  readonly recoveryDurationMs: number
  readonly cooldownMs: number
  readonly hysteresisRatio: number
  readonly minimumQuality: QualityState
  readonly maximumQuality: QualityState
  /** Optional budget this policy governs (for cross-referencing budgets). */
  readonly budget?: PerformanceBudget
}

/**
 * Default policy. Durations are anchored to `adaptive.ts`'s
 * `DEFAULT_ADAPTIVE_CONFIG` (downgradeFrames 60 / upgradeFrames 120 at 60fps →
 * 1000ms / 2000ms) so we do NOT mint a second threshold vocabulary; the raw FPS
 * cut values (24 downgrade / 55 upgrade) remain in `adaptive.ts`. The
 * degradation/recovery windows differ (hysteresis) and `cooldownMs` separates a
 * change from its reverse. `minimumQuality`='degraded' floors how bad it may get;
 * `maximumQuality`='nominal' caps how good it may self-claim.
 */
export const DEFAULT_QUALITY_POLICY: QualityPolicy = {
  policyId: 'gaq-06-06-default',
  enabled: true,
  targetFrameRate: 60,
  observationWindowMs: 1000,
  degradationDurationMs: 1000,
  recoveryDurationMs: 2000,
  cooldownMs: 1000,
  hysteresisRatio: 0.5,
  minimumQuality: 'degraded',
  maximumQuality: 'nominal',
}

/** A measured/estimated signal value, or undefined when Unavailable/unknown. */
function numeric(
  signals: readonly QualitySignal[],
  kind: QualitySignal['kind'],
): number | undefined {
  for (const s of signals) {
    if (s.kind === kind && s.value !== 'Unavailable' && s.confidence !== 'unknown') {
      return s.value
    }
  }
  return undefined
}

/**
 * Classify the current condition from signals + frame stats (pure snapshot).
 *
 * Honesty (§5.2): with no usable evidence (stats null AND no known signals) it
 * returns `'unknown'` — never `healthy` or `critical`. It reads the frame
 * *distribution* (`p95` / `droppedRatio`) rather than a single instantaneous
 * FPS (§5.4). Sustained-duration accumulation over time is the governor's job;
 * this classifier only reports the *present* condition.
 */
export function classifyCondition(
  signals: readonly QualitySignal[],
  policy: QualityPolicy,
  stats: FrameStats | null,
  clock: PerfClock,
): PerfCondition {
  void clock // present for symmetry / future windowing; classification is data-only
  const targetFps = policy.targetFrameRate ?? 60
  const targetInterval = 1000 / targetFps

  const hasKnownSignal = signals.some(
    (s) => s.value !== 'Unavailable' && s.confidence !== 'unknown',
  )

  // Hard fail signals first.
  const err = numeric(signals, 'renderer-error')
  if (err !== undefined && err >= 1) return 'critical'
  const memCritical = numeric(signals, 'memory-pressure')
  if (memCritical !== undefined && memCritical >= 0.9) return 'critical'

  if (stats === null) {
    if (!hasKnownSignal) return 'unknown'
    const dr = numeric(signals, 'dropped-ratio')
    if (dr !== undefined) {
      if (dr >= 0.25) return 'critical'
      if (dr >= 0.05) return 'degraded'
      return 'healthy'
    }
    const fi = numeric(signals, 'frame-interval')
    if (fi !== undefined) return fi > 2 * targetInterval ? 'degraded' : 'healthy'
    return 'unknown'
  }

  // Distribution-driven classification (never a bare instantaneous FPS).
  if (Number.isNaN(stats.droppedRatio) || stats.sampleCount === 0) return 'unknown'
  if (stats.droppedRatio >= 0.25) return 'critical'
  if (stats.droppedRatio >= 0.05 || stats.p95 > 2 * targetInterval) return 'degraded'
  const memDegraded = numeric(signals, 'memory-pressure')
  if (memDegraded !== undefined && memDegraded >= 0.7) return 'degraded'
  return 'healthy'
}
