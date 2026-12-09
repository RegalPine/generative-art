# GAQ-12-05：实施进度、资源与交付状态监控规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-12-05 |
| 规范名称 | 实施进度、资源与交付状态监控规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-12：分阶段实施与验收 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | M0～M8 全部实施阶段 |
| 前置规范 | GAQ-12-01、GAQ-12-02、GAQ-12-03、GAQ-12-04 |
| 关联规范 | GAQ-00～GAQ-11 |

---

## 1. 规范目的

### 1.1 建设目标

建立覆盖实施全过程的进度、资源和交付状态监控体系，将分阶段实施计划、工作包、工程任务、依赖关系、风险和验收证据整合为统一的项目执行视图。

本规范重点解决：

1. 如何定义项目进度和完成度。
2. 如何持续采集任务实际状态。
3. 如何识别关键路径和进度偏差。
4. 如何估计剩余工作量和交付时间。
5. 如何监控人力、技术、测试环境和计算资源。
6. 如何识别阻塞、依赖延迟和资源瓶颈。
7. 如何判断阶段健康度。
8. 如何形成可信的交付预测和治理报告。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Evidence-based Progress | 进度必须有交付证据支持 |
| Outcome-oriented | 以可验收成果衡量完成度 |
| Dependency-aware | 进度计算必须考虑依赖关系 |
| Quality-aware | 实现完成不等于质量验收完成 |
| Capacity-aware | 计划必须考虑实际资源容量 |
| Continuous Monitoring | 持续更新关键状态 |
| Forecast Transparency | 预测必须说明假设和置信程度 |
| No False Precision | 不制造缺乏依据的精确工期 |
| Historical Traceability | 保留计划和实际状态变化历史 |

### 1.3 与前置规范的关系

- GAQ-12-01：定义阶段路线和总体交付目标。
- GAQ-12-02：定义 Work Package、Task 和依赖。
- GAQ-12-03：定义验收条件和质量证据。
- GAQ-12-04：定义风险、回退和变更控制。
- GAQ-12-05：定义执行状态、进度监控、资源容量和交付预测。

整体关系：

`Plan → Work Breakdown → Execution → Progress Collection → Health Analysis → Forecast → Governance Decision`

---

## 2. 项目监控本体

### 2.1 核心对象

监控体系包含以下核心对象：

| 对象 | 定义 |
|---|---|
| Program | 整体工程计划 |
| Phase | 实施阶段 |
| Workstream | 专业工作流 |
| Work Package | 可独立验收的交付单元 |
| Work Task | 具体执行任务 |
| Milestone | 关键里程碑 |
| Dependency | 任务或交付依赖 |
| Resource | 可用于执行工作的资源 |
| Capacity | 特定时间范围内的可用资源容量 |
| Progress Record | 某一时点的执行进度记录 |
| Blocker | 阻止工作继续推进的问题 |
| Forecast | 基于当前状态的交付预测 |
| Health Assessment | 阶段或项目健康度评价 |
| Delivery Report | 交付状态报告 |

### 2.2 监控层级

```text
Program
  |
  +-- Phase
        |
        +-- Workstream
              |
              +-- Work Package
                    |
                    +-- Work Task
                          |
                          +-- Subtask
                          |
                          +-- Verification Task
```

监控必须支持从 Program 向下钻取，也必须支持从 Task 汇总到 Work Package、Phase 和 Program。

### 2.3 状态与进度分离

必须严格区分：

- Work Status：工作当前处于什么状态。
- Progress：工作完成到什么程度。
- Verification Status：工作是否经过验证。
- Acceptance Status：交付是否被正式接受。
- Health Status：工作或阶段是否健康。
- Forecast Status：是否有按计划交付的可能。

例如：

一个 Work Package 可以处于 `Implemented`，进度为 100%，但尚未完成测试，验收状态仍然是 `Not Evaluated`。

因此，不得仅凭进度百分比认定交付完成。

---

## 3. 统一状态模型

### 3.1 Work Package 状态

继承 GAQ-12-02：

- Planned
- Ready
- In Progress
- Blocked
- Implemented
- Verified
- Accepted
- Deferred
- Cancelled

### 3.2 Work Task 状态

建议统一为：

- Backlog
- Ready
- In Progress
- In Review
- Blocked
- Implemented
- Verified
- Done
- Deferred
- Cancelled

Task 的 `Done` 不自动意味着所属 Work Package 已验收。

### 3.3 Milestone 状态

```typescript
type MilestoneStatus =
  | "planned"
  | "approaching"
  | "at-risk"
  | "achieved"
  | "missed"
  | "cancelled";
```

Milestone Achieved 必须具备相应的交付证据。

### 3.4 Blocker 状态

```typescript
type BlockerStatus =
  | "identified"
  | "triaged"
  | "assigned"
  | "resolving"
  | "resolved"
  | "verified"
  | "closed";
```

Blocker 解决与验证应当分开。

### 3.5 状态一致性规则

