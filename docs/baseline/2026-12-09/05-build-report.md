# T0-05 / A-6：构建基线 + 产物/导出契约差异表

- **执行时间**：2026-12-09
- **证据等级**：**E3**（工具输出实测）
- **关联 WP**：M0-04（构建与发布基线）
- **基线锚点**：`docs/baseline/2026-12-09/01-environment.md`
- **原始日志**：`05-build.log`

## 1. 命令与结果

```bash
$ npm run build    # → tsup
```

| 项 | 值 |
|---|---|
| 退出码 | `0` |
| ESM 构建 | success in 541 ms |
| CJS 构建 | success in 541 ms |
| DTS 构建 | success in 1066 ms |
| 结论 | **Passed (E3)** |

构建期警告（非错误）：

```
Generated an empty chunk: "auto".   ×2（ESM + CJS）
```

→ 印证 `src/auto.ts` 当前为 `export {}` 空模块（B-2 待修）。

## 2. 产物清单（12 个文件）

| 产物 | 大小 | 备注 |
|---|---|---|
| `dist/index.js` | 282,614 B | ESM 入口 |
| `dist/index.js.map` | 774,964 B | |
| `dist/index.cjs` | 288,733 B | CJS 入口 |
| `dist/index.cjs.map` | 774,967 B | |
| `dist/index.d.ts` | 107,080 B | ESM 类型 |
| `dist/index.d.cts` | 107,080 B | CJS 类型 |
| `dist/auto.js` | 66 B | **空模块** |
| `dist/auto.js.map` | 68 B | |
| `dist/auto.cjs` | 82 B | **空模块** |
| `dist/auto.cjs.map` | 69 B | |
| `dist/auto.d.ts` | 13 B | **空模块** |
| `dist/auto.d.cts` | 13 B | **空模块** |
| `dist/styles.css` | — | ❌ **不存在** |

## 3. `exports` 声明 × 产物存在性核对表（计划 A-6 强制要求）

`package.json` 的 `exports` 共声明 **3 个 subpath**、**9 条解析路径**：

| # | subpath | condition | 声明路径 | 产物存在 | 大小 | 结论 |
|---|---|---|---|---|---|---|
| 1 | `.` | `import.types` | `./dist/index.d.ts` | ✅ | 107,080 B | OK |
| 2 | `.` | `import.default` | `./dist/index.js` | ✅ | 282,614 B | OK |
| 3 | `.` | `require.types` | `./dist/index.d.cts` | ✅ | 107,080 B | OK |
| 4 | `.` | `require.default` | `./dist/index.cjs` | ✅ | 288,733 B | OK |
| 5 | `./auto` | `import.types` | `./dist/auto.d.ts` | ✅ | 13 B | ⚠️ 存在但**为空模块** |
| 6 | `./auto` | `import.default` | `./dist/auto.js` | ✅ | 66 B | ⚠️ 存在但**为空模块** |
| 7 | `./auto` | `require.types` | `./dist/auto.d.cts` | ✅ | 13 B | ⚠️ 存在但**为空模块** |
| 8 | `./auto` | `require.default` | `./dist/auto.cjs` | ✅ | 82 B | ⚠️ 存在但**为空模块** |
| 9 | **`./styles.css`** | （字符串直指） | `./dist/styles.css` | ❌ | — | ❌ **MISSING —— 声明指向不存在的产物** |

### 3.1 差异结论

| 差异 | 严重性 | 处置任务 | 依据 |
|---|---|---|---|
| `exports["./styles.css"]` 指向不存在的 `dist/styles.css` | **High**（`npm pack` 消费者 404；命中 GAQ-12-03 §9.3「发布产物与声明不一致」不可接受风险，不得用普通 Waiver 放行） | **B-1**（移除声明） | ADR-IMP-023；仓库无任何 `.css` 源文件、无 CSS 构建步骤（`01-environment.md` §6）；该路径**从未可解析** → 属 GAQ-13-09 §4.3「修复明确违反既有契约的缺陷」，不构成破坏性变更 |
| `sideEffects` 含 `"./dist/styles.css"` | Medium（连带幽灵引用） | **B-1**（同步移除） | 同上 |
| `./auto` 4 条路径产物存在但为空模块 | **High**（`src/adapter/auto/index.ts:10` 文档已公开承诺 `import { autoInit } from '@regalpine/generative-art/auto'`） | **B-2**（改为 re-export） | ADR-IMP-022 |
| `files` 含 `LICENSE`，仓库无该文件 | Medium | **B-3 提交 2**（需用户确认版权主体） | `01-environment.md` |
| `author: ""` / `repository.url: ""` | Low | **B-3 提交 1**（有证据，可立即做） | git origin + `git show HEAD` 作者 |

## 4. 导出面基线（E2 → **E3 升级**）

计划 A-6 的额外收益：构建后比对 `dist/index.d.ts` 与 `src/index.ts` 导出名集合。

| 项 | 值 |
|---|---|
| `src/index.ts` 导出名数 | **376** |
| `dist/index.d.ts` 导出名数 | **376** |
| 仅在 src（缺失于 d.ts） | **0** |
| 仅在 d.ts（未在 src 声明） | **0** |
| 其中 type-only 导出 | 141（两侧一一对应） |
| value 导出 | 235 |
| 结论 | **导出面 src ↔ d.ts 完全一致，零差异（E3）** |

→ **公开导出面基线由 E2 升级为 E3**，`docs/baseline/2026-12-09/public-api-inventory.md`（E-3）可直接引用本表；C-1 的 `public-api.snapshot.test.ts` 快照应锁定 **376** 个符号名。

## 5. 未验证项（诚实声明）

| 项 | 状态 | 原因 |
|---|---|---|
| `npm pack --dry-run` 产物清单 | **未执行** | 计划 B-1 验证步骤；将在 B-1 后执行 |
| `exports` 路径存在性校验脚本 | **未创建** | 计划要求固化进 G-1 的 CI 步骤，**不新增 `scripts/` 文件**避免双份漂移 |
| CSS 构建产物 | **不存在** | 无源文件、无构建步骤 |
| Tree-shaking 效果 | 未测量 | M5 |

## 6. 基线对比要求

后续任何 `src/` 或 `package.json` 改动后必须重新执行 `npm run build` 并与本报告比对：

- 退出码必须仍为 `0`
- **产物清单必须逐项比对**：新增/删除/改名产物即为契约变更，须在 Change Record 中说明
- `dist/index.d.ts` 与 `src/index.ts` 导出名集合必须仍为 **376 = 376 零差异**
- `exports` 9 条路径必须全部 `EXISTS`（B-1 之后为 8 条，`./styles.css` 已移除）

## 7. 后续动作

| 任务 | 动作 |
|---|---|
| B-1 | 移除 `exports["./styles.css"]` + `sideEffects` 对应条目；`npm pack --dry-run` 验证 |
| B-2 | `src/auto.ts` 改为 re-export `autoInit`；验证 `dist/auto.d.ts` 含 `autoInit` |
| B-3 | 提交 1：`repository.url` / `author`；提交 2（需用户决策）：`LICENSE` / `version` / `CHANGELOG` |
| C-1 | `public-api.snapshot.test.ts` 锁定 376 符号（**必须在 A-6 之后** ✓ 已满足） |
| E-3 | 引用本表作为 Public API Inventory 的 E3 证据 |
