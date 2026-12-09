# D 阶段报告：真实渲染路径性能基线（D-1～D-6）

- 日期：2026-12-09
- PR：PR-7
- commit（基线锚点）：`1c8d0881d58a29e354468c4e1a8c2468f8ef6a5a`
- 产物：`perf-baseline.json`（同目录）

## ⚠️ 诚实性声明（置于首页，GAQ-06-01 §5.3 / PGOV-014）

1. **本基线不含光栅化成本。** stub context 是 no-op，不产生任何像素。
   `gaq.renderer.frame.cpu_duration` 是 **CPU 侧命令提交时间**，不是 GPU 执行时间。
2. 无 GPU 计时、无真实 rAF 节流 →
   `gaq.renderer.frame.gpu_duration` 与 `gaq.renderer.frame.interval` **一律记为
   `'Unavailable'`，未记为 0**（GAQ-06-06 §5.2「Unknown 信号不得被解释为零」）。
3. 数字受 CPU 频率/散热/后台负载影响，**禁止跨机器趋势外推**（RSK-IMP-022 / R-06）。
   M3 起需用浏览器测量校准。

## D-1 harness 设计

| 文件                                          | 内容                                                    |
| --------------------------------------------- | ------------------------------------------------------- |
| `src/benchmarks/render-path.bench.ts`         | 计划点名文件。`RenderPathMetrics` 契约 + 两个采集器     |
| `src/benchmarks/fixtures.ts`                  | stub-ctx 记录器、stub canvas、手动 rAF 环境、固定场景集 |
| `src/benchmarks/render-path.baseline.test.ts` | 采集 + 诚实性护栏 + JSON 发射                           |

### 驱动的是真实生产链路

```
createGenerativeArt()  →  instance.start()      (runtime.ts:127)
  → resolveCanvas / updateViewport              (runtime.ts:93 / :104)
  → new Canvas2DRenderer().initialize()          (runtime.ts:133-134)
  → buildScene()  ← 模块私有，含 60 分支 switch   (runtime.ts:170 / :185)
  → scheduler.start(frame)                       (runtime.ts:137)
  → frame() → renderer.render(scene, ctx)        (runtime.ts:114-124 → canvas2d.ts:74)
```

**为什么必须走完整入口**：8 个具名 preset 的构建函数 `buildFlow` / `buildMesh` /
`buildOrbital` / `buildAtmosphere` 是 `runtime.ts` 的**模块私有函数**
（L328 / L512 / L471 / L559，未 `export`），外部无法调用。任何"重实现"都不等于真实路径。

**零生产代码改动**：场景对象由 harness 侧包装 `Canvas2DRenderer.prototype.render` 捕获
（`runtime.ts:118` 把它作为首个实参传入），耗时在包装层测量，`finally` 中还原。

### stub ctx 成员

- 显式实现：计划 D-1 点名的 14 个方法 + `addColorStop`，加代码 grep 补全的 12 个
  （`scale/fillRect/strokeRect/translate/rotate/drawImage/measureText/quadraticCurveTo/rect/setLineDash/clip/isPointInPath`）
- 属性写入计数：`shadowBlur/shadowColor/globalAlpha/globalCompositeOperation/fillStyle/strokeStyle/lineWidth/lineCap/lineJoin`
- **Proxy 兜底**：任何未预期成员读/写都会记入 `unplannedCtxMembers`。
  实测 **4 个场景全部为空** → 显式清单完整（可证明，而非假设）。

### 计划清单中本场景集**未触达**的方法（诚实记录）

14 项必需方法，本场景集触达 **10 项**，未触达 4 项：

| 未触达                 | 原因（已核实代码位置）                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `lineTo`               | `canvas2d.ts:156-158` 仅当 `scaled.length === 2` 时调用；基准场景曲线均为 300 点                   |
| `closePath`            | 仅 `filled-curve`/带闭合逻辑的命令使用；flow/mesh/orbital 未产生该类命令                           |
| `createLinearGradient` | 仅当 `style.colorEnd` + `style.gradient` 存在时（`createStrokeStyle`）；三个基准 preset 未配置渐变 |
| `createRadialGradient` | 同上（径向渐变分支）                                                                               |

单独看每个场景的未触达集合：
`flow` / `mesh` / `synthetic-60-layer` = 上述 4 项 + `fill` + `arc`；
`orbital` = `moveTo, lineTo, bezierCurveTo, closePath, stroke, create*Gradient`
（orbital 全部命令是 `points` 类型 → 只走 `drawGlowPoints` 的 `arc` + `fill`，`canvas2d.ts:136-138`）。

