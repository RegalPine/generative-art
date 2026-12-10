/**
 * M6-04 — Plugin lifecycle, transactions and rollback (GAQ-07-04).
 *
 * `writing-block (48).md` §4.1 defines seventeen lifecycle states; §4.4 requires that only
 * a lifecycle controller mutates them, that every move records its before/after plus an
 * operation id, that illegal moves are refused, and that a failure remembers the phase it
 * failed in. §12.2 requires uninstall to walk deactivate → drain → unregister → release →
 * dispose rather than jumping straight to gone. This module is that controller.
 *
 * Two design points worth stating out loud:
 *  - The manager does NOT own a second registry. It is constructed around the existing one
 *    (GAQ-00-01 §5.2 forbids a parallel store; TD-006 is already ~4,985 lines of unwired
 *    code). The handle is injected, so tests can pass a fresh instance.
 *  - `PluginEntry.state` (the public three-value `PluginState`) is left exactly as it is.
 *    §4.5 explicitly separates lifecycle state from capability availability, so the richer
 *    seventeen-state view lives *here*, keyed by plugin id, and never mutates a public type.
 */

import type { Plugin, PluginEntry } from './types'
import { PluginError, PluginInstallError, type PluginErrorCode } from './errors'
import {
  assertEngineCompatible,
  assertPluginManifest,
  manifestFromPlugin,
  type PluginManifest,
} from './manifest'
import type { PerfClock } from '../performance/perf-clock'

/* ── Seventeen-state machine (spec §4.1) ──────────────────────────────────── */

export type PluginLifecycleState =
  | 'discovered'
  | 'validating'
  | 'validated'
  | 'resolving'
  | 'resolved'
  | 'loading'
  | 'loaded'
  | 'initializing'
  | 'initialized'
  | 'activating'
  | 'active'
  | 'deactivating'
  | 'inactive'
  | 'unloading'
  | 'disposed'
  | 'failed'
  | 'recovering'

export const PLUGIN_LIFECYCLE_STATES: readonly PluginLifecycleState[] = [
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
]

/**
 * Adjacency for §4.3's standard flow. Notes on the edges that are judgement calls:
 *  - every non-terminal state may fall into `failed` ("失败状态可以从任何非终态进入");
 *  - `inactive` may re-activate or unload (it "仍保留已加载代码和内部数据", §4.2);
 *  - `failed` never returns to `active` directly — it goes to `recovering` (§"Recovering
 *    用于执行可恢复的生命周期补偿操作") or straight to `unloading` for teardown;
 *  - `disposed` is final and has no successors; reloading is a new instance (§4.3 :285).
 */
export const PLUGIN_LIFECYCLE_TRANSITIONS: Readonly<
  Record<PluginLifecycleState, readonly PluginLifecycleState[]>
> = {
  discovered: ['validating', 'failed'],
  validating: ['validated', 'failed'],
  validated: ['resolving', 'failed'],
  resolving: ['resolved', 'failed'],
  resolved: ['loading', 'failed'],
  loading: ['loaded', 'failed'],
  loaded: ['initializing', 'failed'],
  initializing: ['initialized', 'failed'],
  initialized: ['activating', 'failed'],
  activating: ['active', 'failed'],
  active: ['deactivating', 'failed'],
  deactivating: ['inactive', 'failed'],
  inactive: ['activating', 'unloading', 'failed'],
  unloading: ['disposed', 'failed'],
  disposed: [],
  failed: ['recovering', 'unloading'],
  recovering: ['activating', 'unloading', 'failed'],
}

export function canTransitionPlugin(from: PluginLifecycleState, to: PluginLifecycleState): boolean {
  return PLUGIN_LIFECYCLE_TRANSITIONS[from].includes(to)
}

/** Refuse an illegal move with `STATE_NOT_ALLOWED` (§4.4 item 3). */
export function assertPluginTransition(from: PluginLifecycleState, to: PluginLifecycleState): void {
  if (canTransitionPlugin(from, to)) return
  throw new PluginError('STATE_NOT_ALLOWED', `Plugin cannot move ${from} → ${to}`, {
    stage: `${from}→${to}`,
  })
}

