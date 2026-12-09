# GAQ-05-03：Worker Pool、Task Scheduling 与并发控制规范

- **规范编号**：GAQ-05-03
- **规范名称**：Worker Pool, Task Scheduling and Concurrency Control Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Worker Manager、Worker Pool、Task Scheduler、Task Queue、Execution Planner、Runtime
- **前置规范**：
  - GAQ-05-01 Worker Execution Architecture 与 Task Model 规范
  - GAQ-05-02 Worker Message Protocol 与 Serialization Contract 规范
- **关联规范**：GAQ-01 Runtime、GAQ-02 Semantic Pipeline、GAQ-03 Scene Model、GAQ-04 Renderer

---

## 1. 规范目标

本规范定义 Worker Pool、Task Queue、任务调度、并发控制、负载均衡、背压和自适应调度策略。

GAQ-05-01 定义了 Worker 与 Task 的基础模型，GAQ-05-02 定义了消息和序列化契约。本规范解决多个任务同时提交时，如何合理分配有限执行资源的问题。

核心目标：

1. 建立统一 Worker Pool 管理模型。
2. 建立可配置的 Task Queue。
3. 定义任务优先级和公平性策略。
4. 定义 Worker 分配和负载均衡算法。
5. 建立并发度和资源预算控制。
6. 定义任务依赖 DAG 的调度规则。
7. 建立队列背压、任务合并和淘汰机制。
8. 支持任务亲和性与数据局部性优化。
9. 建立自适应 Worker Pool 管理能力。
10. 通过可观测指标验证调度策略的实际收益。

本规范不规定所有设备使用固定 Worker 数量，也不将某一种调度算法设定为永久唯一方案。

---

## 2. 核心设计原则

### 2.1 资源有限原则

Worker、CPU、内存、GPU 和消息传输能力均是有限资源。

Scheduler 必须控制并发，不能将任务数量直接转换为 Worker 数量。

### 2.2 任务优先原则

调度器根据任务的业务重要性、依赖关系、截止时间和资源需求分配执行机会。

Worker 空闲不代表所有任务都应立即执行。

### 2.3 有界队列原则

所有 Task Queue 必须具有容量上限或明确的资源预算。

不允许无限积压任务。

### 2.4 公平性原则

高优先级任务可以优先执行，但不能让低优先级任务永久饥饿。

### 2.5 成本感知原则

任务调度应考虑计算成本和数据传输成本。

小任务可能更适合主线程执行，而不是进入 Worker。

### 2.6 数据局部性原则

如果某个 Worker 已经持有任务所需的数据或资源，应优先考虑复用该 Worker。

但数据局部性不能凌驾于任务正确性和资源安全之上。

### 2.7 可解释原则

每次调度都应能够解释：

- 为什么选择该执行环境。
- 为什么选择该 Worker。
- 为什么任务排在当前顺序。
- 是否发生资源降级。
- 是否触发背压。
- 是否改变并发度。

### 2.8 可配置与可观测原则

调度参数应可配置，调度行为应可测量。

未经基准测试，不得将某个设备上的最优参数推广为所有设备的默认值。

---

## 3. Worker Pool 架构

### 3.1 总体结构

```text
Runtime
   |
   v
Execution Planner
   |
   v
Task Scheduler
   |
   +--------------------------+
   |                          |
   v                          v
Task Queue Manager       Resource Budget Manager
   |                          |
   v                          v
Priority Queues           Resource Allocator
   |                          |
   +------------+-------------+
                |
                v
          Worker Manager
                |
                v
            Worker Pool
                |
      +---------+---------+
      |         |         |
      v         v         v
   Worker A  Worker B  Worker C
      |         |         |
      +---------+---------+
                |
                v
          Task Executors
```

### 3.2 核心组件

| 组件 | 职责 |
|---|---|
| Worker Pool Manager | 管理 Pool 容量和生命周期 |
| Worker Factory | 创建 Worker |
| Worker Registry | 维护 Worker 状态 |
| Task Queue Manager | 管理待执行任务 |
| Task Scheduler | 决定任务执行顺序 |
| Worker Allocator | 选择执行 Worker |
| Resource Budget Manager | 管理资源预算 |
| Concurrency Controller | 控制并发度 |
| Backpressure Controller | 控制任务积压 |
| Affinity Manager | 管理任务与 Worker 的亲和性 |
| Scheduling Metrics | 提供调度指标 |

### 3.3 管理边界

Worker Pool Manager 负责 Worker 资源，不负责 Task 的领域含义。

Task Scheduler 负责任务调度，不负责创建 Geometry、Pattern 或 Layout 领域对象。

Resource Budget Manager 负责资源预算，不直接执行任务。

