

# GAQ-03-02：Scene Graph 关系模型与节点组织规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-02 |
| 规范名称 | Scene Graph 关系模型与节点组织规范 |
| 所属系列 | GAQ-03 场景模型与渲染图 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-00-01、GAQ-03-01 |
| 关联规范 | GAQ-02 系列、GAQ-03-03、GAQ-03-04、GAQ-03-05、GAQ-03-06 |

---

## 1. 规范目标

本规范定义 Scene Graph 的关系模型、节点组织方式、层级管理、节点引用、实例化、遍历、查询、结构变更及一致性验证规则。

GAQ-03-01 已经确立 Scene 和 SceneNode 的基本领域模型。本规范进一步明确场景节点如何形成结构，以及节点之间如何建立和维护关系。

本规范重点解决：

1. 建立统一的场景节点关系本体。
2. 明确父子层级与非层级引用之间的区别。
3. 定义节点创建、移动、复制、实例化和删除规则。
4. 建立场景子树和节点分组机制。
5. 定义场景图遍历、查询和索引能力。
6. 建立节点身份、引用完整性及循环检测机制。
7. 明确共享定义与场景实例的关系。
8. 为场景变更、增量计算和 Render Graph 构建提供稳定结构。

本规范只管理场景结构及其关系，不负责场景快照事务、空间计算和渲染执行的完整实现。

## 2. 核心设计原则

### 2.1 层级结构与语义引用分离

场景节点的父子关系用于表达结构和继承关系。

节点之间的引用关系用于表达共享、依赖、实例化和外部关联。

两种关系必须采用独立的数据结构和验证规则。

### 2.2 单一父节点

基础 Scene Graph 采用有根树结构。

每个非根节点最多拥有一个直接父节点。

需要多处复用的对象应通过 Instance 或 Reference 实现，不得通过多个父节点破坏树结构。

### 2.3 稳定身份

节点 ID 在节点生命周期内保持稳定。

节点移动、属性修改和重新排序不应改变节点身份。

### 2.4 显式结构操作

所有节点结构变化必须通过 Scene Graph 提供的受控操作完成。

禁止外部模块直接修改 parentId、childIds 或内部索引。

### 2.5 可验证性

任何结构变更都必须满足：

- 节点身份唯一。
- 父子关系一致。
- 根节点唯一。
- 不存在非法循环。
- 所有引用目标有效，或具有明确的未解析状态。
- 节点类型与关系类型兼容。

### 2.6 确定性

相同场景结构和相同遍历策略应产生确定的遍历结果。

不能依赖 JavaScript 对象属性枚举等隐式顺序决定场景结构。

## 3. Scene Graph 领域本体

### 3.1 Scene Graph 定义

Scene Graph 是由场景节点及其结构关系组成的有根图结构。

基础层级模型：

\[
G=(V,E_h)
\]

其中：

- \(V\)：SceneNode 集合。
- \(E_h\)：父子层级关系集合。

基础约束：

\[
\forall v \in V,\quad parentCount(v)\leq 1
\]

且：

\[
|Root(G)|=1
\]

Scene Graph 的层级关系构成一棵有根树。

### 3.2 关系分类

Scene Graph 应区分以下关系：

| 关系类型 | 说明 | 是否构成父子层级 |
|---|---|---|
| Parent-Child | 父节点与子节点 | 是 |
| Instance Reference | 实例到源对象的引用 | 否 |
| External Reference | 对外部对象的引用 | 否 |
| Resource Reference | 节点到资源的引用 | 否 |
| Semantic Reference | 节点到语义结果的引用 | 否 |
| Dependency Reference | 节点或组件之间的依赖 | 否 |

只有 Parent-Child 关系参与基础场景树遍历。

### 3.3 关系模型

```text
Scene
  │
  ▼
SceneGraph
  │
  ├── Hierarchy Relations
  │     ├── Root
  │     ├── Group
  │     └── Geometry
  │
  ├── Instance Relations
  │     └── Source Reference
  │
  ├── External References
  │
  └── Dependency Relations
```

不同关系应拥有独立的身份、类型、验证规则和生命周期。

## 4. 节点类型与组织规则

