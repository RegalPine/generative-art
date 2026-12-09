

# GAQ-03-01：Scene Model 领域模型与场景图架构规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-01 |
| 规范名称 | Scene Model 领域模型与场景图架构规范 |
| 所属系列 | GAQ-03 场景模型与渲染图 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-00-01、GAQ-01 系列、GAQ-02 系列 |
| 下游规范 | GAQ-03-02、GAQ-04 系列 |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 Scene Model 领域模型、场景节点、场景图结构、语义层集成、场景状态、引用关系及场景数据管理边界。

Scene Model 是六层语义执行体系与渲染执行体系之间的核心领域模型。

六层语义体系负责生成视觉内容的语义结果，Scene Model 负责将这些结果组织为具有明确结构、层级、空间关系和资源依赖的场景。

本规范重点解决：

1. 建立统一的 Scene 领域本体。
2. 定义 Scene、SceneNode、SceneGraph 等核心模型。
3. 规范六层语义结果进入 Scene 的方式。
4. 建立场景节点层级、父子关系和引用约束。
5. 定义场景变换、可见性、绘制顺序及对象状态。
6. 建立不可变 Scene Snapshot 和场景版本机制。
7. 定义场景更新、局部失效和增量计算基础。
8. 明确 Scene Model 与 Render Graph 的职责边界。
9. 为多 Renderer、Worker 和资源生命周期管理提供统一场景输入。

本规范不定义具体 Renderer 的绘制算法，也不规定 GPU Render Pass 的组织方式。

## 2. 核心设计原则

### 2.1 Scene 是领域模型，不是绘制指令集合

Scene 描述需要被呈现的视觉世界。

它不是 Canvas 绘制命令、WebGL Draw Call 或 WebGPU Command Buffer 的集合。

Scene 应当独立于具体渲染后端存在。

### 2.2 语义与执行分离

场景模型负责保存语义结果及其关联关系。

Render Graph 负责将场景转换为可执行的渲染任务。

Renderer 负责执行具体绘制。

三者不得混合为单一职责模块。

### 2.3 显式关系

节点之间的层级关系、引用关系、资源依赖和语义绑定必须显式表达。

不得依赖隐式对象引用或 Renderer 内部状态推导场景结构。

### 2.4 稳定身份

场景、节点、组件和资源引用必须具有稳定身份。

局部更新不得无条件重新创建全部节点身份。

### 2.5 不可变快照

场景快照应当是确定性的、可比较的、可追踪的状态描述。

运行时更新通过产生新版本实现，不直接修改已经发布的快照。

### 2.6 增量优先

场景变化应当能够识别影响范围。

单个节点的材质变化不应导致整个场景无条件重建。

## 3. Scene Model 的领域定位

### 3.1 场景本体

Scene Model 是对生成式艺术作品及其组成对象的结构化描述。

它回答：

- 场景包含哪些对象？
- 对象之间具有什么层级关系？
- 对象使用什么几何结构？
- 对象如何进行空间变换？
- 对象使用什么颜色和材质？
- 对象如何响应时间变化？
- 对象依赖哪些外部资源？
- 场景当前处于什么状态？

### 3.2 核心领域对象

| 对象 | 职责 |
|---|---|
| Scene | 场景根领域对象 |
| SceneNode | 场景中的基本节点 |
| SceneGraph | 场景节点及其关系的图结构 |
| SceneComponent | 节点所拥有的语义组件 |
| SceneTransform | 节点的空间变换 |
| SceneReference | 节点或资源之间的显式引用 |
| SceneSnapshot | 某一时刻的不可变场景状态 |
| SceneVersion | 场景版本信息 |
| SceneMetadata | 场景描述性元数据 |
| SceneDependency | 场景依赖关系 |
| SceneChangeSet | 场景变化集合 |

### 3.3 目标结构

```text
Scene
 ├── SceneMetadata
 ├── SceneSettings
 ├── SceneGraph
 │    ├── RootNode
 │    │    ├── GroupNode
 │    │    │    ├── GeometryNode
 │    │    │    └── GeometryNode
 │    │    └── GroupNode
 │    │         └── GeometryNode
 │    └── NodeReferences
 ├── SceneDependencies
 └── SceneVersion
```

