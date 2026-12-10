/**
 * M6-04 — Plugin lifecycle controller: AC-003's evidence.
 *
 * The headline assertion is the one the acceptance criterion names: install a plugin that
 * registers presets and then fails, and `presetRegistry.list()` must be back to its 60-item
 * baseline. Everything else here is the bookkeeping `writing-block (48).md` §4.4 demands —
 * recorded before/after states, operation ids, failure phases, refused illegal moves — plus
 * §5.1's three-identity separation and §4.5's state/availability split.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  PLUGIN_LIFECYCLE_STATES,
  PLUGIN_LIFECYCLE_TRANSITIONS,
  assertPluginTransition,
  canTransitionPlugin,
  createPluginLifecycleManager,
  createResourceLedger,
} from './lifecycle'
import type { PluginLifecycleState, PluginRegistryHandle } from './lifecycle'
import { createPluginRegistry } from './registry'
import type { Plugin } from './types'
import type { PluginManifest } from './manifest'
import { presetRegistry } from '../preset/registry'
import { createManualClock } from '../performance/perf-clock'
import { pluginErrorCode } from './errors'

const PRESET_BASELINE = 60

function plugin(name: string, body?: (context: Parameters<Plugin['install']>[0]) => void): Plugin {
  return {
    meta: { name, version: '1.0.0' },
    install: body ?? (() => {}),
  }
}

function manifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    id: 'orbit',
    version: '2.1.0',
    capabilities: ['motion.operator.orbit'],
    permissions: ['registry.geometry'],
    resources: { entryLimit: 8 },
    ...overrides,
  }
}

function codeOf(body: () => void): string | null {
  try {
    body()
  } catch (error) {
    return pluginErrorCode(error)
  }
  return null
}

describe('M6-04 seventeen-state machine (spec §4.1, §4.3)', () => {
  it('carries exactly the specified states', () => {
    expect(PLUGIN_LIFECYCLE_STATES).toHaveLength(17)
    expect([...PLUGIN_LIFECYCLE_STATES]).toEqual([
      'discovered',
      'validating',
      'validated',
      'resolving',
      'resolved',
      'loading',
      'loaded',
      'initializing',
      'initialized',
      'activating',
      'active',
      'deactivating',
      'inactive',
      'unloading',
      'disposed',
      'failed',
      'recovering',
    ])
    expect(Object.keys(PLUGIN_LIFECYCLE_TRANSITIONS).sort()).toEqual(
      [...PLUGIN_LIFECYCLE_STATES].sort(),
    )
  })

  it('walks the standard flow in order and reaches disposed', () => {
    const flow: PluginLifecycleState[] = [
      'discovered',
      'validating',
      'validated',
      'resolving',
      'resolved',
      'loading',
      'loaded',
      'initializing',
      'initialized',
      'activating',
      'active',
      'deactivating',
      'inactive',
      'unloading',
      'disposed',
    ]
    for (let index = 0; index < flow.length - 1; index += 1) {
      const from = flow[index] as PluginLifecycleState
      const to = flow[index + 1] as PluginLifecycleState
      expect(canTransitionPlugin(from, to)).toBe(true)
      expect(() => assertPluginTransition(from, to)).not.toThrow()
    }
  })

  it('lets every live state fail, and routes failure only through recovery or teardown', () => {
    for (const state of PLUGIN_LIFECYCLE_STATES) {
      if (state === 'disposed' || state === 'failed') continue
      expect(canTransitionPlugin(state, 'failed')).toBe(true)
    }
    expect(PLUGIN_LIFECYCLE_TRANSITIONS.failed).toEqual(['recovering', 'unloading'])
    expect(PLUGIN_LIFECYCLE_TRANSITIONS.disposed).toEqual([])
    expect(canTransitionPlugin('failed', 'active')).toBe(false)
    expect(canTransitionPlugin('disposed', 'loading')).toBe(false)
  })

  it('keeps active → unloading illegal: deactivation must run first (§12.2)', () => {
    expect(canTransitionPlugin('active', 'unloading')).toBe(false)
    expect(canTransitionPlugin('inactive', 'unloading')).toBe(true)
    expect(canTransitionPlugin('inactive', 'activating')).toBe(true)
  })
})

describe('M6-04 install / activate / deactivate / uninstall sequence', () => {
  const clock = createManualClock(1_000).clock
  const registry = createPluginRegistry({ clock })
  const manager = createPluginLifecycleManager(registry, { clock, engineVersion: '1.0.0' })

  beforeEach(() => {
    registry.clear()
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('records every move with an operation id, before/after state and clock reading', () => {
    const instance = manager.install(plugin('orbit'), manifest())
    expect(instance.state).toBe('active')
    expect(instance.pluginId).toBe('orbit')
    expect(instance.pluginVersion).toBe('2.1.0')
    // §5.2: instance id, logical id and code version are three different things.
    expect(instance.instanceId).toBe('orbit#1')
    expect(instance.generation).toBe(1)
    expect(instance.contractVersion).toBe('1.0.0')
    expect(instance.createdAt).toBe(1_000)

    const path = manager.history('orbit').map((record) => `${record.from}→${record.to}`)
    expect(path).toEqual([
      'discovered→validating',
      'validating→validated',
      'validated→resolving',
      'resolving→resolved',
      'resolved→loading',
      'loading→loaded',
      'loaded→initializing',
      'initializing→initialized',
      'initialized→activating',
      'activating→active',
    ])
    expect(new Set(manager.history('orbit').map((record) => record.operationId)).size).toBe(
      manager.history('orbit').length,
    )
    for (const record of manager.history('orbit')) {
      expect(record.operationId).toMatch(/^op#\d+$/)
      expect(record.pluginId).toBe('orbit')
    }
  })

  it('runs the full sequence down to disposed and keeps the ledger clean', () => {
    manager.install(
      plugin('cycle', (context) => {
        context.registerGeometry('cycle-shape', { generate: () => [] } as never)
        context.registerPreset({ id: 'plugin.cycle-preset', version: '1.0.0' })
      }),
      manifest({ id: 'cycle', permissions: ['registry.geometry', 'registry.preset'] }),
    )
    expect(registry.getGeometryGenerator('cycle-shape')).toBeDefined()
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE + 1)
    const ledger = registry.ledgerFor('cycle')
    expect(ledger?.size).toBe(2)

    manager.deactivate('cycle')
    expect(manager.stateOf('cycle')).toBe('inactive')
    manager.activate('cycle')
    expect(manager.stateOf('cycle')).toBe('active')

    const disposed = manager.uninstall('cycle')
    expect(disposed.state).toBe('disposed')
    expect(registry.getGeometryGenerator('cycle-shape')).toBeUndefined()
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
    expect(registry.ledgerFor('cycle')).toBeUndefined()
    expect(ledger?.size).toBe(0)
  })

  it('uninstall is idempotent (a host may call it from two teardown paths)', () => {
    manager.install(plugin('twice'), manifest({ id: 'twice' }))
    manager.uninstall('twice')
    expect(() => manager.uninstall('twice')).not.toThrow()
    expect(manager.stateOf('twice')).toBe('disposed')
    expect(registry.has('twice')).toBe(false)
  })

  it('re-installing after disposal produces a new generation and instance id (§5.3)', () => {
    const first = manager.install(plugin('rerun'), manifest({ id: 'rerun' }))
    manager.uninstall('rerun')
    const second = manager.install(plugin('rerun'), manifest({ id: 'rerun' }))
    expect(first.instanceId).toBe('rerun#1')
    expect(second.instanceId).toBe('rerun#2')
    expect(second.generation).toBe(2)
  })

  it('uninstall from a failed install still reaches disposed (§4.3 controlled cleanup)', () => {
    let instance: ReturnType<typeof manager.install> | null = null
    try {
      instance = manager.install(
        plugin('broken', (context) => {
          context.registerMotion('broken-motion', () => ({}))
          throw new Error('kaboom')
        }),
        manifest({ id: 'broken' }),
      )
    } catch {
      // expected
    }
    expect(instance).toBeNull()
    // The controller recorded the failure even though install never returned.
    const failed = manager.list().find((entry) => entry.pluginId === 'broken')
    expect(failed?.state).toBe('failed')
    const failure = manager.history('broken').at(-1)
    expect(failure?.to).toBe('failed')
    expect(failure?.failurePhase).toBe('install')
    expect(registry.getMotionFactory('broken-motion')).toBeUndefined()

    manager.uninstall('broken')
    expect(manager.stateOf('broken')).toBe('disposed')
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })
})

describe('M6-04 refusals leave the registry untouched', () => {
  const clock = createManualClock(2_000).clock
  const registry = createPluginRegistry({ clock })
  const manager = createPluginLifecycleManager(registry, { clock })

  beforeEach(() => {
    registry.clear()
  })

  it('rejects a malformed manifest with MANIFEST_INVALID', () => {
    expect(
      codeOf(() => manager.install(plugin('bad'), manifest({ id: 'bad', version: 'v1' }))),
    ).toBe('MANIFEST_INVALID')
    expect(registry.has('bad')).toBe(false)
    expect(manager.stateOf('bad')).toBe('failed')
  })

  it('rejects an engine below the declared floor with ENGINE_INCOMPATIBLE', () => {
    expect(
      codeOf(() =>
        manager.install(plugin('old'), manifest({ id: 'old', engines: { minVersion: '9.9.9' } })),
      ),
    ).toBe('ENGINE_INCOMPATIBLE')
    expect(registry.has('old')).toBe(false)
  })

  it('rejects a missing required dependency at the resolving step', () => {
    expect(
      codeOf(() =>
        manager.install(
          plugin('needs'),
          manifest({ id: 'needs', dependencies: [{ id: 'absent', versionRange: '>=1.0.0' }] }),
        ),
      ),
    ).toBe('DEPENDENCY_MISSING')
    expect(registry.has('needs')).toBe(false)
  })

  it('tolerates a missing optional dependency', () => {
    const instance = manager.install(
      plugin('flexible'),
      manifest({
        id: 'flexible',
        dependencies: [{ id: 'absent', versionRange: '>=1.0.0', optional: true }],
      }),
    )
    expect(instance.state).toBe('active')
  })

  it('enforces a declared entry budget and rolls the partial writes back', () => {
    expect(
      codeOf(() =>
        manager.install(
          plugin('greedy', (context) => {
            context.registerGeometry('g-1', { generate: () => [] } as never)
            context.registerGeometry('g-2', { generate: () => [] } as never)
            context.registerGeometry('g-3', { generate: () => [] } as never)
          }),
          manifest({ id: 'greedy', resources: { entryLimit: 2 } }),
        ),
      ),
    ).toBe('ENTRY_LIMIT_EXCEEDED')
    expect(registry.getGeometryGenerator('g-1')).toBeUndefined()
    expect(registry.getGeometryGenerator('g-2')).toBeUndefined()
    expect(registry.has('greedy')).toBe(false)
  })

  it('refuses to install the same plugin id twice', () => {
    manager.install(plugin('dup'), manifest({ id: 'dup' }))
    expect(codeOf(() => manager.install(plugin('dup'), manifest({ id: 'dup' })))).toBe(
      'ALREADY_INSTALLED',
    )
  })

  it('unknown ids are refused with NOT_INSTALLED rather than invented', () => {
    expect(codeOf(() => manager.activate('ghost'))).toBe('NOT_INSTALLED')
    expect(codeOf(() => manager.uninstall('ghost'))).toBe('NOT_INSTALLED')
    expect(manager.stateOf('ghost')).toBeUndefined()
  })
})

describe('M6-04 capability availability is separate from lifecycle state (§4.5)', () => {
  const registry = createPluginRegistry({ clock: createManualClock(0).clock })
  const manager = createPluginLifecycleManager(registry)

  it('tracks declared capability availability across activate/deactivate', () => {
    registry.clear()
    manager.install(plugin('capa'), manifest({ id: 'capa' }))
    expect(manager.isCapabilityAvailable('capa', 'motion.operator.orbit')).toBe(true)
    manager.deactivate('capa')
    expect(manager.isCapabilityAvailable('capa', 'motion.operator.orbit')).toBe(false)
    expect(manager.isCapabilityAvailable('capa', 'undecorated')).toBe(false)
  })
})

describe('M6-04 controller works against any injected handle', () => {
  it('does not require the global registry (GAQ-00-01 §5.2, no second global)', () => {
    const calls: string[] = []
    const handle: PluginRegistryHandle = {
      install: (_plugin, manifestArg) => {
        calls.push(`install:${manifestArg?.id ?? 'unmanifested'}`)
      },
      uninstall: (name) => {
        calls.push(`uninstall:${name}`)
      },
      get: () => ({
        plugin: { meta: { name: 'injected', version: '1.0.0' }, install: () => {} },
        state: 'active',
        installedAt: 0,
      }),
      has: (name) => name === 'injected',
    }
    const manager = createPluginLifecycleManager(handle, { clock: createManualClock(7).clock })

    manager.install(plugin('injected'))
    manager.uninstall('injected')
    // No caller-declared manifest reaches the handle, which is exactly the "no budget"
    // path that keeps today's plugins (they register several entries) working unchanged.
    expect(calls).toEqual(['install:unmanifested', 'uninstall:injected'])
    expect(manager.stateOf('injected')).toBe('disposed')
  })
})

describe('M6-04 resource ledger primitives', () => {
  it('unwinds in reverse order and isolates a throwing undo', () => {
    const order: string[] = []
    const ledger = createResourceLedger('ledger-demo')
    ledger.record({
      scope: 'geometry',
      key: 'a',
      hadPrevious: false,
      restore: () => order.push('a'),
    })
    ledger.record({ scope: 'field', key: 'b', hadPrevious: true, restore: () => order.push('b') })
    ledger.record({
      scope: 'motion',
      key: 'c',
      hadPrevious: false,
      restore: () => {
        throw new Error('undo exploded')
      },
    })
    expect(ledger.keys()).toEqual(['a', 'b', 'c'])
    expect(ledger.keys('geometry')).toEqual(['a'])

    const report = ledger.rollback()
    expect(order).toEqual(['b', 'a'])
    expect(report.reclaimed).toBe(1)
    expect(report.restored).toBe(1)
    expect(report.failures).toHaveLength(1)
    expect(report.failures[0]?.key).toBe('c')
    expect(ledger.size).toBe(0)
  })

  it('discard forgets without undoing', () => {
    const ledger = createResourceLedger('forgetful')
    let undone = 0
    ledger.record({ scope: 'preset', key: 'p', hadPrevious: false, restore: () => (undone += 1) })
    ledger.discard()
    expect(ledger.size).toBe(0)
    expect(undone).toBe(0)
  })
})
