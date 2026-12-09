# GAQ-12-04：分阶段实施风险、回退与变更控制规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-12-04 |
| 规范名称 | 分阶段实施风险、回退与变更控制规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-12：分阶段实施与验收 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | M0～M8 全部实施阶段 |
| 前置规范 | GAQ-12-01、GAQ-12-02、GAQ-12-03 |
| 关联规范 | GAQ-00～GAQ-11 |

---

## 1. 规范目的

### 1.1 建设目标

建立覆盖整个实施周期的风险、回退和变更控制机制，确保工程实施在出现技术不确定性、依赖阻塞、质量回归、架构偏差或资源变化时，仍然具备可控的决策和恢复能力。

本规范重点解决：

1. 如何识别和分类实施风险。
2. 如何评估风险的发生概率和影响。
3. 如何管理技术不确定性和关键依赖。
4. 如何建立阶段回退条件和回退策略。
5. 如何控制架构、接口、数据模型和工程范围变化。
6. 如何处理实施中断和关键任务失败。
7. 如何保护已验证的阶段成果。
8. 如何追踪风险处置和变更决策。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Risk-first | 高风险事项必须提前识别和处理 |
| Reversible by Design | 关键实施决策应尽可能具备可逆性 |
| Baseline Protection | 已验收基线不得被未经批准的变更破坏 |
| Change Traceability | 所有重要变更必须可追溯 |
| Controlled Rollback | 回退必须具有明确触发条件和执行步骤 |
| Fail-safe | 失败时优先保护数据、资源和已验证成果 |
| Evidence-driven | 风险和变更决策必须基于证据 |
| Incremental Recovery | 优先局部恢复，避免不必要的整体回退 |

### 1.3 与其他规范的关系

- GAQ-12-01 定义阶段实施路线和阶段目标。
- GAQ-12-02 定义任务分解、依赖和优先级。
- GAQ-12-03 定义验收标准、质量门禁和证据。
- GAQ-12-04 定义风险控制、回退策略和变更治理。

整体关系：

`Implementation Plan → Work Breakdown → Risk Assessment → Controlled Change → Verification → Gate Decision`

---

## 2. 风险治理模型

### 2.1 风险定义

Risk 是可能影响项目目标、工程质量、交付时间、技术可行性或产品完整性的潜在不确定事件。

风险必须区分：

- Risk：尚未发生，但可能发生的事件。
- Issue：已经发生并需要处理的问题。
- Assumption：当前暂时接受、尚未完全验证的假设。
- Dependency：当前任务依赖的外部或内部条件。
- Constraint：实施必须遵守的限制条件。
- Decision：对风险或不确定性作出的正式决策。

不得把已经发生的问题继续登记为尚未发生的风险，以掩盖实际问题。

### 2.2 风险分类

| 风险类别 | 说明 | 示例 |
|---|---|---|
| Architecture Risk | 架构风险 | Runtime 与 Semantic Pipeline 边界不合理 |
| Technical Risk | 技术风险 | WebGPU 能力或浏览器行为不符合预期 |
| Domain Risk | 领域模型风险 | 六层语义契约无法满足实际生成需求 |
| Integration Risk | 集成风险 | Scene 与 Renderer 数据契约不一致 |
| Performance Risk | 性能风险 | GPU、CPU 或内存开销超过预算 |
| Reliability Risk | 可靠性风险 | Worker 崩溃后无法恢复 |
| Resource Risk | 资源风险 | GPU 或 ImageBitmap 生命周期管理错误 |
| Security Risk | 安全风险 | Plugin 权限隔离不足 |
| Compatibility Risk | 兼容性风险 | 浏览器、框架或设备差异 |
| Dependency Risk | 依赖风险 | 上游模块或工具链无法按期交付 |
| Quality Risk | 质量风险 | 视觉回归或测试体系不足 |
| Delivery Risk | 交付风险 | NPM 发布和文档交付不完整 |
| Scope Risk | 范围风险 | 规范和实现范围持续扩张 |
| Resource Capacity Risk | 资源容量风险 | 人力、计算资源或测试设备不足 |

### 2.3 风险治理生命周期

```text
Risk Identification
        |
        v
Risk Registration
        |
        v
Risk Classification
        |
        v
Risk Assessment
        |
        v
Risk Prioritization
        |
        v
Response Planning
        |
        v
Risk Treatment
        |
        v
Monitoring
        |
        +---- Closed
        |
        +---- Reassessed
        |
        +---- Escalated
        |
        +---- Converted to Issue
```

风险关闭必须具有关闭依据，不能仅通过修改状态完成。

---

## 3. Risk Register 风险登记模型

### 3.1 风险记录结构

每项风险必须具有：

- 唯一风险编号。
- 风险名称和描述。
- 风险类别。
- 受影响阶段。
- 受影响工作包。
- 发生概率。
- 影响程度。
- 风险等级。
- 风险责任人。
- 应对策略。
- 监控指标。
- 触发条件。
- 处置状态。
- 关联证据。

### 3.2 RiskRecord

