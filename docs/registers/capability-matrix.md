# Capability Matrix（E-4 / M0-07 / T0-12）

- 基线 commit：`8d4b92c`（`main`，本地未推送 → 见 §6 治理缺口）
- 依据：GAQ-13-02 §11.1 规范盘点矩阵、§4.3 证据强度、§4.4 证据时效性；GAQ-00-01 §3.5 Explicit Capability
- 一手输入：`docs/baseline/2026-12-09/module-inventory.md`（E-1）、`dependency-graph.md` /
  `dependency-violations.md`（E-2）、`public-api-inventory.md` / `api-audit.md`（E-3）、
  `11-d-phase-perf-baseline-report.md`（D）、`perf-baseline.json`
- 取代关系：本表**更新并取代** `docs/IMPLEMENTATION_PLAN.md` §2.3 的能力矩阵初稿；
  差异逐条列在 §5（PLAN §2.3 基于 M0 之前的实况，其中 4 行已因 M0 的 B/C/D 阶段而变化）

## 1. 词表

**能力状态**（沿用 PLAN §2.3 的五级，补 `Repaired-in-M0`）

| 状态             | 含义                                         |
| ---------------- | -------------------------------------------- |
| `Missing`        | 目标能力不存在（无代码）                     |
| `Implemented`    | 有代码但**未接入运行时**（无调用点）         |
| `Partial`        | 部分实现或实现与契约不一致                   |
| `Integrated`     | 已在真实执行路径中被消费                     |
| `Broken`         | 已声明/已接线但不可用（含静默失败）          |
| `Repaired-in-M0` | M0 期间由 Broken/缺失恢复为可用（附 commit） |

**证据强度**（GAQ-13-02 §4.3，本表只用 E1–E4）

| 等级                | 含义          | 本仓库对应手段                                         |
| ------------------- | ------------- | ------------------------------------------------------ |
| E1 Declared         | 文档/代码声明 | 类型声明、JSDoc、README                                |
| E2 Static Verified  | 静态结构核实  | `tsc`、ESLint、`scan-dependencies.mjs`、grep 取证      |
| E3 Build Verified   | 实际构建核实  | `npm run build` + `dist/**/*.d.ts` 比对（A-6、C-1）    |
| E4 Runtime Verified | 实际运行核实  | `npx vitest run`（node 环境）+ D 阶段 stub-ctx harness |

> **E4 的边界（不得夸大，RSK-IMP-022）**：本仓库**没有任何浏览器执行证据**。
> D 阶段的 E4 仅覆盖「node + stub CanvasRenderingContext2D 下的场景构建与绘制命令生成路径」，
> 不含真实光栅化、不含 GPU、不含 `document`/`window`。凡结论依赖真实渲染输出的能力，
> 其证据等级上限记为 **E2**，并在 §3 链路断点中标注。

## 2. 按规范系列的能力矩阵

### GAQ-00 总体架构 / GAQ-13 基线元能力

| 能力                                              | 实现位置                                                                              | 状态                                               | 证据 | 关联 Gap                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------- | ---- | ----------------------- |
| 六层语义定义唯一化                                | GAQ-00-01 §4.4 与 GAQ-02 系列冲突（旧六层含 Renderer）                                | **Broken（规范层）**                               | E1   | GAP-008 → ADR-IMP-009   |
| `Pattern` / `Layout` / `Color` 模块（新六层命名） | 无同名目录；近似实现为 `field/`(7/1,465)、`composition/`(6/1,185)、`material/`(7/734) | **Missing**（按名称）/ `Implemented`（按近似能力） | E2   | GAP-008、GAP-036        |
| 依赖方向单一（下层不引上层）                      | 11 条违规，其中 4 条 VALUE 级                                                         | **Partial**                                        | E2   | **GAP-036 / 049 / 052** |
| 架构基线可复现采集                                | `evidence/tools/{scan-dependencies,scan-public-api,scan-spec-index}.mjs`              | **Integrated**（M0 新建）                          | E3   | —                       |
| 基线版本治理（commit/toolchain/hash）             | `01-environment.md`、`perf-environment.md`、`05-build-SHA256-*.txt`                   | **Integrated**                                     | E2   | —                       |

### GAQ-01 Runtime

| 能力                                          | 实现位置（实测）                                                     | 状态                   | 证据                          | 关联 Gap                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------- | ---------------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| Runtime 生命周期状态机                        | `core/lifecycle.ts`（`VALID_TRANSITIONS` L19-25）+ `core/runtime.ts` | **Partial**            | E4（`core.test.ts` 14 tests） | **GAP-034**：`STOPPED` 唯一出边是 `DESTROYED` → `stop()` 后 `start()` 静默 return |
| 配置解析与归一化                              | `core/config.ts:55`                                                  | **Partial**            | E4                            | **GAP-033**：`seed: config.seed ?? Date.now()` → 默认路径不可复现                 |
| Semantic Pipeline（Stage/DAG/增量/取消/缓存） | 不存在                                                               | **Missing**            | E2                            | **GAP-002**                                                                       |
| 语义参数真正驱动生成                          | `runtime.ts:149-151` 只替换内部副本                                  | **Broken**（声明可用） | E2                            | **GAP-001**（B-7 已在 `core/types.ts:126` 加 JSDoc 声明）；例外**见注 ①**         |
| Runtime 事件系统 / 可观测性                   | 不存在                                                               | **Missing**            | E2                            | GAP-001 邻域（M1-12）                                                             |
| 资源所有权与释放                              | 不存在统一模型                                                       | **Missing**            | E2                            | GAP-014 邻域（M4）                                                                |
| `createGenerativeArt` 主入口                  | `core/runtime.ts`，`dist/index.js` 可达                              | **Integrated**         | E4                            | —                                                                                 |