/* ── Resource ledger (spec §8.4 "回滚只处理当前事务拥有的资源") ───────────── */

/** Which store a write landed in. `preset` is the global preset registry. */
export type LedgerScope = 'geometry' | 'field' | 'motion' | 'material' | 'preset'

/** One recorded write, carrying exactly the knowledge needed to undo it. */
export interface LedgerEntry {
  readonly scope: LedgerScope
  readonly key: string
  /** Was the slot already occupied by someone else? Then we restore, never delete. */
  readonly hadPrevious: boolean
  /** Reverse the write: delete what we added, or put back what we displaced. */
  restore(): void
}

export interface LedgerFailure {
  readonly scope: LedgerScope
  readonly key: string
  readonly message: string
}

export interface LedgerRollbackReport {
  /** Slots we created and therefore removed. */
  readonly reclaimed: number
  /** Slots that belonged to someone else and were handed back. */
  readonly restored: number
  /** Undos that threw — isolated so one bad cleanup cannot strand the rest. */
  readonly failures: readonly LedgerFailure[]
}

/** Per-plugin accounting of everything a plugin wrote into shared registries. */
export interface ResourceLedger {
  readonly pluginId: string
  record(entry: LedgerEntry): void
  readonly size: number
  keys(scope?: LedgerScope): string[]
  rollback(): LedgerRollbackReport
  /** Forget the accounting without undoing anything (successful teardown already did the work). */
  discard(): void
}

export function createResourceLedger(pluginId: string): ResourceLedger {
  const entries: LedgerEntry[] = []
  return {
    pluginId,
    record(entry) {
      entries.push(entry)
    },
    get size() {
      return entries.length
    },
    keys(scope) {
      return entries.filter((entry) => !scope || entry.scope === scope).map((entry) => entry.key)
    },
    rollback(): LedgerRollbackReport {
      let reclaimed = 0
      let restored = 0
      const failures: LedgerFailure[] = []
      // Reverse order: a later write may have depended on an earlier one.
      for (let index = entries.length - 1; index >= 0; index -= 1) {
        const entry = entries[index] as LedgerEntry
        try {
          entry.restore()
          if (entry.hadPrevious) restored += 1
          else reclaimed += 1
        } catch (error) {
          failures.push({
            scope: entry.scope,
            key: entry.key,
            message: error instanceof Error ? error.message : String(error),
          })
        }
      }
      entries.length = 0
      return { reclaimed, restored, failures }
    },
    discard() {
      entries.length = 0
    },
  }
}

/* ── Controller ───────────────────────────────────────────────────────────── */

/** One recorded move, as §4.4 items 2 and 4 demand. */
export interface PluginLifecycleRecord {
  readonly operationId: string
  readonly pluginId: string
  readonly from: PluginLifecycleState
  readonly to: PluginLifecycleState
  readonly at: number
  /** Populated when the move entered `failed` (§4.4 item 6). */
  readonly failurePhase?: PluginErrorCode | 'install' | 'uninstall'
}

/** §5.1 `PluginRuntimeInstance`: identity is instance / plugin / version, never conflated. */
export interface PluginRuntimeInstance {
  readonly instanceId: string
  readonly pluginId: string
  readonly pluginVersion: string
  readonly contractVersion: string
  state: PluginLifecycleState
  readonly createdAt: number
  readonly generation: number
  readonly manifest: PluginManifest
  readonly history: PluginLifecycleRecord[]
}

/**
 * The slice of the plugin registry the controller drives. Injecting it (rather than
 * importing the singleton) is what makes the rollback tests deterministic and keeps the
 * production path — the exported `pluginRegistry` — as the only global.
 */
