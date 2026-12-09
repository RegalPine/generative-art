# F-4 取证报告：`docs/API_REFERENCE.md` 处置（M0-10 / GAP-035）

- 起点 commit：`1a66076`（F-3 补充）
- 计划条款：`:384-389`（选项 **A** 已被计划推荐，且其前置条件「E-3 能在 M0 内完成」**已成立** → 选 A 有效）
- 交付：新增 `docs/API_REFERENCE.md`（**471 行** = 20 行头部区（第 1–17 行声明 + 空行 +
  `---` + 空行，第 21 行起为 `# API Reference`）+ **451 行恢复正文**）、
  README「API 文档」小节加 ⚠ 注、`architecture-gaps.md` GAP-035 → `resolved`、
  ADR-IMP-022 **MR4** 标注已满足

## 1. 取证：删除与末次修改（`git log` 一手输出）

| 事实               | 实测值                                                     |
| ------------------ | ---------------------------------------------------------- |
| 删除提交           | `74467f5 chore(docs): remove outdated documentation files` |
| 删除时间           | **2026-12-09 21:24:06 +0800**                              |
| 该提交删除的文件数 | **14** = 13 份旧 V1.x 规范 + `docs/API_REFERENCE.md`       |
| 末次修改提交       | **`5b35032`（2026-10-29 15:39:55）**                       |
| 恢复的正文行数     | **451**                                                    |
| 正文小节数         | H2 = 16，H3 = 24（合计 40）                                |

## 2. 恢复的忠实性：sha256 相同（不是「大致一致」）

```
$ git show 5b35032:docs/API_REFERENCE.md            > /tmp/orig.md
$ tail -n +21 docs/API_REFERENCE.md                 > /tmp/restored-body.md
$ diff /tmp/orig.md /tmp/restored-body.md            # 无输出
$ sha256sum /tmp/orig.md /tmp/restored-body.md
6ea4a1c2f147f68ff5696c457dcd51d2e96642c6417a1859ce3d69f0b4a01b0d   （两者相同）
```

即：**除顶部声明头外，正文一个字节都没改**。这是选项 A「零代码风险」承诺的直接证据；
若只做「目测一致」则无法排除无意篡改。

## 3. 声明头：计划措辞与实测不符之处的处置

计划 `:385` 给的模板是「本文件为 **2026-10-07 之前**的历史快照」。
但 `git log` 实测末次修改是 **2026-10-29**（`5b35032`）→ 若照抄模板会写入一个**错误日期**，
正好违背本计划「以实测取代声明」的立场。故声明头按实测改写，并在括号内**保留对计划原文的引用**，
使读者知道这是一次有意偏离而非笔误。

声明头同时逐条列出恢复时核对出的与当前实现的偏差（每条给 GAP 编号 + 修复阶段）：
`renderer` 配置（GAP-005）、`setPreset()`（GAP-006）、语义参数（GAP-001）、
`Version: 2.0.0`（GAP-018 / GAP-038，待 B-3 用户决策）。

⚠ 声明头里的**行号引用一度写错**：初稿按恢复前的位置写「第 41 / 62 行」，
加了 20 行声明头后实际位于第 **61 / 82** 行。已用 `grep -nE` 复核后校正 ——
这与 E-6 的教训同类：**引用必须按文件当前内容生成，不能沿用记忆值。**

## 4. GAP-035 解除条件：两个前提分别实测

解除条件原文：「两处链接均可解析，且恢复的 API_REFERENCE 带『历史快照，非权威』声明」。

| 前提                               | 验证方法                                                                                                 | 结果                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ① README → `docs/API_REFERENCE.md` | 扫描 README 全部 `](./…)` 相对链接并 `os.path.exists` 检查                                               | 该链接**已可解析**；唯一剩余缺失是 `./LICENSE`                         |
| ② GAQ-00-01 §11 关联表可解析       | 解析 `docs/writing-block.md` F-2 补注后的映射表：**11 数据行**，提取其中 `` `docs/…md` `` 路径存在性检查 | 引用 **10 个现存路径全部存在**；余 1 行显式标注「无对应条目」→ GAP-051 |
| ③ 声明头                           | 见 §2/§3                                                                                                 | ✓ 「⚠ 历史快照（non-normative）」+ 权威清单指向                        |

**`./LICENSE` 坏链不计入本条**：GAP-035 只覆盖 API_REFERENCE 与 §11；LICENSE 属
GAP-018（`package.json` 声明 MIT 但文件不存在），需用户提供版权主体，归 B-3 提交2。

## 5. ADR-IMP-022 MR4：已满足（核实过程）

MR4 要求恢复件的 `./auto` 说明与 §6 第 4 条口径一致（选择器 `canvas[data-generative-art]`、**废弃** `ga-auto`）。

- 恢复件 `:389` `### Auto Init` → `:393` `// Scans DOM for [data-generative-art] elements`
- 全文件 `grep -n 'ga-auto' docs/API_REFERENCE.md` → **0 命中**
- 实现侧 `src/adapter/auto/index.ts:45` = `root.querySelectorAll('canvas[data-generative-art]')`

→ 三者一致，MR4 **天然满足**（原文档未使用被废弃的说法），已在 ADR 内就地标注取证行号。

## 6. README 加注（计划：「链接保留但加注」）

