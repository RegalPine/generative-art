# GAQ-08-01：Framework Adapter 总体架构与公共 API 治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-01 |
| 规范名称 | Framework Adapter 总体架构与公共 API 治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-08 框架适配与公共 API |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-01-06、GAQ-01-07、GAQ-03-01、GAQ-04-01、GAQ-07-03 |
| 适用范围 | 核心公共 API、Framework Adapter、React、Vue、Web Component 及其他宿主框架 |

---

## 1. 概述

### 1.1 建设背景

Generative Geometric Art Engine 面向 Web 环境提供生成式几何艺术创作与渲染能力。

核心引擎不应依赖特定 UI 框架，但实际应用通常需要与 React、Vue、Web Component 等框架集成。

当前需要解决以下架构问题：

1. 核心 Runtime 如何保持框架无关。
2. 如何提供稳定、统一的公共 API。
3. 如何管理引擎实例与框架组件的生命周期。
4. 如何避免框架重复渲染引擎内部状态。
5. 如何处理异步初始化和销毁。
6. 如何管理事件订阅和资源释放。
7. 如何在不同框架中复用相同的引擎能力。
8. 如何避免 React、Vue Adapter 各自实现不同的业务逻辑。
9. 如何支持 SSR、Hydration 和客户端初始化。
10. 如何建立公共 API 的版本兼容和测试机制。

本规范定义 Framework Adapter 的总体架构和公共 API 治理原则。

### 1.2 建设目标

- 建立框架无关的 Core API。
- 建立统一 Framework Adapter Contract。
- 建立统一 Engine Instance 管理模型。
- 建立统一生命周期管理机制。
- 建立统一事件订阅和状态读取机制。
- 建立统一资源所有权和销毁规则。
- 支持 React、Vue 和 Web Component。
- 支持 SSR 安全初始化。
- 避免框架 Adapter 重复实现 Runtime 能力。
- 保证不同框架 Adapter 的语义一致性。
- 建立 API 版本管理与兼容策略。

### 1.3 非目标

本规范不负责：

- React Adapter 的具体 Hook 设计。
- Vue Adapter 的具体 Composable 设计。
- Web Component 的具体 Custom Element 实现。
- UI 组件库。
- 设计系统。
- 画布交互编辑器。
- Runtime 内部执行模型。
- Renderer 的具体实现。
- 应用级状态管理框架。

这些内容由后续规范定义。

---

## 2. 核心架构原则

### 2.1 Core First

核心引擎必须独立于 UI 框架。

Core 不得依赖：

- React。
- Vue。
- Angular。
- Svelte。
- DOM Component Framework。
- 特定状态管理库。

### 2.2 Adapter as Integration Layer

Framework Adapter 只负责框架集成，不负责重新实现引擎。

Adapter 可以负责：

- 引擎实例创建。
- 生命周期绑定。
- 状态订阅。
- 事件转发。
- 资源释放。
- 框架属性映射。
- 框架响应式系统适配。

Adapter 不得负责：

- Geometry 生成。
- Pattern 计算。
- Layout 计算。
- Motion 计算。
- Color 计算。
- Material 计算。
- Semantic Pipeline 执行。
- Renderer 内部绘制逻辑。

### 2.3 Semantic Consistency

相同的 Core API 调用在不同 Framework Adapter 下必须具有相同的引擎语义。

React Adapter 和 Vue Adapter 不得产生不同的 Scene、Runtime 或 Renderer 语义。

### 2.4 Explicit Ownership

每个 Engine Instance 必须具有明确的创建者、使用者和销毁责任。

不得依赖框架垃圾回收来代替显式资源释放。

### 2.5 Framework Optionality

用户可以只安装 Core Package，而不安装任何 Framework Adapter。

框架适配包必须采用独立发布策略。

---

## 3. 总体架构

### 3.1 分层模型

