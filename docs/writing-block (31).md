# GAQ-05-01：Worker Execution Architecture 与 Task Model 规范

- **规范编号**：GAQ-05-01
- **规范名称**：Worker Execution Architecture and Task Model Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Web Worker、Dedicated Worker、Shared Worker（可选）、OffscreenCanvas Worker、未来其他并行执行环境
- **关联规范**：GAQ-00、GAQ-01、GAQ-02、GAQ-03、GAQ-04

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 Worker 执行架构、任务模型、执行上下文和主线程协作边界。

Worker 不应只是把计算函数移动到另一个线程，而应成为 Runtime 可管理、可调度、可取消、可观测和可恢复的并行执行能力。

核心目标：

1. 建立统一的 Worker Execution Architecture。
2. 定义 Worker Runtime 与主 Runtime 的职责边界。
3. 建立统一 Task Model 和 Task Lifecycle。
4. 建立 Worker Task Scheduler。
5. 定义任务提交、执行、完成、取消、超时和失败契约。
6. 定义 Worker 消息协议和数据传输模型。
7. 建立 Execution Context 和任务隔离机制。
8. 建立 Worker 与 Semantic Pipeline 的集成方式。
9. 建立 Worker 与 Render Graph、Renderer、OffscreenCanvas 的协作边界。
10. 为后续任务优先级、并行策略、资源预算和自适应调度提供基础。

本规范不要求所有计算都进入 Worker，也不要求所有 Renderer 都在 Worker 中执行。

Worker 的使用必须由任务性质、数据传输成本、执行收益和运行环境能力共同决定。

## 2. 核心架构原则

### 2.1 Worker 是执行环境，不是领域层

Worker 属于 Runtime 的执行基础设施。

它不拥有 Geometry、Pattern、Layout、Motion、Color、Material 等领域语义的定义权。

领域计算逻辑应由对应模块提供，Worker 负责在受控执行环境中运行这些逻辑。

### 2.2 Task 是调度基本单位

Worker 不直接接受任意函数调用作为长期公共接口。

Runtime 应将计算请求转化为具有明确身份、输入、执行策略、取消语义和结果契约的 Task。

### 2.3 消息协议优先

主线程与 Worker 之间必须使用版本化消息协议。

不得依赖隐式共享对象、未经定义的消息字段或不可追踪的闭包状态。

### 2.4 数据所有权明确

每个任务必须明确：

- 输入数据归属。
- 数据是否可转移。
- 是否允许共享。
- 执行期间是否可变。
- 结果数据归属。
- 任务结束后的资源释放责任。

### 2.5 并行执行必须可回退

当 Worker 不可用、初始化失败或执行环境受限时，Runtime 应能够根据任务能力回退到主线程执行，或者明确拒绝任务。

### 2.6 不以线程数量代替并行能力

Worker 数量不是性能目标。

调度器必须考虑任务耗时、数据传输、内存压力、设备能力和主线程响应性。

### 2.7 结果具有版本一致性

Worker 返回的结果必须携带任务身份和输入版本信息。

过期结果不得覆盖更新版本的 Runtime 或 Scene 状态。

---

## 3. Worker 架构定位

### 3.1 总体架构

```text
GenerativeArtInstance
        |
        v
Runtime
        |
        +--------------------------+
        |                          |
        v                          v
Semantic Pipeline            Render Graph
        |                          |
        v                          v
Execution Planner            Renderer Manager
        |                          |
        v                          v
Task Scheduler              Renderer Backend
        |
        v
Worker Manager
        |
        +--------------------------+
        |             |            |
        v             v            v
Worker Pool       Main Thread   Offscreen Worker
        |             |            |
        v             v            v
Worker Runtime   Sync Executor  Worker Renderer
        |
        v
Task Executor Registry
        |
        v
Domain Computation Modules
```

### 3.2 核心组件

| 组件 | 职责 |
|---|---|
| Worker Manager | 管理 Worker 实例和生命周期 |
| Worker Pool | 管理可复用 Worker 资源 |
| Task Scheduler | 决定任务执行顺序和目标环境 |
| Task Registry | 管理任务定义和执行器 |
| Task Executor | 执行具体任务 |
| Worker Runtime | Worker 侧运行时环境 |
| Message Transport | 处理消息传输 |
| Execution Context | 提供任务运行上下文 |
| Result Processor | 校验和处理任务结果 |
| Cancellation Manager | 管理取消和超时 |
| Worker Diagnostics | 提供执行观测数据 |

### 3.3 主线程 Runtime 职责

主线程 Runtime 负责：

- 接收公共 API 请求。
- 生成 Task。
- 管理 Task 生命周期。
- 决定执行策略。
- 分配 Worker。
- 传输任务数据。
- 处理取消和超时。
- 校验结果版本。
- 更新 Runtime 状态。
- 发布 Runtime Event。
- 处理 Worker 故障和恢复。

主线程 Runtime 不应承担 Worker 内部计算的具体执行细节。

### 3.4 Worker Runtime 职责

Worker Runtime 负责：

- 接收并验证任务消息。
- 初始化任务执行上下文。
- 解析 Task Type。
- 调用注册的 Task Executor。
- 执行计算。
- 处理协作式取消。
- 返回结果或结构化错误。
- 清理任务级资源。
- 发送执行指标。

Worker Runtime 不应直接修改主线程 Runtime 的内部状态。

### 3.5 Offscreen Worker 职责

Offscreen Worker 是可选的专用执行形态，负责在 Worker 环境中使用 OffscreenCanvas 执行渲染任务。

它与通用计算 Worker 的区别在于：

