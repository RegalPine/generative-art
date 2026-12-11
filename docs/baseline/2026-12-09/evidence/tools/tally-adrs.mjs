#!/usr/bin/env node
// F-6 ADR 结构校验器（M0 / T0-15）
//
// 校验计划 M0 计划 F-6 的原文要求：
//   「每份 ADR 含 ## Decision 且 ## Considered Options >= 2 项；
//     每份 ## References 指向 docs/baseline/<date>/ 的具体文件:行」
// 并叠加 GAQ-13-01 §4.3 十五段 + §5.2 状态词表检查。
//
// 用法：node docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs
// 退出码：0 = 全部通过；1 = 存在违规（违规明细必须打印，否则等于没校验）

import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, basename, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// 仓库根由脚本位置推导，避免 cwd 依赖：其余 6 个校验器已如此（`check-tracker.mjs:25`），
// 而本脚本原先用相对路径 → 从非仓库根执行会报「目录不存在 docs/adr」（exit 1，虽不致假绿灯，
// 但会让人误判 ADR 合规性）。G-1 一并修掉，见 wp-tracker.md §5.17。
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const ADR_DIR = join(REPO, 'docs/adr')
// ⚠ BASELINE **不是文件系统路径**，而是 ADR `References` 里必须出现的**字面 token**
// （相对仓库根的引用前缀，用于检查「引用指向 docs/baseline/<date>/ 的具体文件:行」）
// → 必须保持相对写法，改成绝对路径会让 16 份 ADR 全部误判 FAIL（G-1 实测踩到）。
const BASELINE = 'docs/baseline/2026-12-09/'

// GAQ-13-01 §4.3（docs/writing-block (99).md:220-267）的十五段标题
const SECTIONS = [
  '## Metadata',
  '## 1. Context',
  '## 2. Problem Statement',
  '## 3. Constraints',
  '## 4. Decision Drivers',
  '## 5. Considered Options',
  '## 6. Decision',
  '## 7. Rationale',
  '## 8. Consequences',
  '## 9. Compatibility Impact',
  '## 10. Migration Requirements',
  '## 11. Implementation Plan',
  '## 12. Verification Criteria',
  '## 13. Risks',
  '## 14. Review Conditions',
  '## 15. References',
]

// GAQ-13-01 §5.2 生命周期词表（本项目实际使用的子集）
const STATUS_WORDS = [
  'Proposed',
  'Accepted',
  'Implemented',
  'Deprecated',
  'Superseded',
  'Rejected',
  'Withdrawn',
  'Invalid',
  'Draft',
  'Needs Review',
  'Invalidated',
]

if (!existsSync(ADR_DIR)) {
  console.log(`FAIL: 目录不存在 ${ADR_DIR}`)
  process.exit(1)
}

const files = readdirSync(ADR_DIR)
  .filter((f) => /^ADR-IMP-\d{3}\.md$/.test(f))
  .sort()

const problems = []
const info = []
let okCount = 0

// 提取某小节正文：从该标题行之后到下一个以 "## " 开头的行为止
function sliceSection(text, heading) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => l.trim() === heading)
  if (start === -1) return null
  let end = lines.length
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^## /.test(lines[i])) {
      end = i
      break
    }
  }
  return lines.slice(start + 1, end).join('\n')
}

