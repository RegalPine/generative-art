# GAQ-11-02：几何形式与图案结构质量评价规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-02 |
| 文档名称 | 几何形式与图案结构质量评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 上游规范 | GAQ-02-01、GAQ-02-02、GAQ-03-04、GAQ-09-02、GAQ-11-01 |
| 下游规范 | GAQ-11-03、GAQ-11-07、GAQ-11-08、GAQ-11-09 |

---

## 1. 目的

本规范定义生成式几何艺术中的几何形式质量与图案结构质量评价体系。

Geometry 决定视觉形态的基本构成，Pattern 决定多个几何元素如何形成具有规律、节奏和变化的结构。

两者构成生成式几何艺术的基础视觉语言。

本规范重点解决：

1. 如何评价几何形态的完整性和视觉清晰度。
2. 如何评价几何轮廓、曲线和拓扑质量。
3. 如何评价几何复杂度及其视觉适配性。
4. 如何评价重复图案的秩序和结构。
5. 如何评价对称性、周期性和空间分布。
6. 如何评价规则与随机之间的平衡。
7. 如何评价图案密度、节奏和视觉变化。
8. 如何识别重复结构中的异常、拥挤和单调。
9. 如何区分算法正确性与视觉表现质量。
10. 如何建立可计算指标与人工审美评价之间的协作关系。

核心原则：

**几何质量不等于几何复杂度，图案质量不等于重复规则性；高质量生成必须在形式完整性、结构秩序、变化丰富性和设计意图之间取得适当平衡。**

## 2. 评价范围

### 2.1 Geometry Quality

Geometry Quality 评价单个或多个几何对象的形式质量。

主要包括：

- Shape Integrity。
- Contour Quality。
- Curve Quality。
- Geometric Proportion。
- Geometric Complexity。
- Shape Distinctiveness。
- Topological Integrity。
- Spatial Scale Relationship。

### 2.2 Pattern Quality

Pattern Quality 评价几何元素构成的重复、分布和组合结构。

主要包括：

- Repetition Consistency。
- Distribution Regularity。
- Symmetry。
- Periodicity。
- Density。
- Rhythm。
- Variation。
- Structural Coherence。
- Pattern Complexity。
- Pattern Distinctiveness。

### 2.3 不属于本规范的范围

以下内容由其他规范负责：

| 内容 | 对应规范 |
|---|---|
| 构图、视觉重心、留白 | GAQ-11-03 |
| 色彩和谐、色彩对比 | GAQ-11-04 |
| 材质和纹理表现 | GAQ-11-05 |
| 运动连续性和时间节奏 | GAQ-11-06 |
| 艺术表现力和整体协调 | GAQ-11-07 |
| 复杂度、多样性和生成分布 | GAQ-11-08 |
| 评价算法和评分模型 | GAQ-11-09 |

本规范可以使用其他维度作为评价上下文，但不得替代其专门评价体系。

## 3. 评价本体

### 3.1 Geometry Quality Object

定义几何评价对象：

```ts
interface GeometryQualityTarget {
  geometryId: string;
  geometryType: string;
  geometryVersion?: string;

  bounds?: Bounds2D;

  topology?: GeometryTopology;

  complexity?: GeometryComplexityDescriptor;

  metadata?: Record<string, unknown>;
}
```

评价对象可以是：

- Point。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Rounded Rectangle。
- Circle。
- Ellipse。
- Arc。
- Path。
- Compound Path。
- Parametric Geometry。
- Generated Geometry Instance。

实际评价必须遵循各几何类型的有效语义，不能把只适用于闭合路径的规则应用于开放曲线。

### 3.2 Pattern Quality Object

定义图案评价对象：

```ts
interface PatternQualityTarget {
  patternId: string;
  patternType: string;
  patternVersion?: string;

  elementCount: number;

  elements: PatternElementReference[];

  distribution?: PatternDistributionDescriptor;

  symmetry?: PatternSymmetryDescriptor;

  periodicity?: PatternPeriodicityDescriptor;

  metadata?: Record<string, unknown>;
}
```

Pattern 可以包含：

- Grid Pattern。
- Radial Pattern。
- Spiral Pattern。
- Linear Pattern。
- Concentric Pattern。
- Fractal-like Pattern。
- Organic Pattern。
- Randomized Pattern。
- Parametric Pattern。
- Hybrid Pattern。

图案类型应由实际结构定义，不应仅根据名称推断其数学性质。

