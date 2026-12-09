# GAQ-05-07：Worker 与 Renderer 资源传输、共享及所有权管理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-05-07 |
| 规范名称 | Worker 与 Renderer 资源传输、共享及所有权管理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-05 Worker 与并行计算 |
| 当前版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Runtime、Worker Runtime、Renderer、Render Graph、Resource Manager |
| 上游规范 | GAQ-01、GAQ-03、GAQ-04、GAQ-05-01～GAQ-05-06 |

---

## 1. 规范目标

本规范定义 Worker 与 Renderer 之间的资源传输、共享、所有权、生命周期和一致性管理机制。

主要目标：

1. 建立统一的跨线程资源身份模型。
2. 明确资源所有权及转移规则。
3. 规范 Structured Clone、Transferable 和 SharedArrayBuffer 的使用边界。
4. 建立 CPU 数据、图像资源、Canvas 资源和 GPU 资源的传输契约。
5. 防止资源重复释放、悬空引用、跨线程竞争和内存泄漏。
6. 建立资源版本、代次和生命周期校验机制。
7. 支持 Worker 故障、Renderer 切换及 GPU Device 丢失后的资源恢复。
8. 控制大规模几何数据和图像数据传输成本。

核心原则：

**资源传输不等于资源共享，资源共享不等于共享所有权，资源引用不等于资源所有权。**

任何跨线程资源操作必须能够回答：

- 资源是什么？
- 当前由谁拥有？
- 谁可以读取或修改？
- 是否允许转移？
- 转移后原所有者是否仍然可用？
- 何时释放？
- 如何识别过期资源？
- 发生故障时如何恢复？

## 2. 设计范围

### 2.1 包含范围

- Resource Identity
- Resource Ownership
- Resource Transfer
- Resource Sharing
- Transfer Transaction
- Resource Registry
- Resource Lease
- Reference Counting
- Resource Lifetime
- Resource Versioning
- CPU Memory Management
- ImageBitmap Management
- OffscreenCanvas Ownership
- GPU Resource Reconstruction
- SharedArrayBuffer Synchronization
- Memory Budget
- Resource Recovery
- Resource Diagnostics

### 2.2 非目标

本规范不负责：

- 定义具体几何算法。
- 定义六层语义模型。
- 定义 Render Graph 节点拓扑。
- 定义 GPU Shader 算法。
- 定义通用业务对象序列化。
- 提供跨 Worker 的任意共享可变对象能力。
- 保证浏览器提供的 GPU 或图像资源永不丢失。

## 3. 资源分类模型

### 3.1 资源类型

资源按照实际存储和运行时特征分类。

| 类别 | 资源 | 典型传输方式 |
|---|---|---|
| CPU 数据 | 普通对象、配置、元数据 | Structured Clone |
| 二进制数据 | ArrayBuffer、TypedArray | Transferable / Copy |
| 图像资源 | ImageBitmap | Transferable |
| Canvas 资源 | OffscreenCanvas | Transferable |
| GPU 数据 | Buffer、Texture | 重建描述或数据传输 |
| GPU 句柄 | WebGL/WebGPU 对象 | 不直接序列化 |
| 领域快照 | SceneSnapshot、RenderGraph DTO | Structured Clone / Transfer |
| 字体资源 | 字体描述、字体数据 | 描述或二进制传输 |
| Renderer 私有资源 | Path2D、Gradient、内部缓存 | 目标环境重建 |

### 3.2 资源能力分类

每个资源必须声明其能力：

- Cloneable：允许结构化克隆。
- Transferable：允许所有权转移。
- Shareable：允许多个执行上下文访问。
- ReadOnlyShareable：允许多个上下文只读访问。
- Reconstructable：可以通过描述和数据重建。
- Disposable：需要显式释放。
- Versioned：具有版本或代次。
- ContextBound：依赖特定 Renderer 或 GPU Device。

资源可以同时具有多种能力。

### 3.3 资源描述

```ts
type ResourceCapability =
  | "cloneable"
  | "transferable"
  | "shareable"
  | "readonly-shareable"
  | "reconstructable"
  | "disposable"
  | "versioned"
  | "context-bound";

interface ResourceDescriptor {
  resourceId: string;
  resourceType: string;

  ownerId: string;
  generation: number;
  version: number;

  lifetime: ResourceLifetime;
  scopeId?: string;

  capabilities: ResourceCapability[];

  estimatedBytes?: number;

  createdAt: number;
}
```

约束：

1. `resourceId` 在资源身份有效期内稳定。
2. `generation` 表示资源所属运行环境的代次。
3. `version` 表示资源内容版本。
4. `ownerId` 表示当前逻辑所有者。
5. `estimatedBytes` 是资源预算估算，不代表精确物理内存占用。
6. 资源身份与底层浏览器对象身份必须区分。

## 4. 资源所有权模型

