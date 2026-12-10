---
name: Work Package Task（WP / T0 任务）
about: 按 GAQ-12-02 §11.2 的结构创建实施任务；标题必须携带 WP ID 与 T0 ID
title: '[M0-NN] '
labels: ['phase:m0', 'priority:p1', 'type:implementation']
---

<!--
使用说明（提交前删除本注释块）：

1. 标题格式：`[<WP ID>] <任务名>`，例如 `[M0-12] 建立治理基础设施`。
   **WP 标签词表取 `M0-01..M0-14`**（ADR-IMP-020 **MR2**，`docs/adr/ADR-IMP-020.md:150-151`），
   映射关系见该 ADR 的 **§6 第 4 条映射表**（GAQ-12-01 §5.2 ↔ PLAN §6.3）。
   WP / T0 / 步骤三套 ID 的分工见 `docs/adr/ADR-IMP-020.md` §6 第 3 条：
   `M0-NN` = 工作包（验收与 Issue 的单位）、`T0-NN` = 任务（排期单位）、
   `A-1…G-2` = M0 计划内可执行步骤（**禁止**出现在登记册的「关联阶段」列）。
2. 标签必须从 `docs/governance/labels.md` 的**有限词表**中选取，每组至少一个：
   `phase:*`、`priority:*`、`type:*`、`area:*`。
   ⚠ `phase:*` 与 MR2 存在词表冲突（§11.3 的 `phase:m0..m8` 是**迁移阶段**，
   MR2 要求的 `M0-NN` 是**工作包**）→ 处置见 `docs/governance/labels.md` §5：
   迁移阶段用 `phase:*`，工作包用标题前缀 `[M0-NN]` + 下方 checklist 勾选。
3. §Acceptance Criteria / §Verification 不得留空也不得写「同上」：
   GAQ-12-03 §6.1 要求每条验收结论能回答「验证了什么 / 谁执行 / 哪个 Commit /
   什么产物 / 什么环境 / 何时 / 结果 / 是否完整」。
4. 证据落盘约定见 `docs/governance/wp-tracker.md` §3：
   `docs/baseline/<date>/evidence/<task-id>/raw/`（原始，**不得被覆盖**）与
   `derived/`（摘要/聚合）。
-->

## Objective

<!-- 一句话说明本任务要达成的**可判定**结果，而不是要做的动作。 -->

**所属 WP（勾选其一 —— ADR-IMP-020 MR2 词表）**

- [ ] M0-01 Repository 与目录审计
- [ ] M0-02 依赖与导入图盘点
- [ ] M0-03 公共 API 与导出盘点
- [ ] M0-04 构建与发布基线修复
- [ ] M0-05 TypeScript / Lint / Format 基线
- [ ] M0-06 测试基线与测试分层设计
- [ ] M0-07 现状能力矩阵与 Gap Register
- [ ] M0-08 规范冲突决议与 ADR 集
- [ ] M0-09 规范文件治理
- [ ] M0-10 文档基线校正
- [ ] M0-11 风险登记与技术债登记
- [ ] M0-12 实施治理基础设施
- [ ] M0-13 CI 基线
- [ ] M0-14 迁移 Backlog
- [ ] 非 M0（在 §Dependencies 写明所属 WP 与阶段）

**对应 T0 编号**：`T0-__`（无编号的新增步骤请写 `无（M0 计划步骤 <X-n>）`，
理由见 `docs/governance/wp-tracker.md` §5.3）

## Scope

### Included

-

### Excluded

<!-- 必须填写：明确「本任务不做」的相邻事项，是防止 M0「顺手优化」的主要手段。
     若属于 M0 禁止清单，引用 `docs/registers/migration-backlog.md` §1 的行号。 -->

-

## Specification References

<!-- 用 GAQ 编号 + 文件路径，便于 `docs/specs/INDEX.md` 反查。 -->

-

## Dependencies

<!-- 前置 WP / GAP / 外部条件（如「需仓库维护者提供版权主体」）。 -->

-

## Implementation Notes

-

## Deliverables

<!-- 列出**会出现在 git 里的文件路径**，不要写「文档一份」。 -->

-

## Acceptance Criteria

- [ ]

## Verification

<!-- 每条判据对应的**命令或工具输出**，以及证据归档位置。 -->

- [ ]

## Risks

<!-- 引用 `docs/registers/risks.md` 的 RSK-IMP-* 编号；无则写「无新增，复用 RSK-IMP-0NN」。 -->

-

## Definition of Done

<!-- 必须包含以下四条（GAQ-12-03 §6.4 / §11 + ADR-IMP-020 §6 + wp-tracker.md §6 规则 5）： -->

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
