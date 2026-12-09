# T0-04 / A-5：测试基线

- **执行时间**：2026-12-09
- **证据等级**：**E3**（工具输出实测）
- **关联 WP**：M0-06（测试分层与基线）
- **基线锚点**：`docs/baseline/2026-12-09/01-environment.md`
- **原始产物**：`04-test.log`、`04-test.json`

## 1. 命令与结果

```bash
$ npx vitest run --reporter=verbose --reporter=json \
    --outputFile.json=docs/baseline/2026-12-09/04-test.json
```

| 项 | 值 |
|---|---|
| 退出码 | `0` |
| Test Files | **5 passed (5)** |
| Tests | **98 passed (98)** |
| Test Suites | 37 |
| Skipped | 0 |
| Todo | 0 |
| Flaky | 0 |
| 总耗时 | 375 ms（transform 286 / setup 1 / collect 486 / tests 84 / prepare 328） |
| 结论 | **Passed (E3)** |

## 2. 按状态分列（计划 A-5 要求）

| 状态 | 数量 |
|---|---|
| **Passed** | **98** |
| **Failed** | **0** |
| **Skipped** | 0 |
| **Flaky** | 0（单次运行无重试，未观察到不稳定用例） |

## 3. 按文件分列

| 文件 | 用例数 | 类别 | 累计耗时 |
|---|---|---|---|
| `src/benchmarks/perf.bench.test.ts` | **30** | **墙钟断言（环境敏感）** | 33.0 ms |
| `src/field/field.test.ts` | 19 | 确定性 | — |
| `src/visual-regression.test.ts` | 18 | 确定性（**实为确定性单元测试，非图像比较**） | — |
| `src/geometry/geometry.test.ts` | 17 | 确定性 | — |
| `src/core/core.test.ts` | 14 | 确定性 | — |
| **合计** | **98** | 确定性 68 + 墙钟 30 | 82.0 ms |

> `src/visual-regression.test.ts` 名称暗示视觉回归，但实际内容为「seed / noise / field / distribution / motion / color / preset」的跨模块**确定性**断言，**不含任何图像比较** → B-4 重命名为 `determinism.test.ts`。

## 4. 墙钟断言专项（计划 A-5 强制要求单列）

`src/benchmarks/perf.bench.test.ts` 的 30 条断言全部为「N 次操作 < X ms」形式的墙钟阈值断言，位于**默认 `npm test` 路径内**（`vitest.config.ts:7` `include: ['src/**/*.test.ts', 'src/**/*.spec.ts']`）。

### 4.1 实测耗时与阈值裕度

| # | 断言 | 阈值 | 实测 | 裕度倍数 |
|---|---|---|---|---|
| 1 | Field › CurlField: 5,000 samples | 100 ms | 4.00 ms | 25.0× |
| 2 | Material › OKLab interpolation: 5,000 | 100 ms | 4.00 ms | 25.0× |
| 3 | Field › FractalNoise: 10,000 samples | 200 ms | 3.00 ms | 66.7× |
| 4 | Composition › PoissonDistribution: 500 points | 200 ms | 3.00 ms | 66.7× |
| 5 | Field › SimplexNoise: 10,000 samples | 100 ms | 2.00 ms | 50.0× |
| 6–30 | 其余 25 条 | 5–100 ms | ≤ 2.00 ms | ≥ 2.5× |
| — | **30 条合计** | — | **33.0 ms** | — |

（完整逐条数据见 `04-test.json` 的 `assertionResults[].duration`；测试名含完整阈值文本见 `04-test.log`。）

### 4.2 结论

- **本次运行 30 条墙钟断言全部通过**，无需登记 Known Defect。
- 最小裕度约 **2.5×**，最低绝对耗时 0–2 ms 区间。在本机（Apple Silicon arm64，单进程无并发负载）裕度充足。
- 但**墙钟断言本质上环境敏感**：在 CI 共享 runner、Node 版本差异、并行 job 竞争下裕度可能急剧收窄 → D-5 在 CI 中分离为 `continue-on-error: true` 的独立 job。
- **阈值一字不改**（GAQ-12-03 §20.7「禁止通过修改测试阈值掩盖真实回归」）。
- **不修改 `vitest.config.ts` 的 `include`**（会改变 `npm test` 语义与本报告的 98 这个基线数字）。

## 5. 覆盖范围的关键事实（供 E-1 / E-3 / E-4 使用）

| 事实 | 证据 |
|---|---|
| `vitest.config.ts:6` `environment: 'node'` | 测试运行在 node，无 DOM |
| 5 个测试文件覆盖的模块 | `core` / `field` / `geometry` / `preset`（经 visual-regression） / `composition` / `motion` / `material` / `performance` / `worker(protocol)` / `renderer(postprocess, compositing 工具)` |
| **零覆盖的运行时链路** | `math-curves.ts`（1,469 行）、`math-scene-builders.ts`（817 行）、`runtime.ts`（628 行）、`canvas2d.ts`（368 行）→ 合计 3,282 行**无任何测试保护** |
| `coverage.exclude` 含 `src/**/index.ts` | `vitest.config.ts:12` → 桶文件（承载全部 re-export）被排除，覆盖率数值会虚高 → D-6 登记为 GAP |
| 覆盖率未采集 | 本次未执行 `--coverage`（计划未要求；M7 收口） |

## 6. 后续动作

| 任务 | 动作 |
|---|---|
| B-4 | `visual-regression.test.ts` → `determinism.test.ts`（`git mv`）；`describe('Visual Regression: …')` → `describe('Determinism: …')`；验证 `npm test` 总数仍为 **98** |
| C-1 / C-2 / C-3 | 新增测试后，本报告的 98 必须更新为新基线并注明增量来源 |
| D-5 | CI 中把 `src/benchmarks` 分离为 `continue-on-error` job |
| E-4 | 登记 **GAP-028**（30 条墙钟断言位于默认 `npm test`）、**GAP-029**（真实渲染路径无任何性能测量） |

## 7. 基线对比要求

后续任何 `src/` 改动后必须重新执行 `npx vitest run` 并与本报告比对：

- **98 passed / 0 failed** 为基线；任何 failed 即为回归
- 新增测试用例数必须**逐条注明来源任务 ID**（C-1 / C-2 / C-3 / D-1）
- 30 条墙钟断言的阈值文本必须与本报告 §4.1 **完全一致**（若被修改即为违反 GAQ-12-03 §20.7）
