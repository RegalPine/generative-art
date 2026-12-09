# GAQ-10-01：产品工程总体架构与工程治理基线规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-01 |
| 规范名称 | 产品工程总体架构与工程治理基线规范 |
| 所属系列 | GAQ-10 产品工程与发布治理 |
| 产品名称 | Generative Geometric Art Engine |
| NPM 主包 | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-01～GAQ-09 |
| 后续规范 | GAQ-10-02～GAQ-10-10 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Generative Geometric Art Engine 的产品工程治理基线，将此前定义的领域模型、运行时、渲染体系、扩展体系、框架适配和质量体系组织为一个可构建、可验证、可分发、可维护的正式软件产品。

本规范重点解决：

1. 产品工程与领域架构之间的边界。
2. 核心引擎与外围工程模块的依赖关系。
3. 源码目录和工程模块的组织原则。
4. NPM Package 的职责与边界。
5. 构建、测试、类型检查和发布的统一工程流程。
6. 公共 API 与内部实现的隔离。
7. 产品版本和规范版本之间的关系。
8. 工程质量与产品质量之间的追踪关系。
9. 工程变更的治理与兼容性控制。
10. 后续产品化工作的分阶段实施边界。

### 1.2 产品工程定义

产品工程（Product Engineering）是将软件架构转化为可交付产品的工程体系。

它不仅包含源码组织和构建配置，还包括：

- Repository Governance。
- Package Governance。
- Module Governance。
- Build Governance。
- API Governance。
- Type Governance。
- Dependency Governance。
- Documentation Governance。
- Test Integration。
- Version Governance。
- Release Governance。
- Supply Chain Governance。

产品工程不是独立于核心架构的另一套业务架构，而是确保核心架构能够以稳定产品形态交付的工程基础设施。

### 1.3 核心原则

**架构优先**

工程目录必须反映稳定的架构边界，而不是单纯按照文件类型组织。

**核心独立**

核心领域模型和运行时不能依赖 React、Vue、浏览器 UI 框架或具体应用程序。

**包边界明确**

每个 NPM Package 必须具有明确职责、公共 API 和依赖约束。

**构建可复现**

相同源码、依赖锁定和构建环境应产生可解释、可验证的构建结果。

**发布可追踪**

每个发布版本必须关联源码 Revision、构建产物、测试证据和发布记录。

**兼容性优先**

公共 API、类型声明、Package Exports 和运行时行为共同构成产品兼容性契约。

**工程治理适度**

不为了工程形式引入不必要的工具、服务和抽象层。

---

## 2. 产品工程治理范围

### 2.1 纳入范围

| 工程领域 | 治理内容 |
|---|---|
| Repository | 仓库结构、分支、贡献流程 |
| Source Code | 源码目录、模块边界、依赖方向 |
| Package | NPM 包职责、依赖和导出 |
| Build | 构建工具、构建产物、构建模式 |
| Type | TypeScript 声明和类型发布 |
| API | 公共 API、内部 API 和兼容性 |
| Dependency | 第三方依赖与版本锁定 |
| Test | 测试与构建流程集成 |
| Documentation | API、指南、示例和变更记录 |
| Version | 版本策略与变更管理 |
| Release | 发布流程、产物和回滚 |
| Security | 供应链、凭证和依赖安全 |

### 2.2 不纳入范围

本规范不重新定义：

- 六层语义模型。
- Runtime 执行模型。
- Scene Model。
- Render Graph。
- Renderer Contract。
- Worker Protocol。
- Plugin Contract。
- React/Vue Adapter 的内部行为。
- 具体算法和视觉效果。

这些内容分别由 GAQ-01～GAQ-08 约束。

### 2.3 工程治理与领域治理的关系

```text
Product Engineering
│
├── Repository Governance
├── Package Governance
├── Build Governance
├── API Governance
├── Type Governance
├── Dependency Governance
├── Documentation Governance
├── Test Integration
└── Release Governance
        │
        ▼
Generative Geometric Art Engine
        │
        ├── Runtime
        ├── Semantic Layers
        ├── Scene Model
        ├── Render Graph
        ├── Renderers
        ├── Workers
        ├── Extensions
        └── Framework Adapters
```