1. Cancelled 任务不能计入正常完成量。
2. Deferred 任务不能直接视为已完成。
3. Blocked 任务不能仅通过调整进度百分比解除阻塞。
4. Implemented 不能自动升级为 Verified。
5. Verified 不能自动升级为 Accepted。
6. 任务状态必须与实际交付证据一致。
7. 状态变化必须保留时间和操作者信息。

---

## 4. 进度度量模型

### 4.1 进度的定义

Progress 表示工作相对于明确交付目标的完成程度。

进度必须基于可验证的工作成果，而不是投入时间或主观感受。

### 4.2 进度度量方法

| 方法 | 说明 | 适用情况 |
|---|---|---|
| Milestone-based | 基于里程碑完成情况 | 阶段交付 |
| Deliverable-based | 基于交付物完成情况 | Work Package |
| Task-based | 基于任务完成情况 | 工程任务 |
| Weighted Completion | 按权重汇总 | 项目整体 |
| Evidence-based | 根据证据判定 | 验收和质量门禁 |

不建议单独使用时间投入比例估算完成度。

### 4.3 Work Task 进度

任务可采用以下简单状态映射：

| 状态 | 建议进度 |
|---|---:|
| Backlog | 0% |
| Ready | 0% |
| In Progress | 1%～89% |
| In Review | 90%～99% |
| Implemented | 100% |
| Verified | 100% |
| Done | 100% |

以上仅是显示层建议。

实际进度应结合任务拆分和交付物状态计算，不能因为任务进入 In Progress 就自动赋予固定百分比。

### 4.4 Work Package 进度

对于具备明确交付物和验收项的 Work Package：

\[
P_{WP} =
\frac{\sum_{i=1}^{n}w_i p_i}
{\sum_{i=1}^{n}w_i}
\]

其中：

- \(p_i\)：交付项完成比例。
- \(w_i\)：交付项权重。
- \(P_{WP}\)：Work Package 进度。

权重应在实施前确定，不能在项目后期为了提高完成度而随意修改。

### 4.5 Phase 进度

Phase 进度应基于其 Work Package 权重汇总：

\[
P_{Phase} =
\frac{\sum_{i=1}^{n}w_iP_{WP_i}}
{\sum_{i=1}^{n}w_i}
\]

必须同时显示：

- 计划进度。
- 实际进度。
- 验收完成度。
- 阻塞工作量。
- 未完成关键任务。

### 4.6 Program 进度

Program 进度不应简单按阶段数量平均计算。

应采用工作包或阶段交付价值权重进行汇总，并单独显示关键路径完成情况。

阶段权重必须在计划基线中确定。

### 4.7 进度与验收完成度分离

定义：

- Implementation Progress。
- Verification Progress。
- Acceptance Progress。

例如：

| 指标 | 结果 |
|---|---:|
| Implementation Progress | 100% |
| Verification Progress | 80% |
| Acceptance Progress | 60% |

该状态说明实现工作已完成，但验证和正式验收仍未结束。

---

## 5. 进度基线与偏差分析

### 5.1 计划基线

每个 Phase 和 Work Package 应建立计划基线：

- 计划开始时间。
- 计划结束时间。
- 预计工期。
- 预计工作量。
- 任务依赖。
- 资源假设。
- 关键里程碑。
- 验收条件。

基线更新必须经过 GAQ-12-04 的变更控制。

### 5.2 计划与实际

需要持续比较：

- Planned Start vs Actual Start。
- Planned Finish vs Actual Finish。
- Planned Duration vs Actual Duration。
- Planned Effort vs Actual Effort。
- Planned Progress vs Actual Progress。
- Planned Deliverables vs Actual Deliverables。

### 5.3 进度偏差

\[
SV = EV - PV
\]

其中：

- \(EV\)：Earned Value，已完成工作对应的计划价值。
- \(PV\)：Planned Value，计划应完成的工作价值。
- \(SV\)：Schedule Variance。

\[
SPI = \frac{EV}{PV}
\]

其中 SPI 为 Schedule Performance Index。

解释：

| SPI | 说明 |
|---|---|
| 大于 1 | 当前进度领先计划 |
| 等于 1 | 当前进度符合计划 |
| 小于 1 | 当前进度落后计划 |

当 PV 为零时，SPI 不应计算。

### 5.4 Earned Value 使用限制

EVM 仅适用于具有合理计划价值和工作量估算的任务。

对于研究性任务、艺术探索、未知技术验证和不确定性较高的 Spike，不应伪造 Earned Value。

这些任务应采用里程碑和证据驱动的状态管理。

### 5.5 进度偏差等级

初始建议：

| 偏差 | 状态 |
|---|---|
| 0～5% | Normal |
| 大于 5%～10% | Watch |
| 大于 10%～20% | At Risk |
| 大于 20% | Critical |

偏差计算必须说明比较口径和时间窗口。

上述阈值是初始治理建议，必须根据项目实际周期校准。

---

## 6. 关键路径与交付预测

### 6.1 关键路径模型

继承 GAQ-12-02 的依赖 DAG 和关键路径定义。

