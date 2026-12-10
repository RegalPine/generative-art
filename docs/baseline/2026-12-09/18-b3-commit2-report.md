# B-3 提交2 报告 —— 包元数据落地（LICENSE / version / CHANGELOG）与派生链复核

- **WP**：M0-04（计划 B-3 / T0-08）；连带 M0-10（F-3 的 README 遗留）与 M0-08（决策记录 §9-③）
- **日期**：2026-12-10
- **提交**：`46ad3bb`（PR-19a —— `LICENSE`、`package.json`、`CHANGELOG.md`、`README.md`、采集器与首跑取证）；
  PR-19b = `9a28690`（本报告 + 登记册三册 + Backlog 重派生 + 四处工具修订 + 决策记录 Revision R-1 + tracker §5.22）；
  PR-19c（干净树第三次全量采集 `b3-commit2-9a28690.txt` + tracker 锚点回写 + **修好本批证明脚本的
  `HEAD` 依赖**并留其修复后复跑 `tally-decl-check-anchor-fix.txt`，见 §5.6）。M0 累计提交数的权威口径是
  `git rev-list --count 5b35032..HEAD`，于 `46ad3bb` 实测 = **35**、于 `9a28690` 实测 = **36**。
- **决策来源**：维护者 2026-12-10 的四项裁决 —— `version = 0.1.0`、`LICENSE = MIT`（版权主体
  `RegalPine`）、远端 CI **暂缓推送**、评审推进**先做 §13 裁决清单的 Issue 草稿**。
  计划 :134 明写本步骤「**需用户决策后执行**」，在此之前 M0 不得自选法务与版本口径。
- **结论**：B-3 提交2 的验证条件全部达成（`npm pack --dry-run` 得 `total files: 17` 且含 `LICENSE`），
  **`src/` 零改动**（M0 零行为变更约束 ADR-IMP-024 保持成立）；但复核过程另抓到 **8 处**登记册
  与门禁侧的过期/失真声明（见 §5、`wp-tracker.md` §5.22 与 §5.23），并因此新增 **GAP-057**。

---

## 1. 计划要求逐条对照（B-3 提交2 的三个子项）

| 计划要求（:134-:136）                                                                    | 落地位置                                                                  | 实测证据（`evidence/B-3/raw/`）                                              | 状态 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---- |
| 新增 `LICENSE`（MIT 全文，**版权主体需用户确认，不得擅自填写**）                         | 新建 `LICENSE`，21 行，`Copyright (c) 2026 RegalPine`                     | `b3-commit2-46ad3bb.txt` §1（版权行）、§2（tarball 含 `1.1kB LICENSE`）      | ✅   |
| `version` 与 `CHANGELOG` 统一 —— 若从未发布则建议 `0.1.0`，并把 `[2.0.0]`/`[1.0.0]` 降级 | `package.json:3` `0.0.0` → `0.1.0`；`CHANGELOG.md` 顶部加「版本口径声明」 | 同文件 §1（`grep '"version"'`）、§3（标注节数 = **2**、`[0.1.0]` 存在）      | ✅   |
| 验证：`npm pack --dry-run` 确认 `LICENSE` 进入 tarball                                   | 采集器 §2，附 `filename`/`total files` 原文                               | `npm notice filename: regalpine-generative-art-0.1.0.tgz`、`total files: 17` | ✅   |
| 回退：分别 revert（计划 :137）                                                           | PR-19a 是单一职责提交，`git revert 46ad3bb` 即可整体撤回                  | 未执行（本批不 push，回退成本仍成立）                                        | ✅   |

**对计划的一处超出**：计划未要求改 README，但 `package.json:3` 一变，README 里
`npm install ./regalpine-generative-art-0.1.0.tgz` 的文件名就必须跟着对，且 README 此前写着
`npm install @regalpine/generative-art` —— 与 A-0 已证明的「从未发布」直接冲突。
后者登记为 **GAP-057**（详见 §4），属计划外的真实缺陷而非范围扩张。