上述结构表示领域组织关系，不意味着必须采用完全相同的物理存储布局。

## 4. Scene 核心模型

### 4.1 Scene

Scene 是场景领域的根对象。

核心字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | 场景唯一标识 |
| name | string | 场景名称 |
| version | SceneVersion | 场景版本 |
| rootNodeId | string | 根节点标识 |
| settings | SceneSettings | 场景设置 |
| metadata | SceneMetadata | 场景元数据 |
| dependencies | SceneDependency[] | 场景依赖 |
| createdAt | number | 创建时间 |
| updatedAt | number | 更新时间 |

Scene 必须具有唯一根节点。

场景根节点不能作为普通子节点被其他节点引用为父节点。

### 4.2 SceneSettings

SceneSettings 定义场景级配置。

建议包括：

- width
- height
- coordinateSystem
- background
- viewport
- timeRange
- colorSpace
- metadata

场景设置不应直接包含 Renderer 私有配置。

Renderer 的具体配置由 Runtime 和 Renderer Configuration 管理。

### 4.3 SceneMetadata

SceneMetadata 保存描述性信息：

- title
- description
- author
- tags
- category
- customMetadata

元数据不参与场景语义计算，除非某个明确声明的扩展将其纳入计算输入。

## 5. SceneNode 节点模型

### 5.1 节点定义

SceneNode 是场景图中的基本结构单元。

节点用于组织几何对象、语义组件、空间变换和子节点。

核心字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | 稳定节点标识 |
| type | SceneNodeType | 节点类型 |
| name | string | 可选名称 |
| parentId | string \| null | 父节点 |
| childIds | string[] | 子节点 |
| transform | SceneTransform | 空间变换 |
| components | SceneComponent[] | 语义组件 |
| visible | boolean | 可见性 |
| opacity | number | 节点整体透明度 |
| renderOrder | number | 同层排序提示 |
| metadata | Record | 扩展元数据 |

### 5.2 节点类型

基础节点类型建议包括：

- Root
- Group
- Geometry
- Instance
- Reference
- Effect

节点类型用于表达场景结构，不应与具体图形格式绑定。

### 5.3 Root Node

Root Node 是场景图的唯一根节点。

约束：

1. 每个 Scene 只能有一个 Root Node。
2. Root Node 不允许拥有父节点。
3. Root Node 可以拥有任意数量的子节点。
4. Root Node 的删除必须通过 Scene 销毁或重建操作完成。

### 5.4 Group Node

Group Node 用于组织多个子节点。

Group Node 可以具有：

- Transform
- Visibility
- Opacity
- Metadata
- Child Nodes

Group Node 不要求自身包含 Geometry。

### 5.5 Geometry Node

Geometry Node 用于关联 Geometry Layer 的几何结果。

它通过语义组件引用 GeometryResult，而不是直接复制 Geometry Generator 的实现。

### 5.6 Instance Node

Instance Node 表示对已有节点或可复用场景对象的实例化引用。

实例应支持：

- Source Reference
- Transform Override
- Visibility Override
- Material Override
- Parameter Override

实例化不得导致共享定义被意外修改。

### 5.7 Reference Node

Reference Node 用于引用外部场景或其他可复用场景片段。

必须具有：

- 引用目标
- 引用版本或版本策略
- 解析状态
- 依赖信息
- 循环引用检测

### 5.8 Effect Node

Effect Node 表示场景中的视觉效果作用范围。

Effect Node 可以引用 Material Effect 或其他扩展效果定义。

效果节点不得直接承担 Renderer 的底层执行职责。

## 6. Scene Graph 场景图结构

### 6.1 图模型

SceneGraph 是以 SceneNode 为顶点、父子关系为主要边的有向图。

\[
G=(V,E)
\]

其中：

- \(V\) 表示场景节点集合。
- \(E\) 表示节点之间的结构关系。

基础场景层级采用有根树结构。

节点之间额外的语义引用和资源引用属于独立关系，不应混入父子层级边。

### 6.2 基础约束

SceneGraph 必须满足：

