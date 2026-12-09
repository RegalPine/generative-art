# GAQ-12-PLAN-01：Generative Geometric Art Engine 分阶段实现计划

| 属性 | 内容 |
|---|---|
| 文档编号 | GAQ-12-PLAN-01 |
| 文档名称 | 分阶段实现计划（Implementation Plan） |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed（待评审冻结） |
| 优先级 | P0 |
| 文档类型 | Implementation Plan / Delivery Governance |
| 依据规范 | GAQ-00-01、GAQ-01～GAQ-13（重点 GAQ-12-01/02/03/04/05/06、GAQ-13-02） |
| 适用范围 | M0～M8 全部实施阶段 |

---

## 0. 文档定位与使用方式

### 0.1 本文档是什么

本计划将 GAQ-00～GAQ-13 规范体系转换为**可执行、可分配、可验收的工程实施计划**：

1. 基于真实代码证据的现状基线（Current Architecture Baseline）。
2. 目标架构与现状之间的差异登记（Architecture Gap Register 初稿）。
3. M0～M8 九阶段的工作包分解、依赖、优先级与交付物。
4. 每阶段的准入条件、验收矩阵引用、质量门禁、风险与回退策略。
5. 首批可立即执行的工程任务（Iteration 0）。

### 0.2 本文档不是什么

- 不是规范本身：领域契约、接口定义、验收细则仍以 GAQ-01～GAQ-11 为准。
- 不是承诺工期：所有规模估算为相对规模（T-shirt），不作为交付承诺。
- 不是验收结论：本文档中任何"现状"描述均为**静态代码证据**（证据等级 E1/E2），未经运行验证的能力一律标记为 Unverified。

### 0.3 状态与证据约束（强制）

依据 GAQ-12-01 §3.3、GAQ-12-03 §1.2、GAQ-13-02 §4.3：

| 约束 | 说明 |
|---|---|
| Implemented ≠ Verified ≠ Accepted | 代码存在不代表已验证，验证通过不代表阶段验收 |
| 未执行不得记为 Passed | Skipped / Blocked / Flaky / Not Executed 不得转为 Passed |
| 声明必须与能力一致 | 声明支持的能力必须存在真实执行路径（GAQ-00-01 §3.5） |
| 证据必须绑定版本 | 结论需绑定 Commit、构建产物与执行环境 |
| 规范状态为 Proposed | 全部 GAQ 规范当前为 Proposed，不得视为已实现或已验证 |

### 0.4 证据等级约定

采用 GAQ-13-02 §4.3：E0 未验证 / E1 声明 / E2 静态核实 / E3 构建核实 / E4 运行核实 / E5 集成核实 / E6 验收核实。

> 本文档第 2 章所有结论的证据等级为 **E1～E2**（基于源码、配置与构建产物的静态核实）。运行与集成证据需在 M0 建立基线后补齐。

---

## 1. 规范体系概览与本计划的映射

| 规范系列 | 主题 | 规范数量 | 本计划对应阶段 |
|---|---|---|---|
| GAQ-00 | 总体质量治理与架构基线 | 1 | 全程约束，M0 落实差距清单 |
| GAQ-01 | 核心运行时（架构/Pipeline/生命周期/配置/事件/API/六层集成） | 7 | M1 |
| GAQ-02 | 六层语义（Geometry/Pattern/Layout/Motion/Color/Material） | 6 | M1 |
| GAQ-03 | Scene Model 与 Render Graph | 6 | M2 |
| GAQ-04 | Renderer 抽象、三后端、选择、能力、资源、调度、输出、诊断、一致性 | 11 | M3 |
| GAQ-05 | Worker 执行架构、协议、池、取消、集成、Offscreen、传输、安全 | 8 | M4 |
| GAQ-06 | 性能预算、监控、CPU/GPU 优化、内存缓存、自适应质量 | 6 | M5 |
| GAQ-07 | Preset / Plugin / Extension 体系 | 7 | M6 |
| GAQ-08 | Framework Adapter（React/Vue/WC/生命周期/状态/SSR/尺寸/性能/一致性） | 10 | M6 |
| GAQ-09 | 测试体系（单元/契约/集成/Scene/Renderer/Worker/视觉回归/性能/兼容/自动化） | 10 | M0 起步，M7 收口 |
| GAQ-10 | 产品工程（架构/Monorepo/构建/类型/API/依赖/文档/CI-CD/版本/发布） | 10 | M8 |
| GAQ-11 | 视觉质量评价（本体/几何/构图/色彩/材质/动态/协调/复杂度/评分/基准） | 10 | M5 起步，M7 收口 |
| GAQ-12 | 分阶段实施、工作包、验收门禁、风险回退、进度监控、完成度评估 | 6 | 本计划直接依据 |
| GAQ-13 | 架构决策、基线差异、冲突检测、API 兼容、Schema 迁移、兼容性矩阵、Preset/Plugin 迁移、依赖升级、弃用治理、基线冻结 | 10 | M0 起步，全程治理 |

规范文件索引见 **附录 A**。

---

## 2. 现状基线（Current Architecture Baseline）

> 采集时间：本次计划编制时；采集方式：源码、配置、构建产物静态核实（E1/E2）。
> 采集范围：`/Users/wangqingsong/Documents/generative-art`（`src/`、`package.json`、`tsup.config.ts`、`tsconfig.json`、`vitest.config.ts`、`dist/`、`README.md`、`CHANGELOG.md`、`docs/`、`examples/`）。

### 2.1 工程事实

| 项 | 事实（证据） |
|---|---|
| 源码规模 | `src/` 下 109 个 TypeScript 文件，合计 16,699 行 |
| 模块目录 | core / geometry / field / composition / motion / material / renderer(含 webgl、webgpu) / scene / preset / css / plugin / adapter(react、vue、web-component、auto) / performance / worker / tools / marketplace / benchmarks |
| 测试 | 5 个测试文件：`core/core.test.ts`、`geometry/geometry.test.ts`、`field/field.test.ts`、`benchmarks/perf.bench.test.ts`、`visual-regression.test.ts`（合计约 1,104 行） |
| 测试环境 | `vitest.config.ts` 使用 `environment: 'node'`，无浏览器环境；无 Playwright/Vitest Browser 配置 |
| 构建 | `tsup` 双入口（`src/index.ts`、`src/auto.ts`），ESM + CJS + dts；`dist/` 现有产物为 2026-11-25 生成 |
| 依赖安装 | `node_modules` **缺失**，当前无法直接执行 `typecheck / lint / test / build` |
| 包版本 | `package.json` version = `0.0.0`；`CHANGELOG.md` 顶部条目为 `[2.0.0]`（不一致） |
| 包元数据 | `repository.url` 为空、`author` 为空；`files` 仅含 `dist`、`README.md`、`LICENSE`（仓库内无 LICENSE 文件） |
| 导出入口 | `exports` 声明 `.`、`./auto`、`./styles.css`；**仓库内不存在任何 `.css` 源文件，`dist/styles.css` 也不存在** |
| auto 入口 | `src/auto.ts` 内容为 `export {}`（空实现），而 `src/adapter/auto/index.ts` 存在 89 行 `autoInit` 实现，入口未接入 |
| 文档 | `README.md` 引用 `docs/API_REFERENCE.md`，该文件**不存在**；`docs/` 下 111 个规范文件使用 `writing-block*.md` 命名，且 `writing-block (76).md` 与 `(77).md` 均为 GAQ-10-05（重复） |
| 示例 | `examples/demo.html` 单文件 |

### 2.2 运行时真实执行链路（关键结论）

`src/core/runtime.ts` 中 `createGenerativeArt()` 的实际执行链路为：

```text
createGenerativeArt(config)
  → normalizeConfig / normalizeSemanticConfig
  → resolveCanvas + updateViewport
  → new Canvas2DRenderer()          // 后端硬编码，忽略 config.renderer
  → buildScene(config, viewport, seed)
        → getPreset(presetId)        // 仅取 id 存在性，不消费 PresetSchema 字段
        → switch(presetId) { 约 70 个 case }   // 直接生成 SceneLayer + drawCommands
  → scheduler.start(frame)
        → frame(): 更新 scene.time → renderer.render(scene as RenderScene)
```

由此得出的核心结论：

| 编号 | 结论 | 证据 |
|---|---|---|
| F-01 | **不存在 Semantic Pipeline**，六层语义未进入执行链路；场景由硬编码 builder 直接产出 | `runtime.ts` L189–L278 |
| F-02 | 六层模块（field / composition / motion / material / plugin / css / performance / worker / marketplace）**仅被 `src/index.ts` 导出或被 benchmark 测试引用**，无运行时调用点 | 全仓 import 扫描 |
| F-03 | Renderer 后端硬编码为 Canvas2D，`GenerativeArtConfig.renderer`（'auto'/'webgl'/'webgpu'）**声明但未实现** | `runtime.ts` L152；`core/types.ts` L52 |
| F-04 | `setPreset()` 为**空实现**（仅做状态判断后返回） | `runtime.ts` L171–L173 |
| F-05 | `update()` 仅更新内存中的 `currentSemantic`，**不触发场景重建，语义参数对输出无影响** | `runtime.ts` L168–L170 |
| F-06 | 帧循环不包含 Motion 计算；`quality` 硬编码 `tier: 0`，性能档位系统未接入 | `runtime.ts` L133–L143 |
| F-07 | Scene 为扁平结构且**直接持有 `drawCommands`**（`unknown[]`），违反 GAQ-03"Scene 不得持有特定 Renderer 绘制命令" | `core/types.ts` L26–L41 |
| F-08 | Preset Schema（geometry/field/composition/motion/material/semantic）**未被运行时消费**，Preset 与执行链脱钩 | `preset/types.ts`；`runtime.ts` L197 |
| F-09 | 不存在 Scene Graph / Snapshot / Transaction / ChangeSet / 场景级 Transform 与 Bounds 系统 | `src/` 无对应模块 |
| F-10 | 不存在 Render Graph；`renderer/compositing.ts`、`renderer/postprocess.ts` 为独立未接入管线 | `runtime.ts` 无引用 |
| F-11 | `PresetRegistry` 接口声明 `getAll()`，实现类 `PresetRegistryImpl` **未实现该方法**（仅有 `list()`） | `preset/types.ts` L51；`preset/registry.ts` |
| F-12 | `core/types.ts` 存在**两处 `PresetConfig` 定义**（本地简化版与 `preset/types.ts` 版本），领域模型重复 | `core/types.ts` L58–L63 |
| F-13 | `visual-regression.test.ts` 实为确定性单元测试，**不包含任何图像比较**，命名与实际能力不符 | 该文件内容 |
| F-14 | 内置 Preset 实际注册 **60 个**（8 个完整 Schema + 52 个精简 Schema），`README.md` 声明为 8 个 | `preset/built-in.ts` L890 起 |

### 2.3 现状能力矩阵（Implemented / Integrated / Verified 分离）

| 能力域 | 代码存在 | 接入运行时 | 已验证 | 当前状态 | 主要 Gap |
|---|---|---|---|---|---|
| Geometry | 是（12 文件，含 `math-curves.ts` 1,468 行） | 部分（仅曲线构造 + scene builders） | 单元测试 | Implemented / 部分 Integrated | 未契约化，未进入 Pipeline Stage |
| Pattern Layer | **否** | — | — | Missing | 目标六层之一完全缺失 |
| Field | 是（8 文件：noise/fractal/fields/advanced/operations） | 否 | 单元 + bench | Implemented（未 Integrated） | 目标六层中无对应层，归属待决议 |
| Layout Layer | 否（`composition/` 6 文件语义可映射） | 否 | bench | Partial | 需迁移为 Layout 契约 |
| Motion | 是（4 文件：motions/additional/types） | 否 | bench | Implemented（未 Integrated） | 未进入帧循环 |
| Color Layer | 部分（`material/color.ts` OKLab） | 否 | bench | Partial | 未独立成层 |
| Material | 是（6 文件：color/effects/stack/blend/resolver/types） | 部分（Canvas2D 使用 blend 映射） | bench | Implemented / 部分 Integrated | 与 Color 边界待定 |
| Semantic Pipeline | **否** | — | — | Missing | 无 Stage/DAG/增量/取消/缓存 |
| Runtime 生命周期 | 部分（`core/lifecycle.ts` 状态机） | 是 | 单元测试 | Partial | 状态迁移与所有权不完整 |
| Runtime 配置/事务 | 部分（`core/config.ts` 归一化） | 部分 | — | Partial | 无变更检测与事务更新 |
| Runtime 事件/错误/诊断 | **否** | — | — | Missing | 无事件系统与可观测性 |
| Scene Model | 部分（扁平 `Scene` + `drawCommands`） | 是 | — | Partial + Boundary Violation | 弱类型 `unknown[]`，边界违规 |
| Scene Graph / Snapshot / Transaction / ChangeSet / Transform | **否** | — | — | Missing | M2 全部为新建 |
| Render Graph | **否** | — | — | Missing | M2 全部为新建 |
| Renderer Contract | 部分（`renderer/types.ts`） | 部分 | — | Partial | 未与 Render Graph 对接 |
| Canvas2D | 是（367 行） | 是（硬编码） | — | Implemented | 未消费 Render Graph，未验证输出契约 |
| WebGL | 是（251 行 + 6 个子模块） | 否 | — | Implemented（未 Integrated） | 无运行证据（E1） |
| WebGPU | 是（269 行 + 5 个子模块） | 否 | — | Implemented（未 Integrated） | 无运行证据（E1） |
| Renderer Selector / Capability | 是（`selector.ts`、`capabilities.ts`） | 否 | — | Implemented（未 Integrated） | 选择与回退未生效 |
| OffscreenCanvas | 是（`renderer/offscreen.ts` 169 行） | 否 | — | Implemented（未 Integrated） | 无运行证据 |
| Worker | 是（protocol/manager/field/motion） | 否 | bench（仅协议层） | Implemented（未 Integrated） | 任务未真实调度 |
| 性能系统 | 是（tier/detect/monitor/adaptive/quality） | 否 | bench | Implemented（未 Integrated） | Runtime 硬编码 tier 0 |
| Preset 系统 | 是（registry/validation/version/performance/negotiation） | 部分（仅 id 查找） | 单元（validation） | Partial | Schema 未被消费；`getAll()` 缺失 |
| Plugin | 是（registry 145 行 + types + register） | 否 | — | Implemented（未 Integrated） | 无生命周期与权限模型 |
| CSS Variables | 是（parser 104 行 + responsive 121 行） | 否 | — | Implemented（未 Integrated） | 未接入配置解析 |
| Adapter React / Vue | 部分（为 canvas 适配函数，非 hooks/组件） | — | — | Partial | 不符合 GAQ-08-02/03 |
| Web Component | 是（208 行） | 部分 | — | Partial | 生命周期与属性同步待验证 |
| Auto Init | 部分（`adapter/auto` 有实现，`src/auto.ts` 为空） | 否 | — | Broken | 声明入口无实现 |
| Marketplace | 是（176 行，含 mock API） | 否 | — | Implemented（未 Integrated） | 属 P2/P3 能力 |
| Tools | 是（perf-panel 181 行、preset-validator 81 行） | 否 | — | Implemented | 诊断能力未接入 Runtime |
| 测试体系 | 5 文件 / node 环境 | — | 部分 | Partial | 无契约/集成/浏览器/视觉回归真实链路 |
| 视觉质量评价 | **否** | — | — | Missing | GAQ-11 全部未实现 |

