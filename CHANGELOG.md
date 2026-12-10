# Changelog

All notable changes to `@regalpine/generative-art` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **版本口径声明**（2026-12-10，M0 / B-3 提交2；闭合 GAP-018、GAP-038）
>
> 本包**从未发布到 npm registry**：`npm view @regalpine/generative-art versions` 返回 `E404`
> （取证 `docs/baseline/2026-12-09/00-npm-publish-status.md` §2）。因此本文下方的 `[2.0.0]` 与
> `[1.0.0]` 两节记录的是**设计里程碑声明，不是发布历史** —— 其中列出的能力（WebGPU、Worker、
> 后期处理、Marketplace 等）在 M0 期间**没有浏览器侧运行证据**，能力现状一律以
> `docs/registers/capability-matrix.md` 的判定为准。首个真实版本号取 `0.1.0`，与 `package.json`
> 一致。历史节原文保留不删，是为了不销毁既有开发记录；但任何人不得据此判断发布序列或成熟度。

---

## [Unreleased] — M4 Worker 与资源治理（端到端最小垂直切片 · node 内核层，尚未发布）

> 本切片为 GAP-014 补上「**Worker 任务模型、版本化协议、池化调度、取消/超时/重试/恢复语义、
> 隔离与 node 层 conformance**」的可运行 node 内核层：以**可注入抽象 transport**（进程内假 handle）
> 承载全部执行语义，使生命周期/调度/并发/背压/取消/重试/恢复/隔离在纯 node 逻辑下可单测/契约测。
> **零触碰**既有公共导出面（`protocol.ts`/`manager.ts`/`src/index.ts`/runtime/renderer）与 CI 门禁；
> 全部新增落既有 `src/worker/`（含 `src/worker/conformance/`），纯增不改既有文件、不出口 `src/index.ts`
> （167 快照不变）。真实浏览器 Worker/OffscreenCanvas 卸载（M4-05/06/07/09）依 GAP-030 序列化前置与
> 浏览器 E4 明确延后,故 GAP-014 仅 `identified → in-progress`,不 resolved。

### Added

- Worker Task Model / Lifecycle State Machine `src/worker/task.ts`（M4-01）：`WorkerTaskKind`
  （`compute`/`render`,`render` 本批 `isDispatchable:false`）、`WorkerTaskState` 8 态 +
  `TASK_TRANSITIONS` 穷举合法迁移 + `assertTaskTransition`、3 档 `WorkerTaskPriority`、
  `createTask`/`advanceTask`/`retryTask`（不可变 record,单调 `seq` 计数器,无 `Date.now()`）、
  `DispatchMode`（`sync`/`worker`/`auto`,注释登记 PLAN §10.2↔code `ExecutionMode` 偏差）。
- 版本化协议封套 + 所有权记账 `src/worker/envelope.ts`（M4-02）：`WORKER_PROTOCOL_VERSION=1`、
  `ProtocolEnvelope`、`validateEnvelope`（不抛错,返回 `VERSION_UNSUPPORTED`/`UNKNOWN_KIND`/
  `CLONABLE_VIOLATION`/`MALFORMED` 结构化诊断,直面 GAP-030 拒绝闭包/函数载荷）、`makeEnvelope`、
  `createOwnershipLedger`（AC-006 Transferable 所有权的纯逻辑等价:DOUBLE_USE/DETACHED 检测）。
- 抽象 Transport 接缝 `src/worker/transport.ts`（M4-01/03）：`WorkerHandle`/`WorkerTransport`
  纯接口/类型,无浏览器全局,假实现仅存在于测试。
- 有界优先级调度器 `src/worker/scheduler.ts`（M4-03）：`createScheduler({maxConcurrency,maxPending})`
  按 `(priority,seq)` 排序,队列满 `enqueue` 返回 false（背压 `POOL_OVERFLOW`,不无界增长）,
  纯确定性、不持定时器/handle。
