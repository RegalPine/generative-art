#!/usr/bin/env node
/**
 * F-2 规范索引采集器：从 docs/*.md 抽取 {id, title, status, version, file, sha, bytes}。
 * 重跑：node docs/baseline/2026-12-09/evidence/tools/scan-spec-index.mjs
 * 输出：docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json（派生区，GAQ-12-03 §6）
 */
import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'
import crypto from 'node:crypto'

// G-1：本脚本以「仓库根」为口径（`DOCS = 'docs'` 是相对路径），因此必须与调用方的 cwd 解耦。
// 缺少守卫时的表现是静默产出 `total: 0` 的空索引 —— 比报错更危险，故显式校验并 exit 2。
const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../../..')
process.chdir(ROOT)
if (!fs.existsSync('docs') || !fs.existsSync('package.json')) {
  console.error(`✗ cwd=${process.cwd()} 不是仓库根（缺 docs/ 或 package.json），拒绝写出空索引`)
  process.exit(2)
}

const DOCS = 'docs'
const rows = []
for (const name of fs.readdirSync(DOCS).sort()) {
  if (!name.endsWith('.md')) continue
  const file = path.join(DOCS, name)
  const text = fs.readFileSync(file, 'utf8')
  const h1 = text.match(/^#\s+(GAQ-[0-9]{2}-[0-9]{2})[：:]\s*(.+)$/m)
  const idAttr = text.match(/(?:规范编号|Document ID)[:*\s|｜]*?(GAQ-[0-9]{2}-[0-9]{2})/)
  const titleAttr = text.match(/(?:规范名称)[:*\s|｜]*?([^\n|]+?)\s*(?:\||$)/m)
  const status =
    text.match(/\*\*Status:\*\*\s*([A-Za-z]+)/)?.[1] ??
    text.match(/^\|\s*(?:规范|文档)?状态\s*\|\s*([A-Za-z]+)/m)?.[1] ??
    text.match(/^\s*-\s*\*\*(?:规范|文档)?状态\*\*\s*[:：]\s*([A-Za-z]+)/m)?.[1] ??
    null
  const version =
    text.match(/\*\*Version:\*\*\s*(\S+)/)?.[1] ??
    text.match(/^\|\s*(?:规范)?版本\s*\|\s*(\S+)/m)?.[1] ??
    null
  // 按 LF 口径取字节：本仓库 `core.autocrlf=true` 且无 `.gitattributes`，Windows checkout
  // 出的工作树是 CRLF，而 git blob 恒为 LF。直接 hash 工作树会把全部 111 行的
  // sha256/bytes 算成平台相关值，使 freshness 门禁在任何非生成环境里必然判「证据过期」。
  const buf = Buffer.from(fs.readFileSync(file).toString('utf8').replace(/\r\n/g, '\n'), 'utf8')
  const attrTitle = titleAttr?.[1]?.replace(/^[*:：｜|\s]+/, '').trim() ?? null
  const h1Title = h1?.[2]?.trim() ?? null
  rows.push({
    file: name,
    id: h1?.[1] ?? idAttr?.[1] ?? null,
    title: h1Title ?? attrTitle,
    titleFromH1: h1Title,
    titleFromAttr: attrTitle,
    titleMismatch: !!(h1Title && attrTitle && h1Title !== attrTitle),
    status,
    version,
    bytes: buf.length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16),
    lines: buf.toString('utf8').split('\n').length - 1,
  })
}
const noId = rows.filter((r) => !r.id)
const byId = new Map()
for (const r of rows) if (r.id) byId.set(r.id, [...(byId.get(r.id) ?? []), r.file])
const dupIds = [...byId.entries()].filter(([, v]) => v.length > 1)
const bySha = new Map()
for (const r of rows) bySha.set(r.sha256, [...(bySha.get(r.sha256) ?? []), r.file])
const byteIdentical = [...bySha.entries()].filter(([, v]) => v.length > 1)
const titleMismatch = rows.filter((r) => r.titleMismatch).map((r) => r.file)
fs.writeFileSync(
  // `.pathname` 在 Windows 上是 `/F:/…`，写出去会落到 `F:\F:\…` 或直接 ENOENT，
  // 且静默的写失败会让下面的 freshness 门禁误判 —— 统一走 fileURLToPath。
  url.fileURLToPath(new URL('../F-2/derived/spec-index.json', import.meta.url)),
  JSON.stringify(
    { total: rows.length, rows, duplicateIds: dupIds, byteIdentical, titleMismatch },
    null,
    2,
  ) + '\n',
)
console.log('files:', rows.length, 'withId:', rows.length - noId.length)
console.log('no id:', JSON.stringify(noId.map((r) => r.file)))
console.log('duplicate ids:', JSON.stringify(dupIds))
console.log('byte identical:', JSON.stringify(byteIdentical))
console.log('title mismatches:', JSON.stringify(titleMismatch))
const series = {}
for (const r of rows) {
  const k = r.id ? (r.id.match(/^GAQ-(\d\d)-/)?.[1] ?? '??') : '?'
  series[k] = (series[k] ?? 0) + 1
}
console.log('series counts:', JSON.stringify(series))
