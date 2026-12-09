# GAQ-07-03：Plugin API、Extension Contract 与开发规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-03 |
| 规范名称 | Plugin API、Extension Contract 与开发规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-07-01、GAQ-07-02、GAQ-01-01、GAQ-01-02、GAQ-02-01～06、GAQ-04-01、GAQ-05-01 |
| 适用范围 | Plugin API、Extension Contract、扩展接口、开发规范、类型定义、契约测试 |

---

## 1. 概述

### 1.1 建设背景

Generative Geometric Art Engine 需要在保持核心架构稳定的前提下，支持第三方和内部扩展。

扩展能力可能涉及：

- 新的 Geometry 算法。
- 新的 Pattern 生成器。
- 新的 Layout 策略。
- 新的 Motion 算法。
- 新的 Color Palette 与色彩生成器。
- 新的 Material 类型。
- 新的 Renderer Backend。
- 新的资源处理器。
- 新的工具和诊断能力。

如果扩展直接访问 Runtime 内部实现，将导致核心模块与扩展模块形成紧耦合，增加升级成本，并破坏引擎内部的生命周期、资源所有权和语义一致性。

因此，需要建立统一的 Plugin API 和 Extension Contract。

### 1.2 建设目标

1. 建立稳定的 Plugin 开发接口。
2. 建立统一的 Extension Contract。
3. 规范 Plugin Descriptor 和 Manifest。
4. 规范 Plugin 类型和能力声明。
5. 建立标准生命周期契约。
6. 建立统一上下文、服务和资源访问模型。
7. 建立异步执行、错误传播和取消机制。
8. 规范六层语义扩展接口。
9. 规范 Renderer、Worker 等特殊扩展接口。
10. 建立类型安全、版本兼容和契约测试体系。

### 1.3 非目标

本规范不负责：

- Plugin 安装包的分发实现。
- Marketplace 的检索和交易。
- Plugin 沙箱的底层实现。
- Plugin 权限策略的完整设计。
- Plugin Registry 的完整实现。
- Runtime 内部 Pipeline 的重新定义。
- Renderer Backend 的具体渲染实现。

相关内容由 GAQ-07 后续规范及 GAQ-01、GAQ-04、GAQ-05 系列负责。

---

## 2. 核心设计原则

### 2.1 Contract First

Plugin 必须通过公开 Extension Contract 与引擎交互。

禁止直接依赖未公开的 Runtime 内部对象。

### 2.2 最小能力暴露

Plugin 只能访问其声明并获准使用的能力。

禁止默认向所有 Plugin 暴露完整 Runtime、Scene、Renderer 或 Worker 管理器。

### 2.3 生命周期统一

所有 Plugin 必须遵循统一的生命周期协议。

引擎必须能够判断 Plugin 当前处于何种状态，并对初始化失败、运行错误和卸载执行确定性处理。

### 2.4 语义边界明确

不同类型的 Plugin 必须遵循对应领域的输入输出契约。

例如：

- Geometry Plugin 输出 Geometry Result。
- Pattern Plugin 输出 Pattern Result。
- Color Plugin 输出 Color Result。
- Material Plugin 输出 Material Descriptor。
- Renderer Plugin 实现 Renderer Contract。

禁止通过 Plugin 直接绕过 Semantic Pipeline。

### 2.5 可演进性

Extension Contract 必须具有独立版本。

核心 API 的新增、废弃和删除必须遵循兼容性治理。

### 2.6 可测试性

Plugin 必须能够脱离完整应用环境进行 Contract Test。

引擎必须提供可复用的 Plugin Test Harness。

---

## 3. Plugin 与 Extension 的关系

### 3.1 概念定义

| 概念 | 定义 |
|---|---|
| Plugin | 一个具有明确身份、依赖和生命周期的可执行扩展单元 |
| Extension | 引擎允许扩展的能力接口和扩展点 |
| Extension Contract | Plugin 与引擎之间的接口和行为约定 |
| Plugin API | 扩展开发者使用的公共类型、接口和服务 |
| Plugin Runtime | Plugin 的加载、初始化、执行和销毁环境 |
| Plugin Context | Plugin 生命周期内可访问的受限上下文 |

### 3.2 关系模型

```text
Generative Art Engine
    |
    +-- Extension API
    |     |
    |     +-- Extension Contract
    |     +-- Public Types
    |     +-- Capability Interfaces
    |     +-- Service Interfaces
    |
    +-- Plugin Runtime
    |     |
    |     +-- Plugin Loader
    |     +-- Plugin Manager
    |     +-- Plugin Context
    |     +-- Lifecycle Controller
    |
    +-- Extension Points
          |
          +-- Geometry
          +-- Pattern
          +-- Layout
          +-- Motion
          +-- Color
          +-- Material
          +-- Renderer
          +-- Asset
          +-- Diagnostics
```

