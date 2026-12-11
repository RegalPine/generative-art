> **⚠ 历史快照（non-normative）**
>
> - 本文件于 **2026-12-09 的 `74467f5`** 被删除，M0 的 **F-4** 依计划推荐选项 A 从 git 历史恢复；
>   内容取自末次修改提交 **`5b35032`（2026-10-29）**，即快照反映的是 **2026-10-29 之前**的 API 面貌，
>   而**非**当前实现。（计划 F-4 建议的措辞为「2026-10-07 之前」，与 `git log` 实测不符，此处按实测改写。）
> - **权威 API 清单**见 `docs/baseline/2026-12-09/public-api-inventory.md`（M0-03 / E-3 产出，
>   376 个导出符号），并由 `src/public-api.snapshot.test.ts` 作为回归护栏锁定。
> - 本文件与当前实现的已知偏差（恢复时逐条核对）：
>   - 第 61 行的 `renderer?: 'auto' | 'canvas2d' | 'webgl' | 'webgpu'` **当前被 Runtime 忽略**
>     （`src/core/runtime.ts` 从不读取该配置项）→ **GAP-005**，M3 接入。
>   - 第 82 行的 `setPreset(name: string): void` **当前为空实现**（`src/core/runtime.ts:152-153`）
>     → **GAP-006**，M1-13 实现。
>   - 语义参数（`update()` / `semantic`）**当前不改变画面** → **GAP-001**（Critical/P0），M1 修复。
>     （M1 起已失效：flow 端到端接通；2026-12-11 外观参数接线后 `update()` 亦接受 `appearance`。）
>   - 「CSS Integration」节的三条签名与实现不符：`semanticToCSSVariables` 在快照之前就已返回
>     `string`（而非 `Record<string, string>`），`createCSSObserver` 实际返回 `{ start; stop }`
>     而非 `{ disconnect }`，`parseCSSVariables` 的返回类型自 2026-12-11 起额外携带 `appearance`。
>     以 `src/css/parser.ts` 与导出面快照为准。
>   - 文件头声明的 **`Version: 2.0.0` 属快照内容**，不代表已发布版本；仓库的 version /
>     CHANGELOG 不一致问题登记为 **GAP-018 / GAP-038**，待 B-3 用户决策。
> - 修改本文件需同步 `docs/specs/INDEX.md` 与登记册；如与 `public-api-inventory.md` 冲突，
>   **以 inventory 为准**。

---

# API Reference

> **Package:** `@regalpine/generative-art`  
> **Version:** 2.0.0  
> **Module:** ESM + CJS dual format

---

## Quick Start

```typescript
import { createGenerativeArt } from '@regalpine/generative-art'

const art = createGenerativeArt({
  target: canvasElement,
  preset: 'flow',
  semantic: { density: 0.6, energy: 0.4, complexity: 0.5 },
})

art.start()
// ... later
art.destroy()
```

---

## Core

### `createGenerativeArt(config)`

Main entry point. Creates a GenerativeArt instance.

```typescript
function createGenerativeArt(config: GenerativeArtConfig): GenerativeArt
```

**GenerativeArtConfig:**
- `target: HTMLCanvasElement` — Canvas element
- `preset?: string` — Preset name (default: `'flow'`)
- `seed?: number` — Random seed
- `renderer?: 'auto' | 'canvas2d' | 'webgl' | 'webgpu'` — Renderer type
- `semantic?: Partial<SemanticArtConfig>` — Semantic overrides
- `appearance?: AppearanceConfig` — Appearance overrides（2026-12-11 追加，见下）

**SemanticArtConfig:**
- `density: number` (0~1) — Element count density
- `complexity: number` (0~1) — Geometric complexity
- `energy: number` (0~1) — Motion energy
- `softness: number` (0~1) — Edge softness
- `depth: number` (0~1) — Depth perception
- `rhythm: number` (0~1) — Rhythmic variation
- `turbulence: number` (0~1) — Flow turbulence
- `focus: number` (0~1) — Center focus

