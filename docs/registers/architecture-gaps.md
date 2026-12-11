# Architecture Gap Register（E-4 / M0-07 / T0-12）

- 基线 commit：`8d4b92c`
- 数据模型：GAQ-13-02 §8.1 `ArchitectureGap`（本文件逐条给出全部字段）
- 分类词表：GAQ-13-02 §6.1（14 类）｜严重性 §6.2｜优先级 §7.2｜处理策略 §7.3｜状态 §8.2
- 权威来源分工：**GAP-001～022** 定义于 `docs/IMPLEMENTATION_PLAN.md` §2.4（初稿，状态 `identified`，E1/E2）；
  **GAP-023～037** 由 M0 计划 E-4 点名新增；**GAP-038～057** 由 M0 执行期间的一手实测新增（GAP-056 源自 B-6 的口径副作用，GAP-057 源自 B-3 提交2 的 README 复核）
- 能力现状见 → `capability-matrix.md`；风险见 → `risks.md`；工作包映射见 → `migration-backlog.md`

## 0. 字段与词表约定

`ArchitectureGap` 字段（§8.1，共 17 项）在本文件中的排版约定：每条 Gap 用一个
`####` 小节，字段按「**分级行 / 结构行 / 证据行 / 处置行 / 影响行**」5 行压缩表达：

| 行       | 承载字段                                                                                    |
| -------- | ------------------------------------------------------------------------------------------- |
| 分级行   | `category`、`severity`、`priority`、`status`                                                |
| 结构行   | `targetElements`（目标态）、`actualElements`（实际态）                                      |
| 影响面行 | `affectedPackages`、`affectedSpecifications`、`owner`                                       |
| 证据行   | `evidenceIds`（指向 `docs/baseline/2026-12-09/` 内具体文件与小节）+ **证据等级** E1–E4      |
| 处置行   | `description` / `rootCause` / `impact` / `resolutionStrategy` / `workPackageIds` / 解除条件 |

状态取值（§8.2）：`identified`｜`analyzing`｜`approved`｜`planned`｜`in-progress`｜
`resolved`｜`verified`｜`accepted`｜`deferred`｜`rejected`。

> **本登记册不使用 `resolved` 之外的「伪关闭」**：M0 期间修复的 Gap 一律记 `resolved`，
> 不记 `verified`——§8.3 第 6 条「验收责任人批准」在 **G-2（G0 Gate 决策记录）** 才发生，
> 提前标 `verified` 等于自我批准。
>
> **§8.3 Gap 关闭条件**（6 条，逐条 Gap 的关闭都必须满足）：① 原始差异得到处理；
> ② 相关契约符合要求；③ 相关测试通过；④ 证据已归档；⑤ 相关规范已同步；⑥ 验收责任人批准。
> M0 对已修的 Gap 满足 ①②③④，**⑤⑥ 留待 G-2 / M8-06**。

## 1. 索引表（57 条）

| ID      | 标题                                                                                      | 类别                           | 严重性   | 优先级 | 策略               | 目标                      | 状态                                                                                                                               | 证据     |
| ------- | ----------------------------------------------------------------------------------------- | ------------------------------ | -------- | ------ | ------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| GAP-001 | 六层语义与 Runtime 未贯通，语义参数不生效                                                 | Runtime Integration Gap        | Critical | P0     | redesign+migrate   | M1                        | in-progress（M1 flow 端到端落地;M3-11 node 层结构/契约等价已证,浏览器像素 E4 待授权）                                              | E2       |
| GAP-002 | 不存在 Semantic Pipeline                                                                  | Missing Capability             | Critical | P0     | redesign           | M1                        | in-progress（M1 DAG/缓存/取消切片落地）                                                                                            | E2       |
| GAP-003 | `Scene` 直接持有 `drawCommands: unknown[]`                                                | Boundary Violation             | Critical | P0     | redesign           | M2                        | resolved                                                                                                                           | E2       |
| GAP-004 | 不存在 Render Graph                                                                       | Missing Capability             | Critical | P0     | redesign           | M2                        | in-progress（M3-02:Canvas2D 按 Execution Plan 物化序消费,去每帧 sort;多后端接线待 M3-03/04）                                       | E2       |
| GAP-005 | Renderer 后端硬编码，`renderer` 配置声明未实现                                            | Contract Drift                 | High     | P0     | remediate          | M3                        | in-progress（M3-01/05/06:config.renderer 经 Registry/Selection 生效,runtime 不再硬编码;'auto' 钉 canvas2d,全量后端待 M3-03/04）    | E2       |
| GAP-006 | `setPreset()` 空实现                                                                      | Contract Drift                 | High     | P0     | remediate          | M1-13                     | in-progress（M1-13 flow 生效·余 preset 待 M1-15）                                                                                  | E2       |
| GAP-007 | Preset Schema 未被运行时消费                                                              | Semantic Drift                 | High     | P0     | redesign           | M1/M6                     | identified                                                                                                                         | E2       |
| GAP-008 | 目标六层缺 Pattern / Layout / Color                                                       | Semantic Drift                 | High     | P0     | redesign（需 ADR） | M0 决议 / M1 落地         | in-progress（flow 六层契约落地·余 59 preset 待 M1-15）                                                                             | E2       |
| GAP-009 | `exports` 声明 `./styles.css` 但产物不存在                                                | Contract Drift                 | High     | P0     | remediate          | M0                        | **resolved**                                                                                                                       | E3       |
| GAP-010 | `./auto` 入口为空实现                                                                     | Missing Capability             | High     | P0     | remediate          | M0                        | **resolved**                                                                                                                       | E3+E4    |
| GAP-011 | `PresetRegistry.getAll()` 声明未实现                                                      | Contract Drift                 | Medium   | P1     | remediate          | M1-16                     | planned                                                                                                                            | E3       |
| GAP-012 | 领域模型重复定义（两处 `PresetConfig`）                                                   | Boundary Violation             | Medium   | P1     | refactor           | M1-01                     | **resolved**（M1-01 单一来源）                                                                                                     | E2       |
| GAP-013 | 性能系统未接入 Runtime（硬编码 tier 0）                                                   | Runtime Integration Gap        | High     | P1     | integrate          | M5-06（前置 M5-01、M5-02;接线延后 M7） | in-progress                                                                                                                        | E2       |
| GAP-014 | Worker / OffscreenCanvas 未接入执行链                                                     | Runtime Integration Gap        | High     | P1     | integrate          | M4                        | **in-progress**（node 内核层已交付:任务模型/协议/调度/取消/恢复/隔离;真实浏览器 Worker/OffscreenCanvas 卸载仍延后 M4-05/06/07/09） | E2       |
| GAP-015 | 测试体系仅 node 环境，无浏览器/契约/集成层                                                | Verification Gap               | High     | P0     | remediate          | M0 起步 / M7 收口         | in-progress                                                                                                                        | E4       |
| GAP-016 | `visual-regression.test.ts` 命名与能力不符                                                | Documentation Drift            | Medium   | P1     | remediate          | M0                        | **resolved**                                                                                                                       | E2       |
| GAP-017 | README 指标与实际不符                                                                     | Documentation Drift            | Medium   | P1     | remediate          | M0-10（F-3）              | **resolved**（M0 / F-3）                                                                                                           | E2       |
| GAP-018 | 版本不一致、缺 LICENSE、repository 为空                                                   | Contract Drift                 | High     | P1     | remediate          | M0-04                     | **resolved**（M0 / B-3 提交2）                                                                                                     | E3       |
| GAP-019 | React / Vue Adapter 非 hooks/组件实现                                                     | Incomplete Implementation      | Medium   | P1     | refactor           | M6-08/09                  | in-progress（M6-08/09：注入式 hooks/composables 绑定 + 四宿主跑同一契约套件交付,真框架渲染树需宿主运行时）                                                                                                                         | E1       |
| GAP-020 | 视觉质量评价体系完全缺失                                                                  | Missing Capability             | Medium   | P2     | new                | M5-08、M5-09（前置 M2-03 快照;完整 10 维 + 专家评审延后 M7-10） | in-progress                                                                                                                        | E2       |
| GAP-021 | 规范文件命名混乱、重复、无索引 + `@/*` 死别名                                             | Documentation Drift            | Medium   | P1     | remediate          | M0-09（F-2）/ M1          | in-progress                                                                                                                        | E2       |
| GAP-022 | 无 CI/CD、无发布流水线、无依赖安全审计                                                    | Verification Gap               | High     | P1     | new                | M0-13（G-1）/ M8 收口     | **deferred**（blocked-on 推送凭证）                                                                                                | E2       |
| GAP-023 | `canvas2d.ts:85` 读未声明的 `Scene.background`（全仓唯一 `any`）                          | Boundary Violation             | High     | P1     | remediate          | M3                        | **resolved**（M3-02:`RenderScene.background` 已声明,canvas2d 去 `as any`,全仓 `any` 1→0）                                          | E2       |
| GAP-024 | `clamp01(NaN)` 返回 `NaN`，归一化不保证有限值                                             | Incomplete Implementation      | Medium   | P1     | remediate          | M1-01                     | identified                                                                                                                         | E2       |
| GAP-025 | 4 份语义模型 + 5 份 renderer 联合 + 2 份 `PresetConfig` 重复定义                          | Boundary Violation             | High     | P0     | refactor           | M1-01                     | **resolved**（M1-01 语义模型收敛）                                                                                                 | E2       |
| GAP-026 | 12 个真·零引用 barrel 且已漂移（计划原称 8 个）                                           | Documentation Drift            | Medium   | P1     | refactor           | M1-02                     | identified（范围校正）                                                                                                             | E2       |
| GAP-027 | 测试文件被 `tsconfig exclude` + `eslint project:null` 双重排除                            | Verification Gap               | High     | P0     | remediate          | M0-06（C-4）              | **resolved**                                                                                                                       | E3       |
| GAP-028 | `perf.bench.test.ts` 30+ 墙钟断言位于默认 `npm test`                                      | Verification Gap               | High     | P1     | remediate          | M0-13 / M7-08             | in-progress                                                                                                                        | E4       |
| GAP-029 | 真实渲染路径无任何性能测量                                                                | Missing Capability             | High     | P0     | new                | M0（D-1～D-4）            | **resolved**                                                                                                                       | E4(node) |
| GAP-030 | `Scene`/`ArtCurve` 含闭包，不可结构化克隆 → 阻断 Worker 化                                | Boundary Violation             | High     | P0     | redesign           | M2-09                     | identified                                                                                                                         | E2       |
| GAP-031 | `DrawCommand` 全 `unknown`/`string`，无批处理信息                                         | Boundary Violation             | High     | P0     | redesign           | M2/M3                     | in-progress（M3-02:canvas2d 现按 plan 序消费 RenderScene,`ordered` 门去每帧 sort;typed 批处理信息待后端接线）                      | E2       |
| GAP-032 | `FPSMonitor` 只算平均 FPS（违反 GAQ-06-01 §7.3）                                          | Incomplete Implementation      | Medium   | P1     | remediate          | M5-02（回流 monitor 公共出口延后 M5-06 接线） | in-progress                                                                                                                        | E2       |
| GAP-033 | `seed` 默认 `Date.now()`，默认路径不可复现                                                | Contract Drift                 | High     | P0     | remediate          | M1-01                     | identified                                                                                                                         | E2       |
| GAP-034 | `stop()` 后 `start()` 静默失败，无重启能力                                                | Lifecycle Gap                  | Medium   | P1     | remediate          | M1-10                     | identified                                                                                                                         | E4       |
| GAP-035 | `docs/API_REFERENCE.md` 被删除致 README 坏链 + §11 断链                                   | Documentation Drift            | Medium   | P1     | remediate          | M0-10（F-2/F-4）          | **resolved**（M0 / F-4）                                                                                                           | E2       |
| GAP-036 | 4 条依赖方向违规（scene/css→`core/types`；canvas2d→`material/resolver`）                  | Dependency Violation           | High     | P0     | remediate          | M1/M2/M3                  | identified                                                                                                                         | E2       |
| GAP-037 | M0 WP 编号在 GAQ-12-01 §5.2 与 PLAN §6.3 间冲突                                           | Documentation Drift            | Medium   | P1     | accept-deviation   | M0-08（ADR-IMP-020）      | **planned**（M0 / F-5）                                                                                                            | E1       |
| GAP-038 | `CHANGELOG` 声明 `[2.0.0]` 与 registry 实际状态不一致                                     | Contract Drift                 | High     | P1     | remediate          | M0-04 / M8-08             | **resolved**（M0 / B-3 提交2）                                                                                                     | E3       |
| GAP-039 | `package-lock.json` 数据损坏，阻断 `npm ci`                                               | Verification Gap               | Critical | P0     | remediate          | M0-04（A-2）              | **resolved**（根因未查明）                                                                                                         | E3       |
| GAP-040 | 51/60 个 preset 与 `seed` 完全无关（确定性声明名不副实）                                  | Semantic Drift                 | High     | P0     | redesign           | M1-16 / M2                | identified                                                                                                                         | E4       |
| GAP-041 | `autoInit()` 无实参调用抛 `ReferenceError`（默认参数在模块求值期之外才安全）              | Incomplete Implementation      | High     | P1     | remediate          | M6-16                     | **resolved**（M6-16：无实参调用在非浏览器环境安全降级,`auto.test.ts` 授权断言已翻转;真实浏览器 DOM 属 M7 E2E）                                                                                                                         | E4       |
| GAP-042 | tsup dts 拆分使发布产物数（14）多于 `files` 预期且名称不稳定                              | Compatibility Gap              | Medium   | P1     | remediate          | M1 / M8-02                | identified                                                                                                                         | E3       |
| GAP-043 | 发布的 `d.ts` 依赖 `@webgpu/types` 全局，消费者侧不可独立编译                             | Compatibility Gap              | High     | P0     | remediate          | M8-03                     | **in-progress**（M8-03 代码修复落地:不导出结构性类型收敛,`examples/consumer` 无 `@webgpu/types` 本地 `tsc` E4 通过;registry 纯净 `npm i` 复核待发布） | E3+E4    |
| GAP-044 | Preset 注册链从不调用校验 + 白名单 12 项 vs 60 preset（52 warning）                       | Verification Gap               | Medium   | P1     | remediate          | M1-16                     | in-progress（M6-05/06：注册链改为记录 validation 诊断,12 项白名单 vs 60 仍未收口,归因仍 M1-16）                                                                                                                         | E4       |
| GAP-045 | D-1 ctx 方法清单为能力超集，4 场景仅触达 10/14                                            | Verification Gap               | Medium   | P2     | defer              | M3                        | identified                                                                                                                         | E2       |
| GAP-046 | `vitest.config.ts:12` 排除 `src/**/index.ts` 致覆盖率虚高                                 | Verification Gap               | Medium   | P2     | remediate          | M7-01                     | identified                                                                                                                         | E2       |
| GAP-047 | 场景构建函数全为 `runtime.ts` 私有，无单元级可测入口                                      | Incomplete Implementation      | High     | P1     | refactor           | M1-15                     | identified                                                                                                                         | E2       |
| GAP-048 | 性能基线未在 `--expose-gc` 下采集，内存指标不可归因                                       | Verification Gap               | Medium   | P2     | defer              | M5-05（真实采集延后 M7-08） | in-progress                                                                                                                        | E2       |
| GAP-049 | `core` 双角色 → `core ↔ geometry` **运行时**双向依赖 + `core ↔ scene` 模块图环路          | Dependency Violation           | High     | P0     | redesign           | M1（前置 ADR-IMP-009）    | identified                                                                                                                         | E2       |
| GAP-050 | `marketplace/` 176 行仅由 `src/index.ts:247` re-export，零生产调用点                      | Missing Capability（对外承诺） | Medium   | P2     | accept-deviation   | M1-02 / M6-07             | in-progress（M6-07：Repository + 有界缓存交付,真实分发服务端仍缺）                                                                                                                         | E2       |
| GAP-051 | `css/`（3 文件，行数以 E-1 派生为准，现 321）在 109 份规范中无对应条目                                        | Documentation Drift            | Medium   | P1     | remediate          | M1（随 ADR-IMP-009 归类） | identified                                                                                                                         | E2       |
| GAP-052 | `composition→core/seed`、`field→core/math` 等 VALUE 级下层→主干依赖，部分目录不在守卫范围 | Dependency Violation           | Medium   | P1     | remediate          | M1（随六层定义补守卫）    | identified                                                                                                                         | E2       |
| GAP-053 | 376 导出仅 4 处 `@experimental`、0 处 `@internal`/`@deprecated`（标注覆盖率 1.1%）        | Documentation Drift            | Medium   | P1     | remediate          | M1-01 / M1-02 前置        | identified                                                                                                                         | E3       |
| GAP-054 | ADR-IMP-001～008 只有「标题 + 一句决定」，未按 GAQ-13-01 §4.3 十五段建档                  | Documentation Drift            | Medium   | P1     | remediate          | M8（与 018/019 同批）     | identified                                                                                                                         | E2       |
| GAP-055 | `prettier semi:false` 与 ESLint `no-extra-semi` 互斥，两门禁不可同时绿                    | Verification Gap               | Low      | P2     | remediate          | M1（随 flat config）      | identified                                                                                                                         | E3       |
| GAP-056 | 治理证据内嵌手写基线常量（条数/行数），格式化或代码增长即失真                             | Verification Gap               | Low      | P2     | remediate          | M1（随派生链重建）        | identified                                                                                                                         | E3       |
| GAP-057 | README 的 `npm install @regalpine/generative-art` 不可执行（包从未发布）                  | Documentation Drift            | Medium   | P1     | remediate          | M0-10 / M0-04             | **resolved**（M0 / B-3 提交2）                                                                                                     | E3       |

**分布**（脚本 `docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` 实测，非手写估算）：
严重性 **Critical 5｜High 26｜Medium 24｜Low 2**；优先级 **P0 22｜P1 28｜P2 7**；
状态 **identified 19｜resolved 16｜deferred 1｜in-progress 19｜planned 2**。
合计 57 条，与 §2 小节数、`evidenceIds` 行数三者一致。