Plugin 是 Extension Contract 的实现者。

Extension 是引擎提供的扩展接口。

二者不得混为一谈。

### 3.3 核心依赖方向

```text
Core Domain
    ^
    |
Public Extension API
    ^
    |
Plugin Implementation
```

核心模块定义契约，不依赖具体第三方 Plugin。

第三方 Plugin 依赖公开 API，不依赖核心内部实现。

---

## 4. Plugin 类型体系

### 4.1 Plugin 分类

```ts
type PluginType =
  | "semantic"
  | "renderer"
  | "asset"
  | "algorithm"
  | "diagnostics"
  | "integration";
```

| 类型 | 主要职责 |
|---|---|
| semantic | 扩展六层语义能力 |
| renderer | 提供渲染后端 |
| asset | 提供资源解析与处理能力 |
| algorithm | 提供可复用算法能力 |
| diagnostics | 提供诊断和分析能力 |
| integration | 提供外部系统集成 |

### 4.2 Semantic Plugin

Semantic Plugin 必须声明具体语义层：

```ts
type SemanticLayer =
  | "geometry"
  | "pattern"
  | "layout"
  | "motion"
  | "color"
  | "material";
```

不得声明一个模糊的 Semantic Plugin 并绕过具体领域契约。

### 4.3 Algorithm Plugin

Algorithm Plugin 提供可复用算法能力。

其输入输出必须具有明确类型和确定性要求。

Algorithm Plugin 不自动拥有 Scene 写入权限。

### 4.4 Renderer Plugin

Renderer Plugin 必须实现 GAQ-04-01 定义的 Renderer Contract。

不得通过通用 Plugin API 重新实现一套独立 Renderer 生命周期。

### 4.5 Plugin 类型与能力分离

Plugin Type 表示扩展类别。

Capability 表示 Plugin 实际提供的能力。

一个 Plugin 可以提供多个 Capability，但必须分别声明。

---

## 5. Plugin Manifest 与 Descriptor

### 5.1 Plugin Manifest

每个 Plugin 必须提供 Manifest。

```ts
interface PluginManifest {
  id: string;

  name: string;

  version: string;

  description?: string;

  pluginType: PluginType[];

  contractVersion: string;

  engineVersionRange: string;

  entry: string;

  capabilities: PluginCapabilityDescriptor[];

  dependencies?: PluginDependency[];

  permissions?: string[];

  metadata?: PluginMetadata;
}
```

### 5.2 Plugin ID

Plugin ID 必须全局稳定。

推荐格式：

```text
publisher.plugin-name
```

例如：

```text
regalpine.pattern-fractal
regalpine.geometry-voronoi
regalpine.color-generative
```

约束：

- 使用小写字母。
- 使用数字、连字符和点分隔。
- 不得使用保留的核心命名空间。
- 不得与其他已注册 Plugin ID 冲突。

### 5.3 Plugin Version

Plugin Version 使用 Semantic Versioning。

- MAJOR：不兼容变化。
- MINOR：向后兼容的功能增加。
- PATCH：向后兼容的修复。

Plugin Version 与 Extension Contract Version 独立管理。

### 5.4 Capability Descriptor

```ts
interface PluginCapabilityDescriptor {
  id: string;

  type: string;

  version: string;

  description?: string;

  extensionPoint: string;

  priority?: number;

  metadata?: Record<string, unknown>;
}
```

Capability ID 必须稳定，且在注册表内具有明确身份。

### 5.5 Dependency Descriptor

```ts
interface PluginDependency {
  pluginId: string;

  versionRange: string;

  optional?: boolean;

  reason?: string;
}
```

必需依赖缺失时，Plugin 不得进入 Active 状态。

可选依赖缺失时，Plugin 必须能够按照声明的降级策略继续运行。

---

## 6. Extension Contract 基础模型

### 6.1 基础接口

```ts
interface Extension {
  readonly id: string;

  readonly version: string;

  readonly contractVersion: string;

  initialize(
    context: ExtensionContext
  ): Promise<void>;

  activate(): Promise<void>;

  deactivate(): Promise<void>;

  dispose(): Promise<void>;
}
```

生命周期接口必须遵循统一约定。

### 6.2 Extension Context

