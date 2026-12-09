# GAQ-03-05：Scene ChangeSet 与增量失效规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-05 |
| 规范名称 | Scene ChangeSet 与增量失效规范 |
| 所属系列 | GAQ-03：场景模型与渲染图 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Domain / Engineering |
| 上游规范 | GAQ-03-01、GAQ-03-02、GAQ-03-03、GAQ-03-04 |
| 下游规范 | GAQ-03-06 |
| 关联规范 | GAQ-01 Semantic Pipeline、GAQ-02 六层语义体系、GAQ-04 Renderer、GAQ-06 Performance |

---

## 1. 规范目标

本规范定义 Scene 变化的统一表达、变化检测、依赖分析、失效传播、增量更新计划及其执行边界。

Scene ChangeSet 是场景状态变化的结构化描述，也是 Scene Model 与后续计算系统之间的变化契约。

本规范解决以下问题：

1. 如何准确表达两个 Scene Snapshot 之间发生的变化。
2. 如何区分结构变化、属性变化、Transform 变化和语义变化。
3. 如何确定变化影响的节点、组件及依赖对象。
4. 如何根据依赖关系计算受影响范围。
5. 如何避免不必要的全场景重新计算。
6. 如何合并多个连续变化。
7. 如何处理变化传播中的循环依赖和重复失效。
8. 如何生成可执行的增量更新计划。
9. 如何保证增量计算结果与完整计算结果一致。
10. 如何将场景变化与 Semantic Pipeline、Render Graph 和 Renderer 解耦。

本规范定义变化事实和失效语义，不直接定义具体渲染命令或 GPU 更新指令。

## 2. 核心设计原则

### 2.1 Change as First-Class Domain Data

场景变化必须具有明确的数据模型。

不得仅依赖临时事件、对象引用比较或 Renderer 内部状态推断场景变化。

### 2.2 Snapshot-to-Snapshot Comparison

ChangeSet 必须建立在两个明确的 Snapshot 状态之间。

每个 ChangeSet 必须能够追溯其源版本和目标版本。

### 2.3 Explicit Dependency

失效传播必须基于显式依赖关系。

不得通过不透明的全局扫描或隐式对象引用推断所有依赖。

### 2.4 Minimal Invalidation

只使真正受影响的对象和计算结果失效。

不相关的节点、组件和缓存应保持有效。

### 2.5 Deterministic Propagation

相同 Snapshot 差异、相同依赖图和相同失效策略必须生成一致的失效结果。

### 2.6 Full and Incremental Equivalence

在相同输入和语义规则下，增量计算结果必须与完整计算结果语义等价。

### 2.7 Layered Responsibility

Scene ChangeSet 描述变化，Dependency Analyzer 分析影响，Invalidation Planner 生成计划，执行器负责执行。

不得将这些职责全部堆积在 Scene Runtime 中。

## 3. 变化领域模型

### 3.1 SceneChangeSet

```ts
interface SceneChangeSet {
  readonly changeSetId: string;

  readonly sceneId: string;

  readonly from: SnapshotIdentity;

  readonly to: SnapshotIdentity;

  readonly changes: readonly SceneChange[];

  readonly summary: ChangeSummary;

  readonly createdAt: number;
}
```

ChangeSet 表示一个确定的 Snapshot 转换。

`from` 和 `to` 必须属于同一个 Scene。

### 3.2 SceneChange

```ts
interface SceneChange {
  readonly changeId: string;

  readonly target: ChangeTarget;

  readonly kind: SceneChangeKind;

  readonly operation: ChangeOperation;

  readonly before?: unknown;

  readonly after?: unknown;

  readonly affectedProperties?: readonly string[];

  readonly metadata?: Readonly<Record<string, unknown>>;
}
```

变化记录应表达发生了什么，而不是描述如何绘制。

### 3.3 ChangeTarget

