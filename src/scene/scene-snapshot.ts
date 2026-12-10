/**
 * M2-03 — Scene Snapshot: an immutable, versioned, content-hashed view of a
 * {@link SceneModel} node set (GAP-004 / AC-002 / AC-003 foundation).
 *
 * Immutability is achieved with `Object.freeze` + structural sharing, NOT
 * `structuredClone` (forbidden by `check-forbidden.mjs`, which is phase-agnostic).
 * Unchanged nodes keep their object identity across snapshots so the Transaction
 * in `scene-transaction.ts` can cheaply diff and the Transform cache (Step 4) can
 * key on `hashOf(node)`. `contentHash = hashOf(nodes)` is deterministic.
 *
 * Contract source: `docs/writing-block (14).md` §16 `SceneSnapshot` (§16.1: "对外不可变").
 * Deviations recorded: nodes stored as a frozen ordered array (not `ReadonlyMap`)
 * for hashability, and `contentHash` is used as the plan's field name for the spec's
 * `snapshotHash`.
 */

import type { SceneModel, SceneNode, SceneSettings } from './scene-model'
import { hashOf } from '../pipeline'

export interface SceneSnapshot {
  readonly sceneId: string
  readonly sceneVersion: number
  readonly rootNodeId: string
  readonly revision: number
  readonly contentHash: string
  readonly nodes: readonly SceneNode[]
  readonly settings: SceneSettings
}

/** Recursively freeze a node and its nested plain-data structures. */
function deepFreezeNode(node: SceneNode): SceneNode {
  Object.freeze(node.childIds)
  for (const c of node.components) {
    if (c.kind === 'geometry') Object.freeze(c.data.controlPoints)
    Object.freeze(c.data)
    Object.freeze(c)
  }
  Object.freeze(node.components)
  Object.freeze(node.transform)
  return Object.freeze(node)
}

/**
 * Build a frozen snapshot from a model at a given `revision`. Existing frozen node
 * references are reused where present (structural sharing); the model's node objects
 * are frozen in place (their content is never mutated).
 */
export function createSnapshot(model: SceneModel, revision = 0): SceneSnapshot {
  const nodes = model.nodes.map(deepFreezeNode)
  return Object.freeze({
    sceneId: model.id,
    sceneVersion: model.version,
    rootNodeId: model.rootNodeId,
    revision,
    contentHash: hashOf(nodes),
    nodes,
    settings: Object.freeze({ ...model.settings }),
  })
}

/** Assemble a snapshot directly from a node set + header (used by the transaction commit). */
export function finalizeSnapshot(
  header: Pick<SceneSnapshot, 'sceneId' | 'sceneVersion' | 'rootNodeId' | 'settings'>,
  revision: number,
  nodes: readonly SceneNode[],
): SceneSnapshot {
  const frozen = nodes.map(deepFreezeNode)
  return Object.freeze({
    sceneId: header.sceneId,
    sceneVersion: header.sceneVersion,
    rootNodeId: header.rootNodeId,
    revision,
    contentHash: hashOf(frozen),
    nodes: frozen,
    settings: Object.freeze({ ...header.settings }),
  })
}

/** Reconstruct a {@link SceneModel} view from a snapshot (snapshot → model shape). */
export function modelFromSnapshot(snapshot: SceneSnapshot): SceneModel {
  return {
    id: snapshot.sceneId,
    name: snapshot.sceneId,
    version: snapshot.sceneVersion,
    rootNodeId: snapshot.rootNodeId,
    nodes: snapshot.nodes,
    settings: snapshot.settings,
  }
}

/** True when two snapshots describe structurally identical content. */
export function snapshotsEqual(a: SceneSnapshot, b: SceneSnapshot): boolean {
  return a.contentHash === b.contentHash
}

/** Look up a snapshot node by id. */
export function snapshotNode(snapshot: SceneSnapshot, id: string): SceneNode | undefined {
  return snapshot.nodes.find((n) => n.id === id)
}
