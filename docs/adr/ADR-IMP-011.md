# ADR-IMP-011: Composition 视为 Layout Layer 的现有实现（保留目录名与全部导出）

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核）
- Date: 2026-12-10
- Decision Owner: 架构负责人
- Reviewers: Extension 负责人、Geometry 负责人
- Decision Type: Architecture（领域归属）
- Importance: **D1**
- Reversibility: **Easy**（无代码移动）
- Affected Domains: Layout Layer、`src/composition/`
- Related Specifications: GAQ-02-03（Layout）、GAQ-01-07
- Related Decisions: **ADR-IMP-009**（父）、ADR-IMP-010（兄弟）

## 1. Context

`src/composition/` 共 **6 个文件 / 1,185 行**，包含 12 种分布算法（`distributions.ts` 372 行）
与对称/层次/深度/节奏相关能力，语义上正对应新六层的 **Layout**。
新六层里没有 `Composition`，因此需要归属决议。

关键不对称事实（实测）：`composition/distributions.ts`（372 行）**有**测试覆盖，
而 `composition/composition.ts`（165 行）**无**覆盖，但两者都在公开导出面内。

## 2. Problem Statement

若不决议：M1-04（Layout Layer 建立）不知道是重建还是复用现有算法；
且 `density` 这一**同名不同义**字段会在重建契约时被无声合并成错误语义。

## 3. Constraints

- **C1 ← ADR-IMP-009 §6 第 3 条**：目录名冻结，M0/M1 不移动不重命名。
- **C2**：`composition/` 全部导出在 C-1 快照内。
- **C3**：M0 禁止语义类型收敛（F-1 条目），因此 `density` 的歧义**只能记录不能修**。

## 4. Decision Drivers

- DD1：现有算法是否可直接作为 Layout 的实现基线（复用 vs 重写）？
- DD2：同名不同义字段有多少处、如何避免被误合并？

## 5. Considered Options

- **A. 新建 `src/layout/` 并迁移实现** → **否决**：违反 C1/C2；纯重命名产生大量 git churn、
  破坏导出路径，且 `composition.ts` 零覆盖使迁移无护栏。
- **B. Composition 保留为独立层（第七层）** → **否决**：破坏六层不变量（同 ADR-IMP-010 Option A）。
- **C. 视为 Layout 的现有实现，保留目录与导出，M1 只重建契约（选中）**

## 6. Decision

1. `src/composition/` **即为 Layout Layer 的现有实现**；保留目录名与全部导出符号。
2. M1-04 的工作定义为「**重建契约**」（12 分布 + 对称/层次/深度/节奏 ↔ GAQ-02-03），
   而非「新建目录 + 搬运代码」。
3. **消歧清单（强制前置）**：M1-04 在定义 `LayoutConfig` 之前必须先消歧 `density` 的
   **三文件四处**声明，逐处确认语义后再决定合并或改名：

   | 位置                                 | 形态                       | 备注                     |
   | ------------------------------------ | -------------------------- | ------------------------ |
   | `src/composition/types.ts:16`        | `density: number`（必填）  | 分布密度                 |
   | `src/composition/types.ts:67`        | `density?: number`（可选） | 同文件另一类型的同名字段 |
   | `src/core/types.ts:6`                | `density?: number`         | 注释为「视觉密度 0~1」   |
   | `src/composition/distribution.ts:28` | `density?: number`         | 分布函数入参             |

   > 注：`IMPLEMENTATION_PLAN.md` 与 M0 计划均表述为「三处同名不同义」，
   > 实测为 **3 个文件、4 处声明**（`composition/types.ts` 内有两处）。本 ADR 以实测为准。

4. `composition/composition.ts` 在 M1-04 改动前须补测试（与 ADR-IMP-010 §6 第 4 条同构的准入门禁）。

## 7. Rationale