### 4.1 所有权主体

系统支持以下所有权主体：

| 主体 | 职责 |
|---|---|
| Runtime | 管理运行时级资源 |
| Main Thread | 管理主线程资源 |
| Worker | 管理 Worker 私有资源 |
| Renderer | 管理 Renderer 私有资源 |
| GPU Device | 管理设备相关资源 |
| Resource Manager | 管理资源登记、租约和生命周期 |
| Shared Memory Region | 按共享协议管理共享内存 |

### 4.2 所有权规则

默认采用单一可变所有权模型：

- 一个可变资源在任一时刻只能有一个逻辑所有者。
- 所有者负责资源更新和最终释放。
- 非所有者必须通过 Lease 或明确的只读共享协议访问资源。
- 资源所有权转移必须具有明确的协议确认。
- 所有权转移失败不得产生两个同时有效的所有者。
- 所有权转移不意味着资源内容版本自动增加。

### 4.3 所有权状态

```ts
type ResourceOwnershipState =
  | "owned"
  | "transfer-pending"
  | "transferred"
  | "shared-readonly"
  | "releasing"
  | "released"
  | "lost";
```

状态转换：

```text
owned
  |
  v
transfer-pending
  |
  +----> transferred
  |
  +----> owned (transfer failed)

owned
  |
  +----> shared-readonly
  |
  +----> releasing
             |
             v
          released

owned / transferred
  |
  +----> lost
```

`transferred` 表示原所有者已不再拥有该资源，实际当前所有者由转移协议确认。

### 4.4 所有权与引用的区别

Resource Reference 仅表示资源身份，不提供修改权限。

Resource Lease 表示在约定期限或作用域内获得的访问许可。

Resource Ownership 表示负责资源生命周期和最终释放的逻辑责任。

禁止通过复制 Resource Reference 创建新的资源所有者。

## 5. 资源传输机制

### 5.1 Structured Clone

适用：

- SceneSnapshot DTO。
- RenderGraph DTO。
- Runtime 配置。
- Task Descriptor。
- 轻量级元数据。
- 不需要共享底层存储的普通数据。

限制：

- 复制具有一定时间和内存成本。
- 不支持任意函数和运行时闭包。
- 不应直接传递复杂的 Renderer 内部对象。
- 不得假定原型链、自定义类实例行为在接收端完整保留。

传输边界必须使用明确的 DTO。

### 5.2 Transferable

适用：

- ArrayBuffer。
- MessagePort。
- ImageBitmap。
- OffscreenCanvas。
- 浏览器明确支持转移的其他资源。

Transferable 的核心语义是所有权或可访问性转移，而不是普通复制。

传输后必须遵守浏览器对象自身的 Detached 或转移语义。

不得在传输后继续使用发送方已失效的资源引用。

### 5.3 SharedArrayBuffer

SharedArrayBuffer 提供共享内存访问能力，但不提供自动同步。

适用场景：

- 高频数值数据交换。
- 多 Worker 只读访问大型数据。
- 经过明确同步设计的生产者—消费者缓冲区。

使用条件：

1. 浏览器环境满足跨源隔离要求。
2. 系统完成 SharedArrayBuffer 能力检测。
3. 定义 Atomics 同步协议。
4. 定义共享内存布局。
5. 定义写入方与读取方。
6. 定义内存生命周期及销毁规则。
7. 提供不依赖 SharedArrayBuffer 的降级方案。

SharedArrayBuffer 不得成为系统默认传输要求。

## 6. Transfer Transaction

### 6.1 设计目标

资源转移必须是可追踪的协议事务。

Transfer Transaction 至少包括：

1. Prepare
2. Validate
3. Transfer
4. Acknowledge
5. Commit
6. Failure Handling

### 6.2 事务模型

```ts
interface ResourceTransferRequest {
  transferId: string;

  resourceId: string;
  resourceVersion: number;
  sourceOwnerId: string;
  targetOwnerId: string;

  resourceType: string;
  transferMode: "clone" | "transfer" | "reconstruct";

  expectedGeneration: number;

  createdAt: number;
}

interface ResourceTransferResult {
  transferId: string;

  accepted: boolean;
  resourceId: string;

  targetOwnerId?: string;
  generation?: number;
  version?: number;

  error?: ResourceTransferError;
}
```

### 6.3 事务步骤

**Prepare**

- 创建 Transfer ID。
- 检查资源是否存在。
- 检查当前所有权。
- 检查目标 Worker 是否可用。
- 锁定需要转移的逻辑资源状态。

**Validate**

- 校验资源类型和能力。
- 校验目标执行环境。
- 校验版本与代次。
- 校验内存预算。
- 校验传输模式。

**Transfer**

- 执行 Structured Clone、Transferable 或重建传输。
- 记录传输开始和结果。
- 不允许并发发起冲突的所有权转移。

