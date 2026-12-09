# GAQ-03-04：Scene Transform 与空间计算规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-03-04 |
| 规范名称 | Scene Transform 与空间计算规范 |
| 所属系列 | GAQ-03：场景模型与渲染图 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Domain / Engineering |
| 上游规范 | GAQ-03-01、GAQ-03-02、GAQ-03-03、GAQ-02-01 |
| 下游规范 | GAQ-03-05、GAQ-03-06 |

---

## 1. 规范目标

本规范定义 Scene Graph 中节点的空间变换模型、坐标空间体系、矩阵运算、父子变换继承、边界计算和空间查询规则。

Scene Transform 是 Scene Model 将节点局部空间关系转换为场景空间关系的基础机制。

本规范重点解决：

1. 如何统一 Geometry、Pattern、Layout 和 Scene Node 的坐标表达。
2. 如何定义 Local Space、Parent Space、World Space 和 View Space。
3. 如何建立统一的二维 Transform 数据模型。
4. 如何定义平移、旋转、缩放、倾斜和矩阵组合。
5. 如何正确计算父子节点的 World Transform。
6. 如何管理 Transform 缓存及其失效。
7. 如何计算节点和子树的空间边界。
8. 如何执行坐标转换、命中测试和空间关系查询。
9. 如何处理负缩放、非均匀缩放、旋转和奇异矩阵。
10. 如何确保不同 Renderer 对空间变换的解释一致。

本规范以二维生成式艺术场景为核心，不将三维空间或摄像机系统作为首期实现要求。

## 2. 核心设计原则

### 2.1 Local First

每个 Scene Node 的 Transform 默认描述其相对于 Parent Node 的局部空间变换。

节点的 World Transform 由其祖先节点的 Transform 组合计算得出。

### 2.2 Single Transform Semantics

整个系统必须使用统一的 Transform 语义。

Geometry、Pattern、Layout、Scene、Renderer 不得分别定义互不兼容的变换规则。

### 2.3 Matrix as Execution Representation

公共 API 可以使用易理解的 Transform 属性，但执行层应统一转换为标准矩阵表示。

### 2.4 Deterministic Composition

相同 Transform 输入和相同节点层级必须产生确定的变换结果。

矩阵乘法顺序必须明确，不得依赖隐式实现约定。

### 2.5 Coordinate Space Explicitness

所有空间相关 API 必须明确输入和输出坐标空间。

禁止将 Local Position 与 World Position 混用。

### 2.6 Renderer Independence

Scene Transform 负责空间语义和空间计算。

Renderer 负责将标准变换转换为具体绘制后端可消费的数据。

## 3. 坐标空间模型

### 3.1 坐标空间分类

系统至少定义以下空间：

| 空间 | 定义 | 主要用途 |
|---|---|---|
| Local Space | 节点自身局部空间 | Geometry 和节点内部计算 |
| Parent Space | 父节点局部空间 | 节点相对定位 |
| World Space | 场景根节点所定义的世界空间 | 场景级空间计算 |
| View Space | 当前视图或视口空间 | 屏幕映射和视口交互 |
| Device Space | Renderer 实际使用的设备坐标空间 | Canvas/GPU 绘制 |

### 3.2 Local Space

Local Space 是节点自身的坐标参考系。

Geometry 顶点、局部路径和局部边界默认在 Local Space 中定义。

```ts
interface LocalPoint {
  readonly x: number;
  readonly y: number;
}
```

### 3.3 Parent Space

Parent Space 是节点父节点的局部坐标空间。

节点的 Local Transform 描述如何将自身 Local Space 映射到 Parent Space。

根节点没有普通父节点，其局部变换相对于 Scene World Space。

### 3.4 World Space

World Space 是场景内部统一的全局空间。

World Space 不等于屏幕坐标，也不应默认等于 CSS 像素坐标。

场景布局、空间查询、节点之间的相对关系应优先使用 World Space。

### 3.5 View Space

View Space 描述 World Space 到视图区域的映射结果。

