# G0 Gate Decision Record（M0 → M1）

- 规范依据：`docs/writing-block (95).md`（GAQ-12-03）**§14.1** 决策记录模型、**§14.2** 必备 12 项、
  **§14.3** 决策不可覆盖；`docs/IMPLEMENTATION_PLAN.md:353-364`（M0-AC-001～008 + G0 通过条件）；
  M0 执行计划 **G-2**（`:416-427`，含建议追加的 M0-AC-009～012）。
- ⚠ **生效状态：草案**。§10 的 `approvers` 为空即未生效 —— 按 GAQ-12-03 §6.5「不得将尚未运行的
  构建和测试标记为成功」，执行方不得自批 Gate，本记录只负责把每一项判定与其证据钉死。
- 全部数字均为本轮一手实测（复核命令见 §5），非引用记忆值。

---

## 1. Gate 基本信息（§14.1 字段逐项）

| 字段                   | 值                                                                                                                                                                                                                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                   | `GATE-G0-M0-2026-12-10`                                                                                                                                                                                                                                                                                           |
| `gateId`               | `G0`                                                                                                                                                                                                                                                                                                              |
| `phaseId`              | `M0`（现状盘点与基线冻结）                                                                                                                                                                                                                                                                                        |
| `scope.workPackageIds` | `M0-01` ～ `M0-14`（14 个，见 `docs/governance/wp-tracker.md` §1）                                                                                                                                                                                                                                                |
| `scope.criterionIds`   | `M0-AC-001`～`M0-AC-008`（PLAN §6.5）+ 建议追加 `M0-AC-009`～`M0-AC-012`（计划 `:422-427`）                                                                                                                                                                                                                       |
| `decision`             | **`blocked`**（详见 §9；`passed-with-conditions` 是批准后的目标态，非当前态）                                                                                                                                                                                                                                     |
| `summary`              | 工程侧证据链已闭合（39 个计划步骤全部交付、7 个治理校验器全绿、18 例阴性对照证明门禁有效）；但 Gate 结论仍受两项**执行方无权自行解除**的阻塞：人工评审未发生（AC-007 / AC-011）、CI 从未在远端运行（GAP-022）                                                                                                     |
| `verificationRunIds`   | `VR-A3-typecheck`、`VR-A4-lint-format`、`VR-A5-test`、`VR-A6-build`、`VR-C4-typecheck-test`、`VR-G1-exports`、`VR-G1-sim-r1`、`VR-G1-sim-r2`、`VR-G1-sim-r3`、`VR-G1-negative-control`、`VR-F5-tracker`、`VR-G2-evidence`、`VR-G2-consistency`、`VR-G2-negative-control`（编号由本记录定义，指向 §4/§5 的对应行） |
| `evidenceIds`          | `docs/baseline/2026-12-09/` 下 18 份编号报告 + `docs/registers/`（4 册）+ `evidence/{E-1,E-2,E-3,E-6,F-2,F-5,B-6,G-1,G-2}/`；逐条映射见 §5（G-2 交付物即本文件，落在 `docs/gates/`，不占用编号报告序列）                                                                                                          |
| `waiverIds`            | `W-M0-01`（GAQ-13-01 §14 单批准人偏差，覆盖 16 份 ADR）、`W-M0-02`（ADR-IMP-024 §6.5 一次性 lint 修复许可）—— **两者均待维护者追认**，见 §8                                                                                                                                                                       |
| `findings`             | §13 的 21 项待裁决清单（1～19 来自 `wp-tracker.md` §5 与各报告；第 20、21 项是本 Gate 复核时新发现，出处为 §5 的取证文件）                                                                                                                                                                                        |
| `unresolvedRisks`      | §7（`RSK-IMP-*` 23 条中 5 条等级偏离未裁决；`GAP-040` 51/60 preset 与 seed 无关等 4 条 P0 仍 `identified`）                                                                                                                                                                                                       |
| `conditions`           | §9 的 4 条解除条件，各带 `owner` 与到期点                                                                                                                                                                                                                                                                         |
| `reviewers`            | **（空）** 需架构负责人 + Runtime / 渲染 / Extension 负责人（`docs/adr/ADR-IMP-009.md` §14 的偏差声明要求 G-2 复核）                                                                                                                                                                                              |
| `approvers`            | **（空）** 需包维护者（Gate 批准权不在执行方）                                                                                                                                                                                                                                                                    |
| `decidedAt`            | 2026-12-10                                                                                                                                                                                                                                                                                                        |
| `commitSha`            | `e418818`（本判定的锚点；此后任何 `src/` 变更都使本记录 §3 的工程判定进入 §14.3 的「需重新验证」范围）                                                                                                                                                                                                            |
| `baselineVersion`      | 基线 commit `5b35032`（= `origin/main`）；`package.json:3` = `0.0.0` 而 `CHANGELOG.md:10` = `[2.0.0]`、无 `LICENSE` 文件 → 版本口径本身仍是 **GAP-018 未决项**                                                                                                                                                    |

---

## 2. 验收范围

- **纳入**：M0-01～M0-14 全部工作包；39 个计划步骤（A-1～G-2，快照
  `evidence/F-5/derived/m0-plan-steps.json`）；PLAN §6.5 的 8 条 AC + 计划建议追加的 4 条。
- **不纳入 G0**（属后续阶段准入，见 §12）：浏览器/视觉/集成测试层（M7）、真实渲染性能调优（M5）、
  NPM 发布与 LICENSE（M8）、规范文件重命名（M8-06 / ADR-IMP-018）。

---

## 3. 验收标准完成情况

状态词表取 GAQ-12-03 §13.1（`Not Evaluated / In Progress / Passed / Passed with Conditions / Failed / Blocked / Waived / Expired`）。

