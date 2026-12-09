# GAQ-12-03：分阶段验收标准、质量门禁与交付证据规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-12-03 |
| 规范名称 | 分阶段验收标准、质量门禁与交付证据规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-12：分阶段实施与验收 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | M0～M8 全部实施阶段 |
| 前置规范 | GAQ-12-01、GAQ-12-02 |
| 关联规范 | GAQ-00～GAQ-11 |

---

## 1. 规范目的

### 1.1 建设目标

建立统一的工程验收、质量门禁与交付证据管理体系，使 Generative Geometric Art Engine 的实施工作具备：

1. 明确的验收条件。
2. 可重复的验证方法。
3. 可追溯的交付证据。
4. 可审计的质量判定。
5. 可执行的阶段门禁。
6. 可控的例外审批。
7. 可验证的整改与重新验收机制。

本规范解决从工程实施到阶段交付之间的质量治理问题。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Requirement-based | 验收必须关联明确需求或规范条款 |
| Evidence-based | 验收结论必须有可验证证据 |
| Risk-based | 高风险能力必须具有更严格的验收要求 |
| Repeatable | 验收过程应能够重复执行 |
| Auditable | 验收过程和决策必须可追溯 |
| Independent | 高风险验收应具备独立审查 |
| No implicit pass | 未执行、未验证、无证据不得视为通过 |
| Version-aware | 验收结论必须绑定具体版本和环境 |

### 1.3 与前置规范的关系

- GAQ-12-01 定义 M0～M8 阶段路线、里程碑和阶段交付治理。
- GAQ-12-02 定义 Work Package、Task、依赖关系与任务状态。
- GAQ-12-03 定义验收标准、验证活动、交付证据和阶段门禁。

三者形成：

`Phase Plan → Work Breakdown → Acceptance Definition → Verification → Evidence → Gate Decision`

---

## 2. 验收治理对象

### 2.1 验收层级

| 层级 | 验收对象 | 核心判定 |
|---|---|---|
| L1 | Implementation Task | 单项工程任务是否完成 |
| L2 | Work Package | 独立交付单元是否满足验收条件 |
| L3 | Workstream | 跨任务、跨模块成果是否完整 |
| L4 | Phase | 阶段目标和质量门禁是否满足 |
| L5 | Release | 产品交付是否具备发布条件 |

上级验收必须考虑下级验收结果，但不能仅通过汇总下级状态自动判定。

例如：

- 所有 Task 显示 Implemented，不代表 Work Package 已通过。
- 所有 Work Package 已通过，不代表 Phase 必然通过。
- 所有 Phase 已通过，不代表 Stable Release 自动获得批准。

### 2.2 验收对象关系

```text
AcceptancePlan
    |
    +-- AcceptanceCriterion
    |       |
    |       +-- AcceptanceCase
    |               |
    |               +-- VerificationRun
    |                       |
    |                       +-- EvidenceArtifact
    |
    +-- GateDecision
            |
            +-- Passed
            +-- Passed with Conditions
            +-- Failed
            +-- Blocked
            +-- Waived
```

### 2.3 核心实体

| 实体 | 职责 |
|---|---|
| AcceptancePlan | 验收计划 |
| AcceptanceCriterion | 验收标准 |
| AcceptanceCase | 具体验收用例 |
| VerificationMethod | 验证方法 |
| VerificationRun | 验证执行记录 |
| EvidenceArtifact | 交付证据 |
| GateDefinition | 门禁定义 |
| GateDecision | 门禁判定 |
| WaiverRecord | 验收豁免记录 |
| ReworkRecord | 整改与重新验收记录 |

---

## 3. Acceptance Criterion 验收标准模型

### 3.1 标准定义

Acceptance Criterion 是判定某项工程成果是否满足预期要求的可验证条件。

每项验收标准必须具备：

- 唯一标识。
- 明确的验收对象。
- 对应的需求或规范引用。
- 可观察的预期结果。
- 验证方法。
- 判定规则。
- 证据要求。
- 适用环境。
- 风险等级。

不允许使用以下模糊描述作为唯一验收标准：

- 性能良好。
- 架构合理。
- 体验优秀。
- 支持全部功能。
- 运行稳定。
- 兼容主流浏览器。

这些描述必须进一步拆解为可测量指标或可审查条件。

### 3.2 验收标准分类

| Criterion Type | 说明 | 示例 |
|---|---|---|
| Functional | 功能正确性 | Runtime 可以成功初始化 |
| Contract | 接口契约 | Renderer 遵守统一生命周期接口 |
| Semantic | 语义正确性 | 六层语义结果满足领域不变量 |
| Structural | 结构完整性 | Scene Graph 不存在非法循环 |
| Performance | 性能要求 | 满足规定的性能预算 |
| Reliability | 可靠性 | 设备丢失后能够按契约恢复 |
| Security | 安全要求 | Plugin 权限不超过声明范围 |
| Compatibility | 兼容性 | 浏览器和框架适配符合矩阵 |
| Visual | 视觉质量 | 输出符合规定的视觉容差 |
| Documentation | 文档完整性 | 公共 API 具有完整使用说明 |
| Operational | 工程运行能力 | 发布产物可以独立安装和消费 |

### 3.3 验收标准结构

建议使用以下结构：

```typescript
interface AcceptanceCriterion {
  id: string;

  title: string;
  description: string;

  targetId: string;
  requirementRefs: string[];

  type:
    | "functional"
    | "contract"
    | "semantic"
    | "structural"
    | "performance"
    | "reliability"
    | "security"
    | "compatibility"
    | "visual"
    | "documentation"
    | "operational";

  priority: "P0" | "P1" | "P2" | "P3";

  preconditions: string[];
  inputs: unknown[];
  expectedResults: string[];

  verificationMethods: VerificationMethod[];

  acceptanceRule: string;
  tolerance?: Record<string, unknown>;

  requiredEvidenceTypes: string[];

  environmentProfile?: string;
  validityPolicy?: string;
}
```

### 3.4 验收标准质量要求

每项 Criterion 必须回答：

1. 验收什么？
2. 为什么需要验收？
3. 依据哪项规范？
4. 如何执行验证？
5. 预期结果是什么？
6. 允许的误差是多少？
7. 需要什么证据？
8. 哪些情况必须判定失败？

