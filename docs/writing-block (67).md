# GAQ-09-06：Worker、并发与异步任务测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-06 |
| 规范名称 | Worker、并发与异步任务测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-05-01 ～ GAQ-05-06、GAQ-06-05、GAQ-09-01 ～ GAQ-09-05 |
| 后续规范 | GAQ-09-07 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Worker Runtime、Task Scheduler、Message Protocol、并发控制和异步执行的系统化测试体系。

重点验证：

1. Task 生命周期和状态转换正确。
2. Worker Pool 创建、扩缩容和销毁正确。
3. Task Scheduler 调度顺序和并发限制正确。
4. 消息协议与序列化契约正确。
5. Transferable 资源所有权转移正确。
6. 任务取消、超时、重试和恢复行为正确。
7. 并发执行不存在不可接受的数据竞争。
8. Worker 故障不会污染 Runtime 和 Scene 状态。
9. Worker 与 Semantic Pipeline 的执行结果保持一致。
10. Worker 与 OffscreenCanvas 的集成满足渲染执行契约。
11. 队列、内存和资源预算能够约束过载。
12. 所有异步操作具备可观测、可诊断和可复现的测试证据。

### 1.2 测试原则

| 原则 | 要求 |
|---|---|
| Deterministic Control | 使用可控时钟、调度器和任务执行器 |
| Bounded Concurrency | 验证并发和资源上限 |
| Ownership Safety | 验证资源所有权转移 |
| Protocol Correctness | 验证消息结构与版本 |
| Failure Isolation | 故障不得污染无关任务 |
| Cancellation Correctness | 取消语义必须明确 |
| Backpressure Safety | 过载必须具有明确处理策略 |
| Reproducibility | 并发失败必须可记录和复现 |
| Real Worker Verification | Mock 测试不能替代真实 Worker 测试 |

### 1.3 测试范围

本规范覆盖：

- Worker Runtime。
- Worker Instance。
- Worker Pool。
- Task Model。
- Task Queue。
- Task Scheduler。
- Concurrency Controller。
- Backpressure Controller。
- Message Protocol。
- Serialization。
- Transferable Resource。
- Cancellation。
- Timeout。
- Retry。
- Recovery。
- Pipeline Worker Execution。
- OffscreenCanvas Worker Integration。

不重复 GAQ-09-05 的 Render Graph 和 Renderer 契约测试，也不替代 GAQ-09-08 的性能基准测试。

---

## 2. 测试架构

### 2.1 测试分层

| 测试层 | 验证内容 |
|---|---|
| Worker Unit | Worker 组件内部行为 |
| Task Contract | Task 输入、输出和状态 |
| Protocol Contract | 消息格式、序列和版本 |
| Scheduler Integration | 队列和任务调度 |
| Pool Integration | Worker 分配与生命周期 |
| Concurrency Integration | 并发限制和竞争 |
| Resource Integration | Transferable 与资源所有权 |
| Pipeline Integration | Worker 与语义流水线 |
| Recovery Integration | 故障和恢复 |
| Real Worker E2E | 浏览器真实 Worker 执行 |

### 2.2 测试基础设施

建议建立：

```text
tests/
  worker/
    runtime/
    task/
    protocol/
    serialization/
    pool/
    scheduler/
    concurrency/
    backpressure/
    cancellation/
    timeout/
    retry/
    recovery/
    pipeline/
    offscreen/
    integration/
    e2e/
  fixtures/
    worker-tasks/
    worker-messages/
    transferable-resources/
    concurrency-scenarios/
```

### 2.3 可控测试组件

建议提供：

- FakeClock。
- DeterministicScheduler。
- FakeWorker。
- WorkerFactoryStub。
- ControlledTaskExecutor。
- MessageChannelHarness。
- TransferableResourceTracker。
- TaskStateRecorder。
- ConcurrencyBarrier。
- FaultInjector。
- WorkerEnvironmentFixture。

测试必须能够控制任务执行顺序、消息到达顺序、超时和故障注入时机。

不能依赖真实 `setTimeout` 的偶然调度顺序证明并发正确性。

---

## 3. Task Model 测试

### 3.1 Task Descriptor

验证：

- Task ID 唯一。
- Task Type 有效。
- Payload 符合 Schema。
- Priority 合法。
- Deadline 合法。
- Timeout 配置有效。
- Retry Policy 合法。
- Dependency 声明有效。
- Resource Budget 有效。
- Idempotency 声明完整。

