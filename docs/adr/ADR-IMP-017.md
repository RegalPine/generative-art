# ADR-IMP-017: 单包 vs Monorepo（Accepted —— M8 产品化准备批次裁定：单包 + 子路径导出）

## Metadata

- Status: **Accepted**（M8 裁定：沿用单包 + `exports` 子路径，**不迁 Monorepo**；见 §6）
- Date: 2026-12-10（Accepted 追记：M8-01 产品化准备批次）
- Decision Owner: 包发布负责人
- Reviewers: 架构负责人、Extension 负责人
- Decision Type: Architecture（仓库与发布形态）
- Importance: **D2**（不阻塞 M1）
- Reversibility: **Difficult**（仓库形态迁移成本高，但 M0 无任何新依赖会加深锁定）
- Affected Domains: 仓库结构、发布产物、`package.json`
- Related Specifications: GAQ-10-10（Package / Subpath 设计）、GAQ-10-09（版本与变更）、GAQ-13-09
- Related Decisions: ADR-IMP-023（子路径开放须经 Public API Review）、ADR-IMP-012（Color 独立影响拆分边界）

## 1. Context

当前是**单包**形态，实测极简：

- `package.json`：`name = "@regalpine/generative-art"`、`version = "0.0.0"`、**`dependencies = {}`（零运行时依赖）**
- `exports` 只有 2 个键：`.` 与 `./auto`（ADR-IMP-023 已删除幽灵的 `./styles.css`）
- `files = ["dist", "README.md", "LICENSE"]`
- `tsup.config.ts` 当前产出 **14 个文件**（`.js/.cjs/.d.ts/.d.cts` × 2 入口 + 2 个 `auto-<hash>.d.*` 共享 chunk）
  —— ⚠ **A-6 基线是 12 个**，增量由 B-2 引入（`08-b2-c2-auto-entry-report.md:149`、GAP-042），
  两者不是同一口径，引用时必须写明是"当前 14"还是"基线 12"
- devDependencies 仅 9 个
- `src/` = 17 个目录（`docs/baseline/2026-12-09/module-inventory.md:11`：106 生产文件 / 16,408 行），
  其中 **8 个目录尚未接入**渲染链路（capability-matrix §4）

冲突点：GAQ-06（Extension / Adapter）与 GAQ-10-10 设想的"框架适配"（React / Vue 组件等）
一旦被引入，单包会强制把可选依赖装进所有人手里；而 Monorepo 会立刻使当前零依赖的优势复杂化。

## 2. Problem Statement

若不决议，M6/M8 面临两难：把适配器塞进单包 → 违背零依赖优势（`dependencies = {}` 是全仓最有价值的
事实之一）；临时改 Monorepo → 需要迁移 `tsup` 配置、重命名包、处理 `@regalpine/*` 作用域拆分，
破坏 GAQ-10-09 的版本连续性。二者都会在实施中途产生大面积 churn，而 M0 没有任何证据能预判哪条更优。

## 3. Constraints

- **C1**：M0 禁止引入 workspace / 构建配置改动（ADR-IMP-024 §6.4）。
- **C2**：`dependencies = {}` 是既有优势，任何形态变更不得使其退化。
- **C3**：ADR-IMP-012 使 `src/color/` 成为新契约目录，拆分边界因此**尚未稳定** —— 此刻定 Monorepo 包边界为时过早。

## 4. Decision Drivers

- **DD1**：可选适配（React/Vue）是否必然要求独立包？
- **DD2**：peerDependencies + 子路径能否替代 Monorepo？
- **DD3**：单包 vs 多包对语义化版本与消费者升级成本的影响？

## 5. Considered Options

- **A. 保持单包 + 用 `exports` 子路径与 `peerDependencies` 隔离适配器**
  优点：保住零依赖与版本连续性；子路径已证明可用（`./auto`，ADR-IMP-022）。
  风险：每开一个子路径都须走 GAQ-10-10 §6.4 的 Public API Review（成本可控但不可忽略）。
- **B. 迁移为 Monorepo（`packages/core`、`packages/react` …）**
  优点：依赖隔离最彻底。风险：`tsup`/CI/发布流程全改，跨包版本协调成本，且 M0 的 14 产物基线作废。
