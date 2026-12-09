# GAQ-01-03：Runtime 生命周期、状态机与资源所有权规范

> **Document ID:** GAQ-01-03  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Runtime Lifecycle & Resource Governance Specification

---

## 1. 文档目标

### 1.1 建设背景

当前项目已经具备基础生命周期状态机，定义了：

- CREATED
- INITIALIZED
- RUNNING
- PAUSED
- STOPPED
- DESTROYED

但从现有代码来看，生命周期管理与实际资源管理尚未形成完整统一机制。

主要问题包括：

1. STOPPED 状态不允许重新启动。
2. Runtime 初始化和启动过程缺乏异步生命周期保护。
3. 生命周期状态与实际资源状态可能不一致。
4. destroy() 缺少完整的异步清理契约。
5. Renderer、Canvas、Scheduler 等资源缺少统一所有权管理。
6. 异步任务在实例销毁期间可能继续执行。
7. Worker 终止时没有完整处理待完成请求。
8. GPU Context 丢失和恢复缺少统一生命周期协调。
9. 多次启动、暂停、停止和销毁的幂等性尚未充分定义。

本规范建立完整的生命周期与资源所有权体系。

### 1.2 建设目标

建立：

- Formal Lifecycle State Machine
- Lifecycle Transition Contract
- Resource Ownership Model
- Resource Registry
- Disposal Protocol
- Async Operation Coordination
- Recovery Protocol
- Instance Isolation

### 1.3 核心原则

1. Explicit State：状态必须明确。
2. Valid Transition：状态转换必须合法。
3. Single Ownership：资源必须具有明确所有者。
4. Deterministic Disposal：资源释放必须可预测。
5. Idempotent Cleanup：重复清理不得造成损坏。
6. Async Safety：异步操作必须考虑生命周期竞争。
7. Failure Isolation：单个资源失败不能无条件破坏其他实例。
8. Terminal Destruction：销毁后实例不可复用。

---

## 2. 当前实现基线与问题

根据当前代码快照：

### 2.1 Lifecycle State Machine

`src/core/lifecycle.ts` 已经实现状态转换表。

当前 STOPPED 只允许进入 DESTROYED：

```ts
[LifecycleState.STOPPED]: [
  LifecycleState.DESTROYED
]
```

因此，实例停止后无法重新启动。

### 2.2 Runtime Lifecycle

`src/core/runtime.ts` 当前主要采用：

- 创建实例时进入 INITIALIZED。
- start() 中完成 Canvas 和 Renderer 初始化。
- pause() 暂停 Scheduler。
- resume() 恢复 Scheduler。
- stop() 停止 Scheduler。
- destroy() 释放 Renderer 并清空实例状态。

存在以下问题：

| 当前问题 | 治理要求 |
|---|---|
| start() 同步执行初始化 | 引入受控初始化过程 |
| STOPPED 无法恢复 | 明确重新启动语义 |
| update() 缺少运行状态协调 | 与 Pipeline 事务集成 |
| setPreset() 尚未实现 | 接入配置与场景更新 |
| destroy() 同步执行 | 建立异步销毁契约 |
| 资源直接由 Runtime 分散管理 | 引入 Resource Registry |
| 初始化缺少并发保护 | 引入 Lifecycle Operation Lock |

### 2.3 Worker 生命周期

`src/worker/manager.ts` 当前通过 WorkerManager 管理 Worker。

存在以下治理需求：

- dispose() 时必须处理所有待完成 Promise。
- Worker 异常必须能够完成任务失败通知。
- Blob URL 必须有对应释放机制。
- Worker 终止需要统一资源登记。
- 初始化和销毁不能并发破坏内部状态。

本规范不直接重写 Worker 通信协议，具体任务执行机制由 GAQ-05 定义。

---

## 3. 生命周期总体模型

### 3.1 状态定义

正式采用以下状态：

