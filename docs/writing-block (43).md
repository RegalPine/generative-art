# GAQ-06-05：内存管理、缓存与资源回收治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-05 |
| 规范名称 | 内存管理、缓存与资源回收治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-06 性能与资源管理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Runtime、Scene、Renderer、Worker、CPU/GPU 资源及缓存系统 |

---

## 1. 规范目标

### 1.1 建设目标

建立统一的内存管理、资源生命周期、缓存治理和资源回收体系，使引擎能够：

1. 管理 JavaScript Heap、CPU Buffer、图像资源、Worker 资源及 GPU 资源。
2. 建立统一的资源身份、所有权、引用和生命周期模型。
3. 对资源创建、使用、转移、失效、回收和恢复实施明确治理。
4. 通过容量预算和缓存策略控制资源增长。
5. 避免资源泄漏、重复分配、无效缓存和不可控的 GPU 资源积累。
6. 支持 Renderer 切换、Context Lost、Device Lost 和 Worker 重建。
7. 在资源压力下实施可解释的回收、降级和背压策略。
8. 为性能分析、资源诊断和质量验收提供可观测依据。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Explicit Ownership | 每项资源必须具有明确的所有权关系 |
| Deterministic Disposal | 资源释放必须由显式生命周期管理触发 |
| Bounded Allocation | 资源分配必须受预算和容量策略约束 |
| Observable Lifecycle | 资源状态和关键生命周期事件必须可观测 |
| Backend Isolation | 逻辑资源不得直接暴露后端私有句柄 |
| Recoverability | 可恢复资源必须保留足够的重建信息 |
| Cache Governance | 缓存必须具备容量、失效和淘汰策略 |
| Transfer Safety | 跨线程资源转移必须明确所有权变化 |
| Graceful Degradation | 资源不足时优先采用受控降级 |
| Idempotent Disposal | 重复释放不得破坏系统状态 |

### 1.3 非目标

本规范不负责：

- 取代 JavaScript 引擎的垃圾回收机制。
- 实现浏览器级内存管理器。
- 保证获取浏览器或 GPU 的精确物理内存使用量。
- 规定特定 Renderer 的所有底层资源实现细节。
- 将所有资源统一复制到 CPU 内存中。
- 强制所有资源使用引用计数。
- 将缓存命中率作为唯一性能评价指标。

---

## 2. 与其他规范的关系

| 规范 | 关联内容 |
|---|---|
| GAQ-01 | Runtime 生命周期、状态管理、资源所有权 |
| GAQ-03 | Scene Snapshot、版本、事务和依赖关系 |
| GAQ-04-07 | Renderer 资源管理与生命周期 |
| GAQ-04-08 | Frame Execution 与帧级资源 |
| GAQ-04-09 | Renderer 输出资源和像素数据 |
| GAQ-05 | Worker、Transferable 和并行执行 |
| GAQ-06-01 | 性能预算和资源预算 |
| GAQ-06-02 | 性能监控和资源指标 |
| GAQ-06-03 | CPU 计算资源优化 |
| GAQ-06-04 | GPU 资源与渲染效率优化 |

### 2.1 规范职责边界

本规范定义跨模块通用的资源治理原则和公共契约。

GAQ-04-07 继续负责 Renderer 内部资源实现；本规范负责统一资源所有权、预算、缓存、诊断和跨模块生命周期约束。

两者不得形成互相冲突的资源释放机制。

---

## 3. 内存域分类

### 3.1 内存域模型

引擎应至少识别以下内存域：

| 内存域 | 典型资源 | 主要治理对象 |
|---|---|---|
| JS Heap | 对象、数组、闭包、Map | 对象生命周期与引用 |
| CPU Binary Memory | ArrayBuffer、TypedArray、DataView | 分配、复用、转移 |
| Image Memory | ImageBitmap、ImageData | 图像资源生命周期 |
| Canvas Memory | Canvas、OffscreenCanvas | Surface 与绘制缓冲 |
| Scene Memory | SceneSnapshot、SceneGraph | Snapshot 保留与结构共享 |
| Worker Memory | Worker 内部数据、Message Buffer | Worker 所有权和任务生命周期 |
| GPU Memory | Buffer、Texture、Framebuffer | GPU 资源分配和释放 |
| Pipeline Memory | Shader、Program、Pipeline、BindGroup | 编译对象和后端缓存 |
| Cache Memory | Geometry Cache、Material Cache | 容量、淘汰和失效 |
| Browser-managed Memory | 字体、图像解码、浏览器内部资源 | 间接观测和生命周期管理 |

