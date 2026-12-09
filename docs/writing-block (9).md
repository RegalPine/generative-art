# GAQ-02-02：Pattern Layer 领域语义模型与生成式图案规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-02-02 |
| 规范名称 | Pattern Layer 领域语义模型与生成式图案规范 |
| 所属系列 | GAQ-02 六层语义执行体系 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| 适用包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-00-01、GAQ-01-07、GAQ-02-01 |
| 下游规范 | GAQ-02-03、GAQ-02-04、GAQ-03 |

---

## 1. 规范目标

### 1.1 建设背景

Pattern Layer 是生成式几何艺术引擎中负责图案结构生成的领域语义层。

Geometry Layer 定义几何对象本身，Pattern Layer 则基于几何对象、生成规则和结构约束，形成具有重复性、规律性、层次性或随机性的图案结构。

Pattern 不等同于 Geometry 的重复调用，也不等同于 Layout 的空间排布。

它需要表达更高层次的结构语义：

- 什么对象参与图案生成；
- 对象如何形成重复关系；
- 重复结构遵循什么规则；
- 图案如何具有周期性、对称性和层次性；
- 图案如何通过参数和随机种子产生变化；
- 图案如何向 Layout 提供可组织的结构结果。

本规范将 Pattern 定义为：

**通过规则、关系和生成过程，将几何对象组织为具有明确结构特征的图案语义体系。**

### 1.2 规范目标

本规范建立：

1. Pattern Layer 的领域本体；
2. Pattern 与 Geometry、Layout 的边界；
3. Pattern Definition 与 Pattern Instance 模型；
4. Pattern Element 和 Pattern Structure 模型；
5. 重复、阵列与分布模型；
6. 对称、周期和层次结构模型；
7. 程序化生成规则模型；
8. 随机性与确定性模型；
9. Pattern Generator 执行契约；
10. Pattern Result 数据结构；
11. 增量生成与缓存规则；
12. 测试与验收标准。

### 1.3 规范边界

本规范不负责：

- 基础几何对象的定义与构造；
- 最终画布空间布局；
- 动画和时间变化；
- 色彩方案与颜色分配；
- 材质和视觉表现；
- Renderer 绘制指令；
- GPU 资源管理。

Pattern 负责生成图案结构，不负责决定图案最终如何适配画布或视口。

---

## 2. Pattern Layer 本体定位

### 2.1 Pattern 的本体定义

Pattern 是由图案定义、图案元素、生成规则、结构关系和生成结果构成的领域对象。

一个 Pattern 不只是多个几何对象的集合。

它还必须能够表达：

- 元素之间的结构关系；
- 元素之间的重复关系；
- 生成规则与参数；
- 图案的整体结构；
- 图案的变化方式；
- 图案生成结果的来源。

### 2.2 Pattern 的核心职责

Pattern Layer 负责回答：

1. 图案由什么元素构成？
2. 元素之间具有什么结构关系？
3. 元素如何重复或分布？
4. 图案遵循什么生成规则？
5. 图案是否具有对称、周期或层次结构？
6. 图案如何通过参数控制变化？
7. 如何在给定 Seed 下稳定生成图案？
8. 图案生成结果如何交付下游 Layout？

### 2.3 Pattern 与其他语义层的区别

| 语义层 | 核心问题 | 主要输出 |
|---|---|---|
| Geometry | 对象具有什么几何结构 | Geometry Entity |
| Pattern | 对象如何形成图案结构 | Pattern Result |
| Layout | 图案和对象如何组织到空间中 | Layout Result |
| Motion | 对象如何随时间变化 | Motion Definition / Evaluation |
| Color | 对象使用什么颜色语义 | Color Result |
| Material | 对象如何表现 | Material Result |

### 2.4 Pattern 的领域独立性

Pattern Layer 不得直接依赖：

- CanvasRenderingContext2D；
- SVG DOM；
- WebGL Buffer；
- WebGPU Buffer；
- Renderer 私有对象；
- 浏览器动画循环。

Pattern 的生成结果必须是与具体绘制技术无关的结构化领域数据。

---

## 3. Pattern 核心领域模型

### 3.1 PatternDefinition

