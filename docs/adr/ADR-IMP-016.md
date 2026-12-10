# ADR-IMP-016: `Scene` 是否承载绘制命令（Accepted —— M2 开工前转正，裁定见 §6）

## Metadata

- Status: **Accepted**（M2 开工前由 `Proposed` 转正，满足 §10 MR1；裁定 = Option B 过渡 → Option A 终态，实施随 M2 垂直切片推进）
- Date: 2026-12-10
- Decision Owner: 架构负责人
- Reviewers: Rendering 负责人、Runtime 负责人
- Decision Type: Architecture（Scene / Render Graph 职责边界）
- Importance: **D1**（M2 的核心契约，但**不**阻塞 M1 —— 计划 §6.7 只要求 ADR-IMP-009～012）
- Reversibility: **Difficult**（一旦 `Scene` 结构定型，M2 全部 WP 的数据流随之固定）
- Affected Domains: Scene Model、Render Graph、`src/core/types.ts`、`src/scene/**`
- Related Specifications: GAQ-03-01（Scene）、GAQ-04-01（Render Graph）、GAQ-00-01 §4.4 / §4.6
- Related Decisions: **ADR-IMP-009**（把 Renderer 移出语义层，是本议题的前置判据）、ADR-IMP-024

## 1. Context

ADR-IMP-009 已把 `Renderer` 从六层语义中移出（归 GAQ-00-01 §4.6 Rendering Abstraction Layer）。
这一出列使得一个既存缺陷被正名：`SceneLayer` 上带有 **`drawCommands`** 字段 ——
即"场景数据"里直接携带了"绘制指令"。M0 的 E-4 已把它登记为 **GAP-003（`Critical` / `P0`）**
（见 `docs/registers/architecture-gaps.md`），并在 ADR-IMP-009 §2 中指出：
「`SceneLayer.drawCommands` 正是『Renderer 被算作语义层』的产物」。

实测侧证：`src/renderer/canvas2d.ts`（当前 367 行）在渲染时并不消费 `drawCommands`，
而是**每帧从 `scene.layers` 重新推导**绘制内容（`canvas2d.ts:85` 读 `(scene as any).background`、
`:88` 每帧 `[...layers].sort(...)`、`:150/:257/:344` 三处 `points.map`、`:180/:226` 两处
`sample(300)`）—— 即 `drawCommands` 与真实渲染路径**并存但不一致**。

## 2. Problem Statement

`Scene` 承载绘制命令会导致三类后果，且互相纠缠：

1. **数据与执行耦合**：同一个 scene 无法被多个后端复用（Canvas2D / WebGL / SVG 的命令语义不同），
   这正是多 Renderer 能力（GAQ-04）迟迟无法落地的结构性原因。
2. **双真相源**：`drawCommands` 与实际渲染推导并存，任一更新都可能使另一者过期而无编译错误。
3. **`as any` 依赖**：`canvas2d.ts:85` 的 `(scene as any).background` 表明 scene 类型定义
   已不足以描述渲染所需信息，类型系统在此处失效。

但**解决方案不是 M0 能裁定的**：删除 `drawCommands` 属 **Scene 结构变更**，被 F-1 禁止清单
明确排除在 M0 之外；且 `drawCommands` 很可能在 C-1 快照的公共类型内（376 符号），
删除即破坏性变更。

## 3. Constraints

- **C1**：**F-1「Scene 结构变更」条目**明确禁止 M0 改动 Scene 结构（含字段增删）。
- **C2**：C-1 快照锁定 376 个导出符号；`drawCommands` 若在其中，移除属破坏性变更。
- **C3**：`src/scene/**` 属 ADR-IMP-024 §6.3 的**绝对冻结**范围（M0 唯一例外是 B-5 的死代码删除，
  且该许可为一次性，见 ADR-IMP-024 §6.5）。
- **C4**：M2 才有 Render Graph 规范（GAQ-04-01）的实现载体；M0 无从验证替代方案可行。

## 4. Decision Drivers

- **DD1**：`Scene` 应只描述"是什么"还是也描述"怎么画"？
- **DD2**：`drawCommands` 是被 Render Graph 取代，还是被降级为可选缓存？
- **DD3**：如何在不破坏导出面的前提下完成迁移（渐进 vs 一步）？

## 5. Considered Options

- **A. `Scene` 彻底移除 `drawCommands`，绘制指令完全归 Render Graph**
  优点：单一真相源，多后端复用最干净。风险：破坏性变更（C2），需 re-export 垫片 + 主版本号。
- **B. 保留 `drawCommands` 但降级为**派生缓存**（明确非权威，可随时重建并校验一致性）**
  优点：兼容既有消费者。风险：双真相源仍在，只是加了约定；一致性需额外测试成本。
- **C. 标为 `@deprecated` 并给出迁移期（M2 引入替代、M5 移除）**
  优点：既公开缺陷又给缓冲。风险：需 GAQ-13-09 的弃用流程配合。
