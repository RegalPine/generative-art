# M7-01 · 命名与编号约定（Naming & Numbering）

M7-01「命名与编号」子项。**约定优先复用仓内既有先例，不发明新术语。**

## 1. 文件后缀语义

| 后缀 | 语义 | 既有先例（真实路径） | runner |
| --- | --- | --- | --- |
| `.test.ts` | vitest 单元/契约/集成 | `src/core/core.test.ts` | vitest（node，`vitest.config.ts:7` include） |
| `.spec.ts` | vitest 补充规格用例（与 `.test.ts` 同 include） | 预留 | vitest |
| `.conformance.test.ts` | 阶段 conformance registry 自证（扫全仓、断言诚实性） | `src/extension/m6.conformance.test.ts`、`src/worker/m4.conformance.test.ts`、`src/performance/m5.conformance.test.ts` | vitest |
| `.characterization.test.ts` | 锁既有行为（重构防漂移） | `src/plugin/registry.characterization.test.ts`、`src/worker/manager.characterization.test.ts` | vitest |
| `.baseline.test.ts` | 结构/锚点基线 | `src/benchmarks/render-path.baseline.test.ts`、`src/preset/preset-baseline.test.ts` | vitest |
| `.bench.test.ts` | 墙钟基准（**非门禁**，见 GAP-028） | `src/benchmarks/perf.bench.test.ts`、`src/benchmarks/m5.baseline.test.ts` | vitest observe |
| `.smoke.spec.ts` | **新**：真实浏览器冒烟（仅 `tests/` 下） | `tests/browser/canvas2d.smoke.spec.ts` | Playwright |
| `.browser.spec.ts` | **新**：真实浏览器功能（仅 `tests/` 下） | 预留 M7-05/07/09 | Playwright |

> 浏览器规格**必须**放 `tests/` 且用 `.spec.ts` 结尾——`vitest.config.ts:7` 的 include 是 `src/**/*.test.ts`/`src/**/*.spec.ts`，`tests/` 天然不被 vitest 命中，两套 runner 互不干扰。

## 2. 用例 ID 规则

- 工作项级：沿用 PLAN §13.3 的 `M7-NN`（WP）与 `M7-AC-NNN`（验收）。
- 测试用例编号：`M7-<WP>-<NN>`，例：`M7-07-01` 表示视觉回归体系第 1 条用例。
- 每条 `verified` 断言必须能在对应 conformance registry 里指到**真实存在**的证据路径（复刻 `src/extension/conformance/types.ts:47-48` 的 `evidence` 语义）。

## 3. `describe` / `it` 约定

标题模板（既有事实约定，322 处 describe 已大量遵循）：

```
describe('M7-<WP> <主题> (GAQ-<xx>-<yy> §<z>, M7-AC-0nn)', ...)
  it('<可观测断言，不用文案>', ...)
```

既有先例（真实）：
- `src/adapter/contract-suite.test.ts` → `describe('M6-…')` 带 GAQ/AC 引用
- `src/renderer/conformance/canvas2d.conformance.test.ts:164` → `describe('Canvas2D conformance (M3-11)')`
- `src/pipeline/stages.test.ts` → `describe('Six-layer Stage contract (M1-AC-004)')`

## 4. 分阶段强制执行（避免判红存量）

- **存量（M0～M6 已交付的 src 测试）**：仅 observe 清单——命名不合规**不改、不判红**（如 `describe('Seed')`、`describe('hash — stableStringify')` 等历史标题保留）。硬改会让 `npm run test` 当场全线红，正是本轮最大回归面。
- **增量（M7 起新建文件）**：新 `describe` 标题**应**匹配 §3 模板；该约束在 M7-11 随自动化门禁一起机器化（届时以「仅对登记在 case-registry 的 M7 新文件施加硬断言」的方式落地，本 round 不新增校验器以免治理自我繁殖）。
