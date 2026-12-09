# B-2 + C-2 / T0-07：`src/auto.ts` re-export 与入口契约测试

- **执行时间**：2026-12-09
- **证据等级**：**E3**（build 产物 + vitest 实测 + 独立 tsc 消费者验证）
- **依据**：ADR-IMP-022
- **文件**：`src/auto.ts`（改）、`src/adapter/auto/index.ts`（纯注释）、`src/auto.test.ts`（新增）

## 1. 为什么 re-export 是「修复既有契约」而非「新增能力」

`src/adapter/auto/index.ts:10` 的文件头**早已公开承诺**：

```
 *     import { autoInit } from '@regalpine/generative-art/auto'
```

而 `src/auto.ts` 实际是 `export {}`（7 行）—— 文档承诺与实现不一致，
违反 GAQ-00-01 §3.5 Explicit Capability。`package.json` 也已声明 `./auto`
subpath 与 `exports` 映射。故本次是补齐已承诺的契约。

否决项（见计划 Rejected Alternatives）：删除 `./auto`（属 GAQ-13-09 §4.2.14
「移除已承诺支持的 Package Export」）、只改注释保持 `export {}`（文档与实现
继续不一致）、推迟到 M6-16（re-export 零风险，推迟无收益）。

## 2. 改动

### 2.1 `src/auto.ts`（7 → 15 行）

```ts
export { autoInit } from './adapter/auto'
export type { AutoInitResult } from './adapter/auto'
```

头注释同时**删除两处失实表述**：
- 「Scans DOM for elements with `ga-auto` class」→ 实际选择器是
  `canvas[data-generative-art]`（`adapter/auto/index.ts:36`）。全仓 `ga-auto`
  仅此一处残留，已随本次改写清除（`grep -rn 'ga-auto' src/` → 0 命中）。
- 「SSR-safe」→ 该声明本身不成立，见 §4。

### 2.2 `src/adapter/auto/index.ts`（纯注释）

给 `autoInit` 加 `@remarks` 说明 GAP-041 与规避方式（显式传 `root`）。
**未改任何代码行**。文件头 L1-13 的选择器表述已正确，无需变更。

### 2.3 `package.json` 的 `sideEffects` —— **有意不改**

`sideEffects: ["./dist/auto.js", "./dist/auto.cjs"]` 声明 auto 入口有副作用，
而 re-export 实为纯静态。保留该声明是**保守方向**（阻止 bundler 摇掉 auto 入口），
不影响正确性；收窄它属打包策略调整，归 M8。

## 3. 验证

| 项 | 结果 |
|---|---|
| `npm run build` | exit 0，且 **`Generated an empty chunk: "auto"` 警告消失**（A-6 基线中出现 2 次） |
| `dist/auto.js` | `export { autoInit }`；66 B → **111,228 B** |
| `dist/auto.d.ts` | 13 B → 73 B；`grep -c autoInit` = 1 |
| `exports` 路径存在性 | missing = 0 |
| 独立 tsc 消费者解析（`--skipLibCheck`） | **exit 0** —— `./auto` 与根入口的 `autoInit`/`AutoInitResult` 类型均可解析 |
| `grep -rn 'ga-auto' src/` | 0 命中 |
| typecheck / lint | 0 错误 / 0 error（6 warning 不变） |
| vitest | **6 files / 103 tests passed**（基线 98 + 本文件新增 5） |

**未在 M0 验证 `autoInit()` 的真实 DOM 初始化行为**（需浏览器）—— 记为 E1，
M6-16 补 E4。

## 4. **计划的 C-2 断言 ② 被实测证伪**

计划 C-2 要求测试断言：

> `autoInit()` 在无 `document` 时返回空 `instances`（SSR 守卫）

**实际行为：抛 `ReferenceError: document is not defined`。**

先用一次性 probe 测试取证（已删除，不入版本库）：

```
THREW = ReferenceError: document is not defined
RESULT = null
EXPLICIT THREW = null          ← 显式传 root 时正常返回
```

### 4.1 根因

```ts
export function autoInit(root: HTMLElement | Document = document): AutoInitResult {
  const instances = new Map()
  if (typeof document === 'undefined') { return { instances, destroy(){} } }  // ← 不可达
```

默认参数表达式在**调用时**于函数作用域求值，**早于函数体第一行**。裸标识符
`document` 未声明 → `ReferenceError` 在求值默认参数时即抛出，控制流永远到不了
L29 的守卫。**该 SSR 守卫是死代码。**

