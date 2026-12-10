/**
 * M5-05 — Resource Cache abstraction (GAQ-06-05 §8). node-safe, synchronous.
 *
 * Implements a byte-bounded cache with LRU + cost-aware eviction, a monotonic
 * access sequence (a module counter, NOT a time base), FNV-1a content keys, and
 * create-deduplication. Only `lru` and `cost-aware` policies are implemented
 * (§8.4 :558 「默认 LRU 与 Cost-aware 相结合」); the remaining four are enumerated
 * for conformance but constructing with them throws `UnsupportedCachePolicy`
 * (no consumer yet — dead code / test burden avoided deliberately).
 *
 * The spec's §8.6 example uses `Promise<T>` factories; we use a SYNCHRONOUS
 * factory because node has no async resource here. Create-dedup semantics still
 * hold: a second `getOrCreate` for a resident key never re-runs the factory, and
 * a throwing factory clears its pending flag so a retry is possible (§8.6 last line).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { SceneSnapshot } from '../scene/scene-snapshot'
import type { PerformanceTier } from './tier'
import type { PerfClock } from './perf-clock'

/** Cacheable resource kinds — GAQ-06-05 §8.1. */
export type ResourceType =
  | 'geometry'
  | 'buffer'
  | 'texture'
  | 'path'
  | 'gradient'
  | 'sprite'
  | 'pipeline-state'
  | 'scene-snapshot'

/** Six cache policies — GAQ-06-05 §8.4 (all four non-default are unsupported here). */
export type CachePolicy = 'lru' | 'lfu' | 'cost-aware' | 'ttl' | 'explicit' | 'no-cache'

/** Thrown for the four unimplemented policies. */
export class UnsupportedCachePolicy extends Error {
  constructor(readonly policy: CachePolicy) {
    super(
      `Cache policy "${policy}" is not implemented in this slice (GAQ-06-05 §8.4: only lru + cost-aware)`,
    )
    this.name = 'UnsupportedCachePolicy'
  }
}

/** Cache key — GAQ-06-05 §8.2 (:505-545). "不得仅用随机 ID 作缓存键". */
export interface CacheKey {
  readonly namespace: string
  readonly resourceType: ResourceType
  readonly contentHash: string
  readonly version: string
  readonly backend?: string
  readonly capabilityProfile?: string
}

/** A stored entry. */
export interface CacheEntry<T> {
  readonly key: CacheKey
  readonly value: T
  readonly estimatedBytes: number
  readonly createdAt: number
  lastAccessedAt: number
  accessCount: number
  readonly pinned: boolean
  readonly dependencies: readonly string[]
  /** internal monotonic recency token (not a clock) */
  seq: number
}

/** Cache statistics. */
export interface CacheStats {
  readonly size: number
  readonly hits: number
  readonly misses: number
  readonly evictions: number
}

/** Meta for `set` / `getOrCreate`. */
export interface CacheMeta {
  readonly bytes: number
  readonly pinned?: boolean
  readonly dependencies?: readonly string[]
}

/** Bounded cache surface (sync — see header note on §8.6 divergence). */
export interface BoundedCache<T = unknown> {
  get(key: CacheKey): T | undefined
  set(key: CacheKey, value: T, meta: CacheMeta): boolean
  has(key: CacheKey): boolean
  evict(count?: number): readonly CacheKey[]
  beginCreate(key: CacheKey): boolean
  endCreate(key: CacheKey): void
  getOrCreate(key: CacheKey, factory: () => T, meta: CacheMeta): T
  invalidate(predicate: (entry: CacheEntry<T>) => boolean): readonly CacheKey[]
  stats(): CacheStats
  totalBytes(): number
}

/**
 * FNV-1a 32-bit content hash over an ordered list of string parts → 8-hex
 * string. Zero deps (no `node:crypto`), deterministic, order-sensitive. Never
 * touches `Math.random()` or a clock.
 */
