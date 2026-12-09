# GAQ-06-01：性能治理总体架构与性能预算体系规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-01 |
| 规范名称 | 性能治理总体架构与性能预算体系规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-06 性能与资源管理 |
| 当前版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Runtime、Semantic Pipeline、Scene、Renderer、Worker、Resource Manager |
| 上游规范 | GAQ-00、GAQ-01～GAQ-05 |

---

## 1. 规范目标

本规范建立 Generative Geometric Art Engine 的统一性能治理架构和性能预算体系。

性能治理不应局限于减少单个函数执行时间，而应覆盖从用户输入到最终视觉输出的完整执行链路。

核心目标：

1. 建立统一的性能指标体系。
2. 建立 CPU、GPU、内存、Worker 和渲染帧的性能预算。
3. 建立端到端性能观测与瓶颈定位机制。
4. 建立性能预算分配、消耗、告警和降级机制。
5. 建立不同 Renderer 之间可比较的性能评价模型。
6. 建立不同场景复杂度下的性能目标。
7. 建立静态性能分析、运行时分析和基准测试体系。
8. 为 Adaptive Quality、Renderer Selector 和 Task Scheduler 提供性能数据。
9. 避免局部优化破坏系统整体稳定性。
10. 建立可验证、可追踪、可持续改进的性能治理机制。

核心原则：

**性能必须可测量、可预算、可解释、可控制、可验证。**

## 2. 性能治理范围

### 2.1 性能治理对象

| 对象 | 重点 |
|---|---|
| Runtime | 初始化、状态更新、执行协调 |
| Semantic Pipeline | 六层语义计算、依赖调度 |
| Geometry | 几何生成与计算 |
| Pattern | 图案生成与组合 |
| Layout | 空间布局与约束求解 |
| Motion | 时间驱动与动画更新 |
| Color | 色彩计算与插值 |
| Material | 材质解析与资源准备 |
| Scene | 场景构建、变更和快照 |
| Render Graph | Pass 数量、依赖和执行成本 |
| Renderer | CPU 提交、GPU 执行、输出 |
| Worker | 并行任务和消息传输 |
| Resource Manager | 内存、缓存和资源生命周期 |

### 2.2 性能治理维度

本规范统一划分为七个维度：

1. Latency：执行延迟。
2. Throughput：处理吞吐量。
3. Frame Performance：帧性能。
4. Memory Efficiency：内存效率。
5. CPU Efficiency：CPU 使用效率。
6. GPU Efficiency：GPU 使用效率。
7. Stability：长时间运行稳定性。

### 2.3 非目标

本规范不负责：

- 定义具体 GPU Shader 优化算法。
- 定义某一种几何算法的复杂度实现。
- 强制所有设备达到相同帧率。
- 将某个浏览器的性能数据视为所有设备的统一标准。
- 将 CPU 时间等同于 GPU 执行时间。
- 将估算内存等同于精确物理内存占用。
- 通过牺牲视觉正确性换取未经授权的性能提升。

## 3. 性能治理架构

### 3.1 总体架构

性能治理采用分层架构：

```mermaid
flowchart TB
    A["Performance Policy"]
    B["Performance Budget Manager"]
    C["Performance Monitor"]
    D["Performance Profiler"]
    E["Performance Analyzer"]
    F["Optimization Controller"]
    G["Adaptive Quality Controller"]
    H["Runtime / Pipeline"]
    I["Scene / Render Graph"]
    J["Renderer / Worker / Resources"]

    A --> B
    C --> B
    D --> E
    C --> E
    E --> F
    B --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> C
```

### 3.2 核心模块

| 模块 | 职责 |
|---|---|
| Performance Policy | 定义性能目标和治理策略 |
| Performance Budget Manager | 管理性能预算 |
| Performance Monitor | 收集运行时性能指标 |
| Performance Profiler | 采集细粒度执行信息 |
| Performance Analyzer | 分析瓶颈和趋势 |
| Optimization Controller | 管理优化策略 |
| Adaptive Quality Controller | 根据性能状态调整质量 |
| Performance Reporter | 输出性能报告 |

### 3.3 模块边界

Performance Monitor 负责采集，不负责决定优化策略。

Performance Analyzer 负责分析，不直接修改 Runtime 状态。

Performance Budget Manager 负责预算约束，不负责执行算法。

Optimization Controller 负责协调优化动作。

