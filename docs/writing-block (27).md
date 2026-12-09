# GAQ-04-08：Renderer 执行调度与帧渲染规范

| 属性 | 内容 |
|---|---|
| 文档编号 | GAQ-04-08 |
| 文档名称 | Renderer 执行调度与帧渲染规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 文档状态 | Proposed |
| 所属系列 | GAQ-04 Renderer 治理 |
| 前置规范 | GAQ-04-01 至 GAQ-04-07 |
| 后续规范 | GAQ-04-09 Renderer 输出、色彩空间与像素一致性规范 |

---

## 1. 概述

### 1.1 建设背景

Renderer 不仅需要具备统一的渲染接口，还需要具有明确的执行调度和帧生命周期管理机制。

Canvas2D、WebGL 和 WebGPU 的执行模型存在明显差异：

- Canvas2D 主要通过命令式 API 执行绘制。
- WebGL 通过 GPU 状态、Draw Call 和命令提交执行绘制。
- WebGPU 采用 Command Encoder、Command Buffer 和 Queue 等机制。
- Worker 和 OffscreenCanvas 可以改变渲染任务的执行位置。
- GPU 执行具有异步性，CPU 命令提交并不代表 GPU 工作已经完成。

如果缺少统一执行调度层，会导致：

1. Runtime、Renderer 和 Render Graph 的执行职责混乱。
2. 多次更新产生重复帧。
3. 高频场景变化导致无效渲染。
4. GPU 提交与 CPU 帧生命周期无法协调。
5. 帧取消和销毁过程存在竞态。
6. 不同后端缺少统一的帧执行语义。
7. 动画、交互和静态场景无法采用不同调度策略。
8. 帧率控制和自适应质量缺少统一入口。

### 1.2 建设目标

建立统一 Renderer Execution Scheduler 和 Frame Lifecycle：

- 统一帧调度模型。
- 统一 Frame Context。
- 统一 Render Graph 执行入口。
- 统一 Render Pass 调度语义。
- 统一帧取消和错误传播机制。
- 统一 CPU/GPU 执行边界。
- 支持同步、异步、Worker 和 GPU 执行。
- 支持静态、连续动画和按需渲染。
- 支持帧率控制和背压。
- 支持多 Renderer 后端一致执行。
- 支持帧级资源管理与生命周期协同。

### 1.3 核心原则

1. 一帧具有唯一 Frame Identity。
2. 一帧只能提交一次。
3. 帧内执行顺序必须明确。
4. Render Graph 决定渲染依赖，Scheduler 决定执行时机。
5. Renderer Backend 负责将执行计划转换为具体 API 调用。
6. CPU 提交完成与 GPU 执行完成必须区分。
7. 取消必须遵循后端实际可取消边界。
8. 帧间资源必须具有明确同步和所有权。
9. 不允许通过无限排队处理帧请求。
10. 相同输入和确定性执行条件应产生一致的逻辑结果。

---

## 2. 架构定位

### 2.1 总体执行架构

```text
Runtime
  |
  +-- Semantic Pipeline
  |
  +-- Scene Snapshot
  |
  +-- Render Graph Compiler
  |
  +-- Feature Negotiator
  |
  +-- Renderer Manager
          |
          +-- Renderer Execution Scheduler
                    |
                    +-- Frame Scheduler
                    |
                    +-- Frame Context
                    |
                    +-- Render Graph Executor
                    |
                    +-- Frame Resource Scope
                    |
                    +-- Backend Executor
                              |
                 +------------+------------+
                 |            |            |
              Canvas2D      WebGL        WebGPU
                 |            |            |
              Draw API     Draw Calls   Command Buffer
                                           |
                                         Queue
```

### 2.2 职责分离

| 模块 | 职责 |
|---|---|
| Frame Scheduler | 决定何时产生帧 |
| Execution Scheduler | 决定执行任务的调度策略 |
| Frame Context | 保存当前帧执行上下文 |
| Render Graph Executor | 执行 Graph 中的 Pass |
| Backend Executor | 将 Pass 转换为后端命令 |
| Frame Resource Scope | 管理当前帧临时资源 |
| Frame Completion Tracker | 跟踪 CPU/GPU 执行完成状态 |

### 2.3 Render Graph 与 Scheduler 的边界

Render Graph 表达：

- Pass。
- Resource。
- Dependency。
- Execution Order Constraints。
- Read/Write Relationship。

Scheduler 表达：

- 何时执行。
- 是否需要新帧。
- 是否允许合并请求。
- 是否延迟执行。
- 是否取消尚未开始的帧。
- 如何控制并发。
- 如何处理背压。

Scheduler 不应重新解释 Scene 的语义。

### 2.4 Renderer 与 Backend Executor 的边界

Renderer 提供统一执行入口。

Backend Executor 负责：

- Canvas2D 命令执行。
- WebGL 状态与绘制命令执行。
- WebGPU Command Encoder 与 Queue 操作。

