# GAQ-12-01：分阶段实施总体规划与工程交付治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-12-01 |
| 规范名称 | 分阶段实施总体规划与工程交付治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-12 分阶段实施与验收 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Implementation Governance / Delivery Planning |
| 前置规范 | GAQ-00 ～ GAQ-11 |

---

## 1. 目的与范围

### 1.1 目的

本规范建立 Generative Geometric Art Engine 从现有代码基础到目标产品架构的总体实施规划。

前序 GAQ-00～GAQ-11 已经定义了：

- 总体架构与治理原则。
- Runtime 和 Semantic Pipeline。
- 六层语义执行体系。
- Scene Model 与 Render Graph。
- Canvas2D、WebGL、WebGPU Renderer。
- Worker 与并行计算。
- 性能、资源与质量控制。
- Preset、Plugin 与 Extension。
- React、Vue、Web Component Adapter。
- 测试、质量保证和视觉回归。
- 工程构建、发布和 NPM 交付。
- 视觉质量评价与基准验证。

本规范将这些规范转换为：

1. 可实施的工程阶段。
2. 明确的阶段目标。
3. 可管理的工作包。
4. 有向依赖关系。
5. 阶段交付物。
6. 验收条件。
7. 风险与回退策略。
8. 发布准备条件。

### 1.2 核心目标

实施计划必须同时满足：

- 架构正确性。
- 语义完整性。
- 工程可执行性。
- 质量可验证性。
- 产品可交付性。
- 迭代可控性。

不能以完成代码数量或模块数量作为主要进度指标。

### 1.3 适用范围

本规范适用于：

- 核心引擎重构。
- 六层语义体系集成。
- Runtime 实现。
- Scene 与 Render Graph 实现。
- Renderer 后端实现。
- Worker 系统建设。
- 性能和资源治理。
- 扩展体系建设。
- Framework Adapter 实现。
- 测试与质量体系落地。
- NPM 产品化和正式发布。

### 1.4 非目标

本规范不直接规定：

- 每个类的具体实现代码。
- 所有模块必须由同一开发人员完成。
- 每个阶段必须使用固定日历周期。
- 所有目标能力必须在第一个正式版本中实现。
- 所有 Renderer 必须同时达到相同性能。
- 视觉评价系统必须在核心引擎首次发布前完整上线。

---

## 2. 实施治理原则

### 2.1 架构先行，增量交付

实施必须遵循：

```text
Architecture
    ↓
Domain Contracts
    ↓
Core Runtime
    ↓
Rendering Execution
    ↓
Platform Capabilities
    ↓
Quality Verification
    ↓
Product Delivery
```

不允许通过先实现大量互相独立的模块，再尝试拼接成完整架构的方式推进。

### 2.2 垂直贯通优先于横向堆积

优先建立完整的端到端执行链：

```text
User Configuration
    ↓
Semantic Layers
    ↓
Semantic Pipeline
    ↓
Scene Snapshot
    ↓
Render Graph
    ↓
Renderer
    ↓
Visual Output
```

只有端到端链路稳定后，才扩展高级能力。

### 2.3 关键能力优先级

实施优先级：

1. 正确性。
2. 语义一致性。
3. 生命周期和资源安全。
4. 可测试性。
5. 可观测性。
6. 性能。
7. 扩展性。
8. 产品体验。

性能优化不能掩盖架构错误。

### 2.4 质量门禁优先

每个阶段必须有可验证的完成条件。

禁止：

- 仅根据代码提交量判断阶段完成。
- 将接口占位视为功能完成。
- 将 Mock 结果视为真实执行结果。
- 将构建成功视为产品质量合格。
- 将单一 Renderer 的成功视为跨 Renderer 一致性通过。
- 将未执行测试标记为 Passed。

### 2.5 保留原有有效能力

重构应首先识别已有代码中可复用的领域模型、数学算法、视觉表达能力和公共 API。

不得以重写为目的进行无依据的全面替换。

---

## 3. 实施对象与交付层级

### 3.1 六级实施对象

