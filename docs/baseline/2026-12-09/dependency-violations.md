# E-2 依赖方向违规清单（M0-02 / T0-10，GAQ-00-01 §5.1）

- 日期：2026-12-09
- 输入：`dependency-graph.md`（48 条边 / 202 处引用）、`evidence/E-2/derived/dependency-graph.json`
- **分类维度（本清单的核心，比计划更严格）**：每条违规都区分
  `VALUE`（运行时值导入，影响 bundle 与真实执行图）与 `TYPE`（`import type`，编译期擦除）。
  只有 VALUE 违规才构成运行时循环；TYPE 违规是**架构分层污染**但仍可被打包器消除。
  判定方法：逐条读取 import 语句首词（脚本见 `dependency-graph.md` 附录口径）。

## 违规清单

| #   | 违规边                                                                    | 具体证据                                                                                                                                        | 类别      | 严重性                                  | C-5 守卫状态                                                                         | 目标                 |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------- | ------------------------------------------------------------------------------------ | -------------------- |
| 1   | `geometry → core/math`（**运行时函数**）                                  | `geometry/curve.ts:10`（`pointDistance`）、`geometry/ribbon.ts:9`（`vecPerp, vecNormalize`）、`geometry/sampling.ts:9`（`pointDistance, lerp`） | **VALUE** | **High**                                | ❌ **未覆盖**（pattern 无 `**/core/math`）                                           | M1（随 ADR-IMP-009） |
| 2   | `geometry → core/seed`                                                    | `geometry/generator.ts:8`（`createSeed`）                                                                                                       | **VALUE** | **High**                                | ❌ **未覆盖**（pattern 无 `**/core/seed`）                                           | M1                   |
| 3   | `field → core/math`                                                       | `field/advanced.ts:17`、`field/fields.ts:23`、`field/operations.ts:18`（`vecAdd/vecLength/vecSub/vecScale/vecNormalize/pointDistance`）         | **VALUE** | High                                    | ❌ 未覆盖（`field` 目录受 error 级守卫，但 pattern 不含 `core/math` → **静默通过**） | M1                   |
| 4   | `composition → core/seed`                                                 | `composition/advanced.ts`、`distribution.ts` 等（`createSeed` VALUE + `import type { Seed }`）                                                  | VALUE     | High                                    | ❌ 未覆盖（`composition` 根本不在守卫 `files` 内）                                   | M1                   |
| 5   | `material → core/seed`                                                    | `material/effects.ts:8`（`import type { Seed }`）                                                                                               | TYPE      | Medium                                  | ❌ 未覆盖（pattern 无 `**/core/seed`）                                               | M1                   |
| 6   | `scene → core/types`                                                      | `scene/math-scene-builders.ts:7`（`import type { SceneLayer }`）                                                                                | TYPE      | Medium（计划记 High，已下调）           | ⚠️ **warn，已命中**（lint 输出 1 条）                                                | M2                   |
| 7   | `css → core/types`                                                        | `css/parser.ts:12`、`css/responsive.ts:7`（均 `import type { SemanticArtConfig }`）                                                             | TYPE      | Medium                                  | ⚠️ **warn，已命中**（lint 输出 2 条）                                                | M1                   |
| 8   | `renderer → material/resolver`                                            | `renderer/canvas2d.ts:21`（`blendModeToCompositeOperation`）                                                                                    | **VALUE** | **High**                                | ❌ 未覆盖（`renderer/` 无守卫规则）                                                  | M3                   |
| 9   | `renderer → material/*`（类型）                                           | `canvas2d.ts:22`、`webgl.ts:29`、`webgl/blend.ts:5`、`webgpu.ts:29`、`webgpu/material.ts:5`                                                     | TYPE      | Medium                                  | ❌ 未覆盖                                                                            | M3                   |
| 10  | `preset → renderer/types`                                                 | `preset/negotiation.ts:6`（`import type { RendererCapabilities }`）                                                                             | TYPE      | Medium                                  | ❌ 未覆盖（`preset/` 无守卫规则）                                                    | M3                   |
| 11  | `plugin → preset`、`marketplace → preset`、`tools → {performance,preset}` | `plugin/register.ts:8-9` 等 5 处；`marketplace/index.ts:11-12`；`tools/perf-panel/index.ts:8-9`                                                 | 混合      | Low（未接入运行时，暂不构成执行链问题） | ❌ 未覆盖                                                                            | M6 / M1              |

