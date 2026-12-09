# GAQ-06-03：CPU 性能优化与计算效率治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-03 |
| 规范名称 | CPU 性能优化与计算效率治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 所属系列 | GAQ-06 性能与资源管理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-01 系列、GAQ-02 系列、GAQ-03 系列、GAQ-04 系列、GAQ-05 系列、GAQ-06-01、GAQ-06-02 |

---

## 1. 概述

### 1.1 建设背景

Generative Geometric Art Engine 的 CPU 计算负载主要来自：

- Geometry 对象和路径生成。
- Pattern 图案结构生成。
- Layout 空间布局与约束计算。
- Motion 时间驱动属性更新。
- Color 色彩计算与调色板分配。
- Material 材质参数计算。
- Scene Graph 遍历与 Transform 传播。
- Scene Snapshot、ChangeSet 与依赖失效分析。
- Render Graph 编译和 Pass 调度。
- Renderer 命令构建与状态转换。
- Worker Task 调度、消息处理和数据转换。
- 资源创建、索引维护和缓存管理。

这些计算具有不同的复杂度、数据规模和执行特征。仅通过增加 Worker 数量或减少绘制指令，无法系统性解决 CPU 性能问题。

本规范建立 CPU 性能优化体系，重点解决算法复杂度、重复计算、数据结构开销、内存访问效率、任务粒度和主线程阻塞等问题。

### 1.2 建设目标

1. 建立 CPU 计算成本模型。
2. 建立热点识别和优化优先级机制。
3. 规范算法复杂度与数据规模之间的关系。
4. 优化六层语义计算效率。
5. 建立 Scene 和 Pipeline 的增量计算机制。
6. 规范数据结构、内存局部性与对象分配。
7. 建立批处理和任务分解机制。
8. 规范主线程与 Worker 的计算职责。
9. 降低重复计算、无效遍历和过度调度。
10. 建立优化前后可验证的性能验收体系。

### 1.3 非目标

本规范不负责：

- GPU Shader 和 GPU Pass 优化，归属 GAQ-06-04。
- 资源生命周期和缓存淘汰策略的完整定义，归属 GAQ-06-05。
- 动态质量控制策略，归属 GAQ-06-06。
- 性能基准测试体系的完整治理，归属 GAQ-06-07。
- 修改六层语义的业务定义。
- 以降低视觉质量作为默认性能优化手段。
- 以增加线程数量作为解决所有性能问题的通用方法。

---

## 2. CPU 性能治理原则

### 2.1 先测量，再优化

任何重要优化必须具备：

- 可复现的性能问题。
- 明确的热点位置。
- 可量化的优化目标。
- 优化前基线。
- 优化后测量。
- 正确性验证。
- 资源成本评估。

不得仅凭代码复杂程度或主观感受认定某段代码是性能瓶颈。

### 2.2 算法优先于微优化

优化优先级：

1. 消除不必要的计算。
2. 降低算法复杂度。
3. 避免重复计算。
4. 使用增量计算。
5. 优化数据结构和访问方式。
6. 优化对象分配和内存访问。
7. 优化函数调用和局部代码。
8. 最后考虑低层微优化。

### 2.3 语义正确性优先

优化不得改变：

- Geometry 的数学定义。
- Pattern 的结构语义。
- Layout 的空间约束语义。
- Motion 的时间语义。
- Color 的色彩空间语义。
- Material 的视觉材质语义。
- Scene Snapshot 的不可变性。
- Pipeline 的确定性要求。

如果某项优化会改变计算结果，必须定义误差范围、适用条件和明确的兼容策略。

### 2.4 复杂度与可维护性平衡

不得为了局部性能引入无法解释的复杂缓存、隐式状态或难以验证的并发机制。

性能优化必须保持架构边界清晰。

### 2.5 以端到端收益为准

局部函数更快不代表整个 Runtime 更快。

必须区分：

- 局部计算收益。
- Pipeline 总耗时变化。
- Frame 总耗时变化。
- 主线程响应性变化。
- Worker 调度成本变化。
- 内存和资源成本变化。

---

## 3. CPU 计算成本模型

### 3.1 成本组成

CPU 计算成本由以下部分构成：

| 成本类别 | 说明 |
|---|---|
| Algorithm Cost | 算法本身的计算复杂度 |
| Traversal Cost | 节点、对象、图结构遍历 |
| Allocation Cost | 对象、数组和临时结构分配 |
| Memory Access Cost | 数据读取、写入与缓存局部性 |
| Serialization Cost | 数据序列化和结构化克隆 |
| Scheduling Cost | 任务创建、排队和调度 |
| Synchronization Cost | 锁、消息等待和同步协调 |
| Conversion Cost | 数据格式和坐标空间转换 |
| Validation Cost | 输入验证、状态检查和一致性校验 |
| Garbage Collection Cost | 垃圾回收带来的运行时成本 |

### 3.2 总成本模型

对一个 CPU 任务，可以使用以下概念模型：

\[
T_{total} =
T_{algorithm} +
T_{traversal} +
T_{allocation} +
T_{conversion} +
T_{scheduling} +
T_{serialization} +
T_{other}
\]

该公式用于成本分析，不意味着所有阶段在实际执行中都完全串行。