| AC                | 内容（PLAN 原文）                              | 方法          | 证据（仓库内真实路径）                                                                                                 | 状态                       | 判定理由 / 条件                                                                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0-AC-001         | 仓库结构与模块边界完成盘点                     | Inspection    | `module-inventory.md`、`evidence/E-1/derived/module-inventory.json`                                                    | **Passed**                 | 17 目录逐项（文件数/行数/职责）；`check-tracker.mjs` V1 PASS                                                                                                                                                                                                           |
| M0-AC-002         | 现有 Package 与依赖关系明确                    | Analysis      | `dependency-graph.md`、`dependency-violations.md`、`.eslintrc.json`（C-5 守卫）                                        | **Passed**                 | E-2 是唯一 raw+derived 齐备且含 hash 清单的目录；违规清单可复算（`scan-dependencies.mjs`）                                                                                                                                                                             |
| M0-AC-003         | 当前构建流程可复现                             | Demonstration | `05-build-report.md`、`evidence/tools/check-exports-artifacts.mjs`、`evidence/G-1/raw/quality-steps-run3-post-g1b.txt` | **Passed with Conditions** | 条件 C1：`npm ci` 仅在 darwin 验证（GAP-039 解除条件要求 linux/darwin/win32 各一次）。条件 C2：「产物逐字节一致」在 B-6 后收窄为三层口径（源码 AST + JS 产物 AST + 声明产物逐字节，`wp-tracker.md` §5.12）——**该收窄解释本身待 G-2 追认，未追认前本条不得升为 Passed** |
| M0-AC-004         | 当前测试状态得到真实记录                       | Test          | `04-test-report.md`（**9 files / 127 passed**）、`11-d-phase-perf-baseline-report.md` §D-5                             | **Passed with Conditions** | 条件：`vitest.config.ts` 的 `include` 未改（计划 D-5 明令禁止）→ `npm run test` 仍含墙钟敏感的 `perf.bench.test.ts`（GAP-028 `in-progress`）。真实记录 = 「如实反映包含关系」，已满足；**未**声称测试覆盖充分                                                          |
| M0-AC-005         | 公共 API 与实现差异完成分析                    | Analysis      | `public-api-inventory.md`、`api-audit.md`（**14 项差异**）、`evidence/E-3/derived/public-api.json`                     | **Passed**                 | 逐符号 `declaredIn` 可复算（`scan-public-api.mjs`）                                                                                                                                                                                                                    |
| M0-AC-006         | 已知架构问题形成清单                           | Inspection    | `docs/registers/architecture-gaps.md`（**56 条**）、`capability-matrix.md`（78 行）                                    | **Passed**                 | `tally-gaps.mjs`：小节 56 = 索引 56 = evidenceIds 56，缺号无、重复无、词表违规 0                                                                                                                                                                                       |
| M0-AC-007         | 实施风险与优先级得到确认                       | Review        | `docs/registers/risks.md`（**23 条**）、`technical-debt.md`（18 条）、`wp-tracker.md` §5.16                            | **Blocked**                | 方法学要求是 **Review**：登记 ≠ 确认。5 处「声明等级 ≠ 推导等级」（RSK-IMP-005/006/015/022/023）尚未裁决，且批准权在维护者 → 执行方不得自批。解除条件见 §9-①                                                                                                           |
| M0-AC-008         | 后续实施范围与基线版本明确                     | Review        | `migration-backlog.md`（`gen-backlog.py` 生成，M0～M8 主归属 + 19 条跨阶段）、基线锚点 `5b35032`                       | **Passed with Conditions** | 条件 C3：**版本口径未定**（GAP-018 `in-progress`：`0.0.0` vs CHANGELOG `2.0.0`、缺 LICENSE）→ 属维护者输入，M0 不得擅自选定（GAP-018 §解除条件原文）。条件 C4：本 Gate 未获批准                                                                                        |
| M0-AC-009（建议） | 真实渲染路径已有可复现的性能基线数字           | Test          | `perf-baseline.json`（**4 scenarios**，含 `honesty` / `constants` 字段）、`perf-environment.md`                        | **Passed with Conditions** | 数字为 observe-only 留档（计划 D-4），**不得**用作回归门禁阈值；runner 环境不可比 → 任何跨机器比较结论都无效                                                                                                                                                           |
| M0-AC-010（建议） | 公开导出面已被快照锁定                         | Test          | `src/public-api.snapshot.test.ts`（C-1，随 127 passed 一起通过）                                                       | **Passed**                 | 快照变更即测试红，属真门禁                                                                                                                                                                                                                                             |
| M0-AC-011（建议） | 「M0 禁止优化清单」已写入 Backlog 并被评审确认 | Review        | `migration-backlog.md` §1/§1.1（**15 项**，`check-forbidden.mjs` 断言 15/15）、`evidence/E-6/`                         | **Blocked**                | 「写入」已完成且自检通过；「**评审确认**」是人工动作，未发生 → 与 AC-007 同因阻塞。解除条件见 §9-①                                                                                                                                                                     |
| M0-AC-012（建议） | npm 发布状态已核实并记录                       | Analysis      | `00-npm-publish-status.md`（A-0，只读前置）                                                                            | **Passed**                 | 结论已固化（包名未被占用 / 从未发布），并驱动 GAP-018 的语义                                                                                                                                                                                                           |

**汇总**：`Passed 6｜Passed with Conditions 4｜Blocked 2｜Failed 0｜Not Evaluated 0｜Waived 0`（合计 12 ✓）。
`Passed` 具体是 AC-001 / 002 / 005 / 006 / 010 / 012。
复算命令（不抄数字，依 `wp-tracker.md` §6 规则 5；按表格行前缀匹配，不依赖行号）：
`grep '^| M0-AC-' docs/gates/G0-decision-record.md | grep -o '\*\*Passed with Conditions\*\*\|\*\*Passed\*\*\|\*\*Blocked\*\*' | sort | uniq -c`
（同时 `grep -c '^| M0-AC-'` = 12，即表中行数与汇总合计一致）。
⚠ 本行初稿曾写 `Passed 5` —— 与表格实际 6 条不符，是 GAP-056 描述的「凭记忆写瞬时值」同类错误，
由本节自身的 `grep` 复核抓到后改正。
**无任何一条凭推测或「文件存在」判为 Passed**；两条 Blocked 的成因是方法学要求人工评审，不是证据缺失。

---

## 4. 测试和审查结果