**GenerativeArt:**
- `start(): void` — Start rendering
- `pause(): void` — Pause rendering
- `resume(): void` — Resume rendering
- `stop(): void` — Stop rendering
- `destroy(): void` — Dispose all resources
- `update(config: Partial<SemanticArtConfig> & { appearance?: AppearanceConfig }): void` — Update semantic and/or appearance params（2026-12-11 起接受 `appearance`）
- `resetAppearance(): void` — 丢弃全部外观覆盖，回到 preset 自带外观（2026-12-11 新增）
- `setSeed(seed: number): void` — Change seed
- `setPreset(name: string): void` — Change preset
- `getState(): LifecycleState` — Current lifecycle state
- `getFPS(): number` — Current FPS

### Appearance Controls（2026-12-11 追加，**非** 2026-10-29 快照内容）

八个语义旋钮表达不了「线条什么颜色 / 多粗」，`appearance` 是为此新增的正交入口。
每个字段都是**覆盖**而非默认值：不传 = 保持该层自己产出的外观，因此
`appearance: {}` 与完全不传在像素上等价（默认零行为变更由
`src/pipeline/stages.test.ts`、`src/semantic-e2e.test.ts` 与视觉基线共同守住）。

```typescript
type AppearanceConfig = {
  color?: string // 线条主色，任意 CSS 颜色
  colorSecondary?: string // 色带第二色，仅与 color 同时给出才做 OKLab 渐变
  lineWidth?: number // 线宽 DIP，normalizeAppearance clamp 到 [0.1, 512]
  blendMode?: BlendMode // 10 值联合，写错是编译错误而非静默回退
}
```

| 入口                                                      | 载体       | 生效路径                                                                  |
| --------------------------------------------------------- | ---------- | ------------------------------------------------------------------------- |
| `createGenerativeArt({ appearance })`                     | 配置对象   | pipeline stage（进入 StageResult 哈希）或 legacy `applyAppearanceToScene` |
| `art.update({ appearance })`                              | 按字段合并 | 同上；省略字段保留上一次覆盖值                                            |
| `art.resetAppearance()`                                   | 方法       | 清空全部覆盖并重建                                                        |
| `--ga-color` / `--ga-color-secondary` / `--ga-line-width` | CSS 变量   | `parseCSSVariables` → `appearance`                                        |
| `data-ga-color` / `-color-secondary` / `-line-width`      | HTML 属性  | `autoInit()`，优先级高于 CSS 变量                                         |

> `--ga-blend-mode` **故意不存在**：合成方式与图层栈/后处理交互，且 `BlendMode`（10 值）是
> `ExtendedBlendMode`（16 值）的子集，用字符串变量表达会绕过编译期拼写检查。需要它时走
> 可编程的 `appearance.blendMode`。
>
> **优先级链（2026-12-11 起三级）**：用户 `appearance` > `PresetSchema.material` > 各层内置默认值。
> 中间级由 `src/preset/material-appearance.ts` 的 `resolveAppearance` 在 `rebuild()` 里**单点解析**，
> 两条构建路径（pipeline stage / legacy 末端 shim）同源。投影范围只有
> `color` / `color.secondary` / `lineWidth` / `blendMode` 四个字段；颜色对**成对**裁决 ——
> 用户给了 `color` 则整对归用户（丢弃 preset 的 `secondary`），只给 `colorSecondary` 则保留 preset 的
> base；`lineWidth` / `blendMode` 逐字段合并。
>
> ⚠ **默认渲染因此改变**：`preset.material` 生效后，60 个内置 preset 的默认色是各自声明的单色
> （flow `#4488cc` / aurora `#44cc88`），不再是 builder 调色板或 `hsl(210, 70%, …)` 派生色；
> flow 的默认 `blendMode` 也由 stage 的 `'screen'` 变为声明的 `'normal'`。
>
> 未接入项：`material.opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth`
> 仍只声明未消费（appearance 契约没有这些字段，刻意不投影）→ 登记为 **GAP-007** 的未闭合部分。
> 另：60 个内置 preset 无一声明 `color.secondary`，故 legacy 路径的 `colorEnd` 会被抹平为单色。

### Seed & Math

```typescript
createSeed(value: number): Seed          // Deterministic PRNG
createLifecycleStateMachine(): LifecycleStateMachine
normalizeSemanticConfig(config?: Partial<SemanticArtConfig>): SemanticArtConfig
createScheduler(callback: SchedulerCallback): Scheduler

// Vector math
vecAdd, vecSub, vecScale, vecLength, vecNormalize, vecDot, vecPerp
pointDistance, lerp, clamp, clamp01, smoothstep, pointToVec, vecToPoint
```

