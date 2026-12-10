/**
 * M6-17 — M6 conformance registry (pure data, honesty-first).
 *
 * Field-for-field isomorphic with `src/performance/conformance/types.ts` (M5) and the M3/M4
 * `renderer|worker/conformance/types.ts`: a `verified` AC must point at a real node test file whose
 * path exists in the repository; `partial` / `not-verified` carry a mandatory
 * `measurementBoundary` plus a non-empty `blockedBy`. `m6.conformance.test.ts` turns that convention
 * into failing assertions, so "no capability over-claiming" is enforced rather than promised.
 *
 * The scope vocabulary is M6's own because the slice's evidence is structurally different from M5's:
 *  - `node-logic` — provable in a DOM-less process, no stand-in involved.
 *  - `injection-contract` — the binding layer is real code, but the framework hooks are duck-typed
 *    stand-ins, so no real render tree was produced (the zero-new-dependency ruling).
 *  - `dom-shim` — a hand-written element/registry stand-in; registration contract only.
 *  - `framework-runtime` — would need an actual React/Vue runtime. Never claimed in this slice.
 *  - `browser` — would need a real DOM (custom-element upgrade timing, Shadow DOM, contentRect).
 *  - `bundler` — would need a real bundler/resolution matrix (subpath and `sideEffects` questions).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

/** The ten M6 acceptance criteria (IMPLEMENTATION_PLAN §12.6 / GAQ-12-04). */
export type M6AC =
  | 'M6-AC-001'
  | 'M6-AC-002'
  | 'M6-AC-003'
  | 'M6-AC-004'
  | 'M6-AC-005'
  | 'M6-AC-006'
  | 'M6-AC-007'
  | 'M6-AC-008'
  | 'M6-AC-009'
  | 'M6-AC-010'

/** Three honest statuses, same vocabulary as M3/M4/M5. */
export type M6ConformanceStatus = 'verified' | 'partial' | 'not-verified'

/** Where the evidence actually lives — never a claim of browser or framework proof. */
export type M6Scope =
  'node-logic' | 'injection-contract' | 'dom-shim' | 'framework-runtime' | 'browser' | 'bundler'

/** One AC record. */
export interface M6ACRecord {
  readonly ac: M6AC
  readonly status: M6ConformanceStatus
  readonly scope: M6Scope
  /** Repo-root-relative paths to the test files that prove a `verified` AC. */
  readonly evidence: readonly string[]
  /** Explicit statement of what was and was NOT measured. Mandatory for every record. */
  readonly measurementBoundary: string
  readonly note?: string
  /** Required (non-empty) whenever `status !== 'verified'`. */
  readonly blockedBy?: string
}

/**
 * The honest M6 verdict for this node-kernel + injection-adapter slice:
 *  - verified (4): AC-001 extension contract, AC-002 preset grading & migration,
 *    AC-003 plugin lifecycle rollback, AC-005 dependency/conflict detection.
 *  - partial (6): AC-004 permission boundary (Proxy only, no execution域), AC-006/007 React/Vue
 *    bindings (duck hooks, no render tree), AC-008 Web Component (stand-in element),
 *    AC-009 SSR/hydration (import safety really verified, hydration matrix not), AC-010
 *    ownership & cleanup (node ledger only, no detached canvas / GPU resource).
 *  - not-verified (0) as a whole AC — but two *halves* inside AC-008/009/010 are exactly that,
 *    and the `measurementBoundary` text says which.
 */
