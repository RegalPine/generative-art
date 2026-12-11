/// <reference path="../../types/node-test-env.d.ts" />
/**
 * M6-17 — the M6 self-proof, in six sections (GAQ-12-06 / AC-001…010 evidence layer).
 *
 * Everything asserted here is a property of the *sources and the registry*, not of my intent:
 *  ① registry honesty — counts, unique AC ids, evidence files that really exist, a mandatory
 *     `measurementBoundary`, and a non-empty `blockedBy` on every non-`verified` record. This is
 *     what turns「不做能力虚报」from a promise in a markdown file into a failing test.
 *  ② forbidden-construct self-proof — matched against the **raw text, comments and strings
 *     included** (deliberately stricter than `m5.conformance.test.ts`, which strips comments
 *     first), so the claim is equivalent to `check-forbidden.mjs` but scans whole files rather
 *     than only added lines.
 *  ③ dependency direction — §12.4「Adapter 不得复制 Core Runtime」: the adapter layer reaches core
 *     only through `core/runtime` + `core/types`, and neither layer touches renderer/scene/
 *     render-graph/worker.
 *  ④ zero-new-dependency ruling — no framework or DOM-environment import anywhere in `src`, and
 *     the published dependency manifest still has *no* runtime dependencies at all.
 *  ⑤ untouched anchors — the four baseline guards the plan forbids this slice to move, re-read
 *     line by line.
 *  ⑥ determinism — same seed, same descriptor set ⇒ item-by-item identical resolution order,
 *     even when the input arrays are fed in reverse.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { M6_CONFORMANCE_REGISTRY, M6_DEFERRED_WP } from './conformance/types'
import { topoSort } from './graph'
import type { DependencyEdge } from './graph'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = resolve(HERE, '..')
const ROOT = resolve(SRC, '..')
const SELF = resolve(HERE, 'm6.conformance.test.ts')

/** Every `.ts` file under `dir`, recursively — a walk, not a hand-maintained manifest. */
function listTs(dir: string): readonly string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) found.push(...listTs(full))
    else if (entry.name.endsWith('.ts')) found.push(full)
  }
  return found
}

function readRepoFile(relative: string): string {
  return readFileSync(resolve(ROOT, relative), 'utf8')
}

function exists(relative: string): boolean {
  try {
    return readFileSync(resolve(ROOT, relative), 'utf8').length > 0
  } catch {
    return false
  }
}

/* ── ① registry honesty ───────────────────────────────────────────────────── */

describe('M6 conformance ① — Registry 诚实性', () => {
  const byStatus = (status: string) => M6_CONFORMANCE_REGISTRY.filter((r) => r.status === status)

  it('10 条 AC 编号连续且无重复', () => {
    expect(M6_CONFORMANCE_REGISTRY.length).toBe(10)
    expect(M6_CONFORMANCE_REGISTRY.map((r) => r.ac)).toEqual(
      Array.from({ length: 10 }, (_, index) => `M6-AC-${String(index + 1).padStart(3, '0')}`),
    )
  })

  it('判定与计划基线一致:4 verified / 6 partial / 0 not-verified', () => {
    expect(byStatus('verified').map((r) => r.ac)).toEqual([
      'M6-AC-001',
      'M6-AC-002',
      'M6-AC-003',
      'M6-AC-005',
    ])
    expect(byStatus('partial').map((r) => r.ac)).toEqual([
      'M6-AC-004',
      'M6-AC-006',
      'M6-AC-007',
      'M6-AC-008',
      'M6-AC-009',
      'M6-AC-010',
    ])
    expect(byStatus('not-verified').length).toBe(0)
  })

  it('每条 evidence 都指向真实存在且确实是用例文件的路径', () => {
    for (const record of M6_CONFORMANCE_REGISTRY) {
      expect(record.evidence.length, `${record.ac} has no evidence`).toBeGreaterThan(0)
      for (const path of record.evidence) {
        expect(path, `${record.ac} evidence is not a test file`).toMatch(/\.test\.ts$/)
        expect(exists(path), `${record.ac} evidence missing: ${path}`).toBe(true)
      }
    }
  })

  it('每条 AC 都写明 measurementBoundary;非 verified 一律给出非空 blockedBy', () => {
    for (const record of M6_CONFORMANCE_REGISTRY) {
      expect(record.measurementBoundary.trim().length, `${record.ac} boundary`).toBeGreaterThan(10)
      if (record.status === 'verified') continue
      expect((record.blockedBy ?? '').trim().length, `${record.ac} blockedBy`).toBeGreaterThan(0)
    }
  })

  it('延后清单 ≥ 6 项,且每项都写明解锁条件', () => {
    expect(M6_DEFERRED_WP.length).toBeGreaterThanOrEqual(6)
    for (const deferred of M6_DEFERRED_WP) {
      expect(deferred.wp.trim().length).toBeGreaterThan(0)
      expect(deferred.reason.trim().length).toBeGreaterThan(0)
      expect(deferred.unlock.trim().length).toBeGreaterThan(0)
    }
  })

  it('登记表保持 INTERNAL:src/index.ts 不出口 conformance 层', () => {
    const barrel = readRepoFile('src/index.ts')
    expect(barrel).not.toContain('conformance')
    expect(barrel).not.toContain('M6_CONFORMANCE_REGISTRY')
  })
})