通用调度层不得直接操作后端原生对象。

---

## 3. Frame Domain Model

### 3.1 Frame 定义

Frame 是一次完整的渲染执行单元。

每个 Frame 必须具有独立身份、输入快照、执行计划和结果状态。

### 3.2 Frame Identity

```typescript
interface FrameIdentity {
  runtimeId: string;

  frameId: number;

  generation: number;

  createdAt: number;
}
```

`frameId` 在 Runtime 内单调递增。

`generation` 用于区分 Renderer 重建或 Runtime 生命周期变化。

### 3.3 Frame Descriptor

```typescript
interface FrameDescriptor {
  identity: FrameIdentity;

  sceneRevision: number;

  renderGraphId: string;

  renderGraphVersion: string;

  viewport: ViewportDescriptor;

  pixelRatio: number;

  qualityProfile?: string;

  reason: FrameReason;

  priority: FramePriority;

  createdAt: number;
}
```

### 3.4 Frame Reason

```typescript
type FrameReason =
  | "initial"
  | "scene-change"
  | "animation"
  | "interaction"
  | "resize"
  | "resource-ready"
  | "renderer-switch"
  | "manual"
  | "recovery";
```

### 3.5 Frame Priority

```typescript
type FramePriority =
  | "critical"
  | "high"
  | "normal"
  | "low";
```

Priority 用于调度策略，不允许破坏 Render Graph 的依赖关系。

### 3.6 Frame Result

```typescript
interface FrameResult {
  identity: FrameIdentity;

  status:
    | "completed"
    | "cancelled"
    | "failed"
    | "superseded";

  cpuDuration: number;

  gpuDuration?: number;

  submittedAt?: number;

  completedAt: number;

  diagnostics: FrameDiagnostic[];
}
```

GPU Duration 只有在后端能够可靠提供 GPU 时间测量时才填写。

不得使用 CPU 提交时间冒充 GPU 执行时间。

---

## 4. Frame Lifecycle

### 4.1 状态模型

```typescript
type FrameLifecycleState =
  | "created"
  | "queued"
  | "preparing"
  | "executing"
  | "submitting"
  | "submitted"
  | "completed"
  | "cancelling"
  | "cancelled"
  | "superseded"
  | "failed";
```

### 4.2 状态流转

```text
Created
   |
Queued
   |
Preparing
   |
Executing
   |
Submitting
   |
Submitted
   |
Completed
```

异常路径：

```text
Queued --------> Cancelled

Preparing -----> Cancelled

Executing -----> Cancelling
                     |
                  Cancelled

Queued --------> Superseded

Executing -----> Failed

Submitting ----> Failed
```

### 4.3 状态说明

| 状态 | 含义 |
|---|---|
| Created | 帧已创建 |
| Queued | 等待调度 |
| Preparing | 正在准备执行上下文 |
| Executing | 正在执行 Render Graph |
| Submitting | 正在提交后端命令 |
| Submitted | 命令已提交，等待必要的完成通知 |
| Completed | 帧执行完成 |
| Cancelling | 正在处理取消请求 |
| Cancelled | 帧已取消 |
| Superseded | 帧被更新的请求替代 |
| Failed | 帧执行失败 |

### 4.4 终态约束

以下状态为终态：

- Completed。
- Cancelled。
- Superseded。
- Failed。

进入终态后不得重新执行同一个 Frame。

需要重绘时必须创建新 Frame。

### 4.5 帧完成语义

必须区分：

1. Graph Execution Completed：Render Graph 的 CPU 侧执行逻辑完成。
2. Backend Submitted：命令已经提交给后端。
3. GPU Completed：GPU 执行达到可验证完成点。
4. Presentation Completed：输出已经完成呈现，若后端提供可靠机制。

`FrameResult.completed` 默认表示引擎定义的帧提交和执行阶段已经完成，不自动意味着 GPU 物理执行或屏幕呈现已经完成。

---

## 5. Frame Scheduler

### 5.1 职责

Frame Scheduler 负责将 Runtime 的渲染请求转换为实际帧任务。

主要职责：

- 接收帧请求。
- 合并重复请求。
- 控制帧产生频率。
- 管理待执行队列。
- 调度动画帧。
- 处理暂停和恢复。
- 处理请求优先级。
- 控制背压。

### 5.2 调度模式

```typescript
type FrameSchedulingMode =
  | "continuous"
  | "on-demand"
  | "fixed-rate"
  | "adaptive";
```

### 5.3 Continuous

持续生成帧。

适用于：

- 连续动画。
- 实时交互。
- 持续变化的视觉效果。

不应在无必要时强制使用持续渲染。

### 5.4 On-demand

仅在场景变化、交互、尺寸变化或资源就绪时生成帧。

适用于：

- 静态图形。
- 设计预览。
- 非连续动画。
- 用户主动触发的渲染。

