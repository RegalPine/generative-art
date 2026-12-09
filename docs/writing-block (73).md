
# GAQ-10-02：Monorepo、Package 边界与依赖治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-02 |
| 规范名称 | Monorepo、Package 边界与依赖治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-10-01 |
| 适用范围 | Monorepo、Workspace、Package、Module、Dependency、Build Graph |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 Monorepo 组织方式、Package 边界、依赖方向、内部模块访问规则及依赖治理机制。

目标是建立稳定、可检查、可自动化的工程边界，使 Core、Framework Adapter、内部工具及示例工程能够独立演进，同时保持整个产品体系的依赖关系清晰。

本规范重点解决以下问题：

1. 如何划分官方发布包与内部工程模块。
2. 如何约束 Core 与 React、Vue、Web Component Adapter 之间的依赖关系。
3. 如何防止模块循环依赖和不合理的反向依赖。
4. 如何统一 Workspace、Package Metadata、Exports 和依赖版本管理。
5. 如何确保 Workspace 内部开发结果与实际 NPM 发布产物一致。
6. 如何使构建、测试和发布顺序由真实依赖关系决定。

### 1.1 核心原则

- Package Boundary First：先定义包边界，再组织源码目录。
- Dependency Inversion：高层领域能力不依赖具体框架实现。
- Explicit Public API：公共 API 必须显式声明。
- No Deep Import：禁止跨包直接访问内部源码路径。
- Dependency Transparency：依赖必须可追踪、可解释。
- Build Graph Consistency：构建顺序必须与依赖图一致。
- Publishable Isolation：每个发布包必须能够独立安装和消费。
- Minimal Package Count：不为每个源码目录创建独立 NPM 包。

---

## 2. 适用范围与架构边界

本规范管理以下工程对象：

| 对象 | 说明 |
|---|---|
| Repository | Git 仓库及其治理边界 |
| Workspace | Monorepo 内的工作空间 |
| Package | 可独立构建、测试或发布的包 |
| Module | Package 内部的源码模块 |
| Source Unit | 源码文件、类型声明及资源文件 |
| Artifact | 构建生成的分发产物 |
| Dependency | Package 或 Module 之间的依赖关系 |

本规范不负责重新定义：

- Runtime 内部执行模型。
- 六层语义体系。
- Scene Model 和 Render Graph。
- Renderer 内部实现。
- Worker 执行模型。
- Framework Adapter 的运行时行为。

上述内容分别由 GAQ-01 至 GAQ-09 系列管理。

---

## 3. Monorepo 组织模型

### 3.1 总体结构

V1.0 推荐采用单一官方 Monorepo。

```text
generative-art/
├── packages/
│   ├── core/
│   ├── react/
│   ├── vue/
│   └── elements/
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
├── eslint.config.js
├── prettier.config.js
└── README.md
```

上述结构是逻辑基线，不要求所有目录在第一阶段全部建立。

### 3.2 Workspace 模型

Monorepo 由以下 Workspace 类型组成：

| Workspace 类型 | 主要用途 | 是否发布 |
|---|---|---|
| Official Package | 官方产品能力 | 是 |
| Internal Package | 工程内部共享能力 | 默认否 |
| Example Workspace | 示例与集成验证 | 否 |
| Documentation Workspace | 文档与规范 | 否 |
| Tooling Workspace | 构建、测试及工程工具 | 否 |

Workspace 不等于 NPM 发布包。

一个 Workspace 可以是：
- 独立发布包。
- 内部工程包。
- 示例应用。
- 工具工程。

### 3.3 根 Workspace 职责

根目录负责统一管理：

- Workspace 声明。
- Lockfile。
- 工具版本与基础脚本。
- TypeScript 基础配置。
- Lint 与格式化配置。
- 通用 CI 工作流。
- 依赖治理策略。

根目录不得承载 Core 领域实现。

根 Package 默认设置：

