# ADR-IMP-014: 视觉质量验证的归属（Proposed —— 不在 M0 决议，归 M5 / M7）

## Metadata

- Status: **Proposed**（M0 仅登记，不作决议）
- Date: 2026-12-10
- Decision Owner: 质量治理负责人
- Reviewers: Rendering 负责人、架构负责人
- Decision Type: Quality / Governance
- Importance: **D2**（不构成 M1 准入的契约前提 —— 计划 §6.7 出口条件只要求 ADR-IMP-009～012）
- Reversibility: **Easy**（尚未产生任何依赖此决议的实现）
- Affected Domains: 视觉质量判定、browser / visual 测试分层
- Related Specifications: GAQ-09（测试分层）、GAQ-12-03 §8（M5 / M7 验收）、GAQ-00-01 §3.5
- Related Decisions: ADR-IMP-021（证据有效性）、ADR-IMP-024（M0 边界）、ADR-IMP-015（preset 范围）

## 1. Context

M0 的一个具体发现暴露了这个未决问题：存在名为 `src/visual-regression.test.ts` 的文件，
但它实际断言的是**确定性**（同一 seed 两次生成结果一致），并非视觉回归。
M0 的 **B-4 已把它重命名为 `src/determinism.test.ts`**（`git mv` + `describe('Visual Regression: …')`
→ `describe('Determinism: …')`），证据：`docs/baseline/2026-12-09/04-test-report.md` §6。

重命名之后，仓库**不再有任何名为 visual 的测试文件** —— 即"视觉质量验证"目前**没有承载物**。
历史上它曾由 `.playwright-cli/` 的浏览器快照间接承担，但那批证据已被 ADR-IMP-021 判为 `invalidated`。

## 2. Problem Statement

「确定性」与「视觉质量」是两个不同的判定对象：前者可机器断言（位级/结构一致），
后者需要参考图或人眼判据。若不决议归属：

- M5（性能与视觉质量）会误以为 `determinism.test.ts` 已覆盖视觉质量，导致 G5 虚报 `Passed`；
- M7 的 visual 分层（GAQ-09）无明确范围，可能重复造轮子或彻底遗漏。

## 3. Constraints

- **C1**：M0 禁止新增 devDependency 与测试基础设施（ADR-IMP-024）→ 无法在 M0 建立图像比对。
- **C2**：测试运行在 `environment: 'node'`（`vitest.config.ts:6`），无 DOM、无 canvas。
- **C3**：不得用确定性测试冒充视觉质量声明（GAQ-00-01 §3.5）。

## 4. Decision Drivers

- **DD1**：视觉质量的判据由谁定义（规范 GAQ-09 还是产品 GAQ-05）？
- **DD2**：机器可判定的最小视觉质量指标是什么（基线截图 diff？结构统计？）
- **DD3**：M5 与 M7 的分工线划在哪里？

## 5. Considered Options

- **A. 归 M5**：视觉质量随性能治理一并建立（GAQ-12-03 §8 把 M5 定义为「性能与视觉质量」）。
  优点：与阶段验收矩阵的字面职责一致。风险：M5 届时的判据仍依赖 M7 才有的浏览器分层。
- **B. 归 M7**：等 browser / visual 测试分层建好后统一实现，M5 只留观察性记录。
  优点：基础设施先行，避免用 node 环境硬凑图像比对。风险：M5 的 G5 门禁项需降级为
  `Not Evaluated`，可能被误读为遗漏。
- **C. M5 定义判据 + M7 提供实现（拆分）** —— **本 ADR 的建议方向**，但需 GAQ-09 修订配合，
  M0 无权裁定。
- **D. 认定确定性测试即视觉质量验证** → **否决**：违反 C3，属能力虚报。

## 6. Decision

**M0 不作决议。** 本 ADR 仅完成三件事：