无法回答上述问题的标准必须先完善，再进入正式验收。

---

## 4. Acceptance Case 验收用例

### 4.1 定义

Acceptance Case 是对一个或多个验收标准进行具体验证的执行单元。

一个 Criterion 可以对应多个 Acceptance Case。

例如：

```text
Criterion: RENDERER-SELECTOR-001
    |
    +-- Case: 自动选择可用 Renderer
    |
    +-- Case: Strict 模式拒绝不兼容后端
    |
    +-- Case: Preferred 模式执行回退
    |
    +-- Case: 初始化失败后的候选切换
```

### 4.2 验收用例结构

```typescript
interface AcceptanceCase {
  id: string;
  criterionId: string;

  title: string;
  objective: string;

  preconditions: string[];
  testInputs: unknown[];

  steps: string[];
  expectedResults: string[];

  verificationMethod: string;

  environmentProfile: string;
  evidenceRequirements: string[];

  riskLevel: "critical" | "high" | "medium" | "low";
}
```

### 4.3 用例设计要求

- 每个 P0 验收标准至少关联一个明确的验收用例。
- 核心状态机必须覆盖正常路径、异常路径和终态。
- 资源管理必须覆盖创建、使用、释放及异常恢复。
- 并发功能必须覆盖竞态和取消场景。
- 增量执行必须与完整执行进行语义一致性验证。
- 视觉评价必须覆盖正常输入、边界输入和代表性作品。
- 发布验收必须基于实际发布产物，而不是仅基于 Workspace 源码。

---

## 5. Verification Method 验证方法

### 5.1 方法分类

| 方法 | 说明 | 典型用途 |
|---|---|---|
| Inspection | 人工或自动检查 | 代码结构、文档、依赖清单 |
| Analysis | 分析模型或数据 | 性能分析、架构依赖分析 |
| Demonstration | 实际演示运行行为 | 初始化、交互、导出 |
| Test | 按测试条件执行 | 单元、集成、视觉和兼容性测试 |

### 5.2 Test 分类

```text
Test
├── Static Test
├── Unit Test
├── Contract Test
├── Integration Test
├── System Test
├── End-to-End Test
├── Visual Regression Test
├── Performance Test
├── Stress Test
├── Reliability Test
├── Compatibility Test
└── Security Test
```

### 5.3 验证方法选择

| 验收对象 | 推荐方法 |
|---|---|
| 架构边界 | Inspection + Analysis |
| 领域模型 | Unit + Property-based Test |
| 公共接口 | Contract Test |
| Runtime | Integration + E2E |
| Scene Transaction | Unit + Integration + Fault Injection |
| Renderer | Contract + Browser + Visual Test |
| Worker | Concurrency + Stress + Reliability Test |
| GPU 资源 | Lifecycle + Recovery Test |
| 性能优化 | Benchmark + Regression Test |
| Plugin | Security + Lifecycle + Contract Test |
| Framework Adapter | Integration + Compatibility Test |
| NPM Package | Tarball + Consumer Test |
| 视觉质量评价 | Golden Dataset + Expert Review |

### 5.4 验证结果状态

必须区分：

- Passed：实际执行并通过。
- Failed：执行后不满足条件。
- Skipped：明确跳过。
- Blocked：由于前置条件不足无法执行。
- Flaky：重复执行结果不稳定。
- Quarantined：临时隔离，不计为通过。
- Timed Out：超出规定执行时间。
- Not Executed：尚未执行。

`Skipped`、`Blocked`、`Flaky`、`Quarantined` 和 `Not Executed` 均不得自动转换为 Passed。

---

## 6. Evidence Artifact 交付证据模型

### 6.1 证据原则

验收结论必须建立在真实、完整、可追溯的证据上。

证据必须能够说明：

- 哪项工作被验证？
- 谁或什么系统执行了验证？
- 使用了哪个代码版本？
- 使用了什么构建产物？
- 在什么环境下执行？
- 什么时候执行？
- 执行结果是什么？
- 证据是否完整、有效？

### 6.2 证据类型

| Evidence Type | 内容 |
|---|---|
| Test Report | 测试执行报告 |
| Build Report | 构建报告 |
| Type Check Report | 类型检查结果 |
| Static Analysis | 静态分析报告 |
| Benchmark Report | 性能基准结果 |
| Visual Report | 视觉回归结果 |
| Screenshot | 实际运行截图 |
| Video Capture | 运行过程记录 |
| API Diff | 公共 API 差异 |
| Dependency Audit | 依赖安全审计 |
| License Report | 许可证审计 |
| SBOM | 软件物料清单 |
| Artifact Hash | 产物完整性校验 |
| Review Record | 人工评审记录 |
| ADR Record | 架构决策记录 |
| Release Manifest | 发布清单 |

### 6.3 Evidence Artifact 数据模型

```typescript
interface EvidenceArtifact {
  id: string;

  type: string;
  title: string;
  description?: string;

  source: {
    producer: string;
    producerVersion?: string;
    executionId?: string;
  };

  traceability: {
    criterionIds: string[];
    caseIds: string[];
    workPackageIds: string[];
    phaseId: string;
  };

  provenance: {
    commitSha: string;
    buildId?: string;
    artifactId?: string;
    testRunId?: string;
    environmentId?: string;
  };

  integrity: {
    algorithm: "sha256";
    hash: string;
    immutable: boolean;
  };

  timestamps: {
    createdAt: string;
    verifiedAt?: string;
    expiresAt?: string;
  };

  reviewStatus:
    | "pending"
    | "accepted"
    | "rejected"
    | "expired";

  location: string;
}
```

### 6.4 证据完整性

证据应满足以下要求：

1. 具有稳定唯一 ID。
2. 记录来源和生成方式。
3. 关联具体 Commit。
4. 记录测试或构建环境。
5. 保留原始执行结果。
6. 生成可供审查的摘要。
7. 使用 Hash 验证文件完整性。
8. 记录人工审查和批准信息。
9. 重要证据必须具有保留期限。
10. 证据失效后必须重新执行相关验证。

### 6.5 原始证据与摘要分离

