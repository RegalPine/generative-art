# GAQ-01-01：核心运行时架构重构规范

> **Document ID:** GAQ-01-01  
> **Version:** V1.0  
> **Status:** Proposed  
> **Product:** Generative Geometric Art Engine  
> **Package:** `@regalpine/generative-art`  
> **Series:** GAQ-01  
> **Classification:** Runtime Architecture Specification

---

## 1. 文档目标

### 1.1 建设背景

当前 Generative Geometric Art Engine 已经建立核心 Runtime，并提供配置管理、场景构建、动画调度、Renderer 初始化和生命周期管理等基础能力。

但当前 Runtime 存在以下架构问题：

1. Runtime 承担过多职责。
2. 语义配置更新没有完整驱动场景重新计算。
3. Preset 切换没有形成完整执行链路。
4. Renderer 初始化没有充分使用 Renderer Factory。
5. 动态状态更新与 Scene 更新缺乏统一机制。
6. 生命周期状态转换不够完整。
7. Runtime 与 Geometry、Field、Composition、Motion、Material 之间缺乏统一 Pipeline。
8. 错误处理和资源释放缺少统一协调。

本规范定义新的 Runtime 架构和重构要求。

### 1.2 建设目标

建立一个统一、可扩展、可测试的 Runtime Orchestration System。

Runtime 必须能够：

- 管理引擎实例生命周期。
- 解析和管理语义配置。
- 协调六层语义执行。
- 管理 Scene 生命周期。
- 调度逐帧更新。
- 管理 Renderer 生命周期。
- 协调异步任务。
- 管理资源。
- 处理错误和诊断事件。

### 1.3 设计原则

- Single Responsibility
- Explicit Lifecycle
- Deterministic Execution
- Pipeline Orchestration
- Immutable Configuration
- Controlled Mutation
- Renderer Independence
- Resource Ownership
- Observable Runtime

---

## 2. Runtime 的领域定位

### 2.1 Runtime 定义

Runtime 是生成式艺术引擎的执行协调中心。

它不负责实现具体几何算法、场算法或绘制算法。

它负责协调这些能力按照正确的依赖关系执行。

### 2.2 Runtime 职责

| 职责 | 说明 |
|---|---|
| Instance Management | 管理引擎实例 |
| Lifecycle Management | 管理运行生命周期 |
| Configuration Management | 管理语义配置 |
| Pipeline Orchestration | 协调语义执行 |
| Scene Management | 管理场景 |
| Frame Scheduling | 管理逐帧调度 |
| Renderer Management | 管理渲染器 |
| Resource Coordination | 协调资源 |
| Diagnostics | 提供运行诊断 |
| Error Management | 统一错误处理 |

### 2.3 非职责

Runtime 不负责：

- 具体 Geometry 算法。
- 具体 Field 数值计算。
- 具体 Composition 策略。
- 具体 Motion 算法。
- 具体 Material 效果算法。
- 具体 Canvas 绘制。
- 具体 WebGL Shader 实现。
- 具体 WebGPU Pipeline 实现。
- UI 框架组件渲染。

这些能力必须通过明确的模块接口接入 Runtime。

---

## 3. Runtime 目标架构

### 3.1 逻辑架构

```text
GenerativeArtInstance
        |
        v
Runtime
        |
        +----------------------+
        |                      |
        v                      v
ConfigurationManager     LifecycleManager
        |                      |
        v                      |
SemanticPipeline <-------------+
        |
        +--> Geometry Stage
        |
        +--> Field Stage
        |
        +--> Composition Stage
        |
        +--> Motion Stage
        |
        +--> Material Stage
        |
        v
SceneManager
        |
        v
RenderingCoordinator
        |
        v
RendererFactory
        |
        v
Renderer
```

横向服务：

```text
Runtime Services
├── FrameScheduler
├── ResourceManager
├── TaskScheduler
├── Diagnostics
├── ErrorManager
└── EventDispatcher
```

### 3.2 模块目录建议

