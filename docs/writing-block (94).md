# GAQ-12-02：实施工作包分解、任务依赖与优先级治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-12-02 |
| 规范名称 | 实施工作包分解、任务依赖与优先级治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-12 分阶段实施与验收 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Work Breakdown / Dependency Management / Prioritization |
| 前置规范 | GAQ-12-01 |

---

## 1. 目的与范围

### 1.1 目的

GAQ-12-01 建立了 M0～M8 九阶段实施路线。本规范进一步定义如何将阶段规划转换为可执行、可分配、可跟踪和可验收的工程任务。

核心目标：

1. 建立统一的工作分解结构。
2. 明确 Work Package 与 Implementation Task 的边界。
3. 建立任务粒度和拆分原则。
4. 建立任务依赖关系模型。
5. 识别关键路径和阻塞关系。
6. 建立优先级计算与调整机制。
7. 建立跨模块任务协调机制。
8. 将规范要求、代码变更和验收证据关联起来。
9. 避免任务拆分过粗或过细。
10. 使任务体系能够直接映射到 GitHub Issues、Projects 和 Pull Requests。

### 1.2 适用范围

适用于：

- M0～M8 所有实施阶段。
- Core Domain。
- Runtime。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Renderer。
- Worker。
- Resource Management。
- Extension。
- Framework Adapter。
- Test Platform。
- Visual Evaluation。
- Product Engineering。

### 1.3 非目标

本规范不规定：

- 固定团队人数。
- 固定人员分工。
- 固定 Sprint 周期。
- 固定项目管理工具。
- 必须采用 Scrum、Kanban 或其他特定方法。
- 所有任务必须具有相同的时间估算精度。

---

## 2. 工作分解总体模型

### 2.1 Work Breakdown Structure

统一采用：

```text
Implementation Program
│
├── Phase
│   ├── Workstream
│   │   ├── Work Package
│   │   │   ├── Implementation Task
│   │   │   │   ├── Subtask
│   │   │   │   └── Verification Task
│   │   │   └── Deliverables
│   │   └── Phase Milestone
│   └── Phase Gate
│
└── Release Milestone
```

### 2.2 对象定义

| 对象 | 定义 | 主要作用 |
|---|---|---|
| Program | 整体实施计划 | 管理总体目标 |
| Phase | 实施阶段 | 管理阶段性交付 |
| Workstream | 相对独立的工作方向 | 管理专业领域 |
| Work Package | 可验收的交付单元 | 管理模块成果 |
| Implementation Task | 可执行的开发任务 | 管理具体实施 |
| Subtask | 更细粒度的工作 | 管理局部步骤 |
| Verification Task | 验证活动 | 管理质量证据 |
| Deliverable | 可识别的交付物 | 证明成果 |
| Milestone | 关键节点 | 管理阶段进展 |

### 2.3 层级边界

必须遵循：

- Phase 表达阶段目标。
- Workstream 表达专业工作方向。
- Work Package 表达可独立验收的交付范围。
- Implementation Task 表达可执行工作。
- Subtask 只用于有必要进一步分解的任务。
- Verification Task 必须明确验证对象和结果。
- Deliverable 必须具有可检查的实体或证据。

不能将所有开发活动都放在同一层级管理。

---

## 3. Work Package 设计规范

### 3.1 定义

Work Package 是能够独立描述目标、范围、输入、输出、依赖、验证和验收条件的最小管理性交付单元。

它不是单个代码文件，也不是简单的开发待办事项。

### 3.2 Work Package 必备字段

```ts
interface WorkPackage {
  id: string;

  phaseId: string;
  workstreamId: string;

  title: string;
  objective: string;

  scope: {
    included: string[];
    excluded: string[];
  };

  specificationRefs: string[];

  dependencies: WorkDependency[];

  tasks: string[];

  deliverables: string[];

  acceptanceCriteria: string[];

  priority: WorkPriority;

  status: WorkPackageStatus;

  riskLevel: "critical" | "high" | "medium" | "low";

  owner?: string;

  estimatedEffort?: EffortEstimate;
}
```

