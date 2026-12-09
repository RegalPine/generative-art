# GAQ-00-01：Generative Geometric Art Engine 总体质量治理与架构基线规范

> **Document ID:** GAQ-00-01  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-00  
> **Classification:** Architecture Governance Specification

---

## 1. 文档目标

### 1.1 建设背景

Generative Geometric Art Engine 已经形成相对完整的架构设计和专项技术规范，包括：

- 六层语义模型
- 核心运行时
- Geometry 几何系统
- Field 场系统
- Composition 构图系统
- Motion 动态系统
- Material 材质系统
- Renderer 渲染系统
- Preset 预设系统
- CSS Variable 体系
- Plugin 扩展体系
- NPM Package Contract

现有代码也已经具备上述多个领域的实现基础。

但是，当前项目仍然存在架构规范与代码实现不完全一致、模块之间缺乏完整运行时贯通、不同 Renderer 能力不一致、并行计算体系不完整、自动化质量保障不足等问题。

本规范建立统一的质量治理框架。

### 1.2 核心目标

本轮质量治理需要实现：

1. 让架构规范成为真实代码实现的约束。
2. 让六层语义模型成为实际运行时的执行模型。
3. 建立统一的 Scene 和 Render Graph。
4. 建立真正可用的多 Renderer 架构。
5. 建立可靠的 Worker 与资源管理体系。
6. 建立可量化的性能和视觉质量评价体系。
7. 建立完整的测试、兼容性和发布治理机制。

### 1.3 治理定位

本轮工作不是重新设计一套生成式艺术引擎。

而是将现有架构从：

**模块化功能集合**

升级为：

**具有统一语义、统一执行模型、统一渲染契约和可验证质量体系的生成式艺术运行时。**

---

## 2. 产品架构基线

### 2.1 产品定位

Generative Geometric Art Engine 是一个面向 Web 应用的生成式几何艺术视觉引擎。

核心价值：

- Semantic-driven：语义驱动生成。
- Deterministic：确定性生成。
- Renderer-independent：渲染器无关。
- Artistic Quality First：艺术品质优先。
- Extensible：支持扩展。
- Performance-aware：感知运行环境和性能约束。

### 2.2 产品边界

引擎负责：

- 几何形态生成
- 空间场计算
- 视觉构图
- 动态演化
- 材质与色彩
- 场景组织
- 多后端渲染
- 运行时调度
- 资源生命周期管理

引擎不负责：

- 通用 3D 游戏引擎能力
- 完整图像编辑器
- 通用数据可视化系统
- 通用动画时间线编辑器
- 完整数字内容创作工作站

### 2.3 既有架构继承原则

本轮治理保留：

| 既有设计 | 治理策略 |
|---|---|
| 六层语义模型 | 保留并贯通 |
| Geometry 数学体系 | 保留并优化 |
| Field 系统 | 保留并完善执行链路 |
| Composition 系统 | 保留并完善 |
| Motion 系统 | 保留并接入 Runtime |
| Material 系统 | 保留并统一解析 |
| Renderer Contract | 保留并强化 |
| Preset 系统 | 保留并标准化 |
| CSS Variables | 保留 |
| Plugin 系统 | 保留并完善生命周期 |
| NPM Package Contract | 保留并校验实现一致性 |

不允许仅为了目录整洁而大规模推翻既有模块。

---

## 3. 核心质量治理原则

### 3.1 Architecture-to-Code Consistency

架构规范必须能够映射到实际代码。

每一项关键架构能力都必须具备：

1. 规范定义
2. 类型定义
3. 实际实现
4. 运行时集成
5. 自动化测试
6. 文档说明

禁止出现只有接口声明、没有有效实现的虚假能力。

### 3.2 Semantic Integrity

六层语义模型是产品核心，不允许退化为相互独立的工具模块。

每层必须拥有：

- 明确的职责
- 明确的输入
- 明确的输出
- 明确的依赖
- 明确的更新机制
- 明确的测试契约

### 3.3 Renderer Independence

核心语义层不得直接依赖 CanvasRenderingContext2D、WebGLRenderingContext 或 GPUDevice。

所有后端必须通过统一渲染抽象执行。

### 3.4 Deterministic Execution

