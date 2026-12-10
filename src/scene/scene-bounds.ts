/**
 * M2-04 — World-space bounds: per-node AABB from geometry control points, unioned
 * up the subtree, with a content-hash reuse cache (mirrors {@link computeWorldTransforms}).
 *
 * Bounds are derived from the model's PURE geometry data (control points) transformed
 * by the world matrix — never from a live curve object — so they stay hashable and
 * deterministic. No renderer / browser dependency; plain `{x,y,width,height}` objects.
 */

import type { SceneNode } from './scene-model'
import { findComponent } from './scene-model'
import type { SceneGraph } from './scene-graph'
import type { Bounds, Point, TransformMatrix } from '../geometry'
import { transformPoint } from '../geometry'
import { hashOf } from '../pipeline'

export function emptyBounds(): Bounds {
  return { x: 0, y: 0, width: 0, height: 0 }
}

/** Axis-aligned bounding box of a set of points (null for an empty set). */
export function boundsOfPoints(points: readonly Point[]): Bounds | null {
  if (points.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/** Smallest AABB enclosing both inputs (returns the non-null one if the other is null). */
export function unionBounds(a: Bounds | null, b: Bounds | null): Bounds | null {
  if (a === null) return b
  if (b === null) return a
  const minX = Math.min(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxX = Math.max(a.x + a.width, b.x + b.width)
  const maxY = Math.max(a.y + a.height, b.y + b.height)
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/** Transform a node's own geometry points into world space and bound them. */
export function nodeOwnWorldBounds(node: SceneNode, world: TransformMatrix): Bounds | null {
  const geometry = findComponent(node, 'geometry')
  if (!geometry) return null
  const pts = geometry.data.controlPoints.map((p) => transformPoint(p, world))
  return boundsOfPoints(pts)
}

export interface BoundsEntry {
  readonly key: string
  readonly bounds: Bounds
}

export interface BoundsCache {
  readonly entries: Map<string, BoundsEntry>
  readonly stats: { recomputed: number; reused: number }
}

export function createBoundsCache(): BoundsCache {
  return { entries: new Map(), stats: { recomputed: 0, reused: 0 } }
}

/**
 * Compute the world bounds of every node's subtree, bottom-up (children first, which
 * `graph.nodeIds` topological order guarantees once reversed). A node's cache key
 * folds its own transformed points together with its children's bounds, so an
 * unchanged leaf reuses while any change propagates exactly up its ancestor chain.
 * Nodes with no geometry and no bounded descendants map to {@link emptyBounds}.
 */
export function computeWorldBounds(
  graph: SceneGraph,
  transforms: ReadonlyMap<string, TransformMatrix>,
  cache: BoundsCache = createBoundsCache(),
): Map<string, Bounds> {
  const result = new Map<string, Bounds>()
  const ids = [...graph.nodeIds].reverse()
  for (const id of ids) {
    const node = graph.nodeById(id)
    if (!node) continue
    const world = transforms.get(id)
    const own = world ? nodeOwnWorldBounds(node, world) : null
    const childBounds: Bounds[] = []
    for (const cid of node.childIds) {
      const b = result.get(cid)
      if (b) childBounds.push(b)
    }
    let agg = own
    for (const cb of childBounds) agg = unionBounds(agg, cb)
    const resolved = agg ?? emptyBounds()
    const key = hashOf({ own, childBounds })
    const cached = cache.entries.get(id)
    if (cached && cached.key === key) {
      cache.stats.reused += 1
      result.set(id, cached.bounds)
    } else {
      cache.stats.recomputed += 1
      cache.entries.set(id, { key, bounds: resolved })
      result.set(id, resolved)
    }
  }
  return result
}