| 状态 | 含义 |
|---|---|
| CREATED | 实例已经创建 |
| INITIALIZING | 正在初始化 |
| READY | 初始化完成，可以启动 |
| RUNNING | 正常运行 |
| PAUSED | 暂停运行 |
| STOPPING | 正在停止 |
| STOPPED | 已停止，保留可复用资源 |
| RECOVERING | 正在恢复 |
| DESTROYING | 正在销毁 |
| DESTROYED | 已销毁 |
| ERROR | 发生不可自动恢复的错误 |

### 3.2 状态转换图

```mermaid
stateDiagram-v2
    [*] --> CREATED

    CREATED --> INITIALIZING
    INITIALIZING --> READY
    INITIALIZING --> ERROR

    READY --> RUNNING
    READY --> DESTROYING

    RUNNING --> PAUSED
    RUNNING --> STOPPING
    RUNNING --> RECOVERING
    RUNNING --> ERROR

    PAUSED --> RUNNING
    PAUSED --> STOPPING
    PAUSED --> RECOVERING
    PAUSED --> ERROR

    STOPPING --> STOPPED

    STOPPED --> RUNNING
    STOPPED --> DESTROYING

    RECOVERING --> READY
    RECOVERING --> RUNNING
    RECOVERING --> ERROR

    ERROR --> RECOVERING
    ERROR --> DESTROYING

    DESTROYING --> DESTROYED

    DESTROYED --> [*]
```

### 3.3 状态约束

- DESTROYED 是不可逆终态。
- DESTROYING 期间禁止接受新的业务操作。
- STOPPED 保留允许重新启动所需的资源。
- ERROR 不允许直接假设资源仍然可用。
- RECOVERING 必须执行资源状态检查。
- INITIALIZING 不允许重复初始化。

### 3.4 状态与资源状态分离

Lifecycle State 不等于 Resource State。

例如：

- Runtime 可以处于 PAUSED，但 GPU Device 仍然可用。
- Runtime 可以处于 ERROR，但部分资源仍然需要释放。
- Runtime 可以处于 STOPPED，但 Renderer 和 Canvas 仍然存在。

因此必须独立管理资源生命周期。

---

## 4. Lifecycle Manager

### 4.1 核心接口

```ts
type LifecycleState =
  | 'CREATED'
  | 'INITIALIZING'
  | 'READY'
  | 'RUNNING'
  | 'PAUSED'
  | 'STOPPING'
  | 'STOPPED'
  | 'RECOVERING'
  | 'DESTROYING'
  | 'DESTROYED'
  | 'ERROR'

interface LifecycleManager {
  readonly state: LifecycleState

  initialize(): Promise<void>

  start(): Promise<void>

  pause(): void

  resume(): void

  stop(): Promise<void>

  recover(): Promise<void>

  destroy(): Promise<void>

  canTransitionTo(
    state: LifecycleState
  ): boolean
}
```

### 4.2 状态转换方法

所有状态转换必须经过 LifecycleManager。

禁止业务模块直接修改 Lifecycle State。

```ts
interface LifecycleTransition {
  readonly from: LifecycleState

  readonly to: LifecycleState

  readonly reason: string

  readonly timestamp: number
}
```

每次成功转换必须记录 Transition Event。

### 4.3 非法转换

非法转换必须具备明确行为。

建议：

- 公共 API 返回明确错误或拒绝结果。
- 内部不变量破坏必须报告为错误。
- 不允许静默修改状态以掩盖错误。

---

## 5. 生命周期操作契约

### 5.1 initialize()

职责：

1. 检查当前状态。
2. 进入 INITIALIZING。
3. 解析环境能力。
4. 初始化基础服务。
5. 初始化必要资源。
6. 验证资源可用性。
7. 进入 READY。

失败时进入 ERROR，并释放已经创建的临时资源。

初始化必须支持取消和失败清理。

### 5.2 start()

职责：

