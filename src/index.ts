// ─── Core ────────────────────────────────────────────────────────────────────
export { createGenerativeArt } from './core/runtime'
export { LifecycleState, createLifecycleStateMachine } from './core/lifecycle'
export type { LifecycleStateMachine } from './core/lifecycle'
export { createSeed } from './core/seed'
export type { Seed } from './core/seed'
export { normalizeConfig, normalizeSemanticConfig, DEFAULT_SEMANTIC } from './core/config'
export { createScheduler } from './core/scheduler'
export type { Scheduler, SchedulerCallback } from './core/scheduler'
export {
  vecAdd,
  vecSub,
  vecScale,
  vecLength,
  vecNormalize,
  vecDot,
  vecPerp,
  pointDistance,
  lerp,
  clamp,
  clamp01,
  smoothstep,
  pointToVec,
  vecToPoint,
} from './core/math'

export type {
  GenerativeArt,
  GenerativeArtConfig,
  SemanticArtConfig,
  AppearanceConfig,
  Viewport,
  Scene,
  SceneLayer,
} from './core/types'

// ─── Geometry ────────────────────────────────────────────────────────────────
export type {
  Point,
  Vector,
  Bounds,
  Curve,
  Geometry,
  GeometryConfig,
  GeometryGenerator,
  TransformMatrix,
} from './geometry/types'
export {
  CurveGeometry,
  transformPoint,
  identityMatrix,
  translateMatrix,
  rotateMatrix,
  scaleMatrix,
  composeMatrix,
  buildArcLengthTable,
  tAtArcLength,
  sampleUniform,
} from './geometry'
export type { ArcLengthEntry } from './geometry'
export { Polyline } from './geometry/polyline'
export { QuadraticBezier, CubicBezier } from './geometry/bezier'
export { Spline } from './geometry/spline'
export { Circle } from './geometry/circle'
export { Wave } from './geometry/wave'
export type { WaveConfig } from './geometry/wave'
export { Ribbon } from './geometry/ribbon'
export type { RibbonConfig } from './geometry/ribbon'
export { DefaultGeometryGenerator } from './geometry/generator'

// ─── Field ───────────────────────────────────────────────────────────────────
export type {
  Field,
  FieldContext,
  ScalarField,
  VectorField,
  NoiseFieldConfig,
  ForceFieldConfig,
  NoiseSource,
  FieldMask,
  DomainWarpConfig,
} from './field/types'
export { createSimplexNoise } from './field/noise'
export { createFractalNoise } from './field/fractal'
export type { FractalNoiseConfig } from './field/fractal'
export {
  ScalarNoiseField,
  VectorNoiseField,
  CurlField,
  CompositeField,
  TransformField,
  createForceField,
  applyFalloff,
} from './field/fields'
export type { FalloffType } from './field/fields'
// Field operations
export {
  SubtractField,
  MultiplyField,
  ScaleField,
  NormalizeField,
  ClampField,
  RotateField,
  InvertField,
  BlendField,
  ScalarAddField,
  ScalarMultiplyField,
  ScalarScaleField,
  ScalarClampField,
  ScalarInvertField,
} from './field/operations'
// Advanced fields
export {
  FlowField,
  MagneticField,
  MaskedField,
  RadialMask,
  RectMask,
  DomainWarpField,
} from './field/advanced'

// ─── Composition ─────────────────────────────────────────────────────────────
export type {
  Composition,
  CompositionConfig,
  CompositionContext,
  CompositionLayer,
  DistributionConfig,
  FocusConfig,
  DepthConfig,
  RhythmConfig,
} from './composition/types'
export {
  UniformDistribution,
  RandomDistribution,
  RadialDistribution,
  FlowDistribution,
  createDistribution,
} from './composition/distribution'
export type { Distribution, DistributionContext } from './composition/distribution'
export { DefaultComposition, DEFAULT_COMPOSITION } from './composition/composition'
// Additional distributions
export {
  PoissonDistribution,
  SpiralDistribution,
  ClusterDistribution,
  EdgeDistribution,
  CenterDistribution,
  GoldenDistribution,
  OrganicDistribution,
  GridDistribution,
} from './composition/distributions'
// Advanced composition
export {
  applyNegativeSpace,
  applySymmetry,
  assignHierarchy,
  assignDepth,
  applyRhythm,
  DEFAULT_HIERARCHY,
  DEFAULT_DEPTH,
  DEFAULT_RHYTHM,
} from './composition/advanced'
export type {
  ProtectedRegion,
  SymmetryMode,
  SymmetryConfig,
  HierarchyLevel,
  HierarchyConfig,
  HierarchyAssignment,
  DepthAssignment,
} from './composition/advanced'

