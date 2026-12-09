# GAQ-02-01：Geometry Layer 领域语义模型与几何生成规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-02-01 |
| 规范名称 | Geometry Layer 领域语义模型与几何生成规范 |
| 所属系列 | GAQ-02 六层语义执行体系 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| 适用包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-00-01、GAQ-01-02、GAQ-01-07 |
| 下游规范 | GAQ-02-02、GAQ-02-03、GAQ-03 |

---

## 1. 规范目标

### 1.1 建设背景

Geometry 是生成式几何艺术引擎的基础语义层。

它决定艺术对象具有什么几何结构、空间属性和几何关系，为 Pattern、Layout、Motion、Color、Material 等语义层提供基础对象。

Geometry 不应被理解为简单的图形绘制工具集合，也不应与 Canvas Path、SVG Element 或 GPU Primitive 等渲染实现混为一谈。

本规范将 Geometry 定义为：

**用于描述、构造、组合、变换和验证几何对象的领域语义体系。**

Geometry Layer 的输出应当具有独立于具体 Renderer 的语义表达能力，并能够被后续语义层稳定消费。

### 1.2 规范目标

本规范建立以下内容：

1. Geometry Layer 的领域本体；
2. 几何对象分类体系；
3. 几何原语与几何实体模型；
4. 几何变换模型；
5. 几何组合与派生模型；
6. 几何空间关系模型；
7. 几何边界与度量模型；
8. 几何生成与验证契约；
9. Geometry Result 数据结构；
10. 几何确定性、缓存与版本规则；
11. Geometry Layer 与其他语义层的边界；
12. Geometry 的测试与质量验收标准。

### 1.3 规范边界

本规范定义 Geometry 的领域语义，不规定具体 Renderer 的实现细节。

不属于本规范的内容：

- Pattern 的重复、阵列和图案生成规则；
- Layout 的空间排布和布局策略；
- Motion 的时间变化与动画求值；
- Color 的色彩分配和色彩关系；
- Material 的填充、描边和材质表现；
- Canvas2D、WebGL、WebGPU 的绘制 API；
- GPU Buffer、Shader 和纹理资源管理。

这些内容分别由后续规范定义。

---

## 2. Geometry Layer 本体定位

### 2.1 几何本体

Geometry Layer 描述艺术对象的几何存在形式。

几何对象至少具有以下基本语义：

| 本体属性 | 说明 |
|---|---|
| Identity | 几何对象的稳定身份 |
| Geometry Type | 几何对象的类型 |
| Geometry Data | 几何结构数据 |
| Dimension | 几何维度 |
| Coordinate Space | 所属坐标空间 |
| Transform | 几何变换 |
| Bounds | 几何边界 |
| Relations | 与其他几何对象的关系 |
| Metadata | 几何对象元数据 |

这些属性共同构成 Geometry Entity 的领域表达。

### 2.2 Geometry 的核心职责

Geometry Layer 负责回答：

- 对象是什么几何形态？
- 对象由哪些几何数据构成？
- 对象位于什么坐标空间？
- 对象经过了什么几何变换？
- 对象具有怎样的几何边界？
- 对象之间存在什么几何关系？
- 几何结构是否合法？
- 几何对象如何派生为新的几何对象？

### 2.3 Geometry 与绘制的区别

必须严格区分几何定义和绘制行为。

| 维度 | Geometry Layer | Renderer |
|---|---|---|
| 核心职责 | 定义几何结构 | 将几何结构表现出来 |
| 输入 | 几何配置和几何依赖 | Scene Snapshot |
| 输出 | Geometry Result | 绘制结果 |
| 主要数据 | 点、线、曲线、路径、变换 | 绘制指令、GPU Buffer |
| 技术依赖 | 几何数学与领域模型 | Canvas、WebGL、WebGPU |
| 生命周期 | Semantic Pipeline | Rendering Lifecycle |

同一 Geometry Result 应能够被不同 Renderer 消费，而不需要重新定义几何语义。

### 2.4 Geometry 不等于 Shape

Shape 是 Geometry 的一种对象类型，而不是 Geometry 的全部。

Geometry 还包括：

- 点和向量；
- 线段和曲线；
- 闭合区域；
- 多边形；
- 路径；
- 复合几何体；
- 几何集合；
- 几何关系；
- 几何变换；
- 空间边界。