```text
src/core/
├── application/
│   ├── generative-art-instance.ts
│   └── instance-factory.ts
│
├── runtime/
│   ├── runtime.ts
│   ├── runtime-context.ts
│   ├── runtime-state.ts
│   ├── runtime-options.ts
│   └── runtime-events.ts
│
├── lifecycle/
│   ├── lifecycle-manager.ts
│   ├── lifecycle-state.ts
│   └── lifecycle-transition.ts
│
├── configuration/
│   ├── configuration-manager.ts
│   ├── configuration-resolver.ts
│   ├── configuration-validator.ts
│   └── configuration-snapshot.ts
│
├── pipeline/
│   ├── semantic-pipeline.ts
│   ├── pipeline-context.ts
│   ├── pipeline-stage.ts
│   ├── pipeline-executor.ts
│   └── pipeline-result.ts
│
├── scene/
│   ├── scene-manager.ts
│   ├── scene-builder.ts
│   ├── scene-snapshot.ts
│   └── scene-diff.ts
│
├── scheduler/
│   ├── frame-scheduler.ts
│   ├── frame-context.ts
│   └── frame-budget.ts
│
└── coordinator/
    ├── rendering-coordinator.ts
    └── resource-coordinator.ts
```

以上是目标逻辑目录，不要求机械地一次性迁移全部文件。

---

## 4. Runtime 核心对象

### 4.1 GenerativeArtInstance

对外暴露的引擎实例。

职责：

- 提供稳定公共 API。
- 管理 Runtime 引用。
- 转发公共操作。
- 保证实例销毁后的 API 行为明确。

```ts
interface GenerativeArtInstance {
  readonly id: string

  readonly state: RuntimeState

  start(): Promise<void>

  pause(): void

  resume(): void

  stop(): void

  update(
    config: Partial<SemanticConfig>
  ): Promise<void>

  setPreset(
    preset: string | PresetDefinition
  ): Promise<void>

  resize(
    width: number,
    height: number,
    dpr?: number
  ): void

  destroy(): Promise<void>
}
```

具体类型必须与现有公共 API 进行兼容性映射。

### 4.2 Runtime

负责执行协调。

```ts
interface Runtime {
  readonly context: RuntimeContext

  readonly lifecycle: LifecycleManager

  readonly pipeline: SemanticPipeline

  readonly scenes: SceneManager

  readonly scheduler: FrameScheduler

  initialize(): Promise<void>

  execute(): Promise<void>

  update(
    config: Partial<SemanticConfig>
  ): Promise<void>

  destroy(): Promise<void>
}
```

### 4.3 RuntimeContext

统一保存一次 Runtime 执行所需要的上下文。

```ts
interface RuntimeContext {
  instanceId: string

  configuration: ConfigurationSnapshot

  scene: SceneSnapshot | null

  frame: FrameContext | null

  renderer: RendererContext | null

  environment: RuntimeEnvironment
}
```

RuntimeContext 不应当成为任意模块共享修改的全局状态容器。

---

## 5. Semantic Pipeline

### 5.1 核心定义

Semantic Pipeline 是 Runtime 的核心执行机制。

它将用户输入的语义配置转换为可以渲染的 Scene。

### 5.2 标准执行链路

```text
Semantic Configuration
          |
          v
Configuration Resolution
          |
          v
Geometry Generation
          |
          v
Field Evaluation
          |
          v
Composition Resolution
          |
          v
Motion Initialization
          |
          v
Material Resolution
          |
          v
Scene Assembly
          |
          v
Scene Snapshot
```

Renderer 执行位于 Scene Assembly 之后，由 Rendering Coordinator 负责。

### 5.3 PipelineStage

每个阶段必须符合统一契约。

```ts
interface PipelineStage<TInput, TOutput> {
  readonly id: string

  readonly dependencies: readonly string[]

  execute(
    input: TInput,
    context: PipelineContext
  ): Promise<TOutput> | TOutput

  invalidate?(
    reason: InvalidationReason
  ): void
}
```

### 5.4 Pipeline 执行要求

1. 阶段顺序必须明确。
2. 阶段依赖必须可验证。
3. 阶段输出必须具有明确类型。
4. 阶段不得隐式修改其他阶段的结果。
5. 支持同步和异步计算。
6. 支持执行取消。
7. 支持阶段级性能统计。
8. 支持阶段失败后的错误传播。
9. 支持可控缓存。
10. 支持必要阶段的增量重计算。

