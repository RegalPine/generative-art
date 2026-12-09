# GAQ-11-08：视觉复杂度、信息密度与审美多样性评价规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-08 |
| 规范名称 | 视觉复杂度、信息密度与审美多样性评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| 所属系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Visual Complexity / Information Density / Aesthetic Diversity |
| 前置规范 | GAQ-11-01 ～ GAQ-11-07 |

---

## 1. 目的与范围

### 1.1 目的

建立生成式几何艺术作品的视觉复杂度、信息密度和审美多样性评价体系。

本规范重点解决三个问题：

1. 作品包含多少视觉信息，以及这些信息如何分布？
2. 视觉复杂度是否与作品的表达意图和观察体验相匹配？
3. 作品是否具有足够的视觉变化，同时保持整体组织和可理解性？

视觉复杂度不等于艺术质量，信息密度不等于视觉丰富度，多样性也不等于随机性。

本规范需要建立三者之间的独立评价模型及其关系模型。

### 1.2 评价范围

包括：

- 几何与结构复杂度。
- 图案复杂度。
- 空间信息密度。
- 视觉特征密度。
- 多尺度复杂度。
- 视觉变化与多样性。
- 重复、规律与变化之间的关系。
- 视觉冗余与信息重复。
- 复杂度与可读性。
- 复杂度与艺术表达的适配性。
- 动态作品的时间信息密度。
- 复杂度与多样性的综合评价。

### 1.3 非目标

本规范不负责：

- 直接优化几何算法。
- 自动减少作品复杂度。
- 将元素数量作为唯一复杂度指标。
- 将熵值或随机性作为艺术质量的直接指标。
- 强制所有作品达到相同的信息密度。
- 将极简艺术判定为信息不足。
- 将高复杂度作品自动判定为优秀。

---

## 2. 核心概念与定义

### 2.1 Visual Complexity

Visual Complexity 表示作品在视觉结构、形式变化、空间组织、细节层次和感知处理方面所体现的复杂程度。

复杂度可能来源于：

- 几何结构。
- 图案组织。
- 空间关系。
- 视觉层次。
- 色彩变化。
- 材质细节。
- 运动变化。
- 多层语义之间的组合关系。

复杂度是多维属性，不能使用单一数字完整描述。

### 2.2 Information Density

Information Density 表示在特定观察区域、尺度和时间窗口中，视觉信息的集中程度。

需要区分：

- Element Density：元素密度。
- Feature Density：视觉特征密度。
- Edge Density：边缘密度。
- Detail Density：细节密度。
- Color Density：色彩变化密度。
- Texture Density：纹理密度。
- Motion Density：动态变化密度。
- Semantic Density：语义层次密度。

### 2.3 Aesthetic Diversity

Aesthetic Diversity 表示作品中不同视觉特征、结构形式、表达方式及其组合所形成的审美变化程度。

多样性可能来自：

- 形态差异。
- 尺度差异。
- 图案差异。
- 空间组织差异。
- 色彩差异。
- 材质差异。
- 运动差异。
- 视觉风格差异。

多样性应结合组织性和意图评价，不能将完全随机的变化直接视为高质量多样性。

### 2.4 三者的区别

| 概念 | 核心问题 | 典型指标 |
|---|---|---|
| Visual Complexity | 结构有多复杂？ | 结构层级、拓扑、特征组合 |
| Information Density | 信息集中在哪里？ | 单位面积特征数、边缘密度 |
| Aesthetic Diversity | 视觉变化有多丰富？ | 特征差异、类别分布、变化模式 |

### 2.5 基本关系

```mermaid id="c8j2mk"
flowchart TD
    A[Visual Complexity] --> D[Visual Experience]
    B[Information Density] --> D
    C[Aesthetic Diversity] --> D

    A --> E[Structural Organization]
    B --> F[Information Distribution]
    C --> G[Variation and Differentiation]

    E --> H[Perceptual Readability]
    F --> H
    G --> H

    H --> I[Artistic Quality]
```

复杂度、密度和多样性共同影响感知体验，但不直接决定艺术质量。

---

## 3. 评价本体模型

### 3.1 核心实体

| 实体 | 说明 |
|---|---|
| ComplexityTarget | 复杂度评价对象 |
| ComplexityFeature | 复杂度特征 |
| InformationUnit | 信息单元 |
| InformationRegion | 信息区域 |
| DensityDistribution | 密度分布 |
| DiversityFeature | 多样性特征 |
| VariationPattern | 变化模式 |
| ComplexityProfile | 复杂度评价配置 |
| DiversityProfile | 多样性评价配置 |
| ComplexityEvaluationResult | 复杂度评价结果 |
| DensityEvaluationResult | 信息密度评价结果 |
| DiversityEvaluationResult | 多样性评价结果 |

