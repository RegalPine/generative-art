# ADR-IMP-021: 历史证据（`.playwright-cli/` 等）标为 invalidated 并原样保留，新建 `docs/baseline/` 承载 current 基线

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核）
- Date: 2026-12-10
- Decision Owner: 质量治理负责人
- Reviewers: 架构负责人、Runtime 负责人
- Decision Type: Governance（证据生命周期）
- Importance: **D2**（不阻塞 M1，但决定 G-2 证据链的合法性）
- Reversibility: **Easy**（纯登记，无删除动作；反悔仅需改标签）
- Affected Domains: `docs/baseline/**`、`.playwright-cli/`、`.playwright/`、Gate 证据体系
- Related Specifications: **GAQ-13-02 §10.3 / §4.4**、**GAQ-12-03 §20.6**
- Related Decisions: ADR-IMP-024（M0 改动边界，共用"基线归因"论证）、ADR-IMP-013（Gate 编号）

## 1. Context

仓库根目录存在一批 2026-10-07 的浏览器验证证据，实测：

- `.playwright-cli/`：**96 个文件 / 69 MB**（`console-*.log` × 17、`page-*.yml` × 79）
- `.playwright/`：**空目录**（0 文件）
- `.gitignore:9-10` 把两者都忽略；`git status --ignored --short` 显示 `!! .playwright-cli/`
  ⇒ **这两个目录完全未纳入版本控制**（`git ls-files` 内只有 `.qoder/skills/playwright-cli/**` 10 个文件，
  与该证据目录无关）

这批证据记录了 runtime + Canvas2D 曾对 preset 场景做过真实浏览器渲染验证（`page-*.yml` 含可访问性树快照）。
但它们的产生时间早于当前 HEAD（`origin/main` = `5b35032`），且 M0 已改动 `src/` 与导出面，
因此**旧证据不再描述当前代码**。

同时，M0 的 A-3～A-6 已产出新证据目录 `docs/baseline/2026-12-09/`（33 项），
其内容绑定 commit + 环境（`01-environment.md`：Node `v24.13.0` / npm `11.6.2` /
lockfile SHA-256 `a7badcca…520b83`）。

## 2. Problem Statement

三类风险都指向"证据可信度"：

1. **覆盖风险**：若把 `.playwright-cli/` 当作 current 基线，等于用**不匹配 commit 的证据**判定 G0
   （GAQ-12-03 §20.6 禁止；GAQ-13-02 §10.3「已批准的历史基线不可直接覆盖」）。
2. **删除风险**：若为"整洁"删除该目录，会销毁 M1 评估改造风险的唯一历史参照
   （违反 GAQ-12-03 §20.6「禁止删除历史失败证据」）。
3. **本 ADR 新发现的风险（原计划未识别）**：由于两个目录**处于 git 忽略状态**，
   它们没有 commit 绑定、无法从 clone 复现，且**任何一次 `git clean -fdx` 就会永久销毁全部 96 个文件**
   —— "保留"这一决定在现有机制下并不具备实际保障。

## 3. Constraints

- **C1**：**不得删除**历史证据（GAQ-12-03 §20.6）。
- **C2**：**不得覆盖**已批准的历史基线（GAQ-13-02 §10.3）→ 因此 M0 新证据必须落在**新目录**
  `docs/baseline/2026-12-09/` 而非原地改写。
- **C3**：代码变化后旧证据必须重新评估（GAQ-13-02 §4.4）→ 需显式失效标签，不能沉默沿用。
- **C4**：M0 不改 `.gitignore`（属仓库行为变更，且会把未跟踪文件突然纳入版本控制，
  产生 69 MB 提交，超出 ADR-IMP-024 的改动边界）。

## 4. Decision Drivers

- **DD1**：如何让 G0 的每条判定都指向**绑定 commit** 的证据？
- **DD2**：如何在不删除、不提交（C4）的前提下保留历史参考价值？
- **DD3**：如何缓解 §2 第 3 条的"意外销毁"风险？

## 5. Considered Options

- **A. 删除 `.playwright-cli/` 与 `.playwright/`** → **否决**：直接违反 C1（GAQ-12-03 §20.6），
  且销毁「runtime + Canvas2D 曾跑通 preset」这一唯一实证，M1 评估改造风险时失去参照。
- **B. 把 `.playwright-cli/` 纳入版本控制（改 `.gitignore` 并提交）** → **否决**：违反 C4；
  69 MB 文本进仓会显著拖慢 clone / IDE 索引，且这些文件同样**未绑定 commit**（内容是
  2026-10-07 的，提交点却是今天），纳入后反而制造"有版本管理即可信"的**错觉**，比现状更危险。
