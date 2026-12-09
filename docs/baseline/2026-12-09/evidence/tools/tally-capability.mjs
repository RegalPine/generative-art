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
// 未接入运行时目录的行数合计（E-1 生产口径），校验 §4 的 4,985 / 30.4%
const NOT_INTEGRATED = {
  field: 1465,
  composition: 1185,
  worker: 619,
  motion: 580,
  performance: 516,
  plugin: 216,
  css: 228,
  marketplace: 176,
}
const total = Object.values(NOT_INTEGRATED).reduce((a, b) => a + b, 0)
console.log(
  `未接入目录=${Object.keys(NOT_INTEGRATED).length} 行=${total} 占比=${((total / 16408) * 100).toFixed(1)}%`,
)