| 运行                     | 命令                                                                                              | 实测结果                                                                                                                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VR-A3-typecheck`        | `npm run typecheck`                                                                               | 0 error（与 A-3 基线一致）                                                                                                                                                                                                                                             |
| `VR-A4-lint-format`      | `npm run lint` / `npm run format:check`                                                           | **0 error / 14 warning**；format clean                                                                                                                                                                                                                                 |
| `VR-A5-test`             | `npm run test`                                                                                    | **9 files / 127 passed**                                                                                                                                                                                                                                               |
| `VR-A6-build`            | `npm run build`                                                                                   | 14 个产物                                                                                                                                                                                                                                                              |
| `VR-C4-typecheck-test`   | `npm run typecheck:test`                                                                          | **exit=0 / 0 error**（本轮于 `e418818` 复跑取证，见 `evidence/G-2/raw/g2-evidence-e418818.txt`；C-4 在 CI 里仍是 non-blocking，按计划要求）                                                                                                                            |
| `VR-G1-exports`          | `node evidence/tools/check-exports-artifacts.mjs`                                                 | 8 条 `exports` 解析路径（subpath 仅 2 个：`.` / `./auto`）× **14 个 dist 产物** **PASS**（兑现 `05-build-report.md:96` 的欠账）                                                                                                                                        |
| `VR-G1-sim-r1`           | `bash evidence/G-1/derived/run-quality-steps.sh`                                                  | **exit=1** —— 最后一步抓到 F-2 派生证据过期（`wp-tracker.md` §5.17）                                                                                                                                                                                                   |
| `VR-G1-sim-r2` / `r3`    | 同上，分别于 `5f5468f` / `c30e845` 后干净树                                                       | `checks=21 failures=0`，脚本 exit=0                                                                                                                                                                                                                                    |
| `VR-G1-sim-r4`           | 同上，于 `e418818` 工作区（本批已加入第 22 步）                                                   | **`checks=22 failures=0`**，脚本 exit=0（`evidence/G-1/raw/quality-steps-run4-pre-g2.txt`） —— 新增门禁步骤后首次全绿复跑，其 provenance 头部记录了当时 `git status` 的暂存清单                                                                                        |
| `VR-G1-negative-control` | `python3 evidence/G-1/derived/negative-control.py <worktree>`                                     | **RESULT: PASS**，18 例全部符合期望（期望捕获 15 / 已知不覆盖 3）                                                                                                                                                                                                      |
| `VR-F5-tracker`          | `node evidence/tools/check-tracker.mjs`                                                           | §1 = 14 行、引用步骤 39、无主步骤 0、§2.1 = 18 行 → PASS                                                                                                                                                                                                               |
| 治理校验器全量           | 7 个脚本（`tally-{gaps,debt,risks,capability,adrs}`、`check-tracker`、`check-exports-artifacts`） | 全部 **exit=0**（本轮复跑；`tally-adrs` 的去 cwd 依赖修复见 `17-g1-ci-report.md` §4.3，`tally-adrs` 三处 cwd 输出 md5 全等 = `921d3118…`）                                                                                                                             |
| `VR-G2-evidence`         | `bash evidence/G-2/derived/collect-g2-evidence.sh`（任意 cwd）                                    | 一次性重跑本记录 §3/§6/§7 的全部数字判定 → `raw/g2-evidence-e418818.txt`；**该文件是本记录所有实测值的单一来源**                                                                                                                                                       |
| `VR-G2-consistency`      | `python3 evidence/G-2/derived/check-record-consistency.py`                                        | **exit=0**：§3 表 12 行且分布 6｜4｜2 与汇总一致；§11 批次加总 3+10+2+1+11+3 = 30 = 实际提交数、引用的 30 个 sha 全部真实落在 `5b35032..e418818`；§13 声明 21 = 实际 21 且编号连续                                                                                     |
| `VR-G2-negative-control` | `python3 evidence/G-2/derived/negative-control.py`                                                | **RESULT: PASS**，9 例注入全部被捕获 + 基线全绿（`raw/negative-control.txt`）；两次自我证伪 —— 首跑 1 例是**假注入**（锚串命中 §7 而非 §11，改为按行定锚后收敛），§13 扩到 21 项时追加第 9 例（整行删除末行），因为前 8 例抓不到「清单加了行而标题计数未同步」这种失效 |

---

## 5. 证据清单（每条判定 → 可复算来源）

| 证据                  | 路径                                                                                                                                                                                                  | 复算方式                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 环境冻结              | `docs/baseline/2026-12-09/01-environment.md`、`.nvmrc`                                                                                                                                                | `node -v` = 24.13.0、`npm -v` = 11.6.2（本轮实测一致）                                                                                             |
| 五项基线              | `02-typecheck-report.md`、`03-lint-format-report.md`、`04-test-report.md`、`05-build-report.md`                                                                                                       | §4 的命令列                                                                                                                                        |
| 治理基线              | `docs/governance/{wp-tracker,labels}.md`、`.github/ISSUE_TEMPLATE/wp-task.md`、`evidence/F-5/`                                                                                                        | `check-tracker.mjs`                                                                                                                                |
| 登记册四册            | `docs/registers/{architecture-gaps,risks,technical-debt,migration-backlog}.md`                                                                                                                        | `tally-*.mjs` + `gen-backlog.py`                                                                                                                   |
| 规范索引              | `docs/specs/INDEX.md`、`docs/specs/KNOWN-ISSUES.md`、`evidence/F-2/derived/spec-index.json`                                                                                                           | 全链重跑后 `git diff --exit-code docs/specs` = 0（本轮实测 md5 不变）                                                                              |
| ADR 集                | `docs/adr/ADR-IMP-009.md`～`024.md`（16 份）                                                                                                                                                          | `tally-adrs.mjs`：完全合规 16/16、编号连续                                                                                                         |
| CI 定义与本地等价复跑 | `.github/workflows/ci.yml`（G-2 加入 `check-record-consistency` 步骤后为 **167 行**，`e418818` 上是 164 行）、`evidence/G-1/raw/quality-steps-run{1,2,3,4}*.txt`（`run4` 是本批新增第 22 步后的复跑） | `run-quality-steps.sh`（本批起 checks 由 21 → 22）                                                                                                 |
| 门禁有效性            | `evidence/G-1/raw/negative-control.txt`、`evidence/G-1/derived/negative-control.py`                                                                                                                   | 需先建 detached worktree：`git worktree add --detach /tmp/g1neg HEAD`（本轮已按此法执行并在结束后 `git worktree remove --force` 清理）             |
| 性能基线              | `perf-baseline.json`、`perf-environment.md`（均在 `docs/baseline/2026-12-09/`）、`src/benchmarks/`                                                                                                    | `npx vitest run src/benchmarks`（CI 的 `perf` job，`continue-on-error`）                                                                           |
| **本 Gate 取证**      | `evidence/G-2/raw/g2-evidence-e418818.txt`、`evidence/G-2/derived/collect-g2-evidence.sh`                                                                                                             | `bash docs/baseline/2026-12-09/evidence/G-2/derived/collect-g2-evidence.sh`（任意 cwd 可执行，内部按脚本位置推导仓库根并断言 `package.json` 存在） |
| **本 Gate 评审状态**  | `evidence/G-2/review/00-review-not-held.md`                                                                                                                                                           | 该文件显式声明评审**未发生**并列出签核前置条件；评审发生后在此目录追加 `01-review-minutes.md`                                                      |

---

## 6. 未解决缺陷（GAP 台账口径，`tally-gaps.mjs` 实测）

- 状态：`identified 37｜resolved 8｜in-progress 4｜deferred 4｜planned 2｜analyzing 1` = **56** ✓
- 严重性：`Critical 5｜High 26｜Medium 23｜Low 2`；优先级：`P0 22｜P1 27｜P2 7`（无 P3）
- 对本 Gate 结论影响最大的 5 条：

| GAP               | 事实                                                                                  | 对 G0 的作用                                            |
| ----------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| GAP-018           | `version` / `LICENSE` / `CHANGELOG` 三者不自洽，待维护者给版权主体与版本决策          | AC-008 的条件 C3；`W-*` 无法闭合                        |
| GAP-022           | `.github/workflows/ci.yml` 已落地但**从未在 GitHub 运行**（`ahead 30`，HTTPS 无凭证） | Gate 的 `blocked` 主因之一；AC-003 条件 C1 的解除依赖它 |
| GAP-028           | `perf.bench.test.ts` 仍在 `npm run test` 路径内                                       | AC-004 的条件                                           |
| GAP-039           | lockfile 损坏已修但**根因未查明**、未跨平台验证                                       | AC-003 条件 C1                                          |
| GAP-055 / GAP-056 | prettier × ESLint 互斥的处置边界；行数是格式化敏感口径                                | §13 第 10、11 项待裁决                                  |

---

## 7. 风险评估

- `docs/registers/risks.md`：**23 条**（`RSK-IMP-001`～`023`），索引表与小节数一致（`tally-risks.mjs` PASS）。
- **未闭合的评估偏差**（`tally-risks.mjs` 原文，实测于 `e418818`）：**5 条**声明等级 ≠ 概率×影响 推导等级 ——
  `RSK-IMP-005` 高/高=25 推导 Critical ≠ 声明 High、`RSK-IMP-006` 高/中=15 推导 High ≠ 声明 Medium、
  `RSK-IMP-015` 高/高=25 推导 Critical ≠ 声明 High、`RSK-IMP-022` 高/中=15 推导 High ≠ 声明 Medium、
  `RSK-IMP-023` 高/高=25 推导 Critical ≠ 声明 High。原因为 PLAN 声明与登记册推导口径不同，
  M0 只记录差异不擅改（`risks.md` §2）→ 待裁决（§13 第 13 项）。
  声明等级合计 `Critical 2｜High 14｜Medium 7`；若按推导口径改判，Critical 将从 2 升到 4。
- G-1 新发现：`tally-risks` 对「声明等级」与「概率括号数值」两个维度**不参与判定**
  （`wp-tracker.md` §5.17 缺口 #2、#3）⇒ 上述 5 条偏离目前是**假绿灯**，不能当作已受控风险。
- **`src/` 变更归因（逐提交可核实，非断言）**：`git log --format='%h %s' 5b35032..HEAD -- src | wc -l` = **8** 个提交、
  共 70 个文件（其中 10 个为测试/benchmarks，复算：`git diff --name-only 5b35032..HEAD -- src | wc -l`）。逐提交性质：`7e11649` B-5 删未使用导入（ADR-IMP-024 §6.5 许可）｜`2b6aaad` B-4 测试文件重命名｜
  `8682c49` B-7 纯 JSDoc｜`980a711` B-2/C-2 `auto.ts` re-export + 契约测试｜`1c8d088` C 阶段护栏（纯 additive 测试）｜
  `cd9bef0` D 阶段性能基线（纯 additive）｜`e3013d6` E-4（`src/core/types.ts` 3 行，**全在注释内**，修 B-7 引错的 GAP 编号）｜
  `113dc56` B-6 全量 prettier。→ 无一条改运行时语义；零行为变更由 `tally` 之外的机器证据支撑：
  `evidence/tools/check-ast-equivalence.mjs`（源码 AST）与 `check-dist-ast-equivalence.mjs`（JS 产物 AST）逐批通过，
  口径收窄的来龙去脉见 `wp-tracker.md` §5.12 与 §13 第 8 项。

---

## 8. 豁免记录

| 豁免      | 内容                                                                                                   | 状态                                              |
| --------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `W-M0-01` | GAQ-13-01 §14 的单批准人偏差：16 份 ADR 由执行方一人起草并标注 `Accepted`，声明见 `ADR-IMP-009.md` §14 | **待追认**（正是 AC-007/AC-011 Blocked 的对象）   |
| `W-M0-02` | ADR-IMP-024 §6.5 授予 B-5 一次性「删除未使用导入」许可（75 → 0 error）                                 | 已使用完毕；是否扩展到其他 lint 规则 → **待裁决** |
| —         | GAQ-12-03 §13.1 允许 `Waived`，但**豁免必须由有权主体签发** → M0 未产生任何已生效豁免                  | 本记录不得自我签发                                |

---

## 9. 决策结论

**`decision = blocked`**。工程侧无 `Failed` 项，阻塞全部来自「需要仓库外输入 / 需要人工评审」：

| #   | 解除条件                                                                              | owner              | 到期 / 触发点                 |
| --- | ------------------------------------------------------------------------------------- | ------------------ | ----------------------------- |
| ①   | 维护者与三名负责人完成 §3 中 AC-007、AC-011 的 Review（含 §13 全部 21 项裁决）        | 包维护者（召集）   | M1 开工前                     |
| ②   | `origin` 推送凭证就绪，`quality` job 在 GitHub 上**首次全绿**（GAP-022 → `resolved`） | 包维护者           | 获得 PAT / 改 SSH 后首个 push |
| ③   | LICENSE 主体与 `version` 决策落地（GAP-018 → `resolved`），`CHANGELOG` 补 M0 条目     | 包维护者           | M8-08 之前不得放行发布        |
| ④   | §5.12 的「零行为变更」三层口径追认，或改判 AC-003 为 `Failed` 并重做                  | Architecture Owner | 与 ① 同批                     |

①②③④ 全部满足后，本记录通过**新增 Revision** 升级为 `passed-with-conditions`（§14.3：不得覆盖本文）。

---

## 10. 审批主体

- 起草：M0 执行方（本记录作者），角色仅为 **recorder**。
- 需 `reviewers`：架构负责人、Runtime 负责人、渲染负责人、Extension 负责人。
- 需 `approvers`：包维护者（唯一有权签发 §8 豁免与 §9 解除的人）。
- 签核方式：在 §1 的 `reviewers` / `approvers` 单元格填入姓名与日期，并在
  `evidence/G-2/review/` 落一份带时间戳的评审记录。该目录已建立，当前**只有一份占位文件**
  `00-review-not-held.md`（列出 4 条解除条件对应的待落盘记录与评审人必答清单），
  用以证明「评审未发生」这一状态本身有证据、可审计，而不是靠本记录的口头声明。

## 11. 关联 Commit

- 基线锚点：`5b35032`（`origin/main`，M0 起点）。
- 判定锚点：`e418818`。M0 累计 **30** 个提交
  （复算：`git log --format='%h %s' 5b35032..HEAD | wc -l`）。逐批复算结果（合计恰为 30）：

  | 批次         | 提交数 | commit（旧→新）                                                                                                                                        |
  | ------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | A 取证       | 3      | `74467f5`、`58207ad`、`6f67056`（含 A-2 lockfile 修复与 A-3～A-6 基线）                                                                                |
  | B 修复       | 10     | `7e11649`(B-5)、`7538d37`(B-1)、`f86a4cb`(B-3-1)、`2b6aaad`(B-4)、`8682c49`(B-7) ＋ B-6 批 5 个：`cbb77b5`、`1eb3fa8`、`113dc56`、`ff89644`、`e745942` |
  | B/C 混合     | 2      | `980a711`（B-2 + C-2）、`1c8d088`（C-1/C-3/C-4/C-5）                                                                                                   |
  | D 性能       | 1      | `cd9bef0`（D-1～D-6，纯 additive）                                                                                                                     |
  | E/F 盘点治理 | 11     | E 5 个：`050661f`、`8d4b92c`、`e3013d6`、`eb1c675`、`f3cfee2`（含 F-1）；F 6 个：`045bd70`、`c913c36`、`f850c6b`、`1a66076`、`9d86235`、`76171e4`      |
  | G-1          | 3      | `5f5468f`、`c30e845`、`e418818`                                                                                                                        |

  ⚠ 本节初稿的分段写成「6｜9｜4｜3｜6｜5｜3」，加总 **36 ≠ 30** —— 与 §3 的「Passed 5」同一类
  凭记忆错误，同样由本记录自身的加总复核抓到后按 `git log` 重算改正。

- 本记录（G-2）自身是 M0 的**第 31** 个提交；提交后 §3/§6/§7 的所有瞬时数字进入
  「需在新 Revision 里重测」的范围（§14.3）。
- 远端状态：`ahead 30`（`e418818` 实测）、`origin` 为 HTTPS 且无凭证 → 见 §9-②。

## 12. 下一阶段（M1）准入条件

1. §9 的 ①②④ 关闭（③ 允许延后到 M8，但必须在 M1 台账里保持 `in-progress`）。
2. `evidence/G-2/review/` 存在带时间戳的评审记录；`wp-tracker.md` §1/§2 状态与之一致。
3. M1 开工前处置 §13 的**第 6 项**（把 M0 执行计划的 39 步入库），否则 M1 的 CI 无法校验
   「计划 ↔ 交付」映射（`wp-tracker.md` §5.9）。
4. M1 新批次一律按模板 DoD 四条交付（`.github/ISSUE_TEMPLATE/wp-task.md`），
   并遵守 `wp-tracker.md` §6 规则 5（生成物禁止手工编辑）。
5. 性能类结论必须引用 `perf-environment.md` 的环境字段，禁止跨机器比较。

## 13. 待裁决清单（21 项：1～19 有既有登记出处，第 20、21 项为本 Gate 复核新发现）

| #   | 事项                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 出处                                                                | 执行方建议                                                                                                                                                       | 需谁定              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 1   | T0-22 编号冲突（D-3 环境记录 vs C-3 preset 基线）                                                                                                                                                                                                                                                                                                                                                                                                                          | `wp-tracker.md` §5.1                                                | 维持「以计划正文为准，T0-22 归 D-3」，10 号报告不回改、只追加勘误注                                                                                              | 维护者              |
| 2   | 10 个步骤无 T0 编号（39 步 vs 26 号）                                                                                                                                                                                                                                                                                                                                                                                                                                      | §5.3                                                                | M1 起「每步骤一排期 ID」；是否修订 GAQ-12-PLAN-01                                                                                                                | 维护者              |
| 3   | 证据未普遍分层、16 类证据仅产出 8 类                                                                                                                                                                                                                                                                                                                                                                                                                                       | §5.4                                                                | 追认为事实而非遗漏：`Screenshot/Visual` → M7，`SBOM/License` → 随 GAP-018                                                                                        | 架构负责人          |
| 4   | 计划称 Issue 模板「9 段」而规范是 10 段                                                                                                                                                                                                                                                                                                                                                                                                                                    | §5.5                                                                | 以规范 10 段为准，计划该数字记为勘误                                                                                                                             | 维护者              |
| 5   | MR2 的 `phase` 词表与 §11.3 的 `phase:m0..m8` 语义冲突                                                                                                                                                                                                                                                                                                                                                                                                                     | §5.7、`labels.md` §5                                                | 追认现处置（工作包走标题 `[M0-NN]`），或新建 14 个 `WP-M0-NN` 标签                                                                                               | 维护者              |
| 6   | M0 执行计划不在仓库内，V1 类校验依赖本机绝对路径                                                                                                                                                                                                                                                                                                                                                                                                                           | §5.9                                                                | **纳入仓库**（附录或 `docs/governance/m0-plan-steps.md`），冻结快照退居校验基准                                                                                  | 维护者              |
| 7   | ADR §11 两个「标 M0 却悬空」的步骤                                                                                                                                                                                                                                                                                                                                                                                                                                         | §5.11                                                               | 追认 F-5 的补做；ADR 的 Implementation Plan 表新增「验收证据」列                                                                                                 | 架构负责人          |
| 8   | 「build 产物逐字节一致」口径收窄为三层                                                                                                                                                                                                                                                                                                                                                                                                                                     | §5.12、AC-003 条件 C2                                               | 追认三层口径，否则 AC-003 → `Failed`                                                                                                                             | Architecture Owner  |
| 9   | `.git-blame-ignore-revs` 需每 clone 手工启用                                                                                                                                                                                                                                                                                                                                                                                                                               | §5.13                                                               | 写入 `README.md` 贡献说明（M0 不改 git config）                                                                                                                  | 维护者              |
| 10  | prettier `semi:false` × ESLint `no-extra-semi` 的禁止放宽边界                                                                                                                                                                                                                                                                                                                                                                                                              | §5.14、GAP-055                                                      | 决定「与格式化器定义互斥的规则可关闭」是否回填 GAQ-12-03 附录                                                                                                    | 架构负责人          |
| 11  | 行数/条数等格式化敏感口径（GAP-056）                                                                                                                                                                                                                                                                                                                                                                                                                                       | §5.16                                                               | M1 重建派生链；在此之前所有行数值必须带锚点 commit                                                                                                               | 架构负责人          |
| 12  | G-1 实测的 3 处门控覆盖缺口，**是否新开 GAP-057**                                                                                                                                                                                                                                                                                                                                                                                                                          | §5.17                                                               | 建议新开（与 GAP-056 是不同失效类），并把缺口 #2/#3 转为阻塞；**与第 20 项同批裁决**（同为「声明有判定、实际无判定」）                                           | 维护者 + 架构负责人 |
| 13  | 5 处 RSK 声明等级 ≠ 推导等级                                                                                                                                                                                                                                                                                                                                                                                                                                               | `risks.md` §2、§5.16                                                | 逐条决定「改声明」或「改推导口径」，二选一后门禁才可阻塞                                                                                                         | 架构负责人          |
| 14  | PLAN §19 用 7 种任务类型，规范 §11.3 只定义 4 种（9/18 无法直译）                                                                                                                                                                                                                                                                                                                                                                                                          | `labels.md` §0/§3                                                   | 追认 6 个扩展标签，或修订 §11.3                                                                                                                                  | 维护者              |
| 15  | `priority:p3` 零使用                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `labels.md`（`e418818` 实测无 P3）                                  | 保留待用，或删除以免标签集虚胖                                                                                                                                   | 维护者              |
| 16  | GAP-039 根因未查明且未跨平台验证                                                                                                                                                                                                                                                                                                                                                                                                                                           | `architecture-gaps.md` GAP-039                                      | 由 §9-② 的 CI 首跑解除；在此之前 AC-003 保持条件态                                                                                                               | 维护者              |
| 17  | `printWidth` 是否从 **100** 提到 120（计划 B-6 方案 B 的遗留疑问）                                                                                                                                                                                                                                                                                                                                                                                                         | `16-b6-format-report.md:201`、`.prettierrc`                         | 建议**不改**（改动即再一次全量格式化，收益不明）                                                                                                                 | 维护者              |
| 18  | B-3 提交2：LICENSE 主体 / `version` 取 `0.1.0` 还是 `2.0.0` / CHANGELOG 的 M0 条目                                                                                                                                                                                                                                                                                                                                                                                         | GAP-018；`wp-tracker.md` §1.1 M0-04                                 | 必须维护者提供，M0 不擅自选定                                                                                                                                    | 包维护者            |
| 19  | CI 从未在远端运行 → GAP-022 保持 `deferred` + blocked-on                                                                                                                                                                                                                                                                                                                                                                                                                   | GAP-022、`17-g1-ci-report.md` §6                                    | 走 §9-②；不得以「文件存在」替代「跑过」                                                                                                                          | 包维护者            |
| 20  | G-2 复核时发现 **生成器自身**也有硬编码瞬时值与无条件 `PASS`：`gen-backlog.py:532` 写死「54 条」（实测已 56），`:537` 的被禁优化行不派生却恒判 PASS —— 已回写生成器改为派生 + 引外部命令（产物重跑后自洽：`§8.3 达成度 5 + 解除条件 51 = 56`）                                                                                                                                                                                                                             | 本记录 §5 的 `evidence/G-2/raw/g2-evidence-e418818.txt`             | 建议与第 12 项合并进同一条新 GAP（同属「门禁自判绿灯」失效类），并追认本次回写                                                                                   | 架构负责人          |
| 21  | `format:check` 与 `lint` 只覆盖 `src/**`（实测 `package.json`：`prettier --check "src/**/*.ts"`、`eslint src/ --ext .ts`，仓库无 `.prettierignore`）→ 本批新增的 `.py`/`.sh` 工具与全部 `docs/**` 从未进过格式化门禁。扩围会立刻变红：`prettier --check 'docs/**/*.md'` **126/165 不合规（exit=1）**、`docs/**/*.json` **5/7（exit=1）**、`.py` 无 parser（**exit=2**）；实证 = 本批 `check-record-consistency.py` 有 7 行超 `printWidth:100`（最长 116）而门禁全程 exit=0 | `evidence/G-2/raw/g2-evidence-e418818.txt` 的「门禁覆盖范围实测」段 | M1 分两步扩围（先 `.prettierignore` 圈定 `docs/baseline/**/raw`，再按目录逐个纳入），**M0 不做 docs 全量格式化**（会再造一个巨型 commit，与 B-6 的隔离原则冲突） | 维护者              |

