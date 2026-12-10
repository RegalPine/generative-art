# ADR-IMP-012: Color 独立为语义层（保留 `src/material/color.ts` 文件位置，`src/color/` 作契约所有者并 re-export）

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核）
- Date: 2026-12-10
- Decision Owner: 架构负责人
- Reviewers: Material 负责人、Rendering 负责人
- Decision Type: Architecture（职责切分 + 领域归属）
- Importance: **D1**（跨 Material / Color / Renderer 三方）
- Reversibility: **Moderate**（M0/M1 无代码移动；M1 若新建 `src/color/` 则引入目录，回退需删目录并还原 `index.ts` 导出源）
- Affected Domains: Color Layer、Material Layer、`src/material/color.ts`、`src/renderer/`
- Related Specifications: GAQ-02-05（Color）、GAQ-02-06（Material）、GAQ-01-07
- Related Decisions: **ADR-IMP-009**（父，提供六层框架与目录冻结）、ADR-IMP-010 / 011（兄弟归属）

## 1. Context

ADR-IMP-009 采纳的六层同时包含 **Color** 与 **Material**，而代码里只有一个 `src/material/` 目录，
色彩能力是其内部的一个文件。实测：

- `src/material/` = **7 个文件 / 734 行**（`types` `color` `resolver` `stack` `effects` `blend` `index`）
- `src/material/color.ts` 恰好导出 **8 个符号**：
  `OKLabColor`(:11 type)、`RGBColor`(:18 type)、`parseHexColor`(:25)、`rgbToOKLab`(:51)、
  `okLabToRGB`(:75)、`interpolateOKLab`(:98)、`okLabToCSS`(:115)、`parseCSSColor`(:121)
- 这 8 个符号经 **两条路径** 进入公共导出面：`src/index.ts:120-121` 与 `src/material/index.ts:20-21`
  （即顶层 `import { parseHexColor }` 与 `import { parseHexColor } from 'material'` 同时可用）
- `color.ts` 是全仓少有的**同时被两个测试文件覆盖**的模块：
  `src/determinism.test.ts:10`（`parseHexColor` / `interpolateOKLab` / `parseCSSColor`）与
  `src/benchmarks/perf.bench.test.ts:29`（`parseHexColor` / `interpolateOKLab`，含 10,000 次解析的性能断言）

耦合方向也已实测：`src/renderer/canvas2d.ts:21`
`import { blendModeToCompositeOperation } from '../material/resolver'`，
即 **Renderer 直接依赖 Material 的运行时函数**，而非依赖契约。

## 2. Problem Statement

`material` 目前混合两种正交职责：**色彩选择/空间转换**（OKLab 数学，纯函数、可确定性验证）与
**视觉表现**（填充、描边、混合模式、发光/模糊/颗粒效果）。不切分则：

- **M1-06（Color Layer）无落点**：GAQ-02-05 的 `ColorConfig → ColorResolution` 契约若继续寄生在
  `material/types.ts` 的 `ColorConfig` 上，Color 层的出口条件永远无法独立判定（GAP 记为 Missing）。
- **M3 的 Renderer↔Material 解耦失去前提**：`canvas2d.ts:21` 这类跨层运行时 import 必须在契约
  建立后才能改为依赖抽象；若 Color 与 Material 仍是一个概念，则无法表达「Renderer 只依赖
  Color 解析结果而不依赖 Material 实现」。
- **纯函数资产被拖累**：`color.ts` 的 6 个函数是零依赖纯数学，有确定性测试与性能基线；
  与 `resolver.ts`（有状态解析）同居一个目录，使覆盖率与性能指标无法按层归因。

## 3. Constraints

- **C1 ← ADR-IMP-009 §6 第 3 条**：M0/M1 期间 `src/` 目录名一律不变，**不移动、不重命名文件**。
- **C2**：8 个符号在 C-1 快照（376 符号）内，且 `src/index.ts:120-121` 与
  `src/material/index.ts:20-21` 两条路径都须保持可解析 —— 改文件位置 = 破坏性变更。
