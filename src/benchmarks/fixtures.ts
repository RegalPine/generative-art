/**
 * 渲染路径基准夹具（M0 / D-2，T0-20）。
 *
 * 为什么需要 stub-ctx：`vitest.config.ts` 的 `environment` 是 `'node'`，无真实
 * Canvas2D，且 Playwright 不在 `devDependencies`（RSK-IMP-013）。因此本 harness 用
 * **记录调用次数的 no-op context** 驱动**真实**生产代码路径，测的是 CPU 提交成本，
 * **不含光栅化成本**（GAQ-06-01 §5.3 / PGOV-014 / RSK-IMP-022）。
 *
 * 必须驱动真实链路而非重实现：8 个具名 preset 的场景构建函数（`buildFlow` /
 * `buildMesh` / `buildOrbital` / `buildAtmosphere`）是 `src/core/runtime.ts` 的
 * **模块私有函数**（L328 / L512 / L471 / L559，未 export），从外部无法调用。
 * 唯一忠实入口是 `createGenerativeArt().start()`。
 *
 * 固定项（GAQ-06-01 PGOV-022「建立固定基准场景」）：
 *   - `seed` 显式传入，**不使用**默认 `Date.now()`（`core/config.ts:55` → GAP-033）
 *   - viewport 1280×720、dpr 1
 */

/** 固定 seed —— 保证跨运行可复现（PGOV-022） */
export const FIXED_SEED = 20261209

/** 固定视口（PGOV-022） */
export const BENCH_VIEWPORT = { width: 1280, height: 720, dpr: 1 } as const

/** 计划 D-1 点名必须覆盖的 context 方法 */
export const REQUIRED_CTX_METHODS = [
  'save',
  'restore',
  'setTransform',
  'clearRect',
  'beginPath',
  'moveTo',
  'lineTo',
  'bezierCurveTo',
  'closePath',
  'stroke',
  'fill',
  'arc',
  'createLinearGradient',
  'createRadialGradient',
] as const

/** 计划 D-1 点名必须计数的 context 属性（写入次数） */
export const REQUIRED_CTX_PROPS = [
  'shadowBlur',
  'shadowColor',
  'globalAlpha',
  'globalCompositeOperation',
] as const

/** 计划清单之外、由 canvas2d.ts 实际使用补全的方法 */
export const EXTRA_CTX_METHODS = [
  'scale',
  'fillRect',
  'strokeRect',
  'translate',
  'rotate',
  'drawImage',
  'measureText',
  'quadraticCurveTo',
  'rect',
  'setLineDash',
  'clip',
  'isPointInPath',
] as const

/** stub 上显式实现的全部方法（REQUIRED ∪ EXTRA） */
export const STUB_CTX_METHODS: readonly string[] = [...REQUIRED_CTX_METHODS, ...EXTRA_CTX_METHODS]

/** stub context 的调用记录器 */
export interface StubRecorder {
  /** 方法调用次数（含渐变对象的 addColorStop） */
  readonly calls: Map<string, number>
  /** 属性写入次数 */
  readonly sets: Map<string, number>
  /** 属性读取次数 */
  readonly gets: Map<string, number>
  /** 未在显式清单内、由 Proxy 兜底捕获的成员（用于证明覆盖完整性） */
  readonly unplanned: Set<string>
  /** 本次 render 内递增的 draw 计数快照点 */
  snapshot(): { calls: number; sets: number }
}

/**
 * 创建 no-op Canvas2D context。
 *
 * 显式实现计划 D-1 点名的成员，并用 Proxy 兜底其余任意成员 —— 兜底命中会记入
 * `unplanned`，从而**可证明**清单是否完整（而不是靠猜）。
 */
export function createStubContext(): { ctx: CanvasRenderingContext2D; recorder: StubRecorder } {
  const calls = new Map<string, number>()
  const sets = new Map<string, number>()
  const gets = new Map<string, number>()
  const unplanned = new Set<string>()
  const store = new Map<string, unknown>()

  const bump = (map: Map<string, number>, key: string): void => {
    map.set(key, (map.get(key) ?? 0) + 1)
  }

  /** 渐变对象：可被赋给 fillStyle/strokeStyle，并支持 addColorStop */
  const makeGradient = (): unknown => {
    const gradient: Record<string, unknown> = {}
    gradient['addColorStop'] = (): void => {
      bump(calls, 'addColorStop')
    }
    return new Proxy(gradient, {
      get(target, prop) {
        if (typeof prop !== 'string') return undefined
        if (prop in target) return (target as Record<string, unknown>)[prop]
        unplanned.add(`gradient.${prop}`)
        return (): undefined => undefined
      },
    })
  }

  const base: Record<string, unknown> = {}
  for (const method of REQUIRED_CTX_METHODS) {
    base[method] = (...args: unknown[]): unknown => {
      bump(calls, method)
      if (method === 'createLinearGradient' || method === 'createRadialGradient') {
        void args
        return makeGradient()
      }
      return undefined
    }
  }
  // canvas2d.ts 实际还用到但计划清单未列出的绘制成员（由代码 grep 补全）
  for (const method of [
    'scale',
    'fillRect',
    'strokeRect',
    'translate',
    'rotate',
    'drawImage',
    'measureText',
    'quadraticCurveTo',
    'rect',
    'setLineDash',
    'clip',
    'isPointInPath',
  ]) {
    if (base[method]) continue
    base[method] = (...args: unknown[]): unknown => {
      bump(calls, method)
      void args
      if (method === 'measureText') return { width: 0 }
      return undefined
    }
  }

  const target: Record<string | symbol, unknown> = base
  const ctx = new Proxy(target, {
    get(obj, prop) {
      if (typeof prop !== 'string') return obj[prop]
      if (prop in obj) {
        const value = obj[prop]
        if (typeof value === 'function') return value
        bump(gets, prop)
        return value
      }
      if (store.has(prop)) {
        bump(gets, prop)
        return store.get(prop)
      }
      unplanned.add(prop)
      // 未预期成员：返回可调用对象，避免 harness 崩溃并把问题暴露成计数
      const proxyValue = (): undefined => undefined
      store.set(prop, proxyValue)
      return proxyValue
    },
    set(_obj, prop, value) {
      if (typeof prop === 'string') bump(sets, prop)
      store.set(String(prop), value)
      return true
    },
  })

  const recorder: StubRecorder = {
    calls,
    sets,
    gets,
    unplanned,
    snapshot() {
      let c = 0
      let s = 0
      for (const v of calls.values()) c += v
      for (const v of sets.values()) s += v
      return { calls: c, sets: s }
    },
  }

  return { ctx: ctx as unknown as CanvasRenderingContext2D, recorder }
}

