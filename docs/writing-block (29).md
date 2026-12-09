# GAQ-04-10：Renderer 诊断、性能分析与可视化调试规范

- **规范编号**：GAQ-04-10
- **规范名称**：Renderer Diagnostics, Performance Profiling and Visual Debugging Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-04 Renderer 治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P1
- **适用范围**：Canvas2D、WebGL、WebGPU 及未来 Renderer Backend
- **关联规范**：GAQ-01、GAQ-03、GAQ-04-01 至 GAQ-04-09

---

## 1. 规范目标

本规范建立统一的 Renderer 诊断、性能分析、执行追踪和可视化调试体系，使 Renderer 的运行状态、渲染过程、资源使用、性能瓶颈和后端差异具备可观测性。

核心目标：

1. 建立独立于具体 Renderer 的诊断领域模型。
2. 统一 Renderer、Render Graph、Frame、Pass 和 Resource 的诊断信息。
3. 建立 CPU、GPU 和端到端渲染性能指标体系。
4. 建立渲染任务的 Trace 与关联标识。
5. 提供可配置的可视化调试能力。
6. 支持不同 Renderer Backend 的性能对比与问题定位。
7. 建立诊断数据采集、存储、导出和隐私边界。
8. 为性能回归、质量门禁和生产环境故障分析提供数据基础。

本规范不负责实现独立的性能监控平台，也不要求生产环境始终开启完整调试功能。

## 2. 设计原则

### 2.1 诊断与执行解耦

Renderer 不得直接依赖具体日志、监控或 UI 框架。

诊断能力通过统一的 Diagnostics API 接入。

### 2.2 低开销原则

诊断系统不得成为渲染性能瓶颈。

必须支持：

- 诊断级别。
- 采样策略。
- 指标聚合。
- 缓冲区限制。
- 按需启用详细 Trace。
- 自动关闭过期诊断会话。

### 2.3 结构化诊断

诊断结果应使用结构化数据，不依赖无法解析的自由文本日志。

### 2.4 时间语义明确

必须区分：

- CPU 执行时间。
- GPU 执行时间。
- GPU 提交时间。
- 帧完成时间。
- 浏览器呈现时间。
- 端到端可观测时间。

不得将这些指标混为一个 FPS 或 Render Duration。

### 2.5 后端无关与后端扩展并存

公共诊断模型保持统一。

具体 Renderer 可以提供扩展诊断信息，但不得改变公共指标的语义。

### 2.6 诊断数据可关联

同一渲染任务产生的事件、指标、Trace、错误和资源记录必须能够通过统一标识关联。

---

## 3. 诊断体系架构

### 3.1 总体架构

```text
GenerativeArtInstance
        |
Runtime Diagnostics
        |
Renderer Diagnostics Facade
        |
+-------------------------------+
| Diagnostics Collector         |
| Metrics Collector             |
| Trace Collector               |
| Error Collector               |
| Resource Inspector            |
| Performance Profiler          |
+-------------------------------+
        |
Diagnostics Processor
        |
+-------------------------------+
| Aggregation                   |
| Sampling                      |
| Correlation                   |
| Threshold Evaluation          |
| Anomaly Detection             |
+-------------------------------+
        |
Diagnostics Export / Debug UI
```

### 3.2 核心模块

| 模块 | 职责 |
|---|---|
| Diagnostics Facade | 对外提供诊断接口 |
| Diagnostics Collector | 采集结构化诊断事件 |
| Metrics Collector | 采集性能和资源指标 |
| Trace Collector | 记录执行阶段与调用关联 |
| Error Collector | 收集和分类错误 |
| Resource Inspector | 检查 Renderer 资源 |
| Performance Profiler | 分析 CPU/GPU 执行耗时 |
| Diagnostics Processor | 聚合、过滤和分析 |
| Debug Overlay | 提供实时可视化调试 |
| Diagnostics Exporter | 导出诊断数据 |

### 3.3 依赖方向

允许：

- Runtime 调用 Diagnostics Facade。
- Renderer 上报诊断事件。
- Frame Scheduler 提供 Frame Context。
- Render Graph Executor 提供 Pass 执行信息。
- Resource Manager 提供资源统计。
- Output Pipeline 提供输出诊断信息。

禁止：

- Renderer 直接操作 Debug UI。
- Diagnostics Collector 修改 Scene Snapshot。
- Metrics Collector 影响 Render Graph 语义。
- Debug Overlay 直接管理 GPU 资源。
- Diagnostics 模块依赖某个具体 Renderer 的内部实现。

---

## 4. 诊断领域模型

### 4.1 核心对象