```typescript
interface RiskRecord {
  id: string;

  title: string;
  description: string;

  category:
    | "architecture"
    | "technical"
    | "domain"
    | "integration"
    | "performance"
    | "reliability"
    | "resource"
    | "security"
    | "compatibility"
    | "dependency"
    | "quality"
    | "delivery"
    | "scope"
    | "capacity";

  phaseIds: string[];
  workPackageIds: string[];
  affectedComponents: string[];

  probability: number;
  impact: number;

  inherentRiskScore: number;
  residualRiskScore?: number;

  owner: string;

  responseStrategy:
    | "avoid"
    | "mitigate"
    | "transfer"
    | "accept";

  triggerConditions: string[];
  monitoringIndicators: string[];

  mitigationActions: string[];
  contingencyActions: string[];

  status:
    | "identified"
    | "assessed"
    | "treating"
    | "monitoring"
    | "escalated"
    | "closed"
    | "occurred";

  evidenceIds: string[];

  createdAt: string;
  updatedAt: string;
  reviewAt?: string;
}
```

### 3.3 风险编号

建议采用：

`GAQ-RISK-{CATEGORY}-{NNN}`

示例：

- `GAQ-RISK-ARCH-001`
- `GAQ-RISK-PERF-001`
- `GAQ-RISK-WORKER-001`
- `GAQ-RISK-RELEASE-001`

风险编号一旦分配，不因状态变化或风险分类调整而复用。

---

## 4. 风险评估与优先级

### 4.1 概率评估

| 分值 | 等级 | 描述 |
|---|---|---|
| 1 | Rare | 极少发生 |
| 2 | Unlikely | 发生可能性较低 |
| 3 | Possible | 存在合理发生可能 |
| 4 | Likely | 发生可能性较高 |
| 5 | Almost Certain | 极有可能发生 |

概率评估应参考：

- 已有工程数据。
- 历史缺陷记录。
- 技术验证结果。
- 依赖方稳定性。
- 实施复杂度。
- 环境差异。
- 关键假设的可信程度。

没有数据支持时，应标记为估计值，不得伪装成统计结论。

### 4.2 影响评估

| 分值 | 等级 | 描述 |
|---|---|---|
| 1 | Negligible | 局部轻微影响 |
| 2 | Minor | 可局部修复 |
| 3 | Moderate | 影响工作包或阶段进度 |
| 4 | Major | 影响关键架构或阶段交付 |
| 5 | Critical | 威胁核心语义、数据完整性或产品交付 |

影响评估至少考虑：

- 技术影响。
- 质量影响。
- 交付影响。
- 兼容性影响。
- 数据和资源完整性。
- 后续阶段返工成本。

### 4.3 风险评分

初始风险评分：

\[
R = P \times I
\]

其中：

- \(P\)：发生概率，1～5。
- \(I\)：影响程度，1～5。
- \(R\)：风险评分，1～25。

初始等级建议：

| 评分 | 风险等级 | 处理要求 |
|---|---|---|
| 20～25 | Critical | 必须立即处理或阻断相关实施 |
| 12～19 | High | 必须制定明确缓解方案 |
| 6～11 | Medium | 需要持续监控 |
| 1～5 | Low | 登记并定期复查 |

该评分是治理辅助工具，不是风险的精确概率模型。

### 4.4 不可被简单乘法掩盖的风险

以下风险即使评分较低，也必须提升审查级别：

- 数据丢失或不可恢复。
- 核心语义错误。
- 安全边界失效。
- 资源所有权破坏。
- 关键兼容性承诺失效。
- 无法回退的架构迁移。

### 4.5 固有风险与剩余风险

必须区分：

- Inherent Risk：采取控制措施之前的风险。
- Residual Risk：采取控制措施之后仍然存在的风险。

风险降低必须有证据支持。

例如，增加一项自动化测试并不必然意味着风险已经降低，必须确认该测试确实覆盖目标风险，并且能够可靠执行。

---

## 5. 风险应对策略

### 5.1 四种基本策略

| 策略 | 定义 | 适用情况 |
|---|---|---|
| Avoid | 规避 | 改变方案以消除风险来源 |
| Mitigate | 缓解 | 降低概率或影响 |
| Transfer | 转移 | 将部分责任或风险转交给适当主体 |
| Accept | 接受 | 在明确边界内接受剩余风险 |

风险接受必须有明确责任主体和复查日期。

### 5.2 风险缓解措施

常见措施包括：

- 技术 Spike。
- 最小可行原型。
- Contract-first。
- Feature Flag。
- 兼容层。
- 渐进迁移。
- 双轨验证。
- 自动化回归测试。
- 资源隔离。
- 版本锁定。
- 独立发布验证。
- 备用实现路径。
- 数据备份与恢复演练。

### 5.3 风险处置优先级

优先处理：

1. 可能破坏核心语义和数据完整性的风险。
2. 可能阻断关键路径的风险。
3. 可能导致不可逆架构决策的风险。
4. 可能造成大范围兼容性问题的风险。
5. 可能影响正式发布的风险。

不得仅按风险登记数量或评分排序，必须考虑依赖中心性和影响传播范围。

---

## 6. 技术不确定性与 Spike 治理

### 6.1 技术不确定性

技术不确定性是指在实施前，尚无法充分确定某项技术方案是否可行、可靠或满足性能要求。

典型问题：