```json
{
  "name": "generative-art-monorepo",
  "private": true,
  "workspaces": [
    "packages/*",
    "internal/*",
    "examples/*"
  ]
}
```

该配置为建议基线，实际目录范围应以仓库中真实存在的 Workspace 为准。

---

## 4. 官方 Package 边界

### 4.1 官方 Package 清单

| Package | 名称 | 职责 |
|---|---|---|
| Core | `@regalpine/generative-art` | 引擎核心能力 |
| React | `@regalpine/generative-art-react` | React 集成 |
| Vue | `@regalpine/generative-art-vue` | Vue 集成 |
| Elements | `@regalpine/generative-art-elements` | Web Component 集成 |

每个官方 Package 必须具备明确的职责边界、公共入口、版本策略、构建产物和独立测试。

### 4.2 Core Package

Core 是整个产品的基础运行时包。

负责：

- 六层语义领域模型。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Runtime。
- Renderer 抽象与后端实现。
- Worker 与任务执行。
- 资源管理。
- Extension System。
- 框架无关的公共 API。

Core 不得依赖：

- React。
- Vue。
- React DOM。
- Vue DOM Renderer。
- Web Component Adapter。
- 特定 UI 组件库。
- 具体业务应用。

Core 可以依赖浏览器标准 API，但必须通过平台能力抽象管理环境差异，遵循 GAQ-08-07。

### 4.3 React Package

`@regalpine/generative-art-react` 负责：

- React Provider。
- React Hooks。
- React 组件。
- React 生命周期绑定。
- React 状态订阅桥接。
- React SSR 与 Hydration 适配。

依赖规则：

- 必须依赖 Core 公共 API。
- React 应声明为 Peer Dependency。
- React DOM 仅在实际需要时声明为 Peer Dependency。
- 不得依赖 Vue Adapter。
- 不得依赖 Elements Adapter。
- 不得复制 Core 的领域实现。

### 4.4 Vue Package

`@regalpine/generative-art-vue` 负责：

- Vue Composables。
- Vue Provider/Injection。
- Vue 生命周期绑定。
- Vue 响应式状态桥接。
- Vue SSR 与 Hydration 适配。

依赖规则：

- 必须依赖 Core 公共 API。
- Vue 应声明为 Peer Dependency。
- 不得依赖 React Adapter。
- 不得依赖 Elements Adapter。
- 不得在 Adapter 中复制 Runtime 实现。

### 4.5 Elements Package

`@regalpine/generative-art-elements` 负责：

- Custom Element 定义。
- Custom Element 生命周期。
- Shadow DOM 管理。
- Attribute 与 Property 映射。
- Custom Event 桥接。
- Web Component 公共 API。

依赖规则：

- 依赖 Core 公共 API。
- 不依赖 React 和 Vue。
- 不将框架特定响应式机制引入 Elements。
- 不复制 Core 的 Scene、Pipeline 或 Renderer 实现。

---

## 5. Package 依赖拓扑

### 5.1 目标依赖图

```mermaid
flowchart TD
    CORE["@regalpine/generative-art"]

    REACT["@regalpine/generative-art-react"]
    VUE["@regalpine/generative-art-vue"]
    ELEMENTS["@regalpine/generative-art-elements"]

    REACT_APP["React Example"]
    VUE_APP["Vue Example"]
    VANILLA["Vanilla Example"]
    WEB_APP["Web Component Example"]

    REACT --> CORE
    VUE --> CORE
    ELEMENTS --> CORE

    REACT_APP --> REACT
    VUE_APP --> VUE
    VANILLA --> CORE
    WEB_APP --> ELEMENTS
```

### 5.2 依赖方向

允许：

- Adapter → Core。
- Example → Official Package。
- Internal Tooling → Workspace Metadata。
- Test Utilities → 测试目标包。
- Build Tooling → 构建所需的 Package 配置。

禁止：