视图变换不属于 Scene Node Transform。

```ts
interface ViewTransform {
  readonly matrix: Matrix3;
}
```

同一个 Scene 可以同时存在多个 View。

不同 View 不得改变 Scene Snapshot 中节点的 World Transform 语义。

### 3.6 Device Space

Device Space 是绘制后端实际使用的坐标空间。

例如：

- Canvas CSS Pixel。
- Canvas Backing Store Pixel。
- WebGL Clip Space。
- WebGPU NDC 或后端定义的等价空间。

Device Space 转换由 Renderer Adapter 负责。

## 4. Transform 领域模型

### 4.1 SceneTransform

```ts
interface SceneTransform {
  readonly position: Vector2;

  readonly rotation: number;

  readonly scale: Vector2;

  readonly skew: Vector2;

  readonly pivot: Vector2;
}
```

属性定义：

| 属性 | 说明 | 单位 |
|---|---|---|
| position.x | 水平平移 | Scene Unit |
| position.y | 垂直平移 | Scene Unit |
| rotation | 旋转角度 | Radian |
| scale.x | 水平缩放 | 无量纲 |
| scale.y | 垂直缩放 | 无量纲 |
| skew.x | X 方向倾斜参数 | Radian |
| skew.y | Y 方向倾斜参数 | Radian |
| pivot.x | 局部旋转与缩放中心 X | Local Unit |
| pivot.y | 局部旋转与缩放中心 Y | Local Unit |

### 4.2 默认值

```ts
const DEFAULT_TRANSFORM: SceneTransform = {
  position: { x: 0, y: 0 },
  rotation: 0,
  scale: { x: 1, y: 1 },
  skew: { x: 0, y: 0 },
  pivot: { x: 0, y: 0 }
};
```

默认 Transform 表示恒等变换。

### 4.3 Transform 与 Geometry 分离

Geometry 定义局部几何形状。

Transform 定义几何对象如何映射到其他空间。

禁止通过直接修改 Geometry 顶点实现普通节点移动、旋转或缩放。

特殊几何变形可以作为 Geometry 操作或独立效果处理，不得与基础 Transform 混淆。

### 4.4 Transform2D 与 Matrix3

执行层使用齐次坐标矩阵。

```ts
interface Matrix3 {
  readonly elements: readonly [
    number, number, number,
    number, number, number,
    number, number, number
  ];
}
```

数学表达：

\[
\begin{bmatrix}
x'\\
y'\\
1
\end{bmatrix}
=
\begin{bmatrix}
a & c & e\\
b & d & f\\
0 & 0 & 1
\end{bmatrix}
\begin{bmatrix}
x\\
y\\
1
\end{bmatrix}
\]

其中：

- \(a,d\) 主要表达缩放及旋转组合。
- \(b,c\) 主要表达旋转及倾斜组合。
- \(e,f\) 表达平移。

内部矩阵存储布局可以根据性能需要采用行主序或列主序，但必须在 API、序列化和 Renderer Adapter 边界明确约定。

## 5. Transform 组合模型

### 5.1 基础矩阵

平移矩阵：

\[
T(t_x,t_y)=
\begin{bmatrix}
1&0&t_x\\
0&1&t_y\\
0&0&1
\end{bmatrix}
\]

旋转矩阵：

\[
R(\theta)=
\begin{bmatrix}
\cos\theta&-\sin\theta&0\\
\sin\theta&\cos\theta&0\\
0&0&1
\end{bmatrix}
\]

缩放矩阵：

\[
S(s_x,s_y)=
\begin{bmatrix}
s_x&0&0\\
0&s_y&0\\
0&0&1
\end{bmatrix}
\]

倾斜矩阵：

\[
K(k_x,k_y)=
\begin{bmatrix}
1&\tan(k_x)&0\\
\tan(k_y)&1&0\\
0&0&1
\end{bmatrix}
\]

倾斜角接近导致矩阵奇异的区域时，必须执行数值安全检查。

