
# GAQ-10-03：构建系统、编译配置与产物治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-03 |
| 规范名称 | 构建系统、编译配置与产物治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-10-01、GAQ-10-02 |
| 适用范围 | Build System、Compiler、Bundler、TypeScript、Artifact、Source Map |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的构建系统、编译配置、模块格式、产物组织、资源处理及构建验证要求。

核心目标是建立一套可重复、可追踪、可验证的构建体系，使每个官方 Package 都能从源码稳定生成符合发布契约的产物。

本规范重点解决：

1. 如何组织统一构建系统。
2. 如何区分 TypeScript 编译、模块打包和资源处理。
3. 如何为不同 Package 定义一致的构建契约。
4. 如何支持 ESM、类型声明和必要的兼容输出。
5. 如何处理 Worker、Web Worker、WGSL、Shader、静态资源等特殊产物。
6. 如何保证构建结果可重复、可追踪。
7. 如何验证发布产物而不只验证源码。

### 1.1 核心原则

- Build Contract First：先定义产物契约，再确定构建工具。
- Reproducible Build：相同输入应产生可解释、可验证的构建结果。
- Package Isolation：每个 Package 有明确的构建边界。
- Dependency-aware Build：构建顺序遵循 Package 依赖图。
- Explicit Module Format：模块格式必须显式声明。
- Type-safe Distribution：类型声明属于正式交付产物。
- Asset Integrity：静态资源必须可定位、可加载、可追踪。
- No Hidden Runtime Dependency：构建不得隐式引入未声明的运行时依赖。

---

## 2. 构建体系总体架构

### 2.1 构建系统分层

构建系统划分为六个职责层：

| 层级 | 组件 | 职责 |
|---|---|---|
| L1 | Build Configuration | 管理构建配置 |
| L2 | Build Orchestrator | 管理任务和依赖顺序 |
| L3 | Compiler | 执行语言编译与类型声明生成 |
| L4 | Bundler | 执行模块打包与代码优化 |
| L5 | Asset Pipeline | 处理静态资源与特殊文件 |
| L6 | Artifact Validator | 验证最终产物 |

### 2.2 构建架构

```mermaid
flowchart TD
    SOURCE["Source Code"]
    CONFIG["Build Configuration"]
    ORCHESTRATOR["Build Orchestrator"]

    COMPILER["TypeScript Compiler"]
    BUNDLER["Module Bundler"]
    ASSET["Asset Pipeline"]

    ARTIFACT["Build Artifacts"]
    VALIDATOR["Artifact Validator"]
    PACKAGE["Package Tarball"]

    SOURCE --> ORCHESTRATOR
    CONFIG --> ORCHESTRATOR

    ORCHESTRATOR --> COMPILER
    ORCHESTRATOR --> BUNDLER
    ORCHESTRATOR --> ASSET

    COMPILER --> ARTIFACT
    BUNDLER --> ARTIFACT
    ASSET --> ARTIFACT

    ARTIFACT --> VALIDATOR
    VALIDATOR --> PACKAGE
```

### 2.3 职责边界

Compiler 负责：

- TypeScript 语法转换。
- 类型检查。
- 类型声明生成。
- 模块语法转换（仅在明确配置时）。

Bundler 负责：

- 模块依赖解析。
- 模块合并。
- Tree Shaking。
- Code Splitting。
- 环境常量替换。
- 产物格式生成。

Asset Pipeline 负责：

- Worker 入口处理。
- WGSL 与 Shader 资源处理。
- 图片及其他静态资源。
- 资源路径与资源清单。
- 必要的资源复制。

Artifact Validator 负责：

- 文件完整性。
- 导出路径有效性。
- 模块格式验证。
- 类型声明验证。
- 资源引用验证。
- Package 消费验证。

这些职责可以由同一工具承担，但逻辑边界必须保持清晰。

---

## 3. 构建工具选型原则

### 3.1 工具选择约束

构建工具必须支持：

- TypeScript。
- ESM。
- Tree Shaking。
- 多入口构建。
- 类型声明生成或与声明生成工具协作。
- Worker 入口处理。
- 静态资源管理。
- Source Map。
- 多 Package 构建。
- 自动化 CI。
- 可重复构建。

### 3.2 推荐技术方向

V1.0 可采用以下组合进行评估：