- Core → Adapter。
- Core → Example。
- React Adapter → Vue Adapter。
- Vue Adapter → React Adapter。
- Elements Adapter → React/Vue Adapter。
- Official Package → Example。
- Core → Internal Test Utilities。

### 5.3 依赖 DAG

官方 Package 之间必须保持无环依赖图。

定义：

\[
G=(V,E)
\]

其中：

- \(V\) 为 Package 集合。
- \(E\) 为依赖关系集合。
- \(A \rightarrow B\) 表示 A 依赖 B。

必须满足：

\[
G \text{ is a Directed Acyclic Graph}
\]

任何新增依赖都必须经过依赖图检查。

### 5.4 公共依赖与内部依赖

跨 Package 的依赖只能通过以下方式建立：

1. NPM Package 名称。
2. 显式声明的 Workspace Dependency。
3. 经批准的公共 API。

禁止通过相对路径跨越 Package Boundary。

错误示例：

```ts
import { internalRuntime }
  from "../../core/src/engine/internal-runtime";
```

正确示例：

```ts
import { createEngine }
  from "@regalpine/generative-art";
```

---

## 6. Package 内部模块组织

### 6.1 Core 内部模块

建议组织：

```text
packages/core/src/
├── domain/
├── engine/
├── scene/
├── render-graph/
├── renderer/
├── worker/
├── resources/
├── extensions/
├── platform/
└── public-api/
```

内部模块的组织应遵循领域职责与架构依赖方向。

### 6.2 Adapter 内部模块

React：

```text
packages/react/src/
├── components/
├── hooks/
├── context/
├── binding/
├── internal/
└── index.ts
```

Vue：

```text
packages/vue/src/
├── components/
├── composables/
├── injection/
├── binding/
├── internal/
└── index.ts
```

Elements：

```text
packages/elements/src/
├── elements/
├── registration/
├── attributes/
├── events/
├── binding/
├── internal/
└── index.ts
```

### 6.3 Module Boundary

同一 Package 内部可以通过相对路径组织模块。

但是必须遵守：

- 不允许模块循环依赖。
- 不允许低层模块依赖高层应用模块。
- 不允许跨领域模块直接修改其他领域内部状态。
- 不允许将内部实现类型暴露为稳定公共 API。
- 不允许以 `index.ts` 聚合方式掩盖循环依赖。

### 6.4 避免过度拆包

以下情况不应自动创建独立 NPM Package：

- 仅有一个或少量内部函数的目录。
- 与 Core 紧密耦合的实现细节。
- 没有独立版本需求的模块。
- 没有独立消费场景的工具代码。
- 仅用于测试的 Fixture 和 Mock。

Package 应当具有独立的发布价值或工程治理价值。

---

## 7. NPM Workspace 治理

### 7.1 Workspace 技术选择

V1.0 采用 NPM Workspaces 作为默认 Workspace 管理方案。

不要求初始阶段同时引入 pnpm、Yarn 或其他 Workspace 工具。

未来如需更换包管理器，应通过 ADR 评估：

- 安装确定性。
- Monorepo 性能。
- Lockfile 兼容性。
- CI 复杂度。
- 开发体验。
- 发布流程。
- 生态兼容性。

### 7.2 Workspace Package 声明

每个 Workspace 必须拥有独立 `package.json`。

示例：

```json
{
  "name": "@regalpine/generative-art",
  "version": "0.1.0",
  "private": false
}
```

内部工程包：

```json
{
  "name": "@regalpine/internal-build",
  "version": "0.1.0",
  "private": true
}
```

内部包默认设置 `private: true`，禁止意外发布。

### 7.3 Workspace Dependency

Adapter 对 Core 的内部开发依赖应使用 Workspace 机制。

例如：

```json
{
  "dependencies": {
    "@regalpine/generative-art": "workspace:*"
  }
}
```