### 4.1 基础节点类型

| 类型 | 职责 | 是否允许子节点 |
|---|---|---|
| Root | 场景唯一根节点 | 是 |
| Group | 组织子节点 | 是 |
| Geometry | 表示几何对象 | 默认否 |
| Instance | 表示对象实例 | 依实现定义 |
| Reference | 引用外部对象 | 依实现定义 |
| Effect | 表达效果作用范围 | 依实现定义 |

节点类型必须具有明确的结构能力声明。

不能仅通过节点名称推断节点能力。

### 4.2 Root Node

Root Node 是场景结构的唯一入口。

约束：

1. 每个 Scene 必须拥有一个 Root Node。
2. Root Node 不允许设置 parentId。
3. Root Node 不允许被移动到其他节点之下。
4. Root Node 不允许通过普通 removeNode 删除。
5. Root Node 可以包含多个 Group 或其他合法节点。

### 4.3 Group Node

Group Node 是基础组织节点。

支持：

- 子节点管理。
- 局部变换。
- 可见性继承。
- 透明度继承。
- 局部排序。
- 元数据。
- 组件组合。

Group Node 不应强制要求关联 GeometryResult。

### 4.4 Geometry Node

Geometry Node 代表场景中的几何对象。

它可以引用：

- GeometryResult
- PatternResult
- LayoutResult
- ColorResult
- MaterialResult

但不得将这些语义结果的生成逻辑嵌入 Geometry Node。

### 4.5 Instance Node

Instance Node 用于复用已有场景对象或可复用场景定义。

实例拥有自己的节点身份和局部覆盖参数。

实例不得直接修改源对象。

### 4.6 Reference Node

Reference Node 用于关联外部场景或其他可复用对象。

必须明确引用目标、版本策略及解析状态。

## 5. 节点身份与唯一性

### 5.1 Node ID

Node ID 是节点在所属场景中的稳定身份。

建议采用不依赖数组位置的 ID 生成机制。

Node ID 不应编码：

- 当前父节点 ID。
- 当前数组下标。
- 当前绘制顺序。
- 当前 Renderer 类型。

### 5.2 ID 唯一性

同一 SceneGraph 内不得存在重复 Node ID。

不同 Scene 之间允许存在相同 ID，但跨场景引用必须包含 Scene 标识。

### 5.3 身份生命周期

节点创建时分配身份。

节点移动、改名、变换和组件更新不改变身份。

节点删除后，该身份进入已删除状态，不应在同一场景版本历史中被重新用于另一个节点。

### 5.4 外部引用

外部引用建议采用组合身份：

```ts
export interface NodeReference {
  sceneId: string;
  nodeId: string;
  version?: number;
}
```

跨场景引用不得只保存 nodeId。

## 6. 父子层级关系

### 6.1 数据模型

每个节点具有：

- parentId
- childIds

两者共同表达节点层级关系。

实现时必须指定权威关系索引。

建议将 SceneGraph 内部的节点关系索引作为权威来源，parentId 和 childIds 作为可验证的节点关系视图。

### 6.2 一致性要求

对于任意父节点 P 和子节点 C：

\[
C.parentId=P.id
\]

当且仅当：

\[
C.id\in P.childIds
\]

两个方向的关系必须保持一致。

### 6.3 子节点顺序

childIds 的顺序具有确定性。

它用于表达同一父节点下的基础结构顺序。

如果存在 renderOrder，则应将其视为额外排序属性，不应直接改变 childIds 的原始结构顺序。

### 6.4 节点深度

Root Node 深度为 0。

子节点深度：

\[
depth(child)=depth(parent)+1
\]

节点深度可以缓存，但父节点变化时必须更新整个受影响子树。

### 6.5 节点路径

节点路径用于表达从根节点到目标节点的层级序列。

示例：

```text
root
 └── group-a
      └── group-b
           └── geometry-c
```

对应路径：

```text
/root/group-a/group-b/geometry-c
```

路径仅用于查询和诊断，不作为节点稳定身份。

## 7. 节点创建与插入

### 7.1 创建操作

创建节点时必须提供：

