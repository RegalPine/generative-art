# GAQ-03-06：Render Graph 架构与执行模型规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-06 |
| 规范名称 | Render Graph 架构与执行模型规范 |
| 所属系列 | GAQ-03：场景模型与渲染图 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Domain / Engineering |
| 上游规范 | GAQ-03-01 至 GAQ-03-05 |
| 关联规范 | GAQ-01 Runtime、GAQ-04 Renderer、GAQ-05 Worker、GAQ-06 Performance |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 Render Graph（渲染图）领域模型、构建流程、依赖关系、资源声明、执行计划、增量更新和 Renderer 适配边界。

Render Graph 是 Scene Model 与具体渲染后端之间的中间执行表示。

它将场景中的视觉对象和视觉效果转换为有序、可验证、可调度的渲染任务，使 Canvas2D、WebGL 和 WebGPU 能够消费统一的渲染语义。

本规范解决以下问题：

1. 如何将 Scene Snapshot 转换为 Render Graph。
2. 如何将 Scene Node、Geometry、Material 和视觉效果转换为渲染节点。
3. 如何描述渲染任务之间的依赖关系。
4. 如何表达绘制顺序、透明度和混合关系。
5. 如何管理 Render Resource 的声明、读写和生命周期。
6. 如何执行 Render Graph 的拓扑排序和调度。
7. 如何根据 Scene ChangeSet 进行增量更新。
8. 如何将统一渲染语义适配到不同 Renderer。
9. 如何处理不支持的渲染能力和降级策略。
10. 如何确保 Render Graph 执行结果具有确定性和可观测性。

本规范不定义具体 Shader 代码、GPU API 调用细节或 Renderer 内部资源分配算法。

## 2. 核心设计原则

### 2.1 Scene Model 与 Render Graph 分离

Scene Model 表达场景的领域状态。

Render Graph 表达场景如何被转换为渲染执行任务。

两者不能合并为同一个数据结构。

Scene Node 不应直接包含 GPU Buffer、Shader Program 或 Draw Call。

### 2.2 Backend Independent

Render Graph 必须具有与 Canvas2D、WebGL 和 WebGPU 无关的核心语义。

Renderer Adapter 负责将通用渲染节点映射为后端具体操作。

### 2.3 Declarative Rendering

Render Graph 描述需要完成的渲染工作及其依赖，不直接绑定某一种后端的命令调用。

### 2.4 Explicit Dependencies

渲染节点之间的执行依赖必须显式声明。

不得依赖偶然的数组遍历顺序表达资源依赖。

### 2.5 Deterministic Execution

在相同 Snapshot、View、Render Configuration 和 Renderer Capability 条件下，应产生一致的 Render Graph 结构和逻辑执行顺序。

### 2.6 Incremental by Design

Render Graph 必须能够利用 Scene ChangeSet 和渲染输入版本信息识别局部变化。

不得将每一帧都视为需要完全重建整个渲染图。

### 2.7 Capability-driven Adaptation

Render Graph 的执行必须考虑 Renderer Capability。

当目标后端不支持某种能力时，应采用明确的降级、替代或拒绝策略。

## 3. Render Graph 定位

### 3.1 架构位置

```text
Scene Snapshot
      |
      v
Scene Model
      |
      v
Scene ChangeSet
      |
      v
Render Input Resolver
      |
      v
Render Graph Builder
      |
      v
Render Graph
      |
      v
Render Graph Compiler
      |
      v
Render Execution Plan
      |
      v
Renderer Adapter
      |
      +------------------+
      |         |        |
      v         v        v
   Canvas2D   WebGL    WebGPU
```

### 3.2 Render Graph 的职责

Render Graph 负责：

- 将场景对象转换为渲染对象。
- 表达渲染操作及其依赖。
- 表达资源读写关系。
- 管理绘制顺序。
- 表达视觉效果和合成关系。
- 支持图验证和执行计划生成。
- 提供增量更新基础。
- 为 Renderer Adapter 提供统一输入。

### 3.3 非职责范围

Render Graph 不负责：

- Scene Node 的持久化。
- Scene Transaction。
- Geometry 生成。
- Pattern 生成。
- Layout 求解。
- Motion 时间线管理。
- Color Palette 生成。
- Material Definition 编辑。
- GPU Device 初始化。
- Renderer 生命周期管理。
- GPU Buffer 的底层分配细节。

这些能力分别由 Scene Model、Semantic Pipeline、Material System、Runtime 和 Renderer 子系统负责。