### 3.2 内存统计可信度

所有内存指标必须带有可信度标识：

```ts
type MeasurementConfidence =
  | "measured"
  | "estimated"
  | "unknown";

interface MemoryMeasurement {
  domain: MemoryDomain;
  bytes?: number;
  confidence: MeasurementConfidence;
  source: string;
  timestamp: number;
}
```

规则：

- `measured` 表示通过可靠接口获得的测量值。
- `estimated` 表示根据资源尺寸、格式或数量推算。
- `unknown` 表示无法获得可靠数值。
- 不得将估算 GPU 内存标记为实测值。
- 不得将 JS 对象数量直接换算为精确 Heap 字节数。

### 3.3 浏览器观测限制

`performance.memory` 并非标准化的跨浏览器内存接口，不能作为通用基础设施。

`performance.measureUserAgentSpecificMemory()` 在部分环境中可用，并受安全上下文、浏览器实现及其他运行条件限制。

GPU Buffer、Texture 和浏览器内部资源的实际占用通常无法被应用完整、精确地读取。

因此，系统必须允许部分指标为 Estimated 或 Unknown。

---

## 4. 统一资源模型

### 4.1 ResourceDescriptor

资源描述必须与具体后端句柄分离。

```ts
interface ResourceDescriptor {
  resourceId: string;
  resourceType: ResourceType;
  version: number;

  ownerId: string;
  scope: ResourceScope;

  recoverable: boolean;
  estimatedBytes?: number;

  dependencies: string[];
  metadata?: Record<string, unknown>;
}
```

`ResourceDescriptor` 用于描述资源身份、类型、版本、所有权、范围和恢复能力。

不得将 WebGLTexture、GPUBuffer、CanvasRenderingContext2D 等后端对象直接写入通用描述模型。

### 4.2 ResourceHandle

```ts
interface ResourceHandle<T = unknown> {
  resourceId: string;
  version: number;
  resourceType: ResourceType;

  state: ResourceState;

  get(): T;
  isValid(): boolean;
  dispose(): Promise<void>;
}
```

要求：

1. Handle 必须能够判断资源是否有效。
2. 已释放资源不得继续通过 Handle 正常访问。
3. Handle 的重复释放必须幂等。
4. 后端句柄不得越过资源管理边界被随意共享。
5. 资源失效后，旧 Handle 必须能够被识别为无效。

### 4.3 ResourceType

```ts
type ResourceType =
  | "geometry"
  | "buffer"
  | "texture"
  | "image"
  | "image-bitmap"
  | "canvas"
  | "offscreen-canvas"
  | "framebuffer"
  | "shader"
  | "program"
  | "pipeline"
  | "bind-group"
  | "font"
  | "path"
  | "scene-snapshot"
  | "worker-buffer"
  | "custom";
```

资源类型应允许扩展，但扩展类型必须提供生命周期和释放契约。

### 4.4 ResourceState

```ts
type ResourceState =
  | "created"
  | "allocated"
  | "ready"
  | "in-use"
  | "idle"
  | "evicting"
  | "disposed"
  | "lost"
  | "recovering"
  | "failed";
```

状态转换：

```text
Created
   |
Allocated
   |
Ready <-------- Recovering
   |                  ^
InUse                |
   |                  |
Idle ------------ Lost
   |
Evicting
   |
Disposed

任意创建或恢复阶段均可能进入 Failed
```

不允许从 `disposed` 直接恢复为 `ready`。

恢复必须创建新的资源实例或新的有效资源版本。

---

## 5. 资源所有权与引用管理

### 5.1 ResourceOwner

```ts
interface ResourceOwner {
  ownerId: string;
  ownerType:
    | "runtime"
    | "scene"
    | "renderer"
    | "worker"
    | "frame"
    | "cache"
    | "external";
}
```

每项资源必须具有一个明确的主所有者。

资源可被多个消费者使用，但使用权不等于所有权。

### 5.2 ResourceReference

```ts
interface ResourceReference {
  resourceId: string;
  consumerId: string;
  acquiredAt: number;
  purpose?: string;
}
```

资源消费者不得在未取得有效引用或租约的情况下长期持有资源。

### 5.3 ResourceLease

```ts
interface ResourceLease {
  resourceId: string;
  leaseId: string;
  holderId: string;
  expiresAt?: number;

  release(): void;
}
```

Lease 用于表达受控使用权。

要求：

