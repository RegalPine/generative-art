/**
 * M2-08 — Render bridge: the typed Scene Model (+ compiled draw order) → the existing
 * renderer `RenderScene`, so the unmodified `Canvas2DRenderer` keeps painting during the
 * M2 transition (ADR-IMP-016 Option B).
 *
 * The curve is rebuilt here (`createSmoothCurve`) from the model's plain `controlPoints`
 * — the model itself holds no closures (M2-01) — and each `DrawCommand` reproduces the
 * legacy `buildSceneFromSemantic` style verbatim (`glow: 8`, `glowColor`, round caps), so
 * a default `flow` run is byte-for-byte identical to M1 (the `semantic-e2e` guardrail).
 *
 * Cycle-free by design: this file imports `scene-model` + `geometry` + `renderer/types`
 * only — NEVER `render-graph` (which depends on `scene`, so the reverse edge would break
 * the dependency direction, GAP-036). The compiled draw order is passed in as an ordered
 * list of scene-node ids extracted by the caller (`runtime.ts`).
 */

import { findComponent, type SceneModel, type SceneNode } from './scene-model'
import { createSmoothCurve } from '../geometry/math-curves'
import type { Point } from '../geometry/types'
import type { RenderScene, RenderLayer } from '../renderer/types'

export interface ToRenderSceneOptions {
  readonly width: number
  readonly height: number
  readonly time: number
  /** Optional materialized paint order (scene-node ids) from the compiled render graph. */
  readonly orderedNodeIds?: readonly string[]
}

/** Recover the originating geometry id from a scene-node id (`node:<curveId>`). */
function sourceIdOf(node: SceneNode): string {
  return node.id.startsWith('node:') ? node.id.slice('node:'.length) : node.id
}

function isDrawable(node: SceneNode): boolean {
  return node.visible && !!findComponent(node, 'geometry') && !!findComponent(node, 'material')
}

/** Build a single render layer whose command reproduces the legacy flow curve exactly. */
function toLayer(node: SceneNode): RenderLayer | null {
  const geometry = findComponent(node, 'geometry')
  const material = findComponent(node, 'material')
  const layout = findComponent(node, 'layout')
  if (!geometry || !material) return null

  const controlPoints: Point[] = geometry.data.controlPoints.map((p) => ({ x: p.x, y: p.y }))
  const curve = createSmoothCurve(controlPoints)
  const color = material.data.color
  const opacity = material.data.opacity
  const lineWidth = material.data.lineWidth
  const blendMode = material.data.blendMode
  const zIndex = layout?.data.zIndex ?? node.renderOrder

  return {
    id: sourceIdOf(node),
    // Typed `DrawCommand` payload lives on the renderer side (GAP-003 / GAP-031).
    drawCommands: [
      {
        type: 'curve',
        path: curve,
        style: {
          color,
          opacity,
          blendMode,
          lineWidth,
          glow: 8,
          glowColor: color,
          lineCap: 'round',
          lineJoin: 'round',
        },
      },
    ],
    zIndex,
    opacity,
  }
}

/**
 * Project the Scene Model into a renderer `RenderScene`. With `orderedNodeIds` supplied
 * the layers follow the compile-time materialized order; otherwise model order is used.
 */
export function toRenderScene(model: SceneModel, opts: ToRenderSceneOptions): RenderScene {
  const byId = new Map(model.nodes.map((n) => [n.id, n]))
  const ordered: SceneNode[] = opts.orderedNodeIds
    ? opts.orderedNodeIds
        .map((id) => byId.get(id))
        .filter((n): n is SceneNode => !!n && isDrawable(n))
    : model.nodes.filter(isDrawable)

  const layers: RenderLayer[] = []
  for (const node of ordered) {
    const layer = toLayer(node)
    if (layer) layers.push(layer)
  }

  return {
    layers,
    width: opts.width,
    height: opts.height,
    time: opts.time,
    // When a materialized order was supplied it came from the Execution Plan, so it is
    // authoritative — flag the scene as ordered and the renderer skips its per-frame sort.
    ordered: opts.orderedNodeIds !== undefined,
  }
}
