#!/usr/bin/env node
/**
 * B-3 提交2：把 wp-tracker.md §5.17 缺口 #1（「`#### GAP-NN` 小节正文的维度不参与
 * 交叉校验」）从**推测**变成**实测**。
 *
 * 为什么要跑：G-1 当时只能证明「注入词表外值 → exit 0」，即**门禁没有这条判定**；
 * 但没有回答「那么既有 57 条到底有没有真的不一致」。这个问题决定 §13 第 12/20 项
 * 获批后要改 0 处还是 N 处 —— 属于裁决输入，不该由记忆给出。
 *
 * 本脚本**故意不接 CI**：§5.17 已定调「本批不擅自把缺口改为阻塞，否则等于由执行方
 * 替 G-2 下结论」。它只输出事实，退出码恒 0（判定权留在裁决之后）。
 *
 * 归一化口径与 `tally-gaps.mjs` 的索引列解析保持一致：去掉 `**` 强调、
 * 截断首个全角括号 `（` 之后的说明、截断 `，`/`,` 之后的补充。
 */
import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

// 本文件位于 docs/baseline/<date>/evidence/B-3/derived/ → 上溯 6 级才是仓库根
// （`evidence/tools/` 下的校验器只需 5 级，套用时数错过一次，见 wp-tracker.md §5.22）
const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../../../../../')
const raw = fs.readFileSync(path.join(REPO, 'docs/registers/architecture-gaps.md'), 'utf8')

const cells = (l) =>
  l
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim())

const indexRows = raw
  .split('## 1. 索引表')[1]
  .split('## 2.')[0]
  .split('\n')
  .filter((l) => /^\| GAP-\d{3} /.test(l))

/** 索引表列序：ID | 标题 | 类别 | 严重性 | 优先级 | 策略 | 目标 | 状态 | 证据 */
const idx = {}
for (const r of indexRows) {
  const c = cells(r)
  idx[c[0]] = {
    cat: c[2].replace(/（.*$/, '').trim(),
    sev: c[3],
    pri: c[4],
    st: c[7].replace(/\*\*/g, '').replace(/（.*$/, '').trim(),
  }
}

/** 小写字段以 `｜` 串在同一 bullet 上，故按字段名就近取值 */
const field = (body, key) => {
  const m = new RegExp(`${key}:\\s*([^｜\\n]+)`).exec(body)
  return m ? m[1].trim() : null
}

const sections = raw.split(/^#### /m).slice(1)
const bad = []
let checked = 0
for (const s of sections) {
  const m = /^(GAP-\d{3})/.exec(s)
  if (!m) continue
  const id = m[1]
  const cat = field(s, 'category')
  const sev = field(s, 'severity')
  const pri = field(s, 'priority')
  const stRaw = field(s, 'status')
  const st = stRaw ? stRaw.replace(/\*\*/g, '').replace(/（.*$/, '').replace(/[，,].*$/, '').trim() : null
  if (!idx[id]) {
    bad.push(`${id}: 索引表缺行`)
    continue
  }
  const i = idx[id]
  checked++
  if (cat && cat.replace(/（.*$/, '').trim() !== i.cat)
    bad.push(`${id} category: 正文「${cat}」｜索引「${i.cat}」`)
  if (sev && sev !== i.sev) bad.push(`${id} severity: 正文「${sev}」｜索引「${i.sev}」`)
  if (pri && pri !== i.pri) bad.push(`${id} priority: 正文「${pri}」｜索引「${i.pri}」`)
  if (st && st !== i.st) bad.push(`${id} status: 正文「${st}」｜索引「${i.st}」`)
}

console.log(`小节=${sections.length} 索引行=${indexRows.length} 逐条比对=${checked}`)
console.log(`正文↔索引不一致=${bad.length}`)
console.log(bad.length ? bad.join('\n') : '（无不一致）')
console.log(
  '\n注：本脚本 exit 恒 0 —— 判定权在 §13 第 12/20 项的裁决之后（§5.17「不擅自改为阻塞」口径）。',
)