- WebGPU 是否适合目标绘制负载？
- OffscreenCanvas 是否能够满足目标 Worker 渲染模式？
- 多 Renderer 是否能够维持必要的语义一致性？
- 六层语义的增量计算能否获得有效收益？
- 视觉评价指标是否与专家判断具有足够一致性？
- 某项缓存策略是否会引入过高的内存成本？

### 6.2 Technical Spike

Technical Spike 是为降低不确定性而设置的有限范围验证任务。

每个 Spike 必须定义：

- 要验证的问题。
- 当前假设。
- 可行性判断标准。
- 验证环境。
- 输入数据。
- 预计成本上限。
- 交付证据。
- 结束条件。
- 后续决策。

### 6.3 Spike 生命周期

```text
Uncertainty Identified
        |
        v
Spike Proposal
        |
        v
Scope & Success Criteria
        |
        v
Prototype / Experiment
        |
        v
Evidence Collection
        |
        v
Result Review
        |
        +---- Feasible
        |
        +---- Feasible with Constraints
        |
        +---- Infeasible
        |
        +---- Inconclusive
```

### 6.4 Spike 结果要求

| 结果 | 后续动作 |
|---|---|
| Feasible | 进入正式实施规划 |
| Feasible with Constraints | 增加约束并更新架构 |
| Infeasible | 选择替代方案 |
| Inconclusive | 补充验证或降低承诺范围 |

Spike 不应演变成无边界的正式开发。

### 6.5 Spike 交付物

- Spike Report。
- 实验代码或原型。
- 测试输入和环境说明。
- 测量结果。
- 未解决问题。
- 推荐方案。
- ADR 或后续决策建议。

原型代码不能未经审查直接视为正式产品实现。

---

## 7. 关键依赖风险治理

### 7.1 依赖风险来源

- 上游工作包未完成。
- 接口契约尚未稳定。
- 外部依赖无法获得。
- 浏览器或设备能力不一致。
- 工具链升级造成兼容性问题。
- 关键人员或资源不可用。
- 前置验收未通过。
- 跨模块数据模型发生变化。

### 7.2 Dependency Risk Model

每项关键依赖应记录：

```typescript
interface DependencyRisk {
  id: string;

  sourceId: string;
  targetId: string;

  dependencyType:
    | "finish-to-start"
    | "start-to-start"
    | "finish-to-finish"
    | "contract"
    | "verification"
    | "external";

  criticality: "critical" | "high" | "medium" | "low";

  expectedCondition: string;
  currentCondition: string;

  fallbackStrategy?: string;
  owner: string;

  status:
    | "healthy"
    | "at-risk"
    | "blocked"
    | "resolved";
}
```

依赖方向遵循 GAQ-12-02：

`sourceId depends on targetId`

### 7.3 依赖风险处理

- 关键依赖必须有明确的责任人。
- 契约依赖应优先于具体实现依赖。
- 外部能力必须进行早期验证。
- 关键路径依赖应定期复查。
- 高风险依赖应准备替代方案。
- 依赖失效时，应重新计算受影响的工作包和阶段。

### 7.4 契约先行

跨模块集成前，应先明确：

- 数据结构。
- 输入输出。
- 错误语义。
- 生命周期。
- 资源所有权。
- 并发约束。
- 版本兼容性。
- 验收条件。

不得通过临时共享内部实现来掩盖契约缺失。

---

## 8. 阶段回退治理

### 8.1 回退定义

Rollback 是在实施结果不满足必要条件时，将系统或工程基线恢复到经过确认的安全状态。

回退不等于删除全部新增代码。

回退的目标是恢复已知可接受的状态，同时保留必要的诊断信息和历史证据。

### 8.2 回退类型

| 类型 | 说明 | 示例 |
|---|---|---|
| Code Rollback | 代码回退 | 撤销不稳定实现 |
| Configuration Rollback | 配置回退 | 恢复上一有效配置 |
| API Rollback | 接口回退 | 恢复兼容接口 |
| Schema Rollback | 数据结构回退 | 迁移到兼容 Schema |
| Dependency Rollback | 依赖回退 | 恢复已验证依赖版本 |
| Build Rollback | 构建配置回退 | 恢复稳定工具链 |
| Feature Rollback | 功能回退 | 关闭实验功能 |
| Release Rollback | 发布回退 | 撤回发布渠道指向或发布后修复 |

### 8.3 回退原则

1. 优先局部回退。
2. 优先使用已验证基线。
3. 保护用户作品和持久化数据。
4. 保留回退前后的证据。
5. 回退操作必须可追踪。
6. 回退后必须重新验证。
7. 不得假定所有操作都能通过 Git Revert 完整恢复。

### 8.4 回退触发条件

出现以下情况时必须评估回退：

- 关键验收标准失败。
- 新实现导致核心语义回归。
- 发生不可接受的资源泄漏。
- 关键接口破坏兼容性。
- 关键构建或测试链路不可用。
- 重大安全问题。
- 新版本使已验证功能无法正常工作。
- 迁移后无法保证数据完整性。

### 8.5 回退决策模型

