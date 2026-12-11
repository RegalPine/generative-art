# Technical Debt Register（E-5 / M0-11）

- 基线 commit：`e3013d6`
- 数据模型：GAQ-12-06 §9.3（`docs/writing-block (98).md:681-696`，11 项必填字段）
- 类型词表：GAQ-12-06 §9.1（11 类，同文件 `:656-670`）｜等级词表：§9.2（4 级，`:672-679`）
- 接受条件：GAQ-12-06 §9.4（7 条，`:697-708`）——见 §4 的逐条核验
- 登记目的：**锁定「M0 不许顺手改」的具体位置与偿还阶段**（计划 E-5 原文要求），
  而非罗列代码异味。每条必须能回答「为什么现在不能修」。

## 0. 约定

### 0.1 字段排版

每条债务用一个 `####` 小节，§9.3 的 11 个字段按 4 行表达：

| 行     | 承载字段                                                   |
| ------ | ---------------------------------------------------------- |
| 分级行 | `Category`、`Severity`、`Affected Modules`（含实测规模）   |
| 成因行 | `Root Cause`、`Impact`                                     |
| 处置行 | `Workaround`、`Remediation Plan`、`Target Milestone`       |
| 验收行 | `Acceptance Criteria`、关联 GAP / RSK、**M0 禁止改动依据** |

### 0.2 行数口径（必须显式声明）

本文件所有行数取 **`split('\n').length`**（= `wc -l` + 1，因文件均以换行结尾）。
采用该口径是为了与 `IMPLEMENTATION_PLAN.md` 的既有数字可比：

| 文件                               | PLAN 声明 | 基线 `5b35032` 实测 | 当前实测 | 差异原因                    |
| ---------------------------------- | --------- | ------------------- | -------- | --------------------------- |
| `src/core/runtime.ts`              | 628       | 628 ✅              | **609**  | B-5 删未使用导入 **-19 行** |
| `src/scene/math-scene-builders.ts` | 817       | 817 ✅              | **785**  | B-5 删未使用导入 **-32 行** |
| `src/renderer/canvas2d.ts`         | —         | 368                 | **368**  | 无变化                      |

> **结论**：PLAN 的「628 / 817」在编写时**完全正确**，本文件的「609 / 785」是当前工作树
> 的重新实测值。两者差异 100% 来自 B-5 的 lint 修复，**不是口径错误也不是估算偏差**。
> 后续引用必须写明「当前值」或「基线值」，否则会出现同一文件两个"权威行数"。

## 1. 索引表（21 条）

| Debt ID | 标题（缩写）                                                                   | 类型               | 等级     | 影响模块（实测）                                     | 偿还阶段      | 关联 GAP                  | 关联 RSK |
| ------- | ------------------------------------------------------------------------------ | ------------------ | -------- | ---------------------------------------------------- | ------------- | ------------------------- | -------- |
| TD-001  | `runtime.ts` 单文件承担 4 类职责 + 60 分支 switch                              | Runtime Debt       | Critical | `core/runtime.ts` 609 行 / 60 分支                   | M1-15         | GAP-001、GAP-007          | 003、019 |
| TD-002  | 每帧重采样 + 重复坐标缩放 + 每帧 layer sort                                    | Performance Debt   | High     | `renderer/canvas2d.ts` 368 行                        | M3            | GAP-004、GAP-031          | 022、023 |
| TD-003  | 场景构建器与 preset 数据脱钩（无随机源）                                       | Domain Debt        | High     | `scene/math-scene-builders.ts` 785 行                | M2            | GAP-040、GAP-047          | 001、019 |
| TD-004  | 契约无 `implements` + 语义类型 4 份重复定义                                    | API Debt           | High     | `preset/`、`core/types.ts`                           | M1-01         | GAP-011、GAP-012、GAP-025 | 018、016 |
| TD-005  | 12 个零引用 barrel 文件且内容已漂移                                            | Maintenance Debt   | Medium   | 12 × `index.ts`                                      | M1-02         | GAP-026                   | 016      |
| TD-006  | 8 个整目录 4,985 行（30.4%，格式化后 5,019 / 29.1%，见 GAP-056）从未接入运行时 | Architecture Debt  | High     | `field`/`composition`/`worker`/…                     | M2～M5        | GAP-013、GAP-014、GAP-050 | 001、007 |
| TD-007  | 测试仅 node 环境，无浏览器 / 契约 / 集成层                                     | Test Debt          | High     | `vitest.config.ts`（environment: node）              | M7            | GAP-015                   | 013、022 |
| TD-008  | 墙钟断言位于默认 `npm test`，门禁不稳定                                        | Test Debt          | Medium   | `worker/pool.test.ts`、`perf.bench.test.ts`          | M0-13 / M7-08 | GAP-028                   | 013      |
| TD-009  | 规范无索引 + 断链 + 命名混乱 + 重复文件                                        | Documentation Debt | Medium   | `docs/` 110 md / 109 id                              | M0-09（F-2）  | GAP-021、GAP-035          | 012      |
| TD-010  | 无 CI/CD、无发布流水线                                                         | Maintenance Debt   | High     | `.github/`（不存在）                                 | M0-13（G-1）  | GAP-022                   | 015      |
| TD-011  | `Scene`/`ArtCurve` 含闭包，不可结构化克隆                                      | Concurrency Debt   | High     | `core/types.ts`、`geometry`                          | M2-09         | GAP-030                   | 007      |
| TD-012  | 默认 `seed = Date.now()`，默认路径不可复现                                     | Domain Debt        | High     | `core/config.ts`                                     | M1-01         | GAP-033                   | 011      |
| TD-013  | 发布类型声明不可被消费者独立编译                                               | Maintenance Debt   | High     | `dist/*.d.ts`、`@webgpu/types`                       | M8-02/03      | GAP-042、GAP-043          | 015      |
| TD-014  | 导出面稳定性标注覆盖率仅 1.1%                                                  | API Debt           | Medium   | 376 导出 / 4 `@experimental`                         | M1-01/02      | GAP-053                   | 016      |
| TD-015  | 视觉质量评价体系完全缺失                                                       | Test Debt          | Medium   | 无对应模块                                           | M5 / M7       | GAP-020、GAP-016          | 011      |
| TD-016  | `css/` 无规范条目、`marketplace/` 无实现支撑                                   | Documentation Debt | Medium   | `css/` 228 行、`marketplace/` 176 行                 | M1            | GAP-051、GAP-050          | 012      |
| TD-017  | 依赖方向违规 4 条 + `core ↔ geometry` 运行时环                                 | Architecture Debt  | High     | `scene`/`css`/`renderer`/`geometry`                  | M1            | GAP-036、GAP-049          | 003      |
| TD-018  | 依赖漏洞审计在当前 registry 下不可执行                                         | Security Debt      | Medium   | `package-lock.json`、npmmirror                       | M0-13 / M8-04 | GAP-022                   | 014      |
| TD-019  | Legacy builder 迁移残留（flow 已走 pipeline，59 preset 仍 switch）             | Architecture Debt  | Medium   | `src/core/runtime.ts`、`src/scene/semantic-scene.ts` | M1-15         | GAP-008、GAP-001          | 003      |
| TD-020  | Pattern/Layout/Color 契约名 ↔ field/composition/material 目录名映射            | Domain Debt        | Low      | `src/field`、`src/composition`、`src/color`          | M8-06         | GAP-008                   | 003      |
| TD-021  | 无 `.gitattributes`：`core.autocrlf=true` 使派生证据按平台取到不同 EOL         | Maintenance Debt   | Medium   | `.gitattributes`、`.prettierrc`、`evidence/tools/`   | M1            | GAP-056                   | 014      |

