# GAQ-06-02：性能监控、指标采集与 Profiling 规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-02 |
| 规范名称 | 性能监控、指标采集与 Profiling 规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 所属系列 | GAQ-06 性能与资源管理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-01 系列、GAQ-03 系列、GAQ-04 系列、GAQ-05 系列、GAQ-06-01 |

---

## 1. 概述

### 1.1 建设背景

生成式几何艺术引擎的性能并非单一的渲染速度问题，而是由多个相互关联的执行阶段共同决定：

- Runtime 调度与生命周期管理。
- Semantic Pipeline 六层语义计算。
- Scene Graph 遍历与场景状态更新。
- Render Graph 编译与 Pass 执行。
- Canvas2D、WebGL、WebGPU 后端执行。
- Worker 任务调度、数据序列化与跨线程传输。
- CPU、GPU、内存及资源管理。
- 帧调度、提交与最终显示。

如果缺少统一的监控和 Profiling 体系，就无法可靠地区分性能瓶颈来自计算、调度、数据传输、资源创建还是渲染执行。

本规范建立统一的性能观测基础设施，为性能预算、瓶颈分析、动态质量调节和性能回归提供数据依据。

### 1.2 建设目标

1. 建立统一的性能指标模型。
2. 建立跨模块 Trace 与 Span 关联机制。
3. 建立轻量监控与详细 Profiling 两级采集体系。
4. 统一 CPU、GPU、Frame、Worker、Memory 的性能测量接口。
5. 建立性能会话、采样、缓冲、聚合与导出机制。
6. 明确浏览器平台性能 API 的能力边界。
7. 区分 measured、estimated、derived 三类数据。
8. 控制监控自身的时间、内存和计算开销。
9. 为性能诊断、预算执行和质量回归提供可信数据。

### 1.3 非目标

本规范不负责：

- 定义完整的性能预算体系，归属 GAQ-06-01。
- 规定 CPU 算法优化方案，归属 GAQ-06-03。
- 规定 GPU 渲染优化方案，归属 GAQ-06-04。
- 规定缓存和内存回收策略，归属 GAQ-06-05。
- 定义动态质量调节算法，归属 GAQ-06-06。
- 定义完整性能基准测试体系，归属 GAQ-06-07。
- 替代浏览器开发者工具的原生 CPU/GPU Profiler。
- 在浏览器不提供底层测量能力时伪造精确的 CPU 或 GPU 指标。

---

## 2. 核心设计原则

### 2.1 统一观测模型

所有性能数据必须进入统一的观测模型，而不是由各个模块独立定义无法关联的计时器和日志。

### 2.2 测量真实性

必须明确区分：

| 数据类型 | 标识 | 含义 |
|---|---|---|
| 真实测量 | measured | 通过可用测量机制直接获得 |
| 估算数据 | estimated | 根据模型、资源规模或经验估计 |
| 派生数据 | derived | 根据其他测量数据计算得到 |
| 未知数据 | unknown | 当前环境无法可靠获得 |

任何性能报告不得将 estimated 或 derived 数据描述为直接测量结果。

### 2.3 低侵入性

默认监控不得明显改变引擎自身的性能行为。

详细 Profiling 必须显式启用，并且允许用户控制采样频率、采集范围和持续时间。

### 2.4 跨模块关联

同一次 Runtime 执行、Pipeline 计算或 Frame 渲染产生的数据，应能够通过 Trace 上下文关联。

### 2.5 能力驱动

所有平台相关能力必须经过检测，不允许假定：

- 浏览器支持所有 Performance API。
- Worker 环境支持与主线程完全相同的观测 API。
- WebGL/WebGPU 一定支持 GPU 时间查询。
- 浏览器一定公开 JavaScript Heap 或 GPU Memory 使用量。
- 帧提交完成就代表画面已经显示。

### 2.6 观测与执行解耦

监控系统不得成为 Runtime、Renderer、Worker 执行的强制同步依赖。

监控失败不应导致正常生成或渲染失败。

---

## 3. 总体架构

### 3.1 架构组成

性能观测系统由以下模块组成：

| 模块 | 职责 |
|---|---|
| Performance Instrumentation | 在执行路径中埋点 |
| Performance Collector | 接收并标准化性能数据 |
| Metric Registry | 管理指标定义和元数据 |
| Trace Manager | 管理 Trace 与 Span 上下文 |
| Profiling Controller | 管理 Profiling 会话 |
| Sampling Controller | 管理采样策略 |
| Aggregation Engine | 计算统计指标 |
| Performance Buffer | 暂存性能数据 |
| Performance Analyzer | 分析性能异常和瓶颈 |
| Performance Exporter | 导出标准化性能数据 |
| Diagnostics Adapter | 向 Runtime 和开发者工具提供诊断信息 |

### 3.2 数据处理链路

```mermaid
flowchart TD
    A[Runtime / Pipeline / Renderer / Worker] --> B[Instrumentation]
    B --> C[Performance Collector]
    C --> D[Metric Registry]
    C --> E[Trace Manager]
    C --> F[Profiling Controller]
    D --> G[Aggregation Engine]
    E --> G
    F --> H[Sampling Controller]
    H --> G
    G --> I[Performance Buffer]
    I --> J[Performance Analyzer]
    I --> K[Performance Exporter]
    J --> L[Diagnostics]
    J --> M[Performance Budget Manager]
```

### 3.3 模块边界

- Instrumentation 负责采集，不负责性能决策。
- Collector 负责标准化，不负责业务执行。
- Aggregator 负责统计，不负责修改运行状态。
- Analyzer 负责分析，不直接修改 Renderer。
- Optimization Controller 和 Adaptive Quality Controller 根据分析结果实施调节。
- Exporter 不得阻塞 Runtime 主执行链路。

---

## 4. 性能观测概念模型

### 4.1 Metric

Metric 表示一个具有明确语义和单位的性能指标。

示例：

- `gaq.runtime.execution.duration`
- `gaq.pipeline.execution.duration`
- `gaq.renderer.frame.duration`
- `gaq.worker.queue.wait.duration`
- `gaq.worker.transfer.duration`
- `gaq.memory.resource.estimated.bytes`