对于并行任务，还必须考虑：

- 并行执行时间。
- 任务分发时间。
- 数据传输时间。
- 同步等待时间。
- 负载不均衡。
- 任务尾延迟。

### 3.3 计算规模模型

每个重要计算模块应识别主要输入规模：

| 模块 | 规模变量 |
|---|---|
| Geometry | 顶点数、路径命令数、几何对象数 |
| Pattern | 图案单元数、递归深度、生成规则数 |
| Layout | 对象数、约束数、空间关系数 |
| Motion | 动画对象数、属性数、更新频率 |
| Color | 颜色节点数、渐变采样数、调色板大小 |
| Material | 材质数量、属性数量、纹理参数数量 |
| Scene | 节点数、深度、依赖数量 |
| Render Graph | Pass 数、依赖边数、资源引用数 |
| Worker | 任务数、负载大小、消息数量 |

算法设计必须说明输入规模与主要时间、空间成本之间的关系。

### 3.4 复杂度分级

建议使用以下复杂度分类：

| 复杂度 | 示例 | 治理要求 |
|---|---|---|
| O(1) | 固定字段读取 | 常规实现 |
| O(log n) | 平衡树查询 | 评估索引维护成本 |
| O(n) | 单次遍历 | 控制遍历次数 |
| O(n log n) | 排序 | 优先避免重复排序 |
| O(n²) | 全量两两比较 | 必须评估替代算法 |
| O(n³) | 三重规模相关循环 | 必须说明必要性和适用规模 |
| Exponential | 指数搜索 | 必须限制输入规模并提供保护 |

复杂度本身不能独立决定性能优劣，还需结合数据规模、常数因子和实际测量。

---

## 4. 性能热点识别

### 4.1 热点分类

统一分类：

- Hot Algorithm：算法计算热点。
- Hot Traversal：重复遍历热点。
- Hot Allocation：对象分配热点。
- Hot Conversion：格式转换热点。
- Hot Scheduling：任务调度热点。
- Hot Serialization：数据传输热点。
- Hot Synchronization：同步等待热点。
- Hot GC：垃圾回收相关热点。

### 4.2 热点优先级

建议根据以下因素确定优化优先级：

\[
Priority = Impact \times Frequency \times Cost \times Confidence
\]

其中：

- Impact：对用户可感知性能的影响。
- Frequency：发生频率。
- Cost：单次或累计成本。
- Confidence：测量证据的可信程度。

该模型用于辅助排序，不是严格的性能预测公式。

### 4.3 热点证据

热点报告至少包括：

- 模块名称。
- 函数或任务名称。
- 输入规模。
- 调用次数。
- P50/P95/P99 耗时。
- 累计耗时。
- 关联 Trace。
- 主要数据分配。
- 依赖模块。
- 测量环境。
- 数据质量标记。

### 4.4 优化决策

每个 P0/P1 热点应形成优化记录：

```ts
interface CpuOptimizationRecord {
  id: string;
  module: string;
  target: string;

  problem: string;
  evidence: string[];

  baseline: CpuPerformanceBaseline;

  strategy: string;

  expectedImpact: string;

  risks: string[];

  validation: string[];
}

interface CpuPerformanceBaseline {
  sampleCount: number;
  p50Ms?: number;
  p95Ms?: number;
  p99Ms?: number;
  maxMs?: number;
  inputScale: number;
}
```

---

## 5. 算法复杂度治理

### 5.1 算法评审要求

重要算法必须说明：

1. 输入规模。
2. 输出规模。
3. 时间复杂度。
4. 空间复杂度。
5. 最坏情况。
6. 典型情况。
7. 是否存在退化路径。
8. 是否可增量计算。
9. 是否适合并行。
10. 是否有规模上限。

### 5.2 避免重复全量计算

优先检查：

- 同一场景在一次 Runtime 周期内被重复遍历。
- 相同几何参数被重复计算。
- 相同 Layout 约束被重复求解。
- 相同颜色插值被重复执行。
- 同一 Transform 被重复分解。
- 同一 Render Graph 被重复编译。
- 相同资源描述被重复转换。

### 5.3 避免不必要的高复杂度算法

例如，若算法通过全量两两比较判断空间冲突：

\[
T(n)=O(n^2)
\]

应评估：

- 空间网格索引。
- Sweep Line。
- R-Tree。
- Bounding Volume Hierarchy。
- 分区与局部比较。
- 粗筛加精确检测。

替代算法必须考虑索引建立和更新成本，不得只比较查询阶段耗时。

### 5.4 最坏情况保护

对于递归生成、约束求解、路径处理等可能出现规模爆炸的任务，必须提供：

- 最大输入规模。
- 最大递归深度。
- 最大迭代次数。
- 最大执行时间或任务预算。
- 取消机制。
- 资源消耗上限。

超限时应返回结构化错误或明确的部分结果，不得无限执行。

---

## 6. 六层语义计算优化

### 6.1 Geometry Layer

重点优化：

- 顶点和路径命令生成。
- 几何变换。
- 曲线细分。
- Bounds 计算。
- 几何有效性检查。
- 复杂路径处理。

建议策略：

