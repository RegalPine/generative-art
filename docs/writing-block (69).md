# GAQ-09-08：性能基准、压力测试与稳定性验证规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-08 |
| 规范名称 | 性能基准、压力测试与稳定性验证规范 |
| 所属系列 | GAQ-09 测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-06-01～06-06、GAQ-09-01 |
| 关联规范 | GAQ-04、GAQ-05、GAQ-08、GAQ-09-02～09-07 |

---

## 1. 规范目标

### 1.1 建设目标

建立覆盖引擎核心执行链路的性能基准、压力测试和长期稳定性验证体系，使性能质量具备：

1. **可测量性**：关键执行阶段具有明确的性能指标和测量边界。
2. **可复现性**：相同测试场景能够在受控环境下重复执行。
3. **可比较性**：不同版本、Renderer 和执行策略能够在相同条件下比较。
4. **可解释性**：性能变化能够关联到具体执行阶段、资源消耗和系统行为。
5. **可追踪性**：每项性能结论都能够关联测试场景、代码版本、运行环境和测试证据。
6. **可治理性**：性能回归能够进入持续集成和发布质量门禁。

### 1.2 核心问题

本规范重点解决：

- Runtime 初始化和首次渲染是否存在明显性能瓶颈。
- Semantic Pipeline 是否能够在目标预算内完成计算。
- Scene、Render Graph 和 Renderer 的执行成本如何分布。
- Canvas2D、WebGL、WebGPU 在相同场景下的性能表现如何。
- Worker 是否真正降低主线程负载。
- 大规模场景是否出现吞吐下降、队列积压或资源耗尽。
- 长时间运行是否存在内存增长、资源泄漏和性能退化。
- Adaptive Quality 是否能够有效响应性能压力。
- 代码变更是否引入可重复验证的性能回归。

### 1.3 非目标

本规范不负责：

- 定义性能预算数值及其产品级目标，参见 GAQ-06-01。
- 定义 CPU 算法优化方案，参见 GAQ-06-03。
- 定义 GPU 优化方案，参见 GAQ-06-04。
- 定义资源回收和缓存算法，参见 GAQ-06-05。
- 定义 Adaptive Quality 控制算法，参见 GAQ-06-06。
- 替代单元测试、集成测试和视觉回归测试。
- 将单台设备的测试结果视为所有设备的性能结论。

---

## 2. 性能质量治理边界

### 2.1 GAQ-06 与 GAQ-09 的职责划分

| 规范 | 核心职责 | 主要产出 |
|---|---|---|
| GAQ-06-01 | 性能治理与预算 | Performance Budget |
| GAQ-06-02 | 性能监控与 Profiling | Performance Metrics |
| GAQ-06-03 | CPU 优化 | CPU Optimization |
| GAQ-06-04 | GPU 优化 | GPU Optimization |
| GAQ-06-05 | 内存与资源治理 | Memory Governance |
| GAQ-06-06 | 自适应质量控制 | Adaptive Quality Policy |
| GAQ-09-08 | 性能验证 | Performance Evidence |

基本原则：

- GAQ-06 定义系统应该达到什么性能目标，以及如何治理性能。
- GAQ-09-08 定义如何测量、验证和证明系统是否达到目标。
- 性能测试发现的问题应反馈给 GAQ-06 对应治理模块。
- 测试通过不代表所有运行环境都达到相同性能。

### 2.2 测试活动分类

本规范定义七种性能测试活动：

| 类型 | 英文 | 目标 |
|---|---|---|
| 基准测试 | Benchmark | 建立可比较的性能基线 |
| 负载测试 | Load Test | 验证预期负载下的性能 |
| 压力测试 | Stress Test | 确定系统饱和点和过载行为 |
| 持续测试 | Soak Test | 验证长期运行稳定性 |
| 扩展性测试 | Scalability Test | 验证负载增长时的扩展能力 |
| 回归测试 | Performance Regression | 识别版本间性能退化 |
| 性能剖析 | Profiling | 定位执行成本和性能瓶颈 |

七种活动可以复用同一 Benchmark Scenario，但必须保留各自的测试目的和判定标准。

---

## 3. 性能测试总体架构

### 3.1 逻辑架构

```mermaid
flowchart TD
    A[Performance Test Specification] --> B[Benchmark Scenario Registry]
    B --> C[Environment Collector]
    C --> D[Test Orchestrator]
    D --> E[Warm-up Controller]
    E --> F[Benchmark Runner]
    F --> G[Engine Execution]
    G --> H[Metrics Collector]
    H --> I[Statistical Analyzer]
    I --> J[Baseline Comparator]
    J --> K[Performance Evidence]
    K --> L[Quality Gate]
    L --> M[Performance Report]
```

### 3.2 核心组件

| 组件 | 职责 |
|---|---|
| Performance Test Specification | 定义性能测试目标和约束 |
| Benchmark Scenario Registry | 管理基准测试场景 |
| Environment Collector | 收集运行环境信息 |
| Test Orchestrator | 编排测试执行 |
| Warm-up Controller | 管理预热阶段 |
| Benchmark Runner | 执行性能测试 |
| Metrics Collector | 采集性能指标 |
| Statistical Analyzer | 计算统计结果 |
| Baseline Comparator | 比较性能基线 |
| Performance Evidence Store | 保存测试证据 |
| Quality Gate | 执行性能质量门禁 |
| Performance Report Generator | 生成测试报告 |

### 3.3 执行原则

1. 测试场景必须具有稳定身份。
2. 测试环境必须有可追踪描述。
3. 预热数据与正式采样数据必须分离。
4. 测量过程不得改变被测系统的主要执行语义。
5. 无法可靠测量的指标必须标记为 Unknown。
6. 测试失败、环境异常和性能回归必须区分。
7. 测试结果必须保留原始采样数据或足以复核的统计证据。

---

## 4. Benchmark 场景模型

### 4.1 BenchmarkScenario

基准场景是性能测试的最小可复现单元。