Concurrency Controller 负责并发限制，不负责业务优先级定义。

---

## 4. Worker Pool Domain Model

### 4.1 Worker Pool

Worker Pool 是同一执行能力类别下可复用 Worker 的逻辑集合。

```ts
interface WorkerPoolDescriptor {
  poolId: string;

  workerType:
    | "compute"
    | "render"
    | "asset";

  minWorkers: number;

  maxWorkers: number;

  targetWorkers: number;

  idleTimeoutMs: number;

  maxTasksPerWorker: number;

  capabilities: string[];
}
```

`targetWorkers` 是调度目标，不代表系统必须立即创建相应数量的 Worker。

### 4.2 Worker Pool State

```ts
type WorkerPoolState =
  | "uninitialized"
  | "initializing"
  | "ready"
  | "scaling"
  | "degraded"
  | "disposing"
  | "disposed";
```

### 4.3 Worker State

```ts
type ManagedWorkerState =
  | "creating"
  | "initializing"
  | "idle"
  | "busy"
  | "saturated"
  | "unhealthy"
  | "terminating"
  | "terminated";
```

### 4.4 Worker Runtime Metrics

```ts
interface WorkerLoadMetrics {
  workerId: string;

  activeTaskCount: number;

  queuedTaskCount: number;

  completedTaskCount: number;

  failedTaskCount: number;

  averageExecutionDurationMs: number;

  currentMemoryEstimateBytes?: number;

  lastHeartbeatAt?: number;

  lastTaskCompletedAt?: number;
}
```

### 4.5 Pool Snapshot

调度器应能读取不可变的 Worker Pool Snapshot。

Snapshot 至少包含：

- Worker 列表。
- Worker 状态。
- Worker 能力。
- 活动任务数。
- Pool 容量。
- 当前并发预算。
- Pool 资源使用估计。
- Snapshot Revision。

调度决策应基于一致的状态视图，避免读取过程中 Worker 状态发生变化而导致不一致分配。

---

## 5. Worker Pool 类型

### 5.1 Compute Pool

负责通用 CPU 计算。

典型任务：

- Geometry Generation。
- Pattern Generation。
- Layout Computation。
- Motion Evaluation。
- Color Resolution。
- Scene Compilation。

### 5.2 Render Pool

负责需要专用渲染环境的任务。

典型任务：

- OffscreenCanvas 渲染。
- Render Worker。
- 图像生成或处理。
- 部分后端资源准备。

Render Pool 必须与具体 Renderer 能力协商。

### 5.3 Asset Pool

负责资源加载、解析和预处理。

典型任务：

- 图像解码。
- 资源转换。
- 纹理预处理。
- 大型数据解析。
- 资源格式转换。

### 5.4 Pool 隔离

不同 Pool 可以共享底层 Worker Manager，但必须拥有独立的：

- 任务能力集合。
- 并发预算。
- 资源预算。
- 任务队列策略。
- 故障隔离策略。

初始实现不要求必须创建三个独立 Pool。

可以先使用一个 Compute Pool，通过 Task Capability 实现逻辑隔离。

---

## 6. Pool Capacity 与 Worker 数量

### 6.1 容量模型

Worker Pool 必须具有：

- Minimum Worker Count。
- Maximum Worker Count。
- Target Worker Count。
- Current Worker Count。
- Active Worker Count。
- Idle Worker Count。

### 6.2 Worker 数量决策

Worker 数量应综合考虑：

1. 环境提供的并发能力提示。
2. 设备内存预算。
3. 当前任务负载。
4. 单个 Worker 的资源占用。
5. 主线程交互压力。
6. 浏览器执行环境限制。
7. 任务类别。
8. Worker 初始化成本。

`navigator.hardwareConcurrency` 只能作为参考提示，不应被解释为可安全创建的 Worker 数量，也不保证与实际可用 CPU 核数一致。

### 6.3 初始策略

建议：

- 默认采用保守的 Worker Pool。
- 最大 Worker 数量由配置限制。
- 低负载时不维持过量空闲 Worker。
- 高负载时逐步扩容。
- 扩容必须受资源预算约束。
- 主线程始终保留交互处理能力。

具体默认值应由真实设备测试决定。

### 6.4 Pool Scaling

Pool 支持：

- Scale Up。
- Scale Down。
- Keep Warm。
- Idle Recycle。
- Emergency Shutdown。

### 6.5 Scale Up

当以下条件同时满足时，可以扩容：

- 队列持续积压。
- 当前 Worker 已接近饱和。
- 任务平均执行时间较长。
- 预计扩容收益大于初始化成本。
- 资源预算允许。

### 6.6 Scale Down

满足以下条件时，可以缩容：