- 通用 Worker 负责计算。
- Offscreen Worker 可以持有 Canvas 和渲染资源。
- Offscreen Worker 可能拥有独立 Renderer 生命周期。
- Offscreen Worker 的输出可能直接交付到可呈现表面。

Offscreen Worker 不应被视为所有 Worker 的默认类型。

---

## 4. Worker 类型与适用边界

### 4.1 Dedicated Worker

默认 Worker 类型。

适用于：

- 几何生成。
- 图案生成。
- 布局计算。
- 复杂路径计算。
- 色彩批量计算。
- 数据转换。
- 大规模场景预处理。
- 图像像素处理。

每个 Dedicated Worker 具有独立消息通道和执行上下文。

### 4.2 Shared Worker

作为可选扩展能力。

适用于多个页面或执行上下文共享同一计算服务的场景。

初始版本不要求实现 Shared Worker。

使用时必须处理：

- 多端口连接。
- 客户端隔离。
- 生命周期管理。
- 任务归属。
- 客户端断开。
- 跨页面资源竞争。

### 4.3 OffscreenCanvas Worker

适用于：

- 离屏 Canvas2D 渲染。
- 离屏图像处理。
- 部分 WebGL 渲染场景。
- 支持条件满足时的 Worker 渲染。

WebGPU 与 Worker 的组合必须根据实际浏览器 API 和设备能力检测决定，不得假设所有环境均可用。

### 4.4 主线程执行

以下任务默认可以留在主线程：

- 极短计算。
- 轻量状态更新。
- UI 交互响应。
- DOM 操作。
- Runtime API 参数验证。
- 需要访问 DOM 的操作。
- 小型场景的低成本计算。

是否转移至 Worker 应由 Execution Planner 决定。

### 4.5 不支持的执行模式

初始架构不要求：

- 任意闭包序列化。
- 任意函数动态注入 Worker。
- 跨 Worker 共享任意可变对象。
- 无限制创建 Worker。
- 无边界的任务递归派发。

---

## 5. Task Domain Model

### 5.1 Task 定义

Task 是 Runtime 可管理的最小执行单元。

每个 Task 必须具有：

- 唯一 Task ID。
- Task Type。
- 输入数据引用或载荷。
- 输入版本。
- 执行策略。
- 优先级。
- 取消语义。
- 超时策略。
- 结果契约。
- 诊断上下文。

### 5.2 Task 基础接口

```ts
type TaskId = string;

type TaskType =
  | "geometry.generate"
  | "pattern.generate"
  | "layout.compute"
  | "motion.evaluate"
  | "color.resolve"
  | "material.prepare"
  | "scene.compile"
  | "image.process"
  | "render.prepare"
  | "custom";

interface TaskDescriptor<TInput = unknown> {
  id: TaskId;

  type: TaskType;

  input: TInput;

  inputVersion: string;

  priority: TaskPriority;

  execution: TaskExecutionPolicy;

  timeoutMs?: number;

  retryPolicy?: TaskRetryPolicy;

  metadata?: Record<string, unknown>;
}
```

### 5.3 Task Priority

```ts
type TaskPriority =
  | "critical"
  | "high"
  | "normal"
  | "low"
  | "background";
```

优先级仅影响调度顺序，不保证实际完成时间。

建议语义：

| 优先级 | 典型用途 |
|---|---|
| critical | 当前交互必需的关键任务 |
| high | 当前 Frame 依赖任务 |
| normal | 普通场景计算 |
| low | 非紧急预计算 |
| background | 缓存预热和后台分析 |

调度器必须防止低优先级任务永久饥饿。

### 5.4 Task Identity

Task ID 必须在 Runtime 范围内唯一。

对于需要跨 Runtime 或跨进程追踪的任务，可增加全局 Correlation ID。

Task ID 不应使用数组索引或可复用的短期序号作为唯一标识。

### 5.5 Task Input

Task Input 必须满足：

- 可被消息协议表达。
- 具有明确的数据结构。
- 不依赖主线程闭包。
- 不包含不可传输的运行时对象。
- 能够进行输入版本校验。
- 能够被验证和限制大小。

大数据输入优先采用 Transferable、SharedArrayBuffer（具备条件时）或受控资源引用。

### 5.6 Task Result

```ts
interface TaskResult<TOutput = unknown> {
  taskId: TaskId;

  status: "succeeded" | "failed" | "cancelled";

  output?: TOutput;

  inputVersion: string;

  executionInfo: TaskExecutionInfo;

  error?: TaskError;
}
```

Task Result 必须与原始 Task 对应。

不得仅依赖 Worker 消息到达顺序匹配任务结果。

---

## 6. Task Lifecycle

### 6.1 生命周期状态

```text
created
   |
   v
queued
   |
   v
scheduled
   |
   v
dispatched
   |
   v
running
   |
   +------------------+
   |         |        |
   v         v        v
succeeded  failed  cancelling
                      |
                      v
                  cancelled
```

额外状态：

- `timed-out`
- `rejected`
- `superseded`
- `worker-lost`

### 6.2 状态语义

| 状态 | 含义 |
|---|---|
| created | Task 已创建 |
| queued | 已进入调度队列 |
| scheduled | 已确定执行目标 |
| dispatched | 已发送至执行环境 |
| running | Executor 已开始执行 |
| cancelling | 已请求取消 |
| succeeded | 成功完成 |
| failed | 执行失败 |
| cancelled | 已确认取消 |
| timed-out | 超过任务期限 |
| rejected | 调度器拒绝任务 |
| superseded | 被更新版本任务取代 |
| worker-lost | Worker 异常退出或失联 |

### 6.3 状态转换约束