---

## Geometry

### Geometry Types

| Class | Description |
|-------|-------------|
| `CurveGeometry` | Unified curve with arc-length parameterization |
| `Polyline` | Piecewise linear curves |
| `QuadraticBezier` | Quadratic Bézier curve |
| `CubicBezier` | Cubic Bézier curve |
| `Spline` | Catmull-Rom spline |
| `Circle` | Circle/arc geometry |
| `Wave` | Parametric wave curves |
| `Ribbon` | Flowing ribbon geometry |
| `DefaultGeometryGenerator` | Config-driven geometry generation |

### Transform Utilities

```typescript
transformPoint(point: Point, matrix: TransformMatrix): Point
identityMatrix(): TransformMatrix
translateMatrix(tx: number, ty: number): TransformMatrix
rotateMatrix(angle: number): TransformMatrix
scaleMatrix(sx: number, sy: number): TransformMatrix
composeMatrix(...matrices: TransformMatrix[]): TransformMatrix
```

### Arc-Length Parameterization

```typescript
buildArcLengthTable(curve: Curve, samples?: number): ArcLengthEntry[]
tAtArcLength(table: ArcLengthEntry[], targetLength: number): number
sampleUniform(curve: Curve, count: number): Point[]
```

---

## Field

### Field Types

| Export | Description |
|--------|-------------|
| `createSimplexNoise(seed)` | 2D/3D simplex noise |
| `createFractalNoise(config)` | Multi-octave fractal noise |
| `ScalarNoiseField` | Noise → scalar field |
| `VectorNoiseField` | Noise → vector field |
| `CurlField` | Divergence-free curl noise |
| `CompositeField` | Field superposition |
| `TransformField` | Coordinate transformation |
| `createForceField(config)` | Attractor/repeller fields |
| `FlowField` | Grid-interpolated flow |
| `MagneticField` | Multi-pole magnetic |
| `MaskedField` | Field × mask modulation |
| `RadialMask` / `RectMask` | Field mask shapes |
| `DomainWarpField` | Dual-layer coordinate warping |

### Field Operations

```typescript
// Vector field operations
SubtractField, MultiplyField, ScaleField, NormalizeField
ClampField, RotateField, InvertField, BlendField

// Scalar field operations
ScalarAddField, ScalarMultiplyField, ScalarScaleField
ScalarClampField, ScalarInvertField
```

---

## Composition

### Distributions (12 algorithms)

| Class | Description |
|-------|-------------|
| `UniformDistribution` | Regular grid |
| `RandomDistribution` | Seeded random |
| `RadialDistribution` | Center-outward |
| `FlowDistribution` | Field-guided |
| `PoissonDistribution` | Bridson's algorithm |
| `SpiralDistribution` | Parametric spiral |
| `ClusterDistribution` | Gaussian clusters |
| `EdgeDistribution` | Edge-concentrated |
| `CenterDistribution` | Center-concentrated |
| `GoldenDistribution` | Fibonacci/golden angle |
| `OrganicDistribution` | Perturbed grid |
| `GridDistribution` | Strict grid + jitter |

### Advanced Composition

```typescript
applyNegativeSpace(points, regions): Point[]
applySymmetry(points, config, seed): Point[]
assignHierarchy(points, config, seed): HierarchyAssignment[]
assignDepth(points, config, seed): DepthAssignment[]
applyRhythm(count, config, seed): number[]
```

---

## Motion

### Motion Types (9 types)

| Class | Description |
|-------|-------------|
| `FlowMotion` | Field-guided flow |
| `DriftMotion` | Gentle drift |
| `WaveMotion` | Sinusoidal wave |
| `BreathingMotion` | Scale oscillation |
| `OrbitMotion` | Circular orbit |
| `PulseMotion` | Pulse effect |
| `RotationMotion` | Continuous rotation |
| `ParallaxMotion` | Depth parallax |
| `MorphMotion` | Multi-point morph |

### Motion Composition

```typescript
MotionComposer    // Priority + weight blending
ReducedMotion     // Accessibility wrapper
prefersReducedMotion(): boolean
```

---

## Material

### Color

