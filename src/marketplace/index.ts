/**
 * Preset Marketplace — protocol and API for sharing presets.
 *
 * Defines the contract for:
 * - Preset discovery (search/list)
 * - Preset download (load remote preset)
 * - Preset publishing (submit preset)
 * - Preset caching (local cache management)
 */

import type { PresetSchema } from '../preset/types'
import { validatePreset } from '../preset/validation'
import { clonePresetData } from '../preset/migration'
import type { PerfClock } from '../performance/perf-clock'
import type { BoundedCache, CacheKey } from '../performance/cache'
import { cacheKeyOf, createBoundedCache } from '../performance/cache'
import type { FetchLike } from './repository'

/** Wall-clock fallback, used only when no clock is injected (behaviour unchanged for callers). */
const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

/** Marketplace preset metadata */
export interface MarketplacePresetMeta {
  id: string
  name: string
  version: string
  author: string
  description: string
  tags: string[]
  thumbnail?: string
  downloads: number
  rating: number
  createdAt: string
  updatedAt: string
}

/** Marketplace search query */
export interface MarketplaceSearchQuery {
  query?: string
  tags?: string[]
  author?: string
  sortBy?: 'popular' | 'recent' | 'rating' | 'name'
  limit?: number
  offset?: number
}

/** Marketplace search result */
export interface MarketplaceSearchResult {
  presets: MarketplacePresetMeta[]
  total: number
  offset: number
  limit: number
}

/** Preset cache entry */
export interface PresetCacheEntry {
  preset: PresetSchema
  meta: MarketplacePresetMeta
  cachedAt: number
  expiresAt: number
}

/** Constructor additions for M6-07; every one is optional, so old call sites are unchanged. */
export interface PresetLoaderOptions {
  /** TTL and cache-entry timestamps are read from this clock (default: wall clock). */
  clock?: PerfClock
  /** Byte ceiling of the cache; the pre-M6 `Map` had none. */
  maxBytes?: number
  /** Transport override. Defaults to the host's `fetch`; tests inject a counter. */
  fetchImpl?: FetchLike
}

/** Preset Loader statistics — counters only, never a stopwatch reading. */
export interface PresetLoaderStats {
  size: number
  bytes: number
  fetches: number
  dedupHits: number
  cacheHits: number
  cacheMisses: number
  evictions: number
}

/**
 * Preset Loader — loads and caches remote presets.
 *
 * @experimental M6-07 turned the cache byte-bounded and made the clock/transport injectable. The
 * class name, the method names and the default 1-hour TTL are unchanged, but residency is now
 * decided by a cost-aware LRU budget rather than by "nothing is ever dropped".
 */
export class PresetLoader {
  private cache: BoundedCache<PresetCacheEntry>
  private cacheTTL: number
  private clock: PerfClock
  private transport: FetchLike
  private inFlight = new Map<string, Promise<PresetSchema>>()
  private fetches = 0
  private dedupHits = 0

  constructor(cacheTTL = 3600000, options: PresetLoaderOptions = {}) {
    // 1 hour default
    this.cacheTTL = cacheTTL
    this.clock = options.clock ?? SYSTEM_CLOCK
    this.transport =
      options.fetchImpl ??
      (async (url: string) => {
        const response = await fetch(url)
        return {
          ok: response.ok,
          status: response.status,
          statusText: response.statusText,
          json: () => response.json(),
        }
      })
    this.cache = createBoundedCache<PresetCacheEntry>({
      policy: 'lru',
      maxBytes: options.maxBytes ?? 262_144,
      clock: this.clock,
    })
  }

  /**
   * Cache key per GAQ-06-05 §8.2: namespace + resource type + content hash + version, never a
   * bare random id. `ResourceType` is a closed union, so a downloaded preset document is filed
   * under `buffer` (raw bytes) and the `preset` namespace carries the meaning.
   */
  private keyOf(url: string): CacheKey {
    return cacheKeyOf({ namespace: 'preset', resourceType: 'buffer', parts: [url], version: '1' })
  }

  /** A resident, unexpired entry — the single place freshness is judged. */
  private fresh(url: string): PresetSchema | undefined {
    const cached = this.cache.get(this.keyOf(url))
    if (cached !== undefined && cached.expiresAt > this.clock.now()) {
      // A copy: a caller editing the returned preset must not rewrite cache contents.
      return clonePresetData(cached.preset)
    }
    return undefined
  }

