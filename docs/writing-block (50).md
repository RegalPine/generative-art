# GAQ-07-06：Extension Registry、发现与依赖解析规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-06 |
| 规范名称 | Extension Registry、发现与依赖解析规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-07-01、GAQ-07-02、GAQ-07-03、GAQ-07-04、GAQ-07-05 |
| 适用范围 | Extension 注册、发现、索引、查询、版本选择、依赖解析、冲突检测和能力绑定 |

---

## 1. 概述

### 1.1 建设背景

随着 Generative Geometric Art Engine 的扩展体系逐步建立，Preset、Plugin 和 Extension 将形成多来源、多版本、多能力的扩展生态。

扩展数量增加后，需要解决以下问题：

- 如何统一管理扩展声明和注册信息。
- 如何发现引擎内置和第三方扩展。
- 如何区分扩展定义、扩展实例和运行时能力。
- 如何处理多个 Plugin 提供相同 Capability 的情况。
- 如何解析 Plugin 之间的版本依赖。
- 如何检测依赖循环、版本冲突和能力冲突。
- 如何保证注册、激活和卸载过程的一致性。
- 如何防止扩展注册信息被越权修改。
- 如何在扩展变化后重新计算依赖关系。

本规范建立统一的 Extension Registry 和 Dependency Resolution 体系。

### 1.2 建设目标

1. 建立统一的 Extension Registry。
2. 定义 Extension Discovery 模型。
3. 区分 Manifest、Descriptor、Registration 和 Runtime Instance。
4. 建立 Capability Index。
5. 建立 Plugin Provider Registry。
6. 建立版本约束和依赖解析模型。
7. 建立依赖 DAG 与循环检测机制。
8. 建立 Capability 冲突处理策略。
9. 支持确定性依赖解析。
10. 支持注册、激活、停用和卸载期间的原子性。
11. 支持依赖变更后的增量重新解析。
12. 为扩展诊断、审计和测试提供统一数据模型。

### 1.3 非目标

本规范不负责：

- Plugin API 本身的定义。
- Plugin 生命周期状态机。
- Plugin 权限和隔离机制。
- Preset 内容模型及参数迁移。
- Marketplace 交易和商业化。
- 远程扩展代码的自动下载和执行。
- 任意来源代码的安全认证。

---

## 2. 核心概念与术语

### 2.1 Extension

Extension 是引擎支持的可扩展能力定义或扩展实现。

Extension 可以是：

- Built-in Extension。
- Plugin-provided Extension。
- Application-provided Extension。
- Runtime-provided Extension。

### 2.2 Extension Provider

Extension Provider 是提供一个或多个 Extension 的来源实体。

一个 Plugin 可以提供多个 Extension。

一个 Extension 也可能存在多个 Provider。

### 2.3 Extension Descriptor

Extension Descriptor 是 Extension 的标准化元数据。

它描述：

- Extension 身份。
- 版本。
- 类型。
- Capability。
- 依赖。
- 兼容范围。
- 生命周期要求。
- 提供者身份。

### 2.4 Extension Registration

Extension Registration 是 Extension 被注册到 Registry 的记录。

Registration 不代表 Extension 已加载或已激活。

### 2.5 Extension Instance

Extension Instance 是 Extension 在运行时创建的具体实例。

必须区分：

- Extension Definition。
- Extension Registration。
- Extension Instance。

三者不能混为一谈。

### 2.6 Capability

Capability 是 Extension 对外提供的可发现、可绑定和可调用能力。

例如：

- `geometry.generator`
- `pattern.generator`
- `layout.algorithm`
- `motion.controller`
- `color.palette`
- `material.provider`
- `renderer.backend`
- `pipeline.stage`

### 2.7 Dependency

Dependency 描述一个 Extension 或 Plugin 对其他扩展、能力或引擎版本的依赖关系。

---

## 3. 总体架构

### 3.1 架构组成

Extension Registry 子系统由以下模块组成：

| 模块 | 职责 |
|---|---|
| Extension Discovery | 发现候选扩展 |
| Manifest Reader | 读取扩展声明 |
| Descriptor Validator | 验证扩展元数据 |
| Extension Registry | 管理注册记录 |
| Provider Registry | 管理扩展提供者 |
| Capability Registry | 管理能力定义与提供者索引 |
| Dependency Resolver | 解析扩展依赖 |
| Version Resolver | 处理版本约束 |
| Conflict Detector | 检测依赖和能力冲突 |
| Extension Binder | 将能力绑定到运行时 |
| Registration Transaction | 保证注册操作原子性 |
| Registry Snapshot | 提供一致性只读视图 |
| Registry Diagnostics | 提供注册和解析诊断 |

### 3.2 架构关系