### 3.3 Geometry Quality Result

```ts
interface GeometryQualityResult {
  targetId: string;

  dimensions: GeometryQualityDimensionResult[];

  findings: GeometryQualityFinding[];

  evidence: QualityEvidence[];

  limitations: string[];
}
```

### 3.4 Pattern Quality Result

```ts
interface PatternQualityResult {
  targetId: string;

  dimensions: PatternQualityDimensionResult[];

  findings: PatternQualityFinding[];

  evidence: QualityEvidence[];

  limitations: string[];
}
```

以上是领域模型建议，不直接构成已经发布的公共 API。

## 4. Geometry 质量评价维度

### 4.1 维度总览

| 编号 | 维度 | 英文名称 | 主要评价内容 |
|---|---|---|---|
| GEO-01 | 形态完整性 | Shape Integrity | 形状是否完整、有效 |
| GEO-02 | 轮廓质量 | Contour Quality | 轮廓清晰度与连续性 |
| GEO-03 | 曲线质量 | Curve Quality | 曲率和曲线连续性 |
| GEO-04 | 比例关系 | Geometric Proportion | 长宽比、尺度和比例 |
| GEO-05 | 拓扑质量 | Topological Integrity | 连通性、闭合和内部关系 |
| GEO-06 | 复杂度适配 | Complexity Fitness | 复杂程度与设计目标的适配 |
| GEO-07 | 形态辨识度 | Shape Distinctiveness | 形状之间的可区分性 |
| GEO-08 | 数值稳定性 | Numerical Stability | 几何计算的数值可靠性 |

### 4.2 GEO-01：Shape Integrity

评价几何形态是否具有完整、合理的结构。

评价内容：

- 几何参数是否有效。
- 轮廓是否符合预期。
- 必要的闭合关系是否成立。
- 是否存在异常退化。
- 是否存在意外的自相交。
- 是否存在无效或不可解释的几何片段。

注意：

自相交不一定是错误。对于自相交艺术路径和特定填充规则，应根据设计语义判断。

建议指标：

| 指标 | 含义 |
|---|---|
| Validity Ratio | 有效几何对象比例 |
| Degeneration Rate | 退化对象比例 |
| Closure Accuracy | 闭合误差 |
| Self-intersection Count | 自相交数量 |
| Structural Completeness | 结构完整程度 |

适用方法：

- 规则验证。
- 几何拓扑检测。
- 参数范围检测。
- 参考形态比较。

### 4.3 GEO-02：Contour Quality

评价几何轮廓是否具有清晰、连续和稳定的视觉表现。

评价内容：

- 轮廓连续性。
- 局部突变。
- 边缘平滑性。
- 轮廓闭合质量。
- 轮廓细节分布。
- 轮廓视觉辨识度。

对于由多段曲线构成的路径，应区分：

- 位置连续性 C0。
- 切线连续性 G1/C1。
- 曲率连续性 G2/C2。

G1 和 C1 并不等价：G1 关注切线方向连续，C1 还要求参数化导数连续。

不能要求所有艺术轮廓都达到 G2 连续。

建议指标：

- Contour Discontinuity Count。
- Corner Density。
- Curvature Variation。
- Boundary Deviation。
- Silhouette Stability。

### 4.4 GEO-03：Curve Quality

评价曲线形态及其局部变化。

重点关注：

- 曲率分布。
- 曲率突变。
- 控制点分布。
- 曲线振荡。
- 局部自交。
- 曲线整体流畅性。

可计算曲率：

对于参数曲线 \(C(t)=(x(t),y(t))\)，在导数定义有效的位置：

\[
\kappa(t)=
\frac{|x'(t)y''(t)-y'(t)x''(t)|}
{(x'(t)^2+y'(t)^2)^{3/2}}
\]

评价时应注意：

- 曲率计算可能受采样密度影响。
- 尖点和零速度位置需要特殊处理。
- 不同参数化方式不能直接比较曲率统计。
- 曲率变化较大不必然意味着视觉质量低。

### 4.5 GEO-04：Geometric Proportion

评价形态的比例关系。

主要内容：

- 长宽比。
- 轴向比例。
- 尺度关系。
- 局部与整体比例。
- 几何元素之间的比例关系。
- 形态与画布的比例适配。

可计算指标：

- Aspect Ratio。
- Area Ratio。
- Perimeter-to-Area Ratio。
- Bounding Box Ratio。
- Scale Distribution。

比例是否合理必须依赖设计意图。