```ts
interface ChangeTarget {
  readonly sceneId: string;

  readonly nodeId?: string;

  readonly componentId?: string;

  readonly dependencyId?: string;

  readonly resourceId?: string;

  readonly propertyPath?: string;
}
```

Target 应尽可能精确。

例如，修改节点的 Transform Position 不应被记录为整个 Scene 的无差别变化。

### 3.4 SceneChangeKind

```ts
type SceneChangeKind =
  | "structure"
  | "node-property"
  | "component"
  | "transform"
  | "geometry"
  | "dependency"
  | "settings"
  | "metadata"
  | "reference"
  | "resource";
```

### 3.5 ChangeOperation

```ts
type ChangeOperation =
  | "added"
  | "removed"
  | "updated"
  | "reordered"
  | "replaced";
```

不同变化类型必须具有清晰的操作语义。

例如：

- Node Added：节点新增。
- Node Removed：节点删除。
- Node Reordered：同级节点顺序改变。
- Component Replaced：组件整体替换。
- Transform Updated：节点空间变换改变。

## 4. 变化分类与粒度

### 4.1 结构变化

结构变化包括：

- 新增节点。
- 删除节点。
- 移动节点。
- 修改父子关系。
- 调整同级顺序。
- 创建或删除 Instance。
- 修改 Reference。

结构变化通常可能影响节点自身及其后代。

### 4.2 节点属性变化

节点属性变化包括：

- 名称。
- 标签。
- 可见性。
- 锁定状态。
- 用户自定义属性。
- 其他非结构属性。

属性是否影响视觉输出，应由属性元数据或依赖契约明确声明。

### 4.3 Component 变化

Component 变化包括：

- 新增 Component。
- 删除 Component。
- 修改 Component 属性。
- 替换 Component。
- Component 类型变化。

必须区分组件身份变化和组件内部属性变化。

### 4.4 Transform 变化

Transform 变化包括：

- Position。
- Rotation。
- Scale。
- Skew。
- Pivot。
- Parent Relationship。

Transform 变化可能影响：

- 当前节点 World Transform。
- 后代节点 World Transform。
- World Bounds。
- 空间索引。
- 命中测试结果。
- 后续渲染输入。

### 4.5 Geometry 变化

Geometry 变化包括：

- 顶点变化。
- 路径变化。
- 拓扑变化。
- 几何类型变化。
- Geometry 参数变化。

Geometry 变化可能使 Bounds、空间索引和相关语义计算失效。

### 4.6 Dependency 变化

Dependency 变化包括：

- 新增依赖。
- 删除依赖。
- 替换依赖。
- 修改依赖目标。
- 修改引用版本。

依赖变化必须触发相关依赖关系重新分析。

### 4.7 Settings 与 Metadata 变化

Settings 变化应按字段粒度记录。

Metadata 默认不影响视觉结果，但允许通过显式依赖声明参与业务计算。

禁止仅因为 Metadata 更新就无条件使整个场景渲染失效。

## 5. ChangeSet 生成

### 5.1 Snapshot Differ

```ts
interface SnapshotDiffer {
  diff(
    previous: SceneSnapshot,
    current: SceneSnapshot,
    options?: DiffOptions
  ): SceneChangeSet;
}
```

Differ 负责识别两个 Snapshot 之间的差异。

### 5.2 生成规则

1. 校验两个 Snapshot 的 Scene Identity。
2. 校验 Revision 顺序。
3. 比较节点集合。
4. 比较节点父子关系。
5. 比较节点属性。
6. 比较组件集合和组件内容。
7. 比较 Transform。
8. 比较 Dependencies。
9. 比较 Settings 和 Metadata。
10. 生成结构化变化记录。
11. 计算变化摘要。
12. 输出不可变 ChangeSet。

### 5.3 Diff 精度

Diff 应支持三个粒度：

| 粒度 | 说明 | 适用场景 |
|---|---|---|
| Scene-level | 场景整体变化 | 快速判断是否变化 |
| Node-level | 节点级变化 | 常规增量更新 |
| Property-level | 属性级变化 | 精细失效分析 |