### 5.5 阶段依赖

默认依赖：

```text
Geometry
   |
   v
Field
   |
   v
Composition
   |
   v
Motion Initialization
   |
   v
Material
   |
   v
Scene Assembly
```

实际执行顺序必须以数据依赖为依据。

如果某一 Field 算法不依赖 Geometry，则允许在满足依赖条件时提前执行。

不得为了形式上的固定顺序而引入不必要的计算。

---

## 6. Configuration Management

### 6.1 配置管理原则

配置必须与运行时状态分离。

配置修改不能仅仅改变一个内部对象，而必须产生明确的更新行为。

### 6.2 ConfigurationSnapshot

```ts
interface ConfigurationSnapshot {
  readonly version: number

  readonly seed: number

  readonly semantic: SemanticConfig

  readonly preset: string | null

  readonly renderer: RendererPreference

  readonly quality: QualityConfig
}
```

### 6.3 配置更新链路

```text
Update Request
      |
      v
Configuration Validation
      |
      v
Configuration Resolution
      |
      v
Change Detection
      |
      v
Dependency Invalidation
      |
      v
Pipeline Execution
      |
      v
New Scene Snapshot
      |
      v
Scene Commit
      |
      v
Render
```

### 6.4 更新事务

配置更新必须具备原子性。

禁止出现：

- 配置已经更新，但 Scene 仍然使用旧配置。
- Scene 部分更新，发生错误后无法恢复。
- 多个连续配置更新相互覆盖。
- 旧的异步任务覆盖较新的计算结果。

采用版本号控制：

```ts
interface ConfigurationTransaction {
  readonly id: string

  readonly baseVersion: number

  readonly targetVersion: number

  readonly changes: Partial<SemanticConfig>
}
```

只有仍然有效的事务才能提交 Scene。

### 6.5 更新策略

| 变化类型 | 更新策略 |
|---|---|
| Geometry 参数 | 重算 Geometry 及下游依赖 |
| Field 参数 | 重算 Field 及下游依赖 |
| Composition 参数 | 重算 Composition 及下游依赖 |
| Motion 参数 | 更新 Motion State |
| Material 参数 | 重算 Material Binding |
| Renderer 参数 | 重新协商或切换 Renderer |
| Quality 参数 | 调整采样和渲染质量 |
| Seed | 重新执行所有依赖随机数的阶段 |

---

## 7. Scene Management

### 7.1 职责

SceneManager 负责：

- 创建 Scene。
- 更新 Scene。
- 管理 Scene Snapshot。
- 比较 Scene 版本。
- 提交 Scene。
- 管理 Scene 变更事件。

### 7.2 Scene Snapshot

每次成功提交都应当产生一个明确的 Scene 版本。

```ts
interface SceneSnapshot {
  readonly id: string

  readonly version: number

  readonly configurationVersion: number

  readonly createdAt: number

  readonly nodes: readonly SceneNode[]

  readonly metadata: SceneMetadata
}
```

### 7.3 Snapshot 不可变原则

已经提交的 Scene Snapshot 不允许直接修改。

新的语义计算必须创建新 Snapshot 或通过明确的增量更新机制生成新版本。

### 7.4 Scene Commit

Scene 提交必须满足：

1. 所有必要阶段执行成功。
2. 配置版本仍然有效。
3. 场景结构通过验证。
4. 引用资源处于有效状态。
5. 不存在已取消的任务。

### 7.5 Scene Diff

SceneManager 应当支持识别：

- 新增节点。
- 删除节点。
- 修改几何。
- 修改材质。
- 修改变换。
- 修改可见性。
- 修改层级关系。

为后续局部重绘和 GPU 缓存更新提供依据。

---

## 8. Frame Scheduling

### 8.1 职责

FrameScheduler 负责协调逐帧执行。

```text
Frame Request
      |
      v
Calculate Delta Time
      |
      v
Update Motion State
      |
      v
Evaluate Dynamic Scene
      |
      v
Generate Render Changes
      |
      v
Render
      |
      v
Update Performance Metrics
      |
      v
Next Frame
```

### 8.2 FrameContext

