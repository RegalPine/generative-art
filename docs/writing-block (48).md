# GAQ-07-04：Plugin 生命周期、加载与卸载治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-04 |
| 规范名称 | Plugin 生命周期、加载与卸载治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-07-01、GAQ-07-02、GAQ-07-03、GAQ-01-01、GAQ-01-03、GAQ-04-07、GAQ-05-01、GAQ-06-05 |
| 适用范围 | Plugin 发现、加载、初始化、激活、停用、卸载、故障恢复及资源回收 |

---

## 1. 概述

### 1.1 建设背景

GAQ-07-01 建立了 Preset、Plugin 与 Extension 的总体架构。

GAQ-07-02 定义了 Preset 数据结构、参数模型和版本迁移。

GAQ-07-03 建立了 Plugin API 和 Extension Contract。

在此基础上，需要进一步规范 Plugin 从被发现到被销毁的完整生命周期。

Plugin 生命周期管理不仅涉及代码加载，还涉及：

- Manifest 验证。
- 版本和依赖解析。
- 权限检查。
- 执行环境准备。
- Extension Context 创建。
- 能力注册。
- 初始化与激活。
- 运行时任务管理。
- 停用和卸载。
- 资源回收。
- 失败恢复。
- 生命周期事件和诊断。

如果缺少统一治理，容易产生重复注册、资源泄漏、依赖顺序错误、卸载后仍有任务运行、Runtime 状态污染等问题。

### 1.2 建设目标

1. 建立完整的 Plugin 生命周期状态机。
2. 规范 Plugin 发现、加载和初始化流程。
3. 建立依赖感知的初始化与激活顺序。
4. 规范 Plugin 激活和停用行为。
5. 建立事务式加载和卸载机制。
6. 统一任务、事件、资源和能力的生命周期管理。
7. 建立加载失败和卸载失败的恢复机制。
8. 建立重复加载和并发操作保护。
9. 建立 Plugin 生命周期诊断体系。
10. 确保 Plugin 生命周期变化不破坏 Runtime 和 Scene 的一致性。

### 1.3 非目标

本规范不负责：

- Plugin 权限规则的完整定义，见 GAQ-07-05。
- Plugin Registry 的完整数据模型，见 GAQ-07-06。
- Marketplace 安装与分发，见 GAQ-07-07。
- Plugin API 和 Extension Contract 的重新定义，见 GAQ-07-03。
- Renderer 内部资源生命周期的重新定义，见 GAQ-04-07。
- Worker 内部线程池实现，见 GAQ-05 系列。

---

## 2. 生命周期治理原则

### 2.1 状态显式化

Plugin 生命周期必须通过明确状态表示。

不得通过多个布尔值组合推断 Plugin 状态。

### 2.2 单一生命周期控制器

Plugin 的状态迁移必须由 Plugin Lifecycle Controller 统一管理。

Plugin 自身不得直接修改 Host 管理的生命周期状态。

### 2.3 加载与激活分离

Plugin 被加载不代表已经能够对外提供能力。

必须区分：

- Loaded：代码或模块已加载。
- Initialized：初始化完成。
- Active：能力已激活并可被调用。

### 2.4 依赖顺序确定

依赖关系必须影响加载、初始化、激活和卸载顺序。

禁止依赖异步任务的偶然完成顺序决定生命周期顺序。

### 2.5 失败不污染

生命周期操作必须具有明确的失败边界。

加载或激活失败不得导致部分注册长期残留。

### 2.6 资源可追踪

Plugin 创建的任务、事件监听、资源租约、扩展注册和定时任务必须能够追踪其所有者。

卸载时必须完成相应清理。

### 2.7 可观测与可恢复

所有重要状态迁移必须生成结构化事件和诊断信息。

恢复操作不得绕过状态机和资源所有权规则。

---

## 3. 生命周期总体架构

### 3.1 核心组件

| 组件 | 职责 |
|---|---|
| Plugin Lifecycle Controller | 生命周期状态管理 |
| Plugin Loader | 加载 Plugin 模块 |
| Plugin Validator | Manifest 和 Contract 验证 |
| Plugin Dependency Resolver | 依赖关系解析 |
| Plugin Initializer | 初始化 Plugin |
| Plugin Activator | 激活扩展能力 |
| Plugin Deactivator | 停用扩展能力 |
| Plugin Unloader | 卸载 Plugin |
| Plugin Runtime Registry | 管理运行实例 |
| Plugin Resource Tracker | 跟踪 Plugin 资源 |
| Plugin Task Tracker | 跟踪 Plugin 任务 |
| Plugin Recovery Manager | 故障恢复 |
| Plugin Lifecycle Diagnostics | 生命周期诊断 |