默认使用 Node-level 和必要的 Property-level。

### 5.4 Transaction ChangeSet

事务提交过程中可以直接收集操作记录。

此时形成的 ChangeSet 必须经过最终 Snapshot 校验。

事务操作记录不能直接替代最终 Diff，因为多个操作可能互相抵消。

例如：

```text
Update Node A
Update Node A again
Restore Node A original value
```

如果最终状态未发生变化，则最终 ChangeSet 不应包含虚假的有效变化。

### 5.5 No-op Commit

如果事务提交前后 Canonical State Hash 相同，且没有独立的提交元数据要求，应允许识别为 No-op。

推荐默认策略：

- 不创建新的 Scene Revision。
- 不生成新的正式 Snapshot。
- 返回 `no-op` 结果。
- 保留事务诊断信息。

若产品需要记录无内容变化的操作，应通过独立 Audit Log 实现，不应伪造场景内容版本变化。

## 6. ChangeSet 合并

### 6.1 合并目标

多个连续提交可能在短时间内发生。

系统应支持将多个 ChangeSet 合并为一个累计变化描述，以减少重复分析和重复执行。

### 6.2 合并模型

```ts
interface ChangeSetMerger {
  merge(
    changes: readonly SceneChangeSet[]
  ): SceneChangeSet;
}
```

### 6.3 合并约束

合并前必须满足：

1. Scene Identity 相同。
2. Snapshot Revision 连续或存在可验证的中间链。
3. 前一个 ChangeSet 的目标 Snapshot 与下一个 ChangeSet 的源 Snapshot 一致。
4. 所有 ChangeSet 均有效。
5. 合并过程中保留最终变化语义。

### 6.4 合并规则

| 变化序列 | 合并结果 |
|---|---|
| Added → Updated | Added |
| Added → Removed | No Change |
| Updated → Updated | Updated |
| Updated → Removed | Removed |
| Removed → Added | Replaced 或结构重建 |
| Added → Reordered | Added，保留最终顺序 |
| Updated → Restored Original | No Change |

具体合并结果必须基于最终状态验证。

### 6.5 合并边界

不能跨越无法验证的 Snapshot 版本链合并 ChangeSet。

不能把不同 Scene 的 ChangeSet 合并为同一个场景变化。

## 7. 依赖模型

### 7.1 Dependency Graph

失效传播依赖显式 Dependency Graph。

```ts
interface DependencyGraph {
  readonly version: number;

  getDependencies(
    sourceId: string
  ): readonly DependencyEdge[];

  getDependents(
    targetId: string
  ): readonly DependencyEdge[];
}
```

### 7.2 Dependency Edge

```ts
interface DependencyEdge {
  readonly edgeId: string;

  readonly sourceId: string;

  readonly targetId: string;

  readonly dependencyKind: DependencyKind;

  readonly invalidationPolicy: InvalidationPolicy;

  readonly metadata?: Readonly<Record<string, unknown>>;
}
```

这里采用以下方向约定：

`sourceId` 表示依赖方，`targetId` 表示被依赖方。

例如 A 依赖 B：

```text
A ----depends-on----> B
```

当 B 变化时，A 是潜在失效对象。

### 7.3 DependencyKind

```ts
type DependencyKind =
  | "structural"
  | "semantic"
  | "transform"
  | "geometry"
  | "layout"
  | "material"
  | "resource"
  | "reference"
  | "render-input";
```

### 7.4 InvalidationPolicy

```ts
type InvalidationPolicy =
  | "always"
  | "on-value-change"
  | "on-structure-change"
  | "on-version-change"
  | "manual";
```

依赖边必须明确其失效策略。

不得默认所有依赖均采用无条件失效。

### 7.5 依赖来源

依赖关系可以来自：