```ts
interface FrameContext {
  readonly frameId: number

  readonly timestamp: number

  readonly deltaTime: number

  readonly elapsedTime: number

  readonly frameBudget: number
}
```

### 8.3 调度要求

- 使用统一的帧调度机制。
- 禁止不同模块重复创建独立动画循环。
- Delta Time 必须进行合理限制。
- 支持暂停和恢复。
- 支持静态场景停止不必要的帧请求。
- 支持 Reduced Motion。
- 支持目标帧率。
- 支持性能预算管理。

### 8.4 Motion 更新

Motion 不应当简单依赖每帧固定增加某个数值。

必须使用时间输入驱动状态计算。

```ts
interface MotionEvaluator {
  evaluate(
    previousState: MotionState,
    frame: FrameContext,
    context: MotionContext
  ): MotionState
}
```

相同时间输入和初始状态应当产生一致结果。

---

## 9. Lifecycle Management

### 9.1 生命周期状态

```text
CREATED
   |
   v
INITIALIZING
   |
   v
READY
   |
   v
RUNNING <----> PAUSED
   |
   v
STOPPED
   |
   v
DESTROYING
   |
   v
DESTROYED
```

异常状态：

```text
INITIALIZING / READY / RUNNING / PAUSED
                    |
                    v
                  ERROR
                    |
                    v
               RECOVERING
                    |
                    v
                  READY
```

是否允许恢复必须由错误类型和资源状态决定。

### 9.2 生命周期方法

| 方法 | 语义 |
|---|---|
| initialize | 初始化运行时 |
| start | 启动实例 |
| pause | 暂停帧调度 |
| resume | 恢复运行 |
| stop | 停止动画并保留资源 |
| recover | 从可恢复错误中恢复 |
| destroy | 释放实例及所属资源 |

### 9.3 状态转换约束

- CREATED 只能进入 INITIALIZING。
- INITIALIZING 成功进入 READY。
- READY 可以进入 RUNNING。
- RUNNING 可以进入 PAUSED 或 STOPPED。
- PAUSED 可以进入 RUNNING 或 STOPPED。
- STOPPED 可以重新进入 READY 或 RUNNING，具体由 API 契约确定。
- DESTROYED 是终态。
- DESTROYED 不允许重新启动。

### 9.4 幂等性

以下操作应具备明确的幂等语义：

- pause
- stop
- destroy

重复调用不得造成重复释放或状态损坏。

---

## 10. Renderer Lifecycle Coordination

Runtime 不直接创建具体 Renderer。

必须通过 RendererFactory 和 RenderingCoordinator 完成。

```text
Runtime
   |
   v
RenderingCoordinator
   |
   v
RendererFactory
   |
   v
Capability Negotiation
   |
   v
Renderer Initialization
   |
   v
Renderer Ready
```

### 10.1 Renderer 初始化

Renderer 初始化允许异步执行。

### 10.2 Renderer 切换

切换必须：

1. 保留当前有效 Scene。
2. 初始化目标 Renderer。
3. 验证目标 Renderer 能力。
4. 成功后提交切换。
5. 释放旧 Renderer。
6. 切换失败时保留原 Renderer。

### 10.3 Renderer 故障

发生 GPU Device Lost、WebGL Context Lost 等情况时，必须进入统一错误处理流程。

允许根据能力和用户策略降级到其他 Renderer。

---

## 11. Error Management

### 11.1 错误分类

```ts
type RuntimeErrorCategory =
  | 'INITIALIZATION'
  | 'CONFIGURATION'
  | 'PIPELINE'
  | 'SCENE'
  | 'RENDERER'
  | 'WORKER'
  | 'RESOURCE'
  | 'SCHEDULER'
  | 'LIFECYCLE'
```

### 11.2 错误处理策略

| 错误类型 | 处理方式 |
|---|---|
| 配置验证失败 | 拒绝更新 |
| Pipeline 计算失败 | 放弃当前事务 |
| Scene 验证失败 | 不提交 Scene |
| Renderer 初始化失败 | 尝试降级 |
| Worker 失败 | 根据任务策略重试或回退 |
| GPU 资源丢失 | 尝试资源恢复 |
| 生命周期非法调用 | 返回明确错误 |