### 3.2 Task 生命周期

必须覆盖：

```text
created
  -> queued
  -> scheduled
  -> dispatched
  -> running
  -> completed
```

异常路径：

```text
created -> rejected
queued -> cancelled
scheduled -> cancelled
dispatched -> failed
running -> cancelling -> cancelled
running -> timed-out
running -> failed
failed -> retrying -> queued
```

必须验证：

- 不允许非法状态跳转。
- 终态不能被普通事件覆盖。
- 同一状态事件重复到达不会重复产生副作用。
- Task Result 与 Task ID 对应。
- Task Generation 与 Worker Generation 匹配。

### 3.3 Task Result

验证：

- 成功结果具有正确类型。
- 结果版本符合契约。
- 错误结果结构完整。
- 取消结果明确。
- 超时结果明确。
- 过期结果能够识别。
- 失败任务不能伪造成功输出。

### 3.4 幂等性

对声明幂等的任务：

- 重复提交不得产生重复外部副作用。
- 重试结果符合幂等契约。
- 相同输入和 Seed 在确定性条件下产生一致结果。

对于非幂等任务，调度器不得擅自重试。

---

## 4. Worker Runtime 与 Instance 测试

### 4.1 Worker 生命周期

验证：

- Created。
- Initializing。
- Ready。
- Busy。
- Idle。
- Suspending。
- Suspended。
- Recovering。
- Failed。
- Disposing。
- Disposed。

### 4.2 初始化测试

覆盖：

- Worker 创建成功。
- Worker 脚本加载失败。
- Worker 初始化超时。
- Worker 返回 READY。
- Worker 返回 INIT_FAILED。
- Worker 初始化消息重复。
- 初始化过程中收到 Dispose。

初始化未完成的 Worker 不得分配普通执行任务。

### 4.3 任务执行

验证：

- Worker 接受合法任务。
- Worker 拒绝非法任务。
- 同一 Worker 的并发能力遵循配置。
- Worker 不能处理已失效 Generation 的任务。
- Worker 结果与原始 Task 正确关联。

### 4.4 Worker 销毁

验证：

- 新任务停止分配。
- 运行任务按策略完成或取消。
- 消息监听解除。
- 资源释放。
- Worker 终止。
- 重复销毁幂等。

### 4.5 Worker Generation

每次 Worker 重建必须获得新的 Generation。

测试：

1. Worker A 执行任务。
2. Worker A 失败。
3. 创建 Worker B。
4. Worker A 的延迟结果到达。
5. 系统识别其 Generation 已过期。
6. 旧结果不得覆盖新任务状态。

---

## 5. Worker Pool 测试

### 5.1 Pool 配置

验证：

- Minimum Worker Count。
- Maximum Worker Count。
- Target Worker Count。
- Pool Type。
- Queue Capacity。
- Idle Timeout。
- Worker Initialization Timeout。

无效配置必须在 Pool 启动前拒绝。

### 5.2 扩容

覆盖：

- 初始 Worker 创建。
- 队列积压触发扩容。
- 达到最大数量。
- Worker 初始化失败。
- 多次扩容请求合并。
- 扩容冷却时间。

### 5.3 缩容

覆盖：

- 空闲 Worker 回收。
- 最小数量保护。
- 活跃 Worker 不被直接销毁。
- 缩容冷却。
- 连续扩缩容振荡保护。

### 5.4 Pool 隔离

验证：

- Compute Pool。
- Render Pool。
- Asset Pool。

这些逻辑 Pool 可以共享底层管理基础设施，但必须保持各自的容量和任务策略约束。

### 5.5 Pool 故障

验证：

- 单个 Worker 失败。
- 多个 Worker 同时失败。
- Pool 全部 Worker 不可用。
- Pool 重新初始化。
- Pool Dispose 期间任务排空。

---

## 6. Task Queue 与 Scheduler 测试

### 6.1 Queue Contract

验证：

- FIFO 顺序。
- Priority Queue 顺序。
- Deadline。
- Priority Aging。
- Queue Capacity。
- Queue Admission。
- Queue Removal。
- Queue Snapshot。

### 6.2 Admission Control

覆盖：

- 正常接收。
- 队列满。
- 资源预算不足。
- 无效任务。
- 任务依赖未满足。
- 任务截止时间已过。