PatternDefinition 描述一个图案的生成意图和规则。

```ts
interface PatternDefinition {
  id: string;
  version: string;

  type: string;

  elements: PatternElementDefinition[];

  rules: PatternRule[];

  parameters: Record<string, unknown>;

  metadata?: PatternMetadata;
}
```

PatternDefinition 是可复用的图案定义，不等同于一次具体生成结果。

### 3.2 PatternElementDefinition

PatternElementDefinition 描述参与图案生成的元素。

```ts
interface PatternElementDefinition {
  id: string;

  geometryRef: string;

  role?: string;

  parameters?: Record<string, unknown>;
}
```

约束：

- `id` 在 PatternDefinition 内必须唯一；
- `geometryRef` 必须能够解析为有效 Geometry；
- `role` 用于描述元素在图案中的语义角色；
- 元素参数不得覆盖 Geometry Entity 的基础几何定义。

### 3.3 PatternInstance

PatternInstance 表示一次图案生成实例。

```ts
interface PatternInstance {
  id: string;

  definitionId: string;

  definitionVersion: string;

  seed: number;

  parameters: Record<string, unknown>;

  status: 'pending' | 'generated' | 'failed';
}
```

PatternInstance 应记录生成所使用的定义版本和随机种子，以支持复现和诊断。

### 3.4 PatternElement

PatternElement 是 Pattern Result 中的实际元素引用。

```ts
interface PatternElement {
  id: string;

  sourceElementId: string;

  geometryRef: string;

  instanceIndex: number;

  structureNodeId?: string;

  attributes?: Record<string, unknown>;
}
```

PatternElement 不复制 Geometry 的完整领域数据，而是引用 Geometry Entity。

### 3.5 PatternStructure

PatternStructure 描述图案元素之间的结构关系。

```ts
interface PatternStructure {
  id: string;

  type: string;

  nodes: PatternStructureNode[];

  relations: PatternRelation[];
}
```

PatternStructure 使图案不仅能够表达元素集合，还能表达元素之间的组织方式。

### 3.6 PatternMetadata

```ts
interface PatternMetadata {
  generatorId: string;

  generatorVersion: string;

  seed: number;

  generatedAt?: number;

  deterministic: boolean;

  attributes?: Record<string, unknown>;
}
```

Metadata 用于记录生成来源和可追踪信息，不得替代正式领域对象。

---

## 4. Pattern Element 与结构关系

### 4.1 Pattern Element 的语义

Pattern Element 是图案结构中的基本参与单元。

它可以引用：

- 单个 Geometry Entity；
- Geometry Group；
- Compound Geometry；
- 其他允许参与图案生成的几何引用。

Pattern Element 与 Geometry Entity 必须保持身份分离。

同一个 Geometry Entity 可以被多个 Pattern Element 引用，并在不同图案实例中具有不同的结构身份。

### 4.2 Pattern Structure Node

```ts
interface PatternStructureNode {
  id: string;

  elementRef?: string;

  parentId?: string;

  depth: number;

  attributes?: Record<string, unknown>;
}
```

Structure Node 用于表达图案内部的组织层级。

### 4.3 Pattern Relation

```ts
interface PatternRelation {
  id: string;

  sourceId: string;

  targetId: string;

  type: string;

  parameters?: Record<string, unknown>;
}
```

初始关系类型包括：

| 关系 | 说明 |
|---|---|
| Repeats | 重复关系 |
| SymmetricTo | 对称关系 |
| AdjacentTo | 邻接关系 |
| ParentOf | 层级关系 |
| CorrespondsTo | 对应关系 |
| RadialNeighbor | 径向邻接关系 |
| SequentialTo | 序列关系 |

扩展关系必须具有稳定标识和明确语义。

### 4.4 结构完整性

Pattern Structure 必须满足：

1. 所有引用节点存在；
2. 关系的源和目标有效；
3. 层级关系不存在非法循环；
4. 深度信息与结构一致；
5. 不允许出现悬空的 Geometry 引用；
6. 关系参数符合对应关系类型的约束。

### 4.5 结构关系与空间关系

必须区分结构关系和几何空间关系。