### 3.2 ComplexityFeature

```ts
interface ComplexityFeature {
  featureId: string;

  featureType:
    | "geometric"
    | "topological"
    | "pattern"
    | "spatial"
    | "color"
    | "material"
    | "motion"
    | "semantic"
    | "composite";

  sourceLayer?: string;

  affectedElements: string[];

  featureValue?: number;
  featureDescription?: string;
}
```

### 3.3 InformationUnit

InformationUnit 表示评价过程中的一个视觉信息单元。

信息单元可以是：

- 几何对象。
- 图案实例。
- 空间区域。
- 颜色区域。
- 材质特征。
- 运动事件。
- 视觉焦点。
- 结构关系。

信息单元不必与 SceneNode 一一对应。

### 3.4 InformationRegion

```ts
interface InformationRegion {
  regionId: string;

  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };

  scale:
    | "micro"
    | "meso"
    | "macro";

  informationUnits: string[];

  density?: number;
}
```

区域模型应支持规则网格、空间分区和基于视觉结构的自适应区域划分。

---

## 4. 视觉复杂度评价体系

### 4.1 核心维度

定义以下复杂度评价维度：

| 编号 | 维度 | 说明 |
|---|---|---|
| VC-01 | Geometric Complexity | 几何结构复杂度 |
| VC-02 | Topological Complexity | 拓扑关系复杂度 |
| VC-03 | Pattern Complexity | 图案组织复杂度 |
| VC-04 | Spatial Complexity | 空间组织复杂度 |
| VC-05 | Hierarchical Complexity | 视觉层级复杂度 |
| VC-06 | Feature Complexity | 视觉特征复杂度 |
| VC-07 | Color Complexity | 色彩变化复杂度 |
| VC-08 | Material Complexity | 材质表现复杂度 |
| VC-09 | Motion Complexity | 运动变化复杂度 |
| VC-10 | Cross-dimensional Complexity | 跨维度组合复杂度 |
| VC-11 | Multi-scale Complexity | 多尺度复杂度 |
| VC-12 | Structural Irregularity | 结构不规则程度 |

### 4.2 Geometric Complexity

评价几何结构所包含的形式和组织复杂程度。

考察：

- 几何对象类型数量。
- 轮廓复杂程度。
- 路径段数量。
- 曲率变化。
- 形状层次。
- 几何组合关系。
- 几何退化和自交情况。

不得将路径节点数直接等同于几何复杂度。

### 4.3 Topological Complexity

评价对象之间的拓扑关系。

考察：

- 连通分量数量。
- 孔洞和环结构。
- 交叉关系。
- 包含关系。
- 邻接关系。
- 网络连接结构。
- 拓扑层级。

拓扑复杂度必须考虑对象的实际拓扑语义，不能仅根据像素边缘推断。

### 4.4 Pattern Complexity

评价图案结构的组织复杂度。

考察：

- 图案单元类型。
- 重复层级。
- 对称关系。
- 变化规则。
- 嵌套结构。
- 规则与随机混合程度。
- 局部与整体模式之间的关系。

### 4.5 Spatial Complexity

评价空间组织关系的复杂程度。

考察：

- 元素空间关系数量。
- 空间层级。
- 聚类结构。
- 密度变化。
- 视觉重叠。
- 空间分区。
- 视觉路径交叉。

空间关系数量增加不必然意味着空间组织质量提高。

### 4.6 Hierarchical Complexity

评价作品所包含的视觉层级数量及其组织关系。

重点考察：

- 主次层级。
- 局部与整体关系。
- 视觉焦点层级。
- 装饰层级。
- 信息层级。
- 多尺度结构。

层级过少可能造成表达单薄，层级过多则可能导致感知负担。

### 4.7 Cross-dimensional Complexity

评价不同语义层组合形成的复杂度。

例如：

- 几何形态与图案规则的组合。
- 图案与空间布局的组合。
- 布局与动态路径的组合。
- 色彩变化与材质变化的组合。
- 多层视觉语义之间的交互关系。

必须区分结构复杂度与无意义的实现复杂度。

---

## 5. 信息密度评价体系

### 5.1 核心维度

| 编号 | 维度 | 说明 |
|---|---|---|
| ID-01 | Element Density | 元素密度 |
| ID-02 | Feature Density | 特征密度 |
| ID-03 | Edge Density | 边缘密度 |
| ID-04 | Detail Density | 细节密度 |
| ID-05 | Spatial Density | 空间密度 |
| ID-06 | Color Density | 色彩变化密度 |
| ID-07 | Texture Density | 纹理密度 |
| ID-08 | Semantic Density | 语义信息密度 |
| ID-09 | Temporal Density | 时间信息密度 |
| ID-10 | Density Distribution | 密度分布质量 |
| ID-11 | Density Gradient | 密度梯度 |
| ID-12 | Density Contrast | 区域密度对比 |