1. 检查启动条件。
2. 验证资源状态。
3. 恢复必要资源。
4. 初始化当前 Scene。
5. 启动 FrameScheduler。
6. 进入 RUNNING。

允许从以下状态启动：

- READY
- STOPPED
- PAUSED（通过 resume 实现）

不允许从 DESTROYED 启动。

### 5.3 pause()

职责：

- 暂停 FrameScheduler。
- 保留当前 Scene。
- 保留 Renderer。
- 保留 GPU 资源。
- 保留 Motion State。

暂停不应触发资源销毁。

### 5.4 resume()

职责：

- 检查资源可用性。
- 恢复帧调度。
- 恢复 Motion 时间状态。
- 进入 RUNNING。

如果 GPU 资源已经失效，应先执行恢复流程。

### 5.5 stop()

职责：

1. 停止 FrameScheduler。
2. 停止动态更新。
3. 取消不再需要的任务。
4. 保存或重置 Motion State，具体取决于配置。
5. 保留可复用资源。
6. 进入 STOPPED。

stop() 与 destroy() 必须严格区分。

### 5.6 recover()

职责：

1. 检查错误原因。
2. 检查资源有效性。
3. 恢复可恢复资源。
4. 重新验证 Renderer。
5. 重新验证 Scene。
6. 根据原运行状态决定恢复到 READY 或 RUNNING。

不可恢复错误不得通过无限重试掩盖。

### 5.7 destroy()

职责：

- 停止调度。
- 取消异步任务。
- 销毁 Worker。
- 释放 Renderer。
- 释放 GPU 资源。
- 释放监听器。
- 释放 Observer。
- 清理临时 URL。
- 清理实例缓存。
- 清理资源注册表。

最终进入 DESTROYED。

---

## 6. Resource Ownership Model

### 6.1 核心定义

每个运行时资源必须具有明确的所有权。

资源所有权决定：

- 谁负责创建。
- 谁负责使用。
- 谁负责释放。
- 谁负责异常恢复。
- 谁负责处理共享关系。

### 6.2 资源分类

| 资源类型 | 示例 | 主要所有者 |
|---|---|---|
| Instance Resource | 实例配置、Scene | Instance |
| Runtime Resource | Scheduler、Pipeline | Runtime |
| Rendering Resource | Renderer、Canvas Context | Rendering Coordinator |
| GPU Resource | Buffer、Texture、Pipeline | Renderer Resource Manager |
| Worker Resource | Worker、Message Channel | Worker Manager |
| Browser Resource | ResizeObserver、Event Listener | 对应模块 |
| Temporary Resource | Blob URL、临时 Buffer | 创建者 |
| Shared Resource | 不可变算法缓存 | Shared Resource Manager |

### 6.3 所有权原则

1. 每个资源必须有唯一主要所有者。
2. 资源使用者不能擅自释放不属于自己的资源。
3. 所有者必须承担最终释放责任。
4. 共享资源必须采用明确的引用或租约管理机制。
5. 销毁资源时必须考虑仍在执行的任务。
6. 资源释放失败必须记录诊断事件。

### 6.4 所有权关系

```text
GenerativeArtInstance
        |
        v
Runtime
   |
   +--> LifecycleManager
   |
   +--> SemanticPipeline
   |
   +--> FrameScheduler
   |
   +--> SceneManager
   |
   +--> RenderingCoordinator
   |       |
   |       +--> Renderer
   |       |
   |       +--> GPU Resources
   |
   +--> WorkerManager
   |
   +--> ResourceRegistry
```

---

## 7. Resource Registry

### 7.1 建设目标

建立统一资源登记和释放机制。

### 7.2 核心接口