```text
Evidence
├── Raw Evidence
│   ├── Original Test Logs
│   ├── Benchmark Data
│   ├── Visual Images
│   └── Execution Metadata
│
├── Derived Evidence
│   ├── Summary Report
│   ├── Aggregated Metrics
│   ├── Comparison Report
│   └── Quality Analysis
│
└── Review Evidence
    ├── Reviewer Decision
    ├── Review Comments
    └── Approval Record
```

原始证据不得被摘要或人工编辑后的结果覆盖。

### 6.6 证据有效性

以下情况应将证据标记为无效或需要重新验证：

- 对应 Commit 已发生影响验收结果的变化。
- 测试环境与要求不匹配。
- 依赖版本发生关键变化。
- 证据文件 Hash 不一致。
- 证据缺少必要元数据。
- 测试脚本或验收标准已更新。
- 证据已超过规定有效期。
- 无法确认执行结果的真实性。

证据有效性不能仅通过文件存在与否判断。

---

## 7. Gate Definition 质量门禁

### 7.1 门禁模型

质量门禁是对某个交付层级的正式质量判定。

门禁必须定义：

- Gate ID。
- Gate 名称。
- 适用阶段。
- 必须满足的 Criterion。
- 必须提供的 Evidence。
- 阻断条件。
- 评审责任主体。
- 决策权限。
- 失败处理方式。

### 7.2 G0～G7 门禁体系

与 GAQ-12-01 保持一致。

| Gate | 名称 | 核心目标 |
|---|---|---|
| G0 | Engineering Baseline | 工程现状与实施基础明确 |
| G1 | Core Semantic Foundation | 核心语义和 Runtime 可用 |
| G2 | Scene & Graph Foundation | Scene 与 Render Graph 贯通 |
| G3 | Renderer Foundation | 多 Renderer 执行体系可用 |
| G4 | Worker & Resource Foundation | 并行计算与资源治理可靠 |
| G5 | Performance & Quality | 性能治理和视觉质量能力成立 |
| G6 | Extension & Adapter | 扩展体系与框架适配成立 |
| G7 | Product Release Readiness | 产品工程和正式发布条件成立 |

### 7.3 Gate 判定规则

每个 Gate 具有以下判定状态：

| 状态 | 含义 |
|---|---|
| Passed | 全部强制条件满足 |
| Passed with Conditions | 满足允许条件通过的要求，附带明确整改项 |
| Failed | 存在未满足的验收标准 |
| Blocked | 关键前置条件不足，无法完成判定 |
| Waived | 经正式批准豁免特定条件 |
| Not Evaluated | 尚未进行验收 |

注意：

- Waived 不等于 Passed。
- Passed with Conditions 不允许存在不可接受的 P0 风险。
- Blocked 不等于 Failed，但不得进入依赖该 Gate 的下一阶段。
- Gate 通过后，如果发生重大变更，应重新评估门禁有效性。

### 7.4 门禁判定流程

```text
Gate Requested
      |
      v
Acceptance Scope Locked
      |
      v
Criterion Verification
      |
      v
Evidence Collection
      |
      v
Evidence Review
      |
      v
Risk Assessment
      |
      v
Gate Decision
      |
      +---- Passed
      |
      +---- Passed with Conditions
      |
      +---- Failed
      |
      +---- Blocked
      |
      +---- Waived
```

---

## 8. M0～M8 阶段验收矩阵

### 8.1 阶段验收总览

| 阶段 | 主要验收对象 | 核心门禁 |
|---|---|---|
| M0 | 工程基线 | G0 |
| M1 | Runtime 与六层语义 | G1 |
| M2 | Scene Model 与 Render Graph | G2 |
| M3 | Renderer 与输出一致性 | G3 |
| M4 | Worker 与资源管理 | G4 |
| M5 | 性能与视觉质量 | G5 |
| M6 | Extension 与 Framework Adapter | G6 |
| M7 | 完整质量验证体系 | G6 补充验收及 G7 前置 |
| M8 | 产品工程与 NPM 发布 | G7 |

M7 是正式发布前的重要质量验证阶段，不新增一个独立 Gate 编号。其成果必须满足 G7 的发布前置条件。

### 8.2 M0：工程基线验收

**目标：** 建立可信的现状评估和工程实施基础。

关联规范：

- GAQ-00
- GAQ-10-01
- GAQ-10-02
- GAQ-10-03
- GAQ-10-04

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M0-AC-001 | 仓库结构和模块边界完成盘点 | Inspection | Repository Inventory |
| M0-AC-002 | 现有 Package 和依赖关系明确 | Analysis | Dependency Graph |
| M0-AC-003 | 当前构建流程可复现 | Demonstration | Build Report |
| M0-AC-004 | 当前测试状态得到真实记录 | Test | Test Baseline |
| M0-AC-005 | 公共 API 与实现差异完成分析 | Analysis | API Audit |
| M0-AC-006 | 已知架构问题形成清单 | Inspection | Architecture Findings |
| M0-AC-007 | 实施风险和优先级得到确认 | Review | Risk Register |
| M0-AC-008 | 后续实施范围和基线版本明确 | Review | Baseline Record |

**G0 通过条件：**

- 工程现状有可追溯记录。
- 构建和测试基线已经建立，无法运行的项目有明确记录。
- 主要架构问题已经识别。
- 高风险问题具有处理计划。
- M1 的必要输入已经准备完成。

不得将尚未运行的构建和测试标记为成功。

### 8.3 M1：Core Runtime 与语义贯通验收

关联规范：

- GAQ-01
- GAQ-02
- GAQ-09-01
- GAQ-09-02
- GAQ-09-03

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M1-AC-001 | Runtime 生命周期状态正确 | Unit + Integration | Lifecycle Report |
| M1-AC-002 | Runtime 配置事务更新正确 | Contract + Integration | Configuration Test |
| M1-AC-003 | Semantic Pipeline DAG 执行正确 | Integration | Pipeline Report |
| M1-AC-004 | 六层语义契约完整 | Contract | Layer Contract Report |
| M1-AC-005 | 六层数据流贯通 | E2E | Semantic E2E Report |
| M1-AC-006 | FULL/INCREMENTAL/TARGETED 语义一致 | Property + Integration | Execution Equivalence |
| M1-AC-007 | SYNC/ASYNC/WORKER/AUTO 语义一致 | Integration | Execution Mode Report |
| M1-AC-008 | 错误传播和取消机制正确 | Reliability Test | Failure Report |
| M1-AC-009 | Runtime 资源释放符合所有权约束 | Lifecycle Test | Resource Report |