- Lease 的释放必须幂等。
- Lease 超期应产生诊断信息。
- Lease 不得自动改变资源主所有权。
- 资源处于有效 Lease 使用期间不得直接回收。
- 对于长生命周期资源，可不设置自动过期时间，但必须具备显式释放路径。

### 5.4 所有权转移

所有权转移必须通过统一操作完成：

```ts
interface ResourceTransferRequest {
  resourceId: string;
  sourceOwnerId: string;
  targetOwnerId: string;
  transferId: string;
}
```

转移必须具备：

1. 来源所有者验证。
2. 目标所有者验证。
3. 资源状态验证。
4. 所有权更新。
5. 转移结果确认。
6. 失败后的状态恢复或隔离处理。

不得通过直接传递后端对象引用绕过所有权协议。

---

## 6. Resource Scope 生命周期

### 6.1 Scope 分类

```ts
type ResourceScope =
  | "frame"
  | "render-graph"
  | "scene-snapshot"
  | "runtime"
  | "worker"
  | "persistent";
```

| Scope | 生命周期 | 典型资源 |
|---|---|---|
| Frame | 单帧执行期间 | 临时 Buffer、Frame Scratch |
| RenderGraph | 单次图执行或图版本 | Pass 临时资源 |
| SceneSnapshot | Snapshot 存续期间 | 几何派生缓存 |
| Runtime | Runtime 实例生命周期 | Renderer 常驻资源 |
| Worker | Worker 实例生命周期 | Worker 私有 Buffer |
| Persistent | 显式持久化策略 | 可复用资源数据 |

### 6.2 Scope 关闭规则

Scope 关闭时：

- 禁止创建新的子资源。
- 释放该 Scope 独占的临时资源。
- 对共享资源释放当前 Scope 持有的引用。
- 等待必要的异步释放操作。
- 清理资源注册和诊断记录。
- 记录无法释放或仍被引用的资源。

### 6.3 Scope 管理接口

```ts
interface ResourceScopeHandle {
  scopeId: string;
  scope: ResourceScope;

  register(resourceId: string): void;
  acquire(resourceId: string): ResourceLease;

  close(): Promise<void>;
  isClosed(): boolean;
}
```

`close()` 必须幂等。

Scope 不得在尚有必须完成的资源操作时直接销毁底层资源。

---

## 7. CPU 与 GPU 资源治理

### 7.1 逻辑资源与后端资源分离

```text
Resource Descriptor
        |
Resource Manager
        |
Backend Resource Adapter
        |
Backend Handle
        |
CPU / GPU / Browser Resource
```

逻辑资源身份必须稳定，后端句柄允许在 Renderer 切换或设备恢复后重新创建。

### 7.2 CPU 资源

重点治理：

- ArrayBuffer。
- TypedArray。
- DataView。
- ImageData。
- ImageBitmap。
- Path2D。
- 字体与图像解码结果。
- SceneSnapshot 派生数据。

对于大型二进制资源，优先考虑：

- Buffer Pool。
- TypedArray 复用。
- 合理的分块处理。
- 避免无意义的数据复制。
- 明确 Transferable 所有权。
- 在资源不再需要时及时解除引用。

Buffer Pool 必须有最大容量和淘汰策略，不得无限保留历史分配。

### 7.3 GPU 资源

重点治理：

- GPUBuffer。
- GPUTexture。
- GPUTextureView。
- GPU Sampler。
- WebGLBuffer。
- WebGLTexture。
- WebGLFramebuffer。
- WebGLRenderbuffer。
- WebGLProgram。
- Shader 和 Pipeline。

GPU 资源必须通过 Backend Resource Adapter 管理。

不得将后端资源的创建和释放散布在任意业务代码中。

### 7.4 GPU 资源恢复

GPU 资源恢复应依赖可重建信息：

- ResourceDescriptor。
- CPU 侧源数据或可重新获取的资源引用。
- Shader/WGSL 源码或版本化 Pipeline 描述。
- Buffer/Texture 创建参数。
- 资源依赖关系。

不可恢复资源必须明确标记：

```ts
recoverable: false
```

设备丢失后，不得假定原 GPU 句柄仍然有效。

---

## 8. 资源缓存体系

### 8.1 缓存架构

```text
Cache Manager
   |
   +-- Geometry Cache
   +-- Pattern Cache
   +-- Layout Cache
   +-- Color Cache
   +-- Material Cache
   +-- Image Cache
   +-- Font Cache
   +-- Shader Cache
   +-- Pipeline Cache
   +-- GPU Resource Cache
```

缓存应按资源语义和生命周期划分命名空间。

不得建立一个没有边界、没有容量策略的全局对象缓存。