---

## 2. 落地件与实测（PR-19a = `46ad3bb`，6 个文件 / +379 −7）

```
CHANGELOG.md                                       |  73 ++++++++-
LICENSE                                            |  21 +++
README.md                                          |  14 +-
evidence/B-3/derived/collect-b3-evidence.sh        |  98 ++++++++++++
evidence/B-3/raw/b3-commit2-a7e3a45.txt            | 178 +++++++++++++++++++++
package.json                                       |   2 +-
```

- **`LICENSE`**：MIT 全文（`MIT License` / `Permission is hereby granted, free of charge…`），
  版权行 `Copyright (c) 2026 RegalPine`。版权主体取自维护者裁决，非仓库内既有声明的推断
  （`package.json:65` 的 `author` 是个人邮箱，不能自动当作法务主体）。
- **`version`**：`0.0.0` → `0.1.0`。取 `0.1.0` 而非 `2.0.0` 的理由链：A-0 证明 registry 返回
  `E404`（从未发布）→ 语义化版本下 `2.0.0` 会宣称存在两次已发布的破坏性变更，与事实不符。
- **`CHANGELOG.md`**：顶部新增「版本口径声明」引用块；`[2.0.0]` / `[1.0.0]` 两个标题追加
  `｜ 历史声明（未发布，能力未验证）`（实测标注节数 = **2**）；`[0.0.0]` 标注为占位版本；
  新增 `## [0.1.0] — 2026-12-10（M0 基线冻结点，尚未发布）`。**历史节原文未删除**
  （GAQ-13-02 §10.3 历史基线不可覆盖），但声明其不具备发布序列含义。
- **`README.md`**：安装段改为两条**当前真的可执行**的路径（`npm install github:…` /
  `npm pack && npm install ./…-0.1.0.tgz`），并加「尚未发布到 npm」警告；
  已知限制表的 GAP-018 行由「需主体决策」改为「已闭合 → 实际发布属 M8-08」；
  `## License` 段由裸文本 `MIT` 改为指向 `./LICENSE`（此前该相对链接是**坏链**，文件不存在）。

---

## 3. 五项基线 + 导出面复跑（零行为变更断言）

采集器 `derived/collect-b3-evidence.sh` 在 `46ad3bb` 上的结果（同文件 §5/§6）：

| 步骤                     | exit | 关键输出                                                             |
| ------------------------ | ---- | -------------------------------------------------------------------- |
| `npm run typecheck`      | 0    | `tsc --noEmit` 无输出                                                |
| `npm run lint`           | 0    | `✖ 14 problems (0 errors, 14 warnings)` —— 全为 `no-console`（既有） |
| `npm run format:check`   | 0    | `All matched files use Prettier code style!`（口径仅 `src/**/*.ts`） |
| `npm run test`           | 0    | `Test Files 9 passed (9)`、`Tests 127 passed (127)`                  |
| `npm run build`          | 0    | 14 个产物；`dist/index.d.ts` 101.18 KB                               |
| `npm run typecheck:test` | 0    | `tsc --noEmit -p tsconfig.test.json`                                 |
| exports × 产物           | 0    | 8 条解析路径 / 2 个 subpath / 14 产物，`无幽灵、无漏声明`            |

`src/` 与 `dist/` 的 AST 等价性不在本批重跑（本批未触碰 `src/`，`check-dist-ast-equivalence.mjs`
的结论仍锚在 B-6 / PR-16b = `113dc56`）；这一点在 §7 作为限制列出，不声称「已复验」。

---

## 4. 登记册闭合链

### 4.1 GAP-018 / GAP-038 → `resolved`

两条的解除条件都是「`npm pack --dry-run` 确认 `LICENSE` 进入 tarball」+「A-0 的 registry 差异被消解」，
本批逐条对照实测：

