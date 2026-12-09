# GAQ-03-03：Scene Snapshot、版本与事务更新规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-03 |
| 规范名称 | Scene Snapshot、版本与事务更新规范 |
| 所属系列 | GAQ-03：场景模型与渲染图 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Domain / Engineering |
| 上游规范 | GAQ-00-01、GAQ-03-01、GAQ-03-02 |
| 下游规范 | GAQ-03-04、GAQ-03-05、GAQ-03-06 |

---

## 1. 规范目标

本规范定义 Scene 在运行时的快照模型、版本标识、不可变性约束、事务更新机制和历史状态管理规则。

Scene Snapshot 是 Scene Model 在特定提交版本上的完整、可验证、不可变状态表达。

本规范解决以下问题：

1. 如何确保场景读取期间状态稳定。
2. 如何将场景修改与已发布场景状态隔离。
3. 如何实现原子提交和失败回滚。
4. 如何检测多个调用方并发修改同一场景产生的冲突。
5. 如何识别两个场景快照在结构和内容上的相等性。
6. 如何为后续增量计算、Worker 执行和渲染提供稳定输入。
7. 如何支持场景序列化、恢复、历史记录和撤销操作。

本规范不负责定义具体 Renderer、Render Graph 或 GPU 资源管理策略。

## 2. 核心设计原则

### 2.1 Snapshot Immutability

已提交的 Scene Snapshot 必须不可变。

任何场景修改都必须创建新的事务工作状态，并通过提交生成新快照。

禁止直接修改已发布快照中的节点、组件、集合或配置对象。

### 2.2 Atomic Commit

一次事务要么完整提交，要么完全失败。

禁止部分提交，禁止向读取方暴露尚未完成验证的状态。

### 2.3 Version and Content Separation

逻辑版本与内容哈希必须分离。

- Revision 表示提交顺序。
- Content Hash 表示规范化内容身份。
- Generation 表示场景重建或导入迁移的代际边界。

三者不得混用。

### 2.4 Optimistic Concurrency

默认使用乐观并发控制。

事务开始时记录基础版本，提交时检查当前版本和事务涉及的数据是否发生冲突。

默认冲突策略为拒绝提交，不允许静默覆盖。

### 2.5 Deterministic Snapshot

在相同规范化场景状态、相同随机种子和相同引用版本下，应产生一致的内容哈希。

### 2.6 Explicit Ownership

Snapshot、Transaction、History 和 Worker 之间必须具有明确的数据所有权和生命周期边界。

## 3. 核心领域模型

### 3.1 Scene State

Scene State 表示场景在某个时刻的完整逻辑状态。

```ts
interface SceneState {
  sceneId: string;

  schemaVersion: number;

  settings: SceneSettings;

  rootNodeId: string;

  nodes: ReadonlyMap<string, SceneNode>;

  dependencies: readonly SceneDependency[];

  metadata: SceneMetadata;

  randomSeed?: string | number;
}
```

Scene State 是快照构建和事务处理的基础数据模型。

它本身不应向外部暴露可修改的内部集合。

### 3.2 Scene Snapshot

```ts
interface SceneSnapshot {
  readonly identity: SnapshotIdentity;

  readonly sceneId: string;

  readonly revision: number;

  readonly generation: number;

  readonly contentHash: string;

  readonly schemaVersion: number;

  readonly rootNodeId: string;

  readonly settings: Readonly<SceneSettings>;

  readonly nodes: ReadonlyMap<string, Readonly<SceneNode>>;

  readonly dependencies: readonly SceneDependency[];

  readonly metadata: Readonly<SceneMetadata>;

  readonly createdAt: number;
}
```

Snapshot 表示一次成功提交后的场景状态。

约束：

- Snapshot 不提供直接修改接口。
- Snapshot 不包含 Renderer 实例。
- Snapshot 不包含 Canvas、WebGL 或 WebGPU 上下文。
- Snapshot 不包含 Worker、Promise、函数闭包等运行时对象。
- Snapshot 不应依赖 Runtime 实例才能读取。
- Snapshot 不得通过可变集合泄漏内部状态。

### 3.3 Snapshot Identity

```ts
interface SnapshotIdentity {
  readonly sceneId: string;

  readonly revision: number;

  readonly contentHash: string;
}
```

Snapshot Identity 用于精确识别一个已提交快照。

不同场景即使内容完全相同，也不能仅凭 Content Hash 判断为同一个 Snapshot。

### 3.4 Draft Snapshot

Draft Snapshot 表示事务过程中构建的候选状态。