- **C3**：`determinism.test.ts:10` 与 `perf.bench.test.ts:29` 都写死了 `./material/color` 相对路径；
  移动文件会强制改动这两个测试（与 ADR-IMP-024 的「M0 不动实际渲染链路」冲突）。
- **C4**：M0 零运行时行为变更（计划 §0 核心取舍）。

## 4. Decision Drivers

- **DD1**：Color 与 Material 是否真的正交（能否独立演进）？
- **DD2**：如何在不移动文件、不改测试的前提下让 M1-06 有落点？
- **DD3**：切分后能否为 M3 的 Renderer↔Material 解耦提供可判定依据？
- **DD4**：既有 8 个符号的导入路径稳定性如何保住？

## 5. Considered Options

- **A. Color 留在 Material 内，不设独立层** → **否决**：① 违反 ADR-IMP-009 已采纳的六层不变量；
  ② `canvas2d.ts:21` 的 Renderer↔Material 耦合在 M3 前无法解除，因为「只取色彩不取材质」
  这一依赖意图无法表达；③ M1-06 无验收落点，GAP（Color Missing）永久挂账。
- **B. 立即把 `material/color.ts` 移动为 `src/color/color.ts`** → **否决**：直接违反 C1/C2/C3 ——
  两条公共导出路径 + 两个测试文件的相对路径都要改，属无护栏破坏性变更，且污染 M0 基线归因。
- **C. Color 归入 Geometry（色彩视为几何属性）** → **否决**：`OKLab` 感知均匀色彩空间与
  插值语义与几何无关，GAQ-02-05 是独立规范，无支撑。
- **D. 逻辑独立 + 物理位置冻结 + 契约所有者分离（选中）**：Color 成为独立语义层，
  M0/M1 **不动 `src/material/color.ts`**；M1 新建 `src/color/` 作为 **契约所有者**，
  实现仍留在原文件并由 `src/color/` **re-export**，从而 8 个符号的两条既有路径均保持稳定。

## 6. Decision

1. **Color 是独立语义层**（对应 GAQ-02-05），不再视为 Material 的子能力。
2. **M0/M1 期间不移动 `src/material/color.ts`**，其 **8 个导出符号的现有两条路径**
   （顶层 `.` 与 `./material`）必须逐字节保持稳定，由 C-1 快照测试守护。
3. **`Material` 语义收窄**为「视觉表现」：填充 / 描边 / 混合模式 / 效果（glow、blur、grain、
   noise、shadow）。`material/types.ts` 的 `ColorConfig` 属 Color 层契约，M1-06 重建时移出或
   重新定义为对 Color 契约的**引用**。
4. **M1-06 建立 `src/color/` 作为契约所有者**：目录内只放 `types.ts`（`ColorConfig` /
   `ColorResolution` 等契约）与对 `../material/color` 的 **re-export**；不得复制实现、
   不得留下两份 OKLab 数学。
5. **`renderer → material` 的运行时耦合登记为待解依赖**（GAP 见 §13）：本 ADR 只确立
   「Color 与 Material 是两个层」这一判据，实际解耦动作归 **M3**，M0/M1 不改 `canvas2d.ts`。

## 7. Rationale

- **正交性有实证**：`color.ts` 的 6 个函数是零依赖纯数学且有确定性 + 性能双重复盖，
  而 `resolver.ts` / `effects.ts` 是有状态或产物相关的表现逻辑 —— 两者变更原因不同，属可分层的定义特征。
- **契约与实现解耦**（与 010/011 同构）：归属通过契约所有权表达即可满足 M1-06 验收，
  无需触碰文件系统 ⇒ 同时满足 C1/C2/C3/C4。
- **re-export 而非搬家**：把「谁是契约所有者」与「代码住在哪」分离，是唯一能同时保住
  8 个符号 × 2 条路径 + 2 个测试文件相对路径的方案；`adapter/auto/index.ts` 的既有做法已证明
  该模式在本仓库可被 `tsup` 正常打包（见 ADR-IMP-022 §6 的同类处置）。
