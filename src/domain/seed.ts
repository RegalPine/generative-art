/**
 * M1-01/02 — Deterministic per-layer seed derivation.
 *
 * `deriveStageSeed` MUST be order-independent: the same `(masterSeed, layerId)`
 * pair always yields the same sub-seed regardless of stage registration or
 * execution order (a hard requirement of the Semantic Pipeline — the sub-seed
 * may not depend on how many randoms were consumed elsewhere).
 *
 * This is precisely why we do NOT reuse `src/core/seed.ts`'s `child()`, whose
 * output depends on the parent seed's internal call position. Instead we hash
 * the layer id with FNV-1a and avalanche it together with the master seed.
 *
 * This module is a zero-dependency leaf.
 */

/** The six canonical semantic layer identifiers (target model, ADR-IMP-009). */
export type SemanticLayerId =
  | 'geometry'
  | 'pattern'
  | 'layout'
  | 'motion'
  | 'color'
  | 'material'

/** The closed set of {@link SemanticLayerId} values, in canonical DAG order. */
export const SEMANTIC_LAYER_IDS: readonly SemanticLayerId[] = Object.freeze([
  'geometry',
  'pattern',
  'layout',
  'motion',
  'color',
  'material',
] as const)

/** FNV-1a (32-bit) string hash. Deterministic and order-independent. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Derive a stable, order-independent 32-bit sub-seed for a semantic layer.
 *
 * @param masterSeed - the user-supplied / normalized master seed
 * @param layerId - the target semantic layer identifier
 * @returns an unsigned 32-bit integer suitable as an input to `createSeed`
 */
export function deriveStageSeed(masterSeed: number, layerId: SemanticLayerId): number {
  // Guard against NaN / non-integer master seeds so the output stays stable.
  const normalizedMaster = Number.isFinite(masterSeed) ? Math.trunc(masterSeed) : 0
  const seedHash = fnv1a(String(normalizedMaster))
  const layerHash = fnv1a(layerId)

  // Mix the two independent hashes, then apply a splitmix-style finalizer so a
  // small change in either input diffuses across all output bits.
  let h = (seedHash ^ Math.imul(layerHash, 0x27d4eb2f)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0
  h = (h ^ (h >>> 15)) >>> 0
  return h
}
