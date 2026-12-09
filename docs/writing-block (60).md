# GAQ-08-09：Adapter 性能优化与更新调度规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-09 |
| 规范名称 | Adapter 性能优化与更新调度规范 |
| 所属系列 | GAQ-08：框架适配与公共 API |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 适配包 | `@regalpine/generative-art-react`、`@regalpine/generative-art-vue`、`@regalpine/generative-art-elements` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-08-01 ～ GAQ-08-08 |
| 关联规范 | GAQ-01、GAQ-03、GAQ-04、GAQ-05、GAQ-06 |

---

## 1. 规范目标

### 1.1 建设目标

建立跨框架统一的 Adapter 性能治理体系，规范 React、Vue、Web Component 三类适配器在状态订阅、事件通知、组件更新、尺寸同步、资源绑定和生命周期清理方面的性能行为。

本规范解决以下问题：

1. 避免 Engine 状态变化导致无关框架组件重复更新。
2. 避免高频事件和动画帧通知造成主线程负载过高。
3. 避免大型 Scene Snapshot 进入框架深层响应式系统。
4. 避免 Adapter 与 Runtime、Frame Scheduler 重复调度。
5. 避免 Resize、DPR 变化和容器测量导致频繁资源重建。
6. 避免多个 Engine 实例之间出现状态、缓存或订阅污染。
7. 建立可测量、可诊断、可验收的 Adapter 性能基线。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Semantic Preservation | Adapter 优化不得改变 Core 语义 |
| Minimal Notification | 仅通知真正依赖变化的订阅者 |
| Stable Snapshot | 相同状态应尽可能返回稳定快照引用 |
| Explicit Scheduling | 更新调度策略必须明确 |
| No Double Scheduling | 不得重复驱动 Core Frame Scheduler |
| Bounded Work | 高频更新必须具有背压或合并策略 |
| Ownership Safety | 性能优化不得破坏资源所有权 |
| Instance Isolation | 不同 Engine 的可变状态必须隔离 |
| Observable Performance | 关键成本必须可测量 |
| Progressive Optimization | 优先解决可验证的实际瓶颈 |

### 1.3 非目标

本规范不负责：

- Core Runtime 内部算法优化。
- Renderer Draw Call、Shader、GPU Pipeline 优化。
- Worker Pool 的内部调度策略。
- 六层语义算法本身的质量优化。
- 自动修改用户的 Geometry、Pattern、Layout、Motion、Color、Material 语义。
- 规定所有应用必须采用同一种框架更新频率。

这些职责分别由 GAQ-01、GAQ-02、GAQ-04、GAQ-05 和 GAQ-06 管理。

---

## 2. 性能模型与成本分类

### 2.1 Adapter 性能边界

Adapter 位于 Core Engine 与宿主 UI 框架之间。

```text
Application
    │
    ▼
Framework Components
    │
    ▼
Framework Adapter
    ├── Component Binding
    ├── State Bridge
    ├── Event Bridge
    ├── Snapshot Bridge
    ├── Resize Coordinator
    ├── Lifecycle Controller
    └── Subscription Manager
    │
    ▼
Core Engine
    ├── Runtime
    ├── Semantic Pipeline
    ├── Scene Model
    ├── Frame Scheduler
    └── Renderer
```

Adapter 负责宿主框架与 Engine 之间的数据和生命周期协调，不拥有独立的渲染执行权。

### 2.2 性能成本分类

| 成本类型 | 主要来源 | 关键指标 |
|---|---|---|
| Framework Render | React/Vue 组件更新 | Component Render Count |
| State Notification | 状态广播和订阅分发 | Notification Count |
| Event Dispatch | 事件监听器调用 | Event Dispatch Duration |
| Selector | 状态选择和比较 | Selector Duration |
| Snapshot | 状态快照创建 | Snapshot Creation Duration |
| Binding | Engine 与宿主绑定 | Binding Duration |
| Resize | 容器测量和 Surface 更新 | Resize Count、Resize Duration |
| Serialization | DTO、消息、结构复制 | Serialization Duration |
| Cleanup | 订阅与资源清理 | Cleanup Duration |
| Allocation | 临时对象和闭包分配 | Allocation Rate |

### 2.3 成本归属原则

每个性能指标必须能够确定其归属：

- Adapter 自身耗时。
- Framework 更新耗时。
- Core Engine 耗时。
- Renderer 执行耗时。
- Worker 通信耗时。
- 浏览器调度等待时间。