- Scene Graph 结构关系。
- Scene Component 声明。
- Semantic Layer 输出引用。
- Geometry 和 Pattern 引用。
- Layout 约束。
- Material 参数引用。
- 外部资源引用。
- Render Input 声明。

Scene Graph 父子关系是结构关系，不应与所有语义依赖混为一谈。

## 8. 失效传播模型

### 8.1 Invalidation

Invalidation 表示某项派生结果由于输入变化而不再保证有效。

```ts
interface InvalidationRecord {
  readonly targetId: string;

  readonly reason: InvalidationReason;

  readonly sourceChangeIds: readonly string[];

  readonly affectedProperties?: readonly string[];

  readonly severity: InvalidationSeverity;
}
```

### 8.2 失效原因

```ts
type InvalidationReason =
  | "source-added"
  | "source-removed"
  | "source-updated"
  | "dependency-changed"
  | "structure-changed"
  | "transform-changed"
  | "geometry-changed"
  | "configuration-changed"
  | "reference-version-changed"
  | "unknown";
```

### 8.3 失效等级

```ts
type InvalidationSeverity =
  | "local"
  | "subtree"
  | "dependent"
  | "scene";
```

含义：

- `local`：只影响当前对象。
- `subtree`：影响当前节点及其后代。
- `dependent`：沿显式依赖关系传播。
- `scene`：影响整个场景。

Scene-level Invalidation 应谨慎使用，必须有明确原因。

### 8.4 传播过程

```text
SceneChangeSet
      |
      v
Change Classifier
      |
      v
Dependency Analyzer
      |
      v
Invalidation Propagator
      |
      v
Invalidation Set
      |
      v
Invalidation Planner
```

### 8.5 传播算法

推荐使用队列式图遍历：

1. 从变化源建立初始队列。
2. 读取当前变化的依赖边。
3. 根据 Invalidation Policy 判断是否传播。
4. 将符合条件的依赖方加入失效集合。
5. 检查是否已访问，避免重复处理。
6. 合并相同目标的失效原因。
7. 继续处理新失效对象。
8. 输出稳定的 Invalidation Set。

### 8.6 循环依赖

Dependency Graph 应优先保持无环。

对于允许存在的循环引用：

- 必须识别循环依赖组。
- 必须限制传播次数。
- 必须定义组内失效收敛规则。
- 不得无限递归。
- 无法收敛时应输出诊断并拒绝相关增量计划。

对于 Semantic Pipeline 的 DAG 执行约束，仍以 GAQ-01 系列为准。

## 9. Scene Graph 结构变化的传播规则

### 9.1 节点新增

新增节点可能影响：

- 父节点子节点集合。
- 子树结构索引。
- 同级绘制顺序。
- Group Bounds。
- 相关语义依赖。
- 后续渲染输入。

不得默认使整个 Scene 重新计算。

### 9.2 节点删除

删除节点可能影响：

- 父节点关系。
- 后代节点（取决于删除策略）。
- Instance 和 Reference。
- 依赖该节点的其他组件。
- 子树 Bounds。
- 空间索引。

删除节点前后必须正确维护依赖关系。

### 9.3 节点移动

节点改变 Parent 时，必须重新评估：

- 父子结构。
- Local Transform 语义。
- World Transform。
- 子树 Bounds。
- 继承属性。
- 依赖关系。

如果使用 Preserve World 策略，必须确保新的 Local Transform 与目标 World Transform 一致。

### 9.4 节点重排

节点顺序变化可能影响：

- 同级绘制顺序。
- 依赖顺序（若明确声明）。
- 局部布局结果。

不能仅因为节点顺序变化就使 Geometry 生成结果失效。

## 10. Transform 与空间失效

### 10.1 Local Transform 变化

当节点 Local Transform 发生变化时，至少应使以下结果失效：

- 当前节点 World Transform。
- 后代节点 World Transform。
- 当前节点 World Bounds。
- 后代节点 World Bounds。
- 依赖空间位置的索引数据。

