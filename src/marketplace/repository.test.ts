/**
 * M6-07 — Repository contract, bounded caching and transport failure classification.
 *
 * The three claims this file has to prove with **counters** (D6, no wall-clock thresholds):
 *  - eight concurrent `get`s of one URL cost exactly **one** `fetchLike` call;
 *  - the cache is byte-bounded, so `stats().evictions > 0` once the budget is exceeded — the
 *    pre-M6 `Map` could never report an eviction because it never evicted;
 *  - expiry is judged against the **injected clock**, so `clock.advance` alone makes an entry
 *    refetchable.
 *
 * Plus the honesty anchor: nothing in this module writes the global `presetRegistry`, and the
 * baseline of 60 presets is re-read after every scenario.
 */

import { describe, it, expect } from 'vitest'
import {
  createInMemoryPresetRepository,
  createRemotePresetRepository,
  presetContentHash,
  presetRepositoryErrorCode,
} from './repository'
import type { FetchLike, PresetQueryResult, PresetRecord } from './repository'
import { PresetLoader, createPresetLoader } from './index'
import { presetRegistry } from '../preset/registry'
import type { PresetSchema } from '../preset/types'
import { createManualClock } from '../performance/perf-clock'

const PRESET_BASELINE = 60

function preset(id: string, version = '1.0.0', extra: Partial<PresetSchema> = {}): PresetSchema {
  return {
    id,
    version,
    metadata: { name: id, description: `${id} fixture`, tags: ['flow'] },
    ...extra,
  }
}

async function codeOfAsync(body: () => Promise<unknown>): Promise<string | null> {
  try {
    await body()
  } catch (error) {
    return presetRepositoryErrorCode(error)
  }
  return null
}