// ─── Motion ──────────────────────────────────────────────────────────────────
export type {
  Motion,
  MotionState,
  MotionContext,
  MotionConfig,
  MotionChannel,
} from './motion/types'
export {
  FlowMotion,
  DriftMotion,
  WaveMotion,
  BreathingMotion,
  createMotion,
} from './motion/motions'
// Additional motions
export {
  OrbitMotion,
  PulseMotion,
  RotationMotion,
  ParallaxMotion,
  MorphMotion,
  MotionComposer,
  ReducedMotion,
  prefersReducedMotion,
} from './motion/additional'
export type { MotionLayer } from './motion/additional'

// ─── Material ────────────────────────────────────────────────────────────────
export type {
  Material,
  MaterialConfig,
  MaterialContext,
  ResolvedMaterial,
  ColorConfig,
  GradientConfig,
  GradientStop,
  GlowConfig,
  BlendMode,
} from './material/types'
export {
  parseHexColor,
  parseCSSColor,
  isParseableCSSColor,
  rgbToOKLab,
  okLabToRGB,
  okLabToCSS,
  interpolateOKLab,
} from './material/color'
export type { OKLabColor, RGBColor } from './material/color'
export {
  resolveMaterial,
  blendModeToCompositeOperation,
  semanticToMaterialOverrides,
  DEFAULT_MATERIAL,
} from './material/resolver'
// Material effects
export {
  createGlow,
  createBlur,
  createGrain,
  createNoiseTexture,
  createShadow,
  glowToShadow,
  sampleGrain,
} from './material/effects'
export type {
  GlowEffect,
  BlurEffect,
  GrainEffect,
  NoiseTextureEffect,
  ShadowEffect,
  MaterialEffect,
} from './material/effects'
// Material stack
export { MaterialStack, createMaterialStack } from './material/stack'
export type { MaterialLayer } from './material/stack'
// Blend modes
export { blendModeToCompositeOp, isBlendModeSupported, ALL_BLEND_MODES } from './material/blend'
export type { ExtendedBlendMode } from './material/blend'

// ─── Renderer ────────────────────────────────────────────────────────────────
export type {
  Renderer,
  RendererCapabilities,
  RenderContext,
  RenderFrameContext,
  RenderScene,
  RenderLayer,
  DrawCommand,
  RenderQuality,
} from './renderer/types'
export { Canvas2DRenderer, createCanvas2DRenderer } from './renderer/canvas2d'
export { WebGLRenderer, createWebGLRenderer } from './renderer/webgl'
export { WebGPURenderer, createWebGPURenderer } from './renderer/webgpu'
export { negotiateCapabilities, detectBestRenderer } from './renderer/capabilities'
export type { PresetRendererRequirements, CapabilityResult } from './renderer/capabilities'
export { selectRenderer, selectRendererAsync, createRenderer } from './renderer/selector'
export type { RendererSelectionResult } from './renderer/selector'
// WebGPU utilities
export { isWebGPUAvailable, requestWebGPUDevice } from './renderer/webgpu/pipeline'
export { blendModeToWebGPU } from './renderer/webgpu/material'
export type { WebGPUBlendParams } from './renderer/webgpu/material'