### 3.3 Work Package 设计要求

每个 Work Package 必须：

1. 有唯一 ID。
2. 有明确的目标。
3. 有明确的范围。
4. 有规范依据。
5. 有可识别的交付物。
6. 有验收条件。
7. 有依赖说明。
8. 有优先级。
9. 有状态。
10. 有责任主体。

缺少验收条件的 Work Package 不得进入 Ready 状态。

### 3.4 工作包边界

一个 Work Package 应尽量围绕一个清晰的架构职责或可验证成果组织。

例如：

合理：

- Runtime Lifecycle Controller。
- Scene Snapshot Management。
- Canvas2D Geometry Adapter。
- Worker Message Protocol。
- Renderer Capability Detection。

不合理：

- 完成所有 Runtime。
- 优化全部性能。
- 修复所有问题。
- 实现全部 Renderer。
- 完成所有测试。

### 3.5 工作包拆分条件

当出现以下情况时，应考虑拆分：

- 包含多个独立架构职责。
- 可以独立交付和验收。
- 具有不同前置依赖。
- 具有不同责任主体。
- 风险和复杂度差异显著。
- 可以在不同阶段独立推进。

不得为了缩小任务数量而将相互独立的交付目标强行合并。

---

## 4. Implementation Task 任务模型

### 4.1 任务定义

Implementation Task 是能够被执行、审查和验证的具体工程工作。

```ts
interface ImplementationTask {
  taskId: string;

  workPackageId: string;

  title: string;
  description: string;

  taskType: TaskType;

  specificationRefs: string[];

  inputArtifacts: string[];
  outputArtifacts: string[];

  dependencies: WorkDependency[];

  acceptanceCriteria: string[];

  verificationTasks: string[];

  priority: WorkPriority;

  status: WorkTaskStatus;

  estimatedEffort?: EffortEstimate;

  owner?: string;
}
```

### 4.2 任务类型

```ts
type TaskType =
  | "architecture"
  | "domain-model"
  | "implementation"
  | "refactoring"
  | "integration"
  | "testing"
  | "performance"
  | "security"
  | "documentation"
  | "build"
  | "release"
  | "research";
```

### 4.3 任务状态

```ts
type WorkTaskStatus =
  | "backlog"
  | "ready"
  | "in-progress"
  | "in-review"
  | "blocked"
  | "implemented"
  | "verified"
  | "accepted"
  | "deferred"
  | "cancelled";
```

### 4.4 任务完成定义

任务必须满足：

- 实施范围已完成。
- 代码或文档已经提交。
- 相关测试已经执行。
- 规定的验证证据已经形成。
- 代码审查已经完成（适用时）。
- 关联文档已经更新。
- 未遗留未说明的关键问题。

任务状态为 Implemented 不等于 Accepted。

### 4.5 任务规模

建议采用相对规模管理：

| 规模 | 特征 | 管理策略 |
|---|---|---|
| XS | 单一、明确、低风险 | 通常无需继续拆分 |
| S | 单模块、小范围 | 可独立交付 |
| M | 多个紧密相关步骤 | 需要明确验证点 |
| L | 多职责或较高不确定性 | 优先拆分 |
| XL | 跨多个模块或阶段 | 必须重新分解 |

XL 任务原则上不得直接进入 Ready。

规模是工作量和不确定性的综合估计，不等同于精确工时。

---

## 5. 任务拆分原则

### 5.1 单一责任原则

一个任务应具有清晰的主要交付目标。

例如：

不建议：

`实现 Renderer 及其资源管理、调度、错误处理和诊断`

建议拆分为：

- 定义 Renderer Contract。
- 实现 Renderer Lifecycle。
- 实现 Renderer Resource Manager。
- 实现 Renderer Execution Scheduler。
- 实现 Renderer Diagnostics。
- 编写 Renderer Contract Tests。

### 5.2 可验证原则

