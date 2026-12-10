/**
 * M6-07 — Preset Repository (`writing-block (51).md` §5, GAQ-07-07).
 *
 * Two implementations behind one contract:
 *  - `InMemoryPresetRepository` — the built-in / application / user / workspace boundary the
 *    spec asks for (§5.2), with the §5.5 status vocabulary and the §5.6 deletion rules;
 *  - `RemotePresetRepository` — a *bounded*, clock-driven adapter over an injected `fetchLike`.
 *
 * Why `fetchLike` is re-declared here instead of using the DOM `fetch` type: this module must
 * stay free of host globals (§12.7 delivery honesty) — the transport is a parameter, so node
 * tests can hand in a counter and a `RemotePresetRepository` can later be pointed at whatever
 * a bundler provides.
 *
 * Two hard rules this file exists to enforce:
 *  1. **Nothing here writes the global `presetRegistry`.** Records stay inside the repository;
 *     adoption is an explicit caller action (`package.ts` → `adoptInto`). Importing this module
 *     registers nothing, which is what keeps the 60-preset baseline anchor intact.
 *  2. **The cache cannot grow without bound.** Entries carry an estimated byte cost and the
 *     underlying `createBoundedCache` evicts by LRU; `stats().evictions` makes that observable.
 *
 * Real Marketplace distribution (a server to talk to) is **not** verified by this slice — see
 * `blockedReason` in the M6 conformance registry. What is verified is the contract, the bounded
 * cache, the deduplication and the failure classification.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { PresetSchema } from '../preset/types'
import type { PresetRegistry } from '../preset/types'
import type { BoundedCache, CacheKey } from '../performance/cache'
import { cacheKeyOf, contentHashOf, createBoundedCache } from '../performance/cache'
import type { PerfClock } from '../performance/perf-clock'
import { validatePreset } from '../preset/validation'
import { clonePresetData } from '../preset/migration'

/* ── Vocabulary (§5.2, §5.4, §5.5) ────────────────────────────────────────── */

/** Repository kinds — `writing-block (51).md` §5.2. */
export type PresetSourceKind = 'builtin' | 'application' | 'user' | 'workspace' | 'remote'

/** Status vocabulary — §5.5 verbatim, five members. */
export type PresetRecordStatus = 'draft' | 'published' | 'archived' | 'disabled' | 'invalid'

/** Provenance of a record — §14.2. */
export interface PresetSourceInfo {
  readonly sourceType: PresetSourceKind
  readonly sourceId?: string
  readonly importedAt?: number
  readonly originalPackageHash?: string
  readonly publisher?: string
}

/** A stored preset — §5.4, with the definition carried as `PresetSchema`. */
export interface PresetRecord {
  readonly presetId: string
  readonly version: string
  readonly preset: PresetSchema
  readonly source: PresetSourceInfo
  readonly status: PresetRecordStatus
  readonly createdAt: number
  readonly updatedAt: number
  readonly contentHash: string
  readonly repositoryRevision: number
}

/** Search input — a deliberate subset of §6.4 (`categories` needs a catalog, M7). */
export interface PresetQuery {
  readonly keyword?: string
  readonly tags?: readonly string[]
  readonly authors?: readonly string[]
  readonly versions?: readonly string[]
  readonly status?: readonly PresetRecordStatus[]
  readonly sortBy?: 'name' | 'updatedAt' | 'createdAt' | 'relevance'
  readonly page?: number
  readonly pageSize?: number
}

export interface PresetQueryResult {
  readonly records: readonly PresetRecord[]
  readonly total: number
  readonly page: number
  readonly pageSize: number
  /** Whether `pageSize` cut anything off — a silent truncation would read as "no more data". */
  readonly truncated: boolean
  /** A remote repository has no index to list from; reported rather than passed off as "empty". */
  readonly unsupported?: boolean
}

/** Read-only view of a repository at a moment — §5.3 `createSnapshot`. */
export interface PresetRepositorySnapshot {
  readonly repositoryId: string
  readonly kind: PresetSourceKind
  readonly revision: number
  readonly takenAt: number
  readonly records: readonly PresetRecord[]
}