### 3.2 架构关系

```text
Plugin Management Facade
        |
        v
Plugin Lifecycle Controller
        |
        +-- Plugin Validator
        |
        +-- Dependency Resolver
        |
        +-- Plugin Loader
        |
        +-- Plugin Initializer
        |
        +-- Plugin Activator
        |
        +-- Plugin Deactivator
        |
        +-- Plugin Unloader
        |
        +-- Resource Tracker
        |
        +-- Task Tracker
        |
        +-- Recovery Manager
        |
        +-- Diagnostics
```

### 3.3 管理边界

Plugin Lifecycle Controller 负责协调生命周期。

它不直接承担：

- Plugin 业务算法执行。
- Renderer 绘制。
- Semantic Pipeline 计算。
- Worker 线程池内部调度。
- 资源内容的实际生成。

---

## 4. Plugin 生命周期状态机

### 4.1 状态定义

```ts
type PluginLifecycleState =
  | "discovered"
  | "validating"
  | "validated"
  | "resolving"
  | "resolved"
  | "loading"
  | "loaded"
  | "initializing"
  | "initialized"
  | "activating"
  | "active"
  | "deactivating"
  | "inactive"
  | "unloading"
  | "disposed"
  | "failed"
  | "recovering";
```

### 4.2 状态说明

| 状态 | 含义 |
|---|---|
| discovered | 已发现 Plugin |
| validating | 正在验证 Manifest 和契约 |
| validated | 验证通过 |
| resolving | 正在解析依赖和能力 |
| resolved | 依赖解析完成 |
| loading | 正在加载模块 |
| loaded | 模块已加载 |
| initializing | 正在初始化 |
| initialized | 初始化完成 |
| activating | 正在激活 |
| active | 已激活 |
| deactivating | 正在停用 |
| inactive | 已停用但仍保留实例 |
| unloading | 正在卸载 |
| disposed | 已销毁 |
| failed | 生命周期操作失败 |
| recovering | 正在执行恢复 |

### 4.3 标准状态流转

```text
Discovered
    |
    v
Validating
    |
    v
Validated
    |
    v
Resolving
    |
    v
Resolved
    |
    v
Loading
    |
    v
Loaded
    |
    v
Initializing
    |
    v
Initialized
    |
    v
Activating
    |
    v
Active
    |
    v
Deactivating
    |
    v
Inactive
    |
    v
Unloading
    |
    v
Disposed
```

失败状态可以从任何非终态进入。

`Disposed` 是终态。重新加载必须创建新的生命周期实例。

### 4.4 状态迁移规则

1. 状态只能由 Lifecycle Controller 修改。
2. 每次迁移必须记录前置状态和目标状态。
3. 非法状态迁移必须拒绝。
4. 状态迁移必须具有操作 ID。
5. 并发迁移必须经过串行化或冲突检测。
6. 失败状态必须保留失败阶段。
7. 恢复必须从明确的可恢复状态开始。

### 4.5 状态与可用性分离

生命周期状态和能力可用性不是同一概念。

例如：

- Plugin 可以处于 Active，但某个可选 Capability 暂时不可用。
- Plugin 可以处于 Inactive，但仍保留已加载代码和内部数据。
- Plugin 可以处于 Failed，但部分资源仍等待清理。

因此必须单独维护 Capability Availability。

---

## 5. 生命周期实例与身份

### 5.1 Plugin Runtime Instance

同一 Plugin ID 可以存在不同版本，但同一 Runtime Scope 中默认只允许一个有效版本实例。

```ts
interface PluginRuntimeInstance {
  readonly instanceId: string;

  readonly pluginId: string;

  readonly pluginVersion: string;

  readonly contractVersion: string;

  readonly state: PluginLifecycleState;

  readonly createdAt: number;

  readonly generation: number;
}
```

### 5.2 Instance ID

Instance ID 标识一次生命周期实例。

Plugin ID 标识逻辑身份。

Plugin Version 标识代码版本。

三者不能混用。

### 5.3 Generation

每次重新加载同一个 Plugin 时，必须产生新的 Generation。

旧实例的异步回调、任务结果和事件必须通过 Instance ID 与 Generation 验证，避免旧实例污染新实例。

### 5.4 Runtime Scope

Plugin Runtime 必须明确管理范围。

例如：

- Application Scope。
- Engine Scope。
- Runtime Scope。
- Scene Scope。

V1.0 默认支持 Application Scope 和 Runtime Scope。

Scene Scope Plugin 是否允许常驻，需要由具体 Capability Contract 声明。

---