注意：`workspace:` 协议在不同包管理器和发布工具中的处理方式存在差异。若采用 NPM Workspaces，应以实际选定的 NPM 版本及其支持能力验证配置，不得直接假定所有版本均兼容该写法。

正式发布时必须保证生成的 Package Metadata 中不存在无法由目标安装工具解析的内部协议。

### 7.4 Lockfile

仓库必须维护单一根 Lockfile。

要求：

- Lockfile 纳入版本控制。
- CI 使用锁定安装模式。
- 禁止不同开发环境分别生成互相冲突的 Lockfile。
- 依赖升级必须同步更新 Lockfile。
- 不允许通过删除 Lockfile 解决依赖冲突。
- CI 验证 Lockfile 与 Manifest 一致。

### 7.5 安装与脚本治理

统一根脚本入口：

```json
{
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "lint": "npm run lint --workspaces --if-present"
  }
}
```

以上为示意脚本。实际工程必须处理 Workspace 执行顺序和依赖关系，不能假定 NPM 的默认执行顺序等同于正确的构建 DAG 顺序。

---

## 8. Dependency 分类与准入

### 8.1 依赖分类

| 类型 | 用途 | 是否进入运行时依赖 |
|---|---|---|
| dependencies | 运行时必须依赖 | 是 |
| devDependencies | 开发、构建和测试 | 否 |
| peerDependencies | 由宿主应用提供 | 由宿主提供 |
| optionalDependencies | 可选运行时依赖 | 视能力而定 |

### 8.2 Core 依赖策略

Core 应尽量保持轻量。

允许的依赖必须满足：

- 对核心运行时有明确价值。
- 不引入不必要的框架耦合。
- 不破坏浏览器环境兼容性。
- 不显著扩大 Bundle。
- 具备可审查的维护和许可证状态。

核心几何、数学、色彩和场景能力应优先采用可控的内部实现，避免为少量功能引入大型依赖。

### 8.3 Adapter Peer Dependencies

React Adapter：

```json
{
  "peerDependencies": {
    "react": ">=18"
  }
}
```

Vue Adapter：

```json
{
  "peerDependencies": {
    "vue": ">=3.3"
  }
}
```

上述版本是候选兼容基线，正式声明前必须经过对应版本的构建、测试及集成验证。

如果 React DOM 或其他宿主依赖并非所有入口必需，应评估是否需要将其设置为可选 Peer Dependency。

### 8.4 依赖准入流程

每个新增依赖必须评估：

1. 引入原因。
2. 替代方案。
3. 包体积影响。
4. 运行时影响。
5. 浏览器兼容性。
6. TypeScript 支持。
7. 维护状态。
8. 安全风险。
9. 许可证兼容性。
10. 对 Package Boundary 的影响。

未经评估不得进入 Core 运行时依赖。

---

## 9. Package Public API 与 Exports

### 9.1 公共入口

每个官方 Package 必须明确：

- 主入口。
- 类型声明入口。
- 可选子路径入口。
- 开发辅助入口。
- 自动注册入口（仅适用时）。

### 9.2 Exports Map

建议采用显式 `exports`：

```json
{
  "name": "@regalpine/generative-art",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  }
}
```

具体产物路径必须与真实构建配置一致。

### 9.3 子路径导出

只有具备稳定公共价值的模块才允许成为子路径导出。

例如：

```text
@regalpine/generative-art
@regalpine/generative-art/testing
```

子路径必须：

- 有独立的 API 责任边界。
- 有测试。
- 有文档。
- 有兼容性策略。
- 有明确的依赖关系。

禁止直接导出：

```text
@regalpine/generative-art/src/engine/internal/*
```

### 9.4 Internal Entry

内部实现可以存在内部入口，但不得被消费者视为稳定 API。

内部入口不得：

- 出现在正式 API 文档。
- 出现在稳定的 `exports` 中。
- 被其他官方 Package 深层引用。
- 被示例工程作为公共能力使用。