- Node ID
- Node Type
- Initial Properties
- Parent Node 或 Root Placement

### 7.2 插入操作

插入节点必须验证：

1. 父节点存在。
2. 父节点允许拥有子节点。
3. 子节点尚未属于其他父节点。
4. 不会产生结构循环。
5. Node ID 不冲突。
6. 节点组件满足节点类型约束。

### 7.3 插入位置

建议支持：

- Append
- Prepend
- Insert Before
- Insert After
- Insert At Index

Insert At Index 仅影响结构顺序，不改变节点身份。

### 7.4 批量插入

批量插入必须作为单个结构事务处理。

任何一个节点验证失败时，不得产生部分可见的结构结果。

## 8. 节点移动与重新组织

### 8.1 Move Node

节点移动用于改变其父节点或同级顺序。

必须保证：

- 目标父节点存在。
- 目标父节点允许拥有子节点。
- 目标父节点不是当前节点或其后代。
- 节点身份保持不变。
- 父子关系双向一致。

### 8.2 移动时的变换策略

节点移动到新父节点时，必须明确选择变换策略：

| 策略 | 行为 |
|---|---|
| Preserve Local | 保留局部变换 |
| Preserve World | 保留世界变换并重新计算局部变换 |
| Reset Local | 重置局部变换 |

默认建议采用 Preserve Local。

如果需要保持视觉位置不变，应显式选择 Preserve World。

### 8.3 同级重排

同级节点重排不应被视为节点重新创建。

应只更新结构顺序或显式排序字段。

### 8.4 批量移动

批量移动必须检测：

- 移动目标冲突。
- 父子关系冲突。
- 循环风险。
- 顺序不确定性。
- 变换策略不一致。

## 9. 节点删除与子树处理

### 9.1 删除策略

删除节点时必须指定子节点处理策略。

建议支持：

- Cascade Delete
- Reparent Children
- Reject If Has Children

### 9.2 Cascade Delete

删除目标节点及其全部后代。

必须同步清理：

- 层级关系。
- 实例引用索引。
- 外部引用索引。
- 依赖关系。
- 节点相关组件关联。

共享资源不能仅因一个节点删除就直接销毁，必须遵循独立资源所有权规则。

### 9.3 Reparent Children

删除父节点，将其子节点移动到指定父节点。

必须明确变换策略及子节点插入顺序。

### 9.4 Reject If Has Children

如果节点存在子节点，则拒绝删除。

适用于不允许隐式修改结构的严格场景。

### 9.5 根节点删除

Root Node 不允许通过普通节点删除操作删除。

场景整体销毁由 Scene 生命周期管理。

## 10. Group 与子树组织

### 10.1 Group 设计目标

Group 用于组织具有共同结构或变换关系的节点。

常见用途：

- 几何图形分组。
- 图案元素分组。
- 场景区域分组。
- 动画对象分组。
- 材质覆盖分组。
- 视觉层级组织。

### 10.2 Group 不应成为语义容器的替代品

Group 表达结构组织，不代表业务语义本身。

例如：

- Pattern 应由 Pattern Layer 描述。
- Layout 应由 Layout Layer 描述。
- Material 应由 Material Layer 描述。

Group 可以引用这些结果，但不应重新实现对应领域模型。

### 10.3 Subtree

Subtree 是指定节点及其所有后代组成的结构范围。

必须支持：

- 获取子树节点。
- 子树遍历。
- 子树复制。
- 子树移动。
- 子树删除。
- 子树序列化。

### 10.4 子树边界

子树操作必须明确处理指向子树外部的引用。

建议提供：

- Preserve External References
- Clone Referenced Definitions
- Reject External References

默认采用 Preserve External References，并在目标对象缺失时产生诊断。

## 11. Instance 与共享对象模型

### 11.1 设计目标

Instance 用于在多个位置复用同一个对象定义，避免复制大量相同结构和资源。

### 11.2 Source Definition

可实例化对象应具有独立的源定义。

源定义可以是：

- SceneNode Definition
- Scene Fragment
- Reusable Scene Asset

源定义与场景节点实例必须分离。

### 11.3 Instance Model

建议模型：

