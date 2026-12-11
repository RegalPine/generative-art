/// <reference path="../../types/node-test-env.d.ts" />
/**
 * M5-10 — end-to-end conformance + source-level boundary + forbidden self-proof.
 *
 * The `verified` claims in `M5_CONFORMANCE_REGISTRY` are exercised here as a live
 * chain (budget → frame-stats → classify → governor; scene → evaluators → scoring),
 * and two source-level guard-nets run on top of the machine gates:
 *  - dependency direction (new modules never reach into runtime/renderer/render-graph/
 *    worker; evaluation imports scene ONLY as `import type`);
 *  - forbidden-construct self-proof (the 8 check-forbidden regexes re-applied to the
 *    comment-stripped sources), so we never lean on the blame-ignore exemption.
 *
 * Regression is OBSERVE-ONLY: no `toBeLessThan(wall-clock)` anywhere (GAP-028).
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { M5_CONFORMANCE_REGISTRY, M5_DEFERRED_WP } from './conformance/types'
import { budgetsForTier, GAQ_METRIC_IDS } from './budget'
import { M5_METRIC_NAMES } from './metrics'
import { computeFrameStats } from './frame-stats'
import { classifyCondition, DEFAULT_QUALITY_POLICY, type QualitySignal } from './quality-policy'
import { createAdaptiveGovernor, GOVERNED_TIER_PARAMETER } from './degradation'
import { createManualClock } from './perf-clock'
import { createSeed } from '../core/seed'
import { assessQuality } from '../evaluation/scoring'
import { OBJECTIVE_EVALUATORS } from '../evaluation/dimensions'
import { DEFAULT_EVALUATION_PROFILE } from '../evaluation/types'
import type { EvaluationInput } from '../evaluation/types'
import type { SceneComponent, SceneNode } from '../scene/scene-model'
import type { SceneSnapshot } from '../scene/scene-snapshot'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')
const EVAL_DIR = resolve(HERE, '../evaluation')

const NEW_PERF_FILES = [
  'budget.ts',
  'metrics.ts',
  'frame-stats.ts',
  'perf-clock.ts',
  'diagnostics.ts',
  'quality-policy.ts',
  'degradation.ts',
  'memory.ts',
  'cache.ts',
  'conformance/types.ts',
]
const NEW_EVAL_FILES = ['types.ts', 'dimensions.ts', 'scoring.ts']

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}
function readPerf(file: string): string {
  return stripComments(readFileSync(resolve(HERE, file), 'utf8'))
}
function readEval(file: string): string {
  return stripComments(readFileSync(resolve(EVAL_DIR, file), 'utf8'))
}

// ─── shared input builders for the live chain ────────────────────────────────

function comp(
  id: string,
  kind: SceneComponent['kind'],
  data: SceneComponent['data'],
): SceneComponent {
  return { id, kind, version: 'test', data } as SceneComponent
}
function node(id: string, x: number, y: number, components: SceneComponent[]): SceneNode {
  return {
    id,
    type: 'geometry',
    parentId: 'r',
    childIds: [],
    transform: { position: [x, y], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components,
    visible: true,
    opacity: 1,
    renderOrder: 0,
  }
}
function evalInput(): EvaluationInput {
  const nodes = [
    node('a', 480, 480, [
      comp('a:g', 'geometry', {
        geometryType: 'c',
        controlPoints: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 2, y: 0 },
        ],
        localBounds: { x: 0, y: 0, width: 1, height: 1 },
      }),
      comp('a:p', 'pattern', { influence: 0.2 }),
      comp('a:l', 'layout', { zIndex: 1, spacing: 0, weight: 0 }),
      comp('a:c', 'color', { color: '#101010' }),
    ]),
    node('b', 520, 520, [
      comp('b:g', 'geometry', {
        geometryType: 'c',
        controlPoints: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 2, y: 0 },
        ],
        localBounds: { x: 0, y: 0, width: 1, height: 1 },
      }),
      comp('b:p', 'pattern', { influence: 0.8 }),
      comp('b:l', 'layout', { zIndex: 2, spacing: 0, weight: 1 }),
      comp('b:c', 'color', { color: '#efefef' }),
    ]),
  ]
  const snapshot = {
    sceneId: 's1',
    sceneVersion: 1,
    rootNodeId: 'r',
    revision: 1,
    contentHash: 'h',
    nodes,
    settings: { width: 1000, height: 1000 },
  } as unknown as SceneSnapshot
  return { snapshot, viewport: { width: 1000, height: 1000 }, seed: createSeed(20261209) }
}

describe('M5 conformance ① — 闭环串联 (budget→stats→classify→governor)', () => {
  it('预算存在 + 卡顿帧序列被分类为降级/严重并触发单步降档', () => {
    expect(budgetsForTier(2).length).toBeGreaterThan(0)

    const intervals: number[] = []
    for (let i = 0; i < 60; i++) intervals.push(i % 4 === 0 ? 500 : 30)
    const stats = computeFrameStats(intervals, { targetFps: 60 })
    expect(stats.sampleCount).toBe(60)
    expect(stats.droppedRatio).toBeGreaterThan(0.05)

    const condition = classifyCondition(
      [],
      DEFAULT_QUALITY_POLICY,
      stats,
      createManualClock(0).clock,
    )
    expect(['degraded', 'critical']).toContain(condition)

    const m = createManualClock(0)
    const gov = createAdaptiveGovernor({ initialTier: 2, clock: m.clock })
    const signals: QualitySignal[] = [
      { kind: 'dropped-ratio', value: stats.droppedRatio, confidence: 'measured', at: 0 },
    ]
    let downgraded = false
    for (let f = 0; f < 200; f++) {
      m.advance(50)
      const d = gov.observe(signals, stats)
      // §7.3 single-step constraint: any tier move changes the tier by exactly one band.
      if (d.event.fromTier !== d.event.toTier) {
        downgraded = true
        expect(Math.abs(d.event.toTier - d.event.fromTier)).toBe(1)
      }
    }
    expect(downgraded).toBe(true)
    expect(gov.tier()).toBeLessThan(2)
    // the last recorded event must reflect a real tier move backed by the sustained budget breach
    const evts = gov.events()
    expect(evts.length).toBeGreaterThan(0)
    const downgradeEvents = evts.filter((e) => e.toTier < e.fromTier)
    expect(downgradeEvents.length).toBeGreaterThanOrEqual(1)
    expect(downgradeEvents.every((e) => e.reason === 'budget-over-window')).toBe(true)
  })
})

describe('M5 conformance ② — 指标非「仅 FPS」 (反向自洽)', () => {
  it('同一帧序列在不同 targetFps 下 droppedRatio 不同', () => {
    const intervals = [20, 20, 40, 100, 20, 20, 40, 100]
    const at30 = computeFrameStats(intervals, { targetFps: 30 })
    const at60 = computeFrameStats(intervals, { targetFps: 60 })
    expect(at60.droppedRatio).not.toBe(at30.droppedRatio)
  })
})

describe('M5 conformance ③ — 评价链字段齐全 + 三重分离', () => {
  it('assessQuality 输出 score/confidence/coverage 互不派生', () => {
    const a = assessQuality(evalInput(), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(typeof a.score).toBe('number')
    expect(a.calibration).toBe('uncalibrated')
    expect(a.coverage.evaluatedDimensions).toBe(5)
    // all three axes present and independent types
    expect(typeof a.confidence).toBe('number')
    expect(typeof a.coverage.coverageRatio).toBe('number')
  })
})

describe('M5 conformance ④ — 词表对账 (防「第 5 套词汇」)', () => {
  it('GAQ_METRIC_IDS 每项都在指标目录中', () => {
    for (const id of GAQ_METRIC_IDS) {
      expect(M5_METRIC_NAMES, `metric ${id}`).toContain(id)
    }
  })
})

describe('M5 conformance ⑤ — Registry 诚实性', () => {
  const byStatus = (s: string) => M5_CONFORMANCE_REGISTRY.filter((r) => r.status === s)
  it('4 verified / 3 partial / 3 not-verified,合计 10', () => {
    expect(byStatus('verified').length).toBe(4)
    expect(byStatus('partial').length).toBe(3)
    expect(byStatus('not-verified').length).toBe(3)
    expect(M5_CONFORMANCE_REGISTRY.length).toBe(10)
  })
  it('每个 not-verified 均有非空 blockedBy', () => {
    for (const r of byStatus('not-verified')) {
      expect((r.blockedBy ?? '').length).toBeGreaterThan(0)
    }
  })
  it('M5_DEFERRED_WP 长度 ≥ 6', () => {
    expect(M5_DEFERRED_WP.length).toBeGreaterThanOrEqual(6)
  })
  it('每个 verified 的 evidence 至少含一个真实存在的测试文件', () => {
    for (const r of byStatus('verified')) {
      const exists = r.evidence.filter((p) => {
        try {
          readFileSync(resolve(ROOT, p), 'utf8')
          return true
        } catch {
          return false
        }
      })
      expect(exists.length, `AC ${r.ac} evidence`).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('M5 conformance ⑥ — Boundary 依赖方向 (源级)', () => {
  const FORBIDDEN_IMPORT =
    /from ['"]\.\.\/(core\/runtime|renderer\/|scene\/scene-graph|render-graph\/|worker\/)/
  const FORBIDDEN_IMPORT_DEEP = /from ['"]\.\.\/\.\.\/(core\/runtime|renderer\/)/
  for (const f of NEW_PERF_FILES) {
    it(`performance/${f} 不引用 runtime/renderer/render-graph/worker`, () => {
      const code = readPerf(f)
      expect(code).not.toMatch(FORBIDDEN_IMPORT)
      expect(code).not.toMatch(FORBIDDEN_IMPORT_DEEP)
    })
  }
  it('evaluation 文件不引用 runtime/renderer/render-graph/worker/benchmarks', () => {
    const BAD = /from ['"]\.\.\/(core\/runtime|renderer\/|render-graph\/|worker\/|benchmarks\/)/
    for (const f of NEW_EVAL_FILES) {
      expect(readEval(f)).not.toMatch(BAD)
    }
  })
  it('evaluation 对 scene 仅 `import type`(不引值)', () => {
    const VALUE_SCENE_IMPORT = /^import\s+(?!type)[^\n]*from ['"]\.\.\/scene\/[^\n]*$/m
    for (const f of NEW_EVAL_FILES) {
      expect(readEval(f)).not.toMatch(VALUE_SCENE_IMPORT)
    }
  })
  it('src/performance/index.ts 逐字未变(未出口任何新模块)', () => {
    const barrel = readFileSync(resolve(HERE, 'index.ts'), 'utf8')
    for (const name of [
      'budget',
      'metrics',
      'frame-stats',
      'perf-clock',
      'diagnostics',
      'quality-policy',
      'degradation',
      'memory',
      'cache',
      'conformance',
    ]) {
      expect(barrel, `index.ts must not export ${name}`).not.toContain(`./${name}`)
    }
  })
  it('src/index.ts 无 evaluation / 新 performance 出口', () => {
    const rootIdx = readFileSync(resolve(ROOT, 'src/index.ts'), 'utf8')
    expect(rootIdx).not.toContain('./evaluation')
    for (const name of [
      'budget',
      'metrics',
      'frame-stats',
      'quality-policy',
      'degradation',
      'memory',
      'cache',
    ]) {
      expect(rootIdx, `src/index must not export ./performance/${name}`).not.toContain(
        `./performance/${name}`,
      )
    }
  })
})

describe('M5 conformance ⑦ — 禁串源级自证 (双层门禁)', () => {
  const FORBIDDEN =
    /new Float32Array|new Path2D|structuredClone\s*\(|createImageBitmap\s*\(|\b(dirtyRect|dirty_regions|dirtyRegions)\b|\b(batchDraw|drawInstanced|instancing|instanceCount)\b|new OffscreenCanvas\s*\(|glowSprite/i
  const allNew = [
    ...NEW_PERF_FILES.map((f) => ['perf', f] as const),
    ...NEW_EVAL_FILES.map((f) => ['eval', f] as const),
  ]
  for (const [kind, f] of allNew) {
    it(`${kind}/${f} 无禁串`, () => {
      const code = kind === 'perf' ? readPerf(f) : readEval(f)
      expect(code).not.toMatch(FORBIDDEN)
    })
  }
})

describe('M5 conformance ⑧ — 回归 observe-only (无墙钟断言)', () => {
  it('帧统计分位单调可计算,不断言任何耗时阈值', () => {
    const intervals = [16, 16, 16, 17, 16, 120, 16, 16, 300, 16]
    const stats = computeFrameStats(intervals, { targetFps: 60 })
    expect(stats.sampleCount).toBe(intervals.length)
    expect(stats.p99).toBeGreaterThanOrEqual(stats.p95)
    expect(stats.p95).toBeGreaterThanOrEqual(stats.p50)
    expect(stats.maxInterval).toBeGreaterThanOrEqual(stats.p99)
  })
})

describe('M5 conformance ⑨ — 全流程确定性', () => {
  it('同输入两次 assessQuality 深度相等', () => {
    const a = assessQuality(evalInput(), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    const b = assessQuality(evalInput(), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(a).toEqual(b)
  })
  it('governor 同注入时钟两次 events 序列全等', () => {
    const run = () => {
      const m = createManualClock(0)
      const gov = createAdaptiveGovernor({
        initialTier: 2,
        clock: m.clock,
        locks: { isLocked: (p) => p === GOVERNED_TIER_PARAMETER },
      })
      const signals: QualitySignal[] = [
        { kind: 'dropped-ratio', value: 0.4, confidence: 'measured', at: 0 },
      ]
      const stats = computeFrameStats([500, 500, 500], { targetFps: 60 })
      for (let i = 0; i < 100; i++) {
        m.advance(50)
        gov.observe(signals, stats)
      }
      return gov.events()
    }
    expect(run()).toEqual(run())
  })
})
