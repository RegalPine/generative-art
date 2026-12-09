# GAQ-08-05：Adapter 生命周期、所有权与资源清理统一规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-05 |
| 规范名称 | Adapter 生命周期、所有权与资源清理统一规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Core Adapter Contract、React Adapter、Vue Adapter、Web Component Adapter |
| 上游规范 | GAQ-08-01、GAQ-08-02、GAQ-08-03、GAQ-08-04、GAQ-01、GAQ-05、GAQ-06 |

---

## 1. 建设目标

### 1.1 目标

建立跨框架统一的 Adapter 生命周期与资源治理体系。

解决以下问题：

1. Engine Instance 的创建、绑定、启动、暂停、解除绑定和销毁缺乏统一语义。
2. React、Vue 和 Web Component 的生命周期模型存在差异。
3. Owned、Borrowed、Shared 实例的资源释放边界需要统一。
4. 异步初始化与组件卸载之间可能产生竞态。
5. 事件订阅、ResizeObserver、DOM Listener、Worker Bridge 等资源可能泄漏。
6. Engine Instance 替换时旧资源可能污染新实例。
7. 多个 Adapter 同时绑定同一个 Engine 时，可能发生错误销毁。
8. 销毁操作需要明确的顺序、幂等性和失败处理。

### 1.2 非目标

本规范不负责：

- 定义 Core Runtime 内部资源释放算法。
- 取代 GAQ-01 的 Runtime 生命周期规范。
- 取代 GAQ-06 的资源管理规范。
- 取代 GAQ-05 的 Worker 生命周期规范。
- 规定 React、Vue 和 Web Component 各自的组件生命周期实现细节。

本规范定义跨框架共同遵守的 Adapter Contract。

### 1.3 核心原则

| 原则 | 说明 |
|---|---|
| Explicit Ownership | 所有权必须明确 |
| Single Disposal Authority | 每个 Engine Instance 只有一个销毁责任主体 |
| Idempotent Cleanup | 清理操作必须幂等 |
| Scoped Resources | Adapter 资源必须具有明确作用域 |
| Generation Isolation | 旧异步操作不能污染新实例 |
| No Implicit Destruction | 解除绑定不等于销毁 |
| Lease-based Sharing | 共享资源使用租约管理 |
| Failure Isolation | 单项资源清理失败不能阻止其他资源释放 |

---

## 2. 生命周期治理架构

### 2.1 统一架构

```text
Framework Lifecycle
        │
        ▼
Framework Adapter
        │
        ▼
Adapter Lifecycle Controller
        │
        ├── Instance Ownership Manager
        ├── Binding Manager
        ├── Resource Scope Manager
        ├── Subscription Manager
        ├── Generation Manager
        ├── Async Operation Manager
        ├── Cleanup Coordinator
        └── Diagnostics
        │
        ▼
Engine Public API
        │
        ▼
Core Runtime
```

Adapter Lifecycle Controller 是框架生命周期与 Core Engine 生命周期之间的协调层。

它不直接管理 Core 内部资源，只调用 Core 公共接口。

### 2.2 生命周期职责

| 子系统 | 职责 |
|---|---|
| Lifecycle Controller | 生命周期状态协调 |
| Ownership Manager | 所有权判定 |
| Binding Manager | Engine 与宿主绑定 |
| Resource Scope Manager | Adapter 资源作用域 |
| Subscription Manager | 事件和状态订阅 |
| Generation Manager | 异步代际隔离 |
| Async Operation Manager | 异步操作追踪 |
| Cleanup Coordinator | 资源释放编排 |
| Diagnostics | 记录生命周期和清理问题 |

### 2.3 责任边界

Adapter 负责：

- 自己创建的 Observer。
- 自己注册的事件监听。
- 自己创建的 DOM 绑定。
- 自己创建的状态订阅。
- 自己持有的 Resource Lease。
- 自己创建的 Worker Bridge。
- 自己启动的异步操作跟踪。

