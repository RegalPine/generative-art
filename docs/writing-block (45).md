# GAQ-07-01：Preset、Plugin 与 Extension 总体架构规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-01 |
| 规范名称 | Preset、Plugin 与 Extension 总体架构规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-07 扩展体系治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Preset、Plugin、Extension、Runtime、Semantic Pipeline、Renderer |

---

## 1. 规范目标

### 1.1 建设目标

建立统一、可扩展、可治理的扩展体系，使 Generative Geometric Art Engine 能够在保持核心引擎稳定的前提下，支持生成算法、图案、布局、运动、色彩、材质、Renderer 和工具能力的扩展。

本规范建立三种扩展形态：

1. **Preset：** 可复用的预定义创作配置。
2. **Plugin：** 通过受控契约向引擎注册能力的可执行扩展。
3. **Extension：** 对核心扩展点、公共接口和能力注册机制的统一抽象。

### 1.2 核心目标

- 建立统一的扩展能力分类。
- 明确 Preset、Plugin 和 Extension 的边界。
- 建立可版本化的扩展契约。
- 支持扩展注册、发现、启用、禁用和卸载。
- 支持扩展依赖声明和兼容性验证。
- 支持六层语义体系的受控扩展。
- 支持 Renderer、Resource、Pipeline 和工具扩展。
- 防止扩展直接破坏 Runtime 内部状态。
- 为第三方扩展提供稳定的公共 API。
- 建立扩展安全、质量和兼容性治理机制。

### 1.3 非目标

本规范不负责：

- 直接实现在线插件市场。
- 强制采用远程插件加载机制。
- 强制所有扩展运行在独立 Worker。
- 允许第三方插件直接访问所有 Runtime 内部对象。
- 将 Preset 定义为可执行插件。
- 将 Extension 等同于 npm package。
- 在 V1.0 阶段实现动态代码热替换。
- 将扩展体系发展为独立的通用应用平台。

---

## 2. 扩展体系总体模型

### 2.1 三类扩展形态

| 类型 | 核心定义 | 是否包含可执行逻辑 | 典型用途 |
|---|---|---|---|
| Preset | 可复用的声明式创作配置 | 默认否 | 图案、材质、色彩和场景预设 |
| Plugin | 具有明确生命周期和能力契约的扩展单元 | 可以 | 算法、Renderer、Pipeline 扩展 |
| Extension | 引擎提供的扩展点与扩展能力机制 | 不固定 | 注册、发现、适配、生命周期 |

### 2.2 总体架构

```text
Generative Geometric Art Engine
                 |
          Extension System
                 |
       Extension Registry
                 |
       Extension Manager
                 |
       Extension Lifecycle
                 |
     +-----------+-----------+
     |           |           |
   Preset      Plugin    Built-in Extension
     |           |           |
     +-----------+-----------+
                 |
        Extension Contracts
                 |
     +-----------+-----------+
     |           |           |
 Semantic      Renderer    Runtime
 Pipeline      Backend     Services
```

### 2.3 关键架构原则

- Core Engine 不依赖具体第三方 Plugin。
- Extension Contract 由核心引擎定义。
- Plugin 通过 Contract 接入核心能力。
- Preset 通过声明式数据进入语义处理体系。
- Extension Registry 不承担扩展实际业务执行。
- Extension Manager 负责扩展生命周期协调。
- 扩展必须显式声明能力、版本和依赖。

---

## 3. 扩展分层架构

### 3.1 Extension System

由以下子系统组成：

| 子系统 | 职责 |
|---|---|
| Extension API | 对外提供稳定扩展接口 |
| Extension Contract | 定义扩展能力和数据契约 |
| Extension Registry | 注册和索引扩展 |
| Extension Manager | 管理扩展生命周期 |
| Extension Resolver | 解析依赖和兼容性 |
| Extension Loader | 加载扩展实现 |
| Extension Validator | 验证扩展描述与能力 |
| Extension Sandbox | 提供可选隔离执行能力 |
| Extension Diagnostics | 提供诊断和运行观测 |
| Extension Policy | 控制启用、权限和执行策略 |

### 3.2 逻辑模块结构

```text
src/
  extension/
    api/
    contract/
    registry/
    manager/
    resolver/
    loader/
    validator/
    sandbox/
    policy/
    diagnostics/
    preset/
    plugin/
    builtin/
```

