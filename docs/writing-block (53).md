# GAQ-08-02：React Adapter、Hooks 与生命周期集成规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-02 |
| 规范名称 | React Adapter、Hooks 与生命周期集成规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art-react` |
| 核心依赖 | `@regalpine/generative-art` |
| 所属系列 | GAQ-08 框架适配与公共 API |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-08-01、GAQ-01-06、GAQ-01-07、GAQ-03-01、GAQ-04-08 |
| 适用范围 | React 组件、Hooks、Engine Binding、生命周期和状态订阅 |

---

## 1. 概述

### 1.1 建设背景

React 采用声明式 UI 模型和组件生命周期管理机制，而 Generative Geometric Art Engine 具有独立的 Runtime、Scene、Renderer 和资源生命周期。

二者之间存在不同的执行模型：

- React 管理组件树和 UI 更新。
- Engine Runtime 管理引擎执行状态。
- Scene 管理场景数据和版本。
- Renderer 管理绘制资源和帧执行。
- Worker 管理异步计算任务。
- React Adapter 负责协调两套生命周期。

如果直接在 React 组件中创建和操作 Engine Instance，容易产生：

1. 重复创建引擎实例。
2. Strict Mode 下重复初始化。
3. 组件重渲染导致 Runtime 更新。
4. 异步初始化完成时组件已经卸载。
5. 组件卸载时错误销毁共享实例。
6. 高频引擎事件导致 React 频繁更新。
7. React Concurrent Rendering 与引擎副作用发生冲突。
8. SSR 环境访问浏览器对象。
9. 多组件共享引擎时订阅和销毁边界不清晰。

本规范建立统一 React Adapter 和 Hooks 体系。

### 1.2 建设目标

- 建立独立 React Adapter Package。
- 提供统一 EngineProvider。
- 提供统一 useEngine Hook。
- 提供统一 useEngineState Hook。
- 提供统一 useEngineEvent Hook。
- 提供统一 useSceneSnapshot Hook。
- 提供统一 useEngineSelector Hook。
- 管理 Engine Instance 所有权。
- 适配 React Strict Mode。
- 适配 Concurrent Rendering。
- 支持 SSR 和 Hydration。
- 避免无意义的 React Re-render。
- 保证 React Adapter 不越权管理 Core 内部状态。

### 1.3 非目标

本规范不负责：

- React 创作编辑器。
- React 图形组件库。
- React UI Design System。
- Canvas 绘图算法。
- Scene 编辑器。
- Geometry、Pattern、Layout 等领域逻辑。
- Runtime 内部执行机制。
- Renderer 内部资源管理。

---

## 2. Package 架构

### 2.1 包结构

```text
packages/
├── core/
│   └── @regalpine/generative-art/
│
└── react/
    └── @regalpine/generative-art-react/
        ├── src/
        │   ├── components/
        │   │   ├── EngineProvider.tsx
        │   │   └── EngineCanvas.tsx
        │   │
        │   ├── hooks/
        │   │   ├── useEngine.ts
        │   │   ├── useEngineState.ts
        │   │   ├── useEngineEvent.ts
        │   │   ├── useSceneSnapshot.ts
        │   │   ├── useEngineSelector.ts
        │   │   └── useEngineStatus.ts
        │   │
        │   ├── context/
        │   │   └── EngineContext.ts
        │   │
        │   ├── binding/
        │   │   ├── EngineBinding.ts
        │   │   ├── EngineBindingStore.ts
        │   │   └── BindingLifecycle.ts
        │   │
        │   ├── internal/
        │   │   ├── ownership.ts
        │   │   ├── generation.ts
        │   │   └── cleanup.ts
        │   │
        │   └── index.ts
        │
        └── tests/
            ├── lifecycle/
            ├── hooks/
            ├── provider/
            ├── concurrency/
            ├── ssr/
            └── contract/
```

目录为建议结构，允许根据现有仓库布局调整，但不得破坏模块职责边界。

### 2.2 依赖关系

```text
React Application
       |
       v
React Components
       |
       v
React Hooks
       |
       v
Engine Binding
       |
       v
Core Public API
       |
       v
Engine Instance
       |
       v