- Worker Pool 编排 `src/worker/pool.ts`（M4-03/04）：`createWorkerPool` 承载 submit→dispatch→
  await→retry→finish,取消复用 `AbortSignal`、超时走注入时钟（deadline→expired,迟到回包丢弃）、
  幂等重试（仅 `idempotent && reason∈{WORKER_CRASHED,TIMEOUT} && attempt<maxAttempts`）、
  崩溃恢复隔离（`Map<instanceId,Set<taskId>>`,只 reject 崩溃 handle 的在飞,重建受 `respawnBudget`
  约束）、dispose/drainRemaining（`RESPAWN_EXHAUSTED` 快退,无悬挂 Promise）;`submit` 恒 resolve
  可审计的 `PoolResult`。
- 安全边界与隔离 `src/worker/isolation.ts`（M4-08）：`assertTaskIsolated`（GAP-030 前置熔断器,
  拒绝含函数/闭包/symbol/宿主对象的 payload）、`toSafeWorkerError`（任意 throw 收敛为白名单形状,
  不外泄 stack/宿主信息）、`reportWorkerEnvironment`（仅探测 `typeof Worker`,不越界探 OffscreenCanvas）。
- node 层 Conformance Registry `src/worker/conformance/types.ts`（M4-10）：`M4_WORKER_CORE_REGISTRY`
  逐 AC 记录（AC-001~006/008/010 = `verified`（node 逻辑）;AC-007/009 = `not-verified`,note 指向
  延后 WP）+ `DEFERRED_INTEGRATIONS`（M4-05/06/07/09 逐条诚实登记）。
- node 层测试 `src/worker/*.test.ts`（M4-10）：`task`/`envelope`/`scheduler`/`pool`/`isolation`
  单测 + `manager.characterization.test.ts`（锁定既有 `WorkerManager` 在 node 的现存行为为接线设尺）
  - `m4.conformance.test.ts`（全链路契约/调度/取消超时重试/崩溃隔离/所有权/熔断/registry 诚实性/
    确定性/源级 boundary 无越界 import）+ `stress.test.ts`（乱序·迟到回包、id 复用、崩溃风暴、背压
    风暴 190 overflow、2000 任务泄漏归零）。

### Changed

- **GAP-014**：`identified → in-progress`（node 内核层已交付;真实浏览器 Worker/OffscreenCanvas
  卸载仍延后 M4-05/06/07/09）。`architecture-gaps.md` §1 表 + §2 详情同步,§1 底部分布计数
  identified 29→28｜in-progress 10→11;`capability-matrix.md` GAQ-05 追加
  `Task Scheduler`/`Worker Task Model / Transport / Ownership` = `Implemented（node 契约,未接线）`;
  `technical-debt.md` TD-006 `worker` 偿还计划追加内核层进度注（阶段 token 不变）。

### 未纳入本切片（延后）

- M4-05（Pipeline Worker 真实卸载,依 GAP-030 序列化前置 M2-09 + 浏览器 E4）、M4-06（OffscreenCanvas
  集成,依 M3-07 + 门禁禁 `new OffscreenCanvas(`）、M4-07（资源传输 / GPU 所有权,依 M3-07）、
  M4-09（统一资源生命周期与缓存,依 M4-07/09）;M4-AC-007/009 在 conformance registry 登记为
  `not-verified`。

---

## [Unreleased] — M3 Renderer 与输出一致性（端到端最小垂直切片 · 仅 Canvas2D，尚未发布）

> 本切片把渲染执行收口到「**后端由配置驱动、命令顺序由 Execution Plan 权威决定、能力如实
> 协商**」的最小可运行链路：`config.renderer → Renderer Registry/Factory（+ Selection Policy）
→ 选定后端 → Canvas2D 按 plan 物化序消费 RenderScene → 输出`。真正推进 **GAP-005**（后端硬
> 编码，`config.renderer` 被忽略），并为 GAP-004/031 补上「Canvas2D 真正执行计划」一环、顺手
> 消除 **GAP-023**（全仓唯一 `any`）。**仅 Canvas2D 一条后端有运行/结构证据**；`'auto'` 恒解析为
> Canvas2D，WebGL/WebGPU 仅显式 opt-in 且登记 `not-verified`——默认输出与 M1 逐字节一致。

