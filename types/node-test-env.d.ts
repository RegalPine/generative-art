/**
 * 测试专用的 Node 最小环境声明（消除 TS2307）。
 *
 * 为什么需要：本仓库是纯浏览器库，按 M6「零新依赖」裁定不安装 `@types/node`
 * （`src/extension/m6.conformance.test.ts` ④ 把 `devDependencies` 逐项冻结，新增依赖会让
 * 该自证用例失败），而 `tsconfig.test.json` 的 `types` 只钉了
 * `["@webgpu/types", "vitest/globals"]`。于是 src 下的源码级自证测试
 * （m4 / m5 / m6、render-graph/boundary、scene/scene-model）import `node:fs` / `node:url` /
 * `node:path` 时没有任何类型声明，`npm run typecheck:test` 与 IDE 都会报 TS2307。
 *
 * 这里只声明这些测试**实际用到**的最小 API 面（读源码文本 + 定位目录），不引入任何运行时
 * 依赖，也不放宽 strict / verbatimModuleSyntax / noUncheckedIndexedAccess 等任何编译选项。
 *
 * 为什么放在仓库根 `types/` 而不是 `src/`：`scan-dependencies.mjs` 会把 `src/` 下所有
 * 非测试 `.ts`（含 `.d.ts`）计入 `module-inventory.json` / `dependency-graph.json`，落在
 * `src/` 会让派生证据漂移，进而使 CI 的「派生证据必须新鲜」门禁失败。
 *
 * 若将来真的安装 `@types/node`，请连同各测试文件顶部的 `/// <reference ... />` 一并删除
 * （同名模块声明会与官方类型重复）。
 */

declare module 'node:fs' {
  export interface Dirent {
    readonly name: string
    isDirectory(): boolean
    isFile(): boolean
  }

  export function readFileSync(path: string, encoding: 'utf8'): string
  export function readdirSync(path: string, options: { withFileTypes: true }): readonly Dirent[]
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string
}

declare module 'node:path' {
  export function dirname(path: string): string
  export function resolve(...paths: string[]): string
}