Runtime
```

### 2.3 依赖约束

React Adapter 可以依赖：

- React。
- React DOM 类型。
- Core Public API。

React Adapter 不得依赖：

- Vue。
- Angular。
- Core Internal Modules。
- Renderer 私有实现。
- Runtime 私有 Manager。
- Worker 内部消息实现。

### 2.4 Peer Dependencies

React 应作为 Peer Dependency 管理。

```json
{
  "peerDependencies": {
    "react": ">=18.0.0",
    "react-dom": ">=18.0.0"
  }
}
```

实际支持版本必须通过 CI 兼容性矩阵验证，不得仅凭 Peer Dependency 范围宣称全部版本兼容。

---

## 3. React 集成总体模型

### 3.1 三种使用方式

React Adapter 提供三种主要集成方式：

| 模式 | 说明 | 适用场景 |
|---|---|---|
| Provider Mode | Context 提供共享 Engine | 多组件共享 |
| Hook Mode | Hook 管理局部 Engine | 简单独立场景 |
| External Instance Mode | 外部创建 Engine 后注入 | 高级集成和外部生命周期管理 |

三种方式使用相同的 Core API 和生命周期语义。

### 3.2 推荐模式

默认推荐 Provider Mode。

理由：

- 生命周期集中管理。
- 多个组件可以共享实例。
- 避免重复创建 Engine。
- 便于统一配置和事件管理。
- 有利于隔离 UI 状态与引擎状态。

Hook Mode 应主要作为 Provider 的便捷封装，而不是另起一套引擎管理模型。

---

## 4. EngineProvider

### 4.1 职责

EngineProvider 负责：

- 创建或接收 Engine Instance。
- 建立 Context。
- 提供实例访问。
- 管理 Provider 级别订阅。
- 根据所有权策略管理销毁。
- 处理初始化和销毁竞态。
- 向后代组件提供统一 Engine Binding。

Provider 不负责：

- Semantic Pipeline 执行。
- Scene 业务编辑。
- Renderer 选择算法。
- GPU 资源管理。

### 4.2 Props

```ts
interface EngineProviderProps {
  children: React.ReactNode;

  engine?: EngineInstance;

  options?: EngineOptions;

  ownership?: "owned" | "borrowed";

  autoInitialize?: boolean;

  onReady?: (
    engine: EngineInstance
  ) => void;

  onError?: (
    error: EngineError
  ) => void;
}
```

约束：

1. `engine` 与 `options` 同时出现时必须定义明确的优先级。
2. 默认情况下，外部传入的 Engine 为 Borrowed。
3. Provider 自行创建的 Engine 为 Owned。
4. Borrowed Engine 不得由 Provider 自动销毁。
5. 配置变化不得导致无条件重建实例。
6. `onReady` 不得在 React Render 阶段执行。
7. `onError` 不得在渲染期间同步产生副作用。

### 4.3 创建实例

```tsx
function App() {
  return (
    <EngineProvider
      options={{
        renderer: {
          mode: "auto"
        }
      }}
      autoInitialize
    >
      <Artwork />
    </EngineProvider>
  );
}
```

以上为概念示例。具体 `RendererPreference` 字段应与 Core 实际公共类型保持一致。

### 4.4 Context

```ts
interface EngineContextValue {
  readonly engine: EngineInstance;

  readonly binding: EngineBinding;

  readonly ownership: "owned" | "borrowed";

  readonly ready: boolean;

  readonly error: EngineError | null;
}
```

Context Value 应尽量保持引用稳定。

不能因为无关状态变化而创建新的 Context Value，导致所有消费者重新渲染。

### 4.5 Provider 嵌套

允许不同 Provider 管理不同 Engine Instance。

```tsx
<EngineProvider options={engineAOptions}>
  <SceneA />

  <EngineProvider options={engineBOptions}>
    <SceneB />
  </EngineProvider>