## 6. Plugin 发现与验证

### 6.1 发现来源

Plugin 可以来自：

- Built-in Plugin。
- Application Bundled Plugin。
- 显式导入的本地模块。
- 经授权的 Plugin Repository。

远程来源必须经过受信任的获取和完整性验证流程。

### 6.2 发现结果

```ts
interface PluginDiscoveryResult {
  pluginId: string;

  source: string;

  manifest: PluginManifest;

  discoveredAt: number;

  sourceIntegrity?: {
    verified: boolean;
    hash?: string;
  };
}
```

### 6.3 验证内容

进入 Validated 状态前，必须完成：

1. Manifest 结构验证。
2. Plugin ID 验证。
3. Version 验证。
4. Contract Version 验证。
5. Engine Version 兼容性验证。
6. Capability 声明验证。
7. 依赖描述验证。
8. 入口信息验证。
9. 来源完整性验证。
10. 基础安全策略验证。

### 6.4 验证失败

验证失败时不得加载模块。

错误必须指出具体验证阶段。

---

## 7. 依赖解析与生命周期排序

### 7.1 依赖模型

Plugin 依赖由 GAQ-07-03 定义。

本规范负责将依赖关系转换为生命周期执行顺序。

### 7.2 依赖图

```text
Plugin A
   |
   +-- depends on Plugin B
   |
   +-- depends on Plugin C

Plugin B
   |
   +-- depends on Plugin D
```

必须采用有向无环图进行依赖排序。

### 7.3 初始化顺序

依赖方必须晚于被依赖方完成初始化。

```text
D -> B -> A
D -> C -> A
```

同一依赖层级内的独立 Plugin 可以并行初始化，但必须满足：

- 无共享可变初始化状态。
- 资源预算允许。
- 激活顺序可确定。
- 失败时具备明确回滚范围。

### 7.4 激活顺序

默认按照依赖拓扑顺序激活。

必需依赖未激活时，依赖方不得进入 Active。

### 7.5 停用和卸载顺序

停用和卸载采用逆向依赖顺序。

```text
A -> B -> D
A -> C -> D
```

必须先停用依赖方，再停用其依赖项。

### 7.6 可选依赖

可选依赖不可用时：

- 不阻止主 Plugin 初始化。
- 不得假定对应能力存在。
- 必须暴露依赖缺失状态。
- 必须允许 Plugin 根据 Contract 采取降级策略。

### 7.7 依赖循环

发现依赖循环必须拒绝执行相关加载计划。

不得通过忽略某条依赖边来强行激活。

---

## 8. Plugin 加载流程

### 8.1 标准加载流程

```text
Discover
   |
   v
Validate Manifest
   |
   v
Check Compatibility
   |
   v
Resolve Dependencies
   |
   v
Authorize Permissions
   |
   v
Prepare Execution Environment
   |
   v
Load Module
   |
   v
Create Plugin Instance
   |
   v
Create Extension Context
   |
   v
Initialize
   |
   v
Register Capabilities
   |
   v
Initialized
```

### 8.2 加载事务

Plugin 加载必须具备事务性。

事务至少包含：

- 执行环境创建。
- 模块加载。
- 实例创建。
- Context 创建。
- 生命周期初始化。
- 能力注册。
- 资源登记。

### 8.3 加载提交条件

只有以下条件全部满足，加载事务才能提交：

1. 模块加载成功。
2. 实例创建成功。
3. Context 创建成功。
4. 初始化成功。
5. 必需能力注册成功。
6. 依赖状态满足要求。
7. 资源登记完成。
8. 生命周期状态一致。

### 8.4 加载回滚

加载失败时必须：

1. 停止接受新调用。
2. 注销本次操作创建的能力。
3. 取消本次操作启动的任务。
4. 清理已创建的资源。
5. 销毁临时 Context。
6. 释放执行环境。
7. 记录失败信息。

回滚只处理当前事务拥有的资源，不得误删其他 Plugin 的共享资源。

### 8.5 模块加载方式

V1.0 支持：

- Built-in Module。
- Application Bundle Module。
- Explicit Dynamic Import。

远程动态代码加载不作为默认能力。

加载器必须通过明确的 Host 接口接入，不得由 Plugin 自行修改模块解析规则。

---

## 9. 初始化与能力注册

### 9.1 初始化职责

Initialize 阶段允许 Plugin：

- 建立内部状态。
- 创建自有资源。
- 注册 Capability。
- 注册受授权事件监听。
- 准备内部算法。
- 建立受管理的服务绑定。

Initialize 不应直接启动大量长期任务。

### 9.2 能力注册事务

能力注册必须具有注册令牌。