每项任务至少具备：

- Duration Estimate。
- Predecessors。
- Successors。
- Earliest Start。
- Earliest Finish。
- Latest Start。
- Latest Finish。
- Total Float。

### 6.2 关键路径监控

必须持续识别：

- 当前关键路径。
- 关键路径任务状态。
- 关键路径上的阻塞。
- 关键路径依赖风险。
- 关键路径变更。
- 关键路径总工期变化。

关键路径可能随实际执行和依赖变化而改变。

不能在项目启动时计算一次后长期不更新。

### 6.3 关键路径与资源约束

传统关键路径只考虑任务依赖，不一定考虑资源竞争。

因此还需要分析：

- 多任务争用同一开发资源。
- 多任务争用 GPU 测试环境。
- 多任务争用浏览器测试设备。
- 外部依赖排队。
- 集成测试窗口冲突。

当资源约束明显时，应结合资源受限调度分析，而不能只看依赖 DAG。

### 6.4 交付预测

预测应区分：

- Baseline Forecast：基于原始计划。
- Current Forecast：基于当前状态。
- Risk-adjusted Forecast：纳入风险后的预测。
- Scenario Forecast：不同资源和范围假设下的情景预测。

### 6.5 三点估算

对于不确定任务，可以使用：

\[
E = \frac{O+4M+P}{6}
\]

其中：

- \(O\)：乐观估计。
- \(M\)：最可能估计。
- \(P\)：悲观估计。

该公式用于初步估算，不代表真实概率分布，也不能替代实际历史数据。

### 6.6 预测置信度

| 置信等级 | 条件 |
|---|---|
| High | 任务边界清晰，依赖稳定，历史数据充分 |
| Medium | 部分任务存在不确定性 |
| Low | 依赖未稳定，技术验证不足，工作量未知 |
| Unavailable | 缺乏有效数据，不能给出可信预测 |

低置信度预测应明确展示假设和风险，而不是提供伪精确日期。

---

## 7. 资源治理模型

### 7.1 资源分类

| 类别 | 内容 |
|---|---|
| Human Resource | 开发、架构、测试、设计、文档和审查人员 |
| Engineering Resource | 开发环境、构建系统、CI Runner |
| Test Resource | 浏览器、设备、GPU 测试环境 |
| Compute Resource | CPU、GPU、内存、存储 |
| External Resource | 外部 API、服务、第三方依赖 |
| Time Resource | 开发时间、测试窗口、发布窗口 |
| Knowledge Resource | 技术文档、规范、实验结果 |

### 7.2 Resource Model

```typescript
interface ResourceDescriptor {
  id: string;

  name: string;

  type:
    | "human"
    | "engineering"
    | "test"
    | "compute"
    | "external"
    | "time"
    | "knowledge";

  capacityUnit: string;

  totalCapacity?: number;
  availableCapacity?: number;

  constraints: string[];

  status:
    | "available"
    | "limited"
    | "unavailable"
    | "reserved";

  metadata?: Record<string, unknown>;
}
```

### 7.3 Resource Allocation

资源分配需要考虑：

- 任务优先级。
- 关键路径。
- 专业能力。
- 任务复杂度。
- 资源可用时间。
- 并行工作限制。
- 资源冲突。
- 资源切换成本。

### 7.4 人力容量

建议采用：

\[
Capacity_{available} =
Capacity_{nominal}
-
Capacity_{unavailable}
-
Capacity_{reserved}
\]

实际可用容量还需要考虑：

- 会议和沟通。
- 审查与返工。
- 学习和技术研究。
- 维护任务。
- 突发问题处理。

不能把名义工作时间全部视为有效开发时间。

### 7.5 资源利用率

\[
Utilization =
\frac{AllocatedCapacity}{AvailableCapacity}
\]

高利用率不一定意味着高效率。

持续接近满负荷可能造成：

- 阻塞积累。
- 任务切换增加。
- 缺乏应急能力。
- 审查排队。
- 质量下降。

因此必须保留合理缓冲容量。

### 7.6 单人和小团队场景

如果项目由单人或极小团队推进：

- 不应虚构人员分工。
- 可以按角色区分工作类型。
- 必须考虑开发、审查、测试和文档之间的切换成本。
- 不应假定多个角色能够完全并行。
- 应控制同时处于 In Progress 的任务数量。

---

## 8. 资源冲突与容量管理

### 8.1 资源冲突类型

- Human Capacity Conflict。
- GPU Device Conflict。
- Browser Test Conflict。
- CI Runner Queue。
- External Service Quota。
- Memory Capacity Conflict。
- Storage Capacity Conflict。
- Integration Window Conflict。

### 8.2 Resource Conflict Record

```typescript
interface ResourceConflict {
  id: string;

  resourceId: string;

  affectedWorkItems: string[];

  conflictType:
    | "capacity"
    | "availability"
    | "exclusive-access"
    | "quota"
    | "environment";

  severity: "critical" | "high" | "medium" | "low";

  detectedAt: string;

  resolutionStrategy:
    | "reschedule"
    | "reallocate"
    | "reduce-concurrency"
    | "increase-capacity"
    | "use-alternative"
    | "defer";

  status:
    | "open"
    | "resolving"
    | "resolved";
}
```

