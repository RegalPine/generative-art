import { describe, expect, it } from 'vitest'
import {
  UnsupportedCachePolicy,
  cacheKeyOf,
  contentHashOf,
  createBoundedCache,
  sceneInvalidationKey,
  type CacheKey,
} from './cache'
import { createManualClock } from './perf-clock'
import type { SceneSnapshot } from '../scene/scene-snapshot'

function key(
  ns: string,
  parts: readonly string[],
  resourceType: CacheKey['resourceType'] = 'geometry',
): CacheKey {
  return cacheKeyOf({ namespace: ns, resourceType, parts, version: 'v1' })
}

describe('contentHashOf — FNV-1a determinism', () => {
  it('same input twice → identical', () => {
    expect(contentHashOf(['x', 'y'])).toBe(contentHashOf(['x', 'y']))
  })
  it('order-sensitive (["a","b"] !== ["b","a"])', () => {
    expect(contentHashOf(['a', 'b'])).not.toBe(contentHashOf(['b', 'a']))
  })
  it('one-char change alters the hash (avalanche-ish)', () => {
    expect(contentHashOf(['abc'])).not.toBe(contentHashOf(['abd']))
  })
  it('empty parts → stable 8-hex', () => {
    const h = contentHashOf([])
    expect(h).toMatch(/^[0-9a-f]{8}$/)
    expect(h).toBe(contentHashOf([]))
  })
  it('separator prevents boundary collisions', () => {
    expect(contentHashOf(['ab'])).not.toBe(contentHashOf(['a', 'b']))
  })
})

describe('createBoundedCache — policy gating', () => {
  const { clock } = createManualClock(0)
  for (const p of ['lfu', 'ttl', 'explicit', 'no-cache'] as const) {
    it(`"${p}" throws UnsupportedCachePolicy`, () => {
      expect(() => createBoundedCache({ policy: p, maxBytes: 100, clock })).toThrow(
        UnsupportedCachePolicy,
      )
    })
  }
  it('lru and cost-aware construct fine', () => {
    expect(() => createBoundedCache({ policy: 'lru', maxBytes: 100, clock })).not.toThrow()
    expect(() => createBoundedCache({ policy: 'cost-aware', maxBytes: 100, clock })).not.toThrow()
  })
})

describe('createBoundedCache — basic get/set/has', () => {
  const { clock } = createManualClock(0)
  it('set then get returns the value; miss returns undefined', () => {
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 1000, clock })
    const k = key('g', ['a'])
    expect(c.has(k)).toBe(false)
    expect(c.set(k, 42, { bytes: 10 })).toBe(true)
    expect(c.get(k)).toBe(42)
    expect(c.get(key('g', ['missing']))).toBeUndefined()
  })
  it('stats tracks hits and misses', () => {
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 1000, clock })
    const k = key('g', ['a'])
    c.set(k, 1, { bytes: 10 })
    c.get(k)
    c.get(key('g', ['zz']))
    const s = c.stats()
    expect(s.hits).toBeGreaterThanOrEqual(1)
    expect(s.misses).toBeGreaterThanOrEqual(1)
  })
})