不得把完整 Frame Duration 全部归因于 Adapter。

### 2.4 性能数据可信度

所有性能数据必须标记：

| 可信度 | 定义 |
|---|---|
| Measured | 通过计时或运行时 API 实际测量 |
| Estimated | 根据采样或模型估算 |
| Unknown | 当前无法可靠获得 |

不得将 Estimated 指标伪装成 Measured 指标。

---

## 3. Adapter Performance Profile

### 3.1 Profile 模型

定义：

`AdapterPerformanceProfile`

```ts
interface AdapterPerformanceProfile {
  profileId: string;

  initialization: PerformanceBudget;
  steadyState: PerformanceBudget;
  interaction: PerformanceBudget;
  resize: PerformanceBudget;
  notification: PerformanceBudget;
  teardown: PerformanceBudget;

  sampling: SamplingPolicy;
}
```

### 3.2 性能预算

```ts
interface PerformanceBudget {
  maxDurationMs?: number;
  maxCountPerInterval?: number;
  maxAllocationCount?: number;
  maxPendingOperations?: number;
  severity: "warning" | "error";
}
```

预算中的阈值必须通过目标设备和基准场景确定，不得把单一设备测试结果直接作为所有设备的通用保证。

### 3.3 性能阶段

| 阶段 | 定义 | 关注点 |
|---|---|---|
| Initialization | Adapter 初始化 | 创建、绑定、订阅 |
| Steady State | 稳态运行 | 更新和通知成本 |
| Interaction | 用户交互 | 输入响应和状态反馈 |
| Resize | 容器尺寸变化 | 测量、合并和 Surface 更新 |
| Notification | 状态和事件通知 | 扇出、节流和批处理 |
| Teardown | 销毁和解绑 | 资源释放和内存回收 |

### 3.4 Profile 管理

允许应用提供自定义 Profile。

Profile 必须：

- 通过 Schema 验证。
- 明确预算作用范围。
- 支持默认值。
- 不改变 Core Engine 语义。
- 不隐式修改 Renderer 质量参数。
- 可以通过 Diagnostics 查询当前生效配置。

---

## 4. React Adapter 性能规范

### 4.1 Provider 稳定性

`EngineProvider` 的 Context Value 必须尽可能保持稳定。

禁止在每次组件 Render 时无条件创建新的 Context Value。

推荐：

```tsx
const value = useMemo(
  () => ({
    engine,
    ownership,
  }),
  [engine, ownership]
);

return (
  <EngineContext.Provider value={value}>
    {children}
  </EngineContext.Provider>
);
```

### 4.2 Context 分割

Engine Instance、Engine Status、Scene Snapshot 和高频事件不得无差别放入同一个高频更新 Context。

建议：

- Engine Context：提供稳定的 Engine 引用。
- State Subscription：提供按需状态订阅。
- Scene Snapshot Subscription：独立订阅。
- Event Subscription：独立事件通道。

### 4.3 状态订阅

优先采用 `useSyncExternalStore`。

```ts
function useEngineState<T>(
  engine: EngineInstance,
  selector: (state: EngineStateSnapshot) => T,
  equalityFn?: (a: T, b: T) => boolean
): T;
```

约束：

1. Snapshot 必须具有稳定性。
2. Selector 不得产生不必要的对象分配。
3. Equality Function 必须具有明确语义。
4. Selector 不得执行副作用。
5. 不得在 Render 阶段启动 Engine 操作。
6. 订阅必须在组件卸载时释放。

### 4.4 Selector 优化

推荐：

- 订阅最小状态片段。
- 对昂贵计算使用显式 Memoization。
- 对复合对象使用稳定比较策略。
- 对不相关状态变化避免重新通知。
- 将高频状态与低频业务状态分离。

禁止：

- 为所有状态统一使用深比较。
- 在 Selector 内执行 Scene 全量遍历。
- 在 Selector 内创建 GPU、Canvas 或 Worker 资源。
- 将每帧变化的完整 Scene Snapshot 直接作为所有组件的 Props。

### 4.5 React Memoization

允许使用：

- `memo`
- `useMemo`
- `useCallback`
- `useSyncExternalStore`

但不得把 Memoization 作为默认解决方案。

只有在以下情况有明确收益时才使用：

- 组件 Render 成本较高。
- Props 引用稳定性能够减少实际更新。
- Selector 或计算存在可测量成本。
- 避免重复创建昂贵的适配对象。