因此，不能将 Geometry Layer 简化为 Shape Factory。

---

## 3. 几何对象分类体系

### 3.1 分类原则

Geometry 应采用可扩展的几何对象分类体系。

分类依据包括：

- 几何维度；
- 几何结构；
- 几何拓扑；
- 是否具有内部区域；
- 是否由其他几何对象组合而成。

### 3.2 基础几何对象

| 类型 | 领域对象 | 说明 |
|---|---|---|
| Point | Point2D | 二维点 |
| Vector | Vector2D | 二维向量 |
| Line | Line2D | 无限直线 |
| Segment | LineSegment2D | 有限线段 |
| Ray | Ray2D | 射线 |
| Circle | Circle2D | 圆 |
| Ellipse | Ellipse2D | 椭圆 |
| Arc | Arc2D | 圆弧 |
| Rectangle | Rectangle2D | 矩形 |
| Polygon | Polygon2D | 多边形 |
| Polyline | Polyline2D | 折线 |
| Bezier | BezierCurve2D | 贝塞尔曲线 |
| Path | Path2D | 复合路径 |

以上构成初始内置几何对象集合，不意味着所有对象必须在同一个开发阶段实现。

### 3.3 复合几何对象

复合几何对象由多个基础几何对象构成。

包括：

- GeometryGroup；
- CompoundPath；
- CompositeShape；
- GeometryCollection；
- BooleanGeometry。

复合对象必须保留组成对象之间的结构关系。

### 3.4 参数化几何对象

参数化几何对象通过参数描述几何结构。

例如：

- 正多边形；
- 星形；
- 螺旋线；
- 正弦曲线；
- 参数曲线；
- 参数曲面。

参数化对象应保留其生成参数和生成算法版本。

参数化对象的生成结果可以被转换为规范化几何数据，但不得丢失必要的来源信息。

### 3.5 几何类型扩展

扩展几何类型必须遵循统一 Geometry Contract。

扩展类型至少需要提供：

- 稳定类型标识；
- 类型版本；
- 参数验证；
- 几何数据表达；
- 边界计算能力；
- 变换规则；
- 序列化规则；
- 必要的几何有效性检查。

---

## 4. 核心领域对象模型

### 4.1 Geometry Entity

Geometry Entity 是 Geometry Layer 的基本领域实体。

```ts
type GeometryId = string;

interface GeometryEntity<TData = unknown> {
  id: GeometryId;

  type: string;
  version: string;

  dimension: 2 | 3;

  coordinateSpaceId: string;

  data: TData;

  transform: Transform2D;

  bounds: GeometryBounds;

  metadata?: GeometryMetadata;
}
```

约束：

1. `id` 在所属 Scene 范围内必须稳定；
2. `type` 必须能够被 Geometry Registry 解析；
3. `version` 必须能够识别几何数据结构版本；
4. `dimension` 必须与实际几何数据一致；
5. `coordinateSpaceId` 必须指向有效坐标空间；
6. `transform` 必须符合变换契约；
7. `bounds` 必须与几何数据及变换状态一致。

### 4.2 GeometryData

GeometryData 描述几何对象的实际结构。

推荐采用按几何类型区分的类型模型。

```ts
interface Point2D {
  x: number;
  y: number;
}

interface LineSegmentData {
  start: Point2D;
  end: Point2D;
}

interface CircleData {
  center: Point2D;
  radius: number;
}

interface RectangleData {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PolygonData {
  vertices: Point2D[];
  closed: true;
}

interface PolylineData {
  vertices: Point2D[];
  closed: false;
}
```

实际实现应根据几何类型定义专用数据结构，避免使用缺乏约束的通用对象承载所有几何类型。

### 4.3 GeometryMetadata

Metadata 保存几何对象的来源和领域属性。

```ts
interface GeometryMetadata {
  source: {
    kind: 'primitive' | 'generated' | 'derived' | 'imported';
    generatorId?: string;
    generatorVersion?: string;
  };

  tags?: string[];

  attributes?: Record<string, unknown>;
}
```

Metadata 不得承担几何结构本身的存储职责。

### 4.4 GeometryCollection

GeometryCollection 用于组织多个几何实体。

```ts
interface GeometryCollection {
  id: string;

  geometries: GeometryEntity[];

  coordinateSpaceId: string;

  bounds: GeometryBounds;
}
```