### 5.2 组合顺序

本规范采用列向量表示，矩阵从左侧作用于列向量。

默认局部变换定义为：

\[
M_{local}
=
T(position)
\cdot T(pivot)
\cdot R(rotation)
\cdot K(skew)
\cdot S(scale)
\cdot T(-pivot)
\]

即：

1. 将局部坐标移动到 Pivot 参考系。
2. 执行缩放。
3. 执行倾斜。
4. 执行旋转。
5. 将 Pivot 参考系还原。
6. 应用节点平移。

具体矩阵顺序必须通过测试固定，禁止不同模块采用不同组合顺序。

### 5.3 父子变换

子节点的 World Transform 定义为：

\[
M_{world}(node)
=
M_{world}(parent)
\cdot M_{local}(node)
\]

根节点的 World Transform 等于根节点 Local Transform。

### 5.4 Transform Composition API

```ts
interface TransformMath {
  compose(
    transform: SceneTransform
  ): Matrix3;

  multiply(
    left: Matrix3,
    right: Matrix3
  ): Matrix3;

  invert(
    matrix: Matrix3
  ): Matrix3 | null;

  applyToPoint(
    matrix: Matrix3,
    point: LocalPoint
  ): LocalPoint;
}
```

### 5.5 变换分解

矩阵分解用于将 Matrix3 还原为可编辑 Transform。

```ts
interface TransformDecomposition {
  readonly position: Vector2;

  readonly rotation: number;

  readonly scale: Vector2;

  readonly skew: Vector2;

  readonly pivot: Vector2;
}
```

矩阵分解可能存在多组等价解。

因此：

- 必须定义分解规范。
- 必须定义负缩放处理方式。
- 必须处理反射矩阵。
- 必须处理接近奇异的矩阵。
- 不保证任意矩阵都能无损还原为原始 Transform 属性。

对于不支持稳定分解的矩阵，应允许使用 Matrix-only Transform 表达。

## 6. World Transform 计算

### 6.1 World Transform

```ts
interface WorldTransformResult {
  readonly nodeId: string;

  readonly localMatrix: Matrix3;

  readonly worldMatrix: Matrix3;

  readonly parentWorldMatrix?: Matrix3;

  readonly version: number;
}
```

World Transform 是节点相对于 Scene World Space 的完整变换。

### 6.2 计算算法

```ts
function calculateWorldTransform(
  nodeId: string,
  graph: SceneGraph,
  cache: WorldTransformCache
): Matrix3 {
  const node = graph.getNode(nodeId);

  if (!node) {
    throw new Error("Scene node not found");
  }

  const cached = cache.get(nodeId);

  if (cached && cache.isValid(nodeId)) {
    return cached.worldMatrix;
  }

  const local = composeTransform(node.transform);

  if (!node.parentId) {
    return local;
  }

  const parentWorld = calculateWorldTransform(
    node.parentId,
    graph,
    cache
  );

  const world = multiply(parentWorld, local);

  cache.set(nodeId, world);

  return world;
}
```

上述代码用于说明计算关系。实际实现必须避免深层场景树导致递归栈溢出，并采用可控的迭代计算策略。

### 6.3 批量计算

对大量节点，应提供批量 World Transform 计算能力。

```ts
interface WorldTransformResolver {
  resolve(
    snapshot: SceneSnapshot,
    nodeIds?: readonly string[]
  ): ReadonlyMap<string, WorldTransformResult>;
}
```

批量计算应尽量利用父节点结果，避免重复遍历祖先链。

### 6.4 计算复杂度

- 单节点无缓存计算：与节点深度相关。
- 全场景自顶向下计算：理想情况下为 O(N)。
- 局部节点更新：只重算受影响子树。
- 缓存命中：期望 O(1) 读取。

实际复杂度取决于图结构、缓存策略和更新范围。

## 7. Transform 缓存与失效

### 7.1 缓存内容

