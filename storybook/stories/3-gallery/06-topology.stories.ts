// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/拓扑曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const mobius: Story = {
  name: 'mobius · 莫比乌斯带',
  render: (args) => mountArt(args, { preset: 'mobius' }),
}

export const torus: Story = {
  name: 'torus · 环面',
  render: (args) => mountArt(args, { preset: 'torus' }),
}

export const trefoil: Story = {
  name: 'trefoil · 三叶结',
  render: (args) => mountArt(args, { preset: 'trefoil' }),
}

export const fig8knot: Story = {
  name: 'fig8knot · 八字结',
  render: (args) => mountArt(args, { preset: 'fig8knot' }),
}

export const borromean: Story = {
  name: 'borromean · 博罗米恩环',
  render: (args) => mountArt(args, { preset: 'borromean' }),
}
