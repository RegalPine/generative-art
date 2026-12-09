# GAQ-01-06：Runtime 公共 API、实例化模型与调用契约规范

> **Document ID:** GAQ-01-06  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Public API & Runtime Integration Contract

---

## 1. 文档目标

### 1.1 建设背景

Generative Geometric Art Engine 需要为不同应用环境提供统一的调用入口。

典型使用环境包括：

- 原生 JavaScript / TypeScript 应用。
- React 应用。
- Vue 应用。
- Web Component。
- 独立 Canvas 应用。
- Node.js 工具及非浏览器环境中的受限模块。

这些环境应共享一致的核心 Runtime 能力，而不是分别实现一套实例管理、配置更新、生命周期和事件处理逻辑。

当前需要重点治理：

1. 公共 API 与内部 Runtime 接口边界不清晰。
2. 实例创建入口需要统一。
3. 生命周期操作需要明确同步与异步语义。
4. 配置更新需要统一事务接口。
5. Renderer 和运行能力不能依赖内部对象直接暴露。
6. API 返回值与错误行为需要规范化。
7. 多实例之间需要保持隔离。
8. 公共 API 必须具备版本兼容治理机制。
9. React、Vue 等适配器必须复用核心 API。
10. 文档 API 与实际导出必须保持一致。

### 1.2 建设目标

建立统一公共 API 体系：

- Instance Factory
- Instance Model
- Runtime Public Facade
- Configuration API
- Lifecycle API
- Rendering API
- Event API
- Diagnostics API
- Capability API
- Disposal API
- API Compatibility Contract

### 1.3 核心原则

1. Stable Public Surface：公共 API 保持稳定。
2. Encapsulated Runtime：隐藏内部运行时实现。
3. Explicit Lifecycle：生命周期操作语义明确。
4. Consistent Async Model：异步接口行为一致。
5. Capability Transparency：能力支持情况明确。
6. Framework Independence：核心 API 不依赖 UI 框架。
7. Instance Isolation：多实例独立运行。
8. Contract-driven API：API 由明确契约约束。
9. Compatibility Governance：公共接口具备版本治理。

---

## 2. Public API 总体架构

### 2.1 API 分层

```text
Application
    |
    v
Public API
    |
    +--> Instance Factory
    |
    +--> GenerativeArtInstance
    |       |
    |       +--> Lifecycle API
    |       |
    |       +--> Configuration API
    |       |
    |       +--> Rendering API
    |       |
    |       +--> Event API
    |       |
    |       +--> Diagnostics API
    |       |
    |       +--> Capability API
    |
    v
Runtime Facade
    |
    v
Internal Runtime
    |
    +--> Semantic Pipeline
    +--> Scene Manager
    +--> Rendering Coordinator
    +--> Worker Manager
    +--> Resource Registry
```

### 2.2 API 设计边界

公共 API 负责表达用户意图。

内部 Runtime 负责实现这些意图。

公共 API 不应直接暴露：

- Pipeline Stage 内部实例。
- Runtime Context 内部对象。
- Resource Registry 内部集合。
- GPU Buffer 和 Texture 管理对象。
- Worker 内部消息通道。
- Renderer 内部缓存。
- 未稳定的 Scene 执行状态。
- 内部调度器和执行锁。

### 2.3 API 分类

| API 分类 | 职责 |
|---|---|
| Factory API | 创建实例 |
| Instance API | 统一访问实例能力 |
| Lifecycle API | 控制实例生命周期 |
| Configuration API | 管理配置 |
| Rendering API | 控制渲染 |
| Event API | 订阅运行事件 |
| Diagnostics API | 获取运行诊断 |
| Capability API | 查询能力 |
| Disposal API | 释放实例 |

---

## 3. Package Public Entry

### 3.1 主入口

`@regalpine/generative-art` 必须提供稳定主入口。

```ts
import {
  createGenerativeArt
} from '@regalpine/generative-art'
```

主入口只导出经过公共 API 审核的稳定符号。