```mermaid
flowchart TD
    A[Extension Sources] --> B[Extension Discovery]
    B --> C[Manifest Reader]
    C --> D[Descriptor Validator]
    D --> E[Extension Registry]
    E --> F[Provider Registry]
    E --> G[Capability Registry]
    E --> H[Dependency Resolver]
    H --> I[Version Resolver]
    H --> J[Conflict Detector]
    H --> K[Dependency Graph]
    G --> L[Extension Binder]
    K --> L
    L --> M[Runtime Extension Context]
    E --> N[Registry Snapshot]
    H --> O[Resolution Diagnostics]
```

### 3.3 依赖方向

Registry 可以依赖：

- Plugin Contract。
- Extension Descriptor。
- Capability Model。
- Version Constraint Model。
- Permission Manager。
- Plugin Lifecycle Manager。

Registry 不得依赖：

- 具体 Geometry 算法实现。
- 具体 Renderer 绘制实现。
- Scene 内部可变对象。
- 具体 Plugin 私有实现细节。

### 3.4 子系统边界

Extension Registry 负责管理和解析扩展元数据及绑定关系。

Plugin Lifecycle Manager 负责实际加载、初始化、激活和卸载。

两者职责必须分离。

---

## 4. Extension 身份模型

### 4.1 Extension ID

Extension ID 是扩展定义的稳定标识。

建议采用：

`<namespace>.<domain>.<name>`

例如：

- `regalpine.geometry.polygon`
- `regalpine.pattern.grid`
- `regalpine.layout.radial`
- `regalpine.color.palette`
- `regalpine.material.gradient`

### 4.2 Provider ID

Provider ID 标识扩展来源。

例如：

- `regalpine.core`
- `regalpine.plugin.pattern-pack`
- `vendor.example.geometry-suite`

### 4.3 Instance ID

Extension Instance ID 标识某次运行时实例。

必须保证同一 Extension 多次实例化时具有不同 Instance ID。

### 4.4 Registration ID

Registration ID 标识 Registry 中的一条注册记录。

注册记录应包含 Extension ID、Provider ID 和版本等身份信息。

### 4.5 身份稳定性

- Extension ID 不因版本升级而改变。
- Provider ID 不因实例重建而改变。
- Registration ID 不得被不同注册记录复用。
- Instance ID 每次创建都应唯一。
- Generation 用于识别同一扩展重新加载后的运行代次。

### 4.6 身份模型

```ts
interface ExtensionIdentity {
  extensionId: string;

  providerId: string;

  version: string;

  registrationId: string;

  instanceId?: string;

  generation?: number;
}
```

---

## 5. Extension Descriptor

### 5.1 标准模型

```ts
interface ExtensionDescriptor {
  extensionId: string;

  providerId: string;

  version: string;

  extensionType: ExtensionType;

  displayName: string;

  description?: string;

  apiVersion: string;

  engineVersionRange: string;

  capabilities: CapabilityDeclaration[];

  dependencies?: ExtensionDependency[];

  conflicts?: ExtensionConflictDeclaration[];

  executionRequirements?: ExecutionRequirements;

  metadata?: Record<string, unknown>;
}

type ExtensionType =
  | "geometry"
  | "pattern"
  | "layout"
  | "motion"
  | "color"
  | "material"
  | "pipeline"
  | "renderer"
  | "resource"
  | "utility";
```

### 5.2 Descriptor 验证

Descriptor 必须通过以下验证：

- 必填字段验证。
- Extension ID 格式验证。
- Provider ID 格式验证。
- 版本格式验证。
- Extension Type 验证。
- API Version 验证。
- Engine Version Range 验证。
- Capability 声明验证。
- Dependency 声明验证。
- Conflict 声明验证。
- 元数据大小限制。

### 5.3 未知字段

未知字段默认不参与核心解析。

如果 Descriptor Schema 声明为严格模式，未知字段必须拒绝。

### 5.4 Descriptor 不可变性

Descriptor 一经注册，不得原地修改。

更新必须创建新的 Registration Revision 或通过重新注册事务提交。

---

## 6. Extension Discovery

### 6.1 发现来源

V1.0 支持以下发现来源：

| 来源 | 说明 |
|---|---|
| Built-in | 引擎内置扩展 |
| Application Bundled | 应用随包提供的扩展 |
| Explicit Import | 用户或应用显式导入 |
| Programmatic Registration | Host API 注册 |
| Local Package | 本地已安装扩展 |

远程 Marketplace Discovery 不纳入 V1.0 核心实现。

### 6.2 Discovery Provider

```ts
interface ExtensionDiscoveryProvider {
  readonly providerId: string;

  discover(
    context: DiscoveryContext
  ): Promise<DiscoveryResult>;
}
```

### 6.3 Discovery Context

```ts
interface DiscoveryContext {
  engineVersion: string;

  apiVersions: readonly string[];

  platform: string;

  runtimeMode: string;
}
```

### 6.4 Discovery Result

```ts
interface DiscoveryResult {
  providerId: string;

  descriptors: readonly ExtensionDescriptor[];

  warnings: readonly DiscoveryWarning[];

  completedAt: number;
}
```

### 6.5 发现与注册分离

发现成功不代表注册成功。

完整流程：

