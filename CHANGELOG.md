# Changelog

All notable changes to `@regalpine/generative-art` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **版本口径声明**（2026-12-10，M0 / B-3 提交2；闭合 GAP-018、GAP-038）
>
> 本包**从未发布到 npm registry**：`npm view @regalpine/generative-art versions` 返回 `E404`
> （取证 `docs/baseline/2026-12-09/00-npm-publish-status.md` §2）。因此本文下方的 `[2.0.0]` 与
> `[1.0.0]` 两节记录的是**设计里程碑声明，不是发布历史** —— 其中列出的能力（WebGPU、Worker、
> 后期处理、Marketplace 等）在 M0 期间**没有浏览器侧运行证据**，能力现状一律以
> `docs/registers/capability-matrix.md` 的判定为准。首个真实版本号取 `0.1.0`，与 `package.json`
> 一致。历史节原文保留不删，是为了不销毁既有开发记录；但任何人不得据此判断发布序列或成熟度。

---

## [Unreleased] — M1 Core Runtime 与语义贯通（垂直切片，尚未发布）

> 本切片把 `flow` 一个 preset 端到端接入 Semantic Pipeline，使**语义参数首次真正改变画面**
> （闭合第一优先级 GAP-001 的 flow 侧）。其余 59 个 preset 仍走 legacy `buildScene` switch，
> 逐字节行为不变（回退成本 = 从 `PIPELINE_PRESET_IDS` 删 `'flow'`）。GAP-002/006/008/012/024/025 相应推进。

### Added

- 领域契约单一来源 `src/domain/`：`SemanticParameters`（8 字段权威）、`normalizeSemantic`
  （非有限值 NaN/Infinity 回落 0.5 → GAP-024）、顺序无关子种子 `deriveStageSeed`、Stage 契约
  （`SemanticStage`/`StageContext`/`StageResult`）、`PipelineError`。
- 执行模型 `src/pipeline/`：`createSemanticPipeline` —— 真实 DAG（拓扑排序，非固定数组）、
  `FULL`/`INCREMENTAL`、事务式提交（浅拷贝 + `Object.freeze`，失败/取消保留旧结果）、`AbortSignal`
  取消、按声明输入 + 上游 `outputHash` + `stageSeed` + `version` + `tier` 的缓存键（GAP-002 前半）。
- Color 层契约所有者 `src/color/`（`ADR-IMP-012 §6`）：`ColorConfig` 权威定义 + re-export
  `../material/color`，`ColorStage` 输出解析后颜色/luminance plain data。
- 六层 Stage 适配器（`stage.ts`）：geometry/field(Pattern)/composition(Layout)/motion/material，
  输出全部为可 hash 的 plain data；`src/scene/semantic-scene.ts` 为全仓唯一 `drawCommands` 生产点。
- 公共 API 追加最小公开面：值 `createSemanticPipeline`、`PipelineError`、`normalizeSemantic`、
  `deriveStageSeed`；类型 `SemanticParameters`/`SemanticLayerId`/`StageContext`/`StageResult`/
  `SemanticStage`/`PipelineMode` + 六层 `*StageOutput`。零删除；快照 type-only 差 144 → 156。
- 测试：`domain`/`pipeline`/`equivalence`/六层 `stages`/`semantic-e2e`（flow 端到端单调性 + 确定性
  + 与 legacy 结构等价）。

### Changed

- **`flow` 现由语义驱动**：`update(config)` 对 `committedSemantic` 逐字段变更检测 → 事务式重建 Scene；
  `density` 等语义参数改变 `layers`/`drawCommands` 数量（GAP-001 机器证据 = `semantic-e2e.test.ts`）。
- **`setPreset(id)` 真实生效**：已注册 preset 更新并 `rebuild()`；未注册抛 `PipelineError('PRESET_NOT_FOUND')`
  （原为静默空实现 → GAP-006）。
- `SemanticArtConfig` 改为对 `SemanticParameters` 的映射别名、`PresetConfig` 收敛为单一来源别名
  （GAP-012/025），四层内联语义投影引用 `SemanticParameters`；公共符号名不删，仅换源。

---

## [0.1.0] — 2026-12-10（M0 基线冻结点，尚未发布）

M0 的目标是「可信基线 + 冻结决策」，**零运行时行为变更**（边界由 `docs/adr/ADR-IMP-024.md` 定义，
等价性由 `docs/baseline/2026-12-09/evidence/tools/check-dist-ast-equivalence.mjs` 与
`check-exports-artifacts.mjs` 证明；口径见 `docs/governance/wp-tracker.md` §5.12）。

### Added

- `LICENSE`：MIT 全文，版权主体 `RegalPine`（此前 `package.json` 声明 MIT 但文件不存在）
- 治理基础设施：`docs/governance/wp-tracker.md`、`labels.md`、`.github/ISSUE_TEMPLATE/wp-task.md`、
  7 个治理校验器（`tally-{gaps,debt,risks,capability,adrs}` 等）、本地等价 CI
  `.github/workflows/ci.yml`（**未在远端运行过** → GAP-022）