```text
Application
    |
    +-------------------+
    |                   |
 React Adapter      Vue Adapter
    |                   |
    +---------+---------+
              |
       Framework Adapter
              |
       Framework Bridge
              |
       Public Core API
              |
        Engine Instance
              |
          Runtime
              |
      Semantic Pipeline
              |
          Scene Model
              |
       Render Graph
              |
       Renderer Manager
              |
     Canvas2D / WebGL / WebGPU
```

### 3.2 架构层次

| 层次 | 职责 |
|---|---|
| Application Layer | 应用业务逻辑 |
| Framework Adapter | 框架集成 |
| Framework Bridge | 框架无关的适配接口 |
| Public Core API | 对外稳定 API |
| Engine Instance | 引擎实例管理 |
| Runtime | 运行时协调 |
| Semantic Pipeline | 六层语义执行 |
| Scene Model | 场景数据模型 |
| Renderer | 最终渲染 |

### 3.3 包边界

建议采用以下包结构：

```text
@regalpine/generative-art
@regalpine/generative-art-react
@regalpine/generative-art-vue
@regalpine/generative-art-elements
```

其中：

| Package | 职责 |
|---|---|
| `@regalpine/generative-art` | Core API 和 Runtime |
| `@regalpine/generative-art-react` | React Adapter |
| `@regalpine/generative-art-vue` | Vue Adapter |
| `@regalpine/generative-art-elements` | Web Component Adapter |

以上为目标包结构建议，最终应结合现有仓库结构和发布策略确认。

### 3.4 依赖方向

```text
React Adapter --------+
                      |
Vue Adapter ----------+----> Core API
                      |
Web Component --------+
```

禁止：

```text
Core API ---> React
Core API ---> Vue
React Adapter ---> Vue Adapter
Vue Adapter ---> React Adapter
```

Adapter 可以依赖 Core API，但 Core API 不得依赖 Adapter。

---

## 4. Core Public API

### 4.1 API 设计目标

公共 API 必须满足：

- 框架无关。
- 类型安全。
- 生命周期明确。
- 异步行为可预测。
- 资源所有权明确。
- 错误模型统一。
- 支持增量更新。
- 支持事件订阅。
- 支持版本兼容。
- 不暴露不必要的 Runtime 内部实现。

### 4.2 Engine Factory

```ts
interface EngineFactory {
  create(
    options?: EngineOptions
  ): EngineInstance;
}
```

建议提供：

```ts
function createEngine(
  options?: EngineOptions
): EngineInstance;
```

Engine Factory 只负责创建实例，不负责自动启动所有异步工作。

### 4.3 Engine Options

```ts
interface EngineOptions {
  renderer?: RendererPreference;

  runtime?: RuntimeOptions;

  quality?: QualityOptions;

  worker?: WorkerOptions;

  diagnostics?: DiagnosticsOptions;

  autoStart?: boolean;
}
```

各配置对象应引用对应 GAQ 规范定义，不在 Adapter 内重复定义另一套配置语义。

### 4.4 Engine Instance

```ts
interface EngineInstance {
  readonly id: string;

  readonly state: EngineState;

  readonly runtime: RuntimeFacade;

  readonly scene: SceneFacade;

  readonly renderer: RendererFacade;

  readonly events: EngineEventBus;

  readonly diagnostics: DiagnosticsFacade;

  initialize(): Promise<void>;

  start(): Promise<void>;

  stop(): Promise<void>;

  resize(
    width: number,
    height: number,
    pixelRatio?: number
  ): void;

  dispose(): Promise<void>;
}
```

说明：

- `readonly` 表示接口引用不可重新赋值，不代表内部对象自动不可变。
- `RuntimeFacade`、`SceneFacade` 和其他 Facade 只暴露稳定公共操作。
- 不得将 Runtime 内部 Manager、Scheduler、Resource Registry 等全部暴露给应用层。
- dispose 必须具备幂等性。

### 4.5 Engine State

```ts
type EngineState =
  | "created"
  | "initializing"
  | "ready"
  | "running"
  | "stopped"
  | "disposing"
  | "disposed"
  | "failed";
```

