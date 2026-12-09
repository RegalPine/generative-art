# GAQ-09-03：Semantic Pipeline 契约与集成测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-03 |
| 规范名称 | Semantic Pipeline 契约与集成测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-01-02、GAQ-01-07、GAQ-02-01 ～ GAQ-02-06、GAQ-09-01、GAQ-09-02 |
| 后续规范 | GAQ-09-04 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Semantic Pipeline 的契约测试和集成测试体系，验证六层语义计算在统一执行管线中的正确性、完整性、确定性和故障隔离能力。

本规范重点验证：

1. Pipeline 是否遵循声明的阶段依赖关系。
2. 六层语义计算是否按照正确顺序执行。
3. 输入、输出和中间结果是否符合 Layer Contract。
4. 阶段之间的数据传递是否完整。
5. 依赖变化是否触发正确的增量计算。
6. 失败、取消和超时是否得到正确处理。
7. FULL、INCREMENTAL、TARGETED 三种执行模式是否符合契约。
8. 不同执行策略是否保持规定的语义一致性。
9. Pipeline 的执行结果是否能够被 Runtime 和 Scene 正确消费。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Contract First | 先验证契约，再验证具体实现 |
| Dependency Correctness | 阶段依赖必须正确 |
| Data Integrity | 阶段间数据必须完整 |
| Semantic Equivalence | 等价执行路径应满足语义等价 |
| Incremental Correctness | 增量结果必须正确 |
| Failure Isolation | 阶段失败不得污染已提交状态 |
| Deterministic Execution | 可确定性任务必须可复现 |
| Observable Execution | 每次执行必须可追踪 |

### 1.3 测试边界

本规范负责 Semantic Pipeline 的阶段集成和执行契约。

不负责：

- 六层领域算法的内部数学正确性，由 GAQ-09-02 负责。
- Scene Snapshot 和事务内部实现，由 GAQ-09-04 负责。
- Render Graph 和 Renderer 输出，由 GAQ-09-05 负责。
- Worker 并发和消息传输细节，由 GAQ-09-06 负责。
- 视觉回归和图像质量，由 GAQ-09-07 负责。

---

## 2. Semantic Pipeline 测试对象

### 2.1 核心组件

测试对象至少包括：

| 组件 | 测试职责 |
|---|---|
| Pipeline Definition | 阶段定义和依赖声明 |
| Pipeline Builder | 管线构建和验证 |
| Pipeline Planner | 执行计划生成 |
| Dependency Resolver | 阶段依赖解析 |
| Stage Executor | 单阶段执行 |
| Pipeline Executor | 整体执行 |
| Layer Contract Validator | 输入输出验证 |
| Execution Context | 执行上下文管理 |
| Result Store | 中间结果管理 |
| Invalidation Resolver | 失效传播和任务选择 |
| Execution Tracker | 状态和事件追踪 |
| Cancellation Controller | 取消处理 |
| Error Handler | 错误分类和传播 |

### 2.2 测试模型

```ts
interface PipelineTestDescriptor {
  pipelineId: string;
  pipelineVersion: string;
  executionMode: PipelineExecutionMode;
  executionStrategy: ExecutionStrategy;
  inputSnapshotId: string;
  expectedStages: string[];
  seed?: number;
}

type PipelineExecutionMode =
  | "full"
  | "incremental"
  | "targeted";

type ExecutionStrategy =
  | "sync"
  | "async"
  | "worker"
  | "auto";
```

该模型用于表达测试意图，实际字段必须与 GAQ-01 系列最终公共契约一致。

### 2.3 Pipeline 测试环境

测试环境应支持：

- 固定 Pipeline Definition。
- 可控 Stage Executor。
- 可注入错误的测试 Stage。
- 可记录阶段执行顺序的 Trace Collector。
- 可控制执行时间的 Clock。
- 可控制随机数的 Random Source。
- 可隔离的 Result Store。
- 可重复构建的输入 Snapshot。

测试不得依赖真实浏览器帧率、系统时间或未受控网络资源。

---

## 3. Pipeline Definition 契约测试

### 3.1 定义结构

Pipeline Definition 至少需要明确：

