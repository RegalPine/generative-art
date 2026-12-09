# GAQ-11-03：空间构图、视觉层次与布局质量评价规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-03 |
| 文档名称 | 空间构图、视觉层次与布局质量评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 上游规范 | GAQ-02-03、GAQ-03-01、GAQ-03-04、GAQ-03-05、GAQ-09-04、GAQ-11-01、GAQ-11-02 |
| 下游规范 | GAQ-11-07、GAQ-11-08、GAQ-11-09 |

---

## 1. 目的

本规范建立生成式几何艺术中的空间构图、视觉层次与布局质量评价体系。

Layout 决定图案和几何对象如何组织到空间中，是连接几何形态与整体视觉构图的重要语义层。

高质量的布局不仅要求元素处于有效位置，还要求元素之间形成具有视觉意义的空间关系。

本规范重点解决：

1. 如何评价整体构图结构。
2. 如何评价视觉重心与空间平衡。
3. 如何评价元素分布和空间利用。
4. 如何评价留白与负空间。
5. 如何评价视觉层次和注意力引导。
6. 如何评价对齐、间距与空间关系。
7. 如何识别布局拥挤、分散、失衡和结构冲突。
8. 如何评价不同尺度下的构图表现。
9. 如何评价构图与设计意图之间的一致性。
10. 如何将空间结构分析与人类视觉感知结合。

核心原则：

**布局质量不是元素均匀分布，也不是空间利用率最大化，而是空间结构、视觉重心、层次关系和设计意图之间形成有效组织。**

## 2. 评价范围与边界

### 2.1 评价范围

本规范评价：

- Spatial Composition。
- Visual Balance。
- Visual Center。
- Spatial Distribution。
- Negative Space。
- Visual Hierarchy。
- Alignment。
- Spacing。
- Spatial Density。
- Layout Coherence。
- Multi-scale Composition。

### 2.2 与其他规范的关系

| 评价内容 | 负责规范 |
|---|---|
| 单个几何形态质量 | GAQ-11-02 |
| 图案重复和空间分布 | GAQ-11-02 |
| 整体空间构图 | 本规范 |
| 色彩形成的视觉焦点 | GAQ-11-04 |
| 材质形成的视觉层次 | GAQ-11-05 |
| 动态构图和运动注意力 | GAQ-11-06 |
| 整体艺术协调性 | GAQ-11-07 |
| 视觉复杂度和信息密度 | GAQ-11-08 |

本规范允许使用几何轮廓、色彩对比和材质信息作为辅助证据，但不负责对这些对象进行完整的专门评价。

### 2.3 Layout 与 Composition 的区别

**Layout** 是空间组织的语义和结构基础。

它描述：

- 元素位置。
- 元素尺寸。
- 空间约束。
- 元素关系。
- 区域分配。
- 布局规则。

**Composition** 是观察者感知到的整体视觉组织。

它关注：

- 视觉重心。
- 视觉平衡。
- 注意力引导。
- 空间节奏。
- 视觉层次。
- 整体张力。

Layout 正确不代表 Composition 一定优秀。

## 3. 空间构图评价本体

### 3.1 Composition Target

定义构图评价对象：

```ts
interface CompositionQualityTarget {
  compositionId: string;

  sceneSnapshotId: string;

  viewport: {
    width: number;
    height: number;
  };

  elements: CompositionElementReference[];

  regions?: CompositionRegion[];

  constraints?: CompositionConstraintReference[];

  designIntent?: CompositionDesignIntent;
}
```

### 3.2 Composition Element

评价元素应保留其空间语义：

```ts
interface CompositionElementReference {
  elementId: string;

  bounds: Bounds2D;

  center?: Point2D;

  area?: number;

  visualRole?: string;

  hierarchyLevel?: number;

  importance?: number;

  isVisible: boolean;
}
```

其中：

- `visualRole` 表示元素在作品中的预期视觉角色。
- `hierarchyLevel` 表示设计者声明的层次。
- `importance` 表示设计意图中的重要程度。

不能仅根据元素面积推断其艺术重要性。

### 3.3 Composition Region