### Added

- Renderer Registry / Factory `src/renderer/registry.ts`（M3-01）：后端 id → `capabilities`/
  `factory`/`conformsThisSlice` 的注册表单例,`resolveRendererType`/`createRendererById` 收口后端
  创建;内置 `canvas2d`（conformed）、`webgl`/`webgpu`（`conformsThisSlice:false`）。
- Selection Policy `src/renderer/selection.ts`（M3-05）：`resolveSelection(requested, policy)`
  支持 `preferred`（未验证后端如实回退 canvas2d）与 `strict`（未 conformed 目标禁止隐式降级、
  返回结构化失败）;委托既有 `selector.ts`。
- Capability bridge `src/renderer/capability-bridge.ts`（M3-06）：单点收敛两套
  `RendererCapabilities`（运行时面 ↔ `render-graph` 契约面）互转 + `presetRequirementsFor` +
  `negotiateForBackend`;不支持项如实降级、不伪装。
- Canvas2D Plan Adapter `src/renderer/plan-adapter.ts`（M3-02）：`Canvas2DPlanAdapter implements
RendererAdapter`（满足 M2 冻结契约）,以 `bind(plan, scene)` 绑定 + 同步快路径 `executePrepared`
  按 `plan.stages` 物化序重排并委托被包裹的 `Canvas2DRenderer.render`;`execute()` 契约版无匹配
  绑定时回填诚实的 `success:false`。
- 最小 Conformance 框架 `src/renderer/conformance/`（M3-11）:纯数据一致性词表
  （`ConformanceCase`/`Tolerance`/`BackendConformanceRecord` + `M3_CONFORMANCE_REGISTRY`）+
  node 层运行证据 `canvas2d.conformance.test.ts`（录制式假 2D ctx 驱动全生命周期:契约完整性、
  计划序权威、逐层 style/zIndex == legacy `flow`（M1 等价复现）、capability 诚实、二次执行
  ctx 调用序全等）。WebGL/WebGPU 以 `not-verified` 显式登记,不谎报像素证据。

### Changed

- **GAP-005**：`src/core/runtime.ts:212` 的 `new Canvas2DRenderer()` 硬编码改为经
  `resolveSelection` + `createRendererById` 解析,`config.renderer` 首次生效;`core/types.ts` 的
  `renderer` 字段 JSDoc 从「当前忽略」更新为「M3 起生效但本切片仍解析 Canvas2D」。
- **GAP-004/031**：`canvas2d.ts` 依 `RenderScene.ordered` 门跳过每帧 `[...layers].sort(zIndex)`
  （计划序权威）,`render-bridge.ts` 在传入 `orderedNodeIds` 时置 `ordered=true`;legacy/未排序路径
  原样 sort（零回归）。
- `capabilities.ts` 的 `detectBestRenderer()` 结果模块级记忆化（一次探测替代每次建元素取上下文）,
  行为不变（node 仍返回 `'canvas2d'`）。

### Fixed

- **GAP-023**：`RenderScene` 声明 `background?: { colors?: string[]; angle?: number }`,
  `canvas2d.ts:85` 的 `(scene as any).background` 类型化读取,全仓生产 `as any` 计数 1→0。

### 未纳入本切片（延后）

- M3-03/04（WebGL/WebGPU 接线）、M3-07（资源生命周期 / Context Lost）、M3-08（帧调度重构）、
  M3-09（输出与色彩空间全量）、M3-10（诊断 / Profiling）、TD-002 性能实测（typed 缓冲 / 合批 /
  `OffscreenCanvas` / dirty-rect / sample 缓存 / 缩放 hoist，随门禁禁入 + node 无法诚实度量,推迟
  M5）、浏览器像素 / 帧耗时 E4 运行证据（待授权）。

---

## [Unreleased] — M2 Scene 与 Render Graph（端到端最小垂直切片 · 仅 flow，尚未发布）

