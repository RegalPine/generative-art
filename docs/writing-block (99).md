# GAQ-13-01：架构决策治理体系与决策生命周期规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-13-01 |
| 规范名称 | 架构决策治理体系与决策生命周期规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-13：架构决策与兼容迁移 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | 产品架构、领域模型、Runtime、Renderer、Worker、扩展、Adapter、公共 API、工程与发布治理 |
| 前置规范 | GAQ-00～GAQ-12 |
| 后续规范 | GAQ-13-02～GAQ-13-10 |

---

## 1. 规范目的

### 1.1 建设背景

Generative Geometric Art Engine 已经建立覆盖总体架构、运行时、六层语义、场景模型、渲染后端、Worker、资源管理、扩展体系、框架适配、质量保证、产品工程、视觉评价和实施治理的规范体系。

随着规范数量和架构复杂度增加，必须解决以下问题：

1. 不同规范之间可能存在决策冲突。
2. 早期设计可能与后续实现不一致。
3. 某些技术方案可能已经被新的方案取代。
4. 公共 API 和领域模型需要保持长期兼容。
5. 架构演进必须具有可追溯的决策依据。
6. 迁移过程不能破坏已有能力和使用者代码。
7. 规范更新不能导致历史决策无记录地消失。

因此，需要建立统一的 Architecture Decision Governance。

### 1.2 建设目标

建立一套覆盖架构决策创建、评审、批准、实施、验证、修订、替代和归档的完整治理机制。

主要目标：

- 建立统一的架构决策记录体系。
- 统一决策分类、状态和生命周期。
- 明确决策责任与审批边界。
- 建立决策与规范、代码、测试、版本之间的追踪关系。
- 管理决策冲突和重复决策。
- 支持架构决策的修订和替代。
- 为兼容迁移提供可信的决策基线。
- 保证架构演进具有连续性和可审计性。

### 1.3 核心原则

| 原则 | 要求 |
|---|---|
| Decision Traceability | 每项重要架构决策必须可追溯 |
| Explicit Decision | 重要决策必须显式记录 |
| Evidence-based | 决策必须说明依据和约束 |
| Reversible Awareness | 记录决策的可逆性 |
| Compatibility First | 评估决策对既有契约的影响 |
| Supersession Integrity | 新决策不得无记录地覆盖旧决策 |
| Minimal Governance | 仅对具有长期影响的事项建立正式决策 |
| Implementation Alignment | 决策必须与实际实现状态关联 |

---

## 2. 架构决策治理范围

### 2.1 决策对象

本规范管理以下决策：

| 分类 | 内容 |
|---|---|
| Architecture Decision | 整体架构与模块边界 |
| Domain Decision | 领域模型与语义边界 |
| Runtime Decision | Runtime 执行和生命周期 |
| Rendering Decision | Renderer 和输出模型 |
| Concurrency Decision | Worker、并发和任务调度 |
| Resource Decision | 资源所有权、缓存和回收 |
| API Decision | 公共 API、事件和错误契约 |
| Extension Decision | Plugin、Preset、Extension |
| Adapter Decision | React、Vue、Web Component |
| Engineering Decision | Monorepo、Build、Package |
| Quality Decision | 测试、性能和质量门禁 |
| Compatibility Decision | 兼容策略和迁移方式 |
| Release Decision | 版本、发布和弃用 |

### 2.2 不纳入正式 ADR 的事项

以下事项通常不需要独立 ADR：

- 普通代码重构。
- 不改变契约的局部实现调整。
- 单个变量或函数命名。
- 已有规范明确规定的常规实现。
- 临时调试参数。
- 无长期影响的局部技术选择。

如果局部调整改变了模块职责、公共行为、资源所有权或兼容性，则必须重新评估是否需要 ADR。

### 2.3 决策影响范围

每项决策必须标记影响范围：

- Project。
- Architecture Domain。
- Package。
- Module。
- Public API。
- Runtime Behavior。
- Serialized Data。
- Build and Release。
- Consumer Integration。

---

## 3. 架构决策分类体系

### 3.1 决策类型