| 层级 | 对象 | 主要内容 |
|---|---|---|
| L1 | Product | 产品定位、Package、交付范围 |
| L2 | Architecture | 模块边界、依赖和执行模型 |
| L3 | Domain | 六层语义、Scene、资源模型 |
| L4 | Runtime | Pipeline、调度、生命周期 |
| L5 | Platform | Renderer、Worker、Adapter |
| L6 | Quality | 测试、诊断、性能、发布 |

### 3.2 工作包层级

采用：

```text
Program
  └── Phase
       └── Workstream
            └── Work Package
                 └── Implementation Task
                      └── Verification Evidence
```

每个实施任务必须关联：

- Work Package ID。
- 规范编号。
- 责任模块。
- 前置依赖。
- 实施内容。
- 交付物。
- 测试要求。
- 验收标准。
- 风险。
- 当前状态。

### 3.3 工作包状态

```ts
type WorkPackageStatus =
  | "planned"
  | "ready"
  | "in-progress"
  | "blocked"
  | "implemented"
  | "verified"
  | "accepted"
  | "deferred"
  | "cancelled";
```

状态含义：

- Planned：已规划。
- Ready：依赖和条件已满足。
- In Progress：正在实施。
- Blocked：存在阻塞。
- Implemented：代码或配置已经完成。
- Verified：已完成规定验证。
- Accepted：通过阶段验收。
- Deferred：经批准延后。
- Cancelled：经批准取消。

`Implemented`、`Verified` 和 `Accepted` 必须严格区分。

---

## 4. 总体阶段规划

### 4.1 阶段划分

建议划分为九个实施阶段：

<box border radius="lg" gap={3} padding={3}>
  <title size="lg">总体实施路线</title>
  <list connector="solid" marker="number" gap={3}>
    <list-item>
      **M0 — 工程基线与现状治理**

      仓库审计、模块边界、构建基线、API 盘点和风险清理。
    </list-item>
    <list-item>
      **M1 — Core Runtime 与语义贯通**

      六层语义、Semantic Pipeline、Runtime、Scene Snapshot。
    </list-item>
    <list-item>
      **M2 — Scene 与 Render Graph**

      Scene Model、依赖失效、Render Graph 编译和执行。
    </list-item>
    <list-item>
      **M3 — Renderer 与输出一致性**

      Canvas2D、WebGL、WebGPU、Capability、Selector 和输出契约。
    </list-item>
    <list-item>
      **M4 — Worker 与资源治理**

      Task Scheduler、Worker Pool、OffscreenCanvas、资源生命周期。
    </list-item>
    <list-item>
      **M5 — 性能与质量控制**

      Profiling、缓存、性能预算、自适应质量和压力验证。
    </list-item>
    <list-item>
      **M6 — 扩展体系与框架适配**

      Preset、Plugin、Extension、React、Vue、Web Component。
    </list-item>
    <list-item>
      **M7 — 测试体系与视觉质量验证**

      自动化测试、视觉回归、基准集、专家评审。
    </list-item>
    <list-item>
      **M8 — 产品化与正式发布**

      工程治理、文档、CI/CD、NPM Tarball、发布和维护。
    </list-item>
  </list>
</box>

### 4.2 阶段之间的关系

上述阶段表示主要交付顺序，不表示所有工作只能串行进行。

例如：

- M0 中可以提前搭建测试基础设施。
- M1 中可以并行整理 Renderer Contract。
- M2 中可以提前进行 Canvas2D 的验证性实现。
- M3 与 M4 可以在接口稳定后局部并行。
- M7 的测试体系必须从 M0 开始逐步建立，而不是等到 M7 才开始测试。

### 4.3 阶段成熟度

每个阶段采用以下成熟度：

| 等级 | 含义 |
|---|---|
| A0 | 未开始 |
| A1 | 架构与设计完成 |
| A2 | 基础实现完成 |
| A3 | 核心功能验证通过 |
| A4 | 集成与回归验证通过 |
| A5 | 阶段验收完成 |

只有达到 A5，才能将阶段标记为 Accepted。

---

## 5. M0：工程基线与现状治理

### 5.1 阶段目标

明确现有代码真实状态，建立可持续演进的工程基线。

