/**
 * M6-06 — Extension registry with dependency resolution (GAQ-07-05/06).
 *
 * `writing-block (45).md` §7.2 promises four query operations (`get`, `findByCapability`,
 * `list`, state lookup) and §7.3 adds the hard rules this file enforces:
 *  - a descriptor is **validated before it is indexed**;
 *  - a duplicate id is refused, not silently overwritten;
 *  - query results never expose the registry's own mutable objects (every manifest that
 *    leaves here went through `copyManifest()`).
 *
 * Indexing: one primary `Map<id, record>` plus three secondary tables —
 * `byKind`, `byCapability` (every holder) and `byProvider` (the single winning holder per
 * capability). They are maintained incrementally on register/unregister, so a capability
 * lookup costs one bucket read instead of a scan.
 *
 * Caching: resolutions memoize into `resolutionCache`, guarded by an integer `generation`
 * that every mutation bumps. Invalidation is **wholesale** — one comparison, then a single
 * `clear()` on the next read — so a registry with 5,000 extensions does not walk anything when
 * one extension is added. `stats().resolveCount` counts *actual* graph resolutions, which is
 * how the test proves the cache is real rather than aspirational.
 *
 * Conflict detection has two shapes because the two questions cost differently: the full
 * sweep is one pass over the capability buckets (O(declarations)), while asking about a single
 * capability touches only that bucket (O(k)).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { PerfClock } from '../performance/perf-clock'
import { ExtensionError } from './errors'
import type { ExtensionDiagnosticEvent, ExtensionDiagnosticSink } from './diagnostics'
import { createExtensionDiagnosticSink } from './diagnostics'
import type { DependencyCycle, DependencyEdge, UnresolvedEdge } from './graph'
import { topoSort } from './graph'
import { satisfiesRange } from './semver'
import { createExtensionStateTracker } from './states'
import type { ExtensionStateTracker } from './states'
import type {
  ExtensionDescriptor,
  ExtensionKind,
  ExtensionManifest,
  ExtensionRegistryView,
  ExtensionState,
} from './types'
import { assertManifest, copyManifest, descriptorToManifest, freezeManifest } from './types'

/* ── Shapes ───────────────────────────────────────────────────────────────── */

/** A capability claimed by more than one registrant. §11.8 wants this named, not merged. */
export interface ExtensionConflict {
  readonly capability: string
  readonly holders: readonly string[]
  readonly versions: readonly string[]
  /** `version-divergence`: same capability, different versions; `capability-shadowing`: same version, two owners. */
  readonly kind: 'version-divergence' | 'capability-shadowing'
  readonly incumbent: string
}

/** A declared dependency that the registry cannot satisfy. */
export interface MissingDependency {
  readonly dependent: string
  readonly dependency: string
  readonly versionRange: string
  readonly optional: boolean
}

/** A dependency that exists but whose registered version falls outside the declared range. */
export interface IncompatibleDependency {
  readonly dependent: string
  readonly dependency: string
  readonly versionRange: string
  readonly actualVersion: string
  readonly optional: boolean
}

export interface ResolveResult {
  readonly target: string | null
  /** Dependency-first order. Empty for a target that could not be ordered at all. */
  readonly order: readonly string[]
  readonly missing: readonly MissingDependency[]
  readonly incompatible: readonly IncompatibleDependency[]
  readonly cycles: readonly DependencyCycle[]
  readonly blockingCycles: readonly DependencyCycle[]
  /** Declared `engines` range that the host engine version falls outside of. */
  readonly engineIssues: readonly { readonly extensionId: string; readonly engines: string }[]
  readonly unresolved: readonly UnresolvedEdge[]
  readonly complete: boolean
  /** True when the order could not cover every node (e.g. an advisory optional loop). */
  readonly partial: boolean
  /** Was this answer served from the cache? (the counters below are the evidence) */
  readonly cached: boolean
  readonly generation: number
}

export interface RegistryStats {
  readonly registrations: number
  readonly unregistrations: number
  readonly refused: number
  readonly mutations: number
  readonly generation: number
  readonly resolveCount: number
  readonly cacheHits: number
  readonly cacheInvalidations: number
  readonly conflictScans: number
  readonly conflictBucketsScanned: number
  readonly conflictsFound: number
  readonly indexBuckets: number
  readonly capabilityDeclarations: number
}