### 8.3 容量预警

当预计资源需求超过可用容量时，应产生 Capacity Warning。

对于关键资源，应设置：

- Normal Capacity。
- Warning Threshold。
- Critical Threshold。
- Recovery Threshold。

预警阈值应通过实际使用数据校准。

### 8.4 资源不足的处置

按以下顺序考虑：

1. 减少非关键任务并发。
2. 调整任务优先级。
3. 调整测试窗口。
4. 采用替代资源。
5. 调整交付范围。
6. 增加资源容量。

不得通过隐藏资源瓶颈或虚报任务完成状态维持计划表面正常。

---

## 9. 阻塞与依赖监控

### 9.1 Blocker 定义

Blocker 是导致任务无法按照既定条件继续推进的现实阻碍。

典型来源：

- 前置任务未完成。
- 契约尚未确定。
- 环境不可用。
- 依赖版本不兼容。
- 测试失败。
- 缺少必要资源。
- 关键决策未批准。
- 技术路线未验证。

### 9.2 Blocker 模型

```typescript
interface BlockerRecord {
  id: string;

  title: string;
  description: string;

  affectedWorkItems: string[];

  category:
    | "dependency"
    | "technical"
    | "resource"
    | "environment"
    | "decision"
    | "quality"
    | "external";

  severity: "critical" | "high" | "medium" | "low";

  owner: string;

  identifiedAt: string;
  targetResolutionAt?: string;

  status:
    | "identified"
    | "triaged"
    | "assigned"
    | "resolving"
    | "resolved"
    | "verified"
    | "closed";

  resolution?: string;
}
```

### 9.3 阻塞时间

需要记录：

- First Blocked At。
- Last Blocked At。
- Resolved At。
- Total Blocked Duration。
- Number of Blocking Episodes。

### 9.4 阻塞治理指标

| 指标 | 说明 |
|---|---|
| Open Blockers | 当前未解决阻塞数量 |
| Critical Blockers | 关键阻塞数量 |
| Blocked Work Ratio | 被阻塞工作量占比 |
| Average Blocked Time | 平均阻塞时间 |
| Blocker Aging | 阻塞持续时间 |
| Reopened Blockers | 重新打开的阻塞数量 |

### 9.5 依赖健康度

依赖状态分为：

- Healthy。
- At Risk。
- Blocked。
- Resolved。

依赖健康度必须与实际依赖方状态一致，不能只依据计划完成日期推断。

---

## 10. 交付状态监控

### 10.1 交付对象

交付监控对象包括：

- Specification。
- Domain Model。
- Runtime Component。
- Renderer Backend。
- Worker Component。
- Adapter Package。
- Test Suite。
- Build Artifact。
- Documentation。
- NPM Package。
- Release Artifact。

### 10.2 Delivery Item

```typescript
interface DeliveryItem {
  id: string;

  name: string;

  type:
    | "specification"
    | "domain-model"
    | "runtime-component"
    | "renderer"
    | "worker"
    | "adapter"
    | "test-suite"
    | "build-artifact"
    | "documentation"
    | "package"
    | "release";

  workPackageId: string;

  plannedAt?: string;
  deliveredAt?: string;

  implementationStatus: string;
  verificationStatus: string;
  acceptanceStatus: string;

  evidenceIds: string[];

  version?: string;
  commitId?: string;

  status:
    | "planned"
    | "in-progress"
    | "delivered"
    | "verified"
    | "accepted"
    | "rejected"
    | "deferred";
}
```

### 10.3 交付状态链

```text
Planned
   |
   v
In Progress
   |
   v
Implemented
   |
   v
Delivered
   |
   v
Verified
   |
   v
Accepted
```

失败或延期必须保留相应状态和原因。

### 10.4 交付证据

每个关键交付项应关联：

- Specification ID。
- Work Package ID。
- Commit。
- Build ID。
- Test Run ID。
- Environment。
- Verification Result。
- Acceptance Decision。

证据要求继承 GAQ-12-03。

---

## 11. 阶段健康度评价

### 11.1 Health Assessment

Phase Health 用于评估当前阶段能否按预期完成交付。

必须综合考虑：

- 进度。
- 质量。
- 依赖。
- 风险。
- 资源。
- 阻塞。
- 验收准备度。

### 11.2 健康状态

| 状态 | 说明 |
|---|---|
| Green | 当前状态健康 |
| Yellow | 存在需要关注的问题 |
| Orange | 交付目标受到明显威胁 |
| Red | 阶段目标很可能无法按当前计划完成 |
| Unknown | 缺乏足够证据判断 |

### 11.3 健康度维度

