# GAQ-01-02：Semantic Pipeline 执行模型与阶段编排规范

> **Document ID:** GAQ-01-02  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Runtime Execution Architecture Specification

---

## 1. 文档目标

### 1.1 建设背景

GAQ-01-01 定义了核心 Runtime 的总体架构，确定 Semantic Pipeline 是 Runtime 的核心执行机制。

本规范进一步定义 Semantic Pipeline 的执行模型、阶段契约、依赖关系、执行上下文、缓存机制、增量计算、并发控制和事务提交。

### 1.2 建设目标

建立一个具备以下能力的语义执行系统：

1. 阶段化执行。
2. 依赖关系管理。
3. 同步与异步混合执行。
4. 确定性计算。
5. 增量重新计算。
6. 阶段结果缓存。
7. 并发任务协调。
8. 任务取消。
9. 事务化结果提交。
10. 执行过程可观测。

### 1.3 核心原则

- Dependency-driven Execution
- Deterministic Computation
- Immutable Stage Output
- Incremental Evaluation
- Transactional Commit
- Explicit Cancellation
- Controlled Parallelism
- Observable Execution

---

## 2. Semantic Pipeline 定位

### 2.1 定义

Semantic Pipeline 是将 Semantic Configuration 转换为 Scene Snapshot 的执行系统。

```text
Semantic Configuration
          |
          v
Semantic Pipeline
          |
          v
Stage Execution
          |
          v
Intermediate Results
          |
          v
Scene Assembly
          |
          v
Scene Snapshot
```

### 2.2 责任边界

Semantic Pipeline 负责：

- 阶段注册。
- 阶段依赖管理。
- 执行顺序规划。
- 阶段输入解析。
- 阶段执行。
- 结果缓存。
- 失效传播。
- 并发控制。
- 取消执行。
- 执行结果验证。

Semantic Pipeline 不负责：

- 实现具体几何算法。
- 实现具体场计算算法。
- 实现具体构图算法。
- 实现具体运动算法。
- 实现具体材质算法。
- 执行最终 GPU 绘制。
- 管理浏览器动画循环。

---

## 3. 执行模型

### 3.1 基本模型

采用基于依赖有向无环图的执行模型。

Pipeline 不应当将所有阶段简单写成固定的串行函数调用。

```text
             Configuration
                    |
                    v
             Geometry Stage
                    |
          +---------+---------+
          |                   |
          v                   v
      Field A              Field B
          |                   |
          +---------+---------+
                    |
                    v
             Composition
                    |
          +---------+---------+
          |                   |
          v                   v
       Motion              Material
          |                   |
          +---------+---------+
                    |
                    v
              Scene Assembly
                    |
                    v
              Scene Snapshot
```

实际 DAG 必须由阶段输入输出依赖决定。

### 3.2 执行模式

定义三种执行模式：

| 模式 | 说明 |
|---|---|
| FULL | 完整执行所有必要阶段 |
| INCREMENTAL | 仅执行失效阶段及其必要下游 |
| TARGETED | 仅执行指定目标及其依赖 |

TARGETED 不能绕过必要依赖，也不能直接提交不完整的 Scene。

### 3.3 执行计划

Pipeline 必须在执行前生成 Execution Plan。

```ts
interface PipelineExecutionPlan {
  readonly id: string

  readonly mode: PipelineExecutionMode

  readonly stages: readonly PlannedStage[]

  readonly dependencies: readonly StageDependency[]

  readonly configurationVersion: number

  readonly createdAt: number
}
```

Execution Plan 应当是不可变的。

执行过程中不得随意改变既定依赖关系。

---

## 4. Stage 契约

### 4.1 Stage 定义

每个 Stage 是独立的计算单元。

```ts
interface PipelineStage<TInput, TOutput> {
  readonly id: string

  readonly version: string

  readonly dependencies: readonly StageDependency[]

  readonly executionMode: StageExecutionMode

  readonly determinism: StageDeterminism

  execute(
    input: TInput,
    context: StageExecutionContext
  ): Promise<TOutput> | TOutput

  validateOutput?(
    output: TOutput,
    context: StageExecutionContext
  ): ValidationResult
}
```

### 4.2 Stage Execution Mode

```ts
type StageExecutionMode =
  | 'SYNC'
  | 'ASYNC'
  | 'WORKER'
  | 'AUTO'
```