- GAP-018（版本不一致、缺 LICENSE、repository 为空）：提交1（`f86a4cb`）已修 `repository`/`author`，
  提交2 落 `LICENSE` + `version` + `CHANGELOG` → `status: resolved`（M0 / B-3 提交2），
  `evidenceIds` 追加 `evidence/B-3/raw/`，等级 **E2 → E3**（已有构建/产物核实）。
- GAP-038（对外历史记录不实）：三处口径现统一为「从未发布，首个版本 `0.1.0`」 → `resolved`。
  **保留事项已写进条目**：若 M8-08 真要发布，历史节里的能力必须先有 E4 证据，否则该节应移入
  `docs/registers/` 而非留在 `CHANGELOG.md`。

按 §0 的口径，**只记 `resolved`、不记 `verified`** —— GAQ-13-02 §8.3 的 ⑤（规范文本同步）留 M8-06、
⑥（验收人批准）留 G-2 人工评审，执行方无权自批。

### 4.2 GAP-057（新增，Documentation Drift / Medium / P1 / `resolved`）

README 的「快速开始」原写 `npm install @regalpine/generative-art`，而 A-0 已证明包从未发布
→ 新用户第一条命令即 `E404`。定性：**F-3 当时只校对了规模数字，从未核对安装可达性**
（规模表全部换成实测值并标注取证文件，这件事本身是对的）。
是否回溯把 F-3 的完成度改记为「部分完成」→ 交维护者（决策记录 R-1.5 第 22 项），本批不改历史报告正文。

**编号说明**：`wp-tracker.md` §5.17 结尾曾写「建议新开 **GAP-057**」指代门禁交叉校验缺口，
该建议与 G-2 的处置（§13 第 12/20 项、编号留空由维护者定）冲突。本批 057 已被 README 缺陷实占
→ 门禁缺口的编号诉求改挂 **GAP-058**，登记为 R-1.5 第 24 项。`tally-gaps.mjs` 强制 ID 连续，
跳号会直接 `exit=1`，因此不存在「先占号后补内容」的空间。

### 4.3 统计联动（56 → 57）

| 口径              | `46ad3bb`（改判前）                                   | 本批（改判后）                                             |
| ----------------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| §1/§2/evidenceIds | 56 = 56 = 56                                          | **57 = 57 = 57**                                           |
| 严重性            | C5｜H26｜M23｜L2                                      | C5｜H26｜**M24**｜L2                                       |
| 优先级            | P0 22｜P1 27｜P2 7                                    | P0 22｜**P1 28**｜P2 7                                     |
| 状态              | identified 37｜resolved 8｜in-progress 4｜analyzing 1 | identified 36｜**resolved 11**｜in-progress 3｜analyzing 1 |
| §1 底部手写摘要   | **54 条**（自称三者一致）                             | 57 条（与实测逐项吻合）                                    |
| 能力矩阵合计      | 78                                                    | 78（`Missing 18→17`、`Repaired-in-M0 3→4`）                |
| Backlog 主归属 M0 | 14 条                                                 | **15 条**                                                  |

⚠ 最后一列的 §1 摘要行是**本批新发现**：B-6 第五次刷新写「合计 54 随之改为 56」，实际只改了 §3 的
快照代码块，§1 三行从未同步，而 `tally-gaps.mjs` 当时**根本不比对**这些数字（见 §5.1）。

---

## 5. 派生链与门禁侧的修订（五处工具修订 + 一处探测 + 一处编号）

### 5.1 `tally-gaps.mjs` 补校验项 7 —— §1 手写分布反向核对

注释头自始声明「校验 … §1/§3 的手写统计数字」，代码却只有 `console.log(JSON.stringify(...))`，
没有任何比对 → §1 从 54 漂到 57 的整个过程门禁恒绿。新增判定后**双向取证**
（`derived/prove-tally-decl-check.sh` → `raw/tally-decl-check.txt`）：

