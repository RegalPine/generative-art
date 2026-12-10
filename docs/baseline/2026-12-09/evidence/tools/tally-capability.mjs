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
/* 反向核对 §4「定量结论」手写数字（照 tally-gaps.mjs 校验项 7 的写法）。
 * 此前本脚本只校验「每行可归类」，从不比对 §4，导致 M4/M5/M7 反复出现
 * 「§2 改行未回填 §4」的失真（GAP-056 同类）。故把 §4 手写值当断言，不符即 exit 1。
 * 注意：行数口径（如 30.4%）仍只打印不判失败——格式化敏感，见 GAP-056。 */
const s4Issues = []
const sec4 = raw.split('## 4. 定量结论')[1]?.split('## 5.')[0]
if (!sec4) {
  s4Issues.push('找不到 `## 4. 定量结论` 小节（章节被重命名？）')
} else {
  const decl4 = {}
  let declTotal = null
  for (const line of sec4.split('\n')) {
    if (!line.startsWith('|')) continue
    if (/^\|\s*-+/.test(line)) continue
    const cells = line.replace(/`[^`]*`/g, '').split('|').slice(1, -1).map((c) => c.trim())
    if (cells.length < 2) continue
    const nm = /^\*\*(\d+)\*\*$/.exec(cells[1])
    if (!nm) continue
    const v = VOCAB.find((x) => cells[0].startsWith(x))
    if (v) decl4[v] = Number(nm[1])
    else if (cells[0].includes('合计能力项')) declTotal = Number(nm[1])
  }
  for (const v of VOCAB) {
    if (decl4[v] === undefined) {
      s4Issues.push(`§4 表缺 \`${v}\` 行（须保留 \`| ${v} … | **N** |\` 格式，措辞被改动？）`)
      continue
    }
    if (decl4[v] !== (counts[v] ?? 0)) s4Issues.push(`${v}：§4 写 ${decl4[v]}｜实测 ${counts[v] ?? 0}`)
  }
  if (declTotal === null) s4Issues.push('§4 找不到 `合计能力项 | **N** |` 行')
  else if (declTotal !== sum) s4Issues.push(`合计能力项：§4 写 ${declTotal}｜实测 ${sum}`)
  const dv =
    /`Missing`\s*\+\s*`Implemented`\s*\+\s*`Broken`\s*=\s*(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)\s*=\s*(\d+)\s*项[，,]\s*占\s*([\d.]+)%/.exec(
      sec4,
    )
  if (!dv) {
    s4Issues.push('§4 找不到 `Missing + Implemented + Broken = … 项，占 …%` 推导句（措辞被改动？）')
  } else {
    const [, a, b, c, tot, pctStr] = dv
    const eA = counts.Missing ?? 0
    const eB = counts.Implemented ?? 0
    const eC = counts.Broken ?? 0
    const eTot = eA + eB + eC
    if (Number(a) !== eA || Number(b) !== eB || Number(c) !== eC)
      s4Issues.push(`推导句分项：§4 写 ${a}+${b}+${c}｜实测 ${eA}+${eB}+${eC}`)
    if (Number(tot) !== eTot) s4Issues.push(`推导句合计：§4 写 ${tot}｜实测 ${eTot}`)
    const ePct = rows ? ((eTot / rows) * 100).toFixed(1) : 'n/a'
    if (pctStr !== ePct) s4Issues.push(`推导句占比：§4 写 ${pctStr}%｜实测 ${ePct}%`)
  }
}
console.log(`§4 手写数字不符项=${s4Issues.length}`)
if (s4Issues.length) console.log(s4Issues.join('\n'))
/* G-1 门禁：未归类行或派生 JSON 不可读都必须让 CI 变红（此前恒 exit 0，见 wp-tracker.md §5.15）。
 * 注意「§4 的 30.4% 与当前重算值不同」**不是**失败——行数是格式化敏感口径（GAP-056），
 * 已由本脚本同行打印两个值供人工判读。 */
process.exit(sum === rows && missing.length === 0 && s4Issues.length === 0 ? 0 : 1)