### 3.2 建议公共导出

```ts
export {
  createGenerativeArt
} from './api/factory'

export type {
  GenerativeArtInstance,
  GenerativeArtOptions,
  GenerativeArtConfiguration,
  ConfigurationSnapshot,
  ConfigurationUpdateOptions,
  LifecycleState,
  RuntimeEvent,
  RuntimeHealthReport,
  RuntimeCapabilities,
  RuntimeError
} from './api/types'
```

以上为目标导出清单。实际发布时必须逐项确认对应实现存在，不能通过类型声明制造不存在的运行能力。

### 3.3 Subpath Exports

如果需要提供独立子入口，应明确其稳定性。

例如：

```text
@regalpine/generative-art
@regalpine/generative-art/react
@regalpine/generative-art/vue
```

核心包不得强制加载 React 或 Vue 依赖。

具体子路径必须与 package.json 的 exports 保持一致。

### 3.4 导出治理

禁止：

- 将内部模块目录直接作为公共入口。
- 将实验性实现无审核地导出。
- 在文档中声明不存在的导出。
- 提供指向空实现的公共 API。
- 通过 wildcard exports 暴露内部实现。

---

## 4. Instance Factory

### 4.1 创建入口

采用统一工厂函数：

```ts
function createGenerativeArt(
  options: GenerativeArtOptions
): GenerativeArtInstance
```

创建实例本身不代表已经完成异步初始化。

### 4.2 创建参数

```ts
interface GenerativeArtOptions {
  readonly target: HTMLCanvasElement

  readonly configuration?: Partial<
    GenerativeArtConfiguration
  >

  readonly preset?: string

  readonly renderer?: RendererPreference

  readonly autoStart?: boolean

  readonly diagnostics?: DiagnosticsOptions

  readonly capabilities?: CapabilityOptions
}
```

说明：

- `target` 指定渲染目标。
- `configuration` 提供初始配置。
- `preset` 指定初始 Preset。
- `renderer` 指定 Renderer 偏好。
- `autoStart` 决定初始化后是否自动启动。
- `diagnostics` 配置诊断能力。
- `capabilities` 配置能力选择策略。

具体参数应以目标运行环境的能力为准。非浏览器环境不得假设存在 HTMLCanvasElement。

### 4.3 Renderer Preference

```ts
type RendererPreference =
  | 'AUTO'
  | 'CANVAS2D'
  | 'WEBGL'
  | 'WEBGL2'
  | 'WEBGPU'
```

用户指定 Renderer 表示偏好或明确要求，必须进一步定义两种语义：

- Preferred：优先使用，允许按照明确策略降级。
- Required：必须使用，否则初始化失败。

不得将两种语义混为一谈。

### 4.4 创建过程

```text
createGenerativeArt(options)
          |
          v
Validate Options
          |
          v
Create Instance Identity
          |
          v
Create Runtime Facade
          |
          v
Create Internal Runtime
          |
          v
Return Instance
          |
          v
instance.initialize()
```

### 4.5 创建语义

Factory 应完成同步实例对象创建。

浏览器能力检测、Renderer 初始化、GPU Device 创建等异步操作由 initialize() 完成。

### 4.6 创建失败

Factory 参数结构不合法时，可以同步抛出参数错误。

环境初始化错误应由 initialize() 的 Promise 表达。

---

## 5. GenerativeArtInstance

### 5.1 实例定位

GenerativeArtInstance 是应用访问引擎的唯一主要入口。

它对内部 Runtime 提供受控 Facade。

### 5.2 核心接口

```ts
interface GenerativeArtInstance {
  readonly id: string

  readonly version: string

  readonly state: LifecycleState

  readonly configuration: ConfigurationAPI

  readonly rendering: RenderingAPI

  readonly events: RuntimeEventAPI

  readonly diagnostics: RuntimeDiagnosticsAPI

  readonly capabilities: CapabilityAPI

  initialize(): Promise<void>

  start(): Promise<void>

  pause(): void

  resume(): void

  stop(): Promise<void>

  recover(): Promise<void>

  destroy(): Promise<void>
}
```

