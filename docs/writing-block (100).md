# GAQ-13-02：架构基线盘点、现状映射与目标架构差异分析规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-13-02 |
| 规范名称 | 架构基线盘点、现状映射与目标架构差异分析规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-13：架构决策与兼容迁移 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-13-01 |
| 关联规范 | GAQ-00～GAQ-12 |

---

## 1. 规范目的

### 1.1 建设背景

Generative Geometric Art Engine 已经建立了完整的目标架构规范体系，但规范设计、实际代码、运行行为和产品交付可能存在差异。

如果不建立统一的架构基线和现状映射，将产生以下问题：

1. 不清楚哪些架构能力已经实现。
2. 不清楚现有代码实际遵循哪一版设计。
3. 不清楚模块之间是否存在隐性依赖。
4. 不清楚哪些规范与现有实现存在偏差。
5. 不清楚哪些模块需要重构、替换或迁移。
6. 容易重复建设已有能力。
7. 容易在重构时破坏尚未识别的既有行为。

因此，需要建立 Architecture Baseline and Gap Analysis 机制。

### 1.2 建设目标

建立一套能够描述、分析和追踪产品架构状态的体系：

- 形成目标架构基线。
- 形成实际架构基线。
- 建立目标与现状之间的映射。
- 识别架构差异。
- 评估差异影响。
- 确定差异处理策略。
- 建立架构迁移优先级。
- 支持后续版本持续演进。

### 1.3 核心原则

| 原则 | 要求 |
|---|---|
| Baseline First | 先建立基线，再进行差异判断 |
| Evidence-based Mapping | 映射必须有实际证据 |
| Target/Actual Separation | 目标架构与实际架构分离 |
| No Assumed Implementation | 不得根据规范存在推断代码已实现 |
| Incremental Discovery | 允许分阶段发现实际架构 |
| Dependency Transparency | 显示真实模块依赖 |
| Risk-driven Migration | 按风险和价值安排迁移 |
| Historical Traceability | 保留历史架构快照 |

---

## 2. 架构基线定义

### 2.1 基线分类

定义四类架构基线：

| 基线 | 定义 |
|---|---|
| Target Architecture Baseline | 目标架构基线 |
| Current Architecture Baseline | 当前实际架构基线 |
| Accepted Architecture Baseline | 已验收架构基线 |
| Historical Architecture Baseline | 历史架构基线 |

### 2.2 目标架构基线

目标架构以 GAQ-00～GAQ-12 为主要依据。

它描述：

- 产品架构。
- 模块职责。
- 领域模型。
- 依赖方向。
- 运行时行为。
- 公共契约。
- 资源生命周期。
- 质量要求。
- 工程交付要求。

目标架构必须区分：

- Mandatory：必须实现。
- Recommended：推荐实现。
- Optional：可选能力。
- Experimental：实验能力。
- Deferred：批准延期的能力。

### 2.3 当前实际架构基线

当前架构基线必须来自可检查的实际工程证据：

- Repository。
- Source Code。
- Package Manifest。
- Module Export。
- Dependency Graph。
- Type Declaration。
- Runtime Trace。
- Test Result。
- Build Artifact。
- Browser Execution。
- Renderer Capability。
- Worker Execution。
- Package Consumer Test。

仅凭设计文档、目录名称或类型声明，不能确认运行时能力已经实现。

### 2.4 已验收架构基线

已验收架构基线表示：

- 实现已经存在。
- 相关契约符合要求。
- 必要测试已经通过。
- 证据完整。
- 验收责任人已批准。

Implemented、Verified 和 Accepted 必须保持独立。

---

## 3. 架构盘点范围

### 3.1 产品总体架构

盘点：

- Core。
- Runtime。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Renderer。
- Worker。
- Resource Management。
- Extension System。
- Framework Adapters。
- Quality Evaluation。
- Product Engineering。

### 3.2 领域架构

盘点六层语义：