> **注 ①（2026-12-11，ADR-IMP-025）**：`appearance` 一族（`color` / `colorSecondary` /
> `lineWidth` / `blendMode`）经五类入口**真实生效**，是本行 `Broken` 结论的唯一例外；
> 其余语义字段仍不生效。详见 `GAP-001` 进度注与 `API_REFERENCE.md`「Appearance Controls」。

### GAQ-02 六层语义

| 层                                   | 实现位置                         | 运行时接入                                    | 状态            | 证据                                             | 关联 Gap                                          |
| ------------------------------------ | -------------------------------- | --------------------------------------------- | --------------- | ------------------------------------------------ | ------------------------------------------------- |
| Geometry                             | `geometry/` 12 文件 / 2,408 行   | ✅（`scene`、`preset`、`renderer` 引用）      | **Integrated**  | E4                                               | GAP-049（`geometry→core/{math,seed}` VALUE 反向） |
| Pattern（≈ `field/`）                | `field/` 7 文件 / 1,465 行       | ❌                                            | **Implemented** | E2（`field.test.ts` 覆盖采样确定性，不覆盖接入） | GAP-008、**GAP-052**                              |
| Layout（≈ `composition/`）           | `composition/` 6 文件 / 1,185 行 | ❌                                            | **Implemented** | E2                                               | GAP-008、**GAP-052**                              |
| Motion                               | `motion/` 4 文件 / 580 行        | ❌                                            | **Implemented** | E4（`determinism.test.ts` 仅测纯函数）           | GAP-008                                           |
| Color（≈ `material/` 调色/渐变部分） | `material/` 7 文件 / 734 行      | ⚠️ 仅 `resolver`（`renderer/canvas2d.ts:21`） | **Partial**     | E2                                               | GAP-008、GAP-025                                  |
| Material                             | 同上 + `renderer` 内材质分支     | ⚠️                                            | **Partial**     | E2                                               | GAP-008                                           |
| 语义类型单一来源                     | 4 份语义模型重复定义             | —                                             | **Partial**     | E2                                               | **GAP-025**                                       |

### GAQ-03 Scene / Render Graph

| 能力                                                         | 实现位置                                                               | 状态                             | 证据                         | 关联 Gap             |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------------- | ---------------------------- | -------------------- |
| Scene Model                                                  | `core/types.ts` 的 `Scene` / `SceneLayer`（`drawCommands: unknown[]`） | **Partial + Boundary Violation** | E4（D 阶段构建出真实 Scene） | **GAP-003**、GAP-031 |
| Scene 构建器                                                 | `scene/math-scene-builders.ts` 814 行，**全部私有函数**                | **Implemented（不可独立测）**    | E4（只能经完整启动路径）     | **GAP-047**          |
| Scene Graph / Snapshot / Transaction / ChangeSet / Transform | 不存在                                                                 | **Missing**                      | E2                           | GAP-003（M2-01）     |
| Render Graph                                                 | 不存在                                                                 | **Missing**                      | E2                           | **GAP-004**          |
| `Scene` 可结构化克隆                                         | `Scene`/`ArtCurve` 含闭包                                              | **Broken**（阻断 Worker 化）     | E2                           | **GAP-030**          |

### GAQ-04 Renderer

| 能力                       | 实现位置（`wc -l` 实测）                               | 运行时接入                    | 状态            | 证据                | 关联 Gap                                    |
| -------------------------- | ------------------------------------------------------ | ----------------------------- | --------------- | ------------------- | ------------------------------------------- |
| Canvas2D                   | `renderer/canvas2d.ts` 367                             | ✅ 硬编码（`runtime.ts:133`） | **Integrated**  | E4（node stub-ctx） | GAP-005、GAP-023                            |
| WebGL                      | `renderer/webgl.ts` 251                                | ❌                            | **Implemented** | E1                  | **GAP-005**                                 |
| WebGPU                     | `renderer/webgpu.ts` 269                               | ❌                            | **Implemented** | E1                  | **GAP-005**                                 |
| Renderer Contract          | `renderer/types.ts` 80                                 | ⚠️ 仅 Canvas2D 满足           | **Partial**     | E2                  | GAP-005、GAP-031                            |
| Selector / Capability 探测 | `selector.ts` 132 / `capabilities.ts` 104              | ❌                            | **Implemented** | E1                  | **GAP-005**                                 |
| OffscreenCanvas            | `offscreen.ts` 169                                     | ❌                            | **Implemented** | E1                  | GAP-014                                     |
| Compositing / Postprocess  | `compositing.ts` 86 / `postprocess.ts` 153             | ❌                            | **Implemented** | E1                  | GAP-004                                     |
| `config.renderer` 生效     | 读取点 **0 处**（`grep "\.renderer\b" runtime.ts` 空） | —                             | **Broken**      | E2                  | **GAP-005**（B-7 JSDoc 已声明「当前忽略」） |
| `Scene.background`         | 未声明，靠 `canvas2d.ts:85` 的 `as any` 读取           | ⚠️                            | **Broken**      | E2                  | **GAP-023**                                 |

### GAQ-05 Worker / 并行

