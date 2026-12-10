import { describe, expect, it } from 'vitest'
import {
  assertNoZeroForUnknown,
  serializeDiagnosticReport,
  unavailableMetricsOf,
  type DiagnosticReport,
  type MetricEntry,
} from './diagnostics'

function entry(
  metric: string,
  value: number | 'Unavailable',
  provenance: MetricEntry['provenance'] = 'measured',
): MetricEntry {
  return { metric, value, provenance, unit: 'ms', scenario: 'flow' }
}

function report(entries: readonly MetricEntry[]): DiagnosticReport {
  return {
    schema: 'gaq.perf-metrics/1',
    generatedBy: 'diagnostics.test',
    honesty: { statement: 'node harness, no rasterization', unavailableMetrics: [] },
    environment: { platform: 'node', seed: '20261209' },
    entries,
  }
}

describe('unavailableMetricsOf', () => {
  it('lists metrics whose value is Unavailable', () => {
    const r = report([entry('a', 1), entry('gaq.renderer.frame.gpu_duration', 'Unavailable')])
    expect(unavailableMetricsOf(r)).toEqual(['gaq.renderer.frame.gpu_duration'])
  })
  it('returns empty when everything is numeric', () => {
    expect(unavailableMetricsOf(report([entry('a', 1)]))).toEqual([])
  })
})

describe('assertNoZeroForUnknown', () => {
  it('flags value 0 combined with Unavailable provenance (the honesty bug)', () => {
    const r = report([entry('x', 0, 'Unavailable')])
    expect(assertNoZeroForUnknown(r)).toEqual(['x'])
  })
  it('a numeric 0 with measured provenance is fine', () => {
    const r = report([entry('x', 0, 'measured')])
    expect(assertNoZeroForUnknown(r)).toEqual([])
  })
  it('an Unavailable value (not 0) is not a violation', () => {
    const r = report([entry('x', 'Unavailable', 'Unavailable')])
    expect(assertNoZeroForUnknown(r)).toEqual([])
  })
})

describe('serializeDiagnosticReport', () => {
  it('is stable across identical inputs (sorted keys)', () => {
    const a = serializeDiagnosticReport(report([entry('m', 1)]))
    const b = serializeDiagnosticReport(report([entry('m', 1)]))
    expect(a).toBe(b)
  })
  it('key order does not affect serialization', () => {
    const r1: DiagnosticReport = {
      schema: 'gaq.perf-metrics/1',
      generatedBy: 'g',
      honesty: { statement: 's', unavailableMetrics: [] },
      environment: { b: '2', a: '1' },
      entries: [],
    }
    const r2: DiagnosticReport = {
      environment: { a: '1', b: '2' },
      entries: [],
      honesty: { unavailableMetrics: [], statement: 's' },
      generatedBy: 'g',
      schema: 'gaq.perf-metrics/1',
    }
    expect(serializeDiagnosticReport(r1)).toBe(serializeDiagnosticReport(r2))
  })
  it('round-trips through JSON.parse', () => {
    const r = report([entry('m', 1), entry('u', 'Unavailable', 'Unavailable')])
    const parsed = JSON.parse(serializeDiagnosticReport(r)) as DiagnosticReport
    expect(parsed.schema).toBe('gaq.perf-metrics/1')
    expect(parsed.entries).toHaveLength(2)
  })
})
