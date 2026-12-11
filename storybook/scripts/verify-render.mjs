/**
 * 浏览器侧的渲染取证模块 —— 由 Storybook dev server 直接伺服，`playwright-cli eval` 一行导入。
 *
 * 为什么不是 node 侧脚本：playwright-cli 的 `run-code --filename` 受 daemon 文件根守卫约束
 * （daemon 可能是从别的工程目录起来的），读不到本仓库路径；而本文件走 `/scripts/...` 这条
 * vite 静态路由，同源加载即可，取证逻辑改由页面里的隐藏 iframe 完成。
 *
 * 口径：只回答两件事 —— ①「story 的 iframe 里到底有没有画出非透明像素」
 * ②「同一条 story 只换 seed，画面是否改变」。不产出任何性能/画质结论
 * （墙钟结论只认 docs/baseline/2026-12-09/perf-baseline.json 的口径）。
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
 * 画布指纹：32×32 网格采样，统计非透明点数并做 FNV-1a 哈希。
 * 够判断「这两格是不是同一张图」，不做逐像素回归（那是 M7 视觉基线的事）。
 */
function fingerprint(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { note: 'no-2d-context', backing: [canvas.width, canvas.height] }
  const { width, height } = canvas
  const data = ctx.getImageData(0, 0, width, height).data
  let lit = 0
  let hash = 2166136261
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      const x = Math.floor(((gx + 0.5) / 32) * width)
      const y = Math.floor(((gy + 0.5) / 32) * height)
      const i = (y * width + x) * 4
      if (data[i + 3] > 0 || data[i] + data[i + 1] + data[i + 2] > 12) lit += 1
      for (let k = 0; k < 3; k++) {
        hash ^= data[i + k]
        hash = Math.imul(hash, 16777619)
      }
    }
  }
  const box = canvas.getBoundingClientRect()
  return {
    backing: [width, height],
    css: [Math.round(box.width), Math.round(box.height)],
    lit,
    hash: (hash >>> 0).toString(16),
    state: canvas.dataset.gaState || 'unmanaged',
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
  const { budgetMs = 8000, settleMs = 0 } = opts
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
    text: encodeURIComponent(text.slice(0, 90)),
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
    // 两串都全空时「相同」毫无意义（可能是两个空白），记下来供报告区分
    bothBlank: !lit(painted) && !lit(paintedB),
  }
  fa.remove()
  fb.remove()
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

  return JSON.stringify({
    indexStatus: res.status,
    storyCount: storyIds.length,
    docsCount,
    groups,
    audit,
    docsProbe,
    seedProbe,
  })
}
