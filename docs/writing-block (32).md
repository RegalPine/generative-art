# GAQ-05-02：Worker Message Protocol 与 Serialization Contract 规范

- **规范编号**：GAQ-05-02
- **规范名称**：Worker Message Protocol and Serialization Contract Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：主线程 Runtime、Worker Runtime、Worker Manager、Task Scheduler、Offscreen Worker、消息传输层
- **前置规范**：GAQ-05-01 Worker Execution Architecture 与 Task Model 规范
- **关联规范**：GAQ-01 Runtime 架构、GAQ-03 Scene Model、GAQ-04 Renderer 架构

---

## 1. 规范目标

本规范定义主线程与 Worker 之间的通信协议、消息结构、序列化契约、数据传输规则和协议兼容机制。

GAQ-05-01 建立了 Worker 和 Task 的整体架构。本规范进一步解决跨执行环境通信中的具体问题：

1. 建立统一、版本化的 Worker Message Protocol。
2. 定义消息 Envelope、消息类型和消息状态。
3. 定义请求、响应、通知、取消、进度和错误消息。
4. 建立消息 Schema 和运行时验证机制。
5. 明确 Structured Clone、Transferable 和 Shared Memory 的适用边界。
6. 建立大型数据分块传输机制。
7. 定义消息顺序、重复消息、迟到消息和关联标识。
8. 建立协议兼容、版本协商和升级策略。
9. 明确 Scene Snapshot、SceneChangeSet 和 Semantic Pipeline 数据传输规则。
10. 建立消息安全、资源限制和传输诊断机制。

本规范不定义具体领域算法，也不规定某一种序列化库必须成为产品依赖。

---

## 2. 协议设计原则

### 2.1 显式契约

所有跨线程消息必须符合公开定义的消息结构。

不得将任意对象直接作为隐式通信协议。

### 2.2 协议版本化

消息协议必须具有明确版本。

协议字段、消息类型、数据编码和错误结构的变更必须纳入版本治理。

### 2.3 消息与任务分离

Message 是通信单位，Task 是执行单位。

一个 Task 可以产生多条消息，例如：

- Task Accepted。
- Task Started。
- Task Progress。
- Task Succeeded。
- Task Failed。

一条消息不一定代表一个独立 Task。

### 2.4 传输与领域模型分离

领域对象不应直接依赖浏览器消息传输 API。

必须通过 Transport DTO 或 Serialization Adapter 转换为可传输结构。

### 2.5 数据所有权明确

消息中的数据必须明确采用复制、转移、共享或引用方式。

不得让发送方和接收方对数据所有权产生歧义。

### 2.6 可验证与可恢复

消息必须能够验证、追踪和分类处理。

协议异常不能直接导致 Runtime 状态失控。

### 2.7 渐进兼容

新增可选字段应尽量保持向后兼容。

破坏性变更必须通过协议版本升级或明确的能力协商完成。

---

## 3. 协议总体架构

### 3.1 分层模型

```text
Application Layer
       |
       v
Worker Communication API
       |
       v
Message Protocol
       |
       +----------------------+
       |                      |
       v                      v
Schema Validation      Protocol Negotiation
       |                      |
       +----------+-----------+
                  |
                  v
          Serialization Layer
                  |
        +---------+----------+
        |         |          |
        v         v          v
   Structured  Transferable Shared Memory
     Clone
        |         |          |
        +---------+----------+
                  |
                  v
            Transport Layer
                  |
                  v
          Worker MessagePort
```

### 3.2 协议组件

| 组件 | 职责 |
|---|---|
| Message Envelope | 定义统一消息外层结构 |
| Message Registry | 管理消息类型和处理器 |
| Schema Registry | 管理消息结构版本 |
| Protocol Negotiator | 协商协议兼容能力 |
| Serializer | 将数据转换为传输形式 |
| Deserializer | 恢复传输数据结构 |
| Transfer Manager | 管理 Transferable 所有权 |
| Chunk Manager | 管理大型数据分块传输 |
| Message Router | 根据消息类型和关联 ID 分发 |
| Message Validator | 验证消息合法性 |
| Protocol Diagnostics | 记录通信指标和协议错误 |

### 3.3 核心边界

Message Protocol 不负责：

- Task 业务逻辑。
- Geometry 或 Pattern 算法。
- Scene 事务提交。
- Renderer 后端选择。
- Runtime 配置更新。
- UI 状态管理。

这些职责属于对应领域或 Runtime 组件。

---

## 4. Message Envelope

### 4.1 标准消息结构

```ts
type ProtocolVersion = number;

type MessageId = string;

type CorrelationId = string;

interface MessageEnvelope<TPayload = unknown> {
  protocol: "GAQ-WORKER";

  protocolVersion: ProtocolVersion;

  messageId: MessageId;

  correlationId: CorrelationId;

  senderId: string;

  receiverId?: string;

  taskId?: string;

  type: WorkerMessageType;

  sequence?: number;

  timestamp: number;

  payload?: TPayload;

  metadata?: MessageMetadata;
}
```

