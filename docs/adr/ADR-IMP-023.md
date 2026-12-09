# ADR-IMP-023: 移除 `exports["./styles.css"]` 幽灵导出（不构成破坏性变更）

## Metadata

- Status: **Accepted + 已实施**（M0 的 B-1 已落地）
- Date: 2026-12-10
- Decision Owner: 包发布负责人
- Reviewers: 架构负责人、质量治理负责人
- Decision Type: API Contract（Package Export 一致性）
- Importance: **D1**（发布产物与声明一致性）
- Reversibility: **Easy**（未来真要发 CSS 时按 GAQ-10-10 重新开放子路径即可）
- Affected Domains: `package.json` 的 `exports` / `sideEffects`、npm 发布产物
- Related Specifications: **GAQ-12-03 §9.3**（不可接受风险）、GAQ-00-01 §3.5、GAQ-10-10 §6.4、GAQ-13-09 §4.3
- Related Decisions: ADR-IMP-022（同为契约修复）、ADR-IMP-024（改动边界允许 `package.json` 删 2 行）

## 1. Context

基线状态下 `package.json` 声明了 `exports["./styles.css"]`，但：

- **仓库内不存在任何 `.css` 源文件** —— 实测 `find . -name "*.css" -not -path "./node_modules/*" -not -path "./dist/*"`
  返回**空**
- **不存在 CSS 构建步骤** —— `tsup.config.ts` 只处理 TS 入口；`package.json` 的 `files` 为
  `["dist", "README.md", "LICENSE"]`
- 因此 `./styles.css` 是一个**幽灵导出**：声明存在，但目标文件永不会产出 ⇒ 该子路径**从未可解析**

M0 计划 B-1 已执行删除。当前 `package.json` 实测 `exports` 只剩两个键：`.` 与 `./auto`；
`sideEffects` 实测只剩 2 个条目（`"./dist/auto.js"`、`"./dist/auto.cjs"`），CSS 条目已移除。

取证见 `docs/baseline/2026-12-09/05-build-report.md`（产物清单 vs 导出契约差异表，含 `styles.css` 行）、
`docs/baseline/2026-12-09/api-audit.md`、`docs/baseline/2026-12-09/public-api-inventory.md`。

## 2. Problem Statement

保留该声明会直接命中 **GAQ-12-03 §9.3 列出的不可接受风险「发布产物与声明不一致」**：

- 消费者 `npm install @regalpine/generative-art` 后写 `import '.../styles.css'` → **解析失败 / 404**；
- 更糟的是 `package.json` 的 `exports` 是**权威的模块解析契约**，一个指向不存在文件的条目
  会让打包器的条件解析产生难以定位的错误；
- 而 §9.3 的"不可接受"意味着**不得用普通 Waiver 放行** —— 即 G0 门禁下这一项只能修，不能豁免。

## 3. Constraints

- **C1**：不得"补一个空 CSS 让它能用"—— 那等于凭空创造公共产物（见 §5 Option A）。
- **C2**：`package.json` 属 ADR-IMP-024 允许清单，且改动性质为**纯删除声明**（2 行），
  不改任何依赖版本或 `files` 语义。
- **C3**：本仓库尚未发布（A-0 已核实 npm 发布状态），因此**不存在真实消费者**依赖该路径 ——
  这是"不构成破坏性变更"论证的事实基础之一。
- **C4**：GAQ-13-09 §4.2.14 禁止"移除已承诺支持的 Package Export"，因此本改动**必须**
  证明它不属于该条管辖范围（论证见 §6 第 3 条），否则与 ADR-IMP-022 否决 Option A 的理由自相矛盾。

## 4. Decision Drivers

- **DD1**：如何让 `exports` 与实际产物集合严格一致（可机械校验）？
- **DD2**：如何在满足 §9.3 的同时不制造虚假能力？
- **DD3**：本改动究竟属"移除已承诺 API"（破坏性）还是"修复违反契约的缺陷"（修补性）？
- **DD4**：未来真正需要 CSS 时的路径是否仍然畅通？

## 5. Considered Options

- **A. 补一个最小 `src/styles.css` 并让构建产出 `dist/styles.css`** → **否决**：
  ① 违反 GAQ-00-01 §3.5 —— 用产物掩盖"没有样式能力"这一事实，属于**声明了不存在的能力**；
  ② 违反 GAQ-10-10 §6.4 —— Subpath 的**开放**必须经过 Public API Review，M0 无权新增公共入口；
  ③ 需要引入 CSS 处理能力（tsup 插件或额外构建步骤），直接违反 ADR-IMP-024 的改动边界；
  ④ 空 CSS 对消费者零价值，只是让校验脚本变绿 —— 属"为通过门禁而制造证据"。
