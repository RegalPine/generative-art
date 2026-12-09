# GAQ-09-01：测试体系总体架构与质量策略规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-01 |
| 规范名称 | 测试体系总体架构与质量策略规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00、GAQ-01、GAQ-02、GAQ-03、GAQ-04、GAQ-05、GAQ-06、GAQ-07、GAQ-08 |
| 后续规范 | GAQ-09-02 ～ GAQ-09-10 |

---

## 1. 规范目标

### 1.1 建设目标

建立覆盖 Generative Geometric Art Engine 全生命周期的测试与质量保证体系。

测试体系不仅验证代码是否正确，还必须验证：

1. 六层语义模型是否满足领域契约。
2. Semantic Pipeline 是否保持执行语义一致。
3. Scene Model、Snapshot 和 Transaction 是否正确。
4. Render Graph 是否正确表达渲染依赖。
5. Canvas2D、WebGL、WebGPU 是否遵循统一 Renderer Contract。
6. Worker 并发和异步执行是否具有正确的生命周期与数据一致性。
7. 不同 Renderer 是否能够保持合理的输出一致性。
8. 性能优化是否没有破坏语义和视觉质量。
9. 扩展、框架适配和发布过程是否符合公共契约。
10. 产品质量是否能够通过自动化测试持续度量。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Quality by Design | 质量要求从架构设计阶段进入 |
| Contract First | 先定义契约，再设计测试 |
| Semantic Correctness | 语义正确性优先于实现形式 |
| Deterministic Testing | 可确定的场景优先使用确定性测试 |
| Layered Verification | 单元、契约、集成、端到端分层验证 |
| Cross-backend Consistency | 多 Renderer 使用统一语义验证 |
| Reproducibility | 测试结果必须可重复 |
| Evidence-based Quality | 质量结论必须具有测试证据 |
| Continuous Verification | 测试进入持续集成流程 |
| Risk-based Testing | 测试强度与风险等级相匹配 |

### 1.3 质量保证边界

本规范建立总体质量架构和测试治理策略。

各专项测试的具体实现分别由后续规范定义：

- GAQ-09-02：领域模型与语义层。
- GAQ-09-03：Semantic Pipeline。
- GAQ-09-04：Scene Model。
- GAQ-09-05：Render Graph 与 Renderer。
- GAQ-09-06：Worker 与异步任务。
- GAQ-09-07：视觉回归。
- GAQ-09-08：性能和稳定性。
- GAQ-09-09：浏览器和设备兼容性。
- GAQ-09-10：测试数据、质量门禁和 CI。

本规范不重复定义这些专项测试的全部技术细节。

---

## 2. 质量模型

### 2.1 质量维度

定义 Engine Quality Model。

| 质量维度 | 说明 | 核心验证对象 |
|---|---|---|
| Functional Correctness | 功能正确性 | API、Runtime、Scene |
| Semantic Correctness | 语义正确性 | 六层语义体系 |
| Structural Integrity | 结构完整性 | Scene Graph、Render Graph |
| Rendering Correctness | 渲染正确性 | Renderer、Output |
| Visual Quality | 视觉质量 | 构图、色彩、材质 |
| Determinism | 确定性 | 算法、快照、渲染输出 |
| Performance | 性能 | CPU、GPU、Memory |
| Reliability | 可靠性 | 生命周期、恢复、异常 |
| Compatibility | 兼容性 | 浏览器、设备、框架 |
| Extensibility | 可扩展性 | Preset、Plugin |
| Maintainability | 可维护性 | 模块、API、文档 |
| Security | 安全性 | Plugin、Worker、资源 |

### 2.2 质量属性与测试层次

每个质量属性必须映射至至少一种测试类型。

例如：

| 质量属性 | 主要测试 |
|---|---|
| Functional Correctness | Unit、Contract、Integration |
| Semantic Correctness | Domain、Property-based、Golden |
| Structural Integrity | Invariant、Graph Validation |
| Rendering Correctness | Renderer Conformance |
| Visual Quality | Visual Regression、Expert Review |
| Determinism | Deterministic Replay、Golden |
| Performance | Benchmark、Stress |
| Reliability | Fault Injection、Recovery |
| Compatibility | Browser、Device Matrix |
| Extensibility | Plugin Contract、Compatibility |
| Maintainability | Static Analysis、API Review |
| Security | Security Test、Isolation Test |