### 10.2 Geometry Bounds 变化

当 Geometry 的局部形状发生变化时，应重新计算：

- 当前节点 Local Bounds。
- 当前节点 World Bounds。
- 祖先 Group 的聚合 Bounds。
- 相关空间索引。

### 10.3 失效范围

Transform 变化不应自动使 Geometry 生成结果失效。

Geometry 变化也不应自动使无关的 Motion 时间线失效。

必须通过依赖关系表达真实影响。

## 11. Semantic Layer 失效映射

六层语义体系的失效关系必须通过 Layer Contract 和依赖声明表达。

| 变化来源 | 可能受影响的结果 |
|---|---|
| Geometry | Pattern、Layout、Scene Bounds、Render Input |
| Pattern | Layout、Scene Structure、Render Input |
| Layout | Scene Transform、Bounds、Render Input |
| Motion | 当前时间采样结果、Transform 或其他被驱动属性 |
| Color | Color Assignment、Material Input、Render Input |
| Material | Material Binding、Render Input |

此表表示潜在依赖方向，不意味着所有变化都必须传播到全部下游层。

例如：

- Geometry 的纯视觉 Metadata 更新不一定使 Pattern 失效。
- Color Palette 的变化可能只影响颜色分配，不需要重新生成 Geometry。
- Material 的局部参数变化通常不需要重新执行 Layout。
- Motion 时间采样变化不等于永久修改 Scene Snapshot。

具体失效规则必须由依赖声明和属性级变化决定。

## 12. Invalidation Planner

### 12.1 职责

Invalidation Planner 将 Invalidation Set 转换为可执行的增量更新计划。

```ts
interface InvalidationPlanner {
  createPlan(
    snapshot: SceneSnapshot,
    changeSet: SceneChangeSet,
    invalidations: readonly InvalidationRecord[]
  ): InvalidationPlan;
}
```

### 12.2 Invalidation Plan

```ts
interface InvalidationPlan {
  readonly planId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly sourceChangeSetId: string;

  readonly tasks: readonly InvalidationTask[];

  readonly executionMode: ExecutionMode;

  readonly estimatedCost?: number;
}
```

### 12.3 Invalidation Task

```ts
interface InvalidationTask {
  readonly taskId: string;

  readonly targetId: string;

  readonly taskKind: string;

  readonly dependsOn: readonly string[];

  readonly priority: number;

  readonly cachePolicy: CacheInvalidationPolicy;
}
```

### 12.4 执行模式

```ts
type ExecutionMode =
  | "incremental"
  | "full"
  | "targeted"
  | "no-op";
```

含义：

- `incremental`：只执行受影响的任务。
- `full`：完整重新计算。
- `targeted`：执行指定范围内的计算。
- `no-op`：没有需要执行的计算。

### 12.5 Full Recompute 降级

以下情况可以降级为 Full Recompute：

- 变化范围超过成本阈值。
- 依赖图不可用。
- 失效传播无法收敛。
- 变化类型未知。
- 缓存版本不兼容。
- 增量计划验证失败。

Full Recompute 是正确性兜底，不应成为默认实现。

成本阈值应基于实际测量和运行环境配置。

## 13. 缓存失效契约

### 13.1 缓存分类

| 缓存类型 | 失效来源 |
|---|---|
| Geometry Cache | Geometry 参数变化 |
| Pattern Cache | Pattern 输入或依赖变化 |
| Layout Cache | 布局约束、输入边界变化 |
| Motion Cache | 时间线、采样时间或驱动参数变化 |
| Color Cache | Palette、Color Assignment 变化 |
| Material Cache | Material Definition 或参数变化 |
| Transform Cache | Local Transform、Parent Transform 变化 |
| Bounds Cache | Geometry、Transform、Effect 边界变化 |
| Spatial Index | World Bounds、节点结构变化 |
| Render Input Cache | 可见渲染输入发生变化 |

