/**
 * M2-07 — Scene Analysis (compile stage 1).
 *
 * Reads a {@link SceneSnapshot} and resolves, per visible node, everything the render
 * graph needs that is NOT backend-specific: geometry / material / color refs, the world
 * transform and bounds (Steps 4), the visibility cull (§6.4) and a deterministic paint
 * order (§7.1). It is a pure derivation of the snapshot + derived scene state, so the
 * same snapshot always yields the same resolved inputs.
 *
 * Backend-neutral by construction: it imports from `scene/**` and `geometry/types` only,
 * never from `renderer/**` (machine-gated by `.eslintrc.json`).
 */

import type { Point, Bounds, TransformMatrix } from '../geometry/types'
import { modelFromSnapshot, type SceneSnapshot } from '../scene/scene-snapshot'
import { findComponent, type SceneNode } from '../scene/scene-model'
import { createSceneGraph } from '../scene/scene-graph'
import { computeWorldTransforms } from '../scene/scene-transform'
import { computeWorldBounds } from '../scene/scene-bounds'
import type { SnapshotIdentity } from './types'

/** One resolved, drawable scene node with all render inputs flattened to plain data. */
export interface AnalyzedRenderInput {
  readonly nodeId: string
  readonly geometryType: string
  readonly controlPoints: readonly Point[]
  readonly color: string
  readonly opacity: number
  readonly blendMode: string
  readonly lineWidth: number
  readonly blur: number
  /** Explicit z-index (layout component), ties broken by tree traversal order. */
  readonly zIndex: number
  /** Deterministic pre-order index — the stable final tiebreak (§7.1/§7.2). */
  readonly sceneOrder: number
  /** Tree depth, used as the outermost ordering layer. */
  readonly layer: number
  readonly world: TransformMatrix
  readonly bounds: Bounds
}

export interface ResolvedRenderInputs {
  readonly snapshotIdentity: SnapshotIdentity
  readonly viewId: string
  readonly width: number
  readonly height: number
  /** Nodes that produce a draw command, in scene pre-order. */
  readonly visibleNodes: readonly AnalyzedRenderInput[]
  /** Nodes culled for `visible === false` (§6.4). */
  readonly hiddenNodeIds: readonly string[]
}

/** Depth of a node in the tree (root = 0), walking `parentId`. */
function depthOf(graph: ReturnType<typeof createSceneGraph>, node: SceneNode): number {
  let depth = 0
  let current = node
  while (current.parentId) {
    const parent = graph.nodeById(current.parentId)
    if (!parent) break
    depth += 1
    current = parent
  }
  return depth
}

/** A node is drawable when it carries both geometry and material components. */
function isDrawable(node: SceneNode): boolean {
  return node.visible && !!findComponent(node, 'geometry') && !!findComponent(node, 'material')
}

/**
 * Resolve a snapshot into backend-neutral render inputs. Invisible nodes are culled to
 * `hiddenNodeIds` but their ancestor bounds already folded them in Step 4, so no
 * further layout dependency is lost for the visible set.
 */
export function analyzeScene(
  snapshot: SceneSnapshot,
  opts: { readonly viewId?: string } = {},
): ResolvedRenderInputs {
  const model = modelFromSnapshot(snapshot)
  const graph = createSceneGraph(model)
  const transforms = computeWorldTransforms(graph)
  const bounds = computeWorldBounds(graph, transforms)

  const visibleNodes: AnalyzedRenderInput[] = []
  const hiddenNodeIds: string[] = []
  let sceneOrder = 0

  for (const node of graph.traverse()) {
    if (node.type === 'root') continue
    if (!isDrawable(node)) {
      if (!node.visible && (findComponent(node, 'geometry') || findComponent(node, 'material'))) {
        hiddenNodeIds.push(node.id)
      }
      continue
    }
    const geometry = findComponent(node, 'geometry')
    const material = findComponent(node, 'material')
    const layout = findComponent(node, 'layout')
    if (!geometry || !material) continue

    visibleNodes.push({
      nodeId: node.id,
      geometryType: geometry.data.geometryType,
      controlPoints: geometry.data.controlPoints,
      color: material.data.color,
      opacity: material.data.opacity,
      blendMode: material.data.blendMode,
      lineWidth: material.data.lineWidth,
      blur: material.data.blur,
      zIndex: layout?.data.zIndex ?? node.renderOrder,
      sceneOrder: sceneOrder++,
      layer: depthOf(graph, node),
      world: transforms.get(node.id) ?? { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 },
      bounds: bounds.get(node.id) ?? { x: 0, y: 0, width: 0, height: 0 },
    })
  }

  return {
    snapshotIdentity: {
      sceneId: snapshot.sceneId,
      revision: snapshot.revision,
      contentHash: snapshot.contentHash,
    },
    viewId: opts.viewId ?? 'default',
    width: snapshot.settings.width,
    height: snapshot.settings.height,
    visibleNodes,
    hiddenNodeIds,
  }
}
