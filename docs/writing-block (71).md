# GAQ-09-10：测试自动化、质量门禁与缺陷治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-10 |
| 规范名称 | 测试自动化、质量门禁与缺陷治理规范 |
| 所属系列 | GAQ-09 测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-09-01～09-09 |
| 关联规范 | GAQ-00-01、GAQ-06-01～06-06、GAQ-10、GAQ-12、GAQ-13 |

---

## 1. 规范目标

### 1.1 建设目标

建立统一的测试自动化、质量门禁和缺陷治理体系，将测试执行、测试结果、缺陷处理、质量评估和发布准入连接为完整的工程治理闭环。

本规范需要解决：

1. 测试如何自动发现、组织和执行。
2. 不同测试层级如何安排执行优先级。
3. 如何确保测试结果真实、完整、可复现。
4. 如何根据质量风险决定是否允许代码合并。
5. 如何判断测试失败属于产品缺陷还是测试基础设施问题。
6. 如何管理 Flaky Test、Skipped Test 和 Quarantined Test。
7. 如何建立统一缺陷分类、严重程度和处理流程。
8. 如何确保每项发布结论都有质量证据。
9. 如何防止未经验证的功能进入正式发布。
10. 如何持续改进测试覆盖和质量门禁。

### 1.2 核心原则

**自动化原则**

- 自动执行优先，但不能将自动化结果视为天然正确。
- 每次执行必须有明确的测试目标和环境。
- 自动化失败必须保留可诊断信息。

**质量原则**

- 测试通过不等于产品没有缺陷。
- 测试覆盖率不等于质量保证。
- 关键质量属性不能通过普通测试数量抵消。
- 高风险模块必须具有更严格的证据要求。

**治理原则**

- 质量门禁必须有明确规则。
- 门禁失败不能被静默忽略。
- 豁免必须有责任人、理由和有效期。
- 发布决策必须关联可追踪的质量证据。

**可追踪原则**

每个质量结论必须能够追踪到：

```text
Requirement
  → Architecture / ADR
  → Contract
  → Test Specification
  → Test Execution
  → Test Evidence
  → Defect / Exception
  → Quality Gate
  → Release Decision
```

---

## 2. 治理范围与边界

### 2.1 治理范围

本规范覆盖：

- 测试自动化平台。
- 测试任务编排。
- 测试环境管理。
- 测试执行与结果收集。
- 测试数据和 Fixture 管理。
- 测试报告。
- 测试质量门禁。
- 缺陷管理。
- Flaky Test 管理。
- 测试豁免。
- 质量证据管理。
- 发布质量准入。
- 质量度量与持续改进。

### 2.2 与 GAQ-09 其他规范的关系

| 规范 | 提供的能力 | 本规范的治理对象 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构 | 测试策略和质量模型 |
| GAQ-09-02 | 领域单元测试 | 单元测试执行与门禁 |
| GAQ-09-03 | Pipeline 测试 | 集成测试执行与门禁 |
| GAQ-09-04 | Scene 测试 | 场景模型测试 |
| GAQ-09-05 | Render Graph 与 Renderer 测试 | 渲染一致性测试 |
| GAQ-09-06 | Worker 测试 | 并发和异步测试 |
| GAQ-09-07 | 视觉回归测试 | Golden 和视觉证据 |
| GAQ-09-08 | 性能测试 | 性能基准和回归门禁 |
| GAQ-09-09 | 兼容性测试 | 环境矩阵和兼容性门禁 |
| GAQ-09-10 | 自动化与质量治理 | 统一编排、判定和追踪 |

### 2.3 非目标

本规范不负责：

- 重新定义各类测试的具体技术方法。
- 替代 CI/CD 平台的基础能力。
- 规定某一种 CI 工具为唯一实现。
- 规定所有缺陷必须由自动化系统自动修复。
- 将所有测试都强制放入每次 Pull Request。
- 以单一覆盖率数字代表全部质量。
- 代替产品发布策略和版本治理规范。

---

## 3. 测试自动化总体架构

### 3.1 逻辑架构

```mermaid
flowchart TD
    A[Code Change / Release Request] --> B[Test Trigger Manager]
    B --> C[Test Plan Resolver]
    C --> D[Test Workflow Orchestrator]
    D --> E[Environment Provisioner]
    E --> F[Test Execution Workers]
    F --> G[Result Collector]
    G --> H[Result Classifier]
    H --> I[Evidence Builder]
    I --> J[Quality Gate Evaluator]
    J --> K{Gate Result}
    K -->|Passed| L[Merge / Release Eligible]
    K -->|Failed| M[Defect Workflow]
    K -->|Inconclusive| N[Re-run / Investigation]
    K -->|Blocked| O[Infrastructure Resolution]
    M --> P[Quality Dashboard]
    N --> P
    O --> P
    L --> P
```

### 3.2 核心子系统

| 子系统 | 主要职责 |
|---|---|
| Test Trigger Manager | 管理测试触发 |
| Test Plan Resolver | 根据变更解析测试计划 |
| Workflow Orchestrator | 编排测试任务 |
| Environment Provisioner | 准备执行环境 |
| Test Execution Worker | 执行测试任务 |
| Fixture Manager | 管理测试输入 |
| Result Collector | 收集测试结果 |
| Result Classifier | 区分测试结果类型 |
| Evidence Builder | 生成质量证据 |
| Quality Gate Evaluator | 执行质量门禁 |
| Defect Manager | 管理缺陷生命周期 |
| Exception Manager | 管理测试豁免 |
| Quality Dashboard | 展示质量状态 |