| 对象 | 职责 |
|---|---|
| DiagnosticsSession | 一次诊断会话 |
| DiagnosticsConfig | 诊断配置 |
| DiagnosticEvent | 结构化诊断事件 |
| MetricSample | 指标采样 |
| TraceSpan | 执行追踪片段 |
| DiagnosticError | 诊断错误 |
| PerformanceSnapshot | 性能快照 |
| ResourceSnapshot | 资源快照 |
| RendererHealth | Renderer 健康状态 |
| DebugOverlayConfig | 调试叠加层配置 |

### 4.2 DiagnosticsSession

DiagnosticsSession 表示一次有边界的诊断活动。

```ts
interface DiagnosticsSession {
  id: string;

  startedAt: number;
  endedAt?: number;

  status:
    | "active"
    | "stopping"
    | "completed"
    | "failed";

  config: DiagnosticsConfig;

  rendererId?: string;
  runtimeId: string;
}
```

规则：

1. 每个 Session 必须具有唯一 ID。
2. Session 创建时固定基础诊断配置。
3. 运行期间可以调整允许动态修改的采样参数。
4. Session 结束后不得继续接收普通采集数据。
5. 诊断会话结束必须释放临时缓冲区和关联资源。

### 4.3 DiagnosticEvent

```ts
interface DiagnosticEvent {
  id: string;

  timestamp: number;

  level:
    | "debug"
    | "info"
    | "warning"
    | "error";

  category:
    | "renderer"
    | "frame"
    | "graph"
    | "pass"
    | "resource"
    | "output"
    | "capability"
    | "lifecycle";

  code: string;
  message: string;

  runtimeId: string;
  rendererId?: string;
  frameId?: string;
  traceId?: string;

  details?: Record<string, unknown>;
}
```

事件必须具有稳定的分类和错误码。

message 用于阅读，code 用于程序化处理。

不得通过解析 message 判断事件类型。

### 4.4 诊断级别

| 级别 | 说明 | 典型用途 |
|---|---|---|
| Off | 关闭诊断 | 极低开销运行 |
| Basic | 基础事件与核心指标 | 日常运行 |
| Standard | 阶段指标和资源统计 | 性能分析 |
| Detailed | Pass、资源和 Trace 详情 | 深度调试 |
| Verbose | 细粒度执行记录 | 问题复现 |

Verbose 不应默认在生产环境持续启用。

---

## 5. 指标模型

### 5.1 MetricSample

```ts
interface MetricSample {
  name: string;

  value: number;
  unit: string;

  timestamp: number;

  dimensions?: Record<string, string>;

  runtimeId: string;
  rendererId?: string;
  frameId?: string;
  traceId?: string;
}
```

每个指标必须明确：

- 指标名称。
- 数值。
- 单位。
- 时间语义。
- 关联维度。
- 采集来源。

禁止使用同一个指标名称表达不同统计口径。

### 5.2 指标分类

| 分类 | 指标范围 |
|---|---|
| Frame | 帧率、帧间隔、帧延迟 |
| CPU | CPU 准备、编译和提交耗时 |
| GPU | GPU 执行和资源使用 |
| Graph | Graph 编译与执行 |
| Pass | 单个 Pass 执行耗时 |
| Resource | Buffer、Texture、Surface 等资源 |
| Output | Readback、Color Resolve、Encoding |
| Scheduler | 队列长度、等待时间、丢弃任务 |
| Lifecycle | 初始化、恢复和销毁耗时 |

### 5.3 Frame Metrics

必须区分以下指标：

| 指标 | 说明 |
|---|---|
| frame.interval | 相邻帧请求之间的间隔 |
| frame.cpu.duration | CPU 侧帧处理耗时 |
| frame.prepare.duration | 帧准备耗时 |
| frame.graph.duration | Render Graph 执行耗时 |
| frame.submit.duration | 后端提交耗时 |
| frame.gpu.duration | GPU 执行耗时 |
| frame.end-to-end.duration | 可观测端到端耗时 |
| frame.dropped.count | 被丢弃帧数量 |
| frame.superseded.count | 被更新帧替代的数量 |
| frame.failed.count | 失败帧数量 |

GPU 时间不可用时，应报告 unavailable，而不是用 CPU 提交时间代替。

### 5.4 FPS 计算

FPS 可以由稳定观察窗口内的帧间隔计算：

\[
FPS = \frac{N-1}{t_N-t_1}
\]

其中：

- \(N\) 为窗口内有效帧数。
- \(t_N-t_1\) 为首尾帧时间差。

必须同时提供观察窗口长度和有效帧数量。

