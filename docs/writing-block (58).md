# GAQ-08-07：Adapter SSR、Hydration 与跨环境兼容规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-07 |
| 规范名称 | Adapter SSR、Hydration 与跨环境兼容规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Core、React Adapter、Vue Adapter、Web Component Adapter、SSR、Hydration |
| 上游规范 | GAQ-08-01～GAQ-08-06、GAQ-01、GAQ-03、GAQ-04、GAQ-05 |

---

## 1. 建设目标

### 1.1 目标

建立统一的服务端渲染、客户端激活和跨环境兼容规范，使 Generative Geometric Art Engine 能够在以下环境中安全运行：

- 浏览器主线程。
- Node.js 服务端。
- SSR 框架。
- 静态站点生成环境。
- 浏览器 Hydration 环境。
- Web Worker。
- OffscreenCanvas Worker。
- 不具备 DOM 或 GPU 能力的测试环境。
- 不具备浏览器全局对象的构建和模块分析环境。

### 1.2 核心问题

重点解决：

1. 模块导入阶段访问 `window`、`document`、`navigator` 等浏览器全局对象。
2. SSR 阶段意外创建 Canvas、Renderer 或 GPU Device。
3. 服务端与客户端初始状态不一致。
4. Hydration 期间重复初始化 Engine。
5. React、Vue 在服务端和客户端采用不同的生命周期行为。
6. Web Component 在服务端无法定义 Custom Element。
7. 不同执行环境下 Renderer 能力检测不一致。
8. SSR 请求之间意外共享 Engine 实例或可变状态。
9. Worker、Canvas、GPU 等浏览器能力无法在服务端使用。
10. 浏览器动态导入与服务端模块解析存在兼容问题。

### 1.3 非目标

本规范不负责：

- 实现完整 SSR 框架。
- 替代 Next.js、Nuxt 等框架的渲染机制。
- 在服务端执行真实 GPU 渲染。
- 将完整 Engine Runtime 状态序列化为 HTML。
- 强制所有 Adapter 支持所有 SSR 框架。
- 将服务端渲染等同于客户端 Engine 初始化。

---

## 2. 基础架构原则

### 2.1 Environment Neutrality

Core 默认不依赖浏览器环境。

Core 的领域模型、几何算法、图案生成、布局计算、颜色计算和部分材质计算，应尽可能保持环境无关。

浏览器专属能力必须通过明确的环境适配接口提供。

### 2.2 Import Safety

模块导入不得触发浏览器专属副作用。

以下操作禁止出现在模块顶层：

```ts
window.addEventListener(...)

document.createElement('canvas')

navigator.gpu

new Worker(...)

new Image()

new ResizeObserver(...)
```

这些操作必须延迟到明确的环境初始化阶段。

### 2.3 Explicit Initialization

Engine 创建、初始化和启动必须是可区分的阶段：

```text
Module Import
     │
     ▼
Engine Construction
     │
     ▼
Environment Detection
     │
     ▼
Engine Initialization
     │
     ▼
Renderer Initialization
     │
     ▼
Engine Ready
     │
     ▼
Engine Start
```

SSR 阶段默认只允许执行不依赖浏览器资源的构造和数据准备。

### 2.4 No Hidden Browser Assumptions

不得因为某个 API 存在就假设对应能力完整可用。

例如：

- `OffscreenCanvas` 存在不代表 Worker Canvas 转移成功。
- `navigator.gpu` 存在不代表 GPU Device 初始化成功。
- `document` 存在不代表当前环境适合执行视觉渲染。
- `window` 存在不代表 DOM 容器已经完成挂载。

---

## 3. Environment Model

### 3.1 Environment Classification

统一定义：

```ts
type RuntimeEnvironment =
  | 'browser'
  | 'server'
  | 'worker'
  | 'test'
  | 'unknown'
```

该分类用于选择运行策略，不应作为唯一的能力判断依据。

### 3.2 EnvironmentDescriptor

