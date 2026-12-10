/**
 * M2-02 — Scene Graph unit tests (node env, no DOM).
 *
 * Positive: the real flow SceneModel validates clean and traverses deterministically.
 * Negative: cycle / multiple roots / dangling reference / multiple parents /
 * parent↔child mismatch are each surfaced by `validateSceneGraph` (AC-001).
 */

import { describe, it, expect } from 'vitest'

import { createSceneGraph, validateSceneGraph } from './scene-graph'
import { buildSceneModelFromSemantic, createFlowPipeline } from './semantic-scene'
import type { SceneModel, SceneNode } from './scene-model'
import { DEFAULT_SEMANTIC_PARAMETERS } from '../domain/semantic'

const VIEWPORT = { width: 800, height: 600 }

function node(partial: Partial<SceneNode> & { id: string }): SceneNode {
  return {
    type: 'geometry',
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

function model(nodes: SceneNode[], rootNodeId = nodes[0]?.id ?? ''): SceneModel {
  return {
    id: 'test',
    name: 'test',
    version: 1,
    rootNodeId,
    nodes,
    settings: { width: 800, height: 600 },
  }
}

function codes(m: SceneModel): string[] {
  return validateSceneGraph(m).issues.map((i) => i.code)
}

function flowModel(): SceneModel {
  const { results } = createFlowPipeline().run({
    semantic: DEFAULT_SEMANTIC_PARAMETERS,
    seed: 7,
    viewport: VIEWPORT,
  })
  return buildSceneModelFromSemantic(results, VIEWPORT)
}

describe('M2-02 createSceneGraph / validateSceneGraph (positive)', () => {
  it('accepts the real flow model', () => {
    const m = flowModel()
    expect(validateSceneGraph(m).valid).toBe(true)
  })

  it('traverse is deterministic and parent-before-child (root first)', () => {
    const a = createSceneGraph(flowModel())
    const b = createSceneGraph(flowModel())
    expect(a.traverse().map((n) => n.id)).toEqual(b.traverse().map((n) => n.id))
    expect(a.traverse()[0]?.id).toBe(a.rootId)
    // nodeIds (structural topo) covers every node exactly once
    expect(new Set(a.nodeIds).size).toBe(a.size)
    expect(a.nodeIds[0]).toBe(a.rootId)
  })

  it('queries: nodeById / parentOf / childrenOf round-trip the model', () => {
    const g = createSceneGraph(flowModel())
    const firstChild = g.childrenOf(g.rootId)[0]
    expect(firstChild).toBeDefined()
    expect(g.nodeById(firstChild!.id)).toBe(firstChild)
    expect(g.parentOf(firstChild!.id)?.id).toBe(g.rootId)
    expect(g.traverseSubtree(firstChild!.id).map((n) => n.id)).toEqual([firstChild!.id])
  })

  it('bfs and dfs both contain every node once for a tree', () => {
    const g = createSceneGraph(flowModel())
    const dfs = g.traverse().map((n) => n.id)
    const bfs = g.traverseBfs().map((n) => n.id)
    expect([...dfs].sort()).toEqual([...bfs].sort())
    expect(new Set(dfs).size).toBe(g.size)
  })
})

describe('M2-02 validateSceneGraph (negative, AC-001)', () => {
  it('rejects a parent/child cycle', () => {
    const m = model([
      node({ id: 'r', childIds: ['a'] }),
      node({ id: 'a', parentId: 'r', childIds: ['r'] }),
    ])
    expect(codes(m)).toContain('CYCLE')
    expect(codes(m)).toContain('PARENT_CHILD_MISMATCH')
  })

  it('rejects multiple roots', () => {
    const m = model([node({ id: 'r' }), node({ id: 'r2' })])
    expect(codes(m)).toContain('MULTIPLE_ROOTS')
  })

  it('rejects a dangling child reference', () => {
    const m = model([node({ id: 'r', childIds: ['ghost'] })])
    expect(codes(m)).toContain('DANGLING_EDGE')
  })

  it('rejects a node claimed by two parents', () => {
    const m = model([
      node({ id: 'r', childIds: ['a', 'b'] }),
      node({ id: 'a', parentId: 'r', childIds: ['x'] }),
      node({ id: 'b', parentId: 'r', childIds: ['x'] }),
      node({ id: 'x', parentId: 'a' }),
    ])
    expect(codes(m)).toContain('MULTIPLE_PARENTS')
  })

  it('rejects parent↔child mismatch', () => {
    const m = model([node({ id: 'r', childIds: ['a'] }), node({ id: 'a', parentId: 'other' })])
    expect(codes(m)).toContain('PARENT_CHILD_MISMATCH')
  })

  it('rejects a node unreachable from the declared root', () => {
    const m = model([node({ id: 'r', childIds: [] }), node({ id: 'o', parentId: 'r' })])
    expect(codes(m)).toContain('UNREACHABLE')
  })

  it('rejects a self loop', () => {
    const m = model([node({ id: 'r', childIds: ['r'] })])
    expect(codes(m)).toContain('SELF_LOOP')
  })
})
