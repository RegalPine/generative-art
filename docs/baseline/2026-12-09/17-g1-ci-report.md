# G-1 报告 —— 最小 CI 落地与门禁有效性证明

- **WP**：M0-13（计划 G-1 / T0-17）
- **日期**：2026-12-10
- **提交**：`5f5468f`（PR-17a —— CI + 校验器退出码修复 + F-2 派生链去硬编码）、
  `c30e845`（PR-17b —— 本报告 + 18 例阴性对照 + tracker §5.17）、本批 PR-17c（run3 复跑取证 +
  报告数字复核）。M0 累计 **29** 个提交（`git rev-list --count 5b35032..HEAD` 于 `c30e845` 实测）。
- **前置**：B-6 已完成（`16-b6-format-report.md`）—— 计划 :152-157 要求 `format:check` 只能在
  全量格式化之后进入 CI，本文件创建于 B-6 之后，顺序约束天然满足。
- **结论**：CI 定义已落地并在本地逐步复现通过（checks=21 / failures=0），
  但**从未在 GitHub 上运行过** → GAP-022 保持 `deferred`（blocked-on 远端推送凭证），
  G-2 判定 G0 时**不得**把「CI 已建立」标为 Passed。

---

## 1. 计划要求逐条对照

计划 G-1 原文要求的步骤链：
`checkout` → `setup-node`(`node-version-file: .nvmrc`, `cache: npm`) → `npm ci` →
`npm run typecheck` → `npm run lint` → `npm run format:check` → `npm run test` →
`npm run build` → `verify exports vs artifacts` → `upload-artifact`(`docs/baseline/**`)。

| 计划要求                                                    | 实现位置                                          | 实测证据                                                                             | 状态        |
| ----------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------- |
| `.github/workflows/ci.yml` + `.nvmrc`                       | 新建 164 行；`.nvmrc` = `24.13.0`（A-1 已建）     | YAML 经 js-yaml 与 python-yaml 双重解析                                              | ✅          |
| checkout / setup-node(node-version-file, cache)             | `ci.yml:39-44`                                    | —                                                                                    | ✅          |
| npm ci → typecheck → lint → format:check → test → build     | `ci.yml:46-66`                                    | `raw/quality-steps-run2-clean.txt` 各项 exit=0                                       | ✅          |
| `verify exports vs artifacts`（B-1 的校验脚本）             | 新建 `evidence/tools/check-exports-artifacts.mjs` | 8 条 exports 路径 × 14 产物，PASS exit=0                                             | ✅          |
| upload-artifact `docs/baseline/**`                          | `ci.yml:95-102`（`if-no-files-found: error`）     | 远端未跑，仅静态校验                                                                 | ⚠ 未验证    |
| 分离 job：`perf`（`continue-on-error`，注明环境敏感非门禁） | `ci.yml:120-134`                                  | YAML 解析确认 `continue-on-error: true`                                              | ✅          |
| 分离 job：`typecheck:test`（non-blocking，C-4）             | `ci.yml:105-117`                                  | 同上                                                                                 | ✅          |
| 分离 job：`perf-baseline`（observe-only，D-4）              | `ci.yml:137-159`                                  | 同上                                                                                 | ✅          |
| 已知阻塞：推送需 PAT/SSH → CI 缺失登记 GAP-022 `blocked`    | `architecture-gaps.md` GAP-022                    | `git rev-list --count origin/main..HEAD` = **28**（实测于 `5f5468f`；本批提交后 29） | ✅ 如实登记 |

**对计划的两处主动偏离（均已在文件内注明理由）**：

1. 计划称校验脚本为「B-1 的校验脚本」，但 `05-build-report.md:96` 明确记录该脚本**从未创建**、
   留给 G-1 固化进 CI。本批兑现该欠账，并放在 `evidence/tools/` 而非新建 `scripts/`，
   以免与既有 7 个治理校验器形成双入口。
2. 计划未要求「派生证据新鲜度」断言。B-6 的教训（`wp-tracker.md` §5.16 / GAP-056：格式化让
   行数口径静默漂移）证明：**只要证据是脚本产物，CI 就必须重跑脚本并要求 `git diff` 为空**，
   否则门禁本身会过期。故新增该步骤（`ci.yml:82-101`）。这是新增而非缩减范围。