```ts
interface ExtensionContext {
  readonly pluginId: string;

  readonly engineVersion: string;

  readonly contractVersion: string;

  readonly capabilities: ReadonlySet<string>;

  readonly services: ExtensionServices;

  readonly logger: ExtensionLogger;

  readonly diagnostics: ExtensionDiagnostics;

  readonly abortSignal: AbortSignal;
}
```

约束：

1. Context 由 Plugin Runtime 创建。
2. Plugin 不得自行构造伪造 Context。
3. Context 中的能力集合必须与授权结果一致。
4. Context 不允许暴露任意内部对象。
5. 生命周期结束后 Context 必须失效。

### 6.3 Extension Services

```ts
interface ExtensionServices {
  readonly resource?: ResourceService;

  readonly task?: TaskService;

  readonly sceneRead?: SceneReadService;

  readonly event?: ExtensionEventService;

  readonly configuration?: ConfigurationService;
}
```

Service 只有在对应权限获准时才可访问。

### 6.4 服务边界

Extension Services 必须采用接口隔离。

禁止向 Plugin 暴露：

- Runtime 内部状态容器。
- Scene 内部可变对象引用。
- Renderer 私有 Context。
- GPU Device 的无约束访问。
- Worker Pool 内部管理器。
- 内部调度队列。
- 未公开的缓存实现。

特殊能力必须通过专门 Contract 提供。

---

## 7. 生命周期 Contract

### 7.1 生命周期阶段

```text
Discovered
    |
    v
Validated
    |
    v
Resolved
    |
    v
Loaded
    |
    v
Initialized
    |
    v
Active
    |
    v
Inactive
    |
    v
Disposing
    |
    v
Disposed
```

失败状态：

```text
Failed
```

### 7.2 生命周期接口职责

| 方法 | 职责 |
|---|---|
| initialize | 创建 Plugin 内部资源和注册能力 |
| activate | 开始对外提供能力 |
| deactivate | 停止接受新任务并进入非活动状态 |
| dispose | 释放所有资源并解除注册 |

### 7.3 生命周期约束

`initialize`：

- 可以读取 Plugin Context。
- 可以注册内部资源。
- 可以执行能力初始化。
- 不得假定其他 Plugin 已经激活，除非依赖明确保证。

`activate`：

- 可以启用已注册能力。
- 必须确认所需服务和依赖可用。
- 必须保证重复调用的行为明确。

`deactivate`：

- 停止接受新请求。
- 完成或取消未完成任务。
- 释放临时资源。
- 不得销毁仍被其他能力持有的共享资源。

`dispose`：

- 释放 Plugin 自有资源。
- 移除事件监听。
- 注销扩展点。
- 清理内部状态。
- 不得释放不属于自己的资源。

### 7.4 生命周期幂等性

生命周期方法必须具有明确的幂等性要求。

- 重复 `activate` 不得重复注册同一能力。
- 重复 `deactivate` 不得产生额外副作用。
- 重复 `dispose` 必须安全。
- `dispose` 完成后禁止重新激活同一实例。

重新启用必须创建新生命周期实例，或遵循引擎明确支持的重新初始化协议。

### 7.5 异步操作与超时

生命周期方法允许异步执行。

Plugin Runtime 必须提供：

- 初始化超时。
- 激活超时。
- 停用超时。
- 销毁超时。
- 取消信号。
- 结构化错误。

超时不意味着底层操作已经停止。

对于无法协作取消的操作，Runtime 必须采取隔离或失效处理策略。

---

## 8. 六层语义扩展 Contract

### 8.1 通用语义扩展接口

```ts
interface SemanticExtension<
  TInput,
  TOutput,
  TConfig
> {
  readonly id: string;

  readonly layer: SemanticLayer;

  readonly version: string;

  validate(
    input: TInput,
    config: TConfig
  ): ValidationResult;

  execute(
    input: TInput,
    config: TConfig,
    context: SemanticExecutionContext
  ): Promise<TOutput>;
}
```

### 8.2 Semantic Execution Context

```ts
interface SemanticExecutionContext {
  readonly taskId: string;

  readonly sceneId: string;

  readonly sceneRevision: number;

  readonly seed: number | string;

  readonly signal: AbortSignal;

  readonly logger: ExtensionLogger;

  readonly resource: ResourceAccess;
}
```

执行上下文必须是任务级上下文。

不得依赖隐式全局状态。

### 8.3 Geometry Extension

```ts
interface GeometryExtension
  extends SemanticExtension<
    GeometryInput,
    GeometryResult,
    GeometryConfig
  > {
  readonly layer: "geometry";
}
```

Geometry Extension 负责几何对象生成。

必须遵守：