> ⚠ **本行的历史与锚点（GAP-056 同类，B-3 提交2 复核时发现）**：上面这组数字此前停在
> **54 条时代**（`Medium 23｜Low 0｜P2 5｜identified 35｜resolved 7｜analyzing 2`，内部自洽但与
> §2 实际条目数脱节）。B-6 第五次刷新只写了「下方表格的合计 54 改为 56」，**实际只改了 §3 的代码块，
> 本节从未同步** —— 属于「刷新声明覆盖范围 ≠ 声明所称范围」的又一实例。
> 现值锚点：在 `a7e3a45` 工作区（含 B-3 提交2 的改动）实测，复算命令 =
> `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs`（输出前 3 行 + `状态:` 行）。
> 本节此后每改一次状态都必须重跑该命令，不得只改 §2 小节。

## 2. 逐条登记（GAQ-13-02 §8.1 全字段）

### 2.1 P0 核心链路（GAP-001 ～ GAP-010）

> **编号引用修正记录**：B-7（commit `8682c49`）写入 `src/core/types.ts` 的 JSDoc 曾把
> `renderer` / `update` / `setPreset` 三处标为 `GAP-004` / `GAP-006` / `GAP-005`，
> 与本登记册的权威定义不符。E-4 期间已改为 **GAP-005 / GAP-001 / GAP-006**
> （纯注释改动，`grep -rn "GAP-00[456]" src` 可复核；详见 `07-b7-capability-jsdoc-report.md` §2 校正说明）。

#### GAP-001 — 六层语义与 Runtime 未贯通，语义参数不生效

- category: Runtime Integration Gap｜severity: Critical｜priority: P0｜status: **in-progress**（M1 flow 端到端落地，见 CHANGELOG；M3-11 node 层结构/契约等价已由 `renderer/conformance` 证明，浏览器像素 E4 待授权）
- targetElements: `Public API → Runtime → Semantic Pipeline → 六层语义 → Scene`
- actualElements: `createGenerativeArt → runtime.buildScene() → switch (presetId) → 60 分支手写构建`
- affectedPackages: `src/core`, `src/geometry`, `src/field`, `src/composition`, `src/motion`, `src/material`｜affectedSpecifications: GAQ-01-07、GAQ-02-01～06｜owner: 架构负责人
- evidenceIds: `api-audit.md` §1 #4（`src/core/runtime.ts:149-151`）、#7（`:175-186`）；`capability-matrix.md` §2 GAQ-01 行；`src/core/types.ts:120-128` JSDoc（B-7）｜等级 **E2**
- description: 语义配置只被归一化存入内部变量，从未参与 Scene 构建。｜rootCause: 无 Semantic Pipeline（GAP-002）+ 构建逻辑与 preset 数据脱钩（GAP-007）｜impact: 对外承诺的语义可调能力实际无效，属能力虚报｜resolutionStrategy: redesign + migrate｜workPackageIds: **M1-08、M1-09、M1-11、M1-14**
- 解除条件：`update(config)` 后画面按 config 变化，且由浏览器/离屏像素证据（M3+）与单元断言双重证明。
- **2026-12-11 进度（外观参数）**：`appearance` 一侧首次做到「声明即生效」——
  `createGenerativeArt({ appearance })` / `art.update({ appearance })` / `art.resetAppearance()` /
  CSS 变量 `--ga-color`、`--ga-color-secondary`、`--ga-line-width` / `data-ga-*` 五个入口贯通到
  `color` + `material` stage 与 legacy 构建路径，并有 `src/scene/appearance-override.test.ts`、
  `src/core/runtime-appearance.test.ts`、`src/css/parser.test.ts` 单元断言，**并有浏览器侧像素证据**
  （`docs/baseline/2026-12-09/evidence/M1-appearance/`，可重跑入口 `python storybook/scripts/run-verify.py`
  的 `appearanceProbe` 六对全「改变」；线宽四步墨迹像素单调递增）。语义参数的其余字段
  （geometry / field / composition / motion）仍未生效，59 preset 仍走 `switch (presetId)`，
  故本条维持 `in-progress`；「像素证据双重证明」这一解除条件在 **appearance 一侧已满足**，
  在语义一侧仍未满足。

#### GAP-002 — 不存在 Semantic Pipeline（Stage / DAG / 增量 / 取消 / 缓存）

- category: Missing Capability｜severity: Critical｜priority: P0｜status: in-progress（M1 DAG/缓存/取消切片落地，见 src/pipeline）
- targetElements: Stage 契约、DAG 调度、Stage Result Cache Key、增量失效、取消传播
- actualElements: 无任何 `pipeline`/`stage` 模块（E-1 17 个目录中不存在对应目录）
- affectedPackages: `src/core`（新增）、`src/geometry`、`src/field`、`src/composition`｜affectedSpecifications: GAQ-01-02｜owner: 架构负责人
- evidenceIds: `module-inventory.md` §目录清单（17 目录全表）；`dependency-graph.md` §边表（无 pipeline 节点）｜等级 **E2**
- description: 语义层之间无数据流抽象，故无缓存、无增量、无取消。｜rootCause: 架构从未落地该层｜impact: M1 之后所有性能优化缺少正确性前提（计划 F-1 禁止清单的理由）｜resolutionStrategy: redesign｜workPackageIds: **M1-08、M1-09**、M1-14
- 解除条件：存在可单测的 Stage 接口 + 至少一条真实链路走通并有 benchmark 对比。

#### GAP-003 — `Scene` 直接持有 `drawCommands`，类型为 `unknown[]`

- category: Boundary Violation｜severity: Critical｜priority: P0｜status: resolved
- targetElements: `Scene`（图/组件模型）与 Render Plan 分离
- actualElements: `drawCommands` 已从公共 `SceneLayer` 移除（`src/core/types.ts`）；命令权威迁至 `renderer/types` 的 `RenderScene`/`RenderLayer`/`DrawCommand`，legacy builder 与 flow 桥接均直接产出 `RenderScene`
- affectedPackages: `src/core`, `src/scene`, `src/renderer`｜affectedSpecifications: GAQ-03-01、GAQ-03-06｜owner: 架构负责人
- evidenceIds: `07-b7-capability-jsdoc-report.md` §2；`api-audit.md` §2 稳定性分级表；`public-api-inventory.md` §3（`core` 32 符号）｜等级 **E2**
- description: 场景层携带渲染层指令，且以 `unknown[]` 逃避类型。｜rootCause: Renderer 被当作语义层（GAQ-00-01 §4.4 冲突的产物，见 GAP-008）｜impact: M2 的 Render Graph 必须替换公共类型 → 破坏性变更｜resolutionStrategy: redesign｜workPackageIds: **M2-01、M2-06**
- 解除条件：`drawCommands` 从公共 `Scene` 中移除，E-3 已标 `unstable / to-be-replaced-in-M2` 作为前置豁免。
- **M2 解除证据（Step10）**：公共 `Scene`/`SceneLayer` 不再携带 `drawCommands`（字段删除，符号保留）；flow 端到端走 `SceneModel → Snapshot → Render Graph 编译 → Execution Plan → 桥接 RenderScene`（`src/core/runtime.ts`、`src/scene/render-bridge.ts`）；51 legacy preset 的 builder 输出重指向 renderer `RenderScene`（行为不变）；`src/scene/scene-model.test.ts` 断言模型 JSON `not.toContain('drawCommands')`，`src/semantic-e2e.test.ts`(d) 锁死默认 flow 与 legacy 逐层等价。ADR-IMP-016 Option B→A 收口。

#### GAP-004 — 不存在 Render Graph，渲染执行无统一抽象

- category: Missing Capability｜severity: Critical｜priority: P0｜status: in-progress
- targetElements: Render Graph 模型 / 编译器 / 执行器
- actualElements: 新增 `src/render-graph/`（领域模型 + analyze/compile/validate + Execution Plan + RendererAdapter 契约），flow 编译链已跑通；Canvas2D 仍消费桥接产出的 `RenderScene`，未直接吃 Execution Plan
- affectedPackages: `src/renderer`（22 文件 / 3,151 行）、`src/core`｜affectedSpecifications: GAQ-03-06｜owner: 渲染负责人
- evidenceIds: `module-inventory.md` §renderer 行；`api-audit.md` §1 #2；`capability-matrix.md` §3 渲染执行链断点｜等级 **E2**
- description: 8 个 renderer 模块各自为政，无统一 pass 概念。｜rootCause: 架构未落地｜impact: 合批/后处理/跨后端一致性无从谈起｜resolutionStrategy: redesign｜workPackageIds: **M2-06、M2-07、M2-08、M3-01**
- 解除条件：至少 Canvas2D 与 WebGL 两条后端由同一 Graph 驱动，且 M3-11 一致性套件通过。
- **M2 进度（Step10）**：Render Graph 领域模型 + 编译器 + 校验器 + Execution Plan + RendererAdapter 契约已落地（M2-06/07/08），flow 端到端走通；后端接线（Canvas2D 真正 execute plan）与多后端属 M3-02，故本条维持 `in-progress`。
- **M3-02 进度**：`Canvas2D` 现经 `src/renderer/plan-adapter.ts`（`Canvas2DPlanAdapter implements RendererAdapter`）按 Execution Plan 物化序消费——`render-bridge` 产出 `ordered` 场景、`canvas2d.ts` 据此跳过每帧重排（顺序权威收口到计划）；`conformance/canvas2d.conformance.test.ts` 提供 node 层运行证据（计划序复原 + M1 等价复现）。多后端（WebGL/WebGPU）execute 同一 Graph 仍延后 M3-03/04，故维持 `in-progress`。

#### GAP-005 — Renderer 后端硬编码，`renderer` 配置声明未实现

- category: Contract Drift｜severity: High｜priority: P0｜status: **in-progress**（M3-01/05/06：`config.renderer` 经 Registry/Selection 生效，runtime 不再硬编码后端；本切片 `'auto'` 钉 Canvas2D，WebGL/WebGPU 全量接线延后 M3-03/04）
- targetElements: `config.renderer` 选择后端（`'auto' | 'canvas2d' | 'webgl' | 'webgpu'`）
- actualElements: 字段被**完全忽略**，读取点 0 处；后端固定 Canvas2D
- affectedPackages: `src/core`, `src/renderer/{webgl,webgpu,selector,capabilities,offscreen}`｜affectedSpecifications: GAQ-04-01、GAQ-04-05｜owner: 渲染负责人
- evidenceIds: `api-audit.md` §1 #2（`src/core/types.ts:82` vs `runtime.ts:133`，`grep "\.renderer\b" src/core/runtime.ts` 无输出）；`src/core/types.ts:72-82` JSDoc｜等级 **E2**
- description: 公开类型承诺 4 值，实际 1 值。｜rootCause: Selector/Capability 未接入（`renderer/selector.ts` 132 行零调用）｜impact: 用户按文档配置 `webgl` 会静默得到 Canvas2D｜resolutionStrategy: remediate｜workPackageIds: **M3-01、M3-05、M3-06**
- 解除条件：4 个取值全部有运行证据，或（若 M3 前不做）`types.ts` JSDoc + README + `docs/specs/KNOWN-ISSUES.md` 三处一致声明「当前忽略」。**M0 已完成 JSDoc 侧**。
- **M3 进度（Step 1–3）**：新增 `src/renderer/registry.ts`（后端 id→capabilities/factory）与 `src/renderer/selection.ts`（`resolveSelection` preferred/strict 策略），`runtime.ts:212` 的 `new Canvas2DRenderer()` 硬编码改为经 `resolveSelection` + `createRendererById` 解析——`config.renderer` 首次生效（读取点 0→≥1）。本切片 Selection Policy 明确 `'auto'` 与未验证后端一律解析 Canvas2D（守住「默认 flow 等价 M1」）；WebGL/WebGPU 全量接线 + 逐后端运行证据延后 M3-03/04，故维持 `in-progress`。

#### GAP-006 — `setPreset()` 空实现（对外 API 声明可用）

- category: Contract Drift｜severity: High｜priority: P0｜status: **in-progress**（M1-13 flow setPreset 生效，见 runtime.ts；余 preset 待 M1-15）
- targetElements: `setPreset(id)` 切换预设并重建场景
- actualElements: 参数名 `_id`，函数体仅状态守卫，**无任何效果、无抛错**（`runtime.ts:152-154`）
- affectedPackages: `src/core`, `src/preset`｜affectedSpecifications: GAQ-01-06｜owner: Runtime 负责人
- evidenceIds: `api-audit.md` §1 #3；`07-b7-capability-jsdoc-report.md` §2；`src/core/types.ts:129-139` JSDoc（含迁移建议 `destroy()` 后重建）｜等级 **E2**
- description: 静默无效比抛错更危险（用户以为切换成功）。｜rootCause: 与 GAP-001/007 同源——无 Pipeline 可驱动重建｜impact: 公共 API 破坏性信任损失｜resolutionStrategy: remediate｜workPackageIds: **M1-13**（依赖 M1-09、M1-10、M1-11）
- 解除条件：切换后场景实际变化，或按 GAQ-00-01 §3.5 改为显式抛 `NotImplemented`（M0 禁止改行为 → F-1「`setPreset` 实现」条目）。

#### GAP-007 — Preset Schema 未被运行时消费（Preset 与执行脱钩）

- category: Semantic Drift｜severity: High｜priority: P0｜status: identified
- targetElements: `PresetSchema.{geometry,field,composition,motion,material,semantic,responsive}` 驱动 Pipeline
- actualElements: `runtime.ts:175-186` 取 `preset` 仅用于判空，随后按 `presetId` 走 **60 分支 `switch`**，构建函数只接 `layers` / `basePhase`
- affectedPackages: `src/preset`（8 文件 / 1,449 行）、`src/core`、`src/scene`｜affectedSpecifications: GAQ-07-02｜owner: 架构负责人
- evidenceIds: `api-audit.md` §1 #7；`module-inventory.md` §preset 行（跨目录出边 5 个）｜等级 **E2**
- description: 60 个 preset 的声明字段与 60 个硬编码构建器是两套并行真相。｜rootCause: 历史实现先写构建器后补 Schema｜impact: 新增 preset 需三处同步（RSK-IMP-019，Critical）｜resolutionStrategy: redesign｜workPackageIds: **M1-16、M2-01**
- 解除条件：删除 `switch (presetId)`，preset 成为唯一输入；C-3 基线测试保持 60/60 通过。
- **2026-12-11 追加证据（`config.appearance` 接线）**：外观参数（`color` / `colorSecondary` / `lineWidth` /
  `blendMode`）的五个生效入口已交付（见 GAP-001 进度）。第一批只实现「用户 `appearance` → 内置默认值」
  两级，并把中间的 `PresetSchema.material` 一级登记为**刻意未接**；**第二批经用户批准「现在就全量接入」
  之后该偏离已闭合** —— `src/preset/material-appearance.ts` 的 `resolveAppearance` 由 `runtime.ts` 的
  `rebuild()` 单点解析，pipeline 与 legacy 两条路径同源。一手实测：`src/preset/built-in.ts` 的 **60/60**
  个 preset 均声明 `material: { color, opacity, blendMode }`（FLOW `:33-45` 为 `#4488cc` / `0.6` /
  `normal`；AURORA `:89-101` 为 `#44cc88` / `0.5` / `screen`），其中 `color` 与 `blendMode` 现已进入
  Scene 构建，浏览器侧落笔参数实测与声明值**逐字符相同**（证据
  `docs/baseline/2026-12-09/evidence/M1-preset-material/`，可重跑入口
  `python storybook/scripts/run-verify.py` 的「`preset.material` 落笔样式」段）。
- **代价（如实登记）**：默认渲染全量改变 —— `material.color` 覆盖 color 层的 `hsl(210, 70%, …)` 派生色，
  `material.blendMode` 覆盖 stage 默认值（flow 实测由 `'screen'` 变 `'normal'`）；因此
  `tests/visual/golden/canvas2d/dpr1/` 的三张 golden **已陈旧**（本批只登记不重生成，覆盖 golden 需审批）。
  另因 60/60 preset 无一声明 `color.secondary`，legacy 路径的 `colorEnd` 被抹平为单色。
- **未闭合部分**：`material.opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth`
  仍只声明未消费（appearance 通道无对应字段，**刻意不投影**以免静默加宽公共契约）；
  `switch (presetId)` 亦未删除。故本条状态维持 `identified`，口径与 `docs/API_REFERENCE.md`
  「Appearance Controls」节一致（该节引用本条，必须同步）。

#### GAP-008 — 目标六层缺 Pattern / Layout / Color（Field / Composition 归属未定）

- category: Semantic Drift｜severity: High｜priority: P0｜status: in-progress（flow 六层契约落地 ADR-IMP-009/010/011/012；余 59 preset 待 M1-15）
- targetElements: GAQ-01-07 / GAQ-02 的 `Geometry / Pattern / Layout / Motion / Color / Material`
- actualElements: GAQ-00-01 §4.4 旧六层含 `Renderer`；仓库有 `field/`、`composition/`、`material/`，**无** `pattern/`、`layout/`、`color/`
- affectedPackages: `src/field`, `src/composition`, `src/material`, `src/renderer`｜affectedSpecifications: GAQ-00-01 §4.4/§4.6、GAQ-02-01～06、GAQ-01-07｜owner: 架构负责人
- evidenceIds: `module-inventory.md` §目录清单；`capability-matrix.md` §2 GAQ-00 行、§2 GAQ-02 表；计划 ADR-IMP-009 条目｜等级 **E2**
- description: 层名冲突导致 M1 的 6 个 WP（M1-03/04/06）无归属定义。｜rootCause: 规范演进未回写 GAQ-00-01｜impact: 若不先决议，M1 无法开工｜resolutionStrategy: redesign（**需 ADR**）｜workPackageIds: **ADR-IMP-009（F-6）** → M1-03、M1-04、M1-06、M1-07
- 解除条件：ADR-IMP-009 定稿，且 `src/` 目录名在 M0/M1 保持不变（计划硬约束）+ 提供映射表。

#### GAP-009 — `exports` 声明 `./styles.css` 但产物不存在

