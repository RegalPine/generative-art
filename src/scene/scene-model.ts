/**
 * M2-01 — Typed Scene Model (GAP-003 remediation, Option B foundation).
 *
 * A command-free, pure-data structural model of a scene: `SceneModel` owns an
 * ordered set of `SceneNode`s, and each node carries semantic `SceneComponent`s
 * that REFERENCE the six-layer results by id + plain parameters (never closures,
 * never GPU/Canvas handles, never `drawCommands`). This is the typed replacement
 * for the ad-hoc `Scene`/`SceneLayer` payload that leaked render concepts into
 * the semantic layer (`src/core/types.ts`, GAP-003 / GAP-031).
 *
 * Contract source: `docs/writing-block (14).md` §5 (SceneNode) / §7 (SceneComponent)
 * / §16 (TS contract). Deviations, deliberate and recorded:
 * - The public structural container is named `SceneModel` (not `Scene`) so it never
 *   collides with the `@experimental` core `Scene` that is still consumed during the
 *   M2 transition (ADR-IMP-016 Option B → A).
 * - `nodes` is a deterministic ordered array rather than the spec's `ReadonlyMap`,
 *   because `hashOf`/`stableStringify` canonicalise plain data (a `Map` stringifies
 *   to `{}`) and Step 3 computes `contentHash = hashOf(nodes)`.
 *
 * Hard constraints (GAQ-00-01 §4.5 / §5.2, check-forbidden):
 * - No import of `renderer/**`, Canvas/WebGL/GPUDevice or any browser API.
 * - No `Math.random()` — identity/version seeds come from `src/core/seed.ts` upstream.
 * - No closures in the model: geometry stores `controlPoints`, the smooth curve is
 *   rebuilt only at the render bridge (Step 8), keeping the model hashable/serializable.
 */

import type { StageResultSet } from '../pipeline'
import type {
  ColorStageOutput,
  GeometryStageOutput,
  LayoutStageOutput,
  MaterialStageOutput,
  PatternStageOutput,
} from '../domain/outputs'
import type { Bounds, Point } from '../geometry/types'

/** Schema version stamped onto every component so future migrations can diff. */
export const SCENE_MODEL_VERSION = 'm2-01'

// ─── Node model ──────────────────────────────────────────────────────────────

export type SceneNodeType = 'root' | 'group' | 'geometry' | 'instance' | 'reference' | 'effect'

/** Local 2D transform (plain tuples — hashable). World matrix is derived in Step 4. */
export interface SceneTransform {
  readonly position: readonly [number, number]
  readonly rotation: number
  readonly scale: readonly [number, number]
  readonly pivot: readonly [number, number]
}

export function identityTransform(): SceneTransform {
  return { position: [0, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] }
}

// ─── Component model (discriminated union, id + pure params) ──────────────────

export type SceneComponentKind = 'geometry' | 'pattern' | 'layout' | 'color' | 'material'

export interface GeometryComponentData {
  readonly geometryType: string
  readonly controlPoints: readonly Point[]
  readonly localBounds?: Bounds
}

export interface PatternComponentData {
  readonly influence: number
}

export interface LayoutComponentData {
  readonly zIndex: number
  readonly spacing: number
  readonly weight: number
}

export interface ColorComponentData {
  readonly color: string
  readonly luminance?: number
}

export interface MaterialComponentData {
  readonly color: string
  readonly opacity: number
  readonly blendMode: string
  readonly lineWidth: number
  readonly blur: number
}

export type SceneComponent =
  | {
      readonly id: string
      readonly kind: 'geometry'
      readonly version: string
      readonly data: GeometryComponentData
    }
  | {
      readonly id: string
      readonly kind: 'pattern'
      readonly version: string
      readonly data: PatternComponentData
    }
  | {
      readonly id: string
      readonly kind: 'layout'
      readonly version: string
      readonly data: LayoutComponentData
    }
  | {
      readonly id: string
      readonly kind: 'color'
      readonly version: string
      readonly data: ColorComponentData
    }
  | {
      readonly id: string
      readonly kind: 'material'
      readonly version: string
      readonly data: MaterialComponentData
    }

/** A structural unit of the scene graph. Pure data, stable id, command-free. */
export interface SceneNode {
  readonly id: string
  readonly type: SceneNodeType
  readonly parentId: string | null
  readonly childIds: readonly string[]
  readonly transform: SceneTransform
  readonly components: readonly SceneComponent[]
  readonly visible: boolean
  readonly opacity: number
  readonly renderOrder: number
}

// ─── Scene container ─────────────────────────────────────────────────────────

export interface SceneSettings {
  readonly width: number
  readonly height: number
  readonly background?: string
}

export interface SceneModel {
  readonly id: string
  readonly name: string
  readonly version: number
  readonly rootNodeId: string
  /** Deterministic ordered node list (parent-before-child); hashable. */
  readonly nodes: readonly SceneNode[]
  readonly settings: SceneSettings
}