</EngineProvider>
```

内层 Provider 必须覆盖当前子树的 Engine Context，但不能影响外层实例。

---

## 5. Engine Instance 创建与所有权

### 5.1 创建时机

Engine Instance 不得在组件函数的每次执行过程中直接创建。

推荐采用明确的实例工厂和生命周期控制器。

```ts
function createOwnedEngine(
  options?: EngineOptions
): EngineInstance {
  return createEngine(options);
}
```

实例创建与 React Render 必须分离。

### 5.2 所有权规则

| 场景 | 所有权 | Provider 销毁行为 |
|---|---|---|
| Provider 自行创建 | Owned | 负责 dispose |
| 外部传入 | Borrowed | 不负责 dispose |
| 外部共享容器提供 | Borrowed | 仅解除自身绑定 |
| 多 Provider 共享 | Shared 管理方 | 由共享管理方负责 |

### 5.3 所有权转移

V1.0 不建议支持隐式所有权转移。

如果 Provider 从 Engine A 切换到 Engine B：

1. 停止订阅 A。
2. 解除 A 的容器绑定。
3. 清理 A 对应的局部资源。
4. 创建 B 的 Binding。
5. 建立 B 的订阅。
6. 根据 A 的所有权决定是否 dispose。

### 5.4 禁止行为

- 禁止因父组件重新渲染而重新创建 Engine。
- 禁止把 Borrowed Engine 当作 Owned Engine。
- 禁止多个 Provider 无协调地销毁同一个实例。
- 禁止在 render 阶段执行 initialize。
- 禁止在 render 阶段执行 dispose。

---

## 6. React Hooks 体系

### 6.1 Hooks 清单

| Hook | 职责 |
|---|---|
| `useEngine` | 获取当前 Engine Instance |
| `useEngineState` | 订阅 Engine 状态 |
| `useEngineStatus` | 读取生命周期状态 |
| `useEngineEvent` | 订阅引擎事件 |
| `useSceneSnapshot` | 订阅 Scene Snapshot |
| `useEngineSelector` | 选择性订阅状态 |
| `useEngineReady` | 读取初始化状态 |

### 6.2 Hook 设计原则

- 必须遵守 Rules of Hooks。
- 不得在 Hook 内创建隐式重复实例。
- 不得直接访问 Runtime 私有对象。
- 不得在 render 阶段触发副作用。
- 订阅必须具备自动清理机制。
- 高频数据必须提供选择性订阅。
- Snapshot 必须满足稳定性要求。

---

## 7. useEngine

### 7.1 定义

```ts
function useEngine(): EngineInstance;
```

### 7.2 行为

- 从最近的 EngineProvider 获取实例。
- 如果 Provider 不存在，抛出明确的集成错误。
- 不负责创建实例。
- 不负责销毁实例。
- 不创建额外订阅。

### 7.3 错误

```text
GAQ-REACT-NO-PROVIDER
```

错误应明确提示当前组件不在 EngineProvider 管理范围内。

### 7.4 示例

```tsx
function ArtworkControls() {
  const engine = useEngine();

  return (
    <button
      onClick={() => {
        engine.start();
      }}
    >
      Start
    </button>
  );
}
```

---

## 8. useEngineState 与 External Store

### 8.1 设计目标

React 需要订阅 Engine 外部状态，但不能直接将 Runtime 内部可变对象作为 React State。

应使用 Core 提供的 External Store 契约。

### 8.2 推荐实现

React 18 及以上版本优先采用 `useSyncExternalStore`。

```ts
function useEngineState<T>(
  store: ExternalStore<T>
): T {
  return React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot
  );
}
```

实际实现必须保证：

- `subscribe` 返回稳定的取消订阅函数。
- `getSnapshot` 在状态未变化时返回稳定结果。
- Snapshot 不包含可变内部引用。
- SSR Snapshot 与客户端初始化行为明确。
- 不在 Snapshot 读取过程中触发更新。

### 8.3 Snapshot 稳定性

错误示例：

```ts
function getSnapshot() {
  return {
    state: engine.state
  };
}
```

如果每次读取都创建新对象，React 可能持续判断 Snapshot 已变化。

推荐由 Store 维护稳定 Snapshot：

```ts
class EngineStateStore {
  private snapshot: EngineStateSnapshot;

