# GAQ-09-04：Scene Model、Snapshot 与事务测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-04 |
| 规范名称 | Scene Model、Snapshot 与事务测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-03-01 ～ GAQ-03-05、GAQ-09-01、GAQ-09-02、GAQ-09-03 |
| 后续规范 | GAQ-09-05 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Scene Model、Scene Graph、Scene Snapshot、Scene Transaction、Scene ChangeSet 和 Dependency Invalidation 的专项测试体系。

本规范重点保证：

1. Scene 结构合法且引用关系完整。
2. Scene Graph 的层级和节点操作正确。
3. Snapshot 具有不可变性和稳定身份。
4. Scene Revision 与 Content Hash 语义明确。
5. Transaction 具有原子性、一致性和隔离边界。
6. 并发事务冲突能够正确检测。
7. ChangeSet 能够准确表达实际变化。
8. Dependency Graph 能够正确传播失效。
9. Transform 和空间计算满足数学约束。
10. 增量更新不会污染历史 Snapshot。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Structural Integrity | Scene 结构始终合法 |
| Snapshot Immutability | 已提交 Snapshot 不可变 |
| Transaction Atomicity | 事务提交必须原子化 |
| Version Correctness | 版本身份具有明确语义 |
| Change Accuracy | ChangeSet 必须反映真实变化 |
| Dependency Correctness | 依赖关系与失效传播正确 |
| Conflict Safety | 并发冲突不得静默覆盖 |
| Reproducibility | 测试结果能够复现 |

### 1.3 测试边界

本规范负责 Scene 领域模型及事务机制的测试。

不负责：

- 六层领域算法内部正确性，由 GAQ-09-02 负责。
- Semantic Pipeline 执行编排，由 GAQ-09-03 负责。
- Render Graph 和 Renderer 输出，由 GAQ-09-05 负责。
- Worker 并发调度，由 GAQ-09-06 负责。

---

## 2. Scene 测试架构

### 2.1 测试对象

| 组件 | 核心验证内容 |
|---|---|
| Scene | 场景根对象及元数据 |
| SceneNode | 节点结构与身份 |
| SceneGraph | 父子关系和遍历 |
| SceneComponent | 组件关联和约束 |
| SceneTransform | 局部与世界变换 |
| SceneSnapshot | 不可变性与版本 |
| SceneTransaction | 更新、提交和回滚 |
| SceneChangeSet | 变化识别和差异 |
| DependencyGraph | 依赖关系 |
| Invalidation Planner | 失效传播和计划生成 |

### 2.2 测试目录

建议结构：

```text
tests/
  scene/
    model/
    graph/
    snapshot/
    transaction/
    concurrency/
    changeset/
    dependency/
    invalidation/
    transform/
    regression/
  fixtures/
    scenes/
    snapshots/
    transactions/
    dependencies/
```

### 2.3 测试基础设施

必须具备：

- Scene Fixture Builder。
- Snapshot Fixture Builder。
- Transaction Test Harness。
- Dependency Graph Generator。
- Transform Assertion。
- Snapshot Diff Assertion。
- Version Assertion。
- Concurrency Test Coordinator。

测试必须使用隔离的 Scene Store，不得修改真实应用共享状态。

---

## 3. Scene Model 测试

### 3.1 Scene 基础结构

验证：

- Scene ID 唯一。
- 根节点存在。
- Scene Metadata 符合 Schema。
- Scene Version 合法。
- Scene Settings 类型正确。
- 节点集合与根节点关系完整。
- 不存在未声明的孤立节点。

### 3.2 SceneNode 测试

必须覆盖：

- Node ID 唯一性。
- Node Type 有效性。
- Parent ID 引用有效性。
- Child IDs 与父子关系一致。
- Component 集合合法。
- Transform 合法。
- 可见性和透明度参数合法。
- 绘制顺序参数符合契约。

### 3.3 Component 测试

验证：

- Component ID 与类型正确。
- 同一节点上的 Component 冲突策略明确。
- 必需字段完整。
- Component Version 可识别。
- Component 引用有效。
- 不支持的 Component 类型得到明确拒绝。

### 3.4 模型不变量

必须保证：

1. 每个 Scene 只有一个根节点。
2. 根节点不能拥有父节点。
3. 非根节点最多只有一个父节点。
4. 父子关系双向一致。
5. 不存在节点自引用。
6. 不存在层级循环。
7. Node ID 在 Scene 内唯一。
8. 已提交 Scene 不包含非法引用。

### 3.5 非法结构测试