export interface RepositoryStats {
  readonly records: number
  readonly puts: number
  readonly gets: number
  readonly lists: number
  readonly refused: number
  readonly revisions: number
  readonly evictions: number
}

/** Machine-readable refusals. Callers switch on `code`, never on the message. */
export type PresetRepositoryErrorCode =
  | 'INVALID_PRESET'
  | 'NOT_FOUND'
  | 'CAPACITY_EXCEEDED'
  | 'BUILTIN_IMMUTABLE'
  | 'READ_ONLY'
  | 'ARCHIVE_REQUIRED'
  | 'PAYLOAD_TOO_LARGE'
  | 'NETWORK_FAILED'
  | 'HTTP_STATUS'
  | 'INVALID_PAYLOAD'
  | 'DUPLICATE_REVISION'

export class PresetRepositoryError extends Error {
  readonly code: PresetRepositoryErrorCode
  readonly details: Readonly<Record<string, string | number>>

  constructor(
    code: PresetRepositoryErrorCode,
    message: string,
    details: Record<string, string | number> = {},
  ) {
    super(message)
    this.name = 'PresetRepositoryError'
    this.code = code
    this.details = Object.freeze({ ...details })
  }
}

/** Read a repository error's code out of an unknown thrown value. */
export function presetRepositoryErrorCode(error: unknown): PresetRepositoryErrorCode | null {
  return error instanceof PresetRepositoryError ? error.code : null
}

/* ── Contract ─────────────────────────────────────────────────────────────── */

/**
 * The four operations the slice needs (`put` covers §5.3's create/update pair), plus the two
 * lifecycle moves and the snapshot. Everything is async to match §5.3 — the in-memory flavour
 * simply resolves immediately, so a host can swap implementations without touching call sites.
 */
export interface PresetRepository {
  readonly kind: PresetSourceKind
  put(
    preset: PresetSchema,
    options?: { status?: PresetRecordStatus; source?: PresetSourceInfo },
  ): Promise<PresetRecord>
  get(presetId: string, version?: string): Promise<PresetRecord | undefined>
  list(query?: PresetQuery): Promise<PresetQueryResult>
  remove(presetId: string, options?: { force?: boolean }): Promise<boolean>
  archive(presetId: string): Promise<PresetRecordStatus | undefined>
  restore(presetId: string): Promise<PresetRecordStatus | undefined>
  createSnapshot(): Promise<PresetRepositorySnapshot>
  stats(): RepositoryStats
}

/** Shared guard: refuse junk before it can reach any store. */
function requireValidPreset(preset: PresetSchema): void {
  const validation = validatePreset(preset)
  if (!validation.valid) {
    throw new PresetRepositoryError(
      'INVALID_PRESET',
      `Preset "${preset?.id}" is not acceptable to a repository: ${validation.errors
        .map((issue) => issue.message)
        .join(', ')}`,
      { presetId: String(preset?.id) },
    )
  }
}

/** Content hash over the JSON form — same content, same hash (FNV-1a, deterministic). */
export function presetContentHash(preset: PresetSchema): string {
  return contentHashOf([JSON.stringify(canonicalPreset(preset))])
}

/** Key-sorted projection so field order in the source object cannot change the hash. */
function canonicalPreset(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalPreset)
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(source).sort()) out[key] = canonicalPreset(source[key])
    return out
  }
  return value
}

function compositeKey(presetId: string, version: string): string {
  return `${presetId}@${version}`
}

/* ── In-memory flavour ────────────────────────────────────────────────────── */

export interface InMemoryRepositoryOptions {
  readonly clock: PerfClock
  readonly repositoryId?: string
  readonly kind?: PresetSourceKind
  /** Hard ceiling on stored records; a `put` past it is refused rather than silently evicted. */
  readonly maxRecords?: number
  readonly initial?: readonly PresetSchema[]
}

/**
 * A deterministic, clock-stamped repository. Records are copied on the way in *and* on the way
 * out, so a caller cannot mutate repository state through a returned object.
 */
/** The memory flavour adds one inspection helper; `stats()` keeps the full `RepositoryStats`. */
export interface InMemoryPresetRepository extends PresetRepository {
  versions(presetId: string): readonly string[]
}