## 4. Render Graph 领域模型

### 4.1 RenderGraph

```ts
interface RenderGraph {
  readonly graphId: string;

  readonly sceneId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly viewId: string;

  readonly version: number;

  readonly nodes: readonly RenderNode[];

  readonly edges: readonly RenderEdge[];

  readonly resources: readonly RenderResource[];

  readonly metadata: Readonly<RenderGraphMetadata>;
}
```

RenderGraph 是某一 Snapshot 在特定 View 和渲染配置下的渲染执行表示。

同一个 Scene Snapshot 可以生成多个 Render Graph。

例如：

- 不同 View。
- 不同输出尺寸。
- 不同 Renderer Capability。
- 不同渲染质量配置。

### 4.2 RenderNode

```ts
interface RenderNode {
  readonly id: string;

  readonly kind: RenderNodeKind;

  readonly source: RenderSourceReference;

  readonly inputs: readonly RenderPort[];

  readonly outputs: readonly RenderPort[];

  readonly state: Readonly<RenderNodeState>;

  readonly order?: number;

  readonly metadata?: Readonly<Record<string, unknown>>;
}
```

RenderNode 表示一个独立渲染操作或中间处理步骤。

### 4.3 RenderNodeKind

```ts
type RenderNodeKind =
  | "clear"
  | "draw-geometry"
  | "draw-text"
  | "apply-material"
  | "mask"
  | "clip"
  | "filter"
  | "blend"
  | "composite"
  | "group"
  | "layer"
  | "custom";
```

首期不要求所有节点类型均实现，但核心模型必须允许扩展。

### 4.4 RenderSourceReference

```ts
interface RenderSourceReference {
  readonly sceneId: string;

  readonly nodeId?: string;

  readonly componentId?: string;

  readonly geometryId?: string;

  readonly materialId?: string;

  readonly resourceId?: string;
}
```

RenderNode 必须能够追溯其场景来源。

不得仅使用不透明的运行时对象引用作为唯一身份。

### 4.5 RenderEdge

```ts
interface RenderEdge {
  readonly id: string;

  readonly fromNodeId: string;

  readonly toNodeId: string;

  readonly kind: RenderEdgeKind;

  readonly resourceId?: string;
}
```

```ts
type RenderEdgeKind =
  | "execution"
  | "resource-read"
  | "resource-write"
  | "ordering"
  | "composition";
```

Edge 的方向统一为：

`fromNodeId → toNodeId`

表示后者必须满足前者提供的执行条件后才能执行。

## 5. Render Resource 模型

### 5.1 RenderResource

```ts
interface RenderResource {
  readonly id: string;

  readonly kind: RenderResourceKind;

  readonly descriptor: Readonly<RenderResourceDescriptor>;

  readonly lifetime: ResourceLifetime;

  readonly version: number;

  readonly metadata?: Readonly<Record<string, unknown>>;
}
```

### 5.2 RenderResourceKind

```ts
type RenderResourceKind =
  | "geometry"
  | "material"
  | "texture"
  | "mask"
  | "render-target"
  | "intermediate"
  | "uniform-data"
  | "vertex-data"
  | "index-data";
```

### 5.3 Resource Descriptor

```ts
interface RenderResourceDescriptor {
  readonly format?: string;

  readonly width?: number;

  readonly height?: number;

  readonly elementCount?: number;

  readonly byteLength?: number;

  readonly usage?: readonly string[];

  readonly contentHash?: string;
}
```

Resource Descriptor 描述逻辑资源需求，不要求包含具体后端资源句柄。

### 5.4 Resource Lifetime

```ts
type ResourceLifetime =
  | "frame"
  | "graph"
  | "snapshot"
  | "runtime"
  | "persistent";
```

- `frame`：单帧使用。
- `graph`：Render Graph 生命周期内有效。
- `snapshot`：与某个 Snapshot 绑定。
- `runtime`：由 Runtime 生命周期管理。
- `persistent`：跨 Graph 或跨 Snapshot 保留，需明确失效条件。

### 5.5 资源读写声明

每个 RenderNode 必须明确声明资源访问类型。

```ts
interface RenderResourceAccess {
  readonly resourceId: string;

  readonly access: "read" | "write" | "read-write";
}
```

禁止隐藏资源写入依赖。

### 5.6 资源复用

允许多个 RenderNode 共享只读资源。

可复用资源必须具有兼容的 Descriptor 和有效版本。

资源别名与物理分配策略由 Renderer Compiler 进一步决定。

## 6. Scene 到 Render Graph 的转换