```typescript
parseHexColor(hex: string): RGBColor
parseCSSColor(css: string): RGBColor
rgbToOKLab(rgb: RGBColor): OKLabColor
okLabToRGB(oklab: OKLabColor): RGBColor
okLabToCSS(oklab: OKLabColor): string
interpolateOKLab(color1: string, color2: string, t: number): string
```

### Material Effects

```typescript
createGlow(config): GlowEffect
createBlur(config): BlurEffect
createGrain(config): GrainEffect
createNoiseTexture(config): NoiseTextureEffect
createShadow(config): ShadowEffect
sampleGrain(grain, point): number
glowToShadow(glow): ShadowEffect
```

### Material Stack

```typescript
MaterialStack       // Multi-layer material
createMaterialStack(config): MaterialStack
```

### Blend Modes (16 modes)

`normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color-dodge`, `color-burn`, `hard-light`, `soft-light`, `difference`, `exclusion`, `hue`, `saturation`, `color`, `alpha`

---

## Renderer

### Renderers

| Renderer | Backend | Features |
|----------|---------|----------|
| `Canvas2DRenderer` | Canvas 2D | Full compatibility |
| `WebGLRenderer` | WebGL 1.0 | GPU acceleration, instancing |
| `WebGPURenderer` | WebGPU | Max performance, compute |

### Renderer Selection

```typescript
selectRenderer(context): RendererSelectionResult        // Sync (WebGL/Canvas2D)
selectRendererAsync(context): Promise<RendererSelectionResult>  // Async (WebGPU first)
detectBestRenderer(): 'webgpu' | 'webgl' | 'canvas2d'
negotiateCapabilities(preset, renderer): CapabilityResult
```

### Compositing & Post-processing

```typescript
createDefaultCompositePipeline(scene): CompositePipeline
applyCompositePipeline(pipeline, ctx): void

createDefaultPostProcessPipeline(): PostProcessPipeline
createBloomEffect(config): PostProcessEffect
createDOFEffect(config): PostProcessEffect
createVignetteEffect(config): PostProcessEffect
createFilmGrainEffect(config): PostProcessEffect
createChromaticAberrationEffect(config): PostProcessEffect
postProcessToCSSFilter(effects): string
```

---

## Preset

### Built-in Presets (8)

`FLOW_PRESET`, `AURORA_PRESET`, `WAVE_PRESET`, `RIBBON_PRESET`, `ORGANIC_PRESET`, `ORBITAL_PRESET`, `MESH_PRESET`, `ATMOSPHERE_PRESET`

### Preset Management

```typescript
getPreset(id: string): PresetSchema | undefined
listPresets(): PresetSchema[]
registerPreset(preset: PresetSchema): void

// Versioning
parseVersion(version: string): ParsedVersion
compareVersions(a: string, b: string): -1 | 0 | 1
satisfiesVersion(version: string, minVersion: string): boolean
bumpVersion(version: string, type: 'major' | 'minor' | 'patch'): string

// Validation
validatePreset(preset: PresetSchema): ValidationResult

// Performance
getPerformanceConstraints(profile: PerformanceProfile): PerformanceConstraints
inferPerformanceProfile(preset: PresetSchema): PerformanceProfile
scalePresetForProfile(preset: PresetSchema, profile: PerformanceProfile): PresetSchema

// Negotiation
negotiatePreset(preset, rendererCaps, profile): NegotiationResult
```

---

## CSS Integration

```typescript
parseCSSVariables(element: HTMLElement): Partial<SemanticArtConfig>
createCSSObserver(element, callback): { disconnect(): void }
semanticToCSSVariables(semantic: SemanticArtConfig): Record<string, string>

// Responsive
createResponsiveManager(breakpoints?): ResponsiveManager
mergeResponsiveConfig(base, overrides): SemanticArtConfig
DEFAULT_BREAKPOINTS: ResponsiveBreakpoint[]
```

**2026-12-11 实况**（上面三条签名属 2026-10-29 快照，与实现不符，见文件头说明）：

```typescript
parseCSSVariables(el: HTMLElement): Partial<SemanticArtConfig> & { appearance?: AppearanceConfig }
createCSSObserver(el, cb): { start(): void; stop(): void }
semanticToCSSVariables(config: SemanticArtConfig & { appearance?: AppearanceConfig }): string

CSS_VARIABLES: string[]         // **11 项**（8 条意图 + 3 条外观），2026-12-11 由 8 项扩容
APPEARANCE_VARIABLES: string[]  // ['--ga-color', '--ga-color-secondary', '--ga-line-width']
```