- Worker 长时间空闲。
- 队列持续为空或接近空。
- 当前 Worker 数量高于目标容量。
- 没有必须保留的专用资源。
- 缩容不会破坏活动任务。

### 6.7 扩缩容稳定性

必须设置：

- 扩容冷却时间。
- 缩容冷却时间。
- 最小稳定时间。
- 最大扩缩容速率。

防止 Pool 在负载波动时反复创建和销毁 Worker。

---

## 7. Task Queue 架构

### 7.1 Queue Domain Model

Task Queue 保存已经通过验证、等待调度的任务。

```ts
interface TaskQueueDescriptor {
  queueId: string;

  priority: TaskPriority;

  maxTasks: number;

  maxEstimatedBytes?: number;

  schedulingPolicy:
    | "fifo"
    | "priority"
    | "deadline"
    | "cost-aware";
}
```

### 7.2 Queue 类型

建议逻辑上划分：

| Queue | 主要用途 |
|---|---|
| Critical Queue | 当前交互必需任务 |
| Interactive Queue | 当前画面相关计算 |
| Normal Queue | 普通场景任务 |
| Background Queue | 预计算、缓存和分析 |

队列是逻辑隔离，不要求必须创建四套物理数据结构。

### 7.3 Queue Entry

```ts
interface TaskQueueEntry {
  taskId: string;

  priority: TaskPriority;

  enqueueTime: number;

  deadlineAt?: number;

  estimatedCost?: number;

  estimatedMemoryBytes?: number;

  estimatedTransferBytes?: number;

  affinityKey?: string;

  sequence: number;
}
```

### 7.4 FIFO

同一优先级、同一调度条件下，默认采用 FIFO。

FIFO 作为稳定排序依据，不得被不透明的随机排序替代。

### 7.5 Queue Capacity

容量控制可以同时考虑：

- Task Count。
- Estimated Memory。
- Estimated Transfer Bytes。
- Queue Waiting Time。

仅限制任务数量可能无法有效控制内存压力。

### 7.6 Queue Admission

任务进入队列前必须通过 Admission Controller。

Admission Controller 检查：

- Task 合法性。
- Queue 容量。
- 资源预算。
- 优先级配额。
- 任务截止时间。
- 任务是否已经过期。
- 是否存在可合并的旧任务。

---

## 8. Task Priority Scheduling

### 8.1 优先级体系

沿用 GAQ-05-01：

```ts
type TaskPriority =
  | "critical"
  | "high"
  | "normal"
  | "low"
  | "background";
```

### 8.2 优先级定义

| 优先级 | 说明 | 典型任务 |
|---|---|---|
| critical | 当前交互不可缺少 | 当前帧关键计算 |
| high | 影响当前交互体验 | 当前场景增量计算 |
| normal | 普通计算 | 常规场景生成 |
| low | 可延后执行 | 非紧急预计算 |
| background | 后台任务 | 缓存预热 |

### 8.3 调度排序

优先级是主要排序依据，但不是唯一依据。

可以结合：

- Enqueue Time。
- Deadline。
- Task Cost。
- Dependency Readiness。
- Affinity。
- Resource Availability。

### 8.4 Priority Aging

低优先级任务等待时间过长时，可以逐步提高其调度权重。

```ts
interface PriorityAgingPolicy {
  enabled: boolean;

  agingIntervalMs: number;

  maxPromotionLevels: number;
}
```

Aging 不得修改 Task 的原始业务优先级，只改变调度阶段的有效优先级。

### 8.5 Deadline Scheduling

对具有明确截止时间的任务，可以采用 Deadline-aware Scheduling。

必须区分：

- 用户体验截止时间。
- Task Timeout。
- 任务估计完成时间。

Deadline 只是调度依据，不保证一定能够按时完成。

### 8.6 优先级保护

Background Task 不得长期占用所有 Worker。

调度器可以设置后台任务并发配额。

当 Interactive Queue 积压时，应降低后台任务执行比例。

---

## 9. Worker Allocation 与负载均衡

### 9.1 分配目标

Worker Allocator 应选择：

- 能力满足要求。
- 当前健康。
- 负载合理。
- 资源预算充足。
- 数据局部性较好。

的 Worker。

### 9.2 Worker Selection Strategy

初始支持以下策略：

| 策略 | 说明 |
|---|---|
| Round Robin | 轮询分配 |
| Least Loaded | 选择负载较低 Worker |
| Least Active Tasks | 选择活动任务较少 Worker |
| Cost-aware | 结合任务预计成本 |
| Affinity-aware | 优先复用已有数据的 Worker |
| Capability-aware | 优先选择能力匹配 Worker |

### 9.3 Least Loaded