- A 侧（当前工作区）：`§1 手写分布不符项=0`、`exit=0`；
- B 侧（`git worktree` 挂 HEAD 的旧登记册 + 同一份新脚本）：`不符项=6`、`exit=1` ——
  `Low 0↔2`、`P2 5↔7`、`identified 35↔37`、`resolved 7↔8`、`analyzing 2↔1`、`合计 54↔56`。

同时把注释头改到与实现相符：新增一行 **⚠ 不校验 §3 的「实测输出」快照块**，
因为校验项 7 只覆盖 §1 摘要行，那一块仍靠人工刷新（GAP-056 同批的派生链重建才能闭合）。

用 worktree 而非临时副本，是沿用 §5.21 的教训：脚本按 `__file__` 上溯 5 级推导仓库根，
副本换目录会让 `docs/registers/**` 全部落空，得到**假绿**。

### 5.2 `check-record-consistency.py` 收紧 V1/V3 作用域

追加 Revision R-1 是 §14.3 规定的**唯一合法修订方式**，但首版校验器 V1 全文扫 `| M0-AC-`、
V3 取 §13 到文件末尾 —— 合规追加会直接把门禁打红。复现取证 `raw/checker-scope-defect.txt`：
追加 1 条 AC 行 + 1 条编号行后，旧口径得 `V1 12→13`、`V3 21→22`（均误报），
新口径（限 `## 3.`～`## 4.` / `## 13.`～`## 14.`）保持沉默。

`negative-control.py` 随之扩为 **11 例注入 + 1 例合规追加 + 1 例基线**：既证明收紧作用域
**没有削弱**捕获能力（新增「§3 表内多出 AC 行」「§13 表尾多出编号行」两例均被抓），
也证明**不再误报**。全跑 `RESULT: PASS`（`raw/negative-control-13cases.txt`）。

### 5.3 `audit-plan-coverage.py` 的例外腐坏门禁

`LICENSE` 曾是 V3 的三个例外之一（B-3 提交2 遗留）。落地件已存在却继续挂豁免 =
把「暂时未产出」伪装成「永久不产出」。故移除该例外并新增 **stale 检查**（例外对应路径存在即
`exit=1`），V3 由 `63 通过｜3 例外` 变 `64 通过｜2 例外`（`raw/plan-coverage-after-pr19a.txt`）。
`negative-control-audit.py` 加第 8 例 —— 用 `importlib` 原地加载审计脚本并 monkeypatch 模块级
`EXCEPTIONS`（**不能用临时副本**，理由同 §5.1），把 `LICENSE` 注回例外表必须被抓。
实跑 `7 例注入 + 1 例脚本自身注入 + 1 例基线`，未达期望 0 处（`raw/negative-control-audit-9cases.txt`）。

### 5.4 `gen-backlog.py` 的两处 GAP-056 同类缺陷

1. **§6 的来源归属是写死的句子**（只提到 GAP-054/055/056）→ 改为 `GAP_ORIGIN` 区间表 +
   双向覆盖断言：区间不连续、或新增 GAP 未补来源，生成器直接 `AssertionError` 而非静默产错。
   实测 `origin_sentence(56)` 与 `origin_sentence(58)` 均抛错、`(57)` 通过。
2. **依赖列不校验存在性** → GAP-057 正文提到的 `GAP-058`（尚未建档）曾被当成依赖写进 Backlog，
   形成悬空引用。改为只收录登记册真实 id，悬空提及降级为控制台告警：
   `⚠ 悬空提及（已排除出依赖列）：GAP-057 → GAP-058`。

### 5.5 顺带把 §5.17 缺口 #1 从推测变成实测