```ts
interface CapabilityRegistration {
  registrationId: string;

  pluginInstanceId: string;

  capabilityId: string;

  extensionPoint: string;

  state: "pending" | "active" | "inactive" | "disposed";
}
```

所有注册记录必须关联 Plugin Instance ID。

### 9.3 重复注册

同一实例重复注册相同 Capability 时：

- 若契约声明幂等，返回现有注册记录。
- 否则拒绝重复注册。

### 9.4 注册失败

必需 Capability 注册失败时，初始化事务失败。

可选 Capability 注册失败时，必须生成诊断，并根据 Plugin 声明的降级策略继续或失败。

### 9.5 初始化隔离

Plugin 初始化不能直接修改其他 Plugin 的内部状态。

共享状态必须通过明确服务接口修改，并遵循相应事务规则。

---

## 10. Plugin 激活

### 10.1 激活条件

Plugin 进入 Active 前必须满足：

- 已完成初始化。
- 必需依赖已激活。
- 必需权限已授权。
- 必需服务可用。
- 必需 Capability 已注册。
- 资源预算允许。
- Runtime 当前允许激活。

### 10.2 激活流程

```text
Initialized
    |
    v
Pre-activation Validation
    |
    v
Activate Extension
    |
    v
Enable Capabilities
    |
    v
Publish Availability
    |
    v
Active
```

### 10.3 激活失败

激活失败时：

- 禁止发布成功的能力可用状态。
- 撤销本次激活新增的注册。
- 取消未完成的激活任务。
- 清理临时资源。
- 保留初始化状态或进入 Failed，依据失败是否可恢复决定。

### 10.4 延迟激活

Plugin 可以声明延迟激活。

例如：

- 仅当某个 Renderer 被选中时激活 Renderer Plugin。
- 仅当某个 Asset Type 被使用时激活 Asset Plugin。

延迟激活必须通过 Lifecycle Controller 执行，不允许绕过状态机直接调用内部方法。

---

## 11. Plugin 停用

### 11.1 停用目标

停用 Plugin 是停止提供能力，但不必立即销毁模块实例。

适用场景：

- 用户暂时禁用 Plugin。
- 切换 Renderer。
- 释放非必要资源。
- Runtime 暂停。
- 依赖变更。

### 11.2 停用流程

```text
Active
   |
   v
Reject New Calls
   |
   v
Unpublish Capabilities
   |
   v
Cancel or Drain Tasks
   |
   v
Remove Event Subscriptions
   |
   v
Release Temporary Resources
   |
   v
Deactivate Extension
   |
   v
Inactive
```

### 11.3 新请求处理

进入 Deactivating 后，默认拒绝新的普通任务。

允许以下操作：

- 必要的清理任务。
- 已提交任务的安全收尾。
- 资源释放操作。
- Host 控制的恢复操作。

### 11.4 在途任务

停用时必须明确选择：

- Drain：等待任务完成。
- Cancel：协作式取消任务。
- Deadline：在限定时间内等待，超时后取消。

默认策略为 Drain with Deadline。

### 11.5 共享能力

如果某项 Capability 仍被其他运行组件使用，不得直接销毁其共享资源。

必须先解除调用关系或完成能力迁移。

### 11.6 停用失败

停用失败时不能简单地将状态标记为 Inactive。

必须记录：

- 未完成任务。
- 未解除监听。
- 未释放资源。
- 未注销能力。
- 失败原因。

必要时进入 Failed 或 Recovering。

---

## 12. Plugin 卸载与销毁

### 12.1 卸载目标

卸载是 Plugin 生命周期的终止操作。

必须确保：

- 不再接受新调用。
- 不再有可执行的在途任务。
- 不再存在有效能力注册。
- 不再存在未处理的事件订阅。
- Plugin 自有资源得到释放。
- Context 失效。
- Runtime Registry 不再将其视为可用实例。

### 12.2 标准卸载流程

```text
Active / Inactive
       |
       v
Deactivate
       |
       v
Stop New Tasks
       |
       v
Drain or Cancel Tasks
       |
       v
Unregister Capabilities
       |
       v
Release Plugin Resources
       |
       v
Dispose Extension
       |
       v
Invalidate Context
       |
       v
Release Module References
       |
       v
Disposed
```

### 12.3 卸载前检查

卸载前必须检查：

- 是否有其他 Plugin 依赖该实例。
- 是否仍有 Capability 被调用。
- 是否有在途任务。
- 是否持有共享资源租约。
- 是否有未完成事务。
- 是否存在需要迁移的运行状态。

如果存在必需依赖，必须先处理依赖方。