| 能力                                           | 实现位置                                           | 状态                                | 证据                        | 关联 Gap               |
| ---------------------------------------------- | -------------------------------------------------- | ----------------------------------- | --------------------------- | ---------------------- |
| Worker 协议 / Manager / 序列化                 | `worker/` 5 文件 / 619 行                          | **Implemented（未接入）**           | E2（bench 仅协议层）        | **GAP-014**            |
| Field / Motion 卸载执行                        | 无调用点                                           | **Missing**                         | E2                          | GAP-014 + GAP-030      |
| Task Scheduler / 并发预算                      | `worker/scheduler.ts` + `pool.ts`（node 内核）     | **Implemented（node 契约,未接线）** | E2（node 单测/契约测）      | GAP-014（M4-03/04）    |
| Worker Task Model / Transport / Ownership 记账 | `worker/{task,transport,envelope}.ts`（node 内核） | **Implemented（node 契约,未接线）** | E2（node 单测/conformance） | GAP-014（M4-01/02/08） |

### GAQ-06 Performance / Resource

| 能力                       | 实现位置                                                                           | 状态                                | 证据                        | 关联 Gap                                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- |
| Tier 检测与档位配置        | `performance/` 6 文件 / 516 行                                                     | **Implemented（未接入）**           | E2                          | **GAP-013**                                                                                       |
| Runtime 质量接入           | `runtime.ts:121` 固定 `{tier:0, maxGeometryCount:1000}`                            | **Broken**                          | E2                          | **GAP-013**：`getTierConfig(0).maxGeometryCount=50`（`tier.ts:37`），1000 实为 tier 2 值（`:67`） |
| FPS 监控                   | `performance/monitor`（只算平均 FPS）                                              | **Partial**                         | E2                          | **GAP-032**（违反 GAQ-06-01 §7.3 的 P50/P95/P99/丢帧率要求）                                      |
| 真实渲染路径性能基线       | `benchmarks/` + `perf-baseline.json`（4 场景 / seed 20261209 / M1 / node 24.13.0） | **Integrated**（M0 新建，D-1～D-6） | E4（node-only，见 §1 边界） | **GAP-029**（已闭合）、GAP-045、GAP-048                                                           |
| 资源治理（缓存/句柄/释放） | 不存在                                                                             | **Missing**                         | E2                          | GAP-014 邻域（M4/M5）                                                                             |
| 性能预算体系 (M5-01)          | `performance/budget.ts`（`PerformanceBudget`/`budgetsForTier` 派生自 `getTierConfig`/`evaluateBudget` 五态） | **Implemented（node,provisional/uncalibrated）** | E2（`budget.test.ts`） | GAP-013 邻域（`PROVISIONAL_FRAME_BUDGETS` 全 `provenance:'estimated'`；一条 `'measured'` 都不发） |
| 指标采集与采样 (M5-02)        | `performance/{perf-clock,metrics,diagnostics}.ts`（`M5_METRIC_CATALOGUE` + 有界 ring `createCollector` + 采样策略 always/probabilistic/rate-limited；M6 起 `createCollector` 被 `src/extension/diagnostics.ts` 消费、`PerfClock` 被 `src/adapter/**` 消费） | **Implemented（node 契约,未接入 rAF）** | E2（`metrics.test.ts`/`diagnostics.test.ts`） | GAP-032 邻域；`gaq.performance.*` 词表与 `render-path.bench.ts:40-54` 对齐 |
| 帧时统计 P50/P95/P99/Dropped/Long (M5-02) | `performance/frame-stats.ts`（`computeFrameStats`/`percentile` 纯函数,空样本返 `NaN` 不返 0） | **Implemented（node 内核,未回流 `FPSMonitor`）** | E2（`frame-stats.test.ts` 反例 `[16.67×99,500]`） | **GAP-032**（kernel 已交付,回流公共出口属 M5-06 接线窗口） |
| 内存预算 / Resource Cache / GcProbe (M5-05) | `performance/{memory,cache}.ts`（`probeGcCapability` 注入接缝 + `PressureLevel` 六档 + `Reservation` 幂等 + `contentHashOf` FNV-1a + LRU/cost-aware `BoundedCache`；M6 起 `createBoundedCache` 被 `src/marketplace/index.ts` 消费） | **Implemented（node 契约,`--expose-gc` 未接入）** | E2（`memory.test.ts`/`cache.test.ts`/`stress.test.ts`） | **GAP-048**（真实采集延后 M7-08） |
| 自适应质量决策内核 (M5-06)    | `performance/{quality-policy,degradation}.ts`（`M5_DEGRADATION_TABLE` 决策表化 + Hysteresis 分离阈值 + user-lock `LockSet`/`NON_DEGRADABLE_PARAMETERS` + 单步 ±1 + 五态 `PerfCondition` + `DecisionEvent` 可观测） | **Implemented（node 决策表,未接入 Runtime）** | E2（`quality-policy.test.ts`/`degradation.test.ts`/`runtime.characterization.test.ts`） | **GAP-013**（`runtime.ts:207` 硬编码 tier 0 现态由 characterization 锁定,接线延后 M7） |

### GAQ-07 Extension（Preset / Plugin / Marketplace）