例如：

- Repeats 表示两个元素存在重复生成关系；
- AdjacentTo 表示两个元素在图案结构中具有邻接关系；
- Geometry Intersects 表示两个几何对象实际相交。

Pattern 可以声明结构上的邻接意图，但实际空间关系的计算应使用 Geometry 提供的能力。

---

## 5. 重复与阵列模型

### 5.1 重复生成

重复是 Pattern 的基础生成能力。

重复操作将一个或多个基础元素按照规则生成多个图案元素。

重复规则至少需要定义：

- 基础元素；
- 重复数量；
- 元素索引；
- 重复间隔或变换；
- 重复顺序；
- 生成边界；
- 终止条件。

### 5.2 Linear Repetition

线性重复按照指定方向和间隔生成元素。

```ts
interface LinearRepetition {
  type: 'linear';

  count: number;

  direction: {
    x: number;
    y: number;
  };

  spacing: number;

  offset?: number;
}
```

核心生成关系：

\[
P_i = P_0 + i \cdot d
\]

其中：

- \(P_0\) 为起始位置；
- \(d\) 为重复步进向量；
- \(i\) 为元素索引。

该表达描述重复生成关系，不代表 Pattern 负责最终布局。

### 5.3 Grid Repetition

网格重复将元素组织为行列结构。

```ts
interface GridRepetition {
  type: 'grid';

  rows: number;

  columns: number;

  spacingX: number;

  spacingY: number;

  origin?: {
    x: number;
    y: number;
  };
}
```

网格结构应能够表达：

- 行索引；
- 列索引；
- 元素索引；
- 行列间距；
- 行列偏移；
- 可选的结构变化规则。

### 5.4 Radial Repetition

径向重复围绕指定中心生成元素。

```ts
interface RadialRepetition {
  type: 'radial';

  count: number;

  center: {
    x: number;
    y: number;
  };

  radius: number;

  startAngle?: number;

  sweepAngle?: number;
}
```

其基本角度关系为：

\[
\theta_i = \theta_0 + i \cdot \Delta\theta
\]

径向重复应明确区分：

- 元素位置是否沿圆周分布；
- 元素自身是否随角度旋转；
- 是否允许角度偏移；
- 是否允许半径变化。

### 5.5 Nested Repetition

嵌套重复允许一个图案结构作为另一个图案的生成元素。

例如：

- 网格中每个单元包含一个小型径向图案；
- 每个重复元素自身包含多个几何元素；
- 多层重复形成分形式结构。

嵌套生成必须限制：

- 最大递归深度；
- 最大元素数量；
- 最大展开规模；
- 循环引用；
- 生成终止条件。

### 5.6 Repetition 与 Layout 的边界

Pattern 负责描述重复关系和生成结构。

Layout 负责最终空间分配、排布、适配和约束求解。

例如，Grid Repetition 可以产生行列索引和规则间距，但最终是否根据画布尺寸重新分配空间，应由 Layout 决定。

---

## 6. 对称与周期模型

### 6.1 对称语义

Pattern 应支持描述图案的对称结构。

初始支持：

- Reflection Symmetry；
- Rotational Symmetry；
- Translational Symmetry；
- Glide Reflection；
- Combined Symmetry。

对称定义必须表达：

- 对称类型；
- 对称轴或中心；
- 对称阶数；
- 对称变换；
- 参与对称的元素；
- 对称关系约束。

### 6.2 Reflection Symmetry

Reflection Symmetry 表示图案关于指定轴具有镜像关系。

Pattern 负责生成对称元素关系，具体镜像几何变换由 Geometry 的 Transform 能力完成。

### 6.3 Rotational Symmetry

Rotational Symmetry 表示图案围绕指定中心形成旋转对称。

需要明确：

- 对称中心；
- 对称阶数；
- 角度间隔；
- 起始角度；
- 元素对应关系。

### 6.4 Translational Symmetry

Translational Symmetry 表示图案通过平移形成周期性结构。

应支持：

- 单方向平移；
- 双方向平移；
- 多周期组合；
- 周期参数；
- 周期边界。

### 6.5 Periodic Pattern

周期图案必须能够描述：

