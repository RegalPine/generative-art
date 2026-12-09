# E-2 依赖图与循环检测（M0-02 / T0-10）

- 日期：2026-12-09
- 采集器（可复现）：`evidence/tools/scan-dependencies.mjs` → `evidence/E-2/derived/dependency-graph.json`
- 工具口径：计划 E-2 首选 `npx --no-install madge --circular --extensions ts src/`。
  实测 **madge 未安装**（`npx` 报 `canceled due to missing packages`），且计划禁止为 M0
  新增 devDependency → 按计划授权执行备选路径：**自研静态扫描 + file:line 逐条取证**。
- 图定义：节点 = `src/<top-dir>`（`src/*.ts` 归入虚拟节点 `.`）；
  边 = 至少一条跨目录 `from '...'` 解析命中该目录；**同目录内引用不计**（对分层治理无意义）。

## 实测规模

| 项                                   | 值                                                     |
| ------------------------------------ | ------------------------------------------------------ |
| 生产文件 / 行数                      | 106 / 16,408                                           |
| 有出边的节点数                       | 16（`worker`、`performance` 无跨目录出边，故不在其中） |
| **唯一跨目录边**                     | **48**                                                 |
| 跨目录 import 语句总数（按出现次数） | **202**                                                |
| 双向环（2-节点）                     | **2**                                                  |
| 本质 3-节点环                        | **6**                                                  |

## ⚠️ 计划前提被证伪（重要，须进入 ADR-IMP-009 输入）

计划 E-2 写：「类型层本身无环（已核实：`geometry/types` 叶 ← `field`/`motion` ← `composition` ← `preset`；
`material`/`renderer`/`core` 的 types 均为叶）」。

该结论**仅对纯 `types.ts` 子图成立**。推广到目录级（含运行时模块）后：目录级存在
**2 个双向环 + 6 个本质 3-节点环**。M0 的架构结论不能引用「无环」这一表述。

## 双向环（2-节点，一手 file:line）

| 环                | 正向边                                                                                                                                           | 反向边                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `core ↔ geometry` | `geometry/curve.ts:10`、`geometry/ribbon.ts:9`、`geometry/sampling.ts:9` → `../core/math`；`geometry/generator.ts:8` → `../core/seed`（共 4 处） | `core/math.ts:5` → `../geometry/types`；`core/runtime.ts:16` → `../geometry/types`；`core/runtime.ts:20` → `../geometry/math-curves`（共 3 处） |
| `core ↔ scene`    | `scene/math-scene-builders.ts:7` → `../core/types`                                                                                               | `core/runtime.ts:74` → `../scene/math-scene-builders`                                                                                           |

`core ↔ geometry` 是本仓库**唯一的运行时函数级双向依赖**（`geometry` 调 `core/math` 的实际函数，
不只是类型）→ GAQ-00-01 §5.1 依赖方向的最严重违反，登记 **GAP-049**。

**根因**：`core` 同时承担两种角色 —— 「主干 Runtime」与「共享数学原语（`math.ts` / `seed.ts`）」。
`core/math.ts` 依赖 `geometry/types`，而 `geometry/*` 又依赖 `core/math` → 结构上必然成环。
解法是把 `math` / `seed` 下沉到 `geometry` 或独立 `foundation` 层 → 属 **ADR-IMP-009（六层定义）**
的核心决策输入。

## 本质 3-节点环（6 条）

```
core        → renderer   → geometry    → core
core        → renderer   → material    → core
core        → preset     → geometry    → core
core        → preset     → material    → core
core        → scene      → geometry    → core
composition → core       → preset      → composition
```

（第 6 条由 `preset/types.ts:9` → `../composition/types` 闭合；`composition → core` 见
`composition/advanced.ts:8` 等 5 处。）

> 早期草稿曾报告「18 条 3-节点环」—— 那是**按起点枚举的环路遍历数**（同一环被计 3 次）。
> 本文件以去重后的 **6 条**为准；`evidence/E-2/derived/dependency-graph.json` 的 `threeNodeCycles`
> 保留全部遍历并标注 `canonical`，可双向核对。

## 完整边表（48 条，按字典序）

