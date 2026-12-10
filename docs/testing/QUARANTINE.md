# M7-11 · Quarantine Register & Browser-Lane Gate Graduation

> WP: **M7-11**（§13.3）｜规范: GAQ-09-10、GAQ-12-03 §9/§10｜验收: **M7-AC-010**｜关联 GAP-015 / GAP-022 / RSK-IMP-022
> 缺陷分级/豁免**复用**三份既有登记册（`architecture-gaps.md` / `capability-matrix.md` / debt）与
> `docs/governance/labels.md` 词表，本文件**不新建 defect-register、不新增校验器**（反治理自我繁殖）。

## 1. Flaky / Quarantine 纪律（§13.7）

浏览器 lane 一律 `continue-on-error: true`（非阻塞）。不稳定的用例以**标题打 `@quarantine` 标签**隔离：

- `tests/playwright.config.ts` 顶层 `grepInvert: /@quarantine/` ⇒ Quarantined 用例**不计入 Passed**（既不绿也不背锅），
  须在此表登记原因、复现率、跟进人，triage 后解除标签。
- 禁止用「放宽阈值 / 盲目 `--update-snapshots` / 提高 retries」掩盖真实回归（GAQ-12-03 §20）。
- `retries` 仅 `process.env.CI ? 1 : 0`，且只作用于浏览器 lane；node 基线（`npm run test`）不受影响。

## 2. Quarantine 登记表

| 用例 / spec | 现象 | 复现率 | 处置 | 跟进 | 解除条件 |
|---|---|---|---|---|---|
| （当前无隔离项） | — | — | — | — | — |

> 首批 chromium `browser/contract/integration/visual/compat` 用例本机全绿（13 passed）。远端首绿受 GAP-022
> 阻塞（86 commit 未推、CI 从未绿）→ 在拿到远端证据前，任何 GPU/跨浏览器结论一律 `not-verifiable + blockedBy`。

## 3. 浏览器 lane 转正式阻塞门禁的毕业判据（决策点，非本轮执行）

依 `docs/testing/ENVIRONMENT_MATRIX.md` §升级三前置，**同时满足**方可把某 lane 由 `continue-on-error` 转阻塞：

1. **远端连续绿跑**：`browser-tests` job 在 main 连续 N（建议 ≥5）次绿（当前 GAP-022 未解 → 0 次）。
2. **Flaky 率达标**：该 lane 近 20 次运行 flaky 率 < 阈值，且隔离表为空或均为已登记非阻断项。
3. **依赖裁定**：若转门禁需把 `@playwright/test` 提入 root devDeps（解冻 `FROZEN_DEV_DEPS` 9 项）→ 需
   **ADR-IMP-025 + 维护者批准**；否则维持 `tests/` 子包隔离、门禁以子包命令运行。

> 本轮**只产出判据文档 + 非阻塞 job**，不移除任何 `continue-on-error`。转阻塞与远端首绿 = 只有用户能推进。

## 4. 缺陷分级映射（复用既有词表）

| 严重度 | 门禁动作 | 登记去向 |
|---|---|---|
| Critical | 阻断发布（M8 出口） | `architecture-gaps.md`（P0） |
| High | 须正式评估后放行 | 同上 / debt |
| Medium / Low | 登记跟踪 | debt / capability |

新缺陷编号从 **GAP-059** 起（058 已预留）。