| 领域 | 盘点内容 |
|---|---|
| Geometry | 几何对象、几何算法、几何契约 |
| Pattern | 图案结构、生成算法、随机模型 |
| Layout | 空间组织、约束和布局算法 |
| Motion | 时间模型、运动状态、插值 |
| Color | 色彩空间、转换、调色板 |
| Material | 材质描述、填充、描边、混合 |

重点检查：

- 领域边界是否明确。
- 模型是否存在重复定义。
- 领域对象是否依赖 Renderer。
- 领域算法是否依赖 DOM。
- 层间依赖是否符合既定方向。
- 领域模型是否真正进入执行链路。

### 3.3 Runtime 架构

盘点：

- Runtime Instance。
- Lifecycle Controller。
- Semantic Pipeline。
- Execution Scheduler。
- Configuration Manager。
- Event System。
- Error Handling。
- Resource Ownership。
- Runtime Diagnostics。

重点识别：

- Runtime 是否承担过多职责。
- 执行调度是否与领域逻辑耦合。
- 生命周期是否存在多个管理主体。
- 配置变更是否正确传播。
- Runtime 是否与具体 Renderer 形成不必要的直接依赖。

### 3.4 渲染架构

盘点：

- Renderer Contract。
- Renderer Registry。
- Renderer Provider。
- Renderer Selector。
- Canvas2D。
- WebGL。
- WebGPU。
- Output Surface。
- Render Graph Executor。
- Resource Manager。

重点检查后端是否真正共享统一的语义输入和执行边界。

### 3.5 工程架构

盘点：

- Repository。
- Workspace。
- Package。
- Module。
- Build System。
- Public API。
- Type Declaration。
- Test Platform。
- Documentation。
- CI/CD。
- Release Workflow。

---

## 4. 架构现状采集模型

### 4.1 采集对象

| 对象 | 采集内容 |
|---|---|
| Repository | 仓库结构、分支和版本 |
| Package | 包名、版本、入口、依赖 |
| Module | 模块职责、导出、依赖 |
| Symbol | 类、函数、接口、类型 |
| Dependency | 模块和包之间的依赖 |
| Runtime Component | 实际运行时组件 |
| Resource | 资源类型、所有权和生命周期 |
| API | 公共接口和内部接口 |
| Test | 测试用例和验证结果 |
| Artifact | 构建和发布产物 |

### 4.2 架构证据

每个盘点结论必须关联证据。

证据分为：

- Static Evidence：静态代码和配置。
- Build Evidence：构建产物和编译结果。
- Test Evidence：测试结果。
- Runtime Evidence：实际运行记录。
- Consumer Evidence：独立使用者验证。
- Operational Evidence：真实环境运行记录。

### 4.3 证据强度

| 等级 | 名称 | 说明 |
|---|---|---|
| E0 | Unverified | 未验证 |
| E1 | Declared | 文档或代码声明 |
| E2 | Static Verified | 静态结构已核实 |
| E3 | Build Verified | 实际构建通过 |
| E4 | Runtime Verified | 实际运行通过 |
| E5 | Integration Verified | 集成环境验证通过 |
| E6 | Acceptance Verified | 正式验收通过 |

证据等级是对证据类型和覆盖范围的描述，不是所有能力都必须机械地达到 E6。

例如，内部类型定义可以通过静态验证，但 GPU 恢复能力必须经过实际运行测试。

### 4.4 证据时效性

架构基线必须记录：

- Repository Commit。
- Branch。
- Package Version。
- Build Version。
- Toolchain Version。
- Collection Time。
- Test Environment。
- Evidence Hash。

代码变化后，旧证据必须重新评估是否仍然有效。

---

## 5. 目标架构与实际架构映射

### 5.1 映射关系

```text
Target Architecture
        |
        v
Architecture Requirement
        |
        v
Architecture Element
        |
        v
Implementation Element
        |
        v
Verification Evidence
        |
        v
Acceptance Result
```

### 5.2 映射类型