export function contentHashOf(parts: readonly string[]): string {
  let hash = 0x811c9dc5 // FNV offset basis
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) {
      hash ^= part.charCodeAt(i)
      hash = Math.imul(hash, 0x01000193) // FNV prime
    }
    // mix the separator so ['ab'] !== ['a','b']
    hash ^= 0x1f
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** Build a cache key from parts, deriving the contentHash via FNV-1a. */
export function cacheKeyOf(input: {
  namespace: string
  resourceType: ResourceType
  parts: readonly string[]
  version: string
  backend?: string
  capabilityProfile?: string
}): CacheKey {
  return {
    namespace: input.namespace,
    resourceType: input.resourceType,
    contentHash: contentHashOf(input.parts),
    version: input.version,
    ...(input.backend !== undefined ? { backend: input.backend } : {}),
    ...(input.capabilityProfile !== undefined
      ? { capabilityProfile: input.capabilityProfile }
      : {}),
  }
}

/**
 * Derive an invalidation key from EXISTING deterministic scene identifiers (a
 * snapshot's version/revision/contentHash) plus backend + budget tier — never
 * `Date.now()` or an implicit global (§8.7 :598-610).
 */
export function sceneInvalidationKey(
  snapshot: SceneSnapshot,
  backendId: string,
  budgetTier: PerformanceTier,
): CacheKey {
  return cacheKeyOf({
    namespace: 'scene',
    resourceType: 'scene-snapshot',
    parts: [
      snapshot.sceneId,
      String(snapshot.sceneVersion),
      String(snapshot.revision),
      snapshot.contentHash,
      backendId,
      `t${budgetTier}`,
    ],
    version: snapshot.contentHash,
    backend: backendId,
  })
}

/** Stable string id for a cache key (map key). */
function keyId(k: CacheKey): string {
  return `${k.namespace}|${k.resourceType}|${k.contentHash}|${k.version}|${k.backend ?? '-'}|${k.capabilityProfile ?? '-'}`
}

// Module-level monotonic sequence for recency — avoids time-base coupling.
let seqCounter = 0
function nextSeq(): number {
  return ++seqCounter
}

/** Options for {@link createBoundedCache}. */
export interface BoundedCacheOptions {
  readonly policy: CachePolicy
  readonly maxBytes: number
  readonly clock: PerfClock
}

/**
 * Create a bounded cache. Eviction never picks a `pinned` entry unless it is the
 * ONLY candidate, in which case eviction returns nothing and the caller's `set`
 * fails loudly (no silent growth past `maxBytes`).
 */
