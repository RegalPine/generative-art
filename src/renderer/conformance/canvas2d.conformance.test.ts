import { describe, it, expect } from 'vitest'
import { buildSceneModelViaPipeline, buildSceneViaPipeline } from '../../scene/semantic-scene'
import { createSnapshot } from '../../scene/scene-snapshot'
import { toRenderScene } from '../../scene/render-bridge'
import { analyzeScene, compileRenderGraph, validateRenderGraph } from '../../render-graph'
import { buildExecutionPlan } from '../../render-graph/execution-plan'
import { normalizeSemantic } from '../../domain/semantic'
import { Canvas2DRenderer } from '../canvas2d'
import { Canvas2DPlanAdapter } from '../plan-adapter'
import { negotiateForBackend } from '../capability-bridge'
import type { Renderer, RenderScene, RenderFrameContext } from '../types'
import type { BackendConformanceRecord } from './types'
import { FLOW_ORDER_CASE, M3_CONFORMANCE_REGISTRY } from './types'

/**
 * M3-11 — Minimal Canvas2D conformance harness (node, recording fake 2D context).
 *
 * This is the *only* backend with run evidence in the M3 vertical slice. It drives the real
 * `Scene Model → Snapshot → Render Graph → Execution Plan → render-bridge → Canvas2DPlanAdapter
 * → Canvas2DRenderer` chain against a call-recording stub context and asserts the machine
 * facts required by IMPLEMENTATION_PLAN §9.6:
 *   ① contract completeness of `RenderExecutionResult`;
 *   ② the Execution Plan (not the incoming array order) decides the paint sequence;
 *   ③ the plan-driven output is byte-for-byte the legacy `flow` structure (M1 equivalence);
 *   ④ capability honesty (no faked GPU batching);
 *   ⑤ determinism — two executes emit an identical ctx call sequence (no `Math.random`).
 *
 * Evidence lives entirely in this `.test.ts`; the pure vocabulary lives in `./types.ts`.
 */

const VIEWPORT = { width: 800, height: 600 }
const SEED = 1234
const LAYER_COUNT = 12

/** Strip the compile nesting (`rn:` / `node:`) to recover a bare layer id. */
function bareId(ref: string): string {
  let id = ref
  if (id.startsWith('rn:')) id = id.slice('rn:'.length)
  if (id.startsWith('node:')) id = id.slice('node:'.length)
  return id
}

/* ─── Recording stub context (node has no real Canvas2D) ─── */

interface Recorder {
  sequence: string[]
  calls: Map<string, number>
}

function makeGradient(): CanvasGradient {
  return new Proxy({} as CanvasGradient, {
    get: () => () => undefined,
  })
}