集合必须支持：

- 稳定对象引用；
- 集合边界计算；
- 成员查询；
- 结构验证；
- 集合级变换；
- 序列化与反序列化。

---

## 5. 坐标空间模型

### 5.1 坐标空间是一级领域对象

几何坐标不能被默认理解为 Canvas 像素坐标。

Geometry Layer 必须显式区分：

- Geometry Local Space；
- Parent Space；
- Scene Space；
- Viewport Space；
- Device Space。

其中 Geometry Layer 主要负责 Local Space、Parent Space 和 Scene Space 之间的几何语义关系。

Viewport Space 与 Device Space 的转换由渲染与视口系统负责。

### 5.2 CoordinateSpace

```ts
interface CoordinateSpace {
  id: string;

  dimension: 2 | 3;

  parentId?: string;

  unit: 'unitless' | 'px' | 'mm' | 'cm' | 'm';

  origin: Point2D;

  metadata?: Record<string, unknown>;
}
```

上述单位为初始二维模型的示意定义。单位体系应根据项目实际需求扩展。

### 5.3 坐标空间约束

1. 每个 Geometry Entity 必须明确所属坐标空间；
2. 坐标空间之间的转换必须通过明确的变换关系；
3. 不允许隐式混用不同单位；
4. 不允许在缺少坐标空间信息时假定数据属于 Canvas；
5. 坐标空间层级不得存在循环；
6. 坐标空间转换结果必须可验证。

### 5.4 坐标系统约定

项目必须统一以下内容：

- 坐标原点；
- X 轴正方向；
- Y 轴正方向；
- 角度单位；
- 角度正方向；
- 长度单位；
- 矩阵存储顺序；
- 矩阵乘法约定。

建议领域层采用数学一致的坐标语义，视口和 Renderer 负责处理与具体图形 API 之间的坐标差异。

具体默认约定应在实现基线中冻结，不能由不同 Renderer 自行决定。

---

## 6. 几何变换模型

### 6.1 变换类型

Geometry Layer 至少支持：

| 变换 | 说明 |
|---|---|
| Translation | 平移 |
| Rotation | 旋转 |
| Scale | 缩放 |
| Reflection | 镜像 |
| Shear | 错切 |
| Composite Transform | 复合变换 |

### 6.2 Transform2D

```ts
interface Transform2D {
  translation: {
    x: number;
    y: number;
  };

  rotation: number;

  scale: {
    x: number;
    y: number;
  };

  shear?: {
    x: number;
    y: number;
  };
}
```

Transform2D 是领域表达形式，不要求 Renderer 直接使用该结构。

系统可以在内部转换为标准仿射矩阵，以便执行矩阵组合和点坐标变换。

### 6.3 变换组合

变换组合必须定义明确的矩阵顺序。

不得仅通过对象字段顺序推断变换语义。

必须验证：

- 平移组合；
- 旋转组合；
- 非均匀缩放；
- 镜像；
- 错切；
- 父子变换；
- 逆变换；
- 奇异矩阵。

### 6.4 变换不可变性

变换操作默认返回新的几何结果。

```ts
interface GeometryTransformer {
  translate(
    geometry: GeometryEntity,
    offset: Point2D
  ): GeometryEntity;

  rotate(
    geometry: GeometryEntity,
    angle: number,
    origin?: Point2D
  ): GeometryEntity;

  scale(
    geometry: GeometryEntity,
    factor: Point2D,
    origin?: Point2D
  ): GeometryEntity;

  transform(
    geometry: GeometryEntity,
    matrix: Matrix2D
  ): GeometryEntity;
}
```

变换器不得原地修改已提交的 Geometry Entity。

---

## 7. 几何组合与派生

### 7.1 组合模型

几何组合用于将多个几何对象组织为更高层次的几何结构。

主要包括：

- Group；
- Union；
- Intersection；
- Difference；
- XOR；
- Compound Path。

组合操作应区分结构组合与几何布尔运算。

### 7.2 结构组合

结构组合只建立对象之间的组织关系，不一定改变其几何结构。

例如：

```ts
interface GeometryGroup {
  id: string;

  children: GeometryId[];

  transform: Transform2D;

  bounds: GeometryBounds;
}
```

### 7.3 布尔运算

布尔运算作用于具有明确内部区域的几何对象。

