# GAQ-05-05：Worker 与 Semantic Pipeline 集成及计算任务分解规范

- **规范编号**：GAQ-05-05
- **规范名称**：Worker Integration with Semantic Pipeline and Task Decomposition Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Semantic Pipeline、Worker Runtime、Task Scheduler、Worker Pool、Scene Model、Runtime
- **前置规范**：
  - GAQ-01-02 Semantic Pipeline 执行模型与阶段编排规范
  - GAQ-01-07 Runtime 与六层语义体系的集成及执行边界规范
  - GAQ-02 六层语义执行体系系列
  - GAQ-03-03 Scene Snapshot、版本与事务更新规范
  - GAQ-03-05 Scene ChangeSet 与增量失效规范
  - GAQ-05-01 Worker Execution Architecture 与 Task Model 规范
  - GAQ-05-02 Worker Message Protocol 与 Serialization Contract 规范
  - GAQ-05-03 Worker Pool、Task Scheduling 与并发控制规范
  - GAQ-05-04 Worker Cancellation、Timeout、Retry 与 Recovery 规范

---

## 1. 规范目标

本规范定义 Semantic Pipeline 与 Worker Execution System 之间的集成模型，建立从语义执行阶段到并行计算任务的转换机制。

核心目标是：

1. 将语义计算与线程执行环境解耦。
2. 支持语义阶段在主线程、Worker 和 GPU 等不同执行环境中运行。
3. 将 Semantic Pipeline DAG 转换为可调度的 Worker Task DAG。
4. 支持阶段级、节点级和批次级任务分解。
5. 通过 Scene Snapshot、ChangeSet 和版本信息支持增量计算。
6. 支持中间结果缓存和数据局部性优化。
7. 在保证语义一致性的前提下提高并行执行效率。
8. 支持任务取消、过期结果隔离和执行环境降级。

本规范不重新定义六层语义领域模型，也不规定具体 Worker Pool 算法。

---

## 2. 核心架构原则

### 2.1 语义与执行环境分离

Geometry、Pattern、Layout、Motion、Color、Material 六层语义不应直接依赖 Worker API。

语义计算应通过标准化的执行契约描述其计算需求，由 Pipeline Execution Planner 决定执行环境。

### 2.2 Pipeline DAG 与 Task DAG 分离

Semantic Pipeline DAG 表达语义阶段之间的依赖关系。

Worker Task DAG 表达实际执行单元之间的依赖关系。

二者不是同一个图：

- 一个语义阶段可以拆分为多个 Worker Task。
- 多个语义阶段可以合并为一个 Task。
- 一个语义阶段可以完全在主线程执行。
- 一个语义阶段可以由 GPU 或 Worker 执行。
- 一个语义阶段可能因为数据规模太小而不适合并行化。

### 2.3 不以并行化为默认目标

并行执行不是质量目标本身。

只有在计算收益大于任务分解、消息传输、调度和同步成本时，才应启用 Worker。

### 2.4 不可变输入优先

Worker Task 应以不可变输入作为主要计算依据。

任务不得直接修改主线程 Scene State 或共享业务对象。

### 2.5 增量与全量计算语义等价

相同输入状态下，Incremental Computation 和 Full Computation 必须产生语义等价的结果。

### 2.6 结果提交集中管理

Worker 返回的是计算结果，不是 Scene 提交指令。

结果必须经过 Runtime 验证和事务提交。

---

## 3. 总体架构

```text
             Scene Snapshot
                    |
                    v
              ChangeSet
                    |
                    v
           Invalidation Planner
                    |
                    v
           Semantic Pipeline DAG
                    |
                    v
        Pipeline Execution Planner
                    |
                    v
          Pipeline Task Compiler
                    |
                    v
              Worker Task DAG
                    |
          +---------+----------+
          |         |          |
          v         v          v
       Main      Worker      GPU
      Executor   Executor   Executor
          |         |          |
          +---------+----------+
                    |
                    v
            Task Result Merger
                    |
                    v
             Result Validator
                    |
                    v
              Scene Transaction
                    |
                    v
             Committed Snapshot
```

### 3.1 组件职责

| 组件 | 职责 |
|---|---|
| Semantic Pipeline | 定义语义阶段和依赖关系 |
| Pipeline Execution Planner | 决定执行模式和执行环境 |
| Pipeline Task Compiler | 将语义阶段转换为 Task |
| Task Decomposer | 将大型计算拆分为多个任务 |
| Task DAG Builder | 建立任务依赖关系 |
| Worker Task Scheduler | 分配任务 |
| Intermediate Result Store | 管理中间计算结果 |
| Task Result Merger | 合并分片结果 |
| Result Validator | 验证结果版本与有效性 |
| Runtime Commit Coordinator | 通过事务提交结果 |

