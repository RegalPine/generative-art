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
| SHA-256 | `68bebcfe81f8d10e4a1bc3fa42bc2f677c635d71c487acc07e8bf6d8ea186e5e` |

**基线约束**：A-2 必须使用 `npm ci`（禁止 `npm install`）。安装后必须验证 `git status` 中 `package-lock.json` **未被修改**；若被修改立即停止并记录异常。

## 4. devDependencies（均未在 Node 24 上验证）

| 包 | 版本范围 | Node 24 兼容性 |
|---|---|---|
| `tsup` | `^8.0.0` | **未验证** |
| `vitest` | `^1.4.0` | **未验证** |
| `eslint` | `^8.57.0` | **未验证**（ESLint 8 已 EOL） |
| `typescript` | `^5.4.0` | **未验证** |
| `prettier` | `^3.2.0` | **未验证** |
| `@typescript-eslint/*` | `^7.0.0` | **未验证** |
| `@vitest/coverage-v8` | `^1.4.0` | **未验证** |
| `@webgpu/types` | `^0.1.74` | **未验证** |

**风险 RSK-IMP-021**：若 `npm ci` 或任一工具链命令失败 → 记 `Blocked`，**不得伪造基线**（GAQ-12-04 §8.4）；A-3～A-6 全部标 `Blocked`，G0 = Blocked，M1 不得启动。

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
- **Commit（计划纳入 git 后）**：见 `docs/baseline/2026-12-09/BASELINE-COMMIT.md`（A-1 提交后写入）
- **lockfile SHA-256**：`68bebcfe81f8d10e4a1bc3fa42bc2f677c635d71c487acc07e8bf6d8ea186e5e`
- **Node / npm**：`v24.13.0` / `11.6.2`

> A-3～A-6 的所有报告必须引用本文件的 lockfile SHA-256 与 Node 版本，以保证可复现性（GAQ-13-02 §4.4 证据时效性）。
