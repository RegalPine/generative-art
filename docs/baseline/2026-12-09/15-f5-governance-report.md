# F-5 治理基础设施（M0-12 / T0-16）

- 批次：M0 / F-5｜依据：计划 `:391-394`、GAQ-12-02 §11、GAQ-12-03 §6、ADR-IMP-020 §10/§11/§12
- 起点：`9d86235`（F-4）｜本批提交 SHA 见提交信息（报告落盘时不可自指）
- 运行时影响：**无**（本批只新增文档/模板/脚本，未触碰 `src/**`、`package.json`、`tsconfig*`）

## 1. 交付物

| 文件                                                                         | 行数    | 性质                                              |
| ---------------------------------------------------------------------------- | ------- | ------------------------------------------------- |
| `.github/ISSUE_TEMPLATE/wp-task.md`                                          | 112     | Issue 模板（GAQ-12-02 §11.2 的 10 段结构）        |
| `docs/governance/labels.md`                                                  | 129     | 标签词表（§11.3 原样 25 + 扩展提案 6）            |
| `docs/governance/wp-tracker.md`                                              | 288     | WP/T0/步骤 三套 ID 的状态表（MR1 固定 8 列）      |
| `docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs`                  | 174     | **新校验器**：落地 ADR-IMP-020 V1 + MR1           |
| `docs/baseline/2026-12-09/evidence/tools/gen-plan-steps.mjs`                 | 67      | 步骤快照生成器（V1 的数据源）                     |
| `docs/baseline/2026-12-09/evidence/F-5/raw/`（**7 件**）+ `derived/`（1 件） | —       | 本批证据，见 §6                                   |
| `docs/adr/ADR-IMP-020.md`                                                    | +15/−10 | §11 步骤 3/5 标注、§12 V1/V3 实测、`:25` 37→39    |
| `docs/registers/architecture-gaps.md`                                        | +7/−4   | GAP-037 `analyzing` → `planned` + 达成度/残余偏差 |
| `docs/specs/INDEX.md`                                                        | +2/−0   | GAP-037 解除条件之一（标注 WP 编号权威源）        |

## 2. 计划 F-5 的三项要求 → 逐条落实

| 计划要求（`:392-393`）                                                | 实际交付                                                                         | 判定                                    |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------- |
| `.github/ISSUE_TEMPLATE/wp-task.md`（「按 §11.2 的 9 段」）           | 按规范原文 **10 段**、顺序逐字一致（脚本比对 `顺序一致 = True`）                 | 达成（段数按计划数字会漏一段，见 §3.3） |
| `docs/governance/labels.md`（phase/priority/type/area/status 五组）   | 五组齐全 + 每组补可判定定义 + 6 个扩展提案 + 映射缺口证据                        | 达成                                    |
| `docs/governance/wp-tracker.md`（M0-01～M0-14 + T0-00～T0-25 状态表） | §1（14 WP，MR1 表头）+ §2.1（18）+ §2.2（8 个追加编号）+ §2.3（10 个无编号步骤） | 达成                                    |
| 「证据目录 `raw/` 与 `derived/` 分离且原始证据不可覆盖」（`:393`）    | 本批起用 `evidence/F-5/{raw,derived}`；约定 + 规范映射写入 tracker §3            | 达成，并首次用于自身                    |
| 「阻塞：需远端写权限，若阻塞降级 P2 只交付 wp-tracker」（`:394`）     | **未触发**：三个交付物都是仓库内文本                                             | 见 §8                                   |

## 3. 取证发现的事实偏差（全部一手复跑，非引用记忆）

### 3.1 T0 编号：计划说「6 个任务」，实为 8 个编号 / 6 个条目

计划 `:5` 写「追加 6 个任务（T0-00、T0-19～T0-25）」，而括号内列了 **8 个编号**。
实测解释：追加只占用 **6 个计划条目**（A-0、D-1、D-2、D-3、C-1、C-2），其中
D-3 一条吃掉 T0-21～T0-23 三个编号、T0-24 同时挂 C-1 与 D-4 → **6 条目 / 8 编号**。
不是错误，但表述会让读者按「6」去核对编号。**处理**：tracker §2.2 按编号展开并说明差异，不改计划原文（计划只读）。

### 3.2 计划步骤总数：ADR 自述 37，实测 39