任务被拒绝时必须返回明确原因。

### 6.3 Scheduling Policy

测试：

- Round Robin。
- Least Loaded。
- Least Active Tasks。
- Cost-aware。
- Affinity-aware。
- Capability-aware。

每种策略都应验证分配结果符合策略定义，而不是要求所有策略产生相同分配顺序。

### 6.4 公平性

验证：

- 高优先级任务不会永久饿死低优先级任务。
- Priority Aging 能够发挥作用。
- 长任务不会无界阻塞短任务。
- 多个任务类型具有合理调度机会。

### 6.5 Task Dependency

验证：

- 线性依赖。
- 多前置任务。
- 分支依赖。
- 汇合依赖。
- 循环依赖拒绝。
- 前置任务失败。
- Optional Dependency。
- Required Dependency。

依赖未满足时，不得提前执行任务。

---

## 7. 并发控制测试

### 7.1 并发限制

验证：

- Global Concurrency Limit。
- Pool Concurrency Limit。
- Worker Concurrency Limit。
- Task Type Concurrency Limit。
- Runtime Concurrency Limit。

所有层级的限制必须同时有效。

### 7.2 竞争条件

重点测试：

- 同一任务重复调度。
- 两个调度器同时申请同一 Worker。
- Worker 失败与任务完成同时发生。
- Cancel 与 Complete 同时发生。
- Timeout 与 Result 同时发生。
- Dispose 与 Dispatch 同时发生。
- Pool Scale Down 与 Worker Allocation 同时发生。

### 7.3 原子性

必须验证：

- Task 只能被一个执行者成功认领。
- Task 状态变更具有明确线性化边界。
- 资源租约不会重复发放。
- 同一个结果不会重复提交。
- 终态不会被迟到事件覆盖。

### 7.4 并行与串行等价

对于可并行的独立任务：

- 串行执行和并行执行的最终语义结果必须等价。
- 任务依赖关系保持不变。
- 共享资源访问符合隔离策略。

不要求不同调度顺序产生相同的内部执行时间。

### 7.5 竞态复现

每次并发测试失败必须记录：

- Seed。
- Task IDs。
- Worker IDs。
- Worker Generations。
- Event Sequence。
- Message Sequence。
- Logical Clock。
- Scheduler Decision。
- Resource Ownership。
- Final State。

---

## 8. Message Protocol 与 Serialization 测试

### 8.1 Envelope

验证消息字段：

- Protocol Version。
- Message Type。
- Message ID。
- Correlation ID。
- Sequence Number。
- Source。
- Target。
- Payload。
- Timestamp（如协议定义）。

### 8.2 消息类型

覆盖：

- INIT。
- READY。
- INIT_FAILED。
- EXECUTE。
- PROGRESS。
- CANCEL。
- RESULT。
- ERROR。
- HEARTBEAT。
- DISPOSE。
- DISPOSED。

### 8.3 协议合法性

验证：

- 缺失字段。
- 非法类型。
- 无效版本。
- 无效 ID。
- 错误 Payload。
- 非法序列号。
- 错误目标。
- 未知消息类型。

未知消息的处理必须遵循协议版本和兼容策略。

### 8.4 消息顺序

验证：

- 顺序消息。
- 重复消息。
- 延迟消息。
- 乱序消息。
- 丢失消息。
- 迟到结果。
- 旧 Generation 消息。

消息接收方必须能够识别重复、过期和不匹配的消息。

### 8.5 Serialization

覆盖：

- Primitive。
- Array。
- Object。
- TypedArray。
- ArrayBuffer。
- Map。
- Set。
- Date（如协议允许）。
- Nested Structure。

必须拒绝不符合协议的对象。

### 8.6 协议版本兼容

验证：

- 相同版本。
- 兼容版本。
- 不兼容版本。
- 新增可选字段。
- 缺失可选字段。
- 未知字段。
- 必需字段变更。

协议版本升级必须具备明确兼容策略。

---

## 9. Transferable Resource 与所有权测试

### 9.1 Transferable 类型

覆盖：

- ArrayBuffer。
- MessagePort。
- ImageBitmap。
- OffscreenCanvas。
- 其他明确支持的 Transferable 类型。

### 9.2 所有权转移

必须验证：

1. 转移前资源归发送方所有。
2. 转移操作成功。
3. 接收方获得资源所有权。
4. 发送方不再使用已经转移的资源。
5. 资源最终被正确释放。