相同 Seed、语义配置、算法版本和时间输入，应当产生一致的语义结果。

核心随机计算禁止直接使用 `Math.random()`。

需要区分：

- 语义确定性
- 几何确定性
- 渲染确定性
- 像素级确定性

跨设备 GPU 像素级完全一致不作为默认保证。

### 3.5 Explicit Capability

系统声明的能力必须与实际能力一致。

例如：

- 声明支持 Blur，必须存在有效的 Blur 执行路径。
- 声明支持 WebGPU，必须能完成初始化和实际渲染。
- 声明支持 Offscreen Rendering，必须存在真实的离屏渲染链路。
- 声明支持 Auto Initialization，必须完成实际自动初始化。

### 3.6 Quality by Verification

质量不能仅通过代码审查或文档完整性判定。

所有关键能力都必须具备可重复执行的验证方式。

---

## 4. 目标架构

### 4.1 总体分层

```text
Application Integration
          |
          v
Runtime Orchestration
          |
          v
Semantic Processing
          |
          v
Scene Model
          |
          v
Rendering Abstraction
          |
          v
Renderer Backends
          |
          v
Canvas2D / WebGL / WebGPU
```

横向基础设施：

```text
Infrastructure
├── Worker
├── Resource Management
├── Performance Monitoring
├── Diagnostics
├── Capability Detection
├── Cache
└── Quality Assurance
```

### 4.2 Application Integration Layer

负责向应用程序提供统一接入能力。

包含：

- Core API
- React Adapter
- Vue Adapter
- Web Component
- Auto Initialization

不得将框架特定逻辑泄漏到核心语义层。

### 4.3 Runtime Orchestration Layer

负责：

- Runtime Lifecycle
- Pipeline Execution
- Frame Scheduling
- Configuration Resolution
- Scene Management
- Renderer Lifecycle
- Resource Coordination

Runtime 是整个引擎的执行协调中心。

### 4.4 Semantic Processing Layer

由六层语义体系构成：

| 层 | 职责 |
|---|---|
| Geometry | 生成几何形态 |
| Field | 计算空间影响 |
| Composition | 建立构图关系 |
| Motion | 计算时间变化 |
| Material | 解析视觉表现 |
| Renderer | 执行最终呈现 |

Renderer 在语义上属于六层体系中的最后一层，但工程上必须通过独立的渲染抽象实现。

### 4.5 Scene Model

Scene Model 是语义计算结果与渲染执行之间的稳定边界。

负责：

- 图元组织
- 层级结构
- 几何引用
- 材质引用
- 动态状态
- 变换
- 可见性
- 渲染顺序

Scene Model 不允许包含具体 GPU 或 Canvas 资源。

### 4.6 Rendering Abstraction Layer

负责将 Scene 转换为 Renderer 可以执行的标准化表示。

包含：

- Render Graph
- Render Command
- Render Pass
- Material Binding
- Capability Negotiation
- Renderer Factory
- Renderer Lifecycle

### 4.7 Infrastructure Layer

基础设施应当为 Runtime 和 Renderer 提供统一能力。

不得让每个模块重复实现 Worker 生命周期、资源释放、错误报告和性能监控。

---

## 5. 核心架构约束

### 5.1 依赖方向

必须遵循：

```text
Application
     |
     v
Runtime
     |
     v
Semantic Model
     |
     v
Scene
     |
     v
Rendering Abstraction
     |
     v
Renderer Implementation
```

允许 Infrastructure 为各层提供服务，但不允许底层实现反向依赖具体应用框架。

### 5.2 禁止的架构行为

1. Geometry 直接操作 Canvas。
2. Field 直接创建 GPU Buffer。
3. Composition 直接调用 Renderer。
4. Motion 直接控制浏览器动画 API。
5. Material 直接绑定具体 GPU Pipeline。
6. Runtime 固定使用某个 Renderer。
7. Plugin 绕过注册协议直接修改内部状态。
8. Framework Adapter 直接修改核心模块私有数据。
9. 不同 Renderer 自行定义互不兼容的语义。
10. 未实现的功能通过 Capability 声明为可用。

### 5.3 模块接口原则

优先使用：

- 明确的输入输出类型
- 不可变语义数据
- 显式状态转换
- 可注入依赖
- 可替换实现
- 可测试的纯计算函数