工程治理为产品架构提供交付机制，不应反向改变领域语义。

---

## 3. 产品工程总体架构

### 3.1 分层模型

产品工程采用六个逻辑层次。

| 层次 | 名称 | 职责 |
|---|---|---|
| L1 | Domain Layer | 几何艺术领域模型与算法 |
| L2 | Engine Layer | Runtime、Pipeline、Scene 和执行协调 |
| L3 | Platform Layer | Renderer、Worker、Resource、Environment |
| L4 | Integration Layer | Plugin、Preset、Framework Adapter |
| L5 | Product API Layer | 公共 API、类型、Package Exports |
| L6 | Delivery Layer | Build、Test、Documentation、Release |

这里的六层是产品工程视图，不替代 GAQ-02 定义的六层语义体系。

### 3.2 工程依赖方向

```mermaid
flowchart BT
    A[Domain Layer]
    B[Engine Layer]
    C[Platform Layer]
    D[Integration Layer]
    E[Product API Layer]
    F[Delivery Layer]

    B --> A
    C --> B
    C --> A
    D --> E
    E --> C
    E --> B
    E --> A
    F --> E
    F --> D
    F --> C
    F --> B
    F --> A
```

工程实现必须遵循：

1. Domain 不依赖 Product API。
2. Domain 不依赖 Framework Adapter。
3. Engine 不依赖具体 UI 框架。
4. Platform 能力通过明确接口接入 Engine。
5. Integration 不得绕过核心 Contract。
6. Product API 只能暴露受治理的公共能力。
7. Delivery 工具不得进入运行时产品依赖。

### 3.3 运行时与开发时边界

必须明确区分：

**Runtime Dependencies**

最终用户运行引擎时需要的依赖。

**Development Dependencies**

用于开发、构建、测试、文档和发布的依赖。

**Peer Dependencies**

由集成应用提供、引擎不应自行重复安装的依赖。

**Optional Dependencies**

只在特定平台或可选功能中使用的依赖。

不能因为某项工具参与构建，就把它放入运行时依赖。

---

## 4. Repository 治理

### 4.1 仓库策略

V1.0 建议采用单一主仓库管理核心引擎及其官方适配包。

主要原因：

- 核心 API 与 Adapter 之间具有紧密版本关系。
- 多 Renderer 需要共享 Contract。
- 测试 Fixture 和质量基线需要统一治理。
- 构建与发布流程需要统一验证。
- 跨模块重构需要保持原子提交能力。

单仓库不意味着所有代码都必须编译成一个 Package。

### 4.2 Monorepo 边界

Monorepo 需要同时保持：

- 源码模块独立。
- Package 职责独立。
- 公共 API 独立。
- 构建产物独立。
- 测试边界独立。
- 发布版本可协调。

### 4.3 建议目录结构

```text
generative-art/
│
├── packages/
│   ├── core/
│   │   ├── src/
│   │   ├── tests/
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── react/
│   │   ├── src/
│   │   ├── tests/
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── vue/
│   │   ├── src/
│   │   ├── tests/
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── elements/
│       ├── src/
│       ├── tests/
│       ├── package.json
│       └── tsconfig.json
│
├── internal/
│   ├── build/
│   ├── test-utils/
│   ├── fixtures/
│   ├── scripts/
│   └── tooling/
│
├── examples/
│   ├── vanilla/
│   ├── react/
│   ├── vue/
│   └── web-components/
│
├── docs/
│   ├── architecture/
│   ├── guides/
│   ├── api/
│   ├── examples/
│   └── decisions/
│
├── specs/
│   └── GAQ/
│
├── .github/
│   └── workflows/
│
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── README.md
├── CONTRIBUTING.md
├── CHANGELOG.md
├── LICENSE
└── SECURITY.md
```

以上是目标组织结构，不代表现有仓库已经具有全部目录。

### 4.4 目录治理规则