/* ── ② forbidden constructs, matched on raw text ──────────────────────────── */

/**
 * Character-for-character the eight implementation patterns of
 * `docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs:68-75`.
 *
 * Two groups carry their alternatives as literal text inside the group, so their own declaration
 * line matches them. Those table lines — and *only* those, in *only* this file — are exempted by
 * `scanForbidden`; the positive-control case below proves the exemption is real by making the
 * scanner hit them.
 */
const BANNED: readonly (readonly [string, RegExp])[] = [
  ['Float32Array 几何缓冲', /\bnew Float32Array\b/],
  ['Path2D 复用', /\bnew Path2D\b/],
  ['结构化克隆传 Scene', /\bstructuredClone\s*\(/],
  ['位图预渲染 sprite', /\bcreateImageBitmap\s*\(/],
  ['增量失效矩形', /\b(dirtyRect|dirty_regions|dirtyRegions)\b/],
  ['合批/实例化提交', /\b(batchDraw|drawInstanced|instancing|instanceCount)\b/],
  ['离屏画布新建', /\bnew OffscreenCanvas\s*\(/],
  ['glow 图集替换 shadowBlur', /\bglowSprite\b/i],
]

/** Roots whose *whole* text is in scope, plus the two standalone preset files the plan names. */
const SCOPE_DIRS = ['extension', 'adapter', 'marketplace', 'plugin']
const SCOPE_FILES = ['preset/stability.ts', 'preset/migration.ts']

function scanFiles(): readonly string[] {
  const files: string[] = []
  for (const dir of SCOPE_DIRS) files.push(...listTs(resolve(SRC, dir)))
  for (const file of SCOPE_FILES) files.push(resolve(SRC, file))
  return files
}

/**
 * @param exemptTableLines hide this file's own pattern table, which carries the tokens as *rule
 * text*; pass `false` to use the scanner as a positive control.
 */
function scanForbidden(files: readonly string[], exemptTableLines = true): readonly string[] {
  const hits: string[] = []
  for (const file of files) {
    const relative = file.slice(ROOT.length + 1)
    const lines: string[] = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, index) => {
      const trimmed = line.trimStart()
      for (const [label, pattern] of BANNED) {
        if (!pattern.test(line)) continue
        if (exemptTableLines && file === SELF && trimmed.startsWith("['")) continue
        hits.push(`${relative}:${index + 1} [${label}] ${trimmed.slice(0, 88)}`)
      }
    })
  }
  return hits
}

describe('M6 conformance ② — 禁串自证(原文匹配,不剥注释)', () => {
  const files = scanFiles()

  it('覆盖面为整个目录树而非挑选的文件', () => {
    expect(files.length).toBeGreaterThanOrEqual(50)
    expect(files).toContain(resolve(SRC, 'adapter', 'contract-suite.ts'))
    expect(files).toContain(resolve(SRC, 'marketplace', 'repository.ts'))
    expect(files).toContain(resolve(SRC, 'extension', 'conformance', 'types.ts'))
  })

  it('扫描器确实会命中原文里的禁串(正对照,证明 0 命中不是空跑)', () => {
    const control = scanForbidden([SELF], false)
    expect(control.length).toBeGreaterThanOrEqual(2)
  })

  for (const dir of SCOPE_DIRS) {
    it(`src/${dir}/** 无被禁实现`, () => {
      const scoped = files.filter((f) => f.startsWith(resolve(SRC, dir)))
      expect(scanForbidden(scoped)).toEqual([])
    })
  }

  it('src/preset/{stability,migration}.ts 无被禁实现', () => {
    expect(scanForbidden(scanFiles().filter((f) => f.startsWith(resolve(SRC, 'preset'))))).toEqual(
      [],
    )
  })
})

/* ── ③ dependency direction ───────────────────────────────────────────────── */

const LEAKED_LAYER = /(?:\.\.\/)+(?:renderer|scene|render-graph|worker)\//
const RELATIVE_SOURCE = /from\s+['"](\.[^'"]+)['"]/g

function relativeSources(file: string): readonly string[] {
  const source = readFileSync(file, 'utf8')
  return [...source.matchAll(RELATIVE_SOURCE)].map((match) => match[1] as string)
}

describe('M6 conformance ③ — 边界自证(§12.4 / GAQ-12-01 §11.3)', () => {
  it('src/extension/** 不引用 renderer / scene / render-graph / worker', () => {
    const offenders: string[] = []
    for (const file of listTs(resolve(SRC, 'extension'))) {
      for (const specifier of relativeSources(file)) {
        if (LEAKED_LAYER.test(specifier))
          offenders.push(`${file.slice(ROOT.length + 1)} → ${specifier}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('src/adapter/** 不引用 renderer / scene / render-graph / worker', () => {
    const offenders: string[] = []
    for (const file of listTs(resolve(SRC, 'adapter'))) {
      for (const specifier of relativeSources(file)) {
        if (LEAKED_LAYER.test(specifier))
          offenders.push(`${file.slice(ROOT.length + 1)} → ${specifier}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('src/adapter/** 对 core 只取 runtime 与 types(不复制 Core 内部)', () => {
    const seen = new Set<string>()
    for (const file of listTs(resolve(SRC, 'adapter'))) {
      for (const specifier of relativeSources(file)) {
        const core = /(?:\.\.\/)+core\/([^'"]+)/.exec(specifier)
        if (core) seen.add(core[1] as string)
      }
    }
    expect([...seen].sort()).toEqual(['runtime', 'types'])
  })

  it('src/extension/** 不反向依赖 Core 运行时与渲染层', () => {
    const offenders: string[] = []
    for (const file of listTs(resolve(SRC, 'extension'))) {
      for (const specifier of relativeSources(file)) {
        if (/(?:\.\.\/)+core\//.test(specifier)) {
          offenders.push(`${file.slice(ROOT.length + 1)} → ${specifier}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })
})

/* ── ④ zero-new-dependency ruling ─────────────────────────────────────────── */

/**
 * Anchored on real statements: a prose mention of a framework name inside a doc comment is not an
 * import, and the two existing `Zero \`import 'vue'\`` comments in the bindings must not be read as
 * violations.
 */
const STATIC_FRAMEWORK_IMPORT =
  /^\s*(?:import|export)\b[^\n]*?\bfrom\s+['"](?:react|vue|jsdom|@vue\/|happy-dom)/
const DYNAMIC_FRAMEWORK_IMPORT = /\bimport\s*\(\s*['"](?:react|vue|jsdom|@vue\/|happy-dom)/

interface PackageManifest {
  readonly dependencies?: Record<string, string>
  readonly devDependencies?: Record<string, string>
  readonly peerDependencies?: Record<string, string>
  readonly optionalDependencies?: Record<string, string>
}

/** The exact devDependency set at M6 kickoff — ruling 1 says this slice adds nothing to it. */
const FROZEN_DEV_DEPS = [
  '@typescript-eslint/eslint-plugin',
  '@typescript-eslint/parser',
  '@vitest/coverage-v8',
  '@webgpu/types',
  'eslint',
  'prettier',
  'tsup',
  'typescript',
  'vitest',
]

describe('M6 conformance ④ — 零新依赖裁定(裁定 1)', () => {
  it('src/** 没有任何框架或 DOM 环境包的 import', () => {
    const offenders: string[] = []
    for (const file of listTs(SRC)) {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        if (STATIC_FRAMEWORK_IMPORT.test(line) || DYNAMIC_FRAMEWORK_IMPORT.test(line)) {
          offenders.push(`${file.slice(ROOT.length + 1)}: ${line.trim().slice(0, 88)}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('package.json 没有任何运行时依赖', () => {
    const pkg = JSON.parse(readRepoFile('package.json')) as PackageManifest
    expect(pkg.dependencies).toBeUndefined()
    expect(pkg.peerDependencies).toBeUndefined()
    expect(pkg.optionalDependencies).toBeUndefined()
  })

  it('devDependencies 与 M6 开工时逐项相同(新增依赖必须显式改动本断言)', () => {
    const pkg = JSON.parse(readRepoFile('package.json')) as PackageManifest
    const names = Object.keys(pkg.devDependencies ?? {}).sort()
    expect(names).toEqual(FROZEN_DEV_DEPS)
    for (const name of names) {
      expect(name.toLowerCase()).not.toMatch(/react|vue|jsdom|happy-dom/)
    }
  })
})

/* ── ⑤ untouched anchors ──────────────────────────────────────────────────── */

/**
 * The plan names four guard groups this slice may not move. They are asserted at their recorded
 * line numbers, so both a content edit and a line shift fail the case.
 */
const ANCHORS: readonly (readonly [string, number, string])[] = [
  ['src/preset/preset-baseline.test.ts', 161, '注册了恰好 60 个内置 preset'],
  ['src/preset/preset-baseline.test.ts', 162, 'expect(BUILT_IN_PRESETS).toHaveLength(60)'],
  ['src/preset/preset-baseline.test.ts', 179, 'presetRegistry.list() 与 BUILT_IN_PRESETS'],
  [
    'src/preset/preset-baseline.test.ts',
    180,
    'expect(presetRegistry.list().slice().sort()).toEqual(BUILT_IN_IDS)',
  ],
  ['src/preset/preset-baseline.test.ts', 213, 'expect(RUNTIME_SWITCH_CASES.length).toBe(60)'],
  [
    'src/preset/preset-baseline.test.ts',
    214,
    'expect(listPresets().length).toBe(RUNTIME_SWITCH_CASES.length)',
  ],
  // 207 → 228 → 235: the appearance wiring (see `src/domain/appearance.ts`) added imports and
  // state to `runtime.ts` above this line, and wiring the `preset.material` level added one
  // import plus a resolved-appearance local and a doc paragraph in `rebuild()`. The guarded
  // statement itself is byte-identical — only its line number moved.
  [
    'src/core/runtime.ts',
    235,
    'quality: { tier: 0 as const, dpr: viewport.dpr, maxGeometryCount: 1000 }',
  ],
  ['src/benchmarks/fixtures.ts', 292, 'export const BENCH_SCENARIOS: readonly BenchScenario[] = ['],
  ['src/benchmarks/render-path.baseline.test.ts', 150, 'expect(results.length).toBe(4)'],
]

describe('M6 conformance ⑤ — 锚点未动自证', () => {
  for (const [file, line, needle] of ANCHORS) {
    it(`${file}:${line} 仍为锚点原文`, () => {
      const actual = readRepoFile(file).split('\n')[line - 1] ?? ''
      expect(actual.trim(), `${file}:${line} drifted from the anchor`).toContain(needle)
    })
  }
})

/* ── ⑥ determinism ────────────────────────────────────────────────────────── */

/**
 * A fixed-seed LCG — the graph itself must be reproducible, so no wall clock and no `Math.random`
 * even on the evidence side. 48 descriptors, 1–3 earlier dependencies each, plus one deliberately
 * required-only loop so the cycle report is exercised by the same determinism claim.
 */
function buildDescriptors(): { nodes: string[]; edges: DependencyEdge[] } {
  let state = 20261209
  const next = (bound: number): number => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state % bound
  }
  const id = (index: number): string => `ext-${String(index).padStart(3, '0')}`
  const nodes: string[] = []
  for (let index = 0; index < 48; index++) nodes.push(id(index))

  const edges: DependencyEdge[] = []
  for (let index = 1; index < nodes.length; index++) {
    const fanout = 1 + next(3)
    for (let slot = 0; slot < fanout; slot++) {
      edges.push({
        from: id(index),
        to: id(next(index)),
        kind: slot === 0 ? 'required' : 'optional',
      })
    }
  }
  edges.push(
    { from: id(40), to: id(41), kind: 'required' },
    { from: id(41), to: id(42), kind: 'required' },
    { from: id(42), to: id(40), kind: 'required' },
  )
  return { nodes, edges }
}

describe('M6 conformance ⑥ — 解析确定性', () => {
  it('同 seed + 同 descriptor 集合两次解析,拓扑序逐项相等', () => {
    const first = buildDescriptors()
    const second = buildDescriptors()
    expect(second.nodes).toEqual(first.nodes)
    expect(second.edges).toEqual(first.edges)

    const a = topoSort(first.nodes, first.edges)
    const b = topoSort(second.nodes, second.edges)
    expect(a.order.length).toBeGreaterThan(0)
    a.order.forEach((node, index) => {
      expect(node, `position ${index}`).toBe(b.order[index])
    })
    expect(b.frontierPushes).toBe(a.frontierPushes)
  })

  it('输入数组反序喂入仍得到同一拓扑序与同一环集合', () => {
    const { nodes, edges } = buildDescriptors()
    const forward = topoSort(nodes, edges)
    const reverse = topoSort([...nodes].reverse(), [...edges].reverse())
    expect(reverse.order).toEqual(forward.order)
    expect(reverse.cycles.map((cycle) => cycle.path.join(' → ')).sort()).toEqual(
      forward.cycles.map((cycle) => cycle.path.join(' → ')).sort(),
    )
  })

  it('required 环被识别为阻塞项,其余节点仍给出可用顺序', () => {
    const { nodes, edges } = buildDescriptors()
    const result = topoSort(nodes, edges)
    expect(result.blockingCycles.length).toBeGreaterThanOrEqual(1)
    expect(
      result.blockingCycles.some((cycle) => cycle.nodes.join(',') === 'ext-040,ext-041,ext-042'),
    ).toBe(true)
    expect(result.complete).toBe(false)
    expect(result.settled).toBe(result.order.length)
    // dependency-first invariant: wherever both ends settled, the dependency came out first
    let verified = 0
    for (const edge of edges) {
      if (edge.kind !== 'required') continue
      const dependent = result.order.indexOf(edge.from)
      const dependency = result.order.indexOf(edge.to)
      if (dependent === -1 || dependency === -1) continue
      expect(dependency, `${edge.to} must precede ${edge.from}`).toBeLessThan(dependent)
      verified += 1
    }
    expect(verified).toBeGreaterThan(0)
    // the three loop members are exactly what the Kahn drain could not settle
    expect(nodes.filter((node) => !result.order.includes(node)).sort()).toEqual([
      'ext-040',
      'ext-041',
      'ext-042',
    ])
  })
})
