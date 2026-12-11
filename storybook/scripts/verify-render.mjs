/**
 * 浏览器侧的渲染取证模块 —— 由 Storybook dev server 直接伺服，`playwright-cli eval` 一行导入。
 *
 * 为什么不是 node 侧脚本：playwright-cli 的 `run-code --filename` 受 daemon 文件根守卫约束
 * （daemon 可能是从别的工程目录起来的），读不到本仓库路径；而本文件走 `/scripts/...` 这条
 * vite 静态路由，同源加载即可，取证逻辑改由页面里的隐藏 iframe 完成。
 *
 * 口径：只回答五件事 —— ①「story 的 iframe 里到底有没有画出非透明像素」
 * ②「同一条 story 只换 seed，画面是否改变」
 * ③「appearance 四件套（主色/第二色/线宽/blendMode）经 args 进引擎后画面是否改变」
 * ④「`preset.material` 的声明值有没有**原样**落到画布的落笔参数上」（`presetStyleProbe`）
 * ⑤「声明式入口（`--ga-*` / `data-ga-*`）解出的外观有没有落到像素上」（绝对断言，无对照格）。
 * 不产出任何性能/画质结论（墙钟结论只认 docs/baseline/2026-12-09/perf-baseline.json 的口径）。
 *
 * 用法见 scripts/run-verify.py。
 */

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * 递归收集 canvas，包含 web-component 的 shadow root。
 *
 * 不能用 `instanceof HTMLCanvasElement`：本模块跑在 manager 页面，被采样的节点属于
 * iframe 的 realm，跨 realm 的 instanceof 一定为 false（实测会把 9 格全当成 0 canvas）。
 * 按 tagName + 能力判断，对两个 realm 都成立。
 */
function collectCanvases(root, acc) {
  for (const el of root.querySelectorAll('*')) {
    if (el.tagName === 'CANVAS' && typeof el.getContext === 'function') acc.push(el)
    if (el.shadowRoot) collectCanvases(el.shadowRoot, acc)
  }
  return acc
}

/**
 * 外观取证的目标色（曼哈顿距离 < `COLOR_TOL` 记一次命中）。
 * 阈值必须是 45 而不是 60：`#ff6b35` 与 `hsl(20,100%,50%)` 的曼哈顿距离实测 58，
 * 取 60 会让「hex 生效」和「hsl 生效」两种结论互相串色。
 */
const COLOR_TARGETS = [
  ['orange', [255, 107, 53]], // #ff6b35
  ['green', [18, 184, 134]], // #12b886
]
const COLOR_TOL = 45

/**
 * 画布指纹：32×32 网格采样，统计非透明点数并做 FNV-1a 哈希。
 * 够判断「这两格是不是同一张图」，不做逐像素回归（那是 M7 视觉基线的事）。
 *
 * `mean` 是 lit 采样的平均色，专为外观通道取证加的：只有 `differs` 布尔的话，
 * 「色带换了」和「动画相位差了一点」在报告里长得一样，而外观批次的结论必须是
 * 「颜色确实变了」而不是「两格不完全相同」。
 * `hit` 是每个目标色的命中采样数，用于**绝对**断言（声明式入口那条没有对照格，
 * 只能问「这一格里有多少像素就是那个橙色」）。
 */