/** stub canvas：只提供生产代码实际访问的成员 */
export function createStubCanvas(
  ctx: CanvasRenderingContext2D,
  size: { width: number; height: number },
): { canvas: HTMLCanvasElement; state: { width: number; height: number } } {
  const state = { width: size.width, height: size.height }
  const stub = {
    width: size.width,
    height: size.height,
    style: { width: `${size.width}px`, height: `${size.height}px` },
    getContext: (kind: string): CanvasRenderingContext2D | null => (kind === '2d' ? ctx : null),
    getBoundingClientRect: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: size.width,
      bottom: size.height,
      width: size.width,
      height: size.height,
      toJSON: () => ({}),
    }),
  }
  // runtime.ts:110-111 会写 canvas.width/height，需在 state 上同步
  return { canvas: stub as unknown as HTMLCanvasElement, state }
}

/** 手动驱动的 rAF 环境句柄 */
export interface StubEnvironment {
  /** 取出下一帧回调；无排队回调时返回 undefined */
  nextFrame(): ((time: number) => void) | undefined
  teardown(): void
}

/**
 * 安装 node 侧 stub 全局变量。
 *
 * 生产代码实际只依赖两处浏览器全局（已 grep 核实）：
 *   - `runtime.ts:108` → `window.devicePixelRatio`
 *   - `core/scheduler.ts:47/56` → `requestAnimationFrame`
 * `resolveCanvas()` 在 `target` 非字符串时不触碰 `document`（`runtime.ts:93-102`），
 * 因此传入 stub canvas 即可完全绕开 DOM。
 */
export function installStubEnvironment(dpr = 1): StubEnvironment {
  const g = globalThis as unknown as Record<string, unknown>
  const queue: Array<(time: number) => void> = []
  const previous = {
    window: g['window'],
    requestAnimationFrame: g['requestAnimationFrame'],
    cancelAnimationFrame: g['cancelAnimationFrame'],
    devicePixelRatio: g['devicePixelRatio'],
  }

  let rafSeq = 0
  g['window'] = { devicePixelRatio: dpr }
  g['devicePixelRatio'] = dpr
  g['requestAnimationFrame'] = (cb: (time: number) => void): number => {
    queue.push(cb)
    return ++rafSeq
  }
  g['cancelAnimationFrame'] = (_id: number): void => {
    void _id
    queue.length = 0
  }

  return {
    nextFrame() {
      return queue.shift()
    },
    teardown() {
      g['window'] = previous.window
      g['requestAnimationFrame'] = previous.requestAnimationFrame
      g['cancelAnimationFrame'] = previous.cancelAnimationFrame
      g['devicePixelRatio'] = previous.devicePixelRatio
    },
  }
}

/** 基准场景描述 */
export interface BenchScenario {
  /** 场景 id（进入指标产物） */
  id: string
  /** 传给 runtime 的 preset id */
  preset: string
  /** 该场景要暴露的最差成本维度 */
  stress: string
  /** 计划 D-2 给出的预期规模（用于回归对账，非断言阈值） */
  expectedLayers?: number
}

/**
 * 固定基准场景集（计划 D-2）。
 *
 * 预期规模来自计划文本；实测 layer 数由 harness 记录并写入 perf-environment.md，
 * 若与预期不符以实测为准并登记差异（不修改生产代码去凑数）。
 */
export const BENCH_SCENARIOS: readonly BenchScenario[] = [
  { id: 'flow', preset: 'flow', stress: 'curve layer 数量最多（预期 12）', expectedLayers: 12 },
  { id: 'mesh', preset: 'mesh', stress: 'layer 分配最差（预期 20）', expectedLayers: 20 },
  {
    id: 'orbital',
    preset: 'orbital',
    stress: 'shadowBlur 成本最差（预期 70 point）',
    expectedLayers: 7,
  },
  {
    id: 'synthetic-60-layer',
    preset: 'flow',
    stress: '合成 60-layer 最坏场景',
    expectedLayers: 60,
  },
]

/** 基准帧数：够平滑又不拖慢 CI */
export const BENCH_FRAMES = 30
