# G0 待裁决清单 —— Issue 草稿（派生）

> ⚠ **本文件是生成物，禁止手工编辑**（`wp-tracker.md` §6 规则 5）。
> 生成器：`docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py`
> 重跑：`python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py`
> 数据源：`docs/gates/G0-decision-record.md`（§13 + R-1.5）、
> `docs/registers/architecture-gaps.md` §1、`.github/ISSUE_TEMPLATE/wp-task.md`。
> **本文件不创建远端 Issue** —— 只产出可直接粘贴的草稿正文，创建动作需维护者另行授权。

## 0. 口径

- 条目数 = §13 声明的 **21** 项 + Revision R-1.5 新增的 **6** 项 = **27** 项；编号连续，无重号。
- 每份草稿严格采用模板实测的 **10 段**结构（段名与顺序由脚本从模板提取，非写死）：Objective → Scope → Specification References → Dependencies → Implementation Notes → Deliverables → Acceptance Criteria → Verification → Risks → Definition of Done
- 标签只有 `phase:*` / `priority:*` / `type:*` 三组可派生；`area:*` **全部留空** ——
  规范内 6 值指向 `src/**`，能覆盖治理类的 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）本身是 §13 第 14 项的待批准提案，裁决前不贴。
- 被引 GAP 全部为**无保留意见**的 `resolved` 时，草稿顶部给一条 `⚠ 派生信号`（非结论）：
  脚本不判定「已裁决」，只提供可复算的信号；带括注保留意见的（如 GAP-039 `resolved（根因未查明）`）
  不触发该信号。

## 1. 汇总

| # | 来源 | 拟标题 | 需谁定 | 建议标签 | 被引 GAP（状态派生） |
| --- | --- | --- | --- | --- | --- |
| 1 | §13 | T0-22 编号冲突（D-3 环境记录 vs C-3 preset 基线） | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 2 | §13 | 10 个步骤无 T0 编号（39 步 vs 26 号） | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 3 | §13 | 证据未普遍分层、16 类证据仅产出 8 类 | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 4 | §13 | 计划称 Issue 模板「9 段」而规范是 10 段 | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 5 | §13 | MR2 的 phase 词表与 §11.3 的 phase:m0..m8 语义… | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 6 | §13 | M0 执行计划不在仓库内，V1 类校验依赖本机绝对路径 | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 7 | §13 | ADR §11 两个「标 M0 却悬空」的步骤 | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 8 | §13 | 「build 产物逐字节一致」口径收窄为三层 | Architecture Owner | `phase:m0` `priority:p1` `type:architecture` | — |
| 9 | §13 | .git-blame-ignore-revs 需每 clone 手工启用 | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 10 | §13 | prettier semi:false × ESLint no-extra-s… | 架构负责人 | `phase:m0` `priority:p2` `type:architecture` | GAP-055:identified |
| 11 | §13 | 行数/条数等格式化敏感口径（GAP-056） | 架构负责人 | `phase:m0` `priority:p2` `type:architecture` | GAP-056:identified |
| 12 | §13 | G-1 实测的 3 处门控覆盖缺口，是否新开 GAP-057 | 维护者 + 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | GAP-057:resolved（M0 / B-3 提交2） |
| 13 | §13 | 5 处 RSK 声明等级 ≠ 推导等级 | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 14 | §13 | PLAN §19 用 7 种任务类型，规范 §11.3 只定义 4 种（9/1… | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 15 | §13 | priority:p3 零使用 | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 16 | §13 | GAP-039 根因未查明且未跨平台验证 | 维护者 | `phase:m0` `priority:p0` `type:documentation` | GAP-039:resolved（根因未查明） |
| 17 | §13 | printWidth 是否从 100 提到 120（计划 B-6 方案 B 的… | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 18 | §13 | B-3 提交2：LICENSE 主体 / version 取 0.1.0 还是… | 包维护者 | `phase:m0` `priority:p1` `type:documentation` | GAP-018:resolved（M0 / B-3 提交2） |
| 19 | §13 | CI 从未在远端运行 → GAP-022 保持 deferred + bloc… | 包维护者 | `phase:m0` `priority:p1` `type:documentation` | GAP-022:deferred（blocked-on 推送凭证） |
| 20 | §13 | G-2 复核时发现 生成器自身也有硬编码瞬时值与无条件 PASS：gen-ba… | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 21 | §13 | format:check 与 lint 只覆盖 src/（实测 package… | 维护者 | `phase:m0` `priority:p1` `type:documentation` | — |
| 22 | R-1.5 | F-3 当时判定「README 指标已校正」而漏掉了安装可达性，是否回溯把 F… | 维护者 | `phase:m0` `priority:p1` `type:documentation` | GAP-017:resolved（M0 / F-3）、GAP-057:resolved（M0 / B-3 提交2） |
| 23 | R-1.5 | migration-backlog.md 头部的「基线 commit / 生成… | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 24 | R-1.5 | §13 第 12 项若获批新开 GAP，将占用 GAP-058 | 维护者 + 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | GAP-057:resolved（M0 / B-3 提交2）｜GAP-058:未建档 |
| 25 | R-1.5 | WP 状态口径不对称：M0-07 标 done 而其唯一遗留正是本 Gate … | 维护者 + 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 26 | R-1.5 | 「工具声明的判定 ≠ 实现的判定」是否合并为一个 GAP 立项（本批已在 ta… | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |
| 27 | R-1.5 | 是否为证据脚本增设静态门禁：禁止把结论锚在可变引用上（worktree add… | 架构负责人 | `phase:m0` `priority:p1` `type:architecture` | — |