function fingerprint(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { note: 'no-2d-context', backing: [canvas.width, canvas.height] }
  const { width, height } = canvas
  const data = ctx.getImageData(0, 0, width, height).data
  let lit = 0
  let sr = 0
  let sg = 0
  let sb = 0
  const hit = COLOR_TARGETS.map(() => 0)
  let hash = 2166136261
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      const x = Math.floor(((gx + 0.5) / 32) * width)
      const y = Math.floor(((gy + 0.5) / 32) * height)
      const i = (y * width + x) * 4
      if (data[i + 3] > 0 || data[i] + data[i + 1] + data[i + 2] > 12) {
        lit += 1
        sr += data[i]
        sg += data[i + 1]
        sb += data[i + 2]
        for (let t = 0; t < COLOR_TARGETS.length; t++) {
          const [tr, tg, tb] = COLOR_TARGETS[t][1]
          if (Math.abs(data[i] - tr) + Math.abs(data[i + 1] - tg) + Math.abs(data[i + 2] - tb) < COLOR_TOL) {
            hit[t] += 1
          }
        }
      }
      for (let k = 0; k < 3; k++) {
        hash ^= data[i + k]
        hash = Math.imul(hash, 16777619)
      }
    }
  }
  const box = canvas.getBoundingClientRect()
  const cs = canvas.ownerDocument.defaultView.getComputedStyle(canvas)
  return {
    backing: [width, height],
    css: [Math.round(box.width), Math.round(box.height)],
    lit,
    mean: lit ? [Math.round(sr / lit), Math.round(sg / lit), Math.round(sb / lit)] : null,
    hit,
    hash: (hash >>> 0).toString(16),
    state: canvas.dataset.gaState || 'unmanaged',
    // 声明式入口的「因」：这一格自己写了什么属性 / 继承到什么变量。
    // 只有像素结果的话，「该橙的橙了」和「本来全都橙」在报告里长得一样。
    declaredColor: canvas.dataset.gaColor ?? null,
    declaredLineWidth: canvas.dataset.gaLineWidth ?? null,
    cssColor: (cs.getPropertyValue('--ga-color') || '').trim() || null,
  }
}

/**
 * 在隐藏 iframe 里打开一条 story 并采样。
 *
 * 两个必须做对的细节：
 * 1. iframe **要有真实尺寸**：引擎用 `canvas.getBoundingClientRect()` 定 viewport
 *    （src/core/runtime.ts:183），`display:none` 量到 0×0 → 画布空白，会被误读为「引擎没出图」。
 * 2. iframe 尺寸取 **1400×900（真实窗口尺寸）**：`_art.ts` 把引擎绑在
 *    IntersectionObserver 上，没进视口的格子会在画第一帧前就 `pause()`。
 *    把 iframe 拉到 2200 高反而会把九宫格拉长到超出视口，报出一片 lit=0。
 *    因此这里不指望「看到全部」，而是用 canvas.dataset.gaState 区分
 *    `offscreen-paused`（装置行为）与 `no-frame-loop`（引擎行为）。
 * 另外 dev server 首次按需编译某个 story 模块可能慢过一帧：实测 `螺线族--epitrochoid`
 * 在「load + 固定 2200ms」口径下两次都只采到 Storybook 的 skeleton（body 无文本无 canvas），
 * 报告里就留下一行 `canvas=0 text=''`——看起来像「引擎没出图」，实际单独打开该 story
 * 立刻就能量到 lit=794/1024。（注：`.sb-preparing-story` 节点在 story 挂载后仍留在 DOM 里
 * 只隐藏不移除，不能当就绪信号。）
 *
 * 因此采样分两段轮询，缺一都会得出假结论：
 * 1. **等挂载**：轮询到出现 canvas 或文本。只做到这一步就采样会更糟 ——
 *    文本在 DOM 插入当刻就有了，而引擎的第一帧要到下一次 rAF 才提交，
 *    实测会把 `runtime-update` / `auto-init` / `harmonograph` 全报成 lit=0。
 * 2. **等出图**：再轮询到「任一格 lit>0」为止，或命中下面三个提前结束的条件 ——
 *    本页没有 canvas（纯文本 story）、所有格都处于 `no-frame-loop`（本来就不该画）、
 *    预算耗尽。预算耗尽仍全 0 才记入 blank，含义是「本口径内确实没画上」而不是「采早了」。
 */