### 5.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M0-01 | Repository 与目录审计 | GAQ-10-01 |
| M0-02 | 现有模块和依赖关系盘点 | GAQ-10-02 |
| M0-03 | 现有 API 和导出盘点 | GAQ-10-05 |
| M0-04 | TypeScript 配置治理 | GAQ-10-04 |
| M0-05 | 构建系统基线 | GAQ-10-03 |
| M0-06 | 单元测试和 CI 基线 | GAQ-09-01 |
| M0-07 | 现有能力与缺口映射 | GAQ-00-01 |
| M0-08 | 重构风险和兼容性策略 | GAQ-13 |

### 5.3 主要交付物

- Repository Audit Report。
- Module Inventory。
- Dependency Graph。
- Public API Inventory。
- Existing Capability Matrix。
- Technical Debt Register。
- Build Baseline。
- Test Baseline。
- Migration Backlog。
- Initial ADR Set。

### 5.4 阶段验收

- 能够说明现有代码每个主要模块的职责。
- 能够定位公共 API 的实际实现。
- 能够区分已实现、部分实现、占位和未实现能力。
- 能够构建当前工程。
- 能够运行现有测试。
- 能够识别主要架构风险。
- 具备后续重构所需的基线证据。

---

## 6. M1：Core Runtime 与语义贯通

### 6.1 阶段目标

建立真正以 Runtime 为执行协调中心的核心引擎。

重点解决初始质量评估中发现的六层语义与 Runtime 未充分贯通问题。

### 6.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M1-01 | Core Domain Contract | GAQ-02 |
| M1-02 | Geometry Layer | GAQ-02-01 |
| M1-03 | Pattern Layer | GAQ-02-02 |
| M1-04 | Layout Layer | GAQ-02-03 |
| M1-05 | Motion Layer | GAQ-02-04 |
| M1-06 | Color Layer | GAQ-02-05 |
| M1-07 | Material Layer | GAQ-02-06 |
| M1-08 | Semantic Pipeline | GAQ-01-02 |
| M1-09 | Runtime Lifecycle | GAQ-01-03 |
| M1-10 | Runtime Configuration | GAQ-01-04 |
| M1-11 | Runtime Event 与错误治理 | GAQ-01-05 |
| M1-12 | Runtime Public API | GAQ-01-06 |
| M1-13 | Runtime 与六层集成 | GAQ-01-07 |

### 6.3 关键实施要求

必须建立真实的数据流：

```text
Input Configuration
    ↓
Geometry
    ↓
Pattern
    ↓
Layout
    ↓
Motion
    ↓
Color
    ↓
Material
    ↓
Semantic Output
```

具体执行依赖必须由 Pipeline DAG 定义，不能仅以固定数组顺序代表完整执行模型。

必须支持：

- Stage Contract。
- Stage Result。
- Dependency Tracking。
- Full Execution。
- Incremental Execution。
- Targeted Execution。
- Cancellation。
- Error Propagation。
- Deterministic Execution。
- Execution Trace。

### 6.4 阶段交付物

- Core Domain Model。
- Semantic Layer Contracts。
- Semantic Pipeline。
- Runtime。
- Runtime Lifecycle Controller。
- Runtime Configuration Manager。
- Runtime Event System。
- Runtime Diagnostics。
- Core API。
- Layer Contract Tests。
- Pipeline Integration Tests。

### 6.5 阶段验收

至少完成一个从用户配置到六层语义输出的真实端到端案例。

不能仅通过单层单元测试证明 M1 完成。

---

## 7. M2：Scene 与 Render Graph

### 7.1 阶段目标

建立 Scene Model 与 Render Graph 的清晰边界，完成从语义输出到渲染执行计划的转换。

### 7.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M2-01 | Scene Model | GAQ-03-01 |
| M2-02 | Scene Graph | GAQ-03-02 |
| M2-03 | Snapshot 与 Transaction | GAQ-03-03 |
| M2-04 | Transform 与 Bounds | GAQ-03-04 |
| M2-05 | ChangeSet 与 Invalidation | GAQ-03-05 |
| M2-06 | Render Graph 定义 | GAQ-03-06 |
| M2-07 | Render Graph Compiler | GAQ-03-06 |
| M2-08 | Render Graph Executor | GAQ-03-06 |