- Period；
- Repetition Count；
- Phase；
- Offset；
- Periodic Direction；
- Boundary Condition。

周期结构可以应用于线性、网格和更复杂的重复模型。

### 6.6 对称关系验证

对称生成结果应能够通过变换关系进行验证。

验证内容包括：

- 对称关系是否完整；
- 对应元素是否存在；
- 变换参数是否有效；
- 对称结构是否满足指定容差；
- 生成结果是否存在不必要的重复对象。

---

## 7. 分布与采样模型

### 7.1 Distribution

Distribution 定义图案元素如何按照一定规则分布。

它描述的是生成分布规律，而不是最终 Layout 求解。

初始分布类型：

| 类型 | 说明 |
|---|---|
| Uniform | 均匀分布 |
| Random | 随机分布 |
| Stratified | 分层分布 |
| Poisson-like | 基于最小间距约束的分布 |
| Radial | 径向分布 |
| Gradient | 按参数梯度变化 |
| Custom | 自定义分布 |

具体算法必须能够声明自身的参数和确定性特征。

### 7.2 Sampling

Sampling 是根据分布规则生成候选位置或参数样本的过程。

```ts
interface PatternSample {
  index: number;

  position?: {
    x: number;
    y: number;
  };

  parameters: Record<string, number>;

  seed: number;
}
```

采样结果可以被转换为 Pattern Element，但不得直接创建 Renderer 对象。

### 7.3 Sampling Constraints

采样约束可以包括：

- 数量限制；
- 最小间距；
- 最大间距；
- 区域约束；
- 边界约束；
- 分布密度；
- 采样迭代次数；
- 终止条件。

涉及实际几何相交和距离判断时，应调用 Geometry Layer 的空间计算能力。

### 7.4 分布与随机性

Random Distribution 必须使用 Runtime 提供的 Seed。

同一 Seed、相同输入和相同算法版本必须能够产生可重复的采样结果，除非该算法明确声明为非确定性。

---

## 8. 程序化生成规则

### 8.1 Pattern Rule

Pattern Rule 是图案生成的可组合规则单元。

```ts
interface PatternRule {
  id: string;

  type: string;

  version: string;

  parameters: Record<string, unknown>;

  dependencies?: string[];
}
```

Rule 负责表达生成操作，不负责控制 Runtime 生命周期。

### 8.2 规则分类

建议将规则划分为：

| 规则类别 | 职责 |
|---|---|
| Repetition Rule | 重复生成 |
| Transformation Rule | 生成变换关系 |
| Symmetry Rule | 对称结构生成 |
| Distribution Rule | 元素分布 |
| Subdivision Rule | 结构细分 |
| Composition Rule | 图案组合 |
| Variation Rule | 受控变化 |
| Constraint Rule | 生成约束 |
| Termination Rule | 终止条件 |

### 8.3 Rule Composition

多个规则可以组合形成复杂图案。

例如：

```text
Base Geometry
      │
      ▼
Radial Repetition
      │
      ▼
Rotational Symmetry
      │
      ▼
Controlled Variation
      │
      ▼
Pattern Structure
```

规则组合必须明确：

- 输入输出；
- 执行顺序；
- 依赖关系；
- 参数传递；
- 结果验证；
- 终止条件。

### 8.4 规则组合与 Pipeline

Pattern Rule 是 Pattern Layer 内部的生成机制。

Semantic Pipeline 是 Runtime 的统一执行机制。

不得将 Rule Composition 误认为第二套 Runtime Pipeline。

Pattern Layer 可以在单次 Layer Execution 内部执行多个规则，但其外部执行仍受 GAQ-01-02 约束。

---

## 9. 受控变化模型

### 9.1 Variation

Variation 表示在保持图案核心结构的前提下，对部分元素属性或生成参数进行受控变化。

常见变化维度：

- 位置偏移；
- 角度变化；
- 缩放变化；
- 参数变化；
- 分布变化；
- 结构变化。

### 9.2 VariationDefinition

```ts
interface VariationDefinition {
  id: string;

  target: string;

  property: string;

  strategy: string;

  parameters: Record<string, unknown>;

  seed?: number;
}
```