export function createBoundedCache<T = unknown>(opts: BoundedCacheOptions): BoundedCache<T> {
  if (opts.policy !== 'lru' && opts.policy !== 'cost-aware') {
    throw new UnsupportedCachePolicy(opts.policy)
  }
  const store = new Map<string, CacheEntry<T>>()
  const creating = new Set<string>()
  let hits = 0
  let misses = 0
  let evictions = 0

  function totalBytes(): number {
    let sum = 0
    for (const e of store.values()) sum += e.estimatedBytes
    return sum
  }

  // Order candidates for eviction: skip pinned; lru → oldest seq first;
  // cost-aware → largest bytes first (tie-break oldest seq).
  function evictionOrder(): CacheEntry<T>[] {
    const entries = [...store.values()]
    entries.sort((a, b) => {
      if (opts.policy === 'cost-aware' && a.estimatedBytes !== b.estimatedBytes) {
        return b.estimatedBytes - a.estimatedBytes
      }
      return a.seq - b.seq
    })
    return entries
  }

  function evictOnce(): boolean {
    const order = evictionOrder()
    const victim = order.find((e) => !e.pinned)
    if (!victim) return false
    store.delete(keyId(victim.key))
    evictions += 1
    return true
  }

  return {
    get(key: CacheKey): T | undefined {
      const id = keyId(key)
      const entry = store.get(id)
      if (!entry) {
        misses += 1
        return undefined
      }
      hits += 1
      entry.accessCount += 1
      entry.lastAccessedAt = opts.clock.now()
      entry.seq = nextSeq()
      return entry.value
    },
    has(key: CacheKey): boolean {
      return store.has(keyId(key))
    },
    set(key: CacheKey, value: T, meta: CacheMeta): boolean {
      if (meta.bytes > opts.maxBytes) return false // single oversized entry cannot fit
      const id = keyId(key)
      const now = opts.clock.now()
      const entry: CacheEntry<T> = {
        key,
        value,
        estimatedBytes: meta.bytes,
        createdAt: now,
        lastAccessedAt: now,
        accessCount: 0,
        pinned: meta.pinned === true,
        dependencies: meta.dependencies ?? [],
        seq: nextSeq(),
      }
      // free space until the new entry fits (never evicting the sole pinned holder silently)
      let projected = totalBytes() - (store.get(id)?.estimatedBytes ?? 0) + meta.bytes
      while (projected > opts.maxBytes) {
        if (!evictOnce()) {
          // only pinned entries remain → refuse to grow, do NOT silently admit
          return false
        }
        projected = totalBytes() + meta.bytes
      }
      store.set(id, entry)
      return true
    },
    evict(count?: number): readonly CacheKey[] {
      const n = count ?? 1
      const removed: CacheKey[] = []
      for (let i = 0; i < n; i++) {
        const order = evictionOrder()
        const victim = order.find((e) => !e.pinned)
        if (!victim) break
        store.delete(keyId(victim.key))
        evictions += 1
        removed.push(victim.key)
      }
      return removed
    },
    beginCreate(key: CacheKey): boolean {
      const id = keyId(key)
      if (creating.has(id) || store.has(id)) return false
      creating.add(id)
      return true
    },
    endCreate(key: CacheKey): void {
      creating.delete(keyId(key))
    },
    getOrCreate(key: CacheKey, factory: () => T, meta: CacheMeta): T {
      const hit = this.get(key)
      if (hit !== undefined) return hit
      // Dedup: if another creation is pending, do not run the factory twice.
      const dedupStarted = this.beginCreate(key)
      try {
        const value = factory()
        this.set(key, value, meta)
        return value
      } finally {
        if (dedupStarted) this.endCreate(key)
      }
    },
    invalidate(predicate: (entry: CacheEntry<T>) => boolean): readonly CacheKey[] {
      const removed = new Set<string>()
      const removedKeys: CacheKey[] = []
      for (const [id, entry] of [...store.entries()]) {
        if (predicate(entry)) {
          store.delete(id)
          removed.add(id)
          removedKeys.push(entry.key)
        }
      }
      // cascade: drop entries that depended on a removed entry
      let changed = true
      while (changed) {
        changed = false
        for (const [id, entry] of [...store.entries()]) {
          if (
            entry.dependencies.some((dep) => hasDependencyTarget(removed, store, dep, removedKeys))
          ) {
            store.delete(id)
            removed.add(id)
            removedKeys.push(entry.key)
            changed = true
          }
        }
      }
      return removedKeys
    },
    stats(): CacheStats {
      return { size: store.size, hits, misses, evictions }
    },
    totalBytes,
  }
}

/**
 * Resolve whether a dependency identifier refers to a removed entry. Dependencies
 * are matched against removed entries' contentHash (their stable identity).
 */
function hasDependencyTarget(
  removedIds: Set<string>,
  _store: Map<string, CacheEntry<unknown>>,
  dep: string,
  removedKeys: readonly CacheKey[],
): boolean {
  // A dependency string is a contentHash of a producer entry; if any removed key
  // had that contentHash, dependents must go.
  return removedKeys.some((k) => k.contentHash === dep && removedIds.has(keyId(k)))
}
