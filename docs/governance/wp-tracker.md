# WP / Task 追踪表（M0 / F-5 / M0-12 / T0-16）

- ID 语义权威源：`docs/adr/ADR-IMP-020.md` §6 第 3 条 ——
  `M0-NN` = **工作包**（验收与 Issue 单位，源 `docs/IMPLEMENTATION_PLAN.md:328-348` §6.3）；
  `T0-NN` = **任务**（排期单位，源 PLAN §19 `:1121-1140` + M0 计划追加）；
  `A-1…G-2` = M0 计划内的**可执行步骤**，只在本表与交付物注释中出现。
- 状态词表（本文件自定义，与登记册 `status` 字段**不同域**）：
  `done` 已交付且有 commit｜`partial` 主体已交付、余项挂他批｜`blocked` 需仓库外输入｜
  `pending` 已排期未开工｜`n/a` 不在 M0 范围。
- 基线锚点：`5b35032`（`origin/main`，M0 起点）。**提交数的权威口径是命令而不是本行的数字**：
  `git rev-list --count 5b35032..HEAD`。带锚点的抽样实测（每个批次节点一行，故连续无跳号）：
  `e418818` 后 = 30（G-1 三批）、`c5afde7`（PR-18，G-2 决策记录）后 = 31、
  `c7f59df`（PR-18b，run5 复跑）后 = 32、`144c9ba`（PR-18c，完成度审计）后 = 33、
  `a7e3a45`（PR-18d，锚点写法修订）后 = 34、`46ad3bb`（PR-19a，B-3 提交2 落地件）后 = 35、
  `9a28690`（PR-19b，派生链闭环 + Revision R-1）后 = 36、
  `2855610`（PR-19c，锚点修复 + 干净树复跑）后 = 37。
  每条都写成「在某 commit 上用该命令实测 = N」因而**永久为真**；只在批次节点补抽样，
  不维护跨提交累加的总数 —— 无锚点的累加式写法会让本行自身每次修订都过期
  （§5.16/§5.18/§5.21 批评的正是这种写法）。
- 取证纪律：**本表的「证据」列只指向仓库内真实存在的路径**；凡填不出路径的一律写 `—`。

## 1. 工作包（M0-01 ～ M0-14）—— 表头依 ADR-IMP-020 **MR1** 固定

> MR1 原文（`docs/adr/ADR-IMP-020.md:148-149`）：表头固定为
> `WP ID(M0-NN) | 标题 | 优先级 | 规模 | 依赖 | M0 计划步骤(A-1..G-2) | T0-NN | 状态`。
> 标题/优先级/规模/依赖四列**逐字取自 PLAN §6.3（`docs/IMPLEMENTATION_PLAN.md:328-345`，
> 表头 330、数据行 332–345）**，
> 不改写措辞，以保持两份表可 join。证据与遗留另置于 §1.1（MR1 未规定，故不挤占其列）。

| WP ID | 标题                            | 优先级 | 规模 | 依赖                | M0 计划步骤(A-1..G-2)             | T0-NN                      | 状态    |
| ----- | ------------------------------- | ------ | ---- | ------------------- | --------------------------------- | -------------------------- | ------- |
| M0-01 | Repository 与目录审计           | P0     | M    | —                   | E-1                               | T0-09                      | done    |
| M0-02 | 依赖与导入图盘点                | P0     | M    | M0-01               | E-2、C-5                          | T0-10                      | done    |
| M0-03 | 公共 API 与导出盘点             | P0     | M    | M0-01               | A-0、E-3                          | T0-11、T0-00               | done    |
| M0-04 | 构建与发布基线修复              | P0     | S    | M0-01               | A-6、B-1、B-2、B-3、C-2           | T0-05～T0-08、T0-25        | done    |
| M0-05 | TypeScript / Lint / Format 基线 | P0     | S    | M0-01               | A-1、A-2、A-3、A-4、B-5、B-6、B-7 | T0-01～T0-03               | done    |
| M0-06 | 测试基线与测试分层设计          | P0     | M    | M0-05               | A-5、B-4、C-1、C-3、C-4、D-1～D-6 | T0-04、T0-18、T0-19～T0-24 | done    |
| M0-07 | 现状能力矩阵与 Gap Register     | P0     | M    | M0-01、M0-02、M0-03 | E-4、G-2                          | T0-12                      | done    |
| M0-08 | 规范冲突决议与 ADR 集           | P0     | L    | M0-07               | F-6、F-1、G-2                     | T0-15                      | partial |
| M0-09 | 规范文件治理                    | P1     | M    | M0-01               | F-2                               | T0-13                      | done    |
| M0-10 | 文档基线校正                    | P1     | S    | M0-03、M0-04        | F-3、F-4                          | T0-14                      | done    |
| M0-11 | 风险登记与技术债登记            | P0     | M    | M0-07               | E-5                               | —                          | done    |
| M0-12 | 实施治理基础设施                | P1     | S    | —                   | F-5                               | T0-16                      | done    |
| M0-13 | CI 基线                         | P1     | M    | M0-05、M0-06        | G-1                               | T0-17                      | partial |
| M0-14 | 迁移 Backlog                    | P0     | M    | M0-07、M0-08        | E-6                               | —                          | done    |

（M0-11 与 M0-14 的 `T0-NN` 为 `—`：PLAN §19 未给它们分配任务号，属 §5.3 登记的编号缺口。）

**状态口径**：`done` 已交付且有 commit｜`partial` 主体已交付、余项见 §1.1 的「遗留」列｜
`pending` 已排期未开工。**实测分布**（B-3 提交2 之后）：`done 12｜partial 2`，合计 14 ✓
（`partial` 只剩 **M0-08**（§9 的人工评审与批准）与 **M0-13**（GAP-022 远端首次绿跑），
两者的解除动作都在执行方权限之外；M0-04 / M0-10 的遗留项全部收敛于 **B-3 提交2**，
已随 PR-19a = `46ad3bb` 闭环，改判理由见 §5.22）。
复算命令：
`awk -F'|' '/^\| M0-[0-9]{2} \|/{gsub(/ /,"",$9); c[$9]++} END{for(k in c) print k, c[k]}' docs/governance/wp-tracker.md`
**历史分布（不覆盖，按 §14.3 式追加）**：G-1 三批与 G-2 四批期间均为 `done 10｜partial 4`
—— 在 `c30e845`、`e418818`、`c5afde7`、`a7e3a45` 上用上面同一条 `awk` 分别实测，四个锚点一致。
那 4 个 `partial` 的剩余项全部收敛到 **B-3 提交2 / §9 的评审批准 / GAP-022 远端推送** 三个出口。
G0 决策记录产出后（`decision = blocked`）M0-07 / M0-08 的遗留项是**人工评审与批准**，
执行方无权自批（GAQ-12-03 §6.5），故状态不因「记录写了」而上升。

### 1.1 证据与遗留（MR1 列之外的补充表，按 WP ID 对齐）