### 3.3 架构边界

自动化平台是测试治理基础设施，不属于 Generative Geometric Art Engine 的 Runtime。

它可以调用：

- Test Runner。
- Browser Automation。
- Benchmark Runner。
- Visual Regression Runner。
- Compatibility Runner。
- Static Analysis。
- Package Validation。
- Build Pipeline。

但不能直接修改引擎内部状态以制造测试通过结果。

---

## 4. 测试自动化触发模型

### 4.1 触发类型

| 触发类型 | 说明 |
|---|---|
| Local Trigger | 开发者本地执行 |
| Pull Request Trigger | PR 创建或更新 |
| Commit Trigger | 指定分支提交 |
| Scheduled Trigger | 定时执行 |
| Release Trigger | 发布候选版本 |
| Manual Trigger | 人工发起专项测试 |
| Incident Trigger | 缺陷或事故触发回归 |

### 4.2 变更驱动测试

测试计划应能够根据变更范围进行选择。

例如：

| 变更范围 | 推荐测试 |
|---|---|
| Geometry | Geometry Unit、Property、Pipeline |
| Pattern | Pattern Unit、Determinism、Scene |
| Layout | Layout Unit、Semantic Pipeline |
| Motion | Motion Unit、Temporal、Frame |
| Color | Color Unit、Color Conformance、Visual |
| Material | Material Unit、Renderer |
| Runtime | Lifecycle、Pipeline、Integration |
| Scene | Scene Transaction、Snapshot、Invalidation |
| Renderer | Renderer Contract、Visual、Performance |
| Worker | Worker Protocol、Concurrency、Recovery |
| Adapter | Framework Lifecycle、SSR、Hydration |
| Build/Package | Build、Export、Type、Package Validation |

变更驱动测试是测试计划优化手段，不能完全替代核心回归测试。

### 4.3 影响分析模型

```ts
interface TestImpact {
  changedFiles: string[];
  changedModules: string[];

  affectedContracts: string[];
  affectedLayers: string[];
  affectedRenderers: string[];
  affectedAdapters: string[];

  riskLevel: 'critical' | 'high' | 'medium' | 'low';

  requiredSuites: string[];
  recommendedSuites: string[];
}
```

影响分析结果必须可审查。

如果无法可靠判断影响范围，应扩大测试范围，而不是减少测试。

### 4.4 测试选择规则

测试选择应遵循：

1. 直接依赖变更必须测试。
2. 公共 Contract 变更必须执行契约测试。
3. 核心 Runtime 变更必须执行集成测试。
4. Renderer 变更必须执行对应后端测试。
5. 六层语义变更必须执行相关语义测试。
6. 资源所有权和生命周期变更必须执行资源测试。
7. 高风险变更必须执行扩展回归。
8. 发布候选必须执行完整发布验证。

---

## 5. Test Plan 与执行编排

### 5.1 Test Plan

Test Plan 是一次测试活动的执行计划。

```ts
interface TestPlan {
  planId: string;
  triggerType: string;

  targetRevision: string;
  targetBranch?: string;

  suites: TestSuiteReference[];

  environmentProfiles: string[];

  executionPolicy: {
    parallelism: number;
    timeoutMs: number;
    retryPolicy: string;
    failFast: boolean;
  };

  qualityGateId: string;

  createdAt: string;
}
```

### 5.2 Test Suite

Test Suite 应包含：

- Suite ID。
- Suite Version。
- Test Category。
- Required Environment。
- Required Fixtures。
- Dependencies。
- Timeout。
- Retry Policy。
- Risk Level。
- Evidence Requirements。

### 5.3 Test Workflow

测试工作流由有向无环任务图构成。

示例：

```mermaid
flowchart TD
    A[Checkout] --> B[Install Dependencies]
    B --> C[Static Analysis]
    C --> D[Build]
    D --> E[Unit Tests]
    E --> F[Contract Tests]
    F --> G[Integration Tests]
    G --> H[Visual Tests]
    G --> I[Performance Tests]
    H --> J[Evidence Aggregation]
    I --> J
    J --> K[Quality Gate]
```

工作流必须支持：

- 依赖关系。
- 并行任务。
- 任务超时。
- 取消。
- 重试。
- 失败传播。
- 结果聚合。
- 部分结果保存。

### 5.4 并行执行

允许独立测试任务并行执行，但必须防止：

- 共享 Fixture 被意外修改。
- 共享 Golden Image 被并发覆盖。
- GPU 资源竞争导致测试污染。
- Worker 和 Browser 实例冲突。
- 测试环境资源不足。
- 多任务使用同一临时文件路径。

并行执行策略必须由环境资源预算控制。

### 5.5 Fail Fast

Fail Fast 可以用于快速失败的测试阶段，但不得导致关键证据永久丢失。

建议：

- 静态检查失败可以停止后续非必要任务。
- 核心单元测试失败可以阻止普通集成测试。
- 高风险专项测试可以独立执行并保留结果。
- 发布候选测试应尽可能收集完整失败证据。

---

## 6. 测试环境与执行器治理

### 6.1 环境类型

| 类型 | 用途 |
|---|---|
| Local | 本地开发 |
| CI | 常规持续集成 |
| Browser Matrix | 多浏览器 |
| Device Lab | 真实设备 |
| GPU Lab | GPU 专项 |
| Performance Lab | 稳定性能基准 |
| Release Lab | 发布候选验证 |