- 对重复几何参数使用明确的缓存键。
- 避免在循环中重复创建临时点和矩阵。
- 将独立几何对象的计算拆分为批次。
- 对曲线细分采用误差驱动策略。
- 使用适合数据规模的空间索引。
- 区分几何拓扑变化和纯 Transform 变化。

几何精度不得因性能优化而无条件降低。

### 6.2 Pattern Layer

重点优化：

- 图案单元展开。
- 递归图案生成。
- 对称和重复结构。
- 参数插值。
- 规则求值。

建议策略：

- 优先使用参数化 Pattern Definition。
- 避免过早物化大量重复对象。
- 使用结构共享表达重复子结构。
- 为递归深度设置保护。
- 对确定性图案支持稳定缓存。
- 对大规模重复图案评估批量生成。

Pattern 的语义结构与最终几何展开结果必须分离。

### 6.3 Layout Layer

重点优化：

- 对象定位。
- 空间约束求解。
- 排列和分布。
- 对齐和间距计算。
- 碰撞检测。

建议策略：

- 只重算受影响的布局区域。
- 将空间查询与布局求解分离。
- 复用稳定的空间索引。
- 对约束依赖建立显式图。
- 避免无意义的全量排序。
- 对复杂布局求解设置迭代预算。

布局结果必须保持确定性或明确声明其非确定性来源。

### 6.4 Motion Layer

重点优化：

- 时间采样。
- 动画曲线计算。
- 属性更新。
- 关键帧插值。
- 动画依赖传播。

建议策略：

- 使用统一 Animation Clock。
- 避免每个动画对象创建独立计时器。
- 对静止对象跳过无效更新。
- 使用脏属性集合限制更新范围。
- 将时间采样与场景提交分离。
- 避免重复计算相同时间点的插值结果。

Motion 更新不能通过丢失时间语义来换取性能。

### 6.5 Color Layer

重点优化：

- 颜色空间转换。
- 调色板查找。
- 渐变采样。
- 色彩插值。
- 批量色彩分配。

建议策略：

- 明确颜色空间和转换边界。
- 对稳定调色板建立索引。
- 对重复渐变参数复用采样数据。
- 避免在像素级循环中重复进行高成本颜色空间转换。
- 在保持精度的前提下评估批量处理。

不得混淆 Linear sRGB、sRGB、OKLab 和 OKLCH 的计算语义。

### 6.6 Material Layer

重点优化：

- 材质参数规范化。
- 渐变和纹理描述处理。
- 描边参数计算。
- 阴影和滤镜配置转换。
- 材质状态比较。

建议策略：

- 对不可变材质描述使用结构共享。
- 使用规范化 Material Key。
- 避免重复转换相同材质参数。
- 将 CPU 材质描述与 GPU Shader 执行分离。
- 只更新实际发生变化的材质属性。

Material Layer 不得直接承担 GPU Shader 编译和执行职责。

---

## 7. Scene 与 Transform 计算优化

### 7.1 Scene Graph 遍历

必须避免在同一操作中无必要地重复执行完整 DFS/BFS。

可采用：

- 访问结果复用。
- 子树范围遍历。
- 稳定节点索引。
- 节点版本标记。
- 结构变更与属性变更分离。
- 按需计算 Ancestors/Descendants。

### 7.2 Transform 传播

Transform 计算应基于版本和失效标记。

建议维护：

```ts
interface TransformCacheEntry {
  nodeId: string;

  localVersion: number;
  parentWorldVersion: number;

  worldVersion: number;

  worldMatrix: Float64Array | Float32Array;

  dirty: boolean;
}
```

计算规则：

- Local Transform 未变化且父 World Transform 未变化时，可复用缓存。
- Local Transform 变化时，标记当前节点和必要的后代。
- 父节点 World Transform 变化时，后代 World Transform 需要重新验证。
- 不得因为无关节点属性变化而全场景重新计算矩阵。

### 7.3 空间索引

根据场景特征选择：

- Uniform Grid。
- Quadtree。
- R-Tree。
- BVH。
- Sorted Sweep Structure。

选择依据：

- 对象数量。
- 空间分布。
- 更新频率。
- 查询类型。
- 构建成本。
- 内存成本。

不存在适用于所有场景的唯一最优索引。

### 7.4 Bounds 缓存

Bounds 缓存应区分：

- Local Bounds。
- World Bounds。
- Visual Bounds。
- Aggregate Bounds。

缓存必须与几何版本和 Transform 版本关联。

---

## 8. 增量计算治理

### 8.1 基本原则

增量计算是 CPU 优化的主要策略之一。

系统应优先识别变化范围，而不是每次都从头计算整个场景和 Pipeline。

### 8.2 增量计算输入

以 GAQ-03-05 定义的 SceneChangeSet 和 InvalidationRecord 为基础。

增量执行至少需要：

- 原始 Snapshot。
- 新 Snapshot。
- ChangeSet。
- Dependency Graph。
- Invalidation Plan。
- 受影响节点和语义层。
- 缓存版本。

### 8.3 失效分类