```ts
interface EnvironmentDescriptor {
  readonly environment: RuntimeEnvironment

  readonly hasDOM: boolean

  readonly hasCanvas: boolean

  readonly hasOffscreenCanvas: boolean

  readonly hasWebGL: boolean

  readonly hasWebGPU: boolean

  readonly hasWorker: boolean

  readonly hasResizeObserver: boolean

  readonly hasImageBitmap: boolean

  readonly hasDevicePixelRatio: boolean
}
```

上述字段表达环境能力检测结果，不代表已经完成实际资源初始化。

### 3.3 Environment Capability

能力分为：

| 状态 | 说明 |
|---|---|
| Available | 已确认可用 |
| Unavailable | 已确认不可用 |
| Unknown | 尚未检测 |
| Initializing | 正在初始化 |
| Failed | 初始化失败 |
| Lost | 已失效或丢失 |

必须区分 API 存在性、能力可用性和实际初始化成功。

### 3.4 Environment Provider

```ts
interface EnvironmentProvider {
  detect(): EnvironmentDescriptor

  getCapabilities(): EnvironmentCapabilities

  isServer(): boolean

  isBrowser(): boolean

  dispose(): void
}
```

Environment Provider 必须支持测试环境注入。

不得将环境判断逻辑散布在所有 Adapter 组件中。

---

## 4. Core 跨环境架构

### 4.1 模块分层

建议采用：

```text
@regalpine/generative-art
│
├── core/
│   ├── domain/
│   ├── geometry/
│   ├── pattern/
│   ├── layout/
│   ├── motion/
│   ├── color/
│   ├── material/
│   └── scene/
│
├── runtime/
│   ├── engine/
│   ├── pipeline/
│   ├── state/
│   └── lifecycle/
│
├── platform/
│   ├── environment/
│   ├── browser/
│   ├── server/
│   └── worker/
│
├── renderer/
│   ├── canvas2d/
│   ├── webgl/
│   └── webgpu/
│
└── index.ts
```

### 4.2 依赖方向

必须满足：

```text
Domain
  ▲
  │
Core Runtime
  ▲
  │
Platform Abstraction
  ▲
  │
Browser / Worker / Server Adapter
```

具体 Renderer 可以依赖 Platform Abstraction。

Domain 不得依赖 Browser、DOM 或 GPU API。

### 4.3 环境专属入口

建议支持：

```ts
import {
  createEngine
} from '@regalpine/generative-art'

import {
  createBrowserEnvironment
} from '@regalpine/generative-art/browser'

import {
  createServerEnvironment
} from '@regalpine/generative-art/server'

import {
  createWorkerEnvironment
} from '@regalpine/generative-art/worker'
```

上述入口属于目标 API 设计，实际发布前需要验证构建产物和导出映射。

### 4.4 模块副作用

每个公共入口必须声明其副作用特征。

默认要求：

- Core 入口无浏览器副作用。
- Server 入口不创建浏览器资源。
- Browser 入口导入阶段不启动 Engine。
- Worker 入口导入阶段不创建 Worker。
- Auto Registration 入口明确标记为有注册副作用。

---

## 5. Engine Construction 与 SSR 生命周期

### 5.1 Construction

Engine Construction 只创建逻辑实例和必要的轻量状态。

不得在构造阶段：

- 创建 Canvas。
- 请求 GPU Adapter。
- 创建 WebGL Context。
- 创建 Worker。
- 绑定 DOM 事件。
- 注册全局 ResizeObserver。
- 启动动画循环。

### 5.2 Deferred Initialization

```ts
interface EngineInitializationOptions {
  readonly environment?: EnvironmentProvider

  readonly renderer?: RendererPreference

  readonly autoStart?: boolean
}
```

默认：

```ts
autoStart: false
```

Engine 必须通过显式初始化进入 Ready 状态。

### 5.3 SSR-safe Construction

服务端允许：

- 创建 Engine 逻辑实例。
- 创建初始 Engine State。
- 解析纯数据配置。
- 创建静态 Scene Model。
- 执行环境无关的语义计算。
- 生成静态预览所需的纯数据。

服务端默认禁止：

- 初始化浏览器 Renderer。
- 启动浏览器 Animation Loop。
- 创建 DOM Observer。
- 请求浏览器 GPU Device。
- 创建浏览器 Worker。
- 绑定浏览器全局事件。