```typescript
type ArchitectureDecisionType =
  | "architecture"
  | "domain-model"
  | "runtime"
  | "rendering"
  | "concurrency"
  | "resource-management"
  | "public-api"
  | "extension"
  | "adapter"
  | "engineering"
  | "quality"
  | "compatibility"
  | "migration"
  | "release"
  | "security";
```

### 3.2 决策重要性

| 级别 | 名称 | 说明 |
|---|---|---|
| D0 | Critical | 改变产品核心架构或关键语义 |
| D1 | Major | 影响多个模块、公共契约或主要能力 |
| D2 | Significant | 影响单个重要模块或工程体系 |
| D3 | Local | 局部实现决策 |

D0、D1 必须经过正式架构评审。

D2 根据影响范围决定是否评审。

D3 可以采用轻量记录，但不得用于规避公共契约审查。

### 3.3 决策可逆性

每项决策必须标记：

- Reversible：容易撤销。
- Conditionally Reversible：需要迁移或兼容工作。
- Hard to Reverse：撤销成本较高。
- Irreversible：存在不可逆影响。

例如：

| 决策 | 可逆性示例 |
|---|---|
| 内部缓存算法 | Reversible |
| 模块内部调度策略 | Reversible |
| 公共 API 命名 | Conditionally Reversible |
| Scene 序列化格式 | Hard to Reverse |
| 已发布且被广泛消费的公共契约 | Hard to Reverse |
| 外部持久化数据的破坏性迁移 | 可能具有不可逆影响 |

---

## 4. 架构决策记录 ADR

### 4.1 ADR 定义

Architecture Decision Record（ADR）是对一项具有长期影响的架构或工程决策进行记录的正式文档。

ADR 不只是技术选型说明，还必须记录：

- 决策背景。
- 问题和约束。
- 候选方案。
- 评估标准。
- 决策内容。
- 决策理由。
- 影响和代价。
- 实施要求。
- 验证方式。
- 后续演进条件。

### 4.2 ADR 编号

统一采用：

`ADR-{DOMAIN}-{NNN}`

示例：

| 编号 | 含义 |
|---|---|
| ADR-CORE-001 | 核心架构决策 |
| ADR-RT-001 | Runtime 决策 |
| ADR-SCENE-001 | Scene 决策 |
| ADR-RENDER-001 | Renderer 决策 |
| ADR-WORKER-001 | Worker 决策 |
| ADR-API-001 | 公共 API 决策 |
| ADR-EXT-001 | 扩展体系决策 |
| ADR-ENG-001 | 工程治理决策 |
| ADR-COMPAT-001 | 兼容性决策 |
| ADR-MIG-001 | 迁移决策 |

编号必须唯一，不得因为决策被撤销或替代而重新使用。

### 4.3 ADR 基本结构

```markdown
# ADR-{DOMAIN}-{NNN}: {Decision Title}

## Metadata

- Status:
- Date:
- Decision Owner:
- Reviewers:
- Decision Type:
- Importance:
- Reversibility:
- Affected Domains:
- Related Specifications:
- Related Decisions:

## 1. Context

## 2. Problem Statement

## 3. Constraints

## 4. Decision Drivers

## 5. Considered Options

## 6. Decision

## 7. Rationale

## 8. Consequences

## 9. Compatibility Impact

## 10. Migration Requirements

## 11. Implementation Plan

## 12. Verification Criteria

## 13. Risks

## 14. Review Conditions

## 15. References
```

### 4.4 ADR 内容要求

每份 ADR 必须明确回答：

1. 为什么需要决策？
2. 不决策会有什么影响？
3. 有哪些可选方案？
4. 为什么选择当前方案？
5. 放弃了哪些方案？
6. 选择带来什么成本？
7. 对既有系统有什么影响？
8. 是否需要迁移？
9. 如何证明决策已正确落实？
10. 什么情况下需要重新审查？

---

## 5. 架构决策生命周期

### 5.1 生命周期状态

```text
Proposed
   |
   v
Under Review
   |
   +----> Rejected
   |
   v
Accepted
   |
   v
Implementing
   |
   v
Implemented
   |
   v
Verified
   |
   v
Active
   |
   +----> Superseded
   |
   +----> Deprecated
   |
   +----> Withdrawn
```

### 5.2 状态定义

