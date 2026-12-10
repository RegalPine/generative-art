#!/usr/bin/env node
/**
 * F-5 WP 追踪表自检器（M0-12 / T0-16）—— 落地 ADR-IMP-020 **V1** 与 **MR1**。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs
 * 依据：ADR-IMP-020 §10 MR1（表头固定 8 列）、§12 V1（14 行 + 步骤列非空 + 无孤儿步骤）、
 *       派生快照 evidence/F-5/derived/m0-plan-steps.json（39 个计划步骤，源文件在仓库外）。
 *
 * 校验项：
 * 1. §1 表头逐字等于 MR1 规定的 8 列；
 * 2. §1 数据行恰好 14 行，ID = M0-01…M0-14 连续无重号；
 * 3. 每行「M0 计划步骤」列非空且不含占位符 `—`；
 * 4. §1 引用的步骤 token 展开后全部 ∈ 派生快照的 39 步（无幽灵步骤）；
 * 5. 39 步全部被 §1 覆盖（无孤儿步骤）—— V1 的实质判据；
 * 6. §1 状态列取值落在本文件自定义词表内；
 * 7. §2.1 的 T0-01…T0-18 行存在且编号唯一（PLAN §19 原生任务不漏项）。
 *
 * 退出码：0 = 全部通过；1 = 任一校验失败（供 G-1 CI 直接消费）。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const TRACKER = path.join(REPO, 'docs/governance/wp-tracker.md')
const SNAPSHOT = path.join(REPO, 'docs/baseline/2026-12-09/evidence/F-5/derived/m0-plan-steps.json')

/** MR1 规定的表头，逐字比对（`docs/adr/ADR-IMP-020.md:148-149`） */
const MR1_HEADER = [
  'WP ID',
  '标题',
  '优先级',
  '规模',
  '依赖',
  'M0 计划步骤(A-1..G-2)',
  'T0-NN',
  '状态',
]

/** wp-tracker.md 头部自定义的状态词表 */
const STATUS = new Set(['done', 'partial', 'blocked', 'pending', 'n/a'])

const fails = []
const note = (m) => fails.push(m)

if (!fs.existsSync(TRACKER)) {
  console.error(`FAIL: 追踪表不存在 → ${TRACKER}`)
  process.exit(1)
}
if (!fs.existsSync(SNAPSHOT)) {
  console.error(`FAIL: 步骤快照不存在 → ${SNAPSHOT}（先跑 gen-plan-steps.mjs）`)
  process.exit(1)
}

const lines = fs.readFileSync(TRACKER, 'utf8').split('\n')
const { steps: planSteps, stepCount } = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'))
const planIds = planSteps.map((s) => s.id)

// ---- 取 §1 的第一张表（紧跟 `## 1.` 之后的行） ----
const h1 = lines.findIndex((l) => /^## 1\./.test(l))
if (h1 < 0) {
  console.error('FAIL: wp-tracker.md 无 `## 1.` 小节')
  process.exit(1)
}
const rows = []
let header = null
for (let i = h1 + 1; i < lines.length; i++) {
  const l = lines[i]
  if (header === null) {
    if (l.startsWith('| WP ID')) {
      header = l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim())
    }
    continue
  }
  if (!l.startsWith('|')) {
    if (rows.length) break
    if (/^\| -+/.test(l) || /^\|\s*-+/.test(l)) continue
    break
  }
  if (/^\|\s*-+\s*\|/.test(l)) continue
  const cells = l
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())
  if (cells.length !== MR1_HEADER.length) {
    note(`§1 第 ${rows.length + 1} 行列数 = ${cells.length}，应为 8`)
    continue
  }
  rows.push(cells)
}

// ---- 1. 表头 ----
if (!header) note('§1 未找到以 `| WP ID` 开头的表头')
else if (header.join('|') !== MR1_HEADER.join('|'))
  note(
    `§1 表头不符 MR1：\n     实际 [${header.join(' | ')}]\n     要求 [${MR1_HEADER.join(' | ')}]`,
  )