Adaptive Quality Controller 负责质量调整，但必须遵守视觉质量下限和用户配置。

## 4. 性能指标体系

### 4.1 指标分类

性能指标分为：

- Duration Metrics。
- Rate Metrics。
- Size Metrics。
- Count Metrics。
- Ratio Metrics。
- Distribution Metrics。
- State Metrics。

### 4.2 核心指标

| 指标 | 说明 | 单位 |
|---|---|---|
| Runtime Initialization Duration | Runtime 初始化时间 | ms |
| Pipeline Execution Duration | Pipeline 总执行时间 | ms |
| Layer Execution Duration | 单层语义计算时间 | ms |
| Scene Update Duration | Scene 更新耗时 | ms |
| Render Graph Build Duration | Render Graph 构建时间 | ms |
| Render Graph Execution Duration | Graph 执行耗时 | ms |
| CPU Frame Duration | CPU 帧处理时间 | ms |
| GPU Execution Duration | GPU 执行时间 | ms |
| Frame Interval | 帧间隔 | ms |
| Frame Throughput | 帧处理速率 | FPS |
| Worker Queue Wait | Worker 排队时间 | ms |
| Worker Execution Duration | Worker 执行时间 | ms |
| Transfer Duration | 数据传输耗时 | ms |
| Transfer Bytes | 传输数据量 | bytes |
| Resource Memory Estimated | 估算资源内存 | bytes |
| Resource Count | 资源数量 | count |
| Cache Hit Ratio | 缓存命中率 | % |
| Dropped Frame Ratio | 丢帧比例 | % |
| Task Failure Ratio | 任务失败比例 | % |

### 4.3 指标命名

统一采用：

`gaq.<domain>.<metric>`

示例：

```text
gaq.runtime.initialization.duration
gaq.pipeline.execution.duration
gaq.pipeline.layer.geometry.duration
gaq.scene.update.duration
gaq.renderer.frame.cpu_duration
gaq.renderer.frame.gpu_duration
gaq.worker.queue.wait_duration
gaq.worker.transfer.bytes
gaq.resource.memory.estimated
gaq.resource.cache.hit_ratio
```

指标名称必须稳定，不能随内部类名或目录结构变化。

### 4.4 指标标签

允许的通用标签：

- runtimeId
- rendererType
- workerType
- executionMode
- layerType
- taskType
- qualityLevel
- deviceProfile
- sceneComplexityClass

禁止将高基数标识符无约束地作为全局指标标签。

例如，完整 Resource ID、Task ID 和每个 Scene Node ID 应主要用于追踪和诊断，而不是无限创建指标时间序列。

## 5. 性能时间模型

### 5.1 时间来源

性能计时优先采用浏览器高精度时间 API，例如 `performance.now()`。

必须使用单调时钟测量持续时间，不能使用系统日历时间计算执行耗时。

### 5.2 时间分类

| 时间类型 | 说明 |
|---|---|
| Wall Clock Time | 实际经过时间 |
| CPU Execution Time | CPU 代码执行时间 |
| Queue Wait Time | 任务等待时间 |
| Transfer Time | 传输耗时 |
| GPU Execution Time | GPU 命令执行时间 |
| Presentation Time | 输出呈现时间 |
| Simulation Time | 模拟时间 |
| Animation Time | 动画时间 |

这些时间不能简单相加或相互替代。

### 5.3 CPU 与 GPU 时间

CPU 提交命令的耗时不等于 GPU 执行耗时。

GPU 时间应通过后端支持的计时机制获取：

- WebGL：在支持时使用 GPU Timer Query 扩展。
- WebGPU：在设备支持并允许时使用 Timestamp Query。
- 不支持时记录为 Unknown 或 Unavailable。

不得将 CPU 侧命令提交时间伪装成 GPU 执行时间。

### 5.4 帧时间模型

每帧至少记录：

- Frame Requested At。
- Frame Queued At。
- Frame Started At。
- CPU Preparation Completed At。
- Backend Submitted At。
- GPU Completed At（可选）。
- Presentation Completed At（可选）。

这些时间点可以构建不同阶段的耗时，但不能假设所有阶段都能在每帧获得准确测量。

## 6. 性能预算模型

### 6.1 预算定义

性能预算是系统为某一执行范围设置的资源消耗上限或目标。

预算必须明确：