1. Discover。
2. Read Manifest。
3. Validate Descriptor。
4. Verify Provider。
5. Check Duplicate。
6. Create Registration。
7. Update Registry Snapshot。

### 6.6 发现失败

一个 Provider 发现失败时，不应自动导致其他 Provider 发现失败。

必须提供部分成功结果和独立错误记录。

### 6.7 发现频率

Discovery 不应在每次 Render Frame 中执行。

建议：

- Runtime 初始化时发现。
- 显式导入后发现。
- Provider 更新后发现。
- 用户显式刷新。
- Registry 变更时按需增量发现。

---

## 7. Extension Registry

### 7.1 职责

Extension Registry 是扩展定义和注册状态的权威索引。

负责：

- 注册。
- 注销。
- 查询。
- 枚举。
- 版本索引。
- Provider 索引。
- Capability 索引。
- Registry Snapshot。
- 注册事务。
- 变更通知。

### 7.2 注册状态

```ts
type RegistrationState =
  | "discovered"
  | "validated"
  | "registered"
  | "resolving"
  | "resolved"
  | "rejected"
  | "unregistering"
  | "unregistered";
```

状态不代表 Plugin Lifecycle State。

### 7.3 注册记录

```ts
interface ExtensionRegistration {
  registrationId: string;

  descriptor: ExtensionDescriptor;

  providerId: string;

  state: RegistrationState;

  registeredAt: number;

  registryRevision: number;

  trustLevel: string;

  integrityStatus: string;
}
```

### 7.4 Registry API

```ts
interface ExtensionRegistry {
  register(
    descriptor: ExtensionDescriptor
  ): Promise<RegistrationResult>;

  unregister(
    registrationId: string
  ): Promise<UnregistrationResult>;

  get(
    extensionId: string
  ): readonly ExtensionRegistration[];

  getByRegistrationId(
    registrationId: string
  ): ExtensionRegistration | undefined;

  findByCapability(
    capabilityId: string
  ): readonly ExtensionRegistration[];

  findByProvider(
    providerId: string
  ): readonly ExtensionRegistration[];

  createSnapshot(): RegistrySnapshot;
}
```

### 7.5 查询原则

- 查询结果必须稳定排序。
- 不得直接返回可修改的内部集合。
- 查询结果应提供只读视图。
- 必须明确返回所有版本还是选定版本。
- 不得将未解析的 Registration 伪装成可用扩展。

### 7.6 注册事务

注册流程必须具有事务性：

```text
Begin Transaction
      |
      v
Validate Descriptor
      |
      v
Check Identity
      |
      v
Check Provider
      |
      v
Check Capability
      |
      v
Update Registry Indexes
      |
      v
Create New Snapshot
      |
      v
Commit
```

任一关键步骤失败，必须回滚索引和注册记录。

### 7.7 Registry Revision

每次有效注册变更应产生新的 Registry Revision。

无实际变化的重复操作不应增加 Revision。

### 7.8 Registry Snapshot

Registry Snapshot 必须不可变。

至少包含：

- Revision。
- Registrations。
- Providers。
- Capability Index。
- Dependency Metadata。
- Creation Timestamp。

正在执行的 Dependency Resolution 应绑定确定的 Snapshot，避免解析过程中 Registry 发生变化。

---

## 8. Provider Registry

### 8.1 职责

Provider Registry 管理 Extension 来源。

一个 Provider 可以提供多个 Extension。

### 8.2 Provider 模型

```ts
interface ExtensionProviderDescriptor {
  providerId: string;

  providerType:
    | "builtin"
    | "application"
    | "plugin"
    | "local-package";

  name: string;

  version?: string;

  trustLevel: string;

  integrityStatus: string;

  metadata?: Record<string, unknown>;
}
```

### 8.3 Provider 状态

- Discovered。
- Verified。
- Registered。
- Active。
- Disabled。
- Failed。
- Removed。

### 8.4 Provider 隔离

Provider 被禁用时：

- 阻止新的 Extension Activation。
- 标记关联 Registration 不可用。
- 检查被依赖关系。
- 按策略停用关联 Extension。
- 保留诊断信息。

不得直接删除仍被其他 Extension 引用的注册记录。

---

## 9. Capability Registry

### 9.1 职责

Capability Registry 负责维护能力定义和能力提供者索引。

### 9.2 Capability ID

采用稳定命名：

`<domain>.<capability>`

例如：

- `geometry.generator`
- `pattern.generator`
- `layout.algorithm`
- `motion.controller`
- `color.palette`
- `material.provider`
- `renderer.backend`
- `pipeline.stage`

### 9.3 Capability Descriptor

```ts
interface CapabilityDescriptor {
  capabilityId: string;

  contractVersion: string;

  cardinality:
    | "single"
    | "multiple";

  selectionPolicy:
    | "explicit"
    | "priority"
    | "multi-provider";

  requiredPermissions: readonly string[];

  metadata?: Record<string, unknown>;
}
```

### 9.4 Capability Declaration

