import { describe, it, expect } from 'vitest'
import { assessQuality } from './scoring'
import { OBJECTIVE_EVALUATORS, DEFERRED_DIMENSION_RESULTS } from './dimensions'
import { DEFAULT_EVALUATION_PROFILE } from './types'
import type { EvaluationInput } from './types'
import type { SceneNode, SceneComponent } from '../scene/scene-model'
import type { SceneSnapshot } from '../scene/scene-snapshot'
import { createSeed } from '../core/seed'

function comp(
  id: string,
  kind: SceneComponent['kind'],
  data: SceneComponent['data'],
): SceneComponent {
  return { id, kind, version: 'test', data } as SceneComponent
}
function node(id: string, x: number, y: number, components: SceneComponent[]): SceneNode {
  return {
    id,
    type: 'geometry',
    parentId: 'r',
    childIds: [],
    transform: { position: [x, y], rotation: 0, scale: [1, 1], pivot: [0, 0] },
    components,
    visible: true,
    opacity: 1,
    renderOrder: 0,
  }
}
function input(nodes: SceneNode[]): EvaluationInput {
  const snapshot = {
    sceneId: 's1',
    sceneVersion: 1,
    rootNodeId: 'r',
    revision: 1,
    contentHash: 'h',
    nodes,
    settings: { width: 1000, height: 1000 },
  } as unknown as SceneSnapshot
  return { snapshot, viewport: { width: 1000, height: 1000 }, seed: createSeed(1) }
}
const rich = [
  node('a', 480, 480, [
    comp('a:g', 'geometry', {
      geometryType: 'c',
      controlPoints: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 0 },
      ],
      localBounds: { x: 0, y: 0, width: 1, height: 1 },
    }),
    comp('a:p', 'pattern', { influence: 0.2 }),
    comp('a:l', 'layout', { zIndex: 1, spacing: 0, weight: 0 }),
    comp('a:c', 'color', { color: '#101010' }),
  ]),
  node('b', 520, 520, [
    comp('b:g', 'geometry', {
      geometryType: 'c',
      controlPoints: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 0 },
      ],
      localBounds: { x: 0, y: 0, width: 1, height: 1 },
    }),
    comp('b:p', 'pattern', { influence: 0.8 }),
    comp('b:l', 'layout', { zIndex: 2, spacing: 0, weight: 1 }),
    comp('b:c', 'color', { color: '#efefef' }),
  ]),
]

/**
 * Characterization for the M5-08/09 honest boundary. These lock the SHAPE of the
 * minimal engine so a future "just make it 10/10" change must confront the record.
 */
describe('evaluation characterization — honest minimal boundary', () => {
  it('exactly 5 objective + 5 deferred = the 10-dimension vocabulary', () => {
    expect(OBJECTIVE_EVALUATORS.length).toBe(5)
    expect(DEFERRED_DIMENSION_RESULTS.length).toBe(5)
  })
  it('all objective metrics stay at evidenceClass E1 (never claim E2+)', () => {
    for (const ev of OBJECTIVE_EVALUATORS) {
      for (const m of ev.evaluate(input(rich)).metrics) {
        expect(m.evidenceClass).toBe('E1')
      }
    }
  })
  it('calibration is a fixed literal: uncalibrated', () => {
    const a = assessQuality(input(rich), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(a.calibration).toBe('uncalibrated')
  })
  it('score, confidence and coverage are all exported together (§6.5)', () => {
    const a = assessQuality(input(rich), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(typeof a.score).toBe('number')
    expect(a.confidence).toBeGreaterThanOrEqual(0)
    expect(a.confidence).toBeLessThanOrEqual(1)
    expect(a.coverage.evaluatedDimensions).toBe(5)
    expect(a.coverage.coverageRatio).toBe(1)
  })
})