```ts
interface BenchmarkScenario {
  id: string;
  version: string;
  name: string;
  description?: string;

  category:
    | 'initialization'
    | 'semantic-pipeline'
    | 'scene'
    | 'render-graph'
    | 'renderer'
    | 'worker'
    | 'resource'
    | 'end-to-end';

  fixtureId: string;
  workload: WorkloadDescriptor;
  execution: ExecutionDescriptor;
  measurement: MeasurementDescriptor;

  seed?: number;
  tags?: string[];
}
```

### 4.2 WorkloadDescriptor

```ts
interface WorkloadDescriptor {
  sceneNodeCount?: number;
  geometryCount?: number;
  patternInstanceCount?: number;
  layoutItemCount?: number;

  motionTrackCount?: number;
  materialCount?: number;
  textureCount?: number;

  renderPassCount?: number;
  drawCallEstimate?: number;

  workerTaskCount?: number;
  resourceCount?: number;

  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;

  durationMs?: number;
}
```

以上字段描述测试负载，不要求所有场景提供全部字段。

估算值必须与实际采集值区分，不得将 `drawCallEstimate` 等场景描述数据直接当作真实 GPU 执行指标。

### 4.3 场景复杂度分级

建议建立统一的复杂度等级：

| 等级 | 名称 | 典型用途 |
|---|---|---|
| C0 | Minimal | 最小功能和开销验证 |
| C1 | Small | 小型艺术场景 |
| C2 | Medium | 常规交互场景 |
| C3 | Large | 大规模几何和图案 |
| C4 | Stress | 极限负载和资源压力 |
| C5 | Pathological | 特殊边界与退化场景 |

复杂度等级不能仅依据节点数量确定。

场景描述还应包含：

- 几何复杂度。
- 图案实例数量。
- 场景层级深度。
- 材质与纹理复杂度。
- Render Pass 数量。
- 动画更新频率。
- Worker 任务规模。
- 输出分辨率。
- 资源复用程度。

### 4.4 标准基准场景集合

建议建立以下固定场景：

| 场景 ID | 场景名称 | 验证目标 |
|---|---|---|
| BENCH-INIT-001 | Minimal Initialization | 最小初始化开销 |
| BENCH-INIT-002 | Full Initialization | 完整初始化开销 |
| BENCH-GEO-001 | Geometry Generation | 几何计算吞吐 |
| BENCH-PAT-001 | Pattern Expansion | 图案实例生成 |
| BENCH-LAY-001 | Large Layout | 大规模布局计算 |
| BENCH-MOT-001 | Motion Update | 动画更新成本 |
| BENCH-COL-001 | Color Resolution | 色彩计算成本 |
| BENCH-MAT-001 | Material Compilation | 材质解析成本 |
| BENCH-SCN-001 | Large Scene Traversal | 场景遍历成本 |
| BENCH-GRF-001 | Render Graph Compilation | Render Graph 编译成本 |
| BENCH-C2D-001 | Canvas2D Rendering | Canvas2D 执行性能 |
| BENCH-GL-001 | WebGL Rendering | WebGL 执行性能 |
| BENCH-GPU-001 | WebGPU Rendering | WebGPU 执行性能 |
| BENCH-WRK-001 | Worker Compute | Worker 计算吞吐 |
| BENCH-MEM-001 | Resource Lifecycle | 资源创建与释放成本 |
| BENCH-E2E-001 | End-to-End Frame | 完整帧执行性能 |

场景集合应版本化。场景定义变化必须产生新的 Fixture 或 Scenario Version。

---

## 5. 测试环境与可比性

### 5.1 Environment Profile

每次性能测试必须采集环境描述：

```ts
interface PerformanceEnvironment {
  environmentId: string;

  operatingSystem: {
    name: string;
    version?: string;
    architecture?: string;
  };

  browser: {
    name: string;
    version: string;
    engine?: string;
  };

  hardware: {
    cpuModel?: string;
    logicalCoreCount?: number;
    memoryBytes?: number;

    gpuModel?: string;
    gpuVendor?: string;
    driverVersion?: string;
  };

  display?: {
    width: number;
    height: number;
    devicePixelRatio: number;
  };

  runtime: {
    executionMode: string;
    renderer: string;
    qualityProfile: string;
  };

  powerMode?: string;
  thermalState?: string;
}
```

无法获取的环境信息必须标记为 Unknown，不得通过推断填充。

### 5.2 环境分层

建议建立三类测试环境：

| 环境 | 用途 | 要求 |
|---|---|---|
| Controlled Benchmark | 正式性能基准 | 环境尽可能固定 |
| Representative Device | 代表性设备验证 | 覆盖目标用户设备类别 |
| Opportunistic Environment | 开发者本地测试 | 仅用于诊断和趋势观察 |

正式性能回归优先使用 Controlled Benchmark。

### 5.3 环境可比性规则

以下条件变化可能使两个结果不具备直接比较性：

- 浏览器及版本。
- 操作系统版本。
- CPU 或 GPU 型号。
- GPU 驱动版本。
- Renderer 后端。
- 输出分辨率和 DPR。
- Quality Profile。
- Worker 执行模式。
- 电源策略。
- 设备热状态。
- 浏览器后台运行状态。

环境不一致时，报告必须声明可比性等级：

- E0：完全匹配。
- E1：关键环境匹配，存在非关键差异。
- E2：环境存在明显差异，仅作趋势参考。
- E3：不具备有效比较条件。

E2、E3 不得直接作为严格性能回归结论。

---

## 6. 性能指标体系

### 6.1 指标分类

| 分类 | 主要指标 |
|---|---|
| Initialization | 初始化时间、首次可用时间 |
| CPU | CPU Frame Time、计算阶段耗时 |
| GPU | GPU Execution Time、提交耗时 |
| Frame | FPS、Frame Time、Jank |
| Pipeline | 各语义阶段耗时 |
| Worker | Queue Wait、Task Duration、Task Throughput |
| Memory | Heap、资源数量、内存峰值 |
| Resource | 创建、更新、销毁、缓存命中 |
| Stability | 错误率、超时率、长期增长率 |
| Quality | Quality Level、降级次数、恢复时间 |