### 6.2 Environment Profile

所有正式执行环境必须有稳定身份。

至少记录：

- Environment ID。
- OS。
- Browser。
- Browser Version。
- CPU/GPU 信息（可得时）。
- Runtime Version。
- Node.js Version（构建环境）。
- Package Manager。
- Environment Variables 的非敏感描述。
- 测试执行工具版本。
- 环境镜像或配置版本。

敏感环境变量不得写入公开测试报告。

### 6.3 执行器隔离

不同测试任务应具有明确隔离边界：

- Process Isolation。
- Browser Context Isolation。
- Temporary Directory Isolation。
- Fixture Isolation。
- Resource Isolation。
- Test Data Isolation。

测试结束后必须执行清理，并报告清理失败。

### 6.4 环境失效

环境不满足测试条件时，应标记：

- Blocked。
- Infrastructure Failure。
- Environment Unavailable。

不能把环境失败归类为产品代码缺陷，也不能将其视为测试通过。

---

## 7. 测试结果统一模型

### 7.1 Test Execution Result

```ts
type TestExecutionStatus =
  | 'passed'
  | 'failed'
  | 'skipped'
  | 'blocked'
  | 'flaky'
  | 'cancelled'
  | 'timed-out'
  | 'inconclusive'
  | 'quarantined';
```

### 7.2 状态含义

| 状态 | 含义 |
|---|---|
| Passed | 测试执行成功并满足断言 |
| Failed | 测试执行完成但断言失败 |
| Skipped | 按规则未执行 |
| Blocked | 因环境或依赖问题无法执行 |
| Flaky | 多次执行结果不稳定 |
| Cancelled | 主动取消 |
| Timed-out | 超过执行时间限制 |
| Inconclusive | 证据不足，无法判定 |
| Quarantined | 已隔离，不参与普通门禁判定 |

`Quarantined` 是治理状态，必须保留原始执行结果和失败历史，不得作为 Passed。

### 7.3 结果结构

```ts
interface TestExecutionResult {
  executionId: string;
  testId: string;
  suiteId: string;

  status: TestExecutionStatus;

  environmentId: string;
  revision: string;

  startedAt: string;
  completedAt?: string;
  durationMs?: number;

  failureCategory?: string;
  failureMessage?: string;

  retryCount: number;

  evidenceIds: string[];
  defectIds?: string[];
}
```

### 7.4 结果聚合

聚合结果不能简单地以通过测试数量除以总测试数量作为唯一质量判断。

至少考虑：

- Required Test 是否全部完成。
- Critical Test 是否全部通过。
- High Risk Test 是否存在失败。
- 是否存在有效豁免。
- 是否存在 Flaky Test。
- 是否存在 Blocked Test。
- 是否存在未处理的 P0/P1 缺陷。
- 证据是否完整。

---

## 8. 测试证据管理

### 8.1 Quality Evidence

质量证据是证明某项质量要求已经执行验证的结构化记录。

```ts
interface QualityEvidence {
  evidenceId: string;

  requirementId?: string;
  contractId?: string;
  adrId?: string;

  testId: string;
  testSuiteId: string;
  executionId: string;

  engineVersion: string;
  revision: string;

  environmentId: string;

  status: string;

  artifactReferences: string[];

  createdAt: string;
}
```

### 8.2 证据类型

| 证据类型 | 示例 |
|---|---|
| Build Evidence | 构建日志、构建产物 |
| Static Evidence | 类型检查、Lint、静态分析 |
| Unit Evidence | 单元测试结果 |
| Contract Evidence | Contract Conformance |
| Integration Evidence | 集成测试报告 |
| Visual Evidence | Golden、Diff Image |
| Performance Evidence | Benchmark Report |
| Compatibility Evidence | Browser/Device Matrix |
| Reliability Evidence | Soak、Recovery Report |
| Security Evidence | 依赖和安全扫描 |

### 8.3 证据完整性

正式质量证据应具有：

- 唯一 Evidence ID。
- 关联测试执行。
- 关联代码 Revision。
- 关联环境。
- 创建时间。
- 结果状态。
- 证据产物引用。
- 完整性校验信息。

历史证据不能被静默覆盖。

### 8.4 证据保留

保留策略应根据证据重要性分类：

| 证据 | 建议保留策略 |
|---|---|
| PR 快速测试 | 按项目存储策略保留 |
| Main 测试 | 保留历史版本 |
| Nightly 测试 | 保留趋势数据和异常证据 |
| Release 测试 | 与发布版本关联长期保存 |
| 缺陷复现证据 | 至少保留至缺陷关闭及回归确认 |
| Golden Image | 版本化管理，不自动覆盖 |

---

## 9. 质量门禁体系

### 9.1 门禁定义

Quality Gate 是对一组质量要求执行的正式判定规则。

每个门禁必须明确：

- Gate ID。
- Gate Version。
- 适用阶段。
- 必需测试。
- 风险规则。
- 通过条件。
- 失败条件。
- 豁免条件。
- 证据要求。
- 责任主体。

### 9.2 门禁等级

| 等级 | 名称 | 目标 |
|---|---|---|
| G0 | Local Gate | 本地快速质量检查 |
| G1 | Pull Request Gate | PR 合并前质量验证 |
| G2 | Main Gate | 主干分支持续质量验证 |
| G3 | Nightly Gate | 扩展测试和趋势验证 |
| G4 | Release Candidate Gate | 发布候选验证 |
| G5 | Stable Release Gate | 正式发布准入 |

