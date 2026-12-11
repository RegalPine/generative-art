import type { Meta, StoryObj } from '@storybook/html'
import type { GenerativeArt } from '@engine/core/types'
import type { AppearanceConfig } from '@engine/index'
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
 * （`src/core/runtime.ts:281` / `:311`）。日志是纯文本，滚一眼即可判断有没有抛错。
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

/**
 * appearance 的步进序列。
 * 每格都写满三个字段：`update()` 是按字段合并的，缺字段会保留上一格的覆盖值，
 * 那样「点了没变」就分不清是 bug 还是合并语义。
 */
const APPEARANCE_STEPS: AppearanceConfig[] = [
  { color: '#ff6b35', colorSecondary: '#12b886', lineWidth: 4 },
  { color: '#ff6b35', colorSecondary: '#12b886', lineWidth: 0.6 },
  { color: '#e8eaed', colorSecondary: '#f03e3e', lineWidth: 2 },
  { color: '#845ef7', colorSecondary: '#5cc8ff', lineWidth: 10 },
]

function controlStrip(art: GenerativeArt): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'ga-title'

  const log = document.createElement('p')
  log.textContent = '等待操作…'

  /**
   * `run()` 可以返回一句更具体的日志（例如实际提交的值），没返回才退化成 `label → ok`。
   * 早先这里是「run() 自己写 log，写完再被这里覆盖成 ok」，等于把最有取证价值的那行
   * （到底提交了哪组 appearance / density）冲掉 —— 浏览器侧就只能靠像素反推。
   */
  const button = (label: string, run: () => string | void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.style.cssText =
      'padding:6px 12px;border:1px solid #2a2a32;border-radius:6px;background:#17171d;color:#e8e8ea;font:inherit;font-size:12px;cursor:pointer'
    b.addEventListener('click', () => {
      try {
        log.textContent = run() ?? `${label} → ok`
      } catch (error) {
        log.textContent = `${label} → 抛错：${String(error)}`
      }
    })
    return b
  }

  // 从 -1 起步：第一次点击就落到序列首格。0 起步会让第一下打在 DENSITY_STEPS[1] === 0.5
  // === DEFAULT_SEMANTIC.density 上，`update()` 的 sameSemantic 短路（GAP-002）判它「无变化」
  // 直接 return，画面不动却被记成 ok —— 白捡一个看起来像缺陷的假象。
  let step = -1
  let appearanceStep = -1
  wrap.append(
    button('pause', () => art.pause()),
    button('resume', () => art.resume()),
    button('update(density)', () => {
      step = (step + 1) % DENSITY_STEPS.length
      const next = DENSITY_STEPS[step] as number
      art.update({ density: next })
      return `update → density=${String(next)}`
    }),
    button('update(appearance)', () => {
      appearanceStep = (appearanceStep + 1) % APPEARANCE_STEPS.length
      const next = APPEARANCE_STEPS[appearanceStep] as AppearanceConfig
      art.update({ appearance: next })
      return `update → appearance=${JSON.stringify(next)}`
    }),
    button('resetAppearance()', () => {
      art.resetAppearance()
      return 'resetAppearance → 回到 preset 自带外观'
    }),
    button("setPreset('aurora')", () => art.setPreset('aurora')),
    button("setPreset('不存在')", () => art.setPreset('no-such-preset')),
    log,
  )
  return wrap
}