- **D. M0 立即删除** → **否决**：直接违反 C1/C2/C3，且无测试护栏（scene 的 `math-scene-builders.ts`
  784 行中相当部分零覆盖）。

## 6. Decision

**裁定：Option B（过渡）→ Option A（终态），命令权威落 `renderer/types.RenderScene`。**

M2 垂直切片以「flow 一条链路端到端」为边界，据此裁决：

1. **命令权威 = `renderer/types.ts` 的 `RenderScene`/`RenderLayer`/`DrawCommand`（已类型化）**。
   实测：`src/renderer/canvas2d.ts:119-153` 消费的是 renderer 的 `RenderScene`，
   而非公共 `core/types.ts` 的 `Scene`；`runtime.ts` 以 `currentScene as unknown as RenderScene` 缝合。
   故「移除公共 `Scene.drawCommands`」不等于「断 Canvas2D」——命令载荷合法存活于 renderer 层。
2. **过渡期（Option B）**：新增类型化 `SceneModel`（`src/scene/scene-model.ts`，无 `drawCommands`、纯数据）
   与 Render Graph 编译链，并用 `src/scene/render-bridge.ts` 单向派生 renderer `RenderScene`；
   既有公共 `Scene.drawCommands` 暂留，保证 Canvas2D 逐字节不动、默认 flow 输出 == M1。
3. **终态（Option A）**：切片收口批（M2 Step10）从公共 `core/types.ts` 的 `Scene`/`SceneLayer`
   **移除 `drawCommands: unknown[]`**，把 legacy 命令构造点重指向 renderer `RenderScene`。
   至此满足 GAP-003 字面解除条件「`drawCommands` 从公共 `Scene` 移除」+ GAQ-00-01 §5.1，
   GAP-003 转 `resolved`。
4. **否决 Option C（纯 `@deprecated` 缓冲）**：`Scene` 已 `@experimental`，再挂弃用期不减结构性风险，
   且会让「双真相源」跨越 M2 边界存续；本切片一步到位收口更可控。
5. **前置判据仍成立**（原 M0 结论保留）：ADR-IMP-009 已把 Renderer 移出语义层，
   因此「Scene 携带绘制指令」是**边界违规**（GAP-003 Critical/P0）而非设计选择——本 ADR 据此裁定而非维持悬置。

## 7. Rationale

M2 之前删除 `drawCommands` 等于在没有替代承载物时销毁现有字段；而保留它进入 M2 也不会造成
额外损失，因为 F-1 已冻结 Scene 结构、缺陷已被 GAP-003 显式跟踪并标 `Critical`。
真正需要 M0 完成的，是把"这是违规"这一**定性**固定下来，防止 M2 把它当成不可动的既成事实。

## 8. Consequences

- 正面：GAP-003 的解决路径与前置条件明确（M2 + Render Graph 契约）。
- 负面：`Critical` 缺口将在 M0/M1 全程存续（预期），期间 `Scene` 语义仍不纯净。

## 9. Compatibility Impact

无代码改动；`src/core/types.ts` 本轮的 60 行 diff 已实测**全部位于注释内**
（ADR-IMP-024 §6.5），故导出面不变。基线四项不变。

## 10. Migration Requirements

- **MR1**（已满足）：M2 开工前必须先出具本 ADR 的 Accepted 版本（含 A/B/C 的裁定与理由）→ 本文件即 M2 Step0 转正版。
- **MR2**：任何删字段的方案必须附带 GAQ-13-09 的兼容性处置（垫片 + 消费者测试 + Change Record）。
  实施：M2 Step10 移除公共字段时,先 `grep -rn "drawCommands" src` 清零生产消费者,`semantic-e2e` (d) 锁默认等价,`CHANGELOG [Unreleased]` 记 GAQ-13-09 豁免（`Scene` 原已 `@experimental`）。
- **MR3**（已随 M2 开工更新）：M2 之前保留 GAP-003 的未关闭声明;M2 切片处理中,`docs/registers/architecture-gaps.md` 的 GAP-003 状态由 `identified` 于切片收口批（Step10）转 `resolved`（同批刷新 §1 分布保 `tally-gaps` PASS）。

## 11. Implementation Plan

| 步骤 | 动作                                                         | 阶段                              |
| ---- | ------------------------------------------------------------ | --------------------------------- |
| 1    | 登记为 Proposed stub                                         | M0 已完成                         |
| 2    | Render Graph 契约设计                                        | M2 Step6–7（`src/render-graph/`） |
| 3    | 本 ADR 裁定（转正 Accepted）                                 | M2 Step0 已完成                   |
| 4    | 类型化 SceneModel + Scene Graph/Snapshot/Transform/ChangeSet | M2 Step1–5（`src/scene/`）        |
| 5    | 过渡桥接 `render-bridge` 打通 flow（Option B）               | M2 Step8                          |
| 6    | 从公共 `Scene` 移除 `drawCommands`（Option A）+ GAP-003 收口 | M2 Step10                         |