| WP ID | 交付步骤（已闭环）                | 证据（仓库内真实路径）                                                                                                                                                                                                                    | 遗留项 → 归属批次                                                                                                                                                                       |
| ----- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0-01 | E-1                               | `docs/baseline/2026-12-09/module-inventory.md`；`050661f`                                                                                                                                                                                 | —                                                                                                                                                                                       |
| M0-02 | E-2、C-5                          | `dependency-graph.md`、`dependency-violations.md`；`.eslintrc.json`                                                                                                                                                                       | —                                                                                                                                                                                       |
| M0-03 | A-0、E-3                          | `00-npm-publish-status.md`、`public-api-inventory.md`、`api-audit.md`；`8d4b92c`                                                                                                                                                          | —                                                                                                                                                                                       |
| M0-04 | A-6、B-1、B-2、C-2、B-3(提交1＋2) | `05-build-report.md`；`7538d37`、`980a711`、`f86a4cb`；`LICENSE`、`18-b3-commit2-report.md`；`46ad3bb`                                                                                                                                    | **无**（B-3 提交2 已随 `46ad3bb` 闭环；`npm publish` 动作本身属 M8-08，不在 M0 范围）                                                                                                   |
| M0-05 | A-1～A-4、B-5、B-6、B-7           | `01-environment.md`、`02-typecheck-report.md`、`03-lint-format-report.md`、`06-b5-lint-fix-report.md`、`07-b7-capability-jsdoc-report.md`、`16-b6-format-report.md`；`.git-blame-ignore-revs`；`cbb77b5`、`1eb3fa8`、`113dc56`、`ff89644` | GAP-055 的最终处置（`eslint-config-prettier` / flat config）→ **M1**                                                                                                                    |
| M0-06 | A-5、B-4、C-1、C-3、C-4、D-1～D-6 | `04-test-report.md`、`10-c-phase-guardrail-report.md`、`11-d-phase-perf-baseline-report.md`、`tsconfig.test.json`                                                                                                                         | 浏览器/集成/视觉层 → **M7**                                                                                                                                                             |
| M0-07 | E-4                               | `docs/registers/capability-matrix.md`、`architecture-gaps.md`；`e3013d6`；G-2 判定见 `docs/gates/G0-decision-record.md` §3（AC-006 **Passed**、AC-007 **Blocked**）                                                                       | §8.3 的 ⑤⑥（验收人批准）**已交 G-2 决策记录 §9-①**，未获批准前不升 `verified`。⚠ §1 的 `done` 指 **E-4 交付完成**，不含 Gate 批准（该口径与 M0-08 的 `partial` 不同，差异理由见 §5.22） |
| M0-08 | F-6、F-1                          | `docs/adr/ADR-IMP-009.md`～`024.md`、`migration-backlog.md` §1；`045bd70`、`f3cfee2`；`docs/gates/G0-decision-record.md`、`evidence/G-2/`                                                                                                 | 决策记录**已出但 `decision=blocked`**（人工评审 + 远端 CI 未闭合）→ §9 的 ①②④；③ 已随 B-3 提交2 闭合（见决策记录 Revision R-1）                                                         |
| M0-09 | F-2                               | `docs/specs/INDEX.md`、`docs/specs/KNOWN-ISSUES.md`；`c913c36`                                                                                                                                                                            | 规范重命名 → **M8-06**（ADR-IMP-018）                                                                                                                                                   |
| M0-10 | F-3、F-4、B-3(提交2 的 CHANGELOG) | `13-f3-readme-report.md`、`14-f4-api-reference-report.md`、`docs/API_REFERENCE.md`、`18-b3-commit2-report.md`；`f850c6b`、`1a66076`、`9d86235`、`46ad3bb`                                                                                 | **无**（`CHANGELOG.md` 的 `[0.1.0]` 已落地，`[2.0.0]`/`[1.0.0]` 降级为历史声明；同批修复 README 安装段 → GAP-057）                                                                      |
| M0-11 | E-5                               | `docs/registers/risks.md`、`technical-debt.md`；`eb1c675`                                                                                                                                                                                 | —                                                                                                                                                                                       |
| M0-12 | F-5                               | 本文件、`docs/governance/labels.md`、`.github/ISSUE_TEMPLATE/wp-task.md`、`evidence/F-5/{raw,derived}/`、`evidence/tools/check-tracker.mjs`                                                                                               | 远端 label / Project / Issue → **§4**（外部权限）；MR2 词表冲突 → **G-2**                                                                                                               |
| M0-13 | G-1(本地)                         | `17-g1-ci-report.md`；`.github/workflows/ci.yml`；`evidence/G-1/{raw,derived}/`、`evidence/tools/check-exports-artifacts.mjs`；`5f5468f`                                                                                                  | **远端首次绿跑** → GAP-022（阻塞于 PAT/SSH）；3 处门控覆盖缺口已交 G-2 裁决（§5.17 → 决策记录 §13 第 12 项），格式化门禁范围缺口见 §5.19（→ 第 21 项）                                  |
| M0-14 | E-6                               | `docs/registers/migration-backlog.md`；`f3cfee2`                                                                                                                                                                                          | —                                                                                                                                                                                       |

## 2. 任务（T0-00 ～ T0-25）

### 2.1 PLAN §19 原生任务（T0-01～T0-18）

| T0    | 任务（PLAN §19）                        | 类型           | WP    | M0 步骤   | 状态             | commit / 证据                                                                                                                                         |
| ----- | --------------------------------------- | -------------- | ----- | --------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0-01 | 安装依赖并记录环境                      | build          | M0-05 | A-1 + A-2 | **done**         | `01-environment.md`、`02-npm-ci-BLOCKED.md`；`6f67056`                                                                                                |
| T0-02 | `npm run typecheck` 归档                | build          | M0-05 | A-3       | **done**         | `02-typecheck-report.md`                                                                                                                              |
| T0-03 | `npm run lint` + `format:check` 归档    | build          | M0-05 | A-4       | **done**         | `03-lint-format-report.md`                                                                                                                            |
| T0-04 | `npm run test` 归档                     | testing        | M0-06 | A-5       | **done**         | `04-test-report.md`                                                                                                                                   |
| T0-05 | `npm run build` + 产物/exports 核对     | build          | M0-04 | A-6       | **done**         | `05-build-report.md`                                                                                                                                  |
| T0-06 | 修复 `./styles.css` 幽灵导出            | build          | M0-04 | B-1       | **done**         | `7538d37`（依据 ADR-IMP-023；GAP-009 → resolved）                                                                                                     |
| T0-07 | 修复 `src/auto.ts` 空实现               | implementation | M0-04 | B-2       | **done**         | `980a711`（GAP-010 → resolved）                                                                                                                       |
| T0-08 | LICENSE / repository / version 一致     | release        | M0-04 | B-3       | **done**         | 提交1 `f86a4cb`（author/repository）＋ 提交2 `46ad3bb`（`LICENSE` MIT/RegalPine、`version` 0.1.0、CHANGELOG `[0.1.0]`；GAP-018 / GAP-038 → resolved） |
| T0-09 | Module Inventory                        | architecture   | M0-01 | E-1       | **done**         | `module-inventory.md`；`050661f`                                                                                                                      |
| T0-10 | 依赖图 + 循环检测                       | analysis       | M0-02 | E-2       | **done**         | `dependency-graph.md`；`050661f`                                                                                                                      |
| T0-11 | Public API Inventory + 差异表           | analysis       | M0-03 | E-3       | **done**         | `public-api-inventory.md`、`api-audit.md`；`8d4b92c`                                                                                                  |
| T0-12 | Capability Matrix + Gap Register        | architecture   | M0-07 | E-4       | **done**         | `docs/registers/`；`e3013d6`                                                                                                                          |
| T0-13 | 规范索引与重命名映射                    | documentation  | M0-09 | F-2       | **done**         | `docs/specs/INDEX.md`；`c913c36`                                                                                                                      |
| T0-14 | README 指标与引用校正                   | documentation  | M0-10 | F-3       | **done**         | `13-f3-readme-report.md`；`f850c6b` + `1a66076`                                                                                                       |
| T0-15 | ADR 集（原计划 009～013，实测扩至 024） | architecture   | M0-08 | F-6       | **done**         | `docs/adr/ADR-IMP-009..024.md`；`045bd70`                                                                                                             |
| T0-16 | Issue 模板 / 标签 / 追踪表              | documentation  | M0-12 | F-5       | **done（本批）** | 本文件所在的三个文件                                                                                                                                  |
| T0-17 | 最小 CI                                 | build          | M0-13 | G-1       | **partial**      | `5f5468f`；`17-g1-ci-report.md`、`evidence/G-1/`（本地 checks=21/failures=0；远端未跑）                                                               |
| T0-18 | `visual-regression.test.ts` 语义与命名  | testing        | M0-06 | B-4       | **done**         | `2b6aaad` → `determinism.test.ts`（GAP-016 → resolved）                                                                                               |

小计：**done 17｜partial 1（T0-17）** = 18 ✓（B-3 提交2 之前为 `done 16｜blocked 1（T0-08）｜partial 1`）

### 2.2 M0 计划追加任务（T0-00、T0-19～T0-25）

计划 `:5` 称「追加 **6 个任务**（T0-00、T0-19～T0-25）」，但列出的编号是 **8 个**
（T0-00 + T0-19…T0-25）。实测原因：追加只占用了 **6 个计划条目**
（A-0、D-1、D-2、D-3、C-1、C-2），而 D-3 一条吃掉 T0-21～T0-23 三个编号、
T0-24 同时挂 C-1 与 D-4 → **6 个条目 / 8 个编号**。本表按编号展开，冲突见 §5.1。

| T0    | 内容                                                        | M0 步骤   | WP    | 状态     | 证据                                                                                   |
| ----- | ----------------------------------------------------------- | --------- | ----- | -------- | -------------------------------------------------------------------------------------- |
| T0-00 | 核实 npm 发布状态（只读，前置于 API 决策）                  | A-0       | M0-03 | **done** | `00-npm-publish-status.md`                                                             |
| T0-19 | node 侧 stub-ctx 渲染路径 harness                           | D-1       | M0-06 | **done** | `src/benchmarks/fixtures.ts`；`11-d-phase-perf-baseline-report.md` §D-1                |
| T0-20 | 固定基准场景集                                              | D-2       | M0-06 | **done** | 同上 §D-2                                                                              |
| T0-21 | 分配/调用计数                                               | D-3       | M0-06 | **done** | `render-path.bench.ts`；同上 §D-3                                                      |
| T0-22 | 环境记录                                                    | D-3       | M0-06 | **done** | `perf-environment.md`；⚠ 与 `10-c-phase-guardrail-report.md:44` 的 C-3 标注冲突 → §5.1 |
| T0-23 | 指标字典                                                    | D-3       | M0-06 | **done** | `11-d-phase-perf-baseline-report.md` §D-3                                              |
| T0-24 | 导出面快照测试（C-1）**+** 性能回归护栏 observe-only（D-4） | C-1 / D-4 | M0-06 | **done** | `src/public-api.snapshot.test.ts`；`render-path.baseline.test.ts`                      |
| T0-25 | `auto` 入口契约测试                                         | C-2       | M0-04 | **done** | `src/auto.test.ts`；`08-b2-c2-auto-entry-report.md`                                    |

### 2.3 无 T0 编号的新增步骤（计划标注「新增」，共 10 项）

这些条目**只有 A–G 步骤 ID，无 T0 编号**，因此**无法进远端排期系统** —— 已在 §5.3 登记为治理缺口。