| 维度 | 关注内容 |
|---|---|
| Schedule Health | 计划和实际进度 |
| Quality Health | 缺陷、测试、质量门禁 |
| Dependency Health | 关键依赖状态 |
| Risk Health | Critical/High 风险 |
| Resource Health | 容量和资源冲突 |
| Delivery Health | 交付物完成情况 |
| Acceptance Readiness | 验收准备度 |

### 11.4 健康度判定

不建议仅通过加权平均得出 Health Status。

例如：

- 核心语义错误不能被良好的进度指标抵消。
- Critical Blocker 不能被大量已完成的低优先级任务抵消。
- 关键验收失败不能被文档完成度抵消。

因此采用规则优先、指标辅助的判定模型。

### 11.5 健康状态降级规则

以下情况可触发 Orange 或 Red：

- 关键路径任务严重延迟。
- Critical 风险已发生。
- 关键依赖不可用。
- 核心质量门禁失败。
- 资源容量不足以完成剩余关键工作。
- 阶段关键交付物无法按计划完成。

状态恢复必须有证据支持。

---

## 12. 交付预测与情景分析

### 12.1 Forecast Model

```typescript
interface DeliveryForecast {
  id: string;

  targetId: string;

  forecastType:
    | "baseline"
    | "current"
    | "risk-adjusted"
    | "scenario";

  estimatedStart?: string;
  estimatedFinish?: string;

  remainingEffort?: number;
  effortUnit?: string;

  confidence:
    | "high"
    | "medium"
    | "low"
    | "unavailable";

  assumptions: string[];
  risks: string[];

  generatedAt: string;
}
```

### 12.2 情景分析

至少支持：

- Current Capacity Scenario。
- Reduced Capacity Scenario。
- Increased Capacity Scenario。
- Scope Reduction Scenario。
- Dependency Delay Scenario。
- Risk Realization Scenario。

### 12.3 预测约束

- 预测必须使用当前任务和依赖状态。
- 预测必须说明资源假设。
- 预测必须说明未验证的技术假设。
- 预测必须区分确定日期和估算日期。
- 预测必须保留生成时的状态快照。
- 预测不能自动改变批准的计划基线。

### 12.4 预测与实际比较

每次预测完成后，应保留：

- Forecast Date。
- Forecast Finish。
- Actual Finish。
- Forecast Error。
- Assumptions。
- Confidence。

通过历史预测误差逐步改进估算方法。

---

## 13. 监控数据采集与更新策略

### 13.1 数据来源

监控数据可来自：

- Git Repository。
- Pull Request。
- Issue Tracker。
- Project Management System。
- CI/CD。
- Test Runner。
- Build System。
- Release Registry。
- 人工状态更新。
- 风险和变更登记。

### 13.2 数据权威性

不同数据应有明确的权威来源：

| 数据 | 权威来源 |
|---|---|
| Commit | Git |
| PR Review | Code Hosting Platform |
| Build Result | CI/CD |
| Test Result | Test Runner |
| Package Version | Package Manifest/Registry |
| Acceptance Decision | Acceptance Record |
| Work Status | Project Tracker |
| Risk Status | Risk Register |
| Change Approval | Change Decision Record |

人工状态更新不能覆盖自动化工具提供的原始执行结果。

### 13.3 更新频率

| 数据类型 | 更新策略 |
|---|---|
| Task Status | 事件触发或工作日更新 |
| Blocker | 发生变化时立即更新 |
| Build/Test | 每次执行完成后 |
| Risk | 风险变化或定期复查 |
| Dependency | 依赖变化时 |
| Milestone | 关键节点更新 |
| Forecast | 状态显著变化时 |
| Phase Health | 定期评估和事件触发 |

### 13.4 数据质量

监控数据必须检查：

- 完整性。
- 一致性。
- 时效性。
- 来源可信度。
- 重复记录。
- 状态冲突。
- 过期信息。

缺少必要数据时，应显示 Unknown，而不是自动补全为正常状态。

---

## 14. 项目监控架构

### 14.1 逻辑架构

```text
Execution Sources
       |
       v
Data Collectors
       |
       v
Event Normalizer
       |
       v
Project State Store
       |
       +-------------------+
       |                   |
       v                   v
Progress Analyzer    Resource Analyzer
       |                   |
       v                   v
Dependency Analyzer  Blocker Analyzer
       |                   |
       +---------+---------+
                 |
                 v
          Health Analyzer
                 |
                 v
         Forecast Engine
                 |
                 v
        Reporting & Dashboard
```

### 14.2 模块职责

| 模块 | 职责 |
|---|---|
| Data Collector | 采集项目执行数据 |
| Event Normalizer | 统一事件格式 |
| State Store | 保存项目状态快照 |
| Progress Analyzer | 计算工作进度 |
| Dependency Analyzer | 分析依赖和关键路径 |
| Resource Analyzer | 分析资源容量 |
| Blocker Analyzer | 识别阻塞 |
| Health Analyzer | 计算阶段健康状态 |
| Forecast Engine | 生成交付预测 |
| Reporting | 生成治理报告 |

### 14.3 事件模型

建议事件：