### 7.3 关键实施要求

Scene Model 负责表达作品结构和语义状态。

Render Graph 负责表达渲染执行依赖和资源读写关系。

两者必须通过明确的编译边界连接：

```text
Scene Snapshot
    ↓
Scene Analysis
    ↓
Render Graph Compilation
    ↓
Graph Validation
    ↓
Render Execution Plan
    ↓
Renderer Executor
```

Scene 不得直接持有特定 Renderer 的绘制命令。

### 7.4 阶段交付物

- Scene Model。
- Scene Graph。
- Scene Snapshot。
- Scene Transaction。
- Scene Differ。
- Dependency Graph。
- Invalidation Planner。
- Transform System。
- Bounds System。
- Render Graph。
- Render Graph Compiler。
- Render Graph Executor。
- Scene 与 Graph 集成测试。

### 7.5 阶段验收

- Scene Snapshot 不可变。
- Transaction 具备原子提交和回滚。
- ChangeSet 能正确表达变化。
- 增量失效传播正确。
- Render Graph DAG 合法。
- Resource Hazard 能被识别。
- 同一 Scene 在全量和增量编译下保持语义一致。

---

## 8. M3：Renderer 与输出一致性

### 8.1 阶段目标

建立可替换的 Renderer Backend，消除 Runtime 与具体渲染后端之间的直接耦合。

### 8.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M3-01 | Renderer Contract | GAQ-04-01 |
| M3-02 | Canvas2D Renderer | GAQ-04-02 |
| M3-03 | WebGL Renderer | GAQ-04-03 |
| M3-04 | WebGPU Renderer | GAQ-04-04 |
| M3-05 | Renderer Selector | GAQ-04-05 |
| M3-06 | Capability Negotiation | GAQ-04-06 |
| M3-07 | Resource Lifecycle | GAQ-04-07 |
| M3-08 | Execution Scheduler | GAQ-04-08 |
| M3-09 | Output 与 Color Space | GAQ-04-09 |
| M3-10 | Diagnostics 与 Profiling | GAQ-04-10 |
| M3-11 | Renderer Conformance | GAQ-04-11 |

### 8.3 实施策略

建议优先顺序：

1. Canvas2D：建立最小可靠输出链。
2. WebGL：验证 GPU Renderer 抽象和成熟兼容路径。
3. WebGPU：建立现代 GPU 后端及 Compute 扩展能力。

该顺序是实施建议，不代表性能等级或产品能力等级。

### 8.4 阶段交付物

- Renderer Contract。
- Renderer Registry。
- Renderer Manager。
- Renderer Selector。
- Capability System。
- Canvas2D Backend。
- WebGL Backend。
- WebGPU Backend。
- Frame Scheduler。
- Output Surface。
- Color Management。
- Renderer Diagnostics。
- Cross-renderer Conformance Suite。

### 8.5 阶段验收

- Renderer 可独立初始化和销毁。
- Runtime 不直接依赖具体后端。
- Selector 可以根据能力和偏好选择后端。
- Strict 模式不发生隐式回退。
- Renderer 切换能够正确管理资源。
- Context Lost 与 Device Lost 有明确恢复行为。
- 三种后端遵守共同的语义和输出契约。

---

## 9. M4：Worker 与资源治理

### 9.1 阶段目标

将昂贵计算和适合并行化的任务从主线程中分离，同时确保资源所有权和执行结果的一致性。

### 9.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M4-01 | Worker Execution Architecture | GAQ-05-01 |
| M4-02 | Message Protocol | GAQ-05-02 |
| M4-03 | Worker Pool 与 Scheduler | GAQ-05-03 |
| M4-04 | Cancellation 与 Recovery | GAQ-05-04 |
| M4-05 | Pipeline Worker Integration | GAQ-05-05 |
| M4-06 | OffscreenCanvas Integration | GAQ-05-06 |
| M4-07 | Resource Transfer Governance | GAQ-05-07 |
| M4-08 | Resource Lifecycle | GAQ-06-05 |

### 9.3 关键实施要求

必须区分：