1. 终态不能直接返回非终态。
2. 已完成任务不能再次执行。
3. 已取消任务不能返回成功状态。
4. 已超时任务的迟到结果必须被识别并丢弃。
5. Worker Lost 后，任务必须进入明确的失败或重试流程。
6. Superseded 任务不得覆盖更新版本的结果。

### 6.4 任务状态记录

Task Scheduler 应维护任务状态索引。

对于已经进入终态的任务，保留期限由诊断策略决定。

不要求永久保留所有 Task 的完整输入和输出。

### 6.5 幂等性

任务是否可重试必须显式声明。

可重试任务应具备幂等性，或者具有明确的重复执行处理机制。

涉及外部副作用的任务默认不得自动重试。

---

## 7. Task Execution Policy

### 7.1 执行模式

```ts
type ExecutionMode =
  | "main-thread"
  | "worker"
  | "offscreen-worker"
  | "auto";
```

### 7.2 执行策略

```ts
interface TaskExecutionPolicy {
  mode: ExecutionMode;

  allowFallback: boolean;

  preferredWorkerType?:
    | "dedicated"
    | "shared"
    | "offscreen";

  requiredCapabilities?: string[];

  estimatedCost?: TaskCostEstimate;
}
```

### 7.3 Auto 模式

Auto 模式由 Execution Planner 选择执行环境。

决策因素：

- 任务预计计算耗时。
- 输入数据大小。
- 传输成本。
- Worker 可用性。
- 当前 Worker 负载。
- 主线程压力。
- 内存预算。
- 所需 API 能力。
- 任务优先级。
- 当前 Runtime 状态。

Auto 不能简单等价于“所有任务都使用 Worker”。

### 7.4 Fallback

当 Worker 不可用时：

- 允许回退：根据任务定义转到主线程或其他执行环境。
- 不允许回退：返回明确的执行环境不可用错误。

回退前必须检查任务是否支持目标环境。

### 7.5 执行环境决策记录

每个 Task 应记录：

- 请求执行模式。
- 实际执行模式。
- 选择原因。
- 候选环境。
- 回退原因。
- 调度耗时。

该记录用于诊断和性能分析。

---

## 8. Worker Manager 与 Worker Pool

### 8.1 Worker Manager

Worker Manager 是 Worker 实例的统一管理入口。

负责：

- Worker 创建。
- Worker 初始化。
- Worker 注册。
- Worker 健康状态。
- Worker 终止。
- Worker 重建。
- Worker Pool 管理。
- Worker 故障事件。

### 8.2 Worker Instance

```ts
interface WorkerInstanceInfo {
  workerId: string;

  type: "dedicated" | "shared" | "offscreen";

  state:
    | "created"
    | "initializing"
    | "ready"
    | "busy"
    | "unhealthy"
    | "terminating"
    | "terminated";

  activeTaskCount: number;

  completedTaskCount: number;

  failedTaskCount: number;

  capabilities: string[];
}
```

### 8.3 Worker Pool

Worker Pool 管理可复用的 Dedicated Worker。

必须支持：

- 创建上限。
- 最小和最大 Worker 数量。
- 空闲 Worker 回收。
- Worker 健康检查。
- Worker 重启。
- 任务分配。
- 负载统计。

### 8.4 Pool Size

Worker Pool 大小不能固定假设为 CPU 核心数。

初始建议：

- 由配置定义最大 Worker 数量。
- 允许根据环境能力调整。
- 默认采用保守策略。
- 为主线程保留足够计算资源。
- 避免过量 Worker 引起内存和调度开销。

实际默认值应通过目标浏览器和设备基准测试确定。

### 8.5 Worker 淘汰

Worker 满足以下条件时可以进入回收流程：

- 长时间空闲。
- 执行异常。
- 内部状态不一致。
- 达到资源上限。
- Runtime 正在销毁。

存在运行中任务时，必须先执行明确的取消、等待或故障终止策略。

---

## 9. Worker Message Protocol

### 9.1 协议目标

主线程与 Worker 之间的通信必须具备：

- 版本化。
- 可验证。
- 可追踪。
- 可扩展。
- 可错误处理。
- 可取消。
- 可诊断。

### 9.2 消息 Envelope

```ts
interface WorkerMessage<TPayload = unknown> {
  protocol: "GAQ-WORKER";

  protocolVersion: 1;

  messageId: string;

  correlationId: string;

  workerId?: string;

  taskId?: TaskId;

  type: WorkerMessageType;

  timestamp: number;

  payload?: TPayload;
}
```

### 9.3 消息类型

```ts
type WorkerMessageType =
  | "worker.initialize"
  | "worker.ready"
  | "worker.shutdown"
  | "worker.heartbeat"
  | "task.submit"
  | "task.accepted"
  | "task.started"
  | "task.progress"
  | "task.cancel"
  | "task.succeeded"
  | "task.failed"
  | "task.cancelled"
  | "worker.error";
```

### 9.4 协议版本

协议版本必须明确管理。

Worker 与主线程协议不兼容时，应在初始化阶段失败，不得带着未知消息继续运行。

### 9.5 消息验证

消息进入 Worker Runtime 后必须验证：

- Protocol Identifier。
- Protocol Version。
- Message Type。
- Task ID。
- Payload Schema。
- 数据长度。
- 必需字段。
- 资源引用有效性。

### 9.6 消息顺序

不得假设跨多个 Worker 的消息具有全局顺序。

同一 Task 的状态转换必须依据 Task ID 和状态机校验。

### 9.7 Heartbeat

Heartbeat 用于诊断 Worker 健康状态。

它不能单独证明 Worker 正在正常执行计算。

健康判断应结合：

- 最近消息时间。
- 当前任务状态。
- 任务执行期限。
- Worker 初始化状态。
- 是否存在可观察的执行进展。