### 2.4 架构差异登记（Architecture Gap Register 初稿）

依据 GAQ-13-02 §6/§8 的分类与模型，登记以下 P0/P1 差异（状态均为 `identified`，证据等级 E1/E2）：

| Gap ID | 标题 | 类别 | 严重性 | 优先级 | 关联规范 | 处理策略 | 目标阶段 |
|---|---|---|---|---|---|---|---|
| GAP-001 | 六层语义与 Runtime 未贯通，语义参数不生效 | Runtime Integration Gap | Critical | P0 | GAQ-01-07、GAQ-02 | Redesign + Migrate | M1 |
| GAP-002 | 不存在 Semantic Pipeline（Stage/DAG/增量/取消/缓存） | Missing Capability | Critical | P0 | GAQ-01-02 | Redesign | M1 |
| GAP-003 | Scene 直接持有 drawCommands，且类型为 `unknown[]` | Boundary Violation | Critical | P0 | GAQ-03-01、GAQ-03-06 | Refactor | M2 |
| GAP-004 | 不存在 Render Graph，渲染执行无统一抽象 | Missing Capability | Critical | P0 | GAQ-03-06 | Redesign | M2 |
| GAP-005 | Renderer 后端硬编码，`renderer` 配置声明未实现 | Contract Drift | High | P0 | GAQ-04-01、GAQ-04-05 | Remediate | M3 |
| GAP-006 | `setPreset()` 空实现（对外 API 声明可用） | Contract Drift | High | P0 | GAQ-01-06 | Remediate | M1 |
| GAP-007 | Preset Schema 未被运行时消费（Preset 与执行脱钩） | Semantic Drift | High | P0 | GAQ-07-02 | Redesign | M1/M6 |
| GAP-008 | 目标六层缺 Pattern / Layout / Color（现有 Field / Composition 归属未定） | Semantic Drift | High | P0 | GAQ-02-01～06、GAQ-01-07 | Redesign（需 ADR） | M0 决议 / M1 落地 |
| GAP-009 | `exports` 声明 `./styles.css` 但产物不存在 | Contract Drift | High | P0 | GAQ-10-03、GAQ-10-10 | Remediate | M0 |
| GAP-010 | `./auto` 入口为空实现（`src/auto.ts` = `export {}`） | Missing Capability | High | P0 | GAQ-08-01、GAQ-00-01 §3.5 | Remediate | M0 |
| GAP-011 | `PresetRegistry.getAll()` 声明未实现 | Contract Drift | Medium | P1 | GAQ-07-02、GAQ-10-04 | Remediate | M0 |
| GAP-012 | 领域模型重复定义（两处 `PresetConfig`） | Boundary Violation | Medium | P1 | GAQ-13-02 §3.2 | Refactor | M1 |
| GAP-013 | 性能系统未接入 Runtime（硬编码 tier 0） | Runtime Integration Gap | High | P1 | GAQ-06-06 | Integrate | M5 |
| GAP-014 | Worker / OffscreenCanvas 未接入执行链 | Runtime Integration Gap | High | P1 | GAQ-05-05、GAQ-05-06 | Integrate | M4 |
| GAP-015 | 测试体系仅 5 文件且运行于 node，无浏览器/契约/集成层 | Verification Gap | High | P0 | GAQ-09-01～10 | Remediate | M0 起步 / M7 收口 |
| GAP-016 | `visual-regression.test.ts` 无图像比较，命名与能力不符 | Documentation Drift | Medium | P1 | GAQ-09-07 | Remediate | M0 |
| GAP-017 | README 指标与实际不符（8 vs 60 preset、98 测试、API_REFERENCE 缺失） | Documentation Drift | Medium | P1 | GAQ-10-07 | Remediate | M0 |
| GAP-018 | 版本不一致（package 0.0.0 vs CHANGELOG 2.0.0）、缺 LICENSE、repository 为空 | Contract Drift | High | P1 | GAQ-10-09、GAQ-10-10 | Remediate | M0 |
| GAP-019 | React / Vue Adapter 非 hooks/组件实现 | Incomplete Implementation | Medium | P1 | GAQ-08-02、GAQ-08-03 | Refactor | M6 |
| GAP-020 | 视觉质量评价体系完全缺失 | Missing Capability | Medium | P2 | GAQ-11-01～10 | New | M5 起步 / M7 收口 |
| GAP-021 | 规范文件命名混乱、存在重复文件、无索引 | Documentation Drift | Medium | P1 | GAQ-10-07、GAQ-13-02 | Remediate | M0 |
| GAP-022 | 无 CI/CD、无发布流水线、无依赖安全审计 | Verification Gap | High | P1 | GAQ-10-06、GAQ-10-08 | New | M0 起步 / M8 收口 |

> 关闭条件遵循 GAQ-13-02 §8.3：差异处理 + 契约符合 + 测试通过 + 证据归档 + 规范同步 + 验收批准，代码修改本身不构成关闭。

---

## 3. 规范体系待决议事项（M0 必须冻结）

以下为规范之间或规范与现状之间的冲突，须按 GAQ-13-01（架构决策治理）与 GAQ-13-03（跨规范一致性）形成正式 ADR 后再进入大规模实施。

| ADR 候选 | 冲突/待决议 | 涉及规范 | 建议方向 | 阻塞阶段 |
|---|---|---|---|---|
| ADR-IMP-009 | **六层定义冲突**：GAQ-00-01 §4.4 为 Geometry/Field/Composition/Motion/Material/Renderer；GAQ-01-07 与 GAQ-02-01～06 为 Geometry/Pattern/Layout/Motion/Color/Material | GAQ-00-01、GAQ-01-07、GAQ-02 | 采用 GAQ-01-07/GAQ-02 的六层定义作为目标基线，并修订 GAQ-00-01 §4.4 | M1 |
| ADR-IMP-010 | **Field 归属**：现有 `field/`（noise/curl/flow/magnetic/domainwarp/operations）在目标六层中无对应层 | GAQ-02-01～06 | 建议作为 Pattern Layer 的生成规则子域（Pattern 的"规则/关系/生成过程"），并保留独立模块边界 | M1 |
| ADR-IMP-011 | **Composition → Layout**：`composition/`（12 分布 + 对称/层次/深度/节奏）语义对应 Layout Layer | GAQ-02-03 | 迁移为 Layout Layer，保留算法实现，重建契约 | M1 |
| ADR-IMP-012 | **Color Layer 独立**：`material/color.ts`（OKLab）是否独立成层 | GAQ-02-05、GAQ-02-06 | 独立为 Color Layer，Material 只负责视觉表现（填充/描边/混合/效果） | M1 |
| ADR-IMP-013 | **Gate 编号映射冲突**：GAQ-12-01 §15.1 将 Adapter 归 G4、Quality 归 G6；GAQ-12-03 §7.2/§8.1 将 Worker 归 G4、Extension & Adapter 归 G6 | GAQ-12-01、GAQ-12-03 | 采用 GAQ-12-03 的 G0～G7 定义与阶段映射（验收规范优先），修订 GAQ-12-01 §15.1 | M0 |
| ADR-IMP-014 | **视觉质量归属冲突**：GAQ-12-01 将视觉评价置于 M7（M7-09/10）；GAQ-12-03 §8.7 将视觉评价验收置于 M5（M5-AC-006～010） | GAQ-12-01、GAQ-12-03、GAQ-11 | M5 交付评价引擎最小可执行版本与维度可执行性；M7 交付基准集、专家评审与独立验证 | M5 / M7 |
| ADR-IMP-015 | **Preset 产品范围**：实际 60 个内置 preset，README 声明 8 个 | GAQ-07-02、GAQ-10-07 | 明确产品对外承诺范围与注册策略（全部注册 / 分级暴露 / 标记实验性） | M0 / M6 |
| ADR-IMP-016 | **Scene 是否允许绘制命令**：现状 Scene 持有 `drawCommands`，GAQ-03 禁止 | GAQ-03-01、GAQ-03-06 | Scene 仅表达结构与语义；绘制命令由 Render Graph 编译产生；M1→M2 期间提供过渡适配层 | M2 |
| ADR-IMP-017 | **包结构**：GAQ-12-01 §11.3 建议 `packages/core|react|vue|elements`；现状为单包 | GAQ-10-02、GAQ-12-01 | M8 前保持单包 + 子路径导出，M8 决策是否迁移 Monorepo（需评估破坏性） | M8 |
| ADR-IMP-018 | **规范编号与文件命名**：111 个规范文件使用 `writing-block*.md`，含重复文件；GAQ-13-02 §19 所列后续规范名称与实际生成文件标题不一致 | GAQ-10-07、GAQ-13-02 | 建立 `docs/specs/GAQ-XX-YY-<slug>.md` 规范索引与重命名映射，保留旧路径重定向说明 | M0 |
| ADR-IMP-019 | **规范状态**：全部规范为 Proposed | GAQ-12-03 §20 | M0 完成规范评审与冻结批次，明确哪些规范在 M1 前必须冻结 | M0 |

> 未完成上述 ADR 前，禁止大规模推进 M1 的领域契约实现（GAQ-12-01 §14.3：不允许在前置契约未确定时大规模实现下游模块）。

---

## 4. 实施治理模型（引用 GAQ-12）

### 4.1 工作分解结构

```text
Program（GAQ-12-PLAN-01）
└── Phase（M0～M8）
    └── Workstream（专业方向）
        └── Work Package（可独立验收的交付单元，WP ID）
            └── Implementation Task（可执行任务，Task ID）
                └── Verification Task（验证活动）
```

### 4.2 状态、成熟度、门禁、优先级

| 维度 | 取值 | 来源 |
|---|---|---|
| Work Package 状态 | planned / ready / in-progress / blocked / implemented / verified / accepted / deferred / cancelled | GAQ-12-01 §3.3 |
| Task 状态 | backlog / ready / in-progress / in-review / blocked / implemented / verified / accepted / deferred / cancelled | GAQ-12-02 §4.3 |
| 阶段成熟度 | A0 未开始 / A1 设计完成 / A2 基础实现 / A3 核心验证 / A4 集成回归 / A5 阶段验收 | GAQ-12-01 §4.3 |
| 质量门禁 | G0 工程基线 / G1 核心语义 / G2 Scene & Graph / G3 Renderer / G4 Worker & 资源 / G5 性能与质量 / G6 扩展与适配 / G7 发布就绪 | GAQ-12-03 §7.2（ADR-IMP-013） |
| 优先级 | P0 关键路径或重大正确性 / P1 阶段主要交付 / P2 增强 / P3 未来扩展 | GAQ-12-02 §8.1 |
| 规模 | XS / S / M / L / XL（XL 不得直接进入 Ready） | GAQ-12-02 §4.5 |
| 依赖方向 | `source depends on target`，关键依赖必须显式登记类型与状态 | GAQ-12-02 §6.3 |
| 验收状态 | Not Evaluated / In Progress / Passed / Passed with Conditions / Failed / Blocked / Waived / Expired | GAQ-12-03 §13.1 |

### 4.3 本计划初始状态

所有 Work Package 初始状态为 `planned`；M0 中依赖已满足者标记为 `ready`（见第 11 章 Iteration 0）。**没有任何 WP 可标记为 implemented / verified / accepted**——现状证据等级仅为 E1/E2。

---

## 5. 阶段总览与关键路径

### 5.1 阶段总览

