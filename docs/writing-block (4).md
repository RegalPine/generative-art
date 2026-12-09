# GAQ-01-04：Runtime 配置管理、变更检测与事务更新规范

> **Document ID:** GAQ-01-04  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Runtime Configuration & Transaction Governance

---

## 1. 文档目标

### 1.1 建设背景

Generative Geometric Art Engine 的运行结果由多类配置共同决定，包括：

- 引擎基础配置。
- 几何生成配置。
- 图案与布局配置。
- 动画配置。
- 色彩配置。
- 材质配置。
- Renderer 配置。
- Preset 配置。
- 用户运行时更新配置。

这些配置之间存在依赖关系。

例如：

```text
Geometry Configuration
        |
        v
Geometry Generation
        |
        v
Pattern Configuration
        |
        v
Pattern Composition
        |
        v
Layout Configuration
        |
        v
Scene Generation
        |
        v
Rendering
```

如果配置更新只修改 Runtime 内部对象，而没有触发对应的 Pipeline 阶段重新执行，就会出现配置状态与实际渲染结果不一致的问题。

### 1.2 当前主要问题

需要重点治理：

1. 配置对象缺少统一的权威来源。
2. 配置更新缺少完整的变更检测。
3. Preset 与用户配置之间缺少明确合并规则。
4. 配置对象可能被外部直接修改。
5. 配置变化没有明确的依赖失效传播机制。
6. 更新过程缺少原子提交。
7. 并发配置更新可能产生旧结果覆盖新结果。
8. 部分配置变化不应触发完整场景重建。
9. 配置与 Renderer 能力之间缺少验证。
10. 配置历史与回滚能力不足。

### 1.3 建设目标

建立统一的 Runtime Configuration Management：

- Configuration Schema
- Configuration Source
- Configuration Resolution
- Configuration Snapshot
- Configuration Diff
- Dependency Invalidation
- Configuration Transaction
- Validation Pipeline
- Configuration Versioning
- Configuration Rollback

### 1.4 核心原则

1. Single Source of Truth：配置具有唯一权威状态。
2. Immutable Snapshot：执行过程使用不可变配置快照。
3. Explicit Precedence：配置来源优先级明确。
4. Deterministic Merge：配置合并结果可预测。
5. Fine-grained Invalidation：仅使真正受影响的阶段失效。
6. Atomic Commit：配置更新原子提交。
7. Version Consistency：执行结果必须对应明确配置版本。
8. Capability Validation：配置必须符合当前执行环境能力。
9. Reproducibility：配置快照能够支持结果复现。

---

## 2. 配置管理总体架构

### 2.1 架构分层

```text
Application / User API
          |
          v
Configuration API
          |
          v
Configuration Manager
          |
          +--> Source Resolver
          |
          +--> Preset Resolver
          |
          +--> Configuration Merger
          |
          +--> Schema Validator
          |
          +--> Configuration Diff
          |
          +--> Dependency Invalidator
          |
          +--> Transaction Manager
          |
          v
Configuration Snapshot
          |
          v
Semantic Pipeline
          |
          v
Scene Snapshot
          |
          v
Rendering Coordinator
```

### 2.2 模块职责

| 模块 | 职责 |
|---|---|
| Configuration API | 提供公共配置更新接口 |
| Configuration Manager | 管理配置权威状态 |
| Source Resolver | 解析配置来源 |
| Preset Resolver | 解析 Preset |
| Configuration Merger | 执行配置合并 |
| Schema Validator | 验证配置结构 |
| Configuration Diff | 识别配置变化 |
| Dependency Invalidator | 传播阶段失效 |
| Transaction Manager | 管理配置更新事务 |
| Snapshot Manager | 生成和保存配置快照 |

### 2.3 依赖约束

- Runtime 不直接实现配置合并算法。
- Pipeline 不直接修改配置。
- Renderer 不拥有完整的业务配置。
- Preset 不直接修改 Runtime。
- 用户不得直接修改内部权威配置对象。
- 配置变更必须通过 Configuration Manager。

---

## 3. Configuration Domain Model

### 3.1 配置分类