---

## 10. Package Metadata 规范

每个官方 Package 必须具有完整元数据。

| 字段 | 要求 |
|---|---|
| name | 唯一、符合命名规范 |
| version | 符合 SemVer |
| description | 描述包的实际职责 |
| type | 明确模块类型 |
| main | 如需兼容旧工具链则配置 |
| module | 如构建生态需要则配置 |
| types | 类型声明入口 |
| exports | 显式公共导出 |
| files | 控制发布文件 |
| sideEffects | 准确声明副作用 |
| engines | 声明运行环境要求 |
| dependencies | 运行时依赖 |
| peerDependencies | 宿主依赖 |
| devDependencies | 工程依赖 |
| repository | 官方仓库地址 |
| license | 许可证信息 |

### 10.1 Files 白名单

建议只发布：

```json
{
  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ]
}
```

如果包需要附带其他文件，应明确加入白名单。

不得默认发布：

- 测试源码。
- 内部 Fixture。
- 临时构建文件。
- 开发脚本。
- 本地环境配置。
- 敏感凭据。

### 10.2 Side Effects

`sideEffects` 必须反映真实行为。

如果 Package 中存在自动注册、全局副作用或 CSS 导入，不得无条件声明整个包无副作用。

Elements 的自动注册入口应与显式注册入口分离，并准确标记副作用。

---

## 11. 依赖图自动检查

### 11.1 检查目标

建立自动化检查，验证：

- Package Dependency DAG。
- Module Dependency DAG。
- 禁止依赖方向。
- Core 框架无关性。
- Internal Package 隔离。
- Public API 边界。
- Workspace Manifest 一致性。

### 11.2 核心架构规则

| 规则编号 | 规则 |
|---|---|
| DEP-001 | Core 不得依赖 React |
| DEP-002 | Core 不得依赖 Vue |
| DEP-003 | Core 不得依赖 Elements |
| DEP-004 | React Adapter 只能通过 Core 公共 API 依赖引擎 |
| DEP-005 | Vue Adapter 只能通过 Core 公共 API 依赖引擎 |
| DEP-006 | Elements Adapter 只能通过 Core 公共 API 依赖引擎 |
| DEP-007 | 官方 Adapter 之间不得相互依赖 |
| DEP-008 | Example 不得成为官方 Package 的依赖 |
| DEP-009 | Internal Test Utilities 不得进入生产产物 |
| DEP-010 | Package 之间不得存在循环依赖 |

### 11.3 自动化实现

可采用静态依赖分析工具或自定义脚本。

工具选择应以实际仓库情况为准，不在本规范中强制指定某个第三方工具。

CI 必须能够输出：

- 违规 Package。
- 违规 Import。
- 依赖路径。
- 违反的规则编号。
- 修复建议。

### 11.4 依赖变化检查

Pull Request 必须能够识别：

- 新增依赖。
- 删除依赖。
- 版本升级。
- Peer Dependency 变化。
- 公共 API 导出变化。
- Package Boundary 变化。

---

## 12. Build Graph 与构建顺序

### 12.1 构建依赖

构建顺序必须由 Package Dependency Graph 决定。

典型顺序：

1. Internal Build Tooling。
2. Core。
3. React/Vue/Elements Adapter。
4. Example。
5. 文档与发布验证。

若某个 Adapter 依赖 Core 的构建产物，则必须先完成 Core 构建。

### 12.2 Build Task Model

每个构建任务应具有：

- Task ID。
- Package ID。
- Task Type。
- Input Hash。
- Dependency Tasks。
- Output Artifacts。
- Execution Status。
- Cache Identity。

### 12.3 并行构建

只有当两个任务不存在依赖关系时，才允许并行执行。

例如：

- React Adapter 和 Vue Adapter 在 Core 完成后可以并行构建。
- Core 与依赖 Core 产物的 Adapter 不得无条件并行构建。