这些组件为逻辑职责划分，不要求全部成为独立模块。

---

## 4. Semantic Pipeline 与 Worker 的边界

### 4.1 Semantic Pipeline 负责

- 语义阶段定义。
- 阶段输入和输出。
- 阶段依赖关系。
- 失效传播。
- 计算语义。
- 计算确定性约束。
- 阶段执行结果验证。

### 4.2 Worker System 负责

- 执行环境管理。
- 任务派发。
- 并发调度。
- 消息传输。
- 任务取消。
- 超时与重试。
- Worker 故障恢复。
- 计算资源管理。

### 4.3 Integration Layer 负责

- Pipeline Stage 到 Task 的映射。
- 执行能力协商。
- Task DAG 构建。
- 数据传输计划。
- 结果收集。
- 任务与 Pipeline 状态同步。

### 4.4 禁止的依赖关系

```text
Geometry Layer
      |
      X
Worker API
```

语义层不得直接创建 Worker、维护 Worker Pool 或处理消息协议。

正确关系：

```text
Geometry Layer
      |
      v
Semantic Stage Contract
      |
      v
Pipeline Execution Planner
      |
      v
Worker Execution System
```

---

## 5. Pipeline Stage 执行契约

### 5.1 Stage Descriptor

```ts
type SemanticLayerType =
  | "geometry"
  | "pattern"
  | "layout"
  | "motion"
  | "color"
  | "material";

interface PipelineStageDescriptor {
  stageId: string;

  layer: SemanticLayerType;

  version: string;

  inputSchema: string;

  outputSchema: string;

  dependencies: string[];

  executionPolicy: StageExecutionPolicy;

  determinism: DeterminismPolicy;

  cachePolicy: StageCachePolicy;

  decompositionPolicy: TaskDecompositionPolicy;
}
```

### 5.2 Execution Policy

```ts
type StageExecutionPolicy =
  | "main-thread-only"
  | "worker-preferred"
  | "worker-required"
  | "gpu-preferred"
  | "auto";
```

说明：

- `main-thread-only`：只能在主线程执行。
- `worker-preferred`：优先使用 Worker，条件不满足时允许回退。
- `worker-required`：必须使用符合要求的 Worker 执行环境。
- `gpu-preferred`：优先使用 GPU 执行环境。
- `auto`：由 Planner 根据成本模型决定。

`worker-required` 在没有可用 Worker 时必须明确失败或等待，不能静默回退到主线程。

### 5.3 Stage Execution Capability

```ts
interface StageExecutionCapability {
  supportsMainThread: boolean;

  supportsWorker: boolean;

  supportsGPU: boolean;

  supportsTransferable: boolean;

  supportsCancellation: boolean;

  supportsIncremental: boolean;

  supportsDeterministicExecution: boolean;

  minimumInputSize?: number;

  maximumInputSize?: number;
}
```

能力声明必须有实际实现依据，不能仅通过配置文件宣称支持。

### 5.4 Stage Executor Contract

```ts
interface SemanticStageExecutor<
  TInput,
  TOutput
> {
  execute(
    input: TInput,
    context: StageExecutionContext
  ): Promise<TOutput> | TOutput;
}
```

执行上下文：

```ts
interface StageExecutionContext {
  stageId: string;

  taskId: string;

  attemptId: string;

  snapshotId: string;

  configVersion: string;

  signal: AbortSignal;

  randomSeed?: number;

  checkCancellation(): void;
}
```

---

## 6. Pipeline DAG 到 Task DAG 的转换

### 6.1 转换目标

Pipeline Task Compiler 将语义阶段依赖图转换为实际可调度的 Task DAG。

转换时必须保留：

- 阶段依赖。
- 输入输出 Schema。
- 数据版本。
- 计算确定性要求。
- 任务取消边界。
- 结果合并规则。
- 资源需求。

### 6.2 转换模型

```ts
interface PipelineTaskNode {
  taskId: string;

  stageId: string;

  partitionId?: string;

  dependencies: string[];

  inputReferences: string[];

  outputReference: string;

  executionTarget:
    | "main"
    | "worker"
    | "gpu";

  estimatedCost?: number;
}
```

### 6.3 转换关系

```text
Pipeline DAG

Geometry
    |
    v
Pattern
    |
    v
Layout
    |
    +----------+
    |          |
    v          v
  Color      Motion
    |          |
    +-----+----+
          |
          v
       Material
```

可能转换为：