G-1 只证明了「注入词表外值 → exit 0」（门禁没这条判定），没回答「既有 57 条到底有没有不一致」——
而这个答案决定裁决后要改 0 处还是 N 处。`derived/probe-body-vs-index.mjs` 逐条比对小节正文的
`category/severity/priority/status` 与 §1 索引列，输出 **`逐条比对=57 不一致=0`**
（`raw/body-vs-index-probe.txt`）⇒ 若获批补成门禁，**不会让任何既有条目变红**，
与 §5.17 当时「否则会立刻变红」的顾虑相反。本批仍**不接 CI**（探测脚本 exit 恒 0），
判定权留在 §13 第 12 / 20 项之后。

### 5.6 被抓的第八处：本批自己写的双向证明因锚 `HEAD` 而自我作废（PR-19c）

提交 PR-19c 前复跑全量门禁，`derived/prove-tally-decl-check.sh` 报
`期望 A=0 且 B≠0 → 实际 A=0 B=0` / `RESULT FAIL`。根因不在 `tally-gaps.mjs` 的新判定，
而在**证明脚本自己**：B 侧写的是 `git worktree add --detach "$WT" HEAD`。

| 时点          | `HEAD`    | `HEAD` 树的 §1             | B 侧 exit | 证明状态           |
| ------------- | --------- | -------------------------- | --------- | ------------------ |
| 脚本写成时    | `46ad3bb` | 停在 54 条时代（6 处不符） | 1         | ✅ 有效            |
| PR-19b 落库后 | `9a28690` | 已刷新、与 §2 吻合         | 0         | ✗ **被交付物作废** |

即 §5.1 的「PASS 侧 / FAIL 侧」双向界定里，**FAIL 侧的输入用了可变引用**。这与本报告 §9
第 2 条批评的「写死 `origin/main..HEAD` = 35」是同一族但方向相反：那次是把瞬时值当常量写进文本，
这次是让一条本该永久成立的证据依赖了 `HEAD`。结论：**证据脚本的每个输入都必须锚不可变标识**。

修复 = B 侧改为 `ANCHOR=${1:-46ad3bb}`（锚点提交标题随输出打印）、FAIL 文案区分两种失败模式、
顺带修掉反义标签（原 `worktree 已清理：否` 在目录已删除时输出「否」，读起来像残留）。
修复后复跑 `A: 不符项=0 / exit=0`、`B: 不符项=6 / exit=1`、`RESULT PASS`
（`raw/tally-decl-check-anchor-fix.txt`；首份 `tally-decl-check.txt` 保留不覆盖）。
同类排查：`grep -rn 'worktree add' docs/baseline/2026-12-09/evidence/` 仅 3 处命中，
另 2 处在 `evidence/B-6/raw/*.txt` 的取证文本内（其中一处当年已改固定锚 `ff89644`），
**无第二处脚本级 `HEAD` 依赖**。教训完整版见 `wp-tracker.md` §5.23，是否加静态门禁 → R-1.5 第 27 项。

---

## 6. 决策记录 Revision R-1（追加而非覆盖）

§9 的第 ③ 条解除条件（B-3 提交2 的仓库外输入）已满足 ⇒ 按 §14.3 必须走 Revision，
**不得改 §1～§14 正文**。R-1 共 7 节（`R-1.0 触发原因` + 下面六节）：

- **R-1.1 四要素**：`commitSha` 原 `e418818` 保留，新值锚 `46ad3bb`（PR-19a）；新增 9 个
  `verificationRunId`（`VR-B3-pack`、`VR-B3-baselines`、`VR-B3-post-pr19a`、`VR-R1-scope-defect`、
  `VR-R1-negcontrol`、`VR-R1-audit`、`VR-R1-audit-neg`、`VR-R1-tally`、`VR-R1-bodyvsidx`），
  R-1.1 补注再加 `VR-B3-post-pr19b`、`VR-B3-anchor-fix`；
  `evidenceIds` 追加 `evidence/B-3/`（`derived/` 4 件、`raw/` **10 份**：表内枚举的 8 份是
  PR-19b 时点，PR-19c 追加干净树采集 + 锚点修复复跑各 1 份。理由与该节口径一致：不改判，故不回填表格）。