状态迁移由 Core 管理。

Adapter 只读取和响应状态，不自行维护第二套权威生命周期状态。

---

## 5. Framework Adapter Contract

### 5.1 基础接口

```ts
interface FrameworkAdapter {
  readonly adapterId: string;

  readonly frameworkName: string;

  readonly adapterVersion: string;

  createBinding(
    options: AdapterBindingOptions
  ): FrameworkBinding;
}
```

### 5.2 Framework Binding

```ts
interface FrameworkBinding {
  readonly engine: EngineInstance;

  readonly state: EngineState;

  mount(
    target: HTMLElement
  ): Promise<void>;

  update(
    options: AdapterUpdateOptions
  ): Promise<void>;

  unmount(): Promise<void>;

  dispose(): Promise<void>;
}
```

此接口表达统一适配能力。

具体框架可以使用自己的 API 表达相同语义，不要求 React Hook、Vue Composable 和 Custom Element 的调用形式完全相同。

### 5.3 Adapter 职责

Adapter 必须处理：

- 创建与绑定 Engine Instance。
- 宿主容器引用。
- 容器挂载和卸载。
- 属性更新。
- 状态订阅。
- 事件订阅。
- 异步初始化竞态。
- 清理与销毁。
- 框架特定的 SSR 约束。

### 5.4 Adapter 不得处理

- 自行创建 Semantic Pipeline。
- 自行管理 Scene Snapshot。
- 自行实现 Renderer Selector。
- 自行实现 GPU 资源管理。
- 直接操作 Renderer 内部状态。
- 将框架组件更新等同于 Runtime 更新。

---

## 6. 实例所有权模型

### 6.1 所有权类型

```ts
type EngineOwnership =
  | "owned"
  | "borrowed"
  | "shared";
```

| 类型 | 说明 | 销毁责任 |
|---|---|---|
| Owned | Adapter 创建实例 | Adapter 或指定所有者 |
| Borrowed | 外部传入实例 | 外部创建者 |
| Shared | 多个消费者共享实例 | 共享所有者 |

### 6.2 Owned Instance

Adapter 创建的实例必须由 Adapter 管理生命周期。

组件卸载时：

1. 取消未完成的订阅。
2. 取消尚未提交的异步操作。
3. 停止与组件绑定的活动。
4. 解除 DOM 绑定。
5. 按所有权策略销毁实例。

### 6.3 Borrowed Instance

外部传入的实例：

- Adapter 不得默认销毁。
- Adapter 可以订阅状态。
- Adapter 可以绑定容器。
- Adapter 必须清理自己创建的订阅和资源。
- 解除绑定不得影响其他使用者。

### 6.4 Shared Instance

共享实例需要独立的所有权协调机制。

禁止多个 Adapter 无条件调用同一个实例的 dispose。

V1.0 可以不提供自动共享实例容器，但必须保留明确的 Borrowed 模式。

---

## 7. 生命周期治理

### 7.1 生命周期阶段

```text
Created
   |
   v
Binding
   |
   v
Initializing
   |
   v
Mounted
   |
   v
Active
   |
   v
Unmounting
   |
   v
Disposed / Detached
```

### 7.2 生命周期边界

必须区分：

- Framework Component Lifecycle。
- Framework Binding Lifecycle。
- Engine Instance Lifecycle。
- Runtime Lifecycle。
- Renderer Lifecycle。

它们相互关联，但不能合并成一个状态机。

### 7.3 异步初始化

Adapter 必须处理：

- 初始化尚未完成时组件已经卸载。
- 初始化期间属性发生变化。
- 多次挂载和卸载。
- 多个初始化请求并发。
- 初始化失败后的清理。

### 7.4 Generation Guard

每次绑定操作应具有独立 Generation。

```ts
interface BindingGeneration {
  readonly generation: number;

  readonly bindingId: string;
}
```

