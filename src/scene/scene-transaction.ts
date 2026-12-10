/**
 * M2-03 — Scene Transaction: the controlled, atomic entry point for mutating a
 * scene (GAP-004 / AC-003). Mirrors the transactional commit discipline of
 * `src/pipeline/pipeline.ts`:
 *
 *   build a draft → validate the WHOLE graph → only then swap in the new snapshot.
 *
 * Therefore a failure (invalid graph, closed transaction) or an explicit
 * `rollback()` leaves the base snapshot untouched — same object reference and the
 * SAME `revision` (revision is monotonic: it advances by exactly one per successful
 * commit). Draft edits are copy-on-write, so a mutated draft can never reach back
 * into a previously handed-out snapshot (AC-002).
 */

import type { SceneNode } from './scene-model'
import type { SceneSnapshot } from './scene-snapshot'
import { finalizeSnapshot } from './scene-snapshot'
import { validateSceneGraph } from './scene-graph'

/** Failure raised by an invalid mutation or a failed commit. */
export class SceneTransactionError extends Error {
  readonly reason: 'INVALID_GRAPH' | 'UNKNOWN_NODE' | 'DUPLICATE_NODE' | 'ROOT_PROTECTED' | 'CLOSED'
  constructor(reason: SceneTransactionError['reason'], message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'SceneTransactionError'
    this.reason = reason
  }
}

export interface SceneTransaction {
  readonly baseRevision: number
  readonly isClosed: boolean
  createNode(node: SceneNode): void
  updateNode(id: string, patch: Partial<Omit<SceneNode, 'id'>>): void
  removeNode(id: string): void
  appendChild(parentId: string, childId: string): void
  /** @throws SceneTransactionError if the resulting graph is invalid (no revision bump). */
  commit(): SceneSnapshot
  rollback(): void
}

/**
 * Begin a transaction against a base snapshot. The draft starts as a shallow index
 * over the base's frozen nodes; every edit replaces only the touched node with a
 * fresh object (structural sharing for the untouched rest).
 */
export function beginTransaction(base: SceneSnapshot): SceneTransaction {
  const draft = new Map<string, SceneNode>()
  for (const n of base.nodes) draft.set(n.id, n)

  let closed = false
  let finished = false

  function assertOpen(): void {
    if (closed || finished) {
      throw new SceneTransactionError('CLOSED', 'Transaction is already committed or rolled back')
    }
  }

  function requireNode(id: string): SceneNode {
    const node = draft.get(id)
    if (!node) throw new SceneTransactionError('UNKNOWN_NODE', `No node "${id}" in the draft`)
    return node
  }

  /** Copy-on-write edit: replace `id` with a fresh object derived from its current value. */
  function edit(id: string, fn: (node: SceneNode) => SceneNode): void {
    const current = requireNode(id)
    draft.set(id, fn(current))
  }

  /** Detach `childId` from its current parent's childIds (bidirectional maintenance). */
  function detachFromParent(childId: string): void {
    const child = draft.get(childId)
    const parentId = child?.parentId
    if (parentId && draft.has(parentId)) {
      edit(parentId, (p) => ({ ...p, childIds: p.childIds.filter((c) => c !== childId) }))
    }
  }

  return {
    baseRevision: base.revision,
    get isClosed(): boolean {
      return closed || finished
    },

    createNode(node: SceneNode): void {
      assertOpen()
      if (draft.has(node.id)) {
        throw new SceneTransactionError(
          'DUPLICATE_NODE',
          `createNode: id "${node.id}" already exists`,
        )
      }
      draft.set(node.id, node)
    },

    updateNode(id: string, patch: Partial<Omit<SceneNode, 'id'>>): void {
      assertOpen()
      const current = requireNode(id)
      // Keep identity: the id field can never be patched.
      draft.set(id, { ...current, ...patch, id: current.id })
    },

    removeNode(id: string): void {
      assertOpen()
      const node = requireNode(id)
      if (id === base.rootNodeId) {
        throw new SceneTransactionError(
          'ROOT_PROTECTED',
          'The root node cannot be removed directly',
        )
      }
      if (node.childIds.length > 0) {
        throw new SceneTransactionError(
          'INVALID_GRAPH',
          `removeNode("${id}") has ${node.childIds.length} children; reparent or remove them first (§6.2.7)`,
        )
      }
      detachFromParent(id)
      draft.delete(id)
    },

    appendChild(parentId: string, childId: string): void {
      assertOpen()
      requireNode(parentId)
      requireNode(childId)
      if (parentId === childId) {
        throw new SceneTransactionError('INVALID_GRAPH', 'A node cannot be its own parent')
      }
      detachFromParent(childId)
      edit(parentId, (p) =>
        p.childIds.includes(childId) ? p : { ...p, childIds: [...p.childIds, childId] },
      )
      edit(childId, (c) => ({ ...c, parentId }))
    },

    commit(): SceneSnapshot {
      assertOpen()
      const nodes = [...draft.values()]
      const validation = validateSceneGraph({
        id: base.sceneId,
        name: base.sceneId,
        version: base.sceneVersion,
        rootNodeId: base.rootNodeId,
        nodes,
        settings: base.settings,
      })
      if (!validation.valid) {
        // Atomic: an invalid graph aborts the commit; base + revision are untouched
        // and the transaction stays open so the caller can correct it.
        throw new SceneTransactionError(
          'INVALID_GRAPH',
          `Commit rejected: ${validation.issues.map((i) => `${i.code}(${i.ids.join(',')})`).join('; ')}`,
          { cause: validation.issues },
        )
      }
      finished = true
      return finalizeSnapshot(
        {
          sceneId: base.sceneId,
          sceneVersion: base.sceneVersion,
          rootNodeId: base.rootNodeId,
          settings: base.settings,
        },
        base.revision + 1,
        nodes,
      )
    },

    rollback(): void {
      closed = true
      draft.clear()
      // base snapshot is never mutated — nothing else to undo.
    },
  }
}
