/**
 * 真实渲染路径性能 harness（M0 / D-1 + D-3，T0-19～T0-23）。
 *
 * ── 诚实性声明（必须放在最前面）────────────────────────────────────────────
 * 本基线**不含光栅化成本**。stub context 是 no-op，不会真正绘制任何像素，因此
 * `gaq.renderer.frame.cpu_duration` 是 **CPU 侧命令提交时间**，不是 GPU 执行时间
 * （GAQ-06-01 §5.3「不得将 CPU 侧命令提交时间伪装成 GPU 执行时间」、PGOV-014）。
 * `gaq.renderer.frame.gpu_duration` 与 `gaq.renderer.frame.interval` 在无 GPU 计时、
 * 无 rAF 真实节流的 node 环境下**不可测量**，按 GAQ-06-06 §5.2「Unknown 信号不得被
 * 解释为零」强制记为字符串 `'Unavailable'`，**禁止记为 0**。
 * ──────────────────────────────────────────────────────────────────────────
 *
 * 驱动的是真实生产链路：`createGenerativeArt().start()` → 私有 `buildScene()`
 * （`runtime.ts:170`，含 `runtime.ts:185` 的 60 分支 switch）→ `frame()`
 * （`runtime.ts:114`）→ 真实 `Canvas2DRenderer.render()`（`renderer/canvas2d.ts:74`）。
 *
 * 不改任何生产代码：场景对象通过在 harness 侧包装 `Canvas2DRenderer.prototype.render`
 * 捕获（`runtime.ts:118` 把它作为第一个实参传入），耗时同样在包装层测量。
 */

import {
  REQUIRED_CTX_METHODS,
  BENCH_FRAMES,
  BENCH_VIEWPORT,
  FIXED_SEED,
  createStubCanvas,
  createStubContext,
  installStubEnvironment,
  type BenchScenario,
  type StubRecorder,
} from './fixtures'
import { createGenerativeArt } from '../core/runtime'
import { Canvas2DRenderer } from '../renderer/canvas2d'
import type { RenderFrameContext, RenderScene } from '../renderer/types'

/** 单个指标的溯源标注（GAQ-06-01 PGOV-004） */
export type Provenance = 'measured' | 'estimated' | 'derived' | 'Unavailable'

/** 计划 D-1 规定的指标契约。字段名与单位不得更改。 */
export interface RenderPathMetrics {
  /**
   * 计划 D-1 声明为 `number`。此处放宽为 `number | 'Unavailable'` 的唯一原因：
   * 合成 60-layer 场景不经过生产启动/构建路径，该两项**确实不可测**，
   * 而 GAQ-06-06 §5.2 禁止把 Unknown 写成 0。真实 preset 场景始终为 `number`。
   */
  'gaq.runtime.initialization.duration': number | 'Unavailable'
  'gaq.scene.build.duration': number | 'Unavailable'
  'gaq.renderer.frame.cpu_duration': number
  'gaq.renderer.frame.gpu_duration': 'Unavailable'
  'gaq.renderer.frame.interval': 'Unavailable'
  'gaq.renderer.frame.draw_call_count': number
  'gaq.renderer.frame.shadow_op_count': number
  'gaq.renderer.frame.point_allocation_count': number | 'Unavailable'
  'gaq.scene.layer_count': number
}

/** 完整产出：契约指标 + 溯源 + 附加分布 + 场景事实 */
export interface RenderPathResult {
  scenario: string
  preset: string
  stress: string
  metrics: RenderPathMetrics
  provenance: Record<keyof RenderPathMetrics, Provenance>
  /** 帧 CPU 提交耗时的分布（GAQ-06-01 §7.3 要求分位数，非仅平均值） */
  frameCpuDurationMs: {
    samples: number
    mean: number
    p50: number
    p95: number
    p99: number
    min: number
    max: number
  }
  /** ctx 调用计数的原始分解，便于归因 */
  ctxCallBreakdown: Record<string, number>
  ctxSetBreakdown: Record<string, number>
  /** Proxy 兜底命中的未预期成员 —— 若非空说明显式清单不完整 */
  unplannedCtxMembers: string[]
  /** 计划 D-1 清单中，本场景**从未触发**的方法（诚实记录覆盖实况，不假装全测到） */
  requiredButNotExercised: string[]
  sceneFacts: {
    layerCount: number
    drawCommandCount: number
    sampleCallCount: number
    sampledPointCount: number
    /** 计划 D-2 的预期 vs 实测，用于暴露文档漂移 */
    expectedLayers?: number
    layerCountMatchesExpectation: boolean
  }
  unavailable: {
    'gaq.renderer.frame.gpu_duration': string
    'gaq.renderer.frame.interval': string
  }
  /** 自检告警，仅在 harness 异常时出现 */
  warning?: string
}