---

## 14. 决策不可覆盖声明（GAQ-12-03 §14.3）

本记录是独立审计记录，**后续修订一律以新增 Revision 或重新评审实现，不得静默覆盖**。
若 §3 的任何状态要改变，必须同时给出：新的 `verificationRunId`、新的证据路径、
以及 §1 的 `decidedAt` / `commitSha` 更新（旧值保留在 Revision 的差异表里）。

### 附：本记录自身的口径提示

§3 表格里的条数（56 / 23 / 18 / 16 / 39 / 127 / 18 例）都是**在 `e418818` 上实测的瞬时值**。
它们由登记册与脚本产出，随 M1 推进会过期 → 复算命令见 §4 / §5；本记录不声称这些数字长期成立，
只声称「在上述 commit 上被这些命令证明过」。这正是 GAP-056 要求的写法。

---

# Revision R-1（2026-12-10，B-3 提交2 落地）

追加而非覆盖（§14.3）。本 Revision 只处理 §9 的第 **③** 条解除条件及其连带项；
§1～§14 正文一字未改，其中的瞬时数字仍是 `e418818` 上的实测值。

## R-1.0 触发原因

维护者于 2026-12-10 就 §13 第 18 项下达裁决：`version = 0.1.0`、`LICENSE = MIT`（版权主体
`RegalPine`）、远端 CI 暂缓推送。执行方据此完成 B-3 提交2（PR-19a = `46ad3bb`），
并同批复核 README 时发现一条 §13 未覆盖的缺陷（GAP-057）。

