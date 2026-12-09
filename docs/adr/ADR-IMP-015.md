# ADR-IMP-015: Preset 数量 8 vs 60 的产品范围裁定（Proposed —— 不在 M0 决议，归 M6）

## Metadata

- Status: **Proposed**（M0 仅登记事实 + 锁定归属，不作范围裁定）
- Date: 2026-12-10
- Decision Owner: 产品负责人
- Reviewers: 架构负责人、质量治理负责人
- Decision Type: Scope（产品范围 / 文档承诺）
- Importance: **D2**（不阻塞 M1）
- Reversibility: **Easy**（M0 未改任何 preset）
- Affected Domains: `src/preset/`、`src/core/runtime.ts` 的 preset 分派、README 声明
- Related Specifications: GAQ-05（Preset / 内容）、GAQ-00-01 §3.5、GAQ-10-07（文档一致性）
- Related Decisions: ADR-IMP-014（视觉质量归属，preset 的验收依赖它）、ADR-IMP-024（边界）

## 1. Context

**声明与实现的量化冲突**（M0 的 C-3 已用测试冻结事实）：

| 来源                                 | 数值                            | 证据                                                                                              |
| ------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| README                               | **8 个** preset                 | `README.md`（F-3 待校正项）                                                                       |
| `BUILT_IN_PRESETS` 数组项            | **60**                          | `src/preset/built-in.ts:890` 起；`src/preset/preset-baseline.test.ts:162` 断言 `toHaveLength(60)` |
| `runtime.ts` 的 preset `switch case` | **60**                          | `core/runtime.ts:185` 起；`preset-baseline.test.ts:213` 断言 `RUNTIME_SWITCH_CASES.length === 60` |
| `listPresets()` 返回数               | = `RUNTIME_SWITCH_CASES.length` | `preset-baseline.test.ts:214`（两者一致性被锁定）                                                 |

即：**实现是 60，文档是 8**，且两处 60 已互相校验（数组项数 == switch case 数 == `listPresets()` 长度）。

## 2. Problem Statement

冲突方向不明：可能是①文档严重过时（实现已扩到 60），也可能是②实现了 52 个未经质量验收的
preset（文档只承诺 8 个"经过验证的"）。两种解释对应**完全相反**的处置：前者改 README，
后者要裁剪 preset 或补齐 52 个 preset 的质量验收。

M0 无法裁定，因为判定依据是"preset 的视觉质量是否达标"，而这依赖 ADR-IMP-014 尚未建立的
视觉质量判据 —— 二者构成**依赖环**，不能靠 M0 单方面收敛。

## 3. Constraints

- **C1**：**F-1「setPreset 实现」条目**禁止 M0 改动 preset 行为与分派逻辑。
- **C2**：`preset-baseline.test.ts` 的三条断言（162/213/214）是**事实基线**，M0 内不得为凑文档而改小。
- **C3**：README 校正（F-3）只能"记录实测值 + 标注未决"，不得凭空选择 8 或 60 作为承诺。

## 4. Decision Drivers

- **DD1**：60 个 preset 中有几个经过质量验证？
- **DD2**：产品是否愿意为 52 个未验证 preset 承担公共承诺？
- **DD3**：若裁剪，是否构成破坏性变更（GAQ-13-09）？

## 5. Considered Options

- **A. 认定文档过时，README 改为 60** —— 需要 60 个 preset 全部达质量标；判据来自 ADR-IMP-014（未建立）。
- **B. 认定实现过度，裁剪回 8** —— 属破坏性变更（移除公共能力），且会破坏
  `preset-baseline.test.ts:162` 与 C-1 快照；M0 明确禁止（C1/C2）。
- **C. 分层承诺：8 个"verified" + 52 个"experimental"，用 API 区分** —— 语义最诚实，
  但需要 GAQ-05 支持 preset 状态字段，属规范变更。
- **D. M0 立即择一执行** → **否决**：违反 C1/C2/C3，且判据缺失（§2 依赖环）。

## 6. Decision

**M0 不作范围决议。** 本 ADR 交付四项：

1. **冻结事实**：以 `preset-baseline.test.ts:162 / :213 / :214` 为权威，记录"实现 60 / 声明 8"
   的差额为 **52**，并写入 Gap Register（不得用文档改动掩盖差异）。
2. **锁定归属阶段 = M6**（Extension 与 Framework Adapter / 产品范围收口；且须与 M5 的质量判据衔接）。
3. **前置条件写明**：本 ADR 转 `Accepted` 的**必要前提**是 ADR-IMP-014 已给出视觉质量判据
   —— 否则 8 与 60 的取舍不可判定（§2 依赖环）。
4. **F-3 的处置口径**：README 在 M0 只写「实测 `BUILT_IN_PRESETS` 为 60 项（见
   `docs/baseline/2026-12-09/…`）；产品承诺范围待 ADR-IMP-015 裁定」，**不得**简单改成 8 或 60。