```ts
interface DraftSnapshot {
  readonly sceneId: string;

  readonly baseRevision: number;

  readonly generation: number;

  readonly state: SceneState;

  readonly changeSet: SceneChangeSet;
}
```

Draft Snapshot：

- 尚未提交。
- 不具有正式 Revision。
- 不进入正式历史记录。
- 不允许被普通 Snapshot Reader 当作已提交状态使用。
- 只有通过完整验证和提交流程后，才能转换为正式 Snapshot。

## 4. 场景版本模型

### 4.1 Revision

Revision 是场景提交序号。

```ts
type SceneRevision = number;
```

规则：

1. 每次成功提交产生一个新的 Revision。
2. Revision 在同一 Scene 的生命周期内单调递增。
3. 失败事务不增加 Revision。
4. Rollback 不增加 Revision。
5. Revision 不允许由调用方指定。
6. Revision 不应因场景内容恢复到历史状态而回退。

例如：

| 操作 | Revision |
|---|---:|
| 初始场景创建 | 1 |
| 第一次更新 | 2 |
| 第二次更新 | 3 |
| 事务失败 | 3 |
| 撤销第二次更新 | 4 |

撤销是一项新的提交，而不是将版本号回退。

### 4.2 Content Hash

Content Hash 是规范化场景状态的内容摘要。

```ts
type SceneContentHash = string;
```

它用于：

- 判断场景内容是否相等。
- 快照去重。
- 序列化缓存。
- 内容寻址。
- 历史记录压缩。
- Worker 输入识别。

Content Hash 不代表提交顺序。

两个不同 Revision 的 Snapshot 可以具有相同 Content Hash。

### 4.3 Generation

Generation 表示场景状态的重建代际。

```ts
type SceneGeneration = number;
```

适用场景：

- 场景从外部文件重新导入。
- Schema Migration 后重新构建。
- 场景整体替换。
- 场景身份保留但内部状态重新初始化。

普通节点修改不应递增 Generation。

Generation 不能代替 Revision，也不能代替 Content Hash。

### 4.4 版本身份约束

Snapshot Identity 的完整判断条件：

```ts
function sameSnapshot(
  a: SnapshotIdentity,
  b: SnapshotIdentity
): boolean {
  return (
    a.sceneId === b.sceneId &&
    a.revision === b.revision &&
    a.contentHash === b.contentHash
  );
}
```

内容等价判断应单独提供：

```ts
function sameContent(
  a: SceneSnapshot,
  b: SceneSnapshot
): boolean {
  return (
    a.sceneId === b.sceneId &&
    a.contentHash === b.contentHash
  );
}
```

不得将内容等价与快照身份等价混为一谈。

## 5. Snapshot 不可变性

### 5.1 深度不可变要求

Snapshot 的不可变性必须覆盖：

- Scene Settings。
- Scene Metadata。
- Scene Nodes。
- Node Transform。
- Node Components。
- Component Properties。
- Dependencies。
- 子节点关系。
- 其他可序列化场景状态。

仅使用 TypeScript `readonly` 不足以保证运行时不可变。

实现必须结合：

- 不可变数据结构。
- 私有数据封装。
- 防御性复制。
- 只读访问接口。
- 必要的运行时冻结。

### 5.2 Map 和集合封装

不得将内部可变 Map 直接暴露给外部调用方。

推荐使用封装接口：

```ts
interface ReadonlyNodeCollection {
  readonly size: number;

  get(id: string): Readonly<SceneNode> | undefined;

  has(id: string): boolean;

  values(): IterableIterator<Readonly<SceneNode>>;

  entries(): IterableIterator<
    [string, Readonly<SceneNode>]
  >;
}
```

不得通过类型断言绕过不可变约束。

### 5.3 结构共享

允许相邻 Snapshot 共享未变化的数据结构。

推荐采用：

- Persistent Data Structure。
- Copy-on-Write。
- Immutable Node Record。
- Structural Sharing。

例如：

```text
Snapshot R1
  ├── Node A
  ├── Node B
  └── Node C

Snapshot R2
  ├── Node A  ───── shared
  ├── Node B' ───── copied
  └── Node C  ───── shared
```

共享对象必须自身不可变。

禁止通过共享可变对象节省内存。

### 5.4 冻结策略

Snapshot 发布前必须执行完整性检查。

冻结流程至少包括：

1. 校验节点和组件结构。
2. 检查引用完整性。
3. 检查集合关系。
4. 规范化场景状态。
5. 计算 Content Hash。
6. 构建 Snapshot Identity。
7. 生成不可变访问视图。
8. 发布 Snapshot。