### 6.2 时间统计指标

对具有足够样本量的耗时指标，至少计算：

- Minimum。
- Maximum。
- Mean。
- Median。
- p90。
- p95。
- p99。
- Standard Deviation。
- Sample Count。

其中：

- Median 用于描述典型表现。
- p95 用于观察尾部延迟。
- p99 用于观察极端延迟。
- Mean 用于总体成本估算。
- Standard Deviation 用于观察波动。

不能仅以平均值判断性能质量。

### 6.3 FPS 与 Frame Time

FPS 与 Frame Time 并非可以相互替代的统计指标。

在稳定且连续的帧序列中：

\[
FPS \approx \frac{1000}{FrameTime_{ms}}
\]

但平均 FPS 不能准确表达帧时间分布。

必须同时记录：

- Frame Time Median。
- Frame Time p95。
- Frame Time p99。
- Frame Time Maximum。
- Long Frame Count。
- Jank Count。
- Missed Frame Count（仅在具有可靠定义和观测能力时）。

### 6.4 Jank 定义

测试系统应使用明确的 Jank Threshold。

例如：

```ts
interface FrameQualityThreshold {
  targetFrameIntervalMs: number;
  jankMultiplier: number;
  severeJankMultiplier: number;
}
```

建议初始策略：

- Jank：帧耗时超过目标帧间隔的 1.5 倍。
- Severe Jank：帧耗时超过目标帧间隔的 3 倍。

该阈值是测试分类建议，不是所有设备和刷新率下的统一性能承诺。

### 6.5 GPU 指标

GPU 指标必须区分：

1. CPU 提交命令耗时。
2. GPU 实际执行耗时。
3. GPU Queue 完成时间。
4. 最终画面呈现时间。

WebGL、WebGPU 的 GPU Timer 能力受到浏览器、设备和扩展支持限制。

禁止使用 CPU 侧的 `execute()` 返回时间直接冒充 GPU 执行时间。

当无法取得可靠 GPU Timing 时：

```ts
type MeasurementAvailability =
  | 'measured'
  | 'estimated'
  | 'unavailable';
```

必须标注测量来源及可信程度。

---

## 7. Frame Pipeline 端到端性能分解

### 7.1 阶段模型

完整帧执行链路建议分解为：

```mermaid
flowchart TD
    A[Frame Request] --> B[Semantic Pipeline]
    B --> C[Scene Update]
    C --> D[Render Graph Compilation]
    D --> E[Frame Scheduling]
    E --> F[Backend Command Execution]
    F --> G[Backend Submission]
    G --> H[GPU Completion]
    H --> I[Presentation]
```

各阶段应分别测量。

### 7.2 阶段时间定义

| 阶段 | 指标 | 含义 |
|---|---|---|
| Semantic Pipeline | semanticDuration | 语义计算耗时 |
| Scene Update | sceneUpdateDuration | Scene 更新耗时 |
| Graph Compilation | graphCompileDuration | Render Graph 编译耗时 |
| Scheduling | schedulingDelay | 调度等待时间 |
| Backend Execution | backendExecutionDuration | 后端命令构建与执行耗时 |
| Submission | submissionDuration | 命令提交耗时 |
| GPU Completion | gpuCompletionDuration | GPU 完成耗时 |
| Presentation | presentationLatency | 最终呈现延迟 |

### 7.3 完成状态不得混淆

必须遵守 GAQ-04-08 中的完成阶段区分：

- Graph Execution Completed。
- Backend Submitted。
- GPU Completed。
- Presentation Completed。

某阶段完成不能推导后续阶段已经完成。

尤其禁止：

- 将 Worker 返回结果等同于 GPU 完成。
- 将 WebGPU Queue Submission 等同于最终呈现。
- 将 `requestAnimationFrame` 回调执行等同于画面已显示。
- 将 Canvas 命令执行完成等同于浏览器合成完成。

### 7.4 端到端时间

端到端时间必须明确起止点。

建议定义：

- Request-to-Submit：帧请求到后端提交。
- Request-to-GPU-Complete：帧请求到 GPU 完成。
- Request-to-Presentation：帧请求到画面呈现（仅在可可靠测量时）。

不得把不同定义的端到端指标混合比较。

---

## 8. 基准测试执行模型

### 8.1 Benchmark Run

```ts
interface BenchmarkRun {
  runId: string;
  scenarioId: string;
  scenarioVersion: string;

  engineVersion: string;
  commitHash?: string;

  environmentId: string;
  renderer: string;

  warmupIterations: number;
  measuredIterations: number;

  startedAt: string;
  completedAt?: string;

  status:
    | 'pending'
    | 'preparing'
    | 'warming-up'
    | 'running'
    | 'analyzing'
    | 'completed'
    | 'failed'
    | 'aborted';
}
```

### 8.2 预热阶段

正式采样前必须执行 Warm-up。

预热用于减少以下因素造成的初始波动：

- JavaScript JIT 编译。
- 首次资源创建。
- Shader/Pipeline 创建。
- 浏览器缓存初始化。
- Worker 启动。
- Renderer 初始化。
- 字体和图像加载。
- 首次场景构建。

预热样本不得混入正式统计数据。

### 8.3 冷启动与热启动

必须区分：

**Cold Start**

- 新建 Runtime。
- 首次初始化。
- 缓存未命中或处于明确的冷缓存状态。
- 首次 Renderer 初始化。

**Warm Start**

- Runtime 已初始化。
- 资源可能已缓存。
- 执行相同或相近场景。

冷启动和热启动必须使用不同的指标和基线。

### 8.4 迭代次数

建议初始策略：

| 测试类型 | 建议测量次数 |
|---|---:|
| 微基准 | 30～100 |
| 模块级 Benchmark | 20～50 |
| 端到端 Benchmark | 30～100 |
| 长时间稳定性测试 | 按持续时间和采样间隔 |
| 压力测试 | 每个负载级别至少 5 次独立运行 |