---

## 2. 草稿正文

### ADJ-01 —— T0-22 编号冲突（D-3 环境记录 vs C-3 preset 基线）

````markdown
---
title: "[G0-ADJ-01] T0-22 编号冲突（D-3 环境记录 vs C-3 preset 基线）"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- T0-22 编号冲突（D-3 环境记录 vs C-3 preset 基线）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 1 项（源列「出处」：`wp-tracker.md` §5.1）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：维持「以计划正文为准，T0-22 归 D-3」，10 号报告不回改、只追加勘误注
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `wp-tracker.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-02 —— 10 个步骤无 T0 编号（39 步 vs 26 号）

````markdown
---
title: "[G0-ADJ-02] 10 个步骤无 T0 编号（39 步 vs 26 号）"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 10 个步骤无 T0 编号（39 步 vs 26 号）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 2 项（源列「出处」：§5.3）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：M1 起「每步骤一排期 ID」；是否修订 GAQ-12-PLAN-01
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-03 —— 证据未普遍分层、16 类证据仅产出 8 类

````markdown
---
title: "[G0-ADJ-03] 证据未普遍分层、16 类证据仅产出 8 类"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 证据未普遍分层、16 类证据仅产出 8 类

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 3 项（源列「出处」：§5.4）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：追认为事实而非遗漏：`Screenshot/Visual` → M7，`SBOM/License` → 随 GAP-018
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-04 —— 计划称 Issue 模板「9 段」而规范是 10 段

````markdown
---
title: "[G0-ADJ-04] 计划称 Issue 模板「9 段」而规范是 10 段"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 计划称 Issue 模板「9 段」而规范是 10 段

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 4 项（源列「出处」：§5.5）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：以规范 10 段为准，计划该数字记为勘误
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-05 —— MR2 的 phase 词表与 §11.3 的 phase:m0..m8 语义冲突

````markdown
---
title: "[G0-ADJ-05] MR2 的 phase 词表与 §11.3 的 phase:m0..m8 语义冲突"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- MR2 的 `phase` 词表与 §11.3 的 `phase:m0..m8` 语义冲突

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 5 项（源列「出处」：§5.7、`labels.md` §5）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：追认现处置（工作包走标题 `[M0-NN]`），或新建 14 个 `WP-M0-NN` 标签
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `labels.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-06 —— M0 执行计划不在仓库内，V1 类校验依赖本机绝对路径