- Geometry Result 契约。
- 坐标空间约定。
- 数值合法性。
- 几何拓扑约束。
- 资源规模限制。

不得直接决定 Pattern、Layout、Color、Material 或 Renderer 行为。

### 8.4 Pattern Extension

```ts
interface PatternExtension
  extends SemanticExtension<
    PatternInput,
    PatternResult,
    PatternConfig
  > {
  readonly layer: "pattern";
}
```

负责图案结构和对象关系生成。

不得绕过 Geometry Layer 直接生成不受验证的几何对象。

### 8.5 Layout Extension

```ts
interface LayoutExtension
  extends SemanticExtension<
    LayoutInput,
    LayoutResult,
    LayoutConfig
  > {
  readonly layer: "layout";
}
```

负责空间组织、排列、约束和布局计算。

不得隐式改变 Geometry 的基础定义。

### 8.6 Motion Extension

```ts
interface MotionExtension
  extends SemanticExtension<
    MotionInput,
    MotionResult,
    MotionConfig
  > {
  readonly layer: "motion";
}
```

负责时间驱动的属性变化。

必须明确：

- 时间输入。
- 时间单位。
- 运动状态。
- 采样语义。
- 确定性要求。

不得依赖不受控的系统时间。

### 8.7 Color Extension

```ts
interface ColorExtension
  extends SemanticExtension<
    ColorInput,
    ColorResult,
    ColorConfig
  > {
  readonly layer: "color";
}
```

负责调色板、色彩分配和插值。

必须遵守 Color Layer 的颜色空间和转换契约。

不得把 Renderer 输出颜色格式当作唯一领域颜色表达。

### 8.8 Material Extension

```ts
interface MaterialExtension
  extends SemanticExtension<
    MaterialInput,
    MaterialResult,
    MaterialConfig
  > {
  readonly layer: "material";
}
```

负责材质描述和视觉属性。

Material Extension 输出领域 Material Descriptor。

不得直接持有 Renderer 的 GPU 私有资源作为持久化语义结果。

### 8.9 语义结果验证

所有 Semantic Extension 的输出必须经过对应 Layer Validator。

验证至少包括：

- 结构合法性。
- 数值范围。
- 引用有效性。
- 资源限制。
- 版本兼容。
- 领域不变量。
- 输出规模限制。

Plugin 不能通过自称验证成功来替代引擎侧验证。

---

## 9. Renderer Extension Contract

### 9.1 特殊边界

Renderer Plugin 必须实现 GAQ-04-01 的 Renderer Contract。

```text
Plugin Runtime
    |
    v
Renderer Extension Adapter
    |
    v
Renderer Contract
    |
    v
Renderer Manager
    |
    v
Renderer Selector
    |
    v
Renderer Backend
```

### 9.2 职责

Renderer Plugin 负责：

- Renderer Provider。
- Backend 初始化。
- 能力声明。
- Render Graph 执行。
- Backend 资源管理。
- 错误和恢复处理。
- Renderer Diagnostics。

### 9.3 禁止事项

Renderer Plugin 不得：

- 绕过 Renderer Selector。
- 修改 Runtime 私有调度状态。
- 破坏 Renderer Resource Ownership。
- 隐式改变 Scene 语义。
- 伪造 Capability 检测结果。
- 未经授权访问其他 Renderer 的私有资源。

### 9.4 版本兼容

Renderer Plugin 必须声明：

- Renderer Contract Version。
- Engine Version Range。
- Backend Capability。
- Feature Support。
- Resource Limits。

---

## 10. 异步执行与任务契约

### 10.1 任务模型

```ts
interface ExtensionTask<TInput, TOutput> {
  id: string;

  input: TInput;

  signal: AbortSignal;

  priority?: "critical" | "interactive" | "normal" | "background";

  deadline?: number;
}
```

### 10.2 执行规则

Plugin 执行必须：

- 支持异步结果。
- 支持协作式取消。
- 明确错误传播。
- 遵守任务预算。
- 不得无限阻塞主线程。
- 不得无限创建任务。
- 不得绕过 Task Scheduler。

### 10.3 Worker 执行

当 Plugin 需要 Worker 执行时，必须通过 GAQ-05 定义的 Worker Task Contract。

Plugin 不得默认创建不受 Runtime 管理的后台 Worker。

### 10.4 任务结果

```ts
interface ExtensionTaskResult<T> {
  taskId: string;

  status: "completed" | "cancelled" | "failed";

  value?: T;

  error?: ExtensionError;

  duration?: number;
}
```

任务完成后，Plugin 必须确保不再持有不必要的临时资源。

---

## 11. 错误传播与异常处理

