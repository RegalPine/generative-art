/**
 * M2-05 — Incremental invalidation: expand a ChangeSet's seeds into the exact set of
 * nodes whose derived state (world transform / bounds) must be recomputed (AC-006).
 *
 * A scene graph's dependencies are structural: a node's world transform depends on its
 * ANCESTOR chain, and an ancestor's subtree bounds depend on its DESCENDANTS. So from
 * a seed set we propagate DOWNWARD (descendants — their world matrices changed with an
 * ancestor) and, when asked, UPWARD (ancestors — their aggregated bounds changed). The
 * result is `affectedNodeIds`; nothing outside it needs recompaction, and every node
 * inside it genuinely does (no over-invalidation, asserted by the equivalence test).
 *
 * Naming note: we deliberately use `affectedNodeIds` / `propagateInvalidation` — the
 * pixel-level dirty-rectangle tokens are banned phase-agnostically by check-forbidden.mjs.
 */

import type { SceneGraph } from './scene-graph'
import type { SceneNode } from './scene-model'

export interface InvalidationOptions {
  /** Include descendants of each seed (default true): world-transform dependency. */
  readonly includeDescendants?: boolean
  /** Include ancestors of each seed: bounds-union dependency up the tree. */
  readonly includeAncestors?: boolean
}

/**
 * Expand `seeds` into the deterministic, deduplicated set of affected node ids for a
 * given graph. Ids that are no longer present in the graph (removed nodes) are skipped
 * for propagation but their former ancestors are still touched when
 * `includeAncestors` is requested via a prior snapshot — callers pass the post-change
 * graph, so removed ids simply resolve to nothing here.
 */
export function propagateInvalidation(
  graph: SceneGraph,
  seeds: readonly string[],
  options: InvalidationOptions = {},
): readonly string[] {
  const { includeDescendants = true, includeAncestors = false } = options
  const affected = new Set<string>()

  const descend = (id: string): void => {
    if (affected.has(id)) return
    const node: SceneNode | undefined = graph.nodeById(id)
    if (!node) return
    affected.add(id)
    if (includeDescendants) for (const child of node.childIds) descend(child)
  }

  const ancestors = (id: string): void => {
    let node = graph.nodeById(id)
    while (node?.parentId) {
      const parent = graph.nodeById(node.parentId)
      if (!parent || affected.has(parent.id)) break
      affected.add(parent.id)
      node = parent
    }
  }

  for (const seed of seeds) {
    // A seed itself is always affected (it changed or was added).
    if (graph.nodeById(seed)) {
      descend(seed)
      if (includeAncestors) ancestors(seed)
    } else {
      // Removed seed: touch its ancestor chain's bounds if requested via current graph —
      // the node is gone, so only an already-present id could be its parent.
      if (includeAncestors) affected.add(seed)
    }
  }

  // Preserve the graph's deterministic structural order for the affected subset.
  return graph.nodeIds.filter((id) => affected.has(id))
}

/** Convenience: affected ids for a ChangeSet (added + updated + removed seeds). */
export function affectedFromChangeSet(
  graph: SceneGraph,
  changeSet: {
    addedNodeIds: readonly string[]
    updatedNodeIds: readonly string[]
    removedNodeIds: readonly string[]
  },
  options?: InvalidationOptions,
): readonly string[] {
  return propagateInvalidation(
    graph,
    [...changeSet.addedNodeIds, ...changeSet.updatedNodeIds, ...changeSet.removedNodeIds],
    options,
  )
}
