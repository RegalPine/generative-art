import { describe, it, expect } from 'vitest'
import { Canvas2DPlanAdapter } from './plan-adapter'
import type { Renderer, RenderScene, RenderLayer, RenderFrameContext } from './types'
import type { RenderExecutionPlan } from '../render-graph/execution-plan'
import type { RenderExecutionContext } from '../render-graph/adapter'

/**
 * M3-02 — Canvas2D Plan Adapter (node).
 *
 * Drives `Canvas2DPlanAdapter` with a recording fake renderer to prove the Execution Plan
 * becomes the authoritative paint order, the bind cache only re-sequences on a snapshot
 * change, execution counts are honest, and resize never silently drops a bound plan.
 */

function layer(id: string, zIndex: number): RenderLayer {
  return { id, drawCommands: [{ type: 'curve', path: null, style: null }], zIndex, opacity: 1 }
}

function makePlan(revision: number, stagesNodeIds: string[][]): RenderExecutionPlan {
  return {
    planId: 'plan:g1:canvas2d',
    graphId: 'g1',
    snapshotIdentity: { sceneId: 'scene-1', revision, contentHash: `h${revision}` },
    rendererId: 'canvas2d',
    stages: stagesNodeIds.map((nodeIds, i) => ({
      stageId: `stage:${i}`,
      nodeIds,
      dependencies: [],
      parallelizable: false,
    })),
    resources: [],
    diagnostics: [],
  }
}

interface FakeRenderer {
  renderer: Renderer
  renders: RenderScene[]
  resizes: Array<{ width: number; height: number; dpr: number }>
}

function fakeRenderer(): FakeRenderer {
  const renders: RenderScene[] = []
  const resizes: Array<{ width: number; height: number; dpr: number }> = []
  const renderer: Renderer = {
    type: 'canvas2d',
    capabilities: {
      type: 'canvas2d',
      supportsBlendModes: ['screen'],
      supportsBlur: true,
      supportsGlow: true,
      supportsOffscreen: false,
      supportsInstancing: false,
      supportsHighDensity: true,
      maxTextureSize: 4096,
    },
    initialize: () => {},
    resize: (v) => {
      resizes.push(v)
    },
    render: (scene) => {
      renders.push(scene)
    },
    pause: () => {},
    resume: () => {},
    dispose: () => {},
  }
  return { renderer, renders, resizes }
}

const frameCtx: RenderFrameContext = {
  time: 0,
  delta: 0,
  viewport: { width: 10, height: 10, dpr: 1, aspectRatio: 1 },
  dpr: 1,
  quality: { tier: 0, dpr: 1, maxGeometryCount: 1000 },
}

const execCtx: RenderExecutionContext = {
  viewId: 'v1',
  viewport: { width: 10, height: 10, dpr: 1 },
  frameId: 0,
  quality: { tier: 0, dpr: 1, maxGeometryCount: 1000 },
}

const idsOf = (scene: RenderScene): string[] => scene.layers.map((l) => l.id)