| 类型 | 含义 |
|---|---|
| Direct Mapping | 直接对应 |
| Partial Mapping | 部分实现 |
| Composite Mapping | 多个实现共同满足 |
| Alternative Mapping | 使用替代设计实现 |
| Missing Mapping | 没有对应实现 |
| Conflicting Mapping | 实现与目标冲突 |
| Unverified Mapping | 尚未确认 |
| Not Applicable | 经批准不适用 |

### 5.3 映射约束

- 一个目标架构元素可以对应多个实现元素。
- 一个实现元素可以支持多个架构要求。
- 多对多关系必须具有明确说明。
- 不能通过名称相似推断语义一致。
- 替代实现必须说明等价性。
- 缺少证据时必须标记 Unverified。

### 5.4 映射结果

每项映射至少包含：

- Target Element ID。
- Actual Element IDs。
- Mapping Type。
- Evidence IDs。
- Conformance Status。
- Confidence。
- Gap IDs。

---

## 6. 架构差异分类

### 6.1 差异类型

| 类型 | 定义 |
|---|---|
| Missing Capability | 目标能力不存在 |
| Incomplete Implementation | 能力仅部分实现 |
| Boundary Violation | 模块边界被破坏 |
| Dependency Violation | 依赖方向错误 |
| Contract Drift | 实现与契约不一致 |
| Semantic Drift | 领域语义发生偏移 |
| Lifecycle Gap | 生命周期管理不完整 |
| Resource Ownership Gap | 资源所有权不清晰 |
| Runtime Integration Gap | 模块存在但未贯通 |
| Performance Gap | 性能不满足目标 |
| Verification Gap | 缺少必要验证 |
| Documentation Drift | 文档与实现不一致 |
| Compatibility Gap | 兼容要求未满足 |
| Security Gap | 安全要求未满足 |

### 6.2 差异严重性

| 级别 | 定义 | 处理要求 |
|---|---|---|
| Critical | 核心正确性或安全受到影响 | 必须解决 |
| High | 核心能力、可靠性或架构完整性受到严重影响 | 原则上必须解决 |
| Medium | 影响维护、扩展或局部质量 | 计划修复 |
| Low | 局部优化或轻微偏差 | 可进入后续路线 |

### 6.3 差异影响范围

每个 Gap 必须识别：

- 受影响领域。
- 受影响模块。
- 受影响 Package。
- 受影响 API。
- 受影响用户。
- 受影响测试。
- 受影响发布版本。
- 关联技术债务。

---

## 7. 差异评估模型

### 7.1 评估维度

每项 Gap 从以下维度评估：

1. Architectural Impact。
2. Functional Impact。
3. Semantic Impact。
4. Reliability Impact。
5. Security Impact。
6. Compatibility Impact。
7. Performance Impact。
8. Maintenance Impact。
9. Migration Cost。
10. Verification Complexity。

### 7.2 差异优先级

差异优先级分为：

- P0：必须立即处理的核心问题。
- P1：关键路径上的重要差异。
- P2：常规架构改进。
- P3：低风险优化。

优先级不应仅通过分数决定。

以下情况直接提升优先级：

- 领域语义错误。
- 数据不一致。
- 资源所有权不明确。
- 关键生命周期泄漏。
- 公共 API 破坏。
- 安全边界失效。
- 核心模块之间存在循环依赖。

### 7.3 差异处理策略

每个 Gap 必须选择一种处理策略：

| 策略 | 说明 |
|---|---|
| Remediate | 修复现有实现 |
| Refactor | 重构模块结构 |
| Replace | 替换旧实现 |
| Migrate | 分阶段迁移 |
| Redesign | 重新设计架构 |
| Accept Deviation | 正式接受偏差 |
| Defer | 批准延期 |
| Reject Target | 修改不合理的目标要求 |
| Not Applicable | 正式确认不适用 |

Accept Deviation 不得用于掩盖核心正确性、安全或数据完整性问题。

Reject Target 必须通过正式 ADR 和规范变更流程。

---

## 8. 架构差异登记模型

### 8.1 Architecture Gap

