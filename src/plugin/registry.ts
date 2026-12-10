/**
 * Plugin Registry — manages plugin installation and lifecycle.
 *
 * M6-03/M6-04 in-place upgrade (GAQ-07-04; spec `writing-block (48).md` §8.2–§8.4, §12.2).
 * The four public names below — `pluginRegistry`, `installPlugin`, `uninstallPlugin`,
 * `listPlugins` — keep their signatures and their observable contract; what changed is the
 * transaction discipline underneath them:
 *
 *  1. **Install is now a transaction.** Every entry a plugin adds through its
 *     {@link PluginContext} is recorded in a per-plugin {@link ResourceLedger}. If
 *     `plugin.install()` throws part-way through, the ledger is unwound in reverse order
 *     before the error surfaces. Previously the writes made before the failing line stayed
 *     behind permanently (GAP-044 records that defect); `PluginInstallError.details`
 *     now carries `rollbackApplied`.
 *  2. **Uninstall is revocable, not silent.** `plugin.uninstall()` used to receive a
 *     context whose five `register*` methods were no-ops, so a plugin had no way to take
 *     its registrations back and the registry forgot them anyway. The context now writes
 *     through the same ledger, and the registry reclaims exactly the keys this plugin
 *     wrote — restoring a value another plugin had placed there instead of deleting it
 *     (§8.4 "回滚只处理当前事务拥有的资源，不得误删其他 Plugin 的共享资源").
 *  3. **No wall clock of its own.** `installedAt` comes from an injected {@link PerfClock}
 *     (D5: reuse M5's clock seam), defaulting to `Date.now()` so production behaviour is
 *     unchanged while tests stay deterministic.
 *  4. **Optional manifest budget.** `install(plugin, manifest?)` honours
 *     `manifest.resources.entryLimit`. Passing no manifest means no budget, which is
 *     precisely how every plugin behaves today — adding a default limit would have been a
 *     silent breaking change.
 *
 * Preset registration still lands in the *global* `presetRegistry` (that is the existing
 * contract), and the ledger is what makes it reversible now.
 */

import type { Plugin, PluginEntry, PluginContext } from './types'
import type { GeometryGenerator } from '../geometry/types'
import type { PresetSchema } from '../preset/types'
import type { FieldFactory, MotionFactory, MaterialFactory } from './types'
import { registerPreset, presetRegistry } from '../preset/registry'
import type { PerfClock } from '../performance/perf-clock'
import { PluginError, PluginInstallError } from './errors'
import { entryLimitOf, type PluginManifest } from './manifest'
import { createResourceLedger, type LedgerScope, type ResourceLedger } from './lifecycle'

/** Engine version */
const ENGINE_VERSION = '1.0.0'

export interface PluginRegistryOptions {
  readonly clock?: PerfClock
  readonly engineVersion?: string
}

/** Plugin registry — manages all installed plugins */
export class PluginRegistryImpl {
  private plugins = new Map<string, PluginEntry>()
  private geometryGenerators = new Map<string, GeometryGenerator>()
  private fieldFactories = new Map<string, FieldFactory>()
  private motionFactories = new Map<string, MotionFactory>()
  private materialFactories = new Map<string, MaterialFactory>()
  private ledgers = new Map<string, ResourceLedger>()
  private readonly clock: PerfClock
  private readonly engineVersion: string

  constructor(options: PluginRegistryOptions = {}) {
    this.clock = options.clock ?? { now: () => Date.now() }
    this.engineVersion = options.engineVersion ?? ENGINE_VERSION
  }

  /** The write ledger for one plugin (created on first use). */
  ledgerFor(name: string): ResourceLedger | undefined {
    return this.ledgers.get(name)
  }

  private ledger(name: string): ResourceLedger {
    const existing = this.ledgers.get(name)
    if (existing) return existing
    const created = createResourceLedger(name)
    this.ledgers.set(name, created)
    return created
  }

  /**
   * Write into one of the private maps, remembering whether the slot was already taken so
   * the undo hands it back rather than erasing someone else's registration.
   */
  private track<T>(
    pluginId: string,
    scope: LedgerScope,
    store: Map<string, T>,
    key: string,
    value: T,
    limit?: number,
  ): void {
    const ledger = this.ledger(pluginId)
    if (limit !== undefined && ledger.size >= limit) {
      throw new PluginInstallError(
        'ENTRY_LIMIT_EXCEEDED',
        `Plugin '${pluginId}' exceeded its entry budget of ${limit}`,
        { pluginId, limit, stage: 'loading' },
      )
    }
    const hadPrevious = store.has(key)
    const previous = store.get(key) as T | undefined
    store.set(key, value)
    ledger.record({
      scope,
      key,
      hadPrevious,
      restore: () => {
        if (hadPrevious) store.set(key, previous as T)
        else store.delete(key)
      },
    })
  }

  /** The revocable context handed to a plugin (install and uninstall share the shape). */
  private contextFor(pluginId: string, limit?: number): PluginContext {
    return {
      registerGeometry: (type: string, generator: GeometryGenerator) => {
        this.track(pluginId, 'geometry', this.geometryGenerators, type, generator, limit)
      },
      registerPreset: (preset: PresetSchema) => {
        const ledger = this.ledger(pluginId)
        if (limit !== undefined && ledger.size >= limit) {
          throw new PluginInstallError(
            'ENTRY_LIMIT_EXCEEDED',
            `Plugin '${pluginId}' exceeded its entry budget of ${limit}`,
            { pluginId, limit, stage: 'loading' },
          )
        }
        const hadPrevious = presetRegistry.has(preset.id)
        const previous = presetRegistry.get(preset.id)
        registerPreset(preset)
        ledger.record({
          scope: 'preset',
          key: preset.id,
          hadPrevious,
          restore: () => {
            if (hadPrevious && previous) presetRegistry.register(previous)
            else presetRegistry.unregister(preset.id)
          },
        })
      },
      registerField: (type: string, factory: FieldFactory) => {
        this.track(pluginId, 'field', this.fieldFactories, type, factory, limit)
      },
      registerMotion: (type: string, factory: MotionFactory) => {
        this.track(pluginId, 'motion', this.motionFactories, type, factory, limit)
      },
      registerMaterial: (type: string, factory: MaterialFactory) => {
        this.track(pluginId, 'material', this.materialFactories, type, factory, limit)
      },
      getEngineVersion: () => this.engineVersion,
    }
  }

