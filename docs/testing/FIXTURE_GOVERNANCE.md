# M7-01 · Fixture 治理与测试数据版本（Fixture Governance）

M7-01「Fixture 治理」「测试数据版本」子项。依据 GAQ-09-01 §7（`docs/writing-block (62).md`）
与 GAQ-12-03 §20（Golden Image 审批）。**本轮只登记与立约，不重构既有 fixture**——
`src/benchmarks/fixtures.ts:292`、`src/preset/preset-baseline.test.ts` 是 M6 自证的行号锚，
插删行会打红 `src/extension/m6.conformance.test.ts:332-354`。

## 1. Fixture 分类（GAQ-09-01 §7.1）

| 类别 | 含义 | 现有资产（真实路径） |
| --- | --- | --- |
| Minimal | 最小可运行输入 | `normalizeSemantic({})`（`src/renderer/conformance/canvas2d.conformance.test.ts:120`） |
| Typical | 代表性正常输入 | `BENCH_SCENARIOS`（`src/benchmarks/fixtures.ts:292`，C0–C5 共 10 场景） |
| Boundary | 边界值 | `src/preset/preset-baseline.test.ts`、`src/evaluation/*.characterization.test.ts` |
| Invalid | 非法/异常路径 | `src/extension/states.test.ts`（非法转移抛 code） |
| Stress | 压力/竞态 | `src/worker/stress.test.ts`、`src/performance/stress.test.ts` |
| Golden | 视觉基准图像 | **缺失** → M7-07 建于 `tests/visual/golden/` |
| Regression | 已知缺陷回归 | `src/pipeline/equivalence.test.ts`（增量↔完整等价） |
| Cross-backend | 跨后端一致 | `src/renderer/conformance/types.ts`（backend × order/style/pixels） |

## 2. Fixture 描述符（GAQ-09-01 §7.2）

`tests/fixtures/` 的每个 fixture 应携带（M7-02 起实现；本轮先立契约）：

```ts
interface TestFixtureDescriptor {
  readonly fixtureId: string          // 例 'canvas2d-flow-smoke'
  readonly fixtureVersion: string     // semver，如 '1.0.0'
  readonly category: keyof typeof FIXTURE_CATEGORIES  // §1 八类之一
  readonly inputHash?: string         // 复用 stableStringify，不引新哈希依赖
  readonly expectedOutputHash?: string
  readonly tags: readonly string[]
  readonly metadata?: Record<string, string>
}
```

- `inputHash` 一律走仓内既有 `stableStringify`（`src/pipeline/hash.ts`，见 `describe('hash — stableStringify')` @ `src/pipeline/pipeline.test.ts:203`），**不新增哈希库**。
- `fixtureId` 全局唯一；`category` 必须 ∈ §1 八类；每条 fixture 的 `evidence`/引用路径必须真实存在（复刻 `src/extension/conformance/types.ts:47-48` 语义）。

## 3. 测试数据版本与确定性（GAQ-09-01 §8.4）

- **Seed 冻结**：所有需确定性的用例用固定种子。既有：`canvas2d.conformance.test.ts:32` `SEED = 1234`；`src/benchmarks/fixtures.ts` 的 LCG `FIXED_SEED`；本轮浏览器 smoke 用固定 seed。
- **时间冻结**：动画依赖注入时钟（`src/performance/perf-clock.ts`）；浏览器侧用一次性 `requestAnimationFrame` 桩在固定 `t=0` 触发单帧（见 `tests/browser/canvas2d.smoke.spec.ts`），避免 rAF 时间戳导致像素不确定。
- **确定性等级不得混淆**（§8.4 五档）：算法一致 / 语义一致 / 数值一致 / 像素一致 / 视觉一致。node 层已证到「语义/调用序列一致」；**像素一致**属 M7-07 Golden，本轮不声明。

## 4. Golden Image 更新审批链（GAQ-12-03 §20，为 M7-07 预留）

- 目录约定：`tests/visual/golden/<backend>/<dpr>/<fixtureId>.png`，索引进 `tests/visual/golden/index.json`（记 `fixtureId + inputHash + 生成环境`）。
- **纪律**：禁止未经审批覆盖 Golden（`vitest -u` / `--update-snapshots` 类操作在视觉层需显式审批记录，原始证据不可覆盖）；禁止改比较阈值掩盖真实回归；阈值变更须在缺陷登记留痕。
- 容差策略与更新审批的机器化归 **M7-07**（实现）与 **M7-11**（门禁），本轮仅立约。
