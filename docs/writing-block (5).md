# GAQ-01-05：Runtime 事件系统、错误传播与可观测性规范

> **Document ID:** GAQ-01-05  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Runtime Events, Error Management & Observability

---

## 1. 文档目标

### 1.1 建设背景

Generative Geometric Art Engine 是一个由多个语义阶段、运行时模块、渲染后端和异步执行单元组成的生成式图形引擎。

其执行过程涉及：

- Runtime 生命周期管理。
- Configuration Transaction。
- Semantic Pipeline。
- Scene Generation。
- Frame Scheduling。
- Renderer Initialization。
- GPU Resource Management。
- Worker Task Execution。
- Plugin Extension。
- Framework Integration。

当这些模块发生状态变化、执行失败或资源异常时，需要形成统一的事件和诊断机制。

如果各模块分别使用独立的日志、异常和事件处理方式，将产生以下问题：

1. 错误分类不一致。
2. 错误上下文丢失。
3. 异步任务错误无法关联原始事务。
4. Renderer 错误无法准确传播到 Runtime。
5. Worker 错误可能只表现为 Promise 未完成。
6. 配置更新失败无法追溯具体 Pipeline 阶段。
7. 日志与指标缺少统一的实例标识。
8. 运行时错误与用户操作错误无法区分。
9. 生产环境难以判断性能退化原因。
10. 缺少可用于自动化测试和故障诊断的结构化数据。

### 1.2 建设目标

建立统一的 Runtime Observability System：

- Runtime Event System
- Event Taxonomy
- Error Classification
- Error Propagation
- Diagnostic Context
- Structured Logging
- Metrics Collection
- Execution Tracing
- Health Monitoring
- Diagnostic Reporting

### 1.3 核心原则

1. Structured Events：事件必须结构化。
2. Context Preservation：错误上下文必须保留。
3. Explicit Error Ownership：错误必须有明确责任边界。
4. Controlled Propagation：错误传播必须遵循模块边界。
5. Observable Execution：关键执行过程必须可观测。
6. Low-overhead Diagnostics：诊断不能显著破坏正常执行性能。
7. Failure Isolation：局部错误不能无条件扩大为全局故障。
8. Deterministic Reporting：相同故障应产生可比较的诊断结果。

---

## 2. Observability Architecture

### 2.1 总体架构

```text
Application / Framework
          |
          v
Public Event API
          |
          v
Runtime Event System
          |
          +--> Event Dispatcher
          |
          +--> Error Manager
          |
          +--> Diagnostic Context
          |
          +--> Structured Logger
          |
          +--> Metrics Collector
          |
          +--> Execution Tracer
          |
          +--> Health Monitor
          |
          v
Diagnostic Report
```

### 2.2 数据来源

可观测性系统接收以下模块的诊断数据：

| 模块 | 主要数据 |
|---|---|
| Lifecycle Manager | 状态转换、初始化、销毁 |
| Configuration Manager | 配置事务、验证、提交 |
| Semantic Pipeline | 阶段执行、依赖、耗时 |
| Scene Manager | Scene 创建、更新、提交 |
| Frame Scheduler | 帧调度、帧耗时 |
| Rendering Coordinator | Renderer 初始化与切换 |
| Canvas2D Renderer | 绘制异常与执行耗时 |
| WebGL Renderer | Context 和资源错误 |
| WebGPU Renderer | Device 状态与资源错误 |
| Worker Manager | Worker 任务与故障 |
| Resource Registry | 资源登记与释放 |
| Plugin System | 插件注册与执行异常 |

### 2.3 模块职责

| 模块 | 职责 |
|---|---|
| Event Dispatcher | 事件分发 |
| Error Manager | 错误分类和处理策略 |
| Diagnostic Context | 维护关联上下文 |
| Logger | 结构化日志输出 |
| Metrics Collector | 指标采集 |
| Execution Tracer | 执行链路追踪 |
| Health Monitor | 运行健康状态评估 |
| Diagnostic Reporter | 生成诊断报告 |

### 2.4 设计边界

Observability System 负责记录和解释运行状态。

它不应：

- 直接修改业务配置。
- 直接操作 Scene。
- 绕过 Lifecycle Manager 修改状态。
- 自动吞掉业务异常。
- 在错误处理中直接重建所有资源。
- 依赖某一种日志服务或监控平台。