- Pipeline ID。
- Pipeline Version。
- Stage Definitions。
- Stage Dependencies。
- Stage Contracts。
- Execution Constraints。
- Error Policy。
- Result Policy。

### 3.2 阶段定义测试

必须验证：

1. Stage ID 唯一。
2. Stage Type 有效。
3. 输入契约存在。
4. 输出契约存在。
5. 依赖引用有效。
6. 可选阶段具有明确启用条件。
7. 阶段配置符合 Schema。
8. 不支持的阶段类型被明确拒绝。

### 3.3 依赖图测试

Pipeline 依赖关系必须构成合法有向无环图（DAG）。

必须覆盖：

- 单一阶段。
- 线性依赖。
- 多分支依赖。
- 多阶段汇合。
- 独立阶段。
- 缺失依赖。
- 自循环。
- 多节点循环。
- 重复依赖。
- 无法到达的阶段。

循环依赖必须在执行前被识别，不得依靠运行时无限等待发现问题。

### 3.4 拓扑排序测试

对于合法 DAG：

- 所有依赖必须先于依赖方执行。
- 独立阶段允许按照调度策略调整顺序。
- 稳定排序策略必须产生可重复计划。
- 拓扑排序不能遗漏阶段。
- 拓扑排序不能重复执行同一阶段。

### 3.5 依赖语义测试

必须区分：

- Required Dependency。
- Optional Dependency。
- Conditional Dependency。
- Ordering Constraint。

不能将执行顺序约束错误地解释为数据依赖。

---

## 4. 六层语义阶段契约测试

### 4.1 阶段定义

六层语义阶段应遵循 GAQ-02 的领域边界。

| 阶段 | 核心输入 | 核心输出 | 验证重点 |
|---|---|---|---|
| Geometry | Geometry Definition | Geometry Result | 几何结构与参数 |
| Pattern | Geometry Result + Pattern Definition | Pattern Result | 图案实例结构 |
| Layout | Pattern/Geometry Result + Layout Definition | Layout Result | 空间组织 |
| Motion | Motion Definition + Time Context | Motion State | 时间驱动属性 |
| Color | Color Definition + Assignment Context | Color Result | 色彩计算 |
| Material | Material Definition + Semantic References | Material Result | 材质解析 |

实际依赖关系必须来自 Pipeline Definition，不得仅因上表列出六层就假设所有阶段始终严格串行。

### 4.2 Geometry Contract

验证：

- 输入定义符合 Schema。
- 几何参数完成验证。
- 输出类型与输入声明一致。
- 结果具有稳定身份。
- 失败不会生成伪造的有效结果。
- 输出不包含未经声明的下游布局或材质属性。

### 4.3 Pattern Contract

验证：

- 必需几何输入存在。
- 图案定义符合契约。
- 实例数量和引用关系正确。
- Pattern Result 可以被下游阶段消费。
- Geometry 原始定义保持不变。
- 随机 Seed 和生成参数可追踪。

### 4.4 Layout Contract

验证：

- 输入对象身份保持关联。
- 布局约束得到验证。
- 输出位置和边界符合布局契约。
- 不修改上游几何和图案定义。
- 求解失败具有明确错误语义。

### 4.5 Motion Contract

验证：

- 时间上下文显式传入。
- 时间单位和参考时钟明确。
- 输出属性与目标对象关联。
- 相同时间输入满足声明的确定性等级。
- 不直接修改不可变领域输入。

### 4.6 Color Contract

验证：

- 颜色空间明确。
- 输入参数合法。
- 输出颜色表示符合契约。
- 色域处理策略明确。
- 颜色分配引用正确。
- 不修改 Geometry、Pattern 和 Layout 结构。

### 4.7 Material Contract

验证：

- Material Definition 有效。
- 材质参数符合类型约束。
- 资源引用可解析或明确标记未解析。
- 输出能够被 Render Graph 转换阶段消费。
- 不直接执行 Renderer 后端操作。

---

## 5. 阶段间数据传递测试

### 5.1 数据传递契约

每个阶段的输出必须满足下一阶段的输入契约。

测试需要验证：