### 6.1 Render Input Resolver

Render Input Resolver 负责从 Scene Snapshot 和语义结果中解析渲染所需数据。

```ts
interface RenderInputResolver {
  resolve(
    snapshot: SceneSnapshot,
    options: RenderBuildOptions
  ): Promise<ResolvedRenderInputs>;
}
```

输入至少包括：

- Scene Node。
- Geometry Result。
- World Transform。
- Bounds。
- Material Binding。
- Color Result。
- 可见性状态。
- 绘制顺序。
- 资源引用。
- View 配置。

### 6.2 Render Graph Builder

```ts
interface RenderGraphBuilder {
  build(
    inputs: ResolvedRenderInputs,
    options: RenderBuildOptions
  ): RenderGraph;
}
```

Builder 应将场景中的视觉对象映射为 RenderNode。

### 6.3 转换规则

1. 按 Scene Snapshot 获取稳定场景状态。
2. 解析可见节点。
3. 解析 Geometry 和 Material。
4. 获取 World Transform。
5. 获取绘制顺序。
6. 创建 RenderNode。
7. 创建 RenderResource。
8. 创建执行依赖。
9. 创建资源读写关系。
10. 验证 Render Graph。
11. 输出不可变 RenderGraph。

### 6.4 隐藏和不可见对象

不可见节点默认不生成实际绘制节点。

但如果其仍影响裁剪、遮罩、布局或其他可见对象，应保留对应逻辑依赖。

可见性规则必须与 Scene Model 的节点可见性语义一致。

### 6.5 Group Node

Group Node 可以映射为：

- 逻辑分组。
- 渲染分组。
- 离屏合成组。
- 共享变换容器。

是否创建独立离屏渲染目标，应由 Material、Effect 和 Renderer Capability 决定。

不能因为 Scene Graph 中存在 Group 就默认创建 GPU Render Target。

## 7. 绘制顺序与合成

### 7.1 绘制顺序

Render Graph 必须保留场景视觉顺序。

绘制顺序可以来自：

- Scene Graph 子节点顺序。
- 显式 Z-Index。
- Layer 顺序。
- Composition 规则。
- 明确的资源依赖。

### 7.2 Order Key

```ts
interface RenderOrderKey {
  readonly layer: number;

  readonly zIndex: number;

  readonly sceneOrder: number;

  readonly stableId: string;
}
```

相同排序条件下必须使用稳定的最终排序键。

不得依赖 JavaScript Map 或对象属性的偶然遍历顺序。

### 7.3 透明度

透明对象通常具有顺序依赖。

透明度相关排序不能简单使用任意拓扑排序结果替代。

对于存在严格混合顺序要求的对象，必须保留其顺序约束。

### 7.4 Blend

Blend Node 描述图像或渲染资源之间的合成关系。

```ts
interface BlendState {
  readonly mode: string;

  readonly opacity: number;

  readonly isolation?: boolean;
}
```

Blend Mode 的完整语义由 Material 和 Renderer 规范共同定义。

### 7.5 Group Composition

Group 可以声明：

- 是否隔离合成。
- 是否继承透明度。
- 是否应用统一 Blend Mode。
- 是否使用离屏资源。
- 是否应用 Clip 或 Mask。

这些声明应进入 Render Graph，而不是在 Renderer 内部隐式推断。

## 8. Render Graph 验证

### 8.1 Graph Validation

```ts
interface RenderGraphValidator {
  validate(
    graph: RenderGraph
  ): RenderGraphValidationResult;
}
```

### 8.2 验证内容

必须检查：

- Graph ID 唯一。
- Node ID 唯一。
- Edge 引用存在。
- Resource 引用存在。
- Node 输入输出端口合法。
- 资源访问关系完整。
- 执行依赖没有非法循环。
- 绘制顺序约束可满足。
- Render Source Reference 有效。
- Snapshot Identity 一致。
- Graph 中不存在非法后端对象。

### 8.3 循环依赖

默认 Render Graph 必须是 DAG。

对于需要循环迭代的视觉效果，应将循环展开为明确的有限阶段，或者由专门的迭代节点描述其内部执行语义。

不得允许普通执行依赖形成无法终止的循环。

### 8.4 验证结果

```ts
interface RenderGraphValidationResult {
  readonly valid: boolean;

  readonly errors: readonly RenderGraphError[];

  readonly warnings: readonly RenderGraphWarning[];
}
```

验证失败的 RenderGraph 不得进入正式执行阶段。

## 9. Render Graph Compiler