**Acknowledge**

- 接收方验证资源。
- 接收方登记资源。
- 返回确认消息。

**Commit**

- Resource Registry 更新所有权。
- 更新资源代次或所有者信息。
- 清理原所有者的逻辑引用。
- 完成事务记录。

**Failure**

- 记录失败原因。
- 释放事务锁定。
- 按实际浏览器传输语义处理原资源。
- 必要时从权威数据源重建资源。

重要约束：

浏览器 Transferable 的底层转移不一定支持真正回滚。事务回滚只能恢复逻辑状态或通过重建恢复资源，不能假定已发生的底层所有权转移能够撤销。

### 6.4 幂等性

Transfer Transaction 必须具有幂等性。

- 相同 transferId 的重复请求不得重复创建资源。
- 重复 ACK 不得重复提交所有权变更。
- 过期 ACK 不得覆盖新的资源所有权。
- 已完成事务必须能够识别重复消息。

## 7. CPU 内存资源管理

### 7.1 ArrayBuffer

ArrayBuffer 是主要的高性能数据传输载体。

适用：

- Geometry Buffer。
- Vertex Data。
- Index Data。
- Pattern 参数。
- Motion Sample。
- Color LUT。
- 图像像素数据。
- GPU 上传数据。

### 7.2 TypedArray

TypedArray 是对 ArrayBuffer 的视图。

传输前必须校验：

- Buffer 是否有效。
- TypedArray 类型。
- byteOffset。
- length。
- byteLength。
- 数据对齐要求。

不得只传输 TypedArray 的类型名称而忽略其底层 Buffer 的实际范围。

### 7.3 Buffer Pool

系统可以维护 ArrayBuffer Pool：

```ts
interface BufferPoolConfig {
  initialBufferCount: number;
  maxBufferCount: number;

  minBufferBytes: number;
  maxBufferBytes: number;

  maxPoolBytes: number;

  reusePolicy:
    | "best-fit"
    | "size-class"
    | "exact-match";
}
```

要求：

- Buffer Pool 必须设置容量上限。
- 已转移的 Buffer 不得继续作为发送方可用缓冲区。
- Detached Buffer 不得重新进入可用池。
- 重用前必须重新初始化必要数据。
- 不同用途的数据不得因池化而产生意外交叉污染。
- 池化失败时允许退化为普通分配。

### 7.4 Buffer 生命周期

```text
allocated
   |
   v
available
   |
   v
in-use
   |
   +----> available
   |
   +----> transfer-pending
                 |
                 v
             transferred
```

已转移 Buffer 的回收必须由当前所有者执行，或通过明确的返还协议完成。

## 8. ImageBitmap 资源管理

### 8.1 基本要求

ImageBitmap 用于图像解码结果和跨线程图像资源传输。

必须明确：

- 创建者。
- 当前所有者。
- 传输目标。
- 使用范围。
- 最终释放责任。

### 8.2 生命周期

```text
created
  |
  v
owned
  |
  v
transferred
  |
  v
consumed
  |
  v
closed
```

### 8.3 释放规则

- ImageBitmap 使用结束后必须执行适当释放。
- 调用 `close()` 后不得继续使用该对象。
- 转移后原发送方不得继续假设其可用。
- 接收方必须负责其获得的 ImageBitmap 生命周期。
- 资源替换时必须清理旧资源。
- 不得在每一帧重复创建相同图像资源而不设置缓存和释放策略。

### 8.4 缓存策略

ImageBitmap Cache Key 至少包含：

- Source Identity。
- Source Version。
- Decode Options。
- Color Space。
- Alpha Mode。
- Target Requirements。

缓存必须有容量上限和淘汰策略。

## 9. OffscreenCanvas 资源管理

### 9.1 所有权约束

OffscreenCanvas 的所有权模型必须与 GAQ-05-06 保持一致。

允许的状态：

- main-thread-owned
- transfer-pending
- worker-owned
- disposed
- lost

### 9.2 转移规则

- OffscreenCanvas 必须在符合浏览器 API 约束的条件下转移。
- 转移后主线程不得继续执行原所有者不允许的绘制操作。
- Worker 接收后必须完成初始化并确认 READY。
- 初始化失败时必须报告明确错误。
- Canvas 转移后发生故障，不得假定可以将原 Canvas 无损转回。
- 必要时创建新的 Canvas 并重建渲染环境。

### 9.3 Canvas 与 Renderer 的关系

OffscreenCanvas 是渲染目标，不等于 Renderer 本身。

Renderer 仍然负责：

- Backend Initialization。
- Render Graph Execution。
- Resource Management。
- Frame Scheduling Integration。
- Context Recovery。
- Diagnostics。

## 10. GPU 资源传输与重建

### 10.1 GPU 资源分类

包括：