需要支持的基本操作：

| 操作 | 语义 |
|---|---|
| Union | 几何并集 |
| Intersection | 几何交集 |
| Difference | 几何差集 |
| XOR | 对称差 |

布尔运算必须处理：

- 相交边界；
- 重合边界；
- 空结果；
- 多个不连续区域；
- 内部孔洞；
- 退化几何；
- 数值精度问题。

布尔运算的实际算法实现可以独立替换，但输出必须符合统一几何有效性契约。

### 7.4 派生几何

派生几何是通过已有几何对象计算得到的新几何对象。

例如：

- Offset；
- Inset；
- Buffer；
- Simplification；
- Subdivision；
- Tessellation；
- Sampling。

需要注意：某些操作可能涉及渲染准备或采样策略。

Geometry Layer 负责几何语义上的派生结果，不负责 GPU 专用数据生成。

---

## 8. 几何边界与空间关系

### 8.1 GeometryBounds

每个可参与场景组织的几何对象必须能够提供边界信息。

```ts
interface GeometryBounds {
  minX: number;
  minY: number;

  maxX: number;
  maxY: number;

  width: number;
  height: number;
}
```

边界必须满足：

- 数值有限；
- 最大值不小于最小值；
- 宽高与边界坐标一致；
- 与当前变换状态一致。

### 8.2 边界类型

至少区分：

- Local Bounds；
- Transformed Bounds；
- Collection Bounds；
- Conservative Bounds。

对于曲线、复合路径等对象，边界计算应考虑实际几何范围，而不是简单依赖控制点的最小最大值。

### 8.3 空间关系

Geometry Layer 可以提供基础空间关系计算。

包括：

- Contains；
- Intersects；
- Disjoint；
- Touches；
- Overlaps；
- Equals；
- Distance。

空间关系必须建立在明确的坐标空间和几何容差规则上。

### 8.4 空间关系与布局的边界

Geometry Layer 可以判断两个几何对象是否相交，但不负责决定它们应该如何排布。

例如：

- Geometry：判断两个对象是否重叠；
- Layout：决定如何消除重叠；
- Geometry：计算对象之间的距离；
- Layout：根据距离约束安排对象位置。

---

## 9. Geometry Generator 模型

### 9.1 生成器定位

Geometry Generator 是 Geometry Layer 内部负责生成几何实体的执行单元。

它可以生成：

- 基础几何原语；
- 参数化几何；
- 复合几何；
- 派生几何。

Generator 不得绕过 GAQ-01-07 定义的 Layer Contract。

### 9.2 Generator Contract

```ts
interface GeometryGenerator<TConfig, TResult> {
  id: string;

  version: string;

  validate(
    config: TConfig
  ): ValidationResult;

  generate(
    config: TConfig,
    context: GeometryGenerationContext
  ): TResult;
}
```

### 9.3 GeometryGenerationContext

```ts
interface GeometryGenerationContext {
  seed: number;

  coordinateSpace: CoordinateSpace;

  tolerance: GeometryTolerance;

  signal: AbortSignal;

  diagnostics: GeometryDiagnostics;
}
```

生成器应只接收完成生成所需的上下文，不得直接访问完整 Runtime。

### 9.4 参数验证

生成参数必须经过验证。

至少检查：

- 数值是否有限；
- 半径是否符合约束；
- 边长是否有效；
- 顶点数量是否满足要求；
- 角度是否有效；
- 坐标空间是否存在；
- 变换矩阵是否有效；
- 生成规模是否超出限制。

### 9.5 生成规模限制

生成器应能够声明资源需求或生成规模约束。

例如：

- 最大顶点数；
- 最大对象数；
- 最大递归深度；
- 最大采样数量；
- 最大计算复杂度等级。

具体阈值由运行环境和性能治理规范确定，不应在 Geometry 领域模型中随意硬编码。

---

## 10. Geometry Layer 执行契约

### 10.1 LayerDefinition

Geometry Layer 必须遵循 GAQ-01-07 定义的 Layer Contract。

其执行输入应包含：

- Geometry Configuration；
- 已解析的几何依赖；
- Coordinate Space；
- Seed；
- Geometry Generation Context。

其输出应为可验证的 Geometry Result。

### 10.2 GeometryInput

```ts
interface GeometryInput {
  configuration: GeometryConfiguration;

  coordinateSpace: CoordinateSpace;

  dependencies: GeometryDependencies;
}
```

