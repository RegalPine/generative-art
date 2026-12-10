# B-6 全量格式化隔离 commit + blame 忽略（M0-05）

- 批次：M0 / B-6｜依据：计划 `:152-157`（方案 A）、GAQ-12-02 §9.4 精神、A-4 基线（`03-lint-format-report.md`）
- 起点：`76171e4`（F-5）｜本批 commit 链（5 个，顺序即依赖顺序）：
  `cbb77b5` 配置取舍 → `1eb3fa8` 校验器与取证 → **`113dc56` 纯格式化** → `ff89644` 工具失真修复 + GAP-056 → 本报告 commit
- 运行时影响：**无**。等价性由脚本判定，不依赖人工断言（见 §3、§4）

## 1. 计划 B-6 的要求 → 逐条落实

| 计划要求（`:153-157`）                                       | 实际交付                                                                  | 判定     |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- | -------- |
| 方案 A：单独一个 commit 执行 `npm run format`                | `113dc56`，`git show --name-only` 非 `src/` 文件数 = **0**                | **达成** |
| message 明确 `style: apply prettier (no logic change)`       | 首行前缀逐字为 `style: apply prettier (no logic change)`                  | **达成** |
| 写入 `.git-blame-ignore-revs`                                | 根因文件已建，收录 `113dc56899cd2f8cf4f4ec3543ad95f0772a6ba2`（完整 SHA） | **达成** |
| 该 commit 不含任何其它改动                                   | 62 个文件全部是 `src/**/*.ts`；文档/脚本/证据均在其它 commit              | **达成** |
| **禁止**把格式化与 B-1～B-5 的逻辑改动混在同一 commit        | B-1～B-5 早已各自入库（`7538d37`…`7e11649`），本批未触碰其内容            | **达成** |
| 验证：`npm run format:check` exit 0                          | PRE `exit 1`（**62** 个文件不符）→ POST `exit 0`                          | **达成** |
| 验证：`git log --oneline` 中格式化 commit 与逻辑 commit 分离 | 见 §2 的 commit 链；格式化 commit 是全链唯一 `style:` 前缀                | **达成** |

计划数字校正：A-4 记录「62 个文件不符合 prettier」→ 本批实测**恰好 62 个文件被 `npm run format` 改写**，
零漂移。另 `src` 下 `.ts` 共 **115** 个（`git ls-files` 实测），故 **53 个**本就是 clean 的。

**门禁覆盖范围（实测 `package.json`，直接影响本批与 G-1 的判定口径）**：
`format` = `prettier --write "src/**/*.ts"`、`format:check` = `prettier --check "src/**/*.ts"`、
`lint` = `eslint src/ --ext .ts` —— 三者**只覆盖 `src/**/*.ts`**。故 `docs/**`、`evidence/**/*.mjs`、
`evidence/E-6/gen-backlog.py` 均不在门禁内（GAP-055 之所以必须实跑 `eslint` 才暴露，也正因冲突点在 `src/`）。
这带来一个刻意取舍：**生成文件 `docs/registers/migration-backlog.md` 保持生成器原样、不做 prettier 格式化**
（`check-forbidden.mjs` 已实测其表格行匹配「与排版无关」，见其 `:36` 注释），否则「重跑生成器」与
「prettier 排版」会互相抹除，每次再生都产生纯排版 diff。

## 2. commit 链与每个 commit 的门禁状态

| commit    | 类型              | 内容                                                                     | 五门禁                                 |
| --------- | ----------------- | ------------------------------------------------------------------------ | -------------------------------------- |
| `cbb77b5` | `chore(eslint)`   | 关闭 `no-extra-semi` + GAP-055 + 冲突实验取证                            | 全绿（与基线同：0 error / 14 warning） |
| `1eb3fa8` | `chore(evidence)` | 两个 AST 等价性校验器 + `evidence/B-6/{raw,derived}` + `tools/` 转 clean | 全绿（不含 `src` 改动）                |
| `113dc56` | `style`           | **仅** `npm run format`                                                  | 全绿（`format:check` 由 1 → **0**）    |
| `ff89644` | `fix(evidence)`   | 3 处工具失真修复 + GAP-056 + E-1/E-2 派生 JSON 重算 + 4 份新取证         | 全绿（**不含 `src` 改动**，17 文件）   |
| 本报告    | `docs`            | 报告 + `.git-blame-ignore-revs` + tracker/登记册同步                     | 全绿                                   |