1. 只有一个根节点。
2. 每个非根节点最多具有一个父节点。
3. 不允许父子关系形成环。
4. 所有节点 ID 唯一。
5. 所有父节点和子节点引用有效。
6. 节点不能同时属于两个不同父节点。
7. 删除节点时必须明确处理其子节点。

### 6.3 父子关系

建议采用双向索引：

- parentId
- childIds

但必须明确一个字段是权威数据源，另一个字段可以作为派生索引。

推荐由场景事务统一维护两者一致性，禁止业务模块分别修改造成关系分裂。

### 6.4 节点遍历

SceneGraph 应支持：

- Depth First Traversal
- Breadth First Traversal
- Parent Traversal
- Children Traversal
- Subtree Traversal
- Node Lookup

遍历 API 不得依赖 Renderer。

### 6.5 节点身份

节点 ID 在其生命周期内必须稳定。

更新节点属性不应改变节点 ID。

节点删除后重新创建应视为新节点，即使其名称相同。

## 7. SceneComponent 语义组件体系

### 7.1 设计原则

SceneComponent 是语义层结果进入 Scene 的标准承载结构。

节点不应通过不断增加专用字段来容纳所有未来能力。

建议采用组件化结构，使场景节点能够组合不同语义能力。

### 7.2 基础组件类型

| 组件 | 来源 | 职责 |
|---|---|---|
| GeometryComponent | Geometry | 几何结果引用 |
| PatternComponent | Pattern | 图案结构引用 |
| LayoutComponent | Layout | 布局结果引用 |
| MotionComponent | Motion | 动画定义引用 |
| ColorComponent | Color | 色彩结果引用 |
| MaterialComponent | Material | 材质实例引用 |
| TransformComponent | Scene | 空间变换 |
| VisibilityComponent | Scene | 可见性 |
| MetadataComponent | Scene | 元数据 |

### 7.3 GeometryComponent

负责引用 GeometryResult。

建议字段：

- geometryResultId
- geometryVersion
- geometryType
- localBounds
- resourceReference

GeometryComponent 不负责生成几何。

### 7.4 PatternComponent

负责关联 PatternResult。

可以表达：

- Pattern Definition Reference
- Pattern Instance Reference
- Pattern Element Mapping
- Pattern Version

PatternComponent 不应重新生成 Pattern 结构。

### 7.5 LayoutComponent

负责关联 LayoutResult。

可以表达：

- layoutResultId
- layoutVersion
- layoutItemId
- resolvedPosition
- resolvedSize

LayoutComponent 不负责重新执行布局算法。

### 7.6 MotionComponent

负责关联 Motion 定义和运行时状态。

可以表达：

- motionDefinitionId
- timelineReference
- playbackStateReference
- animatedProperties

Motion 的时间求值由 Motion Layer 和 Runtime 负责。

### 7.7 ColorComponent

负责关联颜色语义结果。

可以表达：

- colorDefinitionId
- colorInstanceId
- colorResultId
- colorVersion

ColorComponent 不负责重新生成调色板。

### 7.8 MaterialComponent

负责关联材质实例。

可以表达：

- materialInstanceId
- materialDefinitionId
- materialVersion
- parameterOverrides

MaterialComponent 不负责执行 Shader 或 Renderer 绘制。

## 8. SceneTransform 空间变换模型

### 8.1 变换语义

SceneTransform 定义节点相对于父节点的局部空间变换。

建议包含：

- position
- rotation
- scale
- pivot
- matrix

基础二维引擎采用二维变换语义。

### 8.2 局部与世界变换

每个节点具有 Local Transform。

世界变换由节点自身局部变换与祖先节点变换组合得到。

对于二维齐次坐标：

\[
p_{world}
=
M_{parent}
M_{local}
p_{local}
\]

根节点的父级变换视为单位矩阵。

### 8.3 变换顺序

必须统一矩阵组合约定。

不能在 Geometry、Layout、Scene 和 Renderer 中分别采用不同的矩阵乘法顺序。

### 8.4 变换缓存

世界变换可以缓存。

当节点局部变换发生变化时：