### 9.3 Variation Constraint

变化必须遵守明确约束：

- 最大偏移；
- 最小和最大缩放；
- 角度范围；
- 数值范围；
- 结构保持条件；
- 元素数量限制。

### 9.4 结构保持与结构变化

必须区分：

**结构保持型变化**

不改变图案的核心结构关系，只改变元素参数。

**结构变化型变化**

允许改变元素数量、关系或层级。

两类变化必须具有不同的声明方式和验证策略。

### 9.5 Variation 与 Motion 的边界

Pattern Variation 是生成阶段的静态变化。

Motion 是时间维度上的动态变化。

例如：

- 每次生成时随机改变圆的半径：Pattern Variation；
- 圆的半径随时间连续变化：Motion；
- 生成具有不同角度的图案实例：Pattern Variation；
- 图案在播放过程中持续旋转：Motion。

Pattern 不负责动画时间调度。

---

## 10. Pattern Generator 模型

### 10.1 Generator 定位

Pattern Generator 负责将 PatternDefinition、Geometry 依赖和生成上下文转换为 Pattern Result。

它必须遵循统一 Layer Contract。

### 10.2 PatternGenerator Contract

```ts
interface PatternGenerator<TConfig, TResult> {
  id: string;

  version: string;

  validate(
    config: TConfig
  ): ValidationResult;

  generate(
    config: TConfig,
    context: PatternGenerationContext
  ): TResult;
}
```

### 10.3 PatternGenerationContext

```ts
interface PatternGenerationContext {
  seed: number;

  geometries: GeometryDependencyResults;

  limits: PatternGenerationLimits;

  signal: AbortSignal;

  diagnostics: PatternDiagnostics;
}
```

### 10.4 PatternGenerationLimits

```ts
interface PatternGenerationLimits {
  maxElements: number;

  maxDepth: number;

  maxIterations: number;

  maxRules: number;
}
```

这些限制用于防止异常生成导致无限展开或资源耗尽。

具体阈值由运行环境配置决定。

### 10.5 Generator Registry

Pattern Generator 应通过独立 Registry 注册和解析。

Registry 至少支持：

- 注册；
- 注销；
- 按 ID 解析；
- 版本查询；
- 能力查询；
- 重复 ID 检测。

Generator Registry 属于 Pattern Layer 的领域实现管理，不得替代 GAQ-01-07 的 Layer Registry。

---

## 11. Pattern Layer 执行契约

### 11.1 PatternInput

```ts
interface PatternInput {
  definition: PatternDefinition;

  parameters: Record<string, unknown>;

  geometries: GeometryDependencyResults;
}
```

### 11.2 PatternOutput

```ts
interface PatternOutput {
  instance: PatternInstance;

  elements: PatternElement[];

  structure: PatternStructure;

  metadata: PatternOutputMetadata;
}
```

### 11.3 PatternResult

```ts
type PatternResult =
  LayerResult<PatternOutput>;
```

PatternResult 必须遵循 GAQ-01-07 的不可变结果要求。

### 11.4 内部执行流程

```text
Pattern Definition
        │
        ▼
Definition Validation
        │
        ▼
Generator Resolution
        │
        ▼
Geometry Dependency Resolution
        │
        ▼
Rule Planning
        │
        ▼
Pattern Generation
        │
        ▼
Structure Assembly
        │
        ▼
Pattern Validation
        │
        ▼
Pattern Result
```

内部流程不得绕过 Semantic Pipeline 的取消、错误和诊断机制。

### 11.5 执行模式

Pattern Layer 应声明：

- 是否支持同步执行；
- 是否支持异步执行；
- 是否支持 Worker；
- 是否支持增量生成；
- 是否具有确定性；
- 是否允许缓存。

实际执行方式由 Runtime 根据 GAQ-01-02 的执行计划决定。

---

## 12. 增量生成与缓存

### 12.1 增量生成原则

Pattern 生成结果应具备可追踪的结构身份。

当图案部分输入变化时，应尽可能避免重新生成完全不相关的结构。

例如：

