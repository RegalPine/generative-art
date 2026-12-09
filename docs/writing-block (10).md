# GAQ-02-03：Layout Layer 领域语义模型与空间布局规范

- **规范编号**：GAQ-02-03
- **规范名称**：Layout Layer Domain Semantic Model and Spatial Layout Specification
- **所属项目**：Generative Geometric Art Engine
- **NPM Package**：`@regalpine/generative-art`
- **规范版本**：V1.0
- **规范状态**：Proposed
- **所属系列**：GAQ-02 六层语义执行体系
- **前置规范**：
  - GAQ-00-01：总体质量治理与架构基线规范
  - GAQ-01-01：核心运行时架构重构规范
  - GAQ-01-02：Semantic Pipeline 执行模型与阶段编排规范
  - GAQ-01-07：Runtime 与六层语义体系的集成及执行边界规范
  - GAQ-02-01：Geometry Layer 领域语义模型与几何生成规范
  - GAQ-02-02：Pattern Layer 领域语义模型与生成式图案规范

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 六层语义体系中 Layout Layer 的领域本体、核心数据模型、空间组织方式、布局策略、约束模型、求解机制、执行契约以及与其他语义层的协作边界。

Layout Layer 的核心任务是：

> 将几何对象及图案结构组织到指定空间中，根据布局策略和约束条件计算对象的空间分布、位置、尺寸、变换与层级关系，形成可被 Scene Model 消费的确定性布局结果。

本规范重点解决以下问题：

1. 明确 Layout 与 Geometry、Pattern、Motion 的领域边界。
2. 建立统一的布局领域对象模型。
3. 规范布局空间、布局项、布局容器和约束表达。
4. 建立可扩展的布局策略注册与执行机制。
5. 定义布局求解器的输入、输出、冲突处理和失败语义。
6. 支持嵌套布局、多层级空间组织和局部坐标系。
7. 支持画布尺寸变化后的自适应布局与增量重排。
8. 建立布局结果的稳定身份、缓存和确定性要求。
9. 明确 Layout Layer 与 Semantic Pipeline、Scene Manager 的集成方式。
10. 建立可测试、可观测、可演进的布局执行体系。

## 2. 设计原则

### 2.1 领域职责单一

Layout 只负责空间组织与布局求解。

它不应：

- 重新定义 Geometry Layer 已经提供的基础几何对象。
- 重新实现 Pattern Layer 的图案生成规则。
- 将动画时间状态写入静态布局结果。
- 决定对象最终使用何种颜色或材质。
- 直接执行 Canvas2D、WebGL 或 WebGPU 绘制。

### 2.2 声明式布局

调用方应优先声明布局意图、布局策略和约束条件，而不是直接操作最终坐标。

布局系统根据声明生成 LayoutResult。

### 2.3 策略与求解器解耦

布局策略定义空间组织语义，求解器负责计算满足策略与约束的具体结果。

不得将某一种求解算法固化为 Layout Layer 的唯一实现。

### 2.4 确定性优先

相同输入、相同配置、相同随机种子和相同求解器版本，在相同确定性等级下应产生一致的布局结果。

### 2.5 增量计算

布局系统应能够识别局部输入变化，避免无必要地重新计算整个布局树。

但增量求解必须保持与完整求解相同的结果语义；无法保证时应退回完整求解。

### 2.6 空间语义独立于渲染后端

LayoutResult 不得依赖 Canvas2D、WebGL 或 WebGPU 的内部数据结构。

渲染器只消费布局结果，不负责解释或重新求解布局约束。

## 3. Layout Layer 本体定位

六层语义体系中的 Layout Layer 位于 Geometry 和 Pattern 之后，负责将几何对象及图案结构组织到空间中。

| 语义层 | 核心问题 | 主要职责 |
|---|---|---|
| Geometry | 对象是什么形状 | 几何定义与生成 |
| Pattern | 对象如何形成图案 | 重复、对称、分布和结构 |
| Layout | 对象如何占据空间 | 空间组织、布局约束与求解 |
| Motion | 对象如何随时间变化 | 时间驱动的运动语义 |
| Color | 对象如何表达颜色 | 色彩定义与色彩关系 |
| Material | 对象如何表达视觉表面 | 材质及渲染表现 |

### 3.1 核心定义

Layout 是一种空间组织语义。

它描述：

