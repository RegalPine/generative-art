# GAQ-05-04：Worker Cancellation、Timeout、Retry 与 Recovery 规范

- **规范编号**：GAQ-05-04
- **规范名称**：Worker Cancellation, Timeout, Retry and Recovery Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Task Scheduler、Worker Manager、Worker Pool、Task Executor、Runtime、Semantic Pipeline
- **前置规范**：
  - GAQ-05-01 Worker Execution Architecture 与 Task Model 规范
  - GAQ-05-02 Worker Message Protocol 与 Serialization Contract 规范
  - GAQ-05-03 Worker Pool、Task Scheduling 与并发控制规范
- **关联规范**：GAQ-01 Runtime 生命周期与错误处理、GAQ-03 Scene Snapshot 与事务、GAQ-04 Renderer 生命周期

---

## 1. 规范目标

本规范定义 Worker 任务取消、超时、重试、故障检测、Worker 重建和任务恢复机制。

Worker 是独立执行环境，任务执行可能受到以下因素影响：

- 用户主动取消。
- 新版本任务替换旧版本任务。
- 任务超过截止时间。
- Worker 无响应。
- Worker 执行异常。
- Worker 运行环境崩溃。
- Worker 所依赖的资源失效。
- Runtime 或 Scene Snapshot 发生变化。
- Worker Pool 正在销毁或缩容。

如果缺乏统一的终止和恢复机制，可能产生：

- 已失效任务继续消耗 CPU。
- 旧任务结果覆盖新任务结果。
- Worker 长期占用资源。
- 任务无限重试。
- Worker 崩溃导致整个 Pool 停止工作。
- 任务取消后资源没有释放。
- 重试产生重复副作用。
- Runtime 销毁后仍有任务回调执行。

本规范建立统一的故障控制体系，使 Worker 系统具备可取消、可超时、可恢复和可诊断能力。

---

## 2. 核心设计原则

### 2.1 协作式取消优先

优先通过协议通知和执行检查点取消任务，不默认使用 Worker 强制终止。

### 2.2 有界等待

取消、超时、重试和恢复都必须具有时间或次数上限。

### 2.3 结果提交隔离

任务执行完成不代表结果可以提交。

只有仍然满足版本、生命周期和任务有效性条件的结果，才能进入 Runtime 的结果提交阶段。

### 2.4 幂等性优先

允许重试的任务必须明确幂等性要求。

无法保证幂等性的任务不得自动重试。

### 2.5 故障隔离

单个 Worker 的故障不得直接导致整个 Worker Pool 不可用。

### 2.6 资源释放优先

任务终止后，必须释放其拥有或租用的资源。

### 2.7 可观测与可解释

取消、超时、重试和恢复都必须记录原因、次数、耗时和最终结果。

### 2.8 不承诺不可能的恢复

Worker 崩溃后，未持久化的内存状态可能无法恢复。

系统必须区分可重试、可重建和不可恢复任务。

---

## 3. 故障治理总体架构

```text
                  Runtime
                     |
                     v
               Task Scheduler
                     |
          +----------+----------+
          |                     |
          v                     v
   Cancellation Manager    Timeout Manager
          |                     |
          +----------+----------+
                     |
                     v
               Task Executor
                     |
                     v
                Worker Pool
                     |
          +----------+----------+
          |                     |
          v                     v
    Failure Detector       Retry Manager
          |                     |
          +----------+----------+
                     |
                     v
              Recovery Manager
                     |
          +----------+----------+
          |                     |
          v                     v
    Worker Rebuilder     Task Recovery Planner
          |                     |
          +----------+----------+
                     |
                     v
             Result Validation
                     |
                     v
              Runtime Commit
```

### 3.1 组件职责

| 组件 | 职责 |
|---|---|
| Cancellation Manager | 管理取消请求和取消状态 |
| Timeout Manager | 管理任务和 Worker 相关超时 |
| Retry Manager | 判断是否允许重试并计算重试策略 |
| Failure Detector | 检测 Worker 和 Task 故障 |
| Recovery Manager | 协调恢复过程 |
| Worker Rebuilder | 创建替代 Worker |
| Task Recovery Planner | 判断任务能否重新执行 |
| Result Validator | 验证结果是否仍然有效 |
| Resource Cleanup Manager | 清理任务和 Worker 资源 |

这些组件在逻辑上分离，不要求初始实现时每个组件都成为独立类或独立服务。

---

## 4. Task 生命周期扩展

### 4.1 完整状态模型

```ts
type RecoverableTaskState =
  | "created"
  | "queued"
  | "scheduled"
  | "dispatched"
  | "running"
  | "cancelling"
  | "cancelled"
  | "completed"
  | "failed"
  | "timed-out"
  | "rejected"
  | "superseded"
  | "retry-waiting"
  | "recovering";
```