```ts
export interface SceneInstance {
  instanceId: string;
  source: NodeReference;
  transformOverride?: SceneTransform;
  componentOverrides?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}
```

### 11.4 实例覆盖

实例可以覆盖：

- Transform
- Visibility
- Opacity
- Material Parameters
- Color Assignment
- Geometry Parameters

覆盖必须遵循明确的优先级。

### 11.5 覆盖优先级

建议采用：

\[
EffectiveValue=
InstanceOverride
>
SourceDefinition
>
DefaultValue
\]

该规则必须适用于所有支持覆盖的属性。

### 11.6 实例嵌套

实例可以引用包含其他实例的定义。

但必须防止：

- 直接循环引用。
- 间接循环引用。
- 无限递归展开。
- 无限制的实例膨胀。

### 11.7 实例展开

实例可以采用逻辑引用或展开视图。

默认建议保留实例引用，在 Render Graph 构建阶段按需解析，不提前复制完整场景节点树。

## 12. Reference 与外部场景引用

### 12.1 引用模型

Reference 表示对其他场景、节点或资源的关联。

引用必须具有明确目标类型。

### 12.2 版本策略

建议支持：

- Exact Version
- Latest Compatible
- Pinned Revision

默认建议 Exact Version，确保场景结果可复现。

### 12.3 解析状态

引用状态包括：

- Unresolved
- Resolving
- Resolved
- Failed
- Stale

状态变化应产生诊断事件。

### 12.4 循环引用

跨场景引用也必须进行循环检测。

引用循环不得通过无限递归解析。

### 12.5 外部引用失败

外部目标不存在时：

- 必需引用：拒绝生成有效场景快照。
- 可选引用：应用显式 fallback 或保留占位状态。

不得静默替换为其他对象。

## 13. SceneGraph 遍历模型

### 13.1 遍历能力

基础 API 应支持：

- Preorder DFS
- Postorder DFS
- Breadth First
- Parent Chain
- Children
- Ancestors
- Descendants
- Subtree

### 13.2 遍历策略

遍历 API 应支持：

- includeSelf
- maxDepth
- nodeTypeFilter
- visibilityFilter
- predicate
- traversalOrder

过滤条件不得改变原始场景结构。

### 13.3 确定性顺序

同一 SceneSnapshot、同一遍历策略必须产生相同结果。

默认遍历顺序遵循 childIds 的顺序。

### 13.4 遍历取消

对于大型场景或异步查询，应支持取消机制。

长时间运行的遍历不得阻塞 Runtime 的关键调度。

## 14. SceneGraph 查询与索引

### 14.1 查询能力

建议支持：

- getNode
- getParent
- getChildren
- getAncestors
- getDescendants
- getSiblings
- getPath
- getDepth
- findNodes
- findByType

### 14.2 基础索引

建议维护：

| 索引 | 用途 |
|---|---|
| Node Index | Node ID 查询 |
| Parent Index | 父节点查询 |
| Children Index | 子节点查询 |
| Type Index | 按节点类型查询 |
| Reference Index | 引用目标查询 |
| Dependency Index | 依赖关系查询 |

### 14.3 索引一致性

索引必须由 SceneGraph 统一维护。

不得由外部模块直接修改索引内容。

### 14.4 索引重建

系统应支持从 SceneSnapshot 重建全部派生索引。

索引重建结果必须与增量维护结果一致。

## 15. SceneGraph 结构验证

### 15.1 验证项目

结构验证至少包括：

- 根节点唯一性。
- 节点 ID 唯一性。
- 父子关系一致性。
- 节点类型约束。
- 无非法环。
- 引用目标有效性。
- 实例来源有效性。
- 引用循环检测。
- 子节点顺序有效性。

### 15.2 验证级别

建议提供：

| 级别 | 说明 |
|---|---|
| Basic | 基本节点和父子关系检查 |
| Structural | 完整结构约束检查 |
| Reference | 引用和实例检查 |
| Deep | 全场景递归验证 |

### 15.3 验证结果

验证结果应包含：

- valid
- errors
- warnings
- affectedNodeIds
- validationDuration

### 15.4 错误处理

结构验证失败时，相关结构变更必须拒绝提交。

