import type { SemanticParameters } from '../domain/semantic'
import type { PresetConfig as PresetSchemaConfig } from '../preset/types'

// ─── Core Types ──────────────────────────────────────────────────────────────

/**
 * Semantic art configuration — 8 core parameters exposed to users.
 *
 * Single source of truth is {@link SemanticParameters} in `src/domain/semantic.ts`
 * (GAP-025). This is a structural, all-optional projection of it, so every
 * existing consumer keeps working unchanged and the public symbol name is stable.
 */
export type SemanticArtConfig = {
  -readonly [K in keyof SemanticParameters]?: SemanticParameters[K]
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
 * @remarks
 * Converged to a single source of truth (GAP-012): this is now an alias of
 * `preset/types.ts`'s `PresetConfig` intersected with an index signature. The
 * index signature is retained so user object literals (and the legacy
 * free-form shape) stay assignable in both directions — no type-breaking change.
 *
 * The public symbol is re-exported by `src/index.ts` as `PresetReference`
 * (pointing at the `preset` version), so this name remains internal-only.
 */
export type PresetConfig = PresetSchemaConfig & { [key: string]: unknown }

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
   * Update semantic configuration at runtime.
   *
   * @remarks
   * For pipeline-backed presets (currently `flow`), a change to any semantic
   * field triggers a transactional scene rebuild — semantic parameters now
   * affect the picture (GAP-001). Non-whitelisted presets keep the legacy path.
   * The commit is atomic (frozen snapshot) and no-op when nothing changed.
   */
  update(config: Partial<SemanticArtConfig>): void
  /**
   * Switch preset.
   *
   * @remarks
   * Implemented (GAP-006): resolves `id` via the preset registry and rebuilds
   * the current scene. Throws `PipelineError` with reason `PRESET_NOT_FOUND`
   * when the id is unregistered (silent no-op → explicit failure).
   */
  setPreset(id: string): void
  /** Destroy instance and release resources */
  destroy(): void
}