### 2.3 质量属性优先级

分为四级：

| 级别 | 定义 | 示例 |
|---|---|---|
| Q0 | 不允许违反的基础正确性 | 数据损坏、资源所有权错误 |
| Q1 | 核心产品质量要求 | 语义错误、渲染错误 |
| Q2 | 重要体验质量 | 性能、兼容性、视觉稳定性 |
| Q3 | 辅助质量 | 调试体验、诊断信息 |

Q0 和 Q1 问题不得通过降低其他质量指标来掩盖。

---

## 3. 测试架构

### 3.1 总体架构

```text
Quality Assurance System
    │
    ├── Test Governance
    │     ├── Test Strategy
    │     ├── Test Policy
    │     ├── Test Plan
    │     └── Quality Gate
    │
    ├── Test Platform
    │     ├── Test Runner
    │     ├── Fixture Registry
    │     ├── Mock Provider
    │     ├── Environment Manager
    │     └── Test Reporter
    │
    ├── Test Suites
    │     ├── Unit Tests
    │     ├── Contract Tests
    │     ├── Integration Tests
    │     ├── System Tests
    │     ├── Visual Tests
    │     ├── Performance Tests
    │     ├── Compatibility Tests
    │     └── Reliability Tests
    │
    ├── Quality Evidence
    │     ├── Test Results
    │     ├── Coverage Reports
    │     ├── Benchmark Reports
    │     ├── Visual Diffs
    │     └── Compatibility Reports
    │
    └── Continuous Verification
          ├── Pull Request Gate
          ├── Main Branch Gate
          ├── Release Gate
          └── Regression Gate
```

### 3.2 测试平台职责

测试平台提供公共能力：

- 测试执行和并行调度。
- Fixture 创建和销毁。
- 测试环境管理。
- Mock 与 Stub。
- 统一断言和错误分类。
- 测试报告。
- 测试结果归档。
- 质量门禁评估。

测试平台不得与 Engine 生产代码形成反向依赖。

### 3.3 测试模块隔离

测试模块应依赖被测模块的公开契约。

内部实现测试可以存在，但必须与公共契约测试分离。

建议：

```text
packages/
  generative-art/
    src/
    tests/
      unit/
      contract/
      integration/
      fixtures/
      helpers/
```

不同 Renderer、Adapter 和 Worker 模块可以维护各自专项测试目录，但必须遵循统一测试平台和报告契约。

---

## 4. 测试分层策略

### 4.1 测试层级

| 层级 | 名称 | 主要目标 |
|---|---|---|
| T0 | Static Verification | 类型、Lint、静态规则 |
| T1 | Unit Test | 独立模块逻辑 |
| T2 | Contract Test | 模块间接口契约 |
| T3 | Integration Test | 多模块协同 |
| T4 | System Test | 完整 Engine 行为 |
| T5 | Visual Test | 输出视觉正确性 |
| T6 | Performance Test | 性能与资源预算 |
| T7 | Compatibility Test | 环境和设备兼容 |
| T8 | Reliability Test | 故障、恢复与长期稳定 |

### 4.2 测试金字塔

测试数量和执行成本应呈合理分布：

- 大量快速单元测试。
- 适量契约测试。
- 适量集成测试。
- 有选择的系统测试。
- 固定场景视觉测试。
- 有限但稳定的性能和兼容性测试。

不得将所有测试都设计为浏览器端端到端测试。

### 4.3 快速反馈与完整验证

定义两种主要执行模式：

**Fast Verification**

适用于 Pull Request：

- Static Verification。
- Unit Test。
- 核心 Contract Test。
- 受影响模块 Integration Test。
- 示例构建。

**Full Verification**

适用于主分支和发布：

- 全量测试。
- 多 Renderer 验证。
- 浏览器兼容性。
- 视觉回归。
- 性能基准。
- 故障恢复测试。
- 发布包验证。

### 4.4 测试执行策略

测试执行必须考虑：