- `task.created`
- `task.status.changed`
- `work-package.progress.updated`
- `milestone.approaching`
- `milestone.missed`
- `blocker.created`
- `blocker.resolved`
- `dependency.at-risk`
- `resource.capacity.warning`
- `risk.escalated`
- `delivery.verified`
- `delivery.accepted`
- `phase.health.changed`
- `forecast.updated`

所有事件应包含：

- Event ID。
- Event Type。
- Aggregate ID。
- Occurred At。
- Recorded At。
- Source。
- Correlation ID。
- Payload Version。

---

## 15. 项目仪表盘规范

### 15.1 总览视图

Program Dashboard 至少展示：

- 总体实施进度。
- 验证完成度。
- 验收完成度。
- 当前阶段。
- 阶段健康状态。
- 关键里程碑。
- 关键路径。
- Critical/High 风险。
- 当前阻塞。
- 资源容量。
- 预计交付时间。
- 最近重大变更。

### 15.2 阶段视图

Phase Dashboard 展示：

- 阶段目标。
- Work Package 状态。
- 阶段进度。
- 阶段质量。
- 阶段依赖。
- 阶段风险。
- 阶段阻塞。
- 阶段验收准备度。
- 阶段预计结束时间。

### 15.3 工作包视图

Work Package Dashboard 展示：

- 规范引用。
- 交付物。
- 任务状态。
- 任务依赖。
- 进度。
- 测试和验收。
- 证据。
- 负责人。
- 风险和阻塞。

### 15.4 资源视图

Resource Dashboard 展示：

- 总容量。
- 已分配容量。
- 可用容量。
- 资源冲突。
- 等待队列。
- 资源预警。
- 关键资源使用趋势。

### 15.5 关键路径视图

展示：

- 当前关键路径。
- 关键任务。
- 剩余工期。
- Float。
- 阻塞任务。
- 风险依赖。
- 路径变化历史。

### 15.6 告警视图

告警应区分：

- Critical。
- High。
- Medium。
- Low。

同一根因导致的多项告警应进行聚合，避免告警泛滥。

---

## 16. 指标体系

### 16.1 进度指标

- Program Progress。
- Phase Progress。
- Work Package Completion。
- Task Completion。
- Verification Completion。
- Acceptance Completion。
- Schedule Variance。
- Schedule Performance Index。

### 16.2 交付指标

- Planned Deliverables。
- Delivered Items。
- Verified Items。
- Accepted Items。
- Deferred Items。
- Rejected Items。
- Delivery Lead Time。

### 16.3 资源指标

- Available Capacity。
- Allocated Capacity。
- Resource Utilization。
- Capacity Shortage。
- Resource Conflict Count。
- Resource Queue Time。

### 16.4 阻塞指标

- Open Blockers。
- Critical Blockers。
- Average Blocked Duration。
- Blocked Work Ratio。
- Blocker Reopen Rate。

### 16.5 预测指标

- Forecast Accuracy。
- Forecast Error。
- Remaining Effort。
- Estimated Completion Date。
- Forecast Confidence。

### 16.6 指标使用原则

1. 指标必须有明确计算口径。
2. 不同阶段的指标应保持可比性。
3. 指标异常必须允许追溯到原始数据。
4. 不得仅以任务数量评价工程产出。
5. 不得通过拆分大量微小任务人为提高完成率。
6. 不得通过降低验收要求改善表面进度。
7. 指标应服务于决策，而不是成为新的形式主义负担。

---

## 17. 数据模型与 API 建议

### 17.1 核心模型

建议统一：

- `ProgramSnapshot`
- `PhaseSnapshot`
- `WorkPackageSnapshot`
- `TaskSnapshot`
- `MilestoneRecord`
- `ProgressRecord`
- `ResourceSnapshot`
- `ResourceAllocation`
- `ResourceConflict`
- `BlockerRecord`
- `DeliveryItem`
- `DeliveryForecast`
- `HealthAssessment`
- `MonitoringEvent`

### 17.2 ProgressRecord

```typescript
interface ProgressRecord {
  id: string;

  targetId: string;

  targetType:
    | "program"
    | "phase"
    | "workstream"
    | "work-package"
    | "task";

  implementationProgress: number;
  verificationProgress: number;
  acceptanceProgress: number;

  plannedProgress?: number;

  progressMethod:
    | "milestone"
    | "deliverable"
    | "task"
    | "weighted"
    | "evidence";

  evidenceIds: string[];

  recordedAt: string;
  recordedBy: string;

  source:
    | "manual"
    | "automated"
    | "derived";
}
```

### 17.3 核心 API

```typescript
interface ProjectMonitoringService {
  getProgramSnapshot(): Promise<ProgramSnapshot>;

  getPhaseSnapshot(
    phaseId: string
  ): Promise<PhaseSnapshot>;

  getWorkPackageSnapshot(
    workPackageId: string
  ): Promise<WorkPackageSnapshot>;

  getProgress(
    targetId: string
  ): Promise<ProgressRecord>;

  getCriticalPath(
    targetId: string
  ): Promise<CriticalPathResult>;

  getResourceSnapshot(): Promise<ResourceSnapshot>;

  getBlockers(
    filters?: BlockerQuery
  ): Promise<BlockerRecord[]>;

  getDeliveryForecast(
    targetId: string
  ): Promise<DeliveryForecast>;

  getHealthAssessment(
    targetId: string
  ): Promise<HealthAssessment>;

  generateReport(
    targetId: string
  ): Promise<DeliveryReport>;
}
```