### 13.2 Cache Key

缓存键必须包含足以识别输入状态的版本信息。

```ts
interface CacheIdentity {
  readonly sceneId: string;

  readonly snapshotRevision: number;

  readonly targetId: string;

  readonly dependencyHash: string;

  readonly algorithmVersion: string;
}
```

不应只使用 Node ID 作为缓存键。

### 13.3 缓存失效与删除

失效不一定意味着立即删除数据。

系统可以采用：

- 标记失效。
- 延迟清理。
- LRU 淘汰。
- 引用计数。
- Snapshot 生命周期释放。

缓存管理策略由 GAQ-06 进一步规定。

## 14. 增量更新正确性

### 14.1 等价性要求

对同一个目标 Snapshot：

```text
Full Compute Result
        ≡
Incremental Compute Result
```

这里的等价性是领域语义等价，不要求内部缓存布局或执行顺序完全一致。

### 14.2 验证方式

推荐建立双执行测试：

1. 使用完整计算得到参考结果。
2. 从上一版本结果执行增量计算。
3. 比较两者的规范化结果。
4. 发现差异时输出具体目标和依赖链。
5. 将该案例加入回归测试。

### 14.3 随机确定性

如果生成过程包含随机数：

- 随机种子必须可追踪。
- 子任务随机流应具有稳定身份。
- 不相关节点新增不应无意改变所有节点的随机结果。
- 增量计算和完整计算必须遵守相同随机语义。

### 14.4 失败回退

如果增量执行失败：

- 不得发布部分完成的派生状态。
- 保留上一有效结果。
- 记录失败原因。
- 根据策略重试或降级为完整计算。

## 15. 与 Render Graph 的边界

Scene ChangeSet 不直接表达：

- Draw Call。
- GPU Buffer 更新。
- Texture Upload。
- Shader Recompile。
- Render Pass 执行。
- Frame Scheduling。

Scene ChangeSet 只表达场景领域状态发生了什么变化。

Render Graph 应根据场景变化和渲染输入依赖，独立计算渲染图的变化。

职责关系：

```text
Scene Snapshot
      |
      v
Scene ChangeSet
      |
      v
Invalidation Analysis
      |
      +-------------------+
      |                   |
      v                   v
Semantic Pipeline     Render Input Analysis
      |                   |
      v                   v
Semantic Results      Render Graph
                          |
                          v
                       Renderer
```

Renderer 不应直接订阅并解释所有原始 SceneChange 类型。

## 16. 事件与可观测性

### 16.1 事件

| 事件 | 说明 |
|---|---|
| `scene.changeset.created` | ChangeSet 创建 |
| `scene.changeset.merged` | ChangeSet 合并 |
| `scene.invalidation.started` | 失效分析开始 |
| `scene.invalidation.completed` | 失效分析完成 |
| `scene.invalidation.propagated` | 失效传播 |
| `scene.invalidation.plan-created` | 增量计划创建 |
| `scene.invalidation.fallback` | 降级完整计算 |
| `scene.invalidation.failed` | 失效分析失败 |

### 16.2 诊断数据

至少记录：

- Scene ID。
- Snapshot Identity。
- ChangeSet ID。
- 变化数量。
- 失效对象数量。
- 传播深度。
- 依赖边遍历数量。
- 增量任务数量。
- Full Recompute 降级原因。
- 执行耗时。

### 16.3 Metrics

建议指标：

- ChangeSet Generation Duration。
- Diff Node Count。
- ChangeSet Merge Count。
- Dependency Traversal Count。
- Invalidation Count。
- Invalidation Propagation Depth。
- Incremental Plan Creation Duration。
- Incremental Execution Duration。
- Full Recompute Fallback Rate。
- Incremental Equivalence Failure Count。

## 17. TypeScript 公共 API 契约

