# M7 · 出口门禁汇总（derived，M7-02～12）

> 由 `raw/` 汇总的人读判读，非脚本产物。每有 raw 更新须复核本表。
> 口径基线：node `npx vitest run` = **77 files / 1220 tests / 0 failed**（1214→1220，+6，files Δ=0）；
> 浏览器 `cd tests && npx playwright test` = **13 passed**（chromium 多 project）。锚工作树 HEAD 见 README。

## 1. WP × 状态 × 证据

| WP | 交付 | 状态 | 落点 / 证据 | 诚实性标注 |
| --- | --- | --- | --- | --- |
| M7-01 | Playwright 子包底座 | verified-local | `tests/`、`browser/canvas2d.smoke.spec.ts` | chromium 本机绿，远端 GAP-022 |
| M7-02 | 领域单元边界/property 零头 | verified-local | `src/determinism.test.ts` 末 describe（+3） | 不引 fast-check（root devDeps 冻结），复用仓内 LCG |
| M7-03 | Pipeline cancel/error/回滚 | verified-local | `src/pipeline/equivalence.test.ts` 末 describe（+3） | throw→PipelineError、pre-abort→cancel、results frozen |
| M7-04 | Scene/Snapshot/Transaction | covered（纯登记） | `src/scene/` 既有 6 文件 | 未新增用例，仅文档指向 describe 行号 |
| M7-05 | 后端一致性（能力门降级） | verified-local / GPU not-verifiable | `tests/contract/renderer.contract.browser.spec.ts` | 无能力→canvas2d 降级可证；真实 GPU=RSK-IMP-022 |
| M7-06 | Worker + OffscreenCanvas 卸载 | verified-local | `tests/integration/worker-offscreen.browser.spec.ts` | 禁串字面只此 tests/；skipIf 优雅降级 |
| M7-07 | 视觉回归 golden 体系 | landed-unverified | `tests/visual/*.spec.ts` + `golden/canvas2d/dpr1/*.png` + `raw/golden-index.json` | 单环境，跨平台不可比，非阻塞 |
| M7-08 | 性能基准判定口径 | observe-only（登记） | 本文件 §2 | 不改阈值/include/quality job；GAP-028 未解 |
| M7-09 | 跨环境矩阵 | verified-local / 远端 deferred | `tests/compat/environment.matrix.spec.ts` | DPR/reduced-motion/viewport chromium 绿；firefox/webkit 仅 PW_MATRIX |
| M7-10 | 专家评审协议 | in-progress（人门控） | `docs/testing/EXPERT_REVIEW_PROTOCOL.md` | 无真人评分，GAP-020 不虚报 verified |
| M7-11 | Quarantine + 非阻塞 job | landed | `docs/testing/QUARANTINE.md` + ci.yml `compat-matrix` | 未转阻塞；`continue-on-error` 保留 |
| M7-12 | 质量证据库 | landed | 本 `evidence/M7/` 目录 | 沿用既有布局，无新 validator |

## 2. M7-08 · 性能基准回归判定口径（observe-only，不改测）

复用 `src/benchmarks/{m5-scenarios,render-path.baseline}.test.ts` 既有 observe-only + not-verifiable 范式：

- **采样**：固定迭代次数 + 预热轮 + 分位数（p50/p95），**非单次墙钟**；判定基于结构性指标（节点数、
  draw-command 数、stableStringify 哈希）与相对漂移，而非绝对毫秒。
- **三禁**（GAP-028 处置限制，本轮严守）：不改 `perf.bench.test.ts` 阈值、不改 `vitest.config.ts`
  include、不改 `quality` 阻塞 job（`ci.yml:34-110`）。→ 墙钟敏感的 30 条断言**仍在阻塞 `npm test` 内**，
  如实登记为 `in-progress`，环境抖动导致的偶发风险未消除。
- **GH runner 数字不写基线**：无稳定硬件 → 记 `not-verifiable`，仅供人工判读漂移方向。

## 3. 未闭合 / 只有用户能推进

- GAP-022：86+ commit 未推 → 远端 CI 首绿 = 只有用户能 push。
- RSK-IMP-022：CI 无真实 GPU → WebGL/WebGPU 结论 `not-verifiable`。
- GAP-020：缺基准数据集 + 真人评审 → 保持 `in-progress`。
- M7-11 浏览器 lane 转正式阻塞门禁 + Golden Image 覆盖审批 = 决策点，本轮只产出判据。