### 12.4 构建缓存

缓存键必须考虑：

- 源码内容。
- Package Manifest。
- Lockfile。
- 构建配置。
- TypeScript 配置。
- 依赖版本。
- 环境相关构建参数。

缓存命中不得绕过必要的正确性验证。

---

## 13. Workspace 与真实发布环境一致性

### 13.1 问题定义

Workspace 内部开发可能通过符号链接或本地路径直接访问源码。

这可能掩盖正式发布包的问题，例如：

- `dist` 文件缺失。
- `exports` 路径错误。
- 类型声明未生成。
- `files` 白名单遗漏文件。
- Peer Dependency 声明不完整。
- 发布产物引用未包含的资源。

因此，Workspace 测试不能代替真实安装测试。

### 13.2 Package Tarball 验证

每个发布包必须经过：

1. 构建。
2. 生成 Package Tarball。
3. 检查 Tarball 文件清单。
4. 在隔离测试项目安装。
5. 测试 ESM 导入。
6. 测试 TypeScript 类型解析。
7. 测试公共子路径。
8. 验证 Peer Dependency。
9. 执行最小运行时验证。

### 13.3 独立消费测试

建议建立临时 Consumer Fixture：

```text
internal/test-consumers/
├── core-consumer/
├── react-consumer/
├── vue-consumer/
└── elements-consumer/
```

测试项目必须安装构建后的 Tarball，而不是直接引用 Workspace 源码。

### 13.4 发布产物完整性

每个发布包必须记录：

- Package Name。
- Package Version。
- Tarball Hash。
- 文件清单。
- 构建工具版本。
- Node.js 版本。
- TypeScript 版本。
- 依赖清单。
- 构建时间。
- 测试结果。

---

## 14. Package 版本与发布策略

### 14.1 版本策略

V1.0 推荐采用统一产品版本治理。

Core 和 Adapter 可以具有独立的发布节奏，但必须保证兼容性范围清晰。

初期建议：

- Core 为基础版本主体。
- Adapter 通过 Peer Dependency 声明兼容 Core 的版本范围。
- 不兼容的 Core API 变化必须通过版本升级体现。
- Adapter 不得依赖未发布的 Core 内部实现。

### 14.2 独立发布与统一发布

允许两种发布方式：

| 策略 | 优点 | 风险 |
|---|---|---|
| 统一版本 | 兼容关系清晰 | 无变化的包也可能需要同步发布 |
| 独立版本 | 发布灵活 | 兼容矩阵和依赖治理复杂 |

V1.0 不强制最终采用哪一种方式。

在实际发布频率和依赖关系明确之前，应优先保证版本兼容性可验证。

### 14.3 版本变更管理

公共 API 变化必须关联：

- 变更说明。
- 兼容性判断。
- 影响 Package。
- 迁移建议。
- 测试证据。
- 发布版本。

可评估 Changesets 等版本管理方案，但引入前必须通过工具选型评估，不将其视为强制依赖。

---

## 15. 依赖安全与许可证治理

### 15.1 依赖安全

依赖治理至少包括：

- 已知漏洞检查。
- 依赖更新检查。
- 锁文件完整性。
- 供应链风险评估。
- 发布产物审查。
- 高风险依赖人工审批。

### 15.2 许可证

每个直接依赖必须明确许可证。

对于传递依赖，应建立可追踪的许可证清单。

不得引入与产品许可证冲突或存在重大法律风险的依赖。

### 15.3 软件物料清单

可在后续阶段引入 SBOM。

SBOM 应能够关联：

- 产品版本。
- Package。
- 直接依赖。
- 传递依赖。
- 版本。
- 许可证。
- 来源信息。

本规范不要求 V1.0 必须已经具备完整 SBOM 自动化能力。

---

## 16. 错误与违规治理