  getSnapshot = () => {
    return this.snapshot;
  };
}
```

只有引擎状态实际变化时才更新 Snapshot 引用。

### 8.4 更新策略

| 数据类型 | React 更新策略 |
|---|---|
| Engine State | 状态变化时更新 |
| Scene Revision | 提交时更新 |
| Renderer Status | 状态变化时更新 |
| Quality Level | 决策变化时更新 |
| Frame Metrics | 限频更新 |
| GPU 内部数据 | 默认不直接订阅 |

---

## 9. useEngineStatus 与 useEngineReady

### 9.1 useEngineStatus

```ts
function useEngineStatus(): EngineState;
```

只订阅生命周期状态，不应订阅所有 Runtime 事件。

### 9.2 useEngineReady

```ts
function useEngineReady(): boolean;
```

当 Engine 达到允许使用的 Ready 状态时返回 true。

不得将 `initialized`、`ready` 和 `running` 混为同一个状态。

### 9.3 状态边界

| 状态 | 含义 |
|---|---|
| Created | 已创建 |
| Initializing | 初始化中 |
| Ready | 已准备好 |
| Running | 正在运行 |
| Stopped | 已停止 |
| Failed | 初始化或运行失败 |
| Disposing | 正在销毁 |
| Disposed | 已销毁 |

---

## 10. useEngineEvent

### 10.1 定义

```ts
function useEngineEvent<
  TEvent extends EngineEvent
>(
  eventType: TEvent["type"],
  listener: (event: TEvent) => void
): void;
```

### 10.2 行为

- 组件挂载后订阅。
- 事件处理函数变化时更新订阅行为。
- 组件卸载时取消订阅。
- 不得重复订阅。
- 不得保留已经卸载组件的回调引用。

### 10.3 Callback 稳定性

事件回调可能在每次 React Render 后发生变化。

Adapter 应使用经过验证的最新回调引用策略，避免不必要地重复注册事件监听器。

不得为了保持订阅稳定而调用已经过期的闭包状态。

### 10.4 高频事件

高频事件可以提供：

```ts
interface EventSubscriptionOptions {
  throttleMs?: number;

  batch?: boolean;

  latestOnly?: boolean;
}
```

默认不对所有事件自动节流。

节流只能改变通知频率，不得改变核心事件的业务语义。

---

## 11. useSceneSnapshot

### 11.1 定义

```ts
function useSceneSnapshot(): SceneSnapshot;
```

### 11.2 行为

- 订阅当前 Engine 的 Scene Snapshot。
- Snapshot 提交后通知 React。
- 不允许直接修改 Snapshot。
- 不允许通过 React State 复制维护权威 Scene。
- 读取必须满足 Snapshot 稳定性要求。

### 11.3 大型 Scene 优化

对于大型 Scene：

- 默认只订阅 Scene Revision。
- 通过 Selector 获取局部数据。
- 采用不可变 Snapshot。
- 避免将整个 Scene 转换为新的 React Object Tree。
- 避免每帧读取完整 Scene Snapshot。

### 11.4 只读约束

SceneSnapshot 是引擎数据视图，不是 React 表单状态。

编辑行为必须通过 Core Command 或 Scene Transaction 完成。

---

## 12. useEngineSelector

### 12.1 目标

减少不相关引擎状态变化造成的组件重新渲染。

### 12.2 接口

```ts
function useEngineSelector<TState, TSelected>(
  store: ExternalStore<TState>,
  selector: (state: TState) => TSelected,
  equalityFn?: (
    previous: TSelected,
    next: TSelected
  ) => boolean
): TSelected;
```

### 12.3 选择规则

- Selector 必须是纯函数。
- Selector 不得修改输入状态。
- Selector 不得触发 Runtime 更新。
- 默认采用 `Object.is` 比较。
- 复杂结构可采用用户提供的 Equality Function。
- 选择结果应尽量保持稳定引用。

### 12.4 性能约束

Selector 不应每帧遍历完整 Scene。

大型计算应在 Core 或专用计算层完成。

React Selector 只负责选择已提供的状态数据。

---

## 13. EngineCanvas 组件

### 13.1 定位

EngineCanvas 是可选的便捷容器组件，不是引擎核心能力。

负责：

- 提供 Canvas 容器。
- 绑定 Engine Instance。
- 管理容器尺寸。
- 处理挂载与解绑。
- 提供错误回调。

### 13.2 Props

```ts
interface EngineCanvasProps {
  className?: string;

  style?: React.CSSProperties;

  engine?: EngineInstance;

  width?: number | string;

  height?: number | string;

  onReady?: (
    engine: EngineInstance
  ) => void;