GeometryConfiguration 的内部结构由具体几何类型和生成器决定。

### 10.3 GeometryOutput

```ts
interface GeometryOutput {
  geometries: GeometryEntity[];

  collections?: GeometryCollection[];

  coordinateSpaces: CoordinateSpace[];

  bounds: GeometryBounds;

  metadata: GeometryOutputMetadata;
}
```

### 10.4 GeometryResult

Geometry Layer 的最终结果必须符合统一 LayerResult 契约。

```ts
type GeometryResult =
  LayerResult<GeometryOutput>;
```

### 10.5 执行阶段

Geometry Layer 内部建议划分为：

```text
Geometry Configuration
        │
        ▼
Configuration Validation
        │
        ▼
Generator Resolution
        │
        ▼
Geometry Generation
        │
        ▼
Transform Resolution
        │
        ▼
Bounds Calculation
        │
        ▼
Geometry Validation
        │
        ▼
Geometry Result
```

以上是 Geometry Layer 的内部处理阶段，不应取代 Runtime 的统一 Pipeline 调度。

---

## 11. 几何有效性与数值精度

### 11.1 有效性原则

Geometry Result 必须通过几何有效性验证。

至少包括：

- 坐标有限性；
- 几何结构完整性；
- 顶点顺序合法性；
- 变换有效性；
- 边界一致性；
- 引用完整性；
- 坐标空间一致性。

### 11.2 退化几何

系统必须识别常见退化情况：

- 零长度线段；
- 零半径圆；
- 零面积多边形；
- 重复顶点；
- 自相交多边形；
- 奇异变换；
- 非法曲线参数；
- 空几何集合。

对于不同几何类型，应定义允许、警告或拒绝策略。

### 11.3 数值容差

几何运算不得依赖简单的浮点数完全相等比较。

应提供统一的 GeometryTolerance。

```ts
interface GeometryTolerance {
  absolute: number;

  relative: number;

  angular: number;
}
```

容差策略必须明确：

- 默认值；
- 使用场景；
- 传递方式；
- 数值稳定性；
- 对几何结果的影响。

不同算法不得各自隐式采用互不兼容的容差。

### 11.4 精度策略

必须避免：

- 过早进行整数取整；
- 在领域层将坐标强制转换为像素；
- 不必要的浮点格式转换；
- 对大型坐标直接使用低精度中间计算；
- 将边界误差传递给下游布局算法。

---

## 12. 确定性与随机生成

### 12.1 确定性要求

对于声明为 Deterministic 的 Geometry Generator：

相同的配置、输入依赖、Seed、实现版本和数值环境，应产生语义等价的几何结果。

### 12.2 随机生成

随机几何生成必须使用 Runtime 提供的 Seed。

禁止直接在 Generator 内部无约束地使用全局随机源。

### 12.3 随机子流

复杂生成器可以派生独立随机子流。

例如：

```text
Geometry Seed
      │
      ├── Primitive Seed
      ├── Vertex Seed
      ├── Curve Seed
      └── Variation Seed
```

派生规则必须稳定，不能依赖执行时的调用顺序。

### 12.4 可重复生成

必须支持：

- 固定 Seed 生成；
- Seed 替换；
- 相同 Seed 重建；
- 生成结果摘要；
- 生成算法版本追踪。

---

## 13. 缓存与增量计算

### 13.1 缓存对象

Geometry Layer 可以缓存：

- 参数化几何生成结果；
- 变换结果；
- 几何边界；
- 空间关系计算结果；
- 几何派生结果。

### 13.2 缓存 Key

建议包含：

```text
Geometry Cache Key =
  Generator ID
  + Generator Version
  + Configuration Hash
  + Dependency Hash
  + Coordinate Space Version
  + Transform Hash
  + Seed
  + Tolerance
```

### 13.3 增量计算

当部分几何输入发生变化时，应尽可能只重新计算受影响的几何对象。

例如：

- 修改单个独立图形参数，不应强制重新生成所有独立几何对象；
- 修改共享坐标空间变换，需要重新计算依赖该空间的对象；
- 修改生成器版本，应使该生成器产生的缓存失效；
- 修改数值容差，应重新计算依赖该容差的几何结果。

### 13.4 缓存安全