Metric Definition 至少包含：

```ts
interface MetricDefinition {
  name: string;
  description: string;
  type: MetricType;
  unit: string;
  domain: string;
  temporality?: "cumulative" | "delta";
  aggregation?: AggregationType[];
  defaultEnabled: boolean;
}

type MetricType =
  | "counter"
  | "gauge"
  | "histogram"
  | "summary";

type AggregationType =
  | "sum"
  | "min"
  | "max"
  | "mean"
  | "count"
  | "p50"
  | "p90"
  | "p95"
  | "p99";
```

### 4.2 Measurement

Measurement 表示一次具体的指标观测。

```ts
interface Measurement {
  metricName: string;
  value: number;
  unit: string;

  timestamp: number;
  source: string;

  quality: MeasurementQuality;
  confidence?: number;

  attributes?: Record<string, string | number | boolean>;
}

type MeasurementQuality =
  | "measured"
  | "estimated"
  | "derived"
  | "unknown";
```

约束：

1. `value` 必须是有限数值。
2. `timestamp` 使用统一的单调时间基准。
3. `unit` 必须与 Metric Definition 一致。
4. `quality` 必须明确。
5. `confidence` 仅在存在明确置信度模型时使用。
6. 不得将不同测量质量的数据无标记地混合统计。

### 4.3 Span

Span 表示一次具有开始和结束时间的执行活动。

```ts
interface PerformanceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;

  name: string;
  domain: string;

  startTime: number;
  endTime?: number;

  status: "active" | "completed" | "failed" | "cancelled";

  attributes?: Record<string, string | number | boolean>;
  events?: SpanEvent[];
}

interface SpanEvent {
  name: string;
  timestamp: number;
  attributes?: Record<string, string | number | boolean>;
}
```

Span 必须支持父子关系，以表达 Runtime、Pipeline、Layer、Render Graph、Frame 和 Worker Task 之间的执行关联。

### 4.4 Trace

Trace 表示一次完整或部分可观测的执行链路。

```ts
interface PerformanceTrace {
  traceId: string;
  rootSpanId?: string;

  startedAt: number;
  endedAt?: number;

  status: "active" | "completed" | "failed" | "incomplete";

  spans: PerformanceSpan[];

  metadata?: Record<string, string | number | boolean>;
}
```

Trace 不要求所有异步任务都在同一线程完成，但必须尽可能保持上下文关联。

### 4.5 Profile

Profile 表示在某个时间范围内采集的一组详细性能样本。

Profile 可包含：

- CPU Task Samples。
- Frame Samples。
- Worker Task Samples。
- GPU Timing Samples。
- Memory Samples。
- Resource Allocation Samples。

```ts
interface PerformanceProfile {
  profileId: string;
  sessionId: string;

  profileType:
    | "cpu"
    | "frame"
    | "gpu"
    | "worker"
    | "memory"
    | "resource";

  startedAt: number;
  endedAt?: number;

  sampleCount: number;
  samples: PerformanceSample[];

  status: "recording" | "completed" | "truncated" | "failed";
}
```

### 4.6 Sample

```ts
interface PerformanceSample {
  timestamp: number;
  duration?: number;

  category: string;
  name: string;

  quality: MeasurementQuality;

  traceId?: string;
  spanId?: string;

  attributes?: Record<string, string | number | boolean>;
}
```

### 4.7 Session、Snapshot 与 Report

| 概念 | 定义 |
|---|---|
| Session | 一次具有明确生命周期的性能采集会话 |
| Snapshot | 某个时间点或时间窗口内的观测状态 |
| Report | 对采集数据进行统计、分析和展示的结果 |

三者不得混为一体：

- Session 管理采集过程。
- Snapshot 管理观测时刻的数据视图。
- Report 管理分析后的结果。

---

## 5. Metric 类型与命名规范

### 5.1 Counter

Counter 表示单调累积的数值。

适用场景：

- 执行任务总数。
- Frame 总数。
- Worker 错误总数。
- 资源创建总数。
- 资源释放总数。

Counter 不得在正常生命周期内递减。重置必须通过新时间序列或新的进程/Runtime 标识表达。

### 5.2 Gauge

Gauge 表示某一时刻的数值。

适用场景：

- 当前活跃 Worker 数。
- 当前排队任务数。
- 当前场景节点数。
- 当前资源缓存条目数。
- 当前估算资源占用量。

### 5.3 Histogram

Histogram 用于记录观测值的分布。

适用场景：

- Frame Duration。
- Pipeline Execution Duration。
- Worker Queue Wait。
- Resource Loading Duration。
- Geometry Generation Duration。

Histogram 应保留可计算分位数的分桶数据，分桶边界应可配置。

### 5.4 Summary

Summary 表示特定统计窗口中的汇总结果。

适用场景：

- P50/P95/P99。
- 平均帧耗时。
- 一段时间内的任务执行统计。

Summary 不得在缺少原始样本或有效分布数据时声称具有精确分位数。

### 5.5 命名规则

统一采用：

```text
gaq.<domain>.<subject>.<metric>
```

示例：

| 指标名称 | 单位 | 类型 |
|---|---|---|
| `gaq.runtime.execution.duration` | ms | Histogram |
| `gaq.pipeline.execution.duration` | ms | Histogram |
| `gaq.pipeline.layer.execution.duration` | ms | Histogram |
| `gaq.scene.traversal.duration` | ms | Histogram |
| `gaq.renderer.frame.duration` | ms | Histogram |
| `gaq.renderer.draw.calls` | count | Histogram |
| `gaq.worker.queue.wait.duration` | ms | Histogram |
| `gaq.worker.task.execution.duration` | ms | Histogram |
| `gaq.worker.transfer.duration` | ms | Histogram |
| `gaq.resource.creation.count` | count | Counter |
| `gaq.resource.active.count` | count | Gauge |
| `gaq.memory.resource.estimated.bytes` | bytes | Gauge |

### 5.6 标签基数治理

允许使用：

- rendererType。
- executionMode。
- layerType。
- taskType。
- resourceType。
- browserFamily。
- capabilityProfile。

谨慎使用：

- sceneId。
- nodeId。
- traceId。
- spanId。
- taskId。

