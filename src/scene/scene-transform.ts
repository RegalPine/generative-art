/**
 * M2-04 — World transform computation with a content-hash cache (TD-002 root fix:
 * stop recomputing every node every frame).
 *
 * `world = composeMatrix(parentWorld, localMatrix(node.transform))` reuses the
 * exported `src/geometry` affine utilities (plain `{a,b,c,d,tx,ty}` objects — NOT
 * `Float32Array`, which `check-forbidden.mjs` bans regardless of phase). The cache
 * lives OUTSIDE the frozen snapshot (it is mutable scratch state, keyed by node id).
 * Each node's cache key folds its local transform together with its parent's key, so
 * an unchanged node under an unchanged ancestor chain is REUSED (zero recompute)
 * while any edit down the chain invalidates exactly its subtree (AC-006 / Step 5).
 */

import type { SceneNode } from './scene-model'
import type { SceneGraph } from './scene-graph'
import {
  composeMatrix,
  identityMatrix,
  rotateMatrix,
  scaleMatrix,
  transformPoint,
  translateMatrix,
} from '../geometry'
import type { Point, TransformMatrix } from '../geometry'
import { hashOf } from '../pipeline'

/** Compose a node's local TRS(+pivot) transform into a single affine matrix. */
export function localMatrix(t: SceneNode['transform']): TransformMatrix {
  const [px, py] = t.position
  const [sx, sy] = t.scale
  const [vx, vy] = t.pivot
  let m = translateMatrix(px, py)
  if (vx !== 0 || vy !== 0) m = composeMatrix(m, translateMatrix(vx, vy))
  if (t.rotation !== 0) m = composeMatrix(m, rotateMatrix(t.rotation))
  if (sx !== 1 || sy !== 1) m = composeMatrix(m, scaleMatrix(sx, sy))
  if (vx !== 0 || vy !== 0) m = composeMatrix(m, translateMatrix(-vx, -vy))
  return m
}

export interface TransformEntry {
  readonly key: string
  readonly matrix: TransformMatrix
}

export interface TransformCache {
  readonly entries: Map<string, TransformEntry>
  readonly stats: { recomputed: number; reused: number }
}

export function createTransformCache(): TransformCache {
  return { entries: new Map(), stats: { recomputed: 0, reused: 0 } }
}

/**
 * Compute world matrices for every node (topological, parent-before-child),
 * reusing cached matrices whose content key is unchanged. `cache.stats` reports how
 * many nodes were recomputed vs reused, which the AC-007 property test asserts.
 */
export function computeWorldTransforms(
  graph: SceneGraph,
  cache: TransformCache = createTransformCache(),
): Map<string, TransformMatrix> {
  const matrices = new Map<string, TransformMatrix>()
  for (const id of graph.nodeIds) {
    const node = graph.nodeById(id)
    if (!node) continue
    const local = localMatrix(node.transform)
    const parentWorld = node.parentId
      ? (matrices.get(node.parentId) ?? identityMatrix())
      : identityMatrix()
    const parentKey = node.parentId ? (cache.entries.get(node.parentId)?.key ?? '∅') : 'root'
    const key = hashOf({ local, parentKey })
    const cached = cache.entries.get(id)
    let matrix: TransformMatrix
    if (cached && cached.key === key) {
      matrix = cached.matrix
      cache.stats.reused += 1
    } else {
      matrix = node.parentId ? composeMatrix(parentWorld, local) : local
      cache.entries.set(id, { key, matrix })
      cache.stats.recomputed += 1
    }
    matrices.set(id, matrix)
  }
  return matrices
}

/** Invert a 2D affine matrix (throws on a singular matrix). */
export function invertMatrix(m: TransformMatrix): TransformMatrix {
  const det = m.a * m.d - m.b * m.c
  if (det === 0) throw new RangeError('invertMatrix: singular transform (det = 0)')
  const invDet = 1 / det
  return {
    a: m.d * invDet,
    b: -m.b * invDet,
    c: -m.c * invDet,
    d: m.a * invDet,
    tx: (m.c * m.ty - m.d * m.tx) * invDet,
    ty: (m.b * m.tx - m.a * m.ty) * invDet,
  }
}

export function localToWorld(p: Point, world: TransformMatrix): Point {
  return transformPoint(p, world)
}

export function worldToLocal(p: Point, world: TransformMatrix): Point {
  return transformPoint(p, invertMatrix(world))
}

/** World pixel coords → normalised device coords (x:[-1,1] right, y:[-1,1] up). */
export function worldToNdc(p: Point, width: number, height: number): Point {
  return { x: (p.x / width) * 2 - 1, y: 1 - (p.y / height) * 2 }
}

/** NDC → world pixel coords (inverse of {@link worldToNdc}). */
export function ndcToWorld(p: Point, width: number, height: number): Point {
  return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height }
}