实际迭代次数应结合耗时、波动程度和测试成本确定。

### 8.5 预热和采样控制

Benchmark Runner 必须支持：

- Warm-up Iterations。
- Measured Iterations。
- Cooldown。
- Sample Interval。
- Run Timeout。
- Abort Signal。
- Environment Validation。
- Outlier Annotation。

不得为了获得更好结果而无规则地删除异常样本。

异常值必须保留原始数据，并记录排除理由。

### 8.6 统计分析

性能报告应支持：

- 样本分布。
- 中位数和分位数。
- 置信区间。
- 标准差。
- 变异系数。
- 基线变化率。

对两个版本进行比较时，必须检查：

1. 样本数量是否足够。
2. 测试环境是否一致。
3. 样本分布是否存在明显差异。
4. 是否受到后台任务、热降频或外部负载干扰。
5. 性能变化是否超过测试噪声。

统计显著性不能替代工程意义判断。即使统计上显著，变化也可能小于实际影响阈值。

---

## 9. CPU 性能测试

### 9.1 测试范围

CPU 测试应覆盖：

- Geometry Generation。
- Pattern Expansion。
- Layout Computation。
- Motion Update。
- Color Resolution。
- Material Resolution。
- Scene Traversal。
- Scene Snapshot。
- Scene Diff。
- Dependency Invalidation。
- Render Graph Compilation。
- Renderer Command Generation。

### 9.2 CPU 测试指标

| 指标 | 含义 |
|---|---|
| CPU Duration | 计算阶段耗时 |
| CPU Frame Time | 主线程帧处理耗时 |
| Main Thread Blocking | 主线程阻塞时间 |
| Long Task Count | 长任务数量 |
| Allocation Rate | 分配速率 |
| GC Frequency | GC 频率 |
| GC Pause Duration | GC 暂停时间 |
| Computation Throughput | 单位时间计算量 |

### 9.3 主线程测试

必须分别测试：

- 主线程独立计算。
- 主线程与 Renderer 混合负载。
- 主线程与 Worker 并发。
- 高频配置更新。
- 大量 Scene Change。
- 大量事件订阅与通知。

不得只测纯算法耗时，而忽略其对交互帧预算的影响。

### 9.4 CPU Profile

Profiling 应能够关联：

- 函数调用栈。
- 热点函数。
- 自身耗时。
- 总耗时。
- 调用次数。
- 分配行为。
- 长任务。
- GC 事件。

Profiling 结果必须注明采集工具和采样方式。

---

## 10. GPU 与 Renderer 性能测试

### 10.1 测试范围

GPU 和 Renderer 测试覆盖：

- Geometry Upload。
- Buffer Creation。
- Texture Creation。
- Shader Compilation。
- Pipeline Creation。
- Draw Call。
- Render Pass。
- Framebuffer。
- Blending。
- Clipping。
- Offscreen Rendering。
- Readback。
- Resource Disposal。

### 10.2 后端独立基准

每个后端应有独立基准：

| 后端 | 重点测试 |
|---|---|
| Canvas2D | Path、State Change、Draw、Text、Image、Composite |
| WebGL | Shader、Buffer、Texture、Draw Call、Framebuffer |
| WebGPU | Pipeline、BindGroup、Buffer、Texture、Render Pass、Queue |

### 10.3 跨后端比较

跨后端 Benchmark 必须保持：

- 相同 Scene Snapshot。
- 相同几何语义。
- 相同输出尺寸。
- 相同 DPR。
- 相同质量要求。
- 相同动画时间。
- 相同资源输入。
- 可比较的色彩和 Alpha 设置。

如果不同后端采用不同的质量路径，必须将其记录为不同的 Execution Profile。

### 10.4 GPU 计时限制

GPU 测试应优先使用后端提供的可靠计时能力。

如果只能取得：

- CPU Command Encoding Time。
- Queue Submission Time。
- Queue Completion Latency。

则必须分别记录，不得合并成一个 GPU Time 指标。

GPU Readback 可能产生同步等待，必须单独统计，不能混入常规渲染时间。

### 10.5 Renderer Selector 测试

应验证：

- 不同硬件下的后端选择结果。
- Capability 匹配成本。
- 初始化和回退成本。
- Renderer Switch 成本。
- Context Lost 后恢复成本。
- Device Lost 后恢复成本。
- 不同后端下的持续帧性能。

自动选择的性能收益必须通过实际基准证明，不得仅根据理论能力排序。

---

## 11. Worker 与并发性能测试

### 11.1 测试范围

Worker 测试包括：

- Worker Initialization。
- Worker Pool Creation。
- Task Dispatch。
- Queue Wait。
- Serialization。
- Transferable Transfer。
- Task Execution。
- Result Transfer。
- Cancellation。
- Worker Recovery。
- Pool Scaling。

### 11.2 Worker 指标

| 指标 | 含义 |
|---|---|
| Worker Startup Time | Worker 启动耗时 |
| Queue Wait Time | 任务排队时间 |
| Dispatch Latency | 派发延迟 |
| Serialization Duration | 序列化耗时 |
| Transfer Duration | 数据传输耗时 |
| Task Execution Time | 任务执行时间 |
| Result Latency | 完整结果返回延迟 |
| Worker Utilization | Worker 使用率估计 |
| Queue Depth | 队列深度 |
| Rejected Task Count | 拒绝任务数量 |

### 11.3 Worker 与主线程对照

至少执行以下对照：

1. Main Thread Only。
2. Single Worker。
3. Worker Pool。
4. Worker Pool + Renderer。
5. Worker Pool + Resource Transfer。

比较时必须同时观察：

- 总任务完成时间。
- 主线程阻塞时间。
- Worker 通信开销。
- 内存增长。
- 队列等待。
- 帧时间影响。

Worker 并不必然比主线程更快。对于小任务，线程通信和数据复制成本可能超过并行收益。