覆盖：

- 空 Scene。
- 缺失根节点。
- 多根节点。
- 重复 Node ID。
- 父节点不存在。
- 子节点不存在。
- 父子关系不一致。
- 自引用。
- 多节点循环。
- 孤立节点。
- 无效 Component。
- 无效 Transform。

每种非法状态必须有明确验证错误，不能依靠运行时遍历异常暴露。

---

## 4. Scene Graph 测试

### 4.1 节点插入

验证：

- 新节点能够正确插入。
- 父节点存在。
- Node ID 不冲突。
- Child ID 与 Parent ID 同步更新。
- 插入位置符合顺序策略。
- 插入失败时原图保持不变。

### 4.2 节点移动

测试三种移动策略：

| 策略 | 预期行为 |
|---|---|
| Preserve Local | 保留局部变换 |
| Preserve World | 保持世界空间位置和变换 |
| Reset Local | 重置局部变换 |

验证移动前后的父子关系、世界变换和节点顺序。

### 4.3 节点删除

测试：

- Cascade Delete。
- Reparent Children。
- Reject If Has Children。

必须验证：

- 删除范围准确。
- 引用关系完整。
- 被删除节点不再被遍历。
- 子节点按指定策略处理。
- 删除失败不产生部分修改。

### 4.4 节点重排

验证：

- 同一父节点下的顺序调整。
- 不同父节点移动。
- 重复排序操作。
- 无效位置。
- 顺序稳定性。

### 4.5 图遍历

至少覆盖：

- DFS。
- BFS。
- Ancestors。
- Descendants。
- Path。
- Depth。
- Subtree。

验证：

- 节点不重复访问。
- 遍历顺序符合算法定义。
- 深层树不会导致错误结果。
- 非法图能够被识别。
- 查询结果不修改 Scene。

### 4.6 Instance 与 Reference

验证：

- Instance 引用有效。
- Source Definition 存在。
- Instance Override 优先级正确。
- 嵌套 Instance 不形成循环。
- Reference 版本策略正确。
- Unresolved、Resolved、Stale、Failed 等状态能够准确表达。

---

## 5. Scene Snapshot 测试

### 5.1 Snapshot 不可变性

这是本规范最重要的测试对象之一。

必须验证：

- Snapshot 创建后不可直接修改。
- 后续 Transaction 不改变旧 Snapshot。
- 共享数据结构不会被外部引用修改。
- Snapshot Reader 不暴露可变内部对象。
- Snapshot 序列化不会产生隐藏状态变化。

### 5.2 Snapshot Identity

必须区分：

| 身份 | 语义 |
|---|---|
| Scene ID | 场景身份 |
| Revision | 提交版本 |
| Content Hash | 内容指纹 |
| Generation | 运行代次 |
| Snapshot ID | Snapshot 实例身份 |

测试必须验证这些身份不能互相替代。

### 5.3 Revision 测试

验证：

- 新的有效提交产生新 Revision。
- No-op Transaction 默认不增加 Revision。
- 回滚不增加 Revision。
- 提交失败不增加 Revision。
- Revision 单调递增。
- 不同 Scene 的 Revision 相互独立。

### 5.4 Content Hash 测试

验证：

- 相同规范化内容产生相同 Hash。
- 内容变化能够改变 Hash。
- 与内容无关的运行时元数据不应意外改变 Hash。
- 属性顺序和序列化顺序不能造成无意义差异。
- Hash 算法和规范化版本必须可识别。

若 Hash 仅用于快速比较，必须通过完整内容比较处理潜在碰撞风险。

### 5.5 结构共享测试

当 Snapshot 使用 Structural Sharing 或 Copy-on-Write 时，必须验证：

- 未修改节点可以安全共享。
- 修改节点不会污染旧 Snapshot。
- 共享组件具有正确引用语义。
- 共享资源释放不会影响其他 Snapshot。
- 深层嵌套结构不会产生隐式可变共享。

### 5.6 Snapshot 生命周期

验证：

- 创建。
- 读取。
- 保留。
- 派生。
- 替换。
- 释放。

Snapshot 释放不得影响仍持有合法引用的其他使用者。

---

## 6. Scene Transaction 测试

### 6.1 事务模型

Transaction 必须具有明确状态：

- Created。
- Active。
- Validating。
- Committing。
- Committed。
- RollingBack。
- RolledBack。
- Failed。

非法状态转换必须被拒绝。

### 6.2 事务基本操作

覆盖：