### 5.5 Fixed-rate

按指定目标频率调度帧。

```typescript
interface FixedRateConfig {
  targetFPS: number;

  maxFrameSkip?: number;
}
```

Fixed-rate 是调度目标，不保证设备一定能够达到指定帧率。

### 5.6 Adaptive

根据以下因素动态调整帧率或质量：

- 最近帧耗时。
- 帧队列积压。
- GPU 负载估计。
- CPU 执行耗时。
- 资源预算。
- 用户质量策略。

Adaptive 不得修改场景语义，只能调整允许自适应的执行参数。

### 5.7 Frame Request

```typescript
interface FrameRequest {
  reason: FrameReason;

  priority?: FramePriority;

  sceneRevision?: number;

  force?: boolean;

  metadata?: Record<string, unknown>;
}
```

### 5.8 Request Coalescing

在帧尚未开始执行时，多个相同 Runtime 的普通重绘请求可以合并。

例如：

```text
Scene Update A
Scene Update B
Scene Update C
      |
      v
  One Frame Request
```

合并后必须使用最新有效 Scene Snapshot。

### 5.9 Superseded Policy

尚未开始执行的旧帧，如果其输入快照已经过时，可以标记为 Superseded。

正在执行的帧不得仅因新请求到达就被假定为可以立即中断。

是否取消必须依据执行阶段和后端能力决定。

---

## 6. Execution Scheduler

### 6.1 职责

Execution Scheduler 负责安排帧内任务和相关执行工作。

任务类型包括：

- Render Graph Pass。
- Resource Preparation。
- Shader Compilation。
- Texture Upload。
- Geometry Upload。
- CPU Preprocessing。
- GPU Command Submission。
- Readback。

### 6.2 执行策略

```typescript
type ExecutionStrategy =
  | "sync"
  | "async"
  | "worker"
  | "gpu"
  | "auto";
```

### 6.3 Sync

用于：

- 轻量 CPU 任务。
- Canvas2D 命令执行。
- 可在当前调用栈安全完成的任务。

### 6.4 Async

用于：

- 资源加载。
- 异步初始化。
- GPU 资源创建。
- 非阻塞预处理。

### 6.5 Worker

用于：

- 几何计算。
- 大规模采样。
- 可转移的数据处理。
- 支持 OffscreenCanvas 的渲染任务。

Worker 不是所有任务的默认执行方式。

### 6.6 GPU

用于：

- GPU Render Pass。
- Compute Pass。
- Buffer 上传。
- Texture 上传。
- GPU 命令提交。

### 6.7 Auto

由 Scheduler 根据任务特征、能力报告和执行成本决定。

Auto 的决策必须可诊断，不允许成为隐藏的随机执行路径。

---

## 7. Frame Context

### 7.1 定义

Frame Context 是一次帧执行期间共享的只读输入和受控执行状态。

### 7.2 结构

```typescript
interface FrameContext {
  identity: FrameIdentity;

  descriptor: FrameDescriptor;

  sceneSnapshot: SceneSnapshot;

  renderGraph: RenderGraph;

  negotiatedFeatures: NegotiatedFeatureSet;

  viewport: ViewportDescriptor;

  resources: FrameResourceScope;

  signal: AbortSignal;

  timing: FrameTiming;

  diagnostics: FrameDiagnostic[];
}
```

### 7.3 不可变输入

以下输入在 Frame 执行期间必须保持稳定：

- Scene Snapshot。
- Render Graph Version。
- Negotiated Feature Set。
- Viewport Snapshot。
- Runtime Generation。

如果这些输入发生变化，需要创建新的 Frame 或显式进入受控更新流程。

### 7.4 Frame Timing

```typescript
interface FrameTiming {
  requestedAt: number;

  scheduledAt?: number;

  startedAt?: number;

  submittedAt?: number;

  completedAt?: number;

  deltaTime: number;

  elapsedTime: number;
}
```

时间单位统一为毫秒。

### 7.5 Delta Time

Delta Time 表示当前动画时间步长。

必须与真实墙钟时间区分。

当帧被跳过时，动画系统必须采用明确的时间推进策略，不能简单假设每帧间隔恒定。

---

## 8. Render Graph Execution

### 8.1 执行原则

Render Graph Executor 负责将 Render Graph 转换为有序 Pass 执行任务。

### 8.2 执行阶段

```text
Render Graph
     |
Validate Graph
     |
Resolve Dependencies
     |
Build Execution Plan
     |
Prepare Resources
     |
Execute Passes
     |
Submit Backend Commands
     |
Finalize Frame
```

### 8.3 Pass 依赖

Pass 必须遵循 Render Graph 的依赖关系。

允许独立 Pass 并行执行的前提：

- 不存在数据依赖。
- 不存在资源写冲突。
- Backend 支持相应执行方式。
- 并行不会破坏语义和输出顺序要求。

