# GAQ-08-03：Vue Adapter、Composables 与响应式集成规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-03 |
| 规范名称 | Vue Adapter、Composables 与响应式集成规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art-vue` |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Vue 3、Composition API、Composables、Vue Components |
| 上游规范 | GAQ-08-01、GAQ-01、GAQ-03、GAQ-04、GAQ-06 |

---

## 1. 目标与范围

### 1.1 建设目标

建立统一的 Vue Adapter，使 Generative Geometric Art Engine 能够自然集成到 Vue 3 应用，同时保持核心引擎与 Vue 框架之间的独立性。

需要解决：

1. Engine Instance 与 Vue 响应式系统的边界问题。
2. Runtime 生命周期与 Vue Component 生命周期的协调问题。
3. Engine 状态与 Vue Ref、Computed、Watch 的同步问题。
4. Canvas、Renderer、Worker 等非响应式资源的生命周期管理。
5. Vue SSR、Hydration 和异步初始化兼容。
6. KeepAlive、Teleport、多实例等高级组件场景。
7. 高频引擎事件与 Vue 更新队列之间的性能协调。

### 1.2 非目标

本规范不负责：

- 修改 Core Runtime 内部实现。
- 将 Vue 作为 Core 的运行时依赖。
- 使用 Vue Reactive 替代 Scene Model。
- 使用 Vue Component 替代 Renderer。
- 将 Vue Watch 作为 Semantic Pipeline 调度器。
- 将 Vue Adapter 建设成独立的图形计算引擎。

### 1.3 基本原则

| 原则 | 约束 |
|---|---|
| Core Independence | Core 不依赖 Vue |
| Shallow Reactivity | Engine Instance 不允许深度代理 |
| Lifecycle Alignment | Vue 生命周期与 Engine 生命周期显式映射 |
| Explicit Ownership | 实例所有权必须明确 |
| Snapshot Isolation | 响应式状态只暴露稳定快照 |
| SSR Safety | 服务端导入不得访问浏览器全局对象 |
| Scoped Cleanup | Composable 必须提供自动清理机制 |
| Multi-instance Isolation | 不使用隐式全局单例 |

---

## 2. Package Architecture

### 2.1 包定义

```json
{
  "name": "@regalpine/generative-art-vue",
  "peerDependencies": {
    "@regalpine/generative-art": "^1.0.0",
    "vue": "^3.3.0"
  }
}
```

Vue 3.3+ 作为候选最低版本基线，正式发布前必须验证实际使用的 Vue API 和类型定义兼容性。

Core 和 Vue 均采用 Peer Dependency 管理。

### 2.2 目录结构

```text
packages/
└── generative-art-vue/
    ├── src/
    │   ├── components/
    │   │   ├── EngineCanvas.vue
    │   │   └── index.ts
    │   ├── composables/
    │   │   ├── useEngine.ts
    │   │   ├── useEngineState.ts
    │   │   ├── useEngineStatus.ts
    │   │   ├── useEngineEvent.ts
    │   │   ├── useSceneSnapshot.ts
    │   │   ├── useEngineSelector.ts
    │   │   ├── useEngineReady.ts
    │   │   └── index.ts
    │   ├── plugin/
    │   │   ├── EnginePlugin.ts
    │   │   └── index.ts
    │   ├── context/
    │   │   ├── EngineInjectionKey.ts
    │   │   ├── provideEngine.ts
    │   │   └── injectEngine.ts
    │   ├── binding/
    │   │   ├── EngineBinding.ts
    │   │   ├── StateBridge.ts
    │   │   ├── EventBridge.ts
    │   │   └── LifecycleBridge.ts
    │   ├── internal/
    │   │   ├── ownership.ts
    │   │   ├── generation.ts
    │   │   ├── snapshot.ts
    │   │   └── cleanup.ts
    │   └── index.ts
    └── tests/
        ├── unit/
        ├── integration/
        ├── ssr/
        └── lifecycle/
```

### 2.3 依赖方向

```text
Vue Application
      │
      ▼
Vue Components / Composables
      │
      ▼
Vue Adapter
      │
      ▼
Engine Public API
      │
      ▼
Core Runtime
      │
      ├── Semantic Pipeline
      ├── Scene Model
      ├── Renderer
      ├── Resource Manager
      └── Worker System