### 8.2 CacheKey

```ts
interface CacheKey {
  namespace: string;
  resourceType: ResourceType;
  contentHash: string;
  version: string;
  backend?: string;
  capabilityProfile?: string;
}
```

CacheKey 必须能够区分：

- 资源类型。
- 资源内容。
- 规范或算法版本。
- 后端差异。
- 必要的设备能力差异。

不得仅使用随机 ID 作为内容缓存的唯一键。

### 8.3 CacheEntry

```ts
interface CacheEntry<T = unknown> {
  key: CacheKey;
  value: T;

  estimatedBytes: number;
  createdAt: number;
  lastAccessedAt: number;
  accessCount: number;

  pinned: boolean;
  dependencies: string[];
}
```

### 8.4 缓存策略

系统至少支持：

| 策略 | 适用场景 |
|---|---|
| LRU | 通用资源缓存 |
| LFU | 高频重复访问资源 |
| Cost-aware | 创建成本较高的资源 |
| TTL | 有时效性的缓存 |
| Explicit | 由调用方明确管理 |
| No-cache | 一次性或不可复用资源 |

默认采用 LRU 与 Cost-aware 相结合的策略。

缓存淘汰必须考虑资源重新生成成本、内存占用、依赖关系和当前引用状态。

### 8.5 缓存容量

每个缓存命名空间必须定义：

- 最大条目数。
- 最大估算字节数。
- 软容量阈值。
- 硬容量阈值。
- 淘汰策略。
- 是否允许固定资源。
- 淘汰失败处理。

缓存容量不得被当作整个进程的内存硬限制。

### 8.6 并发创建去重

相同 CacheKey 的并发请求应支持创建去重。

```ts
interface CacheManager {
  get<T>(key: CacheKey): T | undefined;

  getOrCreate<T>(
    key: CacheKey,
    factory: () => Promise<T>
  ): Promise<T>;

  invalidate(key: CacheKey): Promise<void>;
  clear(namespace?: string): Promise<void>;

  getStats(): CacheStatistics;
}
```

并发创建失败时，必须清理对应的待处理状态，允许后续请求重新尝试。

### 8.7 缓存失效

缓存失效应考虑：

- Scene Revision。
- Semantic Layer Version。
- Resource Version。
- Geometry/Material 依赖变化。
- Renderer Backend 变化。
- Capability Profile 变化。
- Shader/Pipeline 版本变化。

缓存失效不得依赖不透明的隐式全局状态。

---

## 9. 内存预算与分配控制

### 9.1 预算层级

```text
Global Budget
   |
   +-- Runtime Budget
   |      +-- Scene Budget
   |      +-- Renderer Budget
   |      +-- Cache Budget
   |
   +-- Worker Budget
   |
   +-- GPU Budget
   |
   +-- Frame Temporary Budget
```

预算层级用于组织资源分配策略。

各层预算可能共享底层内存，因此不得简单累加并宣称等于实际系统内存使用量。

### 9.2 ResourceBudget

```ts
interface ResourceBudget {
  budgetId: string;
  scope: ResourceScope;

  softLimitBytes: number;
  hardLimitBytes: number;

  currentEstimatedBytes: number;
  reservedBytes: number;
}
```

`currentEstimatedBytes` 只表达管理器跟踪的资源估算值，不代表系统精确物理内存占用。

### 9.3 分配前检查

资源分配前必须执行：

1. 资源描述验证。
2. 资源预算检查。
3. 依赖资源检查。
4. 并发分配检查。
5. 是否存在可复用缓存。
6. 是否需要淘汰或降级。
7. 是否允许本次分配。

### 9.4 超预算处理

| 状态 | 处理方式 |
|---|---|
| 正常 | 正常分配 |
| 接近软限制 | 触发诊断和预回收 |
| 超过软限制 | 执行缓存淘汰 |
| 接近硬限制 | 限制低优先级分配 |
| 超过硬限制 | 拒绝、降级或背压 |
| 资源不可恢复 | 进入明确失败状态 |

不得将内存不足处理为静默失败。

### 9.5 Reservation

对于大型资源创建，应允许预留预算：

```ts
interface ResourceReservation {
  reservationId: string;
  estimatedBytes: number;

  commit(actualEstimatedBytes?: number): void;
  release(): void;
}
```

Reservation 必须支持幂等释放。

资源创建失败后必须释放预留预算。

---

## 10. 缓存淘汰与资源回收

### 10.1 Eviction Policy

资源回收优先级应综合：

