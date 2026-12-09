# ADR-IMP-013: Gate 编号采用 GAQ-12-03 §7.2 的 G0～G7，修订 GAQ-12-01 §15.1

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核）
- Date: 2026-12-10
- Decision Owner: 项目负责人（质量治理）
- Reviewers: 架构负责人、各阶段 Gate Owner
- Decision Type: Governance（编号权威源选定）
- Importance: **D1**（Gate 编号被证据与验收工具消费）
- Reversibility: **Difficult**（编号一旦进入 Decision Record / Issue 标签即被下游引用，改回需重写全部 G 引用）
- Affected Domains: G0～G7 门禁体系、`docs/gates/**`、Gap/Risk Register、CI 报告
- Related Specifications: **GAQ-12-03 §7.2 / §8**、GAQ-12-01 §15.1、GAQ-12-02 §11
- Related Decisions: ADR-IMP-020（同为编号权威源问题）、ADR-IMP-009（Gate 语义依赖层定义）

## 1. Context

两份规范各自定义了 G0～G7，且**名称与语义不同**：

**GAQ-12-03 §7.2**（`docs/writing-block (95).md:514-528`，门禁**判定**规范）：

| Gate | 名称                             |
| ---- | -------------------------------- |
| G0   | Engineering Baseline             |
| G1   | Core Semantic Foundation         |
| G2   | Scene & Graph Foundation         |
| G3   | Renderer Foundation              |
| G4   | **Worker & Resource Foundation** |
| G5   | Performance & Quality            |
| G6   | **Extension & Adapter**          |
| G7   | Product Release Readiness        |

**GAQ-12-01 §15.1**（`docs/writing-block (93).md:969`，总体规划规范）：

| Gate | 名称                 |
| ---- | -------------------- |
| G0   | Engineering Baseline |
| G1   | Core Semantic Gate   |
| G2   | Scene Graph Gate     |
| G3   | Renderer Gate        |
| G4   | **Platform Gate**    |
| G5   | Performance Gate     |
| G6   | **Quality Gate**     |
| G7   | Release Gate         |

G0～G3、G5、G7 只是命名风格差异（Foundation vs Gate），**G4 与 G6 是实质语义冲突**。

值得记录的一点：GAQ-12-03 §7.2 正文第一句写着「**与 GAQ-12-01 保持一致**」，
而两者在 G4/G6 上并不一致 —— 即该"一致性声明"本身是一处**未声明的文档缺陷**。

## 2. Problem Statement

Gate 编号不是文档装饰，而是**被工具消费的主键**：

- Gate Decision Record（本计划 G-2 交付 `docs/gates/G0-decision-record.md`）按 GAQ-12-03 §14.1
  建模，其 `Gate` 字段必须取单一权威值。
- Issue 标签体系（GAQ-12-02 §11，本计划 F-5）含 `phase`/`gate` 维度，两套编号会让同一 Issue
  在两个看板落入不同门禁。
- 风险/债务登记册的「关联阶段」列（`docs/registers/risks.md`、`technical-debt.md`）与证据目录
  命名都需引用 Gate。

若不选定权威源：M4 与 M6 的验收无法判定归属哪个 Gate，且历史 Decision Record 的追溯链断裂
（GAQ-12-03 §14 的可追溯性要求）。

## 3. Constraints

- **C1**：本 ADR 只能选定权威源并登记"待修订"，**M0 内不得改写任何 `docs/writing-block*.md`
  规范正文**（规范文件是基线证据，改动会使 E-1～E-5 的行数/哈希证据失效）。
- **C2**：修订 GAQ-12-01 §15.1 属规范变更，按 GAQ-13-01 需走变更请求，实际执行归 **M8**
  （与 ADR-IMP-009 把 GAQ-00-01 修订推迟到 M8 的处置保持一致）。
- **C3**：所选编号必须与 GAQ-12-03 §8「M0～M8 阶段验收矩阵」自洽，否则 §14 的判定模型无法落地。

## 4. Decision Drivers

- **DD1**：哪套编号与 **M0～M8 阶段矩阵**逐行对应？
- **DD2**：哪套编号来自"门禁判定"这一职责最匹配的规范？
- **DD3**：哪套编号的改动面更小（只需修订一份规范的一个小节）？
- **DD4**：编号是否具备可追溯性（能被工具与 Decision Record 稳定引用）？

## 5. Considered Options

- **A. 采用 GAQ-12-01 §15.1，修订 GAQ-12-03 §7.2 与 §8** → **否决**：
  ① GAQ-12-01 是总体规划规范，门禁**判定规则**（§7.3 判定、§7.4 流程、§14 Decision Record 模型）
  全部在 GAQ-12-03，权威源应与判定逻辑同源；
  ② 改动面更大 —— 需同步改写 GAQ-12-03 §8 全部 **10 个阶段行**的 Gate 映射 + §7.2 表 + §7.2 的
  一致性声明，而方案 B 只改 GAQ-12-01 §15.1 的 2 个单元格 + 1 句声明；
  ③ **决定性反证**：GAQ-12-03 §8 写「M6 → Extension 与 Framework Adapter」，若改用
  GAQ-12-01 的 `G6 = Quality Gate`，则 M6 的"核心门禁"变成质量门禁，与 M6 的工作内容**无关**，
  §8 矩阵自相矛盾。

