/**
 * M2-08 — Renderer Adapter contract (FROZEN interface; no implementation).
 *
 * This module pins the boundary between the backend-neutral Render Execution Plan and a
 * concrete renderer. The actual Canvas2D consumption of a plan is deliberately deferred
 * to M3-02 (TD-002) — during the M2 transition the existing `Canvas2DRenderer` keeps
 * rendering a `RenderScene` produced by `src/scene/render-bridge.ts`, byte-for-byte.
 *
 * It is backend-neutral on purpose: it imports ONLY render-graph types (no
 * `renderer/**`, no browser API), and declares its own minimal `Viewport` /
 * `RenderQuality` so a future adapter can implement it without pulling presentation
 * types into the domain (contract source: `docs/writing-block (19).md` §10 / §11).
 */

import type { SnapshotIdentity } from './types'
import type { RenderDiagnostic, RenderExecutionPlan } from './execution-plan'

/** §10.2 */
export type RendererBackend = 'canvas2d' | 'webgl' | 'webgpu' | 'custom'

/** §10.3 — GPU batching features are intentionally absent; they land with the backend
 *  milestone (M3+), where the phase gate lifts. The union stays open for them. */
export type RendererFeature =
  | 'path-rendering'
  | 'gradient'
  | 'texture'
  | 'blend-mode'
  | 'mask'
  | 'clip'
  | 'filter'
  | 'offscreen'
  | 'advanced-compositing'
  | 'custom-shader'

/** §10.1 — reported by the renderer, never assumed from the backend name. */
export interface RendererCapabilities {
  readonly rendererId: string
  readonly backend: RendererBackend
  readonly features: readonly RendererFeature[]
  readonly limits: Readonly<Record<string, number>>
}

/** Minimal backend-neutral viewport (does not reference the DOM). */
export interface Viewport {
  readonly width: number
  readonly height: number
  readonly dpr: number
}

/** Minimal backend-neutral quality tier. */
export interface RenderQuality {
  readonly tier: 0 | 1 | 2 | 3
  readonly dpr: number
  readonly maxGeometryCount: number
}

/** §11.2 */
export interface RenderExecutionContext {
  readonly viewId: string
  readonly viewport: Viewport
  readonly frameId: number
  readonly signal?: AbortSignal
  readonly quality: RenderQuality
}

/** §11.3 */
export interface RenderExecutionResult {
  readonly success: boolean
  readonly planId: string
  readonly snapshotIdentity: SnapshotIdentity
  readonly executedNodeCount: number
  readonly skippedNodeCount: number
  readonly diagnostics: readonly RenderDiagnostic[]
}

/** §11.1 — the frozen adapter contract a concrete backend must satisfy. */
export interface RendererAdapter {
  readonly capabilities: RendererCapabilities

  initialize(): Promise<void>

  execute(
    plan: RenderExecutionPlan,
    context: RenderExecutionContext,
  ): Promise<RenderExecutionResult>

  resize(width: number, height: number, pixelRatio: number): void

  dispose(): Promise<void>
}