- **R-1.2 AC 影响**：AC-008 的条件 **C3 已闭合**，但状态仍是 `Passed with Conditions`
  （剩 C4 = Gate 未批准，非执行方可解）；AC-006 条数 56→57 **不改判**；AC-012 补记 README 误用。
  汇总数字不变：`Passed 6｜Passed with Conditions 4｜Blocked 2`，表中仍 12 行。
- **R-1.3 §9**：①②④ 未满足、**③ 已满足** ⇒ `decision` 仍为 `blocked`。本 Revision 不构成评审。
- **R-1.4 工具修订**：六点 —— 上面 §5.1～§5.4（追加 Revision 的**前置条件**：不先修，任何合规追加都会
  打红门禁）、第 5 点 = 校验项 7、第 6 点 = §5.6 的证明脚本锚点修复（不改判，仅恢复可复现性）。
- **R-1.5 新增待裁决 22～27**：F-3 漏项是否回溯改判（22）、Backlog 头部写死基线 commit（23）、
  GAP-058 编号占位（24）、M0-07/M0-08 的 WP 状态口径不对称（25）、
  「工具声明 ≠ 工具实现」是否合并为一个 GAP 立项（26）、
  是否为证据脚本增设「禁止锚可变引用」静态门禁（27）。**§13 本体保持 21 项**，批准后由维护者补行。
- **R-1.6 复算命令**：含「采集器自身的 `exit` 只表示采集跑完，判定以文件内各步骤 `exit=` 行为准」的口径提示。

---

## 7. 已知限制与遗留

| 限制                                                                | 事实                                                                                                                                                                             | 归属                  |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 远端 CI 从未运行                                                    | 维护者裁决「暂缓推送」；未推送提交数**必须锚 commit** 才有意义 —— `origin/main` = `5b35032`（即基线锚点，故与 `5b35032..HEAD` 同源），于 `46ad3bb` 实测 35、于 `9a28690` 实测 36 | GAP-022（`deferred`） |
| `npm publish` 动作未做                                              | 本批只证明 tarball 内含 `LICENSE`；发布属发布流水线                                                                                                                              | M8-08                 |
| GAQ-10-09 / 10-10 规范文本未同步                                    | 只改了仓库内文档（README / CHANGELOG）                                                                                                                                           | M8-06                 |
| AST 等价性未在本批复跑                                              | 本批不触碰 `src/`，既有结论锚 `113dc56`                                                                                                                                          | 无需复跑，M1 起进 CI  |
| `docs/registers/**`、`README.md`、`CHANGELOG.md` 不为 prettier 合规 | 实测 HEAD 即不合规；`format:check` 口径只覆盖 `src/**/*.ts`                                                                                                                      | §13 第 21 项裁决      |
| `migration-backlog.md` 头部「基线 commit `c913c36`」是写死字面量    | 生成器 :173 未派生 `git rev-parse HEAD`                                                                                                                                          | R-1.5 第 23 项        |
| §3 的「实测输出」快照块仍靠人工刷新                                 | 校验项 7 只覆盖 §1 摘要行                                                                                                                                                        | GAP-056 同批          |
| 本报告的 `46ad3bb` 采集早于校验项 7                                 | `b3-commit2-46ad3bb.txt` §7 无 `§1 手写分布不符项` 行                                                                                                                            | PR-19c 已闭合（见下） |

---

## 8. 交付物清单

- 落地件：`LICENSE`、`package.json`、`CHANGELOG.md`、`README.md`
- 登记册：`docs/registers/architecture-gaps.md`（GAP-018/038 改判 + GAP-057 建档 + §1/§3 刷新）
- 派生件：`docs/registers/migration-backlog.md`（生成器重跑，57 条）、`docs/registers/capability-matrix.md`、
  `docs/registers/risks.md`