- 修改一个独立子图案的参数，只使其对应结构失效；
- 修改全局重复数量，需要重新计算受影响的重复结构；
- 修改共享 Geometry 引用，需要使依赖该 Geometry 的元素失效；
- 修改生成规则版本，需要使对应规则产生的结果失效。

### 12.2 稳定元素身份

对于具有稳定结构位置的重复元素，可以使用稳定的元素身份策略。

元素身份不得仅依赖当前数组下标，因为插入或删除元素可能导致大量无关身份变化。

建议身份依据包括：

- Pattern Instance ID；
- Source Element ID；
- 规则节点 ID；
- 稳定结构路径；
- 重复索引。

### 12.3 Pattern Cache Key

建议包含：

```text
Pattern Cache Key =
  Pattern Definition ID
  + Definition Version
  + Generator ID
  + Generator Version
  + Parameters Hash
  + Geometry Dependency Hash
  + Rule Graph Hash
  + Seed
  + Generation Limits
```

### 12.4 缓存安全

必须确保：

- 输入依赖完整；
- 规则版本一致；
- Generator 版本兼容；
- Seed 一致；
- 结构约束一致；
- 生成结果未被标记失效。

无法确认缓存有效性时必须重新生成。

---

## 13. 与其他语义层的关系

### 13.1 Pattern 与 Geometry

Geometry 提供几何实体。

Pattern 引用和组织几何实体，生成图案元素及结构关系。

Pattern 不得自行复制或重定义基础几何领域模型。

### 13.2 Pattern 与 Layout

Pattern 输出图案元素、重复关系、层级和结构约束。

Layout 接收这些结果，决定对象的最终空间分布和布局策略。

Pattern 可以提供初始空间参数，但不得代替 Layout 完成最终布局求解。

### 13.3 Pattern 与 Motion

Pattern 负责生成静态图案结构。

Motion 可以引用 Pattern Element，定义其动态行为。

Pattern 不得管理动画循环和帧级状态。

### 13.4 Pattern 与 Color

Pattern 可以提供元素分组、层级、索引和角色信息。

Color 可以根据这些结构信息进行颜色分配。

Pattern 不负责选择具体颜色。

### 13.5 Pattern 与 Material

Pattern 可以提供元素类型和结构角色。

Material 可以基于这些信息分配表现属性。

Pattern 不负责材质定义。

---

## 14. 与 Scene Model 的关系

### 14.1 Scene 交付

Pattern Result 必须通过 Semantic Pipeline 交付 Scene Manager。

Scene Model 可以根据 Pattern Result 创建具有明确身份和层级的 Scene Object。

### 14.2 结构信息保留

Scene Model 应保留必要的 Pattern 来源信息：

- Pattern Instance ID；
- Pattern Definition ID；
- Pattern Element ID；
- Structure Node ID；
- Source Geometry ID。

不得只保留展开后的几何对象而完全丢失图案结构来源。

### 14.3 Scene Object 身份

Pattern Element 可以映射为 Scene Object，但两者身份不应被强制合并。

Pattern Element 属于生成结构，Scene Object 属于场景表达。

二者之间应通过明确引用关联。

### 14.4 Renderer 边界

Renderer 只消费 Scene Snapshot。

不得直接读取 PatternDefinition 或执行 PatternGenerator。

---

## 15. 性能与资源约束

### 15.1 规模控制

Pattern Generator 必须控制：

- 生成元素数量；
- 嵌套深度；
- 规则数量；
- 采样数量；
- 迭代次数；
- 中间结构规模。

### 15.2 复杂度评估

对于可能产生指数级展开的规则组合，必须在执行前评估生成规模。

例如：

若每一层嵌套都将元素数量扩大为原来的 \(k\) 倍，深度为 \(d\)，则生成规模可能达到：

\[
N_d = N_0 \cdot k^d
\]

执行前应检查规模上限，避免意外资源耗尽。

### 15.3 内存管理

Pattern Result 应避免不必要地复制 Geometry Entity。

推荐采用：

- 几何引用；
- 结构化索引；
- 共享不可变数据；
- 延迟展开；
- 可释放的中间结果。

是否采用惰性展开，应由具体 Generator 的性能特征决定，不应作为所有图案类型的强制实现方式。

