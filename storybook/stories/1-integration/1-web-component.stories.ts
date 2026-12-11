import type { Meta, StoryObj } from '@storybook/html'
import {
  isWebComponentRegistered,
  OBSERVED_ATTRS,
  registerWebComponent,
  WEB_COMPONENT_TAG,
} from '@engine/index'
import { ART_ARGS, ART_ARG_TYPES, autoDispose } from '../_art'
import type { ArtArgs } from '../_art'

/**
 * `<generative-art>` 的 storybook 视角。
 *
 * 这一组页面**只观测、不断言**：权威判定在 `src/adapter/**.test.ts`（fake registry）与
 * M7 浏览器 lane。这里补的是该文件自认的证据边界（`src/adapter/web-component/index.ts`
 * 文件头 AC-008 = partial）之外的部分 —— 真实 `customElements` 升级时序、
 * Shadow DOM 里的 `<canvas>` 到底有没有出图。
 */

/** 八个语义属性名，与 `OBSERVED_ATTRS` 后八项同序 */
const SEMANTIC_ATTRS = [
  'density',
  'complexity',
  'energy',
  'softness',
  'depth',
  'rhythm',
  'turbulence',
  'focus',
] as const

/** `adapterStats()` 不在公开类型里（`src/index.ts` 只导出 `GenerativeArtElement = HTMLElement`），按需局部收窄 */
type StatsBearing = { adapterStats?: () => Record<string, unknown> }

function readStats(el: HTMLElement): Record<string, unknown> | null {
  return (el as unknown as StatsBearing).adapterStats?.() ?? null
}

function statText(stats: Record<string, unknown> | null, keys: readonly string[]): string {
  if (!stats) return 'adapterStats() 不可用（元素未升级或构建产物为旧版）'
  return keys.map((k) => `${k}=${String(stats[k] ?? '?')}`).join(' · ')
}

function el_(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  return node
}

/** 属性即配置：实例字段 + 八个语义字段全部写成 attribute */
function applyAttrs(target: HTMLElement, args: ArtArgs, preset: string): void {
  target.setAttribute('preset', preset)
  target.setAttribute('seed', String(args.seed))
  target.setAttribute('renderer', args.renderer)
  target.setAttribute('animated', String(args.animated))
  for (const key of SEMANTIC_ATTRS) {
    const value = args[key]
    if (value !== undefined) target.setAttribute(key, String(value))
  }
}

const meta: Meta<ArtArgs> = {
  title: '集成方式/web-component',
  argTypes: ART_ARG_TYPES,
  args: ART_ARGS,
  tags: ['autodocs'],
}
export default meta
type Story = StoryObj<ArtArgs>

export const Declarative: Story = {
  name: '属性即配置',
  render: (args) => {
    registerWebComponent()

    const stage = el_('div', 'ga-stage')
    const heading = el_('div', 'ga-title')
    const h3 = document.createElement('h3')
    h3.textContent = `<${WEB_COMPONENT_TAG}>`
    const note = document.createElement('p')
    note.textContent = `registered=${String(isWebComponentRegistered())} · observedAttributes=${String(
      OBSERVED_ATTRS.length,
    )}`
    heading.append(h3, note)

    const frame = el_('div', 'ga-frame')
    const wce = document.createElement(WEB_COMPONENT_TAG)
    applyAttrs(wce, args, 'rose')
    frame.append(wce)

    const stats = document.createElement('p')
    stats.textContent = 'adapterStats(): 采样中…'
    stage.append(heading, frame, stats)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        stats.textContent = `adapterStats(): ${statText(readStats(wce), [
          'connects',
          'initCount',
          'bindings',
          'surfaceCreations',
          'styleInjections',
        ])}`
      })
    })
    // disconnectedCallback 会按依赖序关掉整条 ledger，这里只需把元素摘掉。
    autoDispose(stage, () => wce.remove())
    return stage
  },
}

/**
 * M6-10 §12.3 的现场版：挂载后再连写 9 次 observed attribute，
 * 观测 `initCount` 是否仍为 1（旧实现是 rebuild-per-attribute）。
 * 尾部的判定文字只是读数提示，不能当门禁 —— 断言归测试。
 */
export const AttributeBatching: Story = {
  name: 'N 次属性写入 = 1 次 init',
  render: (args) => {
    registerWebComponent()

    const stage = el_('div', 'ga-stage')
    const heading = el_('div', 'ga-title')
    const h3 = document.createElement('h3')
    h3.textContent = '批量属性写入（spirograph）'
    const verdict = document.createElement('p')
    verdict.textContent = '采样中…'
    heading.append(h3, verdict)

    const frame = el_('div', 'ga-frame')
    const wce = document.createElement(WEB_COMPONENT_TAG)
    applyAttrs(wce, args, 'spirograph')
    frame.append(wce)
    stage.append(heading, frame)

    requestAnimationFrame(() => {
      // 连接后再写：每一次都是 attributeChangedCallback 的正经入口，而不是升级前的重放。
      for (const key of SEMANTIC_ATTRS) wce.setAttribute(key, '0.6')
      wce.setAttribute('density', '0.9')
      requestAnimationFrame(() => {
        const stats = readStats(wce)
        verdict.textContent = statText(stats, [
          'attributeChanges',
          'detachedChanges',
          'initCount',
          'rebuilds',
          'configEnqueues',
        ])
        const init = stats?.['initCount']
        if (init === 1) verdict.textContent += ' → 观测到单次 init（符合 §12.3）'
        else if (typeof init === 'number') verdict.textContent += ' → 与 §12.3 预期不符，请核对'
      })
    })
    autoDispose(stage, () => wce.remove())
    return stage
  },
}