1. 标记当前节点世界变换失效。
2. 标记其所有后代世界变换失效。
3. 重新计算受影响节点。
4. 保留不相关子树缓存。

### 8.5 变换边界

Layout 可以提供初始位置和尺寸。

Scene Transform 负责场景中的层级变换。

Renderer 只消费最终变换结果，不负责反向修改场景结构。

## 9. 可见性、透明度与绘制顺序

### 9.1 可见性

节点可见性应当支持继承。

如果祖先节点不可见，默认情况下其后代节点也不可见。

扩展系统可以声明特殊可见性策略，但不得改变基础语义。

### 9.2 透明度

节点 Opacity 与 Material Opacity 应具有明确的合成规则。

建议：

\[
\alpha_{final}
=
\alpha_{node}
\times
\alpha_{material}
\times
\alpha_{color}
\]

所有因子均处于 \([0,1]\) 范围。

如果节点组存在离屏合成需求，应在 Render Graph 中明确表达，不能将其隐含为普通节点属性。

### 9.3 绘制顺序

绘制顺序应由场景结构遍历顺序和显式排序规则共同决定。

建议优先级：

1. 父子层级。
2. 同一父节点下的 renderOrder。
3. 稳定节点 ID 作为确定性平局处理条件。

Render Order 不得直接改变 Scene Graph 的父子关系。

## 10. 六层语义体系集成

### 10.1 集成目标

六层语义体系与 Scene Model 的关系应保持清晰：

```text
Geometry Layer ─┐
Pattern Layer ──┤
Layout Layer ───┤
Motion Layer ───┼──> Scene Model
Color Layer ────┤
Material Layer ─┘
                       │
                       ▼
                   Render Graph
                       │
                       ▼
                    Renderer
```

### 10.2 语义结果引用

Scene 应引用语义层生成的结果，而不是复制生成器或算法实现。

每个结果引用必须包含：

- Result ID
- Version
- Source Definition
- Dependency Information

### 10.3 结果版本

语义结果变化时，应产生新的结果版本。

Scene 应能够识别旧版本与新版本之间的变化。

### 10.4 依赖关系

建议依赖关系：

```text
GeometryResult
      │
      ▼
PatternResult
      │
      ▼
LayoutResult

MotionResult ───────┐
ColorResult ────────┼──> SceneNode
MaterialResult ─────┘
```

这只是常见的依赖示意，不意味着六层之间必须形成固定线性执行顺序。

实际执行依赖由 GAQ-01 Semantic Pipeline 和各层 Contract 决定。

### 10.5 禁止事项

Scene Model 不得：

- 重新执行 Geometry Generator。
- 重新执行 Pattern Generator。
- 重新执行 Layout Solver。
- 重新执行 Color Generator。
- 重新解析 Material Definition。
- 接管 Motion Timeline 调度。

Scene 可以请求上游语义层更新结果，但不能取代其职责。

## 11. Scene Snapshot 与版本管理

### 11.1 SceneSnapshot

SceneSnapshot 表示某一确定时刻的完整场景状态。

建议包含：

- sceneId
- sceneVersion
- rootNodeId
- nodes
- semanticReferences
- dependencies
- settings
- snapshotHash
- createdAt

### 11.2 不可变性

已发布的 SceneSnapshot 必须不可变。

更新场景时产生新的 Snapshot。

禁止通过外部引用直接修改已发布快照内部数据。

### 11.3 Snapshot Hash

Snapshot Hash 用于识别场景状态。

计算输入应包含：

- 节点结构
- 节点属性
- 语义引用版本
- 场景设置
- 影响视觉结果的扩展配置

不影响视觉结果的描述性元数据可以选择排除，但必须有统一规则。

### 11.4 版本递增

场景发生有效变更时，SceneVersion 必须递增。

无实际变化的更新不应产生无意义的新版本。

### 11.5 快照用途

SceneSnapshot 可用于：

- Render Graph 构建。
- 场景序列化。
- Worker 任务输入。
- 历史状态恢复。
- 视觉回归测试。
- 确定性渲染。
- 调试和诊断。

## 12. Scene Transaction 场景事务

### 12.1 设计目标