`grep -cE '^### [A-G]-[0-9]+' <M0 计划>` = **39**（A 7 / B 7 / C 5 / D 6 / E 6 / F 6 / G 2，无重号）。
而 ADR-IMP-020 `:25` 与 §12 V1 均写 37 项 → 偏差 2。**处理**：在 ADR 内就地改为 39 并注明「原判 37 项系笔误」，
同时在 tracker §5.9 留证。未新建 GAP 条目——本条属**已登记 GAP-037 的同族事实修正**，且 ADR 是本批正在交付的对象，就地修正优于另开编号。

### 3.3 §11.2「9 段」与原文 10 段冲突

计划 `:392` 称「§11.2 的 9 段」，随后**枚举了 10 个**段名；规范原文
`docs/writing-block (94).md` §11.2 的代码块实测含 10 个 `##`（脚本输出 `## 标题数 = 10`）。
**处理**：以规范原文为准（10 段），差异登记在 tracker §5.5。

### 3.4 §11.3 标签：字面 16 → 展开 25

原文是 16 个反引号字面量，其中 `phase:m0 ～ phase:m8`、`priority:p0 ～ priority:p3` 为范围写法
→ 展开 **25 个** = phase 9 + priority 4 + type 4 + area 6 + status 2（`docs/writing-block (94).md:809-830`）。

### 3.5 PLAN §19 用 7 种类型，§11.3 只定义 4 种 → 9/18 无法直译

可复现（`evidence/F-5/raw/verification-log.txt`）：

```
$ awk '/^\| T0-/{split($0,a,"|"); print a[4]}' docs/IMPLEMENTATION_PLAN.md | sort | uniq -c
   2  analysis   3  architecture   6  build   3  documentation   1  implementation   1  release   2  testing
```

`build`(6) + `analysis`(2) + `release`(1) = **9/18** 在 §11.3 的 `type:*` 中无对应值。
**处理**：加 6 个**待批准**扩展标签（labels.md §2）+ 留证（§3），不擅自改两份权威源之一；判定权交 G-2。

### 3.6 GAQ-12-03 §6.5 要求三类分离，计划 F-5 只写两类

规范原文（`writing-block (95).md:455-477`）除 Raw / Derived 外还含 **Review**（评审证据），
并要求「原始证据不得被摘要或人工编辑后的结果覆盖」。**处理**：目录约定建三类，`review/` 自 G-2 起用。

### 3.7 M0 既有证据未按 raw/derived 分层

实测 6 个 evidence 目录中**只有 `E-2`** 有 `raw/`；`E-6/` 放的其实是生成器而非证据本体；
`tools/` 的 8 个脚本属工具。**处理**：如实写入 tracker §3.1（现 `E-2` 与本批 `F-5` 为仅有的两个分层目录），
并把「新建任务必须建 `raw/`+`derived/`」写进模板 DoD 第 3 条，自 F-5 之后生效。

### 3.8 **M0 执行计划不在仓库内**（本批最重要的结构性发现）

V1 要求「39 项步骤全部被覆盖，无孤儿步骤」，但这 39 个编号的唯一权威源在仓库外；
仓库内 `docs/IMPLEMENTATION_PLAN.md`（GAQ-12-PLAN-01）实测 `grep -cE '^### [A-G]-[0-9]+'` = **0**，
即**没有任何 git 文件**列出这些步骤（A-1「计划纳入版本管理」入库的是 PLAN 规范，非 M0 执行计划）。

**处理**（不伪造可复现性）：

1. 冻结派生快照 `evidence/F-5/derived/m0-plan-steps.json`，含源文件 `sha256 = a8612d73409d0950…`、
   行数 557、39 步 + 各自计划行号；
2. `gen-plan-steps.mjs` 在计划路径不可访问时 **exit 2 硬失败**，绝不退回用 PLAN 猜步骤；
3. `check-tracker.mjs` 只依赖该快照 → V1 现在**可在 CI 复跑**，但其有效性以快照未漂移为前提；
4. 建议「把执行计划纳入仓库」列入 **G-2 判定**（tracker §5.9）。

### 3.9 报告编号的两个既有事实

`docs/baseline/2026-12-09/` 无 `09-*.md`（08 → 10），且 `02-` 前缀被两文件共用 →
「按编号唯一定位报告」不成立；记录在案（tracker §5.6），M1 起新报告不复用前缀。
`10-c-phase-guardrail-report.md:44` 的 `（T0-22）` 与计划 `:254`（D-3 = T0-21～T0-23）冲突 →
以计划正文为准，报告原文不回改，冲突登记在 tracker §5.1。