### 11.4 并发压力

必须测试：

- Worker Pool 饱和。
- 队列达到容量上限。
- 大任务与小任务混合。
- 高优先级任务插入。
- 任务取消集中发生。
- Worker 崩溃与重建。
- 资源传输失败。
- 多 Runtime 并发执行。

---

## 12. 内存与资源性能测试

### 12.1 测试范围

覆盖：

- JS Heap。
- Scene Snapshot。
- Geometry Buffers。
- Image Resources。
- Canvas Resources。
- Worker Memory。
- GPU Resources。
- Cache Entries。
- Temporary Render Targets。

### 12.2 核心指标

| 指标 | 含义 |
|---|---|
| Initial Memory | 初始内存占用 |
| Peak Memory | 峰值内存 |
| Retained Memory | 保留内存 |
| Allocation Rate | 分配速率 |
| Resource Creation Count | 资源创建数量 |
| Resource Disposal Count | 资源释放数量 |
| Cache Hit Rate | 缓存命中率 |
| Cache Eviction Count | 缓存淘汰数量 |
| Resource Reuse Rate | 资源复用率 |
| Memory Growth Rate | 内存增长率 |

内存数据必须标记来源：

- Measured。
- Estimated。
- Unknown。

浏览器通常无法提供所有 GPU 资源的精确内存占用，因此 GPU Memory Estimate 不能冒充 GPU 实际内存读数。

### 12.3 资源生命周期 Benchmark

必须验证：

1. 批量创建资源。
2. 批量更新资源。
3. 重复复用资源。
4. 批量释放资源。
5. Runtime 完整销毁。
6. Renderer 切换。
7. Context/Device 丢失与恢复。
8. Worker 资源转移和回收。

### 12.4 泄漏测试

泄漏测试应采用重复生命周期：

```text
Create Runtime
  → Initialize
  → Create Scene
  → Render
  → Update
  → Dispose Scene
  → Dispose Runtime
  → Observe
  → Repeat
```

测试应观察：

- 内存是否持续增长。
- 资源数量是否持续增长。
- Worker 是否残留。
- 事件监听是否残留。
- Cache 是否超出预算。
- GPU 资源是否存在不可释放引用。

由于垃圾回收具有非确定性，单次内存读数不能直接证明泄漏或无泄漏。

---

## 13. 负载测试与压力测试

### 13.1 Load Test

Load Test 验证目标负载下系统是否满足性能预算。

测试负载应覆盖：

- 典型场景。
- 高复杂度场景。
- 多实例场景。
- 高频动画场景。
- 高频配置变更。
- 大量资源加载。
- Worker 并发。

### 13.2 Stress Test

Stress Test 逐步提高负载，直到系统进入饱和状态或触发资源限制。

负载递增维度包括：

- Scene Node Count。
- Geometry Count。
- Pattern Instance Count。
- Render Pass Count。
- Texture Count。
- Worker Task Count。
- Concurrent Runtime Count。
- Viewport Resolution。
- Animation Update Frequency。

### 13.3 压力等级

建议采用分级负载：

| 等级 | 负载定义 | 测试目的 |
|---|---|---|
| L0 | 最小负载 | 基础开销 |
| L1 | 常规负载 | 日常使用 |
| L2 | 目标峰值 | 目标性能 |
| L3 | 高于目标负载 | 性能余量 |
| L4 | 接近饱和 | 系统边界 |
| L5 | 超过饱和点 | 过载行为 |

各级负载应通过明确的场景参数定义，不能仅使用“轻度”“重度”等主观标签。

### 13.4 饱和点判定

系统饱和点应综合以下信号判断：

- Frame Time 持续超过预算。
- Task Queue 持续增长。
- Resource Budget 无法满足新任务。
- 错误率明显上升。
- 任务超时或拒绝增加。
- 内存持续增长。
- Renderer 初始化或恢复失败。
- Adaptive Quality 达到最低允许质量等级。

单一指标异常不应自动认定整个系统已经饱和。

### 13.5 过载行为

过载时必须验证：

- Queue 是否保持有界。
- Backpressure 是否生效。
- 是否拒绝不可接受的新任务。
- 是否合并允许合并的任务。
- 是否取消过期任务。
- 是否保护关键交互任务。
- 是否维持 Runtime 状态一致性。
- 是否能够从过载状态恢复。

系统不得以无限增加 Worker、无限缓存或无限积累帧请求的方式维持表面吞吐。

---

## 14. 长时间稳定性测试

### 14.1 Soak Test

Soak Test 用于验证长时间运行中的稳定性。

建议建立以下测试周期：

| 周期 | 目标 |
|---|---|
| 15 分钟 | 基础长时间运行 |
| 1 小时 | 常规稳定性 |
| 4 小时 | 中长期资源稳定性 |
| 8 小时及以上 | 长期运行和泄漏趋势 |

具体周期由测试环境能力和发布风险决定。

### 14.2 稳定性场景

必须覆盖：

- 连续静态渲染。
- 连续动画。
- 周期性 Scene 更新。
- 周期性资源创建和销毁。
- 多次 Runtime Start/Stop。
- Renderer Suspend/Resume。
- Worker 反复启动和终止。
- 浏览器窗口尺寸反复变化。
- DPR 变化。
- Context Lost / Device Lost 恢复。
- 多实例并行运行。

### 14.3 长期监控指标

持续记录：

- Frame Time 趋势。
- FPS 趋势。
- CPU 使用趋势（仅在可靠可得时）。
- Memory Growth。
- Resource Count。
- Cache Size。
- Worker Count。
- Queue Depth。
- Error Count。
- Recovery Count。
- Quality Level。
- Renderer State。

### 14.4 稳定性判定

以下情况应触发调查：

- 内存持续增长且无法稳定。
- 资源创建和销毁数量长期失衡。
- Frame Time 随运行时间持续恶化。
- Worker 数量异常增长。
- 队列长期无法排空。
- Runtime 进入不可恢复状态。
- Renderer 恢复后持续性能下降。
- 错误率随时间增加。