| 状态 | 含义 |
|---|---|
| Proposed | 决策草案 |
| Under Review | 正在评审 |
| Accepted | 已批准 |
| Rejected | 已拒绝 |
| Implementing | 正在实施 |
| Implemented | 已实施 |
| Verified | 已验证 |
| Active | 当前有效决策 |
| Deprecated | 已进入弃用阶段 |
| Superseded | 已被新决策替代 |
| Withdrawn | 决策主动撤回 |

### 5.3 状态边界

必须区分：

- Accepted 不代表已经实施。
- Implemented 不代表已经验证。
- Verified 不代表永远有效。
- Superseded 不代表历史记录可以删除。
- Deprecated 不等于立即删除。
- Rejected 决策必须保留拒绝原因。

### 5.4 决策状态变更

状态变更必须记录：

- Previous Status。
- New Status。
- Changed By。
- Changed At。
- Change Reason。
- Evidence。
- Related Change Request。

不得通过直接修改状态字段而不保留历史记录。

---

## 6. 决策责任与治理角色

### 6.1 治理角色

| 角色 | 职责 |
|---|---|
| Decision Author | 提出决策 |
| Architecture Owner | 维护架构一致性 |
| Domain Owner | 审查领域语义 |
| Technical Reviewer | 审查技术方案 |
| Compatibility Reviewer | 审查兼容性 |
| Security Reviewer | 审查安全影响 |
| Decision Approver | 批准决策 |
| Implementation Owner | 负责实施 |
| Verification Owner | 负责验证 |

同一人员可以承担多个角色，但 Critical 决策应尽可能避免提出、批准和验证完全由同一责任主体完成。

### 6.2 决策审批矩阵

| 决策等级 | 评审要求 | 批准要求 |
|---|---|---|
| D0 | 完整架构评审 | Architecture Owner 正式批准 |
| D1 | 跨模块评审 | Architecture Owner 与相关 Domain Owner |
| D2 | 模块评审 | 模块责任人或授权架构负责人 |
| D3 | 轻量审查 | 模块维护责任人 |

涉及安全、数据兼容或公共 API 的事项，必须增加对应专业审查。

### 6.3 评审原则

评审重点不是证明作者正确，而是确认：

- 问题是否真实存在。
- 约束是否完整。
- 备选方案是否合理。
- 方案是否与整体架构一致。
- 是否产生不可接受的兼容性成本。
- 是否有明确的验证方式。

---

## 7. 决策评估模型

### 7.1 决策驱动因素

每项决策至少评估：

- Functional Correctness。
- Architectural Consistency。
- Domain Integrity。
- Performance。
- Reliability。
- Security。
- Compatibility。
- Maintainability。
- Extensibility。
- Implementation Cost。
- Migration Cost。
- Operational Cost。

### 7.2 方案比较

候选方案使用统一评价表：

| 评价维度 | Option A | Option B | Option C |
|---|---|---|---|
| 正确性 |  |  |  |
| 架构一致性 |  |  |  |
| 性能 |  |  |  |
| 可靠性 |  |  |  |
| 兼容性 |  |  |  |
| 可维护性 |  |  |  |
| 实施成本 |  |  |  |
| 迁移成本 |  |  |  |

不能仅依据综合评分决定架构方案。

关键约束和不可接受风险应作为独立门槛。

### 7.3 决策证据

证据类型包括：

- Architecture Analysis。
- Prototype。
- Proof of Concept。
- Benchmark。
- Contract Test。
- Compatibility Test。
- Security Review。
- Production Experience。
- External Technical Reference。

没有实测依据时，必须将结论标记为假设或待验证。

---

## 8. 决策与规范体系集成

### 8.1 规范关联

ADR 必须关联受影响的 GAQ 规范。

示例：

| ADR | 关联规范 |
|---|---|
| Runtime Execution Decision | GAQ-01 |
| Semantic Layer Boundary Decision | GAQ-02 |
| Scene Snapshot Decision | GAQ-03 |
| Renderer Selection Decision | GAQ-04 |
| Worker Scheduling Decision | GAQ-05 |
| Resource Ownership Decision | GAQ-06 |
| Extension Contract Decision | GAQ-07 |
| Adapter Lifecycle Decision | GAQ-08 |
| Testing Strategy Decision | GAQ-09 |
| Package Architecture Decision | GAQ-10 |
| Visual Evaluation Decision | GAQ-11 |
| Delivery Governance Decision | GAQ-12 |