---

## 3. Runtime Event Model

### 3.1 事件定义

事件是运行时发生的、具有明确语义的事实记录。

事件与日志不同：

- Event 描述发生了什么。
- Log 描述需要记录的信息。
- Metric 描述可度量的数值。
- Trace 描述跨模块执行链路。

同一个运行时操作可以同时产生事件、日志、指标和 Trace Span。

### 3.2 核心接口

```ts
type RuntimeEventLevel =
  | 'DEBUG'
  | 'INFO'
  | 'WARNING'
  | 'ERROR'
  | 'CRITICAL'

interface RuntimeEvent<T = unknown> {
  readonly id: string

  readonly type: string

  readonly level: RuntimeEventLevel

  readonly timestamp: number

  readonly instanceId: string

  readonly operationId?: string

  readonly transactionId?: string

  readonly traceId?: string

  readonly spanId?: string

  readonly source: string

  readonly payload: T
}
```

### 3.3 事件不可变性

事件在产生后必须视为不可变记录。

事件监听器不得修改原始事件对象。

如果需要补充上下文，应生成新的诊断记录，而不是修改已经分发的事件。

### 3.4 事件标识

每个事件必须拥有唯一 ID。

事件必须支持以下关联标识：

- instanceId：实例标识。
- operationId：生命周期或业务操作标识。
- transactionId：配置事务标识。
- traceId：完整执行链路标识。
- spanId：链路中的局部执行单元标识。

并非所有事件都必须包含全部标识，但必须在适用时传递已有上下文。

---

## 4. Event Taxonomy

### 4.1 事件分类

采用领域事件分类，而不是让所有模块自行定义无约束字符串。

| 事件域 | 前缀 | 主要内容 |
|---|---|---|
| Lifecycle | `lifecycle.*` | 生命周期状态 |
| Configuration | `configuration.*` | 配置解析与提交 |
| Pipeline | `pipeline.*` | Pipeline 执行 |
| Stage | `stage.*` | 阶段执行 |
| Scene | `scene.*` | Scene 变化 |
| Frame | `frame.*` | 帧调度 |
| Rendering | `rendering.*` | Renderer 执行 |
| GPU | `gpu.*` | GPU 资源与设备 |
| Worker | `worker.*` | Worker 执行 |
| Resource | `resource.*` | 资源管理 |
| Plugin | `plugin.*` | 插件运行 |
| Diagnostic | `diagnostic.*` | 诊断信息 |

### 4.2 Lifecycle Events

```ts
type LifecycleEventType =
  | 'lifecycle.created'
  | 'lifecycle.initializing'
  | 'lifecycle.ready'
  | 'lifecycle.started'
  | 'lifecycle.paused'
  | 'lifecycle.resumed'
  | 'lifecycle.stopping'
  | 'lifecycle.stopped'
  | 'lifecycle.recovering'
  | 'lifecycle.destroying'
  | 'lifecycle.destroyed'
  | 'lifecycle.error'
```

### 4.3 Configuration Events

```ts
type ConfigurationEventType =
  | 'configuration.resolving'
  | 'configuration.validated'
  | 'configuration.changed'
  | 'configuration.committed'
  | 'configuration.rejected'
  | 'configuration.rolled-back'
  | 'configuration.failed'
```

具体事务状态仍以 GAQ-01-04 为准。

### 4.4 Pipeline Events

```ts
type PipelineEventType =
  | 'pipeline.planned'
  | 'pipeline.started'
  | 'pipeline.completed'
  | 'pipeline.failed'
  | 'pipeline.cancelled'
  | 'pipeline.superseded'
```

### 4.5 Rendering Events

```ts
type RenderingEventType =
  | 'rendering.initializing'
  | 'rendering.ready'
  | 'rendering.started'
  | 'rendering.frame-completed'
  | 'rendering.switching'
  | 'rendering.failed'
  | 'rendering.disposed'
```

### 4.6 事件命名规则

事件名称必须：

- 使用小写。
- 使用领域前缀。
- 使用稳定语义。
- 避免绑定具体实现类名称。
- 避免使用含糊的 `changed` 或 `updated` 表达复杂操作结果。

事件类型一旦成为公共 API，应纳入兼容性治理。

---