| 能力 | 候选工具 | 选择原则 |
|---|---|---|
| TypeScript 编译 | TypeScript Compiler | 类型检查与声明生成 |
| Library Bundling | tsup / Rollup / Vite Library Mode | 按产物需求选择 |
| Build Orchestration | NPM Scripts 或任务编排工具 | 初期保持简单 |
| Dependency Analysis | 静态依赖分析工具 | 自动检查边界 |
| Artifact Inspection | npm pack / 自定义脚本 | 验证发布产物 |

本规范不冻结具体 Bundler。

最终选型应通过实际 PoC 验证以下指标：

1. 多入口构建能力。
2. ESM 输出正确性。
3. 类型声明正确性。
4. Worker 入口处理能力。
5. Shader/WGSL 资源处理能力。
6. Tree Shaking 效果。
7. 构建速度。
8. Source Map 可用性。
9. Package Tarball 完整性。
10. 长期维护成本。

### 3.3 避免工具职责混淆

不得将以下概念混为一谈：

- TypeScript 类型检查不等于构建。
- 类型声明生成不等于 JavaScript 编译。
- Bundler 成功不等于 Package 可安装。
- Workspace 联调成功不等于独立消费成功。
- Tree Shaking 成功不等于 Bundle 一定最小。
- 构建成功不等于运行时行为正确。

---

## 4. Build Configuration 治理

### 4.1 配置分层

构建配置分为：

1. Repository Configuration。
2. Shared Build Configuration。
3. Package Build Configuration。
4. Environment Configuration。
5. Release Configuration。

### 4.2 Repository Configuration

根目录统一管理：

```text
config/
├── typescript/
├── bundler/
├── lint/
└── build/
```

该结构为建议形式，实际配置可以采用根配置文件和各 Package 配置文件组合实现。

### 4.3 Shared Configuration

共享配置负责：

- Target。
- Module Format。
- Source Map。
- External Dependencies。
- Declaration Strategy。
- Asset Handling。
- Environment Definitions。
- Output Naming。
- Build Validation。

共享配置不得强制覆盖 Package 特有的合理需求。

### 4.4 Package Configuration

每个 Package 必须显式声明：

- Entry Points。
- Output Formats。
- External Dependencies。
- Type Declaration Entry。
- Asset Dependencies。
- Build Target。
- Side Effects。
- Package Exports。

### 4.5 配置继承

推荐采用：

```text
Repository Base
    ↓
Shared Build Preset
    ↓
Package Build Config
    ↓
Environment Overrides
```

配置覆盖必须具有明确优先级。

禁止通过多个配置文件重复定义同一选项而不说明最终生效值。

---

## 5. TypeScript 编译基线

### 5.1 编译目标

TypeScript 编译目标应与产品声明的运行环境相匹配。

必须分别考虑：

- Browser Runtime。
- Worker Runtime。
- Node.js Build Tooling。
- Type Declaration Consumer。

不能为了统一配置而把所有环境的类型定义混在同一个编译上下文中。

### 5.2 推荐配置

以下配置作为 V1.0 候选基线：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "noEmitOnError": true
  }
}
```

最终选项必须根据实际编译链验证。

### 5.3 Strict Type Checking

官方 Package 应统一启用严格类型检查。

重点包括：

- `strictNullChecks`
- `strictFunctionTypes`
- `noImplicitAny`
- `noImplicitThis`
- `useUnknownInCatchVariables`
- `exactOptionalPropertyTypes`（评估后统一采用）
- `noUncheckedIndexedAccess`（评估后统一采用）

不得通过全局关闭严格模式解决局部类型问题。

### 5.4 环境类型隔离

浏览器代码和 Worker 代码必须使用适当的 TypeScript Library 定义。

禁止：

- 为方便编译而在所有代码中同时引入不必要的 Node 类型。
- 将浏览器全局对象当作 Node 全局对象使用。
- 假设 Worker 环境具备 DOM API。
- 在模块顶层无条件访问 `window`、`document` 或 GPU 对象。

### 5.5 类型检查与声明生成分离

建议在构建流程中明确区分：

```text
Type Check
    ↓
JavaScript Build
    ↓
Declaration Build
    ↓