export interface PluginRegistryHandle {
  /** The manifest is optional: a caller that declares a budget gets it enforced. */
  install(plugin: Plugin, manifest?: PluginManifest): void
  uninstall(name: string): void
  get(name: string): PluginEntry | undefined
  has(name: string): boolean
  /** Optional: the registry's own write accounting, for surfacing in reports. */
  ledgerFor?(name: string): ResourceLedger | undefined
}

export interface PluginLifecycleManagerOptions {
  readonly clock?: PerfClock
  /** Version the host engine reports to plugins (`plugin/registry.ts` uses `1.0.0`). */
  readonly engineVersion?: string
}

export interface PluginLifecycleManager {
  /** Validate, resolve, then install. A refusal leaves the registry untouched. */
  install(plugin: Plugin, manifest?: PluginManifest): PluginRuntimeInstance
  activate(pluginId: string): PluginRuntimeInstance
  deactivate(pluginId: string): PluginRuntimeInstance
  /** Full §12.2 teardown: deactivate if needed, then unload through the registry. Idempotent. */
  uninstall(pluginId: string): PluginRuntimeInstance
  stateOf(pluginId: string): PluginLifecycleState | undefined
  instanceOf(pluginId: string): PluginRuntimeInstance | undefined
  history(pluginId: string): readonly PluginLifecycleRecord[]
  list(): readonly PluginRuntimeInstance[]
  /** §4.5: availability is its own question, answered from the declared capability list. */
  isCapabilityAvailable(pluginId: string, capability: string): boolean
}

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/**
 * Build the controller over a registry handle.
 *
 * `contractVersion` reported per instance is the manifest's `apiVersion`, falling back to
 * the engine version — there is no separate contract registry yet, and inventing one would
 * be a second source of truth.
 */