```text
Task DAG

Geometry-1
    |
    +----------------+
    |                |
    v                v
Pattern-1         Pattern-2
    |                |
    +-------+--------+
            |
            v
         Layout-1
            |
       +----+----+
       |         |
       v         v
    Color-1   Motion-1
       |         |
       +----+----+
            |
            v
        Material-1
```

该示例仅用于说明拆分关系。具体 DAG 必须由真实的输入依赖决定。

### 6.4 转换约束

1. 不得破坏 Pipeline 的依赖顺序。
2. 不得产生循环依赖。
3. 不得丢失 Stage Version。
4. 不得将不兼容的任务合并。
5. 不得跨越必须保留的事务边界。
6. 不得将主线程专属操作转交普通 Worker。
7. 不得将未完成的上游结果作为下游有效输入。
8. 不得让任务 DAG 的生命周期超出对应 Runtime Generation。

---

## 7. Task Decomposition

### 7.1 分解目标

将大规模语义计算转换为适合并行执行的独立计算单元。

任务粒度必须在以下因素之间取得平衡：

- 单任务计算成本。
- 调度成本。
- 消息传输成本。
- 内存消耗。
- 并行度。
- 结果合并成本。
- 取消响应能力。

### 7.2 分解方式

| 方式 | 适用场景 |
|---|---|
| Stage-level | 阶段之间相互独立 |
| Node-level | 场景节点可独立计算 |
| Batch-level | 大量对象可批量处理 |
| Range-level | 连续数据区间可拆分 |
| Tile-level | 空间区域可拆分 |
| Iteration-level | 迭代过程存在安全边界 |

### 7.3 分解策略

```ts
type TaskDecompositionStrategy =
  | "none"
  | "stage"
  | "node"
  | "batch"
  | "range"
  | "tile"
  | "adaptive";
```

### 7.4 Decomposition Descriptor

```ts
interface TaskDecompositionPolicy {
  strategy: TaskDecompositionStrategy;

  minimumPartitionSize: number;

  preferredPartitionSize: number;

  maximumPartitions: number;

  allowDynamicPartitioning: boolean;

  mergeStrategy:
    | "ordered"
    | "unordered"
    | "keyed"
    | "custom";
}
```

### 7.5 分解适用条件

只有同时满足以下条件时才应分解：

- 输入能够独立切分。
- 分区之间依赖明确。
- 结果能够确定性合并。
- 任务成本足以覆盖调度开销。
- 分区资源需求在预算内。

### 7.6 不适合分解的任务

以下任务默认不分解：

- 强顺序依赖计算。
- 共享可变状态计算。
- 无法确定性合并的计算。
- 极小规模计算。
- 无法安全取消的超长单次同步任务。
- 依赖主线程 DOM 或 UI 状态的任务。

---

## 8. 六层语义计算任务分解策略

### 8.1 Geometry Layer

适合的分解方式：

- Geometry Node-level。
- Geometry Batch-level。
- 大型 Path 分段。
- 独立形状族计算。

推荐执行方式：

- 小规模：主线程。
- 中大型独立几何计算：Worker。
- 特定规则化批量计算：可评估 GPU。

必须确保：

- 几何对象身份稳定。
- 随机种子显式传递。
- 输出顺序可恢复。
- 几何计算不直接修改 Scene。

### 8.2 Pattern Layer

适合的分解方式：

- Pattern Instance 分批。
- 独立图案区域分区。
- 独立图案参数组合计算。

必须注意：

- 图案全局约束可能跨分区。
- 全局对齐和密度规则不能被局部分解破坏。
- 分区边界必须具有明确的计算语义。

### 8.3 Layout Layer

Layout 的可分解程度取决于布局算法。

| 布局算法类型 | 并行策略 |
|---|---|
| 独立区域布局 | 可按区域分解 |
| 独立容器布局 | 可按容器分解 |
| 全局网格布局 | 可分阶段并行 |
| 力导向布局 | 需要同步或迭代协调 |
| 全局优化布局 | 需专门的并行算法 |

对于具有全局耦合关系的布局算法，不得简单按节点分区后直接合并。

### 8.4 Motion Layer

适合的分解方式：

- 独立对象属性计算。
- 时间区间批量采样。
- 独立动画轨道计算。

必须明确：

- 时间基准。
- 帧标识。
- 时间采样规则。
- 插值策略。
- 旧帧替换规则。

Motion 任务通常具有时效性，应优先取消过期帧计算。

### 8.5 Color Layer

适合的分解方式：

- 对象颜色映射。
- 调色板分配。
- 独立颜色批次。
- 大型颜色转换任务。

必须保证：

- Color Space 一致。
- Profile Version 一致。
- 插值规则一致。
- 分区结果不会引入色彩边界差异。

### 8.6 Material Layer

适合的分解方式：