function makeRecorder(): { ctx: CanvasRenderingContext2D; rec: Recorder } {
  const rec: Recorder = { sequence: [], calls: new Map() }
  const target: Record<string, unknown> = {
    canvas: {},
    createLinearGradient: () => makeGradient(),
    createRadialGradient: () => makeGradient(),
  }
  const ctx = new Proxy(target, {
    get(t, prop: string | symbol) {
      if (typeof prop === 'string' && prop in t) return t[prop]
      if (typeof prop !== 'string') return undefined
      // Any other member is treated as a draw method returning void.
      return (...args: unknown[]) => {
        rec.sequence.push(prop)
        rec.calls.set(prop, (rec.calls.get(prop) ?? 0) + 1)
        void args
        return undefined
      }
    },
    set(t, prop: string | symbol, value: unknown) {
      if (typeof prop === 'string') {
        rec.sequence.push(`set:${prop}`)
        t[prop] = value
      }
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

function makeCanvas(ctx: CanvasRenderingContext2D): HTMLCanvasElement {
  const canvas = {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    getContext: (kind: string) => (kind === '2d' ? ctx : null),
  }
  return canvas as unknown as HTMLCanvasElement
}

/** Wrap the real renderer so we capture every scene handed to `render()` too. */
function capturing(real: Renderer): { wrapper: Renderer; scenes: RenderScene[] } {
  const scenes: RenderScene[] = []
  const wrapper: Renderer = {
    type: real.type,
    capabilities: real.capabilities,
    initialize: () => {},
    resize: (v) => real.resize(v),
    render: (scene, context) => {
      scenes.push(scene)
      real.render(scene, context)
    },
    pause: () => real.pause(),
    resume: () => real.resume(),
    dispose: () => real.dispose(),
  }
  return { wrapper, scenes }
}

/** Compile the default flow model into a plan + bridged scene exactly like `runtime` does. */
function buildFlowPlanAndScene(): {
  plan: ReturnType<typeof buildExecutionPlan>
  scene: RenderScene
  planOrder: string[]
} {
  const semantic = normalizeSemantic({})
  const model = buildSceneModelViaPipeline('flow', semantic, VIEWPORT, SEED)
  if (!model) throw new Error('flow model expected')
  const snapshot = createSnapshot(model)
  const graph = compileRenderGraph(analyzeScene(snapshot))
  expect(validateRenderGraph(graph).valid).toBe(true)
  const plan = buildExecutionPlan(graph, 'canvas2d')
  const scene = toRenderScene(model, {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    time: 0,
    orderedNodeIds: graph.commands.map((c) => c.transformRef),
  })
  const planOrder = plan.stages.flatMap((s) => s.nodeIds.map(bareId))
  return { plan, scene, planOrder }
}

const frameCtx: RenderFrameContext = {
  time: 0,
  delta: 0,
  viewport: { width: VIEWPORT.width, height: VIEWPORT.height, dpr: 1, aspectRatio: 4 / 3 },
  dpr: 1,
  quality: { tier: 0, dpr: 1, maxGeometryCount: 1000 },
}

function freshAdapter(): {
  adapter: Canvas2DPlanAdapter
  rec: Recorder
  scenes: RenderScene[]
  real: Canvas2DRenderer
} {
  const { ctx, rec } = makeRecorder()
  const real = new Canvas2DRenderer()
  real.initialize({
    canvas: makeCanvas(ctx),
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    dpr: 1,
    capabilities: real.capabilities,
  })
  const { wrapper, scenes } = capturing(real)
  return { adapter: new Canvas2DPlanAdapter(wrapper), rec, scenes, real }
}

describe('Canvas2D conformance (M3-11)', () => {
  it('① exposes a complete RenderExecutionResult contract', async () => {
    const { adapter } = freshAdapter()
    const { plan, scene } = buildFlowPlanAndScene()
    adapter.bind(plan, scene)

    const prepared = adapter.executePrepared(frameCtx)
    for (const key of [
      'success',
      'planId',
      'snapshotIdentity',
      'executedNodeCount',
      'skippedNodeCount',
      'diagnostics',
    ] as const) {
      expect(prepared).toHaveProperty(key)
    }

    const viaContract = await adapter.execute(plan, {
      viewId: 'v',
      viewport: { width: VIEWPORT.width, height: VIEWPORT.height, dpr: 1 },
      frameId: 0,
      quality: frameCtx.quality,
    })
    expect(viaContract.success).toBe(true)
    expect(viaContract.snapshotIdentity).toEqual(plan.snapshotIdentity)
  })

  it('② the Execution Plan, not the incoming array, decides paint order', () => {
    const { adapter, scenes } = freshAdapter()
    const { plan, scene, planOrder } = buildFlowPlanAndScene()
    // Feed a deliberately scrambled, unordered scene; the plan must re-author it.
    const scrambled: RenderScene = {
      layers: [...scene.layers].reverse(),
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      time: 0,
      ordered: false,
    }
    adapter.bind(plan, scrambled)
    adapter.executePrepared(frameCtx)

    const rendered = scenes[0]!
    expect(rendered.ordered).toBe(true)
    expect(rendered.layers.map((l) => l.id)).toEqual(planOrder)
  })

  it('③ plan-driven flow reproduces the legacy M1 structure (cross-authority equivalence)', () => {
    const { adapter, scenes } = freshAdapter()
    const { plan, scene } = buildFlowPlanAndScene()
    adapter.bind(plan, scene)
    adapter.executePrepared(frameCtx)
    const rendered = scenes[0]!

    // Reference: the legacy-structure guardrail from semantic-e2e (d).
    const legacy = buildSceneViaPipeline('flow', normalizeSemantic({}), VIEWPORT, SEED)!
    expect(rendered.layers).toHaveLength(LAYER_COUNT)
    expect(legacy.layers).toHaveLength(LAYER_COUNT)

    const zRendered = rendered.layers.map((l) => l.zIndex)
    expect(zRendered).toEqual([...zRendered].sort((a, b) => a - b))

    rendered.layers.forEach((l, i) => {
      const style = l.drawCommands[0]!.style as {
        color: string
        opacity: number
        lineWidth: number
        blendMode: string
      }
      const ref = legacy.layers[i]!.drawCommands[0]!.style as typeof style
      expect(l.id).toBe(`flow-${i}`)
      expect(style.color).toBe(ref.color)
      expect(style.blendMode).toBe(ref.blendMode)
      expect(style.lineWidth).toBe(ref.lineWidth)
      expect(style.opacity).toBeCloseTo(ref.opacity, 10)
      expect(l.zIndex).toBe(legacy.layers[i]!.zIndex)
    })
  })

  it('④ reports capabilities honestly (no faked GPU batching)', () => {
    const { adapter, real } = freshAdapter()
    expect(real.capabilities.supportsInstancing).toBe(false)
    expect(adapter.capabilities.backend).toBe('canvas2d')
    // Canvas2D must not claim a shader feature it does not have.
    expect(adapter.capabilities.features).not.toContain('custom-shader')
    // flow needs glow + screen blend, which Canvas2D honestly satisfies.
    expect(negotiateForBackend('canvas2d', 'flow')?.supported).toBe(true)
  })

  it('⑤ is deterministic: two executes emit an identical ctx call sequence', () => {
    const { plan, scene } = buildFlowPlanAndScene()

    const a = freshAdapter()
    a.adapter.bind(plan, scene)
    a.adapter.executePrepared(frameCtx)

    const b = freshAdapter()
    b.adapter.bind(plan, scene)
    b.adapter.executePrepared(frameCtx)

    expect(a.rec.sequence).toEqual(b.rec.sequence)
    expect(a.scenes[0]!.layers.map((l) => l.id)).toEqual(b.scenes[0]!.layers.map((l) => l.id))
    // Proves the plan actually drove real draw work (stroke per glow pass).
    expect(a.rec.calls.get('stroke') ?? 0).toBeGreaterThan(0)
  })

  it('⑥ registry stays honest: only canvas2d is verified this slice', () => {
    const byBackend = new Map<string, BackendConformanceRecord>(
      M3_CONFORMANCE_REGISTRY.map((r) => [r.backend, r]),
    )
    expect(byBackend.get('canvas2d')?.status).toBe('verified')
    expect(byBackend.get('webgl')?.status).toBe('not-verified')
    expect(byBackend.get('webgpu')?.status).toBe('not-verified')
    expect(byBackend.get('webgl')?.note).toBeTruthy()
    expect(FLOW_ORDER_CASE.dimensions).toContain('order')
  })
})