### 5.3 实例身份

每个实例必须拥有唯一 ID。

ID 用于：

- 生命周期诊断。
- 事件关联。
- Trace 追踪。
- 多实例隔离。
- 资源管理。
- 错误定位。

ID 不应承担配置版本或事务 ID 的职责。

### 5.4 实例封装

实例不得向外暴露可修改的内部 Runtime 对象。

应用可以通过公开 API 获取状态和只读数据。

### 5.5 实例创建数量

允许同一应用创建多个实例。

每个实例必须拥有独立的：

- Configuration State。
- Scene State。
- Lifecycle State。
- Renderer State。
- Event Context。
- Resource Ownership。

---

## 6. Lifecycle API Contract

### 6.1 生命周期接口

```ts
interface LifecycleAPI {
  initialize(): Promise<void>

  start(): Promise<void>

  pause(): void

  resume(): void

  stop(): Promise<void>

  recover(): Promise<void>

  destroy(): Promise<void>

  getState(): LifecycleState
}
```

实际可以直接集成到 GenerativeArtInstance，不要求再创建额外公开对象。

### 6.2 initialize()

契约：

- 允许从 CREATED 调用。
- 完成必要初始化后进入 READY。
- 重复调用应返回当前有效初始化操作，或明确拒绝。
- 失败时保留完整错误上下文。
- 不允许初始化已销毁实例。

### 6.3 start()

契约：

- 允许从 READY 启动。
- 允许从 STOPPED 重新启动。
- 从 PAUSED 恢复应使用 resume()。
- 重复 start() 不得创建重复 Scheduler。
- 初始化尚未完成时必须明确拒绝或等待初始化完成。

### 6.4 pause()

契约：

- 暂停调度。
- 保留当前 Scene。
- 保留必要 Renderer 资源。
- 不销毁实例。

### 6.5 resume()

契约：

- 只允许从 PAUSED 恢复。
- 恢复前验证必要资源。
- 资源失效时执行受控恢复。

### 6.6 stop()

契约：

- 停止运行。
- 保留可重启所需资源。
- 允许再次 start()。
- 不等同于 destroy()。

### 6.7 recover()

契约：

- 只允许从支持恢复的状态调用。
- 必须执行资源和能力检查。
- 不得静默忽略不可恢复错误。

### 6.8 destroy()

契约：

- 异步执行资源释放。
- 重复调用应共享同一个销毁结果。
- 销毁完成后进入 DESTROYED。
- 不允许销毁完成后再次启动。

### 6.9 幂等性矩阵

| 操作 | 重复调用要求 |
|---|---|
| initialize | 复用进行中的初始化或返回明确结果 |
| start | 不创建重复运行循环 |
| pause | 不产生额外副作用 |
| resume | 不重复恢复 |
| stop | 不重复释放资源 |
| recover | 必须有明确恢复操作边界 |
| destroy | 共享销毁结果 |

具体状态转换遵循 GAQ-01-03。

---

## 7. Configuration API

### 7.1 API 定义

```ts
interface ConfigurationAPI {
  getSnapshot(): ConfigurationSnapshot

  getConfiguration(): GenerativeArtConfiguration

  update(
    patch: ConfigurationPatch,
    options?: ConfigurationUpdateOptions
  ): Promise<ConfigurationSnapshot>

  replace(
    configuration: GenerativeArtConfiguration,
    options?: ConfigurationUpdateOptions
  ): Promise<ConfigurationSnapshot>

  reset(): Promise<ConfigurationSnapshot>

  validate(
    configuration: unknown
  ): ValidationResult
}
```

### 7.2 API 语义

- 查询接口不修改 Runtime 状态。
- 更新接口执行完整配置事务。
- 验证接口不提交配置。
- 替换接口必须验证完整配置。
- 重置接口恢复默认配置。