异步操作完成时必须校验 Generation。

过期操作不得重新绑定已经卸载的组件。

### 7.5 幂等性

以下操作必须幂等：

- mount。
- unmount。
- dispose。
- unsubscribe。
- detach。

对不允许重复执行的状态转换，必须返回明确结果或结构化错误。

---

## 8. 状态订阅与响应式集成

### 8.1 状态来源

Engine Instance 是引擎状态的权威来源。

Adapter 不得复制维护一套独立的引擎状态模型。

### 8.2 External Store

建议提供框架无关的状态订阅接口：

```ts
interface ExternalStore<T> {
  getSnapshot(): T;

  subscribe(
    listener: () => void
  ): () => void;
}
```

### 8.3 Snapshot

Snapshot 必须满足：

- 可稳定读取。
- 不因读取操作产生副作用。
- 只有实际状态变化才更新版本。
- 不暴露可变内部引用。
- 适合框架订阅机制使用。

### 8.4 更新频率

不能将每帧渲染事件无条件同步到框架响应式系统。

建议区分：

| 状态类型 | 更新策略 |
|---|---|
| Engine Lifecycle | 状态变化时通知 |
| Scene Revision | 提交后通知 |
| Renderer State | 状态变化时通知 |
| Performance Metrics | 按采样策略通知 |
| Frame Progress | 可节流或批量 |
| GPU 内部状态 | 默认不暴露给 UI |

### 8.5 状态一致性

Adapter 必须遵循 Core Snapshot 的版本语义。

如果一次通知期间发生多次状态更新，允许框架合并 UI 更新，但不得破坏最终状态一致性。

---

## 9. 事件订阅

### 9.1 事件来源

事件由 Core Event Bus 统一产生。

Adapter 负责转发和订阅，不重新定义事件语义。

### 9.2 事件类型

包括：

- Engine Lifecycle Events。
- Scene Events。
- Runtime Events。
- Renderer Events。
- Performance Events。
- Resource Events。
- Error Events。

### 9.3 订阅接口

```ts
interface EventSubscription {
  unsubscribe(): void;
}

interface EventSource<TEvent> {
  subscribe(
    listener: (event: TEvent) => void
  ): EventSubscription;
}
```

### 9.4 订阅生命周期

订阅必须与 Binding 生命周期关联。

组件卸载时应自动解除由该组件创建的订阅。

### 9.5 高频事件

高频事件必须支持：

- Throttle。
- Batch。
- Latest Value。
- Selective Subscription。

不得将 GPU 帧完成事件全部转为框架状态更新。

---

## 10. 容器与渲染目标绑定

### 10.1 DOM Boundary

Core 可以提供面向 DOM 的 Renderer Host Adapter，但领域核心不能依赖 UI 框架。

### 10.2 Mount Target

容器绑定应支持：

- HTMLElement。
- HTMLCanvasElement。
- OffscreenCanvas（仅在适用的执行环境中）。

### 10.3 容器尺寸

Adapter 负责在适用情况下观察宿主容器尺寸。

尺寸变化通过统一的 Engine API 传递。

不得在 React Adapter 和 Vue Adapter 中各自实现不同的尺寸计算语义。

### 10.4 Resize Observer

如果采用 ResizeObserver：

- 必须在绑定时注册。
- 必须在解绑时释放。
- 必须防止重复注册。
- 必须处理容器不可见或尺寸为零。
- 必须避免尺寸变化造成无限更新循环。

### 10.5 DPR

Adapter 可以读取宿主环境的 Device Pixel Ratio，但必须经过统一配置和边界约束。

DPR 不应成为框架 Adapter 的独立业务配置体系。

---

## 11. SSR 与 Hydration

### 11.1 SSR 原则

Core API 必须允许在没有 DOM 的环境中被安全导入。

但依赖浏览器资源的 Renderer 初始化必须延迟到客户端。

### 11.2 禁止事项

模块加载时禁止直接访问：

