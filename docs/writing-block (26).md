# GAQ-04-07：Renderer 资源管理与生命周期规范

| 属性 | 内容 |
|---|---|
| 文档编号 | GAQ-04-07 |
| 文档名称 | Renderer 资源管理与生命周期规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 文档状态 | Proposed |
| 所属系列 | GAQ-04 Renderer 治理 |
| 前置规范 | GAQ-04-01 至 GAQ-04-06 |
| 后续规范 | GAQ-04-08 Renderer 执行调度与帧渲染规范 |

---

## 1. 概述

### 1.1 建设背景

Canvas2D、WebGL 和 WebGPU Renderer 均需要管理不同类型的渲染资源。

这些资源具有不同的创建成本、使用周期、所有权和释放机制。

如果缺少统一的资源管理体系，容易产生：

- GPU Buffer、Texture 和 Pipeline 重复创建。
- Canvas Path、Gradient 和 ImageBitmap 缺少缓存策略。
- Renderer 切换后遗留旧后端资源。
- Scene 销毁时资源释放不完整。
- 多 Runtime 实例之间错误共享资源。
- 异步资源创建与 Runtime 销毁发生竞态。
- GPU Device Lost 后资源无法正确恢复。
- 临时渲染目标长期占用显存。
- Worker 和主线程之间的资源所有权不明确。

本规范建立统一的 Renderer Resource Management 与 Lifecycle 体系。

### 1.2 建设目标

1. 建立跨后端统一的资源领域模型。
2. 明确资源创建、持有、共享、引用和释放规则。
3. 建立资源生命周期状态机。
4. 建立分层资源池与缓存。
5. 建立资源预算和淘汰策略。
6. 支持 Canvas2D、WebGL、WebGPU 的后端资源管理。
7. 支持 Renderer Switch 和 Device Recovery。
8. 支持异步资源创建和销毁竞态控制。
9. 支持多 Runtime 实例隔离。
10. 建立资源诊断、统计和泄漏检测机制。

### 1.3 核心原则

- **所有权明确**：每项资源必须具有明确的所有者。
- **生命周期完整**：资源必须经历可追踪的创建和释放过程。
- **引用安全**：共享资源不得被任一消费者擅自销毁。
- **后端隔离**：底层资源由对应 Backend 管理。
- **预算约束**：资源分配必须受到预算控制。
- **可恢复性**：可重建资源必须保留足够的重建信息。
- **确定性释放**：不得依赖垃圾回收作为主要释放机制。
- **异步安全**：资源创建与释放必须处理并发竞态。
- **实例隔离**：不同 Runtime 的资源不得意外互相污染。

---

## 2. 架构定位

### 2.1 总体架构

```text
GenerativeArtInstance
        |
      Runtime
        |
  Renderer Manager
        |
 Resource Coordinator
        |
 +------+-------------------+
 |      |                   |
Resource Registry      Resource Budget
 |      |                   |
Resource Cache       Eviction Manager
 |                          |
Resource Pool          Diagnostics
 |
Backend Resource Manager
 |
 +-------------+-------------+
 |             |             |
Canvas2D      WebGL         WebGPU
Resources     Resources     Resources
```

### 2.2 模块职责

| 模块 | 职责 |
|---|---|
| Resource Coordinator | 统一协调资源操作 |
| Resource Registry | 记录资源身份和状态 |
| Resource Manager | 管理资源创建、引用和释放 |
| Resource Cache | 管理可复用资源 |
| Resource Pool | 管理可复用对象与分配单元 |
| Resource Budget | 管理资源使用额度 |
| Eviction Manager | 执行资源淘汰 |
| Backend Resource Manager | 管理具体后端资源 |
| Resource Diagnostics | 提供资源状态和泄漏诊断 |

### 2.3 后端资源隔离

通用 Resource Manager 不应直接操作 WebGL 或 WebGPU 对象。

具体后端负责：

- 创建原生资源。
- 维护原生资源引用。
- 执行后端资源释放。
- 处理 Device Lost。
- 处理 Context Lost。
- 实现后端特定资源恢复。

通用层负责：

- 生命周期。
- 资源身份。
- 逻辑引用。
- 预算。
- 缓存。
- 资源依赖。
- 诊断。

---

## 3. Resource Domain Model

### 3.1 Resource 本体

Resource 表示 Renderer 执行过程中创建、持有或引用的可管理对象。

资源分为：

| 类别 | 示例 |
|---|---|
| Geometry Resource | Vertex Data、Path、Geometry Buffer |
| Shader Resource | Shader Module、Program |
| Pipeline Resource | Render Pipeline、Pipeline State |
| Texture Resource | Texture、ImageBitmap |
| Buffer Resource | Vertex Buffer、Uniform Buffer |
| Render Target | Framebuffer、OffscreenCanvas |
| Material Resource | Gradient、Pattern、Material State |
| Text Resource | Font、Glyph Cache、Text Metrics |
| Temporary Resource | Staging Buffer、Temporary Texture |
| Execution Resource | Command Buffer、Worker Transfer Handle |