- 预算对象。
- 预算维度。
- 预算值。
- 预算单位。
- 统计窗口。
- 优先级。
- 超限处理策略。
- 预算来源。

### 6.2 PerformanceBudget

```ts
interface PerformanceBudget {
  budgetId: string;

  scope:
    | "runtime"
    | "pipeline"
    | "layer"
    | "scene"
    | "frame"
    | "renderer"
    | "worker"
    | "resource";

  metric: string;

  target?: number;
  warningThreshold?: number;
  hardLimit?: number;

  unit: string;

  window?: {
    type: "single" | "rolling" | "percentile";
    durationMs?: number;
    percentile?: number;
  };

  priority:
    | "critical"
    | "high"
    | "normal"
    | "low";

  action:
    | "observe"
    | "warn"
    | "degrade"
    | "reject"
    | "cancel";
}
```

### 6.3 预算类型

| 类型 | 说明 |
|---|---|
| Target Budget | 期望达到的目标 |
| Warning Budget | 触发性能告警 |
| Hard Budget | 不应突破的限制 |
| Adaptive Budget | 随设备和场景调整 |
| Resource Budget | 内存或资源数量限制 |

Target Budget 与 Hard Budget 必须分离。

不能因为某次执行超过目标值，就直接判定为不可接受错误。

### 6.4 预算继承

预算可以从 Runtime 向下分配：

```text
Runtime Budget
   |
   +-- Pipeline Budget
   |      |
   |      +-- Layer Budget
   |
   +-- Frame Budget
   |      |
   |      +-- Render Graph Budget
   |      +-- Renderer Budget
   |
   +-- Worker Budget
   |
   +-- Resource Budget
```

子预算不能突破其父预算。

但父预算与子预算不能通过简单求和覆盖全部情况，因为部分任务存在并行执行和时间重叠。

预算分配必须区分：

- Exclusive Cost。
- Concurrent Cost。
- Shared Cost。
- Estimated Cost。

### 6.5 预算超限

预算超限处理分为：

1. Observe：记录。
2. Warn：告警。
3. Degrade：降低质量或调整策略。
4. Reject：拒绝新任务或资源申请。
5. Cancel：取消允许取消的任务。

动作必须根据预算类型和任务契约决定。

不得对不可取消的 GPU 已提交命令假定能够强制撤销。

## 7. 帧性能预算

### 7.1 帧预算目标

常见目标帧率对应的理论帧间隔：

| 目标帧率 | 帧间隔 |
|---|---:|
| 30 FPS | 33.33 ms |
| 60 FPS | 16.67 ms |
| 90 FPS | 11.11 ms |
| 120 FPS | 8.33 ms |
| 144 FPS | 6.94 ms |

这些是数学目标，不代表浏览器实际呈现一定达到对应频率。

### 7.2 帧预算分配

以 60 FPS 为目标的示例预算：

| 阶段 | 参考预算 |
|---|---:|
| Input & Runtime Update | 2.0 ms |
| Semantic / Scene Update | 3.0 ms |
| Render Graph Preparation | 2.0 ms |
| Renderer Submission | 4.0 ms |
| Other Overhead | 1.0 ms |
| Remaining Margin | 4.67 ms |
| 合计 | 16.67 ms |

该表是初始规划示例，不是所有设备的强制指标。

实际预算必须根据场景复杂度、设备能力和执行模式调整。

### 7.3 帧时间统计

至少统计：

- Average Frame Interval。
- P50 Frame Interval。
- P95 Frame Interval。
- P99 Frame Interval。
- Dropped Frame Ratio。
- Long Frame Count。

不能只使用平均 FPS 判断渲染流畅性。

### 7.4 帧预算策略

当帧预算持续超限时：

- 优先识别瓶颈阶段。
- 减少无效重算。
- 合并重复更新。
- 降低非关键视觉效果成本。
- 调整 Worker 并发。
- 减少不必要的 GPU/CPU 同步。
- 使用合理的缓存和增量执行。

不得默认通过降低所有视觉质量解决性能问题。

## 8. 场景复杂度模型

### 8.1 设计目标

不同 Scene 的性能成本差异很大。

必须建立场景复杂度描述，支持：

- 性能预算预估。
- Renderer 选择。
- Worker 调度。
- Adaptive Quality。
- 基准测试分类。

### 8.2 Scene Complexity Profile

