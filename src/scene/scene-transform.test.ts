/**
 * M2-04 — Transform + Bounds tests (node env). AC-007: numeric transform equivalence
 * + the "unchanged hash → zero recompute" cache property and correct subtree
 * invalidation propagation.
 */

import { describe, it, expect } from 'vitest'

import { buildSceneModelFromSemantic, createFlowPipeline } from './semantic-scene'
import { createSceneGraph } from './scene-graph'
import {
  computeWorldTransforms,
  createTransformCache,
  localMatrix,
  localToWorld,
  worldToLocal,
  worldToNdc,
  ndcToWorld,
} from './scene-transform'
import { computeWorldBounds, createBoundsCache, boundsOfPoints } from './scene-bounds'
import { composeMatrix, transformPoint, identityMatrix } from '../geometry'
import type { Point, TransformMatrix } from '../geometry'
import type { SceneModel, SceneNode } from './scene-model'
import { DEFAULT_SEMANTIC_PARAMETERS } from '../domain/semantic'

const VIEWPORT = { width: 800, height: 600 }

function node(partial: Partial<SceneNode> & { id: string }): SceneNode {
  return {
    type: 'group',
    parentId: null,
    childIds: [],
    transform: { position: [0, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components: [],
    visible: true,
    opacity: 1,
    renderOrder: 0,
    ...partial,
  }
}

function mkModel(nodes: SceneNode[]): SceneModel {
  return { id: 's', name: 's', version: 1, rootNodeId: 'r', nodes, settings: VIEWPORT }
}

/** root -> group(translate 10,0) -> leaf(translate 0,5) */
function nestedModel(): SceneModel {
  return mkModel([
    node({ id: 'r', type: 'root', childIds: ['g'] }),
    node({
      id: 'g',
      parentId: 'r',
      childIds: ['l'],
      transform: { position: [10, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    }),
    node({
      id: 'l',
      parentId: 'g',
      transform: { position: [0, 5], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    }),
  ])
}

function flowGraph() {
  const { results } = createFlowPipeline().run({
    semantic: DEFAULT_SEMANTIC_PARAMETERS,
    seed: 3,
    viewport: VIEWPORT,
  })
  return createSceneGraph(buildSceneModelFromSemantic(results, VIEWPORT))
}

describe('M2-04 localMatrix / world composition', () => {
  it('identity transform yields an identity matrix', () => {
    expect(localMatrix({ position: [0, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] })).toEqual(
      identityMatrix(),
    )
  })

  it('world = composeMatrix(parentWorld, local) — nested translations add up', () => {
    const graph = createSceneGraph(nestedModel())
    const world = computeWorldTransforms(graph)
    const origin: Point = { x: 0, y: 0 }
    expect(transformPoint(origin, world.get('g')!)).toEqual({ x: 10, y: 0 })
    expect(transformPoint(origin, world.get('l')!)).toEqual({ x: 10, y: 5 })
    // explicit composition equivalence: world(l) = composeMatrix(world(g), local(l))
    const leaf = nestedModel().nodes.find((n) => n.id === 'l')!
    const manual = composeMatrix(world.get('g')!, localMatrix(leaf.transform))
    expect(world.get('l')).toEqual(manual)
  })

  it('a rotated + scaled child matches manual affine composition', () => {
    const t = { position: [2, 3], rotation: Math.PI / 2, scale: [2, 2], pivot: [0, 0] }
    const m = localMatrix(t)
    // rotation by 90° maps (1,0)->(0,1); scaled by 2 ->(0,2); translated by (2,3)->(2,5)
    expect(transformPoint({ x: 1, y: 0 }, m).x).toBeCloseTo(2, 6)
    expect(transformPoint({ x: 1, y: 0 }, m).y).toBeCloseTo(5, 6)
  })

  it('localToWorld/worldToLocal round-trips a point', () => {
    const m: TransformMatrix = composeMatrix(
      localMatrix({ position: [4, -2], rotation: 0.7, scale: [3, 1], pivot: [1, 1] }),
      identityMatrix(),
    )
    const p: Point = { x: 12, y: 30 }
    const back = worldToLocal(localToWorld(p, m), m)
    expect(back.x).toBeCloseTo(p.x, 6)
    expect(back.y).toBeCloseTo(p.y, 6)
  })

  it('worldToNdc / ndcToWorld round-trips', () => {
    const p: Point = { x: 200, y: 150 }
    const ndc = worldToNdc(p, 800, 600)
    expect(ndc.x).toBeCloseTo(-0.5, 6)
    expect(ndc.y).toBeCloseTo(0.5, 6)
    const back = ndcToWorld(ndc, 800, 600)
    expect(back.x).toBeCloseTo(p.x, 6)
    expect(back.y).toBeCloseTo(p.y, 6)
  })
})

describe('M2-04 transform cache (zero-recompute + propagation)', () => {
  it('first pass computes all; second identical pass recomputes nothing', () => {
    const graph = flowGraph()
    const cache = createTransformCache()
    computeWorldTransforms(graph, cache)
    expect(cache.stats.recomputed).toBe(graph.size)
    expect(cache.stats.reused).toBe(0)
    computeWorldTransforms(graph, cache)
    expect(cache.stats.recomputed).toBe(graph.size) // unchanged total
    expect(cache.stats.reused).toBe(graph.size) // entire second pass reused
  })

  it('editing one leaf recomputes only that node (siblings + root reused)', () => {
    const base = nestedModel()
    const cache = createTransformCache()
    computeWorldTransforms(createSceneGraph(base), cache)
    cache.stats.recomputed = 0
    cache.stats.reused = 0
    // change only the leaf's position
    const edited = mkModel(
      base.nodes.map((n) =>
        n.id === 'l'
          ? { ...n, transform: { position: [99, 99], rotation: 0, scale: [1, 1], pivot: [0, 0] } }
          : n,
      ),
    )
    computeWorldTransforms(createSceneGraph(edited), cache)
    expect(cache.stats.recomputed).toBe(1) // only 'l'
    expect(cache.stats.reused).toBe(2) // 'r' and 'g'
  })
})

describe('M2-04 bounds', () => {
  it('boundsOfPoints returns the enclosing AABB', () => {
    expect(
      boundsOfPoints([
        { x: 0, y: 0 },
        { x: 4, y: -2 },
      ]),
    ).toEqual({
      x: 0,
      y: -2,
      width: 4,
      height: 2,
    })
    expect(boundsOfPoints([])).toBeNull()
  })

  it('root bounds union their children; unchanged leaves reuse on recompute', () => {
    const graph = flowGraph()
    const transforms = computeWorldTransforms(graph)
    const cache = createBoundsCache()
    const b1 = computeWorldBounds(graph, transforms, cache)
    expect(cache.stats.recomputed).toBe(graph.size)
    const rootB = b1.get(graph.rootId)!
    // every child bounds is contained in the root union
    for (const id of graph.nodeIds) {
      const cb = b1.get(id)!
      expect(cb.x).toBeGreaterThanOrEqual(rootB.x - 1e-9)
      expect(cb.x + cb.width).toBeLessThanOrEqual(rootB.x + rootB.width + 1e-9)
    }
    computeWorldBounds(graph, transforms, cache)
    expect(cache.stats.reused).toBe(graph.size)
  })
})
