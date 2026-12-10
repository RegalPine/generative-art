/**
 * M6-05/M6-06 — Diagnostics: event honesty and the `gaq.ext-metrics/1` bundle.
 *
 * This file exists to pin three promises the extension layer makes to a host:
 *  1. a refusal is **never silent** — every one of the five event kinds is reachable from the
 *     real producer (`registry.ts` / `permissions.ts`), and the payload names the subject;
 *  2. the event log is **bounded** but never lies: trimming increments `dropped()`;
 *  3. unknown is **never zero** — the M5 guard (`assertNoZeroForUnknown`) is reused, and
 *     `honesty.unavailableMetrics` is derived from the entries rather than authored.
 *
 * All timestamps come from an injected clock, so nothing here waits or reads the wall clock.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  EXTENSION_DIAGNOSTIC_CAPACITY,
  EXTENSION_HONESTY_STATEMENT,
  buildExtensionDiagnosticReport,
  createExtensionDiagnosticSink,
  eventCountsByKind,
  extensionEventMetrics,
  extensionMetricViolations,
} from './diagnostics'
import type { ExtensionDiagnosticEvent, ExtensionDiagnosticReport } from './diagnostics'
import { createExtensionRegistry } from './registry'
import type { ExtensionRegistry } from './registry'
import type { ExtensionManifest } from './types'
import { createGuardedContext } from './permissions'
import type { PluginContext } from '../plugin/types'
import { createManualClock } from '../performance/perf-clock'

function manifest(id: string, overrides: Partial<ExtensionManifest> = {}): ExtensionManifest {
  return {
    id,
    kind: 'plugin',
    version: '1.0.0',
    stability: 'experimental',
    capabilities: [`${id}.cap`],
    ...overrides,
  }
}

describe('M6-05 diagnostic sink', () => {
  it('stamps events from the injected clock and defaults the nullable fields', () => {
    const manual = createManualClock(1_000)
    const sink = createExtensionDiagnosticSink({ clock: manual.clock })

    const event = sink.emit('registry.conflict', 'flow', { subject: 'preset.core' })
    expect(event).toEqual({
      at: 1_000,
      kind: 'registry.conflict',
      extensionId: 'flow',
      subject: 'preset.core',
      fromState: null,
      toState: null,
      reason: 'observed',
      related: [],
      blocking: true,
    })

    manual.advance(500)
    expect(sink.emit('dependency.cycle', 'a').at).toBe(1_500)
    expect(manual.current()).toBe(1_500)
    expect(sink.events().map((entry) => entry.at)).toEqual([1_000, 1_500])
  })

  it('keeps insertion order, filters by kind and hands out copies', () => {
    const sink = createExtensionDiagnosticSink({ clock: createManualClock(0).clock })
    sink.emit('permission.denied', 'paintbox', { blocking: false })
    sink.emit('registry.conflict', 'flow', { reason: 'ALREADY_REGISTERED' })
    sink.emit('permission.denied', 'other')

    expect(sink.count()).toBe(3)
    expect(sink.count('permission.denied')).toBe(2)
    expect(sink.byKind('permission.denied').map((event) => event.extensionId)).toEqual([
      'paintbox',
      'other',
    ])
    const snapshot = sink.events() as ExtensionDiagnosticEvent[]
    snapshot.pop()
    expect(sink.count()).toBe(3)
  })

  it('is bounded: the ring trims the oldest and counts what it dropped out loud', () => {
    const sink = createExtensionDiagnosticSink({ maxEvents: 3 })
    expect(sink.capacity).toBe(3)
    for (const id of ['e1', 'e2', 'e3']) sink.emit('lifecycle.rolled_back', id)
    expect(sink.dropped()).toBe(0)

    sink.emit('lifecycle.rolled_back', 'e4')
    sink.emit('lifecycle.rolled_back', 'e5')
    expect(sink.count()).toBe(3)
    expect(sink.dropped()).toBe(2)
    expect(sink.events().map((event) => event.extensionId)).toEqual(['e3', 'e4', 'e5'])
  })

  it('defaults to the documented capacity and clears both log and counter', () => {
    const sink = createExtensionDiagnosticSink()
    expect(sink.capacity).toBe(EXTENSION_DIAGNOSTIC_CAPACITY)
    expect(EXTENSION_DIAGNOSTIC_CAPACITY).toBe(512)
    sink.record({
      at: 7,
      kind: 'version.incompatible',
      extensionId: 'x',
      subject: null,
      fromState: 'resolved',
      toState: 'failed',
      reason: 'VERSION_INCOMPATIBLE',
      related: ['y'],
      blocking: true,
    })
    expect(sink.count()).toBe(1)
    sink.clear()
    expect(sink.events()).toEqual([])
    expect(sink.dropped()).toBe(0)
  })
})

describe('M6-06 diagnostic report (gaq.ext-metrics/1)', () => {
  it('derives the unavailable list from the entries instead of trusting the author', () => {
    const report = buildExtensionDiagnosticReport({
      entries: [
        {
          metric: 'extension.resolve.count',
          value: 4,
          provenance: 'measured',
          unit: 'calls',
          scenario: 's',
        },
        {
          metric: 'extension.dom.revalidation',
          value: 'Unavailable',
          provenance: 'Unavailable',
          unit: 'ms',
          scenario: 's',
        },
      ],
    })
    expect(report.schema).toBe('gaq.ext-metrics/1')
    expect(report.generatedBy).toBe('src/extension/diagnostics.ts')
    expect(report.environment).toEqual({ platform: 'node' })
    expect(report.honesty.statement).toBe(EXTENSION_HONESTY_STATEMENT)
    expect(report.honesty.unavailableMetrics).toEqual(['extension.dom.revalidation'])
    expect(extensionMetricViolations(report)).toEqual([])
  })

  it('reuses the M5 unknown-vs-zero guard on an offending entry', () => {
    const report = buildExtensionDiagnosticReport({
      entries: [
        // `0` with `Unavailable` provenance is exactly the shape the guard forbids.
        {
          metric: 'extension.worker.isolation',
          value: 0,
          provenance: 'Unavailable',
          unit: 'count',
          scenario: 's',
        },
      ],
      generatedBy: 'src/extension/diagnostics.test.ts',
      environment: { platform: 'node', slice: 'M6' },
      statement: 'custom sentence',
    })
    expect(extensionMetricViolations(report)).toEqual(['extension.worker.isolation'])
    expect(report.generatedBy).toBe('src/extension/diagnostics.test.ts')
    expect(report.environment).toEqual({ platform: 'node', slice: 'M6' })
    expect(report.honesty.statement).toBe('custom sentence')
    // A dishonest entry still yields an empty unavailable list — the two checks are independent.
    expect(report.honesty.unavailableMetrics).toEqual([])
  })

  it('copies inputs, so later mutation cannot rewrite a published report', () => {
    const entries = [
      { metric: 'm', value: 1, provenance: 'measured' as const, unit: 'u', scenario: 's' },
    ]
    const events: ExtensionDiagnosticEvent[] = [
      {
        at: 1,
        kind: 'permission.denied',
        extensionId: 'p',
        subject: 'registerGeometry',
        fromState: null,
        toState: null,
        reason: 'PERMISSION_DENIED',
        related: [],
        blocking: true,
      },
    ]
    const report = buildExtensionDiagnosticReport({ entries, events })
    ;(entries[0] as { value: number }).value = 99
    ;(events[0] as unknown as { at: number }).at = 42
    events.length = 0
    expect(report.entries[0]?.value).toBe(1)
    expect(report.events).toHaveLength(1)
    expect(report.events[0]?.at).toBe(1)
    expect(report.events[0]?.related).toEqual([])
  })

  it('counts events by kind in a fixed order, so serialization stays stable', () => {
    expect(Object.keys(eventCountsByKind([]))).toEqual([
      'registry.conflict',
      'dependency.cycle',
      'version.incompatible',
      'permission.denied',
      'lifecycle.rolled_back',
    ])
    const sink = createExtensionDiagnosticSink()
    sink.emit('registry.conflict', 'a')
    sink.emit('registry.conflict', 'b')
    sink.emit('lifecycle.rolled_back', 'c')
    const counts = eventCountsByKind(sink.events())
    expect(counts['registry.conflict']).toBe(2)
    expect(counts['lifecycle.rolled_back']).toBe(1)
    expect(counts['dependency.cycle']).toBe(0)

    const metrics = extensionEventMetrics(sink.events())
    expect(metrics).toHaveLength(5)
    expect(metrics.every((entry) => entry.provenance === 'measured')).toBe(true)
    expect(metrics.map((entry) => entry.metric)).toEqual([
      'extension.diagnostic.registry.conflict',
      'extension.diagnostic.dependency.cycle',
      'extension.diagnostic.version.incompatible',
      'extension.diagnostic.permission.denied',
      'extension.diagnostic.lifecycle.rolled_back',
    ])
    expect(metrics[0]).toEqual({
      metric: 'extension.diagnostic.registry.conflict',
      value: 2,
      provenance: 'measured',
      unit: 'events',
      scenario: 'extension-registry',
    })
    expect(extensionEventMetrics([], 'custom')[1]?.scenario).toBe('custom')
  })
})

describe('M6-05/06 every refusal is observable end to end', () => {
  let manual: ReturnType<typeof createManualClock>
  let registry: ExtensionRegistry

  beforeEach(() => {
    manual = createManualClock(2_000)
    registry = createExtensionRegistry({ clock: manual.clock, engineVersion: '1.0.0' })
  })

  it('registry conflict, cycle, version and rollback each mint their own event kind', () => {
    registry.register(manifest('first', { capabilities: ['shared.cap'] }))
    registry.register(manifest('second', { capabilities: ['shared.cap'] }))
    registry.detectConflicts()
    const conflict = registry.diagnostics.byKind('registry.conflict')
    expect(conflict).toHaveLength(1)
    expect(conflict[0]?.subject).toBe('shared.cap')
    expect(conflict[0]?.related).toEqual(['first', 'second'])
    expect(conflict[0]?.reason).toBe('ALREADY_REGISTERED')
    expect(conflict[0]?.at).toBe(2_000)

    registry.register(manifest('loop-a', { dependencies: [{ id: 'loop-b', versionRange: '*' }] }))
    registry.register(manifest('loop-b', { dependencies: [{ id: 'loop-a', versionRange: '*' }] }))
    expect(registry.resolve('loop-a').blockingCycles).toHaveLength(1)
    expect(registry.diagnostics.byKind('dependency.cycle').map((event) => event.related)).toEqual([
      ['loop-a', 'loop-b'],
    ])

    registry.register(
      manifest('stale', {
        dependencies: [{ id: 'first', versionRange: '^9.0.0' }],
      }),
    )
    // Version verdicts are minted by the resolver, not at intake — that is where the actual
    // registered version is finally comparable against the declared range.
    expect(registry.resolve('stale').complete).toBe(false)
    const staleEvents = registry.diagnostics.byKind('version.incompatible')
    expect(staleEvents.map((event) => event.subject)).toEqual(['first@^9.0.0'])
    expect(staleEvents[0]?.related).toEqual(['first', '1.0.0'])

    registry.register(manifest('doomed'))
    registry.transition('doomed', 'resolved')
    registry.transition('doomed', 'loaded')
    registry.transition('doomed', 'initialized')
    registry.transition('doomed', 'active')
    expect(registry.rollback('doomed', 'CONTRACT_VIOLATION')).toBe(true)
    const rollback = registry.diagnostics.byKind('lifecycle.rolled_back')
    expect(rollback).toHaveLength(1)
    expect(rollback[0]?.fromState).toBe('active')
    expect(rollback[0]?.toState).toBe('disposed')
    expect(rollback[0]?.reason).toBe('CONTRACT_VIOLATION')
  })

  it('a cached resolve() does not re-mint cycle events on every read', () => {
    registry.register(manifest('x', { dependencies: [{ id: 'y', versionRange: '*' }] }))
    registry.register(manifest('y', { dependencies: [{ id: 'x', versionRange: '*' }] }))
    registry.resolve('x')
    const after = registry.diagnostics.count('dependency.cycle')
    expect(after).toBe(1)
    expect(registry.resolve('x').cached).toBe(true)
    expect(registry.diagnostics.count('dependency.cycle')).toBe(after)
  })

  it('permission.denied comes out of the guarded context, not out of thin air', () => {
    const sink = createExtensionDiagnosticSink({ clock: manual.clock })
    const host = {
      registerGeometry: () => undefined,
      registerPreset: () => undefined,
      registerField: () => undefined,
      registerMotion: () => undefined,
      registerMaterial: () => undefined,
      getEngineVersion: () => '1.0.0',
    } as unknown as PluginContext
    const guarded = createGuardedContext(host, [], {
      pluginId: 'sneaky',
      diagnostics: sink,
      clock: manual.clock,
    })
    expect(() => guarded.registerGeometry('shape', {} as never)).toThrow()
    expect(sink.byKind('permission.denied').map((event) => event.related)).toEqual([
      ['registerGeometry', 'not-declared'],
    ])
    expect(sink.count()).toBe(1)
  })

  it('the four producers merge into one honest report', () => {
    registry.register(manifest('alpha', { capabilities: ['dup.cap'] }))
    registry.register(manifest('beta', { capabilities: ['dup.cap'] }))
    registry.detectConflicts()
    registry.register(manifest('provider', { version: '2.0.0' }))
    registry.register(
      manifest('gamma', { dependencies: [{ id: 'provider', versionRange: '^1.0.0' }] }),
    )
    registry.resolve('gamma')

    const events = registry.events
    const report: ExtensionDiagnosticReport = buildExtensionDiagnosticReport({
      entries: [
        ...extensionEventMetrics(events, 'm6-step4'),
        {
          metric: 'extension.resolve.count',
          value: registry.stats().resolveCount,
          provenance: 'measured',
          unit: 'calls',
          scenario: 'm6-step4',
        },
        {
          metric: 'extension.sandbox.isolation',
          value: 'Unavailable',
          provenance: 'Unavailable',
          unit: 'bool',
          scenario: 'm6-step4',
        },
      ],
      events,
    })
    expect(report.honesty.unavailableMetrics).toEqual(['extension.sandbox.isolation'])
    expect(extensionMetricViolations(report)).toEqual([])
    expect(report.events).toHaveLength(events.length)
    expect(report.entries.find((entry) => entry.metric === 'extension.resolve.count')?.value).toBe(
      registry.stats().resolveCount,
    )
    expect(
      report.entries.find((entry) => entry.metric === 'extension.diagnostic.version.incompatible')
        ?.value,
    ).toBe(1)
    expect(registry.stats().resolveCount).toBe(1)
  })
})