### 12.4 Unload 与 Dispose 的区别

| 操作 | 含义 |
|---|---|
| Deactivate | 停止对外提供能力 |
| Dispose | 释放 Plugin 实例内部资源 |
| Unload | 解除模块和运行时引用 |

Dispose 不代表 JavaScript 模块一定从内存中卸载。

动态导入模块是否能够从 JavaScript Module Cache 中真正释放，取决于宿主环境和引用关系。

引擎不得承诺所有模块都能通过 Unload 立即回收内存。

### 12.5 销毁完成条件

Plugin 只有满足以下条件才能进入 Disposed：

1. 所有 Capability 已注销。
2. 所有可管理任务已终止。
3. 所有事件订阅已解除。
4. 所有 Plugin 自有资源已释放或明确记录为释放失败。
5. Extension Dispose 已完成。
6. Context 已失效。
7. Registry 已移除运行实例。
8. 生命周期诊断已完成。

---

## 13. 资源、任务和事件的生命周期绑定

### 13.1 统一所有权

每项由 Plugin 创建的资源都必须记录：

- Plugin ID。
- Plugin Instance ID。
- Resource ID。
- Resource Scope。
- Resource Owner。
- Creation Operation ID。

### 13.2 任务绑定

Plugin 创建的任务必须登记到 Task Tracker。

卸载时必须能够查询并取消该实例的任务。

任务完成回调必须验证 Instance ID 和 Generation。

### 13.3 事件绑定

事件订阅必须与 Plugin 生命周期关联。

建议通过受管理的订阅接口注册：

```ts
interface ManagedSubscription {
  subscriptionId: string;

  pluginInstanceId: string;

  eventType: string;

  dispose(): void;
}
```

Plugin Dispose 时必须自动解除该实例的所有订阅。

### 13.4 定时任务

定时任务必须通过 Host 提供的受管理调度接口创建。

禁止 Plugin 创建无法追踪的长期后台定时任务。

### 13.5 资源泄漏检测

Plugin 卸载完成后，如果仍存在属于该实例的活动资源租约，必须产生泄漏诊断。

---

## 14. 并发加载与生命周期操作协调

### 14.1 同一 Plugin 的并发操作

同一 Plugin ID 的生命周期操作必须经过协调。

例如：

- 同时 Load。
- Load 与 Unload 并发。
- Activate 与 Deactivate 并发。
- 两次 Deactivate。
- Dispose 与 Activate 并发。

### 14.2 操作锁

建议采用每个 Plugin Instance 的生命周期操作锁。

```ts
interface LifecycleOperation {
  operationId: string;

  pluginId: string;

  instanceId: string;

  operation:
    | "load"
    | "initialize"
    | "activate"
    | "deactivate"
    | "unload"
    | "recover";

  startedAt: number;

  status:
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | "cancelled";
}
```

### 14.3 重复操作策略

| 情况 | 处理 |
|---|---|
| 同一实例重复 Load | 返回现有操作或实例 |
| 重复 Activate | 幂等返回 |
| 重复 Deactivate | 幂等返回 |
| Dispose 后 Activate | 拒绝 |
| Load 与 Unload 并发 | 串行化或取消未提交操作 |
| 不同实例并发 | 根据资源和依赖关系决定 |

### 14.4 超时与死锁

生命周期控制器必须防止：

- 依赖等待循环。
- 生命周期回调互相等待。
- 停用等待无法结束的任务。
- 资源释放锁顺序冲突。
- 同步回调重入导致的死锁。

生命周期回调不得同步等待自身生命周期操作完成。

---

## 15. 故障处理与恢复

### 15.1 故障分类

| 故障 | 典型处理 |
|---|---|
| Manifest Validation Failure | 拒绝加载 |
| Dependency Failure | 拒绝加载或降级 |
| Module Load Failure | 回滚加载 |
| Initialize Failure | 清理并进入 Failed |
| Activation Failure | 撤销激活 |
| Execution Failure | 隔离任务或 Capability |
| Deactivation Failure | 进入 Recovering |
| Dispose Failure | 记录残留资源并执行恢复 |
| Worker Crash | 根据 GAQ-05 恢复任务和执行环境 |
| Renderer Device Lost | 根据 GAQ-04 恢复 Renderer |

### 15.2 Recovery 状态

Recovering 用于执行可恢复的生命周期补偿操作。

恢复过程必须有明确的目标状态：

- 恢复至 Initialized。
- 恢复至 Inactive。
- 重新加载为新 Generation。
- 终止并进入 Disposed。

### 15.3 自动恢复边界

允许自动恢复：