## 方向合规但需登记的关系（不算违规）

| 边                                                                    | 说明                                                                              |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `core → renderer/canvas2d`（VALUE，`runtime.ts:14`）                  | 主干实例化具体后端，方向正确，但**硬编码**是 GAP-004 的成因                       |
| `core → geometry/{types,math-curves}`                                 | 主干消费下层；其中 `math-curves` 是 VALUE（`createSmoothCurve`，`runtime.ts:20`） |
| `core → scene/math-scene-builders`（VALUE，`runtime.ts:74`）          | 方向正确；与 #6 反向 TYPE 边共同构成 `core ↔ scene` 的**模块图环路**              |
| `core → preset/registry`（VALUE，`runtime.ts:15`）                    | 方向正确                                                                          |
| `adapter → core/runtime`（VALUE）                                     | 外层接入主干，方向正确                                                            |
| `preset/types → {geometry,motion,composition,material}/types`（TYPE） | 数据层聚合各语义层类型，方向可接受                                                |
| `composition → {field,geometry}`、`motion → {field,geometry}`         | 语义层之间的横向依赖，属 GAQ-02 系列待裁决范围（ADR-IMP-009）                     |

## 环路按类别拆分（关键结论）

| 环                | 构成                                                                                   | 是否**运行时**循环                    |
| ----------------- | -------------------------------------------------------------------------------------- | ------------------------------------- |
| `core ↔ geometry` | `geometry → core/{math,seed}` 是 **VALUE**；`core → geometry/math-curves` 是 **VALUE** | ✅ **是**（唯一的真实运行时双向依赖） |
| `core ↔ scene`    | `scene → core/types` 是 **TYPE**（可擦除）；`core → scene` 是 VALUE                    | ❌ 否，仅模块图/类型层环路            |

> 这条区分直接影响 M1/M2 的迁移策略：`core ↔ geometry` 必须靠**移动 `math.ts` / `seed.ts`**
> 才能真正打破；`core ↔ scene` 只需把 `SceneLayer` 类型下移到 `scene/types` 即可消解（成本低得多）。

## C-5 守卫的实际覆盖面评估（诚实记录）

`.eslintrc.json` 的 `no-restricted-imports` pattern 只含 8 个目标：
`core/runtime`、`core/types`、`renderer/{canvas2d,webgl,webgpu,offscreen,compositing,postprocess}`。

| 指标         | 值                                  |
| ------------ | ----------------------------------- |
| 清单违规条目 | 11                                  |
| 被守卫命中   | **3**（#6、#7 + 潜在 error 级同类） |
| **未被覆盖** | **8**（含 4 条 VALUE 级 High 违规） |

→ **守卫不是完备的**。最严重的 `geometry/field/composition → core/math|seed`（#1～#4）完全静默通过。
M0 不扩大 pattern，理由：扩大到 `**/core/*` 会立刻把 `adapter → core/runtime`（合规方向）也判为违规，
需要的是**六层归属定义**而非更多 pattern → 由 **ADR-IMP-009** 裁决后再补守卫（登记 GAP-049 的第二部分）。

## 新增 / 校正 GAP

| ID                  | 内容                                                                                                                                                                                          | 严重性   | 目标                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------- |
| **GAP-049**（校正） | `core` 双角色导致 `core ↔ geometry` **运行时**双向依赖（4 处 VALUE）+ `core ↔ scene` 模块图环路；C-5 pattern 未覆盖 `core/math`/`core/seed` → `geometry`/`field`/`composition` 的违规静默通过 | **High** | M1（前置 ADR-IMP-009） |
| **GAP-052**（新）   | `composition → core/seed`、`field → core/math` 等 VALUE 级下层→主干依赖，且所在目录部分不在守卫 `files` 范围内（`composition`/`preset`/`renderer`/`plugin` 无守卫规则）                       | Medium   | M1（随六层定义补守卫） |
