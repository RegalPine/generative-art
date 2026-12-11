// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/分形曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const koch: Story = {
  name: 'koch · 科赫曲线',
  render: (args) => mountArt(args, { preset: 'koch' }),
}

export const dragon: Story = {
  name: 'dragon · 龙形曲线',
  render: (args) => mountArt(args, { preset: 'dragon' }),
}

export const hilbert: Story = {
  name: 'hilbert · 希尔伯特曲线',
  render: (args) => mountArt(args, { preset: 'hilbert' }),
}

export const levyc: Story = {
  name: 'levyc · 莱维 C 曲线',
  render: (args) => mountArt(args, { preset: 'levyc' }),
}

export const sierpinski: Story = {
  name: 'sierpinski · 谢尔宾斯基三角形',
  render: (args) => mountArt(args, { preset: 'sierpinski' }),
}

export const fractaltree: Story = {
  name: 'fractaltree · 分形树',
  render: (args) => mountArt(args, { preset: 'fractaltree' }),
}

export const peano: Story = {
  name: 'peano · 皮亚诺曲线',
  render: (args) => mountArt(args, { preset: 'peano' }),
}
