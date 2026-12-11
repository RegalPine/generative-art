#!/usr/bin/env node
/**
 * E-1 / E-2 一手数据采集器（M0，T0-09 / T0-10）。
 *
 * 为什么把脚本本身归档：GAQ-12-03 §6 要求派生证据可复现。
 * `module-inventory.json` 与 `dependency-graph.json` 均由本脚本确定性生成，
 * 重跑命令：`node docs/baseline/2026-12-09/evidence/tools/scan-dependencies.mjs`
 * 输出目录约定（GAQ-12-03 §6 / F-5）：原始证据写 `evidence/<task>/raw/`，派生数据写 `evidence/<task>/derived/`。
 *
 * 未使用 madge：计划 E-2 首选 `npx --no-install madge --circular`，实测未安装
 * （`npx` 报 `canceled due to missing packages`），且计划禁止为 M0 新增 devDependency。
 *
 * 统计口径（重要，避免与 `wc -l` 混淆）：
 *   - `lines` = 换行符数量，等价于 `wc -l`
 *   - 只统计 `src/` 下 **非测试** 的 `.ts`（排除 `.test.ts` / `.spec.ts`）
 *   - 目录级图以 `src/<top-dir>` 为节点；`src/*.ts` 根文件归入节点 `.`
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const SRC = 'src'
// 必须用 fileURLToPath：`new URL(...).pathname` 在 Windows 上带出盘符前导斜杠
// （`/F:/…`），下一行 path.resolve 就拼出 `F:\F:\…`，process.chdir 直接 ENOENT——
// 本脚本因此在 Windows 上完全跑不起来，而 CI 的「派生证据必须新鲜」门禁依赖它。
const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../../..')
const EVIDENCE = path.resolve(HERE, '..')
const OUT_E1 = path.join(EVIDENCE, 'E-1', 'derived')
const OUT_E2 = path.join(EVIDENCE, 'E-2', 'derived')

/** 写进 JSON 的路径一律 POSIX 分隔符，使派生证据与采集平台无关（同 scan-public-api.mjs） */
const toPosix = (p) => p.split(path.sep).join('/')

/* 本脚本内一切路径都是「仓库根相对」口径（`src/...` 直接作为 JSON 里的节点名），
 * 因此必须与调用方的 cwd 解耦，否则在 CI 的其它工作目录里会静默扫到别的东西。 */
process.chdir(ROOT)
if (!fs.existsSync(SRC)) {
  console.error(`✗ 未找到 ${SRC}/（cwd=${process.cwd()}），采集口径不成立`)
  process.exit(2)
}
for (const d of [OUT_E1, OUT_E2]) {
  if (!fs.existsSync(d)) {
    console.error(`✗ 证据输出目录不存在：${d}`)
    process.exit(2)
  }
}
const isTest = (f) => /\.(test|spec)\.ts$/.test(f)

/** 递归列出 src 下全部生产 .ts 文件（相对仓库根） */
function productionFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) productionFiles(full, out)
    else if (entry.isFile() && full.endsWith('.ts') && !isTest(full)) out.push(toPosix(full))
  }
  return out
}

const files = productionFiles(SRC).sort()
// 分隔符两种都要认：入参既可能来自 productionFiles（已规范化为 `/`），
// 也可能来自 `path.relative`（平台原生），此处只取目录段，不参与写出。
const nodeOf = (rel) => {
  const parts = rel.split(/[\\/]/)
  return parts.length <= 2 ? '.' : parts[1]
}
const countLines = (text) => text.split('\n').length - 1

/** 收集 `from '...'` / `import '...'` / `export * from '...'` 的相对说明符 */
function specifiersOf(text) {
  const out = []
  const re = /(?:from|import)\s+['"](\.[^'"]*)['"]/g
  for (let m = re.exec(text); m; m = re.exec(text)) out.push({ spec: m[1], index: m.index })
  return out
}

const resolveSpecifier = (fromFile, spec) => {
  const abs = path.resolve(path.dirname(fromFile), spec)
  const candidates = [abs, `${abs}.ts`, `${abs}/index.ts`, path.join(abs, 'index.ts')]
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null
}

// ---- 边表 + 每目录出边 ----
const edgeMap = new Map() // `${from}->${to}` -> { occurrences, evidence[] }
const dirFacts = new Map()
const importedByFiles = new Map() // to -> Set(from file)
const lineOf = (file, index) => file.slice(0, index).split('\n').length