Memoization 本身也有比较和维护成本，应纳入基准测试。

### 4.6 Concurrent Rendering 与 Strict Mode

必须遵守 React 并发渲染要求：

- Render 阶段保持纯函数行为。
- Engine 初始化放在 Effect 或显式生命周期操作中。
- 异步结果必须执行 Generation Guard。
- 不依赖 Effect 只执行一次的假设。
- Strict Mode 下允许重复执行 Effect 建立与清理。
- 不使用全局标记绕过 Strict Mode 生命周期。

### 4.7 React 性能验收原则

不得仅根据 React DevTools 中的 Render 次数判断整体性能。

必须结合：

- Commit Duration。
- Component Render Duration。
- Subscription Notification Count。
- Selector Duration。
- Engine Operation Duration。
- Frame Scheduler 指标。

---

## 5. Vue Adapter 性能规范

### 5.1 Engine 实例响应式管理

Engine Instance 必须避免进入 Vue 深层响应式代理。

推荐：

```ts
const engine = shallowRef<EngineInstance | null>(null);
```

必要时使用：

```ts
markRaw(engineInstance);
```

禁止：

```ts
const engine = reactive(engineInstance);
```

Engine 内部包含复杂对象、资源句柄和可变运行时状态，不适合由 Vue 深度代理。

### 5.2 响应式桥接

仅将必要状态桥接至 Vue 响应式系统。

建议：

- Engine Instance 使用 `shallowRef`。
- 状态快照使用只读对象。
- 高频状态按需订阅。
- Selector 使用 `computed` 或独立状态桥接。
- 事件订阅使用显式生命周期清理。

### 5.3 Watch 优化

禁止对大型 Engine 配置对象进行无边界深度监听。

不推荐：

```ts
watch(
  () => props.options,
  updateEngine,
  { deep: true }
);
```

推荐：

1. 明确配置字段。
2. 计算配置 Diff。
3. 仅提交实际变化字段。
4. 使用事务式更新。
5. 对高频输入合并更新。

### 5.4 Effect Scope

每个 Composable 创建的订阅和临时资源必须绑定至明确的 Effect Scope。

在 Scope 销毁时：

- 取消订阅。
- 释放 Binding。
- 取消可取消任务。
- 清理临时资源。
- 检查异步回调是否仍然有效。

### 5.5 Vue 批量更新

允许利用 Vue 的更新批处理能力减少重复视图更新。

但必须区分：

- Vue DOM 更新完成。
- Adapter 状态同步完成。
- Engine Runtime 更新完成。
- Renderer 帧提交完成。
- GPU 执行完成。

`nextTick()` 只表示 Vue 更新队列推进到相应阶段，不代表 Engine 或 GPU 已完成执行。

---

## 6. Web Component Adapter 性能规范

### 6.1 Attribute 与 Property

Attribute 用于简单、可序列化配置。

Property 用于：

- Engine Instance。
- 复杂配置对象。
- Scene 数据。
- 回调函数。
- 资源句柄。

禁止通过频繁序列化大型 JSON Attribute 更新 Scene。

### 6.2 DOM 更新

必须避免：

- 每次状态变化都重建 Shadow DOM。
- 每帧更新大量无关 DOM 节点。
- 高频创建和销毁内部组件。
- 重复注册相同事件监听器。

推荐：

- 稳定 DOM 结构。
- 局部更新。
- 批量提交 DOM 变化。
- 明确区分状态事件和视觉帧事件。

### 6.3 Custom Event

Custom Event 必须明确频率等级。

| 事件类型 | 推荐策略 |
|---|---|
| Engine Ready | Immediate |
| Engine Error | Immediate |
| Status Change | Batched |
| Scene Change | Batched |
| Frame Complete | 可选、受控 |
| Quality Change | Immediate 或 Batched |
| Renderer Change | Immediate |

不得为了降低事件频率而丢弃错误、生命周期和事务结果等语义事件。

### 6.4 Shadow DOM

Shadow DOM 的使用应基于隔离需求，不应把它视为免费的性能优化。

必须评估：

- 样式复杂度。
- Slot 使用方式。
- 内部 DOM 数量。
- 样式更新频率。
- 组件实例数量。

---

## 7. 事件通知调度

### 7.1 调度策略

定义：

`NotificationSchedulingPolicy`