- Add Node。
- Remove Node。
- Move Node。
- Update Component。
- Update Transform。
- Update Settings。
- Update Metadata。
- Update Reference。
- Update Dependency。

### 6.3 原子性测试

必须验证：

1. 所有修改成功时完整提交。
2. 任一必需修改失败时不产生部分提交。
3. 验证失败不改变原 Snapshot。
4. 提交失败不改变原 Snapshot。
5. 回滚恢复事务前状态。
6. 事务临时对象不会泄漏到已提交状态。

### 6.4 一致性测试

提交前必须验证：

- Scene Graph 合法。
- Component 合法。
- Reference 合法。
- Transform 合法。
- Dependency 合法。
- 领域约束满足。

提交后 Snapshot 必须满足所有 Scene Invariant。

### 6.5 隔离测试

事务修改不得提前暴露给其他 Snapshot Reader。

测试必须覆盖：

- 事务执行期间读取旧 Snapshot。
- 提交前并发读取。
- 提交后读取新 Snapshot。
- 事务回滚后读取。
- 多个事务读取相同基准 Snapshot。

### 6.6 事务操作日志

验证：

- 操作顺序。
- 操作目标。
- 操作参数。
- 操作版本。
- 操作失败记录。
- 操作日志与最终 Snapshot Diff 一致。

操作日志不能替代最终 Snapshot Diff。

---

## 7. 并发事务与冲突测试

### 7.1 并发模型

默认采用乐观并发控制。

每个事务记录其基准 Snapshot 或 Revision。

### 7.2 冲突场景

必须覆盖：

- 两个事务修改同一节点。
- 两个事务修改不同节点。
- 一个事务删除节点，另一个事务修改该节点。
- 一个事务移动节点，另一个事务移动其子节点。
- 两个事务修改同一 Component。
- 两个事务修改不同 Settings。
- 一个事务修改依赖，另一个事务使用旧依赖。

### 7.3 冲突策略

默认冲突策略为 Reject。

可选策略包括：

- Rebase。
- Explicit Merge。
- Domain-specific Merge。

不得默认执行无条件 Last-write-wins。

### 7.4 并发测试结果

必须验证：

- 冲突被正确识别。
- 冲突信息具有目标对象。
- 事务失败不污染已提交状态。
- 不发生丢失更新。
- 不发生重复 Revision。
- 不发生部分提交。
- 合并结果仍满足 Scene Invariant。

### 7.5 并发确定性

并发测试应通过可控调度器安排执行顺序。

禁止依靠随机 `setTimeout` 猜测并发时序。

---

## 8. SceneChangeSet 测试

### 8.1 ChangeSet 定义

ChangeSet 以两个 Snapshot 为比较边界：

\[
ChangeSet = Diff(Snapshot_{old}, Snapshot_{new})
\]

必须保证：

- 来源 Snapshot 明确。
- 目标 Snapshot 明确。
- Scene ID 一致。
- Revision 关系合法。
- Change 记录具有稳定身份。

### 8.2 变化分类

至少覆盖：

- Node Added。
- Node Removed。
- Node Updated。
- Component Added。
- Component Removed。
- Component Updated。
- Transform Changed。
- Geometry Changed。
- Dependency Changed。
- Settings Changed。
- Metadata Changed。
- Reference Changed。
- Resource Changed。

### 8.3 Diff 正确性

必须验证：

- 新增节点识别正确。
- 删除节点识别正确。
- 修改节点识别正确。
- 未修改节点不产生 Change。
- 属性级 Diff 准确。
- Component 级 Diff 准确。
- 结构变化和属性变化不混淆。

### 8.4 No-op 测试

当两个 Snapshot 的规范化内容相同：

- ChangeSet 应为空。
- Change Summary 应反映无变化。
- 不应产生虚假的资源失效。
- 不应触发不必要的语义重算。

### 8.5 ChangeSet 合并

验证：

| 变化序列 | 合并结果 |
|---|---|
| Added → Updated | Added |
| Added → Removed | No Change |
| Updated → Updated | Updated |
| Updated → Removed | Removed |
| Removed → Added | 按身份和重建策略处理 |

合并结果必须与最终 Snapshot Diff 保持一致。

### 8.6 Diff 与操作日志一致性

事务操作日志可以帮助构建 ChangeSet，但最终 ChangeSet 必须能够通过 Snapshot Diff 验证。

若两者不一致，必须产生诊断信息。

---

## 9. Dependency Graph 测试

### 9.1 依赖方向

必须遵循：

