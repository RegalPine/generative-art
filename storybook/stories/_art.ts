/**
 * stories 共用的挂载helper。
 *
 * 三件事必须在同一个地方做对，否则工作台本身就会误导人：
 *
 * 1. **延后 start()**。`createGenerativeArt().start()` 会用
 *    `canvas.getBoundingClientRect()` 决定 viewport 与 backing store 尺寸
 *    （`src/core/runtime.ts:183` `updateViewport`）。而 Storybook 是在 render
 *    函数**返回之后**才把节点插进 iframe 的 DOM，所以同步 start() 量到的是 0×0，
 *    画布永远空白。这里用一次 requestAnimationFrame 把 start 推到插入之后。
 * 2. **回收引擎**。html 渲染器没有 React 那样的 unmount 钩子（`@storybook/html` v11
 *    只导出类型，不提供 useEffect/mount），改一次 controls 就会新建一个实例，
 *    旧实例的 rAF 循环仍在跑。处置：每次新挂载前清理「已脱离文档」的实例
 *    （`canvas.isConnected === false`），并把引擎生命周期绑到 IntersectionObserver —
 *    滚出视口即 pause，回到视口即 resume。
 * 3. **说清楚实际用了哪个后端**。`config.renderer` 目前经 `resolveSelection(..., 'preferred')`
 *    全部解析为 Canvas2D（GAP-005 的处置说明见 `src/core/types.ts:68-79`），
 *    所以 HUD 同时显示「请求值 / 能力探测值 / 性能档位」，不把请求值当作实际值。
 */

import {
  BUILT_IN_PRESETS,
  createGenerativeArt,
  DEFAULT_SEMANTIC,
  detectBestRenderer,
  detectInitialTier,
  getTierConfig,
} from '@engine/index'
import type { GenerativeArt, GenerativeArtConfig, SemanticArtConfig } from '@engine/core/types'
import type { AppearanceConfig, BlendMode } from '@engine/index'
import type { ArgTypes } from '@storybook/html'

/** 八个语义参数键，与 `src/adapter/auto/index.ts:62` 的 data-attribute 清单同序 */
export const SEMANTIC_KEYS = [
  'density',
  'complexity',
  'energy',
  'softness',
  'depth',
  'rhythm',
  'turbulence',
  'focus',
] as const satisfies readonly (keyof SemanticArtConfig)[]

/**
 * 「未设置」在 select 控件里的占位值。
 * 空串在 Storybook 的下拉里显示为可选项但语义模糊，且和 color picker 的空默认撞车，
 * 所以用一个不可能成为合法 CSS 值的中文哨兵。
 */
export const APPEARANCE_UNSET = '（跟随 preset）'

export interface ArtArgs extends SemanticArtConfig {
  seed: number
  renderer: NonNullable<GenerativeArtConfig['renderer']>
  animated: boolean
  maxDpr: number
  /** 外观：线条主色（'' = 不覆盖） */
  appearanceColor: string
  /** 外观：色带第二色，只在主色已设置时参与 OKLab 渐变 */
  appearanceColorSecondary: string
  /** 外观：线宽（DIP），0 = 不覆盖 */
  appearanceLineWidth: number
  /** 外观：混合模式（{@link APPEARANCE_UNSET} = 不覆盖） */
  appearanceBlendMode: string
}

export const ART_ARGS: ArtArgs = {
  ...DEFAULT_SEMANTIC,
  seed: 20261211,
  renderer: 'auto',
  animated: true,
  maxDpr: 2,
  appearanceColor: '',
  appearanceColorSecondary: '',
  appearanceLineWidth: 0,
  appearanceBlendMode: APPEARANCE_UNSET,
}

export const BLEND_MODE_OPTIONS: readonly BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'soft-light',
  'hard-light',
  'color-dodge',
  'color-burn',
]

/** 中文语义名，用于 controls 面板与 HUD 标签 */
const SEMANTIC_LABELS: Record<(typeof SEMANTIC_KEYS)[number], string> = {
  density: '密度',
  complexity: '复杂度',
  energy: '能量',
  softness: '柔和度',
  depth: '纵深',
  rhythm: '节奏',
  turbulence: '湍流',
  focus: '聚焦',
}

/**
 * controls 定义：语义参数一律 0–1 range（引擎侧 `normalizeSemantic` 会 clamp01，
 * 面板先把可表达的范围收窄到合法区间，避免调出「看起来没反应」的无效值）。
 */