- 可重建的执行环境。
- 可重新注册的能力。
- 可重试的幂等初始化步骤。
- 可重新创建的临时资源。

不允许自动恢复：

- 无法确认所有权的资源。
- 不可重试的外部副作用。
- 已经发生数据损坏的状态。
- 无法确定是否完成的非幂等操作。

### 15.4 恢复次数

恢复必须设置次数上限和退避策略。

连续失败后应停止自动恢复，并要求上层管理器或用户采取进一步操作。

---

## 16. 事件与诊断

### 16.1 生命周期事件

```ts
type PluginLifecycleEventType =
  | "plugin.discovered"
  | "plugin.validation.started"
  | "plugin.validation.completed"
  | "plugin.resolution.completed"
  | "plugin.load.started"
  | "plugin.load.completed"
  | "plugin.initialize.started"
  | "plugin.initialize.completed"
  | "plugin.activate.started"
  | "plugin.activate.completed"
  | "plugin.deactivate.started"
  | "plugin.deactivate.completed"
  | "plugin.unload.started"
  | "plugin.unload.completed"
  | "plugin.state.changed"
  | "plugin.failed"
  | "plugin.recovery.started"
  | "plugin.recovery.completed"
  | "plugin.resource.leak.detected";
```

### 16.2 事件基础结构

```ts
interface PluginLifecycleEvent {
  eventId: string;

  type: PluginLifecycleEventType;

  pluginId: string;

  instanceId: string;

  generation: number;

  operationId?: string;

  previousState?: PluginLifecycleState;

  currentState?: PluginLifecycleState;

  timestamp: number;

  error?: ExtensionError;
}
```

### 16.3 关键指标

必须采集：

- Plugin Load Duration。
- Initialize Duration。
- Activate Duration。
- Deactivate Duration。
- Dispose Duration。
- Active Plugin Count。
- Failed Plugin Count。
- In-flight Task Count。
- Resource Lease Count。
- Capability Registration Count。
- Recovery Count。
- Lifecycle Timeout Count。

指标采集不得显著阻塞生命周期操作。

---

## 17. 公共管理 API

建议提供：

```ts
interface PluginLifecycleManager {
  load(
    pluginId: string
  ): Promise<PluginRuntimeInstance>;

  activate(
    pluginId: string
  ): Promise<void>;

  deactivate(
    pluginId: string
  ): Promise<void>;

  unload(
    pluginId: string
  ): Promise<void>;

  reload(
    pluginId: string
  ): Promise<PluginRuntimeInstance>;

  getState(
    pluginId: string
  ): PluginLifecycleState | undefined;

  getInstance(
    pluginId: string
  ): PluginRuntimeInstance | undefined;

  getDiagnostics(
    pluginId: string
  ): Promise<PluginLifecycleDiagnostics>;
}
```

### 17.1 API 约束

1. 所有操作返回明确的异步结果。
2. 生命周期操作必须可追踪。
3. 非法状态操作必须返回结构化错误。
4. 重复操作必须遵循幂等规则。
5. API 不允许绕过依赖检查。
6. Reload 必须创建新的 Generation。
7. 查询 API 不得暴露可变内部实例。

### 17.2 批量操作

建议支持：

```ts
interface PluginBatchOperationOptions {
  pluginIds: string[];

  operation:
    | "activate"
    | "deactivate"
    | "unload";

  failurePolicy:
    | "fail-fast"
    | "continue"
    | "rollback";
}
```

批量操作必须遵循依赖拓扑排序。

`rollback` 只能回滚具有明确补偿操作的步骤，不能假设所有外部副作用都可逆。

---

## 18. 错误模型

错误码采用 `GAQ-PLM` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-PLM-001 | 非法生命周期状态迁移 |
| GAQ-PLM-002 | Plugin 实例不存在 |
| GAQ-PLM-003 | Plugin 重复加载冲突 |
| GAQ-PLM-004 | Manifest 验证失败 |
| GAQ-PLM-005 | 依赖解析失败 |
| GAQ-PLM-006 | 依赖循环 |
| GAQ-PLM-007 | Plugin 模块加载失败 |
| GAQ-PLM-008 | Plugin 实例创建失败 |
| GAQ-PLM-009 | Extension Context 创建失败 |
| GAQ-PLM-010 | Plugin 初始化失败 |
| GAQ-PLM-011 | Capability 注册失败 |
| GAQ-PLM-012 | Plugin 激活失败 |
| GAQ-PLM-013 | Plugin 停用失败 |
| GAQ-PLM-014 | Plugin 卸载失败 |
| GAQ-PLM-015 | 生命周期操作超时 |
| GAQ-PLM-016 | 生命周期并发冲突 |
| GAQ-PLM-017 | Plugin 任务未终止 |
| GAQ-PLM-018 | Plugin 资源未释放 |
| GAQ-PLM-019 | Plugin 事件订阅残留 |
| GAQ-PLM-020 | Plugin Context 仍被引用 |
| GAQ-PLM-021 | Plugin Generation 不匹配 |
| GAQ-PLM-022 | Plugin 恢复失败 |
| GAQ-PLM-023 | Plugin 批量操作失败 |
| GAQ-PLM-024 | Plugin 销毁后仍有调用 |
| GAQ-PLM-025 | Plugin 生命周期状态不一致 |