| 阶段 | 名称 | 核心目标 | 门禁 | 关键规范 | 前置 |
|---|---|---|---|---|---|
| M0 | 工程基线与现状治理 | 建立可信基线、冻结关键决策、修复发布级缺陷 | G0 | GAQ-00、GAQ-10-01～05、GAQ-09-01、GAQ-13-02 | — |
| M1 | Core Runtime 与语义贯通 | 六层语义 + Semantic Pipeline + Runtime 端到端贯通 | G1 | GAQ-01、GAQ-02 | M0 |
| M2 | Scene 与 Render Graph | Scene Model/Graph/Snapshot/Transaction + Render Graph 编译与执行 | G2 | GAQ-03 | M1 |
| M3 | Renderer 与输出一致性 | 三后端统一契约、选择与回退、输出与色彩契约、跨后端一致性 | G3 | GAQ-04 | M2 |
| M4 | Worker 与资源治理 | 任务模型、协议、池、取消恢复、Offscreen、资源所有权 | G4 | GAQ-05、GAQ-06-05 | M3 |
| M5 | 性能与质量控制 | 预算、Profiling、缓存、自适应质量、视觉评价最小可用 | G5 | GAQ-06、GAQ-11（部分） | M4 |
| M6 | 扩展体系与框架适配 | Preset/Plugin/Extension + React/Vue/Web Component | G6 | GAQ-07、GAQ-08 | M3（可与 M4/M5 并行） |
| M7 | 测试体系与视觉质量验证 | 全分层自动化测试、视觉回归、性能基准、专家评审 | G6 补充 + G7 前置 | GAQ-09、GAQ-11 | M1～M6 |
| M8 | 产品化与正式发布 | 工程治理、文档、CI/CD、包完整性、发布与回退 | G7 | GAQ-10 | M5、M6、M7 |

### 5.2 依赖关系

```mermaid
flowchart TD
    M0[M0 工程基线] --> M1[M1 Runtime 与语义]
    M1 --> M2[M2 Scene 与 Render Graph]
    M2 --> M3[M3 Renderer]
    M3 --> M4[M4 Worker 与资源]
    M4 --> M5[M5 性能与质量]
    M3 --> M6[M6 扩展与适配]
    M1 --> M7[M7 测试与视觉验证]
    M2 --> M7
    M3 --> M7
    M4 --> M7
    M5 --> M7
    M6 --> M7
    M5 --> M8[M8 产品化发布]
    M6 --> M8
    M7 --> M8
```

### 5.3 关键路径

```text
M0 → M1 → M2 → M3 → M4 → M5 → M7 → M8
```

- M6 在 Core API 与 Renderer Contract 稳定后，可与 M4 / M5 / M7 受控并行（GAQ-12-01 §14.2）。
- 测试体系从 M0 开始建设，不得推迟到 M7（ADR-IMP-007）。
- 允许的提前并行：M0 搭建测试基础设施；M1 期间整理 Renderer Contract；M2 期间进行 Canvas2D 验证性实现。

### 5.4 阶段准入与出口原则

| 原则 | 要求 |
|---|---|
| 准入 | 前置 Gate 结论为 Passed / Passed with Conditions（无不可接受 P0 风险）；前置契约已冻结 |
| 出口 | 阶段成熟度达到 A5；Gate Decision Record 完整；证据归档；下一阶段准入条件满足 |
| 阻断 | Critical 缺陷阻断；High 缺陷原则上阻断；不可接受风险不得通过普通 Waiver 放行（GAQ-12-03 §9.3） |
| 禁止 | 以代码量、模块数、Issue 关闭数作为阶段完成依据 |

---

## 6. M0：工程基线与现状治理

### 6.1 阶段目标

建立可信的工程与架构基线，冻结阻塞性决策，修复发布级契约缺陷，为 M1 提供确定输入。

### 6.2 准入条件

- 仓库可访问；本计划第 2 章现状基线已被接受为工作初稿。

### 6.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M0-01 | Repository 与目录审计 | 模块清单、职责说明、目录与规范映射、重复/死代码识别 | GAQ-10-01、GAQ-13-02 §3 | — | P0 | M | ready |
| M0-02 | 依赖与导入图盘点 | 模块依赖图、循环依赖检测、禁止依赖检查、未使用模块 | GAQ-10-02、GAQ-13-02 §9.2 | M0-01 | P0 | M | ready |
| M0-03 | 公共 API 与导出盘点 | 导出符号清单、声明与实现差异（如 `getAll()`、`renderer` 配置、`setPreset`） | GAQ-10-05、GAQ-13-02 §4.1 | M0-01 | P0 | M | ready |
| M0-04 | 构建与发布基线修复 | 修复 `exports` 与产物不一致（`styles.css`）、补 LICENSE、修正 version/repository/author、校验 `files`/`sideEffects` | GAQ-10-03、GAQ-10-09、GAQ-10-10 | M0-01 | P0 | S | ready |
| M0-05 | TypeScript / Lint / Format 基线 | 安装依赖后实际执行 `typecheck`、`lint`、`format:check`，记录真实结果与缺陷清单 | GAQ-10-04 | M0-01 | P0 | S | ready |
| M0-06 | 测试基线与测试分层设计 | 记录现有 5 个测试文件的真实执行结果；设计 unit / contract / integration / browser / visual 分层与运行环境（node vs 浏览器） | GAQ-09-01、GAQ-09-02 | M0-05 | P0 | M | ready |
| M0-07 | 现状能力矩阵与 Gap Register | 将第 2.3/2.4 章转为受版本管理的正式登记（含证据 ID、证据等级、影响范围） | GAQ-00-01、GAQ-13-02 §8 | M0-01、M0-02、M0-03 | P0 | M | ready |
| M0-08 | 规范冲突决议与 ADR 集 | 完成第 3 章 ADR-IMP-009～019 的决策与记录；确定 M1 前必须冻结的规范批次 | GAQ-13-01、GAQ-13-03 | M0-07 | P0 | L | planned |
| M0-09 | 规范文件治理 | 建立规范索引与重命名映射（`docs/specs/GAQ-XX-YY-*.md`）、去重（GAQ-10-05 双文件）、校验规范编号与标题一致性 | GAQ-10-07、GAQ-13-02 | M0-01 | P1 | M | ready |
| M0-10 | 文档基线校正 | 修正 README 指标（preset 数、测试数、规模）、补 `docs/API_REFERENCE.md` 或移除引用、统一 CHANGELOG 与 package 版本 | GAQ-10-07、GAQ-10-09 | M0-03、M0-04 | P1 | S | ready |
| M0-11 | 风险登记与技术债登记 | 建立 Risk Register（GAQ-12-04 §3）与 Technical Debt Register，标注概率/影响/缓解/回退/责任 | GAQ-12-04、GAQ-13-02 §6 | M0-07 | P0 | M | planned |
| M0-12 | 实施治理基础设施 | Issue 模板（GAQ-12-02 §11.2）、标签体系（phase/priority/type/area/status）、Project 字段、WP/Task 追踪表、证据目录约定 | GAQ-12-02 §11、GAQ-12-03 §6 | — | P1 | S | ready |
| M0-13 | CI 基线 | 建立最小 CI：install → typecheck → lint → test → build，产出可归档报告 | GAQ-10-08、GAQ-09-10 | M0-05、M0-06 | P1 | M | planned |
| M0-14 | 迁移 Backlog | 将 GAP-001～022 转换为按阶段归类的 Backlog（含优先级、依赖、验收条件） | GAQ-12-02、GAQ-13-02 §15 | M0-07、M0-08 | P0 | M | planned |

### 6.4 交付物

Repository Audit Report、Module Inventory、Dependency Graph、Public API Inventory、Existing Capability Matrix、Architecture Gap Register、ADR Set（首批）、Risk Register、Technical Debt Register、Build Baseline Report、Test Baseline Report、CI Baseline、规范索引、Migration Backlog、Baseline Record（含 Commit 与环境）。

### 6.5 阶段验收（引用 GAQ-12-03 §8.2）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M0-AC-001 | 仓库结构与模块边界完成盘点 | Inspection | Repository Inventory |
| M0-AC-002 | 现有 Package 与依赖关系明确 | Analysis | Dependency Graph |
| M0-AC-003 | 当前构建流程可复现 | Demonstration | Build Report |
| M0-AC-004 | 当前测试状态得到真实记录 | Test | Test Baseline |
| M0-AC-005 | 公共 API 与实现差异完成分析 | Analysis | API Audit |
| M0-AC-006 | 已知架构问题形成清单 | Inspection | Architecture Findings |
| M0-AC-007 | 实施风险与优先级得到确认 | Review | Risk Register |
| M0-AC-008 | 后续实施范围与基线版本明确 | Review | Baseline Record |

**G0 通过条件（GAQ-12-03 §8.2）**：工程现状有可追溯记录；构建与测试基线已建立（无法运行项有明确记录）；主要架构问题已识别；高风险问题有处理计划；M1 必要输入已准备完成。**不得将尚未运行的构建与测试标记为成功。**

### 6.6 阶段风险与回退

| 风险 | 触发条件 | 回退/缓解 |
|---|---|---|
| 依赖安装或工具链不可用导致基线无法执行 | `npm install` 失败或 Node 版本不兼容 | 记录为 Blocked，不伪造基线；先补环境再继续（GAQ-12-04 §8.4） |
| ADR 决策拖延阻塞 M1 | 第 3 章 ADR 在 M0 结束前未决 | M1 仅推进不依赖争议项的工作包；争议项标记 Blocked 并记录解除条件 |
| 规范重命名破坏外部引用 | 存在指向 `writing-block*.md` 的引用 | 保留旧文件并新增索引映射，不直接删除（GAQ-12-04 §8.3） |

### 6.7 出口条件（进入 M1）

1. G0 判定为 Passed 或 Passed with Conditions（无 P0 未决风险）。
2. ADR-IMP-009～012（六层定义与 Field/Layout/Color 归属）已批准。
3. GAP-001～010 已有对应 Work Package 与验收条件。
4. 构建、类型检查、测试基线可重复执行并有归档证据。

---

## 7. M1：Core Runtime 与语义贯通

### 7.1 阶段目标

建立以 Runtime 为执行协调中心、以 Semantic Pipeline 为执行模型的引擎核心，使六层语义从"独立模块"变为"统一执行链路中的正式阶段"，并完成至少一个从用户配置到六层语义输出的真实端到端案例。

### 7.2 准入条件

- G0 通过；ADR-IMP-009～012 已批准（六层定义、Field/Layout/Color 归属）。
- M0-14 迁移 Backlog 中 M1 相关条目已转为 Ready。

### 7.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M1-01 | Core Domain Contract | 统一领域基础类型：语义参数、Seed、确定性上下文、Stage 输入输出、错误类型；消除重复定义（GAP-012） | GAQ-02、GAQ-01-02 §4 | M0-08 | P0 | M | planned |
| M1-02 | Geometry Layer 契约化 | 将现有 `geometry/` 收敛为 Stage 契约：输入 GeometryConfig、输出 GeometryResult；确定性保证；补契约测试 | GAQ-02-01 | M1-01 | P0 | M | planned |
| M1-03 | Pattern Layer 建立 | 新建 Pattern Definition / Instance / Element / Structure、重复与对称规则、程序化生成规则、确定性随机、PatternResult、增量与缓存规则；确定 Field 归属（ADR-IMP-010） | GAQ-02-02 | M1-01、M1-02 | P0 | L | planned |
| M1-04 | Layout Layer 建立 | 将 `composition/`（12 分布 + 对称/层次/深度/节奏）迁移为 Layout 契约：空间组织、约束、布局算法、画布/视口适配边界 | GAQ-02-03 | M1-01、M1-03 | P0 | L | planned |
| M1-05 | Motion Layer 契约化 | 现有 9 种 Motion + Composer + ReducedMotion 收敛为 Stage 契约：时间模型、运动状态、插值、确定性 | GAQ-02-04 | M1-01 | P0 | M | planned |
| M1-06 | Color Layer 建立 | 将 `material/color.ts`（OKLab 等）提升为独立 Color 层：色彩空间、调色板、分配规则、插值；明确与 Material 边界（ADR-IMP-012） | GAQ-02-05 | M1-01 | P0 | M | planned |
| M1-07 | Material Layer 契约化 | 现有 `material/`（effects/stack/blend/resolver）收敛为 Stage 契约：材质描述、解析、效果栈、混合模式；不绑定具体 GPU Pipeline | GAQ-02-06 | M1-01、M1-06 | P0 | M | planned |
| M1-08 | Semantic Pipeline 核心 | Stage Contract / Stage Result、Pipeline Context、Stage Context、DAG 模型、依赖验证、拓扑排序、并行执行、Execution Planner 与计划有效性 | GAQ-01-02 §3～§7 | M1-01 | P0 | L | planned |
| M1-09 | Pipeline 执行语义 | FULL / INCREMENTAL / TARGETED 执行、失效传播与 Invalidation Reason、Stage Result Cache（Cache Key/隔离）、Transactional Execution（原子提交、旧结果保护）、Cancellation、错误传播、Execution Trace | GAQ-01-02 §8～§12 | M1-08 | P0 | L | planned |
| M1-10 | Runtime 生命周期与所有权 | 生命周期状态机扩展、资源所有权模型、dispose 完整性、状态迁移合法性校验 | GAQ-01-03 | M1-08 | P0 | M | planned |
| M1-11 | Runtime 配置与事务更新 | 配置解析、变更检测、事务更新、语义参数真实生效（修复 GAP-001/F-05）、CSS 变量接入点预留 | GAQ-01-04 | M1-10 | P0 | M | planned |
| M1-12 | Runtime 事件、错误与可观测性 | 事件系统、错误分类与传播、诊断接口、执行追踪导出 | GAQ-01-05 | M1-10 | P1 | M | planned |
| M1-13 | Runtime 公共 API | `createGenerativeArt` 实例模型与调用契约；`setPreset()` 真实实现（修复 GAP-006）；未实现能力不得声明可用 | GAQ-01-06 | M1-09、M1-10、M1-11 | P0 | M | planned |
| M1-14 | Runtime 与六层集成 | 六层作为正式 Stage 接入 Pipeline，向 Scene 交付确定性语义结果；定义与 Scene Model 的交付契约 | GAQ-01-07 | M1-02～M1-09 | P0 | L | planned |
| M1-15 | 遗留场景构建器迁移 | 将 `runtime.ts` 中约 70 分支 `buildScene` switch 与 `scene/math-scene-builders.ts`（816 行）迁移为六层实现；提供过渡适配层避免一次性重写 | GAQ-01-07、GAQ-02 | M1-14 | P0 | L | planned |
| M1-16 | Preset Schema 接入执行链 | 使 `PresetSchema`（geometry/field/composition/motion/material/semantic）被 Pipeline 真实消费（修复 GAP-007）；补 `getAll()`（GAP-011） | GAQ-07-02、GAQ-01-07 | M1-14、M1-15 | P0 | M | planned |
| M1-17 | M1 测试与证据 | Layer Contract Tests、Pipeline Integration Tests、确定性与等价性测试（FULL vs INCREMENTAL）、端到端语义案例 | GAQ-09-02、GAQ-09-03 | M1-09、M1-14 | P0 | M | planned |