| 能力                        | 实现位置                                                           | 状态                           | 证据                                                | 关联 Gap                            |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------ | --------------------------------------------------- | ----------------------------------- |
| Preset Registry（60 内置）  | `preset/` 8 文件 / 1,449 行（M6 起 10 文件 / 2,201 行,新增分级与迁移）                                        | **Integrated**（仅按 id 查找） | E4（C-3 基线：`{total:60, errors:0, warnings:52}`） | **GAP-007**                         |
| `PresetSchema` 被执行链消费 | `runtime.ts:175-186` 只判空后走 60 分支 `switch`                   | **Missing**（消费侧）          | E2                                                  | **GAP-007 / 030 / 031**             |
| `PresetRegistry.getAll()`   | 未实现；`PresetRegistryImpl` 无 `implements`                       | **Broken**                     | E3（导出面快照可查）                                | **GAP-011 / 018**（→ M1-16）        |
| Preset 校验                 | `preset/validation.ts:81-85`（12 项白名单）注册链从不调用          | **Partial**                    | E4（C-3 量化 52 warning）                           | **GAP-044**                         |
| Plugin Registry             | `plugin/` 4 文件 / 216 行（M6 起 7 文件 / 1,152 行,见下六行）                                          | **Implemented（未接入）**      | E1                                                  | GAP-036 邻域（无生命周期/权限模型） |
| 能力协商 / 版本迁移         | `preset/{negotiation,version}.ts`                                  | **Implemented（未接入）**      | E1                                                  | GAP-037                             |
| Marketplace                 | `marketplace/` 176 行（mock API），仅 `src/index.ts:247` re-export （M6 起 3 文件 / 1,623 行,`src/index.ts` 的 re-export 由 `:247` 移至 `:662` 并新增 `marketplace/{repository,package}` 出口,见下行） | **Implemented（零调用点）**    | E2                                                  | **GAP-050**                         |
| Extension 契约与 10 态状态机 (M6-01) | `extension/{types,states,errors}.ts`（`EXTENSION_TRANSITIONS` 表驱动 10 态 + `assertExtensionTransition` + `ExtensionErrorReason` 七类 code + `assertManifest` 只读副本） | **Implemented（node 内核,不接线 `runtime.ts`）** | E2（`states.test.ts`/`types.test.ts`） | GAP-007 邻域（`Stability` 走旁挂查找表,Schema 未加字段） |
| Preset 分级与版本迁移 (M6-02) | `preset/{stability,migration}.ts`（`VERIFIED_PRESET_IDS` 8 项 + `PRESET_STABILITY_SUMMARY` 8/52/60 差额显式化 + `migratePreset` 纯函数链,浅展开不用运行时克隆） | **Implemented（node,只落机制）** | E2（`stability.test.ts`/`migration.test.ts`） | **GAP-007**（消费侧未动）、ADR-IMP-015 保持 Proposed |
| Plugin 生命周期 / 回滚 / 资源账本 (M6-03/04) | `plugin/{manifest,lifecycle,errors}.ts` + 就地改造 `plugin/registry.ts`（`install` 前置 validate + 快照受影响 Map + 失败回滚；`uninstall` 传可撤销 context；`ResourceLedger` 逐 key 逆序回收；`Date.now()` → 注入 `PerfClock`） | **Implemented（node 契约,失败注入可证）** | E2（`lifecycle.test.ts`/`registry.characterization.test.ts`） | GAP-036 邻域（原「无生命周期/权限模型」已交付；Worker 隔离域未做） |
| Extension Registry 与依赖解析 (M6-05/06) | `extension/{registry,graph,semver}.ts`（三张二级索引 + `generation` 计数器整体失效缓存 + 迭代 Kahn / 迭代 DFS 返回**环路径集合** + `satisfiesRange` 区间） | **Implemented（node 内核,待宿主接线）** | E2（`registry.test.ts`/`graph.test.ts`：200 descriptor × 50 resolve ⇒ `resolveCount=1`） | GAP-044（诊断链记录,注册链仍未闭合） |
| 权限守卫与扩展诊断 (M6-05) | `extension/{permissions,diagnostics}.ts`（PermissionId 命名空间 + `createGuardedContext` Proxy 包既有 `PluginContext`,拒绝必产审计事件 + `buildExtensionDiagnosticReport()` schema `gaq.ext-metrics/1`） | **Partial**（拒绝与审计可证；隔离执行域仅到类型层） | E2（`permissions.test.ts`/`diagnostics.test.ts`） | 无（AC-004 判 partial,Worker 沙箱延后 M7） |
| Marketplace Repository / package / 有界 loader (M6-07) | `marketplace/{repository,package}.ts` + `marketplace/index.ts` 有界化（`InMemory`/`Remote`（fetch-like 注入）两实现 + `encode/decodePresetPackage` + manifest 白名单 + LRU/TTL/并发去重） | **Partial**（node 侧契约可证；真实分发服务端缺失） | E2（`repository.test.ts`/`package.test.ts`：同 URL × 8 并发 ⇒ fetch ≤ 1） | **GAP-050**（in-progress） |

### GAQ-08 Adapter