export interface RegisterOptions {
  /**
   * Take over an already-provided capability. Without it, a second holder is indexed but the
   * incumbent keeps the provider slot and a conflict is recorded.
   */
  readonly override?: boolean
  /** Skip the provider-slot bookkeeping (used by tests that only need indexing). */
  readonly observeOnly?: boolean
}

export interface UnregisterOptions {
  /** Record a `lifecycle.rolled_back` diagnostic in addition to removing the entry. */
  readonly rollback?: boolean
  readonly reason?:
    'CONTRACT_VIOLATION' | 'DEPENDENCY_MISSING' | 'VERSION_INCOMPATIBLE' | 'PERMISSION_DENIED'
}

export interface ExtensionRegistryOptions {
  readonly clock?: PerfClock
  readonly diagnostics?: ExtensionDiagnosticSink
  readonly events?: number
  /** Host engine version, compared against a manifest's declared `engines` range. */
  readonly engineVersion?: string
}

/** A registry record: the manifest plus everything the lifecycle needs to remember. */
export interface ExtensionRecord {
  readonly manifest: ExtensionManifest
  readonly tracker: ExtensionStateTracker
  readonly registeredAt: number
  readonly generation: number
}

export interface ExtensionRegistry extends ExtensionRegistryView {
  register(manifest: ExtensionManifest, options?: RegisterOptions): ExtensionConflict[]
  registerDescriptor(
    descriptor: ExtensionDescriptor,
    options?: RegisterOptions,
  ): ExtensionConflict[]
  unregister(id: string, options?: UnregisterOptions): boolean
  /** Move an extension through the ten-state machine; illegal moves throw `STATE_NOT_ALLOWED`. */
  transition(id: string, to: ExtensionState): ExtensionState
  /** Teardown that never violates the table: live → failed → disposing → disposed, then remove. */
  rollback(id: string, reason?: UnregisterOptions['reason']): boolean
  has(id: string): boolean
  recordOf(id: string): ExtensionRecord | undefined
  size(): number
  ids(): readonly string[]
  idsByKind(kind: ExtensionKind): readonly string[]
  providerOf(capability: string): string | undefined
  providersOf(capability: string): readonly string[]
  capabilities(): readonly string[]
  detectConflicts(capability?: string): readonly ExtensionConflict[]
  resolve(target?: string): ResolveResult
  /** Does a manifest's declared dependencies hold against what is registered? */
  validateDependencies(manifest: ExtensionManifest): readonly MissingDependency[]
  graph(): readonly DependencyEdge[]
  readonly generation: number
  readonly events: readonly ExtensionDiagnosticEvent[]
  readonly diagnostics: ExtensionDiagnosticSink
  stats(): RegistryStats
  reset(): void
}

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/**
 * Create an isolated registry. Nothing here is global — the host decides how many registries
 * it keeps, and tests get a fresh one per case (which is also why registering here can never
 * touch the 60-preset baseline: this module never writes to `presetRegistry`).
 */