### 4.2 字段语义

| 字段 | 必需 | 说明 |
|---|---|---|
| protocol | 是 | 协议标识 |
| protocolVersion | 是 | 协议主版本 |
| messageId | 是 | 消息唯一 ID |
| correlationId | 是 | 请求与响应关联 ID |
| senderId | 是 | 发送端标识 |
| receiverId | 否 | 目标执行端 |
| taskId | 条件必需 | 与 Task 相关的消息必须携带 |
| type | 是 | 消息类型 |
| sequence | 否 | 同一逻辑消息流中的顺序号 |
| timestamp | 是 | 消息创建时间 |
| payload | 条件必需 | 消息数据 |
| metadata | 否 | 诊断和扩展信息 |

### 4.3 Message ID

Message ID 必须在合理的系统运行范围内唯一。

不得通过复用 Task ID 代替 Message ID。

同一个 Task 的不同进度消息必须具有不同 Message ID。

### 4.4 Correlation ID

Correlation ID 用于关联一组请求与响应。

例如：

```text
task.submit
    |
    +-- task.accepted
    |
    +-- task.started
    |
    +-- task.progress
    |
    +-- task.succeeded
```

同一逻辑请求链应保持 Correlation ID 一致。

### 4.5 Timestamp

Timestamp 使用 Unix Epoch 毫秒时间戳。

时间戳用于诊断和延迟分析，不得作为跨执行环境严格排序的唯一依据。

跨线程的时间计算应考虑不同时间源和时钟精度差异。

### 4.6 Metadata

```ts
interface MessageMetadata {
  traceId?: string;

  runtimeId?: string;

  snapshotId?: string;

  configVersion?: string;

  producerVersion?: string;

  tags?: Record<string, string>;
}
```

Metadata 只能携带受控的诊断信息。

不得在其中放置大型业务对象或未经验证的任意执行代码。

---

## 5. 消息类型体系

### 5.1 消息分类

消息划分为六类：

| 分类 | 职责 |
|---|---|
| Lifecycle | Worker 初始化和销毁 |
| Task Control | Task 提交、接受、取消 |
| Task Event | 开始、进度和完成 |
| Error | 协议和执行错误 |
| Resource | 资源传输与管理 |
| Diagnostics | 心跳和诊断 |

### 5.2 Worker Lifecycle

```ts
type WorkerLifecycleMessageType =
  | "worker.initialize"
  | "worker.ready"
  | "worker.initialize.failed"
  | "worker.shutdown"
  | "worker.shutdown.ack"
  | "worker.heartbeat";
```

### 5.3 Task Control

```ts
type TaskControlMessageType =
  | "task.submit"
  | "task.accepted"
  | "task.rejected"
  | "task.cancel"
  | "task.cancel.ack";
```

### 5.4 Task Event

```ts
type TaskEventMessageType =
  | "task.started"
  | "task.progress"
  | "task.succeeded"
  | "task.failed"
  | "task.cancelled";
```

### 5.5 Resource Message

```ts
type ResourceMessageType =
  | "resource.register"
  | "resource.registered"
  | "resource.release"
  | "resource.released"
  | "resource.transfer"
  | "resource.transfer.ack"
  | "resource.chunk"
  | "resource.chunk.ack"
  | "resource.transfer.complete";
```

### 5.6 Protocol Error

```ts
type ProtocolErrorMessageType =
  | "protocol.error"
  | "protocol.unsupported"
  | "protocol.version.mismatch"
  | "protocol.schema.invalid";
```

### 5.7 类型注册

所有消息类型必须在 Message Registry 中注册。

禁止通过未注册的字符串动态执行任意消息处理器。

---

## 6. 消息 Payload 契约

### 6.1 Task Submit

```ts
interface TaskSubmitPayload {
  taskType: string;

  input: unknown;

  inputVersion: string;

  priority: string;

  executionMode: string;

  timeoutMs?: number;

  requiredCapabilities?: string[];
}
```

要求：

- Task ID 必须存在于 Envelope。
- 输入必须通过 Task Type 对应的 Schema 验证。
- 输入版本必须可识别。
- 执行模式必须属于受支持的枚举。
- 不允许携带不可序列化的运行时实例。

### 6.2 Task Accepted

```ts
interface TaskAcceptedPayload {
  accepted: true;

  workerId: string;

  acceptedAt: number;

  queuePosition?: number;
}
```

Task Accepted 只表示 Worker 已接受任务，不代表计算已经开始。

### 6.3 Task Rejected

```ts
interface TaskRejectedPayload {
  code: string;

  message: string;

  retryable: boolean;

  reason:
    | "unsupported"
    | "overloaded"
    | "invalid"
    | "unavailable"
    | "resource-limit";
}
```

### 6.4 Task Progress

```ts
interface TaskProgressPayload {
  phase: string;

  progress?: number;

  completedUnits?: number;

  totalUnits?: number;

  message?: string;
}
```

Progress 取值约束：

\[
0 \le progress \le 1
\]