- 复用优先：12 种分布是可用资产，重写等于丢弃已验证的算法实现。
- 契约与实现解耦：归属通过 `LayoutConfig` 契约表达即可满足 M1-04 的验收，不需触碰文件系统。
- 消歧前置：把「同名不同义」写进 ADR 是防止 M1 在类型合并时静默改变语义的唯一手段
  （这类错误 `tsc` 不会报，因为都是 `number`）。

## 8. Consequences

- 正面：M1-04 有明确的「重建而非新建」范围；`density` 歧义从隐性知识变为强制清单项。
- 负面：`composition` 与 `layout` 两个名字长期并存（映射表承担）。
- `composition/` 仍属未接入目录（1,185 行），本 ADR 不改变其接入状态。

## 9. Compatibility Impact

无破坏性变更：零代码改动。基线四项与产物数保持不变（typecheck 0 / lint 0e-14w /
test 9 files-127 passed / 产物 14）。

## 10. Migration Requirements

- **MR1**：M1-04 提交前须先完成 §6 第 3 条的四处 `density` 语义确认记录。
- **MR2**：`docs/specs/INDEX.md`（F-2）在 GAQ-02-03 行标注「现有实现：`src/composition/`」。
- **MR3**：M8-06 目录统一时，若重命名为 `layout/`，须提供 re-export 垫片 + 消费者测试。

## 11. Implementation Plan

| 步骤 | 动作                              | 阶段       |
| ---- | --------------------------------- | ---------- |
| 1    | 本 ADR 定稿                       | M0 已完成  |
| 2    | `migration-backlog.md` 登记消歧项 | M0（E-6）  |
| 3    | `LayoutConfig` 契约重建           | M1-04      |
| 4    | `composition.ts` 补测试           | M1-04 前置 |

## 12. Verification Criteria

- **V1**：M1-04 出口时存在四处 `density` 的逐一处置记录（保留/改名/合并三选一，均有理由）。
- **V2**：`git log --diff-filter=R -- src/composition` 在 M1 为空。
- **V3**：`distributions.ts` 的既有覆盖在 M1-04 后不下降。

## 13. Risks

- **RSK-IMP-016**（契约漂移）：`density` 若被静默合并，会改变公共类型语义而无编译错误。
- **RSK-IMP-002**：Layout 定义反复。

## 14. Review Conditions

- 触发重审：① GAQ-02-03 修订；② M1-04 发现现有 12 分布无法覆盖契约要求；③ M8-06 目录决策。
- 状态历史：`Proposed` → `Accepted`（2026-12-10；变更人：架构负责人；依据 §5～§7；
  关联请求：M0 计划 F-6）。Accepted ≠ 已实施（GAQ-13-01 §5.3）。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `docs/baseline/2026-12-09/module-inventory.md:28` —— `composition` 行：6 文件 / 1,185 行、
  出边 `core, field, geometry`、运行时调用点 ❌ 否、规范条目栏「GAQ-02-03（归属待 ADR-IMP-009）」
- `docs/baseline/2026-12-09/dependency-graph.md:86` —— 边表 `composition → core` 计 5 条，一手 file:line
  （`src/composition/advanced.ts:8`、`src/composition/composition.ts:11`、`:12`）→ **VALUE 级依赖**判定来源；
  `:53` 显示该边参与 `composition → core → preset → composition` 的 3-节点环
- `docs/baseline/2026-12-09/public-api-inventory.md:49` —— `src/composition` 行：value 23 / type 17 /
  合计 **40** / 接入 ❌（"纯导出"）
- `src/composition/types.ts:16`、`src/composition/types.ts:67`、`src/core/types.ts:6`、
  `src/composition/distribution.ts:28` —— 四处 `density` 声明（本 ADR §6 第 3 条实测来源）
- `docs/registers/capability-matrix.md` —— §2 GAQ-02 的 Layout 行、§4 未接入目录统计
- `docs/adr/ADR-IMP-009.md` —— §6 / §10（父决策与映射表）
- `docs/IMPLEMENTATION_PLAN.md:214` —— ADR-IMP-011 登记条目
- `docs/writing-block (99).md:220-267` —— 15 段结构