### 9.3 ArrayBuffer

验证：

- 正常 Transfer。
- 重复 Transfer。
- Transfer 后读取。
- 传输失败。
- 接收方异常。
- 资源最终回收。

### 9.4 ImageBitmap

验证：

- 创建。
- Transfer。
- 使用。
- Close。
- 重复 Close。
- Worker 失败后的清理。

### 9.5 OffscreenCanvas

验证：

- Transfer 成功。
- Worker 接收。
- Worker Context 初始化。
- 主线程错误访问被识别。
- Worker 销毁。
- Canvas 重建策略。

### 9.6 共享内存

SharedArrayBuffer 属于可选能力。

若使用，必须测试：

- 环境隔离要求。
- 原子操作。
- 共享访问协议。
- 数据同步。
- 竞争检测。
- 生命周期。

不得假设所有浏览器环境均支持 SharedArrayBuffer。

---

## 10. Cancellation、Timeout 与 Retry 测试

### 10.1 Cancellation

覆盖：

- Created Task Cancel。
- Queued Task Cancel。
- Scheduled Task Cancel。
- Dispatched Task Cancel。
- Running Task Cancel。
- Completed Task Cancel。
- 重复 Cancel。

### 10.2 取消竞态

验证：

- Cancel 先于 Complete。
- Complete 先于 Cancel。
- Timeout 先于 Result。
- Result 先于 Timeout。
- Worker 失败与 Cancel 同时发生。

最终状态必须符合预定义的竞争裁决规则。

### 10.3 Timeout

覆盖：

- Queue Timeout。
- Dispatch Timeout。
- Initialization Timeout。
- Execution Timeout。
- Dependency Timeout。

必须区分任务排队时间和实际执行时间。

### 10.4 Retry

验证：

- 可重试错误。
- 不可重试错误。
- 最大重试次数。
- Retry Backoff。
- Retry Delay。
- 任务幂等性。
- Worker 重建后重试。
- 重试结果关联。

### 10.5 防止重复执行

任务重试不得绕过幂等性契约。

对于无法确认上一次执行是否产生外部副作用的任务，不得自动假定重试安全。

---

## 11. Backpressure 与资源预算测试

### 11.1 Backpressure Policy

覆盖：

- Reject。
- Defer。
- Coalesce。
- Replace。
- Drop。
- Throttle。
- Cancel。

必须验证每种策略只作用于明确声明支持该策略的任务类型。

### 11.2 Latest-wins

对于声明 Latest-wins 的任务：

- 新任务可以替换尚未执行的旧任务。
- 被替换任务必须进入明确终态。
- 已经产生不可逆副作用的任务不能被当作普通待执行任务替换。

### 11.3 Queue Capacity

验证：

- 正常队列。
- 队列满。
- 并发提交。
- 容量变化。
- 清理后重新接收。

队列不能无限增长。

### 11.4 Resource Budget

覆盖：

- Worker 数量。
- Task 内存预算。
- Transfer 字节数。
- GPU 资源预算。
- 单任务预算。
- Pool 预算。
- Runtime 总预算。

### 11.5 预算超限

验证：

- 任务拒绝。
- 任务延迟。
- 任务降级。
- 任务取消。
- 资源回收。
- 预算释放。

预算释放必须与实际资源生命周期对应，不能仅因任务状态变成 Completed 就假定资源已全部释放。

---

## 12. Semantic Pipeline Worker 集成测试

### 12.1 执行模式

覆盖：

- SYNC。
- ASYNC。
- WORKER。
- AUTO。

### 12.2 结果等价

对于支持 Worker 执行的阶段：

相同输入、配置、Seed 和确定性条件下，Worker 执行结果必须满足该阶段定义的确定性等级。

### 12.3 六层语义测试

覆盖：

- Geometry Worker。
- Pattern Worker。
- Layout Worker。
- Motion Worker。
- Color Worker。
- Material Worker。

每层只验证 Worker 执行边界和结果传递，不重复 GAQ-09-02 的领域算法单元测试。

### 12.4 Snapshot 传输

验证：

- SceneSnapshot 只读语义。
- Snapshot Version。
- Content Hash。
- ChangeSet。
- 资源引用。
- 过期 Snapshot。
- 旧版本结果拒绝。

Worker 不得直接修改主线程持有的已提交 Snapshot。

