/**
 * M2-02 — Generic, string-keyed DAG primitives for the Scene layer.
 *
 * A scene graph is a rooted tree whose structural edges point parent → child.
 * These helpers are the deterministic, dependency-free core reused by
 * `scene-graph.ts` (and, in Step 7, by Render Graph validation). They mirror the
 * Kahn + lexicographic-tie-break approach of `src/pipeline/dag.ts` but are keyed
 * by opaque `string` ids rather than the closed `SemanticLayerId` union.
 *
 * Boundaries (GAQ-00-01 §4.5): no renderer / browser imports; fully deterministic
 * (same input → same output, independent of insertion order); no `Math.random()`.
 */

import { createPipelineError } from '../domain/errors'

/** A directed edge `[from, to]`. */
export type DagEdge = readonly [string, string]

export type DagIssueCode = 'DUPLICATE_ID' | 'DANGLING_EDGE' | 'SELF_LOOP' | 'CYCLE'

export interface DagIssue {
  readonly code: DagIssueCode
  readonly detail: string
  readonly ids: readonly string[]
}

/** Successor adjacency (node → children), keys sorted for determinism. */
export function buildSuccessorMap(
  nodeIds: readonly string[],
  edges: readonly DagEdge[],
): Map<string, string[]> {
  const succ = new Map<string, string[]>()
  for (const id of nodeIds) if (!succ.has(id)) succ.set(id, [])
  for (const [from, to] of edges) {
    const list = succ.get(from)
    if (list) {
      if (!list.includes(to)) list.push(to)
    } else {
      succ.set(from, [to])
    }
  }
  for (const list of succ.values()) list.sort()
  return succ
}

/**
 * Non-throwing Kahn drain. Returns `{ order, drained }` where `order` is the
 * deterministically produced prefix and `drained` is whether it covered every id.
 * Shared by {@link topoOrder} (which throws when not drained) and
 * {@link validateDag} (which reports the undrained nodes as a cycle).
 */
function kahn(
  ids: readonly string[],
  edges: readonly DagEdge[],
): { order: string[]; drained: boolean } {
  const succ = buildSuccessorMap(ids, edges)
  const inDegree = new Map<string, number>()
  for (const id of ids) inDegree.set(id, 0)
  for (const [from, to] of edges) {
    if (from !== to && succ.get(from)?.includes(to)) {
      inDegree.set(to, (inDegree.get(to) ?? 0) + 1)
    }
  }

  const ready = ids.filter((id) => (inDegree.get(id) ?? 0) === 0).sort()
  const order: string[] = []
  while (ready.length > 0) {
    const id = ready.shift() as string
    order.push(id)
    for (const next of succ.get(id) ?? []) {
      const degree = (inDegree.get(next) ?? 0) - 1
      inDegree.set(next, degree)
      if (degree === 0) {
        ready.push(next)
        ready.sort()
      }
    }
  }
  return { order, drained: order.length === ids.length }
}

/**
 * Deterministic topological order (Kahn). Ties broken by ascending id so the
 * result is independent of how nodes/edges were supplied.
 *
 * @throws PipelineError `DEPENDENCY_CYCLE` when the graph cannot be fully drained.
 */
export function topoOrder(nodeIds: readonly string[], edges: readonly DagEdge[]): string[] {
  const ids = [...new Set(nodeIds)].sort()
  const { order, drained } = kahn(ids, edges)
  if (!drained) {
    throw createPipelineError(
      'DEPENDENCY_CYCLE',
      'Scene DAG cycle detected — topological order could not drain all nodes',
    )
  }
  return order
}

/**
 * Validate structural integrity WITHOUT throwing: duplicate ids, dangling edge
 * endpoints (referencing an id not in the node set), self loops and cycles.
 * Returns an empty array when the graph is well-formed.
 */
export function validateDag(nodeIds: readonly string[], edges: readonly DagEdge[]): DagIssue[] {
  const issues: DagIssue[] = []

  // Duplicate ids.
  const seen = new Set<string>()
  const dup = new Set<string>()
  for (const id of nodeIds) {
    if (seen.has(id)) dup.add(id)
    seen.add(id)
  }
  for (const id of [...dup].sort()) {
    issues.push({
      code: 'DUPLICATE_ID',
      detail: `Node id "${id}" declared more than once`,
      ids: [id],
    })
  }

  // Self loops + dangling endpoints.
  for (const [from, to] of edges) {
    if (from === to) {
      issues.push({
        code: 'SELF_LOOP',
        detail: `Node "${from}" has an edge to itself`,
        ids: [from],
      })
    }
    if (!seen.has(from)) {
      issues.push({
        code: 'DANGLING_EDGE',
        detail: `Edge source "${from}" is not a known node`,
        ids: [from],
      })
    }
    if (!seen.has(to)) {
      issues.push({
        code: 'DANGLING_EDGE',
        detail: `Edge target "${to}" is not a known node`,
        ids: [to],
      })
    }
  }

  // Cycle: nodes the Kahn drain could not reach.
  const ids = [...seen].sort()
  const { order, drained } = kahn(ids, edges)
  if (!drained) {
    const reached = new Set(order)
    const involved = ids.filter((id) => !reached.has(id))
    issues.push({
      code: 'CYCLE',
      detail: 'Cyclic parent/child references — some nodes are unreachable from any root',
      ids: involved,
    })
  }

  return issues
}