| 策略 | 行为 | 适用场景 |
|---|---|---|
| immediate | 同步通知 | 错误、关键状态 |
| microtask | 微任务批量通知 | 低延迟状态合并 |
| animationFrame | 下一动画帧通知 | 视觉相关更新 |
| batched | 聚合多个更新 | 高频状态变化 |
| throttled | 限制通知频率 | 高频进度事件 |
| latest-wins | 仅保留最新值 | 可覆盖的瞬时状态 |

### 7.2 事件语义分类

事件必须分为：

**不可丢弃事件**

- Engine Error。
- Lifecycle Transition。
- Transaction Result。
- Resource Failure。
- Renderer Failure。
- Task Failure。

**可合并事件**

- Resize Observation。
- 连续配置变化。
- 高频状态快照。
- Latest-wins 类型的进度通知。

**可采样事件**

- Frame Diagnostics。
- Performance Samples。
- 高频调试数据。

不得将不可丢弃事件错误地应用 latest-wins 或 throttle。

### 7.3 批处理模型

```ts
interface NotificationBatch {
  batchId: string;
  generation: number;
  createdAt: number;
  events: EngineEvent[];
  coalescingPolicy: "none" | "latest-wins" | "merge";
}
```

批处理必须：

- 保持必要事件顺序。
- 明确合并规则。
- 限制最大队列长度。
- 支持取消失效 Generation 的通知。
- 对合并事件保留来源和版本信息。

### 7.4 调度边界

Adapter 的通知调度不得改变 Core Event 的事实语义。

必须区分：

- Core Event 产生时间。
- Adapter 接收时间。
- Notification 入队时间。
- Framework Callback 执行时间。

---

## 8. State 与 Snapshot 性能优化

### 8.1 稳定 Snapshot

相同逻辑状态不得在每次读取时无条件创建新对象。

推荐：

- 不变数据复用。
- 结构共享。
- 按需计算。
- 版本化 Snapshot。
- 只读视图。

### 8.2 Selector Cache

Selector 缓存必须具有明确作用域：

- Engine Instance。
- Subscription。
- Selector Definition。
- Snapshot Version。

禁止使用跨 Engine 的全局缓存保存可变结果。

### 8.3 Scene Snapshot

SceneSnapshot 是 Engine 领域模型，不是普通 UI 响应式数据。

必须：

- 保持只读。
- 使用版本标识。
- 通过引用共享减少复制。
- 在 UI 需要时提供轻量投影。
- 避免每次通知执行完整序列化。

### 8.4 增量更新

当 Core 提供 SceneChangeSet 时，Adapter 应优先使用增量信息。

不得为了更新一个 UI 状态而重新遍历完整 Scene Graph。

Adapter 的增量更新只能优化 UI 投影，不能自行修改 Scene 语义。

---

## 9. Render Scheduling 与 Frame Scheduler 边界

### 9.1 双重调度禁止

Adapter 不得创建独立的渲染循环来驱动 Core Renderer。

禁止：

```ts
function renderLoop() {
  requestAnimationFrame(renderLoop);
  engine.render();
}
```

除非 Core API 明确将此调用定义为外部驱动模式，并且应用已选择该模式。

### 9.2 调度职责

| 子系统 | 职责 |
|---|---|
| Framework Scheduler | 组件更新和 DOM 提交 |
| Adapter Notification Scheduler | 状态和事件通知 |
| Runtime Scheduler | Engine 操作协调 |
| Frame Scheduler | 帧请求与帧执行编排 |
| Renderer Executor | 后端渲染执行 |
| GPU Queue | GPU 命令提交与执行 |

### 9.3 UI 更新与渲染分离

UI 状态更新不等于渲染帧执行。

必须分别管理：

- UI Notification。
- Runtime Configuration Update。
- Scene Transaction。
- Frame Request。
- Frame Submission。
- Frame Completion。

Adapter 不得将 Framework Commit 当作 Renderer Frame Complete。

### 9.4 requestAnimationFrame 使用

Adapter 可使用 `requestAnimationFrame` 实现通知合并或 UI 视觉更新。

但必须：

- 不创建第二个 Engine 渲染循环。
- 页面不可见时采用合理暂停策略。
- 处理组件卸载。
- 处理 Generation 变化。
- 不把 RAF 回调执行视为 GPU 完成。

---

## 10. Resize 与 DPR 性能治理

### 10.1 Resize 合并

沿用 GAQ-08-08 的 Resize Coordinator。

多个 Resize Observation 可以在一个调度周期内合并。

合并必须保留最终有效尺寸和对应版本号。

