// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/基础曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const flow: Story = {
  name: 'flow · 流体动力学模拟',
  render: (args) => mountArt(args, { preset: 'flow' }),
}

export const aurora: Story = {
  name: 'aurora · 极光效果',
  render: (args) => mountArt(args, { preset: 'aurora' }),
}

export const wave: Story = {
  name: 'wave · 波浪形态',
  render: (args) => mountArt(args, { preset: 'wave' }),
}

export const ribbon: Story = {
  name: 'ribbon · 丝带效果',
  render: (args) => mountArt(args, { preset: 'ribbon' }),
}

export const organic: Story = {
  name: 'organic · 有机形态',
  render: (args) => mountArt(args, { preset: 'organic' }),
}

export const orbital: Story = {
  name: 'orbital · 轨道运动',
  render: (args) => mountArt(args, { preset: 'orbital' }),
}

export const mesh: Story = {
  name: 'mesh · 网格结构',
  render: (args) => mountArt(args, { preset: 'mesh' }),
}

export const atmosphere: Story = {
  name: 'atmosphere · 大气效果',
  render: (args) => mountArt(args, { preset: 'atmosphere' }),
}