- `packages/` 只存放可独立识别的产品 Package。
- `internal/` 只存放内部工程工具。
- `examples/` 存放可运行的集成示例。
- `docs/` 存放面向开发者的产品文档。
- `specs/` 存放正式工程和架构规范。
- `.github/` 存放仓库自动化配置。
- 禁止把测试工具发布为无意暴露的公共产品 API。
- 禁止把生成产物与源码混合提交，除非发布或仓库策略明确要求。

### 4.5 Repository Root 职责

根目录负责统一工程治理：

- Workspace Configuration。
- Package Manager。
- TypeScript Base Configuration。
- Lint Configuration。
- Formatting Configuration。
- Build Scripts。
- Test Scripts。
- CI Workflows。
- Version Metadata。
- Repository Documentation。

根目录不应成为运行时业务代码的集中存放位置。

---

## 5. Package 产品体系

### 5.1 官方 Package 规划

| Package | 名称 | 职责 | 状态 |
|---|---|---|---|
| Core | `@regalpine/generative-art` | 核心引擎 | 主产品 |
| React | `@regalpine/generative-art-react` | React 集成 | 官方扩展 |
| Vue | `@regalpine/generative-art-vue` | Vue 集成 | 官方扩展 |
| Elements | `@regalpine/generative-art-elements` | Web Components | 官方扩展 |

这些名称沿用既有架构规划，不代表所有包已经实现或发布。

### 5.2 Core Package

Core 是产品主体。

负责：

- Domain Models。
- Geometry。
- Pattern。
- Layout。
- Motion。
- Color。
- Material。
- Runtime。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Renderer Abstraction。
- Renderer Selection。
- Worker Abstraction。
- Resource Management。
- Preset/Plugin Contracts。

Core 不应依赖：

- React。
- Vue。
- Angular。
- UI Component Library。
- 特定应用框架。
- 具体业务应用。
- 开发服务器。

### 5.3 React Package

负责：

- EngineProvider。
- Engine Hooks。
- EngineCanvas。
- React Lifecycle Binding。
- State Subscription。
- React-specific Type Definitions。

React 应作为 Peer Dependency 管理。

### 5.4 Vue Package

负责：

- Vue Provider/Injection。
- Composables。
- Vue Lifecycle Binding。
- Reactive State Bridge。
- Vue-specific Components。

Vue 应作为 Peer Dependency 管理。

### 5.5 Elements Package

负责：

- Custom Elements。
- Attribute/Property Binding。
- Shadow DOM Integration。
- Custom Events。
- Web Component Lifecycle。

该包应保持浏览器能力的延迟访问和 SSR 导入安全。

### 5.6 Package 独立性

每个 Package 必须具有：

- 独立 `package.json`。
- 明确的 `name`。
- 明确的 `version`。
- 明确的 `exports`。
- 明确的 `types`。
- 明确的依赖。
- 明确的构建产物。
- 明确的测试范围。
- 明确的文档入口。

### 5.7 Package 依赖关系

建议：

```text
@regalpine/generative-art
        ▲
        │
        ├── @regalpine/generative-art-react
        │
        ├── @regalpine/generative-art-vue
        │
        └── @regalpine/generative-art-elements
```

所有官方 Adapter 依赖 Core，不允许 Core 反向依赖 Adapter。

---

## 6. Core 源码模块治理

### 6.1 模块分组

Core 内部建议按照领域职责组织：

```text
packages/core/src/
│
├── domain/
│   ├── geometry/
│   ├── pattern/
│   ├── layout/
│   ├── motion/
│   ├── color/
│   └── material/
│
├── engine/
│   ├── runtime/
│   ├── pipeline/
│   ├── execution/
│   └── lifecycle/
│
├── scene/
│   ├── model/
│   ├── graph/
│   ├── snapshot/
│   ├── transaction/
│   └── transform/
│
├── render-graph/
│   ├── model/
│   ├── compiler/
│   ├── planner/
│   └── executor/
│
├── renderer/
│   ├── contract/
│   ├── registry/
│   ├── selector/
│   ├── canvas2d/
│   ├── webgl/
│   └── webgpu/
│
├── worker/
│   ├── runtime/
│   ├── scheduler/
│   ├── protocol/
│   └── execution/
│
├── resources/
│   ├── manager/
│   ├── cache/
│   └── lifecycle/
│
├── extensions/
│   ├── preset/
│   ├── plugin/
│   └── registry/
│
├── platform/
│   ├── environment/
│   ├── browser/
│   └── capabilities/
│
├── public-api/
│
└── index.ts
```

