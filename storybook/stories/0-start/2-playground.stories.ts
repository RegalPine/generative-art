import type { Meta, StoryObj } from '@storybook/html'
import type { GenerativeArt } from '@engine/core/types'
import { ART_ARGS, ART_ARG_TYPES, mountArt, PRESET_IDS } from '../_art'
import type { ArtArgs } from '../_art'

type PlaygroundArgs = ArtArgs & { presetId: string }

const meta: Meta<PlaygroundArgs> = {
  title: '入门/交互沙盘',
  argTypes: {
    ...ART_ARG_TYPES,
    presetId: {
      name: 'preset',
      description: `内置 preset id（共 ${String(PRESET_IDS.length)} 项，来自 BUILT_IN_PRESETS）。切换等价于 art.setPreset()。`,
      table: { category: '实例配置', defaultValue: { summary: 'flow' } },
      control: 'select',
      options: PRESET_IDS,
    },
  },
  args: { ...ART_ARGS, presetId: 'flow' },
  tags: ['autodocs'],
}
export default meta
type Story = StoryObj<PlaygroundArgs>

export const Playground: Story = {
  name: '全参数沙盘',
  render: (args) => mountArt(args, { preset: args.presetId }),
}

/**
 * 这一页刻意**不用** controls 驱动画面：改 args 会重建实例，看不出「运行时增量更新」这条路。
 * 按钮直接打实例方法，用来验证 `update()` 的原子提交与 `setPreset()` 的重建路径
 * （`src/core/runtime.ts:260` / `:269`）。日志是纯文本，滚一眼即可判断有没有抛错。
 */
export const RuntimeUpdate: Story = {
  name: '热更新：update / setPreset / pause',
  render: (args) =>
    mountArt(args, {
      preset: 'flow',
      flag: '按钮调用实例方法，不重建',
      onMount: (art, host) => host.append(controlStrip(art)),
    }),
}

/** density 的手动步进序列，不用 Math.random —— 结果必须可复述 */
const DENSITY_STEPS = [0.2, 0.5, 0.9]

function controlStrip(art: GenerativeArt): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'ga-title'

  const log = document.createElement('p')
  log.textContent = '等待操作…'

  const button = (label: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.style.cssText =
      'padding:6px 12px;border:1px solid #2a2a32;border-radius:6px;background:#17171d;color:#e8e8ea;font:inherit;font-size:12px;cursor:pointer'
    b.addEventListener('click', () => {
      try {
        run()
        log.textContent = `${label} → ok`
      } catch (error) {
        log.textContent = `${label} → 抛错：${String(error)}`
      }
    })
    return b
  }

  let step = 0
  wrap.append(
    button('pause', () => art.pause()),
    button('resume', () => art.resume()),
    button('update(density)', () => {
      step = (step + 1) % DENSITY_STEPS.length
      art.update({ density: DENSITY_STEPS[step] as number })
      log.textContent = `update → density=${String(DENSITY_STEPS[step])}`
    }),
    button("setPreset('aurora')", () => art.setPreset('aurora')),
    button("setPreset('不存在')", () => art.setPreset('no-such-preset')),
    log,
  )
  return wrap
}
