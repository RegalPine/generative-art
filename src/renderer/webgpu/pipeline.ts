/**
 * WebGPU Pipeline — render pipeline configuration and management.
 */

import { BASIC_VERTEX_SHADER, BASIC_FRAGMENT_SHADER, loadShaderModule } from './shader'

/** Create the basic render pipeline */
export function createBasicPipeline(
  device: GPUDevice,
  format: GPUTextureFormat,
): GPURenderPipeline {
  const vertexModule = loadShaderModule(device, BASIC_VERTEX_SHADER)
  const fragmentModule = loadShaderModule(device, BASIC_FRAGMENT_SHADER)

  const vertexBufferLayout: GPUVertexBufferLayout = {
    arrayStride: 28, // 2(pos) + 4(color) + 1(opacity) = 7 floats × 4 bytes
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x2' }, // position
      { shaderLocation: 1, offset: 8, format: 'float32x4' }, // color
      { shaderLocation: 2, offset: 24, format: 'float32' }, // opacity
    ],
  }

  return device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module: vertexModule,
      entryPoint: 'main',
      buffers: [vertexBufferLayout],
    },
    fragment: {
      module: fragmentModule,
      entryPoint: 'main',
      targets: [
        {
          format,
          blend: {
            color: {
              srcFactor: 'src-alpha',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
            alpha: {
              srcFactor: 'one',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
          },
        },
      ],
    },
    primitive: {
      topology: 'triangle-list',
    },
  })
}

/** Create a uniform buffer binding */
export function createUniformBinding(
  device: GPUDevice,
  size: number,
  usage?: number,
): { buffer: GPUBuffer; bindGroupLayout: GPUBindGroupLayout; bindGroup: GPUBindGroup } {
  const buffer = device.createBuffer({
    size,
    usage: usage ?? GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })

  const bindGroupLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX,
        buffer: { type: 'uniform' },
      },
    ],
  })

  const bindGroup = device.createBindGroup({
    layout: bindGroupLayout,
    entries: [{ binding: 0, resource: { buffer } }],
  })

  return { buffer, bindGroupLayout, bindGroup }
}

/** Check if WebGPU is available */
export function isWebGPUAvailable(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.gpu
}

/**
 * 结构性 WebGPU 句柄视图（GAP-043）：**刻意不引用 `@webgpu/types` 的 `GPUAdapter`/`GPUDevice` 全局**，
 * 使发布的 `index.d.ts` 无需消费者安装 `@webgpu/types` 即可独立编译。成员收敛为本库对外承诺的最小面；
 * 需要精确类型的消费者可自行 `as import('@webgpu/types').GPUDevice`——本包**不代装**该依赖（零运行时依赖裁定）。
 * 本类型**不导出**：只作 `requestWebGPUDevice` 的返回签名，故不进入公共导出名集合（175 快照不动）。
 */
interface WebGPUDeviceLike {
  readonly features: Iterable<string>
  destroy(): void
}
interface WebGPUAdapterLike {
  requestDevice(options?: unknown): Promise<WebGPUDeviceLike>
}
interface WebGPUHandles {
  adapter: WebGPUAdapterLike
  device: WebGPUDeviceLike
}

/** Request a WebGPU adapter and device */
export async function requestWebGPUDevice(): Promise<WebGPUHandles | null> {
  if (!isWebGPUAvailable()) return null

  try {
    const adapter = await navigator.gpu.requestAdapter({
      powerPreference: 'high-performance',
    })
    if (!adapter) return null

    const device = await adapter.requestDevice()
    // 真实 GPUAdapter/GPUDevice → 结构性句柄：仅在本模块内转换，不把 WebGPU 全局写进公共签名。
    return { adapter, device } as unknown as WebGPUHandles
  } catch {
    return null
  }
}