### 3.2 Resource Identity

```typescript
interface ResourceIdentity {
  resourceId: string;

  resourceType: string;

  backendType: RendererBackendType;

  runtimeId: string;

  ownerId?: string;

  generation: number;
}
```

`resourceId` 在同一个 Runtime 生命周期内必须唯一。

`generation` 用于区分资源销毁后重新创建的实例。

### 3.3 Resource Descriptor

```typescript
interface ResourceDescriptor {
  identity: ResourceIdentity;

  descriptorVersion: string;

  label?: string;

  source?: ResourceSourceDescriptor;

  dependencies?: string[];

  allocation?: ResourceAllocationInfo;

  recovery?: ResourceRecoveryDescriptor;

  metadata?: Record<string, unknown>;
}
```

### 3.4 Resource Handle

```typescript
interface ResourceHandle<T = unknown> {
  resourceId: string;

  generation: number;

  resourceType: string;

  backendType: RendererBackendType;

  get(): T;

  isValid(): boolean;

  retain(): ResourceHandle<T>;

  release(): void;
}
```

Resource Handle 是逻辑访问凭证，不代表底层原生资源可以直接暴露给任意模块。

### 3.5 Resource Metadata

资源元数据至少包含：

- 创建时间。
- 最后使用时间。
- 最后访问帧。
- 当前引用数量。
- 估算字节数。
- 所属 Runtime。
- 所属 Backend。
- 是否可恢复。
- 是否可淘汰。
- 是否正在释放。

---

## 4. Resource Ownership

### 4.1 所有权模型

资源所有权采用明确的 Owner 与 Reference 分离模型。

```text
Runtime
  |
  +-- Renderer
  |     |
  |     +-- Backend Resources
  |
  +-- Scene
  |     |
  |     +-- Scene Resources
  |
  +-- Resource Cache
  |
  +-- Temporary Resource Scope
```

### 4.2 Owner 类型

| Owner | 生命周期 |
|---|---|
| Runtime Owner | Runtime 实例生命周期 |
| Renderer Owner | Renderer 实例生命周期 |
| Scene Owner | Scene 资源绑定周期 |
| Snapshot Owner | Snapshot 引用周期 |
| Frame Owner | 单帧执行周期 |
| Cache Owner | 缓存保留周期 |
| External Owner | 明确约定的外部持有周期 |

### 4.3 所有权规则

1. 每项资源必须存在一个主要所有者。
2. 允许存在多个逻辑引用者。
3. 引用者不拥有底层资源的最终销毁权。
4. 所有者销毁时必须处理全部子资源。
5. 共享资源必须通过 Resource Manager 管理。
6. 禁止通过多个 Owner 同时管理同一个原生资源的释放权。

### 4.4 Shared Resource

共享资源允许被多个 Scene、Material 或 Render Pass 使用。

例如：

- 共享字体资源。
- 共享 Shader Module。
- 共享 Texture。
- 共享 Geometry Buffer。
- 共享 Pipeline。

共享资源应通过引用计数或等价的显式租约机制管理。

### 4.5 引用计数

```typescript
interface ResourceReferenceState {
  strongReferences: number;

  activeLeases: number;

  cacheReferences: number;
}
```

当有效引用全部归零，且不存在缓存保留策略时，资源可以进入释放流程。

缓存保留不应伪装成业务引用。

### 4.6 Lease 模型

对于临时资源，优先使用 Lease：

```typescript
interface ResourceLease<T> {
  resource: ResourceHandle<T>;

  leaseId: string;

  expiresAt?: number;

  release(): void;
}
```

Lease 用于约束短期资源的使用范围，防止资源长期占用。

---

## 5. Resource Lifecycle

### 5.1 生命周期状态

```typescript
type ResourceLifecycleState =
  | "uninitialized"
  | "creating"
  | "ready"
  | "in-use"
  | "idle"
  | "evicting"
  | "releasing"
  | "released"
  | "lost"
  | "recovering"
  | "failed";
```

### 5.2 状态流转

```text
Uninitialized
      |
   Creating
      |
     Ready
      |
    In Use
      |
     Idle
      |
   Evicting
      |
   Releasing
      |
   Released
```

异常路径：

```text
Creating -----> Failed

Ready --------> Lost

In Use -------> Lost

Lost ---------> Recovering

Recovering ---> Ready

Recovering ---> Failed
```

### 5.3 状态约束

- Creating：资源正在异步或同步创建。
- Ready：资源已创建且可用。
- In Use：资源正在被执行任务使用。
- Idle：当前没有活跃使用者。
- Evicting：资源被选中淘汰。
- Releasing：正在执行底层释放。
- Released：资源已释放，不允许继续访问。
- Lost：底层资源失效。
- Recovering：正在重建资源。
- Failed：创建或恢复失败。

### 5.4 非法状态转换

必须拒绝：