- Worker Task。
- Worker Instance。
- Worker Pool。
- Render Worker。
- Compute Worker。
- Transferable Resource。
- Shared Resource。
- GPU Resource。

Transferable 对象的所有权转移必须显式管理。

不得将 Worker 当作自动提升性能的机制。

### 9.4 阶段交付物

- Worker Runtime。
- Task Model。
- Task Scheduler。
- Worker Pool。
- Message Protocol。
- Serialization。
- Transferable Resource Manager。
- Cancellation。
- Timeout。
- Retry。
- Recovery。
- OffscreenCanvas Integration。
- Worker Diagnostics。

### 9.5 阶段验收

- Worker 故障不污染 Runtime 状态。
- 任务取消和超时具有明确语义。
- Worker 崩溃后可以执行既定恢复策略。
- 资源转移和释放不存在未管理所有权。
- 主线程与 Worker 计算结果满足规定的一致性等级。
- OffscreenCanvas 不可用时具有明确回退路径。

---

## 10. M5：性能与质量控制

### 10.1 阶段目标

建立可测量、可解释、可持续优化的性能治理体系。

### 10.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M5-01 | Performance Budget | GAQ-06-01 |
| M5-02 | Metrics 与 Profiling | GAQ-06-02 |
| M5-03 | CPU Optimization | GAQ-06-03 |
| M5-04 | GPU Optimization | GAQ-06-04 |
| M5-05 | Memory 与 Cache | GAQ-06-05 |
| M5-06 | Adaptive Quality | GAQ-06-06 |

### 10.3 实施要求

必须建立固定的性能基准场景：

- Small Scene。
- Medium Scene。
- Large Scene。
- High Geometry Complexity。
- High Pattern Density。
- High Material Complexity。
- High Motion Complexity。
- Multi-layer Composition。
- Worker Intensive。
- GPU Intensive。

### 10.4 阶段交付物

- Performance Metrics。
- Performance Budget。
- Benchmark Runner。
- CPU Profiling。
- GPU Profiling。
- Memory Diagnostics。
- Resource Cache。
- Adaptive Quality Controller。
- Performance Regression Report。

### 10.5 阶段验收

- 性能指标能够采集。
- 关键场景具有基准数据。
- 性能预算可以配置。
- 性能退化能够被检测。
- 缓存策略有失效规则。
- 资源回收有可观察证据。
- 自适应质量不会破坏用户锁定语义。

---

## 11. M6：扩展体系与框架适配

### 11.1 阶段目标

建立稳定的产品扩展机制和主流前端框架集成能力。

### 11.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M6-01 | Extension Architecture | GAQ-07-01 |
| M6-02 | Preset Schema | GAQ-07-02 |
| M6-03 | Plugin API | GAQ-07-03 |
| M6-04 | Plugin Lifecycle | GAQ-07-04 |
| M6-05 | Plugin Security | GAQ-07-05 |
| M6-06 | React Adapter | GAQ-08-02 |
| M6-07 | Vue Adapter | GAQ-08-03 |
| M6-08 | Web Component Adapter | GAQ-08-04 |
| M6-09 | Adapter Lifecycle | GAQ-08-05 |
| M6-10 | Adapter State Bridge | GAQ-08-06 |
| M6-11 | SSR Compatibility | GAQ-08-07 |
| M6-12 | Host Size Adaptation | GAQ-08-08 |
| M6-13 | Adapter Performance | GAQ-08-09 |

### 11.3 实施要求

Core 必须保持框架无关。

建议包结构：

```text
packages/
├── core/
├── react/
├── vue/
└── elements/
```

框架适配器不得复制 Core Runtime 或重新实现 Scene Model。

### 11.4 阶段交付物

- Extension API。
- Preset Registry。
- Plugin Registry。
- Plugin Lifecycle Manager。
- Extension Diagnostics。
- React Adapter。
- Vue Adapter。
- Web Component Adapter。
- Adapter Lifecycle Controller。
- State Bridge。
- SSR Compatibility Layer。
- Framework Integration Examples。

### 11.5 阶段验收

- Core 可独立使用。
- Adapter 可以独立安装。
- Adapter 不改变核心语义。
- 生命周期清理正确。
- SSR 导入安全。
- 框架状态订阅稳定。
- Extension API 有明确版本治理。

