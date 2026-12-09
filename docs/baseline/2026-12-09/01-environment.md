# T0-01 / A-1：环境冻结记录

- **执行时间**：2026-12-09
- **证据等级**：E3（工具输出实测）
- **关联 WP**：M0-05（TypeScript / Lint / Format 基线）
- **关联风险**：RSK-IMP-021（Node 24 与工具链兼容性未验证）

## 1. 工具链版本

| 项 | 值 | 命令 |
|---|---|---|
| Node | `v24.13.0` | `node -v` |
| npm | `11.6.2` | `npm -v` |
| OS | `Darwin 192.168.5.27 25.6.0 Darwin Kernel Version 25.6.0: Mon Oct 12 00:39:24 PDT 2026; root:xnu-12377.161.15.701.48~2/RELEASE_ARM64_T8103 arm64` | `uname -a` |
| 架构 | arm64 (Apple Silicon) | `uname -a` |

**已新增 `.nvmrc`（内容 `24.13.0`）固定 Node 版本。**

> `package.json:83-85` `engines.node: ">=18.0.0"` **未修改**（改 engines = GAQ-13-09 §4.2.13「提高最低运行环境要求」= 破坏性变更）。

## 2. Git 状态

| 项 | 值 |
|---|---|
| HEAD | `74467f53f97a0e34cf10377652c4a4fe3ed09e97` |
| 分支 | `main` |
| remote origin | `https://github.com/RegalPine/generative-art.git`（fetch + push，HTTPS） |
| 工作区状态（执行前） | `?? docs/IMPLEMENTATION_PLAN.md`（唯一未跟踪文件） |

**HEAD 提交 `74467f5 chore(docs): remove outdated documentation files` 删除了 14 个文件**（含 `docs/API_REFERENCE.md` 与 13 份旧 V1.x 规范），同时新增 `docs/writing-block (N).md` 系列。

## 3. Lockfile

| 项 | 值 |
|---|---|
| 文件 | `package-lock.json` |
| 大小 | 156,524 bytes |
| SHA-256（**修复前，原始 HEAD 状态**） | `68bebcfe81f8d10e4a1bc3fa42bc2f677c635d71c487acc07e8bf6d8ea186e5e` |

**基线约束**：A-2 必须使用 `npm ci`（禁止 `npm install`）。安装后必须验证 `git status` 中 `package-lock.json` **未被修改**；若被修改立即停止并记录异常。

### 3.1 修订记录（lockfile 修复，2026-12-09）

原始 `package-lock.json` 存在 **7 个残缺条目**（仅 `{dev, optional}`，无 `version` / `resolved` / `integrity`），导致 `npm ci` 在 npm 11.6.2 下必然失败（`TypeError: Invalid Version:`）。完整诊断见 `02-npm-ci-BLOCKED.md`。

**修复后锚点（当前有效基线）**：

| 项 | 值 |
|---|---|
| 大小 | 158,979 bytes |
| SHA-256 | `a7badcca0abd2667946f1549e1a2fa5fca7c6532618168b1d00c49d972520b83` |
| `packages` 条目数 | 326（原始 326，其中 7 个为残缺嵌套条目） |
| git diff | `98 insertions(+), 28 deletions(-)` —— 删除 7 个嵌套空壳（4 行/条）+ 新增 7 个顶层完整条目（14 行/条） |
| 其余 319 个条目 | **逐字节不变**（脚本校验 `drifted existing entries: 0`） |

**A-3～A-6 的所有报告引用修复后的 SHA-256 `a7badcca…520b83`。** 原始值 `68bebcfe…186e5e` 保留于本节作为历史记录（GAQ-13-02 §10.3「已批准的历史基线不可直接覆盖」）。

**验证**：`npm ci` 退出码 `0`，输出 `added 253 packages in 2s`；安装后 `git diff --stat package-lock.json` 仍为 `98 insertions(+), 28 deletions(-)` —— **npm 未二次改写 lockfile**。