---

## 10. 数据传输与内存所有权

### 10.1 传输模式

支持三类数据传输：

| 模式 | 说明 | 适用场景 |
|---|---|---|
| Structured Clone | 结构化复制 | 普通对象和小型数据 |
| Transferable | 转移所有权 | ArrayBuffer、ImageBitmap 等 |
| Shared Memory | 多执行环境共享内存 | 满足隔离条件时的大型数据 |

### 10.2 Structured Clone

适合：

- 小型 Task Descriptor。
- 配置快照。
- 普通结果对象。
- 结构化诊断信息。

不适合大量重复传输大型几何数组。

### 10.3 Transferable

适合：

- 大型 ArrayBuffer。
- ImageBitmap。
- 可转移的渲染资源。
- 批量像素数据。

转移后，发送方不得继续使用已经失去所有权的 Buffer。

### 10.4 SharedArrayBuffer

SharedArrayBuffer 仅在浏览器满足安全隔离条件和运行环境要求时使用。

使用时必须明确：

- 内存布局。
- 对齐规则。
- 原子操作。
- 写入方和读取方。
- 同步机制。
- 生命周期。
- 内存上限。

不得将 SharedArrayBuffer 作为默认数据传输方式。

### 10.5 数据所有权模型

每个数据对象必须属于以下一种明确模式：

- Owned：单一执行环境拥有。
- Transferred：所有权已转移。
- Shared Read-only：多个环境只读共享。
- Shared Mutable：通过明确同步协议共享可变数据。
- Referenced：通过资源 ID 引用。

Shared Mutable 必须经过专项设计和审查。

### 10.6 数据传输优化

建议：

- 优先批量提交任务。
- 避免重复序列化相同数据。
- 使用不可变快照。
- 通过资源 ID 复用已传输数据。
- 减少小任务跨线程通信。
- 记录传输字节数和传输耗时。

---

## 11. Execution Context

### 11.1 定义

Execution Context 是 Task 执行期间的受控上下文。

它不是完整 Runtime 的复制品。

### 11.2 接口

```ts
interface TaskExecutionContext {
  taskId: TaskId;

  runtimeId: string;

  inputVersion: string;

  signal: AbortSignal;

  seed?: number;

  startedAt: number;

  reportProgress(
    progress: TaskProgress
  ): void;

  checkCancelled(): void;

  allocateResource<T>(
    factory: () => T
  ): T;

  releaseResource(
    resource: unknown
  ): void;
}
```

该接口为逻辑契约。不同执行环境可以使用适合自身的内部实现。

### 11.3 上下文隔离

不同 Task 之间不得共享隐式可变上下文。

任务级缓存必须有明确的作用域。

Runtime 级共享缓存必须由独立 Resource Manager 管理。

### 11.4 Seed

生成式计算必须支持显式随机种子。

同一输入、同一算法版本、同一 Seed 和相同数值执行规则下，应尽可能获得可重复结果。

跨硬件浮点运算不承诺绝对逐位一致。

### 11.5 进度报告

Progress 必须满足：

- 不要求每个内部循环都发送消息。
- 避免高频消息造成主线程拥塞。
- 能够表达阶段和进度。
- 不能替代最终 Task Result。
- 取消后不再发送有效进度更新。

---

## 12. Task Cancellation

### 12.1 取消原则

Worker Task 使用协作式取消作为默认机制。

主线程发送取消请求后，Worker 应在安全检查点检测取消状态。

### 12.2 取消协议

```text
Main Thread
    |
    | task.cancel
    v
Worker Runtime
    |
    v
Cancellation Checkpoint
    |
    +----> cancelled
    |
    +----> continue until next checkpoint
```

### 12.3 取消检查点

适用于：

- 大型几何生成循环。
- Pattern 迭代。
- Layout 搜索。
- 大规模数组转换。
- 图像处理。
- 批量资源准备。

检查频率应在响应性和执行开销之间取得平衡。

### 12.4 取消结果

取消后必须返回：

- Task ID。
- 取消状态。
- 取消时间。
- 已完成阶段。
- 已释放资源信息（适用时）。

### 12.5 强制终止

Worker.terminate() 属于最后手段。

强制终止可能导致：

- 任务没有正常清理。
- 资源释放回调无法执行。
- 任务无法返回最终结果。
- Worker 内部状态丢失。

强制终止后，Manager 必须回收相关资源，并将未完成任务标记为 Worker Lost 或其他明确失败状态。

---

## 13. Timeout 与 Retry

### 13.1 Timeout

每个 Task 可以具有独立 Timeout。

Timeout 不等于自动终止底层计算。

超过期限后：

1. 标记任务超时。
2. 发出取消请求。
3. 等待协作式取消。
4. 在宽限期后根据策略终止 Worker。
5. 清理相关资源。
6. 返回 Timeout 结果。

### 13.2 Timeout 分类

- Queue Timeout：排队时间超过限制。
- Initialization Timeout：Worker 初始化超时。
- Execution Timeout：执行超时。
- Response Timeout：结果返回超时。
- Recovery Timeout：Worker 恢复超时。

### 13.3 Retry Policy

```ts
interface TaskRetryPolicy {
  maxAttempts: number;

  retryableErrors: string[];

  backoff:
    | "fixed"
    | "exponential";

  initialDelayMs: number;

  maxDelayMs: number;
}
```

### 13.4 重试条件

只有满足以下条件时才允许自动重试：

- 任务具有明确的幂等性。
- 错误属于可重试类型。
- 输入数据仍然有效。
- 输入版本没有过期。
- 资源预算允许重试。
- 未超过最大尝试次数。