### 6.2 模块组织原则

模块必须依据领域职责组织，而不是把所有同类型文件集中到全局目录。

例如：

不推荐：

```text
src/
├── models/
├── services/
├── utils/
└── managers/
```

推荐：

```text
src/
├── scene/
├── renderer/
├── worker/
└── runtime/
```

### 6.3 模块内部结构

复杂模块可以采用：

```text
module/
├── model/
├── contract/
├── service/
├── adapter/
├── internal/
├── tests/
└── index.ts
```

但不能为了形式统一而强制每个模块都创建空目录。

### 6.4 Internal 模块

Internal 模块属于实现细节。

要求：

- 不进入公共导出。
- 不承诺外部兼容性。
- 不允许跨模块随意访问内部文件。
- 跨模块访问应优先使用 Contract 或公开模块入口。
- 内部实现调整不应无意改变公共 API。

---

## 7. Package Manager 与 Workspace 治理

### 7.1 Workspace

建议使用 NPM Workspaces 作为初始工作区管理机制。

理由：

- 与 NPM 发布生态直接衔接。
- 无需引入额外 Package Manager。
- 支持多 Package 管理。
- 支持统一安装和脚本执行。

未来是否切换其他工具，应基于实际构建规模和工程需求评估。

### 7.2 Workspace 配置

根 `package.json` 应定义 Workspace：

```json
{
  "private": true,
  "workspaces": [
    "packages/*"
  ]
}
```

根包本身不作为产品发布包。

### 7.3 Lockfile

必须遵守：

1. 统一 Package Manager。
2. Lockfile 纳入版本控制。
3. CI 使用锁文件安装。
4. 不允许多个包管理器同时管理同一工作区。
5. 依赖更新必须通过可审查变更。
6. 发布构建不得静默忽略 Lockfile。

### 7.4 依赖声明

依赖应按实际用途分类：

| 类型 | 使用场景 |
|---|---|
| dependencies | 运行时必需依赖 |
| devDependencies | 构建、测试、开发工具 |
| peerDependencies | 集成宿主提供的依赖 |
| optionalDependencies | 可选运行能力 |
| peerDependenciesMeta | Peer Dependency 可选性声明 |

### 7.5 内部 Package 依赖

内部包之间应使用 Workspace 机制管理版本关系。

发布时必须保证依赖范围与实际发布版本一致。

---

## 8. 工程配置治理

### 8.1 配置分类

配置分为：

- Repository Configuration。
- Workspace Configuration。
- Package Configuration。
- Build Configuration。
- Type Configuration。
- Test Configuration。
- Lint Configuration。
- Release Configuration。

### 8.2 统一配置

跨包共享配置应放在根目录或内部工程工具中。

各 Package 只允许定义必要的差异。

### 8.3 配置继承

建议：

```text
tsconfig.base.json
    │
    ├── packages/core/tsconfig.json
    ├── packages/react/tsconfig.json
    ├── packages/vue/tsconfig.json
    └── packages/elements/tsconfig.json
```

配置继承应避免：

- 重复定义冲突选项。
- 各 Package 使用不同模块解析策略而没有理由。
- 构建声明与测试环境类型互相污染。
- 将测试专用全局类型暴露给正式产品代码。

### 8.4 环境配置

构建配置不得把开发环境路径、私有凭证或机器特定配置写入发布产物。

---

## 9. 工程质量与架构边界检查

### 9.1 静态边界检查

必须逐步建立以下约束：

