/**
 * M6-05/M6-06 — Extension diagnostics: events and the report bundle (GAQ-07-05).
 *
 * Two things had to be true before any M6 diagnostic could be called useful:
 *  1. **Every refusal is observable.** `writing-block (49).md` §6 forbids a silent permission
 *     failure, and a dependency cycle the host cannot name is not a diagnosis. So the sink
 *     below is the one place these five event kinds are minted, and `permissions.ts` /
 *     `registry.ts` both route through it.
 *  2. **Unknown is never zero.** The M5 honesty rule (`performance/diagnostics.ts`
 *     `assertNoZeroForUnknown`, `gaq.perf-metrics/1`) is reused rather than restated: metric
 *     entries here are the same `MetricEntry` type, and the report is validated through the
 *     same helper. A counter we could not read is reported as `'Unavailable'`, not as `0`.
 *
 * Event shape deliberately mirrors `AdaptiveGovernor`'s `DecisionEvent`
 * (`performance/degradation.ts:192-205`) — `at`, a nullable rule handle, before/after state,
 * the string lists that explain the skip set, and a closed `reason` vocabulary — so one
 * event consumer can read both subsystems.
 *
 * The sink is **bounded** (ring-trimmed, with a visible `dropped` counter) because an
 * extension loop that throws on every frame must not be able to grow host memory. Bounded
 * but honest beats unbounded.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { BudgetProvenance } from '../performance/budget'
import type { DiagnosticReport, MetricEntry } from '../performance/diagnostics'
import { assertNoZeroForUnknown, unavailableMetricsOf } from '../performance/diagnostics'
import type { ExtensionErrorReason } from './errors'
import type { ExtensionState } from './types'
import type { PerfClock } from '../performance/perf-clock'

/** The five diagnosable conditions M6-05/06 actually produce. */
export type ExtensionDiagnosticEventKind =
  | 'registry.conflict'
  | 'dependency.cycle'
  | 'version.incompatible'
  | 'permission.denied'
  | 'lifecycle.rolled_back'

/** Closed reason vocabulary — mirrors `DecisionEvent.reason` in shape, not in values. */
export type ExtensionDiagnosticReason = ExtensionErrorReason | 'observed' | 'revoked'

/**
 * One auditable diagnostic. `subject` is the nullable handle (capability, permission id,
 * dependency edge) the event is about; `related` lists the other extension ids involved so
 * a consumer can render the whole conflict without re-deriving it.
 */
export interface ExtensionDiagnosticEvent {
  readonly at: number
  readonly kind: ExtensionDiagnosticEventKind
  readonly extensionId: string
  readonly subject: string | null
  readonly fromState: ExtensionState | null
  readonly toState: ExtensionState | null
  readonly reason: ExtensionDiagnosticReason
  readonly related: readonly string[]
  /** Whether the condition blocks activation (§11.8: an optional cycle does not). */
  readonly blocking: boolean
}

/** How many events a sink keeps before it starts trimming the oldest. */
export const EXTENSION_DIAGNOSTIC_CAPACITY = 512

export interface ExtensionDiagnosticSinkOptions {
  readonly clock?: PerfClock
  readonly maxEvents?: number
}

export interface ExtensionDiagnosticSink {
  record(event: ExtensionDiagnosticEvent): void
  /** Convenience: mint and record in one call, stamping `at` from the injected clock. */
  emit(
    kind: ExtensionDiagnosticEventKind,
    extensionId: string,
    fields?: Partial<Omit<ExtensionDiagnosticEvent, 'at' | 'kind' | 'extensionId'>> & {
      readonly subject?: string | null
    },
  ): ExtensionDiagnosticEvent
  events(): readonly ExtensionDiagnosticEvent[]
  byKind(kind: ExtensionDiagnosticEventKind): readonly ExtensionDiagnosticEvent[]
  count(kind?: ExtensionDiagnosticEventKind): number
  /** Events discarded after the capacity was reached — never silently, never zero. */
  dropped(): number
  readonly capacity: number
  clear(): void
}

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/** Create an independent event sink. Sinks are cheap, so tests build one per case. */
export function createExtensionDiagnosticSink(
  options: ExtensionDiagnosticSinkOptions = {},
): ExtensionDiagnosticSink {
  const clock = options.clock ?? SYSTEM_CLOCK
  const capacity = Math.max(1, options.maxEvents ?? EXTENSION_DIAGNOSTIC_CAPACITY)
  const stored: ExtensionDiagnosticEvent[] = []
  let dropped = 0

  function record(event: ExtensionDiagnosticEvent): void {
    stored.push(event)
    if (stored.length > capacity) {
      stored.shift()
      dropped += 1
    }
  }

  return {
    record,
    emit(kind, extensionId, fields = {}) {
      const event: ExtensionDiagnosticEvent = {
        at: clock.now(),
        kind,
        extensionId,
        subject: fields.subject ?? null,
        fromState: fields.fromState ?? null,
        toState: fields.toState ?? null,
        reason: fields.reason ?? 'observed',
        related: fields.related ?? [],
        blocking: fields.blocking ?? true,
      }
      record(event)
      return event
    },
    events: () => stored.slice(),
    byKind: (kind) => stored.filter((event) => event.kind === kind),
    count: (kind) => (kind ? stored.filter((event) => event.kind === kind).length : stored.length),
    dropped: () => dropped,
    capacity,
    clear() {
      stored.length = 0
      dropped = 0
    },
  }
}