`sourceId depends-on targetId`

即 source 是依赖方，target 是被依赖方。

测试必须防止依赖方向颠倒。

### 9.2 依赖模型

覆盖：

- Dependency ID。
- Source ID。
- Target ID。
- Dependency Kind。
- Invalidation Policy。
- Version Constraint。
- Dependency Metadata。

### 9.3 依赖结构

验证：

- Source 和 Target 存在。
- 依赖 ID 唯一。
- 重复依赖处理正确。
- 依赖类型合法。
- 依赖版本约束有效。
- 不允许的循环依赖能够识别。

### 9.4 依赖查询

验证：

- Direct Dependencies。
- Direct Dependents。
- Transitive Dependencies。
- Transitive Dependents。
- Dependency Path。
- Topological Order。

查询结果必须遵循统一方向约定。

### 9.5 依赖变更

覆盖：

- 新增依赖。
- 删除依赖。
- 修改依赖类型。
- 修改失效策略。
- 修改版本约束。
- 目标对象删除。

依赖变更必须触发相应验证和失效分析。

---

## 10. Invalidation Planner 测试

### 10.1 测试目标

验证 ChangeSet 到失效记录、失效计划和执行任务之间的映射。

### 10.2 失效记录

验证：

- Invalidation ID。
- Source Change。
- Affected Target。
- Invalidation Reason。
- Severity。
- Policy。
- Version。

### 10.3 传播测试

必须覆盖：

- 单级依赖。
- 多级依赖。
- 多个变化源。
- 多条依赖路径。
- 重复失效。
- 无关节点。
- 循环依赖。
- 依赖目标缺失。

### 10.4 计划生成

验证：

- 失效对象集合准确。
- 必需任务完整。
- 不相关任务不被创建。
- 任务依赖顺序正确。
- 重复任务合理合并。
- Plan 与 ChangeSet 具有来源关联。

### 10.5 计算策略

必须验证：

- No-op。
- Targeted Recompute。
- Incremental Recompute。
- Full Recompute。

Full Recompute 作为安全降级策略时，必须明确记录降级原因。

### 10.6 计划与执行分离

必须区分：

- Invalidation Detected。
- Plan Created。
- Task Scheduled。
- Task Executed。
- Result Committed。

测试不得将 Plan Created 标记为 Recompute Completed。

---

## 11. Transform 与空间计算测试

### 11.1 测试对象

- Local Transform。
- Parent Transform。
- World Transform。
- View Transform。
- Device Transform。
- Matrix3。
- Local Bounds。
- World Bounds。
- Visual Bounds。

### 11.2 矩阵组合

按照 GAQ-03-04 的约定：

\[
M_{world}(node)=M_{world}(parent)\cdot M_{local}(node)
\]

测试必须验证：

- 根节点变换。
- 父子变换。
- 多级嵌套。
- 复合旋转。
- 非均匀缩放。
- 负缩放。
- 斜切。
- Pivot。

### 11.3 坐标转换

验证：

- Local → World。
- World → Local。
- World → View。
- View → Device。
- 逆变换。
- 复合坐标转换。

对于可逆变换：

\[
M^{-1}(M(p))\approx p
\]

奇异矩阵必须有明确的失败或降级行为。

### 11.4 Bounds 测试

覆盖：

- Local Bounds。
- World Bounds。
- Visual Bounds。
- 旋转对象。
- 非均匀缩放。
- 负缩放。
- 空几何。
- 零尺寸。
- 复合 Path。

### 11.5 Transform 缓存

验证：

- 缓存命中。
- 缓存失效。
- 父节点变化传播。
- 子树变化传播。
- Snapshot 变化后的缓存隔离。
- 旧版本缓存不污染新版本。

---

## 12. 序列化与恢复测试

### 12.1 序列化

验证：

- Scene Schema。
- Snapshot Schema。
- Scene Version。
- Component Version。
- Reference Version。
- Dependency Version。
- Transform 数据。
- 领域配置数据。

### 12.2 往返测试

对于支持无损往返的对象：

\[
Deserialize(Serialize(S))\approx S
\]

必须明确哪些运行时数据不属于持久化内容。

### 12.3 兼容性测试

覆盖：

- 当前版本读取。
- 旧版本迁移。
- 缺失可选字段。
- 未知字段。
- 未知 Component。
- 不支持的 Schema Version。
- 不兼容 Reference。

### 12.4 恢复测试

验证：