**G1 通过条件：**

- Runtime 生命周期契约完整。
- 六层语义不是孤立模块，而是进入统一执行流程。
- 核心 Pipeline 的输入、输出和错误语义可验证。
- 增量计算不能破坏语义正确性。
- 核心资源无已知不可接受的泄漏。

### 8.4 M2：Scene 与 Render Graph 验收

关联规范：

- GAQ-03
- GAQ-09-04
- GAQ-09-05

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M2-AC-001 | Scene Graph 结构合法 | Unit + Property | Graph Validation |
| M2-AC-002 | Scene Snapshot 不可变 | Contract + Test | Snapshot Test |
| M2-AC-003 | Scene Transaction 原子性正确 | Integration | Transaction Report |
| M2-AC-004 | Scene ChangeSet 变化识别正确 | Unit + Property | Diff Report |
| M2-AC-005 | Dependency Graph 依赖方向正确 | Unit | Dependency Report |
| M2-AC-006 | Invalidation 传播正确 | Integration | Invalidation Report |
| M2-AC-007 | Transform 和坐标转换正确 | Property + Numerical Test | Transform Report |
| M2-AC-008 | Render Graph DAG 合法 | Unit + Integration | Graph Validation |
| M2-AC-009 | Render Pass 依赖和资源读写正确 | Contract + Integration | Pass Execution Report |
| M2-AC-010 | 增量 Render Graph 与完整构建语义一致 | Integration | Graph Equivalence |

**G2 通过条件：**

- Scene Model 与 Render Graph 职责边界明确。
- Snapshot 和 Transaction 满足一致性要求。
- 依赖失效不会产生错误结果。
- Render Graph 的资源依赖和 Pass 顺序可验证。
- Scene 更新能够正确影响后续渲染执行。

### 8.5 M3：Renderer 与输出一致性验收

关联规范：

- GAQ-04
- GAQ-09-05
- GAQ-09-07

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M3-AC-001 | Renderer Contract 实现一致 | Contract Test | Renderer Conformance |
| M3-AC-002 | Canvas2D Renderer 可执行 | Browser Test | Canvas Report |
| M3-AC-003 | WebGL Renderer 可执行 | Browser Test | WebGL Report |
| M3-AC-004 | WebGPU Renderer 按能力支持情况执行 | Browser Test | WebGPU Report |
| M3-AC-005 | Renderer Selector 选择正确 | Integration | Selection Report |
| M3-AC-006 | Capability 协商结果正确 | Contract | Capability Report |
| M3-AC-007 | Renderer 生命周期和恢复正确 | Reliability | Recovery Report |
| M3-AC-008 | 输出尺寸、DPR 和坐标映射正确 | Integration | Surface Report |
| M3-AC-009 | 色彩空间和 Alpha 处理符合契约 | Visual + Numerical | Color Report |
| M3-AC-010 | 跨 Renderer 语义一致性成立 | Conformance | Cross-renderer Report |

**G3 通过条件：**

- 至少有一个可用 Renderer 完整支持核心绘制路径。
- 其他后端的能力支持状态必须真实报告。
- 不支持的功能不能伪装成已支持。
- 后端切换和失败回退遵守配置策略。
- 跨 Renderer 的核心语义一致性得到验证。

WebGPU 的通过条件应基于实际运行环境和设备能力，不能要求所有浏览器或设备均具备相同能力。

### 8.6 M4：Worker 与资源治理验收

关联规范：

- GAQ-05
- GAQ-06-05
- GAQ-09-06

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M4-AC-001 | Worker Task 生命周期正确 | Unit + Integration | Task Lifecycle |
| M4-AC-002 | Message Protocol 版本和消息校验正确 | Contract | Protocol Report |
| M4-AC-003 | Worker Pool 调度和背压正确 | Stress Test | Scheduler Report |
| M4-AC-004 | Cancellation 和 Timeout 机制正确 | Reliability | Cancellation Report |
| M4-AC-005 | Retry 满足幂等性约束 | Fault Injection | Retry Report |
| M4-AC-006 | Transferable 资源所有权正确 | Integration | Ownership Report |
| M4-AC-007 | OffscreenCanvas Worker 渲染正确 | Browser Test | Offscreen Report |
| M4-AC-008 | Worker 崩溃和重建路径正确 | Reliability | Recovery Report |
| M4-AC-009 | GPU/CPU 资源生命周期正确 | Lifecycle Test | Resource Report |
| M4-AC-010 | 资源释放不存在已知严重泄漏 | Stress + Analysis | Memory Report |

**G4 通过条件：**

- Worker 任务具备明确生命周期和错误语义。
- 并发与背压策略有明确边界。
- Transferable 资源所有权不会产生双重使用。
- Worker 失败不会导致 Runtime 永久失效。
- GPU 和 CPU 资源的释放及恢复路径得到验证。

### 8.7 M5：性能与视觉质量验收

关联规范：

- GAQ-06
- GAQ-11
- GAQ-09-07
- GAQ-09-08（后续完整性能基准规范）

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M5-AC-001 | 性能指标体系可采集 | Analysis + Test | Profiling Report |
| M5-AC-002 | CPU 性能基准建立 | Benchmark | CPU Baseline |
| M5-AC-003 | GPU 性能基准建立 | Benchmark | GPU Baseline |
| M5-AC-004 | 内存预算和资源监控建立 | Stress + Analysis | Memory Report |
| M5-AC-005 | Adaptive Quality 边界正确 | Integration | Quality Control Report |
| M5-AC-006 | 视觉评价维度可执行 | Evaluation Test | Evaluation Report |
| M5-AC-007 | 构图与色彩评价可验证 | Visual + Expert Review | Visual Quality Report |
| M5-AC-008 | Motion 时间质量评价可验证 | Temporal Test | Motion Report |
| M5-AC-009 | 综合评分与诊断链路正确 | Integration | Quality Assessment |
| M5-AC-010 | 代表性作品基准建立 | Review | Reference Dataset |

**G5 通过条件：**

- 性能基准具有固定测试环境和可复现输入。
- CPU、GPU、内存指标具有明确的测量边界。
- Adaptive Quality 不得擅自破坏核心语义。
- 视觉质量评价具备可复现的测试输入和结果。
- 综合评分不替代严重缺陷门禁。
- 关键评价维度具有适当的专家评审或参考数据校准计划。