### 7.4 关键实施要求

必须建立真实数据流（GAQ-12-01 §6.3）：

```text
Input Configuration → Geometry → Pattern → Layout → Motion → Color → Material → Semantic Output
```

- 执行依赖必须由 Pipeline DAG 定义，**不得以固定数组顺序冒充执行模型**。
- 必须支持：Stage Contract、Stage Result、Dependency Tracking、Full / Incremental / Targeted Execution、Cancellation、Error Propagation、Deterministic Execution、Execution Trace。
- 核心随机计算禁止直接使用 `Math.random()`（GAQ-00-01 §3.4）。
- 六层不得直接依赖 Canvas / WebGL / GPUDevice；不得直接控制浏览器动画 API（GAQ-00-01 §5.2）。

### 7.5 交付物

Core Domain Model、Semantic Layer Contracts（六层）、Semantic Pipeline、Runtime、Lifecycle Controller、Configuration Manager、Event System、Runtime Diagnostics、Core API、Layer Contract Tests、Pipeline Integration Tests、Semantic E2E Report、遗留 builder 迁移映射表。

### 7.6 阶段验收（引用 GAQ-12-03 §8.3）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M1-AC-001 | Runtime 生命周期状态正确 | Unit + Integration | Lifecycle Report |
| M1-AC-002 | Runtime 配置事务更新正确 | Contract + Integration | Configuration Test |
| M1-AC-003 | Semantic Pipeline DAG 执行正确 | Integration | Pipeline Report |
| M1-AC-004 | 六层语义契约完整 | Contract | Layer Contract Report |
| M1-AC-005 | 六层数据流贯通 | E2E | Semantic E2E Report |
| M1-AC-006 | FULL / INCREMENTAL / TARGETED 语义一致 | Property + Integration | Execution Equivalence |
| M1-AC-007 | SYNC / ASYNC / WORKER / AUTO 语义一致 | Integration | Execution Mode Report |
| M1-AC-008 | 错误传播与取消机制正确 | Reliability Test | Failure Report |
| M1-AC-009 | Runtime 资源释放符合所有权约束 | Lifecycle Test | Resource Report |

**G1 通过条件**：Runtime 生命周期契约完整；六层语义进入统一执行流程而非孤立模块；核心 Pipeline 的输入/输出/错误语义可验证；增量计算不破坏语义正确性；核心资源无已知不可接受泄漏。

**附加要求**：不得仅以单层单元测试证明 M1 完成（GAQ-12-01 §6.5）。

### 7.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| 六层契约设计过大导致交付失控 | 工期与复杂度膨胀 | 先冻结最小契约（Stage 输入/输出/错误/确定性），高级能力（缓存、增量）分批进入 |
| 遗留 70 个 preset 迁移工作量过大 | M1 延期 | 采用过渡适配层：先让 8 个核心 preset 走六层链路，其余保持 legacy builder 并登记债务 |
| 增量执行引入语义不一致 | 结果错误 | 以 FULL vs INCREMENTAL 等价性测试作为准入门槛，未通过不得启用增量 |
| ADR 未决导致返工 | 契约反复变更 | M1-01 之前必须完成 ADR-IMP-009～012 |

### 7.8 出口条件（进入 M2）

1. G1 判定为 Passed 或 Passed with Conditions。
2. 至少一个端到端案例：用户配置 → 六层语义 → 语义输出，且有 E2E 证据。
3. 六层与 Scene 的交付契约已冻结（作为 M2 输入）。
4. 未迁移的 legacy builder 已登记为技术债并有计划。

---

## 8. M2：Scene 与 Render Graph

### 8.1 阶段目标

建立 Scene Model 与 Render Graph 的清晰边界，完成从语义输出到渲染执行计划的转换，并消除 Scene 直接持有绘制命令的边界违规。

### 8.2 准入条件

- G1 通过；六层 → Scene 交付契约已冻结。
- ADR-IMP-016（Scene 是否允许绘制命令）已批准。

### 8.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M2-01 | Scene Model | Scene / SceneNode / SceneComponent、图元组织、几何与材质引用、动态状态、可见性、绘制顺序；**移除 `drawCommands` 与 `unknown[]` 弱类型**（GAP-003） | GAQ-03-01 §4、§5、§7、§9 | M1-14 | P0 | L | planned |
| M2-02 | Scene Graph | 层级结构、关系模型、遍历与查询、结构合法性校验（非法循环检测） | GAQ-03-02 | M2-01 | P0 | M | planned |
| M2-03 | Snapshot 与 Transaction | 不可变 Snapshot、版本管理、事务原子提交与回滚、旧快照保护 | GAQ-03-03 | M2-01、M2-02 | P0 | M | planned |
| M2-04 | Transform 与 Bounds | 场景级变换系统、世界矩阵、缓存与失效、Bounds 计算与坐标转换 | GAQ-03-04 | M2-01 | P0 | M | planned |
| M2-05 | ChangeSet 与增量失效 | Snapshot Diff、ChangeSet 表达、依赖图、失效规划与传播 | GAQ-03-05 | M2-03、M2-04 | P0 | M | planned |
| M2-06 | Render Graph 领域模型 | Render Graph / Render Pass / Render Resource / Render Command、绘制顺序与合成 | GAQ-03-06 §4、§5、§7 | M2-01 | P0 | L | planned |
| M2-07 | Render Graph Compiler | Scene Snapshot → Scene Analysis → Graph Compilation → Graph Validation → Render Execution Plan；DAG 合法性、Resource Hazard 识别 | GAQ-03-06 §6、§8、§9 | M2-06、M2-05 | P0 | L | planned |
| M2-08 | Render Graph Executor | 执行计划执行、Renderer Adapter 契约、增量更新、生命周期、错误处理与诊断 | GAQ-03-06 §11、§13、§15、§16 | M2-07 | P0 | M | planned |
| M2-09 | Scene 序列化 | 序列化/反序列化、Schema 版本（可与 GAQ-13-05 协同） | GAQ-03-01 §15 | M2-03 | P2 | M | planned |
| M2-10 | M2 测试与证据 | Scene/Snapshot/Transaction 测试、依赖与失效测试、Transform 数值测试、全量 vs 增量编译等价性 | GAQ-09-04、GAQ-09-05 | M2-05、M2-07、M2-08 | P0 | M | planned |

### 8.4 关键实施要求

必须建立明确编译边界（GAQ-12-01 §7.3）：

```text
Scene Snapshot → Scene Analysis → Render Graph Compilation → Graph Validation → Render Execution Plan → Renderer Executor
```

- Scene 负责表达作品结构与语义状态；Render Graph 负责表达渲染执行依赖与资源读写关系。
- **Scene 不得直接持有特定 Renderer 的绘制命令**；Scene 不得包含 GPU 或 Canvas 资源（GAQ-00-01 §4.5）。
- 同一 Scene 在全量与增量编译下必须保持语义一致。

### 8.5 交付物

Scene Model、Scene Graph、Scene Snapshot、Scene Transaction、Scene Differ、Dependency Graph、Invalidation Planner、Transform System、Bounds System、Render Graph、Render Graph Compiler、Render Graph Executor、Scene 与 Graph 集成测试。

### 8.6 阶段验收（引用 GAQ-12-03 §8.4）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M2-AC-001 | Scene Graph 结构合法 | Unit + Property | Graph Validation |
| M2-AC-002 | Scene Snapshot 不可变 | Contract + Test | Snapshot Test |
| M2-AC-003 | Scene Transaction 原子性正确 | Integration | Transaction Report |
| M2-AC-004 | Scene ChangeSet 变化识别正确 | Unit + Property | Diff Report |
| M2-AC-005 | Dependency Graph 依赖方向正确 | Unit | Dependency Report |
| M2-AC-006 | Invalidation 传播正确 | Integration | Invalidation Report |
| M2-AC-007 | Transform 与坐标转换正确 | Property + Numerical | Transform Report |
| M2-AC-008 | Render Graph DAG 合法 | Unit + Integration | Graph Validation |
| M2-AC-009 | Render Pass 依赖与资源读写正确 | Contract + Integration | Pass Execution Report |
| M2-AC-010 | 增量 Render Graph 与完整构建语义一致 | Integration | Graph Equivalence |

**G2 通过条件**：Scene 与 Render Graph 职责边界明确；Snapshot 与 Transaction 满足一致性要求；依赖失效不产生错误结果；Render Graph 的资源依赖与 Pass 顺序可验证；Scene 更新能正确影响后续渲染执行。

### 8.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| Scene 与 Render Graph 职责混淆 | 渲染架构失控 | 强制编译边界；Scene 内禁止出现绘制命令与后端资源（可用 lint 规则守护） |
| 增量编译复杂度高于预期 | 交付延期 | 先交付全量编译 + 正确性基线，增量作为独立 WP（M2-05/M2-07 内部批次）延后 |
| 迁移期渲染输出回退 | 视觉质量下降 | 保留 legacy 渲染路径作为对照，用视觉回归比对迁移前后输出 |

### 8.8 出口条件（进入 M3）

1. G2 判定为 Passed 或 Passed with Conditions。
2. Render Graph 可产出可执行计划，且与 Renderer Adapter 契约已冻结。
3. Scene 不再持有后端绘制命令（静态检查可验证）。

---

## 9. M3：Renderer 与输出一致性

### 9.1 阶段目标

建立可替换的 Renderer Backend，消除 Runtime 与具体后端的直接耦合，使三种后端遵守共同语义与输出契约，并对不支持能力如实报告。

### 9.2 准入条件

- G2 通过；Renderer Adapter 契约已冻结。
- 具备可运行浏览器测试环境（M0-06 已建立分层，M3 前补齐浏览器执行能力）。

### 9.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M3-01 | Renderer Contract 与 Registry | 统一接口、初始化/销毁/渲染/尺寸/能力声明、Registry 与 Factory、生命周期契约；**消除 Runtime 硬编码 Canvas2D**（GAP-005） | GAQ-04-01 | M2-08 | P0 | M | planned |
| M3-02 | Canvas2D Backend | 重写为消费 Render Graph；建立最小可靠输出链；线/面/点/渐变/混合/效果路径 | GAQ-04-02 | M3-01 | P0 | L | planned |
| M3-03 | WebGL Backend | 现有 `renderer/webgl.ts` + 6 个子模块（shader/geometry/gradient/instancing/draw/blend）接入统一契约 | GAQ-04-03 | M3-01 | P0 | L | planned |
| M3-04 | WebGPU Backend | 现有 `renderer/webgpu.ts` + 5 个子模块接入统一契约；能力按实际环境如实报告；Compute 扩展作为后续项 | GAQ-04-04 | M3-01 | P1 | L | planned |
| M3-05 | Renderer Selector 与回退 | 自动选择、Preferred 回退、Strict 模式禁止隐式回退、初始化失败候选切换 | GAQ-04-05 | M3-01 | P0 | M | planned |
| M3-06 | Capability 协商 | 能力检测、与 Preset 需求协商、不支持能力的降级与如实声明 | GAQ-04-06 | M3-01、M3-05 | P0 | M | planned |
| M3-07 | 资源生命周期 | GPU/Canvas 资源管理、创建/使用/释放、Context Lost 与 Device Lost 恢复 | GAQ-04-07 | M3-02、M3-03、M3-04 | P0 | M | planned |
| M3-08 | 帧调度 | Frame Scheduler、rAF 管理、暂停/恢复、与 Runtime 调度协作 | GAQ-04-08 | M3-01 | P0 | S | planned |
| M3-09 | 输出与色彩空间 | 输出尺寸、DPR、坐标映射、色彩空间、Alpha 处理、像素一致性边界 | GAQ-04-09 | M3-02、M3-03、M3-04 | P0 | M | planned |
| M3-10 | 诊断与 Profiling | Renderer 诊断信息、帧耗时、绘制调用统计、可视化调试接口 | GAQ-04-10 | M3-01、M3-08 | P1 | M | planned |
| M3-11 | 跨 Renderer 一致性套件 | Conformance Suite：同一 Scene 在三后端的语义一致性与容差判定 | GAQ-04-11、GAQ-09-05 | M3-02、M3-03、M3-04、M3-09 | P0 | L | planned |

