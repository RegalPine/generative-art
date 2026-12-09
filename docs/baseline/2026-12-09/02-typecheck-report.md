# T0-02 / A-3：TypeScript 类型检查基线

- **执行时间**：2026-12-09
- **证据等级**：**E3**（工具输出实测）
- **关联 WP**：M0-05（TypeScript / Lint / Format 基线）
- **基线锚点**：`docs/baseline/2026-12-09/01-environment.md`（Node `v24.13.0` / npm `11.6.2` / lockfile SHA-256 `a7badcca…520b83`）
- **原始日志**：`docs/baseline/2026-12-09/02-typecheck.log`

## 1. 命令与结果

```bash
$ npm run typecheck    # → tsc --noEmit
```

| 项 | 值 |
|---|---|
| 退出码 | `0` |
| 错误数 | **0** |
| 警告数 | 0 |
| 结论 | **Passed (E3)** |

原始输出（全文）：

```
> @regalpine/generative-art@0.0.0 typecheck
> tsc --noEmit
```

无任何诊断输出。

## 2. 覆盖范围（**关键限制**）

`tsconfig.json:29` 的 `exclude` 含 `**/*.test.ts` 与 `**/*.spec.ts`，因此：

| 范围 | 是否被本次 typecheck 覆盖 |
|---|---|
| `src/**` 非测试文件（109 个 `.ts` 中的 104 个） | ✅ 覆盖 |
| `src/**/*.test.ts`（5 个文件，1,104 行） | ❌ **完全未覆盖** |
| `src/**/*.spec.ts`（0 个文件） | — |

**本次「0 错误」不代表测试代码类型正确**，仅代表生产代码类型自洽。

`tsconfig.json:7` 的 `"types": ["@webgpu/types"]` 同时排除了其它 `@types/*` 全局类型（Vitest 全局 API、`node` 类型等），这也是测试文件无法在当前配置下被检查的原因之一。

## 3. 已确认的配置事实

| 事实 | 证据 |
|---|---|
| `strict: true` | `tsconfig.json` |
| `noUncheckedIndexedAccess: true` | `tsconfig.json` |
| `verbatimModuleSyntax: true` | `tsconfig.json:20` |
| `paths: { "@/*": ["./src/*"] }` 全仓 **0 使用** | `tsconfig.json:24-26` + Grep 0 命中 |
| `tsup.config.ts` 无对应 alias | 直接读取 |

## 4. 后续动作

| 任务 | 动作 |
|---|---|
| C-4 | 新增 `tsconfig.test.json` + `npm run typecheck:test`（**不修改现有 `tsconfig.json`**，现有 `typecheck` 行为 100% 不变） |
| E-3 / E-4 | 登记 **GAP-027**：测试文件被 `tsconfig exclude` + `eslint project:null` 双重排除，1,104 行零类型覆盖 |

## 5. 基线对比要求

后续任何 `src/` 改动后必须重新执行 `npm run typecheck` 并与本报告比对：

- 错误数必须仍为 **0**（任何新增错误即为本次改动引入的回归）
- 若 C-4 的 `typecheck:test` 已建立，其错误数单独记录，**不计入本项**