## 6. Snapshot 生命周期

### 6.1 生命周期阶段

```text
Mutable State
     |
     v
Draft Snapshot
     |
     v
Validation
     |
     v
Canonicalization
     |
     v
Hash Calculation
     |
     v
Immutable Snapshot
     |
     v
Published
     |
     v
Retained / Released
```

### 6.2 Snapshot Builder

```ts
interface SnapshotBuilder {
  build(
    state: SceneState,
    options?: SnapshotBuildOptions
  ): DraftSnapshot;

  validate(
    draft: DraftSnapshot
  ): SnapshotValidationResult;

  finalize(
    draft: DraftSnapshot,
    revision: number
  ): SceneSnapshot;
}
```

Snapshot Builder 负责候选快照构建，不负责决定是否提交。

### 6.3 Snapshot Reader

```ts
interface SnapshotReader {
  getCurrent(sceneId: string): SceneSnapshot | undefined;

  getByRevision(
    sceneId: string,
    revision: number
  ): SceneSnapshot | undefined;

  getByIdentity(
    identity: SnapshotIdentity
  ): SceneSnapshot | undefined;
}
```

读取方只能访问已发布 Snapshot。

读取过程中 Snapshot 内容必须保持稳定。

### 6.4 生命周期释放

Snapshot 可以由以下对象持有：

- Scene Store。
- Runtime。
- History Store。
- Worker Task。
- 序列化任务。

当没有任何合法所有者持有 Snapshot 时，底层数据可由垃圾回收或资源管理机制释放。

Snapshot 本身不应负责释放 Renderer 或 GPU 资源。

## 7. Scene Transaction 事务模型

### 7.1 事务定义

Scene Transaction 表示对场景状态的一组逻辑修改操作。

事务将多个修改操作组织为一个原子提交单元。

```ts
interface SceneTransaction {
  readonly transactionId: string;

  readonly sceneId: string;

  readonly baseRevision: number;

  readonly status: TransactionStatus;

  readonly readSet: ReadonlySet<string>;

  readonly writeSet: ReadonlySet<string>;

  addNode(node: SceneNode): void;

  updateNode(
    nodeId: string,
    patch: SceneNodePatch
  ): void;

  removeNode(nodeId: string): void;

  updateSettings(patch: Partial<SceneSettings>): void;

  commit(): Promise<TransactionCommitResult>;

  rollback(): void;
}
```

### 7.2 事务状态

```ts
type TransactionStatus =
  | "active"
  | "validating"
  | "committing"
  | "committed"
  | "rolled-back"
  | "conflicted"
  | "failed";
```

状态转换：

```text
Active
  |
  +----> Validating
             |
             +----> Committing
             |         |
             |         +----> Committed
             |
             +----> Conflicted
             |
             +----> Failed

Active
  |
  +----> Rolled Back
```

终态不得重新进入 Active。

### 7.3 Begin Transaction

```ts
interface TransactionManager {
  begin(
    sceneId: string,
    options?: TransactionOptions
  ): SceneTransaction;
}
```

事务开始时：

1. 获取当前 Snapshot。
2. 捕获 baseRevision。
3. 建立事务工作状态。
4. 初始化 Read Set 和 Write Set。
5. 创建 Transaction ID。
6. 设置 Active 状态。

事务不得直接修改当前 Snapshot。

### 7.4 Read Set

Read Set 记录事务读取或依赖的数据。

可以包含：

- Node ID。
- Component ID。
- Scene Settings。
- Dependency ID。
- Scene Metadata。
- Parent/Child Relation。

Read Set 用于提交时的冲突检测。

### 7.5 Write Set

Write Set 记录事务修改的数据。

至少需要支持：

- Node Added。
- Node Removed。
- Node Updated。
- Component Added。
- Component Removed。
- Component Updated。
- Transform Updated。
- Dependency Updated。
- Settings Updated。
- Metadata Updated。

### 7.6 Validation

提交前必须验证：

- 节点 ID 唯一。
- 根节点存在。
- 节点关系合法。
- 不存在非法父子循环。
- 所有引用可解析或满足允许的未解析状态规则。
- Component 类型符合 Schema。
- Transform 数值有效。
- Settings 满足约束。
- 不存在非法资源引用。
- Scene State 满足 GAQ-03-01 和 GAQ-03-02 的结构约束。

验证失败不得修改当前 Snapshot。

### 7.7 Commit

提交过程：

