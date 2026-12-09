# ADR-IMP-018: 规范文件命名与索引（Proposed —— M0 只做索引，重命名归 M8）

## Metadata

- Status: **Proposed**（M0 部分实施：索引已产出；重命名**未**决议）
- Date: 2026-12-10
- Decision Owner: 质量治理负责人
- Reviewers: 架构负责人、文档负责人
- Decision Type: Governance（文档命名与可发现性）
- Importance: **D2**（不阻塞 M1 —— 索引即可满足 M1 的引用需求）
- Reversibility: **Difficult**（一旦重命名，全部交叉引用与历史 commit 的路径引用失效）
- Affected Domains: `docs/writing-block*.md`（110 个文件）、`docs/specs/INDEX.md`
- Related Specifications: GAQ-10-07（文档治理）、GAQ-13-01（ADR 引用规范）、GAQ-13-03
- Related Decisions: **ADR-IMP-020**（同为"加映射而不改原号"的手法）、ADR-IMP-013

## 1. Context

规范正文目前存放在 `docs/writing-block*.md`（含 `writing-block (1).md` … `(100).md` 及
`writing-block - 2026-12-09T*.md` 等带时间戳的文件），文件名与规范编号**完全无关**。
读者要找 GAQ-12-03 必须先知道它叫 `docs/writing-block (95).md`。

M0 的 F-2 已用脚本建立索引（`docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json`），
**实测结果**：

| 指标                   | 实测值                                        |
| ---------------------- | --------------------------------------------- |
| Markdown 文件总数      | **110**                                       |
| 含规范编号（id）的文件 | **109**                                       |
| 状态为 `Proposed`      | **90**                                        |
| 未标注状态             | **20**                                        |
| 编号重复               | **GAQ-10-05**（两个文件，且内容**字节相同**） |
| 编号与标题不一致       | **12 处**                                     |

计划 F-2 的原文要求是「**只建索引，不重命名**」，本 ADR 与该要求一致。

## 2. Problem Statement

不重命名的代价是可发现性差（每次引用都要写 `writing-block (95).md` 这种不透明路径，
M0 的 16 份 ADR 已全部遭遇此问题）；重命名的代价是引用大面积断裂。

真正棘手的是索引暴露的另外两件事，它们**不是命名问题而是内容问题**：
① 90/109 份规范处于 `Proposed`（即绝大多数规范尚未批准却被广泛引用）；
② `GAQ-10-05` 有两个字节相同的副本 —— 若只重命名而不去重，会把重复固化进新文件名。

## 3. Constraints

- **C1**：**M0 不得移动或重命名任何规范文件**（计划 F-2 明确要求；且 `docs/baseline/**` 的
  证据都按当前路径记录，移动会使 E-1～E-5 的引用集体失效）。
- **C2**：`writing-block*.md` 是历史证据链的一部分，重命名属 GAQ-13-02 §4.4 需重评估的变更。
- **C3**：索引脚本必须可重复执行（已落地于 `evidence/F-2/`），因此任何后续重命名都必须同时更新脚本。

## 4. Decision Drivers

- **DD1**：能否用"索引 + 映射"零风险地解决可发现性？
- **DD2**：重命名应在何时做才能一次成功（避免二次断裂）？
- **DD3**：去重（GAQ-10-05）与命名是否应绑定处理？

## 5. Considered Options

- **A. 立即重命名为 `docs/specs/GAQ-XX-YY-<标题>.md`** → **否决**：违反 C1/C2；
  会使 M0 全部证据与 16 份 ADR 的 References 路径失效，且未先去重会把重复固化。
- **B. 只做索引，永不重命名** → **否决**：可发现性长期为差，且 `writing-block (N).md` 这种
  名字无法承载规范身份（GAQ-10-07 的文档治理目标）。
- **C. M0 建索引 + M8 在规范冻结后一次性重命名并去重（选中，即计划 F-2 的方案）**
  优点：零风险解决当期可发现性；重命名与"批次冻结"（ADR-IMP-019）同批完成，只需断一次。
- **D. 在 `docs/specs/` 下为每份规范建 re-export 存根（软链接式指引文件）** → **否决**：
  制造第三份需要维护的文件集合，且 Markdown 无编译器守护，极易与源文件漂移。

## 6. Decision

1. **M0 的实施范围 = 仅索引**（已交付）：`docs/specs/INDEX.md`（F-2）按
   `spec-index.json` 生成 `规范编号 → 文件路径 + 标题 + 状态` 的映射，
   并**显式登记** §1 的六项实测（含 GAQ-10-05 重复与 12 处标题不一致）。
2. **M0 不重命名、不移动、不删除任何 `writing-block*.md`**（C1）。
3. **锁定重命名阶段 = M8**，且必须与 **ADR-IMP-019 的规范冻结批次**同批执行，
   目标命名形如 `docs/specs/GAQ-12-03-<中文标题>.md`；重命名前先完成 **GAQ-10-05 去重**。
4. **本 ADR 的"未决议"部分明确为三点**：① 最终命名格式（是否含中文标题、分隔符）；
   ② `Proposed` 状态是否需回填批准记录；③ 带时间戳的 `writing-block - 2026-12-09T*.md`
   系列是否属正式规范集合（当前计入 110 总数但身份不明）。
5. **过渡期硬要求**：M1～M7 所有新增文档（含 ADR）引用规范时，**必须同时给出编号与当前路径**
   （如「GAQ-12-03 §7.2，`docs/writing-block (95).md:514`」），使 M8 重命名后的批量替换可自动化。

## 7. Rationale