配置按照语义划分为以下领域：

| 配置领域 | 主要内容 |
|---|---|
| Engine | 引擎基础参数 |
| Geometry | 几何生成参数 |
| Pattern | 图案与重复规则 |
| Layout | 构图与布局参数 |
| Motion | 动画与运动参数 |
| Color | 色彩体系 |
| Material | 材质和视觉表现 |
| Rendering | 渲染质量与输出参数 |
| Runtime | 执行策略和调度参数 |

### 3.2 配置接口

```ts
interface EngineConfiguration {
  readonly seed: number

  readonly width: number

  readonly height: number

  readonly pixelRatio?: number
}

interface GeometryConfiguration {
  readonly type: string

  readonly parameters: Readonly<
    Record<string, unknown>
  >
}

interface PatternConfiguration {
  readonly type: string

  readonly parameters: Readonly<
    Record<string, unknown>
  >
}

interface LayoutConfiguration {
  readonly mode: string

  readonly parameters: Readonly<
    Record<string, unknown>
  >
}

interface MotionConfiguration {
  readonly enabled: boolean

  readonly duration?: number

  readonly parameters: Readonly<
    Record<string, unknown>
  >
}

interface ColorConfiguration {
  readonly mode: string

  readonly palette: readonly string[]

  readonly parameters?: Readonly<
    Record<string, unknown>
  >
}

interface MaterialConfiguration {
  readonly type: string

  readonly parameters: Readonly<
    Record<string, unknown>
  >
}

interface RenderingConfiguration {
  readonly renderer: string

  readonly quality: string

  readonly antialias?: boolean
}
```

### 3.3 完整配置

```ts
interface GenerativeArtConfiguration {
  readonly engine: EngineConfiguration

  readonly geometry: GeometryConfiguration

  readonly pattern: PatternConfiguration

  readonly layout: LayoutConfiguration

  readonly motion: MotionConfiguration

  readonly color: ColorConfiguration

  readonly material: MaterialConfiguration

  readonly rendering: RenderingConfiguration
}
```

以上为领域结构示意。实际 Schema 应由已有模块定义，不能为了满足统一接口而破坏现有领域模型。

### 3.4 配置不可变性

所有进入 Configuration Manager 的配置必须经过规范化处理。

内部配置不得被外部直接修改。

推荐采用：

- Immutable Snapshot。
- Readonly Type。
- 结构化复制。
- 必要的深层冻结。
- 版本化引用。

不得仅依靠 TypeScript 的 `readonly` 保护运行时对象。

---

## 4. Configuration Source

### 4.1 配置来源

配置允许来自：

1. Engine Defaults
2. Built-in Preset
3. Custom Preset
4. Application Configuration
5. User Configuration
6. Runtime Update

### 4.2 配置优先级

采用以下默认优先级：

```text
Runtime Update
      >
User Configuration
      >
Application Configuration
      >
Custom Preset
      >
Built-in Preset
      >
Engine Defaults
```

优先级表示同一配置路径发生冲突时的取值规则。

但配置来源优先级不意味着所有配置都可以无条件覆盖。

安全限制、Renderer 能力约束和 Schema 约束始终优先。

### 4.3 Configuration Source Model

```ts
type ConfigurationSourceType =
  | 'ENGINE_DEFAULT'
  | 'BUILTIN_PRESET'
  | 'CUSTOM_PRESET'
  | 'APPLICATION'
  | 'USER'
  | 'RUNTIME_UPDATE'

interface ConfigurationSource {
  readonly id: string

  readonly type: ConfigurationSourceType

  readonly priority: number

  readonly version?: string

  readonly configuration: unknown
}
```

### 4.4 来源追踪

Configuration Manager 必须能够识别最终配置值的来源。

例如：

```text
color.palette[0]
  value: "#345678"
  source: USER

geometry.type
  value: "polygon"
  source: BUILTIN_PRESET

engine.seed
  value: 20261207
  source: RUNTIME_UPDATE
```

来源追踪主要用于：

- 调试。
- 配置冲突定位。
- 用户界面展示。
- Preset 继承分析。
- 配置回滚。

---

