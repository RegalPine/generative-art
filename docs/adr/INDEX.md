# ADR 索引（M0 / F-6）

> 本目录是 M0 第 16 号交付物（F-6 / M0-08 / T0-15）。建档结构依据 **GAQ-13-01 §4.3 十五段**，
> 见 `docs/writing-block (99).md:220-267`。校验脚本：
> `node docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs`

## 0. 建档现状总览

| 编号区间               | 已按 §4.3 建档 | 仅单行登记 | 外部引用文件数（不含 `writing-block*`）                      |
| ---------------------- | -------------- | ---------- | ------------------------------------------------------------ |
| **ADR-IMP-001 ～ 008** | **0 / 8**      | 8（全部）  | **2**（均出自 `docs/IMPLEMENTATION_PLAN.md`，指向 006、007） |
| **ADR-IMP-009 ～ 024** | **16 / 16**    | 0          | 大量（登记册 + 计划 + README 指引）                          |
| **ADR-IMP-025**        | **1 / 1**      | 0          | M1 外观接线批次（**非 M0 交付**，见 §1 末行）                |

**结论**：M0 交付了 009～024 全部 16 份，但 **001～008 存在建档缺失**，登记为 **GAP-054**
（见 §3）。025 是 M0 之后（2026-12-11 外观参数接线批次）按同一 §4.3 十五段结构续号的决策，
不计入「M0 交付 16 份」这一历史口径 —— 基线报告里出现的「16 份 ADR」指的是 M0 集合，仍然成立。

## 1. ADR 清单（M0 交付的 16 份 + 1 份 M1 续号）

状态依据 GAQ-13-01 §5.2 生命周期；`Accepted ≠ 已实施`（§5.3，`:340`）。

| ADR                   | 主题                   | Status       | 实施               | Importance | 阻塞 M1    | 决议要点                                                                                                                |
| --------------------- | ---------------------- | ------------ | ------------------ | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| [009](ADR-IMP-009.md) | 六层定义冲突           | Accepted     | 部分               | **D0**     | **是**     | 采纳 GAQ-01-07/GAQ-02 六层；Renderer 移出；**目录名冻结**；映射表 §10                                                   |
| [010](ADR-IMP-010.md) | Field 归属             | Accepted     | 未                 | D1         | **是**     | `src/field/` = Pattern 的生成规则子域；不动目录、不改约 30 导出                                                         |
| [011](ADR-IMP-011.md) | Composition → Layout   | Accepted     | 未                 | D1         | **是**     | `src/composition/` = Layout 现有实现；M1-04 重建契约；`density` **3 文件 4 处**消歧                                     |
| [012](ADR-IMP-012.md) | Color 独立             | Accepted     | 未                 | D1         | **是**     | Color 独立层；不移动 `material/color.ts`；M1-06 建 `src/color/` 契约 + re-export                                        |
| [013](ADR-IMP-013.md) | Gate 编号              | Accepted     | 未                 | D1         | 是（治理） | 权威源 = **GAQ-12-03 §7.2**；GAQ-12-01 §15.1 待修订；G7 覆盖 M7+M8                                                      |
| [014](ADR-IMP-014.md) | 视觉质量归属           | **Proposed** | —                  | D2         | 否         | 不决议；归 M5 判据 / M7 实现；禁止用 determinism 冒充视觉证据                                                           |
| [015](ADR-IMP-015.md) | Preset 8 vs 60         | **Proposed** | —                  | D2         | 否         | 不决议；实测冻结为 60（差额 52）；归 M6，前置依赖 014                                                                   |
| [016](ADR-IMP-016.md) | Scene 承载绘制命令     | Accepted     | 进行中             | D1         | 否         | M2 转正：Option B 过渡 → Option A 终态；命令权威落 `renderer.RenderScene`；批末移除公共 `Scene.drawCommands`（GAP-003） |
| [017](ADR-IMP-017.md) | 单包 vs Monorepo       | **Accepted** | 沿用现状           | D2         | 否         | M8 裁定单包 + 子路径导出，不迁 Monorepo；`dependencies={}` 不退化；`sideEffects` 隐患核实为非活动缺陷                   |
| [018](ADR-IMP-018.md) | 规范命名与索引         | **Proposed** | **部分**           | D2         | 否         | M0 只建索引（已交付）；重命名 + GAQ-10-05 去重归 M8                                                                     |
| [019](ADR-IMP-019.md) | 规范冻结批次           | **Proposed** | —                  | D1         | 否         | 不执行冻结；第一批枚举合计 **23** vs 计划称 **22**（差额待 G-2 裁定）                                                   |
| [020](ADR-IMP-020.md) | M0 WP 编号冲突         | Accepted     | 未                 | D1         | 是（治理） | 执行 ID = PLAN §6.3 的 M0-01～14；GAQ-12-01 §5.2 **增映射列不改号**                                                     |
| [021](ADR-IMP-021.md) | 历史证据失效           | Accepted     | 未                 | D2         | 否         | `.playwright-cli/`（96 文件/69 MB）标 `invalidated` 保留；三条失效依据                                                  |
| [022](ADR-IMP-022.md) | `src/auto.ts` 处置     | Accepted     | **已实施**         | D1         | 是         | 改为 re-export `autoInit`；定性为**修复既有契约**非新增能力                                                             |
| [023](ADR-IMP-023.md) | `./styles.css` 处置    | Accepted     | **已实施**         | D1         | 是         | 移除幽灵导出；论证**不构成破坏性变更**（从未可解析）                                                                    |
| [024](ADR-IMP-024.md) | M0 代码改动边界        | Accepted     | **含修正**         | **D0**     | 是         | 双层边界（可观察性判据 + 白名单）+ **§6.5 追溯性修正条款**                                                              |
| [025](ADR-IMP-025.md) | 外观参数通道（**M1**） | Accepted     | **已实施（部分）** | D1         | 否         | `appearance` 独立契约 + stage 注入 + legacy 末端 shim；**`preset.material` 一级刻意未接**（§6.4 偏离，待用户复核）      |