async function shot(id, args, opts = {}) {
  const { budgetMs = 8000, settleMs = 0, textChars = 90 } = opts
  const frame = await open(id, args)
  const deadline = performance.now() + budgetMs
  let nodes = []
  let text = ''
  for (;;) {
    nodes = nodesOf(frame)
    text = textOf(frame)
    if (nodes.length > 0 || text) break
    if (performance.now() >= deadline) break
    await wait(250)
  }
  // docs 页需要：它的文本（argtypes 表格）立刻就有，而内嵌 story 的 canvas 是延迟挂的，
  // 不等一段就会采到「有文本、canvas=0」的假结果。
  if (settleMs > 0) {
    await wait(settleMs)
    nodes = nodesOf(frame)
    text = textOf(frame)
  }

  // 必须在 remove 之前采样：节点脱离文档后 getBoundingClientRect 全是 0×0，
  // 记下来的 css 尺寸就没意义了。
  let cells = nodes.map(fingerprint)
  while (cells.length > 0 && !cells.some((c) => (c.lit ?? 0) > 0)) {
    const states = new Set(cells.map((c) => c.state ?? '?'))
    if ([...states].every((s) => s === 'no-frame-loop')) break
    if (performance.now() >= deadline) break
    await wait(300)
    cells = nodes.map(fingerprint)
  }
  if (cells.length === 0 && !text)
    cells.push({ note: `not-mounted-${budgetMs}ms`, backing: [0, 0] })
  const out = {
    id: encodeURIComponent(id),
    args: args ? encodeURIComponent(args) : null,
    painted: cells,
    text: encodeURIComponent(text.slice(0, textChars)),
    canvases: nodes.length,
    paintedCount: cells.length,
  }
  frame.remove()
  return out
}

/** 开一个指到某条 story 的 iframe（尺寸口径见上方注释），等它的 load 事件 */
async function open(id, args) {
  const query = `viewMode=story&id=${encodeURIComponent(id)}${args ? `&args=${encodeURIComponent(args)}` : ''}`
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('title', `verify:${id}`)
  frame.style.cssText =
    'position:fixed;left:0;top:0;width:1400px;height:900px;border:0;opacity:0;pointer-events:none'
  frame.src = `/iframe.html?${query}`
  document.body.append(frame)
  await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }))
  return frame
}

const nodesOf = (frame) => (frame.contentDocument ? collectCanvases(frame.contentDocument, []) : [])
const textOf = (frame) =>
  frame.contentDocument ? (frame.contentDocument.body.innerText || '').trim() : ''

/**
 * 同一条 story 开两个 iframe（只差 args）并在**同一个同步块里**取两份指纹。
 *
 * 不能简单复用两次 `shot()`：那会先采完 A 再采完 B，两段轮询耗时不同，
 * 而动画 preset 的哈希本来就随帧变化 —— 实测 hilbert（GAP-040 已定为与 seed 无关）
 * 会因此报成「改变」，把采样噪声当成引擎结论。两边都 lit>0 后在同一 tick
 * 持续采样，两个引擎的启动时刻只差几毫秒，相位差异才会被压到结论以下。
 */