- **B. 保留声明不动，登记为已知缺陷并申请 Waiver** → **否决**：
  GAQ-12-03 §9.3 已把"发布产物与声明不一致"列为**不可接受风险**，明文**不得用普通 Waiver 放行**；
  且 `npm pack` 后消费者必然遭遇解析失败（不是概率性问题，而是确定性失败）。
- **C. 把 `./styles.css` 指向 `./dist/index.js` 之类的占位以满足解析** → **否决**：
  比 A 更糟，属主动欺骗解析器，且会让类型/运行时语义完全错乱。
- **D. 移除 `exports["./styles.css"]` 与 `sideEffects` 中对应条目（选中，已实施）**

## 6. Decision

1. **删除** `package.json` 的 `exports["./styles.css"]` 键，以及 `sideEffects` 数组中的
   CSS 相关条目（共 2 行量级的纯删除）。
2. **不在 M0 引入任何 CSS 源文件、CSS 构建步骤或样式能力声明。**
3. **「不构成破坏性变更」的论证（必须写入 Change Record，回应 C4）**：
   - GAQ-13-09 §4.2.14 管辖的是**移除"已承诺且可工作"的能力**；
   - 而 `./styles.css` **从未可解析**（无源文件、无构建步骤、产物永不含该文件）——
     它从未构成任何可工作的承诺；
   - 因此本改动属 GAQ-13-09 §4.3 的「**修复明确违反既有契约的缺陷**」：
     修复前后消费者能做的事**完全相同**（都做不了），差别仅在于失败模式从
     "解析到不存在的文件"变为"该子路径不存在"（后者的错误信息更准确）；
   - 佐证：本仓库**尚未发布**（C3），不存在已依赖该路径的外部代码。
4. **未来路径仍畅通**：M8 若产品真正需要 CSS，须按 GAQ-10-10 §6.4 走 Public API Review
   后**重新开放**该子路径，届时是**新增能力**（Added）而非恢复旧状。
5. **建立机械守卫**：`exports` 的每个目标文件必须真实存在于产物中 ——
   该一致性校验由 B-1 的校验脚本承担，并作为 **G-1 CI 的独立步骤**
   （`verify exports vs artifacts`），使同类缺陷不再依赖人工发现。

## 7. Rationale

- **唯一同时满足 §9.3 与 §3.5 的方案**：A 制造虚假能力，B 放行不可接受风险，
  C 是欺骗，只有 D 让声明追上现实。
- **删除比修复更诚实**：M0 的产物是"可信基线"，一个不存在的声明留在 `package.json` 里
  会让后续所有基于 `exports` 的审计（E-3 导出面盘点）继承错误前提。
- **可逆且成本为零**：加回一条 `exports` 只需 4 行 JSON，且必须伴随真实 CSS 产物 —— 门槛恰当。
- **与 §6 第 5 条形成闭环**：单次修复不留隐患，把"声明与产物一致"升级为 CI 不变量。

## 8. Consequences

- 正面：`exports` 与产物集合一致（`typecheck 0` / 产物 14 个），G0 的 §9.3 判定可给 `Passed`；
  CI 获得可自动化的一致性守卫。
- 负面：若曾有内部文档提到 `./styles.css`，需同步清理（已归入 F-3 README 事实校正范围）。
- 对 M8 的影响：真正的样式能力（若需要）成为 M8 的显式待办，而非隐性欠债。

## 9. Compatibility Impact

- **对外**：**无破坏性变更**（§6 第 3 条论证）。语义上属 **Fixed**。
- **对基线**：`package.json` 变更不影响 TS 编译与测试：typecheck 0 / lint 0e-14w /
  test 9 files-127 passed / 产物 14 个 —— 均与删除前一致（原本就不会产出 CSS 文件，故产物数不变）。
- **注意**：`sideEffects` 条目减少会**略微放宽**打包器对 CSS 相关引用的摇树空间；
  由于无 CSS 存在，实际无可观察差异（已用 `05-build-report.md` 的产物清单佐证）。

## 10. Migration Requirements

- **MR1**：Change Record / `CHANGELOG.md` 记为 **Fixed**，并附 §6 第 3 条的一句话结论
  （"移除从未可解析的导出，不构成破坏性变更"）。
- **MR2**：F-3 README 校正时删除任何 `./styles.css` 引用。
- **MR3**：G-1 CI 增加 `verify exports vs artifacts` 步骤（复用 B-1 的校验脚本），
  使该不变量长期受守护。