// ---- 2. 14 行 + 编号连续 ----
const expected = Array.from({ length: 14 }, (_, i) => `M0-${String(i + 1).padStart(2, '0')}`)
const got = rows.map((r) => r[0])
if (rows.length !== 14) note(`§1 数据行数 = ${rows.length}，应为 14`)
const missing = expected.filter((id) => !got.includes(id))
const extra = got.filter((id) => !expected.includes(id))
if (missing.length) note(`§1 缺 WP 行：${missing.join(', ')}`)
if (extra.length) note(`§1 出现词表外 WP ID：${extra.join(', ')}`)
if (new Set(got).size !== got.length) note('§1 存在重复 WP ID')

// ---- 3./4./5. 步骤列 ----
/** 把 `D-1～D-6`、`F-6`、`B-3(提交1)` 之类的 cell 展开成步骤 ID 集合 */
function expandSteps(cell) {
  const out = new Set()
  const normalized = cell.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '')
  for (const part of normalized.split(/[、,;]/)) {
    const t = part.trim()
    const rng = t.match(/^([A-G])-(\d+)\s*[～~]\s*([A-G])?-?(\d+)$/)
    if (rng && rng[1] === (rng[3] || rng[1])) {
      const a = Number(rng[2])
      const b = Number(rng[4])
      for (let n = a; n <= b; n++) out.add(`${rng[1]}-${n}`)
      continue
    }
    const one = t.match(/^([A-G]-\d+)/)
    if (one) out.add(one[1])
  }
  return out
}

const covered = new Set()
rows.forEach((r, idx) => {
  const cell = r[5]
  if (!cell || cell === '—') note(`§1 ${r[0]}（第 ${idx + 1} 行）「M0 计划步骤」列为空/占位`)
  for (const s of expandSteps(cell)) {
    covered.add(s)
    if (!planIds.includes(s)) note(`§1 ${r[0]} 引用了计划中不存在的步骤 ${s}`)
  }
  if (!STATUS.has(r[7])) note(`§1 ${r[0]} 状态 "${r[7]}" 不在词表 {${[...STATUS].join(', ')}}`)
})
const orphans = planIds.filter((id) => !covered.has(id))
if (orphans.length) note(`无主步骤（V1 不通过）：${orphans.join(', ')}`)

// ---- 7. §2.1 T0-01…T0-18 ----
const t21 = lines.findIndex((l) => /^### 2\.1/.test(l))
const t22 = lines.findIndex((l) => /^### 2\.2/.test(l))
const tIds = []
if (t21 < 0) note('未找到 `### 2.1` 小节')
else
  for (const l of lines.slice(t21 + 1, t22 > t21 ? t22 : lines.length)) {
    const m = l.match(/^\|\s*(T0-\d+)\s*\|/)
    if (m) tIds.push(m[1])
  }
const wantT0 = Array.from({ length: 18 }, (_, i) => `T0-${String(i + 1).padStart(2, '0')}`)
const missT0 = wantT0.filter((id) => !tIds.includes(id))
if (missT0.length) note(`§2.1 缺 PLAN §19 原生任务：${missT0.join(', ')}`)
if (new Set(tIds).size !== tIds.length) note(`§2.1 存在重复 T0 编号`)

// ---- 输出 ----
console.log(
  `快照步骤数 = ${stepCount}（源 sha256 前缀 ${JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')).sourceSha256.slice(0, 12)}）`,
)
console.log(
  `§1 行数 = ${rows.length}｜被引用步骤数 = ${covered.size}｜无主步骤 = ${orphans.length}`,
)
console.log(`§2.1 T0 行数 = ${tIds.length}`)
if (fails.length) {
  console.log(`\n✗ check-tracker FAIL（${fails.length} 项）：`)
  fails.forEach((f) => console.log(`  - ${f}`))
  process.exit(1)
}
console.log('\n✓ check-tracker PASS：MR1 表头逐字合规，14 WP 行、39 步骤全覆盖、无幽灵/无主步骤')
