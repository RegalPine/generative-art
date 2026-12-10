/**
 * M6-03/M6-04 — Plugin registry characterization (GAQ-07-04).
 *
 * Written against the pre-upgrade registry first, then kept green after it: the first block
 * is the contract M6-04 must not change (entry shape, error text, lookup surface, silent
 * no-op uninstall, insertion order), and the second block is the defect ledger that the
 * upgrade closes. Every "pre-fix" line below is what the old code actually did, recorded so
 * the change is reviewable rather than folklore.
 *
 * Isolation: tests drive `createPluginRegistry()` — a fresh instance with an injected clock.
 * The exported `pluginRegistry` singleton is only ever *inspected*, never written to, so the
 * 60-preset baseline in `preset-baseline.test.ts` stays untouched.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { createPluginRegistry, pluginRegistry, listPlugins } from './registry'
import type { Plugin } from './types'
import type { PresetSchema } from '../preset/types'
import { presetRegistry } from '../preset/registry'
import { createManualClock } from '../performance/perf-clock'
import { pluginErrorCode } from './errors'

const PRESET_BASELINE = 60

function geometryGenerator(id: string) {
  return { generate: () => [{ id }] } as never
}

function preset(id: string): PresetSchema {
  return { id, version: '1.0.0', metadata: { name: id } }
}

describe('M6-04 registry contract that must not change', () => {
  const manual = createManualClock(1_700_000_000_000)
  const registry = createPluginRegistry({ clock: manual.clock })

  beforeEach(() => {
    registry.clear()
  })

  it('the global singleton starts empty and stays empty for us', () => {
    expect(pluginRegistry.list()).toEqual([])
    expect(listPlugins()).toEqual([])
    expect(pluginRegistry.has('anything')).toBe(false)
  })

  it('install records an active entry stamped with the injected clock', () => {
    const plugin: Plugin = { meta: { name: 'stamp', version: '1.0.0' }, install: () => {} }
    manual.advance(250)
    registry.install(plugin)

    const entry = registry.get('stamp')
    expect(entry).toBeDefined()
    expect(entry?.state).toBe('active')
    expect(entry?.installedAt).toBe(1_700_000_000_250)
    expect(entry?.plugin).toBe(plugin)
  })

  it('a duplicate install still throws an Error with the original message text', () => {
    const plugin: Plugin = { meta: { name: 'dupe', version: '1.0.0' }, install: () => {} }
    registry.install(plugin)
    let captured: unknown = null
    try {
      registry.install(plugin)
    } catch (error) {
      captured = error
    }
    expect(captured).toBeInstanceOf(Error)
    expect((captured as Error).message).toBe("Plugin 'dupe' is already installed")
    // M6-04 adds classification without changing the above.
    expect(pluginErrorCode(captured)).toBe('ALREADY_INSTALLED')
  })

  it('uninstalling an unknown name is a silent no-op', () => {
    expect(() => registry.uninstall('never-installed')).not.toThrow()
    expect(registry.list()).toEqual([])
  })

  it('list() reports installation order, and has() agrees with it', () => {
    for (const name of ['alpha', 'beta', 'gamma']) {
      registry.install({ meta: { name, version: '1.0.0' }, install: () => {} })
    }
    expect(registry.list().map((entry) => entry.plugin.meta.name)).toEqual([
      'alpha',
      'beta',
      'gamma',
    ])
    expect(registry.has('beta')).toBe(true)
  })

  it('the context still exposes every register* sink plus getEngineVersion', () => {
    registry.install({
      meta: { name: 'wide', version: '1.0.0' },
      install(context) {
        expect(context.getEngineVersion()).toBe('1.0.0')
        context.registerGeometry('wide-shape', geometryGenerator('wide-shape'))
        context.registerField('wide-field', () => ({}))
        context.registerMotion('wide-motion', () => ({}))
        context.registerMaterial('wide-material', () => ({}))
      },
    })
    expect(registry.getGeometryGenerator('wide-shape')).toBeDefined()
    expect(registry.getFieldFactory('wide-field')).toBeDefined()
    expect(registry.getMotionFactory('wide-motion')).toBeDefined()
    expect(registry.getMaterialFactory('wide-material')).toBeDefined()
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('clear() drops plugins and every registration they made', () => {
    registry.install({
      meta: { name: 'cleared', version: '1.0.0' },
      install(context) {
        context.registerGeometry('clear-me', geometryGenerator('clear-me'))
      },
    })
    expect(registry.getGeometryGenerator('clear-me')).toBeDefined()
    registry.clear()
    expect(registry.list()).toEqual([])
    expect(registry.getGeometryGenerator('clear-me')).toBeUndefined()
  })
})

describe('M6-04 pre-fix defect ledger (now closed)', () => {
  const manual = createManualClock(1_700_000_000_000)
  const registry = createPluginRegistry({ clock: manual.clock })

  beforeEach(() => {
    registry.clear()
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('DEFECT 1 (pre-fix): a throw on the 3rd register left the first 2 entries behind', () => {
    const boom = new Error('third registration exploded')
    let captured: unknown = null
    try {
      registry.install({
        meta: { name: 'partial', version: '1.0.0' },
        install(context) {
          context.registerGeometry('kept-1', geometryGenerator('kept-1'))
          context.registerMotion('kept-2', () => ({}))
          context.registerPreset(preset('plugin.partial-preset'))
          throw boom
        },
      })
    } catch (error) {
      captured = error
    }

    // What the fix guarantees instead of the leak:
    expect(pluginErrorCode(captured)).toBe('INSTALL_FAILED')
    expect((captured as { rollbackApplied: boolean }).rollbackApplied).toBe(true)
    expect((captured as { details: { cause: unknown } }).details.cause).toBe(boom)
    expect(registry.getGeometryGenerator('kept-1')).toBeUndefined()
    expect(registry.getMotionFactory('kept-2')).toBeUndefined()
    expect(presetRegistry.has('plugin.partial-preset')).toBe(false)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
    expect(registry.has('partial')).toBe(false)
  })

  it('DEFECT 2 (pre-fix): uninstall handed a fully no-op context, so nothing was reclaimed', () => {
    registry.install({
      meta: { name: 'reclaim', version: '1.0.0' },
      install(context) {
        context.registerGeometry('reclaim-shape', geometryGenerator('reclaim-shape'))
        context.registerPreset(preset('plugin.reclaim-preset'))
      },
    })
    expect(registry.getGeometryGenerator('reclaim-shape')).toBeDefined()
    expect(presetRegistry.has('plugin.reclaim-preset')).toBe(true)

    registry.uninstall('reclaim')

    expect(registry.getGeometryGenerator('reclaim-shape')).toBeUndefined()
    expect(presetRegistry.has('plugin.reclaim-preset')).toBe(false)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('DEFECT 2b: an uninstall() that registers during teardown is also reclaimed', () => {
    registry.install({
      meta: { name: 'late-writer', version: '1.0.0' },
      install(context) {
        context.registerGeometry('late-shape', geometryGenerator('late-shape'))
      },
      uninstall(context) {
        context.registerMotion('late-motion', () => ({}))
      },
    })
    registry.uninstall('late-writer')
    expect(registry.getGeometryGenerator('late-shape')).toBeUndefined()
    expect(registry.getMotionFactory('late-motion')).toBeUndefined()
  })

  it('DEFECT 3 (pre-fix): uninstalling a later plugin erased the earlier owner it displaced', () => {
    const first = geometryGenerator('owner-a')
    const second = geometryGenerator('owner-b')
    registry.install({
      meta: { name: 'owner-a', version: '1.0.0' },
      install(context) {
        context.registerGeometry('shared-type', first)
      },
    })
    registry.install({
      meta: { name: 'owner-b', version: '1.0.0' },
      install(context) {
        context.registerGeometry('shared-type', second)
      },
    })
    expect(registry.getGeometryGenerator('shared-type')).toBe(second)

    registry.uninstall('owner-b')

    // §8.4: rollback only touches what its own transaction owns — the displaced value comes
    // back rather than the shared slot being deleted.
    expect(registry.getGeometryGenerator('shared-type')).toBe(first)

    registry.uninstall('owner-a')
    expect(registry.getGeometryGenerator('shared-type')).toBeUndefined()
  })

  it('DEFECT 4 (pre-fix): a preset overwriting a built-in could not be undone', () => {
    const original = presetRegistry.get('flow')
    expect(original).toBeDefined()
    registry.install({
      meta: { name: 'clobber', version: '1.0.0' },
      install(context) {
        context.registerPreset(preset('flow'))
      },
    })
    expect(presetRegistry.get('flow')).not.toBe(original)

    registry.uninstall('clobber')

    expect(presetRegistry.get('flow')).toBe(original)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
  })

  it('DEFECT 5 (pre-fix): Date.now() made installedAt untestable', () => {
    const before = registry.list().length
    manual.advance(5_000)
    registry.install({ meta: { name: 'timed', version: '1.0.0' }, install: () => {} })
    expect(registry.list()).toHaveLength(before + 1)
    expect(registry.get('timed')?.installedAt).toBe(manual.current())
  })
})