| 步骤 | 内容                                                       | WP    | 状态     | commit / 证据                                                                    |
| ---- | ---------------------------------------------------------- | ----- | -------- | -------------------------------------------------------------------------------- |
| B-5  | 修 75 个 lint 未使用导入（依 ADR-IMP-024 §6.5 一次性许可） | M0-05 | **done** | `7e11649`；`06-b5-lint-fix-report.md`                                            |
| B-6  | 全量格式化隔离 commit + `.git-blame-ignore-revs`           | M0-05 | **done** | `113dc56`（纯格式化）；`cbb77b5`、`1eb3fa8`、`ff89644`；`16-b6-format-report.md` |
| B-7  | runtime 能力声明 JSDoc 校正（零逻辑）                      | M0-05 | **done** | `8682c49`；`07-b7-capability-jsdoc-report.md`                                    |
| C-3  | preset 事实基线测试                                        | M0-06 | **done** | `src/preset/preset-baseline.test.ts`；`10-c-phase-guardrail-report.md`           |
| C-4  | `tsconfig.test.json` + `typecheck:test`                    | M0-06 | **done** | `tsconfig.test.json`（GAP-027 → resolved）                                       |
| C-5  | ESLint 依赖方向守卫（初始 `warn`）                         | M0-02 | **done** | `.eslintrc.json`（GAP-036 相关）                                                 |
| D-5  | `perf.bench.test.ts` CI 分离处置（不改阈值/配置）          | M0-06 | **done** | `11-d-…-report.md` §D-5（GAP-028 → in-progress）                                 |
| D-6  | coverage 排除 `src/**/index.ts` 的影响登记                 | M0-06 | **done** | `11-d-…-report.md` §D-6                                                          |
| F-1  | M0 禁止优化清单（写入 Backlog 顶部）                       | M0-14 | **done** | `migration-backlog.md` §1；`evidence/E-6/check-forbidden.mjs`                    |
| F-4  | `docs/API_REFERENCE.md` 处置（选项 A）                     | M0-10 | **done** | `9d86235`；`14-f4-api-reference-report.md`（GAP-035 → resolved）                 |

## 3. 证据目录约定（GAQ-12-03 §6.5 + PLAN §15.2）

```text
docs/baseline/<date>/evidence/<task-id>/
├── raw/       原始执行结果：命令 stdout/stderr、原始 JSON、截图、产物哈希清单
│              ★ 不可覆盖：一旦入库，重跑必须新增带时间戳的文件，不得原地改写
├── derived/   摘要与聚合：由 raw 生成的表格/索引，**必须能被脚本重跑复现**
└── review/    评审证据：判定人、判定时间、结论（G-2 及之后的 Gate 用）
```

规范依据逐条对应：

| 规范要求                                                           | 原文位置                                   | 落地方式                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------------- |
| 原始与衍生分离，**原始证据不得被摘要或人工编辑后的结果覆盖**       | `(95).md:455-477`（§6.5）                  | 上方目录树；`raw/` 只增不改                                                         |
| 证据须含 8 要素（验证对象/执行者/版本/产物/环境/时间/结果/完整性） | `(95).md:349-366`（§6.1）                  | `wp-tracker.md` 的 commit 列 + 各报告的「基线对比四项」章节                         |
| Hash 校验、保留期限、失效后重新验证                                | `(95).md:440-453`（§6.4 第 3/5/7/9/10 条） | `EvidenceArtifact.integrity.algorithm = "sha256"`；**M0 未建立 hash 清单**，见 §5.4 |
| 证据有效性不能仅凭文件存在判断                                     | `(95).md:479-493`（§6.6）                  | Gate 判定（G-2）逐条核对，不以 `ls` 通过为准                                        |

### 3.1 M0 现状（实测，不粉饰）

| 目录              | raw   | derived   | review   | 说明                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | ----- | --------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `evidence/E-1/`   | ✗     | ✓(1)      | ✗        | 仅派生清单                                                                                                                                                                                                                                                                                                                                   |
| `evidence/E-2/`   | ✓     | ✓         | ✗        | **唯一**完全合规的目录                                                                                                                                                                                                                                                                                                                       |
| `evidence/E-3/`   | ✗     | ✓(1)      | ✗        | —                                                                                                                                                                                                                                                                                                                                            |
| `evidence/E-6/`   | ✗     | ✗         | ✗        | 放的是**生成器与校验器**（`gen-backlog.py`、`check-forbidden.mjs`），非证据本体                                                                                                                                                                                                                                                              |
| `evidence/F-2/`   | ✗     | ✓(1)+脚本 | ✗        | —                                                                                                                                                                                                                                                                                                                                            |
| `evidence/F-5/`   | ✓(7)  | ✓(1)      | ✗        | 第二个 raw/derived 齐备的目录                                                                                                                                                                                                                                                                                                                |
| `evidence/B-6/`   | ✓(20) | ✓(2)      | ✗        | B-6 批次新建，第三个齐备目录；含 PRE/POST 双向取证与等价性脚本一手输出                                                                                                                                                                                                                                                                       |
| `evidence/G-1/`   | ✓(6)  | ✓(2)      | ✗        | G-1 批次新建，第四个齐备目录；`raw/` 含首跑过期取证 + 干净复跑 + 阴性对照输出                                                                                                                                                                                                                                                                |
| `evidence/G-2/`   | ✓(4)  | ✓(7)      | **✓(1)** | **本批新建，首个三层齐备（含 `review/`）的目录**；`review/00-review-not-held.md` 是「评审未发生」的显式占位而非评审记录；`derived/` 七件 = 取证采集器 + 记录自洽校验器 + 其阴性对照 + 39 步完成度审计 + 该审计的阴性对照（见 §5.21）+ 裁决 Issue 草稿生成器 + 其阴性对照（见 §5.24）；`raw/` 第四件 `adjudication-drafts.txt` 即后两者的实测 |
| `evidence/B-3/`   | ✓(10) | ✓(4)      | ✗        | B-3 提交2 新建，**第六个**齐备目录；`raw/` = 三次全量采集（PR-19a 前、PR-19a 后、PR-19b 后干净树）+ 作用域缺陷复现 + 13 例门禁双向自检 + 完成度审计复跑 + 9 例审计阴性对照 + `tally-gaps` 手写分布双向证明 **+ 其锚点修复后的复跑**（§5.23）+ 正文↔索引交叉探测；`derived/` = 采集器 + 两个双向证明脚本 + 探测脚本                           |
| `evidence/tools/` | —     | —         | —        | 13 个 `.mjs` 校验器/采集器，另 `E-6/gen-backlog.py`、`G-1/derived/`、`G-2/derived/`、`B-3/derived/` 脚本；属工具而非任务证据                                                                                                                                                                                                                 |

即：**多数 M0 交付物的证据以编号报告（`NN-*.md`）形式存在，未按 `raw|derived` 分目录**；
`E-2`、`F-5`、`B-6`、`G-1`、`G-2`、`B-3` 是仅有的六个分层目录（自 F-5 起新批次一律分层）。
⚠ 口径提示：本表统计的是**目录是否分层**，不等于「该任务的证据充分」—— G-2 的 12 条 AC 判定
全部依赖 §5 的可复算命令而非目录完整度（GAQ-12-03 §6.6「不得以 `ls` 通过为准」）。
这是本批才暴露的结构性缺口 → 登记为 §5.4，并把「新建任务必须建 `raw/`+`derived/`」
写入模板的 DoD 第 3 条（`.github/ISSUE_TEMPLATE/wp-task.md`），从 F-5 之后生效。

## 4. 远端可用性（计划 F-5 的「阻塞」条款）

计划 `:394` 写明 F-5 阻塞于远端仓库写权限，若阻塞则**降级 P2、只交付 `wp-tracker.md`**。
实测处置：

- **三个文件全部本地交付**（本文件 + `labels.md` + Issue 模板），因为它们本身只是仓库内文本，
  不需要远端权限 → 未触发降级。
- 确实需要远端权限、因此**本批未做**的只有两项：
  (a) 在托管平台创建 `labels.md` 的 25+6 个标签；(b) 建立 Project / 字段看板与真实 Issue。
  这两项挂 **`status:blocked`（外部依赖：PAT 或 SSH）**，不由我代为猜测凭据。
- 在远端就绪之前，**本文件即状态权威源**；标签以文本列形式使用，不依赖平台。

## 5. 偏差与冲突登记（本批新发现，全部留证）

### 5.1 ⚠ T0-22 编号冲突（**必须 G-2 裁决**）

- 计划 `:254`：`D-3（T0-21～T0-23）` → T0-22 = D-3 的「环境记录」。
- 但 `docs/baseline/2026-12-09/10-c-phase-guardrail-report.md:44` 的二级标题写作
  `## C-3 Preset 事实基线（T0-22）` → 同一编号被指给两个不同任务。
- 计划 `:183` 的 C-3 标题本身是「`### C-3（新增）preset 事实基线测试`」——**没有 T0 编号**。
- 本表处置：**以计划正文为准**，T0-22 归 D-3；C-3 归入 §2.3「无 T0 编号」集合。
  报告内的 `（T0-22）` 标注**未回改**（它是当时的记录），改由本节显式登记冲突，避免静默覆盖。

### 5.2 GAP 范围与阶段数偏差（沿用既有登记，不重复编号）