````markdown
---
title: "[G0-ADJ-06] M0 执行计划不在仓库内，V1 类校验依赖本机绝对路径"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- M0 执行计划不在仓库内，V1 类校验依赖本机绝对路径

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 6 项（源列「出处」：§5.9）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：**纳入仓库**（附录或 `docs/governance/m0-plan-steps.md`），冻结快照退居校验基准
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/governance/m0-plan-steps.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-07 —— ADR §11 两个「标 M0 却悬空」的步骤

````markdown
---
title: "[G0-ADJ-07] ADR §11 两个「标 M0 却悬空」的步骤"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- ADR §11 两个「标 M0 却悬空」的步骤

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 7 项（源列「出处」：§5.11）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：追认 F-5 的补做；ADR 的 Implementation Plan 表新增「验收证据」列
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-08 —— 「build 产物逐字节一致」口径收窄为三层

````markdown
---
title: "[G0-ADJ-08] 「build 产物逐字节一致」口径收窄为三层"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 「build 产物逐字节一致」口径收窄为三层

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 8 项（源列「出处」：§5.12、AC-003 条件 C2）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 Architecture Owner 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：追认三层口径，否则 AC-003 → `Failed`
- 标签派生依据：type ← 「需谁定」= Architecture Owner；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-09 —— .git-blame-ignore-revs 需每 clone 手工启用

````markdown
---
title: "[G0-ADJ-09] .git-blame-ignore-revs 需每 clone 手工启用"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- `.git-blame-ignore-revs` 需每 clone 手工启用

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 9 项（源列「出处」：§5.13）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：写入 `README.md` 贡献说明（M0 不改 git config）
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `README.md`
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-10 —— prettier semi:false × ESLint no-extra-semi 的禁止放…