- 类型正确。
- Schema 版本兼容。
- 数据字段完整。
- 对象身份一致。
- 资源引用有效。
- 版本信息正确。
- 不可变约束得到遵守。

### 5.2 中间结果模型

建议使用统一的中间结果描述：

```ts
interface StageResult<T> {
  stageId: string;
  stageVersion: string;
  contractVersion: string;

  resultId: string;
  inputFingerprint: string;
  outputFingerprint: string;

  status: "completed";
  value: T;

  metadata: {
    seed?: number;
    durationMs?: number;
    diagnostics?: string[];
  };
}
```

失败结果应使用独立的 Result/Error Contract，不得通过伪造空结果或部分成功状态掩盖错误。

### 5.3 中间结果隔离

必须验证：

- 不同 Pipeline Run 之间不共享可变中间状态。
- 同一 Snapshot 的结果可以安全复用。
- 不同输入版本不能错误读取旧结果。
- 中间结果释放不会破坏仍在使用的结果。
- 失败执行不会覆盖已提交的有效结果。

### 5.4 结果指纹

结果指纹至少需要考虑：

- 输入数据。
- Stage Definition。
- Stage Version。
- Contract Version。
- 算法配置。
- Seed。
- 相关时间上下文。
- 必要的环境约束。

不能只使用 Stage ID 作为缓存身份。

---

## 6. FULL、INCREMENTAL 与 TARGETED 执行测试

### 6.1 FULL 模式

FULL 模式必须验证：

1. 所有必需阶段均执行。
2. 阶段依赖顺序正确。
3. 结果不依赖旧缓存。
4. 执行失败时不提交不完整结果。
5. 最终输出完整且符合契约。

### 6.2 INCREMENTAL 模式

INCREMENTAL 模式必须验证：

- ChangeSet 被正确解析。
- 失效传播符合依赖关系。
- 未受影响的阶段可以复用有效结果。
- 受影响阶段重新执行。
- 失效传播不会遗漏必要下游。
- 过度失效不会导致错误结果。

重点验证增量结果与 FULL 结果的语义等价性。

\[
SemanticResult_{incremental}
\approx
SemanticResult_{full}
\]

等价标准必须按领域结果类型定义，不能要求所有数据结构逐字节相同。

### 6.3 TARGETED 模式

TARGETED 模式必须验证：

- 目标阶段存在。
- 目标阶段所需依赖被完整解析。
- 不相关阶段不执行。
- 目标输出符合契约。
- 下游是否执行取决于明确的执行范围策略。
- 缺少必要上游结果时能够拒绝或补算。

### 6.4 模式一致性

对于同一输入和同一配置：

- FULL 结果作为完整计算基准。
- INCREMENTAL 结果必须满足语义等价。
- TARGETED 结果必须与 FULL 对应阶段的结果等价。

如果某算法声明为非确定性，则应采用相应的容差或语义比较策略。

---

## 7. 依赖失效与增量计算测试

### 7.1 测试目标

验证 Scene ChangeSet、Dependency Graph 与 Semantic Pipeline 之间的失效映射。

### 7.2 失效映射测试

覆盖：

- Geometry Definition Change。
- Pattern Definition Change。
- Layout Definition Change。
- Motion Definition Change。
- Color Definition Change。
- Material Definition Change。
- Shared Resource Change。
- Pipeline Configuration Change。
- Contract Version Change。

### 7.3 传播测试

必须验证：

1. 变化源正确。
2. 依赖方向正确。
3. 必要下游被标记失效。
4. 无关阶段不被错误失效。
5. 循环依赖不会导致无限传播。
6. 重复失效记录能够合理合并。
7. 不同严重程度的失效策略得到执行。

### 7.4 失效边界

必须区分：

- Data Invalidated。
- Cache Invalidated。
- Stage Required。
- Stage Scheduled。
- Stage Executed。
- Result Committed。

被标记失效不代表已经执行；已执行也不代表已经提交。

### 7.5 失效测试矩阵