- Released → In Use。
- Releasing → Ready。
- Failed → In Use。
- Lost → Ready（未经过恢复验证）。
- Evicting → In Use（除非明确取消淘汰）。

### 5.5 幂等释放

`release()` 必须具有幂等语义。

重复调用不得导致：

- 重复释放原生资源。
- 引用计数负数。
- 重复触发销毁事件。
- 破坏其他引用者的资源状态。

---

## 6. Resource Manager

### 6.1 核心接口

```typescript
interface RendererResourceManager {
  create<T>(
    descriptor: ResourceDescriptor
  ): Promise<ResourceHandle<T>>;

  get(
    resourceId: string
  ): ResourceHandle | undefined;

  retain<T>(
    handle: ResourceHandle<T>
  ): ResourceHandle<T>;

  release(
    handle: ResourceHandle
  ): Promise<void>;

  invalidate(
    resourceId: string,
    reason: string
  ): void;

  disposeOwner(
    ownerId: string
  ): Promise<void>;

  disposeAll(): Promise<void>;

  getStatistics(): ResourceStatistics;
}
```

### 6.2 创建流程

```text
Resource Descriptor
        |
Validate Descriptor
        |
Resolve Dependencies
        |
Check Budget
        |
Allocate Resource
        |
Register Resource
        |
Validate Result
        |
Publish Resource Handle
```

### 6.3 创建失败

资源创建失败时必须：

1. 记录失败原因。
2. 清理已创建的中间资源。
3. 释放临时分配。
4. 更新资源状态。
5. 传播结构化错误。
6. 保持 Resource Registry 一致。

### 6.4 依赖资源

部分资源依赖其他资源。

例如：

```text
Render Pipeline
    |
    +-- Shader Module
    |
    +-- Bind Group Layout
    |
    +-- Pipeline Layout
```

销毁依赖对象前，必须确认不存在仍然有效的依赖关系。

资源释放顺序应遵循依赖拓扑的逆序。

---

## 7. Resource Cache

### 7.1 缓存目标

缓存用于避免重复创建成本较高、且可安全复用的资源。

缓存不应成为资源所有权不明确的替代方案。

### 7.2 缓存分类

| 缓存 | 内容 |
|---|---|
| Geometry Cache | Path、Geometry Buffer |
| Shader Cache | Shader Module、Program |
| Pipeline Cache | Render Pipeline |
| Texture Cache | Texture、Image Resource |
| Material Cache | Material State、Gradient |
| Text Cache | Glyph、Text Metrics |
| Render Target Cache | 临时渲染目标 |

### 7.3 Cache Key

```typescript
interface ResourceCacheKey {
  resourceType: string;

  backendType: string;

  descriptorHash: string;

  backendVersion?: string;

  featureSetVersion?: string;

  deviceIdentity?: string;
}
```

### 7.4 缓存身份

Cache Key 必须包含所有会影响资源有效性的关键因素。

例如：

- Shader 源码及编译选项。
- Pipeline Layout。
- Texture Format。
- Texture 尺寸。
- Sample Count。
- Blend State。
- Color Format。
- Device Identity。

不得使用不完整的键导致资源错误复用。

### 7.5 缓存失效

以下变化可能触发缓存失效：

- Renderer Backend Switch。
- Device Lost。
- Shader 版本变化。
- Pipeline Descriptor 变化。
- Feature Negotiation 结果变化。
- Resource Format 变化。
- Runtime 配置变化。

### 7.6 缓存淘汰

建议采用以下组合策略：

- LRU：最近最少使用。
- LFU：访问频率。
- Cost-aware：创建成本。
- Size-aware：资源大小。
- Priority-aware：资源优先级。

具体策略应由资源类型决定，不应强制所有资源采用同一种淘汰算法。

---

## 8. Resource Pool

### 8.1 定义

Resource Pool 用于复用创建成本较高、结构稳定的资源。

### 8.2 适用对象

- Render Target。
- Temporary Texture。
- Staging Buffer。
- Geometry Buffer。
- Frame-scoped Temporary Resource。

### 8.3 Pool Key

Pool Key 至少包含：

- Resource Type。
- Width / Height。
- Format。
- Sample Count。
- Usage Flags。
- Backend Identity。

### 8.4 Pool 生命周期

```text
Available
    |
Acquire
    |
In Use
    |
Release Lease
    |
Available
```

### 8.5 Pool 安全约束

- 不允许同时租借同一个独占资源给多个冲突任务。
- 归还资源前必须清理不应保留的状态。
- 资源尺寸和格式必须匹配。
- Device Lost 后必须清理失效对象。
- Pool 必须受到预算限制。
- 超过闲置阈值的资源应进入淘汰流程。

---

## 9. Resource Budget 与内存管理

### 9.1 预算模型

资源预算应至少包含：

```typescript
interface ResourceBudget {
  totalBytes: number;

  textureBytes: number;

  bufferBytes: number;

  renderTargetBytes: number;

  temporaryBytes: number;

  cacheBytes: number;

  reservedBytes: number;
}
```