| 边                         | 出现次数 | 证据（前 3 处 file:line）                                                                       |
| -------------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `.` → `adapter`            | 10       | `src/auto.ts:14`, `src/auto.ts:15`, `src/index.ts:191`                                          |
| `.` → `composition`        | 7        | `src/index.ts:74`, `src/index.ts:78`, `src/index.ts:79`                                         |
| `.` → `core`               | 10       | `src/index.ts:2`, `src/index.ts:3`, `src/index.ts:4`                                            |
| `.` → `css`                | 3        | `src/index.ts:180`, `src/index.ts:181`, `src/index.ts:182`                                      |
| `.` → `field`              | 8        | `src/index.ts:48`, `src/index.ts:49`, `src/index.ts:50`                                         |
| `.` → `geometry`           | 12       | `src/index.ts:28`, `src/index.ts:32`, `src/index.ts:33`                                         |
| `.` → `marketplace`        | 2        | `src/index.ts:247`, `src/index.ts:251`                                                          |
| `.` → `material`           | 10       | `src/index.ts:117`, `src/index.ts:120`, `src/index.ts:121`                                      |
| `.` → `motion`             | 4        | `src/index.ts:101`, `src/index.ts:105`, `src/index.ts:110`                                      |
| `.` → `performance`        | 10       | `src/index.ts:201`, `src/index.ts:202`, `src/index.ts:203`                                      |
| `.` → `plugin`             | 4        | `src/index.ts:185`, `src/index.ts:186`, `src/index.ts:187`                                      |
| `.` → `preset`             | 12       | `src/index.ts:158`, `src/index.ts:159`, `src/index.ts:160`                                      |
| `.` → `renderer`           | 16       | `src/index.ts:144`, `src/index.ts:145`, `src/index.ts:146`                                      |
| `.` → `tools`              | 4        | `src/index.ts:241`, `src/index.ts:242`, `src/index.ts:243`                                      |
| `.` → `worker`             | 6        | `src/index.ts:213`, `src/index.ts:214`, `src/index.ts:215`                                      |
| `adapter` → `core`         | 8        | `src/adapter/auto/index.ts:15`, `src/adapter/auto/index.ts:16`, `src/adapter/react/index.ts:16` |
| `adapter` → `css`          | 1        | `src/adapter/auto/index.ts:17`                                                                  |
| `benchmarks` → `core`      | 1        | `src/benchmarks/render-path.bench.ts:32`                                                        |
| `benchmarks` → `renderer`  | 2        | `src/benchmarks/render-path.bench.ts:33`, `:34`                                                 |
| `composition` → `core`     | 5        | `src/composition/advanced.ts:8`, `src/composition/composition.ts:11`, `:12`                     |
| `composition` → `field`    | 2        | `src/composition/distribution.ts:15`, `src/composition/types.ts:9`                              |
| `composition` → `geometry` | 5        | `src/composition/advanced.ts:7`, `src/composition/composition.ts:10`, `:14`                     |
| `core` → `geometry`        | 3        | `src/core/math.ts:5`, `src/core/runtime.ts:16`, `:20`                                           |
| `core` → `preset`          | 1        | `src/core/runtime.ts:15`                                                                        |
| `core` → `renderer`        | 2        | `src/core/runtime.ts:13`, `:14`                                                                 |
| `core` → `scene`           | 1        | `src/core/runtime.ts:74`                                                                        |
| `css` → `core`             | 2        | `src/css/parser.ts:12`, `src/css/responsive.ts:7`                                               |
| `field` → `core`           | 3        | `src/field/advanced.ts:17`, `src/field/fields.ts:23`, `src/field/operations.ts:18`              |
| `field` → `geometry`       | 4        | `src/field/advanced.ts:7`, `src/field/fields.ts:13`, `:16`                                      |
| `geometry` → `core`        | 4        | `src/geometry/curve.ts:10`, `src/geometry/generator.ts:8`, `src/geometry/ribbon.ts:9`           |
| `marketplace` → `preset`   | 2        | `src/marketplace/index.ts:11`, `:12`                                                            |
| `material` → `core`        | 1        | `src/material/effects.ts:8`                                                                     |
| `material` → `geometry`    | 1        | `src/material/effects.ts:7`                                                                     |
| `motion` → `field`         | 1        | `src/motion/motions.ts:15`                                                                      |
| `motion` → `geometry`      | 3        | `src/motion/additional.ts:14`, `src/motion/motions.ts:14`, `src/motion/types.ts:8`              |
| `plugin` → `geometry`      | 2        | `src/plugin/registry.ts:6`, `src/plugin/types.ts:8`                                             |
| `plugin` → `preset`        | 5        | `src/plugin/register.ts:8`, `:9`, `src/plugin/registry.ts:7`                                    |
| `preset` → `composition`   | 1        | `src/preset/types.ts:9`                                                                         |
| `preset` → `geometry`      | 1        | `src/preset/types.ts:8`                                                                         |
| `preset` → `material`      | 1        | `src/preset/types.ts:11`                                                                        |
| `preset` → `motion`        | 1        | `src/preset/types.ts:10`                                                                        |
| `preset` → `renderer`      | 1        | `src/preset/negotiation.ts:6`                                                                   |
| `renderer` → `geometry`    | 6        | `src/renderer/canvas2d.ts:11`, `src/renderer/webgl.ts:27`, `:28`                                |
| `renderer` → `material`    | 6        | `src/renderer/canvas2d.ts:21`, `:22`, `src/renderer/webgl.ts:29`                                |
| `scene` → `core`           | 1        | `src/scene/math-scene-builders.ts:7`                                                            |
| `scene` → `geometry`       | 2        | `src/scene/math-scene-builders.ts:8`, `:62`                                                     |
| `tools` → `performance`    | 2        | `src/tools/perf-panel/index.ts:8`, `:9`                                                         |
| `tools` → `preset`         | 3        | `src/tools/preset-validator/index.ts:7`, `:8`, `:9`                                             |