## 5. Event Dispatcher

### 5.1 核心接口

```ts
type RuntimeEventListener<T = unknown> =
  (event: RuntimeEvent<T>) => void

interface EventDispatcher {
  on<T>(
    type: string,
    listener: RuntimeEventListener<T>
  ): () => void

  once<T>(
    type: string,
    listener: RuntimeEventListener<T>
  ): () => void

  off(
    type: string,
    listener: RuntimeEventListener
  ): void

  emit<T>(
    event: RuntimeEvent<T>
  ): void

  clear(): void
}
```

### 5.2 订阅模型

支持：

- 精确事件订阅。
- 领域级事件订阅。
- 一次性订阅。
- 取消订阅。
- 监听器生命周期管理。

领域级订阅必须采用明确的匹配规则，不允许依赖含糊的字符串包含关系。

### 5.3 分发隔离

一个监听器抛出异常，不得阻止其他监听器接收同一事件。

监听器异常应进入独立的诊断通道。

禁止通过递归分发同一错误事件制造无限错误循环。

### 5.4 分发顺序

默认采用注册顺序执行。

事件分发不得默认依赖异步监听器完成。

需要异步处理的监听器应使用独立的异步订阅机制，并明确错误处理与取消语义。

### 5.5 事件队列

高频事件可以采用队列或批处理方式。

必须区分：

- Critical Events：不可静默丢弃。
- Important Events：允许受控缓冲。
- High-frequency Events：允许采样或聚合。
- Debug Events：允许在生产模式关闭。

帧级事件不应默认通过同步分发产生大量对象分配。

---

## 6. Error Taxonomy

### 6.1 错误分类目标

错误分类必须体现错误的语义和处理方式，而不是仅仅根据发生位置命名。

### 6.2 错误领域

| 错误域 | 错误类型示例 |
|---|---|
| Configuration | 配置验证失败、版本冲突 |
| Lifecycle | 非法状态转换、初始化失败 |
| Pipeline | 阶段执行失败、依赖缺失 |
| Geometry | 几何参数非法、生成失败 |
| Scene | Scene 构建失败、数据不一致 |
| Rendering | Renderer 初始化失败、绘制失败 |
| GPU | Device Lost、Context Lost、资源创建失败 |
| Worker | Worker Crash、任务失败、超时 |
| Resource | 资源释放失败、资源状态异常 |
| Plugin | 插件注册失败、插件执行失败 |
| Environment | 浏览器能力缺失、API 不可用 |
| Internal | 不符合预期的内部错误 |

### 6.3 Error Code

错误码必须稳定、可搜索、可追踪。

建议采用：

```text
GAE-{DOMAIN}-{NUMBER}
```

例如：

```text
GAE-CONFIG-001
GAE-LIFECYCLE-001
GAE-PIPELINE-001
GAE-RENDER-001
GAE-GPU-001
GAE-WORKER-001
GAE-RESOURCE-001
```

错误码一经公开，不得在不兼容版本中随意重新分配给其他含义。

### 6.4 Error Class

```ts
type RuntimeErrorSeverity =
  | 'INFO'
  | 'WARNING'
  | 'ERROR'
  | 'CRITICAL'

type RuntimeErrorRecoverability =
  | 'RECOVERABLE'
  | 'CONDITIONALLY_RECOVERABLE'
  | 'NON_RECOVERABLE'

interface RuntimeErrorDetails {
  readonly code: string

  readonly domain: string

  readonly severity: RuntimeErrorSeverity

  readonly recoverability: RuntimeErrorRecoverability

  readonly message: string

  readonly cause?: unknown

  readonly context?: Readonly<
    Record<string, unknown>
  >
}

class RuntimeError extends Error {
  readonly code: string

  readonly domain: string

  readonly severity: RuntimeErrorSeverity

  readonly recoverability: RuntimeErrorRecoverability

  readonly context?: Readonly<
    Record<string, unknown>
  >

  constructor(
    details: RuntimeErrorDetails
  ) {
    super(details.message, {
      cause: details.cause
    })

    this.name = 'RuntimeError'
    this.code = details.code
    this.domain = details.domain
    this.severity = details.severity
    this.recoverability = details.recoverability
    this.context = details.context
  }
}
```

实现时应兼顾目标 TypeScript 版本和运行环境对 Error cause 的支持。