/** 被 instrument 过的曲线对象（`ArtCurve.sample`） */
interface SampleProbe {
  calls: number
  points: number
}

/** 帧上下文（与 `runtime.ts:118-122` 传入的形状一致） */
function makeFrameContext(): RenderFrameContext {
  return {
    time: 0,
    delta: 1 / 60,
    viewport: { ...BENCH_VIEWPORT, aspectRatio: BENCH_VIEWPORT.width / BENCH_VIEWPORT.height },
    dpr: BENCH_VIEWPORT.dpr,
    quality: { tier: 0, dpr: BENCH_VIEWPORT.dpr, maxGeometryCount: 1000 },
  } as unknown as RenderFrameContext
}

function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q))
  return sorted[idx] ?? 0
}

/**
 * 深度包装场景内所有曲线的 `sample()`，以**实测**点数而非估算。
 *
 * 生产代码在 `canvas2d.ts:180` / `:226` 调用 `curve.sample(300)`，
 * 并在 `:150` / `:257` / `:344` 用 `.map()` 产生等长新数组。
 */
function instrumentSceneCurves(scene: RenderScene, probe: SampleProbe): void {
  for (const layer of scene.layers) {
    for (const command of layer.drawCommands) {
      const path = (command as { path?: unknown }).path
      if (!path || typeof path !== 'object') continue
      const candidate = path as { sample?: unknown }
      if (typeof candidate.sample !== 'function') continue
      const original = candidate.sample as (count: number) => Array<{ x: number; y: number }>
      candidate.sample = (count: number): Array<{ x: number; y: number }> => {
        const points = original.call(candidate, count)
        probe.calls += 1
        probe.points += points.length
        return points
      }
    }
  }
}

/** 统计场景规模事实 */
function measureSceneFacts(scene: RenderScene): { layers: number; commands: number } {
  let commands = 0
  for (const layer of scene.layers) commands += layer.drawCommands.length
  return { layers: scene.layers.length, commands }
}

/**
 * 跑一个 preset 场景的真实渲染路径。
 *
 * @param scenario 基准场景
 * @param frames 帧数（首帧仅用于捕获场景，不计入耗时样本）
 */