- 布局发生在哪个空间。
- 哪些对象参与布局。
- 对象之间具有什么空间关系。
- 布局采用什么组织策略。
- 对象必须满足哪些空间约束。
- 布局结果如何映射到父级空间。

### 3.2 Layout 与坐标计算的区别

Layout 不等同于 Transform。

Transform 是空间变换能力，Layout 是空间组织与约束求解过程。

Layout 可以产生 Transform，但 Transform 本身不构成完整的布局语义。

例如：

- 将对象移动到某个位置，是 Transform 操作。
- 将多个对象排列为等间距网格，是 Layout 操作。
- 让对象围绕中心保持固定角度间隔，是 Radial Layout 操作。

## 4. 核心领域模型

Layout Layer 必须建立独立于 Renderer 的领域模型。

### 4.1 LayoutDefinition

LayoutDefinition 表示一个布局定义。

建议结构：

```ts
interface LayoutDefinition {
  id: string;
  type: LayoutStrategyType;
  version: string;

  space: LayoutSpaceDefinition;

  items: LayoutItemDefinition[];

  constraints?: LayoutConstraint[];

  options?: Record<string, unknown>;

  children?: LayoutDefinition[];
}
```

字段要求：

| 字段 | 说明 |
|---|---|
| id | 布局定义唯一标识 |
| type | 布局策略类型 |
| version | 布局定义版本 |
| space | 布局空间定义 |
| items | 参与布局的对象 |
| constraints | 布局约束 |
| options | 策略专属配置 |
| children | 嵌套布局定义 |

`options` 只允许存放策略扩展参数，不得承载绕过领域模型的任意运行时状态。

### 4.2 LayoutInstance

LayoutInstance 表示某个 LayoutDefinition 在当前执行上下文中的运行实例。

```ts
interface LayoutInstance {
  id: string;
  definitionId: string;

  status: LayoutExecutionStatus;

  inputVersion: number;
  resultVersion?: number;

  createdAt: number;
  updatedAt: number;
}
```

实例状态：

```ts
type LayoutExecutionStatus =
  | "idle"
  | "pending"
  | "solving"
  | "completed"
  | "failed"
  | "cancelled";
```

LayoutInstance 不应保存 Renderer 私有资源。

### 4.3 LayoutItem

LayoutItem 是布局计算的基本参与单元。

```ts
interface LayoutItemDefinition {
  id: string;

  geometryRef: string;

  parentId?: string;

  intrinsicSize?: {
    width: number;
    height: number;
  };

  preferredPosition?: {
    x: number;
    y: number;
  };

  preferredSize?: {
    width: number;
    height: number;
  };

  constraints?: LayoutConstraint[];

  metadata?: Record<string, unknown>;
}
```

要求：

1. 每个 LayoutItem 必须具有稳定 ID。
2. `geometryRef` 必须能够解析到有效的 Geometry 数据。
3. `parentId` 用于表达布局层级。
4. 首选位置与首选尺寸属于布局意图，不代表最终求解结果。
5. 元数据不得替代正式的领域字段。

### 4.4 LayoutGroup

LayoutGroup 用于表达一组对象的共同布局关系。

```ts
interface LayoutGroup {
  id: string;

  itemIds: string[];

  strategy: LayoutStrategyType;

  constraints?: LayoutConstraint[];

  options?: Record<string, unknown>;
}
```

Group 可以拥有独立布局策略，也可以继承父级布局空间。

一个对象是否允许同时参与多个布局组，必须由策略和约束明确规定，不得隐式产生多个相互冲突的最终位置。

### 4.5 LayoutResult

LayoutResult 是布局执行的正式输出。

```ts
interface LayoutResult {
  layoutId: string;

  version: number;

  status: "completed" | "partial" | "failed";

  items: LayoutItemResult[];

  bounds: LayoutBounds;

  diagnostics: LayoutDiagnostic[];

  metadata?: Record<string, unknown>;
}
```

单个布局项结果：

```ts
interface LayoutItemResult {
  itemId: string;

  position: {
    x: number;
    y: number;
  };

  size: {
    width: number;
    height: number;
  };

  transform: Transform2D;

  bounds: LayoutBounds;

  parentId?: string;

  localSpaceId: string;

  visible: boolean;
}
```

布局结果必须保留 Item ID 与 Geometry 引用之间的关联。

LayoutResult 不得直接包含 CanvasRenderingContext2D、WebGLBuffer、GPUBuffer 等渲染资源。

## 5. Layout Space 空间模型