上述预算属于引擎管理额度，不等于设备实际可用显存。

### 9.2 预算检查

创建资源前应检查：

1. 单项资源是否超过上限。
2. 分类预算是否充足。
3. 总预算是否充足。
4. 是否可以淘汰闲置资源。
5. 是否需要降低资源规格。
6. 是否需要拒绝创建。

### 9.3 资源分配策略

```typescript
type ResourceAllocationPolicy =
  | "strict"
  | "balanced"
  | "adaptive";
```

- Strict：超出预算直接拒绝。
- Balanced：允许淘汰可回收资源后重试。
- Adaptive：允许在明确策略下调整资源规格。

### 9.4 Adaptive Allocation

允许在不破坏语义契约的前提下调整：

- Render Target 分辨率。
- 临时纹理精度。
- 缓存容量。
- 中间 Buffer 数量。
- 离屏处理尺寸。

任何会影响输出质量的调整必须生成诊断。

### 9.5 内存压力

当检测到资源压力时：

1. 停止非必要预分配。
2. 淘汰闲置临时资源。
3. 缩减低优先级缓存。
4. 回收未使用 Render Target。
5. 降低可配置的临时资源规格。
6. 必要时拒绝新资源申请。

不得在资源不足时无限重试。

---

## 10. Canvas2D 资源管理

### 10.1 资源类型

Canvas2D 重点管理：

- Path2D。
- CanvasGradient。
- CanvasPattern。
- ImageBitmap。
- OffscreenCanvas。
- Text Metrics。
- Font Resource。
- Temporary Canvas。
- Image Cache。

### 10.2 Path2D

Path2D 可以按 Geometry Version 和 Transform-independent Geometry Identity 缓存。

如果路径数据发生变化，旧缓存必须失效。

### 10.3 Gradient 与 Pattern

Gradient 和 Pattern 应由 Material Resource Manager 管理。

缓存键必须包含：

- 颜色定义。
- Gradient 类型。
- Gradient 参数。
- 坐标空间。
- Transform。
- Repeat 模式。

### 10.4 ImageBitmap

ImageBitmap 属于具有明确释放机制的资源。

销毁时必须确保不存在仍在使用该资源的绘制任务。

### 10.5 Canvas 状态

Canvas Rendering State 不应作为跨任务共享资源缓存。

每次执行必须确保绘制状态隔离，避免 Transform、Clip、Alpha 和 Composite 状态污染后续任务。

### 10.6 OffscreenCanvas

OffscreenCanvas 的所有权必须明确。

转移给 Worker 后，主线程不得继续以原有所有权方式操作已转移资源。

---

## 11. WebGL 资源管理

### 11.1 资源分类

WebGL 资源包括：

- WebGLBuffer。
- WebGLTexture。
- WebGLShader。
- WebGLProgram。
- WebGLFramebuffer。
- WebGLRenderbuffer。
- WebGLVertexArrayObject。
- WebGLSampler。
- WebGLSync。

### 11.2 资源创建

所有原生资源创建必须通过 WebGL Resource Manager。

不得由 Geometry、Material 或 Runtime 直接创建并私自保存 WebGL 对象。

### 11.3 Shader 与 Program

Shader 和 Program 应分离管理。

Shader 编译失败必须记录：

- Shader Stage。
- Source Identity。
- Compile Log。
- Backend Version。
- 关联 Pipeline。

Program 创建失败必须清理已创建的 Shader 和 Program 资源。

### 11.4 Buffer

Buffer 必须记录：

- Target。
- Usage。
- Byte Length。
- Data Version。
- Allocation Size。
- Owner。
- Last Used Frame。

Buffer 更新应尽可能复用已有分配。

### 11.5 Texture

Texture Cache Key 必须考虑：

- Width。
- Height。
- Internal Format。
- Pixel Format。
- Data Type。
- Mipmap。
- Sampling Parameters。
- Usage。

### 11.6 Context Lost

Context Lost 后，旧 WebGL 对象必须视为不可用。

不得继续调用旧对象执行绘制。

恢复时应根据资源恢复策略重新创建必要资源。

---

## 12. WebGPU 资源管理

### 12.1 资源分类

WebGPU 资源包括：

- GPUBuffer。
- GPUTexture。
- GPUTextureView。
- GPUSampler。
- GPUShaderModule。
- GPUBindGroupLayout。
- GPUBindGroup。
- GPUPipelineLayout。
- GPURenderPipeline。
- GPUComputePipeline。
- GPUCommandEncoder。
- GPUCommandBuffer。

### 12.2 Device Ownership

WebGPU 资源必须绑定创建它们的 GPUDevice。

不同 Device 之间禁止直接共享原生资源对象。

### 12.3 Buffer 管理

GPUBuffer 必须记录：

- Size。
- Usage。
- Mapped State。
- Owner。
- Device Identity。
- Recovery Descriptor。