- 执行成本。
- 失败影响。
- 测试稳定性。
- 环境依赖。
- 数据隔离。
- 并行安全。

并行执行不得导致共享资源竞争和测试结果污染。

---

## 5. 领域驱动的测试策略

### 5.1 领域模型测试优先

Generative Geometric Art Engine 是生成式几何艺术引擎。

因此，测试不能仅围绕 UI 和 Renderer，而应首先验证领域语义。

重点包括：

- Geometry。
- Pattern。
- Layout。
- Motion。
- Color。
- Material。

### 5.2 六层语义测试边界

每层必须具有独立测试契约：

| Layer | 主要验证 |
|---|---|
| Geometry | 几何定义、参数边界、拓扑和计算结果 |
| Pattern | 图案结构、重复、分布、生成规则 |
| Layout | 空间关系、约束、排列和边界 |
| Motion | 时间采样、状态转换和连续性 |
| Color | 颜色空间、插值、调色板和映射 |
| Material | 填充、描边、纹理和混合语义 |

各层测试必须验证：

1. 输入契约。
2. 输出契约。
3. 参数边界。
4. 不变量。
5. 错误行为。
6. 确定性。
7. 与上下游层的集成行为。

### 5.3 领域不变量

核心领域不变量必须独立于具体实现进行表达。

例如：

- 无效几何参数不得生成非法几何结果。
- Layout 不能破坏输入对象的身份关联。
- Motion 在同一输入时间和初始状态下应满足确定性要求。
- Color 计算必须遵守指定颜色空间。
- Material 不得越权修改几何拓扑。
- 六层执行结果必须满足对应 Layer Contract。

### 5.4 领域测试与实现测试分离

测试应分别回答：

- 领域结果是否正确？
- 当前实现是否符合契约？
- 不同实现是否具有相同语义？

不能因为单元测试通过，就直接推断领域语义正确。

---

## 6. Contract First 测试治理

### 6.1 契约对象

每个公共模块必须具有明确 Contract。

Contract 至少定义：

- 输入类型。
- 输出类型。
- 状态转换。
- 错误语义。
- 生命周期。
- 资源所有权。
- 并发约束。
- 确定性要求。
- 兼容性约束。

### 6.2 Contract Test

Contract Test 应验证模块行为，而不是验证内部实现细节。

例如：

- Renderer 是否遵循 Renderer Contract。
- Worker 是否遵循 Message Protocol。
- Plugin 是否遵循 Extension Contract。
- Adapter 是否遵循 Framework Adapter Contract。
- Scene Transaction 是否遵循原子提交契约。

### 6.3 契约版本

重要 Contract 必须具有版本。

当契约发生不兼容变化时：

1. 更新版本。
2. 更新测试 Fixture。
3. 更新兼容矩阵。
4. 更新迁移说明。
5. 执行相关回归测试。

### 6.4 契约测试责任

每个模块的实现者负责维护对应 Contract Tests。

测试平台负责提供统一执行和报告机制。

---

## 7. 测试数据与 Fixture 治理

### 7.1 Fixture 分类

| 类型 | 用途 |
|---|---|
| Minimal Fixture | 最小合法输入 |
| Typical Fixture | 常见输入 |
| Boundary Fixture | 边界输入 |
| Invalid Fixture | 非法输入 |
| Stress Fixture | 高复杂度输入 |
| Golden Fixture | 参考结果 |
| Regression Fixture | 历史缺陷复现 |
| Cross-backend Fixture | 多 Renderer 共用输入 |

### 7.2 Fixture 身份

每个 Fixture 必须具有稳定标识：

```ts
interface TestFixtureDescriptor {
  fixtureId: string;
  fixtureVersion: string;
  category: string;

  inputHash?: string;
  expectedOutputHash?: string;

  tags: string[];
  metadata?: Record<string, unknown>;
}
```

### 7.3 Fixture 版本管理

Fixture 变更必须记录：

- 修改原因。
- 影响范围。
- 输入变化。
- 预期结果变化。
- 关联测试。
- 是否属于兼容性变化。

### 7.4 测试数据隔离

禁止测试之间无意共享可变：

- Scene。
- Engine Instance。
- Runtime State。
- Renderer Resource。
- Worker Task Queue。
- Event Queue。

