# @regalpine/generative-art

> Generative Geometric Art Engine — 基于六层语义模型的生成式几何艺术引擎

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-green)](./LICENSE)
[![Bundle Size](https://img.shields.io/badge/gzip-~55KB-orange)](./dist)

## 特性

- **六层语义模型**: Geometry(形) → Field(势) → Composition(构) → Motion(变) → Material(质) → Renderer(呈现)
  > 上述为**当前代码的目录分层**。目标六层定义（Geometry / Pattern / Layout / Motion / Color / Material）见
  > [ADR-IMP-009](./docs/adr/ADR-IMP-009.md)（M0 已 Accepted，待 G-2 复核）；本段描述与实际实现的差异
  > 登记为 GAP-008，README 的统一改写在 M8 进行，以免在决议前后反复变更。
- **渲染器**: Canvas2D **已接入**运行时；WebGL / WebGPU / Selector 已实现但**尚未接入**（M3 接入）
  —— 不存在自动选择与 Fallback 链（`src/core/runtime.ts:133` 直接实例化 `Canvas2DRenderer`）
- **确定性生成**: Seed 体系，相同输入 → 相同输出
  —— 注意：60 个 preset 中 9 个真正读取 `seed`，其余的确定性来自固定参数（GAP-040）
- **内置 Preset**: 共 **60 个已注册**（`BUILT_IN_PRESETS`，`src/preset/built-in.ts:890`），
  其中 **8 个具名导出**：flow / aurora / wave / ribbon / organic / orbital / mesh / atmosphere
- **性能系统**: 4 级档位 (Tier 0-3) + 设备检测 + FPS 监控 + 动态降级**已实现但尚未接入**，
  Runtime 当前固定 `tier: 0`（`src/core/runtime.ts:121`，M5 接入）
- **插件系统**: Contract + Registry 已实现并导出，**未接入运行时**（M6 接入）
- **框架适配**: React / Vue / Web Component 已导出；`autoInit` 在根入口与 `./auto` 子路径**均已导出**
  （M0 修复，此前 `src/auto.ts` 为空模块）；DOM 自动初始化的实际行为待 M6-16 验证
- **Worker 并行**: 协议与 Manager 已实现，**未接入执行链**（M4 接入；当前 `Scene` 含闭包不可结构化克隆，见 GAP-030）
- **SSR 安全**: 模块加载不访问浏览器 API
- **TypeScript strict**: 完整类型定义，ESM + CJS 双格式

## 快速开始

> ⚠ **本包尚未发布到 npm**（`npm view @regalpine/generative-art versions` 返回 `E404`，取证见
> `docs/baseline/2026-12-09/00-npm-publish-status.md`）。`npm install @regalpine/generative-art`
> 现在会失败；发布属 M8-08。安装方式按下面两种之一。

```bash
# 方式一：从 GitHub 安装（当前唯一可用的远程安装路径）
#   注意：装到的是远端 `main` 的当前状态；M0 批次的修复尚未推送（见 GAP-022）
npm install github:RegalPine/generative-art

# 方式二：本地构建后安装（需先 `npm ci && npm run build`）
npm pack && npm install ./regalpine-generative-art-0.1.0.tgz
```

```typescript
import { createGenerativeArt } from '@regalpine/generative-art'

const art = createGenerativeArt({
  target: document.querySelector('canvas')!,
  preset: 'flow',
  semantic: { density: 0.6, energy: 0.4, complexity: 0.5 },
})

art.start()
// ... later
art.destroy()
```

## Web Component

```html
<generative-art preset="aurora" density="0.6" energy="0.4"></generative-art>
<script type="module">
  import { registerWebComponent } from '@regalpine/generative-art'
  registerWebComponent()
</script>
```

## 语义参数

| 参数 | 范围 | 说明 |
|------|------|------|
| `density` | 0-1 | 几何密度 |
| `complexity` | 0-1 | 形态复杂度 |
| `energy` | 0-1 | 运动能量 |
| `softness` | 0-1 | 边缘柔和度 |
| `depth` | 0-1 | 空间深度 |
| `rhythm` | 0-1 | 节奏感 |
| `turbulence` | 0-1 | 扰动强度 |
| `focus` | 0-1 | 视觉焦点 |

> ⚠ **当前这些参数不会改变画面**：`update(config)` 只做归一化并存入内部变量，未参与 Scene 构建
> （`src/core/runtime.ts:149-151`）。这是 M0 登记的最高优先级缺口 **GAP-001**（Critical / P0），
> 由 M1 的 Semantic Pipeline 修复。在此之前，实际生效的可调项是 `preset` 与画布尺寸。

## 内置 Preset

```typescript
import { FLOW_PRESET, AURORA_PRESET, BUILT_IN_PRESETS } from '@regalpine/generative-art'

// BUILT_IN_PRESETS 共 60 个（前 8 个同时提供具名导出）
console.log(BUILT_IN_PRESETS.length) // → 60
console.log(BUILT_IN_PRESETS.slice(0, 8).map((p) => p.id))
// → ['flow', 'aurora', 'wave', 'ribbon', 'organic', 'orbital', 'mesh', 'atmosphere']
```

其余 52 个按类别注册在同一个数组中（参数曲线、调制函数、噪声、分形等），
可用 `listPresets()` 枚举（`src/preset/registry.ts`）。

## 性能系统

```typescript
import { detectInitialTier, getTierConfig, FPSMonitor, AdaptivePerformance } from '@regalpine/generative-art'

// 自动检测设备性能
const tier = detectInitialTier() // 0-3
const config = getTierConfig(tier)

// FPS 监控
const monitor = new FPSMonitor()
monitor.start()

// 自适应降级
const adaptive = new AdaptivePerformance({ minTier: 0, maxTier: 3 })
// 每帧调用: adaptive.update(monitor.fps)
```

> ⚠ 以上 API 可独立使用，但 `createGenerativeArt()` 目前**不会**调用它们：
> Runtime 以固定 `quality.tier = 0` 渲染（`src/core/runtime.ts:121`）。接入计划见 M5（GAP-013）。

## 插件系统

```typescript
import { pluginRegistry } from '@regalpine/generative-art'

pluginRegistry.install({
  meta: { name: 'my-plugin', version: '1.0.0' },
  install(ctx) {
    ctx.registerGeometry('custom', (config, seed) => { /* ... */ })
    ctx.registerPreset({ id: 'my-preset', version: '1.0.0', /* ... */ })
  },
})
```

> ⚠ `install()` / `uninstall()` / `getGeometryGenerator()` 本身可用，`registerPreset` 会写入 preset
> registry；但 `registerGeometry` / `registerField` 的注册项在 `src/` 内**消费者为 0**
> （实测：`grep -rn 'getGeometryGenerator' src` 仅命中 registry 自身），即插件注册的生成器
> 不会参与 `createGenerativeArt()` 的场景构建。接入计划见 M6（GAP-019）。

## CSS 变量集成

```css
canvas {
  --ga-density: 0.6;
  --ga-energy: 0.4;
  --ga-complexity: 0.5;
}
```

> ⚠ 变量解析器（`parseCSSVariables` / `createCSSObserver`）已实现并导出，但**只有
> `src/adapter/auto` 会调用它**（`src/adapter/auto/index.ts:17`）——通过
> `createGenerativeArt()` 创建的实例不会读取 `--ga-*`。且由于语义参数本身尚未进入
> Scene 构建（GAP-001），当前设置这些变量不会改变画面。另外 `src/css/`（3 文件，行数以 E-1 派生为准，现 230）
> 在 109 份规范中无对应条目，登记为 GAP-051。

## 已知限制（M0 基线，2026-12-10 实测）

本节的每一条都在 `docs/registers/architecture-gaps.md` 有对应条目与一手证据，
在对应里程碑修复前，请勿按特性列表的字面含义使用：

| 限制 | 现状 | 缺口 / 计划 |
|------|------|-------------|
| 语义参数（`density` 等 8 项）不改变画面 | 仅归一化存入内部变量，未参与 Scene 构建 | GAP-001（Critical/P0）→ M1 |
| `renderer` 配置项被忽略 | `src/core/types.ts:82` 声明 `'auto' \| 'canvas2d' \| 'webgl' \| 'webgpu'`，但 Runtime 从不读取该值 | GAP-005 → M3 |
| `setPreset()` 是空实现 | `src/core/runtime.ts:152-153` 只做 lifecycle 判断后返回，不重建场景 | GAP-006 → M1-13 |
| `PresetSchema` 未被运行时消费 | `runtime.ts:178` 取到 schema 后仅在 `:179` 判空，实际由 `switch (presetId)`（`:185`）调用手写构建器 | GAP-007 → M1-16 / M2-01 |
| 只有 Canvas2D 真正参与渲染 | WebGL / WebGPU / Selector 已实现未接入，无自动选择与 Fallback | GAP-005 → M3 |
| 性能档位固定 `tier: 0` | `performance/` 模块未被 Runtime 调用 | GAP-013 → M5 |
| Worker 未接入执行链 | `Scene` 含闭包 → 不可 `structuredClone`，属架构级阻断 | GAP-014 / GAP-030 → M4（前置 M2-09） |
| 插件注册的几何/势场生成器无人消费 | `src/` 内 `getGeometryGenerator` 调用者为 0 | GAP-019 → M6 |
| `./auto` 的 DOM 初始化行为未验证 | 导出已修复，端到端行为缺浏览器证据 | GAP-041 → M6-16 |
| 无图像比较型视觉回归 | 原 `visual-regression.test.ts` 已更名，真实回归待建 | GAP-016 → M7-07 |
| 无 CI/CD 与发布流水线 | 本地脚本齐备，远端门禁未建 | GAP-022 → G-1 / M8-07 |
| `LICENSE` 已就位但包**从未发布** | MIT 全文（版权主体 `RegalPine`），`npm pack --dry-run` 的 17 个文件含 `LICENSE`；registry 侧仍返回 `E404` | GAP-018 / GAP-038 已闭合（B-3 提交2）→ 实际发布属 M8-08 |
| 60 个 preset 中仅 9 个读取 `seed` | 其余确定性来自固定参数，与「Seed 体系」表述有差距 | GAP-040 → M1-16 |

### M7/M8 批次后的实况更新（2026-12，尚未发布）

上表是 M0 基线快照，保留不删；以下为**已推进项**的最新口径（详细证据见对应 `evidence/` 目录）：

| 条目 | 最新现状 | 状态 |
|------|----------|------|
| 图像比较型视觉回归（旧行「真实回归待建」） | M7-07 落地 Playwright 原生 `toHaveScreenshot`，`tests/visual/` 首批 golden（`chromium + canvas2d + dpr1`，3–5 代表 fixture）；跨平台/WebGL/WebGPU golden 记 `not-verifiable`（无 GPU runner） | 由「无」→ **partial / landed-unverified**（GAQ-09-07） |
| 发布的 `d.ts` 依赖 `@webgpu/types` 全局 | M8-03 以不导出的结构性类型收敛，`dist/index.d.ts` 不再引用 WebGPU 全局；`examples/consumer`（`types:[]` + `skipLibCheck:false`）本地 `tsc` 通过 | **in-progress**（registry 纯净 `npm i` 复核待 M8-09 发布）· GAP-043 |
| CI/CD 与发布流水线 | M7-11 / M8-07 追加浏览器 lane 与产品化准备 **非阻塞** job（`continue-on-error`）；远端首绿 + 正式阻塞门禁需用户推送授权 | **partial**（阻塞发布流水线仍未建）· GAP-022 |

> **未发布措辞保留**：本包仍未发布到 npm registry（见上文 `E404` 声明），发布属 **M8-08（只有用户能推进）**。

## API 文档

完整 API 文档见 [docs/API_REFERENCE.md](./docs/API_REFERENCE.md)

> ⚠ 该文件是 **2026-10-29 之前的历史快照**（曾在 `74467f5` 被删除，M0 的 F-4 恢复并加了声明头），
> 其中的 `renderer` 配置、`setPreset()`、语义参数等描述**与当前实现不一致**。
> 权威 API 清单是 `docs/baseline/2026-12-09/public-api-inventory.md`（376 个导出符号），
> 并由 `src/public-api.snapshot.test.ts` 锁定。

## 示例

[`examples/consumer/`](./examples/consumer) 是一个**最小消费者工程**：以 `"types": []` +
`"skipLibCheck": false` 引入 `@regalpine/generative-art` 的**发布产物** `dist/index.d.ts`，演示公共
API（`createGenerativeArt` / `requestWebGPUDevice`）在**不安装 `@webgpu/types`** 的前提下即可 `tsc` 编译
（GAP-043 的一手验证）。运行：

```bash
npm run build                                              # 先产出 dist
npx tsc --noEmit -p examples/consumer/tsconfig.json        # 消费者类型自洽性 → 0 error
```

## 项目规模

| 指标 | 数值 |
|------|------|
| TypeScript 文件 | 106（生产）+ 9（测试）= 115 |
| 代码行数 | 16,408（生产）+ 2,296（测试）= 18,704 |
| 导出符号（`.` 入口） | 376 |
| 测试 | 127 个用例（单元 + 确定性 + 性能基线；**无图像比较型视觉回归**） |
| Build ESM | 282,665 B（gzip 56,280 B） |
| Build CJS | 288,784 B（gzip 57,035 B） |
| Build DTS | 104,022 B（gzip 24,759 B） |

> 上表为 2026-12-10 的实测值，取证过程见 `docs/baseline/2026-12-09/`：
> 文件/行数来自 `module-inventory.md`（E-1），导出符号数来自 `public-api-inventory.md`（E-3）
> 且由 `src/public-api.snapshot.test.ts` 锁定，测试数来自 `npm run test`，产物大小来自 `npm run build` 后的
> `stat` / `gzip` 实测。原声明（106+ 文件 / 13,000+ 行 / 250+ 导出 / 98 测试 / ESM ~188 KB）
> 与实测不符，登记为 GAP-017。

## 架构

```
src/
├── core/          # 运行时核心 (Seed, Runtime, Types)
├── geometry/      # 几何层 (Point, Curve, Shape, Generator)
├── field/         # 势场层 (Noise, Curl, Flow, Magnetic, DomainWarp, Operations)
├── composition/   # 构图层 (12 Distribution + Symmetry/Hierarchy/Depth/Rhythm)
├── motion/        # 运动层 (9 Motion + Composer + ReducedMotion)
├── material/      # 材质层 (Color/OKLab, 5 Effects, Stack, 16 BlendMode)
├── renderer/      # 呈现层 (Canvas2D 已接入；WebGL / WebGPU / Selector / Offscreen 未接入)
├── preset/        # Preset 系统 (60 Built-in，其中 8 个具名导出；Version/Validation/Performance/Negotiation)
├── css/           # CSS 变量 (Parser, Responsive)
├── plugin/        # 插件系统 (Contract, Registry)
├── adapter/       # 框架适配 (React, Vue, Web Component, Auto Init)
├── performance/   # 性能系统 (Tier 0-3, Device Detect, FPS Monitor, Adaptive)
├── worker/        # Worker 系统 (Protocol, Manager, Field/Motion Worker)
├── tools/         # 工具链 (Perf Panel, Preset Validator)
└── marketplace/   # Preset Marketplace (Protocol, Loader, Cache)
```

## 开发与核验工作台

两个不发布、不进门禁的本地工具，用于在真实浏览器里看引擎输出：

| 入口 | 启动 | 适用 |
|------|------|------|
| 单页 demo | 直接打开 `examples/demo.html` | 60 个 preset 的快速目测与参数调节 |
| Storybook 工作台 | `npm run storybook:install && npm run storybook` | 逐 preset 对照、controls 面板、集成方式（web component / `data-generative-art` / `--ga-*`）、autodocs API 页 |

Storybook 是 `storybook/` 下的**独立子包**（同 `tests/`），原因见
`src/extension/m6.conformance.test.ts:319` 对 root devDependencies 的冻结裁定；
它的挂载层、取证口径，以及本工作台实测出的引擎行为（如 `animated: false` 不补第一帧）
记录在 [storybook/README.md](./storybook/README.md)。

## License

MIT © RegalPine —— 全文见 [LICENSE](./LICENSE)（M0 / B-3 提交2 落地，此前该文件缺失，见 GAP-018）。
