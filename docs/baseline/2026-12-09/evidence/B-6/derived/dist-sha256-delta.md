# B-6 dist 产物 sha256 对照（派生自 raw/dist-sha256-{PRE,POST}.txt）

- 产物总数：PRE 14 / POST 14（集合一致，无新增无缺失）
- **sha256 变化：8 个** —— 全部是 JS 运行时产物与其 sourcemap：
  - `auto.cjs`
  - `auto.cjs.map`
  - `auto.js`
  - `auto.js.map`
  - `index.cjs`
  - `index.cjs.map`
  - `index.js`
  - `index.js.map`
- **sha256 不变：6 个** —— **全部 `.d.ts` / `.d.cts` 声明产物逐字节一致**：
  - `auto-T10vRhP0.d.cts`
  - `auto-T10vRhP0.d.ts`
  - `auto.d.cts`
  - `auto.d.ts`
  - `index.d.cts`
  - `index.d.ts`

## 判读

- 声明产物 6/6 不变 ⇒ **公开类型面零变化**（比 B-7 要求的「产物逐字节一致」更强的可用结论）。
- JS 产物字节变化的原因由 `derived/dist-ast-equivalence.txt` 证明：esbuild 非压缩模式保留源码注释，
  格式化改变注释排布；`.map` 内嵌 `sourcesContent`（源码原文）必然变。4/4 个 JS 产物 **AST 签名一致**。
- 因此 B-7（`:164`）的「build 产物与 A-6 基线逐字节一致」口径在 B-6 之后**只能对 `.d.*` 成立**，
  对 JS/map 需改用 AST 等价口径 —— 该张力如实记于 `16-b6-format-report.md` §4，不隐瞒。