| 项             | 计划                   | 实测                                                  | 已登记位置               |
| -------------- | ---------------------- | ----------------------------------------------------- | ------------------------ |
| Backlog 覆盖   | GAP-001～037           | **GAP-001～057**（57 条，B-3 提交2 增 GAP-057）       | `migration-backlog.md:4` |
| 主归属阶段     | M1～M8                 | **15 条主归属 M0**（B-3 提交2 前为 14）               | 同上 §6                  |
| F-1 清单项数   | —                      | **15 项**（草稿曾误记 16）                            | 同上 §1.1                |
| Issue 模板段数 | 计划 `:392` 称「9 段」 | 规范原文是 **10 个 `##` 段**（含 Scope 下两个 `###`） | 本批新增，见 §5.5        |

### 5.3 治理缺口：10 个步骤无 T0 编号

B-5/B-6/B-7/C-3/C-4/C-5/D-5/D-6/F-1/F-4 在计划里只标「新增」，未分配 T0 编号，
导致「排期单位」与实际交付不一一对应（实际 **39** 个步骤 vs 26 个 T0 编号）。
建议 M1 起统一为「每个可交付步骤一个排期 ID」，是否修订 GAQ-12-PLAN-01 由 **G-2** 判定。

### 5.4 治理缺口：证据未普遍分层 + 无 hash 清单

§3.1 实测显示仅 `E-2` 有 `raw/`；且 M0 全程未建立 `Artifact Hash` 类证据
（GAQ-12-03 §6.2 列出的 16 种证据类型中，M0 实际产出 Test/Build/Type Check/Static Analysis/
Benchmark/API Diff/Dependency Audit/ADR Record 8 类，其余 8 类未产出——含 `SBOM`、
`License Report`、`Screenshot`、`Visual Report`）。这是**事实**而非遗漏掩盖：
`Screenshot`/`Visual` 需浏览器环境 → 归 M7；`SBOM`/`License` 依赖 B-3 的 LICENSE 决策。

> **B-3 提交2 的状态更新（2026-12-10，不改写上面的原文）**：`LICENSE` 已随 `46ad3bb` 落地，
> 上述前置条件解除；但 M0 **仍不产出** `SBOM` / `License Report`（属 M8-08 发布流水线的动作），
> 故 16 类证据的实际产出数仍为 **8**，本节结论不变。

### 5.5 计划 F-5 与规范 §11.2 的段数不一致

计划 `:392` 写「按 GAQ-12-02 §11.2 的 **9 段**」，随后枚举 **10 个**段名；
规范原文 `docs/writing-block (94).md` §11.2 的代码块实测含 10 个 `##` 标题
（`Objective`、`Scope`、`Specification References`、`Dependencies`、`Implementation Notes`、
`Deliverables`、`Acceptance Criteria`、`Verification`、`Risks`、`Definition of Done`）。
模板按**规范原文的 10 段**实现，未采用计划的「9」这个数字。

### 5.6 报告文件编号的两个事实

- `docs/baseline/2026-12-09/` 下**没有 `09-*.md`**（编号从 08 跳到 10）。
- **`02-` 前缀被两个文件共用**（`02-npm-ci-BLOCKED.md`、`02-typecheck-report.md`）。
  两者都不影响引用，但使「按编号唯一定位报告」不成立 → 记录在案，M1 起新报告不复用前缀。

### 5.7 ADR-IMP-020 MR1 / MR2 的合规情况（本批实测）

| 要求                                       | 原文              | 本批处置                                                                          | 判定                                                   |
| ------------------------------------------ | ----------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **MR1** tracker 表头固定 8 列              | `(20).md:148-149` | §1 表头逐字采用该 8 列                                                            | **合规**                                               |
| **MR2** 模板 `phase` 词表取 `M0-01..M0-14` | `(20).md:150-151` | 模板加 WP 勾选清单（恰 14 项）+ 链接 ADR §6；但**未把 `M0-NN` 建成 `phase` 标签** | **目的达成，字面偏离** → 冲突见 `labels.md` §5，待 G-2 |
| **MR3** KNOWN-ISSUES 登记编号冲突          | `(20).md:152-153` | F-2 已交付（`c913c36`）                                                           | 合规                                                   |
| **MR4** Backlog 顶部重述 GAP 范围          | `(20).md:154-155` | E-6 已交付                                                                        | 合规                                                   |

### 5.8 本批自检纠错（由「先写后核」暴露，全部回改）

| 初稿写法                                  | 实测                                        | 处置                                   |
| ----------------------------------------- | ------------------------------------------- | -------------------------------------- |
| `src/auto-entry.contract.test.ts`         | 真实文件是 **`src/auto.test.ts`**           | 已改 §2.2 T0-25 行                     |
| WP 小结 `done 8`                          | 脚本统计 **`done 9｜partial 4｜pending 1`** | 已改 §1 小结                           |
| §11.3「共 15 个标签」（写在 `labels.md`） | 字面 16 个、**展开 25 个**                  | 已改 `labels.md` 头部                  |
| 「12 个任务无法归类」（`labels.md`）      | PLAN §19 中 **9/18**                        | 已改 §0 与 §3                          |
| PLAN §6.3 行号 `:330-343`                 | 表头 330、数据 **332–345**                  | 已改 §1 引注                           |
| GAQ-12-02 `phase:m0` 行号 `:812`          | 实为 **`:813`**                             | 已改 `labels.md` §5                    |
| `labels.md` §1 小标题「§11.3，15 个」     | 展开 **25 个**（14 条显式 + 2 条范围）      | 本批二改（首改只动了头部，漏改小标题） |
| 本节自述「本批 6 处」                     | 加上一行即 **7 处**                         | 已同步下方结论                         |

结论：**同一轮内「凭记忆写数字」的错误在这 7 处被自查抓出**，说明 §6 维护规则第 1 条
（`check-tracker.mjs` 已于本批落地并跑通，故该需求从「待办」变为「可执行」；接入 CI 仍属 G-1。）

### 5.9 结构性缺口：M0 执行计划不在仓库内（本批发现，G-1/G-2 前置）

**事实**：本 tracker 的「M0 计划步骤」列引用 `A-0…G-2`，但**这些编号的唯一权威源是 M0 执行计划文件，
而它不在 git 仓库内**。A-1「计划纳入版本管理」入库的是 `docs/IMPLEMENTATION_PLAN.md`
（= GAQ-12-PLAN-01，含 §6.3 WP 表 / §19 任务表），实测 `grep -cE "^### [A-G]-[0-9]"
docs/IMPLEMENTATION_PLAN.md` = **0** —— 即仓库内**没有任何文件**列出这 39 个步骤。

连带后果（已实测）：

| 项                | 结果                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 步骤总数          | `### [A-G]-N` 标题 **39 个**（A 7 / B 7 / C 5 / D 6 / E 6 / F 6 / G 2），无重号                                                                                        |
| ADR-IMP-020 自述  | `:25` 与 §12 V1 原写 **37 项** → 事实偏差 2，本批已在 ADR 内就地改为 39 并注明                                                                                         |
| V1 能否在 CI 复现 | **不能直接复现**：校验器读不到仓库外文件 → 改为依赖冻结快照 `evidence/F-5/derived/m0-plan-steps.json`（含源文件 `sha256 = a8612d73…`、行数 557、39 步 + 各自计划行号） |
| 快照再生          | `node evidence/tools/gen-plan-steps.mjs "<计划路径>"`；**默认路径不存在时 exit 2（硬失败）**，绝不退回用 PLAN 猜步骤                                                   |

**待 G-2 判定**：是否把 M0 执行计划正文（或其 `steps` 附录）纳入仓库，使 V1 类校验脱离对本机绝对路径的依赖。
建议纳入 —— 否则 M1 的 CI 无法校验「计划步骤 ↔ 交付」映射，且本快照一旦与真实计划漂移将无法察觉
（唯一防线是 `sha256`，而它只在计划文件仍可访问时才有意义）。

### 5.10 ADR-IMP-020 §12 的实测判定（本批，逐条）

| 判据   | 内容                                                 | 实测                                                               |
| ------ | ---------------------------------------------------- | ------------------------------------------------------------------ |
| **V1** | tracker 14 行 + 步骤列非空 + 无孤儿步骤              | **PASS**（`check-tracker.mjs`：14 行 / 引用 39 / 无主 0 / 幽灵 0） |
| **V2** | §6.4 映射表 8 行 ↔ `(93).md` 的 `M0-0[1-8]` 行数 = 8 | **PASS**（ADR 侧正则计数 8 且唯一；`(93).md` `grep -c` = 8）       |
| **V3** | GAP-037 引用本 ADR 且状态 ≠ `analyzing`              | **PASS**（本批迁移为 `planned`；`analyzing` 2 → 1）                |
| **V4** | `tally-gaps.mjs` / `tally-debt.mjs` 重跑仍通过       | 见本批报告 §7 的运行输出                                           |
| **V5** | M8 后 GAQ-12-01 §5.2 含映射列且原编号不变            | **未到期**（属 M8，本批不适用）                                    |

### 5.11 ADR-IMP-020 §11 的两个「标了 M0 却没做」步骤