Progress 允许不连续。

不要求所有任务都能提供精确进度。

### 6.5 Task Succeeded

```ts
interface TaskSucceededPayload<TOutput = unknown> {
  output: TOutput;

  inputVersion: string;

  executionDurationMs: number;

  outputVersion?: string;
}
```

### 6.6 Task Failed

```ts
interface TaskFailedPayload {
  error: WorkerProtocolError;

  inputVersion: string;

  executionDurationMs?: number;
}
```

### 6.7 Task Cancel

```ts
interface TaskCancelPayload {
  reason:
    | "user"
    | "superseded"
    | "timeout"
    | "runtime-dispose"
    | "dependency-failed";

  requestedAt: number;
}
```

### 6.8 Payload 约束

所有 Payload 必须：

1. 有明确 Schema。
2. 有明确版本。
3. 能够被运行时验证。
4. 不依赖隐式对象原型。
5. 不包含 DOM Node。
6. 不包含任意函数。
7. 不包含循环引用，除非所选传输机制明确支持且契约允许。
8. 不包含未经管理的资源句柄。
9. 遵守大小限制。

---

## 7. Schema Registry 与消息验证

### 7.1 Schema Registry

Schema Registry 管理所有协议消息的结构定义。

```ts
interface MessageSchemaDefinition {
  messageType: string;

  protocolVersion: number;

  schemaVersion: number;

  validate(
    payload: unknown
  ): ValidationResult;
}
```

### 7.2 验证层次

消息验证分为四层：

1. Envelope Validation。
2. Protocol Version Validation。
3. Message Type Validation。
4. Payload Schema Validation。

任何一层失败，都不得继续执行对应消息处理器。

### 7.3 验证结果

```ts
interface ValidationResult {
  valid: boolean;

  issues: ValidationIssue[];
}

interface ValidationIssue {
  path: string;

  code: string;

  message: string;
}
```

### 7.4 Schema 演进

新增可选字段：

- 默认允许向后兼容。
- 接收方忽略不认识的非关键扩展字段。
- 发送方不得依赖旧版本接收方理解新字段。

新增必需字段：

- 必须通过兼容策略处理。
- 不得直接改变旧版本消息的必需字段集合。

删除字段：

- 先标记 Deprecated。
- 经过兼容周期后再移除。
- 破坏性移除必须升级协议主版本。

### 7.5 验证性能

Schema Validation 应尽量避免重复执行。

可以对已验证的不可变消息结构进行受控优化，但不得绕过协议版本和安全边界。

---

## 8. Serialization Contract

### 8.1 序列化层定位

Serialization Layer 负责将领域数据转换为可跨执行环境传输的数据表示。

```text
Domain Model
    |
    v
Transport DTO
    |
    v
Serialization Adapter
    |
    v
Transfer Representation
    |
    v
Message Transport
```

接收端执行相反过程。

### 8.2 Transport DTO

Transport DTO 必须：

- 不依赖领域对象原型。
- 不依赖私有类实例。
- 不包含函数。
- 不包含 UI 对象。
- 不包含隐式全局引用。
- 能够明确描述版本和数据类型。

### 8.3 序列化策略

初始支持：

| 策略 | 适用范围 |
|---|---|
| Structured Clone | 普通对象、数组和配置 |
| Transferable | 大型二进制数据 |
| Shared Memory | 满足安全条件时的共享计算 |
| Resource Reference | 已注册的资源对象 |
| Chunked Transfer | 超大型数据传输 |

### 8.4 禁止依赖

不得假设所有 JavaScript 对象都能被 Structured Clone。

例如：

- 函数不能作为普通结构化克隆数据传输。
- DOM Node 不属于通用 Worker 数据契约。
- 含有不受支持成员的对象可能触发 DataCloneError。
- 自定义类实例不能依赖其原型行为在另一执行环境中保持不变。

### 8.5 序列化错误

序列化失败必须转换为结构化协议错误。

不得让 DataCloneError 或其他原生异常直接导致 Task 永久停留在 Dispatched 状态。

---

## 9. Structured Clone Contract

### 9.1 适用场景

Structured Clone 是普通消息的默认传输方式。

适用于：

- Task Descriptor。
- 小型 Scene Metadata。
- 配置对象。
- 结构化计算参数。
- 小型计算结果。
- 诊断信息。

### 9.2 数据限制

必须避免：

- 无限制嵌套。
- 巨型对象图。
- 重复传输相同数据。
- 不必要的高频对象分配。
- 依赖对象原型的方法行为。

### 9.3 数据规范化

发送前应进行必要的规范化：

- 消除无效字段。
- 统一数值表示。
- 明确可选字段。
- 检查 NaN 和 Infinity 的业务语义。
- 验证数组长度。
- 验证字符串长度。
- 限制嵌套深度。

### 9.4 数值精度

几何数据中的数值必须保留其规定精度语义。

不得在未声明的情况下将 Float64Array 转换为 Float32Array。

精度降级必须由具体 Task Contract 明确声明。