```ts
interface SceneComplexityProfile {
  nodeCount: number;

  geometryCount: number;
  vertexCount: number;
  indexCount: number;

  pathCommandCount: number;

  patternInstanceCount: number;

  materialCount: number;
  textureCount: number;

  animatedNodeCount: number;

  renderPassCount: number;

  estimatedDrawCallCount: number;

  estimatedResourceBytes: number;
}
```

字段可以根据实际数据缺省。

估算值必须标记为 Estimated，不能伪装为运行时精确统计。

### 8.3 复杂度等级

| 等级 | 说明 |
|---|---|
| C0 | 极低复杂度 |
| C1 | 低复杂度 |
| C2 | 中等复杂度 |
| C3 | 高复杂度 |
| C4 | 极高复杂度 |
| C5 | 压力测试级别 |

复杂度分类阈值由基准场景和设备能力决定，不应使用单一节点数量作为唯一标准。

### 8.4 复杂度预测

初期采用规则型估算模型。

后续可根据基准测试数据建立统计模型。

禁止在没有实际数据的情况下宣称具有准确的 AI 性能预测能力。

## 9. CPU 性能治理

### 9.1 治理重点

- 减少重复计算。
- 降低对象分配和垃圾回收压力。
- 优化热点循环。
- 避免无效对象转换。
- 减少过度序列化。
- 降低不必要的事件传播。
- 避免同步阻塞。
- 控制任务切换成本。

### 9.2 热点识别

必须区分：

- 高频小任务。
- 低频大任务。
- 长时间同步任务。
- 高频对象分配。
- 大规模数据遍历。
- 递归和复杂度异常任务。

### 9.3 CPU 预算

CPU 预算可以按以下维度管理：

- Runtime。
- Pipeline。
- Layer。
- Scene。
- Frame。
- Worker。
- Task Type。

CPU 时间采集能力受浏览器限制。

无法准确获取单个 Worker CPU 时间时，应记录任务墙钟耗时，并明确标记其测量语义。

## 10. GPU 性能治理

### 10.1 治理重点

- Draw Call 数量。
- Render Pass 数量。
- Shader Complexity。
- Buffer Upload。
- Texture Upload。
- GPU Memory。
- Pipeline Switch。
- State Change。
- Render Target Switching。
- GPU Synchronization。

### 10.2 GPU 预算

GPU 预算包括：

- GPU Execution Duration。
- GPU Resource Bytes Estimated。
- Texture Count。
- Buffer Count。
- Render Target Count。
- Draw Call Count。
- Pass Count。

### 10.3 GPU 同步约束

不得在每帧无条件等待 GPU 完成。

不得在性能采样路径中引入不必要的 Readback。

GPU Query 应采用异步读取和合理的采样策略。

### 10.4 后端差异

Canvas2D、WebGL 和 WebGPU 的性能指标存在不同的可观测能力。

性能报告必须标明：

- Renderer Type。
- Backend Version。
- Measurement Method。
- Metric Availability。
- Measurement Reliability。

不能直接将不同后端不等价的指标进行排名。

## 11. Worker 性能治理

### 11.1 核心指标

- Worker Initialization Duration。
- Task Queue Wait Duration。
- Task Execution Duration。
- Message Transfer Duration。
- Transfer Bytes。
- Worker Utilization。
- Task Failure Ratio。
- Cancellation Latency。
- Worker Restart Count。

### 11.2 Worker 利用率

Worker Utilization 是指定统计窗口内 Worker 处于执行状态的时间比例估算。

不能直接将任务数量等同于 CPU 利用率。

### 11.3 并发成本

增加 Worker 数量可能增加：

- 内存消耗。
- 任务调度成本。
- 消息传输成本。
- 数据复制成本。
- 浏览器线程竞争。
- GPU 资源竞争。

因此，Worker 并发度必须由 Task Scheduler 和 Performance Budget Manager 联合约束。

### 11.4 任务调度优化

优先考虑：

- 任务批处理。
- 数据局部性。
- Worker Affinity。
- 避免小任务过度并行。
- 减少重复传输。
- 有界队列。
- 背压。
- 任务优先级。

## 12. 内存性能治理

### 12.1 内存分类