### 9.3 G0：Local Gate

建议包含：

- Format。
- Lint。
- Type Check。
- Build。
- 核心 Unit Tests。
- 相关模块 Contract Tests。

目标是快速反馈，不要求执行完整兼容性和压力测试。

### 9.4 G1：Pull Request Gate

必须包含：

- Static Analysis。
- Build。
- Core Unit Tests。
- Relevant Contract Tests。
- Relevant Integration Tests。
- 关键语义不变量测试。
- 变更影响分析。
- 高风险模块专项测试。

核心测试失败时禁止正常合并。

### 9.5 G2：Main Gate

增加：

- 核心完整回归。
- Scene/Runtime 集成测试。
- Renderer Contract Tests。
- 基础视觉回归。
- 核心资源生命周期测试。

主干构建必须保持可验证状态。

### 9.6 G3：Nightly Gate

增加：

- 全量 Property Tests。
- 多 Renderer 测试。
- Worker 并发测试。
- 扩展视觉回归。
- 性能 Benchmark。
- 扩展浏览器测试。
- 资源和长期运行专项测试。

Nightly 失败必须进入缺陷或环境调查流程。

### 9.7 G4：Release Candidate Gate

必须验证：

- 全量构建。
- 完整测试矩阵。
- 核心视觉回归。
- 性能回归。
- 浏览器和设备兼容性。
- Runtime 和 Renderer 恢复。
- 资源生命周期。
- 包结构和导出。
- 发布文档和变更记录。
- 所有 P0/P1 缺陷状态。

### 9.8 G5：Stable Release Gate

正式发布必须具备：

- Release Candidate Gate 通过。
- 质量证据完整。
- 无未批准的 P0/P1 缺陷。
- 无过期的关键测试豁免。
- 版本和 Package Metadata 一致。
- 发布产物可验证。
- 发布说明完整。
- 兼容性支持声明与证据一致。

### 9.9 Gate Result

```ts
type QualityGateStatus =
  | 'passed'
  | 'failed'
  | 'warning'
  | 'blocked'
  | 'inconclusive'
  | 'waived';
```

状态语义：

- Passed：所有必要条件满足。
- Failed：至少一个强制条件不满足。
- Warning：存在非阻断风险。
- Blocked：缺少执行条件。
- Inconclusive：证据不足。
- Waived：经批准的例外。

Waived 不是 Passed，必须保留风险和批准信息。

---

## 10. 质量门禁规则引擎

### 10.1 Gate Rule

```ts
interface QualityGateRule {
  ruleId: string;
  description: string;

  severity: 'blocking' | 'warning' | 'informational';

  condition: string;

  requiredEvidence: string[];

  appliesTo: string[];

  waiverAllowed: boolean;
}
```

### 10.2 规则分类

- Build Rules。
- Static Rules。
- Test Rules。
- Coverage Rules。
- Semantic Rules。
- Visual Rules。
- Performance Rules。
- Compatibility Rules。
- Reliability Rules。
- Defect Rules。
- Evidence Rules。
- Release Rules。

### 10.3 规则优先级

门禁规则不能简单地通过加权平均抵消严重问题。

例如：

- 核心 Runtime 生命周期测试失败不能被高单元测试通过率抵消。
- 视觉语义错误不能被性能改善抵消。
- P0 缺陷不能被大量 P4 缺陷关闭数量抵消。
- 缺少 Release Evidence 不能通过其他测试数量补偿。

### 10.4 规则版本化

门禁规则必须版本化。

修改门禁规则应记录：

- 旧规则。
- 新规则。
- 修改原因。
- 影响的测试范围。
- 生效版本。
- 审核记录。

不能在发布过程中临时修改规则以绕过失败。

---

## 11. 测试覆盖率与质量度量

### 11.1 覆盖率指标

可以采集：

- Line Coverage。
- Branch Coverage。
- Function Coverage。
- Statement Coverage。
- Module Coverage。

这些指标只作为辅助信息。

### 11.2 领域覆盖率

本项目更应关注：

- 六层语义 Contract 覆盖。
- 领域不变量覆盖。
- 边界条件覆盖。
- 错误路径覆盖。
- 生命周期状态覆盖。
- 资源所有权转换覆盖。
- Renderer Capability 覆盖。
- Worker 状态和并发路径覆盖。

### 11.3 风险加权覆盖

高风险模块需要更高测试要求。

重点模块：

- Runtime Lifecycle。
- Semantic Pipeline。
- Scene Transaction。
- Dependency Invalidation。
- Renderer Resource Management。
- Worker Ownership Transfer。
- GPU Recovery。
- Plugin Lifecycle。
- Adapter Ownership。
- Color Space Conversion。
- Serialization。
- Package Export。

### 11.4 质量指标

建议持续跟踪：

| 指标 | 目标 |
|---|---|
| Required Test Pass Rate | 必需测试通过率 |
| Critical Test Pass Rate | 核心测试通过率 |
| Test Execution Success Rate | 有效执行率 |
| Flaky Test Rate | 不稳定测试比例 |
| Escaped Defect Rate | 逃逸缺陷率 |
| Defect Reopen Rate | 缺陷重开率 |
| Mean Time to Detect | 平均发现时间 |
| Mean Time to Resolve | 平均解决时间 |
| Regression Detection Rate | 回归发现率 |
| Evidence Completeness | 证据完整率 |
| Gate Failure Rate | 门禁失败率 |
| Quarantine Age | 测试隔离持续时间 |