### 7.3 Snapshot 约束

所有返回的 ConfigurationSnapshot 必须是只读视图。

外部修改返回对象不得改变 Runtime 内部配置。

### 7.4 版本控制

配置更新成功后版本递增。

失败更新不得改变当前已提交版本。

---

## 8. Rendering API

### 8.1 API 定义

```ts
interface RenderingAPI {
  getRenderer(): RendererDescriptor

  getCapabilities(): RenderingCapabilities

  switchRenderer(
    options: RendererSwitchOptions
  ): Promise<RendererDescriptor>

  resize(
    width: number,
    height: number
  ): void

  requestRender(): void

  getStatistics(): RenderingStatistics
}
```

### 8.2 RendererDescriptor

```ts
interface RendererDescriptor {
  readonly type: string

  readonly version: string

  readonly status:
    | 'INITIALIZING'
    | 'READY'
    | 'FAILED'
    | 'DISPOSED'
}
```

公共 API 只暴露 Renderer 描述信息。

不得暴露可修改的 Renderer 内部对象。

### 8.3 Renderer Switch

```ts
interface RendererSwitchOptions {
  readonly renderer: RendererPreference

  readonly required?: boolean

  readonly preserveScene?: boolean
}
```

切换流程：

1. 验证目标 Renderer 能力。
2. 创建候选 Renderer。
3. 验证候选 Renderer。
4. 执行安全切换。
5. 释放旧 Renderer。

切换失败时应保留原有可用 Renderer。

### 8.4 Resize

resize() 只接受有效尺寸。

非法尺寸必须拒绝或按照明确的输入约束处理。

Resize 不应无条件触发完整 Pipeline。

### 8.5 Request Render

requestRender() 用于请求一次渲染更新。

调用方不得直接操作内部 FrameScheduler。

---

## 9. Event API

### 9.1 API 定义

```ts
interface RuntimeEventAPI {
  on<T>(
    type: string,
    listener: RuntimeEventListener<T>
  ): () => void

  once<T>(
    type: string,
    listener: RuntimeEventListener<T>
  ): () => void
}
```

### 9.2 订阅语义

订阅函数返回取消订阅函数。

```ts
const unsubscribe = instance.events.on(
  'lifecycle.started',
  event => {
    console.log(event)
  }
)

unsubscribe()
```

### 9.3 订阅生命周期

实例 destroy() 完成后：

- 清除实例内部事件订阅。
- 取消内部监听器。
- 阻止后续实例事件继续分发。

调用方仍然持有的取消订阅函数必须安全执行。

### 9.4 事件类型

公共事件应提供 TypeScript 类型映射。

禁止要求用户自行猜测事件 payload 结构。

---

## 10. Diagnostics API

### 10.1 API 定义

```ts
interface RuntimeDiagnosticsAPI {
  getHealth(): RuntimeHealthReport

  getMetrics(): readonly MetricSample[]

  getRecentErrors(): readonly RuntimeErrorDetails[]

  createReport(): RuntimeDiagnosticReport

  setLogLevel(level: LogLevel): void
}
```

### 10.2 查询语义

诊断查询不应改变 Runtime 的业务状态。

### 10.3 报告生成

createReport() 应生成独立诊断快照。

不得返回可修改的内部诊断缓冲区。

### 10.4 诊断开销

公共 API 应支持控制诊断采集等级。

高频性能指标不得默认全部暴露为同步查询。

---

## 11. Capability API

### 11.1 建设目标

应用需要明确知道当前环境和实例实际支持哪些能力。

能力查询不能依赖开发者猜测浏览器环境。

### 11.2 Capability Model

```ts
interface RuntimeCapabilities {
  readonly renderers: readonly RendererCapability[]

  readonly features: readonly FeatureCapability[]

  readonly execution: ExecutionCapabilities
}

interface RendererCapability {
  readonly type: string

  readonly supported: boolean

  readonly available: boolean

  readonly limitations: readonly string[]
}

interface FeatureCapability {
  readonly name: string

  readonly supported: boolean

  readonly limitations: readonly string[]
}

interface ExecutionCapabilities {
  readonly worker: boolean

  readonly offscreenCanvas: boolean

  readonly asynchronousRendering: boolean
}
```