### 5.2 Element Density

元素密度可定义为：

\[
D_e(R)=\frac{N_e(R)}{A(R)}
\]

其中：

- \(N_e(R)\)：区域 \(R\) 中有效元素数量。
- \(A(R)\)：区域面积。

计算时应考虑：

- 元素可见性。
- 元素有效面积。
- 元素遮挡关系。
- 实例是否重复。
- 元素是否对最终输出产生可感知贡献。

不能将完全透明或不可见元素计入有效视觉元素密度。

### 5.3 Feature Density

Feature Density 评价单位区域内可感知视觉特征的数量或变化程度。

特征可包括：

- 轮廓变化。
- 方向变化。
- 明度变化。
- 色相变化。
- 纹理变化。
- 局部结构变化。

Feature Density 与 Element Density 必须分别计算。

大量相同元素可能产生高元素密度，但较低的特征多样性。

### 5.4 Edge Density

Edge Density 可用于辅助评价图像中的边缘信息集中程度。

\[
D_{edge}(R)=\frac{L_{edge}(R)}{A(R)}
\]

其中：

- \(L_{edge}(R)\)：区域中的有效边缘长度。
- \(A(R)\)：区域面积。

边缘检测算法、阈值和图像分辨率必须记录。

边缘密度高不代表作品质量高，也不代表真实几何结构复杂。

### 5.5 Detail Density

Detail Density 评价局部细节的集中程度。

应区分：

- 具有结构意义的细节。
- 装饰性细节。
- 材质纹理细节。
- 抗锯齿或栅格化产生的伪细节。
- 噪声和渲染伪影。

不得将渲染噪声计入有效艺术细节。

### 5.6 Density Distribution

信息密度的空间分布可以采用：

- Uniform Distribution。
- Clustered Distribution。
- Gradient Distribution。
- Radial Distribution。
- Hierarchical Distribution。
- Sparse-dense Alternation。
- Intentional Irregular Distribution。

评价应考虑作品的预期分布模式。

均匀分布并不总是最优。

### 5.7 Density Gradient

评价密度在空间上的变化趋势。

例如：

- 从中心向外递减。
- 从主体向背景递减。
- 从左向右渐变。
- 局部高密度区域形成视觉焦点。
- 多个密度区域形成空间节奏。

密度梯度应结合构图和艺术意图评价。

---

## 6. 审美多样性评价体系

### 6.1 核心维度

| 编号 | 维度 | 说明 |
|---|---|---|
| AD-01 | Shape Diversity | 形状多样性 |
| AD-02 | Scale Diversity | 尺度多样性 |
| AD-03 | Pattern Diversity | 图案多样性 |
| AD-04 | Spatial Diversity | 空间组织多样性 |
| AD-05 | Color Diversity | 色彩多样性 |
| AD-06 | Material Diversity | 材质多样性 |
| AD-07 | Motion Diversity | 运动多样性 |
| AD-08 | Structural Diversity | 结构多样性 |
| AD-09 | Style Diversity | 风格多样性 |
| AD-10 | Temporal Diversity | 时间变化多样性 |
| AD-11 | Controlled Variation | 受控变化能力 |
| AD-12 | Diversity Integration | 多样性整合质量 |

### 6.2 Shape Diversity

评价形状类别、轮廓和几何特征之间的差异。

可使用：

- 形状类别分布。
- 轮廓特征距离。
- 尺度归一化后的形状差异。
- 几何描述符分布。
- 形状家族数量。

必须考虑相似形状之间的实际感知差异。

### 6.3 Scale Diversity

评价不同尺度元素的分布。

可考察：

- 尺度区间数量。
- 尺度分布熵。
- 大中小元素比例。
- 尺度变化节奏。
- 极端尺度差异。

尺度多样性不能仅通过尺度数量判断，还应考虑其视觉作用。

### 6.4 Pattern Diversity

评价图案规则和组织模式的多样性。

包括：

- 重复结构变化。
- 对称类型变化。
- 图案单元组合。
- 嵌套模式。
- 局部规律变化。
- 规则与随机的组合方式。

### 6.5 Controlled Variation

Controlled Variation 是本规范的重要评价概念。

它表示作品能够在保持整体视觉组织的同时产生有意义的变化。

评价：