async function shotPair(id, argsA, argsB, budgetMs = 9000) {
  const [fa, fb] = await Promise.all([open(id, argsA), open(id, argsB)])
  const deadline = performance.now() + budgetMs
  const lit = (cells) => cells.some((c) => (c.lit ?? 0) > 0)
  for (;;) {
    const a = nodesOf(fa).map(fingerprint)
    const b = nodesOf(fb).map(fingerprint)
    // 不能写成 `a.length === 0 || lit(a)`：那样的话「还没挂载」也算就绪，
    // 首轮立刻退出，四个 probe 全部返空哈希（实测）。
    // 就绪 = 有 canvas 且已出图，或没 canvas 但已有文本（纯文本 story）。
    const ready = (cells, frame) => (cells.length > 0 ? lit(cells) : textOf(frame).length > 0)
    if (ready(a, fa) && ready(b, fb)) break
    if (performance.now() >= deadline) break
    await wait(250)
  }
  const painted = nodesOf(fa).map(fingerprint)
  const paintedB = nodesOf(fb).map(fingerprint)
  const out = {
    id: encodeURIComponent(id),
    argsA: encodeURIComponent(argsA),
    argsB: encodeURIComponent(argsB),
    hashA: painted.map((p) => p.hash ?? p.note).join(','),
    hashB: paintedB.map((p) => p.hash ?? p.note).join(','),
    differs: JSON.stringify(painted) !== JSON.stringify(paintedB),
    // 平均色与 lit 计数：外观批次的结论要落在「色变了 / 墨迹覆盖变了」，而不是只有 differs
    meanA: painted.map((p) => (p.mean ? p.mean.join(',') : '-')).join(';'),
    meanB: paintedB.map((p) => (p.mean ? p.mean.join(',') : '-')).join(';'),
    litA: painted.reduce((n, c) => n + (c.lit ?? 0), 0),
    litB: paintedB.reduce((n, c) => n + (c.lit ?? 0), 0),
    // 两串都全空时「相同」毫无意义（可能是两个空白），记下来供报告区分
    bothBlank: !lit(painted) && !lit(paintedB),
  }
  fa.remove()
  fb.remove()
  return out
}

/**
 * 落笔样式探针：在已出图的 story iframe 里包一层 `CanvasRenderingContext2D` 的
 * `stroke` / `fill` / 渐变工厂，采几帧后还原，记录**实际落到画布上**的
 * `strokeStyle` / `fillStyle` / 渐变色标 / `lineWidth` / `globalCompositeOperation`。
 *
 * 为什么 `fingerprint` 的 mean 不够：`preset.material` 这一级要证明的是「声明值原样生效」
 * （`#4488cc` 就是 `#4488cc`），而平均色会被 glow、透明度与背景混掉 —— 它只能说明「变了」，
 * 说不出「变成了声明的那个值」。这里直接读落笔参数，声明值与实测值可以逐字符对。
 *
 * 三个必须做对的细节：
 * 1. **等出图之后再挂钩**：第一帧在 `load` 前后就画完了，先挂钩会漏采。这里轮询到 lit>0 才挂钩。
 * 2. **必须同时包 `fill` 与渐变工厂**：legacy 的 band / points 类 preset（aurora）走的是
 *    `fill()`，且 `colorEnd` 存在时 `fillStyle` 是 `CanvasGradient` —— 只看 `stroke()` 会得到
 *    `calls=0` 的假「无落笔」（实测），`String(gradient)` 也只会得到 `[object CanvasGradient]`，
 *    所以色标要在 `addColorStop` 上取。
 * 3. **必须还原原型**：不还原会污染同一页面后续所有 probe（它们共用 iframe 的 realm）。
 */
