#!/usr/bin/env node
/**
 * E-3 公共 API 清单采集器（M0-03 / T0-11）。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/scan-public-api.mjs
 * 输出：docs/baseline/2026-12-09/evidence/E-3/derived/public-api.json
 *
 * 与 C-1 的关系：`src/public-api.snapshot.test.ts` 锁定「名称集合」（回归护栏），
 * 本脚本补充「每个名称的导出类别（value / type / 两者）」与「声明位置」，
 * 供 E-3 的 API 稳定性分级表使用。两者共用同一套 TS Compiler API 取数路径
 * （`getSymbolAtLocation` + `getExportsAndPropertiesOfModule`），因此结果可互校。
 *
 * 不引入 @types/node：与 C-1 相同的最小结构化接口 + as unknown as 断言。
 */

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import url from 'node:url'

const require = createRequire(import.meta.url)
const ts = require('typescript')

// tools/ → evidence/ → <date>/ → baseline/ → docs/ → 仓库根（5 级）
const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const ENTRIES = { '.': 'src/index.ts', './auto': 'src/auto.ts' }
const OUT = path.join(REPO, 'docs/baseline/2026-12-09/evidence/E-3/derived/public-api.json')

/** 仓库内所有写进 JSON 的路径都以 `/` 为准，使采集结果与运行平台无关 */
const toPosix = (p) => p.split(path.sep).join('/')

/** TS Compiler API 中不在公开 d.ts 的方法，按最小结构化接口使用 */
const enumerate = (relEntry) => {
  const file = path.join(REPO, relEntry)
  const program = ts.createProgram([file], {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
    types: [],
    noEmit: true,
  })
  const checker = program.getTypeChecker()
  const sourceFile = program.getSourceFile(file)
  if (!sourceFile) throw new Error(`无法加载源文件: ${file}（须从仓库根执行本脚本）`)
  const symbol = checker.getSymbolAtLocation(sourceFile)
  if (!symbol) throw new Error(`无法取得模块符号: ${file}`)
  // 再导出（`export { X } from './x'`）在模块符号表中是 Alias，须解引用后才能判断值/类型
  const resolveAll = (s) => {
    let cur = s
    for (let i = 0; i < 8 && cur.flags & ts.SymbolFlags.Alias; i++)
      cur = checker.getAliasedSymbol(cur)
    return cur
  }
  return checker.getExportsAndPropertiesOfModule(symbol).map((raw) => {
    const s = resolveAll(raw)
    const flags = s.flags
    const isValue = !!(
      flags &
      (ts.SymbolFlags.Variable |
        ts.SymbolFlags.Function |
        ts.SymbolFlags.Class |
        ts.SymbolFlags.Method |
        // 枚举同时产生运行时对象与类型，故两侧都算（这是 C-1 的 232 个运行时键与本表
        // 231 个纯值导出相差 1 的原因）
        ts.SymbolFlags.Enum)
    )
    const isType = !!(
      flags &
      (ts.SymbolFlags.TypeAlias |
        ts.SymbolFlags.Interface |
        ts.SymbolFlags.Enum |
        ts.SymbolFlags.TypeLiteral)
    )
    const decl = (s.declarations ?? [])[0]
    return {
      name: raw.getName(),
      flagBits: flags,
      category: isValue && isType ? 'both' : isValue ? 'value' : isType ? 'type' : 'other',
      // 统一成 POSIX 分隔符：`path.relative` 在 Windows 上给出 `src\core\types.ts`，
      // 而本文件是**提交进仓库的派生证据**，CI 的门禁是「重跑后 git diff 必须为空」——
      // 保留平台分隔符会让任何 Windows 上的重跑把整份清单判为过期（与采集结果无关）。
      declaredIn: decl ? toPosix(path.relative(REPO, decl.getSourceFile().fileName)) : null,
    }
  })
}

const result = { generatedBy: 'evidence/tools/scan-public-api.mjs', entries: {} }
for (const [subpath, rel] of Object.entries(ENTRIES)) {
  const names = enumerate(rel).sort((a, b) => a.name.localeCompare(b.name))
  const byCategory = names.reduce((m, n) => ((m[n.category] = (m[n.category] ?? 0) + 1), m), {})
  result.entries[subpath] = {
    file: rel,
    total: names.length,
    byCategory,
    names,
  }
}

// B-7 引入的能力声明注释统计
const countMarker = (marker) => {
  let n = 0
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name)
      if (e.isDirectory()) walk(f)
      else if (f.endsWith('.ts') && !/\.(test|spec)\.ts$/.test(f))
        n += (fs.readFileSync(f, 'utf8').match(new RegExp(`^\\s*\\*\\s*${marker}\\b`, 'gm')) ?? [])
          .length
    }
  }
  walk(path.join(REPO, 'src'))
  return n
}
result.capabilityMarkers = {
  '@deprecated': countMarker('@deprecated'),
  '@experimental': countMarker('@experimental'),
  '@internal': countMarker('@internal'),
}

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n')
console.log(
  Object.entries(result.entries)
    .map(([k, v]) => `${k}: total=${v.total} ${JSON.stringify(v.byCategory)}`)
    .join('\n'),
)
console.log('markers:', JSON.stringify(result.capabilityMarkers))