```ts
interface WorldTransformCacheEntry {
  readonly nodeId: string;

  readonly localVersion: number;

  readonly parentWorldVersion?: number;

  readonly worldMatrix: Matrix3;

  readonly worldVersion: number;
}
```

### 7.2 缓存有效性

缓存只有在以下条件均满足时才有效：

1. 当前节点 Local Transform 未变化。
2. 父节点 World Transform 未变化。
3. 节点父子关系未变化。
4. 当前缓存属于同一有效 Snapshot 或可验证的继承版本。

### 7.3 失效传播

节点 Transform 变化后，其后代节点的 World Transform 可能全部失效。

```text
Parent Transform Changed
          |
          v
Parent World Transform Invalid
          |
          v
Child World Transform Invalid
          |
          v
Descendant World Transform Invalid
```

缓存失效应限定在相关子树，避免全场景无差别清空。

### 7.4 缓存隔离

不同 Scene、不同 Snapshot 或不同 Runtime 实例的缓存不得在没有版本验证的情况下混用。

缓存数据属于计算派生状态，不应写入 Canonical Scene State。

### 7.5 缓存策略

允许采用：

- Lazy Evaluation。
- Eager Subtree Recalculation。
- Version-based Invalidation。
- Snapshot-scoped Cache。
- Frame-scoped Cache。

具体策略由 GAQ-06 性能规范进一步约束。

## 8. Bounding Box 与空间边界

### 8.1 Local Bounds

Local Bounds 描述几何对象在自身局部空间内的边界。

```ts
interface Bounds2D {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}
```

必须支持 Empty Bounds 状态。

### 8.2 World Bounds

World Bounds 是 Local Bounds 经 World Transform 映射后的轴对齐包围盒。

计算方法：

1. 获取 Local Bounds 四个角点。
2. 使用 World Matrix 变换四个角点。
3. 计算变换后坐标的最小和最大值。
4. 得到 World AABB。

```ts
interface BoundsResolver {
  getLocalBounds(nodeId: string): Bounds2D | null;

  getWorldBounds(nodeId: string): Bounds2D | null;

  getSubtreeBounds(nodeId: string): Bounds2D | null;
}
```

### 8.3 Oriented Bounds

对于需要保留旋转方向的空间查询，可支持 Oriented Bounding Box。

OBB 不替代 AABB。

AABB 适合快速粗筛，OBB 适合更精确的空间判断。

### 8.4 子树边界

Group Node 的 Subtree Bounds 应由符合边界策略的后代节点组合计算。

必须明确：

- 是否忽略不可见节点。
- 是否包含 Effect 扩展区域。
- 是否包含 Stroke 外扩。
- 是否包含 Shadow、Blur 和 Glow。
- 是否包含裁剪边界。

基础几何边界与最终视觉边界应分别表达。

### 8.5 Bounds 分类

```ts
interface NodeBounds {
  readonly localBounds?: Bounds2D;

  readonly worldBounds?: Bounds2D;

  readonly visualBounds?: Bounds2D;
}
```

- Local Bounds：局部几何范围。
- World Bounds：场景空间几何范围。
- Visual Bounds：考虑材质和视觉效果后的范围。

Visual Bounds 的具体计算与 Material 和 Renderer 能力有关，不在本规范中要求完整实现。

## 9. 坐标转换 API

### 9.1 Point Transformation

```ts
interface CoordinateTransformer {
  localToWorld(
    nodeId: string,
    point: LocalPoint
  ): WorldPoint;

  worldToLocal(
    nodeId: string,
    point: WorldPoint
  ): LocalPoint | null;

  worldToView(
    point: WorldPoint,
    view: ViewTransform
  ): ViewPoint;

  viewToWorld(
    point: ViewPoint,
    view: ViewTransform
  ): WorldPoint | null;
}
```

### 9.2 强类型坐标

```ts
interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

interface ViewPoint {
  readonly x: number;
  readonly y: number;
}

interface DevicePoint {
  readonly x: number;
  readonly y: number;
}
```

虽然运行时结构相同，但公共 API 应使用不同类型表达空间语义。