含义：

- SYNC：当前执行线程同步执行。
- ASYNC：异步执行。
- WORKER：交由 Worker 执行。
- AUTO：由执行策略根据能力和负载选择。

AUTO 不得改变算法语义。

### 4.3 Determinism

```ts
type StageDeterminism =
  | 'DETERMINISTIC'
  | 'TIME_DEPENDENT'
  | 'NON_DETERMINISTIC'
```

要求：

- DETERMINISTIC：相同输入必须产生相同输出。
- TIME_DEPENDENT：结果由显式时间输入决定。
- NON_DETERMINISTIC：必须明确记录非确定性来源。

核心 Geometry、Field、Composition 和 Material 阶段原则上应当保持确定性。

### 4.4 Stage Dependency

```ts
interface StageDependency {
  readonly stageId: string

  readonly required: boolean

  readonly outputKey?: string
}
```

必须验证：

1. 依赖阶段存在。
2. 不存在循环依赖。
3. 必需依赖可以正常执行。
4. 输出类型符合下游要求。
5. 不允许读取未声明的阶段结果。

---

## 5. Pipeline Context

### 5.1 定义

Pipeline Context 是单次 Pipeline 执行的上下文。

```ts
interface PipelineContext {
  readonly executionId: string

  readonly instanceId: string

  readonly configuration: ConfigurationSnapshot

  readonly environment: RuntimeEnvironment

  readonly seed: number

  readonly signal: AbortSignal

  readonly executionMode: PipelineExecutionMode

  readonly startedAt: number
}
```

### 5.2 Stage Context

```ts
interface StageExecutionContext {
  readonly pipeline: PipelineContext

  readonly stageId: string

  readonly stageVersion: string

  readonly inputHash: string

  readonly dependencies: ReadonlyMap<string, unknown>

  readonly random: SeededRandom

  readonly signal: AbortSignal
}
```

### 5.3 上下文约束

- Context 不得保存隐式全局状态。
- 不同执行实例之间不得共享可变执行状态。
- 随机数必须由 SeededRandom 提供。
- 时间依赖阶段必须显式接收时间输入。
- Stage 不得修改其他 Stage 的输出。
- 取消信号必须传递到支持取消的异步任务。

---

## 6. 依赖图管理

### 6.1 DAG 模型

Pipeline 采用 Directed Acyclic Graph。

每个节点表示一个 Stage。

每条边表示数据或执行依赖。

### 6.2 依赖验证

Pipeline 注册阶段时必须验证：

1. Stage ID 唯一。
2. 依赖引用有效。
3. 不存在自依赖。
4. 不存在循环依赖。
5. 依赖关系满足数据类型要求。
6. 不存在未声明的强制依赖。

### 6.3 拓扑排序

Pipeline 必须支持拓扑排序。

```ts
interface ExecutionGraph {
  readonly nodes: readonly StageNode[]

  readonly edges: readonly StageEdge[]

  readonly executionLevels: readonly (
    readonly string[]
  )[]
}
```

executionLevels 表示可以并行执行的阶段集合。

### 6.4 并行执行

没有依赖关系的阶段允许并行执行。

例如：

```text
          Composition
               |
        +------+------+
        |             |
        v             v
      Motion        Material
        |             |
        +------+------+
               |
               v
          Scene Assembly
```

并行执行必须遵守：

- 最大并发数。
- 资源预算。
- Worker 能力。
- 任务优先级。
- 取消状态。
- 结果提交顺序。

不能因为允许并行就强制所有阶段使用 Worker。

---

## 7. 执行计划生成

### 7.1 Execution Planner

Execution Planner 根据：

- Stage Registry
- Dependency Graph
- Configuration Snapshot
- Invalidation State
- Execution Mode

生成执行计划。

### 7.2 计划内容

每个执行计划必须包含：

- 需要执行的阶段。
- 可以跳过的阶段。
- 依赖关系。
- 并行执行分组。
- 阶段优先级。
- 缓存命中预期。
- 取消和错误处理策略。

### 7.3 计划有效性

配置版本变化后，旧计划必须被标记为过期。

旧计划可以完成不可中断的清理工作，但不能覆盖新配置对应的有效结果。

---

## 8. Incremental Evaluation

### 8.1 建设目标

避免每次配置变化都重新执行全部计算。