  onError?: (
    error: EngineError
  ) => void;
}
```

### 13.3 示例

```tsx
function Artwork() {
  return (
    <EngineProvider options={engineOptions}>
      <EngineCanvas
        style={{
          width: "100%",
          height: "480px"
        }}
      />
    </EngineProvider>
  );
}
```

### 13.4 容器管理

EngineCanvas 不得自行实现一套与 Core 不同的 Renderer 生命周期。

它只能调用统一 Binding API。

### 13.5 尺寸变化

推荐使用 ResizeObserver。

必须：

- 在 Effect 中注册。
- 在清理函数中解除观察。
- 对连续尺寸变化进行合理合并。
- 忽略无效尺寸。
- 处理组件卸载与 Resize 回调并发。
- 避免 Resize 触发无限渲染循环。

---

## 14. React Strict Mode

### 14.1 适配要求

开发环境下 Strict Mode 可能重复执行部分生命周期流程，以帮助发现副作用问题。

Adapter 不得假定 Effect 只执行一次。

### 14.2 必须支持

- 重复建立和清理订阅。
- 初始化与清理交错。
- 重复 mount/unmount。
- 已销毁实例检测。
- 异步初始化取消。
- 过期 Generation 拒绝。

### 14.3 禁止规避

禁止通过全局布尔变量或一次性标记，简单跳过第二次 Effect 执行。

此类方式可能掩盖真实的资源泄漏。

### 14.4 初始化策略

推荐：

1. Engine Instance 创建与 React Render 分离。
2. Effect 中建立 Binding。
3. 使用 Generation Guard 管理异步初始化。
4. 清理时取消订阅和未完成操作。
5. 根据实例所有权执行最终销毁。

如果 Core 初始化不可取消，Adapter 必须确保初始化完成后检查当前 Generation，并对过期实例执行正确清理。

---

## 15. Concurrent Rendering

### 15.1 基本原则

React Concurrent Rendering 允许渲染工作被中断或重新执行。

因此：

- Render 阶段必须保持纯函数语义。
- 不得在 Render 阶段初始化 Engine。
- 不得在 Render 阶段修改 Scene。
- 不得在 Render 阶段启动 Renderer。
- 不得在 Render 阶段注册永久事件订阅。

### 15.2 外部状态同步

使用 `useSyncExternalStore` 保证外部状态与 React 渲染的一致性。

### 15.3 Transition

React Transition 可以用于 UI 状态更新。

但不能将 React Transition 等同于 Engine Runtime Transaction。

二者分别管理 UI 更新和引擎数据提交。

### 15.4 Suspense

V1.0 不要求 EngineProvider 必须支持 Suspense。

如果未来提供 Suspense 集成，必须明确：

- 初始化 Promise 所有权。
- 重试语义。
- 取消行为。
- Error Boundary 行为。
- 组件卸载时的资源释放。

不得通过抛出任意未管理 Promise 实现不完整的 Suspense 支持。

---

## 16. 配置更新与 React Props

### 16.1 更新原则

React Props 是外部输入，不是 Runtime 内部配置对象。

必须经过统一配置更新接口。

### 16.2 引用变化

不能仅因为 Props 对象引用变化就触发完整 Runtime 重建。

应根据配置字段和配置语义进行比较。

### 16.3 更新分类

| 更新类型 | 处理方式 |
|---|---|
| Renderer Preference | 配置事务 |
| Quality Profile | Quality Controller |
| Scene Definition | Scene Transaction |
| Viewport Size | Resize |
| Event Callback | 更新回调引用 |
| Diagnostics Options | 诊断配置更新 |
| Worker Options | 根据变更影响决定是否重建 |

### 16.4 不可变配置

推荐通过 `useMemo` 稳定配置对象，但 Adapter 不得强制用户必须使用 `useMemo` 才能获得正确行为。

Adapter 自身必须具有明确的配置变更检测机制。

---

## 17. 多实例与嵌套场景

### 17.1 多实例

允许同一 React 应用创建多个独立 Engine Instance。

```tsx
function Dashboard() {
  return (
    <>
      <EngineProvider options={engineAOptions}>
        <ArtworkA />
      </EngineProvider>

      <EngineProvider options={engineBOptions}>
        <ArtworkB />
      </EngineProvider>
    </>
  );
}
```

### 17.2 实例隔离

不同 Engine Instance 的以下资源必须隔离：

- Runtime。
- Scene。
- Renderer。
- Event Subscription。
- Resource Scope。
- Worker Task Scope。
- Diagnostics Context。

### 17.3 嵌套 Context

嵌套 Provider 必须采用最近祖先原则。

子组件不能意外获取外层实例。

### 17.4 共享实例

如果多个组件使用同一 Engine Instance：

- 由一个明确的所有者管理实例销毁。
- 每个消费者独立管理自己的订阅。
- 容器绑定必须避免互相覆盖。
- 多 Canvas 渲染需求必须由 Core 明确支持，不能假设一个 Renderer 可以同时绑定任意数量的 Canvas。

---

## 18. SSR 与 Hydration

### 18.1 SSR 安全导入

React Adapter 的模块导入不能直接访问：

- window。
- document。
- navigator。
- HTMLCanvasElement。
- WebGL API。
- WebGPU API。

### 18.2 初始化时机

引擎初始化必须发生在客户端适当的生命周期阶段。

服务端不得创建浏览器 Renderer。

### 18.3 Server Snapshot

`useSyncExternalStore` 必须提供适当的 Server Snapshot。

SSR 输出应采用稳定、可预测的初始状态。

### 18.4 Hydration

必须确保：

- 服务端和客户端初始 UI 一致。
- 不在服务端生成随机且不稳定的 Engine 状态。
- 不在 Hydration 期间重复初始化。
- 不因 Renderer 能力差异导致 UI 状态错误。
- 客户端初始化失败时有明确降级和错误处理机制。

### 18.5 动态导入

如果某些实现模块依赖浏览器环境，应通过客户端延迟导入处理。

不得让 Core Package 本身失去 SSR 安全导入能力。

---

## 19. 错误处理与恢复

### 19.1 错误分类

```ts
type ReactAdapterErrorCode =
  | "NO_PROVIDER"
  | "ENGINE_INITIALIZATION_FAILED"
  | "BINDING_FAILED"
  | "STALE_GENERATION"
  | "ENGINE_DISPOSED"
  | "OWNERSHIP_VIOLATION"
  | "SUBSCRIPTION_FAILED"
  | "SSR_UNSUPPORTED_OPERATION"
  | "UNMOUNT_DURING_INITIALIZATION";