/* ── Report bundle (schema `gaq.ext-metrics/1`) ───────────────────────────── */

/** One reported metric. `scenario` doubles as the scope the number was taken at. */
export type ExtensionMetricInput = MetricEntry

export interface ExtensionDiagnosticReport {
  readonly schema: 'gaq.ext-metrics/1'
  readonly generatedBy: string
  readonly honesty: {
    readonly statement: string
    readonly unavailableMetrics: readonly string[]
  }
  readonly environment: Readonly<Record<string, string>>
  readonly entries: readonly ExtensionMetricInput[]
  readonly events: readonly ExtensionDiagnosticEvent[]
}

export interface ExtensionDiagnosticReportInput {
  readonly entries: readonly ExtensionMetricInput[]
  readonly events?: readonly ExtensionDiagnosticEvent[]
  readonly environment?: Readonly<Record<string, string>>
  readonly generatedBy?: string
  readonly statement?: string
}

/** The honesty sentence, verbatim unless a caller overrides it. */
export const EXTENSION_HONESTY_STATEMENT =
  'Counts below were taken from extension-layer counters under injected clocks. A metric recorded as "Unavailable" was not observable in this environment (real browser DOM, framework runtime or Marketplace service); it is deliberately not reported as zero.'

/**
 * Shape a report. `unavailableMetrics` is derived from the entries themselves — not from an
 * author's claim — so the honesty list cannot drift from the numbers above it.
 */
export function buildExtensionDiagnosticReport(
  input: ExtensionDiagnosticReportInput,
): ExtensionDiagnosticReport {
  const entries = input.entries.map((entry) => ({ ...entry }))
  const view: DiagnosticReport = {
    schema: 'gaq.perf-metrics/1',
    generatedBy: input.generatedBy ?? 'src/extension/diagnostics.ts',
    honesty: { statement: input.statement ?? EXTENSION_HONESTY_STATEMENT, unavailableMetrics: [] },
    environment: input.environment ?? { platform: 'node' },
    entries,
  }
  return {
    schema: 'gaq.ext-metrics/1',
    generatedBy: view.generatedBy,
    honesty: {
      statement: view.honesty.statement,
      unavailableMetrics: unavailableMetricsOf(view),
    },
    environment: view.environment,
    entries,
    events: (input.events ?? []).map((event) => ({ ...event })),
  }
}

/**
 * Re-run the M5 unknown-vs-zero guard over an extension report by handing the perf helper a
 * structurally equivalent view. Returns offending metric names; empty means clean.
 */
export function extensionMetricViolations(report: ExtensionDiagnosticReport): readonly string[] {
  const view: DiagnosticReport = {
    schema: 'gaq.perf-metrics/1',
    generatedBy: report.generatedBy,
    honesty: report.honesty,
    environment: report.environment,
    entries: report.entries,
  }
  return assertNoZeroForUnknown(view)
}

/** Count events by kind, in fixed order — for stable report entries. */
export function eventCountsByKind(
  events: readonly ExtensionDiagnosticEvent[],
): Readonly<Record<ExtensionDiagnosticEventKind, number>> {
  const counts: Record<ExtensionDiagnosticEventKind, number> = {
    'registry.conflict': 0,
    'dependency.cycle': 0,
    'version.incompatible': 0,
    'permission.denied': 0,
    'lifecycle.rolled_back': 0,
  }
  for (const event of events) counts[event.kind] += 1
  return counts
}

/**
 * Metric entries describing an event stream. `provenance` is `measured` because the counters
 * come straight off the sink, and an absent stream yields explicit zeros only for *counts*
 * (which are genuinely zero), never for unknown observability.
 */
export function extensionEventMetrics(
  events: readonly ExtensionDiagnosticEvent[],
  scenario = 'extension-registry',
): ExtensionMetricInput[] {
  const counts = eventCountsByKind(events)
  return (Object.keys(counts) as ExtensionDiagnosticEventKind[]).map((kind) => ({
    metric: `extension.diagnostic.${kind}`,
    value: counts[kind],
    provenance: 'measured' as BudgetProvenance,
    unit: 'events',
    scenario,
  }))
}
