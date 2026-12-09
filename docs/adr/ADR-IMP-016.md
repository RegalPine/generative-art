# ADR-IMP-016: `Scene` 是否承载绘制命令（Proposed —— 不在 M0 决议，归 M2）

## Metadata

- Status: **Proposed**（M0 仅登记，不作决议）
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

**M0 不作决议。** 本 ADR 完成四项登记：

1. **确认前置判据已就位**：ADR-IMP-009 已把 Renderer 移出语义层，因此"Scene 携带绘制指令"
   可被客观判为**边界违规**而非设计选择。这是 M0 必须交付的唯一实质结论。
2. **锁定归属阶段 = M2**（Scene Model 与 Render Graph 贯通，GAQ-12-03 §8 的 G2）。
3. **登记双真相源事实**：`drawCommands` 与 `canvas2d.ts` 的每帧重推导并存且不一致（§1 实测行号）。
4. **给出候选方向（A/B/C）但不预选**：最终裁定须以 M2 的 Render Graph 契约形状为输入；
   此刻预选会重复 ADR-IMP-009 §5 否决 Option B 时所批评的错误。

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

- **MR1**：M2 开工前必须先出具本 ADR 的 Accepted 版本（含 A/B/C 的裁定与理由）。
- **MR2**：任何删字段的方案必须附带 GAQ-13-09 的兼容性处置（垫片 + 消费者测试 + Change Record）。
- **MR3**：M2 之前 `docs/specs/KNOWN-ISSUES.md` 保留 GAP-003 的未关闭声明。

## 11. Implementation Plan

| 步骤 | 动作                  | 阶段      |
| ---- | --------------------- | --------- |
| 1    | 登记为 Proposed stub  | M0 已完成 |
| 2    | Render Graph 契约设计 | M2        |
| 3    | 本 ADR 裁定 + 实施    | M2        |

## 12. Verification Criteria

- **V1**：本文件 `Status: **Proposed**` 且 §6 明确指向 M2。
- **V2**：M1 全程 `git diff` 中 `src/core/types.ts` 的 `SceneLayer` 定义**无字段增删**。
- **V3**：GAP-003 在 M2 之前不得被标为 `resolved`。

## 13. Risks

- **RSK-IMP-016**（契约漂移 / 双真相源）：状态 `identified`，本 stub 为治理占位。
- 新增：M2 若发现 `drawCommands` 有真实消费者，兼容成本会显著上升 → 由 V2 的冻结保障在 M1 期间不扩大暴露面。

## 14. Review Conditions

- 触发重审：① M2 开工；② GAQ-03-01 / GAQ-04-01 修订；③ 出现第二个 Renderer 后端接入需求。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：架构负责人，
  依据计划 §57「016 归 M2」）。**未批准，亦未实施。**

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