任务应能通过明确证据判断完成情况。

例如：

不充分：

`优化 Scene 性能`

可验证：

`实现 Scene Transform World Matrix 缓存，并验证节点变更后的缓存失效行为。`

### 5.3 依赖闭合原则

任务所需的输入、接口和前置条件必须明确。

如果依赖尚未确定：

- 标记为 Blocked。
- 创建契约定义任务。
- 或建立有边界的临时方案。

禁止依赖隐含假设推进关键实现。

### 5.4 纵向贯通原则

对于关键能力，任务拆分不能完全按层横向展开。

例如 Runtime：

- Domain Contract。
- Runtime Implementation。
- Pipeline Integration。
- End-to-end Verification。

这些任务应形成一条可验收的纵向交付链。

### 5.5 验证同步原则

测试任务不能无限期推迟到开发任务全部完成之后。

每个高风险 Work Package 应同步规划：

- Unit Test。
- Contract Test。
- Integration Test。
- Failure Test。
- Regression Test。

---

## 6. 任务依赖模型

### 6.1 依赖关系类型

```ts
type DependencyType =
  | "finish-to-start"
  | "start-to-start"
  | "finish-to-finish"
  | "soft-dependency"
  | "contract-dependency"
  | "verification-dependency";
```

| 类型 | 说明 |
|---|---|
| Finish-to-Start | 前置任务完成后才能开始 |
| Start-to-Start | 前置任务开始后允许并行 |
| Finish-to-Finish | 前置任务完成后才能完成 |
| Soft Dependency | 建议先完成，但允许受控并行 |
| Contract Dependency | 必须依赖明确的接口契约 |
| Verification Dependency | 必须依赖指定验证结果 |

### 6.2 Dependency Model

```ts
interface WorkDependency {
  sourceId: string;
  targetId: string;

  dependencyType: DependencyType;

  required: boolean;

  reason: string;

  status:
    | "unresolved"
    | "satisfied"
    | "blocked"
    | "waived";
}
```

### 6.3 依赖方向

统一约定：

`sourceId` 表示依赖方。

`targetId` 表示被依赖方。

即：

`source depends on target`

必须与 Scene Dependency Graph 和其他工程依赖模型保持一致的方向语义。

### 6.4 依赖图

任务依赖必须形成可分析的有向图。

对于必须先后完成的任务，依赖图必须是 DAG。

必须检测：

- 循环依赖。
- 缺失依赖。
- 已取消的必要依赖。
- 未满足的契约依赖。
- 无法到达的任务。
- 跨阶段依赖冲突。

### 6.5 依赖状态

| 状态 | 含义 |
|---|---|
| Unresolved | 尚未满足 |
| Satisfied | 依赖已满足 |
| Blocked | 依赖发生阻塞 |
| Waived | 经批准豁免 |

Waived 必须记录审批者、原因、风险和有效范围。

不得通过简单删除依赖记录来消除阻塞。

---

## 7. 关键路径与任务调度

### 7.1 关键路径

关键路径是决定整体交付时间的最长必要依赖链。

应综合考虑：

- 任务持续时间估计。
- 任务依赖。
- 资源约束。
- 质量门禁。
- 外部交付条件。

### 7.2 关键路径分析

对于采用持续时间估计的 DAG，可以计算：

- Earliest Start。
- Earliest Finish。
- Latest Start。
- Latest Finish。
- Total Float。
- Critical Path。

对于缺少可信工期的任务，应先使用拓扑顺序和阻塞分析，不应虚构精确日期。

### 7.3 调度规则

优先安排：

1. 关键路径任务。
2. 高风险契约任务。
3. 多个下游任务共同依赖的任务。
4. 解除阻塞的任务。
5. 质量门禁必需任务。

不应只按任务创建时间或简单优先级排序。

### 7.4 并行任务

只有在以下条件满足时才适合并行：

- 输入契约稳定。
- 输出接口明确。
- 资源竞争可控。
- 不存在未处理的共享状态。
- 集成验证路径明确。