禁止将高基数标识作为全局 Metric 标签。

高基数信息应放入 Trace、Span 或独立诊断事件。

### 5.7 单位规范

统一采用：

| 数据 | 单位 |
|---|---|
| 时间 | ms |
| 内存 | bytes |
| 数量 | count |
| 比率 | ratio |
| 帧率 | fps |
| 角度 | rad |
| 像素 | px |
| GPU 资源大小 | bytes |

内部时间计算可使用更高精度数值，但公共接口统一使用毫秒表示。

---

## 6. Trace 与 Span 体系

### 6.1 Trace 根节点

以下操作应支持创建 Trace：

- Runtime Execute。
- Scene Update。
- Pipeline Execute。
- Render Graph Execute。
- Frame Render。
- Worker Task Execution。
- Resource Loading。

一次操作可以创建新的根 Trace，也可以继承调用方已有 Trace Context。

### 6.2 Span 层级

建议的执行层级：

```text
Runtime.Execute
├── Scene.Prepare
├── Pipeline.Execute
│   ├── Geometry.Execute
│   ├── Pattern.Execute
│   ├── Layout.Execute
│   ├── Motion.Execute
│   ├── Color.Execute
│   └── Material.Execute
├── RenderGraph.Compile
├── Frame.Schedule
└── Renderer.Execute
    ├── Pass.Execute
    ├── Resource.Bind
    └── Backend.Submit
```

Worker 任务可通过父 Span 建立关联：

```text
Pipeline.Execute
└── Worker.Task.Dispatch
    └── Worker.Task.Execute
```

跨线程 Span 的时间范围可以重叠，不应假设所有子 Span 都严格包含在父 Span 的本地执行时间内。

### 6.3 Trace Context

```ts
interface TraceContext {
  traceId: string;
  spanId: string;
  traceFlags?: number;
  traceState?: string;
}
```

### 6.4 跨 Worker 传播

Worker Task Descriptor 必须允许携带 Trace Context：

```ts
interface TracedTaskDescriptor {
  taskId: string;
  taskType: string;

  traceContext?: TraceContext;

  payload: unknown;
}
```

Worker 接收任务后：

1. 校验 Trace Context。
2. 创建 Worker Task Span。
3. 记录任务接收时间。
4. 记录执行开始时间。
5. 记录执行结束时间。
6. 将 Trace Context 关联到结果或错误消息。

跨线程消息延迟应区分：

- Queue Wait。
- Dispatch Delay。
- Serialization Duration。
- Transfer Duration。
- Worker Execution Duration。
- Response Delivery Delay。

不可将这些阶段简单相加后宣称为 Worker CPU 时间。

### 6.5 不完整 Trace

以下情况允许产生 incomplete Trace：

- Worker 崩溃。
- 页面关闭。
- 设备丢失。
- 采集缓冲区溢出。
- 用户提前停止 Session。
- 异步结果未返回。

不完整数据必须保留状态和原因，不得自动补造结束时间。

---

## 7. Profiling 采集模式

### 7.1 两级采集策略

| 模式 | 目标 | 默认状态 |
|---|---|---|
| Lightweight Monitoring | 持续采集关键指标 | 可启用 |
| Detailed Profiling | 详细分析执行瓶颈 | 默认关闭 |

### 7.2 Lightweight Monitoring

主要采集：

- Runtime 总执行时间。
- Pipeline 总执行时间。
- 各 Layer 执行时间。
- Frame Duration。
- Worker 队列长度。
- Worker 任务执行时间。
- 资源创建与释放计数。
- 资源缓存统计。
- 可获得的内存指标。

采集必须采用低开销方式。

### 7.3 Detailed Profiling

在用户主动启用时采集：

- 更细粒度的 Span。
- 任务分解。
- Frame 阶段分析。
- CPU Task Samples。
- GPU Timing Samples。
- 内存变化样本。
- 资源生命周期事件。
- Worker 数据传输阶段。
- 关键路径分析。

### 7.4 采样策略

支持：

```ts
interface SamplingPolicy {
  mode: "always" | "probabilistic" | "rate-limited";

  probability?: number;
  maxSamplesPerSecond?: number;

  maxBufferSize: number;
  maxSessionDurationMs?: number;
}
```

约束：

- `probability` 范围为 0 到 1。
- `maxSamplesPerSecond` 必须为正数。
- Buffer 必须有界。
- 超出采集预算时允许丢弃非关键样本。
- 样本丢弃必须记录计数。
- 错误事件和会话状态变化优先保留。

### 7.5 采样一致性

同一 Trace 内的采样策略应尽量保持一致，避免只采集某些子 Span 导致关键路径断裂。

若发生部分采样，必须通过 `incomplete` 或采样元数据明确标记。

---

## 8. Performance Session 生命周期

### 8.1 Session 模型

```ts
interface PerformanceSessionConfig {
  name?: string;

  mode: "monitoring" | "profiling";

  domains: string[];

  sampling?: SamplingPolicy;

  includeTrace: boolean;
  includeMemory: boolean;
  includeGpu: boolean;
  includeWorker: boolean;

  maxDurationMs?: number;
  maxBufferSize: number;
}

interface PerformanceSession {
  sessionId: string;

  config: PerformanceSessionConfig;

  startedAt: number;
  endedAt?: number;

  status:
    | "created"
    | "running"
    | "stopping"
    | "completed"
    | "cancelled"
    | "failed";

  droppedSamples: number;
}
```

### 8.2 状态机

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Running
    Running --> Stopping
    Running --> Failed
    Running --> Cancelled
    Stopping --> Completed
    Stopping --> Failed
    Completed --> [*]
    Cancelled --> [*]
    Failed --> [*]
```

### 8.3 生命周期规则

- 一个 Session 必须具有唯一 ID。
- Session 配置在启动时形成不可变快照。
- 运行中修改采集配置，应通过显式更新策略或新建 Session。
- 同一 Runtime 是否允许多个 Session 并行，由资源预算和采集策略决定。
- Session 结束时必须刷新允许刷新的缓冲数据。
- Session 终止不得阻塞 Runtime 正常关闭。
- 超时终止必须保留终止原因。

### 8.4 公共 API

```ts
interface PerformanceMonitor {
  startSession(
    config: PerformanceSessionConfig
  ): PerformanceSessionHandle;