### 5.1 LayoutSpace

LayoutSpace 定义布局计算发生的空间。

```ts
interface LayoutSpaceDefinition {
  id: string;

  width: number;
  height: number;

  origin: "top-left" | "center" | "bottom-left";

  unit: "px" | "normalized" | "custom";

  padding?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };

  bounds?: LayoutBounds;
}
```

### 5.2 空间职责

LayoutSpace 必须明确：

- 空间宽度和高度。
- 原点定义。
- 使用单位。
- 可用布局区域。
- 内边距。
- 边界限制。

不得在同一布局计算中混用不同坐标单位而不进行显式转换。

### 5.3 LayoutSpace 与 Renderer Viewport

两者必须保持独立。

| 概念 | 职责 |
|---|---|
| LayoutSpace | 定义布局计算的空间 |
| Renderer Viewport | 定义渲染输出区域 |
| Camera / View Transform | 定义观察和显示变换 |

Renderer Viewport 变化不必然意味着 LayoutSpace 变化。

只有当布局定义明确依赖视口尺寸时，视口变化才应触发布局重新计算。

### 5.4 局部空间与全局空间

嵌套布局必须支持局部坐标系。

每个 LayoutGroup 可以定义自己的局部空间。

局部布局结果通过 Transform 层级映射到父级空间，最终形成统一的全局空间表达。

必须明确区分：

- Local Position
- Parent Position
- World Position
- Local Transform
- World Transform

不得在领域模型中混用这些概念。

## 6. 布局策略体系

LayoutStrategyType 应支持扩展注册。

初始策略包括：

```ts
type LayoutStrategyType =
  | "absolute"
  | "flow"
  | "grid"
  | "radial"
  | "circular"
  | "masonry"
  | "constraint"
  | "hierarchical";
```

### 6.1 Absolute Layout

绝对布局。

根据显式位置和尺寸放置对象。

适用于：

- 自由构图。
- 艺术性空间编排。
- 已知坐标的对象组合。
- 其他布局策略的基础容器。

### 6.2 Flow Layout

流式布局。

按照指定方向和排列规则依次组织对象。

配置可包含：

- direction
- gap
- wrap
- alignment
- justification
- padding

必须支持水平和垂直两个基本方向。

### 6.3 Grid Layout

网格布局。

通过行列结构组织对象。

建议支持：

- 固定行列数。
- 固定单元格尺寸。
- 自适应行列数。
- 行列间距。
- 单元格对齐。
- 跨行和跨列占位。

### 6.4 Radial Layout

径向布局。

围绕指定中心点组织对象。

建议配置：

```ts
interface RadialLayoutOptions {
  center: {
    x: number;
    y: number;
  };

  radius: number;

  startAngle: number;
  endAngle: number;

  direction: "clockwise" | "counterclockwise";

  distribution: "uniform" | "weighted";
}
```

径向布局必须明确角度单位、起始角度和旋转方向。

### 6.5 Circular Layout

环形布局。

与 Radial Layout 的区别在于：

- Radial Layout 允许对象分布在不同半径位置。
- Circular Layout 主要围绕一个或多个环形轨道组织对象。

应支持：

- 单环。
- 多环。
- 环间距。
- 起始角度。
- 轨道对象数量。
- 轨道内分布规则。

### 6.6 Masonry Layout

瀑布流布局。

适用于尺寸不一致的对象集合。

主要约束：

- 列宽。
- 列间距。
- 项目间距。
- 可用空间宽度。
- 对象固有尺寸。

该策略应保持布局顺序稳定，不得因无关对象属性变化而随意改变已有对象的顺序。

### 6.7 Constraint-based Layout

约束布局。

根据对象之间的关系、边界条件和优先级进行空间求解。

它是通用布局约束体系的重要执行入口，不应与具体求解算法绑定。

### 6.8 Hierarchical Layout

层级布局。

根据对象之间的父子关系组织空间。

适用于：

- 树状构图。
- 层级几何结构。
- 多级分组。
- 嵌套艺术组合。

### 6.9 策略注册契约

```ts
interface LayoutStrategy {
  type: LayoutStrategyType;

  validate(
    definition: LayoutDefinition
  ): LayoutValidationResult;

  createPlan(
    definition: LayoutDefinition,
    context: LayoutContext
  ): LayoutExecutionPlan;

  execute(
    plan: LayoutExecutionPlan,
    context: LayoutContext
  ): Promise<LayoutResult>;
}
```