区域用于表达构图空间：

```ts
interface CompositionRegion {
  regionId: string;

  regionType:
    | "primary"
    | "secondary"
    | "background"
    | "focal"
    | "negative-space"
    | "custom";

  bounds: Bounds2D;

  relatedElementIds?: string[];
}
```

### 3.4 Composition Evaluation Result

```ts
interface CompositionQualityResult {
  targetId: string;

  dimensions: CompositionDimensionResult[];

  visualCenter?: VisualCenterResult;

  balance?: SpatialBalanceResult;

  hierarchy?: VisualHierarchyResult;

  negativeSpace?: NegativeSpaceResult;

  findings: QualityFinding[];

  evidence: QualityEvidence[];
}
```

以上为评价领域模型建议，不直接构成已经发布的公共 API。

## 4. 空间构图评价维度

### 4.1 一级维度

| 编号 | 维度 | 英文名称 | 评价重点 |
|---|---|---|---|
| CMP-01 | 构图完整性 | Composition Integrity | 整体空间组织是否成立 |
| CMP-02 | 视觉重心 | Visual Center | 视觉注意力集中区域 |
| CMP-03 | 空间平衡 | Spatial Balance | 空间关系与视觉重量 |
| CMP-04 | 空间分布 | Spatial Distribution | 元素分布和区域组织 |
| CMP-05 | 负空间质量 | Negative Space Quality | 留白和空间呼吸感 |
| CMP-06 | 视觉层次 | Visual Hierarchy | 重要性和层级结构 |
| CMP-07 | 对齐关系 | Alignment | 元素之间的空间对齐 |
| CMP-08 | 间距关系 | Spacing | 元素间距和区域间隔 |
| CMP-09 | 空间密度 | Spatial Density | 局部与整体拥挤程度 |
| CMP-10 | 构图连贯性 | Composition Coherence | 局部与整体的空间协调 |
| CMP-11 | 构图张力 | Composition Tension | 空间方向性与视觉张力 |
| CMP-12 | 多尺度构图 | Multi-scale Composition | 不同观看尺度下的构图质量 |

### 4.2 CMP-01：Composition Integrity

评价整体构图是否具备有效的空间组织。

重点：

- 元素是否处于预期画布范围。
- 主体和辅助元素是否形成有效关系。
- 是否存在意外截断。
- 是否存在明显的空间孤立。
- 是否存在不合理的空间重叠。
- 构图区域是否具有明确组织。

需要区分：

- 有意裁切。
- 意外裁切。
- 有意重叠。
- 意外重叠。

裁切和重叠不能被统一视为质量缺陷。

### 4.3 CMP-02：Visual Center

评价视觉注意力集中区域。

视觉重心不一定等于几何中心，也不一定等于元素面积中心。

建议区分三种中心：

| 类型 | 说明 |
|---|---|
| Geometric Center | 几何空间中心 |
| Mass Center | 根据面积或权重计算的空间中心 |
| Perceptual Center | 视觉感知中的重心 |

#### 4.3.1 Geometric Center

对于矩形画布：

\[
C_g=(W/2,H/2)
\]

这是画布的几何中心，不代表视觉重心。

#### 4.3.2 Mass Center

可根据元素面积和指定权重计算：

\[
C_m=
\frac{\sum_i w_i A_i C_i}
{\sum_i w_i A_i}
\]

其中：

- \(A_i\) 为元素面积。
- \(C_i\) 为元素中心。
- \(w_i\) 为显式指定的权重。

该模型仅是空间质量分布的近似，不是完整的人类视觉注意力模型。

#### 4.3.3 Perceptual Center

视觉感知重心可能受到以下因素影响：

- 面积。
- 明度对比。
- 色彩对比。
- 形状复杂度。
- 轮廓显著性。
- 位置。
- 方向性。
- 语义显著性。

因此，Perceptual Center 应通过感知模型或人工评价获得。

不得将 Mass Center 直接命名为 Perceptual Center。

### 4.4 CMP-03：Spatial Balance

评价构图中的视觉重量是否形成合理平衡。

平衡类型：