| 类别 | 内容 |
|---|---|
| Runtime Memory | Runtime 内部对象 |
| Scene Memory | Scene Graph 和 Snapshot |
| CPU Buffer Memory | ArrayBuffer、TypedArray |
| Image Memory | ImageBitmap、图像数据 |
| Worker Memory | Worker 内部数据 |
| Renderer Memory | Renderer 缓存和中间资源 |
| GPU Memory | Buffer、Texture、Render Target |
| Cache Memory | 可复用缓存 |

### 12.2 内存指标

- Estimated Memory Bytes。
- Measured Memory Bytes（可用时）。
- Resource Count。
- Allocation Count。
- Release Count。
- Cache Size。
- Cache Hit Ratio。
- Pinned Resource Count。
- Pending Release Count。
- Memory Growth Rate。

### 12.3 内存状态

```ts
type MemoryPressureLevel =
  | "normal"
  | "elevated"
  | "high"
  | "critical";
```

### 12.4 内存压力响应

| 状态 | 建议策略 |
|---|---|
| Normal | 正常执行 |
| Elevated | 淘汰低价值缓存 |
| High | 减少临时分配和并发 |
| Critical | 拒绝非必要任务，释放可释放资源 |

浏览器没有跨平台统一的精确 GPU 内存查询能力。

因此，内存预算系统必须支持估算值和未知值。

## 13. 性能监控与采样

### 13.1 监控模式

- Continuous Monitoring。
- On-demand Profiling。
- Sampling Profiling。
- Benchmark Mode。
- Diagnostic Mode。

### 13.2 采样原则

持续监控应尽可能轻量。

细粒度性能分析只在需要时启用。

性能采样不得明显改变被测对象的运行行为。

### 13.3 采样策略

允许配置：

- Sampling Interval。
- Sampling Rate。
- Max Sample Count。
- Max Buffer Size。
- Max Trace Duration。
- Metric Retention。

高频事件应使用聚合统计，避免每帧创建大量诊断对象。

### 13.4 性能开销

系统必须评估自身监控开销。

性能报告应明确：

- Profiling Enabled。
- Sampling Rate。
- Instrumentation Overhead。
- Measurement Confidence。

## 14. Performance Budget Manager

### 14.1 核心职责

- 注册预算。
- 查询预算。
- 更新预算。
- 记录预算消耗。
- 计算预算余量。
- 检测预算超限。
- 触发预算策略。
- 输出预算报告。

### 14.2 预算状态

```ts
type BudgetStatus =
  | "normal"
  | "warning"
  | "exceeded"
  | "critical"
  | "unknown";
```

### 14.3 Budget Snapshot

```ts
interface PerformanceBudgetSnapshot {
  budgetId: string;

  metric: string;

  target?: number;
  warningThreshold?: number;
  hardLimit?: number;

  currentValue?: number;

  remaining?: number;

  status: BudgetStatus;

  measuredAt: number;
}
```

### 14.4 预算一致性

- 所有预算更新必须具有明确来源。
- 子预算不能无条件覆盖父预算。
- 并发任务必须避免重复计算共享成本。
- 不可测量指标不得默认为零。
- 预算状态必须支持 Unknown。

## 15. Performance Analyzer

### 15.1 分析范围

- 热点定位。
- 阶段耗时分析。
- 帧时间分布。
- CPU/GPU 瓶颈识别。
- Worker 调度成本分析。
- 内存增长趋势。
- 缓存有效性。
- 性能回归检测。

### 15.2 瓶颈分类

```ts
type PerformanceBottleneck =
  | "cpu-bound"
  | "gpu-bound"
  | "memory-bound"
  | "transfer-bound"
  | "scheduler-bound"
  | "render-bound"
  | "unknown";
```

### 15.3 瓶颈判断

瓶颈分类必须基于多项指标和观测证据。

不能因为 GPU 执行时间较长就忽略 CPU 提交和资源上传成本。

不能因为 Worker 利用率较高就直接推断并行效率高。

### 15.4 分析输出

每份分析结果至少包含：

- Bottleneck Category。
- Evidence。
- Measurement Window。
- Confidence。
- Affected Components。
- Recommended Action。
- Expected Trade-off。

## 16. Adaptive Quality 集成

### 16.1 目标

Adaptive Quality 根据设备能力、场景复杂度和实时性能状态调整非关键视觉质量。

### 16.2 可调整参数

- Supersampling Level。
- Shadow Quality。
- Blur Quality。
- Particle Density。
- Texture Resolution。
- Geometry Detail。
- Antialiasing Level。
- Non-critical Effect Quality。