### 12.4 Texture 管理

GPUTexture 必须记录：

- Size。
- Format。
- Dimension。
- Usage。
- Sample Count。
- Mipmap Level。
- Device Identity。

TextureView 的有效性必须依赖所属 Texture。

### 12.5 Pipeline 管理

RenderPipeline 和 ComputePipeline 可以按规范化 Descriptor 缓存。

Pipeline Cache Key 必须包含所有影响 Pipeline 创建结果的关键参数。

### 12.6 Command Buffer

Command Buffer 是执行提交对象，不应被当作普通长期缓存资源。

提交后应按照 WebGPU 生命周期规则管理其使用状态。

### 12.7 Device Lost

Device Lost 后：

- 原 Device 创建的资源必须标记失效。
- 不允许继续使用旧资源。
- 取消或终止依赖失效资源的任务。
- 根据 Recovery Descriptor 重建可恢复资源。
- 重新建立 Pipeline 和 Bind Group。
- 验证恢复后的资源完整性。

### 12.8 显式销毁

对于支持显式销毁的 GPU 资源，应由 Resource Manager 在正确的使用边界执行销毁。

不得仅依赖 JavaScript 对象被垃圾回收。

---

## 13. Resource Recovery

### 13.1 恢复模型

资源分为三类：

| 类型 | 说明 |
|---|---|
| Recoverable | 可以根据描述或源数据重建 |
| Reloadable | 需要从外部数据源重新加载 |
| NonRecoverable | 无法自动重建 |

### 13.2 Recovery Descriptor

```typescript
interface ResourceRecoveryDescriptor {
  recoverable: boolean;

  strategy:
    | "recreate"
    | "reload"
    | "recompute"
    | "none";

  sourceId?: string;

  descriptor?: Record<string, unknown>;

  dependencies?: string[];
}
```

### 13.3 恢复顺序

恢复应遵循依赖关系：

1. Backend Context / Device。
2. Shader Module。
3. Buffer 与 Texture。
4. Bind Group 与 Pipeline。
5. Render Target。
6. Material Binding。
7. Render Graph 相关资源。

具体顺序由资源依赖图决定，而不是仅靠固定列表。

### 13.4 恢复失败

恢复失败时必须：

- 标记资源 Failed。
- 记录恢复错误。
- 传播到依赖资源。
- 判断是否可以使用替代实现。
- 通知 Runtime。
- 必要时触发 Renderer Selection。

### 13.5 恢复一致性

恢复后的资源必须通过描述符验证。

不能仅凭资源创建成功就认定恢复成功。

---

## 14. Async Resource Lifecycle

### 14.1 异步创建

WebGPU 初始化、纹理加载、字体加载和部分资源生成可能是异步操作。

异步创建必须关联：

- Runtime Identity。
- Owner Identity。
- Resource Generation。
- Cancellation Signal。

### 14.2 取消语义

```typescript
interface ResourceCreationOptions {
  signal?: AbortSignal;

  ownerId: string;

  generation: number;
}
```

取消创建时：

- 阻止后续发布资源 Handle。
- 清理已经分配的中间资源。
- 释放临时引用。
- 返回明确的取消结果。

### 14.3 创建与销毁竞态

例如：

1. 开始创建 Texture。
2. Runtime 开始销毁。
3. Texture 创建完成。

此时必须检查 Runtime Generation。

如果资源所属 Runtime 已经进入销毁状态，则不得将资源注册为可用资源。

### 14.4 并发创建

相同 Cache Key 的并发请求可以共享同一个创建任务。

但每个请求必须具有独立的逻辑引用。

某个请求取消，不应直接取消其他请求仍然需要的共享创建任务。

### 14.5 Promise 生命周期

资源创建 Promise 必须最终进入以下结果之一：

- 成功。
- 失败。
- 取消。

不得永久处于未完成状态。

---

## 15. Frame Resource Scope

### 15.1 定义

Frame Resource Scope 用于管理单帧渲染期间产生的临时资源。

### 15.2 生命周期

```text
Begin Frame
    |
Create Temporary Resources
    |
Execute Render Passes
    |
Submit Commands
    |
Complete Required Usage
    |
Release Frame Scope
```

### 15.3 资源类型

- Temporary Buffer。
- Temporary Texture。
- Staging Resource。
- Intermediate Render Target。
- Temporary Geometry Buffer。

### 15.4 释放时机

不能仅凭 CPU 端提交命令完成，就假定 GPU 已经不再使用相关资源。

对于异步 GPU 执行，必须根据后端的实际使用与完成语义确定安全释放时机。

### 15.5 Frame Scope API

```typescript
interface FrameResourceScope {
  frameId: number;

  acquire<T>(
    descriptor: ResourceDescriptor
  ): Promise<ResourceLease<T>>;

  releaseAll(): Promise<void>;

  isClosed(): boolean;
}
```

### 15.6 Scope 关闭

Scope 关闭后：