- 测试基线：导出面快照 `src/public-api.snapshot.test.ts`、`auto` 入口契约、preset 事实基线、
  `tsconfig.test.json` + `npm run typecheck:test`、ESLint 依赖方向守卫、node 侧 stub-ctx 渲染路径
  harness 与 4 场景性能基线 → `npm run test` 实测 9 files / 127 passed
- 决议与台账：`docs/adr/ADR-IMP-009.md`～`024.md`（16 份）、`docs/registers/` 四册
  （architecture-gaps 56 条 / risks / technical-debt / migration-backlog）、
  `docs/gates/G0-decision-record.md`、`docs/baseline/2026-12-09/` 取证报告集
- `.nvmrc`（Node 24.13.0）与 `.git-blame-ignore-revs`

### Changed

- `package.json`：`version` `0.0.0` → `0.1.0`；补 `repository.url` 与 `author`（取自 git 元数据）
- `src/auto.ts`：由空实现改为 re-export `autoInit`（GAP-010，依据 ADR-IMP-022）
- `src/visual-regression.test.ts` → `src/determinism.test.ts`：原名声称做图像比较而实际没有（GAP-016）
- `src/core/runtime.ts`：删除 75 个未使用导入导致的 lint error（零行为变化）
- 全量 Prettier 格式化，隔离为单个 `style:` 提交以免污染 blame

### Removed

- `package.json` 的 `./styles.css` 幽灵导出：该产物从未被构建出来（GAP-009，依据 ADR-IMP-023）

### Fixed

- `package-lock.json` 的 7 个残缺平台可选依赖条目 → `npm ci` 恢复可用（GAP-039；**根因未查明、
  未跨平台验证**，仍保留观察）
- README 的规模/能力数字全部替换为实测值并标注取证出处，新增「已知限制」章节（GAP-017）
- `docs/API_REFERENCE.md` 被删除造成的 README 坏链与规范断链（GAP-035）

### 已知限制（M0 明确不做）

- 视觉回归（GAQ-09-07）= **Missing**，M7-07 交付；浏览器 / 集成层测试同样缺位
- `npm run test` 仍包含墙钟敏感的 `perf.bench.test.ts`（GAP-028，计划 D-5 禁止改 `vitest.config.ts`）
- **51/60 个 preset 与 `seed` 完全无关**（GAP-040，确定性声明名不副实）、
  React / Vue Adapter 非组件实现（GAP-019）
- 逐条待裁决见 `docs/gates/G0-decision-record.md` §13

---

## [2.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 本节及下一节写于 npm 发布之前，记录的是当时的**计划里程碑**。其中 WebGPU / Worker /
> `OffscreenRenderer` / 后期处理 / Marketplace 等条目的运行时行为在 M0 未取得浏览器侧证据
> （见 `capability-matrix.md` 与 GAP-016、GAP-019、GAP-040）。不得据此判断本包曾发布过 2.0.0。

### Added

#### WebGPU Renderer (Sprint 18)
- `WebGPURenderer` — GPU-accelerated renderer using WebGPU API
- WGSL shader modules (vertex + fragment)
- WebGPU render pipeline with interleaved vertex buffers
- Batch draw call submission
- WebGPU blend mode mapping (16 modes)
- `isWebGPUAvailable()` / `requestWebGPUDevice()` utilities
- `selectRendererAsync()` — async renderer selection with WebGPU support

#### Parallel Computation + Worker (Sprint 19)
- `WorkerManager` — Web Worker pool with request/response correlation
- Worker protocol with Transferable Objects for zero-copy data transfer
- `computeFieldInWorker()` — offload field computation to worker thread
- `computeMotionInWorker()` — offload motion computation to worker thread
- `OffscreenRenderer` — render in worker thread via OffscreenCanvas
- `isOffscreenCanvasAvailable()` detection

#### Advanced Compositing + Web Component (Sprint 20)
- Multi-pass compositing pipeline (`CompositePipeline`)
- Composite operations: over / in / out / atop / xor / plus
- Post-processing pipeline: bloom, DOF, vignette, chromatic-aberration, film-grain, color-grade
- CSS filter generation from post-processing config
- `GenerativeArtElement` — Web Component `<generative-art>`
- `registerWebComponent()` / `isWebComponentRegistered()` utilities

#### Tools + Ecosystem (Sprint 21)
- `PerfPanel` — real-time performance monitoring overlay (FPS, draw calls, tier)
- `validatePresetJSON()` / `validatePresetObject()` — preset validation tools
- `PresetLoader` — marketplace preset loading with cache
- `MarketplaceAPI` interface + `createMockMarketplaceAPI()` for development
- Preset search, download, publish protocol types

### Changed
- Renderer selector now supports WebGPU → WebGL → Canvas2D fallback chain
- `selectRendererAsync()` added alongside sync `selectRenderer()`
- `@webgpu/types` added as devDependency

---

## [1.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 同上：本节是里程碑声明。其中「8 built-in presets」与实测的 60 个 preset 定义 / 8 个具名导出不等价
> （`docs/baseline/2026-12-09/public-api-inventory.md`），且 `Renderer Layer` 条目的运行时行为未取证。