### 4.2 状态转换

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
   +---------> completed
   |
   +---------> failed
   |
   +---------> timed-out
   |
   +---------> cancelling
   |                |
   |                v
   |             cancelled
   |
   +---------> retry-waiting
   |                |
   |                v
   |             queued
   |
   +---------> recovering
                    |
                    v
                 queued
```

### 4.3 终态

以下状态为终态：

- completed
- failed
- cancelled
- timed-out
- rejected
- superseded

终态任务不得重新进入普通执行流程。

重试必须创建新的 Task Attempt，不能直接将终态任务改回 running。

### 4.4 Task 与 Attempt 分离

一个逻辑任务可以有多个执行尝试。

```ts
interface TaskExecutionAttempt {
  attemptId: string;

  taskId: string;

  attemptNumber: number;

  workerId?: string;

  startedAt?: number;

  completedAt?: number;

  state:
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | "cancelled"
    | "timed-out";

  failureCode?: string;
}
```

Task 表示逻辑工作单元，Attempt 表示一次实际执行。

该区分是实现重试、诊断和故障恢复的基础。

---

## 5. Cancellation Model

### 5.1 取消目标

Cancellation 负责使不再需要的任务停止执行，并确保其结果不再提交。

取消可能来自：

- 用户调用 API。
- Runtime Dispose。
- Pipeline 更新。
- Scene Snapshot 替换。
- 新任务取代旧任务。
- Timeout。
- Worker Pool Shutdown。
- 上游依赖失败。

### 5.2 取消请求

```ts
interface TaskCancellationRequest {
  taskId: string;

  reason:
    | "user-request"
    | "superseded"
    | "runtime-disposed"
    | "snapshot-invalidated"
    | "timeout"
    | "dependency-failed"
    | "pool-shutdown"
    | "system-policy";

  requestedAt: number;

  deadlineAt?: number;

  forceAfterDeadline?: boolean;
}
```

### 5.3 取消结果

```ts
type CancellationResult =
  | "cancelled-before-dispatch"
  | "cancellation-requested"
  | "cancelled-cooperatively"
  | "terminated"
  | "already-completed"
  | "already-terminal"
  | "not-found";
```

### 5.4 取消状态

任务取消需要经历：

1. 接收取消请求。
2. 检查任务状态。
3. 标记任务为 cancelling。
4. 从等待队列中移除，或阻止后续派发。
5. 向执行 Worker 发送取消消息。
6. 等待 Worker 响应。
7. 确认任务停止。
8. 清理资源。
9. 进入 cancelled 终态。

对于尚未派发的任务，可以直接取消，无需通知 Worker。

### 5.5 Cancellation Token

建议在执行上下文中提供统一取消令牌。

```ts
interface CancellationToken {
  readonly cancelled: boolean;

  readonly reason?: string;

  throwIfCancelled(): void;

  onCancellationRequested(
    callback: () => void
  ): () => void;
}
```

Token 的实现必须支持：

- 多次取消请求安全处理。
- 取消原因保留。
- 回调清理。
- 已取消状态即时可见。
- 不重复触发终止副作用。

### 5.6 AbortSignal 集成

JavaScript API 应优先兼容标准 `AbortSignal`。

```ts
interface TaskExecutionOptions {
  signal?: AbortSignal;
}
```

Runtime 可以将外部 AbortSignal 转换为内部 Cancellation Token。

内部调度协议不得依赖只能在主线程使用的对象直接跨 Worker 传递。

---

## 6. Cooperative Cancellation

### 6.1 基本机制

Worker 接收到取消请求后，应在安全检查点检查取消状态。

```ts
interface TaskExecutionContext {
  taskId: string;

  attemptId: string;

  signal: AbortSignal;

  checkCancellation(): void;
}
```

### 6.2 检查点要求

以下场景必须检查取消状态：

- 任务开始。
- 大循环迭代边界。
- 批处理子任务边界。
- 大型几何计算阶段边界。
- 资源转换阶段边界。
- 数据序列化阶段边界。
- 结果提交之前。

### 6.3 长时间计算

长时间同步计算可能无法及时处理 Worker Message。

因此需要设计分段执行：

```text
Execute Segment A
       |
       v
Check Cancellation
       |
       v
Execute Segment B
       |
       v
Check Cancellation
       |
       v
Execute Segment C
       |
       v
Check Cancellation
       |
       v
Return Result
```

如果任务无法拆分，应在任务执行前明确其取消能力和最大执行时间。

### 6.4 Cancellation Granularity

```ts
type CancellationGranularity =
  | "immediate"
  | "checkpoint"
  | "batch-boundary"
  | "non-cancellable";