````markdown
---
title: "[G0-ADJ-10] prettier semi:false × ESLint no-extra-semi 的禁止放宽边界"
labels: ['phase:m0', 'priority:p2', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- prettier `semi:false` × ESLint `no-extra-semi` 的禁止放宽边界

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M1（随 flat config）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 10 项（源列「出处」：§5.14、GAP-055）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-055「`prettier semi:false` 与 ESLint `no-extra-semi` 互斥，两门禁不可同时绿」＝ `status: identified`｜`priority: P2`｜目标 M1（随 flat config）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：决定「与格式化器定义互斥的规则可关闭」是否回填 GAQ-12-03 附录
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 被引 GAP 的优先级唯一（P2）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-11 —— 行数/条数等格式化敏感口径（GAP-056）

````markdown
---
title: "[G0-ADJ-11] 行数/条数等格式化敏感口径（GAP-056）"
labels: ['phase:m0', 'priority:p2', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 行数/条数等格式化敏感口径（GAP-056）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M1（随派生链重建）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 11 项（源列「出处」：§5.16）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-056「治理证据内嵌手写基线常量（条数/行数），格式化或代码增长即失真」＝ `status: identified`｜`priority: P2`｜目标 M1（随派生链重建）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：M1 重建派生链；在此之前所有行数值必须带锚点 commit
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 被引 GAP 的优先级唯一（P2）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-12 —— G-1 实测的 3 处门控覆盖缺口，是否新开 GAP-057

⚠ 派生信号（**非结论**）：出处 GAP 全部为无保留意见的 `resolved`（GAP-057 = resolved（M0 / B-3 提交2））。若本项问的就是该 GAP 本身，则已实质裁决，只需在决策记录补一行归档结论并关闭本草稿；若问的是流程（例如「是否回溯改判历史报告」），信号不成立，仍需裁决。

````markdown
---
title: "[G0-ADJ-12] G-1 实测的 3 处门控覆盖缺口，是否新开 GAP-057"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- G-1 实测的 3 处门控覆盖缺口，**是否新开 GAP-057**

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-10 / M0-04

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 12 项（源列「出处」：§5.17）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-057「README 的 `npm install @regalpine/generative-art` 不可执行（包从未发布）」＝ `status: resolved（M0 / B-3 提交2）`｜`priority: P1`｜目标 M0-10 / M0-04
- 外部条件：需 维护者 + 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：建议新开（与 GAP-056 是不同失效类），并把缺口 #2/#3 转为阻塞；**与第 20 项同批裁决**（同为「声明有判定、实际无判定」）
- 标签派生依据：type ← 「需谁定」= 维护者 + 架构负责人；priority ← 被引 GAP 的优先级唯一（P1）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-13 —— 5 处 RSK 声明等级 ≠ 推导等级

````markdown
---
title: "[G0-ADJ-13] 5 处 RSK 声明等级 ≠ 推导等级"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 5 处 RSK 声明等级 ≠ 推导等级

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 13 项（源列「出处」：`risks.md` §2、§5.16）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：逐条决定「改声明」或「改推导口径」，二选一后门禁才可阻塞
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `risks.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-14 —— PLAN §19 用 7 种任务类型，规范 §11.3 只定义 4 种（9/18 无法直译）

````markdown
---
title: "[G0-ADJ-14] PLAN §19 用 7 种任务类型，规范 §11.3 只定义 4 种（9/18 无法直译）"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- PLAN §19 用 7 种任务类型，规范 §11.3 只定义 4 种（9/18 无法直译）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 14 项（源列「出处」：`labels.md` §0/§3）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：追认 6 个扩展标签，或修订 §11.3
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `labels.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-15 —— priority:p3 零使用

````markdown
---
title: "[G0-ADJ-15] priority:p3 零使用"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- `priority:p3` 零使用

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 15 项（源列「出处」：`labels.md`（`e418818` 实测无 P3））
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：保留待用，或删除以免标签集虚胖
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `labels.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-16 —— GAP-039 根因未查明且未跨平台验证

````markdown
---
title: "[G0-ADJ-16] GAP-039 根因未查明且未跨平台验证"
labels: ['phase:m0', 'priority:p0', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- GAP-039 根因未查明且未跨平台验证

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-04（A-2）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 16 项（源列「出处」：`architecture-gaps.md` GAP-039）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-039「`package-lock.json` 数据损坏，阻断 `npm ci`」＝ `status: resolved（根因未查明）`｜`priority: P0`｜目标 M0-04（A-2）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：由 §9-② 的 CI 首跑解除；在此之前 AC-003 保持条件态
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 被引 GAP 的优先级唯一（P0）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `architecture-gaps.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-17 —— printWidth 是否从 100 提到 120（计划 B-6 方案 B 的遗留疑问）

````markdown
---
title: "[G0-ADJ-17] printWidth 是否从 100 提到 120（计划 B-6 方案 B 的遗留疑问）"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- `printWidth` 是否从 **100** 提到 120（计划 B-6 方案 B 的遗留疑问）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 17 项（源列「出处」：`16-b6-format-report.md:201`、`.prettierrc`）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：建议**不改**（改动即再一次全量格式化，收益不明）
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `16-b6-format-report.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-18 —— B-3 提交2：LICENSE 主体 / version 取 0.1.0 还是 2.0.0 /…

⚠ 派生信号（**非结论**）：出处 GAP 全部为无保留意见的 `resolved`（GAP-018 = resolved（M0 / B-3 提交2））。若本项问的就是该 GAP 本身，则已实质裁决，只需在决策记录补一行归档结论并关闭本草稿；若问的是流程（例如「是否回溯改判历史报告」），信号不成立，仍需裁决。

````markdown
---
title: "[G0-ADJ-18] B-3 提交2：LICENSE 主体 / version 取 0.1.0 还是 2.0.0 / CHANGELOG 的…"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- B-3 提交2：LICENSE 主体 / `version` 取 `0.1.0` 还是 `2.0.0` / CHANGELOG 的 M0 条目

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-04

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 18 项（源列「出处」：GAP-018；`wp-tracker.md` §1.1 M0-04）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-018「版本不一致、缺 LICENSE、repository 为空」＝ `status: resolved（M0 / B-3 提交2）`｜`priority: P1`｜目标 M0-04
- 外部条件：需 包维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：必须维护者提供，M0 不擅自选定
- 标签派生依据：type ← 「需谁定」= 包维护者；priority ← 被引 GAP 的优先级唯一（P1）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `wp-tracker.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-19 —— CI 从未在远端运行 → GAP-022 保持 deferred + blocked-on

````markdown
---
title: "[G0-ADJ-19] CI 从未在远端运行 → GAP-022 保持 deferred + blocked-on"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- CI 从未在远端运行 → GAP-022 保持 `deferred` + blocked-on

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-13（G-1）/ M8 收口

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 19 项（源列「出处」：GAP-022、`17-g1-ci-report.md` §6）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-022「无 CI/CD、无发布流水线、无依赖安全审计」＝ `status: deferred（blocked-on 推送凭证）`｜`priority: P1`｜目标 M0-13（G-1）/ M8 收口
- 外部条件：需 包维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：走 §9-②；不得以「文件存在」替代「跑过」
- 标签派生依据：type ← 「需谁定」= 包维护者；priority ← 被引 GAP 的优先级唯一（P1）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `17-g1-ci-report.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-20 —— G-2 复核时发现 生成器自身也有硬编码瞬时值与无条件 PASS：gen-backlog.py…

````markdown
---
title: "[G0-ADJ-20] G-2 复核时发现 生成器自身也有硬编码瞬时值与无条件 PASS：gen-backlog.py:532 写死「54 条…"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- G-2 复核时发现 **生成器自身**也有硬编码瞬时值与无条件 `PASS`：`gen-backlog.py:532` 写死「54 条」（实测已 56），`:537` 的被禁优化行不派生却恒判 PASS —— 已回写生成器改为派生 + 引外部命令（产物重跑后自洽：`§8.3 达成度 5 + 解除条件 51 = 56`）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 20 项（源列「出处」：本记录 §5 的 `evidence/G-2/raw/g2-evidence-e418818.txt`）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：建议与第 12 项合并进同一条新 GAP（同属「门禁自判绿灯」失效类），并追认本次回写
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `gen-backlog.py`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-21 —— format:check 与 lint 只覆盖 src/（实测 package.json：pr…

````markdown
---
title: "[G0-ADJ-21] format:check 与 lint 只覆盖 src/（实测 package.json：prettier --che…"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- `format:check` 与 `lint` 只覆盖 `src/**`（实测 `package.json`：`prettier --check "src/**/*.ts"`、`eslint src/ --ext .ts`，仓库无 `.prettierignore`）→ 本批新增的 `.py`/`.sh` 工具与全部 `docs/**` 从未进过格式化门禁。扩围会立刻变红：`prettier --check 'docs/**/*.md'` **126/165 不合规（exit=1）**、`docs/**/*.json` **5/7（exit=1）**、`.py` 无 parser（**exit=2**）；实证 = 本批 `check-record-consistency.py` 有 7 行超 `printWidth:100`（最长 116）而门禁全程 exit=0

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` §13 第 21 项（源列「出处」：`evidence/G-2/raw/g2-evidence-e418818.txt` 的「门禁覆盖范围实测」段）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：M1 分两步扩围（先 `.prettierignore` 圈定 `docs/baseline/**/raw`，再按目录逐个纳入），**M0 不做 docs 全量格式化**（会再造一个巨型 commit，与 B-6 的隔离原则冲突）
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `check-record-consistency.py`（当前不存在，若为待新建文件则忽略）
- `package.json`
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-22 —— F-3 当时判定「README 指标已校正」而漏掉了安装可达性，是否回溯把 F-3 的完成度改…

⚠ 派生信号（**非结论**）：出处 GAP 全部为无保留意见的 `resolved`（GAP-017 = resolved（M0 / F-3）、GAP-057 = resolved（M0 / B-3 提交2））。若本项问的就是该 GAP 本身，则已实质裁决，只需在决策记录补一行归档结论并关闭本草稿；若问的是流程（例如「是否回溯改判历史报告」），信号不成立，仍需裁决。

````markdown
---
title: "[G0-ADJ-22] F-3 当时判定「README 指标已校正」而漏掉了安装可达性，是否回溯把 F-3 的完成度改记为「部分完成」"
labels: ['phase:m0', 'priority:p1', 'type:documentation']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- F-3 当时判定「README 指标已校正」而**漏掉了安装可达性**，是否回溯把 F-3 的完成度改记为「部分完成」

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-10 / M0-04、M0-10（F-3）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 22 项（源列「出处」：GAP-017 的「F-3 复核漏项」段、GAP-057）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-017「README 指标与实际不符」＝ `status: resolved（M0 / F-3）`｜`priority: P1`｜目标 M0-10（F-3）
- GAP-057「README 的 `npm install @regalpine/generative-art` 不可执行（包从未发布）」＝ `status: resolved（M0 / B-3 提交2）`｜`priority: P1`｜目标 M0-10 / M0-04
- 外部条件：需 维护者 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：不改历史报告的正文（GAQ-13-02 §10.3），以 GAP-057 + 本条并列留痕即可
- 标签派生依据：type ← 「需谁定」= 维护者；priority ← 被引 GAP 的优先级唯一（P1）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-23 —— migration-backlog.md 头部的「基线 commit / 生成时间」仍是生成器…

````markdown
---
title: "[G0-ADJ-23] migration-backlog.md 头部的「基线 commit / 生成时间」仍是生成器内写死字面量"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- `migration-backlog.md` 头部的「基线 commit / 生成时间」仍是生成器内写死字面量

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 23 项（源列「出处」：`gen-backlog.py:173`）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：随 §13 第 11 项（GAP-056 派生链重建）一并处理，或让生成器读 `git rev-parse HEAD`
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `gen-backlog.py`（当前不存在，若为待新建文件则忽略）
- `migration-backlog.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-24 —— §13 第 12 项若获批新开 GAP，将占用 GAP-058

⚠ 派生信号（**非结论**）：出处 GAP 全部为无保留意见的 `resolved`（GAP-057 = resolved（M0 / B-3 提交2））。若本项问的就是该 GAP 本身，则已实质裁决，只需在决策记录补一行归档结论并关闭本草稿；若问的是流程（例如「是否回溯改判历史报告」），信号不成立，仍需裁决。

````markdown
---
title: "[G0-ADJ-24] §13 第 12 项若获批新开 GAP，将占用 GAP-058"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- §13 第 12 项若获批新开 GAP，将占用 **GAP-058**；GAP-057 已被 README 缺陷占用，两者不得混号

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：M0-10 / M0-04

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 24 项（源列「出处」：§13 第 12 项、GAP-057 正文「编号说明」）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- GAP-057「README 的 `npm install @regalpine/generative-art` 不可执行（包从未发布）」＝ `status: resolved（M0 / B-3 提交2）`｜`priority: P1`｜目标 M0-10 / M0-04
- ⚠ GAP-058 **尚未建档**（编号诉求见 §13 第 24 项）—— 若本项获批需先占号
- 外部条件：需 维护者 + 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：裁决第 12 项时按 GAP-058 建档；`tally-gaps.mjs` 强制 ID 连续，跳号会直接失败
- 标签派生依据：type ← 「需谁定」= 维护者 + 架构负责人；priority ← 被引 GAP 的优先级唯一（P1）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `tally-gaps.mjs`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-25 —— WP 状态口径不对称：M0-07 标 done 而其唯一遗留正是本 Gate 未获批准，M0-…

````markdown
---
title: "[G0-ADJ-25] WP 状态口径不对称：M0-07 标 done 而其唯一遗留正是本 Gate 未获批准，M0-08 因同一原因标 pa…"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- WP 状态口径不对称：M0-07 标 `done` 而其唯一遗留正是本 Gate 未获批准，M0-08 因同一原因标 `partial`

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 25 项（源列「出处」：`wp-tracker.md` §1 / §1.1 / §5.22）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 维护者 + 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：二选一并写进状态词表：要么两者都 `partial`，要么新增 `done-gate-pending`；不建议都 `done`
- 标签派生依据：type ← 「需谁定」= 维护者 + 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `wp-tracker.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-26 —— 「工具声明的判定 ≠ 实现的判定」是否合并为一个 GAP 立项（本批已在 tally-gaps…

````markdown
---
title: "[G0-ADJ-26] 「工具声明的判定 ≠ 实现的判定」是否合并为一个 GAP 立项（本批已在 tally-gaps.mjs、check-r…"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 「工具声明的判定 ≠ 实现的判定」是否合并为一个 GAP 立项（本批已在 `tally-gaps.mjs`、`check-record-consistency.py` 首版、`audit-plan-coverage.py` 三处独立命中）

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 26 项（源列「出处」：R-1.4 第 1/4/5 点、§13 第 12 项）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：与第 12 项合并为 GAP-058，判定标准定为「每条门禁声明必须有对应注入用例」
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `audit-plan-coverage.py`（当前不存在，若为待新建文件则忽略）
- `check-record-consistency.py`（当前不存在，若为待新建文件则忽略）
- `tally-gaps.mjs`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````


### ADJ-27 —— 是否为证据脚本增设静态门禁：禁止把结论锚在可变引用上（worktree add … HEAD、…

````markdown
---
title: "[G0-ADJ-27] 是否为证据脚本增设静态门禁：禁止把结论锚在可变引用上（worktree add … HEAD、把 git rev-pa…"
labels: ['phase:m0', 'priority:p1', 'type:architecture']
---

## Objective

裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：

- 是否为**证据脚本**增设静态门禁：禁止把结论锚在可变引用上（`worktree add … HEAD`、把 `git rev-parse HEAD` 的值写进结论文本等），命中即 `exit≠0`

**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：非 M0（治理裁决）

**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）

## Scope

### Included

- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录
- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节

### Excluded

- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）
- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）
- 不在裁决前预先落地方案（先裁决后实施）

## Specification References

- `docs/gates/G0-decision-record.md` R-1.5 第 27 项（源列「出处」：R-1.4 第 6 点、`wp-tracker.md` §5.23）
- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）
- `docs/governance/labels.md` §1（标签有限词表）

## Dependencies

- 无登记册条目依赖（纯口径裁决）
- 外部条件：需 架构负责人 判定；执行方不自行选定

## Implementation Notes

- 执行方建议（原文照录，非结论）：建议并入第 26 项的立项范围，追加一条判定标准「证据脚本的输入必须是不可变标识」；纯 grep 可实现，误报低
- 标签派生依据：type ← 「需谁定」= 架构负责人；priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）
- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`
  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标

## Deliverables

- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）
- `wp-tracker.md`（当前不存在，若为待新建文件则忽略）
- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除

## Acceptance Criteria

- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）
- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由
- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过
- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽

## Verification

- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`
- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）
- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0
- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0
- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件

## Risks

- 无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号

## Definition of Done

- [ ] 基线四项已对比并记录（`typecheck` / `typecheck:test` / `lint` / `test`），偏差已说明原因
- [ ] 登记册已同步（涉及的 GAP / RSK / DEBT / ADR 状态与索引表一致），且对应 `tally-*.mjs` 自检通过
- [ ] 原始证据已置于 `evidence/<task-id>/raw/`，摘要置于 `derived/`，并在 `wp-tracker.md` 更新状态
- [ ] 未直接编辑生成物：需要补注时已回写生成器，且重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空
- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过
````

---

## 3. 复算与自检

```bash
python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only
python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control-drafts.py
```

断言清单见生成器 docstring（A1～A6）。任何一条不满足都抛 `AssertionError` 而非静默产出残缺草稿。