for (const f of files) {
  const text = fs.readFileSync(f, 'utf8')
  const from = nodeOf(f)
  if (!dirFacts.has(from)) {
    dirFacts.set(from, {
      dir: from,
      files: 0,
      lines: 0,
      exportedSymbolNames: 0,
      deps: new Set(),
      barrels: [],
    })
  }
  const fact = dirFacts.get(from)
  fact.files += 1
  fact.lines += countLines(text)
  fact.exportedSymbolNames += countExportedNames(text)
  if (path.basename(f) === 'index.ts' && path.dirname(f) !== SRC) fact.barrels.push(f)

  for (const { spec, index } of specifiersOf(text)) {
    const target = resolveSpecifier(f, spec)
    if (!target) continue
    const to = nodeOf(path.relative('.', target))
    if (to === from) continue
    fact.deps.add(to)
    const key = `${from}->${to}`
    const edge = edgeMap.get(key) ?? { from, to, occurrences: 0, evidence: [] }
    edge.occurrences += 1
    if (edge.evidence.length < 12) edge.evidence.push(`${f}:${lineOf(text, index)}`)
    edgeMap.set(key, edge)
    if (!importedByFiles.has(to)) importedByFiles.set(to, new Set())
    importedByFiles.get(to).add(f)
  }
}

function countExportedNames(text) {
  const names = new Set()
  for (const m of text.matchAll(
    /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/gm,
  ))
    names.add(m[1])
  for (const m of text.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}\s+from/gm)) {
    for (const part of m[1].split(',')) {
      const name = part
        .split(/\s+as\s+/)
        .pop()
        ?.trim()
      if (name && name !== 'default') names.add(name)
    }
  }
  return names.size
}

const inventory = [...dirFacts.values()]
  .map((f) => ({
    ...f,
    deps: [...f.deps].sort(),
    importedByFiles: importedByFiles.get(f.dir)?.size ?? 0,
  }))
  .sort((a, b) => b.lines - a.lines)

// ---- 环检测（目录级） ----
const adj = new Map()
for (const { from, to } of edgeMap.values()) {
  if (!adj.has(from)) adj.set(from, new Set())
  adj.get(from).add(to)
}
const nodes = [...adj.keys()].sort()

const twoNodeCycles = []
const seen = new Set()
for (const a of nodes) {
  for (const b of adj.get(a) ?? []) {
    if (a >= b) continue
    if (adj.get(b)?.has(a)) {
      const key = `${a}<->${b}`
      if (!seen.has(key)) {
        seen.add(key)
        twoNodeCycles.push({ a, b })
      }
    }
  }
}

const threeNodeCycles = []
for (const a of nodes) {
  for (const b of adj.get(a) ?? []) {
    for (const c of adj.get(b) ?? []) {
      if (c === a || c === b) continue
      if (adj.get(c)?.has(a)) {
        const set = [a, b, c].sort()
        const key = set.join('~')
        if (set[0] === a && !seen.has('tri' + key)) {
          seen.add('tri' + key)
          threeNodeCycles.push({ cycle: [a, b, c], canonical: set })
        } else if (set[0] === a) {
          threeNodeCycles.push({ cycle: [a, b, c], canonical: set, duplicateOf: key })
        }
      }
    }
  }
}

const graph = {
  generatedBy: 'docs/baseline/2026-12-09/evidence/tools/scan-dependencies.mjs',
  method:
    '静态解析 src/ 下全部非测试 .ts 的相对 from/import 说明符，解析到文件后归并为 src/<top-dir> 节点级有向图',
  productionFileCount: files.length,
  productionLineCount: files.reduce((n, f) => n + countLines(fs.readFileSync(f, 'utf8')), 0),
  nodeCount: nodes.length,
  edgeCount: edgeMap.size,
  edges: [...edgeMap.values()].sort((a, b) => `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`)),
  twoNodeCycles,
  threeNodeCycles,
}

fs.writeFileSync(
  path.join(OUT_E1, 'module-inventory.json'),
  JSON.stringify(inventory, null, 2) + '\n',
)
fs.writeFileSync(path.join(OUT_E2, 'dependency-graph.json'), JSON.stringify(graph, null, 2) + '\n')

console.log(`files=${graph.productionFileCount} lines=${graph.productionLineCount}`)
console.log(`nodes=${graph.nodeCount} edges=${graph.edgeCount}`)
console.log(`twoNodeCycles=${twoNodeCycles.length} threeNodeWalks=${threeNodeCycles.length}`)
console.log(`canonical 3-cycles=${new Set(threeNodeCycles.map((t) => t.canonical.join('~'))).size}`)
for (const i of inventory)
  console.log(
    `${i.dir}\t${i.files}\t${i.lines}\t${i.exportedSymbolNames}\t${i.deps.join(',')}\t${i.importedByFiles}`,
  )