export function createInMemoryPresetRepository(
  options: InMemoryRepositoryOptions,
): InMemoryPresetRepository {
  const clock = options.clock
  const repositoryId = options.repositoryId ?? 'memory'
  const kind = options.kind ?? 'application'
  const maxRecords = options.maxRecords ?? Number.POSITIVE_INFINITY
  const store = new Map<string, PresetRecord>()
  let revision = 0
  let puts = 0
  let gets = 0
  let lists = 0
  let refused = 0

  function versionsOf(presetId: string): string[] {
    return (
      [...store.values()]
        .filter((record) => record.presetId === presetId)
        .map((record) => record.version)
        // Numeric version order: a lexicographic sort puts `2.10.0` before `2.9.0`.
        .sort(compareVersionText)
    )
  }

  function refuse<T>(
    code: PresetRepositoryErrorCode,
    message: string,
    details?: Record<string, string | number>,
  ): Promise<T> {
    refused += 1
    return Promise.reject(new PresetRepositoryError(code, message, details))
  }

  const repository: InMemoryPresetRepository = {
    kind,
    async put(preset, putOptions = {}) {
      try {
        requireValidPreset(preset)
      } catch (error) {
        refused += 1
        throw error
      }
      const key = compositeKey(preset.id, preset.version)
      const existing = store.get(key)
      if (existing && kind === 'builtin') {
        // §5.7: a published revision is immutable; built-ins are never overwritten.
        return refuse<PresetRecord>(
          'BUILTIN_IMMUTABLE',
          `Built-in preset "${key}" cannot be overwritten — publish a new version`,
          { presetId: preset.id, version: preset.version },
        )
      }
      if (!existing && store.size >= maxRecords) {
        return refuse<PresetRecord>(
          'CAPACITY_EXCEEDED',
          `Repository "${repositoryId}" holds ${store.size} records and refuses growth`,
          { maxRecords: Number.isFinite(maxRecords) ? maxRecords : -1 },
        )
      }
      const at = clock.now()
      revision += 1
      const record: PresetRecord = {
        presetId: preset.id,
        version: preset.version,
        // §5.7: a fresh `put` over an existing key is a revision, not a silent in-place edit.
        preset: clonePresetData(preset),
        source: putOptions.source ?? { sourceType: kind, sourceId: repositoryId },
        status: putOptions.status ?? (existing ? existing.status : 'published'),
        createdAt: existing?.createdAt ?? at,
        updatedAt: at,
        contentHash: presetContentHash(preset),
        repositoryRevision: revision,
      }
      store.set(key, record)
      puts += 1
      return copyRecord(record)
    },
    async get(presetId, version) {
      gets += 1
      if (version !== undefined) {
        const record = store.get(compositeKey(presetId, version))
        return record ? copyRecord(record) : undefined
      }
      const all = [...store.values()].filter((record) => record.presetId === presetId)
      if (all.length === 0) return undefined
      // Highest version wins; ties resolve by repository revision so the choice is deterministic.
      const best = all.reduce((a, b) =>
        compareVersionText(a.version, b.version) !== 0
          ? compareVersionText(a.version, b.version) > 0
            ? a
            : b
          : a.repositoryRevision >= b.repositoryRevision
            ? a
            : b,
      )
      return copyRecord(best)
    },
    async list(query = {}) {
      lists += 1
      const statuses = query.status
      const tags = query.tags
      const authors = query.authors
      const versions = query.versions
      const keyword = query.keyword?.toLowerCase()
      const filtered = [...store.values()].filter((record) => {
        if (statuses && !statuses.includes(record.status)) return false
        if (versions && !versions.includes(record.version)) return false
        if (authors && record.source.publisher && !authors.includes(record.source.publisher))
          return false
        if (tags) {
          const recordTags = record.preset.metadata?.tags ?? []
          if (!tags.every((tag) => recordTags.includes(tag))) return false
        }
        if (keyword) {
          const haystack = `${record.presetId} ${record.preset.metadata?.name ?? ''} ${
            record.preset.metadata?.description ?? ''
          }`.toLowerCase()
          if (!haystack.includes(keyword)) return false
        }
        return true
      })
      const sorted = sortRecords(filtered, query.sortBy)
      const page = Math.max(1, query.page ?? 1)
      const pageSize = Math.max(1, query.pageSize ?? (sorted.length || 1))
      const start = (page - 1) * pageSize
      const slice = sorted.slice(start, start + pageSize)
      return {
        records: slice.map(copyRecord),
        total: sorted.length,
        page,
        pageSize,
        truncated: start + slice.length < sorted.length,
      }
    },
    async remove(presetId, removeOptions = {}) {
      const keys = [...store.keys()].filter((key) => key.split('@')[0] === presetId)
      if (keys.length === 0) return false
      if (kind === 'builtin') {
        // §5.6: built-ins are never physically deleted.
        refused += 1
        throw new PresetRepositoryError(
          'BUILTIN_IMMUTABLE',
          `Built-in preset "${presetId}" must not be deleted (§5.6)`,
          { presetId },
        )
      }
      if (kind === 'user' && !removeOptions.force) {
        const live = keys.filter((key) => (store.get(key) as PresetRecord).status !== 'archived')
        if (live.length > 0) {
          // §5.6: a user preset archives first; physical deletion is an explicit second step.
          return refuse<boolean>(
            'ARCHIVE_REQUIRED',
            `User preset "${presetId}" must be archived before it can be deleted (§5.6)`,
            { presetId, records: live.length },
          )
        }
      }
      for (const key of keys) store.delete(key)
      revision += 1
      return true
    },
    async archive(presetId) {
      const targets = [...store.values()].filter((record) => record.presetId === presetId)
      if (targets.length === 0) return undefined
      revision += 1
      for (const record of targets) {
        store.set(compositeKey(record.presetId, record.version), {
          ...record,
          status: 'archived',
          updatedAt: clock.now(),
          repositoryRevision: revision,
        })
      }
      return 'archived'
    },
    async restore(presetId) {
      const targets = [...store.values()].filter(
        (record) => record.presetId === presetId && record.status === 'archived',
      )
      if (targets.length === 0) return undefined
      revision += 1
      for (const record of targets) {
        store.set(compositeKey(record.presetId, record.version), {
          ...record,
          status: 'published',
          updatedAt: clock.now(),
          repositoryRevision: revision,
        })
      }
      return 'published'
    },
    async createSnapshot() {
      return {
        repositoryId,
        kind,
        revision,
        takenAt: clock.now(),
        records: [...store.values()].sort(byKey).map(copyRecord),
      }
    },
    stats() {
      return {
        records: store.size,
        puts,
        gets,
        lists,
        refused,
        revisions: revision,
        // A memory repository refuses instead of evicting, so this is honestly always 0.
        evictions: 0,
      }
    },
    versions: versionsOf,
  }

  // Seeding runs the same validation as a live `put`, but synchronously: a bad fixture must
  // fail at construction instead of surfacing as an unhandled rejection later.
  for (const preset of options.initial ?? []) {
    requireValidPreset(preset)
    revision += 1
    const at = clock.now()
    store.set(compositeKey(preset.id, preset.version), {
      presetId: preset.id,
      version: preset.version,
      preset: clonePresetData(preset),
      source: { sourceType: kind, sourceId: repositoryId },
      status: 'published',
      createdAt: at,
      updatedAt: at,
      contentHash: presetContentHash(preset),
      repositoryRevision: revision,
    })
    puts += 1
  }

  return repository
}