- 从有效 Snapshot 恢复。
- 从损坏数据拒绝恢复。
- 迁移失败不覆盖原始数据。
- 恢复后的 Scene Invariant 全部满足。
- 恢复后 Revision 和 Snapshot Identity 按持久化策略处理。

---

## 13. 性质测试与故障注入

### 13.1 Property-based Testing

优先验证：

- Scene Graph 插入后结构合法。
- 合法移动后结构合法。
- 删除后无悬空父子引用。
- Snapshot 不可变。
- Transaction 回滚后内容一致。
- ChangeSet 与 Snapshot Diff 一致。
- Dependency 查询方向正确。
- Transform 逆变换正确。

### 13.2 故障注入

在以下位置注入故障：

- Node Creation。
- Component Validation。
- Transform Update。
- Snapshot Construction。
- Snapshot Commit。
- Hash Generation。
- Dependency Resolution。
- ChangeSet Generation。
- Resource Acquisition。
- Serialization。

验证故障后系统状态仍满足约束。

### 13.3 随机图生成

随机生成合法和非法 Scene Graph。

必须记录：

- Seed。
- 节点数量。
- 最大深度。
- Component 类型。
- 依赖数量。
- 生成约束。

失败样本必须支持缩减和复现。

---

## 14. 测试覆盖与质量门禁

### 14.1 覆盖重点

| 对象 | 重点覆盖 |
|---|---|
| Scene Model | 字段、结构和不变量 |
| Scene Graph | 插入、移动、删除、遍历 |
| Snapshot | 不可变性、版本、Hash |
| Transaction | 原子性、回滚、冲突 |
| ChangeSet | Diff、合并、No-op |
| Dependency | 方向、循环、查询 |
| Invalidation | 传播、计划、降级 |
| Transform | 矩阵、坐标、Bounds |

### 14.2 高风险测试

以下测试必须纳入 PR 质量门禁：

- Snapshot 不可变性。
- Transaction 原子性。
- 并发事务冲突。
- ChangeSet 正确性。
- Dependency 方向。
- Invalidation 传播。
- Transform 缓存失效。
- 过期 Snapshot 隔离。

### 14.3 质量证据

每项核心 Scene 规则必须关联：

- Specification ID。
- Domain Rule ID。
- Implementation Symbol。
- Test Case ID。
- Test Run ID。
- Verification Status。

---

## 15. 验收标准

### 15.1 Scene Model 与 Graph

- [ ] SNT-001：Scene 基础结构验证完整。
- [ ] SNT-002：根节点唯一性得到验证。
- [ ] SNT-003：Node ID 唯一性得到验证。
- [ ] SNT-004：父子关系一致性得到验证。
- [ ] SNT-005：非法层级循环能够识别。
- [ ] SNT-006：节点插入操作具有原子性。
- [ ] SNT-007：节点移动策略得到验证。
- [ ] SNT-008：节点删除策略得到验证。
- [ ] SNT-009：节点遍历结果正确。
- [ ] SNT-010：Instance 与 Reference 规则得到验证。

### 15.2 Snapshot

- [ ] SNT-011：Snapshot 不可变性得到验证。
- [ ] SNT-012：旧 Snapshot 不受新事务影响。
- [ ] SNT-013：Revision 单调递增。
- [ ] SNT-014：No-op 不增加 Revision。
- [ ] SNT-015：Content Hash 规范化策略得到验证。
- [ ] SNT-016：Structural Sharing 不产生可变污染。
- [ ] SNT-017：Snapshot 生命周期和资源引用正确。

### 15.3 Transaction 与并发

- [ ] SNT-018：Transaction 状态机得到验证。
- [ ] SNT-019：事务原子性得到验证。
- [ ] SNT-020：事务回滚得到验证。
- [ ] SNT-021：事务提交前后读取隔离正确。
- [ ] SNT-022：并发冲突能够识别。
- [ ] SNT-023：不存在丢失更新。
- [ ] SNT-024：默认冲突策略为 Reject。
- [ ] SNT-025：失败事务不产生部分提交。

### 15.4 ChangeSet 与 Dependency

- [ ] SNT-026：Snapshot Diff 正确。
- [ ] SNT-027：No-op ChangeSet 正确。
- [ ] SNT-028：ChangeSet 合并正确。
- [ ] SNT-029：操作日志与最终 Diff 可校验。
- [ ] SNT-030：Dependency 方向符合统一约定。
- [ ] SNT-031：Dependency Graph 循环检测正确。
- [ ] SNT-032：依赖查询结果正确。
- [ ] SNT-033：Invalidation 传播完整且无多余失效。