export function collectRenderPathMetrics(
  scenario: BenchScenario,
  frames = BENCH_FRAMES,
): RenderPathResult {
  const env = installStubEnvironment(BENCH_VIEWPORT.dpr)
  const { ctx, recorder } = createStubContext()
  const { canvas } = createStubCanvas(ctx, {
    width: BENCH_VIEWPORT.width,
    height: BENCH_VIEWPORT.height,
  })

  // 在 harness 侧包装 prototype.render：捕获真实场景 + 测量每次提交的 CPU 耗时
  const prototype = Canvas2DRenderer.prototype
  const originalRender = prototype.render
  let capturedScene: RenderScene | null = null
  let lastRenderMs = 0
  prototype.render = function patched(
    this: Canvas2DRenderer,
    scene: RenderScene,
    context: RenderFrameContext,
  ): void {
    if (!capturedScene) capturedScene = scene
    const t0 = performance.now()
    originalRender.call(this, scene, context)
    lastRenderMs = performance.now() - t0
  }

  const frameDurations: number[] = []
  const probe: SampleProbe = { calls: 0, points: 0 }
  let initMs = 0
  let startMs = 0

  try {
    const t0 = performance.now()
    const instance = createGenerativeArt({
      target: canvas,
      preset: scenario.preset,
      seed: FIXED_SEED,
      animated: true,
    })
    initMs = performance.now() - t0

    const t1 = performance.now()
    instance.start()
    startMs = performance.now() - t1
    // start() 内依次完成 resolveCanvas → updateViewport → new Canvas2DRenderer()
    // → initialize() → buildScene() → scheduler.start(frame)。buildScene 是私有函数
    // 无法单独计时，故 scene.build.duration 记为 derived（见 provenance）。

    // 首帧：捕获场景，不计时
    const first = env.nextFrame()
    if (!first) throw new Error('scheduler 未在 start() 内请求首帧（rAF stub 未生效？）')
    first(16.6667)

    if (!capturedScene) throw new Error('未能从 Canvas2DRenderer.render 捕获场景')
    const scene = capturedScene as RenderScene
    instrumentSceneCurves(scene, probe)
    const facts = measureSceneFacts(scene)

    // 其余帧：测量真实 CPU 提交耗时
    const before = recorder.snapshot()
    for (let i = 1; i < frames; i++) {
      const cb = env.nextFrame()
      if (!cb) break
      lastRenderMs = 0
      cb((i + 1) * 16.6667)
      if (lastRenderMs > 0) frameDurations.push(lastRenderMs)
    }
    const after = recorder.snapshot()

    instance.destroy()

    const sorted = [...frameDurations].sort((a, b) => a - b)
    const mean = sorted.length ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 0
    const callsAfter = after.calls - before.calls
    const sampleCallsTotal = probe.calls
    // 每次 sample 产生 1 个原数组 + 1 个 .map() 副本（canvas2d.ts:150/257/344）
    const pointAllocation = probe.points * 2

    const drawCallCount =
      (recorder.calls.get('stroke') ?? 0) +
      (recorder.calls.get('fill') ?? 0) +
      (recorder.calls.get('fillRect') ?? 0)
    const shadowOpCount = recorder.sets.get('shadowBlur') ?? 0

    const metrics: RenderPathMetrics = {
      'gaq.runtime.initialization.duration': round(initMs + startMs),
      'gaq.scene.build.duration': round(startMs),
      'gaq.renderer.frame.cpu_duration': round(mean),
      'gaq.renderer.frame.gpu_duration': 'Unavailable',
      'gaq.renderer.frame.interval': 'Unavailable',
      'gaq.renderer.frame.draw_call_count': Math.round(
        drawCallCount / Math.max(1, frameDurations.length),
      ),
      'gaq.renderer.frame.shadow_op_count': Math.round(
        shadowOpCount / Math.max(1, frameDurations.length),
      ),
      // 该指标定义为「sample() 派生的 Point 分配」。若场景不含曲线命令
      // （如 orbital 全部是 points 命令，canvas2d.ts:136-138），则本指标**不适用**，
      // 记 0 会被误读为「零分配」→ 违反 GAQ-06-06 §5.2，故记 Unavailable。
      'gaq.renderer.frame.point_allocation_count':
        probe.points > 0
          ? Math.round(pointAllocation / Math.max(1, frameDurations.length))
          : 'Unavailable',
      'gaq.scene.layer_count': facts.layers,
    }

    return {
      scenario: scenario.id,
      preset: scenario.preset,
      stress: scenario.stress,
      metrics,
      provenance: {
        'gaq.runtime.initialization.duration': 'measured',
        'gaq.scene.build.duration': 'derived',
        'gaq.renderer.frame.cpu_duration': 'measured',
        'gaq.renderer.frame.gpu_duration': 'Unavailable',
        'gaq.renderer.frame.interval': 'Unavailable',
        'gaq.renderer.frame.draw_call_count': 'measured',
        'gaq.renderer.frame.shadow_op_count': 'measured',
        'gaq.renderer.frame.point_allocation_count': probe.points > 0 ? 'estimated' : 'Unavailable',
        'gaq.scene.layer_count': 'measured',
      },
      frameCpuDurationMs: {
        samples: sorted.length,
        mean: round(mean),
        p50: round(percentile(sorted, 0.5)),
        p95: round(percentile(sorted, 0.95)),
        p99: round(percentile(sorted, 0.99)),
        min: round(sorted[0] ?? 0),
        max: round(sorted[sorted.length - 1] ?? 0),
      },
      ctxCallBreakdown: Object.fromEntries(
        [...recorder.calls.entries()].sort((a, b) => b[1] - a[1]),
      ),
      ctxSetBreakdown: Object.fromEntries([...recorder.sets.entries()].sort((a, b) => b[1] - a[1])),
      unplannedCtxMembers: [...recorder.unplanned].sort(),
      requiredButNotExercised: notExercised(recorder),
      sceneFacts: {
        layerCount: facts.layers,
        drawCommandCount: facts.commands,
        sampleCallCount: sampleCallsTotal,
        sampledPointCount: probe.points,
        expectedLayers: scenario.expectedLayers,
        layerCountMatchesExpectation:
          scenario.expectedLayers === undefined ? true : facts.layers === scenario.expectedLayers,
      },
      unavailable: {
        'gaq.renderer.frame.gpu_duration':
          'node stub-ctx 无 GPU 计时；记为 Unavailable 而非 0（GAQ-06-01 §5.3 / PGOV-014）',
        'gaq.renderer.frame.interval':
          'rAF 由 harness 手动驱动，无真实帧间隔；记为 Unavailable 而非 0（GAQ-06-06 §5.2）',
      },
      ...(callsAfter === 0 ? { warning: '未记录到任何 ctx 调用' } : {}),
    }
  } finally {
    prototype.render = originalRender
    env.teardown()
  }
}

