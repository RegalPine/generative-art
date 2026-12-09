# ADR-IMP-022: `src/auto.ts` 改为 re-export `autoInit`（修复既有契约，非新增能力）

## Metadata

- Status: **Accepted + 已实施**（M0 的 B-2 已落地；与 ADR-IMP-009～013 的"仅批准未实施"不同）
- Date: 2026-12-10
- Decision Owner: Extension / Adapter 负责人
- Reviewers: 架构负责人、包发布负责人
- Decision Type: API Contract（子路径入口语义）
- Importance: **D1**（公共入口的行为定义）
- Reversibility: **Moderate**（re-export 可退回 `export {}`，但会重新制造文档/实现不一致）
- Affected Domains: `@regalpine/generative-art/auto` 子路径、`src/adapter/auto/`
- Related Specifications: GAQ-13-09 §4.2.14、GAQ-00-01 §3.5（Explicit Capability）、GAQ-10-10
- Related Decisions: ADR-IMP-023（同为 `package.json` 契约修复）、ADR-IMP-024（改动边界允许本文件）

## 1. Context

`package.json:21-30` 对外声明了 `./auto` 子路径，映射到 `./dist/auto.js` / `./dist/auto.cjs`
（含对应 `.d.ts` / `.d.cts`）。而基线状态下 `src/auto.ts` 的实现与文档承诺矛盾：

- `src/adapter/auto/index.ts:10` **已公开承诺**：
  `import { autoInit } from '@regalpine/generative-art/auto'`
- 但 `src/auto.ts` 此前并不 re-export `autoInit`，且两处注释对选择器的说法不一致
  （`ga-auto` class vs `canvas[data-generative-art]`）
- `package.json:38-39` 已把 `./dist/auto.js`、`./dist/auto.cjs` 列入 `sideEffects`

M0 计划 B-2 已执行改动，当前 `src/auto.ts` 实测为：

```ts
export { autoInit } from './adapter/auto'
export type { AutoInitResult } from './adapter/auto'
```

配套取证与验证见 `docs/baseline/2026-12-09/08-b2-c2-auto-entry-report.md`（B-2 + C-2 同批）。

## 2. Problem Statement

不决议则存在一个**已发布即不可信**的入口：消费者按 `adapter/auto/index.ts:10` 的文档写法
`import { autoInit } from '.../auto'` 会得到 `undefined` 或模块解析失败，
而 `sideEffects` 又明确告诉打包器"这个入口有副作用、不要 tree-shake"—— 三者互相矛盾。

这直接违反 GAQ-00-01 §3.5 的 Explicit Capability 原则（声明的能力必须有对应实现）。

## 3. Constraints

- **C1**：`sideEffects` 已含 `./dist/auto.js` / `./dist/auto.cjs` —— 若改成有副作用的实现，
  无需改 `package.json`；反之若删除入口则触及 GAQ-13-09 §4.2.14。
- **C2**：**不得引入顶层副作用**（M0 的核心取舍是零运行时行为变更；且测试跑在
  `vitest.config.ts:6` 的 `environment: 'node'`，**没有 DOM**，任何顶层 `document` 访问会使 `npm test` 崩溃）。
- **C3**：ADR-IMP-024 的允许清单包含 `src/auto.ts`（改为 re-export）—— 本 ADR 是其唯一允许的
  非注释类源码改动之一。
- **C4**：C-1 导出面快照（376 符号）必须保持；`./auto` 是独立子入口，其符号不计入顶层快照变化。

## 4. Decision Drivers

- **DD1**：如何让文档承诺与实现一致，且**不新增**任何能力？
- **DD2**：如何在无 DOM 的 node 测试环境下可验证？
- **DD3**：改动面与回滚成本如何最小？

## 5. Considered Options

- **A. 删除 `./auto` 子路径（连同 `package.json` 的 exports / sideEffects 条目）** → **否决**：
  命中 GAQ-13-09 §4.2.14「移除已承诺支持的 Package Export」，属**破坏性变更**；
  且 `adapter/auto/index.ts` 的文档承诺已经存在，删除等于把缺陷升级为不兼容。
- **B. 保持 `export {}` 空实现，只修正注释** → **否决**：文档承诺（可从 `/auto` 导入 `autoInit`）
  与实现仍不一致，违反 GAQ-00-01 §3.5；注释修正只是掩盖问题。
- **C. M0 不动，推迟到 M6-16（Adapter 阶段）处理** → **否决**：re-export 是**零风险纯静态改动**
  （无顶层副作用、可被 node 测试直接验证），推迟没有收益，却让 M1～M5 期间继续发布一个坏入口。