## 7. Rationale

M0 的价值在于把"看起来是文档笔误"的问题正名为"缺乏判据的范围未决"。若按 §5 Option A 直接改
README，会制造 52 个未验证能力的公共承诺（违反 GAQ-00-01 §3.5 的 Explicit Capability）；
若按 Option B 裁剪，则销毁可用资产并破坏刚建立的基线。二者都比"如实登记 + 交 M6 裁定"更危险。

## 8. Consequences

- 正面：52 个 preset 的质量状态从"隐含"变为显式未决；README 不会因善意修正而制造新虚报。
- 负面：M0～M5 期间"8 vs 60"仍不一致，属**已知且已登记**的偏差。

## 9. Compatibility Impact

无代码改动。`src/preset/` 与 `core/runtime.ts:185` 起的分派逻辑在 M0 未被触碰
（`runtime.ts` 的唯一改动是 B-5 删除 19 行未使用 import，见 ADR-IMP-024 §6.5，不含 preset 逻辑）。
基线四项不变。

## 10. Migration Requirements

- **MR1**：F-3 README 校正采用 §6 第 4 条口径。
- **MR2**：M6 裁定前须先有 ADR-IMP-014 的 Accepted 版本。
- **MR3**：若最终选 Option B（裁剪），必须走 GAQ-13-09 的移除流程并升主版本号。
- **MR4**：`migration-backlog.md`（E-6）登记差额 52 与依赖环。

## 11. Implementation Plan

| 步骤 | 动作                 | 阶段      |
| ---- | -------------------- | --------- |
| 1    | 事实冻结 + 归属登记  | M0 已完成 |
| 2    | README 口径落地      | M0（F-3） |
| 3    | 视觉质量判据（前置） | M5        |
| 4    | 范围裁定 Accepted    | M6        |

## 12. Verification Criteria

- **V1**：`npx vitest run src/preset/preset-baseline.test.ts` 通过，且 162/213/214 三断言**未被修改**。
- **V2**：M0 结束时 README **不含**把 preset 数简单写成 8 或 60 的表述（应为 §6 第 4 条口径）。
- **V3**：Gap Register 中存在记录该差额且状态非 `closed` 的条目。

## 13. Risks

- **RSK-IMP-015**（文档与实现数量不一致导致能力虚报或资产误删）：状态 `identified`。
- 新增：M6 若发现 52 个 preset 无法验证，可能被迫走破坏性裁剪 → 由 MR3 的版本策略兜底。

## 14. Review Conditions

- 触发重审：① ADR-IMP-014 定稿；② M6 开工；③ GAQ-05 增加 preset 状态字段。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：产品负责人，
  依据计划 §57「015 归 M6」）。**未批准，亦未实施。**

## 15. References

- `src/preset/preset-baseline.test.ts:162` —— `expect(BUILT_IN_PRESETS).toHaveLength(60)`（事实基线）
- `src/preset/preset-baseline.test.ts:213`、`:214` —— 60 个 `switch case` 与 `listPresets()` 一致性断言
- `src/preset/preset-baseline.test.ts:10` —— 注释记录「`BUILT_IN_PRESETS` 的 60 个数组项、
  `core/runtime.ts:185` 的 60 个 `switch case`」（本 ADR §1 表格的直接来源）
- `src/preset/built-in.ts:890` —— `export const BUILT_IN_PRESETS: PresetSchema[] = [`
- `docs/baseline/2026-12-09/api-audit.md:9` —— §1 十四项声明/实现差异表（本条为其一）；
  **`:19`** = 差异 #7（`PresetSchema` 字段运行时零消费，按 `presetId` 走 **60 分支 switch**）；
  **`:23`** = 差异 #11（白名单只认 **12** 个 geometry type 与 60 个 preset 不符 → 52 warning / 0 error）
- `docs/baseline/2026-12-09/api-audit.md:32` —— §2 API 稳定性分级表（preset 相关 API 审计落点）
- `docs/baseline/2026-12-09/public-api-inventory.md:10` —— §1 入口面（preset 符号的导出计数口径）
- `docs/baseline/2026-12-09/module-inventory.md:25` —— `preset` 行：8 文件 / 1,449 行、
  职责描述明记「**60 个内置 preset**、registry、Schema、校验、能力协商」
- `docs/registers/architecture-gaps.md` —— 文档与实现不一致类 GAP（V3 对象）
- `docs/adr/ADR-IMP-014.md` §6 —— 视觉质量判据（本 ADR 的前置，§2 依赖环的另一端）
- `docs/adr/ADR-IMP-024.md` §6.3 / §6.5 —— `runtime.ts` 的改动限定为死代码删除
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
