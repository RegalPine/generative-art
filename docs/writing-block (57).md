# GAQ-08-06：Adapter 事件、状态订阅与响应式桥接规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-06 |
| 规范名称 | Adapter 事件、状态订阅与响应式桥接规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Core Event、Engine State、Scene Snapshot、Framework Adapter |
| 上游规范 | GAQ-08-01、GAQ-08-02、GAQ-08-03、GAQ-08-04、GAQ-08-05、GAQ-01、GAQ-03 |

---

## 1. 建设目标

### 1.1 目标

建立统一的跨框架事件与状态订阅体系，使不同 Adapter 能够以一致的方式获取 Engine 状态、监听事件和消费 Scene Snapshot。

重点解决：

1. Core Event 与框架事件之间缺乏统一映射。
2. Engine State 与 React、Vue 响应式状态之间缺乏统一桥接。
3. 高频事件可能导致组件重复更新。
4. 不同 Adapter 对状态订阅和取消订阅的处理方式不一致。
5. Scene Snapshot 与 Engine State 的版本一致性需要明确。
6. 事件回调异常可能影响事件转发链路。
7. 订阅生命周期与资源释放之间缺乏统一管理。
8. 多个组件订阅同一状态时可能产生重复开销。

### 1.2 非目标

本规范不负责：

- 替代 Core Event Dispatcher。
- 替代 Runtime 内部状态机。
- 将 Vue Ref 或 React State 引入 Core。
- 将所有 Runtime 内部状态公开给 UI。
- 使用 DOM Event 取代 Core Event。
- 将每帧所有指标转换成响应式状态。

### 1.3 基本原则

| 原则 | 说明 |
|---|---|
| Core-first | Core 定义事件和状态契约 |
| Framework Neutrality | 桥接层不依赖特定框架 |
| Snapshot Consistency | 状态读取基于稳定快照 |
| Fine-grained Subscription | 支持选择性订阅 |
| Event Isolation | 订阅者异常不得破坏事件分发 |
| Backpressure | 高频事件必须具备流量控制 |
| Explicit Cleanup | 每个订阅都有明确清理路径 |
| Stable Identity | 相同状态未变化时保持稳定身份 |

---

## 2. 总体架构

### 2.1 分层结构

```text
Core Runtime
     │
     ├── Engine Event Dispatcher
     ├── Engine State Store
     ├── Scene Snapshot Store
     └── Diagnostics Store
             │
             ▼
     Adapter Bridge Layer
             │
     ├── Event Bridge
     ├── State Bridge
     ├── Snapshot Bridge
     ├── Selector Engine
     ├── Subscription Manager
     ├── Notification Scheduler
     └── Error Boundary
             │
             ▼
      Framework Adapters
             │
      ├── React
      ├── Vue
      └── Web Components
```

### 2.2 职责边界

| 子系统 | 职责 |
|---|---|
| Core Event Dispatcher | 产生和分发引擎事件 |
| Engine State Store | 提供稳定的状态读取接口 |
| Scene Snapshot Store | 提供不可变 Scene Snapshot |
| Event Bridge | 转换和过滤事件 |
| State Bridge | 桥接 Engine State |
| Snapshot Bridge | 管理 Snapshot 订阅 |
| Selector Engine | 选择性提取状态 |
| Subscription Manager | 管理订阅生命周期 |
| Notification Scheduler | 合并和调度通知 |
| Error Boundary | 隔离订阅回调异常 |

### 2.3 依赖约束

Core 不得依赖：

- React。
- Vue。
- Custom Elements。
- DOM Event。
- Framework Ref。
- Framework Component State。

Adapter Bridge 可以依赖 Core Public API，但不得依赖 Core 内部私有实现。

---

## 3. 统一事件模型

### 3.1 Engine Event

所有公开事件必须采用统一结构。

```ts
interface EngineEvent<T = unknown> {
  readonly id: string

  readonly type: string

  readonly engineId: string

  readonly timestamp: number

  readonly sequence: number

  readonly version: number

  readonly source: string

  readonly payload: Readonly<T>

  readonly metadata?: Readonly<
    Record<string, unknown>
  >
}
```