- Symmetrical Balance。
- Asymmetrical Balance。
- Radial Balance。
- Distributed Balance。
- Dynamic Balance。

评价内容：

- 主体与辅助元素的空间关系。
- 左右区域的视觉重量。
- 上下区域的视觉重量。
- 中心与边缘的空间关系。
- 局部密度与整体密度。
- 方向性和视觉张力。

不对称构图可以具有良好的平衡。

空间平衡不能简单通过左右面积相等判断。

### 4.5 CMP-04：Spatial Distribution

评价元素在空间中的分布方式。

支持：

- Uniform Distribution。
- Clustered Distribution。
- Radial Distribution。
- Linear Distribution。
- Grid Distribution。
- Organic Distribution。
- Gradient Distribution。
- Hybrid Distribution。

建议指标：

- Element Density Map。
- Spatial Variance。
- Nearest Neighbor Distance。
- Region Occupancy。
- Distribution Entropy。
- Cluster Separation。

空间分布是否良好必须依据设计目标。

例如，集中式构图可能不适合均匀分布指标，但完全符合设计意图。

### 4.6 CMP-05：Negative Space Quality

评价元素之间未被主体占据的空间。

Negative Space 不只是空白区域，而是构图中的积极结构。

评价内容：

- 留白面积。
- 留白形状。
- 留白连续性。
- 留白区域分布。
- 主体与留白的比例。
- 留白对视觉焦点的引导作用。
- 留白与作品主题的适配性。

可采用：

- Negative Space Ratio。
- Connected Negative Regions。
- Negative Space Shape Descriptor。
- Empty Region Distribution。
- Negative Space Boundary Complexity。

#### 4.6.1 Negative Space Ratio

\[
NSR=
\frac{A_{\text{negative}}}
{A_{\text{canvas}}}
\]

其中负空间的定义必须明确。

如果评价对象存在透明背景、背景材质或非矩形画布，必须使用对应的有效画布区域。

#### 4.6.2 评价边界

不能将负空间比例过高直接判定为构图失败。

留白过多可能是极简设计的主要表达方式。

### 4.7 CMP-06：Visual Hierarchy

评价视觉元素之间的层次关系。

层次结构可以由以下因素共同形成：

- 尺寸差异。
- 位置关系。
- 明度差异。
- 色彩对比。
- 形态差异。
- 空间隔离。
- 轮廓显著性。
- 材质差异。

建议建立：

- Primary Visual Element。
- Secondary Visual Element。
- Supporting Element。
- Background Element。
- Decorative Element。

层次可以由用户明确声明，也可以由评价算法估计。

必须区分：

- Intended Hierarchy。
- Observed Hierarchy。

如果声明的主视觉元素并未成为实际视觉焦点，应生成层次冲突发现。

### 4.8 CMP-07：Alignment

评价多个元素之间的对齐关系。

包括：

- Horizontal Alignment。
- Vertical Alignment。
- Center Alignment。
- Baseline Alignment。
- Radial Alignment。
- Optical Alignment。
- Grid Alignment。

可以使用元素边界、中心线、参考轴和布局约束计算偏差。

但需要注意：

几何对齐和视觉对齐不完全相同。

某些形态可能需要 Optical Alignment，而非严格几何对齐。

### 4.9 CMP-08：Spacing

评价元素之间的间距关系。

主要内容：

- 元素间距。
- 组间距。
- 边缘留距。
- 区域间距。
- 层级间距。
- 间距一致性。
- 间距节奏。

可定义：

\[
d_{ij}=\operatorname{Distance}(B_i,B_j)
\]

其中 \(B_i\)、\(B_j\) 为两个元素的空间边界。

必须明确距离定义：

- Center Distance。
- Edge-to-edge Distance。
- Axis Distance。
- Region Distance。

不能将所有距离都视为相同类型。

### 4.10 CMP-09：Spatial Density

评价局部空间内的视觉元素密度。

评价对象：

- 元素数量密度。
- 面积占用率。
- 视觉特征密度。
- 轮廓密度。
- 视觉注意力密度。

建议采用多尺度 Density Map。