```text
Problem Detected
      |
      v
Impact Assessment
      |
      v
Baseline Comparison
      |
      v
Rollback Feasibility
      |
      +---- Safe Rollback
      |         |
      |         v
      |    Execute Rollback
      |         |
      |         v
      |    Verify Baseline
      |
      +---- Unsafe Rollback
                |
                v
          Recovery Strategy
                |
                v
          Data / Contract Repair
                |
                v
          Re-validation
```

### 8.6 回退前置检查

执行回退前必须确认：

- 回退目标版本。
- 受影响模块。
- 数据迁移影响。
- 依赖关系。
- 是否存在不可逆操作。
- 是否需要保留当前状态快照。
- 是否会破坏其他已通过验收的工作包。
- 回退后的验证范围。

### 8.7 回退后验证

回退后至少执行：

1. 构建验证。
2. 核心测试。
3. 受影响契约测试。
4. 数据完整性检查。
5. 关键资源生命周期测试。
6. 相关阶段门禁复核。

如果回退改变了已验收基线，必须根据 GAQ-12-03 重新评估相关 Gate。

---

## 9. 阶段回退策略

### 9.1 M0～M8 回退矩阵

| 阶段 | 主要风险 | 回退策略 |
|---|---|---|
| M0 | 现状分析不完整 | 重新盘点，不进入正式基线 |
| M1 | Runtime 或语义契约错误 | 恢复上一个可验证 Runtime 基线 |
| M2 | Scene/Graph 模型不一致 | 回退模型变更，保留 Snapshot 兼容 |
| M3 | Renderer 输出或能力选择错误 | 回退后端实现，保留稳定 Renderer |
| M4 | Worker/资源所有权异常 | 禁用 Worker 路径，回退主线程执行 |
| M5 | 性能优化破坏视觉语义 | 恢复优化前参数和算法 |
| M6 | Plugin/Adapter 兼容性问题 | 禁用扩展或 Adapter 新能力 |
| M7 | 测试和质量门禁不可信 | 恢复有效基准，重新建立验证证据 |
| M8 | 发布产物异常 | 停止后续发布，恢复受支持版本或发布修复版本 |

### 9.2 M1 回退重点

- 保留 Runtime 的稳定接口。
- 六层语义变更必须具有明确迁移路径。
- 不允许用局部兼容代码掩盖核心语义错误。
- Pipeline 执行结果必须可复现。

### 9.3 M2 回退重点

- Scene Snapshot 必须能够恢复。
- Schema Migration 必须有明确版本记录。
- Transaction 失败不得留下半完成状态。
- Render Graph 变化不得污染 Scene Model。

### 9.4 M3 回退重点

- 保留稳定 Renderer 作为基础执行路径。
- 新后端不可用时按选择策略回退。
- Strict 模式不得绕过用户明确指定的限制。
- 不能通过切换 Renderer 掩盖输出语义缺陷。

### 9.5 M4 回退重点

- Worker 路径应具有受控降级机制。
- Transferable 资源转移后不能假定主线程仍然持有资源。
- GPU 资源恢复失败时必须明确处理状态。
- 主线程备用执行能力应经过真实验证。

### 9.6 M5 回退重点

- 保存优化前质量基线。
- 自适应质量参数必须可恢复。
- 视觉质量下降不得仅以性能提升为理由接受。
- 性能指标变化必须绑定测试环境。

### 9.7 M6 回退重点

- Plugin 和 Adapter 必须可以独立禁用。
- 核心 Runtime 不得依赖非必要扩展。
- API 兼容层不得无限累积。
- 扩展 Schema 变更必须具有版本策略。

### 9.8 M8 发布回退重点

NPM 已发布的版本不能通过覆盖或删除发布历史来实现普通意义上的代码回退。

应采用：

- 停止后续发布。
- 调整 Dist Tag 指向受支持版本（在允许的发布策略内）。
- 发布修复版本。
- 发布安全公告或迁移说明。
- 保留问题版本和修复版本的追溯关系。

---

## 10. 变更控制治理

### 10.1 变更定义

Change 是对已经确认的规范、架构、接口、数据模型、工程范围、依赖、验收条件或阶段计划的修改。

变更必须区分：

- Clarification：澄清，不改变原有语义。
- Correction：纠正错误。
- Enhancement：增强能力。
- Refactoring：内部重构。
- Breaking Change：破坏兼容性。
- Scope Change：改变实施范围。
- Baseline Change：改变已批准基线。
- Emergency Change：紧急变更。

### 10.2 变更分类

| 变更级别 | 影响范围 | 审批要求 |
|---|---|---|
| C0 | 局部实现细节，不改变契约 | 模块负责人 |
| C1 | 单模块内部结构或非破坏性能力 | 模块负责人 + Reviewer |
| C2 | 公共 API、数据模型或跨模块契约 | Architecture Review |
| C3 | 核心架构、阶段目标或产品边界 | Formal Change Approval |
| C4 | 产品定位、发布承诺或不可逆重大决策 | Project-level Approval |

级别由影响范围和风险决定，而非由代码改动行数决定。

### 10.3 Change Request