- **MR4**：M8 若开放 CSS 子路径，须先建 Public API Review 记录（GAQ-10-10 §6.4），
  并在本 ADR 追加"被后续决策取代"的引用关系。

## 11. Implementation Plan

| 步骤 | 动作                                                | 阶段                     |
| ---- | --------------------------------------------------- | ------------------------ |
| 1    | 删除 `exports["./styles.css"]` + `sideEffects` 条目 | **M0 已完成（B-1）**     |
| 2    | 产物 vs 导出差异表取证                              | **M0 已完成（A-6/B-1）** |
| 3    | 本 ADR 定稿（F-6）                                  | M0 已完成                |
| 4    | README 引用清理                                     | M0（F-3）                |
| 5    | CHANGELOG 归类 Fixed + 论证结论                     | M0（B-3 提交2）          |
| 6    | CI 增加 exports/artifacts 一致性校验                | M0（G-1）                |
| 7    | 真正需要 CSS 时重新开放子路径                       | M8                       |

## 12. Verification Criteria

- **V1**：`grep -c "styles.css" package.json` = **0**。
- **V2**：`node -e` 读取 `package.json` 的 `exports` 键集合 = `{".", "./auto"}`（恰好 2 个）。
- **V3**：`exports` 中每个文件路径在 `dist/` 实际存在（B-1 校验脚本退出码 0）。
- **V4**：`sideEffects` 数组长度 = 2，且两项均为 `auto` 产物。
- **V5**：仓库内除历史文档外无 `styles.css` 引用（`grep -rn "styles.css" src README.md package.json` 为空）。

## 13. Risks

- **RSK-IMP-021**（历史证据/声明失效类）：本条风险在 `docs/registers/risks.md` §3 已判为
  **`closed`** —— 关闭依据即本 ADR + V1/V3 的可重复校验（GAQ-12-04 `:133`「风险关闭必须具有关闭依据」）。
- 新增：未来有人"顺手"把 CSS 声明加回来而不建产物 → 由 MR3 的 CI 校验直接拦截（比人工评审更可靠）。
- 新增：§6 第 3 条的定性若被误记为 **Removed**（破坏性），会使 GAQ-10-09 的语义化版本判定失真 →
  由 MR1 的强制叙述缓解。

## 14. Review Conditions

- 触发重审：① M8 产品需要样式能力；② GAQ-12-03 §9.3 或 GAQ-13-09 §4.3 修订；
  ③ 引入 CSS 构建步骤（tsup 插件等）。
- 状态历史：`Proposed`（M0 计划 B-1）→ `Accepted`（2026-12-10，F-6 定稿）→ **已实施**
  （B-1 提交落地 + `05-build-report.md` 差异表佐证）。本 ADR 是 M0 中少数
  **Accepted 且实施完成**的决议（另一件为 ADR-IMP-022）。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `package.json:9-31` —— 当前 `exports` 仅含 `.` 与 `./auto`（§1 实施结果、V2 对象）
- `package.json:38-39` —— `sideEffects` 当前 2 个条目（V4 对象）
- `package.json:33-37` —— `files = ["dist", "README.md", "LICENSE"]`（无 CSS 的佐证）
- `tsup.config.ts` —— 无 CSS 处理入口（§1「无构建步骤」的实证）
- `docs/baseline/2026-12-09/05-build-report.md:47` —— 差异表关键行：
  **`| dist/styles.css | — | ❌ 不存在 |`**（§1 实施结果与 V2 的原始取证）；`:49` §3
  `exports` 声明 × 产物存在性核对表；`:65` §3.1 差异结论
- `docs/baseline/2026-12-09/api-audit.md:9` —— §1 十四项声明/实现差异表（导出面审计口径）；
  `:32` §2 API 稳定性分级表
- `docs/baseline/2026-12-09/public-api-inventory.md:78` —— §5 与 A-6 产物清单的一致性（幽灵导出的计数影响）
- `docs/baseline/2026-12-09/00-npm-publish-status.md:34` —— §3 结论原文
  **「`@regalpine/generative-art` 从未发布到 npm registry。」**（§6 第 3 条"无真实消费者"的直接依据）；
  `:38` §4 对 M0/M1 决策的影响
- `docs/writing-block (95).md` §9.3 —— 不可接受风险「发布产物与声明不一致」（否决 B 的依据）
- `docs/writing-block - 2026-12-09T204123.587.md` —— **GAQ-13-09** §4.2.14 / §4.3（C4 与 §6 第 3 条论证）
- `docs/adr/ADR-IMP-022.md` —— 同为"契约修复而非新增能力"的定性先例
- `docs/adr/ADR-IMP-024.md` §6 —— M0 允许改动清单（C2）
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