避免：

- 隐式全局状态
- 模块之间循环依赖
- 隐式浏览器环境依赖
- 过度使用单例
- 运行时修改共享配置对象

---

## 6. 质量属性要求

### 6.1 正确性

必须保证：

- 几何计算正确
- 场计算稳定
- 构图约束有效
- 动态状态连续
- 材质解析正确
- 渲染语义一致

### 6.2 性能

必须建立：

- 帧预算
- 场景复杂度模型
- Geometry Cache
- Resource Cache
- Adaptive Quality
- GPU Resource Management

不得将 FPS 作为唯一性能指标。

### 6.3 可扩展性

必须支持：

- 新 Geometry 类型
- 新 Field 算法
- 新 Composition 策略
- 新 Motion 类型
- 新 Material 效果
- 新 Renderer
- 新 Preset
- 新 Plugin

扩展不得要求修改所有既有模块。

### 6.4 可维护性

必须保证：

- 模块职责明确
- API 契约稳定
- 错误可定位
- 资源可释放
- 文档与代码同步
- 测试可以重复执行

### 6.5 兼容性

必须考虑：

- SSR 环境
- 不支持 WebGPU 的浏览器
- 不支持 OffscreenCanvas 的浏览器
- 不同 DPR
- 不同屏幕尺寸
- Reduced Motion
- 不同 GPU 能力等级

---

## 7. 规范与实现追踪体系

### 7.1 追踪模型

每项关键能力建立如下追踪关系：

```text
Requirement
    |
    v
Architecture Specification
    |
    v
Module Contract
    |
    v
Implementation
    |
    v
Automated Test
    |
    v
Acceptance Evidence
```

### 7.2 能力状态

统一采用以下状态：

| 状态 | 含义 |
|---|---|
| PLANNED | 已规划，尚未实现 |
| SPECIFIED | 已有规范定义 |
| IMPLEMENTED | 已完成代码实现 |
| INTEGRATED | 已接入实际运行链路 |
| VERIFIED | 已通过规定测试 |
| ACCEPTED | 已通过正式验收 |
| DEPRECATED | 已废弃 |

IMPLEMENTED 不等于 VERIFIED。

VERIFIED 不等于 ACCEPTED。

### 7.3 实现追踪矩阵

每个模块必须建立追踪记录：

| Requirement ID | Module | Implementation | Test | Status |
|---|---|---|---|---|
| GAQ-RUN-001 | Runtime | 待映射 | Runtime Test | PLANNED |
| GAQ-SEM-001 | Semantic Pipeline | 待映射 | Pipeline Test | PLANNED |
| GAQ-SCN-001 | Scene Model | 待映射 | Scene Test | PLANNED |
| GAQ-RDR-001 | Renderer | 待映射 | Renderer Contract Test | PLANNED |
| GAQ-WRK-001 | Worker | 待映射 | Worker Integration Test | PLANNED |
| GAQ-PER-001 | Performance | 待映射 | Performance Test | PLANNED |
| GAQ-PKG-001 | Package | 待映射 | Package Test | PLANNED |

状态必须根据实际证据更新，不得预先标记为完成。

---

## 8. 质量门禁

### 8.1 架构门禁

- 无循环依赖。
- 依赖方向符合规范。
- 模块职责清晰。
- 接口具有明确契约。
- 不存在未经批准的架构绕行。

### 8.2 实现门禁

- TypeScript strict 检查通过。
- 不存在未实现却对外声明可用的核心能力。
- 生命周期完整。
- 资源释放完整。
- 错误处理明确。

### 8.3 测试门禁

- 单元测试通过。
- 模块契约测试通过。
- Runtime 集成测试通过。
- Renderer 契约测试通过。
- 浏览器测试通过。
- 关键性能基准通过。

### 8.4 发布门禁

- Package Exports 与实际构建产物一致。
- ESM/CJS 入口可用。
- 类型声明完整。
- 文档与实际 API 一致。
- 版本信息一致。
- 安装和使用示例通过验证。

---

## 9. 质量治理实施策略

本轮采用增量式治理。

### 第一阶段：架构正确性

重点：

- Runtime
- Semantic Pipeline
- Scene Model
- 生命周期