### 8.4 Pass Execution Context

```typescript
interface RenderPassExecutionContext {
  frame: FrameContext;

  passId: string;

  passIndex: number;

  inputResources: ReadonlyMap<string, ResourceHandle>;

  outputResources: ReadonlyMap<string, ResourceHandle>;

  signal: AbortSignal;
}
```

### 8.5 Pass Result

```typescript
interface RenderPassResult {
  passId: string;

  status:
    | "completed"
    | "skipped"
    | "cancelled"
    | "failed";

  duration: number;

  diagnostics: FrameDiagnostic[];
}
```

### 8.6 Pass Failure

Pass 失败后必须根据 Graph Dependency 判断后续任务：

- 不依赖失败 Pass 的任务可以继续。
- 依赖失败输出的任务必须停止或执行明确的替代路径。
- 关键输出失败时，整帧应标记 Failed。
- 非关键 Pass 可以在明确策略下跳过。

不得将失败输出伪装成有效资源。

### 8.7 Pass 顺序

同一 Render Graph 在相同输入和执行约束下，必须产生确定性的逻辑执行顺序。

并行任务的完成顺序可以不同，但其依赖和资源写入结果必须符合确定性约束。

---

## 9. Backend Executor

### 9.1 统一接口

```typescript
interface RendererBackendExecutor {
  prepareFrame(
    context: FrameContext
  ): Promise<void>;

  executePass(
    context: RenderPassExecutionContext
  ): Promise<RenderPassResult>;

  submitFrame(
    context: FrameContext
  ): Promise<BackendSubmissionResult>;

  finalizeFrame(
    context: FrameContext
  ): Promise<void>;
}
```

### 9.2 Canvas2D Executor

负责：

- Canvas 状态初始化。
- Transform 应用。
- Draw Command 执行。
- State Isolation。
- Clip 和 Composite。
- 帧结束清理。

Canvas2D 通常不需要 GPU Command Submission 抽象，但仍应提供统一的提交阶段语义。

### 9.3 WebGL Executor

负责：

- Context 状态准备。
- Program 和 Pipeline Binding。
- Buffer 与 Texture Binding。
- Framebuffer 绑定。
- Draw Call。
- 必要的状态清理。

### 9.4 WebGPU Executor

负责：

- Command Encoder 创建。
- Render Pass Encoder。
- Compute Pass Encoder。
- Command Buffer Finish。
- Queue Submit。
- 必要的完成跟踪。

### 9.5 Backend 不变量

所有 Backend Executor 必须保证：

- 不越过 Frame Context 生命周期。
- 不使用已释放资源。
- 不违反 Render Graph 依赖。
- 不将后端状态泄漏到通用调度层。
- 错误能够返回统一诊断结构。

---

## 10. CPU/GPU 同步

### 10.1 同步模型

必须区分：

- CPU Task Completion。
- GPU Command Submission。
- GPU Execution Completion。
- Output Presentation。

这些事件具有不同的时序和语义。

### 10.2 Submission Result

```typescript
interface BackendSubmissionResult {
  submissionId: string;

  submitted: boolean;

  submittedAt?: number;

  completion:
    | "not-tracked"
    | "pending"
    | "completed"
    | "failed";

  diagnostics: FrameDiagnostic[];
}
```

### 10.3 WebGL

WebGL 命令通常通过 Context API 提交。

不得在普通帧执行路径中滥用阻塞式同步查询。

如果需要 GPU 完成跟踪，应使用后端允许的非阻塞机制。

### 10.4 WebGPU

WebGPU Queue 提交后，GPU 工作可能仍在执行。

需要等待完成的任务，应通过相应 Queue Completion 机制跟踪。

不得在每帧无条件等待 GPU 完成，从而破坏 CPU/GPU 流水线。

### 10.5 资源安全

资源释放必须依据实际资源使用边界。

Frame 完成不一定意味着所有 GPU 资源都可以立即销毁。

Frame Resource Scope 必须与 GAQ-04-07 的资源生命周期规则协同。

---

## 11. Frame Cancellation

### 11.1 取消目标

取消用于停止尚未完成且仍可安全中止的帧任务。

### 11.2 取消接口

```typescript
interface FrameCancellationRequest {
  frameId: number;

  reason:
    | "superseded"
    | "runtime-disposed"
    | "renderer-switch"
    | "user-request"
    | "timeout"
    | "device-lost";
}
```

### 11.3 取消边界

| 阶段 | 取消策略 |
|---|---|
| Created | 直接取消 |
| Queued | 直接取消 |
| Preparing | 通过 Signal 取消 |
| Executing | 协作式取消 |
| Submitting | 根据后端实际能力处理 |
| Submitted | 不假设能够撤销 GPU 命令 |
| Completed | 不允许取消 |

### 11.4 协作式取消

执行任务应定期检查 AbortSignal。