- WebGLBuffer。
- WebGLTexture。
- WebGLFramebuffer。
- WebGLRenderbuffer。
- WebGLProgram。
- GPUBuffer。
- GPUTexture。
- GPUSampler。
- GPUBindGroup。
- GPURenderPipeline。

### 10.2 资源句柄限制

GPU 资源对象具有设备或 Context 关联性。

禁止：

- 将 GPU 资源对象当成普通 JSON DTO。
- 假定 WebGL 句柄能够跨 Worker 使用。
- 假定 WebGPU 资源可以在另一个 GPUDevice 中继续使用。
- 将 Renderer 私有资源句柄暴露为跨后端公共资源身份。

### 10.3 重建模型

跨 Worker 或跨 Renderer 传递 GPU 资源时，应优先使用：

1. 资源描述。
2. CPU 侧原始数据。
3. Shader 或 Pipeline 配置。
4. 资源创建参数。
5. 可重建的依赖关系。

目标 Renderer 在自身 GPU Device 或 Context 中重新创建资源。

### 10.4 Device Generation

每个 GPU Device 必须具有独立代次。

```ts
interface GPUResourceIdentity {
  resourceId: string;

  rendererId: string;
  deviceId: string;

  deviceGeneration: number;

  resourceVersion: number;
}
```

Device Lost 后：

- 旧 Device Generation 标记失效。
- 旧 GPU 句柄不得继续使用。
- Resource Registry 保留可重建描述。
- 目标 Device 恢复后重新创建资源。
- 新资源登记新的 Device Generation。

### 10.5 GPU 资源恢复

资源应区分：

- Reconstructable。
- Recoverable From Cache。
- Recoverable From Source。
- Non-Recoverable。

Non-Recoverable 资源必须允许上层明确处理失败，而不能伪装为成功恢复。

## 11. SharedArrayBuffer 与共享内存协议

### 11.1 共享内存原则

SharedArrayBuffer 只提供共享字节存储，不提供对象级线程安全。

系统必须定义：

- 内存布局。
- 数据结构版本。
- 生产者和消费者。
- 写入权限。
- 读取权限。
- 同步原语。
- 资源关闭条件。

### 11.2 原子状态

可采用 Atomics 管理状态字段：

```ts
enum SharedBufferState {
  EMPTY = 0,
  WRITING = 1,
  READY = 2,
  READING = 3,
  DISPOSED = 4
}
```

以上状态为协议示例，实际实现必须定义合法状态转换及并发访问规则。

### 11.3 同步规则

- 共享状态必须通过 Atomics 进行必要同步。
- 不得使用普通变量承担跨线程同步职责。
- 写入方不得覆盖仍处于读取中的数据。
- 读取方必须验证数据版本和有效长度。
- 不得依赖忙等作为唯一调度方式。
- 应提供超时、让出执行和故障检测机制。

### 11.4 安全降级

当 SharedArrayBuffer 不可用时：

- 使用 Transferable。
- 使用 Structured Clone。
- 使用分块消息传输。
- 必要时回退主线程执行。

核心功能不得依赖 SharedArrayBuffer 才能运行。

## 12. Resource Registry 与 Resource Lease

### 12.1 Resource Registry

Resource Registry 是资源身份和所有权的权威登记中心。

职责：

- 注册资源。
- 查询资源。
- 更新资源版本。
- 更新资源所有权。
- 记录资源代次。
- 创建和回收 Lease。
- 管理引用关系。
- 追踪资源生命周期。
- 执行资源失效和释放。

### 12.2 Resource Lease

```ts
interface ResourceLease {
  leaseId: string;

  resourceId: string;
  holderId: string;

  access:
    | "read"
    | "write";

  resourceVersion: number;
  generation: number;

  scope: ResourceLifetime;

  expiresAt?: number;
}
```

规则：

- 只读 Lease 可以在明确协议下多方存在。
- 可写 Lease 默认独占。
- Lease 不转移资源所有权。
- Lease 过期或持有方销毁时应回收。
- 使用资源前必须验证 Lease 的有效性。

### 12.3 引用计数

引用计数可以作为资源回收的辅助机制。

但不能将引用计数作为唯一释放依据。

必须结合：

- Resource Owner。
- Active Lease。
- Resource Scope。
- In-flight Task。
- Pending Transfer。
- Renderer Dependency。

### 12.4 Pin / Unpin

Pin 用于暂时阻止资源淘汰。

适用：

- 正在执行的 Render Graph。
- 正在处理的 Worker Task。
- GPU 命令尚未完成所需资源。
- 导出任务使用的临时资源。

Pin 必须有明确的释放路径，避免永久固定资源。

## 13. 资源生命周期范围