## R-1.1 §14.3 要求的四要素

| 要素                      | 原值（保留，不回改）                                                                          | R-1 新值                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `decidedAt`               | 2026-12-10（判定锚在 `e418818`）                                                              | 2026-12-10（R-1 追加；本 Revision 不构成新 Gate 判定）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `commitSha`               | `e418818`                                                                                     | 落地件锚 `46ad3bb`（PR-19a）；本 Revision 自身落在 PR-19b                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `verificationRunIds`      | `VR-G2-evidence`、`VR-G2-consistency`、`VR-G2-negative-control`                               | 新增 `VR-B3-pack`（`evidence/B-3/raw/b3-commit2-a7e3a45.txt` §2）、`VR-B3-baselines`（同文件 §5/§6 六项基线 + 7 校验器）、`VR-B3-post-pr19a`（`b3-commit2-46ad3bb.txt`）、`VR-R1-scope-defect`（`checker-scope-defect.txt`）、`VR-R1-negcontrol`（`negative-control-13cases.txt`）、`VR-R1-audit`（`plan-coverage-after-pr19a.txt`，V3 = 64 通过｜2 例外）、`VR-R1-audit-neg`（`negative-control-audit-9cases.txt`）、`VR-R1-tally`（`tally-decl-check.txt`，A=0 / B=1 双向）、`VR-R1-bodyvsidx`（`body-vs-index-probe.txt`，57 条比对不一致 = 0） |
| `evidenceIds`             | §5 的 18 份报告 + `evidence/{E-1,E-2,E-3,E-6,F-2,F-5,B-6,G-1,G-2}/`                           | 追加 `evidence/B-3/`（`derived/` 4 件 = 采集器 + 作用域缺陷复现 + 手写分布门禁双向证明 + 正文↔索引交叉探测；`raw/` 8 份：两次采集 + 作用域缺陷复现 + 13 例双向门禁自检 + 完成度审计复跑 + 9 例审计阴性对照 + tally 双向证明 + 交叉探测）                                                                                                                                                                                                                                                                                                           |
| §1 `baselineVersion` 字段 | 「`package.json:3 = 0.0.0` 而 `CHANGELOG.md:10 = [2.0.0]`、无 `LICENSE` 文件 → GAP-018 未决」 | **被 R-1 取代**：`package.json` = `0.1.0`、`LICENSE` 就位（MIT/RegalPine，21 行）、`CHANGELOG` 新增 `[0.1.0]` 并把 `[2.0.0]`/`[1.0.0]` 标注为历史声明 → GAP-018 / GAP-038 → `resolved`                                                                                                                                                                                                                                                                                                                                                             |