1. 变化是否具有明确范围。
2. 变化是否符合视觉主题。
3. 变化是否保持整体可识别性。
4. 变化是否产生有意义的视觉差异。
5. 变化是否形成节奏或层次。
6. 变化是否避免无意义随机扰动。

### 6.6 Diversity Integration

多样性整合质量评价不同变化是否形成整体视觉语言。

高多样性但低整合度可能表现为：

- 元素风格彼此割裂。
- 色彩缺少组织关系。
- 图案变化没有结构依据。
- 局部变化破坏整体视觉识别。
- 细节丰富但缺乏视觉主次。

---

## 7. 复杂度与多样性统计模型

### 7.1 Feature Distribution

对特征类别分布，可采用概率分布：

\[
P(X)=\{p_1,p_2,\ldots,p_n\}
\]

其中 \(p_i\) 表示第 \(i\) 类特征的比例。

### 7.2 Shannon Entropy

可采用 Shannon Entropy 描述类别分布的不确定性：

\[
H(X)=-\sum_{i=1}^{n}p_i\log_2p_i
\]

归一化形式：

\[
H_n(X)=\frac{H(X)}{\log_2 n}
\]

适用条件：

- 类别定义稳定。
- 类别划分具有明确语义。
- 样本数量足以支持统计。
- 不将不同类别的语义距离误认为相等。

熵值只能描述分布，不代表审美多样性质量。

### 7.3 Simpson Diversity Index

可以使用：

\[
D_s=1-\sum_{i=1}^{n}p_i^2
\]

该指标用于描述类别分布的多样程度。

它不反映类别之间的语义差异，因此不能单独作为视觉多样性评分。

### 7.4 Feature Distance

对具有连续特征的视觉对象，可以使用特征距离评价差异。

\[
d(x_i,x_j)
\]

距离算法必须与特征类型匹配。

例如：

- 形状特征使用适合几何描述的距离。
- 色彩特征使用感知色彩空间距离。
- 材质特征使用材质描述符距离。
- 运动特征使用时间序列距离。

不得将未经归一化的异构特征直接相加。

### 7.5 Complexity Profile

复杂度结果应采用多维向量表达：

```ts
interface ComplexityProfile {
  geometric: number;
  topological: number;
  pattern: number;
  spatial: number;
  hierarchical: number;
  color: number;
  material: number;
  motion: number;
  crossDimensional: number;
  multiScale: number;
}
```

具体维度可以根据作品类型扩展或裁剪。

不得将该向量未经解释直接压缩为一个复杂度等级。

---

## 8. 复杂度、密度与感知可读性

### 8.1 核心关系

复杂度和信息密度会影响观察者的感知处理过程。

但相同复杂度和密度在不同作品中可能产生不同体验。

评价必须考虑：

- 视觉层级。
- 元素组织方式。
- 视觉焦点。
- 负空间。
- 观察距离。
- 画布尺寸。
- 视觉媒介。
- 受众经验。
- 艺术意图。

### 8.2 Perceptual Readability

Perceptual Readability 评价作品是否能够被观察者有效识别和理解。

主要考察：

- 主体是否清晰。
- 层级是否可辨。
- 视觉焦点是否明确。
- 局部细节是否影响整体识别。
- 密集区域是否形成视觉拥挤。
- 观察者是否能够识别主要组织规律。

### 8.3 Information Overload

信息过载可能表现为：

- 视觉焦点过多。
- 局部密度过高。
- 不同区域之间缺乏层级。
- 细节数量超过观察需求。
- 多种视觉变化同时竞争。
- 复杂度缺乏组织原则。

信息过载必须根据作品意图判断。

对于刻意追求压迫感、混乱感或高强度刺激的作品，高密度可能属于表达手段。

### 8.4 Sparse Composition

低密度作品需要独立评价。

评价内容：

- 负空间是否具有结构作用。
- 少量元素是否具有明确关系。
- 主体是否具有足够表达强度。
- 视觉节奏是否合理。
- 简化是否增强了主题。
- 是否存在无意义的空缺。

低密度不等于低信息价值。

---

## 9. 多尺度复杂度评价

### 9.1 多尺度模型

复杂度和密度必须支持多尺度评价。

| 尺度 | 评价对象 | 示例 |
|---|---|---|
| Micro | 局部细节 | 轮廓、纹理、线条 |
| Meso | 中层结构 | 图案单元、区域组织 |
| Macro | 整体结构 | 构图、视觉主题、整体层次 |

### 9.2 Scale Consistency

评价不同尺度之间是否形成合理关系。

重点考察：

- 微观细节是否支持中层结构。
- 中层结构是否支持整体构图。
- 局部复杂度是否破坏整体识别。
- 整体结构是否能够容纳局部变化。
- 不同观察距离下作品是否保持合理表现。