上述目录为逻辑架构建议，具体目录可结合现有工程结构调整。

### 3.3 依赖方向

```text
Core Domain
     ^
     |
Extension Contract
     ^
     |
Extension Manager
     ^
     |
Plugin / Built-in Extension
```

约束：

- Core Domain 不导入 Plugin 实现。
- Plugin 依赖公开 Extension API。
- Extension API 不暴露 Runtime 私有实现。
- Preset 数据模型不得依赖 Renderer 私有对象。
- 扩展不得绕过公共契约修改核心状态。

---

## 4. Preset 领域模型

### 4.1 Preset 定义

Preset 是可复用的声明式创作配置。

它描述如何配置已有引擎能力，而不是重新实现引擎能力。

Preset 可以包含：

- Geometry 参数。
- Pattern 参数。
- Layout 参数。
- Motion 参数。
- Color 参数。
- Material 参数。
- Scene 初始化参数。
- Quality Profile。
- 资源引用。
- 可复现随机种子。

### 4.2 PresetDescriptor

```ts
interface PresetDescriptor {
  presetId: string;
  name: string;
  version: string;

  description?: string;
  category?: string;
  tags?: string[];

  schemaVersion: string;

  requiredEngineVersion: string;

  parameters: Record<string, unknown>;

  dependencies?: string[];

  metadata?: Record<string, unknown>;
}
```

### 4.3 Preset 分类

| 分类 | 内容 |
|---|---|
| Geometry Preset | 几何构造配置 |
| Pattern Preset | 图案生成配置 |
| Layout Preset | 空间组织配置 |
| Motion Preset | 动态效果配置 |
| Color Preset | 色彩方案 |
| Material Preset | 材质方案 |
| Scene Preset | 多层组合场景 |
| Quality Preset | 性能与视觉质量配置 |
| Composite Preset | 多种 Preset 组合 |

### 4.4 Preset 约束

- Preset 必须声明 Schema Version。
- Preset 必须能够验证参数合法性。
- Preset 不得直接持有 Runtime 对象。
- Preset 不得包含未经授权的可执行代码。
- Preset 必须具有明确的随机种子策略。
- Preset 的资源引用必须能够解析。
- Preset 应支持导入、导出和版本迁移。

### 4.5 Preset 与 Scene

Preset 可以创建 Scene 初始化配置，但不得替代 Scene Model。

Preset 应通过 Scene Builder 或受控的 Runtime API 生成 Scene。

---

## 5. Plugin 领域模型

### 5.1 Plugin 定义

Plugin 是实现一个或多个扩展能力，并遵守引擎 Extension Contract 的可执行扩展单元。

Plugin 可以提供：

- 生成算法。
- Pattern Generator。
- Layout Strategy。
- Motion Operator。
- Color Scheme Provider。
- Material Provider。
- Renderer Provider。
- Geometry Processor。
- Resource Adapter。
- Pipeline Stage。
- Diagnostic Provider。

### 5.2 PluginDescriptor

```ts
interface PluginDescriptor {
  pluginId: string;
  name: string;
  version: string;

  description?: string;
  author?: string;

  apiVersion: string;
  engineVersionRange: string;

  capabilities: string[];

  dependencies?: PluginDependency[];

  permissions?: string[];

  entrypoint?: string;

  metadata?: Record<string, unknown>;
}
```

### 5.3 PluginDependency

```ts
interface PluginDependency {
  pluginId: string;
  versionRange: string;

  optional: boolean;
}
```

### 5.4 Plugin 能力分类

| 分类 | 能力示例 |
|---|---|
| Semantic Extension | 六层语义扩展 |
| Geometry Extension | 几何生成和处理 |
| Pattern Extension | 图案生成算法 |
| Layout Extension | 布局策略 |
| Motion Extension | 运动算法 |
| Color Extension | 色彩生成 |
| Material Extension | 材质与效果 |
| Renderer Extension | 渲染后端 |
| Pipeline Extension | Pipeline Stage |
| Resource Extension | 资源处理 |
| Tool Extension | 调试和诊断工具 |

Plugin 可以同时声明多个能力，但每种能力必须分别满足对应 Contract。

---