Core 负责：

- Runtime 内部资源。
- Scene 和 Pipeline 资源。
- Renderer 资源。
- GPU 资源。
- Worker Runtime 内部资源。
- Core Resource Manager 管理的缓存和资源。

Adapter 不得绕过 Core Resource Manager 直接释放 Core 内部资源。

---

## 3. 生命周期统一模型

### 3.1 生命周期状态

定义 Adapter Binding 的统一状态：

```ts
type AdapterLifecycleState =
  | 'created'
  | 'acquiring'
  | 'binding'
  | 'initializing'
  | 'ready'
  | 'active'
  | 'suspended'
  | 'unbinding'
  | 'releasing'
  | 'failed'
  | 'disposed'
```

### 3.2 状态语义

| 状态 | 说明 |
|---|---|
| created | Binding 已创建 |
| acquiring | 正在获取 Engine 或资源租约 |
| binding | 正在建立宿主绑定 |
| initializing | 正在初始化 Engine |
| ready | Engine 已准备就绪 |
| active | 当前 Adapter 正在驱动或使用 Engine |
| suspended | 当前 Binding 已暂停 |
| unbinding | 正在解除宿主绑定 |
| releasing | 正在释放 Adapter 资源 |
| failed | 生命周期操作失败 |
| disposed | Binding 已终态销毁 |

`ready` 与 `active` 必须分离。

Engine 已经初始化完成，并不意味着当前宿主已经开始渲染。

### 3.3 状态转换

```text
CREATED
   │
   ▼
ACQUIRING
   │
   ▼
BINDING
   │
   ▼
INITIALIZING
   │
   ▼
READY
   │
   ▼
ACTIVE
   │
   ├──────────────┐
   ▼              ▼
SUSPENDED       UNBINDING
   │              │
   ▼              ▼
ACTIVE         RELEASING
                  │
                  ▼
               DISPOSED
```

任何状态都可能进入 `failed`，但失败状态仍应允许执行受控清理。

### 3.4 生命周期对象

```ts
interface AdapterBinding {
  readonly id: string

  readonly engineId: string

  readonly generation: number

  readonly state: AdapterLifecycleState

  readonly ownership: EngineOwnership

  suspend(): Promise<void>

  resume(): Promise<void>

  unbind(): Promise<void>

  dispose(): Promise<void>
}
```

状态字段必须通过只读接口暴露。

不得允许宿主直接修改内部生命周期状态。

---

## 4. Engine 所有权模型

### 4.1 所有权类型

```ts
type EngineOwnership =
  | 'owned'
  | 'borrowed'
  | 'shared'
```

### 4.2 Owned

Owned 表示 Adapter 或其上层 Provider 创建并承担 Engine 的最终销毁责任。

典型场景：

- React Provider 内部创建 Engine。
- Vue Provider 内部创建 Engine。
- Web Component 内部创建 Engine。

要求：

- 创建责任主体必须明确。
- 创建者拥有 Dispose 权限。
- 下层子组件只借用实例。
- 所有权不能因普通组件重渲染而改变。
- 销毁前必须检查绑定关系和活跃租约。

### 4.3 Borrowed

Borrowed 表示 Engine 由外部创建，Adapter 仅使用。

要求：

- Adapter 可以订阅事件。
- Adapter 可以绑定宿主。
- Adapter 可以提交允许范围内的配置更新。
- Adapter 可以暂停自己的绑定。
- Adapter 不得擅自 Dispose Engine。
- Adapter 必须释放自己创建的资源。

### 4.4 Shared

Shared 表示 Engine 由共享所有者管理，多个 Adapter 可以持有独立租约。

要求：

- 通过 Lease Manager 获取访问租约。
- 每个租约具有独立 ID。
- 释放租约不等于销毁 Engine。
- 最终销毁权属于 Shared Resource Owner。
- 租约状态必须可追踪。