### 5.4 SSR Instance Isolation

每个 SSR 请求必须拥有独立的可变 Engine 状态。

禁止：

```ts
// 错误示意：模块级共享可变实例
export const engine = createEngine()
```

推荐：

```ts
function createRequestEngine() {
  return createEngine({
    autoStart: false
  })
}
```

Engine Factory 可以共享无状态代码和不可变配置，但不得共享请求级可变状态。

### 5.5 SSR Dispose

请求结束后，应释放请求级临时资源。

如果服务端 Engine 没有持有外部资源，可以使用轻量释放路径。

所有 Dispose 操作必须符合 GAQ-08-05 的生命周期与所有权规范。

---

## 6. SSR State Serialization

### 6.1 序列化目标

SSR 不序列化整个 Engine Instance。

只允许序列化必要的公开初始化数据。

推荐定义：

```ts
interface EngineHydrationPayload {
  readonly schemaVersion: string

  readonly engineConfig: SerializableEngineConfig

  readonly initialScene?: SerializableScene

  readonly initialState?: SerializableEngineState

  readonly generatedAt?: number
}
```

### 6.2 可序列化内容

允许：

- Engine 配置。
- Scene 数据。
- Preset ID。
- 纯几何参数。
- 颜色参数。
- 初始 UI 状态。
- 兼容性元数据。

禁止：

- Canvas。
- WebGL Context。
- GPU Device。
- GPU Buffer。
- Worker Instance。
- Function。
- DOM Node。
- Event Listener。
- Runtime 内部对象引用。

### 6.3 序列化版本

Hydration Payload 必须携带 Schema Version。

客户端发现不兼容版本时，应拒绝直接恢复，并执行明确的迁移或重建策略。

### 6.4 安全要求

注入 HTML 的序列化数据必须经过安全编码。

不得直接拼接不可信字符串到 `<script>` 中。

不得将用户输入当作可执行 JavaScript。

服务端输出应避免暴露内部资源标识、秘密配置和非公开诊断信息。

---

## 7. Hydration 一致性模型

### 7.1 Hydration 定义

Hydration 是客户端将服务端输出的静态结构与客户端运行时状态建立连接的过程。

它不意味着服务端和客户端拥有相同的 Renderer、GPU 或 Engine Runtime。

### 7.2 状态阶段

```text
Server Rendered
       │
       ▼
Client Module Loaded
       │
       ▼
Adapter Mounted
       │
       ▼
Hydration Validated
       │
       ▼
Engine Acquired
       │
       ▼
Engine Initialized
       │
       ▼
Renderer Ready
       │
       ▼
Interactive
```

### 7.3 初始状态一致性

服务端和客户端首次 Hydration 所需的公开 UI 状态必须保持一致。

不能将客户端 GPU 初始化结果直接写入服务端初始 HTML 的一致性比较中。

建议区分：

- Serializable Initial State。
- Client Runtime State。
- Renderer Runtime State。

### 7.4 Hydration Mismatch

当服务端和客户端初始状态不一致时：

1. 记录诊断信息。
2. 判断是否为允许变化的环境字段。
3. 对不可兼容数据执行重建。
4. 不得静默覆盖重要 Scene 数据。
5. 不得重复执行不可逆初始化操作。

### 7.5 Generation Guard

Hydration 初始化必须使用 Generation Guard。

旧的异步初始化结果不得覆盖新的 Engine Instance。

该机制继承 GAQ-08-05。

---

## 8. React SSR 与 Hydration

### 8.1 适配原则

React Adapter 必须支持：

- 服务端模块安全导入。
- SSR 初始状态。
- 客户端 Hydration。
- 延迟 Engine 初始化。
- Strict Mode。
- Concurrent Rendering。

### 8.2 EngineProvider

```tsx
interface EngineProviderProps {
  children: React.ReactNode

  engine?: EngineInstance

  options?: EngineOptions

  ownership?: 'owned' | 'borrowed'

  initializeOnClient?: boolean

  onReady?: (engine: EngineInstance) => void

  onError?: (error: EngineError) => void
}
```

