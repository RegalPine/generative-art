#!/usr/bin/env node
/**
 * B-6 dist 侧等价性校验器（M0-05 证据）。
 *
 * 重跑（两步，均需先产出 dist）：
 *   1) PRE 产物（不碰工作树）：
 *      rm -rf /tmp/b6pre && mkdir -p /tmp/b6pre
 *      git archive <格式化前的 commit> | tar -x -C /tmp/b6pre
 *      ln -s <repo>/node_modules /tmp/b6pre/node_modules
 *      (cd /tmp/b6pre && npx tsup)
 *   2) POST 产物：(cd <repo> && npm run build)
 *   3) node docs/baseline/2026-12-09/evidence/tools/check-dist-ast-equivalence.mjs \
 *          /tmp/b6pre/dist <repo>/dist
 *
 * 要回答的问题：`npm run format` 后 8 个 dist 产物的 sha256 发生变化，这是否意味着
 * **运行时行为**变了？答案应为「否」——
 *   - tsup/esbuild 在非压缩模式下**保留源码注释**，且格式化前后注释数量不变
 *     （实测 `index.js` JSDoc 99 / 行注释 117、`auto.js` 12 / 33），变的是注释所在行；
 *   - `.map` 文件内嵌 `sourcesContent`（即源码原文），格式化必然改变其字节。
 * 两者都不改变语义。本脚本用与 check-ast-equivalence.mjs 相同的 AST 结构签名口径
 * 比对两侧产物，从而把「字节差异」与「结构差异」区分开。
 *
 * 退出码：0 = 所有被比对产物 AST 签名一致；1 = 存在结构差异（此时格式化 commit 不得入库）。
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'
import { createRequire } from 'node:module'

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../..')
const require = createRequire(import.meta.url)
const ts = require(path.join(REPO, 'node_modules/typescript/lib/typescript.js'))

const [dirA, dirB] = process.argv.slice(2)
if (!dirA || !dirB || !fs.existsSync(dirA) || !fs.existsSync(dirB)) {
  console.error('用法: node check-dist-ast-equivalence.mjs <PRE dist> <POST dist>')
  console.error('（两侧 dist 都必须已构建，见文件头的三步命令）')
  process.exit(2)
}

// 只比 JS 产物：.map 内嵌源码原文，字节必然变化，AST 比对无意义；.d.ts 由类型侧另行核验
const FILES = ['index.js', 'index.cjs', 'auto.js', 'auto.cjs']

/** 与 check-ast-equivalence.mjs 同口径的结构签名（同一批归一化规则） */
function signature(text, file) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const out = []
  const walk = (node) => {
    if (
      node.kind === ts.SyntaxKind.ParenthesizedExpression ||
      node.kind === ts.SyntaxKind.ParenthesizedType ||
      node.kind === ts.SyntaxKind.EmptyStatement
    ) {
      ts.forEachChild(node, walk)
      return
    }
    out.push(ts.SyntaxKind[node.kind] ?? String(node.kind))
    if (ts.isToken(node) && !ts.isTrivia(node)) {
      const t = node.getText(sf)
      out.push('#' + (node.kind === ts.SyntaxKind.NumericLiteral ? String(Number(t)) : t))
    }
    ts.forEachChild(node, walk)
  }
  for (const st of sf.statements) walk(st)
  return out
}

let bad = 0
for (const f of FILES) {
  const a = path.join(dirA, f)
  const b = path.join(dirB, f)
  if (!fs.existsSync(a) || !fs.existsSync(b)) {
    console.log(`✗ ${f}: 任一侧缺失（${fs.existsSync(a) ? 'POST' : 'PRE'} 未构建）`)
    bad++
    continue
  }
  const sa = signature(fs.readFileSync(a, 'utf8'), f)
  const sb = signature(fs.readFileSync(b, 'utf8'), f)
  const bytesA = fs.statSync(a).size
  const bytesB = fs.statSync(b).size
  const sameBytes = bytesA === bytesB && fs.readFileSync(a).equals(fs.readFileSync(b))
  if (sa.length !== sb.length) {
    console.log(`✗ ${f}: 签名长度 ${sa.length} → ${sb.length}（字节 ${bytesA} → ${bytesB}）`)
    bad++
    continue
  }
  const i = sa.findIndex((v, k) => v !== sb[k])
  if (i >= 0) {
    console.log(`✗ ${f}: 第 ${i + 1} 项签名不同`)
    bad++
    continue
  }
  console.log(
    `✓ ${f}: AST 签名一致（${sa.length} 项）｜字节 ${bytesA} → ${bytesB}` +
      `（${sameBytes ? '逐字节相同' : bytesA === bytesB ? '等长不同' : '长度不同'}）`,
  )
}

if (bad) {
  console.log(`\n✗ dist AST 等价性 FAIL（${bad}/${FILES.length} 个产物结构变化）`)
  process.exit(1)
}
console.log(
  `\n✓ dist AST 等价性 PASS：${FILES.length}/${FILES.length} 个 JS 产物结构与格式化前一致` +
    ` ⇒ 产物的 sha256 变化全部来自注释排布与 sourcemap 内嵌源码文本，零行为变更`,
)