单次帧耗时的倒数不能直接作为稳定 FPS 指标。

### 5.5 百分位指标

对于性能分析，应支持：

- p50。
- p75。
- p90。
- p95。
- p99。
- max。

百分位指标必须基于明确的采样窗口和样本数量。

样本不足时不得生成误导性的百分位结果。

### 5.6 指标聚合

支持：

- Count。
- Sum。
- Min。
- Max。
- Average。
- Percentile。
- Rate。

默认聚合窗口建议：

- 实时视图：1 秒。
- 短期分析：10 秒。
- 性能报告：60 秒或完整测试区间。

聚合策略必须可配置。

---

## 6. CPU 与 GPU Profiling

### 6.1 CPU Profiling

CPU Profiling 关注：

- Scene Snapshot 获取。
- Render Graph 编译。
- Command 构建。
- Backend State 更新。
- Buffer 更新。
- 资源绑定。
- GPU 命令提交。
- Pixel Readback。
- 图像编码。

CPU 时间应使用单调时钟测量。

### 6.2 GPU Profiling

GPU Profiling 关注：

- GPU Pass 执行。
- Shader 工作负载。
- Render Target 操作。
- Texture 操作。
- Compute Pass。
- GPU 同步与等待。

GPU 时间查询必须通过后端能力协商。

### 6.3 WebGL

WebGL 可以在支持的环境中使用 GPU Timer Query 扩展。

规则：

1. 检测扩展能力。
2. 检查结果可用状态。
3. 避免等待查询结果造成同步阻塞。
4. 处理查询对象的生命周期。
5. 不支持时返回 GPU Timing Unavailable。

不得假设所有浏览器均提供 GPU Timer Query。

### 6.4 WebGPU

WebGPU 可以在支持相应能力时使用 Timestamp Query。

规则：

- 先检测 Timestamp Query 能力。
- 按照设备能力创建 Query Set。
- 通过异步读取获得结果。
- 处理结果缓冲区和 Query Set 生命周期。
- 避免每帧强制等待 GPU 完成。

GPU Timestamp 不可用时，应保留 CPU 侧阶段指标。

### 6.5 Canvas2D

Canvas2D 通常无法直接提供可靠的 GPU 执行时间。

因此必须区分：

- Canvas 命令构建时间。
- Canvas API 调用时间。
- 浏览器提交时间。
- 可观测帧呈现时间。

不得将 Canvas API 调用耗时标记为 GPU 执行耗时。

### 6.6 Profiling 数据可信度

每个性能数据应包含来源和可信度：

```ts
type TimingSource =
  | "cpu-clock"
  | "gpu-timestamp"
  | "browser-frame"
  | "estimated";

type TimingAvailability =
  | "available"
  | "unavailable"
  | "estimated";
```

estimated 数据必须明确标记，不能与真实 GPU Timing 混合统计。

---

## 7. Trace 与执行关联

### 7.1 Trace 模型

Trace 用于描述一次渲染任务的完整执行路径。

```ts
interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;

  name: string;

  startTime: number;
  endTime?: number;

  status:
    | "running"
    | "completed"
    | "failed"
    | "cancelled";

  attributes?: Record<string, unknown>;
}
```

### 7.2 Trace 层级

推荐层级：

```text
Runtime Frame
  |
  +-- Frame Preparation
  |
  +-- Render Graph Compilation
  |
  +-- Render Graph Execution
  |      |
  |      +-- Pass A
  |      +-- Pass B
  |      +-- Pass C
  |
  +-- Backend Submission
  |
  +-- Output Processing
  |
  +-- Frame Completion
```

### 7.3 Trace Identity

以下对象应能够关联：

- Runtime ID。
- Renderer ID。
- Frame ID。
- Scene Snapshot Revision。
- Render Graph ID。
- Pass ID。
- Resource ID。
- Task ID。
- Trace ID。

不得使用时间戳作为唯一关联标识。

### 7.4 Worker 与 GPU Trace

跨 Worker 的 Trace 应传递 Trace Context。

GPU 阶段可以作为关联 Span 记录，但必须区分：

- CPU 提交阶段。
- GPU 执行阶段。
- GPU 结果可读取阶段。

不支持精确 GPU 时间时，应记录阶段边界和不可用状态。

---

## 8. Renderer Health

### 8.1 健康状态

```ts
type RendererHealthStatus =
  | "healthy"
  | "degraded"
  | "recovering"
  | "unavailable"
  | "disposed";
```

### 8.2 健康检查内容

Renderer Health 应覆盖：