### 11.3 Capability API

```ts
interface CapabilityAPI {
  getAll(): RuntimeCapabilities

  supports(
    feature: string
  ): boolean

  getRendererCapabilities():
    readonly RendererCapability[]
}
```

### 11.4 Supported 与 Available

必须区分：

- Supported：实现层面支持该能力。
- Available：当前环境实际可以使用该能力。

例如 WebGPU：

- 引擎可能实现 WebGPU Renderer。
- 当前浏览器可能不支持 WebGPU。
- 当前环境也可能因为初始化失败而无法使用。

三者不能混为一谈。

### 11.5 能力降级

能力降级必须公开。

不能在用户指定 Required Renderer 时静默替换成其他 Renderer。

---

## 12. Async API Contract

### 12.1 同步与异步边界

同步 API：

- 获取只读状态。
- 读取当前配置快照。
- 订阅事件。
- 暂停已运行实例。
- 恢复已暂停实例。
- 更新尺寸。
- 请求下一次渲染。

异步 API：

- 初始化。
- 启动。
- 停止。
- 恢复。
- 配置事务。
- Renderer 切换。
- 销毁。

以上是目标契约，具体实现必须保证同步操作不会隐式启动不可控的异步流程。

### 12.2 Promise 规则

异步公共 API 必须：

1. 成功时返回明确结果。
2. 失败时 Reject。
3. 不允许静默吞掉错误。
4. 支持必要的取消机制。
5. 遵循生命周期状态限制。
6. 在操作结束后完成对应资源和状态清理。

### 12.3 Cancellation

可取消操作应接受 AbortSignal。

```ts
interface OperationOptions {
  readonly signal?: AbortSignal
}
```

取消操作不代表自动回滚已经提交的事务。

配置事务的取消规则遵循 GAQ-01-04。

### 12.4 Operation Identity

需要追踪的异步操作必须具有 operationId。

操作标识用于诊断，不应要求应用自行生成内部执行 ID。

---

## 13. Error Contract

### 13.1 公共错误体系

公共 API 必须返回可识别的错误类型。

```ts
type PublicErrorCode =
  | 'INVALID_ARGUMENT'
  | 'INVALID_STATE'
  | 'NOT_INITIALIZED'
  | 'ALREADY_DESTROYED'
  | 'UNSUPPORTED_CAPABILITY'
  | 'INITIALIZATION_FAILED'
  | 'CONFIGURATION_INVALID'
  | 'CONFIGURATION_CONFLICT'
  | 'RENDERER_UNAVAILABLE'
  | 'RENDERER_SWITCH_FAILED'
  | 'OPERATION_CANCELLED'
  | 'RESOURCE_FAILURE'
  | 'RUNTIME_FAILURE'
```

### 13.2 错误对象

```ts
interface PublicRuntimeError extends Error {
  readonly code: PublicErrorCode | string

  readonly operationId?: string

  readonly instanceId?: string

  readonly cause?: unknown
}
```

### 13.3 错误分类

| 场景 | 错误处理 |
|---|---|
| 参数非法 | INVALID_ARGUMENT |
| 生命周期不允许 | INVALID_STATE |
| 尚未初始化 | NOT_INITIALIZED |
| 已经销毁 | ALREADY_DESTROYED |
| 能力不支持 | UNSUPPORTED_CAPABILITY |
| 配置验证失败 | CONFIGURATION_INVALID |
| 配置版本冲突 | CONFIGURATION_CONFLICT |
| Renderer 不可用 | RENDERER_UNAVAILABLE |
| 用户取消操作 | OPERATION_CANCELLED |
| 资源操作失败 | RESOURCE_FAILURE |

### 13.4 错误兼容性

公共错误码属于兼容性契约。