步骤 3（tracker 落地）标 `M0（F-5）`、步骤 5（GAP-037 状态迁移）标 `M0（E-6）`，
但 **E-6 批次只交付了 Backlog，没有做步骤 5**；F-5 又晚于 E-6，导致步骤 5 在 M0 内悬空。
本批 F-5 一并补做，并已在 ADR §11 把两行改为 `M0 已完成（F-5）` / `M0 已完成（F-5 补做；原标 E-6 未执行）`。
**教训**：ADR 的 Implementation Plan 表若只写「阶段」不写「验收证据」，漏做不会被任何校验发现
→ 已把「ADR §12 判据须有对应可跑脚本」写入 G-1 待办（本批 `check-tracker.mjs` 是第一个）。

### 5.12 B-6 之后「build 产物逐字节一致」口径不再适用于 JS/map（需 G-2 追认）

计划 B-7（`:164`）要求「typecheck / lint / test / build 产物与 A-3～A-6 基线**逐字节一致**」。
B-6 格式化后实测：**6 个 `.d.ts`/`.d.cts` 逐字节一致**，但 **8 个 JS + sourcemap 的 sha256 变化**
（`index.{js,cjs}[.map]`、`auto.{js,cjs}[.map]`）。原因已定位而非未知：tsup/esbuild 非压缩模式保留源码注释
（前后注释数量相同：`index.js` JSDoc 99 / 行注释 117），格式化改变注释所在行；`.map` 内嵌 `sourcesContent`。
4/4 个 JS 产物的 **AST 结构签名一致**（`check-dist-ast-equivalence.mjs`）。

⇒ M0 的「零行为变更」证据最终口径改为三层：**源码 AST 一致 + JS 产物 AST 一致 + 声明产物逐字节一致**。
这是**对计划验收口径的收窄解释**，必须由 G-2 追认，不得默认生效。

### 5.13 `.git-blame-ignore-revs` 需每 clone 手工启用（G-1 提示项）

文件本身不生效，必须 `git config blame.ignoreRevsFile .git-blame-ignore-revs`（GitHub blame 视图会自动读取）。
**M0 不擅自写 git config**（属用户本地环境）。已实测功能有效：

```
$ git blame -L 148,152 -- src/adapter/web-component/index.ts            → 归属 113dc568（格式化 commit）
$ git -c blame.ignoreRevsFile=.git-blame-ignore-revs blame -L 148,152 … → 归属 ^5b35032（原始 commit）
```

需 G-1 在 CI 或贡献说明中提示该一次性命令；否则本地 blame 仍被格式化 commit 污染。

### 5.14 工具链互斥：prettier `semi:false` × ESLint `no-extra-semi`（→ GAP-055）

M0 期间**唯一**一个会让两个门禁无法同时变绿的冲突，处置与双向实验见
`16-b6-format-report.md` §5 与 `evidence/B-6/raw/conflict-experiment.txt`。
本条只登记治理含义：`.eslintrc.json` 的「禁止放宽规则让 lint 通过」禁令（`03-lint-format-report.md:88`）
需要一个**明确边界** —— 「与格式化器定义互斥的规则」属于可关闭类，其余不属于。
该边界目前只写在 GAP-055 与报告里，**未写入规范文件**（规范只读）→ G-2 判定是否回填 GAQ-12-03 附录。

### 5.15 校验器缺陷：5 个脚本自检失败仍 `exit 0`（G-1 前置修复）

实测 `grep -c process.exit`：`tally-gaps`/`tally-debt`/`tally-capability`/`tally-risks`/`scan-dependencies` 均为 **0**；
而 `tally-adrs` = 2、`check-tracker` = 4（有退出码）。即这些脚本**打印 `✗ 自检未通过` 但返回 0** →
放进 CI 永远不会拦下问题，属**假门禁**。G-1 的前置任务：补 `process.exit(ok ? 0 : 1)`，
并用「故意制造一次违规」的实验证明修复后确实会红（不通过即 exit 1）。

**✅ G-1 已闭环**（`5f5468f`）：四个 `tally-*` 补 `process.exit`，`scan-dependencies` /
`scan-spec-index` 补仓库根守卫（伪根下 `exit 2` 而非静默产出空索引）。「确实会红」不靠声明，
由 18 例注入式阴性对照实测证明（`evidence/G-1/raw/negative-control.txt` → `RESULT: PASS`）。
残留的 3 处**覆盖**缺口另立 §5.17。

### 5.16 B-6 的第三类副作用：行数是格式化敏感口径（→ GAP-056）

重跑 `scan-dependencies.mjs` 后 `productionLineCount` 由 **16,408 → 17,238**，未接入目录合计
**4,985 → 5,019**（占比 30.4% → 29.1%），且 E-1/E-2 派生 JSON 的行号锚点全部漂移。已用脚本证明
「忽略行号与数组顺序后两份 JSON 逐项一致」⇒ **结论未变，变的是口径**。但同批发现 **3 处**把易变数字
抄成常量的地方（`gen-backlog.py` §6 正文的 `GAP-001～054` 范围、`tally-capability.mjs` 的 `16408`、
`risks.md`/`technical-debt.md`/`capability-matrix.md` 的 `4,985 / 30.4%`），已分别改为动态推导 /
从派生 JSON 取数 / 补注口径锚点（`risks.md` 的 53、54 手写计数也已对齐为实测 56 条）。
⚠ **本段原先把第一处写成「`gen-backlog.py` 的 `== 54` 条数断言」，属失实描述**：`git show ff89644:…gen-backlog.py`
实测显示 B-6 只把 §6 正文的范围改成了 `GAP-{len(rows):03d}`，而 §5 出口条件表里的
**显示标签 `"54 条全部有验收条件"`（`:532`）从未被改，也从未存在过 `== 54` 这个断言** ——
残留到 G-2 才被发现并派生化（见 §5.18）。教训与 GAP-056 同源：**「已改为动态推导」这类结论
必须逐处给出行号证据**，否则修了一半也会被记成修完了。

**给 G-1 的硬约束**：CI 必须包含「跑完派生脚本后 `git diff --exit-code docs/baseline` 为空」这一步，
否则证据过期会以静默脏工作区形式溜过评审。**✅ G-1 已落实**：`ci.yml` 的
`derived evidence must be up to date` 步骤，断言范围扩至 `docs/baseline docs/registers docs/specs`
—— 首跑即抓到 F-2 派生链过期（见 §5.17），证明该约束不是纸上条款。
`tally-risks.mjs` 另实测到 **5 处**
「声明等级 ≠ 推导等级」（RSK-IMP-005/006/015/022/023），因其自检仍报通过 —— 属 §5.15 的同类假绿灯，
等级调整涉及判断，本批不擅改，留待 G-2 复核。

### 5.17 G-1 落地结论：门禁有效性与 3 处覆盖缺口（交 G-2 裁决）

计划 G-1 已交付（`5f5468f` + 本提交；报告 `17-g1-ci-report.md`）。三条一手结论：

1. **CI 的派生新鲜度断言首跑即抓到真实过期**：`evidence/F-2/derived/spec-index.json` 停在
   `total: 110`，实测 **111**。两个独立成因 —— (a) F-4 恢复 `docs/API_REFERENCE.md` 后未重跑采集；
   (b) F-2 在**同一 commit 内**先生成索引、后改写 `docs/writing-block.md` §11
   （`bytes 13484→15312`、`lines 631→643`、`sha256` 变化）。⇒ `KNOWN-ISSUES.md` **KI-10**
   已被实测兑现两次，判据同步为 `111 = 111` 并标注「G-1 起由 CI 强制」。
2. **`gen-spec-index.py` 的手写字面量全部改为派生**（§1 计数、§3 重复组、§6 目录行数、§7 锚点），
   并**收编 F-5 曾手工补进 `docs/specs/INDEX.md` 的 2 行**（否则 CI 重跑会静默删除，见 §6 规则 5）、
   修掉 `'（无编号）'[4:6]` 切片缺陷、链尾补 `prettier --write`。幂等实测：连续两轮全链重跑
   `spec-index.json` md5 相同，`git status` 无残留。
3. **门禁不是摆设已被证明**：18 例注入式阴性对照全部符合期望（`evidence/G-1/raw/negative-control.txt`），
   含幽灵 `exports["./ghost"]`、删小节标题、索引行词表外值、偿还阶段越界、ADR `Status` 词表外值、
   伪仓库根 `exit 2`。本地等价 sim（`evidence/G-1/derived/run-quality-steps.sh`）在干净树
   **checks=21 / failures=0**。
4. **附带修掉 `tally-adrs.mjs` 的 cwd 依赖**（第二批复跑校验器时发现：从 `evidence/tools/` 内跑会报
   `FAIL: 目录不存在 docs/adr`）—— 它是 7 个校验器里唯一用相对路径取数的。改造过程中还把
   `BASELINE` 误当文件系统路径绝对化，导致 16 份 ADR 全部误判 FAIL，已回退并在源码注明它是
   「ADR References 里必须出现的字面 token」。教训：**同名「路径常量」有两种语义**，改前先看用法
   （`17-g1-ci-report.md` §4.3）。

**实测确认的门控覆盖缺口（3 处，非推测；均为「注入后仍 exit 0」）**：