不能只通过活动任务数量判断 Worker 负载。

一个 Worker 可能执行一个非常重的任务，另一个 Worker 可能执行多个轻量任务。

负载估计可以考虑：

\[
L(w) =
\alpha A(w) +
\beta C(w) +
\gamma M(w) +
\delta Q(w)
\]

其中：

- \(A(w)\)：活动任务数。
- \(C(w)\)：预计计算负载。
- \(M(w)\)：内存占用估计。
- \(Q(w)\)：本地等待任务数。
- \(\alpha,\beta,\gamma,\delta\)：可配置权重。

该公式是初始模型，不代表固定的最终评分参数。

### 9.4 Capability-aware Allocation

Worker 必须满足 Task 的 Required Capabilities。

能力不足时：

- 尝试其他 Worker。
- 尝试支持的回退环境。
- 或拒绝任务。

不得将 Preferred Capability 当作 Required Capability。

### 9.5 Worker Saturation

Worker 达到最大活动任务数时进入 Saturated 状态。

Saturated Worker 不应继续接受普通任务。

特殊的高优先级任务是否允许抢占，需要独立策略。

### 9.6 Worker Affinity

Affinity Key 可以表达任务对数据局部性的偏好。

例如：

- Scene ID。
- Snapshot ID。
- Resource Group ID。
- Geometry Dataset ID。

Affinity 只表示偏好，不代表数据所有权。

Worker 不再持有有效数据时，必须重新计算分配策略。

---

## 10. 并发控制

### 10.1 Concurrency Controller

Concurrency Controller 控制整个 Pool 和各 Task Category 的最大并发数。

```ts
interface ConcurrencyPolicy {
  maxGlobalConcurrency: number;

  maxPerWorkerConcurrency: number;

  maxPerTaskType?: Record<string, number>;

  maxPerRuntimeConcurrency?: number;

  reserveInteractiveSlots?: number;
}
```

### 10.2 并发维度

必须区分：

- Global Concurrency。
- Pool Concurrency。
- Worker Concurrency。
- Task Type Concurrency。
- Runtime Instance Concurrency。

### 10.3 资源预算

```ts
interface ResourceBudget {
  maxActiveTasks: number;

  maxEstimatedMemoryBytes?: number;

  maxInFlightTransferBytes?: number;

  maxActiveTransfers?: number;

  maxWorkerCount: number;
}
```

### 10.4 资源预估

任务可以声明预计资源需求：

```ts
interface TaskResourceEstimate {
  cpuCost?: number;

  memoryBytes?: number;

  transferBytes?: number;

  gpuMemoryBytes?: number;

  expectedDurationMs?: number;
}
```

这些值是调度估计，不是实际资源使用的精确测量。

### 10.5 资源不足

资源预算不足时，调度器可以：

- 延迟任务。
- 降低并发。
- 降低后台任务配额。
- 取消已过期任务。
- 拒绝超预算任务。
- 根据策略切换到主线程或其他执行环境。

不得通过忽略资源预算强行提交任务。

### 10.6 资源预留

Interactive Task 可以配置有限资源预留。

预留资源不能无限扩大，也不能让其他类别长期失去执行机会。

---

## 11. 任务依赖 DAG 调度

### 11.1 依赖模型

Task 可以依赖其他 Task 的完成结果。

```ts
interface TaskDependencyEdge {
  taskId: string;

  dependsOnTaskId: string;

  required: boolean;
}
```

### 11.2 DAG 要求

调度器必须检测循环依赖。

任务依赖图必须是有向无环图。

### 11.3 可调度条件

Task 只有在以下条件满足时才能进入 Ready 状态：

- 所有 Required Dependencies 已成功完成。
- 所需输入已经可用。
- 资源预算允许。
- Task 未取消或过期。

### 11.4 依赖失败

Required Dependency 失败时：

- 下游任务进入 Blocked 或 Failed 状态。
- 根据策略取消不再有意义的下游任务。
- 保留失败原因和依赖链。

Optional Dependency 失败时，允许按声明的降级策略继续。

### 11.5 并行执行

没有依赖关系的任务可以并行执行。

调度器必须避免将整个 Pipeline 串行化。

### 11.6 DAG 调度优化

可以支持：

- Critical Path 优先。
- Ready Queue。
- Dependency Coalescing。
- 共享输入复用。
- 批量任务提交。

Critical Path 优先不应绕过优先级和资源预算。

---

## 12. Backpressure 与 Queue Management

### 12.1 背压目标

背压用于控制任务生产速度和执行能力之间的差距。

当任务生成速度持续高于任务处理速度时，系统必须采取控制措施。

### 12.2 背压状态