### 10.2 Layout Thrashing 防护

必须避免交替执行 DOM Layout Read 和 Layout Write。

推荐流程：

1. 收集尺寸读取。
2. 计算目标尺寸。
3. 合并变更。
4. 执行 DOM 或 Surface 更新。
5. 发布最终状态。

### 10.3 Surface 重建控制

尺寸变化不意味着必须销毁并重新创建所有 Renderer 资源。

必须根据后端能力选择：

- 更新 Drawing Buffer。
- Resize Existing Surface。
- Reconfigure Target。
- Recreate Required Resource。

仅在资源确实不可复用时执行重建。

### 10.4 DPR 更新

DPR 变化必须：

- 进行有效值比较。
- 合并连续变化。
- 统一 Logical/Physical Size 转换。
- 保护过期 Resize 任务。
- 受 Pixel Budget 限制。

### 10.5 零尺寸容器

零尺寸容器不得触发无意义的高成本资源反复创建。

建议进入 zero-sized 或 suspended 状态，待尺寸恢复后再重新配置。

---

## 11. Binding、Subscription 与资源复用

### 11.1 Binding 优化

Binding 必须避免重复创建不必要的桥接对象。

可复用对象包括：

- Stable Binding Descriptor。
- Event Dispatcher。
- State Selector。
- Resize Observer。
- Subscription Registry。
- Diagnostics Collector。

复用不得突破实例隔离边界。

### 11.2 Subscription 管理

订阅必须支持：

- 显式创建。
- 显式释放。
- 幂等取消。
- Generation 关联。
- 订阅数量统计。
- 泄漏诊断。

### 11.3 清理成本

Cleanup 必须可测量。

至少采集：

- Subscription Cleanup Duration。
- Binding Release Duration。
- Pending Operation Count。
- Resource Release Count。
- Cleanup Failure Count。

不得为了降低清理耗时而跳过必要资源释放。

### 11.4 资源所有权

继续遵循 GAQ-08-05：

- Owned：Adapter 有责任销毁。
- Borrowed：Adapter 不负责销毁。
- Shared：通过明确共享管理机制释放。

性能缓存不能成为绕过资源所有权规则的理由。

---

## 12. 多实例与共享治理

### 12.1 实例隔离

不同 Engine Instance 必须隔离：

- Engine State。
- Scene Snapshot。
- Subscription。
- Binding。
- Selector Cache。
- Notification Queue。
- Resize State。
- Resource Scope。

### 12.2 允许共享的对象

允许共享：

- 不可变算法代码。
- 不可变 Schema。
- 只读静态资源。
- 明确线程安全的纯函数。
- 无实例状态的工具对象。

### 12.3 禁止共享的对象

禁止未经明确设计共享：

- 可变 Engine State。
- Scene Transaction。
- Renderer Instance。
- Runtime Resource Handle。
- 实例级事件队列。
- 实例级异步任务状态。

### 12.4 缓存隔离

Cache Key 至少包含必要的实例或版本维度。

不得仅使用组件名称、Selector 名称或场景节点 ID 作为跨 Engine 的唯一缓存身份。

---

## 13. 大型 Scene 与数据传输优化

### 13.1 数据投影

Framework Adapter 应优先向 UI 提供轻量数据投影，而不是暴露整个内部运行时对象图。

```ts
interface SceneSummary {
  sceneId: string;
  revision: number;
  nodeCount: number;
  selectedNodeId?: string;
  dirty: boolean;
}
```

### 13.2 DTO 规范

跨线程或跨框架边界的数据必须使用明确 DTO。

DTO 应具备：

- 稳定 Schema。
- 可验证字段。
- 必要版本。
- 明确所有权。
- 明确传输方式。

### 13.3 深拷贝限制

禁止对大型 Scene 或 Engine 对象执行无边界 JSON 序列化与深拷贝。

优先选择：

- 不变 Snapshot。
- ChangeSet。
- Transferable。
- SharedArrayBuffer（仅在安全条件和能力支持下）。
- 按需投影。

### 13.4 Worker 边界

Worker 传输策略遵循 GAQ-05。

Adapter 不得绕过 Worker Protocol 直接传递内部可变运行时对象。

传输耗时必须独立测量，不得与 Worker 执行耗时混为一谈。

---

## 14. Adapter Performance Diagnostics

### 14.1 Profiler 架构

定义：

- AdapterProfiler。
- AdapterTraceCollector。
- AdapterMetricsCollector。
- AdapterPerformanceReporter。
- AdapterPerformanceBudgetEvaluator。