**统计**：`Accepted` 12 份（其中 **已实施** 3 份：022、023、025；含修正条款 1 份：024；017 M8 裁定 Accepted-沿用现状）；
`Proposed` 5 份（014、015、018、019 + 016 已转 Accepted）。阻塞 M1 的 009～012 全部 `Accepted` ✓（计划 §6.7 出口条件）。
⚠ 025 是 M0 之后的续号（2026-12-11 外观接线批次），不属「M0 交付 16 份」口径；其 §6.4 记录了对
已批准方案的**单点偏离**，G-2 复核须一并处理。

## 2. 结构约定与可复核性

每份文件必须含 GAQ-13-01 §4.3 的十五段，本项目落地为：

```
## Metadata → ## 1. Context → 2. Problem Statement → 3. Constraints → 4. Decision Drivers
→ 5. Considered Options → 6. Decision → 7. Rationale → 8. Consequences → 9. Compatibility Impact
→ 10. Migration Requirements → 11. Implementation Plan → 12. Verification Criteria
→ 13. Risks → 14. Review Conditions → 15. References
```

**硬性规则**（由 `tally-adrs.mjs` 机器校验，不可仅靠人工承诺）：

- R1 十五段齐全（含 `## 6. Decision` 与 `## 5. Considered Options`）
- R2 `## 5. Considered Options` 至少 **2 项**（计划 F-6 原文要求 ≥2；本项目实际均 ≥3）
- R3 `## 15. References` 至少 1 行指向 `docs/baseline/2026-12-09/…` 且带 **`:行号`**（计划硬要求 → 违规即 FAIL）
- R4 `## 15. References` 至少 1 行指向 `src/…` 源码且带 **`:行号`**
  —— ⚠ **脚本实现为信息项**（打印 `src行号引用=Y/N`，**不计违规**）。理由：计划 `:400` 的硬要求只有
  「`## References` 指向 `docs/baseline/<date>/` 的具体文件:行」，若把 R4 也做成硬门禁会凭空加严、
  使 8 份 ADR 被误判。保持本表与脚本一致，如需升级为硬门禁须先修订计划并留下决策记录。
- R5 `Status` 字段只能取 GAQ-13-01 §5.2 词表值
- R6 引用规范时必须**双写**「编号 + 当前路径」（ADR-IMP-018 §6 第 5 条）—— 人工约定，脚本未覆盖

**单批准人偏差（全局适用）**：GAQ-13-01 §6.1（`:379`）要求 D0 决策避免提出/批准/验证同一主体。
本仓库为**单一维护者**，该条**未被满足**；16 份 M0 ADR + 025 共 **17 份**的 `Accepted` 均在各自 §14 显式披露此偏差，
统一须在 **G-2 G0 Gate 决策记录**中由用户复核确认。

## 3. GAP-054：ADR-IMP-001 ～ 008 未按 §4.3 建档

**事实（实测）**：这 8 份决策**仅以单行形式**存在于
`docs/writing-block (93).md:1149-1181`（GAQ-12-01 §20「架构决策记录（ADR）」），
每条形如：

```md
### ADR-IMP-004：Scene 与 Render Graph 分离

决定：Scene Model 不直接承担后端渲染执行职责。
```

内容**只有标题 + 一句"决定："**。逐份清点：