```ts
type BackpressureState =
  | "normal"
  | "warning"
  | "high"
  | "critical";
```

状态判定可结合：

- 队列长度。
- 最老任务等待时间。
- 内存预算。
- Worker 饱和度。
- 数据传输积压。
- 任务过期比例。

### 12.3 背压策略

| 策略 | 说明 |
|---|---|
| Reject | 拒绝新任务 |
| Defer | 延后提交 |
| Coalesce | 合并相似任务 |
| Replace | 用新任务替换旧任务 |
| Drop | 丢弃允许丢弃的任务 |
| Throttle | 降低任务产生速率 |
| Cancel | 取消失去价值的任务 |

### 12.4 Coalescing

适用于只关心最新状态的任务。

例如连续发生的 Layout Preview 更新：

```text
Layout Update A
Layout Update B
Layout Update C
        |
        v
   Coalescing
        |
        v
Layout Update C
```

只有明确声明 Latest-wins 语义的任务才能进行合并。

### 12.5 Replace Older

旧任务被替换时，必须：

1. 标记旧任务 Superseded。
2. 尝试协作式取消。
3. 释放未使用资源。
4. 确保旧结果不会提交。
5. 将新任务加入合适队列。

### 12.6 Drop Policy

允许丢弃的任务必须显式声明可丢弃。

禁止默认丢弃：

- 当前交互必需任务。
- 事务依赖任务。
- 必须完成的资源初始化任务。
- 有副作用且尚未完成的任务。

### 12.7 Queue Overflow

队列满时必须产生可诊断的 Admission Result。

不得静默丢弃任务。

---

## 13. Task Batching

### 13.1 批处理目标

当大量小任务具有相同执行环境和相似输入结构时，可以组合为 Batch Task。

### 13.2 Batch Model

```ts
interface TaskBatch<TInput = unknown> {
  batchId: string;

  taskType: string;

  tasks: Array<{
    taskId: string;
    input: TInput;
  }>;

  executionPolicy: TaskExecutionPolicy;
}
```

### 13.3 批处理条件

适合批处理：

- 大量独立几何对象计算。
- 批量颜色解析。
- 大量路径属性转换。
- 批量资源元数据处理。

不适合：

- 强依赖不同任务实时结果。
- 任务耗时差异极大。
- 任务必须单独取消且无法拆分。
- 单个任务具有独立副作用。

### 13.4 Batch Size

批次大小必须受以下因素约束：

- 数据传输大小。
- Worker 内存预算。
- 最大执行时间。
- 任务取消粒度。
- 主线程响应性。

### 13.5 Partial Failure

Batch 必须明确失败语义：

- Atomic Batch：全部成功或全部失败。
- Partial Batch：允许部分成功。
- Isolated Batch：每个子任务独立返回结果。

默认推荐 Isolated Batch，避免单个子任务失败导致无关任务全部失败。

---

## 14. 任务抢占与公平性

### 14.1 抢占原则

默认不强制终止正在执行的 Worker Task。

任务抢占优先通过：

- 暂停尚未派发的低优先级任务。
- 延后后台任务。
- 取消可取消的低价值任务。
- 限制新任务提交。

### 14.2 Cooperative Preemption

对于支持检查点的 Task，可以实现协作式抢占。

Executor 在安全检查点保存必要状态后，释放执行资源。

### 14.3 公平性指标

至少监控：

- 各优先级平均等待时间。
- 各优先级 P95 等待时间。
- Background Task 最长等待时间。
- Interactive Task 完成延迟。
- 各队列执行份额。

### 14.4 防饥饿

可以采用：

- Priority Aging。
- Weighted Fair Scheduling。
- Queue Quota。
- Background Execution Reserve。
- Maximum Waiting Threshold。

具体策略应通过压力测试确定。

### 14.5 公平性与实时性

实时交互任务可以拥有更高优先级。

但系统必须保留后台任务最低执行机会，避免后台任务永远无法完成。

---

## 15. Adaptive Scheduling

### 15.1 定位

Adaptive Scheduling 根据运行时负载和历史执行数据动态调整调度策略。

它不是 GAQ-05 初始实现的强制要求。

### 15.2 输入指标

可以使用：

- Queue Depth。
- Queue Waiting Time。
- Worker Utilization。
- Task Duration。
- Transfer Duration。
- Memory Estimate。
- Worker Failure Rate。
- Main Thread Responsiveness。
- Task Deadline Miss Rate。

### 15.3 可调整参数

- Target Worker Count。
- Global Concurrency。
- Pool Concurrency。
- Background Quota。
- Batch Size。
- Task Dispatch Threshold。
- Worker Idle Timeout。

### 15.4 调整约束

