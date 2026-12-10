import { describe, it, expect } from 'vitest'
import { assessQuality, bandOf, compositeScore, aggregateFindings, coverageOf } from './scoring'
import { OBJECTIVE_EVALUATORS } from './dimensions'
import { DEFAULT_EVALUATION_PROFILE } from './types'
import type {
  DimensionEvaluator,
  DimensionResult,
  EvaluationInput,
  EvaluationProfile,
  EvaluationFinding,
} from './types'
import type { SceneNode, SceneComponent } from '../scene/scene-model'
import type { SceneSnapshot } from '../scene/scene-snapshot'
import { createSeed } from '../core/seed'

function comp<K extends SceneComponent['kind']>(
  id: string,
  kind: K,
  data: Extract<SceneComponent, { kind: K }>['data'],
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
const fullNodes = [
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
    comp('a:p', 'pattern', { influence: 0.1 }),
    comp('a:l', 'layout', { zIndex: 1, spacing: 0, weight: 0 }),
    comp('a:c', 'color', { color: '#000000' }),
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
    comp('b:p', 'pattern', { influence: 0.9 }),
    comp('b:l', 'layout', { zIndex: 2, spacing: 0, weight: 1 }),
    comp('b:c', 'color', { color: '#ffffff' }),
  ]),
]

/** A controllable evaluator factory for separation tests. */
function fakeEvaluator(
  dim: DimensionResult['dimension'],
  score: number,
  confidence: number,
  findings: EvaluationFinding[] = [],
): DimensionEvaluator {
  return {
    id: dim,
    evaluate: () => ({
      dimension: dim,
      outcome: { state: 'scored', score, confidence },
      rationale: 'fake',
      metrics: [],
      findings,
    }),
  }
}

describe('bandOf — §6.3 five boundaries', () => {
  it('maps thresholds', () => {
    expect(bandOf(95)).toBe('excellent')
    expect(bandOf(85)).toBe('good')
    expect(bandOf(75)).toBe('good')
    expect(bandOf(65)).toBe('acceptable')
    expect(bandOf(60)).toBe('acceptable')
    expect(bandOf(50)).toBe('needs-improvement')
    expect(bandOf(30)).toBe('poor')
  })
})