不得将浏览器自身缓存、系统缓存或正常内存波动直接判定为引擎泄漏。

### 14.5 热降频与环境影响

长期测试必须考虑：

- CPU/GPU 热降频。
- 设备电源策略变化。
- 后台标签页节流。
- 浏览器资源回收。
- 操作系统后台任务。
- 屏幕刷新率变化。

测试环境发生明显变化时，应将对应区间标记为受干扰样本，而不是静默删除。

---

## 15. Adaptive Quality 性能验证

### 15.1 验证目标

验证 Adaptive Quality 是否：

- 能够识别性能压力。
- 能够在合理时间内执行降级。
- 能够控制质量参数变化范围。
- 能够避免频繁切换。
- 能够在性能恢复后合理恢复质量。
- 不破坏六层语义结果。

### 15.2 核心测试场景

| 场景 | 验证内容 |
|---|---|
| AQ-001 | 轻度负载增加 |
| AQ-002 | 突发性能压力 |
| AQ-003 | 持续性能不足 |
| AQ-004 | 负载快速下降 |
| AQ-005 | 性能信号抖动 |
| AQ-006 | 连续降级与恢复 |
| AQ-007 | 达到最低质量边界 |
| AQ-008 | 用户锁定质量参数 |

### 15.3 性能行为验证

应测量：

- Pressure Detection Latency。
- Quality Transition Latency。
- Quality Recovery Latency。
- Transition Frequency。
- Quality Level Distribution。
- Frame Budget Compliance。
- Recovery Stability。

### 15.4 语义保护

Adaptive Quality 不得通过改变核心语义来伪造性能提升。

必须验证：

- Geometry 语义不变量。
- Pattern 结构约束。
- Layout 约束。
- Motion 时间语义。
- 用户锁定的 Color 参数。
- Material 关键属性。

允许调整的参数必须明确声明为 Adaptive 或 Optional。

性能达标不能覆盖语义测试失败。

---

## 16. 性能回归治理

### 16.1 基线模型

性能基线应按以下维度区分：

- Scenario ID。
- Scenario Version。
- Engine Version。
- Renderer。
- Environment Profile。
- Quality Profile。
- Execution Mode。

不同维度的结果不能随意合并为一个全局基线。

### 16.2 回归指标

至少比较：

- Median Duration。
- p95 Duration。
- p99 Duration。
- Frame Time。
- Jank Rate。
- Memory Peak。
- Task Throughput。
- Initialization Time。
- Error Rate。

### 16.3 回归变化率

对于耗时类指标：

\[
RegressionRate =
\frac{Current - Baseline}{Baseline}
\times 100\%
\]

正值表示耗时增加，负值表示耗时减少。

对于吞吐类指标，应单独定义变化方向，避免统一公式产生错误解释。

### 16.4 双重门槛

性能回归判定应同时考虑：

1. 绝对性能预算。
2. 相对基线变化率。

例如：

- 当前耗时是否超过预算。
- 相对基线是否出现显著退化。
- 变化是否超过环境噪声。
- 变化是否影响目标用户场景。

仅相对基线变差不一定意味着产品不合格；仅满足绝对预算也不意味着可以忽略持续退化。

### 16.5 噪声带

每个 Benchmark 应定义允许的性能噪声范围。

建议采用：

- 稳定基准环境：严格门禁。
- 一般 CI 环境：容忍合理噪声。
- 开发者本地环境：趋势提示，不作发布阻断依据。

阈值必须由真实基准数据建立，不能任意指定一个统一百分比适用于所有指标。

### 16.6 CI 性能门禁

建议划分：

| 门禁 | 测试内容 |
|---|---|
| PR Gate | 快速微基准和关键场景 |
| Main Gate | 核心 Benchmark |
| Nightly Gate | 完整负载和多后端测试 |
| RC Gate | 稳定性、压力与回归测试 |
| Release Gate | 发布环境性能证据 |

性能门禁结果：

- Passed。
- Failed。
- Warning。
- Inconclusive。
- Skipped。
- Blocked。

Inconclusive 不得自动转换为 Passed。

---

## 17. Profiling 与性能诊断

### 17.1 Profiling 范围

应支持：

- JavaScript CPU Profile。
- Main Thread Timeline。
- Worker Timeline。
- Long Task Analysis。
- Allocation Profile。
- Garbage Collection。
- GPU Timeline（能力允许时）。
- Render Pass Analysis。
- Resource Lifecycle Trace。
- Frame Scheduling Trace。

### 17.2 采样侵入性

Profiling 工具可能改变被测系统的运行行为。

因此应区分：

- Normal Benchmark：尽量低侵入测量。
- Diagnostic Profiling：用于定位问题，允许一定额外开销。
- Deep Profiling：用于专项分析，不直接与常规基准比较。

必须记录是否启用了 Profiling，以及对应工具和采样配置。

### 17.3 诊断关联

性能诊断应能够关联：

- Run ID。
- Scenario ID。
- Frame ID。
- Task ID。
- Worker ID。
- Scene Revision。
- Render Graph Version。
- Renderer Instance ID。
- Resource ID。

诊断数据应避免记录不必要的用户内容或敏感信息。

---

## 18. 性能报告与证据模型

### 18.1 PerformanceEvidence

```ts
interface PerformanceEvidence {
  evidenceId: string;

  runId: string;
  scenarioId: string;
  scenarioVersion: string;

  engineVersion: string;
  commitHash?: string;

  environmentId: string;
  renderer: string;

  metrics: PerformanceMetricResult[];
  statisticalSummary: StatisticalSummary;

  baselineReference?: string;
  regressionResult?: RegressionResult;

  testStatus:
    | 'passed'
    | 'failed'
    | 'warning'
    | 'inconclusive'
    | 'skipped'
    | 'blocked';

  artifacts?: string[];
  createdAt: string;
}
```

### 18.2 报告内容