### 3.2 字段定义

| 字段 | 说明 |
|---|---|
| id | 事件唯一标识 |
| type | 事件类型 |
| engineId | 所属 Engine |
| timestamp | 事件发生时间 |
| sequence | Engine 内单调递增序列 |
| version | 相关状态版本 |
| source | 事件来源 |
| payload | 结构化事件数据 |
| metadata | 可选扩展信息 |

### 3.3 事件身份

事件 ID 必须在所属 Engine 范围内唯一。

Sequence 应在 Engine 生命周期内保持单调递增。

Sequence 不应被解释为跨 Engine 的全局顺序。

### 3.4 事件不可变性

事件一旦发布，不得修改其公开 Payload。

Adapter 不得直接修改 Core 传入的事件对象。

如果需要框架可观察的状态，应创建独立状态快照，而不是修改原始事件。

---

## 4. 事件分类体系

### 4.1 分类

| 分类 | 事件前缀 | 典型事件 |
|---|---|---|
| Lifecycle | `engine.*` | ready、started、stopped、disposed |
| Runtime | `runtime.*` | pipeline.started、pipeline.completed |
| Scene | `scene.*` | changed、snapshot.updated |
| Renderer | `renderer.*` | selected、initialized、lost、restored |
| Frame | `frame.*` | started、submitted、completed、failed |
| Resource | `resource.*` | created、released、failed |
| Worker | `worker.*` | ready、failed、recovered |
| Performance | `performance.*` | metrics.updated、budget.exceeded |
| Quality | `quality.*` | changed、degraded、restored |
| Extension | `extension.*` | loaded、activated、failed |

### 4.2 事件命名

统一采用：

```text
<domain>.<aggregate>.<action>
```

例如：

```text
engine.lifecycle.ready
scene.snapshot.updated
renderer.device.lost
frame.execution.completed
performance.metrics.updated
quality.level.changed
```

### 4.3 事件版本

事件 Schema 必须版本化。

事件结构发生不兼容变化时，应升级 Schema Version。

Adapter 不得根据事件名称推测未公开字段。

---

## 5. 事件订阅 Contract

### 5.1 Subscription API

```ts
interface EngineEventSubscription<T> {
  readonly id: string

  readonly eventType: string

  readonly active: boolean

  unsubscribe(): void
}
```

### 5.2 订阅接口

```ts
interface EngineEventSource {
  subscribe<T>(
    eventType: string,
    handler: (event: EngineEvent<T>) => void,
    options?: EventSubscriptionOptions
  ): EngineEventSubscription<T>
}
```

### 5.3 EventSubscriptionOptions

```ts
interface EventSubscriptionOptions {
  once?: boolean

  filter?: (
    event: EngineEvent
  ) => boolean

  signal?: AbortSignal

  priority?: number
}
```

优先级仅控制同一事件源内部的分发顺序，不得形成跨线程或跨 Engine 的全局顺序保证。

### 5.4 取消订阅

取消订阅必须满足：

- 幂等。
- 不再接收新的事件回调。
- 已经进入执行过程的回调按照明确的取消策略处理。
- 不影响其他订阅者。
- 不销毁 Engine Event Dispatcher。

### 5.5 订阅 Scope

每个订阅必须关联：

- Owner ID。
- Binding ID。
- Resource Scope。
- Generation。
- Engine ID。

默认归属于 GAQ-08-05 定义的 Component 或 Binding Scope。

---

## 6. 事件过滤与分发

### 6.1 过滤模型

事件订阅可以按以下维度过滤：

- Event Type。
- Event Domain。
- Engine ID。
- Scene ID。
- Node ID。
- Renderer ID。
- Severity。
- 自定义 Predicate。

过滤应尽量在框架桥接前完成，减少不必要的 UI 更新。

### 6.2 事件优先级

可以划分为：

| 优先级 | 事件类型 |
|---|---|
| Critical | Engine Failed、Device Lost |
| High | Lifecycle、Scene Transaction Completed |
| Normal | Renderer、Resource、Worker |
| Low | Performance、Diagnostics |
| Best Effort | 高频 Frame Metrics |