1. 检查事务状态。
2. 读取当前 Revision。
3. 执行并发冲突检测。
4. 构建候选 Scene State。
5. 执行结构和领域验证。
6. 执行状态规范化。
7. 计算 Content Hash。
8. 创建新 Snapshot。
9. 原子发布新 Snapshot。
10. 更新 Revision。
11. 发布 Scene Committed 事件。
12. 完成事务。

成功提交必须保证 Snapshot 和 Revision 一致更新。

### 7.8 Rollback

Rollback 用于取消尚未提交的事务。

要求：

- 丢弃事务工作状态。
- 释放事务独占的临时资源。
- 不改变当前 Snapshot。
- 不增加 Revision。
- 不生成正式历史记录。
- 发布事务回滚诊断事件。

已提交事务不得通过 Rollback 修改历史状态。

## 8. 并发控制

### 8.1 乐观并发控制

默认采用 Optimistic Concurrency Control。

事务开始时捕获：

```ts
interface TransactionBase {
  readonly sceneId: string;

  readonly baseRevision: number;

  readonly baseContentHash: string;
}
```

提交时读取当前场景版本。

如果当前 Revision 与 baseRevision 相同，可以进入正常提交流程。

如果不相同，必须执行冲突分析。

### 8.2 冲突检测

冲突检测不能仅依赖 Revision 是否变化。

应进一步比较事务的 Read Set、Write Set 和期间提交的 SceneChangeSet。

典型冲突：

| 事务 A | 事务 B | 结果 |
|---|---|---|
| 修改 Node A | 修改 Node B | 可尝试合并 |
| 修改 Node A | 修改 Node A | 冲突 |
| 删除 Node A | 修改 Node A | 冲突 |
| 修改父节点 | 修改其子节点关系 | 需依赖关系分析 |
| 修改 Scene Settings | 修改相同 Settings 字段 | 冲突 |
| 修改不同 Settings 字段 | 修改不同 Settings 字段 | 可尝试合并 |

涉及结构依赖的修改应采取保守策略。

### 8.3 冲突策略

```ts
type ConflictPolicy =
  | "reject"
  | "rebase"
  | "merge";
```

默认策略：

```ts
const defaultTransactionOptions = {
  conflictPolicy: "reject"
};
```

- `reject`：发现冲突立即拒绝。
- `rebase`：基于最新 Snapshot 重新应用事务操作，并重新验证。
- `merge`：在明确的字段合并规则下合并变更。

Rebase 不得简单覆盖最新场景状态。

自动 Merge 仅适用于具有明确合并语义的数据。

### 8.4 冲突结果

```ts
interface TransactionConflict {
  readonly baseRevision: number;

  readonly currentRevision: number;

  readonly conflictingResources: readonly string[];

  readonly reason:
    | "node-updated"
    | "node-deleted"
    | "structure-changed"
    | "component-updated"
    | "settings-updated"
    | "dependency-changed"
    | "unknown";
}
```

冲突结果应能定位到具体资源。

### 8.5 嵌套事务

本版本不支持真正的嵌套事务。

允许通过事务组合器将多个逻辑操作组合成一个事务：

```ts
transaction.compose(tx => {
  tx.addNode(nodeA);
  tx.addNode(nodeB);
  tx.updateSettings(settingsPatch);
});
```

组合操作共享同一个事务边界。

不允许子事务独立提交后再由父事务回滚。

## 9. SceneChangeSet 与 Snapshot Diff

### 9.1 ChangeSet 定义

SceneChangeSet 描述两个 Snapshot 之间的结构变化。

```ts
interface SceneChangeSet {
  readonly sceneId: string;

  readonly fromRevision: number;

  readonly toRevision?: number;

  readonly addedNodes: readonly string[];

  readonly removedNodes: readonly string[];

  readonly updatedNodes: readonly string[];

  readonly changedComponents: readonly ComponentChange[];

  readonly changedTransforms: readonly string[];

  readonly changedDependencies: readonly string[];

  readonly changedSettings: readonly string[];

  readonly changedMetadata: readonly string[];
}
```

### 9.2 变化分类

变化类型至少包括：

- Node Structure Change。
- Node Property Change。
- Component Change。
- Transform Change。
- Dependency Change。
- Settings Change。
- Metadata Change。

ChangeSet 应描述变化事实，而不是直接定义 Renderer 的更新指令。

### 9.3 Snapshot Diff

```ts
interface SnapshotDiffer {
  diff(
    previous: SceneSnapshot,
    current: SceneSnapshot
  ): SceneChangeSet;
}
```