describe('createBoundedCache — eviction', () => {
  it('LRU evicts the least-recently-accessed when over budget', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'lru', maxBytes: 20, clock: m.clock })
    const a = key('e', ['a'])
    const b = key('e', ['b'])
    c.set(a, 'A', { bytes: 10 })
    m.advance(1)
    c.set(b, 'B', { bytes: 10 })
    m.advance(1)
    c.get(a) // touch a → b becomes LRU
    m.advance(1)
    const cc = key('e', ['c'])
    c.set(cc, 'C', { bytes: 10 }) // should evict b
    expect(c.has(b)).toBe(false)
    expect(c.has(a)).toBe(true)
    expect(c.has(cc)).toBe(true)
  })

  it('cost-aware evicts the largest entry first', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'cost-aware', maxBytes: 30, clock: m.clock })
    const small = key('e', ['s'])
    const big = key('e', ['b'])
    c.set(small, 'S', { bytes: 5 })
    m.advance(1)
    c.set(big, 'B', { bytes: 25 })
    m.advance(1)
    c.set(key('e', ['n']), 'N', { bytes: 5 }) // over 30 → evict biggest (big)
    expect(c.has(big)).toBe(false)
    expect(c.has(small)).toBe(true)
  })

  it('pinned entries are never evicted while non-pinned candidates exist', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'lru', maxBytes: 20, clock: m.clock })
    const pinned = key('e', ['p'])
    const loose = key('e', ['l'])
    c.set(pinned, 'P', { bytes: 10, pinned: true })
    m.advance(1)
    c.set(loose, 'L', { bytes: 10 })
    m.advance(1)
    c.set(key('e', ['n']), 'N', { bytes: 10 }) // evicts loose, keeps pinned
    expect(c.has(pinned)).toBe(true)
    expect(c.has(loose)).toBe(false)
  })

  it('set of an oversized entry returns false (no silent growth)', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'lru', maxBytes: 10, clock: m.clock })
    expect(c.set(key('e', ['big']), 'X', { bytes: 100 })).toBe(false)
  })
})

describe('createBoundedCache — create dedup + retry', () => {
  const m = createManualClock(0)
  it('beginCreate dedups a second concurrent create', () => {
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    const k = key('d', ['x'])
    expect(c.beginCreate(k)).toBe(true)
    expect(c.beginCreate(k)).toBe(false)
    c.endCreate(k)
    expect(c.beginCreate(k)).toBe(true)
  })
  it('getOrCreate runs the factory once for a resident key', () => {
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    const k = key('d', ['x'])
    let calls = 0
    const first = c.getOrCreate(k, () => ++calls, { bytes: 5 })
    const second = c.getOrCreate(k, () => ++calls, { bytes: 5 })
    expect(calls).toBe(1)
    expect(first).toBe(second)
  })
  it('a throwing factory clears pending so a retry is possible (§8.6)', () => {
    const c = createBoundedCache<number>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    const k = key('d', ['x'])
    expect(() =>
      c.getOrCreate(
        k,
        () => {
          throw new Error('boom')
        },
        { bytes: 5 },
      ),
    ).toThrow('boom')
    // pending cleared → retry succeeds
    const v = c.getOrCreate(k, () => 7, { bytes: 5 })
    expect(v).toBe(7)
  })
})

describe('createBoundedCache — invalidate cascade', () => {
  it('removes entries whose dependency contentHash was invalidated', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    const producer = key('i', ['p']) // contentHash = hash(['p'])
    const dependent = cacheKeyOf({
      namespace: 'i',
      resourceType: 'geometry',
      parts: ['d'],
      version: 'v1',
    })
    c.set(producer, 'P', { bytes: 10 })
    m.advance(1)
    c.set(dependent, 'D', { bytes: 10, dependencies: [producer.contentHash] })
    const removed = c.invalidate((e) => e.key.contentHash === producer.contentHash)
    expect(c.has(producer)).toBe(false)
    expect(c.has(dependent)).toBe(false)
    expect(removed.length).toBeGreaterThanOrEqual(2)
  })
})

describe('sceneInvalidationKey', () => {
  it('derives from snapshot version/revision/contentHash, not Date.now', () => {
    const m = createManualClock(0)
    const c = createBoundedCache<string>({ policy: 'lru', maxBytes: 100, clock: m.clock })
    const snap = {
      sceneId: 's1',
      sceneVersion: 3,
      rootNodeId: 'r',
      revision: 7,
      contentHash: 'abc123',
      nodes: [],
      settings: {},
    } as unknown as SceneSnapshot
    const k = sceneInvalidationKey(snap, 'canvas2d', 2)
    expect(k.namespace).toBe('scene')
    expect(k.resourceType).toBe('scene-snapshot')
    expect(k.backend).toBe('canvas2d')
    expect(k.contentHash.length).toBe(8)
    // deterministic: same snapshot → same key id used in the cache
    expect(c.set(k, 'X', { bytes: 5 })).toBe(true)
    expect(c.get(k)).toBe('X')
  })
})