```typescript
interface ChangeRequest {
  id: string;

  title: string;
  description: string;

  category:
    | "clarification"
    | "correction"
    | "enhancement"
    | "refactoring"
    | "breaking"
    | "scope"
    | "baseline"
    | "emergency";

  changeLevel: "C0" | "C1" | "C2" | "C3" | "C4";

  motivation: string;
  expectedBenefits: string[];

  affectedSpecs: string[];
  affectedPackages: string[];
  affectedComponents: string[];

  affectedWorkPackages: string[];
  affectedPhases: string[];

  compatibilityImpact: string;
  migrationImpact: string;
  rollbackPlan: string;

  risks: string[];
  verificationPlan: string[];

  requestedBy: string;
  approvedBy: string[];

  status:
    | "proposed"
    | "under-review"
    | "approved"
    | "rejected"
    | "implemented"
    | "verified"
    | "closed";

  createdAt: string;
  updatedAt: string;
}
```

### 10.4 变更控制流程

```text
Change Proposed
       |
       v
Change Classification
       |
       v
Impact Analysis
       |
       v
Risk Assessment
       |
       v
Architecture / Contract Review
       |
       v
Approval Decision
       |
       +---- Rejected
       |
       +---- Approved
                |
                v
          Implementation
                |
                v
          Verification
                |
                v
          Baseline Update
                |
                v
          Change Closed
```

---

## 11. 变更影响分析

### 11.1 分析范围

每项 C2 及以上变更必须进行正式影响分析。

分析范围包括：

1. 规范条款。
2. 领域模型。
3. 公共 API。
4. 模块依赖。
5. 数据结构和序列化。
6. 生命周期。
7. 资源所有权。
8. 并发和异步执行。
9. Renderer 行为。
10. Worker 协议。
11. Framework Adapter。
12. 测试和质量门禁。
13. 文档和示例。
14. 发布版本。
15. 迁移和回退。

### 11.2 Impact Graph

```text
Change Request
      |
      v
Affected Specification
      |
      v
Affected Contract
      |
      v
Affected Module
      |
      v
Dependent Module
      |
      v
Affected Test
      |
      v
Affected Evidence
      |
      v
Affected Gate
      |
      v
Affected Release
```

影响分析必须沿依赖关系传播，不能只检查直接修改的文件。

### 11.3 影响分析结果

每项变更必须明确：

- 直接影响。
- 间接影响。
- 兼容性影响。
- 测试影响。
- 文档影响。
- 证据失效范围。
- 需要重新验收的 Work Package。
- 需要重新开启的 Gate。
- 是否影响关键路径。
- 是否需要迁移。
- 是否需要回退预案。

### 11.4 影响范围等级

| 等级 | 说明 |
|---|---|
| Local | 单个模块内部 |
| Module | 单个模块边界 |
| Cross-module | 多模块集成 |
| System | 系统级架构 |
| Product | 产品和发布层面 |

---

## 12. 架构与规范基线保护

### 12.1 基线定义

Baseline 是在特定时间点经过批准的规范、代码、接口、数据模型、依赖和质量状态的组合。

基线至少包括：

- Specification Baseline。
- Architecture Baseline。
- API Baseline。
- Data Schema Baseline。
- Dependency Baseline。
- Build Baseline。
- Test Baseline。
- Release Baseline。

### 12.2 基线版本

建议采用：

`Baseline ID = Product + Phase + Revision`

示例：

- `GA-BASELINE-M0-R1`
- `GA-BASELINE-M1-R1`
- `GA-BASELINE-M2-R2`

基线应关联：

- Git Commit。
- 规范版本。
- Package 版本。
- 依赖锁定文件。
- 构建结果。
- 测试结果。
- 关键证据。
- Gate Decision。

### 12.3 基线更新

基线更新必须满足：

1. 变更已获批准。
2. 实施结果已完成必要验证。
3. 受影响证据已更新。
4. 相关 Gate 已重新评估。
5. 新基线与旧基线之间具有差异记录。

不得通过直接修改基线文件而绕过变更审批。

---

## 13. 实施范围与范围蔓延控制

### 13.1 范围蔓延

Scope Creep 是在没有正式评估和批准的情况下，持续增加实施目标、功能、技术要求或交付内容。

本项目尤其需要控制：

- 规范系列无限扩张。
- 为边缘场景增加过度复杂的抽象。
- 将可选能力提升为核心能力。
- 在核心 Runtime 尚未稳定时扩展大量插件能力。
- 为未经验证的性能目标提前设计复杂调度系统。
- 不断增加 Adapter 或 Renderer 支持范围。
- 把艺术研究目标无边界地转化为工程验收要求。

### 13.2 范围控制原则

- 以 GAQ-00 的产品目标为边界。
- 以 GAQ-12-01 的阶段目标为边界。
- 以 GAQ-12-02 的 Work Package 为执行单位。
- 新增能力必须说明业务或技术价值。
- 可选能力不能阻塞核心路径，除非已有明确必要性。
- 不得因规范存在而自动要求全部能力在 V1.0 实现。

### 13.3 新增需求分类

| 类型 | 处理策略 |
|---|---|
| Core Requirement | 进入正式实施计划 |
| Quality Requirement | 进入质量门禁 |
| Optional Capability | 纳入候选范围 |
| Research Item | 先进行技术研究 |
| Future Extension | 延后至后续版本 |
| Out of Scope | 不纳入当前实施 |

### 13.4 范围变更审批

新增范围必须提供：