Fixture 默认只读。需要修改时应创建独立副本或事务。

### 7.5 随机测试数据

随机数据必须支持：

- 固定 Seed。
- 可重复生成。
- Seed 记录。
- 失败输入保存。
- 最小化复现输入。

不得在无法复现随机输入的情况下报告随机测试通过。

---

## 8. 确定性与可重复性治理

### 8.1 确定性等级

定义：

| 等级 | 名称 | 说明 |
|---|---|---|
| D0 | Fully Deterministic | 相同输入产生完全相同结果 |
| D1 | Semantically Deterministic | 允许表示差异，但语义结果一致 |
| D2 | Numerically Tolerant | 允许明确数值误差 |
| D3 | Visually Tolerant | 允许明确视觉误差 |
| D4 | Environment Dependent | 结果受环境影响，必须声明 |

### 8.2 确定性测试对象

- 随机数生成。
- 几何计算。
- 图案生成。
- 空间布局。
- 运动时间采样。
- 色彩计算。
- Scene Snapshot。
- Semantic Pipeline。
- Renderer Output。

### 8.3 测试环境控制

必须尽可能固定：

- Seed。
- 时间输入。
- 输入数据。
- 参数配置。
- 设备像素比。
- 输出尺寸。
- 色彩空间。
- 算法版本。
- 运行环境。

对于不能固定的 GPU 和浏览器差异，必须使用明确容差和一致性等级。

### 8.4 确定性边界

不能要求所有 Renderer 在所有设备上产生逐像素完全相同的结果。

必须区分：

- 算法确定性。
- 语义确定性。
- 数值确定性。
- 像素确定性。
- 视觉一致性。

这些概念不得混为一谈。

---

## 9. 质量证据与追踪体系

### 9.1 证据模型

质量结论必须由可追踪证据支持。

定义：

```ts
interface QualityEvidence {
  evidenceId: string;

  requirementId: string;
  testId: string;

  testRunId: string;
  status: "passed" | "failed" | "skipped" | "blocked";

  environmentId?: string;
  artifactRefs?: string[];

  executedAt: string;
}
```

### 9.2 追踪链路

必须建立：

```text
Requirement
    │
    ▼
Architecture Decision
    │
    ▼
Module Contract
    │
    ▼
Test Case
    │
    ▼
Test Execution
    │
    ▼
Quality Evidence
    │
    ▼
Quality Gate
    │
    ▼
Release Decision
```

### 9.3 测试覆盖追踪

每个关键需求必须映射到：

- 对应规范。
- 实现模块。
- 测试用例。
- 测试结果。
- 发布门禁。

没有测试证据的质量声明不得标记为已验证。

### 9.4 失败追踪

测试失败必须关联：

- Failure ID。
- Test ID。
- Commit ID。
- Environment。
- Error Classification。
- Reproduction Data。
- Related Requirement。

---

## 10. 风险驱动测试策略

### 10.1 风险模型

测试优先级由以下因素确定：

- 失败概率。
- 影响范围。
- 恢复难度。
- 用户可见程度。
- 数据损坏风险。
- 资源泄漏风险。
- 跨模块传播程度。

### 10.2 风险等级

| 等级 | 说明 | 测试要求 |
|---|---|---|
| Critical | 可能导致数据损坏或系统不可恢复 | 强制多层测试和故障注入 |
| High | 影响核心语义或关键功能 | 强制契约、集成和回归 |
| Medium | 影响局部能力或体验 | 目标测试和回归 |
| Low | 影响范围有限 | 基础测试 |

### 10.3 高风险模块

初始重点关注：

- Runtime Lifecycle。
- Scene Transaction。
- Dependency Invalidation。
- Renderer Resource Management。
- Worker Ownership Transfer。
- GPU Device Recovery。
- Plugin Lifecycle。
- Adapter Ownership。
- Color Space Conversion。
- Scene Serialization。

### 10.4 风险动态调整

当出现以下情况时必须提高测试强度：

- 架构边界发生变化。
- 公共 API 发生变化。
- 资源所有权发生变化。
- 并发模型发生变化。
- Renderer 后端发生变化。
- 浏览器兼容性发生变化。
- 出现重复性生产缺陷。