1. 是否正在使用。
2. 是否存在有效 Lease。
3. 是否可重新生成。
4. 最近访问时间。
5. 访问频率。
6. 资源占用估算。
7. 重建成本。
8. 是否被显式固定。

不得只按创建时间淘汰资源。

### 10.2 淘汰流程

```text
Select Candidate
      |
Validate Eligibility
      |
Mark Evicting
      |
Release Cache Reference
      |
Check Active Leases
      |
Dispose Backend Resource
      |
Update Budget
      |
Record Eviction Result
```

如果存在有效 Lease，默认跳过该资源或推迟淘汰。

### 10.3 资源回收接口

```ts
interface ResourceEvictor {
  selectCandidates(
    budget: ResourceBudget
  ): Promise<string[]>;

  evict(
    resourceId: string
  ): Promise<EvictionResult>;
}

interface EvictionResult {
  resourceId: string;
  success: boolean;
  releasedEstimatedBytes: number;
  reason?: string;
}
```

### 10.4 资源释放顺序

存在依赖关系时，应优先释放依赖方，再释放被依赖资源。

例如：

```text
Render Target
    |
Framebuffer Attachment
    |
Texture
    |
Underlying Source Data
```

具体释放顺序必须由资源依赖图确定，不得将示意顺序当成所有后端的固定销毁顺序。

---

## 11. Transferable 与跨线程所有权

### 11.1 支持对象

重点治理：

- ArrayBuffer。
- MessagePort。
- ImageBitmap。
- OffscreenCanvas。
- 其他符合平台 Transferable 契约的对象。

### 11.2 转移语义

Transferable 转移不是普通对象共享。

对于 ArrayBuffer，转移后发送方原 Buffer 将进入 detached 状态。

对于 OffscreenCanvas，转移后 Canvas 控制权发生变化，发送方不得继续假设拥有可绘制的控制权。

对于 ImageBitmap，必须明确转移前后的释放责任。

### 11.3 Transfer Contract

```ts
interface TransferContract {
  transferId: string;
  resourceId: string;

  sourceOwnerId: string;
  targetOwnerId: string;

  transferState:
    | "pending"
    | "transferred"
    | "acknowledged"
    | "failed";
}
```

### 11.4 转移流程

```text
Prepare Transfer
      |
Validate Ownership
      |
Validate Transferability
      |
Send Transfer
      |
Target Acknowledgement
      |
Commit Ownership
```

必须处理：

- 转移失败。
- Worker 崩溃。
- 目标端初始化失败。
- 转移后未确认。
- 重复确认。
- 发送方仍尝试访问已转移资源。

所有权提交策略必须与平台实际转移语义一致，不能通过逻辑状态回滚恢复已经 detached 的对象。

### 11.5 SharedArrayBuffer

SharedArrayBuffer 仅作为可选能力。

使用前必须验证运行环境是否满足跨源隔离等安全要求，包括适用环境中的 COOP/COEP 配置。

必须明确：

- SharedArrayBuffer 的共享范围。
- Atomics 同步协议。
- 读写所有权约定。
- 生命周期结束条件。
- Worker 退出后的清理策略。

不得默认使用 SharedArrayBuffer 作为所有 Worker 通信的基础。

---

## 12. 垃圾回收与确定性释放

### 12.1 GC 边界

JavaScript GC 负责回收不再可达的 JavaScript 对象。

它不能替代引擎对以下资源的显式生命周期管理：

- WebGL 资源。
- WebGPU 资源。
- ImageBitmap。
- Worker。
- OffscreenCanvas。
- 其他具有专门释放契约的资源。

### 12.2 FinalizationRegistry

`FinalizationRegistry` 只能用于辅助诊断或兜底清理。

不得依赖它实现确定性的资源释放。

原因包括：

- 回调执行时间不确定。
- 回调可能长时间不执行。
- 页面关闭或进程终止时不保证执行。
- 不适合承担资源依赖顺序控制。

### 12.3 显式释放

所有可显式释放的资源必须具有明确释放入口。

建议采用：

```ts
interface Disposable {
  dispose(): void | Promise<void>;
}
```

释放必须满足：

1. 幂等。
2. 有明确所有者。
3. 有错误处理。
4. 有状态检查。
5. 有必要的异步完成机制。
6. 释放后不能继续使用旧句柄。

---

## 13. 内存泄漏检测与诊断

### 13.1 泄漏分类