function byKey(a: PresetRecord, b: PresetRecord): number {
  return a.presetId === b.presetId
    ? compareVersionText(a.version, b.version)
    : a.presetId < b.presetId
      ? -1
      : 1
}

function sortRecords(records: PresetRecord[], sortBy: PresetQuery['sortBy']): PresetRecord[] {
  const copy = [...records]
  if (sortBy === 'updatedAt') return copy.sort((a, b) => b.updatedAt - a.updatedAt || byKey(a, b))
  if (sortBy === 'createdAt') return copy.sort((a, b) => b.createdAt - a.createdAt || byKey(a, b))
  if (sortBy === 'name') {
    return copy.sort((a, b) => {
      const left = a.preset.metadata?.name ?? a.presetId
      const right = b.preset.metadata?.name ?? b.presetId
      return left === right ? byKey(a, b) : left < right ? -1 : 1
    })
  }
  // `relevance` and the default both fall back to revision recency, which is deterministic.
  return copy.sort((a, b) => b.repositoryRevision - a.repositoryRevision || byKey(a, b))
}

/** `x.y.z` comparison on the numeric triples; unparsable versions sort last. */
function compareVersionText(left: string, right: string): number {
  const a = /^(\d+)\.(\d+)\.(\d+)$/.exec(left)
  const b = /^(\d+)\.(\d+)\.(\d+)$/.exec(right)
  if (!a || !b) return left === right ? 0 : left < right ? -1 : 1
  for (let index = 1; index <= 3; index += 1) {
    const delta = Number(a[index]) - Number(b[index])
    if (delta !== 0) return delta
  }
  return 0
}