每份性能报告至少包含：

1. 测试目标。
2. 测试范围。
3. Benchmark Scenario。
4. Engine Version。
5. Commit Hash。
6. 测试环境。
7. Renderer。
8. Quality Profile。
9. 预热和采样次数。
10. 原始指标摘要。
11. 分位数统计。
12. 基线比较。
13. 异常样本说明。
14. 测试状态。
15. Profiling 附件。
16. 结论与限制。

### 18.3 性能结论分类

性能结论分为：

- Verified：在指定环境和场景中完成验证。
- Regressed：确认相对于有效基线出现回归。
- Improved：确认性能改善。
- Inconclusive：证据不足以判断。
- Environment-limited：环境限制导致无法完成有效验证。

性能结论必须绑定具体环境和场景，不得脱离测试条件作泛化承诺。

---

## 19. 错误与异常治理

### 19.1 错误分类

| 错误类别 | 说明 |
|---|---|
| PST-ENV | 环境不满足测试要求 |
| PST-INIT | 初始化失败 |
| PST-TIMEOUT | 测试超时 |
| PST-MEASURE | 指标采集失败 |
| PST-STAT | 统计分析失败 |
| PST-RESOURCE | 资源限制或资源异常 |
| PST-RENDERER | Renderer 执行失败 |
| PST-WORKER | Worker 执行异常 |
| PST-REGRESSION | 性能回归 |
| PST-ARTIFACT | 测试证据保存失败 |

### 19.2 失败处理原则

- 环境无效时应标记 Blocked 或 Inconclusive。
- 指标缺失时不得使用推测值补齐。
- 测试超时应保留超时前的有效证据。
- Renderer 或 Worker 崩溃必须记录故障上下文。
- 资源耗尽必须保留触发负载和资源状态。
- 性能回归不得被普通测试重试掩盖。
- 重试必须产生新的 Run ID。

---

## 20. 测试覆盖矩阵

| 测试领域 | Benchmark | Load | Stress | Soak | Regression |
|---|---|---|---|---|---|
| Runtime 初始化 | 必须 | 可选 | 可选 | 可选 | 必须 |
| Semantic Pipeline | 必须 | 必须 | 必须 | 可选 | 必须 |
| Scene Model | 必须 | 必须 | 必须 | 可选 | 必须 |
| Render Graph | 必须 | 必须 | 必须 | 可选 | 必须 |
| Canvas2D | 必须 | 必须 | 必须 | 必须 | 必须 |
| WebGL | 必须 | 必须 | 必须 | 必须 | 必须 |
| WebGPU | 必须 | 必须 | 必须 | 必须 | 必须 |
| Worker | 必须 | 必须 | 必须 | 必须 | 必须 |
| Memory | 必须 | 必须 | 必须 | 必须 | 必须 |
| Adaptive Quality | 必须 | 必须 | 必须 | 可选 | 必须 |
| Resource Lifecycle | 必须 | 必须 | 必须 | 必须 | 必须 |
| Multi Runtime | 可选 | 必须 | 必须 | 必须 | 可选 |

不支持某个后端或测试环境时，应记录 Skipped 或 Blocked 的具体原因。

---

## 21. 验收标准

### 21.1 基准体系

- PST-001：存在统一 Benchmark Scenario 模型。
- PST-002：所有正式基准具有稳定 Scenario ID。
- PST-003：场景定义支持版本管理。
- PST-004：支持标准场景复杂度分级。
- PST-005：场景能够固定 Seed 和关键执行参数。

### 21.2 环境与执行

- PST-006：测试运行记录环境信息。
- PST-007：环境信息支持 Unknown 状态。
- PST-008：支持环境可比性分级。
- PST-009：预热和正式采样相互隔离。
- PST-010：支持冷启动与热启动测试。
- PST-011：支持独立 Run ID。
- PST-012：支持测试超时和取消。

### 21.3 指标与统计

- PST-013：支持耗时类指标采集。
- PST-014：支持 Median、p90、p95、p99。
- PST-015：支持样本数量和标准差。
- PST-016：支持异常样本标注。
- PST-017：支持置信区间或其他适用的不确定性描述。
- PST-018：区分 Measured、Estimated、Unavailable。
- PST-019：区分 CPU 提交时间与 GPU 实际执行时间。
- PST-020：明确 Frame Pipeline 完成阶段。

### 21.4 负载与稳定性

- PST-021：支持 CPU Benchmark。
- PST-022：支持 GPU 与 Renderer Benchmark。
- PST-023：支持 Worker Benchmark。
- PST-024：支持资源生命周期 Benchmark。
- PST-025：支持 Load Test。
- PST-026：支持 Stress Test。
- PST-027：支持 Soak Test。
- PST-028：能够识别系统过载行为。
- PST-029：能够检测长期资源增长趋势。
- PST-030：能够记录 Renderer 和 Worker 恢复行为。

### 21.5 质量与回归

- PST-031：支持 Adaptive Quality 性能验证。
- PST-032：支持语义保护验证关联。
- PST-033：支持多 Renderer 性能对比。
- PST-034：支持性能基线管理。
- PST-035：支持绝对预算与相对回归双重判定。
- PST-036：支持 PR、Main、Nightly 和 Release 门禁。
- PST-037：不将 Inconclusive 判定为 Passed。
- PST-038：测试报告包含完整环境和版本信息。
- PST-039：性能结论能够追踪到原始测试证据。
- PST-040：未执行的性能测试不得标记为 Verified。

---

## 22. 分阶段实施计划

### Phase 1：基准测试基础设施

目标：

- 建立 Benchmark Scenario。
- 建立 Fixture Registry。
- 建立 Environment Collector。
- 建立 Benchmark Runner。
- 建立基础 Metrics Collector。

交付：

- 标准场景定义。
- 环境描述模型。
- 测试执行器。
- 基础性能报告。

### Phase 2：核心执行链路基准

目标：