Declaration Validation
```

允许工具在内部合并执行，但验收结果必须能够区分各阶段。

---

## 6. 模块格式与运行环境

### 6.1 ESM 基线

V1.0 官方 Package 优先采用 ESM。

要求：

- `package.json` 显式声明模块类型。
- `exports` 明确入口。
- 导入路径符合目标运行环境。
- 依赖项符合 ESM 兼容要求。
- 不依赖 Node.js 专有模块才能运行浏览器 Core。

### 6.2 CommonJS 兼容

是否提供 CommonJS 输出，应根据目标消费者和生态需求决定。

不允许为了形式上的双格式支持而生成未经验证的 CJS 产物。

如提供 CJS：

- 必须有独立导出条件。
- 必须验证依赖兼容性。
- 必须验证动态导入行为。
- 必须验证类型声明解析。
- 必须在文档中明确支持范围。

### 6.3 浏览器与 Worker 入口

Worker 入口必须作为独立构建目标管理。

示例逻辑结构：

```text
src/
├── index.ts
├── worker/
│   ├── compute.worker.ts
│   └── render.worker.ts
└── platform/
    └── worker-factory.ts
```

Worker 入口不得被错误地合并到普通主线程入口中。

Worker URL 的生成和加载方式必须与 Bundler 的实际输出策略一致。

---

## 7. 官方 Package 构建契约

### 7.1 Core 构建契约

Core 必须生成：

- JavaScript 运行时产物。
- TypeScript 类型声明。
- Source Map（按发布策略决定是否包含）。
- 公共 API 入口。
- 必要的 Worker 产物。
- 必要的 Shader/WGSL 资源。
- 构建元数据。

Core 不得在生产产物中包含：

- 测试代码。
- Mock。
- 测试 Fixture。
- 示例应用。
- 开发脚本。
- 未声明的调试依赖。

### 7.2 React Adapter 构建契约

必须生成：

- React Adapter JavaScript。
- 类型声明。
- 公共组件和 Hooks 导出。
- 对 Core 的外部依赖声明。

React 不应被重复打包进 Adapter 产物。

### 7.3 Vue Adapter 构建契约

必须生成：

- Vue Adapter JavaScript。
- 类型声明。
- Composable 与组件导出。
- 对 Core 的外部依赖声明。

Vue 不应被重复打包进 Adapter 产物。

### 7.4 Elements Adapter 构建契约

必须生成：

- Custom Element 实现。
- 显式注册入口。
- 可选自动注册入口。
- 类型声明。
- Custom Event 类型声明。

自动注册入口必须与无副作用的普通入口分离。

### 7.5 Package 构建矩阵

| Package | JavaScript | Types | Worker | 特殊资源 |
|---|---|---|---|---|
| Core | 必须 | 必须 | 按功能需要 | WGSL/Shader 等 |
| React | 必须 | 必须 | 不直接拥有 | 可选 CSS |
| Vue | 必须 | 必须 | 不直接拥有 | 可选 CSS |
| Elements | 必须 | 必须 | 不直接拥有 | 可选 CSS |

---

## 8. 产物目录与命名

### 8.1 统一输出目录

建议每个官方 Package 采用：

```text
packages/core/
├── src/
├── dist/
│   ├── index.js
│   ├── index.d.ts
│   ├── index.js.map
│   ├── worker/
│   └── assets/
└── package.json
```

`dist/` 为构建生成目录，不作为人工维护源码目录。

### 8.2 文件命名

要求：

- 文件名稳定。
- 入口路径与 Exports 对应。
- 不依赖构建时随机文件名作为公共 API。
- 资源 Hash 命名仅用于内部资源或明确支持的资源路径。
- 不得在公共 API 中暴露不稳定的内部 Chunk 文件名。

### 8.3 构建清理

构建开始前必须清理目标 Package 的过期产物。

清理操作不得误删：

- 源码。
- 手工维护文档。
- 用户数据。
- 其他 Package 的产物。

推荐每个 Package 独立管理输出目录。

---

## 9. Tree Shaking 与 Bundle 优化

### 9.1 Tree Shaking

必须避免无意义的副作用阻止 Tree Shaking。

要求：

- 公共模块优先采用静态 ESM Import/Export。
- 明确模块副作用。
- 避免不必要的全局注册。
- 避免入口导入时创建 Runtime。
- 避免入口导入时初始化 GPU、Worker 或 Canvas。
- 避免不必要的模块级可变状态。

### 9.2 Side Effects

`sideEffects` 必须与实际代码一致。

存在以下行为的模块需要特别审查：

- Custom Element 自动注册。
- 全局事件监听。
- CSS 导入。
- 全局 Polyfill。
- 模块加载时的资源创建。
- 全局变量修改。

### 9.3 Bundle 分析

构建系统应支持分析：

- 总产物体积。
- Gzip/Brotli 体积。
- 模块贡献。
- 重复依赖。
- 动态 Chunk。
- Worker Bundle。
- Shader 与静态资源体积。

体积预算应在真实基线测量后建立，不得在未测量时将估计数字标记为已达成指标。

### 9.4 按需加载

大型或非必要功能可采用动态导入。

候选对象：

- 非默认 Renderer。
- 大型资源处理能力。
- 可选扩展。
- 示例和开发诊断工具。

动态加载不得破坏核心 API 的确定性和错误语义。

---

## 10. Worker 与特殊资源构建

### 10.1 Worker 构建

Worker 必须有明确入口和输出策略。

必须验证：

- Worker 入口能够独立解析。
- Worker 产物没有错误引用主线程专属全局对象。
- Worker 依赖完整。
- Worker 加载 URL 正确。
- CSP 和部署路径兼容性有明确说明。

### 10.2 OffscreenCanvas

OffscreenCanvas 相关代码应按能力检测使用。

构建时不能假定所有目标浏览器都支持 OffscreenCanvas。

Worker 渲染与主线程渲染必须能够通过不同执行路径构建和验证。

### 10.3 WGSL 与 Shader

WGSL 和 Shader 资源必须明确采用：

- 内联字符串。
- 独立静态资源。
- 构建时转换模块。

具体策略由实现决定。

无论采用哪种方式，都必须保证：

- 资源内容完整。
- 资源版本可追踪。
- 路径在发布后仍然有效。
- 资源更新能够触发正确构建。
- Shader 编译错误能够被定位。

### 10.4 静态资源

资源处理必须区分：

- Source Asset。
- Build Asset。
- Runtime Asset。
- Generated Asset。

资源 URL 不得依赖本地开发目录结构。

---

## 11. Source Map 与调试产物

### 11.1 Source Map

Source Map 用于将构建产物映射回源码。

必须保证：

- 映射路径有效。
- 源文件信息与实际版本一致。
- 发布产物不会错误引用本地绝对路径。
- 不包含不应公开的敏感源码信息。

### 11.2 发布策略

Source Map 可以采用：

- 随包发布。
- 单独归档。
- 仅在开发和诊断环境保留。

选择应结合产品调试、发布体积及源码暴露策略确定。

### 11.3 调试信息

生产构建必须明确控制：

- Debug Logging。
- Development Assertion。
- Profiling Hook。
- Source Map。
- 内部诊断入口。

不能依赖简单删除所有字符串的方式移除调试能力。

---

## 12. Environment 与 Build Mode

### 12.1 构建模式

至少区分：

| 模式 | 用途 |
|---|---|
| Development | 本地开发 |
| Test | 自动化测试 |
| Production | 正式分发 |
| Analysis | Bundle 分析 |
| Debug | 内部诊断 |

### 12.2 环境变量

构建环境变量必须：

- 显式声明。
- 具有类型或 Schema。
- 区分构建期与运行期配置。
- 不包含秘密信息。
- 不通过任意全局替换注入未验证代码。

### 12.3 Development 与 Production 一致性

Development 可以包含：

- 更详细的诊断。
- 更严格的运行时断言。
- 更完整的 Source Map。
- 更友好的错误信息。

但不得在两种模式中改变核心领域语义。

---

## 13. 构建任务模型与依赖调度

### 13.1 Build Task

定义统一构建任务模型：

```ts
interface BuildTaskDescriptor {
  taskId: string;
  packageName: string;
  taskType:
    | "typecheck"
    | "compile"
    | "bundle"
    | "declarations"
    | "assets"
    | "validate";
  dependencies: string[];
  inputs: string[];
  outputs: string[];
}
```

### 13.2 任务状态

```text
Pending
  ↓
