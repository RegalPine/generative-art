/**
 * M2-06 — Render Graph domain model tests (node env, no DOM).
 *
 * Covers structure / reference integrity and the deterministic order key (AC-008/AC-009
 * groundwork). The compiler (Step 7) will exercise the graph-shape invariants further;
 * here we pin the pure helpers and a well-formed sample.
 */

import { describe, it, expect } from 'vitest'

import {
  compareRenderOrderKey,
  makeRenderOrderKey,
  type RenderGraph,
  type RenderCommand,
  type RenderNode,
} from './index'

describe('M2-06 RenderOrderKey (AC-008 ordering)', () => {
  it('is a total order: layer → zIndex → sceneOrder → stableId', () => {
    const k = (layer: number, zIndex: number, sceneOrder: number, stableId: string) =>
      makeRenderOrderKey(layer, zIndex, sceneOrder, stableId)
    expect(compareRenderOrderKey(k(0, 0, 0, 'a'), k(1, 0, 0, 'a'))).toBeLessThan(0)
    expect(compareRenderOrderKey(k(0, 1, 0, 'a'), k(0, 0, 0, 'a'))).toBeGreaterThan(0)
    expect(compareRenderOrderKey(k(0, 0, 2, 'a'), k(0, 0, 1, 'a'))).toBeGreaterThan(0)
    // lexicographic id tiebreak → stable regardless of insertion order
    expect(compareRenderOrderKey(k(0, 0, 0, 'b'), k(0, 0, 0, 'a'))).toBeGreaterThan(0)
    expect(compareRenderOrderKey(k(0, 0, 0, 'a'), k(0, 0, 0, 'a'))).toBe(0)
  })

  it('sorts deterministically (id tiebreak, not object iteration order)', () => {
    const keys = [
      makeRenderOrderKey(0, 0, 0, 'c'),
      makeRenderOrderKey(0, 0, 0, 'a'),
      makeRenderOrderKey(0, 0, 0, 'b'),
    ]
    expect(keys.sort(compareRenderOrderKey).map((x) => x.stableId)).toEqual(['a', 'b', 'c'])
  })

  it('produces a frozen key', () => {
    const key = makeRenderOrderKey(1, 2, 3, 'x')
    expect(Object.isFrozen(key)).toBe(true)
  })
})

describe('M2-06 RenderGraph structure / reference integrity (AC-008/AC-009)', () => {
  function sampleGraph(): RenderGraph {
    const nodes: RenderNode[] = [
      {
        id: 'n-draw',
        kind: 'draw-geometry',
        source: { sceneId: 's', nodeId: 'node:1', geometryId: 'geo:1', materialId: 'mat:1' },
        inputs: [],
        outputs: [{ id: 'out', resourceId: 'r-canvas' }],
        state: { visible: true, opacity: 1 },
        order: 0,
      },
    ]
    const commands: RenderCommand[] = [
      {
        id: 'cmd-1',
        nodeRef: 'n-draw',
        geometryRef: 'geo:1',
        materialRef: 'mat:1',
        transformRef: 'node:1',
        sortKey: makeRenderOrderKey(0, 0, 0, 'node:1'),
      },
    ]
    return {
      graphId: 'g1',
      sceneId: 's',
      snapshotIdentity: { sceneId: 's', revision: 3, contentHash: 'h3' },
      viewId: 'default',
      version: 1,
      nodes,
      edges: [{ id: 'e1', fromNodeId: 'n-draw', toNodeId: 'n-draw', kind: 'execution' }],
      resources: [
        {
          id: 'r-canvas',
          kind: 'render-target',
          descriptor: { width: 100, height: 100 },
          lifetime: 'frame',
          version: 1,
        },
      ],
      passes: [
        {
          id: 'p0',
          order: 0,
          commandIds: ['cmd-1'],
          reads: [],
          writes: [{ resourceId: 'r-canvas', access: 'write' }],
        },
      ],
      commands,
      metadata: { width: 100, height: 100 },
    }
  }

  it('every command references an existing node', () => {
    const g = sampleGraph()
    const nodeIds = new Set(g.nodes.map((n) => n.id))
    for (const c of g.commands) expect(nodeIds.has(c.nodeRef)).toBe(true)
  })

  it('every pass references existing commands', () => {
    const g = sampleGraph()
    const cmdIds = new Set(g.commands.map((c) => c.id))
    for (const p of g.passes) for (const id of p.commandIds) expect(cmdIds.has(id)).toBe(true)
  })

  it('every pass write target is a declared resource', () => {
    const g = sampleGraph()
    const resIds = new Set(g.resources.map((r) => r.id))
    for (const p of g.passes) {
      for (const w of p.writes) expect(resIds.has(w.resourceId)).toBe(true)
      for (const r of p.reads) expect(resIds.has(r.resourceId)).toBe(true)
    }
  })

  it('descriptors are plain data with no backend handles', () => {
    const g = sampleGraph()
    for (const r of g.resources) {
      expect(typeof r.descriptor).toBe('object')
      // no function / object handles smuggled into the descriptor
      for (const v of Object.values(r.descriptor)) {
        expect(typeof v === 'function').toBe(false)
      }
    }
  })
})