---

## 11. 缺陷分类与质量状态

### 11.1 缺陷分类

| 分类 | 说明 |
|---|---|
| Functional Defect | 功能错误 |
| Semantic Defect | 领域语义错误 |
| Structural Defect | 图结构或依赖错误 |
| Rendering Defect | 渲染行为错误 |
| Visual Defect | 视觉质量问题 |
| Performance Defect | 性能退化 |
| Resource Defect | 资源泄漏或所有权错误 |
| Concurrency Defect | 并发和竞态问题 |
| Compatibility Defect | 环境兼容问题 |
| Security Defect | 安全问题 |
| Documentation Defect | 文档与实现不一致 |

### 11.2 缺陷严重级别

| 级别 | 定义 |
|---|---|
| P0 | 数据损坏、核心安全风险、不可恢复故障 |
| P1 | 核心语义或主要功能错误 |
| P2 | 重要能力退化或严重体验问题 |
| P3 | 局部功能或一般体验问题 |
| P4 | 文档、提示或轻微问题 |

### 11.3 测试状态

| 状态 | 定义 |
|---|---|
| Passed | 测试通过 |
| Failed | 测试失败 |
| Skipped | 按规则跳过 |
| Blocked | 因前置条件无法执行 |
| Flaky | 结果不稳定 |
| Quarantined | 隔离观察 |

Flaky 测试不得长期被忽略，必须具有责任人和处理计划。

### 11.4 质量状态

质量状态必须区分：

- Proposed：规范提出。
- Implemented：能力已实现。
- Verified：已通过规定验证。
- Accepted：已通过项目验收。
- Frozen：设计或契约已冻结。

规范状态不能替代实现状态和验证状态。

---

## 12. 测试平台与工具治理

### 12.1 工具选型原则

测试工具应满足：

- 与 TypeScript/JavaScript 工程兼容。
- 支持模块化测试。
- 支持浏览器测试。
- 支持 CI 执行。
- 支持结构化测试报告。
- 支持可重复执行。
- 不引入不必要的生产依赖。

### 12.2 工具职责划分

工具应按测试职责选择，不得将所有测试任务强行交给单一工具。

建议类别：

| 工具类别 | 主要用途 |
|---|---|
| Test Runner | 单元和集成测试 |
| Type Checker | 类型验证 |
| Linter | 静态规则 |
| Browser Automation | 浏览器集成 |
| Visual Comparator | 图像差异分析 |
| Benchmark Harness | 性能基准 |
| Coverage Reporter | 测试覆盖 |
| Package Validator | NPM 包验证 |

具体工具和版本在后续专项规范中确定。

### 12.3 测试工具版本

测试工具必须具有锁定版本和可重复安装策略。

工具升级必须执行：

- 测试基线验证。
- 报告格式验证。
- CI 执行验证。
- 关键测试回归。

### 12.4 测试平台自身质量

测试平台本身也必须接受测试。

包括：

- Fixture 隔离。
- 测试结果正确归集。
- 失败状态准确传播。
- 并行执行安全。
- 报告完整性。
- 资源清理。

---

## 13. 质量门禁总体策略

### 13.1 门禁层级

| 门禁 | 触发点 | 目标 |
|---|---|---|
| G0 | 本地开发 | 快速反馈 |
| G1 | Pull Request | 变更质量 |
| G2 | Main Branch | 集成质量 |
| G3 | Release Candidate | 发布候选质量 |
| G4 | Stable Release | 正式发布质量 |

### 13.2 G0 本地门禁

建议包含：

- Lint。
- Type Check。
- 相关 Unit Tests。
- 相关 Contract Tests。

### 13.3 G1 Pull Request 门禁

必须包括：

- 静态检查。
- 类型检查。
- 受影响模块测试。
- 核心 Contract Tests。
- 示例构建。
- 公共 API 变更检查。

### 13.4 G2 Main Branch 门禁

必须包括：

- 全量 Unit Tests。
- Contract Tests。
- 主要 Integration Tests。
- Scene Model 测试。
- Renderer 基础测试。
- Worker 基础测试。
- Adapter 基础测试。