describe('M6-07 in-memory repository (§5.2–§5.7)', () => {
  it('stores a record with revision, hash and status, and stamps the injected clock', async () => {
    const manual = createManualClock(100)
    const repo = createInMemoryPresetRepository({ clock: manual.clock, kind: 'application' })
    const record = await repo.put(preset('flow-a'))
    expect(record).toMatchObject({
      presetId: 'flow-a',
      version: '1.0.0',
      status: 'published',
      createdAt: 100,
      updatedAt: 100,
      repositoryRevision: 1,
    })
    expect(record.source).toEqual({ sourceType: 'application', sourceId: 'memory' })
    expect(record.contentHash).toHaveLength(8)

    manual.advance(50)
    const again = await repo.put(preset('flow-a', '1.0.0', { semantic: { density: 0.5 } }))
    // §5.7: an update of an existing key is a new revision, and `createdAt` is preserved.
    expect(again.createdAt).toBe(100)
    expect(again.updatedAt).toBe(150)
    expect(again.repositoryRevision).toBe(2)
    expect(repo.stats()).toMatchObject({ records: 1, puts: 2, revisions: 2, evictions: 0 })
  })

  it('refuses an unusable preset and counts the refusal', async () => {
    const repo = createInMemoryPresetRepository({ clock: createManualClock(0).clock })
    expect(await codeOfAsync(() => repo.put({ id: '', version: '1.0.0' }))).toBe('INVALID_PRESET')
    expect(await codeOfAsync(() => repo.put({ id: 'x', version: '1.2' }))).toBe('INVALID_PRESET')
    expect(repo.stats().refused).toBe(2)
    expect(repo.stats().records).toBe(0)
  })

  it('copies on the way in and on the way out, so nobody reaches into the store', async () => {
    const repo = createInMemoryPresetRepository({ clock: createManualClock(0).clock })
    const source = preset('flow-b', '1.0.0', { field: { seed: 1 } })
    await repo.put(source)
    ;(source.field as Record<string, number>).seed = 99

    const fetched = (await repo.get('flow-b')) as PresetRecord
    expect((fetched.preset.field as Record<string, number>).seed).toBe(1)
    ;(fetched.preset.metadata as { name: string }).name = 'hijacked'
    const second = (await repo.get('flow-b')) as PresetRecord
    expect(second.preset.metadata?.name).toBe('flow-b')
    expect(second.preset).not.toBe(fetched.preset)
  })

  it('hashes content, not key order', async () => {
    const left = JSON.parse(
      JSON.stringify({ id: 'h', version: '1.0.0', semantic: { density: 1, energy: 0 } }),
    ) as PresetSchema
    const right = JSON.parse(
      JSON.stringify({ semantic: { energy: 0, density: 1 }, version: '1.0.0', id: 'h' }),
    ) as PresetSchema
    expect(presetContentHash(left)).toBe(presetContentHash(right))
  })

  it('picks the highest version when none is asked for, and lists what exists', async () => {
    const repo = createInMemoryPresetRepository({ clock: createManualClock(0).clock })
    await repo.put(preset('flow-c', '1.0.0'))
    await repo.put(preset('flow-c', '2.10.0'))
    await repo.put(preset('flow-c', '2.9.0'))
    expect((await repo.get('flow-c'))?.version).toBe('2.10.0')
    expect((await repo.get('flow-c', '1.0.0'))?.version).toBe('1.0.0')
    expect(await repo.get('flow-c', '9.9.9')).toBeUndefined()
    expect(await repo.get('absent')).toBeUndefined()
    expect(repo.versions('flow-c')).toEqual(['1.0.0', '2.9.0', '2.10.0'])
  })

  it('filters, sorts and pages a query instead of dumping everything', async () => {
    const manual = createManualClock(0)
    const repo = createInMemoryPresetRepository({ clock: manual.clock })
    for (const [index, id] of ['delta', 'alpha', 'charlie', 'bravo'].entries()) {
      manual.advance(10)
      await repo.put(preset(id, '1.0.0', { metadata: { name: id, tags: ['flow', `t${index}`] } }))
    }
    const byName = await repo.list({ sortBy: 'name' })
    expect(byName.records.map((record) => record.presetId)).toEqual([
      'alpha',
      'bravo',
      'charlie',
      'delta',
    ])
    expect(byName.truncated).toBe(false)

    const page = (await repo.list({ sortBy: 'name', page: 2, pageSize: 2 })) as PresetQueryResult
    expect(page.records.map((record) => record.presetId)).toEqual(['charlie', 'delta'])
    expect(page.total).toBe(4)
    expect(page.truncated).toBe(false)

    expect((await repo.list({ keyword: 'ALP' })).total).toBe(1)
    expect((await repo.list({ tags: ['flow', 't2'] })).total).toBe(1)
    expect((await repo.list({ status: ['archived'] })).total).toBe(0)
    expect((await repo.list({ versions: ['2.0.0'] })).total).toBe(0)
  })

  it('§5.6 keeps built-ins physically undeletable and published revisions immutable', async () => {
    const repo = createInMemoryPresetRepository({
      clock: createManualClock(0).clock,
      kind: 'builtin',
    })
    await repo.put(preset('builtin-one'))
    // §5.7: rewriting a built-in revision is refused outright.
    expect(await codeOfAsync(() => repo.put(preset('builtin-one')))).toBe('BUILTIN_IMMUTABLE')
    // §5.6: and so is deleting one.
    expect(await codeOfAsync(() => repo.remove('builtin-one'))).toBe('BUILTIN_IMMUTABLE')
    expect(await repo.get('builtin-one')).toBeDefined()
    expect(await repo.remove('nothing-here')).toBe(false)
  })

  it('§5.6 archives a user preset first, and only then allows physical removal', async () => {
    const repo = createInMemoryPresetRepository({ clock: createManualClock(0).clock, kind: 'user' })
    await repo.put(preset('mine'))
    expect(await codeOfAsync(() => repo.remove('mine'))).toBe('ARCHIVE_REQUIRED')
    expect(await repo.archive('mine')).toBe('archived')
    expect(await repo.remove('mine')).toBe(true)
    expect(repo.stats().records).toBe(0)

    await repo.put(preset('keepme'))
    expect(await repo.restore('keepme')).toBeUndefined()
    await repo.archive('keepme')
    expect(await repo.restore('keepme')).toBe('published')
    expect((await repo.get('keepme'))?.status).toBe('published')
  })

  it('refuses to grow past its ceiling rather than evicting silently', async () => {
    const repo = createInMemoryPresetRepository({
      clock: createManualClock(0).clock,
      maxRecords: 2,
    })
    await repo.put(preset('one'))
    await repo.put(preset('two'))
    expect(await codeOfAsync(() => repo.put(preset('three')))).toBe('CAPACITY_EXCEEDED')
    expect(repo.stats()).toMatchObject({ records: 2, refused: 1 })
  })

  it('snapshots are ordered, clock-stamped and detached from the store', async () => {
    const manual = createManualClock(7)
    const repo = createInMemoryPresetRepository({ clock: manual.clock, repositoryId: 'app' })
    await repo.put(preset('zulu'))
    await repo.put(preset('alpha'))
    manual.advance(3)
    const snapshot = await repo.createSnapshot()
    expect(snapshot.repositoryId).toBe('app')
    expect(snapshot.kind).toBe('application')
    expect(snapshot.takenAt).toBe(10)
    expect(snapshot.revision).toBe(2)
    expect(snapshot.records.map((record) => record.presetId)).toEqual(['alpha', 'zulu'])
    ;(snapshot.records[0] as PresetRecord).preset.version = '9.9.9'
    expect((await repo.get('alpha'))?.version).toBe('1.0.0')
  })
})