---

## 10. Transferable Contract

### 10.1 适用类型

根据浏览器 API 支持情况，可以使用：

- ArrayBuffer。
- MessagePort。
- ImageBitmap。
- OffscreenCanvas。
- 其他明确支持 Transfer 的平台对象。

具体对象是否可转移，必须通过目标 API 契约和运行环境能力确定。

### 10.2 所有权转移

Transferable 的核心语义是所有权转移，而不是普通复制。

发送方在转移完成后不得继续依赖原对象内容。

### 10.3 Transfer Manager

```ts
interface TransferDescriptor {
  transferId: string;

  resourceType:
    | "array-buffer"
    | "image-bitmap"
    | "offscreen-canvas"
    | "message-port";

  byteLength?: number;

  ownership: "transferred";

  version?: string;
}
```

Transfer Manager 负责：

- 转移前检查。
- Transfer List 构造。
- 发送确认。
- 资源归属记录。
- 转移失败处理。
- 资源释放。

### 10.4 ArrayBuffer

大型几何数据可通过 ArrayBuffer 或 TypedArray 传输。

必须明确：

- 数值类型。
- 元素数量。
- 字节长度。
- 字节序约定。
- 数据版本。
- 语义解释。

例如：

```ts
interface GeometryBufferPayload {
  format: "float32";

  dimensions: 2 | 3;

  vertexCount: number;

  buffer: ArrayBuffer;

  geometryVersion: string;
}
```

### 10.5 TypedArray

TypedArray 需要明确元素类型和数据布局。

不能只传输底层 Buffer 而不定义解释方式。

### 10.6 ImageBitmap

ImageBitmap 可用于图像资源传输。

必须定义：

- 来源资源 ID。
- 图像尺寸。
- 色彩空间要求。
- Alpha 语义。
- 所有权。
- 关闭与释放责任。

### 10.7 OffscreenCanvas

OffscreenCanvas 转移必须遵守浏览器的控制权转移规则。

传输后应由接收端负责其渲染操作和相关生命周期。

不能将已经转移控制权的 Canvas 再当作普通共享 Canvas 使用。

### 10.8 MessagePort

MessagePort 用于建立独立通信通道。

使用时必须定义：

- 通道创建方。
- 通道接收方。
- 关闭责任。
- 消息协议。
- 端口失效处理。

---

## 11. Shared Memory Contract

### 11.1 定位

SharedArrayBuffer 是可选的高性能共享内存机制。

它不是默认协议基础设施。

### 11.2 启用条件

必须满足目标浏览器对跨源隔离和相关 API 的要求。

运行时应检测实际能力，而不是只检测 SharedArrayBuffer 是否存在。

### 11.3 内存布局

共享内存必须具有明确布局。

建议将控制区与数据区分离：

```text
Shared Memory
    |
    +-- Control Header
    |      |
    |      +-- Version
    |      +-- Capacity
    |      +-- Read Index
    |      +-- Write Index
    |      +-- State
    |
    +-- Data Region
           |
           +-- Geometry Data
           +-- Pattern Data
           +-- Layout Data
```

### 11.4 同步机制

共享可变数据必须使用明确的同步机制。

可以采用 Atomics 管理控制状态。

禁止依赖普通 JavaScript 属性访问实现跨线程同步。

### 11.5 读写约束

每个共享数据区必须定义：

- Writer。
- Reader。
- 数据有效区间。
- 写入完成标记。
- 读取完成标记。
- 缓冲区满处理。
- 缓冲区空处理。
- 重置规则。

### 11.6 资源预算

Shared Memory 必须受到明确内存预算控制。

不得无限增长共享 Buffer。

### 11.7 回退

Shared Memory 不可用时，应回退到 Transferable 或 Structured Clone。

回退不能改变 Task 的领域语义。

---

## 12. 大型数据分块传输

### 12.1 适用场景

适用于：

- 大型 Geometry Buffer。
- 大规模 Pattern 数据。
- 图像数据。
- Scene Snapshot。
- 批量计算结果。
- 长时间流式生成的数据。

### 12.2 Chunk Model

```ts
interface DataChunk {
  transferId: string;

  chunkIndex: number;

  chunkCount: number;

  totalBytes: number;

  offset: number;

  byteLength: number;

  data: ArrayBuffer;

  checksum?: string;
}
```

### 12.3 Chunk Transfer State

```text
created
   |
   v
transferring
   |
   +------> paused
   |
   v
verifying
   |
   v
completed
```

异常状态：

- failed。
- cancelled。
- timed-out。
- corrupted。

### 12.4 分块约束

每个 Transfer 必须具有：

- 唯一 Transfer ID。
- Chunk Index。
- Chunk Count。
- Total Bytes。
- Offset。
- Byte Length。
- 可选校验值。

### 12.5 接收端校验

接收端必须检查：

1. Chunk Index 是否在有效范围内。
2. Chunk 是否重复。
3. Offset 是否越界。
4. Byte Length 是否正确。
5. Total Bytes 是否匹配。
6. 所有 Chunk 是否完整。
7. 最终数据长度是否正确。

