# B-5 / T0-02：Lint 修复（75 error → 0）—— 零行为变更验证报告

- **执行时间**：2026-12-09
- **证据等级**：**E3**（工具输出实测 + 构建产物哈希归因）
- **关联 WP**：M0-05（TypeScript / Lint / Format 基线）
- **前置**：`03-lint-format-report.md` 确认基线失败（75 error / 6 warning）→ 计划 B-5 的条件执行已触发
- **基线锚点**：`01-environment.md`（Node `v24.13.0` / npm `11.6.2` / lockfile SHA-256 `a7badcca…520b83`）

## 1. 范围决策（**超出 Spec 字面范围，经用户授权**）

计划 B-5 原文只列 `src/core/runtime.ts:17-39`。A-4 实测发现未使用告警分布在 **3 个文件 / 75 个 error**，仅修 `runtime.ts` 无法让 `npm run lint` 通过（G-1 的 CI 门禁必然红灯）。

用户裁决：**扩展修复全部 75 个 error**。

与 ADR-IMP-024 的关系：该 ADR 禁止 M0 修改 `runtime.ts` / `renderer/*` / `scene/*` / `math-curves.ts`，**理由是「59.4% 源码测试不可达，改动无护栏」**。本次改动的性质是**删除死代码 + 重命名未使用形参**，不改变任何控制流、表达式或可观察输出，且用「构建产物差异可完全归因」这一强证据替代测试覆盖提供护栏。因此**在满足 ADR 立法意图（防止无护栏行为变更）的前提下偏离其字面清单**，已如实记录。

## 2. 逐项改动

| # | 文件 | 改动 | 数量 | 行为影响 |
|---|---|---|---|---|
| 1 | `src/core/runtime.ts` | 删除未使用的曲线构造器 import（`createLissajous`…`createQuadraticBezier`），保留实际使用的 `createSmoothCurve` 与 `type ArtCurve` | 19 | 无 —— 这些绑定在 bundle 中已被 tree-shake（产物 0 字节差异） |
| 2 | `src/scene/math-scene-builders.ts` | 删除未使用的 `import type { Point }` | 1 | 无 —— 类型导入不产出代码 |
| 3 | `src/scene/math-scene-builders.ts` | 删除未被任何调用点引用的局部函数 `makeBandLayer`（**31 行**，含前后空行） | 1 | 无 —— 全仓 `grep makeBandLayer` 仅 `runtime.ts` 有同名**独立实现**并被使用；本文件版本零引用，且已被 tree-shake（产物 0 字节差异） |
| 4 | `src/scene/math-scene-builders.ts` | 未使用形参 `basePhase` → `_basePhase`（符合 `.eslintrc.json:15` 的 `argsIgnorePattern: "^_"`） | 51 | 无 —— 全部为**位置实参**调用（`runtime.ts:186-255`），形参名不参与绑定 |
| 5 | `src/geometry/math-curves.ts` | 删除未使用的模块常量 `PHI` 与函数内局部量 `sin2t`、`sinPhi` | 3 | 无 —— 纯值未被读取，已被 tree-shake |

**未使用 `eslint --fix`**（计划 B-5 明确禁止）；逐条人工确认 + 脚本前置断言行内容后精准替换。

### 2.1 保留项（非缺陷）

- `buildLissajousScene`（L105）**实际使用** `basePhase`，未重命名 —— 这是该文件 52 个 builder 中唯一真正消费相位参数的。
- 6 个 warning **一字未改**（`src/tools/preset-validator/index.ts` 5 处 `no-console` + `src/renderer/canvas2d.ts` 1 处 `no-explicit-any`）：`no-console` 是 CLI 工具的预期输出；`any` 属 GAP-023，M3 处理。计划只要求 lint **error** 归零。

## 3. 验证：基线四件套逐项对比