---

## 19. 测试与验收标准

### 19.1 测试分层

| 测试类型 | 内容 |
|---|---|
| State Machine Test | 状态和迁移合法性 |
| Lifecycle Contract Test | 生命周期方法行为 |
| Dependency Test | 依赖排序和循环检测 |
| Transaction Test | 加载和回滚 |
| Concurrency Test | 并发操作协调 |
| Resource Test | 资源所有权与释放 |
| Task Test | 在途任务清理 |
| Recovery Test | 失败恢复 |
| Integration Test | Runtime 集成 |
| Stress Test | 大量 Plugin 加载与卸载 |

### 19.2 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| PLM-001 | 生命周期状态定义完整 | P0 |
| PLM-002 | 状态迁移规则可验证 | P0 |
| PLM-003 | 非法状态迁移被拒绝 | P0 |
| PLM-004 | Plugin Instance 身份唯一 | P0 |
| PLM-005 | Generation 隔离有效 | P0 |
| PLM-006 | Manifest 验证先于模块加载 | P0 |
| PLM-007 | 依赖循环可检测 | P0 |
| PLM-008 | 依赖拓扑排序正确 | P0 |
| PLM-009 | 初始化顺序正确 | P0 |
| PLM-010 | 停用顺序遵循逆向依赖 | P0 |
| PLM-011 | 加载流程具备事务边界 | P0 |
| PLM-012 | 加载失败可回滚 | P0 |
| PLM-013 | 初始化失败不残留注册 | P0 |
| PLM-014 | 重复 Capability 注册受控 | P0 |
| PLM-015 | 激活条件完整 | P0 |
| PLM-016 | 激活失败可补偿 | P0 |
| PLM-017 | 停用时拒绝新任务 | P0 |
| PLM-018 | 在途任务可 Drain 或 Cancel | P0 |
| PLM-019 | 停用失败可诊断 | P0 |
| PLM-020 | 卸载前依赖检查有效 | P0 |
| PLM-021 | Capability 注销完整 | P0 |
| PLM-022 | 事件订阅自动清理 | P0 |
| PLM-023 | Plugin 资源释放可追踪 | P0 |
| PLM-024 | Dispose 幂等 | P0 |
| PLM-025 | Context 失效机制有效 | P0 |
| PLM-026 | 模块卸载边界准确 | P1 |
| PLM-027 | 并发生命周期操作受控 | P0 |
| PLM-028 | 生命周期超时可诊断 | P1 |
| PLM-029 | 恢复次数和退避策略有效 | P1 |
| PLM-030 | 故障恢复不破坏 Runtime 不变量 | P0 |
| PLM-031 | 资源泄漏检测有效 | P0 |
| PLM-032 | 生命周期事件完整 | P1 |
| PLM-033 | 生命周期指标完整 | P1 |
| PLM-034 | 批量操作遵循依赖顺序 | P1 |
| PLM-035 | Plugin 大规模加载卸载压力测试通过 | P1 |

---

## 20. 分阶段实施计划

### Phase 1：生命周期基础

目标：

- Plugin Runtime Instance。
- Lifecycle State。
- Lifecycle Controller。
- State Transition Validator。
- Operation Tracker。

交付：

- 状态机。
- 生命周期接口。
- 状态机单元测试。

### Phase 2：加载和依赖治理

目标：

- Manifest Validation。
- Dependency Resolution。
- Plugin Loader。
- Instance Factory。
- Extension Context。
- Capability Registration。

交付：

- 事务式加载流程。
- 依赖排序。
- 加载失败回滚。
- 加载集成测试。

### Phase 3：激活和停用治理

目标：

- Plugin Activator。
- Plugin Deactivator。
- Task Tracker。
- Event Subscription Tracker。
- Capability Availability。

交付：

- 激活与停用流程。
- 在途任务治理。
- 幂等操作测试。

### Phase 4：卸载和资源回收

目标：

- Plugin Unloader。
- Resource Tracker。
- Context Invalidation。
- Module Reference Management。
- Leak Detection。