### 12.5 Incremental Pipeline

验证：

- Full Execution。
- Incremental Execution。
- Targeted Execution。
- No-op Execution。

增量执行结果必须与完整执行满足语义等价。

### 12.6 过期结果保护

当 Scene 或 Pipeline Generation 已更新：

旧 Worker 结果不得覆盖当前有效结果。

---

## 13. OffscreenCanvas Worker 集成测试

### 13.1 初始化

验证：

- OffscreenCanvas 能力检测。
- Canvas Transfer。
- Worker Context 创建。
- Renderer 初始化。
- READY 消息。
- 初始化失败处理。

### 13.2 帧执行

验证：

- RENDER_FRAME 消息。
- Frame ID。
- Graph Version。
- Viewport Version。
- Frame Accepted。
- Frame Completed。
- Frame Failed。

### 13.3 Resize

验证：

- Resize Request。
- Resize Accepted。
- Resize Applied。
- Resize Failed。
- 连续 Resize 合并。
- 旧 Resize 结果拒绝。

### 13.4 Frame Queue

验证：

- 有界队列。
- Latest-wins。
- Frame Superseded。
- Frame Cancel。
- Worker Busy。
- Worker Failed。

### 13.5 故障恢复

验证：

- Worker 运行期间崩溃。
- Renderer 执行失败。
- OffscreenCanvas Context Lost。
- Worker 重建。
- Canvas 重建。
- Renderer Fallback。

Worker 内部渲染语义与输出契约仍需通过 GAQ-09-05 验证。

---

## 14. Recovery 与 Fault Injection

### 14.1 故障注入点

至少包括：

- Worker Script Load。
- Worker Initialization。
- Message Delivery。
- Message Serialization。
- Task Execution。
- Task Result Delivery。
- Worker Termination。
- Resource Transfer。
- Resource Allocation。
- Worker Pool Disposal。

### 14.2 故障场景

覆盖：

- Worker 启动失败。
- Worker 无响应。
- Worker 崩溃。
- Worker 被意外终止。
- 消息丢失。
- 消息重复。
- 任务执行异常。
- 结果返回延迟。
- 资源传输失败。
- Worker Pool 不可用。

### 14.3 Recovery Contract

验证：

1. 故障被检测。
2. 相关 Worker 标记为不可用。
3. 受影响任务被识别。
4. 可重试任务按策略重新调度。
5. 不可重试任务进入明确失败状态。
6. 资源所有权得到处理。
7. Worker Generation 更新。
8. Runtime 能够继续执行无关任务。

### 14.4 故障隔离

一个 Worker 失败不得无条件导致：

- 全部 Worker Pool 失败。
- 无关 Task 失败。
- Scene Snapshot 损坏。
- Runtime 不可恢复。
- 其他 Renderer 资源失效。

---

## 15. Determinism 与测试可复现性

### 15.1 确定性等级

沿用 GAQ-09-01：

| 等级 | 含义 |
|---|---|
| D0 | Fully Deterministic |
| D1 | Semantically Deterministic |
| D2 | Numerically Tolerant |
| D3 | Visually Tolerant |
| D4 | Environment Dependent |

### 15.2 测试控制

必须记录：

- Seed。
- Logical Clock。
- Task Submission Order。
- Worker Assignment。
- Message Sequence。
- Scheduler Decision。
- Resource Transfer。
- Retry Count。
- Final State。

### 15.3 并发复现

测试平台应支持将失败场景转换为可重放的事件序列。

不要求重放真实线程的每个 CPU 指令，但必须能够重放影响系统状态的调度和消息事件。

### 15.4 环境记录

真实 Worker 测试应记录：

- Browser。
- Browser Version。
- Operating System。
- Worker Type。
- Available APIs。
- Cross-origin Isolation 状态（适用时）。
- OffscreenCanvas 能力。
- GPU 能力（适用时）。

---

## 16. 质量指标与测试报告

### 16.1 任务指标

至少采集：

- Submitted Task Count。
- Accepted Task Count。
- Rejected Task Count。
- Completed Task Count。
- Failed Task Count。
- Cancelled Task Count。
- Retried Task Count。
- Timed-out Task Count。

### 16.2 调度指标

至少采集：

- Queue Wait Time。
- Dispatch Delay。
- Worker Utilization。
- Active Task Count。
- Queue Depth。
- Pool Size。
- Backpressure Count。
- Worker Restart Count。

