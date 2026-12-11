// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/特殊曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const conchoid: Story = {
  name: 'conchoid · 蚌线',
  render: (args) => mountArt(args, { preset: 'conchoid' }),
}

export const cissoid: Story = {
  name: 'cissoid · 蔓叶线',
  render: (args) => mountArt(args, { preset: 'cissoid' }),
}

export const trisectrix: Story = {
  name: 'trisectrix · 三等分角线',
  render: (args) => mountArt(args, { preset: 'trisectrix' }),
}