> **`Rendering Debt` 与 `Capacity` 类目的处理**：§9.1 的 `Rendering Debt`（后端一致性 / 资源问题）
> 在 M0 没有可登记的实例 —— 只有 1 个后端接入运行时，跨后端一致性与 GPU 资源面**尚不存在**
> （GAP-005 已把该事实记录为能力缺失）。按「无证据不虚构」原则，此处**留空并注明理由**，
> 而不是为凑满 11 类而编造条目。M3 接线后必须回填。

## 2. 逐条登记（GAQ-12-06 §9.3 全字段）

### 2.1 计划 E-5 点名的三条（TD-001～TD-003）

#### TD-001 — `runtime.ts` 单文件承担 4 类职责 + 60 分支 `switch`

- Category: Runtime Debt｜Severity: **Critical**｜Affected Modules: `src/core/runtime.ts`
  **609 行**（`split` 口径；基线 628）；`grep -c "case '"` = **60**
- Root Cause: 历史实现按「先跑通」组织代码 —— 生命周期（`start/stop/destroy`）、
  preset 分派（`switch (presetId)`）、场景构建（7 个局部 builder）、性能采样
  （硬编码 tier 0）四类职责同居一文件，且构建逻辑与 preset 声明数据完全脱钩。
- Impact: ① 新增/修改一个 preset 需同步 **三处**（switch 分支、preset const、数组项），
  漏改**无编译错误**（RSK-IMP-019 Critical 的本体）；② 场景构建函数是 `runtime.ts` 私有，
  无单元级可测入口（GAP-047）；③ 语义层无法介入 —— 不存在可插拔的构建阶段。
- Workaround: C-3 `src/preset/preset-baseline.test.ts`（216 行）锁死 60 个 preset 的
  事实基线（数量、id、必需字段）；C-1 快照锁死导出面；`.eslintrc.json` 依赖方向守卫（C-5）。
- Remediation Plan: **M1-15** 把 60 分支 `switch` 替换为 Preset 驱动的构建调度，
  场景构建函数迁出到可测模块；**M1-16** 补 `implements` + `getAll()`；
  **M2-01** 删除 `switch` 使 preset 成为唯一输入。
- Target Milestone: **M1-15 → M2-01**
- Acceptance Criteria: ① `grep -c "case '" src/core/runtime.ts` = 0；
  ② 存在可单测的 builder 入口（每个 ≥ 1 断言）；③ C-3 的 60/60 基线在迁移后仍全绿；
  ④ `runtime.ts` 职责仅剩生命周期。
- 关联：GAP-001、GAP-007、GAP-047｜RSK-IMP-003、RSK-IMP-019
- **M0 禁止改动依据**：任何拆分都会改变模块结构与公共导出，违反「零运行时行为变更」；
  且 F-1 的「Scene 结构变更」条目使 M0 无法引入新的中间抽象层。

#### TD-002 — 每帧重采样 + 重复坐标缩放 + 每帧 layer sort

- Category: Performance Debt｜Severity: **High**｜Affected Modules: `src/renderer/canvas2d.ts`
  **368 行**；热点行 `:88`、`:150`、`:180`、`:191`、`:203`、`:215`、`:226`、`:257`、`:344`
- Root Cause: 渲染器按「每条命令自包含」实现，帧内无任何记忆：
  - `:88` `[...scene.layers].sort((a,b) => a.zIndex - b.zIndex)` —— **每帧**新建数组并重排，
    而 `zIndex` 在场景重建之间并不变化；
  - `:180` / `:226` `curve.sample(300)` —— 采样数**硬编码 300**，与曲线长度、画布尺寸、
    性能档位均无关，且静态曲线每帧重采样；
  - `:191` `createStrokeStyle(…, points, …)` → `:344` `points.map(...)`；
    `:203` 与 `:215` 两次 `buildSmoothPath(points)` → `:150` 各自再执行一次 `points.map(...)`。
- Impact: 实测调用链给出**每条 glow 曲线每帧**的确定成本：
  `1 × sample(300)` + **`3 × map(300)`**（`:150` 两次 + `:344` 一次）
  = 约 **900 个临时 `Point` 对象 / 曲线 / 帧**；其中 `:203` 与 `:215` 的两次缩放
  结果**逐字节相同**（输入同一 `points`、同一 `this.width/height`），属纯重复计算。
  `filled-curve` 路径同理（`:226` + `:241`/`:248` 两次 `drawWideBand` → `:257` 各一次 `map`）。
  这是 M0 观测到的最大 CPU 侧分配源，也是 D-3 内存指标的噪声主因。
- Workaround: D 阶段已在 node 侧建立可复现的最小基线（`perf-baseline.json`、
  `metrics-dictionary.md`），使未来改动有对比对象；同时 TD-002 本身被登记为
  **禁止在 M0 触碰**的对象（RSK-IMP-023 的三名之一）。
- Remediation Plan: **M3**（随 Render Graph / Renderer Contract 一起做）——
  ① 把 `sample()` 结果按曲线版本缓存（依赖 **M1-09 Stage Result Cache Key**）；
  ② `points.map` 缩放 hoist 到帧级一次执行；③ `sort` 结果随场景版本失效而非每帧重算；
  ④ 采样数改为按弧长/像素密度自适应（F-1「`sample(300)` 自适应分段」条目所指）。
- Target Milestone: **M3**
- Acceptance Criteria: ① 同场景连续 10 帧内每条曲线的 `sample()` 调用数 ≤ 1（静态曲线为 0）；
  ② 每帧 `map` 缩放次数 ≤ 1；③ 上述优化须由**浏览器**帧耗时证明收益，node 数值不得作为依据
  （RSK-IMP-022 的边界）。
- 关联：GAP-004、GAP-031、GAP-013｜RSK-IMP-022、RSK-IMP-023
- **M0 禁止改动依据**：F-1 明确禁止 `sample(300)` 自适应分段、layer sort 提升、
  `Path2D` 复用；且正确性前提是 M1-09 的 Cache Key —— 没有失效机制的缓存即正确性缺陷。
- **M2 进度（Step10）**：本条偿还所需的**失效预结构**已在 M2 建模层落地——
  `src/scene/scene-transform.ts` 世界矩阵按内容哈希缓存（同 revision 内未变节点零重算）、
  `src/scene/scene-changeset.ts` + `scene-invalidation.ts` 产出 `affectedNodeIds`、
  `src/render-graph/compile.ts` 把合成顺序**一次性物化**为有序 `RenderPass.commandIds`
  （替代 `canvas2d.ts:88` 的每帧 `sort`）。但 Canvas2D **尚未**消费 Execution Plan（后端接线
  留 M3-02），浏览器帧耗时收益须按 RSK-IMP-022 边界在 M3 实测，故偿还阶段维持 **M3** 不变。