```typescript
interface ArchitectureGap {
  id: string;

  title: string;

  category: string;

  severity: "critical" | "high" | "medium" | "low";

  priority: "P0" | "P1" | "P2" | "P3";

  targetElements: string[];

  actualElements: string[];

  affectedPackages: string[];

  affectedSpecifications: string[];

  description: string;

  rootCause?: string;

  impact: string[];

  evidenceIds: string[];

  resolutionStrategy:
    | "remediate"
    | "refactor"
    | "replace"
    | "migrate"
    | "redesign"
    | "accept-deviation"
    | "defer"
    | "reject-target"
    | "not-applicable";

  owner?: string;

  workPackageIds: string[];

  status: string;
}
```

### 8.2 差异状态

```typescript
type ArchitectureGapStatus =
  | "identified"
  | "analyzing"
  | "approved"
  | "planned"
  | "in-progress"
  | "resolved"
  | "verified"
  | "accepted"
  | "deferred"
  | "rejected";
```

### 8.3 Gap 关闭条件

Gap 不能因为代码已经修改就自动关闭。

必须满足：

1. 原始差异得到处理。
2. 相关契约符合要求。
3. 相关测试通过。
4. 证据已经归档。
5. 相关规范已经同步。
6. 验收责任人批准。

---

## 9. 目标架构差异分析方法

### 9.1 分析流程

```text
Collect Architecture Evidence
          |
          v
Build Current Architecture Model
          |
          v
Load Target Architecture Baseline
          |
          v
Map Target to Actual
          |
          v
Detect Architecture Gaps
          |
          v
Classify and Assess Impact
          |
          v
Prioritize Gaps
          |
          v
Create Migration Work Packages
          |
          v
Verify and Update Baseline
```

### 9.2 静态架构分析

应检查：

- Package Dependencies。
- Module Dependencies。
- Import Graph。
- Export Graph。
- Type Dependencies。
- Circular Dependencies。
- Forbidden Dependencies。
- Public API Leakage。
- Unused Modules。
- Duplicate Implementations。

### 9.3 动态架构分析

应检查：

- Runtime Initialization。
- Runtime State Transition。
- Pipeline Execution。
- Renderer Selection。
- Worker Dispatch。
- Resource Creation。
- Resource Disposal。
- Error Propagation。
- Recovery Behavior。

### 9.4 运行时证据

对于无法通过静态代码判断的能力，必须通过运行时测试、诊断记录或集成验证确认。

例如：

- Worker 是否真正执行任务。
- OffscreenCanvas 是否在 Worker 中初始化成功。
- WebGPU 是否成功创建 Device 和 Pipeline。
- Context Lost 后是否能够恢复。
- Renderer Selector 是否真正执行后端回退。

### 9.5 不能仅凭静态结构确认的能力

以下能力不得只根据代码声明判断：

- 性能达标。
- 长时间运行稳定。
- GPU 资源释放正确。
- 多后端输出一致。
- Worker 故障恢复有效。
- 浏览器兼容性完整。
- 正式发布可用。

---

## 10. 架构基线版本治理

### 10.1 基线版本

架构基线必须有独立版本：

```typescript
interface ArchitectureBaseline {
  id: string;

  version: string;

  type:
    | "target"
    | "current"
    | "accepted"
    | "historical";

  createdAt: string;

  repositoryCommit?: string;

  specificationVersions: Record<string, string>;

  packageVersions: Record<string, string>;

  architectureElements: string[];

  evidenceIds: string[];

  predecessorBaselineId?: string;

  status: "draft" | "review" | "approved" | "superseded";
}
```

### 10.2 基线更新

更新基线必须：

1. 记录原基线。
2. 说明变更范围。
3. 记录新增和移除元素。
4. 重新执行差异分析。
5. 更新 ADR。
6. 更新相关规范。
7. 生成新的基线版本。

### 10.3 基线不可覆盖

已批准的历史基线不可直接覆盖。

新基线必须与旧基线建立版本关系。

### 10.4 基线冻结

以下情况可以建立冻结基线：

- 正式版本发布。
- 重大架构迁移完成。
- 项目阶段验收。
- 长期维护分支建立。

