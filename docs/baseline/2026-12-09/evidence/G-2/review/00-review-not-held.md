# G0 Gate 评审状态：**未发生**

- 本目录按 `docs/governance/wp-tracker.md` §3 的分层约定存放 **review/** 类证据（评审记录）。
- ⚠ **本文件不是评审记录**，而是「评审尚未发生」的显式占位与待办清单。
  按 `docs/writing-block (95).md`（GAQ-12-03）§6.5 与 §13.1，执行方角色仅为 recorder，
  **不得自行签发评审结论、豁免或 Gate 批准**，因此本目录在评审发生之前只能存在这一份占位文件。
- 被评审对象：`docs/gates/G0-decision-record.md`（判定锚点 commit `e418818`）。
- 取证来源：`../raw/g2-evidence-e418818.txt`（由 `../derived/collect-g2-evidence.sh` 生成）
  与 `../raw/negative-control.txt`（由 `../derived/negative-control.py` 生成）。
- 自洽性由 `../derived/check-record-consistency.py` 机器校验（已接入 `ci.yml` 的
  `governance validators` 步骤与 `evidence/G-1/derived/run-quality-steps.sh`），因此评审人
  拿到的是**已通过内部一致性门禁**的记录，而不是一份需要人工校对加总的草稿。

## 1. 签核前置条件（对应决策记录 §9 的 4 条解除条件）

| #   | 待办                                                                           | owner                                                | 完成后须写入本目录的文件                           |
| --- | ------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------- |
| ①   | AC-007 / AC-011 的人工 Review + §13 全部 21 项裁决                             | 包维护者（召集）＋架构/Runtime/渲染/Extension 负责人 | `01-review-minutes.md`（带时间戳、逐人署名）       |
| ②   | `quality` job 在 GitHub 首次全绿（GAP-022 → `resolved`）                       | 包维护者                                             | `02-ci-first-green.md`（含 run URL 与 commit sha） |
| ③   | LICENSE 主体与 `version` 决策落地（GAP-018）                                   | 包维护者                                             | `03-license-version.md`                            |
| ④   | 「零行为变更」三层口径追认（`wp-tracker.md` §5.12），或改判 AC-003 为 `Failed` | Architecture Owner                                   | 并入 `01-review-minutes.md` 的决议条目             |

## 2. 评审人需要逐条给结论的清单

1. `G0-decision-record.md` §3 的 12 条 AC 判定（6 Passed / 4 Passed with Conditions / 2 Blocked）
   是否与证据相符，有无「证据不足却判 Passed」。
2. §8 的两项豁免 `W-M0-01`（16 份 ADR 单批准人偏差）、`W-M0-02`（一次性 lint 修复许可）
   是否追认 —— **只有 `Waived` 由有权主体签发后才生效**。
3. §13 的 21 项待裁决，逐项写「采纳建议 / 改判 / 延后到 MNN」。
4. §12 的 5 条 M1 准入条件是否作为 M1 开工阻塞。

## 3. 评审完成后的动作顺序（避免静默覆盖）

1. 在本目录落评审记录（GAQ-12-03 §14.3：**不得覆盖** `G0-decision-record.md` 的结论）。
2. 以 **新增 Revision 节** 的方式升级 Gate 结论（目标态 `passed-with-conditions`），
   同步更新 §1 的 `reviewers` / `approvers` / `decidedAt` / `commitSha`，旧值保留在差异表里。
3. 同步 `wp-tracker.md` §1（M0-07/M0-08 状态）与 §2（T0 排期口径），并重跑
   `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` 确认 PASS。
