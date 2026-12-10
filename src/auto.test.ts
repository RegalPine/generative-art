import { describe, it, expect } from 'vitest'
import * as autoEntry from './auto'
import { autoInit } from './auto'
import type { AutoInitResult } from './auto'

/**
 * `@regalpine/generative-art/auto` 入口契约测试（M0 / C-2）。
 *
 * 运行环境为 `node`（见 `vitest.config.ts:6`），因此本文件同时验证
 * 「模块加载无顶层副作用」这一 README 声明。
 *
 * 注意：本文件**不**验证真实 DOM 初始化行为（需浏览器）。M6-16 修掉了 GAP-041
 * （无实参调用的 `ReferenceError`），端到端的 E4 浏览器证据仍留给 M7。
 */

describe('Auto entry contract: export surface', () => {
  it('./auto re-exports exactly autoInit (value export)', () => {
    expect(Object.keys(autoEntry).sort()).toEqual(['autoInit'])
  })

  it('autoInit is a function', () => {
    expect(typeof autoInit).toBe('function')
  })
})

describe('Auto entry contract: module load is side-effect-free', () => {
  it('importing ./auto did not create a global document', () => {
    // 若 ./auto 存在顶层 DOM 访问，import 阶段就会抛错，本用例根本不会执行到。
    expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined')
  })
})

describe('Auto entry contract: autoInit(root) result shape', () => {
  it('returns an empty instances Map and a destroy function for a no-match root', () => {
    const fakeRoot = { querySelectorAll: () => [] } as unknown as Parameters<typeof autoInit>[0]
    const result: AutoInitResult = autoInit(fakeRoot)

    expect(result.instances).toBeInstanceOf(Map)
    expect(result.instances.size).toBe(0)
    expect(typeof result.destroy).toBe('function')

    expect(() => result.destroy()).not.toThrow()
    expect(result.instances.size).toBe(0)
  })
})

describe('Auto entry contract: GAP-041 fixed in M6-16', () => {
  /**
   * 行为变更测试（原为现状固定测试）。
   *
   * `autoInit` 的签名原为 `autoInit(root: HTMLElement | Document = document)`：默认参数在**调用时**
   * 求值，早于函数体内的 `typeof document === 'undefined'` 守卫，故该守卫是**死代码**，在无
   * `document` 环境下不带实参调用会抛 `ReferenceError: document is not defined`（GAP-041），
   * 与 `src/adapter/auto/index.ts` 文件头承诺的 SSR 用法相矛盾。
   *
   * M6-16 把作用域解析移入函数体首行，本用例按 `TODO(M6-16)` 原文逐字翻转。
   * 仍未覆盖的是**真实 DOM 初始化**（需要浏览器）：该项属 M7 的 E4 Browser Test，
   * 本切片只交付 node 侧的调用契约。
   */
  it('autoInit() with no argument returns an empty result in a document-less environment', () => {
    expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined')
    expect(() => autoInit()).not.toThrow()

    const result: AutoInitResult = autoInit()
    expect(result.instances).toBeInstanceOf(Map)
    expect(result.instances.size).toBe(0)
    expect(() => result.destroy()).not.toThrow()
  })
})