- **M3-02 进度**：分量 ③（每帧 layer sort）随 Canvas2D 消费 Execution Plan **结构消除**——
  `render-bridge` 产出 `ordered` 场景，`canvas2d.ts:88` 改 `scene.ordered ? scene.layers : [...].sort(...)`，
  flow 路径每帧 `sort` 调用降为 0（`render-path.baseline` observe-only 记录，不设阈值）。
  分量 ①（`sample(300)` 缓存）、②（`points.map` 缩放 hoist）及 typed 缓冲 / 合批 / `OffscreenCanvas`
  **显式推迟 M5**：node 环境无法诚实度量帧收益（RSK-IMP-022），且 `check-forbidden.mjs` 无阶段感知
  禁入这些构造（用户已选「不改门禁、暂缓优化」）。偿还阶段维持 **M3** 不变（仅分量③已偿还）。
- **M5 复核结论（阶段 token 维持 M3 不动）**：分量 ①② 与 typed 缓冲 / 合批 / `OffscreenCanvas` 的
  **阻断条件未解除**——`check-forbidden.mjs:71` 无阶段感知（`batchDraw|drawInstanced|instancing|instanceCount`
  仍硬禁生产新增行）；node 无 GPU 计时/无浏览器帧路径 → 无法诚实度量帧收益（RSK-IMP-022）。
  M5 已交付其**前置输入**：M5-01 预算模型（`performance/budget.ts`）、M5-02 指标采集（`performance/{perf-clock,metrics,frame-stats,diagnostics}.ts`）、
  M5-07 固定场景（`benchmarks/m5-scenarios.ts`,10 场景 C0–C5,schema `gaq.perf-baseline/2`,8 collectable / 2 not-verifiable）。
  解禁需显式决策（门禁阶段化或改口径），不得静默绕过；真实 CPU/GPU 热点消除属 M5-03/04 延后项，登记于 `M5_DEFERRED_WP`。

#### TD-003 — 场景构建器与 preset 数据脱钩（52 个 builder 无随机源）

- Category: Domain Debt｜Severity: **High**｜Affected Modules:
  `src/scene/math-scene-builders.ts` **785 行**（基线 817）、52 个导出 builder
- Root Cause: 构建器的常量全部硬编码在函数体内（例：`buildRoseScene` 的
  `kValues = [3,4,5,6,7,8]`、`0.35 - i * 0.02`、`hsl(320 + i * 15, …)`），
  `runtime.ts:183` 生成的 `basePhase = seed.range(0, TAU)` 虽被传入但被忽略。
- Impact: `grep 'Math.random|createRng|rng|seed'` 在该文件 = **0 命中**；
  52 个导出 builder 中**仅 `buildLissajousScene` 读取** `basePhase` ⇒
  **51 个 preset 在任意 seed 下产出逐帧相同的几何/颜色/层级**（GAP-040）。
  连带后果：既有确定性断言对这 51 个 preset **恒真**，不具区分力（污染 TD-015 的评价能力）。
- Workaround: 如实登记为 Semantic Drift（GAP-040，P0），并在 `capability-matrix.md`
  把「seed 可变性」能力限定为仅 7 个局部 builder（`flow`/`aurora`/`wave`/`ribbon`/
  `mesh`/`atmosphere`/`default`）。
- Remediation Plan: **M2**（随 Semantic Pipeline 与 Preset 驱动构建重建）；
  拆出可测单元的前置动作在 **M1-15**。
- Target Milestone: **M2**（前置 M1-15）
- Acceptance Criteria: ① 同一 preset 在两个不同 seed 下产出**可断言不同**的场景；
  ② 差异由浏览器像素或结构化场景断言双重证明；③ 既有 C-3 基线仍全绿（不因重建而漏项）。
- 关联：GAP-040、GAP-047、GAP-007｜RSK-IMP-001、RSK-IMP-019
- **M0 禁止改动依据**：修复即改变 51 个 preset 的公共可观察输出，直接违反 ADR-IMP-024
  与「零运行时行为变更」核心取舍（见 `06-b5-lint-fix-report.md` §5）。
- **M2 关联（Step10）**：本条的 51 builder 无随机源问题**未**由 M2 切片处理（不改变 preset
  输出，符合 ADR-IMP-024 零行为变更）。仅记录：GAP-003 收口时 `scene/math-scene-builders.ts`
  的 `makeCurveLayer` 输出类型由公共 `SceneLayer` 迁至 renderer `RenderLayer`（删 `geometries`/
  `material` 死载荷），**运行时逻辑与逐 preset 行为逐字节不变**；随机源接线仍属本条 M2 待办。

### 2.2 其余条目（TD-004～TD-018）

#### TD-004 — 契约无 `implements` + 语义类型 4 份重复定义

- Category: API Debt｜Severity: High｜Affected Modules: `src/preset/types.ts:52,56`、
  `src/preset/registry.ts:13,37`、`src/core/types.ts`
- Root Cause: 接口后补而实现未回接（`grep implements src/preset/registry.ts` = **0**）；
  同一领域概念在 4 份语义模型 + 5 份 renderer 联合 + 2 份 `PresetConfig` 中各自定义。
- Impact: `tsc` 对契约漂移**永不报错**（GAP-011 的 `getAll()` 即由此漏出）；
  类型收敛一次改动牵动多文件 → M1-01 的规模主要来源。
- Workaround: C-1 导出面快照（705 行）+ `api-audit.md` §1 的 14 项差异表人工核对。
- Remediation Plan: **M1-01** 统一领域类型单一来源；**M1-16** 加 `implements` + `getAll()`。
- Target Milestone: M1-01（`implements` 前置 M1-16）
- Acceptance Criteria: `implements` 存在且 `getAll()` 返回 60 项；重复类型降至 1 份；C-1 快照同步。
- 关联：GAP-011、GAP-012、GAP-025｜RSK-IMP-018、RSK-IMP-016
- M0 禁止改动依据：F-1「语义类型收敛」条目 —— 收敛会改变公共类型形状。

#### TD-005 — 12 个零引用 barrel 文件且内容已漂移

- Category: Maintenance Debt｜Severity: Medium｜Affected Modules: 12 个 `index.ts`（E-3 实测）
- Root Cause: barrel 作为「目录门面」被创建后无人维护，`vitest.config.ts:12` 又把
  `src/**/index.ts` 排除在覆盖率之外（GAP-046），漂移不可见。
- Impact: 计划原称 8 个，E-3 实测为 **12 个**（GAP-026 已作范围校正）——
  说明「凭印象统计」不可靠；每个 barrel 都是潜在的导出面噪声。
- Workaround: E-3 已逐个列出路径与再导出内容。
- Remediation Plan: **M1-02** 删除或改为显式再导出，并同步收窄公共 API。
- Target Milestone: M1-02
- Acceptance Criteria: 零引用 barrel 数 = 0，或每个保留者都有测试引用；`vitest` 排除项同步收紧。
- 关联：GAP-026、GAP-046｜RSK-IMP-016

#### TD-006 — 8 个整目录 4,985 行（30.4%）从未接入运行时

