#!/usr/bin/env node
/**
 * G-1 门禁步骤之一 —— `package.json#exports` 声明 × `dist/` 实际产物 的一致性校验。
 *
 * 来源：计划 A-6 要求「导出声明与产物核对表」，B-1 移除幽灵 `./styles.css` 后
 * `05-build-report.md:96` 明确记为「**未创建** 校验脚本，留给 G-1 固化进 CI」。
 * 本文件即该欠账的兑现。放在 `evidence/tools/` 而非新建 `scripts/`，是为了与其它
 * 治理校验器同一入口、避免双份漂移（`05-build-report.md:96` 的同一理由）。
 *
 * 用法：node docs/baseline/2026-12-09/evidence/tools/check-exports-artifacts.mjs
 *       （需先 `npm run build`，dist/ 必须存在）
 * 退出码：0 = 一致；1 = 存在声明/产物漂移（逐条打印明细）；2 = 环境不满足（无 dist/）
 *
 * 检查项（全部来自 A-6/B-1/B-2 的一手结论，不引入新口径）：
 *   1. `exports` 每条解析路径必须在 dist/ 存在且非空 —— 幽灵声明（指向不存在的文件）
 *      会让 `npm pack` 消费者 404，属 GAQ-12-03 §9.3 的不可接受风险；
 *   2. `sideEffects` 里指向 `./dist/**` 的条目必须存在（B-1 的连带幽灵引用）；
 *   3. 规范入口文件集（index/auto 的 js·cjs·d.ts·d.cts）必须**既存在又被声明**，
 *      反向漏声明同样致命（消费者拿不到 `./auto` 的运行时）；
 *      分块文件（如 `auto-T10vRhP0.d.ts`）与 `.map` 允许不出现在 exports 中；
 *   4. `./auto` 入口不得是空壳 —— B-2 把 `src/auto.ts` 改为 re-export `autoInit` 后，
 *      `dist/auto.js` 从 66 B 空模块变为 ~112 KB 真实实现（`08-b2-c2-auto-entry-report.md`）。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const DIST = path.join(ROOT, 'dist')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))

if (!fs.existsSync(DIST)) {
  console.error('✗ 未找到 dist/ —— 请先 `npm run build`（本校验器比对的是发布产物）')
  process.exit(2)
}

const fails = []
const notes = []
const lines = []

/** 递归收集 exports 里的全部字符串路径（含 import/require/types/default 等任意嵌套 condition） */
function collect(node, subpath, out) {
  if (typeof node === 'string') {
    out.push({ subpath, target: node })
  } else if (node && typeof node === 'object') {
    for (const [cond, v] of Object.entries(node)) collect(v, `${subpath}#${cond}`, out)
  }
}

const declared = []
for (const [subpath, spec] of Object.entries(pkg.exports || {})) {
  collect(spec, subpath, declared)
}

/* ---- 1. 声明 → 产物 ---- */
for (const { subpath, target } of declared) {
  if (!target.startsWith('./dist/')) {
    fails.push(`exports["${subpath}"] 指向非 dist 路径「${target}」—— 发布包内不可解析`)
    continue
  }
  const abs = path.join(ROOT, target)
  if (!fs.existsSync(abs)) {
    fails.push(`exports["${subpath}"] → ${target} **不存在**（幽灵声明，消费者 404）`)
    continue
  }
  const size = fs.statSync(abs).size
  if (size === 0) fails.push(`exports["${subpath}"] → ${target} 为空文件（0 B）`)
  lines.push(`✓ ${subpath.padEnd(22)} ${target.padEnd(22)} ${String(size).padStart(7)} B`)
}

/* ---- 2. sideEffects 中的 dist 条目 ---- */
for (const se of [].concat(pkg.sideEffects || [])) {
  if (typeof se !== 'string' || !se.startsWith('./dist/')) continue
  if (!fs.existsSync(path.join(ROOT, se))) {
    fails.push(`sideEffects 含不存在的产物「${se}」（B-1 同类幽灵引用）`)
  } else {
    lines.push(`✓ sideEffects      ${se}`)
  }
}

/* ---- 3. 规范入口文件集：存在 ⟺ 被声明 ---- */
const canonical = [
  'index.js',
  'index.cjs',
  'index.d.ts',
  'index.d.cts',
  'auto.js',
  'auto.cjs',
  'auto.d.ts',
  'auto.d.cts',
]
const declaredNames = new Set(declared.map((d) => path.basename(d.target)))
for (const f of canonical) {
  const abs = path.join(DIST, f)
  const exists = fs.existsSync(abs)
  if (!exists) {
    fails.push(`规范入口产物 dist/${f} 缺失（构建配置或 exports 声明被改动）`)
    continue
  }
  if (!declaredNames.has(f)) fails.push(`dist/${f} 存在但未被 exports 声明（反向漂移）`)
}
/* 类型入口按 exports 的 `types` condition 逐一核对，避免把 d.cts 误当 d.ts */
for (const { subpath, target } of declared) {
  if (!subpath.endsWith('#types')) continue
  const f = path.basename(target)
  if (!/\.(d\.ts|d\.cts|d\.mts)$/.test(f)) {
    fails.push(`exports["${subpath}"] 的 types 目标「${f}」不是 .d.* 声明文件`)
  }
}

/* ---- 4. ./auto 入口非空壳（B-2 契约） ---- */
const autoJs = path.join(DIST, 'auto.js')
if (fs.existsSync(autoJs)) {
  const text = fs.readFileSync(autoJs, 'utf8')
  const size = fs.statSync(autoJs).size
  if (size < 1024) fails.push(`dist/auto.js 仅 ${size} B —— 疑似回到 B-2 之前的空模块`)
  if (!/autoInit/.test(text))
    fails.push('dist/auto.js 不含 autoInit —— ./auto 运行时入口契约被破坏')
  else notes.push(`ℹ dist/auto.js ${size} B 且含 autoInit（B-2 re-export 契约成立）`)
}

lines.sort()
console.log(lines.join('\n'))
for (const n of notes) console.log(n)
console.log(
  `\nexports 解析路径=${declared.length} 条（subpath=${Object.keys(pkg.exports || {}).length} 个）｜` +
    `dist 产物=${fs.readdirSync(DIST).length} 个`,
)

if (fails.length) {
  console.log(`\n✗ exports × 产物一致性 FAIL（${fails.length} 条）`)
  for (const f of fails) console.log(`  - ${f}`)
  process.exit(1)
}
console.log('✓ exports × 产物一致性 PASS：声明与发布产物逐条对齐，无幽灵、无漏声明')