> `src/index.ts:32` / `:33` 是**经 `geometry/index.ts` barrel** 的引用（见 E-1 barrel 实况）。

## mermaid 目录级图

```mermaid
graph TD
  root["src/index.ts + src/auto.ts"] --> core & geometry & renderer & preset & scene & adapter
  core --> renderer & preset & scene & geometry
  scene --> core & geometry
  geometry --> core
  composition --> core & field & geometry
  field --> core & geometry
  material --> core & geometry
  motion --> field & geometry
  css --> core
  adapter --> core & css
  preset --> composition & geometry & material & motion & renderer
  renderer --> geometry & material
  plugin --> geometry & preset
  tools --> performance & preset
  marketplace --> preset
  benchmarks --> core & renderer
  classDef cycle fill:#fbb,stroke:#c00;
  class core,geometry,scene cycle;
```

红色三节点构成双向环。`worker/`、`performance/` 无跨目录出边（仅目录内互引），故未画入。

## 计划要求项的对账

| 计划 E-2 断言                                        | 实测                              | 结论                               |
| ---------------------------------------------------- | --------------------------------- | ---------------------------------- |
| `scene/math-scene-builders.ts:7` → `core/types`      | 命中（同一行）                    | ✅ 证实                            |
| `css/parser.ts` + `css/responsive.ts` → `core/types` | `parser.ts:12`、`responsive.ts:7` | ✅ 证实                            |
| `renderer/canvas2d.ts:21` → `material/resolver`      | 命中                              | ✅ 证实，**且范围更大**            |
| 「类型层无环」                                       | 目录级 2 双向环 + 6 三节点环      | ❌ **证伪**（仅纯 types 子图成立） |
| 使用 madge                                           | 未安装                            | ⚠️ 按计划授权改用自研扫描          |

`renderer → material` 实测 **6 条边**（计划只记 1 条）：
`canvas2d.ts:21`（`resolver`，**运行时函数**）、`canvas2d.ts:22`、`webgl.ts:29`、
`webgl/blend.ts:5`、`webgpu.ts:29`、`webgpu/material.ts:5`（后 5 条为 types）。
M3 解除 Renderer↔Material 耦合时须一并处理。

违规明细与守卫覆盖状态见 → `dependency-violations.md`