| 能力          | 实现位置                                           | 状态                                  | 证据                              | 关联 Gap                                                              |
| ------------- | -------------------------------------------------- | ------------------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `./auto` 入口 | `src/auto.ts:14-15` re-export `autoInit`           | **Repaired-in-M0**（B-2 / `980a711`） | E3 + E4（`auto.test.ts` 5 tests,`KNOWN DEFECT` 用例已按授权翻转） | **GAP-010 已闭合**；**GAP-041 已于 M6-16 闭合**（无实参在非浏览器环境返回空实例集,不再抛 `ReferenceError`） |
| React Adapter | `adapter/react*`（canvas 适配函数，非 hooks/组件；M6-08 起另有注入式 hooks 绑定,见下行） | **Partial**                           | E1（旧薄壳）+ E2（`react/hooks.test.ts`） | **GAP-019** → in-progress（M6-08）                                    |
| Vue Adapter   | 同上（M6-09 起另有注入式 composables,见下行）      | **Partial**                           | E1（旧薄壳）+ E2（`vue/composables.test.ts`） | **GAP-019** → in-progress（M6-09）                                    |
| Web Component | `adapter/` 内 208 行 → M6-10 就地升级为委托 `adapter/controller.ts` + 调度器（`ensureSurface()` 幂等 + 同批属性只 init 一次 + RO 回调走合并） | **Partial**                           | E2（`contract-suite.test.ts` 替身路径） | GAP-019 邻域（真实 upgrade 时序 / Shadow DOM 待 M7-09 浏览器矩阵）    |
| CSS 变量接入  | `css/` 3 文件（行数以 E-1 派生为准，现 230）                             | **Implemented（未接入）**             | E1                                | GAP-051（`css/` 在 109 份规范中**无对应条目**）                       |
| Adapter 统一生命周期控制器与所有权 (M6-11) | `adapter/{contract,controller,ownership}.ts`（`AdapterLifecycleState` **11 态**转移表 + 幂等 mount/destroy + `generation` 陈旧回调丢弃 + `EngineOwnership` owned/borrowed/shared + 清理器逆序/异常隔离 + `CleanupReport`） | **Implemented（node,三宿主共用一套底座）** | E2（`controller.test.ts` 11 态全覆盖） | GAP-019 邻域；§12.4「不复制 Core」由 `m6.conformance.test.ts` ③ 段源级锁定 |
| 更新调度与事件合并 (M6-15) | `adapter/scheduling.ts`（`createUpdateScheduler` 三档 coalescing + `NON_DISCARDABLE` 永不过滤集 + `flushScheduled` 防重入 + `cancelGeneration` + `mergeSizeObservation`） | **Implemented（node,注入 clock/timer,零墙钟断言）** | E2（`scheduling.test.ts`：同帧同 semantic × 100 ⇒ `update()` 恰 1） | GAP-028 邻域（本切片一个墙钟阈值断言都不加） |
| 尺寸观测与 DPR 抖动抑制 (M6-12) | `adapter/size-observer.ts`（`createSizeObserver` RO 缺失降级 + `readDpr(win, maxDpr)` + 合并窗口,observer 计数与 `disconnect` 恰一次可断言） | **Partial**（替身 RO 可证；真实 `contentRect` 属 Browser Test） | E2（`size-observer.test.ts`） | 无（M7-09 浏览器矩阵补 E5/E6） |
| 状态桥接与 EngineEvent 订阅 (M6-14) | `adapter/{bridge,events}.ts`（`EngineEvent` 9 字段 + `subscribe(filter, priority)` + 回调异常隔离 + 重入保护 + `latestSnapshot()` 同引用稳定快照） | **Implemented（node 契约）** | E2（`bridge.test.ts`/`events.test.ts`） | 无 |
| SSR / Hydration 最小面 (M6-13) | `adapter/ssr.ts`（`isBrowserEnvironment` 纯 `typeof` 探测不引用全局标识符 + `assertImportSafe` + `createDeferredSurface` mount 期才检查宿主 + `serializeAdapterState`/`hydrateFromSerialized` 带 `serializationVersion`） | **Partial**（导入安全 = 真实 verified；hydration 矩阵 = not-verified） | E4（`ssr.test.ts` 在无 DOM 的 node 里动态 import 公共入口不抛） | **GAP-041**（已闭合）；余留项见 `M6_DEFERRED_WP` |
| React 注入式绑定 (M6-08) | `adapter/react/hooks.ts`（`createReactBinding(HostHooks)` → `useGenerativeArtController`,零框架包引用；重复 render 不重复初始化、unmount 恰一次 destroy、props 变更走 update、host 缺失返 `unavailable`） | **Partial**（绑定层真实；无渲染树,受零新依赖裁定约束） | E2（`hooks.test.ts` + `contract-suite.test.ts` 7/7） | **GAP-019** |
| Vue 注入式绑定 (M6-09) | `adapter/vue/composables.ts`（`createVueBinding({ref,watchEffect,onScopeDispose})` → `useGenerativeArt`,`mount/dispose/disposed` + 响应式源 `{get()}` 契约；watchEffect 重跑 N 次只产 1 次 flush） | **Partial**（同上,响应式为替身） | E2（`composables.test.ts` + `contract-suite.test.ts` 7/7） | **GAP-019** |
| Web Component Adapter 接入控制器 (M6-10) | `adapter/web-component/index.ts` 就地升级（惰性建类 + `typeof HTMLElement` 守卫保留;`connect/disconnect/attributeChanged/adoptedCallback` 全委托 controller + 调度器;新增 `adapterState()`/`adapterStats()` 只读面） | **Partial**（替身 customElements 证注册契约；Shadow DOM 隔离不可证） | E2（`contract-suite.test.ts` 5 passed + 2 有据 N/A） | 无（AC-008 判 partial） |
| Adapter 契约套件 (M6-17) | `adapter/contract-suite.ts`（GAQ-09-01 §4.1 的 7 个 test 方法逐字实现,`ADAPTER_CONTRACT_TESTS` 顺序即规范顺序；N/A 必须带理由否则判 failed） | **Implemented（react/vue 全过,wce/auto 带据 N/A）** | E2（`contract-suite.test.ts` 第 8 段四宿主路径） | 无（AC-010 判 partial） |

### GAQ-09 Testing