  getSession(
    sessionId: string
  ): PerformanceSession | undefined;

  stopSession(
    sessionId: string
  ): Promise<PerformanceSessionResult>;

  cancelSession(
    sessionId: string
  ): void;

  getSnapshot(): PerformanceSnapshot;

  getCapabilities(): PerformanceCapabilities;
}

interface PerformanceSessionHandle {
  sessionId: string;

  stop(): Promise<PerformanceSessionResult>;

  cancel(): void;

  getStatus(): PerformanceSession["status"];
}
```

---

## 9. 浏览器 Performance API 集成

### 9.1 基础时间 API

优先使用：

```ts
performance.now()
```

作为本地执行区间计时的基础时间来源。

要求：

- 使用单调时间，不使用 `Date.now()` 计算耗时。
- 不同线程的时间戳不可未经校准就进行精确差值计算。
- 页面生命周期变化应保留时间基准信息。
- 不得假设所有环境具有相同的计时精度。

### 9.2 PerformanceObserver

在能力存在时使用 `PerformanceObserver` 订阅平台性能条目。

可观测类型应通过能力检测确定，不能硬编码为所有浏览器均支持。

```ts
interface PerformanceApiCapabilities {
  performanceNow: boolean;
  performanceObserver: boolean;

  supportedEntryTypes: string[];

  longTask: boolean;
  resourceTiming: boolean;
  navigationTiming: boolean;
  paintTiming: boolean;

  memoryApi: boolean;
}
```

### 9.3 Long Tasks

Long Tasks API 在可用时用于识别主线程长任务。

它只能作为主线程任务阻塞的辅助观测数据，不代表完整的 CPU Profiler。

### 9.4 Resource Timing

Resource Timing 可辅助分析：

- 图片资源加载。
- 字体资源加载。
- 外部资源请求。
- 网络资源加载耗时。

资源请求的时序信息不得自动推断为资源解码或 GPU 上传耗时。

### 9.5 平台能力检测

能力检测必须在运行环境中实际执行。

不允许根据浏览器名称、版本号或 User-Agent 推断某项 API 一定可用。

---

## 10. CPU 与 JavaScript Profiling

### 10.1 测量边界

浏览器 JavaScript 环境通常无法跨平台获得精确的线程 CPU 时间。

因此，本引擎必须区分：

| 指标 | 含义 |
|---|---|
| Task Wall Duration | 任务开始至结束的墙钟时间 |
| Queue Wait | 任务在队列中等待的时间 |
| Execution Wall Duration | 任务执行区间的墙钟时间 |
| CPU Time | 真正消耗的 CPU 时间，通常无法直接获得 |
| Blocking Duration | 对主线程或执行调度造成的阻塞时间 |

### 10.2 Task Wall Duration

使用 `performance.now()` 测量：

```ts
const start = performance.now();

executeTask();

const duration = performance.now() - start;
```

异步任务应使用明确的异步边界：

```ts
const start = performance.now();

await executeTask();

const duration = performance.now() - start;
```

异步等待时间属于墙钟时间的一部分，不应被描述为 CPU 执行时间。

### 10.3 CPU Sample

如果平台没有公开 CPU Sampling API，则：

- 不得自行生成伪造的调用栈样本。
- 不得将 Span Duration 当作 CPU Profile。
- 不得将 JavaScript 执行区间当作纯 CPU 时间。
- 可以采集任务执行区间和调用关系。
- 可以输出 Chrome DevTools 等外部 Profiler 可关联的诊断信息。

### 10.4 诊断目标

引擎自身的 CPU Profiling 主要用于识别：

- 哪个模块耗时较高。
- 哪个 Pipeline Layer 耗时较高。
- 哪种 Geometry 生成任务存在长耗时。
- 哪类 Scene 遍历成本较高。
- 哪些任务存在明显队列等待。
- 哪些任务发生了重复计算。

它不是对浏览器底层线程 CPU 时间的完整替代。

---

## 11. GPU Profiling

### 11.1 基本原则

GPU 性能测量必须区分：

1. CPU 命令构建时间。
2. CPU 命令提交时间。
3. GPU 执行时间。
4. GPU 队列等待。
5. GPU 完成时间。
6. 画面呈现时间。

CPU 提交耗时不等于 GPU 执行耗时。

GPU 完成也不等于最终画面已经呈现。

### 11.2 WebGL

在支持相应扩展时，可通过 GPU Timer Query 测量 GPU 执行时间。

实现要求：

- 检测扩展可用性。
- 使用异步结果轮询。
- 避免同步等待查询结果。
- 避免同一时刻创建过多 Query。
- Query 生命周期必须受到管理。
- GPU Context Lost 时废弃未完成 Query。

### 11.3 WebGPU

在设备支持 `timestamp-query` 等相关能力且创建设备时已获得授权的条件下，可以采集 GPU Pass 时间戳。

要求：

- 能力必须通过实际 GPUDevice Features 检测。
- 时间戳读取和 Buffer 映射应异步完成。
- 不得在每帧强制等待 GPU 完成。
- 不支持时间戳查询时必须降级为 CPU 侧提交时间。
- Device Lost 后必须终止或标记未完成的 GPU Profiling 数据。

### 11.4 GPU Timing 数据模型

```ts
interface GpuTimingSample {
  backend: "webgl" | "webgpu";

  passId: string;
  passName: string;

  cpuEncodeDurationMs?: number;
  cpuSubmitDurationMs?: number;

  gpuDurationMs?: number;

  quality: MeasurementQuality;

  available: boolean;
  unavailableReason?: string;
}
```

`gpuDurationMs` 只有在真实 GPU 时间查询成功时才允许提供。

### 11.5 查询结果管理

GPU Timing Query 应采用异步队列：

```text
Create Query
    ↓
Submit GPU Commands
    ↓
Associate Query With Frame
    ↓
Poll Availability
    ↓
Read Result
    ↓
Normalize Timing
    ↓