### 16.3 资源指标

至少采集：

- Transfer Bytes。
- Active Transferable Count。
- Resource Allocation Count。
- Resource Release Count。
- Estimated Memory。
- Resource Leak Count。

内存估计值必须明确标记为 Estimated，不能伪装成精确测量。

### 16.4 失败报告

必须包含：

- Test Case ID。
- Task ID。
- Worker ID。
- Worker Generation。
- Message Correlation ID。
- Event Sequence。
- Seed。
- Logical Clock。
- Failure Type。
- Expected State。
- Actual State。

---

## 17. CI 执行策略

### 17.1 Fast Verification

每次提交执行：

- Task State Machine Test。
- Message Protocol Test。
- Scheduler Unit Test。
- Queue Capacity Test。
- Cancellation Test。
- Timeout Test。
- Transferable Ownership Test。
- Fake Worker Integration Test。

### 17.2 Integration Verification

在支持 Worker 的环境中执行：

- Dedicated Worker。
- Worker Pool。
- Worker Recovery。
- Pipeline Worker Execution。
- OffscreenCanvas（环境支持时）。

### 17.3 Full Verification

定期执行：

- 并发压力测试。
- 长时间运行测试。
- Worker Crash Injection。
- Message Delay/Drop/Duplicate。
- Resource Ownership。
- Backpressure。
- Worker Pool Scale。
- 多浏览器环境验证。

### 17.4 质量门禁

以下情况必须阻断发布：

- Task 状态机出现非法转换。
- 同一任务被重复执行且违反幂等契约。
- Transferable 所有权错误。
- 队列无界增长。
- 并发限制失效。
- 旧 Generation 结果覆盖新状态。
- 不可重试任务被自动重试。
- Worker 故障导致无关状态污染。
- 必需 Worker 环境测试未执行却被标记通过。

---

## 18. 验收标准

### 18.1 Task 与 Worker

- [ ] WKT-001：Task Descriptor 验证正确。
- [ ] WKT-002：Task 状态机转换正确。
- [ ] WKT-003：终态不可被迟到事件覆盖。
- [ ] WKT-004：Task Result 与 Task ID 正确关联。
- [ ] WKT-005：幂等任务重复执行符合契约。
- [ ] WKT-006：Worker 初始化流程正确。
- [ ] WKT-007：Worker 销毁流程正确。
- [ ] WKT-008：Worker Generation 能够隔离旧消息。

### 18.2 Pool 与 Scheduler

- [ ] WKT-009：Worker Pool 最小和最大数量约束有效。
- [ ] WKT-010：Pool 扩容正确。
- [ ] WKT-011：Pool 缩容正确。
- [ ] WKT-012：Task Queue 容量约束有效。
- [ ] WKT-013：调度策略符合定义。
- [ ] WKT-014：Task Dependency 正确。
- [ ] WKT-015：优先级调度具有公平性。

### 18.3 并发与协议

- [ ] WKT-016：Global Concurrency Limit 有效。
- [ ] WKT-017：Pool Concurrency Limit 有效。
- [ ] WKT-018：Worker Concurrency Limit 有效。
- [ ] WKT-019：任务认领具备原子性。
- [ ] WKT-020：并发竞态可以复现。
- [ ] WKT-021：Message Envelope 验证正确。
- [ ] WKT-022：Message Sequence 和 Correlation ID 正确。
- [ ] WKT-023：协议版本兼容策略正确。

### 18.4 资源与故障恢复

- [ ] WKT-024：Serialization 契约正确。
- [ ] WKT-025：Transferable 所有权转移正确。
- [ ] WKT-026：Transfer 后发送方不能继续使用已转移资源。
- [ ] WKT-027：Cancellation 竞态处理正确。
- [ ] WKT-028：Timeout 分类正确。
- [ ] WKT-029：Retry Policy 正确。
- [ ] WKT-030：Backpressure 策略正确。
- [ ] WKT-031：Resource Budget 超限处理正确。
- [ ] WKT-032：Worker Crash Recovery 正确。

### 18.5 Pipeline 与 OffscreenCanvas