Adaptive Scheduling 必须：

- 具有参数上下限。
- 具有调整冷却时间。
- 避免高频振荡。
- 记录调整原因。
- 允许关闭。
- 支持固定策略回退。

### 15.5 初始实现策略

建议先实现规则型自适应：

```text
Queue 持续积压
       |
       v
检查 Worker 是否饱和
       |
       +---- 否 ----> 检查任务分配和数据传输成本
       |
       +---- 是 ----> 检查资源预算
                         |
                         +---- 允许 ----> 逐步扩容
                         |
                         +---- 不允许 --> 降低后台任务配额
```

初始版本不需要引入机器学习模型。

---

## 16. 与 Semantic Pipeline 的调度集成

### 16.1 Pipeline Task 分类

建议将六层任务划分为：

| Layer | 任务类型 | 调度特征 |
|---|---|---|
| Geometry | Geometry Generation | CPU 计算密集 |
| Pattern | Pattern Generation | CPU 与内存密集 |
| Layout | Layout Computation | 计算复杂度不稳定 |
| Motion | Motion Evaluation | 高频、低延迟 |
| Color | Color Resolution | 批量计算 |
| Material | Material Preparation | 资源和格式处理 |

### 16.2 交互优先级

当前画面所依赖的任务可以提升优先级。

后台预计算不得挤占全部 Worker。

### 16.3 增量任务

当 SceneChangeSet 产生新任务时：

- 合并允许合并的旧任务。
- 取消已经失去价值的计算。
- 优先执行依赖链上影响当前画面的任务。
- 使用正确的 Snapshot Revision。
- 丢弃过期结果。

### 16.4 Pipeline Critical Path

调度器可以根据 Pipeline DAG 识别关键路径。

关键路径任务可以提高调度权重，但不能突破资源预算和取消语义。

### 16.5 Pipeline Completion

Pipeline 完成状态应根据必需节点确定。

后台任务和可选任务不应阻塞当前交互所需结果。

---

## 17. 与 Renderer 和 GPU 资源的协作

### 17.1 Renderer Task

Renderer 相关 Task 应声明：

- Required Renderer Capability。
- GPU Resource Estimate。
- Output Target。
- 是否依赖 OffscreenCanvas。
- 是否可以在主线程执行。

### 17.2 CPU 与 GPU 资源分离

CPU Worker 并发度不能直接代表 GPU 并发度。

GPU 命令提交和 GPU 执行必须由 Renderer 的资源管理与执行调度体系控制。

### 17.3 GPU 压力

GPU 资源紧张时：

- 降低并行资源创建。
- 限制同时进行的重型资源准备任务。
- 推迟非关键任务。
- 使用资源预算和 Renderer Diagnostics 反馈。

### 17.4 Offscreen Worker

Offscreen Worker 应使用专门的 Pool 或独立容量管理。

不能让通用 Compute Worker 的扩容逻辑自动创建大量 OffscreenCanvas Worker。

---

## 18. 调度诊断与指标

### 18.1 Worker Pool Metrics

至少采集：

- Pool Worker Count。
- Pool Active Worker Count。
- Pool Idle Worker Count。
- Pool Saturation。
- Pool Scale Up Count。
- Pool Scale Down Count。
- Worker Restart Count。

### 18.2 Queue Metrics

至少采集：

- Queue Depth。
- Queue Estimated Bytes。
- Queue Oldest Waiting Time。
- Queue Rejected Count。
- Queue Coalesced Count。
- Queue Superseded Count。
- Queue Dropped Count。

### 18.3 Scheduler Metrics

至少采集：

- Scheduling Decision Count。
- Average Scheduling Duration。
- Worker Allocation Duration。
- Task Queue Wait Duration。
- Task Dispatch Delay。
- Task Deadline Miss Count。
- Task Starvation Count。

### 18.4 Concurrency Metrics

至少采集：

- Global Active Task Count。
- Per Pool Active Task Count。
- Per Worker Active Task Count。
- Per Task Type Active Task Count。
- Resource Budget Utilization。

### 18.5 决策日志

每次重要调度决策应能够记录：

```ts
interface SchedulingDecision {
  taskId: string;

  selectedWorkerId?: string;

  selectedMode: string;

  policy: string;

  reason: string[];

  queueWaitMs: number;

  resourceSnapshotId: string;
}
```

决策日志不得无限增长。

---

## 19. 测试要求

### 19.1 Worker Pool Tests

覆盖：

- Pool 初始化。
- Pool 扩容。
- Pool 缩容。
- Worker 空闲回收。
- Worker 故障隔离。
- Worker 重建。
- Pool Dispose。
- 最大容量限制。

### 19.2 Queue Tests

覆盖：