- **C. 单包为主，仅把体量大的适配器放 `optionalDependencies`** —— 介于 A/B 之间，取决于适配器实际体积。
- **D. M0 立即拆分** → **否决**：违反 C1，且 C3（边界未稳）会迫使拆完再拆。

## 6. Decision

**M0 不作决议。** 本 ADR 交付三项：

1. **锁定归属阶段 = M8**（产品工程与 NPM 发布，GAQ-12-03 §8 的 G7），并要求在 **M6（Extension /
   Adapter）开工前给出结论**——因为适配器形态是本议题的真实驱动力。
2. **登记当前形态的量化优势**：`dependencies = {}`、`exports` 2 键、devDeps 9、产物 14 ——
   任何后续方案必须以"不使这些数字退化"为硬约束（C2）。
3. **给出默认倾向（Option A）但不冻结**：子路径 + `peerDependencies` 是成本最低 且与
   ADR-IMP-022/023 的既有实践一致的方向；正式裁定须待 ADR-IMP-012 的 `src/color/` 边界落地后作出。

### M8 裁定（本批次 Accepted，2026-12 M8-01）

**采用 Option A：沿用单包 + `exports` 子路径导出，不迁 Monorepo。** 依据与边界：

- **驱动力已判定**：M6 已交付 react/vue/wce/auto 四宿主 Adapter，但全部以 `src/adapter/` 源码形态存在，
  经 `src/index.ts` 出口且**零运行时框架依赖**（框架包由消费者自带）→ 当初设想「适配器塞进单包会强制
  安装可选依赖」的前提**未成立**，无需以独立包隔离 → Option B（Monorepo）收益消失。
- **硬约束 C2 保持**：`dependencies`/`peerDependencies`/`optionalDependencies` 仍 `undefined`
  （`m6.conformance.test.ts:309-314` 锁定），devDeps 仍 9 项 → 单包形态即零依赖优势的最大化，迁 Monorepo
  反使 GAQ-10-09 版本连续性与 14 产物基线作废（成本不可逆，Reversibility=Difficult）。
- **子路径纪律**：新增公共子路径（如未来 `./react`）**必须先过 GAQ-10-10 §6.4 Public API Review +
  ADR-IMP-023 §6**，且会触发 `check-exports-artifacts.mjs` 幽灵声明校验 → 本裁定**不授权**本轮新增子路径
  （M8 内 `exports` 维持 `.` + `./auto` 两键）。
- **`sideEffects` 隐患核实（§9 联动）**：`src/preset/registry.ts:65-68` 的 built-in 顶层注册是真实模块副作用；
  实测 esbuild 严格摇树打包一个仅用 `listPresets` 的消费者，61 个内置 preset 仍完整存活——因 `sideEffects`
  数组只决定「无导出被引用的整模块是否可丢」，而 `presetRegistry`/`listPresets` 导出在入口图中是活的，
  顶层循环必被保留。故 **`sideEffects` 维持 ADR-IMP-023 V4 的 2 条目（`auto.*`）不改**，隐患判为**非活动缺陷**；
  若未来出现「某入口仅 `import './dist/…'` 为副作用、不引用任何导出」的用法，须经 ADR 重审再议是否锚定入口。

## 7. Rationale

拆分决策的输入是"适配器的真实依赖与体积"，而 M6 尚未实现任何适配器 —— 现在决议等于对
尚不存在的代码设计发布形态。M0 能做且该做的，是把"零运行时依赖"这一稀缺资产写成不可退化的约束，
使未来的提案必须先回答这个问题（GAQ-00-01 §3.5 式的明确性）。

## 8. Consequences

- 正面：M1～M5 可完全沿用现有构建与发布链路，零额外复杂度。
- 负面：议题悬置到 M6/M8；届时若选 B，M0 建立的 14 产物基线需重做（属预期成本，非缺陷）。

## 9. Compatibility Impact

无代码改动；`package.json` 未被本 ADR 修改（B-1 的 2 行删除属 ADR-IMP-023 授权范围）。
基线四项不变。

## 10. Migration Requirements