1. **登记缺口**：视觉质量验证当前**无承载物**（B-4 重命名后仓库内已无 visual 测试文件）。
2. **锁定归属阶段**：**M5 定义判据 / M7 建立实现**（§5 Option C 方向），最终裁定权归 M5 开工前的
   架构评审；M0 不预先绑定，以免剥夺该阶段的决策空间（同 ADR-IMP-009 §5 否决 Option B 的逻辑）。
3. **写入防虚报约束**：在决议作出前，任何 Gate Decision Record **不得**把 `determinism.test.ts`
   的通过作为视觉质量证据（G5 相关项状态只能取 `Not Evaluated`）。

## 7. Rationale

M0 的产物是"可信基线 + 冻结决策"。本议题既不阻塞 M1（不属 §6.7 要求的 ADR-IMP-009～012），
又缺乏 M5/M7 才具备的实施上下文（浏览器分层、参考图基线），此刻强行决议只会产出无法验证的空承诺。
唯一有 M0 价值、且必须现在做的，是把"重命名后视觉验证归零"这一事实与防虚报约束写进制度。

## 8. Consequences

- 正面：`determinism.test.ts` 的语义边界被澄清（它证明可复现性，不证明好不好看）。
- 负面：视觉质量缺口在 M0～M4 期间持续存在（预期行为，非缺陷）。

## 9. Compatibility Impact

无代码改动、无导出变化。基线四项不变（typecheck 0 / lint 0e-14w / test 9 files-127 passed / 产物 14）。

## 10. Migration Requirements

- **MR1**：G-2 的 G0 Decision Record 不得引用本 ADR 作为任何 AC 的 `Passed` 依据。
- **MR2**：M5 开工前必须先出具视觉质量判据定义（并回填本 ADR §6 转为 Accepted）。
- **MR3**：M7 建立 browser / visual 分层时引用本 ADR 作为范围输入。

## 11. Implementation Plan

| 步骤 | 动作                          | 阶段      |
| ---- | ----------------------------- | --------- |
| 1    | 登记为 Proposed stub          | M0 已完成 |
| 2    | 判据定义                      | M5        |
| 3    | visual 分层实现               | M7        |
| 4    | 状态转 Accepted / Implemented | M7        |

## 12. Verification Criteria

- **V1**：本文件存在且 `Status: **Proposed**`。
- **V2**：`docs/registers/capability-matrix.md` 中视觉质量相关行不得为 `Integrated`。
- **V3**：M0～M4 的任意 Decision Record 中不存在"以 determinism 测试证明视觉质量"的表述。

## 13. Risks

- **RSK-IMP-013**（视觉质量验证缺失或判据未定义）：状态 `identified`；本 stub 是其治理占位。
- 新增风险：缺口长期无人认领 → 由 MR2 的"M5 开工前置"绑定缓解。

## 14. Review Conditions

- 触发重审：① M5 开工；② GAQ-09 测试分层规范修订；③ M7 browser 基础设施就绪。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：质量治理负责人，
  依据计划 §57 的"不在 M0 决议"清单）。**未批准，亦未实施。**

## 15. References

- `docs/baseline/2026-12-09/04-test-report.md` §6 —— B-4 重命名动作与「`describe` 同步改为
  `Determinism`」的记录（§1 核心事实来源）
- `docs/baseline/2026-12-09/determinism.test.ts`（重命名后路径）—— 实际断言内容（确定性而非视觉）
- `docs/baseline/2026-12-09/module-inventory.md:15` —— 「9 个 `*.test.ts` / 2,296 行」测试侧总量
- `docs/registers/capability-matrix.md` §2 —— GAQ-09 行的当前状态（V2 对象）
- `docs/writing-block (95).md` §8 —— M5（性能与视觉质量）/ M7（完整质量验证体系）的职责划分
- `docs/adr/ADR-IMP-021.md` §6 —— `.playwright-cli/` 证据被判 `invalidated`（§1 末段依据）
- `docs/adr/ADR-IMP-024.md` §3 C1 —— M0 禁止新增测试基础设施
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构；`:347-359` 状态变更历史