### 9.3 坐标转换失败

以下情况应返回明确失败结果：

- 节点不存在。
- 节点矩阵不可逆。
- View Transform 不可逆。
- 输入坐标包含非法数值。
- Snapshot Identity 不匹配。

不得在矩阵不可逆时静默返回错误坐标。

## 10. 空间关系与查询

### 10.1 基础空间关系

至少支持：

- Contains Point。
- Intersects Bounds。
- Contains Bounds。
- Disjoint。
- Overlaps。
- Touches。
- Within Distance。

### 10.2 空间查询接口

```ts
interface SpatialQuery {
  hitTest(
    point: WorldPoint,
    options?: HitTestOptions
  ): readonly SpatialHit[];

  queryBounds(
    bounds: Bounds2D,
    options?: SpatialQueryOptions
  ): readonly string[];

  queryRadius(
    center: WorldPoint,
    radius: number,
    options?: SpatialQueryOptions
  ): readonly string[];
}
```

### 10.3 Hit Test

Hit Test 至少分为两级：

**Broad Phase**

使用 World AABB、空间索引或其他快速边界结构筛选候选节点。

**Narrow Phase**

使用实际 Geometry 的路径、区域或其他精确几何表示判断命中。

Material 的透明度、描边和视觉效果是否影响命中，应由独立的命中测试策略决定。

### 10.4 空间索引

大型场景可以引入：

- Uniform Grid。
- Quadtree。
- R-Tree。
- BVH。

空间索引属于派生数据，不是 Scene Graph 的替代品。

索引必须与 Snapshot 和空间数据版本绑定。

首期可以先使用简单 AABB 遍历，不强制实现所有索引结构。

## 11. Transform 与 Layout、Motion 的边界

### 11.1 Layout

Layout 负责确定节点在布局空间中的组织和目标位置。

Layout 输出可以作为 Transform 的输入，但不应绕过统一 Transform 模型。

### 11.2 Motion

Motion 可以驱动 Transform 属性随时间变化。

例如：

- Position。
- Rotation。
- Scale。
- Skew。
- Pivot。

Motion 的时间采样和插值规则由 GAQ-02-04 定义。

Scene Transform 负责消费采样后的 Transform 值，不负责动画时间线管理。

### 11.3 Geometry

Geometry 定义局部几何形状。

Transform 负责将几何映射到 Parent、World 和其他空间。

### 11.4 Renderer

Renderer 消费标准化矩阵。

Renderer 不得自行重新解释 SceneTransform 的组合语义。

## 12. 数值精度与异常处理

### 12.1 有效数值

所有 Transform 属性和矩阵元素必须为有限数值。

禁止 NaN 和 Infinity 进入正式场景状态。

### 12.2 零缩放

允许零缩放作为特殊状态表达，但必须明确：

- 变换矩阵可能不可逆。
- World Bounds 可能退化。
- World-to-Local 转换不可用。
- 命中测试需要处理退化几何。

### 12.3 负缩放

负缩放表示反射或翻转。

系统必须支持：

- 水平翻转。
- 垂直翻转。
- 双轴翻转。
- 与旋转组合。

负缩放不能被简单当作非法数值。

### 12.4 极端数值

对于极大或极小缩放、接近奇异的矩阵和高深度变换链，应提供诊断。

不得为了消除警告而静默改变用户输入。

### 12.5 浮点误差

矩阵比较应使用适当容差。

矩阵精确相等不能作为一般的数值等价判断方式。

几何容差、矩阵容差和 Hash 数值规范化精度必须分别定义。

## 13. Renderer 空间契约

### 13.1 统一输入

Renderer 应接收明确的 World Transform 或已经组合完成的渲染变换数据。

### 13.2 视图映射

Renderer 负责完成：

```text
Scene World Space
       |
       v
View Space
       |
       v
Device Space
       |
       v
Backend Coordinates
```

### 13.3 Canvas2D

Canvas2D Adapter 应正确映射标准 Matrix3 到 Canvas Transform API。