```ts
interface CapabilityDeclaration {
  capabilityId: string;

  contractVersion: string;

  implementationId: string;

  priority?: number;

  metadata?: Record<string, unknown>;
}
```

### 9.5 能力多重性

Capability 可以采用：

- Single Provider。
- Multiple Providers。

Single Provider 只能绑定一个有效提供者。

Multiple Providers 允许多个实现同时注册，由消费方选择或聚合。

### 9.6 Capability Binding

Capability Binding 负责把声明的能力绑定到具体运行时 Extension Instance。

```ts
interface CapabilityBinding {
  capabilityId: string;

  registrationId: string;

  instanceId: string;

  contractVersion: string;

  bindingRevision: number;
}
```

Binding 只能在 Extension 完成必要的解析、加载和激活后进入可调用状态。

### 9.7 Capability 兼容性

必须验证：

- Capability ID。
- Contract Version。
- Provider 状态。
- Extension 状态。
- Permission Grant。
- Execution Requirements。
- Consumer Requirements。

---

## 10. 版本模型

### 10.1 版本体系

必须区分：

| 版本 | 含义 |
|---|---|
| Extension Version | Extension 自身版本 |
| Plugin Version | Plugin 包版本 |
| Extension API Version | 扩展 API 版本 |
| Contract Version | Capability 契约版本 |
| Engine Version | 引擎版本 |
| Registry Schema Version | Registry 数据结构版本 |

### 10.2 版本格式

Extension Version 推荐采用 Semantic Versioning。

格式：

`MAJOR.MINOR.PATCH`

### 10.3 版本约束

```ts
interface VersionConstraint {
  range: string;

  includePrerelease?: boolean;
}
```

### 10.4 版本兼容

默认规则：

- PATCH：兼容修复。
- MINOR：向后兼容功能扩展。
- MAJOR：不保证向后兼容。
- Pre-release：默认不参与稳定版本选择。

如果实际 Contract 不符合版本语义，必须以 Contract Compatibility Validator 的结果为准。

### 10.5 兼容性校验

必须分别检查：

- Engine Version。
- Extension API Version。
- Capability Contract Version。
- Dependency Version。

不得只检查 Plugin Version。

---

## 11. Dependency Model

### 11.1 依赖类型

```ts
type DependencyKind =
  | "extension"
  | "plugin"
  | "capability"
  | "engine"
  | "contract";
```

### 11.2 依赖声明

```ts
interface ExtensionDependency {
  dependencyId: string;

  dependencyKind: DependencyKind;

  versionRange: string;

  optional: boolean;

  activationRequired: boolean;

  capabilityId?: string;

  reason?: string;
}
```

### 11.3 依赖语义

- Required Dependency：必须满足，否则拒绝解析。
- Optional Dependency：缺失时允许继续，但必须记录。
- Activation Dependency：要求依赖项在当前扩展激活前可用。
- Runtime Dependency：允许延迟绑定，但调用前必须验证可用性。

### 11.4 依赖来源

依赖解析必须明确依赖目标：

- Extension ID。
- Plugin ID。
- Capability ID。
- Engine Version。
- Contract Version。

禁止使用含义不明确的自由文本依赖。

### 11.5 依赖图

采用有向图：

`A → B` 表示 A 依赖 B。

依赖方向必须统一。

### 11.6 依赖节点

```ts
interface DependencyNode {
  nodeId: string;

  extensionId: string;

  registrationId: string;

  version: string;

  providerId: string;
}
```

### 11.7 依赖边

```ts
interface DependencyEdge {
  sourceId: string;

  targetId: string;

  dependencyKind: DependencyKind;

  optional: boolean;

  versionRange: string;
}
```

### 11.8 循环依赖

默认禁止 Required Dependency 构成循环。

必须使用 DFS 或 Tarjan Strongly Connected Components 等算法检测循环。

Optional Dependency 不得通过隐藏循环关系绕过核心依赖检查。

### 11.9 拓扑排序

解析成功的依赖图必须能够进行拓扑排序。

激活顺序：

依赖项优先，依赖方随后。

卸载顺序：

依赖方优先，依赖项随后。

---

## 12. Dependency Resolution

### 12.1 解析目标

Dependency Resolver 根据 Registry Snapshot、Root Requirements 和 Resolution Policy 计算可满足的扩展集合。

### 12.2 输入

```ts
interface ResolutionRequest {
  roots: readonly ExtensionRequirement[];

  registryRevision: number;

  engineVersion: string;

  policy: ResolutionPolicy;
}
```

### 12.3 Root Requirement

```ts
interface ExtensionRequirement {
  extensionId?: string;

  capabilityId?: string;

  versionRange?: string;

  providerId?: string;

  required: boolean;
}
```

必须至少指定 Extension ID 或 Capability ID。

### 12.4 解析策略

```ts
interface ResolutionPolicy {
  allowPrerelease: boolean;

  allowOptionalDependencies: boolean;

  providerPreference?: readonly string[];

  capabilitySelection:
    | "explicit"
    | "highest-compatible"
    | "priority";

  conflictPolicy:
    | "reject"
    | "explicit-resolution";
}
```