具体 API 实现应根据最终工程平台确定，本规范不要求立即建设独立项目管理产品。

---

## 18. 监控测试与质量验证

### 18.1 单元测试

验证：

- 进度计算。
- 权重汇总。
- 状态映射。
- 资源容量计算。
- 利用率计算。
- 关键路径算法。
- 预测结果。
- 健康状态规则。

### 18.2 契约测试

验证：

- Project Snapshot Schema。
- Task Status Contract。
- Progress Record Contract。
- Resource Contract。
- Blocker Contract。
- Forecast Contract。
- Monitoring Event Contract。

### 18.3 集成测试

验证：

- Git 与任务状态集成。
- CI/CD 与测试证据集成。
- 风险和阻塞状态集成。
- 变更与基线更新集成。
- 验收状态与交付状态集成。

### 18.4 属性测试

重点验证：

- 完成的子任务不能导致父任务完成度下降，除非任务范围或权重发生正式变更。
- 取消任务不得被计入正常完成量。
- 依赖 DAG 不得产生循环关键路径。
- 不可用资源不能被计入可用容量。
- 预测必须保留输入快照。
- 同一输入和算法版本应得到可重复的计算结果。

### 18.5 历史回放测试

使用历史项目事件重新计算：

- 进度变化。
- 阶段健康度。
- 关键路径。
- 交付预测。
- 阻塞持续时间。

用于验证监控模型的稳定性和可解释性。

---

## 19. 监控验收标准

使用 `PMO`（Progress Monitoring & Operations）作为验收编号前缀。

| 编号范围 | 验收主题 |
|---|---|
| PMO-001～005 | 统一状态模型 |
| PMO-006～010 | 进度计算 |
| PMO-011～015 | 计划基线和偏差 |
| PMO-016～020 | 关键路径与预测 |
| PMO-021～025 | 资源和容量 |
| PMO-026～030 | 阻塞与依赖 |
| PMO-031～035 | 交付状态和阶段健康度 |
| PMO-036～040 | 数据采集、报告和审计 |

### 19.1 必须满足的验收条件

- PMO-001：Program、Phase、Work Package 和 Task 具有统一标识。
- PMO-002：工作状态与进度分离。
- PMO-003：实现、验证和验收状态分离。
- PMO-004：状态变化保留历史记录。
- PMO-005：不同层级能够进行一致的状态汇总。
- PMO-006：进度计算必须有明确方法。
- PMO-007：Work Package 进度必须关联交付项。
- PMO-008：阶段进度必须考虑工作包权重。
- PMO-009：Program 进度不得简单按阶段数量平均。
- PMO-010：进度数据必须具有证据或来源。
- PMO-011：计划基线必须具有版本。
- PMO-012：实际进度必须能够与计划比较。
- PMO-013：进度偏差必须有明确计算口径。
- PMO-014：EVM 使用必须满足数据前提。
- PMO-015：基线变化必须经过变更控制。
- PMO-016：关键路径必须基于依赖关系计算。
- PMO-017：关键路径变化必须能够追踪。
- PMO-018：资源约束必须纳入必要的进度分析。
- PMO-019：交付预测必须说明假设。
- PMO-020：低置信度预测必须明确标记。
- PMO-021：资源必须具有类型和容量单位。
- PMO-022：可用容量不得超过实际可用资源。
- PMO-023：资源利用率必须具有明确计算口径。
- PMO-024：资源冲突必须能够登记和追踪。
- PMO-025：资源不足必须触发相应预警。
- PMO-026：Blocker 必须具有责任人。
- PMO-027：阻塞状态必须能够追踪。
- PMO-028：阻塞持续时间必须可计算。
- PMO-029：关键依赖必须具有健康状态。
- PMO-030：依赖失效必须触发影响分析。
- PMO-031：交付物必须具有明确状态链。
- PMO-032：交付物必须关联 Work Package。
- PMO-033：关键交付物必须关联证据。
- PMO-034：阶段健康度必须综合多维信息。
- PMO-035：关键质量失败不得被进度指标抵消。
- PMO-036：数据采集必须标记权威来源。
- PMO-037：监控数据必须检查时效性。
- PMO-038：缺失数据不得自动解释为正常。
- PMO-039：监控报告必须支持历史追溯。
- PMO-040：关键预测和健康状态必须能够解释其依据。

---

## 20. 分阶段实施计划

### Phase A：统一监控数据模型

交付：

- Program Snapshot。
- Phase Snapshot。
- Work Package Snapshot。
- Task Snapshot。
- Milestone Model。
- Monitoring Event。