- 不允许创建新资源。
- 不允许继续获取新的 Lease。
- 所有临时 Lease 必须被释放或转交。
- 资源回收到 Pool 或进入释放流程。

---

## 16. Renderer Switch 与资源迁移

### 16.1 设计目标

Renderer Switch 时，不能将某个后端的原生资源直接传递给另一个后端。

### 16.2 资源分类

| 类型 | 迁移策略 |
|---|---|
| Scene Data | 重新编译或重建 |
| Geometry Source | 重新上传 |
| Texture Source | 重新创建 |
| Shader Source | 重新编译 |
| Pipeline | 重新创建 |
| Render Target | 重新创建 |
| Runtime Configuration | 保留 |
| Backend Native Resource | 不直接迁移 |

### 16.3 Switch 流程

```text
Renderer Switch Request
        |
Validate Target Capability
        |
Negotiate Features
        |
Create New Renderer
        |
Rebuild Required Resources
        |
Validate New Renderer
        |
Commit Renderer Switch
        |
Release Old Renderer Resources
```

### 16.4 原子性要求

新 Renderer 未通过初始化和资源验证前，不得销毁旧 Renderer 的必要资源。

切换失败时应保留旧 Renderer 的可用状态。

### 16.5 资源共享

可以跨后端共享：

- 不可变 Scene Data。
- Geometry Source Data。
- Shader Source Text。
- Image Source Data。
- Material Definition。

不得跨后端共享：

- WebGLBuffer。
- GPUBuffer。
- WebGLTexture。
- GPUTexture。
- WebGLProgram。
- GPURenderPipeline。

---

## 17. 多 Runtime 隔离

### 17.1 隔离原则

每个 GenerativeArtInstance 必须拥有独立的资源管理上下文。

### 17.2 隔离内容

- Resource Registry。
- Resource Budget。
- Temporary Resource Pool。
- Resource Lifecycle。
- Renderer Backend Instance。
- Runtime Cache。
- Resource Diagnostics。

### 17.3 允许共享的内容

在明确线程安全和生命周期约束下，可以共享：

- 不可变 Feature Descriptor。
- 静态 Shader Source。
- 不可变几何源数据。
- 字体源文件。
- 纯计算结果缓存。

### 17.4 禁止事项

不得通过全局单例持有某个 Runtime 的可变资源状态。

不得因为两个 Runtime 使用相同 Scene ID，就认定它们可以共享原生资源。

---

## 18. Runtime 集成与销毁流程

### 18.1 初始化

Runtime 初始化时创建 Resource Coordinator。

所有 Backend Resource Manager 必须注册到对应 Renderer 生命周期。

### 18.2 正常销毁

推荐销毁顺序：

1. 拒绝新的资源创建请求。
2. 取消未完成的创建任务。
3. 停止新的 Render Task。
4. 等待必要的执行任务完成或取消。
5. 关闭 Frame Resource Scope。
6. 释放 Scene Owner 资源。
7. 释放 Renderer Owner 资源。
8. 释放 Cache 和 Pool。
9. 清理 Resource Registry。
10. 释放 Backend Context / Device 相关资源。
11. 标记 Resource Coordinator 为 Disposed。

实际顺序应遵循依赖关系和后端安全约束。

### 18.3 销毁失败

资源销毁失败必须记录诊断信息。

销毁流程应尽可能继续清理其他独立资源，不得因单个资源释放失败而放弃全部清理。

### 18.4 Dispose Promise

Runtime 的 Dispose 操作应支持异步完成。

```typescript
interface AsyncDisposable {
  dispose(): Promise<void>;
}
```

Dispose 完成意味着引擎已经完成所有可控资源清理步骤，不代表浏览器或 GPU 驱动已立即回收所有物理内存。

---

## 19. Resource Diagnostics

### 19.1 Resource Statistics

```typescript
interface ResourceStatistics {
  totalResources: number;

  activeResources: number;

  idleResources: number;

  lostResources: number;

  failedResources: number;

  estimatedBytes: number;

  cacheBytes: number;

  poolBytes: number;

  temporaryBytes: number;
}
```

### 19.2 Resource Event

```typescript
type ResourceEventType =
  | "created"
  | "acquired"
  | "released"
  | "invalidated"
  | "lost"
  | "recovered"
  | "evicted"
  | "failed";

interface ResourceEvent {
  eventId: string;

  resourceId: string;

  eventType: ResourceEventType;

  timestamp: number;

  runtimeId: string;

  reason?: string;
}
```

### 19.3 泄漏检测

开发模式应支持：

- 未释放资源检测。
- 引用计数异常检测。
- Owner 销毁后残留资源检测。
- 长期闲置资源检测。
- 重复创建检测。
- Resource Pool 超额占用检测。

### 19.4 诊断信息

每项资源应支持查询：

- 当前状态。
- 所属 Owner。
- 引用数量。
- 分配大小。
- 创建时间。
- 最后使用时间。
- 依赖资源。
- 恢复能力。
- 淘汰状态。