### 第二阶段：渲染正确性

重点：

- Render Graph
- Renderer Factory
- Renderer Contract
- 跨 Renderer 一致性

### 第三阶段：性能与资源

重点：

- Worker
- GPU Resource Management
- Cache
- Adaptive Quality

### 第四阶段：产品能力

重点：

- Plugin
- Preset
- Adapter
- NPM Package

### 第五阶段：质量体系

重点：

- 自动化测试
- 视觉回归
- 性能基准
- 发布治理

---

## 10. 最终验收原则

本规范不以代码文件数量、模块数量或 API 数量作为完成标准。

最终验收必须满足：

1. 六层语义体系真实贯通。
2. Runtime 能够协调完整生成过程。
3. Scene 能够独立于 Renderer 表达。
4. 多 Renderer 能够执行统一渲染契约。
5. Worker 能够执行真实计算任务。
6. 所有资源均有明确生命周期。
7. 性能具有可量化评价体系。
8. 扩展系统具有稳定契约。
9. 测试体系能够验证关键架构能力。
10. NPM 产品能力与公开文档一致。

**最终目标：形成一个架构完整、实现可信、视觉品质可控、性能可验证、能够持续扩展的生成式几何艺术引擎。**

---

## 11. 规范关联

> **F-2 补注（2026-12-10）**：下表 11 行中的旧规范文件已在 commit `74467f5`
> （`chore(docs): remove outdated documentation files`）从仓库移除，原名称不可再解析。
> 第三列给出**现存对应规范编号与文件路径**（依据 `docs/specs/INDEX.md` §7 的映射取证）；
> 原「关联规范 / 关系」两列文本**未作任何修改或重排**，以保持本文档的历史表述。

| 关联规范 | 关系 | 现存对应（GAQ 编号 → 文件） |
|---|---|---|
| 原架构设计与规范 V1.0 | 继承 | GAQ-00-01 → `docs/writing-block.md`（本文档即其后继） |
| 核心语义模型与运行时规范 V1.1 | 继承并强化 | GAQ-01-01 → `docs/writing-block (1).md`（GAQ-01 系列共 7 份） |
| 几何规范 V1.2 | 继承 | GAQ-02-01 → `docs/writing-block (8).md` |
| Field Specification V1.3 | 继承 | GAQ-02-02 → `docs/writing-block (9).md`（现标题为 Pattern Layer；Field 归属待 ADR-IMP-009 / ADR-IMP-010） |
| Composition Specification V1.4 | 继承 | GAQ-02-03 → `docs/writing-block (10).md`（现标题为 Layout Layer；ADR-IMP-011） |
| Motion Specification V1.5 | 继承 | GAQ-02-04 → `docs/writing-block (11).md` |
| Material Specification V1.6 | 继承 | GAQ-02-06 → `docs/writing-block (13).md`（Color 另见 GAQ-02-05 / ADR-IMP-012） |
| Preset Specification V1.7 | 继承 | GAQ-07-02 → `docs/writing-block (46).md`（总纲 GAQ-07-01） |
| CSS Variable Specification V1.8 | 继承 | **无对应条目** —— `src/css/`（3 文件 / 228 行）在 109 份规范中无条目，登记为 GAP-051 |
| Renderer Contract V1.9 | 继承并强化 | GAQ-04-01 → `docs/writing-block (20).md`（GAQ-04 系列共 11 份） |
| NPM Package Contract V2.0 | 继承并强化 | GAQ-10-10 → `docs/writing-block (82).md`（导出策略见 GAQ-10-05） |

**本节的两处已知不完整（不掩盖，留 M8 修正，登记为 KNOWN-ISSUES KI-07）**：

1. 同一 commit 另删除 2 份规范未列入本表 —— `Aesthetic Principles Specification V2.1`
   （后继为 GAQ-11 系列 10 份）与 `分阶段实现计划 V1.0`（后继为 GAQ-12-01 →
   `docs/IMPLEMENTATION_PLAN.md`）。见 `docs/specs/INDEX.md` §7 的实测校正表。
2. 上表第 9 行（CSS Variable）无对应规范可指，属规范覆盖缺口而非链接缺口。

**规范版本：V1.0**

**文档状态：Proposed**

**规范编号：GAQ-00-01**