### 12.5 解析阶段

```text
Resolution Request
       |
       v
Validate Root Requirements
       |
       v
Read Registry Snapshot
       |
       v
Find Candidate Extensions
       |
       v
Validate Engine Compatibility
       |
       v
Resolve Version Constraints
       |
       v
Expand Dependency Graph
       |
       v
Detect Cycles
       |
       v
Detect Conflicts
       |
       v
Validate Capabilities
       |
       v
Build Activation Plan
       |
       v
Resolution Result
```

### 12.6 候选选择

候选选择必须确定性。

推荐排序：

1. 显式指定的 Registration。
2. 显式指定的 Provider。
3. 满足全部版本约束的稳定版本。
4. 满足 Contract 的兼容版本。
5. 符合 Host Preference 的 Provider。
6. Extension Version 降序。
7. Provider ID 字典序。
8. Registration ID 字典序。

优先级只允许在明确声明的 Capability Selection Policy 中参与决策。

### 12.7 多版本共存

V1.0 默认允许不同版本 Registration 共存。

但同一个 Plugin 内部的依赖必须遵守 Plugin 自身的模块和版本约束。

同一个 Capability 是否允许多个版本同时绑定，由 Capability Contract 决定。

### 12.8 解析结果

```ts
interface ResolutionResult {
  resolutionId: string;

  registryRevision: number;

  status:
    | "resolved"
    | "partially-resolved"
    | "failed";

  selectedRegistrations: readonly string[];

  dependencyGraph: DependencyGraph;

  activationOrder: readonly string[];

  unresolved: readonly UnresolvedDependency[];

  conflicts: readonly ResolutionConflict[];

  warnings: readonly ResolutionWarning[];
}
```

### 12.9 确定性

相同输入：

- Registry Revision。
- Root Requirements。
- Engine Version。
- Resolution Policy。

必须产生相同的选择结果。

如果依赖外部状态，必须把相关状态作为显式输入并纳入结果记录。

---

## 13. 冲突检测与解决

### 13.1 冲突分类

| 类型 | 说明 |
|---|---|
| Identity Conflict | Extension 身份冲突 |
| Version Conflict | 版本约束无法同时满足 |
| Provider Conflict | Provider 来源冲突 |
| Capability Conflict | 多个实现争夺单一能力 |
| Contract Conflict | 契约版本不兼容 |
| Dependency Conflict | 依赖条件互斥 |
| Execution Conflict | 执行环境要求冲突 |
| Permission Conflict | 权限要求无法满足 |
| Resource Conflict | 资源预算无法满足 |

### 13.2 Identity Conflict

同一 Provider 下不得出现无法区分的重复 Extension Identity。

不同 Provider 可以提供同一个 Extension ID，但必须通过版本和 Provider 选择规则明确区分。

### 13.3 Version Conflict

如果多个依赖对同一个 Extension 提出不兼容的版本约束：

- 默认拒绝解析。
- 不允许静默选择某一个约束。
- 输出完整冲突链。
- 支持用户或 Host 显式指定解决策略。

### 13.4 Capability Conflict

Single Provider Capability 存在多个候选实现时：

- 显式指定 Provider。
- 使用已配置 Priority。
- 使用明确的 Host Selection Policy。
- 如果仍无法确定，拒绝绑定。

不得使用不稳定的注册先后顺序作为默认选择规则。

### 13.5 冲突结果

```ts
interface ResolutionConflict {
  conflictId: string;

  conflictType: string;

  participants: readonly string[];

  description: string;

  severity:
    | "warning"
    | "error"
    | "critical";

  suggestedResolution?: string;
}
```

### 13.6 冲突解决记录

任何人工或策略驱动的冲突解决都必须留下 Resolution Decision。

记录：

- 冲突对象。
- 参与者。
- 选择结果。
- 决策策略。
- 决策主体。
- Registry Revision。
- 决策时间。

---

## 14. Extension Activation Plan

### 14.1 目标

Dependency Resolver 只产生 Activation Plan，不直接执行 Plugin 生命周期操作。

### 14.2 Activation Plan

```ts
interface ActivationPlan {
  planId: string;

  registryRevision: number;

  resolutionId: string;

  orderedRegistrations: readonly string[];

  capabilityBindings: readonly CapabilityBinding[];

  requiredPermissions: readonly string[];

  resourceRequirements: ResourceRequirements;

  createdAt: number;
}
```

### 14.3 计划执行

执行方为 Plugin Lifecycle Manager。

执行前必须重新验证：

- Registry Revision。
- Registration State。
- Permission Grant。
- Provider State。
- Resource Budget。
- Dependency Availability。

### 14.4 执行失败

部分 Extension 激活失败时：

- 不能将整个计划标记为成功。
- 必须记录失败节点。
- 必须识别已激活节点。
- 必须按事务策略处理已激活节点。
- 不得留下不可追踪的 Capability Binding。

