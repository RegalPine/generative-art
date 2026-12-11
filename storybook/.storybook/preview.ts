import type { Preview } from '@storybook/html'
import './preview.css'

/**
 * 全局 preview 配置。
 *
 * `layout: 'fullscreen'`：引擎输出的 scene 自带背景色，Storybook 默认的 padded 容器
 * 会在画布周围叠一层留白，直接影响「这块画布到底有没有画东西」的肉眼判断与
 * 后续像素级对比，因此让 story 直接占满 iframe。
 */
const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    controls: { expanded: true, sort: 'requiredFirst' },
    options: {
      storySort: {
        method: 'named',
        order: ['入门', '集成方式', '性能与判定', '预设画廊'],
      },
    },
  },
}

export default preview