### 11.1 统一错误模型

```ts
interface ExtensionError {
  code: string;

  message: string;

  pluginId: string;

  capabilityId?: string;

  stage: string;

  retryable: boolean;

  cause?: unknown;

  details?: Record<string, unknown>;
}
```

### 11.2 错误分类

| 类型 | 说明 |
|---|---|
| Contract Error | 接口契约违反 |
| Validation Error | 输入输出校验失败 |
| Initialization Error | 初始化失败 |
| Execution Error | 执行失败 |
| Resource Error | 资源访问失败 |
| Dependency Error | 依赖不可用 |
| Timeout Error | 超时 |
| Cancellation Error | 主动取消 |
| Security Error | 权限或安全策略拒绝 |
| Disposal Error | 销毁失败 |

### 11.3 错误处理原则

- 不允许未捕获异常破坏 Runtime。
- 不允许将错误伪装为成功结果。
- 不允许自动重试不可重试操作。
- 不允许忽略资源释放失败。
- 必须保留 Plugin ID 和任务上下文。

### 11.4 错误隔离

Plugin 错误默认应限制在对应扩展实例及其调用范围内。

当错误影响共享资源、Runtime 不变量或 Renderer 状态时，应升级为 Runtime 级故障。

---

## 12. 资源访问与所有权契约

### 12.1 资源访问

Plugin 只能通过获准的 Resource Service 获取资源。

```ts
interface ResourceService {
  acquire(
    descriptor: ResourceDescriptor
  ): Promise<ResourceHandle>;

  release(
    handle: ResourceHandle
  ): Promise<void>;
}
```

### 12.2 所有权规则

必须遵循 GAQ-06-05 的资源所有权体系。

Plugin 只能：

- 创建自身拥有的资源。
- 租用明确授权的共享资源。
- 释放自己持有的资源引用。
- 通过显式接口转移资源所有权。

禁止：

- 释放其他 Plugin 所有的资源。
- 假定借用资源由自己独占。
- 长期保留 Frame Scope 资源。
- 将已释放句柄继续传递给 Renderer。

### 12.3 资源生命周期

Plugin Deactivate 和 Dispose 时必须清理自身持有的资源。

Runtime 必须能够识别未释放的资源租约，并输出诊断信息。

---

## 13. Plugin API 包结构

### 13.1 公共包建议

建议将公共 API 与具体 Engine 实现分离。

```text
@regalpine/generative-art
    |
    +-- Public Engine API

@regalpine/generative-art-extension
    |
    +-- Extension Contracts
    +-- Public Types
    +-- Plugin Interfaces

@regalpine/generative-art-plugin-testing
    |
    +-- Test Harness
    +-- Contract Test Utilities
```

具体包拆分应以实际发布和依赖管理能力为依据。

### 13.2 目录结构建议

```text
packages/
  extension-api/
    src/
      contracts/
      context/
      capabilities/
      semantic/
      renderer/
      services/
      errors/
      types/
      index.ts

  plugin-testing/
    src/
      harness/
      fixtures/
      assertions/
      mocks/
      contract-tests/
      index.ts
```

### 13.3 API 导出策略

公共 API 必须：

- 提供明确入口。
- 使用稳定导出路径。
- 避免导出内部实现。
- 避免依赖具体 Plugin。
- 避免形成循环依赖。
- 对废弃接口提供迁移说明。

禁止将内部目录作为隐式公共 API。

---

## 14. Plugin 开发规范

### 14.1 最小 Plugin 示例

```ts
import type {
  Extension,
  ExtensionContext
} from "@regalpine/generative-art-extension";

export class ExamplePlugin implements Extension {
  readonly id = "regalpine.example";

  readonly version = "1.0.0";

  readonly contractVersion = "1.0.0";

  private context?: ExtensionContext;

  async initialize(
    context: ExtensionContext
  ): Promise<void> {
    this.context = context;

    context.logger.info(
      "Example Plugin initialized"
    );
  }

  async activate(): Promise<void> {
    if (!this.context) {
      throw new Error("Plugin not initialized");
    }
  }

  async deactivate(): Promise<void> {
    // Stop accepting new work.
  }

  async dispose(): Promise<void> {
    this.context = undefined;
  }
}
```

### 14.2 开发要求

每个 Plugin 必须：

1. 提供 Manifest。
2. 声明 Plugin ID。
3. 声明版本。
4. 声明 Contract Version。
5. 声明 Engine Version Range。
6. 声明 Capability。
7. 声明依赖和权限。
8. 实现完整生命周期。
9. 提供输入输出验证。
10. 提供单元测试和 Contract Test。
11. 提供资源清理逻辑。
12. 提供错误处理。
13. 提供兼容性说明。