### 9.3 Scale-dependent Evaluation

同一作品在不同观察尺度下可能呈现不同质量。

评价结果必须记录：

- Viewport Size。
- Viewing Scale。
- Resolution。
- Device Pixel Ratio。
- Sampling Method。
- Visible Region。

不得将低分辨率下丢失的细节误判为作品本身缺少复杂度。

---

## 10. 动态作品的信息密度与多样性

### 10.1 Temporal Information Density

动态作品的信息密度需要加入时间维度。

评价：

- 单位时间内视觉事件数量。
- 运动变化频率。
- 运动方向变化。
- 动态元素数量。
- 颜色和材质变化频率。
- 关键视觉事件间隔。

### 10.2 Temporal Diversity

评价时间序列中视觉特征的变化范围。

需要区分：

- 有组织的变化。
- 周期性变化。
- 非周期性变化。
- 随机变化。
- 重复变化。
- 无意义抖动。

### 10.3 Temporal Redundancy

评价动态序列中重复信息的比例。

重复可能用于：

- 建立节奏。
- 强化主题。
- 形成循环。
- 建立预期。
- 表达机械性或仪式性。

因此，重复本身不构成缺陷。

### 10.4 时间窗口

动态评价应记录：

- Animation Duration。
- Sampling Interval。
- Frame Rate。
- Time Window。
- Loop Type。
- Temporal Sampling Strategy。

不同采样窗口可能得到不同的密度和多样性结果。

---

## 11. 复杂度与多样性综合评价模型

### 11.1 评价结构

建议采用：

```text
Visual Complexity
├── Structural Complexity
├── Geometric Complexity
├── Pattern Complexity
├── Spatial Complexity
└── Multi-scale Complexity

Information Density
├── Element Density
├── Feature Density
├── Detail Density
├── Spatial Distribution
└── Temporal Density

Aesthetic Diversity
├── Feature Diversity
├── Structural Diversity
├── Style Diversity
├── Controlled Variation
└── Diversity Integration

Perceptual Evaluation
├── Readability
├── Visual Hierarchy
├── Information Overload
└── Intent Alignment
```

### 11.2 评价等级

复杂度：

- Minimal
- Low
- Moderate
- High
- Very High

信息密度：

- Sparse
- Low
- Moderate
- Dense
- Very Dense

多样性：

- Limited
- Low
- Moderate
- High
- Extensive

这些等级应通过 Profile 和参考样本进行校准，不应采用未经验证的固定阈值。

### 11.3 结果解释

评价结果至少应回答：

1. 复杂度主要来源于哪些维度？
2. 信息密度集中在哪些区域？
3. 不同区域的密度是否符合意图？
4. 视觉多样性主要来源于哪些特征？
5. 多样性是否得到有效整合？
6. 是否存在过度重复或无意义变化？
7. 当前复杂度是否适合目标体验？
8. 是否存在可读性或感知负担问题？

---

## 12. ComplexityEvaluationProfile

### 12.1 配置模型

```ts
interface ComplexityEvaluationProfile {
  profileId: string;
  profileVersion: string;

  artworkType: string;

  intendedComplexity:
    | "minimal"
    | "low"
    | "moderate"
    | "high"
    | "experimental"
    | "unconstrained";

  densityPreference:
    | "sparse"
    | "balanced"
    | "dense"
    | "variable";

  diversityPreference:
    | "limited"
    | "balanced"
    | "rich"
    | "experimental";

  preferredDimensions: string[];
  requiredDimensions: string[];

  scales: Array<
    "micro" | "meso" | "macro"
  >;

  temporalEvaluation: boolean;

  perceptualReadabilityRequired: boolean;
}
```

### 12.2 初始 Profile

| Profile | 主要评价方向 |
|---|---|
| Minimal Art | 低密度、结构效率、负空间 |
| Geometric Pattern | 几何和图案复杂度 |
| Dense Generative Art | 高密度结构组织 |
| Organic Generative Art | 有机变化与受控多样性 |
| Fractal-like Art | 多尺度复杂度 |
| Decorative Art | 图案密度、重复与变化 |
| Dynamic Generative Art | 时间密度与动态多样性 |
| Experimental Art | 高变化与非传统组织 |

这些 Profile 只是初始模板，不构成强制艺术分类。

---

## 13. 结果模型

### 13.1 ComplexityEvaluationResult

```ts
interface ComplexityEvaluationResult {
  evaluationId: string;

  complexityProfile: ComplexityProfile;

  complexityLevel: string;

  dominantComplexitySources: string[];

  multiScaleResults: Array<{
    scale: string;
    score?: number;
    description: string;
  }>;

  evidenceIds: string[];
  confidence: number;
  limitations: string[];
}
```