export const ART_ARG_TYPES = {
  ...Object.fromEntries(
    SEMANTIC_KEYS.map((key) => [
      key,
      {
        name: `${SEMANTIC_LABELS[key]} (${key})`,
        description: '语义参数，经 `src/domain` 的 normalizeSemantic 归一化后驱动各 stage。',
        table: { category: '语义参数', defaultValue: { summary: String(DEFAULT_SEMANTIC[key]) } },
        control: { type: 'range', min: 0, max: 1, step: 0.01 },
      },
    ]),
  ),
  seed: {
    description:
      '确定性种子。同 preset + 同 semantic + 同 seed 必须产出同一张图（见 `src/determinism.test.ts`）。',
    table: { category: '实例配置', defaultValue: { summary: String(ART_ARGS.seed) } },
    control: { type: 'number', step: 1 },
  },
  renderer: {
    description:
      "后端**请求值**。当前一律解析为 Canvas2D（GAP-005 处置），'webgl'/'webgpu' 尚未接线，见 `src/core/types.ts` 字段注释。",
    table: { category: '实例配置' },
    control: 'select',
    options: ['auto', 'canvas2d', 'webgl', 'webgpu'],
  },
  animated: {
    description:
      '是否起帧循环。false 时 `runtime.ts:236` 连第一帧都不绘制（公开 API 无「渲染单帧」入口），画布保持空白；要静态图请用 story「静态帧」里的单帧补偿路径。',
    table: { category: '实例配置' },
    control: 'boolean',
  },
  maxDpr: {
    description: 'devicePixelRatio 上限，默认 2；影响 backing store 尺寸而非 CSS 尺寸。',
    table: { category: '实例配置' },
    control: { type: 'number', min: 1, max: 4, step: 0.5 },
  },
  appearanceColor: {
    description:
      '外观覆盖：线条主色。空串 = 不覆盖，由 preset 自己的配色决定（flow 是 `hsl(210, 70%, …)` 渐变）。' +
      '只给主色时是纯色；同时给第二色才会在两端之间做 OKLab 感知渐变。',
    table: { category: '外观参数', defaultValue: { summary: APPEARANCE_UNSET } },
    control: 'text',
  },
  appearanceColorSecondary: {
    description: '外观覆盖：色带第二色。仅在主色非空时生效。',
    table: { category: '外观参数', defaultValue: { summary: APPEARANCE_UNSET } },
    control: 'text',
  },
  appearanceLineWidth: {
    description:
      '外观覆盖：线宽（DIP）。0 = 不覆盖。' +
      '在 pipeline 路径（flow）作用于全部线条；在 legacy 路径只作用于 curve/line 命令，' +
      '不会把 filled-curve 的色带宽或 points 的点半径一起改掉（见 `src/scene/appearance-override.ts`）。',
    table: { category: '外观参数', defaultValue: { summary: APPEARANCE_UNSET } },
    control: { type: 'number', min: 0, max: 20, step: 0.2 },
  },
  appearanceBlendMode: {
    description:
      '外观覆盖：混合模式。legacy 路径会写到每条 draw command；' +
      '未列出的名字由 renderer 兜底为 source-over。CSS 侧没有对应变量（`--ga-blend-mode` 故意不存在）。',
    table: { category: '外观参数', defaultValue: { summary: APPEARANCE_UNSET } },
    control: 'select',
    options: [APPEARANCE_UNSET, ...BLEND_MODE_OPTIONS],
  },
} satisfies ArgTypes<ArtArgs>

/** preset id → `metadata`（英文名/描述/标签），取自唯一权威源 `BUILT_IN_PRESETS` */
const PRESET_METADATA = new Map(BUILT_IN_PRESETS.map((p) => [p.id, p.metadata]))

export const PRESET_IDS = BUILT_IN_PRESETS.map((p) => p.id)

interface Mount {
  canvas: HTMLCanvasElement
  art: GenerativeArt
  /** 两种观察者都要能 disconnect，所以是「联合元素的数组」而不是「数组或观察者的联合」 */
  observers: Array<IntersectionObserver | ResizeObserver>
  raf: number
  /** 首次 rAF 是否已执行。未执行的挂载还住在内存里（同一次 render 返回的 grid 子节点），不能被 prune 误杀 */
  started: boolean
}

