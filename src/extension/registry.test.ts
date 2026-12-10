/**
 * M6-06 — Extension registry: indexing, resolution cache, conflicts (+ the range grammar).
 *
 * The plan's headline evidence is a **counter**, not a stopwatch: 200 descriptors registered,
 * `resolve()` called 50 times with no mutation ⇒ exactly one graph resolution. One mutation
 * afterwards ⇒ exactly two. That is what proves the `generation` counter invalidates wholesale
 * instead of quietly recomputing, and it is deterministic by construction (D6).
 *
 * Everything else here is §7.3's intake contract (validate before indexing, refuse duplicates,
 * never hand out internal mutable objects) plus the resolution verdicts a host branches on.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { assertRegistryResolvable, createExtensionRegistry } from './registry'
import type { ExtensionRegistry } from './registry'
import type { ExtensionManifest } from './types'
import { presetRegistry } from '../preset/registry'
import { createManualClock } from '../performance/perf-clock'
import { extensionErrorReason } from './errors'
import {
  compileRange,
  compareSemver,
  createRangeMatcher,
  formatSemver,
  parseSemver,
  satisfiesRange,
  sharedRangeStats,
  testClause,
} from './semver'
import { parsePermissionId } from './permissions'

const PRESET_BASELINE = 60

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

function reasonOf(body: () => void): string | null {
  try {
    body()
  } catch (error) {
    return extensionErrorReason(error)
  }
  return null
}

describe('M6-06 semver range grammar', () => {
  it('parses and renders exact triples', () => {
    expect(parseSemver('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 })
    expect(parseSemver('v1.2.3')).toBeNull()
    expect(parseSemver('1.2')).toBeNull()
    expect(formatSemver({ major: 0, minor: 4, patch: 9 })).toBe('0.4.9')
    expect(compareSemver({ major: 1, minor: 0, patch: 0 }, { major: 1, minor: 0, patch: 1 })).toBe(
      -1,
    )
  })

  it('honours the documented comparator set', () => {
    expect(satisfiesRange('1.9.9', '>=1.2.0 <2.0.0')).toBe(true)
    expect(satisfiesRange('2.0.0', '>=1.2.0 <2.0.0')).toBe(false)
    expect(satisfiesRange('1.1.9', '>=1.2.0 <2.0.0')).toBe(false)
    expect(satisfiesRange('1.0.0', '=1.0.0')).toBe(true)
    expect(satisfiesRange('1.0.1', '>1.0.0')).toBe(true)
    expect(satisfiesRange('1.0.0', '>1.0.0')).toBe(false)
    expect(satisfiesRange('1.0.0', '<=1.0.0')).toBe(true)
  })

  it('applies caret and tilde semantics, including the 0.x special cases', () => {
    expect(satisfiesRange('1.9.9', '^1.2.3')).toBe(true)
    expect(satisfiesRange('2.0.0', '^1.2.3')).toBe(false)
    expect(satisfiesRange('1.2.2', '^1.2.3')).toBe(false)
    expect(satisfiesRange('0.2.9', '^0.2.3')).toBe(true)
    expect(satisfiesRange('0.3.0', '^0.2.3')).toBe(false)
    expect(satisfiesRange('0.0.4', '^0.0.3')).toBe(false)
    expect(satisfiesRange('1.2.9', '~1.2.3')).toBe(true)
    expect(satisfiesRange('1.3.0', '~1.2.3')).toBe(false)
    expect(satisfiesRange('2.0.0', '~2')).toBe(true)
    expect(satisfiesRange('3.0.0', '~2')).toBe(false)
  })

  it('treats prefixes and x-tails as buckets, and an empty range as no constraint', () => {
    expect(satisfiesRange('1.2.5', '1.2.x')).toBe(true)
    expect(satisfiesRange('1.3.0', '1.2.x')).toBe(false)
    expect(satisfiesRange('1.9.9', '1')).toBe(true)
    expect(satisfiesRange('2.0.0', '1')).toBe(false)
    expect(satisfiesRange('9.9.9', '*')).toBe(true)
  })

  it('reports an unsatisfiable range as never matching, instead of as "any version"', () => {
    // `isVersionRange()` admits this shape at intake; the resolver is what says "no".
    expect(compileRange('1.2.0 3.0.0').valid).toBe(false)
    expect(satisfiesRange('1.2.0', '1.2.0 3.0.0')).toBe(false)
    // A comparator must sit tight against the number.
    expect(satisfiesRange('1.2.0', '>= 1.2.0')).toBe(false)
    expect(satisfiesRange('1.2.0', '>=')).toBe(false)
    expect(satisfiesRange('not-a-version', '*')).toBe(false)
    expect(compileRange('nonsense').valid).toBe(false)
  })

  it('evaluates a single clause window directly', () => {
    const clause = compileRange('>=1.2.0').clauses[0]
    expect(clause).toBeDefined()
    expect(testClause({ major: 1, minor: 2, patch: 0 }, clause!)).toBe(true)
    expect(testClause({ major: 1, minor: 1, patch: 9 }, clause!)).toBe(false)
    const any = compileRange('*').clauses[0]
    expect(testClause({ major: 0, minor: 0, patch: 0 }, any!)).toBe(true)
  })

  it('memoizes compiled ranges through a bounded cache (counters, not wall clock)', () => {
    const matcher = createRangeMatcher({ maxCompiledRanges: 2 })
    expect(matcher.satisfies('1.0.0', '^1.0.0')).toBe(true)
    expect(matcher.satisfies('1.0.1', '^1.0.0')).toBe(true)
    expect(matcher.stats.compiles).toBe(1)
    expect(matcher.stats.cacheHits).toBe(1)
    matcher.satisfies('2.0.0', '^2.0.0')
    matcher.satisfies('3.0.0', '^3.0.0')
    expect(matcher.stats.evictions).toBe(1)
    expect(matcher.stats.cacheSize).toBeLessThanOrEqual(2)
    expect(matcher.stats.checks).toBe(4)
    matcher.clear()
    expect(matcher.stats.cacheSize).toBe(0)
  })

  it('the shared matcher actually reuses its compilation cache', () => {
    const before = sharedRangeStats()
    satisfiesRange('1.0.0', '^1.0.0')
    satisfiesRange('1.0.2', '^1.0.0')
    const after = sharedRangeStats()
    expect(after.checks - before.checks).toBe(2)
    expect(after.cacheHits - before.cacheHits).toBeGreaterThanOrEqual(1)
  })
})

describe('M6-06 registration contract (§7.3)', () => {
  let registry: ExtensionRegistry
  beforeEach(() => {
    registry = createExtensionRegistry({ clock: createManualClock(1_000).clock })
  })

  it('refuses a malformed manifest and records nothing', () => {
    expect(reasonOf(() => registry.register(manifest('bad', { version: 'v1' })))).toBe(
      'INVALID_DESCRIPTOR',
    )
    expect(reasonOf(() => registry.register(manifest('wide', { kind: 'shader' as never })))).toBe(
      'INVALID_DESCRIPTOR',
    )
    expect(reasonOf(() => registry.register(manifest('nocaps', { capabilities: [] })))).toBe(
      'CONTRACT_VIOLATION',
    )
    expect(
      reasonOf(() =>
        registry.register(manifest('self', { dependencies: [{ id: 'self', versionRange: '*' }] })),
      ),
    ).toBe('CYCLIC_DEPENDENCY')
    expect(registry.size()).toBe(0)
    expect(registry.stats().refused).toBe(4)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('refuses a duplicate id rather than overwriting it (§7.3 uniqueness)', () => {
    registry.register(manifest('dup', { version: '1.0.0' }))
    let captured: unknown = null
    try {
      registry.register(manifest('dup', { version: '2.0.0' }))
    } catch (error) {
      captured = error
    }
    expect(extensionErrorReason(captured)).toBe('ALREADY_REGISTERED')
    expect((captured as Error).message).toContain('1.0.0')
    expect(registry.get('dup')?.version).toBe('1.0.0')
    expect(registry.stats().refused).toBe(1)
  })

  it('maintains the three secondary indexes incrementally', () => {
    registry.register(
      manifest('flow', { kind: 'preset', capabilities: ['preset.flow', 'preset.core'] }),
    )
    registry.register(manifest('noise', { kind: 'field', capabilities: ['field.noise'] }))
    registry.register(manifest('shell', { kind: 'geometry', capabilities: ['preset.core'] }))

    expect(registry.idsByKind('preset')).toEqual(['flow'])
    expect(registry.idsByKind('field')).toEqual(['noise'])
    expect(registry.idsByKind('plugin')).toEqual([])
    expect(registry.capabilities()).toEqual(['field.noise', 'preset.core', 'preset.flow'])
    expect(registry.providersOf('preset.core')).toEqual(['flow', 'shell'])
    // First registrant keeps the provider slot; the second is indexed but not promoted.
    expect(registry.providerOf('preset.core')).toBe('flow')
    expect(registry.stats().indexBuckets).toBe(3 + 3 + 3)

    expect(registry.unregister('flow')).toBe(true)
    expect(registry.providersOf('preset.core')).toEqual(['shell'])
    expect(registry.providerOf('preset.core')).toBe('shell')
    expect(registry.idsByKind('preset')).toEqual([])
    expect(registry.findByCapability('preset.flow')).toEqual([])
    expect(registry.unregister('flow')).toBe(false)
  })

  it('hands out copies so a caller cannot reach into registry storage (§7.3)', () => {
    const source = manifest('copyme', { capabilities: ['copy.a', 'copy.b'] })
    registry.register(source)
    const first = registry.get('copyme')
    const second = registry.get('copyme')
    expect(first).toBeDefined()
    expect(first).not.toBe(second)
    expect(first?.capabilities).not.toBe(records!(registry, 'copyme').manifest.capabilities)
    expect(() => (first?.capabilities as string[]).push('sneaky')).toThrow(TypeError)
    expect(registry.get('copyme')?.capabilities).toEqual(['copy.a', 'copy.b'])

    const listed = registry.list() as ExtensionManifest[]
    listed.push(manifest('phantom'))
    expect(registry.size()).toBe(1)
    // The caller's own object is never mutated by registration either.
    expect(source.capabilities).toEqual(['copy.a', 'copy.b'])
    expect(registry.get('phantom')).toBeUndefined()
  })

  it('accepts the loose spec descriptor and grades an undeclared stability as experimental', () => {
    registry.registerDescriptor({
      extensionId: 'legacy',
      extensionType: 'shader',
      version: '0.1.0',
      apiVersion: '1',
      capabilities: ['legacy.cap'],
      dependencies: ['other'],
    })
    expect(registry.get('legacy')?.kind).toBe('plugin')
    expect(registry.get('legacy')?.stability).toBe('experimental')
    expect(registry.get('legacy')?.dependencies).toEqual([
      { id: 'other', versionRange: '*', optional: false },
    ])
  })
})

function records(registry: ExtensionRegistry, id: string): { manifest: ExtensionManifest } {
  return registry.recordOf(id) as unknown as { manifest: ExtensionManifest }
}

describe('M6-06 lifecycle bookkeeping', () => {
  let registry: ExtensionRegistry
  beforeEach(() => {
    registry = createExtensionRegistry({ clock: createManualClock(2_000).clock })
    registry.register(manifest('lifecycle'))
  })

  it('starts validated and walks the legal path to active', () => {
    expect(registry.stateOf('lifecycle')).toBe('validated')
    expect(registry.transition('lifecycle', 'resolved')).toBe('resolved')
    expect(registry.transition('lifecycle', 'loaded')).toBe('loaded')
    expect(registry.transition('lifecycle', 'initialized')).toBe('initialized')
    expect(registry.transition('lifecycle', 'active')).toBe('active')
  })

  it('refuses an illegal jump with STATE_NOT_ALLOWED and leaves the state alone', () => {
    expect(reasonOf(() => registry.transition('lifecycle', 'active'))).toBe('STATE_NOT_ALLOWED')
    expect(registry.stateOf('lifecycle')).toBe('validated')
    expect(reasonOf(() => registry.transition('ghost', 'active'))).toBe('NOT_FOUND')
  })

  it('rolls a half-live extension back through failed → disposing → disposed', () => {
    registry.transition('lifecycle', 'resolved')
    expect(registry.rollback('lifecycle')).toBe(true)
    expect(registry.has('lifecycle')).toBe(false)
    expect(registry.stats().unregistrations).toBe(1)
    const event = registry.events.find((entry) => entry.kind === 'lifecycle.rolled_back')
    expect(event?.extensionId).toBe('lifecycle')
    expect(event?.fromState).toBe('resolved')
    expect(event?.toState).toBe('disposed')
    expect(registry.rollback('lifecycle')).toBe(false)
  })

  it('records an explicit rollback reason when unregistering with intent', () => {
    registry.unregister('lifecycle', { rollback: true, reason: 'DEPENDENCY_MISSING' })
    const event = registry.events[0]
    expect(event?.kind).toBe('lifecycle.rolled_back')
    expect(event?.reason).toBe('DEPENDENCY_MISSING')
    expect(event?.at).toBe(2_000)
  })
})

describe('M6-06 resolution cache proven by counters', () => {
  const clock = createManualClock(0)

  function wide(): ExtensionRegistry {
    const registry = createExtensionRegistry({ clock: clock.clock })
    for (let index = 0; index < 200; index += 1) {
      registry.register(
        manifest(`ext-${String(index).padStart(3, '0')}`, {
          capabilities: [`cap-${String(index % 10)}`, `own.ext-${String(index).padStart(3, '0')}`],
          dependencies:
            index === 0
              ? []
              : [{ id: `ext-${String(index - 1).padStart(3, '0')}`, versionRange: '1.0.0' }],
        }),
      )
    }
    return registry
  }

  it('50 resolves over 200 descriptors cost one graph resolution', () => {
    const registry = wide()
    expect(registry.size()).toBe(200)
    expect(registry.stats().resolveCount).toBe(0)

    for (let index = 0; index < 50; index += 1) {
      const result = registry.resolve()
      expect(result.order).toHaveLength(200)
      expect(result.complete).toBe(true)
    }
    const settled = registry.stats()
    expect(settled.resolveCount).toBe(1)
    expect(settled.cacheHits).toBe(49)
    expect(settled.mutations).toBe(200)
    expect(settled.generation).toBe(200)

    registry.register(manifest('latecomer'))
    const after = registry.resolve()
    expect(after.generation).toBe(201)
    expect(registry.stats().resolveCount).toBe(2)
    expect(registry.stats().cacheInvalidations).toBe(2)
    expect(after.order).toHaveLength(201)
    expect(after.cached).toBe(false)
    // Still one entry per generation: the second resolve() after the mutation is a hit again.
    expect(registry.resolve().cached).toBe(true)
    expect(registry.stats().resolveCount).toBe(2)
  })

  it('a targeted resolve() caches separately from the global one', () => {
    const registry = wide()
    const first = registry.resolve('ext-002')
    expect(first.order).toEqual(['ext-000', 'ext-001', 'ext-002'])
    expect(first.target).toBe('ext-002')
    expect(registry.stats().resolveCount).toBe(1)
    expect(registry.resolve('ext-002').cached).toBe(true)
    expect(registry.stats().resolveCount).toBe(1)
    expect(reasonOf(() => registry.resolve('never-registered'))).toBe('NOT_FOUND')
  })

  it('records the generation each registration happened under', () => {
    const registry = createExtensionRegistry({ clock: clock.clock })
    registry.register(manifest('gen-a'))
    registry.register(manifest('gen-b'))
    expect(registry.recordOf('gen-a')?.generation).toBe(1)
    expect(registry.recordOf('gen-b')?.generation).toBe(2)
    expect(registry.generation).toBe(2)
    expect(registry.recordOf('gen-a')?.registeredAt).toBe(0)
  })
})

describe('M6-06 dependency verdicts', () => {
  let registry: ExtensionRegistry
  beforeEach(() => {
    registry = createExtensionRegistry({ clock: createManualClock(0).clock })
  })

  it('orders a dependency chain and reports it as complete', () => {
    registry.register(manifest('app', { dependencies: [{ id: 'core', versionRange: '^1.0.0' }] }))
    registry.register(manifest('core'))
    const result = registry.resolve()
    expect(result.complete).toBe(true)
    expect(result.order).toEqual(['core', 'app'])
    expect(result.missing).toEqual([])
    expect(result.incompatible).toEqual([])
    expect(registry.graph()).toEqual([{ from: 'app', to: 'core', kind: 'required' }])
  })

  it('names a missing required dependency and keeps it blocking', () => {
    registry.register(
      manifest('app', { dependencies: [{ id: 'ghost', versionRange: '>=1.0.0 <2.0.0' }] }),
    )
    const result = registry.resolve()
    expect(result.complete).toBe(false)
    expect(result.missing).toEqual([
      { dependent: 'app', dependency: 'ghost', versionRange: '>=1.0.0 <2.0.0', optional: false },
    ])
    expect(reasonOf(() => assertRegistryResolvable(registry, ['app']))).toBe('DEPENDENCY_MISSING')
  })

  it('tolerates a missing optional dependency (capability unavailable, not a failure)', () => {
    registry.register(
      manifest('app', { dependencies: [{ id: 'maybe', versionRange: '*', optional: true }] }),
    )
    const result = registry.resolve()
    expect(result.missing).toHaveLength(1)
    expect(result.missing[0]?.optional).toBe(true)
    expect(result.complete).toBe(true)
    expect(() => assertRegistryResolvable(registry)).not.toThrow()
  })

  it('flags a registered version that falls outside the declared range', () => {
    registry.register(manifest('app', { dependencies: [{ id: 'core', versionRange: '^2.0.0' }] }))
    registry.register(manifest('core', { version: '1.4.0' }))
    const result = registry.resolve()
    expect(result.complete).toBe(false)
    expect(result.incompatible).toEqual([
      {
        dependent: 'app',
        dependency: 'core',
        versionRange: '^2.0.0',
        actualVersion: '1.4.0',
        optional: false,
      },
    ])
    expect(registry.events.some((event) => event.kind === 'version.incompatible')).toBe(true)
    expect(reasonOf(() => assertRegistryResolvable(registry))).toBe('VERSION_INCOMPATIBLE')
    expect(
      registry.validateDependencies(
        manifest('probe', { dependencies: [{ id: 'core', versionRange: '~1.4.0' }] }),
      ),
    ).toEqual([])
  })

  it('reports a required cycle as the concrete path that blocks it', () => {
    registry.register(manifest('a', { dependencies: [{ id: 'b', versionRange: '*' }] }))
    registry.register(manifest('b', { dependencies: [{ id: 'c', versionRange: '*' }] }))
    registry.register(manifest('c', { dependencies: [{ id: 'a', versionRange: '*' }] }))
    const result = registry.resolve()
    expect(result.blockingCycles).toHaveLength(1)
    expect(result.blockingCycles[0]?.path).toEqual(['a', 'b', 'c', 'a'])
    expect(result.complete).toBe(false)
    const event = registry.events.find((entry) => entry.kind === 'dependency.cycle')
    expect(event?.related).toEqual(['a', 'b', 'c'])
    expect(event?.blocking).toBe(true)
    expect(reasonOf(() => assertRegistryResolvable(registry))).toBe('CYCLIC_DEPENDENCY')
  })

  it('an optional-only cycle stays advisory', () => {
    registry.register(
      manifest('a', { dependencies: [{ id: 'b', versionRange: '*', optional: true }] }),
    )
    registry.register(
      manifest('b', { dependencies: [{ id: 'a', versionRange: '*', optional: true }] }),
    )
    const result = registry.resolve()
    expect(result.cycles).toHaveLength(1)
    expect(result.blockingCycles).toEqual([])
    expect(result.complete).toBe(true)
    expect(() => assertRegistryResolvable(registry)).not.toThrow()
  })

  it('checks a declared engines range against the host engine version', () => {
    const picky = createExtensionRegistry({
      clock: createManualClock(0).clock,
      engineVersion: '1.0.0',
    })
    picky.register(manifest('needs-new-engine', { engines: '>=2.0.0' }))
    expect(picky.resolve().engineIssues).toEqual([
      { extensionId: 'needs-new-engine', engines: '>=2.0.0' },
    ])
    expect(picky.resolve().complete).toBe(false)
    expect(reasonOf(() => assertRegistryResolvable(picky))).toBe('VERSION_INCOMPATIBLE')
    expect(picky.events.some((event) => event.kind === 'version.incompatible')).toBe(true)
  })
})

describe('M6-06 conflict detection', () => {
  let registry: ExtensionRegistry
  beforeEach(() => {
    registry = createExtensionRegistry({ clock: createManualClock(0).clock })
    registry.register(manifest('first', { capabilities: ['shared', 'only-first'] }))
    registry.register(manifest('second', { capabilities: ['shared', 'only-second'] }))
  })

  it('returns the shadowing pair and keeps the incumbent as provider', () => {
    const conflicts = registry.detectConflicts()
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]?.capability).toBe('shared')
    expect(conflicts[0]?.holders).toEqual(['first', 'second'])
    expect(conflicts[0]?.kind).toBe('capability-shadowing')
    expect(conflicts[0]?.incumbent).toBe('first')
    expect(registry.providerOf('shared')).toBe('first')
    expect(registry.events.filter((event) => event.kind === 'registry.conflict')).toHaveLength(1)
  })

  it('separates version divergence from same-version shadowing', () => {
    const split = createExtensionRegistry()
    split.register(manifest('old', { version: '1.0.0', capabilities: ['shared'] }))
    const conflicts = split.register(
      manifest('new', { version: '2.0.0', capabilities: ['shared'] }),
    )
    expect(conflicts[0]?.kind).toBe('version-divergence')
    expect(conflicts[0]?.versions).toEqual(['1.0.0', '2.0.0'])
    expect(split.detectConflicts('shared')[0]?.kind).toBe('version-divergence')
  })

  it('an override takes the provider slot; a conflict is still reported', () => {
    const taking = createExtensionRegistry()
    taking.register(manifest('incumbent', { capabilities: ['shared'] }))
    const conflicts = taking.register(manifest('challenger', { capabilities: ['shared'] }), {
      override: true,
    })
    expect(conflicts).toHaveLength(1)
    expect(taking.providerOf('shared')).toBe('challenger')
    expect(taking.providersOf('shared')).toEqual(['challenger', 'incumbent'])
  })

  it('asks one bucket for O(k) instead of sweeping (counter evidence)', () => {
    const before = registry.stats().conflictBucketsScanned
    expect(registry.detectConflicts('only-first')).toEqual([])
    expect(registry.stats().conflictScans).toBe(1)
    expect(registry.stats().conflictBucketsScanned - before).toBe(1)
    registry.detectConflicts()
    expect(registry.stats().conflictScans).toBe(2)
    expect(registry.stats().conflictBucketsScanned - before).toBe(4)
  })

  it('observeOnly registration indexes without touching provider slots', () => {
    const observed = createExtensionRegistry()
    observed.register(manifest('watched', { capabilities: ['shared'] }), { observeOnly: true })
    expect(observed.providerOf('shared')).toBeUndefined()
    expect(observed.providersOf('shared')).toEqual(['watched'])
    expect(observed.detectConflicts('shared')).toEqual([])
  })

  it('reset() drops every index, cache and event', () => {
    registry.reset()
    expect(registry.size()).toBe(0)
    expect(registry.capabilities()).toEqual([])
    expect(registry.list()).toEqual([])
    expect(registry.events).toEqual([])
    expect(registry.resolve().order).toEqual([])
  })
})

describe('M6-06 vocabulary guards shared with Step 4 modules', () => {
  it('parsePermissionId splits the <resource>.<operation> namespace', () => {
    expect(parsePermissionId('geometry.register')).toEqual({
      resource: 'geometry',
      operation: 'register',
    })
    expect(parsePermissionId('noperiod')).toBeNull()
    expect(parsePermissionId('.leading')).toBeNull()
    expect(parsePermissionId('trailing.')).toBeNull()
  })
})
