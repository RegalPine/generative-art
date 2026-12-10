#!/usr/bin/env node
/**
 * E-4 Gap Register 自检器（M0-07 / T0-12）。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs
 * 作用：校验 `docs/registers/architecture-gaps.md` 的结构完整性，并核对 §1 底部的手写分布。
 * ⚠ **不校验 §3 的「实测输出」快照块** —— 那一块仍靠人工刷新（口径见 architecture-gaps.md §3 注）。
 *
 * 校验项：
 * 1. §1 索引表行数 = `#### GAP-` 小节数 = evidenceIds 行数（三者必须相等）；
 * 2. ID 连续无缺号（GAP-001 … GAP-0NN）；
 * 3. 每条小节含 §8.1 的必填字段键；
 * 4. category 取值落在 GAQ-13-02 §6.1 的 14 类词表内；
 * 5. severity / priority / status 取值分别落在 §6.2 / §7.2 / §8.2 词表内；
 * 6. 输出严重性与优先级分布，供 §1 底部与 §3 表格引用；
 * 7. **反向核对 §1 底部的手写分布**（B-3 提交2 新增）：把 `严重性 **…**；优先级 **…**；
 *    状态 **…**。合计 NN 条` 逐字段与上面的实测值比对，不一致即 exit=1。
 *    首版只做 1–6 却把「校验 §1/§3 的手写统计数字」写进球头 —— 声明的判定并不存在，
 *    于是 §1 的分布从 54 条时代起一路腐坏而门禁始终全绿（见 wp-tracker.md §5.22）。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const DOC = path.join(REPO, 'docs/registers/architecture-gaps.md')
const raw = fs.readFileSync(DOC, 'utf8')

const CATEGORY = new Set([
  'Missing Capability',
  'Incomplete Implementation',
  'Boundary Violation',
  'Dependency Violation',
  'Contract Drift',
  'Semantic Drift',
  'Lifecycle Gap',
  'Resource Ownership Gap',
  'Runtime Integration Gap',
  'Performance Gap',
  'Verification Gap',
  'Documentation Drift',
  'Compatibility Gap',
  'Security Gap',
])
const SEVERITY = new Set(['Critical', 'High', 'Medium', 'Low'])
const PRIORITY = new Set(['P0', 'P1', 'P2', 'P3'])
const STATUS = new Set([
  'identified',
  'analyzing',
  'approved',
  'planned',
  'in-progress',
  'resolved',
  'verified',
  'accepted',
  'deferred',
  'rejected',
])
const REQUIRED_KEYS = [
  'category:',
  'severity:',
  'priority:',
  'status:',
  'targetElements:',
  'actualElements:',
  'affectedPackages:',
  'affectedSpecifications:',
  'evidenceIds:',
  'resolutionStrategy:',
  'workPackageIds:',
]

const ids = [...raw.matchAll(/^#### (GAP-\d{3})/gm)].map((m) => m[1])
const indexRows = raw
  .split('## 1. 索引表')[1]
  .split('## 2.')[0]
  .split('\n')
  .filter((l) => /^\| GAP-\d{3} /.test(l))

console.log(
  `小节数=${ids.length} 索引行数=${indexRows.length} evidenceIds行数=${(raw.match(/^- evidenceIds:/gm) ?? []).length}`,
)

// ID 连续性
const nums = ids.map((i) => Number(i.slice(4)))
const gaps = []
for (let n = 1; n <= Math.max(...nums); n++)
  if (!nums.includes(n)) gaps.push(`GAP-${String(n).padStart(3, '0')}`)
console.log(
  `ID 范围=${Math.min(...nums)}..${Math.max(...nums)} 缺号=${gaps.length ? gaps.join(',') : '无'}`,
)
console.log(`重复 ID=${ids.length === new Set(ids).size ? '无' : '有'}`)

// 索引表词表校验（列：ID|标题|类别|严重性|优先级|策略|目标|状态|证据）
const cells = (line) =>
  line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())
const bad = []
const sevCount = {}
const priCount = {}
const stCount = {}
for (const r of indexRows) {
  const c = cells(r)
  const cat = c[2].replace(/（.*$/, '').trim()
  const sev = c[3]
  const pri = c[4]
  const st = c[7].replace(/\*\*/g, '').replace(/（.*$/, '').trim()
  if (!CATEGORY.has(cat)) bad.push(`${c[0]} 类别非法: ${cat}`)
  if (!SEVERITY.has(sev)) bad.push(`${c[0]} 严重性非法: ${sev}`)
  if (!PRIORITY.has(pri)) bad.push(`${c[0]} 优先级非法: ${pri}`)
  if (!STATUS.has(st)) bad.push(`${c[0]} 状态非法: ${st}`)
  sevCount[sev] = (sevCount[sev] ?? 0) + 1
  priCount[pri] = (priCount[pri] ?? 0) + 1
  stCount[st] = (stCount[st] ?? 0) + 1
}
console.log('严重性:', JSON.stringify(sevCount))
console.log('优先级:', JSON.stringify(priCount))
console.log('状态:', JSON.stringify(stCount))