| 生命周期 | 说明 | 典型资源 |
|---|---|---|
| Frame | 单帧有效 | Frame Buffer、临时中间结果 |
| Graph | 单次 Graph 执行期间有效 | Pass Intermediate |
| Snapshot | 快照有效期间存在 | Scene Snapshot Data |
| Runtime | Runtime 实例存续期间存在 | Runtime Cache |
| Worker | Worker 实例存续期间存在 | Worker Local Cache |
| Renderer | Renderer 实例存续期间存在 | Renderer 私有资源 |
| Persistent | 显式持久化管理 | 可重建源数据、用户资源 |

资源必须声明生命周期。

资源生命周期不得隐式长于其依赖对象。

例如：

- Frame Resource 不得被长期 Runtime Cache 引用。
- Renderer Resource 不得在 Renderer Dispose 后继续作为有效句柄。
- Worker Resource 不得在 Worker Terminated 后继续假定存在。
- GPU Resource 不得在 Device Lost 后继续作为有效 GPU 句柄。

## 14. 多 Worker 资源共享策略

### 14.1 默认策略

默认不共享可变资源。

不同 Worker 之间优先采用：

- 独立副本。
- 只读共享。
- Transferable 所有权转移。
- 资源描述重建。

### 14.2 共享模式

| 模式 | 说明 | 默认策略 |
|---|---|---|
| Exclusive Ownership | 单一 Worker 拥有 | 推荐 |
| Read-only Sharing | 多方只读访问 | 有条件允许 |
| Copy-on-Write | 修改前复制 | 可选 |
| Shared Memory | 共享底层内存 | 显式启用 |
| Multi-writer | 多方并发写入 | 不作为默认能力 |

### 14.3 Worker Affinity

对于频繁访问同一资源的任务，可以通过 Worker Affinity 降低重复传输成本。

Affinity 只是调度偏好，不是资源所有权。

Worker 失效后，Affinity 必须允许重建或重新分配。

## 15. 资源版本与一致性

### 15.1 版本模型

资源至少具有：

- Resource Version。
- Resource Generation。
- Owner Generation。
- Device Generation（设备资源适用）。

这些字段不得混用。

### 15.2 Stale Resource

当资源版本或代次不匹配时，资源视为 Stale。

处理方式：

- Reject。
- Refresh。
- Rebuild。
- Retry。
- Fallback。

不得在未验证资源版本的情况下提交过期 Worker 计算结果。

### 15.3 Generation Fencing

每次 Worker 或 Renderer 生命周期重建，都必须更新相应代次。

旧代次的消息、资源引用和计算结果不得覆盖新代次状态。

### 15.4 Commit Guard

Worker 返回计算结果时必须校验：

1. Task ID。
2. Resource ID。
3. Input Version。
4. Worker Generation。
5. Runtime Generation。
6. 目标资源是否仍然有效。

校验失败时必须拒绝提交或执行明确的重新计算策略。

## 16. 传输性能与背压

### 16.1 传输成本模型

传输策略应综合考虑：

- 数据大小。
- 数据复制成本。
- Transfer 成本。
- 序列化成本。
- 传输频率。
- 接收端处理成本。
- 内存峰值。
- 重建成本。

不得仅根据数据大小决定是否 Transfer。

### 16.2 策略建议

| 场景 | 建议 |
|---|---|
| 小型配置对象 | Structured Clone |
| 中大型二进制数据 | Transferable |
| 高频只读数据 | SharedArrayBuffer（可选） |
| GPU 私有对象 | 目标环境重建 |
| 大型 Scene Snapshot | 增量 DTO 或 Transferable Buffer |
| 重复使用图像 | 缓存与 ImageBitmap |
| 多 Worker 重复计算 | Worker Affinity 或只读共享 |

### 16.3 分块传输

超大资源允许分块传输。

必须具备：

- Transfer Session ID。
- Chunk Index。
- Total Chunks。
- Total Bytes。
- Checksum 或完整性校验策略。
- Timeout。
- Cancellation。
- Partial Failure Recovery。

未完成的分块资源不得进入正常资源注册状态。

### 16.4 背压

资源传输必须受 Worker Pool 和 Task Scheduler 的容量约束。

当传输队列达到上限时，可采用：

- Defer。
- Reject。
- Coalesce。
- Cancel。
- Drop。

只允许对声明 Latest-wins 的资源更新进行合并或替换。

不得无条件积压大规模 Buffer。

## 17. 故障恢复

### 17.1 Worker Crash

Worker Crash 后：

- 标记 Worker 所有资源为待回收或丢失。
- 使其旧 Generation 失效。
- 检查未完成 Transfer Transaction。
- 检查未完成 Task。
- 通过权威资源描述重建可恢复资源。
- 不得假定 Worker 内存资源仍然可访问。

### 17.2 Transfer Failure

- 记录 Transfer ID。
- 识别传输发生在哪个阶段。
- 检查发送端资源状态。
- 检查接收端是否已经登记。
- 清理孤立资源。
- 依据可恢复性决定重试或重建。

### 17.3 Renderer Dispose

