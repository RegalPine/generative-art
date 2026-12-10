#!/usr/bin/env node
/**
 * E-4 能力矩阵统计器（M0-07 / T0-12）。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs
 * 作用：把 `docs/registers/capability-matrix.md` §2 的表格数据行逐行解析为
 *      「状态 → 计数」，用于校验 §4 的定量结论（避免手写统计出错）。
 *
 * 解析规则：
 * 1. 先剥离行内代码（反引号对），因为形如 `src` 下 glob 的内容会被
 *    误认作 Markdown 加粗边界；
 * 2. 跳过表头行（首列为「能力」/「层」/「状态」/「规范系列」）与分隔行；
 * 3. 取第一个属于状态词表的加粗片段作为该行的状态；无则记入 unmatched。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const DOC = path.join(REPO, 'docs/registers/capability-matrix.md')
const VOCAB = [
  'Missing',
  'Implemented',
  'Partial',
  'Broken',
  'Integrated',
  'Repaired-in-M0',
  'In-progress',
]
const HEADCELLS = new Set(['能力', '层', '状态', '规范系列', '#'])

const raw = fs.readFileSync(DOC, 'utf8')
const sec = raw.split('## 2. 按规范系列的能力矩阵')[1].split('## 3.')[0]

let rows = 0
const counts = {}
const unmatched = []
for (const line of sec.split('\n')) {
  if (!line.startsWith('|')) continue
  if (/^\|\s*-+/.test(line)) continue
  const cells = line
    .replace(/`[^`]*`/g, '')
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())
  if (!cells.length || HEADCELLS.has(cells[0])) continue
  rows++
  const bold = [...line.replace(/`[^`]*`/g, '').matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1])
  const hit = bold.find((b) => VOCAB.some((v) => b.startsWith(v)))
  if (hit) {
    const key = VOCAB.find((v) => hit.startsWith(v))
    counts[key] = (counts[key] ?? 0) + 1
  } else {
    unmatched.push(cells[0])
  }
}

const sum = Object.values(counts).reduce((a, b) => a + b, 0)
console.log(`rows=${rows} classified=${sum} unmatched=${rows - sum}`)
console.log(VOCAB.map((v) => `${v}=${counts[v] ?? 0}`).join('  '))
if (unmatched.length) console.log('unmatched rows:', unmatched.join(' | '))
const gap = sum === rows ? '✓ 全部行均已归类' : '✗ 存在未归类行，§4 数字需复核'
console.log(gap)
// 未接入运行时的目录集合（语义事实，稳定）。**行数必须从 E-1/E-2 派生 JSON 读取**：
// 行数是以「物理行」为口径的度量，对格式化敏感 —— B-6 的 `npm run format` 把 4,985/16,408
// （30.4%）改成 5,019/17,238（29.1%）。写死数字会让本脚本在下一个 commit 就给出失真结论。
// A-6 基线值（锚 `5b35032`）保留在输出里作为对照，供人工判读漂移方向。
const NOT_INTEGRATED_DIRS = [
  'field',
  'composition',
  'worker',
  'motion',
  'performance',
  'plugin',
  'css',
  'marketplace',
]
const BASELINE = { lines: 4985, total: 16408, pct: '30.4' }
const invPath = path.join(
  REPO,
  'docs/baseline/2026-12-09/evidence/E-1/derived/module-inventory.json',
)
const graphPath = path.join(
  REPO,
  'docs/baseline/2026-12-09/evidence/E-2/derived/dependency-graph.json',
)
const missing = []
let byDir = {}
let productionLineCount = 0
try {
  byDir = Object.fromEntries(
    JSON.parse(fs.readFileSync(invPath, 'utf8')).map((m) => [m.dir, m.lines]),
  )
  productionLineCount = JSON.parse(fs.readFileSync(graphPath, 'utf8')).productionLineCount
} catch (e) {
  missing.push(`派生 JSON 不可读（${e.message}）`)
}
for (const d of NOT_INTEGRATED_DIRS) if (byDir[d] === undefined) missing.push(d)
const total = NOT_INTEGRATED_DIRS.reduce((a, d) => a + (byDir[d] ?? 0), 0)
const pct = productionLineCount ? ((total / productionLineCount) * 100).toFixed(1) : 'n/a'
console.log(
  `未接入目录=${NOT_INTEGRATED_DIRS.length} 行=${total} 占比=${pct}%（当前 HEAD）｜` +
    `A-6 基线 ${BASELINE.lines} / ${BASELINE.total} = ${BASELINE.pct}%（锚 5b35032）`,
)
if (missing.length) console.log(`✗ 行数无法从 E-1/E-2 派生 JSON 求得：${missing.join('、')}`)
/* G-1 门禁：未归类行或派生 JSON 不可读都必须让 CI 变红（此前恒 exit 0，见 wp-tracker.md §5.15）。
 * 注意「§4 的 30.4% 与当前重算值不同」**不是**失败——行数是格式化敏感口径（GAP-056），
 * 已由本脚本同行打印两个值供人工判读。 */
process.exit(sum === rows && missing.length === 0 ? 0 : 1)