## 5. Preset Configuration Resolution

### 5.1 Preset 定位

Preset 是一组具有明确语义的默认配置集合。

Preset 不应成为 Runtime 的特殊执行分支。

Preset 必须通过统一配置解析机制进入最终配置。

### 5.2 Preset Model

```ts
interface PresetDefinition {
  readonly id: string

  readonly name: string

  readonly version: string

  readonly description?: string

  readonly extends?: string

  readonly configuration: unknown

  readonly metadata?: Readonly<
    Record<string, unknown>
  >
}
```

### 5.3 Preset 继承

允许 Preset 继承其他 Preset。

例如：

```text
Base Geometric Preset
       |
       v
Polygon Preset
       |
       v
Organic Polygon Preset
```

必须解决：

- 循环继承。
- 不存在的父 Preset。
- 版本不兼容。
- 字段类型冲突。
- 不允许覆盖的字段。

### 5.4 合并策略

配置合并必须遵循 Schema 定义。

默认策略：

| 数据类型 | 合并策略 |
|---|---|
| Primitive | 高优先级覆盖 |
| Object | 递归合并 |
| Array | 默认整体替换 |
| Set-like Collection | 由 Schema 声明集合合并 |
| Readonly Metadata | 按字段规则处理 |
| Discriminated Union | 按类型重新验证 |

禁止使用无条件深合并函数处理所有配置。

特别是数组，不允许默认按索引合并。

### 5.5 Preset Resolver

```ts
interface PresetResolver {
  resolve(
    presetId: string
  ): Promise<ResolvedPreset>

  validate(
    preset: PresetDefinition
  ): ValidationResult

  getInheritanceChain(
    presetId: string
  ): readonly string[]
}

interface ResolvedPreset {
  readonly id: string

  readonly version: string

  readonly configuration: unknown

  readonly inheritanceChain: readonly string[]
}
```

---

## 6. Configuration Snapshot

### 6.1 Snapshot 定义

Snapshot 是某一时刻经过解析、合并和验证的完整配置视图。

Pipeline 必须使用 Snapshot，而不是直接读取正在更新的配置对象。

### 6.2 核心接口

```ts
interface ConfigurationSnapshot {
  readonly id: string

  readonly version: number

  readonly hash: string

  readonly createdAt: number

  readonly configuration: GenerativeArtConfiguration

  readonly sourceMap: Readonly<
    Record<string, string>
  >
}
```

### 6.3 Snapshot 版本

每次成功提交配置变更后，产生新的配置版本。

版本必须单调递增。

失败事务不得增加已提交配置版本。

### 6.4 Snapshot 一致性

一次 Pipeline Execution 必须绑定一个明确的 ConfigurationSnapshot。

禁止在同一次执行中混合读取不同版本的配置。

### 6.5 Snapshot Hash

Hash 用于：

- 配置去重。
- 缓存识别。
- 执行追踪。
- 结果复现。

Hash 必须建立在规范化配置序列化结果之上。

序列化必须保证对象键顺序稳定，并明确处理：

- undefined。
- NaN。
- Infinity。
- -0。
- 数组顺序。
- 特殊数值类型。
- 非 JSON 数据。

不得直接把普通 JSON.stringify 的结果视为完整的跨环境规范化方案。

---

## 7. Configuration Change Detection

### 7.1 变更检测目标

Configuration Diff 负责回答：

1. 哪些配置发生变化？
2. 哪些变化具有语义意义？
3. 哪些 Pipeline Stage 受到影响？
4. 哪些资源需要重新创建？
5. 哪些变化可以仅更新 Renderer？
6. 是否需要完整重新执行 Pipeline？

### 7.2 Change Model

```ts
type ConfigurationChangeType =
  | 'ADDED'
  | 'REMOVED'
  | 'MODIFIED'

interface ConfigurationChange {
  readonly path: string

  readonly type: ConfigurationChangeType

  readonly previousValue?: unknown

  readonly nextValue?: unknown
}
```

### 7.3 Change Set

```ts
interface ConfigurationChangeSet {
  readonly fromVersion: number

  readonly toVersion: number

  readonly changes: readonly ConfigurationChange[]

  readonly changedPaths: readonly string[]
}
```

