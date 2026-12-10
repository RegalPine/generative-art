# M7-01 · Test Architecture（测试分层矩阵）

M7-AC-001「核心测试分层完整」的必需证据。依据 GAQ-12-01 §12.3 要求覆盖的 10 类测试
（`docs/IMPLEMENTATION_PLAN.md` §13.4）与 GAQ-09-01（`docs/writing-block (62).md`）。

现状基线（M7-01 锚 HEAD `9373004` = **77 files / 1214 tests**；M7-02～12 功能测试补齐后本机实测
= **77 files / 1220 tests**，node 侧 files Δ=0、tests +6 全部追加至既有文件末尾，见下）。全部运行于
`vitest.config.ts:6` 的 `environment: 'node'`。`environment: 'node'` 是**显式设计承诺**而非疏忽——
`src/adapter/events.test.ts:11`、`src/worker/conformance/types.ts:7` 均声明「不主张浏览器执行」，
故不得为凑数全局切 jsdom。浏览器/GPU/DOM 用例落 `tests/` Playwright 子包（chromium lane 本机 13 passed）。

## 1. 分层矩阵

| 层 | 类别（GAQ-12-01 §12.3） | runner | environment | 目录 | 当前状态 | 归属 WP | 关联 GAP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L1 | Unit（六层领域不变量、确定性） | vitest | node | `src/**/*.test.ts` | **覆盖**（1220 断言主体；M7-02 追加边界/property 零头至 `determinism.test.ts`） | M7-02 扩 | GAP-015 |
| L2 | Contract（Stage/Renderer/Worker/Adapter 契约） | vitest | node | `src/*/conformance/`、`src/adapter/contract-suite.test.ts` | **覆盖**（4 份 registry 同构） | M7-03/05 | GAP-015 |
| L3 | Integration（Pipeline / Scene / RenderGraph） | vitest | node | `src/pipeline/`、`src/scene/`、`src/semantic-e2e.test.ts` | **覆盖**（M7-03 追加 cancel/error 至 `equivalence.test.ts`；M7-04 Scene/Transaction 6 文件既有覆盖，纯登记） | M7-03/04 | GAP-015 |
| L4 | System（端到端最小垂直切片） | vitest | node | `src/*.conformance.test.ts`（M4/M5/M6 e2e） | **覆盖**（node 契约；M7-05/06 浏览器侧经 `tests/contract`+`tests/integration` 补卸载/降级） | M7-04/06 | GAP-014/015 |
| L5 | **Visual Regression（图像比较 / Golden）** | Playwright | browser | `tests/visual/` + `tests/visual/golden/` | **landed-unverified**（M7-07 `toHaveScreenshot` + 3 golden 单环境 chromium/canvas2d/dpr1；跨平台不可比、GH 无 GPU） | M7-07 | GAP-020 |
| L6 | Performance / Benchmark（回归判定） | vitest observe | node | `src/benchmarks/*.bench.test.ts` | **部分**（M7-08 observe-only 登记判定口径；墙钟断言仍在阻塞门禁内=GAP-028 未解） | M7-08 | GAP-028 |
| L7 | Stress / Reliability（并发/取消/崩溃恢复） | vitest | node | `src/worker/stress.test.ts`、`src/performance/stress.test.ts` | **覆盖**（node 层） | M7-06 | GAP-014/015 |
| L8 | **Cross-browser（真实浏览器执行）** | Playwright | browser | `tests/{browser,contract,integration,visual,compat}/` | **landed**（chromium 多 project 本机 13 passed；firefox/webkit 经 `PW_MATRIX` 仅 main/定时；远端 CI 未绿=GAP-022） | M7-09 | GAP-015/014 |
| L9 | **Cross-renderer Conformance（WebGL/WebGPU）** | Playwright | browser/gpu | `tests/contract/`（能力门 `skipIf` 只断言降级） | **partial**（M7-05 无能力→优雅降级可证；真实 GPU 结论 `not-verifiable + blockedBy RSK-IMP-022`） | M7-05/09 | RSK-IMP-022 |
| L10 | Benchmark Validation（基准集独立验证） | Playwright + node | browser | `tests/visual/` + `src/evaluation/` | **partial**（M7-10 立协议 `EXPERT_REVIEW_PROTOCOL.md` + golden 基准子集；真人评审执行=人工门控，GAP-020 in-progress） | M7-10 | GAP-020 |