```

说明：

- immediate：可以快速响应取消请求。
- checkpoint：在显式检查点响应。
- batch-boundary：在批次边界响应。
- non-cancellable：不支持执行中取消。

`non-cancellable` 任务必须具备严格超时和结果隔离策略。

### 6.5 不可中断任务

对于无法中断的任务：

- 允许标记逻辑任务失效。
- 不允许提交失效结果。
- 等待执行完成或触发 Worker 回收策略。
- 不得假定逻辑取消等于物理计算已经停止。

---

## 7. Forced Termination

### 7.1 使用边界

Worker 强制终止是故障恢复手段，不是普通任务取消手段。

适用情况：

- Worker 无响应。
- Worker 超过取消宽限期。
- Worker 发生不可恢复错误。
- Worker 被判定为不健康。
- Worker Pool 必须关闭。

### 7.2 终止行为

```ts
interface WorkerTerminationPolicy {
  cancellationGracePeriodMs: number;

  forceTerminationEnabled: boolean;

  replacementPolicy:
    | "immediate"
    | "on-demand"
    | "disabled";
}
```

### 7.3 终止影响

强制终止 Worker 后：

- 该 Worker 上所有活动任务都必须进入故障处理。
- 未完成的消息不得被视为成功。
- Worker 私有缓存失效。
- Worker 拥有的临时资源必须清理。
- Transferable 资源必须检查所有权状态。
- 需要重新评估 Pool 容量。

### 7.4 终止后的任务状态

被终止 Worker 上的任务不能全部直接标记为失败后盲目重试。

必须先检查：

- 是否已产生结果。
- 是否已提交副作用。
- 是否允许重试。
- 是否具有可恢复检查点。
- 输入数据是否仍然有效。

### 7.5 Worker Termination 与 Runtime Dispose

Runtime Dispose 时应先停止新任务提交，再取消活动任务，最后回收 Worker。

如果达到销毁截止时间，允许强制终止，但必须保证 Runtime 不再接受任务结果提交。

---

## 8. Timeout Model

### 8.1 超时类型

必须区分以下超时：

| 类型 | 作用 |
|---|---|
| Queue Timeout | 等待队列中的最大等待时间 |
| Dispatch Timeout | 任务派发确认等待时间 |
| Start Timeout | Worker 接收任务后开始执行的等待时间 |
| Execution Timeout | 实际执行时间限制 |
| Overall Timeout | 任务从提交到结束的总时间限制 |
| Cancellation Timeout | 取消请求的最大等待时间 |
| Worker Heartbeat Timeout | Worker 心跳失联时间 |
| Initialization Timeout | Worker 初始化最大等待时间 |
| Recovery Timeout | 故障恢复最大时间 |

### 8.2 Timeout Descriptor

```ts
interface TaskTimeoutPolicy {
  queueTimeoutMs?: number;

  dispatchTimeoutMs?: number;

  startTimeoutMs?: number;

  executionTimeoutMs?: number;

  overallTimeoutMs?: number;

  cancellationTimeoutMs?: number;
}
```

### 8.3 Timeout 语义

所有超时均应使用单调时钟测量持续时间。

不得使用可能发生系统时间跳变的墙上时钟直接计算执行耗时。

### 8.4 超时优先级

Overall Timeout 是整个任务的总时间预算。

各阶段 Timeout 不得延长 Overall Timeout。

例如：

```text
Overall Timeout = 10s

Queue Wait       = 2s
Dispatch         = 1s
Execution        = 7s
```

上述阶段共享同一个总时间预算，不是可以无限叠加的独立时间预算。

### 8.5 超时处理

发生超时后：

1. 记录超时类型。
2. 标记逻辑任务失效。
3. 阻止结果提交。
4. 发送取消请求。
5. 等待取消宽限期。
6. 必要时终止 Worker。
7. 判断是否允许重试。
8. 清理资源。
9. 产生结构化诊断事件。

### 8.6 Worker Heartbeat

Heartbeat 用于检测 Worker 是否仍然响应。

```ts
interface WorkerHeartbeat {
  workerId: string;

  sequence: number;

  timestamp: number;

  activeTaskCount: number;

  state: string;
}
```

Heartbeat 缺失只能说明 Worker 可能失联，不能单独证明 Worker 已经崩溃。

应结合消息响应、任务进度和浏览器 Worker 错误事件进行判断。

---

## 9. Retry Policy

### 9.1 重试原则

重试必须是显式策略。

不得默认对所有失败任务自动重试。

### 9.2 Retry Descriptor

```ts
interface RetryPolicy {
  enabled: boolean;

  maxAttempts: number;

  initialDelayMs: number;

  maxDelayMs: number;

  backoff:
    | "fixed"
    | "exponential";

  jitter: boolean;