- Domain 不依赖 Framework。
- Core 不依赖 React/Vue。
- Renderer Backend 不直接修改 Scene Model。
- Adapter 不直接访问 Runtime Internal。
- Worker Protocol 不依赖 DOM 对象。
- 公共 API 不暴露内部实现类型。
- 测试工具不进入运行时产品依赖。
- 产品代码不依赖 CI 执行环境。

### 9.2 循环依赖

模块之间禁止未经治理的循环依赖。

应优先通过：

- Contract。
- Interface。
- Dependency Inversion。
- Event。
- Explicit Registration。

解决模块耦合问题。

### 9.3 依赖边界测试

需要将关键架构边界转化为自动化检查。

例如：

```text
Architecture Tests
├── Domain Dependency Rules
├── Runtime Dependency Rules
├── Renderer Dependency Rules
├── Adapter Dependency Rules
├── Public API Export Rules
└── Package Dependency Rules
```

架构约束应能在 CI 中执行，而不是仅依赖开发者阅读文档。

---

## 10. 构建与测试工程集成

### 10.1 工程脚本

根目录应提供统一脚本入口。

建议：

```json
{
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "lint": "npm run lint --workspaces --if-present",
    "clean": "npm run clean --workspaces --if-present"
  }
}
```

以上为建议接口，具体命令必须与最终采用的构建工具保持一致。

### 10.2 Package 独立验证

每个 Package 必须能够单独执行：

- Install/Dependency Validation。
- Build。
- Type Check。
- Unit Test。
- Contract Test。
- Package Export Test。

### 10.3 Workspace 整体验证

Workspace 还应执行：

- Cross-package Integration Test。
- Dependency Boundary Test。
- Shared Type Compatibility Test。
- Build Graph Validation。
- Package Version Consistency Check。

### 10.4 测试体系衔接

GAQ-09 定义的测试体系必须映射到实际工程执行流程。

| 测试类型 | 工程执行入口 |
|---|---|
| Unit | Package Test |
| Contract | Package Contract Test |
| Integration | Workspace Integration |
| Visual | Visual Test Runner |
| Performance | Benchmark Runner |
| Compatibility | Browser/Device Matrix |
| Reliability | Scheduled Test |
| Release Validation | Release Pipeline |

### 10.5 构建成功判定

Build Success 不能只代表打包命令返回成功。

还必须检查：

- 产物完整。
- 公共入口存在。
- 类型声明存在。
- 导出路径有效。
- 依赖关系正确。
- 产物没有意外包含开发文件。
- Package Metadata 正确。

---

## 11. Package 发布边界

### 11.1 发布 Package 与内部 Package

正式发布包必须具有明确的产品价值。

不应为了目录结构整齐，把每个内部模块都拆成 NPM Package。

拆包必须有明确理由，例如：

- 独立安装价值。
- 独立版本治理。
- 独立使用场景。
- 明确的公共 Contract。
- 合理的依赖边界。

### 11.2 初始发布策略

建议第一阶段优先建立：

`@regalpine/generative-art`

先使 Core 的以下能力稳定：

- Runtime。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Renderer Abstraction。
- 至少一个可用 Renderer。
- 基础资源管理。
- 公共 API。

React、Vue 和 Elements 可以在核心公共 API 稳定后分阶段发布。

### 11.3 官方包之间的版本关系

官方 Adapter 必须声明明确的 Core Peer Dependency 兼容范围。

不能只依赖开发工作区中能够成功编译，就认为发布后的版本组合一定兼容。

---

## 12. 工程变更治理

### 12.1 变更类型

| 类型 | 示例 | 治理要求 |
|---|---|---|
| Architecture Change | 修改模块边界 | ADR |
| Public API Change | 修改导出接口 | API Review |
| Package Change | 增加或删除包 | Package Review |
| Build Change | 修改构建策略 | Build Verification |
| Dependency Change | 升级核心依赖 | Dependency Review |
| Type Change | 修改公共类型 | Type Compatibility |
| Test Change | 修改门禁 | Quality Review |
| Release Change | 修改发布流程 | Release Review |