约束：

1. 必须检查 Scene Identity。
2. 必须保证 Revision 顺序合理。
3. 必须区分节点删除和节点更新。
4. 必须识别组件级变化。
5. 必须识别 Transform 变化。
6. 必须识别依赖变化。
7. 必须支持完整 Diff 和受限范围 Diff。

### 9.4 变化与失效传播

ChangeSet 为后续语义失效分析提供输入。

例如：

```text
Geometry Changed
      |
      v
Pattern Dependency
      |
      v
Layout Dependency
      |
      v
Scene Snapshot
```

实际失效传播规则由 GAQ-03-05 和 GAQ-01 系列规范定义。

本规范不将语义 Pipeline 或 Render Graph 的执行策略写入 ChangeSet。

## 10. Snapshot Hash 与规范化

### 10.1 Hash 目标

Hash 必须基于规范化后的逻辑场景状态计算。

不得直接对普通 JavaScript 对象的任意序列化结果计算 Hash。

### 10.2 Canonical Serialization

规范化规则：

1. 对象字段使用稳定排序。
2. 节点集合按稳定 Node ID 排序。
3. 组件集合按稳定 Component ID 或规范定义的稳定键排序。
4. 数组保留具有语义意义的原始顺序。
5. 无语义顺序的集合必须排序。
6. 明确处理缺省字段和显式默认值。
7. 明确处理字符串编码。
8. 明确处理引用身份和引用版本。
9. 排除非持久化运行时字段。
10. 使用版本化规范化协议。

### 10.3 浮点数规范化

浮点数必须执行统一规范化。

要求：

- 拒绝 NaN。
- 拒绝 Infinity。
- 拒绝 -Infinity。
- 统一处理负零与正零。
- 对浮点精度采用明确策略。
- 不得在 Hash 阶段任意改变业务数据精度。

数值精度策略必须与几何容差策略分离。

### 10.4 随机种子

如果场景包含随机生成状态，Hash 必须覆盖影响结果的随机种子和相关生成参数。

不得将随机生成结果完全依赖于不可追踪的运行时随机状态。

### 10.5 引用版本

场景引用的外部定义、Preset 或资源版本，应根据其持久化语义纳入 Hash。

仅在运行时解析的临时地址不得作为稳定内容身份。

### 10.6 Hash 分类

```ts
interface SnapshotHashSet {
  readonly canonicalStateHash: string;

  readonly visualContentHash?: string;
}
```

**Canonical State Hash**

表示完整规范化场景状态。

应包含所有影响场景逻辑身份的持久化字段。

**Visual Content Hash**

表示可能影响最终视觉输出的内容摘要。

可以排除不影响视觉结果的描述性 Metadata，但必须明确其输入范围和版本。

Visual Content Hash 不得替代 Canonical State Hash。

### 10.7 Hash 算法

Hash 算法必须具有明确标识和版本。

```ts
interface HashMetadata {
  readonly algorithm: string;

  readonly canonicalizationVersion: number;

  readonly digest: string;
}
```

更换算法或规范化规则时，应递增对应版本，避免将不同规则产生的 Hash 误认为等价。

## 11. 序列化与 Schema Migration

### 11.1 Snapshot Serialization

```ts
interface SerializedSceneSnapshot {
  readonly format: "generative-art-scene";

  readonly formatVersion: number;

  readonly sceneId: string;

  readonly revision: number;

  readonly generation: number;

  readonly contentHash: string;

  readonly schemaVersion: number;

  readonly state: SerializedSceneState;
}
```

序列化数据必须与运行时对象分离。

### 11.2 序列化约束

禁止序列化：

- Renderer 实例。
- Canvas Context。
- GPU Device。
- Worker 实例。
- Promise。
- 函数。
- DOM 引用。
- 运行时事件监听器。
- 临时缓存。
- 不可恢复的外部句柄。

### 11.3 Schema Migration

```ts
interface SceneMigration {
  readonly fromVersion: number;

  readonly toVersion: number;

  migrate(
    input: SerializedSceneSnapshot
  ): SerializedSceneSnapshot;
}
```

Migration 必须：

- 明确源版本和目标版本。
- 可检测不支持的版本。
- 保留可兼容的场景语义。
- 对无法转换的数据提供诊断。
- 不静默丢弃关键字段。
- 在迁移完成后重新验证场景。
- 重新计算规范化内容哈希。

### 11.4 版本兼容

Schema Version、Serialization Format Version、Hash Canonicalization Version 是不同概念。