### 11.5 指标解释

质量指标必须结合趋势、风险和测试范围解释。

禁止：

- 为提高通过率删除失败测试。
- 为提高覆盖率编写无实际断言的测试。
- 通过降低门禁要求制造质量改善。
- 将缺陷关闭数量直接当作产品质量。
- 将 Flaky Test 隐藏在平均通过率中。

---

## 12. 缺陷治理模型

### 12.1 Defect

```ts
interface Defect {
  defectId: string;

  title: string;
  description: string;

  category: string;
  severity: 'P0' | 'P1' | 'P2' | 'P3' | 'P4';

  status:
    | 'new'
    | 'triaged'
    | 'accepted'
    | 'in-progress'
    | 'fixed'
    | 'verified'
    | 'closed'
    | 'reopened'
    | 'deferred';

  affectedVersion?: string;
  fixedVersion?: string;

  affectedModules: string[];

  reproductionSteps?: string[];
  evidenceIds: string[];

  createdAt: string;
  updatedAt: string;
}
```

### 12.2 缺陷分类

| 分类 | 说明 |
|---|---|
| Functional | 功能行为错误 |
| Semantic | 领域语义错误 |
| Structural | 数据结构或模型错误 |
| Rendering | 渲染行为错误 |
| Visual | 视觉质量错误 |
| Performance | 性能退化 |
| Memory | 内存或资源问题 |
| Concurrency | 并发和竞态问题 |
| Compatibility | 环境兼容性问题 |
| Lifecycle | 生命周期问题 |
| Recovery | 恢复失败 |
| Security | 安全问题 |
| Documentation | 文档与实现不一致 |
| Infrastructure | 测试基础设施问题 |

### 12.3 缺陷严重级别

| 级别 | 名称 | 判定原则 |
|---|---|---|
| P0 | Critical | 核心功能不可用、数据破坏或重大安全风险 |
| P1 | High | 主要能力严重受损或关键支持环境不可用 |
| P2 | Medium | 局部功能异常，有明确影响范围 |
| P3 | Low | 非关键问题或有限质量退化 |
| P4 | Trivial | 轻微问题、展示和文档瑕疵 |

严重程度描述影响，不等同于修复优先级。

### 12.4 缺陷优先级

优先级还应考虑：

- 受影响用户范围。
- 复现概率。
- 业务影响。
- 是否存在回退方案。
- 修复成本。
- 发布风险。
- 是否影响数据和资源安全。

### 12.5 缺陷生命周期

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Triaged
    Triaged --> Accepted
    Triaged --> Deferred
    Accepted --> InProgress
    InProgress --> Fixed
    Fixed --> Verified
    Verified --> Closed
    Verified --> Reopened
    Closed --> Reopened
    Reopened --> InProgress
    Deferred --> Triaged
```

### 12.6 缺陷关闭条件

缺陷不能仅因为代码修改完成就关闭。

关闭必须满足：

1. 修复实现已提交。
2. 对应回归测试已建立或更新。
3. 测试在目标环境执行通过。
4. 原始失败场景得到验证。
5. 相关质量证据已保存。
6. 不存在未处理的关联问题。

### 12.7 缺陷重开

出现以下情况应重新打开：

- 原始问题仍可复现。
- 修复只覆盖部分环境。
- 修复引入新的同类问题。
- 回归测试无法证明问题解决。
- 原问题被错误归类或关闭。

---

## 13. Flaky Test 治理

### 13.1 定义

Flaky Test 指在代码、测试输入和环境条件未发生实质变化时，重复执行结果不稳定的测试。

### 13.2 常见原因

- 非确定性随机数。
- 时间依赖。
- 异步任务竞态。
- GPU 和浏览器调度波动。
- 环境资源竞争。
- 外部网络依赖。
- 测试清理不完整。
- 共享状态污染。
- 不稳定的视觉阈值。
- 不正确的超时配置。

### 13.3 处理流程

```text
Detect Flaky Test
  → Collect Repeated Results
  → Classify Root Cause
  → Create Defect
  → Fix Test or Product
  → Re-run Stability Check
  → Remove Quarantine
```

### 13.4 Quarantine 规则

允许隔离不稳定测试，但必须：

- 创建治理记录。
- 明确影响范围。
- 保留原始失败。
- 设置责任人。
- 设置有效期限。
- 建立替代验证。
- 定期重新评估。

关键语义和生命周期测试不得因不稳定而无限期隔离。

### 13.5 重试策略

重试仅用于诊断和基础设施瞬态故障。

重试成功不能自动覆盖首次失败。

报告必须显示：

- 初次结果。
- 重试次数。
- 每次结果。
- 最终分类。
- 是否存在不稳定行为。

---

## 14. 测试豁免与例外治理

### 14.1 Waiver

测试豁免是对特定质量规则的临时例外批准。

```ts
interface QualityWaiver {
  waiverId: string;

  gateId: string;
  ruleId: string;

  reason: string;
  riskAssessment: string;

  affectedScope: string[];

  approvedBy: string;
  approvedAt: string;

  expiresAt: string;