- Category: Architecture Debt｜Severity: High｜Affected Modules: `field` 1,465 +
  `composition` 1,185 + `worker` 619 + `motion` 580 + `performance` 516 + `css` 228 +
  `plugin` 216 + `marketplace` 176 = **4,985 行**（E-1 生产行数口径）
- Root Cause: 按目标架构先行铺目录，但 `runtime.ts` 从未接线（GAP-013/014/050）。
- Impact: 占生产代码 16,408 行的 **30.4%**（口径锚 `5b35032`；B-6 格式化后重算 5,019 / 17,238 = 29.1%，结论不变 → GAP-056）；对应公共导出符号 **177 / 376 = 47.1%**
  （含部分接入目录约 55%～60%）→ 计划 R-03 的「约 60%」得到证实。
  这些代码在 CI 中**除少数 bench 外无执行证据**，属最大面积的未验证代码。
- Workaround: E-1 目录清单 + E-3 符号表使范围可精确圈定；`capability-matrix.md`
  逐项标注为 `Implemented`（而非 `Integrated`）。
- Remediation Plan: 分批接线 —— `performance` → **M5-06**；`worker` → **M4**（M4-01～04/08/10 已在 `src/worker/` 建 node 内核层:任务模型/版本化协议/池化调度/取消超时重试恢复/隔离/conformance;`runtime.ts` 接线待 M4-05 + 浏览器 E4，故本目录仍属 `Implemented`（未 `Integrated`））；
  `field`/`composition`/`motion` → **M1/M2**（语义管道）；`plugin`/`marketplace`/`css` →
  **M1-02 / M6-07** 决定删除或实现。
- Target Milestone: M2～M5（分目录）
- Acceptance Criteria: 每目录要么有运行时调用点 + 集成测试，要么从仓库移除；
  不允许第三态「存在但无人调用」。
- 关联：GAP-013、GAP-014、GAP-050｜RSK-IMP-001、RSK-IMP-007
- M0 禁止改动依据：F-1「Worker 卸载 `buildScene`」「`performance/adaptive` + `tier` 接入」条目。
- **M5 进度（阶段 token M2～M5 不动）**：`performance` → M5-01/02/05/06 **决策内核已建**（8 新文件：`budget.ts` / `perf-clock.ts` / `metrics.ts` / `frame-stats.ts` / `diagnostics.ts` / `quality-policy.ts` / `degradation.ts` / `memory.ts` + `cache.ts` + `conformance/types.ts`；10 测试文件含 3 characterization 锚 + 端到端 conformance + stress）；`runtime.ts:207` 接线延后至有真实质量消费者 + 浏览器 E4 → 本目录仍属 `Implemented`（**非 `Integrated`**）。既有 6 文件 `performance/{index,tier,detect,monitor,adaptive,quality}.ts` **逐字未动**，167 快照不变；新符号不出口 `src/index.ts`。双路径待收敛：既有 `AdaptivePerformance`（公共出口,粗状态机 FPS 阈值→tier 加减）与新 `AdaptiveGovernor`（内部决策表,GAQ-06-06 §4.1 五档 priority + user-lock + Hysteresis + 单步 ±1）在 M5-06 接线时收敛为单一入口；本批不替换以保持 167 与 characterization 锚。
- **M6 进度（阶段 token M2～M5 不动，本条不新增 TD 行）**：`plugin` / `marketplace` 两个目录自 M6 起**首次出现生产引用点** ——
  `src/plugin/` 4 文件 / 216 行 → **7 文件 / 1,152 行**（新增 `manifest.ts`/`lifecycle.ts`/`errors.ts`，`registry.ts` 就地改造为
  前置 validate + 快照回滚 + 可撤销 context + 注入 `PerfClock`），被 `src/extension/registry.ts` 与 `src/index.ts` 引用；
  `src/marketplace/` 1 文件 / 176 行 → **3 文件 / 1,623 行**（新增 `repository.ts`/`package.ts`，loader 的无界 Map 换
  `createBoundedCache` + TTL 注入时钟 + `beginCreate/endCreate` 并发去重），经 `src/index.ts:662+` 出口。
  `src/extension/`（9 文件 / 3,541 行）与 `src/adapter/` 新增的 `contract/controller/ownership/events/bridge/scheduling/size-observer/ssr/contract-suite`
  **以 `adapter/controller.ts` 为唯一共享底座**（React/Vue/WCE 三宿主 + `./auto` 入口跑同一个 `AdapterContractSuite`），
  落实 GAQ-12-01 §12.4「Adapter 不得复制 Core Runtime」——这也是本条 Impact 里「存在但无人调用」第三态的**首个反向证据**。
  但 **`src/core/runtime.ts` 全程未改**（冻结清单第 1 项），`field`/`composition`/`worker`/`motion`/`performance`/`css`
  六个目录无任何新增引用点，`plugin`/`marketplace` 也仍未被 Core 运行时调用 ⇒ **TD-006 状态与影响面判断不变**，
  「未接入渲染主链路」对这 8 个目录依然成立（`capability-matrix.md` §4 的 `Implemented` 而非 `Integrated` 标注同步保持）。

#### TD-007 — 测试仅 node 环境，无浏览器 / 契约 / 集成层

- Category: Test Debt｜Severity: High｜Affected Modules: `vitest.config.ts`
  （`environment: 'node'`）、9 个测试文件 / 127 tests
- Root Cause: 从未建立浏览器测试基础设施；历史 `.playwright-cli/` 日志属已失效证据。
- Impact: 任何依赖真实光栅化、DOM、GPU 的能力**无法证伪**（`capability-matrix.md` §1 的
  E4 边界声明即由此而来）；GAP-015 的「视觉回归」能力为 `Missing`。
- Workaround: D-1 用 stub-ctx harness 取得 CPU 侧可复现代理指标，并强制标注 `Unavailable`。
- Remediation Plan: **M7** 建立分层（node / 契约 / 浏览器 / 视觉）；M3 先行接入浏览器最小集。
- Target Milestone: M3 起步 → M7 收口
- Acceptance Criteria: 存在 ≥ 1 个真实浏览器渲染断言；`Unavailable` 标注项全部被替换或书面豁免。
- 关联：GAP-015、GAP-020｜RSK-IMP-013、RSK-IMP-022

#### TD-008 — 墙钟断言位于默认 `npm test`

- Category: Test Debt｜Severity: Medium｜Affected Modules: `src/benchmarks/perf.bench.test.ts`
  （30+ 条绝对耗时断言）
- Root Cause: 性能验收最初以单测形式落地，未与 CI 门禁分离。
- Impact: 在负载机器或 CI 共享 runner 上**必然抖动**，会把环境噪声误判为回归。
- Workaround: 保留文件但在报告中声明其非门禁；不删除断言以免丢失既有阈值信息。
- Remediation Plan: **M0-13（G-1）** CI 中把 perf 设为 `continue-on-error` + observe-only；
  **M7-08** 迁移为独立性能门禁（相对阈值 + 环境记录）。
- Target Milestone: M0-13 / M7-08
- Acceptance Criteria: `npm test` 不含绝对墙钟断言；perf 结果进入趋势库而非 pass/fail；
  且 `vitest.config.ts` 显式设定 `testTimeout` / `hookTimeout`（不再依赖 5000ms 默认值）。