## 6. Extension Contract

### 6.1 Contract 原则

每一种扩展能力必须具有独立契约。

契约至少包括：

- 能力身份。
- 接口版本。
- 输入 Schema。
- 输出 Schema。
- 生命周期要求。
- 资源所有权要求。
- 错误模型。
- 执行约束。
- 测试要求。

### 6.2 Extension Base Contract

```ts
interface Extension {
  descriptor: ExtensionDescriptor;

  initialize(
    context: ExtensionContext
  ): Promise<void>;

  activate(): Promise<void>;

  deactivate(): Promise<void>;

  dispose(): Promise<void>;
}
```

### 6.3 ExtensionDescriptor

```ts
interface ExtensionDescriptor {
  extensionId: string;
  extensionType: string;

  version: string;
  apiVersion: string;

  capabilities: string[];

  dependencies?: string[];
}
```

### 6.4 ExtensionContext

```ts
interface ExtensionContext {
  engineVersion: string;
  apiVersion: string;

  logger: ExtensionLogger;

  configuration: ExtensionConfiguration;

  services: ExtensionServiceRegistry;

  capabilities: ExtensionCapabilityContext;
}
```

ExtensionContext 只允许提供明确授权的服务。

不得默认注入 Runtime 内部对象、Renderer 私有句柄或完整资源注册表。

---

## 7. Extension Registry

### 7.1 职责

Extension Registry 负责：

- 扩展身份注册。
- 扩展描述索引。
- 能力索引。
- 版本信息记录。
- 扩展状态查询。
- 冲突检测。
- 注册信息更新。

Registry 不负责：

- 执行 Plugin。
- 决定资源所有权。
- 执行扩展内部业务。
- 代替 Extension Manager 管理生命周期。

### 7.2 Registry Model

```ts
interface ExtensionRegistry {
  register(
    descriptor: ExtensionDescriptor
  ): void;

  unregister(
    extensionId: string
  ): void;

  get(
    extensionId: string
  ): ExtensionDescriptor | undefined;

  findByCapability(
    capability: string
  ): ExtensionDescriptor[];

  list(): ExtensionDescriptor[];
}
```

### 7.3 注册约束

- Extension ID 全局唯一。
- 同一身份不得存在未经协调的重复版本。
- 注册前必须验证 Descriptor。
- 不兼容扩展不得进入 Active 状态。
- Registry 查询结果不得暴露内部可变对象。

---

## 8. Extension Lifecycle

### 8.1 生命周期状态

```ts
type ExtensionState =
  | "discovered"
  | "validated"
  | "resolved"
  | "loaded"
  | "initialized"
  | "active"
  | "inactive"
  | "failed"
  | "disposing"
  | "disposed";
```

### 8.2 生命周期流程

```text
Discovered
    |
Validated
    |
Resolved
    |
Loaded
    |
Initialized
    |
Active
    |
Inactive
    |
Disposing
    |
Disposed
```

任意阶段可能进入 Failed。

### 8.3 生命周期约束

- Discovered：发现扩展描述。
- Validated：完成结构和版本验证。
- Resolved：完成依赖解析。
- Loaded：加载实现。
- Initialized：完成初始化。
- Active：扩展能力正式可用。
- Inactive：扩展停止提供能力。
- Failed：扩展进入失败状态。
- Disposing：执行资源清理。
- Disposed：扩展已完成销毁。

### 8.4 激活和停用

激活前必须完成：

- 版本验证。
- 依赖验证。
- 权限验证。
- 能力冲突验证。
- 配置验证。
- 必要的资源预算检查。

停用时必须：

- 停止接收新任务。
- 处理在途操作。
- 注销扩展能力。
- 释放扩展拥有的资源。
- 解除事件订阅。
- 清理注册信息。

---

## 9. Extension Dependency Resolver

### 9.1 依赖关系

扩展可以声明：

- 必需依赖。
- 可选依赖。
- 版本范围。
- 能力依赖。

### 9.2 解析规则

Resolver 必须：

1. 验证依赖是否存在。
2. 验证版本范围。
3. 检测循环依赖。
4. 检测互斥依赖。
5. 生成依赖执行顺序。
6. 明确可选依赖缺失的处理方式。

### 9.3 依赖图