Renderer Dispose 时：

- 拒绝新的资源分配。
- 结束或取消相关任务。
- 释放 Renderer 私有资源。
- 清理资源 Lease。
- 释放可安全释放的 GPU 和 Canvas 资源。
- 注销 Renderer 资源登记。

### 17.4 Device Lost

GPU Device Lost 后：

- 标记旧 Device Generation。
- 使关联 GPU 句柄失效。
- 保留可重建描述。
- 恢复时创建新 GPU 资源。
- 不可恢复资源必须返回明确失败。

### 17.5 重复释放

所有释放操作必须幂等。

```ts
interface ResourceReleaseResult {
  resourceId: string;

  released: boolean;

  reason?:
    | "already-released"
    | "not-owner"
    | "in-use"
    | "generation-mismatch"
    | "release-failed";
}
```

重复释放不得导致未捕获异常或资源登记状态损坏。

## 18. 内存预算与泄漏治理

### 18.1 内存预算

Resource Manager 应支持：

- Runtime Memory Budget。
- Worker Memory Budget。
- Renderer Memory Budget。
- GPU Memory Budget。
- Transfer Queue Budget。
- Cache Budget。

浏览器通常无法精确报告全部 GPU 和内部资源内存，因此预算系统必须区分：

- Measured。
- Estimated。
- Unknown。

不得将估算值报告为精确物理占用。

### 18.2 内存压力响应

内存压力下可以：

1. 淘汰低优先级缓存。
2. 释放过期 Frame Resource。
3. 清理无效 Lease。
4. 取消低优先级任务。
5. 减少并发传输。
6. 降低中间资源分辨率。
7. 回退到更低资源消耗的 Renderer。

### 18.3 泄漏检测

重点检测：

- 未释放 ImageBitmap。
- 未释放 GPU Buffer/Texture。
- 未清理 Worker Cache。
- 长期 Pin 的资源。
- 未结束 Transfer Transaction。
- 无有效所有者的资源。
- Renderer Dispose 后遗留资源。
- Worker Terminate 后残留登记。
- 超出生命周期范围的引用。

## 19. 安全要求

- Worker 消息不得直接信任资源描述。
- 接收端必须验证资源类型、大小、版本和权限。
- 不允许通过伪造 Resource ID 获得资源访问权。
- SharedArrayBuffer 不得绕过资源访问权限。
- 大型数据必须受容量限制。
- 分块传输必须校验完整性。
- 不得允许不可信插件直接访问任意 GPU 资源句柄。
- Resource Registry 必须校验调用方身份和所有权。
- 资源描述不得包含敏感的本地文件路径或不必要的环境信息。

## 20. 公共接口建议

### 20.1 ResourceManager

```ts
interface ResourceManager {
  register(
    descriptor: ResourceDescriptor
  ): ResourceHandle;

  get(
    resourceId: string
  ): ResourceHandle | undefined;

  acquire(
    resourceId: string,
    options: ResourceAcquireOptions
  ): ResourceLease;

  releaseLease(
    leaseId: string
  ): void;

  transfer(
    request: ResourceTransferRequest
  ): Promise<ResourceTransferResult>;

  dispose(
    resourceId: string
  ): Promise<void>;

  disposeScope(
    scopeId: string
  ): Promise<void>;

  getSnapshot(): ResourceManagerSnapshot;
}
```

### 20.2 ResourceHandle

```ts
interface ResourceHandle {
  readonly resourceId: string;
  readonly resourceType: string;

  readonly version: number;
  readonly generation: number;

  readonly ownershipState:
    ResourceOwnershipState;

  readonly disposed: boolean;
}
```

ResourceHandle 不得直接暴露不受控制的底层 GPU 资源对象。

### 20.3 ResourceAcquireOptions

```ts
interface ResourceAcquireOptions {
  holderId: string;

  access: "read" | "write";

  expectedVersion?: number;
  expectedGeneration?: number;

  scope: ResourceLifetime;
}
```

以上接口为架构契约建议。最终实现应根据实际资源类型使用类型化子接口，避免将不同浏览器资源强制抽象为一个不透明对象。

## 21. 可观测性

Resource Manager 必须提供：

- Resource Count。
- Resource Bytes Estimated。
- Resource Bytes Measured（可用时）。
- Transfer Count。
- Transfer Bytes。
- Transfer Duration。
- Transfer Failure Count。
- Clone Count。
- Detached Buffer Count。
- Active Lease Count。
- Pinned Resource Count。
- Pending Release Count。
- Resource Recovery Count。
- Resource Lost Count。
- Resource Leak Warning Count。

诊断事件建议：