优先级不等同于事件时间顺序。

### 6.3 回调隔离

每个订阅者回调必须具有异常隔离边界。

一个订阅者抛出异常：

- 不得阻断其他订阅者。
- 不得破坏 Event Dispatcher。
- 必须生成诊断记录。
- 不得无限递归重新触发相同事件。

### 6.4 事件重入

事件回调可能触发新的 Engine 操作。

必须定义：

- 同步事件的重入边界。
- 异步事件的调度边界。
- 事件循环保护。
- 最大递归深度或任务调度保护。

默认不鼓励在事件回调中同步触发复杂的 Scene Transaction。

---

## 7. Engine State Store

### 7.1 设计目标

Engine State Store 为 Adapter 提供稳定、轻量、可订阅的状态视图。

它不是 Runtime 内部状态的完整镜像。

### 7.2 EngineStateSnapshot

```ts
interface EngineStateSnapshot {
  readonly engineId: string

  readonly version: number

  readonly status: EngineStatus

  readonly initialized: boolean

  readonly active: boolean

  readonly renderer: RendererStateSnapshot

  readonly scene: SceneStateSnapshot

  readonly performance: PerformanceStateSnapshot

  readonly error: EngineErrorSummary | null
}
```

### 7.3 状态快照要求

必须满足：

1. 只读。
2. 不可变。
3. 稳定身份。
4. 具有明确版本。
5. 不包含内部资源对象。
6. 不包含 GPU Device 或 Worker Instance。
7. 不包含大型可变 Geometry Buffer。

### 7.4 状态版本

Engine State Snapshot 的版本在公开状态实际发生变化时递增。

没有状态变化时，允许返回同一个 Snapshot 对象引用。

不得因为无意义的内部计时器更新而频繁改变整个状态版本。

### 7.5 状态更新

状态更新必须遵循：

```text
Core State Mutation
        │
        ▼
State Version Increment
        │
        ▼
Snapshot Creation
        │
        ▼
Snapshot Publication
        │
        ▼
Adapter Notification
```

Snapshot 发布应在状态变更达到公开一致性边界后执行。

---

## 8. State Bridge

### 8.1 统一接口

```ts
interface EngineStateBridge {
  getSnapshot(): EngineStateSnapshot

  subscribe(
    listener: () => void
  ): () => void

  dispose(): void
}
```

### 8.2 基本要求

- `getSnapshot()` 必须返回稳定快照。
- `subscribe()` 必须返回清理函数。
- `dispose()` 必须幂等。
- 订阅失败不得影响 Core State Store。
- 不允许在读取快照时产生副作用。

### 8.3 多订阅者

多个组件订阅同一 Engine 时，可以共享一个底层 State Bridge。

每个订阅者仍然拥有独立的订阅生命周期。

底层桥接资源只有在最后一个有效订阅释放后，才能按策略关闭。

### 8.4 状态选择

```ts
interface StateSelector<T> {
  select(
    snapshot: EngineStateSnapshot
  ): T

  equals?(
    previous: T,
    next: T
  ): boolean
}
```

Selector 必须保持纯函数。

不得在 Selector 中：

- 修改 Scene。
- 执行 Runtime 操作。
- 创建 GPU 资源。
- 注册事件。
- 启动 Worker Task。

---

## 9. Scene Snapshot Bridge

### 9.1 Scene Snapshot

Scene Snapshot 是独立于 Engine State Snapshot 的领域快照。

```ts
interface SceneSnapshotReference {
  readonly sceneId: string

  readonly revision: number

  readonly contentHash: string

  readonly generation: number
}
```

### 9.2 设计原则

Scene Snapshot 可能包含大型场景结构。

因此不得默认将整个 Scene Snapshot 转换为 React State、Vue Reactive 或 DOM Custom Event。

### 9.3 订阅方式

提供：

```ts
interface SceneSnapshotSource {
  getSnapshot(): SceneSnapshot

  subscribe(
    listener: () => void
  ): () => void
}
```

### 9.4 选择性订阅

允许按以下范围订阅：