### R-1.1 补注（PR-19c，2026-12-10，追加而非改表）

本 Revision 之后又做了一次**干净树采集**：`evidence/B-3/raw/b3-commit2-9a28690.txt`
（HEAD=`9a28690`，`git rev-list --count 5b35032..HEAD` = 36，文件内无任何 `exit≠0` 步骤）
⇒ `evidence/B-3/raw/` 现为 **9 份**，上表的「8 份」是 PR-19b 时点的枚举，不再等于目录现状。
新采集仅印证 R-1.2 已有的判定，并额外给出校验项 7 落地后的 `§1 手写分布不符项=0`；
**不改变任何 AC 结论**，故按 §5.20 的同一口径不回填上表，只在此追加。供后续引用的运行号：
`VR-B3-post-pr19b`。

同批提交前复跑还抓到并修好一处**工具缺陷**（`evidence/B-3/raw/tally-decl-check-anchor-fix.txt`，
故 `raw/` 实际为 **10 份**）：R-1.4 第 1 点提到的双向证明脚本，其 B 侧当时锚 `HEAD` 而非固定 SHA ——
PR-19b 把修订后的登记册提交后，`HEAD` 树已合规，复跑退化为 `A=0 / B=0` 即**证明自我作废**。
已改为固定锚 `46ad3bb` 并复跑得 `A=0 / B=1（不符项 6）/ RESULT PASS`。
影响面：**这不推翻 R-1.4 第 1 点的结论**（判定确实会 FAIL 这一事实由两份 raw 独立留存），
但它说明「双向证明」这类证据自身也要过 §5.16 的可复算关。详见 `wp-tracker.md` §5.23。
新增运行号：`VR-B3-anchor-fix`。