### 16.3 不可随意调整的参数

- 用户明确要求的输出尺寸。
- 几何语义正确性。
- 场景结构正确性。
- 关键视觉元素。
- 必须保持的品牌色彩。
- 用户锁定的质量设置。

### 16.4 调整机制

```text
Performance Monitoring
        |
        v
Budget Evaluation
        |
        v
Quality Adjustment Proposal
        |
        v
Policy Validation
        |
        v
Runtime Configuration Update
        |
        v
Performance Re-evaluation
```

调整必须有边界、冷却时间和恢复机制，避免频繁来回切换。

## 17. 基准测试体系

### 17.1 基准测试类别

- Runtime Initialization Benchmark。
- Semantic Pipeline Benchmark。
- Scene Update Benchmark。
- Geometry Benchmark。
- Pattern Benchmark。
- Layout Benchmark。
- Motion Benchmark。
- Color Benchmark。
- Material Benchmark。
- Renderer Benchmark。
- Worker Benchmark。
- Memory Benchmark。
- End-to-End Benchmark。

### 17.2 基准场景

应建立固定场景集合：

| 场景 | 目标 |
|---|---|
| B0 | 最小运行场景 |
| B1 | 常规几何场景 |
| B2 | 高密度图案场景 |
| B3 | 复杂空间布局 |
| B4 | 动态动画场景 |
| B5 | 高材质复杂度场景 |
| B6 | 大型综合场景 |
| B7 | 长时间运行场景 |
| B8 | 内存压力场景 |
| B9 | Worker 并发压力场景 |

### 17.3 基准结果

每次基准测试应记录：

- Package Version。
- Commit。
- Browser。
- Browser Version。
- Operating System。
- CPU Profile（可获得时）。
- GPU Profile（可获得时）。
- Renderer Type。
- Scene Complexity。
- Execution Mode。
- Measurement Method。
- Warm-up Count。
- Sample Count。
- P50/P95/P99。
- Memory Estimate。
- Test Result。

### 17.4 基准测试原则

- 固定输入。
- 固定随机种子。
- 区分冷启动和热运行。
- 进行预热。
- 采用多次采样。
- 报告分布而非单次最佳值。
- 记录测试环境差异。
- 对异常值采用明确处理规则。

## 18. 性能回归治理

### 18.1 回归类型

- Latency Regression。
- Throughput Regression。
- Frame Regression。
- Memory Regression。
- Transfer Regression。
- Initialization Regression。
- Stability Regression。

### 18.2 回归判断

性能回归阈值应基于稳定基准数据确定。

不得使用单次运行结果直接判定回归。

### 18.3 CI 性能门禁

建议分为：

- P0：关键性能正确性和资源上限。
- P1：主要基准场景性能回归。
- P2：设备矩阵和长期稳定性。
- P3：专项性能分析。

### 18.4 回归报告

必须记录：

- Baseline。
- Current Result。
- Difference。
- Relative Change。
- Environment Difference。
- Statistical Confidence。
- Regression Severity。

## 19. 公共接口建议

### 19.1 PerformanceMonitor

```ts
interface PerformanceMonitor {
  startSession(
    options?: PerformanceSessionOptions
  ): PerformanceSession;

  recordMetric(
    metric: PerformanceMetric
  ): void;

  getSnapshot(): PerformanceSnapshot;

  stopSession(
    sessionId: string
  ): Promise<PerformanceReport>;
}
```

### 19.2 PerformanceMetric

```ts
interface PerformanceMetric {
  name: string;

  value: number;

  unit: string;

  timestamp: number;

  source: string;

  measurement:
    | "measured"
    | "estimated"
    | "derived";

  tags?: Record<string, string>;
}
```

### 19.3 PerformanceBudgetManager

```ts
interface PerformanceBudgetManager {
  register(
    budget: PerformanceBudget
  ): void;

  update(
    budgetId: string,
    budget: Partial<PerformanceBudget>
  ): void;

  evaluate(
    budgetId: string
  ): PerformanceBudgetSnapshot;

  evaluateAll(): PerformanceBudgetSnapshot[];

  getSnapshot(): PerformanceBudgetSnapshot[];
}
```

### 19.4 PerformanceAnalyzer