  retryableFailureCodes: string[];
}
```

### 9.3 重试条件

任务只有同时满足以下条件才能重试：

- 失败类型允许重试。
- 当前尝试次数未达到上限。
- Overall Timeout 尚有剩余预算。
- 任务输入仍然有效。
- 所需资源能够重新获得。
- 任务满足幂等性要求。
- Runtime 仍处于允许执行的状态。

### 9.4 不可重试情况

默认不重试：

- 用户主动取消。
- Runtime 已销毁。
- 输入数据无效。
- Schema 不兼容。
- 权限或能力不足。
- 确定性业务错误。
- 已发生不可逆副作用且无法确认提交状态。
- 任务明确声明不可重试。

### 9.5 Retry Backoff

指数退避：

\[
d_n = \min(d_{\max}, d_0 \cdot 2^{n-1})
\]

其中：

- \(d_0\)：初始延迟。
- \(d_{\max}\)：最大延迟。
- \(n\)：当前重试序号。

可以加入随机抖动，避免大量任务同时重新提交。

### 9.6 Retry Budget

必须限制重试预算：

- 最大尝试次数。
- 最大重试总时间。
- 最大重试资源消耗。
- Worker 级别失败频率。
- Pool 级别失败频率。

当同一 Worker 或同一任务类型持续失败时，应触发降级或熔断，而不是无限重试。

---

## 10. Idempotency 与副作用管理

### 10.1 幂等性定义

幂等任务在相同输入和相同执行语义下重复执行，不应产生额外的业务副作用。

对于纯计算任务，通常可以通过不可变输入和确定性计算实现。

### 10.2 Task Idempotency

```ts
interface TaskIdempotencyDescriptor {
  idempotencyKey: string;

  mode:
    | "pure"
    | "idempotent"
    | "non-idempotent";

  deterministic: boolean;

  sideEffectScope?: string;
}
```

### 10.3 纯计算任务

Geometry、Pattern、Layout 等纯计算任务应尽可能：

- 使用明确输入。
- 使用显式随机种子。
- 不依赖隐式全局状态。
- 不在 Worker 内修改共享业务状态。
- 将结果作为独立输出返回。

### 10.4 非幂等任务

非幂等任务不得自动重试，除非具备额外的副作用去重机制。

### 10.5 结果提交边界

Worker 只负责计算和返回结果。

Scene Snapshot 的正式更新必须由 Runtime 通过事务提交。

Worker 不得直接修改主线程的 Scene State。

---

## 11. Worker Failure Detection

### 11.1 故障类型

```ts
type WorkerFailureType =
  | "initialization-failure"
  | "runtime-error"
  | "message-error"
  | "heartbeat-timeout"
  | "task-timeout"
  | "worker-crash"
  | "resource-exhaustion"
  | "protocol-violation"
  | "unknown";
```

### 11.2 故障来源

包括：

- Worker `error` 事件。
- Worker `messageerror` 事件。
- 初始化握手超时。
- Heartbeat 超时。
- Task 执行超时。
- 协议版本不兼容。
- 非法响应。
- Worker 意外退出。
- 资源分配失败。

### 11.3 Failure Report

```ts
interface WorkerFailureReport {
  workerId: string;

  failureType: WorkerFailureType;

  errorCode: string;

  message: string;

  occurredAt: number;

  activeTaskIds: string[];

  lastHeartbeatAt?: number;

  recoverable: boolean;
}
```

### 11.4 故障隔离

检测到 Worker 故障后：

1. 将 Worker 标记为 unhealthy。
2. 禁止分配新任务。
3. 收集活动任务信息。
4. 隔离 Worker。
5. 释放或失效其临时资源。
6. 判断活动任务恢复策略。
7. 根据 Pool 策略重建 Worker。

### 11.5 故障频率控制

同一 Worker 连续故障时，应记录故障频率。

超过阈值后：

- 暂停使用该 Worker 配置。
- 降低相关能力的调度优先级。
- 尝试兼容后端。
- 或将相关任务转交其他执行环境。

---

## 12. Worker Recovery

### 12.1 恢复级别

| 级别 | 名称 | 说明 |
|---|---|---|
| R0 | Task Retry | 仅重新执行任务 |
| R1 | Worker Restart | 重建 Worker |
| R2 | Pool Recovery | 重建整个 Pool |
| R3 | Runtime Degradation | 降级到其他执行环境 |
| R4 | Runtime Recovery | 恢复 Runtime 执行状态 |

### 12.2 Worker Rebuild

Worker 重建流程：

```text
Worker Failure
      |
      v
Mark Unhealthy
      |
      v
Stop New Assignments
      |
      v
Collect Active Tasks
      |
      v
Terminate Worker
      |
      v
Cleanup Resources
      |
      v
Create Replacement Worker
      |
      v
Handshake / Initialization
      |
      v
Register Worker
      |
      v