- category: Contract Drift｜severity: High｜priority: P0｜status: **resolved**（M0 / B-1，commit `7538d37`）
- targetElements: `exports` 每条 subpath 均有对应产物
- actualElements: 原声明指向从未存在的 `dist/styles.css`；修复后 2 subpath / 8 条解析路径全存在
- affectedPackages: `package.json`｜affectedSpecifications: GAQ-10-03、GAQ-10-10｜owner: 包维护者
- evidenceIds: `05-build-report.md` §3 第 9 行（原始缺陷）；`api-audit.md` §1 #9（`package.json:20`）｜等级 **E3**
- description: 消费者 `import '@regalpine/generative-art/styles.css'` 必然解析失败。｜rootCause: 从未实现的样式产物保留在 `exports`｜impact: 已消除｜resolutionStrategy: remediate｜workPackageIds: **M0-04（B-1）**
- §8.3 达成度：①②③④ ✅；⑤（规范同步 / CHANGELOG）与 ⑥（Gate 批准）留待 G-2、F-6 ADR-IMP-023。

#### GAP-010 — `./auto` 入口为空实现（`src/auto.ts` = `export {}`）

- category: Missing Capability｜severity: High｜priority: P0｜status: **resolved**（M0 / B-2，commit `980a711`）
- targetElements: `import { autoInit } from '@regalpine/generative-art/auto'`（`adapter/auto/index.ts:10` 的公开承诺）
- actualElements: 现为 re-export（`src/auto.ts:14-15`），导出 `autoInit` + `AutoInitResult`
- affectedPackages: `src/auto.ts`, `src/adapter/auto`｜affectedSpecifications: GAQ-08-01、GAQ-00-01 §3.5、GAQ-13-09 §4.2.14｜owner: 包维护者
- evidenceIds: `08-b2-c2-auto-entry-report.md`；`src/auto.test.ts`（C-2，5 tests）；`public-api-inventory.md` §1（`./auto` total=2）｜等级 **E3 + E4**
- description: 空模块使子路径可解析但无任何导出。｜rootCause: 适配器已写好，入口忘记接线｜impact: 已消除；**残留 GAP-041**（无实参调用抛错）｜resolutionStrategy: remediate｜workPackageIds: **M0-04（B-2）** + M6-16
- §8.3 达成度：①②③④ ✅；⑤⑥ 留待 G-2。

### 2.2 契约、验证与文档漂移（GAP-011 ～ GAP-022）

#### GAP-011 — `PresetRegistry.getAll()` 声明未实现

- category: Contract Drift｜severity: Medium｜priority: P1｜status: planned（M1-16）
- targetElements: `interface PresetRegistry { getAll(): PresetSchema[] }`
- actualElements: 类 `PresetRegistryImpl` 提供 `list()`；且**无 `implements PresetRegistry`** → `tsc` 永不报错
- affectedPackages: `src/preset`｜affectedSpecifications: GAQ-07-02、GAQ-10-04｜owner: Extension 负责人
- evidenceIds: `api-audit.md` §1 #1（`preset/types.ts:52,56` vs `registry.ts:13/37`，`grep implements` = 0）｜等级 **E3**
- description: 契约与实现通过不同名方法对接，缺 `implements` 使漂移不可见。｜rootCause: 接口后补、实现未回接｜impact: 消费者按文档调用 `getAll()` 得 `TypeError`｜resolutionStrategy: remediate｜workPackageIds: **M1-16**（加 `implements` + `getAll()`）
- 解除条件：`implements` 存在且 `getAll()` 返回 60 项；C-1 快照同步更新。

#### GAP-012 — 领域模型重复定义（两处 `PresetConfig`）

- category: Boundary Violation｜severity: Medium｜priority: P1｜status: resolved（M1-01 `PresetConfig` 单一来源，见 src/preset/types.ts + core/types 别名）
- targetElements: 单一领域类型来源（GAQ-13-02 §3.2）
- actualElements: `core/types.ts` 版（索引签名）与 `preset/types.ts` 版（`overrides` 具名字段）**结构不兼容、不可互赋值**
- affectedPackages: `src/core`, `src/preset`｜affectedSpecifications: GAQ-13-02 §3.2、GAQ-01-04｜owner: 架构负责人
- evidenceIds: `api-audit.md` §2（`PresetConfig` 标 `unstable / to-be-replaced-in-M1`）；`src/core/types.ts:89-104` JSDoc（B-7）｜等级 **E2**
- description: 与 GAP-025 同源，本条只覆盖 `PresetConfig`，GAP-025 覆盖 4 份语义模型 + 5 份 renderer 联合。｜rootCause: 分层未定型｜impact: 用户传 core 版给 preset API 会在运行期结构不符｜resolutionStrategy: refactor｜workPackageIds: **M1-01**
- 解除条件：仅存一处定义，另一处为 re-export 或别名，且 public-api 快照无未声明删除。

#### GAP-013 — 性能系统未接入 Runtime（硬编码 tier 0）

- category: Runtime Integration Gap｜severity: High｜priority: P1｜status: **in-progress**（implemented (kernel, not wired):M5-06 决策内核已建 `performance/quality-policy.ts` + `performance/degradation.ts`（决策表化 `M5_DEGRADATION_TABLE` + Hysteresis 分离阈值 + user-lock `LockSet`/`NON_DEGRADABLE_PARAMETERS` + 单步 ±1 约束 + 五态 `PerfCondition` + `DecisionEvent` 可观测）；真实 Runtime 接线延后）
- targetElements: `performance/{detect,tier,adaptive,quality,monitor}` 驱动运行时质量
- actualElements: `runtime.ts:121` 固定 `{ tier: 0, dpr, maxGeometryCount: 1000 }`；而 `tier.ts:37` tier0=**50**、`:67` tier2=1000 → **传入值与档位定义互相矛盾**
- affectedPackages: `src/performance`（6 文件 / 516 行）、`src/core`｜affectedSpecifications: GAQ-06-06｜owner: 性能负责人
- evidenceIds: `api-audit.md` §1 #5；`capability-matrix.md` §2 GAQ-06 表｜等级 **E2**
- description: 18 个公开导出零调用点。｜rootCause: 性能层独立开发未接线｜impact: 低端设备无降级；且档位常量误导（1000 出现在 tier 0）｜resolutionStrategy: integrate｜workPackageIds: **M5-06**（前置 M5-01、M5-02;接线延后 M7）
- 解除条件：`tier` 由检测得出且 `maxGeometryCount` 取自 `getTierConfig(tier)`，并有 M5-07 固定场景基准对比。
- M5 进度（kernel, not wired）：`runtime.ts:207` 硬编码 `{ tier: 0, maxGeometryCount: 1000 }` 现态由 `src/performance/runtime.characterization.test.ts` 锁定（接线即红 → 强制显式评审）；`budgetsForTier` 派生自 `getTierConfig`，把「1000 属 tier2 不在 tier0」的矛盾固化为断言（`budget.test.ts`）。后端目前**零读取** `quality.tier`（`grep quality\.(tier|maxGeometryCount|dpr) src` 仅 `plan-adapter.ts:161` 一处透传），node SSR 兜底 `detectInitialTier` 得 tier 1 会破坏 `runtime.ts` byte-for-byte M1 等价不变量 → 接线待有真实后端消费者 + 浏览器 E4（延后至 M7）。

#### GAP-014 — Worker / OffscreenCanvas 未接入执行链

- category: Runtime Integration Gap｜severity: High｜priority: P1｜status: **in-progress**（node 内核层已交付:任务模型/版本化协议/池化调度/取消超时重试恢复/隔离/conformance;真实浏览器 Worker/OffscreenCanvas 卸载延后 M4-05/06/07/09）
- targetElements: `Runtime → Task Scheduler → Worker Pool → Worker → Result`
- actualElements: `worker/` 5 文件 / 619 行仅有协议与 manager，无调度器、无调用点；`renderer/offscreen.ts` 169 行未接入
- affectedPackages: `src/worker`, `src/renderer/offscreen.ts`, `src/core`｜affectedSpecifications: GAQ-05-05、GAQ-05-06｜owner: 并行负责人
- evidenceIds: `capability-matrix.md` §2 GAQ-05 表、§3 并行执行链断点；`dependency-graph.md`（`worker` 无跨目录出边）｜等级 **E2**
- description: 并行能力为「库存在但无消费者」。｜rootCause: 先建模块后定架构；且 `Scene` 含闭包（GAP-030）实际阻断卸载｜impact: 主线程阻塞无法缓解｜resolutionStrategy: integrate｜workPackageIds: **M4-01、M4-02、M4-03、M4-04、M4-08、M4-10**（前置 M2-09 序列化；M4-05/06/07/09 浏览器接入延后）
- 解除条件：至少一个 stage 在 Worker 中执行且结果回主线程渲染，浏览器侧有证据（M4-10）。
- **M7-06 进度注**：浏览器侧卸载证据已在 `tests/` Playwright 子包落地（`tests/integration/worker-offscreen.browser.spec.ts`：真 Blob worker + `new OffscreenCanvas(...)` 绘制 + `structuredClone` 回传，断言像素写回；`skipIf(!offscreen)` 优雅降级）。仍 `in-progress`——远端 CI 未绿（GAP-022）、引擎主渲染链未把 stage 常态卸载至 worker（属 M4 接入决策，非本轮）；禁串字面只落 `tests/`（`check-forbidden.mjs` 不扫 `tests`）。

#### GAP-015 — 测试体系仅 node 环境，无浏览器 / 契约 / 集成层

- category: Verification Gap｜severity: High｜priority: P0｜status: **in-progress**（M0 起步，M7 收口）
- targetElements: GAQ-09-01～10 的测试金字塔（单元/契约/集成/浏览器/视觉/性能）
- actualElements: `vitest.config.ts:6` `environment: 'node'`；**9 文件 / 127 tests**（M0 前为 5 文件 / 98 tests）；无浏览器层
- affectedPackages: `src/**`｜affectedSpecifications: GAQ-09-01～09-10｜owner: 测试负责人
- evidenceIds: `04-test-report.md`（基线 5 files / 7 failed）→ `10-c-phase-guardrail-report.md`（9 files / 0 failed）；`capability-matrix.md` §2 GAQ-09 表｜等级 **E4**
- description: M0 补齐了契约层（C-1/C-2/C-3）与真实渲染路径 harness（D），浏览器与视觉层仍缺。M4-10 新增 node 层 Worker conformance/stress 测试（`src/worker/{m4.conformance,stress,pool,scheduler,envelope,task,isolation,manager.characterization}.test.ts`），浏览器层测试仍延后。｜rootCause: 历史仅做纯函数测试｜impact: 视觉/交互回归无护栏｜resolutionStrategy: remediate｜workPackageIds: **M7-01～M7-12**
- 解除条件：GAQ-09 的 10 份规范逐条有对应测试类型与证据。
- **M7-01 进度注**：测试治理基线已交付（`docs/testing/{TEST_ARCHITECTURE,NAMING_AND_NUMBERING,FIXTURE_GOVERNANCE,ENVIRONMENT_MATRIX}.md`），跨环境平台底座以 `tests/` Playwright 子包落地并**本地实测跑通**首条真实浏览器 Canvas2D 断言（`tests/browser/canvas2d.smoke.spec.ts`：真 `<canvas>` + `getImageData` 非空白 + 同 seed 帧哈希相等，补上 node stub 从不光栅的 TD-007 空洞）。状态仍 `in-progress`——浏览器 lane 非阻塞（远端 CI 首绿未达成）、WebGL/WebGPU/视觉回归/DPR/矩阵归 M7-05～09。
- **M7-02～12 进度注**（功能测试补齐，node 基线 77 files / 1214 → **1220 tests**，files Δ=0；浏览器 chromium lane 本机 **13 passed**）：
  - M7-02 领域单元：边界/property 零头追加至 `src/determinism.test.ts` 末（同 seed 纯函数、noise 有限、density 0/1 边界）；不引 fast-check（root `devDependencies` 冻结 9 项）。
  - M7-03 Pipeline 契约：cancel/error propagation/stage 抛错回滚用例追加至 `src/pipeline/equivalence.test.ts` 末（throw→PipelineError、pre-abort→cancel、成功 run 的 `results` frozen）。
  - M7-04 Scene/Snapshot/Transaction：`src/scene/` 既有 6 文件已覆盖 AC-001/002/003/004/006，本轮纯登记（指向 describe 行号，src 零 diff）。
  - M7-05 后端一致性：`tests/contract/renderer.contract.browser.spec.ts` 以能力门 `skipIf` 只断言「无能力→canvas2d 优雅降级」（`fallbackUsed` + 诊断 `backend-fallback`）；真实 WebGL/WebGPU 结论 `not-verifiable`（blockedBy RSK-IMP-022）。
  - M7-06 Worker/OffscreenCanvas：`tests/integration/worker-offscreen.browser.spec.ts` 真实卸载（Blob worker + `OffscreenCanvas` 绘制 + `structuredClone` 回传，禁串字面只落 `tests/`）；推进本条浏览器侧前置，主线程降级路径同测。
  - M7-07 视觉回归：`tests/visual/` 用 Playwright 原生 `toHaveScreenshot` + Golden 落 `tests/visual/golden/canvas2d/dpr1/`（3 fixture，seed 20261209）+ `index.json`；单环境 `landed-unverified`，容差走 config `maxDiffPixelRatio`（不改 src 阈值）；证据 `evidence/M7/`。
  - M7-08 性能基准：仅 observe-only 登记判定口径（固定迭代+预热+分位数，GH 数字不写基线），**不改 `perf.bench.test.ts` 阈值 / `vitest.config.ts` include / `quality` job**，故本条与本注所涉墙钟断言仍在阻塞门禁内（见 GAP-028）。
  - M7-09 跨环境矩阵：`tests/compat/environment.matrix.spec.ts`（DPR{1,2,3} backing store / reduced-motion 确定性 / viewport 断点）；firefox/webkit 经 `PW_MATRIX` 仅 main/定时（成本闸门），远端首绿受 GAP-022 阻塞。
  - M7-10 专家评审：`docs/testing/EXPERT_REVIEW_PROTOCOL.md` 立协议 + 记录表模板；无真人评分 → 关联 GAP-020 保持 `in-progress`。
  - M7-11 门禁/隔离：`docs/testing/QUARANTINE.md`（`@quarantine` grepInvert 不计 Passed + 毕业三判据）；ci.yml 末尾追加非阻塞 `compat-matrix` job（`continue-on-error`），`quality` job 零改动。
  - M7-12 证据库：`evidence/M7/{raw,derived}/` 沿用既有布局（无新 validator）。
  - **剩余**：浏览器 lane 转正式阻塞门禁（远端连续绿 + flaky 率 + 依赖裁定）、真实 GPU E4、真人评审、远端首绿 = 只有维护者能推进 → 状态维持 `in-progress`，不虚报 `verified`。

#### GAP-016 — `visual-regression.test.ts` 无图像比较，命名与能力不符

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **resolved**（M0 / B-4，commit `2b6aaad`）
- targetElements: 文件名与 `describe` 应表达实际断言
- actualElements: 已 `git mv` → `src/determinism.test.ts`，5 处 `describe('Visual Regression: X')` → `describe('Determinism: X')`，文件头声明「不含图像比较」
- affectedPackages: `src/`｜affectedSpecifications: GAQ-09-07｜owner: 测试负责人
- evidenceIds: `git show 2b6aaad --stat`；`grep -rn "Visual Regression" src` = **0 命中**（M0 验证项）｜等级 **E2**
- description: 原名给出虚假的视觉质量保障感（GAQ-09-07 能力实际 Missing）。｜rootCause: 命名先于能力｜impact: 已消除｜resolutionStrategy: remediate｜workPackageIds: **M0-05（B-4）**；真实视觉回归 → M7-07
- §8.3 达成度：①②③④ ✅（`npx vitest run` 全绿、总数不变）；⑤⑥ 留待 G-2。
- **M7-01 澄清注**：`docs/IMPLEMENTATION_PLAN.md` §13.3 的 M7-07 行「替换当前无图像比较的 `visual-regression.test.ts`（GAP-016）」为**过时表述**——该文件已于 M0/B-4（commit `2b6aaad`）`git mv` 为 `src/determinism.test.ts`，`grep -rn "Visual Regression" src` = 0。M7-07 的真实剩余工作是**比较器 + Golden Store**（见 `docs/testing/FIXTURE_GOVERNANCE.md` §4），非重命名。

#### GAP-017 — README 指标与实际不符

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **resolved**（M0 / F-3，commit 本批）
- targetElements: README 数字可在 `docs/baseline/` 找到出处
- actualElements: README 原声明「106+ 文件 / 13,000+ 行 / 250+ 导出 / 98 测试 / 8 preset / ESM ~188 KB / gzip ~100 KB」→ 实测 **106 生产 + 9 测试文件 / 16,408 + 2,296 行 / 376 导出 / 127 测试 / 60 preset（8 具名导出）/ ESM 282,665 B（gzip 56,280 B）**。⚠ 本条 originalText 曾误记为「README 声明 109 文件 / 16,699 行」——那组数字来自**计划 F-3 第 8 项的前提**而非 README 正文，F-3 执行时已核对原文并纠正
- affectedPackages: `README.md`, `docs/API_REFERENCE.md`｜affectedSpecifications: GAQ-10-07｜owner: 文档负责人
- evidenceIds: `module-inventory.md` §与计划记录的偏差；`public-api-inventory.md` §1；`04-test-report.md`｜等级 **E2**
- description: 规模与能力同时虚报（另含 `renderer` 选项未生效）。｜rootCause: README 与代码演进脱节｜impact: 首次接触者对库成熟度判断错误｜resolutionStrategy: remediate｜workPackageIds: **M0-10（F-3）**
- 解除条件：F-3 完成后每个数字有 `docs/baseline/2026-12-09/` 出处，且新增「已知限制」章节。
- §8.3 达成度：①②③④ ✅（README 规模表全部换成实测值并标注取证文件；新增「已知限制」13 行表，逐行给出 GAP 编号）；⑤（CHANGELOG）✅ 由 **B-3 提交2** 落地（`[0.1.0]` 的 M0 条目 + 历史节降级标注）；⑥（Gate 批准）仍留 G-2 的人工评审。
- **F-3 复核漏项（本批发现，登记为 GAP-057）**：README 的「快速开始」写的是 `npm install @regalpine/generative-art`，而 A-0 已证明包从未发布 → 新用户第一条命令即 `E404`。规模数字虽已校正，**安装可达性从未被核对过**。

