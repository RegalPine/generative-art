#!/usr/bin/env node
/**
 * B-6 格式化等价性校验器（M0-05）。
 *
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/check-ast-equivalence.mjs [ref]
 *       ref 默认 HEAD，比较「ref 版本」与「工作区版本」的 AST 结构签名。
 *
 * 目的：证明 `npm run format` 只改动空白与注释，**AST 完全未变** ⇒ 零逻辑变更。
 *
 * 为什么不用 `git diff -w` 或 token 流：
 *   - prettier 配置为 `semi: false` + `trailingComma: "all"`，会 **增删分号与尾逗号**；
 *     它们是真实 token，`-w` 与朴素 token 比对都会误判为「有改动」。
 *   - 分号/尾逗号在语法上是可选噪声，AST 层面不产生节点差异 —— 故用 AST 比对才既严格又可行。
 *
 * 两处 **显式且如实声明** 的归一化（本批实测 prettier 确实会改，但均不改变语义）：
 *   1. 冗余括号节点 **脱壳不计**：`ParenthesizedExpression`（值位置）与 `ParenthesizedType`
 *      （类型位置）。prettier 会按运算符优先级增删冗余括号，实测 8 个文件受影响，例：
 *      `usage ?? (GPUBufferUsage.UNIFORM | …)` 去括号、`(await response.json()) as T` 加括号、
 *      `(typeof SEMANTIC_ATTRS)[number]` 加类型括号。去/加的都是语法上本就冗余的括号。
 *   2. `EmptyStatement` 节点 **不计**：`semi: false` 下 prettier 会在「上一行以 `)` 结尾、
 *      本行以 `(` 开头」处插入保护性 `;`（实测全仓仅 **1** 处，`src/adapter/web-component/index.ts:152`
 *      的 `;(config as Record<string, number>)[attr] = …`）。空语句按定义是 no-op。
 *   3. 数字字面量按 **数值** 比较（`String(Number(text))`）：prettier 会去掉小数末尾多余的 0
 *      （实测 `0.7936177850` → `0.793617785`、`0.20` → `0.2`），数值不变。
 *   除上述三类外任何 kind / 标识符 / 字符串 / 运算符 / 层级差异都会 FAIL。
 *
 * 做法：`ts.createSourceFile` 解析两侧源码，用 `ts.forEachChild` 递归生成
 *      「SyntaxKind 名 + token 文本」的结构签名；`forEachChild` 天然跳过 trivia
 *      （空白、注释、JSDoc），因此注释改写/移动不会影响签名，而任何标识符、
 *      字面量、运算符、节点层级的变化都会被抓出。
 *
 * 退出码：0 = 所有改动文件 AST 签名一致；1 = 存在差异（格式化 commit 不得入库）。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const require = createRequire(import.meta.url)
const ts = require(path.join(REPO, 'node_modules/typescript/lib/typescript.js'))
const ref = process.argv[2] || 'HEAD'

/** 生成结构签名（字符串数组，便于逐位比对与定位差异） */
function signature(text, file, stats) {
  stats ||= { parensSkipped: 0, numbersNormalized: 0, emptyStatements: 0 }
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const out = []
  const walk = (node) => {
    // 归一化 1：冗余括号脱壳（值位置 + 类型位置；不产出节点，仅继续遍历其子节点）
    if (
      node.kind === ts.SyntaxKind.ParenthesizedExpression ||
      node.kind === ts.SyntaxKind.ParenthesizedType ||
      node.kind === ts.SyntaxKind.EmptyStatement
    ) {
      stats.parensSkipped++
      if (node.kind === ts.SyntaxKind.EmptyStatement) stats.emptyStatements++
      ts.forEachChild(node, walk)
      return
    }
    out.push(ts.SyntaxKind[node.kind] ?? String(node.kind))
    if (ts.isToken(node) && !ts.isTrivia(node)) {
      const text = node.getText(sf)
      const norm = node.kind === ts.SyntaxKind.NumericLiteral ? String(Number(text)) : text
      if (norm !== text) stats.numbersNormalized++
      out.push('#' + norm)
    }
    ts.forEachChild(node, walk)
  }
  // 顶层声明的顺序即源码顺序，逐节点递归
  for (const st of sf.statements) walk(st)
  return out
}

const changed = execFileSync('git', ['diff', '--name-only', ref, '--', 'src'], {
  cwd: REPO,
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => f.endsWith('.ts'))

if (!changed.length) {
  console.log(`无 src/**/*.ts 相对 ${ref} 的改动 → 无需校验`)
  process.exit(0)
}

const diffs = []
let nodes = 0
let parenDelta = 0
let emptyDelta = 0
let numberEdits = 0
for (const f of changed) {
  const before = execFileSync('git', ['show', `${ref}:${f}`], { cwd: REPO, encoding: 'utf8' })
  const after = fs.readFileSync(path.join(REPO, f), 'utf8')
  const sa = { parensSkipped: 0, numbersNormalized: 0, emptyStatements: 0 }
  const sb = { parensSkipped: 0, numbersNormalized: 0, emptyStatements: 0 }
  const a = signature(before, f, sa)
  const b = signature(after, f, sb)
  parenDelta += sb.parensSkipped - sa.parensSkipped
  emptyDelta += sb.emptyStatements - sa.emptyStatements
  numberEdits += sb.numbersNormalized
  nodes += a.length
  if (a.length !== b.length) {
    diffs.push(`${f}: 签名长度 ${a.length} → ${b.length}（节点数变化）`)
    continue
  }
  const i = a.findIndex((v, k) => v !== b[k])
  if (i >= 0) {
    diffs.push(
      `${f}: 第 ${i + 1} 项不同 ${JSON.stringify(a.slice(Math.max(0, i - 2), i + 3))} → ` +
        `${JSON.stringify(b.slice(Math.max(0, i - 2), i + 3))}`,
    )
  }
}

console.log(`比较基准 = ${ref}｜改动文件数 = ${changed.length}｜AST 签名项总数 = ${nodes}`)
console.log(
  `归一化统计：括号节点净增删 = ${parenDelta >= 0 ? '+' : ''}${parenDelta}` +
    `｜ASI 保护性空语句净增 = ${emptyDelta >= 0 ? '+' : ''}${emptyDelta}` +
    `｜被规范化的数字字面量 = ${numberEdits} 处`,
)
if (diffs.length) {
  console.log(`\n✗ AST 等价性 FAIL（${diffs.length} 个文件）：`)
  diffs.forEach((d) => console.log(`  - ${d}`))
  process.exit(1)
}
console.log(
  `\n✓ AST 等价性 PASS：${changed.length} 个文件的 AST 结构签名与 ${ref} 逐位一致` +
    `（⇒ 仅空白/注释变化，零逻辑变更）`,
)
