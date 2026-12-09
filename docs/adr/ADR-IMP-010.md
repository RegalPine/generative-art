# ADR-IMP-010: Field 归属 —— 作为 Pattern Layer 的「生成规则 / 关系」子域

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核）
- Date: 2026-12-10
- Decision Owner: 架构负责人
- Reviewers: Geometry 负责人、Extension 负责人
- Decision Type: Architecture（领域归属）
- Importance: **D1**（跨模块评审：`field` ↔ `geometry` ↔ `pattern`）
- Reversibility: **Easy**（仅定义归属，无代码移动；反悔只需改文档与契约命名）
- Affected Domains: Pattern Layer、`src/field/`
- Related Specifications: GAQ-02-01（Geometry）、GAQ-02-02（Pattern）、GAQ-01-07
- Related Decisions: **ADR-IMP-009**（父决策，提供六层框架与目录冻结约束）

## 1. Context

ADR-IMP-009 采纳的新六层里没有 `Field`，而 `src/field/` 实际存在 **7 个文件 / 1,465 行**
（`noise` / `curl` / `flow` / `magnetic` / `domainwarp` / `operations` / `types`），
且已在公共导出面内。它回答的问题是「空间中元素受什么规则支配」——
一个既不像几何、也不像构图的概念。

## 2. Problem Statement

若不决议：M1-03（Pattern Layer 建立）无法确定 `field/` 是被吸收、被替换还是被废弃；
`field/operations.ts`（252 行，**零测试覆盖**）会在无契约的情况下继续被公开导出引用。

## 3. Constraints

- **C1 ← ADR-IMP-009 §6 第 3 条**：M0/M1 期间 `src/` 目录名一律不变。
- **C2**：`src/field/` 的约 30 个符号在 C-1 快照内，重命名或移动 = 破坏性变更。
- **C3**：GAQ-02-01 定义 `GeometryConfig → GeometryResult`，其纯粹性不得被"场"概念污染。
- **C4**：`field/operations.ts` 零覆盖 → 任何结构性改动都无护栏。

## 4. Decision Drivers

- DD1：Field 的语义本质是「形状」还是「规则/关系」？
- DD2：如何在不移动任何文件的前提下完成归属决议？
- DD3：会不会破坏六层不变量？

## 5. Considered Options

- **A. 把 Field 提升为第七层** → **否决**：破坏 ADR-IMP-009 的六层不变量，且无规范支撑（同 009 §5 Option B）。
- **B. 并入 Geometry Layer** → **否决**：GAQ-02-01 的 `GeometryConfig → GeometryResult` 追求纯粹性，
  而 noise/curl/magnetic 属「支配规则」而非「形状描述」，合并会让几何层承载两套语义。
- **C. 保留为独立未归属层** → **否决**：等于把 GAP-008 永久化，M1-03 仍无依据。
- **D. 作为 Pattern Layer 的生成规则子域 + 保留模块边界（选中）**

## 6. Decision

1. **Field 归入 Pattern Layer**，定位为 Pattern 的「**生成规则 / 关系 / 生成过程**」子域：
   Field 回答「元素受什么规则支配」，正是 GAQ-02-02 Pattern 的生成规则部分。
2. **保留 `src/field/` 的独立模块边界与目录名**：M0/M1 **不移动、不重命名任何文件**。
3. 契约层表达归属：M1-03 建立 `PatternConfig` 时，把 field 相关能力作为其**子字段/子阶段**声明，
   而不是新建 `src/pattern/` 目录去搬运实现。
4. `field/operations.ts`（252 行，零覆盖）在 M1 改动前**必须先补测试**，作为该文件的准入门禁。

## 7. Rationale

- 语义最贴合：Pattern 规范（GAQ-02-02）本就覆盖「重复与对称规则、程序化生成规则」，
  Field 的向量场/噪声正是这些规则的连续形式。
- 成本最低：归属通过**契约声明**完成，零文件移动 ⇒ 同时满足 C1/C2/C4。
- 可逆：若 M2 发现 Field 更适合独立层，只需改契约结构，不需要重做导出面。

## 8. Consequences