必须统一处理：

- Canvas 像素比例。
- Device Pixel Ratio。
- View Transform。
- Backing Store 尺寸。

### 13.4 WebGL / WebGPU

GPU Renderer 应将二维矩阵转换为对应 Shader 或渲染管线所需的矩阵布局。

矩阵内存布局、上传顺序和 Shader 解释必须保持一致。

### 13.5 Renderer Conformance

不同 Renderer 在相同 Scene Snapshot、View Transform 和输出尺寸下，应产生一致的空间变换语义。

允许存在受光栅化精度影响的像素级差异，但不允许出现坐标体系或变换顺序差异。

## 14. 事件与诊断

建议事件：

| 事件 | 说明 |
|---|---|
| `scene.transform.changed` | Local Transform 发生变化 |
| `scene.transform.world-invalidated` | World Transform 缓存失效 |
| `scene.transform.world-resolved` | World Transform 计算完成 |
| `scene.bounds.updated` | 空间边界更新 |
| `scene.spatial-query.completed` | 空间查询完成 |
| `scene.transform.singular` | 矩阵不可逆或接近奇异 |

诊断至少包含：

- sceneId。
- nodeId。
- snapshotRevision。
- transformVersion。
- 错误或警告类型。
- 相关矩阵信息（必要时）。

## 15. 性能要求

重点优化：

1. 大量节点的 World Transform 批量计算。
2. 深层 Scene Graph 的迭代计算。
3. 子树级缓存失效。
4. Bounds 增量计算。
5. 空间查询和索引更新。
6. 矩阵分配和临时对象创建。
7. 高频 Motion 更新场景。

禁止在每帧无条件重新计算所有节点 World Transform。

禁止为每次简单矩阵乘法创建大量临时对象。

具体优化阈值应通过性能基准测试建立。

## 16. 测试规范

### 16.1 矩阵基础测试

覆盖：

- Identity。
- Translation。
- Rotation。
- Scaling。
- Skew。
- Pivot。
- Matrix Multiplication。
- Matrix Inversion。
- Matrix Decomposition。

### 16.2 层级测试

覆盖：

- 根节点。
- 单层父子节点。
- 多层嵌套节点。
- 父节点移动。
- 父节点旋转。
- 父节点缩放。
- 多级 Transform 组合。
- 深层节点迭代计算。

### 16.3 Bounds 测试

覆盖：

- 未旋转矩形。
- 旋转矩形。
- 非均匀缩放。
- 负缩放。
- 零缩放。
- 空几何。
- 子树边界。
- Stroke 和 Effect 边界策略。

### 16.4 坐标转换测试

覆盖：

- Local → World。
- World → Local。
- World → View。
- View → World。
- 不可逆矩阵。
- 多 View。
- 不同 Device Pixel Ratio。

### 16.5 Renderer 一致性测试

至少选择相同场景在 Canvas2D 和 GPU Renderer 上验证：

- 节点位置。
- 旋转中心。
- 缩放中心。
- 父子继承。
- 视口映射。
- 负缩放方向。

## 17. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| TR-001 | 定义统一 Local Transform | P0 |
| TR-002 | 明确坐标空间体系 | P0 |
| TR-003 | 明确矩阵存储和乘法约定 | P0 |
| TR-004 | 父子 World Transform 计算正确 | P0 |
| TR-005 | 支持 Position、Rotation、Scale、Skew、Pivot | P0 |
| TR-006 | 支持矩阵逆运算 | P0 |
| TR-007 | 处理零缩放和负缩放 | P0 |
| TR-008 | 支持 World Transform 缓存 | P1 |
| TR-009 | 支持子树级缓存失效 | P1 |
| TR-010 | 支持 Local Bounds 和 World Bounds | P0 |
| TR-011 | 支持 Local/World/View 坐标转换 | P0 |
| TR-012 | 支持基础 Hit Test | P1 |
| TR-013 | 支持空间查询接口 | P1 |
| TR-014 | Renderer 遵循统一矩阵语义 | P0 |
| TR-015 | 支持 Snapshot 版本级缓存隔离 | P0 |
| TR-016 | 非法数值不能进入正式 Transform | P0 |
| TR-017 | 深层节点计算不依赖无限递归 | P1 |
| TR-018 | 具备矩阵和空间查询测试 | P0 |