Release Query
```

禁止在关键帧路径中同步等待 GPU 查询结果。

---

## 12. Frame Profiling

### 12.1 Frame 阶段模型

统一 Frame Profiling 阶段：

| 阶段 | 含义 |
|---|---|
| Frame Requested | 帧请求创建 |
| Frame Queued | 帧进入调度队列 |
| Frame Prepared | 帧上下文准备完成 |
| Graph Prepared | Render Graph 准备完成 |
| Graph Executing | Render Graph 执行 |
| Backend Submitted | 后端命令提交 |
| GPU Completed | GPU 工作完成，可观测时 |
| Presentation Completed | 实际呈现完成，可观测时 |

### 12.2 Frame Timing

```ts
interface FrameTiming {
  frameId: string;

  requestedAt?: number;
  queuedAt?: number;
  preparedAt?: number;

  graphStartedAt?: number;
  graphCompletedAt?: number;

  backendSubmittedAt?: number;
  gpuCompletedAt?: number;

  presentedAt?: number;

  quality: MeasurementQuality;
}
```

并非所有阶段都能获得时间戳。

缺失字段必须保持未定义，不得以估算值填充并冒充测量值。

### 12.3 长帧分析

应记录：

- Frame Duration。
- Frame Interval。
- Frame Queue Wait。
- Frame Execution Duration。
- Frame Dropped Count。
- Frame Superseded Count。
- Frame Failure Count。

### 12.4 分位数统计

建议至少支持：

- P50。
- P90。
- P95。
- P99。
- Maximum。
- Average。

统计必须注明时间窗口、样本数量和采样覆盖率。

### 12.5 Jank 识别

Jank 用于描述明显的帧节奏异常。

初始识别策略可参考：

- 目标帧间隔。
- 实际帧间隔。
- 连续帧延迟。
- 长帧阈值。
- 帧请求被替换的数量。

例如，在目标 60 FPS 的场景中，理论帧间隔约为 16.67 ms。

该值仅是目标节奏参考，不是所有设备上的强制性能标准。

### 12.6 Presentation 可观测性

浏览器通常不能保证引擎获得每一帧的真实屏幕呈现时间。

因此：

- `Backend Submitted` 不得等同于 `Presentation Completed`。
- `requestAnimationFrame` 回调时间不得直接当作显示器扫描完成时间。
- 可观测性不足时，应将指标标记为 unknown。
- 不得以 GPU Completed 替代真实呈现时间。

---

## 13. Worker Profiling

### 13.1 采集阶段

Worker 任务必须尽可能区分：

```text
Task Created
    ↓
Queue Wait
    ↓
Dispatch
    ↓
Message Serialization
    ↓
Transfer
    ↓
Worker Received
    ↓
Execution
    ↓
Result Serialization
    ↓
Response Transfer
    ↓
Main Thread Received
```

### 13.2 Worker 指标

| 指标 | 单位 | 说明 |
|---|---|---|
| Queue Wait | ms | 任务排队等待 |
| Dispatch Duration | ms | 调度与发送开销 |
| Serialization Duration | ms | 数据序列化开销 |
| Transfer Duration | ms | 数据传输耗时 |
| Execution Duration | ms | Worker 任务墙钟执行时间 |
| Response Duration | ms | 结果返回耗时 |
| Active Worker Count | count | 活跃 Worker 数 |
| Queue Length | count | 当前队列长度 |
| Failed Task Count | count | 失败任务数 |

### 13.3 跨线程时间基准

不同线程的 `performance.now()` 时间戳不应直接视为完全相同的可比较时钟。

跨线程统计应优先使用：

- 消息在发送方的本地时间差。
- 消息在接收方的本地时间差。
- 通过明确校准机制得到的近似偏移。
- 可解释的阶段性耗时。

若没有可靠的时间基准校准，不得计算并发布精确的跨线程绝对耗时。

### 13.4 传输方式差异

必须区分：

- Structured Clone。
- Transferable ArrayBuffer。
- Transferable ImageBitmap。
- MessagePort。
- SharedArrayBuffer（可用时）。

Transferable 的所有权转移成本与复制成本不同，不得将两者归为同一种数据传输成本。

---

## 14. Memory Profiling

### 14.1 监控范围

内存观测至少覆盖：

- JavaScript 对象估算。
- Scene Node 数量。
- Geometry 数据规模。
- Pattern 数据规模。
- Texture 资源规模。
- Buffer 资源规模。
- ImageBitmap 数量。
- Canvas 中间资源数量。
- Worker 缓冲区。
- 缓存资源数量。
- GPU 资源估算。

### 14.2 数据质量

| 数据 | 质量 |
|---|---|
| 应用自行管理的 Buffer.byteLength | measured |
| 应用可统计的资源数量 | measured |
| 根据对象结构估算的内存占用 | estimated |
| 浏览器提供的 Heap 指标 | measured，但受 API 语义限制 |
| 无法公开读取的 GPU Memory | unknown 或 estimated |

### 14.3 JavaScript Heap

如果运行环境提供非标准或受限的内存观测 API，应：

- 先检测能力。
- 明确 API 来源和语义。
- 将其作为辅助观测。
- 不依赖其作为核心功能。
- 不在不同浏览器间假定数据完全可比。

### 14.4 GPU Memory

WebGL 和 WebGPU 不保证向应用提供真实、完整的 GPU 内存占用统计。

因此：

- Buffer 与 Texture 的理论大小可以估算。
- 资源数量可以真实统计。
- 资源估算必须标记 estimated。
- 驱动内部开销无法精确推断时标记 unknown。
- 不得将资源理论大小直接等同 GPU 实际占用。

### 14.5 内存采样频率

内存观测默认采用低频采样。

不得在每帧进行大规模对象扫描或堆快照。

堆快照和高成本资源枚举只能在显式 Profiling 模式下执行，并受到采集预算约束。

### 14.6 泄漏趋势

泄漏分析应关注：

- 持续增长的资源数量。
- 创建和释放数量不平衡。
- 长时间未释放的资源。
- Cache 长期增长。
- Worker 重建后遗留资源。
- Renderer 切换后的旧资源残留。

单次内存升高不能直接认定为内存泄漏。

---

## 15. 数据采集管线

### 15.1 数据流

```text
Instrumentation
    ↓