---

## 8. 优先级治理

### 8.1 优先级等级

```ts
type WorkPriority =
  | "P0"
  | "P1"
  | "P2"
  | "P3";
```

| 优先级 | 定义 | 处理原则 |
|---|---|---|
| P0 | 阶段关键路径或重大正确性风险 | 必须优先处理 |
| P1 | 阶段主要交付能力 | 按阶段计划推进 |
| P2 | 重要增强或效率改善 | 资源允许时推进 |
| P3 | 非关键改进或未来扩展 | 进入后续 Backlog |

### 8.2 优先级评估维度

每个任务至少考虑：

- Architectural Criticality。
- Dependency Centrality。
- Risk Reduction。
- User Value。
- Delivery Impact。
- Quality Gate Impact。
- Implementation Effort。
- Uncertainty。

### 8.3 推荐评分模型

可以使用：

\[
PriorityScore =
w_c C +
w_d D +
w_r R +
w_v V +
w_q Q -
w_e E -
w_u U
\]

其中：

- \(C\)：架构关键性。
- \(D\)：依赖中心性。
- \(R\)：风险降低价值。
- \(V\)：产品价值。
- \(Q\)：质量门禁影响。
- \(E\)：实施成本。
- \(U\)：不确定性。

各变量应先归一化，权重根据项目目标配置。

该公式只用于辅助排序，不能自动替代架构评审和风险判断。

### 8.4 优先级覆盖规则

以下情况可以覆盖普通评分结果：

- Critical 缺陷。
- 安全漏洞。
- 数据丢失风险。
- 核心语义错误。
- 关键路径阻塞。
- 正式发布门禁失败。

覆盖行为必须记录原因。

### 8.5 优先级变更

优先级变化必须记录：

- 原优先级。
- 新优先级。
- 变化原因。
- 影响任务。
- 对阶段计划的影响。
- 审批信息（适用时）。

---

## 9. 跨模块任务治理

### 9.1 跨模块任务

以下情况属于跨模块任务：

- Runtime 与 Semantic Pipeline。
- Scene Model 与 Render Graph。
- Renderer 与 Resource Manager。
- Worker 与 Pipeline。
- Worker 与 Renderer。
- Core 与 Adapter。
- Visual Evaluation 与 Scene Snapshot。
- Build System 与 Package Export。

### 9.2 跨模块任务要求

必须明确：

1. 主责模块。
2. 协作模块。
3. 接口契约。
4. 输入输出。
5. 依赖方向。
6. 集成测试。
7. 变更影响范围。

### 9.3 契约先行

跨模块任务应先定义：

- Public Contract。
- Internal Contract。
- Data Schema。
- Event Contract。
- Error Contract。
- Lifecycle Contract。
- Ownership Contract。

契约稳定后再并行实现。

### 9.4 模块负责人

模块负责人负责：

- 模块边界维护。
- 设计一致性。
- 接口变更审查。
- 依赖风险。
- 模块测试。
- 交付验收。

负责人不必与实际代码贡献者是同一人。

---

## 10. 规范与任务追踪

### 10.1 追踪关系

建立完整链路：

```text
Specification
    ↓
Requirement
    ↓
Work Package
    ↓
Implementation Task
    ↓
Code Change
    ↓
Test
    ↓
Verification Evidence
    ↓
Acceptance
```

### 10.2 规范引用

每个任务必须引用具体规范编号，而不是只引用整个规范系列。

例如：

```text
Specification:
- GAQ-01-03
- GAQ-01-05

Requirement:
- RUNTIME-LIFECYCLE-001
- RUNTIME-ERROR-004
```

规范中的条款应具备稳定 ID，以支持长期追踪。

### 10.3 双向追踪

必须支持：

- 从规范找到所有实现任务。
- 从实现任务找到对应规范。
- 从代码变更找到相关任务。
- 从测试找到被验证要求。
- 从缺陷找到受影响规范。
- 从发布版本找到对应验收证据。