- 关联：GAP-028｜RSK-IMP-013
- M0 禁止改动依据：计划硬约束「禁止修改 perf 阈值」；且不得为此新增 devDependency。
- **2026-12-11 新增实例（同口径缺陷）**：`src/worker/pool.test.ts` → `M4-03 concurrency bound +
backpressure > never exceeds maxConcurrency in-flight over 1000 tasks (AC-003)` 在默认
  `testTimeout = 5000ms` 下抖动。同一台机器上交替重跑 3 轮「HEAD 工作树 vs 本批工作树」实测：
  HEAD = 4028 / 4065 / **5265（TIMEOUT）**ms，本批 = 4038 / **5246（TIMEOUT）** / **5252（TIMEOUT）**ms，
  通过态耗时两侧一致（≈4.03 s）⇒ **该抖动与本批改动无关**（本批未触碰 `src/worker/`，
  且该测试的 import 闭包只含 `./envelope ./scheduler ./pool ./task ./transport`）。
  真实缺陷是该用例只有约 1 s 余量：1000 任务 × 至多 4000 轮 `flush()` 的吞吐受宿主 CPU 抢占影响，
  满载 `npm test`（80 文件并行）时更易越界。归入本条同一偿还阶段（M7-08 独立性能门禁），
  本批不擅改阈值（F-1 硬约束「禁止修改 perf 阈值」同样适用于此）。
- **2026-12-11 再补两处（把根因从「个别用例」上移到「配置缺失」）**：
  - **根因**：`vitest.config.ts` 全文**没有任何** `testTimeout` / `hookTimeout` 键（实测 `grep` 无匹配，
    文件仅 16 行），因此**所有**用例都吃 vitest 1.6.1 的 **5000ms 默认值**。凡是成本由
    「冷 `await import('../index')` 整个公共入口（598 导出）」或批量任务吞吐主导的用例，天然贴着这条线。
  - **第三实例**：`src/adapter/ssr.test.ts:114`（用例 importing the public entry point does not throw
    and touches nothing）单文件独跑 **4948ms**（离超时线仅 **52ms**）；默认 `npm test` 连跑两次挂 1 次，
    属间歇性。同一次失败曾让本批报告误写成「唯一失败是 pool」——见下条判据。
  - **区分「行为破坏」与「墙钟抖动」的最低成本实验（可复用）**：
    `npx vitest run --reporter=basic --testTimeout=30000` 全量实测 **80 文件 / 0 失败**；
    而默认超时下同一份代码 1～2 例失败。断言本身在放宽后全部通过 ⇒ 判定为抖动而非回归。
    只做「重跑到绿」是不够的，必须给出**放宽超时**这一侧的证据，否则无法排除真实破坏。

#### TD-009 — 规范无索引 + 断链 + 命名混乱 + 重复文件

- Category: Documentation Debt｜Severity: Medium｜Affected Modules: `docs/` 110 个 md
- Root Cause: 规范以 `writing-block (N).md` 形式导出，编号与文件名无映射；历史删除留下断链。
- Impact: 实测（`evidence/F-2/derived/spec-index.json`）：109 个带 GAQ id、
  **109 个 `Proposed`**、0 个未标注状态（2026-12-11 采集器口径补齐，原 90/20 为判定快照）、`GAQ-10-05` 重复 1 组（`(76)`/`(77)` 字节相同）、
  标题不一致 0 处（本批修 `titleMismatch` 数组 12→0，见 KNOWN-ISSUES KI-02）；`docs/writing-block.md:615-627`（GAQ-00-01 §11）
  指向 **11 份已删除**规范的断链。
- Workaround: E-5 起所有引用同时给出 GAQ 编号**与**实际文件路径。
- Remediation Plan: **M0-09（F-2）** 建 `docs/specs/INDEX.md` + `KNOWN-ISSUES.md`，
  **不重命名任何文件**（重命名 = 巨大 git churn 且破坏 ADR 引用）；修 §11 断链；M8-06 统一。
- Target Milestone: M0-09（F-2）→ M8-06
- Acceptance Criteria: 109 条映射全部可解析；断链数 = 0；重复文件已标记（只标不删）。
- 关联：GAP-021、GAP-035、GAP-037｜RSK-IMP-012

#### TD-010 — 无 CI/CD、无发布流水线

- Category: Maintenance Debt｜Severity: High｜Affected Modules: `.github/`（不存在）
- Root Cause: 项目全程本地开发；`origin/main` 自 `5b35032` 起未更新（本地已 ahead 14+）。
- Impact: 基线不可自动复现（M0 的四项基线全靠手工命令 + 归档日志）；GAP-022 记为
  `deferred`（`blocked-on：远端推送凭证`）。
- Workaround: 所有基线证据以文件形式归档于 `docs/baseline/2026-12-09/`，可离线复核。
- Remediation Plan: **M0-13（G-1）** 最小 CI（含 `verify exports vs artifacts`）；
  推送凭证需用户提供（HTTPS 密码认证已被 GitHub 禁用 → 用 SSH 或 PAT）。
- Target Milestone: M0-13（G-1）→ M8 收口
- Acceptance Criteria: CI 在 PR 上跑通 typecheck/lint/test/build/exports 校验；
  `format:check` 仅在 **B-6 之后**加入（硬约束）。
- 关联：GAP-022｜RSK-IMP-015

#### TD-011 — `Scene`/`ArtCurve` 含闭包，不可结构化克隆

- Category: Concurrency Debt｜Severity: High｜Affected Modules: `src/core/types.ts`、`src/geometry`
- Root Cause: 曲线以函数形式表达生成规则（惰性求值），而非纯数据。
- Impact: `structuredClone` / `postMessage` 不可用 ⇒ **Worker 化在物理上不可行**，
  M4 的全部并发收益被阻断（GAP-030 是 GAP-014 的前置）。
- Workaround: M0 不做任何 Worker 尝试；`worker/` 的 619 行仅协议层可测。
- Remediation Plan: **M2-09** 把曲线数据化（参数 + 采样缓存），保留求值在渲染侧。
- Target Milestone: M2-09
- Acceptance Criteria: `structuredClone(scene)` 成功；序列化往返后几何等价断言通过。
- 关联：GAP-030、GAP-014｜RSK-IMP-007
- M0 禁止改动依据：F-1「Worker 卸载 `buildScene`」条目。
- **M2 关联（Step10）**：M2-01 引入的类型化 `SceneModel`（`src/scene/scene-model.ts`）是**纯数据、
  无闭包**——只存 `controlPoints` + 几何 id，`stableStringify`/`hashOf` 不抛（`scene-model.test.ts`
  证明），为 M2-09 序列化扫清了「命令/闭包混入模型」这一根因障碍。但本条 AC（`structuredClone(scene)`
  对**公共 `Scene`/`ArtCurve` legacy 路径**成立 + 序列化往返几何等价）**尚未**满足——序列化本身仍属
  M2-09，偿还阶段维持 **M2-09** 不变。

#### TD-012 — 默认 `seed = Date.now()`

- Category: Domain Debt｜Severity: High｜Affected Modules: `src/core/config.ts`
- Root Cause: 追求「每次刷新都不同」的演示效果。
- Impact: 默认路径不可复现 → 缺陷不可报告、快照测试不可用；
  与对外「支持确定性」的表述冲突（GAP-033）。