- **B. 采用 GAQ-12-03 §7.2 的 G0～G7，修订 GAQ-12-01 §15.1（选中）**

- **C. 新建第三套 Gate 编号（如 Gate-00…Gate-07）统一两者** → **否决**：凭空引入第三套编号
  正是要消除的问题（同 ADR-IMP-009 否决"七层混合"的理由）；且 GAQ-12-03 §7.2 的 G0～G7
  已被 §8/§14 引用，重编号会产生大面积引用失效。

- **D. 不选权威源，按上下文分别引用并加前缀（`12-01:G4` / `12-03:G4`）** → **否决**：
  违反 C3/DD1 的"单一主键"需求，Decision Record 的 `Gate` 字段无法用单一词表校验，
  等于把冲突永久化（GAP 无法关闭）。

## 6. Decision

1. **Gate 编号的唯一权威源 = GAQ-12-03 §7.2 的 G0～G7**（含上表名称），
   M0 起所有 Gate Decision Record、Issue 标签、登记册"关联门禁"字段一律取该词表。
2. **登记 GAQ-12-01 §15.1 为待修订**，修订目标为与 §7.2 逐行同名；重点是
   `G4: Platform Gate → Worker & Resource Foundation`、`G6: Quality Gate → Extension & Adapter`，
   以及 G1/G2/G3/G5/G7 的名称后缀统一（`* Gate` → `* Foundation` 以 §7.2 为准）。
   实际修订执行归 **M8**（C2）；M0 内仅在 `docs/specs/KNOWN-ISSUES.md`（F-2）登记。
3. **同时登记 GAQ-12-03 §7.2 的「与 GAQ-12-01 保持一致」为不实陈述**，修订后该句才成立；
   在 GAQ-12-01 §15.1 完成修订前，该句应临时改为「待 GAQ-12-01 §15.1 对齐（见 ADR-IMP-013）」。
4. **M7 不设独立 Gate**：沿用 GAQ-12-03 §8 末尾的规定（M7 为「G6 补充验收及 G7 前置」），
   因此 **阶段数（M0～M8，9 个）与 Gate 数（G0～G7，8 个）不等是设计意图而非缺陷**，
   后续工具不得假设 `M{n} ↔ G{n}` 恒等映射之外还存在 M8↔G8。
   （注：§8 表实际把 M8 映射到 G7，故 M 与 G 的对应关系为 M0～M7→G0～G7、M8→G7，
   即 **G7 覆盖 M7 与 M8 两个阶段**；此点必须写清，否则 Gate 数 ≠ 阶段数会被误判为漏项。）

## 7. Rationale

- **与判定模型同源**：Gate 编号被 §7.3 判定规则、§7.4 判定流程、§14 Decision Record 消费，
  权威源放在判定规范内可保证"编号—判定语义"不分离。
- **与阶段矩阵自洽（DD1）**：§7.2 与 §8 同处一份文档且逐行对应（G4↔M4 Worker、G6↔M6 Extension），
  这是 §8 可执行的前提；GAQ-12-01 的 G4/G6 破坏该对应。
- **改动面最小（DD3）**：只改一个表格小节即可收敛，另一方案要改两处跨章节内容。
- **可追溯（DD4）**：M0 已产出的证据（`docs/baseline/2026-12-09/**`）中的 G0 引用在两套编号下
  含义相同（G0 = Engineering Baseline 一致），因此本决议**不会使既有 M0 证据失效**。

## 8. Consequences

- 正面：Gate 成为单一主键，可被 `tally-*.mjs` 类校验脚本做词表检查；`docs/gates/` 可按
  `G0-decision-record.md` 稳定命名；Issue 标签无语义歧义。
- 负面：**GAQ-12-01 §15.1 在 M8 之前仍是冲突源**，读者可能按旧义解读 G4/G6 → 由
  `KNOWN-ISSUES.md` 与本 ADR 交叉引用缓解。
- 已产出的 M0 文档（risks / technical-debt / architecture-gaps）中凡引用 G4/G6 处须复核语义；
  经核对，三份登记册目前只引用 **G0** 与阶段 `M*`，不含 G4/G6 的语义依赖，故无需回改。

## 9. Compatibility Impact

**无破坏性变更**：零代码、零导出、零产物改动。基线四项保持
（typecheck 0 / lint 0e-14w / test 9 files-127 passed / 产物 14 个）。

文档层面：本 ADR 不修改任何 `docs/writing-block*.md`（C1），因此 E-1～E-5 依赖的行数与
文件清单证据不变。

## 10. Migration Requirements