- **C. 沉默保留（既不登记也不声明）** → **否决**：违反 C3；后续读者无法判断这批证据是否代表当前状态，
  等于允许用过期证据通过门禁。
- **D. 原样保留 + 显式标 `historical / invalidated` + 新建 `docs/baseline/` 承载 current + 登记销毁风险（选中）**

## 6. Decision

1. **建立两级证据布局**：
   - **current**：`docs/baseline/<date>/`（M0 取 `docs/baseline/2026-12-09/`），
     每份报告必须绑定 **commit + 环境 + 工具链版本**；
   - **invalidated**：`.playwright-cli/`（96 文件 / 69 MB）与 `.playwright/`（空目录）
     标为 `historical / invalidated`，**原样保留、不删除、不移动、不改名、不纳入版本控制**。
2. **失效理由必须逐条写明**（不得只标状态）——本 ADR §7 给出三条独立失效依据（见下表）。
3. **在 `docs/baseline/` 的索引中登记"历史证据清单"**，注明：位置、数量、产生日期、
   失效原因、以及**「未纳入版本控制 ⇒ 非持久，引用时须先确认文件仍存在」**。
4. **禁止把 invalidated 证据用于任何 Gate 判定**：G-2 的 M0-AC-001～008 每条状态
   （`Passed` / `Not Evaluated` / `Blocked` …）只允许引用 current 目录内的文件（GAQ-12-03 §20.6）。
5. **新发现风险的处置（不做越界动作）**：登记为待处置项，缓解方式为"引用前先 `ls` 确认"，
   并把"是否长期归档这批证据"的决策**推迟到 M7（视觉/浏览器验证体系重建）**，
   届时将有正式的 visual 分层目录可承接；M0 不引入 69 MB 提交，也不写迁移脚本。

**三条失效依据（逐条）**：

| #   | 失效依据                                                  | 规范出处                                  | 说明                                                                                                                         |
| --- | --------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| F1  | 产生时间早于 `origin/main`（`5b35032`），其被测代码已变更 | GAQ-13-02 §4.4                            | M0 的 B-1（删 `./styles.css` 导出）、B-2（`src/auto.ts` 改 re-export）、B-5（删死代码）、B-7（JSDoc 校正）均改变了被验证对象 |
| F2  | 无 commit / 环境绑定，无法判定对应哪个版本                | GAQ-12-03 §14（Decision Record 须可追溯） | 文件名只含时间戳 `2026-10-07T…`，无 HEAD 信息                                                                                |
| F3  | 无 `node` / `browser` 版本记录，跨环境不可比              | GAQ-12-03 §14 / A-1 环境冻结要求          | M0 已确立"环境必须记录"的新标准（`01-environment.md`），旧证据不符合该标准                                                   |

## 7. Rationale

- **保留与失效并不矛盾**：失效是"不可用于判定"，保留是"可作为定性参照"；
  这批证据能证明「preset 场景曾真实渲染成功」，这对判断 M1 改造是否引入回归性失败有先验价值，
  但不能替代绑定 commit 的证据。
- **不纳入版本控制是对的（DD3）**：这些文件的**语义**依赖一个已丢失的 commit 状态，
  入仓只会带来 69 MB 成本却无法换来可复现性 —— 版本控制解决的是"内容不变"，
  而这里的缺陷是"上下文缺失"。故选择显式承认为非持久证据，而非用 git 掩盖它。
- **零成本可逆**：不删除、不移动 ⇒ 任何后续决定（M7 归档 / 彻底清理）都不需要恢复动作。

## 8. Consequences

- 正面：G0 的证据链干净（全部指向 `docs/baseline/2026-12-09/`）；历史证据免于误删；
  「未纳入版本控制」这一事实被首次记录，避免了后续误以为可从 clone 取回。
- 负面：**仓库根目录仍有 69 MB 未跟踪垃圾**，`git status --ignored` 噪音；且这批证据**确实可能丢失**
  （§2 第 3 条），本 ADR 只登记不解决 → 移交 M7。
- 对工具的影响：F-2 的规范索引、F-5 的证据目录约定须区分 `current` / `invalidated` 两类路径。

## 9. Compatibility Impact

**无破坏性变更**：不改代码 / 不改导出 / 不改产物 / 不改 `.gitignore`。
基线四项不变（typecheck 0 / lint 0e-14w / test 9 files-127 passed / 产物 14 个）。

## 10. Migration Requirements

