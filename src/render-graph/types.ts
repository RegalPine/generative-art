/**
 * M2-06 — Render Graph domain model (GAP-004 / GAP-031).
 *
 * The Render Graph expresses *render execution dependencies* over a Scene Snapshot:
 * which nodes run in what order, which resources they read / write, and how passes
 * composite. It is deliberately **backend-neutral** — descriptors are plain data with
 * no GPU / Canvas handles — so it can be validated, compiled and diffed in a node
 * environment without importing any renderer implementation.
 *
 * GAP-031: `RenderCommand` types the draw payload (`materialRef` / `transformRef` /
 * `geometryRef` / `sortKey`) as stable ids + a deterministic order key, replacing the
 * untyped `drawCommands: unknown[]` that used to ride on the public Scene.
 *
 * Contract source: `docs/writing-block (19).md` §4 (graph / node / edge), §5 (resource),
 * §7 (order / blend). Deviations: the spec leaves `SnapshotIdentity` undefined, so it is
 * pinned here to the scene-snapshot header `{ sceneId, revision, contentHash }`; the spec
 * has no first-class `RenderPass`, so it is introduced as the pass-level grouping the plan
 * requires (`reads[]` / `writes[]` + blend / composite state + order).
 */

/** Identity of the Scene Snapshot a Render Graph was derived from (§4.1). */
export interface SnapshotIdentity {
  readonly sceneId: string
  readonly revision: number
  readonly contentHash: string
}

/** §4.3 — the kinds of render operations the model recognises (extensible). */
export type RenderNodeKind =
  | 'clear'
  | 'draw-geometry'
  | 'draw-text'
  | 'apply-material'
  | 'mask'
  | 'clip'
  | 'filter'
  | 'blend'
  | 'composite'
  | 'group'
  | 'layer'
  | 'custom'

/** §4.4 — how a render node traces back to its scene origin (never opaque refs only). */
export interface RenderSourceReference {
  readonly sceneId: string
  readonly nodeId?: string
  readonly componentId?: string
  readonly geometryId?: string
  readonly materialId?: string
  readonly resourceId?: string
}

/** A typed input / output port on a render node. */
export interface RenderPort {
  readonly id: string
  readonly resourceId?: string
}

/** Per-node render state (plain data; no backend handles). */
export interface RenderNodeState {
  readonly visible: boolean
  readonly opacity: number
  readonly blendMode?: string
}

/** §4.2 — a single render operation or intermediate step. */
export interface RenderNode {
  readonly id: string
  readonly kind: RenderNodeKind
  readonly source: RenderSourceReference
  readonly inputs: readonly RenderPort[]
  readonly outputs: readonly RenderPort[]
  readonly state: Readonly<RenderNodeState>
  readonly order?: number
  readonly metadata?: Readonly<Record<string, unknown>>
}

/** §4.5 — edge direction is `fromNodeId → toNodeId` (the target depends on the source). */
export type RenderEdgeKind =
  'execution' | 'resource-read' | 'resource-write' | 'ordering' | 'composition'

/** §4.5 */
export interface RenderEdge {
  readonly id: string
  readonly fromNodeId: string
  readonly toNodeId: string
  readonly kind: RenderEdgeKind
  readonly resourceId?: string
}

/** §5.2 */
export type RenderResourceKind =
  | 'geometry'
  | 'material'
  | 'texture'
  | 'mask'
  | 'render-target'
  | 'intermediate'
  | 'uniform-data'
  | 'vertex-data'
  | 'index-data'

/** §5.3 — logical resource requirements; MUST NOT contain backend resource handles. */
export interface RenderResourceDescriptor {
  readonly format?: string
  readonly width?: number
  readonly height?: number
  readonly elementCount?: number
  readonly byteLength?: number
  readonly usage?: readonly string[]
  readonly contentHash?: string
}

/** §5.4 */
export type ResourceLifetime = 'frame' | 'graph' | 'snapshot' | 'runtime' | 'persistent'

/** §5.1 */
export interface RenderResource {
  readonly id: string
  readonly kind: RenderResourceKind
  readonly descriptor: Readonly<RenderResourceDescriptor>
  readonly lifetime: ResourceLifetime
  readonly version: number
  readonly metadata?: Readonly<Record<string, unknown>>
}

/** §5.5 — declared resource access; hidden write dependencies are forbidden. */
export interface RenderResourceAccess {
  readonly resourceId: string
  readonly access: 'read' | 'write' | 'read-write'
}

/** §7.4 */
export interface BlendState {
  readonly mode: string
  readonly opacity: number
  readonly isolation?: boolean
}

/** Composite intent for a pass (kept declarative; resolved by the renderer later). */
export interface CompositeState {
  readonly operator?: string
  readonly clipToContent?: boolean
}

/** §7.2 — stable, fully-deterministic ordering key (no reliance on Map/object iteration). */
export interface RenderOrderKey {
  readonly layer: number
  readonly zIndex: number
  readonly sceneOrder: number
  readonly stableId: string
}

/** A typed draw command — the GAP-031 fix (references + sort key, never `unknown[]`). */
export interface RenderCommand {
  readonly id: string
  readonly nodeRef: string
  readonly geometryRef: string
  readonly materialRef: string
  readonly transformRef: string
  readonly sortKey: RenderOrderKey
}

/**
 * Pass-level grouping (plan addition): the ordered set of commands executed together
 * with a shared blend / composite state and declared resource reads / writes.
 */
export interface RenderPass {
  readonly id: string
  readonly order: number
  readonly commandIds: readonly string[]
  readonly reads: readonly RenderResourceAccess[]
  readonly writes: readonly RenderResourceAccess[]
  readonly blend?: Readonly<BlendState>
  readonly composite?: Readonly<CompositeState>
}

/** §4.1 graph metadata; view / renderer hints only (no handles). */
export interface RenderGraphMetadata {
  readonly width: number
  readonly height: number
  readonly rendererHint?: string
}

/** §4.1 — an immutable execution representation of one snapshot under one view / config. */
export interface RenderGraph {
  readonly graphId: string
  readonly sceneId: string
  readonly snapshotIdentity: SnapshotIdentity
  readonly viewId: string
  readonly version: number
  readonly nodes: readonly RenderNode[]
  readonly edges: readonly RenderEdge[]
  readonly resources: readonly RenderResource[]
  readonly passes: readonly RenderPass[]
  readonly commands: readonly RenderCommand[]
  readonly metadata: Readonly<RenderGraphMetadata>
}

/**
 * §7.2 — deterministic total order over {@link RenderOrderKey}: layer → zIndex →
 * sceneOrder → stableId (lexicographic id tiebreak guarantees stability regardless of
 * insertion order). Used by the compiler (Step 7) to materialize draw order once.
 */
export function compareRenderOrderKey(a: RenderOrderKey, b: RenderOrderKey): number {
  if (a.layer !== b.layer) return a.layer - b.layer
  if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex
  if (a.sceneOrder !== b.sceneOrder) return a.sceneOrder - b.sceneOrder
  return a.stableId < b.stableId ? -1 : a.stableId > b.stableId ? 1 : 0
}

/** Convenience constructor for a fully-specified, frozen order key. */
export function makeRenderOrderKey(
  layer: number,
  zIndex: number,
  sceneOrder: number,
  stableId: string,
): RenderOrderKey {
  return Object.freeze({ layer, zIndex, sceneOrder, stableId })
}