取消后必须：

- 停止后续可取消任务。
- 释放未提交临时资源。
- 处理已提交资源。
- 关闭 Frame Scope。
- 输出取消诊断。

### 11.5 GPU 命令取消

已经提交给 GPU Queue 的命令不能被通用 Scheduler 假定为可以撤销。

取消请求只能阻止后续任务、避免后续提交，并根据设备丢失或后端提供的机制处理剩余工作。

---

## 12. Backpressure 与队列管理

### 12.1 设计目标

避免帧请求积压造成延迟不断增长。

### 12.2 Queue Model

```typescript
interface FrameQueueConfig {
  maxPendingFrames: number;

  coalesceRequests: boolean;

  dropPolicy:
    | "oldest"
    | "newest"
    | "superseded-only";

  maxExecutionConcurrency: number;
}
```

### 12.3 默认策略

建议默认：

- 最大待处理帧数为 1。
- 合并普通重绘请求。
- 允许淘汰已过时的未执行帧。
- 不允许任意丢弃 Critical Frame。
- 同一个 Renderer 实例默认串行提交帧。

### 12.4 背压策略

当队列达到上限时：

1. 合并可合并请求。
2. 淘汰已过时的未执行帧。
3. 延迟低优先级请求。
4. 必要时拒绝新请求并返回诊断。

### 12.5 不允许的行为

不得无限积累 Frame Request。

不得在上一帧输入已经过时时仍无条件执行所有历史帧。

不得为了追赶帧率破坏 Scene Snapshot 一致性。

---

## 13. Animation 与时间调度

### 13.1 Motion Integration

Motion Layer 提供时间驱动的动画状态。

Frame Scheduler 负责为动画提供时间推进机会。

二者必须分离：

- Motion 定义运动语义。
- Scheduler 决定帧调度。
- Frame Context 提供时间参数。
- Renderer 负责绘制结果。

### 13.2 Animation Clock

```typescript
interface AnimationClock {
  now(): number;

  elapsed(): number;

  delta(): number;

  pause(): void;

  resume(): void;

  reset(): void;
}
```

### 13.3 时间策略

必须区分：

- Wall Clock Time。
- Animation Time。
- Frame Delta Time。
- Simulation Time。

### 13.4 大时间间隔

浏览器标签页休眠或设备长时间阻塞后，可能出现较大的 Delta Time。

Runtime 必须采用明确策略：

- Clamp。
- Fixed Step。
- Skip。
- Catch-up。

不同策略应根据动画类型选择。

### 13.5 Fixed-step Simulation

对依赖稳定时间步长的模拟任务，可以使用固定时间步长。

```typescript
interface FixedStepConfig {
  stepDuration: number;

  maxStepsPerFrame: number;

  overflowPolicy:
    | "drop"
    | "clamp"
    | "carry";
}
```

不得将 Fixed-step 强制应用于所有视觉动画。

---

## 14. Frame Rate Control

### 14.1 目标帧率

```typescript
interface FrameRatePolicy {
  targetFPS?: number;

  minFPS?: number;

  maxFPS?: number;

  adaptive: boolean;
}
```

### 14.2 帧率限制

Frame Rate Controller 可以通过调度间隔限制帧率。

对于浏览器环境，应优先使用合适的浏览器帧调度机制。

不能保证实际输出帧率等于目标帧率。

### 14.3 自适应策略

当帧耗时持续超出预算时，可以调整：

- 目标帧率。
- Render Quality。
- 中间缓冲分辨率。
- 非关键效果精度。
- 可选后处理任务。

### 14.4 Frame Budget

对于目标帧率 \(F\)，理论帧时间预算为：

\[
T_{\text{budget}} = \frac{1000}{F}
\]

例如，目标为 60 FPS 时，理论预算约为 16.67 ms。

该预算是调度参考，不代表 GPU、CPU 和浏览器合计必须在该时间内完成所有工作。

### 14.5 自适应质量边界

质量调整必须遵循：

1. 不改变 Scene 语义。
2. 不改变 Geometry 的逻辑定义。
3. 不破坏 Material 的核心行为。
4. 不违反 Feature Negotiation。
5. 必须记录实际质量级别。
6. 不允许静默改变用户明确要求的严格质量约束。

---

## 15. Worker 与 Offscreen Execution

### 15.1 Worker 调度

Worker 可执行：

- Geometry Preprocessing。
- Pattern Generation。
- Layout Calculation。
- CPU Sampling。
- Image Processing。
- Offscreen Rendering。

### 15.2 任务消息

```typescript
interface WorkerFrameTask {
  taskId: string;

  runtimeId: string;

  frameId: number;

  generation: number;

  graphVersion: string;

  payload: unknown;
}
```

### 15.3 Worker 结果

```typescript
interface WorkerFrameResult {
  taskId: string;

  frameId: number;

  generation: number;

  status:
    | "completed"
    | "cancelled"
    | "failed";

  result?: unknown;

  diagnostics: FrameDiagnostic[];
}
```