### 7.4 变更分类

| 类别 | 示例 | 默认影响 |
|---|---|---|
| Geometry | 几何类型、顶点数量 | Geometry 及下游 |
| Pattern | 重复方式、密度 | Pattern 及下游 |
| Layout | 排列方式、间距 | Layout 及下游 |
| Motion | 动画参数 | Motion / Frame |
| Color | 调色板 | Color / Material / Render |
| Material | 材质参数 | Material / Render |
| Rendering | 抗锯齿、质量级别 | Renderer |
| Runtime | 调度策略 | Runtime |
| Engine | Seed、尺寸 | 根据依赖关系传播 |

### 7.5 语义变更与非语义变更

必须区分：

- Semantic Change：影响生成结果。
- Presentation Change：仅影响最终视觉表现。
- Execution Change：影响执行方式。
- Metadata Change：不影响生成和渲染结果。

Metadata 变化不应无条件触发完整 Pipeline。

---

## 8. Dependency Invalidation

### 8.1 基本原则

配置变化必须通过依赖图传播失效。

失效传播应复用 GAQ-01-02 定义的 Pipeline Dependency Model。

不得在 Configuration Manager 中复制一套独立的 Pipeline 依赖关系。

### 8.2 典型依赖

```text
Engine Seed
    |
    v
Geometry
    |
    v
Pattern
    |
    v
Layout
    |
    v
Scene
    |
    v
Render
```

另一条视觉链路：

```text
Color
  |
  v
Material
  |
  v
Render
```

动画链路：

```text
Motion Configuration
        |
        v
Motion Evaluator
        |
        v
Frame Update
```

### 8.3 Invalidation Model

```ts
interface InvalidationPlan {
  readonly invalidatedStages: readonly string[]

  readonly affectedResources: readonly string[]

  readonly executionMode:
    | 'FULL'
    | 'INCREMENTAL'
    | 'TARGETED'
}
```

### 8.4 失效规则

1. Geometry 变化通常使几何下游阶段失效。
2. Pattern 变化使 Pattern 及其下游阶段失效。
3. Layout 变化使布局及 Scene 相关阶段失效。
4. Color 变化不应默认重新生成 Geometry。
5. Material 变化不应默认重新生成 Geometry。
6. Renderer 参数变化不应默认重新生成 Scene。
7. Motion 变化应根据 Motion 是否参与几何生成决定失效范围。
8. Seed 变化必须根据确定性依赖关系传播。

### 8.5 保守降级

当无法证明局部更新与完整更新结果等价时，必须退回 FULL 执行模式。

---

## 9. Configuration Transaction

### 9.1 事务目标

配置更新必须具备事务语义。

完整事务包括：

```text
CREATED
   |
   v
RESOLVING
   |
   v
VALIDATING
   |
   v
DIFFING
   |
   v
PLANNING
   |
   v
EXECUTING
   |
   v
VERIFYING
   |
   v
COMMITTING
   |
   v
COMMITTED
```

失败路径：

```text
RESOLVING / VALIDATING / EXECUTING
                  |
                  v
                FAILED
```

取消路径：

```text
ACTIVE TRANSACTION
        |
        v
     CANCELED
```

### 9.2 Transaction Interface

```ts
type ConfigurationTransactionStatus =
  | 'CREATED'
  | 'RESOLVING'
  | 'VALIDATING'
  | 'DIFFING'
  | 'PLANNING'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'COMMITTING'
  | 'COMMITTED'
  | 'FAILED'
  | 'CANCELED'
  | 'SUPERSEDED'

interface ConfigurationTransaction {
  readonly id: string

  readonly baseVersion: number

  readonly status: ConfigurationTransactionStatus

  readonly signal: AbortSignal

  commit(): Promise<ConfigurationSnapshot>

  cancel(): void
}
```

### 9.3 事务阶段

#### Resolve

解析所有配置来源，生成候选配置。

#### Validate

验证：

- Schema。
- 字段类型。
- 数值范围。
- 枚举值。
- 跨字段约束。
- Preset 继承。
- Renderer 能力。
- 资源约束。

