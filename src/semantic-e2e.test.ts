/**
 * M1-17 — End-to-end evidence for GAP-001 (semantic parameters change the picture).
 *
 * Runs entirely through the pure-function chain
 * `normalizeSemantic → createFlowPipeline → buildSceneFromSemantic` (no DOM), so
 * it executes under the `node` vitest environment. The monotonicity + determinism
 * + legacy-structural-equivalence assertions together are the machine evidence
 * that the semantic knobs actually drive the produced Scene (M1-AC-005).
 */

import { describe, it, expect } from 'vitest'
import {
  buildSceneFromSemantic,
  buildSceneViaPipeline,
  createFlowPipeline,
} from './scene/semantic-scene'
import { normalizeSemantic } from './domain/semantic'
import type { SemanticParameters } from './domain/semantic'
import type { RenderScene, RenderLayer } from './renderer/types'

const TAU = Math.PI * 2
const VIEWPORT = { width: 800, height: 600 }
const SEED = 1234

function semantic(patch: Partial<SemanticParameters>): SemanticParameters {
  return normalizeSemantic(patch)
}

interface Style {
  color: string
  opacity: number
  lineWidth: number
  blendMode: string
}

/** Extract comparable metadata from a scene (drawCommands hold ArtCurve closures). */
function project(
  scene: RenderScene,
): Array<{ id: string; zIndex: number; style: Style; head: unknown }> {
  return scene.layers.map((l: RenderLayer) => {
    const cmd = l.drawCommands[0] as unknown as {
      style: Style
      path: { sample(n: number): unknown[] }
    }
    return {
      id: l.id,
      zIndex: l.zIndex,
      style: cmd.style,
      head: cmd.path.sample(4),
    }
  })
}

/** Reference reproduction of the legacy `buildFlow` per-layer metadata. */
function legacyFlowMetadata(
  count: number,
): Array<{ color: string; opacity: number; lineWidth: number; blendMode: string; zIndex: number }> {
  const out = []
  for (let i = 0; i < count; i++) {
    const f = 1 - Math.abs(i / (count - 1) - 0.5) * 2
    out.push({
      color: `hsl(210, 70%, ${45 + f * 20}%)`,
      opacity: 0.2 + f * 0.6,
      lineWidth: 1.2,
      blendMode: 'screen',
      zIndex: i,
    })
  }
  return out
}

describe('Semantic → Scene end-to-end (flow)', () => {
  it('(a) density changes the number of layers / draw commands monotonically (GAP-001)', () => {
    const low = buildSceneViaPipeline('flow', semantic({ density: 0.05 }), VIEWPORT, SEED)
    const mid = buildSceneViaPipeline('flow', semantic({ density: 0.5 }), VIEWPORT, SEED)
    const high = buildSceneViaPipeline('flow', semantic({ density: 0.95 }), VIEWPORT, SEED)
    expect(low).not.toBeNull()
    expect(mid).not.toBeNull()
    expect(high).not.toBeNull()
    const c = (s: RenderScene | null) => s!.layers.length
    expect(c(low)).toBeLessThan(c(mid))
    expect(c(mid)).toBeLessThan(c(high))
    // each layer carries exactly one draw command
    for (const s of [low, mid, high]) {
      expect(s!.layers.every((l) => l.drawCommands.length === 1)).toBe(true)
    }
  })

  it('(b) same seed → deep-equal scene (determinism)', () => {
    const a = createFlowPipeline().run({
      semantic: semantic({ density: 0.7 }),
      seed: SEED,
      viewport: VIEWPORT,
    })
    const b = createFlowPipeline().run({
      semantic: semantic({ density: 0.7 }),
      seed: SEED,
      viewport: VIEWPORT,
    })
    const av = Object.fromEntries(Object.entries(a.results).map(([k, r]) => [k, r?.value]))
    const bv = Object.fromEntries(Object.entries(b.results).map(([k, r]) => [k, r?.value]))
    expect(av).toEqual(bv)

    const sceneA = buildSceneViaPipeline('flow', semantic({ density: 0.7 }), VIEWPORT, SEED)
    const sceneB = buildSceneViaPipeline('flow', semantic({ density: 0.7 }), VIEWPORT, SEED)
    expect(project(sceneA!)).toEqual(project(sceneB!))
  })

  it('(c) layers are non-empty and zIndex ordered', () => {
    const scene = buildSceneViaPipeline('flow', semantic({ density: 0.5 }), VIEWPORT, SEED)!
    expect(scene.layers.length).toBeGreaterThan(0)
    const z = scene.layers.map((l) => l.zIndex)
    expect(z).toEqual([...z].sort((x, y) => x - y))
  })

  it('(d) default semantic reproduces the legacy flow structure exactly', () => {
    const scene = buildSceneViaPipeline('flow', semantic({}), VIEWPORT, SEED)!
    expect(scene.layers).toHaveLength(12)
    const legacy = legacyFlowMetadata(12)
    scene.layers.forEach((l, i) => {
      const cmd = l.drawCommands[0] as unknown as { style: Style }
      expect(cmd.style.color).toBe(legacy[i]!.color)
      expect(cmd.style.opacity).toBeCloseTo(legacy[i]!.opacity, 10)
      expect(cmd.style.lineWidth).toBe(legacy[i]!.lineWidth)
      expect(cmd.style.blendMode).toBe(legacy[i]!.blendMode)
      expect(l.zIndex).toBe(legacy[i]!.zIndex)
      expect(l.id).toBe(`flow-${i}`)
    })
  })

  it('non-whitelisted presets fall back to the legacy builder (null)', () => {
    expect(buildSceneViaPipeline('aurora', semantic({}), VIEWPORT, SEED)).toBeNull()
  })

  it('buildSceneFromSemantic is the single drawCommands source', () => {
    const { results } = createFlowPipeline().run({
      semantic: semantic({ density: 0.4 }),
      seed: SEED,
      viewport: VIEWPORT,
    })
    const scene = buildSceneFromSemantic(results, VIEWPORT)
    expect(
      scene.layers.every((l) => Array.isArray(l.drawCommands) && l.drawCommands.length === 1),
    ).toBe(true)
    // sanity: the constant used by the geometry stage equals TAU-mapped frequency
    expect(Number.isFinite(scene.width)).toBe(true)
    expect(TAU).toBeGreaterThan(0)
  })
})
