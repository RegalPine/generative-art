import { describe, it, expect } from 'vitest'
import {
  collectRenderPathMetrics,
  collectSyntheticWorstCase,
  type RenderPathResult,
} from './render-path.bench'
import {
  BENCH_VIEWPORT,
  FIXED_SEED,
  REQUIRED_CTX_METHODS,
  REQUIRED_CTX_PROPS,
  BENCH_SCENARIOS,
  STUB_CTX_METHODS,
} from './fixtures'

/**
 * 真实渲染路径基线采集（M0 / D-3 + D-4，T0-21～T0-23）。
 *
 * ⚠️ **observe-only**：本文件**不含任何墙钟阈值断言**（不做 `expect(x).toBeLessThan(N)`）。
 * 预算门禁属 M5（计划 D-4）。这里的断言全是**结构性/诚实性**断言 —— 它们校验的是
 * harness 是否真的驱动了生产渲染路径、以及不可测指标是否被正确标为 `Unavailable`。
 *
 * 为什么文件名是 `.test.ts` 而不是计划 D-1 写的 `.bench.ts`：
 * `vitest.config.ts:7` 的 include 只匹配 `src/` 下的 `.test.ts` / `.spec.ts`，
 * 而 D-5 明确禁止修改该 include（会改变 `npm test` 语义与基线数字）。
 * 非 `.test.ts` 的文件不会被收集，harness 将无法执行。故拆成两份：
 *   - `render-path.bench.ts`（计划点名，harness 与指标契约本体）
 *   - `render-path.baseline.test.ts`（本文件，采集 + 诚实性护栏 + JSON 发射）
 *
 * 产物采集方式：把 JSON 打到 stdout 的成对标记之间，由 shell 抽取。
 * 原因：仓库未安装 `@types/node`，测试内 `import 'node:fs'` 会产生 TS2307；
 * 为 M0 新增 devDependency 违反计划约束。
 */

const JSON_BEGIN = '===GAQ_PERF_BASELINE_JSON_BEGIN==='
const JSON_END = '===GAQ_PERF_BASELINE_JSON_END==='

const results: RenderPathResult[] = []

/** 仓库未安装 `@types/node`，故不直接引用 process 全局，改为受控读取。 */
function nodeVersion(): string {
  const proc = (globalThis as unknown as { process?: { version?: string } }).process
  return proc?.version ?? 'unknown'
}

describe('Render path baseline: 真实 preset 场景', () => {
  for (const scenario of BENCH_SCENARIOS) {
    if (scenario.id === 'synthetic-60-layer') continue
    it(`${scenario.id}: 驱动真实 buildScene() + Canvas2DRenderer.render()`, () => {
      const r = collectRenderPathMetrics(scenario)
      results.push(r)

      // 结构性断言：证明渲染路径确实被执行（而非空转）
      expect(r.metrics['gaq.scene.layer_count']).toBeGreaterThan(0)
      expect(r.metrics['gaq.renderer.frame.draw_call_count']).toBeGreaterThan(0)
      expect(r.frameCpuDurationMs.samples).toBeGreaterThan(0)
      expect(r.metrics['gaq.renderer.frame.cpu_duration']).toBeGreaterThan(0)

      // 诚实性断言（GAQ-06-01 §5.3 / PGOV-014 / GAQ-06-06 §5.2）
      expect(r.metrics['gaq.renderer.frame.gpu_duration']).toBe('Unavailable')
      expect(r.metrics['gaq.renderer.frame.interval']).toBe('Unavailable')
      expect(r.provenance['gaq.renderer.frame.gpu_duration']).toBe('Unavailable')
      expect(r.provenance['gaq.renderer.frame.interval']).toBe('Unavailable')
    })
  }
})