```ts
interface PerformanceAnalyzer {
  analyze(
    snapshot: PerformanceSnapshot
  ): Promise<PerformanceAnalysis>;

  detectRegressions(
    baseline: PerformanceReport,
    current: PerformanceReport
  ): PerformanceRegression[];
}
```

以上为架构级契约，具体实现可以按 Monitor、Budget、Profiler、Analyzer 分包。

## 20. 测试规范

### 20.1 指标正确性

- 时间单位正确。
- 单调时间测量。
- CPU/GPU 时间语义分离。
- Unknown 指标正确表达。
- P50/P95/P99 统计正确。
- 高基数标签限制有效。

### 20.2 预算正确性

- 预算注册和更新。
- 预算继承。
- 预算超限。
- 预算状态转换。
- 并发任务预算。
- 未知指标处理。
- 超限策略触发。
- 预算恢复。

### 20.3 性能监控开销

- 关闭监控时的开销。
- 基础监控开销。
- 高采样率开销。
- 长时间采样内存增长。
- 高频指标聚合。

### 20.4 回归测试

- 固定基准场景。
- 固定随机种子。
- 多次采样。
- 不同 Renderer。
- 不同执行模式。
- 不同浏览器环境。
- 内存增长测试。

## 21. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| PGOV-001 | 建立统一性能治理架构 | P0 |
| PGOV-002 | 性能指标具有统一命名规范 | P0 |
| PGOV-003 | CPU、GPU 和 Wall Clock 时间语义分离 | P0 |
| PGOV-004 | 性能指标支持 measured/estimated/derived | P0 |
| PGOV-005 | 性能预算支持 Target/Warning/Hard Limit | P0 |
| PGOV-006 | 性能预算具有明确作用域 | P0 |
| PGOV-007 | 子预算不能无条件突破父预算 | P0 |
| PGOV-008 | 并行执行成本不会重复计入预算 | P1 |
| PGOV-009 | 帧性能支持 P50/P95/P99 | P0 |
| PGOV-010 | 帧预算支持不同目标帧率 | P0 |
| PGOV-011 | Scene Complexity Profile 可生成 | P1 |
| PGOV-012 | CPU 性能具有分层指标 | P0 |
| PGOV-013 | GPU 时间不使用 CPU 提交时间替代 | P0 |
| PGOV-014 | GPU 不支持计时查询时正确表达 Unknown | P0 |
| PGOV-015 | Worker 调度和传输成本可测量 | P0 |
| PGOV-016 | 内存预算支持估算和未知状态 | P0 |
| PGOV-017 | Memory Pressure 支持分级响应 | P1 |
| PGOV-018 | 性能监控支持采样 | P0 |
| PGOV-019 | 监控自身开销可以评估 | P1 |
| PGOV-020 | Performance Analyzer 能输出瓶颈证据 | P1 |
| PGOV-021 | Adaptive Quality 受到视觉质量约束 | P0 |
| PGOV-022 | 建立固定基准场景 | P0 |
| PGOV-023 | 基准测试记录完整环境信息 | P0 |
| PGOV-024 | 性能回归支持统计分析 | P1 |
| PGOV-025 | CI 性能门禁支持分级 | P1 |
| PGOV-026 | 长时间运行内存稳定性可验证 | P0 |
| PGOV-027 | 不同 Renderer 的指标具有可比性说明 | P0 |
| PGOV-028 | 性能报告能够追踪 Package 和 Commit | P0 |
| PGOV-029 | 预算超限动作具有明确策略 | P0 |
| PGOV-030 | 性能治理不以牺牲语义正确性为代价 | P0 |

## 22. 分阶段实施计划

### Phase 1：性能指标基础

- PerformanceMetric。
- PerformanceMonitor。
- Runtime 指标。
- Pipeline 指标。
- Frame 指标。
- 基础 Performance Snapshot。

交付目标：建立统一的性能数据入口。

### Phase 2：性能预算

- PerformanceBudget。
- Budget Manager。
- Frame Budget。
- Runtime Budget。
- Worker Budget。
- Resource Budget。
- Budget Evaluation。

交付目标：使性能从被动观测进入预算治理。

### Phase 3：性能分析

- Performance Profiler。
- Performance Analyzer。
- CPU/GPU 指标。
- Worker 调度分析。
- Scene Complexity Profile。
- Bottleneck Detection。

交付目标：建立瓶颈定位能力。

### Phase 4：质量自适应