- Workaround: 测试与 harness 全部显式传 seed（`src/determinism.test.ts`、D 阶段 fixtures）。
- Remediation Plan: **M1-01** 改为固定默认 + 显式 `random` 开关（属破坏性变更，须 ADR）。
- Target Milestone: M1-01
- Acceptance Criteria: 无参 `createGenerativeArt()` 两次调用产出结构等价场景。
- 关联：GAP-033｜RSK-IMP-011
- M0 禁止改动依据：F-1「`seed` 默认值变更」条目。

#### TD-013 — 发布类型声明不可被消费者独立编译

- Category: Maintenance Debt｜Severity: High｜Affected Modules: `dist/*.d.ts`（14 产物）
- Root Cause: `@webgpu/types` 仅列为 devDependency，但其全局类型被写进发布的 d.ts；
  同时 tsup 的 dts 拆分产生哈希命名的 chunk。
- Impact: 消费者 `tsc` 报缺类型（GAP-043，P0）；产物名不稳定 —— E-4 期间**实时复现**：
  仅改注释后重新构建，`auto-UnPBPQgH.d.ts` → `auto-T10vRhP0.d.ts`（GAP-042）。
- Workaround: `05-build-report.md` 记录产物清单与 `files` 字段差异表，供发布前人工核对。
- Remediation Plan: **M8-02/M8-03** Tarball 审查 + Consumer 冒烟测试；把 `@webgpu/types`
  提升为 `peerDependency` 或在 d.ts 中内联声明。
- Target Milestone: M8-02 / M8-03
- Acceptance Criteria: 在干净目录安装发布包，消费者 `tsc --noEmit` 通过；产物名在两次构建间稳定。
- 关联：GAP-042、GAP-043｜RSK-IMP-015

#### TD-014 — 导出面稳定性标注覆盖率仅 1.1%

- Category: API Debt｜Severity: Medium｜Affected Modules: 376 个公共导出符号
- Root Cause: 无标注约定，历史代码从未补标。
- Impact: E-3 实测标记 `{@deprecated: 0, @experimental: 4, @internal: 0}` →
  4 / 376 = **1.1%**。消费者无法区分稳定 API 与内部实现，M1 的任何收窄都缺少通知机制（GAP-053）。
- Workaround: B-7 已对 `core/types.ts` 的 3 个能力声明补 JSDoc（含 GAP 编号）；
  E-3 差异表把 14 项声明/实现不符单列。
- Remediation Plan: **M1-01/M1-02** 建立标注规范并全量补标（以 C-1 快照为清单）。
- Target Milestone: M1-01 / M1-02
- Acceptance Criteria: 三类标记数之和 ÷ 376 有明确目标值；`unstable / to-be-replaced-in-M2`
  类型（如 `drawCommands`）全部可检索。
- 关联：GAP-053｜RSK-IMP-016

#### TD-015 — 视觉质量评价体系完全缺失

- Category: Test Debt｜Severity: Medium｜Affected Modules: 无对应模块（`Missing`）
- Root Cause: GAQ-11 系列所要求的评价体系从未实现；原 `visual-regression.test.ts` 名不副实
  （B-4 已更名为确定性断言，GAP-016 闭合）。
- Impact: 「生成质量好不好」当前**无任何可重复度量**；M5/M7 的优化决策缺少裁判。
  且因 TD-003，51 个 preset 的确定性断言恒真 —— 即使有度量也不具区分力。
- Workaround: 如实记为 `Missing`（GAP-020，P2），不引入主观结论。
- Remediation Plan: **M5** 起步（指标定义 + 采样集）→ **M7** 收口（自动化 + 基准集）。
- Target Milestone: M5 → M7
- Acceptance Criteria: 存在客观指标定义 + 可重复运行脚本 + 至少 2 位评审的标注一致性数据。
- 关联：GAP-020、GAP-016、GAP-040｜RSK-IMP-011
- **M5 进度（阶段 token M5 / M7 不动）**：M5-08/09 已交付 **5 维 objective/E1 内核 + 三重分离评分**——`src/evaluation/{types,dimensions,scoring}.ts` 依 GAP-020 `resolutionStrategy: new` 授权新建;`dimensions.ts` 覆盖 VQ-01 Geometric Form / VQ-02 Pattern Structure / VQ-03 Spatial Composition / VQ-04 Visual Hierarchy / VQ-05 Color Expression,全 `evidenceClass:'E1'`（不吹 E2/E3）;VQ-06/07/08/09/10 显式 `not-verified` + `blocker` 指向 M7-05（多帧快照）/M7-10（专家评审+参考数据集）。`scoring.ts` 落实 GAQ-11-09 §6.5 Score/Confidence/Coverage 三重分离（confidence 绝不乘入 score）、§6.6 coverage、§11.4 严重缺陷门禁不被综合分替代（critical → `gate:'fail'` 但 score 保留不归零）;`calibration:'uncalibrated'` 写死进类型（编译期阻止当已校准结论消费）。基准集与专家评审仍待 M7-10;`tools/perf-panel` DOM 接入待 M7-09/M7-11。

#### TD-016 — `css/` 无规范条目、`marketplace/` 无实现支撑

- Category: Documentation Debt｜Severity: Medium｜Affected Modules: `css/` 3 文件（行数以 E-1 派生为准，现 230）、
  `marketplace/` 176 行
- Root Cause: 代码先于规范产生；`marketplace/` 仅由 `src/index.ts:247` re-export。
- Impact: `css/` 在 109 份规范中**找不到对应条目**（GAP-051）；
  `marketplace/` **零生产调用点**却已通过公共导出对外承诺（GAP-050）。
  二者共同构成「规范盘点矩阵」的空白行。
- Workaround: E-1/E-2 已标注归属未知；GAP-051 要求在 ADR-IMP-009 中一并归类。
- Remediation Plan: **M1** 随 ADR-IMP-009 决定归属（保留则补规范条目，删除则收窄导出）；
  **M6-07** 处理 marketplace 的真实能力边界。
- Target Milestone: M1（随 ADR-IMP-009）/ M6-07
- Acceptance Criteria: 每个 `src/` 目录都能映射到 ≥ 1 个 GAQ 编号，或被移除。
- 关联：GAP-050、GAP-051｜RSK-IMP-012
- **M6 进度（状态词与目标阶段不动，不新增 TD 行）**：本条点名的 **M6-07 已执行**,`marketplace/` 一侧的事实已改变 ——
  由「176 行 mock API + 零实现支撑」变为 **3 文件 / 1,623 行**（`repository.ts` 提供 `InMemory`/`Remote`（fetch-like 注入）
  两实现、`package.ts` 提供 encode/decode + manifest 白名单校验、`index.ts` 的无界 Map 换有界缓存），GAP-050
  `identified → in-progress`；但**真实分发服务端仍缺**（`not-verified` + blockedReason），且 marketplace 仍未被
  Core 运行时调用 ⇒ 「零生产调用点」改为「仅经 `src/index.ts` 出口被消费者调用」,**本条不关闭**。
  `css/` 一侧 M6 **完全未触碰**（无新增引用点、无规范条目），GAP-051 保持 `identified`；「随 ADR-IMP-009 决定归属」
  仍待 M1/M8 收口。