不得使用单一版本号代替所有兼容性维度。

## 12. 历史记录、撤销与重做

### 12.1 Snapshot History

Snapshot History 用于记录场景提交历史。

```ts
interface SnapshotHistory {
  getCurrent(sceneId: string): SceneSnapshot | undefined;

  getPrevious(
    sceneId: string,
    revision: number
  ): SceneSnapshot | undefined;

  list(
    sceneId: string,
    options?: HistoryQueryOptions
  ): readonly SnapshotHistoryEntry[];
}
```

### 12.2 History Entry

```ts
interface SnapshotHistoryEntry {
  readonly revision: number;

  readonly contentHash: string;

  readonly parentRevision?: number;

  readonly changeSet: SceneChangeSet;

  readonly committedAt: number;

  readonly transactionId: string;
}
```

### 12.3 Undo

Undo 应将历史快照内容作为新的事务输入。

例如：

```text
Revision 1: Initial
Revision 2: Add Node A
Revision 3: Update Node A
Revision 4: Undo Revision 3
```

Revision 4 的内容可以与 Revision 2 相同，但 Revision 不得回退。

### 12.4 Redo

Redo 应重放已撤销的逻辑操作，或者基于历史 Snapshot 重新建立目标状态。

如果当前场景已经发生新的冲突修改，Redo 必须重新验证，不得直接覆盖。

### 12.5 历史保留

History Store 可以采用：

- 固定数量保留。
- 按时间保留。
- 按容量保留。
- Checkpoint + Delta。
- 内容寻址去重。

历史压缩不得破坏当前 Snapshot 的完整性。

History 是可选扩展，不要求首个版本实现完整撤销/重做系统。

## 13. Worker 与多线程快照传输

### 13.1 基本原则

Worker 只能消费稳定、可序列化的 Snapshot 数据。

禁止直接传递包含 Runtime、Renderer、DOM 或 GPU 对象的完整运行时实例。

### 13.2 Worker Snapshot Payload

```ts
interface WorkerSnapshotPayload {
  readonly snapshotIdentity: SnapshotIdentity;

  readonly schemaVersion: number;

  readonly payload: SerializedSceneState;
}
```

### 13.3 所有权策略

根据数据类型选择：

- Structured Clone。
- Transferable ArrayBuffer。
- SharedArrayBuffer（受安全环境和同步协议约束）。
- 显式序列化。

Transferable 数据一旦转移所有权，发送方不得继续访问已转移缓冲区。

共享内存必须具有明确同步协议。

### 13.4 结果版本校验

Worker 返回结果时必须携带输入 Snapshot Identity。

```ts
interface WorkerSnapshotResult<T> {
  readonly inputIdentity: SnapshotIdentity;

  readonly result: T;
}
```

Runtime 必须验证结果是否仍对应当前有效场景版本。

过期结果不得静默覆盖新状态。

## 14. 事件、诊断与可观测性

### 14.1 事件定义

建议提供以下事件：

| 事件 | 说明 |
|---|---|
| `scene.transaction.started` | 事务开始 |
| `scene.transaction.validating` | 开始验证 |
| `scene.transaction.committed` | 事务提交成功 |
| `scene.transaction.rolled-back` | 事务回滚 |
| `scene.transaction.conflicted` | 事务冲突 |
| `scene.snapshot.created` | 新快照创建 |
| `scene.snapshot.published` | 快照发布 |
| `scene.snapshot.serialized` | 快照序列化 |
| `scene.snapshot.migrated` | 快照迁移 |

事件必须包含 sceneId、transactionId 和必要的版本信息。

### 14.2 错误分类

建议错误码：

| 错误码 | 说明 |
|---|---|
| `GAE-SCN-0301` | Snapshot Validation Failed |
| `GAE-SCN-0302` | Snapshot Hash Failed |
| `GAE-SCN-0303` | Snapshot Serialization Failed |
| `GAE-SCN-0304` | Transaction Conflict |
| `GAE-SCN-0305` | Transaction State Invalid |
| `GAE-SCN-0306` | Snapshot Identity Mismatch |
| `GAE-SCN-0307` | Scene Migration Failed |
| `GAE-SCN-0308` | Immutable State Violation |

### 14.3 Metrics

至少观测：

- Snapshot Build Duration。
- Snapshot Validation Duration。
- Hash Calculation Duration。
- Transaction Commit Duration。
- Transaction Conflict Count。
- Rollback Count。
- Snapshot Memory Estimate。
- Structural Sharing Ratio。
- Serialization Duration。
- History Retained Size。