Resume Scheduling
```

### 12.3 Pool Recovery

Pool Recovery 适用于：

- 多个 Worker 同时故障。
- Pool 内部状态不一致。
- 通信协议状态损坏。
- 资源管理状态无法可靠恢复。

Pool Recovery 必须有最大重建次数和时间预算。

### 12.4 Runtime Degradation

Worker 不可用时，Runtime 可以选择：

- 主线程执行小任务。
- 使用 Canvas2D 或其他可用 Renderer。
- 降低场景复杂度。
- 推迟非关键任务。
- 返回可解释的降级结果。

降级策略必须尊重能力契约，不能静默改变计算语义。

---

## 13. Task Recovery Planner

### 13.1 职责

Task Recovery Planner 判断失败任务是否具备重新执行条件。

### 13.2 输入

- Task Descriptor。
- Attempt History。
- Failure Report。
- Input Version。
- Scene Snapshot Version。
- Runtime State。
- Retry Budget。
- Resource Availability。

### 13.3 决策结果

```ts
type TaskRecoveryDecision =
  | "retry-same-worker"
  | "retry-other-worker"
  | "recreate-worker"
  | "fallback-execution"
  | "wait-for-resource"
  | "reject-recovery";
```

### 13.4 决策规则

| 情况 | 建议决策 |
|---|---|
| 单次任务执行错误 | 根据错误类型决定重试 |
| Worker 崩溃 | 其他 Worker 重试 |
| Worker 初始化失败 | 重建 Worker |
| 数据版本失效 | 重新生成 Task |
| 资源暂时不足 | 等待资源 |
| 能力不匹配 | 切换支持该能力的环境 |
| 非幂等副作用不确定 | 拒绝自动恢复 |
| Runtime 已销毁 | 拒绝恢复 |

### 13.5 恢复与新任务

如果输入 Snapshot 已经更新，恢复 Planner 应优先重新生成基于新 Snapshot 的 Task，而不是机械重放旧任务。

---

## 14. Result Validation 与提交隔离

### 14.1 结果验证

Worker 返回结果时必须经过 Result Validator。

```ts
interface TaskResultValidationContext {
  taskId: string;

  attemptId: string;

  expectedSnapshotVersion?: string;

  expectedConfigVersion?: string;

  runtimeGeneration: number;

  expectedProtocolVersion: string;
}
```

### 14.2 验证条件

至少检查：

- Task ID 是否匹配。
- Attempt ID 是否匹配。
- 协议版本是否兼容。
- Runtime Generation 是否有效。
- Snapshot Version 是否匹配。
- Config Version 是否匹配。
- 任务是否已经取消。
- 任务是否已经超时。
- 任务是否已被新任务替代。
- 结果 Schema 是否有效。

### 14.3 过期结果

过期结果应被拒绝提交。

允许的清理动作包括：

- 释放临时资源。
- 记录 Superseded 事件。
- 更新诊断指标。
- 释放任务关联缓存。

不得让旧任务结果覆盖新 Scene Snapshot。

### 14.4 原子提交

通过验证的结果仍需经过 Runtime 的事务提交。

对于 Scene 修改，应使用 GAQ-03 定义的 Snapshot Transaction。

Worker 结果有效不意味着 Scene Transaction 必然提交成功。

---

## 15. 资源清理

### 15.1 清理对象

- Task 临时输入。
- Task 临时输出。
- Transferable Buffer。
- ImageBitmap。
- OffscreenCanvas。
- Worker 内部缓存。
- MessagePort。
- 定时器和事件监听器。
- 任务上下文。
- 资源租约。

### 15.2 清理顺序

```text
Stop New Work
     |
     v
Cancel Active Task
     |
     v
Wait / Force Terminate
     |
     v
Release Task Resources
     |
     v
Release Worker Resources
     |
     v
Close Communication Channels
     |
     v
Remove Worker Registry Entry
```

### 15.3 资源所有权

必须区分：

- Runtime-owned Resource。
- Pool-owned Resource。
- Worker-owned Resource。
- Task-owned Resource。
- Transferred Resource。

Transferable 对象转移后，原持有方不得继续假定其仍然可用。

### 15.4 清理幂等性

清理操作必须允许安全重复调用。

```ts
interface ResourceCleanup {
  resourceId: string;

  ownerId: string;

  released: boolean;