### 9.4 实施策略

优先顺序（GAQ-12-01 §8.3）：**Canvas2D（最小可靠输出链）→ WebGL（验证 GPU 抽象与成熟兼容路径）→ WebGPU（现代 GPU 后端与扩展能力）**。该顺序是实施建议，不代表性能等级或产品能力等级。

### 9.5 交付物

Renderer Contract、Renderer Registry、Renderer Manager、Renderer Selector、Capability System、Canvas2D / WebGL / WebGPU Backend、Frame Scheduler、Output Surface、Color Management、Renderer Diagnostics、Cross-renderer Conformance Suite。

### 9.6 阶段验收（引用 GAQ-12-03 §8.5）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M3-AC-001 | Renderer Contract 实现一致 | Contract Test | Renderer Conformance |
| M3-AC-002 | Canvas2D Renderer 可执行 | Browser Test | Canvas Report |
| M3-AC-003 | WebGL Renderer 可执行 | Browser Test | WebGL Report |
| M3-AC-004 | WebGPU Renderer 按能力支持情况执行 | Browser Test | WebGPU Report |
| M3-AC-005 | Renderer Selector 选择正确 | Integration | Selection Report |
| M3-AC-006 | Capability 协商结果正确 | Contract | Capability Report |
| M3-AC-007 | Renderer 生命周期与恢复正确 | Reliability | Recovery Report |
| M3-AC-008 | 输出尺寸、DPR 与坐标映射正确 | Integration | Surface Report |
| M3-AC-009 | 色彩空间与 Alpha 处理符合契约 | Visual + Numerical | Color Report |
| M3-AC-010 | 跨 Renderer 语义一致性成立 | Conformance | Cross-renderer Report |

**G3 通过条件**：至少一个可用 Renderer 完整支持核心绘制路径；其他后端能力支持状态真实报告；不支持功能不伪装为已支持；后端切换与失败回退遵守配置策略；跨 Renderer 核心语义一致性得到验证。

> WebGPU 通过条件基于实际运行环境和设备能力，不要求所有浏览器/设备具备相同能力。**当前 WebGL / WebGPU 仅有静态证据（E1），M3 必须产出运行证据（E4）。**

### 9.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| 三后端行为差异导致跨端质量下降 | 一致性不达标 | 先建立 Conformance Suite 与容差定义，再优化后端；未通过一致性不得宣称支持 |
| WebGPU 运行环境受限 | 无法验证 | 明确"能力不可用"路径与如实报告；不将未验证能力标记为支持 |
| GPU 资源泄漏 | 稳定性下降 | 统一资源生命周期与释放验证；长时运行压力测试 |
| 迁移期视觉回退 | 艺术品质下降 | 视觉回归基线对比；保留旧渲染路径直至新链路通过验收 |

### 9.8 出口条件（进入 M4 / M6）

1. G3 判定为 Passed 或 Passed with Conditions。
2. Runtime 不再直接依赖具体后端（静态依赖检查可验证）。
3. 三后端能力矩阵有运行证据支撑。

---

## 10. M4：Worker 与资源治理

### 10.1 阶段目标

将昂贵计算与适合并行化的任务从主线程分离，同时确保资源所有权与执行结果一致性；Worker 不得被当作"自动提速机制"。

### 10.2 准入条件

- G3 通过；Runtime 调度与资源协调接口已稳定。
- M1-09 的执行模式（SYNC/ASYNC/WORKER/AUTO）语义已定义。

### 10.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M4-01 | Worker 执行架构与任务模型 | 明确区分 Worker Task / Instance / Pool / Render Worker / Compute Worker；任务生命周期与状态 | GAQ-05-01 | M1-09 | P0 | M | planned |
| M4-02 | Message Protocol 与序列化 | 协议版本化、消息校验、序列化契约、Transferable 与 Shared 语义；现有 `worker/protocol.ts` 升级 | GAQ-05-02 | M4-01 | P0 | M | planned |
| M4-03 | Worker Pool 与调度 | 池管理、并发控制、背压、任务优先级；现有 `worker/manager.ts` 升级 | GAQ-05-03 | M4-01、M4-02 | P0 | M | planned |
| M4-04 | 取消、超时、重试与恢复 | Cancellation、Timeout、幂等 Retry、崩溃恢复策略；Worker 故障不得污染 Runtime 状态 | GAQ-05-04 | M4-03 | P0 | M | planned |
| M4-05 | Pipeline Worker 集成 | 明确哪些 Stage 可卸载（Field / Motion / 采样等）；主线程与 Worker 结果一致性等级；现有 `worker/field.ts`、`worker/motion.ts` 接入 | GAQ-05-05 | M4-03、M1-09 | P0 | L | planned |
| M4-06 | OffscreenCanvas 集成 | Worker 渲染路径、可用性检测、不可用时的明确回退；现有 `renderer/offscreen.ts` 接入 | GAQ-05-06 | M4-03、M3-01 | P1 | M | planned |
| M4-07 | 资源传输与所有权 | Transferable 所有权显式转移、共享资源边界、GPU 资源跨线程约束 | GAQ-05-07 | M4-02、M3-07 | P0 | M | planned |
| M4-08 | 安全边界与隔离 | Worker 运行环境治理、隔离策略、错误与数据边界 | GAQ-05-08 | M4-01 | P1 | S | planned |
| M4-09 | 资源生命周期与缓存 | 统一资源管理（CPU/GPU）、缓存与失效规则、回收可观察证据 | GAQ-06-05 | M4-07、M3-07 | P0 | M | planned |
| M4-10 | M4 测试与证据 | 并发与竞态测试、取消与超时测试、故障注入、崩溃恢复、资源泄漏压力测试 | GAQ-09-06 | M4-04、M4-05、M4-09 | P0 | M | planned |

### 10.4 交付物

Worker Runtime、Task Model、Task Scheduler、Worker Pool、Message Protocol、Serialization、Transferable Resource Manager、Cancellation / Timeout / Retry / Recovery、OffscreenCanvas Integration、Worker Diagnostics、统一资源生命周期与缓存。

### 10.5 阶段验收（引用 GAQ-12-03 §8.6）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M4-AC-001 | Worker Task 生命周期正确 | Unit + Integration | Task Lifecycle |
| M4-AC-002 | Message Protocol 版本与消息校验正确 | Contract | Protocol Report |
| M4-AC-003 | Worker Pool 调度与背压正确 | Stress Test | Scheduler Report |
| M4-AC-004 | Cancellation 与 Timeout 机制正确 | Reliability | Cancellation Report |
| M4-AC-005 | Retry 满足幂等性约束 | Fault Injection | Retry Report |
| M4-AC-006 | Transferable 资源所有权正确 | Integration | Ownership Report |
| M4-AC-007 | OffscreenCanvas Worker 渲染正确 | Browser Test | Offscreen Report |
| M4-AC-008 | Worker 崩溃与重建路径正确 | Reliability | Recovery Report |
| M4-AC-009 | GPU / CPU 资源生命周期正确 | Lifecycle Test | Resource Report |
| M4-AC-010 | 资源释放不存在已知严重泄漏 | Stress + Analysis | Memory Report |

**G4 通过条件**：Worker 任务具备明确生命周期与错误语义；并发与背压策略有明确边界；Transferable 所有权不产生双重使用；Worker 失败不导致 Runtime 永久失效；GPU/CPU 资源释放与恢复路径得到验证。

### 10.6 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| Worker 引入复杂度高于收益 | 并发与所有权风险 | 先定义任务模型与协议，再扩大使用范围（ADR-IMP-006）；仅对实测受益的 Stage 启用卸载 |
| 主线程/Worker 结果不一致 | 语义漂移 | 规定一致性等级并以对照测试验证；未达等级不得默认走 Worker |
| 浏览器不支持 OffscreenCanvas | 渲染路径不可用 | 明确回退到主线程渲染，并在 Capability 中如实报告 |
| 资源所有权不清导致泄漏 | 稳定性下降 | 显式所有权登记 + 压力测试 + 回收可观察证据 |

### 10.7 出口条件（进入 M5）

1. G4 判定为 Passed 或 Passed with Conditions。
2. 资源生命周期与缓存策略有失效规则与可观察证据。
3. Worker 使用范围与一致性等级已明确记录。

---

## 11. M5：性能与质量控制

### 11.1 阶段目标

建立可测量、可解释、可持续优化的性能治理体系，并交付视觉质量评价的最小可执行版本（依据 ADR-IMP-014）。

### 11.2 准入条件

- G4 通过；性能采集点已具备（Runtime 调度、Renderer 诊断）。
- 基准场景定义已评审。

### 11.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M5-01 | 性能预算体系 | 帧预算、场景复杂度模型、CPU/GPU/内存预算定义与配置化 | GAQ-06-01 | M4-09 | P0 | M | planned |
| M5-02 | 指标采集与 Profiling | 指标体系、采集边界、CPU/GPU Profiling、诊断导出；接入 `tools/perf-panel` | GAQ-06-02 | M5-01、M3-10 | P0 | M | planned |
| M5-03 | CPU 优化 | Geometry Cache、采样策略、热点消除、计算效率治理 | GAQ-06-03 | M5-02 | P1 | M | planned |
| M5-04 | GPU 优化 | 批处理、实例化、状态排序、渲染效率治理（现有 `webgl/instancing`、`webgpu/batch` 演进） | GAQ-06-04 | M5-02、M3-03、M3-04 | P1 | M | planned |
| M5-05 | 内存、缓存与回收 | 内存预算、Resource Cache、失效规则、回收可观察证据 | GAQ-06-05 | M4-09 | P0 | M | planned |
| M5-06 | 自适应质量控制 | Tier 检测、FPS 监控、动态降级；**接入 Runtime 替代硬编码 tier 0**（GAP-013）；不得破坏用户锁定语义 | GAQ-06-06 | M5-01、M5-02 | P0 | M | planned |
| M5-07 | 固定基准场景 | Small / Medium / Large Scene、High Geometry Complexity、High Pattern Density、High Material Complexity、High Motion Complexity、Multi-layer Composition、Worker Intensive、GPU Intensive | GAQ-06-01、GAQ-09-08 | M5-01 | P0 | M | planned |
| M5-08 | 视觉评价引擎（最小可用） | 评价本体与维度体系落地：几何形式、空间构图、色彩、材质、动态、协调性、复杂度；输出 Findings 与建议 | GAQ-11-01～08 | M2-03 | P1 | L | planned |
| M5-09 | 综合评分与诊断链路 | 维度汇总、评分与置信度、诊断与优化建议（不得替代严重缺陷门禁） | GAQ-11-09 | M5-08 | P2 | M | planned |
| M5-10 | M5 测试与证据 | Benchmark Runner、性能回归检测、内存诊断、自适应边界测试、评价可执行性测试 | GAQ-09-08、GAQ-11 | M5-06、M5-07、M5-08 | P0 | M | planned |

### 11.4 关键实施要求

- **不得将 FPS 作为唯一性能指标**（GAQ-00-01 §6.2）。
- 性能阈值必须由真实基准数据确定，**不得在没有实测依据时虚构目标数值**（GAQ-12-03 §8.7）。
- Adaptive Quality 不得擅自破坏核心语义与用户锁定语义。
- 性能优化不得掩盖架构错误（GAQ-12-01 §2.3）。

### 11.5 交付物

Performance Metrics、Performance Budget、Benchmark Runner、CPU / GPU Profiling、Memory Diagnostics、Resource Cache、Adaptive Quality Controller、Performance Regression Report、Visual Evaluation Engine（最小可用）、Evaluation Report。

### 11.6 阶段验收（引用 GAQ-12-03 §8.7）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M5-AC-001 | 性能指标体系可采集 | Analysis + Test | Profiling Report |
| M5-AC-002 | CPU 性能基准建立 | Benchmark | CPU Baseline |
| M5-AC-003 | GPU 性能基准建立 | Benchmark | GPU Baseline |
| M5-AC-004 | 内存预算与资源监控建立 | Stress + Analysis | Memory Report |
| M5-AC-005 | Adaptive Quality 边界正确 | Integration | Quality Control Report |
| M5-AC-006 | 视觉评价维度可执行 | Evaluation Test | Evaluation Report |
| M5-AC-007 | 构图与色彩评价可验证 | Visual + Expert Review | Visual Quality Report |
| M5-AC-008 | Motion 时间质量评价可验证 | Temporal Test | Motion Report |
| M5-AC-009 | 综合评分与诊断链路正确 | Integration | Quality Assessment |
| M5-AC-010 | 代表性作品基准建立 | Review | Reference Dataset |

**G5 通过条件**：性能基准具有固定测试环境与可复现输入；CPU/GPU/内存指标有明确测量边界；Adaptive Quality 不破坏核心语义；视觉质量评价具备可复现输入与结果；综合评分不替代严重缺陷门禁；关键评价维度具有专家评审或参考数据校准计划。

### 11.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| 过早优化掩盖架构问题 | 技术债累积 | 先建立 Benchmark 与预算，再做优化；架构缺陷优先修复 |
| 视觉评价主观偏差导致错误优化 | 艺术品质下降 | 专家与受众双重验证；评价结果不单独作为优化唯一依据 |
| 性能阈值缺乏实测依据 | 门禁失真 | 阈值必须来自基线数据；未测得不得写入验收标准 |
| 自适应降级破坏语义 | 输出与配置不符 | 明确"语义锁定"边界与降级白名单；降级行为可观察 |

