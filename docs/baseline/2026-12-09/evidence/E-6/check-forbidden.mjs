#!/usr/bin/env node
/**
 * F-1 校验器 —— M0 禁止优化清单的结构完整性 + 代码侧不变式
 *
 * 为什么需要脚本而不只是文档：计划 :357 要求清单「写入 Backlog 顶部并评审确认」，
 * 但「评审确认」发生在 G-2。在此之前，清单本身若缺项、引用的 GAP 悬空、或 M0 提交
 * 里其实偷偷做了被禁优化，光靠 README 措辞是查不出来的。F-6 期间已验证过一次教训：
 * **门禁必须打印违规明细，否则等于新造一个靠人工承诺的门禁。**
 *
 * 用法：node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs
 * 退出码：0 = PASS，1 = FAIL（并逐条打印明细）
 */
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../../../../..')
const BACKLOG = path.join(ROOT, 'docs/registers/migration-backlog.md')
const GAPS = path.join(ROOT, 'docs/registers/architecture-gaps.md')
const BASE = '5b35032' // origin/main，M0 起点

const fails = []
const info = []
const fail = (msg) => fails.push(msg)

/* ---------- 1. 结构完整性：§1.1 表格 ---------- */
const backlog = readFileSync(BACKLOG, 'utf8')
const gapText = readFileSync(GAPS, 'utf8')
const knownGaps = new Set([...gapText.matchAll(/^#### (GAP-\d{3})/gm)].map((m) => m[1]))

const sec = backlog.split(/^### 1\.1 /m)[1]
if (!sec) fail('未找到 §1.1 小节 —— F-1 清单必须位于 Backlog 顶部（计划 :357）')

const rows = (sec || '')
  .split('\n')
  // 允许列填充：prettier 会把 `| 1 |` 格式化为 `|  1 |`，匹配必须与排版无关
  .filter((l) => /^\|\s*\d+\s*\|/.test(l))
if (rows.length !== 15) {
  fail(`F-1 清单行数为 ${rows.length}，计划 :358 原文逐条计数为 15`)
}

rows.forEach((line) => {
  const c = line
    .split('|')
    .slice(1, -1)
    .map((s) => s.trim())
  const [no, item, pre, gaps, unlock] = c
  if (c.length !== 6) {
    fail(`第 ${no} 行列数为 ${c.length}，期望 6（#/禁止项/前置/关联GAP/解禁阶段/M0实测）`)
    return
  }
  if (!pre) fail(`#${no} ${item} 缺「依赖的架构前置」`)
  if (!unlock) fail(`#${no} ${item} 缺「最早解禁阶段」`)
  if (!gaps) {
    fail(`#${no} ${item} 缺「关联 GAP」`)
  } else {
    for (const g of gaps.match(/GAP-\d{3}/g) || []) {
      if (!knownGaps.has(g)) fail(`#${no} ${item} 引用了不存在的 ${g}`)
    }
  }
})

/* ---------- 2. 代码侧不变式：M0 新增行不得出现被禁优化的实现 ---------- */
// 只查「实现特征」，不查属性名/文案 —— 后者在基准 harness 里合法出现（见 §1.3 判定表）。
const IMPL_PATTERNS = [
  ['Float32Array 几何缓冲', /\bnew Float32Array\b/],
  ['Path2D 复用', /\bnew Path2D\b/],
  ['structuredClone 传 Scene', /\bstructuredClone\s*\(/],
  ['createImageBitmap 预渲染 sprite', /\bcreateImageBitmap\s*\(/],
  ['dirty-rect', /\b(dirtyRect|dirty_rect|dirtyRegions)\b/],
  ['合批/实例化', /\b(batchDraw|drawInstanced|instancing|instanceCount)\b/],
  ['OffscreenCanvas 新建（非既有导出）', /\bnew OffscreenCanvas\s*\(/],
  ['glow sprite 图集替换 shadowBlur', /\bglowSprite\b/i],
]

/* 逐 commit 扫描新增行，**跳过纯格式化 commit**。
 *
 * 为什么不能再用 `git diff BASE..HEAD`：B-6 的 `style: apply prettier` commit 把
 * 既有代码行重新排版，这些行在累积 diff 里全部变成 `+` 行 → 被禁实现的正则会命中
 * **从未被改动过的既有实现**（实测 2 条假阳性，`src/renderer/webgl/gradient.ts` 的
 * `new Float32Array`）。跳过依据取 `.git-blame-ignore-revs`（其收录规则本身要求
 * 「等价性由脚本证明的纯格式 commit」），并要求 subject 以 `style:` 开头 —— 双条件，
 * 避免该文件被误用成「让门禁闭嘴」的开关。 */
const IGNORE_FILE = path.join(ROOT, '.git-blame-ignore-revs')
let formatRevs = new Set()
try {
  formatRevs = new Set(
    readFileSync(IGNORE_FILE, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^[0-9a-f]{40}$/.test(l)),
  )
} catch {
  info.push('ℹ 无 .git-blame-ignore-revs（未跳过任何 commit，全部按新增扫描）')
}

const log = execFileSync('git', ['log', '--reverse', '--format=%H\t%s', `${BASE}..HEAD`], {
  cwd: ROOT,
  encoding: 'utf8',
})
let file = ''
const hits = []
const skipped = []
for (const line of log.split('\n').filter(Boolean)) {
  const [sha, subject] = line.split('\t')
  if (formatRevs.has(sha)) {
    if (!subject.startsWith('style: ')) {
      fail(`.git-blame-ignore-revs 收录了非 style: commit ${sha.slice(0, 7)}「${subject}」`)
    } else {
      skipped.push(`${sha.slice(0, 7)} ${subject}`)
      continue
    }
  }
  let diff = ''
  try {
    diff = execFileSync('git', ['show', '-U0', '--format=medium', sha, '--', 'src'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch (e) {
    fail(`git show ${sha.slice(0, 7)} 执行失败：${e.message}`)
    continue
  }
  for (const l of diff.split('\n')) {
    const f = /^\+\+\+ b\/(.*)$/.exec(l)
    if (f) {
      file = f[1]
      continue
    }
    if (!l.startsWith('+') || l.startsWith('+++')) continue
    for (const [name, re] of IMPL_PATTERNS) {
      if (re.test(l)) hits.push({ name, file, text: l.slice(1, 120).trim() })
    }
  }
}

// 非生产代码白名单：基准 harness 与导出快照属于「测量既有行为」，见 §1.3 判定表
const NON_PROD = /(^|\/)src\/benchmarks\/|\.test\.ts$|snapshot/

const implHits = hits.filter((h) => !NON_PROD.test(h.file))
const inertHits = hits.filter((h) => NON_PROD.test(h.file))

if (implHits.length) {
  for (const h of implHits) fail(`生产路径新增被禁实现 [${h.name}] ${h.file}: ${h.text}`)
}
inertHits.forEach((h) => info.push(`非生产代码命中（已判定为测量/快照）[${h.name}] ${h.file}`))

/* ---------- 3. 结果 ---------- */
for (const m of info) console.log(`  ℹ ${m}`)
console.log(`F-1 清单行数=${rows.length}（期望 15）`)
console.log(`被禁实现关键词命中：生产路径=${implHits.length} 测量/快照=${inertHits.length}`)
console.log(
  `已跳过的纯格式化 commit=${skipped.length}${skipped.length ? '：' + skipped.join('；') : ''}`,
)
console.log(`引用的 GAP id 悬空数=${fails.filter((f) => /不存在的 GAP/.test(f)).length}`)

if (fails.length) {
  console.log(`\n违规明细（${fails.length} 条）：`)
  fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`))
  console.log('\nRESULT: FAIL')
  process.exit(1)
}
console.log('\nRESULT: PASS')