- 覆盖 Runtime。
- 覆盖六层 Semantic Pipeline。
- 覆盖 Scene Model。
- 覆盖 Render Graph。
- 建立端到端 Frame Benchmark。

交付：

- 核心基准场景。
- Pipeline Profiling。
- Frame Timing。
- 基准数据集。

### Phase 3：Renderer 与 Worker 性能验证

目标：

- 建立 Canvas2D、WebGL、WebGPU 基准。
- 建立 Worker 与主线程对照测试。
- 建立资源传输和恢复测试。

交付：

- 多 Renderer Benchmark。
- Worker Benchmark。
- GPU 指标采集能力。
- 后端性能比较报告。

### Phase 4：压力与稳定性验证

目标：

- 建立 Load Test。
- 建立 Stress Test。
- 建立 Soak Test。
- 建立内存和资源增长分析。

交付：

- 压力测试场景。
- 长时间稳定性测试。
- 饱和点分析报告。
- 资源泄漏趋势报告。

### Phase 5：性能回归与质量门禁

目标：

- 建立性能基线。
- 建立统计比较。
- 建立 CI 性能门禁。
- 建立发布性能证据。

交付：

- Performance Baseline Registry。
- Regression Comparator。
- CI Performance Gate。
- Release Performance Report。

---

## 23. 禁止事项

1. 禁止使用单次运行结果作为正式性能结论。
2. 禁止将平均 FPS 作为唯一性能指标。
3. 禁止将 CPU 提交耗时冒充 GPU 执行耗时。
4. 禁止将 GPU Queue 完成等同于最终画面呈现。
5. 禁止在不同环境下直接比较性能数据而不声明差异。
6. 禁止将预热样本混入正式统计。
7. 禁止无规则删除异常样本。
8. 禁止通过降低语义正确性换取性能测试通过。
9. 禁止通过无限增加 Worker 或缓存掩盖资源治理问题。
10. 禁止将估算内存标记为精确测量。
11. 禁止在普通 Benchmark 中默认启用高侵入性 Profiling。
12. 禁止将未执行的测试标记为 Passed 或 Verified。
13. 禁止把性能基准测试通过解释为所有硬件环境均达到相同表现。
14. 禁止自动覆盖历史性能基线而不保留版本和审查记录。
15. 禁止将性能改善结论与视觉质量、语义正确性结论混为一谈。

---

## 24. 架构决策记录（ADR）

### ADR-PST-001：统一 Benchmark Scenario

**决策**：采用版本化 Benchmark Scenario 作为性能测试的基础描述单元。

**理由**：保证场景定义可复现、可比较和可追踪。

### ADR-PST-002：预热与正式采样分离

**决策**：所有正式 Benchmark 必须区分 Warm-up 和 Measurement。

**理由**：降低 JIT、资源初始化和首次执行对统计结果的影响。

### ADR-PST-003：多维统计而非单一平均值

**决策**：正式报告采用分位数、离散程度和样本量等多维统计指标。

**理由**：识别尾部延迟、性能抖动和不稳定情况。

### ADR-PST-004：GPU Timing 可信度分级

**决策**：GPU 指标必须区分实际测量、估算和不可用。

**理由**：避免把 CPU 提交耗时误认为 GPU 执行耗时。

### ADR-PST-005：性能测试环境分级

**决策**：采用 Controlled、Representative 和 Opportunistic 三类环境。

**理由**：明确不同测试环境的结论可信程度。

### ADR-PST-006：绝对预算与相对回归双重门禁

**决策**：性能质量门禁同时检查绝对预算和基线变化率。

**理由**：兼顾产品目标和版本退化。

### ADR-PST-007：长时间稳定性独立治理

**决策**：Soak Test 作为独立测试类型，不能由短时 Benchmark 替代。

**理由**：内存泄漏、热降频和资源生命周期问题需要持续运行才能发现。

### ADR-PST-008：性能验证不得牺牲语义质量

**决策**：性能测试与语义、视觉质量测试保持独立判定，并通过质量证据关联。

**理由**：性能提升不能以破坏生成结果的正确性为代价。

---

## 25. 规范冻结建议

本规范建议作为 GAQ-09 系列性能测试基础规范进入评审。

建议冻结以下核心决策：

1. Benchmark Scenario 版本化。
2. 环境信息和可比性分级。
3. Warm-up 与正式采样分离。
4. 多维统计与异常样本治理。
5. CPU、GPU、Worker 和 Memory 指标分域。
6. Frame Pipeline 完成阶段严格区分。
7. Benchmark、Load、Stress、Soak 分别治理。
8. 性能基线和回归门禁。
9. 性能证据可追踪。
10. 性能质量不能覆盖语义质量。

**当前状态：Proposed。**

本规范定义了目标架构、数据模型和验收标准，不代表 Benchmark Runner、性能基线或 CI 门禁已经实现，也不代表已经完成实际性能测试。

---

## 26. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-06-01 | 性能预算来源 |
| GAQ-06-02 | 性能指标和 Profiling 基础 |
| GAQ-06-03 | CPU 优化反馈 |
| GAQ-06-04 | GPU 优化反馈 |
| GAQ-06-05 | 内存与资源治理反馈 |
| GAQ-06-06 | Adaptive Quality 验证 |
| GAQ-04-08 | 帧调度与完成阶段 |
| GAQ-04-11 | Renderer 一致性验证 |
| GAQ-05-03 | Worker 调度与并发 |
| GAQ-05-06 | OffscreenCanvas Worker 渲染 |
| GAQ-09-01 | 总体测试治理 |
| GAQ-09-02 | 领域单元测试 |
| GAQ-09-03 | Semantic Pipeline 集成测试 |
| GAQ-09-04 | Scene 与事务测试 |
| GAQ-09-05 | Render Graph 与 Renderer 测试 |
| GAQ-09-06 | Worker 并发测试 |
| GAQ-09-07 | 视觉回归和确定性测试 |

---

**文档结束**

**规范编号：GAQ-09-08**

**版本：V1.0**

**状态：Proposed**