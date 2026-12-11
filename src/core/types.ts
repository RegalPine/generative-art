import type { SemanticParameters } from '../domain/semantic'
import type { AppearanceParameters, BlendMode } from '../domain/appearance'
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

/**
 * Appearance configuration — the visual knobs the eight semantic parameters
 * cannot express ("what color are the lines", "how thick").
 *
 * Every field is an **override**: unset means "keep what the layer produces", so
 * `{}` is visually identical to not passing `appearance` at all. On the pipeline
 * path the overrides are consumed inside the color / material stages (therefore
 * hashed with the StageResult); on the legacy builder path they are applied to the
 * built scene — see `scene/appearance-override.ts` for the per-command rules.
 *
 * `blendMode` is typed by the domain's {@link BlendMode} union rather than the
 * domain contract's looser `string`, so a typo is a compile error instead of a
 * silent fallback. The union is owned by `src/domain/appearance.ts` (and re-exported
 * by `src/material/types.ts`) precisely so that this module can name it without
 * depending on `material`, which would close a `core ↔ material` cycle.
 */
export type AppearanceConfig = Omit<AppearanceParameters, 'blendMode'> & {
  blendMode?: BlendMode
}

/** Viewport information */
export interface Viewport {
  width: number
  height: number
  dpr: number
  aspectRatio: number
}

/**
 * A resolved scene ready for rendering.
 *
 * @deprecated — GAP-003 已在 M2 解除:绘制命令不再挂在本语义层,而是权威落在
 * `renderer/types` 的 {@link RenderScene}/{@link RenderLayer}/{@link DrawCommand};
 * 结构语义由类型化的 `scene/scene-model` 的 {@link SceneModel} 承载,渲染执行依赖由
 * `render-graph` 编译产物表达。本类型仅作为过渡期的 legacy 投影保留(命令字段已移除),
 * 后续里程碑将随 Canvas2D 消费 Execution Plan(M3-02)一并收敛。
 */
export interface Scene {
  layers: SceneLayer[]
  width: number
  height: number
  time: number
}

/**
 * A layer within a legacy {@link Scene}.
 *
 * @deprecated — 见 {@link Scene}。GAP-003:原 `drawCommands` 字段已从公共 Scene 移除
 * (命令权威迁 `renderer/types`);保留的 `geometries` / `material` 为向后兼容的死载荷,
 * 类型化替代见 `scene/scene-model` 的 {@link SceneComponent}。
 */
export interface SceneLayer {
  id: string
  /** @deprecated 无类型载荷,改用语义层的 `SceneComponent`(geometry)。 */
  geometries: unknown[]
  /** @deprecated 无类型载荷,改用语义层的 `SceneComponent`(material)。 */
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
  /**
   * Appearance overrides (line color / width / blend). Unset fields keep the
   * preset's own look.
   */
  appearance?: AppearanceConfig
  /** Seed for deterministic generation */
  seed?: number
  /**
   * Renderer preference: `'auto' | 'canvas2d' | 'webgl' | 'webgpu'`
   *
   * @remarks
   * M3 起该字段经 `renderer/registry` + `renderer/selection` **生效**（GAP-005 消除
   * 运行时硬编码）。但本切片仅 Canvas2D 具备运行/一致性证据,`'auto'` 与尚未接线、
   * 未验证的 `'webgl'`/`'webgpu'` 均解析为 Canvas2D（`'preferred'` 策略如实降级;
   * 全量后端接线留 M3-03/04）。默认输出仍与 M1 逐字节一致。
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
   * Update semantic and/or appearance configuration at runtime.
   *
   * @remarks
   * For pipeline-backed presets (currently `flow`), a change to any semantic
   * field triggers a transactional scene rebuild — semantic parameters now
   * affect the picture (GAP-001). Non-whitelisted presets keep the legacy path.
   * The commit is atomic (frozen snapshot) and no-op when nothing changed.
   *
   * `appearance` follows the same commit rule: any change rebuilds, and the
   * fields are merged field-by-field against what is already committed (an
   * omitted field keeps its previous override — pass `undefined`-free objects and
   * use {@link GenerativeArt.resetAppearance} to go back to the preset's look).
   */
  update(config: Partial<SemanticArtConfig> & { appearance?: AppearanceConfig }): void
  /**
   * Drop every appearance override and rebuild with the preset's own appearance.
   *
   * Separate from `update()` because `update()` merges — an omitted field cannot
   * mean "unset" there.
   */
  resetAppearance(): void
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