- 材质参数解析。
- 纹理数据预处理。
- 独立材质资源准备。
- 材质批次转换。

不应将 Renderer 私有 GPU 状态管理直接放入普通语义 Worker。

GPU 资源创建和释放必须遵守 Renderer 的资源所有权规范。

---

## 9. 数据传递与输入快照

### 9.1 不可变输入

Worker Task 的输入应尽可能采用不可变数据结构。

```ts
interface PipelineTaskInput {
  snapshotId: string;

  snapshotRevision: number;

  configVersion: string;

  stageVersion: string;

  inputSchemaVersion: string;

  payload: unknown;

  randomSeed?: number;
}
```

### 9.2 输入来源

输入可以来自：

- SceneSnapshot。
- Semantic Stage Output。
- Immutable Resource。
- Intermediate Result Store。
- Explicit Configuration Snapshot。

### 9.3 禁止传递内容

不得将以下对象作为普通 Worker 输入直接传递：

- Runtime 实例。
- SceneGraph 可变对象。
- DOM Element。
- Renderer Instance。
- GPUDevice。
- 带有隐式生命周期的应用服务对象。
- 未定义序列化契约的闭包或类实例。

### 9.4 数据传输方式

| 数据类型 | 推荐方式 |
|---|---|
| 小型配置 | Structured Clone |
| 大型数值数组 | Transferable ArrayBuffer |
| 多次共享读取 | 在适用条件下使用 SharedArrayBuffer |
| 图像数据 | ImageBitmap 或明确的数据缓冲区 |
| 场景快照 | 专用序列化 DTO |
| 中间结果 | 引用 ID 或 Transferable 数据 |

SharedArrayBuffer 必须考虑浏览器安全隔离要求，不作为默认依赖。

### 9.5 传输成本

Planner 应估算：

\[
C_{transfer}=C_{serialize}+C_{copy}+C_{message}
\]

实际实现中允许使用经验模型，不要求对每次传输进行精确测量。

---

## 10. Intermediate Result Store

### 10.1 目标

避免重复执行相同的语义计算，并减少跨 Worker 传输。

### 10.2 中间结果模型

```ts
interface IntermediateResultDescriptor {
  resultId: string;

  taskId: string;

  stageId: string;

  stageVersion: string;

  inputHash: string;

  configVersion: string;

  snapshotRevision?: number;

  contentHash: string;

  createdAt: number;

  resourceSize?: number;
}
```

### 10.3 缓存身份

缓存身份至少由以下信息决定：

```text
Stage ID
+ Stage Version
+ Input Hash
+ Config Version
+ Semantic Parameters
+ Random Seed
+ Relevant Dependency Versions
```

### 10.4 缓存作用域

- Task Scope。
- Pipeline Execution Scope。
- Runtime Scope。
- Persistent Cache Scope。

默认优先使用 Pipeline Execution Scope 和 Runtime Scope。

Persistent Cache 必须另行定义持久化、版本迁移和清理策略。

### 10.5 缓存失效

以下情况必须使对应缓存失效：

- Stage Version 变化。
- 输入内容变化。
- 相关配置变化。
- 随机种子变化。
- 依赖版本变化。
- Schema 不兼容。

### 10.6 缓存共享

多个 Worker 可以通过 Result ID 引用中间结果，但必须验证资源生命周期和版本。

不得让 Worker 通过隐式全局状态访问不受管理的缓存。

---

## 11. Incremental Computation

### 11.1 目标

利用 Scene ChangeSet 和 Semantic Dependency Graph，仅重新计算受到影响的语义任务。

### 11.2 输入

- Previous Snapshot。
- Current Snapshot。
- SceneChangeSet。
- Semantic Dependency Graph。
- Previous Intermediate Results。
- Current Config Version。

### 11.3 失效映射

```text
SceneChangeSet
      |
      v
Semantic Invalidation
      |
      v
Affected Pipeline Stages
      |
      v
Affected Task Partitions
      |
      v
Task DAG Rebuild
      |
      v
Incremental Execution
```

### 11.4 失效粒度

支持：

- Scene-level。
- Layer-level。
- Node-level。
- Component-level。
- Property-level。
- Partition-level。

### 11.5 增量执行规则

1. 识别变化节点。
2. 分析语义依赖。
3. 计算受影响阶段。
4. 计算受影响任务分区。
5. 复用未失效的中间结果。
6. 重建受影响 Task DAG。
7. 取消已过期任务。
8. 执行增量任务。
9. 合并结果。
10. 验证结果与 Snapshot 版本。
11. 事务提交。

### 11.6 Full Recompute Fallback

以下情况允许退化为全量计算：