export function createPluginLifecycleManager(
  registry: PluginRegistryHandle,
  options: PluginLifecycleManagerOptions = {},
): PluginLifecycleManager {
  const clock = options.clock ?? SYSTEM_CLOCK
  const engineVersion = options.engineVersion ?? '1.0.0'
  const instances = new Map<string, PluginRuntimeInstance>()
  const generations = new Map<string, number>()
  let operationCounter = 0

  function nextOperationId(): string {
    operationCounter += 1
    return `op#${operationCounter}`
  }

  function move(
    instance: PluginRuntimeInstance,
    to: PluginLifecycleState,
    failurePhase?: PluginLifecycleRecord['failurePhase'],
  ): void {
    const from = instance.state
    assertPluginTransition(from, to)
    instance.history.push({
      operationId: nextOperationId(),
      pluginId: instance.pluginId,
      from,
      to,
      at: clock.now(),
      failurePhase,
    })
    instance.state = to
  }

  function require(pluginId: string): PluginRuntimeInstance {
    const instance = instances.get(pluginId)
    if (!instance) {
      throw new PluginInstallError(
        'NOT_INSTALLED',
        `Plugin '${pluginId}' has no lifecycle instance`,
        {
          pluginId,
        },
      )
    }
    return instance
  }

  /** Record a refusal: the instance goes to `failed`, the error keeps its own code. */
  function refuse(
    instance: PluginRuntimeInstance,
    error: unknown,
    phase: 'install' | 'uninstall',
  ): never {
    const code = error instanceof PluginError ? error.code : 'INSTALL_FAILED'
    if (canTransitionPlugin(instance.state, 'failed')) {
      move(instance, 'failed', phase)
    }
    if (error instanceof PluginError) throw error
    throw new PluginInstallError(code, error instanceof Error ? error.message : String(error), {
      pluginId: instance.pluginId,
      stage: phase,
      cause: error,
    })
  }

  function resolveDependencies(manifest: PluginManifest): void {
    for (const dependency of manifest.dependencies ?? []) {
      const present = registry.has(dependency.id)
      if (!present && !dependency.optional) {
        throw new PluginInstallError(
          'DEPENDENCY_MISSING',
          `Plugin '${manifest.id}' requires '${dependency.id}', which is not installed`,
          { pluginId: manifest.id, dependency: dependency.id, stage: 'resolving' },
        )
      }
    }
  }

  return {
    install(plugin, manifest) {
      const declared: PluginManifest = manifest ?? manifestFromPlugin(plugin)
      const instanceIdBase = `${declared.id}#${(generations.get(declared.id) ?? 0) + 1}`

      if (instances.has(declared.id) && registry.has(declared.id)) {
        throw new PluginInstallError(
          'ALREADY_INSTALLED',
          `Plugin '${declared.id}' is already installed`,
          { pluginId: declared.id, stage: 'discovered' },
        )
      }

      const instance: PluginRuntimeInstance = {
        instanceId: instanceIdBase,
        pluginId: declared.id,
        pluginVersion: declared.version,
        contractVersion: declared.apiVersion ?? engineVersion,
        state: 'discovered',
        createdAt: clock.now(),
        generation: (generations.get(declared.id) ?? 0) + 1,
        manifest: declared,
        history: [],
      }
      generations.set(declared.id, instance.generation)
      instances.set(declared.id, instance)

      try {
        move(instance, 'validating')
        assertPluginManifest(declared)
        assertEngineCompatible(declared, engineVersion)
        move(instance, 'validated')

        move(instance, 'resolving')
        resolveDependencies(declared)
        move(instance, 'resolved')

        // No dynamic module loading exists in this layer: the plugin arrives as an object,
        // so "loaded" is the admission of that object after validation has passed.
        move(instance, 'loading')
        move(instance, 'loaded')

        move(instance, 'initializing')
        // The registry's install() runs plugin code inside a transaction and rolls itself
        // back on failure, so a throw here means the shared registries are already clean.
        // Only a caller-declared manifest carries an entry budget (§6: no manifest = the
        // pre-M6 behaviour of no limit).
        registry.install(plugin, manifest)
        move(instance, 'initialized')

        // The Plugin contract has no separate activation hook (GAQ-07-03 §6.2), so
        // activation is the controller's admission that the plugin is serving; the
        // registry entry's presence is the evidence.
        move(instance, 'activating')
        move(instance, 'active')
        return instance
      } catch (error) {
        return refuse(instance, error, 'install')
      }
    },

    activate(pluginId) {
      const instance = require(pluginId)
      if (instance.state === 'active') return instance
      move(instance, 'activating')
      move(instance, 'active')
      return instance
    },

    deactivate(pluginId) {
      const instance = require(pluginId)
      if (instance.state === 'inactive') return instance
      move(instance, 'deactivating')
      move(instance, 'inactive')
      return instance
    },

    uninstall(pluginId) {
      const instance = require(pluginId)
      // Idempotent: a second uninstall of an already-disposed plugin is a no-op, so hosts
      // can wire it into both `beforeunload` and an explicit teardown without guarding.
      if (instance.state === 'disposed') return instance
      try {
        if (instance.state === 'active') {
          // §12.2: deactivate first, then unload. Skipping it is what leaked listeners.
          move(instance, 'deactivating')
          move(instance, 'inactive')
        }
        // Legal sources are active / inactive / failed / recovering; anything else is a
        // refusal by the table rather than an improvised teardown.
        move(instance, 'unloading')
        registry.uninstall(pluginId)
        move(instance, 'disposed')
        return instance
      } catch (error) {
        return refuse(instance, error, 'uninstall')
      }
    },

    stateOf(pluginId) {
      return instances.get(pluginId)?.state
    },

    instanceOf(pluginId) {
      return instances.get(pluginId)
    },

    history(pluginId) {
      return [...(instances.get(pluginId)?.history ?? [])]
    },

    list() {
      return Array.from(instances.values())
    },

    isCapabilityAvailable(pluginId, capability) {
      const instance = instances.get(pluginId)
      if (!instance) return false
      // §4.5: an active plugin may still have an unavailable optional capability; the
      // controller only claims what the manifest declared and the state permits.
      return (
        instance.state === 'active' && (instance.manifest.capabilities ?? []).includes(capability)
      )
    },
  }
}