  release(): void | Promise<void>;
}
```

重复释放不得导致 Runtime 崩溃。

---

## 16. 与 Runtime 生命周期集成

### 16.1 Runtime Stop

Stop 表示暂停运行。

默认行为：

- 停止新任务派发。
- 按配置暂停或取消活动任务。
- 保留允许保留的 Worker。
- 不销毁持久资源。

### 16.2 Runtime Dispose

Dispose 表示永久释放实例资源。

必须：

1. 拒绝新任务。
2. 取消队列任务。
3. 取消活动任务。
4. 等待有限宽限期。
5. 必要时强制终止 Worker。
6. 清理资源。
7. 关闭消息通道。
8. 销毁 Worker Pool。
9. 注销 Runtime 事件和回调。

### 16.3 Runtime Generation

每次 Runtime 重建或关键生命周期切换时，应更新 Generation 标识。

所有 Worker Task 必须携带提交时的 Runtime Generation。

Generation 不匹配的结果一律不能提交。

### 16.4 Dispose Race

必须防止以下竞态：

- Worker 任务完成与 Runtime Dispose 同时发生。
- 取消请求与结果消息同时到达。
- Worker 崩溃与重试同时发生。
- Pool 缩容与任务派发同时发生。
- Runtime Generation 更新与旧任务结果返回同时发生。

任务状态变更必须由统一的状态协调机制处理。

---

## 17. 与六层语义执行体系集成

### 17.1 Geometry

Geometry Task 通常适合重试。

前提：

- 输入参数不可变。
- 随机种子显式传入。
- 输出不直接修改 Scene。
- 计算具有确定性或明确的随机语义。

### 17.2 Pattern

Pattern Task 可使用分批计算。

任务取消时，应在对象批次或计算阶段边界检查。

### 17.3 Layout

Layout Task 可能具有复杂依赖。

必须保留输入 Snapshot 和依赖版本，以便判断恢复结果是否仍然有效。

### 17.4 Motion

Motion Task 通常具有较高时效性。

当新帧已经替代旧帧时，旧帧计算应优先取消或标记 Superseded。

### 17.5 Color

Color Task 通常适合批量计算和缓存复用。

重试时必须确保 Color Profile 和配置版本一致。

### 17.6 Material

Material Task 可能涉及资源准备。

必须确保失败后资源状态可清理，避免重复创建纹理、图像或其他后端资源。

### 17.7 语义结果一致性

任务重试不能改变语义层的输入契约。

相同输入、配置版本和随机种子应遵循相同的计算语义。

---

## 18. 错误模型

### 18.1 错误分类

| 错误类别 | 示例 | 默认可重试 |
|---|---|---|
| Cancellation | 用户取消 | 否 |
| Timeout | 执行超时 | 条件允许 |
| Worker Failure | Worker 崩溃 | 条件允许 |
| Protocol Error | 协议不兼容 | 否 |
| Input Error | 输入非法 | 否 |
| Resource Error | 内存或资源不足 | 条件允许 |
| Dependency Error | 上游任务失败 | 通常否 |
| Runtime Error | Runtime 已销毁 | 否 |
| Result Error | 返回结果非法 | 通常否 |

### 18.2 错误码

统一采用：

`GAE-WKR-{NUMBER}`

| 错误码 | 含义 |
|---|---|
| GAE-WKR-001 | Task Cancellation Requested |
| GAE-WKR-002 | Task Cancellation Timeout |
| GAE-WKR-003 | Task Execution Timeout |
| GAE-WKR-004 | Task Queue Timeout |
| GAE-WKR-005 | Worker Initialization Timeout |
| GAE-WKR-006 | Worker Heartbeat Timeout |
| GAE-WKR-007 | Worker Runtime Error |
| GAE-WKR-008 | Worker Crash |
| GAE-WKR-009 | Worker Terminated |
| GAE-WKR-010 | Retry Budget Exhausted |
| GAE-WKR-011 | Retry Not Allowed |
| GAE-WKR-012 | Task Recovery Rejected |
| GAE-WKR-013 | Stale Task Result |
| GAE-WKR-014 | Task Attempt Mismatch |
| GAE-WKR-015 | Resource Cleanup Failure |
| GAE-WKR-016 | Worker Pool Recovery Failure |
| GAE-WKR-017 | Runtime Generation Mismatch |
| GAE-WKR-018 | Non-idempotent Retry Rejected |

### 18.3 错误上下文

每个错误应包含：

- errorCode。
- taskId。
- attemptId。
- workerId。
- runtimeId。
- failureType。
- occurredAt。
- retryable。
- recoveryDecision。
- cause。

不得将完整敏感输入数据写入普通日志。

---

## 19. 可观测性要求

### 19.1 Task Metrics

- Cancellation Request Count。
- Cancellation Success Rate。
- Cancellation Latency。
- Timeout Count。
- Retry Count。
- Retry Success Rate。
- Recovery Success Rate。
- Stale Result Count。

### 19.2 Worker Metrics

- Worker Failure Count。
- Worker Restart Count。
- Worker Recovery Duration。
- Heartbeat Timeout Count。
- Initialization Failure Count。
- Worker Resource Cleanup Failure Count。

### 19.3 Pool Metrics

- Pool Recovery Count。
- Pool Recovery Duration。
- Pool Degraded Duration。
- Pool Availability。
- Worker Replacement Count。

### 19.4 Trace

任务追踪应关联：

- Runtime ID。
- Task ID。
- Attempt ID。
- Worker ID。
- Snapshot ID。
- Correlation ID。
- Retry Parent ID。

### 19.5 诊断事件

建议提供：

```ts
type WorkerRecoveryEvent =
  | "task.cancellation-requested"
  | "task.cancelled"
  | "task.timed-out"
  | "task.retry-scheduled"
  | "task.retry-started"
  | "task.recovery-rejected"
  | "worker.unhealthy"
  | "worker.terminated"
  | "worker.recreated"
  | "pool.recovery-started"
  | "pool.recovery-completed"
  | "pool.recovery-failed";