  /**
   * Install a plugin.
   *
   * A failure inside `plugin.install()` unwinds everything that plugin had already written
   * and rethrows a `PluginInstallError` carrying the original cause, so the registry is
   * either fully updated or untouched — never half-installed.
   */
  install(plugin: Plugin, manifest?: PluginManifest): void {
    const name = plugin.meta.name

    if (this.plugins.has(name)) {
      throw new PluginInstallError('ALREADY_INSTALLED', `Plugin '${name}' is already installed`, {
        pluginId: name,
        stage: 'discovered',
      })
    }

    // Start from a clean ledger: a re-install after a failed attempt must not inherit it.
    const ledger = this.ledger(name)
    ledger.discard()
    const limit = manifest ? entryLimitOf(manifest) : undefined

    try {
      plugin.install(this.contextFor(name, limit))
    } catch (error) {
      const rollback = ledger.rollback()
      // Keep the refusal classified: a budget or permission error stays itself, and a plain
      // throw from plugin code becomes INSTALL_FAILED. Either way `rollbackApplied` is true
      // only when the unwind actually finished.
      const code = error instanceof PluginError ? error.code : 'INSTALL_FAILED'
      if (rollback.failures.length > 0) {
        throw new PluginInstallError(
          'ROLLBACK_FAILED',
          `Plugin '${name}' failed and ${rollback.failures.length} entries could not be reclaimed`,
          { pluginId: name, stage: 'loading', rollbackApplied: true, cause: error },
        )
      }
      ledger.discard()
      throw new PluginInstallError(
        code,
        `Plugin '${name}' failed to install: ${error instanceof Error ? error.message : String(error)}`,
        { pluginId: name, stage: 'loading', cause: error },
        true,
      )
    }

    this.plugins.set(name, {
      plugin,
      state: 'active',
      installedAt: this.clock.now(),
    })
  }

  /**
   * Uninstall a plugin: run its teardown with a context that is still revocable, then
   * reclaim this plugin's own entries (restoring any value another plugin held before).
   */
  uninstall(name: string): void {
    const entry = this.plugins.get(name)
    if (!entry) return

    const ledger = this.ledgers.get(name)

    if (entry.plugin.uninstall) {
      // Revocable, not no-op: writes made during teardown are accounted for too, and a
      // throwing teardown still gets the ledger unwound before the error surfaces.
      try {
        entry.plugin.uninstall(this.contextFor(name))
      } catch (error) {
        const rollback = ledger?.rollback()
        this.ledgers.delete(name)
        throw new PluginInstallError(
          'ROLLBACK_FAILED',
          `Plugin '${name}' failed to uninstall: ${error instanceof Error ? error.message : String(error)}`,
          {
            pluginId: name,
            stage: 'unloading',
            rollbackApplied: (rollback?.reclaimed ?? 0) + (rollback?.restored ?? 0) > 0,
            cause: error,
          },
        )
      }
    }

    if (ledger) {
      ledger.rollback()
      ledger.discard()
    }
    this.ledgers.delete(name)

    entry.state = 'uninstalled'
    this.plugins.delete(name)
  }

  /** Get a plugin by name */
  get(name: string): PluginEntry | undefined {
    return this.plugins.get(name)
  }

  /** List all installed plugins */
  list(): PluginEntry[] {
    return Array.from(this.plugins.values())
  }

  /** Check if a plugin is installed */
  has(name: string): boolean {
    return this.plugins.has(name)
  }

  /** Get a registered geometry generator */
  getGeometryGenerator(type: string): GeometryGenerator | undefined {
    return this.geometryGenerators.get(type)
  }

  /** Get a registered field factory */
  getFieldFactory(type: string): FieldFactory | undefined {
    return this.fieldFactories.get(type)
  }

  /** Get a registered motion factory */
  getMotionFactory(type: string): MotionFactory | undefined {
    return this.motionFactories.get(type)
  }

  /** Get a registered material factory */
  getMaterialFactory(type: string): MaterialFactory | undefined {
    return this.materialFactories.get(type)
  }

  /** Clear all plugins */
  clear(): void {
    for (const name of this.plugins.keys()) {
      this.uninstall(name)
    }
    this.plugins.clear()
    this.geometryGenerators.clear()
    this.fieldFactories.clear()
    this.motionFactories.clear()
    this.materialFactories.clear()
    this.ledgers.clear()
  }
}

/** Build an isolated registry (test seam for M6-04; the global below is unchanged). */
export function createPluginRegistry(options?: PluginRegistryOptions): PluginRegistryImpl {
  return new PluginRegistryImpl(options)
}

/** Global plugin registry singleton */
export const pluginRegistry = new PluginRegistryImpl()

/** Install a plugin */
export function installPlugin(plugin: Plugin, manifest?: PluginManifest): void {
  pluginRegistry.install(plugin, manifest)
}

/** Uninstall a plugin */
export function uninstallPlugin(name: string): void {
  pluginRegistry.uninstall(name)
}

/** List installed plugins */
export function listPlugins(): PluginEntry[] {
  return pluginRegistry.list()
}