```

禁止 Core 反向依赖 Vue Adapter。

---

## 3. Vue Adapter 集成模式

### 3.1 三种集成模式

| 模式 | 说明 | 适用场景 |
|---|---|---|
| Plugin / Provider | 通过 provide/inject 传递实例 | 应用级或子树级共享 |
| Composable | 通过 Composable 显式获取实例 | 普通组件集成 |
| External Instance | 外部创建并传入实例 | 高级应用和自定义生命周期 |

默认推荐 Provider + Composable 组合。

### 3.2 禁止全局单例

禁止：

```ts
export const engine = createEngine()
```

这会造成：

- 不同组件共享意外状态。
- 多个应用实例之间发生资源污染。
- SSR 请求之间共享 Runtime。
- 测试环境相互影响。
- 生命周期难以追踪。

应通过 Vue 的组件注入上下文隔离实例。

---

## 4. Engine Instance 与 Vue 响应式系统

### 4.1 核心约束

Engine Instance 是复杂的非响应式对象，内部可能包含：

- Runtime。
- Scene Graph。
- Renderer。
- Canvas。
- WebGL Context。
- WebGPU Device。
- Worker。
- Resource Manager。
- Task Scheduler。

这些对象不应该被 Vue 深度 Proxy 化。

### 4.2 响应式封装策略

推荐：

```ts
import {
  markRaw,
  shallowRef
} from 'vue'

const engineRef = shallowRef<EngineInstance | null>(
  null
)

function setEngine(engine: EngineInstance) {
  engineRef.value = markRaw(engine)
}
```

必须遵循：

1. 使用 `shallowRef` 管理 Engine Instance 引用。
2. 使用 `markRaw` 明确标记非响应式对象。
3. 不允许 `reactive(engine)`。
4. 不允许通过深度 `ref()` 隐式包装引擎实例。
5. 不将 Scene 内部大型对象直接转换为深度响应式对象。

### 4.3 响应式状态边界

允许进入 Vue 响应式系统：

- Engine Status。
- Initialization Status。
- Frame Statistics。
- Error Summary。
- Scene Revision。
- Selected Node ID。
- 用户界面所需的派生状态。

默认不允许：

- 完整 SceneGraph。
- GPU Resource。
- Renderer 内部对象。
- Worker 实例。
- 大型 Geometry Buffer。
- 高频变化的完整 Frame Context。

### 4.4 状态桥接

```ts
interface EngineStateBridge {
  state: Readonly<Ref<EngineStateSnapshot>>

  dispose(): void
}
```

`EngineStateSnapshot` 应满足：

- 不可变。
- 稳定。
- 只包含必要状态。
- 具备版本标识。
- 避免每次读取创建无意义的新对象。

---

## 5. EnginePlugin 与 Provider

### 5.1 EnginePlugin

提供 Vue 应用级插件入口。

```ts
interface EnginePluginOptions {
  engine?: EngineInstance
  createEngine?: () => EngineInstance

  ownership?: 'owned' | 'borrowed'

  autoInitialize?: boolean

  onReady?: (engine: EngineInstance) => void

  onError?: (error: EngineError) => void
}
```

插件必须明确 Engine Instance 的来源和所有权。

### 5.2 Plugin 安装

```ts
const app = createApp(App)

app.use(EnginePlugin, {
  createEngine: () => createEngine(),
  ownership: 'owned',
  autoInitialize: false
})
```

应用级 Plugin 适用于全局共享的引擎服务。

多场景、多 Canvas、多 Runtime 应用优先使用组件级 Provider。

### 5.3 provideEngine

```ts
function provideEngine(
  engine: EngineInstance,
  options?: {
    ownership?: 'owned' | 'borrowed'
  }
): EngineContext
```

Provider 负责：

- 创建注入上下文。
- 注册 Engine Instance。
- 记录所有权。
- 建立状态订阅。
- 管理组件子树生命周期。
- 执行必要的资源清理。

### 5.4 injectEngine

```ts
function useEngine(): EngineInstance {
  const context = inject(EngineInjectionKey)

  if (!context) {
    throw new Error(
      'Engine instance is not provided'
    )
  }

  return context.engine
}
```

必须支持明确的缺失实例错误。

不得静默创建新的全局实例。

---

## 6. Composables 规范

### 6.1 useEngine

```ts
function useEngine(): EngineInstance
```

获取当前注入上下文中的 Engine Instance。

### 6.2 useEngineState

```ts
function useEngineState(): Readonly<
  Ref<EngineStateSnapshot>