性能阈值必须由真实基准数据确定，不得在没有实测依据时虚构目标数值。

### 8.8 M6：扩展体系与框架适配验收

关联规范：

- GAQ-07
- GAQ-08

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M6-AC-001 | Extension Contract 完整 | Contract | Extension Report |
| M6-AC-002 | Preset Schema 校验正确 | Unit + Migration | Preset Report |
| M6-AC-003 | Plugin 生命周期正确 | Integration | Plugin Lifecycle |
| M6-AC-004 | Plugin 权限边界正确 | Security Test | Security Report |
| M6-AC-005 | Plugin 依赖冲突可检测 | Unit | Dependency Report |
| M6-AC-006 | React Adapter 生命周期正确 | Integration | React Report |
| M6-AC-007 | Vue Adapter 响应式集成正确 | Integration | Vue Report |
| M6-AC-008 | Web Component 接口正确 | Browser Test | WCE Report |
| M6-AC-009 | SSR/Hydration 安全 | Integration | SSR Report |
| M6-AC-010 | 资源所有权和清理一致 | Reliability | Adapter Lifecycle Report |

**G6 通过条件：**

- 扩展能力不能绕过 Core 的必要契约。
- Plugin 加载和卸载具备可靠生命周期。
- Adapter 不破坏 Core 生命周期和资源所有权。
- SSR 环境不产生不必要的浏览器运行时副作用。
- 安全权限和兼容性问题已完成必要验证。

### 8.9 M7：质量验证体系验收

关联规范：

- GAQ-09
- GAQ-11
- GAQ-12-01

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M7-AC-001 | 核心测试分层完整 | Inspection | Test Architecture |
| M7-AC-002 | 核心领域单元测试覆盖 | Test | Unit Report |
| M7-AC-003 | Semantic Pipeline 集成验证 | Test | Pipeline Report |
| M7-AC-004 | Scene 和 Render Graph 验证 | Test | Graph Report |
| M7-AC-005 | Renderer Conformance 验证 | Test | Conformance Report |
| M7-AC-006 | Worker 并发和可靠性验证 | Stress + Reliability | Worker Report |
| M7-AC-007 | 视觉回归基准建立 | Visual Test | Golden Report |
| M7-AC-008 | 性能基准和回归机制建立 | Benchmark | Performance Report |
| M7-AC-009 | 代表性视觉质量基准建立 | Expert Review | Expert Review Record |
| M7-AC-010 | 缺陷和风险完成分级处理 | Review | Defect Register |

**M7 通过条件：**

- 核心质量测试能够持续执行。
- 关键场景具备稳定测试数据。
- 视觉回归结果可以追踪和审查。
- 性能回归具备基线和判定规则。
- 高风险缺陷得到处理或正式评估。
- 所有重要测试的实际执行状态有记录。

### 8.10 M8：产品工程与正式发布验收

关联规范：

- GAQ-10
- GAQ-09
- GAQ-12

验收矩阵：

| ID | 验收内容 | 验收方法 | 必要证据 |
|---|---|---|---|
| M8-AC-001 | Monorepo 结构符合治理要求 | Inspection | Repository Report |
| M8-AC-002 | 所有官方 Package 构建正确 | Build | Build Report |
| M8-AC-003 | Type Declaration 完整 | Type Test | Declaration Report |
| M8-AC-004 | Public API 与兼容性符合要求 | API Review | API Diff |
| M8-AC-005 | 文档和示例工程完整 | Inspection + Test | Documentation Report |
| M8-AC-006 | CI/CD 门禁可执行 | Demonstration | CI Report |
| M8-AC-007 | 依赖安全和许可证审计完成 | Security + Inspection | Audit Report |
| M8-AC-008 | NPM Tarball 完整性验证 | Consumer Test | Tarball Report |
| M8-AC-009 | 独立安装和消费验证通过 | E2E | Consumer Report |
| M8-AC-010 | Release Manifest 完整 | Inspection | Release Manifest |
| M8-AC-011 | 发布审批和版本决策完成 | Review | Release Approval |
| M8-AC-012 | 发布后 Registry 验证完成 | Demonstration | Post-release Report |

**G7 通过条件：**

- 所有正式发布 Package 均可独立安装和消费。
- 公开 API 和类型声明与实际产物一致。
- 依赖安全、许可证和包完整性检查满足发布政策。
- CI/CD 关键门禁有效。
- 文档与实际发布版本一致。
- 所有阻断发布的风险均已解决。
- Release Manifest 和审批记录完整。

---

## 9. 缺陷等级与门禁阻断

### 9.1 缺陷严重性

| 严重性 | 定义 | 默认门禁策略 |
|---|---|---|
| Critical | 核心语义错误、安全重大风险、数据损坏、不可恢复的资源问题 | 阻断 |
| High | 核心功能失效、关键契约不兼容、严重稳定性问题 | 原则上阻断 |
| Medium | 局部功能问题或非核心能力退化 | 评估后决定 |
| Low | 轻微问题、非关键体验或文档瑕疵 | 可进入整改计划 |

### 9.2 与工作优先级的关系

缺陷严重性和任务优先级不是同一个维度。

| 概念 | 作用 |
|---|---|
| Severity | 描述缺陷造成的影响 |
| Priority | 决定处理顺序 |
| Risk | 描述发生概率和影响组合 |
| Gate Blocking | 决定是否阻断交付 |

Critical 缺陷默认必须阻断阶段验收。

High 缺陷需要经过明确风险评估，不允许仅因为修复成本较高就忽略。

### 9.3 不可接受风险

以下风险原则上不得通过普通豁免方式放行：

- 核心几何语义错误。
- Scene 数据不可恢复地损坏。
- 资源所有权错误导致持续泄漏或非法访问。
- 关键安全边界失效。
- Plugin 未授权访问核心能力。
- Worker/Renderer 故障导致核心 Runtime 无法恢复。
- 破坏用户数据或关键作品内容。
- 发布产物与实际源码或声明版本不一致。

---

## 10. Waiver 验收豁免治理

### 10.1 豁免定义

Waiver 是对明确验收条件的有限、受控例外。

豁免不代表验收标准已经满足，也不意味着对应风险消失。