局部高密度不一定意味着质量差，需要结合焦点区域和设计意图判断。

### 4.11 CMP-10：Composition Coherence

评价构图局部与整体之间是否形成协调关系。

包括：

- 主体与辅助元素协调。
- 区域之间的空间联系。
- 元素尺度协调。
- 空间分布一致性。
- 局部与全局结构一致性。
- 视觉方向一致性。

应支持识别：

- Local Coherence。
- Regional Coherence。
- Global Coherence。

### 4.12 CMP-11：Composition Tension

评价构图中的空间张力和方向性。

可能来源：

- 不对称分布。
- 对角线方向。
- 形态朝向。
- 空间压缩。
- 元素靠近边界。
- 尺度对比。
- 视觉重量差异。

构图张力不应被简单视为失衡。

某些作品需要有意制造不稳定感和视觉冲突。

### 4.13 CMP-12：Multi-scale Composition

评价构图在不同观看尺度下的表现。

| 尺度 | 评价目标 |
|---|---|
| Micro | 局部空间关系 |
| Component | 组件构图 |
| Scene | 整体构图 |
| Thumbnail | 缩略图识别与整体平衡 |
| Viewing Scale | 目标观看尺寸下的构图 |

重点识别：

- 缩小时主体是否消失。
- 局部细节是否破坏整体结构。
- 主视觉元素是否在不同尺度下保持辨识度。
- 空间层次是否随着缩放而混乱。

## 5. 视觉层次模型

### 5.1 Hierarchy Model

建议建立层次结构：

```text
Visual Hierarchy
    |
    +-- Primary
    |      |
    |      +-- Main Focal Element
    |
    +-- Secondary
    |      |
    |      +-- Supporting Elements
    |
    +-- Tertiary
    |      |
    |      +-- Decorative Elements
    |
    +-- Background
           |
           +-- Background Structure
```

此结构是推荐模型，不是强制要求所有作品都具有四级层次。

### 5.2 Intended Hierarchy

由设计者声明预期层次。

示例：

```ts
interface IntendedHierarchy {
  primaryElementIds: string[];

  secondaryElementIds: string[];

  supportingElementIds: string[];

  backgroundElementIds: string[];
}
```

### 5.3 Observed Hierarchy

通过视觉分析估计实际呈现的层次。

可利用：

- 显著性图。
- 区域对比。
- 视觉特征。
- 轮廓强度。
- 空间隔离。
- 人工观察结果。

### 5.4 Hierarchy Alignment

对比 Intended Hierarchy 与 Observed Hierarchy。

输出：

- Hierarchy Match。
- Hierarchy Conflict。
- Missing Focal Element。
- Competing Focal Elements。
- Weak Secondary Structure。
- Background Interference。

不应只通过单一显著性算法决定层次正确与否。

## 6. 空间平衡评价模型

### 6.1 Balance Model

建议定义：

```ts
interface SpatialBalanceResult {
  balanceType:
    | "symmetrical"
    | "asymmetrical"
    | "radial"
    | "distributed"
    | "dynamic"
    | "unspecified";

  geometricBalance?: number;

  perceptualBalance?: number;

  horizontalBalance?: number;

  verticalBalance?: number;

  regionalBalance?: number;

  findings: QualityFinding[];
}
```

### 6.2 Geometric Balance

基于面积、位置和显式权重估计空间平衡。

### 6.3 Perceptual Balance

基于视觉显著性、对比、形态和人工评价估计。

### 6.4 Balance Profile

不同作品应使用不同的平衡目标。

例如：

- Symmetrical Poster。
- Asymmetrical Composition。
- Radial Artwork。
- Minimal Composition。
- Dynamic Abstract Composition。

不得对所有作品使用统一的平衡阈值。

## 7. 负空间分析模型

### 7.1 Negative Space Extraction

建议支持：

- Region Segmentation。
- Occupancy Map。
- Connected Component Analysis。
- Boundary Extraction。
- Distance Transform。
- Shape Descriptor。

### 7.2 负空间类型