### 13.2 DensityEvaluationResult

```ts
interface DensityEvaluationResult {
  evaluationId: string;

  densityMetrics: Array<{
    metricId: string;
    value: number;
    unit?: string;
    regionId?: string;
  }>;

  densityDistribution: Array<{
    regionId: string;
    density: number;
    densityLevel: string;
  }>;

  overloadFindings: string[];

  confidence: number;
  limitations: string[];
}
```

### 13.3 DiversityEvaluationResult

```ts
interface DiversityEvaluationResult {
  evaluationId: string;

  diversityDimensions: Array<{
    dimensionId: string;
    score?: number;
    distribution?: number[];
  }>;

  controlledVariation?: number;

  diversityIntegration?: number;

  redundancyFindings: string[];

  confidence: number;
  limitations: string[];
}
```

### 13.4 综合结果

```ts
interface ComplexityQualityResult {
  evaluationId: string;

  complexity: ComplexityEvaluationResult;
  density: DensityEvaluationResult;
  diversity: DiversityEvaluationResult;

  perceptualReadability?: number;
  intentAlignment?: number;

  findings: ComplexityFinding[];

  overallInterpretation: string;

  confidence: number;
  limitations: string[];
}
```

三个核心结果必须独立保留，不得只输出一个综合分数。

---

## 14. 问题发现模型

### 14.1 Finding 分类

| Finding | 说明 |
|---|---|
| Excessive Complexity | 复杂度超过预期 |
| Insufficient Complexity | 复杂度不足以支撑表达意图 |
| Local Density Overload | 局部密度过高 |
| Global Density Imbalance | 整体密度分布失衡 |
| Excessive Detail | 细节过多 |
| Insufficient Detail | 细节不足 |
| Visual Redundancy | 视觉信息重复 |
| Low Feature Diversity | 特征变化不足 |
| Uncontrolled Variation | 变化缺少控制 |
| Excessive Randomness | 随机性过强 |
| Structural Monotony | 结构单调 |
| Scale Imbalance | 多尺度关系失衡 |
| Information Fragmentation | 信息组织碎片化 |
| Perceptual Overload | 感知信息过载 |
| Weak Diversity Integration | 多样性整合不足 |
| Unintended Uniformity | 非预期的过度统一 |

### 14.2 Finding 模型

```ts
interface ComplexityFinding {
  findingId: string;

  category: string;

  severity:
    | "critical"
    | "high"
    | "medium"
    | "low"
    | "informational";

  affectedDimensions: string[];

  affectedRegions?: string[];
  affectedElements?: string[];

  intentRelation:
    | "supports-intent"
    | "violates-intent"
    | "neutral"
    | "unknown";

  evidenceIds: string[];

  confidence: number;

  recommendation?: string;
}
```

### 14.3 诊断约束

Finding 必须明确区分：

- 可测量的事实。
- 基于统计的推断。
- 基于视觉模型的判断。
- 基于艺术意图的评价。
- 需要人工判断的问题。

不得将某个密度或复杂度阈值直接解释为审美缺陷。

---

## 15. 与 Engine 架构集成

### 15.1 集成位置

复杂度、密度和多样性评价属于 GAQ-11 质量分析体系。

建议架构：

```text
Scene Snapshot
      |
      v
Visual Feature Extraction
      |
      +-------------------+
      |                   |
      v                   v
Complexity Analysis   Density Analysis
      |                   |
      +---------+---------+
                |
                v
       Diversity Analysis
                |
                v
       Perceptual Analysis
                |
                v
       Intent Alignment
                |
                v
       Complexity Quality Result
```

### 15.2 数据输入

包括：

- SceneSnapshot。
- Geometry Layer Result。
- Pattern Layer Result。
- Layout Layer Result。
- Motion Layer Result。
- Color Layer Result。
- Material Layer Result。
- Renderer Output。
- ComplexityEvaluationProfile。

### 15.3 数据输出

包括：

- ComplexityEvaluationResult。
- DensityEvaluationResult。
- DiversityEvaluationResult。
- PerceptualReadability。
- ComplexityFinding。
- Evidence。
- Recommendations。

### 15.4 评价结果版本

评价结果必须关联：

- Scene ID。
- Snapshot Revision。
- Profile ID 和版本。
- Evaluator Version。
- Feature Extraction Version。
- Renderer Output Version（适用时）。
- Viewport。
- DPR。
- Evaluation Scale。
- Temporal Sampling Strategy（动态作品）。

---

## 16. 测试与质量保证

### 16.1 测试矩阵