describe('Render path baseline: stub-ctx 覆盖完整性', () => {
  it('stub 显式实现了计划 D-1 点名的全部方法', () => {
    const missing = REQUIRED_CTX_METHODS.filter((m) => !STUB_CTX_METHODS.includes(m))
    expect(missing).toEqual([])
  })

  it('真实渲染入口方法确实被调用（证明未空转）', () => {
    const covered = new Set<string>()
    for (const r of results) Object.keys(r.ctxCallBreakdown).forEach((k) => covered.add(k))
    // render() 首行必调 save/setTransform/clearRect/restore（canvas2d.ts:80-83）
    // 每条曲线必调 beginPath/moveTo/bezierCurveTo/stroke（canvas2d.ts:153-171, 200+）
    for (const core of [
      'save',
      'restore',
      'setTransform',
      'clearRect',
      'beginPath',
      'moveTo',
      'bezierCurveTo',
      'stroke',
    ]) {
      expect(covered.has(core), `核心方法 ${core} 未被任何场景调用`).toBe(true)
    }
  })

  it('Proxy 兜底未命中任何未预期成员 —— 显式清单是完整的', () => {
    const unplanned = new Set<string>()
    for (const r of results) r.unplannedCtxMembers.forEach((m) => unplanned.add(m))
    expect([...unplanned]).toEqual([])
  })

  it('计划 D-1 点名的属性写入均被计数', () => {
    const sets = new Set<string>()
    for (const r of results) Object.keys(r.ctxSetBreakdown).forEach((k) => sets.add(k))
    // globalAlpha / globalCompositeOperation / shadowColor / shadowBlur 由 canvas2d.ts 写入
    expect(sets.has('shadowBlur')).toBe(true)
    expect(sets.has('globalAlpha')).toBe(true)
    expect(REQUIRED_CTX_PROPS.every((p) => sets.has(p))).toBe(true)
  })

  it('记录计划清单中本场景集未触达的方法（不假装全测到）', () => {
    const exercised = new Set<string>()
    for (const r of results) {
      for (const [method, n] of Object.entries(r.ctxCallBreakdown)) {
        if (n > 0) exercised.add(method)
      }
    }
    const notExercised = REQUIRED_CTX_METHODS.filter((m) => !exercised.has(m))
    console.log(
      `[D-1 覆盖实况] 计划清单 ${REQUIRED_CTX_METHODS.length} 项，本场景集触达 ` +
        `${REQUIRED_CTX_METHODS.length - notExercised.length} 项` +
        (notExercised.length ? `，未触达: ${notExercised.join(', ')}` : ''),
    )
    expect(exercised.size).toBeGreaterThan(0)
  })
})

describe('Render path baseline: 合成 60-layer 最坏场景', () => {
  it('layer 数达到 60 且不可测项标为 Unavailable', () => {
    const r = collectSyntheticWorstCase('flow', 60)
    results.push(r)
    expect(r.metrics['gaq.scene.layer_count']).toBe(60)
    expect(r.metrics['gaq.renderer.frame.draw_call_count']).toBeGreaterThan(0)
    expect(r.metrics['gaq.runtime.initialization.duration']).toBe('Unavailable')
    expect(r.metrics['gaq.scene.build.duration']).toBe('Unavailable')
    expect(r.metrics['gaq.renderer.frame.gpu_duration']).toBe('Unavailable')
    expect(r.metrics['gaq.renderer.frame.interval']).toBe('Unavailable')
  })
})

describe('Render path baseline: D-2 预期规模对账（只报告，不改生产代码凑数）', () => {
  it('记录实测 layer 数与计划预期的一致性', () => {
    const mismatches = results
      .filter((r) => !r.sceneFacts.layerCountMatchesExpectation)
      .map(
        (r) =>
          `${r.scenario}: 预期 ${r.sceneFacts.expectedLayers}，实测 ${r.sceneFacts.layerCount}`,
      )
    // 计划 D-2 的预期规模来自人工估算，实测可能不同 —— 记录差异即为交付，不作为失败
    if (mismatches.length > 0) {
      console.log('[D-2 预期对账差异]\n' + mismatches.join('\n'))
    }
    expect(results.length).toBe(4)
  })
})

describe('Render path baseline: 发射 perf-baseline.json', () => {
  it('输出带标记的 JSON 供 CI 归档', () => {
    const payload = {
      schema: 'gaq.perf-baseline/1',
      generatedBy: 'M0 / D-3 (src/benchmarks/render-path.baseline.test.ts)',
      honesty: {
        rasterizationIncluded: false,
        statement:
          '本基线不含光栅化成本。frame.cpu_duration 是 CPU 侧命令提交时间，不是 GPU 执行时间。',
        unavailableMetrics: ['gaq.renderer.frame.gpu_duration', 'gaq.renderer.frame.interval'],
        note: '以上指标在无 GPU 计时、无真实 rAF 节流的 node 环境下不可测量，按 GAQ-06-01 §5.3 / GAQ-06-06 §5.2 记为 "Unavailable"，不得记为 0。',
      },
      constants: {
        seed: FIXED_SEED,
        seedIsFixed: true,
        viewport: BENCH_VIEWPORT,
        runtime: { node: nodeVersion() },
      },
      scenarios: results,
    }
    console.log(JSON_BEGIN)
    console.log(JSON.stringify(payload, null, 2))
    console.log(JSON_END)
    expect(results.length).toBe(4)
    for (const r of results) {
      expect(r.metrics['gaq.renderer.frame.gpu_duration']).toBe('Unavailable')
      expect(r.metrics['gaq.renderer.frame.interval']).toBe('Unavailable')
    }
  })
})