### 13.5 G3 Release Candidate 门禁

必须增加：

- 全量 System Tests。
- Visual Regression。
- Performance Regression。
- Browser Compatibility。
- Resource Leak Tests。
- Recovery Tests。
- Package Validation。

### 13.6 G4 Stable Release 门禁

必须满足：

- 所有 Critical 和 High 风险测试通过。
- 无未批准的 P0/P1 缺陷。
- 公共 API 兼容性验证通过。
- 发布文档完整。
- 质量证据可追踪。
- 发布审批完成。

### 13.7 门禁例外

门禁例外必须记录：

- 例外原因。
- 影响范围。
- 风险等级。
- 补偿措施。
- 批准人。
- 失效时间。

不得通过永久忽略测试来绕过质量门禁。

---

## 14. 质量报告

### 14.1 报告分类

至少提供：

- Test Execution Report。
- Coverage Report。
- Contract Compliance Report。
- Semantic Quality Report。
- Rendering Consistency Report。
- Visual Regression Report。
- Performance Report。
- Compatibility Report。
- Reliability Report。
- Release Quality Report。

### 14.2 报告元数据

报告必须记录：

- Engine Version。
- Commit ID。
- Test Suite Version。
- Environment。
- Browser/Device（适用时）。
- Renderer。
- Fixture Version。
- Execution Timestamp。
- Test Result。
- Artifact References。

### 14.3 报告原则

报告必须区分：

- 已通过。
- 未通过。
- 未执行。
- 执行受阻。
- 不适用。
- 结果不稳定。

不得把未执行的测试当作通过。

---

## 15. 验收标准

### 15.1 质量架构

- [ ] QAS-001：建立统一质量模型。
- [ ] QAS-002：定义测试分层。
- [ ] QAS-003：建立测试平台架构。
- [ ] QAS-004：建立质量证据模型。
- [ ] QAS-005：建立需求到测试的追踪关系。

### 15.2 领域与契约

- [ ] QAS-006：六层语义具有独立测试契约。
- [ ] QAS-007：核心领域不变量有明确验证方式。
- [ ] QAS-008：公共模块具有 Contract Tests。
- [ ] QAS-009：Contract 版本变化能够触发对应测试。
- [ ] QAS-010：领域正确性与实现正确性分开验证。

### 15.3 测试数据与确定性

- [ ] QAS-011：建立统一 Fixture Registry。
- [ ] QAS-012：Fixture 具有稳定身份和版本。
- [ ] QAS-013：随机测试能够复现。
- [ ] QAS-014：关键测试声明确定性等级。
- [ ] QAS-015：测试数据具有隔离和清理机制。

### 15.4 风险与缺陷

- [ ] QAS-016：建立风险驱动测试策略。
- [ ] QAS-017：高风险模块具有专项测试。
- [ ] QAS-018：缺陷分类统一。
- [ ] QAS-019：Flaky 测试具有处理机制。
- [ ] QAS-020：质量状态与实现状态分离。

### 15.5 质量门禁

- [ ] QAS-021：建立 G0～G4 门禁。
- [ ] QAS-022：PR 门禁能够识别相关变更。
- [ ] QAS-023：Release Candidate 执行完整验证。
- [ ] QAS-024：正式发布具有明确质量审批。
- [ ] QAS-025：门禁例外有审计记录。

### 15.6 质量报告

- [ ] QAS-026：测试结果可追踪到 Commit。
- [ ] QAS-027：测试报告包含环境信息。
- [ ] QAS-028：失败测试保留复现数据。
- [ ] QAS-029：未执行测试不会被标记为通过。
- [ ] QAS-030：质量报告能够支撑发布决策。

---

## 16. 分阶段实施计划

### Phase 1：质量治理基础

目标：

- 建立统一质量模型。
- 建立测试分类。
- 建立缺陷分类。
- 建立质量状态。

交付：

- Quality Model。
- Test Policy。
- Defect Taxonomy。
- Quality Status Model。

### Phase 2：测试平台基础

目标：

- 建立测试 Runner。
- 建立 Fixture Registry。
- 建立公共测试辅助工具。
- 建立统一报告。

交付：