- RESOURCE_REGISTERED
- RESOURCE_TRANSFER_STARTED
- RESOURCE_TRANSFER_COMPLETED
- RESOURCE_TRANSFER_FAILED
- RESOURCE_OWNERSHIP_CHANGED
- RESOURCE_LEASE_ACQUIRED
- RESOURCE_LEASE_RELEASED
- RESOURCE_VERSION_CHANGED
- RESOURCE_INVALIDATED
- RESOURCE_RELEASED
- RESOURCE_LOST
- RESOURCE_RECOVERED
- RESOURCE_LEAK_DETECTED

## 22. 测试规范

### 22.1 单元测试

- Resource Identity。
- Ownership State Machine。
- Resource Version。
- Generation Validation。
- Lease Lifecycle。
- Reference Counting。
- Release Idempotency。
- Buffer Pool。
- Resource Budget。

### 22.2 传输契约测试

- Structured Clone。
- ArrayBuffer Transfer。
- TypedArray View。
- ImageBitmap Transfer。
- OffscreenCanvas Transfer。
- Transfer ACK。
- Duplicate Transfer。
- Duplicate ACK。
- Transfer Timeout。
- Transfer Failure。

### 22.3 并发测试

- 多 Worker 只读共享。
- Lease 冲突。
- 同一资源并发转移。
- Worker Crash during Transfer。
- Worker Terminate during Release。
- 旧 Generation 消息。
- Stale Resource Commit。

### 22.4 GPU 测试

- WebGL Context Lost。
- WebGL Context Restore。
- WebGPU Device Lost。
- GPU Resource Reconstruction。
- Renderer Switch。
- GPU Resource Release。
- 跨 Device 资源隔离。

### 22.5 压力测试

- 大型 Geometry Buffer。
- 高频 ArrayBuffer Transfer。
- 大量 ImageBitmap。
- 大型 Scene Snapshot。
- 多 Worker 并发传输。
- Transfer Queue 背压。
- 长时间 Runtime 资源稳定性。

## 23. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WRES-001 | 每种资源具有明确身份 | P0 |
| WRES-002 | 所有权模型具备单一权威定义 | P0 |
| WRES-003 | 资源引用与所有权分离 | P0 |
| WRES-004 | Transfer Transaction 可追踪 | P0 |
| WRES-005 | 重复 Transfer 具备幂等性 | P0 |
| WRES-006 | Structured Clone 和 Transferable 边界明确 | P0 |
| WRES-007 | ArrayBuffer Detached 状态正确处理 | P0 |
| WRES-008 | TypedArray View 范围正确校验 | P0 |
| WRES-009 | Buffer Pool 有容量限制 | P1 |
| WRES-010 | ImageBitmap 有明确释放责任 | P0 |
| WRES-011 | OffscreenCanvas 所有权与 GAQ-05-06 一致 | P0 |
| WRES-012 | GPU 资源不被当作普通可序列化对象 | P0 |
| WRES-013 | GPU Device Generation 正确校验 | P0 |
| WRES-014 | SharedArrayBuffer 具备同步协议 | P1 |
| WRES-015 | SharedArrayBuffer 不可用时可降级 | P0 |
| WRES-016 | Resource Registry 可查询资源状态 | P0 |
| WRES-017 | Resource Lease 可正确回收 | P0 |
| WRES-018 | 引用计数不会独立决定资源释放 | P0 |
| WRES-019 | Resource Lifetime 具有明确作用域 | P0 |
| WRES-020 | 多 Worker 默认不共享可变资源 | P0 |
| WRES-021 | Stale Resource 不得提交 | P0 |
| WRES-022 | Generation Fencing 生效 | P0 |
| WRES-023 | 超大资源支持背压或分块传输 | P1 |
| WRES-024 | Worker Crash 后资源可识别和恢复 | P0 |
| WRES-025 | Renderer Dispose 后资源正确释放 | P0 |
| WRES-026 | GPU Device Lost 后资源失效正确 | P0 |
| WRES-027 | 重复释放具备幂等性 | P0 |
| WRES-028 | 资源预算可监控 | P1 |
| WRES-029 | 资源泄漏能够诊断 | P1 |
| WRES-030 | 长时间运行不存在持续增长的无界资源积压 | P0 |

## 24. 分阶段实施计划

### Phase 1：资源身份和所有权

- ResourceDescriptor。
- ResourceHandle。
- Ownership State Machine。
- Resource Registry。
- Resource Lifetime。
- 基础释放机制。

交付目标：建立资源管理的统一权威模型。

### Phase 2：CPU 资源传输

- Structured Clone。
- ArrayBuffer Transfer。
- TypedArray Contract。
- Transfer Transaction。
- Transfer ACK。
- Buffer Pool。

交付目标：支持主要几何和数值数据跨 Worker 传输。

### Phase 3：图像与 Canvas 资源

- ImageBitmap Lifecycle。
- OffscreenCanvas Ownership。
- Resource Lease。
- Image Resource Cache。
- Transfer Failure Recovery。

交付目标：建立图像和 Worker 渲染资源管理体系。