- Backend 是否可用。
- Renderer 生命周期状态。
- Device 或 Context 状态。
- 关键资源是否有效。
- 最近帧是否成功。
- 是否发生连续执行失败。
- 是否存在资源预算超限。
- 是否处于降级模式。

### 8.3 状态语义

**Healthy**

Renderer 可以正常完成当前配置要求的渲染任务。

**Degraded**

Renderer 仍可工作，但部分能力已降级，例如关闭高级抗锯齿或切换输出格式。

**Recovering**

Renderer 正在恢复设备、Context 或资源。

**Unavailable**

Renderer 当前无法执行渲染任务。

**Disposed**

Renderer 已完成销毁，不允许再次使用。

### 8.4 Health Check

健康检查不得强制执行高成本 GPU 操作。

默认采用被动检查：

- 生命周期状态。
- 最近执行结果。
- 资源状态。
- Device/Context Lost 事件。
- 错误计数。

主动探测必须是可选操作。

---

## 9. Resource Inspector

### 9.1 资源统计

Resource Inspector 应提供：

| 资源类型 | 统计内容 |
|---|---|
| Buffer | 数量、容量、估算字节数 |
| Texture | 数量、尺寸、格式、估算字节数 |
| Framebuffer | 数量、附件关系 |
| Canvas Surface | 数量、尺寸 |
| ImageBitmap | 数量、尺寸 |
| Path Cache | 条目数、命中率 |
| Shader Program | 数量、编译状态 |
| Pipeline | 数量、创建状态 |
| Query Resource | 数量、状态 |

### 9.2 Resource Snapshot

```ts
interface ResourceSnapshot {
  timestamp: number;

  rendererId: string;

  totalCount: number;
  estimatedBytes: number;

  resources: ResourceDiagnosticEntry[];

  warnings: string[];
}

interface ResourceDiagnosticEntry {
  id: string;

  type: string;

  ownerId?: string;

  estimatedBytes?: number;

  state:
    | "created"
    | "active"
    | "cached"
    | "released"
    | "invalid";

  createdAt?: number;
  lastUsedAt?: number;
}
```

### 9.3 内存估算

对于已知像素格式的纹理，可以估算：

\[
Memory = Width \times Height \times BytesPerPixel
\]

多级 Mipmap、MSAA 和多附件资源必须纳入估算。

对于浏览器内部 Canvas、驱动缓存和 GPU 隐式分配，不能保证获得精确物理内存值。

因此所有非精确数据必须标记为 estimated。

### 9.4 资源泄漏检测

Resource Inspector 应支持检测：

- 长期未释放资源。
- 引用计数异常。
- 已销毁 Renderer 仍持有的资源。
- 资源数量持续增长。
- 超出预期的缓存规模。
- Device Lost 后失效资源未清理。

不得仅根据资源长时间未使用就直接判定泄漏。

---

## 10. 可视化调试系统

### 10.1 Debug Overlay

Debug Overlay 是可选的调试呈现层，不属于 Renderer Backend 的必要执行组件。

建议提供：

- FPS Panel。
- Frame Timing Panel。
- CPU/GPU Timing Panel。
- Render Graph Panel。
- Pass Inspection Panel。
- Resource Panel。
- Renderer Capability Panel。
- Output Profile Panel。
- Error Panel。

### 10.2 Overlay 配置

```ts
interface DebugOverlayConfig {
  enabled: boolean;

  panels: DebugPanelType[];

  position:
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right";

  opacity: number;

  updateIntervalMs: number;

  showWarnings: boolean;
}
```

Overlay 更新频率应独立于渲染帧率。

不得为每一帧创建大量 UI 更新任务。

### 10.3 几何调试

支持可选显示：

- Geometry Bounds。
- Local Transform。
- World Transform。
- Pivot。
- Anchor。
- Control Points。
- Path Segment。
- Bounding Box。
- Hit Test Region。

几何调试信息应来自 Scene 或 Geometry 的只读诊断数据。

### 10.4 Scene Graph 调试

支持：

- 节点层级。
- 节点 ID。
- Component 类型。
- 可见性。
- Transform。
- 节点数量。
- 依赖关系。
- 失效状态。

不得为了展示调试信息而修改 Scene Snapshot。

### 10.5 Render Graph 调试

支持展示：

- Graph 节点。
- Pass 类型。
- 依赖关系。
- Resource 输入输出。
- 执行顺序。
- Pass 耗时。
- 资源生命周期。
- 编译与优化状态。

Render Graph 调试视图必须能够区分逻辑 Pass 和后端实际执行操作。

### 10.6 后端调试

Canvas2D：