**结论**：计划 D-1 的方法清单是**超集**，覆盖完整 Canvas2D 能力面；基准场景集
（按计划 D-2 固定为 4 个）只触达其中 71%。要覆盖渐变与闭合路径需在 M3 扩充场景集 → 登记为 GAP-045。

## D-2 固定基准场景集与预期对账

固定项（PGOV-022）：`seed = 20261209`（显式传入，**不用**默认 `Date.now()` → 规避 GAP-033）、
viewport `1280×720`、`dpr = 1`、30 帧。

| 场景               | 计划预期       | **实测 layer** | 实测 drawCommand | 一致 |
| ------------------ | -------------- | -------------- | ---------------- | ---- |
| flow               | 12 curve layer | **12**         | 12               | ✅   |
| mesh               | 20 layer       | **20**         | 20               | ✅   |
| orbital            | 70 point       | **5**          | 5                | ❌   |
| synthetic-60-layer | 60 layer       | **60**         | 60               | ✅   |

**`orbital` 实测 5 层，非计划的 7 层** → D-2 预期规模是人工估算，与实际 `buildOrbital()`
（`runtime.ts:471`）不符。按计划原则**不改生产代码凑数**，只登记差异。
计划说的「70 point」是 point 数而非 layer 数，此处按 layer 维度对账。
→ 该差异是 **F-3 README 事实校正**与 **E-3 盘点**的输入。

同时注意：`orbital` 的每个 layer 只有 1 条 `points` 命令，其 point 数由
`buildOrbital` 内部决定，未被本 harness 的 `sample` 包装捕获（points 命令无 `sample()`）。

## D-3 实测指标

`provenance` 逐项标注 `measured` / `estimated` / `derived` / `Unavailable`（PGOV-004）。

### 真实 preset 场景

| 指标                                                 | flow                  | mesh                  | orbital               | 标注                |
| ---------------------------------------------------- | --------------------- | --------------------- | --------------------- | ------------------- |
| `gaq.runtime.initialization.duration` (ms)           | 0.769                 | 0.321                 | 0.191                 | measured            |
| `gaq.scene.build.duration` (ms)                      | 0.547                 | 0.295                 | 0.165                 | **derived**（见下） |
| `gaq.renderer.frame.cpu_duration` mean (ms)          | 0.577                 | 0.741                 | 0.059                 | measured            |
| p50 / p95 / p99 (ms)                                 | 0.577 / 0.967 / 1.206 | 0.759 / 1.103 / 1.295 | 0.061 / 0.072 / 0.073 | measured            |
| `gaq.renderer.frame.draw_call_count` (/frame)        | 25                    | 41                    | 145                   | measured            |
| `gaq.renderer.frame.shadow_op_count` (/frame)        | 25                    | 41                    | 72                    | measured            |
| `gaq.renderer.frame.point_allocation_count` (/frame) | 7,200                 | 12,000                | **Unavailable**       | estimated           |
| `gaq.scene.layer_count`                              | 12                    | 20                    | 5                     | measured            |
| `gaq.renderer.frame.gpu_duration`                    | `Unavailable`         | `Unavailable`         | `Unavailable`         | 强制                |
| `gaq.renderer.frame.interval`                        | `Unavailable`         | `Unavailable`         | `Unavailable`         | 强制                |

### 合成最坏场景

`synthetic-60-layer`（源自 flow，layer 复制至 60）：
frame cpu **2.02 ms**（p50 2.286 / p95 2.404 / p99 2.409），draw_call 121/frame，
shadow_op 121/frame，point_allocation **180,000/frame**，
sample 调用 9,000 次 / 2,700,000 点（30 帧合计）。

→ **60 layer 的 CPU 提交成本约为 12 layer 的 3.5×**（2.02 vs 0.577 ms），
sub-linear 是因为 `drawGlowStroke` 的 sample 成本随 layer 线性、而每帧固定开销不变。
这条曲线是 M5 预算门禁的首个定量输入。

### 两处 `derived` / `Unavailable` 的理由（不可消除，只能声明）

1. **`gaq.scene.build.duration` 标 `derived`**：`= start() 总耗时`。
   `buildScene()` 是 `runtime.ts` 私有函数，`start()` 内还串了 `resolveCanvas` /
   `updateViewport` / `new Canvas2DRenderer()` / `initialize()`。M0 禁止改生产代码
   加计时钩子（ADR-IMP-024 / R-04），故只能整体计。已在 harness 注释中写明。
