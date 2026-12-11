// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/摆线变体',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const epicycloid: Story = {
  name: 'epicycloid · 外摆线',
  render: (args) => mountArt(args, { preset: 'epicycloid' }),
}

export const hypocycloid: Story = {
  name: 'hypocycloid · 内摆线',
  render: (args) => mountArt(args, { preset: 'hypocycloid' }),
}

export const involute: Story = {
  name: 'involute · 渐开线',
  render: (args) => mountArt(args, { preset: 'involute' }),
}