| 变化 | 必须验证的影响 |
|---|---|
| Geometry 修改 | 几何及其实际依赖下游 |
| Pattern 修改 | 图案及其下游 |
| Layout 修改 | 布局及其下游 |
| Motion 时间变化 | 时间相关结果 |
| Color 修改 | 色彩分配及其下游 |
| Material 修改 | 材质结果 |
| 无关 Metadata 修改 | 不应触发不必要语义重算 |
| 无变化输入 | No-op 执行 |

具体下游范围以实际依赖图为准，禁止将表格简化成无条件全量重算。

---

## 8. 执行策略一致性测试

### 8.1 测试目标

验证 SYNC、ASYNC、WORKER、AUTO 执行策略在声明的能力范围内满足一致性要求。

### 8.2 SYNC

验证：

- 阶段调用顺序。
- 同步异常传播。
- 结果完整性。
- 取消边界。
- 无隐式异步状态泄漏。

### 8.3 ASYNC

验证：

- Promise 正常完成。
- Promise 拒绝。
- 多阶段异步依赖。
- 并行阶段汇合。
- 超时。
- 取消。
- 结果提交顺序。

### 8.4 WORKER

本规范只验证 Pipeline 与 Worker 执行适配的集成契约。

包括：

- 输入快照正确。
- 任务描述完整。
- 执行结果符合 Stage Contract。
- Worker 错误映射正确。
- 过期结果不能覆盖新结果。
- Worker 结果具有正确版本身份。

Worker 内部调度、传输和恢复由 GAQ-09-06 负责。

### 8.5 AUTO

验证：

- 能力检测结果有效。
- 执行策略选择符合配置。
- 不可用策略具有正确回退。
- Strict 策略不发生未声明回退。
- 自动选择结果具有可诊断性。

### 8.6 语义一致性

不同执行策略产生的结果应按照领域契约比较。

不要求：

- 执行时间相同。
- 事件到达顺序完全一致。
- 内部对象引用地址相同。
- GPU 或浮点实现逐位相同。

要求：

- 最终语义结果符合契约。
- 不出现数据丢失。
- 不出现旧结果覆盖新结果。
- 错误语义符合统一约定。

---

## 9. 并行阶段与执行顺序测试

### 9.1 并行执行

当两个阶段不存在数据依赖，并且资源约束允许时，可以并行执行。

测试必须验证：

- 并行阶段均被调度。
- 依赖阶段等待必要输入。
- 汇合点等待所有必需依赖。
- 可选依赖失败遵循明确策略。
- 并发执行不会破坏结果隔离。

### 9.2 顺序稳定性

对执行顺序不敏感的阶段，允许调度顺序不同。

对具有显式顺序约束的阶段，必须严格遵守顺序。

### 9.3 并行与串行结果

对于确定性、无副作用且声明可并行的阶段：

\[
Result_{parallel}\approx Result_{serial}
\]

如果阶段之间存在共享可变资源，则不得仅依据 DAG 无依赖就认定其可以安全并行。

### 9.4 资源竞争

本规范验证 Pipeline 层面的资源约束遵守情况。

例如：

- 阶段并发上限。
- 同一资源的互斥访问。
- 阶段资源租约。
- 资源不足时的调度拒绝或延迟。

底层 Worker Pool 和 GPU 资源竞争由对应专项测试规范负责。

---

## 10. 错误传播与失败隔离测试

### 10.1 错误分类

测试应覆盖：

- Definition Error。
- Contract Violation。
- Dependency Error。
- Validation Error。
- Stage Execution Error。
- Resource Error。
- Timeout Error。
- Cancellation Error。
- Serialization Error。
- Commit Error。

### 10.2 错误传播

必须验证：

- 错误关联 Stage ID。
- 错误关联 Pipeline Run ID。
- 错误类型和上下文完整。
- 上游失败不会被错误标记为成功。
- 下游阻塞原因可追踪。
- 错误传播符合 Pipeline Error Policy。

### 10.3 部分失败

对于允许部分结果的 Pipeline，必须显式定义：

- 哪些阶段允许失败。
- 哪些输出可以继续消费。
- 哪些阶段必须中止。
- 最终结果的部分成功标识。

默认情况下，必需阶段失败应使本次 Pipeline Run 失败。

### 10.4 事务隔离

必须验证：