- FIFO。
- Priority。
- Deadline。
- Queue Capacity。
- Queue Admission。
- Queue Overflow。
- Priority Aging。
- Queue Fairness。

### 19.3 Allocation Tests

覆盖：

- Round Robin。
- Least Loaded。
- Capability-aware。
- Affinity-aware。
- Worker Saturation。
- Worker 不健康。
- Worker 负载变化。

### 19.4 Concurrency Tests

覆盖：

- Global Concurrency。
- Per Pool Concurrency。
- Per Worker Concurrency。
- Per Task Type Concurrency。
- Resource Budget。
- 并发竞争。
- 超预算拒绝。

### 19.5 DAG Scheduling Tests

覆盖：

- 无依赖任务并行。
- 单层依赖。
- 多层依赖。
- 循环依赖拒绝。
- Required Dependency 失败。
- Optional Dependency 失败。
- Critical Path 优先。

### 19.6 Backpressure Tests

覆盖：

- Queue Warning。
- Queue High。
- Queue Critical。
- Coalescing。
- Replace Older。
- Reject。
- Throttle。
- Cancel。
- 恢复正常负载。

### 19.7 Performance Tests

至少比较：

- 单 Worker 与多 Worker。
- 不同 Pool Size。
- 不同任务大小。
- 不同批处理规模。
- 不同传输成本。
- 不同任务优先级组合。
- 不同设备内存预算。
- 自适应与固定调度策略。

性能测试必须区分计算耗时、排队耗时和数据传输耗时。

---

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WPS-001 | 建立 Worker Pool Domain Model | P0 |
| WPS-002 | Pool 具有明确容量上限 | P0 |
| WPS-003 | 支持 Worker 创建和回收 | P0 |
| WPS-004 | 支持 Pool 扩容和缩容 | P1 |
| WPS-005 | Worker 状态可观测 | P0 |
| WPS-006 | 建立统一 Task Queue | P0 |
| WPS-007 | 支持多优先级调度 | P0 |
| WPS-008 | 同优先级支持稳定排序 | P0 |
| WPS-009 | 支持 Priority Aging | P1 |
| WPS-010 | 支持 Deadline-aware Scheduling | P1 |
| WPS-011 | 支持 Worker Capability 匹配 | P0 |
| WPS-012 | 支持 Worker 负载均衡 | P0 |
| WPS-013 | 支持 Task Affinity | P1 |
| WPS-014 | 支持 Global Concurrency 限制 | P0 |
| WPS-015 | 支持 Pool Concurrency 限制 | P0 |
| WPS-016 | 支持 Task Type Concurrency 限制 | P1 |
| WPS-017 | 支持资源预算管理 | P0 |
| WPS-018 | 支持 Task Dependency DAG | P1 |
| WPS-019 | 能够检测循环依赖 | P0 |
| WPS-020 | 支持队列容量控制 | P0 |
| WPS-021 | 支持背压状态管理 | P0 |
| WPS-022 | 支持任务合并 | P1 |
| WPS-023 | 支持旧任务替换 | P1 |
| WPS-024 | 支持批量任务调度 | P1 |
| WPS-025 | 具备公平性保护机制 | P0 |
| WPS-026 | 支持后台任务执行配额 | P1 |
| WPS-027 | 支持自适应调度扩展 | P2 |
| WPS-028 | 支持调度决策追踪 | P1 |
| WPS-029 | 支持调度压力测试 | P0 |
| WPS-030 | 支持调度参数配置和固定策略回退 | P1 |

---

## 21. 分阶段实施计划

### Phase 1：Worker Pool Foundation

交付：

- Worker Pool Descriptor。
- Worker Registry。
- Worker Pool Manager。
- Worker Capacity。
- Worker State Management。

验收：Worker 能够被统一创建、复用、回收和监控。

### Phase 2：Task Queue and Scheduling

交付：

- Task Queue Manager。
- Priority Queue。
- Queue Admission。
- FIFO。
- Worker Allocator。
- 基础负载均衡。

验收：多个 Task 能够进入统一队列并按规则分配给 Worker。

### Phase 3：Concurrency and Resource Control

交付：

- Concurrency Controller。
- Resource Budget Manager。
- Worker Saturation。
- Queue Backpressure。
- Admission Control。

验收：系统能够在高负载下限制并发和任务积压。

### Phase 4：DAG and Advanced Scheduling

交付：

- Task Dependency Graph。
- Ready Queue。
- Affinity Manager。
- Priority Aging。
- Deadline-aware Scheduling。
- Batch Scheduling。

验收：Semantic Pipeline 可以执行依赖任务并行调度。

### Phase 5：Adaptive Pool Management

交付：