### 19.5 性能指标

至少提供：

- Resource Creation Duration。
- Resource Release Duration。
- Cache Hit Rate。
- Pool Reuse Rate。
- Resource Allocation Failure Count。
- Estimated Memory Usage。
- Resource Recovery Duration。
- Resource Leak Count。
- Renderer Switch Resource Rebuild Duration。

---

## 20. 测试规范

### 20.1 单元测试

覆盖：

- Resource Identity。
- Resource Descriptor。
- Resource State Machine。
- Resource Reference。
- Resource Lease。
- Resource Cache。
- Resource Pool。
- Resource Budget。
- Eviction Policy。
- Recovery Descriptor。

### 20.2 生命周期测试

验证：

- 创建成功。
- 创建失败回滚。
- 重复释放。
- Owner 销毁。
- Runtime 销毁。
- 资源丢失。
- 资源恢复。
- 异步创建取消。
- 并发创建。

### 20.3 后端资源测试

Canvas2D：

- Path2D Cache。
- ImageBitmap Release。
- OffscreenCanvas Ownership。

WebGL：

- Buffer Release。
- Texture Release。
- Shader / Program Lifecycle。
- Context Lost / Restore。

WebGPU：

- GPUBuffer Lifecycle。
- GPUTexture Lifecycle。
- Pipeline Cache。
- Device Lost / Recovery。

### 20.4 压力测试

测试场景：

- 高频创建和释放。
- 大量 Texture。
- 大量 Geometry Buffer。
- 长时间运行。
- 多 Runtime 并发。
- Renderer Switch。
- 资源预算耗尽。
- 高频 Device Recovery。

### 20.5 测试约束

不得仅通过 JavaScript 对象数量推断 GPU 资源是否已经释放。

必须区分：

- 引擎逻辑资源释放。
- 原生 API 资源销毁请求。
- GPU 实际执行完成。
- 驱动和浏览器物理内存回收。

---

## 21. 验收标准

| 编号 | 验收项 | 验收要求 |
|---|---|---|
| RRES-001 | Resource Model | 建立统一资源领域模型 |
| RRES-002 | Resource Identity | 资源身份具有唯一性 |
| RRES-003 | Ownership | 明确资源所有权 |
| RRES-004 | Reference Management | 支持安全引用管理 |
| RRES-005 | Resource State Machine | 生命周期状态完整 |
| RRES-006 | Idempotent Release | 释放操作幂等 |
| RRES-007 | Resource Manager | 统一资源管理接口 |
| RRES-008 | Dependency Management | 支持依赖拓扑管理 |
| RRES-009 | Resource Cache | 支持分层缓存 |
| RRES-010 | Cache Invalidation | 缓存失效正确 |
| RRES-011 | Resource Pool | 支持资源复用 |
| RRES-012 | Resource Budget | 支持资源预算 |
| RRES-013 | Eviction | 支持资源淘汰 |
| RRES-014 | Canvas2D Resources | 支持 Canvas2D 资源生命周期 |
| RRES-015 | WebGL Resources | 支持 WebGL 资源生命周期 |
| RRES-016 | WebGPU Resources | 支持 WebGPU 资源生命周期 |
| RRES-017 | Resource Recovery | 支持可恢复资源重建 |
| RRES-018 | Async Lifecycle | 支持异步资源安全创建 |
| RRES-019 | Cancellation | 支持资源创建取消 |
| RRES-020 | Frame Scope | 支持帧级临时资源管理 |
| RRES-021 | Renderer Switch | 支持跨后端资源重建 |
| RRES-022 | Runtime Isolation | 支持多 Runtime 资源隔离 |
| RRES-023 | Runtime Disposal | 支持完整销毁流程 |
| RRES-024 | Diagnostics | 支持资源诊断 |
| RRES-025 | Leak Detection | 支持资源泄漏检测 |
| RRES-026 | Stress Testing | 支持资源压力测试 |

---

## 22. 分阶段实施计划

### Phase 1：统一资源模型

实现：

- Resource Identity。
- Resource Descriptor。
- Resource Handle。
- Resource Ownership。
- Resource Lifecycle State Machine。
- Resource Registry。

交付目标：建立统一资源管理基础。

### Phase 2：生命周期与引用管理

实现：

- Resource Manager。
- Reference Management。
- Resource Lease。
- Dependency Management。
- Async Creation。
- Cancellation。
- Runtime Disposal。

交付目标：实现安全的创建、持有和释放。

### Phase 3：缓存、池与预算

实现：

- Resource Cache。
- Resource Pool。
- Resource Budget。
- Eviction Manager。
- Resource Statistics。

交付目标：建立资源复用和内存治理能力。

### Phase 4：后端资源适配

实现：

- Canvas2D Resource Manager。
- WebGL Resource Manager。
- WebGPU Resource Manager。
- Device Recovery。
- Context Recovery。
- Renderer Switch Resource Rebuild。

交付目标：完成三个后端的资源管理适配。