/** 当前仍待回收的挂载实例；切换 story / 改 args 时按 isConnected 回收 */
const live = new Set<Mount>()

function pruneDetached(): void {
  for (const m of [...live]) {
    // started === false 意味着它的 rAF 还没跑，节点可能只是「本轮 render 尚未插入」，
    // 例如一个对比网格里先后创建的多个 cell —— 跳过，交给自己的 rAF 判定。
    if (m.started && !m.canvas.isConnected) release(m)
  }
}

function release(m: Mount): void {
  cancelAnimationFrame(m.raf)
  for (const o of m.observers) o.disconnect()
  m.art.destroy()
  live.delete(m)
}

/** 全局回收（供 story 的按钮或页面卸载调用） */
export function disposeAll(): void {
  for (const m of [...live]) release(m)
}

/**
 * 节点脱离文档时执行一次 `dispose`。
 *
 * html 渲染器没有 unmount 钩子，而集成类 story（`autoInit` / web component）自己持有引擎，
 * 进不了上面的 `live` 表。用一帧一帧的 `isConnected` 轮询换回同等效果：
 * 只在节点还活着时跑，代价是一帧一次布尔判断。
 */
export function autoDispose(node: Node, dispose: () => void): void {
  const tick = (): void => {
    if (!node.isConnected) {
      dispose()
      return
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', disposeAll)
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

function hudRow(list: HTMLElement, label: string, value: string): HTMLElement {
  const dt = el('dt')
  dt.textContent = label
  const dd = el('dd')
  dd.textContent = value
  list.append(dt, dd)
  return dd
}

export interface MountOptions {
  /** 覆盖标题（默认取 preset 的 `metadata.name`） */
  title?: string
  /** 覆盖说明（默认取 preset 的 `metadata.description`） */
  description?: string
  /** 覆盖请求的 preset（一般由第一个实参给出） */
  preset?: string
  /** 右上角附加标记，如「静态帧」「WebGL 请求」 */
  flag?: string
  /** 固定画布高度（px）；默认撑满可用空间 */
  height?: number
  /** 直接指定 canvas 尺寸而不是撑满容器（用于精确像素对照） */
  size?: { width: number; height: number }
  /** 覆盖/追加引擎配置（优先级高于 args） */
  config?: Omit<Partial<GenerativeArtConfig>, 'target' | 'preset'>
  /**
   * 「只提交一帧」的工程实现：正常起帧循环，绘制过一帧之后立刻 `pause()`。
   *
   * 不能用 `config.animated: false` 表达这个意图 —— `src/core/runtime.ts:236` 在
   * `animated === false` 时跳过 `scheduler.start(frame)`，而 `start()` 里的
   * `rebuild()` 只建场景不绘制，公开 API 也没有「渲染一帧」的入口，
   * 结果画布始终空白。见 story「静态帧」里两格并排的实测对照。
   */
  singleFrame?: boolean
  /** 布局：'stage' 独占一页（默认），'cell' 用于同屏对比网格 */
  layout?: 'stage' | 'cell'
  /** 是否显示 HUD，默认 true */
  hud?: boolean
  /** semantic 取值来源，默认 args 的八个键 */
  semantic?: SemanticArtConfig
  /**
   * 拿到引擎句柄的回调。需要直接驱动 `update()/setPreset()/pause()`
   * 而不是重建实例的 story（热更新类）从这里接入；
   * 第二个实参是本次舞台根节点，便于把控件插进同一布局。
   */
  onMount?: (art: GenerativeArt, host: HTMLElement) => void
}

/**
 * 创建「一帧舞台」：标题行 + 画布 + HUD，并接管引擎生命周期。
 * 返回的节点由 Storybook 插入 DOM，本函数内部负责 start/observe/destroy。
 */
export function mountArt(args: ArtArgs, options: MountOptions & { preset?: string } = {}): Node {
  pruneDetached()
  const presetId = options.preset ?? 'flow'
  const meta = PRESET_METADATA.get(presetId)
  const cell = options.layout === 'cell'

  const stage = el('div', cell ? 'ga-cell' : 'ga-stage')
  // 生效值而不是 args 原值：`options.config` 的优先级高于 args（见下方 createGenerativeArt 的展开顺序），
  // 读错一个来源就会把「已起帧循环」误标到 animated:false 的格子上。
  const animated = options.config?.animated ?? args.animated
  const heading = el('div', 'ga-title')
  const h3 = el('h3')
  h3.textContent = options.title ?? meta?.name ?? presetId
  const desc = el('p')
  desc.textContent = cell
    ? (options.description ?? '')
    : (options.description ?? meta?.description ?? '')
  heading.append(h3)
  if (desc.textContent) heading.append(desc)
  if (options.flag) {
    const flag = el('span', 'ga-flag')
    flag.textContent = options.flag
    heading.append(flag)
  }

  const frame = el('div', 'ga-frame')
  const canvas = el('canvas')
  frame.append(canvas)

  if (options.size) {
    canvas.style.width = `${options.size.width}px`
    canvas.style.height = `${options.size.height}px`
    frame.style.flex = 'none'
    frame.style.width = `${options.size.width}px`
    frame.style.height = `${options.size.height}px`
  } else if (options.height) {
    frame.style.flex = 'none'
    frame.style.height = `${options.height}px`
  }

  const hud = el('dl', 'ga-hud')
  const showHud = options.hud !== false
  const fpsCell = showHud ? hudRow(hud, 'rAF', '—') : null
  if (showHud) {
    const tier = detectInitialTier()
    hudRow(hud, 'preset', presetId)
    // 打的是**控件原值**而不是 `normalizeAppearance` 之后的生效值（clamp 到 [0.1, 512] 发生在
    // 引擎侧，所以 `appearanceLineWidth: 520` 在这里仍显示 520）。取证脚本靠它区分
    // 「控件没值」和「值没传到引擎」这两类完全不同的空白。
    hudRow(hud, '外观', JSON.stringify(pickAppearance(args) ?? APPEARANCE_UNSET))
    hudRow(hud, '请求后端', args.renderer)
    hudRow(hud, '能力探测', detectBestRenderer())
    hudRow(hud, '档位', `Tier ${tier} · ${getTierConfig(tier).label}`)
    frame.append(hud)
  }

  stage.append(heading, frame)

  const art = createGenerativeArt({
    target: canvas,
    preset: presetId,
    semantic: options.semantic ?? pickSemantic(args),
    appearance: pickAppearance(args),
    seed: args.seed,
    renderer: args.renderer,
    animated,
    maxDpr: args.maxDpr,
    ...options.config,
  })

  const mount: Mount = { canvas, art, observers: [], raf: 0, started: false }
  live.add(mount)
  options.onMount?.(art, stage)

  mount.raf = requestAnimationFrame(() => {
    // 此刻节点已在 iframe 内，getBoundingClientRect 才量得到真实尺寸。
    if (!canvas.isConnected) {
      // 本轮 render 的节点最终没被插入（例如 story 立刻被切走）——就地回收，不起帧循环。
      release(mount)
      return
    }
    mount.started = true
    art.start()
    /**
     * 把引擎状态写到 canvas 的 dataset，供取证脚本与 M7 快照判断。
     *
     * 区分两种看起来一样但含义完全不同的空白：
     * - `no-frame-loop`：`animated: false`，引擎本来就不画（真缺陷/真行为）。
     * - `offscreen-paused`：被 IntersectionObserver 暂停，滚回视口就会画（装置行为）。
     * 没有这个标记，取证只能把两者混为「没出图」。
     */
    canvas.dataset.gaState = animated === false ? 'no-frame-loop' : 'running'
    if (!showHud) return

    const backing = hudRow(hud, '尺寸', '—')
    const report = (): void => {
      const rect = canvas.getBoundingClientRect()
      backing.textContent = `${Math.round(rect.width)}×${Math.round(rect.height)} · ${canvas.width}×${canvas.height}`
    }
    report()

    if (animated === false) {
      // 没有帧循环可管：不挂 IntersectionObserver / ResizeObserver，
      // 否则 IO observe() 后的首次回调会把 gaState 改成 running，把「引擎本来就不画」
      // 这个关键证据抹掉。
      if (fpsCell) fpsCell.textContent = '未起帧循环'
      return
    }

    if (options.singleFrame) {
      // 故意不挂 IntersectionObserver：它 observe() 后的首次回调一定 isIntersecting=true，
      // 会把刚 pause() 的引擎又 resume() 回去，「一帧」就白冻了。
      const setStatus = (value: string): void => {
        if (fpsCell) fpsCell.textContent = value
      }
      setStatus('提交一帧中')
      let ticks = 0
      const freeze = (): void => {
        if (ticks < 2) {
          ticks += 1
          mount.raf = requestAnimationFrame(freeze)
          return
        }
        art.pause()
        canvas.dataset.gaState = 'frozen'
        setStatus('已暂停（单帧）')
      }
      mount.raf = requestAnimationFrame(freeze)
      return
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            art.resume()
            canvas.dataset.gaState = 'running'
          } else {
            art.pause()
            canvas.dataset.gaState = 'offscreen-paused'
          }
        }
      },
      { rootMargin: '120px' },
    )
    io.observe(canvas)
    mount.observers.push(io)

    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      art.resize(rect.width, rect.height)
      report()
    })
    ro.observe(canvas)
    mount.observers.push(ro)

    if (!fpsCell) return
    let frames = 0
    let last = performance.now()
    const tick = (): void => {
      mount.raf = requestAnimationFrame(tick)
      frames += 1
      const now = performance.now()
      if (now - last < 500) return
      fpsCell.textContent = String(Math.round((frames * 1000) / (now - last)))
      frames = 0
      last = now
    }
    mount.raf = requestAnimationFrame(tick)
  })

  return stage
}

