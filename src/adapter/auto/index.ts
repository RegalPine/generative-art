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
 * **SSR 注意（GAP-041）**：默认参数 `= document` 在**调用时**求值，早于下方的
 * `typeof document === 'undefined'` 守卫，因此在无 `document` 的环境（Node /
 * Worker）中不带实参调用 `autoInit()` 会抛 `ReferenceError`，该守卫实际不可达。
 * SSR 场景请显式传入 `root`，或在调用前自行判断环境。
 * 修复归 **M6-16**（会改变可观察行为，M0 不动）。
 */
export function autoInit(root: HTMLElement | Document = document): AutoInitResult {
  const instances = new Map<HTMLCanvasElement, GenerativeArt>()

  if (typeof document === 'undefined') {
    return {
      instances,
      destroy() {
        /* no-op in SSR */
      },
    }
  }

  const elements = root.querySelectorAll('canvas[data-generative-art]')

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
