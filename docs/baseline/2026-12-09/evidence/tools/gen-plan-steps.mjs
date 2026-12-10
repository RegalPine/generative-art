#!/usr/bin/env node
/**
 * F-5 步骤快照生成器（M0-12 / T0-16）—— 生成 check-tracker.mjs 依赖的派生证据。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/gen-plan-steps.mjs "<M0 执行计划绝对路径>"
 * 产出：docs/baseline/2026-12-09/evidence/F-5/derived/m0-plan-steps.json
 *
 * ⚠ 前置事实（本批实测，登记于 wp-tracker.md §5.9）：**M0 执行计划不在 git 仓库内**。
 *   A-1「计划纳入版本管理」入库的是 `docs/IMPLEMENTATION_PLAN.md`（= GAQ-12-PLAN-01，
 *   含 §6.3 WP 表与 §19 任务表），而 `A-0…G-2` 的 39 个可执行步骤只存在于执行计划本身。
 *   因此本脚本必须显式接收计划路径参数；无参运行时若默认路径不存在即 **硬失败（exit 2）**，
 *   绝不退化为「用仓库内 PLAN 猜步骤」——那会伪造覆盖性结论。
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import url from 'node:url'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const OUT = path.join(REPO, 'docs/baseline/2026-12-09/evidence/F-5/derived/m0-plan-steps.json')
const DEFAULT_SRC =
  '/Users/wangqingsong/Library/Application Support/Qoder/SharedClientCache/cache/plans/M0_基线与治理落地_ddc79c38.md'

const src = process.argv[2] || DEFAULT_SRC
if (!fs.existsSync(src)) {
  console.error(`BLOCKED: 找不到 M0 执行计划 → ${src}`)
  console.error('用法：node gen-plan-steps.mjs "<计划绝对路径>"')
  console.error('不得改用仓库内 IMPLEMENTATION_PLAN.md 代替（步骤编号体系不同源）。')
  process.exit(2)
}

const raw = fs.readFileSync(src, 'utf8')
const lines = raw.split('\n')
const steps = []
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^### ([A-G]-\d+)(.*)$/)
  if (!m) continue
  const title = m[2]
    .replace(/^（[^）]*）/, '')
    .replace(/^[\s—-]+/, '')
    .replace(/\s*——\s*$/, '')
    .trim()
  steps.push({ id: m[1], planLine: i + 1, title })
}

if (steps.length !== 39) {
  console.error(`WARN: 步骤数 = ${steps.length}，与既有快照（39）不一致 → 计划可能被改动`)
}

const out = {
  generatedBy: 'docs/baseline/2026-12-09/evidence/tools/gen-plan-steps.mjs',
  generatedAt: '2026-12-10',
  sourcePath: src,
  sourceInRepository: false,
  sourceSha256: crypto.createHash('sha256').update(raw, 'utf8').digest('hex'),
  sourceLineCount: raw.endsWith('\n') ? lines.length - 1 : lines.length,
  stepCount: steps.length,
  steps,
  note: '本清单是从**仓库外**的 M0 执行计划冻结出来的派生快照；计划原文不在 git 内（A-1 入库的是 docs/IMPLEMENTATION_PLAN.md = GAQ-12-PLAN-01，非本执行计划），故 check-tracker.mjs 只能以本快照为步骤权威源，见 wp-tracker.md §5.9。',
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8')
console.log(`✓ 写入 ${path.relative(REPO, OUT)}`)
console.log(
  `  stepCount=${out.stepCount} sha256=${out.sourceSha256.slice(0, 16)}… lines=${out.sourceLineCount}`,
)