策略负责布局语义和执行计划，不负责管理 Runtime 生命周期。

## 7. Layout Constraint 约束模型

### 7.1 约束的基本定义

LayoutConstraint 描述布局项必须满足或尽可能满足的空间关系。

```ts
interface LayoutConstraint {
  id: string;

  type: LayoutConstraintType;

  itemIds: string[];

  relation: string;

  strength: "required" | "strong" | "medium" | "weak";

  priority?: number;

  parameters?: Record<string, unknown>;
}
```

### 7.2 约束类型

初始约束类型：

| 类型 | 说明 |
|---|---|
| position | 位置约束 |
| size | 尺寸约束 |
| spacing | 间距约束 |
| alignment | 对齐约束 |
| containment | 包含约束 |
| exclusion | 排斥约束 |
| overlap | 重叠约束 |
| proportion | 比例约束 |
| boundary | 边界约束 |
| ordering | 顺序约束 |
| symmetry | 对称约束 |
| distance | 距离约束 |
| aspect-ratio | 宽高比约束 |

### 7.3 硬约束与软约束

Required 表示必须满足的约束。

Strong、Medium、Weak 表示不同优先级的软约束。

求解器必须区分：

- 不可违反的约束。
- 尽可能满足的约束。
- 可在冲突时牺牲的约束。

不得将所有约束统一视为相同优先级。

### 7.4 约束冲突

当约束无法同时满足时，系统必须产生明确诊断。

```ts
interface LayoutConstraintConflict {
  constraintIds: string[];

  itemIds: string[];

  severity: "warning" | "error";

  reason: string;

  resolution?: string;
}
```

系统不得静默丢弃 Required 约束。

如果 Required 约束无法满足，默认应判定当前求解失败。

如果允许部分结果，必须明确标记为 `partial`，并在 diagnostics 中列出未满足约束。

### 7.5 约束扩展

未来可以扩展艺术性约束，例如：

- 视觉重心。
- 负空间比例。
- 视觉密度。
- 方向引导。
- 构图平衡。
- 视线焦点。

这些属于高层艺术布局约束，不应混入基础几何约束实现。

## 8. Layout Solver 求解体系

### 8.1 Solver 职责

Layout Solver 负责将布局策略、空间定义和约束转换为可执行的空间结果。

主要步骤：

1. 接收布局定义。
2. 解析 LayoutSpace。
3. 解析 LayoutItem。
4. 获取 Geometry 边界信息。
5. 解析布局策略。
6. 构建约束集合。
7. 检测约束冲突。
8. 执行布局求解。
9. 验证求解结果。
10. 生成 LayoutResult。
11. 输出诊断信息。

### 8.2 Solver 抽象

```ts
interface LayoutSolver {
  id: string;

  capabilities: LayoutSolverCapabilities;

  solve(
    problem: LayoutProblem,
    context: LayoutContext
  ): Promise<LayoutSolverResult>;
}
```

Solver 不得依赖某一个固定的布局策略。

不同策略可以根据问题特征选择不同 Solver。

### 8.3 求解策略

系统应允许实现以下类型的求解方法：

- Direct Calculation：直接计算。
- Rule-based Solver：规则求解。
- Constraint Solver：约束求解。
- Iterative Solver：迭代求解。
- Optimization Solver：优化求解。

以上属于可选实现类型，不要求在首个版本全部实现。

### 8.4 求解收敛

迭代或优化型求解器必须提供：

- 最大迭代次数。
- 收敛阈值。
- 最大执行时间。
- 约束满足度。
- 求解终止原因。

不得允许无上限的求解过程阻塞 Runtime。

### 8.5 求解失败

失败类型至少包括：

- INVALID_LAYOUT_DEFINITION
- INVALID_LAYOUT_SPACE
- INVALID_GEOMETRY_REFERENCE
- UNSATISFIABLE_CONSTRAINT
- SOLVER_TIMEOUT
- SOLVER_DIVERGENCE
- NUMERICAL_INSTABILITY
- LAYOUT_RESOURCE_LIMIT_EXCEEDED

失败必须能够关联到 Layout ID、Item ID 和相关 Constraint ID。

## 9. Layout 与 Geometry 的协作边界

Geometry Layer 提供几何对象及其空间属性。

Layout Layer 消费这些属性并决定对象如何占据布局空间。

### 9.1 Geometry 提供

