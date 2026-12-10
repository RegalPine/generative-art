/**
 * M5-02 — Metric catalogue + collector (GAQ-06-02 §4/§7). node-safe.
 *
 * Provides the metric vocabulary (`MetricDefinition` + `M5_METRIC_CATALOGUE`),
 * the `MetricSample` shape and a bounded, deterministic `MetricsCollector`. It
 * reuses `BudgetProvenance` from `./budget` (no second provenance vocabulary) and
 * takes an injected `PerfClock` + `Seed`, so:
 *  - no `performance.now()` / browser globals;
 *  - probabilistic + rate-limited sampling is a pure function of the injected
 *    seed / clock (two drives over identical inputs yield identical sequences);
 *  - overflow is *counted*, never silent (§7.4 「丢弃必须记录计数」), and
 *    `critical` samples are preferentially retained over drop.
 *
 * The catalogue is a SUPERSET of `GAQ_METRIC_IDS` (the 9 ids already emitted by
 * `src/benchmarks/render-path.bench.ts`) plus the new frame-stat ids. The
 * conformance suite reconciles them to prevent a drifting "fifth vocabulary".
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { BudgetProvenance } from './budget'
import type { PerfClock } from './perf-clock'
import type { Seed } from '../core/seed'

/** Metric kind — GAQ-06-02 §4.1 (:176-207). */
export type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary'

/** Metric domain — mirrors the `gaq.<domain>.<metric>` naming (§4.3 :182-199). */
export type MetricDomain = 'runtime' | 'scene' | 'renderer' | 'worker' | 'memory' | 'evaluation'

/** Aggregation kinds a metric supports — GAQ-06-02 §4.1. */
export type AggregationKind =
  'sum' | 'min' | 'max' | 'mean' | 'count' | 'p50' | 'p90' | 'p95' | 'p99'

/** A metric definition (name is the canonical `gaq.*` id). */
export interface MetricDefinition {
  readonly name: string
  readonly description: string
  readonly type: MetricType
  readonly unit: string
  readonly domain: MetricDomain
  readonly defaultEnabled: boolean
  readonly aggregation?: readonly AggregationKind[]
}

/** The 9 render-path ids reused verbatim (see `GAQ_METRIC_IDS`). */
const RENDER_PATH_IDS: readonly [
  'gaq.runtime.initialization.duration',
  'gaq.scene.build.duration',
  'gaq.renderer.frame.cpu_duration',
  'gaq.renderer.frame.gpu_duration',
  'gaq.renderer.frame.interval',
  'gaq.renderer.frame.draw_call_count',
  'gaq.renderer.frame.shadow_op_count',
  'gaq.renderer.frame.point_allocation_count',
  'gaq.scene.layer_count',
] = [
  'gaq.runtime.initialization.duration',
  'gaq.scene.build.duration',
  'gaq.renderer.frame.cpu_duration',
  'gaq.renderer.frame.gpu_duration',
  'gaq.renderer.frame.interval',
  'gaq.renderer.frame.draw_call_count',
  'gaq.renderer.frame.shadow_op_count',
  'gaq.renderer.frame.point_allocation_count',
  'gaq.scene.layer_count',
]

function def(
  name: string,
  type: MetricType,
  unit: string,
  domain: MetricDomain,
  description: string,
  aggregation?: readonly AggregationKind[],
): MetricDefinition {
  return { name, type, unit, domain, description, defaultEnabled: true, aggregation }
}

/**
 * The M5 metric catalogue. Contains every `GAQ_METRIC_IDS` name (so the bench
 * vocabulary stays reconciled) plus the new frame-stat ids GAQ-06-01 §7.3 needs.
 */