### 4.5 所有权决策表

| 操作 | Owned | Borrowed | Shared |
|---|---|---|---|
| Subscribe | 允许 | 允许 | 允许 |
| Bind Host | 允许 | 允许 | 允许 |
| Update Config | 按权限允许 | 按权限允许 | 按权限允许 |
| Suspend Binding | 允许 | 允许 | 允许 |
| Release Adapter Resources | 允许 | 允许 | 允许 |
| Release Lease | 不适用 | 不适用 | 允许 |
| Dispose Engine | 所有者允许 | 禁止 | 仅 Shared Owner |

### 4.6 单一销毁责任主体

一个 Engine Instance 在任意时刻必须只有一个有效的销毁责任主体。

禁止多个 Adapter 同时声明 Owned。

当一个 Engine 从一个 Owner 转移到另一个 Owner 时，必须使用显式 Ownership Transfer。

---

## 5. Ownership Transfer

### 5.1 转移条件

所有权转移必须满足：

1. Engine Instance 处于可转移状态。
2. 原所有者明确释放所有权。
3. 新所有者明确接受所有权。
4. 不存在尚未完成的销毁操作。
5. 现有 Binding 和 Lease 均已完成协调。
6. 转移过程具备唯一 Transfer ID。

### 5.2 转移模型

```ts
interface OwnershipTransfer {
  readonly transferId: string

  readonly engineId: string

  readonly fromOwnerId: string

  readonly toOwnerId: string

  readonly generation: number

  readonly status:
    | 'pending'
    | 'accepted'
    | 'committed'
    | 'rejected'
    | 'failed'
}
```

### 5.3 转移失败

转移失败时必须明确最终责任主体。

不得出现双方都认为自己不负责 Dispose，或者双方都认为自己有权 Dispose 的状态。

### 5.4 V1.0 边界

V1.0 可以不实现跨应用或跨进程的所有权转移。

但内部数据模型和状态机必须为后续扩展预留边界。

---

## 6. Binding 与 Engine 分离

### 6.1 Binding 定义

Binding 表示 Adapter 与 Engine 之间的一组使用关系。

一个 Engine 可以被多个逻辑 Adapter Binding 引用，但是否允许多个宿主同时驱动渲染，仍由 Core 的 Renderer Surface 能力决定。

### 6.2 Binding 类型

```ts
type BindingKind =
  | 'canvas'
  | 'state'
  | 'event'
  | 'controls'
  | 'headless'
```

### 6.3 Binding 生命周期

Binding 的创建、暂停、解除绑定和销毁不应直接决定 Engine 的最终生命周期。

例如：

- Canvas Binding 可以解除，但 Engine 仍保留。
- Event Binding 可以销毁，但 Scene 保留。
- State Binding 可以重建，但 Runtime 不需要重新初始化。
- Headless Binding 可以没有 DOM 宿主。

### 6.4 多 Binding 冲突

必须检测：

- 重复绑定相同宿主。
- 多个 Binding 同时控制同一个 Surface。
- 相互冲突的尺寸更新。
- 重复启动 Frame Scheduler。
- 不兼容的 Renderer 配置。
- 共享实例上的并发配置事务。

冲突必须通过 Core Contract 或 Adapter Policy 明确处理，不得依赖隐式覆盖。

---

## 7. Resource Scope 资源作用域

### 7.1 作用域类型

```ts
type AdapterResourceScope =
  | 'binding'
  | 'component'
  | 'provider'
  | 'application'
  | 'shared'
```

### 7.2 作用域语义

| Scope | 生命周期 | 典型资源 |
|---|---|---|
| binding | 单个 Binding | Canvas Binding、ResizeObserver |
| component | 单个组件 | DOM Listener、临时订阅 |
| provider | Provider | Engine State Bridge |
| application | 应用 | 全局注册表、共享服务 |
| shared | 共享所有者 | Engine Lease、共享资源引用 |