- Geometry Identity。
- Geometry Type。
- Local Bounds。
- Intrinsic Dimensions。
- Transform Capability。
- Spatial Metadata。

### 9.2 Layout 负责

- 空间位置。
- 布局尺寸。
- 对象间距。
- 对齐关系。
- 容器关系。
- 布局约束。
- 布局变换。

### 9.3 边界约束

Layout 不得重新创建 Geometry 的形状定义。

Geometry 的固有边界与 Layout 的分配尺寸必须明确区分。

当布局改变对象尺寸时，应通过明确的布局尺寸或变换表达，不得直接修改原始 Geometry 定义。

## 10. Layout 与 Pattern 的协作边界

Pattern Layer 负责图案结构，Layout Layer 负责空间组织。

### 10.1 Pattern 输出

Pattern 可以提供：

- Pattern Instance。
- Pattern Element。
- 元素关系。
- 初始分布意图。
- 对称关系。
- 重复结构。
- 元素身份。

### 10.2 Layout 输入

Layout 可以将 Pattern 生成的元素集合作为 LayoutItem 集合。

Layout 根据自身空间、策略和约束重新组织这些元素。

### 10.3 职责边界

Pattern 不应直接承担通用布局求解职责。

Layout 不应重新实现 Pattern 的重复、采样和图案结构生成机制。

例如：

- Pattern 生成 100 个几何元素。
- Layout 将这些元素排列到一个网格区域中。
- Scene Manager 将最终布局结果转换为可渲染场景结构。

## 11. Layout 与 Motion 的边界

LayoutResult 表示某次布局求解完成后的空间结果。

Motion Layer 负责时间驱动的变化。

### 11.1 静态布局

以下内容属于 Layout：

- 初始位置。
- 初始尺寸。
- 空间排列。
- 容器层级。
- 静态对齐。
- 空间约束。

### 11.2 动态变化

以下内容原则上属于 Motion：

- 随时间变化的位置。
- 周期性空间移动。
- 轨迹运动。
- 动态旋转。
- 动态缩放。
- 动画过渡。

### 11.3 动态布局场景

某些艺术效果可能需要动态重排，例如：

- 元素数量发生变化。
- 布局容器动态变化。
- 对象需要根据时间重新组织。

此类场景应采用显式的动态布局执行机制。

不得将每一帧的动态状态直接写回静态 LayoutDefinition。

应区分：

- Layout Definition。
- Layout Result。
- Motion State。
- Dynamic Layout Update。

## 12. 自适应布局与响应式重排

### 12.1 目标

布局系统必须能够响应空间条件变化。

包括：

- LayoutSpace 尺寸变化。
- 父容器尺寸变化。
- 可用区域变化。
- 布局约束变化。
- Item 集合变化。

### 12.2 自适应布局输入

```ts
interface LayoutEnvironment {
  availableWidth: number;
  availableHeight: number;

  devicePixelRatio?: number;

  viewportWidth?: number;
  viewportHeight?: number;

  breakpoints?: Record<string, number>;

  environmentVersion: number;
}
```

### 12.3 重排触发条件

只有与当前布局定义有关的环境变化才触发布局重算。

例如：

- Grid 布局依赖可用宽度时，宽度变化触发重算。
- Absolute 布局采用固定坐标时，视口变化不必然触发重算。
- 使用百分比尺寸时，父级空间变化应触发重算。

### 12.4 断点

允许定义断点驱动的布局策略变化。

但断点只是策略选择条件，不应成为独立的布局领域本体。

### 12.5 防止频繁重排

系统应支持：

- 输入变化合并。
- 重排请求去抖或调度。
- 取消过期求解。
- 结果版本校验。
- 旧结果保留策略。

异步求解完成后，如果输入版本已经过期，不得覆盖较新的布局结果。

## 13. 多层级布局与嵌套容器

### 13.1 嵌套布局

LayoutDefinition 可以包含子布局。

父级负责分配子布局的空间，子布局负责组织内部对象。

### 13.2 布局树

系统应建立明确的 Layout Tree。

每个节点至少包含：

- Layout ID。
- Parent Layout ID。
- LayoutSpace。
- Strategy。
- Items。
- Children。
- Constraints。

### 13.3 层级约束

必须保证：

1. 不允许形成循环父子关系。
2. 子布局必须能够解析父级空间。
3. 局部空间变换必须可组合。
4. 子布局的边界应能够映射到父级空间。
5. 父级布局变化应按依赖关系传播至子级。
6. 无关子树变化不得导致整棵布局树无条件重算。