### 8.2 失效传播

```text
Geometry Changed
       |
       v
Geometry Invalidation
       |
       v
Dependent Stages
       |
       v
Composition
       |
       v
Motion Initialization
       |
       v
Scene Assembly
```

失效传播必须基于实际依赖图，而不是简单使用固定阶段列表。

### 8.3 Invalidation Reason

```ts
type InvalidationReason =
  | 'CONFIGURATION_CHANGED'
  | 'DEPENDENCY_CHANGED'
  | 'SEED_CHANGED'
  | 'ALGORITHM_CHANGED'
  | 'ENVIRONMENT_CHANGED'
  | 'RESOURCE_LOST'
  | 'MANUAL'
```

### 8.4 失效范围

| 变化 | 失效范围 |
|---|---|
| Geometry 参数 | Geometry 及下游依赖 |
| Field 参数 | Field 及下游依赖 |
| Composition 参数 | Composition 及下游依赖 |
| Motion 参数 | Motion 及动态状态 |
| Material 参数 | Material 及其渲染绑定 |
| Seed | 所有依赖随机计算的阶段 |
| Algorithm Version | 对应算法及其下游依赖 |
| Renderer 切换 | 渲染相关资源，不默认重新计算语义 Scene |

### 8.5 增量执行正确性

增量执行结果必须与相同输入下的完整执行结果在语义上等价。

如果无法证明等价，则必须退回 FULL 模式。

---

## 9. Stage Result Cache

### 9.1 缓存目标

减少重复语义计算。

### 9.2 Cache Key

```ts
interface StageCacheKey {
  readonly stageId: string

  readonly stageVersion: string

  readonly inputHash: string

  readonly dependencyHash: string

  readonly seed: number

  readonly algorithmVersion: string
}
```

对于 TIME_DEPENDENT 阶段，还必须包含明确的时间输入或时间区间标识。

### 9.3 缓存原则

- 缓存仅用于确定性计算或明确可复用的结果。
- 缓存值应当不可变。
- 缓存键必须包含全部语义依赖。
- 不能依赖对象引用地址作为唯一缓存依据。
- 缓存必须有容量上限。
- 必须支持 LRU 或其他明确淘汰策略。
- 缓存淘汰不得影响正确性。

### 9.4 缓存隔离

不同引擎实例可以根据资源策略共享安全的不可变缓存。

不得共享包含实例可变状态的缓存对象。

---

## 10. Transactional Execution

### 10.1 执行事务

每次 Pipeline 执行必须具有独立事务标识。

```ts
interface PipelineTransaction {
  readonly id: string

  readonly baseVersion: number

  readonly targetVersion: number

  readonly plan: PipelineExecutionPlan

  readonly signal: AbortSignal
}
```

### 10.2 执行阶段

```text
CREATED
   |
   v
PLANNED
   |
   v
EXECUTING
   |
   v
VALIDATING
   |
   v
COMMITTING
   |
   v
COMMITTED
```

异常状态：

```text
EXECUTING / VALIDATING
          |
          +--> FAILED
          |
          +--> CANCELLED
          |
          +--> STALE
```

### 10.3 原子提交

只有满足以下条件才允许提交：

1. 所有必需阶段完成。
2. 所有必要输出通过验证。
3. 事务没有被取消。
4. 配置版本仍然有效。
5. 依赖结果版本一致。
6. Scene Assembly 成功。

### 10.4 旧结果保护

当多个配置更新连续发生时：

```text
Update A -> Execution A
Update B -> Execution B
Update C -> Execution C
```

如果 C 已成为最新有效配置，则 A 和 B 的结果不得覆盖 C。

允许取消 A、B 的可取消任务。

不能取消的任务完成后，其结果只能进入缓存或被丢弃，不能提交为当前 Scene。

---

## 11. Cancellation Management

### 11.1 取消模型

使用 AbortSignal 作为标准取消协议。

### 11.2 取消范围

- Pipeline Execution
- Stage Execution
- Worker Task
- Async Computation
- Scene Assembly

### 11.3 取消要求

- 取消请求必须可以传播。
- 任务应尽可能及时响应。
- 取消后不得继续提交结果。
- 已创建的临时资源必须清理。
- 取消操作应当与正常失败区分。

### 11.4 超时

异步 Stage 可以配置执行超时。