### 6.5 错误严重程度

| 级别 | 含义 | 默认处理 |
|---|---|---|
| INFO | 非异常性信息 | 记录 |
| WARNING | 可继续执行的异常情况 | 记录并监控 |
| ERROR | 当前操作失败 | 处理或回滚 |
| CRITICAL | 实例或核心能力受到严重影响 | 进入恢复或终止流程 |

严重程度不能直接等同于可恢复性。

例如 GPU Device Lost 可能是 CRITICAL，但在支持重新初始化的环境中仍可能恢复。

---

## 7. Error Propagation Model

### 7.1 基本原则

错误必须按照模块责任边界传播。

```text
Worker
  |
  v
WorkerManager
  |
  v
Pipeline Stage
  |
  v
Semantic Pipeline
  |
  v
Runtime Error Manager
  |
  v
Runtime Event System
  |
  v
Application
```

实际传播链路应根据错误发生位置调整，不要求所有错误都经过完整链路。

### 7.2 错误传播规则

1. 模块必须负责将内部异常转换为可识别的领域错误。
2. 错误必须保留原始 cause。
3. 上层模块可以增加上下文，但不能破坏原始错误信息。
4. 同一错误不得在每一层重复记录为多个互不关联的根因。
5. 已经被处理的错误不得继续被错误地报告为未处理异常。
6. 需要向上层传播的错误必须明确声明。
7. 可恢复错误必须由具备相应资源管理能力的模块执行恢复。

### 7.3 Error Boundary

建立以下错误边界：

| 边界 | 负责范围 |
|---|---|
| Stage Boundary | 单个 Pipeline Stage |
| Pipeline Boundary | 完整 Pipeline Execution |
| Renderer Boundary | Renderer 执行 |
| Worker Boundary | Worker 任务 |
| Plugin Boundary | 插件执行 |
| Runtime Boundary | Runtime 整体协调 |
| Application Boundary | 用户应用集成 |

### 7.4 错误隔离

局部错误不应无条件升级为 Runtime 全局 ERROR。

例如：

- 一个插件执行失败，不应默认销毁 Runtime。
- 单个可选 Worker 任务失败，不应默认停止所有渲染。
- 一个无效配置更新，应拒绝该事务而保留当前有效配置。
- 当前 Renderer 不可恢复时，允许尝试切换其他可用 Renderer。

### 7.5 Unhandled Error

必须捕获以下未处理错误：

- 未处理的异步任务失败。
- Worker 未完成任务。
- Renderer 内部异常。
- Plugin 执行异常。
- Resource Disposal 异常。

但不得把全局 `unhandledrejection` 或 `error` 监听器当作唯一错误处理机制。

模块内部必须优先处理自身可以识别和控制的异常。

---

## 8. Error Handling Policy

### 8.1 错误处理策略

```ts
type ErrorHandlingAction =
  | 'IGNORE'
  | 'LOG'
  | 'REJECT'
  | 'RETRY'
  | 'FALLBACK'
  | 'RECOVER'
  | 'STOP'
  | 'DESTROY'
```

具体动作必须由错误类型、严重程度、可恢复性和当前生命周期状态共同决定。

### 8.2 策略映射

| 错误场景 | 默认策略 |
|---|---|
| 配置验证失败 | REJECT |
| 配置事务版本冲突 | REJECT 或重新规划 |
| 非法生命周期操作 | REJECT |
| Pipeline Stage 失败 | 回滚当前事务 |
| 可选插件失败 | LOG / FALLBACK |
| Worker 暂时不可用 | RETRY / FALLBACK |
| GPU Device Lost | RECOVER |
| Renderer 初始化失败 | FALLBACK |
| 关键资源释放失败 | LOG / CRITICAL |
| Runtime 核心不变量破坏 | STOP / ERROR |
| DESTROYED 后执行操作 | REJECT |

### 8.3 Retry Policy

重试必须明确：

- 最大重试次数。
- 重试间隔。
- 是否允许退避。
- 是否允许重新创建资源。
- 是否具有幂等性。
- 取消时如何终止重试。

不得对所有错误无条件重试。

### 8.4 Fallback Policy

Fallback 必须有明确能力边界。

例如：