场景更新必须具有事务边界。

事务提交之前，外部消费者只能看到旧场景状态。

事务提交之后，消费者看到完整的新场景状态。

### 12.2 基础操作

建议支持：

- createNode
- updateNode
- removeNode
- appendChild
- removeChild
- moveNode
- updateTransform
- updateComponent
- bindMaterial
- bindGeometry
- updateVisibility

### 12.3 事务过程

```text
Begin Transaction
       │
       ▼
Collect Operations
       │
       ▼
Validate Changes
       │
       ▼
Resolve References
       │
       ▼
Check Graph Constraints
       │
       ▼
Build New Snapshot
       │
       ▼
Commit
       │
       ▼
Publish ChangeSet
```

验证失败时不得部分提交。

### 12.4 并发更新

多个更新事务可能同时针对同一 Scene 执行。

必须定义冲突检测策略。

建议采用基于 SceneVersion 的乐观并发控制：

- 事务开始时记录 baseVersion。
- 提交时检查当前版本。
- 版本不匹配时执行冲突处理。
- 默认拒绝冲突提交，由调用者重新读取并应用更新。

## 13. SceneChangeSet 与增量更新

### 13.1 变化集合

SceneChangeSet 描述两个 SceneSnapshot 之间的差异。

建议包含：

- baseVersion
- targetVersion
- addedNodes
- removedNodes
- updatedNodes
- changedComponents
- changedTransforms
- changedDependencies
- invalidationScopes

### 13.2 变化分类

变化应分类为：

| 类型 | 示例 |
|---|---|
| Structural | 节点增加或删除 |
| Transform | 节点位置、旋转、缩放变化 |
| Semantic | Geometry、Color、Material 结果变化 |
| Visibility | 可见性变化 |
| Ordering | 绘制顺序变化 |
| Resource | 资源引用变化 |
| Settings | 场景级设置变化 |

### 13.3 失效范围

变化必须映射到对应失效范围。

例如：

- Transform 更新：当前节点及后代世界变换。
- Material 更新：受影响节点的材质解析和渲染资源。
- Geometry 更新：对应几何结果及相关边界。
- Visibility 更新：相关节点的可见性和绘制计划。
- 节点删除：节点及其拥有资源的引用关系。

### 13.4 增量原则

SceneChangeSet 应成为后续 Render Graph 增量更新的重要输入。

Scene Model 只提供变化事实，不直接决定具体 Renderer 的重绘策略。

## 14. Scene Dependency 依赖管理

### 14.1 依赖类型

SceneDependency 应支持：

- Semantic Result
- Material Definition
- Texture Resource
- External Asset
- Nested Scene
- Extension Resource

### 14.2 依赖信息

每个依赖应包含：

- dependencyId
- dependencyType
- version
- required
- resolutionStatus
- source

### 14.3 依赖解析

依赖解析应由独立的 Resolver 负责。

Scene Model 不应直接访问网络、文件系统或 GPU 资源。

### 14.4 缺失依赖

缺失依赖必须产生明确诊断。

对于非关键依赖，可以使用声明式 fallback。

对于关键依赖，应拒绝提交或拒绝生成可执行快照。

## 15. 序列化与反序列化

### 15.1 序列化目标

Scene 必须支持可预测的序列化格式。

序列化结果应支持：

- 持久化。
- 版本迁移。
- Worker 消息传输。
- 场景复制。
- 调试与测试。

### 15.2 格式原则

序列化格式应包含：

- schemaVersion
- scene
- nodes
- semanticReferences
- dependencies
- metadata

不应序列化：

- Canvas Context。
- WebGL Context。
- GPU Device。
- GPU Buffer 实例。
- Renderer 私有运行状态。
- JavaScript 函数或闭包。

### 15.3 反序列化验证

反序列化必须执行：

1. Schema Validation。
2. ID 唯一性验证。
3. 图结构验证。
4. 引用完整性验证。
5. 版本兼容性验证。
6. 资源依赖验证。

### 15.4 迁移机制

旧版本场景应通过显式迁移器升级。

不得通过不透明的隐式字段猜测完成版本转换。

## 16. 公共 API 与 TypeScript 契约