- 执行过程中的临时结果不直接污染已提交状态。
- 失败后可以清理临时资源。
- 回滚不会破坏先前有效结果。
- 提交动作具备明确边界。
- 提交失败能够被报告和恢复。

---

## 11. 取消、超时与过期结果测试

### 11.1 取消测试

覆盖：

- 尚未启动的 Pipeline Run。
- 正在等待的 Run。
- 正在执行的 Stage。
- 多阶段并行执行。
- 正在等待依赖汇合的阶段。
- 已完成但尚未提交的结果。

### 11.2 取消语义

必须区分：

- Cancellation Requested。
- Cancellation Accepted。
- Stage Cancellation Completed。
- Pipeline Cancellation Completed。

取消请求不等于任务已经停止。

### 11.3 超时测试

覆盖：

- Pipeline 总超时。
- Stage 超时。
- 依赖等待超时。
- 资源获取超时。
- 提交超时。

超时策略必须明确是：

- Fail。
- Cancel。
- Fallback。
- Partial Result。

### 11.4 过期结果保护

每次 Pipeline Run 应具有可比较的输入版本或 Generation。

旧 Run 的结果不得覆盖更新输入对应的新 Run 结果。

测试应模拟：

1. Run A 使用旧 Snapshot 启动。
2. Run B 使用新 Snapshot 启动。
3. Run B 先完成并提交。
4. Run A 后完成。
5. Run A 不得覆盖 Run B。

---

## 12. 确定性与可复现性测试

### 12.1 确定性等级

沿用 GAQ-09-01 的确定性等级：

| 等级 | 含义 | Pipeline 测试策略 |
|---|---|---|
| D0 | 完全确定性 | 精确比较 |
| D1 | 语义确定性 | 语义结构比较 |
| D2 | 数值容差确定性 | 数值容差比较 |
| D3 | 视觉容差确定性 | 交由视觉测试 |
| D4 | 环境依赖 | 记录环境并验证边界 |

### 12.2 确定性测试输入

必须控制：

- Snapshot。
- Pipeline Definition。
- Stage Version。
- Configuration。
- Random Seed。
- Time Context。
- 相关资源版本。

### 12.3 执行复现

相同输入重复执行时，应符合对应确定性等级。

测试失败时必须能够恢复：

- 原始输入。
- 执行模式。
- 执行策略。
- Seed。
- Stage Trace。
- 错误上下文。

---

## 13. Pipeline 测试 Fixture

### 13.1 Fixture 分类

建议建立：

| 类型 | 目的 |
|---|---|
| Minimal Pipeline | 最小执行路径 |
| Linear Pipeline | 线性依赖 |
| Branched Pipeline | 分支依赖 |
| Parallel Pipeline | 并行阶段 |
| Invalid Pipeline | 非法依赖 |
| Incremental Pipeline | 增量执行 |
| Failure Pipeline | 阶段失败 |
| Cancellation Pipeline | 取消行为 |
| Stress Pipeline | 大规模阶段图 |
| Deterministic Pipeline | 确定性验证 |

### 13.2 Fixture 版本管理

每个 Fixture 必须具有：

- Fixture ID。
- Fixture Version。
- Pipeline Definition。
- Input Snapshot。
- Expected Stage Trace。
- Expected Result Contract。
- Seed（如适用）。
- 变更说明。

### 13.3 Golden Fixture

Golden Fixture 用于固定、稳定的 Pipeline 结果。

更新 Golden Fixture 必须经过：

1. 变更原因说明。
2. 输入和输出差异分析。
3. 契约影响确认。
4. 审查批准。
5. 版本更新。

不得因测试失败而自动覆盖 Golden 结果。

---

## 14. Pipeline 可观测性测试

### 14.1 Trace

每次执行必须能够记录：

- Pipeline Run ID。
- Stage ID。
- Stage Attempt。
- Parent Stage。
- Dependency IDs。
- Start Time。
- End Time。
- Execution Strategy。
- Result Status。
- Error Code。

### 14.2 事件测试

验证以下事件的触发时机和顺序：

- Pipeline Created。
- Pipeline Planned。
- Pipeline Started。
- Stage Scheduled。
- Stage Started。
- Stage Completed。
- Stage Failed。
- Stage Cancelled。
- Pipeline Completed。
- Pipeline Failed。
- Pipeline Cancelled。
- Result Committed。