export function createExtensionRegistry(options: ExtensionRegistryOptions = {}): ExtensionRegistry {
  const clock = options.clock ?? SYSTEM_CLOCK
  const engineVersion = options.engineVersion
  const diagnostics =
    options.diagnostics ?? createExtensionDiagnosticSink({ clock, maxEvents: options.events })

  const records = new Map<string, ExtensionRecord>()
  const byKind = new Map<ExtensionKind, Set<string>>()
  const byCapability = new Map<string, Set<string>>()
  const byProvider = new Map<string, string>()
  const resolutionCache = new Map<string, ResolveResult>()

  let generation = 0
  let cachedGeneration = -1
  let registrations = 0
  let unregistrations = 0
  let refused = 0
  let mutations = 0
  let resolveCount = 0
  let cacheHits = 0
  let cacheInvalidations = 0
  let conflictScans = 0
  let conflictBucketsScanned = 0
  let conflictsFound = 0
  const reportedConflicts = new Set<string>()

  /** Any mutation invalidates every cached resolution without walking the cache. */
  function mutate(): void {
    generation += 1
    mutations += 1
  }

  function addToIndex<K>(table: Map<K, Set<string>>, key: K, id: string): void {
    const bucket = table.get(key)
    if (bucket) bucket.add(id)
    else table.set(key, new Set([id]))
  }

  function removeFromIndex<K>(table: Map<K, Set<string>>, key: K, id: string): void {
    const bucket = table.get(key)
    if (!bucket) return
    bucket.delete(id)
    if (bucket.size === 0) table.delete(key)
  }

  function indexManifest(manifest: ExtensionManifest): void {
    addToIndex(byKind, manifest.kind, manifest.id)
    for (const capability of manifest.capabilities)
      addToIndex(byCapability, capability, manifest.id)
  }

  function unindexManifest(manifest: ExtensionManifest): void {
    removeFromIndex(byKind, manifest.kind, manifest.id)
    for (const capability of manifest.capabilities) {
      removeFromIndex(byCapability, capability, manifest.id)
      if (byProvider.get(capability) === manifest.id) {
        const promoted = byCapability.get(capability)?.values().next()
        if (promoted && !promoted.done) byProvider.set(capability, promoted.value)
        else byProvider.delete(capability)
      }
    }
  }

  function claimProviders(manifest: ExtensionManifest, override: boolean): ExtensionConflict[] {
    const conflicts: ExtensionConflict[] = []
    for (const capability of manifest.capabilities) {
      const incumbent = byProvider.get(capability)
      if (incumbent === undefined) {
        byProvider.set(capability, manifest.id)
        continue
      }
      if (incumbent === manifest.id) continue
      const incumbentRecord = records.get(incumbent)
      const diverging =
        incumbentRecord !== undefined && incumbentRecord.manifest.version !== manifest.version
      conflicts.push({
        capability,
        holders: [incumbent, manifest.id],
        versions: [incumbentRecord?.manifest.version ?? '', manifest.version],
        kind: diverging ? 'version-divergence' : 'capability-shadowing',
        incumbent,
      })
      if (override) byProvider.set(capability, manifest.id)
    }
    return conflicts
  }

  function reportConflicts(conflicts: readonly ExtensionConflict[]): void {
    for (const conflict of conflicts) {
      conflictsFound += 1
      const key = `${conflict.kind}\u0000${conflict.capability}\u0000${conflict.holders.join(',')}`
      if (reportedConflicts.has(key)) continue
      reportedConflicts.add(key)
      diagnostics.emit('registry.conflict', conflict.holders[0] as string, {
        subject: conflict.capability,
        related: conflict.holders,
        reason:
          conflict.kind === 'version-divergence' ? 'VERSION_INCOMPATIBLE' : 'ALREADY_REGISTERED',
        blocking: conflict.kind === 'version-divergence',
      })
    }
  }

  /** Look up a registered manifest, falling back to the candidate's own version. */
  function versionOf(id: string): string | undefined {
    return records.get(id)?.manifest.version
  }

  function edgesFor(ids: Iterable<string>): { nodes: string[]; edges: DependencyEdge[] } {
    const nodes = [...new Set(ids)].sort()
    const edges: DependencyEdge[] = []
    for (const id of nodes) {
      const record = records.get(id)
      if (!record) continue
      for (const dependency of record.manifest.dependencies ?? []) {
        if (dependency.id === id) {
          edges.push({ from: id, to: id, kind: dependency.optional ? 'optional' : 'required' })
          continue
        }
        // Unknown dependencies are still emitted so `topoSort` reports them as missing
        // instead of the resolver having to guess why a node is absent.
        edges.push({
          from: id,
          to: dependency.id,
          kind: dependency.optional ? 'optional' : 'required',
        })
      }
    }
    return { nodes, edges }
  }

  function closureOf(target: string): string[] {
    const visited = new Set<string>()
    const stack = [target]
    while (stack.length > 0) {
      const current = stack.pop() as string
      if (visited.has(current)) continue
      visited.add(current)
      const record = records.get(current)
      if (!record) continue
      for (const dependency of record.manifest.dependencies ?? []) stack.push(dependency.id)
    }
    return [...visited].sort()
  }

  function classify(
    res: ReturnType<typeof topoSort>,
    subset: Set<string>,
  ): {
    missing: MissingDependency[]
    incompatible: IncompatibleDependency[]
  } {
    const missing: MissingDependency[] = []
    const incompatible: IncompatibleDependency[] = []
    for (const edge of res.unresolved) {
      const dependent = records.get(edge.from)
      const declaration = dependent?.manifest.dependencies?.find(
        (entry) => entry.id === edge.dependency,
      )
      missing.push({
        dependent: edge.from,
        dependency: edge.dependency,
        versionRange: declaration?.versionRange ?? '*',
        optional: edge.kind === 'optional',
      })
    }
    for (const id of subset) {
      const record = records.get(id)
      if (!record) continue
      for (const dependency of record.manifest.dependencies ?? []) {
        const actual = versionOf(dependency.id)
        if (actual === undefined) continue // already reported as missing
        if (!satisfiesRange(actual, dependency.versionRange)) {
          incompatible.push({
            dependent: id,
            dependency: dependency.id,
            versionRange: dependency.versionRange,
            actualVersion: actual,
            optional: dependency.optional === true,
          })
        }
      }
    }
    return { missing, incompatible }
  }

  function engineIssuesFor(ids: Iterable<string>): ResolveResult['engineIssues'] {
    if (engineVersion === undefined) return []
    const issues: { extensionId: string; engines: string }[] = []
    for (const id of ids) {
      const record = records.get(id)
      const declared = record?.manifest.engines
      if (!record || declared === undefined) continue
      if (!satisfiesRange(engineVersion, declared)) {
        issues.push({ extensionId: record.manifest.id, engines: declared })
      }
    }
    return issues
  }

  function compute(target: string | null): ResolveResult {
    resolveCount += 1
    // The node set is restricted to what is actually registered; a declared dependency on
    // something absent stays in the edge list so `topoSort` reports it as a missing node
    // rather than the resolver inventing a placeholder.
    const scope = target === null ? [...records.keys()] : closureOf(target)
    const nodes = scope.filter((id) => records.has(id)).sort()
    const subset = new Set(nodes)
    const { edges } = edgesFor(nodes)
    const ordered = topoSort(nodes, edges)
    const { missing, incompatible } = classify(ordered, subset)
    const requiredProblems = missing.filter((entry) => !entry.optional)
    const blockingCycles = ordered.blockingCycles
    const engineProblems = engineIssuesFor(nodes)
    const result: ResolveResult = {
      target,
      order: ordered.order,
      missing,
      incompatible,
      cycles: ordered.cycles,
      blockingCycles,
      engineIssues: engineProblems,
      unresolved: ordered.unresolved,
      // `complete` answers "may activation proceed?". An advisory (optional-only) loop leaves
      // the order short without being fatal, which is why `partial` is reported beside it; and a
      // manifest declaring an `engines` floor the host does not meet is not resolvable either.
      complete:
        requiredProblems.length === 0 &&
        incompatible.filter((entry) => !entry.optional).length === 0 &&
        blockingCycles.length === 0 &&
        engineProblems.length === 0,
      partial: ordered.settled < nodes.length,
      cached: false,
      generation,
    }
    for (const cycle of blockingCycles) {
      diagnostics.emit('dependency.cycle', cycle.path[0] as string, {
        subject: target === null ? 'global' : target,
        related: cycle.nodes,
        reason: 'CYCLIC_DEPENDENCY',
        blocking: true,
      })
    }
    for (const issue of result.engineIssues) {
      diagnostics.emit('version.incompatible', issue.extensionId, {
        subject: issue.engines,
        reason: 'VERSION_INCOMPATIBLE',
        related: [issue.engines],
        blocking: true,
      })
    }
    for (const issue of incompatible) {
      if (issue.optional) continue
      diagnostics.emit('version.incompatible', issue.dependent, {
        subject: `${issue.dependency}@${issue.versionRange}`,
        reason: 'VERSION_INCOMPATIBLE',
        related: [issue.dependency, issue.actualVersion],
        blocking: true,
      })
    }
    return result
  }

  function read(target: string | null): ResolveResult {
    const key = `${target ?? '*'}\u0000${engineVersion ?? ''}`
    if (cachedGeneration !== generation) {
      resolutionCache.clear()
      cachedGeneration = generation
      cacheInvalidations += 1
    }
    const hit = resolutionCache.get(key)
    if (hit) {
      cacheHits += 1
      return { ...hit, cached: true }
    }
    if (target !== null && !records.has(target)) {
      throw new ExtensionError(
        'NOT_FOUND',
        target,
        `Cannot resolve unregistered extension "${target}"`,
      )
    }
    const computed = compute(target)
    resolutionCache.set(key, computed)
    return { ...computed, cached: false }
  }

  function snapshot(record: ExtensionRecord): ExtensionManifest {
    return copyManifest(record.manifest)
  }

  return {
    register(manifest, registerOptions = {}) {
      try {
        assertManifest(manifest)
      } catch (error) {
        refused += 1
        throw error
      }
      if (records.has(manifest.id)) {
        refused += 1
        throw new ExtensionError(
          'ALREADY_REGISTERED',
          manifest.id,
          `Extension "${manifest.id}" is already registered at version ${
            (records.get(manifest.id) as ExtensionRecord).manifest.version
          }`,
          { version: (records.get(manifest.id) as ExtensionRecord).manifest.version },
        )
      }
      const stored = freezeManifest({ ...manifest, capabilities: [...manifest.capabilities] })
      const record: ExtensionRecord = {
        manifest: stored,
        tracker: createExtensionStateTracker('validated'),
        registeredAt: clock.now(),
        generation: generation + 1,
      }
      records.set(stored.id, record)
      indexManifest(stored)
      const conflicts = registerOptions.observeOnly
        ? []
        : claimProviders(stored, registerOptions.override === true)
      reportConflicts(conflicts)
      mutate()
      registrations += 1
      return conflicts
    },

    registerDescriptor(descriptor, registerOptions) {
      return this.register(descriptorToManifest(descriptor), registerOptions)
    },

    unregister(id, unregisterOptions = {}) {
      const record = records.get(id)
      if (!record) return false
      if (unregisterOptions.rollback) {
        const from = record.tracker.state
        diagnostics.emit('lifecycle.rolled_back', id, {
          subject: unregisterOptions.reason ?? 'CONTRACT_VIOLATION',
          fromState: from,
          toState: 'disposed',
          reason: unregisterOptions.reason ?? 'CONTRACT_VIOLATION',
          blocking: true,
        })
      }
      unindexManifest(record.manifest)
      records.delete(id)
      mutate()
      unregistrations += 1
      return true
    },

    transition(id, to) {
      const record = records.get(id)
      if (!record) {
        throw new ExtensionError(
          'NOT_FOUND',
          id,
          `Cannot transition unregistered extension "${id}"`,
        )
      }
      // `assertExtensionTransition` inside the tracker is what refuses an illegal move with
      // STATE_NOT_ALLOWED; the registry never writes a state directly.
      record.tracker.transitionOrThrow(to)
      return record.tracker.state
    },

    rollback(id, reason) {
      const record = records.get(id)
      if (!record) return false
      const from = record.tracker.state
      for (const step of ['failed', 'disposing', 'disposed'] as ExtensionState[]) {
        if (record.tracker.state === step) continue
        if (!record.tracker.canGoTo(step)) continue
        record.tracker.transitionOrThrow(step)
      }
      diagnostics.emit('lifecycle.rolled_back', id, {
        subject: reason ?? 'CONTRACT_VIOLATION',
        fromState: from,
        toState: record.tracker.state,
        reason: reason ?? 'CONTRACT_VIOLATION',
        blocking: true,
      })
      return this.unregister(id, { rollback: false })
    },

    has: (id) => records.has(id),
    recordOf: (id) => records.get(id),
    size: () => records.size,
    ids: () => [...records.keys()].sort(),
    idsByKind: (kind) => [...(byKind.get(kind) ?? [])].sort(),
    providerOf: (capability) => byProvider.get(capability),
    providersOf: (capability) => [...(byCapability.get(capability) ?? [])].sort(),
    capabilities: () => [...byCapability.keys()].sort(),

    get(id) {
      const record = records.get(id)
      return record ? snapshot(record) : undefined
    },

    findByCapability(capability) {
      const holders = byCapability.get(capability)
      if (!holders) return []
      return [...holders]
        .sort()
        .map((id) => snapshot(records.get(id) as ExtensionRecord))
        .filter((manifest) => manifest !== undefined)
    },

    list() {
      return [...records.keys()].sort().map((id) => snapshot(records.get(id) as ExtensionRecord))
    },

    stateOf(id) {
      return records.get(id)?.tracker.state
    },

    detectConflicts(capability) {
      conflictScans += 1
      const names = capability === undefined ? [...byCapability.keys()] : [capability]
      const conflicts: ExtensionConflict[] = []
      for (const name of names) {
        conflictBucketsScanned += 1
        const holders = byCapability.get(name)
        if (!holders || holders.size < 2) continue
        const sorted = [...holders].sort()
        const versions = sorted.map((id) => versionOf(id) ?? '')
        const distinct = new Set(versions)
        const incumbent = byProvider.get(name) ?? (sorted[0] as string)
        conflicts.push({
          capability: name,
          holders: sorted,
          versions,
          kind: distinct.size > 1 ? 'version-divergence' : 'capability-shadowing',
          incumbent,
        })
      }
      reportConflicts(conflicts)
      return conflicts
    },

    resolve(target) {
      return read(target === undefined ? null : target)
    },

    validateDependencies(manifest) {
      const missing: MissingDependency[] = []
      for (const dependency of manifest.dependencies ?? []) {
        const actual = versionOf(dependency.id)
        if (actual === undefined) {
          missing.push({
            dependent: manifest.id,
            dependency: dependency.id,
            versionRange: dependency.versionRange,
            optional: dependency.optional === true,
          })
          continue
        }
        if (!satisfiesRange(actual, dependency.versionRange)) {
          missing.push({
            dependent: manifest.id,
            dependency: dependency.id,
            versionRange: dependency.versionRange,
            optional: dependency.optional === true,
          })
        }
      }
      return missing
    },

    graph() {
      return edgesFor([...records.keys()]).edges
    },

    get generation() {
      return generation
    },

    get events() {
      return diagnostics.events()
    },

    diagnostics,

    stats() {
      let declarations = 0
      for (const bucket of byCapability.values()) declarations += bucket.size
      return {
        registrations,
        unregistrations,
        refused,
        mutations,
        generation,
        resolveCount,
        cacheHits,
        cacheInvalidations,
        conflictScans,
        conflictBucketsScanned,
        conflictsFound,
        indexBuckets: byKind.size + byCapability.size + byProvider.size,
        capabilityDeclarations: declarations,
      }
    },

    reset() {
      records.clear()
      byKind.clear()
      byCapability.clear()
      byProvider.clear()
      resolutionCache.clear()
      reportedConflicts.clear()
      cachedGeneration = generation
      diagnostics.clear()
    },
  }
}