| 类型 | 说明 |
|---|---|
| Global Negative Space | 整体主体之外的空间 |
| Local Negative Space | 元素之间的局部空隙 |
| Internal Negative Space | 几何形态内部的空洞 |
| Structural Negative Space | 由布局结构形成的空白 |
| Intentional Negative Space | 设计者明确声明的留白 |

### 7.3 负空间评价

评价：

- 面积。
- 形状。
- 连通性。
- 空间位置。
- 视觉作用。
- 与主体的比例。
- 多尺度稳定性。

### 7.4 负空间与图案关系

负空间既可能是主体之外的区域，也可能由图案重复关系形成。

例如：

- 重复圆形之间形成的空隙。
- 螺旋结构内部形成的空白。
- 放射结构之间形成的区域。
- 几何嵌套产生的内部空间。

必须避免将所有空白区域都当作无意义背景。

## 8. 空间评价指标

### 8.1 Metric Definition

每项空间评价指标必须记录：

- Metric ID。
- Dimension ID。
- Metric Name。
- Description。
- Input Data。
- Calculation Method。
- Output Unit。
- Normalization。
- Applicable Profile。
- Known Limitations。
- Metric Version。

### 8.2 推荐指标

| 指标 | 描述 | 方向 |
|---|---|---|
| Visual Center Deviation | 视觉重心与目标位置的偏差 | Context Dependent |
| Occupancy Ratio | 画布占用率 | Target Range |
| Negative Space Ratio | 留白比例 | Target Range |
| Regional Density Variance | 区域密度差异 | Context Dependent |
| Alignment Error | 对齐偏差 | Lower Is Better |
| Spacing Consistency | 间距一致性 | Context Dependent |
| Hierarchy Match | 预期与观察层次匹配 | Higher Is Better |
| Focal Separation | 主视觉焦点与其他元素的区分程度 | Target Range |
| Composition Symmetry | 构图对称程度 | Context Dependent |
| Edge Congestion | 边缘拥挤程度 | Context Dependent |

### 8.3 指标组合

多个指标可以形成复合评价维度，但必须保留底层指标。

例如：

Spatial Balance 可以包含：

- Geometric Balance。
- Perceptual Balance。
- Regional Balance。
- Focal Distribution。

不得隐藏底层指标后只保留一个无法解释的 Balance Score。

## 9. 空间异常识别

### 9.1 Finding Classification

| Finding | 说明 |
|---|---|
| Composition Fragmentation | 构图碎片化 |
| Focal Ambiguity | 主视觉焦点不明确 |
| Competing Focal Points | 多个焦点相互竞争 |
| Spatial Congestion | 空间拥挤 |
| Excessive Isolation | 元素过度孤立 |
| Unintended Clipping | 非预期裁切 |
| Hierarchy Conflict | 层次冲突 |
| Alignment Drift | 对齐偏差 |
| Spacing Inconsistency | 间距不一致 |
| Negative Space Fragmentation | 负空间结构碎片化 |
| Edge Imbalance | 边缘区域失衡 |
| Scale Conflict | 尺度关系冲突 |

### 9.2 Finding Model

```ts
interface CompositionQualityFinding {
  findingId: string;

  dimensionId: string;

  targetElementIds?: string[];

  regionIds?: string[];

  severity:
    | "critical"
    | "high"
    | "medium"
    | "low"
    | "informational";

  description: string;

  evidenceIds: string[];

  confidence?: number;

  suggestedAction?: string;
}
```

### 9.3 异常判断边界

异常必须根据 Evaluation Profile 和 Design Intent 判断。

例如：

- 大量元素靠近边界可能是有意的边缘构图。
- 多个视觉焦点可能是作品的设计主题。
- 极高密度可能是某类装饰性图案的核心特征。
- 不规则间距可能形成节奏和动态感。

因此 Finding 只能表达证据支持的风险，不得无条件将设计特征判定为错误。

## 10. 构图评价配置

### 10.1 Composition Evaluation Profile

建议定义：