### 15.4 版本校验

Worker 返回结果时必须验证：

- Runtime Identity。
- Frame Identity。
- Generation。
- Graph Version。
- Cancellation State。

过期结果不得覆盖新帧状态。

### 15.5 OffscreenCanvas

OffscreenCanvas 执行必须遵循明确的资源所有权和转移规则。

不得在资源转移后继续从原线程使用已经转移的控制权。

### 15.6 Worker 背压

Worker 任务队列同样必须受到上限约束。

不能因为 Worker 异步执行而无限提交任务。

---

## 16. Viewport 与 Resize

### 16.1 Viewport Snapshot

每帧应固定 Viewport 参数。

```typescript
interface ViewportDescriptor {
  width: number;

  height: number;

  pixelRatio: number;

  physicalWidth: number;

  physicalHeight: number;
}
```

### 16.2 Resize

Resize 可能触发：

- Render Target 重建。
- Viewport 更新。
- Projection 更新。
- Render Graph 重新编译。
- Resource Budget 重新评估。

### 16.3 Resize 合并

短时间内多个 Resize Request 可以合并。

新 Frame 必须使用最新有效 Viewport Snapshot。

### 16.4 DPR 变化

Pixel Ratio 变化必须视为影响渲染输出和资源分配的重要输入。

不得只修改 CSS 尺寸而忽略实际绘图缓冲区尺寸。

---

## 17. Error Handling 与 Recovery

### 17.1 错误类型

```typescript
type FrameErrorType =
  | "graph-validation"
  | "resource-preparation"
  | "pass-execution"
  | "backend-submission"
  | "device-lost"
  | "context-lost"
  | "worker-failure"
  | "timeout"
  | "cancelled";
```

### 17.2 Frame Diagnostic

```typescript
interface FrameDiagnostic {
  code: string;

  severity:
    | "info"
    | "warning"
    | "error";

  frameId: number;

  passId?: string;

  message: string;

  details?: Record<string, unknown>;
}
```

### 17.3 错误码

| 错误码 | 含义 |
|---|---|
| GAE-FRM-001 | Frame Creation Failed |
| GAE-FRM-002 | Frame Queue Overflow |
| GAE-FRM-003 | Frame Preparation Failed |
| GAE-FRM-004 | Render Graph Validation Failed |
| GAE-FRM-005 | Render Pass Execution Failed |
| GAE-FRM-006 | Backend Submission Failed |
| GAE-FRM-007 | Frame Cancelled |
| GAE-FRM-008 | Frame Superseded |
| GAE-FRM-009 | Frame Timeout |
| GAE-FRM-010 | Worker Execution Failed |
| GAE-FRM-011 | Device Lost During Frame |
| GAE-FRM-012 | Context Lost During Frame |
| GAE-FRM-013 | Frame Resource Scope Failed |
| GAE-FRM-014 | Invalid Frame State Transition |

### 17.4 Recovery

发生后端故障时：

1. 停止后续提交。
2. 标记当前帧失败。
3. 清理可安全释放的临时资源。
4. 使相关能力报告失效。
5. 触发资源恢复。
6. 必要时重新执行 Feature Negotiation。
7. 必要时触发 Renderer Selection。
8. 使用新的 Frame Generation 恢复执行。

不得复用已失效 Frame Context。

---

## 18. 公共 API

### 18.1 Frame Scheduler

```typescript
interface FrameScheduler {
  requestFrame(
    request: FrameRequest
  ): Promise<FrameResult>;

  cancelFrame(
    frameId: number,
    reason: string
  ): Promise<void>;

  pause(): void;

  resume(): void;

  flush(): Promise<void>;

  dispose(): Promise<void>;
}
```

### 18.2 Execution Scheduler

```typescript
interface ExecutionScheduler {
  schedule<T>(
    task: ExecutionTask<T>
  ): Promise<T>;

  cancel(
    taskId: string
  ): Promise<void>;

  getStatistics(): ExecutionStatistics;
}
```

### 18.3 Renderer 扩展接口

```typescript
interface ScheduledRenderer {
  renderFrame(
    context: FrameContext
  ): Promise<FrameResult>;

  requestFrame(
    request: FrameRequest
  ): Promise<FrameResult>;

  getFrameStatistics(): FrameStatistics;
}
```

### 18.4 API 约束

- Frame ID 由 Runtime 统一分配。
- 外部 API 不得自行伪造 Frame Identity。
- Frame Context 不允许被外部修改。
- 同一帧不允许重复提交。
- Dispose 后不允许继续调度。
- 所有异步执行都必须支持错误传播。
- 帧结果必须具有明确的终态。

---

## 19. 可观测性与性能指标

### 19.1 Frame Metrics

至少记录：