- 绘制命令数量。
- State Change 次数。
- Path Cache 命中率。
- Draw Call 估算。

WebGL：

- Draw Call 数量。
- Program 切换。
- Buffer 更新。
- Texture 绑定。
- Framebuffer 切换。

WebGPU：

- Render Pass 数量。
- Compute Pass 数量。
- Pipeline 切换。
- Bind Group 更新。
- Command Buffer 提交。
- Buffer/Texture 资源统计。

不同后端的指标必须保留各自的真实语义。

不得将 WebGL Draw Call 和 WebGPU Render Pass 直接当作同一种操作比较。

---

## 11. 性能分析与瓶颈诊断

### 11.1 分析维度

性能分析应覆盖：

1. Runtime 执行。
2. Semantic Pipeline。
3. Scene Snapshot。
4. Render Graph 编译。
5. Render Graph 执行。
6. Backend Command。
7. GPU 执行。
8. Output Pipeline。
9. Readback 与 Export。
10. Resource Management。

### 11.2 CPU Bound

典型特征：

- CPU 帧处理耗时较高。
- GPU Timing 较低或不可用。
- Graph 编译占比较高。
- 大量对象创建或状态更新。
- 主线程长任务明显。

可能优化方向：

- 增量 Graph 构建。
- 缓存。
- 对象复用。
- Worker 计算。
- 减少不必要的状态变更。

### 11.3 GPU Bound

典型特征：

- GPU 执行耗时较高。
- CPU 提交时间相对较低。
- 高分辨率纹理或大量像素处理。
- Shader 或 Pass 工作量较大。

可能优化方向：

- 减少过度绘制。
- 优化 Shader。
- 降低中间纹理分辨率。
- 合并兼容 Pass。
- 降低不必要的采样和滤镜成本。

### 11.4 Memory Bound

典型特征：

- 资源分配频繁。
- Buffer/Texture 更新量大。
- 内存估算持续增长。
- GPU 资源压力明显。
- 资源恢复成本高。

可能优化方向：

- 资源池。
- 缓存复用。
- 生命周期优化。
- 纹理压缩或降采样。
- 减少中间附件。

### 11.5 Submission Bound

典型特征：

- CPU 后端命令构建与提交成本高。
- GPU 工作量相对较低。
- 大量小型绘制操作。
- 频繁状态切换。

可能优化方向：

- Batching。
- State Change Tracking。
- Command Reuse。
- Pass 合并。
- 减少冗余提交。

### 11.6 分析结论

系统可以根据指标生成瓶颈候选，但不得仅凭单个指标自动断言根因。

每个诊断建议应包含：

- 观察到的指标。
- 关联时间窗口。
- 相关 Renderer。
- 证据等级。
- 可能原因。
- 建议验证步骤。

---

## 12. 阈值与告警

### 12.1 Diagnostic Rule

```ts
interface DiagnosticRule {
  id: string;

  metricName: string;

  operator:
    | "gt"
    | "gte"
    | "lt"
    | "lte"
    | "eq";

  threshold: number;

  durationMs?: number;

  severity:
    | "info"
    | "warning"
    | "critical";

  cooldownMs?: number;
}
```

### 12.2 告警类型

- Frame Latency Warning。
- GPU Timing Unavailable。
- Resource Budget Warning。
- Repeated Frame Failure。
- Renderer Degraded。
- Device Lost。
- Output Export Failure。
- Excessive Readback。
- Long Task Warning。

### 12.3 默认阈值

阈值必须可配置，并区分目标帧率。

参考帧预算：

| 目标帧率 | 单帧预算 |
|---|---:|
| 30 FPS | 33.33 ms |
| 60 FPS | 16.67 ms |
| 90 FPS | 11.11 ms |
| 120 FPS | 8.33 ms |

这些值是理论帧预算，不代表实际设备一定能够达到。

告警应使用观察窗口和持续时间，避免因单帧抖动产生大量误报。

### 12.4 告警去重

相同规则在同一诊断窗口内应支持：

- 去重。
- 冷却时间。
- 次数聚合。
- 恢复事件。
- 告警级别升级。

不得在持续异常期间每帧重复产生相同告警。

---

## 13. Diagnostics API

### 13.1 公共接口

```ts
interface DiagnosticsAPI {
  startSession(
    config?: DiagnosticsConfig
  ): DiagnosticsSession;

  stopSession(
    sessionId: string
  ): Promise<void>;

  getSession(
    sessionId: string
  ): DiagnosticsSession | undefined;

  getRendererHealth(): RendererHealth;

  getPerformanceSnapshot():
    PerformanceSnapshot;

  getResourceSnapshot():
    ResourceSnapshot;

  getEvents(
    query?: DiagnosticQuery
  ): DiagnosticEvent[];

  exportDiagnostics(
    options?: DiagnosticsExportOptions
  ): Promise<Blob>;
}
```