```text
Plugin A
   |
   +---- Plugin B
   |        |
   |        +---- Plugin D
   |
   +---- Plugin C
```

依赖图必须是可检测、可验证的有向图。

必需依赖未满足时，Plugin 不得激活。

可选依赖缺失时，只有在 Plugin 明确支持降级运行的情况下才允许激活。

---

## 10. Extension Capability Model

### 10.1 Capability 定义

Capability 表示扩展能够提供的具体能力。

```ts
interface ExtensionCapability {
  capabilityId: string;
  category: string;

  apiVersion: string;

  providerId: string;

  configurationSchema?: unknown;
  metadata?: Record<string, unknown>;
}
```

### 10.2 Capability 注册

扩展必须通过受控注册接口发布能力。

```ts
interface CapabilityRegistry {
  register(
    capability: ExtensionCapability
  ): void;

  unregister(
    capabilityId: string
  ): void;

  resolve(
    capabilityId: string
  ): ExtensionCapability | undefined;
}
```

### 10.3 能力冲突

多个扩展提供相同 Capability 时，必须采用明确策略：

- Reject：拒绝冲突注册。
- Priority：根据声明优先级选择。
- Explicit Selection：由用户指定。
- Multi-provider：允许多个 Provider 并存。

默认采用 Reject，避免无意覆盖已有能力。

---

## 11. 六层语义扩展机制

### 11.1 扩展范围

| 语义层 | 扩展能力 |
|---|---|
| Geometry | 新几何构造器、几何处理器 |
| Pattern | 新图案生成器、采样策略 |
| Layout | 新布局算法、约束求解策略 |
| Motion | 新运动算子、时间函数 |
| Color | 新调色板、色彩分配器 |
| Material | 新材质描述、效果适配器 |

### 11.2 语义扩展约束

- 扩展必须遵循对应 Layer Contract。
- 输入输出必须符合语义模型。
- 扩展不得绕过 Semantic Pipeline。
- 扩展不得直接绘制 Renderer 内容。
- 扩展不得破坏上游和下游依赖关系。
- 扩展必须声明确定性行为。
- 扩展必须声明是否支持增量计算。

### 11.3 扩展执行模型

```text
Semantic Layer Contract
        |
Extension Provider
        |
Input Validation
        |
Extension Execution
        |
Output Validation
        |
Semantic Pipeline
```

扩展输出必须经过验证后才能进入后续 Pipeline 阶段。

---

## 12. Renderer 扩展机制

### 12.1 Renderer Provider

Renderer 扩展必须遵循 GAQ-04-01 的 Renderer Contract。

Plugin 可以提供：

- Renderer Provider。
- Capability Descriptor。
- Backend Adapter。
- Resource Adapter。
- Renderer Diagnostics。

### 12.2 Renderer 扩展约束

- 必须声明 Renderer 能力。
- 必须支持统一生命周期契约。
- 必须支持错误传播。
- 必须声明资源恢复能力。
- 必须接受 Renderer Conformance 测试。
- 不得绕过 Renderer Selector 直接替换活动 Renderer。

### 12.3 Renderer 注册

Renderer Plugin 通过 Renderer Registry 注册 Provider，由 Renderer Selector 负责选择。

---

## 13. Preset 与 Plugin 的组合

### 13.1 组合关系

Preset 可以依赖 Plugin 提供的能力。

例如：

```text
Scene Preset
    |
    +---- Geometry Preset
    |
    +---- Pattern Preset
    |
    +---- Color Preset
    |
    +---- Material Preset
              |
              +---- Material Plugin Capability
```

### 13.2 解析过程

Preset 加载时必须：

1. 验证 Preset Schema。
2. 验证引擎版本。
3. 解析依赖能力。
4. 检查所需 Plugin 是否可用。
5. 验证参数。
6. 创建目标语义配置。
7. 通过 Runtime API 应用配置。

### 13.3 缺失依赖

如果 Preset 依赖的 Plugin 不存在：

- 必需依赖：拒绝加载。
- 可选依赖：使用 Preset 声明的默认回退配置。
- 不允许静默替换为语义不兼容的能力。

---

## 14. 扩展加载与执行隔离

### 14.1 加载策略

V1.0 支持：

- Built-in Registration。
- Application Registration。
- Explicit Module Import。