>
```

获取完整的轻量状态快照。

### 6.3 useEngineStatus

```ts
function useEngineStatus(): ComputedRef<EngineStatus>
```

只关注生命周期状态，避免不必要的组件更新。

### 6.4 useEngineEvent

```ts
function useEngineEvent<
  TEvent extends EngineEvent
>(
  eventName: TEvent['type'],
  handler: (event: TEvent) => void
): void
```

要求：

- 自动订阅。
- 自动取消订阅。
- 处理回调引用更新。
- 支持组件 Scope 自动清理。
- 高频事件支持节流或批量处理。

### 6.5 useSceneSnapshot

```ts
function useSceneSnapshot(): Readonly<
  Ref<SceneSnapshot | null>
>
```

只提供只读 Snapshot。

不得通过 Vue 响应式代理修改 Scene。

Scene 更新必须通过 Engine Public API 和 Scene Transaction 完成。

### 6.6 useEngineSelector

```ts
function useEngineSelector<T>(
  selector: (
    snapshot: EngineStateSnapshot
  ) => T,
  equals?: (a: T, b: T) => boolean
): ComputedRef<T>
```

用途：

- 订阅部分状态。
- 降低不必要的组件更新。
- 支持自定义比较策略。

selector 应保持纯函数，不允许修改引擎状态。

### 6.7 useEngineReady

```ts
function useEngineReady(): ComputedRef<boolean>
```

用于响应式读取 Engine 是否完成初始化。

不得把 Ready 等同于第一帧已经呈现。

---

## 7. 生命周期集成

### 7.1 生命周期映射

| Vue 生命周期 | Adapter 行为 |
|---|---|
| setup | 创建轻量绑定和订阅描述 |
| onMounted | 绑定 DOM、初始化 Canvas |
| onBeforeUnmount | 停止新操作、解除外部绑定 |
| onUnmounted | 清理订阅和组件资源 |
| onScopeDispose | 清理 Composable 资源 |
| onActivated | 恢复 KeepAlive 组件 |
| onDeactivated | 暂停或解除宿主绑定 |

### 7.2 初始化时机

禁止在 setup 阶段直接访问：

- window。
- document。
- HTMLCanvasElement。
- ResizeObserver。
- WebGL Context。
- WebGPU API。

DOM 相关操作必须在客户端挂载之后执行。

### 7.3 生命周期清理

推荐封装：

```ts
function useEngineLifecycle(
  engine: EngineInstance,
  ownership: 'owned' | 'borrowed'
) {
  onScopeDispose(async () => {
    if (ownership === 'owned') {
      await engine.dispose()
    }
  })
}
```

实际实现应进一步处理：

- 并发 Dispose。
- 异步清理异常。
- 初始化中途卸载。
- Generation 变化。
- 已经销毁的实例。
- 清理超时和诊断。

Borrowed 实例只能解除当前组件持有的订阅和绑定，不得销毁外部实例。

### 7.4 onScopeDispose

所有 Composable 创建的资源必须能够关联到当前 Effect Scope。

包括：

- Engine Event Subscription。
- ResizeObserver。
- Watcher。
- State Bridge。
- DOM Listener。
- Frame Subscription。

如果 Composable 在组件外部使用，应提供明确的手动 dispose 机制。

---

## 8. KeepAlive 集成

### 8.1 问题定义

Vue KeepAlive 会缓存组件实例，不会按照普通卸载流程销毁组件。

因此不能把 `onDeactivated` 等同于 `onUnmounted`。

### 8.2 生命周期策略

| 策略 | onDeactivated | onActivated |
|---|---|---|
| Preserve | 保留运行状态 | 恢复显示 |
| Suspend | 暂停帧调度 | 恢复帧调度 |
| Detach | 解除 Canvas 绑定 | 重新绑定 |
| Dispose | 销毁 Engine | 重新创建 |

默认建议使用 Suspend 或 Detach。

### 8.3 配置模型

```ts
type KeepAlivePolicy =
  | 'preserve'
  | 'suspend'
  | 'detach'
  | 'dispose'