### 8.2 规范追踪关系

```text
Architecture Decision
        |
        v
Specification Requirement
        |
        v
Implementation Work Package
        |
        v
Implementation
        |
        v
Test Case
        |
        v
Verification Evidence
        |
        v
Acceptance Record
```

### 8.3 规范变更要求

当 ADR 影响既有规范时，必须：

1. 确认影响的规范编号。
2. 分析受影响条款。
3. 创建规范变更记录。
4. 维护旧版本和新版本关系。
5. 更新实现任务。
6. 更新测试和验收条件。
7. 记录兼容性影响。

ADR 不能替代规范正文的正式修订。

### 8.4 冲突检测

必须识别：

- 两项 Active ADR 互相冲突。
- ADR 与 GAQ 规范冲突。
- ADR 与实际公共 API 冲突。
- ADR 与序列化数据格式冲突。
- ADR 与依赖方向冲突。
- ADR 与资源所有权契约冲突。

发现冲突后，相关决策应进入 Review Required 状态或创建正式变更流程。

---

## 9. 决策变更与替代机制

### 9.1 重新评估触发条件

以下情况必须重新评估决策：

- 关键技术约束发生变化。
- 原始假设不再成立。
- 新的技术方案显著改善质量。
- 实际实现与决策存在重大偏差。
- 性能或可靠性验证失败。
- 兼容性成本超出预期。
- 外部平台能力发生变化。
- 产品目标发生正式调整。

### 9.2 决策替代

新决策必须明确关联旧决策：

```typescript
interface DecisionSupersession {
  previousDecisionId: string;
  replacementDecisionId: string;

  reason: string;

  effectiveVersion?: string;

  migrationRequired: boolean;

  affectedSpecifications: string[];

  compatibilityImpact: string;

  migrationPlanId?: string;
}
```

### 9.3 替代规则

- 旧 ADR 永久保留。
- 新 ADR 明确声明替代关系。
- 旧 ADR 状态变更为 Superseded。
- 新 ADR 必须说明变化原因。
- 受影响规范必须同步更新。
- 需要迁移时必须关联迁移计划。
- 不能通过删除旧 ADR 来消除历史决策。

---

## 10. 决策与兼容迁移治理

### 10.1 决策影响分类

每项决策必须判断是否影响：

- Source Compatibility。
- Binary Compatibility。
- Runtime Compatibility。
- API Compatibility。
- Type Compatibility。
- Data Compatibility。
- Serialization Compatibility。
- Plugin Compatibility。
- Adapter Compatibility。
- Build Compatibility。

### 10.2 迁移评估

当决策可能破坏已有契约时，必须明确：

- 受影响用户。
- 受影响 Package。
- 受影响 API。
- 受影响数据。
- 迁移复杂度。
- 迁移窗口。
- 回退方式。
- 兼容层策略。
- 文档和工具支持。

### 10.3 决策优先级

兼容性问题不能只根据实现成本判断。

默认优先级：

1. 数据正确性和安全。
2. 核心领域语义。
3. 已发布公共契约。
4. Runtime 稳定性。
5. 跨模块一致性。
6. 可维护性。
7. 实施便利性。

如果必须破坏高优先级契约，必须形成明确的重大决策记录。

---

## 11. 决策登记与索引

### 11.1 ADR Registry

建立统一决策索引：

```typescript
interface ArchitectureDecisionRegistry {
  id: string;

  decisionId: string;

  title: string;

  domain: string;

  type: ArchitectureDecisionType;

  importance: "D0" | "D1" | "D2" | "D3";

  status: string;

  owner: string;

  relatedSpecifications: string[];

  relatedDecisions: string[];

  affectedPackages: string[];

  effectiveVersion?: string;
}
```

### 11.2 索引能力

ADR Registry 应支持：

- 按领域查询。
- 按状态查询。
- 按优先级查询。
- 按规范查询。
- 按 Package 查询。
- 查询被替代的决策。
- 查询待实施决策。
- 查询待验证决策。
- 查询冲突决策。
- 查询需要迁移的决策。