### 13.5 重试禁止条件

默认禁止自动重试：

- 用户主动取消。
- 参数校验失败。
- 不支持的 Task Type。
- 权限或安全限制失败。
- 输入版本已失效。
- 任务存在未处理副作用。

---

## 14. Task Scheduler

### 14.1 职责

Task Scheduler 负责：

- 接收任务。
- 验证任务。
- 建立队列。
- 计算优先级。
- 选择执行环境。
- 分配 Worker。
- 控制并发。
- 处理背压。
- 取消和超时。
- 处理结果。
- 记录调度指标。

### 14.2 队列模型

建议支持：

- Critical Queue。
- Interactive Queue。
- Normal Queue。
- Background Queue。

队列数量不要求与 Task Priority 一一对应。

调度器可以采用统一优先级队列，但必须实现优先级公平性策略。

### 14.3 调度策略

初始支持：

- Priority Scheduling。
- FIFO。
- Least Loaded Worker。
- Cost-aware Scheduling。
- Deadline-aware Scheduling（可选）。

### 14.4 Worker 分配

Worker 选择至少考虑：

- Worker 是否 Ready。
- 当前活动任务数量。
- Worker 能力。
- Task 所需能力。
- 数据是否已存在于该 Worker。
- 当前资源使用。
- Worker 故障状态。

### 14.5 背压

当系统无法及时执行新任务时，必须限制任务积压。

支持策略：

- Reject。
- Queue。
- Coalesce。
- Replace Older。
- Defer Background。

策略必须根据 Task Type 配置。

### 14.6 任务合并

对于具有相同逻辑目标且只需要最新结果的任务，可以启用 Coalescing。

例如：

- 连续 Layout 更新。
- 连续 Motion State 评估。
- 连续 Scene Preview 计算。

任务合并必须具有明确的输入版本和结果语义。

不得合并具有独立副作用的任务。

### 14.7 公平性

高优先级任务不得导致所有低优先级任务永久无法执行。

可采用：

- Aging。
- 配额。
- 时间片。
- 队列权重。

具体策略应由后续性能基准决定。

---

## 15. Semantic Pipeline 集成

### 15.1 集成原则

Semantic Pipeline 负责描述计算阶段和依赖关系。

Task Scheduler 负责决定具体执行环境。

不得让 Geometry、Pattern 或其他领域模块直接创建和管理 Worker。

### 15.2 Pipeline Task Mapping

建议映射：

| Pipeline 阶段 | Worker 适用性 |
|---|---|
| Geometry Generation | 高 |
| Pattern Generation | 高 |
| Layout Computation | 高 |
| Motion Evaluation | 中 |
| Color Resolution | 中 |
| Material Preparation | 中 |
| Scene Compilation | 中 |
| Render Graph Execution | 视后端而定 |

是否使用 Worker 必须结合输入规模和任务成本判断。

### 15.3 Task Dependency

Pipeline 中存在依赖关系时，应建立 Task Dependency。

```ts
interface TaskDependency {
  taskId: TaskId;

  dependsOn: TaskId;

  relation:
    | "required"
    | "optional";
}
```

依赖任务失败时：

- Required Dependency：阻止后续任务执行。
- Optional Dependency：允许按明确的降级规则继续。

### 15.4 DAG 执行

Task Scheduler 可以执行 Pipeline DAG 中互不依赖的任务。

必须避免：

- 重复执行同一节点。
- 循环依赖。
- 过度并发。
- 结果版本混合。
- 依赖失败后继续提交无效任务。

### 15.5 增量计算

Worker Task 必须支持输入版本标识。

当 Scene Snapshot 或 Semantic Input 发生变化时：

- 旧任务可以继续执行，但结果应被标记为过期。
- 可取消的旧任务应优先取消。
- 新任务必须使用最新输入版本。
- 旧结果不得覆盖新结果。

### 15.6 Pipeline Result Commit

Worker 只负责生成结果。

结果提交由主线程 Runtime 或受控的 Result Processor 完成。

提交前必须校验：

- Runtime ID。
- Task ID。
- Input Version。
- Scene Revision。
- Pipeline Generation。
- Task 是否已取消或过期。

---

## 16. Worker 与 Render Graph、Renderer 的边界

### 16.1 Render Graph

Render Graph 的逻辑构建和分析可以在 Worker 中执行。

Worker 返回 Graph IR 或受控的编译结果。

Graph IR 必须满足对应版本的结构契约。

### 16.2 Renderer Backend

Renderer Backend 的执行位置由其能力和环境决定。

可能存在：

- 主线程 Renderer。
- Offscreen Worker Renderer。
- GPU 命令提交。
- Worker 内部 CPU 预处理。

不得把 GPU 执行和 Worker 执行视为同一概念。

### 16.3 OffscreenCanvas

OffscreenCanvas 可用于将渲染表面转移至 Worker。

必须验证：

- 浏览器支持。
- Canvas Transfer 能力。
- Renderer 后端支持。
- 输出目标兼容性。
- 生命周期管理。
- 恢复策略。

### 16.4 所有权约束

Canvas 一旦通过 Transfer Control 转移，其控制权必须遵守浏览器 API 的所有权规则。

主线程不得假定仍可直接操作已经转移控制权的 Canvas。

### 16.5 Renderer 与 Task Scheduler 解耦

Task Scheduler 不应直接操作 WebGL 或 WebGPU 的内部对象。

Renderer Manager 负责后端管理，Worker Manager 负责执行环境管理。

两者通过明确的执行契约协作。

---

## 17. 错误模型

### 17.1 错误分类

