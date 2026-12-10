import { describe, it, expect } from 'vitest'
import { collectRenderPathMetrics, type RenderPathResult } from './render-path.bench'
import {
  collectableScenarios,
  M5_ENV_CONTRACT,
  M5_SCENARIO_SET,
  type M5PerfScenario,
} from './m5-scenarios'
import { probeGcCapability } from '../performance/memory'
import type { BenchScenario } from './fixtures'

/**
 * M5-07 / M5-10 — baseline emitter for the M5 scenario set.
 *
 * ⚠️ **observe-only**: like `render-path.baseline.test.ts`, this file contains NO
 * wall-clock threshold assertions (`expect(x).toBeLessThan(N)` is banned here).
 * GAP-028 already judged such assertions to be the main source of flaky-red CI;
 * adding more would deepen that debt. All assertions below are STRUCTURAL /
 * HONESTY checks.
 *
 * Emits `gaq.perf-baseline/2` (coexists with the existing `/1` schema). The GC
 * probe result is folded into `honesty.gc`; when GC is unavailable the memory
 * live-set is reported as `not-verified` / `Unavailable` (GAP-048 honesty).
 *
 * Reuses `collectRenderPathMetrics` so the same real production render path is
 * driven; scenarios that node cannot honestly measure are already filtered out by
 * `collectableScenarios()` — no number is fabricated for them.
 */

const JSON_BEGIN = '===GAQ_PERF_BASELINE_2_JSON_BEGIN==='
const JSON_END = '===GAQ_PERF_BASELINE_2_JSON_END==='

const results: RenderPathResult[] = []

function nodeVersion(): string {
  const proc = (globalThis as unknown as { process?: { version?: string } }).process
  return proc?.version ?? 'unknown'
}

/** Project an M5 scenario onto the existing bench harness's scenario shape. */
function toBenchScenario(s: M5PerfScenario): BenchScenario {
  return {
    id: s.id,
    preset: s.preset,
    stress: s.stressDimension,
    ...(s.expectedSceneFacts.layers !== undefined
      ? { expectedLayers: s.expectedSceneFacts.layers }
      : {}),
  }
}

describe('M5-07 baseline: 真实渲染路径采集 (observe-only, gaq.perf-baseline/2)', () => {
  for (const scenario of collectableScenarios()) {
    it(`${scenario.id}: 驱动真实渲染路径并采集结构事实`, () => {
      const r = collectRenderPathMetrics(toBenchScenario(scenario))
      results.push(r)

      // structural: prove the render path actually ran
      expect(r.metrics['gaq.scene.layer_count']).toBeGreaterThan(0)
      expect(r.frameCpuDurationMs.samples).toBeGreaterThan(0)

      // honesty: GPU / frame-interval remain Unavailable in node (never 0)
      expect(r.metrics['gaq.renderer.frame.gpu_duration']).toBe('Unavailable')
      expect(r.metrics['gaq.renderer.frame.interval']).toBe('Unavailable')
    })
  }
})

describe('M5-07 baseline: 发射 gaq.perf-baseline/2', () => {
  it('采集完成后发射成对标记 JSON (无墙钟断言)', () => {
    // every collectable scenario produced exactly one result
    expect(results.length).toBe(collectableScenarios().length)
    expect(results.length).toBe(8)

    const gc = probeGcCapability(globalThis)
    const payload = {
      schema: 'gaq.perf-baseline/2' as const,
      generatedBy: 'src/benchmarks/m5.baseline.test.ts',
      environment: {
        node: true,
        nodeVersion: nodeVersion(),
        seed: M5_ENV_CONTRACT.seed,
        frames: M5_ENV_CONTRACT.frames,
        rasterizationIncluded: M5_ENV_CONTRACT.rasterizationIncluded,
      },
      honesty: {
        statement:
          'CPU 时长为命令提交时间,非 GPU 执行时间;不含光栅化成本;GPU/帧间隔在 node 不可测记 Unavailable',
        gc: {
          exposeGcAvailable: gc.exposeGc,
          note: gc.note,
        },
        memory: gc.exposeGc
          ? { state: 'measured' as const }
          : { state: 'not-verified' as const, liveBytes: 'Unavailable' as const },
      },
      results,
    }

    // The report must never launder an unavailable GC into a fake PASS.
    if (!gc.exposeGc) {
      expect(payload.honesty.memory).toEqual({ state: 'not-verified', liveBytes: 'Unavailable' })
    }

    // eslint-disable-next-line no-console
    console.log(JSON_BEGIN)
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(payload, null, 2))
    // eslint-disable-next-line no-console
    console.log(JSON_END)

    expect(payload.results.length).toBe(8)
    expect(M5_SCENARIO_SET.length).toBe(10)
  })
})