### 14.2 Trace Span

建议统一 Trace Span：

```text
adapter.binding.acquire
adapter.engine.initialize
adapter.subscription.create
adapter.notification.enqueue
adapter.notification.dispatch
adapter.selector.evaluate
adapter.snapshot.project
adapter.resize.measure
adapter.resize.apply
adapter.cleanup.release
```

Trace Span 必须能够关联 Engine Instance、Binding ID 和 Generation。

### 14.3 核心指标

| 指标 | 说明 |
|---|---|
| adapter.binding.count | 当前 Binding 数量 |
| adapter.subscription.count | 当前订阅数 |
| adapter.notification.count | 通知次数 |
| adapter.notification.pending | 待处理通知数量 |
| adapter.selector.duration | Selector 耗时 |
| adapter.snapshot.duration | Snapshot 投影耗时 |
| adapter.resize.count | Resize 应用次数 |
| adapter.resize.duration | Resize 耗时 |
| adapter.cleanup.duration | 清理耗时 |
| adapter.pending.operations | 待处理操作数量 |
| adapter.framework.render.count | 框架 Render 次数 |

### 14.4 诊断开销

Diagnostics 必须支持：

- Disabled。
- Basic。
- Detailed。

默认采用低开销模式。

详细性能采样不得在生产环境无条件持续开启。

### 14.5 性能报告

报告必须包含：

- 运行环境。
- Framework 版本。
- Engine 版本。
- Adapter 版本。
- Renderer 类型。
- Scene Complexity。
- 测试阶段。
- 采样次数。
- 统计分位数。
- 数据可信度。

---

## 15. 与 Adaptive Quality 的协同

### 15.1 职责边界

GAQ-06 负责 Engine 和 Renderer 层面的性能自适应。

GAQ-08 负责 Framework Adapter 的更新和通知效率。

Adapter 可以向 Core 提供性能信号，但不得直接修改六层语义。

### 15.2 Adapter 性能信号

```ts
interface AdapterPerformanceSignal {
  engineId: string;
  bindingId?: string;

  metric:
    | "notification-backlog"
    | "selector-duration"
    | "framework-update-duration"
    | "resize-backlog"
    | "serialization-duration";

  value: number;
  confidence: "measured" | "estimated" | "unknown";
  timestamp: number;
}
```

### 15.3 可采取的措施

Adapter 可以：

- 合并可合并通知。
- 降低非关键诊断采样频率。
- 减少不必要的 Snapshot 投影。
- 优化 Selector。
- 合并 Resize。
- 对可丢弃的调试事件进行采样。

Adapter 不得：

- 修改 Geometry。
- 修改 Pattern。
- 改变 Layout 语义。
- 修改 Motion 结果。
- 替换用户 Color。
- 降低 Material 语义要求。
- 未经授权改变 Renderer Quality Profile。

### 15.4 性能反馈闭环

性能反馈应遵循：

```text
Adapter Metrics
      │
      ▼
Performance Signal
      │
      ▼
Runtime Diagnostics
      │
      ▼
Quality Controller
      │
      ▼
Authorized Quality Decision
```

最终质量决策必须由对应治理主体作出。

---

## 16. 性能基准与测试体系

### 16.1 基准环境

基准测试必须记录：

- 浏览器及版本。
- 操作系统。
- CPU 与 GPU 信息（可获取时）。
- Framework 版本。
- Engine 版本。
- Adapter 版本。
- Renderer 类型。
- DPR。
- Scene Complexity Profile。

### 16.2 测试场景

| 场景 | 测试目标 |
|---|---|
| Cold Initialization | 冷启动成本 |
| Warm Initialization | 重复初始化成本 |
| Steady State | 稳态更新成本 |
| High-frequency Notification | 高频通知处理 |
| Selector Stress | Selector 计算成本 |
| Large Scene Projection | 大型场景投影 |
| Resize Stress | 高频尺寸变化 |
| Multi-instance | 多实例隔离 |
| Strict Mode | React 生命周期鲁棒性 |
| Vue Scope Disposal | Vue Scope 清理 |
| Web Component Reconnect | 重连和重复绑定 |
| Teardown Stress | 销毁与资源回收 |

### 16.3 测试要求

必须区分：

- 正确性测试。
- 性能基准测试。
- 内存稳定性测试。
- 竞态测试。
- 视觉回归测试。

性能测试不得替代正确性测试。

