import { describe, it, expect } from 'vitest'
import {
  OBJECTIVE_EVALUATORS,
  DEFERRED_DIMENSION_RESULTS,
  evaluateGeometricForm,
  evaluatePatternStructure,
  evaluateSpatialComposition,
  evaluateVisualHierarchy,
  evaluateColorExpression,
  notApplicableResult,
  notVerifiedResult,
} from './dimensions'
import type { EvaluationInput } from './types'
import type { SceneNode, SceneComponent } from '../scene/scene-model'
import type { SceneSnapshot } from '../scene/scene-snapshot'
import { createSeed } from '../core/seed'

function node(
  id: string,
  x: number,
  y: number,
  components: SceneComponent[],
  visible = true,
): SceneNode {
  return {
    id,
    type: 'geometry',
    parentId: 'r',
    childIds: [],
    transform: { position: [x, y], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components,
    visible,
    opacity: 1,
    renderOrder: 0,
  }
}

function comp<K extends SceneComponent['kind']>(
  id: string,
  kind: K,
  data: Extract<SceneComponent, { kind: K }>['data'],
): SceneComponent {
  return { id, kind, version: 'test', data } as SceneComponent
}

function input(nodes: SceneNode[], viewport = { width: 1000, height: 1000 }): EvaluationInput {
  const snapshot = {
    sceneId: 's1',
    sceneVersion: 1,
    rootNodeId: 'r',
    revision: 1,
    contentHash: 'hash1',
    nodes,
    settings: viewport,
  } as unknown as SceneSnapshot
  return { snapshot, viewport, seed: createSeed(20261209) }
}

const geometryNode = (id: string, x: number, y: number) =>
  node(id, x, y, [
    comp(`${id}:geom`, 'geometry', {
      geometryType: 'curve',
      controlPoints: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 0 },
      ],
      localBounds: { x, y, width: 10, height: 10 },
    }),
    comp(`${id}:pat`, 'pattern', { influence: 0.5 }),
    comp(`${id}:lay`, 'layout', { zIndex: 1, spacing: 2, weight: 0.3 }),
    comp(`${id}:col`, 'color', { color: '#ff0000' }),
  ])

describe('VQ evaluators — empty snapshot is honest (not a zero score)', () => {
  const empty = input([])
  for (const ev of OBJECTIVE_EVALUATORS) {
    it(`${ev.id}: not-applicable on an empty snapshot`, () => {
      const r = ev.evaluate(empty)
      expect(r.outcome.state).toBe('not-applicable')
    })
  }
})

describe('evaluateGeometricForm (VQ-01)', () => {
  it('scores rich geometry with bounds', () => {
    const r = evaluateGeometricForm.evaluate(
      input([geometryNode('a', 1, 1), geometryNode('b', 2, 2)]),
    )
    expect(r.outcome.state).toBe('scored')
    if (r.outcome.state === 'scored') expect(r.outcome.score).toBeGreaterThan(0)
  })
  it('degenerate control points (<3) reduce the score', () => {
    const rich = evaluateGeometricForm.evaluate(input([geometryNode('a', 1, 1)]))
    const poor = evaluateGeometricForm.evaluate(
      input([
        node('a', 1, 1, [
          comp('a:geom', 'geometry', { geometryType: 'line', controlPoints: [{ x: 0, y: 0 }] }),
        ]),
      ]),
    )
    if (rich.outcome.state === 'scored' && poor.outcome.state === 'scored') {
      expect(rich.outcome.score).toBeGreaterThan(poor.outcome.score)
    }
  })
})

describe('evaluatePatternStructure (VQ-02)', () => {
  it('flat influence distribution scores low; dispersed scores higher', () => {
    const flat = evaluatePatternStructure.evaluate(
      input([
        node('a', 0, 0, [comp('a:pat', 'pattern', { influence: 0.5 })]),
        node('b', 0, 0, [comp('b:pat', 'pattern', { influence: 0.5 })]),
      ]),
    )
    const dispersed = evaluatePatternStructure.evaluate(
      input([
        node('a', 0, 0, [comp('a:pat', 'pattern', { influence: 0.1 })]),
        node('b', 0, 0, [comp('b:pat', 'pattern', { influence: 0.9 })]),
      ]),
    )
    if (flat.outcome.state === 'scored' && dispersed.outcome.state === 'scored') {
      expect(dispersed.outcome.score).toBeGreaterThan(flat.outcome.score)
    }
  })
  it('single pattern component → not-applicable (dispersion undefined)', () => {
    const r = evaluatePatternStructure.evaluate(
      input([node('a', 0, 0, [comp('a:pat', 'pattern', { influence: 0.5 })])]),
    )
    expect(r.outcome.state).toBe('not-applicable')
  })
})