- **MR1**：`docs/baseline/2026-12-09/` 增加历史证据清单（可置于 F-2 `docs/specs/KNOWN-ISSUES.md`
  或 baseline 索引内），含 §1 实测数量与 §6 的三条失效依据。
- **MR2**：F-5「证据目录约定」章节写明两级布局（`current` 必须绑 commit+环境；
  `invalidated` 不得用于门禁判定）。
- **MR3**：G-2 `G0-decision-record.md` 的每条证据路径必须落在 `docs/baseline/**`；
  若某 AC 只有历史证据支撑，则状态只能取 `Not Evaluated` 或 `Blocked`，**不得取 `Passed`**。
- **MR4**：M7 建立 browser / visual 证据分层时，再决定这批文件的归档方式（本 ADR §6 第 5 条）。

## 11. Implementation Plan

| 步骤 | 动作                                        | 阶段      |
| ---- | ------------------------------------------- | --------- |
| 1    | 本 ADR 定稿（F-6）                          | M0 已完成 |
| 2    | 历史证据清单 + 三条失效依据登记             | M0（F-2） |
| 3    | 证据目录约定写入治理文档                    | M0（F-5） |
| 4    | G-2 判定中执行 MR3 的约束                   | M0（G-2） |
| 5    | Gap Register 登记「历史证据未纳入版本控制」 | M0（E-6） |
| 6    | 归档方式决策                                | M7        |

## 12. Verification Criteria

- **V1**：`.playwright-cli/` 文件数在 M0 结束仍为 **96**、`.playwright/` 仍存在（未被删除或清空）。
- **V2**：`git ls-files | grep -c "^\.playwright"` = **0**（证明未被误提交）。
- **V3**：G-2 Decision Record 中**不存在**指向 `.playwright*/` 的 `Passed` 判定（MR3 可脚本化检查）。
- **V4**：历史证据清单文本含"未纳入版本控制 / 非持久"字样。

## 13. Risks

- **RSK-IMP-014**（历史证据失效）：本 ADR 即其处置记录，状态 **`occurred`**（失效已发生，
  非潜在风险）—— 见 `docs/registers/risks.md` §3 的状态重判。
- 新增：**证据意外销毁**（`git clean -fdx` / 手动清理）导致 §1 的量化事实（96 文件 / 69 MB / 8 类 preset
  渲染成功）失去可核对性。缓解：§6 第 3 条要求把清单与数量写进**已提交的文档**，
  即"用文本快照替代二进制归档"；即便目录消失，其规模与结论仍可追溯。
- 新增：**误用为门禁依据** → 由 V3 的脚本化检查缓解。

## 14. Review Conditions

- 触发重审：① M7 建立正式 visual/browser 证据体系；② `.gitignore` 策略变更；
  ③ 历史证据目录被删除或迁出（须回到本 ADR 更新 §6 第 1 条）。
- 状态历史：`Proposed` → `Accepted`（2026-12-10；变更人：质量治理负责人；依据 §5～§7；
  关联变更请求：M0 计划 F-6）。**Accepted ≠ 已实施**：§11 步骤 2～5 待做。
- 单批准人偏差：同 ADR-IMP-009 §14。

## 15. References

- `docs/baseline/2026-12-09/01-environment.md` —— current 基线的环境绑定格式（Node/npm/lockfile SHA-256），
  §6 第 1 条的执行样板
- `docs/baseline/2026-12-09/00-npm-publish-status.md` —— A-0 只读取证（证明发布状态，与 F1 失效依据同链）
- `docs/baseline/2026-12-09/module-inventory.md:11` —— 「106 生产 `.ts` / 16,408 行」实测口径
- `.gitignore:9-10` —— `.playwright/`、`.playwright-cli/` 被忽略（§1「未纳入版本控制」的实证）
- `docs/writing-block (95).md` §20.6 —— 禁止删除历史失败证据；§14 —— Gate Decision Record 模型
- `docs/writing-block (100).md` §10.3 —— 历史基线不可直接覆盖；§4.4 —— 代码变化后证据须重评估
- `docs/registers/risks.md` —— **RSK-IMP-014** 的 `occurred` 判定（§13 第一条）
- `docs/adr/ADR-IMP-024.md` —— M0 改动边界（§3 C4「不改 `.gitignore`」的来源）
- `docs/adr/ADR-IMP-013.md` §6 —— Gate 编号权威源（MR3 的 `G0` 取值依据）
- `docs/IMPLEMENTATION_PLAN.md:217` 起 —— ADR-IMP-021 登记条目
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