- `window`。
- `document`。
- `navigator`。
- `HTMLCanvasElement`。
- WebGL Context。
- WebGPU API。

必须在适当的运行时调用阶段检查环境能力。

### 11.3 Hydration

Hydration 期间：

- 不得重复创建不必要的 Engine Instance。
- 不得在服务端执行 GPU 初始化。
- 不得假设服务端和客户端环境完全一致。
- 不得在 Hydration 前强制启动动画循环。

### 11.4 SSR Fallback

当客户端环境不支持目标 Renderer：

- 按 Renderer Selector 策略选择替代后端。
- 返回明确能力和兼容性信息。
- 不得静默宣称目标后端已成功初始化。

---

## 12. 配置更新与属性映射

### 12.1 配置更新

Framework Props 不应直接映射为 Runtime 内部对象。

应通过统一配置更新 API：

```ts
interface EngineConfigController {
  update(
    patch: EngineConfigPatch
  ): Promise<ConfigUpdateResult>;

  getSnapshot(): EngineConfigSnapshot;

  subscribe(
    listener: () => void
  ): () => void;
}
```

### 12.2 更新语义

必须区分：

- Initial Configuration。
- Incremental Update。
- Replace Configuration。
- Reset Configuration。

### 12.3 更新策略

Adapter 不得在每次组件渲染时无条件调用 Runtime 更新。

必须识别：

- 配置是否实际变化。
- 是否为稳定对象引用。
- 是否需要深度比较。
- 是否需要提交事务。
- 是否需要触发 Semantic Pipeline。

### 12.4 更新冲突

并发配置更新应遵循 Core 的事务和版本控制规则。

Adapter 不得自行采用静默覆盖策略。

---

## 13. 错误传播

### 13.1 错误来源

- Core API Error。
- Runtime Error。
- Renderer Error。
- Initialization Error。
- Framework Binding Error。
- Resource Error。
- Adapter Error。

### 13.2 错误处理

Adapter 必须提供：

- 结构化错误转发。
- 错误订阅。
- 初始化失败处理。
- 销毁阶段错误处理。
- 可恢复错误与不可恢复错误区分。

### 13.3 错误边界

Framework Error Boundary 只能处理框架层异常。

它不能代替 Runtime Error Recovery。

### 13.4 错误隔离

一个 Adapter 的组件错误不得直接破坏其他独立 Engine Instance。

共享实例模式必须另行定义故障传播策略。

---

## 14. 公共 API 兼容性治理

### 14.1 API 分层

| API 类型 | 说明 |
|---|---|
| Public Stable API | 正式公开接口 |
| Public Experimental API | 实验接口 |
| Internal API | 内部接口 |
| Deprecated API | 已废弃接口 |

### 14.2 兼容性原则

- Public Stable API 遵循语义化版本。
- 破坏性变化必须进入主版本升级。
- Experimental API 可以调整，但必须明确标记。
- Internal API 不提供跨版本兼容承诺。
- Deprecated API 必须提供迁移说明。

### 14.3 API Export

必须显式控制公共导出。

禁止将整个内部模块目录无差别导出为公共 API。

### 14.4 类型契约

TypeScript 类型定义必须与运行时行为一致。

不得出现：

- 类型允许但运行时不支持。
- 运行时支持但公共类型缺失。
- 不同 Adapter 对同一配置采用不同类型语义。
- 通过过度使用 `any` 隐藏契约缺陷。

---

## 15. 测试与一致性验证

### 15.1 测试层级

1. Core Public API Contract Test。
2. Framework Adapter Contract Test。
3. Lifecycle Integration Test。
4. State Subscription Test。
5. Event Subscription Test。
6. Resource Ownership Test。
7. SSR Import Test。
8. Hydration Integration Test。
9. Framework Compatibility Test。
10. Cross-Adapter Semantic Consistency Test。

### 15.2 跨框架一致性

相同输入分别通过 React、Vue 和 Web Component Adapter 运行时，应满足：