内部错误可以变化，但必须通过稳定的公共错误边界进行转换。

---

## 14. Multi-instance API Contract

### 14.1 多实例创建

```ts
const first = createGenerativeArt({
  target: canvasA
})

const second = createGenerativeArt({
  target: canvasB
})
```

### 14.2 实例隔离

first 与 second 必须具有独立的：

- 生命周期。
- 配置状态。
- Scene。
- Renderer。
- 事件订阅。
- 资源注册。
- 诊断上下文。

### 14.3 共享机制

如果未来支持共享 Worker、算法缓存或 GPU 资源，必须通过独立共享管理模块实现。

不允许通过访问另一个实例的内部对象实现共享。

### 14.4 独立销毁

销毁一个实例不得自动销毁其他实例。

共享资源应根据自身所有权和引用关系释放。

---

## 15. Framework Adapter Contract

### 15.1 核心原则

React、Vue 等框架适配器必须复用核心实例 API。

不得在适配器中重新实现：

- Runtime 生命周期。
- Configuration Manager。
- Renderer 管理。
- Resource Registry。
- Error Manager。

### 15.2 React Adapter

建议提供：

```ts
interface ReactGenerativeArtOptions {
  readonly configuration?: Partial<
    GenerativeArtConfiguration
  >

  readonly autoStart?: boolean
}
```

适配器负责：

- 组件挂载时创建实例。
- 必要时初始化实例。
- 组件卸载时销毁实例。
- 配置更新时执行受控更新。
- 避免重复创建实例。

具体 Hook API 由 GAQ-08 定义。

### 15.3 Vue Adapter

适配器负责：

- 组件挂载。
- 实例创建。
- 响应式配置同步。
- 组件卸载。
- 异常传播。

### 15.4 Adapter Independence

框架适配器不得成为核心 Runtime 的依赖。

核心包不得因为导出 React Adapter 而强制安装 React。

---

## 16. Public API Versioning

### 16.1 版本治理

公共 API 采用语义化版本管理：

- MAJOR：破坏兼容性。
- MINOR：向后兼容地增加能力。
- PATCH：修复问题。

### 16.2 API 稳定等级

建议区分：

| 稳定级别 | 含义 |
|---|---|
| STABLE | 正式公共 API |
| EXPERIMENTAL | 实验性 API |
| INTERNAL | 内部 API |
| DEPRECATED | 已弃用 API |

### 16.3 弃用流程

公共 API 弃用必须：

1. 标记弃用状态。
2. 提供替代 API。
3. 记录弃用原因。
4. 给出迁移说明。
5. 在允许的兼容周期后移除。

### 16.4 类型兼容

TypeScript 类型也是公共 API 的一部分。

不得仅检查 JavaScript 运行时导出而忽略类型声明兼容性。

---

## 17. API Documentation Contract

### 17.1 文档要求

每个公共 API 必须包含：

- 名称。
- 用途。
- 参数。
- 返回值。
- 同步或异步属性。
- 生命周期限制。
- 错误类型。
- 使用示例。
- 兼容性等级。

### 17.2 文档与实现一致性

必须建立：

```text
Public API Definition
        |
        v
TypeScript Declaration
        |
        v
Runtime Export
        |
        v
API Documentation
        |
        v
Contract Tests
```

以上各层必须保持一致。

### 17.3 示例代码验证

公共文档中的示例代码应尽可能纳入自动化验证。

禁止长期保留无法编译的过期 API 示例。

---

## 18. Testing Specification

### 18.1 Factory Tests

覆盖：

- 正常实例创建。
- 非法参数。
- 多实例创建。
- 不同 Renderer 偏好。
- 创建后未初始化。
- 初始化失败。

### 18.2 Instance API Tests

覆盖：

- 状态读取。
- 配置读取。
- 生命周期调用。
- 事件订阅。
- 诊断查询。
- 能力查询。

### 18.3 Async Contract Tests

覆盖：