  /** Load a preset from URL */
  async loadFromURL(url: string): Promise<PresetSchema> {
    // Check cache first
    const cached = this.fresh(url)
    if (cached !== undefined) {
      return cached
    }

    // Concurrent calls for one URL share a single transfer (`beginCreate` is the cache's flag).
    const pending = this.inFlight.get(url)
    if (pending !== undefined) {
      this.dedupHits += 1
      return pending
    }
    const key = this.keyOf(url)
    this.cache.beginCreate(key)
    const task = this.download(url, key).finally(() => {
      this.inFlight.delete(url)
      this.cache.endCreate(key)
    })
    this.inFlight.set(url, task)
    return task
  }

  private async download(url: string, key: CacheKey): Promise<PresetSchema> {
    this.fetches += 1
    const response = await this.transport(url)
    if (!response.ok) {
      throw new Error(`Failed to load preset: ${response.status} ${response.statusText}`)
    }

    const preset = (await response.json()) as PresetSchema
    const validation = validatePreset(preset)
    if (!validation.valid) {
      throw new Error(`Invalid preset: ${validation.errors.map((e) => e.message).join(', ')}`)
    }

    // Cache it
    const now = this.clock.now()
    const entry: PresetCacheEntry = {
      // The cache owns its own copy, so the transport's object stays the caller's to discard.
      preset: clonePresetData(preset),
      meta: {
        id: preset.id,
        name: preset.metadata?.name ?? preset.id,
        version: preset.version,
        author: preset.metadata?.author ?? 'unknown',
        description: preset.metadata?.description ?? '',
        tags: [],
        downloads: 0,
        rating: 0,
        createdAt: now.toString(),
        updatedAt: now.toString(),
      },
      cachedAt: now,
      expiresAt: now + this.cacheTTL,
    }
    this.cache.set(key, entry, { bytes: estimateBytes(preset) })
    return clonePresetData(preset)
  }

  /** Load a preset from local JSON string */
  loadFromJSON(json: string): PresetSchema {
    const preset = JSON.parse(json) as PresetSchema
    const validation = validatePreset(preset)
    if (!validation.valid) {
      throw new Error(`Invalid preset: ${validation.errors.map((e) => e.message).join(', ')}`)
    }
    return preset
  }

  /** Check if a URL is cached */
  isCached(url: string): boolean {
    return this.fresh(url) !== undefined
  }

  /** Clear the cache */
  clearCache(): void {
    this.cache.invalidate(() => true)
  }

  /** Remove expired entries */
  pruneCache(): void {
    const now = this.clock.now()
    this.cache.invalidate((entry) => entry.value.expiresAt <= now)
  }

  /** What the bounded cache actually did — the only honest way to claim an improvement. */
  stats(): PresetLoaderStats {
    const cache = this.cache.stats()
    return {
      size: cache.size,
      bytes: this.cache.totalBytes(),
      fetches: this.fetches,
      dedupHits: this.dedupHits,
      cacheHits: cache.hits,
      cacheMisses: cache.misses,
      evictions: cache.evictions,
    }
  }

  /** Get cache size */
  get cacheSize(): number {
    return this.cache.stats().size
  }
}

/** Cost model for the byte budget: the serialized document, which is what a host really stores. */
function estimateBytes(preset: PresetSchema): number {
  return Math.max(1, JSON.stringify(preset).length)
}

/**
 * Create a preset loader.
 *
 * @experimental See {@link PresetLoader} — cache residency is now budget-bounded and the clock is
 * injectable; the signature keeps its original single-argument form.
 */
export function createPresetLoader(cacheTTL?: number, options?: PresetLoaderOptions): PresetLoader {
  return new PresetLoader(cacheTTL, options)
}

/** Marketplace API interface */
export interface MarketplaceAPI {
  search(query: MarketplaceSearchQuery): Promise<MarketplaceSearchResult>
  getPreset(id: string): Promise<PresetSchema>
  getMeta(id: string): Promise<MarketplacePresetMeta>
  publish(preset: PresetSchema): Promise<string>
  download(id: string): Promise<PresetSchema>
}

/**
 * Create a mock marketplace API (for testing).
 *
 * @experimental M6-07 keeps this as a stub for contract tests only. There is no Marketplace
 * server in this repository, so real distribution remains unverified (`not-verified` in the M6
 * conformance registry) — this function is not a stand-in for one.
 */
export function createMockMarketplaceAPI(): MarketplaceAPI {
  return {
    async search(query) {
      return { presets: [], total: 0, offset: query.offset ?? 0, limit: query.limit ?? 20 }
    },
    async getPreset(id) {
      throw new Error(`Preset not found: ${id}`)
    },
    async getMeta(id) {
      throw new Error(`Preset not found: ${id}`)
    },
    async publish() {
      return 'mock-preset-id'
    },
    async download(id) {
      throw new Error(`Preset not found: ${id}`)
    },
  }
}