以下接口定义目标领域契约，具体实现应与现有代码结构协调。

```ts
export type SceneNodeType =
  | "root"
  | "group"
  | "geometry"
  | "instance"
  | "reference"
  | "effect";

export interface Scene {
  id: string;
  name: string;
  version: number;
  rootNodeId: string;
  settings: SceneSettings;
  metadata?: SceneMetadata;
}

export interface SceneNode {
  id: string;
  type: SceneNodeType;
  name?: string;
  parentId: string | null;
  childIds: string[];
  transform: SceneTransform;
  components: SceneComponent[];
  visible: boolean;
  opacity: number;
  renderOrder: number;
}

export interface SceneTransform {
  position: [number, number];
  rotation: number;
  scale: [number, number];
  pivot: [number, number];
}

export interface SceneComponent {
  id: string;
  type: string;
  version: string;
  data: Record<string, unknown>;
}

export interface SceneSnapshot {
  sceneId: string;
  sceneVersion: number;
  rootNodeId: string;
  nodes: ReadonlyMap<string, SceneNode>;
  dependencies: SceneDependency[];
  snapshotHash: string;
}

export interface SceneChangeSet {
  baseVersion: number;
  targetVersion: number;
  addedNodes: string[];
  removedNodes: string[];
  updatedNodes: string[];
  changedComponents: string[];
  invalidationScopes: string[];
}

export interface SceneTransaction {
  createNode(node: SceneNode): void;
  updateNode(
    nodeId: string,
    patch: Partial<SceneNode>
  ): void;
  removeNode(nodeId: string): void;
  appendChild(parentId: string, childId: string): void;
  moveNode(nodeId: string, parentId: string): void;
  commit(): Promise<SceneSnapshot>;
  rollback(): void;
}
```

### 16.1 API 设计约束

1. SceneSnapshot 对外不可变。
2. SceneTransaction 是场景修改的受控入口。
3. SceneNode ID 必须稳定。
4. SceneComponent 必须支持版本化。
5. 场景变更必须产生 ChangeSet。
6. Scene API 不得暴露 Renderer 私有状态。
7. 所有事务提交必须经过一致性验证。

## 17. 测试规范

### 17.1 领域模型测试

验证 Scene、SceneNode、SceneComponent 的合法性。

### 17.2 SceneGraph 测试

验证：

- 单根节点。
- 父子关系。
- 环检测。
- 节点 ID 唯一性。
- 子树遍历。
- 节点移动。
- 子树删除。

### 17.3 Transform 测试

验证：

- Local Transform。
- World Transform。
- 祖先变换传播。
- 变换缓存。
- 局部更新失效范围。

### 17.4 Component 集成测试

验证六层语义结果的引用、版本和失效传播。

### 17.5 Transaction 测试

验证：

- 正常提交。
- 验证失败回滚。
- 并发冲突。
- 版本检查。
- 原子性。
- ChangeSet 正确性。

### 17.6 Snapshot 测试

验证：

- 快照不可变性。
- Snapshot Hash。
- 相同输入的确定性。
- 快照序列化。
- 反序列化。
- 版本迁移。

### 17.7 性能测试

至少覆盖：

- 1,000 个节点。
- 10,000 个节点。
- 深层嵌套场景。
- 高频局部变换。
- 大规模节点增删。
- 大量共享材质引用。

测试应记录场景构建、事务提交、快照生成、变化检测及遍历耗时。

## 18. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| SCN-001 | Scene 根领域模型建立 | P0 |
| SCN-002 | SceneNode 稳定身份 | P0 |
| SCN-003 | SceneGraph 基础树约束 | P0 |
| SCN-004 | 节点父子关系验证 | P0 |
| SCN-005 | 六层语义组件集成 | P0 |
| SCN-006 | Local/World Transform | P0 |
| SCN-007 | 可见性和透明度语义 | P0 |
| SCN-008 | SceneSnapshot 不可变 | P0 |
| SCN-009 | SceneVersion 版本管理 | P0 |
| SCN-010 | SceneTransaction 原子提交 | P0 |
| SCN-011 | SceneChangeSet 变化检测 | P1 |
| SCN-012 | SceneDependency 依赖管理 | P1 |
| SCN-013 | 场景序列化与反序列化 | P1 |
| SCN-014 | Scene Snapshot 确定性 | P1 |
| SCN-015 | 增量失效范围识别 | P1 |
| SCN-016 | Renderer 无关性 | P0 |
| SCN-017 | 大规模场景性能测试 | P1 |