- **D. 改为 re-export `autoInit`，并统一两处矛盾注释（选中，已实施）**

## 6. Decision

1. **`src/auto.ts` = 对 `./adapter/auto` 的 re-export**，导出 `autoInit`（值）与
   `AutoInitResult`（类型），不含任何其他代码。
2. **它是纯静态 re-export，无顶层副作用**：`document` 仅作为 `autoInit()` 的**默认参数**，
   在调用时才求值 ⇒ 在无 DOM 的 node 环境下 import 本模块是安全的。此性质由 **C-2 契约测试**验证。
3. **`package.json` 不改**：`exports["./auto"]` 与 `sideEffects` 的 2 个条目维持原样
   （C1：现有 `sideEffects` 声明与本实现相容）。
4. **统一注释语义**：自动初始化以 `canvas[data-generative-art]` 为选择器口径，
   废弃 `ga-auto` class 的说法（消除 `src/auto.ts` 与 `src/adapter/auto/index.ts` 的表述冲突）。
5. **定性：这是「修复既有契约」，不是「新增能力」** —— 文档与 `package.json` 早已承诺该入口，
   本改动使实现追上承诺。该定性必须写入 Change Record（影响 GAQ-10-09 的版本/变更语义判定）。

## 7. Rationale

- **最小正确解**：在两处已存在的承诺（`exports["./auto"]` + 文档 import 写法）之间，
  re-export 是唯一同时满足两者的动作；D 的改动是 2 行源码 + 注释。
- **可验证性**：因为无顶层副作用，`environment: 'node'` 下即可断言入口导出，
  不必引入 jsdom/happy-dom（M0 不新增 devDependency，符合改动边界）。
- **与 ADR-IMP-023 同构**：两者都是「让产物与声明一致」的契约修复，
  且都刻意避免用"补一个空实现/空产物"来掩盖能力缺失（GAQ-00-01 §3.5）。

## 8. Consequences

- 正面：`import { autoInit } from '@regalpine/generative-art/auto'` 变为真实可用；
  `sideEffects` 声明与实际行为一致，打包器不再被误导。
- 负面 / 代价：入口现在**真的**带出 `adapter/auto` 的实现代码（此前是空模块），
  `dist/auto.js` 体积增加；这是修复的必然结果，非缺陷。
- 测试面：新增 C-2 契约测试（`src/auto` 入口），使 `npm test` 基线由 116 → **127 tests** 演进链条的一部分。

## 9. Compatibility Impact

- **对消费者**：这是**修复性变更**（修复明确违反既有文档承诺的缺陷），不属于新增公共 API
  —— 顶层与 `./auto` 的符号集合中，`./auto` 由"不可用"变为"提供 `autoInit` / `AutoInitResult`"。
- **对基线**：typecheck 0 / typecheck:test 0 / lint 0 error-14 warning /
  test 9 files-127 passed / 产物 14 个（`dist/auto.js`、`auto.cjs`、`auto.d.ts`、`auto.d.cts` 均在）。
- **注意**：本改动**改变了产物内容**（`dist/auto.js` 不再是空壳），因此基线对比中该文件的
  SHA-256 必然变化，须在 `06`/`08` 号报告中显式归因，不得视为回归。

## 10. Migration Requirements

- **MR1**：Change Record / `CHANGELOG.md` 须把本项归类为 **Fixed**（修复既有承诺），
  而非 Added（新增能力）—— 与 ADR-IMP-023 同批叙述。
- **MR2**：`docs/baseline/2026-12-09/08-b2-c2-auto-entry-report.md` 作为本 ADR 的实施证据，
  G-2 判定直接引用。
- **MR3**：M6（Framework Adapter / GAQ-06）重建 auto 初始化时，若引入**顶层副作用变体**
  （如 `import '.../auto'` 即自动执行），必须先修订本 ADR —— 当前决议明确**不含**该语义。
- **MR4**：`docs/API_REFERENCE.md`（F-4 恢复件）中的 `./auto` 说明须与 §6 第 4 条口径一致。
  —— **M0 / F-4 已满足**：恢复件 `:393` 写 `[data-generative-art]`，与 `src/adapter/auto/index.ts:45`
  的 `querySelectorAll('canvas[data-generative-art]')` 一致；全文件 `ga-auto` 命中 **0**。

## 11. Implementation Plan