| 类别 | 典型问题 |
|---|---|
| JS Object Leak | 对象持续被引用 |
| Buffer Leak | ArrayBuffer 未释放或长期保留 |
| Image Leak | ImageBitmap 未关闭 |
| Canvas Leak | Canvas/OffscreenCanvas 长期存活 |
| GPU Leak | Buffer/Texture 未释放 |
| Worker Leak | Worker 未终止 |
| Cache Leak | 缓存持续增长 |
| Snapshot Leak | 历史 Snapshot 被无意保留 |
| Lease Leak | Lease 长期未释放 |
| Listener Leak | 事件监听器未解除 |
| Dependency Leak | 资源依赖关系无法解除 |

### 13.2 Resource Diagnostics

```ts
interface ResourceDiagnostics {
  totalResources: number;
  activeResources: number;
  idleResources: number;
  lostResources: number;
  failedResources: number;

  estimatedBytes: number;
  resourceCounts: Record<string, number>;

  activeLeases: number;
  overdueLeases: number;

  pendingDisposals: number;
  failedDisposals: number;
}
```

所有估算值必须注明统计范围和可信度。

### 13.3 泄漏检测策略

至少支持：

- 资源数量趋势分析。
- 资源分配与释放计数对比。
- Lease 超期检测。
- 长期未访问缓存分析。
- Worker 创建与终止数量对比。
- GPU 资源分配与释放计数对比。
- Snapshot 保留时间分析。
- Scope 关闭后的资源残留检查。

### 13.4 诊断事件

```ts
type ResourceEventType =
  | "resource.created"
  | "resource.allocated"
  | "resource.acquired"
  | "resource.released"
  | "resource.transferred"
  | "resource.lost"
  | "resource.recovered"
  | "resource.evicted"
  | "resource.disposed"
  | "resource.dispose.failed"
  | "resource.budget.warning"
  | "resource.budget.exceeded"
  | "resource.lease.overdue";
```

诊断事件不得无界积累。

必须支持采样、限流和诊断级别控制。

---

## 14. Runtime 关闭与资源清理

### 14.1 关闭顺序

Runtime 关闭必须协调以下对象：

1. 拒绝新的任务和资源分配。
2. 停止 Frame Scheduler。
3. 取消尚未执行的任务。
4. 等待必要的在途操作。
5. 停止 Worker。
6. 释放 Frame 和 RenderGraph Scope。
7. 释放 Renderer 资源。
8. 清理 Runtime 级缓存。
9. 释放剩余 Runtime 资源。
10. 解除事件监听和外部引用。
11. 生成最终资源诊断报告。
12. 标记 Runtime 为 Disposed。

### 14.2 异步关闭

```ts
interface ResourceManager {
  allocate(
    descriptor: ResourceDescriptor
  ): Promise<ResourceHandle>;

  acquire(
    resourceId: string,
    consumerId: string
  ): ResourceLease;

  release(
    resourceId: string
  ): Promise<void>;

  disposeScope(
    scopeId: string
  ): Promise<void>;

  disposeAll(): Promise<void>;

  getDiagnostics(): ResourceDiagnostics;
}
```

`disposeAll()` 必须支持重复调用。

在关闭超时情况下，应产生明确诊断，不得将未完成的释放操作伪装为成功。

### 14.3 部分失败

单个资源释放失败不得阻止其他独立资源继续清理。

资源清理应采用尽可能完整的失败隔离策略。

最终结果必须区分：

- 全部释放成功。
- 部分释放失败。
- 存在未完成操作。
- 资源状态未知。

---

## 15. 错误模型

建议统一错误码：

| 错误码 | 含义 |
|---|---|
| GAQ-MEM-001 | Resource Not Found |
| GAQ-MEM-002 | Resource Already Disposed |
| GAQ-MEM-003 | Resource Allocation Failed |
| GAQ-MEM-004 | Resource Budget Exceeded |
| GAQ-MEM-005 | Resource Ownership Mismatch |
| GAQ-MEM-006 | Resource Lease Invalid |
| GAQ-MEM-007 | Resource Transfer Failed |
| GAQ-MEM-008 | Resource Recovery Failed |
| GAQ-MEM-009 | Resource Disposal Failed |
| GAQ-MEM-010 | Cache Capacity Exceeded |
| GAQ-MEM-011 | Cache Creation Failed |
| GAQ-MEM-012 | Resource Dependency Conflict |
| GAQ-MEM-013 | Resource State Invalid |
| GAQ-MEM-014 | Resource Scope Closed |
| GAQ-MEM-015 | Resource Reservation Invalid |
| GAQ-MEM-016 | Resource Leak Suspected |

错误对象应包含：

