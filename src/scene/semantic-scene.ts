/**
 * M1-11/14 — Semantic scene adapter (GAP-001: semantic parameters now drive the Scene).
 *
 * Legacy transition builder: it turns Pipeline Stage outputs into a renderer-ready
 * {@link RenderScene}. After the M2 GAP-003 cutover the command authority lives in
 * `renderer/types` (RenderScene/RenderLayer/DrawCommand), so this builder emits that
 * renderer shape directly rather than a command-bearing core `Scene`. It mirrors the
 * legacy `runtime.ts` `makeCurveLayer` style exactly, so a default-semantic run of
 * `flow` stays structurally equivalent to the legacy builder (visual-regression guard).
 *
 * // GAP-003: `drawCommands` no longer rides on the core `Scene`; it is owned by the
 * // renderer's RenderScene. The typed, command-free structural path is
 * // `buildSceneModelFromSemantic` → Snapshot → Render Graph (see `runtime.ts`).
 */

import type { RenderScene, RenderLayer } from '../renderer/types'
import type { Point } from '../geometry/types'
import { createSmoothCurve } from '../geometry/math-curves'
import { createSemanticPipeline, type StageResultSet } from '../pipeline'
import type { SemanticParameters } from '../domain/semantic'
import type { AppearanceParameters } from '../domain/appearance'
import type {
  ColorStageOutput,
  GeometryStageOutput,
  LayoutStageOutput,
  MaterialStageOutput,
} from '../domain/outputs'
import { createGeometryStage } from '../geometry/stage'
import { createPatternStage } from '../field/stage'
import { createLayoutStage } from '../composition/stage'
import { createColorStage } from '../color/stage'
import { createMotionStage } from '../motion/stage'
import { createMaterialStage } from '../material/stage'

// M2-01: the typed, command-free Scene Model coexists with the legacy
// command-bearing builder above (ADR-IMP-016 Option B → A; the legacy path is
// left byte-for-byte intact until the Step 10 cutover).
import { buildSceneModelFromSemantic, type SceneModel } from './scene-model'
export { buildSceneModelFromSemantic } from './scene-model'
export type {
  SceneModel,
  SceneNode,
  SceneComponent,
  SceneComponentKind,
  SceneNodeType,
  SceneTransform,
  SceneSettings,
} from './scene-model'

/**
 * Presets wired through the Semantic Pipeline. Only `flow` is migrated in this
 * vertical slice; the rest fall back to the legacy switch in `runtime.ts`.
 * Expand this set in M1-15 (full legacy builder migration).
 */
export const PIPELINE_PRESET_IDS: ReadonlySet<string> = new Set(['flow'])

/** Assemble the default six-layer DAG (geometry→pattern→layout→motion,
 *  color←geometry, material←{motion,color}) — a real graph, not a fixed array.
 *
 *  `appearance` is handed to the two layers that own appearance data (color,
 *  material); the structural layers never see it. Omitting it reproduces the
 *  pre-appearance graph exactly. */
export function createFlowPipeline(appearance?: AppearanceParameters) {
  return createSemanticPipeline([
    createGeometryStage(),
    createPatternStage(),
    createLayoutStage(),
    createColorStage(appearance),
    createMotionStage(),
    createMaterialStage(appearance),
  ])
}

/** Build a {@link RenderScene} from committed Stage outputs (plain data only in). */
export function buildSceneFromSemantic(
  results: StageResultSet,
  viewport: { width: number; height: number },
  time = 0,
): RenderScene {
  const geometry = results.geometry?.value as GeometryStageOutput | undefined
  const color = results.color?.value as ColorStageOutput | undefined
  const layout = results.layout?.value as LayoutStageOutput | undefined
  const material = results.material?.value as MaterialStageOutput | undefined

  const count = geometry?.count ?? 0
  const layers: RenderLayer[] = []
  for (let i = 0; i < count; i++) {
    const curveData = geometry?.curves[i]
    if (!curveData) continue
    const controlPoints: Point[] = curveData.controlPoints.map((p) => ({ x: p.x, y: p.y }))
    const curve = createSmoothCurve(controlPoints)
    const m = material?.materials[i]
    const cssColor = m?.color ?? color?.colors[i] ?? '#888888'
    const opacity = m?.opacity ?? 0.6
    const lineWidth = m?.lineWidth ?? 1.2
    const blendMode = m?.blendMode ?? 'screen'
    const zIndex = layout?.zIndex[i] ?? i
    layers.push({
      id: curveData.id,
      drawCommands: [
        {
          type: 'curve',
          path: curve,
          style: {
            color: cssColor,
            opacity,
            blendMode,
            lineWidth,
            glow: 8,
            glowColor: cssColor,
            lineCap: 'round',
            lineJoin: 'round',
          },
        },
      ],
      zIndex,
      opacity,
    })
  }
  return { layers, width: viewport.width, height: viewport.height, time }
}

/**
 * Build a Scene for a whitelisted preset through the pipeline, or return `null`
 * for any preset not yet migrated (caller then uses the legacy builder).
 */
export function buildSceneViaPipeline(
  presetId: string,
  semantic: SemanticParameters,
  viewport: { width: number; height: number },
  seed: number,
  appearance?: AppearanceParameters,
): RenderScene | null {
  if (!PIPELINE_PRESET_IDS.has(presetId)) return null
  const pipeline = createFlowPipeline(appearance)
  const { results } = pipeline.run({ semantic, seed, viewport })
  return buildSceneFromSemantic(results, viewport)
}

/**
 * M2-08 — the typed, command-free sibling of {@link buildSceneViaPipeline}: runs the same
 * pipeline but produces a {@link SceneModel} (no `drawCommands`), which `runtime.ts` then
 * snapshots → compiles → bridges. `null` for not-yet-migrated presets.
 */
export function buildSceneModelViaPipeline(
  presetId: string,
  semantic: SemanticParameters,
  viewport: { width: number; height: number },
  seed: number,
  appearance?: AppearanceParameters,
): SceneModel | null {
  if (!PIPELINE_PRESET_IDS.has(presetId)) return null
  const pipeline = createFlowPipeline(appearance)
  const { results } = pipeline.run({ semantic, seed, viewport })
  return buildSceneModelFromSemantic(results, viewport)
}