```text
WebGPU Renderer
      |
      v
WebGL Renderer
      |
      v
Canvas2D Renderer
```

只有在目标功能语义得到支持时，才允许自动降级。

不能为了避免错误而静默丢弃用户请求的渲染能力。

### 8.5 错误恢复与生命周期

Error Manager 不直接修改 Lifecycle State。

它向 Runtime 提供恢复建议和错误上下文。

最终状态转换由 Lifecycle Manager 执行，遵循 GAQ-01-03。

---

## 9. Diagnostic Context

### 9.1 建设目标

诊断上下文用于关联一次操作在不同模块中的执行过程。

例如，一次配置更新可能涉及：

```text
Configuration Transaction
      |
      v
Pipeline Execution
      |
      +--> Geometry Stage
      |
      +--> Pattern Stage
      |
      +--> Layout Stage
      |
      v
Scene Commit
      |
      v
Render Update
```

当 Layout Stage 失败时，必须能够追溯原始配置事务和前置阶段。

### 9.2 Context Model

```ts
interface DiagnosticContext {
  readonly instanceId: string

  readonly operationId?: string

  readonly transactionId?: string

  readonly executionId?: string

  readonly stageId?: string

  readonly rendererId?: string

  readonly workerId?: string

  readonly configurationVersion?: number

  readonly sceneVersion?: number

  readonly traceId?: string

  readonly spanId?: string
}
```

### 9.3 Context Propagation

上下文必须通过明确参数或受控执行上下文传递。

禁止依赖隐式全局变量维护多个实例之间的诊断状态。

对于 Worker，必须通过任务消息携带必要的上下文标识。

### 9.4 Context Isolation

不同实例之间必须保持诊断上下文隔离。

上下文中的敏感数据不得默认写入日志。

### 9.5 Correlation

日志、事件、错误和 Trace 必须尽可能共享：

- instanceId
- operationId
- transactionId
- traceId

从而形成可关联的诊断数据。

---

## 10. Structured Logging

### 10.1 日志模型

```ts
type LogLevel =
  | 'DEBUG'
  | 'INFO'
  | 'WARN'
  | 'ERROR'

interface LogEntry {
  readonly timestamp: number

  readonly level: LogLevel

  readonly message: string

  readonly source: string

  readonly context?: DiagnosticContext

  readonly attributes?: Readonly<
    Record<string, unknown>
  >

  readonly error?: {
    readonly name: string
    readonly message: string
    readonly stack?: string
    readonly code?: string
  }
}
```

### 10.2 Logger API

```ts
interface Logger {
  debug(
    message: string,
    attributes?: Record<string, unknown>
  ): void

  info(
    message: string,
    attributes?: Record<string, unknown>
  ): void

  warn(
    message: string,
    attributes?: Record<string, unknown>
  ): void

  error(
    message: string,
    error?: unknown,
    attributes?: Record<string, unknown>
  ): void

  child(
    context: DiagnosticContext
  ): Logger
}
```

### 10.3 Logger Provider

引擎内部只依赖 Logger Interface。

允许接入：

- Console Logger。
- Memory Logger。
- Custom Logger。
- Application Logger Adapter。

不得强制绑定特定第三方日志框架。

### 10.4 日志策略

开发环境：

- 支持 DEBUG。
- 允许输出详细阶段信息。
- 支持诊断上下文。

生产环境：

- 默认降低高频日志。
- 保留 WARNING、ERROR 和关键生命周期信息。
- 支持用户配置日志等级。

### 10.5 日志安全

禁止默认记录：

- 完整用户敏感数据。
- 无关业务数据。
- 大型 Geometry Buffer。
- 完整 Scene 序列化内容。
- 高频原始像素数据。

需要记录对象摘要时，应使用尺寸、数量、类型、版本和哈希等信息。

---

## 11. Metrics Collection

### 11.1 建设目标

Metrics 用于描述引擎运行质量和性能变化。

指标必须具有明确单位、采集方式和统计窗口。

### 11.2 Runtime Metrics

| 指标 | 含义 | 单位 |
|---|---|---|
| runtime.initialization.duration | 初始化耗时 | ms |
| runtime.active_instances | 活跃实例数量 | count |
| runtime.lifecycle.transitions | 状态转换次数 | count |
| runtime.errors | 错误次数 | count |
| runtime.recoveries | 恢复次数 | count |
| runtime.destroy.duration | 销毁耗时 | ms |