Collector
    ↓
Validation & Normalization
    ↓
Sampling
    ↓
Aggregation
    ↓
Bounded Buffer
    ↓
Analyzer / Exporter
```

### 15.2 Collector

负责：

- 验证 Metric Definition。
- 校验 Measurement。
- 规范化时间单位。
- 校验 Trace Context。
- 识别非法数据。
- 统计采集失败。
- 处理数据来源标识。

### 15.3 Aggregator

支持：

- Count。
- Sum。
- Min。
- Max。
- Mean。
- Histogram。
- P50/P90/P95/P99。

Aggregator 必须标记统计窗口，并避免跨不同质量的数据直接聚合。

### 15.4 Buffer

Buffer 必须有界。

支持：

- Fixed Capacity。
- Ring Buffer。
- Time Window Buffer。
- Priority-aware Eviction。

当缓冲区容量不足时，采用以下优先级：

1. Session 状态和错误事件。
2. Trace 关键阶段。
3. 重要性能指标。
4. 普通采样数据。
5. 高密度详细 Profiling 样本。

被丢弃的数据必须通过 `droppedSamples` 或等效指标记录。

### 15.5 Exporter

支持的导出目标：

- 内存中的 Snapshot。
- JSON。
- JSONL。
- 用户显式触发的文件导出。
- 外部诊断系统适配器。

默认不向第三方服务自动上传性能数据。

---

## 16. 性能监控开销治理

### 16.1 监控开销组成

监控系统自身的成本包括：

- 计时器调用。
- Span 创建。
- 属性对象分配。
- 数据序列化。
- 样本采集。
- Histogram 聚合。
- Buffer 写入。
- 导出与分析。
- Worker 消息传递。

### 16.2 默认开销策略

默认模式建议：

- 保留关键模块的低成本计时。
- 关闭高密度 CPU 样本。
- 关闭默认 GPU Query。
- 关闭高成本 Memory Snapshot。
- 对详细 Span 使用采样。
- 使用有界 Buffer。
- 异步导出。
- 限制标签和属性数量。

### 16.3 自监控

性能观测系统必须记录自身成本：

| 指标 | 说明 |
|---|---|
| `gaq.monitor.collection.duration` | 采集耗时 |
| `gaq.monitor.processing.duration` | 数据处理耗时 |
| `gaq.monitor.export.duration` | 导出耗时 |
| `gaq.monitor.buffer.size` | Buffer 当前大小 |
| `gaq.monitor.dropped.samples` | 丢弃样本数 |
| `gaq.monitor.active.spans` | 活跃 Span 数 |
| `gaq.monitor.overhead.ratio` | 估算的监控开销占比 |

监控开销占比应明确其计算口径，不能使用不可比较的数据源直接计算。

### 16.4 开销预算

GAQ-06-01 定义的性能预算体系应为监控系统分配独立预算。

建议初始治理目标：

- Lightweight Monitoring 不应持续触发明显的主线程长任务。
- 监控处理不得在每帧执行无界工作。
- Export 不得同步阻塞 Frame Execution。
- Detailed Profiling 应允许自动停止或被用户终止。
- 超出预算时优先降低采样密度，而不是影响正常渲染。

具体阈值必须通过后续基准测试确定，不在本规范中虚构统一的跨设备性能承诺。

---

## 17. 统一公共接口

### 17.1 PerformanceCapabilities

```ts
interface PerformanceCapabilities {
  performanceApi: PerformanceApiCapabilities;

  profiling: {
    lightweightMonitoring: boolean;
    trace: boolean;
    cpuTaskTiming: boolean;
    cpuSampling: boolean;
    frameTiming: boolean;
    memorySampling: boolean;
  };

  gpu: {
    webglTimerQuery: boolean;
    webgpuTimestampQuery: boolean;
  };

  worker: {
    workerTiming: boolean;
    tracePropagation: boolean;
  };
}
```

注意：`cpuTaskTiming` 表示应用可以测量任务墙钟时间，不代表平台支持真正的 CPU Sampling。

### 17.2 PerformanceSnapshot

```ts
interface PerformanceSnapshot {
  capturedAt: number;

  runtimeId: string;

  metrics: Measurement[];

  activeSessions: string[];

  activeTraceCount: number;

  droppedSamples: number;

  capabilities: PerformanceCapabilities;
}
```

### 17.3 PerformanceSessionResult

```ts
interface PerformanceSessionResult {
  session: PerformanceSession;

  metrics: Measurement[];

  traces: PerformanceTrace[];

  profiles: PerformanceProfile[];

  summary: PerformanceSummary;

  warnings: PerformanceWarning[];
}

interface PerformanceSummary {
  sampleCount: number;
  droppedSamples: number;

  durationMs: number;

  incompleteTraceCount: number;

  coverage?: number;
}

interface PerformanceWarning {
  code: string;
  message: string;
  domain?: string;
}
```

### 17.4 内部模块接口

建议采用以下职责划分：

```ts
interface MetricCollector {
  record(measurement: Measurement): void;
}

interface TraceManager {
  startSpan(
    name: string,
    context?: TraceContext
  ): SpanHandle;
}

interface SamplingController {
  shouldSample(
    category: string,
    context?: TraceContext
  ): boolean;
}

interface PerformanceAggregator {
  aggregate(
    measurements: Measurement[]
  ): PerformanceSummary;
}