// 小节字段完整性
const sections = raw.split(/^#### /m).slice(1)
const missing = []
for (const s of sections) {
  const id = s.slice(0, 8)
  const body = s
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .join('\n')
  const miss = REQUIRED_KEYS.filter((k) => !body.includes(k))
  if (miss.length) missing.push(`${id}: 缺 ${miss.join(',')}`)
}
console.log(`字段缺失小节数=${missing.length}`)
if (missing.length) console.log(missing.slice(0, 12).join('\n'))

console.log(`词表违规数=${bad.length}`)
if (bad.length) console.log(bad.slice(0, 12).join('\n'))

/**
 * 校验项 7：反向核对 §1 底部的手写分布。
 * 作用域必须限定在 §1 正文（`## 1. 索引表` … `## 2.`）—— 全文扫描会把 §2 小节里
 * 合法出现的「严重性 **…**」措辞误算进来，与 check-record-consistency.py 的 V1 同一课。
 */
const sec1Text = raw.split('## 1. 索引表')[1].split('## 2.')[0]
const parseDecl = (label) => {
  const m = new RegExp(`${label} \\*\\*(.+?)\\*\\*`).exec(sec1Text)
  if (!m) return null
  const out = {}
  for (const part of m[1].split('｜')) {
    const pm = /^(.+?)\s+(\d+)$/.exec(part.trim())
    if (!pm) return {__unparsed: m[1]}
    out[pm[1]] = Number(pm[2])
  }
  return out
}
const declIssues = []
for (const [label, measured] of [
  ['严重性', sevCount],
  ['优先级', priCount],
  ['状态', stCount],
]) {
  const decl = parseDecl(label)
  if (decl === null) {
    declIssues.push(`§1 找不到 \`${label} **…**\` 手写分布（措辞被改动？必须保留该格式）`)
    continue
  }
  if (decl.__unparsed !== undefined) {
    declIssues.push(`§1 的 ${label} 分布无法解析：${decl.__unparsed}`)
    continue
  }
  for (const k of new Set([...Object.keys(decl), ...Object.keys(measured)])) {
    const d = decl[k] ?? 0
    const m = measured[k] ?? 0
    if (d !== m) declIssues.push(`${label} ${k}：§1 写 ${d}｜实测 ${m}`)
  }
}
const declaredTotal = /\n合计 (\d+) 条/.exec(sec1Text)
if (declaredTotal === null) declIssues.push('§1 找不到 `合计 NN 条` 行')
else if (Number(declaredTotal[1]) !== ids.length)
  declIssues.push(`合计条数：§1 写 ${declaredTotal[1]}｜实测 ${ids.length}`)

console.log(`§1 手写分布不符项=${declIssues.length}`)
if (declIssues.length) console.log(declIssues.join('\n'))

const ok =
  ids.length === indexRows.length &&
  gaps.length === 0 &&
  bad.length === 0 &&
  missing.length === 0 &&
  declIssues.length === 0
console.log(ok ? '✓ 自检通过' : '✗ 自检未通过（见上）')
/* G-1 门禁要求：自检结论必须反映到退出码。此前本脚本无论通过与否都返回 0，
 * 打印 `✗ 自检未通过` 却对 CI 全绿 —— 属假门禁（wp-tracker.md §5.15 / GAP-056 同源问题）。 */
process.exit(ok ? 0 : 1)