### 11.3 Pipeline Metrics

| 指标 | 含义 | 单位 |
|---|---|---|
| pipeline.execution.duration | Pipeline 执行耗时 | ms |
| pipeline.execution.count | 执行次数 | count |
| pipeline.execution.failures | 执行失败次数 | count |
| pipeline.cache.hit_rate | 缓存命中率 | ratio |
| stage.execution.duration | 阶段执行耗时 | ms |
| stage.execution.failures | 阶段失败次数 | count |

### 11.4 Rendering Metrics

| 指标 | 含义 | 单位 |
|---|---|---|
| rendering.frame.duration | 单帧渲染耗时 | ms |
| rendering.fps | 实际帧率估算 | fps |
| rendering.frame.dropped | 丢帧估算数量 | count |
| rendering.draw.calls | 绘制调用次数 | count |
| rendering.scene.nodes | Scene 节点数量 | count |

### 11.5 Resource Metrics

| 指标 | 含义 | 单位 |
|---|---|---|
| resource.active.count | 活跃资源数量 | count |
| resource.disposal.failures | 释放失败次数 | count |
| worker.active.count | 活跃 Worker 数量 | count |
| worker.pending.tasks | 待完成任务数量 | count |
| cache.entries | 缓存条目数 | count |
| cache.memory.estimated | 缓存内存估算 | bytes |

无法准确获得的浏览器和 GPU 指标必须标记为估算值，不得伪装为精确测量结果。

### 11.6 Metric Model

```ts
type MetricType =
  | 'COUNTER'
  | 'GAUGE'
  | 'HISTOGRAM'

interface MetricDescriptor {
  readonly name: string

  readonly type: MetricType

  readonly description: string

  readonly unit: string
}

interface MetricSample {
  readonly name: string

  readonly value: number

  readonly timestamp: number

  readonly attributes?: Readonly<
    Record<string, string | number | boolean>
  >
}
```

### 11.7 指标基数治理

禁止使用以下高基数字段作为默认指标维度：

- 每帧唯一 ID。
- 每个 Geometry 节点 ID。
- 每次随机生成的任务 ID。
- 任意用户输入字符串。

这些标识适合 Trace 和日志，不适合作为长期指标维度。

---

## 12. Execution Tracing

### 12.1 建设目标

Execution Tracing 用于描述跨模块操作的时间关系和调用关系。

### 12.2 Trace Model

```ts
interface TraceSpan {
  readonly traceId: string

  readonly spanId: string

  readonly parentSpanId?: string

  readonly name: string

  readonly startTime: number

  readonly endTime?: number

  readonly status:
    | 'UNSET'
    | 'OK'
    | 'ERROR'

  readonly attributes?: Readonly<
    Record<string, unknown>
  >
}
```

### 12.3 典型 Trace

```text
Runtime Configuration Update
|
+-- Configuration Resolution
|
+-- Configuration Validation
|
+-- Configuration Diff
|
+-- Pipeline Planning
|
+-- Pipeline Execution
|   |
|   +-- Geometry Stage
|   |
|   +-- Pattern Stage
|   |
|   +-- Layout Stage
|
+-- Scene Verification
|
+-- Configuration Commit
|
+-- Render Update
```

### 12.4 Span 规则

- 每次重要事务可以创建根 Span。
- 子模块使用 Child Span。
- Worker 任务需要传播 Trace Context。
- 错误 Span 必须记录错误状态。
- 取消操作应有明确的结束状态。
- Span 不得无限期保持打开状态。

### 12.5 Trace Sampling

高频 Frame Execution 不应默认完整采集全部 Trace。

可以采用：

- 错误优先采样。
- 慢执行采样。
- 固定比例采样。
- 用户主动诊断采样。

采样不得破坏关键错误事件的保留。

---

## 13. Health Monitoring

### 13.1 健康状态

定义：

```ts
type RuntimeHealthStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'UNHEALTHY'
  | 'UNKNOWN'
```

### 13.2 状态含义

| 状态 | 含义 |
|---|---|
| HEALTHY | 核心能力正常 |
| DEGRADED | 部分能力不可用，但仍可运行 |
| UNHEALTHY | 核心运行能力不可用 |
| UNKNOWN | 缺少足够信息进行判断 |