- **为 M3 提供判据**：层边界一旦确立，`canvas2d.ts:21` 就从「同一层内部引用」被正名为
  「跨层依赖」，可被 ESLint 依赖方向守卫（C-5）检出并跟踪。

## 8. Consequences

- 正面：M1-06 获得明确落点与「不得复制实现」的护栏；`color.ts` 的覆盖/性能指标可按层归因；
  Renderer↔Material 耦合从隐性变为可检出的显性违规。
- 负面：**目录名与层名再次不对应**（`color` 契约在 `src/color/`，实现在 `src/material/color.ts`），
  认知负担由 ADR-IMP-009 §10 映射表承担；M1 后 `src/material/` 与 `src/color/` 存在双向引用
  （契约目录 re-export 实现目录），须在 M8-06 一并整理。
- 不改变既有事实：`material/` 734 行、`renderer/` 3,151 行的接入状态与零/低覆盖现状不变。

## 9. Compatibility Impact

**无破坏性变更**。不改代码、不改导出、不改产物：typecheck 0 / typecheck:test 0 /
lint 0 error-14 warning / test 9 files-127 passed / 产物 14 个（全部保持）。

公共面影响面明确为零：`@regalpine/generative-art` 顶层与 `./material` 子路径的 8 个符号
名称、类型、顺序均不变；`./auto`、`exports`、`sideEffects` 不受本 ADR 影响。

## 10. Migration Requirements

- **MR1**：M1-06 建立 `src/color/types.ts` + `src/color/index.ts`（后者仅 re-export
  `../material/color` 的 8 个符号），并在 `src/index.ts` 追加 `src/color` 的契约导出。
- **MR2**：M1-06 必须同步更新 `docs/adr/ADR-IMP-009.md` §10 映射表的 Color 行（从
  「新建 `src/color/` 并 re-export」更新为实际落地状态）。
- **MR3**：`docs/specs/INDEX.md`（F-2）在 GAQ-02-05 行标注「现有实现：`src/material/color.ts`」。
- **MR4**：M8-06 目录统一时，若把实现搬入 `src/color/`，须提供 `src/material/color.ts` 的
  re-export 垫片 + 对 `determinism.test.ts:10`、`perf.bench.test.ts:29` 两处路径的消费者测试。
- **MR5**：`canvas2d.ts:21` 的跨层运行时 import 在 M3 改造前保留原样，但须在 Gap Register
  中作为独立缺口跟踪（不得默认为「同层引用」）。

## 11. Implementation Plan

| 步骤 | 动作                                                            | 阶段      |
| ---- | --------------------------------------------------------------- | --------- |
| 1    | 本 ADR 定稿并登记 `docs/adr/`（F-6）                            | M0 已完成 |
| 2    | `architecture-gaps.md` Color 缺口的 ADR 引用 + 状态转 `planned` | M0（E-6） |
| 3    | `renderer → material` 跨层依赖登记为独立 GAP                    | M0（E-6） |
| 4    | `src/color/` 契约 + re-export 落地                              | M1-06     |
| 5    | `ColorConfig` 从 `material/types.ts` 迁出                       | M1-06     |
| 6    | `canvas2d.ts:21` 改为依赖 Color/Material 契约                   | M3        |
| 7    | 实现位置（M1-06 flow）：`src/color/{types,index,stage}.ts`（types 权威 + index 仅 re-export + `ColorStage`），`src/material/types.ts` 改为 re-export `ColorConfig`；`src/index.ts` 导出 `ColorStageOutput` | **M1 已完成（flow）** |

## 12. Verification Criteria

- **V1**：M1-06 出口时 `src/color/index.ts` 存在且其内容仅为 re-export（`grep -c "function\|interface" src/color/index.ts` 应为 0 实现体）。
- **V2**：M1-06 出口时 C-1 快照仍为同一 376 符号集合（新增仅限 `src/color` 路径引入的别名）。
- **V3**：`git log --diff-filter=R -- src/material/color.ts` 在 M1 结束仍为空（文件未被搬走）。
- **V4**：`determinism.test.ts:10` 与 `perf.bench.test.ts:29` 的导入路径在 M1 期间**未被改动**。
- **V5**：OKLab 实现全仓唯一（`grep -rln "function rgbToOKLab" src` 只返回 `src/material/color.ts`）。