> 分表而非合表的原因：八条意图变量走 `parseFloat` + `clamp01`，而颜色是不透明 token、
> 线宽是无界像素值，共用一张映射会把 `#f00` 变成 `NaN`、把 `3` 变成 `1`。
> 因此**构建控制面板时不要拿 `CSS_VARIABLES` 统一 clamp**，外观三项请用 `APPEARANCE_VARIABLES`。
> 另：`createCSSObserver` 的变更检测此前有缺陷（用变量名索引以字段名为键的对象，恒判「未变化」），
> 2026-12-11 已修 —— 在此之前「改 `--ga-*` 无反应」属缺陷而非配置问题。

---

## Plugin System

```typescript
interface Plugin {
  meta: PluginMeta
  install(ctx: PluginContext): void
}

pluginRegistry.install(plugin): void
pluginRegistry.uninstall(name: string): void
pluginRegistry.list(): PluginMeta[]
installPlugin(plugin): void
uninstallPlugin(name: string): void
listPlugins(): PluginMeta[]
registerCustomPreset(preset: PresetSchema): void
```

---

## Framework Adapters

### React

```typescript
createCanvasAdapter(props: GenerativeArtCanvasProps): { instance, canvas }
updateCanvasAdapter(instance, props): void
resizeCanvasAdapter(instance, width, height): void
destroyCanvasAdapter(instance): void
```

### Vue

```typescript
createVueAdapter(props: GenerativeArtVueProps): { instance, canvas }
updateVueAdapter(instance, props): void
destroyVueAdapter(instance): void
```

### Auto Init

```typescript
autoInit(root?: HTMLElement | Document): AutoInitResult
// Scans DOM for [data-generative-art] elements
```

### Web Component

```typescript
registerWebComponent(): void
isWebComponentRegistered(): boolean
// <generative-art preset="flow" density="0.6"></generative-art>
```

---

## Performance

```typescript
// Tier system (0=low → 3=maximum)
getTierConfig(tier: PerformanceTier): TierConfig
clampTier(tier: PerformanceTier): PerformanceTier

// Device detection
detectDevice(): DeviceInfo
detectInitialTier(): PerformanceTier

// FPS monitoring
new FPSMonitor(windowSize?): FPSMonitor
// .start(), .stop(), .tick(time), .fps, .averageFps

// Adaptive performance
new AdaptivePerformance(config?): AdaptivePerformance
// .update(fps): PerformanceTier

// Render quality
getRenderQuality(tier): RenderQualitySettings
scaleRenderQuality(settings, factor): RenderQualitySettings
```

---

## Worker

```typescript
WorkerManager              // Worker pool management
createWorkerManager(config): WorkerManager
createFieldWorker(): WorkerManager
computeFieldInWorker(manager, payload): Promise<Float32Array>
createMotionWorker(): WorkerManager
computeMotionInWorker(manager, payload): Promise<Float32Array>
```

---

## Tools

```typescript
// Performance panel
PerfPanel                  // Real-time monitoring overlay
createPerfPanel(config?): PerfPanel

// Preset validator
validatePresetJSON(json: string): ValidationResult
validatePresetObject(preset: unknown): ValidationResult
formatValidationResult(result: ValidationResult): string

// Marketplace
PresetLoader              // Preset loading + caching
createPresetLoader(api): PresetLoader
createMockMarketplaceAPI(): MarketplaceAPI
```

---

## Entry Points

| Import | Description |
|--------|-------------|
| `@regalpine/generative-art` | Main package (all exports) |
| `@regalpine/generative-art/auto` | Auto-init (tree-shakeable) |

> 当前 `package.json#exports` 只声明 `.` 与 `./auto` 两个入口（与 `check-exports-artifacts.mjs`
> 报的 `subpath=2` 一致）。`./styles.css` **未**在 exports 中声明，也**不**随包发布 —— 引用它会解析失败
> （历史声明见 GAP-009，已 `resolved`）。样式随主入口内联，无独立 CSS 子路径。

---