> 本切片建立「Scene Model 表达结构语义、Render Graph 表达渲染执行依赖」的双层模型,并用
> **flow 一条链路端到端走通**:`语义 Stage 输出 → 类型化 SceneModel → Scene Graph → Snapshot
→ Transform/Bounds → Render Graph 编译 → Validation → Execution Plan →(桥接)renderer
RenderScene → 既有 Canvas2D`。真正闭合 **GAP-003**(`drawCommands` 从公共 `Scene` 移除),
> 推进 GAP-004/031。Canvas2D 逐字节不动;其余 59 preset 仍走 legacy `buildScene` switch。
> 依据 `ADR-IMP-016`(Option B→A)。

### Added

- 类型化 Scene Model `src/scene/scene-model.ts`:纯数据 / 无闭包 / 可 hash 的 `SceneModel`/
  `SceneNode`/`SceneComponent`(判别联合),`buildSceneModelFromSemantic` 从 Stage 输出的
  `controlPoints` 构造(命令不再混入模型,GAP-003 根因消解)。
- Scene Graph `src/scene/scene-graph.ts` + `dag.ts`:父子双向索引、确定性遍历、单根/id 唯一/
  悬空引用/**非法循环检测**。
- Snapshot 与 Transaction `src/scene/scene-snapshot.ts` + `scene-transaction.ts`:`Object.freeze`
  - 结构共享的深度不可变快照(`contentHash = hashOf(nodes)`)、copy-on-write 原子提交/回滚、
    revision 单调(失败与回滚不增 revision、旧快照引用不变)。
- Transform 与 Bounds `src/scene/scene-transform.ts` + `scene-bounds.ts`:世界矩阵
  `world = compose(parent.world, node.local)` 按内容哈希缓存(同 revision 内未变节点零重算)、
  节点 AABB 沿树上并、local↔world↔NDC 坐标转换(修每帧重算根因)。
- ChangeSet 与增量失效 `src/scene/scene-changeset.ts` + `scene-invalidation.ts`:
  `diffSnapshots → SceneChangeSet`、节点级失效传播产出 `affectedNodeIds`。
- Render Graph 领域模型 `src/render-graph/types.ts`(新增顶层目录,后端无关、descriptor 无
  GPU/Canvas 句柄):`RenderGraph`/`RenderNode`/`RenderEdge`/`RenderPass`(`reads`/`writes` 资源
  声明)/`RenderResource`/类型化 `RenderCommand`(`materialRef`/`transformRef`/`geometryRef`/
  `sortKey`,消 `unknown[]` → GAP-031)/`RenderOrderKey`。
- Render Graph Compiler `analyze.ts`/`compile.ts`/`validate.ts`:Scene Analysis → Graph Compilation
  (合成顺序**一次性物化**,修 `canvas2d.ts:88` 每帧 sort)→ Graph Validation(DAG 合法性 + 资源
  hazard 识别)。
- Executor 契约 `execution-plan.ts`(`RenderExecutionPlan` 绑定 snapshot identity)+
  `adapter.ts`(`RendererAdapter` 接口冻结,不含实现);`src/scene/render-bridge.ts`
  (`toRenderScene` 复刻 legacy style 逐字节,桥接既有 Canvas2D)。
- `.eslintrc.json`:新增 `src/render-graph/**` 后端隔离守卫(`no-restricted-globals`:
  window/document/canvas API),机器门禁「Render Graph 不得依赖后端实现」。
- 公共 API 追加最小公开面(**type-only**):`SceneModel`/`SceneNode`/`SceneComponent`/
  `SceneSnapshot`/`SceneTransaction`/`SceneChangeSet`/`RenderGraph`/`RenderPass`/`RenderResource`/
  `RenderExecutionPlan`/`RendererAdapter`。零删除符号;快照 type-only 差 **156 → 167**。
- 测试(M2-AC-001…010,`node` 环境无 DOM):Scene Model 不可变/无命令/无 renderer import;
  Graph 循环/多根/悬空负例;Snapshot 不可变/Transaction 原子回滚;ChangeSet diff;Transform 数值 +
  零重算不变量;Render Graph DAG/hazard;全量==增量编译等价;`render-bridge` 与 legacy 逐层 parity;
  依赖方向源级守卫。

### Changed

- **GAP-003 真解除**:`src/core/types.ts` 公共 `Scene`/`SceneLayer` **移除 `drawCommands`**
  (符号保留、标 `@deprecated` 指向 `SceneModel`);命令权威迁 `renderer/types` 的
  `RenderScene`/`RenderLayer`/`DrawCommand`。51 legacy preset 的 `buildScene` switch 与
  `scene/math-scene-builders.ts` 输出重指向 `RenderScene`(**运行时行为逐字节不变**)。
- **`flow` 现走 Render Graph 编译链**:`runtime.ts` 的 `rebuild()` 对白名单 preset 走
  `buildSceneModelViaPipeline → Snapshot → compileRenderGraph → validateRenderGraph →
buildExecutionPlan → toRenderScene`;`currentScene` 直接是 renderer `RenderScene`(去除对
  core `Scene.drawCommands` 的 `as unknown` 缝合)。默认 flow 输出 == M1(护栏:
  `semantic-e2e.test.ts` (d) + `render-bridge.test.ts` parity)。
- GAQ-13-09 豁免说明:被移除字段的宿主 `Scene` 原已标 `@experimental / to-be-replaced-in-M2`
  (E-3),故本破坏性收口在既定豁免窗口内。

### Fixed

- 修正 M2 期间 `.eslintrc.json` 把 `no-restricted-globals`(window/document)误并入含 `src/css/**`
  的守卫组,导致 `css/responsive.ts` 合法 `window` 用法被判 6 处 error:拆分为仅 `scene`/`render-graph`
  两组,恢复 `npm run lint` 0-error 门禁。

---

## [Unreleased] — M1 Core Runtime 与语义贯通（垂直切片，尚未发布）

> 本切片把 `flow` 一个 preset 端到端接入 Semantic Pipeline，使**语义参数首次真正改变画面**
> （闭合第一优先级 GAP-001 的 flow 侧）。其余 59 个 preset 仍走 legacy `buildScene` switch，
> 逐字节行为不变（回退成本 = 从 `PIPELINE_PRESET_IDS` 删 `'flow'`）。GAP-002/006/008/012/024/025 相应推进。

### Added

- 领域契约单一来源 `src/domain/`：`SemanticParameters`（8 字段权威）、`normalizeSemantic`
  （非有限值 NaN/Infinity 回落 0.5 → GAP-024）、顺序无关子种子 `deriveStageSeed`、Stage 契约
  （`SemanticStage`/`StageContext`/`StageResult`）、`PipelineError`。
- 执行模型 `src/pipeline/`：`createSemanticPipeline` —— 真实 DAG（拓扑排序，非固定数组）、
  `FULL`/`INCREMENTAL`、事务式提交（浅拷贝 + `Object.freeze`，失败/取消保留旧结果）、`AbortSignal`
  取消、按声明输入 + 上游 `outputHash` + `stageSeed` + `version` + `tier` 的缓存键（GAP-002 前半）。
- Color 层契约所有者 `src/color/`（`ADR-IMP-012 §6`）：`ColorConfig` 权威定义 + re-export
  `../material/color`，`ColorStage` 输出解析后颜色/luminance plain data。
- 六层 Stage 适配器（`stage.ts`）：geometry/field(Pattern)/composition(Layout)/motion/material，
  输出全部为可 hash 的 plain data；`src/scene/semantic-scene.ts` 为全仓唯一 `drawCommands` 生产点。
- 公共 API 追加最小公开面：值 `createSemanticPipeline`、`PipelineError`、`normalizeSemantic`、
  `deriveStageSeed`；类型 `SemanticParameters`/`SemanticLayerId`/`StageContext`/`StageResult`/
  `SemanticStage`/`PipelineMode` + 六层 `*StageOutput`。零删除；快照 type-only 差 144 → 156。
- 测试：`domain`/`pipeline`/`equivalence`/六层 `stages`/`semantic-e2e`（flow 端到端单调性 + 确定性
  - 与 legacy 结构等价）。

### Changed

- **`flow` 现由语义驱动**：`update(config)` 对 `committedSemantic` 逐字段变更检测 → 事务式重建 Scene；
  `density` 等语义参数改变 `layers`/`drawCommands` 数量（GAP-001 机器证据 = `semantic-e2e.test.ts`）。
- **`setPreset(id)` 真实生效**：已注册 preset 更新并 `rebuild()`；未注册抛 `PipelineError('PRESET_NOT_FOUND')`
  （原为静默空实现 → GAP-006）。
- `SemanticArtConfig` 改为对 `SemanticParameters` 的映射别名、`PresetConfig` 收敛为单一来源别名
  （GAP-012/025），四层内联语义投影引用 `SemanticParameters`；公共符号名不删，仅换源。

---

## [0.1.0] — 2026-12-10（M0 基线冻结点，尚未发布）

M0 的目标是「可信基线 + 冻结决策」，**零运行时行为变更**（边界由 `docs/adr/ADR-IMP-024.md` 定义，
等价性由 `docs/baseline/2026-12-09/evidence/tools/check-dist-ast-equivalence.mjs` 与
`check-exports-artifacts.mjs` 证明；口径见 `docs/governance/wp-tracker.md` §5.12）。

### Added

- `LICENSE`：MIT 全文，版权主体 `RegalPine`（此前 `package.json` 声明 MIT 但文件不存在）
- 治理基础设施：`docs/governance/wp-tracker.md`、`labels.md`、`.github/ISSUE_TEMPLATE/wp-task.md`、
  7 个治理校验器（`tally-{gaps,debt,risks,capability,adrs}` 等）、本地等价 CI
  `.github/workflows/ci.yml`（**未在远端运行过** → GAP-022）
- 测试基线：导出面快照 `src/public-api.snapshot.test.ts`、`auto` 入口契约、preset 事实基线、
  `tsconfig.test.json` + `npm run typecheck:test`、ESLint 依赖方向守卫、node 侧 stub-ctx 渲染路径
  harness 与 4 场景性能基线 → `npm run test` 实测 9 files / 127 passed
- 决议与台账：`docs/adr/ADR-IMP-009.md`～`024.md`（16 份）、`docs/registers/` 四册
  （architecture-gaps 56 条 / risks / technical-debt / migration-backlog）、
  `docs/gates/G0-decision-record.md`、`docs/baseline/2026-12-09/` 取证报告集
- `.nvmrc`（Node 24.13.0）与 `.git-blame-ignore-revs`

### Changed

- `package.json`：`version` `0.0.0` → `0.1.0`；补 `repository.url` 与 `author`（取自 git 元数据）
- `src/auto.ts`：由空实现改为 re-export `autoInit`（GAP-010，依据 ADR-IMP-022）
- `src/visual-regression.test.ts` → `src/determinism.test.ts`：原名声称做图像比较而实际没有（GAP-016）
- `src/core/runtime.ts`：删除 75 个未使用导入导致的 lint error（零行为变化）
- 全量 Prettier 格式化，隔离为单个 `style:` 提交以免污染 blame

### Removed

- `package.json` 的 `./styles.css` 幽灵导出：该产物从未被构建出来（GAP-009，依据 ADR-IMP-023）

### Fixed

- `package-lock.json` 的 7 个残缺平台可选依赖条目 → `npm ci` 恢复可用（GAP-039；**根因未查明、
  未跨平台验证**，仍保留观察）
- README 的规模/能力数字全部替换为实测值并标注取证出处，新增「已知限制」章节（GAP-017）
- `docs/API_REFERENCE.md` 被删除造成的 README 坏链与规范断链（GAP-035）

### 已知限制（M0 明确不做）

- 视觉回归（GAQ-09-07）= **Missing**，M7-07 交付；浏览器 / 集成层测试同样缺位
- `npm run test` 仍包含墙钟敏感的 `perf.bench.test.ts`（GAP-028，计划 D-5 禁止改 `vitest.config.ts`）
- **51/60 个 preset 与 `seed` 完全无关**（GAP-040，确定性声明名不副实）、
  React / Vue Adapter 非组件实现（GAP-019）
- 逐条待裁决见 `docs/gates/G0-decision-record.md` §13

---

## [2.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 本节及下一节写于 npm 发布之前，记录的是当时的**计划里程碑**。其中 WebGPU / Worker /
> `OffscreenRenderer` / 后期处理 / Marketplace 等条目的运行时行为在 M0 未取得浏览器侧证据
> （见 `capability-matrix.md` 与 GAP-016、GAP-019、GAP-040）。不得据此判断本包曾发布过 2.0.0。

### Added

#### WebGPU Renderer (Sprint 18)

- `WebGPURenderer` — GPU-accelerated renderer using WebGPU API
- WGSL shader modules (vertex + fragment)
- WebGPU render pipeline with interleaved vertex buffers
- Batch draw call submission
- WebGPU blend mode mapping (16 modes)
- `isWebGPUAvailable()` / `requestWebGPUDevice()` utilities
- `selectRendererAsync()` — async renderer selection with WebGPU support

#### Parallel Computation + Worker (Sprint 19)

- `WorkerManager` — Web Worker pool with request/response correlation
- Worker protocol with Transferable Objects for zero-copy data transfer
- `computeFieldInWorker()` — offload field computation to worker thread
- `computeMotionInWorker()` — offload motion computation to worker thread
- `OffscreenRenderer` — render in worker thread via OffscreenCanvas
- `isOffscreenCanvasAvailable()` detection

#### Advanced Compositing + Web Component (Sprint 20)

- Multi-pass compositing pipeline (`CompositePipeline`)
- Composite operations: over / in / out / atop / xor / plus
- Post-processing pipeline: bloom, DOF, vignette, chromatic-aberration, film-grain, color-grade
- CSS filter generation from post-processing config
- `GenerativeArtElement` — Web Component `<generative-art>`
- `registerWebComponent()` / `isWebComponentRegistered()` utilities

#### Tools + Ecosystem (Sprint 21)

- `PerfPanel` — real-time performance monitoring overlay (FPS, draw calls, tier)
- `validatePresetJSON()` / `validatePresetObject()` — preset validation tools
- `PresetLoader` — marketplace preset loading with cache
- `MarketplaceAPI` interface + `createMockMarketplaceAPI()` for development
- Preset search, download, publish protocol types

### Changed

- Renderer selector now supports WebGPU → WebGL → Canvas2D fallback chain
- `selectRendererAsync()` added alongside sync `selectRenderer()`
- `@webgpu/types` added as devDependency

---

## [1.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 同上：本节是里程碑声明。其中「8 built-in presets」与实测的 60 个 preset 定义 / 8 个具名导出不等价
> （`docs/baseline/2026-12-09/public-api-inventory.md`），且 `Renderer Layer` 条目的运行时行为未取证。

### Added

#### Core Architecture (P0 — Sprint 0~9)

- Six-layer semantic model: Geometry → Field → Composition → Motion → Material → Renderer
- `createGenerativeArt()` — main entry point
- Seed-based deterministic generation (`createSeed()`)
- Semantic config normalization (density, complexity, energy, etc.)
- Lifecycle state machine (idle → initializing → ready → rendering → paused → disposed)
- Delta-time scheduler (no fixed FPS assumption)
- Math utilities (vec2 operations, lerp, clamp, smoothstep)

#### Geometry Layer

- `CurveGeometry` — unified curve interface with arc-length parameterization
- `Polyline` — piecewise linear curves
- `QuadraticBezier` / `CubicBezier` — Bézier curves
- `Spline` — Catmull-Rom spline through control points
- `Circle` — circle/arc geometry
- `Wave` — parametric wave curves
- `Ribbon` — flowing ribbon geometry
- `DefaultGeometryGenerator` — config-driven geometry generation
- Transform matrix utilities (translate, rotate, scale, compose)

#### Field Layer

- `ScalarField` / `VectorField` interfaces
- `createSimplexNoise()` — seed-driven 2D/3D simplex noise
- `createFractalNoise()` — multi-octave fractal noise
- `ScalarNoiseField` / `VectorNoiseField` — noise-based fields
- `CurlField` — divergence-free curl noise field
- `CompositeField` — field superposition
- `TransformField` — field coordinate transformation
- `createForceField()` — attractor/repeller force fields
- Field operations: Subtract, Multiply, Scale, Normalize, Clamp, Rotate, Invert, Blend
- `FlowField` — grid-interpolated flow field
- `MagneticField` — multi-pole magnetic field
- `MaskedField` — field × mask modulation
- `RadialMask` / `RectMask` — field mask shapes
- `DomainWarpField` — dual-layer coordinate warping

#### Composition Layer

- 12 distribution algorithms: Uniform, Random, Radial, Flow, Poisson Disk, Spiral, Cluster, Edge, Center, Golden, Organic, Grid
- `applyNegativeSpace()` — protected region filtering
- `applySymmetry()` — 5 symmetry modes (horizontal, vertical, radial, rotational, mirror)
- `assignHierarchy()` — 3-level visual hierarchy
- `assignDepth()` — depth layer assignment with decay
- `applyRhythm()` — 5 rhythm patterns

#### Motion Layer

- 9 motion types: Flow, Drift, Wave, Breathing, Orbit, Pulse, Rotation, Parallax, Morph
- `MotionComposer` — priority + weight-based motion blending
- `ReducedMotion` — accessibility wrapper with energy reduction
- `prefersReducedMotion()` — browser preference detection

#### Material Layer

- OKLab color space for perceptually uniform interpolation
- `parseHexColor()` / `parseCSSColor()` — color parsing
- `resolveMaterial()` — semantic → material resolution
- 5 material effects: Glow, Blur, Grain, NoiseTexture, Shadow
- `MaterialStack` — multi-layer material composition
- 16 blend modes with Canvas2D composite operation mapping

#### Renderer Layer

- `Canvas2DRenderer` — Canvas 2D rendering
- `WebGLRenderer` — WebGL 1.0 rendering with shader pipeline
- `WebGPURenderer` — WebGPU rendering (v2.0)
- Capability negotiation (`negotiateCapabilities()`)
- Auto renderer selection (`selectRenderer()` / `selectRendererAsync()`)
- DPR management

#### Preset System

- 8 built-in presets: Flow, Aurora, Wave, Ribbon, Organic, Orbital, Mesh, Atmosphere
- Version management (parse, compare, satisfy, bump)
- Preset validation with error/warning reporting
- Performance profiles (light, balanced, rich, experimental)
- Preset capability negotiation

#### CSS Integration

- CSS variable parsing → semantic config
- CSS observer for live variable changes
- Semantic → CSS variable conversion
- Responsive breakpoints (mobile, tablet, desktop, large)

#### Plugin System

- `Plugin` contract with `install(PluginContext)`
- `pluginRegistry` — install/uninstall/list plugins
- Register custom geometry, field, motion, material, preset

#### Framework Adapters

- React adapter pattern (`createCanvasAdapter()`)
- Vue adapter pattern (`createVueAdapter()`)
- Auto-init from DOM data attributes (`autoInit()`)
- Web Component `<generative-art>` (`GenerativeArtElement`)

#### Performance System

- 4-tier performance model (0=low → 3=maximum)
- Device detection (mobile/tablet/desktop, WebGL/WebGPU, memory, cores)
- `FPSMonitor` — real-time frame rate tracking
- `AdaptivePerformance` — dynamic tier adjustment based on FPS
- Render quality settings per tier

---

## [0.0.0] — Project Initialization（占位版本，从未发布）

> `package.json` 长期停在脚手架默认值 `0.0.0`。M0 / B-3 提交2 起改为 `0.1.0`，本节保留为脚手架记录。

- Project scaffold (tsup, vitest, eslint, TypeScript strict)
- ESM + CJS dual format build
- Zero runtime dependency