#### Diff

比较当前已提交 Snapshot 与候选 Snapshot。

#### Plan

生成 InvalidationPlan 和 PipelineExecutionPlan。

#### Execute

执行受影响的 Pipeline 阶段。

#### Verify

检查执行结果完整性和版本一致性。

#### Commit

原子提交新配置 Snapshot 和对应的执行结果。

### 9.4 原子提交

配置 Snapshot 和依赖该配置生成的 Scene Snapshot 必须保持版本一致。

如果执行期间发生新的配置更新，旧事务不得无条件覆盖新事务结果。

建议采用乐观并发控制：

```ts
interface CommitCondition {
  readonly expectedBaseVersion: number

  readonly transactionId: string
}
```

提交时必须验证当前版本仍然符合事务预期。

### 9.5 失败回滚

事务失败时：

- 当前已提交配置保持不变。
- 当前有效 Scene 保持不变。
- 临时资源按所有权协议释放。
- 记录失败原因。
- 不增加已提交配置版本。

不得通过恢复一个被外部修改过的可变对象实现回滚。

---

## 10. Concurrent Configuration Updates

### 10.1 并发问题

例如：

```text
Transaction A: Geometry = Circle
Transaction B: Geometry = Polygon
```

A 和 B 可能以不同速度完成 Pipeline。

如果 A 最后提交，就可能覆盖 B 的更新。

### 10.2 并发策略

默认采用 Latest Valid Transaction Wins。

但必须结合版本验证，不能仅依赖完成时间。

### 10.3 事务策略

| 场景 | 处理方式 |
|---|---|
| 新事务替代未执行旧事务 | 取消旧事务 |
| 新事务发生在旧事务执行期间 | 按策略取消或标记旧事务过期 |
| 旧事务已经提交 | 新事务以新版本为基准 |
| 基准版本不一致 | 重新规划或拒绝提交 |
| 事务取消 | 不修改已提交状态 |

### 10.4 取消传播

配置事务取消必须传播到：

- Pipeline。
- Stage Execution。
- Worker Task。
- 异步资源创建。
- 临时缓存写入。

具体 Worker 取消协议由 GAQ-05 定义。

---

## 11. Configuration Manager API

### 11.1 公共接口

```ts
interface ConfigurationManager {
  getSnapshot(): ConfigurationSnapshot

  getConfiguration(): GenerativeArtConfiguration

  update(
    patch: ConfigurationPatch,
    options?: ConfigurationUpdateOptions
  ): Promise<ConfigurationSnapshot>

  replace(
    configuration: GenerativeArtConfiguration,
    options?: ConfigurationUpdateOptions
  ): Promise<ConfigurationSnapshot>

  reset(): Promise<ConfigurationSnapshot>

  validate(
    configuration: unknown
  ): ValidationResult

  getDiff(
    next: unknown
  ): ConfigurationChangeSet
}
```

### 11.2 Configuration Patch

```ts
type ConfigurationPatch =
  Readonly<Record<string, unknown>>
```

Patch 必须经过 Schema 驱动的路径和类型验证。

不允许使用任意对象赋值绕过配置约束。

### 11.3 Update Options

```ts
interface ConfigurationUpdateOptions {
  readonly expectedVersion?: number

  readonly source?: ConfigurationSourceType

  readonly executionMode?:
    | 'AUTO'
    | 'FULL'
    | 'INCREMENTAL'
    | 'TARGETED'

  readonly signal?: AbortSignal

  readonly preserveMotionState?: boolean
}
```

### 11.4 API 语义

- getSnapshot() 返回不可变快照。
- getConfiguration() 返回只读配置视图。
- update() 执行局部配置更新事务。
- replace() 替换完整配置。
- reset() 恢复默认配置。
- validate() 不产生任何配置副作用。
- getDiff() 只计算变更，不执行 Pipeline。

---

## 12. Configuration Validation

### 12.1 验证层次