## 13. Risks

- **RSK-IMP-002**（层定义反复致返工）：本 ADR 是主缓解项之一，状态 `treating`。
- 新增：**re-export 造成"两个入口"漂移** —— 若有人在 `src/color/` 内重写实现而非 re-export，
  会出现两份 OKLab 数学（数值差异不会被 `tsc` 发现）。缓解：§12 V5 的单实现检查 +
  `determinism.test.ts` 的位级一致断言。
- 新增：Material 收窄后 `ColorConfig` 悬空（被 `material/types.ts` 引用但定义移出）→
  由 MR1/MR5 的顺序约束缓解：先建契约再迁出。
- 归 GAP：`renderer → material/resolver` 跨层运行时依赖（M3 前不解）。

## 14. Review Conditions

- 触发重审：① GAQ-02-05 或 GAQ-02-06 实质修订；② M1-06 发现 `ColorConfig` 与 `MaterialConfig`
  无法分离（即两者非正交的反证）；③ M3 启动 Renderer 解耦；④ M8-06 目录统一。
- 状态历史：`Proposed` → `Accepted`（2026-12-10；变更人：架构负责人；依据 §5～§7；
  关联变更请求：M0 计划 F-6）。**Accepted ≠ 已实施**（GAQ-13-01 §5.3）：§11 步骤 2～6 均未实施，
  M0 内本 ADR 的落地物仅是本文件与登记册引用。
- 单批准人偏差：同 ADR-IMP-009 §14（GAQ-13-01 §6.1 未满足，须 G-2 复核）。

## 15. References

- `docs/baseline/2026-12-09/module-inventory.md:26` —— `material` 行：7 文件 / 734 行、
  出边 `core, geometry`、运行时调用点「⚠️ 仅 `resolver`」、规范条目 GAQ-02-06
- `docs/baseline/2026-12-09/public-api-inventory.md:47` —— `src/material` 行：value 22 / type 19 /
  both 0 / 合计 **41** / 接入「⚠️ 仅 resolver」，备注「38 个符号无运行时调用点」
  → 8 个 color 符号计入 376 的口径与双路径说明来源
- `docs/baseline/2026-12-09/dependency-violations.md:21` —— 违规 #8 `renderer → material/resolver`
  为 **VALUE** 级、severity **High**、且「❌ 未覆盖（`renderer/` 无守卫规则）」（本 ADR §13 归 GAP 的实证）；
  `:22` 违规 #9 列出 5 处 `renderer → material/*` 类型边
- `src/material/color.ts:11`、`:18`、`:25`、`:51`、`:75`、`:98`、`:115`、`:121` —— 8 个导出符号（本 ADR §1 实测来源）
- `src/index.ts:120-121`、`src/material/index.ts:20-21` —— 两条既有 re-export 路径（§6 第 2 条约束对象）
- `src/determinism.test.ts:10`、`src/benchmarks/perf.bench.test.ts:29` —— 两个覆盖测试文件的导入行
- `src/renderer/canvas2d.ts:21` —— `blendModeToCompositeOperation` 跨层 import（§13 归 GAP 的实证）
- `docs/adr/ADR-IMP-009.md` —— §6 第 3 条目录冻结、§10 映射表 Color / Material 行（父决策）
- `docs/adr/ADR-IMP-010.md` / `ADR-IMP-011.md` —— 同构的「契约归属 + 目录冻结」处置模式
- `docs/adr/ADR-IMP-024.md` —— M0 代码改动边界（本 ADR 的「不动文件」是其直接推论）
- `docs/IMPLEMENTATION_PLAN.md:215` —— ADR-IMP-012 登记条目
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构；`:340` Accepted 边界
