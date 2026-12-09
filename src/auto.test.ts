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
 * 注意：本文件**不**验证真实 DOM 初始化行为（需浏览器）。
 * 该项记为 E1，由 **M6-16** 以 E4 补齐。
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

describe('Auto entry contract: KNOWN DEFECT GAP-041', () => {
  /**
   * 现状固定测试（characterization test）。
   *
   * `autoInit(root: HTMLElement | Document = document)` 的默认参数在**调用时**求值，
   * 早于函数体内的 `if (typeof document === 'undefined')` 守卫（`adapter/auto/index.ts:29`）。
   * 因此该 SSR 守卫是**死代码**：在无 `document` 环境下调用 `autoInit()` 抛
   * `ReferenceError: document is not defined`，而非返回空结果。
   *
   * 这与 `src/adapter/auto/index.ts` 文件头承诺的 SSR 用法以及旧 `src/auto.ts`
   * 的 "SSR-safe" 声明相矛盾（GAP-041）。
   *
   * M0 不修 —— 修复会把「抛错」变为「返回空结果」，属可观察行为变更。
   * TODO(M6-16): 修复默认参数求值顺序后，把本用例翻转为
   *   `expect(() => autoInit()).not.toThrow()` 并断言 `instances.size === 0`。
   */
  it('autoInit() with no argument throws ReferenceError in a document-less environment', () => {
    expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined')
    expect(() => (autoInit as () => AutoInitResult)()).toThrow(ReferenceError)
  })
})
