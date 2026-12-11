// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/参数曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const lissajous: Story = {
  name: 'lissajous · 李萨如图形',
  render: (args) => mountArt(args, { preset: 'lissajous' }),
}

export const rose: Story = {
  name: 'rose · 玫瑰曲线',
  render: (args) => mountArt(args, { preset: 'rose' }),
}

export const logspiral: Story = {
  name: 'logspiral · 对数螺线',
  render: (args) => mountArt(args, { preset: 'logspiral' }),
}

export const archspiral: Story = {
  name: 'archspiral · 阿基米德螺线',
  render: (args) => mountArt(args, { preset: 'archspiral' }),
}

export const cycloid: Story = {
  name: 'cycloid · 摆线',
  render: (args) => mountArt(args, { preset: 'cycloid' }),
}

export const cardioid: Story = {
  name: 'cardioid · 心脏线',
  render: (args) => mountArt(args, { preset: 'cardioid' }),
}

export const astroid: Story = {
  name: 'astroid · 星形线',
  render: (args) => mountArt(args, { preset: 'astroid' }),
}