| 测试编号 | 测试内容 | 验收目标 |
|---|---|---|
| CIDT-001 | Geometric Complexity | 评价几何复杂度 |
| CIDT-002 | Topological Complexity | 识别拓扑关系复杂度 |
| CIDT-003 | Pattern Complexity | 评价图案组织复杂度 |
| CIDT-004 | Spatial Complexity | 评价空间组织复杂度 |
| CIDT-005 | Hierarchical Complexity | 识别视觉层级 |
| CIDT-006 | Cross-dimensional Complexity | 识别跨层组合 |
| CIDT-007 | Element Density | 计算有效元素密度 |
| CIDT-008 | Feature Density | 评价特征密度 |
| CIDT-009 | Edge Density | 评价边缘密度 |
| CIDT-010 | Detail Density | 区分有效细节和噪声 |
| CIDT-011 | Density Distribution | 识别密度分布模式 |
| CIDT-012 | Density Gradient | 评价密度变化趋势 |
| CIDT-013 | Shape Diversity | 评价形状多样性 |
| CIDT-014 | Scale Diversity | 评价尺度变化 |
| CIDT-015 | Pattern Diversity | 评价图案多样性 |
| CIDT-016 | Color Diversity | 评价色彩多样性 |
| CIDT-017 | Material Diversity | 评价材质多样性 |
| CIDT-018 | Motion Diversity | 评价运动多样性 |
| CIDT-019 | Controlled Variation | 区分受控变化与无序变化 |
| CIDT-020 | Diversity Integration | 评价多样性整合 |
| CIDT-021 | Shannon Entropy | 验证分布熵计算 |
| CIDT-022 | Simpson Diversity | 验证多样性统计 |
| CIDT-023 | Feature Distance | 验证特征距离 |
| CIDT-024 | Perceptual Readability | 评价感知可读性 |
| CIDT-025 | Information Overload | 识别信息过载 |
| CIDT-026 | Sparse Composition | 正确评价低密度作品 |
| CIDT-027 | Dense Composition | 正确评价高密度作品 |
| CIDT-028 | Multi-scale Evaluation | 支持多尺度分析 |
| CIDT-029 | Scale Consistency | 验证尺度间关系 |
| CIDT-030 | Temporal Density | 评价动态信息密度 |
| CIDT-031 | Temporal Diversity | 评价时间变化多样性 |
| CIDT-032 | Temporal Redundancy | 识别重复动态信息 |
| CIDT-033 | Profile Adaptation | 评价适配不同 Profile |
| CIDT-034 | Intent Alignment | 结合创作意图解释结果 |
| CIDT-035 | Noise Exclusion | 排除渲染噪声影响 |
| CIDT-036 | Viewport Variation | 检查视口变化影响 |
| CIDT-037 | Renderer Variation | 区分后端输出差异 |
| CIDT-038 | Result Versioning | 检查结果版本绑定 |
| CIDT-039 | Evaluation Reproducibility | 支持评价复现 |
| CIDT-040 | Report Completeness | 输出完整评价报告 |

### 16.2 属性测试

重点验证：

- 元素平移不应无故改变结构复杂度。
- 合理的尺度变换不应改变归一化形状多样性。
- 相同输入和相同参数应产生一致结果。
- 元素顺序变化不应影响集合统计。
- 增加不可见元素不应提高有效视觉密度。
- 渲染噪声不应被识别为有效艺术细节。
- 统计类别划分变化必须导致结果版本变化。
- 相同动态序列在相同采样策略下应产生可复现结果。

### 16.3 参考测试集

应建立覆盖以下类型的 Fixture：

- 极简几何作品。
- 高密度重复图案。
- 复杂分形风格作品。
- 有机随机结构。
- 多尺度图案。
- 高细节装饰作品。
- 稀疏空间构图。
- 多区域密度渐变作品。
- 多色彩、多材质作品。
- 高动态信息密度作品。
- 有组织的非规则作品。
- 高随机但低组织性作品。

参考集必须明确标记艺术意图，避免将某种风格作为通用基准。

---

## 17. 性能与资源治理

### 17.1 性能原则

复杂度分析应优先利用 Scene 和语义层结构数据，避免所有评价都依赖高成本图像分析。

### 17.2 优化策略

支持：

- 结构特征缓存。
- 空间索引。
- 分区域统计。
- 增量更新。
- 多尺度采样。
- Worker 并行计算。
- 视觉特征缓存。
- 评价任务取消。
- 过期任务丢弃。

### 17.3 算法选择

可根据数据类型选择：