| 编号 | 违规情况 | 处理要求 |
|---|---|---|
| GAQ-MPD-001 | Package 循环依赖 | 阻止合并 |
| GAQ-MPD-002 | Core 依赖 UI 框架 | 阻止合并 |
| GAQ-MPD-003 | Adapter 之间交叉依赖 | 阻止合并 |
| GAQ-MPD-004 | 跨包深层导入 | 阻止合并 |
| GAQ-MPD-005 | Internal Package 意外发布 | 阻止发布 |
| GAQ-MPD-006 | Exports 指向不存在文件 | 阻止发布 |
| GAQ-MPD-007 | Tarball 缺失必要文件 | 阻止发布 |
| GAQ-MPD-008 | 未声明直接依赖 | 阻止合并 |
| GAQ-MPD-009 | Lockfile 与 Manifest 不一致 | 阻止合并 |
| GAQ-MPD-010 | 未经批准修改公共 Package 边界 | 进入架构审查 |

---

## 17. 测试与验收标准

### 17.1 Monorepo 验收

| 编号 | 验收标准 |
|---|---|
| MPD-001 | 根 Workspace 能够正确发现全部官方 Package |
| MPD-002 | 根 Workspace 能够正确发现内部工程 Package |
| MPD-003 | Example 不参与官方 Package 发布 |
| MPD-004 | Internal Package 默认不可发布 |
| MPD-005 | Lockfile 能够完整描述依赖关系 |
| MPD-006 | CI 能够执行锁定安装 |
| MPD-007 | Workspace Manifest 不存在无效引用 |

### 17.2 Package Boundary 验收

| 编号 | 验收标准 |
|---|---|
| MPD-008 | Core 不依赖 React |
| MPD-009 | Core 不依赖 Vue |
| MPD-010 | Core 不依赖 Elements |
| MPD-011 | React Adapter 依赖 Core 公共 API |
| MPD-012 | Vue Adapter 依赖 Core 公共 API |
| MPD-013 | Elements Adapter 依赖 Core 公共 API |
| MPD-014 | 官方 Adapter 不存在相互依赖 |
| MPD-015 | Package 之间不存在循环依赖 |
| MPD-016 | 跨包不存在未经授权的深层导入 |

### 17.3 Dependency 验收

| 编号 | 验收标准 |
|---|---|
| MPD-017 | 直接依赖均有 Manifest 声明 |
| MPD-018 | Peer Dependency 范围明确 |
| MPD-019 | Optional Dependency 有明确能力降级策略 |
| MPD-020 | 新增依赖经过准入评估 |
| MPD-021 | 依赖版本变化能够被 CI 检测 |
| MPD-022 | 许可证信息可追踪 |
| MPD-023 | 已知高风险漏洞能够触发质量门禁 |

### 17.4 Build 与发布验收

| 编号 | 验收标准 |
|---|---|
| MPD-024 | Build Graph 与依赖 DAG 一致 |
| MPD-025 | 无依赖任务可以并行执行 |
| MPD-026 | 构建失败能够正确阻止下游任务 |
| MPD-027 | 官方 Package 可以独立构建 |
| MPD-028 | Package Exports 指向真实产物 |
| MPD-029 | 类型声明包含在发布产物中 |
| MPD-030 | Package Tarball 文件清单符合白名单 |
| MPD-031 | 隔离 Consumer 可以安装 Core Tarball |
| MPD-032 | 隔离 Consumer 可以安装 Adapter Tarball |
| MPD-033 | ESM 导入验证通过 |
| MPD-034 | TypeScript 类型解析验证通过 |
| MPD-035 | 发布产物不包含内部测试工具和敏感文件 |

---

## 18. 分阶段实施计划

### MPD-M1：Monorepo 基础治理

- 建立统一仓库目录。
- 配置 NPM Workspaces。
- 建立根 Manifest。
- 建立统一 Lockfile。
- 统一基础工程配置。

交付：可稳定安装和识别 Workspace 的 Monorepo。