不强制实现远程动态加载。

### 14.2 执行环境

扩展可以采用：

| 执行模式 | 适用场景 |
|---|---|
| Main Thread | 轻量、同步、受信任扩展 |
| Worker | 可并行计算的扩展 |
| Isolated Context | 需要独立通信边界的扩展 |
| Host-managed | 由宿主应用管理的扩展 |

### 14.3 安全边界

必须明确：

- 扩展代码来源。
- 扩展权限。
- 可访问服务。
- 资源访问范围。
- 网络访问策略。
- 文件访问策略。
- Worker 通信策略。

Worker 不等同于完整安全沙箱。

不得宣称仅将 Plugin 放入 Worker 就实现了安全隔离。

---

## 15. Extension Security Policy

### 15.1 权限模型

```ts
type ExtensionPermission =
  | "scene.read"
  | "scene.write"
  | "resource.read"
  | "resource.allocate"
  | "renderer.register"
  | "pipeline.register"
  | "worker.create"
  | "diagnostics.read";
```

### 15.2 最小权限原则

扩展只能获得完成其声明能力所需的权限。

### 15.3 权限检查

权限必须在以下环节验证：

- 扩展初始化。
- 服务访问。
- 能力注册。
- 资源分配。
- 场景修改。
- Worker 创建。

不得只在 Plugin 加载时检查一次权限。

### 15.4 信任等级

建议定义：

- Built-in Trusted。
- Application Trusted。
- Third-party Trusted。
- Untrusted。

信任等级用于决定加载策略和权限边界，不得被视为安全能力本身。

---

## 16. 版本与兼容性治理

### 16.1 版本体系

扩展至少声明：

- Plugin Version。
- Extension API Version。
- Engine Version Range。
- Contract Version。
- Preset Schema Version。

### 16.2 兼容性检查

兼容性验证必须检查：

1. Engine API。
2. Extension Contract。
3. Capability Schema。
4. Plugin Dependencies。
5. Preset Schema。
6. Renderer Contract。
7. Semantic Layer Contract。

### 16.3 兼容性策略

| 变化类型 | 处理 |
|---|---|
| 新增可选字段 | 通常向后兼容 |
| 新增必需字段 | 需要版本升级 |
| 删除公共字段 | 破坏性变化 |
| 修改字段语义 | 破坏性变化 |
| 新增可选能力 | 通常向后兼容 |
| 改变生命周期语义 | 破坏性变化 |

### 16.4 迁移机制

Preset 和 Plugin 必须能够声明兼容版本范围。

破坏性变更必须提供迁移策略或明确拒绝旧版本。

---

## 17. 扩展诊断与可观测性

### 17.1 指标

建议指标：

```text
gaq.extension.registered_count
gaq.extension.active_count
gaq.extension.failed_count
gaq.extension.initialization_duration
gaq.extension.activation_duration
gaq.extension.execution_duration
gaq.extension.dependency_resolution_failures
gaq.extension.capability_conflicts
gaq.extension.resource_usage
gaq.extension.permission_denials
```

### 17.2 生命周期事件

```ts
type ExtensionEventType =
  | "extension.discovered"
  | "extension.validated"
  | "extension.loaded"
  | "extension.initialized"
  | "extension.activated"
  | "extension.deactivated"
  | "extension.failed"
  | "extension.disposed"
  | "extension.capability.registered"
  | "extension.capability.unregistered";
```

### 17.3 诊断要求

诊断信息应包含：

- Extension ID。
- Plugin Version。
- API Version。
- 生命周期状态。
- 依赖状态。
- 能力注册状态。
- 权限检查结果。
- 资源使用情况。
- 最近一次失败原因。

---

## 18. 错误模型