function copyRecord(record: PresetRecord): PresetRecord {
  return { ...record, preset: clonePresetData(record.preset), source: { ...record.source } }
}

/* ── Remote flavour ───────────────────────────────────────────────────────── */

/** The minimum a transport has to offer — deliberately not the DOM `fetch` type. */
export interface RemoteResponseLike {
  readonly ok: boolean
  readonly status: number
  readonly statusText?: string
  json(): Promise<unknown>
}

export type FetchLike = (url: string) => Promise<RemoteResponseLike>

export interface RemoteRepositoryOptions {
  readonly clock: PerfClock
  readonly fetch: FetchLike
  /** Entry lifetime, read against the injected clock. */
  readonly ttlMs?: number
  readonly maxBytes?: number
  readonly repositoryId?: string
  /** Maps a preset id (+ optional version) onto a URL. A host supplies its own scheme. */
  readonly urlFor?: (presetId: string, version?: string) => string
}

export interface RemoteRepositoryStats extends RepositoryStats {
  readonly fetches: number
  readonly dedupHits: number
  readonly cacheHits: number
  readonly cacheMisses: number
  readonly evictions: number
  readonly inflightPeak: number
  readonly bytes: number
}

/**
 * A repository over an injected transport. Three properties matter for M6-07:
 *  - the cache is **byte-bounded** (`createBoundedCache`, LRU) rather than an unbounded `Map`;
 *  - concurrent requests for the same URL share one in-flight promise (`fetches` stays 1);
 *  - TTL is judged against the injected clock, so expiry is testable without waiting.
 */
/** The remote flavour reports its cache and transport counters, and is read-only. */
export interface RemotePresetRepository extends PresetRepository {
  stats(): RemoteRepositoryStats
  cacheKeyFor(url: string): CacheKey
}

