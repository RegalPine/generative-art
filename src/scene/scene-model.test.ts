/// <reference path="../../types/node-test-env.d.ts" />
/**
 * M2-01 — Scene Model unit tests (node env, no DOM).
 *
 * Proves the typed model is (a) command-free (GAP-003), (b) pure data / hashable
 * (no closures — `stableStringify` must not throw), (c) structurally consistent
 * (root + one node per geometry curve, parent/child + order coherent),
 * (d) deterministic (same input → same content hash), and (e) imports nothing from
 * the renderer / browser layer (GAQ-00-01 §4.5 / §5.2).
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

import {
  buildSceneModelFromSemantic,
  buildSceneFromSemantic,
  createFlowPipeline,
} from './semantic-scene'
import { findComponent } from './scene-model'
import { hashOf, stableStringify } from '../pipeline'
import { DEFAULT_SEMANTIC_PARAMETERS, type SemanticParameters } from '../domain/semantic'
import type { MaterialStageOutput } from '../domain/outputs'

const VIEWPORT = { width: 800, height: 600 }
const HERE = dirname(fileURLToPath(import.meta.url))

function semantic(patch: Partial<SemanticParameters> = {}): SemanticParameters {
  return { ...DEFAULT_SEMANTIC_PARAMETERS, ...patch }
}

function runFlowResults(patch: Partial<SemanticParameters> = {}) {
  return createFlowPipeline().run({ semantic: semantic(patch), seed: 1234, viewport: VIEWPORT })
    .results
}

function runFlowModel(patch: Partial<SemanticParameters> = {}) {
  return buildSceneModelFromSemantic(runFlowResults(patch), VIEWPORT)
}

/** Strip block/line comments so boundary checks inspect real code, not prose. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

describe('M2-01 buildSceneModelFromSemantic', () => {
  it('produces a root + one geometry node per curve, wired parent/child', () => {
    const model = runFlowModel()
    expect(model.nodes.length).toBeGreaterThan(1)
    const root = model.nodes[0]
    expect(root?.id).toBe(model.rootNodeId)
    expect(root?.type).toBe('root')
    expect(root?.parentId).toBeNull()
    expect(root?.childIds.length).toBe(model.nodes.length - 1)
    for (const n of model.nodes.slice(1)) {
      expect(n?.parentId).toBe(model.rootNodeId)
      expect(n?.type).toBe('geometry')
      // every geometry node references exactly one geometry component
      expect(findComponent(n!, 'geometry')).toBeDefined()
    }
  })

  it('carries NO drawCommands and exposes no render-layer concept (GAP-003)', () => {
    const model = runFlowModel()
    const json = JSON.stringify(model)
    expect(json).not.toContain('drawCommands')
    expect(json).not.toContain('path')
  })

  it('is pure data: stableStringify never throws (no closures) and JSON round-trips', () => {
    const model = runFlowModel()
    expect(() => stableStringify(model)).not.toThrow()
    // Rebuild the model from its own JSON — a closure-laden object could not do this.
    const revived = JSON.parse(JSON.stringify(model))
    expect(hashOf(revived)).toBe(hashOf(model))
  })

  it('is deterministic: identical semantic input yields identical content hash', () => {
    const a = runFlowModel({ density: 0.4 })
    const b = runFlowModel({ density: 0.4 })
    expect(hashOf(a.nodes)).toBe(hashOf(b.nodes))
  })

  it('semantic changes propagate into the model hash', () => {
    const sparse = runFlowModel({ density: 0.2 })
    const dense = runFlowModel({ density: 0.9 })
    expect(hashOf(sparse.nodes)).not.toBe(hashOf(dense.nodes))
  })

  it('mirrors the legacy builder material values index-for-index (Step 8 bridge parity)', () => {
    const results = runFlowResults()
    const model = buildSceneModelFromSemantic(results, VIEWPORT)
    const legacy = buildSceneFromSemantic(results, VIEWPORT)
    const materials = (results.material?.value as MaterialStageOutput | undefined)?.materials
    expect(materials).toBeDefined()
    const curveNodes = model.nodes.slice(1)
    expect(curveNodes.length).toBe(legacy.layers.length)
    for (let i = 0; i < curveNodes.length; i++) {
      const node = curveNodes[i]!
      const material = findComponent(node, 'material')
      const m = materials![i]!
      expect(material?.data.color).toBe(m.color)
      expect(material?.data.opacity).toBe(m.opacity)
      expect(material?.data.blendMode).toBe(m.blendMode)
      expect(material?.data.lineWidth).toBe(m.lineWidth)
    }
  })
})

describe('M2-01 scene-model source boundary', () => {
  const code = stripComments(readFileSync(resolve(HERE, 'scene-model.ts'), 'utf8'))

  it('does not import the renderer or reference any browser API in code', () => {
    expect(code).not.toMatch(/from ['"]\.\.\/renderer/)
    expect(code).not.toMatch(/canvas2d|webgl|webgpu|OffscreenCanvas/i)
    expect(code).not.toMatch(/\bdocument\b|\bwindow\b/)
  })

  it('avoids forbidden constructs in code (Float32Array / structuredClone / Math.random)', () => {
    expect(code).not.toMatch(/Float32Array|structuredClone|Math\.random/)
  })
})