**为什么配置取舍必须排在格式化之前**：格式化本身会让 `lint` 变红（见 §5）。若先提交格式化，
链上会出现一个 lint 恒红的 commit；把 `.eslintrc.json` 的取舍前置后，**每个 commit 都是绿的**，
这是 G-1 建立 CI 门禁的前提（否则历史 commit 无法复跑验证）。

## 3. 等价性证明：为什么必须用 AST，而不是 `git diff -w`

| 口径              | 本批实测结果                                                                                             | 可用性问题                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `git diff --stat` | `1866 insertions / 899 deletions`                                                                        | 只说明规模，不说明性质                                                        |
| `git diff -w`     | 仍报 `61 files changed, 1668 / 701`（62 个改动文件里只有 1 个是纯空白改动，其余换行/尾逗号 `-w` 漏不掉） | `-w` 只忽略空白，prettier 的**换行/尾逗号**照样计入 ⇒ 误报「有改动」          |
| 朴素 token 流比对 | 不可用                                                                                                   | `semi:false` 会**增删分号**、`trailingComma:"all"` 会增删逗号，都是真实 token |
| **AST 结构签名**  | 62 文件 / **96948** 个签名项与父提交**逐位一致** ⇒ PASS                                                  | 分号与尾逗号在 AST 上不产生节点 ⇒ 既严格又可行                                |

`check-ast-equivalence.mjs` 的签名 = 递归 `ts.forEachChild` 产出的「SyntaxKind 名 + token 文本」序列；
`forEachChild` 天然跳过 trivia（空白、注释、JSDoc），所以注释改写/移动不影响签名，
而任何标识符、字面量、运算符、**节点层级**变化都会 FAIL 并打印差异上下文。

三处**必须声明**的归一化（不声明就会 FAIL，声明后仍可证语义不变）：

1. **冗余括号脱壳不计**（实测净 **+19**）：`ParenthesizedExpression` 与 `ParenthesizedType`。
   prettier 按运算符优先级增删**语法上本就冗余**的括号，实测 **7** 个文件受影响，例：
   `usage ?? (GPUBufferUsage.UNIFORM | …)` 去括号、`(await response.json()) as T` 加括号、
   `(typeof SEMANTIC_ATTRS)[number]` 加类型括号。
2. **ASI 保护性空语句不计**（实测净 **+1**）：全仓仅 `src/adapter/web-component/index.ts:152` 一处
   （详见 §5）。空语句按定义是 no-op。
3. **数字字面量按数值比较**（实测 **30** 处）：prettier 去掉小数末尾多余的 0
   （`0.7936177850` → `0.793617785`、`0.20` → `0.2`），数值不变。

除上述三类外任何 kind / 标识符 / 字符串 / 运算符 / 层级差异都会 FAIL —— 本次为零 FAIL。

## 4. 产物侧：8 个 sha256 变化为什么不是行为变化

先说结论表（`evidence/B-6/raw/dist-sha256-{PRE,POST}.txt` + `derived/dist-sha256-delta.md`）：

| 分类            | 数量  | 清单                                                                 |
| --------------- | ----- | -------------------------------------------------------------------- |
| sha256 **不变** | **6** | `index.d.ts/.d.cts`、`auto.d.ts/.d.cts`、`auto-T10vRhP0.d.ts/.d.cts` |
| sha256 **变化** | **8** | `index.{js,cjs}[.map]`、`auto.{js,cjs}[.map]`                        |
| 产物集合差异    | 0     | PRE 14 / POST 14，无新增无缺失                                       |

- **6 个声明产物逐字节一致** ⇒ 公开**类型面**零变化（比「行为不变」更强的一层证据）。
- 4 个 JS 产物用 `check-dist-ast-equivalence.mjs` 比对：**4/4 AST 签名一致**
  （`index.js` 88239 项、`index.cjs` 90094 项、`auto.js` 37115 项、`auto.cjs` 37124 项）。
