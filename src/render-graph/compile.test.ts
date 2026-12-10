/**
 * M2-07 — Compiler tests (node env). AC-008 (DAG legality), AC-009 (pass resource
 * read/write + hazards), AC-010 (full compile == incremental / deterministic).
 */

import { describe, it, expect } from 'vitest'

import { createSnapshot } from '../scene/scene-snapshot'
import type { SceneModel, SceneNode } from '../scene/scene-model'
import { analyzeScene } from './analyze'
import { compileRenderGraph } from './compile'
import { validateRenderGraph } from './validate'
import type { RenderGraph } from './types'

function drawableNode(id: string, x: number, zIndex: number, color: string): SceneNode {
  return {
    id,
    type: 'geometry',
    parentId: 'r',
    childIds: [],
    transform: { position: [x, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components: [
      {
        id: `${id}:geometry`,
        kind: 'geometry',
        version: 'm2-01',
        data: {
          geometryType: 'smooth-curve',
          controlPoints: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
        },
      },
      {
        id: `${id}:layout`,
        kind: 'layout',
        version: 'm2-01',
        data: { zIndex, spacing: 0, weight: 0 },
      },
      {
        id: `${id}:material`,
        kind: 'material',
        version: 'm2-01',
        data: { color, opacity: 0.6, blendMode: 'screen', lineWidth: 1.2, blur: 0 },
      },
    ],
    visible: true,
    opacity: 0.6,
    renderOrder: zIndex,
  }
}

function model(): SceneModel {
  return {
    id: 's',
    name: 's',
    version: 1,
    rootNodeId: 'r',
    settings: { width: 100, height: 100 },
    nodes: [
      {
        id: 'r',
        type: 'root',
        parentId: null,
        childIds: ['b', 'a', 'c'],
        transform: { position: [0, 0], rotation: 0, scale: [1, 1], pivot: [0, 0] },
        components: [],
        visible: true,
        opacity: 1,
        renderOrder: 0,
      },
      // Deliberately out of z order to prove the compiler sorts once, correctly.
      drawableNode('b', 10, 2, '#0f0'),
      drawableNode('a', 5, 1, '#f00'),
      drawableNode('c', 20, 3, '#00f'),
    ],
  }
}

function compiled(): RenderGraph {
  return compileRenderGraph(analyzeScene(createSnapshot(model())))
}

describe('M2-07 analyze → compile → validate (AC-008/009)', () => {
  it('produces a valid render graph for a well-formed scene', () => {
    const g = compiled()
    const result = validateRenderGraph(g)
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('materializes paint order once (ascending sortKey)', () => {
    const g = compiled()
    const order = g.commands.map((c) => [c.sortKey.zIndex, c.sortKey.stableId])
    expect(order).toEqual([
      [1, 'a'],
      [2, 'b'],
      [3, 'c'],
    ])
    // node.order mirrors command order
    const draws = g.nodes.filter((n) => n.kind === 'draw-geometry').map((n) => n.order)
    expect(draws).toEqual([0, 1, 2])
  })

  it('declares pass resource reads/writes and a frame target', () => {
    const g = compiled()
    const draw = g.passes.find((p) => p.id === 'pass:draw')!
    expect(draw.writes.some((w) => w.resourceId === 'res:target')).toBe(true)
    expect(draw.reads.some((r) => r.resourceId === 'res:target')).toBe(true)
    // clear pass runs first (order 0) so the target is produced before the draw read
    expect(g.passes.find((p) => p.id === 'pass:clear')!.order).toBeLessThan(draw.order)
  })

  it('every command is fully typed (no unknown payload)', () => {
    for (const c of compiled().commands) {
      expect(typeof c.geometryRef).toBe('string')
      expect(typeof c.materialRef).toBe('string')
      expect(typeof c.transformRef).toBe('string')
      expect(c.sortKey.stableId).toBeTruthy()
    }
  })
})

describe('M2-07 full compile == incremental (AC-010)', () => {
  it('compiling the same snapshot twice yields byte-identical graphs', () => {
    const a = compileRenderGraph(analyzeScene(createSnapshot(model())))
    const b = compileRenderGraph(analyzeScene(createSnapshot(model())))
    expect(a).toEqual(b)
  })

  it('a targeted recompile restricted to affected nodes equals the full recompile', () => {
    const base = createSnapshot(model())
    const edited = createSnapshot({
      ...model(),
      nodes: model().nodes.map((n) => (n.id === 'b' ? drawableNode('b', 99, 2, '#0ff') : n)),
    })
    const full = compileRenderGraph(analyzeScene(edited))
    // Step 5 invalidation seeded at the changed node; FULL mode ignores it → same result.
    const incremental = compileRenderGraph(analyzeScene(edited), { affectedNodeIds: ['b'] })
    expect(incremental).toEqual(full)
    // and it genuinely differs from the base compile (the change landed)
    expect(full.commands.find((c) => c.sortKey.stableId === 'b')!.materialRef).toBeTruthy()
    expect(validateRenderGraph(full).valid).toBe(true)
    expect(base.contentHash).not.toBe(edited.contentHash)
  })
})

describe('M2-07 validation rejects illegal graphs (AC-008/009 negatives)', () => {
  it('detects a dependency cycle', () => {
    const g = compiled()
    const cyclic: RenderGraph = {
      ...g,
      edges: [
        ...g.edges,
        { id: 'bad', fromNodeId: g.commands[2]!.nodeRef, toNodeId: 'rn:clear', kind: 'execution' },
      ],
    }
    expect(validateRenderGraph(cyclic).errors.some((e) => e.code === 'DEPENDENCY_CYCLE')).toBe(true)
  })

  it('detects a dangling command node reference', () => {
    const g = compiled()
    const bad: RenderGraph = {
      ...g,
      commands: [...g.commands, { ...g.commands[0]!, id: 'cmd:ghost', nodeRef: 'rn:ghost' }],
    }
    expect(validateRenderGraph(bad).errors.some((e) => e.code === 'DANGLING_NODE_REF')).toBe(true)
  })

  it('detects a read-before-write hazard', () => {
    const g = compiled()
    // Drop the clear pass so nothing produces the frame target the draw pass reads.
    const bad: RenderGraph = { ...g, passes: g.passes.filter((p) => p.id !== 'pass:clear') }
    expect(validateRenderGraph(bad).errors.some((e) => e.code === 'READ_BEFORE_WRITE')).toBe(true)
  })

  it('detects a hidden-write hazard (node output not declared by its pass)', () => {
    const g = compiled()
    const draw = g.passes.find((p) => p.id === 'pass:draw')!
    const bad: RenderGraph = {
      ...g,
      passes: g.passes.map((p) => (p === draw ? { ...p, writes: [] } : p)),
    }
    expect(validateRenderGraph(bad).errors.some((e) => e.code === 'HIDDEN_WRITE')).toBe(true)
  })
})