#### TD-017 — 依赖方向违规 4 条 + `core ↔ geometry` 运行时环

- Category: Architecture Debt｜Severity: High｜Affected Modules: `scene → core/types`、
  `css → core/types`、`renderer/canvas2d → material/resolver`、`geometry ↔ core`
- Root Cause: 缺少依赖方向检查（C-5 之前无任何静态守卫）+ `core` 同时承担「主干」与「工具层」双角色。
- Impact: E-2 的关键区分 —— 按 **VALUE vs TYPE** 二分后，`core ↔ scene`、`core ↔ css`
  仅为**类型层环路**（全 `import type`，运行时零成本）；而 `geometry → core/{math,seed}`
  是 4 处**值导入** ⇒ `core ↔ geometry` 是**唯一真实运行时双向依赖**（GAP-049）。
  若不先解决 `core` 双角色，任何目录重命名都会制造假问题。
- Workaround: C-5 已在 `.eslintrc.json` 落地方向守卫（lint 0 error / 14 warning）。
- Remediation Plan: **M1** 依 ADR-IMP-009 拆分 `core`（工具层下沉 / 类型层独立），再消解值依赖。
- Target Milestone: M1（前置 ADR-IMP-009）
- Acceptance Criteria: 运行时级环 = 0；类型级环有明确豁免清单与理由。
- 关联：GAP-036、GAP-049、GAP-052｜RSK-IMP-003
- M0 禁止改动依据：M0 不扩大守卫 pattern（扩到 `**/core/*` 会把合规的
  `adapter → core/runtime` 误判为违规）。

#### TD-018 — 依赖漏洞审计在当前 registry 下不可执行

- Category: Security Debt｜Severity: Medium｜Affected Modules: `package-lock.json`、
  npm registry 配置（`registry.npmmirror.com`）
- Root Cause: 镜像源未实现 `/-/npm/v1/security/advisories/bulk` 端点。
- Impact: E-5 实测：`npm audit --json` 返回
  `404 Not Found … [NOT_IMPLEMENTED]` ⇒ **无法获得漏洞清单**，
  「无已知漏洞」不可被声称（既非通过也非干净，而是**不可判定**）。
  缓解性事实：`package.json` 的 `dependencies` 为 **`{}`**（零运行时依赖），
  供应链面仅限 9 个 devDependency。
- Workaround: 以 `package-lock.json` 完整性（A-2 修复后 `npm ci` 可复现）作为替代控制点。
- Remediation Plan: **M0-13（G-1）** CI 侧在官方 registry 执行 audit（非阻塞）；
  **M8-04** 纳入发布检查表。
- Target Milestone: M0-13 / M8-04
- Acceptance Criteria: 存在一次成功的 audit 记录（含 registry 与时间戳），或书面豁免理由。
- 关联：GAP-022｜RSK-IMP-014

#### TD-019 — Legacy builder 迁移残留（flow 已走 pipeline，59 preset 仍 switch）

- Category: Architecture Debt｜Severity: Medium｜Affected Modules: `src/core/runtime.ts`
  （`buildScene` switch）、`src/scene/semantic-scene.ts`（`PIPELINE_PRESET_IDS`）
- Root Cause: M1 垂直切片仅把 `flow` 一个 preset 接入 Semantic Pipeline（`PIPELINE_PRESET_IDS = new Set(['flow'])`），
  其余 59 个 preset 仍走 legacy 手写 switch 分支，两套构建路径并存。
- Impact: 双路径带来心智与维护成本；语义生效证据目前仅对 `flow` 成立（GAP-001 部分解除）；
  非白名单 preset 的 `update/setPreset` 行为不变。
- Workaround: 白名单外 preset 逐字节保持现状；`buildSceneViaPipeline` 返回 `null` 即回退 legacy，
  回退成本 = 从集合中删 `'flow'` 或删一处调用。
- Remediation Plan: **M1-15** 逐个把 legacy builder 迁移进 Pipeline 并从 switch 删除分支，
  每迁一个补 `preset-baseline` 等价护栏。
- Target Milestone: M1-15
- Acceptance Criteria: `PIPELINE_PRESET_IDS` 覆盖全部 60 preset，`buildScene` switch 分支清空，
  `preset-baseline.test.ts` 与 `semantic-e2e.test.ts` 全绿。
- 关联：GAP-008、GAP-001｜RSK-IMP-003

#### TD-020 — Pattern/Layout/Color 契约名 ↔ field/composition/material 目录名映射

- Category: Domain Debt｜Severity: Low｜Affected Modules: `src/field`（Pattern）、
  `src/composition`（Layout）、`src/color`+`src/material/color`（Color）
- Root Cause: 目录名冻结（ADR-IMP-009 §C1）使契约语义名（Pattern / Layout / Color）
  与既有目录名（field / composition / material）不一致，靠 `stage.ts`/`ADR-IMP-010/011/012` 桥接。
- Impact: 新人需查表才能对应「六层 ↔ 目录」；`ColorConfig` 权威定义在 `src/color` 但经
  `material/types` re-export，存在双入口认知负担。
- Workaround: 各层 `stage.ts` 顶部注释 + ADR-IMP-010/011/012 记录映射；`src/color/index.ts`
  仅 re-export，不复制实现。
- Remediation Plan: **M8-06** 命名/目录收口评审时决定是否重命名或维持映射（重命名受公共 API 快照约束）。
- Target Milestone: M8-06
- Acceptance Criteria: 文档化单一映射表并让消费者无歧义；或经批准完成目录改名且快照零破坏。
- 关联：GAP-008｜RSK-IMP-003

### 2.3 2026-12-11 `config.appearance` 接线批次新增（TD-021）

#### TD-021 — 仓库缺 `.gitattributes`，派生证据的 EOL 口径随开发者平台漂移

- Category: Maintenance Debt｜Severity: Medium｜Affected Modules: 仓库根 `.gitattributes`（**不存在**）、
  `.prettierrc:10`（`"endOfLine": "lf"`）、
  `evidence/F-2/derived/spec-index.json`（111 行的 `bytes` / `sha256` 字段）、
  `evidence/tools/scan-spec-index.mjs`、`docs/registers/*.md`（行数口径）
- Root Cause: `core.autocrlf=true` 且仓库从未提交 `.gitattributes`，blob 侧恒为 LF、Windows 工作树侧为
  CRLF。采集器若直接 `readFileSync` 工作树，就会把 CRLF 计入 `bytes` / `sha256` / `lines`。
  一手实测：未改动的 `scan-spec-index.mjs` 在 Windows 上重跑会把 **111 行全部**判为过期
  （`lines` / `id` / `title` / `status` 逐行相等，只有 `bytes` 与 `sha256` 变），
  而同一命令在 ubuntu runner 上是 0 行 —— 即 `derived evidence must be up to date` 门禁的结论
  取决于开发者机器而非代码。
