// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。
// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。
import type { Meta, StoryObj } from '@storybook/html'
import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'
import type { ArtArgs } from '../_art'

const meta: Meta<ArtArgs> = {
  title: '预设画廊/经典曲线',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，
  // 单页十几个动画实例不是有用的证据，只是噪声。
  tags: [],
}
export default meta
type Story = StoryObj<ArtArgs>

export const superellipse: Story = {
  name: 'superellipse · 超椭圆',
  render: (args) => mountArt(args, { preset: 'superellipse' }),
}

export const lemniscate: Story = {
  name: 'lemniscate · 双纽线',
  render: (args) => mountArt(args, { preset: 'lemniscate' }),
}

export const folium: Story = {
  name: 'folium · 笛卡尔叶形线',
  render: (args) => mountArt(args, { preset: 'folium' }),
}

export const witch: Story = {
  name: 'witch · 阿涅西箕舌线',
  render: (args) => mountArt(args, { preset: 'witch' }),
}

export const fermat: Story = {
  name: 'fermat · 费马螺线',
  render: (args) => mountArt(args, { preset: 'fermat' }),
}

export const hypspiral: Story = {
  name: 'hypspiral · 双曲螺线',
  render: (args) => mountArt(args, { preset: 'hypspiral' }),
}