- 字节变化的成因已定位：tsup/esbuild **非压缩**模式保留源码注释，且注释**数量**前后完全不变
  （实测 `index.js` JSDoc 99 / 行注释 117、`auto.js` JSDoc 12 / 行注释 33，PRE 与 POST 相同）——
  变的是注释**所在行**与相邻 token 排布（`index.js` 282665 → 284401 字节、`auto.js` 111228 → 112382）；
  另 `.map` 内嵌 `sourcesContent`（源码原文），必然逐字节变化。

**与计划 B-7 口径的张力（如实登记，不偷偷改口径）**：B-7（`:164`）要求「build 产物与 A-3～A-6 基线
**逐字节一致**」。该要求在 B-7 当时（格式化之前）成立并已由 `8682c49` 验证；**B-6 之后对 JS/map 物理上不可能成立**，
对 `.d.*` 仍成立。故 M0 的「零行为变更」证据链最终口径为：
`.d.*` 逐字节一致 + JS 产物 AST 签名一致 + 源码 AST 签名一致。该取舍需 G-2 追认（tracker §5.12）。

## 5. 本批新发现：prettier × ESLint `no-extra-semi` 门禁互斥（GAP-055）

一手实验（`evidence/B-6/raw/conflict-experiment.txt`，用仓库 `.prettierrc`，最小复现 + 真实文件双向验证）：

| 源码形态                    | `prettier --check`                                                 | `eslint`                                              |
| --------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| 带行首 `;`（prettier 产物） | **exit 0**                                                         | **152:11 error `no-extra-semi`**                      |
| 去掉行首 `;`                | **exit 1**，且 `--write` 把 `;` **加回**（输出与上一行逐字节相同） | 无该 error（`tsc --strict` 亦 exit 0 ⇒ 分号语义冗余） |

⇒ 同一份源码**不可能**同时满足 `format:check` 与 `lint`。处置取舍：`.eslintrc.json` 关闭 `no-extra-semi`
（`eslint-config-prettier` 的既有做法），**不**采用逐处 `// eslint-disable`（会把冲突扩散进 `src/**` 并随 M1+ 复发）。

**与 A-4 禁令的边界**：`03-lint-format-report.md:88` 禁止「放宽 `.eslintrc.json` 规则让 lint 通过」，
针对的是用放宽阈值掩盖真实缺陷（如 `no-unused-vars` 降级）。本条被关规则与项目自身格式化器**定义互斥**，
其报告对象按 `no-extra-semi` 自身语义即属误报；且 `@typescript-eslint/no-extra-semi`（TS 变体）从未启用，
故关闭核心规则不新增漏检面。登记为 GAP-055（`Verification Gap` / `Low` / `P2` / `remediate` / 目标 **M1** 随 flat config）。

## 6. `.git-blame-ignore-revs` 的功能验证（不是"建了文件就算"）

```
$ git blame -L 148,152 -- src/adapter/web-component/index.ts
113dc568 (… 149)       for (const attr of SEMANTIC_ATTRS) {     ← 全被记到格式化 commit
$ git -c blame.ignoreRevsFile=.git-blame-ignore-revs blame -L 148,152 -- src/adapter/web-component/index.ts
^5b35032 (Qingsong Wang 2026-10-29 15:39:55 +0800 149) …        ← 归属回到原始作者 commit
```

文件内置收录规则：**只允许等价性由脚本证明的纯格式/纯重命名 commit**，含逻辑改动的一律不得写入。
`git config blame.ignoreRevsFile` 属每 clone 一次性本地配置，**M0 不擅自改 git config**；
需 G-1 在 CI/贡献说明中提示（列入 tracker §5.13）。

## 7. 基线对比（A-3～A-6 → 本批 POST）