- **MR1**：M6 开工前出具本 ADR 的 Accepted 版本，并附 §7 所述依赖/体积测算依据。
- **MR2**：任何新增子路径必须先通过 GAQ-10-10 §6.4 的 Public API Review（与 ADR-IMP-023 §6 第 4 条同规则）。
- **MR3**：若最终迁 Monorepo，须在 Change Record 中记录 `@regalpine/generative-art` 的兼容策略。
- **MR4**：`migration-backlog.md`（E-6）登记 M6 前置关系。

## 11. Implementation Plan

| 步骤 | 动作                | 阶段      |
| ---- | ------------------- | --------- |
| 1    | 登记 + 量化优势记录 | M0 已完成 |
| 2    | 适配器依赖/体积测算 | M6 前     |
| 3    | 形态裁定            | M6 / M8   |

## 12. Verification Criteria

- **V1**：M0 结束时 `dependencies` 仍为 `{}`、`exports` 仍为 2 键（可用 `node -e` 断言）。
- **V2**：本文件 `Status: **Accepted**` 且 §6 已给出单包裁定（M8 批次）；`exports` 仍为 `.` + `./auto` 两键、无 workspace 配置。
- **V3**：M1～M8 未出现任何 workspace 配置文件（`pnpm-workspace.yaml`、`packages/`）。

## 13. Risks

- **RSK-IMP-017**（发布形态决策延迟致适配器实施返工）：状态 `identified`。
- 新增：M6 若已写出多个适配器再裁定，迁移成本会数倍放大 → 由 MR1 的"开工前"时点约束缓解。

## 14. Review Conditions

- 触发重审：① M6 开工；② ADR-IMP-012 的 `src/color/` 边界落地；③ 出现需要 peerDependencies 的需求。
- 状态历史：`Proposed`（2026-12-10，M0 计划 F-6 建档，变更人：包发布负责人，
  依据计划 §57「017 归 M8」）→ **`Accepted`**（M8-01 产品化准备批次，裁定 §6「单包 + 子路径导出，不迁
  Monorepo」）。触发条件 ①②（M6 已交付四宿主、`src/color/` 已建）已满足；③（peerDependencies）经核实**未出现**
  （Adapter 零框架依赖）→ 采 Option A。**决策已定，实施沿用现状（无需改 package.json / 构建）**；Monorepo 迁移
  与新增子路径 = 只有维护者能批准的裁定级改动。

## 15. References

- `package.json:1-4` —— `name` / `version = "0.0.0"`（version 与 CHANGELOG `[2.0.0]` 的冲突见 GAP-038 / B-3 提交2）
- `package.json:9-31` —— `exports` 当前 2 键
- `package.json:32-37` —— `files` 三项
- `docs/baseline/2026-12-09/05-build-report.md:31` —— §2 标题即「产物清单（**12 个文件**）」，
  表体 `:35-46` 逐条列出（index 6 件 + auto 6 件），`:47` 记 `dist/styles.css` ❌ 不存在
  → 这是 **A-6 基线**的产物形态（形态变更会作废该基线）
- `docs/baseline/2026-12-09/08-b2-c2-auto-entry-report.md:149` —— **产物数已变化的实测记录**：
  `| dist/ 文件数 | 12 | 14 |`；`:151` 说明增量为共享 chunk `auto-<hash>.d.ts` / `.d.cts`（各 5,937 B）；
  `:154-155` 指出 chunk 名含内容哈希 → **A-6 式产物清单基线无法再直接比对**（GAP-042）。
  本 ADR §1 与 §6 的"当前形态"因此必须表述为 **14（基线 12 + B-2 引入的 2 chunk）**，而非 12
- `docs/baseline/2026-12-09/dependency-graph.md:11` —— §实测规模（单包内的目录级耦合，是拆分成本的一手依据）
- `docs/registers/capability-matrix.md` §4 —— 8 个未接入目录（拆分边界的现状依据）
- `docs/adr/ADR-IMP-023.md` §6 第 4 条 / 第 5 条 —— 子路径开放须经 Public API Review
- `docs/adr/ADR-IMP-012.md` §6 第 4 条 —— `src/color/` 新契约目录（C3 的来源）
- `docs/writing-block (95).md` §8 —— M6 → G6、M8 → G7
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构