describe('assessQuality — honest empty result (§6.3 red line)', () => {
  it('empty snapshot → score null (never 0), gate inconclusive', () => {
    const a = assessQuality(input([]), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(a.score).toBeNull()
    expect(a.score).not.toBe(0)
    expect(a.band).toBeNull()
    expect(a.gate).toBe('inconclusive')
    expect(a.calibration).toBe('uncalibrated')
  })
})

describe('assessQuality — determinism', () => {
  it('same input twice → deep equal (id from contentHash, not clock)', () => {
    const a = assessQuality(input(fullNodes), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    const b = assessQuality(input(fullNodes), OBJECTIVE_EVALUATORS, DEFAULT_EVALUATION_PROFILE)
    expect(a).toEqual(b)
  })
})

describe('§6.5 three-way separation (score / confidence / coverage)', () => {
  it('changing confidence does NOT change the score', () => {
    const profile: EvaluationProfile = {
      profileId: 'p',
      weights: { 'VQ-01': 1 },
      enabled: ['VQ-01'],
    }
    const low = assessQuality(input(fullNodes), [fakeEvaluator('VQ-01', 80, 0.1)], profile)
    const high = assessQuality(input(fullNodes), [fakeEvaluator('VQ-01', 80, 0.9)], profile)
    expect(low.score).toBe(80)
    expect(high.score).toBe(80)
    expect(low.confidence).not.toBe(high.confidence)
  })
  it('changing coverage does NOT change the score value, only whether it is admitted', () => {
    const results: DimensionResult[] = [
      fakeEvaluator('VQ-01', 70, 0.5).evaluate(input(fullNodes)),
      fakeEvaluator('VQ-02', 90, 0.5).evaluate(input(fullNodes)),
    ]
    const profile5: EvaluationProfile = {
      profileId: 'p5',
      weights: { 'VQ-01': 1, 'VQ-02': 1, 'VQ-03': 1, 'VQ-04': 1, 'VQ-05': 1 },
      enabled: ['VQ-01', 'VQ-02', 'VQ-03', 'VQ-04', 'VQ-05'],
    }
    const cs = compositeScore(results, profile5)
    // only two of five scored → re-normalised mean = 80; missing dims never counted as 0
    expect(cs.score).toBe(80)
    expect(cs.excluded.length).toBe(0) // excluded only counts enabled-but-unscored present results
    const cov = coverageOf(results, profile5)
    expect(cov.coverageRatio).toBeCloseTo(2 / 5)
  })
})

describe('§7.4 / §11.4 gate independent of score', () => {
  it('a critical finding fails the gate WITHOUT zeroing the score', () => {
    const profile: EvaluationProfile = {
      profileId: 'p',
      weights: { 'VQ-01': 1 },
      enabled: ['VQ-01'],
    }
    const clean = assessQuality(input(fullNodes), [fakeEvaluator('VQ-01', 85, 0.8)], profile)
    const critical = assessQuality(
      input(fullNodes),
      [
        fakeEvaluator('VQ-01', 85, 0.8, [
          {
            code: 'C1',
            severity: 'critical',
            dimension: 'VQ-01',
            detail: 'broken',
            affectedTargetIds: ['a'],
          },
        ]),
      ],
      profile,
    )
    expect(clean.gate).toBe('pass')
    expect(critical.gate).toBe('fail')
    // score preserved across the gate change
    expect(critical.score).toBe(clean.score)
    expect(critical.score).toBe(85)
  })
  it('a major finding → warn gate, score intact', () => {
    const profile: EvaluationProfile = {
      profileId: 'p',
      weights: { 'VQ-01': 1 },
      enabled: ['VQ-01'],
    }
    const a = assessQuality(
      input(fullNodes),
      [
        fakeEvaluator('VQ-01', 60, 0.5, [
          { code: 'M1', severity: 'major', dimension: 'VQ-01', detail: 'x', affectedTargetIds: [] },
        ]),
      ],
      profile,
    )
    expect(a.gate).toBe('warn')
    expect(a.score).toBe(60)
  })
})

describe('compositeScore — re-normalisation, never impute zero', () => {
  it('no scored dimensions → score null', () => {
    const cs = compositeScore([], DEFAULT_EVALUATION_PROFILE)
    expect(cs.score).toBeNull()
  })
  it('weights sum re-normalised over the scored subset', () => {
    const results = [
      fakeEvaluator('VQ-01', 100, 0.5).evaluate(input(fullNodes)),
      fakeEvaluator('VQ-02', 0, 0.5).evaluate(input(fullNodes)),
    ]
    const profile: EvaluationProfile = {
      profileId: 'p',
      weights: { 'VQ-01': 1, 'VQ-02': 3 },
      enabled: ['VQ-01', 'VQ-02'],
    }
    const cs = compositeScore(results, profile)
    expect(cs.score).toBe(25) // (1*100 + 3*0)/4
    expect(cs.normalizedWeights['VQ-01']).toBeCloseTo(0.25)
  })
})

describe('aggregateFindings — dedup by (code, dimension, sorted targets)', () => {
  it('collapses identical identities', () => {
    const f = (dim: 'VQ-01', code: string): DimensionResult => ({
      dimension: dim,
      outcome: { state: 'scored', score: 50, confidence: 1 },
      rationale: '',
      metrics: [],
      findings: [
        { code, severity: 'minor', dimension: dim, detail: '', affectedTargetIds: ['b', 'a'] },
      ],
    })
    const out = aggregateFindings([f('VQ-01', 'X'), f('VQ-01', 'X'), f('VQ-01', 'Y')])
    expect(out.length).toBe(2)
  })
})

describe('DEFAULT_EVALUATION_PROFILE scope', () => {
  it('enables exactly the five objective dimensions', () => {
    expect(DEFAULT_EVALUATION_PROFILE.enabled).toEqual([
      'VQ-01',
      'VQ-02',
      'VQ-03',
      'VQ-04',
      'VQ-05',
    ])
    expect(DEFAULT_EVALUATION_PROFILE.enabled).not.toContain('VQ-06')
    const sum = Object.values(DEFAULT_EVALUATION_PROFILE.weights).reduce((s, w) => s + (w ?? 0), 0)
    expect(sum).toBeCloseTo(1)
  })
})