`initializeOnClient` 默认应为 `true`，但初始化只能发生在客户端适当的 Effect 阶段。

### 8.3 Render 阶段约束

React Render 阶段必须保持纯函数语义。

禁止在 Render 阶段：

- initialize。
- start。
- 创建 Worker。
- 创建 Renderer。
- 创建 GPU Device。
- 绑定 DOM。
- 执行需要外部副作用的 Scene 更新。

### 8.4 useEffect 与 useLayoutEffect

建议：

- Engine 初始化使用 Effect。
- DOM 容器尺寸读取在需要时使用 Layout Effect。
- 状态订阅使用 `useSyncExternalStore`。
- SSR Snapshot 使用稳定的 `getServerSnapshot`。

不得为了消除 SSR 警告而在模块顶层无条件访问浏览器 API。

### 8.5 Server Snapshot

React Adapter 必须提供稳定的服务端 Snapshot。

服务端与客户端首次读取应共享兼容的初始状态语义。

Renderer 状态只能在客户端初始化后更新。

### 8.6 Strict Mode

Strict Mode 下可能发生 Effect 重复建立与清理。

Adapter 必须保证：

- 初始化操作可幂等。
- Cleanup 可幂等。
- 异步初始化结果受 Generation 保护。
- Owned Engine 不会因为短暂的 Effect 清理而错误地重复销毁。
- 不使用全局布尔标记规避 Strict Mode。

### 8.7 推荐集成

```tsx
function ArtView() {
  return (
    <EngineProvider
      options={engineOptions}
      initializeOnClient
    >
      <ArtCanvas />
    </EngineProvider>
  )
}
```

此示例为目标集成形态，实际 API 应以最终实现的 Provider Contract 为准。

---

## 9. Vue SSR 与 Hydration

### 9.1 适配原则

Vue Adapter 必须支持：

- SSR 安全导入。
- `createSSRApp`。
- 客户端 Hydration。
- Composition API。
- 生命周期延迟初始化。
- Effect Scope 清理。

### 9.2 Provider

Vue Provider 必须在每个 SSR 请求中独立创建状态容器。

不得将请求级 Engine Instance 放入模块级单例。

### 9.3 初始化阶段

推荐：

```ts
onMounted(async () => {
  await engine.initialize()
})
```

具体初始化还必须满足 GAQ-08-05 的所有权与异步生命周期规则。

### 9.4 SSR Snapshot

服务端只能提供可序列化的初始状态。

客户端首次 Hydration 应读取与服务端兼容的初始状态。

### 9.5 响应式边界

使用：

- `shallowRef`。
- `markRaw`。
- `computed`。
- `onMounted`。
- `onScopeDispose`。

禁止将 Engine Instance 转换为深层 Reactive Object。

### 9.6 Async Setup

允许使用 Async Setup 或 Suspense，但不能将 GPU 或 Renderer 初始化强制绑定到服务端组件渲染阶段。

客户端初始化失败时，必须能够显示独立错误状态。

---

## 10. Web Component SSR 与 Hydration

### 10.1 基本原则

Web Component 的服务端输出应保持普通 HTML 兼容。

服务端不得调用：

```ts
customElements.define(...)
```

### 10.2 注册阶段

注册必须发生在客户端。

```ts
if (
  typeof customElements !== 'undefined'
) {
  defineGenerativeArtElements()
}
```

以上仅为环境保护示意，实际实现应由独立的注册入口控制。

### 10.3 注册入口

建议：

```ts
import {
  defineGenerativeArtElements
} from '@regalpine/generative-art-elements'
```

自动注册入口：

```ts
import '@regalpine/generative-art-elements/auto'
```

`/auto` 必须明确标记为带副作用的入口。

SSR 使用方不得导入自动注册入口。

### 10.4 自定义元素连接

Custom Element 的 `connectedCallback()` 可以触发客户端初始化。

必须防止：

- 重复连接导致重复初始化。
- 断开连接时误销毁 Borrowed Engine。
- 重新连接后使用旧 Generation。
- Hydration 前后属性解析不一致。

### 10.5 Shadow DOM

Shadow DOM 的创建与绑定只能发生在客户端。