## 4. ADR-IMP-020 合规矩阵（本批实测）

| 条目 | 要求                                  | 实测                                                                                                | 判定                          |
| ---- | ------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------- |
| MR1  | tracker 表头固定 8 列                 | `check-tracker.mjs` 逐字比对表头                                                                    | **PASS**（脚本判定）          |
| MR2  | 模板 `phase` 词表取 `M0-01..M0-14`    | 模板 WP 勾选清单 **14 项**；但**未把 `M0-NN` 建成 `phase` 标签**（与 §11.3 的 `phase:m0..m8` 冲突） | 目的达成 / **字面偏离** → G-2 |
| MR3  | KNOWN-ISSUES 登记冲突 + 待增映射列    | F-2 已交付（`c913c36`，`KNOWN-ISSUES.md:62-70` KI-06）                                              | PASS                          |
| MR4  | Backlog 顶部重述 GAP 范围             | E-6 已交付（`migration-backlog.md` §1/§6）                                                          | PASS                          |
| MR5  | M8 只增列不改号                       | 未到期                                                                                              | n/a                           |
| V1   | 14 行 + 步骤列非空 + 无孤儿           | `§1 行数 = 14｜被引用步骤数 = 39｜无主步骤 = 0`                                                     | **PASS**                      |
| V2   | §6.4 映射表 8 行 ↔ `(93).md` = 8      | ADR 侧 8 且唯一；`(93).md` `grep -c` = 8                                                            | **PASS**                      |
| V3   | GAP-037 引用本 ADR 且状态 ≠ analyzing | 已迁 `planned`；`analyzing` 2 → 1                                                                   | **PASS**                      |
| V4   | tally-gaps / tally-debt 重跑通过      | 见 §7                                                                                               | **PASS**                      |
| V5   | M8 后 §5.2 含映射列                   | 未到期                                                                                              | n/a                           |

**§11 步骤 3 与步骤 5 的悬空**：步骤 3 原标 `M0（F-5）`、步骤 5 原标 `M0（E-6）`，但 E-6 批次只交付
Backlog、未做状态迁移，F-5 又排在 E-6 之后 → 步骤 5 在 M0 内**无人执行**。本批一并补做并在 ADR 中如实标注
「F-5 补做；原标 E-6 未执行」。教训（tracker §5.11）：ADR 的实施计划表若只写「阶段」不写「验收证据」，
漏做不会被任何校验发现 → G-1 需要求「§12 每条判据对应一个可跑脚本」。

## 5. GAP-037 状态迁移与解除条件核验

- 迁移：`analyzing` → **`planned`**（§1 索引行 + §2.3 小节同步，`tally-gaps.mjs` 复核通过）。
- 解除条件原文：「ADR 定稿并在 `docs/specs/INDEX.md` 标注权威源」。逐条实测：
  - ADR 定稿 → `ADR-IMP-020` Metadata `Status: **Accepted**` ✓（`045bd70`）
  - INDEX.md 标注 → 本批在头部引用块补写「WP 编号权威源」一行 ✓（表格任何行未动，遵守该文件「请勿手工增删下表行」）
- 但仍**不能标 `resolved`**：GAQ-12-01 §5.2 侧的「PLAN WP ID 映射」列属 ADR §11 步骤 6，明确排到 **M8**。
  故按 §8.3 记为 **5/6 已达成 + 3 项残余偏差**（含本条跳级 `analyzing → planned`、无 `in-progress` 中间记录）。
- 状态口径确认后 `migration-backlog.md` 重跑 `gen-backlog.py` + prettier → **git diff 为空**，
  证明 `planned` 不影响 Backlog 派生内容（只有 `resolved` 才改规模列）。

## 6. 证据分层（本批起用的新口径）

```
evidence/F-5/
├── raw/
│   ├── plan-file-sha256.txt           源计划 sha256 + 行数（不可覆盖）
│   ├── plan-step-headings-raw.txt     grep 原始输出（39 行，含行号）
│   ├── verification-log.txt           4 条校验命令的原始输出 + exit code
│   ├── typecheck.txt                  基线四项完整原始 stdout
│   ├── typecheck-test.txt             （共 4 个文件，exit code 见 §7）
│   ├── lint.txt
│   └── test.txt
└── derived/
    └── m0-plan-steps.json             由 gen-plan-steps.mjs 生成，可重跑复现
```