### 10.4 未覆盖要求

应定期识别：

- 没有任务对应的规范要求。
- 没有测试对应的实现要求。
- 没有验收条件的工作包。
- 没有证据的已完成任务。
- 已过期的需求和任务。
- 被修改但未同步更新的契约。

---

## 11. GitHub 项目管理映射

### 11.1 建议映射

| 工程对象 | GitHub 对象 |
|---|---|
| Program | Project |
| Phase | Project View / Milestone |
| Workstream | Label / Project Field |
| Work Package | Parent Issue |
| Implementation Task | Issue |
| Subtask | Task Issue / Checklist |
| Verification Task | Issue |
| Deliverable | Release Artifact / Document |
| Milestone | GitHub Milestone |
| Code Change | Pull Request |
| ADR | Markdown Document |
| Defect | Bug Issue |

### 11.2 Issue 模板

每个实施 Issue 建议使用以下结构：

```md
## Objective

说明任务目标。

## Scope

### Included
- 

### Excluded
- 

## Specification References
- 

## Dependencies
- 

## Implementation Notes
- 

## Deliverables
- 

## Acceptance Criteria
- [ ] 

## Verification
- [ ] 

## Risks
- 

## Definition of Done
- [ ] 
```

### 11.3 标签治理

建议标签分类：

- `phase:m0` ～ `phase:m8`
- `priority:p0` ～ `priority:p3`
- `type:architecture`
- `type:implementation`
- `type:testing`
- `type:documentation`
- `area:runtime`
- `area:scene`
- `area:renderer`
- `area:worker`
- `area:adapter`
- `area:quality`
- `status:blocked`
- `status:needs-review`

标签应保持有限和稳定，复杂分类优先使用 Project 字段。

---

## 12. 任务风险与不确定性治理

### 12.1 风险类型

- Architectural Risk。
- Technical Risk。
- Dependency Risk。
- Integration Risk。
- Performance Risk。
- Security Risk。
- Compatibility Risk。
- Delivery Risk。

### 12.2 不确定性标记

```ts
type TaskUncertainty =
  | "low"
  | "medium"
  | "high"
  | "unknown";
```

高不确定性任务应先执行 Research Task 或 Technical Spike。

### 12.3 Technical Spike

Spike 的目标是验证关键假设，而不是交付完整产品能力。

每个 Spike 必须有：

- 问题定义。
- 验证假设。
- 实验范围。
- 评价标准。
- 实验结果。
- 决策建议。
- 后续任务。

例如：

- WebGPU 与 WebGL 在目标场景中的成本对比。
- OffscreenCanvas 的浏览器兼容性。
- 增量 Render Graph 的复杂度。
- 大规模 Scene Snapshot 的内存成本。
- Worker 数据传输策略。

Spike 结果不得直接当作完整功能验收。

---

## 13. 工作量估算

### 13.1 估算方法

支持：

- Relative Sizing。
- T-shirt Sizing。
- Planning Poker。
- Three-point Estimation。
- Historical Throughput。

### 13.2 三点估算

对于需要工期估算的任务：

\[
E = \frac{O + 4M + P}{6}
\]

其中：

- \(O\)：乐观估算。
- \(M\)：最可能估算。
- \(P\)：悲观估算。

该估算只在相应分布假设和估算信息可信时使用。

### 13.3 估算治理

- 不将估算当作承诺。
- 不用估算精度考核开发者。
- 高不确定性任务先进行探索。
- 任务范围变化时重新估算。
- 记录实际工作量以改善未来估算。

---

## 14. 任务状态与流转

### 14.1 状态流转

```mermaid id="t2m0x9"
stateDiagram-v2
    [*] --> Backlog
    Backlog --> Ready
    Ready --> InProgress
    InProgress --> InReview
    InReview --> Implemented
    Implemented --> Verified
    Verified --> Accepted

    Ready --> Blocked
    InProgress --> Blocked
    Blocked --> Ready

    Backlog --> Deferred
    Ready --> Deferred
    Deferred --> Backlog

    Backlog --> Cancelled
    Ready --> Cancelled
```