- **索引承担 95% 的价值**：可发现性的根因是"编号→路径"未知，索引直接解决，无需动文件。
- **一次断链优于两次**：把重命名与冻结合并（Option C），使引用替换只需一轮验证；
  这与 ADR-IMP-020 §6 第 2 条"加映射列而不改原号"是同一治理手法。
- **§1 的实测本身就是决议依据**：90 份 `Proposed` 意味着"按 GAQ-13-01 §5.2 生命周期，
  多数规范尚未进入可被引用为权威的状态" —— 这一事实必须先由 ADR-IMP-019 处理，
  命名议题才有稳定前提。

## 8. Consequences

- 正面：M1 起读者可通过 `docs/specs/INDEX.md` 定位任意编号；重复与不一致被首次量化。
- 负面：过渡期所有引用都带"编号 + 不透明路径"双写，文档略啰嗦；110 个文件的混乱命名继续存在到 M8。
- 对 M8：重命名 + 去重 + 索引再生成三项必须同批完成（否则索引立刻过期）。

## 9. Compatibility Impact

无代码改动、无导出变化。索引与其派生 JSON 位于 `docs/baseline/2026-12-09/evidence/F-2/`，
不改变任何被引用文件的字节 ⇒ E-1～E-5 的行数/哈希证据不受影响。基线四项不变。

## 10. Migration Requirements

- **MR1**：`docs/specs/INDEX.md` 顶部声明「本索引为 M0 唯一命名治理产物；重命名推迟 M8（ADR-IMP-018）」。
- **MR2**：`KNOWN-ISSUES.md` 登记 GAQ-10-05 重复（字节相同）与 12 处编号/标题不一致。
- **MR3**：M8 重命名时同步更新 `spec-index.json` 生成脚本并复跑（V2 判据）。
- **MR4**：过渡期引用格式（§6 第 5 条）写入 F-5 的文档/Issue 模板。

## 11. Implementation Plan

| 步骤 | 动作                            | 阶段                                 |
| ---- | ------------------------------- | ------------------------------------ |
| 1    | 生成 `spec-index.json` 派生数据 | **M0 已完成（F-2）**                 |
| 2    | `docs/specs/INDEX.md` 落地      | **M0 已完成（F-2）** —— 110 行映射 ✓ |
| 3    | KNOWN-ISSUES 登记重复与不一致   | **M0 已完成（F-2）** —— KI-01～10 ✓  |
| 4    | 过渡期引用格式写入模板          | M0（F-5）                            |
| 5    | GAQ-10-05 去重                  | M8                                   |
| 6    | 批量重命名 + 索引再生成         | M8（与 019 同批）                    |

## 12. Verification Criteria

- **V1**：`docs/specs/INDEX.md` 覆盖 **109** 个带编号规范（与 `spec-index.json` 行数一致），
  且 `writing-block*.md` **未被移动或改名**（`git diff --stat` 中无 R 类型变更）。
- **V2**：M8 重命名后重跑索引脚本，输出与 `INDEX.md` 一致（脚本可复现性）。
- **V3**：M8 完成后 GAQ-10-05 只剩**一个**文件。
- **V4**：M1～M7 新增文档的规范引用**全部**含"编号 + 路径"双写（抽查）。

## 13. Risks

- **RSK-IMP-018**（规范可发现性差 / 命名混乱致引用错误）：状态 `treating`（索引已交付，重命名未完）。
- **RSK-IMP-012**（规范体系过度扩展）：90 份 `Proposed` 是其量化表现，主责在 ADR-IMP-019。
- 新增：过渡期双写格式若不被遵守，M8 的批量替换会遗漏 → 由 §6 第 5 条 + V4 缓解。

## 14. Review Conditions

- 触发重审：① M8 规范冻结批次确定（ADR-IMP-019 定稿）；② `writing-block - 2026-12-09T*.md`
  系列身份被澄清；③ 索引脚本无法覆盖新增命名模式。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：质量治理负责人，
  依据计划 §57「018 归 M8，M0 只做索引部分」）。
  **部分实施**：§11 步骤 1～2 属 M0 交付，步骤 5～6 未实施。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json:2` —— `"total": 110`（§1 六项实测的起点）；
  `:3` 起 `rows[]`（每项含 `file` / `id` / `titleFromH1` / `titleFromAttr` / `titleMismatch`），
  其中 `:5-6` 即 `IMPLEMENTATION_PLAN.md` 的 `"id": null` 实例（"未标注编号"的代表行）；
  **`:1435` `duplicateIds`**（`:1437` = `GAQ-10-05`）、**`:1444` `byteIdentical`**、**`:1453` `titleMismatch`**（12 处）
  —— 本 ADR §1 全部实测的唯一来源
- `docs/baseline/2026-12-09/dependency-graph.md:22` —— 「计划前提被证伪」的同类先例：证据文件显式
  标注其与计划表述的偏差（本 ADR §6 第 5 条"双写编号 + 路径"手法的动机）
- `docs/specs/INDEX.md` —— M0 交付的索引（V1 对象）
- `docs/writing-block (95).md:514`、`docs/writing-block (93).md:969` —— 过渡期双写引用的实例
  （分别被 ADR-IMP-013 §15 引用）
- `docs/writing-block - 2026-12-09T204123.587.md` —— GAQ-13-09（时间戳命名系列，§6 第 4 条 ③ 的对象）
- `docs/adr/ADR-IMP-020.md` §6 第 2 条 —— 「加映射列而不改原编号」的同构手法
- `docs/adr/ADR-IMP-019.md` §6 —— 规范冻结批次（本 ADR 重命名的同批前置）
- `docs/adr/ADR-IMP-013.md` §15 —— 已按 §6 第 5 条双写路径的首个实例
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构；`:340` Proposed 语义边界