### 13.4 布局执行顺序

默认按照父级空间准备、子级布局求解的依赖关系执行。

对于需要反向尺寸测量的布局策略，可以定义 Measure 阶段，但必须显式声明依赖，避免隐式循环。

## 14. LayoutResult 与 Scene Model 集成

Layout Layer 的输出必须由 Scene Manager 消费。

### 14.1 Scene Manager 职责

Scene Manager 负责：

- 接收 LayoutResult。
- 解析 Geometry 引用。
- 组合 Transform。
- 建立 Scene Node。
- 维护场景层级。
- 处理场景增量更新。

### 14.2 Layout Layer 不负责

- 创建 Renderer 专属对象。
- 创建 GPU Buffer。
- 创建 Canvas 绘制命令。
- 管理渲染资源。
- 决定绘制顺序之外的 Renderer 内部实现细节。

### 14.3 场景更新

LayoutResult 更新时，Scene Manager 应比较版本和 Item ID。

仅对发生变化的 Scene Node 执行必要更新。

LayoutResult 与 Scene Model 之间必须保留可追踪的来源关联。

## 15. Semantic Pipeline 集成

Layout Layer 必须作为独立语义阶段接入 Semantic Pipeline。

建议阶段标识：

```ts
const LAYOUT_STAGE = "layout";
```

### 15.1 输入

Layout Stage 输入包括：

- LayoutDefinition。
- GeometryResult。
- PatternResult。
- LayoutEnvironment。
- Layout Configuration。
- Execution Context。

### 15.2 输出

输出包括：

- LayoutResult。
- Layout Diagnostics。
- Layout Metrics。
- Dependency Metadata。

### 15.3 依赖关系

默认依赖：

```text
Geometry
   |
   v
Pattern
   |
   v
Layout
   |
   v
Scene Model
```

此依赖关系表达默认数据流，不意味着所有场景必须执行全部上游阶段。

当布局直接使用 Geometry 集合而不依赖 Pattern 时，可以跳过 Pattern 阶段。

### 15.4 执行模式

Layout Stage 应支持：

- FULL：完整布局求解。
- INCREMENTAL：增量布局求解。
- TARGETED：指定布局子树或布局项求解。

执行模式必须符合 GAQ-01-02 的 Pipeline 约定。

### 15.5 异步与 Worker

复杂布局求解可以采用异步执行或 Worker。

但 Worker 只是执行位置，不改变 Layout 的领域语义。

Worker 执行必须支持取消、输入版本检查和结果序列化。

## 16. 增量布局、缓存与确定性

### 16.1 增量布局

布局输入发生变化时，应识别影响范围。

可能的失效来源：

- LayoutDefinition 变化。
- LayoutItem 增删。
- Geometry Bounds 变化。
- PatternResult 变化。
- Constraint 变化。
- LayoutSpace 变化。
- LayoutEnvironment 变化。
- Solver Configuration 变化。

### 16.2 失效传播

失效传播必须遵循布局树和依赖图。

父级空间变化可能影响所有依赖该空间的子级布局。

单个独立子布局内部的变化，不应自动导致无关布局重新求解。

### 16.3 缓存 Key

建议缓存 Key 由以下信息构成：

```text
LayoutDefinition Version
+ LayoutSpace Version
+ LayoutItem Set Version
+ Geometry Bounds Version
+ Pattern Result Version
+ Constraint Set Version
+ Environment Version
+ Solver ID
+ Solver Version
+ Configuration Version
```

缓存必须包含影响结果的全部关键输入。

### 16.4 确定性

同样的布局输入应产生稳定的布局结果。

使用随机分布或随机扰动时，必须显式传递随机种子。

### 16.5 稳定身份

布局求解不得无必要地重新生成 Item ID。

对象顺序和稳定身份必须尽可能保持。

增量布局不得因为非相关元素的变化而造成全部元素位置无理由抖动。

## 17. 数值精度与空间边界

### 17.1 数值约束

布局计算必须定义统一的数值精度策略。

应考虑：

- 浮点误差。
- 极小尺寸。
- 极大坐标。
- 近似相等。
- 边界比较。
- 迭代求解误差。

### 17.2 容差

布局约束必须支持明确的容差策略。

不得在不同 Solver 中使用未声明且不一致的容差判断。

### 17.3 边界处理

布局结果必须明确对象是否超出可用空间。

