/**
 * M3-02 — Canvas2D Plan Adapter.
 *
 * The first concrete implementation of the (frozen) `RendererAdapter` contract: it
 * consumes a snapshot-bound {@link RenderExecutionPlan} and drives an existing renderer.
 * During M2 the plan was built and immediately discarded; here it becomes the
 * authoritative paint order — the adapter re-sequences the scene layers exactly as the
 * compiled stages specify, marks the scene `ordered`, and delegates to the wrapped
 * `Renderer.render`. Because it wraps the SAME `Canvas2DRenderer` instance the runtime
 * already uses (via the `Renderer` interface), the existing frame loop and the
 * `render-path` benchmark's prototype capture are untouched.
 *
 * The contract's `execute()` is async and carries no scene payload (see adapter.ts
 * header), so the concrete class adds a `bind(plan, scene)` step — the scene is bound
 * once per snapshot, cached, and reused across frames. A sync `executePrepared()` fast
 * path exists for the frame loop so no hot path awaits.
 */

import type { Renderer, RenderScene, RenderFrameContext } from './types'
import type {
  RendererAdapter,
  RendererCapabilities as AdapterRendererCapabilities,
  RenderExecutionContext,
  RenderExecutionResult,
} from '../render-graph/adapter'
import type { RenderExecutionPlan } from '../render-graph/execution-plan'
import { toAdapterCapabilities } from './capability-bridge'

/**
 * Recover the render-layer id from a plan node reference. The compile step nests ids as
 * `rn:` + scene-node id (`node:<curveId>`), while layers are keyed by the bare curve id
 * (see `render-bridge.sourceIdOf`) — strip both optional prefixes so they reconcile.
 */
function layerIdOf(ref: string): string {
  let id = ref
  if (id.startsWith('rn:')) id = id.slice('rn:'.length)
  if (id.startsWith('node:')) id = id.slice('node:'.length)
  return id
}

interface BoundPlan {
  readonly planId: string
  readonly identityKey: string
  readonly snapshotIdentity: RenderExecutionPlan['snapshotIdentity']
  readonly scene: RenderScene
  readonly executedNodeCount: number
  readonly skippedNodeCount: number
}

/** Stable cache key for a plan's snapshot identity (rebind only when it changes). */
function identityKeyOf(plan: RenderExecutionPlan): string {
  const { sceneId, revision, contentHash } = plan.snapshotIdentity
  return `${sceneId}:${revision}:${contentHash}`
}

/**
 * Re-sequence `scene.layers` to the plan's materialized stage order. Layers not named by
 * the plan are appended (defensive: never silently drop a drawable layer). Returns the
 * executed/skipped counts for the honest {@link RenderExecutionResult}.
 */
function orderLayersByPlan(
  scene: RenderScene,
  plan: RenderExecutionPlan,
): { layers: RenderScene['layers']; executed: number; skipped: number } {
  const byId = new Map(scene.layers.map((l) => [l.id, l]))
  const ordered: RenderScene['layers'] = []
  const seen = new Set<string>()
  let executed = 0
  let skipped = 0
  for (const stage of plan.stages) {
    for (const nodeId of stage.nodeIds) {
      const id = layerIdOf(nodeId)
      const layer = byId.get(id)
      if (layer && !seen.has(layer.id)) {
        ordered.push(layer)
        seen.add(layer.id)
        executed += 1
      } else if (!layer) {
        skipped += 1
      }
    }
  }
  for (const layer of scene.layers) {
    if (!seen.has(layer.id)) ordered.push(layer)
  }
  return { layers: ordered, executed, skipped }
}

/** Canvas2D implementation of the frozen `RendererAdapter` contract. */
export class Canvas2DPlanAdapter implements RendererAdapter {
  readonly capabilities: AdapterRendererCapabilities
  private bound: BoundPlan | null = null

  constructor(private readonly renderer: Renderer) {
    this.capabilities = toAdapterCapabilities(renderer.capabilities)
  }

  /** The wrapped renderer owns initialization; nothing extra to acquire here. */
  async initialize(): Promise<void> {
    // no-op: the runtime initializes the underlying Canvas2DRenderer.
  }

  /** Bind a plan to a scene. Reuses the cached ordering while plan + snapshot identity hold. */
  bind(plan: RenderExecutionPlan, scene: RenderScene): void {
    const key = identityKeyOf(plan)
    if (this.bound && this.bound.planId === plan.planId && this.bound.identityKey === key) return
    const { layers, executed, skipped } = orderLayersByPlan(scene, plan)
    this.bound = {
      planId: plan.planId,
      identityKey: key,
      snapshotIdentity: plan.snapshotIdentity,
      scene: { ...scene, layers, ordered: true },
      executedNodeCount: executed,
      skippedNodeCount: skipped,
    }
  }

  /** True once a plan has been bound (guards the frame fast path). */
  get isBound(): boolean {
    return this.bound !== null
  }

  /** Synchronous frame-loop path: render the plan-ordered scene and report counts. */
  executePrepared(context: RenderFrameContext): RenderExecutionResult {
    if (!this.bound) throw new Error('Canvas2DPlanAdapter.executePrepared() called before bind()')
    this.renderer.render(this.bound.scene, context)
    return this.result(true, this.bound)
  }

  /** Contract path (async). Draws the bound scene; a mismatched/unbound plan is a no-op. */
  async execute(
    plan: RenderExecutionPlan,
    context: RenderExecutionContext,
  ): Promise<RenderExecutionResult> {
    if (!this.bound || this.bound.planId !== plan.planId) {
      // No scene bound for this plan → cannot draw blind; report an honest non-execution.
      return {
        success: false,
        planId: plan.planId,
        snapshotIdentity: plan.snapshotIdentity,
        executedNodeCount: 0,
        skippedNodeCount: plan.stages.reduce((n, s) => n + s.nodeIds.length, 0),
        diagnostics: [
          {
            code: 'no-bound-scene',
            severity: 'warning',
            message: 'RendererAdapter.execute() invoked without a matching bound scene',
            ids: [plan.planId],
          },
        ],
      }
    }
    this.renderer.render(this.bound.scene, {
      time: context.frameId,
      delta: 0,
      viewport: {
        ...context.viewport,
        aspectRatio: context.viewport.width / context.viewport.height,
      },
      dpr: context.viewport.dpr,
      quality: context.quality,
    })
    return this.result(true, this.bound)
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.resize({ width, height, dpr: pixelRatio })
  }

  async dispose(): Promise<void> {
    this.bound = null
  }

  private result(success: boolean, bound: BoundPlan): RenderExecutionResult {
    return {
      success,
      planId: bound.planId,
      snapshotIdentity: bound.snapshotIdentity,
      executedNodeCount: bound.executedNodeCount,
      skippedNodeCount: bound.skippedNodeCount,
      diagnostics: [],
    }
  }
}