### 16.4 统计方法

性能报告至少包含：

- Median。
- P95。
- P99（样本量足够时）。
- Min/Max。
- Sample Count。

必须报告测试样本量和异常值处理方法。

不得只报告最佳单次结果。

---

## 17. 错误模型

| 错误码 | 含义 | 处理建议 |
|---|---|---|
| GAQ-APF-001 | Performance Budget Exceeded | 记录并诊断 |
| GAQ-APF-002 | Notification Backlog Exceeded | 应用合法合并策略 |
| GAQ-APF-003 | Selector Evaluation Timeout | 检查 Selector |
| GAQ-APF-004 | Snapshot Projection Failed | 保留原始状态并报告 |
| GAQ-APF-005 | Resize Queue Overflow | 合并有效尺寸 |
| GAQ-APF-006 | Stale Generation Notification | 丢弃过期通知 |
| GAQ-APF-007 | Binding Performance Degradation | 检查重复绑定 |
| GAQ-APF-008 | Cleanup Budget Exceeded | 继续必要清理并记录 |
| GAQ-APF-009 | Cross Instance Cache Violation | 拒绝非法缓存访问 |
| GAQ-APF-010 | Serialization Budget Exceeded | 检查 DTO 和传输策略 |
| GAQ-APF-011 | Scheduling Conflict | 检查双重调度 |
| GAQ-APF-012 | Diagnostics Overhead Exceeded | 降低采样等级 |

性能超预算默认属于诊断事件，不得无条件导致 Engine 进入 Failed 状态。

---

## 18. 验收标准

### 18.1 基础架构

- [ ] APF-001：Adapter 性能成本分类完整。
- [ ] APF-002：性能指标具有明确归属。
- [ ] APF-003：性能 Profile 可配置。
- [ ] APF-004：支持 Measured/Estimated/Unknown。
- [ ] APF-005：性能诊断不改变 Core 语义。

### 18.2 React

- [ ] APF-006：Provider Value 保持合理稳定。
- [ ] APF-007：支持独立状态订阅。
- [ ] APF-008：Selector 支持按需更新。
- [ ] APF-009：Snapshot 满足稳定性要求。
- [ ] APF-010：Strict Mode 下生命周期正确。
- [ ] APF-011：Render 阶段不存在 Engine 副作用。

### 18.3 Vue

- [ ] APF-012：Engine Instance 不进入深层响应式代理。
- [ ] APF-013：Composable 支持 Scope 清理。
- [ ] APF-014：配置更新支持 Diff。
- [ ] APF-015：大型 Scene 不进行无边界深度监听。
- [ ] APF-016：Vue 更新与 Engine 完成状态明确区分。

### 18.4 Web Component

- [ ] APF-017：Attribute 与 Property 职责明确。
- [ ] APF-018：状态事件具有明确调度策略。
- [ ] APF-019：DOM 更新避免不必要重建。
- [ ] APF-020：重复连接和断开不产生重复订阅。

### 18.5 调度与数据

- [ ] APF-021：不可丢弃事件不会被错误合并。
- [ ] APF-022：可合并通知具有有界队列。
- [ ] APF-023：Adapter 不重复驱动 Core Frame Scheduler。
- [ ] APF-024：Resize 支持合并和过期任务保护。
- [ ] APF-025：Scene Snapshot 不进入无边界深层响应式系统。
- [ ] APF-026：大型 Scene 支持轻量投影和增量更新。
- [ ] APF-027：跨 Engine 缓存具有实例隔离。

### 18.6 诊断与质量

- [ ] APF-028：具备 Adapter Profiler。
- [ ] APF-029：具备统一性能指标。
- [ ] APF-030：Diagnostics 支持采样等级。
- [ ] APF-031：支持性能预算评估。
- [ ] APF-032：性能报告包含环境和样本信息。
- [ ] APF-033：覆盖冷启动、稳态和高频更新。
- [ ] APF-034：覆盖多实例和资源清理。
- [ ] APF-035：性能优化前后语义结果保持一致。

---

## 19. 分阶段实施计划

### Phase 1：性能可观测性

目标：

- 建立 Adapter Metrics。
- 建立 Trace Span。
- 统一性能成本分类。
- 增加基础性能报告。

交付：

- AdapterProfiler。
- AdapterMetricsCollector。
- AdapterPerformanceReporter。

### Phase 2：状态与通知优化

目标：