describe('Canvas2DPlanAdapter (M3-02)', () => {
  it('re-sequences layers to the plan stage order and reports honest counts', () => {
    const { renderer, renders } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    // Scene arrives scrambled relative to the plan; plan order is a → b → c.
    const scene: RenderScene = {
      layers: [layer('c', 0), layer('a', 1), layer('b', 2)],
      width: 10,
      height: 10,
      time: 0,
    }
    const plan = makePlan(1, [['rn:node:a', 'rn:node:b', 'rn:node:c']])
    adapter.bind(plan, scene)

    const result = adapter.executePrepared(frameCtx)
    expect(result.success).toBe(true)
    expect(result.executedNodeCount).toBe(3)
    expect(result.skippedNodeCount).toBe(0)
    expect(result.planId).toBe(plan.planId)
    expect(result.snapshotIdentity).toEqual(plan.snapshotIdentity)
    // The scene actually painted is plan-ordered and flagged `ordered`.
    expect(idsOf(renders[0]!)).toEqual(['a', 'b', 'c'])
    expect(renders[0]!.ordered).toBe(true)
  })

  it('appends layers the plan never named rather than dropping them', () => {
    const { renderer, renders } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    const scene: RenderScene = {
      layers: [layer('a', 0), layer('ghost', 1), layer('b', 2)],
      width: 10,
      height: 10,
      time: 0,
    }
    adapter.bind(makePlan(1, [['rn:node:b', 'rn:node:a', 'rn:node:unknown']]), scene)
    adapter.executePrepared(frameCtx)
    // Both plan-named layers executed (a, b); the ghost is appended; unknown counted skipped.
    expect(idsOf(renders[0]!)).toEqual(['b', 'a', 'ghost'])
    expect(renders[0]!.layers).toHaveLength(3)
  })

  it('reuses the cached order across frames of the same snapshot (no re-bind)', () => {
    const { renderer } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    const plan = makePlan(1, [['rn:node:a', 'rn:node:b']])
    const scene1: RenderScene = {
      layers: [layer('b', 0), layer('a', 1)],
      width: 10,
      height: 10,
      time: 0,
    }
    adapter.bind(plan, scene1)
    // A later frame hands a *different* scene object but the same plan identity → must be ignored.
    const scene2: RenderScene = {
      layers: [layer('zzz', 0)],
      width: 10,
      height: 10,
      time: 5,
    }
    adapter.bind(plan, scene2)
    const result = adapter.executePrepared(frameCtx)
    expect(result.executedNodeCount).toBe(2)
    expect(result.skippedNodeCount).toBe(0)
    // Bound to scene1 (a,b), not scene2 (zzz).
    expect(result.snapshotIdentity.contentHash).toBe('h1')
  })

  it('re-sequences only when the snapshot identity changes', () => {
    const { renderer, renders } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    const scene: RenderScene = {
      layers: [layer('a', 0), layer('b', 1)],
      width: 10,
      height: 10,
      time: 0,
    }
    adapter.bind(makePlan(1, [['rn:node:a', 'rn:node:b']]), scene)
    adapter.bind(makePlan(2, [['rn:node:b', 'rn:node:a']]), scene)
    adapter.executePrepared(frameCtx)
    // revision 2 plan flipped the order → the rebind took effect.
    expect(idsOf(renders[0]!)).toEqual(['b', 'a'])
  })

  it('is deterministic: two fresh adapters over the same plan agree on the order', () => {
    const a = new Canvas2DPlanAdapter(fakeRenderer().renderer)
    const b = new Canvas2DPlanAdapter(fakeRenderer().renderer)
    const scene: RenderScene = {
      layers: [layer('c', 0), layer('b', 1), layer('a', 2)],
      width: 10,
      height: 10,
      time: 0,
    }
    const plan = makePlan(1, [['rn:node:a', 'rn:node:c'], ['rn:node:b']])
    a.bind(plan, scene)
    b.bind(plan, scene)
    const ra = a.executePrepared(frameCtx)
    const rb = b.executePrepared(frameCtx)
    expect(ra.executedNodeCount).toBe(rb.executedNodeCount)
    expect(ra.executedNodeCount).toBe(3)
  })

  it('resize forwards to the renderer without invalidating the bound plan', () => {
    const { renderer, resizes } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    adapter.bind(makePlan(1, [['rn:node:a', 'rn:node:b']]), {
      layers: [layer('a', 0), layer('b', 1)],
      width: 10,
      height: 10,
      time: 0,
    })
    adapter.resize(20, 30, 2)
    expect(resizes).toEqual([{ width: 20, height: 30, dpr: 2 }])
    expect(adapter.isBound).toBe(true)
    const result = adapter.executePrepared(frameCtx)
    expect(result.executedNodeCount).toBe(2)
  })

  it('contract execute() honestly reports a non-execution when no matching scene is bound', async () => {
    const { renderer } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    const orphan = makePlan(9, [['rn:node:x', 'rn:node:y']])
    const result = await adapter.execute(orphan, execCtx)
    expect(result.success).toBe(false)
    expect(result.executedNodeCount).toBe(0)
    expect(result.skippedNodeCount).toBe(2)
    expect(result.diagnostics[0]?.code).toBe('no-bound-scene')
  })

  it('contract execute() renders the bound scene when the plan matches', async () => {
    const { renderer, renders } = fakeRenderer()
    const adapter = new Canvas2DPlanAdapter(renderer)
    const plan = makePlan(1, [['rn:node:a', 'rn:node:b']])
    adapter.bind(plan, {
      layers: [layer('b', 0), layer('a', 1)],
      width: 10,
      height: 10,
      time: 0,
    })
    const result = await adapter.execute(plan, execCtx)
    expect(result.success).toBe(true)
    expect(result.executedNodeCount).toBe(2)
    expect(idsOf(renders[0]!)).toEqual(['a', 'b'])
  })
})