/**
 * Register a set and throw on the first blocking problem. This is the entry point a host uses
 * at boot: it separates "the graph is fine" from "here is the concrete reason it is not",
 * using the §7.3 error codes rather than a message string.
 */
export function assertRegistryResolvable(
  registry: ExtensionRegistry,
  ids: readonly string[] = registry.ids(),
): ResolveResult {
  const result = registry.resolve()
  const blocking = result.missing.filter((entry) => !entry.optional)
  const offender = ids.find((id) => blocking.some((entry) => entry.dependent === id))
  if (result.blockingCycles.length > 0) {
    const cycle = result.blockingCycles[0] as DependencyCycle
    throw new ExtensionError('CYCLIC_DEPENDENCY', cycle.path[0] as string, cycle.path.join(' → '), {
      length: cycle.path.length,
    })
  }
  if (blocking.length > 0) {
    const first = blocking[0] as MissingDependency
    throw new ExtensionError('DEPENDENCY_MISSING', first.dependent, first.dependency, {
      versionRange: first.versionRange,
      matched: ids.includes(first.dependent),
    })
  }
  if (result.engineIssues.length > 0) {
    const issue = result.engineIssues[0] as { extensionId: string; engines: string }
    throw new ExtensionError('VERSION_INCOMPATIBLE', issue.extensionId, issue.engines, {
      engines: issue.engines,
      engineBound: true,
    })
  }
  const incompatible = result.incompatible.filter((entry) => !entry.optional)
  if (incompatible.length > 0) {
    const first = incompatible[0] as IncompatibleDependency
    throw new ExtensionError('VERSION_INCOMPATIBLE', first.dependent, first.dependency, {
      versionRange: first.versionRange,
      actualVersion: first.actualVersion,
    })
  }
  if (!result.complete) {
    throw new ExtensionError(
      'CONTRACT_VIOLATION',
      offender ?? '*',
      'Extension graph is not resolvable',
      {
        unresolved: result.unresolved.length,
      },
    )
  }
  return result
}