```ts
interface CompositionEvaluationProfile {
  profileId: string;

  compositionType: string;

  canvasAspectRatio?: number;

  intendedFocalElements?: string[];

  intendedHierarchy?: IntendedHierarchy;

  intendedBalanceType?: string;

  densityPolicy?: string;

  negativeSpacePolicy?: string;

  requiredDimensions: string[];

  optionalDimensions: string[];

  evaluationScale: string[];
}
```

### 10.2 推荐构图类型

- Centered Composition。
- Symmetrical Composition。
- Asymmetrical Composition。
- Radial Composition。
- Grid Composition。
- Diagonal Composition。
- Rule-based Composition。
- Minimal Composition。
- Dense Composition。
- Experimental Composition。

这些类型用于描述评价语境，不是互斥的构图分类体系。

### 10.3 Profile 继承

可以建立：

- Base Composition Profile。
- Artwork-specific Profile。
- User-defined Profile。

优先级建议：

User-defined Profile > Artwork-specific Profile > Base Profile。

继承和覆盖必须显式记录。

## 11. 多尺度与视口评价

### 11.1 Viewport Context

构图评价必须记录：

- Logical Width。
- Logical Height。
- Physical Width。
- Physical Height。
- Device Pixel Ratio。
- Crop Region。
- Fit Mode。
- Background Mode。

### 11.2 评价视口

同一作品在不同画布比例下可能产生不同构图结果。

应支持：

- Original Viewport。
- Responsive Viewport。
- Thumbnail Viewport。
- Cropped Viewport。
- Target Presentation Viewport。

### 11.3 响应式构图

如果作品需要适配不同画布比例，应评价：

- 主体保留程度。
- 视觉重心漂移。
- 层次变化。
- 留白变化。
- 元素裁切。
- 视觉平衡变化。

不能将不同视口下的构图分数直接比较而不考虑视口上下文。

## 12. 与六层语义体系的关系

### 12.1 Geometry

提供空间形态和边界信息。

### 12.2 Pattern

提供重复结构、空间分布和图案层级。

### 12.3 Layout

提供空间组织规则，是本规范的主要语义输入。

### 12.4 Motion

动态作品中，布局关系可能随时间变化。

本规范只评价指定时间采样下的空间构图；完整时间连续性由 GAQ-11-06 负责。

### 12.5 Color

色彩对比可能改变视觉重心和层次。

本规范可以读取感知显著性证据，但色彩本身的质量由 GAQ-11-04 评价。

### 12.6 Material

材质和纹理可能改变元素视觉重量。

本规范可以读取材质产生的感知影响，但材质质量由 GAQ-11-05 评价。

## 13. 与 Scene Model 的集成

### 13.1 Scene Snapshot

评价必须基于明确的 Scene Snapshot。

### 13.2 Transform

评价需要正确使用：

- Local Bounds。
- World Bounds。
- View Bounds。
- Visible Bounds。

不得混用不同坐标空间的空间指标。

### 13.3 Scene ChangeSet

布局或 Transform 发生变化时，可以使相关构图评价结果失效。

### 13.4 Incremental Evaluation

如果变化仅涉及局部区域，可以只重新计算受影响的区域指标。

但视觉重心、全局空间平衡和全局层次可能依赖整个 Scene，不能仅凭局部变化假设它们不受影响。

### 13.5 版本保护

评价结果必须绑定：

- Scene Snapshot ID。
- Layout Version。
- Evaluation Profile Version。
- Viewport Version。
- Renderer Output Version（若使用图像证据）。

过期结果不得覆盖新版本。

## 14. 测试与质量验证

### 14.1 单元测试

覆盖：

- Geometric Center。
- Mass Center。
- Visual Center Estimation。
- Spatial Balance。
- Occupancy Ratio。
- Negative Space Ratio。
- Alignment。
- Spacing。
- Density Map。
- Hierarchy Match。
- Edge Congestion。
- Multi-scale Evaluation。

### 14.2 属性测试

建议验证：

1. 整体平移时，相对空间关系指标保持不变。
2. 等比例缩放时，无量纲空间比例指标保持不变。
3. 元素排序变化不改变集合型空间统计结果。
4. 对称构图在相应镜像变换下保持预期对称特征。
5. 相同 Scene Snapshot 和 Profile 应产生可复现的确定性指标。
6. 改变画布比例时，视口相关指标应能够反映变化。