### 14.3 不允许的实现方式

- 直接访问 Engine 内部路径。
- 修改 Runtime 私有字段。
- 绕过 Semantic Pipeline。
- 在全局对象上挂载隐式扩展状态。
- 使用未声明的依赖。
- 在 Plugin 初始化时执行不可控网络请求。
- 隐式启动后台任务。
- 忽略生命周期取消信号。

---

## 15. Contract Version 与兼容性

### 15.1 版本定义

Extension Contract Version 独立于 Engine Version 和 Plugin Version。

Plugin Manifest 必须声明所依赖的 Contract Version。

### 15.2 兼容性原则

| 变化 | 兼容性判断 |
|---|---|
| 新增可选接口 | 通常向后兼容 |
| 新增必需字段 | 可能破坏兼容 |
| 修改参数类型 | 破坏兼容 |
| 修改生命周期语义 | 破坏兼容 |
| 删除公开接口 | 破坏兼容 |
| 新增可选 Capability | 通常向后兼容 |
| 修改输出语义 | 可能破坏兼容 |
| 扩大权限默认值 | 安全敏感变化 |

### 15.3 Deprecated API

公开 API 废弃必须：

- 标记废弃版本。
- 提供替代 API。
- 提供迁移说明。
- 保留合理兼容周期。
- 在主版本升级中删除。

### 15.4 兼容性检查

Plugin 加载前必须检查：

- Contract Version。
- Engine Version Range。
- Capability Version。
- 依赖 Plugin Version。
- 必需服务是否存在。

检查失败时不得进入 Active 状态。

---

## 16. Plugin Test Harness

### 16.1 测试目标

Plugin Test Harness 用于在不启动完整应用的情况下验证 Plugin 契约。

### 16.2 测试能力

必须支持：

- Manifest Validation。
- Contract Validation。
- Lifecycle Test。
- Context Test。
- Capability Test。
- Semantic Input/Output Test。
- Error Propagation Test。
- Cancellation Test。
- Resource Ownership Test。
- Compatibility Test。
- Disposal Test。

### 16.3 测试接口建议

```ts
interface PluginTestHarness {
  createContext(
    options?: TestContextOptions
  ): ExtensionContext;

  load(
    plugin: Extension
  ): Promise<void>;

  activate(
    pluginId: string
  ): Promise<void>;

  deactivate(
    pluginId: string
  ): Promise<void>;

  dispose(
    pluginId: string
  ): Promise<void>;

  assertContract(
    plugin: Extension
  ): Promise<ContractTestResult>;
}
```

### 16.4 测试隔离

测试环境必须能够：

- 控制随机种子。
- 模拟资源服务。
- 模拟任务调度。
- 注入失败。
- 控制异步完成顺序。
- 检测未释放资源。
- 检测未完成任务。

---

## 17. 安全与权限边界

### 17.1 权限声明

Plugin 必须声明所需权限。

权限声明不等于权限授权。

Runtime 必须在加载和执行前完成权限检查。

### 17.2 最小权限

Plugin 只获得完成自身功能所需的权限。

禁止默认授予：

- 全部 Scene 写入能力。
- 任意文件访问。
- 任意网络访问。
- 任意 Worker 创建。
- 任意 Renderer 注册。
- 任意资源释放能力。

### 17.3 隔离边界

必须明确：

- 同一 JavaScript Realm 中的 Plugin 不具备强安全隔离。
- Worker 可以提供执行环境隔离，但不自动构成完整安全沙箱。
- 权限检查必须在可信 Host 侧执行。
- Plugin 自行声明的能力不能替代 Host 授权。

完整权限模型与隔离策略由 GAQ-07-05 定义。

---

## 18. 错误码

错误码采用 `GAQ-PLG` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-PLG-001 | Plugin Manifest 无效 |
| GAQ-PLG-002 | Plugin ID 冲突 |
| GAQ-PLG-003 | Plugin Version 无效 |
| GAQ-PLG-004 | Contract Version 不兼容 |
| GAQ-PLG-005 | Engine Version 不兼容 |
| GAQ-PLG-006 | Capability 声明无效 |
| GAQ-PLG-007 | 必需依赖缺失 |
| GAQ-PLG-008 | Extension Context 无效 |
| GAQ-PLG-009 | 生命周期状态非法 |
| GAQ-PLG-010 | Plugin 初始化失败 |
| GAQ-PLG-011 | Plugin 激活失败 |
| GAQ-PLG-012 | Plugin 执行失败 |
| GAQ-PLG-013 | Plugin 停用失败 |
| GAQ-PLG-014 | Plugin 销毁失败 |
| GAQ-PLG-015 | Extension Contract 违反 |
| GAQ-PLG-016 | 输入验证失败 |
| GAQ-PLG-017 | 输出验证失败 |
| GAQ-PLG-018 | 任务取消失败 |
| GAQ-PLG-019 | 任务超时 |
| GAQ-PLG-020 | 资源所有权违反 |
| GAQ-PLG-021 | 资源访问拒绝 |
| GAQ-PLG-022 | 未授权 Capability |
| GAQ-PLG-023 | Worker 执行失败 |
| GAQ-PLG-024 | Renderer Contract 违反 |
| GAQ-PLG-025 | Plugin Test Harness 验证失败 |