- Adaptive Quality Controller。
- Quality Policy。
- Performance Feedback。
- Quality Floor。
- Hysteresis。
- Runtime Configuration Integration。

交付目标：实现受控的性能与视觉质量平衡。

### Phase 5：基准与回归

- Benchmark Scene Suite。
- Benchmark Runner。
- Performance Report。
- Regression Detection。
- CI Performance Gate。
- Long-running Stability Test。

交付目标：建立可持续性能质量门禁。

## 23. 禁止事项

1. 禁止仅用平均 FPS 评价渲染流畅性。
2. 禁止将 CPU 提交时间当成 GPU 执行时间。
3. 禁止将估算内存当成精确物理内存。
4. 禁止将未知指标默认设置为零。
5. 禁止只使用单次基准结果判断性能。
6. 禁止在不同设备之间直接比较未经归一化的原始耗时。
7. 禁止将所有预算超限都处理为任务失败。
8. 禁止让性能监控自身产生明显的持续内存增长。
9. 禁止将 Worker 数量直接当成 CPU 利用率。
10. 禁止通过频繁质量切换掩盖性能瓶颈。
11. 禁止 Adaptive Quality 修改用户锁定的视觉属性。
12. 禁止以性能优化为由破坏六层语义正确性。
13. 禁止忽略长时间运行稳定性。
14. 禁止在缺少测量证据时宣称性能优化有效。

## 24. 架构决策记录

### ADR-PGOV-001：采用统一性能指标体系

决策：所有核心模块使用统一指标命名、单位和测量语义。

理由：消除模块间性能数据不可比较的问题。

### ADR-PGOV-002：采用分层性能预算

决策：Runtime、Pipeline、Frame、Worker、Renderer 和 Resource 分别管理预算。

理由：让性能约束能够映射到实际架构边界。

### ADR-PGOV-003：区分测量值和估算值

决策：所有性能指标必须标明测量来源。

理由：避免浏览器平台限制造成虚假精确性。

### ADR-PGOV-004：帧性能采用分布统计

决策：P50/P95/P99 与丢帧率作为主要帧性能评价指标。

理由：平均值无法充分反映卡顿和长尾延迟。

### ADR-PGOV-005：Adaptive Quality 采用受约束策略

决策：性能优化不能自动突破用户设定的视觉质量边界。

理由：避免以牺牲产品核心价值换取表面帧率。

### ADR-PGOV-006：性能回归采用基准场景

决策：以固定输入、固定环境描述和统计结果建立回归门禁。

理由：提高性能优化结论的可重复性。

### ADR-PGOV-007：GPU 时间独立测量

决策：GPU 时间采用后端原生计时能力，不可用时明确标记。

理由：避免混淆 CPU 与 GPU 瓶颈。

## 25. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-00-01 | 总体架构与质量治理基线 |
| GAQ-01-01 | Runtime 架构 |
| GAQ-01-02 | Semantic Pipeline 执行模型 |
| GAQ-01-03 | Runtime 生命周期 |
| GAQ-01-05 | Runtime 事件与可观测性 |
| GAQ-02 | 六层语义计算 |
| GAQ-03 | Scene 与 Render Graph |
| GAQ-04 | Renderer 架构与执行 |
| GAQ-05 | Worker 与并行计算 |
| GAQ-06-02 | 性能监控、指标采集与 Profiling |
| GAQ-06-03 | CPU 性能优化与计算效率治理 |
| GAQ-06-04 | GPU 性能优化与渲染效率治理 |
| GAQ-06-05 | 内存管理、缓存与资源回收治理 |

本规范负责定义性能治理总架构、指标体系和预算模型。后续子规范负责具体实现。

## 26. 冻结建议

建议冻结以下架构原则：

1. 性能治理覆盖完整执行链路。
2. 性能指标统一命名和测量语义。
3. CPU、GPU、Wall Clock 时间分离。
4. 性能预算采用分层结构。
5. 性能指标区分测量值、估算值和派生值。
6. 帧性能采用分布统计。
7. Scene Complexity Profile 作为预算和调度输入。
8. Worker、Renderer 和 Resource 纳入统一性能治理。
9. Adaptive Quality 必须受视觉质量下限约束。
10. 性能回归必须基于可重复基准场景。

当前状态：V1.0 / Proposed，尚未冻结。

---

**文档结束**