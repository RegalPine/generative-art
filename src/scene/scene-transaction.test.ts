/**
 * M2-03 — Snapshot + Transaction tests (node env, no DOM). Covers AC-002 (snapshot
 * immutable) and AC-003 (transaction atomic / rollback / revision monotonic).
 */

import { describe, it, expect } from 'vitest'

import { createSnapshot, modelFromSnapshot, snapshotsEqual } from './scene-snapshot'
import { beginTransaction, SceneTransactionError } from './scene-transaction'
import { buildSceneModelFromSemantic, createFlowPipeline } from './semantic-scene'
import type { SceneNode } from './scene-model'
import { DEFAULT_SEMANTIC_PARAMETERS } from '../domain/semantic'

const VIEWPORT = { width: 800, height: 600 }

function baseSnapshot() {
  const { results } = createFlowPipeline().run({
    semantic: DEFAULT_SEMANTIC_PARAMETERS,
    seed: 42,
    viewport: VIEWPORT,
  })
  return createSnapshot(buildSceneModelFromSemantic(results, VIEWPORT))
}

function leafNode(id: string): SceneNode {
  return {
    id,
    type: 'geometry',
    parentId: null,
    childIds: [],
    transform: { position: [1, 2], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components: [],
    visible: true,
    opacity: 1,
    renderOrder: 99,
  }
}

describe('M2-03 SceneSnapshot (AC-002)', () => {
  it('is frozen deeply — mutating a snapshot node throws', () => {
    const snap = baseSnapshot()
    const node = snap.nodes[0]!
    expect(Object.isFrozen(snap)).toBe(true)
    expect(Object.isFrozen(node)).toBe(true)
    expect(Object.isFrozen(node.childIds)).toBe(true)
    expect(() => {
      ;(node as { visible: boolean }).visible = false
    }).toThrow()
  })

  it('contentHash is deterministic across rebuilds of equal content', () => {
    const a = baseSnapshot()
    const b = baseSnapshot()
    expect(a.contentHash).toBe(b.contentHash)
    expect(snapshotsEqual(a, b)).toBe(true)
  })

  it('modelFromSnapshot round-trips the node set', () => {
    const snap = baseSnapshot()
    expect(modelFromSnapshot(snap).nodes).toBe(snap.nodes)
  })
})

describe('M2-03 SceneTransaction (AC-003)', () => {
  it('editing a draft never mutates the base snapshot', () => {
    const base = baseSnapshot()
    const beforeHash = base.contentHash
    const target = base.nodes[1]!
    const tx = beginTransaction(base)
    tx.updateNode(target.id, { renderOrder: 1234, visible: false })
    // base is untouched (structural sharing kept the original object identity)
    expect(base.contentHash).toBe(beforeHash)
    expect(base.nodes[1]?.renderOrder).not.toBe(1234)
    expect(base.nodes[1]).toBe(target)
  })

  it('a successful commit bumps revision by exactly one and reuses untouched nodes', () => {
    const base = baseSnapshot()
    const tx = beginTransaction(base)
    const untouched = base.nodes[0]!
    tx.updateNode(base.nodes[1]!.id, { visible: false })
    const next = tx.commit()
    expect(next.revision).toBe(base.revision + 1)
    expect(next.rootNodeId).toBe(base.rootNodeId)
    // untouched root node keeps object identity (structural sharing)
    expect(next.nodes.find((n) => n.id === untouched.id)).toBe(untouched)
    // changed node is a different object
    expect(next.nodes.find((n) => n.id === base.nodes[1]!.id)).not.toBe(base.nodes[1])
  })

  it('createNode + appendChild produces a larger valid graph', () => {
    const base = baseSnapshot()
    const tx = beginTransaction(base)
    tx.createNode(leafNode('node:new'))
    tx.appendChild(base.rootNodeId, 'node:new')
    const next = tx.commit()
    expect(next.nodes.length).toBe(base.nodes.length + 1)
    expect(next.nodes.some((n) => n.id === 'node:new')).toBe(true)
    expect(next.revision).toBe(base.revision + 1)
  })

  it('commit is rejected for an invalid graph; base + revision untouched', () => {
    const base = baseSnapshot()
    const tx = beginTransaction(base)
    // create an orphan (never attached) → UNREACHABLE
    tx.createNode(leafNode('node:orphan'))
    expect(() => tx.commit()).toThrow(SceneTransactionError)
    // base intact and its revision unchanged
    expect(base.nodes.some((n) => n.id === 'node:orphan')).toBe(false)
    // transaction stays open so the caller can fix it
    tx.appendChild(base.rootNodeId, 'node:orphan')
    const next = tx.commit()
    expect(next.revision).toBe(base.revision + 1)
    expect(next.nodes.some((n) => n.id === 'node:orphan')).toBe(true)
  })

  it('removeNode refuses to drop a node that still has children (§6.2.7)', () => {
    const base = baseSnapshot()
    const tx = beginTransaction(base)
    expect(() => tx.removeNode(base.rootNodeId)).toThrow(/root/i)
    // the root has children; removing a non-root leaf is fine
    const leaf = base.nodes[1]!
    tx.removeNode(leaf.id)
    const next = tx.commit()
    expect(next.nodes.some((n) => n.id === leaf.id)).toBe(false)
  })

  it('rollback discards all edits and closes the transaction', () => {
    const base = baseSnapshot()
    const beforeHash = base.contentHash
    const tx = beginTransaction(base)
    tx.updateNode(base.nodes[1]!.id, { visible: false })
    tx.rollback()
    expect(tx.isClosed).toBe(true)
    expect(() => tx.commit()).toThrow(SceneTransactionError)
    expect(base.contentHash).toBe(beforeHash)
  })

  it('unknown ids and duplicate creates are surfaced as typed errors', () => {
    const base = baseSnapshot()
    const tx = beginTransaction(base)
    expect(() => tx.updateNode('nope', { visible: false })).toThrow(/No node/)
    expect(() => tx.createNode({ ...leafNode('scene:root') })).toThrow(/already exists/)
  })
})