### 9.1 职责

Render Graph Compiler 将声明式 RenderGraph 转换为可执行计划。

主要职责：

- 图验证。
- 拓扑排序。
- 绘制顺序约束解析。
- 资源生命周期分析。
- 资源访问冲突分析。
- Renderer Capability 匹配。
- 资源复用机会识别。
- 执行阶段划分。
- 生成 Render Execution Plan。

### 9.2 Compiler API

```ts
interface RenderGraphCompiler {
  compile(
    graph: RenderGraph,
    capabilities: RendererCapabilities,
    options?: RenderCompileOptions
  ): RenderExecutionPlan;
}
```

### 9.3 拓扑排序

拓扑排序必须满足所有执行依赖。

对于互不依赖且无顺序约束的节点，允许优化执行顺序。

但任何优化不得改变透明度、混合和合成的视觉语义。

### 9.4 执行阶段

```ts
interface RenderExecutionStage {
  readonly stageId: string;

  readonly nodeIds: readonly string[];

  readonly dependencies: readonly string[];

  readonly parallelizable: boolean;
}
```

Stage 用于组织执行计划。

只有在资源访问和视觉语义允许时，才可以并行执行。

### 9.5 Render Execution Plan

```ts
interface RenderExecutionPlan {
  readonly planId: string;

  readonly graphId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly rendererId: string;

  readonly stages: readonly RenderExecutionStage[];

  readonly resources: readonly CompiledRenderResource[];

  readonly diagnostics: readonly RenderDiagnostic[];
}
```

Execution Plan 必须绑定生成它的 RenderGraph 和 Snapshot Identity。

## 10. Renderer Capability 模型

### 10.1 RendererCapabilities

```ts
interface RendererCapabilities {
  readonly rendererId: string;

  readonly backend: RendererBackend;

  readonly features: ReadonlySet<RendererFeature>;

  readonly limits: RendererLimits;
}
```

### 10.2 RendererBackend

```ts
type RendererBackend =
  | "canvas2d"
  | "webgl"
  | "webgpu"
  | "custom";
```

### 10.3 RendererFeature

```ts
type RendererFeature =
  | "path-rendering"
  | "gradient"
  | "texture"
  | "blend-mode"
  | "mask"
  | "clip"
  | "filter"
  | "offscreen"
  | "instancing"
  | "advanced-compositing"
  | "custom-shader";
```

Capability 必须由 Renderer 实际能力报告。

不得仅根据后端名称假定某项功能一定可用。

### 10.4 Capability Negotiation

Compiler 应对每种 RenderNode 所需能力进行检查。

结果分为：

- Supported。
- Supported With Fallback。
- Unsupported。
- Unsupported Critical。

关键能力不支持时，应拒绝执行或要求调用方选择明确替代策略。

## 11. Renderer Adapter 契约

### 11.1 Renderer Adapter

```ts
interface RendererAdapter {
  readonly capabilities: RendererCapabilities;

  initialize(): Promise<void>;

  execute(
    plan: RenderExecutionPlan,
    context: RenderExecutionContext
  ): Promise<RenderExecutionResult>;

  resize(
    width: number,
    height: number,
    pixelRatio: number
  ): void;

  dispose(): Promise<void>;
}
```

Renderer Adapter 负责将 Execution Plan 转换为具体后端执行操作。

### 11.2 Render Execution Context

```ts
interface RenderExecutionContext {
  readonly viewId: string;

  readonly viewport: Viewport;

  readonly frameId: number;

  readonly signal?: AbortSignal;

  readonly quality: RenderQuality;
}
```

### 11.3 Render Execution Result

```ts
interface RenderExecutionResult {
  readonly success: boolean;

  readonly planId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly executedNodeCount: number;

  readonly skippedNodeCount: number;

  readonly diagnostics: readonly RenderDiagnostic[];
}
```

### 11.4 统一错误语义

Renderer Adapter 必须将后端错误映射为统一 Render Error。

不得要求 Runtime 理解 Canvas、WebGL 和 WebGPU 的全部底层错误细节。

## 12. Canvas2D、WebGL 与 WebGPU 适配

### 12.1 Canvas2D

Canvas2D Adapter 重点支持：

- Path Rendering。
- Fill 和 Stroke。
- Gradient。
- Alpha。
- 基础 Blend。
- Clip。
- Transform。
- 基础 Offscreen。

对于不支持的高级效果，应提供明确降级或不支持诊断。

### 12.2 WebGL

WebGL Adapter 重点支持：