交付：

- 事务式卸载流程。
- 资源清理。
- 泄漏诊断。
- 生命周期压力测试。

### Phase 5：恢复与可观测性

目标：

- Recovery Manager。
- Lifecycle Event。
- Diagnostics。
- Metrics。
- Batch Lifecycle Operations。

交付：

- 故障恢复体系。
- 诊断报告。
- 批量管理接口。
- 完整生命周期验收报告。

---

## 21. 禁止事项

1. 禁止绕过 Lifecycle Controller 修改 Plugin 状态。
2. 禁止将 Loaded、Initialized 和 Active 混为一谈。
3. 禁止在依赖未满足时激活 Plugin。
4. 禁止通过异步完成顺序隐式决定依赖顺序。
5. 禁止加载失败后保留未登记的能力。
6. 禁止卸载后继续接受新任务。
7. 禁止忽略在途任务和事件订阅。
8. 禁止释放其他 Plugin 所拥有的资源。
9. 禁止将 Dispose 等同于 JavaScript 模块必然从内存中卸载。
10. 禁止在旧 Generation 中执行新实例的回调。
11. 禁止无限自动恢复。
12. 禁止重复激活造成重复注册。
13. 禁止通过强制状态修改掩盖资源清理失败。
14. 禁止在没有补偿语义的情况下宣称批量操作可以完全回滚。
15. 禁止在生命周期操作中长期持有不必要的全局锁。

---

## 22. 架构决策记录（ADR）

### ADR-PLM-001：统一生命周期状态机

**决策：** Plugin 所有生命周期操作由 Lifecycle Controller 统一协调。

**原因：**

- 避免状态不一致。
- 支持并发控制。
- 支持统一诊断。

### ADR-PLM-002：加载、初始化和激活分离

**决策：** 三个阶段采用独立状态。

**原因：**

- 避免代码加载和能力可用性混淆。
- 支持延迟激活。
- 提高资源管理灵活性。

### ADR-PLM-003：加载采用事务模型

**决策：** 加载和初始化具有明确提交与回滚边界。

**原因：**

- 防止部分注册残留。
- 保证失败隔离。
- 保持 Runtime 一致性。

### ADR-PLM-004：依赖逆序卸载

**决策：** 卸载按照依赖图的逆向拓扑顺序执行。

**原因：**

- 避免依赖方仍在调用已卸载能力。
- 保持生命周期完整性。

### ADR-PLM-005：任务、资源和事件统一追踪

**决策：** Plugin 创建的可管理对象必须关联 Instance ID。

**原因：**

- 支持确定性清理。
- 支持泄漏诊断。
- 防止旧实例污染新实例。

### ADR-PLM-006：Generation 隔离

**决策：** 每次重新加载产生新的 Generation。

**原因：**

- 防止旧异步结果污染新实例。
- 支持安全 Reload。
- 简化运行时身份判断。

### ADR-PLM-007：区分 Dispose 和模块卸载

**决策：** Dispose 表示实例资源释放完成，不承诺模块代码立即从宿主内存中消失。

**原因：**

- 符合 JavaScript 模块运行环境实际约束。
- 避免不准确的资源回收承诺。

---

## 23. 冻结建议

建议冻结以下决策：

| 决策项 | 建议 |
|---|---|
| 生命周期控制 | Plugin Lifecycle Controller |
| 状态管理 | 显式状态机 |
| 实例身份 | Plugin ID + Instance ID + Generation |
| 加载流程 | 事务式加载 |
| 依赖顺序 | 拓扑排序 |
| 激活顺序 | 正向依赖顺序 |
| 停用顺序 | 逆向依赖顺序 |
| 卸载顺序 | 逆向依赖顺序 |
| 能力注册 | Registration Token |
| 任务管理 | Instance-bound Task Tracking |
| 资源管理 | Instance-bound Resource Tracking |
| 事件管理 | Managed Subscription |
| 并发控制 | 生命周期操作协调 |
| 失败处理 | 显式 Recovery State |
| 模块回收 | 区分实例销毁与代码卸载 |
| 可观测性 | Lifecycle Events + Diagnostics + Metrics |

本规范当前状态为 Proposed。冻结前应重点评审生命周期状态机、事务回滚边界、依赖顺序和资源清理策略。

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

GAQ-07-05 将进一步建立 Plugin 权限、可信边界、执行隔离、资源限制和安全策略体系。

---

**文档结束**

**规范状态：** V1.0 / Proposed  
**建议优先级：** P0  
**下一篇：** GAQ-07-05《Plugin 安全、权限与隔离模型规范》