例如，极端长宽比可能是缺陷，也可能是作品的主要形式语言。

### 4.6 GEO-05：Topological Integrity

评价几何对象的拓扑关系。

重点包括：

- 连通分量。
- 闭合环。
- 内外区域。
- 孔洞数量。
- 轮廓嵌套。
- 路径方向。
- 拓扑结构一致性。

可使用：

- Connected Components。
- Euler Characteristic。
- Hole Count。
- Self-intersection。
- Boundary Consistency。

对于平面二值区域，在适用的拓扑条件下：

\[
\chi = C-H
\]

其中：

- \(C\)：连通分量数。
- \(H\)：孔洞数。

必须明确填充规则、几何容差和边界解释，否则不同表示可能产生不同结果。

### 4.7 GEO-06：Complexity Fitness

评价几何复杂度是否符合作品目标。

复杂度可以从以下角度描述：

- 顶点数量。
- 曲线段数量。
- 控制点数量。
- 轮廓细节密度。
- 曲率变化。
- 几何层级数量。
- 局部形态变化程度。

不允许使用单一顶点数量直接判定几何质量。

复杂度评价必须关联：

- Artwork Type。
- Design Intent。
- Viewport。
- Visual Scale。
- Rendering Context。

### 4.8 GEO-07：Shape Distinctiveness

评价多个形态之间是否具有足够的可辨识性。

主要内容：

- 形态差异。
- 轮廓差异。
- 尺度差异。
- 结构差异。
- 重复程度。
- 视觉混淆程度。

可以使用形状描述子、轮廓距离和特征分布辅助计算。

但必须避免：

将几何差异直接等同于艺术原创性。

### 4.9 GEO-08：Numerical Stability

评价几何计算是否具有足够的数值稳定性。

重点：

- 浮点误差。
- 极小尺度。
- 极大坐标。
- 退化三角形。
- 接近共线的点。
- 奇异变换。
- 数值溢出。
- NaN 和 Infinity。

本维度主要属于 Technical Quality，应与视觉审美评分分开记录。

## 5. Pattern 质量评价维度

### 5.1 维度总览

| 编号 | 维度 | 英文名称 | 主要评价内容 |
|---|---|---|---|
| PAT-01 | 重复一致性 | Repetition Consistency | 重复结构是否符合规则 |
| PAT-02 | 分布规律性 | Distribution Regularity | 元素空间分布特征 |
| PAT-03 | 对称质量 | Symmetry Quality | 对称关系及其偏差 |
| PAT-04 | 周期性 | Periodicity | 周期和重复间隔 |
| PAT-05 | 密度质量 | Density Quality | 元素密度及分布 |
| PAT-06 | 视觉节奏 | Visual Rhythm | 重复、变化和节奏 |
| PAT-07 | 结构变化 | Structural Variation | 规律中的变化 |
| PAT-08 | 结构一致性 | Structural Coherence | 局部和整体结构协调 |
| PAT-09 | 图案复杂度 | Pattern Complexity | 结构复杂程度 |
| PAT-10 | 图案辨识度 | Pattern Distinctiveness | 图案特征和可区分性 |

### 5.2 PAT-01：Repetition Consistency

评价重复元素是否符合声明的重复规则。

评价对象：

- 元素数量。
- 元素间隔。
- 尺度变化。
- 旋转关系。
- 形态变化。
- 重复次序。

适用指标：

- Element Similarity。
- Repetition Interval Deviation。
- Transform Consistency。
- Repetition Error Rate。

对于有意变化的生成图案，应先解析其 Variation Policy，不能简单要求所有元素完全相同。

### 5.3 PAT-02：Distribution Regularity

评价图案元素在空间中的分布特征。

可能的分布模式：

- Uniform。
- Grid。
- Radial。
- Clustered。
- Organic。
- Random。
- Gradient。
- Hybrid。

可采用：

- Nearest Neighbor Distance。
- Pair Correlation。
- Spatial Autocorrelation。
- Distribution Entropy。
- Density Variance。

例如，最近邻距离可以用于描述局部间距：

\[
d_i=\min_{j\neq i}\|p_i-p_j\|
\]

可以统计：

\[
\mu_d=\frac{1}{N}\sum_{i=1}^{N}d_i
\]

\[
\sigma_d^2=
\frac{1}{N}\sum_{i=1}^{N}(d_i-\mu_d)^2
\]

这些指标描述分布特征，不直接表示美学优劣。

