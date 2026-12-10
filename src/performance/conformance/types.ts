/**
 * M5-10 — M5 conformance registry (pure data, honesty-first).
 *
 * Isomorphic with M3 `renderer/conformance/types.ts` and M4 `worker/conformance/types.ts`:
 * a `verified` AC must be backed by a real node test file; `partial` / `not-verified`
 * carry an explicit `measurementBoundary` + `blockedBy`. The `scope` field encodes the
 * G5 pass condition ("metrics carry a clear measurement boundary") directly into the type.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

/** The ten M5 acceptance criteria (IMPLEMENTATION_PLAN §11.6 / GAQ-12-03 §8.7). */
export type M5AC =
  | 'M5-AC-001'
  | 'M5-AC-002'
  | 'M5-AC-003'
  | 'M5-AC-004'
  | 'M5-AC-005'
  | 'M5-AC-006'
  | 'M5-AC-007'
  | 'M5-AC-008'
  | 'M5-AC-009'
  | 'M5-AC-010'

/** Three honest statuses (M3/M4 only had two; M5 adds `partial`). */
export type M5ConformanceStatus = 'verified' | 'partial' | 'not-verified'

/** Where the evidence lives — an honest scope label, never a claim of GPU/browser proof. */
export type M5Scope = 'node-logic' | 'node-render-path' | 'browser' | 'gpu' | 'expert-review'

/** One AC record. */
export interface M5ACRecord {
  readonly ac: M5AC
  readonly status: M5ConformanceStatus
  readonly scope: M5Scope
  /** Repo-root-relative paths to the test files that prove a `verified` AC. */
  readonly evidence: readonly string[]
  /** Explicit statement of what was and was NOT measured (G5 pass condition). */
  readonly measurementBoundary: string
  readonly note?: string
  /** Required (non-empty) whenever `status !== 'verified'`. */
  readonly blockedBy?: string
}

/**
 * The honest M5 verdict for this node-kernel slice:
 *  - verified (4): AC-001 metrics collection, AC-005 adaptive decision boundaries,
 *    AC-006 evaluability of 5/10 dimensions, AC-009 score/confidence/coverage separation.
 *  - partial (3): AC-002 CPU baseline (8 scenarios, no rasterization), AC-004 memory
 *    budget (abstraction present, `--expose-gc` not wired), AC-007 composition verified
 *    but color needs expert review.
 *  - not-verified (3): AC-003 GPU baseline, AC-008 motion timing, AC-010 reference works.
 */