### 11.8 出口条件（进入 M7 / M8）

1. G5 判定为 Passed 或 Passed with Conditions。
2. 关键场景基准数据可复现，性能回归可检测。
3. 视觉评价引擎可执行，基准集与专家评审计划已就绪（M7 收口）。

---

## 12. M6：扩展体系与框架适配

### 12.1 阶段目标

建立稳定的产品扩展机制与主流前端框架集成能力，Core 保持框架无关。

### 12.2 准入条件

- G3 通过（Core API 与 Renderer Contract 稳定）。
- 允许与 M4 / M5 受控并行；不得在 Core 契约未稳定时推进 Adapter 深度集成。

### 12.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M6-01 | Extension 总体架构 | Preset / Plugin / Extension 边界、注册协议、Core 与扩展的契约 | GAQ-07-01 | M1-13 | P0 | M | planned |
| M6-02 | Preset Schema 与版本迁移 | Schema 校验、参数模型、版本迁移；**落地 ADR-IMP-015 的 preset 范围与注册策略** | GAQ-07-02 | M6-01、M1-16 | P0 | M | planned |
| M6-03 | Plugin API 与 Contract | 扩展契约（Geometry/Field/Motion/Material/Preset 注册）、开发规范、错误契约 | GAQ-07-03 | M6-01 | P0 | M | planned |
| M6-04 | Plugin 生命周期 | 安装/启用/禁用/卸载、状态与资源清理、失败回滚；现有 `plugin/registry.ts` 升级 | GAQ-07-04 | M6-03 | P0 | M | planned |
| M6-05 | Plugin 安全与隔离 | 权限模型、声明式能力、越权访问防护、隔离策略 | GAQ-07-05 | M6-03 | P1 | M | planned |
| M6-06 | Extension Registry 与依赖解析 | 发现、注册、依赖解析、冲突检测、版本兼容 | GAQ-07-06 | M6-03、M6-04 | P1 | M | planned |
| M6-07 | Preset Repository 与导入导出 | 导入/导出、分发治理；现有 `marketplace/`（含 mock API）演进或降级为 P2 | GAQ-07-07 | M6-02 | P2 | M | planned |
| M6-08 | React Adapter | 真实 Hooks/组件实现、生命周期集成、SSR 安全；**替换现有 canvas 适配函数实现**（GAP-019） | GAQ-08-02 | M1-13、M6-01 | P1 | M | planned |
| M6-09 | Vue Adapter | Composables/组件、响应式集成、生命周期 | GAQ-08-03 | M1-13、M6-01 | P1 | M | planned |
| M6-10 | Web Component Adapter | Custom Element、属性与事件、生命周期；现有 208 行实现升级 | GAQ-08-04 | M1-13 | P1 | M | planned |
| M6-11 | Adapter 生命周期与所有权 | 统一生命周期控制器、资源清理、所有权边界 | GAQ-08-05 | M6-08、M6-09、M6-10 | P0 | M | planned |
| M6-12 | 状态桥接与事件 | 框架状态订阅、响应式桥接、事件语义一致性 | GAQ-08-06 | M6-11 | P1 | M | planned |
| M6-13 | SSR / Hydration 兼容 | SSR 导入安全、Hydration 行为、跨环境兼容 | GAQ-08-07 | M6-11 | P0 | S | planned |
| M6-14 | 尺寸、DPR 与宿主适配 | 容器尺寸监听、DPR 变化、Resize 行为 | GAQ-08-08 | M6-11、M3-09 | P1 | S | planned |
| M6-15 | Adapter 性能与更新调度 | 更新批处理、避免重复初始化、调度策略 | GAQ-08-09 | M6-11 | P2 | S | planned |
| M6-16 | Auto Init 修复与治理 | 修复 `src/auto.ts` 空实现（GAP-010），接入 `adapter/auto`；明确 sideEffects 与触发条件 | GAQ-08-01 | M6-11 | P0 | S | planned |
| M6-17 | M6 测试与证据 | Extension 契约测试、Plugin 生命周期与安全测试、Adapter 集成测试、SSR 测试、一致性测试 | GAQ-08-10、GAQ-09 | M6-04、M6-05、M6-11 | P0 | M | planned |

### 12.4 关键实施要求

- Core 必须保持框架无关；框架特定逻辑不得泄漏到核心语义层（GAQ-00-01 §4.2）。
- 框架适配器不得复制 Core Runtime 或重新实现 Scene Model（GAQ-12-01 §11.3）。
- Plugin 不得绕过注册协议直接修改内部状态（GAQ-00-01 §5.2）。
- 包结构建议（`packages/core|react|vue|elements`）在 M8 决策（ADR-IMP-017），M6 期间保持单包 + 子路径导出。

### 12.5 交付物

Extension API、Preset Registry、Plugin Registry、Plugin Lifecycle Manager、Extension Diagnostics、React / Vue / Web Component Adapter、Adapter Lifecycle Controller、State Bridge、SSR Compatibility Layer、Framework Integration Examples、Adapter 一致性测试报告。

### 12.6 阶段验收（引用 GAQ-12-03 §8.8）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M6-AC-001 | Extension Contract 完整 | Contract | Extension Report |
| M6-AC-002 | Preset Schema 校验正确 | Unit + Migration | Preset Report |
| M6-AC-003 | Plugin 生命周期正确 | Integration | Plugin Lifecycle |
| M6-AC-004 | Plugin 权限边界正确 | Security Test | Security Report |
| M6-AC-005 | Plugin 依赖冲突可检测 | Unit | Dependency Report |
| M6-AC-006 | React Adapter 生命周期正确 | Integration | React Report |
| M6-AC-007 | Vue Adapter 响应式集成正确 | Integration | Vue Report |
| M6-AC-008 | Web Component 接口正确 | Browser Test | WCE Report |
| M6-AC-009 | SSR / Hydration 安全 | Integration | SSR Report |
| M6-AC-010 | 资源所有权与清理一致 | Reliability | Adapter Lifecycle Report |

**G6 通过条件**：扩展能力不绕过 Core 必要契约；Plugin 加载与卸载具备可靠生命周期；Adapter 不破坏 Core 生命周期与资源所有权；SSR 环境不产生不必要的浏览器运行时副作用；安全权限与兼容性问题完成必要验证。

### 12.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| Adapter 重复实现核心逻辑 | 维护成本上升 | 统一 Core API；Adapter 仅做桥接，禁止复制领域逻辑 |
| Plugin 权限边界失效 | 安全风险 | 声明式权限 + 越权测试；安全类缺陷不得豁免 |
| 与 M4/M5 并行导致契约漂移 | 返工 | 契约先行（GAQ-12-02 §9.3）；Core API 变更需影响分析 |
| Marketplace 范围膨胀 | 交付延迟 | 列为 P2，不进入关键路径；必要时 Defer 并记录风险 |

### 12.8 出口条件（进入 M7 / M8）

1. G6 判定为 Passed 或 Passed with Conditions。
2. Core 可独立使用，Adapter 可独立安装且不改变核心语义。
3. Extension API 版本治理规则已建立。

---

## 13. M7：测试体系与视觉质量验证

### 13.1 阶段目标

建立覆盖功能、语义、渲染、性能、可靠性与视觉感知的质量证据体系，使关键架构能力具备可重复执行的验证方式。

### 13.2 准入条件

- M1～M6 对应 Gate 已通过或附条件通过。
- 测试平台基础设施（M0-06、M0-13）已可用。

### 13.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M7-01 | 测试治理基线 | 测试分层、命名与编号、Fixture 治理、测试数据版本、测试环境矩阵 | GAQ-09-01 | M0-06 | P0 | M | planned |
| M7-02 | 领域单元测试 | 六层领域不变量、确定性（Property-based）、边界与异常路径 | GAQ-09-02 | M7-01、M1-17 | P0 | L | planned |
| M7-03 | Pipeline 契约与集成测试 | Stage 契约、DAG 执行、增量等价性、执行模式一致性、取消与错误 | GAQ-09-03 | M7-01、M1-17 | P0 | M | planned |
| M7-04 | Scene / Snapshot / Transaction 测试 | 结构合法性、不可变性、事务原子性、Diff 与失效、Transform 数值 | GAQ-09-04 | M7-01、M2-10 | P0 | M | planned |
| M7-05 | Render Graph 与 Renderer 一致性测试 | Graph 验证、Pass 执行、跨后端 Conformance、输出与色彩契约 | GAQ-09-05 | M7-01、M3-11 | P0 | L | planned |
| M7-06 | Worker 与并发测试 | 竞态、取消、超时、重试幂等、崩溃恢复、资源所有权 | GAQ-09-06 | M7-01、M4-10 | P0 | M | planned |
| M7-07 | 视觉回归体系 | Golden Image Store、Visual Comparator、容差策略、更新审批；**替换当前无图像比较的 `visual-regression.test.ts`**（GAP-016） | GAQ-09-07 | M7-01、M3-11 | P0 | L | planned |
| M7-08 | 性能基准与回归 | Benchmark Suite、基线与回归判定、压力与稳定性验证 | GAQ-09-08 | M5-10 | P0 | M | planned |
| M7-09 | 兼容性与跨环境测试 | 浏览器矩阵、DPR、屏幕尺寸、Reduced Motion、SSR、GPU 能力等级、无 WebGPU / 无 OffscreenCanvas | GAQ-09-09 | M7-01、M3-11、M4-06 | P0 | M | planned |
| M7-10 | 视觉质量基准与专家评审 | 基准集、评价模型独立验证、专家评审协议与记录 | GAQ-11-10 | M5-08、M5-09 | P1 | M | planned |
| M7-11 | 自动化门禁与缺陷治理 | CI 质量门禁、缺陷分级与阻断、豁免治理、测试自动化 | GAQ-09-10、GAQ-12-03 §9、§10 | M0-13、M7-02～M7-09 | P0 | M | planned |
| M7-12 | 质量证据库 | Evidence Registry、Hash 校验、来源追踪、保留期限、失效重验 | GAQ-12-03 §6 | M7-11 | P0 | M | planned |

### 13.4 关键实施要求

测试体系必须覆盖（GAQ-12-01 §12.3）：Unit、Contract、Integration、System、Visual Regression、Performance、Stress、Reliability、Cross-browser、Cross-renderer、Benchmark Validation。

- 核心状态机必须覆盖正常路径、异常路径与终态。
- 资源管理必须覆盖创建、使用、释放与异常恢复。
- 并发功能必须覆盖竞态与取消场景。
- 增量执行必须与完整执行进行语义一致性验证。
- 视觉评价必须覆盖正常输入、边界输入与代表性作品。
- 禁止未经审批覆盖 Golden Image；禁止通过修改测试阈值掩盖真实回归（GAQ-12-03 §20）。

### 13.5 交付物

Test Platform、Fixture Registry、Golden Image Store、Visual Comparator、Performance Benchmark Suite、Quality Evidence Store、Visual Evaluation Engine（完整）、Expert Review Protocol、Benchmark Dataset、Validation Report、Defect Register。

### 13.6 阶段验收（引用 GAQ-12-03 §8.9）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M7-AC-001 | 核心测试分层完整 | Inspection | Test Architecture |
| M7-AC-002 | 核心领域单元测试覆盖 | Test | Unit Report |
| M7-AC-003 | Semantic Pipeline 集成验证 | Test | Pipeline Report |
| M7-AC-004 | Scene 与 Render Graph 验证 | Test | Graph Report |
| M7-AC-005 | Renderer Conformance 验证 | Test | Conformance Report |
| M7-AC-006 | Worker 并发与可靠性验证 | Stress + Reliability | Worker Report |
| M7-AC-007 | 视觉回归基准建立 | Visual Test | Golden Report |
| M7-AC-008 | 性能基准与回归机制建立 | Benchmark | Performance Report |
| M7-AC-009 | 代表性视觉质量基准建立 | Expert Review | Expert Review Record |
| M7-AC-010 | 缺陷与风险完成分级处理 | Review | Defect Register |

**M7 通过条件**：核心质量测试可持续执行；关键场景具备稳定测试数据；视觉回归结果可追踪与审查；性能回归具备基线与判定规则；高风险缺陷得到处理或正式评估；所有重要测试的实际执行状态有记录。

> M7 不新增独立 Gate 编号，其成果作为 G7 的发布前置条件（GAQ-12-03 §8.1）。视觉质量评价平台可分阶段交付，不作为核心引擎首个可运行版本的强制前置条件（GAQ-12-01 §12.5）。

### 13.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| 浏览器测试环境不稳定导致 Flaky | 门禁失真 | 隔离 Flaky（Quarantined，不计 Passed）；固定环境与重试策略；不以 Flaky 通过门禁 |
| Golden Image 被随意更新 | 视觉回归失效 | 更新需审批与记录；原始证据不可覆盖 |
| 测试覆盖率高但关键 P0 缺失 | 质量假象 | 覆盖率必须明确分母与范围；P0 验收条件单独核查（GAQ-12-03 §15.3） |
| 视觉评价与专家评审成本高 | 交付延迟 | 分批建立基准集；先覆盖代表性作品 |

### 13.8 出口条件（进入 M8）

1. M7 通过条件满足；G7 前置条件齐备。
2. 缺陷登记中无未处理的 Critical；High 缺陷已正式评估。
3. 质量证据库可独立生成阶段验收报告。

---

## 14. M8：产品化与正式发布

### 14.1 阶段目标

将经过验证的引擎转化为可安装、可使用、可维护的正式 NPM 产品。

### 14.2 准入条件