---

## 2. job 结构与阻塞性（js-yaml 实测，非人工数）

| job              | 阻塞？                    | steps                  | 用途                                                                    |
| ---------------- | ------------------------- | ---------------------- | ----------------------------------------------------------------------- |
| `quality`        | **是**                    | 12（展开为 21 项检查） | A-3～A-6 五项 + 导出一致性 + 7 个治理校验器 + 派生证据新鲜度 + 上传证据 |
| `typecheck-test` | 否（`continue-on-error`） | 4                      | C-4 的测试类型检查，M0 明确 non-blocking                                |
| `perf`           | 否                        | 4                      | D-5 的墙钟基准；runner CPU/内存不可比，任何数字不得写入基线结论         |
| `perf-baseline`  | 否                        | 5                      | D-4 的结构化指标留档                                                    |

`permissions: contents: read`（最小权限）、`concurrency` 分组键仅在服务端求值、
workflow 全文未把 event 字段插入 `run:` → 无注入面（约束已写入 `ci.yml:26-28` 注释）。

---

## 3. 本地等价验证（GAP-022 下的替代取证）

因无法真跑 Actions，新增 `evidence/G-1/derived/run-quality-steps.sh`：按 `quality` job 的
步骤顺序逐条执行，**记录每项 exit code 而不首败即中断**（GitHub 默认首败即停会掩盖后续问题）。

`raw/quality-steps-run2-clean.txt`（第一批提交 `5f5468f` 后干净树复跑）；
`raw/quality-steps-run3-post-g1b.txt`（第二批提交 `c30e845` 后再次复跑，证明第二批的
tracker / `tally-adrs.mjs` 改动未破坏任何门禁）：

```
checks=21 failures=0     → 脚本整体 exit 0
install/typecheck/lint/format:check/test/build  全部 exit=0
verify exports vs artifacts                     exit=0
7 个治理校验器                                    exit=0
4 个派生脚本 + gen-spec-index + prettier + gen-backlog exit=0
derived evidence must be up to date             exit=0
```

复测基线未变（与 A-3～A-6 一致）：
`typecheck` 0 error｜`lint` **0 error / 14 warning**｜`format:check` clean｜
`test` **9 files / 127 passed**｜`build` 14 产物。

---

## 4. 本批修掉的三个真实缺陷

### 4.1 假门禁：校验器打印失败却恒 exit 0

`wp-tracker.md` §5.15 取证：`tally-gaps` / `tally-debt` / `tally-risks` / `tally-capability` /
`scan-dependencies` 五个脚本无论自检结论如何都返回 0 —— 若直接接入 CI，门禁等于不存在。
本批为前四个补 `process.exit(ok ? 0 : 1)` 形式（复用其既有判定变量，不新增口径），
`scan-dependencies` / `scan-spec-index` 补**仓库根守卫**（cwd 解耦 + `exit 2`，
否则在非根目录下会静默产出空索引，比报错更危险）。

### 4.2 CI 新鲜度断言首跑即抓到 F-2 派生链过期

`raw/quality-steps-run1-stale-capture.txt`：前 16 步 exit 0，最后一步 **exit=1**，抓到
`evidence/F-2/derived/spec-index.json` 停在 `total: 110`（实际 **111**）——
两个独立成因：

1. **F-4 恢复了 `docs/API_REFERENCE.md`** 后未重跑 `scan-spec-index.mjs`；
2. **F-2 生成索引之后又改写了 `docs/writing-block.md`**（§11 断链修正，同一 commit 内），
   导致 `bytes 13484 → 15312`、`lines 631 → 643`、`sha256` 变化而 JSON 未刷新。

这正是 `KNOWN-ISSUES.md` **KI-10 预言的失效**（「过期索引比无索引更危险」），
故该 KI 已被实测兑现两次，判据刷新为 **111 = 111** 并标注「G-1 起由 CI 强制」。

据此把 `gen-spec-index.py` 的手写字面量全部改为派生：