| 变化类型 | 典型影响 |
|---|---|
| Geometry 参数变化 | Geometry 及其下游依赖 |
| Pattern 规则变化 | Pattern 及下游 Layout 等 |
| Layout 约束变化 | 受影响对象及空间关系 |
| Motion 时间变化 | 动态属性及下游输出 |
| Color 参数变化 | Color 与相关 Material |
| Material 参数变化 | 材质描述与渲染相关数据 |
| Transform 变化 | World Transform、Bounds 和空间索引 |
| Scene 结构变化 | 子树、依赖和相关索引 |

具体传播规则应遵循各层 Layer Contract 和 Dependency Graph。

### 8.4 增量执行策略

支持：

- Full Recompute。
- Incremental Recompute。
- Targeted Recompute。
- No-op。

默认选择原则：

1. 无变化时采用 No-op。
2. 局部变化优先 Targeted Recompute。
3. 可确定影响范围时采用 Incremental Recompute。
4. 依赖信息不足或增量成本过高时回退 Full Recompute。

### 8.5 增量与完整计算一致性

对于要求确定性的任务，应验证：

\[
Result_{incremental}
\equiv
Result_{full}
\]

等价标准可包括：

- 完全相等。
- 规范化结构相等。
- 在明确数值容差内相等。
- 视觉输出满足规定的比较阈值。

必须根据具体领域语义定义等价方式。

### 8.6 增量成本评估

增量计算并非始终优于全量计算。

可建立估算模型：

\[
C_{incremental} =
C_{changeAnalysis} +
C_{dependencyTraversal} +
C_{partialCompute} +
C_{cacheMaintenance}
\]

当预计增量成本高于全量计算时，可以选择 Full Recompute。

阈值必须通过实际测量确定。

---

## 9. 数据结构与内存访问优化

### 9.1 数据结构选择

根据操作模式选择数据结构：

| 场景 | 可选结构 |
|---|---|
| 高频随机访问 | Array、TypedArray |
| 高频顺序遍历 | Packed Array |
| 稳定 ID 查询 | Map 或专用索引 |
| 有序优先级任务 | Heap |
| 任务队列 | Ring Buffer、Deque |
| 依赖关系 | Adjacency List |
| 空间查询 | Grid、Quadtree、R-Tree、BVH |
| 固定字段对象 | 明确的结构化对象 |
| 数值矩阵运算 | TypedArray |

数据结构选择必须结合真实操作频率，而不是追求形式上的统一。

### 9.2 Array 与 TypedArray

适合 TypedArray 的场景：

- 大量数值顶点。
- 批量矩阵数据。
- 颜色分量。
- 路径坐标。
- 高频数值计算。
- Worker 数据传输。

不应为了使用 TypedArray 而强行将复杂领域对象全部扁平化。

### 9.3 AoS 与 SoA

支持两种数据组织形式：

**AoS（Array of Structures）**

```ts
interface Point {
  x: number;
  y: number;
}

const points: Point[] = [];
```

**SoA（Structure of Arrays）**

```ts
interface PointBuffer {
  x: Float32Array;
  y: Float32Array;
}
```

适用原则：

- 对象级业务操作优先考虑 AoS。
- 大规模数值批处理可评估 SoA。
- Worker 和 GPU 数据接口可采用适合传输的紧凑布局。
- 转换成本必须计入端到端性能。

### 9.4 内存局部性

优先：

- 顺序遍历。
- 连续数组访问。
- 批量读取和写入。
- 降低不必要的指针跳转。
- 减少反复构造中间集合。
- 复用已规范化的数据表示。

### 9.5 数据结构维护成本

索引和缓存本身也会消耗 CPU。

必须同时评估：

- 创建成本。
- 更新成本。
- 查询成本。
- 删除成本。
- 内存占用。
- 失效传播成本。

---

## 10. 对象分配与垃圾回收治理

### 10.1 分配热点

重点识别：

- 高频循环内创建对象。
- 每帧创建大量临时数组。
- 重复创建 Matrix、Vector。
- 频繁创建闭包和回调。
- 反复生成临时字符串。
- 频繁转换 Array 与 TypedArray。
- 无限制创建短生命周期任务对象。

### 10.2 优化策略

可以采用：

- 结构共享。
- 不可变对象复用。
- 批量结果容器。
- 可控的对象复用。
- 临时 Buffer 复用。
- TypedArray 复用。
- 避免无意义的中间数组。
- 将稳定配置与动态数据分离。

### 10.3 对象池使用原则

对象池不是默认优化方案。

只有在以下条件成立时才考虑：

1. 对象分配频率高。
2. 分配和回收成本已测量。
3. 对象生命周期明确。
4. 对象重置逻辑可靠。
5. 池容量可控。
6. 池不会造成长期内存滞留。

### 10.4 垃圾回收

不得假定 JavaScript 引擎会在确定时间执行 GC。

禁止依赖：

- 手动触发 GC 作为正常业务逻辑。
- FinalizationRegistry 作为确定性资源释放机制。
- 对象回收时机进行精确性能调度。

需要确定性释放的资源必须通过显式生命周期管理。

---

## 11. 批处理与向量化

### 11.1 批处理目标

通过合并多个相似任务降低：

- 函数调用开销。
- 调度开销。
- 数据转换开销。
- 消息传输开销。
- 中间结果创建成本。

### 11.2 批处理适用场景