缓存必须遵循 GAQ-01-02 和 GAQ-01-07 的一致性约束。

无法确认输入完整性或结果兼容性时，不得复用缓存。

---

## 14. 与其他语义层的关系

### 14.1 Geometry 与 Pattern

Geometry 提供基础几何对象。

Pattern 基于几何对象组织重复、阵列和结构模式。

Geometry 不负责决定图案的重复数量和排列规则。

### 14.2 Geometry 与 Layout

Geometry 提供几何结构、边界和空间关系。

Layout 使用这些信息执行空间组织、位置分配和约束求解。

Geometry 不负责布局策略。

### 14.3 Geometry 与 Motion

Geometry 提供静态几何结构和可变换对象。

Motion 定义对象随时间变化的动态行为。

Motion 的帧级结果可以引用 Geometry Entity，但不得直接修改静态几何结果。

### 14.4 Geometry 与 Color

Geometry 可以提供对象身份和几何分组信息。

Color 根据对象语义进行颜色分配。

Geometry 不负责颜色选择和色彩关系。

### 14.5 Geometry 与 Material

Geometry 可以提供路径、轮廓和边界等信息。

Material 使用这些信息定义对象表现属性。

Geometry 不负责填充、描边、透明度或混合语义。

---

## 15. 与 Scene Model 的关系

### 15.1 Geometry Result 的交付

Geometry Result 应通过 Semantic Pipeline 交付 Scene Manager。

不得由 Geometry Generator 直接创建 Renderer 私有对象。

### 15.2 Scene 中的几何引用

Scene Model 应引用 Geometry Entity，而不是复制一份未经管理的几何配置。

几何引用应具备：

- Geometry ID；
- Geometry Version；
- Coordinate Space ID；
- 必要的变换信息；
- 边界信息。

### 15.3 几何版本更新

当 Geometry Result 发生变化时：

1. 生成新的几何结果版本；
2. 更新受影响的 Scene Object 引用；
3. 重新验证相关语义依赖；
4. 生成新的 Scene Snapshot；
5. 通过 Scene Commit 提交。

### 15.4 Renderer 边界

Renderer 可以将 Geometry Result 转换为：

- Canvas Path；
- SVG Path；
- WebGL Vertex Buffer；
- WebGPU Geometry Buffer。

这些转换属于 Renderer 或 Render Preparation 的职责，不属于 Geometry Layer。

---

## 16. 测试规范

### 16.1 基础对象测试

覆盖：

- Point；
- Vector；
- Line；
- Segment；
- Circle；
- Ellipse；
- Rectangle；
- Polygon；
- Polyline；
- Bezier；
- Path。

### 16.2 变换测试

覆盖：

- 平移；
- 旋转；
- 缩放；
- 镜像；
- 错切；
- 复合变换；
- 父子变换；
- 逆变换；
- 奇异矩阵。

### 16.3 组合测试

覆盖：

- Geometry Group；
- Compound Path；
- Union；
- Intersection；
- Difference；
- XOR；
- 空结果；
- 不连续结果；
- 内部孔洞。

### 16.4 数值测试

覆盖：

- 零值；
- 极小值；
- 极大值；
- 非有限数值；
- 精度边界；
- 退化几何；
- 自相交结构；
- 边界一致性。

### 16.5 确定性测试

覆盖：

- 固定 Seed；
- 重复生成；
- Seed 派生；
- 不同执行顺序；
- 缓存命中；
- 缓存失效；
- Generator 版本变化。

### 16.6 集成测试

覆盖：

- Geometry Layer 独立执行；
- Geometry 与 Pattern 集成；
- Geometry 与 Layout 集成；
- Geometry Result 交付 Scene Manager；
- Scene Commit；
- 增量更新；
- 执行取消；
- 错误传播。

### 16.7 性能测试

应针对不同几何规模测试：

- 对象生成耗时；
- 顶点处理耗时；
- 变换耗时；
- 边界计算耗时；
- 布尔运算耗时；
- 缓存命中率；
- 内存占用。

性能指标应在统一测试环境下采集，不得用单次运行结果作为稳定性能结论。

---

## 17. 验收标准