Ready
  ↓
Running
  ↓
Completed

Running → Failed
Pending → Cancelled
Ready → Cancelled
```

### 13.3 构建顺序

构建必须遵循 GAQ-10-02 定义的 Package Dependency DAG。

典型执行：

```text
Validate Configuration
        ↓
Type Check Core
        ↓
Build Core
        ↓
Build Adapters
        ↓
Build Examples
        ↓
Validate Artifacts
```

Core 构建完成后，互相独立的 Adapter 构建任务可以并行执行。

### 13.4 失败处理

任何必要构建任务失败：

- 必须标记失败。
- 必须阻止依赖任务继续。
- 必须保留错误信息。
- 必须能够定位 Package 和 Task。
- 不得生成伪成功的最终构建状态。

### 13.5 增量构建

增量构建必须识别：

- 源码变化。
- 配置变化。
- 依赖变化。
- 资源变化。
- 类型声明变化。
- 构建工具版本变化。

缓存失效必须能够解释。

---

## 14. 可重复构建与产物追踪

### 14.1 构建输入

构建输入至少包含：

- Git Commit。
- Source Tree。
- Package Manifest。
- Lockfile。
- Build Configuration。
- Toolchain Version。
- Environment Parameters。
- External Assets。

### 14.2 Build Manifest

每次正式构建应生成构建清单：

```ts
interface BuildManifest {
  product: string;
  packageName: string;
  packageVersion: string;
  sourceRevision: string;
  buildId: string;
  buildTimestamp: string;
  toolchain: Record<string, string>;
  inputHash: string;
  artifactHash: string;
}
```

### 14.3 Hash 校验

产物 Hash 用于：

- 文件完整性验证。
- 构建结果追踪。
- 发布包比对。
- 供应链审查。

不能仅凭 Hash 一致就断言构建过程安全。

### 14.4 可重复性等级

定义：

| 等级 | 说明 |
|---|---|
| B0 | 构建可以成功 |
| B1 | 输入与工具链可追踪 |
| B2 | 相同输入产生语义等价产物 |
| B3 | 产物字节级一致 |

V1.0 应优先达到 B1，并逐步提升 B2。

B3 需要额外控制时间戳、文件顺序、绝对路径及构建环境，不作为未经验证的默认承诺。

---

## 15. 构建质量门禁

### 15.1 基础门禁

每次 PR 至少执行：

1. Manifest Validation。
2. Type Check。
3. Dependency Boundary Check。
4. Package Build。
5. Declaration Validation。
6. Artifact Validation。
7. Unit Test。

### 15.2 发布门禁

正式发布前必须执行：

1. 完整构建。
2. Package Tarball 生成。
3. Tarball 文件清单检查。
4. ESM 导入测试。
5. TypeScript 消费测试。
6. Worker 加载验证。
7. 静态资源路径验证。
8. 运行时最小集成测试。
9. 构建元数据生成。
10. 发布产物 Hash 记录。

### 15.3 门禁状态

```text
Pending
Passed
Failed
Blocked
Skipped
```

Skipped 必须说明原因，不得等价于 Passed。

---

## 16. 测试与验收标准

### 16.1 构建配置

| 编号 | 验收标准 |
|---|---|
| BLD-001 | 所有官方 Package 具有明确构建配置 |
| BLD-002 | 共享配置具有唯一治理来源 |
| BLD-003 | Package 配置不会隐式覆盖公共规则 |
| BLD-004 | Development 与 Production 配置可区分 |
| BLD-005 | 构建环境变量具有明确声明 |
| BLD-006 | 构建工具版本可追踪 |

### 16.2 编译与模块格式

| 编号 | 验收标准 |
|---|---|
| BLD-007 | Core 类型检查通过 |
| BLD-008 | React Adapter 类型检查通过 |
| BLD-009 | Vue Adapter 类型检查通过 |
| BLD-010 | Elements Adapter 类型检查通过 |
| BLD-011 | 官方 Package 正确生成 ESM |
| BLD-012 | 类型声明完整生成 |
| BLD-013 | 声明入口与 Exports 一致 |
| BLD-014 | 环境类型没有错误混用 |
| BLD-015 | 编译错误能够阻止构建成功 |

### 16.3 产物与资源

| 编号 | 验收标准 |
|---|---|
| BLD-016 | Core 产物包含必要运行时文件 |
| BLD-017 | Adapter 产物不重复打包宿主框架 |
| BLD-018 | Worker 入口能够正确构建 |
| BLD-019 | Worker URL 在发布环境有效 |
| BLD-020 | WGSL/Shader 资源完整 |
| BLD-021 | 静态资源引用路径有效 |
| BLD-022 | 过期构建产物不会污染新构建 |
| BLD-023 | 测试代码不进入生产产物 |

### 16.4 优化与可追踪性

| 编号 | 验收标准 |
|---|---|
| BLD-024 | Tree Shaking 行为经过验证 |
| BLD-025 | Side Effects 声明与真实代码一致 |
| BLD-026 | Bundle 分析可以识别主要体积来源 |
| BLD-027 | Source Map 路径有效 |
| BLD-028 | Build Manifest 完整 |
| BLD-029 | 构建输入和产物 Hash 可追踪 |
| BLD-030 | 构建任务顺序符合依赖 DAG |
| BLD-031 | 无依赖任务支持并行 |
| BLD-032 | 失败任务能够阻止下游任务 |
| BLD-033 | 增量构建缓存失效规则明确 |
| BLD-034 | 发布 Tarball 可以独立消费 |
| BLD-035 | 正式构建结果可追踪至源代码版本 |

---

## 17. 分阶段实施计划

### BLD-M1：构建配置基线

- 确定 TypeScript 配置。
- 建立共享构建配置。
- 建立 Package 构建入口。
- 统一构建脚本。
- 明确开发与生产模式。

交付：可执行的统一构建配置。

### BLD-M2：官方 Package 构建

- 建立 Core 构建。
- 建立 React/Vue/Elements 构建。
- 建立类型声明生成。
- 建立 Package Exports 对应关系。

交付：四个官方 Package 的基础产物。

### BLD-M3：特殊资源处理

- 建立 Worker 构建。
- 建立 Shader/WGSL 处理。
- 建立静态资源管理。
- 建立资源路径验证。

交付：特殊资源可正确分发的构建体系。

### BLD-M4：构建质量门禁

- 建立类型检查。
- 建立产物验证。
- 建立 Tarball 验证。
- 建立隔离 Consumer。
- 建立 CI 构建门禁。

交付：可自动验证的构建质量体系。

### BLD-M5：构建追踪与优化

- 建立 Build Manifest。
- 建立 Hash 追踪。
- 建立 Bundle 分析。
- 建立增量构建。
- 评估可重复构建能力。

交付：可追踪、可优化、可审计的构建体系。

---

## 18. 禁止事项

1. 禁止将 Type Check 等同于 Build。
2. 禁止只验证源码而不验证最终产物。
3. 禁止将 React/Vue 打包进 Adapter 的常规产物。
4. 禁止在主线程入口中无条件初始化 Worker。
5. 禁止在模块导入阶段创建 GPU、Canvas 或 Runtime 实例。
6. 禁止通过构建配置掩盖环境兼容性问题。
7. 禁止未经验证声明 Tree Shaking 已生效。
8. 禁止未经验证声明构建可重复。
9. 禁止发布引用本地绝对路径的产物。
10. 禁止让内部测试代码进入生产包。
11. 禁止构建失败后仍然发布旧的或不完整的产物。
12. 禁止忽略 Shader/WGSL 等特殊资源的完整性检查。
13. 禁止在没有明确策略的情况下混用 ESM 与 CommonJS。
14. 禁止通过删除 Lockfile 解决构建依赖问题。

---

## 19. 架构决策记录

### ADR-BLD-001：构建体系分层

决策：Compiler、Bundler、Asset Pipeline、Artifact Validator 在逻辑上分离。

状态：Proposed。

### ADR-BLD-002：TypeScript 编译基线

决策：官方 Package 采用统一严格类型检查基线。

状态：Proposed。

### ADR-BLD-003：模块格式

决策：V1.0 优先采用 ESM。

状态：Proposed。

### ADR-BLD-004：类型声明

决策：类型声明属于正式发布产物。

状态：Proposed。

### ADR-BLD-005：特殊资源

决策：Worker、WGSL、Shader 等作为明确的构建目标管理。

状态：Proposed。

### ADR-BLD-006：构建任务调度

决策：构建顺序由 Package Dependency DAG 决定。

状态：Proposed。

### ADR-BLD-007：产物验证

决策：正式发布必须经过 Tarball 独立消费验证。

状态：Proposed。

### ADR-BLD-008：构建可重复性

决策：先建立输入与产物追踪，再逐步提高可重复构建等级。

状态：Proposed。

---

## 20. 规范冻结建议

建议冻结以下工程原则：

1. 构建体系采用职责分层。
2. TypeScript 类型检查与 JavaScript 构建分离治理。
3. ESM 作为 V1.0 默认模块格式。
4. 类型声明是正式交付产物。
5. Worker 与特殊资源具有独立构建契约。
6. 构建顺序遵循 Package 依赖 DAG。
7. 发布前必须验证 Tarball。
8. 每次正式构建必须具有可追踪的构建元数据。

具体 Bundler、构建编排工具和最终编译参数仍需通过实际 PoC 确定。

本规范状态为 Proposed，不代表构建系统已经落地或相关构建指标已经验证。

---

**文档结束**