```ts
type ResourceKind =
  | 'RENDERER'
  | 'GPU_BUFFER'
  | 'GPU_TEXTURE'
  | 'GPU_PIPELINE'
  | 'WORKER'
  | 'OBSERVER'
  | 'EVENT_LISTENER'
  | 'OBJECT_URL'
  | 'TIMER'
  | 'OTHER'

interface ManagedResource {
  readonly id: string

  readonly kind: ResourceKind

  readonly ownerId: string

  readonly priority: number

  readonly dispose: () => void | Promise<void>
}

interface ResourceRegistry {
  register(
    resource: ManagedResource
  ): void

  unregister(id: string): void

  disposeAll(): Promise<DisposalReport>
}
```

### 7.3 注册要求

资源创建成功后必须立即登记。

不能等到实例销毁时再尝试推断资源。

### 7.4 释放顺序

采用依赖优先的逆序释放策略。

例如：

```text
停止调度
    |
    v
取消异步任务
    |
    v
停止 Worker
    |
    v
释放 Render Graph
    |
    v
释放 GPU Resources
    |
    v
释放 Renderer
    |
    v
释放 Browser Resources
    |
    v
清理 Shared References
    |
    v
释放 Runtime Context
```

实际顺序必须以资源依赖关系为依据。

### 7.5 释放隔离

单个资源释放失败，不得阻止其他独立资源继续释放。

ResourceRegistry 必须收集完整释放报告。

---

## 8. Disposal Protocol

### 8.1 Disposal 状态

```ts
type DisposalStatus =
  | 'PENDING'
  | 'DISPOSING'
  | 'DISPOSED'
  | 'FAILED'
```

### 8.2 DisposalReport

```ts
interface DisposalReport {
  readonly total: number

  readonly disposed: number

  readonly failed: number

  readonly duration: number

  readonly errors: readonly DisposalError[]
}
```

### 8.3 幂等性

dispose() 必须具备幂等语义。

同一个资源不能因为重复销毁而发生重复释放错误。

### 8.4 并行释放

只有不存在依赖关系的资源才允许并行释放。

存在依赖关系时必须遵循正确的释放顺序。

### 8.5 超时

允许为资源释放配置超时。

超时必须记录为释放失败或未完成状态，不能虚假标记为 DISPOSED。

---

## 9. Async Lifecycle Coordination

### 9.1 问题

异步初始化和销毁可能产生竞争。

例如：

```text
initialize()
    |
    +------ 等待 GPU 初始化
    |
destroy()
    |
    +------ 进入 DESTROYED
    |
GPU 初始化完成
    |
尝试写入已销毁 Runtime
```

这种情况必须被阻止。

### 9.2 Operation Token

```ts
interface LifecycleOperationToken {
  readonly operationId: string

  readonly generation: number

  readonly signal: AbortSignal
}
```

### 9.3 Generation Control

每次生命周期重置或销毁时递增 Generation。

异步任务完成时必须验证：

- Generation 是否一致。
- Signal 是否取消。
- Runtime 是否仍允许提交结果。

### 9.4 Async Operation Rules

- initialize 与 destroy 必须协调。
- start 与 stop 必须协调。
- recover 与 destroy 必须协调。
- 同一实例的互斥操作必须串行化。
- 可并行操作必须明确声明。
- 已取消操作不能提交状态变更。

### 9.5 操作锁

建议建立 Lifecycle Operation Coordinator。

避免不同模块自行维护互不一致的操作锁。

---

## 10. Worker Resource Lifecycle

### 10.1 Worker 所有权

WorkerManager 是 Worker 实例的唯一主要所有者。

业务模块通过 Task API 使用 Worker，不直接销毁 Worker。

### 10.2 Worker 关闭流程

```text
WORKER_RUNNING
      |
      v
STOP_ACCEPTING_TASKS
      |
      v
CANCEL_PENDING_TASKS
      |
      v
REJECT_OR_SETTLE_PROMISES
      |
      v
TERMINATE_WORKER
      |
      v
REVOKE_OBJECT_URL
      |
      v
WORKER_DISPOSED
```

### 10.3 Pending Request