- 治理：`docs/gates/G0-decision-record.md` 的 `# Revision R-1`、`docs/governance/wp-tracker.md`
  （§1 M0-04/M0-10 → `done`、§1.1 四行、§2.1 T0-08 → `done`、§3.1 `evidence/B-3/`、§5.2 计数、§5.4 状态更新、§5.22 新章节）
- 工具：`evidence/tools/tally-gaps.mjs`（+校验项 7）、`evidence/G-2/derived/{check-record-consistency,negative-control,negative-control-audit,audit-plan-coverage}.py`、
  `evidence/E-6/gen-backlog.py`
- 取证：`evidence/B-3/derived/{collect-b3-evidence.sh,prove-checker-scope-defect.py,prove-tally-decl-check.sh,probe-body-vs-index.mjs}`、
  `evidence/B-3/raw/`（**10 份**，比 §6 R-1.1 表枚举多出的两份 = PR-19c 的干净树采集
  `b3-commit2-9a28690.txt` 与锚点修复复跑 `tally-decl-check-anchor-fix.txt`；
  复算 `ls docs/baseline/2026-12-09/evidence/B-3/raw | wc -l`）
- 其他：`.gitignore` 追加 `__pycache__/`（跑 `.py` 工具产生的字节码目录属工具副产物而非证据）

---

## 9. 本批自检纠错（报告成稿后逐条回核，全部留证）

1. **凭记忆写历史分布被抓**：tracker §1「历史分布」先写成「G-1 之后 `done 9｜partial 5`」，
   随后用 `git show <锚点>:docs/governance/wp-tracker.md | awk …` 在
   `c30e845`/`e418818`/`c5afde7`/`a7e3a45` 四锚点实测均为 `done 10｜partial 4` → 改写为可复算表述。
   教训与本批 §5.1 同源：**历史数字必须写成「在某 commit 上用某命令实测 = N」**。
2. **README 补充说明里写死「35 个提交未推送」**：那是一条会随每次提交自老化的声明，
   与刚登记的 GAP-056 同类 → 改为不带数字的表述（「M0 批次的修复尚未推送」）。
3. **探测脚本的仓库根层级数错**：照搬 `evidence/tools/` 的 5 级上溯，而 `evidence/B-3/derived/`
   需 6 级 → 首次运行 `ENOENT`，已在源码注明两种深度不可混用。
4. **一次性探测脚本的归一化漏项**：首版 `/tmp` 探针报「不一致=1」（GAP-050 的 `category` 带括注），
   实为探针自身未对正文侧截断 `（…` → 落库版本补上归一化后为 **不一致=0**。
   结论从「有 1 处需人工定口径」校正为「无既有不一致」，未进入任何登记册正文。
5. **`capability-matrix.md` 曾被本批工具改脏**：该文件在 HEAD 是 prettier 合规的，
   编辑后 `--check` 报错 → 用 `prettier --write` 恢复，实测 diff 40 行全为表格空白重排、语义无变。
   未按 HEAD 本就不合规的文件（`README.md`、`CHANGELOG.md`、两个登记册）做全量格式化 ——
   那属 §13 第 21 项裁决范围，本批不擅自扩大。
6. **本报告 §7 自己犯了第 2 条的错**：PR-19b 落库时该行写死 `origin/main..HEAD` = **35**，
   PR-19c 复算已是 36 → 未推送提交数随每次提交 +1，任何不锚 commit 的写法都是自老化声明。
   已改为「锚点 + 命令」形式，并顺带实测 `origin/main` = `5b35032` = 基线锚点，
   即两个口径本就同源（此前从未在任何文档里验证过这一点）。
7. **本批交付的证明脚本自身作废**（§5.6）：PR-19b 提进去的 `prove-tally-decl-check.sh` 把「修订前」
   定义为 `HEAD`，于是它只能生效一次。这是 §5.21/§5.16 反复批评的「证据没有可复算路径」的**新变体**
   —— 脚本能跑、输出看起来正常，但输入是可变的。已连同两份 raw（首跑 + 修复复跑）一并留存。