| 错误类别 | 说明 |
|---|---|
| TASK_VALIDATION | Task 输入无效 |
| TASK_EXECUTION | Executor 执行失败 |
| TASK_TIMEOUT | 超时 |
| TASK_CANCELLED | 取消 |
| TASK_DEPENDENCY | 依赖失败 |
| WORKER_INIT | Worker 初始化失败 |
| WORKER_LOST | Worker 意外退出 |
| WORKER_PROTOCOL | 消息协议异常 |
| WORKER_RESOURCE | 资源不足 |
| WORKER_TRANSPORT | 消息传输失败 |
| WORKER_RECOVERY | Worker 恢复失败 |

### 17.2 错误码

采用 `GAE-WRK-{NUMBER}` 格式。

| 错误码 | 含义 |
|---|---|
| GAE-WRK-001 | Worker 不可用 |
| GAE-WRK-002 | Worker 初始化失败 |
| GAE-WRK-003 | Worker 协议不兼容 |
| GAE-WRK-004 | Task 参数无效 |
| GAE-WRK-005 | Task Type 不支持 |
| GAE-WRK-006 | Task 执行失败 |
| GAE-WRK-007 | Task 超时 |
| GAE-WRK-008 | Task 已取消 |
| GAE-WRK-009 | Worker 意外终止 |
| GAE-WRK-010 | 消息传输失败 |
| GAE-WRK-011 | 数据传输失败 |
| GAE-WRK-012 | 资源预算超限 |
| GAE-WRK-013 | Task 依赖失败 |
| GAE-WRK-014 | Task 结果过期 |
| GAE-WRK-015 | Worker 恢复失败 |
| GAE-WRK-016 | Task 队列已满 |
| GAE-WRK-017 | 不支持所需执行能力 |
| GAE-WRK-018 | 任务重试次数耗尽 |

### 17.3 错误传播

Worker 错误应转化为统一 Runtime Error。

不得直接将不可序列化的原生 Error 对象作为唯一错误载荷。

结构化错误至少包含：

- Code。
- Message。
- Task ID。
- Worker ID。
- Phase。
- Recoverability。
- Cause Summary。

### 17.4 恢复策略

| 错误 | 默认处理 |
|---|---|
| 输入无效 | 拒绝任务 |
| 协议不兼容 | 终止 Worker |
| 执行失败 | 根据任务策略决定重试 |
| 超时 | 取消并按策略清理 |
| Worker Lost | 回收 Worker，处理未完成任务 |
| 队列满 | 背压或拒绝 |
| 资源不足 | 降低并发或拒绝 |
| 结果过期 | 丢弃结果 |

---

## 18. Worker Diagnostics

### 18.1 核心指标

至少采集：

- Worker Count。
- Worker Ready Count。
- Worker Busy Count。
- Active Task Count。
- Queued Task Count。
- Task Success Count。
- Task Failure Count。
- Task Cancel Count。
- Task Timeout Count。
- Worker Restart Count。
- Worker Initialization Duration。
- Queue Wait Duration。
- Task Execution Duration。
- Message Transfer Duration。
- Input Bytes。
- Output Bytes。

### 18.2 Task Trace

Task Trace 应能够关联：

```text
Task Created
    |
Task Queued
    |
Task Scheduled
    |
Worker Selected
    |
Input Transferred
    |
Task Started
    |
Task Executed
    |
Result Transferred
    |
Result Validated
    |
Task Committed
```

### 18.3 性能分解

Task 总耗时应能够区分：

\[
T_{total} =
T_{queue} +
T_{dispatch} +
T_{transfer-in} +
T_{execution} +
T_{transfer-out} +
T_{commit}
\]

各阶段时间应尽可能独立采集。

不能将 Worker Task 的总耗时简单等同于计算耗时。

### 18.4 诊断数据限制

诊断系统不得无限保留：

- Task Input。
- Task Output。
- 原始消息。
- 大型 Buffer。
- 高频 Progress。

默认只保留结构化摘要和必要的错误上下文。

---

## 19. 安全与隔离

### 19.1 输入边界

Worker 必须验证外部 Task Input。

不得信任任意调用者传入的消息结构。

### 19.2 资源限制

每个 Worker 和 Task 应具有明确的资源预算：

- 最大输入字节数。
- 最大输出字节数。
- 最大执行时间。
- 最大活动任务数。
- 最大临时资源数量。
- 最大内存使用估计。

### 19.3 Worker 隔离

Worker 不得通过隐式全局状态共享不同 Runtime 的任务数据。

多实例运行时必须保证任务归属和结果隔离。

### 19.4 代码加载

Worker 脚本应由受控构建和发布流程生成。

不得将任意用户输入直接作为可执行代码注入 Worker。

### 19.5 Shared Memory 安全

SharedArrayBuffer 的使用必须满足浏览器安全隔离要求。

不得在不具备正确同步协议的情况下共享可变内存。

---

## 20. TypeScript API 设计

### 20.1 Worker Manager

```ts
interface WorkerManager {
  initialize(
    options?: WorkerManagerOptions
  ): Promise<void>;

  submit<TInput, TOutput>(
    task: TaskDescriptor<TInput>
  ): Promise<TaskResult<TOutput>>;

  cancel(
    taskId: TaskId
  ): Promise<void>;

  getWorkerStatus(): WorkerInstanceInfo[];

  getTaskStatus(
    taskId: TaskId
  ): TaskStatus | undefined;

  dispose(): Promise<void>;
}
```

### 20.2 Worker Manager Options

```ts
interface WorkerManagerOptions {
  enabled: boolean;

  maxWorkers: number;

  minWorkers?: number;

  idleTimeoutMs?: number;

  initializationTimeoutMs?: number;

  defaultTaskTimeoutMs?: number;

  allowMainThreadFallback: boolean;

  maxQueuedTasks?: number;
}
```