export function createRemotePresetRepository(
  options: RemoteRepositoryOptions,
): RemotePresetRepository {
  const clock = options.clock
  const ttlMs = options.ttlMs ?? 3_600_000
  const cache: BoundedCache<PresetRecord> = createBoundedCache<PresetRecord>({
    policy: 'lru',
    maxBytes: options.maxBytes ?? 262_144,
    clock,
  })
  const inflight = new Map<string, Promise<PresetRecord>>()
  /** Which URLs are resident — the bounded cache itself is not iterable. */
  const trackedUrls = new Set<string>()
  const urlFor =
    options.urlFor ??
    ((presetId: string, version?: string) => `${presetId}.json${version ? `?v=${version}` : ''}`)
  let fetches = 0
  let dedupHits = 0
  let inflightPeak = 0
  let revision = 0
  let gets = 0
  let lists = 0
  let refused = 0

  function keyFor(url: string): CacheKey {
    // `ResourceType` is a closed union in performance/cache.ts (untouchable in this slice), so a
    // downloaded preset document is filed under the most literal member: raw bytes. The
    // namespace `preset` is what actually carries the semantics.
    return cacheKeyOf({ namespace: 'preset', resourceType: 'buffer', parts: [url], version: '1' })
  }

  async function fetchRecord(url: string): Promise<PresetRecord> {
    let response: RemoteResponseLike
    fetches += 1
    try {
      response = await options.fetch(url)
    } catch (cause) {
      refused += 1
      throw new PresetRepositoryError('NETWORK_FAILED', `Fetch for "${url}" rejected`, {
        url,
        cause: String(cause),
      })
    }
    if (!response.ok) {
      refused += 1
      throw new PresetRepositoryError(
        'HTTP_STATUS',
        `Fetch for "${url}" failed with ${response.status}`,
        {
          url,
          status: response.status,
          statusText: response.statusText ?? '',
        },
      )
    }
    const payload = (await response.json()) as PresetSchema
    try {
      requireValidPreset(payload)
    } catch (error) {
      refused += 1
      throw error
    }
    const at = clock.now()
    revision += 1
    const serialized = JSON.stringify(canonicalPreset(payload))
    const record: PresetRecord = {
      presetId: payload.id,
      version: payload.version,
      preset: clonePresetData(payload),
      source: { sourceType: 'remote', sourceId: url, importedAt: at },
      status: 'published',
      createdAt: at,
      updatedAt: at,
      contentHash: contentHashOf([serialized]),
      repositoryRevision: revision,
    }
    cache.set(keyFor(url), record, { bytes: Math.max(1, serialized.length) })
    trackedUrls.add(url)
    return copyRecord(record)
  }

  const repository: RemotePresetRepository = {
    kind: 'remote' as PresetSourceKind,
    async put(preset?: PresetSchema): Promise<PresetRecord> {
      refused += 1
      return Promise.reject(
        new PresetRepositoryError(
          'READ_ONLY',
          'A remote repository is read-only in M6-07; publishing needs a Marketplace server (not verified)',
          { presetId: preset?.id ?? 'unknown' },
        ),
      )
    },
    async get(presetId: string, version?: string): Promise<PresetRecord | undefined> {
      gets += 1
      const url = urlFor(presetId, version)
      const key = keyFor(url)
      const resident = cache.get(key)
      if (resident !== undefined) {
        if (resident.updatedAt + ttlMs > clock.now()) return copyRecord(resident)
        // Expired: drop the claim and refetch. `invalidate` keeps the byte accounting honest.
        cache.invalidate((entry) => entry.key.contentHash === key.contentHash)
        trackedUrls.delete(url)
      }
      const pending = inflight.get(url)
      if (pending !== undefined) {
        dedupHits += 1
        return copyRecord(await pending)
      }
      // `beginCreate` is the cache's own dedup flag; the promise map is what lets awaiters join.
      const started = cache.beginCreate(key)
      const task = fetchRecord(url).finally(() => {
        inflight.delete(url)
        if (started) cache.endCreate(key)
      })
      inflight.set(url, task)
      inflightPeak = Math.max(inflightPeak, inflight.size)
      return await task
    },
    async list(query: PresetQuery = {}) {
      lists += 1
      const pageSize = Math.max(1, query.pageSize ?? 20)
      const page = Math.max(1, query.page ?? 1)
      // A remote repository cannot enumerate without a server index — reported, never faked.
      refused += 1
      return { records: [], total: 0, page, pageSize, truncated: false, unsupported: true }
    },
    async remove(presetId: string): Promise<boolean> {
      refused += 1
      throw new PresetRepositoryError(
        'READ_ONLY',
        'A remote repository exposes no delete path in M6-07',
        {
          presetId,
        },
      )
    },
    async archive() {
      return undefined
    },
    async restore() {
      return undefined
    },
    async createSnapshot() {
      const records: PresetRecord[] = []
      for (const url of trackedUrls) {
        const entry = cache.get(keyFor(url))
        if (entry !== undefined) records.push(entry)
      }
      records.sort(byKey)
      return {
        repositoryId: options.repositoryId ?? 'remote',
        kind: 'remote',
        revision,
        takenAt: clock.now(),
        records,
      }
    },
    stats(): RemoteRepositoryStats {
      const cacheStats = cache.stats()
      return {
        records: cacheStats.size,
        puts: fetches,
        gets,
        lists,
        refused,
        revisions: revision,
        evictions: cacheStats.evictions,
        fetches,
        dedupHits,
        cacheHits: cacheStats.hits,
        cacheMisses: cacheStats.misses,
        inflightPeak,
        bytes: cache.totalBytes(),
      }
    },
    cacheKeyFor: keyFor,
  }

  return repository
}

/** Adopting a repository record into a live registry is always the caller's explicit choice. */
export function adoptRecord(registry: PresetRegistry, record: PresetRecord): void {
  registry.register(clonePresetData(record.preset))
}
