/**
 * M1-01 — Domain barrel.
 *
 * Everything here is a zero-dependency leaf contract consumed by `src/pipeline/`,
 * the per-layer `stage.ts` adapters and `src/scene/semantic-scene.ts`. Public
 * export curation is deferred to Step 7 (`src/index.ts`) so the API snapshot stays
 * untouched through the early steps.
 */

export type { SemanticParameters } from './semantic'
export { DEFAULT_SEMANTIC_PARAMETERS, normalizeSemantic } from './semantic'

export type { AppearanceParameters } from './appearance'
export { DEFAULT_APPEARANCE, normalizeAppearance, sameAppearance } from './appearance'

export type { SemanticLayerId } from './seed'
export { SEMANTIC_LAYER_IDS, deriveStageSeed } from './seed'

export type {
  StageDeterminism,
  StageDependency,
  StageViewport,
  StageContext,
  StageResultMetadata,
  StageResult,
  StageKind,
  SemanticStage,
} from './stage'

export type {
  SemanticPoint,
  GeometryCurveData,
  GeometryStageOutput,
  PatternStageOutput,
  LayoutStageOutput,
  MotionStageOutput,
  ColorStageOutput,
  ResolvedMaterialData,
  MaterialStageOutput,
} from './outputs'

export type { PipelineErrorReason } from './errors'
export { PipelineError, createPipelineError } from './errors'