### 5.4 PAT-03：Symmetry Quality

评价图案的对称结构。

支持：

- Reflection Symmetry。
- Rotational Symmetry。
- Translational Symmetry。
- Glide Reflection。
- Approximate Symmetry。

对于镜像对称，可以围绕指定轴进行变换后计算对应元素或区域之间的差异。

评价结果应记录：

- Symmetry Type。
- Symmetry Axis。
- Symmetry Center。
- Symmetry Order。
- Symmetry Error。
- Symmetry Coverage。

必须允许非对称设计。

不对称可以形成动态感、方向性和视觉张力，不能将对称性作为通用质量门槛。

### 5.5 PAT-04：Periodicity

评价图案在空间中的周期结构。

重点：

- 重复周期。
- 周期稳定性。
- 周期间隔。
- 周期漂移。
- 多周期关系。
- 周期性与局部变化的协调。

可采用自相关分析：

\[
R(\Delta)=
\sum_x f(x)f(x+\Delta)
\]

在离散图像或空间采样中，可根据具体表示使用一维、二维自相关或频域分析。

必须明确采样区域、边界处理和归一化方法。

对于非周期图案，Not Applicable 或 Inconclusive 是合法结果。

### 5.6 PAT-05：Density Quality

评价元素在空间中的密度分布。

包括：

- 平均密度。
- 局部密度。
- 密度梯度。
- 密度均匀性。
- 局部拥挤。
- 稀疏区域。
- 密度变化边界。

可定义区域密度：

\[
\rho(A)=\frac{N_A}{Area(A)}
\]

其中 \(N_A\) 为区域 A 内符合统计条件的元素数量。

必须区分：

- 元素数量密度。
- 几何覆盖率。
- 视觉像素密度。

三者不能互相替代。

### 5.7 PAT-06：Visual Rhythm

评价图案的视觉节奏。

视觉节奏来自重复、变化、间隔、尺度和方向等因素的组织。

评价内容：

- 间隔节奏。
- 尺度节奏。
- 方向节奏。
- 形态节奏。
- 密度节奏。
- 规律与变化的交替。
- 节奏层次。

建议建立 Pattern Rhythm Descriptor：

```ts
interface PatternRhythmDescriptor {
  intervalSequence?: number[];
  scaleSequence?: number[];
  orientationSequence?: number[];

  repetitionStrength?: number;
  variationStrength?: number;

  rhythmProfile?: string;
}
```

节奏不能仅用数值均匀性判定。

有意的加速、减速、聚散和不规则变化都可能构成良好的视觉节奏。

### 5.8 PAT-07：Structural Variation

评价图案在保持整体结构的同时产生的变化。

变化来源：

- 形态变化。
- 尺度变化。
- 旋转变化。
- 位置扰动。
- 间隔变化。
- 局部密度变化。
- 组合方式变化。

必须区分：

- Controlled Variation。
- Random Variation。
- Structured Variation。
- Uncontrolled Noise。

评价重点是变化是否符合设计规则，而不是变化越少越好或越多越好。

### 5.9 PAT-08：Structural Coherence

评价局部图案与整体结构之间的协调程度。

包括：

- 局部重复关系。
- 全局规律。
- 结构层级。
- 图案边界。
- 变化连续性。
- 不同图案区域的衔接。

对于多层图案，应评价各层之间的结构关系。

例如：

- 主图案与次级图案。
- 背景图案与前景图案。
- 大尺度结构与小尺度结构。
- 规则区域与随机区域。

### 5.10 PAT-09：Pattern Complexity

评价图案整体结构的复杂程度。

可以考虑：

- 元素数量。
- 结构层数。
- 重复规则数量。
- 变化自由度。
- 空间分布复杂度。
- 局部和全局关联。
- 信息熵。
- 多尺度结构。

信息熵：

\[
H(X)=-\sum_i p_i\log p_i
\]

可以辅助描述特征分布的不确定性。

但高熵不必然意味着更好的图案。

随机噪声可能具有较高的信息熵，却缺乏结构和视觉意义。

### 5.11 PAT-10：Pattern Distinctiveness

评价图案是否具有稳定且可辨识的结构特征。

可以考虑：

- 结构描述子。
- 空间频率特征。
- 对称性特征。
- 重复周期特征。
- 形态分布。
- 局部结构签名。

对于作品集合，还应考虑不同图案之间的差异程度。

不得将图案差异直接解释为原创性证明。