冻结不意味着架构永远不能变化，而是后续变化必须走正式决策和变更流程。

---

## 11. 与 GAQ 规范体系的映射

### 11.1 规范盘点矩阵

| 规范系列 | 目标架构对象 | 主要现状检查 |
|---|---|---|
| GAQ-00 | 总体架构 | 目标和原则是否落实 |
| GAQ-01 | Runtime | 生命周期和执行协调 |
| GAQ-02 | 六层语义 | 领域模型和执行边界 |
| GAQ-03 | Scene/Render Graph | 场景和图执行 |
| GAQ-04 | Renderer | 后端契约和一致性 |
| GAQ-05 | Worker | 任务、协议和并发 |
| GAQ-06 | Performance/Resource | 性能预算和资源治理 |
| GAQ-07 | Extension | Preset/Plugin/Extension |
| GAQ-08 | Adapter | 框架集成和生命周期 |
| GAQ-09 | Testing | 测试覆盖和证据 |
| GAQ-10 | Engineering | Package、Build、Release |
| GAQ-11 | Visual Quality | 视觉评价能力 |
| GAQ-12 | Delivery Governance | 实施和最终验收 |

### 11.2 重点架构贯通检查

必须建立以下端到端映射：

**语义执行链**

`Public API → Runtime → Semantic Pipeline → 六层语义 → Scene`

**渲染执行链**

`Scene → Render Graph → Renderer Selector → Renderer → Output`

**并行执行链**

`Runtime → Task Scheduler → Worker Pool → Worker → Task Result`

**资源管理链**

`Resource Request → Resource Manager → Resource Handle → Owner → Release`

**质量评价链**

`Scene Snapshot → Evaluation Profile → Evaluators → Findings → Recommendations → New Snapshot`

**产品交付链**

`Source → Build → Package → Tarball → Consumer Test → Release`

### 11.3 架构链路完整性

每条链路必须识别：

- 起点。
- 终点。
- 中间节点。
- 模块责任。
- 接口契约。
- 错误传播。
- 生命周期。
- 验证证据。

链路存在断点时，必须创建 Architecture Gap。

---

## 12. 自动化架构盘点工具

### 12.1 工具能力

建议逐步建立：

- Repository Scanner。
- Package Analyzer。
- Import Graph Analyzer。
- Export Graph Analyzer。
- Dependency Graph Analyzer。
- Type Surface Analyzer。
- Public API Extractor。
- Architecture Rule Checker。
- Test Coverage Collector。
- Runtime Evidence Collector。
- Architecture Mapper。
- Gap Detector。
- Baseline Diff Generator。

### 12.2 自动化与人工审查边界

适合自动化：

- 目录和文件清单。
- Package 依赖。
- Import/Export 关系。
- 循环依赖。
- 公共导出清单。
- 测试结果采集。
- 构建产物清单。
- 规范编号引用。

必须结合人工判断：

- 领域边界是否合理。
- 模块职责是否清晰。
- 架构是否真正贯通。
- 实现是否满足业务语义。
- 技术方案是否具有长期合理性。
- 视觉质量是否达到艺术目标。

自动化分析结果不得未经审查就成为架构事实。

---

## 13. 架构现状报告

### 13.1 报告组成

最终架构现状报告包含：

1. 产品和 Repository 基本信息。
2. 目标架构基线。
3. 当前实际架构。
4. 模块和 Package 清单。
5. 依赖关系图。
6. 核心执行链路。
7. 公共 API 清单。
8. 领域模型映射。
9. Renderer 能力矩阵。
10. Worker 能力矩阵。
11. 资源所有权模型。
12. 测试和验证证据。
13. 架构差异清单。
14. 技术债务。
15. 迁移建议。
16. 风险与限制。
17. 当前架构成熟度评价。

### 13.2 差异报告

每项差异必须说明：

- Gap ID。
- 目标要求。
- 当前实现。
- 差异描述。
- 证据。
- 严重性。
- 优先级。
- 影响范围。
- 处理建议。
- 迁移成本。
- 验收条件。

### 13.3 架构成熟度

