/**
 * Auto Init — automatic initialization from DOM data attributes.
 *
 * Scans DOM for elements with [data-generative-art] attribute and
 * automatically creates GenerativeArt instances.
 *
 * Usage:
 *   <canvas data-generative-art="flow" data-ga-density="0.6" data-ga-energy="0.4"></canvas>
 *   <script>
 *     import { autoInit } from '@regalpine/generative-art/auto'
 *     autoInit()
 *   </script>
 */

import type { GenerativeArt, GenerativeArtConfig, SemanticArtConfig } from '../../core/types'
import { createGenerativeArt } from '../../core/runtime'
import { parseCSSVariables } from '../../css/parser'

/** Auto-init result */
export interface AutoInitResult {
  instances: Map<HTMLCanvasElement, GenerativeArt>
  destroy(): void
}

/**
 * Auto-init all canvas elements with data-generative-art attribute
 *
 * @remarks
 * **SSR（GAP-041，已于 M6-16 修复）**：早先的签名是 `autoInit(root = document)`，默认参数在
 * **调用时**求值，早于函数体内的 `typeof document === 'undefined'` 守卫，因此在无 `document` 的
 * 环境（Node / Worker）中不带实参调用会抛 `ReferenceError`，守卫实为死代码。现在作用域在**函数体
 * 首行**解析：无 `document` 且无实参 ⇒ 返回空 `instances` + no-op `destroy`，与文件头承诺的
 * SSR 用法一致。`AutoInitResult` 形状与显式传入 `root` 时的行为均未改变。
 */
export function autoInit(root?: HTMLElement | Document): AutoInitResult {
  const instances = new Map<HTMLCanvasElement, GenerativeArt>()

  // GAP-041: the scope is resolved here rather than in a default parameter, so a no-argument call in a
  // DOM-less environment no longer dereferences `document` while evaluating its signature.
  const scope = root ?? (typeof document === 'undefined' ? null : document)

  if (scope === null) {
    return {
      instances,
      destroy() {
        /* no-op in SSR */
      },
    }
  }

  const elements = scope.querySelectorAll('canvas[data-generative-art]')

  for (const el of elements) {
    if (!(el instanceof HTMLCanvasElement)) continue

    const preset = el.getAttribute('data-generative-art') ?? 'flow'
    const seed = el.getAttribute('data-ga-seed')
    const renderer = el.getAttribute('data-ga-renderer') as GenerativeArtConfig['renderer']

    // Parse semantic config from data attributes or CSS variables
    const semantic: Partial<SemanticArtConfig> = {}
    const semanticKeys: (keyof SemanticArtConfig)[] = [
      'density',
      'complexity',
      'energy',
      'softness',
      'depth',
      'rhythm',
      'turbulence',
      'focus',
    ]

    for (const key of semanticKeys) {
      const value = el.getAttribute(`data-ga-${key}`)
      if (value !== null) {
        const num = parseFloat(value)
        if (!isNaN(num)) {
          semantic[key] = num
        }
      }
    }

    // Also try CSS variables
    const cssConfig = parseCSSVariables(el)
    const mergedSemantic = { ...cssConfig, ...semantic }

    const config: GenerativeArtConfig = {
      target: el,
      preset,
      semantic: mergedSemantic as SemanticArtConfig,
      seed: seed !== null ? parseInt(seed, 10) : undefined,
      renderer: renderer ?? 'auto',
      animated: true,
    }

    const art = createGenerativeArt(config)
    art.start()
    instances.set(el, art)
  }

  return {
    instances,
    destroy(): void {
      for (const art of instances.values()) {
        art.destroy()
      }
      instances.clear()
    },
  }
}