- 需求来源。
- 目标用户价值。
- 技术收益。
- 实施成本。
- 依赖影响。
- 风险影响。
- 对关键路径的影响。
- 对现有规范的影响。
- 对版本计划的影响。

没有明确价值或验证路径的新增范围，不应进入当前阶段。

---

## 14. 实施中断与恢复

### 14.1 中断类型

- 人力资源中断。
- 外部依赖不可用。
- 工具链不可用。
- 构建系统损坏。
- 关键模块无法继续开发。
- 测试环境失效。
- 重大缺陷阻塞。
- 关键技术路线不可行。
- 项目优先级发生变化。

### 14.2 Recovery Plan

每个关键 Work Package 应具备恢复所需的信息：

- 当前实施状态。
- 最近一次有效 Commit。
- 当前分支和未提交变更。
- 已完成任务。
- 未完成任务。
- 已知问题。
- 依赖状态。
- 最新测试结果。
- 最新有效证据。
- 下一步执行任务。
- 回退目标。
- 责任人。

### 14.3 中断恢复流程

```text
Interruption Detected
        |
        v
Work State Snapshot
        |
        v
Impact Assessment
        |
        v
Dependency Revalidation
        |
        v
Baseline Verification
        |
        v
Recovery Plan
        |
        v
Controlled Resumption
        |
        v
Targeted Verification
        |
        v
Resume Normal Workflow
```

### 14.4 恢复后验证

恢复实施前必须确认：

- 当前基线有效。
- 依赖状态重新检查。
- 未提交变更得到处理。
- 已有证据没有因代码变化而失效。
- 必要的回归测试已执行。
- Work Package 状态与真实进度一致。

---

## 15. 变更与回退的测试策略

### 15.1 变更测试

每项变更应按影响范围选择验证：

| 变更类型 | 必要验证 |
|---|---|
| Domain Model | Unit + Property + Contract |
| Runtime | Lifecycle + Integration + E2E |
| Scene Schema | Migration + Snapshot + Transaction |
| Render Graph | Graph Validation + Renderer Integration |
| Renderer | Contract + Visual + Compatibility |
| Worker Protocol | Contract + Concurrency + Recovery |
| Resource Management | Lifecycle + Stress + Leak Analysis |
| Public API | API Diff + Consumer Test |
| Plugin Contract | Compatibility + Security |
| Adapter | Framework Integration + Lifecycle |
| Build Toolchain | Clean Build + Consumer Test |
| Dependency | Security + License + Compatibility |
| Release | Tarball + Registry Verification |

### 15.2 回退测试

必须验证：

- 回退操作可重复执行。
- 回退后基线可识别。
- 数据完整性得到保护。
- 资源状态没有残留。
- 兼容接口恢复。
- 相关测试能够重新执行。
- 历史证据保留。
- 回退后 Gate 状态正确更新。

### 15.3 变更失败处理

变更失败时应：

1. 停止继续扩大影响。
2. 保存当前执行状态。
3. 分类问题。
4. 判断是否回退。
5. 恢复最后有效基线。
6. 执行必要回归测试。
7. 更新风险登记。
8. 形成新的变更决策。

---

## 16. 风险、变更与验收联动

### 16.1 联动关系

```text
Risk
  |
  v
Mitigation / Change
  |
  v
Implementation
  |
  v
Verification
  |
  v
Evidence
  |
  v
Acceptance Criterion
  |
  v
Gate Decision
  |
  v
Baseline Update
```

### 16.2 风险影响验收

以下情况必须重新评估验收条件：

- 新发现风险改变了验收范围。
- 原有验证方法不能有效覆盖风险。
- 风险处置改变了实现架构。
- 回退改变了已验收成果。
- 风险升级为实际缺陷。
- 风险接受导致部分验收条件被豁免。

### 16.3 变更影响证据

变更后应检查：

- 哪些原证据仍然有效。
- 哪些证据需要重新生成。
- 哪些验收标准需要重新执行。
- 哪些 Gate 需要重新评估。
- 哪些历史结论需要标记为过期。

不能因为某个文件没有修改就假设相关证据仍然有效；应根据依赖和影响分析判断。

---

## 17. 风险和变更报告

### 17.1 Risk Report

建议包括：

- 风险总览。
- Critical/High 风险。
- 新增风险。
- 已发生风险。
- 风险趋势。
- 关键依赖风险。
- 风险处置进度。
- 剩余风险。
- 逾期处置项。

### 17.2 Change Report

建议包括：

- 变更请求总量。
- 按级别统计。
- 待审批变更。
- 已批准变更。
- 已拒绝变更。
- Breaking Change。
- 基线变更。
- 变更引起的缺陷。
- 回退次数。
- 变更验证结果。

### 17.3 Rollback Report

建议包括：

- 回退原因。
- 影响范围。
- 回退前基线。
- 回退目标基线。
- 执行过程。
- 数据完整性检查。
- 回退后测试结果。
- 未解决问题。
- 后续防范措施。

### 17.4 指标治理