| 门禁                    | A-x 基线                  | B-6 后                   | 漂移                                                   |
| ----------------------- | ------------------------- | ------------------------ | ------------------------------------------------------ |
| `typecheck`             | exit 0，0 诊断            | exit 0，0 诊断           | 无                                                     |
| `typecheck:test`        | exit 0，0 诊断            | exit 0，0 诊断           | 无                                                     |
| `lint`                  | 0 error / 14 warning      | 0 error / **14** warning | 无（同一批 14 条 warning）                             |
| `test`                  | 9 files / 127 passed      | 9 files / 127 passed     | 无                                                     |
| `format:check`          | **exit 1**（62 文件不符） | **exit 0**               | 本批目标，唯一预期变化                                 |
| `build`                 | exit 0，14 产物           | exit 0，14 产物          | 集合一致；6 字节一致 / 8 变（§4）                      |
| `git log 5b35032..HEAD` | —                         | **25 → 27** 个 commit    | 本批 +5（`git rev-list --count` 实测 26 于 `ff89644`） |

## 8. 本批自检纠错（先写后核暴露，全部回改）

1. **上一轮 dist AST 比对的计数（24188 / 24193 / 57858 / 59017）不成立**：那是未入库的临时脚本，
   计数口径与本批入库脚本不同。已用 `check-dist-ast-equivalence.mjs` 重跑，**以 §4 的数字为准**。
2. **首次取证脚本自身有两处失真**，已重写：`${PIPESTATUS[0]}` 在 zsh 下为 1 索引 → 取到空值；
   「去分号」实验的文件在上一步已被 `--write` 改回带分号，导致 `--check` 误报 exit 0。
   修正方式：每次判定前重新生成输入文件，且 exit 码一律用 `> file 2>&1; echo $?`。
3. **GAP-055 首次写法不合规**：把 `affectedSpecifications:` / `resolutionStrategy:` / `workPackageIds:`
   折行到非 `- ` 开头的续行，`tally-gaps.mjs` 判为字段缺失（它只扫 `- ` 行）。已按现有条目风格改回单行键值。
4. **发现 `tally-gaps.mjs` 等 5 个脚本无论自检通过与否都 `exit 0`**（打印 `✗ 自检未通过` 但返回 0）
   → 它们**当前无法作为 CI 门禁**。已登记在 `architecture-gaps.md` §3 的警示块，修复归 **G-1 前置**。
5. **注释处数凭记忆写错**：报告初稿写「`index.js` 220 处、`auto.js` 45 处注释」与「括号影响 8 个文件」，
   实测为 **99+117 / 12+33** 与 **7** 个文件 → 正文与两个工具的注释块均已回改。
6. `tools/` 下 `tally-adrs.mjs` 与本批新工具初稿非 prettier-clean（2 个）→ 已 `--write` 并复跑确认仍 PASS，
   现 `evidence/tools/*.mjs` **全部** prettier-clean。
7. **`gen-backlog.py` 把 GAP 条数写死为常量**（`assert len(rows) == 54`、`range(1, 55)`、尾部 `✓ 54/54`）
   → 新增 GAP-055 后直接 `AssertionError: 解析到 55 条，期望 54`（`exit 1`，崩溃在写文件之前，故未损坏产物）。
   已改为由输入推导（`assert rows` + `range(1, len(rows) + 1)` + 头部/§6 条数动态化），并复验**重跑幂等**
   （连续两次运行 `migration-backlog.md` 的 md5 相同）。取证：`raw/gen-backlog-hardcode.txt`。
   同时顺带暴露其 §7「复核命令」给的是**累积 diff** 口径（见下条），已一并改为指向 `check-forbidden.mjs` 并加口径警告。
