# C 阶段护栏新增报告（C-1 / C-3 / C-4 / C-5）

- 日期：2026-12-09
- PR：PR-6（additive 护栏，`git revert` 单提交即可完全回退）
- 计划依据：`docs/plans/M0_基线与治理落地.md` §阶段 C
- 基线对比四项（相对 A-3～A-6 基线）：

| 项 | 基线（A 阶段） | B 阶段后 | C 阶段后 | 变化 |
|---|---|---|---|---|
| `npm run typecheck` 错误数 | 0 | 0 | **0** | 无变化（`tsconfig.json` 一字未改） |
| `npm run typecheck:test` 错误数 | 命令不存在 | 命令不存在 | **0** | 新增命令 |
| `npm run lint` | 75 error / 6 warning | 0 error / 6 warning | **0 error / 9 warning** | +3 warning（GAP-036 既有违规被新守卫显式化） |
| `npm run test` | 5 files / 98 tests | 7 files / 107 tests | **8 files / 116 tests** | +1 file / +9 tests |
| `npm run build` 产物数 | 12 | 14（B-2 引入 dts chunk，GAP-042） | **14** | 无变化 |

---

## C-1 公开导出面快照（T0-24）

- 文件：新增 `src/public-api.snapshot.test.ts`（4 用例）
- 快照由 `npx vitest run src/public-api.snapshot.test.ts -u` **从真实输出生成**，非手写。

| 导出面 | 枚举方式 | 数量 |
|---|---|---|
| 值导出（runtime） | `Object.keys(await import('./index'))` | **232** |
| 声明导出（含 type-only） | TS Compiler API `getExportsAndPropertiesOfModule` | **376** |
| type-only 差 | 声明面 − 值面 | **144**（≈ 38%） |

三方交叉一致：`src/index.ts`（376）↔ `dist/index.d.ts`（A-6 实测 376，零差异）↔ TS AST（376）。
满足 GAQ-13-04 §20.13「禁止只生成 API 文档而不验证实际导出」。

### 根入口在 node 下加载成功（README SSR 声明的部分证实）

`import * as api from './index'` 在 `environment: 'node'`（无 `document`/`window`）下**加载成功**，
232 个值导出全部可枚举 → README 的 SSR 安全声明在**模块加载维度**成立（证据等级 E3）。
但这**不覆盖调用维度** —— 见 GAP-041（`autoInit()` 在无 document 环境抛 `ReferenceError`）。

### 计划 R-13 未触发

R-13 预测「C-1 快照测试可能在 node 下 import 失败」。实测未失败，无需退化为只对 `dist/index.js` 快照。

---

## C-3 Preset 事实基线（T0-22）

- 文件：新增 `src/preset/preset-baseline.test.ts`（9 用例，3 个 describe）

### 断言与实测

| # | 断言 | 结果 |
|---|---|---|
| ① | `BUILT_IN_PRESETS.length === 60` | Passed |
| ② | 60 个 id 互不重复 | Passed |
| ③ | `presetRegistry.list()` 集合 == `BUILT_IN_PRESETS` id 集合 | Passed |
| ④ | id 集合 == `runtime.ts:185` 的 `switch` 分支集合（**双向**：无孤儿 preset、无死 case） | Passed |
| ⑤ | `listPresets()`（公开 API）与 `presetRegistry.list()` 同源 | Passed |
| ⑥ | 每个 id 的 `getPreset()` 可达、`version` 为 semver、`geometry` 与 `metadata.name` 存在 | Passed |

断言 ④ 是**一手实测新证据**（计划仅记为「静态交叉验证已确认当前为 0/0」）：

```
grep -o "case '[^']*'" src/core/runtime.ts      → 60 项
grep -o "id: '[^']*'" src/preset/built-in.ts    → 60 项
comm -3（对称差集）                              → 空
```

两侧列表保持为**两份独立字面量**（尽管当前内容相同）——合并成一份会使交叉校验退化为同义反复。
本护栏针对 RSK-IMP-019（三处同步、漏改无编译错误）。