- Scene Revision。
- Node ID。
- Component Type。
- Transform。
- Geometry Summary。
- Scene Metadata。

完整 Scene Snapshot 读取应采用显式 API。

### 9.5 Snapshot 与 ChangeSet

Scene ChangeSet 可以用于：

- 变化通知。
- 局部 UI 刷新。
- Scene Inspector。
- 选择状态更新。
- 增量预览。

但 ChangeSet 不等同于完整 Scene Snapshot。

当 ChangeSet 丢失、版本不连续或无法应用时，必须重新获取完整 Snapshot。

### 9.6 一致性

Scene Snapshot 与 ChangeSet 必须通过：

- Scene ID。
- Revision。
- Generation。

建立一致性关系。

不得把旧 Revision 的 ChangeSet 应用到不匹配的 Snapshot。

---

## 10. Selector 与 Equality

### 10.1 Selector API

```ts
interface EngineSelector<T> {
  select(
    state: EngineStateSnapshot
  ): T

  equals?: (
    previous: T,
    next: T
  ) => boolean
}
```

### 10.2 默认比较策略

| 数据类型 | 推荐策略 |
|---|---|
| Primitive | Object.is |
| Stable Object | Reference Equality |
| Array | Reference Equality |
| Summary Object | Shallow Equality |
| Large Snapshot | Version Equality |
| Derived Metrics | Domain-specific Equality |

### 10.3 比较策略边界

禁止对大型 Scene Snapshot 执行无边界深度比较。

如果选择器每次都返回新对象，必须提供合理的 Equality 策略或缓存派生结果。

### 10.4 Selector Cache

可以对昂贵 Selector 建立缓存。

缓存 Key 必须包含：

- Engine ID。
- Snapshot Version。
- Selector Identity。
- 相关输入版本。

不同 Engine 不得意外共享可变 Selector 缓存。

---

## 11. 通知调度与高频事件控制

### 11.1 通知分类

| 类别 | 默认调度 |
|---|---|
| Lifecycle | 立即通知 |
| Error | 立即通知 |
| Scene Commit | 提交完成后通知 |
| Renderer Change | 状态变更后通知 |
| Performance Metrics | 合并或采样 |
| Frame Metrics | 帧级合并 |
| Debug Trace | Best Effort |

### 11.2 Notification Scheduler

```ts
interface NotificationScheduler {
  schedule(
    key: string,
    callback: () => void,
    policy: NotificationPolicy
  ): void

  flush(): void

  cancel(key: string): void

  dispose(): void
}
```

### 11.3 调度策略

```ts
type NotificationPolicy =
  | 'immediate'
  | 'microtask'
  | 'animation-frame'
  | 'throttled'
  | 'batched'
  | 'latest-wins'
```

策略选择必须考虑：

- 事件语义。
- 延迟容忍度。
- UI 更新成本。
- 是否允许丢弃中间状态。
- 是否需要严格顺序。

### 11.4 Latest-wins

Latest-wins 只适用于中间状态可以安全丢弃的通知。

例如：

- 当前帧指标。
- 当前鼠标位置。
- 当前性能采样值。

禁止用于：

- Engine Error。
- Scene Transaction Commit。
- 资源释放结果。
- 不可逆生命周期事件。

### 11.5 背压

当通知速度超过消费者处理速度时，应采用：

- Coalesce。
- Throttle。
- Batch。
- Latest-wins。
- Drop Best Effort。

Critical 和 Error 事件不得被静默丢弃。

---

## 12. React Adapter 集成

### 12.1 基础机制

React Adapter 使用 `useSyncExternalStore` 订阅稳定的外部状态。

```ts
function useEngineState(
  engine: EngineInstance
) {
  return useSyncExternalStore(
    engine.state.subscribe,
    engine.state.getSnapshot,
    engine.state.getServerSnapshot
  )
}
```

以上为接口形态示意，实际实现必须通过 Adapter Bridge 提供的公开接口，而不是直接依赖 Core 私有字段。

### 12.2 Selector Hook

```ts
function useEngineSelector<T>(
  selector: (state: EngineStateSnapshot) => T,
  equals?: (a: T, b: T) => boolean
): T
```