### 10.2 WaiverRecord

```typescript
interface WaiverRecord {
  id: string;

  criterionId: string;
  gateId: string;

  reason: string;
  scope: string;

  riskAssessment: {
    probability: string;
    impact: string;
    residualRisk: string;
  };

  compensatingControls: string[];

  requestedBy: string;
  approvedBy: string[];

  createdAt: string;
  expiresAt: string;

  reviewRequired: boolean;
  status:
    | "pending"
    | "approved"
    | "rejected"
    | "expired"
    | "revoked";
}
```

### 10.3 豁免要求

每项 Waiver 必须包含：

1. 被豁免的具体 Criterion。
2. 不能按原标准完成的原因。
3. 影响范围。
4. 风险分析。
5. 临时补偿措施。
6. 批准责任人。
7. 失效日期。
8. 后续整改计划。

### 10.4 豁免边界

以下内容不得通过普通 Waiver 规避：

- 核心数据完整性要求。
- 关键安全要求。
- 不可接受的资源生命周期错误。
- 核心语义正确性。
- 可能导致作品数据丢失的缺陷。

若某项要求本身需要改变，必须通过正式规范变更和架构决策，而不是简单豁免。

---

## 11. 整改与重新验收

### 11.1 Rework 流程

```text
Acceptance Failed
       |
       v
Finding Classification
       |
       v
Root Cause Analysis
       |
       v
Rework Plan
       |
       v
Implementation
       |
       v
Targeted Verification
       |
       v
Regression Verification
       |
       v
Evidence Update
       |
       v
Acceptance Re-evaluation
```

### 11.2 整改要求

- 每项失败必须有对应 Finding。
- 每项整改必须关联原验收标准。
- 修改后必须重新执行相关验证。
- 影响依赖模块时必须扩大回归范围。
- 原始失败证据必须保留。
- 新证据必须与新的 Commit 关联。
- 不允许通过删除失败记录使验收状态变为 Passed。

### 11.3 Gate 重新开启

出现以下情况时，原 Gate 应重新评估：

- 关键代码发生结构性变化。
- 关键公共契约发生变化。
- 依赖版本发生重大变化。
- 发现新的 Critical/High 缺陷。
- 关键证据被撤销或判定无效。
- 后续阶段发现前置阶段存在系统性缺陷。

Gate 重新开启不意味着所有历史验证都必须重做，应通过变更影响分析确定必要的回归范围。

---

## 12. 评审与审批责任

### 12.1 角色

| 角色 | 职责 |
|---|---|
| Implementation Owner | 对工程实现负责 |
| Verification Owner | 对验证执行负责 |
| Quality Reviewer | 对证据完整性和质量负责 |
| Architecture Reviewer | 对架构和契约一致性负责 |
| Security Reviewer | 对安全相关验收负责 |
| Release Owner | 对发布门禁和发布决策负责 |
| Gate Approver | 对阶段门禁作出正式决定 |

### 12.2 职责分离

对于 P0、Critical 和 High 风险验收：

- 实现者不能单独批准自己的验收结果。
- 关键验证必须由独立角色审查。
- 涉及安全的验收必须有安全审查。
- 涉及跨 Renderer 一致性的验收必须有跨后端证据。
- 涉及正式发布的验收必须由 Release Owner 审核。

小规模团队可以由同一人员承担多个角色，但必须保留职责和审批记录，且高风险项目应尽可能采用独立复核。

### 12.3 评审方式

支持：

- 同步验收会议。
- 异步证据评审。
- 自动化门禁。
- 专家评审。
- 发布审批会议。

评审方式可以不同，但最终 Gate Decision 必须统一记录。

---

## 13. Acceptance 状态管理

### 13.1 状态定义

| 状态 | 含义 |
|---|---|
| Not Evaluated | 尚未评价 |
| In Progress | 正在验收 |
| Passed | 已通过 |
| Passed with Conditions | 附条件通过 |
| Failed | 验收失败 |
| Blocked | 验收阻塞 |
| Waived | 已获得豁免 |
| Expired | 原验收结论或豁免已失效 |

### 13.2 状态流转

```text
Not Evaluated
      |
      v
In Progress
      |
      +---- Passed
      |
      +---- Passed with Conditions
      |
      +---- Failed
      |
      +---- Blocked
      |
      +---- Waived
                |
                v
             Expired
```

任何已经通过的验收，如果其证据被判定失效，必须重新评估。

### 13.3 状态约束

- Passed 必须具有完整证据。
- Passed with Conditions 必须记录条件、责任人和截止时间。
- Failed 必须关联未满足的 Criterion。
- Blocked 必须明确阻塞原因和解除条件。
- Waived 必须关联有效 WaiverRecord。
- Expired 必须重新验证或重新审批。

---

## 14. Gate Decision Record

### 14.1 决策记录模型

```typescript
interface GateDecision {
  id: string;

  gateId: string;
  phaseId: string;

  scope: {
    workPackageIds: string[];
    criterionIds: string[];
  };

  decision:
    | "passed"
    | "passed-with-conditions"
    | "failed"
    | "blocked"
    | "waived";

  summary: string;

  verificationRunIds: string[];
  evidenceIds: string[];
  waiverIds: string[];

  findings: string[];
  unresolvedRisks: string[];

  conditions: Array<{
    description: string;
    owner: string;
    dueDate?: string;
  }>;

  reviewers: string[];
  approvers: string[];

  decidedAt: string;
  commitSha: string;
  baselineVersion: string;
}
```

### 14.2 Gate Decision 必备内容

1. Gate 基本信息。
2. 验收范围。
3. 验收标准完成情况。
4. 测试和审查结果。
5. 证据清单。
6. 未解决缺陷。
7. 风险评估。
8. 豁免记录。
9. 决策结论。
10. 审批主体。
11. 关联 Commit。
12. 下一阶段准入条件。

### 14.3 决策不可覆盖

Gate Decision 应作为独立审计记录保留。

后续修订通过新的 Decision Revision 或重新评审记录实现，不允许静默覆盖原有结论。

---

## 15. 验收数据与追踪关系

### 15.1 追踪链路