**L5 / L8 / L9 / L10 即 M0-06 遗留的「浏览器 / 集成 / 视觉层 → M7」**。本轮把 L8 从「零」推进到「有真实浏览器断言」，其余按 WP 分批。

## 2. 为什么浏览器测试落 `tests/` 而非 `src/`

四条 `src/` 内硬护栏共同决定（任一被触碰都会让阻塞门禁 `quality` 变红）：

1. `src/extension/m6.conformance.test.ts:272-274`：`listTs(SRC)` 递归遍历 **`src/**` 全部 `.ts`（含 `.test.ts`）**，禁止 `react|vue|jsdom|happy-dom` 字面 import。
2. `src/extension/m6.conformance.test.ts:319`：`expect(names).toEqual(FROZEN_DEV_DEPS)` —— root `devDependencies` 冻结为 9 项；新增 root 依赖即 fail。
3. `src/extension/m6.conformance.test.ts:332-354`：钉死 `preset-baseline.test.ts` / `runtime.ts:207` / `fixtures.ts:292` / `render-path.baseline.test.ts:150` 的**行号锚**；在这些文件插删行即 fail。
4. `docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs`：只扫 `git show -- src`，禁 `new OffscreenCanvas(` 等字面出现在生产 `.ts`（引擎 bundle 恰含此字面）。

→ 把 Playwright 依赖与浏览器规格全部放**仓库根 `tests/` 子包**（独立 `package.json`），
对四条护栏**结构性不可见**：root `package.json`/`package-lock.json`/`vitest.config.ts`/`src/**` 一字不改，
`npm run test` 的 77 文件 / 1214 断言零回归。

## 3. Fast / Full 双模式（GAQ-09-01 §4.3）

| 模式 | 触发 | 运行集合 | 门禁 |
| --- | --- | --- | --- |
| Fast | 每个 commit / PR | node 全量（`npm test`）+ 静态四项 | `quality` job 阻塞 |
| Full（浏览器） | main / 手动 | `cd tests && npm test`（chromium 起步） | `browser-tests` job **非阻塞**（`continue-on-error`） |

浏览器 lane 转正式阻塞门禁的时机 = **M7-11**（届时可能需维护者裁定以 ADR 解冻 root devDeps，见 `ENVIRONMENT_MATRIX.md` §3）。

## 4. WP → project → 目录映射（可扩展性验收点）

后续每个 WP 只需「往已存在的目录加文件」，不再动平台配置：

| WP | project | 目录 | 门禁层级 |
| --- | --- | --- | --- |
| M7-02 领域单元 | node | `src/**`（扩既有） | blocking |
| M7-03 Pipeline 契约 | node | `src/pipeline/` | blocking |
| M7-04 Scene/Snapshot | node | `src/scene/`（既有 6 文件覆盖，纯登记） | blocking |
| M7-05 Render Graph / Renderer 一致性 | node + browser | `src/renderer/` + `tests/contract/`（能力门降级） | node blocking / browser observe |
| M7-06 Worker 并发 | node + browser | `src/worker/` + `tests/integration/`（OffscreenCanvas 卸载） | blocking / observe |
| M7-07 视觉回归体系 | browser | `tests/visual/` + `tests/visual/golden/` | observe → M7-11 转 blocking |
| M7-08 性能基准 | node observe | `src/benchmarks/`（判定口径登记，不改测） | observe-only |
| M7-09 兼容性矩阵 | browser | `tests/compat/`（多 project + DPR/reduced-motion） | observe |
| M7-10 视觉质量基准 | browser + node | `tests/visual/` + `src/evaluation/` + `EXPERT_REVIEW_PROTOCOL.md` | review |
| M7-11 自动化门禁 | — | `.github/workflows/ci.yml` | 转阻塞决策 |
| M7-12 质量证据库 | — | `docs/baseline/**/{raw,derived}/` | 治理 |

## 5. 诚实性纪律

沿用已交付四次的 conformance registry 同构（`src/{renderer,worker,performance,extension}/conformance/types.ts`）：
`verified` 必须指向仓库内**真实存在**的测试路径；`partial` / `not-verified` 必须带 `measurementBoundary` + 非空 `blockedBy`。
本轮平台底座对 L5/L9/L10 **不声明 verified**，仅声明 chromium 路径的 L8「已落地」，GPU 一律 `not-verified + blockedBy RSK-IMP-022`。
禁止未经审批覆盖 Golden Image、禁止改测试阈值掩盖回归（GAQ-12-03 §20 / PLAN §13.4）。