- M5、M6、M7 通过；G7 前置条件齐备。
- ADR-IMP-017（包结构）已决策。

### 14.3 工作包

| WP ID | 工作包 | 关键内容 | 规范关联 | 依赖 | 优先级 | 规模 | 状态 |
|---|---|---|---|---|---|---|---|
| M8-01 | 产品工程基线 | 工程结构、Package 边界、依赖治理（按 ADR-IMP-017 决定是否迁移 Monorepo） | GAQ-10-01、GAQ-10-02 | M6-11 | P0 | M | planned |
| M8-02 | 构建系统与产物治理 | 多入口构建、产物清单、treeshake、source map、`styles.css` 决策（补齐或移除导出） | GAQ-10-03 | M8-01 | P0 | M | planned |
| M8-03 | 类型体系与 API 声明 | 类型完整性、声明文件、类型测试、导出类型一致性 | GAQ-10-04 | M8-02 | P0 | M | planned |
| M8-04 | 公共 API 与兼容性治理 | 导出策略、API Diff、兼容性策略、弃用流程 | GAQ-10-05、GAQ-13-04、GAQ-13-09 | M8-03 | P0 | M | planned |
| M8-05 | 依赖安全、许可证与供应链 | 依赖审计、许可证审计、SBOM、供应链安全 | GAQ-10-06 | M8-01 | P0 | M | planned |
| M8-06 | 文档体系与示例工程 | README、API Reference、开发者文档、示例工程、文档与 API 一致性校验 | GAQ-10-07 | M8-04 | P0 | M | planned |
| M8-07 | CI/CD 与质量门禁 | 流水线、门禁策略、产物归档、失败处理 | GAQ-10-08 | M0-13、M7-11 | P0 | M | planned |
| M8-08 | 版本管理与发布流程 | SemVer、Changelog、发布审批、发布回退方案 | GAQ-10-09 | M8-04、M8-07 | P0 | M | planned |
| M8-09 | NPM 发布与包完整性 | Tarball 审查、Consumer 测试（workspace 外部）、Registry 发布后验证 | GAQ-10-10 | M8-02、M8-05、M8-08 | P0 | M | planned |
| M8-10 | 架构基线冻结与演进治理 | 基线冻结、后续演进流程、兼容性矩阵与迁移规范落地 | GAQ-13-02、GAQ-13-06、GAQ-13-10 | M8-09 | P1 | M | planned |

### 14.4 官方交付包（目标）

- `@regalpine/generative-art`
- `@regalpine/generative-art-react`
- `@regalpine/generative-art-vue`
- `@regalpine/generative-art-elements`

> 是否拆分为多包由 ADR-IMP-017 决定；若保持单包，需提供等价子路径导出并明确文档。

### 14.5 交付物

Monorepo 或等价结构、Package Metadata、Build Artifacts、Type Declarations、Public API Documentation、Developer Documentation、Examples、CI/CD Workflows、Changelog、Release Manifest、NPM Tarballs、Consumer Test Reports、Security and License Reports、SBOM、架构基线冻结记录。

### 14.6 阶段验收（引用 GAQ-12-03 §8.10）

| AC ID | 验收内容 | 方法 | 必要证据 |
|---|---|---|---|
| M8-AC-001 | Monorepo / 包结构符合治理要求 | Inspection | Repository Report |
| M8-AC-002 | 所有官方 Package 构建正确 | Build | Build Report |
| M8-AC-003 | Type Declaration 完整 | Type Test | Declaration Report |
| M8-AC-004 | Public API 与兼容性符合要求 | API Review | API Diff |
| M8-AC-005 | 文档与示例工程完整 | Inspection + Test | Documentation Report |
| M8-AC-006 | CI/CD 门禁可执行 | Demonstration | CI Report |
| M8-AC-007 | 依赖安全与许可证审计完成 | Security + Inspection | Audit Report |
| M8-AC-008 | NPM Tarball 完整性验证 | Consumer Test | Tarball Report |
| M8-AC-009 | 独立安装与消费验证通过 | E2E | Consumer Report |
| M8-AC-010 | Release Manifest 完整 | Inspection | Release Manifest |
| M8-AC-011 | 发布审批与版本决策完成 | Review | Release Approval |
| M8-AC-012 | 发布后 Registry 验证完成 | Demonstration | Post-release Report |

**G7 通过条件**：所有正式发布 Package 均可独立安装与消费；公开 API 与类型声明与实际产物一致；依赖安全、许可证与包完整性检查满足发布政策；CI/CD 关键门禁有效；文档与实际发布版本一致；所有阻断发布的风险已解决；Release Manifest 与审批记录完整。

### 14.7 阶段风险与回退

| 风险 | 影响 | 缓解 / 回退 |
|---|---|---|
| 发布产物与源码/声明不一致 | 消费者故障 | Tarball 审查 + 外部 Consumer 测试；不一致不得发布 |
| Monorepo 迁移破坏现有使用者 | 兼容性破坏 | 若迁移，必须提供兼容层与迁移指南（GAQ-13-09）；否则保持单包 |
| 依赖安全或许可证问题 | 发布阻断 | 发布前审计；高危漏洞不得豁免 |
| 发布失败需回退 | 线上影响 | 预置回退方案（unpublish/dist-tag 策略）、发布演练 |

### 14.8 出口条件（发布）

1. G7 判定为 Passed。
2. Release Manifest、审批记录、证据索引完整。
3. 发布后 Registry 验证完成，架构基线冻结记录建立。

---

## 15. 跨阶段质量与证据要求

### 15.1 测试分层（全程适用）

| 层级 | 对象 | 引入阶段 |
|---|---|---|
| Static | 类型、lint、依赖规则、架构依赖方向 | M0 |
| Unit | 领域算法、不变量、确定性 | M0 起步，M7 收口 |
| Contract | Stage / Scene / Renderer / Plugin / Adapter 契约 | M1 起 |
| Integration | Pipeline、Scene↔Graph、Runtime↔Renderer | M1～M4 |
| System / E2E | 配置 → 语义 → Scene → Graph → 渲染输出 | M1 起 |
| Browser | Canvas2D / WebGL / WebGPU / OffscreenCanvas / WCE | M3 起 |
| Visual Regression | Golden Image 与容差比较 | M3 起步，M7 收口 |
| Performance / Stress / Reliability | 基准、压力、恢复 | M5、M7 |
| Compatibility | 浏览器、DPR、Reduced Motion、SSR、GPU 等级 | M6、M7 |
| Security | Plugin 权限、依赖与供应链 | M6、M8 |

### 15.2 证据要求（GAQ-12-03 §6）

- 每项验收结论必须绑定：被验证对象、执行者、Commit、构建产物、环境、时间、结果、完整性。
- 原始证据（Raw）与衍生报告（Derived）分离，原始证据不得被覆盖。
- 证据需支持 Hash 校验与保留期限；失效后必须重新验证。
- 证据类型至少覆盖：Test Report、Build Report、Type Check Report、Static Analysis、Benchmark Report、Visual Report、Screenshot、API Diff、Dependency Audit、License Report、SBOM、Artifact Hash、Review Record、ADR Record、Release Manifest。

### 15.3 全程禁止事项（合并 GAQ-00/12/13）

1. 禁止把任务完成状态视为验收通过。
2. 禁止把未执行测试标记为通过。
3. 禁止没有证据就批准阶段门禁。
4. 禁止用综合评分掩盖严重缺陷。
5. 禁止将 Waiver 当作正常通过。
6. 禁止删除历史失败证据。
7. 禁止通过修改阈值掩盖真实回归。
8. 禁止未经审批覆盖 Golden Image。
9. 禁止将未经验证的性能估计当作实测结果。
10. 禁止将局部测试结果外推为完整系统通过。
11. 禁止忽略浏览器、GPU 与 Worker 环境差异。
12. 禁止让实现者单独批准高风险验收。
13. 禁止因进度压力绕过关键安全门禁。
14. 禁止将架构文档存在视为架构已经实现。
15. 禁止将 Proposed 规范解释为已 Verified 或 Accepted。
16. 禁止根据规范文档、目录名称或接口声明推断运行时能力已实现。
17. 禁止在未完成迁移分析时直接删除旧模块。
18. 禁止通过修改目标基线掩盖实现偏差。

---

## 16. 风险登记（Risk Register 初稿）

依据 GAQ-12-04 §3 的 RiskRecord 模型。状态均为 `open`；责任主体待 M0-11 指定。

| Risk ID | 风险 | 概率 | 影响 | 等级 | 缓解措施 | 回退策略 | 关联阶段 |
|---|---|---|---|---|---|---|---|
| RSK-IMP-001 | 现有代码与规范差距较大，重构范围超预期 | 高 | 高 | Critical | M0 先完成审计与 Gap 登记；M1 采用过渡适配层分批迁移 | 缩小首批迁移 preset 范围，保留 legacy 路径 | M0～M1 |
| RSK-IMP-002 | 六层定义冲突未及时冻结导致返工 | 中 | 高 | High | M0 强制完成 ADR-IMP-009～012 | 冻结最小契约，争议项延后 | M0～M1 |
| RSK-IMP-003 | Runtime 职责继续膨胀 | 中 | 高 | High | 明确模块边界与依赖方向检查；契约先行 | 拆分 Runtime 职责并回迁到领域层 | M1 |
| RSK-IMP-004 | Scene 与 Render Graph 职责混淆 | 中 | 高 | High | 强制编译边界 + 静态规则守护 | 回退到全量编译，暂停增量 | M2 |
| RSK-IMP-005 | 多 Renderer 行为差异导致一致性不达标 | 高 | 高 | High | 先建 Conformance Suite 与容差，再优化后端 | 降低后端承诺范围，如实报告能力 | M3 |
| RSK-IMP-006 | WebGPU / OffscreenCanvas 运行环境受限 | 高 | 中 | Medium | 明确不可用路径与如实能力报告 | 以 Canvas2D / WebGL 为发布基线 | M3～M4 |
| RSK-IMP-007 | Worker 引入并发与所有权风险 | 中 | 高 | High | 先定义任务模型、协议与所有权，再扩大使用 | 关闭 Worker 路径，回退主线程执行 | M4 |
| RSK-IMP-008 | GPU 资源泄漏导致稳定性下降 | 中 | 高 | High | 统一资源生命周期 + 压力测试 + 回收证据 | 禁用相关后端路径并发布修复 | M3～M4 |
| RSK-IMP-009 | 性能优化过早，掩盖架构错误 | 中 | 中 | Medium | 先建 Benchmark 与预算；架构缺陷优先 | 暂停优化，回到正确性工作 | M5 |
| RSK-IMP-010 | Adapter 重复实现核心逻辑 | 中 | 中 | Medium | 统一 Core API；Adapter 仅桥接 | 回退到 Core-only 使用方式 | M6 |
| RSK-IMP-011 | 视觉评价主观偏差导致错误优化 | 中 | 中 | Medium | 专家与受众双重验证；评价不单独作为优化依据 | 暂停自动建议，仅保留诊断 | M5、M7 |
| RSK-IMP-012 | 规范体系过度扩展导致交付延迟 | 高 | 中 | High | 范围控制与变更治理；非关键规范延后冻结 | 采用分批冻结，缩小首版范围 | 全程 |
| RSK-IMP-013 | 测试环境（浏览器）不可用或不稳定 | 中 | 高 | High | M0 建立分层；固定环境与隔离 Flaky | 以 node 层测试为最低门禁，浏览器测试延后 | M0、M3、M7 |
| RSK-IMP-014 | 依赖安装/工具链问题阻塞基线 | 中 | 中 | Medium | 固定 Node 版本与 lockfile；CI 复现 | 记录 Blocked，不伪造基线 | M0 |
| RSK-IMP-015 | 发布产物与声明不一致（如 `styles.css`、`./auto`） | 高 | 高 | High | M0 修复 + Tarball 审查 + Consumer 测试 | 移除未实现导出，回退到安全子集 | M0、M8 |
| RSK-IMP-016 | 阶段并行导致契约漂移 | 中 | 中 | Medium | 契约先行 + 变更影响分析 | 暂停并行，回到串行 | M4～M7 |

---

## 17. 变更控制与范围管理

依据 GAQ-12-01 §17 与 GAQ-12-04 §10/§11。

### 17.1 变更类型

Architecture Change、Contract Change、Scope Change、Implementation Change、Quality Gate Change、Release Scope Change。

### 17.2 变更必须说明

1. 为什么需要变更；2. 影响哪些规范；3. 影响哪些模块；4. 是否改变公共 API；5. 是否影响数据结构；6. 是否影响已有测试；7. 是否影响阶段依赖；8. 是否引入新风险；9. 是否需要迁移；10. 是否需要重新验收。

### 17.3 范围控制

新需求仅在满足以下条件之一时纳入当前阶段：修复明确缺陷、满足阶段验收、解决关键架构风险、满足正式发布要求、解除关键依赖阻塞。其他进入后续 Backlog（GAQ-12-01 §17.3）。

### 17.4 Gate 重新开启

出现以下情况时原 Gate 必须重新评估：关键代码结构性变化、关键公共契约变化、依赖版本重大变化、发现新的 Critical/High 缺陷、关键证据被撤销或失效、后续阶段发现前置阶段系统性缺陷（GAQ-12-03 §11.3）。重新评估范围通过变更影响分析确定，不默认全量回归。

---

## 18. 进度与完成度监控

依据 GAQ-12-05 与 GAQ-12-06。

### 18.1 进度报告最小内容