- Geometry Buffer。
- Shader-based Material。
- Texture。
- Blend。
- Offscreen Render Target。
- GPU Transform。
- Batch Rendering。
- Instancing（视能力而定）。

### 12.3 WebGPU

WebGPU Adapter 重点支持：

- Render Pipeline。
- GPU Buffer。
- Texture Resource。
- Bind Group。
- Compute-assisted Preparation（可选）。
- Render Pass。
- 高级资源生命周期管理。

### 12.4 语义一致性

不同后端必须遵循统一：

- World Transform。
- View Transform。
- Draw Order。
- Material Meaning。
- Color Space。
- Alpha Semantics。
- Blend Semantics。
- Clip 和 Mask 行为。

允许底层实现不同，但不得改变领域语义。

## 13. Render Graph 增量更新

### 13.1 增量输入

Render Graph 增量更新至少使用：

- Previous RenderGraph。
- Current SceneSnapshot。
- SceneChangeSet。
- Previous Render Input Versions。
- Renderer Capability。

### 13.2 Render Graph Diff

```ts
interface RenderGraphDiff {
  readonly previousGraphId: string;

  readonly nextSnapshotIdentity: SnapshotIdentity;

  readonly addedNodes: readonly string[];

  readonly removedNodes: readonly string[];

  readonly updatedNodes: readonly string[];

  readonly changedResources: readonly string[];

  readonly invalidatedStages: readonly string[];
}
```

### 13.3 增量构建

```ts
interface IncrementalRenderGraphBuilder {
  update(
    previous: RenderGraph,
    inputs: ResolvedRenderInputs,
    changeSet: SceneChangeSet
  ): RenderGraphUpdateResult;
}
```

### 13.4 增量规则

| Scene Change | Render Graph 影响 |
|---|---|
| Node Added | 新增 RenderNode |
| Node Removed | 移除对应 RenderNode 和无引用资源 |
| Transform Updated | 更新变换输入 |
| Geometry Updated | 更新几何资源引用或内容 |
| Material Updated | 更新材质输入 |
| Color Updated | 更新颜色输入 |
| Draw Order Updated | 更新排序约束 |
| Visibility Updated | 增加或移除绘制任务 |
| Metadata Updated | 默认不影响 Render Graph |

具体影响必须结合属性依赖和实际渲染输入判断。

### 13.5 增量失效

当变化导致执行计划依赖关系改变时，应重新编译受影响的部分。

不能假定所有 Render Graph 更新都只需要替换单个 RenderNode。

### 13.6 Full Rebuild

以下情况允许完整重建：

- Graph Schema 变化。
- Renderer Capability 变化。
- View 配置发生全局变化。
- 依赖图结构大范围变化。
- 增量更新无法通过验证。
- 缓存版本不兼容。

完整重建应被视为安全回退，而不是默认帧更新方式。

## 14. 多 View 与多 Renderer

### 14.1 Multi-view

同一 Scene Snapshot 可以生成多个 RenderGraph。

```text
Scene Snapshot
   |
   +----> View A ----> Render Graph A
   |
   +----> View B ----> Render Graph B
   |
   +----> View C ----> Render Graph C
```

每个 View 可以有独立：

- View Transform。
- Viewport。
- Output Size。
- Render Quality。
- Renderer Capability。

### 14.2 Multi-renderer

同一个 RenderGraph 可以在多个兼容 Renderer 上编译，但编译结果必须绑定具体 Renderer Capability。

不应直接将某个后端的 Execution Plan 复用于另一个后端。

### 14.3 Graph Isolation

不同 View 和 Renderer 的运行时状态必须隔离。

共享逻辑资源必须具有明确的所有权和版本约束。

## 15. Render Graph 生命周期

### 15.1 生命周期

```text
Scene Snapshot
      |
      v
Render Input Resolution
      |
      v
Graph Building
      |
      v
Graph Validation
      |
      v
Graph Compilation
      |
      v
Plan Validation
      |
      v
Execution
      |
      v
Result Publication
      |
      v
Graph Retention / Release
```

### 15.2 生命周期状态

```ts
type RenderGraphStatus =
  | "building"
  | "validating"
  | "ready"
  | "compiling"
  | "compiled"
  | "executing"
  | "completed"
  | "failed"
  | "cancelled"
  | "disposed";
```

### 15.3 取消与过期

Render Graph 构建和执行应支持取消。

如果执行输入 Snapshot 已经过期，执行结果不得直接覆盖当前 Runtime 的最新渲染状态。