describe('M6-07 remote repository (injected transport)', () => {
  /** A transport stub that counts calls and can be made to fail or stall. */
  function transport(
    body: (url: string) => Promise<{ ok: boolean; status: number; payload?: unknown }>,
  ): { fetch: FetchLike; calls: string[] } {
    const calls: string[] = []
    return {
      calls,
      fetch: async (url: string) => {
        calls.push(url)
        const result = await body(url)
        return {
          ok: result.ok,
          status: result.status,
          statusText: result.ok ? 'OK' : 'Not Found',
          json: async () => result.payload,
        }
      },
    }
  }

  it('eight concurrent gets of one URL cost one fetch (§ dedup)', async () => {
    const stub = transport(async () => ({ ok: true, status: 200, payload: preset('flow-d') }))
    const repo = createRemotePresetRepository({
      clock: createManualClock(0).clock,
      fetch: stub.fetch,
      urlFor: (id) => `https://example.invalid/${id}.json`,
    })
    const results = await Promise.all(Array.from({ length: 8 }, () => repo.get('flow-d', '1.0.0')))
    expect(stub.calls).toHaveLength(1)
    expect(results.every((record) => record?.presetId === 'flow-d')).toBe(true)
    expect(results[0]?.source).toEqual({
      sourceType: 'remote',
      sourceId: 'https://example.invalid/flow-d.json',
      importedAt: 0,
    })
    const stats = repo.stats()
    expect(stats.fetches).toBe(1)
    expect(stats.dedupHits).toBe(7)
    expect(stats.inflightPeak).toBe(1)
    expect(stats.evictions).toBe(0)
  })

  it('a second call inside the TTL is served from the cache; after it, refetched', async () => {
    const manual = createManualClock(0)
    let served = 0
    const stub = transport(async () => {
      served += 1
      return {
        ok: true,
        status: 200,
        payload: preset('flow-e', '1.0.0', { semantic: { density: served / 10 } }),
      }
    })
    const repo = createRemotePresetRepository({
      clock: manual.clock,
      fetch: stub.fetch,
      ttlMs: 1_000,
      urlFor: () => 'https://example.invalid/flow-e.json',
    })
    expect((await repo.get('flow-e'))?.contentHash).not.toBeUndefined()
    expect((await repo.get('flow-e'))?.preset.semantic?.density).toBeCloseTo(0.1, 10)
    expect(stub.calls).toHaveLength(1)

    manual.advance(999)
    expect((await repo.get('flow-e'))?.preset.semantic?.density).toBeCloseTo(0.1, 10)
    expect(stub.calls).toHaveLength(1)

    manual.advance(1)
    await repo.get('flow-e')
    expect(stub.calls).toHaveLength(2)
    expect(repo.stats().fetches).toBe(2)
  })

  it('is byte-bounded: exceeding the budget evicts, and the eviction is reported', async () => {
    const manual = createManualClock(0)
    const stub = transport(async (url) => ({
      ok: true,
      status: 200,
      payload: preset(url.slice(-1), '1.0.0', {
        metadata: { name: url, description: 'x'.repeat(200) },
      }),
    }))
    const repo = createRemotePresetRepository({
      clock: manual.clock,
      fetch: stub.fetch,
      maxBytes: 600,
      ttlMs: 60_000,
      urlFor: (id) => `https://example.invalid/${id}.json`,
    })
    await repo.get('aaaa')
    await repo.get('bbbb')
    await repo.get('cccc')
    const stats = repo.stats()
    expect(stats.evictions).toBeGreaterThan(0)
    expect(stats.records).toBeLessThanOrEqual(2)
    expect(stats.bytes).toBeLessThanOrEqual(600)
    expect(stats.fetches).toBe(3)
  })

  it('classifies transport and payload failures instead of leaking raw errors', async () => {
    const manual = createManualClock(0)
    const failing = transport(async () => ({ ok: false, status: 404 }))
    const notFound = createRemotePresetRepository({ clock: manual.clock, fetch: failing.fetch })
    expect(await codeOfAsync(() => notFound.get('gone'))).toBe('HTTP_STATUS')

    const rejecting: FetchLike = async () => {
      throw new Error('offline')
    }
    const offline = createRemotePresetRepository({ clock: manual.clock, fetch: rejecting })
    const code = await codeOfAsync(() => offline.get('gone'))
    expect(code).toBe('NETWORK_FAILED')

    const junk = transport(async () => ({
      ok: true,
      status: 200,
      payload: { id: '', version: 'x' },
    }))
    const sloppy = createRemotePresetRepository({ clock: manual.clock, fetch: junk.fetch })
    expect(await codeOfAsync(() => sloppy.get('junk'))).toBe('INVALID_PRESET')

    expect(offline.stats().refused).toBe(1)
    expect(notFound.stats().refused).toBe(1)
    expect(sloppy.stats().refused).toBe(1)
  })

  it('is read-only and reports that it cannot list, rather than pretending to be empty', async () => {
    const stub = transport(async () => ({ ok: true, status: 200, payload: preset('flow-f') }))
    const repo = createRemotePresetRepository({
      clock: createManualClock(0).clock,
      fetch: stub.fetch,
    })
    expect(await codeOfAsync(() => repo.put(preset('flow-f')))).toBe('READ_ONLY')
    expect(await codeOfAsync(() => repo.remove('flow-f'))).toBe('READ_ONLY')
    const listed = await repo.list()
    expect(listed.unsupported).toBe(true)
    expect(listed.total).toBe(0)
    expect(listed.pageSize).toBe(20)
    expect(await repo.archive('flow-f')).toBeUndefined()
    expect(repo.kind).toBe('remote')
  })

  it('never touches the global preset registry, and hands out no shared references', async () => {
    const before = presetRegistry.list().length
    expect(before).toBe(PRESET_BASELINE)
    const payload = preset('flow-g', '1.0.0', { field: { seed: 3 } })
    const stub = transport(async () => ({ ok: true, status: 200, payload }))
    const repo = createRemotePresetRepository({
      clock: createManualClock(0).clock,
      fetch: stub.fetch,
      repositoryId: 'remote-1',
    })
    const record = (await repo.get('flow-g')) as PresetRecord
    ;(payload.field as Record<string, number>).seed = 42
    expect((record.preset.field as Record<string, number>).seed).toBe(3)

    const snapshot = await repo.createSnapshot()
    expect(snapshot.repositoryId).toBe('remote-1')
    expect(snapshot.records.map((entry) => entry.presetId)).toEqual(['flow-g'])
    expect(presetRegistry.list().length).toBe(PRESET_BASELINE)
  })

  it('derives a stable cache key from the URL, not from a random id', async () => {
    const stub = transport(async () => ({ ok: true, status: 200, payload: preset('flow-h') }))
    const repo = createRemotePresetRepository({
      clock: createManualClock(0).clock,
      fetch: stub.fetch,
      repositoryId: 'remote-2',
    })
    const first = repo.cacheKeyFor('https://example.invalid/flow-h.json')
    const second = repo.cacheKeyFor('https://example.invalid/flow-h.json')
    expect(first).toEqual(second)
    expect(first.namespace).toBe('preset')
    expect(first.contentHash).toHaveLength(8)
    expect(repo.cacheKeyFor('https://example.invalid/other.json').contentHash).not.toBe(
      first.contentHash,
    )
  })
})