- Promise 成功。
- Promise 失败。
- AbortSignal 取消。
- 初始化与销毁竞争。
- 多次并发 start。
- 配置更新与销毁竞争。

### 18.4 Error Contract Tests

验证：

- 错误码稳定。
- Cause 保留。
- 错误上下文完整。
- 非法状态操作行为一致。
- 错误不会被静默吞掉。

### 18.5 Compatibility Tests

覆盖：

- 公共导出完整性。
- TypeScript 声明。
- Package exports。
- 子路径导出。
- 文档示例编译。
- 框架适配器依赖隔离。

### 18.6 Multi-instance Tests

验证：

- 实例互不干扰。
- 资源独立释放。
- 事件互不串扰。
- 独立配置更新。
- 独立 Renderer 切换。

---

## 19. Acceptance Criteria

| ID | 验收项目 | 验收条件 |
|---|---|---|
| GAQ-01-06-AC-001 | Factory | 提供统一实例创建入口 |
| GAQ-01-06-AC-002 | Instance Model | 实例拥有明确公共接口 |
| GAQ-01-06-AC-003 | Lifecycle API | 生命周期操作语义明确 |
| GAQ-01-06-AC-004 | Configuration API | 配置更新遵循事务机制 |
| GAQ-01-06-AC-005 | Rendering API | Renderer 操作不暴露内部实现 |
| GAQ-01-06-AC-006 | Event API | 提供类型化事件订阅 |
| GAQ-01-06-AC-007 | Diagnostics API | 提供稳定诊断接口 |
| GAQ-01-06-AC-008 | Capability API | 明确支持与可用能力 |
| GAQ-01-06-AC-009 | Async Contract | 异步操作具有统一错误和取消语义 |
| GAQ-01-06-AC-010 | Error Contract | 公共错误具有稳定分类 |
| GAQ-01-06-AC-011 | Multi-instance | 多实例资源和状态隔离 |
| GAQ-01-06-AC-012 | Framework Independence | 核心 API 不依赖 UI 框架 |
| GAQ-01-06-AC-013 | Versioning | 公共 API 具备版本兼容治理 |
| GAQ-01-06-AC-014 | Documentation | 文档、类型和实际导出一致 |

---

## 20. 实施边界

本规范负责公共 API 和调用契约。

不重复定义：

- Runtime 内部架构：GAQ-01-01。
- Pipeline 执行机制：GAQ-01-02。
- 生命周期状态机：GAQ-01-03。
- Configuration Transaction：GAQ-01-04。
- Event、Error 和 Observability 内部机制：GAQ-01-05。
- 六层语义体系：GAQ-02。
- Scene 和 Render Graph：GAQ-03。
- Renderer 具体实现：GAQ-04。
- Worker 执行机制：GAQ-05。
- React、Vue 的完整适配设计：GAQ-08。

---

## 21. 最终设计决策

本规范确定以下设计原则：

1. 使用 createGenerativeArt() 作为统一实例创建入口。
2. 使用 GenerativeArtInstance 作为主要公共对象。
3. Runtime 内部实现通过 Facade 封装。
4. 生命周期 API 采用明确的同步与异步契约。
5. 配置更新必须经过 Configuration Transaction。
6. Renderer 只能通过 Rendering API 进行受控管理。
7. 事件和诊断能力通过稳定公共接口暴露。
8. 能力查询必须区分 Supported 与 Available。
9. 多实例之间保持完整隔离。
10. 框架适配器复用核心 Runtime API。
11. 公共 API、类型声明、文档和实际导出必须一致。
12. 公共接口采用语义化版本和弃用治理。

**最终目标：让 Generative Geometric Art Engine 拥有一个稳定、简洁、可扩展、与框架无关的开发者接口，使应用开发者能够通过统一实例对象完整控制生成、配置、渲染、事件和诊断，而不需要理解内部 Runtime 的复杂实现。**

---

**Document ID:** GAQ-01-06  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-07：Runtime 与六层语义体系的集成及执行边界规范