### 15.4 资源释放

Graph 释放时应：

- 释放 Graph 独占的临时资源。
- 解除对 Snapshot 的引用。
- 清理 Graph 级缓存。
- 保留仍被其他 Graph 使用的共享资源。

GPU 资源的最终释放由 Renderer Resource Manager 负责。

## 16. 错误处理与诊断

### 16.1 错误分类

| 错误码 | 说明 |
|---|---|
| `GAE-RDG-0601` | Render Graph Build Failed |
| `GAE-RDG-0602` | Render Graph Validation Failed |
| `GAE-RDG-0603` | Render Graph Cycle Detected |
| `GAE-RDG-0604` | Render Resource Missing |
| `GAE-RDG-0605` | Renderer Capability Unsupported |
| `GAE-RDG-0606` | Render Graph Compile Failed |
| `GAE-RDG-0607` | Render Execution Failed |
| `GAE-RDG-0608` | Render Snapshot Expired |
| `GAE-RDG-0609` | Render Graph Version Mismatch |
| `GAE-RDG-0610` | Render Resource Access Conflict |

### 16.2 诊断信息

至少记录：

- Graph ID。
- Snapshot Identity。
- View ID。
- Renderer ID。
- Node ID。
- Resource ID。
- 失败阶段。
- 错误类型。
- 降级策略。
- 执行计划 ID。

### 16.3 可观测性指标

建议指标：

- Render Input Resolution Duration。
- Render Graph Build Duration。
- Render Graph Node Count。
- Render Graph Edge Count。
- Graph Validation Duration。
- Graph Compilation Duration。
- Render Execution Duration。
- Render Resource Count。
- Incremental Graph Update Count。
- Full Graph Rebuild Count。
- Capability Fallback Count。
- Render Failure Count。

## 17. 安全与资源约束

Render Graph 必须对输入规模和资源使用设置限制。

建议约束：

- 最大 RenderNode 数量。
- 最大 RenderEdge 数量。
- 最大依赖深度。
- 最大资源尺寸。
- 最大临时资源数量。
- 最大离屏渲染层级。
- 最大单帧执行预算。

这些限制必须可配置，并提供明确诊断。

自定义 RenderNode 不得绕过 Graph Validation。

外部插件不能直接修改已编译 Execution Plan 的内部结构。

## 18. TypeScript 公共 API 契约

### 18.1 Render Graph Service

```ts
interface RenderGraphService {
  build(
    snapshot: SceneSnapshot,
    options: RenderBuildOptions
  ): Promise<RenderGraph>;

  validate(
    graph: RenderGraph
  ): RenderGraphValidationResult;

  compile(
    graph: RenderGraph,
    capabilities: RendererCapabilities
  ): RenderExecutionPlan;

  update(
    previous: RenderGraph,
    snapshot: SceneSnapshot,
    changeSet: SceneChangeSet
  ): Promise<RenderGraphUpdateResult>;

  dispose(
    graphId: string
  ): Promise<void>;
}
```

### 18.2 RenderBuildOptions

```ts
interface RenderBuildOptions {
  readonly viewId: string;

  readonly viewport: Viewport;

  readonly quality: RenderQuality;

  readonly includeInvisible?: boolean;

  readonly includeDiagnostics?: boolean;
}
```

### 18.3 RenderGraphUpdateResult

```ts
interface RenderGraphUpdateResult {
  readonly graph: RenderGraph;

  readonly diff: RenderGraphDiff;

  readonly rebuilt: boolean;

  readonly diagnostics: readonly RenderDiagnostic[];
}
```

### 18.4 API 约束

1. 公共 API 不暴露后端私有对象。
2. Graph 和 Execution Plan 必须具有稳定身份。
3. 构建结果必须绑定 Snapshot Identity。
4. 更新操作必须校验版本连续性。
5. Renderer Capability 必须显式传入编译流程。
6. Graph Dispose 不得释放其他 Graph 仍在使用的共享资源。

## 19. 测试规范

### 19.1 Graph Model 测试

覆盖：

- Node 唯一性。
- Edge 合法性。
- Resource 引用。
- Port 输入输出。
- DAG 验证。
- Snapshot Identity。
- 不可变性。

### 19.2 Graph Builder 测试

覆盖：

- 单节点场景。
- 多节点场景。
- 嵌套 Group。
- 隐藏节点。
- Geometry 和 Material 映射。
- Draw Order。
- Clip 和 Mask。
- 多 View。

### 19.3 Compiler 测试

覆盖：

