# M7 · 质量证据库（M7-12）

> WP: **M7-12**（`IMPLEMENTATION_PLAN` §13.3）｜规范: GAQ-12-03 §6｜验收: 治理类，无独立 AC
> 本目录**沿用**既有 `evidence/{WP}/{raw,derived}/` 布局（对照 `B-6/`、`E-1/`、`G-2/`），
> **不新建校验系统、不新增 validator**（反治理自我繁殖）。Evidence Registry / Hash / 来源 /
> 保留期 / 失效重验一律复用 `.github/workflows/ci.yml:85-101` 的派生新鲜度门禁。

## 布局

- `raw/` —— **原始、不可覆盖**的命令输出快照（GAQ-12-03 §20）。失效时以新文件追加，不原地改写历史。
- `derived/` —— 由 `raw/` 汇总的判读结论（人读 Markdown，非脚本产物，不参与 `gen-backlog` 派生链）。

## Evidence Registry

| 条目 | 来源命令 | 锚 HEAD | 保留期 | 失效重验触发 |
| --- | --- | --- | --- | --- |
| `raw/vitest-node-baseline.txt` | `npx vitest run` | `b519b2c` 后继工作树 | 90d | 任一 `src/**/*.test.ts` 变更 / `vitest.config.ts` 变更 |
| `raw/playwright-chromium-lane.txt` | `cd tests && npx playwright test` | 同上 | 90d | `tests/**` 或 `tests/playwright.config.ts` 变更 |
| `raw/golden-index.json`（副本） | `tests/visual/golden/index.json` | 同上 | 90d | golden 重生成（须审批留痕，GAQ-12-03 §20） |
| `derived/M7-EXIT-GATE.md` | 上述 raw 汇总 | 同上 | 90d | 任一 raw 更新后须复核 |

> 远端 CI 首绿前（GAP-022 未解），本机 raw 均记 `landed-unverified`：可复现但非远端证据。
> GPU / 跨浏览器真实结论一律 `not-verifiable + blockedBy RSK-IMP-022`，不入本库为「通过」结论。