8. **`check-forbidden.mjs` 被本批格式化 commit 污染 → 假阳性 FAIL**：它用 `git diff 5b35032..HEAD -- src`
   取「M0 新增行」，而 `113dc56` 让既有实现行变成 `+` 行，于是命中 2 条**M0 从未写过**的
   `new Float32Array`（`src/renderer/webgl/gradient.ts`；该文件在 M0 区间只有格式化 commit 碰过 —— 见
   `raw/forbidden-false-positive.txt` 的 `git log -- <file>` 与 `+/-` 对照）。
   修复：改**逐 commit** `git show -U0 <sha> -- src`，仅跳过「收录于 `.git-blame-ignore-revs` **且** subject
   以 `style:` 开头」的 commit（双条件，防该文件被当成消音开关；收录非 `style:` commit 本身判 FAIL）。
   **阴性对照**：在 `--detach` worktree 注入 `return new Path2D()` → `RESULT: FAIL / exit 1` 且明细首条即注入行，
   证明门禁未被削弱（`raw/negative-control.txt`）；`.git-blame-ignore-revs` 入库后复跑，命中收敛到 **1 条**
   即注入项（`raw/negative-control-post.txt`）。
9. **上一轮对 `docs/registers/migration-backlog.md` 跑了 `prettier --write`，是误操作**：该文件由生成器产出，
   排版与生成器输出不一致 ⇒ 任何一次再生都会产生纯排版 diff，且会掩盖真实内容漂移。本批回退为生成器形态
   （本批最终差异 = **153/143** 行，其中内容级仅 **46/36**，其余是新增 Low 列导致的表格重排；
   `git diff -w --numstat 76171e4..HEAD` 实测），理由见 §1 的门禁覆盖范围说明。

## 9. 副作用：行数口径失真与既有证据的行号漂移（GAP-056）

格式化后重跑派生脚本，`scan-dependencies.mjs` 的产物出现真实差异（`git diff` 可见）：

| 指标                         | A-6/E-2 基线（格式化前） | 当前 HEAD 重算 | 性质                     |
| ---------------------------- | ------------------------ | -------------- | ------------------------ |
| `productionLineCount`        | 16,408                   | **17,238**     | 物理行数（排版敏感）     |
| 8 个未接入目录合计           | 4,985                    | **5,019**      | 同上                     |
| 未接入占比                   | 30.4%                    | **29.1%**      | 由上两项派生             |
| E-1 条目顺序、E-2 行号锚点   | `src/index.ts:191`       | `:337`         | 行号引用随换行漂移       |
| 两份派生 JSON 的**语义**内容 | —                        | **逐项一致**   | 忽略行号与顺序后脚本判等 |

- **结论不变**：忽略行号与数组顺序后 `E-1/derived/module-inventory.json`、`E-2/derived/dependency-graph.json`
  与格式化前**逐位一致**（已用脚本比较），即模块清单、依赖边、违规清单没有语义变化。
- **但口径必须显式化**：以「物理行数」为单位的基线数字对格式化敏感，抄写成常量即成失真源。实测到 **3 处**
  手写常量（`gen-backlog.py` 的条数断言、`tally-capability.mjs` 的 `16408`、`risks.md`/`technical-debt.md`/
  `capability-matrix.md` 引用的 `4,985 / 30.4%`），已分别改为**从派生 JSON 取数并打印基线对照**或**补注锚点**。
- 登记 **GAP-056**（`Verification Gap` / `Low` / `P2` / `remediate` / 目标 **M1**：登记册定量结论的可重算回填链）。
  取证：`raw/format-sensitive-metrics.txt`。
- 由此给 G-1 的一条硬约束：**CI 里跑派生脚本后必须断言 `git diff --exit-code` 无输出**（否则「证据已过期」
  会以静默工作区脏变更的形式溜过 review）。

## 10. 遗留与归属

| 余项                                                         | 归属                                    |
| ------------------------------------------------------------ | --------------------------------------- |
| 校验器 `exit 0` 缺陷修复（5 个 tally/scan 脚本）             | **G-1 前置**                            |
| `evidence/**/*.mjs` 不在 `lint` / `format` 门禁覆盖内        | **G-1**                                 |
| `blame.ignoreRevsFile` 的贡献者侧提示                        | **G-1**                                 |
| B-7「产物逐字节」与 B-6 的口径张力需追认                     | **G-2**                                 |
| GAP-055 的最终处置（`eslint-config-prettier` / flat config） | **M1**                                  |
| `printWidth` 是否提到 120（计划 B-6 方案 B 的遗留疑问）      | **G-2 判定**，本批按方案 A 执行未改配置 |