| 能力                      | 实况（M0 后）                                                                                       | 状态                     | 证据    | 关联 Gap                                |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------ | ------- | --------------------------------------- |
| 单元测试                  | node `npx vitest run` = **77 文件 / 1220 tests / 0 failed**（M7-02 追加边界/property 至 `determinism.test.ts` 末）；Scene/Transaction 契约由 `src/scene/` 覆盖（`scene-transaction.test.ts:39` AC-002 / `:64` AC-003、`scene-changeset.test.ts:57` AC-004 / `:114` AC-006、`scene-graph.test.ts:56`/`:90`、`scene-transform.test.ts:73`） | **Partial**              | E4      | GAP-015                                 |
| 导出面契约快照            | `src/public-api.snapshot.test.ts`（C-1，376 名称）                                                  | **Integrated**           | E3 + E4 | —                                       |
| Preset 事实基线           | `src/preset/preset-baseline.test.ts`（C-3）                                                         | **Integrated**           | E4      | —                                       |
| 测试侧类型检查            | `tsconfig.test.json` + `npm run typecheck:test`（C-4，0 error）                                     | **Integrated**           | E3      | **GAP-027 已闭合**                      |
| 依赖方向守卫              | ESLint `no-restricted-imports`（C-5）：11 条违规仅覆盖 3 条                                         | **Partial**              | E2      | **GAP-049 / 052**                       |
| 覆盖率统计                | `vitest.config.ts:12` 排除 `src/**/index.ts`                                                        | **Partial（虚高）**      | E2      | **GAP-046**                             |
| **视觉回归（GAQ-09-07）** | M7-07 交付：`tests/visual/canvas2d.visual.spec.ts` 用 Playwright 原生 `toHaveScreenshot`，Golden 落 `tests/visual/golden/canvas2d/dpr1/`（3 fixture seed 20261209）+ `index.json`（记生成环境 + `inputHash`）；单环境 chromium，跨平台不可比 → `landed-unverified`；原 `visual-regression.test.ts` 已 B-4 更名为 `determinism.test.ts` | **Partial**（landed-unverified，待远端 E4） | E2      | **GAP-016 已闭合（命名失真）**、GAP-020 |
| 浏览器 / E2E              | M7-01 起 `tests/` Playwright 子包（非 root devDeps）；M7-05～09 落 `tests/{contract,integration,visual,compat}/`（能力门降级、OffscreenCanvas 卸载、golden、DPR/reduced-motion 矩阵）chromium lane 本机 13 passed；WebGL/WebGPU 真实结论 `not-verifiable`（RSK-IMP-022），firefox/webkit 经 `PW_MATRIX` 仅 main/定时 | **Partial**（landed，远端 CI 未绿=GAP-022） | E2      | GAP-015                                 |
| 性能基准 CI 分离          | `perf.bench.test.ts` 30 断言仍在默认 `npm test`（D-5 以 observe 记录处置）；M7-08 只登记 observe-only 判定口径（固定迭代+预热+分位数，GH 数字不写基线），**不改阈值/include/quality job** | **Partial**              | E4      | **GAP-028**                             |

### GAQ-10 Engineering / 发布

| 能力                                       | 实况                                                                                                                              | 状态                 | 证据 | 关联 Gap                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---- | ------------------------------------------------------------- |
| `exports` 与产物一致                       | `./styles.css` 幽灵声明已移除（B-1）；2 subpath / 8 解析路径                                                                      | **Repaired-in-M0**   | E3   | **GAP-009 已闭合**                                            |
| 可复现安装                                 | `package-lock.json` 已修复（A-2，精确移除 7 个残缺条目）                                                                          | **Repaired-in-M0**   | E3   | **GAP-039 已闭合**（根因未查明，保留观察）                    |
| 构建产物                                   | 12 → **14**（tsup dts 拆分）                                                                                                      | **Integrated**       | E3   | **GAP-042**                                                   |
| 发布的 `d.ts` 可独立编译                   | 依赖 `@webgpu/types` 全局，消费者侧待验                                                                                           | **Partial**          | E3   | **GAP-043**（High）                                           |
| 包元数据（version / LICENSE / repository） | `LICENSE` 已建（MIT，`Copyright (c) 2026 RegalPine`）；`version` `0.0.0` → `0.1.0`；`npm pack --dry-run` 的 17 个文件含 `LICENSE` | **Repaired-in-M0**   | E3   | **GAP-018 / GAP-038 已闭合**（B-3 提交2；发布动作仍属 M8-08） |
| npm 发布实况                               | registry 仍返回 `E404`（从未发布，与 `0.1.0` 口径一致）；发布流水线未建                                                           | **Partial**          | E2   | **GAP-038 已闭合**，剩余「未发布」属 M8-08 而非缺陷           |
| CI/CD、依赖安全审计                        | `.github/workflows/ci.yml` 已于 G-1 落地（1 阻塞 + 3 observe-only），但**从未在远端跑过**（无推送凭证）；依赖审计未接             | **Partial**          | E2   | **GAP-022**（`deferred` + blocked-on）                        |
| `tsconfig` 路径别名                        | `tsconfig.json:24-26` 的 `@/*` 使用次数 **0**，tsup 无 alias                                                                      | **Broken（死配置）** | E2   | **GAP-021**                                                   |

### GAQ-11 视觉质量评价

| 能力                                                              | 状态        | 说明                                                 |
| ----------------------------------------------------------------- | ----------- | ---------------------------------------------------- |
| Evaluation Profile / Evaluators / Findings / Recommendations 全链 | **Missing** | GAQ-11 系列 10 份规范全部未实现（M5 起步 / M7 收口） |
| 视觉回归比对                                                      | **Missing** | 见 GAQ-09 行                                         |
| 视觉评价最小引擎 (M5-08, VQ-01/02/03/04/05 objective/E1)          | **Implemented（node,5/10 维;VQ-06/07/08/09/10 `not-verified`）** | `src/evaluation/{types,dimensions,scoring}.ts` 依 GAP-020 `resolutionStrategy: new` 授权新建;5 维全 `evidenceClass:'E1'`（不吹 E2/E3）,不建 `index.ts` barrel,不出口 `src/index.ts` → 167 不变;其余 5 维显式 `not-verified` 指向 M7-10 专家评审。**GAP-020** |
| 综合评分内核 (M5-09, Score/Confidence/Coverage 三重分离)          | **Implemented（node,uncalibrated）** | `src/evaluation/scoring.ts` 落实 GAQ-11-09 §6.2 权重来自 `EvaluationProfile`、§6.5 三重分离（confidence 绝不乘入 score）、§6.6 coverage、§11.4 严重缺陷门禁不被综合分替代（critical → `gate:'fail'` 但 score 保留不归零）;`calibration:'uncalibrated'` 写死进类型。**GAP-020** |