export const M5_CONFORMANCE_REGISTRY: readonly M5ACRecord[] = [
  {
    ac: 'M5-AC-001',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/performance/metrics.test.ts', 'src/performance/frame-stats.test.ts'],
    measurementBoundary:
      '指标目录 + P50/P95/P99/dropped/long 分位统计为纯 node 逻辑可证;真实 rAF 帧序列采集属浏览器',
  },
  {
    ac: 'M5-AC-002',
    status: 'partial',
    scope: 'node-render-path',
    evidence: ['src/benchmarks/m5.baseline.test.ts', 'src/benchmarks/m5-scenarios.test.ts'],
    measurementBoundary:
      '8 场景经真实渲染路径驱动,但 stub context 只测 CPU 命令提交时间,不含光栅化(RSK-IMP-022)',
    blockedBy: '光栅化成本需 GPU 上下文;基准门禁分离属 M7-08(GAP-028)',
  },
  {
    ac: 'M5-AC-003',
    status: 'not-verified',
    scope: 'gpu',
    evidence: [],
    measurementBoundary: 'node 无 GPU 计时上下文;GPU 帧收益不可诚实度量',
    blockedBy: 'check-forbidden:71 无阶段感知 + 后端 M3-03/04 未交付 + RSK-IMP-022',
  },
  {
    ac: 'M5-AC-004',
    status: 'partial',
    scope: 'node-logic',
    evidence: ['src/performance/memory.test.ts'],
    measurementBoundary:
      '内存预算抽象(六档压力/Reservation/GcProbe 接缝)在;绝对存活字节待 --expose-gc',
    blockedBy: '真实采集 + ≥5 次重复离散度延后至 M7-08(GAP-048)',
  },
  {
    ac: 'M5-AC-005',
    status: 'verified',
    scope: 'node-logic',
    evidence: [
      'src/performance/quality-policy.test.ts',
      'src/performance/degradation.test.ts',
      'src/performance/runtime.characterization.test.ts',
    ],
    measurementBoundary:
      '决策边界(单步/Hysteresis/user-lock/unknown 不折叠)为内核逻辑可证;控制器尚未接线进 Runtime',
    note: 'kernel, not wired — runtime.ts:207 现态由 characterization 锁定',
  },
  {
    ac: 'M5-AC-006',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/evaluation/dimensions.test.ts', 'src/evaluation/scoring.test.ts'],
    measurementBoundary: '5/10 维度可执行(objective/E1);其余 5 维诚实 not-verified',
  },
  {
    ac: 'M5-AC-007',
    status: 'partial',
    scope: 'node-logic',
    evidence: ['src/evaluation/dimensions.test.ts'],
    measurementBoundary: '构图(VQ-03)objective 可验;色彩表达(VQ-05)需专家评审佐证',
    blockedBy: '专家评审 + 参考数据集待 M7-10',
  },
  {
    ac: 'M5-AC-008',
    status: 'not-verified',
    scope: 'node-logic',
    evidence: [],
    measurementBoundary: '运动时序质量需多帧快照;M2-03 仅定义单帧',
    blockedBy: '多帧快照 + GAQ-11-06 阈值校准待 M7-05/M7-10',
  },
  {
    ac: 'M5-AC-009',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/evaluation/scoring.test.ts'],
    measurementBoundary:
      'Score/Confidence/Coverage 三重分离 + 门禁不被综合分替代为逻辑可证;权重未经校准',
  },
  {
    ac: 'M5-AC-010',
    status: 'not-verified',
    scope: 'expert-review',
    evidence: [],
    measurementBoundary: '代表性作品基准需参考数据集;无数据集即门禁失真',
    blockedBy: 'GAQ-11-10 参考数据集与专家评审待 M7-10',
  },
]

/** An M5 work item deliberately deferred, with the condition that would unlock it. */
export interface M5DeferredWP {
  readonly wp: string
  readonly reason: string
  readonly unlock: string
}

/**
 * Deferred M5 items (登记为后续,本批不做). Length is asserted ≥ 6 by the conformance test.
 */
export const M5_DEFERRED_WP: readonly M5DeferredWP[] = [
  {
    wp: 'M5-03 CPU 热点消除',
    reason: '需先有真实采集数据定位热点',
    unlock: 'M5-02 采集数据落地后',
  },
  {
    wp: 'M5-04 GPU 优化',
    reason: '合批/实例化撞 check-forbidden:71 且后端未接线 + node 无 GPU 计时',
    unlock: '门禁阶段化决策 + 后端 M3-03/04',
  },
  {
    wp: 'M5-06 Runtime 接线',
    reason: '改 runtime.ts:207 破坏 byte-for-byte M1 等价不变量,后端零读取 quality.tier',
    unlock: '有真实后端消费者 + 浏览器 E4',
  },
  {
    wp: 'M5-05 真实 --expose-gc 采集',
    reason: 'node 默认环境无 gc,绝对字节不可信',
    unlock: 'M7-08 CI 容器化 + ≥5 次离散度',
  },
  {
    wp: 'M5-08 完整 10 维 + 专家评审',
    reason: 'VQ-06/07/08/09/10 需图像 E2/专家 E4 证据',
    unlock: 'M7-10 参考数据集 + 专家评审',
  },
  { wp: 'M5-09 权重校准', reason: '当前权重未经真实基准校准', unlock: 'M7-08 真实基准数据' },
  {
    wp: 'tools/perf-panel DOM 接入',
    reason: 'node 无 DOM,无法产面板证据',
    unlock: 'M7-09/M7-11 浏览器接入',
  },
]