| 原硬编码                                                                          | 现状                                                                                                     |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 「110 行」「主索引表（110 行）」「系列分布（110 行）」                            | `d["total"]` / `len(rows)`                                                                               |
| 「含 1 份非规范（`IMPLEMENTATION_PLAN.md`）」                                     | `len(non_spec)` + 实测文件名列表（现为 2 份）                                                            |
| 「109 − 1 = 108」「即计划所称 109 条」                                            | `with_id` / `unique_id` 推导                                                                             |
| §3 的 `32,709 B / 1,380 行`、`writing-block (76)/(77)`                            | 从 `byteIdentical` + `spec-index.json` 逐字段取                                                          |
| §6 的 `7 文件 / 1,465 行`、`6 文件 / 1,185 行`、`3 文件 / 228 行`、`8 个导出符号` | 从 **E-1 module-inventory.json** 与 **E-3 public-api.json** 推导（B-6 后实测为 1,510 / 1,168 / 230 / 8） |
| §7 的 `docs/writing-block.md:615-627` 行号锚点                                    | 运行时定位 `## 11.` 与其后表格 → 现为 `:619-631`                                                         |
| §1 系列表非规范行的标签 `）`（`'（无编号）'[4:6]` 切片缺陷）                      | 键改判空分支 → 正确输出「非规范 / 2 / —」                                                                |

另发现 **F-5 曾在 `docs/specs/INDEX.md` 手工补 2 行**（WP 编号权威源）。纳入 CI 重跑后，
任何未回写生成器的手工编辑都会被静默删除 → 已将该补注收编进 `gen-spec-index.py`。
该补注里的 `KNOWN-ISSUES.md §KI-06（:68）` 锚点本身已失效（实测在 `:62`），改为按节名引用。

生成链补 `prettier --write docs/specs/INDEX.md` 一步（提交版是 prettier 对齐形态），
断言范围由 `docs/baseline docs/registers` 扩到 **`+ docs/specs`**。
幂等性实测：连续两轮全链重跑后 `git status` 对 E-1/E-2/E-3/`docs/registers` **无输出**，
`spec-index.json` 两次 md5 相同。**第二批复测**（tracker/登记册文本改动之后）再次跑全链，
`spec-index.json`、`module-inventory.json`、`docs/specs/INDEX.md`、`migration-backlog.md`
四者 md5 **逐一不变** → 生成链稳定。

### 4.3 `tally-adrs.mjs` 依赖 cwd（第二批复跑校验器时发现）

第二批从 `evidence/tools/` 目录内跑全部 7 个校验器做回归，`tally-adrs` 报
`FAIL: 目录不存在 docs/adr`（exit 1），其余 6 个不受影响 —— 说明只有它用**相对路径**取数。
已改为按 `import.meta.url` 推导仓库根（与 `check-tracker.mjs:25` 同法）。

**改这个缺陷时自己踩到的陷阱（值得留证）**：顺手把同文件的 `BASELINE` 常量也绝对化，
结果 **16 份 ADR 全部误判 FAIL**。原因：`BASELINE` 不是文件系统路径，而是 ADR
`References` 段里必须出现的**字面 token**（R5 校验用 `refs.includes(BASELINE)` 做字符串匹配）。
已回退为相对字面量并在源码注释中标注该语义。
修好后的实测：从仓库根 / `evidence/tools/` / `/tmp` 三处调用，输出逐字节相同且 **exit=0**。

教训（与 §5.16 / GAP-056 同源）：**「路径常量」有两种语义**，改造前必须先看它被如何使用，
不能按名字统一。本批的复跑回归之所以能抓到，是因为 CI 步骤要求「每个校验器都要跑」，
而不只是「跑一次全绿」。

---

## 5. 阴性对照：证明门禁不是摆设

`evidence/G-1/derived/negative-control.py` 在 detached worktree（`/tmp/g1neg`）中逐例注入缺陷，
每例跑完 `git checkout -- .` 还原，主工作树全程未受影响。原始输出：
`raw/negative-control.txt`。**RESULT: PASS —— 18 例全部符合期望**（计数口径：
`grep -c '\[OK\]' raw/negative-control.txt` = 18 = §1 的 15 例 + §2 的 1 例 + §3 的 2 例；
该文件头部说明刻意避开方括号写法，以免污染此统计）。