async function strokeStyleProbe(id, args, opts = {}) {
  const { budgetMs = 9000, sampleMs = 700 } = opts
  const frame = await open(id, args)
  const deadline = performance.now() + budgetMs
  for (;;) {
    const cells = nodesOf(frame).map(fingerprint)
    if (cells.some((c) => (c.lit ?? 0) > 0)) break
    if (performance.now() >= deadline) break
    await wait(250)
  }
  const proto = frame.contentWindow.CanvasRenderingContext2D.prototype
  const strokes = new Set()
  const fills = new Set()
  const stops = new Set()
  const widths = new Set()
  const composites = new Set()
  const calls = { stroke: 0, fill: 0 }

  const originalStroke = proto.stroke
  proto.stroke = function patchedStroke(...rest) {
    calls.stroke += 1
    strokes.add(String(this.strokeStyle))
    widths.add(this.lineWidth)
    composites.add(this.globalCompositeOperation)
    return originalStroke.apply(this, rest)
  }
  const originalFill = proto.fill
  proto.fill = function patchedFill(...rest) {
    calls.fill += 1
    const style = this.fillStyle
    fills.add(typeof style === 'string' ? style : (style?.constructor?.name ?? String(style)))
    composites.add(this.globalCompositeOperation)
    return originalFill.apply(this, rest)
  }
  const gradientFactories = ['createLinearGradient', 'createRadialGradient']
  const originals = new Map()
  for (const name of gradientFactories) {
    const original = proto[name]
    originals.set(name, original)
    proto[name] = function patchedFactory(...rest) {
      const gradient = original.apply(this, rest)
      const addStop = gradient.addColorStop.bind(gradient)
      gradient.addColorStop = (offset, color) => {
        stops.add(String(color))
        return addStop(offset, color)
      }
      return gradient
    }
  }

  await wait(sampleMs)

  proto.stroke = originalStroke
  proto.fill = originalFill
  for (const [name, original] of originals) proto[name] = original

  const out = {
    id: encodeURIComponent(id),
    args: args ? encodeURIComponent(args) : null,
    calls,
    strokeStyles: [...strokes].sort(),
    fillStyles: [...fills].sort(),
    gradientStops: [...stops].sort(),
    lineWidths: [...widths].sort((a, b) => a - b),
    compositeOps: [...composites].sort(),
    lit: nodesOf(frame).reduce((n, c) => n + (fingerprint(c).lit ?? 0), 0),
  }
  frame.remove()
  return out
}

/** 把 story id 按分组前缀聚合成 `{ '入门/最小接入': 4, ... }` */
function groupOf(id) {
  return decodeURIComponent(id).split('--')[0]
}