---

## 16. 错误处理与诊断

### 16.1 错误类型

Pattern Layer 至少定义以下错误：

| 错误 | 说明 |
|---|---|
| PatternDefinitionInvalid | 图案定义无效 |
| PatternGeneratorNotFound | 找不到生成器 |
| PatternGeneratorVersionMismatch | 生成器版本不兼容 |
| PatternGeometryMissing | 缺失几何依赖 |
| PatternRuleInvalid | 规则无效 |
| PatternRuleCycle | 规则依赖存在循环 |
| PatternStructureInvalid | 图案结构无效 |
| PatternLimitExceeded | 超出生成规模限制 |
| PatternGenerationFailed | 图案生成失败 |
| PatternGenerationCancelled | 图案生成取消 |
| PatternValidationFailed | 生成结果验证失败 |

### 16.2 诊断信息

每次生成应至少记录：

- Pattern Instance ID；
- Pattern Definition ID；
- Generator ID；
- Generator Version；
- Seed；
- 规则数量；
- 生成元素数量；
- 嵌套深度；
- 执行耗时；
- 缓存命中状态；
- 失败原因。

### 16.3 事件

应与 GAQ-01-05 的 Runtime 事件系统集成。

至少支持：

- Pattern Generation Started；
- Pattern Generation Completed；
- Pattern Generation Failed；
- Pattern Rule Executed；
- Pattern Structure Created；
- Pattern Cache Hit；
- Pattern Cache Miss；
- Pattern Result Committed。

---

## 17. 测试规范

### 17.1 领域模型测试

覆盖：

- PatternDefinition；
- PatternInstance；
- PatternElement；
- PatternStructure；
- PatternRelation；
- PatternMetadata。

### 17.2 重复测试

覆盖：

- Linear Repetition；
- Grid Repetition；
- Radial Repetition；
- Nested Repetition；
- 数量限制；
- 终止条件；
- 元素身份稳定性。

### 17.3 对称测试

覆盖：

- Reflection Symmetry；
- Rotational Symmetry；
- Translational Symmetry；
- 组合对称；
- 对称关系验证；
- 数值容差。

### 17.4 分布与采样测试

覆盖：

- Uniform；
- Random；
- Stratified；
- 最小间距约束；
- 边界约束；
- Seed 可重复性；
- 采样规模限制。

### 17.5 规则测试

覆盖：

- 单规则执行；
- 多规则组合；
- 规则依赖；
- 循环检测；
- 规则参数验证；
- 规则失败；
- 取消执行；
- 嵌套终止。

### 17.6 集成测试

覆盖：

- Geometry 引用解析；
- Geometry 变化后的失效传播；
- Pattern Result 交付 Scene Manager；
- Scene Commit；
- Pattern 与 Layout 集成；
- 增量生成；
- 缓存命中与失效。

### 17.7 确定性测试

相同定义、参数、依赖、Seed 和算法版本应产生语义等价结果。

不得将不同对象数组的偶然排列差异误判为几何结果不一致；比较时应使用稳定身份和规范化结构。

---

## 18. 验收标准

| 编号 | 验收项 | 通过标准 |
|---|---|---|
| AC-01 | Pattern 本体 | Pattern 定义与生成结果明确分离 |
| AC-02 | 元素模型 | Pattern Element 能引用 Geometry |
| AC-03 | 结构模型 | 能表达节点、层级和关系 |
| AC-04 | 重复模型 | 支持基础重复规则 |
| AC-05 | 阵列模型 | 支持线性、网格和径向阵列 |
| AC-06 | 嵌套模型 | 支持受限嵌套生成 |
| AC-07 | 对称模型 | 能表达主要对称关系 |
| AC-08 | 周期模型 | 能描述周期和相位参数 |
| AC-09 | 分布模型 | 支持可配置分布策略 |
| AC-10 | 采样模型 | 采样结果可验证、可追踪 |
| AC-11 | 规则模型 | 规则具备稳定 ID 和版本 |
| AC-12 | Variation | 支持受控变化 |
| AC-13 | 确定性 | 固定 Seed 可重复生成 |
| AC-14 | 规模限制 | 能够阻止超限生成 |
| AC-15 | 元素身份 | 支持稳定元素身份策略 |
| AC-16 | 缓存 | 缓存依赖完整且可验证 |
| AC-17 | 增量生成 | 支持局部结构失效和重算 |
| AC-18 | 层间边界 | 不承担 Geometry 和 Layout 的职责 |
| AC-19 | Scene 集成 | Pattern Result 能够交付 Scene Manager |
| AC-20 | 测试覆盖 | 领域、生成、规则和集成测试完整 |