### GAQ-12 交付治理

| 能力                                        | 实况                                                                          | 状态            | 关联                        |
| ------------------------------------------- | ----------------------------------------------------------------------------- | --------------- | --------------------------- |
| 基线四件套取证（typecheck/lint/test/build） | `02-`～`05-` 报告 + 原始日志                                                  | **Integrated**  | A-3～A-6                    |
| Inventory / Dependency / API 盘点           | E-1 / E-2 / E-3 已提交                                                        | **Integrated**  | `docs/baseline/2026-12-09/` |
| Gap / Risk / Debt Register                  | 本文件 + `architecture-gaps.md`（E-4）、`risks.md`/`technical-debt.md`（E-5） | **In-progress** | E-4 / E-5                   |
| ADR 集 ADR-IMP-009～024                     | 未落地                                                                        | **Missing**     | F-6                         |
| WP 模板 / 标签 / tracker / Issue 流程       | 未落地                                                                        | **Missing**     | F-5                         |
| G0 Gate 决策记录                            | 未落地                                                                        | **Missing**     | G-2                         |

## 3. 六条端到端链路的断点检查（GAQ-13-02 §11.2 / §11.3）

| 链路                                                                      | 实际可达段                                     | 断点                                                                           | 已登记 Gap                 |
| ------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------- |
| 语义执行链 `Public API → Runtime → Semantic Pipeline → 六层语义 → Scene`  | API → Runtime → Scene（经 `switch(presetId)`） | **Semantic Pipeline 不存在**；六层仅 Geometry 接入                             | GAP-001、GAP-002、GAP-007  |
| 渲染执行链 `Scene → Render Graph → Selector → Renderer → Output`          | Scene → Canvas2D → （node stub 输出）          | **Render Graph 不存在**；**Selector/Capability 未接入**；真实光栅化无 E4       | GAP-004、GAP-005、GAP-031  |
| 并行执行链 `Runtime → Task Scheduler → Worker Pool → Worker → Result`     | 无（协议层可单独调用）                         | **调度器不存在**；`Scene` 含闭包不可克隆                                       | GAP-014、GAP-030           |
| 资源管理链 `Request → Manager → Handle → Owner → Release`                 | 无                                             | **整链缺失**（无统一资源模型）                                                 | GAP-014 邻域（M4/M5 立项） |
| 质量评价链 `Snapshot → Profile → Evaluators → Findings → Snapshot`        | 无                                             | **整链缺失**                                                                   | GAP-020                    |
| 产品交付链 `Source → Build → Package → Tarball → Consumer Test → Release` | Source → Build → 产物（14）                    | **Consumer Test 未做**、**Release 无远端 CI**（`LICENSE` 已随 B-3 提交2 就位） | GAP-022、GAP-042、GAP-043  |

按 §11.3「链路存在断点时必须创建 Architecture Gap」：上表 6 条链路全部存在断点，
断点已由 GAP-001～GAP-053 覆盖（详见 `architecture-gaps.md`），其中
**资源管理链**与**质量评价链**属整链缺失，M0 只登记不立项实现。

## 4. 定量结论

统计口径：§2 全部表格数据行，**每行取其状态列**（无状态列的行不计）；
用脚本 `docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs` 逐行解析
（实测输出 `rows=101 classified=101 unmatched=0`），结果可复现。

| 状态                                            | 数量   |
| ----------------------------------------------- | ------ |
| Missing                                         | **14** |
| Partial                                         | **29** |
| Implemented（含未接入 / 不可独立测 / 零调用点） | **32** |
| Broken                                          | **8**  |
| Integrated                                      | **13** |
| Repaired-in-M0                                  | **4**  |
| In-progress（治理类，E-4/E-5 自身）             | **1**  |
| **合计能力项**                                  | **101** |

→ **`Missing` + `Implemented` + `Broken` = 14 + 32 + 8 = 54 项，占 53.5%**；
即过半能力项「不存在 / 存在但未接线 / 声明与实现不符」。M6 追加的 15 行不改这一结论：
新增 8 项 `Implemented` 全部落在 node 内核 / 注入契约层（控制器与调度器被三宿主共用,但没有浏览器与
框架运行时证据）,新增 7 项 `Partial` 的缺口逐条写明在括号口径里。

> **M6 追加行（本表随之刷新）**：GAQ-07 +6 行、GAQ-08 +9 行,实测 `rows 86 → 101`、
> `Implemented 24 → 32`、`Partial 20 → 27`；**未新增状态词**（仍用 §1 既有七档）,`Missing`/`Broken`/
> `Integrated`/`Repaired-in-M0`/`In-progress` 计数不变。既有行的 `实现位置`/`关联 Gap` 单元格按实测
> 事实追加 M6 注（`preset/` 8→10 文件、`plugin/` 4→7 文件、`marketplace/` 176 行→3 文件、
> React/Vue/WCE 的旧薄壳定位、GAP-041 闭合）,**状态词一律未改**。
> ⚠ **同时发现并更正本表的既有失真**：M6 开工前本表写 `rows=78｜Missing 17｜Implemented 15`，
> 而 `git show HEAD` 的同一脚本口径实测为 **`rows=86｜Missing 16｜Implemented 24`** —— 差 8 行,
> 系 M5 追加行时只改了 GAQ-06 表格、未回填 §4（`tally-capability.mjs` 只校验「每行可归类」,
> 不比对 §4 手写数字,故未拦截）。本轮按实测一次改正并留此归因,同 GAP-056 一类问题,
> 不新增条目。复算命令：`node docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs`。