| 编号 | 验收项 | 通过标准 |
|---|---|---|
| AC-01 | Geometry 本体 | 几何对象具有明确的领域定义 |
| AC-02 | 类型体系 | 基础与复合几何类型可扩展 |
| AC-03 | 对象身份 | 几何对象具有稳定 ID |
| AC-04 | 坐标空间 | 几何对象具有明确坐标空间 |
| AC-05 | 变换模型 | 支持统一二维变换语义 |
| AC-06 | 变换组合 | 变换顺序和矩阵约定明确 |
| AC-07 | 几何边界 | 边界结果有效且可验证 |
| AC-08 | 几何组合 | 支持结构组合和布尔运算的明确区分 |
| AC-09 | 空间关系 | 基础空间关系可计算 |
| AC-10 | 生成器契约 | Generator 遵循统一执行接口 |
| AC-11 | 参数验证 | 非法几何输入能够被识别 |
| AC-12 | 数值容差 | 几何运算采用统一容差策略 |
| AC-13 | 确定性 | 确定性生成器支持可重复生成 |
| AC-14 | 随机管理 | 随机生成使用 Runtime Seed |
| AC-15 | 缓存 | 缓存 Key 包含必要语义输入 |
| AC-16 | 增量执行 | 支持受影响几何对象的局部重算 |
| AC-17 | 层间边界 | Geometry 不承担 Pattern、Layout 等职责 |
| AC-18 | Scene 集成 | Geometry Result 能够交付 Scene Manager |
| AC-19 | Renderer 独立性 | 几何领域模型不依赖具体 Renderer |
| AC-20 | 测试覆盖 | 基础、变换、组合、数值和集成测试完整 |

---

## 18. 实施阶段与优先级

### G1：基础几何本体

优先实现：

- Geometry Entity；
- Geometry Type；
- Point；
- Vector；
- Line；
- Segment；
- Circle；
- Rectangle；
- Polygon；
- Geometry Bounds；
- Coordinate Space。

### G2：几何变换体系

实现：

- Transform2D；
- Matrix2D；
- Translation；
- Rotation；
- Scale；
- Reflection；
- Composite Transform；
- 父子变换。

### G3：路径与曲线

实现：

- Polyline；
- Bezier；
- Arc；
- Path；
- Compound Path；
- 曲线边界计算；
- 曲线采样基础能力。

### G4：几何组合与派生

实现：

- Geometry Group；
- Boolean Geometry；
- Offset；
- Simplification；
- Subdivision；
- Geometry Collection。

### G5：生成器与执行集成

实现：

- Geometry Generator；
- Generator Registry；
- Geometry Layer Contract；
- Geometry Result；
- Pipeline 集成；
- Scene Manager 交付；
- 增量执行与缓存。

以上阶段是建议的实施顺序，不代表现有代码已经具备或缺失其中任何具体能力。实际迁移应以代码审查和测试结果为依据。

---

## 19. 架构约束与禁止事项

必须禁止以下实现：

1. 将 Geometry 等同于 Canvas Path；
2. 将 Geometry Entity 直接绑定 Canvas、SVG 或 GPU 对象；
3. 将 Pattern 重复规则放入 Geometry Generator；
4. 将 Layout 策略放入 Geometry Transformer；
5. 将动画状态写入静态 Geometry Entity；
6. 将 Color 或 Material 字段混入几何结构；
7. 使用全局随机数生成不可重复几何；
8. 使用隐式坐标空间转换；
9. 在几何运算中使用不一致的数值容差；
10. 原地修改已经提交的几何结果；
11. 让 Renderer 重新解释 Geometry Configuration；
12. 绕过 Semantic Pipeline 直接修改 Scene。

---

## 20. 最终规范结论

Geometry Layer 是生成式几何艺术引擎的基础领域语义层。

它必须建立独立、稳定、可扩展的几何本体，并通过统一 Layer Contract 接入 Runtime。

其架构职责可归纳为：

- Geometry Entity 定义几何对象；
- Coordinate Space 定义几何坐标语义；
- Transform 定义几何变换；
- Geometry Generator 负责几何构造；
- Geometry Operator 负责几何组合和派生；
- Geometry Validator 负责几何有效性；
- Geometry Result 负责向下游交付规范化结果；
- Scene Manager 负责将几何结果纳入场景模型。

**最终原则：Geometry 定义对象的几何存在形式，不决定对象如何排列、如何运动、如何着色或如何被绘制。**

Geometry Layer 必须保持领域独立、执行统一、结果不可变和 Renderer 无关。