成熟度可采用以下等级：

| 等级 | 名称 | 说明 |
|---|---|---|
| A0 | Unknown | 当前架构不清楚 |
| A1 | Documented | 已建立架构描述 |
| A2 | Mapped | 已完成目标与现状映射 |
| A3 | Conforming | 主要架构要求得到落实 |
| A4 | Verified | 关键架构链路经过验证 |
| A5 | Governed | 架构演进具有持续治理机制 |

成熟度必须依据证据确定，不得按项目阶段自动赋值。

---

## 14. 验收标准

使用 `ABM`（Architecture Baseline and Mapping）作为验收编号前缀。

| 编号范围 | 验收主题 |
|---|---|
| ABM-001～005 | 架构基线定义 |
| ABM-006～010 | 现状采集与证据 |
| ABM-011～015 | 目标与实际映射 |
| ABM-016～020 | 差异分类 |
| ABM-021～025 | 差异影响评估 |
| ABM-026～030 | 基线版本治理 |
| ABM-031～035 | GAQ 架构贯通检查 |
| ABM-036～040 | 自动化和报告 |

### 14.1 必须满足的验收条件

- ABM-001：目标、当前、已验收和历史架构基线必须区分。
- ABM-002：目标架构必须有正式规范来源。
- ABM-003：实际架构必须基于真实工程证据。
- ABM-004：已验收架构必须具有测试和验收证据。
- ABM-005：历史基线不得被无记录覆盖。
- ABM-006：Repository 和 Package 必须能够盘点。
- ABM-007：模块依赖必须能够追踪。
- ABM-008：公共导出必须能够识别。
- ABM-009：架构证据必须包含版本和环境信息。
- ABM-010：证据过期时必须重新评估。
- ABM-011：目标架构元素必须能够关联实际实现。
- ABM-012：映射必须支持一对多和多对多关系。
- ABM-013：替代实现必须说明等价性。
- ABM-014：缺少证据必须标记 Unverified。
- ABM-015：映射结果必须能够追踪到差异。
- ABM-016：差异必须具有统一分类。
- ABM-017：差异必须具有严重性。
- ABM-018：差异必须具有处理优先级。
- ABM-019：差异必须记录影响范围。
- ABM-020：核心语义和安全问题不得被低估。
- ABM-021：差异必须评估架构和功能影响。
- ABM-022：差异必须评估兼容性影响。
- ABM-023：差异必须评估迁移成本。
- ABM-024：差异必须明确处理策略。
- ABM-025：差异必须关联责任人和验收条件。
- ABM-026：基线必须具有版本。
- ABM-027：基线更新必须记录变更范围。
- ABM-028：基线之间必须存在可追溯关系。
- ABM-029：基线冻结必须有批准记录。
- ABM-030：基线变更必须触发差异重新分析。
- ABM-031：六层语义必须映射到真实执行链。
- ABM-032：Runtime、Scene 和 Render Graph 必须完成贯通检查。
- ABM-033：Renderer 选择和执行必须有运行证据。
- ABM-034：Worker 任务执行必须有运行证据。
- ABM-035：产品交付链路必须能够追踪。
- ABM-036：自动化分析结果必须保留来源。
- ABM-037：架构报告必须包含差异清单。
- ABM-038：架构报告必须包含证据索引。
- ABM-039：成熟度评价必须基于实际证据。
- ABM-040：最终报告必须能够支持迁移规划。

---

## 15. 实施计划

### Phase A：目标架构基线整理

交付：

- Target Architecture Baseline。
- GAQ Requirement Index。
- Architecture Element Registry。
- Architecture Dependency Model。

### Phase B：当前架构采集

交付：

- Repository Inventory。
- Package Inventory。
- Module Inventory。
- Dependency Graph。
- Public API Inventory。
- Evidence Registry。

### Phase C：目标与现状映射

交付：

- Architecture Mapping Matrix。
- Semantic Layer Mapping。
- Runtime Integration Mapping。
- Renderer Mapping。
- Worker Mapping。
- Engineering Mapping。