## 18. 分阶段实施计划

### Phase 1：基础变换数学

- 定义 Vector2、Matrix3。
- 实现基础矩阵运算。
- 实现 SceneTransform。
- 固定矩阵组合顺序。
- 建立数学单元测试。

### Phase 2：Scene Graph 集成

- 实现 Local Transform。
- 实现 World Transform Resolver。
- 实现父子变换继承。
- 实现批量计算。
- 实现 Snapshot 级缓存隔离。

### Phase 3：Bounds 与坐标转换

- 实现 Local Bounds。
- 实现 World Bounds。
- 实现坐标转换 API。
- 实现基础空间查询。
- 实现 Hit Test。

### Phase 4：增量计算

- 实现 Transform Version。
- 实现缓存失效传播。
- 实现子树级增量重算。
- 实现空间索引接口。
- 优化高频更新路径。

### Phase 5：Renderer 一致性

- 实现 Canvas2D Transform Adapter。
- 实现 WebGL Transform Adapter。
- 实现 WebGPU Transform Adapter。
- 建立 Renderer Conformance 测试。
- 建立跨后端视觉回归测试。

## 19. 禁止事项

1. 禁止不同模块自行定义不兼容的 Transform 组合顺序。
2. 禁止将 View Transform 写入 Scene Node Local Transform。
3. 禁止将 Device Pixel 坐标作为 Scene World 坐标。
4. 禁止直接修改 Geometry 顶点实现普通节点移动。
5. 禁止在每帧无条件重算整个场景的 World Transform。
6. 禁止忽略父节点变更对子树的影响。
7. 禁止将不可逆矩阵当作可正常执行逆变换的矩阵。
8. 禁止将负缩放视为非法输入。
9. 禁止将 Renderer 专属矩阵布局泄漏到 Scene Domain Model。
10. 禁止把缓存结果写入 Canonical Scene State。
11. 禁止使用不明确的浮点精确相等判断矩阵等价。
12. 禁止将 Visual Bounds 与 Geometry Bounds 混为一体。

## 20. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-02-01 Geometry | 提供局部几何形状 |
| GAQ-02-03 Layout | 提供空间组织和布局结果 |
| GAQ-02-04 Motion | 驱动 Transform 属性随时间变化 |
| GAQ-03-01 Scene Model | 定义 Scene Node 和 Transform 所属关系 |
| GAQ-03-02 Scene Graph | 定义父子层级 |
| GAQ-03-03 Snapshot | 为 Transform 计算提供稳定输入 |
| GAQ-03-05 ChangeSet | 负责 Transform 变化的增量失效分析 |
| GAQ-03-06 Render Graph | 消费空间计算结果 |
| GAQ-04 Renderer | 将标准变换适配到具体渲染后端 |
| GAQ-06 Performance | 管理矩阵缓存、空间索引与性能优化 |

## 21. 冻结建议

建议将以下设计作为本规范的核心架构决策：

1. Scene Node 使用统一的二维 SceneTransform 模型。
2. Local Transform 是节点相对于 Parent Space 的变换。
3. World Transform 通过父子矩阵组合得到。
4. 矩阵组合顺序和坐标空间必须明确。
5. Transform 缓存属于派生数据，必须受 Snapshot 版本约束。
6. World Bounds 由 Local Bounds 和 World Transform 推导。
7. View Transform 与 Scene Node Transform 分离。
8. Renderer 必须遵守统一空间语义。

**当前规范状态：Proposed。**

完成矩阵数学、层级继承、Bounds、坐标转换及跨 Renderer 一致性评审后，再将规范状态调整为 Frozen。