  remediationPlan?: string;
}
```

### 14.2 豁免限制

原则上不得豁免：

- 核心语义正确性。
- 严重数据破坏风险。
- 关键资源所有权安全。
- 核心 Runtime 生命周期完整性。
- 重大安全问题。
- 关键发布产物完整性。

对于其他测试，是否允许豁免必须由风险级别和发布政策决定。

### 14.3 豁免审批

审批必须记录：

- 为什么不能立即修复。
- 影响哪些用户和环境。
- 是否有替代验证。
- 是否存在回退方案。
- 风险接受主体。
- 失效时间。
- 后续处理计划。

过期豁免自动失效，不得静默延续。

---

## 15. 测试数据与 Fixture 治理

### 15.1 Fixture Registry

Fixture 必须具有：

- Fixture ID。
- Fixture Version。
- 数据来源。
- 内容 Hash。
- 关联测试。
- 创建时间。
- 修改记录。
- 适用环境。

### 15.2 Fixture 分类

| 类型 | 用途 |
|---|---|
| Minimal | 最小测试数据 |
| Typical | 典型场景 |
| Boundary | 边界条件 |
| Invalid | 非法输入 |
| Stress | 压力测试 |
| Golden | 参考结果 |
| Regression | 历史缺陷复现 |
| Compatibility | 跨环境验证 |

### 15.3 Fixture 变更

Fixture 变化必须记录版本。

特别是 Golden Image：

- 不允许自动覆盖。
- 变更必须有差异报告。
- 需要人工审核。
- 必须关联变更原因。
- 必须保留历史版本。

### 15.4 测试数据安全

测试数据应避免包含：

- 真实用户隐私。
- 生产环境凭证。
- 私有访问令牌。
- 未经许可的外部资源。
- 不必要的个人数据。

测试报告不得泄漏密钥和敏感环境变量。

---

## 16. 缺陷与质量证据追踪

### 16.1 追踪模型

```mermaid
flowchart TD
    A[Requirement] --> B[Contract]
    B --> C[Test Specification]
    C --> D[Test Execution]
    D --> E[Test Evidence]
    E --> F[Quality Gate]
    D --> G[Defect]
    G --> H[Fix Commit]
    H --> I[Regression Test]
    I --> J[Verification Evidence]
    J --> F
    F --> K[Release Decision]
```

### 16.2 双向追踪

必须支持：

**从需求追踪到测试**

- 需求是否具有测试。
- Contract 是否具有验证。
- ADR 是否存在回归测试。
- 高风险模块是否具有专项测试。

**从测试追踪到需求**

- 测试验证哪项需求。
- 测试使用哪个 Contract。
- 测试覆盖哪些模块。
- 测试失败影响哪些质量要求。

### 16.3 缺陷追踪

缺陷必须关联：

- 原始测试执行。
- 失败证据。
- 影响模块。
- 相关 Contract。
- 修复 Commit。
- 回归测试。
- 验证证据。

### 16.4 质量追踪完整性

无法建立完整追踪关系时，应将其标记为追踪缺口。

追踪缺口不能被误认为质量缺陷已解决。

---

## 17. 发布质量准入

### 17.1 Release Quality Package

每个正式发布候选版本必须形成质量证据包。

至少包括：

- Build Evidence。
- Static Analysis Evidence。
- Unit Test Evidence。
- Contract Test Evidence。
- Integration Test Evidence。
- Visual Regression Evidence。
- Performance Evidence。
- Compatibility Evidence。
- Reliability Evidence。
- Defect Summary。
- Waiver Summary。
- Quality Gate Result。

### 17.2 发布准入条件

正式发布前必须满足：

1. 发布产物构建成功。
2. 核心质量门禁通过。
3. 核心语义测试通过。
4. 关键 Renderer 测试通过。
5. 必要视觉回归通过。
6. 性能回归达到发布预算。
7. 支持环境兼容性得到验证。
8. 关键生命周期和资源测试通过。
9. 不存在未批准的 P0/P1 缺陷。
10. 所有必要豁免仍在有效期内。
11. 质量证据包完整。
12. 发布版本和证据中的版本一致。

### 17.3 发布阻断

以下情况必须阻断发布：

- P0 缺陷未解决。
- 关键数据或资源安全问题。
- 核心语义测试失败。
- 关键质量证据缺失。
- 核心构建失败。
- 关键 Renderer 或 Runtime 不可用。
- 发布产物与测试版本不一致。

### 17.4 发布后的验证

发布完成后还应执行：

- Package Installation Smoke Test。
- Public Export Validation。
- Documentation Link Validation。
- Basic Runtime Smoke Test。
- 发布产物完整性验证。

发布成功不代表发布后验证已经完成。

---

## 18. 自动化平台安全与可靠性

### 18.1 执行环境安全

测试执行器应：

- 使用最小权限。
- 隔离不可信测试输入。
- 限制网络访问。
- 限制文件访问范围。
- 限制 CPU、内存和 GPU 资源。
- 避免暴露生产凭证。
- 记录关键执行操作。

### 18.2 测试脚本治理

测试脚本应：

- 纳入版本控制。
- 执行静态检查。
- 具有明确依赖。
- 设置超时。
- 支持失败诊断。
- 避免无界循环。
- 避免不可控外部依赖。

### 18.3 平台自身可靠性

测试平台也必须接受验证：

- Scheduler 故障。
- Worker 崩溃。
- 结果存储失败。
- 重复任务。
- 并发冲突。
- 超时任务。
- 取消任务。
- 证据写入失败。
- 环境资源耗尽。

自动化平台故障不能被误认为产品测试通过。

---

## 19. 质量仪表盘与持续改进

### 19.1 Dashboard 视图

建议提供：

| 视图 | 内容 |
|---|---|
| Project Quality | 项目整体质量状态 |
| Test Execution | 测试执行趋势 |
| Gate Status | 各级门禁状态 |
| Defect Overview | 缺陷分布 |
| Flaky Tests | 不稳定测试 |
| Coverage | 覆盖率和领域覆盖 |
| Performance | 性能回归 |
| Compatibility | 浏览器和设备矩阵 |
| Visual Regression | 视觉差异 |
| Evidence Traceability | 证据追踪完整性 |

### 19.2 质量趋势

必须关注：

- 测试失败趋势。
- 缺陷逃逸趋势。
- 缺陷重开趋势。
- Flaky Test 趋势。
- 测试执行时间趋势。
- 性能退化趋势。
- 兼容性故障趋势。
- 质量门禁豁免趋势。

### 19.3 持续改进循环

```text
Measure
  → Analyze
  → Identify Risk
  → Improve Test
  → Improve Product
  → Verify
  → Update Baseline