- 失效范围无法准确确定。
- 依赖图不完整。
- 版本不匹配。
- 缓存不可信。
- 增量任务数量接近全量任务数量。
- 增量执行成本预计高于全量计算。

退化必须可诊断，不能静默发生。

---

## 12. 并行执行计划

### 12.1 Execution Plan

```ts
interface PipelineExecutionPlan {
  planId: string;

  pipelineVersion: string;

  snapshotId: string;

  runtimeGeneration: number;

  tasks: PipelineTaskNode[];

  executionMode:
    | "full"
    | "incremental"
    | "targeted";

  concurrencyLimit: number;

  estimatedCost?: number;
}
```

### 12.2 DAG 调度

Task Scheduler 应根据 DAG 拓扑关系确定可执行任务。

只有所有 Required Dependencies 完成后，任务才允许进入派发阶段。

### 12.3 并行度

Planner 应考虑：

- DAG 最大并行宽度。
- Worker Pool 容量。
- 任务执行成本。
- 传输成本。
- 内存预算。
- 任务依赖深度。
- 主线程响应性。

不得简单地将 Worker 数量作为并行度。

### 12.4 关键路径

对于具有依赖关系的任务图，可以计算关键路径：

\[
CP(G)=\max_{p\in Paths(G)}\sum_{v\in p}Cost(v)
\]

调度器可优先调度关键路径上的高优先级任务，但必须兼顾公平性。

### 12.5 并行执行模式

```ts
type PipelineExecutionMode =
  | "sequential"
  | "parallel"
  | "hybrid"
  | "adaptive";
```

- sequential：按依赖顺序执行。
- parallel：尽可能并行执行。
- hybrid：部分主线程、部分 Worker。
- adaptive：根据输入规模和运行环境动态选择。

默认建议使用 hybrid，并由 Planner 控制执行边界。

---

## 13. Task Result Merge

### 13.1 目标

将多个分区任务的输出合并为对应 Stage 的完整输出。

### 13.2 合并策略

```ts
type TaskResultMergeStrategy =
  | "ordered"
  | "unordered"
  | "keyed"
  | "spatial"
  | "custom";
```

### 13.3 Ordered Merge

适用于需要保持输入顺序的分区计算。

必须保留：

- Partition Index。
- Original Item Index。
- Result Sequence。

### 13.4 Keyed Merge

适用于按稳定对象 ID 合并结果。

不得依赖 Worker 完成顺序决定业务顺序。

### 13.5 Spatial Merge

适用于 Tile 或区域分区计算。

必须处理：

- 区域边界。
- 重叠区域。
- 邻接关系。
- 边界数据一致性。
- 重复元素消除。

### 13.6 Merge Validation

合并时必须检查：

- 分区数量。
- 分区身份。
- 输出 Schema。
- 重复分区。
- 缺失分区。
- 结果版本。
- 结果顺序。
- 合并确定性。

任何关键分区缺失时，不得将部分结果伪装为完整结果。

---

## 14. Pipeline 取消与过期任务管理

### 14.1 取消传播

当 Pipeline 执行被取消时：

```text
Pipeline Cancellation
        |
        v
Cancel Pending Tasks
        |
        v
Cancel Running Tasks
        |
        v
Wait for Active Attempts
        |
        v
Release Intermediate Resources
        |
        v
Mark Pipeline Cancelled
```

### 14.2 依赖取消

上游任务失败或取消后：

- Required Dependency 的下游任务不得启动。
- Optional Dependency 应按其契约处理。
- 已经执行的下游任务应判断是否需要取消。
- 取消结果必须记录依赖原因。

### 14.3 Latest-wins

对于 Motion、交互预览和实时场景更新等高频任务，可以采用 Latest-wins 策略。

```ts
interface LatestWinsPolicy {
  enabled: boolean;

  key: string;

  supersedePending: boolean;

  cancelRunning: boolean;
}
```

只有显式声明 Latest-wins 的任务才能进行替换合并。

不能将 Latest-wins 用于必须完整执行的离线导出或持久化任务。

### 14.4 过期判断

任务必须关联：

- Snapshot Revision。
- Config Version。
- Runtime Generation。
- Pipeline Execution ID。

结果提交时必须重新验证。

---

## 15. Determinism 与语义一致性

### 15.1 确定性要求

对于声明为 Deterministic 的任务，相同输入、版本、配置和随机种子必须产生相同的语义结果。

### 15.2 随机性控制

```ts
interface DeterministicExecutionContext {
  randomSeed: number;

  randomAlgorithm: string;

  algorithmVersion: string;
}
```

不得依赖 Worker 启动时间、消息到达顺序或未定义的全局随机状态。

### 15.3 并行归约

浮点并行归约可能因为计算顺序变化产生数值差异。