---

## 12. M7：测试体系与视觉质量验证

### 12.1 阶段目标

建立覆盖功能、语义、渲染、性能、可靠性和视觉感知的质量证据体系。

### 12.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M7-01 | 测试治理基线 | GAQ-09-01 |
| M7-02 | Domain Unit Tests | GAQ-09-02 |
| M7-03 | Pipeline Integration Tests | GAQ-09-03 |
| M7-04 | Scene Transaction Tests | GAQ-09-04 |
| M7-05 | Renderer Conformance Tests | GAQ-09-05 |
| M7-06 | Worker Concurrency Tests | GAQ-09-06 |
| M7-07 | Visual Regression | GAQ-09-07 |
| M7-08 | Performance Benchmark | GAQ-09-08 |
| M7-09 | Visual Quality Evaluation | GAQ-11-01 ～ 09 |
| M7-10 | Expert Benchmark | GAQ-11-10 |

### 12.3 关键实施要求

测试体系必须覆盖：

- Unit Test。
- Contract Test。
- Integration Test。
- System Test。
- Visual Regression。
- Performance Test。
- Stress Test。
- Reliability Test。
- Cross-browser Test。
- Cross-renderer Test。
- Benchmark Validation。

### 12.4 阶段交付物

- Test Platform。
- Fixture Registry。
- Golden Image Store。
- Visual Comparator。
- Performance Benchmark Suite。
- Quality Evidence Store。
- Visual Evaluation Engine。
- Expert Review Protocol。
- Benchmark Dataset。
- Validation Report。

### 12.5 阶段验收

- 核心领域不变量可自动验证。
- Semantic Pipeline 全链路测试通过。
- Scene 和 Render Graph 测试通过。
- Renderer Conformance 有可追溯报告。
- Worker 并发与故障测试完成。
- 视觉回归机制有效。
- 性能基准可以复现。
- 视觉评价模型具有独立验证证据。

视觉质量评价平台可以采用分阶段交付，不应成为核心引擎首个可运行版本的强制前置条件。

---

## 13. M8：产品化与正式发布

### 13.1 阶段目标

将经过验证的引擎转化为可安装、可使用、可维护的正式 NPM 产品。

### 13.2 工作包

| 工作包 | 内容 | 规范关联 |
|---|---|---|
| M8-01 | Product Engineering | GAQ-10-01 |
| M8-02 | Monorepo 与 Package | GAQ-10-02 |
| M8-03 | Build System | GAQ-10-03 |
| M8-04 | Type System | GAQ-10-04 |
| M8-05 | Public API | GAQ-10-05 |
| M8-06 | Supply Chain Security | GAQ-10-06 |
| M8-07 | Documentation | GAQ-10-07 |
| M8-08 | CI/CD | GAQ-10-08 |
| M8-09 | Version & Release | GAQ-10-09 |
| M8-10 | NPM Delivery | GAQ-10-10 |

### 13.3 产品交付包

官方 Package：

- `@regalpine/generative-art`
- `@regalpine/generative-art-react`
- `@regalpine/generative-art-vue`
- `@regalpine/generative-art-elements`

### 13.4 阶段交付物

- Monorepo。
- Package Metadata。
- Build Artifacts。
- Type Declarations。
- Public API Documentation。
- Developer Documentation。
- Examples。
- CI/CD Workflows。
- Changelog。
- Release Manifest。
- NPM Tarballs。
- Consumer Test Reports。
- Security and License Reports。

### 13.5 阶段验收

- 官方包可独立安装。
- ESM 导入路径正确。
- 类型声明可被消费者使用。
- Workspace 外部消费测试通过。
- 示例可以独立运行。
- 文档与实际 API 一致。
- Tarball 内容经过审查。
- 发布流程具备回退和故障处理方案。
- 正式发布质量门禁通过。

---

## 14. 阶段依赖与关键路径

### 14.1 依赖关系