```

---

## 20. 测试要求

### 20.1 Cancellation Tests

覆盖：

- 未派发任务取消。
- 排队任务取消。
- 执行中任务取消。
- 重复取消请求。
- 取消与完成竞态。
- 取消与超时竞态。
- Worker 不响应取消。
- 强制终止。

### 20.2 Timeout Tests

覆盖：

- Queue Timeout。
- Dispatch Timeout。
- Start Timeout。
- Execution Timeout。
- Overall Timeout。
- Cancellation Timeout。
- Heartbeat Timeout。
- Initialization Timeout。
- Recovery Timeout。

### 20.3 Retry Tests

覆盖：

- 可重试错误。
- 不可重试错误。
- 最大重试次数。
- Backoff。
- Jitter。
- Retry Budget。
- 重试与取消竞态。
- 非幂等任务拒绝重试。

### 20.4 Worker Recovery Tests

覆盖：

- Worker 初始化失败。
- Worker 运行时异常。
- Worker Crash。
- Worker Heartbeat 失联。
- Worker 重建。
- Pool Recovery。
- Recovery 超时。
- 连续故障熔断。

### 20.5 Result Validation Tests

覆盖：

- 旧 Snapshot 结果。
- 旧 Config Version 结果。
- 旧 Runtime Generation 结果。
- Attempt ID 不匹配。
- Task 已取消。
- Task 已 Superseded。
- Runtime 已 Dispose。
- 非法结果 Schema。

### 20.6 Resource Cleanup Tests

覆盖：

- 正常完成。
- 协作式取消。
- 强制终止。
- Worker 重建。
- Pool Dispose。
- 重复清理。
- Transferable 资源所有权转移。
- MessagePort 关闭。

### 20.7 Fault Injection

测试环境必须能够模拟：

- Worker 无响应。
- Worker 随机崩溃。
- Worker 初始化延迟。
- 消息丢失或协议异常。
- 资源分配失败。
- 任务长时间运行。
- 重复返回结果。
- 延迟返回旧结果。

---

## 21. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WREC-001 | 建立统一 Task Cancellation Model | P0 |
| WREC-002 | 支持未派发任务取消 | P0 |
| WREC-003 | 支持执行中协作式取消 | P0 |
| WREC-004 | 支持 Cancellation Token | P0 |
| WREC-005 | 支持 AbortSignal 集成 | P1 |
| WREC-006 | 支持取消宽限期 | P0 |
| WREC-007 | 支持受控 Worker 强制终止 | P0 |
| WREC-008 | 区分逻辑取消与物理停止 | P0 |
| WREC-009 | 建立多层 Timeout Model | P0 |
| WREC-010 | 支持 Overall Timeout | P0 |
| WREC-011 | 支持 Worker Heartbeat 检测 | P1 |
| WREC-012 | 建立 Task Attempt 模型 | P0 |
| WREC-013 | 支持 Retry Policy | P0 |
| WREC-014 | 支持最大重试次数限制 | P0 |
| WREC-015 | 支持 Retry Backoff | P1 |
| WREC-016 | 支持 Retry Budget | P1 |
| WREC-017 | 非幂等任务默认禁止自动重试 | P0 |
| WREC-018 | 支持 Worker Failure Detection | P0 |
| WREC-019 | 支持 Worker 故障隔离 | P0 |
| WREC-020 | 支持 Worker 重建 | P0 |
| WREC-021 | 支持 Pool Recovery | P1 |
| WREC-022 | 支持 Task Recovery Planner | P1 |
| WREC-023 | 支持过期结果拒绝提交 | P0 |
| WREC-024 | 支持 Runtime Generation 校验 | P0 |
| WREC-025 | 支持任务资源清理 | P0 |
| WREC-026 | 清理操作具备幂等性 | P0 |
| WREC-027 | 支持 Runtime Dispose 协同终止 | P0 |
| WREC-028 | 支持故障注入测试 | P1 |
| WREC-029 | 支持取消、重试与恢复指标 | P1 |
| WREC-030 | 支持连续故障降级和恢复限制 | P1 |

---

## 22. 分阶段实施计划

### Phase 1：Cancellation Foundation

交付：

- Cancellation Token。
- Cancellation Manager。
- Task Cancellation State。
- Worker CANCEL Message。
- 任务结果失效保护。

验收：任务能够取消，取消后的结果不能提交。

### Phase 2：Timeout Management

交付：

- Timeout Manager。
- Queue Timeout。
- Execution Timeout。
- Overall Timeout。
- Cancellation Timeout。

验收：所有关键任务阶段具有明确的超时处理策略。

### Phase 3：Retry Management

交付：

- Task Attempt。
- Retry Policy。
- Backoff。
- Retry Budget。
- Idempotency Descriptor。

验收：系统能够对允许重试的任务执行有限次重试。

### Phase 4：Worker Failure Recovery

交付：

- Failure Detector。
- Worker Health State。
- Worker Rebuilder。
- Worker Resource Cleanup。
- Recovery Planner。

验收：单个 Worker 故障不会导致整个 Pool 永久失效。

### Phase 5：Pool and Runtime Recovery

交付：

- Pool Recovery。
- Runtime Generation。
- Result Validation。
- Runtime Dispose Integration。
- Degradation Policy。

验收：Worker Pool 能够恢复或降级，旧任务结果不会污染 Runtime 状态。

### Phase 6：Fault Injection and Hardening

交付：

- Fault Injection Framework。
- Recovery Stress Tests。
- Cancellation Race Tests。
- Resource Leak Tests。
- Recovery Metrics Dashboard。

验收：在模拟故障条件下，系统能够保持状态一致性和资源安全。

---

## 23. 禁止事项

1. 禁止将 Worker 强制终止作为默认取消方式。
2. 禁止认为发送 CANCEL 消息就代表任务已经停止。
3. 禁止任务取消后继续提交计算结果。
4. 禁止无超时限制的任务执行。
5. 禁止无限重试。
6. 禁止对非幂等任务盲目重试。
7. 禁止把 Worker Crash 后的内存状态视为可恢复。
8. 禁止忽略 Task Attempt 身份。
9. 禁止旧 Attempt 覆盖新 Attempt 的结果。
10. 禁止 Worker 故障后继续向其分配新任务。
11. 禁止 Runtime Dispose 后继续接受 Worker 结果。
12. 禁止超时处理无限等待 Worker 响应。
13. 禁止取消后遗留未清理的资源和消息通道。
14. 禁止将 Heartbeat 缺失直接等同于确定性崩溃。
15. 禁止在输入 Snapshot 已失效时机械恢复旧任务。
16. 禁止在没有提交状态确认的情况下重放具有外部副作用的任务。
17. 禁止把 Worker Recovery 和 Renderer Recovery 混为一谈。
18. 禁止在没有资源预算的情况下无限重建 Worker。
19. 禁止用吞掉异常的方式掩盖恢复失败。
20. 禁止将恢复成功率作为唯一质量指标而忽略恢复时间和结果正确性。

---

## 24. 架构决策记录

### ADR-WREC-001：协作式取消优先

**决策**：默认使用 Cancellation Token 和 Worker CANCEL 消息。

**理由**：降低强制终止导致的资源丢失和状态不一致风险。

### ADR-WREC-002：Task 与 Task Attempt 分离

**决策**：每次执行尝试具有独立 Attempt ID。

**理由**：保证重试过程可追踪，避免旧结果污染新结果。

### ADR-WREC-003：重试必须受幂等性约束

**决策**：非幂等任务默认禁止自动重试。

**理由**：避免重复副作用。

### ADR-WREC-004：Runtime Generation 参与结果验证

**决策**：Worker 结果必须验证 Runtime Generation。

**理由**：防止 Runtime 生命周期变化后旧任务结果仍然提交。

### ADR-WREC-005：Worker 故障隔离

**决策**：Worker 故障后先隔离，再决定重建和任务恢复。

**理由**：避免故障扩散到整个 Worker Pool。

### ADR-WREC-006：恢复预算有界

**决策**：取消、超时、重试、Worker 重建和 Pool Recovery 均具有明确预算。

**理由**：防止恢复机制本身造成资源耗尽。

---

## 25. 冻结建议

建议冻结以下架构原则：

1. 任务取消必须有统一状态模型。
2. 协作式取消优先，强制终止作为最后手段。
3. Timeout 必须区分排队、派发、执行和总耗时。
4. Task 与 Task Attempt 必须分离。
5. 自动重试必须满足幂等性约束。
6. Worker 故障必须隔离。
7. Worker 和 Pool Recovery 必须有界。
8. 任务结果必须经过版本和生命周期验证。
9. Runtime Dispose 必须终止任务提交路径。
10. 资源清理必须幂等。
11. 故障恢复必须具备诊断和测试能力。
12. 无法恢复的任务必须明确失败，不能伪装为成功。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 26. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |
| GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | 已生成 |
| GAQ-05-03 | Worker Pool、Task Scheduling 与并发控制规范 | 已生成 |
| GAQ-05-04 | Worker Cancellation、Timeout、Retry 与 Recovery 规范 | 已生成 |

**下一篇：GAQ-05-05：Worker 与 Semantic Pipeline 集成及计算任务分解规范**

重点覆盖：

- 六层语义计算任务的 Worker 化边界。
- Semantic Pipeline DAG 到 Worker Task DAG 的映射。
- Task Decomposition 与计算粒度。
- Incremental Computation。
- Scene Snapshot 与 ChangeSet 传递。
- 数据局部性和中间结果复用。
- Pipeline 并行度分析。
- 主线程与 Worker 协同执行。
- 过期计算取消和结果合并。
- 语义确定性与跨执行环境一致性。
- Pipeline Worker Conformance 测试。