### 14.3 参考构图测试集

建议建立：

- Centered Composition。
- Symmetrical Composition。
- Asymmetrical Composition。
- Radial Composition。
- Minimal Composition。
- Dense Composition。
- Diagonal Composition。
- Multi-focal Composition。
- Negative Space Composition。
- Experimental Composition。

每个 Fixture 应记录：

- Scene Snapshot。
- Viewport。
- Intended Hierarchy。
- Intended Balance。
- Expected Findings。
- Evaluation Profile。

### 14.4 人工验证

对于 Perceptual Center、Visual Balance 和 Visual Hierarchy，应安排人工复核。

人工复核不能只看数值，应同时查看原始作品和评价证据。

## 15. 性能与资源要求

### 15.1 计算成本

不同评价指标的计算成本不同。

| 指标类型 | 典型成本特征 |
|---|---|
| Bounds Analysis | 通常较低 |
| Alignment Analysis | 通常较低 |
| Spacing Analysis | 可能随元素数量增长 |
| Density Map | 依赖采样分辨率 |
| Negative Space Segmentation | 可能较高 |
| Saliency Analysis | 取决于模型和图像规模 |
| Multi-scale Analysis | 随尺度和采样次数增加 |

### 15.2 Spatial Index

大规模 Scene 应考虑：

- R-Tree。
- Uniform Grid。
- Quadtree。
- Spatial Hash。

索引选择必须根据查询类型和更新频率决定。

### 15.3 Worker 执行

以下任务可以考虑 Worker：

- 大规模空间关系分析。
- 密度图生成。
- 负空间分割。
- 显著性分析。
- 多尺度分析。

### 15.4 评价缓存

缓存键至少包含：

- Scene Snapshot ID。
- Layout Version。
- Viewport Descriptor。
- Evaluation Profile Version。
- Metric Version。

缓存失效必须遵循依赖关系。

## 16. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| CMPQ-001 | 建立 Composition Quality 本体 | P0 |
| CMPQ-002 | 支持 Scene Composition 评价 | P0 |
| CMPQ-003 | 支持 Composition Element | P0 |
| CMPQ-004 | 支持 Composition Region | P1 |
| CMPQ-005 | 建立十二个一级评价维度 | P0 |
| CMPQ-006 | 支持构图完整性评价 | P0 |
| CMPQ-007 | 区分 Geometric Center 与 Visual Center | P0 |
| CMPQ-008 | 支持 Mass Center 计算 | P0 |
| CMPQ-009 | 支持 Perceptual Center 评价 | P1 |
| CMPQ-010 | 支持空间平衡评价 | P0 |
| CMPQ-011 | 支持非对称构图评价 | P0 |
| CMPQ-012 | 支持空间分布评价 | P0 |
| CMPQ-013 | 支持负空间识别 | P1 |
| CMPQ-014 | 支持负空间质量评价 | P1 |
| CMPQ-015 | 支持视觉层次评价 | P0 |
| CMPQ-016 | 区分 Intended 与 Observed Hierarchy | P0 |
| CMPQ-017 | 支持几何对齐评价 | P0 |
| CMPQ-018 | 支持视觉对齐评价 | P1 |
| CMPQ-019 | 支持间距关系评价 | P0 |
| CMPQ-020 | 支持多尺度空间密度评价 | P1 |
| CMPQ-021 | 支持构图连贯性评价 | P0 |
| CMPQ-022 | 支持构图张力评价 | P1 |
| CMPQ-023 | 支持多尺度构图评价 | P1 |
| CMPQ-024 | 支持 Composition Evaluation Profile | P0 |
| CMPQ-025 | 支持空间异常 Finding | P0 |
| CMPQ-026 | 支持不同画布比例评价 | P0 |
| CMPQ-027 | 支持响应式构图比较 | P1 |
| CMPQ-028 | 与 Scene Snapshot 集成 | P0 |
| CMPQ-029 | 支持 SceneChangeSet 失效传播 | P1 |
| CMPQ-030 | 支持增量评价 | P2 |
| CMPQ-031 | 支持空间索引优化 | P1 |
| CMPQ-032 | 支持 Worker 执行 | P2 |
| CMPQ-033 | 评价结果绑定 Viewport Version | P0 |
| CMPQ-034 | 支持人工复核 | P0 |
| CMPQ-035 | 不将几何中心等同于视觉重心 | P0 |
| CMPQ-036 | 不将对称性等同于构图平衡 | P0 |
| CMPQ-037 | 不将空间利用率最大化作为通用目标 | P0 |
| CMPQ-038 | 不将留白比例作为单一质量指标 | P0 |
| CMPQ-039 | 不将自动显著性结果视为绝对视觉层次 | P0 |
| CMPQ-040 | 支持可追溯的完整构图评价报告 | P0 |