SSR 阶段只输出允许的宿主 HTML 结构。

---

## 11. Renderer 跨环境兼容

### 11.1 Renderer 能力矩阵

| Renderer | Browser | Server | Worker |
|---|---|---|---|
| Canvas2D | 支持 | 不作为默认能力 | 取决于 OffscreenCanvas |
| WebGL | 支持 | 不作为默认能力 | 取决于环境 |
| WebGPU | 条件支持 | 不作为默认能力 | 取决于环境 |
| Static Output | 支持 | 可支持 | 可支持 |

服务端如需静态图像输出，应使用独立的 Server Renderer Adapter，而不是假定浏览器 Renderer 可以直接运行。

### 11.2 Renderer Selector

Renderer Selector 必须基于实际能力检测。

SSR 阶段不应提前决定客户端 Renderer。

服务端生成的 Renderer Preference 只是偏好配置，不是最终 Renderer Selection Result。

### 11.3 Hydration 后选择

客户端环境完成检测后，由 Renderer Selector 执行：

1. 能力检测。
2. Requirement 匹配。
3. 候选排序。
4. 初始化。
5. 初始化失败回退。
6. 发布选择结果。

不得把服务端检测结果直接作为客户端 GPU 能力事实。

### 11.4 静态预览

服务端静态预览可以采用：

- SVG。
- 静态几何数据。
- 预先生成的图像资源。
- 不依赖 DOM 的纯数据渲染。

具体 Server Renderer 实现不属于本篇强制范围。

---

## 12. Worker 与跨环境通信

### 12.1 Worker 创建

Worker 必须在支持 Worker 的客户端环境中创建。

不得在 SSR 模块导入阶段创建 Worker。

### 12.2 Worker Bootstrap

Worker 初始化必须具备：

- Worker Script URL。
- Protocol Version。
- Engine Version。
- Capability Descriptor。
- Initialization Payload。
- Generation。
- Correlation ID。

### 12.3 兼容性验证

Worker 与主线程必须验证协议兼容性。

协议不兼容时不得继续执行计算任务。

### 12.4 Transferable

Transferable 对象必须遵循 GAQ-05-02 和 GAQ-05-06。

服务端序列化数据不能假定具备浏览器 Transferable 语义。

### 12.5 Worker Fallback

Worker 不可用时：

- 可以退回主线程执行兼容任务。
- 不兼容任务必须明确拒绝。
- 不得在没有性能说明的情况下将所有计算静默转移到主线程。

---

## 13. Build 与 Package Export

### 13.1 包入口

建议包结构：

```text
@regalpine/generative-art
@regalpine/generative-art/browser
@regalpine/generative-art/server
@regalpine/generative-art/worker

@regalpine/generative-art-react
@regalpine/generative-art-vue
@regalpine/generative-art-elements
@regalpine/generative-art-elements/auto
```

### 13.2 Package Exports

建议通过 `package.json` 的 `exports` 字段声明公开入口。