### 14.2 状态转换规则

- Backlog → Ready：范围、依赖、验收条件已明确。
- Ready → In Progress：实际开始实施。
- In Progress → In Review：提交审查。
- In Review → Implemented：实施成果通过审查。
- Implemented → Verified：规定验证已执行并通过。
- Verified → Accepted：工作包验收责任方批准。
- 任意适用状态 → Blocked：存在明确阻塞。
- Deferred：必须记录重新评估条件。

### 14.3 阻塞管理

Blocked 任务必须记录：

- Blocker ID。
- 阻塞原因。
- 影响范围。
- 解除条件。
- 责任主体。
- 预期处理策略。

---

## 15. 任务质量度量

### 15.1 基础指标

建议监控：

- Work Package Completion。
- Task Cycle Time。
- Blocked Time。
- Dependency Resolution Time。
- Reopen Rate。
- Verification Pass Rate。
- Acceptance Rate。
- Escaped Defect Rate。
- Scope Change Rate。

### 15.2 指标解释

这些指标用于识别工程系统问题，不用于孤立地评价个人生产力。

例如：

- 高 Reopen Rate 可能说明任务定义不清。
- 高 Blocked Time 可能说明依赖治理不足。
- 低 Verification Pass Rate 可能说明验收设计存在问题。
- 高 Scope Change Rate 可能说明需求边界不稳定。

### 15.3 禁止事项

不得：

- 单纯追求关闭 Issue 数量。
- 将任务拆分数量作为生产力指标。
- 将代码行数作为任务价值指标。
- 隐藏阻塞状态。
- 将未执行测试计为通过。
- 将多个不同验收目标塞进一个大型任务。

---

## 16. 自动化治理能力

建议逐步建立：

| 工具能力 | 作用 |
|---|---|
| Work Package Validator | 检查工作包必填字段 |
| Dependency Graph Analyzer | 分析任务依赖 |
| Cycle Detector | 检测循环依赖 |
| Critical Path Analyzer | 分析关键路径 |
| Priority Analyzer | 辅助优先级排序 |
| Specification Traceability Checker | 检查规范与任务映射 |
| Acceptance Completeness Checker | 检查验收条件 |
| Status Consistency Checker | 检查状态和证据 |
| Project Report Generator | 生成进度报告 |

自动化系统应以 GitHub 和规范仓库中的实际数据为依据，不应维护与任务平台长期不一致的第二套事实来源。

---

## 17. 验收标准

| 编号 | 验收内容 | 预期结果 |
|---|---|---|
| WBD-001 | Work Breakdown Structure | 分解层级统一 |
| WBD-002 | Phase Mapping | 任务关联阶段 |
| WBD-003 | Workstream Mapping | 工作方向明确 |
| WBD-004 | Work Package Schema | 工作包字段完整 |
| WBD-005 | Work Package Boundary | 交付边界清晰 |
| WBD-006 | Task Schema | 任务字段完整 |
| WBD-007 | Task Type | 任务类型明确 |
| WBD-008 | Task Granularity | 任务粒度合理 |
| WBD-009 | Task Acceptance | 任务验收条件明确 |
| WBD-010 | Verification Task | 验证任务可追踪 |
| WBD-011 | Dependency Model | 依赖类型完整 |
| WBD-012 | Dependency Direction | 方向语义统一 |
| WBD-013 | Dependency Cycle Detection | 能检测循环 |
| WBD-014 | Missing Dependency | 能检测缺失依赖 |
| WBD-015 | Dependency Waiver | 豁免可审计 |
| WBD-016 | Critical Path | 关键路径可分析 |
| WBD-017 | Parallel Scheduling | 并行条件明确 |
| WBD-018 | Priority Model | 优先级模型明确 |
| WBD-019 | Priority Override | 覆盖过程可追踪 |
| WBD-020 | Cross-module Contract | 跨模块契约明确 |
| WBD-021 | Ownership Assignment | 责任主体明确 |
| WBD-022 | Specification Traceability | 规范追踪完整 |
| WBD-023 | Code Change Traceability | 代码变更可追踪 |
| WBD-024 | Test Traceability | 测试映射完整 |
| WBD-025 | Evidence Traceability | 证据可追踪 |
| WBD-026 | GitHub Mapping | 项目管理映射明确 |
| WBD-027 | Issue Template | 任务模板完整 |
| WBD-028 | Label Governance | 标签体系稳定 |
| WBD-029 | Uncertainty Management | 不确定性可管理 |
| WBD-030 | Technical Spike | 技术探索有边界 |
| WBD-031 | Effort Estimation | 工作量估算有规则 |
| WBD-032 | Status Transition | 状态流转合法 |
| WBD-033 | Blocked Task | 阻塞原因可追踪 |
| WBD-034 | Work Metrics | 工作指标可分析 |
| WBD-035 | Automation Validation | 自动治理规则有效 |