### 11.3 决策历史

必须保存：

- 创建记录。
- 评审记录。
- 批准记录。
- 状态变更记录。
- 关联规范变更。
- 实施记录。
- 验证记录。
- 替代记录。

---

## 12. 工程实施要求

### 12.1 推荐目录

```text
specs/
└── GAQ/
    └── GAQ-13/
        ├── GAQ-13-01-architecture-decision-governance.md
        ├── GAQ-13-02-architecture-baseline-and-inventory.md
        ├── GAQ-13-03-decision-conflict-and-consistency.md
        ├── GAQ-13-04-public-api-compatibility.md
        ├── GAQ-13-05-domain-model-migration.md
        ├── GAQ-13-06-runtime-and-renderer-migration.md
        ├── GAQ-13-07-data-and-serialization-migration.md
        ├── GAQ-13-08-deprecation-and-removal-policy.md
        ├── GAQ-13-09-versioned-migration-and-release.md
        └── GAQ-13-10-architecture-evolution-audit.md

decisions/
├── README.md
├── registry.yaml
├── ADR-CORE-001.md
├── ADR-RT-001.md
├── ADR-API-001.md
└── templates/
    └── adr-template.md
```

以上为目标目录建议，不代表这些文件已经创建。

### 12.2 自动化治理工具

建议建立：

- ADR Validator。
- ADR Registry Generator。
- Decision Link Checker。
- Decision Conflict Detector。
- Supersession Checker。
- Specification Traceability Checker。
- Decision Status Auditor。
- Migration Requirement Detector。

### 12.3 自动化检查

CI 可检查：

- ADR 编号唯一。
- 必需元数据完整。
- 状态值合法。
- 关联规范存在。
- 替代关系双向一致。
- Active ADR 无未处理冲突。
- Accepted ADR 具备实施任务。
- Verified ADR 具备验证证据。
- Superseded ADR 具备替代决策。
- 破坏性决策具备迁移计划。

---

## 13. 验收标准

使用 `ADG`（Architecture Decision Governance）作为本规范验收编号前缀。

| 编号范围 | 验收主题 |
|---|---|
| ADG-001～005 | 决策治理范围与分类 |
| ADG-006～010 | ADR 内容与编号 |
| ADG-011～015 | 决策生命周期 |
| ADG-016～020 | 决策责任和评审 |
| ADG-021～025 | 决策评估与证据 |
| ADG-026～030 | 规范关联与冲突检测 |
| ADG-031～035 | 决策替代与迁移 |
| ADG-036～040 | Registry 与自动化治理 |

### 13.1 必须满足的验收条件

- ADG-001：正式架构决策必须有明确治理范围。
- ADG-002：决策类型必须统一。
- ADG-003：重要决策必须记录影响范围。
- ADG-004：决策必须标记重要性。
- ADG-005：决策必须评估可逆性。
- ADG-006：ADR 必须具有唯一编号。
- ADG-007：ADR 必须记录背景和问题。
- ADG-008：ADR 必须记录候选方案。
- ADG-009：ADR 必须记录决策理由和后果。
- ADG-010：ADR 必须记录兼容性影响。
- ADG-011：ADR 必须遵循统一生命周期。
- ADG-012：Accepted 不得直接等同 Implemented。
- ADG-013：Implemented 不得直接等同 Verified。
- ADG-014：状态变更必须保留历史。
- ADG-015：Rejected 和 Withdrawn 决策必须保留记录。
- ADG-016：决策必须有明确责任人。
- ADG-017：D0 和 D1 决策必须正式评审。
- ADG-018：涉及安全的决策必须进行安全审查。
- ADG-019：涉及公共 API 的决策必须进行兼容性审查。
- ADG-020：关键决策应避免提出、批准和验证完全由同一责任主体承担。
- ADG-021：决策必须说明评价依据。
- ADG-022：关键决策必须记录方案比较。
- ADG-023：未经验证的假设必须明确标记。
- ADG-024：决策必须记录主要风险。
- ADG-025：关键决策必须具有验证条件。
- ADG-026：ADR 必须关联相关 GAQ 规范。
- ADG-027：ADR 与规范冲突必须可检测。
- ADG-028：规范修订必须保留历史。
- ADG-029：决策必须能够追踪到实施任务。
- ADG-030：决策必须能够追踪到验收证据。
- ADG-031：新决策替代旧决策必须记录关联关系。
- ADG-032：被替代决策不得删除。
- ADG-033：破坏性决策必须评估迁移成本。
- ADG-034：迁移要求必须关联迁移计划。
- ADG-035：兼容性影响必须进入发布审查。
- ADG-036：ADR Registry 必须具有统一索引。
- ADG-037：Registry 必须支持状态查询。
- ADG-038：Registry 必须支持规范关联查询。
- ADG-039：自动化检查必须识别缺失关联。
- ADG-040：最终决策历史必须能够审计。