允许的处理策略包括：

- clip。
- shrink。
- overflow。
- reject。
- reposition。

具体策略必须由布局定义或约束明确声明。

不得由 Renderer 隐式决定布局边界行为。

## 18. 性能与资源管理

### 18.1 性能目标

布局系统应避免：

- 每帧重复执行静态布局。
- 对未变化的布局树重复求解。
- 为简单布局引入不必要的复杂优化算法。
- 因异步结果过期而反复提交无效结果。

### 18.2 资源限制

必须支持可配置的资源限制：

- 最大 LayoutItem 数量。
- 最大布局树深度。
- 最大约束数量。
- 最大求解时间。
- 最大迭代次数。
- 最大中间状态数量。

### 18.3 性能指标

建议采集：

```ts
interface LayoutMetrics {
  itemCount: number;

  constraintCount: number;

  solveDuration: number;

  iterationCount?: number;

  cacheHit: boolean;

  invalidatedItemCount: number;

  affectedSubtreeCount: number;
}
```

### 18.4 性能优化顺序

优先实施：

1. 避免不必要的布局执行。
2. 建立正确的失效传播。
3. 优化布局树增量计算。
4. 复用中间结果。
5. 优化 Solver。
6. 在确有收益时引入 Worker 并行执行。

不得将 Worker 作为解决所有布局性能问题的默认手段。

## 19. 错误处理与可观测性

### 19.1 诊断模型

```ts
interface LayoutDiagnostic {
  code: string;

  severity: "info" | "warning" | "error";

  message: string;

  layoutId?: string;

  itemIds?: string[];

  constraintIds?: string[];

  details?: Record<string, unknown>;
}
```

### 19.2 诊断要求

系统必须能够识别：

- 无效布局定义。
- 不存在的 Geometry 引用。
- 无效空间尺寸。
- 约束冲突。
- 求解超时。
- 求解不收敛。
- 数值异常。
- 资源限制超出。
- 过期求解结果。

### 19.3 事件

建议定义以下事件：

- `layout:started`
- `layout:completed`
- `layout:failed`
- `layout:cancelled`
- `layout:invalidated`
- `layout:constraint-conflict`
- `layout:result-discarded`

事件应遵循 GAQ-01-05 的 Runtime 事件与错误治理规范。

## 20. 测试规范

### 20.1 单元测试

必须覆盖：

- LayoutDefinition 校验。
- LayoutItem 身份和引用。
- LayoutSpace 坐标计算。
- 各基础布局策略。
- 约束解析。
- 硬约束和软约束。
- 局部与全局变换。
- 边界计算。
- 数值容差。

### 20.2 Solver 测试

必须覆盖：

- 正常求解。
- 无解约束。
- 多约束冲突。
- 超时。
- 不收敛。
- 部分求解。
- 确定性。
- 不同 Solver 的结果契约。

### 20.3 增量测试

必须验证：

1. 单个 Item 更新不会无条件重算整个布局树。
2. 父级空间变化能够正确传播。
3. 无关子树不会被错误失效。
4. 增量结果与完整求解语义一致。
5. 过期异步结果不会覆盖新结果。

### 20.4 集成测试

必须覆盖：

- Geometry → Layout。
- Pattern → Layout。
- Layout → Scene Manager。
- Layout → Semantic Pipeline。
- Layout Worker 执行。
- 多实例隔离。
- Runtime 生命周期中的布局取消与恢复。

### 20.5 视觉回归

应建立典型布局用例：

- Grid。
- Flow。
- Radial。
- Circular。
- Masonry。
- Hierarchical。
- Nested Layout。
- Constraint-based Layout。

视觉回归应验证最终渲染结果，但不能替代布局领域单元测试。

## 21. 验收标准

GAQ-02-03 的实现至少满足以下要求：