### Phase D：差异分析

交付：

- Architecture Gap Register。
- Gap Severity Assessment。
- Dependency Impact Report。
- Compatibility Impact Report。
- Technical Debt Mapping。

### Phase E：迁移规划

交付：

- Gap Resolution Plan。
- Migration Work Packages。
- Priority Matrix。
- Baseline Update Plan。
- Acceptance Criteria。

---

## 16. 禁止事项

1. 禁止根据规范文档推断实际实现状态。
2. 禁止根据目录名称推断模块职责。
3. 禁止根据接口声明推断运行时能力。
4. 禁止将静态分析结果直接当作完整架构事实。
5. 禁止目标架构与实际架构混为一谈。
6. 禁止未记录证据的差异结论。
7. 禁止通过修改目标基线掩盖实现偏差。
8. 禁止在没有迁移分析时直接删除旧模块。
9. 禁止重复建设尚未盘点的已有能力。
10. 禁止在历史基线中直接覆盖架构状态。
11. 禁止以架构成熟度评分替代质量门禁。
12. 禁止未经批准地将核心能力标记为 Not Applicable。

---

## 17. 架构决策记录 ADR

### ADR-ABM-001：建立目标与实际架构双基线

**决策：** 目标架构和当前实际架构分别管理。

### ADR-ABM-002：架构映射必须有证据

**决策：** 所有重要映射必须关联真实实现和验证证据。

### ADR-ABM-003：差异必须进入正式登记

**决策：** 目标与现状之间的差异必须形成 Architecture Gap。

### ADR-ABM-004：历史架构基线不可覆盖

**决策：** 基线通过版本演进，不直接修改历史记录。

### ADR-ABM-005：架构成熟度采用证据驱动模型

**决策：** 架构成熟度不能仅依据设计完整度评价。

### ADR-ABM-006：架构差异必须进入实施治理

**决策：** 已批准的差异必须转化为 Work Package 或正式偏差记录。

### ADR-ABM-007：静态分析与动态验证分离

**决策：** 代码结构分析不能替代运行时行为验证。

### ADR-ABM-008：差异分析是持续活动

**决策：** 架构差异分析应在重大变更、迁移和发布节点重复执行。

---

## 18. 本规范冻结建议

建议冻结以下决策：

1. 建立目标、当前、已验收和历史四类架构基线。
2. 目标架构以批准的 GAQ 规范为主要依据。
3. 当前架构必须基于实际代码和运行证据。
4. 规范要求与实际实现必须建立映射。
5. 架构差异必须统一登记和分级。
6. 关键差异必须转化为正式迁移任务。
7. 架构基线采用版本化管理。
8. 静态分析与运行时验证必须分开。
9. 架构成熟度必须由证据支持。
10. 架构差异分析必须持续执行。

**当前状态：Proposed。**

本规范定义架构盘点和差异分析方法，不代表已经完成对实际 Repository 的重新扫描，也不代表所有架构差异已经识别。

---

## 19. GAQ-13 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-13-01 | 架构决策治理体系与决策生命周期规范 | 已生成 |
| GAQ-13-02 | 架构基线盘点、现状映射与目标架构差异分析规范 | 已生成 |
| GAQ-13-03 | 架构决策冲突检测与跨规范一致性治理规范 | 待生成 |
| GAQ-13-04 | 公共 API 兼容性与契约演进规范 | 待生成 |
| GAQ-13-05 | 领域模型演进与兼容迁移规范 | 待生成 |
| GAQ-13-06 | Runtime 与 Renderer 架构迁移规范 | 待生成 |
| GAQ-13-07 | 数据模型、序列化与持久化迁移规范 | 待生成 |
| GAQ-13-08 | 弃用、移除与兼容层治理规范 | 待生成 |
| GAQ-13-09 | 版本化迁移与发布治理规范 | 待生成 |
| GAQ-13-10 | 架构演进审计与长期治理规范 | 待生成 |

**下一篇：GAQ-13-03《架构决策冲突检测与跨规范一致性治理规范》。**