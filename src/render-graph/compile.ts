/**
 * M2-07 — Graph Compilation (compile stage 2): resolved scene inputs → an immutable
 * {@link RenderGraph} (GAP-004 / GAP-031).
 *
 * The composite paint order is **materialized once here** into an ordered command list
 * via the deterministic {@link compareRenderOrderKey} — this is the structural fix for
 * the legacy behaviour of re-sorting `layer.drawCommands` every frame
 * (`src/renderer/canvas2d.ts`). Commands are fully typed (`geometryRef` / `materialRef`
 * / `transformRef` / `sortKey`), so no `unknown[]` payload survives into the graph.
 *
 * This slice compiles in FULL mode only. `affectedNodeIds` is accepted as the reserved
 * incremental-invalidation input (from Step 5) but is not consumed yet; TARGETED reuse
 * lands with the backend wiring (M3). Compilation is a pure function of its inputs, so
 * the same resolved inputs always yield a byte-identical graph (AC-010 equivalence).
 */

import { hashOf } from '../pipeline'
import type {
  RenderCommand,
  RenderEdge,
  RenderGraph,
  RenderNode,
  RenderPass,
  RenderResource,
} from './types'
import { compareRenderOrderKey, makeRenderOrderKey } from './types'
import type { ResolvedRenderInputs, AnalyzedRenderInput } from './analyze'

export interface CompileOptions {
  readonly graphId?: string
  readonly viewId?: string
  /** Reserved (Step 5 output): not consumed in FULL mode this slice. */
  readonly affectedNodeIds?: readonly string[]
}

const CLEAR_NODE_ID = 'rn:clear'
const TARGET_RESOURCE_ID = 'res:target'
const geoResId = (nodeId: string): string => `res:geo:${nodeId}`
const matResId = (nodeId: string): string => `res:mat:${nodeId}`
const renderNodeId = (nodeId: string): string => `rn:${nodeId}`
const commandId = (nodeId: string): string => `cmd:${nodeId}`

/** Sort key for one analyzed node (layer → zIndex → sceneOrder → stableId). */
function orderKeyOf(input: AnalyzedRenderInput): RenderCommand['sortKey'] {
  return makeRenderOrderKey(input.layer, input.zIndex, input.sceneOrder, input.nodeId)
}

/**
 * Compile resolved inputs into an immutable render graph. Visible nodes become typed
 * draw commands ordered once; a single clear pass precedes the composite draw pass.
 */
export function compileRenderGraph(
  inputs: ResolvedRenderInputs,
  opts: CompileOptions = {},
): RenderGraph {
  // Materialize the paint order exactly once (fix for per-frame re-sorting).
  const ordered = [...inputs.visibleNodes].sort((a, b) =>
    compareRenderOrderKey(orderKeyOf(a), orderKeyOf(b)),
  )

  const nodes: RenderNode[] = []
  const resources: RenderResource[] = []
  const commands: RenderCommand[] = []
  const edges: RenderEdge[] = []

  // Clear node + frame render target.
  nodes.push({
    id: CLEAR_NODE_ID,
    kind: 'clear',
    source: { sceneId: inputs.snapshotIdentity.sceneId },
    inputs: [],
    outputs: [{ id: 'out', resourceId: TARGET_RESOURCE_ID }],
    state: { visible: true, opacity: 1 },
    order: -1,
  })
  resources.push({
    id: TARGET_RESOURCE_ID,
    kind: 'render-target',
    descriptor: { width: inputs.width, height: inputs.height },
    lifetime: 'frame',
    version: 1,
  })

  ordered.forEach((input, index) => {
    const geoId = geoResId(input.nodeId)
    const matId = matResId(input.nodeId)
    const nodeId = renderNodeId(input.nodeId)

    resources.push({
      id: geoId,
      kind: 'geometry',
      descriptor: {
        elementCount: input.controlPoints.length,
        contentHash: hashOf(input.controlPoints),
      },
      lifetime: 'snapshot',
      version: 1,
    })
    resources.push({
      id: matId,
      kind: 'material',
      descriptor: {
        format: input.blendMode,
        contentHash: hashOf({
          c: input.color,
          o: input.opacity,
          lw: input.lineWidth,
          bl: input.blur,
        }),
      },
      lifetime: 'snapshot',
      version: 1,
    })

    nodes.push({
      id: nodeId,
      kind: 'draw-geometry',
      source: {
        sceneId: inputs.snapshotIdentity.sceneId,
        nodeId: input.nodeId,
        geometryId: geoId,
        materialId: matId,
      },
      inputs: [
        { id: 'geometry', resourceId: geoId },
        { id: 'material', resourceId: matId },
      ],
      outputs: [{ id: 'target', resourceId: TARGET_RESOURCE_ID }],
      state: { visible: true, opacity: input.opacity, blendMode: input.blendMode },
      order: index,
    })

    commands.push({
      id: commandId(input.nodeId),
      nodeRef: nodeId,
      geometryRef: geoId,
      materialRef: matId,
      transformRef: input.nodeId,
      sortKey: orderKeyOf(input),
    })

    // Execution chain: clear → first draw → … → last draw (single ordered composite).
    // Resource access is expressed via node ports + pass reads/writes (§5.5), not as
    // node→node edges, so the execution/ordering graph stays an acyclic dependency DAG.
    const prevId = index === 0 ? CLEAR_NODE_ID : renderNodeId(ordered[index - 1]!.nodeId)
    edges.push({
      id: `e-exec:${prevId}->${nodeId}`,
      fromNodeId: prevId,
      toNodeId: nodeId,
      kind: index === 0 ? 'execution' : 'ordering',
      resourceId: index === 0 ? TARGET_RESOURCE_ID : undefined,
    })
  })

  const commandIds = commands.map((c) => c.id)
  const passes: RenderPass[] = [
    {
      id: 'pass:clear',
      order: 0,
      commandIds: [],
      reads: [],
      writes: [{ resourceId: TARGET_RESOURCE_ID, access: 'write' }],
    },
  ]
  if (commandIds.length > 0) {
    passes.push({
      id: 'pass:draw',
      order: 1,
      commandIds,
      reads: [{ resourceId: TARGET_RESOURCE_ID, access: 'read' }],
      writes: [{ resourceId: TARGET_RESOURCE_ID, access: 'write' }],
      composite: { operator: 'over', clipToContent: false },
    })
  }

  return Object.freeze({
    graphId: opts.graphId ?? `graph:${inputs.snapshotIdentity.contentHash}`,
    sceneId: inputs.snapshotIdentity.sceneId,
    snapshotIdentity: inputs.snapshotIdentity,
    viewId: opts.viewId ?? inputs.viewId,
    version: 1,
    nodes: Object.freeze(nodes),
    edges: Object.freeze(edges),
    resources: Object.freeze(resources),
    passes: Object.freeze(passes),
    commands: Object.freeze(commands),
    metadata: Object.freeze({ width: inputs.width, height: inputs.height }),
  })
}
