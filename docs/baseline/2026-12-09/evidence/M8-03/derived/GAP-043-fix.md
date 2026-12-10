# M8-03 · GAP-043 WebGPU 全局类型泄漏收敛（一手 E4 证据）

## 结论

**已修复。** 公共 `dist/index.d.ts` 不再引用 `@webgpu/types` 全局；最小消费者工程在
`"types": []`（不加载 `@webgpu/types`）+ `"skipLibCheck": false`（真查发布 d.ts）下
`tsc --noEmit` **通过（EXIT=0）**。

## 实测泄漏面（大于计划预估的「仅两名字」）

计划 B3 预估 `dist/index.d.ts` 仅 `GPUAdapter`/`GPUDevice` 两名。`examples/consumer`
首次 `tsc` 实测暴露**两处**独立泄漏：

| 泄漏点 | 根源 | 症状 |
| --- | --- | --- |
| `requestWebGPUDevice(): Promise<{ adapter: GPUAdapter; device: GPUDevice } \| null>` | `src/renderer/webgpu/pipeline.ts` | `Cannot find name 'GPUAdapter'` / `'GPUDevice'` |
| `WebGPUBlendParams` 字段引用 `GPUBlendFactor`/`GPUBlendOperation` | `src/renderer/webgpu/material.ts`（`WebGPUBlendParams` 是公共导出类型） | `Cannot find name 'GPUBlendFactor'` / `'GPUBlendOperation'` |

## 修复手法（不导出的结构性收敛，零 peerDeps）

- `pipeline.ts`：新增**不导出**的 `WebGPUDeviceLike`/`WebGPUAdapterLike`/`WebGPUHandles`，
  `requestWebGPUDevice` 返回签名收敛为 `Promise<WebGPUHandles | null>`，运行时用
  `as unknown as WebGPUHandles` 透传真句柄（类型擦除，无行为变更）。
- `material.ts`：新增**不导出**的字面量联合 `WebGPUBlendFactor`/`WebGPUBlendOperation`，
  字面量集合与 `@webgpu/types` **逐一对齐**（`'dst-alpha-saturated'`/`'one-minus-src-alpha-saturated'`
  并非真实 `GPUBlendFactor`，误加会破坏 `createBlendState` 的赋值兼容），作为其结构子类型，
  仍可直接赋给 `GPUBlendComponent`。
- **未采用**被否方案：`peerDependencies` 引入 `@webgpu/types`（撞零依赖裁定 `:309-314`）；
  `/// <reference types="@webgpu/types">`（消费者仍需安装 = 假修复）。

## 红线核验（全绿）

| 断言 | 结果 |
| --- | --- |
| `git diff --exit-code src/index.ts src/renderer/index.ts` | 空（零导出变更） |
| `npm run typecheck`（root） | 0 error |
| `npx vitest run` | 77 files / 1220 tests / 0 failed（175 type-only 快照 + 两张 inline 未滚动） |
| `check-dist-ast-equivalence.mjs` PRE(HEAD)..POST | 4/4 JS 产物**逐字节相同**（类型改动运行时擦除） |
| `check-exports-artifacts.mjs` | PASS（无幽灵/漏声明） |
| `npx tsc --noEmit -p examples/consumer/tsconfig.json` | **EXIT=0** |

## 复现

```bash
npm run build                                                   # 重建 dist/index.d.ts
npx tsc --noEmit -p examples/consumer/tsconfig.json             # 消费者无 @webgpu/types 编译 → 0
```

- `raw/consumer-tsc.txt`：`examples/consumer` 编译输出（空 = 通过）。
- `raw/dts-global-scan.txt`：`dist/index.d.ts` 内所有 `GPU*` 命中行（均为刻意保留的
  `WebGPU*` 前缀结构性声明与导出名，无裸全局引用）。