不得将非法结构交给 Renderer 再尝试修复。

## 16. 与 SceneTransaction 的关系

### 16.1 职责边界

SceneGraph 负责场景结构操作和关系验证。

SceneTransaction 负责将一组结构变化作为原子更新提交。

### 16.2 事务操作

SceneTransaction 可以调用：

- createNode
- insertNode
- moveNode
- removeNode
- reorderNode
- cloneSubtree
- createInstance

### 16.3 提交规则

事务提交前必须验证：

1. 结构合法。
2. 节点身份唯一。
3. 所有必需引用有效。
4. 实例关系无循环。
5. 索引可以一致更新。

### 16.4 回滚

失败事务不得留下部分更新的父子关系、引用关系或索引。

## 17. 公共 API 与 TypeScript 契约

以下接口用于定义目标契约。

```ts
export interface SceneGraph {
  readonly rootId: string;
  readonly nodeCount: number;

  getNode(nodeId: string): SceneNode | undefined;

  getParent(nodeId: string): SceneNode | undefined;

  getChildren(nodeId: string): readonly SceneNode[];

  getAncestors(nodeId: string): readonly SceneNode[];

  getDescendants(
    nodeId: string,
    options?: TraversalOptions
  ): Iterable<SceneNode>;

  getPath(nodeId: string): readonly string[];

  getDepth(nodeId: string): number;

  findNodes(
    predicate: (node: SceneNode) => boolean
  ): readonly SceneNode[];

  validate(
    level?: ValidationLevel
  ): SceneGraphValidationResult;
}

export interface TraversalOptions {
  includeSelf?: boolean;
  maxDepth?: number;
  nodeTypes?: SceneNodeType[];
  visibleOnly?: boolean;
  order?: "preorder" | "postorder" | "breadth-first";
}

export type ValidationLevel =
  | "basic"
  | "structural"
  | "reference"
  | "deep";

export interface SceneGraphValidationResult {
  valid: boolean;
  errors: SceneGraphDiagnostic[];
  warnings: SceneGraphDiagnostic[];
  affectedNodeIds: string[];
}

export interface SceneGraphDiagnostic {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
  nodeId?: string;
  relatedNodeIds?: string[];
}
```

### 17.1 API 约束

1. SceneGraph 查询 API 默认只读。
2. 结构变更必须通过事务入口。
3. 遍历 API 不得修改节点。
4. 返回的集合不得允许外部直接修改内部结构。
5. 查询和遍历不得依赖 Renderer。
6. 异步遍历应支持取消。

## 18. 性能与复杂度要求

### 18.1 查询性能

建议达到以下复杂度：

| 操作 | 目标复杂度 |
|---|---|
| Node ID 查询 | O(1) 平均 |
| Parent 查询 | O(1) |
| Children 查询 | O(k) |
| Ancestors 查询 | O(d) |
| Subtree Traversal | O(n) |
| Node Type 查询 | 取决于索引，目标接近 O(k) |
| 全图验证 | O(V+E) |

其中：

- \(V\) 为节点数。
- \(E\) 为层级关系数。
- \(k\) 为返回节点数。
- \(d\) 为节点深度。

### 18.2 大规模场景

至少测试：

- 1,000 节点。
- 10,000 节点。
- 50,000 节点。
- 深层嵌套场景。
- 高度扇出场景。
- 大量 Instance 节点。

### 18.3 性能治理

应重点监控：

- 节点查找耗时。
- 子树遍历耗时。
- 结构验证耗时。
- 索引更新耗时。
- 批量节点插入耗时。
- 实例引用解析耗时。

### 18.4 避免递归栈风险

对于可能具有大量层级的场景，遍历和验证实现应优先考虑显式栈或队列，避免深度递归导致调用栈溢出。

## 19. 测试规范

### 19.1 节点关系测试

验证：

- 创建节点。
- 插入节点。
- 父子关系维护。
- 同级排序。
- 节点移动。
- 节点删除。

### 19.2 结构约束测试

验证：

- 多根节点拒绝。
- 父子循环拒绝。
- 重复 ID 拒绝。
- 非法父节点拒绝。
- 非法节点类型组合拒绝。