```

持续改进必须以真实质量证据为依据，不能只追求仪表盘数值改善。

---

## 20. 验收标准

### 20.1 自动化平台

- TQG-001：具备统一测试触发机制。
- TQG-002：支持变更驱动测试计划。
- TQG-003：支持测试任务依赖关系。
- TQG-004：支持并行测试执行。
- TQG-005：支持任务超时和取消。
- TQG-006：支持执行环境隔离。
- TQG-007：支持测试结果统一收集。
- TQG-008：支持测试失败分类。

### 20.2 测试结果与证据

- TQG-009：统一 Test Execution Result 模型。
- TQG-010：支持 Passed、Failed、Skipped、Blocked、Flaky 等状态。
- TQG-011：支持测试证据关联。
- TQG-012：支持证据版本和完整性校验。
- TQG-013：支持测试报告生成。
- TQG-014：支持历史测试结果查询。
- TQG-015：支持 Requirement 到 Evidence 双向追踪。
- TQG-016：不允许缺失证据的测试被标记为 Verified。

### 20.3 质量门禁

- TQG-017：定义 G0～G5 门禁等级。
- TQG-018：每个门禁具有版本化规则。
- TQG-019：支持 Blocking、Warning 和 Informational 规则。
- TQG-020：关键测试失败能够阻断合并。
- TQG-021：关键质量问题能够阻断发布。
- TQG-022：支持门禁豁免审批。
- TQG-023：豁免具有明确有效期。
- TQG-024：Waived 不等同于 Passed。
- TQG-025：支持门禁结果历史追踪。

### 20.4 缺陷治理

- TQG-026：建立统一 Defect 模型。
- TQG-027：支持 P0～P4 严重程度。
- TQG-028：支持缺陷生命周期管理。
- TQG-029：缺陷关闭必须具备回归验证证据。
- TQG-030：支持缺陷重开。
- TQG-031：支持缺陷与测试执行关联。
- TQG-032：支持 Flaky Test 识别和治理。
- TQG-033：Quarantined Test 不得伪装为 Passed。
- TQG-034：支持测试豁免过期管理。

### 20.5 发布与持续改进

- TQG-035：正式发布具备 Release Quality Package。
- TQG-036：发布质量证据与代码版本一致。
- TQG-037：支持性能和兼容性质量门禁。
- TQG-038：支持质量趋势分析。
- TQG-039：支持测试平台自身可靠性验证。
- TQG-040：正式发布决策能够追踪至测试、证据、缺陷和门禁结果。

---

## 21. 分阶段实施计划

### Phase 1：测试执行与结果统一

目标：

- 建立统一测试触发。
- 建立 Test Plan。
- 建立 Test Suite Registry。
- 建立 Test Execution Result。
- 建立测试报告。

交付：

- 测试编排基础设施。
- 统一结果模型。
- 执行环境记录。
- 基础质量仪表盘。

### Phase 2：质量证据与门禁

目标：

- 建立 Quality Evidence。
- 建立 Gate Rule。
- 建立 G0～G2 门禁。
- 建立测试结果聚合。

交付：

- Evidence Registry。
- Quality Gate Evaluator。
- PR Gate。
- Main Gate。

### Phase 3：缺陷和异常治理

目标：

- 建立 Defect Workflow。
- 建立 Flaky Test 管理。
- 建立 Waiver 管理。
- 建立回归验证流程。

交付：

- Defect Manager。
- Quarantine Registry。
- Waiver Workflow。
- Regression Tracking。

### Phase 4：全量测试治理

目标：

- 集成视觉回归。
- 集成性能测试。
- 集成兼容性矩阵。
- 建立 Nightly 和 RC Gate。

交付：

- G3 Nightly Gate。
- G4 Release Candidate Gate。
- 多维质量报告。
- 完整测试矩阵。

### Phase 5：发布质量与持续改进

目标：

- 建立 G5 Release Gate。
- 建立 Release Quality Package。
- 建立质量趋势分析。
- 建立持续改进机制。

交付：

- Release Quality Package。
- Release Quality Gate。
- Quality Dashboard。
- 质量证据追踪闭环。

---

## 22. 禁止事项

1. 禁止将测试执行成功率作为唯一质量标准。
2. 禁止通过删除失败测试提高通过率。
3. 禁止将 Blocked 或 Inconclusive 自动转换为 Passed。
4. 禁止将 Quarantined 测试当作通过测试。
5. 禁止在没有证据的情况下关闭缺陷。
6. 禁止在发布过程中临时降低门禁标准以绕过失败。
7. 禁止永久豁免关键测试。
8. 禁止将代码覆盖率等同于质量保证。
9. 禁止通过忽略环境差异制造兼容性通过结论。
10. 禁止将视觉质量、性能质量和语义质量混合加权抵消。
11. 禁止覆盖历史测试证据。
12. 禁止自动覆盖 Golden Image。
13. 禁止测试基础设施失败后仍然宣称产品验证通过。
14. 禁止将未执行测试标记为 Verified。
15. 禁止缺少 Release Quality Package 的正式发布。
16. 禁止让测试自动化平台无边界地访问生产凭证和用户数据。

---

## 23. 架构决策记录（ADR）

### ADR-TQG-001：统一 Test Execution Result

**决策**：所有测试类型采用统一结果模型。

**理由**：便于跨测试类型进行质量聚合、缺陷关联和门禁判定。

### ADR-TQG-002：Quality Gate 规则版本化

**决策**：质量门禁规则必须具有稳定 ID 和版本。

**理由**：避免门禁规则在测试执行过程中发生不可追踪变化。

### ADR-TQG-003：测试结果与质量证据分离

**决策**：Test Execution Result 和 Quality Evidence 是不同概念。

**理由**：测试结果描述执行事实，质量证据描述能够支持质量结论的完整材料。

### ADR-TQG-004：Waived 不等同于 Passed

**决策**：豁免状态独立存在，不参与普通通过状态统计。

**理由**：风险接受不能被解释为质量验证成功。

### ADR-TQG-005：缺陷关闭必须具备回归证据

**决策**：缺陷必须经过修复和验证才能关闭。

**理由**：防止只修改代码而未证明问题解决。

### ADR-TQG-006：Flaky Test 必须治理

**决策**：允许短期隔离，但必须具备责任人、有效期和替代验证。

**理由**：避免不稳定测试长期侵蚀质量门禁可信度。

### ADR-TQG-007：变更驱动测试不能替代核心回归

**决策**：影响分析用于优化测试选择，核心回归仍然必须按门禁执行。

**理由**：静态依赖分析无法保证发现所有运行时影响。

### ADR-TQG-008：发布必须具备完整质量证据包

**决策**：正式发布需要形成与发布版本绑定的 Release Quality Package。

**理由**：使发布质量结论可审计、可追踪、可复核。

---

## 24. 规范冻结建议

本规范建议作为 GAQ-09 系列最后一篇规范进入评审。

建议冻结以下核心决策：

1. 统一测试自动化架构。
2. 变更驱动测试与核心回归结合。
3. Test Plan、Test Suite 和 Test Execution Result 分离。
4. 质量证据独立管理。
5. G0～G5 分级质量门禁。
6. 门禁规则版本化。
7. 缺陷生命周期和严重程度统一。
8. Flaky Test 必须有期限地治理。
9. Waiver 必须具备风险、审批和失效时间。
10. 发布必须具备 Release Quality Package。
11. 测试失败、环境失败和证据缺失严格区分。
12. 质量结论必须可追踪到真实测试证据。

**当前状态：Proposed。**

本规范定义测试自动化、门禁和缺陷治理目标，不代表自动化平台、质量仪表盘、缺陷工作流或 CI/CD 门禁已经实际实现。

---

## 25. GAQ-09 系列最终闭环

GAQ-09 系列由十篇规范组成，覆盖从单元测试到发布质量治理的完整测试生命周期。

| 编号 | 规范名称 | 核心职责 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 测试治理基线 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 领域正确性 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 语义执行链路 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 场景模型正确性 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 渲染执行正确性 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 并发可靠性 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 视觉质量 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 性能质量 |
| GAQ-09-09 | 兼容性、跨浏览器与跨设备测试规范 | 环境兼容性 |
| GAQ-09-10 | 测试自动化、质量门禁与缺陷治理规范 | 测试工程治理 |

### 25.1 整体质量验证链路

```mermaid
flowchart TD
    A[Domain Correctness] --> B[Pipeline Integration]
    B --> C[Scene and Render Graph]
    C --> D[Renderer Consistency]
    D --> E[Worker and Concurrency]
    E --> F[Visual Regression]
    F --> G[Performance Verification]
    G --> H[Compatibility Verification]
    H --> I[Automation and Quality Gates]
    I --> J[Release Quality Evidence]
```

### 25.2 系列完成后的质量能力

完成 GAQ-09 规范体系后，项目应具备以下质量验证能力：

- 六层语义模型的领域正确性验证。
- Runtime 和 Semantic Pipeline 的集成验证。
- Scene Model 和事务一致性验证。
- Render Graph 与多 Renderer 一致性验证。
- Worker、异步任务和并发可靠性验证。
- 跨后端视觉回归和确定性验证。
- CPU、GPU、内存和长期运行性能验证。
- 跨浏览器、操作系统和设备兼容性验证。
- 自动化测试编排和质量门禁。
- 缺陷治理、质量证据和发布准入。

### 25.3 系列完成判定

**GAQ-09 文档系列：10 / 10 篇，全部生成。**

系列文档生成完成不代表对应测试能力已经实现。后续工程实施应以 GAQ-12 的分阶段实施与验收计划为统一依据，并通过 GAQ-10 的产品工程与发布治理完成工程化落地。

---

**文档结束**

**规范编号：GAQ-09-10**

**版本：V1.0**

**状态：Proposed**