- 拓扑排序。
- 执行阶段生成。
- 资源依赖。
- 资源冲突。
- Capability Negotiation。
- Unsupported Feature。
- Fallback。
- Graph Cycle。

### 19.4 Incremental 测试

覆盖：

- Node Added。
- Node Removed。
- Transform Updated。
- Geometry Updated。
- Material Updated。
- Visibility Updated。
- Draw Order Updated。
- 多次连续变化。
- Full Rebuild 与 Incremental Build 对照。

### 19.5 Renderer Conformance

对 Canvas2D、WebGL 和 WebGPU 验证：

- Transform。
- Geometry。
- Draw Order。
- Color。
- Alpha。
- Blend。
- Clip。
- Mask。
- Group Composition。

### 19.6 性能测试

至少使用：

- 1,000 个 RenderNode。
- 10,000 个 RenderNode。
- 高依赖密度。
- 大量共享资源。
- 多 View。
- 高频局部变化。
- 高频完整重建。

测试必须区分 Graph Build、Compile 和 Execute 三个阶段。

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| RG-001 | RenderGraph 与 Scene Model 分离 | P0 |
| RG-002 | RenderGraph 绑定 Snapshot Identity | P0 |
| RG-003 | 支持统一 RenderNode 模型 | P0 |
| RG-004 | 支持显式 RenderEdge | P0 |
| RG-005 | 支持 Render Resource 声明 | P0 |
| RG-006 | 支持资源读写依赖 | P0 |
| RG-007 | 支持绘制顺序约束 | P0 |
| RG-008 | 支持透明度和合成语义 | P0 |
| RG-009 | 支持 Graph Validation | P0 |
| RG-010 | 默认执行依赖为 DAG | P0 |
| RG-011 | 支持 Render Graph Compiler | P0 |
| RG-012 | 支持 Renderer Capability Negotiation | P0 |
| RG-013 | 支持统一 Renderer Adapter 契约 | P0 |
| RG-014 | 支持 Canvas2D 后端适配 | P0 |
| RG-015 | 支持 WebGL 后端适配 | P1 |
| RG-016 | 支持 WebGPU 后端适配 | P1 |
| RG-017 | 支持增量 Graph 更新 | P1 |
| RG-018 | 支持多 View | P1 |
| RG-019 | 支持 Graph 生命周期和资源释放 | P0 |
| RG-020 | 支持过期结果检测 | P0 |
| RG-021 | 支持 Graph 构建和执行诊断 | P1 |
| RG-022 | 支持跨 Renderer 语义一致性测试 | P0 |
| RG-023 | 支持 Full Rebuild 安全回退 | P0 |
| RG-024 | 支持 Render Graph 性能基准 | P1 |

## 21. 分阶段实施计划

### Phase 1：Render Graph 基础模型

- 定义 RenderGraph。
- 定义 RenderNode。
- 定义 RenderEdge。
- 定义 RenderResource。
- 实现 Graph Validation。
- 实现基础拓扑排序。

### Phase 2：Scene 集成

- 实现 Render Input Resolver。
- 实现 Render Graph Builder。
- 集成 Scene Snapshot。
- 集成 Geometry。
- 集成 Transform。
- 集成 Material 和 Color。
- 建立基础场景转换测试。

### Phase 3：Compiler 与 Canvas2D

- 实现 Render Graph Compiler。
- 实现 Execution Plan。
- 建立 Renderer Capability。
- 实现 Canvas2D Adapter。
- 建立基础 Renderer Conformance 测试。

### Phase 4：增量更新与资源管理

- 实现 Render Graph Diff。
- 接入 Scene ChangeSet。
- 实现增量 Graph 更新。
- 建立资源访问分析。
- 建立资源生命周期管理。
- 实现 Full Rebuild 降级。

### Phase 5：GPU 后端与高级能力

- 实现 WebGL Adapter。
- 实现 WebGPU Adapter。
- 实现高级 Blend、Mask 和 Filter。
- 实现多 View。
- 优化资源复用和执行调度。
- 建立跨 Renderer 视觉回归。

## 22. 禁止事项