- Pool Scaling。
- Load Monitoring。
- Adaptive Concurrency。
- Background Quota。
- Scheduling Decision Trace。

验收：系统能够根据负载进行受控调整，并解释调度决策。

### Phase 6：Performance Optimization

交付：

- Pool Size Benchmark。
- Queue Policy Benchmark。
- Task Batching Benchmark。
- Affinity Benchmark。
- Backpressure Stress Test。
- Adaptive Scheduling Benchmark。

验收：基于真实测试数据确定默认参数和调度策略。

---

## 22. 禁止事项

1. 禁止无限创建 Worker。
2. 禁止无限积压 Task。
3. 禁止将 CPU 核心数直接作为 Worker Pool Size。
4. 禁止仅根据活动任务数量判断 Worker 负载。
5. 禁止高优先级任务永久饿死低优先级任务。
6. 禁止后台任务占用全部执行资源。
7. 禁止绕过 Concurrency Controller 直接分配 Worker。
8. 禁止超出 Resource Budget 强行提交任务。
9. 禁止没有版本约束地复用 Worker 本地缓存。
10. 禁止把 Task Affinity 当作资源所有权。
11. 禁止对不支持 Latest-wins 的任务进行合并。
12. 禁止静默丢弃队列中的任务。
13. 禁止忽略任务依赖循环。
14. 禁止 Required Dependency 失败后继续提交依赖任务。
15. 禁止把 GPU 并发等同于 CPU Worker 并发。
16. 禁止将 Pool 自动扩缩容作为无边界的资源增长机制。
17. 禁止高频调整调度参数造成系统振荡。
18. 禁止使用未经验证的成本估计作为唯一调度依据。
19. 禁止为了追求吞吐量牺牲交互响应性。
20. 禁止在没有基准测试时固定宣称某个 Pool Size 最优。

---

## 23. 架构决策记录

### ADR-WPS-001：Worker Pool 采用有界容量模型

**决策**：每个 Worker Pool 必须具有明确的最大容量。

**理由**：防止 Worker 数量和内存使用失控。

### ADR-WPS-002：Task Queue 采用优先级与公平性结合的调度策略

**决策**：优先级决定主要执行顺序，Aging 和配额用于防止饥饿。

**理由**：兼顾交互实时性与后台任务完成能力。

### ADR-WPS-003：Worker 分配采用多因素策略

**决策**：Worker 分配综合考虑能力、负载、资源和数据局部性。

**理由**：单一轮询或任务数量策略不足以反映真实执行成本。

### ADR-WPS-004：并发控制独立于 Worker Pool

**决策**：Worker Pool 管理实例，Concurrency Controller 管理执行并发。

**理由**：避免资源数量和任务数量被混为一谈。

### ADR-WPS-005：队列必须具有背压机制

**决策**：所有 Task Queue 必须具有容量和超载处理策略。

**理由**：避免任务积压造成内存压力和过期计算。

### ADR-WPS-006：Adaptive Scheduling 分阶段引入

**决策**：先实现规则型调度，再根据性能数据引入自适应策略。

**理由**：保持初始架构简单、可解释和可验证。

### ADR-WPS-007：Task Affinity 是软约束

**决策**：数据局部性只影响 Worker 选择偏好，不改变任务正确性和资源所有权规则。

**理由**：避免缓存复用影响任务一致性。

---

## 24. 冻结建议

建议将以下内容作为 GAQ-05 系列的基础调度原则：

1. Worker Pool 必须有界。
2. Task Queue 必须有界。
3. Worker Pool 和 Task Concurrency 分离管理。
4. 调度器必须支持优先级和公平性保护。
5. Worker Allocation 必须考虑能力、负载和资源。
6. 任务调度必须遵守资源预算。
7. Pipeline DAG 支持独立任务并行。
8. 队列必须支持背压。
9. 任务合并和替换必须具有明确语义。
10. Adaptive Scheduling 分阶段实现。
11. Worker Pool 参数由真实设备基准测试确定。
12. 调度行为必须可观测、可解释和可回退。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 25. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |
| GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | 已生成 |
| GAQ-05-03 | Worker Pool、Task Scheduling 与并发控制规范 | 已生成 |

**下一篇：GAQ-05-04：Worker Cancellation、Timeout、Retry 与 Recovery 规范**

重点覆盖：

- Task Cancellation 状态机。
- 协作式取消与检查点。
- Worker 强制终止边界。
- 多层 Timeout 模型。
- Retry Policy 与幂等性。
- Worker Crash Detection。
- Worker Restart 与 Pool Recovery。
- 任务恢复与结果一致性。
- 资源清理和孤儿任务处理。
- 故障注入与恢复测试。