> **M7 收口后再校正（本轮文档一致性补齐）**：§4 手写 `Missing 16 / Partial 27` 与脚本实测
> `Missing 14 / Partial 29` 差 2 行，系 M7 期间 `ffe76b5`（「浏览器 / E2E」`Missing → Partial`）、
> `fb39619`（「视觉回归 GAQ-09-07」`Missing →` 已交付）两笔往 §2 加/改状态而未回填 §4——
> 根因同上（`tally-capability.mjs` 此前只校验「每行可归类」、不比对 §4 手写数）。本轮按实测
> 一次改正（`16 → 14`、`27 → 29`、`56 → 54`、`55.4% → 53.5%`，合计仍 101）并已在
> `tally-capability.mjs` 新增「反向核对 §4 手写数字」校验项，纳入 `ci.yml` 阻塞门禁，杜绝再漂移。
> 同 GAP-056 一类问题，**不新增条目**。

> **B-3 提交2 的两处改行（本表随之刷新）**：① 「包元数据（version / LICENSE / repository）」
> `Partial` → `Repaired-in-M0`（`LICENSE` 已建、`version` 取 `0.1.0`、`npm pack` 含 `LICENSE`）；
> ② 「CI/CD、依赖安全审计」`Missing` → `Partial` —— 该行原写「**无 workflow**」，但 `ci.yml`
> 早在 G-1（`5f5468f`）就已落地，属**E-4 矩阵未随 G-1 回填**的过期表述（本批复核时发现）。
> 净效果：`Missing 18 → 17`、`Repaired-in-M0 3 → 4`、`Partial` 一增一减保持 20。
> 复算命令：`node docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs`（首两行）。

- 「有代码但未接入运行时」的**整目录**共 8 个 / **4,985 行**
  （`field` 1,465 + `composition` 1,185 + `worker` 619 + `motion` 580 + `performance` 516 +
  `plugin` 216 + `css` 228 + `marketplace` 176，E-1 生产行数口径，锚 `5b35032`）→ 占生产代码 16,408 行的 **30.4%**。
  > **口径注（GAP-056）**：行数是**格式化敏感**度量。B-6 全量格式化后同脚本重算为
  > 5,019 / 17,238 = **29.1%**；「8 个整目录从未接入运行时」的结论不变。`tally-capability.mjs` 已改为
  > 从 `E-1`/`E-2` 派生 JSON 取数并打印基线对照。
  > **M6 注（引用关系变化,结论方向不变）**：`plugin` 与 `marketplace` 自 M6 起分别出现生产引用点（`src/extension/registry.ts` + `src/plugin/lifecycle.ts`；`src/marketplace/{repository,package}.ts` 经 `src/index.ts` 出口）,但两者仍未被 Core 运行时调用,「未接入渲染主链路」的判断对这两个目录**依然成立**;余下 6 个目录（`field`/`composition`/`worker`/`motion`/`performance`/`css`）无任何新增引用点。占比以脚本重算为准。
- 对应公共导出符号 **177 / 376 = 47.1%**（E-3 §3），含部分接入目录后落在 **55%～60%** →
  计划 R-03 的「约 60%」**成立**，且这是 M1 收窄导出面的主要工作量来源。
- `Integrated` 的 13 项集中在 `core` / `geometry` / `scene` / `preset` / `renderer/canvas2d`
  五个目录 → 与 E-2 依赖图的「主干」完全一致，M1 的语义接线只需在这条主干上展开。

## 5. 相对 PLAN §2.3 初稿的状态变化（M0 期间发生的，须可追溯）

| 能力             | PLAN §2.3                           | 本表                                   | 变化原因                                                          |
| ---------------- | ----------------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| Auto Init        | `Broken`（`src/auto.ts` 为空）      | **Repaired-in-M0** + 残留 GAP-041      | **B-2**（`980a711`），C-2 契约测试护栏                            |
| `exports` 契约   | GAP-009 记为待修                    | **已闭合**（`./styles.css` 移除）      | **B-1**（`7538d37`）                                              |
| 单元测试规模     | 「5 文件 / node 环境」              | **9 文件 / 127 tests**                 | **C-1/C-2/C-3**、**D-1～D-6**、B-4 更名                           |
| 视觉回归         | 记为「部分」倾向                    | **Missing**（确认）                    | **B-4** 证实 243 行内无任何图像比较，文件已更名                   |
| 测试侧类型覆盖   | GAP-027（1,104 行零类型覆盖，High） | **已闭合**（`typecheck:test` 0 error） | **C-4**                                                           |
| 真实渲染路径性能 | GAP-029（无任何测量，High）         | **已建立基线**（4 场景，node E4）      | **D-1～D-6**（`cd9bef0`）                                         |
| lint 债务        | 75 error / 6 warning                | **0 error / 14 warning**               | **B-5**（`7e11649`）；新增 warning 全部为 harness 的 `no-console` |
| 规模声明         | README「109 文件 / 16,699 行」      | **106 文件 / 16,408 行**（生产）       | **E-1** 一手实测 → 交 F-3 校正                                    |

## 6. 本矩阵自身的已知局限

1. **无浏览器证据**：所有与真实输出相关的能力上限为 E2（§1 边界），
   `WebGL`/`WebGPU`/`Offscreen` 的「Implemented」仅表示代码存在且通过 `tsc`，不表示可运行。
2. **远端未推送**：`origin/main` 仍停在 `5b35032`，本基线的 CI/门禁尚未在任何远端环境复现 → GAP-022。
3. **成熟度未评估**：GAQ-13-02 §13.3 的架构成熟度分级在 **G-2** 中给出，本表不做判定。