```ts
interface SceneChangeService {
  diff(
    previous: SceneSnapshot,
    current: SceneSnapshot
  ): SceneChangeSet;

  merge(
    changes: readonly SceneChangeSet[]
  ): SceneChangeSet;
}

interface DependencyAnalysisService {
  analyze(
    changeSet: SceneChangeSet,
    graph: DependencyGraph
  ): readonly InvalidationRecord[];
}

interface InvalidationService {
  createPlan(
    snapshot: SceneSnapshot,
    changeSet: SceneChangeSet
  ): InvalidationPlan;

  execute(
    plan: InvalidationPlan
  ): Promise<InvalidationExecutionResult>;
}
```

执行结果：

```ts
interface InvalidationExecutionResult {
  readonly success: boolean;

  readonly planId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly executedTasks: number;

  readonly skippedTasks: number;

  readonly failedTasks: number;

  readonly fallbackUsed: boolean;

  readonly diagnostics: readonly InvalidationDiagnostic[];
}
```

执行结果必须携带 Snapshot Identity，避免将旧版本计算结果错误应用到新版本。

## 18. 测试规范

### 18.1 ChangeSet 测试

覆盖：

- 节点新增。
- 节点删除。
- 节点移动。
- 节点重排。
- 属性修改。
- Component 修改。
- Transform 修改。
- Geometry 修改。
- Dependency 修改。
- Settings 修改。
- No-op Commit。

### 18.2 ChangeSet 合并测试

覆盖：

- Added → Updated。
- Added → Removed。
- Updated → Updated。
- Updated → Removed。
- Removed → Added。
- 多个连续 Snapshot。
- 非连续 Snapshot 拒绝合并。
- 不同 Scene 拒绝合并。

### 18.3 依赖传播测试

覆盖：

- 单层依赖。
- 多层依赖。
- 多条路径汇聚。
- 循环依赖。
- 不同 Invalidation Policy。
- 不相关节点不失效。
- 父节点变化影响子树。
- Dependency 删除后的传播行为。

### 18.4 增量等价测试

对每种主要变化类型，比较完整计算和增量计算结果。

必须包含：

- Geometry 变化。
- Pattern 变化。
- Layout 变化。
- Transform 变化。
- Color 变化。
- Material 变化。
- 结构变化。
- 依赖变化。

### 18.5 性能测试

使用不同规模场景测试：

- 1,000 节点。
- 10,000 节点。
- 大量局部变化。
- 大量结构变化。
- 高依赖密度。
- 深层依赖链。
- 高频连续提交。

比较完整计算与增量计算的时间、内存和失效范围。

不预设未经基准测试验证的性能提升比例。

## 19. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| CS-001 | ChangeSet 能描述 Snapshot 间的变化 | P0 |
| CS-002 | ChangeSet 具有明确的源和目标身份 | P0 |
| CS-003 | 支持 Node、Component、Transform 级变化 | P0 |
| CS-004 | 支持结构和依赖变化 | P0 |
| CS-005 | 支持属性级变化识别 | P1 |
| CS-006 | 支持连续 ChangeSet 合并 | P1 |
| CS-007 | 支持 No-op 变化识别 | P0 |
| CS-008 | 依赖关系具有明确方向 | P0 |
| CS-009 | 支持依赖驱动失效传播 | P0 |
| CS-010 | 传播过程不会无限循环 | P0 |
| CS-011 | 支持子树级 Transform 失效 | P0 |
| CS-012 | 支持 Invalidation Plan | P0 |
| CS-013 | 支持 Incremental、Full、Targeted 模式 | P1 |
| CS-014 | 增量结果与完整结果语义等价 | P0 |
| CS-015 | 增量执行失败不会发布部分状态 | P0 |
| CS-016 | 缓存身份包含版本和依赖信息 | P1 |
| CS-017 | 旧 Snapshot 的结果不能覆盖新版本 | P0 |
| CS-018 | 具备变化分析和传播指标 | P1 |
| CS-019 | Scene ChangeSet 与 Render Graph 保持解耦 | P0 |
| CS-020 | 具备增量正确性回归测试 | P0 |

