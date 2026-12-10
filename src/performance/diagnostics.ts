/**
 * M5-02 — Diagnostic report export (GAQ-06-02 §8 / aligns perf-baseline honesty).
 *
 * Shapes a machine-diffable diagnostic bundle whose honesty discipline mirrors
 * the `gaq.perf-baseline/1` report emitted by `render-path.baseline.test.ts:156-173`:
 * an explicit honesty statement, an `unavailableMetrics` list, and the rule that
 * an unknown value is recorded as `'Unavailable'` — NEVER as `0` (GAQ-06-06 §5.2).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { BudgetProvenance } from './budget'

/** One reported metric observation. */
export interface MetricEntry {
  readonly metric: string
  readonly value: number | 'Unavailable'
  readonly provenance: BudgetProvenance
  readonly unit: string
  readonly scenario: string
}

/** A serializable diagnostic bundle. */
export interface DiagnosticReport {
  readonly schema: 'gaq.perf-metrics/1'
  readonly generatedBy: string
  readonly honesty: {
    readonly statement: string
    readonly unavailableMetrics: readonly string[]
  }
  readonly environment: Readonly<Record<string, string>>
  readonly entries: readonly MetricEntry[]
}

/** Collect the metric names reported as `'Unavailable'`. */
export function unavailableMetricsOf(r: DiagnosticReport): readonly string[] {
  return r.entries.filter((e) => e.value === 'Unavailable').map((e) => e.metric)
}

/**
 * Return the metric names that illegally encode an unknown as a concrete `0`
 * (`value === 0` while `provenance === 'Unavailable'`). The honesty invariant is
 * that such a combination must never exist; empty output means "no violations".
 */
export function assertNoZeroForUnknown(r: DiagnosticReport): readonly string[] {
  return r.entries
    .filter((e) => e.value === 0 && e.provenance === 'Unavailable')
    .map((e) => e.metric)
}

/** Recursively sort object keys so serialization is stable and diffable. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(obj).sort()) out[key] = canonical(obj[key])
    return out
  }
  return value
}

/** Serialize a report with stable (sorted) key order for byte-level diffing. */
export function serializeDiagnosticReport(r: DiagnosticReport): string {
  return JSON.stringify(canonical(r), null, 2)
}
