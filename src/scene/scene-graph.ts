/**
 * M2-02 — Scene Graph: a rooted, deterministic, traversal/query layer over the
 * {@link SceneModel} node set, plus structural validation (GAP-004 foundation).
 *
 * Contract source: `docs/writing-block (14).md` §6 (Graph model, §6.2 constraints,
 * §6.3 bidirectional index, §6.4 traversal) / §16. `parentId` + `childIds` are the
 * two indices; `validateSceneGraph` is the single authority that keeps them from
 * diverging (single root, ≤1 parent per node, valid references, no cycle, every
 * node reachable from the root). Traversal never touches the renderer.
 */

import type { SceneModel, SceneNode } from './scene-model'
import { topoOrder, validateDag, type DagEdge, type DagIssueCode } from './dag'

export type SceneGraphIssueCode =
  | DagIssueCode
  | 'MULTIPLE_ROOTS'
  | 'NO_ROOT'
  | 'MULTIPLE_PARENTS'
  | 'PARENT_CHILD_MISMATCH'
  | 'UNREACHABLE'

export interface SceneGraphIssue {
  readonly code: SceneGraphIssueCode
  readonly detail: string
  readonly ids: readonly string[]
}

export interface SceneGraphValidation {
  readonly valid: boolean
  readonly issues: readonly SceneGraphIssue[]
}

export interface SceneGraph {
  readonly rootId: string
  readonly size: number
  /** Deterministic, parent-before-child node order (structural topo). */
  readonly nodeIds: readonly string[]
  nodeById(id: string): SceneNode | undefined
  parentOf(id: string): SceneNode | undefined
  childrenOf(id: string): readonly SceneNode[]
  /** Depth-first pre-order from the root; siblings by ascending renderOrder (then id). */
  traverse(): readonly SceneNode[]
  /** Breadth-first from the root; sibling order follows {@link childrenOf}. */
  traverseBfs(): readonly SceneNode[]
  /** Subtree of `id` (inclusive), DFS pre-order. */
  traverseSubtree(id: string): readonly SceneNode[]
}

/** Read-only view over a model's nodes keyed by id. */
function indexNodes(nodes: readonly SceneNode[]): Map<string, SceneNode> {
  const map = new Map<string, SceneNode>()
  for (const n of nodes) map.set(n.id, n)
  return map
}

/** Structural edges parent → child, derived from each node's `childIds`. */
function childEdges(nodes: readonly SceneNode[]): DagEdge[] {
  const edges: DagEdge[] = []
  for (const n of nodes) {
    for (const childId of n.childIds) edges.push([n.id, childId])
  }
  return edges
}