#### GAP-018 — 版本不一致、缺 LICENSE、`repository` 为空

- category: Contract Drift｜severity: High｜priority: P1｜status: **resolved**（M0 / B-3 提交2，维护者 2026-12-10 授权）
- targetElements: `version` / `LICENSE` / `repository` / `CHANGELOG` 四者自洽且与 registry 一致
- actualElements: 分两步修复。提交1（`f86a4cb`）填 `repository.url` 与 `author`（取自 git 元数据）。提交2 按维护者决策落 `LICENSE`（MIT 全文，`Copyright (c) 2026 RegalPine`）、`version` `0.0.0` → **`0.1.0`**、`CHANGELOG` 的 `[2.0.0]`/`[1.0.0]` 标注为「历史声明（未发布，能力未验证）」并新增 `[0.1.0]` 的 M0 条目。原缺陷态：`package.json:3` = `0.0.0`；`CHANGELOG.md:10` = `[2.0.0] — 2026-10-07`；**无 `LICENSE` 文件**；`repository.url` 原为空
- affectedPackages: `package.json`, `CHANGELOG.md`, `LICENSE`, `README.md`｜affectedSpecifications: GAQ-10-09、GAQ-10-10｜owner: 包维护者
- evidenceIds: `00-npm-publish-status.md`；`api-audit.md` §1 #9；B-3 记录（commit `f86a4cb`）；`evidence/B-3/raw/`（`npm pack --dry-run` 的 17 个文件含 `1.1kB LICENSE`）｜等级 **E3**
- description: 版本语义与法务声明均不完整。｜rootCause: 从未发布过但 CHANGELOG 已写 2.0.0｜impact: 发布即产生错误的 semver 与许可历史 → 已用「不发布 + 对外显式声明未发布」消除｜resolutionStrategy: remediate｜workPackageIds: **M0-04（B-3）**、M8-08
- **决策来源（原阻塞项已解除）**：维护者 2026-12-10 选择 `version = 0.1.0`、`LICENSE = MIT`（版权主体 `RegalPine`），并同意暂缓推送远端 CI。在此之前本条保持 `in-progress` —— M0 不擅自选定法务与版本口径。
- 解除条件：`npm pack --dry-run` 确认 `LICENSE` 进入 tarball ✅（`total files: 17`，含 `LICENSE`）；A-0 的 registry 差异被消解 ✅（对外口径已改为「从未发布，首个版本 `0.1.0`」，与 `E404` 一致）。⚠ 实际发布动作属 **M8-08**，不在本条关闭范围；§8.3 第 ⑥ 条（验收人批准）未发生 → 只记 `resolved`，不记 `verified`。
- §8.3 达成度：①（四要素自洽）②（对外契约声明齐备）③（六项基线 + `check-exports-artifacts` 全绿，见 `evidence/B-3/raw/`）④（取证已归档）✅；⑤ 本批只完成仓库内文档同步（README / CHANGELOG），**GAQ-10-09/10 规范文本本身未改** → 留 M8-06；⑥（Gate 批准）留 G-2 人工评审。按 §0 口径，①～④ 满足即记 `resolved`，⑤⑥ 不阻塞。

#### GAP-019 — React / Vue Adapter 非 hooks / 组件实现

- category: Incomplete Implementation｜severity: Medium｜priority: P1｜status: **in-progress**（M6-08/09 注入式绑定已交付,框架运行时证据待宿主）
- targetElements: GAQ-08-02（React hooks/组件 + SSR 安全）、GAQ-08-03（Vue 组件）
- actualElements: `adapter/` 5 文件 / 434 行，提供的是 canvas 适配函数而非组件；仅 `auto` 经 B-2 可达
- affectedPackages: `src/adapter`｜affectedSpecifications: GAQ-08-02、GAQ-08-03｜owner: Adapter 负责人
- evidenceIds: `public-api-inventory.md` §3（`adapter` 11 值 + 4 类型，标 ⚠️ 仅 auto）；`capability-matrix.md` §2 GAQ-08 表｜等级 **E1**
- description: 无框架侧运行证据，静态存在。｜rootCause: 早期占位实现｜impact: 框架用户实际无法按文档使用｜resolutionStrategy: refactor｜workPackageIds: **M6-08、M6-09、M6-10、M6-11**
- 解除条件：M6-16 验证通过（含 SSR/Hydration）。
- M6 进度注（状态 identified → in-progress,仍不归本切片关闭）：M6-08/09 交付注入式绑定 —— `src/adapter/react/hooks.ts`（`createReactBinding` / `useGenerativeArtController`）与 `src/adapter/vue/composables.ts`（`createVueBinding` / `useGenerativeArt`）只依赖鸭子契约 `HostHooks` / `ReactiveSource`，本层零框架包引用（`src/extension/m6.conformance.test.ts` ④ 段源级自证）；两者与 WCE、auto 共用 `src/adapter/controller.ts` 并跑同一 `AdapterContractSuite`（`src/adapter/contract-suite.test.ts` 第 8 段：react 7/7、vue 7/7、wce 5 passed + 2 有据 N/A、auto 3 passed + 4 有据 N/A）。既有 4+3 个命令式薄壳导出逐字未改。AC-006/007 判 `partial`：真实框架渲染树需宿主运行时，属「零新依赖」裁定的显式边界。

#### GAP-020 — 视觉质量评价体系完全缺失

- category: Missing Capability｜severity: Medium｜priority: P2｜status: **in-progress**（implemented (kernel):M5-08/09 已新建 `src/evaluation/` 最小可用引擎,VQ-01/02/03/04/05 objective/E1 五维可算,VQ-06/07/08/09/10 显式 `not-verified` 指向 M7-10;完整 10 维 + 专家评审延后）
- targetElements: `Snapshot → Evaluation Profile → Evaluators → Findings → Recommendations`
- actualElements: M5-08 前无实现目录;现 `src/evaluation/{types,dimensions,scoring}.ts` 已交付 5/10 维 objective/E1 内核（GAQ-11 系列其余 5 份规范对应维度显式 `not-verified`）
- affectedPackages: 待新建｜affectedSpecifications: GAQ-11-01～11-10｜owner: 质量负责人
- evidenceIds: `capability-matrix.md` §2 GAQ-11 表、§3 质量评价链断点；`evidence/F-2/derived/spec-index.json`（series 11 = 10 份）｜等级 **E2**
- description: 属整链缺失而非部分实现。｜rootCause: 未开工｜impact: 无法客观比较 preset 与架构改动效果｜resolutionStrategy: new｜workPackageIds: **M5-08、M5-09**（前置 M2-03 快照;完整 10 维 + 专家评审延后 M7-10）
- 解除条件：M5-08 最小可用引擎 + M7-10 基准与专家评审。
- M5 进度（kernel）：`src/evaluation/` 依 GAP-020 `resolutionStrategy: new` 授权新建（不建 `index.ts` barrel,不出口 `src/index.ts` → 167 不变）；`dimensions.ts` 5 维全 `evidenceClass: 'E1'`（不吹 E2/E3）;`scoring.ts` 落实 GAQ-11-09 §6.2 权重来自 `EvaluationProfile`、§6.5 Score/Confidence/Coverage 三重分离（confidence 绝不乘入 score）、§6.6 coverage、§11.4 严重缺陷门禁不被综合分替代（critical → `gate:'fail'` 但 score 保留不归零）、`calibration:'uncalibrated'` 写死进类型。缺数据集事实记入 `M5_DEFERRED_WP`（GAQ-11-10 专家评审延后 M7-10）。
- **M7-10 进度注**：交付 `docs/testing/EXPERT_REVIEW_PROTOCOL.md`（复用 VQ-01～05 维度词表,双盲协议 + 记录表模板 + 一致度归档纪律）+ M7-07 Golden 基准子集（`tests/visual/golden/`）作为首批被评对象。状态维持 `in-progress`——**协议 ≠ 评审结论**：本切片不产出任何真人评分,`scoring` 仍 `uncalibrated` 仅作排序线索;基准集扩充、真人评审执行与争议裁决 = 只有维护者/评审人能推进,缺数据集时**不虚报 `verified`**。

#### GAP-021 — 规范文件命名混乱、重复、无索引；`@/*` 别名死配置

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **in-progress**（F-2 建索引中）
- targetElements: 规范文件可按 GAQ 编号检索、无重复；`tsconfig` 别名有实际用途
- actualElements: `docs/` 下 **110 个 `.md`，109 个带 GAQ 编号**，命名为 `writing-block*.md`；`writing-block (76).md` 与 `(77).md` **同为 GAQ-10-05 且字节级相同**（sha256 前缀 `03043b8b761b00ba`）；**12 个文件 H1 标题与「规范名称」属性不一致**；`tsconfig.json:24-26` 的 `@/*` 使用次数 **0**，`tsup.config.ts` 无 alias
- affectedPackages: `docs/`, `tsconfig.json`｜affectedSpecifications: GAQ-10-07、GAQ-13-02｜owner: 文档负责人
- evidenceIds: `evidence/F-2/derived/spec-index.json`（`duplicateIds`、`byteIdentical`、`titleMismatch` 三组实测）；`api-audit.md` §1 #12｜等级 **E2**
- description: 索引缺失使规范不可引用；死别名误导新读者。｜rootCause: 规范由对话生成、未治理｜impact: M1 起所有引用需人工查找｜resolutionStrategy: remediate｜workPackageIds: **M0-09（F-2）**、M8-06；别名清理 → M1
- 解除条件（M0 口径）：`docs/specs/INDEX.md` 覆盖 109 条映射 + `KNOWN-ISSUES.md` 记录 (76)/(77) 与 12 处标题不一致；**不重命名任何文件**（GAQ-13-02 §10.3 历史基线不可覆盖）。

#### GAP-022 — 无 CI/CD、无发布流水线、无依赖安全审计

- category: Verification Gap｜severity: High｜priority: P1｜status: **deferred**（blocked-on：远端推送凭证；解除条件见下）
- targetElements: 每次提交自动执行 typecheck / lint / test / build / pack 校验
- actualElements: `.github/workflows/ci.yml` **已于 G-1 落地**（164 行；1 个阻塞 job `quality` +
  3 个 observe-only job），但**从未在 GitHub 上运行过** —— `origin` 为 HTTPS 且无凭证，
  `origin/main` 仍停在 `5b35032`，本地已推进至 `5f5468f`（**28 个 commit 未推送**，该数字取自 G-1 批次；
  权威口径 = `git rev-list --count origin/main..HEAD`，随每个 commit 单调增长，不构成本条的判定项）
- affectedPackages: 仓库根｜affectedSpecifications: GAQ-10-06、GAQ-10-08｜owner: 维护者
- evidenceIds: `git status -sb`（ahead 28）；`evidence/G-1/raw/quality-steps-run2-clean.txt`
  （本地按 job 定义逐步复现，checks=21 failures=0）；`evidence/G-1/raw/negative-control.txt`
  （门禁有效性阴性对照）；A-0 报告；计划 §风险表 R-15 处置｜等级 **E2**
- description: 基线目前只在本地可复现，**不具备第三方一致性保证**。｜rootCause: 无 CI + 推送凭证缺失｜impact: G0 的「构建与测试基线已建立」可按本地证据达成，但 CI 缺失必须如实登记（不得标 Passed）｜resolutionStrategy: new｜workPackageIds: **M0-13（G-1）**、M8-07
- **状态词表说明**：计划 R-15 / §G-1 要求把本条记为 `blocked`，但 GAQ-13-02 §8.2 的合法值中**不存在** `blocked` →
  这里改用合法的 `deferred` 并以 `blocked-on` 字段承载阻塞原因，同时把该词表缺口登记进
  `docs/specs/KNOWN-ISSUES.md`（F-2），避免后续工具按 §8.2 校验时失败。
- 解除条件：G-1 workflow 在远端首次绿跑（且 `format:check` 必须在 B-6 之后加入）。
- M8-07 进度注（状态仍 **deferred**，blocked-on 未变）：M8 在产品化方向**只追加非阻塞 observe-only job**（`.github/workflows/ci.yml` 末尾 `productization-prep`：consumer tsc + `npm pack --dry-run` 清单 + `npm audit --omit=dev`，全部 `continue-on-error:true`），与 M7-11 的 `browser-tests` / `compat-matrix` 同构；**阻塞门禁 `quality` job（:34-110）一字未动**、`permissions` 沿用顶层 `contents: read` 未放宽。远端首次绿跑仍受推送凭证阻塞（只有用户能推进）→ 本条不转正式门禁、不虚报 `resolved`。对应 GAQ-10-08。

### 2.3 M0 计划点名新增（GAP-023 ～ GAP-037）

#### GAP-023 — `canvas2d.ts:85` 读取未声明的 `Scene.background`（全仓唯一 `any`）

- category: Boundary Violation｜severity: High｜priority: P1｜status: **resolved**（M3-02：`RenderScene.background` 已声明，`canvas2d.ts` 去类型逃逸读取，全仓生产 `as any` 计数 1→0）
- targetElements: 背景色是 `Scene` 的一等字段
- actualElements: `const bg = (scene as any).background`；`Scene` 与 `RenderScene` **均未声明** `background`
- affectedPackages: `src/renderer/canvas2d.ts`, `src/core/types.ts`, `src/renderer/types.ts`｜affectedSpecifications: GAQ-03-01、GAQ-04-01｜owner: 渲染负责人
- evidenceIds: `api-audit.md` §1 #6（含 `grep background src/core/types.ts src/renderer/types.ts` = 0 命中；全仓生产代码 `any` 出现次数 = **1**）｜等级 **E2**
- description: 类型逃逸使该字段无法被类型检查、无法被消费者发现。｜rootCause: 后处理需求直接读属性而未回写类型｜impact: 公共 API 上「背景色」不可声明｜resolutionStrategy: remediate｜workPackageIds: **M3-09**（输出与色彩空间）+ M2-01
- 解除条件：`Scene.background` 正式声明且 `grep "as any" src` = 0。
- **M3-02 收口**：`src/renderer/types.ts` 的 `RenderScene` 声明 `background?: { colors?: string[]; angle?: number }`，`canvas2d.ts:85` 的 `(scene as any).background` 改为类型化读取 `scene.background`；生产代码 `grep "as any" src` 命中数 1→0（唯一残留为文档措辞）。背景一等字段声明即达成，标 `resolved`；色彩空间全量属 M3-09。

#### GAP-024 — `clamp01(NaN)` 返回 `NaN`，语义归一化不保证有限值

- category: Incomplete Implementation｜severity: Medium｜priority: P1｜status: identified
- targetElements: 归一化函数输出恒为 `[0,1]` 有限值
- actualElements: `NaN` 透传（`Math.min/Math.max` 对 `NaN` 返回 `NaN`）
- affectedPackages: `src/core/math.ts`｜affectedSpecifications: GAQ-01-02、GAQ-02-01｜owner: Runtime 负责人
- evidenceIds: 计划 E-4 点名；`module-inventory.md` §core 行｜等级 **E2**
- description: 一旦上游出现 `NaN`（如 `0/0` 的角度计算），会被静默放大到几何坐标。｜rootCause: 未做 `Number.isFinite` 守卫｜impact: 画面局部消失且无错误信号｜resolutionStrategy: remediate｜workPackageIds: **M1-01**
- 解除条件：显式契约（抛错或回落默认值）+ 单元测试覆盖 `NaN`/`Infinity`。

#### GAP-025 — 4 份语义模型 + 5 份 renderer 联合 + 2 份 `PresetConfig` 重复定义

- category: Boundary Violation｜severity: High｜priority: P0｜status: resolved（M1-01 语义模型收敛为 `SemanticParameters` 单一权威，四层投影引用它）
- targetElements: 领域类型单一来源
- actualElements: 同名/同义类型分散在 `core/types.ts`、`preset/types.ts`、`renderer/types.ts`、`scene`、`material` 多处
- affectedPackages: `src/core`, `src/preset`, `src/renderer`, `src/scene`, `src/material`｜affectedSpecifications: GAQ-13-02 §3.2、GAQ-02 系列｜owner: 架构负责人
- evidenceIds: `public-api-inventory.md` §3（各目录类型数：renderer 21 / material 19 / composition 17 / field 11 / geometry 11 / core 10 / preset 9）；`src/core/types.ts:89-104` JSDoc｜等级 **E2**
- description: 是 GAP-012/026 的上位问题。｜rootCause: 分层未定型｜impact: M1 契约化需同时收敛 5 处，工作量与回归风险集中｜resolutionStrategy: refactor｜workPackageIds: **M1-01**
- 解除条件：`docs/adr/ADR-IMP-011`（领域类型归属）落地 + 重复定义清单归零。

#### GAP-026 — 12 个真·零引用 barrel 且已漂移（**计划原称 8 个，范围已校正**）

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: identified（范围校正）
- targetElements: 目录级 `index.ts` 与实际引用一致
- actualElements: `src/` 下 22 个目录级 `index.ts` 中 **12 个零引用**；`geometry/index.ts` **并非零引用**（被 `src/index.ts:32` 引用，直接进入公共 API）；`preset/index.ts` 仅被 M0 新增测试引用；根入口含 **100 条具体路径 re-export + 16 条 barrel re-export**
- affectedPackages: 12 个 barrel + `src/index.ts`｜affectedSpecifications: GAQ-10-05、GAQ-13-02 §10.3｜owner: 包维护者
- evidenceIds: `module-inventory.md` §barrel 实况（含可复现取证命令）；`evidence/E-3/derived/public-api.json`（每个符号的 `declaredIn`）｜等级 **E2**
- description: 计划基于「8 个」的估计不成立；删除 barrel 不是零风险动作。｜rootCause: barrel 与根入口并存，无引用治理｜impact: 若按 8 个的估计清理会漏做或误删｜resolutionStrategy: refactor｜workPackageIds: **M1-02**
- 解除条件：逐个 barrel 有「删除/保留」决议，且 C-1 快照测试保持零漂移。

#### GAP-027 — 测试文件被 `tsconfig exclude` + `eslint project:null` 双重排除