// ─── Preset ──────────────────────────────────────────────────────────────────
export type { PresetSchema, PresetRegistry } from './preset/types'
export type { PresetConfig as PresetReference } from './preset/types'
export { presetRegistry, registerPreset, getPreset, listPresets } from './preset/registry'
export {
  FLOW_PRESET,
  AURORA_PRESET,
  WAVE_PRESET,
  RIBBON_PRESET,
  ORGANIC_PRESET,
  ORBITAL_PRESET,
  MESH_PRESET,
  ATMOSPHERE_PRESET,
  BUILT_IN_PRESETS,
} from './preset/built-in'
export {
  parseVersion,
  compareVersions,
  satisfiesVersion,
  formatVersion,
  bumpVersion,
} from './preset/version'
export type { ParsedVersion } from './preset/version'
export { validatePreset, validatePresetConstraints } from './preset/validation'
export type { ValidationError, ValidationResult } from './preset/validation'
export {
  getPerformanceConstraints,
  inferPerformanceProfile,
  isPresetCompatible,
  scalePresetForProfile,
} from './preset/performance'
export type { PerformanceProfile, PerformanceConstraints } from './preset/performance'
export { negotiatePreset } from './preset/negotiation'
export type { NegotiationResult } from './preset/negotiation'
// M6-02 — preset grading by stability (ADR-IMP-015 mechanism only: `PresetSchema` gains no field and
// `built-in.ts` is untouched, so GAP-007 stays open) plus the version-migration chain.
export {
  VERIFIED_PRESET_IDS,
  BUILT_IN_PRESET_IDS,
  EXPERIMENTAL_PRESET_IDS,
  PRESET_STABILITY_SUMMARY,
  classifyPresetStability,
  isVerifiedPreset,
  listPresetsByStability,
  listPresetSchemasByStability,
  presetStabilityTable,
  isGradedPreset,
} from './preset/stability'
export {
  PresetMigrationError,
  presetMigrationErrorCode,
  EMPTY_PRESET_MIGRATIONS,
  createPresetMigrationCatalog,
  clonePresetData,
  planPresetMigrations,
  canMigratePreset,
  migratePreset,
} from './preset/migration'

// ─── CSS ─────────────────────────────────────────────────────────────────────
// `APPEARANCE_VARIABLES` is split out of `CSS_VARIABLES` because the two groups parse differently:
// a host writing a control panel must not clamp `--ga-color` / `--ga-line-width` to [0, 1].
export {
  parseCSSVariables,
  createCSSObserver,
  semanticToCSSVariables,
  CSS_VARIABLES,
  APPEARANCE_VARIABLES,
} from './css/parser'
export {
  createResponsiveManager,
  mergeResponsiveConfig,
  DEFAULT_BREAKPOINTS,
} from './css/responsive'
export type { ResponsiveBreakpoint, ResponsiveConfig } from './css/responsive'

// ─── Plugin ──────────────────────────────────────────────────────────────────
export type { Plugin, PluginMeta, PluginContext, PluginEntry, PluginState } from './plugin/types'
export type { FieldFactory, MotionFactory, MaterialFactory } from './plugin/types'
export {
  pluginRegistry,
  createPluginRegistry,
  installPlugin,
  uninstallPlugin,
  listPlugins,
} from './plugin/registry'
export { registerCustomPreset } from './plugin/register'
// M6-03 / M6-04 — manifest contract, error model and the rollback-capable lifecycle kernel.
export {
  DEFAULT_ENTRY_LIMIT,
  MAX_ENTRY_LIMIT,
  manifestFromPlugin,
  assertPluginManifest,
  entryLimitOf,
  declaresPermission,
  isEngineCompatible,
  assertEngineCompatible,
} from './plugin/manifest'
export {
  PluginError,
  PluginInstallError,
  PluginPermissionError,
  PluginDependencyError,
  pluginErrorCode,
} from './plugin/errors'
export {
  PLUGIN_LIFECYCLE_STATES,
  PLUGIN_LIFECYCLE_TRANSITIONS,
  canTransitionPlugin,
  assertPluginTransition,
  createResourceLedger,
  createPluginLifecycleManager,
} from './plugin/lifecycle'
export type { PluginManifest } from './plugin/manifest'