```

### 19.2 错误处理职责

| 错误 | 处理责任 |
|---|---|
| React Render Error | React Error Boundary |
| Adapter Binding Error | React Adapter |
| Engine Initialization Error | Core + Adapter 转发 |
| Renderer Error | Core Runtime |
| GPU Device Lost | Renderer Recovery |
| Worker Failure | Worker Runtime |
| Component Unmount | Adapter Cleanup |

### 19.3 恢复原则

Adapter 不得擅自重建整个 Engine 来掩盖 Renderer 或 Worker 的可恢复错误。

恢复应交由 Core 对应子系统执行。

### 19.4 错误上下文

错误事件应包含：

- Engine ID。
- Binding ID。
- Component Scope（可用时）。
- Generation。
- Error Code。
- Recoverability。
- Original Cause（仅在适当诊断级别暴露）。

不得向普通 UI 错误信息泄露不必要的内部堆栈和敏感数据。

---

## 20. 性能治理

### 20.1 React Render 控制

React Adapter 必须避免：

- 每帧更新整个 Context。
- 每次 Runtime 事件更新所有消费者。
- 每次组件 Render 重新绑定 Engine。
- 高频事件直接进入全局 React State。
- 将完整 Scene Snapshot 复制到组件 State。

### 20.2 订阅粒度

推荐按以下维度提供订阅：

- Engine Lifecycle。
- Renderer Status。
- Scene Revision。
- Quality Level。
- Selected Metrics。
- Specific Event Type。

### 20.3 批量通知

允许对非关键 UI 事件进行批量通知。

但批量通知不得改变 Runtime 的实际执行顺序和事务提交语义。

### 20.4 性能指标

至少监测：

| 指标 | 说明 |
|---|---|
| Provider Render Count | Provider 渲染次数 |
| Consumer Render Count | 消费者渲染次数 |
| Subscription Count | 活跃订阅数 |
| Binding Count | 活跃 Binding 数 |
| Initialization Duration | 初始化耗时 |
| Cleanup Duration | 清理耗时 |
| Stale Callback Count | 过期回调次数 |
| Unreleased Binding Count | 未释放绑定数量 |

指标采集不得成为生产环境的额外显著性能负担。

---

## 21. 测试规范

### 21.1 单元测试

- Hook 行为。
- Store Snapshot。
- Selector。
- Callback 更新。
- Ownership。
- Generation Guard。
- Cleanup。

### 21.2 集成测试

- Provider 初始化。
- 多实例。
- 嵌套 Provider。
- Borrowed Instance。
- Owned Instance。
- Scene Snapshot 更新。
- Event Subscription。
- ResizeObserver。
- Renderer 初始化失败。

### 21.3 React 行为测试

必须覆盖：

- Strict Mode。
- Concurrent Rendering。
- Suspense（如实现）。
- Error Boundary。
- SSR。
- Hydration。
- 快速挂载和卸载。
- 初始化期间卸载。
- Props 连续变化。
- 多消费者共享实例。

### 21.4 资源测试

验证：

- 所有订阅都能解除。
- Owned Engine 正确销毁。
- Borrowed Engine 不被误销毁。
- ResizeObserver 正确释放。
- Worker Task 不因组件卸载产生无效回调。
- GPU/Canvas 资源由 Core 正确管理。
- dispose 后不存在有效 Binding。

### 21.5 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| REACT-001 | React Adapter 独立发布 | P0 |
| REACT-002 | Core 不依赖 React | P0 |
| REACT-003 | EngineProvider 提供稳定 Context | P0 |
| REACT-004 | 支持 Owned Instance | P0 |
| REACT-005 | 支持 Borrowed Instance | P0 |
| REACT-006 | 不错误销毁 Borrowed Instance | P0 |
| REACT-007 | useEngine 正确获取实例 | P0 |
| REACT-008 | useEngineState 使用稳定 Snapshot | P0 |
| REACT-009 | useSyncExternalStore 集成正确 | P0 |
| REACT-010 | useEngineEvent 自动清理订阅 | P0 |
| REACT-011 | 回调变化不产生过期闭包问题 | P0 |
| REACT-012 | useSceneSnapshot 保持只读语义 | P0 |
| REACT-013 | useEngineSelector 支持相等性比较 | P1 |
| REACT-014 | EngineCanvas 正确绑定容器 | P0 |
| REACT-015 | ResizeObserver 正确释放 | P0 |
| REACT-016 | Strict Mode 下无资源泄漏 | P0 |
| REACT-017 | Concurrent Rendering 下无副作用 | P0 |
| REACT-018 | 异步初始化竞态得到处理 | P0 |
| REACT-019 | Generation Guard 正确工作 | P0 |
| REACT-020 | 多实例相互隔离 | P0 |
| REACT-021 | 嵌套 Provider 正确覆盖 Context | P0 |
| REACT-022 | SSR 安全导入 | P0 |
| REACT-023 | Hydration 不重复初始化 | P0 |
| REACT-024 | 高频事件不会造成无界 UI 更新 | P0 |
| REACT-025 | Scene Snapshot 更新语义正确 | P0 |
| REACT-026 | Renderer 错误不被 Adapter 错误处理吞掉 | P0 |
| REACT-027 | React Error Boundary 职责清晰 | P0 |
| REACT-028 | dispose 后无活跃订阅 | P0 |
| REACT-029 | TypeScript 类型与实际 API 一致 | P0 |
| REACT-030 | React Adapter Contract Test 全部通过 | P0 |

---

## 22. 分阶段实施计划

### Phase 1：React Package 基础

建立：

- Package。
- Peer Dependencies。
- Public Export。
- Engine Context。
- Engine Binding。

验收：React Package 可独立构建和导入。

### Phase 2：Provider 与所有权

建立：

- EngineProvider。
- Owned/Borrowed 模式。
- Instance Lifecycle。
- Generation Guard。
- Async Initialization。

验收：多实例和重复挂载场景正确。

### Phase 3：Hooks

建立：

- useEngine。
- useEngineState。
- useEngineStatus。
- useEngineEvent。
- useSceneSnapshot。
- useEngineSelector。

验收：状态订阅、事件订阅和清理正确。

### Phase 4：Canvas Host

建立：

- EngineCanvas。
- DOM Binding。
- ResizeObserver。
- DPR Integration。
- Renderer Host Binding。

验收：容器尺寸变化和卸载资源释放正确。

### Phase 5：高级 React 场景

验证：

- Strict Mode。
- Concurrent Rendering。
- Error Boundary。
- SSR。
- Hydration。
- 多 Provider。

验收：React 生命周期和 Core 生命周期不冲突。

### Phase 6：发布治理

建立：

- API 文档。
- 示例项目。
- Contract Tests。
- React 版本兼容矩阵。
- Package Release Pipeline。

验收：公开 API、类型和实现保持一致。

---

## 23. 禁止事项

1. 禁止在 React Render 阶段创建 Engine Instance。
2. 禁止在 Render 阶段调用 initialize、start、dispose。
3. 禁止将 Engine 内部可变对象直接作为 React State。
4. 禁止在组件每次 Render 时重新订阅事件。
5. 禁止忽略 Strict Mode 的重复生命周期行为。
6. 禁止使用全局标记规避 Strict Mode。
7. 禁止将 React State 更新等同于 Scene Transaction。
8. 禁止将 React Transition 等同于 Runtime Transaction。
9. 禁止在每帧更新整个 Provider Context。
10. 禁止将所有 Engine Event 转换为 React State。
11. 禁止 Borrowed Instance 被 Provider 自动销毁。
12. 禁止在 SSR 模块导入阶段访问浏览器对象。
13. 禁止 Adapter 接管 Renderer 资源释放。
14. 禁止用 React Error Boundary 替代 Engine Recovery。
15. 禁止在组件卸载后执行过期异步回调。
16. 禁止通过复制完整 Scene Snapshot 构建第二套权威状态。

---

## 24. 架构决策记录（ADR）

### ADR-REACT-001：React Adapter 独立发布

**决策：** React Adapter 作为独立 Package 发布，React 使用 Peer Dependency。

### ADR-REACT-002：Provider 作为主要集成入口

**决策：** Provider Mode 为默认推荐集成模式。

### ADR-REACT-003：Engine Instance 使用显式所有权

**决策：** Provider 区分 Owned 和 Borrowed，不进行隐式销毁。

### ADR-REACT-004：外部状态采用 useSyncExternalStore

**决策：** React 18+ 通过 `useSyncExternalStore` 订阅 Core External Store。

### ADR-REACT-005：Hook 仅负责访问与订阅

**决策：** Hook 不承担领域计算和 Runtime 编排职责。

### ADR-REACT-006：Strict Mode 必须原生兼容

**决策：** 通过幂等操作、清理机制和 Generation Guard 实现兼容，不使用全局标记规避。

### ADR-REACT-007：EngineCanvas 作为可选组件

**决策：** 提供便捷 Canvas 容器，但不将其作为 Core 必需组件。

### ADR-REACT-008：高频事件与 React Render 解耦

**决策：** 使用选择性订阅、批量通知和节流策略管理 UI 更新频率。

---

## 25. 冻结建议

| 决策项 | 建议 |
|---|---|
| React Package | 独立发布 |
| React 依赖 | Peer Dependency |
| 推荐集成模式 | EngineProvider |
| 实例所有权 | Owned/Borrowed |
| Hook 体系 | 访问、订阅、选择 |
| 外部状态 | useSyncExternalStore |
| Scene 数据 | Snapshot 只读 |
| 事件订阅 | 自动清理 |
| React Strict Mode | 原生兼容 |
| Concurrent Rendering | Render 纯函数化 |
| Canvas 容器 | EngineCanvas |
| 尺寸管理 | ResizeObserver |
| SSR | 安全导入、延迟初始化 |
| 高频事件 | 选择性订阅、节流 |
| 错误处理 | React 与 Core 分层 |

本规范建议作为 React Adapter 实现基线。正式冻结前，应以目标 React 版本矩阵和 Core Public API 实际契约进行验证。

---

## 26. GAQ-08 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 本篇 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 待生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 待生成 |
| GAQ-08-05 | Canvas Host、DOM 容器与尺寸管理规范 | 待生成 |
| GAQ-08-06 | 状态订阅、事件绑定与响应式更新规范 | 待生成 |
| GAQ-08-07 | SSR、Hydration 与多环境运行规范 | 待生成 |
| GAQ-08-08 | 多实例管理、共享实例与资源所有权规范 | 待生成 |
| GAQ-08-09 | 公共 API 版本、兼容性与迁移规范 | 待生成 |
| GAQ-08-10 | Framework Adapter 一致性测试与发布验收规范 | 待生成 |

**本系列共 10 篇，已完成 2 篇，剩余 8 篇。**

**文档结束**