- 大量独立 Geometry 生成。
- 大量 Transform 更新。
- 多个颜色插值。
- 多个相似空间查询。
- 多个 Worker Task。
- 多个相同类型资源转换。

### 11.3 Batch 模型

```ts
interface CpuBatch<TInput, TOutput> {
  batchId: string;

  operation: string;

  items: TInput[];

  maxBatchSize: number;

  executionMode:
    | "sequential"
    | "parallel"
    | "vectorized";

  execute(
    items: TInput[]
  ): Promise<TOutput[]>;
}
```

### 11.4 批处理边界

必须控制：

- 最大批次规模。
- 最大处理时间。
- 单批内存占用。
- 任务取消粒度。
- 错误隔离范围。
- 结果顺序。
- 部分失败语义。

默认建议独立项目之间保持错误隔离。

### 11.5 向量化

向量化应优先考虑：

- TypedArray。
- 连续数值数据。
- 固定计算结构。
- 批量数学操作。

不得将 JavaScript 代码简单地称为 SIMD 执行。

如果未来采用 WebAssembly SIMD 或其他平台能力，必须独立进行能力检测和结果一致性验证。

---

## 12. 主线程响应性治理

### 12.1 基本要求

主线程不仅负责执行计算，还承担：

- 用户输入响应。
- 页面布局和绘制。
- Animation Frame 调度。
- UI 状态更新。
- Runtime 协调。
- Renderer 生命周期管理。

长时间 CPU 计算会直接影响交互和帧调度。

### 12.2 长任务治理

对于可能持续较长时间的计算：

- 优先拆分为可中断任务。
- 支持协作式让出执行权。
- 将独立计算迁移到 Worker。
- 限制单次主线程工作量。
- 监控 Long Tasks。
- 支持任务取消。

### 12.3 Cooperative Scheduling

```ts
interface CooperativeTaskContext {
  shouldYield(): boolean;

  yield(): Promise<void>;

  isCancelled(): boolean;

  getRemainingBudgetMs(): number;
}
```

任务执行应支持：

```ts
async function executeCooperatively(
  context: CooperativeTaskContext
) {
  while (hasRemainingWork()) {
    processNextChunk();

    if (context.isCancelled()) {
      return;
    }

    if (context.shouldYield()) {
      await context.yield();
    }
  }
}
```

这是调度契约示例，具体让出策略由 Runtime Scheduler 实现。

### 12.4 Scheduler API

当环境提供 `scheduler.yield()` 或其他调度能力时，可以通过 Adapter 使用。

不支持时应采用兼容实现。

不得将实验性浏览器 API 作为引擎核心功能的唯一依赖。

### 12.5 帧预算

对于目标 60 FPS 的交互场景，理论帧间隔约为 16.67 ms。

这不代表 CPU 可以独占全部时间。

CPU 工作必须与浏览器布局、绘制、输入响应和其他任务共同分享主线程预算。

---

## 13. Worker 与并行计算

### 13.1 并行适用条件

适合 Worker 的任务：

- 计算密集型 Geometry 生成。
- 独立 Pattern 生成。
- 大规模 Layout 计算。
- 批量 Color 处理。
- Scene 数据分析。
- 资源预处理。
- 与 DOM 无关的数值计算。

不适合直接迁移的任务：

- 高频小任务。
- 数据传输成本明显高于计算成本的任务。
- 依赖主线程 DOM 的任务。
- 必须频繁同步访问主线程状态的任务。

### 13.2 并行成本模型

\[
T_{parallel} =
T_{dispatch} +
T_{transfer} +
T_{worker} +
T_{synchronization} +
T_{merge}
\]

只有当并行执行收益超过调度、传输和合并成本时，才应采用 Worker。

### 13.3 任务粒度

任务粒度应避免两个极端：

- 任务过小：调度和消息开销占主导。
- 任务过大：负载不均衡、取消困难、尾延迟增加。

应根据计算成本和输入规模动态选择批次大小，但不得引入不可解释的无界自适应行为。

### 13.4 数据传输

优先评估：

- Transferable ArrayBuffer。
- Transferable ImageBitmap。
- SharedArrayBuffer（满足安全条件时）。
- 紧凑 DTO。
- 只读 Snapshot。
- 增量 ChangeSet。

避免频繁传输完整 Scene Snapshot。

### 13.5 确定性

并行计算必须明确：

- 输出顺序。
- 随机数种子。
- 浮点运算差异。
- 任务失败策略。
- 结果合并顺序。
- 取消和重试语义。

对需要确定性结果的操作，应采用稳定任务排序和确定性合并策略。

---

## 14. Runtime 与 Pipeline 优化

### 14.1 Runtime

Runtime 应避免：

- 重复初始化。
- 重复读取配置。
- 重复构建相同执行计划。
- 重复创建不必要的上下文对象。
- 不必要的同步等待。

建议：

- 缓存稳定配置解析结果。
- 对执行计划建立版本。
- 使用显式生命周期管理。
- 将观测、调度和实际计算分离。

### 14.2 Pipeline

Pipeline 优化重点：

- DAG 依赖分析。
- 无变化阶段跳过。
- 独立节点并行执行。
- 相同输入结果复用。
- 减少跨 Layer 转换。
- 合并连续且兼容的操作。
- 识别关键路径。