```mermaid
flowchart TD
    M0[M0 工程基线]
    M1[M1 Runtime 与语义]
    M2[M2 Scene 与 Render Graph]
    M3[M3 Renderer]
    M4[M4 Worker 与资源]
    M5[M5 性能治理]
    M6[M6 扩展与适配]
    M7[M7 测试与视觉验证]
    M8[M8 产品化发布]

    M0 --> M1
    M1 --> M2
    M2 --> M3
    M3 --> M4
    M4 --> M5
    M3 --> M6
    M1 --> M7
    M2 --> M7
    M3 --> M7
    M4 --> M7
    M5 --> M7
    M6 --> M8
    M7 --> M8
    M5 --> M8
```

### 14.2 关键路径

主要关键路径：

```text
M0
 ↓
M1
 ↓
M2
 ↓
M3
 ↓
M4
 ↓
M5
 ↓
M7
 ↓
M8
```

M6 在 Core API 和 Renderer Contract 稳定后可以与 M4/M5/M7 部分并行推进。

### 14.3 依赖管理规则

- 不允许在前置契约未确定时大规模实现下游模块。
- 不允许通过临时内部接口绕过长期架构边界。
- 依赖变化必须更新实施计划。
- 跨阶段变更必须进行影响分析。
- 被延期的能力必须记录替代方案和风险。

---

## 15. 阶段质量门禁

### 15.1 Gate 定义

| Gate | 名称 | 核心要求 |
|---|---|---|
| G0 | Engineering Baseline | 工程现状可识别 |
| G1 | Core Semantic Gate | 六层语义和 Runtime 贯通 |
| G2 | Scene Graph Gate | Scene 和 Render Graph 正确 |
| G3 | Renderer Gate | 渲染执行和输出契约稳定 |
| G4 | Platform Gate | Worker、资源和适配器稳定 |
| G5 | Performance Gate | 性能和资源达到预算 |
| G6 | Quality Gate | 自动测试与视觉验证通过 |
| G7 | Release Gate | 产品交付条件满足 |

### 15.2 Gate 通过条件

每个 Gate 必须具备：

- Required Deliverables。
- Required Tests。
- Test Execution Evidence。
- Known Defects。
- Accepted Exceptions。
- Architecture Review。
- Security Review（适用时）。
- Approval Record。

### 15.3 缺陷阻断规则

| 缺陷等级 | Gate 策略 |
|---|---|
| Critical | 阻断 |
| High | 原则上阻断 |
| Medium | 根据风险评估 |
| Low | 可纳入后续迭代 |

任何影响核心语义正确性、资源安全或数据完整性的缺陷，不得以普通功能延期处理。

---

## 16. 风险管理

### 16.1 主要风险

| 风险 | 影响 | 应对措施 |
|---|---|---|
| 现有代码与规范差距较大 | 工期和重构范围扩大 | 先完成 M0 审计 |
| Runtime 职责继续膨胀 | 架构耦合 | 明确模块边界 |
| 六层语义边界不清 | 结果不一致 | Contract Test |
| Scene 与 Render Graph 混淆 | 渲染架构失控 | 明确编译边界 |
| 多 Renderer 行为差异 | 跨后端质量下降 | Conformance Test |
| Worker 增加复杂度 | 并发和所有权风险 | 先定义任务模型 |
| GPU 资源泄漏 | 稳定性下降 | Resource Lifecycle |
| 性能优化过早 | 增加复杂度 | 先建立 Benchmark |
| Adapter 重复实现核心逻辑 | 维护成本上升 | Core API 统一 |
| 视觉评价主观偏差 | 错误优化 | 专家与受众双重验证 |
| 规范过度扩展 | 交付延迟 | 控制范围和变更 |

### 16.2 风险处理状态

每项风险必须记录：

- Risk ID。
- Description。
- Probability。
- Impact。
- Severity。
- Mitigation。
- Owner。
- Status。
- Residual Risk。

---

## 17. 变更与范围控制

### 17.1 变更类型

- Architecture Change。
- Contract Change。
- Scope Change。
- Implementation Change。
- Quality Gate Change。
- Release Scope Change。

### 17.2 变更评估

变更必须说明：

1. 为什么需要变更。
2. 影响哪些规范。
3. 影响哪些模块。
4. 是否改变公共 API。
5. 是否影响数据结构。
6. 是否影响已有测试。
7. 是否影响阶段依赖。
8. 是否引入新的风险。
9. 是否需要迁移。
10. 是否需要重新验收。