指标采集不得成为事务正确性的前置条件。

## 15. TypeScript 公共 API 契约

### 15.1 Snapshot API

```ts
interface SceneSnapshotService {
  getCurrent(sceneId: string): SceneSnapshot | undefined;

  createFromState(
    state: SceneState,
    options?: SnapshotBuildOptions
  ): Promise<SceneSnapshot>;

  serialize(
    snapshot: SceneSnapshot
  ): SerializedSceneSnapshot;

  deserialize(
    input: SerializedSceneSnapshot
  ): Promise<SceneSnapshot>;

  compare(
    a: SceneSnapshot,
    b: SceneSnapshot
  ): SnapshotComparison;
}
```

### 15.2 Transaction API

```ts
interface SceneTransactionService {
  begin(
    sceneId: string,
    options?: TransactionOptions
  ): SceneTransaction;

  commit(
    transaction: SceneTransaction
  ): Promise<TransactionCommitResult>;

  rollback(
    transaction: SceneTransaction
  ): void;
}
```

### 15.3 Transaction Options

```ts
interface TransactionOptions {
  readonly conflictPolicy?: ConflictPolicy;

  readonly expectedRevision?: number;

  readonly validateOnCommit?: boolean;

  readonly metadata?: Record<string, unknown>;
}
```

`expectedRevision` 用于调用方表达版本前置条件。

若当前版本不符合要求，应拒绝开始或提交事务。

### 15.4 Commit Result

```ts
type TransactionCommitResult =
  | {
      readonly success: true;

      readonly snapshot: SceneSnapshot;

      readonly changeSet: SceneChangeSet;
    }
  | {
      readonly success: false;

      readonly reason:
        | "conflict"
        | "validation-failed"
        | "cancelled"
        | "internal-error";

      readonly conflict?: TransactionConflict;

      readonly errors?: readonly SceneValidationError[];
    };
```

事务提交结果必须明确区分成功、冲突和验证失败。

## 16. 测试规范

### 16.1 Snapshot 测试

验证：

- Snapshot 深度不可变。
- 不可通过 Map、数组或对象引用修改内部数据。
- Snapshot Identity 唯一性。
- 相同规范化状态产生相同 Content Hash。
- 不同逻辑状态产生不同 Canonical State Hash。
- 结构共享不会导致历史 Snapshot 被修改。

### 16.2 Transaction 测试

验证：

- 成功提交。
- 失败回滚。
- 重复提交拒绝。
- 已结束事务不能继续修改。
- 多操作原子性。
- 并发修改冲突。
- 非冲突修改的安全 Rebase。
- 嵌套事务限制。

### 16.3 Hash 测试

覆盖：

- 对象属性顺序变化。
- 集合遍历顺序变化。
- 正零和负零。
- 非有限数字拒绝。
- 浮点精度边界。
- 随机种子变化。
- 引用版本变化。
- Schema 和规范化版本变化。

### 16.4 Serialization 测试

覆盖：

- 序列化与反序列化往返。
- 不支持版本。
- 缺失字段。
- 非法字段类型。
- Migration。
- Migration 后 Hash 重新计算。
- 非法运行时对象拒绝。

### 16.5 并发测试

至少覆盖：

1. 两个事务修改不同节点。
2. 两个事务修改相同节点。
3. 一个事务删除节点，另一个事务修改该节点。
4. 父子节点关系并发变化。
5. Settings 并发修改。
6. 事务提交与 Snapshot 读取并发。
7. Worker 消费旧 Snapshot 后返回结果。

### 16.6 性能测试

至少测量：

- 1,000 节点场景 Snapshot 构建。
- 10,000 节点场景 Snapshot 构建。
- 单节点更新提交。
- 大范围节点更新提交。
- 完整 Hash 计算。
- 增量 Diff 计算。
- Snapshot 序列化。
- 多版本结构共享的内存占用。

性能阈值应由目标运行环境和基准测试结果确定，不在本规范中虚构固定数值。