| 检查 | 基线（A-3～A-6） | 修复后 | 结论 |
|---|---|---|---|
| `npm run typecheck` | exit 0，**0 错误** | exit 0，**0 错误** | ✅ 无回归 |
| `npm run lint` | exit 1，**75 error / 6 warning** | exit **0**，**0 error / 6 warning** | ✅ 达成目标，warning 未增减 |
| `npx vitest run` | exit 0，**5 files / 98 tests passed** | exit 0，**5 files / 98 tests passed** | ✅ 用例数与结果完全一致 |
| `npm run build` | exit 0，12 产物 | exit 0，12 产物 | ✅ 通过 |

## 4. 关键证据：产物差异完全归因

修复前后对 `dist/*` 做 SHA-256 比对（`05-build-SHA256-before-b5.txt`）：

| 产物 | 变化 | 归因 |
|---|---|---|
| `index.d.ts` | **不变**（`beaff521…0d8c7d`） | 参数重命名未外溢到公开类型面 —— `buildXScene` 系列**不在 `src/index.ts` 导出面内**（`grep -c buildRoseScene dist/index.d.ts` = 0） |
| `index.d.cts` | **不变**（同上） | 同上 |
| `auto.js` / `auto.cjs` / `auto.d.ts` / `auto.d.cts` / 两份 auto map | **不变** | 未触及 |
| `index.js` | `d3f47be8…ef856a45` → `e4c4665b…e4fc5b91`，**净增 51 字节**（282,614 → 282,665） | 见下 |
| `index.cjs` | `0aa1a87d…8e5e65a` → `d578e518…fd61d25`，**净增 51 字节**（288,733 → 288,784） | 见下 |
| `index.js.map` / `index.cjs.map` | 变化 | sourcemap 内嵌 `sourcesContent`，源文件文本变化必然导致 map 变化，**非行为差异** |

**51 字节的完整归因**：

```
dist/index.js 中 `_basePhase` 出现次数 = 51
净增字节 = 282665 - 282614 = 51
51 === 51 → true
```

即：唯一存活到产物里的差异是 **51 处标识符各加 1 个下划线前缀**。所有删除项（19 个 import、1 个类型 import、31 行死函数、3 个未使用值）在旧产物中**本就不存在**（已被 esbuild tree-shake），故其删除对产物**零字节影响** —— 反向印证它们确为死代码。

**结论：本次修复为可证明的零运行时行为变更。**

## 5. 附带发现：**新增 GAP-040（High）—— 51/60 个 preset 与 seed 完全无关**

调查 lint 报错根因时发现：`basePhase` 之所以「未使用」，不是笔误而是**这些 builder 从未实现任何随机性**。

证据链：

1. `src/core/runtime.ts:183`：`const basePhase = seed.range(0, TAU)` —— 由 PRNG 生成，随 seed 变化；
2. `runtime.ts:186-255`：60 分支 `switch` 把 `basePhase` **传给全部** builder；
3. `src/scene/math-scene-builders.ts`：`grep 'Math.random|createRng|rng|seed'` → **0 命中**，文件内不存在任何随机源；
4. 52 个导出 builder 中，**仅 `buildLissajousScene` 读取**该参数，其余 **51 个直接忽略**（形参在函数体内零引用）；
5. 样例（L119-128）：`buildRoseScene` 全部常量为硬编码字面量 `kValues = [3,4,5,6,7,8]`、`0.35 - i * 0.02`、`hsl(320 + i * 15, …)`。

**影响**：这 51 个 preset 在**任意 seed 下产出逐帧相同的几何、颜色与层级** → 「生成式」退化为「固定图形」。`seed` 仅对 `runtime.ts` 内的 7 个局部 builder（`flow` / `aurora` / `wave` / `ribbon` / `mesh` / `atmosphere` / `default`）生效。

同时说明既有 `visual-regression.test.ts` 的确定性断言对这 51 个 preset **恒真**，不具备区分力。

**M0 不修**：修复意味着改变 51 个 preset 的公共可观察输出，直接违反 ADR-IMP-024 与计划「零运行时行为变更」核心取舍。归入 **M1/M2**（与 Semantic Pipeline 重建同批）。

## 6. 回退

单次提交，`git revert <sha>` 即可完整回退；`dist/` 为 gitignored 产物，回退后重新 `npm run build` 即恢复。