```text
Specification
      |
      v
Requirement
      |
      v
Work Package
      |
      v
Implementation Task
      |
      v
Acceptance Criterion
      |
      v
Acceptance Case
      |
      v
Verification Run
      |
      v
Evidence Artifact
      |
      v
Gate Decision
      |
      v
Phase Acceptance
      |
      v
Release Acceptance
```

### 15.2 双向追踪要求

必须支持：

- 从规范条款追踪到验收结果。
- 从验收结果追踪到对应实现。
- 从缺陷追踪到受影响的验收标准。
- 从证据追踪到对应执行环境。
- 从阶段决策追踪到全部相关证据。

### 15.3 追踪完整性指标

建议建立以下指标：

| 指标 | 计算方式 |
|---|---|
| Requirement Traceability | 已关联验收标准的需求比例 |
| Criterion Coverage | 已关联用例的验收标准比例 |
| Evidence Coverage | 已具备必要证据的验收用例比例 |
| Verification Completion | 已执行验证的计划验证比例 |
| Gate Readiness | 满足门禁要求的验收条件比例 |
| Waiver Ratio | 获得豁免的验收条件比例 |
| Rework Rate | 重新验收的项目比例 |
| Evidence Validity | 当前有效证据比例 |

所有比例必须明确分母和统计范围，不能用高覆盖率掩盖关键 P0 验收缺失。

---

## 16. 验收自动化平台建议

### 16.1 模块结构

```text
acceptance/
├── model/
│   ├── acceptance-plan
│   ├── acceptance-criterion
│   ├── acceptance-case
│   ├── verification-run
│   ├── evidence-artifact
│   └── gate-decision
│
├── planning/
│   ├── plan-builder
│   ├── criterion-mapper
│   └── case-generator
│
├── verification/
│   ├── verification-runner
│   ├── result-collector
│   └── environment-resolver
│
├── evidence/
│   ├── evidence-registry
│   ├── integrity-validator
│   ├── provenance-tracker
│   └── retention-manager
│
├── gate/
│   ├── gate-definition
│   ├── gate-evaluator
│   ├── gate-policy
│   └── gate-decision
│
├── waiver/
│   ├── waiver-manager
│   └── waiver-validator
│
├── reporting/
│   ├── acceptance-report
│   ├── evidence-report
│   └── phase-report
│
└── integration/
    ├── github
    ├── ci
    ├── test-platform
    └── release
```

### 16.2 自动化能力

建议逐步建设：

1. Acceptance Criterion Validator。
2. Acceptance Case Registry。
3. Verification Runner。
4. Evidence Collector。
5. Evidence Integrity Validator。
6. Requirement Traceability Analyzer。
7. Gate Evaluator。
8. Waiver Expiration Monitor。
9. Acceptance Report Generator。
10. Phase Readiness Dashboard。

### 16.3 自动化边界

自动化平台可以：

- 执行测试。
- 采集证据。
- 验证证据完整性。
- 检查验收条件。
- 计算门禁状态。
- 生成报告。

但以下决策不应完全依赖自动化：

- 复杂架构是否合理。
- 艺术表达是否优秀。
- 视觉风格是否符合设计意图。
- 重大风险是否可接受。
- 重要安全例外是否批准。

这些事项必须保留人工审查和责任主体。

---

## 17. 验收测试与质量保证要求

### 17.1 核心测试

必须覆盖：

- 验收标准 Schema 合法性。
- Criterion 与 Requirement 引用完整性。
- Acceptance Case 与 Criterion 关联正确。
- Verification Run 状态正确。
- Evidence Hash 校验正确。
- Evidence 过期识别正确。
- Gate 计算规则正确。
- Waiver 审批边界正确。
- Waiver 过期处理正确。
- Failed 验收无法自动变成 Passed。
- Gate Decision 历史记录不可静默覆盖。
- 变更后证据失效识别正确。
- 重新验收范围计算正确。
- 阶段验收依赖关系正确。

### 17.2 验收管理测试

| 测试场景 | 预期结果 |
|---|---|
| P0 Criterion 没有证据 | 不允许通过 |
| 测试未执行 | 不允许标记 Passed |
| Evidence Hash 不匹配 | 证据无效 |
| 关键测试 Failed | 阶段门禁阻断 |
| 普通 Waiver 已过期 | 不再满足豁免条件 |
| Gate Decision 缺少审批 | 决策不完整 |
| Commit 变化影响关键验收 | 触发重新评估 |
| 重新验收失败 | 保留原失败历史 |
| 不相关模块变化 | 不无条件要求全部回归 |
| 视觉基准被未经审核地覆盖 | 拒绝更新 |

---

## 18. 验收标准与测试编号

### 18.1 PAG 验收标准

本规范使用 `PAG`（Phase Acceptance Governance）作为测试和验收编号前缀。

| 编号范围 | 验收主题 |
|---|---|
| PAG-001～005 | Acceptance Criterion 与 Case 模型 |
| PAG-006～010 | Verification Method 与执行记录 |
| PAG-011～015 | Evidence Artifact 与完整性 |
| PAG-016～020 | G0～G7 门禁判定 |
| PAG-021～025 | M0～M8 阶段验收矩阵 |
| PAG-026～030 | 缺陷分级与 Waiver |
| PAG-031～035 | Rework 与重新验收 |
| PAG-036～040 | 追踪、审计与自动化 |

### 18.2 必须满足的验收条件