---

## 14. 实施计划

### Phase A：决策治理基线

交付：

- ADR 模板。
- ADR 编号规则。
- 决策分类。
- 生命周期。
- 责任与审批规则。

### Phase B：历史决策盘点

交付：

- 现有架构决策清单。
- 规范中的隐含决策清单。
- 已批准决策清单。
- 待确认决策清单。
- 冲突和重复决策清单。

### Phase C：决策与规范关联

交付：

- ADR Registry。
- Specification Traceability。
- Decision Dependency Graph。
- Decision Conflict Report。

### Phase D：自动化治理

交付：

- ADR Validator。
- Registry Generator。
- Link Checker。
- Conflict Detector。
- Status Auditor。

### Phase E：持续治理

交付：

- 架构决策评审流程。
- 决策变更流程。
- 决策替代流程。
- 兼容性审查流程。
- 周期性架构审计机制。

---

## 15. 禁止事项

1. 禁止以聊天记录代替正式 ADR。
2. 禁止没有决策依据地修改核心架构。
3. 禁止将 ADR 状态 Accepted 解释为已经实现。
4. 禁止删除被替代的历史决策。
5. 禁止通过修改旧 ADR 来掩盖架构演进过程。
6. 禁止绕过公共 API 兼容性审查。
7. 禁止破坏性数据变更没有迁移方案。
8. 禁止 ADR 与规范长期冲突而不处理。
9. 禁止未经批准的重大架构决策直接进入正式实现。
10. 禁止将未经验证的假设描述为已证实事实。
11. 禁止将局部实现便利作为破坏领域边界的唯一理由。
12. 禁止把 ADR 数量作为架构治理质量指标。

---

## 16. 架构决策记录 ADR

### ADR-ADG-001：建立统一架构决策治理体系

**决策：** 所有具有长期架构影响的决策统一纳入 ADR 治理。

### ADR-ADG-002：决策与实施状态分离

**决策：** 决策批准、实施、验证和当前有效状态分别管理。

### ADR-ADG-003：历史决策不可删除

**决策：** 被替代或撤销的决策必须保留。

### ADR-ADG-004：架构决策必须关联规范

**决策：** 重要 ADR 必须关联受影响的 GAQ 规范和需求。

### ADR-ADG-005：破坏性决策必须进行兼容性评估

**决策：** 影响公共 API、数据格式或运行时行为的决策必须明确迁移要求。

### ADR-ADG-006：重要决策采用分级评审

**决策：** 根据决策影响范围和可逆性确定评审深度。

### ADR-ADG-007：决策证据必须可追溯

**决策：** 关键决策必须关联实现、测试和验收证据。

### ADR-ADG-008：架构治理采用持续审查机制

**决策：** ADR 不仅在提出时评审，还应在重大技术变化和版本演进时重新审查。

---

## 17. 本规范冻结建议

建议冻结以下决策：

1. 建立统一 ADR 治理体系。
2. 采用统一 ADR 编号和模板。
3. 建立明确的决策分类和重要性等级。
4. 将决策状态与实施状态分离。
5. 保留所有历史决策。
6. 建立 ADR 与 GAQ 规范的追踪关系。
7. 重大决策采用正式评审。
8. 破坏性决策必须评估兼容性。
9. 建立 ADR Registry。
10. 建立持续架构审计机制。

**当前状态：Proposed。**

本规范定义架构决策治理制度，不代表历史 ADR 已完成盘点、冲突已全部解决或自动化治理工具已经实现。