```ts
interface ResourceError {
  code: string;
  message: string;

  resourceId?: string;
  ownerId?: string;
  scopeId?: string;

  recoverable: boolean;
  cause?: unknown;
}
```

错误消息不得暴露敏感的内部数据或未经授权的外部资源内容。

---

## 16. 测试与验收

### 16.1 测试分层

| 层级 | 测试重点 |
|---|---|
| Unit | Resource State、Cache、Lease |
| Contract | Resource Manager、Handle、Scope |
| Integration | Runtime 与 Renderer 资源协作 |
| Worker | Transferable 所有权和故障 |
| GPU | Context/Device Lost 和恢复 |
| Stress | 长时间资源分配和释放 |
| Leak | 资源残留和增长趋势 |
| Recovery | 部分失败和重新创建 |

### 16.2 验收标准

| 编号 | 验收要求 |
|---|---|
| MEM-001 | 所有受管资源具有稳定身份 |
| MEM-002 | 所有受管资源具有明确所有者 |
| MEM-003 | Resource State 转换符合状态机 |
| MEM-004 | 重复释放保持幂等 |
| MEM-005 | 已释放 Handle 不可继续有效访问 |
| MEM-006 | Scope 关闭后不允许继续创建资源 |
| MEM-007 | Scope 关闭后正确释放独占资源 |
| MEM-008 | 共享资源引用得到正确维护 |
| MEM-009 | Lease 释放正确 |
| MEM-010 | Lease 超期能够产生诊断 |
| MEM-011 | CacheKey 包含必要版本信息 |
| MEM-012 | 相同 CacheKey 并发创建能够去重 |
| MEM-013 | 缓存具有明确容量边界 |
| MEM-014 | 缓存淘汰不破坏有效引用 |
| MEM-015 | 缓存失效能够传播到相关派生资源 |
| MEM-016 | 预算不足时执行明确策略 |
| MEM-017 | Reservation 能够正确提交和释放 |
| MEM-018 | Buffer Pool 不发生无界增长 |
| MEM-019 | Transferable 转移后所有权明确 |
| MEM-020 | 转移失败不会伪造所有权成功 |
| MEM-021 | ImageBitmap 在生命周期结束后正确关闭 |
| MEM-022 | GPU 资源能够显式释放 |
| MEM-023 | Context Lost 后旧资源句柄失效 |
| MEM-024 | 可恢复资源能够依据描述重建 |
| MEM-025 | 不可恢复资源能够明确报告失败 |
| MEM-026 | Worker 关闭后不残留受管任务资源 |
| MEM-027 | Runtime 关闭能够执行完整清理流程 |
| MEM-028 | 单项释放失败不阻断其他独立资源清理 |
| MEM-029 | 内存统计正确区分 Measured、Estimated、Unknown |
| MEM-030 | 长时间压力测试不存在持续无界增长 |
| MEM-031 | 资源泄漏诊断能够识别模拟泄漏 |
| MEM-032 | 资源依赖关系能够按照安全顺序释放 |
| MEM-033 | SharedArrayBuffer 不可用时能够安全降级 |
| MEM-034 | FinalizationRegistry 不承担确定性释放职责 |
| MEM-035 | 资源管理不会破坏 Renderer Conformance |

### 16.3 压力测试场景

至少建立以下测试：

- 连续创建和销毁大量 Scene。
- 连续切换 Renderer Backend。
- 大量 Geometry 和 Texture 重建。
- 多 Worker 并行传输 Buffer。
- 长时间连续帧渲染。
- 高缓存命中与高缓存淘汰压力。
- GPU Context Lost 和恢复。
- Worker 崩溃及重建。
- Runtime 重复创建和销毁。
- 大量 Snapshot 创建、提交和回收。

测试应比较资源数量、估算内存趋势、释放计数和失败率，而不能仅凭一次内存快照判定是否泄漏。

---

## 17. 分阶段实施计划

### M1：资源模型与生命周期

- 建立 ResourceDescriptor。
- 建立 ResourceHandle。
- 建立 ResourceState。
- 建立 ResourceOwner。
- 建立 ResourceScope。
- 建立显式释放机制。
- 建立资源注册表。

**完成标准：** 核心资源具有统一身份、所有权和生命周期。

### M2：缓存与预算治理

- 建立 Cache Manager。
- 建立 CacheKey 和 CacheEntry。
- 实现 LRU 与容量限制。
- 建立 ResourceBudget。
- 实现 Reservation。
- 实现预算超限策略。

**完成标准：** 缓存和资源分配具备可控容量。