## 6. 几何与图案的联合评价

### 6.1 联合评价原则

Geometry 与 Pattern 具有不同职责，但最终视觉结果往往由两者共同形成。

例如：

- 几何形态决定图案的基本视觉单元。
- 图案结构决定这些视觉单元如何重复和组织。
- 几何比例影响重复结构的密度。
- 曲线质量影响图案轮廓的视觉连续性。
- 形态变化影响图案节奏和辨识度。

因此需要建立联合评价模型。

### 6.2 联合维度

| 联合维度 | 评价内容 |
|---|---|
| Form Consistency | 几何形式在图案中的一致性 |
| Scale Harmony | 形态尺度之间的协调 |
| Contour Rhythm | 轮廓变化形成的节奏 |
| Structural Repetition | 几何元素与重复结构的匹配 |
| Variation Coherence | 几何变化与图案规则的协调 |
| Multi-scale Coherence | 不同尺度下的结构一致性 |

### 6.3 联合质量问题

需要识别以下情况：

- 单个几何形态质量较高，但重复后产生视觉拥挤。
- 图案分布规则，但几何元素缺乏辨识度。
- 形态变化丰富，但整体结构不连贯。
- 图案高度重复，但产生明显单调感。
- 几何复杂度过高，导致图案信息难以识别。

### 6.4 不允许简单叠加

Geometry Score 与 Pattern Score 不能直接相加作为最终视觉质量。

联合评价应记录两者的依赖关系、影响方向和具体证据。

## 7. 评价指标设计规范

### 7.1 Metric Definition

每个指标必须具有以下元数据：

```ts
interface VisualMetricDefinition {
  metricId: string;

  name: string;

  dimensionId: string;

  description: string;

  inputRequirements: string[];

  outputUnit?: string;

  applicableGeometryTypes?: string[];

  applicablePatternTypes?: string[];

  calculationVersion: string;

  limitations: string[];
}
```

### 7.2 指标分类

| 分类 | 说明 | 示例 |
|---|---|---|
| Validity Metrics | 有效性指标 | Closure Accuracy |
| Shape Metrics | 形态指标 | Curvature Variation |
| Topology Metrics | 拓扑指标 | Connected Components |
| Distribution Metrics | 分布指标 | Nearest Neighbor Distance |
| Symmetry Metrics | 对称指标 | Symmetry Error |
| Periodicity Metrics | 周期指标 | Autocorrelation Peak |
| Density Metrics | 密度指标 | Local Density Variance |
| Complexity Metrics | 复杂度指标 | Structural Entropy |
| Rhythm Metrics | 节奏指标 | Interval Variation |
| Similarity Metrics | 相似度指标 | Shape Descriptor Distance |

### 7.3 指标方向

每个指标必须声明方向：

- Higher Is Better。
- Lower Is Better。
- Target Range。
- Context Dependent。
- Descriptive Only。

例如：

| 指标 | 方向 |
|---|---|
| 几何有效率 | Higher Is Better |
| 退化对象比例 | Lower Is Better |
| 重复间隔偏差 | 取决于图案规则 |
| 对称误差 | 取决于设计意图 |
| 结构熵 | Descriptive Only |
| 局部密度方差 | 取决于分布目标 |

### 7.4 归一化

不同量纲的指标不得直接比较。

可采用：

- Min-Max Normalization。
- Z-Score。
- Robust Scaling。
- Target-based Normalization。
- Profile-based Normalization。

归一化参数必须关联评价配置版本。

不能在不同作品类型之间无条件共享同一组阈值。

## 8. 几何与图案评价配置

### 8.1 Geometry Evaluation Profile

建议定义：

```ts
interface GeometryEvaluationProfile {
  profileId: string;

  geometryTypes: string[];

  requiredDimensions: string[];

  optionalDimensions: string[];

  toleranceProfile: {
    absoluteTolerance?: number;
    relativeTolerance?: number;
    angularTolerance?: number;
  };

  complexityPolicy?: string;

  evaluationMode:
    | "technical"
    | "visual"
    | "hybrid";
}
```

### 8.2 Pattern Evaluation Profile

```ts
interface PatternEvaluationProfile {
  profileId: string;

  patternTypes: string[];

  intendedDistribution?: string;

  intendedSymmetry?: string;

  intendedPeriodicity?: string;

  variationPolicy?: string;

  densityPolicy?: string;

  requiredDimensions: string[];

  optionalDimensions: string[];
}
```