### `validatePreset()` 现状（记录，不修 —— 计划 C-3 明确禁止在 M0 改 preset 数据）

用一次性 probe 实测 60 个 preset（probe 文件已删除，未进版本库）：

```
total: 60 | invalid: 0 | errors: 0 | warnings: 52
warning 分布: [ [ "geometry.type", 52 ] ]   100% 同源
样例: "Unknown geometry type: lissajous"
```

**结论修正计划的假设**：不存在「精简 Schema 报 error」的 Known Defect，全部 60 个 preset
在 `validatePreset()` 下 `valid === true`。52 条 warning 全部源于 `validation.ts:81-85` 的
12 项通用几何类型白名单（`point/line/curve/polyline/bezier/spline/circle/wave/ribbon/arc/polygon/mesh`）
不含 52 个专业曲线类型（`lissajous`/`rose`/`hilbert`…）。

同时证实 **E-3 差异表 #11** 并给出量化数据：`validatePreset()` 在 `registry.ts:66-68`
的自动注册循环中**从未被调用**，且白名单 12 项 vs 60 个 preset → 52 个 preset 若走校验会得 warning。
登记为 **GAP-044**（Medium，M1）：白名单与 `math-scene-builders.ts` 的实际类型集合漂移，
注册路径未调用校验。

---

## C-4 `typecheck:test` 独立配置（GAP-027）

- 文件：新增 `tsconfig.test.json`；`package.json` scripts 新增 `"typecheck:test"`
- **`tsconfig.json` 一字未改** → 现有 `npm run typecheck` 行为 100% 不变（实测仍 exit 0）
- `tsconfig.test.json` 用 `extends`，仅把 `exclude` 收窄到 `["node_modules", "dist"]`
  （解除 `**/*.test.ts` / `**/*.spec.ts` 排除）并把 `types` 扩为 `["@webgpu/types", "vitest/globals"]`

### GAP-027 量化数据（本命令的核心产出）

首次把全部测试文件纳入类型检查：

```
npm run typecheck:test  →  exit 0，0 error
```

**既有 1,104 行测试代码零类型错误。** 未触发计划 R-08 的「错误数 > 20 → 推迟 M1」分支：
GAP-027 的实际债务量级为 **0**（类型正确性维度），其残余风险仅在
「`.eslintrc.json` 对测试文件 `project: null` → 无类型感知 lint」这一半。

### 过程中的自我纠错（重要）

C-4 首跑报 **6 个 error，全部来自本轮新增的 `src/public-api.snapshot.test.ts`**，
而非既有测试：

| 错误 | 根因 |
|---|---|
| `TS2307: Cannot find module 'node:path'` | 仓库**未安装 `@types/node`**（生产代码是纯浏览器库，`tsconfig.json:7` 已用 `types` 显式限制自动引入） |
| `TS2304: Cannot find name '__dirname'` | 同上 |
| `TS2339: Property 'symbol' does not exist on type 'SourceFile'` | `SourceFile.symbol` 在 TS 5.9 公开 `.d.ts` 中未声明（内部 API） |
| `TS2339: Property 'getExportsAndPropertiesOfModule' does not exist on type 'TypeChecker'` | 同上；公开 d.ts 只有 `getSymbolAtLocation` / `getMergedSymbol` |
| `TS7006` × 2 | 上述 `any` 传播 |

处置原则：**这是我引入的回归，必须自己修干净**，否则污染 GAP-027 的量化数据。
且**不引入 `@types/node`**（M0 禁止新增 devDependency）、**不放宽 `types`**。
改法：

1. `node:path` / `__dirname` → `new URL('index.ts', import.meta.url).pathname`（DOM + ES2020 lib 已提供）
2. `sourceFile.symbol` → `checker.getSymbolAtLocation(sourceFile)`（公开 API）
3. `getExportsAndPropertiesOfModule` → 用最小结构化接口 `ExportsAwareChecker` 显式建模后
   `as unknown as` 转型（不用 `any`）