// ─── Extension (M6-01 / M6-05 / M6-06) ───────────────────────────────────────
// Curated public surface for the extension system, following the M1/M2 precedent
// above: the contract types, the state machine, the registry/graph/semver kernels,
// the permission guard and the diagnostic report are exported; per-index internals
// (`RangeClause`, `DependencyNodeInput`, `LedgerEntry`, `GuardEvaluation`, …) and the
// report-shape helpers that only exist to build `gaq.ext-metrics/1`
// (`extensionEventMetrics`, `eventCountsByKind`) stay in the module barrels.
// Deliberately type-only here: `Extension`, `ExtensionContext`, `ExtensionManifest`.
export {
  EXTENSION_KINDS,
  STABILITIES,
  EXTENSION_STATES,
  SEMVER_EXACT,
  isExtensionKind,
  isStability,
  isExtensionState,
  isVersionRange,
  assertManifest,
  assertDescriptor,
  descriptorToManifest,
  copyManifest,
  freezeManifest,
  isManifestLike,
} from './extension/types'
export {
  EXTENSION_TRANSITIONS,
  ALL_EXTENSION_STATES,
  INITIAL_EXTENSION_STATE,
  TERMINAL_EXTENSION_STATES,
  allowedTransitions,
  canTransitionExtension,
  isTerminalExtensionState,
  extensionStateRank,
  assertExtensionTransition,
  createExtensionStateTracker,
} from './extension/states'
export { ExtensionError, isExtensionError, extensionErrorReason } from './extension/errors'
export { createExtensionRegistry, assertRegistryResolvable } from './extension/registry'
export {
  createDependencyGraph,
  edgesFromNodes,
  topoSort,
  detectCycles,
  dependencyChainTo,
  hasRequiredCycle,
  isCyclicNode,
} from './extension/graph'
export {
  parseSemver,
  formatSemver,
  compareSemver,
  assertSemver,
  compileRange,
  satisfiesRange,
  createRangeMatcher,
} from './extension/semver'
export {
  FORBIDDEN_IMPLICIT_PERMISSIONS,
  FORBIDDEN_IMPLICIT_DESCRIPTIONS,
  isForbiddenImplicitPermission,
  assertGrantable,
  CONTEXT_PERMISSIONS,
  GUARDED_MEMBERS,
  normalizeGrants,
  evaluatePermission,
  createPermissionGate,
  createGuardedContext,
} from './extension/permissions'
export {
  EXTENSION_DIAGNOSTIC_CAPACITY,
  EXTENSION_HONESTY_STATEMENT,
  createExtensionDiagnosticSink,
  buildExtensionDiagnosticReport,
  extensionMetricViolations,
} from './extension/diagnostics'
export type { Extension, ExtensionContext, ExtensionManifest } from './extension/types'

// ─── Adapter ────────────────────────────────────────────────────────────────
export {
  createCanvasAdapter,
  updateCanvasAdapter,
  resizeCanvasAdapter,
  destroyCanvasAdapter,
} from './adapter/react'
export type { GenerativeArtCanvasProps } from './adapter/react'
export { createVueAdapter, updateVueAdapter, destroyVueAdapter } from './adapter/vue'
export type { GenerativeArtVueProps } from './adapter/vue'
export { autoInit } from './adapter/auto'
export type { AutoInitResult } from './adapter/auto'
export type { GenerativeArtElement } from './adapter/web-component'
export {
  registerWebComponent,
  isWebComponentRegistered,
  WEB_COMPONENT_TAG,
} from './adapter/web-component'
// M6-10 — the upgrade path for custom tags: the lazy class factory and the idempotent define step.
export {
  OBSERVED_ATTRS,
  createWebComponentElement,
  defineWebComponent,
} from './adapter/web-component'
// M6-11 — the shared adapter kernel: 11-state controller, ownership, error contract (§15 verbatim).
export {
  ADAPTER_ERROR_CATEGORIES,
  ADAPTER_ERROR_CODES,
  AdapterError,
  adapterErrorCode,
} from './adapter/contract'
export {
  ADAPTER_LIFECYCLE_STATES,
  ADAPTER_TRANSITIONS,
  allowedAdapterTransitions,
  canTransitionAdapter,
  isTerminalAdapterState,
  assertAdapterTransition,
  createAdapterLifecycleController,
} from './adapter/controller'
export {
  ENGINE_OWNERSHIPS,
  SUPPORTED_ENGINE_OWNERSHIPS,
  OWNERSHIP_RIGHTS,
  canDisposeEngine,
  assertSupportedOwnership,
  CLEANUP_PHASES,
  createCleanupLedger,
  summarizeCleanup,
} from './adapter/ownership'
// M6-12 / M6-14 / M6-15 — size & DPR, the event model, the state bridge and the update scheduler.
export {
  validateSize,
  toPhysicalSize,
  toLogicalSize,
  buildViewport,
  DEFAULT_MAX_DPR,
  readDpr,
  resolvePixelRatio,
  createDprProvider,
  createSizeObserver,
  withDpr,
} from './adapter/size-observer'
export {
  EVENT_SCHEMA_VERSION,
  ENGINE_EVENT_DOMAINS,
  severityOf,
  domainOf,
  createEngineEventDispatcher,
} from './adapter/events'
export { createStateBridge } from './adapter/bridge'
export {
  NON_DISCARDABLE,
  MERGEABLE,
  SAMPLEABLE,
  classOf,
  NON_MERGEABLE_RESIZE_REASONS,
  mergeSizeObservation,
  createUpdateScheduler,
} from './adapter/scheduling'
export {
  REBUILD_FIELDS,
  LIFECYCLE_FIELDS,
  semanticSignature,
  configSignature,
  mergeSemantic,
  presetIdOf,
  diffConfiguration,
} from './adapter/config-diff'
// M6-08 / M6-09 — injection-based host bindings. They take the host's own hook objects, so this
// package still imports neither `react` nor `vue` (and never will via the public entry).
export { createReactBinding, createRuntimeEngine } from './adapter/react/hooks'
export { createVueBinding } from './adapter/vue/composables'
// M6-13 — SSR / hydration minimum surface. `contract.ts`'s fifteen §15.2 codes are unchanged; the
// SSR-specific failure lives in `AdapterSsrError`.
export {
  detectEnvironment,
  isBrowserEnvironment,
  isServerEnvironment,
  assertImportSafe,
  importLedger,
  AdapterSsrError,
  createDeferredSurface,
  HYDRATION_SCHEMA_VERSION,
  ADAPTER_STATE_VERSION,
  ALLOWED_ENVIRONMENT_FIELDS,
  serializeAdapterState,
  encodeHydrationPayload,
  decodeHydrationPayload,
  hydrateFromSerialized,
} from './adapter/ssr'
// Type-only additions stop here: three for the adapter kernel is the whole budget a host binding
// needs (`AdapterEngineConfig`, `HostHooks`, `HostRef`), plus `PluginManifest`, `PresetRepository`
// and the three Extension contract types below. `EngineHydrationPayload`, `AdapterHost`,
// `EnvironmentDescriptor` and every handle a factory returns stay inferable —
// `ReturnType<typeof serializeAdapterState>`, `Parameters<typeof createAdapterLifecycleController>[0]`
// — so the type-only gap does not grow beyond those eight.
export type { AdapterEngineConfig, HostHooks, HostRef } from './adapter/contract'