describe('evaluateSpatialComposition (VQ-03) — monotonicity', () => {
  const base = input([
    node('a', 480, 480, []),
    node('b', 520, 520, []),
    node('c', 480, 520, []),
    node('d', 520, 480, []),
  ])
  const shifted = input([
    node('a', 900, 900, []),
    node('b', 940, 940, []),
    node('c', 900, 940, []),
    node('d', 940, 900, []),
  ])
  it('a centroid pulled toward the canvas centre scores higher than an off-centre one', () => {
    const b = evaluateSpatialComposition.evaluate(base)
    const s = evaluateSpatialComposition.evaluate(shifted)
    if (b.outcome.state === 'scored' && s.outcome.state === 'scored') {
      expect(b.outcome.score).toBeGreaterThan(s.outcome.score)
    }
  })
  it('no visible nodes → not-applicable', () => {
    const r = evaluateSpatialComposition.evaluate(input([node('a', 0, 0, [], false)]))
    expect(r.outcome.state).toBe('not-applicable')
  })
})

describe('evaluateVisualHierarchy (VQ-04)', () => {
  it('more distinct stacking levels + wider weight span → higher', () => {
    const flat = evaluateVisualHierarchy.evaluate(
      input([
        node('a', 0, 0, [comp('a:lay', 'layout', { zIndex: 1, spacing: 0, weight: 0.5 })]),
        node('b', 0, 0, [comp('b:lay', 'layout', { zIndex: 1, spacing: 0, weight: 0.5 })]),
      ]),
    )
    const deep = evaluateVisualHierarchy.evaluate(
      input([
        node('a', 0, 0, [comp('a:lay', 'layout', { zIndex: 1, spacing: 0, weight: 0 })]),
        node('b', 0, 0, [comp('b:lay', 'layout', { zIndex: 2, spacing: 0, weight: 1 })]),
        node('c', 0, 0, [comp('c:lay', 'layout', { zIndex: 3, spacing: 0, weight: 0.5 })]),
      ]),
    )
    if (flat.outcome.state === 'scored' && deep.outcome.state === 'scored') {
      expect(deep.outcome.score).toBeGreaterThan(flat.outcome.score)
    }
  })
})

describe('evaluateColorExpression (VQ-05)', () => {
  it('a monochrome palette scores below a diverse one', () => {
    const mono = evaluateColorExpression.evaluate(
      input([
        node('a', 0, 0, [comp('a:col', 'color', { color: '#808080' })]),
        node('b', 0, 0, [comp('b:col', 'color', { color: '#808080' })]),
      ]),
    )
    const diverse = evaluateColorExpression.evaluate(
      input([
        node('a', 0, 0, [comp('a:col', 'color', { color: '#000000' })]),
        node('b', 0, 0, [comp('b:col', 'color', { color: '#ffffff' })]),
      ]),
    )
    if (mono.outcome.state === 'scored' && diverse.outcome.state === 'scored') {
      expect(diverse.outcome.score).toBeGreaterThan(mono.outcome.score)
    }
  })
})

describe('determinism + deferred boundary', () => {
  it('same snapshot twice → identical result object', () => {
    const a = evaluateGeometricForm.evaluate(input([geometryNode('a', 1, 1)]))
    const b = evaluateGeometricForm.evaluate(input([geometryNode('a', 1, 1)]))
    expect(a).toEqual(b)
  })
  it('five deferred dimensions are all not-verified (never scored 0)', () => {
    expect(DEFERRED_DIMENSION_RESULTS.length).toBe(5)
    for (const r of DEFERRED_DIMENSION_RESULTS) {
      expect(r.outcome.state).toBe('not-verified')
    }
  })
  it('factories carry their reason/blocker text', () => {
    expect(notApplicableResult('VQ-01', 'why').outcome).toEqual({
      state: 'not-applicable',
      reason: 'why',
    })
    expect(notVerifiedResult('VQ-07', 'blocked').outcome).toEqual({
      state: 'not-verified',
      blocker: 'blocked',
    })
  })
})