其中**期望被捕获的 15 例全部 exit≠0**（§1 12 + §2 1 + §3 2），
**已知不覆盖的 3 例全部 exit 0**（见本节末）。下表按注入类别合并（非逐例）：

| 注入                                                              | 结果                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------ |
| 删除 `#### GAP-056` / `#### TD-018` / `#### RSK-IMP-020` 小节标题 | 三个 tally 均 exit=1                                         |
| 索引行 `category` → `Imagination Gap`；`severity` → `Huge`        | exit=1                                                       |
| 索引行偿还阶段 → `M9-13 / M9-04`（越界）                          | exit=1                                                       |
| 正文把 `Severity:` 改为 `SeverityX:`（必填字段缺失）              | exit=1                                                       |
| 索引行 `score` 15 → 99（≠ 概率×影响）                             | exit=1                                                       |
| capability 状态词 → `**Magicked**`                                | exit=1                                                       |
| ADR-IMP-009 的 `- Status:` → `**Ratified**`（词表外）             | `tally-adrs` exit=1                                          |
| ADR-IMP-009 删除 `## 6. Decision`（GAQ-13-01 §4.3 十五段缺一）    | `tally-adrs` exit=1                                          |
| `package.json` 注入幽灵 `exports["./ghost"]` → 不存在的产物       | `check-exports-artifacts` exit=1                             |
| 改 `docs/registers/**` 但不重跑派生链                             | `git diff --exit-code` exit=1                                |
| 把校验器置于「缺 package.json 的伪仓库根」                        | `scan-dependencies` / `scan-spec-index` 均 exit=2 并明确报错 |

**实测确认的门控覆盖缺口（3 处，非推测）**：

1. `tally-gaps` 只校验 **§1 索引表**列，小节正文的 `category:` 改错**不被发现**（exit 0）。
2. `tally-risks` 的「声明等级 ≠ 推导等级」只打印不参与判定 —— 把 `High` 改成 `Critical` 仍 exit 0。
   与 §5.16 记录的既有 5 处偏离（RSK-IMP-005/006/015/022/023）同源：**这些偏离目前是假绿灯**。
3. `tally-risks` 用 `prob.replace(/\d.*/,'')` 取词，括号里的分值不参与解析 ——
   `中 3` 改成 `中 9` 仍 exit 0，而 §0.2 的定义是 score = 概率 × 影响的数值乘积。

本批**不擅自把 2/3 改为阻塞**：那会让既有 5 处偏离立刻变红，等于替 G-2 下结论。
处置建议（含「是否新开 GAP-057」）已写入 `wp-tracker.md` §5.17，判定权交 **G-2**。

---

## 6. 已知限制与遗留

| 项                                                    | 事实                                                                                           | 归属                                                                                                           |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| CI 未在远端运行过                                     | `origin` = HTTPS 无凭证，`ahead 28`（实测于 `5f5468f`）                                        | GAP-022（`deferred` + blocked-on），解除条件仍是「远端首次绿跑」                                               |
| 门禁只覆盖 `src/**/*.ts`                              | `package.json` 实测：`lint` = `eslint src/`、`format:check` = `prettier --check "src/**/*.ts"` | `evidence/**/*.mjs`、`docs/**`、`gen-backlog.py` 均不在 lint/format 门禁内；本批靠 CI 的派生链重跑间接保证一致 |
| `vitest.config.ts` 的 `include` 未改（计划 D-5 禁止） | `npm run test` 仍会跑 `perf.bench.test.ts`                                                     | GAP-028；CI 里由独立 `perf` job 提供可归因的失败可见性                                                         |
| 首败即停                                              | Actions 默认行为，本地 sim 特意不中断以一次看全失败点                                          | 保留差异并在脚本头注明                                                                                         |
| `.git-blame-ignore-revs` 需各自开启                   | 本机实测 `git config blame.ignoreRevsFile` = 未设置                                            | 贡献者提示：`git config blame.ignoreRevsFile .git-blame-ignore-revs`                                           |

---

## 7. 交付物清单