```

具体策略必须考虑：

- Renderer 是否允许暂停。
- Worker 是否继续执行任务。
- 是否保留 Scene Snapshot。
- GPU 资源是否继续占用。
- 恢复时是否需要重新初始化。

不得假设所有 Renderer 都支持相同的 Suspend/Resume 能力。

---

## 9. 异步初始化与 Suspense

### 9.1 初始化模型

Engine 初始化可能涉及：

- Renderer Detection。
- GPU Device Acquisition。
- Worker Initialization。
- Resource Loading。
- Scene Preparation。

因此初始化必须采用异步模型。

```ts
interface EngineInitialization {
  promise: Promise<void>
  status: Ref<
    'idle' |
    'initializing' |
    'ready' |
    'failed'
  >
}
```

### 9.2 Suspense

Adapter 可以提供 Suspense 兼容能力，但不得强制要求使用 Suspense。

必须区分：

- Engine Instance 创建完成。
- Engine 初始化完成。
- Renderer 初始化完成。
- 首帧提交完成。
- 首帧呈现完成。

这些是不同的生命周期阶段。

### 9.3 初始化取消

如果组件在初始化过程中卸载：

1. 增加 Generation。
2. 标记当前绑定失效。
3. 取消可取消的异步任务。
4. 忽略旧 Generation 的完成回调。
5. 按所有权决定是否 Dispose。

不得让旧异步初始化结果覆盖新实例状态。

---

## 10. Vue Watch 与配置更新

### 10.1 配置更新模型

Vue Watch 仅用于监听用户配置变化。

不能代替 Runtime 的 Configuration Manager。

推荐流程：

```text
Vue Reactive Configuration
          │
          ▼
       Watch
          │
          ▼
      Config Diff
          │
          ▼
    Configuration Patch
          │
          ▼
     Runtime Update
          │
          ▼
    Pipeline Invalidation
```

### 10.2 禁止深度监听

禁止：

```ts
watch(
  engine,
  callback,
  { deep: true }
)
```

禁止对大型 Scene、Renderer 或 Engine Instance 进行无边界深度监听。

### 10.3 推荐更新方式

```ts
watch(
  () => props.configuration,
  async (next, previous, onCleanup) => {
    const controller = new AbortController()

    onCleanup(() => {
      controller.abort()
    })

    const patch = diffConfiguration(
      previous,
      next
    )

    if (patch.isEmpty) {
      return
    }

    await engine.updateConfiguration(
      patch
    )
  },
  {
    deep: false,
    flush: 'post'
  }
)
```

实际实现必须确保：

- 配置对象遵循不可变更新约定。
- Patch 具备明确版本。
- 旧更新可以取消或被 Generation Guard 忽略。
- 更新事务具备失败回滚语义。
- No-op 不触发无意义的 Pipeline 重算。

### 10.4 Flush 策略

| Flush | 适用场景 |
|---|---|
| pre | 需要在组件 DOM 更新前准备数据 |
| post | 依赖最新 DOM 尺寸或宿主状态 |
| sync | 极少量同步状态，不适用于大型配置更新 |

不得滥用 `flush: 'sync'`。

---

## 11. Vue 更新队列与 Frame Scheduler

### 11.1 调度边界

Vue 使用自己的响应式更新队列。

Engine 使用独立 Frame Scheduler。

二者不能混为一体。

```text
Vue Reactive Update
        │
        ▼
 Vue Component Update
        │
        ▼
 Adapter State Bridge
        │
        ▼
 Engine Configuration Update
        │
        ▼
 Runtime Pipeline
        │
        ▼
 Frame Scheduler
        │
        ▼
 Renderer Execution
```

### 11.2 nextTick 边界

`nextTick()` 只表示 Vue 更新队列的相关工作已经完成。

它不代表：

- Runtime Pipeline 已完成。
- Renderer 已执行。
- GPU 命令已提交。
- GPU 已完成。
- Frame 已呈现。

需要等待引擎结果时，必须使用 Engine 自身的异步 API 或 Frame Completion API。

---

## 12. EngineCanvas 组件规范

### 12.1 组件职责

`EngineCanvas` 是 Vue Adapter 提供的宿主组件。

负责：

- 创建 Canvas 宿主。
- 绑定 Engine Instance。
- 管理尺寸。
- 监听 DPR 变化。
- 建立和解除 DOM 绑定。
- 显示加载和错误状态。

不负责：

- 几何生成。
- Scene Model 管理。
- Semantic Pipeline 执行。
- Renderer 选择。
- GPU 资源直接管理。

### 12.2 Props

```ts
interface EngineCanvasProps {
  engine?: EngineInstance

  width?: number | string
  height?: number | string

  autoResize?: boolean

  observeDpr?: boolean

  keepAlivePolicy?: KeepAlivePolicy