### Added

#### Core Architecture (P0 — Sprint 0~9)
- Six-layer semantic model: Geometry → Field → Composition → Motion → Material → Renderer
- `createGenerativeArt()` — main entry point
- Seed-based deterministic generation (`createSeed()`)
- Semantic config normalization (density, complexity, energy, etc.)
- Lifecycle state machine (idle → initializing → ready → rendering → paused → disposed)
- Delta-time scheduler (no fixed FPS assumption)
- Math utilities (vec2 operations, lerp, clamp, smoothstep)

#### Geometry Layer
- `CurveGeometry` — unified curve interface with arc-length parameterization
- `Polyline` — piecewise linear curves
- `QuadraticBezier` / `CubicBezier` — Bézier curves
- `Spline` — Catmull-Rom spline through control points
- `Circle` — circle/arc geometry
- `Wave` — parametric wave curves
- `Ribbon` — flowing ribbon geometry
- `DefaultGeometryGenerator` — config-driven geometry generation
- Transform matrix utilities (translate, rotate, scale, compose)

#### Field Layer
- `ScalarField` / `VectorField` interfaces
- `createSimplexNoise()` — seed-driven 2D/3D simplex noise
- `createFractalNoise()` — multi-octave fractal noise
- `ScalarNoiseField` / `VectorNoiseField` — noise-based fields
- `CurlField` — divergence-free curl noise field
- `CompositeField` — field superposition
- `TransformField` — field coordinate transformation
- `createForceField()` — attractor/repeller force fields
- Field operations: Subtract, Multiply, Scale, Normalize, Clamp, Rotate, Invert, Blend
- `FlowField` — grid-interpolated flow field
- `MagneticField` — multi-pole magnetic field
- `MaskedField` — field × mask modulation
- `RadialMask` / `RectMask` — field mask shapes
- `DomainWarpField` — dual-layer coordinate warping

#### Composition Layer
- 12 distribution algorithms: Uniform, Random, Radial, Flow, Poisson Disk, Spiral, Cluster, Edge, Center, Golden, Organic, Grid
- `applyNegativeSpace()` — protected region filtering
- `applySymmetry()` — 5 symmetry modes (horizontal, vertical, radial, rotational, mirror)
- `assignHierarchy()` — 3-level visual hierarchy
- `assignDepth()` — depth layer assignment with decay
- `applyRhythm()` — 5 rhythm patterns

#### Motion Layer
- 9 motion types: Flow, Drift, Wave, Breathing, Orbit, Pulse, Rotation, Parallax, Morph
- `MotionComposer` — priority + weight-based motion blending
- `ReducedMotion` — accessibility wrapper with energy reduction
- `prefersReducedMotion()` — browser preference detection

#### Material Layer
- OKLab color space for perceptually uniform interpolation
- `parseHexColor()` / `parseCSSColor()` — color parsing
- `resolveMaterial()` — semantic → material resolution
- 5 material effects: Glow, Blur, Grain, NoiseTexture, Shadow
- `MaterialStack` — multi-layer material composition
- 16 blend modes with Canvas2D composite operation mapping

#### Renderer Layer
- `Canvas2DRenderer` — Canvas 2D rendering
- `WebGLRenderer` — WebGL 1.0 rendering with shader pipeline
- `WebGPURenderer` — WebGPU rendering (v2.0)
- Capability negotiation (`negotiateCapabilities()`)
- Auto renderer selection (`selectRenderer()` / `selectRendererAsync()`)
- DPR management

#### Preset System
- 8 built-in presets: Flow, Aurora, Wave, Ribbon, Organic, Orbital, Mesh, Atmosphere
- Version management (parse, compare, satisfy, bump)
- Preset validation with error/warning reporting
- Performance profiles (light, balanced, rich, experimental)
- Preset capability negotiation

#### CSS Integration
- CSS variable parsing → semantic config
- CSS observer for live variable changes
- Semantic → CSS variable conversion
- Responsive breakpoints (mobile, tablet, desktop, large)

#### Plugin System
- `Plugin` contract with `install(PluginContext)`
- `pluginRegistry` — install/uninstall/list plugins
- Register custom geometry, field, motion, material, preset

#### Framework Adapters
- React adapter pattern (`createCanvasAdapter()`)
- Vue adapter pattern (`createVueAdapter()`)
- Auto-init from DOM data attributes (`autoInit()`)
- Web Component `<generative-art>` (`GenerativeArtElement`)

#### Performance System
- 4-tier performance model (0=low → 3=maximum)
- Device detection (mobile/tablet/desktop, WebGL/WebGPU, memory, cores)
- `FPSMonitor` — real-time frame rate tracking
- `AdaptivePerformance` — dynamic tier adjustment based on FPS
- Render quality settings per tier

---

## [0.0.0] — Project Initialization（占位版本，从未发布）

> `package.json` 长期停在脚手架默认值 `0.0.0`。M0 / B-3 提交2 起改为 `0.1.0`，本节保留为脚手架记录。

- Project scaffold (tsup, vitest, eslint, TypeScript strict)
- ESM + CJS dual format build
- Zero runtime dependency