- Engine 配置语义一致。
- Scene Revision 语义一致。
- Runtime 执行结果一致。
- Renderer 选择策略一致。
- 错误语义一致。
- 生命周期资源释放结果一致。

允许框架 API 形式不同，不允许引擎语义不同。

### 15.3 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| FAD-001 | Core 不依赖 UI 框架 | P0 |
| FAD-002 | Framework Adapter 独立发布 | P0 |
| FAD-003 | Core API 契约统一 | P0 |
| FAD-004 | Engine Instance 生命周期明确 | P0 |
| FAD-005 | Owned/Borrowed 所有权正确 | P0 |
| FAD-006 | Adapter 不越权销毁 Borrowed Instance | P0 |
| FAD-007 | mount/unmount 幂等 | P0 |
| FAD-008 | 异步初始化竞态得到处理 | P0 |
| FAD-009 | Generation Guard 有效 | P0 |
| FAD-010 | Event Subscription 自动清理 | P0 |
| FAD-011 | 高频事件不会造成无界 UI 更新 | P0 |
| FAD-012 | External Store Snapshot 稳定 | P0 |
| FAD-013 | 配置更新支持增量检测 | P0 |
| FAD-014 | 容器 Resize 资源正确释放 | P0 |
| FAD-015 | DPR 配置语义一致 | P1 |
| FAD-016 | SSR 导入不访问浏览器全局对象 | P0 |
| FAD-017 | Hydration 不重复初始化 | P0 |
| FAD-018 | Renderer 初始化延迟到客户端 | P0 |
| FAD-019 | 错误模型跨框架一致 | P0 |
| FAD-020 | 公共 API 导出边界明确 | P0 |
| FAD-021 | API 版本兼容策略完整 | P0 |
| FAD-022 | TypeScript 类型与实现一致 | P0 |
| FAD-023 | Adapter Contract Test 完整 | P0 |
| FAD-024 | React/Vue 语义一致性测试通过 | P0 |
| FAD-025 | 多实例隔离测试通过 | P0 |
| FAD-026 | dispose 后不存在有效订阅 | P0 |
| FAD-027 | SSR 和客户端构建均可导入 | P0 |
| FAD-028 | 资源所有权和回收规则正确 | P0 |
| FAD-029 | Adapter 不重复实现 Runtime 逻辑 | P0 |
| FAD-030 | 文档与实际导出 API 一致 | P0 |

---

## 16. 分阶段实施计划

### Phase 1：Core Public API

建立：

- Engine Factory。
- Engine Instance。
- Runtime Facade。
- Scene Facade。
- Event Source。
- External Store。
- Engine State。
- Error Contract。

验收：Core API 不依赖框架，生命周期和类型契约明确。

### Phase 2：Framework Bridge

建立：

- Framework Adapter Contract。
- Framework Binding。
- Ownership Model。
- Generation Guard。
- Mount/Unmount。
- Resize Binding。
- Event Subscription Cleanup。

验收：适配机制可独立测试。

### Phase 3：React Adapter

建立 React 集成包。

重点验证：

- 组件生命周期。
- Hook 订阅。
- Strict Mode 下的初始化与清理行为。
- Concurrent Rendering 场景。
- 高频状态更新。
- SSR 与 Hydration。

### Phase 4：Vue Adapter

建立 Vue 集成包。

重点验证：

- Composable 生命周期。
- 响应式状态订阅。
- Effect Scope 清理。
- 多实例绑定。
- SSR 与 Hydration。

### Phase 5：Web Component Adapter

建立 Custom Element 集成包。

重点验证：

- connectedCallback。
- disconnectedCallback。
- 属性更新。
- Shadow DOM。
- 多实例。
- DOM 生命周期与 Engine 生命周期隔离。

### Phase 6：公共 API 治理与发布

建立：

- API Export Map。
- Type Declaration。
- API Compatibility Test。
- Package Version Governance。
- Adapter Documentation。
- Cross-framework Conformance Suite。

