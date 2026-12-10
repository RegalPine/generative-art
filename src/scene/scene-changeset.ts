/**
 * M2-05 — ChangeSet: a structural diff between two {@link SceneSnapshot}s (AC-004).
 *
 * `diffSnapshots(a, b)` classifies every node-level difference (added / removed /
 * structure-changed / component-changed) using per-node content hashes, so callers
 * (the Render Graph compiler, Step 7) can drive TARGETED invalidation instead of a
 * full rebuild. It is a pure function of the two snapshots — deterministic and
 * side-effect free.
 *
 * Contract source: `docs/writing-block (14).md` §16 `SceneChangeSet`. Field names use
 * the plan's `*NodeIds` convention; `invalidationSeeds` is the raw change set that
 * `scene-invalidation.ts` expands into `affectedNodeIds`.
 */

import type { SceneSnapshot } from './scene-snapshot'
import type { SceneNode } from './scene-model'
import { hashOf } from '../pipeline'

export interface SceneChangeSet {
  readonly baseRevision: number
  readonly targetRevision: number
  readonly addedNodeIds: readonly string[]
  readonly removedNodeIds: readonly string[]
  /** Nodes present in both whose content hash changed (superset of the two below). */
  readonly updatedNodeIds: readonly string[]
  /** Nodes whose parent / childIds references changed. */
  readonly structureChangedNodeIds: readonly string[]
  /** Nodes whose component set changed (added / removed / versioned components). */
  readonly componentChangedNodeIds: readonly string[]
  /** Nodes removed or updated — the seeds from which invalidation propagates. */
  readonly invalidationSeeds: readonly string[]
}

function byId(nodes: readonly SceneNode[]): Map<string, SceneNode> {
  const m = new Map<string, SceneNode>()
  for (const n of nodes) m.set(n.id, n)
  return m
}

function structureKey(n: SceneNode): string {
  return hashOf({ parentId: n.parentId, childIds: [...n.childIds].sort() })
}

function componentKey(n: SceneNode): string {
  return hashOf(
    n.components
      .map((c) => ({ id: c.id, kind: c.kind, version: c.version, data: c.data }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  )
}

/** Structural diff of two snapshots (both are immutable, so this is safe to memoize). */
export function diffSnapshots(base: SceneSnapshot, target: SceneSnapshot): SceneChangeSet {
  const a = byId(base.nodes)
  const b = byId(target.nodes)

  const added: string[] = []
  const removed: string[] = []
  const updated: string[] = []
  const structureChanged: string[] = []
  const componentChanged: string[] = []

  for (const id of b.keys()) {
    if (!a.has(id)) {
      added.push(id)
      continue
    }
    const before = a.get(id)!
    const after = b.get(id)!
    if (before === after) continue // structural sharing: identical reference ⇒ unchanged
    if (hashOf(before) !== hashOf(after)) {
      updated.push(id)
      if (structureKey(before) !== structureKey(after)) structureChanged.push(id)
      if (componentKey(before) !== componentKey(after)) componentChanged.push(id)
    }
  }
  for (const id of a.keys()) {
    if (!b.has(id)) removed.push(id)
  }

  const sortUniq = (xs: readonly string[]): string[] => [...new Set(xs)].sort()
  return Object.freeze({
    baseRevision: base.revision,
    targetRevision: target.revision,
    addedNodeIds: sortUniq(added),
    removedNodeIds: sortUniq(removed),
    updatedNodeIds: sortUniq(updated),
    structureChangedNodeIds: sortUniq(structureChanged),
    componentChangedNodeIds: sortUniq(componentChanged),
    invalidationSeeds: sortUniq([...added, ...removed, ...updated]),
  })
}

/** True when two snapshots differ by nothing (no node added / removed / updated). */
export function isEmptyChangeSet(cs: SceneChangeSet): boolean {
  return (
    cs.addedNodeIds.length === 0 && cs.removedNodeIds.length === 0 && cs.updatedNodeIds.length === 0
  )
}