// 统计候选方案数：支持 "- **A. xxx" 与 "### Option A" 两种排版
function countOptions(body) {
  if (body === null) return 0
  const bullet = [...body.matchAll(/^\s*-\s+\*\*([A-Z])[\s.]/gm)].map((m) => m[1])
  const heading = [...body.matchAll(/^###\s+Option\s+([A-Z])\b/gm)].map((m) => m[1])
  return new Set([...bullet, ...heading]).size
}

// 带行号的路径引用，如 docs/baseline/2026-12-09/x.md:11 或 :70-95
function hasLineNumberedRef(text, prefix) {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp('`?' + escaped + '[^\\s`）)、，]*?:\\d+(?:-\\d+)?', 'm')
  return re.test(text)
}

for (const f of files) {
  const path = join(ADR_DIR, f)
  const text = readFileSync(path, 'utf8')
  const id = basename(f, '.md')
  const fileProblems = []

  // R1: 十五段齐全
  const missing = SECTIONS.filter((s) => !text.split('\n').some((l) => l.trim() === s))
  if (missing.length) fileProblems.push(`${id} 缺小节: ${missing.join(' / ')}`)

  // R2: Considered Options >= 2
  const nOpt = countOptions(sliceSection(text, '## 5. Considered Options'))
  if (nOpt < 2) fileProblems.push(`${id} Considered Options 仅 ${nOpt} 项（要求 >=2）`)

  // Decision 小节非空
  const dec = sliceSection(text, '## 6. Decision')
  if (dec === null || dec.trim().length < 20) fileProblems.push(`${id} ## 6. Decision 缺失或过短`)

  // R3: References 指向 docs/baseline/<date>/ 且带 :行号
  const refs = sliceSection(text, '## 15. References')
  if (refs === null) {
    fileProblems.push(`${id} 无 ## 15. References`)
  } else {
    if (!refs.includes(BASELINE)) {
      fileProblems.push(`${id} References 未引用 ${BASELINE}`)
    } else if (!hasLineNumberedRef(refs, BASELINE)) {
      fileProblems.push(`${id} References 含 ${BASELINE} 但缺 :行号`)
    }
    if (refs.trim().length < 40) fileProblems.push(`${id} References 过短`)
  }

  // R5: Status 词表
  const statusLine = text.split('\n').find((l) => /^-\s+Status:/.test(l))
  if (!statusLine) {
    fileProblems.push(`${id} 无 "- Status:" 行`)
  } else if (!STATUS_WORDS.some((w) => statusLine.includes(w))) {
    fileProblems.push(`${id} Status 取值不在 §5.2 词表: ${statusLine.trim().slice(0, 60)}`)
  }

  // R4: 源码行号引用（信息项，非计划硬要求，故不计违规）
  const hasSrcRef =
    /`?src\/[^\s`）)、，]*?:\d+/.test(refs ?? '') || /package\.json:\d+/.test(refs ?? '')

  if (fileProblems.length) {
    problems.push(...fileProblems)
  } else {
    okCount += 1
  }
  info.push(`${id}  options=${nOpt}  src行号引用=${hasSrcRef ? 'Y' : 'N'}`)
}

console.log('=== F-6 ADR 结构校验 ===')
console.log(`ADR 文件数=${files.length}（M0 交付 16：ADR-IMP-009..024；其后为 M1+ 续号）`)
console.log(`完全合规=${okCount}/${files.length}`)
console.log(`违规项数=${problems.length}`)
if (problems.length) {
  console.log('--- 违规明细 ---')
  console.log(problems.join('\n'))
}
console.log('--- 逐份明细 ---')
console.log(info.join('\n'))

// 编号连续性检查
// ⚠ 上界原先**硬编码为 024**（= M0 交付集），后果是 M0 之后新增的任何 ADR 都被判
// 「编号不连续」→ RESULT: FAIL —— 等于用校验器把 ADR 集永久冻结在 M0，续号必须同时改校验器。
// 现改为按实际最大编号推导区间：**缺口检测能力不变**（009..max 少一个号照样 NO），
// 只是不再拒绝合法续号。触发批次见 ADR-IMP-025 §8。
const nums = files.map((f) => Number(f.match(/ADR-IMP-(\d{3})/)[1])).sort((a, b) => a - b)
const max = nums.length > 0 ? nums[nums.length - 1] : 8
const expect = []
for (let n = 9; n <= max; n += 1) expect.push(n)
const same = nums.length === expect.length && nums.every((v, i) => v === expect[i])
console.log(
  `编号连续 009..${String(max).padStart(3, '0')} = ${same ? 'YES' : 'NO -> ' + nums.join(',')}`,
)
console.log(problems.length === 0 && same ? 'RESULT: PASS' : 'RESULT: FAIL')
process.exit(problems.length === 0 && same ? 0 : 1)