| 错误码 | 含义 |
|---|---|
| GAQ-EXT-001 | Extension Descriptor Invalid |
| GAQ-EXT-002 | Extension Already Registered |
| GAQ-EXT-003 | Extension Not Found |
| GAQ-EXT-004 | Extension Version Incompatible |
| GAQ-EXT-005 | Extension Dependency Missing |
| GAQ-EXT-006 | Extension Dependency Cycle |
| GAQ-EXT-007 | Extension Load Failed |
| GAQ-EXT-008 | Extension Initialization Failed |
| GAQ-EXT-009 | Extension Activation Failed |
| GAQ-EXT-010 | Extension Capability Conflict |
| GAQ-EXT-011 | Extension Permission Denied |
| GAQ-EXT-012 | Extension Contract Violation |
| GAQ-EXT-013 | Extension Resource Allocation Failed |
| GAQ-EXT-014 | Extension Disposal Failed |
| GAQ-EXT-015 | Preset Schema Invalid |
| GAQ-EXT-016 | Preset Dependency Missing |
| GAQ-EXT-017 | Preset Migration Failed |
| GAQ-EXT-018 | Extension Execution Failed |

所有扩展错误必须包含扩展身份和错误阶段。

---

## 19. 测试与验收

### 19.1 测试分层

| 层级 | 测试重点 |
|---|---|
| Unit | Descriptor、Registry、Resolver |
| Contract | Extension API |
| Lifecycle | 加载、激活、停用、销毁 |
| Dependency | 依赖解析与循环检测 |
| Security | 权限和服务访问 |
| Integration | Runtime 和 Semantic Pipeline |
| Renderer | Renderer Provider Conformance |
| Preset | Schema、迁移和依赖 |
| Compatibility | API 和版本兼容 |
| Stress | 多扩展并行运行 |

### 19.2 验收标准

| 编号 | 验收要求 |
|---|---|
| EXT-001 | Preset、Plugin、Extension 概念边界明确 |
| EXT-002 | Extension Descriptor 结构完整 |
| EXT-003 | Plugin Descriptor 支持版本声明 |
| EXT-004 | Preset Schema 具有版本信息 |
| EXT-005 | Extension ID 唯一 |
| EXT-006 | Extension Registry 支持注册和查询 |
| EXT-007 | Extension Manager 管理生命周期 |
| EXT-008 | 生命周期状态转换合法 |
| EXT-009 | 扩展初始化失败能够隔离 |
| EXT-010 | 扩展销毁能够释放资源 |
| EXT-011 | 必需依赖缺失时拒绝激活 |
| EXT-012 | 可选依赖支持声明式回退 |
| EXT-013 | 循环依赖能够被检测 |
| EXT-014 | Capability 冲突能够被检测 |
| EXT-015 | Capability 支持版本验证 |
| EXT-016 | 六层语义扩展遵循 Layer Contract |
| EXT-017 | 扩展输出经过 Schema 验证 |
| EXT-018 | Renderer 扩展遵循 Renderer Contract |
| EXT-019 | Renderer 扩展通过 Conformance 验证 |
| EXT-020 | Preset 能够声明 Plugin 依赖 |
| EXT-021 | 缺失必需能力时 Preset 加载失败 |
| EXT-022 | Preset 能够执行版本迁移 |
| EXT-023 | 扩展权限得到验证 |
| EXT-024 | 扩展无法访问未授权服务 |
| EXT-025 | Worker 扩展不被错误宣称为安全沙箱 |
| EXT-026 | 扩展加载失败不会破坏 Runtime |
| EXT-027 | 扩展停用后不再提供能力 |
| EXT-028 | 扩展资源得到完整清理 |
| EXT-029 | 生命周期事件可以追踪 |
| EXT-030 | 扩展执行错误能够定位到具体扩展 |
| EXT-031 | 扩展 API 版本兼容性能够验证 |
| EXT-032 | 破坏性 Contract 变更具有迁移策略 |
| EXT-033 | 第三方扩展不依赖 Runtime 私有实现 |
| EXT-034 | Registry 查询结果不暴露内部可变状态 |
| EXT-035 | 多扩展运行不会破坏核心语义和 Renderer Conformance |

---

## 20. 分阶段实施计划

### M1：扩展模型与公共契约

- 建立 Extension Descriptor。
- 建立 Plugin Descriptor。
- 建立 Preset Descriptor。
- 建立 Extension API。
- 建立 Capability Model。

**完成标准：** 扩展类型和公共契约明确。

### M2：Registry 与 Lifecycle

- 实现 Extension Registry。
- 实现 Extension Manager。
- 实现 Extension Lifecycle。
- 实现扩展注册和注销。
- 实现错误隔离。

**完成标准：** 扩展可以受控注册、启用、停用和销毁。

### M3：依赖与权限治理