### 14.5 回滚

默认采用依赖逆序停用。

对于声明为独立且允许部分成功的可选扩展，可以采用部分提交策略，但必须明确记录结果。

---

## 15. Registry 变更与增量解析

### 15.1 变更类型

- Registration Added。
- Registration Removed。
- Descriptor Updated。
- Provider Disabled。
- Provider Re-enabled。
- Capability Changed。
- Dependency Changed。
- Version Changed。
- Trust Status Changed。
- Integrity Status Changed。

### 15.2 Registry ChangeSet

```ts
interface RegistryChangeSet {
  previousRevision: number;

  currentRevision: number;

  added: readonly string[];

  removed: readonly string[];

  updated: readonly string[];

  affectedProviders: readonly string[];

  affectedCapabilities: readonly string[];
}
```

### 15.3 增量失效

发生变化后只重新解析受影响的依赖子图。

如果无法可靠确定影响范围，必须执行完整解析。

### 15.4 运行中变更

正在使用的 Registry Snapshot 不得被原地修改。

变更通过新 Snapshot 提交。

运行时可采用：

- Immediate Re-resolution。
- Deferred Re-resolution。
- Explicit Reload。

### 15.5 版本切换

切换 Extension Version 必须经过：

1. 新版本发现。
2. Descriptor 验证。
3. 依赖重新解析。
4. 权限重新评估。
5. 资源预算检查。
6. 新 Activation Plan。
7. 新实例激活。
8. 旧实例停用。
9. Capability Binding 原子切换。

具体是否采用先激活后切换，取决于资源预算和扩展兼容性。

---

## 16. 与 Plugin Lifecycle Manager 的集成

### 16.1 职责边界

| Extension Registry | Plugin Lifecycle Manager |
|---|---|
| 注册信息管理 | Plugin 加载 |
| Extension 发现 | Plugin 初始化 |
| Capability 索引 | Plugin 激活 |
| 依赖解析 | Plugin 停用 |
| 版本选择 | Plugin 卸载 |
| Activation Plan | 生命周期恢复 |
| Registration Snapshot | 运行实例管理 |

### 16.2 生命周期约束

Registry 不得直接调用 Plugin 私有生命周期方法。

所有加载、初始化和卸载必须通过 Lifecycle Manager。

### 16.3 状态一致性

Registry Registration State 与 Plugin Lifecycle State 必须保持可追踪关联，但不得合并为一个状态机。

### 16.4 注销约束

如果 Registration 仍被活动 Extension 依赖：

- 默认拒绝直接注销。
- 或先生成依赖迁移计划。
- 或执行级联停用。

默认策略为 Reject If In Use。

---

## 17. 持久化与恢复

### 17.1 持久化内容

可持久化：

- Provider Metadata。
- Extension Descriptor。
- Registration Metadata。
- Registry Revision。
- Trust Metadata。
- Integrity Metadata。
- Resolution Decision。
- Dependency Lock。
- User Selection。

### 17.2 不持久化运行实例

不得将 Extension Instance、活动对象引用和运行时函数持久化为 Registry 数据。

### 17.3 Registry Recovery

恢复时必须：

1. 加载持久化注册信息。
2. 验证 Schema Version。
3. 验证 Descriptor。
4. 验证 Provider。
5. 检查完整性状态。
6. 重建 Capability Index。
7. 重建 Dependency Graph。
8. 重新计算可用性。

不能假设上次运行时的激活状态在当前环境仍然有效。

---

## 18. 诊断与可观测性

### 18.1 Registry 指标

建议采集：

- `extension.discovery.duration`
- `extension.discovery.count`
- `extension.registration.count`
- `extension.registration.failure.count`
- `extension.registry.revision`
- `extension.capability.provider.count`
- `extension.dependency.resolve.duration`
- `extension.dependency.resolve.failure.count`
- `extension.dependency.cycle.count`
- `extension.conflict.count`
- `extension.activation.plan.count`
- `extension.registry.rebuild.duration`

### 18.2 诊断信息

每次 Dependency Resolution 应保留：

- Resolution ID。
- Registry Revision。
- Root Requirements。
- Selected Registrations。
- Rejected Candidates。
- Version Constraints。
- Dependency Graph。
- Conflict List。
- Activation Order。
- Warnings。

### 18.3 解释能力

必须能够回答：

- 为什么选择这个 Extension？
- 为什么拒绝另一个版本？
- 为什么某个 Capability 不可用？
- 哪个依赖导致解析失败？
- 哪个节点构成循环依赖？
- 哪个 Provider 引入冲突？
- 为什么某个扩展不能激活？

---

## 19. 错误模型