/** Look up a component of a given kind on a node (typed narrowing). */
export function findComponent<K extends SceneComponentKind>(
  node: SceneNode,
  kind: K,
): Extract<SceneComponent, { kind: K }> | undefined {
  for (const c of node.components) {
    if (c.kind === kind) return c as Extract<SceneComponent, { kind: K }>
  }
  return undefined
}

// ─── Semantic → SceneModel ───────────────────────────────────────────────────

const ROOT_NODE_ID = 'scene:root'

/**
 * Build a typed {@link SceneModel} from committed Stage outputs — the pure-data
 * sibling of the legacy `buildSceneFromSemantic` (which still emits a command-bearing
 * `Scene`). Geometry `controlPoints` are copied verbatim (no curve object is built),
 * so the result is fully hashable and holds no `drawCommands` (GAP-003).
 *
 * Coexists with the legacy path unchanged; wired into `runtime.ts` only in Step 8.
 */
export function buildSceneModelFromSemantic(
  results: StageResultSet,
  viewport: { width: number; height: number },
  opts: { readonly id?: string; readonly name?: string; readonly version?: number } = {},
): SceneModel {
  const geometry = results.geometry?.value as GeometryStageOutput | undefined
  const color = results.color?.value as ColorStageOutput | undefined
  const layout = results.layout?.value as LayoutStageOutput | undefined
  const material = results.material?.value as MaterialStageOutput | undefined
  const pattern = results.pattern?.value as PatternStageOutput | undefined

  const count = geometry?.count ?? 0
  const childIds: string[] = []
  const curveNodes: SceneNode[] = []

  for (let i = 0; i < count; i++) {
    const curveData = geometry?.curves[i]
    if (!curveData) continue
    const nodeChildId = `node:${curveData.id}`
    childIds.push(nodeChildId)

    const components: SceneComponent[] = []
    // Geometry: control points as plain data (curve is rebuilt only at the bridge).
    const controlPoints: Point[] = curveData.controlPoints.map((p) => ({ x: p.x, y: p.y }))
    components.push({
      id: `${nodeChildId}:geometry`,
      kind: 'geometry',
      version: SCENE_MODEL_VERSION,
      data: { geometryType: 'smooth-curve', controlPoints },
    })
    // Pattern influence (optional, index-aligned).
    const influence = pattern?.influences[i]
    if (influence !== undefined) {
      components.push({
        id: `${nodeChildId}:pattern`,
        kind: 'pattern',
        version: SCENE_MODEL_VERSION,
        data: { influence },
      })
    }
    // Layout: paint order + rhythm spacing + center-out weight (index-aligned).
    const zIndex = layout?.zIndex[i] ?? i
    components.push({
      id: `${nodeChildId}:layout`,
      kind: 'layout',
      version: SCENE_MODEL_VERSION,
      data: {
        zIndex,
        spacing: layout?.spacing[i] ?? 0,
        weight: layout?.weights[i] ?? color?.weights[i] ?? 0,
      },
    })
    // Color: resolved CSS color (index-aligned), material color wins if present.
    const m = material?.materials[i]
    const cssColor = m?.color ?? color?.colors[i] ?? '#888888'
    components.push({
      id: `${nodeChildId}:color`,
      kind: 'color',
      version: SCENE_MODEL_VERSION,
      data: { color: cssColor, luminance: color?.luminance[i] },
    })
    // Material: resolved render material (index-aligned; defaults mirror legacy builder).
    components.push({
      id: `${nodeChildId}:material`,
      kind: 'material',
      version: SCENE_MODEL_VERSION,
      data: {
        color: cssColor,
        opacity: m?.opacity ?? 0.6,
        blendMode: m?.blendMode ?? 'screen',
        lineWidth: m?.lineWidth ?? 1.2,
        blur: m?.blur ?? 0,
      },
    })

    curveNodes.push({
      id: nodeChildId,
      type: 'geometry',
      parentId: ROOT_NODE_ID,
      childIds: [],
      transform: identityTransform(),
      components,
      visible: true,
      opacity: m?.opacity ?? 0.6,
      renderOrder: zIndex,
    })
  }

  const rootNode: SceneNode = {
    id: ROOT_NODE_ID,
    type: 'root',
    parentId: null,
    childIds,
    transform: identityTransform(),
    components: [],
    visible: true,
    opacity: 1,
    renderOrder: 0,
  }

  return {
    id: opts.id ?? 'scene:semantic',
    name: opts.name ?? 'semantic',
    version: opts.version ?? 1,
    rootNodeId: ROOT_NODE_ID,
    // Root first so a graph walk sees parents before children.
    nodes: [rootNode, ...curveNodes],
    settings: { width: viewport.width, height: viewport.height },
  }
}