（注意：`typeof document === 'undefined'` 本身是安全的，但默认参数里的
`document` 不是 —— 二者常被误认为等价。）

### 4.2 影响与处置

- 影响面：README 的「SSR 安全」与旧 `src/auto.ts` 的「SSR-safe」声明失实；
  `autoInit` 也从根入口导出（`src/index.ts:195`），故该缺陷**在 B-2 之前就已
  通过根入口可达**，非本次引入。
- **新增 GAP-041（High）**，目标 **M6-16**。M0 不修 —— 修复会把「抛错」变为
  「返回空结果」，属可观察行为变更，违反 M0 零行为变更核心取舍。

### 4.3 测试设计上的相应调整

计划原本要断言「不抛错」，若照写则测试红。改为**现状固定测试
（characterization test）**：显式断言当前抛 `ReferenceError`，用例名标注
`KNOWN DEFECT GAP-041`，并留 `TODO(M6-16)` 说明修复后如何翻转。
这样既锁定真实行为、防止静默漂移，又让缺陷在测试报告里持续可见。

`src/auto.test.ts` 最终 5 个用例：
1. `./auto` 的值导出面恰为 `['autoInit']`
2. `typeof autoInit === 'function'`
3. 模块加载未产生 `globalThis.document`（证明 re-export 无顶层副作用）
4. `autoInit(fakeRoot)` 返回 `{ instances: Map(0), destroy }` 且 `destroy()` 不抛错
5. GAP-041 现状固定：无实参调用抛 `ReferenceError`

## 5. 附带发现：**新增 GAP-043（High）—— 发布 d.ts 对消费者不可独立编译**

消费者侧 tsc 实测（`/tmp/dts-consumer`，`skipLibCheck: false`）：

```
dist/index.d.ts:2030:14 - error TS2304: Cannot find name 'GPUAdapter'.
dist/index.d.ts:2031:13 - error TS2304: Cannot find name 'GPUDevice'.
dist/index.d.ts:2040:16 - error TS2304: Cannot find name 'GPUBlendFactor'.
dist/index.d.ts:2041:16 - error TS2304: Cannot find name 'GPUBlendFactor'.
dist/index.d.ts:2042:16 - error TS2304: Cannot find name 'GPUBlendOperation'.
```

根因：`tsconfig.json:7` `"types": ["@webgpu/types"]` 是**仅开发期**的环境注入，
不会外传给消费者；tsup 的 dts 也不注入 `/// <reference types="@webgpu/types" />`
（实测两个版本 d.ts 的 `grep -c '/// <reference'` 均为 0）。

因此**任何未自行安装并引用 `@webgpu/types` 的消费者，在打开本包类型定义时
就会遇到 5 个 TS2304**（`skipLibCheck: false` 时）。

**已确认为先前既有缺陷**，非 M0 引入：B-7 之前的 `index.d.ts` 副本同样含
`GPUAdapter` 引用且无 `/// <reference`。目标阶段 M8（打包治理）；候选修法为
`dts: { banner: '/// <reference types="@webgpu/types" />' }` 或将
`@webgpu/types` 提升为 `peerDependencies`/`dependencies`。

## 6. 附带发现：**新增 GAP-042（Medium）—— dts 产物失去自包含与名称稳定**

B-2 使 tsup 从单入口变两入口，dts 侧随之引入代码分割：

| | B-2 前 | B-2 后 |
|---|---|---|
| `dist/` 文件数 | 12 | **14** |
| `dist/index.d.ts` | 107,080 B，**0 条相对 import（自包含）** | 104,022 B，**2 条 `from './auto-UnPBPQgH.js'`** |
| 共享 chunk | 无 | `auto-UnPBPqH.d.ts` / `.d.cts`（各 5,937 B） |
| `dist/index.js` / `dist/auto.js` | 自包含 | **仍自包含**（`grep` 相对 import → 0 命中） |

影响：运行时 JS 不受影响；但 **d.ts 产物清单不再稳定** —— chunk 名含内容哈希，
类型变化即改名，使 A-6 式的「产物清单基线」无法直接比对，且任何只复制
`index.d.ts` 单文件的工具链会失效。消费者解析已实测可用（§3 第 5 行）。

目标 M8：评估 `dts: { resolve: true }` 或拆分两次构建以恢复自包含。

## 7. 回退

`git revert` 本提交即恢复 `export {}`；`src/auto.test.ts` 随提交一并回退。
注意回退后 `dist/` 需重新 `npm run build` 才与源码一致。