### Phase 5：系统集成与质量保障

实现：

- Frame Resource Scope。
- Runtime Lifecycle Integration。
- Multi-instance Isolation。
- Resource Diagnostics。
- Leak Detection。
- Stress Tests。

交付目标：建立完整的资源治理闭环。

---

## 23. 禁止事项

禁止：

1. 在业务语义层直接创建后端原生资源。
2. 使用全局可变单例管理 Runtime 私有资源。
3. 不明确所有权就共享原生资源。
4. 将 JavaScript 垃圾回收当作 GPU 资源释放机制。
5. 对同一资源重复执行底层销毁。
6. 在 GPU 仍使用资源时提前复用或释放。
7. 使用不完整 Cache Key。
8. 在预算不足时无限分配资源。
9. 在 Device Lost 后继续使用旧 Device 资源。
10. 将 WebGL 资源直接迁移到 WebGPU。
11. Runtime 销毁后发布异步创建结果。
12. 将缓存引用与业务引用混为一谈。
13. 仅凭 CPU 命令提交完成就认定 GPU 资源不再使用。
14. 通过全局清空缓存破坏其他 Runtime 的资源。
15. 在资源恢复失败后静默继续使用失效资源。

---

## 24. 架构决策记录

### ADR-04-07-001：采用明确资源所有权

**决策：** 所有资源必须具有主要 Owner，消费者通过引用或 Lease 使用资源。

**理由：** 避免多模块争夺底层资源释放权。

### ADR-04-07-002：采用统一 Resource Manager

**决策：** 通用资源生命周期由 Resource Manager 协调，底层创建和释放由 Backend Resource Manager 执行。

**理由：** 保持跨后端一致性，同时保留后端实现自由度。

### ADR-04-07-003：采用分层缓存和资源池

**决策：** Cache 与 Pool 分别承担资源复用和资源分配复用职责。

**理由：** 两者生命周期和复用条件不同，不应合并为单一机制。

### ADR-04-07-004：采用显式异步生命周期

**决策：** 资源创建必须关联 Runtime、Owner、Generation 和 Cancellation Signal。

**理由：** 防止异步创建与销毁产生竞态。

### ADR-04-07-005：采用可恢复资源描述

**决策：** 可恢复资源必须保留 Recovery Descriptor 或等价的重建来源。

**理由：** 支持 Context Lost、Device Lost 和 Renderer Switch。

### ADR-04-07-006：区分逻辑释放与物理回收

**决策：** 引擎资源生命周期不以浏览器或驱动实际回收物理内存为完成条件。

**理由：** 资源回收受到浏览器、GPU 和驱动实现控制。

### ADR-04-07-007：多 Runtime 资源隔离

**决策：** 每个 GenerativeArtInstance 拥有独立 Resource Coordinator。

**理由：** 避免实例之间出现资源状态污染和错误释放。

---

## 25. 冻结建议

建议将以下内容作为 GAQ-04-07 的架构基线：

1. 建立统一 Resource Domain Model。
2. 明确 Resource Owner 与 Consumer 的职责。
3. 使用 Resource Handle 和 Resource Lease 管理访问。
4. 建立完整资源生命周期状态机。
5. 建立统一 Resource Manager 和后端 Resource Manager。
6. 区分 Resource Cache 与 Resource Pool。
7. 建立 Resource Budget 和 Eviction Manager。
8. 支持 Canvas2D、WebGL、WebGPU 独立资源适配。
9. 支持 Device Lost、Context Lost 和资源恢复。
10. 建立 Async Resource Lifecycle 和取消机制。
11. 建立 Frame Resource Scope。
12. Renderer Switch 采用资源重建，不直接迁移后端原生对象。
13. 建立多 Runtime 资源隔离。
14. 建立资源诊断、统计和泄漏检测。

**当前状态：Proposed，等待架构评审与确认。**

---

## 26. 系列进度

GAQ-04 Renderer 治理系列：

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-04-01 | Renderer 抽象架构与统一接口规范 | 已生成 |
| GAQ-04-02 | Canvas2D Renderer 架构与实现规范 | 已生成 |
| GAQ-04-03 | WebGL Renderer 架构与实现规范 | 已生成 |
| GAQ-04-04 | WebGPU Renderer 架构与实现规范 | 已生成 |
| GAQ-04-05 | Renderer Selector 与后端选择规范 | 已生成 |
| GAQ-04-06 | Renderer Capability 与特性协商规范 | 已生成 |
| GAQ-04-07 | Renderer 资源管理与生命周期规范 | 已生成 |
| GAQ-04-08 | Renderer 执行调度与帧渲染规范 | 待生成 |

**下一篇：GAQ-04-08《Renderer 执行调度与帧渲染规范》**

下一篇重点规范 Frame Scheduler、Render Loop、Frame Context、Render Pass 执行、帧同步、GPU 提交、帧取消、帧间资源安全和帧率控制，打通 Render Graph 到具体 Renderer 的执行链路。