| 层次 | 验证内容 |
|---|---|
| Structural | 配置结构 |
| Type | 字段类型 |
| Range | 数值范围 |
| Enum | 枚举合法性 |
| Semantic | 领域语义约束 |
| Cross-field | 字段间约束 |
| Capability | 环境能力 |
| Resource | 资源预算 |

### 12.2 Validation Result

```ts
interface ValidationIssue {
  readonly path: string

  readonly code: string

  readonly message: string

  readonly severity:
    | 'ERROR'
    | 'WARNING'
    | 'INFO'
}

interface ValidationResult {
  readonly valid: boolean

  readonly issues: readonly ValidationIssue[]
}
```

### 12.3 错误处理

ERROR：

- 拒绝事务。
- 不提交配置。

WARNING：

- 允许事务继续，但必须保留诊断信息。

INFO：

- 提供非阻断性提示。

### 12.4 能力约束

例如：

- WebGPU 不可用时不能直接强制创建 WebGPU Renderer。
- 不支持的渲染功能不能静默忽略。
- 超出资源预算的配置必须按照明确策略拒绝或降级。

---

## 13. Configuration History & Rollback

### 13.1 历史记录

应当记录成功提交的配置版本。

```ts
interface ConfigurationHistoryEntry {
  readonly version: number

  readonly snapshotId: string

  readonly hash: string

  readonly transactionId: string

  readonly timestamp: number

  readonly source: ConfigurationSourceType
}
```

### 13.2 历史策略

配置历史应支持：

- 最近版本追踪。
- 版本差异比较。
- 指定版本恢复。
- 事务失败分析。

不要求默认永久保存所有完整 Snapshot。

### 13.3 Rollback 语义

Rollback 不应直接把版本号退回。

正确语义是：

1. 读取历史 Snapshot。
2. 生成新的配置事务。
3. 将历史配置作为候选目标。
4. 重新验证。
5. 执行必要 Pipeline。
6. 生成新的提交版本。

例如：

```text
Version 10
    |
Version 11
    |
Version 12
    |
Rollback to content of Version 10
    |
Version 13
```

---

## 14. Configuration Events

### 14.1 事件定义

```ts
type ConfigurationEventType =
  | 'CONFIGURATION_RESOLVED'
  | 'CONFIGURATION_VALIDATED'
  | 'CONFIGURATION_CHANGED'
  | 'CONFIGURATION_COMMITTED'
  | 'CONFIGURATION_ROLLED_BACK'
  | 'CONFIGURATION_REJECTED'
  | 'CONFIGURATION_TRANSACTION_FAILED'
```

### 14.2 Event Payload

```ts
interface ConfigurationEvent {
  readonly type: ConfigurationEventType

  readonly transactionId: string

  readonly version: number

  readonly timestamp: number

  readonly changes?: ConfigurationChangeSet

  readonly errors?: readonly ValidationIssue[]
}
```

### 14.3 事件原则

- 只有成功提交才触发 CONFIGURATION_COMMITTED。
- 失败事务不得触发成功提交事件。
- 事件必须包含对应版本。
- 事件监听器不能直接修改权威配置。
- 事件处理失败不得回滚已经成功提交的配置。

---

## 15. 与其他模块的集成

### 15.1 Runtime

Runtime 负责协调配置事务与实例生命周期。

DESTROYING 和 DESTROYED 状态不得接受新的配置事务。

### 15.2 Semantic Pipeline

Pipeline 接收 ConfigurationSnapshot。

Pipeline 根据 Diff 和 InvalidationPlan 执行。

### 15.3 Scene Manager

Scene Snapshot 必须记录其来源配置版本。

### 15.4 Rendering Coordinator

Rendering Coordinator 根据 Rendering Configuration 选择或更新 Renderer。

Renderer 参数更新不能绕过 Configuration Manager。

### 15.5 Worker Manager

Worker 只接收明确版本的执行任务。

Worker 结果必须验证事务 ID 和配置版本。

### 15.6 Preset System

Preset 作为 Configuration Source 参与配置解析，不直接操作 Runtime 内部状态。

---

## 16. 测试规范

### 16.1 Configuration Resolution

覆盖：