  fallback?: 'none' | 'canvas2d'
}
```

`fallback` 仅表示宿主组件可选的展示策略，实际 Renderer 回退仍由 Renderer Selector 负责。

### 12.3 宿主尺寸

推荐：

```ts
const containerRef = ref<HTMLElement | null>(null)

onMounted(() => {
  // 创建 ResizeObserver
  // 绑定容器
  // 将尺寸变化提交给 Engine
})
```

必须区分：

- CSS Layout Size。
- Canvas Logical Size。
- Canvas Physical Size。
- Device Pixel Ratio。

不得直接将 CSS 像素作为 GPU Attachment 的物理尺寸。

### 12.4 ResizeObserver

要求：

- Observer 在挂载后创建。
- 卸载时断开。
- 合并短时间内的重复 Resize。
- 忽略无效尺寸。
- 使用最新尺寸版本。
- 防止 Resize 与 Frame 执行之间产生旧尺寸竞争。

### 12.5 多宿主支持

同一 Engine Instance 是否允许多个 Canvas 宿主，取决于 Core 对 Renderer Surface 和输出目标的支持能力。

Adapter 不得自行假设一个 Runtime 可以安全地同时绑定多个 Canvas。

多宿主需求应优先通过多个明确的 Output Target 或 Engine Instance 实现。

---

## 13. Teleport、多实例与嵌套 Provider

### 13.1 Teleport

Teleport 改变 DOM 渲染位置，但不改变 Vue 组件逻辑父子关系。

Adapter 必须避免将 DOM 位置变化误认为 Engine 所有权变化。

### 13.2 多实例

每个 Engine Context 必须拥有独立：

- Engine Instance。
- Lifecycle Binding。
- State Bridge。
- Event Subscription。
- Resource Ownership。
- Generation。

### 13.3 嵌套 Provider

允许嵌套 Provider。

默认采用最近的 Provider 注入规则。

不得自动将子 Provider 的实例合并到父 Provider。

### 13.4 实例隔离

不同 Engine Instance 之间不得共享可变的 Runtime 状态。

允许共享只读静态资源，但必须经过 Core Resource Manager 的所有权和生命周期管理。

---

## 14. SSR 与 Hydration

### 14.1 SSR 安全原则

Vue Adapter 必须允许在服务端安全导入。

模块顶层禁止访问：

- window。
- document。
- navigator。
- HTMLCanvasElement。
- WebGLRenderingContext。
- GPU。
- Worker。
- ResizeObserver。

### 14.2 延迟初始化

推荐流程：

```text
Server Rendering
      │
      ▼
Render Placeholder
      │
      ▼
Client Hydration
      │
      ▼
Component Mounted
      │
      ▼
Create or Bind Engine
      │
      ▼
Initialize Renderer
      │
      ▼
First Frame
```

### 14.3 Hydration 一致性

服务端和客户端必须保持稳定的初始 DOM 结构。

Canvas 初始化必须在客户端执行。

服务端不得尝试生成依赖浏览器 GPU 环境的最终渲染状态。

### 14.4 SSR 多请求隔离

不得在模块级创建共享 Engine Instance。

每个 SSR 应用实例必须拥有独立的注入上下文。

---

## 15. 事件系统与回调引用

### 15.1 回调更新

Composable 应避免长期持有过期的组件回调。

推荐通过内部浅层引用保存最新 Handler。

事件订阅不应因普通回调函数重新创建而反复执行昂贵的卸载和注册。

### 15.2 高频事件

以下事件可能高频触发：

- frame.started。
- frame.completed。
- frame.metrics。
- scene.updated。
- performance.updated。
- quality.changed。

必须提供：

- 事件过滤。
- 节流。
- 批量通知。
- 选择性订阅。
- 订阅级别清理。

### 15.3 错误传播

Adapter 应区分：

1. Engine Error。
2. Adapter Error。
3. Vue Component Error。
4. Async Initialization Error。
5. Event Handler Error。

事件回调抛出的异常不得破坏 Engine Event Dispatcher。

---

## 16. 资源所有权与释放

### 16.1 所有权类型

| 类型 | 含义 | 允许 Dispose |
|---|---|---|
| Owned | Adapter 创建并持有 | 是 |
| Borrowed | 外部提供 | 否 |
| Shared | 多方共享 | 仅释放自身租约 |

### 16.2 资源管理

Adapter 必须跟踪：

- Engine Subscription。
- ResizeObserver。
- DOM Event Listener。
- Frame Callback。
- Watcher。
- Worker Bridge。
- Canvas Binding。
- Temporary Resource Lease。

### 16.3 释放顺序

推荐：

1. 停止接收新事件。
2. 解除宿主绑定。
3. 取消或等待可取消任务。
4. 清理状态订阅。
5. 释放 Adapter 自有资源。
6. 对 Owned Engine 执行 Dispose。
7. 标记 Context 为 Disposed。

具体释放顺序应服从 Core 生命周期契约。

### 16.4 幂等性

所有清理入口必须幂等：

```ts
interface Disposable {
  dispose(): void | Promise<void>
}
```

多次调用 Dispose 不得造成重复释放或状态污染。

---

## 17. 公共 API 导出规范

### 17.1 导出内容

```ts
export {
  EnginePlugin,
  provideEngine
} from './plugin'