### 13.3 健康检查维度

- Lifecycle 状态。
- Pipeline 执行状态。
- Renderer 可用性。
- GPU Device 状态。
- Worker 可用性。
- 资源释放异常。
- 连续执行失败。
- 调度器运行情况。

### 13.4 Health Report

```ts
interface RuntimeHealthReport {
  readonly status: RuntimeHealthStatus

  readonly timestamp: number

  readonly instanceId: string

  readonly checks: readonly HealthCheckResult[]

  readonly activeIssues: readonly string[]
}

interface HealthCheckResult {
  readonly name: string

  readonly status: RuntimeHealthStatus

  readonly message?: string
}
```

### 13.5 健康状态与生命周期的区别

Health Status 不等于 Lifecycle State。

例如：

- PAUSED 可以是 HEALTHY。
- STOPPED 可以是 HEALTHY。
- RUNNING 可能是 DEGRADED。
- ERROR 通常意味着 UNHEALTHY，但具体判断仍取决于核心能力是否可用。

Health Monitor 只评估状态，不直接执行恢复。

---

## 14. Diagnostic Report

### 14.1 建设目标

引擎必须支持生成统一诊断报告。

报告可用于：

- 开发调试。
- 用户问题反馈。
- 自动化测试。
- 性能分析。
- 兼容性分析。
- 故障复现。

### 14.2 Report Model

```ts
interface RuntimeDiagnosticReport {
  readonly reportVersion: string

  readonly generatedAt: number

  readonly engineVersion: string

  readonly instanceId: string

  readonly lifecycleState: string

  readonly health: RuntimeHealthReport

  readonly metrics: readonly MetricSample[]

  readonly recentEvents: readonly RuntimeEvent[]

  readonly recentErrors: readonly RuntimeErrorDetails[]

  readonly configurationSummary: Readonly<
    Record<string, unknown>
  >

  readonly environment: RuntimeEnvironmentSummary
}
```

### 14.3 Environment Summary

```ts
interface RuntimeEnvironmentSummary {
  readonly platform?: string

  readonly browser?: string

  readonly renderer?: string

  readonly capabilities: readonly string[]
}
```

环境信息必须遵循隐私和数据最小化原则。

### 14.4 报告大小

Diagnostic Report 必须支持：

- 最大事件数量。
- 最大错误数量。
- 最大日志数量。
- 最大报告大小。
- 配置摘要而非完整配置。

不能因为生成诊断报告而复制大量 GPU Buffer 或完整 Scene 数据。

---

## 15. Public Observability API

### 15.1 Runtime Events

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

### 15.2 Diagnostics

```ts
interface RuntimeDiagnosticsAPI {
  getHealth(): RuntimeHealthReport

  getMetrics(): readonly MetricSample[]

  getRecentErrors(): readonly RuntimeErrorDetails[]

  createReport(): RuntimeDiagnosticReport

  setLogLevel(
    level: LogLevel
  ): void
}
```

### 15.3 Public API 原则

公共 API 只暴露稳定、必要的诊断能力。

内部 Event Dispatcher、Metrics Collector 和 Trace Storage 不应直接暴露为可任意修改的公共对象。

---

## 16. Performance & Overhead Control

### 16.1 性能原则

可观测性系统本身必须接受性能约束。

尤其不能因为记录每一帧的事件而破坏帧率。

### 16.2 高频事件治理

以下事件应特别控制频率：

- frame.completed
- rendering.frame-completed
- stage.progress
- geometry.generated
- worker.progress

建议采用：

- 采样。
- 聚合。
- 批量写入。
- 延迟处理。
- 环形缓冲区。

### 16.3 Buffer Strategy

诊断数据可以使用有限容量的 Ring Buffer。

达到容量上限时：

- 低优先级事件优先淘汰。
- Critical Error 保留。
- 丢弃数量必须可观测。
- 不允许无界内存增长。

### 16.4 Production Mode

生产模式应支持关闭详细调试信息。

但不得关闭：

- 关键错误处理。
- 必要的生命周期状态追踪。
- 核心事务失败记录。
- 资源释放失败记录。

---

## 17. 测试规范

### 17.1 Event System Tests

覆盖：