### 7.3 作用域层级

```text
Application Scope
       │
       ▼
Provider Scope
       │
       ▼
Component Scope
       │
       ▼
Binding Scope
```

Shared Scope 可以由外部 Owner 管理，不强制纳入上述树形层级。

### 7.4 Scope 规则

1. 子 Scope 不能直接销毁父 Scope 资源。
2. 父 Scope 关闭时，应协调子 Scope 清理。
3. 一个资源只能拥有一个最终释放责任主体。
4. 多个使用方通过 Lease 或 Subscription 共享资源。
5. Scope Dispose 必须幂等。
6. 资源注册必须记录创建者和归属 Scope。

---

## 8. 资源注册与释放契约

### 8.1 Resource Handle

```ts
interface AdapterResourceHandle {
  readonly id: string

  readonly scope: AdapterResourceScope

  readonly kind: string

  readonly state:
    | 'active'
    | 'releasing'
    | 'released'
    | 'failed'

  release(): Promise<void>
}
```

### 8.2 Resource Registration

```ts
interface ResourceRegistration<T> {
  resource: T

  scope: AdapterResourceScope

  release: (resource: T) => void | Promise<void>

  label?: string
}
```

### 8.3 Resource Scope Manager

```ts
interface ResourceScopeManager {
  register<T>(
    registration: ResourceRegistration<T>
  ): AdapterResourceHandle

  releaseScope(
    scope: AdapterResourceScope
  ): Promise<CleanupReport>

  releaseAll(): Promise<CleanupReport>
}
```

### 8.4 资源注册要求

每个 Adapter 创建的资源必须注册，除非该资源明确属于无状态、无需释放的纯数据对象。

资源登记至少记录：

- Resource ID。
- Resource Kind。
- Scope。
- Owner ID。
- Creation Time。
- Generation。
- Release Handler。
- Release State。

---

## 9. 统一清理协议

### 9.1 清理阶段

统一清理分为：

1. Quiesce。
2. Unbind。
3. Cancel。
4. Unsubscribe。
5. Release Adapter Resources。
6. Release Lease。
7. Dispose Owned Engine。
8. Finalize。

### 9.2 阶段定义

| 阶段 | 操作 |
|---|---|
| Quiesce | 停止接收新的 Adapter 操作 |
| Unbind | 解除 DOM、Canvas 和宿主绑定 |
| Cancel | 取消可取消的异步任务 |
| Unsubscribe | 解除事件和状态订阅 |
| Release Adapter Resources | 释放 Observer、Listener、Bridge 等 |
| Release Lease | 释放共享资源租约 |
| Dispose Owned Engine | 由合法 Owner 销毁 Engine |
| Finalize | 记录报告并标记终态 |

### 9.3 清理顺序

默认采用上述顺序。

如果具体资源之间存在依赖，必须通过依赖关系调整释放顺序。

禁止简单地按照注册顺序释放所有资源。

### 9.4 并行清理

只有不存在依赖关系的资源才允许并行释放。

例如：

- 多个互不依赖的 DOM Listener。
- 多个独立 Observer。
- 独立的状态订阅。

存在依赖的资源必须按拓扑顺序释放。

### 9.5 清理失败隔离

单个资源释放失败不得直接终止整个 Cleanup Coordinator。

必须：

1. 记录失败资源。
2. 继续释放其他独立资源。
3. 聚合清理结果。
4. 保留必要的失败上下文。
5. 返回结构化 CleanupReport。

---

## 10. Cleanup Report

### 10.1 数据模型

```ts
interface CleanupReport {
  readonly cleanupId: string

  readonly ownerId: string

  readonly startedAt: number

  readonly completedAt?: number

  readonly status:
    | 'completed'
    | 'partial'
    | 'failed'

  readonly released: string[]

  readonly failed: CleanupFailure[]

  readonly skipped: CleanupSkip[]
}
```

### 10.2 失败信息