```md
> ⚠ 该文件是 **2026-10-29 之前的历史快照**（曾在 `74467f5` 被删除，M0 的 F-4 恢复并加了声明头），
> 其中的 `renderer` 配置、`setPreset()`、语义参数等描述**与当前实现不一致**。
> 权威 API 清单是 `docs/baseline/2026-12-09/public-api-inventory.md`（376 个导出符号），
> 并由 `src/public-api.snapshot.test.ts` 锁定。
```

README 213 → **218 行**。本批仍**不对 README 跑 prettier**（理由见 `13-f3-readme-report.md` §1）。

## 7. 执行中发现并修正的两处既有缺陷

1. **`architecture-gaps.md` GAP-017 索引行是 10 列**（表格应为 9 列）—— 我在 F-3 改状态时
   误留了一个重复的尾部 `| E2 |`，会破坏该表渲染。本批修回 9 列，并复核
   **§1 全部 54 行现均为 9 列**。
2. **§3 的「实测输出」快照块在 F-3 漏更**：仍写 `resolved:6 / planned:3`。
   本批随 GAP-035 一并重跑 `tally-gaps.mjs` 刷新为 **`resolved:8 / planned:1`**，
   并在该块下方加了 ⚠ 说明（登记册内嵌的命令输出本身就是第二份易漂移事实，
   而 `tally-gaps.mjs` 不校验它 —— 是否纳入 CI 归 **G-1** 决策，本批不改脚本口径）。

## 8. 未改动项及理由（避免「顺手改」）

| 文件                                               | 未改动的原因                                                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `docs/specs/INDEX.md`                              | 其头部明示「数据源唯一 … 请勿手工增删下表行」；且范围定义为 `docs/writing-block*.md` + `IMPLEMENTATION_PLAN.md` = **110**，非 GAQ 文档本就不在范围内。手工加行会造成派生物与源不一致 |
| `.../F-2/derived/spec-index.json`                  | 是 F-2 时点的**冻结快照**（当时 API_REFERENCE 确实不存在，故 `含 API_REFERENCE 的行 = []`）。GAP-035 的 `evidenceIds` 引用它作为**当时的证据**，不应回溯修改                         |
| `docs/baseline/2026-12-09/public-api-inventory.md` | 由 `evidence/tools/scan-public-api.mjs` 从 **`src` 源码**采集，与该文档无依赖关系 → 恢复动作**不影响** 376/378 口径                                                                  |
| `docs/writing-block.md`                            | F-2 已完成 §11 修复（本批复核 11 行映射仍全部可解析）；prettier 禁用纪律同样适用                                                                                                     |

## 9. 基线对比四项（本批零 `src` 改动）

| 项                       | 基线（A-3～A-6）     | 本批实测                 | 变化 |
| ------------------------ | -------------------- | ------------------------ | ---- |
| `npm run typecheck`      | exit 0               | **exit 0**               | 无   |
| `npm run typecheck:test` | exit 0               | **exit 0**               | 无   |
| `npm run lint`           | 0 error / 14 warning | **0 error / 14 warning** | 无   |
| `npm run test`           | 9 files / 127 passed | **9 files / 127 passed** | 无   |

`tsc` 的 exit code 用 `npm run X >/dev/null 2>&1; echo $?` 单独采集 —— 接在管道后的
`$?` 属于 `tail`，不可信（本轮首次采样即因此差点误读）。本批 diff 不含任何 `src/**`
与 `package.json` 改动，四项不变是**预期结果**而非巧合。

## 10. 提交前实测（原始输出摘录）

| 校验器                | 关键输出                                                                              |
| --------------------- | ------------------------------------------------------------------------------------- |
| `tally-gaps.mjs`      | `字段缺失小节数=0`、`词表违规数=0`、**✓ 自检通过**；状态分布 `resolved:8 / planned:1` |
| `tally-risks.mjs`     | **✓ 自检通过**；既有告警 `RSK-IMP-023 高/高=25 推导 Critical ≠ 声明 High` 非本批引入  |
| `tally-debt.mjs`      | **✓ 自检通过**（`未使用类目=Rendering Debt → 文档已声明留空理由 ✓`）                  |
| `tally-adrs.mjs`      | **RESULT: PASS**、`编号连续 009..024 = YES`                                           |
| `check-forbidden.mjs` | `F-1 清单行数=15`、`生产路径=0 测量/快照=0`、`悬空数=0`、**RESULT: PASS**             |

`migration-backlog.md` 由 `gen-backlog.py` **重跑**（非手改）：输出仍为
`GAP 条目=54 分阶段=M0:14 M1:22 M2:4 M3:3 M4:1 M5:4 M6:2 M7:2 M8:2`，
**GAP-035 规模列变为「—（M0 已闭环）」**（prettier 后位于 `migration-backlog.md:163`）。
prettier 之后复核两个文件的表格「拆散位置: 无」。

## 11. 遗留（不属 F-4）

| 项                                                                              | 归属                    |
| ------------------------------------------------------------------------------- | ----------------------- |
| `./LICENSE` 坏链 + `package.json` 的 repository/author                          | B-3 提交2（待用户决策） |
| 登记册内嵌 tally 快照是否纳入 CI 校验                                           | G-1                     |
| GAP-035 的 §8.3 ⑤⑥（验收责任人批准）                                            | G-2                     |
| `evidence/F-2` 无 `raw/` 目录（仅 `derived/`）—— 计划 F-5 要求 raw/derived 分离 | F-5 / G-2 复核          |