interface PerformanceExporter {
  export(
    result: PerformanceSessionResult
  ): Promise<void>;
}
```

接口名称属于建议契约，实际模块目录和导出路径由实施阶段确定。

---

## 18. 错误处理与数据质量

### 18.1 错误类型

| 错误代码 | 含义 |
|---|---|
| PMON-ERR-001 | Invalid Metric Definition |
| PMON-ERR-002 | Invalid Measurement |
| PMON-ERR-003 | Invalid Trace Context |
| PMON-ERR-004 | Session Start Failed |
| PMON-ERR-005 | Session Stop Failed |
| PMON-ERR-006 | Sampling Configuration Invalid |
| PMON-ERR-007 | Buffer Capacity Exceeded |
| PMON-ERR-008 | Export Failed |
| PMON-ERR-009 | Profiling Capability Unavailable |
| PMON-ERR-010 | GPU Timing Query Failed |
| PMON-ERR-011 | Worker Trace Incomplete |
| PMON-ERR-012 | Timebase Calibration Unavailable |

### 18.2 错误隔离

监控系统内部错误必须与业务执行错误隔离。

例如：

- Span 创建失败，不应导致 Geometry 生成失败。
- GPU Query 不可用，不应导致 Renderer 初始化失败。
- Export 失败，不应影响 Frame Scheduler。
- Worker Trace 缺失，不应影响 Worker Task 正常返回。

### 18.3 数据完整性

每个 Session 应提供：

- 样本总数。
- 丢弃样本数。
- 不完整 Trace 数。
- 不可用能力列表。
- 采样配置。
- 数据质量分布。

---

## 19. 安全与隐私

性能数据可能包含场景标识、资源路径、浏览器环境和运行行为。

必须遵守：

1. 默认仅在本地内存中采集。
2. 未经用户明确授权不得自动上传。
3. 不采集无关的用户输入内容。
4. 不将完整场景内容写入性能 Trace。
5. 导出数据应支持清除敏感属性。
6. 外部 Exporter 必须明确目标地址和数据范围。
7. 不得通过性能采集绕过浏览器安全策略。
8. Trace ID 不得作为用户身份标识。
9. Session 生命周期结束后应按配置释放临时数据。

---

## 20. 测试策略

### 20.1 单元测试

覆盖：

- Metric Definition 校验。
- Measurement 单位和质量校验。
- Counter/Gauge/Histogram/Summary。
- Span 父子关系。
- Trace Context 创建和传播。
- Sampling Policy。
- Buffer 容量和淘汰策略。
- Aggregator 统计正确性。
- Session 状态机。

### 20.2 集成测试

覆盖：

- Runtime Trace。
- 六层 Pipeline Trace。
- Scene 更新 Trace。
- Render Graph Trace。
- Frame Profiling。
- Worker Task Trace。
- Renderer GPU Timing。
- Memory Resource Tracking。
- Export 流程。

### 20.3 平台兼容测试

至少验证：

- 不支持 PerformanceObserver 的环境。
- 不支持 Long Tasks 的环境。
- 不支持 GPU Timer Query 的 WebGL 环境。
- 不支持 WebGPU Timestamp Query 的环境。
- Worker API 能力受限的环境。
- 内存 API 不可用的环境。
- 页面生命周期中断。
- Worker 崩溃。
- GPU Context Lost / Device Lost。

### 20.4 开销测试

测试：

- 关闭监控时的基准开销。
- Lightweight Monitoring 开销。
- Detailed Profiling 开销。
- 高频 Span 创建开销。
- 大量 Metric 写入开销。
- Buffer 满载行为。
- Export 对渲染执行的影响。

---

## 21. 验收标准

| 编号 | 验收项 | 通过条件 |
|---|---|---|
| PMON-001 | Metric Definition | 支持统一指标定义 |
| PMON-002 | Measurement | 支持测量值与质量标记 |
| PMON-003 | Metric Type | 支持 Counter/Gauge/Histogram/Summary |
| PMON-004 | Naming | 遵循统一命名规范 |
| PMON-005 | Cardinality | 支持高基数标签治理 |
| PMON-006 | Span | 支持 Span 生命周期 |
| PMON-007 | Trace | 支持父子 Span 关联 |
| PMON-008 | Trace Context | 支持上下文传播 |
| PMON-009 | Worker Trace | 支持跨 Worker 关联 |
| PMON-010 | Sampling | 支持多种采样策略 |
| PMON-011 | Session | 支持完整会话生命周期 |
| PMON-012 | Buffer | 缓冲区容量有界 |
| PMON-013 | Aggregation | 支持统计聚合 |
| PMON-014 | Performance API | 支持能力检测 |
| PMON-015 | CPU Timing | 正确区分墙钟时间和 CPU 时间 |
| PMON-016 | GPU Timing | 支持可用能力下的异步 GPU 测量 |
| PMON-017 | Frame Profiling | 支持 Frame 阶段分析 |
| PMON-018 | Worker Profiling | 支持任务分阶段耗时 |
| PMON-019 | Memory Profiling | 支持资源统计和质量标记 |
| PMON-020 | Data Quality | 支持 incomplete 和 unknown 状态 |
| PMON-021 | Error Isolation | 监控故障不影响核心执行 |
| PMON-022 | Export | 支持结构化结果导出 |
| PMON-023 | Privacy | 默认不自动上传性能数据 |
| PMON-024 | Overhead | 支持监控自身开销统计 |
| PMON-025 | Degradation | 能力缺失时正确降级 |
| PMON-026 | Trace Integrity | 能识别不完整 Trace |
| PMON-027 | Session Isolation | 多 Session 数据不混淆 |
| PMON-028 | GPU Loss | 设备丢失后正确终止相关采集 |
| PMON-029 | Sampling Integrity | 能记录采样与丢弃情况 |
| PMON-030 | Compatibility | 平台能力差异不影响核心功能 |

---

## 22. 分阶段实施计划

### Phase 1：基础观测模型

目标：建立可用的基础指标和计时能力。

工作内容：

- Metric Definition。
- Measurement。
- Counter/Gauge/Histogram。
- 基础 Performance Collector。
- Performance Buffer。
- Runtime 关键路径计时。
- 基础 Session 生命周期。

交付结果：可获取 Runtime、Pipeline、Frame 的基础性能指标。

### Phase 2：Trace 与模块集成

目标：建立跨模块执行关联。

工作内容：

- Trace Manager。
- Span Lifecycle。
- Trace Context。
- 六层 Pipeline 集成。
- Scene 和 Render Graph 集成。
- Worker Trace Context 传播。
- 不完整 Trace 处理。

交付结果：可以从 Runtime 根节点追踪关键执行链路。

### Phase 3：详细 Profiling

目标：支持性能瓶颈定位。

工作内容：

- Detailed Profiling。
- Frame Profiling。
- Worker Profiling。
- CPU Task Timing。
- Memory Resource Tracking。
- 采样和统计聚合。

交付结果：可以定位主要执行阶段和任务耗时。

### Phase 4：GPU 与平台能力适配

目标：获得可用的底层 GPU 性能信息。

工作内容：

- WebGL Timer Query。
- WebGPU Timestamp Query。
- GPU Timing 异步结果处理。
- 浏览器 Performance API Adapter。
- 平台能力检测。
- GPU Context/Device Loss 处理。

交付结果：在支持的平台上提供可信 GPU 时间测量。

### Phase 5：诊断与性能治理集成

目标：将观测数据用于工程质量治理。

工作内容：

- Performance Analyzer。
- Session Report。
- 数据导出。
- 监控开销治理。
- GAQ-06-01 Performance Budget 集成。
- 质量回归所需的数据接口。

交付结果：形成完整性能监控和 Profiling 基础设施。

---

## 23. 禁止事项

1. 禁止将任务墙钟耗时标记为真实 CPU 时间。
2. 禁止将 CPU 命令提交耗时标记为 GPU 执行时间。
3. 禁止将 GPU 完成时间标记为实际屏幕呈现时间。
4. 禁止在 GPU Profiling 中同步等待每一帧的查询结果。
5. 禁止将 estimated 数据作为 measured 数据发布。
6. 禁止使用高基数 ID 作为全局 Metric 标签。
7. 禁止创建无界性能数据缓冲区。
8. 禁止默认开启高成本详细 Profiling。
9. 禁止在每帧执行大规模内存扫描。
10. 禁止监控系统异常影响 Runtime 正常执行。
11. 禁止未经授权自动上传性能数据。
12. 禁止通过 User-Agent 推断底层性能 API 能力。
13. 禁止把不完整 Trace 自动补全成完整 Trace。
14. 禁止将不同时间基准的时间戳未经校准直接比较。
15. 禁止将应用层 Profiling 描述为浏览器原生 Profiler 的等价替代品。

---

## 24. 架构决策记录（ADR）

### ADR-PMON-001：统一性能观测模型

**决策：** 采用 Metric、Measurement、Trace、Span、Profile、Sample、Session、Snapshot、Report 组成统一观测模型。

**理由：** 避免各模块形成彼此孤立的计时和日志体系。

### ADR-PMON-002：测量质量必须显式标记

**决策：** 所有性能数据必须区分 measured、estimated、derived 和 unknown。

**理由：** 保证性能分析的真实性和可解释性。

### ADR-PMON-003：采用两级 Profiling 模式

**决策：** 默认使用轻量监控，详细 Profiling 由用户或诊断流程显式启用。

**理由：** 控制监控对正常运行的干扰。

### ADR-PMON-004：GPU Profiling 采用异步查询

**决策：** WebGL/WebGPU GPU Timing 均采用能力检测和异步结果读取。

**理由：** 避免 GPU 同步等待破坏帧执行效率。

### ADR-PMON-005：Trace Context 支持跨 Worker 传播

**决策：** Worker Task Descriptor 支持携带 Trace Context。

**理由：** 建立跨线程任务的执行关联。

### ADR-PMON-006：性能数据默认本地处理

**决策：** 默认不自动上传性能数据。

**理由：** 降低隐私风险，保持性能观测系统的独立性。

### ADR-PMON-007：监控系统必须具备独立开销预算

**决策：** 监控和 Profiling 自身纳入性能预算治理。

**理由：** 防止监控系统成为新的性能瓶颈。

---

## 25. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-00-01 | 继承总体架构和质量治理原则 |
| GAQ-01 | 采集 Runtime 执行和生命周期指标 |
| GAQ-02 | 采集六层语义计算指标 |
| GAQ-03 | 采集 Scene、Transform、ChangeSet、Render Graph 指标 |
| GAQ-04 | 采集 Renderer、Frame、GPU 和资源指标 |
| GAQ-05 | 采集 Worker 调度、传输与执行指标 |
| GAQ-06-01 | 使用统一性能预算约束监控开销 |
| GAQ-06-03 | 为 CPU 优化提供性能数据 |
| GAQ-06-04 | 为 GPU 优化提供性能数据 |
| GAQ-06-05 | 为内存和资源治理提供观测数据 |
| GAQ-06-06 | 为 Adaptive Quality 提供运行时指标 |
| GAQ-06-07 | 为性能基准和回归提供采集基础 |

---

## 26. 冻结建议

建议将以下决策作为 GAQ-06-02 的核心冻结候选：

1. 统一 Metric、Measurement、Trace、Span、Profile、Sample、Session 数据模型。
2. 所有性能数据显式标记测量质量。
3. 采用 Lightweight Monitoring 与 Detailed Profiling 两级采集模式。
4. 统一 Trace Context，支持跨 Worker 传播。
5. CPU、GPU、Frame 和 Memory 使用各自独立的测量语义。
6. GPU Timing 采用能力检测和异步查询。
7. Performance Buffer 必须有界。
8. 默认本地采集，不自动上传。
9. 监控系统自身必须纳入性能预算。
10. 监控故障不得影响 Runtime、Pipeline 和 Renderer 的正常执行。

**当前状态：Proposed。** 上述内容作为规范设计基线，待实现评审和验证后再正式冻结。

---

## 27. 系列进度

GAQ-06 性能与资源管理系列规划共 7 篇：

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-06-01 | 性能治理总体架构与性能预算体系规范 | 已生成 |
| GAQ-06-02 | 性能监控、指标采集与 Profiling 规范 | 已生成 |
| GAQ-06-03 | CPU 性能优化与计算效率治理规范 | 待生成 |
| GAQ-06-04 | GPU 性能优化与渲染效率治理规范 | 待生成 |
| GAQ-06-05 | 内存管理、缓存与资源回收治理规范 | 待生成 |
| GAQ-06-06 | Adaptive Quality 与动态性能调节规范 | 待生成 |
| GAQ-06-07 | 性能基准测试与回归治理规范 | 待生成 |

**下一篇：GAQ-06-03《CPU 性能优化与计算效率治理规范》。**

下一篇将重点规范 CPU 计算成本模型、热点识别、算法复杂度治理、数据结构与内存局部性、增量计算、任务拆分、批处理、并行执行、主线程响应性，以及性能优化的验证与验收标准。