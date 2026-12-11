import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, docBlock, mountArt, mountGrid } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '入门/最小接入',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  tags: ['autodocs'],
}
export default meta
type Story = StoryObj<ArtArgs>

export const Flow: Story = {
  name: '一个 canvas + 一个 preset',
  render: (args) => mountArt(args, { preset: 'flow' }),
}

/**
 * 两格并排，把 `animated: false` 的真实行为交给肉眼：
 *
 * - 左格：`config: { animated: false }` —— **空白**。`src/core/runtime.ts:236` 只在
 *   `animated !== false` 时 `scheduler.start(frame)`，而 `start()` 里的 `rebuild()`
 *   只构建场景不绘制，所以永远不会出图；`update()/setPreset()` 同理。公开 API 没有
 *   「只渲染一帧」的入口，`<generative-art animated="false">` 同理（adapter/web-component/index.ts:495）。
 * - 右格：正常起帧循环、画完第一帧就 `pause()`（`mountArt` 的 `singleFrame`）—— 这才是可用的静态图。
 *
 * 本仓库的 golden-image 对照（M7 视觉回归）只能走右格那条路径。
 */
export const StaticFrame: Story = {
  name: '静态帧（animated:false 实测空白）',
  render: (args) =>
    mountGrid(args, [
      {
        preset: 'rose',
        title: 'animated: false',
        options: {
          flag: '实测空白：引擎不补第一帧',
          size: { width: 320, height: 320 },
          config: { animated: false },
        },
      },
      {
        preset: 'rose',
        title: 'singleFrame 补偿（start → 一帧 → pause）',
        options: {
          flag: '要静态参考图请走这一格',
          size: { width: 320, height: 320 },
          singleFrame: true,
        },
      },
    ]),
}

/**
 * 同 seed 两格必须逐像素一致，异 seed 才允许分叉 —— 这是
 * `src/determinism.test.ts` 的结论在真实浏览器里的复现，人眼即可判定。
 *
 * 两个容易骗人的点，都是在本工作台里实测出来的（见 `npm run storybook` 下的
 * `python scripts/run-verify.py` 报告）：
 * 1. 观察点必须选 **吃 seed** 的 preset。`flow` / `aurora` 换 seed 会分叉；
 *    `hilbert` / `organic` 同参数换 seed 后画面**逐像素相同**（几何由 semantic 唯一决定）。
 * 2. 因此下面同时给出两组：flow 三格证明「同 seed 同图 / 异 seed 分叉」，
 *    hilbert 两格证明「seed 不敏感不等于不确定性」，别把后者当作回归失败。
 *
 * 每格定尺寸 `size`，不给自适应网格：实测 5 格自适应布局会把最后一格矮 20px，
 * 而 viewport 尺寸本身就是渲染输入（`runtime.ts:183 updateViewport`），
 * 尺寸不同的两格无法用「同图/异图」下结论。
 */
const CELL = { size: { width: 300, height: 300 } } as const

export const SeedDeterminism: Story = {
  name: 'seed 确定性对照',
  render: (args) =>
    mountGrid(args, [
      {
        preset: 'flow',
        title: 'flow · seed = 20261211',
        options: { ...CELL, config: { seed: 20261211 } },
      },
      {
        preset: 'flow',
        title: 'flow · seed = 20261211（与左格同图）',
        options: { ...CELL, config: { seed: 20261211 } },
      },
      {
        preset: 'flow',
        title: 'flow · seed = 7（应当分叉）',
        options: { ...CELL, config: { seed: 7 } },
      },
      {
        preset: 'hilbert',
        title: 'hilbert · seed = 20261211',
        options: { ...CELL, config: { seed: 20261211 } },
      },
      {
        preset: 'hilbert',
        title: 'hilbert · seed = 7（实测与左格同图：该 preset 不用 seed）',
        options: { ...CELL, config: { seed: 7 } },
      },
    ]),
}

export const ApiSheet: Story = {
  name: 'API 速查',
  parameters: { controls: { hideNoControlsWarning: true } },
  render: () =>
    docBlock([
      {
        heading: '创建并驱动一个实例',
        body: `import { createGenerativeArt } from '@regalpine/generative-art'

const art = createGenerativeArt({
  target: document.querySelector('canvas')!,  // 也接受 CSS 选择器字符串
  preset: 'flow',                            // 内置 60 个 id，见「预设画廊」
  seed: 20261211,                            // 同 seed + 同参数 = 同图
  semantic: { density: 0.6, energy: 0.4, complexity: 0.5 },
  renderer: 'auto',                          // 当前一律解析为 Canvas2D
  animated: true,
  maxDpr: 2,
})

art.start()
art.update({ density: 0.8 })   // 原子提交；flow 系 preset 会事务化重建场景
art.setPreset('aurora')        // 未注册的 id 抛 PipelineError(PRESET_NOT_FOUND)
art.pause()
art.resume()
art.resize(800, 600)           // 逻辑像素；backing store 由 maxDpr 缩放
art.stop()
art.destroy()                  // 释放 renderer 与帧循环，不可再用`,
      },
      {
        heading: '八个语义参数',
        body: `density · complexity · energy · softness
depth · rhythm · turbulence · focus

取值 0–1；normalizeSemantic 会 clamp01 并补默认值 0.5。
它们经 src/domain → src/pipeline 的五段 stage 链影响画面，
不是「透传的装饰字段」（GAP-001 已消除）。`,
      },
      {
        heading: '内置 preset 的权威来源',
        body: `import { BUILT_IN_PRESETS, listPresets, getPreset } from '@regalpine/generative-art'

BUILT_IN_PRESETS.length      // 60（src/preset/preset-baseline.test.ts:162 钉死）
listPresets()                // 已注册 id
getPreset('flow')?.metadata  // name / description / tags / stability 线索`,
      },
    ]),
}
