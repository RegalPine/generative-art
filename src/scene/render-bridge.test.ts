/**
 * M2-08 — Render bridge parity (visual-regression guardrail).
 *
 * Proves the transition path `SceneModel → toRenderScene` reproduces the pre-migration
 * `buildSceneFromSemantic` output layer-for-layer (id / zIndex / opacity / style / sampled
 * path), which is what keeps a default `flow` run pixel-identical to M1. Also asserts the
 * compiled render-graph order matches the legacy push order.
 */

import { describe, it, expect } from 'vitest'

import { createFlowPipeline, buildSceneFromSemantic } from './semantic-scene'
import { buildSceneModelFromSemantic } from './scene-model'
import { toRenderScene } from './render-bridge'
import { normalizeSemantic } from '../domain/semantic'
import type { SemanticParameters } from '../domain/semantic'
import { analyzeScene, compileRenderGraph } from '../render-graph'
import { createSnapshot } from './scene-snapshot'
import type { SceneLayer } from '../core/types'
import type { RenderLayer, DrawCommand } from '../renderer/types'

const VIEWPORT = { width: 800, height: 600 }
const SEED = 1234

function resultsFor(patch: Partial<SemanticParameters> = {}) {
  return createFlowPipeline().run({
    semantic: normalizeSemantic(patch),
    seed: SEED,
    viewport: VIEWPORT,
  }).results
}

interface Style {
  color: string
  opacity: number
  blendMode: string
  lineWidth: number
  glow: number
  glowColor: string
}
interface Curve {
  sample(n: number): unknown[]
}

function proj(layer: SceneLayer | RenderLayer) {
  const cmd = layer.drawCommands[0] as unknown as DrawCommand
  return {
    id: layer.id,
    zIndex: layer.zIndex,
    opacity: layer.opacity,
    type: cmd.type,
    style: cmd.style as Style,
    head: (cmd.path as Curve).sample(4),
  }
}

describe('M2-08 bridge reproduces legacy buildSceneFromSemantic', () => {
  it('default flow → identical projected layers', () => {
    const results = resultsFor()
    const legacy = buildSceneFromSemantic(results, VIEWPORT)
    const model = buildSceneModelFromSemantic(results, VIEWPORT)
    const bridged = toRenderScene(model, { ...VIEWPORT, time: 0 })

    expect(bridged.layers).toHaveLength(legacy.layers.length)
    for (let i = 0; i < legacy.layers.length; i++) {
      expect(proj(bridged.layers[i]!)).toEqual(proj(legacy.layers[i]!))
    }
  })

  it('higher density still matches (count driven by semantic)', () => {
    const results = resultsFor({ density: 0.95 })
    const legacy = buildSceneFromSemantic(results, VIEWPORT)
    const bridged = toRenderScene(buildSceneModelFromSemantic(results, VIEWPORT), {
      ...VIEWPORT,
      time: 0,
    })
    expect(bridged.layers.length).toBe(legacy.layers.length)
    expect(bridged.layers.map((l) => l.id)).toEqual(legacy.layers.map((l) => l.id))
  })

  it('compiled render-graph order equals the legacy paint order', () => {
    const results = resultsFor()
    const model = buildSceneModelFromSemantic(results, VIEWPORT)
    const graph = compileRenderGraph(analyzeScene(createSnapshot(model)))
    const orderedSceneIds = graph.commands
      .map((c) => c.transformRef)
      .map((id) => (id.startsWith('node:') ? id.slice('node:'.length) : id))
    const legacyIds = buildSceneFromSemantic(results, VIEWPORT).layers.map((l) => l.id)
    expect(orderedSceneIds).toEqual(legacyIds)
  })

  it('bridged scene is directly renderer-shaped (no core Scene dependency)', () => {
    const results = resultsFor()
    const bridged = toRenderScene(buildSceneModelFromSemantic(results, VIEWPORT), {
      ...VIEWPORT,
      time: 3,
    })
    expect(bridged.time).toBe(3)
    for (const l of bridged.layers) {
      expect(Array.isArray(l.drawCommands)).toBe(true)
      expect(l.drawCommands[0]!.type).toBe('curve')
    }
  })
})