## 7. 校验器与基线对比（exit code 用 `npm run X >/dev/null 2>&1; echo $?` 采集）

| 项                       | 基线（A-3～A-5）     | 本批                                                            | 原始输出                         |
| ------------------------ | -------------------- | --------------------------------------------------------------- | -------------------------------- |
| `npm run typecheck`      | 0 error              | **exit 0**，无诊断                                              | `evidence/F-5/raw/typecheck.txt` |
| `npm run typecheck:test` | 0 error              | **exit 0**，无诊断                                              | `…/typecheck-test.txt`           |
| `npm run lint`           | 0 error / 14 warning | **exit 0**，`14 problems (0 errors, 14 warnings)`               | `…/lint.txt`                     |
| `npm run test`           | 9 files / 127 passed | **exit 0**，`Test Files 9 passed (9)`、`Tests 127 passed (127)` | `…/test.txt`                     |

5 个登记册校验器 + 本批新增 1 个：

| 脚本                          | 结果                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `tally-gaps.mjs`              | ✓ 自检通过（`analyzing:1 / planned:2 / resolved:8`，词表违规 0，字段缺失 0） |
| `tally-debt.mjs`              | ✓ 自检通过（未使用类目 Rendering Debt 已声明理由）                           |
| `tally-risks.mjs`             | ✓ 自检通过                                                                   |
| `tally-adrs.mjs`              | RESULT: PASS（编号连续 009..024）                                            |
| `tally-capability.mjs`        | ✓ 全部行均已归类（rows=78 unmatched=0）                                      |
| **`check-tracker.mjs`（新）** | ✓ PASS（14 行 / 39 步骤 / 无主 0 / 幽灵 0）                                  |

派生快照同步：`architecture-gaps.md` §3 的「实测输出」代码块已刷新为 `analyzing:1 / planned:2`，
并在其后 ⚠ 说明中追加 F-5 的第三次刷新记录（该块不被 `tally-gaps.mjs` 校验 → 仍是易漂移的第二份事实，待 G-1 处置）。

## 8. 远端权限相关：为什么没触发计划的 P2 降级

计划 `:394` 预设 F-5 阻塞于远端写权限。**实测判断**：Issue 模板、标签词表、追踪表都是**仓库内文本文件**，
创建它们不需要任何远端权限；真正需要权限的只有 (a) 在托管平台创建 31 个标签、(b) 建 Project/字段看板与真实 Issue。
因此本批**全量交付三个文件**，仅把 (a)(b) 挂 `status: blocked`（外部依赖 PAT/SSH，不代为猜测凭据）。
在远端就绪前，`wp-tracker.md` 即状态权威源，标签以文本列使用 —— 降级条款不适用。

## 9. 本批自纠（7 处，登记于 tracker §5.8）

首版交付后逐条回核，抓出并回改：`src/auto-entry.contract.test.ts` → 真实为 **`src/auto.test.ts`**；
WP 小结 `done 8` → 脚本统计 **`done 9｜partial 4｜pending 1`**；`labels.md` 头部「15 个标签」→ **字面 16 / 展开 25**；
「12 个任务无法归类」→ **9/18**；PLAN §6.3 行号 `:330-343` → **`:328-345`**；GAQ-12-02 `phase:m0` 行号 `:812` → **`:813`**；
（本批二改）**`labels.md` §1 小标题仍写「15 个」** → 首改只动了头部、漏改小标题，已补。

结论：同一轮内凭记忆写数字的错误达 7 处，**人工纪律不足以支撑治理表的准确性** →
必须脚本化，故本批交付 `check-tracker.mjs` 而不是只写规则文字。

## 10. 遗留与归属

| 遗留                                                    | 归属                         |
| ------------------------------------------------------- | ---------------------------- |
| 远端标签（31 个）与 Project/Issue 创建                  | 外部依赖（PAT/SSH），blocked |
| MR2 的 `phase` 词表冲突、§11.3 vs PLAN §19 类型冲突     | **G-2** 判定                 |
| M0 执行计划是否纳入仓库（V1 复现前提）                  | **G-2** 判定，tracker §5.9   |
| `check-tracker.mjs` 接入 CI；登记册内嵌快照改为脚本生成 | **G-1**                      |
| ADR §12 每条判据须有对应可跑脚本                        | **G-1 / G-2**                |
| 10 个无 T0 编号步骤的排期化                             | M1 起新规范（tracker §5.3）  |