// ─── Performance ────────────────────────────────────────────────────────────
export type { PerformanceTier, TierConfig } from './performance/tier'
export { getTierConfig, clampTier, TIER_LABELS } from './performance/tier'
export type { DeviceInfo } from './performance/detect'
export { detectDevice, detectInitialTier } from './performance/detect'
export { FPSMonitor, createFPSMonitor } from './performance/monitor'
export type { FPSMonitorState } from './performance/monitor'
export {
  AdaptivePerformance,
  createAdaptivePerformance,
  DEFAULT_ADAPTIVE_CONFIG,
} from './performance/adaptive'
export type { AdaptiveConfig } from './performance/adaptive'
export { getRenderQuality, scaleRenderQuality } from './performance/quality'
export type { RenderQualitySettings } from './performance/quality'

// ─── Worker ─────────────────────────────────────────────────────────────────
export { createWorkerManager, WorkerManager, DEFAULT_WORKER_CONFIG } from './worker/manager'
export type { WorkerManagerConfig, WorkerState } from './worker/manager'
export { createWorkerRequest, createWorkerResponse, getTransferables } from './worker/protocol'
export type {
  WorkerRequest,
  WorkerResponse,
  WorkerRequestType,
  WorkerResponseType,
  WorkerMessage,
  WorkerInitPayload,
  WorkerFieldPayload,
  WorkerFieldResult,
  WorkerMotionPayload,
  WorkerMotionResult,
} from './worker/protocol'
export { createFieldWorker, computeFieldInWorker } from './worker/field'
export { createMotionWorker, computeMotionInWorker } from './worker/motion'

// ─── Offscreen ──────────────────────────────────────────────────────────────
export {
  OffscreenRenderer,
  createOffscreenRenderer,
  isOffscreenCanvasAvailable,
} from './renderer/offscreen'