---

## 17. 禁止事项

1. 禁止 Core 依赖 React 或 Vue。
2. 禁止 Adapter 重新实现 Semantic Pipeline。
3. 禁止 Adapter 直接管理 Renderer 内部资源。
4. 禁止将组件卸载直接等同于 Engine Instance 销毁。
5. 禁止无条件销毁 Borrowed Instance。
6. 禁止多个 Adapter 无协调地销毁 Shared Instance。
7. 禁止在模块导入时访问浏览器全局对象。
8. 禁止每次框架渲染都无条件触发 Runtime 更新。
9. 禁止高频 Frame Event 无限制进入响应式系统。
10. 禁止忽略异步初始化和卸载竞态。
11. 禁止将框架状态作为 Engine 权威状态。
12. 禁止 Adapter 使用不一致的配置语义。
13. 禁止通过 UI Error Boundary 替代 Runtime Recovery。
14. 禁止无差别导出内部模块。
15. 禁止未经版本治理直接删除公共 API。

---

## 18. 架构决策记录（ADR）

### ADR-FAD-001：Core 与 Framework Adapter 分离

**决策：** Core 不依赖任何 UI 框架，Adapter 以独立 Package 发布。

### ADR-FAD-002：Framework Adapter 不实现领域逻辑

**决策：** Adapter 仅负责生命周期、状态订阅、事件和宿主环境集成。

### ADR-FAD-003：Engine Instance 采用显式所有权

**决策：** 使用 Owned、Borrowed、Shared 区分销毁责任。

### ADR-FAD-004：状态订阅采用 External Store

**决策：** 框架响应式系统订阅 Core 提供的稳定 Snapshot。

### ADR-FAD-005：异步绑定采用 Generation Guard

**决策：** 所有异步绑定操作校验当前 Generation，阻止过期任务修改已卸载实例。

### ADR-FAD-006：SSR 采用延迟初始化

**决策：** Core 可以在 SSR 环境导入，浏览器资源只在客户端初始化。

### ADR-FAD-007：Adapter 共享一致性测试

**决策：** 所有 Adapter 必须通过相同的 Framework Adapter Contract Test。

---

## 19. 冻结建议

| 决策项 | 建议 |
|---|---|
| Core 与框架关系 | 完全解耦 |
| Adapter 形式 | 独立 Package |
| 公共 API | Core Facade |
| 生命周期 | Core 权威管理 |
| 实例所有权 | Owned/Borrowed/Shared |
| 状态订阅 | External Store |
| 事件订阅 | 统一 Event Source |
| 异步绑定 | Generation Guard |
| DOM 容器 | Adapter 管理 |
| Resize | 统一 Binding 机制 |
| SSR | 安全导入、延迟初始化 |
| 错误处理 | 统一错误契约 |
| API 兼容性 | SemVer |
| Adapter 一致性 | Contract Test |

本规范建议作为 GAQ-08 系列的总体架构基线。正式冻结前，应确认 Core API 的实际导出边界和各 Adapter 的发布策略。

---

## 20. GAQ-08 系列规划

| 编号 | 规范名称 | 重点 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 总体架构与契约 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | React 集成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | Vue 集成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 原生组件集成 |
| GAQ-08-05 | Canvas Host、DOM 容器与尺寸管理规范 | 宿主绑定 |
| GAQ-08-06 | 状态订阅、事件绑定与响应式更新规范 | 状态与事件 |
| GAQ-08-07 | SSR、Hydration 与多环境运行规范 | 服务端与客户端 |
| GAQ-08-08 | 多实例管理、共享实例与资源所有权规范 | 实例治理 |
| GAQ-08-09 | 公共 API 版本、兼容性与迁移规范 | API 治理 |
| GAQ-08-10 | Framework Adapter 一致性测试与发布验收规范 | 质量与发布 |

**GAQ-08 系列规划共 10 篇。**

文档状态：V1.0 / Proposed。

**文档结束**