| #   | 缺口                                                                      | 注入证据                           | 影响                                                                                |
| --- | ------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| 1   | `tally-gaps` 只校验 **§1 索引表列**，小节正文维度不参与交叉校验           | 正文 `category:` 改词表外 → exit 0 | `#### GAP-NN` 正文与索引表可长期不一致而门禁全绿（`tally-debt`/`tally-risks` 同理） |
| 2   | `tally-risks` 的「声明等级 ≠ 推导等级」只打印**不判定**                   | 索引行 `High → Critical` → exit 0  | §5.16 记录的 **5 处**既有偏离目前是**假绿灯**                                       |
| 3   | `tally-risks` 用 `prob.replace(/\d.*/,'')` 取词，**括号内分值不参与解析** | `中 3 → 中 9` → exit 0             | 与 §0.2 定义（score = 概率 × 影响的数值乘积）脱节，score 一致性只覆盖索引列         |

**本批不擅自把 #2/#3 改为阻塞**：那会让既有 5 处偏离立刻变红，等于由执行方替 **G-2** 下结论。
**建议新开 GAP-057**（现有 GAP-056 只覆盖「行数是格式化敏感口径」，与本条「索引列与正文不交叉校验」
是不同失效类）—— 是否新开、以及 #2/#3 的处置，判定权交 **G-2 的 G0 Gate 决策记录**。
G-2 的处置：已把本条 3 处缺口与 §5.18 的 2 处生成器缺陷**合并为一条待裁决**（决策记录 **§13 第 12 + 20 项**），
编号仍留空由维护者定，执行方不自占。本段末尾那条「`lint`/`format:check` 仅覆盖 `src/**`」的限制
原样保留在计划里，但 G-2 把它**量化后升格为独立待裁决项**（§5.19 → 决策记录 §13 第 21 项）。

**同时如实保留的限制**：`ci.yml` **从未在 GitHub 上运行** → GAP-022 保持 `deferred` + `blocked-on`
远端推送凭证，G-2 判定 G0 时**不得**把「CI 已建立」标 Passed；`lint`/`format:check` 仅覆盖
`src/**`（实测数字见 §5.19，已升格为决策记录 §13 第 21 项）；
`.git-blame-ignore-revs` 仍需每 clone 手工启用（§5.13）。

### 5.18 G-2 复核发现：**生成器内部**也有硬编码瞬时值与无条件 PASS（本批已回写）

G-2 逐条核对 `docs/gates/G0-decision-record.md` 的数字时，顺带复算 `migration-backlog.md` §5
的出口条件表，抓到两处（均由 `evidence/E-6/gen-backlog.py` 直接产出，不是产物被手改）：

| #   | 缺陷                                                                  | 表现                                                                              | 已做的回写                                                                                  |
| --- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | `gen-backlog.py:532` 断言标签写死「**54 条**全部有验收条件」          | 登记册已增长到 **56**，与同行实测 `§8.3 达成度 5 + 解除条件 51 = 56` **自相矛盾** | 改为 `f"{total} 条…"`（`total = len(rows)`，:194 派生）                                     |
| 2   | `gen-backlog.py:537` 的「M0 未实施被禁优化」行**不派生却恒判 `PASS`** | 判定权本属 `check-forbidden.mjs`，生成器无权代替它下结论（§6 规则 5 的精神）      | 改为登记命令 + 最近实测 `exit=0` 的证据路径，判定列标注「PASS（引自该 run，非生成器自判）」 |

要点：

1. 第 1 处属于 **GAP-056 的同类**（瞬时值抄成常量），但位置更危险 —— 它在**生成器**里，
   每次重跑都会把过期数字**再生产**一遍，人工审查产物时反而看不到篡改痕迹。
   来源可追到 `f3cfee2`（E-6 建生成器时登记册恰为 54 条）；`ff89644`（B-6 / PR-16c）
   声称「已改为动态推导」但只覆盖 §6 正文，未覆盖此标签 → 见 §5.16 的校正说明。
2. 第 2 处的真正保障在 `gen-backlog.py:119`（任一条 Gap 缺 AC 直接 `sys.exit`），
   所以 §5 表里那行的 `PASS` 列一直是**恒真副作用**，不是独立判定 —— 已在源码注明，
   避免后来者误以为该列有门禁力（与 §5.17 缺口 #2/#3 是同一个失效类：**声明有判定、实际无判定**）。
3. 回写后重跑生成器：`GAP 条目=56`、`合计阶段=56`、`解除条件 51 + §8.3 达成度 5`，
   产物 diff 仅 2 行（就是上表两处），派生链其余文件 md5 不变。
4. **不擅自新开 GAP 编号**：与 §5.17 的 3 处缺口合并为一条待裁决（G0 决策记录 **§13 第 20 项**，
   建议与第 12 项同批），判定权在维护者 + 架构负责人。
5. 本批**未**对 `docs/registers/migration-backlog.md` 跑 `prettier --write`：实测
   `git show HEAD:docs/registers/migration-backlog.md | npx prettier --stdin-filepath … --check`
   在本批改动**之前**就已报不合规（`docs/registers/**` 不在 `format:check` 与派生链的格式化步骤内，
   链里只有 `docs/specs/INDEX.md`）→ 属既有状态，回改会产生与 G-2 无关的大 diff。
   是否把 `docs/registers/**` 纳入格式化，改由 **§5.19 的 §13 第 21 项**统一裁决（与第 11 项的
   派生链重建同批），本条不再单独挂第 11 项。

### 5.19 G-2 量化：格式化/Lint 门禁的覆盖范围（升格为决策记录 §13 第 21 项）

§5.17 结尾那句「`lint`/`format:check` 仅覆盖 `src/**`」原先只是**如实承认限制**、没有数字。
G-2 复核本批自身产物时发现连本批新写的脚本都超 `printWidth:100` 而门禁全绿，遂做实测
（命令与输出一律落 `evidence/G-2/raw/g2-evidence-e418818.txt` 的「门禁覆盖范围实测」段，
由 `evidence/G-2/derived/collect-g2-evidence.sh` 生成，可复算）：

| 实测项                            | 结果                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `package.json` 的 `format:check`  | `prettier --check "src/**/*.ts"` —— 只有 `src` 且只认 `.ts`                                                                       |
| `package.json` 的 `lint`          | `eslint src/ --ext .ts`                                                                                                           |
| 仓库根 `.prettierignore`          | **不存在**（即范围靠 glob 白名单，不是靠排除）                                                                                    |
| 把 `docs/**/*.md` 纳入 prettier   | `exit=1`，**126 / 165** 个 tracked md 不合规                                                                                      |
| 把 `docs/**/*.json` 纳入 prettier | `exit=1`，**5 / 7** 个 tracked json 不合规                                                                                        |
| 对 `.py` 跑 prettier              | `exit=2`（`No parser could be inferred`）—— 无插件时**根本不可检**                                                                |
| 本批新写脚本超 100 列的行数       | `check-record-consistency.py` 7 行（最长 116）、`negative-control.py` 7 行（最长 128）、`collect-g2-evidence.sh` 8 行（最长 128） |

三条结论：

1. **`docs/**` 与 `evidence/**` 的脚本从未受格式化门禁约束**，本批是实证：新校验器自身就带着
   最长 116 列的行通过了全部 22 步 sim。§5.17 说的「靠派生链重跑间接兜底」只能保证**内容**幂等，
   保证不了**风格**。
2. **不能靠简单扩大 glob 修复**：`md` 会立刻红 126 个文件，`py` 会因无 parser 直接 `exit=2`
   （比红更糟 —— 是工具无法判定）。所以扩围必须分两步：先加 `.prettierignore` 圈定
   `docs/baseline/**/raw`（取证快照不该被格式化改写），再按目录逐个纳入。
3. **本批不擅自扩围**：全量格式化 docs 会造出一个与 G-2 无关的巨型 commit，违背 B-6 定下的
   「纯格式化必须隔离 commit」原则（§5.14）；判定权交维护者，已登记为 §13 第 21 项。

### 5.20 G-2 提交后复跑（run5）与「决策不可覆盖」的实际应用

计划要求交付后取证。`c5afde7`（PR-18）落在干净树上复跑 22 步 sim →
`evidence/G-1/raw/quality-steps-run5-post-g2.txt`：**`checks=22 / failures=0`、脚本 exit=0**，
且 `npm ci` 未改 `package-lock.json`（复跑后 `git status` 只有该证据文件本身）。
`run4`（暂存树、HEAD=`e418818`）与 `run5`（已提交树）是两份独立取证，沿用 G-1 的 run2/run3 双份法。

**为什么不把 run5 回写进 `docs/gates/G0-decision-record.md`**：该记录已提交，
`decision = blocked` 且 `commitSha = e418818`。GAQ-12-03 §14.3 规定后续修订必须以新增
Revision 或重新评审实现，**不得静默覆盖** —— 而 run5 只是印证 §4 已有的 run4 结论，
不改变任何 AC 判定，因此把它写进正文反而是无必要的覆盖。这正是 §5.16/§5.18 批评过的
「结论先写、证据后补」的反面：证据落在 tracker 与本目录，记录正文只在**判定真的变化**时
才新增 Revision。解除 §9-①②③④ 后需要出的 Revision 同理。

### 5.21 G-2 收尾：39 步完成度审计（含审计脚本自身被抓出的恒真断言）