### 13.2 配置接口

```ts
interface DiagnosticsConfig {
  level:
    | "off"
    | "basic"
    | "standard"
    | "detailed"
    | "verbose";

  metrics: boolean;
  tracing: boolean;
  resourceInspection: boolean;

  sampleRate: number;

  maxEvents: number;
  maxTraceSpans: number;

  retentionMs: number;
}
```

配置约束：

- sampleRate 必须位于合法范围。
- maxEvents 必须有上限。
- maxTraceSpans 必须有上限。
- retentionMs 必须受资源预算约束。
- 关闭诊断后必须停止相关采集。

### 13.3 查询接口

```ts
interface DiagnosticQuery {
  level?: string[];

  category?: string[];

  code?: string[];

  rendererId?: string;

  frameId?: string;

  traceId?: string;

  since?: number;
  until?: number;

  limit?: number;
}
```

查询接口必须支持限制返回数量，避免一次性生成过大的诊断结果。

---

## 14. Diagnostics Export

### 14.1 导出格式

V1.0 建议支持：

- JSON：结构化诊断数据。
- Markdown：可阅读性能报告。
- CSV：指标数据。

后续可以支持与外部 Trace 分析工具兼容的格式。

### 14.2 导出内容

可包含：

- Runtime Metadata。
- Renderer Metadata。
- Capability Report。
- Diagnostics Configuration。
- Diagnostic Events。
- Metrics。
- Trace。
- Resource Snapshot。
- Error Summary。
- Performance Summary。

### 14.3 脱敏要求

诊断数据不得默认包含：

- 用户敏感数据。
- 不必要的业务内容。
- 外部资源访问凭据。
- 完整 URL 查询参数中的敏感字段。
- 未经授权的场景内容。

导出前应允许过滤和脱敏。

### 14.4 数据规模

导出必须受大小限制。

对于大型 Trace 或长时间性能记录，应支持时间范围和数据类别筛选。

---

## 15. 诊断性能与资源治理

### 15.1 采集开销

诊断系统必须支持分级开销：

| 级别 | 采集范围 | 开销目标 |
|---|---|---|
| Off | 不采集 | 最低 |
| Basic | 关键事件与聚合指标 | 极低 |
| Standard | 阶段指标 | 低 |
| Detailed | Trace 与资源详情 | 中 |
| Verbose | 细粒度记录 | 较高 |

开销等级是设计目标，必须通过基准测试验证，不能作为未经测量的性能承诺。

### 15.2 缓冲区

诊断事件、Trace 和指标缓冲区必须有界。

达到容量上限时采用明确策略：

- Drop Oldest。
- Drop Newest。
- Aggregate。
- Stop Detailed Collection。

默认策略建议：

- 普通事件：Drop Oldest。
- 聚合指标：Aggregate。
- 详细 Trace：达到上限后停止详细采集并产生告警。

### 15.3 采样

支持：

- 固定比例采样。
- 按事件类型采样。
- 按 Renderer 采样。
- 按错误触发采样。
- 按性能阈值触发采样。

错误触发采样可保留异常发生前的有限环形缓冲数据。

### 15.4 生命周期

诊断资源必须遵循 Runtime 生命周期：

- Runtime 初始化时注册采集器。
- Diagnostics Session 启动时分配会话资源。
- Session 结束时释放会话资源。
- Runtime 销毁时停止全部采集器。
- Renderer 销毁后不得继续引用其有效运行资源。

---

## 16. 测试规范

### 16.1 单元测试

覆盖：

- MetricSample 创建。
- 指标聚合。
- 百分位计算。
- Trace 父子关系。
- Event 过滤。
- Session 状态转换。
- 阈值规则。
- 告警去重。
- 缓冲区上限。
- 采样策略。

### 16.2 集成测试

覆盖：

- Runtime 与 Diagnostics 集成。
- Renderer 与 Metrics Collector 集成。
- Frame Scheduler 与 Trace 集成。
- Render Graph Pass 指标。
- Resource Manager 快照。
- Output Pipeline 指标。
- Device Lost 事件。
- Renderer Recovery 事件。

### 16.3 后端测试

Canvas2D：

- 命令计数。
- API 调用耗时。
- 帧间隔。
- 资源统计。

WebGL：

- Draw Call 统计。
- Program 切换。
- Buffer/Texture 更新。
- Timer Query 可用性与结果读取。