### 17.3 防止无边界扩展

新需求只有在满足以下条件之一时，才应纳入当前阶段：

- 修复明确缺陷。
- 满足阶段验收。
- 解决关键架构风险。
- 满足正式发布要求。
- 解除关键依赖阻塞。

其他需求进入后续 Backlog，不得自动扩大当前实施范围。

---

## 18. 实施进度与交付报告

### 18.1 阶段进度

进度报告至少包括：

- Phase Status。
- Work Package Status。
- Completed Tasks。
- Blocked Tasks。
- Verification Status。
- Open Defects。
- Risk Status。
- Gate Status。
- Next Milestone。

### 18.2 进度计算

不能仅按任务数量计算总体完成度。

建议综合考虑：

- 工作包权重。
- 关键路径。
- 验收结果。
- 风险状态。
- 验证证据。

尤其不能因为代码已经实现，就将尚未验证的工作包计入完整交付。

### 18.3 交付报告

每阶段应输出：

```text
Phase Delivery Report
├── Phase Scope
├── Architecture Changes
├── Implemented Work Packages
├── Test Results
├── Quality Evidence
├── Known Defects
├── Risk Assessment
├── Deferred Items
├── Gate Decision
└── Next Phase Readiness
```

---

## 19. 总体验收标准

- [ ] 九个阶段具有明确目标和边界。
- [ ] 每个阶段具有可追踪的工作包。
- [ ] 每个工作包关联规范编号。
- [ ] 关键依赖关系已定义。
- [ ] 核心关键路径已识别。
- [ ] 阶段交付物已定义。
- [ ] 阶段质量门禁已定义。
- [ ] Implemented、Verified、Accepted 状态严格区分。
- [ ] 风险管理机制已建立。
- [ ] 变更和范围控制机制已建立。
- [ ] 阶段报告能够追踪质量证据。
- [ ] 发布门禁能够阻止未验证能力进入正式交付。

---

## 20. 架构决策记录（ADR）

### ADR-IMP-001：采用九阶段实施路线

决定：以 M0～M8 作为总体实施规划，允许受控并行，不将其理解为绝对串行开发。

### ADR-IMP-002：先建立工程基线

决定：M0 必须先于大规模重构，避免基于不完整认知进行重写。

### ADR-IMP-003：核心语义贯通优先

决定：Runtime、六层语义和 Semantic Pipeline 是后续能力建设的基础。

### ADR-IMP-004：Scene 与 Render Graph 分离

决定：Scene Model 不直接承担后端渲染执行职责。

### ADR-IMP-005：先建立可靠 Renderer Contract

决定：Canvas2D、WebGL、WebGPU 必须遵循共同契约。

### ADR-IMP-006：Worker 采用受控引入策略

决定：先完成任务模型、协议和资源所有权设计，再扩大 Worker 使用范围。

### ADR-IMP-007：测试从早期阶段开始

决定：测试和质量证据不能推迟到最终阶段。

### ADR-IMP-008：阶段完成必须经过验收

决定：代码实现不等于阶段完成，必须具有测试和质量证据。

---

## 21. 冻结建议

建议将以下内容作为 GAQ-12 系列的总体实施基线：

- 实施阶段：M0～M8。
- 工作包分解：Phase → Workstream → Work Package → Task。
- 关键路径：M0 → M1 → M2 → M3 → M4 → M5 → M7 → M8。
- M6 允许受控并行。
- 阶段成熟度：A0～A5。
- 工作包状态：Planned 至 Accepted。
- Gate：G0～G7。
- 变更治理：所有跨阶段变更必须评估影响。
- 验收原则：交付物、测试结果和质量证据共同决定完成状态。

当前版本为 Proposed，待正式评审后冻结。

---

**下一篇：GAQ-12-02《实施工作包分解、任务依赖与优先级治理规范》**

重点将把 M0～M8 进一步拆解为可直接进入 GitHub Issues / Projects 的工程任务，建立任务粒度、依赖关系、优先级和跨模块协作规则。