因此必须明确：

- 是否要求位级确定性。
- 是否允许数值容差。
- 是否采用固定归约树。
- 是否使用稳定排序。
- 是否需要统一数值精度。

### 15.4 执行环境一致性

主线程和 Worker 执行同一语义任务时，必须满足该任务声明的 Conformance Level。

不能因为执行环境不同而改变领域语义。

---

## 16. Cost Model 与自适应执行

### 16.1 成本组成

执行成本至少考虑：

\[
C_{total} =
C_{compute}+
C_{schedule}+
C_{transfer}+
C_{merge}+
C_{sync}
\]

### 16.2 并行收益

并行执行的预期收益应通过成本模型判断。

当：

\[
C_{parallel} \geq C_{main}
\]

应优先选择主线程执行，避免无收益的任务分解。

### 16.3 初始成本模型

建议使用经验估算：

- 输入数据规模。
- 历史执行耗时。
- 平均任务调度耗时。
- 序列化和传输耗时。
- 合并耗时。
- Worker 当前负载。

初期不要求复杂机器学习预测。

### 16.4 自适应策略

Adaptive Planner 可以根据运行统计调整：

- 是否使用 Worker。
- 分区大小。
- 并行度。
- 批次大小。
- 任务优先级。

调整必须有上限、冷却期和可解释原因。

### 16.5 降级策略

出现以下情况时可退化：

- Worker Pool 不可用。
- 传输成本过高。
- 资源预算不足。
- 任务规模过小。
- 并行结果无法可靠合并。
- 当前执行环境不满足能力要求。

---

## 17. 与 Runtime 和 Scene Transaction 集成

### 17.1 Pipeline Execution Identity

```ts
interface PipelineExecutionIdentity {
  executionId: string;

  runtimeId: string;

  runtimeGeneration: number;

  snapshotId: string;

  snapshotRevision: number;

  configVersion: string;

  pipelineVersion: string;
}
```

### 17.2 执行结果提交

完整流程：

1. Pipeline DAG 构建。
2. Task DAG 编译。
3. Worker Task 执行。
4. 中间结果收集。
5. 分区结果合并。
6. Result Validation。
7. Semantic Output Validation。
8. Scene Transaction。
9. Snapshot Commit。
10. 事件通知。

### 17.3 事务边界

Worker Task 不得自行开启或提交 Scene Transaction。

Runtime Commit Coordinator 是 Scene 状态变更的唯一协调入口。

### 17.4 失败回滚

如果最终事务提交失败：

- 不得将 Pipeline 标记为成功提交。
- 可保留仍然有效的中间结果。
- 必须释放事务临时资源。
- 允许在新的有效 Snapshot 上重新规划任务。

---

## 18. 性能与可观测性

### 18.1 Pipeline Metrics

- Pipeline Execution Duration。
- Stage Execution Duration。
- Task Count。
- Task Partition Count。
- Parallelism Degree。
- Critical Path Duration。
- Incremental Recompute Ratio。
- Full Recompute Fallback Count。

### 18.2 Worker Integration Metrics

- Worker Task Ratio。
- Main-thread Task Ratio。
- Worker Scheduling Latency。
- Serialization Duration。
- Transfer Duration。
- Result Merge Duration。
- Worker Utilization。
- Task Cancellation Latency。

### 18.3 关键指标

增量计算比例：

\[
R_{incremental} =
\frac{RecomputedWork}{TotalWork}
\]

Worker 调度收益：

\[
S_{worker} =
\frac{T_{main}}{T_{worker}}
\]

其中 \(T_{main}\) 与 \(T_{worker}\) 必须在相同输入规模和可比环境下测量。

### 18.4 诊断信息

每次 Pipeline 执行应能够追踪：

- Pipeline Execution ID。
- Stage ID。
- Task ID。
- Attempt ID。
- Worker ID。
- Partition ID。
- Snapshot ID。
- Config Version。
- Execution Target。
- Cache Hit/Miss。
- Retry Count。
- Cancellation Reason。

---

## 19. 测试与验证

### 19.1 Pipeline Mapping Tests

- Pipeline Stage 转换。
- Task DAG 构建。
- 依赖保持。
- 循环依赖检测。
- 不可执行阶段拒绝转换。
- Worker Capability 匹配。

### 19.2 Decomposition Tests

- Stage-level 分解。
- Node-level 分解。
- Batch-level 分解。
- Range-level 分解。
- Tile-level 分解。
- 分区边界一致性。
- 分区数量限制。

### 19.3 Merge Tests

- Ordered Merge。
- Keyed Merge。
- Spatial Merge。
- 缺失分区。
- 重复分区。
- 错误版本。
- 确定性合并。