| 文件                                                                                                                                        | 变化                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`                                                                                                                  | 新建，164 行                                                                                                                              |
| `evidence/tools/check-exports-artifacts.mjs`                                                                                                | 新建，136 行                                                                                                                              |
| `evidence/tools/{tally-gaps,tally-debt,tally-risks,tally-capability}.mjs`                                                                   | 补 `process.exit`                                                                                                                         |
| `evidence/tools/{scan-dependencies,scan-spec-index}.mjs`                                                                                    | 补仓库根守卫 + `process.chdir(ROOT)`                                                                                                      |
| `evidence/tools/tally-adrs.mjs`                                                                                                             | 仓库根改由 `import.meta.url` 推导（去 cwd 依赖，§4.3）                                                                                    |
| `evidence/F-2/gen-spec-index.py`                                                                                                            | 去硬编码（§1/§3/§6/§7）、收编 F-5 手工补注、修切片缺陷                                                                                    |
| `evidence/F-2/derived/spec-index.json`、`docs/specs/INDEX.md`                                                                               | 重跑刷新（110 → 111）                                                                                                                     |
| `docs/specs/KNOWN-ISSUES.md`                                                                                                                | KI-03 / KI-09 / KI-10 口径校正                                                                                                            |
| `docs/adr/ADR-IMP-018.md`                                                                                                                   | §11 增 G-1 口径校正注（不改决策正文）                                                                                                     |
| `docs/registers/architecture-gaps.md`                                                                                                       | GAP-022 的 actualElements / evidenceIds 事实更新                                                                                          |
| `evidence/G-1/derived/{run-quality-steps.sh,negative-control.py}`                                                                           | 可复现验证脚本                                                                                                                            |
| `evidence/G-1/raw/{quality-steps-run1-stale-capture.txt,quality-steps-run2-clean.txt,quality-steps-run3-post-g1b.txt,negative-control.txt}` | 一手输出                                                                                                                                  |
| `docs/governance/wp-tracker.md`                                                                                                             | §5.15/§5.16 闭环标记、新增 §5.17（3 处覆盖缺口）、§6 规则 5（生成物禁止手工编辑）、M0-13 / T0-17 改 `partial`、§3.1 增 `evidence/G-1/` 行 |
| `.github/ISSUE_TEMPLATE/wp-task.md`                                                                                                         | DoD 由三条增至四条（第 4 条落实 §6 规则 5）                                                                                               |

`src/` 与 `package.json` 零改动 → **零运行时行为变更**（`git diff --cached --name-only -- src package.json` = 0 行）。

---

## 8. 本批自检纠错（报告成稿后逐条回核原始输出/文件实测）

沿用 `wp-tracker.md` §5.8 的纪律：报告写完必须回到一手输出复核其中的数字，**不得凭记忆成稿**。
本轮复核暴露并已改正 **3 处**报告自身失真（数字全部为终稿值）：

| 原稿                                     | 实测                                                                                            | 复核命令                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------- |
| 「RESULT: PASS（**19/19** 例符合期望）」 | **18** 例（§1 15 + §2 1 + §3 2）；补 tally-adrs 两例前为 16，初稿的 19 无出处                   | `grep -c '\[OK\]' raw/negative-control.txt` |
| 「必须被捕获（**16** 例…）」             | 期望捕获 **15** 例 = `grep -c '期望=必须捕获'`(12) + §2(1) + §3(2)；另 **3** 例为「已知不覆盖」 | `grep -c '期望=已知不覆盖'` = 3             |
| `check-exports-artifacts.mjs` **137** 行 | **136** 行                                                                                      | `wc -l`                                     |

另有 **1 处代码回归**在同一轮复跑中被抓到：把 `tally-adrs.mjs` 去 cwd 依赖时误将
`BASELINE`（内容匹配 token）一并绝对化 → 16 份 ADR 全红，见 §4.3。二者同属一个成因：
**先写后核**。讽刺点值得记录 —— 本批全部工作都在消除「把易变数字抄成常量」这一类缺陷
（GAP-056 / KI-10），而报告初稿自己就犯了 3 次 ⇒ 该缺陷是**流程性**的，不因知晓而免疫。