- 实现 Dependency Resolver。
- 实现版本兼容检查。
- 实现 Capability Conflict Detection。
- 实现 Permission Policy。
- 建立 Extension Diagnostics。

**完成标准：** 扩展能够在依赖和权限约束下安全运行。

### M4：Preset 与语义扩展

- 实现 Preset Schema。
- 实现 Preset Loader。
- 实现 Preset Migration。
- 接入六层语义扩展。
- 建立扩展输出验证。

**完成标准：** Preset 和语义 Plugin 能够受控组合。

### M5：Renderer 与第三方扩展

- 接入 Renderer Provider。
- 完善 Resource Adapter。
- 完善 Worker Extension。
- 建立扩展 Conformance Suite。
- 建立兼容性回归测试。

**完成标准：** 扩展体系具备稳定的工程化接入能力。

---

## 21. 架构禁止事项

禁止：

1. 将 Preset 与 Plugin 混为一体。
2. 让 Core Engine 依赖具体第三方 Plugin。
3. 允许 Plugin 直接修改 Runtime 私有状态。
4. 允许 Plugin 绕过 Semantic Pipeline。
5. 允许 Plugin 绕过 Renderer Selector。
6. 未声明版本和依赖就激活扩展。
7. 在没有 Contract 的情况下注册能力。
8. 允许能力冲突静默覆盖。
9. 将 Worker 当作完整安全沙箱。
10. 将所有扩展默认授予全部权限。
11. 将扩展加载失败传播为整个 Runtime 崩溃。
12. 在扩展停用时忽略资源清理。
13. 允许 Preset 包含未经授权的可执行逻辑。
14. 允许第三方扩展依赖核心私有实现。
15. 在破坏性 API 变更后继续假定旧扩展兼容。
16. 将远程加载作为 V1.0 的必需能力。
17. 将扩展市场和扩展运行时混为一体。
18. 允许未经验证的扩展输出直接进入核心语义执行体系。

---

## 22. 架构决策记录

### ADR-EXT-001：三类扩展形态

**决策：** 明确区分 Preset、Plugin 和 Extension。

### ADR-EXT-002：契约优先

**决策：** 所有 Plugin 必须遵循公开 Extension Contract。

### ADR-EXT-003：Registry 与 Manager 分离

**决策：** Registry 负责索引，Manager 负责生命周期。

### ADR-EXT-004：能力显式声明

**决策：** Plugin 必须声明 Capability，不允许隐式覆盖。

### ADR-EXT-005：扩展权限最小化

**决策：** 扩展仅获得必要权限，访问服务必须经过权限检查。

### ADR-EXT-006：Preset 声明式化

**决策：** Preset 以声明式数据为核心，不承担可执行插件职责。

### ADR-EXT-007：Renderer 扩展遵循统一契约

**决策：** Renderer Plugin 必须遵循 Renderer Contract 和 Conformance 体系。

### ADR-EXT-008：渐进式扩展能力

**决策：** V1.0 优先实现本地注册、受控生命周期和能力契约，不强制远程动态加载或在线市场。

---

## 23. 冻结建议

建议冻结以下架构基线：

1. Preset、Plugin、Extension 三类概念边界。
2. Extension API 与 Extension Contract。
3. Extension Registry 与 Extension Manager 分离。
4. Extension Lifecycle 状态模型。
5. Extension Dependency Resolver。
6. Capability Registry。
7. 六层语义扩展契约。
8. Renderer Provider 扩展契约。
9. Extension Permission Policy。
10. Preset Schema 与迁移机制。
11. 扩展诊断与兼容性验证体系。
12. V1.0 本地注册优先的实施边界。

以上决策为 V1.0 Proposed 基线，完成实现验证后再进入 Frozen 状态。

---

## 24. 最终规范结论

GAQ-07-01 建立了 Generative Geometric Art Engine 的扩展体系总体架构。

Preset 负责声明式创作配置，Plugin 负责提供可执行扩展能力，Extension 负责定义并治理扩展机制。

通过统一的契约、注册、生命周期、依赖、权限和兼容性体系，使核心引擎能够在不牺牲架构稳定性的前提下持续扩展。

**最终原则：核心保持稳定，扩展遵循契约，能力显式注册，生命周期受控，权限最小化，兼容性可验证。**