### 8.3 Profile 约束

Profile 必须明确：

- 评价目标。
- 适用对象。
- 设计意图。
- 必须评价的维度。
- 可选评价的维度。
- 不适用的维度。
- 指标阈值。
- 评价模型版本。

不能因为某种图案不具备周期性，就将其评价为周期性质量差。

## 9. 几何与图案异常识别

### 9.1 Geometry Findings

建议支持以下发现类型：

| Finding | 说明 |
|---|---|
| Degenerate Geometry | 几何退化 |
| Unexpected Self Intersection | 非预期自相交 |
| Contour Discontinuity | 轮廓不连续 |
| Extreme Curvature Change | 曲率突变 |
| Invalid Proportion | 不符合目标比例 |
| Numerical Instability | 数值不稳定 |
| Shape Duplication | 非预期重复形态 |

### 9.2 Pattern Findings

| Finding | 说明 |
|---|---|
| Repetition Drift | 重复规律漂移 |
| Density Congestion | 局部过度拥挤 |
| Distribution Gap | 异常分布空隙 |
| Unintended Symmetry Break | 非预期对称破坏 |
| Structural Monotony | 结构单调 |
| Uncontrolled Variation | 不受控变化 |
| Rhythm Discontinuity | 节奏不连续 |
| Pattern Fragmentation | 图案结构碎片化 |

### 9.3 Finding Model

```ts
interface GeometryQualityFinding {
  findingId: string;

  targetId: string;

  dimensionId: string;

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

Pattern Finding 应使用相同的通用 Finding Contract。

### 9.4 Finding 与错误的区别

Quality Finding 不等同于运行时错误。

例如：

- 形态不够协调属于质量发现。
- 非法坐标属于技术错误。
- 视觉重复过于单调属于评价发现。
- NaN 导致几何计算失败属于技术错误。

不得将审美评价结果直接转换成 Runtime Error。

## 10. 评价证据与算法选择

### 10.1 Geometry Evidence

可以采用：

- Geometry Validation。
- Path Analysis。
- Curvature Analysis。
- Contour Extraction。
- Shape Descriptor。
- Topology Analysis。
- Reference Shape Comparison。

### 10.2 Pattern Evidence

可以采用：

- Spatial Distribution Analysis。
- Nearest Neighbor Analysis。
- Symmetry Detection。
- Autocorrelation。
- Frequency Analysis。
- Density Map。
- Structural Feature Analysis。
- Pattern Descriptor Comparison。

### 10.3 Raster 与 Vector 双通道

建议同时支持：

**Vector Evaluation**

直接基于几何数据、路径、拓扑和语义结构进行评价。

优势：

- 保留精确几何信息。
- 可以分析拓扑。
- 可以避免栅格采样误差。
- 适合结构和参数评价。

**Raster Evaluation**

基于最终图像或中间图像进行评价。

优势：

- 能够反映最终视觉输出。
- 可以分析轮廓和像素分布。
- 能够与其他视觉评价模型集成。

局限：

- 受分辨率影响。
- 受抗锯齿影响。
- 可能丢失几何精度。
- 无法直接还原全部语义结构。

两条评价通道应相互补充。

## 11. 多尺度评价

### 11.1 评价必要性

几何和图案质量具有尺度依赖性。

例如：

- 放大观察时，曲线可能存在细微缺陷。
- 正常观看时，整体轮廓可能非常协调。
- 缩小观察时，局部细节可能消失。
- 大量重复元素在缩略图中可能形成新的整体纹理。

因此必须支持多尺度评价。

### 11.2 Scale Profile

定义：

| 尺度 | 评价重点 |
|---|---|
| Micro | 控制点、曲线和局部轮廓 |
| Component | 单个形态和局部图案 |
| Scene | 完整场景中的几何与图案 |
| Thumbnail | 缩略图下的整体结构 |
| Multi-scale | 不同尺度之间的一致性 |

### 11.3 多尺度一致性

需要识别：

- 局部细节与整体轮廓是否冲突。
- 图案在缩小后是否失去结构。
- 几何形态是否在不同尺度下仍具有辨识度。
- 重复结构是否形成意外视觉噪声。

## 12. 与生成算法的关系

### 12.1 Evaluation 与 Generation 分离

评价系统可以为生成算法提供反馈，但不应与生成算法直接耦合。

推荐流程：

```text
Geometry / Pattern Generation
          |
          v
     Generated Result
          |
          v
   Quality Evaluation
          |
          v
   Quality Findings
          |
          v
  Optional Optimization
          |
          v
   New Generated Result
          |
          v
   Re-evaluation