示意：

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./browser": {
      "types": "./dist/browser.d.ts",
      "import": "./dist/browser.js"
    },
    "./server": {
      "types": "./dist/server.d.ts",
      "import": "./dist/server.js"
    },
    "./worker": {
      "types": "./dist/worker.d.ts",
      "import": "./dist/worker.js"
    }
  }
}
```

实际导出必须与真实构建文件一致。

不得声明不存在的入口。

### 13.3 Module Formats

根据目标生态，至少评估：

- ESM。
- CommonJS 兼容需求。
- TypeScript Declaration。
- Browser Bundler。
- Node.js Module Resolution。

不应为了兼容旧环境而无条件增加所有构建格式。

### 13.4 Tree Shaking

要求：

- 明确模块副作用。
- 纯函数模块尽量保持可摇树。
- 自动注册入口明确声明副作用。
- 不依赖模块导入顺序执行隐式初始化。

### 13.5 Dependency Strategy

React、Vue 应作为对应 Adapter 的 Peer Dependency。

Core 不应引入 React 或 Vue 运行时依赖。

Web Component 不应要求 React 或 Vue 作为运行依赖。

---

## 14. 环境注入与测试

### 14.1 Environment Injection

Engine 应支持注入 Environment Provider。

测试不应依赖真实浏览器全局对象才能创建基础 Engine。

### 14.2 Test Environment

测试环境至少覆盖：

| 环境 | 测试重点 |
|---|---|
| Node.js | SSR Import Safety |
| Browser | DOM 与 Renderer |
| Worker | Worker Protocol |
| JSDOM | Adapter 生命周期 |
| Headless Browser | Hydration 与 E2E |
| Mock Environment | 能力边界与失败处理 |

### 14.3 Mock 能力

Mock Environment 必须明确区分：

- API 不存在。
- API 存在但初始化失败。
- 初始化成功。
- 资源丢失。
- 资源恢复。

不能将所有失败统一模拟为 API 不存在。

---

## 15. 性能与安全治理

### 15.1 SSR 性能

SSR 不应执行与首屏结构无关的大型生成任务。

需要控制：

- Engine Construction 时间。
- Scene Serialization 时间。
- Snapshot 序列化大小。
- 请求级资源分配。
- SSR 请求隔离成本。

### 15.2 Hydration 性能

客户端 Hydration 阶段应避免：

- 重复解析大型 Scene。
- 重复生成相同几何数据。
- 重复注册事件。
- 重复初始化 Renderer。
- 重复启动动画循环。

### 15.3 安全要求

- 序列化数据防止脚本注入。
- 服务端 Engine 不共享用户请求状态。
- Worker Script 来源应受到构建和部署策略约束。
- 不可信 Preset 和 Plugin 遵循 GAQ-07 安全边界。
- 错误信息不得泄露服务端敏感配置。

---

## 16. 测试与验收

### 16.1 Import Safety

- Core 在 Node.js 中导入成功。
- SSR 导入不访问 DOM。
- SSR 导入不创建 Worker。
- SSR 导入不初始化 GPU。
- 自动注册入口与普通入口分离。

### 16.2 Hydration

- React SSR 与 Hydration。
- Vue SSR 与 Hydration。
- Web Component 客户端注册。
- 初始状态一致性。
- Generation Guard。
- 重复初始化防护。
- 初始化失败后的错误展示。

### 16.3 环境兼容

- Browser。
- Server。
- Worker。
- Test。
- Renderer 不可用。
- GPU Device Lost。
- Worker 初始化失败。

### 16.4 验收清单

| ID | 验收标准 |
|---|---|
| SHT-001 | Core 可以在 Node.js 环境导入 |
| SHT-002 | 模块顶层无浏览器副作用 |
| SHT-003 | SSR 不创建 Canvas |
| SHT-004 | SSR 不初始化 GPU |
| SHT-005 | SSR 不创建 Worker |
| SHT-006 | Engine Construction 与 Initialization 分离 |
| SHT-007 | Environment Provider 可注入 |
| SHT-008 | Environment Descriptor 完整 |
| SHT-009 | API 存在性与实际能力区分 |
| SHT-010 | SSR 请求间 Engine 状态隔离 |
| SHT-011 | SSR Dispose 正常 |
| SHT-012 | Hydration Payload 可版本化 |
| SHT-013 | 不可序列化资源被排除 |
| SHT-014 | 序列化数据安全编码 |
| SHT-015 | Hydration 初始状态一致 |
| SHT-016 | Hydration Mismatch 可诊断 |
| SHT-017 | Generation Guard 生效 |
| SHT-018 | React SSR 安全 |
| SHT-019 | React Server Snapshot 稳定 |
| SHT-020 | React Strict Mode 兼容 |
| SHT-021 | React Render 阶段无副作用 |
| SHT-022 | Vue SSR 安全 |
| SHT-023 | Vue SSR 请求实例隔离 |
| SHT-024 | Vue Hydration 状态一致 |
| SHT-025 | Web Component 服务端不注册 |
| SHT-026 | Web Component 客户端注册幂等 |
| SHT-027 | Auto Registration 入口独立 |
| SHT-028 | Renderer 选择基于客户端能力 |
| SHT-029 | Worker 初始化延迟到客户端 |
| SHT-030 | Worker Protocol 版本校验 |
| SHT-031 | ESM 导出映射正确 |
| SHT-032 | TypeScript 声明文件正确 |
| SHT-033 | Tree Shaking 行为正确 |
| SHT-034 | SSR 与客户端 E2E 测试通过 |
| SHT-035 | 所有环境兼容性文档完整 |

---

## 17. 分阶段实施计划

### Phase 1：Core Import Safety

- 清理模块顶层副作用。
- 分离 Core 与 Browser API。
- 建立 Environment Provider。
- 建立 Server-safe Engine Construction。

### Phase 2：Serialization

- 定义 Hydration Payload。
- 定义 Schema Version。
- 定义 Scene Serialization。
- 实现请求级 Engine 隔离。

### Phase 3：Framework SSR

- React SSR。
- Vue SSR。
- Web Component 注册入口拆分。
- Server Snapshot。

### Phase 4：Client Hydration

- Hydration State Validation。
- Generation Guard。
- Deferred Initialization。
- Renderer Selection。
- Worker Bootstrap。

### Phase 5：Build 与兼容治理

- Package Exports。
- ESM 构建。
- 类型声明。
- Node.js Import Tests。
- Browser E2E。
- SSR Integration Tests。

---

## 18. 禁止事项

1. 在模块顶层访问浏览器全局对象。
2. 在 SSR 阶段初始化 GPU。
3. 在 SSR 阶段创建浏览器 Worker。
4. 使用模块级单例共享请求级 Engine。
5. 序列化 GPU Device、Canvas 或 Worker Instance。
6. 将服务端 Renderer 选择当作客户端能力事实。
7. 在 React Render 阶段初始化 Engine。
8. 在 Vue SSR 阶段创建 DOM Observer。
9. 在服务端执行 Custom Element 注册。
10. 自动注册入口被 SSR 主入口隐式导入。
11. 将 Hydration Mismatch 静默忽略。
12. 重复执行不可逆初始化操作。
13. 不检查版本就恢复旧 Hydration Payload。
14. 将 API 存在性当作能力初始化成功。
15. 将 Worker 不可用时的所有任务静默转为主线程执行。
16. 在服务端跨请求共享可变 Scene 状态。

---

## 19. 架构决策记录

### ADR-SHT-001：Core 必须保持 SSR Import Safe

决策：Core 模块导入不触发浏览器副作用。

### ADR-SHT-002：Engine Construction 与 Initialization 分离

决策：创建 Engine 不代表创建 Renderer 或外部资源。

### ADR-SHT-003：采用 Environment Provider

决策：环境检测与环境能力通过统一抽象提供。

### ADR-SHT-004：SSR 使用独立请求级 Engine

决策：每个 SSR 请求独立管理可变 Engine 状态。

### ADR-SHT-005：采用显式 Hydration Payload

决策：只恢复必要的可序列化数据，不恢复运行时资源对象。

### ADR-SHT-006：客户端负责 Renderer Selection

决策：SSR 不预先确定客户端 Renderer。

### ADR-SHT-007：Web Component 注册入口独立

决策：普通入口无自动注册副作用，`/auto` 单独承担自动注册。

### ADR-SHT-008：框架初始化统一延迟执行

决策：React、Vue、Web Component 均遵循客户端延迟初始化机制。

---

## 20. 冻结建议

建议将以下原则作为跨环境架构基线：

1. Core Import Safety。
2. Engine Construction 与 Initialization 分离。
3. Environment Provider 统一环境检测。
4. SSR 请求级 Engine 隔离。
5. Hydration Payload 版本化。
6. Hydration 不恢复不可序列化资源。
7. Renderer 选择由客户端执行。
8. React、Vue、Web Component 延迟初始化。
9. Worker 只能在实际支持的环境中创建。
10. Web Component Auto Registration 独立入口。
11. SSR 与客户端状态一致性必须经过验证。
12. 所有异步初始化必须遵守 Generation Guard。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 21. GAQ-08 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 已生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 已生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 本篇完成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 待生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：7/10，剩余 3 篇。**

下一篇：**GAQ-08-08《Adapter 尺寸、DPR 与宿主容器适配规范》**。