```ts
interface CleanupFailure {
  resourceId: string

  resourceKind: string

  error: AdapterError
}
```

### 10.3 跳过信息

```ts
interface CleanupSkip {
  resourceId: string

  reason:
    | 'borrowed'
    | 'already_released'
    | 'ownership_mismatch'
    | 'dependency_blocked'
}
```

### 10.4 结果解释

| 状态 | 含义 |
|---|---|
| completed | 所有要求释放的资源均已释放 |
| partial | 部分资源释放失败或被跳过 |
| failed | 清理流程无法完成主要目标 |

清理报告不能只通过日志输出，必须可供诊断接口读取。

---

## 11. 异步操作与 Generation Guard

### 11.1 问题

框架组件可能在以下过程中卸载或替换 Engine：

- Renderer 初始化。
- Worker 启动。
- GPU Device 获取。
- Scene 加载。
- 资源下载。
- 异步配置更新。

如果旧操作完成后仍然修改当前状态，会产生跨实例污染。

### 11.2 Generation

每个 Adapter Binding 必须维护单调递增 Generation。

```ts
interface GenerationToken {
  readonly ownerId: string

  readonly bindingId: string

  readonly generation: number
}
```

### 11.3 校验规则

异步操作完成后，必须检查：

- Binding 是否仍然有效。
- Generation 是否匹配。
- Engine ID 是否匹配。
- 所有权是否仍然有效。
- 当前状态是否允许提交结果。

不匹配时，旧结果必须被忽略或清理。

### 11.4 Async Operation

```ts
interface AdapterAsyncOperation<T> {
  readonly id: string

  readonly generation: number

  readonly status:
    | 'pending'
    | 'running'
    | 'completed'
    | 'cancelled'
    | 'failed'
    | 'stale'

  cancel(): Promise<void>

  result: Promise<T>
}
```

### 11.5 取消边界

并非所有异步操作都可以真正取消。

必须区分：

- 可取消操作。
- 协作式取消操作。
- 不可取消但可忽略结果的操作。

不可取消操作完成后，如果 Generation 已失效，不得提交旧结果。

---

## 12. Suspend、Resume 与 Unbind

### 12.1 Suspend

Suspend 表示暂时停止当前 Adapter Binding 的活动。

可能涉及：

- 暂停帧请求。
- 停止宿主事件转发。
- 暂停尺寸更新。
- 暂停可暂停的订阅。

Suspend 不意味着：

- Dispose Engine。
- 释放全部 GPU 资源。
- 删除 Scene。
- 销毁 Worker。

具体行为必须由 Engine 和 Renderer 能力决定。

### 12.2 Resume

Resume 恢复已暂停的 Binding。

必须重新验证：

- Engine 状态。
- Renderer 状态。
- Surface 有效性。
- 资源租约。
- Generation。
- 当前尺寸和 DPR。

### 12.3 Unbind

Unbind 表示解除当前 Adapter 与宿主的绑定。

例如：

- Canvas 不再绑定 Engine。
- DOM Listener 被移除。
- ResizeObserver 被断开。
- 事件订阅被解除。

Unbind 不自动 Dispose Engine。

### 12.4 Dispose

Dispose 表示销毁当前 Adapter Binding 或资源所有者。

必须明确 Dispose 的对象是：

- Binding。
- Adapter Resource Scope。
- Provider。
- Engine Instance。

不得使用含义不明确的统一 `dispose()` 隐式销毁所有层级。

---

## 13. 多框架生命周期映射

### 13.1 React

| React 生命周期 | 统一行为 |
|---|---|
| Provider 创建 | 创建 Provider Scope |
| Effect Mount | 建立 Binding |
| Effect Cleanup | 清理当前 Effect 资源 |
| Component Unmount | 释放 Component Scope |
| Provider Unmount | 释放 Provider Scope |
| Strict Mode 重执行 | Generation 隔离和幂等清理 |