### 11.3 错误可观察性

所有关键错误必须生成 Diagnostic Event。

不得只通过 console 输出作为正式错误处理方式。

---

## 12. Runtime Events

建立统一事件模型：

```ts
type RuntimeEvent =
  | { type: 'runtime:ready' }
  | { type: 'runtime:started' }
  | { type: 'runtime:paused' }
  | { type: 'runtime:stopped' }
  | { type: 'runtime:destroyed' }
  | { type: 'configuration:updated' }
  | { type: 'pipeline:completed' }
  | { type: 'scene:committed' }
  | { type: 'renderer:changed' }
  | { type: 'runtime:error' }
```

事件必须包含必要的实例标识、版本信息和时间信息。

事件系统不得成为隐式业务状态管理工具。

---

## 13. Runtime 性能要求

Runtime 必须能够分别统计：

- Configuration Resolution Time
- Geometry Generation Time
- Field Evaluation Time
- Composition Time
- Motion Evaluation Time
- Material Resolution Time
- Scene Assembly Time
- Render Submission Time
- Total Frame Time

必须区分：

- 初始化计算
- 配置更新计算
- 静态场景绘制
- 动态场景更新
- Renderer 切换

不能将所有耗时简单合并为一个 FPS 数值。

---

## 14. 测试要求

### 14.1 单元测试

覆盖：

- Lifecycle Transition
- Configuration Resolution
- Configuration Validation
- Change Detection
- Pipeline Dependency
- Scene Version
- Frame Context
- Error Classification

### 14.2 集成测试

覆盖：

1. Runtime 初始化。
2. Runtime 启动。
3. Runtime 暂停和恢复。
4. Runtime 停止和重新启动。
5. 配置更新。
6. Preset 切换。
7. Seed 更新。
8. Scene 重新生成。
9. Renderer 切换。
10. Renderer 初始化失败。
11. Worker 任务失败。
12. Runtime 销毁。

### 14.3 确定性测试

相同：

- Seed
- Semantic Configuration
- Algorithm Version
- Time Input

必须产生一致的语义输出。

### 14.4 并发测试

必须验证：

- 连续配置更新。
- 多个异步 Pipeline。
- 旧任务取消。
- 旧结果拒绝提交。
- 销毁期间的异步任务处理。

---

## 15. 验收标准

本规范只有在以下条件全部满足后才能验收：

| ID | 验收项目 | 验收条件 |
|---|---|---|
| GAQ-01-AC-001 | Runtime 职责 | 不再直接承担具体算法实现 |
| GAQ-01-AC-002 | Pipeline | 六层执行链路完整 |
| GAQ-01-AC-003 | Configuration | 配置修改真实驱动场景更新 |
| GAQ-01-AC-004 | Preset | 动态切换真实生效 |
| GAQ-01-AC-005 | Scene | Snapshot 具有明确版本 |
| GAQ-01-AC-006 | Motion | 能够驱动逐帧场景更新 |
| GAQ-01-AC-007 | Lifecycle | 所有合法状态转换可验证 |
| GAQ-01-AC-008 | Renderer | 通过 Factory 创建 |
| GAQ-01-AC-009 | Error | 具备统一错误管理 |
| GAQ-01-AC-010 | Diagnostics | 能够追踪阶段耗时 |
| GAQ-01-AC-011 | Concurrency | 旧任务结果不能覆盖新状态 |
| GAQ-01-AC-012 | Resources | 实例销毁能够完整释放所属资源 |

---

## 16. 实施边界

本规范只负责核心运行时架构。

以下专项不在本文中重复定义：

- 六层语义算法：GAQ-02。
- Scene 与 Render Graph：GAQ-03。
- 多 Renderer：GAQ-04。
- Worker：GAQ-05。
- 性能和资源管理：GAQ-06。
- 插件与 Preset：GAQ-07。
- 框架适配：GAQ-08。
- 测试体系：GAQ-09。

这些规范必须与本规范保持一致。

---

**Document ID:** GAQ-01-01  
**Version:** V1.0  
**Status:** Proposed  
**Next Document:** GAQ-01-02：Semantic Pipeline 执行模型与阶段编排规范