### 19.4 Incremental Tests

- 单节点变更。
- 多节点变更。
- Geometry 变化。
- Pattern 变化。
- Layout 变化。
- Color 变化。
- Motion 变化。
- Material 变化。
- 依赖传播。
- 缓存失效。
- Full Recompute 回退。

### 19.5 Execution Conformance Tests

同一任务分别在：

- Main Thread。
- Worker。
- 支持的 GPU 执行环境。

运行时比较语义结果。

比较规则必须根据任务契约定义，不得将不同精度级别强行要求为位级一致。

### 19.6 Concurrency Tests

- 任务并发。
- 任务取消。
- Snapshot 更新。
- Runtime Dispose。
- Worker Crash。
- Retry。
- 结果乱序返回。
- Latest-wins。
- 任务依赖失败。

### 19.7 Performance Tests

测试不同输入规模下：

- 主线程执行成本。
- Worker 执行成本。
- 任务分解成本。
- 数据传输成本。
- 结果合并成本。
- 内存消耗。
- 主线程阻塞时间。

必须记录运行环境、浏览器版本、硬件条件和测试输入。

---

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WPI-001 | 建立 Pipeline 与 Worker 集成边界 | P0 |
| WPI-002 | 建立 Stage Execution Contract | P0 |
| WPI-003 | 支持执行能力声明 | P0 |
| WPI-004 | 支持 Pipeline DAG 转换为 Task DAG | P0 |
| WPI-005 | 保持任务依赖关系 | P0 |
| WPI-006 | 支持 Stage-level 分解 | P0 |
| WPI-007 | 支持 Node-level 分解 | P1 |
| WPI-008 | 支持 Batch-level 分解 | P0 |
| WPI-009 | 支持可配置任务粒度 | P1 |
| WPI-010 | 支持六层语义计算任务映射 | P0 |
| WPI-011 | 支持不可变 Snapshot 输入 | P0 |
| WPI-012 | 支持 Transferable 数据传输 | P1 |
| WPI-013 | 支持 Intermediate Result Store | P1 |
| WPI-014 | 支持中间结果版本校验 | P0 |
| WPI-015 | 支持 ChangeSet 驱动增量计算 | P0 |
| WPI-016 | 支持 Full Recompute 回退 | P0 |
| WPI-017 | 支持 Task DAG 并行调度 | P0 |
| WPI-018 | 支持关键路径分析 | P1 |
| WPI-019 | 支持分区结果合并 | P0 |
| WPI-020 | 支持确定性结果合并 | P0 |
| WPI-021 | 支持 Pipeline 级取消传播 | P0 |
| WPI-022 | 支持 Latest-wins 任务替换 | P1 |
| WPI-023 | 支持过期结果拒绝提交 | P0 |
| WPI-024 | 支持执行成本估算 | P1 |
| WPI-025 | 支持主线程与 Worker 自适应选择 | P1 |
| WPI-026 | 支持跨执行环境语义一致性测试 | P0 |
| WPI-027 | 支持 Pipeline 与 Task 级诊断追踪 | P1 |
| WPI-028 | 支持 Runtime Generation 校验 | P0 |
| WPI-029 | 支持 Scene Transaction 提交边界 | P0 |
| WPI-030 | 支持 Worker 不可用时的降级策略 | P1 |

---

## 21. 分阶段实施计划

### Phase 1：Integration Contract

交付：

- Stage Execution Contract。
- Stage Capability。
- Pipeline Execution Planner 基础接口。
- Task DAG 数据模型。

验收：Pipeline 可以描述并规划 Worker 执行任务。

### Phase 2：Task Compilation

交付：

- Pipeline Task Compiler。
- Stage-level Task Mapping。
- Task DAG Builder。
- Dependency Validation。

验收：语义阶段能够正确转换为任务图。

### Phase 3：Task Decomposition

交付：

- Batch-level Decomposition。
- Node-level Decomposition。
- Partition Descriptor。
- Result Merge。

验收：支持可控任务分解和正确结果合并。

### Phase 4：Incremental Execution

交付：

- ChangeSet Integration。
- Invalidation Mapping。
- Intermediate Result Store。
- Incremental Task DAG。

验收：局部变更可以只触发必要计算。

### Phase 5：Adaptive Execution

交付：

- Cost Model。
- Execution Target Selection。
- Concurrency Integration。
- Fallback Strategy。

验收：根据任务规模和运行环境选择合理执行方式。

### Phase 6：Conformance and Optimization

交付：

- Main/Worker Conformance Tests。
- Determinism Tests。
- Performance Benchmark。
- Pipeline Diagnostics。

验收：跨执行环境保持语义正确性，且具备可量化的性能评价能力。

