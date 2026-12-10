/**
 * M2-08 — Render Execution Plan (executor output stage 1).
 *
 * A backend-neutral, snapshot-bound plan derived from a validated {@link RenderGraph}:
 * it lists ordered execution stages (one per pass), the compiled resource set and any
 * diagnostics. It carries NO renderer handles and performs no drawing — actually
 * executing it against Canvas2D is deferred to M3-02 (TD-002). The plan MUST bind the
 * RenderGraph + Snapshot identity it was derived from (§9.5).
 *
 * Contract source: `docs/writing-block (19).md` §9.4 (stage) / §9.5 (plan).
 */

import type { RenderGraph, SnapshotIdentity } from './types'

export interface RenderExecutionStage {
  readonly stageId: string
  readonly nodeIds: readonly string[]
  readonly dependencies: readonly string[]
  readonly parallelizable: boolean
}

export interface CompiledRenderResource {
  readonly resourceId: string
  readonly kind: RenderGraph['resources'][number]['kind']
  readonly lifetime: RenderGraph['resources'][number]['lifetime']
  readonly version: number
  readonly contentHash?: string
}

export interface RenderDiagnostic {
  readonly code: string
  readonly severity: 'info' | 'warning' | 'error'
  readonly message: string
  readonly ids?: readonly string[]
}

export interface RenderExecutionPlan {
  readonly planId: string
  readonly graphId: string
  readonly snapshotIdentity: SnapshotIdentity
  readonly rendererId: string
  readonly stages: readonly RenderExecutionStage[]
  readonly resources: readonly CompiledRenderResource[]
  readonly diagnostics: readonly RenderDiagnostic[]
}

/**
 * Build an execution plan from a compiled graph. Passes become ordered stages; the
 * opaque ordering chain (transparent blend order, §7.3) is preserved by marking stages
 * non-parallelizable, so an executor must run them in the materialized order.
 */
export function buildExecutionPlan(graph: RenderGraph, rendererId: string): RenderExecutionPlan {
  const nodesById = new Map(graph.nodes.map((n) => [n.id, n]))
  const commandsById = new Map(graph.commands.map((c) => [c.id, c]))
  const orderedPasses = [...graph.passes].sort((a, b) => a.order - b.order)

  const stages: RenderExecutionStage[] = []
  let previousStageId: string | undefined
  for (const pass of orderedPasses) {
    const nodeIds = pass.commandIds
      .map((cid) => commandsById.get(cid))
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map((c) => c.nodeRef)
      .filter((id) => nodesById.has(id))
    if (nodeIds.length === 0 && previousStageId === undefined && pass.id !== 'pass:clear') continue
    stages.push({
      stageId: `stage:${pass.id}`,
      nodeIds,
      dependencies: previousStageId ? [previousStageId] : [],
      // Strict composite order → never parallelized in this slice.
      parallelizable: false,
    })
    previousStageId = `stage:${pass.id}`
  }

  const resources: CompiledRenderResource[] = graph.resources.map((r) => ({
    resourceId: r.id,
    kind: r.kind,
    lifetime: r.lifetime,
    version: r.version,
    contentHash: r.descriptor.contentHash,
  }))

  return Object.freeze({
    planId: `plan:${graph.graphId}:${rendererId}`,
    graphId: graph.graphId,
    snapshotIdentity: graph.snapshotIdentity,
    rendererId,
    stages: Object.freeze(stages),
    resources: Object.freeze(resources),
    diagnostics: Object.freeze<RenderDiagnostic[]>([]),
  })
}