### Phase 4：GPU 资源重建

- GPU Resource Descriptor。
- Device Generation。
- Resource Reconstruction。
- Device Lost Recovery。
- Renderer Switch Integration。

交付目标：实现 GPU 资源在 Renderer 生命周期变化后的可恢复管理。

### Phase 5：高级共享与治理

- SharedArrayBuffer。
- Atomics Protocol。
- Memory Budget。
- Resource Diagnostics。
- Stress Test。
- Leak Detection。

交付目标：建立可选共享内存能力和完整资源治理体系。

## 25. 禁止事项

1. 禁止将资源引用视为资源所有权。
2. 禁止未经协议确认修改资源所有者。
3. 禁止在 Transfer 后继续使用已失效的发送端资源。
4. 禁止把 GPU 句柄直接作为跨 Worker 通用 DTO。
5. 禁止无边界创建 ArrayBuffer 和 ImageBitmap。
6. 禁止将引用计数作为唯一资源释放机制。
7. 禁止默认采用多 Worker 并发写入。
8. 禁止将 SharedArrayBuffer 作为核心功能的强制依赖。
9. 禁止在 Device Lost 后继续使用旧 GPU 句柄。
10. 禁止将估算内存占用报告为精确物理内存。
11. 禁止忽略 Resource Generation 和 Version。
12. 禁止在 Worker 销毁后保留无效资源所有权。
13. 禁止在没有完整性校验的情况下提交未完成的分块资源。
14. 禁止在 Runtime Dispose 后遗留未释放资源。

## 26. 架构决策记录

### ADR-WRES-001：默认采用单一可变所有权模型

决策：可变资源默认只有一个所有者。

理由：降低并发竞争和释放歧义。

### ADR-WRES-002：传输与共享分离

决策：Transferable、Clone 和 Shared Memory 使用不同契约。

理由：不同机制具有不同的复制、所有权和同步语义。

### ADR-WRES-003：GPU 资源采用描述重建

决策：GPU 资源不通过通用对象序列化跨设备传递。

理由：GPU 资源受 Device 和 Context 生命周期约束。

### ADR-WRES-004：SharedArrayBuffer 作为可选能力

决策：共享内存不作为基础运行要求。

理由：避免跨源隔离条件对产品基础可用性的限制。

### ADR-WRES-005：资源释放采用所有权与作用域联合治理

决策：资源释放综合 Owner、Lease、Scope、Task 和 Renderer 生命周期。

理由：避免单纯引用计数产生的生命周期错误。

### ADR-WRES-006：采用 Generation Fencing

决策：Worker、Renderer 和 GPU Device 均通过代次识别过期资源。

理由：防止故障恢复后旧消息污染新运行环境。

### ADR-WRES-007：优先支持可重建资源

决策：GPU 和 Renderer 私有资源尽量保留可重建描述。

理由：提高 Renderer 切换和故障恢复能力。

## 27. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-01-03 | Runtime 生命周期与资源所有权 |
| GAQ-01-07 | 六层语义结果与 Runtime 集成 |
| GAQ-03-03 | Scene Snapshot 和版本管理 |
| GAQ-03-05 | ChangeSet 与增量失效 |
| GAQ-04-01 | Renderer 生命周期与统一接口 |
| GAQ-04-07 | Renderer 内部资源管理 |
| GAQ-04-08 | Frame Resource 生命周期 |
| GAQ-04-11 | Renderer 一致性验证 |
| GAQ-05-01 | Worker Task 与执行模型 |
| GAQ-05-02 | Worker Message Protocol |
| GAQ-05-03 | Worker Pool 和并发控制 |
| GAQ-05-04 | Worker 故障恢复 |
| GAQ-05-05 | Semantic Pipeline 任务分解 |
| GAQ-05-06 | OffscreenCanvas Worker 渲染 |

本规范定义跨执行上下文资源治理规则；GAQ-04-07 继续负责 Renderer 内部资源实现细节。

## 28. 冻结建议

建议将以下内容作为 GAQ-05-07 的冻结候选：

1. 单一可变所有权。
2. Resource Identity 与 Resource Reference 分离。
3. Transfer、Clone、Share 使用不同契约。
4. Transfer Transaction 具有幂等性。
5. GPU 资源采用描述和数据重建。
6. SharedArrayBuffer 为可选能力。
7. Resource Lease 不转移所有权。
8. Resource Lifetime 采用显式作用域。
9. Worker、Renderer、Device 使用 Generation Fencing。
10. 资源释放由 Owner、Lease、Scope 和运行状态联合决定。

当前状态：V1.0 / Proposed，尚未冻结。

---

**文档结束**

下一篇建议：GAQ-05-08《Worker 安全边界、隔离与运行环境治理规范》，作为 Worker 系列最后一篇，完成执行环境安全、消息信任边界和资源访问权限治理。