| 编号 | 验收项 | 标准 |
|---|---|---|
| LAY-001 | 领域模型 | LayoutDefinition、LayoutItem、LayoutResult 完整 |
| LAY-002 | 空间模型 | 支持明确的 LayoutSpace |
| LAY-003 | 基础策略 | Absolute、Flow、Grid、Radial 可执行 |
| LAY-004 | 扩展机制 | LayoutStrategy 可注册和扩展 |
| LAY-005 | 约束模型 | 支持硬约束、软约束和优先级 |
| LAY-006 | 冲突诊断 | 不可满足约束能够明确报告 |
| LAY-007 | 求解器 | Solver 与策略解耦 |
| LAY-008 | 嵌套布局 | 支持多层级布局空间 |
| LAY-009 | 增量计算 | 支持失效传播和局部重算 |
| LAY-010 | 确定性 | 相同输入能够产生稳定结果 |
| LAY-011 | Scene 集成 | LayoutResult 能够被 Scene Manager 消费 |
| LAY-012 | Pipeline 集成 | 支持 FULL、INCREMENTAL、TARGETED |
| LAY-013 | 异步执行 | 支持取消和过期结果检测 |
| LAY-014 | 可观测性 | 支持诊断、事件和指标 |
| LAY-015 | 测试体系 | 单元、求解器、增量和集成测试通过 |

以上为目标验收标准，不代表当前代码已经全部实现或通过测试。

## 22. 分阶段实施建议

### Phase 1：领域模型

- 定义 LayoutDefinition。
- 定义 LayoutItem。
- 定义 LayoutSpace。
- 定义 LayoutResult。
- 定义 LayoutDiagnostic。
- 建立基础领域校验。

### Phase 2：基础布局策略

- 实现 Absolute Layout。
- 实现 Flow Layout。
- 实现 Grid Layout。
- 实现 Radial Layout。
- 建立 LayoutStrategy Registry。

### Phase 3：约束与求解

- 定义 LayoutConstraint。
- 实现硬约束和软约束。
- 建立 Constraint Conflict Detection。
- 建立 LayoutSolver 抽象。
- 实现基础求解器。

### Phase 4：层级与增量

- 实现 Layout Tree。
- 实现嵌套布局。
- 实现局部坐标系。
- 实现增量失效传播。
- 实现缓存与稳定身份。

### Phase 5：Pipeline 与 Scene 集成

- 注册 Layout Stage。
- 接入 GeometryResult。
- 接入 PatternResult。
- 输出 LayoutResult。
- 集成 Scene Manager。
- 完成异步与 Worker 执行支持。

### Phase 6：质量完善

- 完成策略测试。
- 完成约束测试。
- 完成增量一致性测试。
- 完成视觉回归。
- 建立性能基线。

## 23. 禁止事项

以下实现方式不符合本规范：

1. 在 Renderer 中直接实现布局求解。
2. 将布局位置直接写入 Geometry 原始定义。
3. 让 Pattern Layer 承担通用空间布局职责。
4. 将动态运动状态直接写入静态 LayoutResult。
5. 使用无稳定身份的数组索引作为长期布局对象标识。
6. 静默忽略 Required 约束冲突。
7. 在异步求解完成后无条件覆盖当前布局结果。
8. 将 Canvas、WebGL 或 WebGPU 私有资源放入 LayoutResult。
9. 将所有布局策略绑定到一个不可扩展的巨大条件分支。
10. 在没有输入变化时每帧重新执行静态布局。
11. 将具体 Solver 算法作为 Layout 领域模型的一部分。
12. 以视觉回归测试代替领域模型和求解器测试。

## 24. 与后续规范的关系

本规范建立 Layout Layer 的领域语义和空间布局基础。

后续规范分别定义：

- **GAQ-02-04：Motion Layer 领域语义模型与时间驱动运动规范**——定义运动、时间状态、轨迹、动画求值及其与静态布局的协作。
- **GAQ-02-05：Color Layer 领域语义模型与生成式色彩规范**——定义色彩模型、色彩关系、调色板、色彩生成及色彩分配。
- **GAQ-02-06：Material Layer 领域语义模型与视觉材质规范**——定义材质本体、表面属性、材质参数和渲染表现映射。

## 25. 规范冻结建议

本规范建议冻结以下架构决策：

1. Layout Layer 是独立的空间组织与布局求解语义层。
2. LayoutDefinition 与 LayoutResult 必须分离。
3. LayoutSpace 必须独立于 Renderer Viewport。
4. LayoutStrategy 与 LayoutSolver 必须解耦。
5. Layout 必须支持硬约束、软约束及冲突诊断。
6. Layout 必须支持嵌套空间和局部坐标系。
7. LayoutResult 是 Scene Manager 的正式输入之一。
8. 静态布局与时间驱动运动必须保持边界。
9. 增量求解必须保证与完整求解的结果语义一致。
10. 布局领域模型不得依赖具体渲染后端。

**规范状态：Proposed。**

上述决策在获得明确批准前，不视为正式冻结。