> **实施位置（M2 垂直切片 Step10 落地）**：步骤 2 契约 = `src/render-graph/{types,analyze,compile,validate,execution-plan,adapter}.ts`；
> 步骤 4 模型 = `src/scene/{scene-model,scene-graph,dag,scene-snapshot,scene-transaction,scene-transform,scene-bounds,scene-changeset,scene-invalidation}.ts`；
> 步骤 5 桥接 = `src/scene/render-bridge.ts` + `src/core/runtime.ts` `bridgeFlowScene`（`buildSceneModelViaPipeline → Snapshot → compileRenderGraph → validateRenderGraph → buildExecutionPlan → toRenderScene`）；
> 步骤 6 收口 = `src/core/types.ts` 删 `SceneLayer.drawCommands`（符号保留 `@deprecated`）、命令构造点重指向 `renderer/types.RenderScene`（`src/scene/math-scene-builders.ts`、`src/scene/semantic-scene.ts`、`src/core/runtime.ts`）。
> Canvas2D（`src/renderer/canvas2d.ts`）逐字节未改；后端 execute plan 留 M3-02。GAP-003 已按 V3 于本批转 `resolved`。

## 12. Verification Criteria

- **V1**：本文件 `Status: **Accepted**` 且 §6 给出 A/B/C 裁定（Option B 过渡 → Option A 终态）。
- **V2**：M1 全程 `git diff` 中 `src/core/types.ts` 的 `SceneLayer` 定义**无字段增删**（M1 冻结约束，已达成）。
- **V3**：GAP-003 在 M2 收口批之前不得被标为 `resolved`；M2 Step10 移除公共 `Scene.drawCommands` + grep 消费者清零 + `semantic-e2e` (d) 默认等价护栏后，同批转 `resolved`。

## 13. Risks

- **RSK-IMP-016**（契约漂移 / 双真相源）：状态 `identified`，本 stub 为治理占位。
- 新增：M2 若发现 `drawCommands` 有真实消费者，兼容成本会显著上升 → 由 V2 的冻结保障在 M1 期间不扩大暴露面。

## 14. Review Conditions

- 触发重审：① M2 开工（已发生，触发本转正）；② GAQ-03-01 / GAQ-04-01 修订；③ 出现第二个 Renderer 后端接入需求。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：架构负责人，
  依据计划 §57「016 归 M2」）→ **`Accepted`**（M2 Step0 开工前转正，满足 MR1，变更人：架构负责人，
  裁定 Option B 过渡 → Option A 终态，命令权威落 `renderer/types.RenderScene`）。**已批准，实施随 M2 垂直切片推进。**

## 15. References

- `src/renderer/canvas2d.ts:85` —— `(scene as any).background`（scene 类型不足以描述渲染需求）
- `src/renderer/canvas2d.ts:88` —— 每帧 `[...scene.layers].sort(...)`（绘制顺序由 Renderer 重新推导）
- `src/renderer/canvas2d.ts:150`、`:257`、`:344` —— 三处 `points.map` 缩放/变换
- `src/renderer/canvas2d.ts:180`、`:226` —— 两处 `sample(300)` 硬编码重采样
- `docs/baseline/2026-12-09/dependency-graph.md:48` —— 3-节点环 `core → renderer → geometry → core`
  （`scene` 不参与运行时环，故 `renderer ↔ scene` 属模块图/类型层环路）
- `docs/baseline/2026-12-09/dependency-graph.md:63` —— §完整边表（48 条）
- `docs/baseline/2026-12-09/dependency-violations.md:19` —— 违规 #6 `scene → core/types`（TYPE，
  `scene/math-scene-builders.ts:7`），计划记 High、实测下调 Medium
- `docs/baseline/2026-12-09/dependency-violations.md:32` —— 「方向合规但需登记」表中 `core → scene/math-scene-builders`
  （VALUE，`runtime.ts:74`）与 #6 共同构成 `core ↔ scene` 环路；`:43`、`:46` 给出消解成本评估
- `docs/baseline/2026-12-09/dependency-violations.md:48` —— §C-5 守卫的实际覆盖面评估（`renderer/`、`preset/` 无守卫规则）
- `docs/baseline/2026-12-09/module-inventory.md:23` —— `renderer` 行：**22 文件 / 3,151 行**、调用点仅 `canvas2d`；
  `:24` —— `scene` 行：1 文件 / 784 行
- `docs/registers/architecture-gaps.md` —— **GAP-003**（`Critical` / `P0`）、GAP-008（ADR-009 目标）
- `docs/registers/technical-debt.md` —— **TD-002**（每帧重推导带来的分配压力，与本议题同源）
- `docs/adr/ADR-IMP-009.md` §2 / §6 第 1 条 —— Renderer 出列（本 ADR §6 第 1 条的判据来源）
- `docs/adr/ADR-IMP-024.md` §6.3 —— `src/scene/**` 绝对冻结（C3）
- `docs/writing-block (95).md` §8 —— M2 → G2（Scene 与 Render Graph 贯通）
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