## R-1.2 对 §3 各条的影响

| AC        | §3 原状态                  | R-1 后状态                                         | 变化内容                                                                                                                                                                                                                 |
| --------- | -------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M0-AC-008 | **Passed with Conditions** | **Passed with Conditions**（条件由 2 条减为 1 条） | 条件 C3（版本口径未定 / 缺 LICENSE）**已闭合**：`npm pack --dry-run` 得 `total files: 17` 且含 `1.1kB LICENSE`，`npm view` 仍 `E404` 与「从未发布，首个版本 0.1.0」口径一致。剩余条件 C4（本 Gate 未获批准）非执行方可解 |
| M0-AC-006 | **Passed**                 | **Passed**（不变）                                 | 条数从 56 增至 57（GAP-057 建档），`tally-gaps.mjs` 三口径仍一致（57/57/57），不改判                                                                                                                                     |
| M0-AC-012 | **Passed**                 | **Passed**（不变）                                 | A-0 的「从未发布」结论被 README 误用（原写 `npm install @regalpine/...`）→ 已修 README 并登记 GAP-057；A-0 自身的判定不受影响                                                                                            |
| 其余 9 条 | —                          | —                                                  | 无一改动。`Blocked` 的 AC-007 / AC-011 仍阻塞于人工评审（§9-①），本 Revision 不构成评审                                                                                                                                  |

**汇总数字不变**：`Passed 6｜Passed with Conditions 4｜Blocked 2`，表中仍 12 行 ——
复算：`grep '^| M0-AC-' docs/gates/G0-decision-record.md | grep -o '\*\*[^*]*\*\*' | sort | uniq -c`
（注意本 Revision 的表格里也含 `M0-AC-` 行，故权威口径是 §3 区段内的计数，
由 `evidence/G-2/derived/check-record-consistency.py` 限定作用域后给出）。

## R-1.3 对 §9 解除条件的影响

| #   | §9 原状态                       | R-1 状态                                                                   | 证据                                                                                                      |
| --- | ------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ①   | 未满足（评审未发生）            | **未满足**                                                                 | `evidence/G-2/review/00-review-not-held.md` 仍是唯一记录                                                  |
| ②   | 未满足（远端无凭证）            | **未满足**，且维护者明确「暂缓推送」→ GAP-022 保持 `deferred` + blocked-on | §13 第 19 项、`risks.md` §3                                                                               |
| ③   | 未满足（待维护者输入）          | **已满足**（2026-12-10）                                                   | `LICENSE`、`package.json:3`、`CHANGELOG.md` 的 `[0.1.0]`、`evidence/B-3/raw/b3-commit2-46ad3bb.txt` §1/§2 |
| ④   | 未满足（待 Architecture Owner） | **未满足**                                                                 | §13 第 8 项                                                                                               |

②④① 未闭合 ⇒ **`decision` 仍为 `blocked`**。本 Revision 不改变 §9 的结论，只把 ③ 从待办中划掉。

## R-1.4 门禁工具的修订（追加 Revision 的前置条件）

追加本 Revision 暴露出校验器自身的作用域缺陷 —— 若不先修，任何合规追加都会把门禁打红：

1. `check-record-consistency.py` 首版 V1 全文扫 `| M0-AC-` 行、V3 取 §13 到文件末尾。
   复现取证 `evidence/B-3/raw/checker-scope-defect.txt`：追加一段含 1 条 AC 行 + 1 条编号行的
   Revision，旧口径得 V1 `12→13`、V3 `21→22`（均误报），新口径（限 §3～§4 / §13～§14）保持沉默。
2. `negative-control.py` 由 9 例扩为 **11 例注入 + 1 例合规追加 + 1 例基线**，双向界定作用域：
   新增「§3 表内多出 AC 行」「§13 表尾多出编号行」两例证明收紧作用域**没有削弱**捕获能力，
   新增 Revision 追加例证明**不再误报**。全跑结果 `RESULT: PASS`（`negative-control-13cases.txt`）。