- category: Verification Gap｜severity: High｜priority: P0｜status: **resolved**（M0 / C-4）
- targetElements: 测试代码与生产代码同等类型检查强度
- actualElements: 新增 `tsconfig.test.json` + `npm run typecheck:test`（当前 **0 error**）；`.eslintrc.json` 的 `no-restricted-imports` 规则同时覆盖 `src/**/*.test.ts`
- affectedPackages: 9 个 `*.test.ts` / 2,296 行（原口径 1,104 行）｜affectedSpecifications: GAQ-09-01、GAQ-12-03 §6｜owner: 测试负责人
- evidenceIds: `10-c-phase-guardrail-report.md`；`09-typecheck-test-{first-run,clean}.log`｜等级 **E3**
- description: 纳入 typecheck 后暴露 0 error → 说明历史测试本身类型正确，缺陷在**配置层**而非测试层。｜rootCause: 建测试时未纳入 `tsconfig` include｜impact: 已消除｜resolutionStrategy: remediate｜workPackageIds: **M0-06（C-4）**
- §8.3 达成度：①②③④ ✅；CI 侧（G-1）暂把 `typecheck:test` 记为 non-blocking，故 ⑤ 待 G-1/G-2。

#### GAP-028 — `perf.bench.test.ts` 30+ 墙钟断言位于默认 `npm test`