| 步骤 | 动作                                       | 阶段                  |
| ---- | ------------------------------------------ | --------------------- |
| 1    | `src/auto.ts` 改为 re-export + 统一注释    | **M0 已完成（B-2）**  |
| 2    | C-2 入口契约测试（node 环境无 DOM 可运行） | **M0 已完成（C-2）**  |
| 3    | 本 ADR 定稿（F-6）                         | M0 已完成             |
| 4    | CHANGELOG 归类 Fixed                       | M0（B-3 提交2 / F-3） |
| 5    | 若引入顶层副作用语义则修订本 ADR           | M6                    |

## 12. Verification Criteria

- **V1**：`src/auto.ts` 的导出语句只有 §1 所示 2 行（无 `document`、无顶层调用）
  —— `grep -n "document" src/auto.ts` 应只出现在注释中。
- **V2**：C-2 测试在 `environment: 'node'` 下通过（即无 DOM 也能 import `./auto`）。
- **V3**：`npm run build` 后 `dist/auto.js` / `auto.cjs` / `auto.d.ts` / `auto.d.cts` 均存在
  （产物总数维持 14）。
- **V4**：`package.json` 的 `exports["./auto"]` 与 `sideEffects` 未被本 ADR 改动。
- **V5**：全仓不再出现 `ga-auto` 作为选择器的现行文档表述（历史文档中的出现须标注为已废弃）。

## 13. Risks

- **RSK-IMP-022**（新增，兼容性类）：入口由空壳变为真实实现，可能改变下游打包器的
  tree-shaking 决策（`sideEffects` 声明会阻止摇树）。缓解：§9 的产物归因 + V3；
  且本仓库尚未发布（A-0 已核实 npm 发布状态），实际暴露面为零。
- 新增：若有人在 `src/auto.ts` 中加入顶层自动执行逻辑，将使 node 测试全线崩溃 ——
  这恰是 C2 的护栏作用（测试即门禁），故风险可控。

## 14. Review Conditions

- 触发重审：① M6 引入顶层副作用式自动初始化；② GAQ-13-09 对 Package Export 移除/变更规则修订；
  ③ 选择器口径（`data-generative-art`）需要变更。
- 状态历史：`Proposed`（M0 计划 B-2 提出）→ `Accepted`（2026-12-10，F-6 定稿）→
  **已实施**（B-2 提交落地 + C-2 测试守护）。按 GAQ-13-01 §5.3，本 ADR 是 M0 中少数
  **Accepted 且实施完成**的决议（另一件为 ADR-IMP-023）。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `src/auto.ts`（当前内容）—— §1 引文，本 ADR 的实施结果
- `src/adapter/auto/index.ts:10` —— 已公开承诺的 import 写法（§2 的核心证据）
- `package.json:21-30` —— `exports["./auto"]` 四条映射（import/require × types/default）
- `package.json:38-39` —— `sideEffects` 含 `./dist/auto.js`、`./dist/auto.cjs`（C1 依据）
- `docs/baseline/2026-12-09/08-b2-c2-auto-entry-report.md:24` —— §2 改动（`:26` = `src/auto.ts` 7 → 15 行、
  `:39` = `src/adapter/auto/index.ts` 纯注释、`:44` = `sideEffects` **有意不改**）；
  `:50` §3 验证；**`:66` §4「计划的 C-2 断言 ② 被实测证伪」**（根因 `:82`、处置 `:97`）；
  `:119` GAP-043、`:143` GAP-042 —— **实施证据**（B-2 改动 + C-2 契约测试）
- `docs/baseline/2026-12-09/05-build-report.md:41` —— 基线侧 `dist/auto.js` = 66 B **空模块**
  （`:42-46` 其余 auto 四件套同样为空）；`:26` 记录 tsup「Generated an empty chunk: "auto" ×2」；
  `:29` 印证 `src/auto.ts` 当时为 `export {}` —— 即本 ADR 修前的原始状态
- `docs/baseline/2026-12-09/public-api-inventory.md:10` —— §1 入口面（C4 的 376 符号快照口径）；
  `:78` §5 与 A-6 产物清单的一致性
- `docs/writing-block - 2026-12-09T204123.587.md` —— **GAQ-13-09** §4.2.14（否决 Option A 的依据）
- `docs/writing-block.md` GAQ-00-01 §3.5 —— Explicit Capability（否决 Option B 的依据）
- `docs/adr/ADR-IMP-023.md` —— 同构的 `./styles.css` 契约修复
- `docs/adr/ADR-IMP-024.md` §6 —— M0 允许改动清单（C3）
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构；`:340` Accepted 边界