1. 禁止将 Render Graph 直接等同于 Scene Graph。
2. 禁止在 Scene Node 中存储 Renderer 私有资源句柄。
3. 禁止 RenderNode 隐藏资源读写关系。
4. 禁止依赖不确定的对象遍历顺序表达绘制顺序。
5. 禁止忽略透明对象的顺序约束。
6. 禁止执行未通过验证的 Render Graph。
7. 禁止将某一 Renderer 的执行计划直接复用于其他后端。
8. 禁止 Renderer 私自改变 Scene Transform 语义。
9. 禁止未经声明的资源共享。
10. 禁止旧 Snapshot 的执行结果覆盖新版本。
11. 禁止增量 Graph 更新失败后发布部分无效图。
12. 禁止将 GPU Buffer 管理逻辑放入 Scene Domain Model。
13. 禁止把 Renderer Capability 写死在 Graph Builder 中。
14. 禁止以全量重建替代所有增量更新能力。

## 23. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-03-01 Scene Model | 提供场景领域对象 |
| GAQ-03-02 Scene Graph | 提供节点层级和结构关系 |
| GAQ-03-03 Snapshot | 提供稳定场景输入 |
| GAQ-03-04 Transform | 提供空间变换结果 |
| GAQ-03-05 ChangeSet | 提供场景变化和失效信息 |
| GAQ-01 Runtime | 协调 Render Graph 生命周期和执行 |
| GAQ-02 Geometry | 提供几何数据 |
| GAQ-02 Color | 提供颜色结果 |
| GAQ-02 Material | 提供材质语义 |
| GAQ-04 Renderer | 提供后端能力和具体绘制执行 |
| GAQ-05 Worker | 提供可并行的准备任务 |
| GAQ-06 Performance | 管理资源、缓存和性能预算 |

## 24. 冻结建议

建议将以下设计作为本规范的核心架构决策：

1. Render Graph 是 Scene Model 与 Renderer 之间独立的中间执行表示。
2. Render Graph 必须绑定 Snapshot Identity 和 View Identity。
3. RenderNode、RenderEdge、RenderResource 构成核心图模型。
4. 所有执行和资源依赖必须显式声明。
5. Render Graph 必须经过验证和编译后才能执行。
6. Renderer Capability 必须参与执行计划生成。
7. Canvas2D、WebGL 和 WebGPU 通过统一 Renderer Adapter 契约接入。
8. Render Graph 支持基于 Scene ChangeSet 的增量更新。
9. Full Rebuild 是增量更新失败时的正确性回退机制。
10. Scene Model、Render Graph 和 Renderer 必须保持职责分离。

**当前规范状态：Proposed。**

完成 Graph Model、Compiler、Canvas2D 执行链、GPU 后端适配和增量一致性评审后，再将规范状态调整为 Frozen。

---

## 附录 A：GAQ-03 核心架构总览

GAQ-03 系列完成后，场景体系的整体结构如下：

```text
                  Scene Model
                       |
          +------------+------------+
          |            |            |
          v            v            v
       SceneGraph   SceneSnapshot  SceneTransform
          |            |            |
          +------------+------------+
                       |
                       v
                 SceneChangeSet
                       |
                       v
               Invalidation Analysis
                       |
          +------------+------------+
          |                         |
          v                         v
   Semantic Pipeline          Render Input
          |                         |
          v                         v
   Semantic Results           Render Graph
                                    |
                                    v
                             Render Graph Compiler
                                    |
                                    v
                            Render Execution Plan
                                    |
                 +------------------+------------------+
                 |                  |                  |
                 v                  v                  v
              Canvas2D            WebGL              WebGPU
```

### A.1 架构职责边界

| 架构对象 | 核心职责 |
|---|---|
| Scene Model | 场景领域状态 |
| Scene Graph | 节点层级和结构关系 |
| Scene Snapshot | 不可变版本状态 |
| Scene Transform | 坐标空间和矩阵计算 |
| Scene ChangeSet | 场景变化事实 |
| Invalidation Analysis | 依赖分析和失效传播 |
| Semantic Pipeline | 六层语义计算 |
| Render Input | 渲染输入解析 |
| Render Graph | 渲染任务和资源依赖 |
| Render Graph Compiler | 图验证、排序和编译 |
| Renderer Adapter | 后端执行适配 |

### A.2 关键架构约束

- Scene Model 不依赖 Renderer。
- Scene Graph 不等同于 Render Graph。
- Snapshot 不保存运行时渲染资源。
- ChangeSet 不直接生成 GPU 命令。
- Semantic Pipeline 不负责 Renderer 生命周期。
- Render Graph 不负责场景领域状态管理。
- Renderer 不重新定义 Scene Transform 和 Material 语义。

### A.3 设计目标

形成完整的：

**Scene Domain → Immutable State → Change Analysis → Semantic & Render Preparation → Render Graph → Backend Execution**

场景到渲染的架构链路。