### 19.3 子树测试

验证：

- 子树遍历。
- 子树复制。
- 子树移动。
- 级联删除。
- 子节点重新挂载。
- 外部引用保留。

### 19.4 Instance 测试

验证：

- 源定义引用。
- 实例覆盖。
- 多实例隔离。
- 嵌套实例。
- 实例循环检测。
- 源定义版本变化。

### 19.5 Reference 测试

验证：

- 引用解析。
- 版本匹配。
- 外部目标缺失。
- 跨场景引用。
- 循环引用。
- 引用状态变化。

### 19.6 遍历与索引测试

验证：

- DFS。
- BFS。
- Parent Chain。
- Type Index。
- Reference Index。
- 索引重建一致性。
- 确定性遍历。

### 19.7 属性测试

建议使用随机树结构生成测试数据，验证：

- 任意合法移动后结构仍合法。
- 任意非法循环操作均被拒绝。
- 删除操作不会留下悬空父子关系。
- 索引与真实结构保持一致。

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| SGR-001 | SceneGraph 单根树结构 | P0 |
| SGR-002 | 节点身份唯一性 | P0 |
| SGR-003 | 父子关系双向一致 | P0 |
| SGR-004 | 节点创建与插入 | P0 |
| SGR-005 | 节点移动与重排 | P0 |
| SGR-006 | 子树删除策略 | P0 |
| SGR-007 | Group 与 Subtree 支持 | P0 |
| SGR-008 | Instance 引用模型 | P1 |
| SGR-009 | Reference 解析模型 | P1 |
| SGR-010 | 层级循环检测 | P0 |
| SGR-011 | 引用循环检测 | P1 |
| SGR-012 | DFS 与 BFS 遍历 | P0 |
| SGR-013 | 节点查询与索引 | P0 |
| SGR-014 | 结构一致性验证 | P0 |
| SGR-015 | 结构变更事务集成 | P0 |
| SGR-016 | 大规模场景性能测试 | P1 |
| SGR-017 | 索引重建一致性测试 | P1 |

## 21. 分阶段实施建议

### Phase 1：基础 SceneGraph

实现：

- Root Node
- Parent-Child Relation
- Node Index
- Children Index
- Basic Validation

### Phase 2：结构操作

实现：

- Create
- Insert
- Move
- Reorder
- Remove
- Subtree Operations

### Phase 3：遍历和查询

实现：

- DFS
- BFS
- Ancestors
- Descendants
- Path
- Type Index

### Phase 4：实例与引用

实现：

- Instance
- Reference
- External Scene Reference
- Reference Resolver
- Cycle Detection

### Phase 5：性能与治理

实现：

- Incremental Index Update
- Batch Operations
- Deep Validation
- Property-based Tests
- Large Scene Benchmarks

## 22. 禁止事项

以下设计不符合本规范：

1. 允许一个节点拥有多个直接父节点。
2. 将 Instance Reference 当作 Parent-Child Relation。
3. 使用数组下标作为 Node ID。
4. 允许通过外部代码直接修改内部关系索引。
5. 节点移动时重新生成 Node ID。
6. 删除节点时不处理子节点和引用关系。
7. 使用隐式对象遍历顺序决定节点绘制顺序。
8. 在 SceneGraph 中执行 Geometry 或 Material 生成。
9. 将跨场景引用混入本地父子层级。
10. 允许实例引用无限递归。
11. 使用递归遍历而不考虑深层场景栈溢出。
12. 将 SceneGraph 遍历顺序等同于 Render Graph 执行顺序。

## 23. 与后续规范的关系

GAQ-03-02 定义场景结构及节点关系。

后续规范应继承以下边界：

- GAQ-03-03：定义 SceneSnapshot、版本和事务更新。
- GAQ-03-04：定义 Transform 和空间计算。
- GAQ-03-05：定义 SceneChangeSet 和增量失效。
- GAQ-03-06：定义 Render Graph 和执行模型。

SceneGraph 为这些机制提供稳定的节点身份、结构关系和查询能力。

**当前状态：Proposed，待评审冻结。**

---

**文档结束**