- category: Verification Gap｜severity: High｜priority: P1｜status: **in-progress**（D-5 已给处置，CI 分离待 G-1）
- targetElements: 功能性测试与性能断言分离，墙钟断言不得在共享 CI runner 上决定成败
- actualElements: `src/benchmarks/perf.bench.test.ts`（30 tests）仍在 `npm test` 中执行；D-5 以 observe-only 记录阈值现状
- affectedPackages: `src/benchmarks`, `vitest.config.ts`｜affectedSpecifications: GAQ-06-02、GAQ-09-08｜owner: 性能负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md` §D-5；`perf-baseline.json`｜等级 **E4**
- description: 硬约束禁止改 perf 阈值 → M0 只做处置建议与 CI 分离设计。｜rootCause: 基准与回归测试同文件｜impact: CI 上随机红（噪声）→ 团队会开始忽略红灯｜resolutionStrategy: remediate｜workPackageIds: **M0-13（G-1）**、M7-08
- 解除条件：`perf` 标签独立（`continue-on-error` / observe-only），功能测试仍为 blocking。
- M5 进度注（状态不变,仍 in-progress）：M5 **未新增任何墙钟断言**；新增基准全部 observe-only（`src/benchmarks/m5.baseline.test.ts` 与 `src/performance/m5.conformance.test.ts` 均无 `toBeLessThan(耗时阈值)`,只做「样本数>0/分位单调/结构齐全」类断言）；`perf.bench.test.ts:396-416` 两条与 `render-path.baseline.test.ts:150 results.length===4` 硬锚逐字未动；`fixtures.ts:BENCH_SCENARIOS` 未追加（M5-07 场景另立 `benchmarks/m5-scenarios.ts` + `gaq.perf-baseline/2` schema 并存）；分离处置仍属 M7-08。
- **M7-08 进度注**：本轮**只登记判定口径,不改测**（`evidence/M7/derived/M7-EXIT-GATE.md` §2）——回归判定复用既有 observe-only + not-verifiable 范式（固定迭代 + 预热 + 分位数 p50/p95,非单次墙钟;结构性指标 + 相对漂移,GH runner 数字不写基线）。**三禁严守**：未改 `perf.bench.test.ts` 阈值、未改 `vitest.config.ts` include、未动 `quality` 阻塞 job → 30 条墙钟断言**仍在默认 `npm test` 阻塞门禁内**,故本条保持 `in-progress`,偶发红噪风险未消除。真正 CI 分离（打 `perf` 标签 + `continue-on-error`）属需解冻 `vitest.config.ts` include 的裁定级改动,不在本轮范围。

#### GAP-029 — 真实渲染路径无任何性能测量

- category: Missing Capability｜severity: High｜priority: P0｜status: **resolved**（M0 / D-1～D-6，commit `cd9bef0`）
- targetElements: 覆盖 `createGenerativeArt → buildScene → draw` 的端到端耗时与内存基线
- actualElements: 新增 node stub-ctx harness + 4 场景固定基准 + `perf-baseline.json` + `perf-environment.md`（Apple M1 / node v24.13.0 / seed 20261209 / 1280×720 / dpr1 / 30 帧）
- affectedPackages: `src/benchmarks`, `src/core/runtime.ts`, `src/renderer/canvas2d.ts`｜affectedSpecifications: GAQ-06-02、GAQ-09-08｜owner: 性能负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md`；`perf-baseline.json`（flow 12L cpu .577ms p95 .967ms draw25 alloc7200；mesh 20L .741/1.103/41/12000；orbital 5L .059/.072/145/72/**Unavailable**；synthetic-60L 2.02/2.404/121/180000）｜等级 **E4（node-only，见 RSK-IMP-022）**
- description: 历史 bench 只覆盖**未接入运行时**的模块（GAP-013/014），等于测了不存在的路径。｜rootCause: harness 与真实调用链脱节｜impact: 已消除；同时暴露 **GAP-040**（51/60 preset 与 seed 无关）｜resolutionStrategy: new｜workPackageIds: **M0-06（D-1～D-4）**
- §8.3 达成度：①③④ ✅，② 部分（真实浏览器侧仍未测）→ 严格说这是**「建立了基线」的 resolved，不是「性能达标」的 resolved**；G-2 判定须按此措辞。
- M5 进度注（状态不变,仍 resolved）：M5-07 场景表扩至 **10 类**（`src/benchmarks/m5-scenarios.ts` schema `gaq.perf-baseline/2`,C0–C5 六档齐全,8 场景 collectable / 2 场景 worker/gpu 显式 `measurable:'not-verifiable'` + `blockedReason` 引 RSK-IMP-022）；既有 `fixtures.ts:BENCH_SCENARIOS.length===4` 硬锚逐字未动（`src/benchmarks/m5-scenarios.test.ts` 显式断言防漂移,`render-path.baseline.test.ts:150 results.length===4` 仍 PASS）；`m5.baseline.test.ts` 全部 observe-only,不追加墙钟断言,不给 GAP-028 添新债。

#### GAP-030 — `Scene` / `ArtCurve` 含闭包，不可结构化克隆 → Worker 化被架构阻断

- category: Boundary Violation｜severity: High｜priority: P0｜status: identified
- targetElements: `Scene` 可序列化（`structuredClone` / Transferable）
- actualElements: 曲线与图层持有函数引用（`runtime.ts:175-186` 构建出的 `Scene` 直接交给 renderer）
- affectedPackages: `src/core`, `src/scene`, `src/worker`｜affectedSpecifications: GAQ-03-01、GAQ-05-02｜owner: 架构负责人
- evidenceIds: `api-audit.md` §2（`Scene`/`ArtCurve` → `unstable / to-be-replaced-in-M2`）；`capability-matrix.md` §3 并行链断点｜等级 **E2**
- description: 函数不可克隆 ⇒ 任何 `postMessage(scene)` 抛 `DataCloneError`。M4-08 `src/worker/isolation.ts` 已建立 `CLONABLE_VIOLATION` 前置熔断器（`assertTaskIsolated` 拒绝含函数/闭包/symbol 的载荷）+ `envelope.ts` 的 `validateEnvelope` 封套级检出；但 Scene 序列化（M2-09）仍未交付，真实卸载仍阻断。｜rootCause: 用闭包表达可变参数｜impact: M4 整阶段的前置阻断｜resolutionStrategy: redesign｜workPackageIds: **M2-09**（Scene 序列化）
- 解除条件：M2-09 提供纯数据 Scene 表示 + 序列化测试通过。

#### GAP-031 — `DrawCommand` 全 `unknown` / `string`，无批处理信息

- category: Boundary Violation｜severity: High｜priority: P0｜status: in-progress
- targetElements: 绘制指令携带材质/变换/几何引用与批处理键
- actualElements: Render Graph 侧 `RenderCommand`（`geometryRef`/`materialRef`/`transformRef`/`sortKey`）已类型化并携带排序键；renderer `DrawCommand` 的 `path`/`style` 仍为 `unknown`（后端消费延后 M3）
- affectedPackages: `src/core/types.ts`, `src/renderer/*`, `src/render-graph`｜affectedSpecifications: GAQ-03-06、GAQ-04-01｜owner: 渲染负责人
- evidenceIds: `api-audit.md` §2 稳定性分级表；`07-b7-capability-jsdoc-report.md` §2（`SceneLayer` 的 `geometries`/`drawCommands`/`material` 全为 `unknown[]`）｜等级 **E2**
- description: 无类型即无优化依据——合批/实例化不可安全实施（F-1 禁止清单理由之一）。｜rootCause: 与 GAP-003 同源｜impact: M3 的 Renderer Contract 缺输入契约｜resolutionStrategy: redesign｜workPackageIds: **M2-06、M3-01**
- 解除条件：Render Graph 取代 `drawCommands`，且 `Scene` 公共类型无 `unknown[]`。
- **M2 进度（Step10）**：公共 `Scene` 已无 `drawCommands`（GAP-003 解除），`RenderCommand` 类型化 + `RenderOrderKey` 合成顺序一次物化（修每帧重排根因）；renderer `DrawCommand` 全类型化消费随 M3 Execution Plan 接线完成，故维持 `in-progress`。
- **M3-02 进度**：Canvas2D 经 `plan-adapter.ts` 按 Execution Plan 物化序消费 `RenderScene`，`canvas2d.ts` 依 `ordered` 门去每帧重排（顺序权威落到计划）；但 renderer 侧 `DrawCommand.path`/`style` 仍为 `unknown`（未携带材质/几何引用与批处理键），typed 批处理信息全量随 WebGL/WebGPU 后端接线（M3-03/04）落地，故维持 `in-progress`。

#### GAP-032 — `FPSMonitor` 只算平均 FPS

- category: Incomplete Implementation｜severity: Medium｜priority: P1｜status: **in-progress**（implemented (kernel, not wired):M5-02 `performance/frame-stats.ts` 已交付 P50/P95/P99 + `droppedRatio` + `longFrameCount` 纯函数内核;`monitor.ts` 公共出口 `FPSMonitorState` 回流延后 M5-06 接线窗口）
- targetElements: P50 / P95 / P99 帧时、丢帧率（GAQ-06-01 §7.3）
- actualElements: 仅有平均 FPS 计算；D 阶段已能在 harness 中算 p95（说明可实现但未回流生产代码）
- affectedPackages: `src/performance/monitor.ts`｜affectedSpecifications: GAQ-06-01 §7.3｜owner: 性能负责人
- evidenceIds: `perf-baseline.json`（含 `p95` 字段）；`11-d-phase-perf-baseline-report.md`；`capability-matrix.md` §2 GAQ-06 表｜等级 **E2**
- description: 平均 FPS 掩盖卡顿。｜rootCause: 监控层未与规范要求对齐｜impact: 自适应降级决策依据不足｜resolutionStrategy: remediate｜workPackageIds: **M5-02**（回流 monitor 公共出口延后 M5-06 接线）
- 解除条件：指标集与 GAQ-06-01 §7.3 一致且 M5-01 预算体系可消费。
- M5 进度（kernel, not wired）：`frame-stats.ts` 提供 `computeFrameStats`/`percentile`（GAQ-06-01 §7.3 六项齐全,空样本返回全 `NaN` 不用 0,避免「完美 0 卡顿」假象）;`frame-stats.test.ts` 用 `[16.67×99, 500]` 反例证明「平均 FPS 掩盖卡顿」即 GAP-032 修复证据本体。`monitor.ts` **一行未改**（现态由 `src/performance/monitor.characterization.test.ts` 锁定:公共 `FPSMonitorState` 无 `p50/p95/p99` 字段）——回流至 `FPSMonitorState` 属 M5-06 接线窗口,触碰即动 `perf.bench.test.ts:353` 墙钟靶点。

#### GAP-033 — `seed` 默认 `Date.now()`，默认路径不可复现

- category: Contract Drift｜severity: High｜priority: P0｜status: identified
- targetElements: 同一输入产生同一输出（PGOV-022 可复现性）
- actualElements: `src/core/config.ts:55` `seed: config.seed ?? Date.now()`；基准 harness 靠显式传 `FIXED_SEED = 20261209` 规避
- affectedPackages: `src/core/config.ts`, `src/geometry`, `src/field`, `src/motion`｜affectedSpecifications: GAQ-01-04、GAQ-02-01｜owner: Runtime 负责人
- evidenceIds: `api-audit.md` §1 #14；`11-d-phase-perf-baseline-report.md`；`src/determinism.test.ts`｜等级 **E2**
- description: 「支持确定性」的声明在默认配置下不成立。｜rootCause: 追求「每次不同」的视觉效果｜impact: 缺陷不可复现、快照测试不可用｜resolutionStrategy: remediate｜workPackageIds: **M1-01、M1-11**
- 解除条件：默认 seed 固定（或显式 `random` 开关），**M0 禁止改默认值**（F-1「`seed` 默认值变更」条目）。

#### GAP-034 — `stop()` 后 `start()` 静默失败，无重启能力

- category: Lifecycle Gap｜severity: Medium｜priority: P1｜status: identified
- targetElements: 可暂停/可停止/可重启的实例生命周期
- actualElements: `lifecycle.ts:25` `[STOPPED]: [DESTROYED]` 是唯一出边；`runtime.ts:128-130` 两层守卫均失败即 `return`（不抛错、不告警）
- affectedPackages: `src/core/{lifecycle,runtime}.ts`｜affectedSpecifications: GAQ-01-01、GAQ-01-03｜owner: Runtime 负责人
- evidenceIds: `api-audit.md` §1 #13；`src/core/core.test.ts`（14 tests 锁定当前迁移表）｜等级 **E4**
- description: 静默失败使调用方无法察觉状态机拒绝。｜rootCause: 迁移表未定义 `STOPPED → RUNNING`｜impact: 播放器/轮播类场景无法复用实例｜resolutionStrategy: remediate｜workPackageIds: **M1-10**
- 解除条件：重启路径有明确契约（新增合法迁移或抛错），且 `core.test.ts` 同步更新。

#### GAP-035 — `docs/API_REFERENCE.md` 被 HEAD 删除致 README 坏链 + §11 断链

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **resolved**（M0 / F-4）
- targetElements: README 与 GAQ-00-01 §11 的引用全部可解析
- actualElements: `docs/API_REFERENCE.md` 已在历史 commit 中删除；`docs/writing-block.md:615-627`（GAQ-00-01 §11）指向 **11 份已删除的旧规范文件**
- affectedPackages: `README.md`, `docs/`, `docs/writing-block.md`｜affectedSpecifications: GAQ-10-07、GAQ-00-01 §11｜owner: 文档负责人
- evidenceIds: `git log --diff-filter=D -- docs/API_REFERENCE.md`；计划 F-2/F-4 条目；`evidence/F-2/derived/spec-index.json`（110 文件中无 API_REFERENCE）｜等级 **E2**
- description: 文档层存在两类断链（API 文档缺失 + 规范关联表过期）。｜rootCause: 曾批量清理 docs 未回写引用｜impact: 读者与后续 ADR 引用落空｜resolutionStrategy: remediate｜workPackageIds: **M0-10（F-4 选 A：恢复 + 历史快照声明头；F-2 修 §11 断链）**
- 解除条件：两处链接均可解析，且恢复的 API_REFERENCE 带「历史快照，非权威」声明。
- §8.3 达成度：①②③④ ✅ —— F-4 从 `5b35032`（末次修改 **2026-10-29**，删除于 `74467f5`／2026-12-09 21:24）恢复 `docs/API_REFERENCE.md` 正文 451 行 + 20 行「历史快照，非权威」声明头（现 **471 行**）；README 链接保留并加 ⚠ 注；GAQ-00-01 §11 引用的 **14 份规范全部可在 `docs/specs/INDEX.md` 解析**（脚本核对，缺失 0）。⑤⑥ 留 G-2。取证：`docs/baseline/2026-12-09/14-f4-api-reference-report.md`
- 残余偏差（如实登记）：计划 F-4 建议措辞为「**2026-10-07 之前**」，与 `git log` 实测的 2026-10-29 不符，声明头按实测改写；恢复件行号因声明头下移 **+20**（原 41/62 → 现 61/82）。README 的 `./LICENSE` 坏链**不属本条**，归 GAP-018 / B-3。

#### GAP-036 — 4 条依赖方向违规（scene/css → `core/types`；canvas2d → `material/resolver` 等）

- category: Dependency Violation｜severity: High｜priority: P0｜status: identified
- targetElements: GAQ-00-01 §5.1 单向依赖（上层 → 下层，禁反向）
- actualElements: **11 条违规**（VALUE 4 条 / TYPE 7 条）；计划点名的 4 条全部证实且已被扩展
- affectedPackages: `src/scene`, `src/css`, `src/renderer`, `src/material`, `src/geometry`, `src/field`, `src/composition`, `src/preset`, `src/plugin`｜affectedSpecifications: GAQ-00-01 §5.1、GAQ-13-02 §6.1｜owner: 架构负责人
- evidenceIds: `dependency-violations.md`（11 条全表 + VALUE/TYPE 判定依据）；`dependency-graph.md`（48 条唯一边 / 202 处引用 / 2 个双向环 / 6 个本质 3-节点环）｜等级 **E2**
- description: 计划「类型层本身无环」的表述**仅对纯 `types.ts` 子图成立**，推广到目录级即被证伪。｜rootCause: `core` 同时承担「类型层」与「运行时主干」双角色（见 GAP-049）｜impact: M1/M2 的迁移顺序受环路约束｜resolutionStrategy: remediate｜workPackageIds: **M1-01、M2-01、M3-01**
- 解除条件：C-5 守卫覆盖全部 11 条（当前仅 3 条命中）且违规数归零。

#### GAP-037 — M0 WP 编号在 GAQ-12-01 §5.2 与 PLAN §6.3 间冲突

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **planned**（M0 / F-5 —— ADR-IMP-020 §11 步骤 5 补做）
- targetElements: 同一 WP 在规范与计划中编号一致
- actualElements: 两套编号并存，M0 引用时需双写
- affectedPackages: `docs/`｜affectedSpecifications: GAQ-12-01 §5.2、PLAN §6.3｜owner: 治理负责人
- evidenceIds: 计划 E-4 点名；`docs/IMPLEMENTATION_PLAN.md:345`（M0-14 行）｜等级 **E1**
- description: 属规范侧不一致，代码零影响。｜rootCause: 计划制定早于 GAQ-12 系列定稿｜impact: Backlog / ADR / CI 引用可能错位｜resolutionStrategy: accept-deviation（在 ADR-IMP-020 中正式选定权威编号源）｜workPackageIds: **M0-08（F-6 / ADR-IMP-020）**
- 解除条件：ADR 定稿并在 `docs/specs/INDEX.md` 标注权威源。
- §8.3 达成度：**5/6 已达成** —— (a) 权威源已选定并 Accepted（`ADR-IMP-020` Metadata `Status: Accepted`，`045bd70`）；(b) 冲突已在 `docs/specs/KNOWN-ISSUES.md:68` 登记（KI-06 类，MR3）；(c) tracker 已按 **MR1** 固定 8 列落地（`docs/governance/wp-tracker.md` §1，M0 / F-5）；(d) Issue 模板已按 **MR2** 提供 `M0-01..M0-14` 勾选清单；(e) 全部登记册/报告的 WP 引用可反查该表。
- 残余偏差（如实登记）：**① 本条解除条件的字面要求「在 `docs/specs/INDEX.md` 标注权威源」由 M0 / F-5 补做（见该文件头部引用块），但 GAQ-12-01 §5.2 侧的「PLAN WP ID 映射」列仍未加 —— 属 ADR §11 步骤 6，明确排到 M8**（ADR 定稿时即为 M8，非本次遗漏）；**② ADR-IMP-020 §11 步骤 5（本条状态迁移）与步骤 3（tracker 落地）在 E-6/F-2 两批均未执行**，本批 F-5 才补做，故本条从 `analyzing` 直接跳至 `planned`，中间无 `in-progress` 记录 —— 已写入 `15-f5-governance-report.md` §5；**③ ADR `:25` / `:172` 自述计划含 37 项步骤，实测计划 `### [A-G]-N` 标题共 39 个（无重号）→ 数字偏差，已在 ADR 内就地标注**。

### 2.4 M0 执行期间一手实测新增（GAP-038 ～ GAP-053）

#### GAP-038 — `CHANGELOG` 版本声明与 registry 实际状态不一致

- category: Contract Drift｜severity: High｜priority: P1｜status: **resolved**（M0 / B-3 提交2）
- targetElements: 版本历史 = 已发布事实
- actualElements: 原缺陷态 —— `CHANGELOG.md:10` 声明 `[2.0.0] — 2026-10-07`，而 `package.json:3` = `0.0.0`；A-0 核实 registry 状态与二者均不符。修复后：`CHANGELOG.md` 顶部加「版本口径声明」，`[2.0.0]` / `[1.0.0]` 两个标题追加 `｜ 历史声明（未发布，能力未验证）`，`[0.0.0]` 标注为占位版本，新增 `[0.1.0] — 2026-12-10（M0 基线冻结点，尚未发布）`；`package.json` 同步为 `0.1.0`
- affectedPackages: `CHANGELOG.md`, `package.json`｜affectedSpecifications: GAQ-10-09、GAQ-10-10｜owner: 包维护者
- evidenceIds: `00-npm-publish-status.md` §3（并写明「登记 GAP-038」的处置）；`evidence/B-3/raw/`（`### 3. CHANGELOG 版本节与降级标注` 段实测「标注节数=2」）｜等级 **E3**
- description: 与 GAP-018 的区别：GAP-018 是包字段缺失，本条是**对外历史记录不实**。｜rootCause: CHANGELOG 记的是设计里程碑而非发布｜impact: 一旦发布即产生错误的 semver 历史，不可逆 → 现在任何读者都会先看到「从未发布」的声明｜resolutionStrategy: remediate｜workPackageIds: **M0-04（B-3 提交2）**、M8-08
- 解除条件：用户就 version 取值决策后，CHANGELOG 与 `package.json`、registry 三者一致 ✅ —— 决策已下达（`0.1.0`），三者现均为「未发布，首个版本 `0.1.0`」。**保留事项**：历史节的原文未删除，若 M8-08 真要发布，必须再核对这些能力是否已具备 E4 证据（否则该节须移入 `docs/registers/` 而非 CHANGELOG）。
- §8.3 达成度：①（历史记录不再声称已发布）②（版本语义自洽）③（`npm run test` 127 passed 与五项基线不变，见 `evidence/B-3/raw/`）④（取证已归档）✅；⑤ GAQ-10-09/10 规范文本未改 → 留 M8-06；⑥ 留 G-2 人工评审。

#### GAP-039 — `package-lock.json` 数据损坏，阻断 `npm ci`

- category: Verification Gap｜severity: Critical｜priority: P0｜status: **resolved**（M0 / A-2，commit `6f67056`）**根因未查明，保留观察**
- targetElements: `npm ci` 可从 lockfile 完整安装
- actualElements: 7 个平台可选依赖条目为残缺空壳 → 已精确移除；修复后 `npm ci` 成功
- affectedPackages: `package-lock.json`｜affectedSpecifications: GAQ-12-03 §6、GAQ-10-06｜owner: 维护者
- evidenceIds: `02-npm-ci-BLOCKED.md`（§阻断现场 + §105 新增登记 + §196 保留说明）｜等级 **E3**
- description: 可复现构建的前提曾被破坏。｜rootCause: **推测**为历史 `npm install` 时这 7 个平台包 tarball 拉取失败留下空壳——未经证实，故不写为结论｜impact: 任何 CI 首步即失败｜resolutionStrategy: remediate｜workPackageIds: **M0-04（A-2）**
- 解除条件：跨平台（linux/darwin/win32）各跑一次 `npm ci` 通过 → 需 CI（GAP-022）提供证据，故本条严格说处于「已修复但未跨平台验证」。

#### GAP-040 — 51/60 个 preset 与 `seed` 完全无关

- category: Semantic Drift｜severity: High｜priority: P0｜status: identified
- targetElements: 同一 preset 在不同 seed 下产生不同（但可复现）的输出
- actualElements: `runtime.ts:183` `basePhase = seed.range(0, TAU)` 传入全部 builder，但 `scene/math-scene-builders.ts` **无任何随机源**（`grep 'Math.random|createRng|rng|seed'` = 0），52 个导出 builder 中仅 `buildLissajousScene` 读取该参数 → **51 个忽略**；`seed` 实际只对 `runtime.ts` 内 7 个局部 builder 生效
- affectedPackages: `src/scene/math-scene-builders.ts`, `src/core/runtime.ts`｜affectedSpecifications: GAQ-02-01、GAQ-07-02｜owner: 架构负责人
- evidenceIds: `06-b5-lint-fix-report.md` §5（5 步证据链 + `buildRoseScene` L119-128 硬编码常量样例）｜等级 **E4**
- description: 「生成式」在这 51 个 preset 上退化为「固定图形」；且既有确定性断言对它们**恒真**，无区分力。｜rootCause: builder 直接硬编码常量，未接入 seed 上下文｜impact: 核心卖点失真；测试绿灯具误导性｜resolutionStrategy: redesign｜workPackageIds: **M1-16、M2-01**（与 Semantic Pipeline 同批）
- 解除条件：每个 preset 的输出对 seed 敏感且有区分力断言；**M0 禁止修**（会改变 51 个 preset 的公共可观察输出，违反 ADR-IMP-024）。

#### GAP-041 — `autoInit()` 无实参调用抛 `ReferenceError`

- category: Incomplete Implementation｜severity: High｜priority: P1｜status: **resolved**（M6-16 修复;`verified` 需真实浏览器,故只记 resolved）
- targetElements: `autoInit()` 默认在文档中承诺「自动扫描 DOM」
- actualElements: 无实参调用在 node 环境抛 `ReferenceError`（`document` 为默认参数，调用时才求值）
- affectedPackages: `src/adapter/auto/index.ts`, `src/auto.ts`｜affectedSpecifications: GAQ-08-01、GAQ-10-05 §14.3｜owner: Adapter 负责人
- evidenceIds: `08-b2-c2-auto-entry-report.md` §5（含「M0 不修——修复会把『抛错』变为静默无操作」的取舍）；`src/auto.test.ts` 中标注 `KNOWN DEFECT GAP-041` + `TODO(M6-16)`｜等级 **E4**
- description: 缺陷在 B-2 修复入口后才**可达**（此前模块为空）。｜rootCause: 默认参数直接引用 `document`｜impact: SSR/Node 消费者 `import` 后调用即崩｜resolutionStrategy: remediate｜workPackageIds: **M6-16**
- 解除条件：显式传 `root` 可正常工作 + 无实参在非浏览器环境安全降级，两者均有测试。
- M6 进度注（状态 identified → resolved）：M6-16 移除 `autoInit` 的 `= document` 默认参数，作用域改在函数体内解析；无 `document` 且无实参 ⇒ 返回空 `instances` + no-op `destroy`，不再抛 `ReferenceError`。§8.3 达成度：`src/auto.test.ts` 中原 `KNOWN DEFECT GAP-041` + `TODO(M6-16)` 用例已按计划逐字翻转为 `not.toThrow()` + `instances.size === 0`，describe 名改为 `GAP-041 fixed in M6-16`，全量用例零回归；`src/auto.ts`（16 行,公共导出面仍只有 `autoInit`）、`tsup.config.ts`、`package.json` 未动，`check-exports-artifacts.mjs` 的 `./auto` 断言仍 PASS。遗留：真实浏览器 DOM 下的自动扫描与 custom-elements 升级时序属 M7 E2E，按 §0 口径记 `resolved` 不记 `verified`。

#### GAP-042 — tsup dts 拆分使发布产物数（14）多于预期且名称不稳定

- category: Compatibility Gap｜severity: Medium｜priority: P1｜status: identified
- targetElements: 产物清单稳定可预期（`files` 与 `exports` 对齐）
- actualElements: 12 → **14**，新增 `auto-<hash>.d.ts` / `auto-<hash>.d.cts`（**哈希名 chunk**）。
  **E-4 期间实时复现**：仅修改 `src/core/types.ts` 的注释后重新构建，chunk 名即由
  `auto-UnPBPQgH.d.ts` 变为 `auto-T10vRhP0.d.ts`（无任何 API 变化）→ 证明文件名对内容变更敏感
- affectedPackages: `tsup.config.ts`, `package.json:files`｜affectedSpecifications: GAQ-10-03、GAQ-10-10｜owner: 包维护者
- evidenceIds: `08-b2-c2-auto-entry-report.md` §6；`public-api-inventory.md` §5；`dist` 实测 `ls`｜等级 **E3**
- description: chunk 名随内容变化 → 依赖具体文件名的下游（锁文件、CDN 预热）不稳定。｜rootCause: B-2 让 `auto.d.ts` 有了真实导出后 tsup 才开始分割｜impact: 发布物与 `files` 声明不一致｜resolutionStrategy: remediate｜workPackageIds: **M1-02、M8-02**
- 解除条件：`npm pack --dry-run` 清单与 `exports` 一致且无未声明文件。
- **M8-02 进度注**：已取证 `evidence/M8-02/raw/npm-pack.txt`（实测 **17 files** = dist 14 + LICENSE + README + package.json；`check-exports-artifacts.mjs` PASS → 无幽灵/无漏声明，本条「未声明文件」子句已满足）。核实定性：hash 名 chunk 仅破坏 A-6 式 `dist-sha256` **逐字节可复现**基线，**不影响公共类型出口集合**（消费者按包名解析 `index.d.ts` 的 `export{}` 名集，175 快照不滚动）→ 属可复现构建卫生问题而非 API 缺陷。最小实验判定：tsup 8.5.1 在 `splitting:false` 下无 dts chunk 确定性命名开关，任何强制合并/重命名都会重写 `dist/index.d.ts` import 结构、撞 byte-for-byte 等价前提 → 按「即破裂即 revert」**本批不改 `tsup.config.ts`**。状态 `identified → in-progress`；真修复（api-extractor / 单入口 re-export / 发布脚本后置规范化）属需评估的构建变更。详见 `evidence/M8-02/derived/GAP-042-experiment.md`。

#### GAP-043 — 发布的 `d.ts` 依赖 `@webgpu/types` 全局，消费者侧不可独立编译

- category: Compatibility Gap｜severity: High｜priority: P0｜status: identified
- targetElements: 消费者只需安装本包即可通过 `tsc`
- actualElements: `tsconfig.json` 的 `types: ["@webgpu/types"]` 是**本包**编译前提；发布的 d.ts 引用 `GPUDevice` 等全局类型，而该包未在 `dependencies`/`peerDependencies` 中提供类型来源
- affectedPackages: `dist/*.d.ts`, `package.json`, `tsconfig.json`｜affectedSpecifications: GAQ-10-04、GAQ-10-10｜owner: 包维护者
- evidenceIds: `08-b2-c2-auto-entry-report.md` §5 邻域（High 定级说明）；`src/public-api.snapshot.test.ts:45` 注释（「本测试只关心有哪些导出名，不关心跨包全局是否可解析（见 GAP-043）」）｜等级 **E3**
- description: 这是**发布阻断级**问题，但需 M8-03 的 consumer test 才能给出 E4 证据。｜rootCause: 无独立消费者验证环节｜impact: 用户 `tsc` 报「找不到 GPUDevice」｜resolutionStrategy: remediate｜workPackageIds: **M8-03**（+ M0 只登记）
- 解除条件：`examples/` 消费者工程在纯净 `npm i @regalpine/generative-art` 下 `tsc` 通过。
- M8-03 进度注（状态 identified → **in-progress**）：`examples/consumer`（`"types": []` + `"skipLibCheck": false`）实测泄漏面**大于**原预估两名字——除 `requestWebGPUDevice` 返回签名（根源 `src/renderer/webgpu/pipeline.ts`）外，公共导出类型 `WebGPUBlendParams`（根源 `src/renderer/webgpu/material.ts`）亦引用 `GPUBlendFactor`/`GPUBlendOperation`。两处均以**不导出的**结构性类型收敛（字面量联合 + `as unknown as` 透传，运行时擦除）：`src/index.ts`/`src/renderer/index.ts` 零 diff、175 快照 + 两张 inline 未滚动、dist JS 逐字节相同（`check-dist-ast-equivalence.mjs` PRE..POST）、root `tsc` 0 error、consumer `tsc` **EXIT=0**。证据 `evidence/M8-03/`。**唯一未闭合项**：解除条件要求的 registry 纯净 `npm i` 依赖 M8-09 发布（只有用户能推进）→ 暂留 `in-progress` 不虚报 `resolved`。

#### GAP-044 — Preset 注册链从不调用校验 + 白名单滞后

- category: Verification Gap｜severity: Medium｜priority: P1｜status: **in-progress**（M6-05/06 在扩展注册链记录诊断;`preset/registry.ts` 自动注册链未动）
- targetElements: 注册即校验（fail-fast）
- actualElements: `registry.ts:66-68` 的自动注册循环**无 `validatePreset` 调用**；`validation.ts:81-85` 只认 **12 项** geometry type，与 60 个内置 preset 的专业曲线类型不符 → 实测 **52 条 warning / 0 error**
- affectedPackages: `src/preset/{registry,validation}.ts`｜affectedSpecifications: GAQ-07-02｜owner: Extension 负责人
- evidenceIds: `api-audit.md` §1 #11（C-3 输出 `{total:60, errors:0, warnings:52, byField:[['geometry.type',52]]}`）；`10-c-phase-guardrail-report.md`｜等级 **E4**
- description: 校验函数存在但不在关键路径上，等价于无校验。｜rootCause: 白名单随早期 8 个 preset 写成，后续 52 个 preset 未回写｜impact: 用户自定义 preset 的错误不会被发现｜resolutionStrategy: remediate｜workPackageIds: **M1-16**
- 解除条件：注册链调用校验且 60/60 无 warning；**计划原预期「会报 error」已被实测证伪**（0 error / 52 warning）。
- M6 进度注（状态 identified → in-progress,归因仍 **M1-16**）：M6-05/06 让扩展侧注册链不再静默 —— `src/extension/registry.ts` 的冲突/版本/环检测经 `src/extension/diagnostics.ts` 落`registry.conflict`、`version.incompatible`、`dependency.cycle`、`permission.denied`、`lifecycle.rolled_back` 事件并汇总为 `buildExtensionDiagnosticReport()`（schema `gaq.ext-metrics/1`）；但 `src/preset/registry.ts:66-68` 的顶层自动注册链**仍不调用 `validatePreset`**，12 项 geometry 白名单 vs 60 preset 的 52 warning 未收口（本切片 `core/runtime.ts` 与 `preset/built-in.ts` 全程未改，`preset-baseline.test.ts` 三处硬锚逐字复核见 `m6.conformance.test.ts` ⑤ 段）→ 只推进到 `in-progress`。另发现 `package.json:36-39` 的 `sideEffects` 把该顶层注册声明为无副作用，存在 tree-shaking 掉注册的隐患，属 M8 包治理（ADR-IMP-017）范畴，本切片不改、不新增 GAP。

#### GAP-045 — D-1 ctx 方法清单是能力超集，基准集覆盖率不足

- category: Verification Gap｜severity: Medium｜priority: P2｜status: identified（defer → M3）
- targetElements: 基准场景覆盖 Canvas2D 实际使用的全部 ctx 能力
- actualElements: 计划 D-1 列出 14 个方法（超集），4 个固定场景实际触达 **10/14（71%）**，渐变与闭合路径分支未被测量
- affectedPackages: `src/benchmarks/`｜affectedSpecifications: GAQ-06-02、GAQ-09-08｜owner: 性能负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md` §D-1（ctx 触达矩阵）；`perf-baseline.json` 中 orbital 的 `Unavailable` 字段｜等级 **E4（node-only）**
- description: 未触达分支的性能特征未知。｜rootCause: 场景集按计划硬约束固定为 4 个｜impact: M3 的后端对比可能低估渐变/闭合路径成本｜resolutionStrategy: defer｜workPackageIds: **M3-02、M3-11**
- 解除条件：场景集扩含渐变与闭合路径且各分支均有指标。

#### GAP-046 — `vitest.config.ts:12` 排除 `src/**/index.ts` 导致覆盖率虚高

- category: Verification Gap｜severity: Medium｜priority: P2｜status: identified
- targetElements: 覆盖率统计包含全部生产文件
- actualElements: coverage `exclude` 含 `'src/**/index.ts'` → 22 个 barrel 文件（含已进入公共 API 的 `geometry/index.ts`）不计入分母
- affectedPackages: `vitest.config.ts`｜affectedSpecifications: GAQ-09-01、GAQ-06-01 §4.3（Unknown 不得解释为零）｜owner: 测试负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md`；`vitest.config.ts:12` 原文；`module-inventory.md` §barrel 实况｜等级 **E2**
- description: 排除 barrel 有一定惯例合理性，但**未在配置中声明理由**，且 M0 不修（硬约束禁止改 `vitest.config.ts` include）。｜rootCause: 沿用初始配置｜impact: 覆盖率数字不可与后续阶段直接比较｜resolutionStrategy: remediate｜workPackageIds: **M7-01**
- 解除条件：覆盖率报告区分「可测代码」与「纯 re-export」，或给出显式排除理由。