### M3：Renderer 与 GPU 资源集成

- 集成 Canvas2D 资源。
- 集成 WebGL 资源。
- 集成 WebGPU 资源。
- 建立 Backend Resource Adapter。
- 实现 Context/Device Lost 处理。
- 实现资源恢复和销毁。

**完成标准：** Renderer 资源生命周期统一受资源管理体系约束。

### M4：Worker 与 Transferable 集成

- 建立 Transfer Contract。
- 实现资源所有权转移。
- 集成 ImageBitmap。
- 集成 ArrayBuffer。
- 集成 OffscreenCanvas。
- 完善 Worker 退出和故障恢复。

**完成标准：** 跨线程资源转移可验证、可追踪、可恢复或可明确失败。

### M5：诊断与质量治理

- 建立 Resource Diagnostics。
- 建立泄漏检测。
- 建立资源趋势分析。
- 建立长期压力测试。
- 建立 Runtime 清理报告。
- 接入 CI 质量门禁。

**完成标准：** 资源治理具备可观测、可验证和可回归能力。

---

## 18. 架构禁止事项

禁止：

1. 在业务代码中随意创建和释放 GPU 资源。
2. 将后端私有句柄暴露为公共领域模型。
3. 依赖 GC 代替显式资源释放。
4. 依赖 FinalizationRegistry 保证释放时机。
5. 创建无容量上限的缓存。
6. 允许 Buffer Pool 无界增长。
7. 在资源仍被有效使用时强制淘汰。
8. 将 Transferable 当作普通对象共享。
9. 假定 Worker 崩溃后资源仍然可用。
10. 假定 GPU 资源可以在设备丢失后继续使用。
11. 将估算内存当成实测内存。
12. 将浏览器私有内存统计接口当成跨平台保证。
13. 通过全局清空缓存解决所有资源泄漏。
14. 忽略资源依赖关系直接释放底层资源。
15. 在 Runtime 关闭时跳过资源清理。
16. 将资源释放失败静默处理。
17. 在资源预算不足时无限重试分配。
18. 在没有安全约束时默认启用 SharedArrayBuffer。

---

## 19. 架构决策记录

### ADR-MEM-001：统一资源身份

**决策：** 所有受管资源具有稳定 Resource ID 和版本。

### ADR-MEM-002：显式生命周期管理

**决策：** 资源释放必须有确定的显式入口，GC 仅作为辅助机制。

### ADR-MEM-003：逻辑资源与后端资源分离

**决策：** Resource Descriptor 与 Backend Handle 分离。

### ADR-MEM-004：统一资源预算

**决策：** 通过层级预算、软硬限制和资源预留实施治理。

### ADR-MEM-005：缓存有界化

**决策：** 所有受管缓存必须定义容量和淘汰策略。

### ADR-MEM-006：Transferable 所有权显式化

**决策：** 跨线程转移必须具有可验证的所有权变化和确认机制。

### ADR-MEM-007：GPU 资源可恢复性分类

**决策：** GPU 资源必须明确标记可恢复或不可恢复。

### ADR-MEM-008：内存指标可信度

**决策：** 统一区分实测、估算和未知，不将推算结果伪装为精确测量。

---

## 20. 冻结建议

建议冻结以下架构基线：

1. Resource Model 作为跨模块统一资源抽象。
2. Resource Owner 作为资源生命周期责任主体。
3. Resource Scope 作为批量资源释放边界。
4. Resource Lease 作为共享使用权管理机制。
5. Cache Manager 作为统一缓存治理入口。
6. Resource Budget 作为资源分配约束。
7. Backend Resource Adapter 作为后端资源隔离层。
8. Transfer Contract 作为跨线程资源所有权协议。
9. Resource Diagnostics 作为资源健康度观测入口。
10. Explicit Disposal 作为资源释放的基本原则。

以上决策为 V1.0 Proposed 基线，经过实现验证和测试后再进入 Frozen 状态。

---

## 21. 最终规范结论

GAQ-06-05 建立了 Generative Geometric Art Engine 的统一内存和资源治理基础。

其核心不是试图精确控制浏览器或 GPU 的全部内存，而是建立可管理、可观测、可回收、可恢复的资源生命周期体系。

通过资源身份、所有权、Scope、Lease、缓存、预算、Transferable 协议和诊断体系，使 Runtime、Renderer、Worker 与 Scene 能够遵循统一的资源治理契约。

**最终原则：资源必须有所有者，分配必须有预算，使用必须有边界，释放必须可验证，恢复必须有依据。**