// ─── Compositing & Post-processing ───────────────────────────────────────────
export {
  createDefaultCompositePipeline,
  applyCompositePipeline,
  compositeOpToCanvas2D,
} from './renderer/compositing'
export type { CompositeOperation, CompositeLayer, CompositePipeline } from './renderer/compositing'
export {
  createDefaultPostProcessPipeline,
  createBloomEffect,
  createDOFEffect,
  createVignetteEffect,
  createFilmGrainEffect,
  createChromaticAberrationEffect,
  postProcessToCSSFilter,
} from './renderer/postprocess'
export type {
  PostProcessEffectType,
  PostProcessEffect,
  PostProcessPipeline,
  BloomConfig,
  DOFConfig,
  VignetteConfig,
} from './renderer/postprocess'

// ─── Tools ──────────────────────────────────────────────────────────────────
export { PerfPanel, createPerfPanel, DEFAULT_PERF_PANEL_CONFIG } from './tools/perf-panel'
export type { PerfPanelConfig, PerfStats } from './tools/perf-panel'
export {
  validatePresetJSON,
  validatePresetObject,
  formatValidationResult,
} from './tools/preset-validator'
export type { PresetFileResult } from './tools/preset-validator'

// ─── Marketplace ─────────────────────────────────────────────────────────────
export { PresetLoader, createPresetLoader, createMockMarketplaceAPI } from './marketplace'
export type {
  MarketplacePresetMeta,
  MarketplaceSearchQuery,
  MarketplaceSearchResult,
  PresetCacheEntry,
  MarketplaceAPI,
} from './marketplace'
// M6-07 — repository abstraction plus the package codec. Importing either never writes the global
// `presetRegistry`: adoption is only through the caller-triggered `adoptRecord` / `adoptInto`.
// `PresetLoader` keeps its name, signature and TTL semantics; its cache is now bounded (§ D5).
export {
  PresetRepositoryError,
  presetRepositoryErrorCode,
  presetContentHash,
  createInMemoryPresetRepository,
  createRemotePresetRepository,
  adoptRecord,
} from './marketplace/repository'
export {
  PACKAGE_FORMAT_VERSION,
  PACKAGE_LAYERS,
  PresetPackageError,
  presetPackageErrorCode,
  DEFAULT_PACKAGE_LIMITS,
  layerOfPath,
  assertPackagePath,
  packageChecksum,
  encodePresetPackage,
  decodePresetPackage,
} from './marketplace/package'
export type { PresetRepository } from './marketplace/repository'

// ─── Semantic Pipeline (M1 core runtime / DAG) ───────────────────────────────
// Minimal curated public surface for the Semantic Pipeline. Per-layer
// `create*Stage` factories and `*StageInput` stay in their directory barrels
// (internal wiring), deliberately not re-exported here.
// `normalizeAppearance` / `DEFAULT_APPEARANCE` sit next to `normalizeSemantic`
// because they are the two halves of one idea: the eight intent knobs, and the
// appearance knobs (color / line width / blend) those knobs cannot express.
export {
  normalizeSemantic,
  normalizeAppearance,
  DEFAULT_APPEARANCE,
  deriveStageSeed,
  PipelineError,
} from './domain'
export { createSemanticPipeline } from './pipeline'
export type {
  SemanticParameters,
  AppearanceParameters,
  SemanticLayerId,
  StageContext,
  StageResult,
  SemanticStage,
  GeometryStageOutput,
  PatternStageOutput,
  LayoutStageOutput,
  MotionStageOutput,
  ColorStageOutput,
  MaterialStageOutput,
} from './domain'
export type { PipelineMode } from './pipeline'

// ─── Scene Model & Render Graph (M2 typed vertical slice) ────────────────────
// Minimal type-only public surface introduced by M2 (GAP-003/004/031): the
// command-free typed Scene Model + Snapshot / Transaction / ChangeSet, and the
// backend-agnostic Render Graph domain / Execution Plan / Renderer contract.
// Value factories (createSceneGraph / compileRenderGraph / buildExecutionPlan …)
// stay internal; wiring Canvas2D to consume the Execution Plan is deferred to M3-02.
export type { SceneModel, SceneNode, SceneComponent } from './scene/scene-model'
export type { SceneSnapshot } from './scene/scene-snapshot'
export type { SceneTransaction } from './scene/scene-transaction'
export type { SceneChangeSet } from './scene/scene-changeset'
export type { RenderGraph, RenderPass, RenderResource } from './render-graph/types'
export type { RenderExecutionPlan } from './render-graph/execution-plan'
export type { RendererAdapter } from './render-graph/adapter'