- 正面：M1-03 获得明确输入；`field/` 的 1,465 行从「无归属」变为「Pattern 子域待接线」。
- 负面：**目录名与层名不再对应**（`field/` ⊂ Pattern），认知负担转由映射表承担（009 §10）。
- 未接入事实不变：`field/` 仍属 8 个未接入目录之一（GAP-013/014 邻域），本 ADR **不使**其变为已集成。

## 9. Compatibility Impact

**无破坏性变更**。不改代码、不改导出、不改产物。M0 基线四项不受影响：
typecheck 0 / lint 0e-14w / test 9 files-127 passed / 产物 14 个（均保持）。

## 10. Migration Requirements

- **MR1**：M1-03 在 `PatternConfig` 中声明 field 子域；不得新建 `src/pattern/` 并复制实现。
- **MR2**：`docs/specs/INDEX.md`（F-2）在 GAQ-02-02 行标注「现有实现：`src/field/`」。
- **MR3**：M8-06 若统一目录命名，须以本 ADR 的归属结论为输入，并提供 re-export 垫片。

## 11. Implementation Plan

| 步骤 | 动作                                          | 阶段       |
| ---- | --------------------------------------------- | ---------- |
| 1    | 本 ADR 定稿                                   | M0 已完成  |
| 2    | 更新 `capability-matrix.md` GAQ-02 的归属注记 | M0（E-6）  |
| 3    | `PatternConfig` 契约声明 field 子域           | M1-03      |
| 4    | `field/operations.ts` 补测试                  | M1-03 前置 |

## 12. Verification Criteria

- **V1**：M1-03 出口时存在 `PatternConfig` 且其定义文本引用 field 语义（无需目录变化）。
- **V2**：`git log --diff-filter=R --name-only -- src/field` 在 M1 结束仍为空。
- **V3**：C-1 快照自本 ADR 后未出现 field 相关符号增删。

## 13. Risks

- **RSK-IMP-002**：层归属反复会引发 M1 返工。
- 新增：把 Field 压入 Pattern 后，Pattern 层职责过重（既管离散重复又管连续场）→
  若 M1 实施中 `PatternConfig` 明显超载，应触发 §14 重审而非默默拆分目录。

## 14. Review Conditions

- 触发重审：① GAQ-02-02 修订；② M1-03 实施中 Pattern 契约需要第二套独立调度；
  ③ M8-06 目录统一决策。
- 状态历史：`Proposed` → `Accepted`（2026-12-10，变更人：架构负责人，依据 §5～§7，
  关联请求：M0 计划 F-6）。**Accepted 不代表已实施**（GAQ-13-01 §5.3），实施项为 §11 步骤 2～4。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `docs/baseline/2026-12-09/module-inventory.md:27` —— `field` 行：7 文件 / 1,465 行、出边 `core, geometry`、
  运行时调用点 ❌ 否、规范条目栏已标注「GAQ-02-02（Pattern/Field 归属待 ADR-IMP-009）」
- `docs/registers/architecture-gaps.md` —— GAP-008（父）、GAP-052（`field → core/math` 为 VALUE 级依赖）
- `docs/baseline/2026-12-09/dependency-graph.md:94` —— 边表 `field → core` 计 3 条，一手 file:line
  （`src/field/advanced.ts:17`、`src/field/fields.ts:23`、`src/field/operations.ts:18`）；`:127` mermaid 同边
- `docs/baseline/2026-12-09/dependency-graph.md:63` —— §完整边表（48 条）的取值口径
- `docs/baseline/2026-12-09/public-api-inventory.md:50` —— `src/field` 行：value 28 / type 11 / both 0 /
  合计 **39**，接入状态 ❌（即"约 30 导出计入 376 总数"的实测口径）
- `docs/adr/ADR-IMP-009.md` —— §6（六层框架 + 目录冻结）、§10（映射表）
- `docs/IMPLEMENTATION_PLAN.md:213` —— ADR-IMP-010 登记条目
- `docs/IMPLEMENTATION_PLAN.md:400` —— M1-03 的 WP 描述（含「确定 Field 归属（ADR-IMP-010）」）
- `docs/writing-block (99).md:220-267` —— 15 段结构；`:347-359` —— 状态变更历史要求