- 默认配置解析。
- Preset 解析。
- Preset 继承。
- 多来源优先级。
- 配置冲突。
- 无效继承链。

### 16.2 Configuration Diff

覆盖：

- 新增字段。
- 删除字段。
- 基本类型变化。
- 数组整体替换。
- 嵌套对象变化。
- Metadata 变化。
- 无实际语义变化的规范化输入。

### 16.3 Dependency Invalidation

覆盖：

- Geometry 更新。
- Pattern 更新。
- Layout 更新。
- Color 更新。
- Material 更新。
- Rendering 更新。
- Seed 更新。

验证失效范围正确，且局部更新与完整更新结果在适用条件下保持语义等价。

### 16.4 Transaction

覆盖：

- 正常提交。
- Schema 验证失败。
- Pipeline 执行失败。
- 事务取消。
- 版本冲突。
- 并发事务。
- 旧事务过期。
- 事务回滚。

### 16.5 Snapshot

覆盖：

- Snapshot 不可变。
- Hash 稳定性。
- 版本单调递增。
- 历史版本读取。
- 回滚产生新版本。
- Scene 与 Configuration 版本一致。

---

## 17. 验收标准

| ID | 验收项目 | 验收条件 |
|---|---|---|
| GAQ-01-04-AC-001 | Source Resolution | 多来源配置按照确定优先级解析 |
| GAQ-01-04-AC-002 | Preset Inheritance | 支持继承并检测循环依赖 |
| GAQ-01-04-AC-003 | Merge Strategy | 合并行为由 Schema 约束 |
| GAQ-01-04-AC-004 | Snapshot | 配置快照不可变且具有版本 |
| GAQ-01-04-AC-005 | Change Detection | 能够准确识别配置变更 |
| GAQ-01-04-AC-006 | Invalidation | 仅使相关 Pipeline 阶段失效 |
| GAQ-01-04-AC-007 | Transaction | 配置更新具有原子提交语义 |
| GAQ-01-04-AC-008 | Concurrency | 旧事务不能覆盖新配置 |
| GAQ-01-04-AC-009 | Cancellation | 取消事务不产生部分提交 |
| GAQ-01-04-AC-010 | Validation | 无效配置不能提交 |
| GAQ-01-04-AC-011 | Rollback | 历史配置通过新事务恢复 |
| GAQ-01-04-AC-012 | Version Consistency | Configuration 与 Scene 版本一致 |
| GAQ-01-04-AC-013 | Diagnostics | 配置变更和事务过程可追踪 |

---

## 18. 实施边界

本规范负责 Runtime 配置的统一治理。

不重复定义：

- Pipeline DAG 和 Stage 执行：GAQ-01-02。
- Runtime 生命周期和资源释放：GAQ-01-03。
- 六层语义模型：GAQ-02。
- Scene 与 Render Graph：GAQ-03。
- Renderer 实现：GAQ-04。
- Worker 任务调度与通信：GAQ-05。
- Cache 实现和资源预算：GAQ-06。
- Preset 扩展和插件注册机制：GAQ-07。

本规范定义 Preset 作为配置来源的解析规则，不负责定义完整 Preset 产品体系。

---

## 19. 最终设计决策

本规范确定以下设计原则：

1. Configuration Manager 是 Runtime 配置的唯一权威管理入口。
2. 配置来源采用明确优先级。
3. Preset 通过统一配置解析机制参与配置构建。
4. 所有 Pipeline 执行必须使用不可变 ConfigurationSnapshot。
5. 配置变更必须生成 ConfigurationChangeSet。
6. 依赖失效必须复用 Pipeline DAG。
7. 配置更新采用事务化执行和原子提交。
8. 并发事务采用版本验证和过期控制。
9. 配置回滚必须生成新的提交版本。
10. Configuration Snapshot 与 Scene Snapshot 必须保持版本一致。

**最终目标：建立从配置来源、配置解析、配置验证、变化检测、执行规划到原子提交的完整闭环，使 Runtime 的每一次配置变化都具有确定性、可追踪性和可验证性。**

---

**Document ID:** GAQ-01-04  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-05：Runtime 事件系统、错误传播与可观测性规范