- [ ] WKT-033：SYNC/ASYNC/WORKER/AUTO 结果符合契约。
- [ ] WKT-034：SceneSnapshot 只读传输正确。
- [ ] WKT-035：Incremental Pipeline 与 Full Pipeline 语义等价。
- [ ] WKT-036：旧 Pipeline Generation 结果被拒绝。
- [ ] WKT-037：OffscreenCanvas Transfer 正确。
- [ ] WKT-038：Worker Resize Protocol 正确。
- [ ] WKT-039：Worker Frame Queue 和 Superseded 语义正确。
- [ ] WKT-040：真实 Worker 故障恢复具备测试证据。

---

## 19. 分阶段实施计划

### Phase 1：基础任务测试

建立 Task Model、状态机、FakeClock 和 FakeWorker。

### Phase 2：调度和并发测试

建立 Pool、Queue、Scheduler、Concurrency Controller 的确定性测试。

### Phase 3：协议与资源测试

建立 Message Protocol、Serialization、Transferable 所有权测试。

### Phase 4：故障恢复测试

建立 Cancellation、Timeout、Retry、Backpressure、Worker Recovery 测试。

### Phase 5：真实环境集成

建立浏览器 Dedicated Worker、Pipeline Worker、OffscreenCanvas 集成测试和 CI 验证。

---

## 20. 禁止事项

1. 禁止只用 FakeWorker 证明真实 Worker 行为正确。
2. 禁止使用不受控制的时间延迟作为并发正确性依据。
3. 禁止任务终态被迟到消息覆盖。
4. 禁止没有幂等性声明就自动重试任务。
5. 禁止忽略 Transferable 的所有权转移。
6. 禁止将 Worker 终止等同于资源自动释放。
7. 禁止无界 Task Queue。
8. 禁止并发控制仅依赖 Worker 数量。
9. 禁止将估算内存当成精确内存测量。
10. 禁止将 SharedArrayBuffer 当作默认可用能力。
11. 禁止将 Worker 隔离等同于完整安全沙箱。
12. 禁止旧 Worker Generation 的结果覆盖新状态。
13. 禁止取消已提交 GPU 命令时宣称命令必然被撤销。
14. 禁止将环境不支持的测试标记为 Passed。
15. 禁止把 Proposed 规范描述为已完成压力测试。

---

## 21. 架构决策记录（ADR）

### ADR-WKT-001：并发测试必须具备确定性控制能力

**决策：** 使用可控时钟、调度器和事件序列验证并发状态转换。

### ADR-WKT-002：Task 状态机是测试核心

**决策：** 所有任务操作必须验证状态转换合法性和终态保护。

### ADR-WKT-003：Worker Generation 隔离旧消息

**决策：** 每次 Worker 重建必须创建新 Generation，迟到消息不能影响新实例。

### ADR-WKT-004：Transferable 所有权必须显式验证

**决策：** 资源转移、使用和释放必须具有完整测试证据。

### ADR-WKT-005：重试必须受幂等性约束

**决策：** 非幂等任务不得自动重试，除非具有额外的去重和副作用恢复机制。

### ADR-WKT-006：Backpressure 是正确性要求

**决策：** Worker 系统必须对队列、并发和资源预算实施有界控制。

### ADR-WKT-007：Mock 与真实 Worker 分层验证

**决策：** Mock 用于确定性单元和契约测试，真实 Worker 用于环境和集成验证。

### ADR-WKT-008：Worker 故障必须隔离

**决策：** 单 Worker 故障不能无条件污染 Runtime、Scene 或其他任务。

---

## 22. 冻结建议

建议确立以下基线：

1. Worker 和 Task 必须具有明确生命周期。
2. Task 状态转换必须可验证。
3. Scheduler 必须实施有界队列和并发控制。
4. 消息协议必须版本化。
5. Transferable 必须遵循显式所有权转移。
6. Cancellation、Timeout、Retry 必须分离定义。
7. 重试必须受幂等性约束。
8. Worker Generation 必须隔离旧消息。
9. Backpressure 必须成为正式系统能力。
10. Worker 故障必须具备隔离与恢复策略。
11. Pipeline Worker 执行必须与同步执行满足语义契约。
12. 真实 Worker 环境必须纳入集成验证。

**当前状态：V1.0 / Proposed。**

本规范定义测试要求，不代表 Worker Pool、并发控制或 OffscreenCanvas 已完成真实压力测试。

---

## 23. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 已生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 已生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 已生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 已生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 本篇完成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 6 篇，剩余 4 篇。**

下一篇：GAQ-09-07《视觉回归、图像比较与确定性测试规范》。