### 12.6 缺块处理

传输层应支持明确的失败和重传策略。

对于无法可靠重传的 Transferable 数据，应重新生成或重新获取数据，不得假定原始发送方仍然持有数据。

### 12.7 流式传输

如果任务天然产生连续数据，应优先评估可控流式传输，而不是强制将所有结果拼接为一个巨型对象。

流式传输必须具有背压和取消语义。

---

## 13. Scene 与 Semantic 数据传输规范

### 13.1 Scene Snapshot

SceneSnapshot 应作为不可变输入传输。

传输内容必须明确：

- Scene ID。
- Snapshot ID。
- Revision。
- Content Hash。
- Schema Version。
- Node 数据。
- Component 数据。
- Dependency 信息。

### 13.2 Scene Snapshot 策略

根据数据规模采用：

- 小型 Snapshot：Structured Clone。
- 大型 Snapshot：Transferable Buffer。
- 已缓存 Snapshot：Resource Reference。
- 可复用数据：受控共享内存。

Worker 不得直接修改主线程持有的 Scene Snapshot。

### 13.3 SceneChangeSet

增量计算可以传输 SceneChangeSet。

必须包含：

- Source Snapshot ID。
- Target Snapshot ID。
- Base Revision。
- Target Revision。
- ChangeSet Schema Version。
- Change Operations。

### 13.4 增量输入校验

Worker 接收 ChangeSet 后必须验证 Base Revision。

如果 Worker 持有的基础 Snapshot 与 ChangeSet 的 Base Revision 不匹配：

- 拒绝增量应用。
- 请求完整 Snapshot。
- 或根据任务策略重建本地计算状态。

### 13.5 六层语义数据

六层数据必须采用明确的 DTO：

| Layer | 主要传输内容 |
|---|---|
| Geometry | 几何参数、顶点和路径数据 |
| Pattern | Pattern Definition、实例关系 |
| Layout | 空间约束、布局结果 |
| Motion | 时间参数、运动状态 |
| Color | Color Space、Palette、Color Assignment |
| Material | Material Definition、资源引用 |

不得传输依赖主线程对象原型的领域实例。

### 13.6 资源引用

Material、Image 和其他资源可以通过 Resource ID 引用。

引用必须携带必要的版本和有效性信息。

Worker 不得自行推断主线程资源的最新状态。

---

## 14. 消息顺序、重复与幂等

### 14.1 消息顺序

同一 MessagePort 上的消息按照对应平台消息机制处理。

但跨多个 Worker、多个 Port 或异步任务的消息，不保证存在全局顺序。

### 14.2 Sequence Number

需要严格逻辑顺序的消息流必须携带 Sequence Number。

接收方应检测：

- 顺序缺失。
- 重复序号。
- 乱序到达。
- 非法回退。

### 14.3 重复消息

消息处理器必须区分：

- 可重复处理的通知。
- 必须去重的命令。
- 不允许重复执行的任务提交。
- 可以重复确认的响应。

### 14.4 Idempotency Key

对可能被重发的命令，应使用 Idempotency Key。

例如：

- Task Submit。
- Resource Register。
- Resource Release。
- Transfer Complete。

同一幂等键不得触发重复副作用。

### 14.5 迟到消息

以下消息可能迟到：

- Task Progress。
- Task Result。
- Cancel Ack。
- Resource Ack。

接收方必须根据当前状态和版本判断是否仍然有效。

### 14.6 过期消息

过期消息不得改变已完成或已取消的 Task 状态。

诊断系统可以记录其到达，但不能将其重新应用到业务状态。

---

## 15. 协议协商与兼容策略

### 15.1 初始化协商

Worker 初始化时应交换：

```ts
interface ProtocolHandshake {
  protocol: "GAQ-WORKER";

  supportedVersions: number[];

  preferredVersion: number;

  capabilities: string[];

  workerBuildVersion: string;
}
```

### 15.2 版本选择

双方从支持版本中选择共同可用版本。

不存在共同版本时，初始化失败。

### 15.3 Feature Negotiation

协议版本与功能能力必须分离管理。

某个版本支持某项功能，不意味着所有执行环境都具备该功能。

例如：

- Shared Memory。
- OffscreenCanvas。
- ImageBitmap Transfer。
- WebGPU Worker Support。
- Chunked Transfer。

这些能力必须独立协商。

### 15.4 兼容策略

| 变更 | 兼容要求 |
|---|---|
| 新增可选字段 | 通常向后兼容 |
| 新增可选消息类型 | 未识别时安全拒绝或忽略 |
| 删除字段 | 需要弃用周期 |
| 改变字段类型 | 破坏性变更 |
| 改变必需字段语义 | 破坏性变更 |
| 改变传输所有权语义 | 破坏性变更 |
| 修改枚举含义 | 破坏性变更 |

### 15.5 版本治理

建议使用：

- Protocol Major Version。
- Schema Version。
- Worker Build Version。
- Capability Version（必要时）。

