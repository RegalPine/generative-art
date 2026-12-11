// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/艺术曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const harmonograph: Story = {
  name: 'harmonograph · 谐波图',
  render: (args) => mountArt(args, { preset: 'harmonograph' }),
}

export const spirograph: Story = {
  name: 'spirograph · 螺旋图',
  render: (args) => mountArt(args, { preset: 'spirograph' }),
}

export const heart: Story = {
  name: 'heart · 心形线',
  render: (args) => mountArt(args, { preset: 'heart' }),
}