## 17. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| SS-001 | 已发布 Snapshot 不可变 | P0 |
| SS-002 | Snapshot Identity 包含 Scene、Revision、Hash | P0 |
| SS-003 | Revision 单调递增 | P0 |
| SS-004 | Content Hash 与 Revision 分离 | P0 |
| SS-005 | 事务具备独立工作状态 | P0 |
| SS-006 | 事务提交具有原子性 | P0 |
| SS-007 | 事务失败不会污染当前 Snapshot | P0 |
| SS-008 | 支持乐观并发冲突检测 | P0 |
| SS-009 | 默认冲突拒绝 | P0 |
| SS-010 | ChangeSet 可描述主要场景变化 | P0 |
| SS-011 | Hash 使用规范化序列化 | P0 |
| SS-012 | 非法浮点数无法进入正式 Snapshot | P0 |
| SS-013 | Snapshot 可序列化和反序列化 | P1 |
| SS-014 | Schema Migration 有明确版本契约 | P1 |
| SS-015 | Worker 输入具有 Snapshot Identity | P1 |
| SS-016 | 历史记录可追踪提交版本 | P1 |
| SS-017 | 支持撤销/重做基础能力 | P2 |
| SS-018 | 支持结构共享优化 | P1 |
| SS-019 | 支持 Snapshot 与 Transaction Metrics | P1 |
| SS-020 | 支持稳定的 Snapshot Diff | P0 |

## 18. 分阶段实施计划

### Phase 1：Snapshot 基础

- 定义 SceneSnapshot。
- 建立 Snapshot Identity。
- 实现 Revision。
- 实现不可变访问接口。
- 实现 Snapshot Validation。
- 建立基础 Snapshot 测试。

### Phase 2：事务体系

- 实现 SceneTransaction。
- 实现 Read Set 和 Write Set。
- 实现事务状态机。
- 实现 Commit 和 Rollback。
- 实现乐观并发控制。
- 实现冲突诊断。

### Phase 3：Hash 与 Diff

- 实现 Canonical Serialization。
- 实现 Canonical State Hash。
- 实现 Snapshot Differ。
- 建立 ChangeSet。
- 建立 Hash 和 Diff 测试。

### Phase 4：持久化与历史

- 实现 Snapshot Serialization。
- 建立 Schema Migration。
- 实现 Snapshot History。
- 评估结构共享和历史压缩。
- 建立 Undo/Redo 基础能力。

### Phase 5：并行执行与优化

- 建立 Worker Snapshot Payload。
- 实现 Worker 结果版本校验。
- 优化 Snapshot 构建。
- 优化 Hash 和 Diff。
- 建立大规模场景性能基准。

## 19. 禁止事项

1. 禁止直接修改已提交 Snapshot。
2. 禁止将 Revision 当作 Content Hash。
3. 禁止提交失败后增加 Revision。
4. 禁止事务失败污染当前场景。
5. 禁止默认静默覆盖并发修改。
6. 禁止将可变 Map 直接暴露为不可变接口。
7. 禁止使用普通 JSON.stringify 结果作为唯一 Hash 输入规范。
8. 禁止将 NaN 或 Infinity 写入正式 Snapshot。
9. 禁止将 Runtime、Renderer 或 GPU 对象写入 Snapshot。
10. 禁止 Worker 结果绕过版本校验直接更新场景。
11. 禁止通过历史恢复回退 Revision。
12. 禁止将 ChangeSet 直接定义成 Renderer 专属更新命令。
13. 禁止将 Schema Version、Revision、Generation 混为一体。

## 20. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-03-01 Scene Model | 定义 Snapshot 所承载的场景领域模型 |
| GAQ-03-02 Scene Graph | 定义 Snapshot 中节点的结构关系 |
| GAQ-03-04 Scene Transform | 定义场景空间变换和计算模型 |
| GAQ-03-05 ChangeSet | 深化变化分类、依赖分析与增量失效 |
| GAQ-03-06 Render Graph | 将稳定的场景状态转换为渲染执行图 |
| GAQ-01 Semantic Pipeline | 消费场景变化并协调语义执行 |
| GAQ-05 Worker | 消费可序列化的 Snapshot 数据 |
| GAQ-06 Performance | 优化 Snapshot、Hash、Diff 和资源成本 |

## 21. 冻结建议

建议将以下设计作为本规范的核心架构决策：

1. Scene Snapshot 是已提交场景状态的唯一稳定读取模型。
2. Snapshot 必须深度不可变。
3. Revision、Generation 和 Content Hash 必须独立管理。
4. Scene Transaction 采用原子提交和失败回滚。
5. 默认使用乐观并发控制，冲突默认拒绝。
6. ChangeSet 表达场景变化事实，不直接承担渲染命令职责。
7. Snapshot Hash 必须基于版本化规范化序列化协议。
8. Worker 只能消费稳定、可序列化且带有版本身份的场景数据。

**当前规范状态：Proposed。**

在完成 Snapshot、Transaction、Hash 和并发测试设计评审后，再将规范状态调整为 Frozen。