### 14.3 Pipeline 执行计划

```ts
interface PipelineExecutionPlan {
  planId: string;

  pipelineVersion: number;

  executionMode:
    | "full"
    | "incremental"
    | "targeted"
    | "noop";

  stages: PipelineStagePlan[];

  dependencies: PipelineDependency[];
}

interface PipelineStagePlan {
  stageId: string;

  layerType: string;

  dependencies: string[];

  estimatedCost?: number;

  executionMode:
    | "main-thread"
    | "worker"
    | "auto";

  skipped: boolean;
}
```

`estimatedCost` 必须明确标记为估算值，不得与实际测量值混淆。

### 14.4 执行计划复用

只有在以下条件满足时才允许复用：

- Pipeline 结构版本一致。
- 依赖关系一致。
- 相关配置未变化。
- 执行能力满足要求。
- 失效状态允许复用。

---

## 15. 数值计算与数学精度

### 15.1 数值优化原则

数值优化不得破坏数学语义。

必须关注：

- 浮点误差累积。
- 数值稳定性。
- 矩阵条件数。
- 近似算法误差。
- 大规模求和精度。
- 坐标空间转换精度。

### 15.2 Float32 与 Float64

选择依据：

| 类型 | 适用场景 |
|---|---|
| Float64 | 高精度几何计算、矩阵分解、敏感数值算法 |
| Float32 | 大规模数值数据、适合 GPU/Worker 的批量数据 |
| Integer TypedArray | 索引、计数、离散状态 |
| Uint8ClampedArray | 像素数据 |

不得为了减少内存而统一将所有数值降为 Float32。

### 15.3 数值容差

每个允许近似的优化算法应明确：

- Absolute Tolerance。
- Relative Tolerance。
- 适用输入范围。
- 最坏误差。
- 视觉影响。
- 跨后端一致性要求。

### 15.4 确定性计算

对确定性任务，应固定：

- 随机数种子。
- 输入顺序。
- 归约顺序。
- 并行结果合并策略。
- 浮点精度策略。

---

## 16. CPU 优化与性能预算集成

### 16.1 预算约束

CPU 优化必须使用 GAQ-06-01 定义的 Performance Budget。

预算维度：

- Runtime Execution Budget。
- Pipeline Stage Budget。
- Main Thread Budget。
- Worker Task Budget。
- Serialization Budget。
- Allocation Budget。
- Frame CPU Budget。

### 16.2 超预算行为

支持：

- Warn。
- Degrade。
- Defer。
- Split。
- Offload。
- Cancel。
- Reject。

不同操作必须声明允许的超预算行为。

不得在未获得用户或任务策略授权时，自动改变关键视觉语义。

### 16.3 优化收益评价

每项优化至少比较：

- P50。
- P95。
- P99。
- 最大耗时。
- 总 CPU 相关墙钟耗时。
- 任务数量。
- 分配数量或可观测替代指标。
- 内存变化。
- 正确性结果。

优化不能只报告平均耗时。

---

## 17. API 与模块边界

### 17.1 CPU Optimization Policy

```ts
interface CpuOptimizationPolicy {
  enableIncrementalCompute: boolean;

  enableBatching: boolean;

  enableCooperativeScheduling: boolean;

  enableWorkerOffload: boolean;

  maxMainThreadTaskBudgetMs: number;

  maxBatchSize: number;

  maxConcurrentTasks: number;
}
```

### 17.2 CpuTaskDescriptor

```ts
interface CpuTaskDescriptor<TInput = unknown> {
  taskId: string;

  taskType: string;

  priority: "critical" | "interactive" | "normal" | "background";

  input: TInput;

  estimatedCost?: number;

  executionMode:
    | "main-thread"
    | "worker"
    | "auto";

  cancellable: boolean;

  deterministic: boolean;
}
```

### 17.3 CpuOptimizationAnalyzer

```ts
interface CpuOptimizationAnalyzer {
  analyze(
    snapshot: PerformanceSnapshot
  ): CpuOptimizationReport;
}

interface CpuOptimizationReport {
  generatedAt: number;

  hotspots: CpuHotspot[];

  recommendations: CpuOptimizationRecommendation[];

  dataQuality: MeasurementQuality;
}

interface CpuHotspot {
  module: string;

  operation: string;

  durationMs?: number;

  invocationCount?: number;

  severity: "critical" | "high" | "medium" | "low";
}

interface CpuOptimizationRecommendation {
  id: string;

  strategy: string;

  expectedBenefit: string;

  estimatedRisk: string;

  requiresValidation: boolean;
}
```

### 17.4 模块职责

| 模块 | 职责 |
|---|---|
| CpuCostModel | 计算成本模型 |
| CpuProfilerAdapter | CPU 任务观测适配 |
| CpuHotspotAnalyzer | 热点识别 |
| CpuOptimizationPlanner | 优化计划 |
| IncrementalComputeEngine | 增量计算 |
| BatchExecutionEngine | 批量执行 |
| CooperativeScheduler | 协作式调度 |
| CpuTaskDispatcher | CPU 任务分发 |
| CpuOptimizationPolicyManager | 优化策略管理 |

这些模块是逻辑职责划分，不要求每项职责都形成独立 NPM 包。