- Frame Request Count。
- Frame Coalesced Count。
- Frame Dropped Count。
- Frame Superseded Count。
- Frame Cancelled Count。
- Frame Failed Count。
- Frame Queue Length。
- Frame Queue Wait Duration。
- CPU Frame Duration。
- GPU Frame Duration（可用时）。
- Pass Execution Duration。
- Backend Submission Duration。
- Worker Task Duration。
- Frame Completion Latency。

### 19.2 分层耗时

应能够区分：

\[
T_{\text{frame}} =
T_{\text{queue}} +
T_{\text{prepare}} +
T_{\text{execute}} +
T_{\text{submit}}
\]

GPU 执行耗时和输出呈现耗时应独立记录，避免重复计算。

### 19.3 Debug Mode

开发模式应支持：

- 帧状态可视化。
- Pass 执行顺序。
- Pass 耗时。
- Frame Queue。
- 资源申请与释放。
- Frame Cancellation。
- Renderer Backend。
- Feature Set。
- 质量策略。

---

## 20. 测试规范

### 20.1 Frame State Machine

验证：

- 合法状态转换。
- 非法状态转换。
- 重复提交。
- 终态保护。
- 取消和失败传播。

### 20.2 Scheduler 测试

验证：

- Continuous。
- On-demand。
- Fixed-rate。
- Adaptive。
- Request Coalescing。
- Queue Overflow。
- Backpressure。
- Priority。

### 20.3 Render Graph 执行测试

验证：

- Pass 拓扑顺序。
- 独立 Pass 并行。
- 资源读写依赖。
- Pass Failure。
- 可选 Pass 跳过。
- Critical Pass 失败。

### 20.4 后端测试

Canvas2D：

- 命令执行。
- 状态隔离。
- 帧结束清理。

WebGL：

- Context 状态。
- Draw Call 顺序。
- 提交与错误处理。

WebGPU：

- Command Encoder。
- Command Buffer。
- Queue Submit。
- Completion Tracking。

### 20.5 并发和竞态测试

验证：

- 新帧到达时旧帧执行。
- Runtime Dispose 期间帧执行。
- Renderer Switch 期间帧执行。
- Worker 结果过期。
- Device Lost 期间提交。
- Frame Scope 提前关闭。

### 20.6 性能测试

应测量：

- CPU Frame Duration。
- GPU Frame Duration（支持时）。
- Queue Latency。
- Pass Scheduling Overhead。
- Frame Dropping Rate。
- Worker Overhead。
- 长时间运行稳定性。

不得将不同设备、不同浏览器的测试结果直接视为可比较的绝对性能等级。

---

## 21. 验收标准

| 编号 | 验收项 | 验收要求 |
|---|---|---|
| RFEX-001 | Frame Domain Model | 建立统一 Frame 模型 |
| RFEX-002 | Frame Identity | Frame Identity 唯一且稳定 |
| RFEX-003 | Frame Lifecycle | 生命周期状态机完整 |
| RFEX-004 | Frame Scheduler | 支持统一帧调度 |
| RFEX-005 | Scheduling Modes | 支持四种调度模式 |
| RFEX-006 | Request Coalescing | 支持请求合并 |
| RFEX-007 | Backpressure | 支持队列背压 |
| RFEX-008 | Execution Scheduler | 支持多种执行策略 |
| RFEX-009 | Frame Context | 提供不可变帧上下文 |
| RFEX-010 | Render Graph Execution | 支持 Graph 执行 |
| RFEX-011 | Pass Dependencies | 正确处理 Pass 依赖 |
| RFEX-012 | Backend Executor | 统一后端执行接口 |
| RFEX-013 | CPU/GPU Boundary | 区分提交和 GPU 完成 |
| RFEX-014 | Cancellation | 支持安全取消 |
| RFEX-015 | Animation Clock | 支持统一动画时钟 |
| RFEX-016 | Fixed-step | 支持固定步长模拟 |
| RFEX-017 | Frame Rate Control | 支持目标帧率控制 |
| RFEX-018 | Adaptive Quality | 支持受控自适应质量 |
| RFEX-019 | Worker Execution | 支持 Worker 调度 |
| RFEX-020 | Offscreen Execution | 支持 Offscreen 执行 |
| RFEX-021 | Viewport Snapshot | 帧内 Viewport 保持一致 |
| RFEX-022 | Error Recovery | 支持故障恢复 |
| RFEX-023 | Frame Metrics | 提供帧级指标 |
| RFEX-024 | Concurrency Testing | 支持并发和竞态测试 |
| RFEX-025 | Backend Conformance | 三个后端遵循统一执行契约 |

---

## 22. 分阶段实施计划

### Phase 1：Frame 基础模型

实现：

- Frame Identity。
- Frame Descriptor。
- Frame Result。
- Frame State Machine。
- Frame Context。

交付目标：建立统一帧执行对象。

### Phase 2：调度与队列