## Public API & Compatibility Governance（M8-04）

本包的公共 API 契约由**可执行快照**权威定义，不是自由文本：

- **`src/public-api.snapshot.test.ts`** 锁定 `src/index.ts` 的导出名集合 ——
  **177 项 type-only 快照** + **两张 inline snapshot**（导出名清单）。任何导出增删/改名都会使其变红。
  （口径 2026-12-11 由 175 → 177：外观参数接线新增 `AppearanceConfig` / `AppearanceParameters`
  两个 type-only 导出；值侧另有 `APPEARANCE_VARIABLES` / `DEFAULT_APPEARANCE` /
  `normalizeAppearance` / `isParseableCSSColor`，只进 inline 清单、不影响 type-only 差值。
  历史文档与 M8 批次记录中的「175」均指本次变更前状态。）
- 因此**「API 变更」在物理上无法静默发生**：滚动快照 = 一次显式的、需在 commit/PR 里论证的评审动作。
  「API Diff = 空集」本身即是一项可核验的交付成果（见 CHANGELOG M8-04 节）。

### 兼容性策略（Semantic Versioning）

遵循 [SemVer 2.0.0](https://semver.org/spec/v2.0.0.html)：

| 变更类型 | 版本位 | 快照影响 | 处置 |
|----------|--------|----------|------|
| Bug fix / 内部重构（导出集合不变） | PATCH `x.y.Z` | 无 | 常规；`check-dist-ast-equivalence` 守运行时等价 |
| 新增向后兼容导出（`export` 新符号） | MINOR `x.Y.0` | 滚动 type-only 快照 +1 | 强制评审：新符号必须进快照并说明稳定性 |
| 破坏性变更（删/改导出名、改签名语义、改默认值） | MAJOR `X.0.0` | 滚动快照 | **需 ADR + 弃用流程**；默认值类属破坏性契约变更（如 seed）由用户裁定 |

`0.y.z` 阶段（当前 `0.1.0`，**从未发布 registry**）MINOR/MAJOR 边界从宽，但快照门不变。

**2026-12-11 外观批次的归类（ADR-IMP-025 §9）**：

| 变更                                                 | 归类                            | 说明                                                                                                                                |
| ---------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 6 个新增导出                                         | MINOR                           | 纯新增，`REMOVED = []`（E-3 实测）                                                                                                  |
| `update()` 参数放宽（新增可选 `appearance`）         | MINOR（向后兼容）               | 旧调用签名完全可用                                                                                                                  |
| **`GenerativeArt` 新增必需方法 `resetAppearance()`** | MINOR，但**对实现方是破坏性的** | 调用方无感；**自行 `implements GenerativeArt` 的第三方升级即编译失败**，须补 1 个方法。是否降级为 optional 记为 M8-08 前待决（MR2） |
| `CSS_VARIABLES` 取值 8 → 11 项                       | MINOR（行为变更，非签名变更）   | 导出名与类型不变；依赖其内容做统一 clamp 的宿主需改用 `APPEARANCE_VARIABLES`                                                        |
| 默认渲染输出                                         | **零变更**                      | `DEFAULT_APPEARANCE = {}`，未配置外观时代码路径与数值逐字同改动前                                                                   |

### 弃用流程（Deprecation）

破坏性移除**不得**一次删除，按下述顺序：

1. **标记**：旧导出加 `@deprecated` JSDoc，指明替代路径与目标移除版本；**不**从快照删除（保持集合不变）。
2. **过渡期**：至少跨 **一个 MINOR** 保留旧路径，运行期可发一次性告警（不抛错，避免破坏 byte-for-byte 等价）。
3. **移除**：到达承诺版本后，随 MAJOR 从快照删除，并在 CHANGELOG 的 `Removed` 段落列明。
4. **留痕**：弃用/移除都必须在 `CHANGELOG.md` 与相关 `docs/adr/ADR-IMP-*.md` 双登记；
   `docs/registers/capability-matrix.md` 的对应 GAQ 条目状态同步。

> 纪律：本节是**流程约束**，非新增校验器。执行仍靠现有四道护栏（导出快照、`check-exports-artifacts`、
> `check-dist-ast-equivalence`、`tally-*` 治理门）+ PR 评审，不另造 API-diff 工具（避免治理自我繁殖）。