| 指标 | 说明 |
|---|---|
| Critical Risk Count | Critical 风险数量 |
| High Risk Count | High 风险数量 |
| Risk Aging | 风险持续时间 |
| Risk Treatment Completion | 风险处置完成率 |
| Residual Risk Trend | 剩余风险变化趋势 |
| Change Approval Time | 变更审批耗时 |
| Change Failure Rate | 变更失败比例 |
| Rollback Rate | 回退比例 |
| Recovery Time | 恢复耗时 |
| Baseline Drift | 基线偏离程度 |
| Scope Growth | 实施范围增长情况 |

指标必须结合项目阶段和风险背景解释，不能简单把回退次数越少视为越好。及时回退有时是有效风险治理的表现。

---

## 18. 自动化治理工具建议

### 18.1 模块结构

```text
governance/
├── risk/
│   ├── risk-registry
│   ├── risk-assessor
│   ├── risk-prioritizer
│   ├── risk-monitor
│   └── risk-report
│
├── dependency/
│   ├── dependency-risk-analyzer
│   ├── dependency-health-checker
│   └── critical-path-impact
│
├── change/
│   ├── change-request
│   ├── change-classifier
│   ├── impact-analyzer
│   ├── approval-workflow
│   └── change-report
│
├── rollback/
│   ├── rollback-planner
│   ├── baseline-resolver
│   ├── rollback-executor
│   └── recovery-validator
│
├── baseline/
│   ├── baseline-registry
│   ├── baseline-diff
│   └── baseline-validator
│
├── recovery/
│   ├── work-state-snapshot
│   ├── recovery-plan
│   └── resumption-checker
│
└── reporting/
    ├── risk-dashboard
    ├── change-dashboard
    └── rollback-report
```

### 18.2 自动化边界

自动化工具可以：

- 发现依赖变化。
- 计算风险辅助评分。
- 检查变更影响范围。
- 生成回退计划。
- 校验基线完整性。
- 检查风险是否逾期。
- 生成风险和变更报告。

但不得自动批准重大架构变更、不可逆数据迁移或高风险豁免。

---

## 19. 风险与变更验收标准

本规范使用 `RCC`（Risk, Change & Rollback Control）作为验收编号前缀。

| 编号范围 | 验收主题 |
|---|---|
| RCC-001～005 | 风险识别和登记 |
| RCC-006～010 | 风险评估与处置 |
| RCC-011～015 | 技术不确定性与 Spike |
| RCC-016～020 | 依赖风险治理 |
| RCC-021～025 | 阶段回退 |
| RCC-026～030 | 变更控制 |
| RCC-031～035 | 基线保护和影响分析 |
| RCC-036～040 | 中断恢复和审计 |

### 19.1 必须满足的验收条件

- RCC-001：风险必须具有唯一 ID。
- RCC-002：风险必须具备分类和责任人。
- RCC-003：风险与 Issue 必须区分。
- RCC-004：风险必须关联受影响阶段或工作包。
- RCC-005：关键风险必须具有监控指标。
- RCC-006：风险概率和影响必须分别评估。
- RCC-007：风险评分必须明确计算规则。
- RCC-008：不可接受风险不得被低分掩盖。
- RCC-009：风险处置必须有明确策略。
- RCC-010：风险关闭必须具有依据。
- RCC-011：技术不确定性必须能够转化为 Spike。
- RCC-012：Spike 必须定义成功标准。
- RCC-013：Spike 必须具有成本和范围边界。
- RCC-014：Spike 必须保留实验环境和结果。
- RCC-015：Spike 结论必须支持后续决策。
- RCC-016：关键依赖必须有责任主体。
- RCC-017：依赖方向必须遵循统一模型。
- RCC-018：关键依赖必须具有状态监控。
- RCC-019：高风险依赖必须具有备用方案。
- RCC-020：依赖变化必须触发影响分析。
- RCC-021：关键阶段必须定义回退条件。
- RCC-022：回退目标必须是可识别的基线。
- RCC-023：回退必须保护数据完整性。
- RCC-024：回退后必须执行必要验证。
- RCC-025：回退记录必须可审计。
- RCC-026：重要变更必须具有 Change Request。
- RCC-027：C2 及以上变更必须执行影响分析。
- RCC-028：重大变更必须获得正式批准。
- RCC-029：Breaking Change 必须定义迁移策略。
- RCC-030：紧急变更必须进行事后审查。
- RCC-031：已批准基线不得被静默覆盖。
- RCC-032：变更必须追踪受影响模块。
- RCC-033：变更必须检查相关证据有效性。
- RCC-034：变更必须重新评估受影响 Gate。
- RCC-035：基线更新必须保留历史差异。
- RCC-036：关键 Work Package 必须保留恢复信息。
- RCC-037：中断恢复必须重新验证依赖。
- RCC-038：恢复后必须检查基线有效性。
- RCC-039：风险、变更和回退必须形成报告。
- RCC-040：所有重大风险和变更决策必须可追溯。

---

## 20. 分阶段实施计划

### Phase A：风险登记和评估

交付：

- RiskRecord。
- Risk Register。
- Risk Assessment。
- Risk Priority Policy。

验收：关键风险可识别、评估和追踪。

### Phase B：Spike 与依赖风险治理

交付：

- Technical Spike Template。
- Dependency Risk Model。
- Dependency Health Check。
- Critical Path Impact Analysis。

验收：技术不确定性和关键依赖具备受控处理机制。