export const M6_CONFORMANCE_REGISTRY: readonly M6ACRecord[] = [
  {
    ac: 'M6-AC-001',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/extension/types.test.ts', 'src/extension/states.test.ts'],
    measurementBoundary:
      '10 态转移表逐项相等 + 非法转移抛 code + manifest 只读副本(改返回值不污染源)均为纯 node 逻辑',
  },
  {
    ac: 'M6-AC-002',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/preset/stability.test.ts', 'src/preset/migration.test.ts'],
    measurementBoundary:
      '分级(8/52/60 差额显式化)与迁移链纯函数(入参不变、同输入两次结果逐项相等、未知版本报 code)可完整执行',
    note: '只落机制:PresetSchema 未加字段、built-in.ts 未拆,GAP-007 保持 identified',
  },
  {
    ac: 'M6-AC-003',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/plugin/lifecycle.test.ts', 'src/plugin/registry.characterization.test.ts'],
    measurementBoundary:
      'install→activate→deactivate→uninstall 全序列 + 失败注入回滚后全局 presetRegistry 回到 60 + 二次 uninstall 幂等 + 账本归零',
  },
  {
    ac: 'M6-AC-004',
    status: 'partial',
    scope: 'node-logic',
    evidence: ['src/extension/permissions.test.ts'],
    measurementBoundary:
      '未声明权限调用 registerGeometry ⇒ PERMISSION_DENIED + 必产审计事件 + listPlugins() 不被污染,均可证;真实隔离执行域仅到类型层',
    blockedBy: 'Worker 沙箱需 Worker 环境与运行时克隆语义(撞禁串 + 本切片不引环境),延后 M7',
  },
  {
    ac: 'M6-AC-005',
    status: 'verified',
    scope: 'node-logic',
    evidence: ['src/extension/registry.test.ts', 'src/extension/graph.test.ts'],
    measurementBoundary:
      '环路径集合可答"哪个节点构成循环依赖"、版本区间、同 id 冲突均可证;复杂度以计数器取证(200 descriptor × 50 resolve ⇒ resolveCount=1)',
  },
  {
    ac: 'M6-AC-006',
    status: 'partial',
    scope: 'injection-contract',
    evidence: ['src/adapter/react/hooks.test.ts', 'src/adapter/contract-suite.test.ts'],
    measurementBoundary:
      '绑定层为真实代码且跑通用契约套件(重复 render 不重复初始化、unmount 恰一次 destroy、props 变更走 update、SSR ⇒ unavailable)',
    blockedBy: '零新依赖裁定下无真实 React 运行时与渲染树,组件语义(useSyncExternalStore 等)未证',
  },
  {
    ac: 'M6-AC-007',
    status: 'partial',
    scope: 'injection-contract',
    evidence: ['src/adapter/vue/composables.test.ts', 'src/adapter/contract-suite.test.ts'],
    measurementBoundary:
      '注入式 composables 与响应式替身可证(watchEffect 重跑 N 次只产生 1 次 flush、scope dispose 释放)',
    blockedBy: '零新依赖裁定下无真实 Vue 运行时,reactivity 与 SFC 编译产物未证',
  },
  {
    ac: 'M6-AC-008',
    status: 'partial',
    scope: 'dom-shim',
    evidence: ['src/adapter/contract-suite.test.ts'],
    measurementBoundary:
      '自建 customElements/HTMLElement/ResizeObserver 替身下可证:注册幂等不抛 TypeError、同批 3 次 setAttribute 引擎只收 1 次更新、disconnect 必达、零尺寸不进引擎',
    blockedBy:
      '规范方法为 Browser Test:真实 customElements upgrade 时序、Shadow DOM 样式隔离、真实 contentRect 均不可证',
  },
  {
    ac: 'M6-AC-009',
    status: 'partial',
    scope: 'node-logic',
    evidence: ['src/adapter/ssr.test.ts'],
    measurementBoundary:
      '拆两半:SSR 导入安全 = verified(node 即无 DOM 环境,公开入口 await import 不抛、十旗标全 false,是真实验证而非替身);Hydration 矩阵 = not-verified',
    blockedBy: '真实服务端渲染 + 客户端 hydrate、Shadow DOM 与框架 hydration 运行时不可得',
  },
  {
    ac: 'M6-AC-010',
    status: 'partial',
    scope: 'node-logic',
    evidence: [
      'src/adapter/controller.test.ts',
      'src/adapter/contract-suite.test.ts',
      'src/adapter/size-observer.test.ts',
    ],
    measurementBoundary:
      'node 侧幂等(mount/destroy 重复调用)、账本归零(outstandingObservers === 0)、清理器异常隔离、11 态全转移覆盖可证,且四条宿主路径跑同一套件',
    blockedBy: '真实 detached canvas 与 GPU 资源的释放不可证(TD-007 同因:需浏览器 + GPU 上下文)',
  },
]

/** An M6 work item deliberately deferred, with the condition that would unlock it. */
export interface M6DeferredWP {
  readonly wp: string
  readonly reason: string
  readonly unlock: string
}

/**
 * Deferred M6 items (计划「明确延后」清单;第 3 项 runtime.ts:207 接线 M5 已登记,此处不重复)。
 * Length is asserted ≥ 6 by `src/extension/m6.conformance.test.ts`.
 */
export const M6_DEFERRED_WP: readonly M6DeferredWP[] = [
  {
    wp: 'M6-08/09 真实 React/Vue 运行时集成与渲染树',
    reason: '需用户改判「零新依赖」裁定;本切片只有鸭子契约注入,无框架包可装',
    unlock: '依赖裁定变更 + M7-09 浏览器矩阵',
  },
  {
    wp: 'M6-10/13 Browser Test 矩阵',
    reason:
      '真实 customElements upgrade、Shadow DOM 隔离、真实 ResizeObserver contentRect、hydration 需浏览器',
    unlock: 'M7-09(浏览器测试环境)',
  },
  {
    wp: 'M6-04 Plugin Worker-Isolated 沙箱级隔离',
    reason: '需 Worker 环境与运行时克隆语义(与禁串纪律冲突)',
    unlock: 'M7(Worker 执行域)',
  },
  {
    wp: 'M6-07 Marketplace 真实服务端分发',
    reason: '无 Marketplace 服务端与网络出口,RemotePresetRepository 只能对注入的 fetch-like 断言',
    unlock: '真实服务端 + 网络出口',
  },
  {
    wp: 'M6-02 built-in.ts 物理拆分(8 verified / 52 experimental 两文件)',
    reason: '收益是按需打包,风险是触碰 preset-baseline 锚点与全量重排;M6 只做逻辑分级',
    unlock: 'M7/M8(包治理)',
  },
  {
    wp: 'package.json#sideEffects 与 preset/registry 顶层自动注册的隐患',
    reason: '发现但未处置:该声明把顶层注册标为无副作用,消费者 tree-shaking 可能摇掉注册',
    unlock: 'M8(ADR-IMP-017 包治理);本切片不改、不新增 GAP',
  },
]