- **MR1**：F-2 `docs/specs/KNOWN-ISSUES.md` 登记两条：
  ①「GAQ-12-01 §15.1 与 GAQ-12-03 §7.2 在 G4/G6 冲突，权威源 = 后者（ADR-IMP-013）」；
  ②「GAQ-12-03 §7.2 的一致性声明暂不成立」。
- **MR2**：F-5 Issue 模板的 `gate` 标签词表固定为 `G0..G7`（按 §7.2 名称）。
- **MR3**：G-2 `docs/gates/G0-decision-record.md` 的 `Gate` 字段取值 `G0`，并在元数据注明
  「编号依据 ADR-IMP-013」。
- **MR4**：M8 规范修订时按 §6 第 2/3 条执行，修订后须重跑索引校验（F-2 的 spec-index 脚本）
  以确认 12 处标题不一致中不包含本次改动。

## 11. Implementation Plan

| 步骤 | 动作                                        | 阶段      |
| ---- | ------------------------------------------- | --------- |
| 1    | 本 ADR 定稿（F-6）                          | M0 已完成 |
| 2    | `KNOWN-ISSUES.md` 登记两条冲突              | M0（F-2） |
| 3    | Issue 模板 `gate` 词表落地                  | M0（F-5） |
| 4    | `G0-decision-record.md` 引用本 ADR          | M0（G-2） |
| 5    | Gap Register 增设编号冲突条目并转 `planned` | M0（E-6） |
| 6    | GAQ-12-01 §15.1 实际修订                    | M8        |

## 12. Verification Criteria

- **V1**：`grep -c "Platform Gate\|Quality Gate" docs/specs/KNOWN-ISSUES.md` ≥ 1 且上下文标注为
  「GAQ-12-01 旧义 / 已作废」。
- **V2**：`docs/gates/G0-decision-record.md` 的 `Gate` = `G0` 且引用本 ADR。
- **V3**：M1 起所有新增 Issue 的 `gate` 标签均落在 `G0..G7`（F-5 词表校验通过）。
- **V4**：M8 修订完成后，`GAQ-12-01 §15.1` 与 `GAQ-12-03 §7.2` 的 8 行名称**逐字节相同**
  （这是 §7.2 那句一致性声明得以恢复的客观判据）。

## 13. Risks

- **RSK-IMP-012**（规范体系过度扩展 / 规范间不一致）：本 ADR 属 `treating`，但修订推迟到 M8
  意味着冲突窗口跨 M1～M7，与 ADR-IMP-009 的同类代价同性质。
- 新增风险：**M↔G 映射被误读为恒等** —— §6 第 4 条已显式说明 G7 覆盖 M7+M8；若工具按
  `M{n}→G{n}` 自动生成，会把 M8 的验收错挂到不存在的 G8。缓解：MR2 的词表 + V3。

## 14. Review Conditions

- 触发重审：① GAQ-12-03 §7.2 或 §8 发生实质修订；② GAQ-12-01 §15.1 完成修订（本 ADR 可转
  `Implemented` 后 `Superseded`）；③ 新增阶段或 Gate；④ F-5 词表落地发现冲突。
- 状态历史：`Proposed` → `Accepted`（2026-12-10；变更人：项目负责人；依据 §5～§7；
  关联变更请求：M0 计划 F-6）。**Accepted ≠ 已实施**（GAQ-13-01 §5.3）：§11 步骤 2～6 待做。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `docs/writing-block (95).md:514-528` —— GAQ-12-03 §7.2 G0～G7 表（**权威源**）与「与 GAQ-12-01
  保持一致」原句（§6 第 3 条的登记对象）
- `docs/writing-block (95).md:585` 起 —— GAQ-12-03 §8「M0～M8 阶段验收矩阵」（含 M7 不设独立
  Gate、M8→G7 的原文）
- `docs/writing-block (93).md:969` —— GAQ-12-01 §15.1 Gate 定义表（被本 ADR 判为待修订）
- `docs/writing-block (94).md` §11.2 —— Issue 模板结构（MR2 的落点）
- `docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json:2` —— `"total": 110`；`:1435` 起
  `duplicateIds`、`:1444` 起 `byteIdentical`、`:1453` 起 `titleMismatch`（12 处标题不一致，用于 V4 的复核基线）
- `docs/registers/risks.md:11` —— §0「字段、词表与评分约定」；`docs/registers/technical-debt.md:10` —— §0「约定」
  —— 两份登记册的词表只出现 `G0` 与 `M0..M8`，**不存在 G1～G7**（§8 第三条结论的依据）
- `docs/adr/ADR-IMP-009.md` §6 / §14 —— 规范修订推迟 M8 的同构处置、单批准人偏差声明
- `docs/adr/ADR-IMP-020.md` —— WP 编号权威源（与本 ADR 同一类冲突的平行决议）
- `docs/IMPLEMENTATION_PLAN.md:216` —— ADR-IMP-013 登记条目
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