#### GAP-047 — 场景构建函数全为 `runtime.ts` 私有，无单元级可测入口

- category: Incomplete Implementation｜severity: High｜priority: P1｜status: identified
- targetElements: `buildScene` / `buildFlow` / `buildMesh` / `buildOrbital` / `buildAtmosphere` 可独立测试
- actualElements: 全部为文件内私有函数；只能通过 `createGenerativeArt()` 完整启动路径间接进入
- affectedPackages: `src/core/runtime.ts`（628 行）, `src/scene/math-scene-builders.ts`（814 行）｜affectedSpecifications: GAQ-09-02、GAQ-12-03 §6｜owner: Runtime 负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md`（正因如此，`gaq.scene.build.duration` 记为 **derived** 而非 measured，含 renderer 初始化）｜等级 **E2**
- description: 无法把「构建耗时」与「渲染耗时」干净分离。｜rootCause: 构建逻辑内联在 628 行 runtime 中｜impact: 性能指标归因受限；技术债条目见 `technical-debt.md`｜resolutionStrategy: refactor｜workPackageIds: **M1-15**
- 解除条件：builder 提为可导出（或内部可注入）单元，并有独立基准指标。

#### GAP-048 — 性能基线未在 `--expose-gc` 下采集

- category: Verification Gap｜severity: Medium｜priority: P2｜status: **in-progress**（implemented (kernel, not wired):M5-05 `performance/memory.ts` 已建 `probeGcCapability` 注入接缝 + `PressureLevel` 六档 + `Reservation` 幂等;真实 `--expose-gc` 采集延后 M7-08）
- targetElements: 内存指标可归因（分配量 vs 存活堆）
- actualElements: `perf-baseline.json` 的 `alloc` 字段来自 `performance.measureUserAgentSpecificMemory`/`heapSize` 差值，**GC 时机不可控**
- affectedPackages: `src/benchmarks/`｜affectedSpecifications: GAQ-06-02、GAQ-09-08｜owner: 性能负责人
- evidenceIds: `11-d-phase-perf-baseline-report.md` §D-3（「记入 GAP-048」）；`perf-environment.md`（node v24.13.0，未加 `--expose-gc`）｜等级 **E4（node-only）**
- description: 分配量趋势可信，绝对值不可作门禁阈值。｜rootCause: 可控 GC 属 benchmark 框架职责｜impact: 若被误当阈值会产生随机红｜resolutionStrategy: defer｜workPackageIds: **M5-05**（真实采集延后 M7-08）
- 解除条件：`--expose-gc` 下的分配/存活双指标 + 至少 5 次重复的离散度。
- M5 进度（kernel, not wired）：`memory.ts` 提供 `probeGcCapability(host)`（只显式探测 `host.gc`,**不 fallback** `process.memoryUsage`——仓库无 `@types/node`）;`buildMemoryReport` 在无 gc 时**强制** `state:'not-verified'` + `liveBytes:'Unavailable'`（不假 PASS,不提供误导性 `totalUsedBytes` 聚合 GAQ-06-05 §9.1）。当前 node 默认环境 `globalThis.gc===undefined` → `exposeGcAvailable===false`,`memory.test.ts`/`stress.test.ts` 锁定该诚实态。真实 `--expose-gc` 采集与 ≥5 次重复离散度延后至 M7-08 CI 容器化。

#### GAP-049 — `core` 双角色导致唯一真实运行时环路

- category: Dependency Violation｜severity: High｜priority: P0｜status: identified
- targetElements: GAQ-00-01 §5.1 严格单向（下层不得引用主干，主干不得反向引用下层实现）
- actualElements: `core` 既是**类型层**（`core/types.ts`，被 scene/css 反向引用）又是**运行时主干**（`core/runtime.ts`）；`geometry → core/{math,seed}` 为 **VALUE** 级（4 处值导入）⇒ `core ↔ geometry` 是**唯一真实运行时双向依赖**；`core ↔ scene` 仅构成**模块图/类型层环路**（全为 `import type`）；C-5 守卫 pattern 未覆盖 `core/math`、`core/seed`
- affectedPackages: `src/core/{types,runtime,math,seed}.ts`, `src/geometry`, `src/scene`｜affectedSpecifications: GAQ-00-01 §5.1、GAQ-13-02 §6.1｜owner: 架构负责人
- evidenceIds: `dependency-violations.md` §VALUE/TYPE 表 + §C-5 覆盖评估（11 条中仅 3 条命中）；`dependency-graph.md` §双向环｜等级 **E2**
- description: M0 最重要的架构结论之一，直接决定 M1/M2 迁移顺序。｜rootCause: `core` 未拆分为 `core/types` 与 `core/runtime` 两个包内边界｜impact: 任何 `geometry` 侧改动都可能牵动 runtime 初始化顺序（真实 bundle 环）｜resolutionStrategy: redesign｜workPackageIds: **ADR-IMP-009 → M1-01、M1-02**
- 解除条件：`core` 角色拆分或显式允许清单 + C-5 pattern 覆盖 `core/math`/`core/seed`。
- **不做的事**：M0 不扩大守卫 pattern —— 扩到 `**/core/*` 会把合规的 `adapter → core/runtime` 也判为违规；需要的是六层归属定义而非更多 pattern。

#### GAP-050 — `marketplace/` 仅由公共入口 re-export，零生产调用点

- category: Missing Capability（对外承诺）｜severity: Medium｜priority: P2｜status: **in-progress**（M6-07 Repository/package + loader 有界化交付,生产调用点仍为 1）
- targetElements: 对外导出的能力应有可使用方法
- actualElements: `marketplace/index.ts` 176 行（含 `createMockMarketplaceAPI`）**仅**被 `src/index.ts:247` re-export，生产代码 0 调用
- affectedPackages: `src/marketplace`, `src/index.ts`｜affectedSpecifications: GAQ-07-07、GAQ-00-01 §3.5｜owner: Extension 负责人
- evidenceIds: `module-inventory.md` §目录清单（`marketplace` 被引用文件数 = **1**）；`public-api-inventory.md` §3（8 符号）；`api-audit.md` §2（`internal-candidate`）｜等级 **E2**
- description: mock API 出现在公共面等于承诺了未实现的分发能力。｜rootCause: 预研代码随导出面一并暴露｜impact: M1 收窄导出面的明确候选｜resolutionStrategy: accept-deviation（M0 只登记；M1 决定 `@internal` 或移除）｜workPackageIds: **M1-02、M6-07**
- 解除条件：给出 `@internal` 标注 / 移除 / 真实实现三选一的 ADR 或 WP 结论。
- M6 进度注（状态 identified → in-progress,归因仍 **M1-02**）：M6-07 交付 `src/marketplace/repository.ts`（`PresetRepository` + InMemory/Remote 两实现，fetch-like 由调用方注入，不依赖 DOM 全局）与 `package.ts`（`encodePresetPackage` / `decodePresetPackage` + manifest 白名单校验）；就地改造 `src/marketplace/index.ts`：无界 `Map` → `createBoundedCache`、TTL 走注入 `PerfClock`、同 URL 并发经 `beginCreate/endCreate` 去重（实测 8 并发 ⇒ fetch 调用 ≤ 1），3 个既有导出补 `@experimental` JSDoc 而符号名不变。导入结果**绝不写入全局 `presetRegistry`**，只提供调用方显式触发的 `adoptInto(registry)` ⇒ `preset-baseline` 的 60 项基线不受影响。真实服务端分发仍缺 → 已登记于 `M6_DEFERRED_WP` 与 AC-002/005 之外的 `not-verified` 半段；`@internal` 或移除的裁决仍归 M1-02。

#### GAP-051 — `css/` 在 109 份规范中无对应条目

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: identified
- targetElements: 每个生产目录可映射到至少一份规范（GAQ-13-02 §11.1）
- actualElements: `css/` 3 文件（parser + responsive + index；行数以 E-1 派生为准，现 321，
  2026-12-11 因 `appearance` 接线在 `css/parser.ts` 新增 `--ga-*` 映射而由 230 增长，
  行数须注明刷新日期的口径见 GAP-056）在
  `evidence/F-2/derived/spec-index.json` 的 109 个 GAQ 编号中**找不到对应条目**
- affectedPackages: `src/css`｜affectedSpecifications: 无（缺口本身）；邻近 GAQ-01-04、GAQ-08-14｜owner: 文档负责人
- evidenceIds: `module-inventory.md` §GAP-051（含逐目录 GAQ 映射表）；`evidence/F-2/derived/spec-index.json`｜等级 **E2**
- description: 属「未被规范覆盖的实现自由区」——改它不会违反任何规范，也不会被任何规范约束。｜rootCause: 实现先于规范补齐｜impact: M1 的 CSS 变量接入点（M1-11 要求预留）缺少契约依据｜resolutionStrategy: remediate｜workPackageIds: **ADR-IMP-009 → M1-11**
- 解除条件：为 CSS 变量能力补规范条目，或在 ADR 中确认其归属并写入 `docs/specs/KNOWN-ISSUES.md`。

#### GAP-052 — VALUE 级下层→主干依赖未被守卫覆盖

- category: Dependency Violation｜severity: Medium｜priority: P1｜status: identified
- targetElements: C-5 的 `no-restricted-imports` 覆盖全部目录
- actualElements: `composition → core/seed`、`field → core/math`、`geometry → core/{math,seed}`、`renderer → material/resolver` 均为 **VALUE** 导入；而 `composition` / `preset` / `renderer` / `plugin` **不在守卫 `files` 范围内**
- affectedPackages: `.eslintrc.json`, `src/composition`, `src/field`, `src/renderer`, `src/preset`, `src/plugin`｜affectedSpecifications: GAQ-00-01 §5.1｜owner: 架构负责人
- evidenceIds: `dependency-violations.md` §C-5 覆盖评估（11 条违规中 8 条未覆盖，含 4 条 VALUE 级 High）｜等级 **E2**
- description: 守卫存在但覆盖不全 → 新违规会静默通过。｜rootCause: 守卫按已知违规点写，未按六层归属写｜impact: M1 期间的架构回退不可见｜resolutionStrategy: remediate｜workPackageIds: **M1-01（随六层定义补守卫）**
- 解除条件：守卫覆盖全部目录且首次运行为 0 error（当前为基线豁免态）。

#### GAP-053 — 能力分级标注覆盖率仅 1.1%

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: identified
- targetElements: 公共导出应有 `@experimental` / `@internal` / `@deprecated` 之一（GAQ-00-01 §3.5、GAQ-13-04 §20.13）
- actualElements: **376** 个导出中 `@experimental` **4** 处、`@internal` **0** 处、`@deprecated` **0** 处（`src/` 生产文件 JSDoc 行首正则实测）
- affectedPackages: `src/**`（尤其 177 个未接入符号）｜affectedSpecifications: GAQ-00-01 §3.5、GAQ-13-04 §20.13｜owner: 包维护者
- evidenceIds: `evidence/E-3/derived/public-api.json`（`capabilityMarkers` 字段）；`evidence/tools/scan-public-api.mjs`（可复现）；`public-api-inventory.md` §4｜等级 **E3**
- description: B-7 只完成 Runtime 能力声明的 4 处校正，其余 372 个符号无任何稳定性标注。｜rootCause: 历史上无标注约定｜impact: **M1 收窄导出面缺少可审计的声明依据**（无标注即无法区分「可删」与「承诺中」）｜resolutionStrategy: remediate｜workPackageIds: **M1-01、M1-02 前置**
- 解除条件：`api-audit.md` §2 分级表的每一级在代码注释中可枚举（脚本可校验数量）。
- **2026-12-11 复核（`config.appearance` 接线批次）**：标题里的 **376 / 0** 是 M0 快照，**早在本批之前就已失真**——
  以 `git show HEAD:` 取上一版 `evidence/E-3/derived/public-api.json` 可比对：HEAD 侧 `entries['.']` 已是
  `total 592`（`value 416 / type 175 / both 1`）、`capabilityMarkers = {@deprecated: 2, @experimental: 4, @internal: 0}`。
  本批新增 6 个向后兼容导出后为 **`total 598`（`value 420 / type 177 / both 1`）**，markers **2 / 4 / 0 未变**
  （新增符号一律未标稳定性等级，故覆盖率进一步下降：`4 / 598 ≈ 0.67%`，`@internal` 仍为 0）。
  即本条的失真属 **GAP-056** 登记的「手写基线常量」同类，不由本批引入也不由本批修数掩盖——
  复算命令：`node docs/baseline/2026-12-09/evidence/tools/scan-public-api.mjs`。

### 2.5 F-6 ADR 建档期间新增（GAP-054）

#### GAP-054 — ADR-IMP-001～008 未按 GAQ-13-01 §4.3 建档

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: identified
- targetElements: 每一份 ADR 都是独立文件且含 §4.3 十五段（含 `Considered Options`、`Status`、`Date`、
  `Decision Owner`、`Reversibility`、`References`）与 §5.4 状态变更历史载体
- actualElements: **0 / 8**。8 份决策仅以「标题 + 一句 `决定：`」存在于
  `docs/writing-block (93).md:1149-1181`（GAQ-12-01 §20），无 Status / Date / Owner / Reviewers /
  Importance / Reversibility / Considered Options / Consequences / Compatibility Impact /
  Verification Criteria / Review Conditions / References，也**不存在**状态变更历史文件
- affectedPackages: 不适用（纯治理文档）｜affectedSpecifications: GAQ-13-01 §4.3、§5.2、§5.4、§6.2｜
  owner: 架构负责人
- evidenceIds: `docs/adr/INDEX.md` §3（含 8 份标题逐条清点与缺失项枚举）；
  `docs/writing-block (93).md:1149-1181`（唯一原文载体）；
  `docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs`（只校验 009～024，因其无文件故不可校验）｜等级 **E2**
- description: M0 交付了 ADR-IMP-009～024 共 16 份合规文件，但更早的 8 份顶层路线决策（九阶段路线、基线优先、语义贯通优先、Scene/RenderGraph 分离、Renderer Contract、Worker 受控、测试前移、阶段验收）从未建档。｜rootCause: 这 8 条产生于规范体系自身成形之前，GAQ-13-01 §4.3 的十五段要求晚于它们。｜impact: M0 的四份登记册与 ADR-IMP-009～024 全部建立在这 8 条前提之上，而前提不可审计、不可追溯、无候选方案记录、可逆性与审批人均无记录 → 治理体系无法自证合规。｜resolutionStrategy: remediate｜workPackageIds: **M8**（与 ADR-IMP-018 重命名、ADR-IMP-019 第二批冻结同批）
- **M0 内不代为补写**（依「无证据不虚构」原则）：补写需倒填 `Date` / `Decision Owner` /
  `Considered Options` 等**当时并未记录**的字段，等于伪造历史。
- 解除条件：`docs/adr/` 下存在 ADR-IMP-001～008 八个文件，且
  `node docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs` 的期望区间改为 `001..024` 后仍 `RESULT: PASS`；
  每份的 `Date` 若为倒填，必须显式标注「追记（retroactive）」与追记日期。

### 2.6 B-6 格式化期间新增（GAP-055）

#### GAP-055 — `prettier semi:false` 与 ESLint `no-extra-semi` 互斥

- category: Verification Gap｜severity: Low｜priority: P2｜status: identified
- targetElements: `format:check` 与 `lint` 两个门禁对同一份源码恒可**同时**通过，且互斥关系由配置层系统性消除（而非逐条 `// eslint-disable`）
- actualElements: `.prettierrc` 取 `semi: false`，prettier 会在「语句以 `(` / `[` 开头」处插入 ASI 保护性行首分号；该分号语义冗余（无分号版本 `tsc --strict` exit=0），却被来自 `eslint:recommended` 的 `no-extra-semi` 判为 **error**。全仓命中 **1 处**（`src/adapter/web-component/index.ts:152`），使 B-6 格式化后 `npm run lint` 由基线 `0 error / 14 warning` 变为 `1 error / 14 warning`
- affectedPackages: `.eslintrc.json`, `.prettierrc`, `src/adapter/web-component`｜affectedSpecifications: GAQ-12-03 §6（门禁可复现）、GAQ-13-02 §6.1（类别词表无 Tooling 类，归 Verification Gap）｜owner: 包维护者
- evidenceIds: `evidence/B-6/raw/conflict-experiment.txt`（双向实验一手输出）；`evidence/B-6/raw/lint.txt`（冲突现场）；`evidence/B-6/raw/baseline-after-config.txt`（处置后五门禁全绿）｜等级 **E3**
- description: 这是工具链配置冲突而非代码缺陷——`eslint-config-prettier` 的既有处置就是关闭 `no-extra-semi`。M0 处置：`.eslintrc.json` 的 `rules` 显式 `"no-extra-semi": "off"`，且**先于**格式化 commit 落地，保证每个 commit 都绿。｜rootCause: `.prettierrc` 选择 `semi: false`，而 `.eslintrc.json` 直接继承 `eslint:recommended`，两者之间缺少 `eslint-config-prettier` 这类仲裁层。｜impact: 不处置则 B-6 之后 lint 恒红 → G-1 CI 门禁无法建立；改逐处 `eslint-disable` 则把冲突扩散进 `src/**` 并随 M1+ 新增代码复发。｜resolutionStrategy: remediate｜workPackageIds: **M1**（与 ESLint flat config 迁移同批接管互斥规则集）
- **与 `03-lint-format-report.md:88` 禁令的边界**：该条禁止「放宽 `.eslintrc.json` 规则让 lint 通过」，针对的是用放宽阈值掩盖真实问题（如把 `no-unused-vars` 降为 `warn`）。本条不同：被关规则与项目自身格式化器**定义互斥**，其报告对象（prettier 强制插入的 ASI 分号）按 `no-extra-semi` 自身语义即为误报；且 `@typescript-eslint/no-extra-semi`（TS 变体）从未启用，关闭核心规则不引入新的漏检面。
- 解除条件：互斥规则集由 `eslint-config-prettier`（或 flat config 等价物）统一提供，`no-extra-semi` 不再需要手工 `off`。在此之前，M1+ 每次出现同类冲突都应回到本条追加现场，而不是继续 `eslint-disable`。

### 2.7 B-6 后续核验新增（GAP-056）

#### GAP-056 — 治理证据内嵌手写基线常量，格式化即失真

- category: Verification Gap｜severity: Low｜priority: P2｜status: identified
- targetElements: M0 产出的全部定量结论（条数、行数、占比）要么由脚本从派生数据即时计算，要么显式标注其锚点 commit，使后续任何变更都能判定「结论失效」还是「数字待刷新」
- actualElements: B-6 全量格式化后实测到三类失真：① `evidence/E-6/gen-backlog.py:600` 断言 `len(rows) == 54`，登记册新增 GAP-055 后**直接崩溃**（`AssertionError: 解析到 55 条`，`exit 1`）；② `evidence/tools/tally-capability.mjs:78` 用字面量 `16408` 与逐项行数硬编码求「8 个未接入目录 = 4,985 行 / 30.4%」，格式化后同一脚本重算得 **5,019 / 17,238 = 29.1%**；③ `E-1/derived/module-inventory.json`、`E-2/derived/dependency-graph.json` 的**行号锚点**全部漂移（`src/index.ts:191` → `:337` 等），且 E-1 因 `sort(lines desc)` 出现条目换序。三者共同说明「物理行数」是**格式化敏感口径**
- affectedPackages: `docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py`, `docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs`, `docs/registers/capability-matrix.md`, `docs/registers/technical-debt.md`, `docs/registers/risks.md`｜affectedSpecifications: GAQ-12-03 §6（门禁可复现）、GAQ-13-02 §8.1（登记字段可核验）｜owner: 包维护者
- evidenceIds: `evidence/B-6/raw/format-sensitive-metrics.txt`（派生 JSON 语义不变式 + 行数漂移实测）；`evidence/B-6/raw/gen-backlog-hardcode.txt`（条数硬编码崩溃复现）｜等级 **E3**
- description: 失真只发生在**度量口径**层：忽略行号与数组顺序后，两份派生 JSON 与格式化前**逐项一致**（已用脚本证明），即依赖图、模块清单、违规清单的语义结论均未变；「8 个整目录从未接入运行时」这一发现也不受排版影响。真正的缺陷是寄存器把易变数字当常量抄写。｜rootCause: M0 的证据链是「脚本产派生 JSON → 人工摘要进 Markdown 登记册」，摘要环节没有可执行的回填机制，故登记册里的数字是一次性快照。｜impact: 若不处置，M1+ 每次代码增长都会让登记册结论看起来「已过期」，评审者无法区分事实变化与口径变化；CI 若直接跑这些脚本还会因常量断言而假失败。｜resolutionStrategy: remediate｜workPackageIds: **M1**（随派生链重建：登记册定量结论改为脚本生成或加基线对照行）
- 本批已处置的部分：`gen-backlog.py` 条数动态化（`assert rows` + `range(1, len(rows) + 1)`，并重验重跑幂等）；`tally-capability.mjs` 改为从 `E-1`/`E-2` 派生 JSON 取数并**同行打印** A-6 基线对照；登记册中 `4,985 / 30.4%` 保留为基线快照并补注「格式化后重算 5,019 / 17,238 = 29.1%」与锚点。
- 解除条件：登记册的定量结论具备可重算路径（脚本或 CI 步骤输出与文件内容比对），且任何以「行数」为口径的指标都注明锚点 commit。在此之前，M1+ 的代码量变化都应视为**口径漂移**而非结论变化。

### 2.8 B-3 提交2 的 README 复核新增（GAP-057）

#### GAP-057 — README 的安装指令不可执行（包从未发布）

- category: Documentation Drift｜severity: Medium｜priority: P1｜status: **resolved**（M0 / B-3 提交2）
- targetElements: README 的每一条可执行指令都必须在本仓库当前状态下真实可跑通（GAQ-12-03 §6.6「不得以文件存在替代运行证据」的安装侧对应物）
- actualElements: 原 `README.md:33` 写 `npm install @regalpine/generative-art`，而 A-0 的 `npm view` 返回 `E404`（`docs/baseline/2026-12-09/00-npm-publish-status.md` §2）→ 该命令必然失败。修复后改为两条真实路径：`npm install github:RegalPine/generative-art`（`origin` 已核实可达，且 A-0 §4 承认存在 git-based 消费者）与 `npm pack && npm install ./regalpine-generative-art-0.1.0.tgz`，并在上方加「包尚未发布」的显式声明
- affectedPackages: `README.md`｜affectedSpecifications: GAQ-10-07、GAQ-10-09｜owner: 文档负责人
- evidenceIds: `00-npm-publish-status.md` §2（E404 一手输出）；`evidence/B-3/raw/` 的 `### 4. README 的安装与 LICENSE 段落` 段（打印 `npm install` 相关行与 `total files`，可直接复算本条修复态）｜等级 **E3**
- description: 这是 F-3 的**复核漏项**而非新增需求：F-3 逐条校正了规模数字与能力表述，却没有验证过「快速开始」能否真的开始。｜rootCause: README 的写作视角是「发布后」，而 A-0 证明本包处于「发布前」｜impact: 首次接触者第一条命令即报错，且报错信息（`E404`）不含任何线索指向「该包从未发布」→ 直接判读为仓库不可用｜resolutionStrategy: remediate｜workPackageIds: **M0-10（B-3 提交2 同批）**、M8-08
- **编号说明**：决策记录 §13 第 12 项提议新开的那条 GAP（G-1 的 3 处门控覆盖缺口）尚未获裁决；若获批准将占用 **GAP-058**，与本条无冲突。本批不代替维护者占用该号。
- 解除条件：README 的安装段落只包含当前状态可执行的命令，且显式声明发布状态与取证出处。✅ 已满足；M8-08 发布后需把 `npm install @regalpine/generative-art` 重新加回并复核。
- §8.3 达成度：①（指令可执行）②（README 与 A-0 事实一致）③（文档改动，六项基线不受影响且已复跑全绿）④（取证已归档）✅；⑤ 属 README 层，规范无需同步；⑥ 留 G-2 人工评审。

## 3. 登记册自检（可复现）

**唯一权威命令**：`node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs`
实测输出（锚点 `46ad3bb` 工作区，含 B-3 提交2 的改动；第七次刷新）：

```
小节数=57 索引行数=57 evidenceIds行数=57
ID 范围=1..57 缺号=无
重复 ID=无
严重性: {"Critical":5,"High":26,"Medium":24,"Low":2}
优先级: {"P0":22,"P1":28,"P2":7}
状态: {"deferred":4,"identified":36,"analyzing":1,"resolved":11,"planned":2,"in-progress":3}
字段缺失小节数=0
词表违规数=0
§1 手写分布不符项=0
✓ 自检通过
```

> ⚠ **本代码块曾在 F-3 漏更**：GAP-017 置 `resolved` 时只同步了 §1 索引行，此处仍停留在
> F-6 定稿时的 `resolved:6 / planned:3`。F-4 修正 GAP-035 时一并重跑并刷新为
> `resolved:8 / planned:1`；**F-5 补做 ADR-IMP-020 §11 步骤 5**（GAP-037 `analyzing` → `planned`）后再次刷新为
> `analyzing:1 / planned:2`。**教训：登记册内的「实测输出」快照
> 本身也是易漂移的第二份事实**，`tally-gaps.mjs` 不校验它 —— G-1 的 CI 若要覆盖，需把该块
> 改为脚本生成或加入比对（本批不擅自改脚本口径）。
>
> **B-6 第四次刷新**：新增 GAP-055（`prettier semi:false` × ESLint `no-extra-semi` 互斥）使
> `identified` 35 → 36、`P2` 5 → 6，并首次出现 `Low` 严重性。**同时发现新缺陷**：
> `tally-gaps.mjs`（及 `tally-debt` / `tally-capability` / `tally-risks` / `scan-dependencies`）
> 原本无论自检通过与否都 `exit 0` —— 打印 `✗ 自检未通过` 却不返回非零码，等于**无法作为门禁**。
> 该缺陷已列入 G-1 前置修复（补 `process.exit(ok ? 1 : 0)`），修复前后各留一手输出为证。
>
> **B-6 第五次刷新（GAP-056）**：B-6 之后重跑 E-1/E-2 派生脚本发现**行数口径失真**
> （`productionLineCount` 16,408 → 17,238；未接入合计 4,985 → 5,019；占比 30.4% → 29.1%），
> 同时 `gen-backlog.py` 的条数常量断言崩溃。两处已修（改为从派生 JSON 取值 / 条数动态化），
> 并登记 **GAP-056** 使「登记册定量结论缺少可重算路径」这一类问题在 M1 有主。新条数使
> `identified` 36 → 37、`P2` 6 → 7、`Low` 1 → 2。下方表格的「合计 54」随之改为 56。
>
> **B-3 提交2 第六次刷新**：GAP-018 / GAP-038 置 `resolved`、新增 **GAP-057**（`Medium`/`P1`）
> → `identified` 37 → 36、`resolved` 8 → 11、`in-progress` 4 → 3、`Medium` 23 → 24、`P1` 27 → 28、
> 条目 56 → 57。**同时抓到上一轮声明不实**：第五次刷新那句「合计 54 随之改为 56」只改了本代码块，
> §1 的「分布」三行仍停在 54 条时代（且与 §2 脱节）—— 已在 §1 就地更正并加复算命令。
> 教训与本节开头同源：**同一文件里有两份事实（快照块 + 摘要行），只刷一份等于没刷。**
>
> **第七次刷新（同批，工具侧）**：`tally-gaps.mjs` 新增**校验项 7 —— §1 底部手写分布反向核对**
> （输出 `§1 手写分布不符项=0`）。此前该脚本的注释头声明「校验 §1/§3 的手写统计数字」，代码却只
> 打印分布、不比对，于是 §1 的三行摘要自 54 条时代起一路与 §2 脱节而门禁恒绿。双向取证见
> `evidence/B-3/raw/tally-decl-check.txt`：同一份新脚本跑 `46ad3bb` 的 worktree 得 `不符项=6 / exit=1`。
> ⚠ 该证明脚本首版把 B 侧锚在 `HEAD`，而 HEAD 此后就包含了修订后的登记册 → 复跑会退化成
> `A=0 / B=0`（证明自我作废，实测于 `9a28690`）。已改为**固定锚 `46ad3bb`**，复跑原文见
> `evidence/B-3/raw/tally-decl-check-anchor-fix.txt`；教训登记于 `wp-tracker.md` §5.23。
> ⚠ **本代码块本身仍不被校验**（校验项 7 只覆盖 §1 摘要行）—— 上面那句「`tally-gaps.mjs` 不校验它」
> 对本块**依然成立**，快照块要变成派生件得等 §13 第 12 / 20 项裁决后重建派生链（GAP-056 同批）。
>
> **M6 第八次刷新（Step 13）**：上方代码块**按历史快照原样保留**（不重写历史），M6 收口后的实测口径以
> 本行为准 —— `小节数=57 索引行数=57 evidenceIds行数=57`、`严重性 {Critical:5, High:26, Medium:24, Low:2}`、
> `优先级 {P0:22, P1:28, P2:7}`、`状态 {in-progress:18, resolved:16, identified:20, planned:2, deferred:1}`、
> `字段缺失小节数=0`、`词表违规数=0`、`§1 手写分布不符项=0`、`✓ 自检通过`。
> 变化归因只有一条：M6 把 **GAP-041** 置 `resolved`（M6-16），把 **GAP-019 / GAP-044 / GAP-050** 置
> `in-progress`（M6-08/09、M6-05/06、M6-07），故 `identified 24 → 20`、`resolved 15 → 16`、
> `in-progress 15 → 18`；**条数 57 不变**（本切片 0 新增 GAP）。§1 摘要三行已同步为该实测值。
> 另需说明一处**生成器固定文案**：`gen-backlog.py:151-152` 对任何 `resolved` 条目一律输出
> `规模 = —（M0 已闭环）`,故 Backlog §3.6 的 GAP-041 行虽写着「M0」,**实际闭环阶段是 M6-16**；
> 本轮不改生成器（避免为一条文案触碰治理工具链）,以本注为准。

> **GAP-054 的加入过程（如实保留）**：首次加入后脚本报
> `字段缺失小节数=1 / GAP-054 : 缺 resolutionStrategy:,workPackageIds:`，
> `✗ 自检未通过`。根因是**字段被写在续行上** —— 该脚本的字段完整性检查只取以 `- ` 开头的行拼接
> （`tally-gaps.mjs:125`），Markdown 的软换行续行不被识别。改为单行后通过。
> 这是脚本口径的既成事实，任何新增 GAP 都必须把 11 个必填字段放在 `- ` 行内。

| 检查项                                                | 判据                                                                                                                                                                        | 结果                                                                                          |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ID 连续无缺号、无重复                                 | GAP-001～057                                                                                                                                                                | ✓（`缺号=无`、`重复 ID=无`）                                                                  |
| §1 行数 = §2 小节数 = `evidenceIds` 行数              | 三者相等                                                                                                                                                                    | **57 = 57 = 57** ✓                                                                            |
| 每条含 §8.1 必填字段（11 键）                         | `category`/`severity`/`priority`/`status`/`targetElements`/`actualElements`/`affectedPackages`/`affectedSpecifications`/`evidenceIds`/`resolutionStrategy`/`workPackageIds` | **缺失 0** ✓                                                                                  |
| `category` ∈ §6.1 十四类                              | 逐条比对                                                                                                                                                                    | ✓                                                                                             |
| `severity` ∈ §6.2、`priority` ∈ §7.2、`status` ∈ §8.2 | 逐条比对                                                                                                                                                                    | ✓（**GAP-022 原写 `blocked` 被自检拒绝，已改 `deferred` + `blocked-on`**）                    |
| 每条含 `evidenceIds` + **证据等级**                   | 等级用 E1–E4                                                                                                                                                                | ✓（取自 §1 索引表「证据」列实测：**E1×2｜E2×35｜E3×12｜E3+E4×1｜E4×6｜E4(node)×1**，合计 57） |
| 无「伪关闭」                                          | `resolved` 条目均注明 §8.3 达成度与遗留项                                                                                                                                   | ✓（GAP-029/039 额外写明「基线已建 / 未跨平台验证」）                                          |

**证据等级分布**：`E1` = 无任何运行/构建证据（仅声明）；`E2` = 静态核实；
`E3` = 构建/产物核实；`E4` = node 运行核实。**本登记册不含 E5/E6**——
仓库尚无集成环境与验收证据，这是事实而非遗漏（GAQ-06-06 §5.2「Unknown 不得解释为零」）。

> ⚠ **等级统计的口径必须在 §1 与 §2 之间二选一**（B-3 提交2 复核发现）：本节上一行取自
> **§1 索引表的「证据」列**（57 行，逐行可数）。若改从 §2 正文的 `等级 **Ex**` 标记统计，结果是
> `E1 2｜E2 31｜E3 12｜E3+E4 1｜E4 变体 9`，**合计只有 55** —— 因为 **GAP-022 与 GAP-054 的正文
> `evidenceIds` 行根本没写等级**。两个来源不等价，而 §3 表此前声明的「按主等级 … 合计 56」
> 用上述任一口径都复算不出来（属 GAP-056 同类：手写结论无对应命令）。现值复算命令：
> `awk -F'|' '/^\| GAP-[0-9]{3} /{gsub(/ /,"",$10); c[$10]++} END{for(k in c) print k, c[k]}' docs/registers/architecture-gaps.md`

**计划前提被本登记册证伪 / 校正之处（共 6 处，全部保留原始表述以便追溯）**：

| 计划表述                                       | 实测结论                                                                                           | 关联 Gap         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------- |
| 「类型层本身无环」                             | 目录级存在 **2 个双向环 + 6 个本质 3-节点环**                                                      | GAP-036、GAP-049 |
| 「8 个零引用 barrel」                          | **12 个**，且 `geometry/index.ts` 已进入公共 API                                                   | GAP-026          |
| 「`validatePreset` 可能对 60 preset 报 error」 | **0 error / 52 warning**（无 Known Defect，但根因更严重）                                          | GAP-044          |
| 「20 个 `src/` 目录」                          | **17 个 + 根文件节点**                                                                             | GAP-026 邻域     |
| 「orbital 7 layer」                            | 实测 **5 layer**                                                                                   | GAP-045          |
| 「README 109 文件 / 16,699 行」                | **106 文件 / 16,408 行**（生产口径，锚 `5b35032`；B-6 格式化后同口径重算为 17,238 行，见 GAP-056） | GAP-017          |

## 4. 与其他登记册的引用关系

- `capability-matrix.md`：能力状态是本表 `actualElements` 的来源，二者按目录/链路互相引用。
- `risks.md`（E-5）：GAP-005/006/025/033/040 的**发生概率与影响**在风险侧量化；本表只记差异事实。
- `technical-debt.md`（E-5）：GAP-047（628 行 runtime）、GAP-031（无批处理信息）对应明确债务条目与偿还阶段。
- `migration-backlog.md`（E-6）：本表 `workPackageIds` 是 Backlog 的输入；E-6 出口条件要求 **GAP-001～010 每条至少映射 1 个 WP 且有验收条件**（本表已满足映射，验收条件在 E-6 展开）。
- F-1 禁止清单：GAP-006/033/040/043 均在「M0 禁止顺手修复」列表内，理由已写入各条解除条件。