2. **`gaq.renderer.frame.point_allocation_count` 在 orbital 标 `Unavailable`**：
   该指标定义为「`sample()` 派生的 Point 分配」。`orbital` 的命令全是 `points` 类型
   （`canvas2d.ts:136-138`），不调用 `sample()` → 计数恒为 0。若记 `0` 会被读成
   「零分配」，违反 GAQ-06-06 §5.2 → 记 `Unavailable`。
   （首版 harness 确实输出了 `0`，本次修正 —— 属 D-3 自查发现的真实缺陷。）

## D-4 observe-only 护栏

- 测试文件 **不含任何墙钟阈值断言**（无 `toBeLessThan(N)`）→ 不会引入不稳定门禁。
- 断言只覆盖：结构性（layer/draw/sample > 0）、诚实性（`gpu_duration`/`interval`
  必须 `=== 'Unavailable'`、`provenance` 同步、`unplannedCtxMembers` 必须为空）、
  stub 完整性（`REQUIRED_CTX_METHODS ⊆ STUB_CTX_METHODS`）。
- 预算门禁本身属 **M5**。

## D-5 `perf.bench.test.ts` 处置

| 计划要求                                                                | 执行情况                                     |
| ----------------------------------------------------------------------- | -------------------------------------------- |
| 不改阈值                                                                | ✅ 30+ 条墙钟阈值一字未改（GAQ-12-03 §20.7） |
| 不改 `vitest.config.ts` 的 `include`                                    | ✅ 一字未改                                  |
| CI 分离 job `npx vitest run src/benchmarks` + `continue-on-error: true` | ✅ 写入 G-1 的 `perf` job                    |
| 文件内加 TODO 指向 M5 真实 benchmark 框架                               | ✅ 已加头注释 + `TODO(M5-01)`                |
| **不删除**该文件                                                        | ✅ 保留                                      |

**必须记录的偏差**：因 `include` 不变，`perf.bench.test.ts` 与新加的
`render-path.baseline.test.ts` **仍会随 `npm test` 运行**，GAP-028 的风险未消除，
只是多了 CI 层的独立可见性。这是计划 D-5「不改 include」与「墙钟断言移出默认套件」之间的
**内在张力**，非执行偏差 —— 登记为 GAP-028 的处置限制。

## D-6 coverage 排除 `src/**/index.ts` 的影响登记

`vitest.config.ts:12` 的 `coverage.exclude` 含 `'src/**/index.ts'`。
这些桶文件承载全部 re-export，被排除后覆盖率**虚高**（分母少掉 8 个 barrel + 若干 index）。
M0 只登记 → **GAP-046**（Medium，M7 收口）。

## 对既有 GAP 的新证据

| GAP               | 新证据                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-029           | **已消解**：真实渲染路径首次有可复现数字（本文件 + perf-baseline.json）                                                                                                                                                                 |
| GAP-032           | harness 已产出 P50/P95/P99，但 `FPSMonitor` 仍只算平均 FPS → 维持 M5                                                                                                                                                                    |
| GAP-033           | 本 harness 靠显式传 seed 规避；默认路径仍 `Date.now()`（`core/config.ts:55`）                                                                                                                                                           |
| **GAP-045**（新） | 计划 D-1 的 ctx 方法清单是能力超集；4 场景基准集只触达 10/14（71%），渐变与闭合路径分支未被测量 → M3 扩充场景集                                                                                                                         |
| **GAP-046**（新） | `vitest.config.ts:12` 排除 `src/**/index.ts` 导致覆盖率虚高                                                                                                                                                                             |
| **GAP-047**（新） | `buildFlow`/`buildMesh`/`buildOrbital`/`buildAtmosphere` 及 `buildScene` 全为 `runtime.ts` 私有函数，无任何单元级可测入口 —— 场景构建逻辑只能通过完整启动路径间接测量（本次 harness 即因此不得把 `scene.build.duration` 记为 measured） |

## 基线对比四项

| 项                       | A 阶段               | C 阶段后 | **D 阶段后**                                |
| ------------------------ | -------------------- | -------- | ------------------------------------------- |
| `npm run typecheck`      | 0                    | 0        | **0**                                       |
| `npm run typecheck:test` | 命令不存在           | 0        | **0**                                       |
| `npm run lint`           | 75 error / 6 warning | 0 / 9    | **0 error / 14 warning**                    |
| `npm run test`           | 5 files / 98 tests   | 8 / 116  | **9 files / 127 tests**                     |
| `npm run build` 产物     | 12                   | 14       | **14**（未重跑，本 PR 不触碰 src 生产代码） |