不得将 Effect Cleanup 直接等同于 Engine Dispose。

### 13.2 Vue

| Vue 生命周期 | 统一行为 |
|---|---|
| setup | 创建轻量 Binding 描述 |
| onMounted | 建立宿主 Binding |
| onScopeDispose | 释放当前 Scope |
| onDeactivated | 按策略 Suspend 或 Detach |
| onActivated | Resume 或重新 Bind |
| Provider 销毁 | 释放 Provider Scope |

不得因普通 Composable 清理而销毁 Borrowed Engine。

### 13.3 Web Component

| Custom Element 生命周期 | 统一行为 |
|---|---|
| constructor | 创建轻量控制器 |
| connectedCallback | 建立 Binding |
| disconnectedCallback | Suspend 或 Unbind |
| connectedCallback 再次调用 | 恢复或重建 Binding |
| dispose | 显式终止 Element 资源 |

不得将短暂 DOM Disconnect 直接解释为永久销毁。

### 13.4 统一映射原则

三种框架只负责触发统一生命周期操作。

所有权、资源清理和 Generation 语义由 Adapter Lifecycle Contract 统一定义。

---

## 14. 并发与竞争处理

### 14.1 典型竞争

- Initialize 与 Dispose 同时发生。
- Bind 与 Unbind 同时发生。
- Suspend 与 Resume 同时发生。
- Engine Replacement 与旧初始化完成同时发生。
- 两个 Owner 同时请求 Dispose。
- 多个 Binding 同时修改共享配置。

### 14.2 生命周期操作串行化

同一 Binding 的状态转换必须串行化。

建议使用 Operation Queue 或 Lifecycle Lock。

不得依赖 JavaScript 单线程就假设异步生命周期没有竞争。

### 14.3 重复操作

| 操作 | 重复调用策略 |
|---|---|
| initialize | 返回当前初始化 Promise 或当前结果 |
| bind | 已绑定时幂等或明确拒绝 |
| suspend | 已暂停时幂等 |
| resume | 已活动时幂等 |
| unbind | 已解除时幂等 |
| release | 已释放时幂等 |
| dispose | 已销毁时幂等 |

### 14.4 超时

清理操作可以配置超时，但超时不等于资源已经成功释放。

超时后必须记录：

- 超时操作。
- 资源 ID。
- 当前状态。
- 是否仍存在后台执行。
- 是否需要后续恢复或人工诊断。

不得在超时后谎报 Cleanup Completed。

---

## 15. 错误与诊断

### 15.1 错误分类

```text
OWNERSHIP
LIFECYCLE
BINDING
RESOURCE
SUBSCRIPTION
ASYNC_OPERATION
GENERATION
CLEANUP
CONCURRENCY
TIMEOUT
```

### 15.2 错误码

```text
GAQ-ADL-001 OWNERSHIP_CONFLICT
GAQ-ADL-002 INVALID_OWNERSHIP_TRANSFER
GAQ-ADL-003 MULTIPLE_DISPOSAL_OWNERS
GAQ-ADL-004 INVALID_LIFECYCLE_TRANSITION
GAQ-ADL-005 BINDING_CONFLICT
GAQ-ADL-006 RESOURCE_SCOPE_NOT_FOUND
GAQ-ADL-007 RESOURCE_RELEASE_FAILED
GAQ-ADL-008 CLEANUP_PARTIAL_FAILURE
GAQ-ADL-009 CLEANUP_TIMEOUT
GAQ-ADL-010 STALE_GENERATION
GAQ-ADL-011 ASYNC_OPERATION_NOT_CANCELABLE
GAQ-ADL-012 LEASE_RELEASE_FAILED
GAQ-ADL-013 DISPOSE_ALREADY_RUNNING
GAQ-ADL-014 CONCURRENT_LIFECYCLE_OPERATION
GAQ-ADL-015 ENGINE_DISPOSAL_FORBIDDEN
```