| ADR         | GAQ-12-01 §20 原文标题       |
| ----------- | ---------------------------- |
| ADR-IMP-001 | 采用九阶段实施路线           |
| ADR-IMP-002 | 先建立工程基线               |
| ADR-IMP-003 | 核心语义贯通优先             |
| ADR-IMP-004 | Scene 与 Render Graph 分离   |
| ADR-IMP-005 | 先建立可靠 Renderer Contract |
| ADR-IMP-006 | Worker 采用受控引入策略      |
| ADR-IMP-007 | 测试从早期阶段开始           |
| ADR-IMP-008 | 阶段完成必须经过验收         |

**缺失项（对照 §4.3 十五段）**：无 Status、无 Date、无 Decision Owner / Reviewers、
无 Importance、无 Reversibility、**无 Considered Options**（因而无法判断放弃了什么）、
无 Consequences、无 Compatibility Impact、无 Verification Criteria、无 Review Conditions、
无 References，也**不存在** §5.4 要求的状态变更历史载体。

**影响**：这 8 份恰是**最顶层的路线决策**（九阶段、基线优先、Scene/RenderGraph 分离、
Renderer Contract、Worker 受控、测试前移、阶段验收）。它们不可审计、不可追溯、
其可逆性与审批人均无记录，而 M0 的四份登记册与 ADR-IMP-009～024 全都建立在这些前提之上。

**定级**：`Documentation Drift` / **Medium** / **P1**（不阻塞 M1 —— 其结论在语义上与
009～013 相容且无冲突证据；但阻塞"治理体系自证合规"）。

**处置建议**：由 M8 规范修订批次（与 ADR-IMP-018 的重命名、ADR-IMP-019 的第二批冻结同批）
补建 8 份正式 ADR 文件；M0 内**不**代为补写，因为补写需要伪造
`Date` / `Decision Owner` / `Considered Options` 等**当时并未记录**的字段 ——
按「无证据不虚构」原则，宁可登记缺失，不可倒填历史。

## 4. 交叉引用速查：规范编号 → 文件

本仓库规范文件名与编号无关（ADR-IMP-018 §1），故提供映射。以下为**本目录实际引用到**的条目：

| 规范编号       | 文件路径                                        | 本目录用途                                                                                                                                                              |
| -------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAQ-00-01      | `docs/writing-block.md`                         | 009 §15（§4.4 旧六层、§4.6）、022 §15（§3.5）；§4.4 旧六层 **待修订（ADR-IMP-009）**——冻结前须加正文注记或显式排除（ADR-IMP-019 §3 C4 / KI-05），正文注记归 M8          |
| GAQ-01-07      | 见 `docs/specs/INDEX.md`（F-2）                 | 009/010/011/012 的六层定义依据                                                                                                                                          |
| GAQ-02-01～06  | 同上                                            | 010（02-02）、011（02-03）、012（02-05/06）                                                                                                                             |
| GAQ-12-01      | `docs/writing-block (93).md`                    | 013 §15（`:969` §15.1）、020 §15（`:340-347` §5.2）、**§20 = GAP-054 对象**；§15.1/§5.2 Gate/WP 编号 **待修订（ADR-IMP-013 / ADR-IMP-020）：增映射列不改号**，正文归 M8 |
| GAQ-12-02      | `docs/writing-block (94).md`                    | 020 §15（§11.2 Issue 模板）                                                                                                                                             |
| GAQ-12-03      | `docs/writing-block (95).md`                    | 013 §15（`:514` §7.2、`:585` §8）、023 §15（§9.3）、024（§20.7）；§7.2 首句「与 GAQ-12-01 保持一致」为 **不实陈述，待对齐（ADR-IMP-013 §6 第 3 条 / KI-06）**           |
| GAQ-12-04      | `docs/writing-block (96).md`                    | 023 §15（`:133` 风险关闭依据）                                                                                                                                          |
| GAQ-12-06      | `docs/writing-block (98).md`                    | 024 §15（技术债接受条件）                                                                                                                                               |
| **GAQ-13-01**  | `docs/writing-block (99).md`                    | **全部 16 份**：`:220-267` §4.3、`:340` §5.2/§5.3、`:347-359` §5.4、`:379` §6.1、`:383-388` §6.2                                                                        |
| GAQ-13-02      | `docs/writing-block (100).md`                   | 021 §15（§10.3、§4.4）、024 §15                                                                                                                                         |
| GAQ-13-09      | `docs/writing-block - 2026-12-09T204123.587.md` | 022 §15（§4.2.14）、023 §15（§4.3）                                                                                                                                     |
| GAQ-12-PLAN-01 | `docs/IMPLEMENTATION_PLAN.md`                   | 020 §15（`:328-348` §6.3、`:46-57` ADR 表、`:499` R-04、`:555` 关键路径）                                                                                               |

## 5. 与其他 M0 交付物的关系