export async function run() {
  const res = await fetch('/index.json')
  const index = await res.json()
  const entries = index.entries || {}
  const ids = Object.keys(entries)
  const groups = {}
  let docsCount = 0
  for (const id of ids) {
    if (entries[id]?.type === 'docs') docsCount += 1
    const g = groupOf(id)
    groups[g] = (groups[g] || 0) + 1
  }

  const storyIds = ids.filter((id) => entries[id]?.type !== 'docs')
  /** 只在 story（不含 docs 页）里按子串挑前 n 条 */
  const pick = (substr, n) =>
    storyIds.filter((id) => decodeURIComponent(id).includes(substr)).slice(0, n)
  const targets = [
    ...pick('最小接入', 4),
    ...pick('交互沙盘', 2),
    ...pick('web-component', 2),
    ...pick('声明式入口', 3),
    ...pick('档位与压力', 2),
    ...pick('基础曲线', 3),
    ...pick('螺线族', 2),
    ...pick('艺术曲线', 2),
  ]
  const audit = []
  for (const id of targets) audit.push(await shot(id))

  // autodocs 文档页：装了 @storybook/addon-docs 才会出现在 index.json 里。
  // 多给 1500ms 让内嵌 story 挂完（见 shot 的 settleMs 注释）。
  const docsIds = ids.filter((id) => entries[id]?.type === 'docs')
  const docsProbe = []
  for (const id of docsIds.slice(0, 2)) docsProbe.push(await shot(id, null, { settleMs: 1500 }))

  // seed 敏感性：同一条 story 只换 seed，比较指纹。必须走 shotPair（同一个同步块取两份），
  // 否则差值里混着动画相位，结论不成立。
  // ⚠ 同块只保证「一次运行内」两侧可比；**跨次重跑**左侧哈希会变（实测：flow 基线格两轮
  // e99b79a8 → 99ddb9a1，静态的 hilbert / organic 则逐字符稳定）。所以本节只能同次内成对读，
  // 不可把某次的哈希抄下来当回归基线；seed 的权威证据是 seed-determinism story 与 src/determinism.test.ts。
  const seedProbe = []
  const seedTargets = [
    ...pick('分形曲线--hilbert', 1),
    ...pick('基础曲线--flow', 1),
    ...pick('基础曲线--organic', 1),
    ...pick('基础曲线--aurora', 1),
  ]
  for (const id of seedTargets) {
    seedProbe.push(await shotPair(id, 'seed:20261211', 'seed:7'))
  }

  // 外观通道：只差 appearance args 的两个 iframe 同块取指纹（口径与 seedProbe 一致）。
  // 每条都成对给出「基线 vs 覆盖」，所以「控件没生效」和「生效了但画面没变」能分开。
  const playground = pick('交互沙盘--playground', 1)[0]
  const aurora = pick('基础曲线--aurora', 1)[0]
  const APPEARANCE_PAIRS = [
    ['主色', playground, '', 'appearanceColor:#ff6b35'],
    ['线宽', playground, '', 'appearanceLineWidth:8'],
    [
      '第二色参与 OKLab 渐变',
      playground,
      'appearanceColor:#ff6b35',
      'appearanceColor:#ff6b35;appearanceColorSecondary:#12b886',
    ],
    ['blendMode', playground, '', 'appearanceBlendMode:multiply'],
    ['非 hex 颜色（rgb）', playground, 'appearanceColor:#ff6b35', 'appearanceColor:rgb(255,0,0)'],
    // aurora 不在 pipeline 白名单里 → 这条走的是 legacy builders + applyAppearanceToScene shim
    ['legacy 路径覆盖', aurora, '', 'appearanceColor:#ff6b35;appearanceLineWidth:6'],
  ]
  const appearanceProbe = []
  for (const [name, id, argsA, argsB] of APPEARANCE_PAIRS) {
    if (!id) continue
    appearanceProbe.push({ name, ...(await shotPair(id, argsA, argsB)) })
  }

  // 声明式入口（`--ga-*` 变量 / `data-ga-*` 属性）没有 args 可对照 —— 值是 story 自己写死的。
  // 所以这里做的是**绝对**断言：该橙的格子必须真橙（hit[orange] 占 lit 的比例），
  // 该跟随 preset 的格子必须不橙。同时把页面回显的 `parseCSSVariables() → {…}` 文本一起落盘，
  // 这样「CSS 解出的配置」与「像素结果」两条证据链在同一份报告里对得上。
  // ⚠ 回显必须放宽到 700 字符：`parseCSSVariables()` 返回的对象里 appearance 排在八个 intent
  // 键之后，默认的 90 字符正好把它截掉 —— 而这条断言要的偏偏就是 color / lineWidth。
  const DECLARATIVE_IDS = [
    ...pick('声明式入口--css-variables', 1),
    ...pick('声明式入口--auto-init', 1),
  ]
  const declarativeProbe = []
  for (const id of DECLARATIVE_IDS) {
    if (!id) continue
    declarativeProbe.push(await shot(id, null, { settleMs: 1200, textChars: 700 }))
  }

  // preset.material 这一级：直接读画布上的落笔参数，证明「声明值原样生效」而不是「颜色变了」。
  // 默认格 = 只有 preset 声明（用户未传 appearance）；覆盖格 = 用户 appearance 压过声明。
  const PRESET_STYLE_TARGETS = [
    ['flow（pipeline）默认', playground, ''],
    ['flow + 用户主色', playground, 'appearanceColor:#ff6b35'],
    ['aurora（legacy）默认', aurora, ''],
    ['aurora + 用户主色', aurora, 'appearanceColor:#ff6b35'],
  ]
  const presetStyleProbe = []
  for (const [name, id, args] of PRESET_STYLE_TARGETS) {
    if (!id) continue
    presetStyleProbe.push({ name, ...(await strokeStyleProbe(id, args)) })
  }

  return JSON.stringify({
    indexStatus: res.status,
    storyCount: storyIds.length,
    docsCount,
    groups,
    audit,
    docsProbe,
    seedProbe,
    appearanceProbe,
    presetStyleProbe,
    declarativeProbe,
  })
}