---

## 18. 测试与质量保证

### 18.1 算法正确性

必须验证：

- 优化前后语义一致。
- 边界输入。
- 空输入。
- 极大输入。
- 随机输入。
- 数值稳定性。
- 确定性。
- 取消和失败行为。

### 18.2 增量计算一致性

测试：

- 单节点更新。
- 子树更新。
- 多节点更新。
- 结构变化。
- 依赖变化。
- 配置变化。
- 缓存失效。
- Full Recompute 回退。

### 18.3 并行一致性

验证：

- 顺序与并行结果。
- 不同 Worker 数量。
- 不同批次大小。
- 任务取消。
- 部分失败。
- 重试。
- 结果合并顺序。

### 18.4 性能测试

必须使用相同输入规模和环境对比优化前后结果。

至少观察：

- P50/P95/P99。
- 最大耗时。
- 执行次数。
- 数据传输量。
- 任务排队时间。
- 主线程长任务。
- 内存变化。

### 18.5 防止性能回归

重要算法应纳入 GAQ-06-07 的固定基准场景。

性能测试失败时，不得通过放宽测试阈值掩盖实际退化。

---

## 19. 验收标准

| 编号 | 验收项 | 通过条件 |
|---|---|---|
| CPO-001 | CPU Cost Model | 定义统一成本分类 |
| CPO-002 | Complexity Analysis | 重要算法具有复杂度说明 |
| CPO-003 | Hotspot Detection | 支持热点识别 |
| CPO-004 | Optimization Record | 支持优化记录和基线 |
| CPO-005 | Geometry Optimization | Geometry 具备优化策略 |
| CPO-006 | Pattern Optimization | 支持结构共享和批量生成 |
| CPO-007 | Layout Optimization | 支持局部布局计算 |
| CPO-008 | Motion Optimization | 支持无效更新跳过 |
| CPO-009 | Color Optimization | 支持色彩计算复用 |
| CPO-010 | Material Optimization | 支持材质参数复用 |
| CPO-011 | Scene Traversal | 避免无意义重复全量遍历 |
| CPO-012 | Transform Cache | 支持版本化 Transform 缓存 |
| CPO-013 | Spatial Index | 支持可替换空间索引 |
| CPO-014 | Incremental Compute | 支持增量执行 |
| CPO-015 | Full Recompute | 支持全量计算回退 |
| CPO-016 | Incremental Equivalence | 支持增量与全量结果一致性测试 |
| CPO-017 | TypedArray | 支持适用场景的连续数值数据 |
| CPO-018 | Allocation | 具备分配热点治理机制 |
| CPO-019 | Object Pool | 对象池具有明确启用条件 |
| CPO-020 | Batching | 支持有界批量执行 |
| CPO-021 | Cooperative Scheduling | 支持长任务主动让出 |
| CPO-022 | Worker Offload | 支持适用任务迁移 |
| CPO-023 | Task Granularity | 具备任务粒度治理 |
| CPO-024 | Determinism | 支持确定性任务约束 |
| CPO-025 | Numeric Accuracy | 支持数值精度和容差验证 |
| CPO-026 | Main Thread Budget | 支持主线程预算治理 |
| CPO-027 | Pipeline Plan | 支持执行计划优化 |
| CPO-028 | Performance Evidence | 优化有测量证据 |
| CPO-029 | Performance Regression | 关键算法支持回归测试 |
| CPO-030 | Semantic Preservation | 优化不得破坏领域语义 |

---

## 20. 分阶段实施计划

### Phase 1：CPU 性能基线与热点识别

工作内容：

- 集成 GAQ-06-02。
- 建立 CPU Cost Model。
- 建立关键模块 Span。
- 采集 Runtime、Pipeline、Scene、Frame 数据。
- 识别热点。
- 建立优化记录。

交付结果：形成可追踪的 CPU 性能基线。

### Phase 2：算法和数据结构优化

工作内容：

- Geometry 算法优化。
- Pattern 结构共享。
- Layout 空间索引。
- Scene Graph 遍历优化。
- Transform 缓存。
- 数值数据结构优化。

交付结果：消除主要算法复杂度和重复遍历问题。

### Phase 3：增量计算与批处理

工作内容：

- ChangeSet 集成。
- Dependency Invalidation。
- Incremental Compute。
- Batch Execution。
- 缓存版本管理。
- Full Recompute 回退。

交付结果：建立可验证的增量执行体系。

### Phase 4：主线程与 Worker 协同

工作内容：

- Cooperative Scheduling。
- Worker Task Decomposition。
- 数据传输优化。
- 任务粒度调整。
- 取消与错误隔离。
- 并行结果确定性验证。

交付结果：降低主线程阻塞并提升并行执行效率。

### Phase 5：性能治理与回归

工作内容：

- CPU Performance Budget 集成。
- 优化前后对比报告。
- 关键算法性能测试。
- 长任务监控。
- 质量门禁。
- 性能回归治理。

交付结果：形成持续可验证的 CPU 性能优化体系。

---

## 21. 禁止事项