## 19. 分阶段实施建议

### Phase 1：Scene Domain Model

建立：

- Scene
- SceneNode
- SceneGraph
- SceneComponent
- SceneTransform

完成基础图结构和领域验证。

### Phase 2：六层语义集成

建立：

- GeometryComponent
- PatternComponent
- LayoutComponent
- MotionComponent
- ColorComponent
- MaterialComponent

完成语义结果引用和版本管理。

### Phase 3：Snapshot 与 Transaction

建立：

- SceneSnapshot
- SceneVersion
- SceneTransaction
- SceneChangeSet

完成不可变快照和原子更新。

### Phase 4：依赖与序列化

建立：

- SceneDependency
- Resource Reference
- Serializer
- Deserializer
- Migration

完成场景持久化和跨执行环境传输。

### Phase 5：增量与性能治理

建立：

- Change Detection
- Invalidation Propagation
- Transform Cache
- Snapshot Diff
- Large Scene Tests

完成大规模场景的增量管理能力。

## 20. 禁止事项

以下设计不符合本规范：

1. 将 Scene 定义为 Canvas 绘制命令数组。
2. 将 SceneGraph 与 Render Graph 混为一体。
3. 允许场景图出现非法循环。
4. 使用数组下标作为长期节点身份。
5. 允许业务模块绕过 SceneTransaction 修改已发布场景。
6. 将 Renderer 私有对象放入 SceneSnapshot。
7. 将六层生成器直接放入 SceneNode。
8. 让 Scene Model 承担网络资源加载。
9. 将所有语义结果复制到 Scene 中造成多份权威数据。
10. 场景局部变化时无条件重建全部场景。
11. 让 Renderer 直接修改 SceneNode。
12. 将 Scene 的层级排序与 GPU Pass 执行顺序等同。

## 21. 与后续规范的关系

GAQ-03-01 建立 Scene Model 的领域基础。

后续规范应进一步细化：

| 规范编号 | 规范名称 | 重点 |
|---|---|---|
| GAQ-03-02 | Scene Graph 关系模型与节点组织规范 | 节点关系、遍历、实例化和引用 |
| GAQ-03-03 | Scene Snapshot、版本与事务更新规范 | 快照、版本、事务、冲突 |
| GAQ-03-04 | Scene Transform 与空间计算规范 | 坐标系、矩阵、边界与空间查询 |
| GAQ-03-05 | Scene ChangeSet 与增量失效规范 | 变化检测、依赖传播、局部更新 |
| GAQ-03-06 | Render Graph 架构与执行模型规范 | 渲染图、Pass、资源依赖、执行计划 |

GAQ-03 后续文档必须继承本规范的核心原则：

- Scene 是领域模型。
- SceneGraph 是场景结构。
- SceneSnapshot 是不可变状态。
- Render Graph 是渲染执行计划。
- Renderer 是具体执行后端。

---

## 22. 规范冻结建议

建议冻结以下架构决策：

1. Scene Model 作为六层语义体系与渲染体系之间的统一领域模型。
2. Scene 采用单根场景图结构。
3. SceneNode 作为场景基本组织单元。
4. SceneComponent 承载六层语义结果引用。
5. SceneTransform 采用局部变换与世界变换分离模型。
6. SceneSnapshot 采用不可变版本化模型。
7. SceneTransaction 作为场景更新的受控入口。
8. SceneChangeSet 作为增量更新的标准变化描述。
9. SceneDependency 独立管理语义结果和资源依赖。
10. Scene Model 不直接依赖 Renderer。
11. SceneGraph 与 Render Graph 严格分离。
12. 场景序列化不得包含 Renderer 私有运行时对象。

**当前状态：Proposed，待评审冻结。**

---

**文档结束**