要求：

- Selector 稳定。
- 支持 Equality。
- 避免无意义重新渲染。
- 不允许在 Render 阶段产生副作用。

### 12.3 Event Hook

```ts
function useEngineEvent<T>(
  type: string,
  handler: (event: EngineEvent<T>) => void
): void
```

必须：

- 处理 Handler 更新。
- 处理订阅重复。
- 处理 Strict Mode。
- 在 Effect Cleanup 时解除订阅。

### 12.4 React 状态边界

React State 只存储 UI 必需的派生值。

不得将完整 Scene Graph 或大型 GPU 资源放入 React State。

---

## 13. Vue Adapter 集成

### 13.1 基础机制

Vue Adapter 使用浅层 Ref 保存外部状态。

```ts
const state = shallowRef(
  bridge.getSnapshot()
)

const unsubscribe = bridge.subscribe(() => {
  state.value = bridge.getSnapshot()
})
```

### 13.2 Computed Selector

```ts
function useEngineSelector<T>(
  selector: (state: EngineStateSnapshot) => T
): ComputedRef<T>
```

Selector 只处理只读快照。

不得通过 Computed 修改 Engine。

### 13.3 Event Composable

```ts
function useEngineEvent<T>(
  eventType: string,
  handler: (event: EngineEvent<T>) => void
): void
```

必须关联 Effect Scope，并在 Scope Dispose 时解除订阅。

### 13.4 响应式边界

默认使用：

- `shallowRef`。
- `computed`。
- `markRaw`。
- `onScopeDispose`。

避免对大型 Engine State 或 Scene Snapshot 进行无边界深度响应式转换。

---

## 14. Web Component 集成

### 14.1 State Exposure

Web Component 通过只读 Property 暴露状态：

```ts
interface GenerativeArtElement {
  readonly status: EngineStatus

  readonly state: EngineStateSnapshot | null

  readonly error: EngineErrorSummary | null
}
```

### 14.2 Custom Events

公开状态变化事件：

```text
ga-engine-status-change
ga-scene-change
ga-renderer-change
ga-quality-change
ga-engine-error
```

### 14.3 事件 Payload

Payload 只包含稳定、可序列化的数据。

不得把完整 Scene Snapshot 自动放入 Custom Event Detail。

### 14.4 高频通知

Frame 和 Performance 通知必须支持配置关闭或采样。

不得无条件每帧触发 DOM Event。

---

## 15. 跨框架一致性

### 15.1 一致性要求

相同 Engine State 应在三个 Adapter 中表达一致。

例如：

| Core 状态 | React | Vue | Web Component |
|---|---|---|---|
| ready | useEngineStatus | useEngineStatus | status |
| scene revision | useSceneSnapshot | useSceneSnapshot | sceneRevision |
| renderer changed | useEngineEvent | useEngineEvent | Custom Event |
| engine error | Error Hook | Error Composable | Error Event |

### 15.2 差异边界

框架之间允许存在：

- Hook 与 Composable 形式差异。
- Ref 与普通对象差异。
- DOM Event 与 Callback 差异。
- 生命周期绑定差异。

但不允许存在：

- 状态语义差异。
- 事件 Payload 语义差异。
- Snapshot 版本语义差异。
- 所有权差异。
- 清理行为差异。

### 15.3 统一 Contract

所有 Adapter 必须遵循：

- EngineEvent Contract。
- EngineStateSnapshot Contract。
- SceneSnapshot Contract。
- Subscription Contract。
- Notification Policy。
- Error Isolation Contract。

---

## 16. 错误与诊断

### 16.1 错误分类

| 分类 | 说明 |
|---|---|
| EVENT | 事件生产或转发失败 |
| SUBSCRIPTION | 订阅注册或清理失败 |
| STATE | 状态读取或发布失败 |
| SNAPSHOT | Snapshot 版本或读取错误 |
| SELECTOR | Selector 执行失败 |
| NOTIFICATION | 通知调度失败 |
| BACKPRESSURE | 通知积压 |
| GENERATION | 旧代际通知 |
| FRAMEWORK | 框架桥接错误 |