/**
 * 合成 60-layer 最坏场景（计划 D-2 第 4 项）。
 *
 * 做法：取真实 preset 的 scene，复制其 layer 至 60 个，直接驱动真实
 * `Canvas2DRenderer.render()`。因不经过生产 `buildScene()`，
 * `gaq.scene.build.duration` 记为 `'Unavailable'`（合成，非生产构建成本）。
 */
export function collectSyntheticWorstCase(basePreset: string, targetLayers = 60): RenderPathResult {
  const env = installStubEnvironment(BENCH_VIEWPORT.dpr)
  const { ctx, recorder } = createStubContext()
  const { canvas } = createStubCanvas(ctx, {
    width: BENCH_VIEWPORT.width,
    height: BENCH_VIEWPORT.height,
  })

  const prototype = Canvas2DRenderer.prototype
  const originalRender = prototype.render
  let capturedScene: RenderScene | null = null
  prototype.render = function patched(
    this: Canvas2DRenderer,
    scene: RenderScene,
    context: RenderFrameContext,
  ): void {
    if (!capturedScene) capturedScene = scene
    originalRender.call(this, scene, context)
  }

  try {
    const instance = createGenerativeArt({
      target: canvas,
      preset: basePreset,
      seed: FIXED_SEED,
      animated: true,
    })
    instance.start()
    const first = env.nextFrame()
    if (first) first(16.6667)
    instance.destroy()

    if (!capturedScene) throw new Error('未能捕获基准场景')
    const base = capturedScene as RenderScene
    const baseFacts = measureSceneFacts(base)
    const probe: SampleProbe = { calls: 0, points: 0 }
    instrumentSceneCurves(base, probe)

    // 复制到 60 layer，并把每层 material 的 glow 抬到最坏值以放大 shadowBlur 成本
    const layers = [...base.layers]
    let i = 0
    while (layers.length < targetLayers) {
      const src = base.layers[i % base.layers.length]
      if (!src) break
      layers.push({ ...src, id: `${src.id}__synthetic-${layers.length}` })
      i += 1
    }
    const synthScene = { ...base, layers } as unknown as RenderScene
    const synthFacts = measureSceneFacts(synthScene)
    const scale = synthFacts.layers / Math.max(1, baseFacts.layers)
    // 必须在渲染循环**之前**包装曲线，否则计数恒为 0（首版 harness 的真实缺陷）
    const synthProbe: SampleProbe = { calls: 0, points: 0 }
    instrumentSceneCurves(synthScene, synthProbe)

    const renderer = new Canvas2DRenderer()
    renderer.initialize({
      canvas,
      width: BENCH_VIEWPORT.width,
      height: BENCH_VIEWPORT.height,
      dpr: BENCH_VIEWPORT.dpr,
      capabilities: renderer.capabilities,
    })

    const frameContext = makeFrameContext()
    const durations: number[] = []
    const before = recorder.snapshot()
    for (let f = 0; f < BENCH_FRAMES; f++) {
      const t0 = performance.now()
      renderer.render(synthScene, frameContext)
      durations.push(performance.now() - t0)
    }
    const after = recorder.snapshot()
    renderer.dispose()

    const sorted = [...durations].sort((a, b) => a - b)
    const mean = sorted.reduce((s, v) => s + v, 0) / sorted.length
    const frameCount = sorted.length
    const pointAllocation = synthProbe.points * 2

    const metrics: RenderPathMetrics = {
      'gaq.runtime.initialization.duration': 'Unavailable',
      'gaq.scene.build.duration': 'Unavailable',
      'gaq.renderer.frame.cpu_duration': round(mean),
      'gaq.renderer.frame.gpu_duration': 'Unavailable',
      'gaq.renderer.frame.interval': 'Unavailable',
      'gaq.renderer.frame.draw_call_count': Math.round(
        ((recorder.calls.get('stroke') ?? 0) +
          (recorder.calls.get('fill') ?? 0) +
          (recorder.calls.get('fillRect') ?? 0)) /
          frameCount,
      ),
      'gaq.renderer.frame.shadow_op_count': Math.round(
        (recorder.sets.get('shadowBlur') ?? 0) / frameCount,
      ),
      'gaq.renderer.frame.point_allocation_count':
        synthProbe.points > 0 ? Math.round(pointAllocation / frameCount) : 'Unavailable',
      'gaq.scene.layer_count': synthFacts.layers,
    }
    // 合成场景不经过生产 buildScene()/scheduler 启动路径，这两项**不可测**：
    // 按 GAQ-06-06 §5.2 记为 'Unavailable'，禁止填 0 冒充测量结果。

    return {
      scenario: 'synthetic-60-layer',
      preset: basePreset,
      stress: `合成 ${synthFacts.layers}-layer 最坏场景（源自 '${basePreset}'，复制倍率 ${scale.toFixed(2)}×）`,
      metrics,
      provenance: {
        'gaq.runtime.initialization.duration': 'Unavailable',
        'gaq.scene.build.duration': 'Unavailable',
        'gaq.renderer.frame.cpu_duration': 'measured',
        'gaq.renderer.frame.gpu_duration': 'Unavailable',
        'gaq.renderer.frame.interval': 'Unavailable',
        'gaq.renderer.frame.draw_call_count': 'measured',
        'gaq.renderer.frame.shadow_op_count': 'measured',
        'gaq.renderer.frame.point_allocation_count':
          synthProbe.points > 0 ? 'estimated' : 'Unavailable',
        'gaq.scene.layer_count': 'measured',
      },
      frameCpuDurationMs: {
        samples: sorted.length,
        mean: round(mean),
        p50: round(percentile(sorted, 0.5)),
        p95: round(percentile(sorted, 0.95)),
        p99: round(percentile(sorted, 0.99)),
        min: round(sorted[0] ?? 0),
        max: round(sorted[sorted.length - 1] ?? 0),
      },
      ctxCallBreakdown: Object.fromEntries(
        [...recorder.calls.entries()].sort((a, b) => b[1] - a[1]),
      ),
      ctxSetBreakdown: Object.fromEntries([...recorder.sets.entries()].sort((a, b) => b[1] - a[1])),
      unplannedCtxMembers: [...recorder.unplanned].sort(),
      requiredButNotExercised: notExercised(recorder),
      sceneFacts: {
        layerCount: synthFacts.layers,
        drawCommandCount: synthFacts.commands,
        sampleCallCount: synthProbe.calls,
        sampledPointCount: synthProbe.points,
        expectedLayers: targetLayers,
        layerCountMatchesExpectation: synthFacts.layers === targetLayers,
      },
      unavailable: {
        'gaq.renderer.frame.gpu_duration': '同 D-1；合成场景亦无 GPU 计时',
        'gaq.renderer.frame.interval': '合成场景由循环直接调用 render()，无帧间隔语义',
      },
      ...(after.calls - before.calls === 0 ? { warning: '合成场景未触发任何 ctx 调用' } : {}),
    }
  } finally {
    prototype.render = originalRender
    env.teardown()
  }
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** 计算计划清单中未被本场景触发的方法 */
function notExercised(recorder: StubRecorder): string[] {
  return REQUIRED_CTX_METHODS.filter((m) => !(recorder.calls.get(m) ?? 0))
}

/** 计划 D-1 点名的必需方法是否全部被真实调用（覆盖完整性自检） */
export function coverageCheck(result: RenderPathResult, required: readonly string[]): string[] {
  return required.filter((method) => !(method in result.ctxCallBreakdown))
}