### MPD-M2：Package Boundary 建立

- 建立 Core Package。
- 建立 React/Vue/Elements Adapter Package。
- 明确依赖方向。
- 建立公共入口。
- 禁止跨包深层导入。

交付：清晰的官方 Package 依赖 DAG。

### MPD-M3：Dependency Governance

- 建立依赖准入规则。
- 建立 Peer Dependency 规范。
- 建立循环依赖检查。
- 建立架构边界自动检查。
- 建立许可证与安全审查。

交付：可自动验证的依赖治理体系。

### MPD-M4：Build Graph 与独立消费验证

- 建立依赖驱动的构建顺序。
- 建立 Package Tarball。
- 建立独立 Consumer Fixture。
- 验证 ESM 与类型声明。
- 验证 Package 文件完整性。

交付：能够模拟真实 NPM 消费场景的验证体系。

### MPD-M5：发布治理集成

- 建立 Package 版本策略。
- 建立发布前检查。
- 建立依赖变更报告。
- 建立发布产物追踪。
- 与 GAQ-10 后续发布治理规范集成。

交付：具备稳定演进和发布基础的工程结构。

---

## 19. 禁止事项

1. 禁止 Core 依赖任何 UI Framework Adapter。
2. 禁止 Adapter 之间直接依赖。
3. 禁止跨 Package 引用对方源码目录。
4. 禁止通过深层导入访问其他 Package 内部实现。
5. 禁止把测试工具和 Fixture 引入生产依赖。
6. 禁止把内部 Workspace 默认发布到 NPM。
7. 禁止没有独立价值的源码目录过度拆包。
8. 禁止以 Workspace 联调成功替代 Tarball 独立消费验证。
9. 禁止构建顺序与依赖 DAG 不一致。
10. 禁止未经审查升级核心运行时依赖。
11. 禁止把未经验证的版本兼容范围写成已支持能力。
12. 禁止以依赖工具替代架构边界设计。

---

## 20. 架构决策记录

### ADR-MPD-001：Monorepo 管理模式

决策：V1.0 采用单一官方 Monorepo。

状态：Proposed。

### ADR-MPD-002：Workspace 工具

决策：V1.0 优先采用 NPM Workspaces。

状态：Proposed。

### ADR-MPD-003：官方 Package 划分

决策：Core、React、Vue、Elements 分别作为独立 Package。

状态：Proposed。

### ADR-MPD-004：Core 框架无关性

决策：Core 不依赖 React、Vue 或 Elements。

状态：Proposed。

### ADR-MPD-005：Adapter 依赖方向

决策：Adapter 依赖 Core，Adapter 之间不建立依赖。

状态：Proposed。

### ADR-MPD-006：跨包 API 访问

决策：跨包只能通过显式公共 API 访问。

状态：Proposed。

### ADR-MPD-007：独立消费验证

决策：每个发布包必须经过 Tarball 隔离安装验证。

状态：Proposed。

### ADR-MPD-008：Package 版本治理

决策：版本策略暂不强制统一版本或独立版本，后续依据发布实践确定。

状态：Proposed。

---

## 21. 规范冻结建议

建议将以下内容作为后续工程实现的基础约束：

1. 单一官方 Monorepo。
2. Core 与 Framework Adapter 独立 Package。
3. Core 保持框架无关。
4. Adapter 只依赖 Core 公共 API。
5. Package 之间禁止循环依赖。
6. 跨包禁止深层源码导入。
7. 内部工程包默认不可发布。
8. 发布包必须经过 Tarball 独立消费验证。
9. 构建顺序由依赖 DAG 决定。
10. 依赖变更必须经过自动化检查。

本规范当前状态为 Proposed。

只有在仓库结构、Package Manifest、依赖图、构建流程和独立消费验证完成实际落地后，才能将相应条款标记为 Implemented 或 Verified。

---

**文档结束**