### 16.2 错误码

```text
GAQ-ABS-001 EVENT_SUBSCRIPTION_FAILED
GAQ-ABS-002 EVENT_HANDLER_FAILED
GAQ-ABS-003 EVENT_SCHEMA_MISMATCH
GAQ-ABS-004 STATE_SNAPSHOT_UNSTABLE
GAQ-ABS-005 STATE_SUBSCRIPTION_FAILED
GAQ-ABS-006 SELECTOR_EXECUTION_FAILED
GAQ-ABS-007 SNAPSHOT_VERSION_MISMATCH
GAQ-ABS-008 NOTIFICATION_OVERFLOW
GAQ-ABS-009 STALE_NOTIFICATION
GAQ-ABS-010 GENERATION_MISMATCH
GAQ-ABS-011 SUBSCRIPTION_CLEANUP_FAILED
GAQ-ABS-012 FRAMEWORK_BRIDGE_FAILED
```

### 16.3 诊断指标

至少采集：

- Active Subscription Count。
- Event Dispatch Count。
- Event Handler Failure Count。
- State Notification Count。
- Snapshot Version。
- Selector Execution Duration。
- Notification Queue Depth。
- Coalesced Notification Count。
- Dropped Best-effort Event Count。
- Stale Notification Count。
- Cleanup Failure Count。

### 16.4 诊断原则

诊断事件本身不得无限递归触发相同的错误转发链路。

对于高频指标应采用采样和聚合。

---

## 17. 测试与验收

### 17.1 单元测试

- Engine Event Contract。
- Subscription Manager。
- State Bridge。
- Snapshot Bridge。
- Selector Engine。
- Equality Strategy。
- Notification Scheduler。
- Error Boundary。

### 17.2 集成测试

- React Hook 订阅。
- Vue Composable 订阅。
- Web Component Event。
- 多订阅者。
- 多 Engine。
- 高频事件。
- Scene Snapshot 更新。
- 事件异常隔离。
- Scope 清理。

### 17.3 一致性测试

相同输入事件和状态变化，应在不同 Adapter 中产生等价的公开语义。

### 17.4 验收清单

| ID | 验收标准 |
|---|---|
| ABS-001 | 统一 Engine Event Contract |
| ABS-002 | 事件 ID 唯一性明确 |
| ABS-003 | Sequence 单调性明确 |
| ABS-004 | 事件 Schema 版本化 |
| ABS-005 | 事件 Payload 不可变 |
| ABS-006 | 支持统一事件分类 |
| ABS-007 | 支持事件过滤 |
| ABS-008 | 支持订阅优先级 |
| ABS-009 | 取消订阅幂等 |
| ABS-010 | 订阅资源关联 Scope |
| ABS-011 | 订阅者异常隔离 |
| ABS-012 | 事件重入得到控制 |
| ABS-013 | 提供 EngineStateSnapshot |
| ABS-014 | Snapshot 稳定且只读 |
| ABS-015 | 状态版本语义明确 |
| ABS-016 | 支持 State Bridge |
| ABS-017 | 支持多个状态订阅者 |
| ABS-018 | 支持 Selector |
| ABS-019 | 支持 Equality 策略 |
| ABS-020 | 支持 Scene Snapshot Bridge |
| ABS-021 | Scene Revision 一致性正确 |
| ABS-022 | ChangeSet 版本匹配 |
| ABS-023 | 高频通知可以合并 |
| ABS-024 | Latest-wins 边界明确 |
| ABS-025 | Critical 事件不静默丢失 |
| ABS-026 | React Adapter 集成通过 |
| ABS-027 | Vue Adapter 集成通过 |
| ABS-028 | Web Component 集成通过 |
| ABS-029 | 旧 Generation 通知得到过滤 |
| ABS-030 | 订阅和通知清理完整 |
| ABS-031 | 多 Engine 之间状态隔离 |
| ABS-032 | 具备背压诊断 |
| ABS-033 | 具备通知性能测试 |
| ABS-034 | 具备跨框架一致性测试 |
| ABS-035 | 所有公共接口具备类型和文档 |