---

## 19. 实施阶段与优先级

### P1：Pattern 基础领域模型

实现：

- PatternDefinition；
- PatternInstance；
- PatternElement；
- PatternStructure；
- PatternRelation；
- PatternMetadata。

### P2：基础重复与阵列

实现：

- Linear Repetition；
- Grid Repetition；
- Radial Repetition；
- 元素身份；
- 重复参数验证。

### P3：结构关系与对称

实现：

- Reflection Symmetry；
- Rotational Symmetry；
- Translational Symmetry；
- Periodic Pattern；
- Structure Validation。

### P4：程序化生成与变化

实现：

- Pattern Rule；
- Rule Composition；
- Distribution；
- Sampling；
- Variation；
- Nested Repetition；
- 生成规模控制。

### P5：Runtime 集成与质量治理

实现：

- Pattern Generator Registry；
- Pattern Layer Contract；
- Pattern Result；
- Pipeline 集成；
- 增量生成；
- 缓存；
- Scene Manager 交付；
- 完整测试。

上述阶段是建议的实施顺序，不代表现有代码已经实现或缺失其中任何具体功能。实际迁移应结合代码审查和测试结果确定。

---

## 20. 架构约束与禁止事项

必须禁止：

1. 将 Pattern 简化为 Geometry 数组；
2. 将 Pattern 重复规则直接写入 Geometry；
3. 将最终空间布局职责放入 Pattern；
4. 将动画循环和时间状态放入 Pattern；
5. 将颜色和材质定义放入 Pattern；
6. 通过 Renderer API 生成 Pattern；
7. 使用无约束递归生成嵌套图案；
8. 使用全局随机源；
9. 使用数组下标作为唯一长期身份；
10. 隐式修改共享 Geometry Entity；
11. 在缺少规模评估时执行高复杂度生成；
12. 绕过 Semantic Pipeline 直接提交 Scene。

---

## 21. 与后续规范的关系

| 规范 | 负责内容 |
|---|---|
| GAQ-02-01 | Geometry Layer 领域语义模型 |
| GAQ-02-02 | Pattern Layer 领域语义模型 |
| GAQ-02-03 | Layout Layer 领域语义模型 |
| GAQ-02-04 | Motion Layer 领域语义模型 |
| GAQ-02-05 | Color Layer 领域语义模型 |
| GAQ-02-06 | Material Layer 领域语义模型 |
| GAQ-03 | Scene Model 与 Render Graph |
| GAQ-05 | Worker 与并行计算 |
| GAQ-06 | 性能、缓存与资源管理 |
| GAQ-07 | Preset、Plugin 与扩展体系 |

GAQ-02-03 将进一步定义 Layout Layer 如何消费 Geometry 和 Pattern 的结果，建立空间组织、布局约束和布局求解体系。

---

## 22. 最终规范结论

Pattern Layer 是生成式几何艺术引擎的图案结构语义层。

其核心职责不是简单复制几何对象，而是将几何元素组织成具有明确生成规则和结构关系的图案。

其领域关系为：

- PatternDefinition 描述图案生成意图；
- PatternElement 描述参与图案的元素；
- PatternStructure 描述元素组织关系；
- PatternRule 描述生成规则；
- PatternGenerator 执行图案生成；
- PatternInstance 标识一次生成实例；
- PatternResult 向下游交付结构化图案结果。

**最终原则：Geometry 定义几何对象，Pattern 定义对象如何形成图案结构，Layout 决定图案如何组织到空间中。**

Pattern Layer 必须保持规则显式、结构可追踪、生成可复现、规模可控制和 Renderer 无关。