### 12.2 Architecture Decision Record

重要工程决策必须建立 ADR。

ADR 至少包括：

- Context。
- Problem。
- Decision Drivers。
- Considered Options。
- Decision。
- Consequences。
- Migration Impact。
- Verification Requirements。

### 12.3 工程变更追踪

工程变更应能够追踪：

```text
Issue
  → Requirement
  → ADR
  → Implementation
  → Tests
  → Build Artifact
  → Release
```

### 12.4 禁止事项

- 禁止未经评估改变核心模块边界。
- 禁止为了消除编译错误随意增加跨层依赖。
- 禁止通过扩大公共导出解决内部模块访问问题。
- 禁止把临时开发工具变成长期运行时依赖。
- 禁止在多个 Package 中复制核心领域逻辑。
- 禁止无理由拆分细粒度 NPM 包。
- 禁止缺少迁移说明的重大 API 变更。

---

## 13. 工程验收标准

### 13.1 Repository

- PE-001：具有明确的仓库组织结构。
- PE-002：源码、文档、测试和构建工具分区明确。
- PE-003：工程配置集中治理。
- PE-004：Lockfile 纳入版本控制。
- PE-005：具备统一贡献规范。

### 13.2 Package

- PE-006：Core Package 职责明确。
- PE-007：官方 Adapter Package 职责明确。
- PE-008：每个发布包具有独立 Package Metadata。
- PE-009：Package 依赖关系可审查。
- PE-010：Core 不依赖具体 UI 框架。
- PE-011：内部工程工具不进入运行时依赖。
- PE-012：包之间不存在未经治理的循环依赖。

### 13.3 模块

- PE-013：核心领域模块边界清晰。
- PE-014：Runtime 与领域模块职责分离。
- PE-015：Renderer 与 Scene Model 解耦。
- PE-016：Worker Protocol 具有明确边界。
- PE-017：Adapter 通过公共 Contract 接入 Core。
- PE-018：内部模块不被无意暴露。

### 13.4 构建与测试

- PE-019：具备统一构建入口。
- PE-020：支持 Package 独立构建。
- PE-021：支持 Workspace 整体构建。
- PE-022：支持统一类型检查。
- PE-023：支持统一测试执行。
- PE-024：支持架构依赖边界检查。
- PE-025：构建失败具有明确诊断。

### 13.5 产品工程治理

- PE-026：公共 API 具有明确治理边界。
- PE-027：Package 版本可追踪。
- PE-028：工程决策具有 ADR 记录。
- PE-029：产品发布具备质量证据。
- PE-030：工程结构与正式规范保持一致。

---

## 14. 分阶段实施计划

### Phase 1：Repository 工程基线

目标：

- 确定仓库结构。
- 建立 Workspace。
- 统一 Package Manager。
- 建立 TypeScript 基础配置。
- 建立工程脚本。
- 建立统一目录约束。

交付：

- Repository Structure。
- Workspace Configuration。
- Base Type Configuration。
- Engineering Scripts。
- Contribution Guidelines。

### Phase 2：Core Package 工程化

目标：

- 明确 Core 源码模块。
- 建立公共 API 入口。
- 建立 Package Export 边界。
- 建立独立构建。
- 建立独立测试。

交付：

- Core Package。
- Core Build。
- Core Type Declarations。
- Core API Entry。
- Core Package Tests。

### Phase 3：官方 Adapter 工程化

目标：

- 建立 React、Vue、Elements 包。
- 统一 Core Peer Dependency。
- 建立各 Adapter 的构建和测试。
- 验证跨包类型兼容。

交付：

- React Package。
- Vue Package。
- Elements Package。
- Adapter Build/Test Pipeline。

### Phase 4：质量工程集成

目标：

- 接入 GAQ-09 测试体系。
- 建立架构边界检查。
- 建立依赖治理。
- 建立工程质量门禁。

交付：

- Architecture Test。
- Package Validation。
- CI Quality Gate。
- Dependency Governance。

### Phase 5：发布工程准备

目标：