## 17. 分阶段实施计划

### Phase 1：空间结构基础评价

交付：

- Composition Target。
- Composition Element。
- Composition Region。
- Composition Integrity。
- Spatial Distribution。
- Alignment。
- Spacing。

### Phase 2：空间重心与平衡

交付：

- Geometric Center。
- Mass Center。
- Perceptual Center。
- Spatial Balance。
- Composition Balance Profile。

### Phase 3：视觉层次与负空间

交付：

- Intended Hierarchy。
- Observed Hierarchy。
- Hierarchy Alignment。
- Negative Space Extraction。
- Negative Space Evaluation。

### Phase 4：多尺度构图评价

交付：

- Spatial Density Map。
- Composition Coherence。
- Composition Tension。
- Multi-scale Composition。
- Responsive Composition Evaluation。

### Phase 5：工程集成

交付：

- Scene Snapshot Integration。
- SceneChangeSet Integration。
- Evaluation Cache。
- Worker Evaluation。
- Quality Findings。
- Composition Evaluation Report。

## 18. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-CMPQ-001 | 构图评价模型 | 独立 Composition Quality Model |
| ADR-CMPQ-002 | 视觉重心 | 区分几何中心、质量中心和感知重心 |
| ADR-CMPQ-003 | 空间平衡 | 支持对称、非对称和动态平衡 |
| ADR-CMPQ-004 | 负空间 | 作为独立评价对象 |
| ADR-CMPQ-005 | 视觉层次 | 区分预期层次与观察层次 |
| ADR-CMPQ-006 | 空间密度 | 采用多尺度分析 |
| ADR-CMPQ-007 | 评价上下文 | 绑定 Viewport 与 Design Intent |
| ADR-CMPQ-008 | 增量评价 | 基于 Scene Snapshot 和依赖失效机制 |

## 19. 规范冻结建议

建议确立以下原则：

1. Layout 是空间组织语义，Composition 是整体视觉组织结果。
2. 构图评价必须区分几何中心、质量中心和感知重心。
3. 空间平衡不能简化为左右对称或面积相等。
4. 负空间是构图中的积极结构，应独立评价。
5. 视觉层次必须区分设计者意图与实际感知结果。
6. 空间密度必须采用上下文和多尺度评价。
7. 构图质量必须考虑画布比例、观看尺寸和设计意图。
8. 自动显著性分析不能完全代替人类视觉判断。
9. 评价结果必须关联 Scene Snapshot 和 Viewport。
10. 构图评价不得擅自修改用户定义的布局语义。

**当前规范状态：V1.0 / Proposed。**

本规范定义空间构图与视觉层次评价契约，不代表显著性模型、负空间分析算法或构图评分算法已经实现或经过用户研究验证。

---

## 20. GAQ-11 系列进度

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理规范 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价规范 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价规范 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价规范 | 待生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价规范 | 待生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价规范 | 待生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价规范 | 待生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价规范 | 待生成 |
| GAQ-11-09 | 自动化视觉评价算法、指标与评分模型规范 | 待生成 |
| GAQ-11-10 | 专家评价、用户评价与视觉质量基准体系规范 | 待生成 |

**GAQ-11 当前进度：3/10。下一篇：GAQ-11-04《色彩科学、色彩协调与感知质量评价规范》。**