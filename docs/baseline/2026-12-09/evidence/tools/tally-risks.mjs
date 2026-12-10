#!/usr/bin/env node
// E-5 Risk Register 自检器（M0-11）。
//
// 重跑：node docs/baseline/2026-12-09/evidence/tools/tally-risks.mjs
// 作用：校验 docs/registers/risks.md 的结构完整性、词表合规性与评分复算，
//       并输出 §1 底部与 §3 表格引用的分布数字（避免手写估算出错）。
//
// 校验项：
// 1. §1 索引表行数 = 「#### RSK-IMP-」小节数；
// 2. ID 连续无缺号（RSK-IMP-001 … 023）；
// 3. category / responseStrategy / status 落在 GAQ-12-04 §3.2 词表内；
// 4. inherentRiskScore = probability x impact 逐条复算（依据同规范 :1496 决策）；
// 5. 按 §0.2 阈值推导等级，与 PLAN 声明等级比对，输出不一致清单（期望恰为 5 处）。

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const DOC = path.join(REPO, 'docs/registers/risks.md')
const raw = fs.readFileSync(DOC, 'utf8')

const CATEGORY = new Set([
  'architecture',
  'technical',
  'domain',
  'integration',
  'performance',
  'reliability',
  'resource',
  'security',
  'compatibility',
  'dependency',
  'quality',
  'delivery',
  'scope',
  'capacity',
])
const STRATEGY = new Set(['avoid', 'mitigate', 'transfer', 'accept'])
const STATUS = new Set([
  'identified',
  'assessed',
  'treating',
  'monitoring',
  'escalated',
  'closed',
  'occurred',
])
const LEVEL = new Set(['Critical', 'High', 'Medium', 'Low'])
// 概率/影响文字 -> 数值（§0.2：低=1 中=3 高=5）
const SCALE = { 低: 1, 中: 3, 高: 5 }
// 分数 -> 推导等级（§0.2 阈值）
const derive = (n) => (n >= 25 ? 'Critical' : n >= 15 ? 'High' : n >= 9 ? 'Medium' : 'Low')

const ids = [...raw.matchAll(/^#### (RSK-IMP-\d{3})/gm)].map((m) => m[1])
const indexRows = raw
  .split('## 1. 索引表')[1]
  .split('## 2.')[0]
  .split('\n')
  .filter((l) => /^\| RSK-IMP-\d{3} \|/.test(l))

console.log(`小节数=${ids.length} 索引行数=${indexRows.length}`)

const nums = ids.map((i) => Number(i.slice(8)))
const missingIds = []
for (let n = 1; n <= Math.max(...nums); n++)
  if (!nums.includes(n)) missingIds.push(`RSK-IMP-${String(n).padStart(3, '0')}`)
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
const deviations = []
const catCount = {}
const stCount = {}
const lvCount = {}
for (const r of indexRows) {
  const c = cells(r)
  const [id, , cat, prob, imp, score, declared, strategy, stRaw] = c
  const st = stRaw.replace(/\*\*/g, '')
  const pWord = prob.replace(/\d.*/, '').trim()
  const iWord = imp.replace(/\d.*/, '').trim()
  const p = SCALE[pWord]
  const i = SCALE[iWord]
  if (p === undefined) bad.push(`${id} 概率词非法: ${prob}`)
  if (i === undefined) bad.push(`${id} 影响词非法: ${imp}`)
  if (!CATEGORY.has(cat)) bad.push(`${id} 类别非法: ${cat}`)
  if (!STRATEGY.has(strategy)) bad.push(`${id} 策略非法: ${strategy}`)
  if (!STATUS.has(st)) bad.push(`${id} 状态非法: ${st}`)
  if (!LEVEL.has(declared)) bad.push(`${id} 声明等级非法: ${declared}`)
  if (p && i) {
    const derivedScore = p * i
    if (Number(score) !== derivedScore) bad.push(`${id} 分数不符: 表=${score} 算=${derivedScore}`)
    const derivedLevel = derive(derivedScore)
    if (derivedLevel !== declared)
      deviations.push(
        `${id} ${pWord}/${iWord}=${derivedScore} 推导 ${derivedLevel} ≠ 声明 ${declared}`,
      )
  }
  catCount[cat] = (catCount[cat] ?? 0) + 1
  stCount[st] = (stCount[st] ?? 0) + 1
  lvCount[declared] = (lvCount[declared] ?? 0) + 1
}
console.log('类别分布:', JSON.stringify(catCount))
console.log('声明等级分布:', JSON.stringify(lvCount))
console.log('状态分布:', JSON.stringify(stCount))
console.log(`声明与推导等级不一致=${deviations.length} 处`)
if (deviations.length) console.log(deviations.join('\n'))

// 小节字段完整性（RiskRecord 必填键）
const REQUIRED = [
  'category:',
  'probability:',
  'impact:',
  'inherentRiskScore:',
  'status:',
  'phaseIds:',
  'workPackageIds:',
  'affectedComponents:',
  'responseStrategy:',
  'mitigationActions:',
  'contingencyActions:',
  'triggerConditions:',
  'monitoringIndicators:',
  'evidenceIds:',
  'owner:',
  'description:',
]
const sections = raw.split(/^#### /m).slice(1)
const missField = []
for (const s of sections) {
  const id = s.slice(0, 11)
  const body = s
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .join('\n')
  const miss = REQUIRED.filter((k) => !body.includes(k))
  if (miss.length) missField.push(`${id}: 缺 ${miss.join(',')}`)
}
console.log(`字段缺失小节数=${missField.length}`)
if (missField.length) console.log(missField.slice(0, 10).join('\n'))

const ok =
  ids.length === indexRows.length &&
  missingIds.length === 0 &&
  bad.length === 0 &&
  missField.length === 0
console.log(ok ? '✓ 自检通过' : '✗ 自检未通过（见上）')
/* G-1 门禁要求：自检结论必须反映到退出码。此前本脚本无论通过与否都返回 0，
 * 打印 `✗ 自检未通过` 却对 CI 全绿 —— 属假门禁（wp-tracker.md §5.15 / GAP-056 同源问题）。 */
process.exit(ok ? 0 : 1)