### Phase C：回退与恢复治理

交付：

- Rollback Plan。
- Baseline Registry。
- Recovery Plan。
- Rollback Verification。

验收：关键实施成果具备经过验证的回退或恢复路径。

### Phase D：变更控制

交付：

- Change Request。
- Change Classification。
- Impact Analyzer。
- Approval Workflow。
- Change Decision Record。

验收：重要变更能够经过评估、审批、实施和验证。

### Phase E：治理自动化

交付：

- Risk Dashboard。
- Change Dashboard。
- Baseline Diff。
- Recovery Monitor。
- Governance Report。

验收：风险、变更和回退能够形成持续治理闭环。

---

## 21. 禁止事项

1. 禁止不登记重大风险就启动高风险实施。
2. 禁止将已发生的问题伪装成未来风险。
3. 禁止使用风险评分掩盖数据完整性或安全问题。
4. 禁止无限期保留未经审查的风险接受决策。
5. 禁止让 Technical Spike 无限扩大范围。
6. 禁止在关键契约未确定时强行推进跨模块集成。
7. 禁止将 Git Revert 视为所有数据和运行状态的完整回退方案。
8. 禁止回退时覆盖原始诊断证据。
9. 禁止未经批准修改已验收基线。
10. 禁止以代码改动行数判断变更级别。
11. 禁止重大公共 API 变化绕过兼容性评审。
12. 禁止通过临时兼容代码掩盖核心模型错误。
13. 禁止在没有影响分析时接受 C2 及以上变更。
14. 禁止在回退后跳过必要的回归验证。
15. 禁止在恢复实施时沿用未经复核的旧依赖状态。
16. 禁止因进度压力无边界扩大实施范围。
17. 禁止将自动风险评分作为重大变更的唯一批准依据。
18. 禁止把回退次数少作为唯一的实施质量指标。

---

## 22. 架构决策记录 ADR

### ADR-RCC-001：风险与问题分离

**决策：** Risk 与 Issue 使用不同的治理状态和生命周期。

原因：保持风险预测与实际问题处理的语义清晰。

### ADR-RCC-002：风险评分采用概率与影响模型

**决策：** V1.0 使用 1～5 概率与影响等级的乘积作为初始风险评分。

原因：简单、可解释，并便于持续调整。

### ADR-RCC-003：Technical Spike 独立治理

**决策：** 技术不确定性通过具有范围和结束条件的 Spike 验证。

原因：避免未经验证的技术假设直接成为正式架构承诺。

### ADR-RCC-004：局部回退优先

**决策：** 优先回退受影响模块或功能，避免无必要的全局回退。

原因：保护已经验证的其他阶段成果。

### ADR-RCC-005：基线变更必须经过审批

**决策：** 已验收基线必须通过正式变更流程更新。

原因：避免工程状态和验收结论失去一致性。

### ADR-RCC-006：C2 及以上变更必须执行影响分析

**决策：** 公共 API、数据模型和跨模块契约变化必须经过正式影响分析。

原因：降低隐式兼容性破坏和跨模块返工风险。

### ADR-RCC-007：回退与恢复必须验证

**决策：** 回退和恢复完成后必须执行必要的验证活动。

原因：回退动作成功不代表系统状态已经恢复正确。

### ADR-RCC-008：范围变更必须具有价值和成本依据

**决策：** 新增实施范围必须说明收益、成本、风险和关键路径影响。

原因：控制范围蔓延，保护核心实施目标。

---

## 23. 本规范冻结建议

### 建议冻结内容

1. 风险、Issue、Assumption、Dependency 分离建模。
2. 风险采用概率与影响双维度评估。
3. Critical 和 High 风险必须有明确处置方案。
4. Technical Spike 必须有范围、成本和结束条件。
5. 关键依赖必须具有责任人和备用策略。
6. 阶段回退必须绑定有效基线。
7. 回退后必须执行必要验证。
8. C2 及以上变更必须执行正式影响分析。
9. 已验收基线不得被静默覆盖。
10. 重大变更必须保留审批和审计记录。
11. 中断恢复必须重新验证依赖和基线。
12. 新增范围必须经过正式价值和成本评估。

### 当前状态

`Proposed`

本规范定义目标治理体系，不代表风险管理平台、自动化回退系统、基线注册服务或变更审批流程已经实际实现。

---

## 24. 后续规范

GAQ-12 系列进度：

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-12-01 | 分阶段实施总体规划与工程交付治理规范 | 已生成 |
| GAQ-12-02 | 实施工作包分解、任务依赖与优先级治理规范 | 已生成 |
| GAQ-12-03 | 分阶段验收标准、质量门禁与交付证据规范 | 已生成 |
| GAQ-12-04 | 分阶段实施风险、回退与变更控制规范 | 已生成 |
| GAQ-12-05 | 实施进度、资源与交付状态监控规范 | 待生成 |
| GAQ-12-06 | 项目完成度评估与最终交付验收规范 | 待生成 |

**下一篇：GAQ-12-05《实施进度、资源与交付状态监控规范》**

重点建立统一进度模型、任务状态采集、关键路径跟踪、资源容量管理、交付预测、阻塞监控、阶段健康度评价和项目治理仪表盘。