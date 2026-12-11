/// <reference path="../../types/node-test-env.d.ts" />
/**
 * M2-10 — AC-005 (dependency direction) source-level evidence.
 *
 * Complements the machine gates (`.eslintrc.json` `no-restricted-imports` / the
 * `scan-dependencies` direction check) with an in-repo test that reads the M2 production
 * sources and asserts:
 *  - neither `scene/**` (M2 files) nor `render-graph/**` imports a renderer IMPLEMENTATION
 *    (canvas2d / webgl / webgpu / offscreen / compositing / postprocess);
 *  - `render-graph/**` imports neither `renderer/**` nor `core/**` at all (it sits above
 *    scene/domain leaves only);
 *  - no forbidden construct (Math.random / Float32Array / structuredClone / Path2D /
 *    OffscreenCanvas / dirty-rectangle tokens) appears in production code;
 *  - `adapter.ts` is a frozen contract (no concrete implementation class).
 *
 * Comments are stripped first so documenting the ban in prose does not self-trigger it.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCENE = resolve(HERE, '../scene')

const RENDER_GRAPH = [
  'types.ts',
  'analyze.ts',
  'compile.ts',
  'validate.ts',
  'execution-plan.ts',
  'adapter.ts',
  'index.ts',
]
const SCENE_M2 = [
  'scene-model.ts',
  'dag.ts',
  'scene-graph.ts',
  'scene-snapshot.ts',
  'scene-transaction.ts',
  'scene-transform.ts',
  'scene-bounds.ts',
  'scene-changeset.ts',
  'scene-invalidation.ts',
  'render-bridge.ts',
]

const READER_IMPL = /renderer\/(canvas2d|webgl|webgpu|offscreen|compositing|postprocess)/
const FORBIDDEN =
  /Float32Array|structuredClone|new Path2D|new OffscreenCanvas|Math\.random|\bdirtyRect\b|\bdirtyRegions\b|createImageBitmap/

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

function read(dir: string, file: string): string {
  return stripComments(readFileSync(resolve(dir, file), 'utf8'))
}

describe('M2 AC-005 — render-graph dependency direction', () => {
  for (const file of RENDER_GRAPH) {
    it(`${file} imports no renderer implementation, renderer/** or core/**`, () => {
      const code = read(HERE, file)
      expect(code).not.toMatch(READER_IMPL)
      expect(code).not.toMatch(/from ['"]\.\.\/renderer/)
      expect(code).not.toMatch(/from ['"]\.\.\/core/)
    })
    it(`${file} is free of forbidden constructs`, () => {
      expect(read(HERE, file)).not.toMatch(FORBIDDEN)
    })
  }

  it('adapter.ts is a frozen contract (no concrete implementation class)', () => {
    const code = read(HERE, 'adapter.ts')
    expect(code).not.toMatch(/\bclass\s+\w+/)
    expect(code).not.toMatch(/\bimplements\b/)
  })
})

describe('M2 AC-005 — scene dependency direction + purity', () => {
  for (const file of SCENE_M2) {
    it(`${file} imports no renderer implementation`, () => {
      expect(read(SCENE, file)).not.toMatch(READER_IMPL)
    })
    it(`${file} is free of forbidden constructs`, () => {
      expect(read(SCENE, file)).not.toMatch(FORBIDDEN)
    })
  }
})