Gate 记录 §1 写着「39 个计划步骤全部交付」—— 这句话不能由执行方的记忆支撑，故落成脚本
`evidence/G-2/derived/audit-plan-coverage.py`（输出 `evidence/G-2/raw/plan-coverage-audit.txt`）：

| 断言 | 口径                                                       | 实测（HEAD=`c7f59df`）                  |
| ---- | ---------------------------------------------------------- | --------------------------------------- |
| V1   | 计划里 `### [A-G]-N` 小节数 = 39、阶段齐全、编号连续无重号 | 39（A 7｜B 7｜C 5｜D 6｜E 6｜F 6｜G 2） |
| V2   | 每个步骤 ID 都在本文件中出现（否则该步骤无主 = 漏做）      | 39/39，无主步骤 0                       |
| V3   | 步骤正文反引号引用的仓库交付物路径真实存在                 | **63 条通过**｜例外 3｜非路径实体 2     |

三个例外逐条附理由（不是静默跳过）：`LICENSE`（B-3 提交2 遗留，GAP-018）、
`src/visual-regression.test.ts`（B-4 重命名的**旧**路径，存在反而是回归）、
`docs/baseline/npm-publish-status.md`（见下）。两个非路径实体是 `perf-baseline` —— 它是
`ci.yml` 的 **job 名/产物名**（计划 :261、:412），不是文件；混淆过一次才写进 `NON_PATH`。

**审计脚本自己被证伪了一次**：首版用 `dict` 存步骤，`check_v1` 又按 dict 长度判断，
于是「重号」分支**永远不可达** —— 注入 `D-6 → D-5` 后小节数从 39 变 38，报的是「数量不对」
而不是「重号」，属 §5.17 缺口 #2、§5.18 第 2 点同一失效类（声明有判定、实际无判定）。
已改为保留**未去重**的小节列表 + 显式 `dup` 检测，并为新脚本 `negative-control-audit.py`
补 7 例注入（含「例外表被绕过」和「计划不可读必须 exit=2」两类边界）→ 全部符合预期。
这是本批第三次靠阴性对照抓到自己的门禁造假，进一步支撑 §13 第 12 项应当新开 GAP。

**顺带校正计划自身的一处口径不一致**：A-0 的产出写作 `docs/baseline/npm-publish-status.md`
（计划 :68、:478 两处），而计划另有 8 处一律用 `docs/baseline/<date>/NN-*.md`。执行时按后者
交付为 `docs/baseline/2026-12-09/00-npm-publish-status.md`（`00` 前缀 = A-0 早于 A-1）。
属计划的书写不一致而非交付缺失，不改变任何 AC 判定；是否回填计划由维护者定（同 §13 第 6 项）。

**为何不进 CI**：审计要读计划正文，而计划文件在本机 cache 目录、不在仓库（§5.9 登记的结构性
缺口，对应 §13 第 6 项）→ 一旦接入 `quality` job 必红。若第 6 项裁决为「计划纳入仓库」，
本脚本即可直接升格为门禁，届时把 `M0-AC-0xx` 的映射也纳入 V2。

### 5.22 B-3 提交2 的派生链复核：三处过期声明、三处门禁缺陷与一处编号争用

改 GAP-018 / GAP-038 的状态必须重跑全部登记册派生链。过程暴露的不是「数字变了」，
而是**上一批留下的统计口径本身已经不可信**。逐条留证，全部给可复算命令；原文一律不覆盖
（GAQ-13-02 §10.3 历史基线不可覆盖 + 决策记录 §14.3）。

| #   | 一手发现                                                                                                                     | 修订前 → 修订后（两侧均为实测）                                                                                                                                          | 落点                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| 1   | `architecture-gaps.md` §1 底部手写分布停在 **54 条时代**，而同一行自称「与 §2 小节数、`evidenceIds` 行数三者一致」           | 新脚本跑 HEAD 的 worktree：`不符项=6 / exit=1`（`Low 0↔2`、`P2 5↔7`、`identified 35↔37`、`resolved 7↔8`、`analyzing 2↔1`、`合计 54↔56`）→ 现值 57 条 `不符项=0 / exit=0` | 登记册 §1 引用块；`evidence/B-3/raw/tally-decl-check.txt`                    |
| 2   | `capability-matrix.md` 的 CI/CD 行写「**无 workflow**」，但 `ci.yml` 早在 G-1（`5f5468f`）就落地 → **E-4 矩阵未随 G-1 回填** | `Missing 18 → 17`、`Repaired-in-M0 3 → 4`、`Partial` 一增一减保持 **20**，合计仍 **78**（`rows=78 classified=78 unmatched=0`）                                           | 矩阵 §4 引用块；`tally-capability.mjs` 前两行                                |
| 3   | 本文件 §1 的状态分布**从未被命令验过**，只靠每批手写累加                                                                     | `done 10｜partial 4` 在 `c30e845`/`e418818`/`c5afde7`/`a7e3a45` 四锚点 `git show` 实测一致 → 现 `done 12｜partial 2`                                                     | §1「历史分布」段 + 该段的 `awk`                                              |
| 4   | `check-record-consistency.py` 的 V1/V3 **作用域取到全文**，与 §14.3「只能追加 Revision」直接冲突                             | 追加 1 条 AC 行 + 1 条编号行：旧口径 `V1 12→13`、`V3 21→22` 双双误报；新口径（限 §3～§4 / §13～§14）保持沉默                                                             | `raw/checker-scope-defect.txt`、`raw/negative-control-13cases.txt`           |
| 5   | `audit-plan-coverage.py` 的 `LICENSE` 例外**已过期**（路径已存在仍挂豁免 = 把「暂时未产出」伪装成「永久不产出」）            | V3 由 `63 通过｜3 例外` → `64 通过｜2 例外`；新增 stale 检查（例外路径存在即 `exit=1`）+ 第 8 例注入证明它真的会抓                                                       | `raw/plan-coverage-after-pr19a.txt`、`raw/negative-control-audit-9cases.txt` |
| 6   | `gen-backlog.py` 两处 GAP-056 同类缺陷：§6 来源归属写死到 GAP-056；依赖列不校验存在性                                        | 改为 `GAP_ORIGIN` 区间表 + 双向覆盖断言（漏补来源即生成失败）；依赖只收登记册真实 id，`GAP-057 → GAP-058` 的悬空提及降级为控制台告警                                     | `evidence/E-6/gen-backlog.py`、Backlog §6 偏差 1/5                           |
| 7   | **GAP-057 编号被两处争用**：§5.17 结尾写「建议新开 GAP-057」指门禁缺口，本批 README 缺陷实占了 057                           | 本批把门禁缺口的编号诉求改挂 **GAP-058**（决策记录 §13 第 12 项 + R-1.5 第 24 项）；§5.17 原文不改，只在本节登记冲突                                                     | 本节 + `architecture-gaps.md` GAP-057 的「编号说明」                         |

**四处工具缺陷分属四个形态，不要混为一谈**（只有 #1 是既有失效类的再现）：

| #   | 失效形态                                      | 既有同型                                                                                           |
| --- | --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| #1  | **声明有判定、实际无判定**（注释头 > 代码）   | §5.17 缺口 #2（`tally-risks` 只打印不判定）、§5.18 第 2 点（恒真 `PASS`）、§5.21（重号分支不可达） |
| #4  | **作用域过宽 → 误报**（合规追加被判不一致）   | 无先例；本批靠 `PASS_CASES` 机制第一次把「必须仍然 PASS」变成用例                                  |
| #5  | **豁免永久化 → 漏报**（例外路径已存在仍挂着） | §5.15（5 个脚本自检失败仍 `exit 0`）同属「本该 FAIL 却绿」                                         |
| #6  | **瞬时值抄成常量 + 悬空引用**                 | GAP-056（行数口径）同源，位置在生成器内、每次重跑都会再生产                                        |

四类的共同点只有一个：**都不可能靠「重跑一次看到绿」发现**，必须靠注入式对照。
`tally-gaps.mjs` 的修复没有停在「补一条比对」—— `prove-tally-decl-check.sh` 同时证明新判定
**会 FAIL**（历史树侧 `exit=1`）且**不误报**（已修正侧 `exit=0`），缺任一侧都不构成存在性证据。

**顺带把 §5.17 缺口 #1 从推测变成实测**：G-1 只证明了「注入词表外值 → exit 0」（门禁没这条判定），
没回答「既有 57 条到底有没有不一致」。`evidence/B-3/derived/probe-body-vs-index.mjs` 逐条比对
正文 `category/severity/priority/status` 与 §1 索引列，输出 `逐条比对=57 不一致=0`
（`raw/body-vs-index-probe.txt`）⇒ 该缺口若获批补成门禁，**不会让任何既有条目变红**，
与 §5.17 当时「不擅自改为阻塞，否则会立刻变红」的顾虑相反。这是裁决输入，故仍**不接 CI**
（探测脚本 exit 恒 0），判定权留在 §13 第 12 / 20 项之后。

**M0-04 / M0-10 改 `done` 的口径与 M0-07 的关系（≠ 静默改判）**：§1 的 M0-07 自 G-2 起就标 `done`，
而它的遗留项（§8.3 ⑤⑥ = Gate 批准）与 M0-08 标 `partial` 的理由是**同一件事**。本批把 M0-04 /
M0-10 改 `done` 时沿用「§1 的 `done` = 交付完成且证据入库，不含 Gate 批准」这一既有口径，
因此没有连带把 M0-07 降级为 `partial`；两种口径哪个正确交维护者 → 决策记录 **R-1.5 第 25 项**。