---

## 22. 禁止事项

1. 禁止 Semantic Layer 直接依赖 Worker API。
2. 禁止将 Pipeline DAG 和 Task DAG 混为一个模型。
3. 禁止将所有语义阶段默认放入 Worker。
4. 禁止为追求并行度而过度拆分任务。
5. 禁止拆分具有全局约束的计算而不定义边界语义。
6. 禁止依赖 Worker 完成顺序决定业务结果顺序。
7. 禁止使用可变 Scene State 作为 Worker 共享输入。
8. 禁止 Worker 直接提交 Scene Transaction。
9. 禁止使用未版本化的中间结果。
10. 禁止复用失效缓存。
11. 禁止忽略序列化和数据传输成本。
12. 禁止在没有合并契约的情况下拆分任务。
13. 禁止把 GPU 执行环境等同于普通 Worker。
14. 禁止把主线程 DOM 操作交给普通 Worker。
15. 禁止让过期任务覆盖新 Snapshot。
16. 禁止将非确定性计算伪装为确定性计算。
17. 禁止对浮点并行归约默认要求位级一致。
18. 禁止在缺少成本证据时宣称 Worker 执行一定更快。
19. 禁止在 Worker 不可用时静默违反 `worker-required` 策略。
20. 禁止在增量执行无法验证时继续提交结果。

---

## 23. 架构决策记录

### ADR-WPI-001：Pipeline DAG 与 Task DAG 分离

**决策**：使用独立的数据模型表示语义依赖和执行任务依赖。

**理由**：语义计算阶段与物理执行粒度不具有固定的一一对应关系。

### ADR-WPI-002：Worker 执行通过 Planner 决策

**决策**：语义层不直接选择 Worker。

**理由**：避免领域模型依赖浏览器线程和具体执行环境。

### ADR-WPI-003：不可变 Snapshot 作为计算输入

**决策**：Worker 任务使用不可变快照或版本化 DTO。

**理由**：保证并发执行期间的数据一致性。

### ADR-WPI-004：增量计算优先复用有效结果

**决策**：通过 ChangeSet 和依赖图决定失效范围。

**理由**：降低不必要的重复计算。

### ADR-WPI-005：任务粒度采用可配置策略

**决策**：不固定使用单一任务分解粒度。

**理由**：六层语义计算具有不同的计算特征。

### ADR-WPI-006：执行环境选择采用成本模型

**决策**：依据计算、调度、传输、合并和同步成本选择执行环境。

**理由**：避免无收益并行化。

### ADR-WPI-007：结果提交由 Runtime 统一协调

**决策**：Worker 仅返回计算结果。

**理由**：保持 Scene 状态变更的事务一致性。

---

## 24. 冻结建议

建议冻结以下原则：

1. Semantic Pipeline 与 Worker Execution System 保持分层。
2. Pipeline DAG 与 Task DAG 分离。
3. Pipeline Task Compiler 负责执行任务转换。
4. Worker 执行环境由 Planner 决策。
5. 六层语义计算通过统一 Stage Contract 集成。
6. Task Decomposition 必须定义分区与合并语义。
7. Worker 输入优先使用不可变 Snapshot。
8. 增量计算必须基于 ChangeSet 和依赖关系。
9. 中间结果必须具有版本化身份。
10. 并行计算必须考虑传输、调度和合并成本。
11. 跨执行环境必须保持语义一致性。
12. 最终结果由 Runtime 统一验证和事务提交。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 25. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |
| GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | 已生成 |
| GAQ-05-03 | Worker Pool、Task Scheduling 与并发控制规范 | 已生成 |
| GAQ-05-04 | Worker Cancellation、Timeout、Retry 与 Recovery 规范 | 已生成 |
| GAQ-05-05 | Worker 与 Semantic Pipeline 集成及计算任务分解规范 | 已生成 |

**下一篇：GAQ-05-06：OffscreenCanvas 与 Worker 渲染执行集成规范**

重点覆盖：

- OffscreenCanvas 能力边界与兼容性检测。
- Render Worker 架构。
- 主线程与 Render Worker 职责划分。
- Canvas 控制权转移。
- OffscreenCanvas 生命周期。
- Canvas2D Renderer 与 Worker 集成。
- WebGL/WebGPU Worker 执行能力边界。
- Render Command 与 Render Graph 传递。
- Frame Scheduling 与消息协议。
- Resize、DPR 和 Viewport 同步。
- ImageBitmap 与 Transferable 资源管理。
- Worker 渲染故障恢复。
- 与 Renderer Selector、Renderer Manager 和 Runtime 的集成。
- 跨浏览器兼容性和渲染一致性测试。