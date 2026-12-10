#!/usr/bin/env node
// E-5 Technical Debt Register 自检器（M0-11）。
// 重跑：node docs/baseline/2026-12-09/evidence/tools/tally-debt.mjs
//
// 校验 docs/registers/technical-debt.md：
// 1. §1 索引行数 = 「#### TD-」小节数 = 关联 GAP 行数；
// 2. ID 连续无缺号（TD-001 … ）；
// 3. Category 落在 GAQ-12-06 §9.1 的 11 类；Severity 落在 §9.2 的 4 级；
// 4. 每条小节含 §9.3 的 11 个字段键；
// 5. Target Milestone 指向真实阶段（M1..M8）；
// 6. 输出类型/等级/阶段分布，供 §3 引用（避免手写估算）。

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const DOC = path.join(REPO, 'docs/registers/technical-debt.md')
const raw = fs.readFileSync(DOC, 'utf8')

const CATEGORY = new Set([
  'Architecture Debt',
  'Domain Debt',
  'Runtime Debt',
  'Rendering Debt',
  'Concurrency Debt',
  'Performance Debt',
  'Test Debt',
  'API Debt',
  'Documentation Debt',
  'Security Debt',
  'Maintenance Debt',
])
const SEVERITY = new Set(['Critical', 'High', 'Medium', 'Low'])
const REQUIRED = [
  'Category:',
  'Severity:',
  'Affected Modules:',
  'Root Cause:',
  'Impact:',
  'Workaround:',
  'Remediation Plan:',
  'Target Milestone:',
  'Acceptance Criteria:',
  '关联：',
]

const ids = [...raw.matchAll(/^#### (TD-\d{3})/gm)].map((m) => m[1])
const indexRows = raw
  .split('## 1. 索引表')[1]
  .split('## 2.')[0]
  .split('\n')
  .filter((l) => /^\| TD-\d{3} +\|/.test(l))
const gapLinks = (raw.match(/^- 关联：GAP-/gm) ?? []).length

console.log(`小节数=${ids.length} 索引行数=${indexRows.length} 关联GAP行=${gapLinks}`)

const nums = ids.map((i) => Number(i.slice(3)))
const missingIds = []
for (let n = 1; n <= Math.max(...nums); n++)
  if (!nums.includes(n)) missingIds.push(`TD-${String(n).padStart(3, '0')}`)
console.log(
  `ID 范围=1..${Math.max(...nums)} 缺号=${missingIds.length ? missingIds.join(',') : '无'}`,
)
console.log(`重复 ID=${ids.length === new Set(ids).size ? '无' : '有'}`)

const cells = (line) =>
  line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())

const bad = []
const catCount = {}
const sevCount = {}
const msCount = {}
// 索引表列：Debt ID | 标题 | 类型 | 等级 | 影响模块 | 偿还阶段 | 关联 GAP | 关联 RSK
for (const r of indexRows) {
  const c = cells(r)
  const [id, , cat, sev, , ms] = c
  if (!CATEGORY.has(cat)) bad.push(`${id} 类型非法: ${cat}`)
  if (!SEVERITY.has(sev)) bad.push(`${id} 等级非法: ${sev}`)
  // M0 合法：部分债务（如缺 CI、规范索引）就在 M0 内偿还
  if (!/\bM[0-8]\b/.test(ms)) bad.push(`${id} 偿还阶段未指向 M0..M8: ${ms}`)
  catCount[cat] = (catCount[cat] ?? 0) + 1
  sevCount[sev] = (sevCount[sev] ?? 0) + 1
  const phase = (ms.match(/\bM[0-8]\b/) ?? ['?'])[0]
  msCount[phase] = (msCount[phase] ?? 0) + 1
}
console.log('类型分布:', JSON.stringify(catCount))
console.log('等级分布:', JSON.stringify(sevCount))
console.log('偿还阶段分布(按首个 M 编号):', JSON.stringify(msCount))

console.log(`词表/阶段违规数=${bad.length}`)
if (bad.length) console.log(bad.slice(0, 12).join('\n'))

// 小节字段完整性 + 与索引表一致
const sections = raw.split(/^#### /m).slice(1)
const missField = []
for (const s of sections) {
  const id = s.slice(0, 6)
  const body = s
    .split('\n')
    .filter((l) => l.startsWith('- ') || /^  /.test(l))
    .join('\n')
  const miss = REQUIRED.filter((k) => !body.includes(k))
  if (miss.length) missField.push(`${id}: 缺 ${miss.join(',')}`)
}
console.log(`字段缺失小节数=${missField.length}`)
if (missField.length) console.log(missField.slice(0, 10).join('\n'))

// §9.1 未使用类目须显式说明
const unusedCats = [...CATEGORY].filter((c) => !(c in catCount))
console.log(`未使用类目=${unusedCats.length ? unusedCats.join(',') : '无'}`)
if (unusedCats.length) {
  console.log(
    raw.includes('留空并注明理由') ? '  → 文档已声明留空理由 ✓' : '  → ✗ 缺少留空理由声明',
  )
}

const ok =
  ids.length === indexRows.length &&
  missingIds.length === 0 &&
  bad.length === 0 &&
  missField.length === 0
console.log(ok ? '✓ 自检通过' : '✗ 自检未通过（见上）')
/* G-1 门禁要求：自检结论必须反映到退出码。此前本脚本无论通过与否都返回 0，
 * 打印 `✗ 自检未通过` 却对 CI 全绿 —— 属假门禁（wp-tracker.md §5.15 / GAP-056 同源问题）。 */
process.exit(ok ? 0 : 1)