错误码采用 `GAQ-REG` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-REG-001 | Extension Descriptor 无效 |
| GAQ-REG-002 | Extension ID 无效 |
| GAQ-REG-003 | Provider 不存在 |
| GAQ-REG-004 | Registration 已存在 |
| GAQ-REG-005 | Registration 不存在 |
| GAQ-REG-006 | Registration 状态不允许操作 |
| GAQ-REG-007 | Registry Revision 冲突 |
| GAQ-REG-008 | Capability 未注册 |
| GAQ-REG-009 | Capability 契约不兼容 |
| GAQ-REG-010 | 单一能力 Provider 冲突 |
| GAQ-REG-011 | Extension 版本无效 |
| GAQ-REG-012 | 版本约束无法满足 |
| GAQ-REG-013 | 必需依赖缺失 |
| GAQ-REG-014 | 依赖循环 |
| GAQ-REG-015 | 依赖冲突 |
| GAQ-REG-016 | Engine Version 不兼容 |
| GAQ-REG-017 | Extension API 不兼容 |
| GAQ-REG-018 | Dependency Resolution 失败 |
| GAQ-REG-019 | Activation Plan 无效 |
| GAQ-REG-020 | Provider 已禁用 |
| GAQ-REG-021 | Extension 正被依赖 |
| GAQ-REG-022 | Registry Transaction 失败 |
| GAQ-REG-023 | Registry Snapshot 失效 |
| GAQ-REG-024 | Descriptor Schema 不兼容 |
| GAQ-REG-025 | 增量解析失败 |

---

## 20. 测试与验收标准

### 20.1 测试分层

- Descriptor Unit Test。
- Discovery Contract Test。
- Registry Unit Test。
- Registry Transaction Test。
- Provider Registry Test。
- Capability Registry Test。
- Version Resolver Test。
- Dependency Graph Test。
- Conflict Detection Test。
- Activation Plan Test。
- Registry Recovery Test。
- Integration Test。
- Deterministic Resolution Test。

### 20.2 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| REG-001 | Extension 身份模型明确 | P0 |
| REG-002 | Descriptor Schema 完整 | P0 |
| REG-003 | Descriptor 不可变 | P0 |
| REG-004 | Discovery 与 Registration 分离 | P0 |
| REG-005 | 支持多来源发现 | P0 |
| REG-006 | 单个 Provider 失败不影响其他 Provider | P0 |
| REG-007 | Registry 注册具有事务性 | P0 |
| REG-008 | Registry Revision 正确递增 | P0 |
| REG-009 | Snapshot 不可变 | P0 |
| REG-010 | Provider Registry 可查询 | P0 |
| REG-011 | Capability Registry 可查询 | P0 |
| REG-012 | Capability 单一和多重提供模式有效 | P0 |
| REG-013 | Capability Contract 版本得到验证 | P0 |
| REG-014 | 版本模型区分不同版本类型 | P0 |
| REG-015 | SemVer 约束解析正确 | P0 |
| REG-016 | Engine Version 兼容性验证有效 | P0 |
| REG-017 | Required Dependency 缺失时拒绝解析 | P0 |
| REG-018 | Optional Dependency 缺失时正确降级 | P1 |
| REG-019 | 依赖 DAG 构建正确 | P0 |
| REG-020 | 循环依赖检测有效 | P0 |
| REG-021 | 拓扑排序确定 | P0 |
| REG-022 | 版本冲突能够解释 | P0 |
| REG-023 | Capability 冲突能够解释 | P0 |
| REG-024 | 候选选择具有确定性 | P0 |
| REG-025 | 多版本 Registration 可共存 | P1 |
| REG-026 | Activation Plan 不直接执行生命周期 | P0 |
| REG-027 | Lifecycle Manager 执行前重新验证状态 | P0 |
| REG-028 | Registration 注销检查依赖关系 | P0 |
| REG-029 | Registry 变化产生 ChangeSet | P1 |
| REG-030 | 支持增量重新解析 | P1 |
| REG-031 | 增量解析失败时支持完整解析回退 | P0 |
| REG-032 | Registry Recovery 能够重建索引 | P0 |
| REG-033 | Resolution Diagnostics 完整 | P0 |
| REG-034 | 相同输入产生相同解析结果 | P0 |
| REG-035 | 权限与完整性状态纳入可用性检查 | P0 |

---

## 21. 分阶段实施计划

### Phase 1：Registry Core

实现：

- Extension Descriptor。
- Provider Descriptor。
- Extension Registry。
- Provider Registry。
- Registry Snapshot。
- Registry Transaction。

验收：

- 注册、查询、注销。
- Revision。
- Snapshot。
- 事务回滚。

### Phase 2：Capability Registry

实现：

- Capability Descriptor。
- Capability Index。
- Provider Selection。
- Contract Compatibility。

验收：

- 能力注册。
- 能力查询。
- 单一和多重 Provider。
- 冲突检测。

### Phase 3：Dependency Resolver

实现：

- Version Constraint。
- Dependency Graph。
- Cycle Detection。
- Topological Sort。
- Conflict Detector。
- Deterministic Resolver。

验收：

- Required/Optional Dependency。
- 版本约束。
- 循环检测。
- 确定性解析。

### Phase 4：Activation Integration

实现：

- Activation Plan。
- Lifecycle Manager Adapter。
- Capability Binder。
- Dependency Revalidation。
- Activation Rollback。

