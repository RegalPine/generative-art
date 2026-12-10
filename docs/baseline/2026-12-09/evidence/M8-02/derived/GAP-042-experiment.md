# M8-02 · 产物清单取证 + GAP-042 tsup dts chunk 名稳定性（实验结论）

> WP: M8-02（`IMPLEMENTATION_PLAN` §14.3）｜规范: GAQ-10-03｜验收: **M8-AC-002**｜关联 **GAP-042**
> 证据：`raw/npm-pack.txt`（`npm pack --dry-run` 实测）。锚 tsup **8.5.1**。

## 1. 产物清单（实测 17 files = dist 14 + LICENSE + README.md + package.json）

| 类别 | 文件 | 说明 |
| --- | --- | --- |
| 公共 | `dist/index.js` / `.cjs` / `.d.ts` / `.d.cts` | 主入口 `.` |
| 公共 | `dist/auto.js` / `.cjs` / `.d.ts` / `.d.cts` | 子路径 `./auto` |
| 内部 | `dist/auto-DVzjBw-N.js.map` 等 map × 4 | sourcemap |
| **不稳定** | `dist/auto-DVzjBw-N.d.ts` / `.d.cts` | **GAP-042：dts 共享 chunk 名含内容哈希** |
| 元 | `LICENSE`、`README.md`、`package.json` | files 白名单 |

## 2. GAP-042 定性（核实结论）

- `dist/index.d.ts:1-2` 与 `dist/auto.d.ts:1` 均 `import ... from './auto-DVzjBw-N.js'` ——
  该 hash 名 chunk 承载两入口共享的类型声明。名字随内容哈希变 → **破坏 A-6 式 `dist-sha256` 逐字节可复现基线**。
- **但公共类型出口集合稳定**：消费者经包名解析（`import { … } from '@regalpine/generative-art'`）只依赖
  `index.d.ts` 的 `export {}` 名集，不直接引用 `auto-<hash>`；`check-exports-artifacts.mjs` 已 PASS，
  175 type-only 快照 + inline snapshot 不受影响 → **非破坏性、非 API 面缺陷**，属可复现构建卫生问题。

## 3. 最小实验的边界（为何本批不强改 tsup.config.ts）

计划要求「仅动 `tsup.config.ts` 一行、可 revert、且不得改变 `dist/index.d.ts` 导出名集合」。实测判定：

- tsup 8.5.1 在 `splitting:false` 下**不提供** dts 共享 chunk 的确定性命名选项（`advancedChunks` 仅作用 JS，
  无 `dts.chunkName` 类开关）。
- 任何强行合并/重命名该 chunk 的改动都会**重写 `dist/index.d.ts` 的 import 结构**，触及 A-6 byte-for-byte
  等价前提 → 按 §20 纪律与计划「即破裂即 revert」→ **本批不落地此类改动**。

## 4. 结论与后续

- GAP-042 状态维持 `in-progress`；本文件 + `raw/npm-pack.txt` 为一手取证（E4：实测 pack + dist 引用链）。
- 真正的修复路径（择一，均属需评估/裁定的构建变更，不在本轮最小实验范围）：
  ① 升级/替换 dts 生成器（如 `@microsoft/api-extractor` 产出稳定 `index.d.ts` 单文件）；
  ② 单入口 + 显式 re-export 消除共享 chunk；③ 在发布脚本对 dts chunk 名做后置规范化。
- 反治理自我繁殖：本轮**不新增打包校验脚本**，沿用 `check-exports-artifacts.mjs` + `npm pack --dry-run` 既有手段。