/** 从 args 里取出八个语义键（去掉实例配置键），交给引擎的 semantic 字段 */
export function pickSemantic(args: ArtArgs): SemanticArtConfig {
  const out: SemanticArtConfig = {}
  for (const key of SEMANTIC_KEYS) {
    const value = args[key]
    if (value !== undefined) out[key] = value
  }
  return out
}

/**
 * 把四个外观控件的「未设置」哨兵（''、0、APPEARANCE_UNSET）折叠回 undefined。
 *
 * 全未设置时返回 **undefined 而不是 `{}`**：`update()` 按字段合并，空对象虽然等价于无覆盖，
 * 但传 undefined 才让「这一路没有外观配置」在 HUD 和 story 代码里都读得出来。
 */
export function pickAppearance(args: ArtArgs): AppearanceConfig | undefined {
  // 逐字段可变草稿：`AppearanceConfig` 的字段是 readonly（契约不可变），
  // 剥掉 readonly 的写法和 `normalizeAppearance` 内部一致，不另造类型。
  const out: { -readonly [K in keyof AppearanceConfig]: AppearanceConfig[K] } = {}
  const color = args.appearanceColor.trim()
  if (color) out.color = color
  const secondary = args.appearanceColorSecondary.trim()
  if (secondary) out.colorSecondary = secondary
  if (args.appearanceLineWidth > 0) out.lineWidth = args.appearanceLineWidth
  if (
    args.appearanceBlendMode &&
    args.appearanceBlendMode !== APPEARANCE_UNSET &&
    (BLEND_MODE_OPTIONS as readonly string[]).includes(args.appearanceBlendMode)
  ) {
    out.blendMode = args.appearanceBlendMode as BlendMode
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/**
 * 同屏对比用的单元（不占 100vh 舞台），配合 {@link mountGrid}。
 * `title` 默认取 preset id，不取 `metadata.name` —— 并排时 id 比 display name 更易对数。
 */
export function mountCell(presetId: string, args: ArtArgs, options: MountOptions = {}): Node {
  return mountArt(args, {
    title: presetId,
    ...options,
    preset: presetId,
    layout: 'cell',
  })
}

export interface GridCell {
  preset: string
  /** 单元格标题，默认用 preset id */
  title?: string
  options?: MountOptions
}

/** 把多个 cell 排进自适应网格；用于「后端对比」「seed 确定性」「多实例压力」 */
export function mountGrid(args: ArtArgs, cells: readonly GridCell[]): Node {
  const grid = el('div', 'ga-grid')
  for (const cell of cells) {
    grid.append(mountCell(cell.preset, args, { title: cell.title ?? cell.preset, ...cell.options }))
  }
  return grid
}

/**
 * 说明型页面：把代码片段渲染成 `<pre>`（用 textContent 而非 innerHTML，无需手写转义）。
 * 只用于「入门 / 集成方式」两组，不承载渲染验证。
 */
export function docBlock(sections: readonly { heading: string; body: string }[]): Node {
  const root = el('div', 'ga-doc')
  for (const section of sections) {
    const h4 = el('h4')
    h4.textContent = section.heading
    const pre = el('pre')
    pre.textContent = section.body
    root.append(h4, pre)
  }
  return root
}
