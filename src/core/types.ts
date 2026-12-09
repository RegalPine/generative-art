// ─── Core Types ──────────────────────────────────────────────────────────────

/** Semantic art configuration — 8 core parameters exposed to users */
export interface SemanticArtConfig {
  /** 0~1 — Visual density of geometry */
  density?: number
  /** 0~1 — Structural complexity */
  complexity?: number
  /** 0~1 — Energy / motion intensity */
  energy?: number
  /** 0~1 — Softness of edges and transitions */
  softness?: number
  /** 0~1 — Depth perception intensity */
  depth?: number
  /** 0~1 — Visual rhythm strength */
  rhythm?: number
  /** 0~1 — Turbulence / noise intensity */
  turbulence?: number
  /** 0~1 — Focus / attention strength */
  focus?: number
}

/** Viewport information */
export interface Viewport {
  width: number
  height: number
  dpr: number
  aspectRatio: number
}

/**
 * A resolved scene ready for rendering
 *
 * @experimental — **unstable / 将在 M2 替换**。
 * 当前结构把 `drawCommands`（渲染层概念）与语义图层混在同一抽象层（GAP-003），
 * 且 `layers` 的载荷全为 `unknown`，不含批处理/拓扑信息（GAP-031）。
 * M2 将以 Render Graph 编译产物取代本类型。
 */
export interface Scene {
  layers: SceneLayer[]
  width: number
  height: number
  time: number
}

/**
 * A layer within a scene
 *
 * @experimental — **unstable / 将在 M2 替换**（见 {@link Scene}）。
 * `geometries` / `drawCommands` / `material` 均为 `unknown[]`，无类型约束；
 * `drawCommands` 的存在本身违反 GAQ-00-01 §5.1 依赖方向（语义层不应持有绘制命令）。
 */
export interface SceneLayer {
  id: string
  geometries: unknown[]
  drawCommands: unknown[]
  material: unknown
  zIndex: number
  opacity: number
}

/** Full configuration for creating a GenerativeArt instance */
export interface GenerativeArtConfig {
  /** Target canvas element or CSS selector */
  target: HTMLCanvasElement | string
  /** Preset ID or preset configuration */
  preset?: string | PresetConfig
  /** Semantic art overrides */
  semantic?: SemanticArtConfig
  /** Seed for deterministic generation */
  seed?: number
  /**
   * Renderer preference: `'auto' | 'canvas2d' | 'webgl' | 'webgpu'`
   *
   * @remarks
   * **当前实现忽略此字段。** `core/runtime.ts` 固定 `new Canvas2DRenderer()`，
   * WebGL / WebGPU / RendererSelector 虽已实现但尚未接入运行时（GAP-005）。
   * 该字段将在 **M3**（Renderer Contract）生效。
   *
   * @experimental
   */
  renderer?: 'auto' | 'canvas2d' | 'webgl' | 'webgpu'
  /** Max device pixel ratio (default: 2) */
  maxDpr?: number
  /** Enable animation (default: true) */
  animated?: boolean
}

/**
 * Preset configuration (simplified)
 *
 * @experimental — **与 `preset/types.ts` 的同名类型结构不兼容**（GAP-025）。
 * 本版本使用索引签名 `[key: string]: unknown`；`preset` 版本使用具名字段
 * `overrides?: Record<string, unknown>`。两者**不可互相赋值**。
 *
 * 本类型**未被 `src/index.ts` 公开导出**，仅通过 {@link GenerativeArtConfig.preset}
 * 间接暴露；公开面上以别名 `PresetReference` 指向 `preset` 版本。
 * 统一工作归 **M1-01**（消除领域类型重复定义）。
 */
export interface PresetConfig {
  id: string
  version?: string
  [key: string]: unknown
}

// ─── GenerativeArt Instance ──────────────────────────────────────────────────

/** The main GenerativeArt instance interface */
export interface GenerativeArt {
  /** Start rendering */
  start(): void
  /** Pause animation */
  pause(): void
  /** Resume animation */
  resume(): void
  /** Stop rendering */
  stop(): void
  /** Resize to new viewport */
  resize(width: number, height: number): void
  /**
   * Update semantic configuration at runtime
   *
   * @remarks
   * **当前实现不触发场景重建**：仅替换内部 `currentSemantic` 引用，已构建的
   * `Scene` 与已注册的绘制命令不受影响，因此多数语义字段在运行时不可见
   * （GAP-001）。将在 **M1** 接入 Semantic Pipeline 后生效。
   */
  update(config: Partial<SemanticArtConfig>): void
  /**
   * Switch preset
   *
   * @remarks
   * **当前实现为 no-op（空实现）**：`core/runtime.ts` 的 `setPreset()` 不读取
   * `id`、不重建场景、不抛错（GAP-006）。将在 **M1**（M1-13）实现。
   *
   * 迁移建议：当前请通过 `destroy()` 后以新 `preset` 重新 `createGenerativeArt()`
   * 达到等效结果。
   */
  setPreset(id: string): void
  /** Destroy instance and release resources */
  destroy(): void
}
