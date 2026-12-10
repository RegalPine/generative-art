/**
 * M2-07 — Graph Validation (compile stage 3) (AC-008 / AC-009).
 *
 * Two families of checks over a {@link RenderGraph}:
 *  1. **Reference integrity** — every edge / command / pass / port resolves to a real
 *     node or resource (§4.5, §5.1).
 *  2. **DAG legality** — the execution + ordering edges must form an acyclic graph,
 *     reused from the generic Step-2 {@link validateDag} (Kahn) primitives.
 *  3. **Resource hazards** — no read may depend on a value no earlier pass produced
 *     (read-before-write), and no node may write a resource its pass does not declare
 *     (hidden-write, §5.5 "禁止隐藏资源写入依赖"). Snapshot-lifetime resources are
 *     treated as pre-existing inputs.
 *
 * A failing graph must not reach execution (§8.1), so the compiler output is validated
 * before it is handed to the executor. Pure and deterministic; no renderer imports.
 */

import { validateDag, type DagEdge } from '../scene/dag'
import type { RenderGraph, RenderNode, RenderPass } from './types'

export type RenderGraphIssueCode =
  | 'DANGLING_NODE_REF'
  | 'DANGLING_RESOURCE_REF'
  | 'DEPENDENCY_CYCLE'
  | 'READ_BEFORE_WRITE'
  | 'HIDDEN_WRITE'
  | 'DUPLICATE_ID'

export interface RenderGraphIssue {
  readonly code: RenderGraphIssueCode
  readonly detail: string
  readonly ids: readonly string[]
}

export interface RenderGraphValidationResult {
  readonly valid: boolean
  readonly errors: readonly RenderGraphIssue[]
  readonly warnings: readonly RenderGraphIssue[]
}

/** Resources that already exist before any pass runs (pre-bound inputs). */
const PREEXISTING_LIFETIMES = new Set(['snapshot', 'runtime', 'persistent'])

export function validateRenderGraph(graph: RenderGraph): RenderGraphValidationResult {
  const errors: RenderGraphIssue[] = []
  const warnings: RenderGraphIssue[] = []

  const nodeIds = new Set<string>()
  for (const n of graph.nodes) {
    if (nodeIds.has(n.id)) {
      errors.push({
        code: 'DUPLICATE_ID',
        detail: `RenderNode "${n.id}" declared twice`,
        ids: [n.id],
      })
    }
    nodeIds.add(n.id)
  }
  const resourceIds = new Set(graph.resources.map((r) => r.id))

  // (1) Reference integrity — edges.
  for (const e of graph.edges) {
    if (!nodeIds.has(e.fromNodeId) || !nodeIds.has(e.toNodeId)) {
      errors.push({
        code: 'DANGLING_NODE_REF',
        detail: `Edge "${e.id}" references an unknown node`,
        ids: [e.fromNodeId, e.toNodeId].filter((id) => !nodeIds.has(id)),
      })
    }
    if (e.resourceId !== undefined && !resourceIds.has(e.resourceId)) {
      errors.push({
        code: 'DANGLING_RESOURCE_REF',
        detail: `Edge "${e.id}" references unknown resource`,
        ids: [e.resourceId],
      })
    }
  }
  // (1b) Reference integrity — commands.
  for (const c of graph.commands) {
    if (!nodeIds.has(c.nodeRef)) {
      errors.push({
        code: 'DANGLING_NODE_REF',
        detail: `Command "${c.id}" references unknown node`,
        ids: [c.nodeRef],
      })
    }
    for (const ref of [c.geometryRef, c.materialRef]) {
      if (!resourceIds.has(ref)) {
        errors.push({
          code: 'DANGLING_RESOURCE_REF',
          detail: `Command "${c.id}" references unknown resource`,
          ids: [ref],
        })
      }
    }
  }
  // (1c) Reference integrity — pass command ids + resource accesses + node ports.
  const commandIds = new Set(graph.commands.map((c) => c.id))
  for (const p of graph.passes) {
    for (const cid of p.commandIds) {
      if (!commandIds.has(cid)) {
        errors.push({
          code: 'DANGLING_NODE_REF',
          detail: `Pass "${p.id}" lists unknown command`,
          ids: [cid],
        })
      }
    }
    for (const a of [...p.reads, ...p.writes]) {
      if (!resourceIds.has(a.resourceId)) {
        errors.push({
          code: 'DANGLING_RESOURCE_REF',
          detail: `Pass "${p.id}" accesses unknown resource`,
          ids: [a.resourceId],
        })
      }
    }
  }
  for (const n of graph.nodes) {
    for (const port of [...n.inputs, ...n.outputs]) {
      if (port.resourceId !== undefined && !resourceIds.has(port.resourceId)) {
        errors.push({
          code: 'DANGLING_RESOURCE_REF',
          detail: `Node "${n.id}" port references unknown resource`,
          ids: [port.resourceId],
        })
      }
    }
  }

  // (2) DAG legality over the dependency-bearing edges (execution + ordering).
  const depIds: string[] = []
  for (const n of graph.nodes) if (!depIds.includes(n.id)) depIds.push(n.id)
  const depEdges: DagEdge[] = graph.edges
    .filter((e) => (e.kind === 'execution' || e.kind === 'ordering') && e.fromNodeId !== e.toNodeId)
    .map((e) => [e.fromNodeId, e.toNodeId] as const)
  for (const issue of validateDag(depIds, depEdges)) {
    if (issue.code === 'CYCLE' || issue.code === 'SELF_LOOP') {
      errors.push({ code: 'DEPENDENCY_CYCLE', detail: issue.detail, ids: issue.ids })
    }
  }

  // (3) Resource hazards, walking passes in deterministic order.
  const nodesById = new Map<string, RenderNode>(graph.nodes.map((n) => [n.id, n]))
  const commandsById = new Map(graph.commands.map((c) => [c.id, c]))
  const preexisting = new Set(
    graph.resources.filter((r) => PREEXISTING_LIFETIMES.has(r.lifetime)).map((r) => r.id),
  )
  const writtenBefore = new Set<string>(preexisting)
  const orderedPasses: readonly RenderPass[] = [...graph.passes].sort((a, b) => a.order - b.order)

  for (const p of orderedPasses) {
    const declaredWrites = new Set(p.writes.map((w) => w.resourceId))
    // Hidden write: a command's node writes a resource the pass does not declare.
    for (const cid of p.commandIds) {
      const cmd = commandsById.get(cid)
      const node = cmd ? nodesById.get(cmd.nodeRef) : undefined
      if (!node) continue
      for (const out of node.outputs) {
        if (out.resourceId && !declaredWrites.has(out.resourceId)) {
          errors.push({
            code: 'HIDDEN_WRITE',
            detail: `Pass "${p.id}" executes a node writing undeclared resource "${out.resourceId}"`,
            ids: [p.id, out.resourceId],
          })
        }
      }
    }
    // Read-before-write: reading a non-pre-existing resource no earlier pass produced.
    for (const a of p.reads) {
      if (!writtenBefore.has(a.resourceId)) {
        errors.push({
          code: 'READ_BEFORE_WRITE',
          detail: `Pass "${p.id}" reads "${a.resourceId}" before any pass produced it`,
          ids: [p.id, a.resourceId],
        })
      }
    }
    for (const w of p.writes) writtenBefore.add(w.resourceId)
  }

  return Object.freeze({
    valid: errors.length === 0,
    errors: Object.freeze(errors),
    warnings: Object.freeze(warnings),
  })
}