---

## 18. 分阶段实施计划

### V1：Core Bridge Contract

- 定义 EngineEvent。
- 定义 EngineStateSnapshot。
- 定义 Subscription Contract。
- 定义 SceneSnapshot Bridge。
- 定义错误和版本语义。

### V2：Bridge Infrastructure

- 实现 Event Bridge。
- 实现 State Bridge。
- 实现 Snapshot Bridge。
- 实现 Subscription Manager。
- 实现 Error Boundary。

### V3：选择器与通知调度

- 实现 Selector Engine。
- 实现 Equality Strategy。
- 实现 Notification Scheduler。
- 实现高频事件合并。
- 实现背压治理。

### V4：框架适配

- React Hooks。
- Vue Composables。
- Web Component Properties。
- Web Component Custom Events。
- 多框架统一 Contract。

### V5：质量治理

- 事件一致性测试。
- Snapshot 一致性测试。
- 高频事件压力测试。
- 订阅泄漏测试。
- 跨框架 E2E。
- CI 性能门禁。

---

## 19. 禁止事项

1. Core 依赖 React、Vue 或 Web Component。
2. 将全部 Runtime 内部事件公开。
3. 允许订阅者修改事件 Payload。
4. 允许事件回调异常破坏 Dispatcher。
5. 将完整 SceneGraph 放入普通 UI State。
6. 对大型 Snapshot 执行无边界深度比较。
7. 在 Selector 中执行副作用。
8. 将每帧所有指标无条件通知 UI。
9. 使用 Latest-wins 处理不可丢弃事件。
10. 将不同 Engine 的 Sequence 当作全局顺序。
11. 在 Scene Revision 不匹配时应用 ChangeSet。
12. 允许旧 Generation 通知覆盖新状态。
13. 让组件订阅在卸载后继续存在。
14. 将 Vue、React 的响应式对象传回 Core 作为领域模型。
15. 将 DOM Custom Event 当作 Core Event Dispatcher。
16. 让诊断通知无限递归。

---

## 20. 架构决策记录

### ADR-ABS-001：采用统一 Engine Event Contract

**决策：** 所有 Adapter 使用相同的 Engine Event 模型。

理由：保持跨框架事件语义一致。

### ADR-ABS-002：采用稳定 Engine State Snapshot

**决策：** 公开状态以不可变快照提供。

理由：降低状态同步复杂度。

### ADR-ABS-003：采用独立 Scene Snapshot Bridge

**决策：** Scene Snapshot 不与普通 Engine State 混为一体。

理由：Scene 结构更复杂、数据量更大。

### ADR-ABS-004：采用 Selector 和 Equality

**决策：** 支持选择性订阅和比较策略。

理由：减少不必要的组件更新。

### ADR-ABS-005：采用 Notification Scheduler

**决策：** 高频通知由统一调度层管理。

理由：防止事件洪泛。

### ADR-ABS-006：事件回调异常隔离

**决策：** 订阅者异常不影响其他订阅者。

理由：保证事件系统稳定。

### ADR-ABS-007：订阅关联 Resource Scope

**决策：** 每个订阅必须有明确生命周期。

理由：避免订阅泄漏。

### ADR-ABS-008：统一跨框架状态语义

**决策：** React、Vue 和 Web Component 共享相同状态契约。

理由：保持不同框架下的行为一致。

---

## 21. 冻结建议

建议将以下内容作为后续实现基线：

1. 统一 Engine Event Contract。
2. 统一 Engine State Snapshot。
3. Scene Snapshot 独立桥接。
4. 统一 Subscription Contract。
5. Selector 与 Equality 策略。
6. Notification Scheduler 和背压治理。
7. 订阅关联 Resource Scope。
8. 事件回调异常隔离。
9. Generation Guard 过滤过期通知。
10. React、Vue、Web Component 使用相同状态和事件语义。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 22. GAQ-08 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 已生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 本篇完成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 待生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 待生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：6/10，剩余 4 篇。**

下一篇：**GAQ-08-07《Adapter SSR、Hydration 与跨环境兼容规范》**。