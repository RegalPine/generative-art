# M7-01 测试治理基线（Test Governance Baseline）

本目录是 M7「测试体系与视觉质量验证」的**治理证据**，对应
`docs/IMPLEMENTATION_PLAN.md` §13.3 的 **M7-01 工作包**与 **M7-AC-001**（核心测试分层完整，方法 Inspection，证据 Test Architecture）。

- 规范依据：**GAQ-09-01**（`docs/writing-block (62).md`，`docs/specs/INDEX.md` 登记）、GAQ-12-01 §12.3（测试必须覆盖的 10 类）。
- 闭合的欠账：`docs/governance/wp-tracker.md` §1.1 **M0-06** 遗留列「浏览器/集成/视觉层 → **M7**」；`docs/registers/architecture-gaps.md` **GAP-015**（测试体系仅 node 环境，`in-progress`）。
- 范围界定：本轮只交付**治理基线 + 跨环境平台底座**，不写 M7-02～M7-12 的功能测试本体。

## 文件索引

| 文件 | 内容 | 对应验收 |
| --- | --- | --- |
| `TEST_ARCHITECTURE.md` | 测试分层矩阵（10 层 × runner/env/目录/状态/WP/GAP） | M7-AC-001 |
| `NAMING_AND_NUMBERING.md` | 文件后缀语义、用例 ID、describe 约定 | M7-01（命名与编号） |
| `FIXTURE_GOVERNANCE.md` | Fixture 分类、版本、Golden 审批链 | M7-01（Fixture 治理 / 数据版本） |
| `ENVIRONMENT_MATRIX.md` | 测试环境矩阵（node / 浏览器 / GPU tier / DPR / reduced-motion） | M7-01（环境矩阵）、M7-09 输入 |

## 与平台底座的关系

跨环境测试平台以**仓库根 `tests/` 子包**落地（Playwright 独立 `package.json`，不进 root `devDependencies`）。
本目录描述「测什么、在哪测、如何命名」；`tests/` 承载「用什么跑」。二者共同满足 M7-AC-001，
并为 M7-02～M7-12 提供可扩展的落点（见 `TEST_ARCHITECTURE.md` §4 的 WP→project→目录映射表）。

> 本目录为治理文档，**不参与 CI 派生证据 freshness 链**（`ci.yml` 仅断言 `docs/baseline docs/registers docs/specs` 三棵目录）。