---

## 19. 测试与验收标准

### 19.1 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| PLG-001 | Plugin Manifest 结构完整 | P0 |
| PLG-002 | Plugin ID 唯一性校验 | P0 |
| PLG-003 | Plugin Version 校验 | P0 |
| PLG-004 | Contract Version 独立管理 | P0 |
| PLG-005 | Engine Version Range 校验 | P0 |
| PLG-006 | Capability Descriptor 完整 | P0 |
| PLG-007 | Plugin Dependency 可验证 | P0 |
| PLG-008 | Extension Context 受限 | P0 |
| PLG-009 | 生命周期状态机完整 | P0 |
| PLG-010 | 初始化失败可隔离 | P0 |
| PLG-011 | 激活和停用幂等 | P0 |
| PLG-012 | Dispose 幂等 | P0 |
| PLG-013 | 异步生命周期支持 | P0 |
| PLG-014 | 生命周期超时可诊断 | P1 |
| PLG-015 | 六层语义接口类型完整 | P0 |
| PLG-016 | Semantic Extension 输出可验证 | P0 |
| PLG-017 | Renderer Plugin 遵循 Renderer Contract | P0 |
| PLG-018 | Worker 执行遵循 GAQ-05 | P0 |
| PLG-019 | 错误模型统一 | P0 |
| PLG-020 | 任务取消机制有效 | P0 |
| PLG-021 | 资源所有权边界有效 | P0 |
| PLG-022 | 公开 API 不暴露内部实现 | P0 |
| PLG-023 | Contract Version 兼容检查有效 | P0 |
| PLG-024 | Deprecated API 具有迁移策略 | P1 |
| PLG-025 | Plugin Test Harness 可独立运行 | P0 |
| PLG-026 | Lifecycle Contract Test 完整 | P0 |
| PLG-027 | Capability Contract Test 完整 | P0 |
| PLG-028 | Security Boundary 可验证 | P0 |
| PLG-029 | Plugin 错误不会破坏 Runtime 不变量 | P0 |
| PLG-030 | Plugin Dispose 后无遗留资源 | P0 |

### 19.2 质量门禁

Plugin 发布前必须满足：

- Manifest Validation 通过。
- Contract Test 通过。
- 生命周期测试通过。
- 资源所有权测试通过。
- 依赖兼容性检查通过。
- 安全策略检查通过。
- 公共 API 导出检查通过。

---

## 20. 分阶段实施计划

### Phase 1：公共 API 基础

- 建立 Extension API Package。
- 定义 Extension、Plugin Manifest。
- 定义 Extension Context。
- 定义基础类型和错误模型。
- 建立公共 API 导出边界。

### Phase 2：生命周期体系

- 实现 Plugin Lifecycle Controller。
- 实现状态机。
- 实现异步生命周期。
- 实现超时和取消。
- 实现失败隔离。

### Phase 3：领域扩展 Contract

- 建立六层 Semantic Extension。
- 建立 Renderer Extension Adapter。
- 建立 Asset Extension。
- 建立 Algorithm Extension。
- 建立 Capability Contract。

### Phase 4：服务和资源集成

- 建立 Extension Services。
- 接入 Resource Service。
- 接入 Task Service。
- 接入 Scene Read Service。
- 接入 Diagnostics。

### Phase 5：测试和兼容性治理

- 建立 Plugin Test Harness。
- 建立 Contract Test。
- 建立版本兼容检查。
- 建立 API Deprecated 治理。
- 建立发布质量门禁。

---

## 21. 禁止事项