### 15.5 Transform 与持久化

- [ ] SNT-034：World Transform 组合正确。
- [ ] SNT-035：坐标转换和逆变换正确。
- [ ] SNT-036：Bounds 计算正确。
- [ ] SNT-037：Transform 缓存失效正确。
- [ ] SNT-038：Scene 序列化往返正确。
- [ ] SNT-039：Schema 版本迁移策略得到验证。
- [ ] SNT-040：故障注入后 Scene 状态保持合法。

---

## 16. 分阶段实施计划

### Phase 1：Scene Model 与 Graph

建立 Scene、Node、Component 和 Graph 结构测试。

### Phase 2：Snapshot 与 Version

建立 Snapshot 不可变性、Revision、Hash 和结构共享测试。

### Phase 3：Transaction 与 Concurrency

建立事务状态机、原子性、回滚、并发冲突和隔离测试。

### Phase 4：ChangeSet 与 Invalidation

建立 Snapshot Diff、ChangeSet 合并、Dependency Graph 和失效传播测试。

### Phase 5：Transform 与 Persistence

建立空间计算、缓存失效、序列化、迁移和故障注入测试。

---

## 17. 禁止事项

1. 禁止修改已提交 Snapshot 的内部数据。
2. 禁止通过共享可变对象实现 Snapshot 复用。
3. 禁止事务失败后保留部分已提交修改。
4. 禁止默认使用无条件 Last-write-wins。
5. 禁止把 Revision、Content Hash、Generation 混为一谈。
6. 禁止仅依据事务操作日志生成最终 ChangeSet。
7. 禁止反转 Dependency Graph 的依赖方向。
8. 禁止把失效检测和实际重算混为一谈。
9. 禁止旧 Snapshot 的缓存结果污染新 Snapshot。
10. 禁止使用随机延迟模拟并发正确性。
11. 禁止忽略 Transform 的奇异矩阵和数值退化情况。
12. 禁止通过更新测试预期值掩盖真实结构缺陷。
13. 禁止将 Scene 测试替代 Semantic Pipeline 测试。
14. 禁止将 Proposed 规范视为已通过实际验证。

---

## 18. 架构决策记录（ADR）

### ADR-SNT-001：Scene Snapshot 不可变

**决策：** 已提交 Snapshot 必须保持不可变，后续修改通过新事务生成新 Snapshot。

### ADR-SNT-002：事务提交必须原子化

**决策：** 所有事务修改在完整验证后提交，失败不得产生部分状态变化。

### ADR-SNT-003：乐观并发控制

**决策：** 默认使用基于 Snapshot/Revision 的乐观并发控制，冲突默认拒绝。

### ADR-SNT-004：ChangeSet 以 Snapshot Diff 为最终依据

**决策：** 事务操作日志仅用于辅助，最终变化必须能够通过 Snapshot Diff 校验。

### ADR-SNT-005：依赖方向统一

**决策：** `sourceId depends-on targetId`，所有查询和失效传播遵循该方向。

### ADR-SNT-006：失效计划与执行分离

**决策：** Invalidation Planner 只负责识别影响和生成计划，不代表计算已经完成。

### ADR-SNT-007：Transform 计算遵循统一矩阵约定

**决策：** 测试严格遵循 GAQ-03-04 的矩阵组合、坐标空间和容差约定。

### ADR-SNT-008：持久化数据与运行时状态分离

**决策：** Snapshot 序列化不得隐式持久化 Canvas、GPU、Worker 等运行时资源对象。

---

## 19. 冻结建议

建议将本规范确立为 Scene 数据层和事务机制的质量基线。

建议冻结：

1. Scene Graph 必须满足结构不变量。
2. 已提交 Snapshot 必须不可变。
3. Revision、Content Hash、Generation 必须具有独立语义。
4. Transaction 必须具有原子性。
5. 并发事务冲突默认拒绝。
6. ChangeSet 必须通过 Snapshot Diff 验证。
7. Dependency 方向必须统一。
8. Invalidation Plan 与实际执行必须分离。
9. Transform 必须遵循统一矩阵约定。
10. 持久化与运行时资源必须分离。

**当前状态：V1.0 / Proposed。**

本规范定义测试要求，不代表 Scene Model、事务系统或并发机制已经完成实现和验证。

---

## 20. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 已生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 已生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 本篇完成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 待生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 待生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 4 篇，剩余 6 篇。**

下一篇：GAQ-09-05《Render Graph 与 Renderer 一致性测试规范》。