---

## 18. 实施阶段

### Phase 1：基础模型

- 建立 Work Breakdown Structure。
- 建立 Work Package Schema。
- 建立 Task Schema。
- 定义状态和优先级。

### Phase 2：依赖治理

- 建立 Dependency Model。
- 建立依赖图。
- 实现循环依赖检查。
- 实现关键路径分析。

### Phase 3：任务映射

- 建立规范追踪关系。
- 建立 GitHub Project 映射。
- 建立 Issue 模板。
- 建立标签和字段治理。

### Phase 4：自动化管理

- 建立任务完整性检查。
- 建立依赖分析。
- 建立进度报告。
- 建立质量证据追踪。

### Phase 5：持续治理

- 定期审查任务粒度。
- 调整优先级。
- 管理范围变更。
- 优化关键路径。
- 持续更新实施计划。

---

## 19. 架构决策记录（ADR）

### ADR-WBD-001：统一采用五级以上可扩展工作分解模型

决定：以 Program、Phase、Workstream、Work Package、Task 为核心层级，允许按需增加 Subtask 和 Verification Task。

### ADR-WBD-002：Work Package 以可验收交付为边界

决定：不按代码文件或开发者个人工作量划分工作包。

### ADR-WBD-003：任务依赖采用显式模型

决定：所有关键依赖必须记录依赖类型、方向、原因和状态。

### ADR-WBD-004：关键路径优先于简单任务排序

决定：调度时综合考虑依赖关系、风险和阶段门禁。

### ADR-WBD-005：优先级采用多因素评估

决定：P0～P3 作为基础等级，评分模型只作为辅助。

### ADR-WBD-006：跨模块开发采用契约先行

决定：接口和所有权契约明确后再进行大规模并行实施。

### ADR-WBD-007：规范与代码、测试双向追踪

决定：建立 Specification → Task → Code → Test → Evidence → Acceptance 的完整链路。

### ADR-WBD-008：任务管理不以数量作为生产力目标

决定：以可验证交付、风险降低和质量结果作为工程管理依据。

---

## 20. 冻结建议

建议冻结以下工作治理规则：

- 工作分解：Program → Phase → Workstream → Work Package → Task。
- Work Package 必须具有独立验收条件。
- XL 任务不得直接进入 Ready。
- 关键依赖必须显式登记。
- 依赖方向：`source depends on target`。
- 必须检测循环依赖。
- 优先级采用 P0～P3。
- 关键路径和阻塞状态优先于简单排序。
- 跨模块工作必须契约先行。
- 规范、代码、测试和验收证据必须双向追踪。
- Implemented、Verified、Accepted 必须严格区分。

当前版本为 Proposed，待正式评审后冻结。

---

**下一篇：GAQ-12-03《分阶段验收标准、质量门禁与交付证据规范》**

重点定义每个阶段如何判定真正完成，建立统一的验收证据、缺陷阻断、例外审批和阶段通过机制。