1. 禁止未经测量直接认定性能瓶颈。
2. 禁止只优化局部函数而忽略端到端成本。
3. 禁止为微小收益引入无必要的架构复杂度。
4. 禁止无条件使用对象池。
5. 禁止无条件将所有对象转换为 TypedArray。
6. 禁止将 Worker 数量作为唯一并行优化指标。
7. 禁止对高频小任务盲目使用 Worker。
8. 禁止无界批量处理。
9. 禁止无界递归和无保护的高复杂度算法。
10. 禁止无条件降低浮点精度。
11. 禁止增量计算破坏全量计算的语义结果。
12. 禁止在没有依赖失效分析的情况下复用缓存。
13. 禁止将任务墙钟时间描述为真实 CPU 时间。
14. 禁止在主线程执行无界长时间计算。
15. 禁止为了性能优化擅自改变六层语义。
16. 禁止以平均耗时改善掩盖 P95/P99 退化。
17. 禁止将未经验证的理论性能收益作为实际优化结果。

---

## 22. 架构决策记录（ADR）

### ADR-CPO-001：算法复杂度优先

**决策：** 优化顺序优先消除不必要计算和降低复杂度，再进行局部微优化。

**理由：** 从根本上减少计算量，避免依赖局部技巧掩盖结构问题。

### ADR-CPO-002：增量计算作为核心优化能力

**决策：** 将 SceneChangeSet、Dependency Graph 和 Invalidation Plan 作为增量计算基础。

**理由：** 避免场景局部变化导致全量重新计算。

### ADR-CPO-003：CPU 数值计算支持 TypedArray

**决策：** 对大规模数值数据提供 TypedArray 表示，但不强制领域对象全部扁平化。

**理由：** 兼顾计算效率、内存局部性与领域模型可维护性。

### ADR-CPO-004：对象池不作为默认方案

**决策：** 对象池必须以测量结果为依据，且具有明确的容量和生命周期约束。

**理由：** 避免池化导致复杂度增加和内存滞留。

### ADR-CPO-005：主线程采用协作式调度

**决策：** 长任务支持分片和主动让出执行权。

**理由：** 保障用户交互和帧调度的响应性。

### ADR-CPO-006：Worker 迁移必须评估端到端收益

**决策：** Worker Offload 必须计算调度、传输、执行和结果合并成本。

**理由：** 避免并行化本身成为新的性能瓶颈。

### ADR-CPO-007：优化必须保持语义正确性

**决策：** 所有性能优化必须通过领域语义和结果一致性验证。

**理由：** 性能不能以不可控的计算结果变化为代价。

---

## 23. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-01 | Runtime 和 Pipeline 执行优化 |
| GAQ-02 | 六层语义计算优化 |
| GAQ-03 | Scene、Transform、ChangeSet 和依赖优化 |
| GAQ-04 | Renderer CPU 侧命令构建和执行准备优化 |
| GAQ-05 | Worker 调度、任务分解和数据传输优化 |
| GAQ-06-01 | CPU 性能预算依据 |
| GAQ-06-02 | CPU 热点和任务性能数据来源 |
| GAQ-06-04 | CPU/GPU 协同优化边界 |
| GAQ-06-05 | 内存分配、缓存和资源生命周期协同 |
| GAQ-06-06 | 动态质量策略的 CPU 性能输入 |
| GAQ-06-07 | CPU 性能基准与回归验证 |

---

## 24. 冻结建议

建议将以下内容作为 GAQ-06-03 核心冻结候选：

1. CPU 优化以测量证据为前提。
2. 优先降低算法复杂度和消除重复计算。
3. 六层语义计算必须保持独立领域边界。
4. Scene 与 Pipeline 采用 ChangeSet 驱动的增量计算。
5. Transform、Bounds 和空间索引采用版本化失效机制。
6. 大规模数值数据支持 TypedArray。
7. 对象池仅在测量证实有效时使用。
8. 批处理必须有界并明确失败语义。
9. 主线程长任务支持协作式调度。
10. Worker Offload 必须评估端到端收益。
11. 并行执行必须明确确定性和结果合并规则。
12. 所有优化必须通过正确性和性能回归验证。

**当前状态：Proposed。** 本文档定义 CPU 优化的设计基线，实际性能收益需要在目标浏览器、设备和固定基准场景中验证。

---

## 25. 系列进度

GAQ-06 性能与资源管理系列共规划 7 篇：

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-06-01 | 性能治理总体架构与性能预算体系规范 | 已生成 |
| GAQ-06-02 | 性能监控、指标采集与 Profiling 规范 | 已生成 |
| GAQ-06-03 | CPU 性能优化与计算效率治理规范 | 已生成 |
| GAQ-06-04 | GPU 性能优化与渲染效率治理规范 | 待生成 |
| GAQ-06-05 | 内存管理、缓存与资源回收治理规范 | 待生成 |
| GAQ-06-06 | Adaptive Quality 与动态性能调节规范 | 待生成 |
| GAQ-06-07 | 性能基准测试与回归治理规范 | 待生成 |

**下一篇：GAQ-06-04《GPU 性能优化与渲染效率治理规范》。**

下一篇将重点规范 GPU 计算与渲染成本模型、Draw Call、Batching、Shader、Buffer、Texture、Render Pass、Framebuffer、GPU 同步、资源上传和 WebGL/WebGPU 差异治理。