按 GAQ-12-03 §6 保留失败记录：原始 6 条错误日志归档于 `09-typecheck-test-first-run.log`（修复后输出见 `09-typecheck-test-clean.log`）。

---

## C-5 ESLint 依赖方向守卫（GAQ-00-01 §5.1）

- 文件：`.eslintrc.json` 的 `overrides` 追加两条（`no-restricted-imports`）
- 未引入 `dependency-cruiser` / `Nx` 等新工具（计划硬约束）

### 配置与理由（eslintrc 是 JSON，无法写注释，理由记于此）

| override | 覆盖目录 | 级别 | 理由 |
|---|---|---|---|
| 1 | `src/geometry/**`、`src/field/**`、`src/material/**` | **error** | 已核实当前 0 违规 → 可直接设 error，任何新增反向依赖立即失败 |
| 2 | `src/scene/**`、`src/css/**` | **warn** | 当前已有 3 处违规（GAP-036）；设 error 会把 lint error 基线从 0 抬起，与「每个提交附基线对比」冲突。M1/M2 迁移后升级为 error（计划 R-16 回退路径） |

受禁 pattern 8 项：`**/core/runtime`、`**/core/types`、`**/renderer/{canvas2d,webgl,webgpu,offscreen,compositing,postprocess}`。

### 验证（计划要求 `npx eslint src/geometry src/field src/material` exit 0）

```
npx eslint src/geometry src/field src/material  →  exit 0        ✅ 计划验证条件满足
```

**正向验证（守卫非空转）** —— 全量 lint 恰好命中 3 条已知违规，与计划 E-2 的清单逐条对应：

```
src/scene/math-scene-builders.ts   7:1  warning  '../core/types' import is restricted
src/css/parser.ts                 12:1  warning  '../core/types' import is restricted
src/css/responsive.ts              7:1  warning  '../core/types' import is restricted
```

**反向验证（守卫真能拦截 error）** —— 临时新建 `src/geometry/__direction-probe.ts`
（`import type { Scene } from '../core/types'`）：

```
1:1  error  '../core/types' import is restricted from being used by a pattern  no-restricted-imports
✖ 1 problem (1 error, 0 warnings)
```

探针文件已删除，未进版本库。

### 过程中的两次配置失败（GAQ-12-03 §6 保留记录）

| 尝试 | 结果 |
|---|---|
| override 内加 `"//"` 键写说明 | `Unexpected top-level property "overrides[1].//"` — eslintrc schema 拒绝未知键 |
| 改用 `"description"` | `Unexpected top-level property "overrides[1].description"` — 同样被拒（ESLint 8.57 eslintrc 不支持） |

最终配置内不写理由，全部记于本文件。**教训**：eslintrc override 块只接受
`files/excludedFiles/rules/parserOptions/processor/plugins/env/globals`，无注释槽位。

### 未覆盖项（登记）

`renderer/canvas2d.ts:21` 从 `material/resolver` import 运行时函数（Renderer ↔ Material 双向耦合）
不在上述 pattern 集合内 → 归 **GAP-036** 子项 #4，M3 解除。M0 不为其加守卫，
因为 `renderer → material` 方向本身是 M3 Renderer Contract 待定义的目标架构，
过早固化 pattern 会锁定未定决策。

---

## 本阶段新增/更新 GAP

| ID | 内容 | 严重性 | 目标 |
|---|---|---|---|
| GAP-044 | `validatePreset()` 几何类型白名单（12 项）与 60 个 preset 实际类型集合漂移 → 52 条 `Unknown geometry type` warning；且注册路径（`registry.ts:66-68`）从不调用校验 | Medium | M1 |
| GAP-027（更新） | 量化数据落定：既有测试纳入 typecheck 后 **0 error**；残余债务仅为测试文件的类型感知 lint 缺失 | Medium（原 High 下调） | M1 |