- Test Platform。
- Fixture Registry。
- Test Reporter。
- Evidence Model。

### Phase 3：核心模块测试

目标：

- 优先覆盖六层语义。
- 覆盖 Runtime 和 Scene。
- 建立 Contract Test。

交付：

- Domain Test Suite。
- Runtime Test Suite。
- Scene Test Suite。
- Contract Test Suite。

### Phase 4：系统质量验证

目标：

- 多 Renderer 一致性。
- Worker 可靠性。
- 视觉回归。
- 性能和兼容性。

交付：

- Rendering Test Suite。
- Worker Test Suite。
- Visual Test Suite。
- Performance Test Suite。

### Phase 5：持续质量治理

目标：

- 建立 CI 质量门禁。
- 建立质量报告。
- 建立发布审批机制。
- 建立回归测试闭环。

交付：

- CI Quality Gates。
- Release Quality Report。
- Regression Management。
- Quality Evidence Archive。

---

## 17. 禁止事项

1. 禁止仅以代码覆盖率代表产品质量。
2. 禁止只测试 UI 而忽略领域语义。
3. 禁止用 Mock 测试代替真实集成测试。
4. 禁止将所有测试设计成浏览器端 E2E。
5. 禁止使用不可复现的随机测试数据。
6. 禁止混淆算法确定性与像素确定性。
7. 禁止忽略 Flaky 测试。
8. 禁止把未执行测试标记为通过。
9. 禁止长期绕过质量门禁。
10. 禁止没有证据就声明质量达标。
11. 禁止将规范 Proposed 视为实现 Verified。
12. 禁止为提高测试通过率而削弱领域不变量。
13. 禁止在缺乏风险评估时删除历史回归测试。
14. 禁止让测试平台依赖生产模块的内部实现细节。

---

## 18. 架构决策记录（ADR）

### ADR-QAS-001：建立领域优先的测试体系

**决策：** 测试体系从六层领域语义出发，而不是仅从 UI 和 Renderer 实现出发。

### ADR-QAS-002：采用分层测试架构

**决策：** 使用 Static、Unit、Contract、Integration、System、Visual、Performance、Compatibility、Reliability 等层级组合验证。

### ADR-QAS-003：Mock 与真实集成测试并存

**决策：** Mock 负责隔离测试，真实 Engine 测试负责验证实际集成，不允许相互替代。

### ADR-QAS-004：质量结论必须具有证据

**决策：** 需求、契约、测试执行和发布决策必须能够相互追踪。

### ADR-QAS-005：确定性测试必须声明等级

**决策：** 不要求所有 GPU 输出绝对像素一致，但必须明确语义、数值和视觉容差。

### ADR-QAS-006：风险驱动测试

**决策：** 测试优先级依据失败概率、影响范围和恢复成本动态确定。

### ADR-QAS-007：建立分级质量门禁

**决策：** 本地、PR、主分支、发布候选和正式发布使用不同强度的质量门禁。

### ADR-QAS-008：测试平台与生产代码隔离

**决策：** 测试平台提供公共验证基础设施，但不得成为生产代码的运行时依赖。

---

## 19. 冻结建议

建议将 GAQ-09-01 确立为整个 Engine 的质量治理基线。

建议冻结以下约束：

1. 质量保证覆盖领域、架构、实现、视觉、性能和兼容性。
2. 六层语义是测试体系的基础对象。
3. 所有核心模块必须具备可验证的 Contract。
4. 测试必须分层，不能依赖单一测试类型。
5. 测试 Fixture 必须可追踪和可重复。
6. 确定性必须声明等级和适用边界。
7. 高风险模块必须执行强化验证。
8. 质量结论必须有测试证据。
9. 质量门禁采用 G0～G4 分级策略。
10. Proposed、Implemented、Verified、Accepted、Frozen 必须严格区分。

**当前状态：V1.0 / Proposed。**

本规范建立质量治理框架，不代表测试平台、专项测试和质量门禁已经实际落地。

---

## 20. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 本篇完成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 待生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 待生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 待生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 待生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 待生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 系列共 10 篇，已完成 1 篇，剩余 9 篇。**

下一篇：GAQ-09-02《核心领域模型与语义层单元测试规范》。