/** Stable sibling order: ascending renderOrder, tie-broken by id. */
function siblingCompare(a: SceneNode, b: SceneNode): number {
  return a.renderOrder - b.renderOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/**
 * Build a traversable scene graph from a model. Assumes a well-formed model
 * (call {@link validateSceneGraph} to assert integrity). Deterministic: the same
 * model always yields the same traversal order.
 */
export function createSceneGraph(model: SceneModel): SceneGraph {
  const byId = indexNodes(model.nodes)
  const ids = model.nodes.map((n) => n.id)

  const ordered = topoOrder(ids, childEdges(model.nodes))

  function childrenOf(id: string): SceneNode[] {
    const node = byId.get(id)
    if (!node) return []
    return node.childIds
      .map((cid) => byId.get(cid))
      .filter((c): c is SceneNode => c !== undefined)
      .sort(siblingCompare)
  }

  function dfs(startId: string): SceneNode[] {
    const out: SceneNode[] = []
    const visit = (id: string, guard: Set<string>): void => {
      if (guard.has(id)) return // cycle guard (validated elsewhere)
      guard.add(id)
      const node = byId.get(id)
      if (!node) return
      out.push(node)
      for (const child of childrenOf(id)) visit(child.id, guard)
    }
    visit(startId, new Set())
    return out
  }

  function bfs(startId: string): SceneNode[] {
    const out: SceneNode[] = []
    const seen = new Set<string>()
    const queue: string[] = [startId]
    while (queue.length > 0) {
      const id = queue.shift() as string
      if (seen.has(id)) continue
      seen.add(id)
      const node = byId.get(id)
      if (!node) continue
      out.push(node)
      for (const child of childrenOf(id)) queue.push(child.id)
    }
    return out
  }

  return {
    rootId: model.rootNodeId,
    size: byId.size,
    nodeIds: ordered,
    nodeById: (id) => byId.get(id),
    parentOf: (id) => {
      const node = byId.get(id)
      return node?.parentId ? byId.get(node.parentId) : undefined
    },
    childrenOf,
    traverse: () => dfs(model.rootNodeId),
    traverseBfs: () => bfs(model.rootNodeId),
    traverseSubtree: (id) => dfs(id),
  }
}

/**
 * Validate the model's graph against §6.2: unique ids, exactly one root, ≤1 parent
 * per node, parent↔child bidirectional consistency, no dangling reference, no cycle
 * and full reachability from the root. Returns issues (empty = valid); never throws.
 */
export function validateSceneGraph(model: SceneModel): SceneGraphValidation {
  const issues: SceneGraphIssue[] = []
  const nodes = model.nodes
  const ids = nodes.map((n) => n.id)
  const byId = indexNodes(nodes)

  // (1) Duplicate ids.
  const idSeen = new Set<string>()
  const dup = new Set<string>()
  for (const id of ids) {
    if (idSeen.has(id)) dup.add(id)
    idSeen.add(id)
  }
  for (const id of [...dup].sort()) {
    issues.push({
      code: 'DUPLICATE_ID',
      detail: `Node id "${id}" is declared more than once`,
      ids: [id],
    })
  }

  // (2) Single root.
  const roots = nodes.filter((n) => n.parentId === null).map((n) => n.id)
  if (roots.length === 0) {
    issues.push({ code: 'NO_ROOT', detail: 'No node has parentId === null', ids: [] })
  } else if (roots.length > 1) {
    issues.push({
      code: 'MULTIPLE_ROOTS',
      detail: `Found ${roots.length} roots; a scene graph has exactly one`,
      ids: roots.sort(),
    })
  }
  const declaredRoot = model.rootNodeId
  if (!byId.has(declaredRoot)) {
    issues.push({
      code: 'DANGLING_EDGE',
      detail: `rootNodeId "${declaredRoot}" does not reference an existing node`,
      ids: [declaredRoot],
    })
  } else if (byId.get(declaredRoot)?.parentId !== null) {
    issues.push({
      code: 'PARENT_CHILD_MISMATCH',
      detail: `Declared root "${declaredRoot}" is not parentless`,
      ids: [declaredRoot],
    })
  }

  // (3) ≤1 parent per node + bidirectional consistency + dangling child refs.
  const parentCount = new Map<string, string[]>()
  for (const n of nodes) {
    for (const cid of n.childIds) {
      const list = parentCount.get(cid) ?? []
      list.push(n.id)
      parentCount.set(cid, list)
      if (!byId.has(cid)) {
        issues.push({
          code: 'DANGLING_EDGE',
          detail: `Node "${n.id}" lists unknown child "${cid}"`,
          ids: [n.id, cid],
        })
      } else if (byId.get(cid)?.parentId !== n.id) {
        issues.push({
          code: 'PARENT_CHILD_MISMATCH',
          detail: `Child "${cid}" declares parentId "${byId.get(cid)?.parentId ?? 'null'}" but "${n.id}" lists it`,
          ids: [n.id, cid],
        })
      }
    }
    if (n.parentId !== null && !byId.has(n.parentId)) {
      issues.push({
        code: 'DANGLING_EDGE',
        detail: `Node "${n.id}" declares unknown parent "${n.parentId}"`,
        ids: [n.id, n.parentId],
      })
    }
  }
  for (const [cid, parents] of parentCount) {
    if (parents.length > 1) {
      issues.push({
        code: 'MULTIPLE_PARENTS',
        detail: `Node "${cid}" is claimed by ${parents.length} parents`,
        ids: [cid, ...parents].sort(),
      })
    }
  }

  // (4) Cycle (structural DAG integrity) + reachability from root.
  for (const issue of validateDag(ids, childEdges(nodes))) {
    issues.push(issue)
  }
  if (byId.has(declaredRoot)) {
    const reached = new Set<string>()
    const stack = [declaredRoot]
    while (stack.length > 0) {
      const id = stack.pop() as string
      if (reached.has(id)) continue
      reached.add(id)
      for (const child of byId.get(id)?.childIds ?? []) stack.push(child)
    }
    const orphans = ids.filter((id) => !reached.has(id)).sort()
    if (orphans.length) {
      issues.push({
        code: 'UNREACHABLE',
        detail: 'Nodes not reachable from the root',
        ids: orphans,
      })
    }
  }

  return { valid: issues.length === 0, issues }
}