```

### 12.2 优化反馈

允许评价结果形成优化建议：

- 调整几何参数。
- 修改重复间距。
- 控制变化幅度。
- 调整局部密度。
- 修改对称中心。
- 重新分配图案元素。

但是：

- 优化必须经过明确授权。
- 不得默认修改用户锁定参数。
- 不得将优化建议视为必须执行的命令。
- 不得以提高单一指标为理由破坏整体作品表现。

### 12.3 多目标优化

当多个评价目标存在冲突时，可以使用多目标优化。

例如：

\[
\max
\left(
Q_{form},
Q_{rhythm},
Q_{variation},
Q_{coherence}
\right)
\]

不应强制将多目标压缩成唯一目标函数。

可以考虑 Pareto Front 表达不同质量目标之间的权衡。

## 13. 测试与质量验证

### 13.1 单元测试

覆盖：

- 几何有效性。
- 轮廓分析。
- 曲率计算。
- 拓扑指标。
- 比例指标。
- 重复间距。
- 分布统计。
- 对称检测。
- 周期检测。
- 密度统计。
- 结构熵。

### 13.2 属性测试

建议验证：

1. 几何平移不改变其内在形态指标。
2. 几何旋转不改变与方向无关的形态指标。
3. 等比例缩放不改变无量纲比例指标。
4. 图案元素排序变化不改变集合型分布指标。
5. 完全相同的重复结构应具有稳定的重复统计结果。
6. 对称变换后，对称检测结果应满足预期关系。
7. 固定 Seed 的生成结果应满足对应确定性契约。

### 13.3 Metamorphic Testing

必须测试：

- Translation Invariance。
- Rotation Invariance。
- Scale Invariance。
- Reflection Relationship。
- Element Permutation Invariance。
- Pattern Subset Behavior。
- Controlled Variation Behavior。

注意：并非所有指标都应满足上述所有不变量，指标定义必须声明适用条件。

### 13.4 视觉回归

基于 GAQ-09-07 建立：

- Geometry Golden。
- Pattern Golden。
- Contour Golden。
- Symmetry Golden。
- Density Golden。
- Multi-scale Golden。

视觉差异必须结合语义证据判断。

## 14. 性能与资源要求

### 14.1 计算复杂度

评价算法必须记录：

- 输入规模。
- 算法复杂度。
- 内存消耗。
- 是否需要图像栅格化。
- 是否适合 Worker。
- 是否支持增量计算。

### 14.2 分级评价

建议建立：

| 模式 | 目标 |
|---|---|
| Fast | 快速结构和基础指标 |
| Standard | 完整几何和图案指标 |
| Deep | 高成本结构、拓扑和感知分析 |
| Expert | 自动评价与人工评价结合 |

### 14.3 增量评价

当 SceneChangeSet 只涉及局部几何或图案时，可以只重新评价受影响对象。

增量评价必须满足：

- 依赖关系明确。
- 缓存身份稳定。
- 失效传播正确。
- 增量结果与完整评价语义等价。

### 14.4 Worker 使用

大规模图案分析、空间分布分析和图像处理可以交由 Worker 执行。

Worker 评价结果必须关联：

- Scene Snapshot ID。
- Geometry/Pattern Version。
- Evaluation Profile Version。
- Evaluation Task ID。

过期任务结果不得覆盖新版本评价结果。

## 15. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| GQP-001 | 建立 Geometry Quality 评价本体 | P0 |
| GQP-002 | 建立 Pattern Quality 评价本体 | P0 |
| GQP-003 | 支持主要基础几何类型 | P0 |
| GQP-004 | 支持复合路径评价 | P1 |
| GQP-005 | 支持形态完整性评价 | P0 |
| GQP-006 | 支持轮廓连续性评价 | P0 |
| GQP-007 | 支持曲率分析 | P1 |
| GQP-008 | 支持几何比例评价 | P0 |
| GQP-009 | 支持拓扑评价 | P1 |
| GQP-010 | 支持几何复杂度描述 | P1 |
| GQP-011 | 支持形态辨识度分析 | P1 |
| GQP-012 | 支持数值稳定性评价 | P0 |
| GQP-013 | 支持重复一致性评价 | P0 |
| GQP-014 | 支持空间分布评价 | P0 |
| GQP-015 | 支持对称性评价 | P1 |
| GQP-016 | 支持周期性评价 | P1 |
| GQP-017 | 支持密度评价 | P0 |
| GQP-018 | 支持视觉节奏评价 | P1 |
| GQP-019 | 支持结构变化评价 | P1 |
| GQP-020 | 支持结构一致性评价 | P0 |
| GQP-021 | 支持图案复杂度描述 | P1 |
| GQP-022 | 支持图案辨识度分析 | P1 |
| GQP-023 | 支持 Geometry 与 Pattern 联合评价 | P0 |
| GQP-024 | 支持指标适用性声明 | P0 |
| GQP-025 | 支持指标方向定义 | P0 |
| GQP-026 | 支持评价 Profile | P0 |
| GQP-027 | 支持异常 Finding | P0 |
| GQP-028 | 区分技术异常与质量发现 | P0 |
| GQP-029 | 支持 Vector Evaluation | P0 |
| GQP-030 | 支持 Raster Evaluation | P1 |
| GQP-031 | 支持多尺度评价 | P1 |
| GQP-032 | 支持固定 Seed 可复现评价 | P0 |
| GQP-033 | 支持增量评价 | P2 |
| GQP-034 | 支持 Worker 执行 | P2 |
| GQP-035 | 支持评价证据追踪 | P0 |
| GQP-036 | 支持质量结果版本管理 | P0 |
| GQP-037 | 不将复杂度等同于质量 | P0 |
| GQP-038 | 不将对称性作为通用必要条件 | P0 |
| GQP-039 | 不将结构差异等同于原创性 | P0 |
| GQP-040 | 支持完整评价报告 | P0 |

## 16. 分阶段实施计划

### Phase 1：Geometry 基础评价

交付：

- Geometry Quality Target。
- Shape Integrity。
- Contour Quality。
- Geometric Proportion。
- Numerical Stability。
- Geometry Findings。

### Phase 2：Pattern 基础评价

交付：

- Pattern Quality Target。
- Repetition Consistency。
- Distribution Regularity。
- Density Quality。
- Structural Coherence。
- Pattern Findings。

### Phase 3：高级结构分析

交付：

- Curve Quality。
- Topological Integrity。
- Symmetry。
- Periodicity。
- Visual Rhythm。
- Structural Variation。

### Phase 4：多尺度与联合评价

交付：

- Geometry-Pattern Joint Evaluation。
- Multi-scale Evaluation。
- Vector/Raster Evaluation。
- Evaluation Profiles。

### Phase 5：工程集成

交付：

- Evaluation Engine Integration。
- Worker Evaluation。
- Incremental Evaluation。
- Evidence Management。
- Evaluation Report。

## 17. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-GQP-001 | 几何评价模型 | 独立 Geometry Quality Model |
| ADR-GQP-002 | 图案评价模型 | 独立 Pattern Quality Model |
| ADR-GQP-003 | 评价指标 | 多维度指标，不使用单一复杂度分数 |
| ADR-GQP-004 | 对称评价 | 对称性作为可选评价维度 |
| ADR-GQP-005 | 结构变化 | 区分受控变化与无序噪声 |
| ADR-GQP-006 | 评价输入 | 同时支持 Vector 与 Raster |
| ADR-GQP-007 | 多尺度评价 | 建立独立 Scale Profile |
| ADR-GQP-008 | 生成反馈 | 评价与生成解耦，优化需显式授权 |

## 18. 规范冻结建议

建议确立以下工程原则：

1. Geometry 与 Pattern 使用独立评价模型。
2. 几何评价必须区分结构有效性与视觉表现质量。
3. 图案评价必须区分重复规则、空间分布和视觉节奏。
4. 对称性、周期性和均匀性都是可选结构特征，不是普遍质量标准。
5. 几何复杂度和图案复杂度只能描述结构特征，不能直接决定质量。
6. 评价必须考虑作品类型和设计意图。
7. 支持 Vector 与 Raster 两条评价路径。
8. 支持多尺度分析。
9. 评价结果必须附带证据、限制和模型版本。
10. 评价与生成分离，优化必须经过明确授权。

**当前规范状态：V1.0 / Proposed。**

本规范定义几何形式和图案结构的评价契约，不代表所有评价算法已经实现或经过视觉实验验证。

---

**GAQ-11-02 完成。**

GAQ-11 当前进度：2/10。

下一篇：**GAQ-11-03《空间构图、视觉层次与布局质量评价规范》**。