- PAG-001：所有验收标准具有唯一 ID。
- PAG-002：验收标准必须关联需求或规范。
- PAG-003：P0 验收标准必须具备明确的验收用例。
- PAG-004：验收标准必须定义预期结果和判定规则。
- PAG-005：不允许使用模糊描述作为唯一判定依据。
- PAG-006：每次验证必须生成执行记录。
- PAG-007：验证记录必须关联执行环境。
- PAG-008：验证状态必须区分 Passed、Failed、Blocked 等。
- PAG-009：未执行的测试不得被视为通过。
- PAG-010：验证结果必须能够追溯到具体 Commit。
- PAG-011：证据必须具有唯一标识。
- PAG-012：证据必须具有来源和完整性信息。
- PAG-013：原始证据不得被摘要覆盖。
- PAG-014：失效证据不得用于正式验收。
- PAG-015：关键证据必须支持审查和追溯。
- PAG-016：G0～G7 必须具有明确的门禁定义。
- PAG-017：Gate 必须检查强制验收条件。
- PAG-018：关键缺陷必须阻断对应门禁。
- PAG-019：Waived 不得自动转换为 Passed。
- PAG-020：Gate Decision 必须保留审计记录。
- PAG-021：M0～M8 必须具有阶段验收矩阵。
- PAG-022：每个阶段必须定义必要交付证据。
- PAG-023：阶段验收必须关联前置阶段结果。
- PAG-024：阶段验收必须有明确的准入条件。
- PAG-025：阶段验收结论必须绑定基线版本。
- PAG-026：Severity 与 Priority 必须分离。
- PAG-027：Critical 风险必须触发阻断。
- PAG-028：High 风险必须经过正式评估。
- PAG-029：Waiver 必须有明确期限。
- PAG-030：不可接受风险不得通过普通豁免规避。
- PAG-031：Failed 验收必须生成整改记录。
- PAG-032：整改必须关联原验收标准。
- PAG-033：整改后必须重新执行相关验证。
- PAG-034：必要时必须执行回归测试。
- PAG-035：重新验收不得覆盖历史失败证据。
- PAG-036：规范、任务、验收和证据必须双向追踪。
- PAG-037：Evidence Hash 必须能够校验。
- PAG-038：Gate Decision 必须保留审批记录。
- PAG-039：关键验收状态变化必须可审计。
- PAG-040：阶段验收报告必须能够独立生成。

---

## 19. 分阶段实施计划

### Phase A：验收模型建立

交付：

- AcceptancePlan。
- AcceptanceCriterion。
- AcceptanceCase。
- VerificationRun。
- EvidenceArtifact。

验收：核心验收对象和关系模型完整。

### Phase B：证据治理

交付：

- Evidence Registry。
- Hash Validation。
- Provenance Tracking。
- Evidence Review。

验收：证据能够采集、校验、审查和追溯。

### Phase C：Gate 自动判定

交付：

- Gate Definition。
- Gate Evaluator。
- Gate Decision Record。
- Waiver Manager。

验收：G0～G7 可以根据明确策略进行判定。

### Phase D：阶段验收集成

交付：

- M0～M8 Acceptance Matrix。
- Work Package Integration。
- CI Verification Integration。
- Phase Acceptance Report。

验收：工程任务、阶段交付与验收证据形成完整链路。

### Phase E：审计与持续改进

交付：

- Traceability Analyzer。
- Evidence Validity Monitor。
- Rework Workflow。
- Acceptance Dashboard。

验收：验收过程能够持续审计和改进。

---

## 20. 禁止事项

1. 禁止把任务完成状态直接视为验收通过。
2. 禁止把未执行测试标记为通过。
3. 禁止没有证据就批准阶段门禁。
4. 禁止用综合评分掩盖严重缺陷。
5. 禁止将 Waiver 当成正常验收通过。
6. 禁止删除历史失败证据。
7. 禁止通过修改测试阈值掩盖真实回归。
8. 禁止未经审批覆盖 Golden Image。
9. 禁止将未经验证的性能估计当成实测结果。
10. 禁止将局部测试结果外推为完整系统通过。
11. 禁止忽略浏览器、GPU 和 Worker 环境差异。
12. 禁止让实现者单独批准高风险验收。
13. 禁止因阶段进度压力而绕过关键安全门禁。
14. 禁止将架构文档存在视为架构已经实现。
15. 禁止将规范中的 Proposed 状态解释为已经 Verified 或 Accepted。

---

## 21. 架构决策记录 ADR

### ADR-PAG-001：验收标准独立建模

**决策：** Acceptance Criterion 与 Implementation Task 分离。

原因：任务完成与需求满足不是同一概念。

### ADR-PAG-002：Evidence First 验收策略

**决策：** 所有正式验收必须基于可追溯证据。

原因：确保验收结果可审计、可重复。

### ADR-PAG-003：G0～G7 统一门禁体系

**决策：** 沿用 GAQ-12-01 的 G0～G7 门禁定义。

原因：避免实施计划与质量治理出现两套阶段门禁。

### ADR-PAG-004：Waiver 不等于 Passed

**决策：** 豁免独立记录，不得直接转化为正常通过状态。

原因：保留真实风险信息。

### ADR-PAG-005：原始证据不可覆盖

**决策：** 原始执行结果和衍生报告分离管理。

原因：确保质量证据可信。

### ADR-PAG-006：阶段验收采用分层判定

**决策：** Task、Work Package、Workstream、Phase 和 Release 分别验收。

原因：避免通过简单状态汇总替代实际质量判断。

### ADR-PAG-007：关键验收保留独立审查

**决策：** P0、Critical 和 High 风险验收需要独立审查。

原因：降低自我验证和利益冲突风险。

### ADR-PAG-008：验收证据绑定版本和环境

**决策：** 所有重要证据必须绑定 Commit、构建版本和环境信息。

原因：确保验收结论具有明确适用范围。

---

## 22. 本规范冻结建议

### 建议冻结内容

1. Acceptance Criterion 与 Implementation Task 分离。
2. Acceptance Case 独立建模。
3. Verification Run 独立记录。
4. Evidence Artifact 必须支持完整性校验。
5. G0～G7 沿用 GAQ-12-01。
6. M0～M8 必须具有明确验收矩阵。
7. Waiver 不等于 Passed。
8. 关键证据不可覆盖。
9. 阶段验收必须具有 Gate Decision Record。
10. 所有验收结论必须能够追溯到具体版本。

### 当前状态

`Proposed`

本规范定义目标验收治理体系，不代表 Acceptance Platform、自动化 Gate Evaluator 或 Evidence Registry 已经实现。

---

## 23. 后续规范

GAQ-12 系列进度：

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-12-01 | 分阶段实施总体规划与工程交付治理规范 | 已生成 |
| GAQ-12-02 | 实施工作包分解、任务依赖与优先级治理规范 | 已生成 |
| GAQ-12-03 | 分阶段验收标准、质量门禁与交付证据规范 | 已生成 |
| GAQ-12-04 | 分阶段实施风险、回退与变更控制规范 | 待生成 |

**下一篇：GAQ-12-04《分阶段实施风险、回退与变更控制规范》**

重点建立风险登记、风险量化、依赖风险、技术不确定性、阶段回退策略、变更影响分析、基线保护、实施中断恢复及重大变更审批机制。