1. 禁止 Plugin 直接依赖 Engine 内部实现。
2. 禁止 Core 依赖具体第三方 Plugin。
3. 禁止 Plugin 绕过 Extension Contract。
4. 禁止将 Plugin Type 与 Capability 混为一谈。
5. 禁止未经授权暴露 Runtime 内部状态。
6. 禁止 Plugin 直接修改 Scene 内部可变对象。
7. 禁止 Semantic Plugin 绕过 Layer Validator。
8. 禁止 Renderer Plugin 绕过 Renderer Selector。
9. 禁止 Plugin 默认创建不受管理的 Worker。
10. 禁止 Plugin 释放非自身拥有的资源。
11. 禁止忽略生命周期错误。
12. 禁止未捕获异常破坏 Runtime。
13. 禁止通过隐式全局状态共享 Plugin 数据。
14. 禁止将 Contract Version 与 Plugin Version 混为一谈。
15. 禁止在没有迁移策略的情况下删除公开 API。
16. 禁止把 Worker 误认为完整安全沙箱。
17. 禁止将权限声明直接视为权限授权。

---

## 22. 架构决策记录（ADR）

### ADR-PLG-001：Plugin 通过公开 Extension Contract 接入

**决策：** 所有 Plugin 必须实现公开 Contract。

**原因：**

- 隔离核心与扩展实现。
- 保持接口稳定。
- 支持独立测试和发布。

### ADR-PLG-002：Plugin 生命周期统一

**决策：** 所有 Plugin 遵循统一生命周期协议。

**原因：**

- 生命周期可管理。
- 资源释放可验证。
- 故障能够隔离。

### ADR-PLG-003：Plugin Context 采用最小能力暴露

**决策：** Plugin 只访问授权的服务接口。

**原因：**

- 降低耦合。
- 限制权限。
- 避免暴露内部实现。

### ADR-PLG-004：六层语义采用专用 Extension Contract

**决策：** 六层分别提供专用类型化接口。

**原因：**

- 保持领域语义边界。
- 避免通用接口丢失语义约束。
- 支持独立验证。

### ADR-PLG-005：Renderer Plugin 复用 Renderer Contract

**决策：** Renderer Plugin 不重新定义渲染生命周期。

**原因：**

- 避免 Renderer 体系分裂。
- 复用能力协商和资源治理。
- 保持 Runtime 调度一致。

### ADR-PLG-006：Worker 执行纳入统一任务治理

**决策：** Plugin 的 Worker 执行遵循 GAQ-05。

**原因：**

- 统一任务调度。
- 统一取消和错误处理。
- 统一资源所有权。

### ADR-PLG-007：Plugin Test Harness 独立建设

**决策：** 提供独立于完整应用的测试环境。

**原因：**

- 降低扩展开发门槛。
- 提高 Contract 一致性。
- 支持自动化发布门禁。

---

## 23. 冻结建议

建议冻结以下核心决策：

| 决策项 | 建议 |
|---|---|
| Plugin 接入方式 | 公开 Extension Contract |
| Plugin 身份 | 稳定 Plugin ID |
| Plugin 版本 | Semantic Versioning |
| Contract 版本 | 独立版本管理 |
| Plugin 类型 | Semantic / Renderer / Asset / Algorithm / Diagnostics / Integration |
| Capability | 独立声明 |
| 生命周期 | 统一状态机 |
| 上下文 | Extension Context |
| 服务访问 | Extension Services |
| 六层扩展 | 专用类型化 Contract |
| Renderer 扩展 | 复用 GAQ-04 Renderer Contract |
| Worker 扩展 | 遵循 GAQ-05 Task Contract |
| 资源访问 | Resource Service |
| 权限原则 | 最小权限 |
| 测试体系 | 独立 Plugin Test Harness |

本规范当前状态为 Proposed，冻结前应完成公共 API 边界、生命周期状态机和六层 Contract 的接口评审。

---

## 24. 与后续规范的关系

| 规范 | 负责内容 |
|---|---|
| GAQ-07-01 | Preset、Plugin 与 Extension 总体架构 |
| GAQ-07-02 | Preset Schema、参数模型与版本迁移 |
| GAQ-07-03 | Plugin API、Extension Contract 与开发规范 |
| GAQ-07-04 | Plugin 生命周期、加载与卸载治理 |
| GAQ-07-05 | Plugin 安全、权限与隔离模型 |
| GAQ-07-06 | Extension Registry、发现与依赖解析 |
| GAQ-07-07 | Preset Repository、导入导出与分发治理 |

GAQ-07-04 将进一步细化 Plugin 生命周期状态机、加载事务、激活顺序、卸载策略、故障恢复和资源回收。

---

**文档结束**

**规范状态：** V1.0 / Proposed  
**建议优先级：** P0  
**下一篇：** GAQ-07-04《Plugin 生命周期、加载与卸载治理规范》