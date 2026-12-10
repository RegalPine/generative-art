/**
 * M2-05 — ChangeSet + invalidation tests (node env). AC-004 (ChangeSet identifies
 * changes) and AC-006 (invalidation propagates exactly). Mirrors the
 * `pipeline/equivalence.test.ts` discipline: incremental recompute == full recompute,
 * with no over-invalidation and no missed dependents.
 */

import { describe, it, expect } from 'vitest'

import { createSnapshot } from './scene-snapshot'
import { diffSnapshots, isEmptyChangeSet } from './scene-changeset'
import { propagateInvalidation, affectedFromChangeSet } from './scene-invalidation'
import { createSceneGraph } from './scene-graph'
import { computeWorldTransforms, createTransformCache } from './scene-transform'
import type { SceneModel, SceneNode } from './scene-model'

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

const t = (x: number, y: number) => ({
  position: [x, y] as const,
  rotation: 0,
  scale: [1, 1] as const,
  pivot: [0, 0] as const,
})

/** root → [groupA → (a1,a2), groupB → b1] */
function tree(groupAx: number): SceneModel {
  return {
    id: 's',
    name: 's',
    version: 1,
    rootNodeId: 'r',
    settings: { width: 100, height: 100 },
    nodes: [
      node({ id: 'r', type: 'root', childIds: ['groupA', 'groupB'] }),
      node({ id: 'groupA', parentId: 'r', childIds: ['a1', 'a2'], transform: t(groupAx, 0) }),
      node({ id: 'groupB', parentId: 'r', childIds: ['b1'], transform: t(10, 10) }),
      node({ id: 'a1', parentId: 'groupA', transform: t(1, 1) }),
      node({ id: 'a2', parentId: 'groupA', transform: t(2, 0) }),
      node({ id: 'b1', parentId: 'groupB', transform: t(0, 3) }),
    ],
  }
}

describe('M2-05 diffSnapshots (AC-004)', () => {
  it('reports no change for identical content', () => {
    const a = createSnapshot(tree(0))
    const b = createSnapshot(tree(0))
    const cs = diffSnapshots(a, b)
    expect(isEmptyChangeSet(cs)).toBe(true)
  })

  it('classifies an added node', () => {
    const base = createSnapshot(tree(0))
    const target = createSnapshot({
      ...tree(0),
      nodes: [...tree(0).nodes, node({ id: 'c1', parentId: 'groupB' })].map((n) =>
        n.id === 'groupB' ? { ...n, childIds: [...n.childIds, 'c1'] } : n,
      ),
    })
    const cs = diffSnapshots(base, target)
    expect(cs.addedNodeIds).toContain('c1')
    expect(cs.updatedNodeIds).toContain('groupB')
    expect(cs.structureChangedNodeIds).toContain('groupB')
  })

  it('classifies a removed node', () => {
    const base = createSnapshot(tree(0))
    const target = createSnapshot({
      ...tree(0),
      nodes: tree(0)
        .nodes.filter((n) => n.id !== 'a2')
        .map((n) => (n.id === 'groupA' ? { ...n, childIds: ['a1'] } : n)),
    })
    const cs = diffSnapshots(base, target)
    expect(cs.removedNodeIds).toContain('a2')
    expect(cs.structureChangedNodeIds).toContain('groupA')
  })

  it('classifies a component-only change on a node', () => {
    const base = createSnapshot(tree(0))
    const edited: SceneModel = {
      ...tree(0),
      nodes: tree(0).nodes.map((n) =>
        n.id === 'a1'
          ? {
              ...n,
              components: [
                { id: 'a1:color', kind: 'color', version: 'm2-01', data: { color: '#f00' } },
              ],
            }
          : n,
      ),
    }
    const cs = diffSnapshots(base, createSnapshot(edited))
    expect(cs.updatedNodeIds).toEqual(['a1'])
    expect(cs.componentChangedNodeIds).toEqual(['a1'])
    expect(cs.structureChangedNodeIds).not.toContain('a1')
  })
})

describe('M2-05 invalidation + equivalence (AC-006)', () => {
  const baseGraph = createSceneGraph(tree(0))
  const editedGraph = createSceneGraph(tree(5)) // only groupA moves

  it('propagates from a changed subtree exactly to its descendants', () => {
    const affected = propagateInvalidation(editedGraph, ['groupA'])
    expect([...affected].sort()).toEqual(['a1', 'a2', 'groupA'])
    // no over-invalidation of the untouched branch / root (transform dependency is downward)
    expect(affected).not.toContain('groupB')
    expect(affected).not.toContain('b1')
    expect(affected).not.toContain('r')
  })

  it('includeAncestors additionally touches the bound-union chain up to the root', () => {
    const affected = propagateInvalidation(editedGraph, ['a1'], { includeAncestors: true })
    expect(affected).toContain('a1')
    expect(affected).toContain('groupA')
    expect(affected).toContain('r')
    expect(affected).not.toContain('groupB')
  })

  it('full recompute == incremental recompute, and only affected nodes are recomputed', () => {
    const cs = diffSnapshots(createSnapshot(tree(0)), createSnapshot(tree(5)))
    const affected = new Set(affectedFromChangeSet(editedGraph, cs))
    // The change set should have flagged exactly groupA.
    expect(cs.updatedNodeIds).toEqual(['groupA'])
    expect([...affected].sort()).toEqual(['a1', 'a2', 'groupA'])

    // incremental: reuse the base cache across the edit
    const cache = createTransformCache()
    const prev = computeWorldTransforms(baseGraph, cache)
    const beforeKeys = new Map([...cache.entries].map(([id, e]) => [id, e.key]))
    const incremental = computeWorldTransforms(editedGraph, cache)

    // which nodes actually recomputed? those whose cache key changed (matrix object differs)
    const recomputed = editedGraph.nodeIds.filter(
      (id) => beforeKeys.has(id) && beforeKeys.get(id) !== cache.entries.get(id)?.key,
    )
    expect([...recomputed].sort()).toEqual([...affected].sort())

    // full: fresh cache, no reuse
    const full = computeWorldTransforms(editedGraph, createTransformCache())
    for (const id of editedGraph.nodeIds) {
      expect(incremental.get(id)).toEqual(full.get(id))
    }
    // sanity: the moved group really changed
    expect(incremental.get('groupA')).not.toEqual(prev.get('groupA'))
  })
})