所有 Pending Request 必须在 Worker 关闭时得到明确处理。

不得只清空 Map 而不处理 Promise。

### 10.4 Worker 故障

发生 Worker Error 时：

- 拒绝相关待处理任务。
- 标记 Worker 不可用。
- 清理相关资源。
- 根据策略创建替代 Worker。
- 必要时切换主线程执行。

### 10.5 Blob URL

通过 URL.createObjectURL 创建的地址必须在 Worker 终止后按所有权协议调用 URL.revokeObjectURL。

---

## 11. Renderer 与 GPU Resource Lifecycle

### 11.1 Renderer 所有权

RenderingCoordinator 管理 Renderer 生命周期。

具体 Renderer 管理自身内部 GPU 资源。

### 11.2 GPU 资源释放

必须覆盖：

- GPUBuffer.destroy()
- Texture 销毁
- BindGroup 关联资源清理
- Pipeline 缓存清理
- Shader 资源引用清理
- WebGL Buffer 删除
- WebGL Texture 删除
- WebGL Program 删除

### 11.3 Device Lost

WebGPU Device Lost 后：

1. 标记原 Device 不可用。
2. 停止相关渲染任务。
3. 使旧 Device 资源失效。
4. 尝试重新初始化 Device。
5. 重建必要 GPU 资源。
6. 恢复 Renderer。
7. 通知 Runtime。

### 11.4 WebGL Context Lost

必须监听：

- webglcontextlost
- webglcontextrestored

Context 丢失时停止使用旧 Context。

恢复后重新建立必要 GPU 资源。

### 11.5 Renderer 切换

旧 Renderer 在新 Renderer 初始化成功并完成切换后才允许释放。

切换失败必须保留原有可用 Renderer。

---

## 12. Browser Resource Lifecycle

以下资源必须纳入资源管理：

- requestAnimationFrame
- ResizeObserver
- IntersectionObserver
- EventListener
- MutationObserver
- Blob URL
- MessageChannel
- 临时 Canvas
- 定时器

每个模块负责登记自己创建的资源。

禁止通过全局清理方式释放不属于当前实例的资源。

---

## 13. Multi-instance Isolation

### 13.1 实例隔离

多个 GenerativeArtInstance 必须相互独立。

一个实例销毁不得影响其他实例。

### 13.2 隔离范围

- Lifecycle State
- Runtime Context
- Configuration
- Scene
- Scheduler
- Renderer
- Worker Tasks
- Resource Registry
- Diagnostics

### 13.3 Shared Resource

允许共享：

- 不可变数学常量。
- 不可变算法定义。
- 安全的只读缓存。
- 不包含实例状态的公共元数据。

共享资源必须具备独立生命周期管理。

---

## 14. Memory Management

### 14.1 内存治理原则

引擎必须避免：

- GPU Buffer 泄漏。
- Texture 泄漏。
- Worker 泄漏。
- Event Listener 泄漏。
- Observer 泄漏。
- Blob URL 泄漏。
- Scene Snapshot 无界增长。
- Cache 无界增长。

### 14.2 内存监控

应当记录：

- 活跃实例数量。
- 活跃 Worker 数量。
- GPU 资源登记数量。
- Scene Snapshot 数量。
- Cache 占用估算。
- 未释放资源数量。

浏览器不支持可靠获取 GPU 显存占用时，不得伪造精确显存数据，应使用可获得的资源数量和估算值。

### 14.3 长时间运行测试

必须覆盖：

- 长时间动画。
- 频繁 Preset 切换。
- 频繁 Renderer 切换。
- 连续配置更新。
- 多实例创建和销毁。
- Worker 重建。
- GPU Context 恢复。

---

## 15. Lifecycle Diagnostics

建立统一生命周期诊断事件。

```ts
interface LifecycleDiagnostic {
  readonly instanceId: string

  readonly operationId: string

  readonly from: LifecycleState

  readonly to: LifecycleState

  readonly reason: string

  readonly timestamp: number

  readonly duration?: number

  readonly success: boolean
}
```