### Phase B：进度与偏差分析

交付：

- Progress Calculator。
- Progress Aggregator。
- Baseline Manager。
- Schedule Variance Analyzer。

### Phase C：依赖、资源与阻塞分析

交付：

- Critical Path Analyzer。
- Resource Capacity Analyzer。
- Resource Conflict Detector。
- Blocker Tracker。

### Phase D：健康度与交付预测

交付：

- Phase Health Analyzer。
- Delivery Forecast Engine。
- Scenario Analyzer。
- Forecast History。

### Phase E：仪表盘与治理报告

交付：

- Program Dashboard。
- Phase Dashboard。
- Work Package Dashboard。
- Resource Dashboard。
- Delivery Report。

---

## 21. 禁止事项

1. 禁止仅根据投入时间计算完成度。
2. 禁止将实现完成、验证通过和正式验收混为一谈。
3. 禁止使用未经批准的权重调整美化进度。
4. 禁止通过拆分微小任务制造虚假完成率。
5. 禁止在缺少数据时给出伪精确的交付日期。
6. 禁止忽略关键路径上的阻塞。
7. 禁止将名义资源容量视为实际可用容量。
8. 禁止把高资源利用率当作高效率的充分证据。
9. 禁止通过降低质量门禁改善进度表现。
10. 禁止将已取消或延期任务计入正常完成量。
11. 禁止将未验证交付物标记为正式完成。
12. 禁止将 Unknown 自动映射为 Green。
13. 禁止在没有依赖分析的情况下调整关键路径。
14. 禁止覆盖历史预测记录。
15. 禁止将仪表盘数字作为缺少原始证据的唯一决策依据。

---

## 22. 架构决策记录 ADR

### ADR-PMO-001：进度、状态、验证和验收分离

**决策：** 建立独立的进度、工作状态、验证状态和验收状态。

原因：避免将局部实现完成误认为完整交付。

### ADR-PMO-002：以交付物作为进度计算基础

**决策：** Work Package 和 Phase 的进度以可验证交付物为主要依据。

原因：提高完成度的客观性和可审计性。

### ADR-PMO-003：关键路径动态更新

**决策：** 关键路径应根据当前依赖和任务状态持续重新计算。

原因：避免静态计划与真实执行脱节。

### ADR-PMO-004：资源容量与名义工时分离

**决策：** 实际可用容量必须扣除不可用时间、预留容量和资源约束。

原因：避免过度乐观的交付预测。

### ADR-PMO-005：健康度采用规则优先模型

**决策：** Critical 风险、关键阻塞和质量门禁失败不得被加权平均抵消。

原因：保护项目关键质量目标。

### ADR-PMO-006：预测必须保留输入快照

**决策：** 每次交付预测必须保存输入状态、假设和生成时间。

原因：支持预测误差分析和历史追溯。

### ADR-PMO-007：监控数据保留来源

**决策：** 自动采集数据与人工状态更新必须明确区分。

原因：保证监控数据可信度。

### ADR-PMO-008：监控工具不替代项目管理决策

**决策：** 监控系统提供分析、预警和预测，不自动批准重大范围或基线变化。

原因：保持决策责任明确。

---

## 23. 本规范冻结建议

建议冻结以下内容：

1. 统一 Program、Phase、Work Package、Task 监控层级。
2. 工作状态、进度、验证和验收状态分离。
3. 进度以可验证交付物为主要依据。
4. 阶段进度采用经过批准的权重模型。
5. 计划与实际进度持续比较。
6. 关键路径基于依赖 DAG 动态计算。
7. 交付预测必须标记置信度和假设。
8. 资源容量必须区分名义容量和可用容量。
9. 阻塞必须具备责任人和处理状态。
10. 阶段健康度采用规则优先、指标辅助的模型。
11. 监控数据必须保留来源和历史记录。
12. 缺失数据不得自动判定为正常。

### 当前状态

`Proposed`

本规范定义目标监控体系，不代表项目仪表盘、资源分析器、预测引擎或自动化数据采集系统已经实际实现。

---

## 24. 后续规范

GAQ-12 系列进度：

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-12-01 | 分阶段实施总体规划与工程交付治理规范 | 已生成 |
| GAQ-12-02 | 实施工作包分解、任务依赖与优先级治理规范 | 已生成 |
| GAQ-12-03 | 分阶段验收标准、质量门禁与交付证据规范 | 已生成 |
| GAQ-12-04 | 分阶段实施风险、回退与变更控制规范 | 已生成 |
| GAQ-12-05 | 实施进度、资源与交付状态监控规范 | 已生成 |
| GAQ-12-06 | 项目完成度评估与最终交付验收规范 | 待生成 |

**下一篇：GAQ-12-06《项目完成度评估与最终交付验收规范》**

重点建立项目整体完成度模型、最终交付清单、产品能力覆盖评价、技术债务评估、规范符合性审查、发布准备度、最终验收决策和项目关闭机制。

完成 GAQ-12-06 后，GAQ-12 系列 6 篇全部完成。