实际事件命名应与 GAQ-01-05 的 Runtime Event Contract 统一。

### 14.3 指标测试

验证：

- Pipeline Duration。
- Stage Duration。
- Stage Count。
- Cache Hit/Miss。
- Recomputed Stage Count。
- Failed Stage Count。
- Cancelled Stage Count。
- Queue Wait Duration。
- Commit Duration。

指标统计不得影响 Pipeline 的领域结果。

---

## 15. CI 执行策略

### 15.1 Fast Verification

每次提交执行：

- Pipeline Definition 测试。
- DAG 合法性测试。
- 六层 Contract Test。
- 基础 FULL 测试。
- 基础 INCREMENTAL 测试。
- 错误传播测试。
- 取消与过期结果测试。

### 15.2 Full Verification

合并前或定期执行：

- 大规模依赖图测试。
- Property-based Pipeline 测试。
- 多执行策略一致性测试。
- 并行执行压力测试。
- 复杂增量失效测试。
- 长时间重复执行。
- 随机 Seed 回归测试。

### 15.3 质量门禁

以下情况禁止通过：

- 非法 DAG 未被拒绝。
- 必需 Stage Contract 未满足。
- 增量计算结果出现语义偏差。
- 旧 Run 覆盖新 Run。
- 必需阶段失败却提交成功。
- 失败执行污染有效结果。
- Pipeline Trace 无法定位失败阶段。

---

## 16. 验收标准

### 16.1 Pipeline Definition

- [ ] SPI-001：Pipeline Definition 具有结构测试。
- [ ] SPI-002：Stage ID 唯一性得到验证。
- [ ] SPI-003：依赖引用完整性得到验证。
- [ ] SPI-004：循环依赖能够在执行前发现。
- [ ] SPI-005：拓扑排序满足依赖约束。

### 16.2 六层 Contract

- [ ] SPI-006：Geometry Stage Contract 得到验证。
- [ ] SPI-007：Pattern Stage Contract 得到验证。
- [ ] SPI-008：Layout Stage Contract 得到验证。
- [ ] SPI-009：Motion Stage Contract 得到验证。
- [ ] SPI-010：Color Stage Contract 得到验证。
- [ ] SPI-011：Material Stage Contract 得到验证。

### 16.3 数据传递

- [ ] SPI-012：阶段输入输出 Schema 得到验证。
- [ ] SPI-013：中间结果版本得到验证。
- [ ] SPI-014：结果指纹能够识别输入变化。
- [ ] SPI-015：不同 Run 之间的数据得到隔离。

### 16.4 执行模式

- [ ] SPI-016：FULL 模式执行完整。
- [ ] SPI-017：INCREMENTAL 模式正确传播失效。
- [ ] SPI-018：TARGETED 模式执行必要依赖。
- [ ] SPI-019：增量结果与完整结果语义等价。
- [ ] SPI-020：目标阶段结果与完整执行结果对应阶段等价。

### 16.5 执行策略

- [ ] SPI-021：SYNC 执行契约得到验证。
- [ ] SPI-022：ASYNC 执行契约得到验证。
- [ ] SPI-023：WORKER 适配契约得到验证。
- [ ] SPI-024：AUTO 策略选择和回退得到验证。
- [ ] SPI-025：并行和串行执行满足语义一致性。

### 16.6 故障与治理

- [ ] SPI-026：错误传播具有完整上下文。
- [ ] SPI-027：失败执行不会污染已提交结果。
- [ ] SPI-028：取消和超时语义得到验证。
- [ ] SPI-029：过期结果不能覆盖新结果。
- [ ] SPI-030：确定性测试具有可复现能力。
- [ ] SPI-031：Pipeline Trace 能够关联阶段执行。
- [ ] SPI-032：关键 Pipeline 指标具有测试。
- [ ] SPI-033：Fixture 具有版本治理。
- [ ] SPI-034：Fast Verification 和 Full Verification 均可执行。
- [ ] SPI-035：关键质量门禁能够阻断契约违规。