WebGPU：

- Pass 统计。
- Pipeline 和 Bind Group 统计。
- Timestamp Query 能力。
- GPU 查询结果异步读取。

### 16.4 性能测试

至少验证：

1. Off 模式的诊断开销。
2. Basic 模式的诊断开销。
3. Standard 模式的诊断开销。
4. Detailed 模式的诊断开销。
5. 长时间采集的内存稳定性。
6. 高频事件下的缓冲区行为。
7. 大型 Trace 的导出性能。

### 16.5 可视化测试

覆盖：

- Debug Overlay 显示与隐藏。
- 面板独立开关。
- 更新频率限制。
- 诊断数据为空。
- Renderer 不可用。
- 数据采集暂停。
- 多 Renderer 切换。
- Runtime 销毁后的 Overlay 清理。

---

## 17. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| RDBG-001 | 存在统一 Diagnostics Facade | P0 |
| RDBG-002 | 诊断事件采用结构化模型 | P0 |
| RDBG-003 | 诊断会话具有明确生命周期 | P0 |
| RDBG-004 | 支持诊断级别控制 | P0 |
| RDBG-005 | 支持有界事件缓冲区 | P0 |
| RDBG-006 | 支持统一 MetricSample | P0 |
| RDBG-007 | Frame Metrics 具有明确时间语义 | P0 |
| RDBG-008 | CPU 与 GPU Timing 分离 | P0 |
| RDBG-009 | 不支持 GPU Timing 时明确报告不可用 | P0 |
| RDBG-010 | 支持 Trace ID 和 Span 关联 | P0 |
| RDBG-011 | Trace 能关联 Frame 和 Render Graph | P0 |
| RDBG-012 | 支持 Renderer Health 状态 | P0 |
| RDBG-013 | 支持 Resource Snapshot | P0 |
| RDBG-014 | 内存估算明确标记可信度 | P1 |
| RDBG-015 | 支持资源异常诊断 | P1 |
| RDBG-016 | 提供 Debug Overlay 基础能力 | P1 |
| RDBG-017 | 支持 Render Graph 可视化 | P1 |
| RDBG-018 | 支持后端专属性能指标 | P1 |
| RDBG-019 | 支持阈值与告警规则 | P1 |
| RDBG-020 | 支持诊断数据导出 | P1 |
| RDBG-021 | 导出支持脱敏和过滤 | P1 |
| RDBG-022 | 诊断缓冲区具有容量限制 | P0 |
| RDBG-023 | Runtime 销毁后停止全部诊断采集 | P0 |
| RDBG-024 | 诊断系统具备性能开销测试 | P0 |
| RDBG-025 | 支持性能回归分析的数据采集 | P1 |

---

## 18. 分阶段实施计划

### Phase 1：Diagnostics Foundation

交付内容：

- DiagnosticsSession。
- DiagnosticsConfig。
- DiagnosticEvent。
- MetricSample。
- Diagnostics Facade。
- 有界缓冲区。
- 基础事件查询。

验收目标：Runtime 和 Renderer 能够统一上报结构化诊断事件。

### Phase 2：Metrics and Trace

交付内容：

- Frame Metrics。
- CPU Profiling。
- TraceSpan。
- Trace Context。
- Render Graph Pass 关联。
- 基础聚合和百分位统计。

验收目标：能够分析一次渲染任务的完整执行路径。

### Phase 3：Backend Profiling

交付内容：

- Canvas2D 指标。
- WebGL GPU Timing 能力适配。
- WebGPU Timestamp Query 能力适配。
- Backend-specific Metrics。
- Renderer Health。

验收目标：能够识别后端差异，并明确 GPU Timing 的可用性。

### Phase 4：Resource Inspection and Debug UI

交付内容：

- ResourceSnapshot。
- Resource Inspector。
- FPS Panel。
- Frame Timing Panel。
- Render Graph Panel。
- Error Panel。
- Capability Panel。

验收目标：具备基本可视化诊断能力。

### Phase 5：Performance Governance

交付内容：

- 阈值告警。
- 性能报告。
- Diagnostics Export。
- 性能回归数据。
- 诊断开销基准。
- CI 性能质量门禁。

验收目标：诊断体系能够支撑持续性能治理。

---

## 19. 禁止事项