export {
  useEngine,
  useEngineState,
  useEngineStatus,
  useEngineEvent,
  useSceneSnapshot,
  useEngineSelector,
  useEngineReady
} from './composables'

export {
  EngineCanvas
} from './components'
```

### 17.2 API 分类

| 分类 | API |
|---|---|
| Plugin | EnginePlugin |
| Context | provideEngine |
| Instance | useEngine |
| State | useEngineState、useEngineStatus |
| Events | useEngineEvent |
| Scene | useSceneSnapshot |
| Selection | useEngineSelector |
| Lifecycle | useEngineReady |
| Component | EngineCanvas |

### 17.3 API 设计要求

- 公共 API 必须有完整 TypeScript 类型。
- 内部实现不得从公共入口导出。
- Composable 返回值必须明确 Ref、ComputedRef 和普通对象之间的区别。
- 所有需要清理的订阅必须有清理路径。
- 不得在 Adapter 中复制 Core 领域模型定义。

---

## 18. 测试与质量保证

### 18.1 单元测试

测试范围：

- Engine Context。
- Injection Key。
- State Bridge。
- Event Bridge。
- Ownership。
- Generation Guard。
- Cleanup Manager。
- Config Diff。

### 18.2 集成测试

测试范围：

- Provider 嵌套。
- Composable 生命周期。
- Engine 初始化和卸载。
- EngineCanvas。
- ResizeObserver。
- 多实例隔离。
- KeepAlive。
- Teleport。
- 异步初始化竞争。

### 18.3 SSR 测试

必须验证：

- 服务端导入成功。
- SSR 渲染不访问浏览器 API。
- 多请求实例隔离。
- Hydration 不产生不必要的 DOM 不一致。
- 客户端挂载后可以正常初始化。

### 18.4 生命周期测试

重点验证：

- Mounted → Unmounted。
- Mounted → Deactivated → Activated。
- 初始化中卸载。
- Dispose 中再次 Dispose。
- Owned 和 Borrowed 行为差异。
- Scope Dispose。
- Generation 变化。
- 异步任务返回旧结果。

### 18.5 验收标准

| ID | 验收要求 |
|---|---|
| VUE-001 | Vue Adapter 独立于 Core |
| VUE-002 | Core 不依赖 Vue |
| VUE-003 | Engine Instance 不被深度 Proxy |
| VUE-004 | 支持 provide/inject |
| VUE-005 | 支持多 Engine Instance |
| VUE-006 | 支持嵌套 Provider |
| VUE-007 | Composable 生命周期清理完整 |
| VUE-008 | 支持 useEngine |
| VUE-009 | 支持 useEngineState |
| VUE-010 | 支持 useEngineStatus |
| VUE-011 | 支持 useEngineEvent |
| VUE-012 | 支持 useSceneSnapshot |
| VUE-013 | 支持 useEngineSelector |
| VUE-014 | 支持 useEngineReady |
| VUE-015 | 支持 EngineCanvas |
| VUE-016 | ResizeObserver 清理正确 |
| VUE-017 | DPR 更新正确 |
| VUE-018 | 支持 KeepAlive |
| VUE-019 | 支持 Teleport |
| VUE-020 | 异步初始化竞争得到处理 |
| VUE-021 | 支持 Generation Guard |
| VUE-022 | 支持 Owned 实例清理 |
| VUE-023 | Borrowed 实例不会被销毁 |
| VUE-024 | 支持 Effect Scope 清理 |
| VUE-025 | SSR 安全导入 |
| VUE-026 | Hydration 行为稳定 |
| VUE-027 | 高频事件可控制 |
| VUE-028 | Watch 不执行无边界深度监听 |
| VUE-029 | API 类型完整 |
| VUE-030 | 所有公共 API 具备测试和文档 |

---

## 19. 分阶段实施计划

### V1：基础集成

- 建立 Package。
- 建立 Engine Context。
- 实现 provide/inject。
- 实现 useEngine。
- 实现 Owned/Borrowed 所有权。

### V2：响应式桥接

- 实现 State Bridge。
- 实现 useEngineState。
- 实现 useEngineStatus。
- 实现 useEngineSelector。
- 实现 useSceneSnapshot。

### V3：生命周期与事件

- 实现 useEngineEvent。
- 实现 Scope Cleanup。
- 实现 Generation Guard。
- 实现异步初始化和错误处理。

### V4：Canvas 与高级集成

- 实现 EngineCanvas。
- 实现 ResizeObserver。
- 实现 DPR 适配。
- 实现 KeepAlive。
- 验证 Teleport 和多实例。

### V5：产品化

- SSR/Hydration 测试。
- 类型测试。
- API 文档。
- 示例工程。
- CI 质量门禁。
- 发布与版本治理。

---

## 20. 禁止事项

1. Core 直接依赖 Vue。
2. 使用 `reactive(engine)`。
3. 将完整 SceneGraph 深度响应式化。
4. 在模块顶层访问浏览器 API。
5. 使用全局 Engine 单例。
6. 在 setup 阶段直接操作 DOM。
7. 将 `nextTick()` 当成 Frame 完成信号。
8. 将 KeepAlive Deactivated 当成 Dispose。
9. 对大型 Engine 对象执行 deep watch。
10. 让 Borrowed Instance 被 Adapter 自动销毁。
11. 忽略异步初始化中的组件卸载。
12. 将 Vue 更新队列当成 Engine Scheduler。
13. 在事件回调异常时破坏 Engine Event Dispatcher。
14. 将 Adapter 内部状态对象暴露为长期公共契约。
15. 在没有能力验证的情况下假设所有 Renderer 支持相同生命周期操作。

---

## 21. 架构决策记录

### ADR-VUE-001：采用独立 Vue Adapter Package

**决策：** 采用 `@regalpine/generative-art-vue`。

理由：保持 Core 与框架解耦。

### ADR-VUE-002：采用 Composition API

**决策：** 以 Composables 作为主要集成方式。

理由：便于生命周期管理、组合和类型约束。

### ADR-VUE-003：Engine Instance 不进入深度响应式系统

**决策：** 使用 `shallowRef` 与 `markRaw`。

理由：避免大型复杂对象被 Proxy 化。

### ADR-VUE-004：采用 provide/inject

**决策：** 支持组件树级实例注入。

理由：实现多实例隔离和明确的依赖关系。

### ADR-VUE-005：采用 Scope-based Cleanup

**决策：** Composable 资源关联 Effect Scope。

理由：减少订阅和资源泄漏。

### ADR-VUE-006：KeepAlive 使用独立策略

**决策：** Preserve、Suspend、Detach、Dispose 显式区分。

理由：避免缓存组件生命周期与引擎生命周期混淆。

### ADR-VUE-007：SSR 延迟初始化

**决策：** 浏览器相关操作推迟到客户端挂载之后。

理由：保证服务端安全和 Hydration 稳定。

### ADR-VUE-008：配置更新采用 Patch

**决策：** 使用 Watch + Config Diff + Runtime Update。

理由：避免深度监听和无意义的全量重算。

---

## 22. 冻结建议

建议将以下设计作为 GAQ-08-03 的后续实现基线：

1. Vue Adapter 独立 Package。
2. Composition API 为主要集成方式。
3. Engine Instance 使用浅层响应式引用。
4. provide/inject 实现实例上下文。
5. Composable 统一管理订阅和生命周期。
6. KeepAlive 策略显式化。
7. SSR 安全导入与延迟初始化。
8. Watch 只承担配置变化检测。
9. Runtime 和 Frame Scheduler 保持独立。
10. Owned、Borrowed、Shared 所有权明确。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 23. 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 本篇完成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 待生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 待生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 待生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 待生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 待生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：3/10。剩余 7 篇。**

下一篇：**GAQ-08-04《Web Component Adapter 与 Custom Element 规范》**。