实现：

- Frame Scheduler。
- Request Coalescing。
- Scheduling Modes。
- Backpressure。
- Frame Cancellation。

交付目标：实现稳定帧调度。

### Phase 3：Render Graph 执行

实现：

- Execution Scheduler。
- Render Graph Executor。
- Pass Dependency。
- Frame Resource Scope Integration。
- Backend Executor Contract。

交付目标：打通 Graph 到 Backend 的执行链路。

### Phase 4：GPU、Worker 与时间控制

实现：

- WebGL Execution。
- WebGPU Submission。
- GPU Completion Tracking。
- Worker Scheduling。
- Animation Clock。
- Frame Rate Controller。

交付目标：支持多执行模型和动画调度。

### Phase 5：系统治理

实现：

- Adaptive Quality。
- Error Recovery。
- Runtime Integration。
- Frame Diagnostics。
- Metrics。
- Concurrency Tests。
- Backend Conformance Tests。

交付目标：建立完整执行调度与质量保障体系。

---

## 23. 禁止事项

禁止：

1. 让 Runtime 直接控制每个 Backend 的底层绘制循环。
2. 将 Render Graph 与 Frame Scheduler 合并为同一职责模块。
3. 无限累积帧请求。
4. 对过时帧无条件执行。
5. 将 CPU 提交完成当作 GPU 完成。
6. 假定已提交 GPU 命令可以撤销。
7. 取消帧时忽略临时资源清理。
8. 在不同 Frame Context 之间隐式共享可变状态。
9. 让 Worker 结果覆盖更新版本的帧。
10. 在 Runtime Dispose 后继续发布帧结果。
11. 通过每帧等待 GPU 完成强制串行化所有执行。
12. 在 Pass 依赖不满足时继续执行。
13. 将帧率目标描述为设备性能保证。
14. 通过自适应质量破坏严格视觉约束。
15. 让后端原生对象泄漏到通用 Scheduler。

---

## 24. 架构决策记录

### ADR-04-08-001：采用独立 Frame Scheduler

**决策：** 帧请求调度与帧内执行调度分离。

**理由：** 两者关注的时序、任务粒度和背压策略不同。

### ADR-04-08-002：采用不可变 Frame Context

**决策：** Scene Snapshot、Render Graph 和 Feature Set 在单帧执行期间保持稳定。

**理由：** 保证帧内一致性，避免执行期间输入变化导致结果不可预测。

### ADR-04-08-003：区分 CPU、GPU 与 Presentation 完成

**决策：** 分别跟踪帧执行、后端提交、GPU 完成和输出呈现。

**理由：** 避免错误理解异步 GPU 执行时间。

### ADR-04-08-004：默认采用有界帧队列

**决策：** 默认最大待处理帧数为 1，普通请求支持合并。

**理由：** 降低交互延迟和过时帧积压。

### ADR-04-08-005：采用协作式取消

**决策：** 帧取消依赖 AbortSignal 和任务检查点，不假设 GPU 命令可撤销。

**理由：** 符合实际执行后端的取消边界。

### ADR-04-08-006：帧级资源独立管理

**决策：** 每帧拥有 Frame Resource Scope，与统一 Resource Manager 协作。

**理由：** 确保临时资源生命周期可控。

### ADR-04-08-007：动画时间与帧调度分离

**决策：** Motion Layer 负责运动语义，Frame Scheduler 负责帧时序。

**理由：** 避免动画定义与浏览器调度机制耦合。

---

## 25. 冻结建议

建议将以下内容作为 GAQ-04-08 的架构基线：

1. 建立统一 Frame Domain Model。
2. 建立 Frame Lifecycle State Machine。
3. Frame Scheduler 与 Execution Scheduler 职责分离。
4. 建立不可变 Frame Context。
5. Render Graph Executor 负责 Pass 执行。
6. Backend Executor 负责后端命令转换与提交。
7. 区分 CPU 执行、GPU 提交、GPU 完成和输出呈现。
8. 建立帧取消、请求合并和背压机制。
9. 支持 Continuous、On-demand、Fixed-rate 和 Adaptive 四种调度模式。
10. 建立 Animation Clock 与固定步长时间策略。
11. 建立 Frame Resource Scope。
12. 支持 Worker 和 Offscreen 执行。
13. 建立帧率控制和受约束的自适应质量机制。
14. 建立帧级诊断、指标和并发测试。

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
| GAQ-04-08 | Renderer 执行调度与帧渲染规范 | 已生成 |
| GAQ-04-09 | Renderer 输出、色彩空间与像素一致性规范 | 待生成 |

**下一篇：GAQ-04-09《Renderer 输出、色彩空间与像素一致性规范》**

下一篇将规范输出目标、颜色空间转换、Alpha 与 Premultiplied Alpha、像素格式、色彩管理、抗锯齿、跨后端视觉一致性和图像输出验证。