| 数据类型 | 候选方法 |
|---|---|
| 元素空间分布 | Uniform Grid、Spatial Hash、Quadtree |
| 邻接关系 | Graph Analysis |
| 图像边缘 | Edge Detection |
| 纹理统计 | Texture Descriptors |
| 特征类别 | Entropy、Simpson Index |
| 连续特征 | Feature Distance |
| 动态变化 | Time-series Analysis |
| 多尺度结构 | Image Pyramid、Multi-scale Sampling |

算法必须有适用范围和复杂度说明。

---

## 18. 实施阶段

| 阶段 | 实施内容 | 交付物 |
|---|---|---|
| Phase 1 | 复杂度与密度领域模型 | Complexity Domain |
| Phase 2 | 几何、图案和空间复杂度分析 | Structural Complexity Analyzer |
| Phase 3 | 密度分布和多样性分析 | Density and Diversity Analyzer |
| Phase 4 | 多尺度与感知可读性分析 | Perceptual Complexity Analyzer |
| Phase 5 | 动态分析和综合评价集成 | Temporal Complexity Evaluator |

建议先建立可复现的结构统计，再引入复杂视觉特征和感知模型。

---

## 19. 禁止事项

1. 禁止将元素数量作为唯一复杂度指标。
2. 禁止将 Shannon Entropy 直接解释为艺术质量。
3. 禁止将随机性直接等同于多样性。
4. 禁止将高密度直接判定为视觉过载。
5. 禁止将低密度直接判定为信息不足。
6. 禁止忽略艺术意图和作品类型。
7. 禁止将渲染噪声计入有效艺术细节。
8. 禁止混淆几何复杂度与图像边缘密度。
9. 禁止忽略多尺度评价。
10. 禁止将统计类别分布直接解释为语义差异。
11. 禁止将评价阈值固化为所有作品通用的审美标准。
12. 禁止评价系统擅自修改作品的语义参数。

---

## 20. 架构决策记录（ADR）

### ADR-CID-001：复杂度采用多维模型

决定：不采用单一复杂度指标代替全部结构复杂性。

### ADR-CID-002：信息密度独立于元素数量

决定：元素密度、特征密度和细节密度分别评价。

### ADR-CID-003：多样性必须考虑组织关系

决定：多样性与受控变化、整合质量共同评价。

### ADR-CID-004：统计熵仅作为辅助指标

决定：熵值描述分布，不直接代表艺术质量。

### ADR-CID-005：评价支持多尺度

决定：Micro、Meso、Macro 均可独立分析。

### ADR-CID-006：低密度作品采用独立评价逻辑

决定：不得将稀疏表达视为信息不足。

### ADR-CID-007：动态信息密度纳入时间维度

决定：动态作品必须记录时间窗口和采样策略。

### ADR-CID-008：复杂度评价不修改生成语义

决定：评价结果仅提供诊断和建议。

---

## 21. 验收标准

- [ ] 复杂度领域模型已建立。
- [ ] 复杂度各维度具有明确语义。
- [ ] 元素密度与特征密度能够区分。
- [ ] 边缘密度与几何复杂度能够区分。
- [ ] 密度分布和梯度能够评价。
- [ ] 多样性能够按语义维度拆分。
- [ ] 受控变化具有独立评价能力。
- [ ] 复杂度与可读性能够联合分析。
- [ ] 低密度和高密度作品均有合理评价方式。
- [ ] 多尺度评价能够执行。
- [ ] 动态信息密度能够分析。
- [ ] 统计指标具有适用范围说明。
- [ ] 所有结果能够追踪 Profile 和 Snapshot。
- [ ] Finding 具有证据、置信度和上下文。
- [ ] CIDT-001～040 测试已执行并形成质量证据。

---

## 22. 规范状态与冻结建议

当前状态：**Proposed**

建议冻结以下原则：

1. 视觉复杂度、信息密度和审美多样性是三个独立评价对象。
2. 复杂度必须采用多维描述。
3. 信息密度必须区分元素、特征、细节和时间密度。
4. 多样性必须考虑变化的组织关系。
5. 复杂度和密度必须结合感知可读性评价。
6. 多尺度评价是复杂度评价的必要组成部分。
7. 统计熵和距离指标只能作为辅助证据。
8. 评价标准必须结合艺术意图和作品类型。
9. 评价结果不得自动修改生成语义。

---

## 23. GAQ-11 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价 | 已生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价 | 已生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价 | 已生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价 | 本篇完成 |
| GAQ-11-09 | 视觉质量综合评分、诊断与优化建议规范 | 待生成 |
| GAQ-11-10 | 视觉质量评价基准集、专家评审与验证规范 | 待生成 |

**当前进度：8/10。**

下一篇：**GAQ-11-09《视觉质量综合评分、诊断与优化建议规范》**。