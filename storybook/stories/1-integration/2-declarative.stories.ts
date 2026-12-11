import type { Meta, StoryObj } from '@storybook/html'
import {
  autoInit,
  createGenerativeArt,
  CSS_VARIABLES,
  APPEARANCE_VARIABLES,
  parseCSSVariables,
  semanticToCSSVariables,
} from '@engine/index'
import type { SemanticArtConfig } from '@engine/core/types'
import { ART_ARGS, ART_ARG_TYPES, autoDispose, pickAppearance, pickSemantic } from '../_art'
import type { ArtArgs } from '../_art'

/**
 * 声明式入口的三条路：`autoInit()` 扫 data 属性、`--ga-*` CSS 变量、`target` 选择器字符串。
 * 共同前提与本工作台其它页一致 —— 所有 `start()` 都推迟到节点插入 DOM 之后，
 * 理由见 `_art.ts` 文件头第 1 条。
 */

const meta: Meta<ArtArgs> = {
  title: '集成方式/声明式入口',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  tags: ['autodocs'],
}
export default meta
type Story = StoryObj<ArtArgs>

/** 两个 canvas，两套 data 属性，一次 `autoInit()` 全部接管 */
export const AutoInit: Story = {
  name: 'data-generative-art 自动扫描',
  render: (args) => {
    const stage = document.createElement('div')
    stage.className = 'ga-grid'

    const specs = [
      { preset: 'flow', attrs: { 'data-ga-density': '0.85', 'data-ga-energy': '0.2' } },
      {
        preset: 'aurora',
        attrs: {
          'data-ga-softness': '0.9',
          'data-ga-depth': '0.8',
          'data-ga-color': '#ff6b35',
          'data-ga-line-width': '3',
        },
      },
    ] as const

    const status = document.createElement('p')
    status.textContent = 'autoInit(): 扫描中…'
    for (const spec of specs) {
      const cell = document.createElement('div')
      cell.className = 'ga-cell'
      const label = document.createElement('div')
      label.className = 'ga-title'
      const h3 = document.createElement('h3')
      h3.textContent = `<canvas data-generative-art="${spec.preset}">`
      label.append(h3)
      const canvas = document.createElement('canvas')
      canvas.setAttribute('data-generative-art', spec.preset)
      canvas.setAttribute('data-ga-seed', String(args.seed))
      for (const [name, value] of Object.entries(spec.attrs)) canvas.setAttribute(name, value)
      canvas.style.height = '100%'
      const frame = document.createElement('div')
      frame.className = 'ga-frame'
      frame.append(canvas)
      cell.append(label, frame)
      stage.append(cell)
    }
    stage.append(status)

    requestAnimationFrame(() => {
      // scope 传本 story 的容器，不去扫整个 document —— 否则一个页面里多个 story 会互相抢实例。
      const result = autoInit(stage)
      status.textContent = `autoInit(): ${String(result.instances.size)} 个实例（期望 2）`
      autoDispose(stage, () => result.destroy())
    })
    return stage
  },
}

/** `--ga-*` 是继承下来的，所以变量写在祖先节点上也能被 canvas 读到 */
const CSS_SAMPLE: SemanticArtConfig = {
  density: 0.85,
  complexity: 0.3,
  energy: 0.2,
  softness: 0.9,
  depth: 0.7,
  rhythm: 0.4,
  turbulence: 0.15,
  focus: 0.6,
}

/**
 * 外观变量的样例基线。
 * 它必须和 CSS_SAMPLE 分开：八个 intent 键能被 `parseFloat` + clamp01 表达，
 * 而 `--ga-color` 是 token、`--ga-line-width` 不受 [0,1] 约束，
 * 用同一张表按 `name.replace('--ga-','')` 反查会得到 `undefined`。
 */
const CSS_APPEARANCE_SAMPLE = { color: '#ff6b35', lineWidth: 2.4 }

export const CssVariables: Story = {
  name: '--ga-* 变量 → parseCSSVariables',
  render: (args) => {
    const stage = document.createElement('div')
    stage.className = 'ga-stage'
    for (const name of CSS_VARIABLES) {
      if (APPEARANCE_VARIABLES.includes(name)) continue
      const key = name.replace('--ga-', '') as keyof SemanticArtConfig
      stage.style.setProperty(name, String(CSS_SAMPLE[key]))
    }
    stage.style.setProperty('--ga-color', CSS_APPEARANCE_SAMPLE.color)
    stage.style.setProperty('--ga-line-width', String(CSS_APPEARANCE_SAMPLE.lineWidth))

    const heading = document.createElement('div')
    heading.className = 'ga-title'
    const h3 = document.createElement('h3')
    h3.textContent = 'CSS 变量驱动'
    const readback = document.createElement('p')
    readback.textContent = 'parseCSSVariables(): 采样中…'
    heading.append(h3, readback)

    const frame = document.createElement('div')
    frame.className = 'ga-frame'
    const canvas = document.createElement('canvas')
    frame.append(canvas)

    const sheet = document.createElement('pre')
    sheet.textContent = semanticToCSSVariables({
      ...CSS_SAMPLE,
      appearance: CSS_APPEARANCE_SAMPLE,
    })

    stage.append(heading, frame, sheet)

    requestAnimationFrame(() => {
      const parsed = parseCSSVariables(canvas)
      const { appearance: fromCssAppearance, ...fromCssSemantic } = parsed
      const art = createGenerativeArt({
        target: canvas,
        preset: 'mesh',
        // 与 demo 页一致：显式配置覆盖 CSS 变量，CSS 只提供基线。
        semantic: { ...fromCssSemantic, ...pickSemantic(args) },
        appearance: { ...fromCssAppearance, ...pickAppearance(args) },
        seed: args.seed,
        renderer: args.renderer,
        animated: args.animated,
      })
      art.start()
      readback.textContent = `parseCSSVariables() → ${JSON.stringify(parsed)}`
      autoDispose(canvas, () => art.destroy())
    })
    return stage
  },
}

/** `target` 允许选择器字符串（`src/core/runtime.ts:172` resolveCanvas），此时实例必须在插入后创建 */
let selectorSeq = 0

export const SelectorTarget: Story = {
  name: 'target 传 CSS 选择器',
  render: (args) => {
    const id = `ga-story-${String(++selectorSeq)}`
    const stage = document.createElement('div')
    stage.className = 'ga-stage'

    const heading = document.createElement('div')
    heading.className = 'ga-title'
    const h3 = document.createElement('h3')
    h3.textContent = `target: '#${id}'`
    const note = document.createElement('p')
    note.textContent = '选择器在 start() 时解析；元素不存在则抛 Error'
    heading.append(h3, note)

    const frame = document.createElement('div')
    frame.className = 'ga-frame'
    const canvas = document.createElement('canvas')
    canvas.id = id
    frame.append(canvas)
    stage.append(heading, frame)

    requestAnimationFrame(() => {
      const art = createGenerativeArt({
        target: `#${id}`,
        preset: 'orbital',
        semantic: pickSemantic(args),
        seed: args.seed,
        renderer: args.renderer,
        animated: args.animated,
        maxDpr: args.maxDpr,
      })
      art.start()
      autoDispose(canvas, () => art.destroy())
    })
    return stage
  },
}