超时必须产生明确的 Timeout Error，而不是伪装为普通取消。

---

## 12. Error Handling

### 12.1 错误分类

```ts
type PipelineErrorCategory =
  | 'DEPENDENCY'
  | 'STAGE_EXECUTION'
  | 'STAGE_VALIDATION'
  | 'CACHE'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'STALE_EXECUTION'
  | 'TRANSACTION'
  | 'RESOURCE'
```

### 12.2 失败传播

必需阶段失败时，依赖它的下游阶段必须停止执行。

不相关的并行阶段是否继续，由执行策略决定。

### 12.3 重试

仅对明确标记为可重试的阶段启用重试。

确定性计算发生错误时，不应当通过盲目重试掩盖算法缺陷。

### 12.4 降级

允许非核心可选阶段采用明确降级策略。

不得静默跳过必需阶段。

---

## 13. Performance Observability

### 13.1 阶段级指标

每个 Stage 必须记录：

- Execution Count
- Execution Duration
- Cache Hit Count
- Cache Miss Count
- Failure Count
- Cancellation Count
- Output Size
- Retry Count

### 13.2 Pipeline 指标

```ts
interface PipelineMetrics {
  readonly executionId: string

  readonly totalDuration: number

  readonly stageCount: number

  readonly executedStageCount: number

  readonly skippedStageCount: number

  readonly cacheHitCount: number

  readonly failedStageCount: number

  readonly cancelled: boolean
}
```

### 13.3 性能诊断

必须支持：

- 最耗时 Stage 识别。
- 缓存命中率。
- 并行效率。
- 任务排队时间。
- 计算与提交时间分离。
- FULL 与 INCREMENTAL 执行成本比较。

---

## 14. 测试要求

### 14.1 依赖图测试

- DAG 构建。
- 拓扑排序。
- 循环依赖检测。
- 缺失依赖检测。
- 并行层级识别。

### 14.2 执行测试

- 同步 Stage。
- 异步 Stage。
- Worker Stage。
- AUTO Stage。
- 并行执行。
- 执行顺序。
- 失败传播。

### 14.3 增量测试

- 单阶段失效。
- 多阶段失效。
- 下游传播。
- 无关阶段保留缓存。
- FULL 与 INCREMENTAL 结果等价。

### 14.4 并发测试

- 连续配置更新。
- 旧任务取消。
- 旧结果拒绝提交。
- 事务冲突。
- 销毁期间的任务清理。

### 14.5 确定性测试

相同输入必须产生一致的阶段结果。

对于 TIME_DEPENDENT 阶段，必须提供完全相同的时间输入。

---

## 15. 验收标准

| ID | 验收项目 | 条件 |
|---|---|---|
| GAQ-01-02-AC-001 | Stage Contract | 所有阶段遵循统一契约 |
| GAQ-01-02-AC-002 | Dependency Graph | 支持 DAG 验证 |
| GAQ-01-02-AC-003 | Execution Planner | 能生成有效执行计划 |
| GAQ-01-02-AC-004 | Parallel Execution | 无依赖阶段能够受控并行 |
| GAQ-01-02-AC-005 | Incremental Evaluation | 能正确传播失效 |
| GAQ-01-02-AC-006 | Cache | 缓存键覆盖完整依赖 |
| GAQ-01-02-AC-007 | Cancellation | 取消能够阻止结果提交 |
| GAQ-01-02-AC-008 | Transaction | Scene 提交具备原子性 |
| GAQ-01-02-AC-009 | Concurrency | 旧执行不能覆盖新配置 |
| GAQ-01-02-AC-010 | Observability | 提供阶段级指标 |
| GAQ-01-02-AC-011 | Determinism | 确定性阶段可重复验证 |
| GAQ-01-02-AC-012 | Error Handling | 具备统一失败传播机制 |

---

## 16. 实施边界

本规范定义 Semantic Pipeline 的执行机制。

不重复定义：

- Geometry 算法。
- Field 算法。
- Composition 算法。
- Motion 算法。
- Material 算法。
- Scene 数据结构细节。
- Renderer 内部执行。
- Worker 具体通信协议。

相关内容分别由 GAQ-02、GAQ-03、GAQ-04 和 GAQ-05 系列定义。

---

**Document ID:** GAQ-01-02  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-03：Runtime 生命周期、状态机与资源所有权规范