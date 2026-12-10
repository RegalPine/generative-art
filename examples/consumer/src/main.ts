/**
 * GAP-043 一手取证：最小消费者工程。
 *
 * 关键约束（`tsconfig.json`）：`"types": []`（**不加载 `@webgpu/types`**）+ `"skipLibCheck": false`
 * （真正检查发布 `dist/index.d.ts` 的引用完整性）。因此只要公共 d.ts 仍引用 `GPUAdapter`/`GPUDevice`
 * 全局，本文件 `tsc --noEmit` 就会报 `Cannot find name 'GPUAdapter'` —— 这正是 GAP-043 的消费者侧症状。
 *
 * 修复后（`src/renderer/webgpu/pipeline.ts` 用不导出的结构性 `WebGPUHandles` 收敛返回签名）：
 * 本消费者**无需安装 `@webgpu/types`** 即可编译通过。运行：`npx tsc --noEmit -p examples/consumer/tsconfig.json`。
 */
import { createGenerativeArt, requestWebGPUDevice } from '@regalpine/generative-art'

// 主链路：公共工厂签名自洽（不依赖 WebGPU 全局）。target 必填，用 CSS 选择器字符串即可。
const engine = createGenerativeArt({ target: '#art', preset: 'flow', seed: 20261209 })
void engine

// 触碰 GAP-043 原泄漏点：`requestWebGPUDevice()` 的返回类型。
// 若 d.ts 仍暴露 GPUAdapter/GPUDevice 全局，下面的属性访问会在无 @webgpu/types 时编译失败。
export async function probeWebGPU(): Promise<string> {
  const handles = await requestWebGPUDevice()
  if (!handles) return 'no-webgpu'
  // 结构性句柄：仅用到收敛后声明的成员，绝不需要 WebGPU 全局类型。
  handles.device.destroy()
  return 'ok'
}