- 稳定 Snapshot。
- Selector 优化。
- 按需订阅。
- 通知批处理和背压。

交付：

- State Bridge。
- Selector Cache。
- Notification Scheduler。

### Phase 3：框架适配优化

目标：

- React Context 与 Hook 优化。
- Vue 响应式桥接优化。
- Web Component DOM 更新优化。

交付：

- React Performance Adapter。
- Vue Performance Adapter。
- Web Component Performance Adapter。

### Phase 4：尺寸与数据传输优化

目标：

- Resize 合并。
- DPR 更新优化。
- 大型 Scene 轻量投影。
- Worker 数据传输优化。

交付：

- Resize Optimization。
- Snapshot Projection。
- DTO Transfer Optimization。

### Phase 5：性能门禁

目标：

- 建立固定基准场景。
- 接入 CI 性能回归。
- 建立性能预算。
- 完成多框架一致性验证。

交付：

- Adapter Benchmark Suite。
- Performance Regression Report。
- Adapter Performance Quality Gate。

---

## 20. 禁止事项

1. 禁止 Adapter 自行维护第二套 Renderer 帧循环。
2. 禁止在 React Render 阶段启动 Engine 操作。
3. 禁止把 Engine Instance 放入 Vue 深层响应式代理。
4. 禁止将完整 Scene Graph 作为高频框架状态广播。
5. 禁止对大型 Scene 执行无边界深拷贝。
6. 禁止跨 Engine 共享可变状态。
7. 禁止通过节流丢弃错误和关键生命周期事件。
8. 禁止使用深比较掩盖不合理的数据模型。
9. 禁止把 Framework Commit 当作 GPU 完成。
10. 禁止为了性能跳过资源清理。
11. 禁止把性能估算值作为实测值报告。
12. 禁止以 Adapter 优化为理由改变六层语义结果。
13. 禁止没有基准数据就宣称优化有效。
14. 禁止无条件启用高开销 Diagnostics。

---

## 21. 架构决策记录（ADR）

### ADR-APF-001：Adapter 不拥有独立渲染调度权

**决策：** Adapter 只负责 UI 更新与通知调度，Frame Scheduler 由 Core Runtime 管理。

### ADR-APF-002：状态订阅采用按需更新模型

**决策：** 默认通过稳定 Snapshot 和 Selector 减少无关通知，不采用全量状态广播。

### ADR-APF-003：高频通知采用分类调度

**决策：** 不可丢弃事件立即或可靠投递；可合并事件使用批处理；诊断事件允许采样。

### ADR-APF-004：Scene Snapshot 不进入框架深层响应式系统

**决策：** Scene Snapshot 保持 Core 领域模型边界，框架只获取必要的轻量投影。

### ADR-APF-005：跨实例状态严格隔离

**决策：** 只共享不可变数据和明确线程安全的工具，不共享可变 Engine 状态。

### ADR-APF-006：性能诊断分级启用

**决策：** 默认低开销采样，详细 Profiling 由开发和诊断模式显式启用。

### ADR-APF-007：Adapter 性能信号不直接修改语义质量

**决策：** Adapter 可以反馈性能信号，但质量决策必须由对应 Quality Controller 管理。

### ADR-APF-008：性能优化必须有基准与语义一致性验证

**决策：** 任何优化都必须证明性能收益，并确保优化前后 Core 语义结果一致。

---

## 22. 冻结建议

建议将 GAQ-08-09 作为 Adapter 性能治理的统一基线。

建议冻结以下架构约束：

1. Core Runtime 是唯一的 Engine 渲染调度主体。
2. Adapter 的更新调度与 Frame Scheduler 分离。
3. 状态订阅采用稳定 Snapshot 和按需 Selector。
4. React、Vue、Web Component 保持统一性能契约。
5. 高频事件必须具备分类调度和背压机制。
6. Scene Snapshot 不进入无边界框架响应式系统。
7. 多 Engine Instance 的可变状态严格隔离。
8. 性能诊断必须区分实测、估算和未知。
9. 性能优化不得改变六层语义结果。
10. 性能门禁必须基于可重复的基准测试。

**当前状态：V1.0 / Proposed。**

本规范定义目标架构和验收要求，不代表对应能力已经全部实现或通过性能测试。

---

## 23. 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 已生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 已生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 已生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 已生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 本篇完成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列剩余 1 篇。**

下一篇：**GAQ-08-10《Adapter 一致性测试、示例与发布治理规范》**，完成后 GAQ-08 系列收尾。