不得将所有版本信息混为一个版本号。

---

## 16. 消息路由与处理

### 16.1 Message Router

Message Router 根据消息类型、Task ID、Correlation ID 和接收方进行分发。

### 16.2 Handler Contract

```ts
interface MessageHandler<TPayload = unknown> {
  type: string;

  validate(
    payload: unknown
  ): ValidationResult;

  handle(
    message: MessageEnvelope<TPayload>
  ): Promise<void> | void;
}
```

### 16.3 Handler 注册

Handler 必须显式注册。

禁止通过字符串拼接动态寻找任意对象方法并执行。

### 16.4 Handler 错误

Handler 发生异常时：

1. 捕获异常。
2. 转换为结构化错误。
3. 记录 Message ID 和 Task ID。
4. 根据消息类型决定是否发送错误响应。
5. 保持通信通道和 Task 状态一致。

### 16.5 防止错误循环

协议错误消息本身发生错误时，不得无限返回新的协议错误。

可以记录本地诊断并关闭异常通道。

---

## 17. 资源传输与释放

### 17.1 Resource Identity

每个跨消息复用的资源必须具有 Resource ID。

```ts
interface ResourceReference {
  resourceId: string;

  resourceType: string;

  version: string;

  ownerId: string;

  lifetime:
    | "task"
    | "worker"
    | "runtime"
    | "persistent";
}
```

### 17.2 资源注册

资源注册必须明确：

- 资源创建方。
- 当前所有者。
- 资源类型。
- 资源版本。
- 生命周期。
- 释放责任。

### 17.3 资源释放

资源释放消息必须具有幂等语义。

重复释放不得导致 Runtime 崩溃。

### 17.4 Worker 退出

Worker 退出时：

- 其拥有的资源必须进入清理流程。
- 资源引用必须标记失效。
- 依赖这些资源的 Task 必须重新评估。
- 不能将 Worker 内部资源 ID 当作永久有效 ID。

### 17.5 资源恢复

可以恢复的资源应具有可重新创建的描述信息。

不能恢复的资源必须通过明确错误通知上层。

---

## 18. 性能与内存治理

### 18.1 消息开销

每条消息都存在：

- 消息对象创建成本。
- Schema Validation 成本。
- 序列化成本。
- 传输调度成本。
- 接收端分发成本。

因此不应将每次循环迭代都转化为一条消息。

### 18.2 批量消息

对于大量小数据项，应优先批量发送。

批量消息必须有最大大小和最大处理时间限制。

### 18.3 Transfer Threshold

是否使用 Transferable 应由数据规模、传输成本和复用需求决定。

不规定一个对所有设备都适用的固定阈值。

### 18.4 内存预算

必须记录：

- 待发送数据量。
- 接收缓冲区占用。
- 活动 Transfer 数量。
- Chunk 缓存大小。
- Shared Memory 容量。
- 资源引用数量。

### 18.5 背压

当接收端无法及时处理消息时：

- 限制发送频率。
- 暂停可暂停的数据流。
- 合并可合并的进度消息。
- 拒绝超出预算的传输。
- 取消已经失去价值的任务。

### 18.6 性能指标

至少采集：

- Message Count。
- Message Size。
- Serialization Duration。
- Validation Duration。
- Transfer Duration。
- Queue Delay。
- Chunk Assembly Duration。
- Transfer Failure Count。
- Clone Failure Count。
- Peak In-flight Bytes。

---

## 19. 安全约束

### 19.1 不可信消息

所有消息都必须经过验证。

即使消息来自本产品创建的 Worker，也不能省略边界检查。

### 19.2 数据大小限制

必须限制：

- 消息最大字节数。
- 字符串长度。
- 数组长度。
- 对象嵌套深度。
- Chunk 数量。
- 单个 Transfer 总大小。
- 同时活动 Transfer 数量。

### 19.3 原型污染防护

反序列化后的对象不得未经验证直接合并到高权限配置对象或全局状态。

对于动态键，应采用安全的字段白名单和明确的数据映射。

### 19.4 资源滥用防护

必须限制高频消息、恶意大 Payload 和异常 Chunk 流。

### 19.5 敏感数据

消息日志不得默认保存完整业务 Payload。

诊断信息只记录必要元数据。

---

## 20. TypeScript 公共契约

### 20.1 Message Transport

```ts
interface MessageTransport {
  send<T>(
    message: MessageEnvelope<T>,
    transfer?: Transferable[]
  ): void;

  subscribe(
    handler: (
      message: MessageEnvelope
    ) => void
  ): () => void;

  close(): void;
}
```

### 20.2 Serializer

```ts
interface MessageSerializer {
  serialize<T>(
    value: T,
    options?: SerializationOptions
  ): SerializedPayload;

  deserialize<T>(
    payload: SerializedPayload
  ): T;
}
```

### 20.3 Serialization Options