3. `gen-backlog.py` 修两处：`GAP_ORIGIN` 区间表 + 覆盖断言（取代 §6 里写死的「GAP-055/056」句，
   属 GAP-056 同类缺陷），依赖列只收录登记册中真实存在的 id（GAP-057 正文提到的
   `GAP-058` 是尚未建档的号，不再作为悬空依赖进入 Backlog，改为控制台告警）。
4. `audit-plan-coverage.py` 移除 `LICENSE` 例外（该落地件已存在，继续豁免等于把「暂时未产出」
   伪装成「永久不产出」），并新增 stale 检查：例外对应路径存在即 `exit=1`。
   `negative-control-audit.py` 加第 8 例（把 `LICENSE` 注回例外表必须被抓）→ 9 项全 OK，
   取证 `evidence/B-3/raw/negative-control-audit-9cases.txt`。
5. `tally-gaps.mjs` 补**校验项 7 = §1 手写分布反向核对**。首版注释头声明「校验 §1/§3 的手写
   统计数字」，代码却只 `console.log` 分布、从不比对 —— 声明的判定不存在，于是
   `architecture-gaps.md` §1 的分布自 54 条时代起一路与 §2 脱节而门禁恒绿。补判定后双向取证
   （`evidence/B-3/raw/tally-decl-check.txt`）：当前工作区 `不符项=0 / exit=0`，同一份新脚本跑
   `46ad3bb` 的 worktree 得 `不符项=6 / exit=1`（`Low 0↔2`、`P2 5↔7`、`identified 35↔37`、
   `resolved 7↔8`、`analyzing 2↔1`、`合计 54↔56`）。AC-006 的判定不变，但**该 AC 此前的通过
   证据比声明的弱**，故在此显式记录而非静默补齐。
6. `prove-tally-decl-check.sh` 的 B 侧锚点由 `HEAD` 改为**固定 `46ad3bb`**。首版把「修订前」定义成
   `HEAD`，而本 Revision 的落地提交自身就让 `HEAD` 变成了修订后 —— 复跑退化为 `A=0 / B=0`，
   证明**被自己的交付物作废**（实测与修复过程见 `wp-tracker.md` §5.23、
   `evidence/B-3/raw/tally-decl-check-anchor-fix.txt`）。修复后永久可复跑；**不改任何 AC 判定**。

## R-1.5 本 Revision 新增的待裁决项（编号接续 §13；§13 本体保持 21 项，待批准后再补行）

| #   | 事项                                                                                                                                                           | 出处                                   | 执行方建议                                                                                             | 需谁定              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------- |
| 22  | F-3 当时判定「README 指标已校正」而**漏掉了安装可达性**，是否回溯把 F-3 的完成度改记为「部分完成」                                                             | GAP-017 的「F-3 复核漏项」段、GAP-057  | 不改历史报告的正文（GAQ-13-02 §10.3），以 GAP-057 + 本条并列留痕即可                                   | 维护者              |
| 23  | `migration-backlog.md` 头部的「基线 commit / 生成时间」仍是生成器内写死字面量                                                                                  | `gen-backlog.py:173`                   | 随 §13 第 11 项（GAP-056 派生链重建）一并处理，或让生成器读 `git rev-parse HEAD`                       | 架构负责人          |
| 24  | §13 第 12 项若获批新开 GAP，将占用 **GAP-058**；GAP-057 已被 README 缺陷占用，两者不得混号                                                                     | §13 第 12 项、GAP-057 正文「编号说明」 | 裁决第 12 项时按 GAP-058 建档；`tally-gaps.mjs` 强制 ID 连续，跳号会直接失败                           | 维护者 + 架构负责人 |
| 25  | WP 状态口径不对称：M0-07 标 `done` 而其唯一遗留正是本 Gate 未获批准，M0-08 因同一原因标 `partial`                                                              | `wp-tracker.md` §1 / §1.1 / §5.22      | 二选一并写进状态词表：要么两者都 `partial`，要么新增 `done-gate-pending`；不建议都 `done`              | 维护者 + 架构负责人 |
| 26  | 「工具声明的判定 ≠ 实现的判定」是否合并为一个 GAP 立项（本批已在 `tally-gaps.mjs`、`check-record-consistency.py` 首版、`audit-plan-coverage.py` 三处独立命中） | R-1.4 第 1/4/5 点、§13 第 12 项        | 与第 12 项合并为 GAP-058，判定标准定为「每条门禁声明必须有对应注入用例」                               | 架构负责人          |
| 27  | 是否为**证据脚本**增设静态门禁：禁止把结论锚在可变引用上（`worktree add … HEAD`、把 `git rev-parse HEAD` 的值写进结论文本等），命中即 `exit≠0`                 | R-1.4 第 6 点、`wp-tracker.md` §5.23   | 建议并入第 26 项的立项范围，追加一条判定标准「证据脚本的输入必须是不可变标识」；纯 grep 可实现，误报低 | 架构负责人          |

## R-1.6 复算命令

```bash
bash docs/baseline/2026-12-09/evidence/B-3/derived/collect-b3-evidence.sh   # 六项基线 + pack + 7 校验器
python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control.py   # 13 项双向门禁自检
python3 docs/baseline/2026-12-09/evidence/B-3/derived/prove-checker-scope-defect.py
bash docs/baseline/2026-12-09/evidence/B-3/derived/prove-tally-decl-check.sh   # 校验项 7 双向证明（A=0 / B=1）
python3 docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py                # 派生 Backlog（条数以 tally-gaps.mjs 输出为准，不在此写死）
npm pack --dry-run | tail -3                                               # LICENSE 是否进 tarball
```

> 采集器自身的 `exit` 只表示「采集跑完」，判定以文件内各步骤的 `exit=` 行为准。

## R-1.7 第四项裁决的执行记录（2026-12-10，追加）

维护者对「评审如何推进」裁定：**先做本记录 §13 裁决清单的 Issue 草稿**（远端 CI 与人工评审仍暂缓）。
本 Revision 只登记执行结果，**不改动 §13 / R-1.5 的任何待裁决判定**：

- 草稿以派生方式落 `docs/gates/G0-adjudication-issues.md`（生成器
  `evidence/G-2/derived/gen-adjudication-drafts.py`，断言 A1～A6），条目 **27 = §13 的 21 + R-1.5 的 22~27**；
  每份严格采用 Issue 模板实测的 10 段结构与 4 条 DoD。
- **不调用远端 API、不创建 Issue** —— 创建动作需另行授权；`labels.md:80-82` 的扩展 area 标签在裁决前不贴。
- 生成器的双向自检（9 例注入全部被捕获 + 1 例合规追加不误伤 + 基线三段）见
  `evidence/G-2/raw/adjudication-drafts.txt`；口径与取舍见 `docs/governance/wp-tracker.md` §5.24。
- 复算：`python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only`