---

## 17. 分阶段实施计划

### Phase 1：Pipeline Contract Test

建立 Pipeline Definition、Stage Contract、DAG 和拓扑排序测试。

### Phase 2：六层集成测试

建立六层阶段输入输出契约和中间结果验证。

### Phase 3：执行模式测试

建立 FULL、INCREMENTAL、TARGETED 三种模式的结果一致性验证。

### Phase 4：并发与故障测试

建立 SYNC、ASYNC、WORKER、AUTO 的执行契约，以及取消、超时和失败隔离测试。

### Phase 5：可观测性和持续验证

建立 Trace、Metrics、Fixture 版本管理和 CI 质量门禁。

---

## 18. 禁止事项

1. 禁止只测试 Pipeline 最终返回值而不检查阶段执行轨迹。
2. 禁止忽略依赖图中的循环。
3. 禁止将执行顺序约束误认为数据依赖。
4. 禁止使用未经版本化的中间结果缓存。
5. 禁止将失效标记等同于阶段执行。
6. 禁止将增量结果与完整结果的结构差异直接认定为错误，必须先定义语义等价规则。
7. 禁止在 Worker 测试中依赖未控制的执行时序。
8. 禁止允许旧 Pipeline Run 覆盖新 Snapshot 的结果。
9. 禁止在失败阶段后提交不完整的必需结果。
10. 禁止将取消请求直接标记为取消完成。
11. 禁止通过跳过失败 Stage 来伪造 Pipeline 成功。
12. 禁止测试代码修改生产环境共享状态。
13. 禁止将 Pipeline 集成测试替代六层领域单元测试。
14. 禁止将 Pipeline 测试等同于 Renderer 输出测试。
15. 禁止把 Proposed 规范描述为已实现或已通过 CI 验证。

---

## 19. 架构决策记录（ADR）

### ADR-SPI-001：Pipeline Definition 必须可验证

**决策：** Pipeline Definition 在执行前必须完成结构、依赖和契约验证。

### ADR-SPI-002：阶段间数据采用显式契约

**决策：** 每个 Stage 必须明确输入、输出、版本和错误语义。

### ADR-SPI-003：增量结果以完整计算作为语义基准

**决策：** INCREMENTAL 和 TARGETED 执行结果必须与对应 FULL 结果满足规定的语义等价关系。

### ADR-SPI-004：执行策略与语义结果分离

**决策：** SYNC、ASYNC、WORKER、AUTO 是执行策略，不得改变领域契约。

### ADR-SPI-005：失败执行不得污染已提交状态

**决策：** Pipeline 临时结果与已提交结果必须具有明确隔离边界。

### ADR-SPI-006：旧执行结果必须受版本保护

**决策：** Pipeline Run 必须关联输入版本或 Generation，拒绝过期结果提交。

### ADR-SPI-007：Pipeline 必须可观测

**决策：** 阶段执行必须产生可关联的 Trace 和结构化事件。

### ADR-SPI-008：Fixture 与执行证据必须版本化

**决策：** Pipeline 测试结果必须能够关联 Fixture、输入版本、Seed 和执行环境。

---

## 20. 冻结建议

建议将本规范作为 Semantic Pipeline 的统一集成测试基线。

建议冻结以下原则：

1. Pipeline Definition 必须在执行前验证。
2. 阶段输入输出必须遵循 Layer Contract。
3. 阶段依赖必须构成合法 DAG。
4. FULL、INCREMENTAL、TARGETED 必须具有独立测试。
5. 增量计算必须与完整计算保持语义等价。
6. 不同执行策略不得改变领域语义。
7. Pipeline 失败不得污染已提交结果。
8. 过期执行结果不得覆盖新结果。
9. 取消、超时和失败必须具有明确状态。
10. 每次执行必须具有可追踪的质量证据。

**当前状态：V1.0 / Proposed。**

本规范定义测试架构与验收要求，不代表 Pipeline 已经实现全部测试能力。

---

## 21. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 已生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 本篇完成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 待生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 待生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 待生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 3 篇，剩余 7 篇。**

下一篇：GAQ-09-04《Scene Model、Snapshot 与事务测试规范》。