必须支持：

- 状态转换追踪。
- 非法转换诊断。
- 初始化耗时分析。
- 停止耗时分析。
- 销毁耗时分析。
- 资源释放失败定位。
- 异步操作竞争定位。

---

## 16. 测试规范

### 16.1 状态机测试

覆盖所有合法和非法转换。

### 16.2 幂等性测试

验证：

- 重复 pause。
- 重复 stop。
- 重复 destroy。
- 重复 dispose。
- 多次初始化请求。

### 16.3 并发测试

覆盖：

- initialize 与 destroy 并发。
- start 与 stop 并发。
- recover 与 destroy 并发。
- Worker 响应与 destroy 并发。
- Renderer 初始化与切换并发。

### 16.4 资源测试

验证：

- 所有已登记资源最终释放。
- 资源释放顺序正确。
- 单个资源释放失败不影响其他资源。
- Blob URL 全部回收。
- Pending Promise 全部得到结算。
- 多实例资源互不干扰。

### 16.5 故障恢复测试

覆盖：

- WebGPU Device Lost。
- WebGL Context Lost。
- Worker Error。
- Canvas 被移除。
- Renderer 初始化失败。
- 初始化期间销毁。

---

## 17. 验收标准

| ID | 验收项目 | 验收条件 |
|---|---|---|
| GAQ-01-03-AC-001 | State Machine | 所有状态转换合法且可验证 |
| GAQ-01-03-AC-002 | Restart | STOPPED 支持按契约重新启动 |
| GAQ-01-03-AC-003 | Idempotency | 重复生命周期操作安全 |
| GAQ-01-03-AC-004 | Async Coordination | 异步操作不会提交到已销毁实例 |
| GAQ-01-03-AC-005 | Resource Ownership | 每项资源有明确所有者 |
| GAQ-01-03-AC-006 | Resource Registry | 资源可以统一登记和追踪 |
| GAQ-01-03-AC-007 | Disposal | 销毁能够完成资源清理 |
| GAQ-01-03-AC-008 | Worker Cleanup | Pending Request 得到明确处理 |
| GAQ-01-03-AC-009 | GPU Recovery | 支持必要的资源恢复机制 |
| GAQ-01-03-AC-010 | Multi-instance | 实例资源互相隔离 |
| GAQ-01-03-AC-011 | Memory | 长时间运行不存在持续无界资源增长 |
| GAQ-01-03-AC-012 | Diagnostics | 生命周期与释放过程可追踪 |

---

## 18. 实施边界

本规范负责 Runtime 生命周期、状态机与资源所有权。

不重复定义：

- Pipeline 执行机制：GAQ-01-02。
- Scene 数据结构：GAQ-03。
- Renderer 内部实现：GAQ-04。
- Worker 任务调度：GAQ-05。
- GPU 缓存与性能预算：GAQ-06。

这些模块必须遵循本规范定义的生命周期和资源所有权协议。

---

## 19. 最终设计决策

本系列冻结以下设计原则：

1. Runtime 生命周期采用显式状态机。
2. STOPPED 与 DESTROYED 严格区分。
3. 销毁采用异步、可追踪的资源释放协议。
4. 所有运行时资源必须具有明确所有者。
5. Resource Registry 统一登记实例资源。
6. 异步操作采用 Generation Control 和取消机制。
7. WorkerManager 管理 Worker 的创建与销毁。
8. Renderer 管理自身 GPU 内部资源。
9. 多实例之间保持资源隔离。
10. 销毁完成后实例进入不可逆终态。

**最终目标：让引擎实例从创建、初始化、运行、暂停、恢复、停止到销毁，具备完整、可靠、可验证的生命周期管理能力。**

---

**Document ID:** GAQ-01-03  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-04：Runtime 配置管理、变更检测与事务更新规范