- Impact: ① 本地跑门禁必然误红，逼开发者提交被污染的基线证据（把 CRLF 值写进 LF 仓库，随后在 CI 上
  反向误绿/误红）；② 任何新增的按字节哈希（快照、fixture 校验、发布产物比对）都会继承同一缺陷；
  ③ 与 GAP-056 同源——登记册/证据里的数值口径缺少平台无关定义。
  ④ **`.prettierrc:10` 设了 `endOfLine: "lf"`，所以格式化面也被同一根因污染**：一手实测（同一内容只换行尾，
  落两份临时副本分别 `prettier --check`）—— HEAD 版 `src/color/stage.ts` 的 LF 副本 **exit=0**、
  CRLF 副本 **exit=1**，即 `npm run format:check` 的**不合规文件数被行尾虚增**（本批 Windows 工作树
  读到 250/273，两侧都含此类假阳性）；且 `prettier --write` 会把工作树文件顺手 CRLF→LF
  （实测 `--write` 后残留 CRLF 数 = 0，输出与 LF blob **逐字节相同**）。后者因 `core.autocrlf=true`
  不进 `git diff`（实测 `CHANGELOG.md` numstat = `154 0`，零删除），但对**本地工具链读数**是真实扰动。
- Workaround: 本批已在 `scan-spec-index.mjs` 内把读取到的内容**按 LF 归一化后**再算
  `bytes` / `sha256` / `lines`（实测二次重跑 diff 恒定、幂等），使采集器跨平台一致；
  未修根因（不新增 `.gitattributes`，见下）。
- Remediation Plan: **M1** 随派生链重建一并决定：提交 `.gitattributes`（`* text=auto eol=lf`，
  并对二进制/产物标注 `-text`），同时把 `core.autocrlf` 策略写入贡献者文档。需先裁决「是否接受
  全仓重新规范化带来的单次巨型 diff」（RSK-IMP-017 同类），故不在本批顺手做。
- Target Milestone: M1
- Acceptance Criteria: 在 `core.autocrlf=true` 与 `false` 两种本地配置下分别重跑
  `node docs/baseline/2026-12-09/evidence/tools/scan-spec-index.mjs`，`git diff --exit-code docs/baseline`
  结果一致（均为空或仅含真实内容变更）；且该结论有跨平台 CI 记录佐证。
- 关联：GAP-056｜RSK-IMP-014
- **本批不修根因的依据**：新增 `.gitattributes` 会改变 git 对所有已跟踪文件的检出形态，属全仓级重规范化，
  超出单点修复范围（沿用 F-1 禁止清单精神：不制造淹没 review 的巨型 diff）。本批只把采集侧改为平台无关。

## 3. 分布与自检

由脚本产出，不手写：

```bash
node docs/baseline/2026-12-09/evidence/tools/tally-debt.mjs
```

校验项：① §1 行数 = `#### TD-` 小节数；② ID 连续；③ `Category` 落在 §9.1 的 11 类内、
`Severity` 落在 §9.2 的 4 级内；④ 每条含 §9.3 的 11 个字段键；⑤ 每条均有
`Target Milestone` 且指向真实阶段（M0～M8，M0 合法 —— 部分债务如缺 CI、规范索引即在 M0 内偿还）。

实测输出（E-5 定稿时）：

```
小节数=18 索引行数=18 关联GAP行=18
ID 范围=1..18 缺号=无 / 重复 ID=无
类型分布: Runtime 1｜Performance 1｜Domain 2｜API 2｜Maintenance 3｜Architecture 2
          ｜Test 3｜Documentation 2｜Concurrency 1｜Security 1
等级分布: Critical 1｜High 10｜Medium 7
偿还阶段（按首个 M 编号）: M0 4｜M1 7｜M2 3｜M3 1｜M5 1｜M7 1｜M8 1 = 18
词表/阶段违规数=0 / 字段缺失小节数=0
未使用类目=Rendering Debt → 文档已声明留空理由 ✓
✓ 自检通过
```

§9.1 的 11 类中 **10 类有实例**，仅 `Rendering Debt` 留空（理由见 §1 表下的说明）。

**2026-12-11 刷新后实测输出**（同一命令、当前工作区，含 TD-021；上面的 18 条块保留为 E-5 历史快照）：

```
小节数=21 索引行数=21 关联GAP行=21
ID 范围=1..21 缺号=无 / 重复 ID=无
类型分布: Runtime 1｜Performance 1｜Domain 3｜API 2｜Maintenance 4｜Architecture 3
          ｜Test 3｜Documentation 2｜Concurrency 1｜Security 1
等级分布: Critical 1｜High 10｜Medium 9｜Low 1
偿还阶段（按首个 M 编号）: M0 4｜M1 9｜M2 3｜M3 1｜M5 1｜M7 1｜M8 2 = 21
词表/阶段违规数=0 / 字段缺失小节数=0
未使用类目=Rendering Debt → 文档已声明留空理由 ✓
✓ 自检通过
```

## 4. 债务接受条件核验（GAQ-12-06 §9.4）

§9.4 允许债务带入后续版本的前提是 7 条全部满足。逐条核验：

| §9.4 条件                  | 结论           | 依据                                                                                                       |
| -------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------- |
| ① 不破坏核心语义正确性     | **有条件成立** | TD-003 使 51 个 preset 的「生成性」名不副实，但**输出稳定不报错**；已以 GAP-040 公开                       |
| ② 无不可接受的数据损坏风险 | 成立           | 无持久化写入面；`destroy()` 路径已有测试覆盖                                                               |
| ③ 无不可控的资源泄漏       | **不可判定**   | 无浏览器/GPU 运行环境（TD-007）；内存指标未用 `--expose-gc`（GAP-048）→ 故 M0 不声称「无泄漏」             |
| ④ 无严重安全问题           | **不可判定**   | TD-018：`npm audit` 在现有 registry 下 404，无法取得漏洞清单；缓解事实是零运行时依赖                       |
| ⑤ 有明确责任和修复计划     | 成立           | 21 条均有 `Target Milestone` + `owner` + 关联 GAP/RSK                                                      |
| ⑥ 有可行的临时缓解方案     | 成立           | 每条 `Workaround` 非空（护栏测试 / 显式声明 / 归档证据）                                                   |
| ⑦ 不阻断关键产品能力       | **不成立**     | TD-001/006/011 直接阻断 M1 语义管道、M2 Render Graph、M4 Worker —— 这正是 M0 必须先建基线与 Backlog 的理由 |

> **诚实结论**：§9.4 的七条**并非全部满足**（③④ 不可判定、⑦ 明确不成立）。
> 因此本登记册的 21 条债务**不构成「可接受带入 2.0 的债务」**，而是
> 「M1～M8 的强制偿还清单」——已按 E-6 逐条映射到 WP 与验收条件。

## 5. 与其他文档的关系

- **TD → GAP**：21 条全部有 GAP 锚点（§1 表第 7 列），无孤立债务条目。
- **TD → RSK**：§1 表第 8 列；`risks.md` §5 给出反向映射。
- **TD → F-1 禁止清单**：TD-002、TD-006、TD-011、TD-012、TD-017、TD-001、TD-004
  共 7 条显式写明「M0 禁止改动依据」，即 F-1 的条目来源。
- **TD → E-6 Backlog**：`Target Milestone` 列即 migration-backlog 的分组键，
  每条必须能在 `migration-backlog.md` 中找到对应 WP。