- 建立 Package 发布流程。
- 建立版本管理。
- 建立文档发布。
- 建立发布证据包。
- 建立正式发布准入。

交付：

- Release Pipeline。
- Version Governance。
- Documentation Pipeline。
- Release Quality Package。

---

## 15. 架构决策记录（ADR）

### ADR-PE-001：采用单一 Monorepo 管理官方 Package

**决策**：V1.0 采用单一主仓库管理 Core 与官方 Adapter。

**理由**：减少跨包版本协调成本，支持原子变更和统一测试。

### ADR-PE-002：Core 是独立产品 Package

**决策**：核心引擎以 `@regalpine/generative-art` 独立发布。

**理由**：保证非框架应用能够直接使用引擎。

### ADR-PE-003：Adapter 独立 Package

**决策**：React、Vue 和 Web Components 使用独立 Package。

**理由**：避免核心引擎引入框架依赖，同时支持按需安装。

### ADR-PE-004：优先使用 NPM Workspaces

**决策**：V1.0 采用 NPM Workspaces 作为工作区管理机制。

**理由**：降低初始工程复杂度，保持与 NPM 发布生态一致。

### ADR-PE-005：核心模块按领域职责组织

**决策**：源码目录按照领域模块和架构边界组织。

**理由**：使代码组织反映系统架构，而非仅反映文件类型。

### ADR-PE-006：公共 API 与内部实现分离

**决策**：所有 Package 通过明确的公共入口暴露 API。

**理由**：控制兼容性承诺范围，减少内部实现对外部用户的约束。

### ADR-PE-007：质量体系集成到工程流程

**决策**：GAQ-09 测试体系必须成为正式工程流程的一部分。

**理由**：避免规范与实际开发过程脱节。

### ADR-PE-008：发布以质量证据为准入条件

**决策**：正式发布必须关联构建、测试和质量证据。

**理由**：使产品交付具有可追踪、可复核的质量保证。

---

## 16. 规范冻结建议

建议将以下内容作为 GAQ-10 系列的基础决策：

1. 采用单一 Monorepo 管理官方产品包。
2. Core 作为独立 NPM Package。
3. React、Vue、Elements 作为独立 Adapter Package。
4. 采用 NPM Workspaces 作为初始工作区管理机制。
5. 源码目录按领域和架构职责组织。
6. Core 不依赖具体 UI 框架。
7. 内部工程工具与运行时依赖分离。
8. 公共 API 与内部实现严格隔离。
9. 构建、测试、类型和发布流程统一治理。
10. 所有工程质量要求必须进入自动化验证。

**当前状态：Proposed。**

本规范定义目标工程架构，不代表目录结构、Workspace、Package 或 CI 流程已经实际完成。

---

## 17. 后续规范

GAQ-10 系列按以下顺序推进：

| 编号 | 规范名称 | 主要解决的问题 |
|---|---|---|
| GAQ-10-01 | 产品工程总体架构与工程治理基线规范 | 工程整体架构 |
| GAQ-10-02 | Monorepo、Package 边界与依赖治理规范 | 工作区与包边界 |
| GAQ-10-03 | 构建系统、模块格式与产物治理规范 | 构建和产物 |
| GAQ-10-04 | 公共 API、Package Exports 与 Tree Shaking 规范 | 公共接口与导出 |
| GAQ-10-05 | TypeScript 类型声明与类型兼容规范 | 类型交付 |
| GAQ-10-06 | 版本管理、SemVer 与兼容性治理规范 | 版本和迁移 |
| GAQ-10-07 | 开发者文档、示例与 API Reference 规范 | 开发者体验 |
| GAQ-10-08 | CI/CD、自动化构建与工程质量门禁规范 | 自动化工程 |
| GAQ-10-09 | NPM 发布、供应链安全与制品治理规范 | 正式发布 |
| GAQ-10-10 | 产品工程验收、维护与长期演进规范 | 工程生命周期 |

**文档结束**

**规范编号：GAQ-10-01**

**版本：V1.0**

**状态：Proposed**