1. 禁止 Renderer 直接依赖 Debug UI。
2. 禁止把 CPU 提交时间标记为 GPU 执行时间。
3. 禁止将估算指标标记为精确测量。
4. 禁止将不同后端语义不同的指标直接合并比较。
5. 禁止诊断系统无限积累事件和 Trace。
6. 禁止每帧无条件执行 GPU 查询和 Readback。
7. 禁止诊断采集修改 Scene Snapshot。
8. 禁止将诊断日志作为程序化状态判断的唯一依据。
9. 禁止在 Runtime 销毁后继续保留有效采集任务。
10. 禁止在生产环境默认启用 Verbose 级别。
11. 禁止通过单一 FPS 指标判断全部性能问题。
12. 禁止在缺乏证据时自动判定性能瓶颈根因。
13. 禁止将浏览器内部资源估算冒充真实 GPU 内存使用量。
14. 禁止导出未经授权的敏感内容。
15. 禁止为了诊断而改变正式渲染结果。

---

## 20. 架构决策记录

### ADR-RDBG-001：统一诊断门面

**决策**：采用独立 Diagnostics Facade 管理 Renderer 诊断能力。

**理由**：统一 Runtime、Renderer、Render Graph 和 Resource Manager 的诊断入口。

### ADR-RDBG-002：CPU/GPU 时间分离

**决策**：CPU Timing 和 GPU Timing 使用不同指标及数据来源。

**理由**：避免将命令提交耗时误认为 GPU 实际执行耗时。

### ADR-RDBG-003：结构化 Trace

**决策**：采用 Trace ID、Span ID 和父子关系描述执行过程。

**理由**：支持从 Runtime Frame 到 Backend Pass 的完整问题定位。

### ADR-RDBG-004：诊断分级

**决策**：支持 Off、Basic、Standard、Detailed、Verbose 五级诊断。

**理由**：在生产运行开销与问题定位能力之间建立可控平衡。

### ADR-RDBG-005：可视化调试独立

**决策**：Debug Overlay 作为独立可选调试组件。

**理由**：避免调试 UI 进入核心渲染执行链路。

### ADR-RDBG-006：性能数据可信度

**决策**：每个 Timing 数据必须声明数据来源和可用性。

**理由**：防止不同浏览器和后端的性能数据被错误解释。

---

## 21. 冻结建议

建议将以下决策作为 Renderer 诊断体系的统一基线：

1. Diagnostics 与 Renderer 执行逻辑解耦。
2. 所有诊断事件采用结构化模型。
3. 所有指标具有明确名称、单位和时间语义。
4. CPU Timing 与 GPU Timing 严格分离。
5. Trace 贯通 Frame、Render Graph、Pass 和 Resource。
6. Renderer Health 统一使用标准状态。
7. Resource Inspector 提供可解释的资源统计。
8. Debug Overlay 不进入核心渲染执行链路。
9. 诊断采集必须有界、可采样、可关闭。
10. 性能分析结论必须能够追溯到实际采集证据。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 22. GAQ-04 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-04-01 | Renderer 抽象架构与统一接口规范 | 已生成 |
| GAQ-04-02 | Canvas2D Renderer 架构与实现规范 | 已生成 |
| GAQ-04-03 | WebGL Renderer 架构与实现规范 | 已生成 |
| GAQ-04-04 | WebGPU Renderer 架构与实现规范 | 已生成 |
| GAQ-04-05 | Renderer Selector 与后端选择规范 | 已生成 |
| GAQ-04-06 | Renderer Capability 与特性协商规范 | 待核对正文记录 |
| GAQ-04-07 | Renderer 资源管理与生命周期规范 | 已生成 |
| GAQ-04-08 | Renderer 执行调度与帧渲染规范 | 已生成 |
| GAQ-04-09 | Renderer 输出、色彩空间与像素一致性规范 | 已生成 |
| GAQ-04-10 | Renderer 诊断、性能分析与可视化调试规范 | 已生成 |

### 系列治理结论

GAQ-04 已覆盖 Renderer 的主要架构与工程治理领域：

- 抽象接口与后端实现。
- 后端选择与能力协商。
- 资源管理与生命周期。
- 帧执行与调度。
- 输出、色彩和像素一致性。
- 诊断、性能分析和可视化调试。

**GAQ-04-06 正文仍需在文档归档时核对，避免将目录规划误认为已完成的规范正文。**

建议 GAQ-04 系列在当前阶段结束，不继续无限扩展 Renderer 专项文档。后续出现具体实现问题时，通过 ADR 或专项缺陷规范增量处理。

下一系列为：

**GAQ-05：Worker 与并行计算治理**

建议下一篇：

**GAQ-05-01：Worker Execution Architecture 与 Task Model 规范**

重点建立 Worker Runtime、Task Model、Task Scheduler、Execution Context、消息协议、任务生命周期、取消与超时、错误恢复，以及主线程与 Worker 的职责边界。