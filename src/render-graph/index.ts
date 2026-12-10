/**
 * M2-06 — Render Graph module barrel.
 *
 * Intentionally NOT re-exported from `src/index.ts` yet: the public surface increment is
 * deferred to the single closing commit (Step 10) so the 156-symbol public-api snapshot
 * stays untouched through Steps 1–9.
 */

export type {
  SnapshotIdentity,
  RenderNodeKind,
  RenderSourceReference,
  RenderPort,
  RenderNodeState,
  RenderNode,
  RenderEdgeKind,
  RenderEdge,
  RenderResourceKind,
  RenderResourceDescriptor,
  ResourceLifetime,
  RenderResource,
  RenderResourceAccess,
  BlendState,
  CompositeState,
  RenderOrderKey,
  RenderCommand,
  RenderPass,
  RenderGraphMetadata,
  RenderGraph,
} from './types'

export { compareRenderOrderKey, makeRenderOrderKey } from './types'

export type { AnalyzedRenderInput, ResolvedRenderInputs } from './analyze'
export { analyzeScene } from './analyze'

export type { CompileOptions } from './compile'
export { compileRenderGraph } from './compile'

export type {
  RenderGraphIssueCode,
  RenderGraphIssue,
  RenderGraphValidationResult,
} from './validate'
export { validateRenderGraph } from './validate'