验收：

- 依赖顺序激活。
- 逆序停用。
- Capability 原子绑定。
- 激活失败回滚。

### Phase 5：增量解析与治理

实现：

- Registry ChangeSet。
- Dependency Impact Analysis。
- Incremental Resolution。
- Resolution Diagnostics。
- Registry Recovery。

验收：

- 增量失效。
- 完整解析回退。
- 可解释诊断。
- 持久化恢复。

---

## 22. 禁止事项

1. 禁止将 Discovery 结果直接视为可激活 Extension。
2. 禁止将 Registration State 与 Plugin Lifecycle State 合并。
3. 禁止直接修改已注册 Descriptor。
4. 禁止通过不稳定的注册顺序选择 Capability Provider。
5. 禁止静默忽略版本冲突。
6. 禁止 Required Dependency 存在循环。
7. 禁止 Dependency Resolver 直接执行 Plugin 生命周期。
8. 禁止在注册事务失败后保留部分索引。
9. 禁止在运行中原地修改 Registry Snapshot。
10. 禁止绕过 Permission Manager 绑定受保护 Capability。
11. 禁止将未激活 Extension 标记为可调用。
12. 禁止在注销仍被依赖的 Registration 时不检查影响。
13. 禁止将增量解析失败解释为解析成功。
14. 禁止仅凭 Plugin Version 判断全部 Contract 兼容性。
15. 禁止将外部来源的 Extension 元数据直接信任为有效数据。

---

## 23. 架构决策记录（ADR）

### ADR-REG-001：采用统一 Extension Registry

**决策：** 所有扩展通过统一 Registry 管理。

**原因：**

- 避免不同扩展模块建立孤立注册表。
- 支持统一查询、治理和诊断。

### ADR-REG-002：分离 Registry 与 Lifecycle Manager

**决策：** Registry 管理定义与解析，Lifecycle Manager 管理运行实例。

**原因：**

- 保持职责单一。
- 避免注册和激活状态混淆。
- 支持独立测试。

### ADR-REG-003：采用不可变 Registry Snapshot

**决策：** 解析过程绑定明确 Registry Revision。

**原因：**

- 避免解析过程中的状态漂移。
- 保证结果可追踪。
- 支持确定性解析。

### ADR-REG-004：依赖图采用有向无环图

**决策：** Required Dependency 必须构成 DAG。

**原因：**

- 支持确定性激活顺序。
- 简化依赖影响分析。
- 防止循环加载。

### ADR-REG-005：Capability 多重性显式声明

**决策：** Capability 必须声明 Single 或 Multiple Provider。

**原因：**

- 避免隐式冲突。
- 支持不同扩展类型的选择策略。

### ADR-REG-006：Dependency Resolution 确定性

**决策：** 相同 Registry Snapshot 和解析输入必须得到相同结果。

**原因：**

- 支持复现。
- 支持测试。
- 支持问题诊断。

### ADR-REG-007：Activation Plan 与执行分离

**决策：** Resolver 只产生计划，由 Lifecycle Manager 执行。

**原因：**

- 避免解析器承担生命周期职责。
- 支持事务、回滚和安全检查。

---

## 24. 冻结建议

| 决策项 | 建议 |
|---|---|
| Registry | Unified Extension Registry |
| Provider 管理 | 独立 Provider Registry |
| Capability 管理 | 独立 Capability Registry |
| Descriptor | 不可变 |
| Registry Snapshot | 不可变 |
| Registration | 事务化 |
| Revision | 单调递增 |
| Dependency Graph | Required Dependency DAG |
| Cycle Policy | Reject |
| Version Model | SemVer + Contract Compatibility |
| Provider Selection | Deterministic |
| Capability Multiplicity | Single / Multiple |
| Resolution | Snapshot-based |
| Activation | Activation Plan |
| Lifecycle Execution | Plugin Lifecycle Manager |
| Unregistration | Reject If In Use |
| Incremental Resolution | 支持，失败回退完整解析 |

本规范状态为 Proposed。实施前需要进一步确认多版本共存策略、Capability Contract 兼容策略和持久化 Registry 的具体实现方式。

---

## 25. 与后续规范的关系

| 规范 | 负责内容 |
|---|---|
| GAQ-07-01 | Preset、Plugin 与 Extension 总体架构 |
| GAQ-07-02 | Preset Schema、参数模型与版本迁移 |
| GAQ-07-03 | Plugin API、Extension Contract 与开发规范 |
| GAQ-07-04 | Plugin 生命周期、加载与卸载治理 |
| GAQ-07-05 | Plugin 安全、权限与隔离模型 |
| GAQ-07-06 | Extension Registry、发现与依赖解析 |
| GAQ-07-07 | Preset Repository、导入导出与分发治理 |

**文档结束**

**规范状态：** V1.0 / Proposed  
**建议优先级：** P0  
**下一篇：** GAQ-07-07《Preset Repository、导入导出与分发治理规范》