### 20.3 Task Executor

```ts
interface TaskExecutor<
  TInput = unknown,
  TOutput = unknown
> {
  type: TaskType;

  execute(
    input: TInput,
    context: TaskExecutionContext
  ): Promise<TOutput> | TOutput;
}
```

### 20.4 Executor Registry

```ts
interface TaskExecutorRegistry {
  register(
    executor: TaskExecutor
  ): void;

  unregister(
    type: TaskType
  ): void;

  resolve(
    type: TaskType
  ): TaskExecutor | undefined;

  has(
    type: TaskType
  ): boolean;
}
```

### 20.5 API 设计约束

1. 公共 API 不暴露原生 Worker 内部实例作为业务依赖。
2. Task ID 由 Runtime 或 Scheduler 管理。
3. 取消 API 必须具有明确的完成语义。
4. dispose 必须处理未完成任务。
5. Executor 必须声明 Task Type。
6. 未注册 Task Type 必须返回结构化错误。
7. 不允许通过任意函数闭包作为跨线程 Task 定义。

以上接口为逻辑契约，最终实现应与现有公共 API 和 TypeScript 类型体系保持兼容。

---

## 21. 测试要求

### 21.1 Unit Tests

覆盖：

- Task Descriptor Validation。
- Task State Transition。
- Priority Ordering。
- Retry Policy。
- Timeout Calculation。
- Task Dependency。
- Result Version Validation。
- Error Mapping。
- Execution Policy Resolution。

### 21.2 Worker Integration Tests

覆盖：

- Worker 初始化。
- Task 提交。
- Task 执行。
- Task 返回。
- Task 取消。
- Task 超时。
- Worker 终止。
- Worker 重建。
- Worker Pool 调度。

### 21.3 Message Protocol Tests

覆盖：

- 协议版本。
- 消息类型。
- 无效消息。
- 缺失字段。
- 重复消息。
- 迟到结果。
- 消息乱序。
- 不兼容版本。
- 大型 Payload。

### 21.4 Data Transfer Tests

覆盖：

- Structured Clone。
- ArrayBuffer Transfer。
- ImageBitmap Transfer。
- Transfer 后所有权变化。
- SharedArrayBuffer 条件检测。
- 大型数据传输。
- 数据传输失败。

### 21.5 Cancellation Tests

覆盖：

- 排队前取消。
- 排队中取消。
- 执行中取消。
- 已完成任务取消。
- 重复取消。
- 取消与超时竞争。
- Worker Lost 时取消。

### 21.6 Pipeline Integration Tests

覆盖：

- Geometry Worker Task。
- Pattern Worker Task。
- Layout Worker Task。
- 多阶段依赖。
- DAG 并行。
- 增量更新。
- 旧结果丢弃。
- Pipeline 取消。

### 21.7 Performance Tests

覆盖：

- Main Thread 与 Worker 对比。
- 小任务调度开销。
- 大任务传输开销。
- Worker Pool 不同规模。
- 并发压力。
- 高优先级任务延迟。
- 主线程响应性。
- 长时间运行。

测试应记录真实环境和结果，不得预设 Worker 一定比主线程快。

---

## 22. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WEX-001 | 建立统一 Worker Execution Architecture | P0 |
| WEX-002 | 明确主线程 Runtime 与 Worker Runtime 边界 | P0 |
| WEX-003 | 建立统一 Task Domain Model | P0 |
| WEX-004 | Task 具有稳定唯一身份 | P0 |
| WEX-005 | Task Lifecycle 状态转换完整 | P0 |
| WEX-006 | Task Result 能关联输入版本 | P0 |
| WEX-007 | 建立统一 Worker Message Protocol | P0 |
| WEX-008 | 消息协议具有版本控制 | P0 |
| WEX-009 | Worker Manager 能管理 Worker 生命周期 | P0 |
| WEX-010 | Worker Pool 具有并发上限 | P0 |
| WEX-011 | 支持 Main Thread 与 Worker 执行策略 | P0 |
| WEX-012 | Auto 模式能够依据任务条件选择执行环境 | P1 |
| WEX-013 | 支持 Worker 不可用时的明确回退策略 | P0 |
| WEX-014 | 数据传输模式和所有权明确 | P0 |
| WEX-015 | Task Execution Context 具备隔离机制 | P0 |
| WEX-016 | 支持协作式 Task Cancellation | P0 |
| WEX-017 | 支持 Task Timeout | P0 |
| WEX-018 | Retry 具有幂等性和错误类型约束 | P0 |
| WEX-019 | Task Scheduler 支持优先级调度 | P0 |
| WEX-020 | Task Scheduler 具有背压机制 | P0 |
| WEX-021 | 支持 Pipeline DAG 任务映射 | P1 |
| WEX-022 | 过期 Task Result 不得提交 | P0 |
| WEX-023 | 支持 Worker Lost 处理 | P0 |
| WEX-024 | Worker 资源能够可靠回收 | P0 |
| WEX-025 | Worker Diagnostics 具备核心指标 | P1 |
| WEX-026 | Task Trace 能够追踪完整执行阶段 | P1 |
| WEX-027 | Worker 与 Renderer 生命周期边界明确 | P0 |
| WEX-028 | OffscreenCanvas Worker 能力经过独立协商 | P1 |
| WEX-029 | Worker 多实例任务具有隔离性 | P0 |
| WEX-030 | Worker 核心流程具备自动化测试 | P0 |

---

## 23. 分阶段实施计划

### Phase 1：Task Model Foundation

交付：

- Task Descriptor。
- Task Result。
- Task Lifecycle。
- Task State Manager。
- Task Executor Interface。
- Task Executor Registry。