```ts
interface SerializationOptions {
  strategy:
    | "structured-clone"
    | "transferable"
    | "shared-memory"
    | "resource-reference"
    | "chunked";

  transfer?: Transferable[];

  maxBytes?: number;

  schemaVersion?: number;
}
```

### 20.4 Serialized Payload

```ts
interface SerializedPayload {
  format: string;

  version: number;

  byteLength?: number;

  data: unknown;

  resources?: ResourceReference[];
}
```

### 20.5 设计约束

以上为逻辑接口契约。

具体实现应避免在公共类型中暴露不必要的浏览器内部实现。

Serializer 不得负责决定业务对象的生命周期。

Transfer Manager 不得承担领域数据转换责任。

---

## 21. 测试规范

### 21.1 Envelope Tests

- 必需字段验证。
- 非法字段类型。
- 缺失字段。
- Message ID 唯一性。
- Correlation ID 关联。
- Timestamp 格式。
- 协议版本。

### 21.2 Payload Schema Tests

- 合法 Payload。
- 缺失必需字段。
- 未知字段。
- 非法枚举。
- 越界数值。
- 超大数组。
- 过深对象。
- 不兼容 Schema。

### 21.3 Serialization Tests

- Structured Clone。
- TypedArray。
- ArrayBuffer。
- ImageBitmap。
- OffscreenCanvas。
- 不可序列化对象。
- DataCloneError。
- 精度保持。
- 数据规范化。

### 21.4 Transfer Tests

- 所有权转移。
- Transfer List 正确性。
- 转移后发送方状态。
- 重复 Transfer。
- Transfer 失败。
- 资源释放。
- Worker 退出时资源回收。

### 21.5 Chunk Tests

- 正常分块。
- Chunk 乱序。
- Chunk 重复。
- Chunk 缺失。
- Chunk 越界。
- Chunk 校验失败。
- 中途取消。
- 超时。
- 内存上限。

### 21.6 Protocol Compatibility Tests

- 相同版本通信。
- 不同版本协商。
- 无共同版本。
- 新增可选字段。
- 未知消息类型。
- 已弃用字段。
- 破坏性变更。

### 21.7 Concurrency Tests

- 重复请求。
- 消息乱序。
- 迟到响应。
- 多 Task 交错。
- 取消与完成竞争。
- Worker 重启后的旧消息。
- 资源释放与读取竞争。

---

## 22. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WMP-001 | 定义统一 Message Envelope | P0 |
| WMP-002 | 消息具有唯一 Message ID | P0 |
| WMP-003 | 请求与响应具有 Correlation ID | P0 |
| WMP-004 | 协议具有明确版本 | P0 |
| WMP-005 | 消息类型统一注册 | P0 |
| WMP-006 | 所有消息具有 Schema | P0 |
| WMP-007 | Envelope Validation 正常工作 | P0 |
| WMP-008 | Payload Validation 正常工作 | P0 |
| WMP-009 | Task 消息与 Task Lifecycle 一致 | P0 |
| WMP-010 | 支持 Task Progress 消息 | P1 |
| WMP-011 | 支持结构化协议错误 | P0 |
| WMP-012 | Structured Clone 传输契约明确 | P0 |
| WMP-013 | Transferable 所有权规则明确 | P0 |
| WMP-014 | ArrayBuffer 数据布局明确 | P0 |
| WMP-015 | ImageBitmap 生命周期明确 | P1 |
| WMP-016 | OffscreenCanvas 转移边界明确 | P1 |
| WMP-017 | SharedArrayBuffer 能力独立协商 | P1 |
| WMP-018 | 大型数据支持分块传输 | P1 |
| WMP-019 | Chunk 完整性能够验证 | P1 |
| WMP-020 | 支持消息去重与幂等处理 | P0 |
| WMP-021 | 支持迟到消息和过期消息处理 | P0 |
| WMP-022 | 支持协议版本协商 | P0 |
| WMP-023 | 支持协议能力协商 | P1 |
| WMP-024 | 支持资源注册和释放 | P1 |
| WMP-025 | 消息传输具备背压机制 | P0 |
| WMP-026 | 消息大小和资源数量受到限制 | P0 |
| WMP-027 | 支持传输性能诊断 | P1 |
| WMP-028 | 支持 Scene Snapshot 传输契约 | P0 |
| WMP-029 | 支持 SceneChangeSet 版本校验 | P0 |
| WMP-030 | 协议具备自动化兼容性测试 | P0 |

---

## 23. 分阶段实施计划

### Phase 1：Protocol Foundation

交付：

- Message Envelope。
- Message Type Registry。
- Protocol Version。
- Correlation ID。
- Envelope Validator。
- Payload Schema Registry。

验收：主线程与 Worker 能够通过统一协议完成基本请求和响应。

### Phase 2：Serialization Contract

交付：

- Transport DTO。
- Structured Clone Adapter。
- Serialization Validation。
- Deserialization Validation。
- Serialization Error Mapping。

验收：核心 Task 输入和结果可以安全序列化。

### Phase 3：Transferable Support

交付：