Phase Status、Work Package Status、Completed Tasks、Blocked Tasks、Verification Status、Open Defects、Risk Status、Gate Status、Next Milestone。

### 18.2 进度计算原则

- 不得仅按任务数量或代码量计算总体完成度（GAQ-12-01 §18.2）。
- 综合考虑：工作包权重、关键路径、验收结果、风险状态、验证证据。
- 已实现但未验证的工作包不得计入完整交付。
- 状态与进度必须分离；Implemented / Verified / Accepted 严格区分（GAQ-12-05 §2.3）。

### 18.3 监控指标（用于识别工程系统问题，不用于评价个人）

Work Package Completion、Task Cycle Time、Blocked Time、Dependency Resolution Time、Reopen Rate、Verification Pass Rate、Acceptance Rate、Escaped Defect Rate、Scope Change Rate；追踪完整性指标包括 Requirement Traceability、Criterion Coverage、Evidence Coverage、Verification Completion、Gate Readiness、Waiver Ratio、Rework Rate、Evidence Validity（GAQ-12-03 §15.3）。

### 18.4 阶段交付报告结构

```text
Phase Delivery Report
├── Phase Scope
├── Architecture Changes
├── Implemented Work Packages
├── Test Results
├── Quality Evidence
├── Known Defects
├── Risk Assessment
├── Deferred Items
├── Gate Decision
└── Next Phase Readiness
```

### 18.5 项目完成度（最终验收，M8 收口）

依据 GAQ-12-06：完成度为多维结构（架构完整性、核心能力覆盖、规范符合性、测试与质量、技术债务、产品工程），需区分"实现完成 / 验证完成 / 验收完成"，并给出置信度；**不得以单一加权分数替代质量门禁**。

---

## 19. Iteration 0：立即可执行任务

以下任务在 M0 准入满足后即可启动，可直接转换为 GitHub Issue（模板见 GAQ-12-02 §11.2）。

| Task ID | 任务 | 类型 | WP | 优先级 | 规模 | 完成判定 |
|---|---|---|---|---|---|---|
| T0-01 | 安装依赖并记录环境（Node/npm 版本、lockfile 状态） | build | M0-05 | P0 | XS | 环境记录归档，命令可复现 |
| T0-02 | 执行 `npm run typecheck` 并归档真实结果 | build | M0-05 | P0 | S | Type Check Report（含错误清单） |
| T0-03 | 执行 `npm run lint` 与 `format:check` 并归档结果 | build | M0-05 | P0 | S | Static Analysis Report |
| T0-04 | 执行 `npm run test` 并归档真实结果（区分 Passed/Failed/Skipped） | testing | M0-06 | P0 | S | Test Baseline Report |
| T0-05 | 执行 `npm run build` 并核对 `dist/` 与 `package.json exports` 一致性 | build | M0-04 | P0 | S | Build Report + 产物清单差异表 |
| T0-06 | 修复 `exports` 中 `./styles.css` 声明（补产物或移除声明） | build | M0-04 | P0 | S | 导出与产物一致，Consumer 校验通过 |
| T0-07 | 修复 `src/auto.ts` 空实现（接入 `adapter/auto` 或移除入口） | implementation | M0-04 / M6-16 | P0 | S | 入口行为与声明一致 |
| T0-08 | 补 LICENSE 文件、修正 `repository`/`author`、统一 version 与 CHANGELOG | release | M0-04、M0-10 | P1 | S | 包元数据一致且可发布 |
| T0-09 | 产出 Module Inventory 与职责说明（含未接入模块标注） | architecture | M0-01 | P0 | M | Module Inventory 文档 |
| T0-10 | 生成模块依赖图并检测循环依赖 | analysis | M0-02 | P0 | S | Dependency Graph + 循环检测结果 |
| T0-11 | 导出符号清单与"声明 vs 实现"差异表 | analysis | M0-03 | P0 | M | Public API Inventory + API Audit |
| T0-12 | 将第 2.3/2.4 章转为受版本管理的 Capability Matrix 与 Gap Register | architecture | M0-07 | P0 | M | 两份登记表入库并绑定 Commit |
| T0-13 | 建立规范索引与重命名映射（含 GAQ-10-05 重复文件处理） | documentation | M0-09 | P1 | M | `docs/specs/` 索引 + 映射表 |
| T0-14 | 校正 README 指标与引用（preset 数、测试数、API_REFERENCE） | documentation | M0-10 | P1 | S | README 与实际一致 |
| T0-15 | 完成 ADR-IMP-009～013 的决策记录（六层定义、Field/Layout/Color、Gate 映射） | architecture | M0-08 | P0 | M | ADR 文档 + 规范修订提案 |
| T0-16 | 建立 Issue 模板、标签体系与 WP/Task 追踪表 | documentation | M0-12 | P1 | S | 模板与标签可用 |
| T0-17 | 建立最小 CI（install → typecheck → lint → test → build） | build | M0-13 | P1 | M | CI 报告可归档 |
| T0-18 | 明确 `visual-regression.test.ts` 的真实语义并重命名或补齐能力 | testing | M0-06 / M7-07 | P1 | S | 命名与能力一致 |

> 上述任务的完成状态必须依据实际执行证据更新；未执行不得标记为完成（GAQ-12-03 §5.4）。

---

## 附录 A：规范索引（文件映射）

当前 `docs/` 下共 111 个规范文件，命名不规范且存在重复。M0-09 需建立 `docs/specs/GAQ-XX-YY-<slug>.md` 规范索引；下表为现状映射（`writing-block` 简写为 `wb`）。

| 系列 | 编号 → 文件 |
|---|---|
| GAQ-00 | 00-01 → `wb.md` |
| GAQ-01 | 01-01 → `wb (1)`、01-02 → `wb (2)`、01-03 → `wb (3)`、01-04 → `wb (4)`、01-05 → `wb (5)`、01-06 → `wb (6)`、01-07 → `wb (7)` |
| GAQ-02 | 02-01 → `wb (8)`、02-02 → `wb (9)`、02-03 → `wb (10)`、02-04 → `wb (11)`、02-05 → `wb (12)`、02-06 → `wb (13)` |
| GAQ-03 | 03-01 → `wb (14)`、03-02 → `wb (15)`、03-03 → `wb (16)`、03-04 → `wb (17)`、03-05 → `wb (18)`、03-06 → `wb (19)` |
| GAQ-04 | 04-01 → `wb (20)`、04-02 → `wb (21)`、04-03 → `wb (22)`、04-04 → `wb (23)`、04-05 → `wb (24)`、04-06 → `wb (25)`、04-07 → `wb (26)`、04-08 → `wb (27)`、04-09 → `wb (28)`、04-10 → `wb (29)`、04-11 → `wb (30)` |
| GAQ-05 | 05-01 → `wb (31)`、05-02 → `wb (32)`、05-03 → `wb (33)`、05-04 → `wb (34)`、05-05 → `wb (35)`、05-06 → `wb (36)`、05-07 → `wb (37)`、05-08 → `wb (38)` |
| GAQ-06 | 06-01 → `wb (39)`、06-02 → `wb (40)`、06-03 → `wb (41)`、06-04 → `wb (42)`、06-05 → `wb (43)`、06-06 → `wb (44)` |
| GAQ-07 | 07-01 → `wb (45)`、07-02 → `wb (46)`、07-03 → `wb (47)`、07-04 → `wb (48)`、07-05 → `wb (49)`、07-06 → `wb (50)`、07-07 → `wb (51)` |
| GAQ-08 | 08-01 → `wb (52)`、08-02 → `wb (53)`、08-03 → `wb (54)`、08-04 → `wb (55)`、08-05 → `wb (56)`、08-06 → `wb (57)`、08-07 → `wb (58)`、08-08 → `wb (59)`、08-09 → `wb (60)`、08-10 → `wb (61)` |
| GAQ-09 | 09-01 → `wb (62)`、09-02 → `wb (63)`、09-03 → `wb (64)`、09-04 → `wb (65)`、09-05 → `wb (66)`、09-06 → `wb (67)`、09-07 → `wb (68)`、09-08 → `wb (69)`、09-09 → `wb (70)`、09-10 → `wb (71)` |
| GAQ-10 | 10-01 → `wb (72)`、10-02 → `wb (73)`、10-03 → `wb (74)`、10-04 → `wb (75)`、10-05 → `wb (76)` **与** `wb (77)`（重复）、10-06 → `wb (78)`、10-07 → `wb (79)`、10-08 → `wb (80)`、10-09 → `wb (81)`、10-10 → `wb (82)` |
| GAQ-11 | 11-01 → `wb (83)`、11-02 → `wb (84)`、11-03 → `wb (85)`、11-04 → `wb (86)`、11-05 → `wb (87)`、11-06 → `wb (88)`、11-07 → `wb (89)`、11-08 → `wb (90)`、11-09 → `wb (91)`、11-10 → `wb (92)` |
| GAQ-12 | 12-01 → `wb (93)`、12-02 → `wb (94)`、12-03 → `wb (95)`、12-04 → `wb (96)`、12-05 → `wb (97)`、12-06 → `wb (98)` |
| GAQ-13 | 13-01 → `wb (99)`、13-02 → `wb (100)`、13-03 → `wb - 2026-12-09T202310.169`、13-04 → `wb - 2026-12-09T202644.253`、13-05 → `wb - 2026-12-09T203050.103`、13-06 → `wb - 2026-12-09T203453.655`、13-07 → `wb - 2026-12-09T203651.688`、13-08 → `wb - 2026-12-09T203858.805`、13-09 → `wb - 2026-12-09T204123.587`、13-10 → `wb - 2026-12-09T204511.372` |

**索引待处理事项**：

1. `wb (76)` 与 `wb (77)` 均为 GAQ-10-05，需去重并确认差异。
2. GAQ-13-02 §19 所列后续规范名称与实际文件标题不一致（如 13-05 实际为"数据模型、序列化与 Schema 迁移规范"），需在 M0-09 校正。
3. 全部规范状态为 `Proposed`，需按 ADR-IMP-019 分批评审冻结。

---

## 附录 B：Work Package 总表

| 阶段 | WP 数量 | WP ID 范围 | Gate | 关键路径 |
|---|---|---|---|---|
| M0 | 14 | M0-01 ～ M0-14 | G0 | 是 |
| M1 | 17 | M1-01 ～ M1-17 | G1 | 是 |
| M2 | 10 | M2-01 ～ M2-10 | G2 | 是 |
| M3 | 11 | M3-01 ～ M3-11 | G3 | 是 |
| M4 | 10 | M4-01 ～ M4-10 | G4 | 是 |
| M5 | 10 | M5-01 ～ M5-10 | G5 | 是 |
| M6 | 17 | M6-01 ～ M6-17 | G6 | 否（受控并行） |
| M7 | 12 | M7-01 ～ M7-12 | G6 补充 + G7 前置 | 是 |
| M8 | 10 | M8-01 ～ M8-10 | G7 | 是 |
| **合计** | **111** | — | G0～G7 | 关键路径：M0→M1→M2→M3→M4→M5→M7→M8 |

> WP 数量仅用于结构完整性核对，**不作为进度或价值指标**（GAQ-12-02 §15.3）。

---

## 附录 C：术语与状态速查

| 术语 | 含义 |
|---|---|
| Phase / Workstream / Work Package / Task | 阶段 / 专业方向 / 可独立验收交付单元 / 可执行任务 |
| Implemented / Verified / Accepted | 已实现 / 已通过规定验证 / 已通过正式验收（三者严格区分） |
| A0～A5 | 阶段成熟度：未开始 → 设计完成 → 基础实现 → 核心验证 → 集成回归 → 阶段验收 |
| G0～G7 | 质量门禁：工程基线 / 核心语义 / Scene & Graph / Renderer / Worker & 资源 / 性能与质量 / 扩展与适配 / 发布就绪 |
| P0～P3 | 优先级：关键路径或重大正确性 / 阶段主要交付 / 增强 / 未来扩展 |
| XS/S/M/L/XL | 相对规模；XL 不得直接进入 Ready |
| E0～E6 | 证据等级：未验证 / 声明 / 静态核实 / 构建核实 / 运行核实 / 集成核实 / 验收核实 |
| Gap | 目标架构与实际实现之间的差异（GAQ-13-02） |
| Waiver | 对明确验收条件的有限受控例外；Waived ≠ Passed |
| Spike | 验证关键假设的技术探索，不等同于功能交付 |
| Baseline | 架构基线：target / current / accepted / historical 四类 |

---

## 附录 D：本计划的冻结建议

建议在 M0 评审时冻结以下内容：

1. 阶段划分：M0～M8；关键路径：M0→M1→M2→M3→M4→M5→M7→M8；M6 受控并行。
2. 工作分解：Program → Phase → Workstream → Work Package → Task。
3. 门禁体系：采用 GAQ-12-03 的 G0～G7 与阶段映射（ADR-IMP-013）。
4. 状态与成熟度：WP/Task 状态集、A0～A5、验收状态集。
5. 证据原则：Evidence First、原始证据不可覆盖、证据绑定版本与环境。
6. 优先级与规模：P0～P3、XS～XL；XL 不得直接进入 Ready。
7. 范围控制与变更治理规则。
8. 第 3 章 ADR 清单作为 M1 准入前置。

**当前状态：Proposed。** 本计划不代表任何阶段已实现、已验证或已验收；第 2 章现状结论的证据等级为 E1～E2，运行与集成证据需在 M0 基线建立后补齐。

---

**文档编号：GAQ-12-PLAN-01**
**版本：V1.0**
**状态：Proposed（待评审冻结）**
