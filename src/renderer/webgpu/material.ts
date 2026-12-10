/**
 * WebGPU Material Renderer — material/blend mode support for WebGPU.
 */

import type { BlendMode } from '../../material/types'

/**
 * WebGPU blend 参数字面量类型（GAP-043）：**内联字符串联合，不引用 `@webgpu/types` 的
 * `GPUBlendFactor`/`GPUBlendOperation` 全局**，使公共 `WebGPUBlendParams` 进入 `dist/index.d.ts` 后
 * 消费者无需安装 `@webgpu/types` 即可编译。字面量集合与 `@webgpu/types` 一致 → 作为其结构子类型，
 * 仍可直接赋给 `createBlendState` 里的 `GPUBlendComponent`。
 */
type WebGPUBlendFactor =
  | 'zero'
  | 'one'
  | 'src'
  | 'src-alpha'
  | 'dst'
  | 'dst-alpha'
  | 'src-alpha-saturated'
  | 'constant'
  | 'one-minus-src'
  | 'one-minus-src-alpha'
  | 'one-minus-dst'
  | 'one-minus-dst-alpha'
  | 'one-minus-constant'
type WebGPUBlendOperation = 'add' | 'subtract' | 'reverse-subtract' | 'min' | 'max'

/** WebGPU blend mode parameters */
export interface WebGPUBlendParams {
  srcFactor: WebGPUBlendFactor
  dstFactor: WebGPUBlendFactor
  operation: WebGPUBlendOperation
}

/** Map blend mode to WebGPU blend state */
export function blendModeToWebGPU(mode: BlendMode): WebGPUBlendParams {
  switch (mode) {
    case 'normal':
      return { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }
    case 'multiply':
      return { srcFactor: 'dst', dstFactor: 'one-minus-src-alpha', operation: 'add' }
    case 'screen':
      return { srcFactor: 'one', dstFactor: 'one-minus-src', operation: 'add' }
    case 'overlay':
      return { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }
    case 'darken':
      return { srcFactor: 'one', dstFactor: 'one', operation: 'min' }
    case 'lighten':
      return { srcFactor: 'one', dstFactor: 'one', operation: 'max' }
    case 'color-dodge':
      return { srcFactor: 'one', dstFactor: 'one-minus-src', operation: 'add' }
    case 'color-burn':
      return { srcFactor: 'dst', dstFactor: 'one', operation: 'add' }
    case 'hard-light':
      return { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }
    case 'soft-light':
      return { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }
    default:
      return { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }
  }
}

/** Create a blend state for a pipeline target */
export function createBlendState(mode: BlendMode): GPUBlendState {
  const params = blendModeToWebGPU(mode)
  return {
    color: {
      srcFactor: params.srcFactor,
      dstFactor: params.dstFactor,
      operation: params.operation,
    },
    alpha: {
      srcFactor: 'one',
      dstFactor: 'one-minus-src-alpha',
      operation: 'add',
    },
  }
}