export const M5_METRIC_CATALOGUE: readonly MetricDefinition[] = [
  def(RENDER_PATH_IDS[0], 'summary', 'ms', 'runtime', 'Runtime initialization duration', [
    'mean',
    'p95',
  ]),
  def(RENDER_PATH_IDS[1], 'summary', 'ms', 'scene', 'Scene build duration', ['mean', 'p95']),
  def(
    RENDER_PATH_IDS[2],
    'summary',
    'ms',
    'renderer',
    'Frame CPU submit duration (no rasterization)',
    ['p50', 'p95', 'p99'],
  ),
  def(
    RENDER_PATH_IDS[3],
    'gauge',
    'ms',
    'renderer',
    'Frame GPU execution duration (Unavailable in node)',
  ),
  def(RENDER_PATH_IDS[4], 'summary', 'ms', 'renderer', 'Frame interval (rAF delta)', [
    'p50',
    'p95',
    'p99',
  ]),
  def(RENDER_PATH_IDS[5], 'counter', 'count', 'renderer', 'Draw-call count per frame', [
    'sum',
    'max',
  ]),
  def(RENDER_PATH_IDS[6], 'counter', 'count', 'renderer', 'Shadow operation count per frame', [
    'sum',
    'max',
  ]),
  def(RENDER_PATH_IDS[7], 'counter', 'count', 'renderer', 'Point allocation count per frame', [
    'sum',
  ]),
  def(RENDER_PATH_IDS[8], 'gauge', 'count', 'scene', 'Scene layer count'),
  // New frame-stat ids (GAQ-06-01 §7.3 six-item statistics)
  def('gaq.performance.frame.p50', 'gauge', 'ms', 'renderer', 'Frame interval P50', ['p50']),
  def('gaq.performance.frame.p95', 'gauge', 'ms', 'renderer', 'Frame interval P95', ['p95']),
  def('gaq.performance.frame.p99', 'gauge', 'ms', 'renderer', 'Frame interval P99', ['p99']),
  def(
    'gaq.performance.frame.dropped_ratio',
    'gauge',
    'ratio',
    'renderer',
    'Dropped-frame ratio (>2x target interval)',
  ),
  def('gaq.performance.frame.long_count', 'counter', 'count', 'renderer', 'Long-frame count'),
]

/** Canonical `gaq.*` names this catalogue covers (superset of GAQ_METRIC_IDS). */
export const M5_METRIC_NAMES: readonly string[] = M5_METRIC_CATALOGUE.map((d) => d.name)

/** A single metric observation. `value` may be the `'Unavailable'` sentinel. */
export interface MetricSample {
  readonly name: string
  readonly value: number | 'Unavailable'
  readonly at: number
  readonly provenance: BudgetProvenance
  readonly critical?: boolean
  readonly tags?: Readonly<Record<string, string | number>>
}

/** Sampling policy — GAQ-06-02 §7.4 (:637-668). */
export interface SamplingPolicy {
  readonly mode: 'always' | 'probabilistic' | 'rate-limited'
  readonly probability?: number
  readonly maxSamplesPerSecond?: number
  readonly maxBufferSize: number
  readonly maxSessionDurationMs?: number
}

/** Bounded metric sink. */
export interface MetricsCollector {
  record(sample: MetricSample): void
  snapshot(): readonly MetricSample[]
  droppedCount(): number
  isFull(): boolean
}

/**
 * Create a bounded collector. Buffer is a ring of at most `maxBufferSize`
 * samples; overflow evicts the oldest non-critical sample (or drops the
 * incoming non-critical sample if every buffered entry is critical) and bumps
 * `droppedCount`. Sampling gate is a pure function of injected seed/clock.
 */
export function createCollector(
  policy: SamplingPolicy,
  clock: PerfClock,
  seed: Seed,
): MetricsCollector {
  const buffer: MetricSample[] = []
  let dropped = 0
  // rate-limit window state
  let windowStart = clock.now()
  let windowCount = 0
  const sessionStart = clock.now()

  function accept(_sample: MetricSample): boolean {
    // Session cap: past maxSessionDurationMs, stop collecting (drop silently is
    // wrong, so we count it) — GAQ-06-02 §7.4.
    if (
      policy.maxSessionDurationMs !== undefined &&
      clock.now() - sessionStart > policy.maxSessionDurationMs
    ) {
      dropped += 1
      return false
    }
    switch (policy.mode) {
      case 'always':
        return true
      case 'probabilistic': {
        const p = policy.probability ?? 1
        return seed.next() < p
      }
      case 'rate-limited': {
        const now = clock.now()
        if (now - windowStart >= 1000) {
          windowStart = now
          windowCount = 0
        }
        const max = policy.maxSamplesPerSecond ?? Infinity
        if (windowCount >= max) return false
        windowCount += 1
        return true
      }
    }
  }

  return {
    record(sample: MetricSample): void {
      if (!accept(sample)) return
      if (buffer.length < policy.maxBufferSize) {
        buffer.push(sample)
        return
      }
      // Buffer is full. Prefer to keep critical samples.
      const firstNonCritical = buffer.findIndex((s) => s.critical !== true)
      if (firstNonCritical >= 0) {
        buffer.splice(firstNonCritical, 1)
        dropped += 1
        buffer.push(sample)
      } else if (sample.critical === true) {
        // all buffered are critical, but incoming is critical too → evict oldest
        buffer.shift()
        dropped += 1
        buffer.push(sample)
      } else {
        // all buffered are critical, incoming non-critical → drop incoming
        dropped += 1
      }
    },
    snapshot(): readonly MetricSample[] {
      return buffer.slice()
    },
    droppedCount(): number {
      return dropped
    },
    isFull(): boolean {
      return buffer.length >= policy.maxBufferSize
    },
  }
}