## 20. 分阶段实施计划

### Phase 1：变化模型

- 定义 SceneChange。
- 定义 SceneChangeSet。
- 实现 Snapshot Differ。
- 实现 Node-level Diff。
- 实现 Property-level Diff。
- 建立变化分类测试。

### Phase 2：依赖分析

- 定义 Dependency Graph。
- 建立 Dependency Edge。
- 实现 Invalidation Policy。
- 实现依赖遍历。
- 实现循环依赖保护。
- 建立失效传播测试。

### Phase 3：增量计划

- 定义 Invalidation Plan。
- 实现 Invalidation Planner。
- 建立局部、子树和依赖失效范围。
- 实现 Full Recompute 降级。
- 实现缓存身份校验。

### Phase 4：执行集成

- 接入 GAQ-01 Semantic Pipeline。
- 接入 GAQ-02 六层语义结果依赖。
- 接入 Scene Transform 缓存。
- 接入 Scene Bounds 和 Spatial Index。
- 建立增量执行结果版本校验。

### Phase 5：正确性与性能治理

- 建立 Full/Incremental 双执行测试。
- 建立大规模场景测试。
- 优化 ChangeSet 合并。
- 优化依赖传播。
- 建立性能基准和回归门禁。

## 21. 禁止事项

1. 禁止仅通过对象引用比较判断全部场景变化。
2. 禁止 ChangeSet 缺少源和目标 Snapshot 身份。
3. 禁止将事务操作日志直接当作最终变化结果。
4. 禁止不同 Scene 的 ChangeSet 合并。
5. 禁止没有显式依赖依据的无条件传播。
6. 禁止依赖传播无限循环。
7. 禁止无差别使整个 Scene 失效。
8. 禁止将 Scene ChangeSet 直接转换为 GPU 命令。
9. 禁止将 Renderer 专属更新逻辑放入 Scene Domain Model。
10. 禁止增量结果绕过 Snapshot Identity 校验。
11. 禁止增量执行失败后发布部分结果。
12. 禁止为了性能优化而牺牲完整计算与增量计算的一致性。
13. 禁止将 Metadata 变化默认解释为视觉变化。
14. 禁止将 Transform 变化默认解释为 Geometry 生成失效。

## 22. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-03-01 Scene Model | 定义变化所作用的领域对象 |
| GAQ-03-02 Scene Graph | 提供结构变化和层级关系 |
| GAQ-03-03 Snapshot | 提供变化比较的稳定版本边界 |
| GAQ-03-04 Transform | 提供空间变化和子树失效依据 |
| GAQ-03-06 Render Graph | 根据场景变化分析渲染图更新 |
| GAQ-01 Semantic Pipeline | 执行语义层增量计算 |
| GAQ-02 六层语义体系 | 提供语义结果和层间依赖 |
| GAQ-04 Renderer | 消费更新后的渲染输入 |
| GAQ-05 Worker | 执行可并行的增量任务 |
| GAQ-06 Performance | 管理缓存、调度与性能成本 |

## 23. 冻结建议

建议将以下设计作为本规范的核心架构决策：

1. Scene ChangeSet 是场景变化的标准领域表达。
2. ChangeSet 必须建立在两个确定的 Snapshot 之间。
3. 变化检测支持 Scene、Node 和 Property 多级粒度。
4. 失效传播基于显式 Dependency Graph。
5. Invalidation Policy 必须可声明、可验证。
6. 增量计划由独立 Invalidation Planner 生成。
7. 增量执行必须与完整计算保持语义等价。
8. 增量执行失败必须支持安全降级。
9. Scene ChangeSet 不承担 Render Graph 和 Renderer 的执行职责。

**当前规范状态：Proposed。**

完成 ChangeSet、依赖传播、增量正确性和完整计算对照测试评审后，再将规范状态调整为 Frozen。