- Transfer Manager。
- ArrayBuffer Transfer。
- TypedArray Layout。
- ImageBitmap Transfer。
- Resource Ownership Tracking。

验收：大型二进制数据可以通过 Transferable 传输并正确管理所有权。

### Phase 4：Chunked Transfer

交付：

- Chunk Manager。
- Chunk Descriptor。
- Chunk Assembly。
- Chunk Validation。
- Transfer Cancellation。
- Transfer Backpressure。

验收：大型数据能够分块传输并处理缺块、重复和失败。

### Phase 5：Compatibility and Recovery

交付：

- Protocol Handshake。
- Version Negotiation。
- Capability Negotiation。
- Unknown Message Handling。
- Duplicate Detection。
- Late Message Handling。

验收：协议版本不匹配和消息异常不会破坏 Runtime 状态。

### Phase 6：Performance and Security

交付：

- Message Metrics。
- Serialization Benchmarks。
- Transfer Benchmarks。
- Payload Limits。
- Resource Limits。
- Protocol Fuzz Tests。

验收：协议具备可量化的性能、安全和兼容性质量指标。

---

## 24. 禁止事项

1. 禁止直接传输领域对象实例作为公共协议。
2. 禁止将 Task ID 当作 Message ID。
3. 禁止将消息时间戳作为唯一排序依据。
4. 禁止忽略协议版本。
5. 禁止跳过 Payload Schema Validation。
6. 禁止假设任意 JavaScript 对象都可 Structured Clone。
7. 禁止在未定义所有权时使用 Transferable。
8. 禁止转移后继续使用已失去所有权的数据。
9. 禁止把 SharedArrayBuffer 当作默认传输机制。
10. 禁止共享可变内存而没有同步协议。
11. 禁止无限制分块和无限制缓冲。
12. 禁止将大型数据重复复制到多个 Worker。
13. 禁止忽略重复消息和迟到消息。
14. 禁止让协议错误触发无限错误响应循环。
15. 禁止将未经验证的消息对象直接合并到 Runtime 配置。
16. 禁止在消息日志中默认保存完整业务数据。
17. 禁止假设 OffscreenCanvas 在所有环境都可转移。
18. 禁止让 Serializer 承担领域算法。
19. 禁止让 Message Router 动态执行任意对象方法。
20. 禁止在没有性能数据时宣称某种传输策略必然最优。

---

## 25. 架构决策记录

### ADR-WMP-001：采用统一 Message Envelope

**决策**：所有 Worker 通信使用统一 Envelope。

**理由**：统一消息身份、版本、关联关系和诊断能力。

### ADR-WMP-002：消息与 Task 分离

**决策**：Message ID 与 Task ID 独立。

**理由**：一个 Task 可以产生多条状态消息。

### ADR-WMP-003：Structured Clone 作为默认消息传输机制

**决策**：普通结构化数据默认采用 Structured Clone。

**理由**：实现简单，适合常规消息和小型数据。

### ADR-WMP-004：Transferable 用于大型二进制数据

**决策**：大型 Buffer 和适用资源优先评估 Transferable。

**理由**：减少不必要的数据复制。

### ADR-WMP-005：Shared Memory 作为可选优化

**决策**：SharedArrayBuffer 不进入默认实现路径。

**理由**：其安全条件、同步复杂度和资源管理成本更高。

### ADR-WMP-006：协议版本与能力协商分离

**决策**：Protocol Version 与 Feature Capability 独立管理。

**理由**：同一协议版本下，不同浏览器和设备的 API 能力仍可能不同。

### ADR-WMP-007：大型数据支持 Chunked Transfer

**决策**：大型数据传输必须有可选分块机制。

**理由**：控制内存占用、传输压力和故障恢复范围。

---

## 26. 冻结建议

建议冻结以下协议原则：

1. Worker 通信统一采用版本化 Message Envelope。
2. Message ID、Task ID、Correlation ID 相互独立。
3. 所有消息类型和 Payload 必须具有 Schema。
4. Structured Clone 作为普通消息默认方式。
5. Transferable 用于适合转移所有权的二进制数据。
6. SharedArrayBuffer 作为可选优化，必须具备明确同步契约。
7. 大型数据传输支持分块、校验和背压。
8. Scene Snapshot 和 SceneChangeSet 必须携带版本信息。
9. 消息重复、乱序和迟到必须具有明确处理策略。
10. 协议版本与浏览器能力协商必须分离。
11. 资源所有权必须明确并可追踪。
12. 协议安全验证不能因消息来自内部 Worker 而省略。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 27. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |
| GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | 已生成 |

**下一篇：GAQ-05-03：Worker Pool、Task Scheduling 与并发控制规范**

重点覆盖：

- Worker Pool 生命周期与容量模型。
- Task Queue 和优先级调度。
- 并发度控制与资源预算。
- Worker 负载均衡。
- 任务亲和性与数据局部性。
- 任务依赖 DAG 调度。
- 背压、合并和任务淘汰。
- 公平性与防饥饿机制。
- 自适应调度策略。
- 调度性能基准与验收标准。