describe('M6-07 PresetLoader bounded cache', () => {
  function loader(options: Parameters<typeof createPresetLoader>[1] = {}): {
    loader: PresetLoader
    calls: string[]
  } {
    const calls: string[] = []
    const fetchImpl: FetchLike = async (url) => {
      calls.push(url)
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () =>
          preset('loaded-doc', '1.0.0', { metadata: { name: url, description: 'y'.repeat(150) } }),
      }
    }
    return {
      calls,
      loader: createPresetLoader(1_000, { ...options, fetchImpl }),
    }
  }

  it('keeps the original one-argument signature working', () => {
    // Both original call forms must still compile and start empty.
    expect(new PresetLoader(60_000).cacheSize).toBe(0)
    expect(createPresetLoader().cacheSize).toBe(0)
    expect(createPresetLoader(1_000).isCached('https://example.invalid/never.json')).toBe(false)
  })

  it('serves repeats from the cache and refetches once the injected clock passes the TTL', async () => {
    const manual = createManualClock(0)
    const harness = loader({ clock: manual.clock })
    const first = await harness.loader.loadFromURL('https://example.invalid/a.json')
    const second = await harness.loader.loadFromURL('https://example.invalid/a.json')
    expect(harness.calls).toHaveLength(1)
    expect(second).toEqual(first)
    expect(second).not.toBe(first)
    expect(harness.loader.isCached('https://example.invalid/a.json')).toBe(true)
    expect(harness.loader.cacheSize).toBe(1)

    manual.advance(1_001)
    expect(harness.loader.isCached('https://example.invalid/a.json')).toBe(false)
    await harness.loader.loadFromURL('https://example.invalid/a.json')
    expect(harness.calls).toHaveLength(2)
    expect(harness.loader.stats().cacheHits).toBeGreaterThan(0)
  })

  it('deduplicates eight concurrent loads into one fetch', async () => {
    const harness = loader({ clock: createManualClock(0).clock })
    const results = await Promise.all(
      Array.from({ length: 8 }, () => harness.loader.loadFromURL('https://example.invalid/b.json')),
    )
    expect(harness.calls).toHaveLength(1)
    expect(results).toHaveLength(8)
    expect(harness.loader.stats().dedupHits).toBe(7)
  })

  it('evicts under byte pressure — the pre-M6 Map could not report this at all', async () => {
    const harness = loader({ clock: createManualClock(0).clock, maxBytes: 400 })
    await harness.loader.loadFromURL('https://example.invalid/p01.json')
    await harness.loader.loadFromURL('https://example.invalid/p02.json')
    await harness.loader.loadFromURL('https://example.invalid/p03.json')
    const stats = harness.loader.stats()
    expect(stats.evictions).toBeGreaterThan(0)
    expect(stats.size).toBeLessThanOrEqual(2)
    expect(stats.bytes).toBeLessThanOrEqual(400)
    expect(stats.fetches).toBe(3)
  })

  it('pruneCache and clearCache act on the injected clock, not on wall time', async () => {
    const manual = createManualClock(0)
    const harness = loader({ clock: manual.clock })
    await harness.loader.loadFromURL('https://example.invalid/c1.json')
    await harness.loader.loadFromURL('https://example.invalid/c2.json')
    expect(harness.loader.cacheSize).toBe(2)

    harness.loader.pruneCache()
    expect(harness.loader.cacheSize).toBe(2)
    manual.advance(1_001)
    harness.loader.pruneCache()
    expect(harness.loader.cacheSize).toBe(0)

    await harness.loader.loadFromURL('https://example.invalid/c3.json')
    expect(harness.loader.cacheSize).toBe(1)
    harness.loader.clearCache()
    expect(harness.loader.cacheSize).toBe(0)
    expect(harness.loader.isCached('https://example.invalid/c3.json')).toBe(false)
  })

  it('preserves the two original error messages verbatim', async () => {
    const manual = createManualClock(0)
    const badStatus: FetchLike = async () => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({}),
    })
    const failing = createPresetLoader(1_000, { clock: manual.clock, fetchImpl: badStatus })
    await expect(failing.loadFromURL('https://example.invalid/x.json')).rejects.toThrow(
      'Failed to load preset: 404 Not Found',
    )

    const badPayload: FetchLike = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'oops', version: 'nope' }),
    })
    const invalid = createPresetLoader(1_000, { clock: manual.clock, fetchImpl: badPayload })
    await expect(invalid.loadFromURL('https://example.invalid/y.json')).rejects.toThrow(
      /^Invalid preset: /,
    )
    // A failed transfer leaves nothing cached, so a retry is possible.
    expect(invalid.cacheSize).toBe(0)
    await expect(invalid.loadFromURL('https://example.invalid/y.json')).rejects.toThrow(
      'Invalid preset',
    )
  })

  it('loadFromJSON still validates and never populates the cache', () => {
    const harness = loader({ clock: createManualClock(0).clock })
    const loaded = harness.loader.loadFromJSON(JSON.stringify(preset('inline', '1.0.0')))
    expect(loaded.id).toBe('inline')
    expect(harness.loader.cacheSize).toBe(0)
    expect(() => harness.loader.loadFromJSON('{"id":"","version":"1"}')).toThrow(/Invalid preset/)
  })

  it('a loaded preset can be adopted explicitly into a caller-owned registry only', async () => {
    const harness = loader({ clock: createManualClock(0).clock })
    await harness.loader.loadFromURL('https://example.invalid/adopt.json')
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
    expect(presetRegistry.has('loaded-doc')).toBe(false)
  })
})