- **上游输入**：E-1 `module-inventory.md`、E-2 `dependency-graph.md`、
  E-3 `public-api-inventory.md`、E-4 `capability-matrix.md` / `architecture-gaps.md`
  提供全部量化事实（各 ADR §1/§15 的行号引用即指向这些文件与源码）。
- **下游约束**：
  - **E-6 `migration-backlog.md`** 顶部须写入 F-1 禁止清单，并引用 024 §6.5 的一次性限定；
  - **G-2 `docs/gates/G0-decision-record.md`** 须复核 §2 的单批准人偏差、
    019 §6 第 2 条的 23/22 计数差额、013 §6 的 Gate 词表、以及 GAP-054；
  - **F-2 `docs/specs/INDEX.md`** 须为 GAQ-02-02 / 02-03 / 02-05 标注"现有实现"（010 MR2、011 MR2、012 MR3）。

## 6. 校验执行记录

由 `tally-adrs.mjs` 生成，勿手工编辑下方代码块。

```console
$ node docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs
=== F-6 ADR 结构校验 ===
ADR 文件数=17（M0 交付 16：ADR-IMP-009..024；其后为 M1+ 续号）
完全合规=17/17
违规项数=0
--- 逐份明细 ---
ADR-IMP-009  options=4  src行号引用=N
ADR-IMP-010  options=4  src行号引用=Y
ADR-IMP-011  options=3  src行号引用=Y
ADR-IMP-012  options=4  src行号引用=Y
ADR-IMP-013  options=4  src行号引用=N
ADR-IMP-014  options=4  src行号引用=N
ADR-IMP-015  options=4  src行号引用=Y
ADR-IMP-016  options=4  src行号引用=Y
ADR-IMP-017  options=4  src行号引用=Y
ADR-IMP-018  options=4  src行号引用=N
ADR-IMP-019  options=4  src行号引用=N
ADR-IMP-020  options=4  src行号引用=N
ADR-IMP-021  options=4  src行号引用=N
ADR-IMP-022  options=4  src行号引用=Y
ADR-IMP-023  options=4  src行号引用=Y
ADR-IMP-024  options=5  src行号引用=N
ADR-IMP-025  options=5  src行号引用=Y
编号连续 009..025 = YES
RESULT: PASS
```

**执行历史（同一脚本的三次运行，如实保留）**：

| 次序 | 时刻                           | 结果                                       | 说明                                                         |
| ---- | ------------------------------ | ------------------------------------------ | ------------------------------------------------------------ |
| 1    | M0 F-6 首次                    | `完全合规=4/16`，`RESULT: FAIL`，12 项违规 | 12 份 ADR 的 References 引用了 baseline 文件但**缺 `:行号`** |
| 2    | M0 F-6 补锚点后                | `完全合规=16/16`，`RESULT: PASS`，0 违规   | 只用**实测行锚点**修复，未编造任何行号                       |
| 3    | 2026-12-11（ADR-IMP-025 续号） | `完全合规=17/17`，`RESULT: PASS`，0 违规   | ⚠ 需同时改校验器：见下条                                     |

**第 3 次运行暴露的校验器缺陷**（本次一并修，属工具修正而非门禁放宽）：`tally-adrs.mjs:166-173`
把连续性区间**硬编码为 009..024**，于是 M0 之后新增的任何合法续号 ADR 都会被判
`编号不连续 → RESULT: FAIL`（实测：未改脚本时加入 025 立即 FAIL）。已改为按实际最大编号推导区间，
**缺口检测能力不变**（009..max 少一个号照样 NO）。原 `ADR 文件数=16（期望 16…）` 的措辞同步改为
「M0 交付 16」，避免被读成「总数必须为 16」。

**修复过程中额外纠正的两处事实错误**（属于对 first-pass 产出的自我审查，非计划要求）：

1. **ADR-IMP-013**：原写「登记册仅引用 `G0` 与 `M*`」缺少可核对锚点 → 改为
   `risks.md:11`（§0 词表）/ `technical-debt.md:10`（§0 约定），并**实测复核**
   `grep -oE '\bG[1-7]\b' docs/registers/{risks,technical-debt}.md` → **0 命中**，结论成立。
2. **ADR-IMP-017**：原把 `05-build-report.md` 转述为「产物 **14** 个清单」→ 实测该文件
   `:31` 标题为「产物清单（**12 个文件**）」，14 是 **B-2 之后**的状态
   （`08-b2-c2-auto-entry-report.md:149` 记录 `12 → 14`，+2 为 `auto-<hash>.d.*` 共享 chunk，即 GAP-042）。
   已改为"当前 14 / 基线 12"双口径并写明引用规范。
   ⚠ 该"基线 = 12、当前 = 14"的区分同样适用于本目录其余 ADR 中出现的「产物 14 个」——
   那些位置表述的是**当前状态未变**，语义正确，但**不得**被下游文档读作"A-6 基线 = 14"。