### 15.3 诊断指标

至少采集：

- Active Binding Count。
- Active Resource Count。
- Active Lease Count。
- Pending Async Operation Count。
- Cleanup Duration。
- Cleanup Failure Count。
- Stale Generation Result Count。
- Ownership Conflict Count。
- Dispose Attempt Count。
- Resource Scope Leak Count。

### 15.4 泄漏诊断

泄漏诊断需要区分：

- 明确未释放的资源。
- 已解除引用但仍等待 GC 的对象。
- 浏览器托管资源。
- GPU 内存估计值。
- 不可精确测量的资源。

不得将无法观测的浏览器内部资源直接报告为精确泄漏字节数。

---

## 16. 测试与验收

### 16.1 单元测试

- Lifecycle State Machine。
- Ownership Manager。
- Ownership Transfer。
- Resource Scope Manager。
- Cleanup Coordinator。
- Generation Manager。
- Async Operation Manager。
- Lease Manager。

### 16.2 集成测试

- React Mount/Unmount。
- React Strict Mode。
- Vue Scope Dispose。
- Vue KeepAlive。
- Web Component Disconnect/Reconnect。
- 多 Provider。
- 多 Binding。
- Engine Replacement。
- Owned/Borrowed/Shared。

### 16.3 故障注入

模拟：

- Observer 释放失败。
- Event Unsubscribe 失败。
- Worker 无法响应。
- GPU Device Lost。
- Renderer Dispose 失败。
- 异步初始化迟到。
- Cleanup 超时。
- 多个 Dispose 同时发生。

### 16.4 验收清单

| ID | 验收标准 |
|---|---|
| ADL-001 | 统一生命周期状态模型 |
| ADL-002 | 统一 AdapterBinding |
| ADL-003 | Owned 所有权正确 |
| ADL-004 | Borrowed 所有权正确 |
| ADL-005 | Shared 所有权正确 |
| ADL-006 | 单一销毁责任主体 |
| ADL-007 | 支持 Ownership Transfer 模型 |
| ADL-008 | 支持 Binding 与 Engine 分离 |
| ADL-009 | 支持多 Binding 管理 |
| ADL-010 | 支持 Resource Scope |
| ADL-011 | 资源注册完整 |
| ADL-012 | Scope Dispose 幂等 |
| ADL-013 | Cleanup 阶段明确 |
| ADL-014 | 资源依赖顺序正确 |
| ADL-015 | 清理失败隔离 |
| ADL-016 | 提供 Cleanup Report |
| ADL-017 | Generation Guard 正确 |
| ADL-018 | 支持异步操作追踪 |
| ADL-019 | 支持协作式取消 |
| ADL-020 | 支持 Suspend |
| ADL-021 | 支持 Resume |
| ADL-022 | 支持 Unbind |
| ADL-023 | 支持 Dispose |
| ADL-024 | React 生命周期映射正确 |
| ADL-025 | Vue 生命周期映射正确 |
| ADL-026 | Web Component 生命周期映射正确 |
| ADL-027 | 生命周期操作串行化 |
| ADL-028 | 重复操作幂等 |
| ADL-029 | 清理超时不虚报成功 |
| ADL-030 | 具备资源泄漏诊断 |
| ADL-031 | 具备所有权冲突诊断 |
| ADL-032 | 具备异步竞态测试 |
| ADL-033 | 具备故障注入测试 |
| ADL-034 | 不越权释放 Core 资源 |
| ADL-035 | 所有 Adapter 共享统一 Contract |

---

## 17. 分阶段实施计划

### V1：统一生命周期模型

- 定义 Adapter Lifecycle State。
- 定义 AdapterBinding。
- 定义 EngineOwnership。
- 定义生命周期状态转换。
- 建立统一 Contract。

### V2：资源作用域

- 实现 ResourceScopeManager。
- 实现 ResourceRegistration。
- 实现 ResourceHandle。
- 实现 Lease 管理。
- 实现 Scope Dispose。