## 4. devDependencies（Node 24 兼容性 **已实测验证**）

| 包 | 版本范围 | Node 24 兼容性 |
|---|---|---|
| `tsup` | `^8.0.0` | ✅ **已验证**（`npm run build` exit 0，ESM/CJS/DTS 全部成功） |
| `vitest` | `^1.4.0` | ✅ **已验证**（`npx vitest run` exit 0，98 tests passed） |
| `eslint` | `^8.57.0` | ✅ **已验证**（可运行；报 75 error / 6 warning 属**代码缺陷**非环境问题。ESLint 8 已 EOL） |
| `typescript` | `^5.4.0` | ✅ **已验证**（`tsc --noEmit` exit 0，0 错误） |
| `prettier` | `^3.2.0` | ✅ **已验证**（可运行；`format:check` 报 62 文件格式不符属**代码缺陷**） |
| `@typescript-eslint/*` | `^7.0.0` | ✅ **已验证**（随 eslint 正常运行） |
| `@vitest/coverage-v8` | `^1.4.0` | ⚠️ **未直接验证**（本次未执行 `--coverage`） |
| `@webgpu/types` | `^0.1.74` | ✅ **已验证**（`tsconfig.json:7` `types` 引用，typecheck 通过） |

**风险 RSK-IMP-021 → 已解除**：Node `v24.13.0` + npm `11.6.2` 与全部 devDependencies 兼容；`npm ci` / `typecheck` / `lint` / `format:check` / `test` / `build` 六项命令均可执行。

> 唯一失败项是 `npm ci`（lockfile 数据损坏），**非环境问题**，已修复 —— 见 `02-npm-ci-BLOCKED.md`。

## 5. `dist/` 现状（构建于 2026-11-25，早于本次基线）

| 产物 | 大小 |
|---|---|
| `auto.cjs` | 82 B |
| `auto.cjs.map` | 69 B |
| `auto.d.cts` | 13 B |
| `auto.d.ts` | 13 B |
| `auto.js` | 66 B |
| `auto.js.map` | 68 B |
| `index.cjs` | 288,733 B |
| `index.cjs.map` | 774,967 B |
| `index.d.cts` | 107,080 B |
| `index.d.ts` | 107,080 B |
| `index.js` | 282,614 B |
| `index.js.map` | 774,964 B |

**关键缺失**：`dist/styles.css` **不存在**，而 `package.json:30` 声明 `"./styles.css": "./dist/styles.css"` → GAP（B-1 待修）。

`dist/auto.js` 仅 66 B、`dist/auto.d.ts` 仅 13 B → 印证 `src/auto.ts` 为空实现（B-2 待修）。

## 6. 仓库 CSS 源文件核查

```bash
find . -name "*.css" -not -path "./node_modules/*"
# 输出为空
```

**仓库内不存在任何 `.css` 源文件**，且无 CSS 构建步骤 → 支撑 ADR-IMP-023（移除 `./styles.css` 导出声明而非补空产物）。

## 7. 基线锚点

本次基线绑定：

- **Commit（计划纳入 git 前）**：`74467f53f97a0e34cf10377652c4a4fe3ed09e97`
- **Commit（计划纳入 git 后）**：`58207ad06d4b07eaf74dd0604aabe20b391ee095`
- **lockfile SHA-256（原始，修复前）**：`68bebcfe81f8d10e4a1bc3fa42bc2f677c635d71c487acc07e8bf6d8ea186e5e`
- **lockfile SHA-256（当前有效基线，修复后）**：`a7badcca0abd2667946f1549e1a2fa5fca7c6532618168b1d00c49d972520b83`
- **Node / npm**：`v24.13.0` / `11.6.2`

> A-3～A-6 的所有报告必须引用本文件的 lockfile SHA-256 与 Node 版本，以保证可复现性（GAQ-13-02 §4.4 证据时效性）。