- 精确订阅。
- 一次性订阅。
- 取消订阅。
- 监听器执行顺序。
- 监听器异常隔离。
- 重复注册。
- 事件不可变性。
- 高频事件处理。

### 17.2 Error Management Tests

覆盖：

- 错误分类。
- Error Code 稳定性。
- Cause 保留。
- 错误上下文传播。
- 错误边界隔离。
- 重试策略。
- Fallback 策略。
- 错误恢复流程。

### 17.3 Observability Tests

覆盖：

- 日志上下文。
- 指标采集。
- 指标单位。
- Trace 父子关系。
- Worker Trace Context 传播。
- Health Status 计算。
- Diagnostic Report 生成。

### 17.4 Performance Tests

覆盖：

- 高频事件分发开销。
- 大量监听器开销。
- Trace 采样开销。
- Ring Buffer 内存限制。
- Metrics 聚合开销。
- 生产模式诊断开销。

### 17.5 Multi-instance Tests

验证不同实例之间：

- 事件不串扰。
- 日志上下文不串扰。
- Trace 不串扰。
- 指标可以区分实例。
- 诊断报告不包含其他实例的私有数据。

---

## 18. 验收标准

| ID | 验收项目 | 验收条件 |
|---|---|---|
| GAQ-01-05-AC-001 | Event Model | 所有运行时事件采用统一结构 |
| GAQ-01-05-AC-002 | Event Taxonomy | 事件按照领域分类 |
| GAQ-01-05-AC-003 | Dispatcher Isolation | 单个监听器失败不影响其他监听器 |
| GAQ-01-05-AC-004 | Error Classification | 错误具有稳定分类和错误码 |
| GAQ-01-05-AC-005 | Error Propagation | 错误按照模块边界传播 |
| GAQ-01-05-AC-006 | Error Recovery | 恢复行为由明确策略控制 |
| GAQ-01-05-AC-007 | Diagnostic Context | 跨模块上下文能够关联 |
| GAQ-01-05-AC-008 | Structured Logging | 日志具有统一结构 |
| GAQ-01-05-AC-009 | Metrics | 核心性能与运行指标可采集 |
| GAQ-01-05-AC-010 | Execution Tracing | 重要执行过程支持链路追踪 |
| GAQ-01-05-AC-011 | Health Monitoring | 支持健康状态评估 |
| GAQ-01-05-AC-012 | Diagnostic Report | 能生成结构化诊断报告 |
| GAQ-01-05-AC-013 | Performance | 诊断开销受到控制 |
| GAQ-01-05-AC-014 | Multi-instance | 诊断数据保持实例隔离 |

---

## 19. 实施边界

本规范负责 Runtime 级事件、错误和可观测性治理。

不重复定义：

- Lifecycle 状态机：GAQ-01-03。
- Configuration Transaction：GAQ-01-04。
- Pipeline 执行模型：GAQ-01-02。
- Renderer 具体错误恢复实现：GAQ-04。
- Worker 通信协议与任务执行：GAQ-05。
- 资源和性能预算：GAQ-06。
- 插件隔离和插件错误策略：GAQ-07。

其他模块必须遵循本规范定义的事件、错误和诊断上下文契约。

---

## 20. 最终设计决策

本规范确定以下设计原则：

1. Runtime 使用统一结构化事件模型。
2. 事件按照领域分类并采用稳定命名。
3. Event Dispatcher 必须隔离监听器异常。
4. RuntimeError 统一表达领域错误和错误上下文。
5. 错误按照模块边界传播，不允许无条件全局升级。
6. 错误恢复由具备资源管理责任的模块执行。
7. Diagnostic Context 支持跨模块和异步任务关联。
8. Logger、Metrics 和 Tracing 采用可替换 Provider。
9. Health Monitor 只评估健康状态，不直接修改生命周期。
10. Diagnostic Report 支持结构化导出。
11. 高频诊断数据必须经过采样或聚合。
12. 多实例之间保持诊断上下文隔离。

**最终目标：使 Generative Geometric Art Engine 从一个能够执行生成和渲染任务的图形引擎，进一步成为一个能够解释自身运行行为、定位故障原因、评估运行健康程度并支持工程化诊断的可靠 Runtime。**

---

**Document ID:** GAQ-01-05  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-06：Runtime 公共 API、实例化模型与调用契约规范