### V3：清理协调器

- 实现 Cleanup Coordinator。
- 实现资源依赖排序。
- 实现 Cleanup Report。
- 实现失败隔离。
- 实现幂等释放。

### V4：异步与并发治理

- 实现 Generation Manager。
- 实现 Async Operation Manager。
- 实现取消与超时。
- 实现生命周期串行化。
- 实现 Engine Replacement。

### V5：框架适配与质量验证

- React Adapter 集成。
- Vue Adapter 集成。
- Web Component 集成。
- 多实例和共享资源测试。
- 故障注入和泄漏诊断。
- CI 质量门禁。

---

## 18. 禁止事项

1. 将组件卸载直接等同于 Engine Dispose。
2. 将 Unbind 直接等同于 Dispose。
3. 多个 Adapter 同时声明 Owned。
4. Borrowed Adapter 销毁外部 Engine。
5. Shared Adapter 绕过 Lease Manager 销毁实例。
6. 不登记 Adapter 创建的可释放资源。
7. 子 Scope 直接释放父 Scope 资源。
8. 清理失败后直接终止所有清理操作。
9. 不校验 Generation 就提交异步结果。
10. 仅依赖 JavaScript 单线程避免生命周期竞争。
11. 将超时视为资源已经释放。
12. 允许多个并发 Dispose 执行无保护的销毁逻辑。
13. 通过 Adapter 直接释放 Core 内部 GPU 资源。
14. 将浏览器 GC 作为主要资源清理机制。
15. 不生成清理报告。
16. 通过全局状态隐藏资源所有权冲突。

---

## 19. 架构决策记录

### ADR-ADL-001：采用统一 Adapter Lifecycle Contract

**决策：** React、Vue 和 Web Component 共享生命周期契约。

理由：避免同一 Engine 在不同框架下表现不一致。

### ADR-ADL-002：Owned、Borrowed、Shared 三种所有权

**决策：** 所有 Engine Instance 必须具有明确所有权。

理由：避免资源误释放。

### ADR-ADL-003：Engine 与 Binding 分离

**决策：** Binding 生命周期不自动决定 Engine 生命周期。

理由：支持多宿主和独立状态订阅。

### ADR-ADL-004：采用 Resource Scope

**决策：** 所有 Adapter 资源按作用域登记。

理由：实现可追踪、可验证的资源释放。

### ADR-ADL-005：采用 Cleanup Coordinator

**决策：** 统一编排清理流程。

理由：处理资源依赖、失败隔离和清理报告。

### ADR-ADL-006：采用 Generation Guard

**决策：** 异步操作必须携带 Generation。

理由：防止旧操作污染新实例。

### ADR-ADL-007：清理过程失败隔离

**决策：** 独立资源清理失败不能阻止其他资源释放。

理由：提高系统恢复能力。

### ADR-ADL-008：显式区分 Suspend、Unbind 与 Dispose

**决策：** 三种操作分别定义。

理由：避免组件生命周期与 Engine 生命周期混淆。

---

## 20. 冻结建议

建议将以下内容作为跨框架 Adapter 实现基线：

1. 统一 Adapter Lifecycle Contract。
2. Engine Instance 与 Adapter Binding 分离。
3. Owned、Borrowed、Shared 三种所有权。
4. 单一销毁责任主体。
5. Resource Scope 统一资源登记。
6. Cleanup Coordinator 统一资源释放。
7. Cleanup Report 记录实际结果。
8. Generation Guard 隔离旧异步操作。
9. Suspend、Resume、Unbind、Dispose 语义分离。
10. React、Vue、Web Component 使用相同生命周期契约。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 21. GAQ-08 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 本篇完成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 待生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 待生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 待生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：5/10，剩余 5 篇。**

下一篇：**GAQ-08-06《Adapter 事件、状态订阅与响应式桥接规范》**。