# T0-03 / A-4：Lint + Format 基线

- **执行时间**：2026-12-09
- **证据等级**：**E3**（工具输出实测）
- **关联 WP**：M0-05（TypeScript / Lint / Format 基线）
- **基线锚点**：`docs/baseline/2026-12-09/01-environment.md`
- **原始日志**：`03-lint.log`、`03-format.log`

## 1. 结论速览

| 检查 | 退出码 | 结果 | 结论 |
|---|---|---|---|
| `npm run lint` | `1` | **75 errors / 6 warnings** | **Failed (E3)** |
| `npm run format:check` | `1` | **62 个文件**格式不符 | **Failed (E3)** |

## 2. Lint：错误分布

| 文件 | 规则 | 数量 | 级别 |
|---|---|---|---|
| `src/scene/math-scene-builders.ts` | `@typescript-eslint/no-unused-vars` | **53** | error |
| `src/core/runtime.ts` | `@typescript-eslint/no-unused-vars` | **19** | error |
| `src/geometry/math-curves.ts` | `@typescript-eslint/no-unused-vars` | **3** | error |
| `src/tools/preset-validator/index.ts` | `no-console` | 5 | warning |
| `src/renderer/canvas2d.ts` | `@typescript-eslint/no-explicit-any` | 1 | warning |
| **合计** | | **75 error / 6 warning** | |

### 2.1 错误子分类

| 子类 | 数量 | 位置 | 说明 |
|---|---|---|---|
| 未使用 **import**（曲线构造器） | 19 | `src/core/runtime.ts:18-36` | `createLissajous` / `createRose` / `createLogSpiral` / `createArchimedeanSpiral` / `createCycloid` / `createCardioid` / `createAstroid` / `createAMWave` / `createFMWave` / `createMoire` / `createFourier` / `createGaussian` / `createSinc` / `createCatenary` / `createKoch` / `createDragon` / `createHilbert` / `createCubicBezier` / `createQuadraticBezier` |
| 未使用 **import** | 1 | `src/scene/math-scene-builders.ts:8:15` | `Point` |
| 未使用 **局部函数** | 1 | `src/scene/math-scene-builders.ts:101:10` | `makeBandLayer` |
| 未使用 **函数参数** | 51 | `src/scene/math-scene-builders.ts:151-805` | 全部为 `basePhase`（各 preset builder 的相位基准参数） |
| 未使用 **模块常量** | 1 | `src/geometry/math-curves.ts:11:7` | `PHI` |
| 未使用 **局部变量** | 2 | `src/geometry/math-curves.ts:1073:11` / `1142:11` | `sin2t`、`sinPhi` |

### 2.2 `no-unused-vars` 配置（`.eslintrc.json:15`）

```json
"@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }]
```

`argsIgnorePattern: "^_"` 意味着**未使用参数只需改名为 `_basePhase` 即可消除错误**，无需删除参数、无需改变函数签名形状。

## 3. Format：`format:check` 失败文件（62 个）

```
src/benchmarks/*  src/core/*  src/field/*  src/geometry/*  src/material/*
src/motion/*  src/preset/*  src/renderer/*（含 webgl/ webgpu/ 子目录）
src/scene/math-scene-builders.ts  src/tools/*  src/visual-regression.test.ts
src/worker/*
```

完整清单见 `03-format.log`。Prettier 配置 `printWidth: 100`。

## 4. 预测 vs 实际对照（A-4 要求）

| 项 | 计划中的预测（E2） | 实际（E3） | 判定 |
|---|---|---|---|
| `npm run lint` 失败 | 是 | 是 | ✅ 预测正确 |
| 失败根因 = `runtime.ts:17-39` 未使用导入 | 是 | **部分正确** | ⚠️ 实际 `runtime.ts` 有 19 个 error（与预测一致），但**另有 56 个 error 位于计划未预见的 2 个文件** |
| 错误总数 | 未预测 | 75 error / 6 warning | — |
| `format:check` 因超 `printWidth: 100` 失败 | 是 | 是（62 文件） | ✅ 预测正确 |

### 4.1 计划未预见的新增发现（**需决策**）

计划 B-5 的修复范围仅声明 `src/core/runtime.ts:17-39`（19 个 error），而实际 lint 失败还包含：

| 文件 | error 数 | 与计划的关系 |
|---|---|---|
| `src/scene/math-scene-builders.ts` | 53 | **计划未覆盖**；且位于 ADR-IMP-024 / R-04 的「M0 禁止修改」清单（`scene/*` 零覆盖区域） |
| `src/geometry/math-curves.ts` | 3 | **计划未覆盖**；同样位于 R-04 禁止修改清单 |

**这意味着仅执行 B-5（修 `runtime.ts`）后 `npm run lint` 仍将失败（剩余 56 error）**，CI 无法包含 `lint` 步骤。详见 `docs/baseline/2026-12-09/06-open-decisions.md`。

## 5. 与 M0 出口条件的关系

PLAN §6.7 的 M0 出口条件第 4 条只要求「**构建、类型检查、测试**基线可重复执行并有归档证据」，**未要求 lint 通过**。

G0 通过条件（PLAN §6.5 / GAQ-12-03 §8.2）为：「工程现状有可追溯记录；构建与测试基线已建立（**无法运行项有明确记录**）；主要架构问题已识别；高风险问题有处理计划；M1 必要输入已准备完成」。

因此 lint 失败可作为 **Known Defect / GAP** 登记后进入 `Passed with Conditions`，但 **G-1 的 CI 不得在 lint 未通过时加入 `npm run lint` 步骤**（否则首跑必红，与 B-6 对 `format:check` 的处理原则一致）。

## 6. 禁止事项（复述计划约束）

- **禁止** `eslint --fix` 批量自动修复（B-5）
- **禁止**通过放宽 `.eslintrc.json` 规则（如把 `no-unused-vars` 降为 `warn`、加 `argsIgnorePattern: "*"`）来让 lint 通过 —— 等价于「修改阈值掩盖真实问题」（GAQ-12-03 §20.7 精神）
- **禁止**把格式化与逻辑改动混在同一 commit（B-6）