**本批自我纠错一次（同样留证）**：写 §1「历史分布」时先凭记忆落了「G-1 之后 `done 9｜partial 5`」，
随后用 `git show <锚点>:docs/governance/wp-tracker.md | awk …` 在四个锚点上实测均为
`done 10｜partial 4` 将其证伪并改写。教训：**历史数字不得由记忆或累加产生**，
必须写成「在某 commit 上用某命令实测 = N」，否则本节自身就是 §5.16 批评过的写法。

**复算命令**（全部只读，除 worktree 会在 `/tmp` 建临时目录并已清理）：

```bash
node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs          # 含新增校验项 7
node docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs    # rows=78 + 七档分布
bash docs/baseline/2026-12-09/evidence/B-3/derived/prove-tally-decl-check.sh
node docs/baseline/2026-12-09/evidence/B-3/derived/probe-body-vs-index.mjs
python3 docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py
python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control.py
python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control-audit.py
```

### 5.23 PR-19c 提交前复跑：双向证明脚本因锚 `HEAD` 而自我作废（第 8 处，工具侧）

§5.22 落库后，本批在提交 PR-19c 前复跑全量门禁，`prove-tally-decl-check.sh` **不再 PASS**：

```
worktree 已清理：否
期望 A=0 且 B≠0 → 实际 A=0 B=0
RESULT FAIL（判定未生效或 PASS 侧被破坏）
```

- **根因**：脚本 B 侧写 `git worktree add -q --detach "$WT" HEAD`。写它的时候 `HEAD` = `46ad3bb`
  （登记册 §1 尚未刷新）→ B 侧如预期 FAIL；而 **PR-19b 这个提交本身**把修订后的登记册提了进去，
  此后 `HEAD` 树的 §1 已正确 → B 侧 exit=0 → 证明**被自己的交付物作废**。
- **失效族别**：与 §5.22 第 6 项（瞬时值抄成常量）同族而方向相反 —— 那是「该随时间变的写死了」，
  这是「**不该随时间变的证据用了可变引用**」。共同结论：证据脚本的**每一个输入都必须锚不可变标识**
  （commit SHA），`HEAD` / `main` / `今天` 都不算。
- **先例与空白**：最接近的先例是 B-6 的复跑取证 `evidence/B-6/raw/negative-control-post.txt`，
  它把 worktree 基线写成固定 SHA `ff89644` 再 `cherry-pick` 注入 commit —— 但那里的动机是
  **复现特定状态**，不是「防锚腐化」，所以此前**没有任何成文教训**可直接援引（本批是第一次踩）。
  这说明：写成叙述的经验如果没有对应的失败模式命名与检查项，下一次照样漏 —— 故本条单独立节，
  并把「是否加静态门禁」交裁决（决策记录 R-1.5 第 27 项）。
- **修复**（`evidence/B-3/derived/prove-tally-decl-check.sh`）：B 侧改为 `ANCHOR=${1:-46ad3bb}`
  并在输出里打印锚点的提交标题；FAIL 文案区分两种失败模式（`rcA≠0` = PASS 侧被破坏 /
  `rcB=0` = 锚点已不含修订前内容）；顺带修掉反义标签 —— 原 `worktree 已清理：否` 在目录**已删除**
  时输出「否」，读起来像残留，改为 `worktree 残留：是/否`。
- **修复后复跑**（`evidence/B-3/raw/tally-decl-check-anchor-fix.txt`，首份 `tally-decl-check.txt` 保留不覆盖）：
  `A: §1 手写分布不符项=0 / exit=0`；`B: 不符项=6 / exit=1`；`RESULT PASS`。历史不可变 ⇒ **永久可复跑**。
- **同类排查**（只读，已做）：`grep -rn 'worktree add' docs/baseline/2026-12-09/evidence/` 仅 3 处命中，
  另 2 处在 `evidence/B-6/raw/*.txt` 的取证文本内（其中一处已固定锚），**无第二处脚本级 `HEAD` 依赖**。
- **计数联动**：`evidence/B-3/raw/` 由 9 份增至 **10 份**，§3.1 与决策记录 R-1.1 补注同步。

### 5.24 PR-20：§13 待裁决清单的 Issue 草稿改为派生物（维护者第四项裁决）

- **裁决来源**：维护者 2026-12-10 对「评审如何推进」选择**先做 §13 裁决清单的 Issue 草稿**，
  远端 CI 与人工评审仍暂缓。本批只产出**仓库内文本**，不调用任何远端 API、不创建 Issue。
- **为什么必须派生**：清单按 §14.3 只能追加、不得覆盖，手抄的草稿会在下一次修订时与决策记录脱节
  —— 即 GAP-056 描述的失效类，故落 `evidence/G-2/derived/gen-adjudication-drafts.py`
  → 产物 `docs/gates/G0-adjudication-issues.md`（27 项 = §13 的 21 + R-1.5 的 22~27）。
- **段数不写死**：模板的 10 段与 DoD 4 条由脚本从 `.github/ISSUE_TEMPLATE/wp-task.md` **实测**；
  计划所称「9 段」正是 §13 第 4 项的裁决对象，脚本若发现模板变动会报警而非产出残缺草稿。
- **`area:*` 一律留空**（本批被抓的口径错并已在生成物内更正）：规范内 6 值确指 `src/**`，
  但 `area:governance` / `area:docs` / `area:packaging`（`labels.md:80-82`）能覆盖治理类 ——
  它们是**待批准提案**，其生效本身即 §13 第 14 项，裁决前贴标等于替裁决做决定。
  曾考虑让脚本按关键词派生 area 并加断言 A7，**已放弃**（属扩范围而非收口，且需要第 4 份数据源）。
- **自检双向**：`negative-control-drafts.py` 注入 9 例（A1 条数不符 / A1 删行 / A2 跳号 /
  A3 空列 / A3「同上」/ A4 悬空 GAP / A4 索引表列数变化 / A5 少段 / A5 少 DoD）全部 exit≠0，
  另 1 例合规追加（R-1.5 增第 28 项）必须仍 PASS 且草稿 28 段；基线三段 = 生成 / 幂等 / 与仓库产物逐字节比对。
  实测 `RESULT: PASS`（`evidence/G-2/raw/adjudication-drafts.txt`）。
- **沿用 §5.23 的教训**：本批两个脚本**不用 `git worktree`、不引用 `HEAD`**，数据源全部经 argv
  注入临时副本，因此结论不随提交而失效。
- **未做（有意）**：未接 CI。`docs/gates/` 不在 `derived evidence must be up to date` 步骤的
  `git diff` 断言范围内，且门禁覆盖范围本身是 §13 第 12 / 20 / 21 项的待裁决对象（同 §5.19 处置）。
- **计数联动**：`evidence/G-2/raw/` 3 → **4**、`derived/` 5 → **7**，§3.1 已同步。

## 6. 维护规则

1. **每次交付后先改本表再提交**：状态列与 commit 列同批更新，禁止事后补记。
2. `partial` 必须写明剩余项归到哪个批次，否则改标 `pending`。
3. 本表的 WP/T0 名称列**不得改写**为自定义措辞（保持与 PLAN §6.3/§19 可 join）。
4. 派生而非权威：本表引用登记册结论时一律给出文件路径，不复制 GAP 正文。
5. **生成物禁止手工编辑**：凡由脚本产出的文件（`docs/specs/INDEX.md`、`evidence/**/derived/*`、
   `docs/registers/migration-backlog.md` 等）需要补注时，**必须回写生成器**而非直接改产物 ——
   自 G-1 起 CI 会重跑派生链并要求 `git diff` 为空，未回写的手工内容会在下一次重跑被静默删除
   （本规则源于 §5.17 记录的第 2 条：F-5 曾手工补 2 行进 `INDEX.md`）。

## 7. 里程碑批次交付登记（M1～M7 追记，只增不改 §1/§2 的受检结构）

> 本节在 §6 维护规则之外，**专记 §1（M0-01～14）之外的后续里程碑批次**，使本表可审计且不触碰
> `check-tracker.mjs` 校验的 §1 表头/14 行/39 步与 §2.1 T0 结构（该节新增于 `## 6.` 之后，位于文件末尾）。
> 证据列只指向仓库内真实路径；权威状态仍以登记册为准（§4 规则：派生而非权威）。

| 批次 | 交付 | 状态 | 证据 / 落点 | 遗留归属 |
| --- | --- | --- | --- | --- |
| M7-01 | 测试治理基线 + `tests/` Playwright 底座 | done | `docs/testing/`、`tests/browser/canvas2d.smoke.spec.ts`、commit `0a2b992`/`b519b2c` | M7-02～12 |
| M7-02～12 | 功能测试补齐（M8 准入硬门禁） | partial | `evidence/M7/derived/M7-EXIT-GATE.md`、`CHANGELOG.md` [Unreleased] M7-02～12 节；node 77/1220、浏览器 13 passed | 转阻塞门禁/GPU E4/真人评审/远端首绿 = 只有维护者能推进 |