验收：主线程能够以统一 Task 模型管理本地执行任务。

### Phase 2：Worker Runtime

交付：

- Worker Bootstrap。
- Worker Runtime。
- Message Protocol。
- Message Validation。
- Worker Manager。
- 基础 Worker 实例管理。

验收：能够提交任务到 Dedicated Worker 并获得结构化结果。

### Phase 3：Task Scheduler

交付：

- Worker Pool。
- Priority Scheduling。
- Worker Allocation。
- Queue Management。
- Backpressure。
- Main Thread Fallback。

验收：能够管理多个 Worker 和并发任务。

### Phase 4：Cancellation and Recovery

交付：

- Cancellation Protocol。
- Timeout Manager。
- Retry Policy。
- Worker Lost Handler。
- Worker Recovery。
- Resource Cleanup。

验收：异常任务和 Worker 故障不会破坏 Runtime 状态一致性。

### Phase 5：Pipeline Integration

交付：

- Semantic Pipeline Task Mapping。
- Dependency Scheduler。
- Version Validation。
- Incremental Task Execution。
- Result Processor。

验收：Geometry、Pattern、Layout 等计算阶段能够按需进入 Worker 执行。

### Phase 6：Performance and Diagnostics

交付：

- Worker Metrics。
- Task Trace。
- Transfer Metrics。
- Scheduling Metrics。
- Worker Pool Benchmark。
- 自适应调度实验。

验收：能够量化 Worker 的实际收益，并根据数据调整调度策略。

---

## 24. 禁止事项

1. 禁止将 Worker 当作任意函数执行容器。
2. 禁止领域模块直接创建和销毁 Worker。
3. 禁止通过闭包序列化实现跨线程调用。
4. 禁止无限创建 Worker。
5. 禁止不设上限地积压任务。
6. 禁止忽略任务输入和输出的数据所有权。
7. 禁止将 Worker 消息到达顺序视为任务执行顺序。
8. 禁止允许旧版本结果覆盖新版本状态。
9. 禁止在不具备幂等性时自动重试任务。
10. 禁止把超时简单等同于 Worker 已停止执行。
11. 禁止把强制终止作为默认取消机制。
12. 禁止让 Worker 直接修改主线程 Runtime 内部状态。
13. 禁止将 GPU 执行和 Worker 执行混为一谈。
14. 禁止默认假设 OffscreenCanvas 或 WebGPU Worker 能力存在。
15. 禁止在没有基准数据时宣称 Worker 一定提高性能。
16. 禁止跨 Runtime 隐式共享可变任务上下文。
17. 禁止忽略 Worker 销毁时的未完成任务。
18. 禁止将不可序列化的原生错误对象作为唯一错误信息。
19. 禁止使用不受控的用户输入动态构造 Worker 执行代码。
20. 禁止以 Worker 数量作为并行计算质量的唯一指标。

---

## 25. 架构决策记录

### ADR-WEX-001：Task 是统一执行单位

**决策**：Runtime 将并行计算请求统一建模为 Task。

**理由**：使任务具有可调度、可取消、可观测和可恢复的统一生命周期。

### ADR-WEX-002：Worker 属于 Runtime 基础设施

**决策**：Worker Manager 和 Task Scheduler 由 Runtime 管理，领域层不直接管理 Worker。

**理由**：避免领域逻辑与浏览器线程机制耦合。

### ADR-WEX-003：Dedicated Worker 作为初始默认类型

**决策**：初始实现优先使用 Dedicated Worker，Shared Worker 作为可选扩展。

**理由**：Dedicated Worker 的任务归属和生命周期边界更清晰。

### ADR-WEX-004：协作式取消作为默认机制

**决策**：Task 默认通过 Cancellation Token 和检查点实现取消。

**理由**：允许 Executor 在可控边界释放资源。

### ADR-WEX-005：主线程回退必须显式声明

**决策**：Task 必须声明是否允许回退到主线程。

**理由**：避免不支持的执行环境被静默替换。

### ADR-WEX-006：结果版本校验

**决策**：所有异步 Task Result 在提交前必须进行输入版本校验。

**理由**：防止异步执行结果破坏 Runtime 和 Scene 的一致性。

### ADR-WEX-007：OffscreenCanvas 独立管理

**决策**：OffscreenCanvas Worker 是专用执行能力，不与通用计算 Worker 混为一体。

**理由**：渲染表面具有独立的资源所有权和生命周期约束。

---

## 26. 冻结建议

建议将以下原则作为 GAQ-05 系列的基础架构决策：

1. Worker 是 Runtime 执行基础设施，不是领域层。
2. Task 是统一调度和执行单位。
3. 主线程与 Worker 通过版本化消息协议通信。
4. Task 必须具备完整生命周期和稳定身份。
5. Worker Pool 必须具备并发上限和背压机制。
6. 任务取消默认采用协作式机制。
7. 自动重试必须以幂等性和错误分类为前提。
8. Task Result 必须经过输入版本校验。
9. OffscreenCanvas Worker 与通用计算 Worker 分离治理。
10. Worker 性能收益必须由真实基准测试证明。

**当前状态：Proposed，等待架构评审与实施验证。**

---

## 27. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |

**下一篇：GAQ-05-02：Worker Message Protocol 与 Serialization 规范**

重点覆盖：

- 消息 Envelope 和协议版本。
- 消息类型与状态转换。
- Schema Validation。
- Structured Clone。
- Transferable。
- SharedArrayBuffer。
- 大型数据分块传输。
- 消息顺序与重复消息。
- 协议兼容和错误处理。
- 消息传输性能与安全边界。