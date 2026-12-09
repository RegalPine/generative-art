# GAQ-11-04：色彩科学、色彩协调与感知质量评价规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-04 |
| 文档名称 | 色彩科学、色彩协调与感知质量评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 上游规范 | GAQ-02-05、GAQ-03-01、GAQ-04-09、GAQ-09-07、GAQ-11-01 |
| 下游规范 | GAQ-11-07、GAQ-11-09、GAQ-11-10 |

---

## 1. 目的

本规范定义生成式几何艺术的色彩质量评价本体、评价维度、科学指标、感知模型和评价流程。

色彩不仅是视觉输出的表面属性，也是组织视觉层次、表达情绪、建立作品风格和形成艺术识别的重要因素。

高质量色彩设计需要同时考虑：

- 色彩空间的数学正确性。
- 色彩之间的关系。
- 明度与对比层次。
- 色域与显示设备适配。
- 色彩在空间中的分布。
- 色彩与几何、图案、布局和材质的关系。
- 目标观看环境与人类视觉感知。
- 设计意图和艺术表达。

本规范重点解决：

1. 如何建立可靠的色彩质量评价模型。
2. 如何评价色彩协调性与色彩关系。
3. 如何评价明度、色相和色度结构。
4. 如何评价色彩对比与视觉可读性。
5. 如何评价色彩分布和色彩节奏。
6. 如何评价色彩在不同色彩空间中的表现。
7. 如何评价色域映射和显示一致性。
8. 如何识别色彩冲突、脏色、色彩断层和视觉失衡。
9. 如何将色彩科学指标与艺术审美评价结合。
10. 如何建立可解释、可追溯的色彩质量评价结果。

核心原则：

**色彩质量不是颜色数量、饱和度或色相距离的简单函数，而是色彩关系、视觉感知、显示条件与艺术意图共同作用的结果。**

## 2. 评价范围与边界

### 2.1 评价范围

本规范覆盖：

- Color Space Correctness。
- Color Harmony。
- Hue Relationship。
- Chroma Distribution。
- Lightness Structure。
- Color Contrast。
- Color Readability。
- Color Gamut。
- Color Distribution。
- Color Rhythm。
- Color Consistency。
- Color Perception。
- Color Appearance。
- Color Emotional Expression。

### 2.2 与其他规范的关系

| 内容 | 负责规范 |
|---|---|
| Color Layer 领域模型 | GAQ-02-05 |
| Color Space 转换 | GAQ-02-05 |
| Renderer 色彩输出 | GAQ-04-09 |
| 像素色彩比较 | GAQ-09-07 |
| 空间构图和视觉层次 | GAQ-11-03 |
| 材质与光影色彩表现 | GAQ-11-05 |
| 动态色彩变化 | GAQ-11-06 |
| 整体艺术表现 | GAQ-11-07 |
| 视觉评价算法 | GAQ-11-09 |

本规范不重新定义色彩空间转换算法，也不替代 Renderer 的色彩管理实现规范。

### 2.3 色彩正确性与色彩质量

必须区分：

**Color Correctness**

- 色彩数据有效。
- 色彩空间明确。
- 转换过程正确。
- 色域处理符合约定。
- Alpha 语义一致。
- 输出结果符合色彩管理契约。

**Color Quality**

- 色彩关系是否协调。
- 色彩层次是否清晰。
- 对比是否有效。
- 色彩分布是否合理。
- 色彩表现是否符合设计意图。
- 色彩表达是否具有艺术价值。

色彩正确不意味着色彩优秀。

色彩质量评价不能掩盖底层色彩转换错误。

## 3. 色彩评价本体

### 3.1 Color Quality Target

```ts
interface ColorQualityTarget {
  targetId: string;

  sceneSnapshotId: string;

  colorLayerVersion: string;

  outputDescriptor?: ColorOutputDescriptor;

  colorAssignments: ColorAssignment[];

  regions?: ColorRegion[];

  designIntent?: ColorDesignIntent;

  evaluationProfileId: string;
}
```

### 3.2 Color Assignment

```ts
interface ColorAssignment {
  assignmentId: string;

  elementId: string;

  role?:
    | "primary"
    | "secondary"
    | "accent"
    | "background"
    | "neutral"
    | "decorative";

  color: ColorValue;

  opacity?: number;

  regionId?: string;
}
```

### 3.3 Color Region

```ts
interface ColorRegion {
  regionId: string;

  elementIds: string[];

  bounds?: Bounds2D;

  areaRatio?: number;

  dominantColor?: ColorValue;
}
```

### 3.4 Color Design Intent

```ts
interface ColorDesignIntent {
  paletteType?: string;

  intendedHarmony?: string[];

  primaryColorRoles?: string[];

  contrastPreference?: string;

  chromaPreference?: string;

  lightnessPreference?: string;

  emotionalDirection?: string[];

  protectedColorAssignments?: string[];
}
```

情绪方向属于设计意图，不是客观色彩属性。

### 3.5 Color Evaluation Result

```ts
interface ColorQualityResult {
  targetId: string;

  dimensions: ColorDimensionResult[];

  harmony?: ColorHarmonyResult;

  contrast?: ColorContrastResult;

  distribution?: ColorDistributionResult;

  gamut?: GamutEvaluationResult;

  findings: QualityFinding[];

  evidence: QualityEvidence[];

  limitations: string[];
}
```

评价结果必须保留维度级证据，不允许只输出单一总分。

## 4. 色彩质量评价维度

### 4.1 一级维度

| 编号 | 维度 | 英文名称 | 评价重点 |
|---|---|---|---|
| CLR-01 | 色彩空间正确性 | Color Space Correctness | 色彩表示和转换正确性 |
| CLR-02 | 色彩协调性 | Color Harmony | 色彩之间的关系 |
| CLR-03 | 色相结构 | Hue Structure | 色相分布和关系 |
| CLR-04 | 色度结构 | Chroma Structure | 色彩强度和变化 |
| CLR-05 | 明度结构 | Lightness Structure | 明度层次和空间组织 |
| CLR-06 | 色彩对比 | Color Contrast | 色彩之间的视觉区分 |
| CLR-07 | 色彩可读性 | Color Readability | 内容和形态的辨识程度 |
| CLR-08 | 色域适配 | Gamut Compatibility | 色域与目标设备适配 |
| CLR-09 | 色彩分布 | Color Distribution | 色彩在空间中的分布 |
| CLR-10 | 色彩节奏 | Color Rhythm | 色彩变化的组织方式 |
| CLR-11 | 色彩一致性 | Color Consistency | 作品内部色彩规则的一致性 |
| CLR-12 | 色彩感知表现 | Color Perceptual Quality | 人类感知下的色彩表现 |
| CLR-13 | 色彩情绪表达 | Color Emotional Expression | 色彩与表达意图的关系 |

### 4.2 CLR-01：Color Space Correctness

评价色彩数据及其色彩空间语义是否正确。

检查：

- Color Space Identifier。
- Transfer Function。
- White Point。
- Reference White。
- Channel Range。
- Alpha Representation。
- Conversion Path。
- Gamut Mapping。
- Output Profile。

支持的色彩空间应遵循 GAQ-02-05 和 GAQ-04-09 的定义。

特别区分：

- sRGB。
- Linear sRGB。
- Display P3。
- XYZ。
- Lab。
- OKLab。
- OKLCH。

不能因为两个颜色具有相同的 RGB 数值，就认为它们代表相同的实际颜色。

### 4.3 CLR-02：Color Harmony

评价色彩组合之间的关系。

支持分析：

- Monochromatic Harmony。
- Analogous Harmony。
- Complementary Harmony。
- Split Complementary Harmony。
- Triadic Harmony。
- Tetradic Harmony。
- Neutral Harmony。
- Custom Harmony。

传统色彩关系可以作为评价线索，但不能直接成为审美结论。

例如，互补色组合并不必然协调。

实际效果还受到以下因素影响：

- 明度。
- 色度。
- 色彩面积比例。
- 空间位置。
- 色彩分布。
- 材质。
- 背景。
- 观看环境。

#### 4.3.1 Harmony Evidence

建议记录：

- Hue Distance。
- Lightness Difference。
- Chroma Difference。
- Area Ratio。
- Palette Distribution。
- Regional Contrast。
- Design Intent Match。

#### 4.3.2 Harmony Score

色彩协调性可以形成复合评价结果，但必须公开其组成指标、适用条件和权重来源。

不得将某个固定色相角度规则作为普遍适用的色彩协调真值。

### 4.4 CLR-03：Hue Structure

评价色相分布及其组织关系。

评价内容：

- Hue Range。
- Hue Distribution。
- Hue Separation。
- Hue Clustering。
- Hue Transition。
- Hue Dominance。
- Hue Continuity。

色相角度适合在具有有效色度的颜色中分析。

低色度或近中性色的色相角度可能不稳定，不应强制纳入色相距离统计。

### 4.5 CLR-04：Chroma Structure

评价色彩强度的空间与层次分布。

主要内容：

- Chroma Range。
- Chroma Distribution。
- Chroma Contrast。
- Chroma Hierarchy。
- Chroma Clustering。
- Chroma Transition。

在 OKLCH 等空间中，可以使用 Chroma 作为重要分析维度。

但必须注意：

不同色域和不同明度下可实现的最大色度不同。

不能将色度数值直接解释为跨所有色相和明度都等价的饱和度感知。

### 4.6 CLR-05：Lightness Structure

评价色彩明度层次。

包括：

- Lightness Range。
- Lightness Contrast。
- Lightness Distribution。
- Lightness Hierarchy。
- Lightness Transition。
- Lightness Separation。

OKLab 的 L 分量可以用于感知均匀性分析，但它不是所有观看条件下的绝对亮度测量。

应区分：

- Relative Luminance。
- Perceptual Lightness。
- Display Brightness。
- Local Contrast。

#### 4.6.1 明度层次

建议识别：

- Primary Lightness Region。
- Secondary Lightness Region。
- Accent Lightness Region。
- Background Lightness Region。

明度层次必须与构图和设计意图结合。

### 4.7 CLR-06：Color Contrast

评价色彩之间的视觉区分能力。

包括：

- Lightness Contrast。
- Hue Contrast。
- Chroma Contrast。
- Complementary Contrast。
- Simultaneous Contrast。
- Local Contrast。
- Global Contrast。

色彩对比不能只使用 RGB 欧氏距离。

应根据任务选择：

- 相对亮度差。
- OKLab 色彩距离。
- CIEDE2000。
- 明度差。
- 色相和色度差。
- 局部区域统计。

### 4.8 CLR-07：Color Readability

评价色彩是否有助于内容辨识和视觉信息传递。

重点：

- 主体与背景区分。
- 文字与背景对比。
- 轮廓可辨识度。
- 图案分区辨识。
- 色彩编码可识别性。
- 多元素之间的区分程度。

对于文字和交互信息，应引用适用的无障碍对比标准。

不能将面向文本的 WCAG 对比度要求直接作为所有抽象艺术作品的审美评分标准。

### 4.9 CLR-08：Gamut Compatibility

评价目标色彩是否适合目标输出色域。

关注：

- Source Gamut。
- Target Gamut。
- Out-of-Gamut Colors。
- Gamut Clipping。
- Gamut Compression。
- Hue Shift。
- Chroma Reduction。
- Perceptual Difference。

应区分：

- 原始色彩空间中的设计意图。
- 色域映射后的实际输出。
- 输出设备上的实际呈现。

色域压缩可能导致色度变化，但不应仅凭色度下降就判断输出质量差。

### 4.10 CLR-09：Color Distribution

评价色彩在画面中的空间分布。

分析：

- Dominant Color Ratio。
- Palette Coverage。
- Regional Color Distribution。
- Color Clustering。
- Color Separation。
- Background-to-Foreground Distribution。
- Spatial Color Entropy。

应与 GAQ-11-03 的空间构图评价协同。

同样的调色板可能因为空间分布不同而形成完全不同的视觉效果。

### 4.11 CLR-10：Color Rhythm

评价色彩在空间或序列中的变化节奏。

包括：

- 色彩重复。
- 色彩交替。
- 色彩渐变。
- 色彩密度变化。
- 色彩区域切换。
- 色彩焦点变化。

静态作品中的 Color Rhythm 主要评价空间顺序。

动态作品中的时间节奏由 GAQ-11-06 负责。

### 4.12 CLR-11：Color Consistency

评价色彩系统内部规则是否一致。

检查：

- 调色板使用是否一致。
- 色彩角色是否稳定。
- 色彩层次是否符合声明。
- 渐变方向是否合理。
- 相同语义元素是否存在无意色差。
- 颜色映射是否遵循统一规则。

一致性不等于所有元素使用相同色彩。

### 4.13 CLR-12：Color Perceptual Quality

评价人类视觉感知中的整体色彩表现。

可能涉及：

- 色彩舒适性。
- 色彩辨识度。
- 色彩丰富度。
- 色彩协调感。
- 色彩层次感。
- 色彩自然度。
- 色彩统一性。

这些指标必须结合观看环境和评价者群体。

### 4.14 CLR-13：Color Emotional Expression

评价色彩是否符合预期表达方向。

可能的表达方向：

- Calm。
- Energetic。
- Warm。
- Cool。
- Dramatic。
- Minimal。
- Playful。
- Mysterious。
- Organic。
- Futuristic。

这些表达标签不是普遍客观的心理学结论。

其解释可能受到文化、年龄、经验、语境和个人偏好影响。

评价结果应表述为：

“在指定评价群体和作品语境下，色彩组合与目标表达方向具有一定关联。”

不得表述为：

“某种颜色必然产生某种情绪。”

## 5. 色彩空间与感知指标

### 5.1 评价空间选择

不同指标应使用适当的色彩空间。

| 空间 | 主要用途 | 注意事项 |
|---|---|---|
| sRGB | 常规 Web 输出 | 非线性编码空间 |
| Linear sRGB | 光学计算与合成 | 必须正确处理传递函数 |
| Display P3 | 广色域输出 | 需要明确目标色域 |
| XYZ | 色彩测量与转换 | 需要明确参考白 |
| CIELAB | 感知色差分析 | 均匀性并非完全理想 |
| CIELCh | 色相和色度分析 | 低色度时色相不稳定 |
| OKLab | 感知距离和颜色关系 | 仍受观察条件影响 |
| OKLCH | 明度、色度和色相组织 | 不能忽略目标色域边界 |

### 5.2 色彩差异指标

#### 5.2.1 Euclidean RGB Distance

不建议将普通 RGB 欧氏距离作为通用感知色差。

RGB 数值距离与人眼感知距离并不等价。

#### 5.2.2 Delta E

可采用：

- CIE76。
- CIE94。
- CIEDE2000。

不同公式的适用范围和历史背景不同。

CIEDE2000 适合许多传统色差评价场景，但不应被当作所有图形艺术质量评价的唯一依据。

#### 5.2.3 OKLab Distance

\[
\Delta E_{OK} =
\sqrt{
(L_1-L_2)^2+
(a_1-a_2)^2+
(b_1-b_2)^2
}
\]

该距离适用于特定的感知色彩分析任务。

其结果不能直接替代经过特定观察条件验证的色差测量。

### 5.3 Relative Luminance

对于符合 sRGB 定义的颜色，应先将非线性 RGB 转换为 Linear sRGB，再计算相对亮度：

\[
Y=0.2126R+0.7152G+0.0722B
\]

这里的 R、G、B 必须是线性分量。

对于其他 RGB 色彩空间，应使用对应的色度矩阵和参考白，不能直接套用 sRGB 系数。

### 5.4 Color Contrast Ratio

对适用于 WCAG 对比度计算的 sRGB 颜色：

\[
CR=\frac{L_1+0.05}{L_2+0.05}
\]

其中 \(L_1\) 为较亮颜色的相对亮度，\(L_2\) 为较暗颜色的相对亮度。

该指标主要服务于文字和信息可读性，不是通用艺术协调性评分。

## 6. 色彩协调评价模型

### 6.1 Harmony Model

建议定义：

```ts
interface ColorHarmonyResult {
  harmonyType?: string;

  paletteColors: ColorValue[];

  hueRelationship?: number;

  lightnessRelationship?: number;

  chromaRelationship?: number;

  areaBalance?: number;

  regionalCompatibility?: number;

  intentAlignment?: number;

  findings: QualityFinding[];
}
```

以上数值需要关联 Metric Definition 和评价上下文。

### 6.2 调色板评价

调色板评价包括：

- Palette Size。
- Dominant Color。
- Supporting Colors。
- Accent Colors。
- Neutral Colors。
- Color Role Separation。
- Palette Distribution。
- Palette Consistency。

调色板颜色数量不是质量指标本身。

极简作品可能只使用少量颜色；复杂作品可能需要更多颜色。

### 6.3 色彩关系评价

色彩关系分析应考虑：

1. 色相关系。
2. 明度关系。
3. 色度关系。
4. 面积比例。
5. 空间距离。
6. 色彩角色。
7. 背景和材质。
8. 观看环境。

不能仅根据色轮中的几何角度推断最终协调程度。

## 7. 色彩分布与空间关系

### 7.1 Spatial Color Distribution

评价色彩在画布中的空间分布。

可采用：

- Color Region Segmentation。
- Dominant Color Map。
- Color Histogram。
- Color Cluster。
- Spatial Histogram。
- Region-based Color Statistics。

### 7.2 Color Area Ratio

\[
R_i=\frac{A_i}{A_{\text{valid}}}
\]

其中：

- \(A_i\) 为第 i 类颜色区域的面积。
- \(A_{\text{valid}}\) 为有效画布面积。

半透明叠加、渐变和混合模式可能使颜色区域难以离散划分。

此时应明确使用像素采样、可见结果分割或语义区域统计。

### 7.3 Color Distribution Entropy

可以使用色彩类别分布熵：

\[
H=-\sum_i p_i\log p_i
\]

其中 \(p_i\) 表示某种颜色类别的比例。

熵高不代表色彩丰富度一定更好。

熵低也不代表作品单调。

必须结合调色板类型和设计意图解释。

### 7.4 Color Focus

评价主色彩区域是否形成明确视觉焦点。

结合：

- 色彩面积。
- 色彩对比。
- 明度。
- 色度。
- 空间位置。
- 目标层次。

Color Focus 应与 GAQ-11-03 的 Visual Hierarchy 协同，不能重复计算并将相同证据当成独立贡献。

## 8. 色彩感知与观看条件

### 8.1 Viewing Context

评价上下文至少记录：

- Display Color Space。
- Display Profile。
- Reference White。
- Viewing Environment。
- Display Brightness。
- Ambient Light（可用时）。
- Viewing Distance（可用时）。
- Image Background。
- Output Color Profile。

无法获得的条件应标记为 Unknown。

不得将未测量的显示条件当成已知事实。

### 8.2 Simultaneous Contrast

同一颜色在不同背景和邻接颜色中可能呈现不同的感知效果。

因此评价必须考虑局部上下文。

### 8.3 Adaptation

视觉适应可能影响色彩感知。

对于长时间观看、连续作品和动态变化，应在适用时考虑适应过程。

### 8.4 Metamerism

在不同光源或观察条件下，色彩匹配可能发生变化。

对于常规 Web 图形评价，可以将其作为边界问题；对于打印和跨媒介作品，应提高其重要性。

## 9. 色彩异常与质量发现

### 9.1 Finding Classification

| Finding | 说明 |
|---|---|
| Color Space Mismatch | 色彩空间不匹配 |
| Invalid Color Value | 无效色彩数据 |
| Gamut Clipping | 色域裁切 |
| Gamut Compression Artifact | 色域压缩异常 |
| Hue Shift | 色相偏移 |
| Chroma Collapse | 色度明显损失 |
| Lightness Compression | 明度层次压缩 |
| Color Banding | 色彩断层 |
| Palette Inconsistency | 调色板规则不一致 |
| Low Local Contrast | 局部对比不足 |
| Competing Color Focus | 色彩焦点竞争 |
| Color Distribution Imbalance | 色彩分布失衡 |
| Unintended Color Clash | 非预期色彩冲突 |
| Color Role Conflict | 色彩角色冲突 |
| Background Interference | 背景色干扰 |

### 9.2 Finding Model

```ts
interface ColorQualityFinding {
  findingId: string;

  dimensionId: string;

  affectedElementIds?: string[];

  affectedRegionIds?: string[];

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

### 9.3 异常解释边界

必须区分：

- 数据错误。
- 输出错误。
- 可读性问题。
- 设计冲突。
- 有意的艺术表达。

高饱和色彩冲突、强烈互补色、明度压缩和色彩断层在特定艺术语境下可能是有意表达。

自动评价不能直接将其判定为缺陷。

## 10. 色彩评价配置

### 10.1 Color Evaluation Profile

```ts
interface ColorEvaluationProfile {
  profileId: string;

  targetMedium:
    | "web"
    | "digital-art"
    | "print"
    | "presentation"
    | "experimental"
    | "custom";

  targetColorSpace?: string;

  paletteType?: string;

  intendedHarmony?: string[];

  contrastPreference?: string;

  chromaPreference?: string;

  lightnessPreference?: string;

  readabilityRequirements?: string[];

  emotionalDirection?: string[];

  requiredDimensions: string[];

  optionalDimensions: string[];
}
```

### 10.2 Profile 类型

建议提供：

- Natural Palette。
- Minimal Palette。
- High Contrast Palette。
- Pastel Palette。
- Monochromatic Palette。
- Analogous Palette。
- Complementary Palette。
- Vibrant Palette。
- Neutral Palette。
- Experimental Palette。

这些 Profile 是评价上下文，不是固定的优秀色彩标准。

### 10.3 用户锁定色彩

对于用户明确指定的色彩：

- 保留原始 ColorValue。
- 不擅自修改颜色。
- 评价可以报告其适配性问题。
- 优化建议必须与原始值分离。
- 未经用户授权不得应用建议。

## 11. 色彩输出与 Renderer 集成

### 11.1 Output Evidence

色彩评价可以使用：

- Color Layer Result。
- Scene Snapshot。
- Rendered Image。
- Color Histogram。
- Pixel Sampling。
- Region Sampling。
- Renderer Output Descriptor。

### 11.2 输出版本

评价结果应绑定：

- Scene Snapshot ID。
- Color Layer Version。
- Renderer ID。
- Renderer Version。
- Output Color Space。
- Gamut Mapping Policy。
- Output Surface Version。
- Evaluation Profile Version。

### 11.3 跨 Renderer 比较

跨后端比较必须区分：

- Semantic Color Equivalence。
- Color Conversion Equivalence。
- Pixel Output Difference。
- Perceptual Difference。

不同 Renderer 可能存在允许范围内的像素差异。

但不能以此掩盖错误的色彩空间转换、Alpha 处理或色域映射。

### 11.4 Alpha 与混合

色彩评价必须记录：

- Straight Alpha。
- Premultiplied Alpha。
- Blend Mode。
- Background Color。
- Composite Space。

对于半透明颜色，最终可见色彩取决于背景和合成过程。

不能只评价前景颜色数值就推断最终视觉表现。

## 12. 自动评价与人工评价

### 12.1 自动评价

适合自动化的内容：

- 色彩数据有效性。
- 色彩空间一致性。
- 色域边界检测。
- 相对亮度计算。
- 色彩分布统计。
- 色相和色度分布。
- 色彩差异计算。
- 渐变断层检测。
- 局部对比度计算。

### 12.2 人工评价

适合人工判断的内容：

- 色彩协调感。
- 情绪表达。
- 艺术表现力。
- 色彩丰富度。
- 色彩自然度。
- 色彩风格适配性。
- 特定文化语境中的色彩意义。

### 12.3 Hybrid Evaluation

建议采用：

1. 自动分析提供指标和证据。
2. 规则系统识别潜在问题。
3. 专家评价解释艺术语境。
4. 用户评价反映目标受众体验。
5. 综合模型生成可追溯结果。

不得让单一色彩模型直接裁决作品的艺术价值。

## 13. 测试与质量验证

### 13.1 单元测试

覆盖：

- Color Space Identification。
- RGB Linearization。
- XYZ Conversion。
- Lab Conversion。
- OKLab Conversion。
- OKLCH Conversion。
- Delta E。
- Relative Luminance。
- Contrast Ratio。
- Gamut Boundary。
- Color Histogram。
- Color Entropy。
- Color Region Statistics。

### 13.2 属性测试

建议验证：

1. 同一色彩在同一空间内的往返转换应满足定义的数值容差。
2. 色彩空间转换不得意外丢失 Alpha。
3. 色域映射输出必须满足目标色域约束。
4. 同一输入和评价配置应产生可复现的确定性指标。
5. 颜色集合的输入顺序变化不应改变集合统计结果。
6. 不同背景下的半透明颜色应产生相应的合成差异。
7. 相同色彩在不同输出空间中应遵循明确的转换契约。

### 13.3 色彩参考数据集

建议建立：

- Neutral Palette。
- Monochromatic Palette。
- Analogous Palette。
- Complementary Palette。
- High Chroma Palette。
- Low Chroma Palette。
- High Contrast Palette。
- Low Contrast Palette。
- Wide Gamut Palette。
- Out-of-Gamut Palette。
- Gradient Palette。
- Alpha Composite Palette。

每个 Fixture 记录：

- 原始色彩数据。
- 色彩空间。
- 参考白。
- 目标色域。
- 转换路径。
- 预期结果。
- 数值容差。
- 评价上下文。

### 13.4 人工验证

色彩协调、情绪表达和感知质量应使用人工评价进行验证。

必须记录：

- 评价者群体。
- 评价环境。
- 作品呈现方式。
- 评价任务。
- 评价尺度。
- 评价者间一致性。
- 评价偏差和限制。

## 14. 性能与资源要求

### 14.1 计算成本

| 任务 | 成本特征 |
|---|---|
| Color Value Validation | 低 |
| Color Space Conversion | 通常较低 |
| Palette Statistics | 随颜色数量增长 |
| Color Histogram | 随像素数量增长 |
| Region Analysis | 依赖分割复杂度 |
| Gamut Analysis | 依赖目标色域和映射方法 |
| Perceptual Model | 取决于模型实现 |
| Multi-scale Color Analysis | 随采样规模增加 |

### 14.2 采样策略

大规模图像评价可以使用：

- Uniform Sampling。
- Stratified Sampling。
- Region-based Sampling。
- Saliency-weighted Sampling。

采样策略必须记录在 Evaluation Context 中。

### 14.3 缓存

缓存键至少包含：

- Scene Snapshot ID。
- Color Layer Version。
- Output Color Space。
- Gamut Mapping Policy。
- Evaluation Profile Version。
- Metric Version。
- Image Hash（使用图像证据时）。

### 14.4 Worker

可以在 Worker 中执行：

- 色彩直方图。
- 大规模像素采样。
- 区域统计。
- 多尺度色彩分析。
- 色域检查。

Worker 结果必须绑定输入版本，避免过期结果覆盖新评价。

## 15. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| COLQ-001 | 建立 Color Quality 本体 | P0 |
| COLQ-002 | 支持 Color Quality Target | P0 |
| COLQ-003 | 支持 Color Assignment | P0 |
| COLQ-004 | 支持 Color Region | P1 |
| COLQ-005 | 建立十三个一级评价维度 | P0 |
| COLQ-006 | 支持色彩空间正确性检查 | P0 |
| COLQ-007 | 支持色彩协调评价 | P0 |
| COLQ-008 | 支持色相结构分析 | P0 |
| COLQ-009 | 支持色度结构分析 | P0 |
| COLQ-010 | 支持明度结构分析 | P0 |
| COLQ-011 | 支持色彩对比评价 | P0 |
| COLQ-012 | 支持色彩可读性评价 | P0 |
| COLQ-013 | 支持色域适配评价 | P0 |
| COLQ-014 | 支持色彩分布评价 | P0 |
| COLQ-015 | 支持色彩节奏评价 | P1 |
| COLQ-016 | 支持色彩一致性评价 | P0 |
| COLQ-017 | 支持色彩感知评价 | P1 |
| COLQ-018 | 支持色彩情绪表达评价 | P2 |
| COLQ-019 | 支持 OKLab/OKLCH 分析 | P0 |
| COLQ-020 | 支持 CIEDE2000 色差计算 | P1 |
| COLQ-021 | 支持 Linear sRGB 相对亮度计算 | P0 |
| COLQ-022 | 区分感知明度和相对亮度 | P0 |
| COLQ-023 | 支持 Gamut Clipping 识别 | P0 |
| COLQ-024 | 支持 Gamut Mapping 评价 | P1 |
| COLQ-025 | 支持 Color Distribution Entropy | P1 |
| COLQ-026 | 支持 Color Region Statistics | P1 |
| COLQ-027 | 支持半透明颜色合成分析 | P0 |
| COLQ-028 | 支持色彩与背景关系分析 | P0 |
| COLQ-029 | 支持 Color Evaluation Profile | P0 |
| COLQ-030 | 支持用户锁定色彩保护 | P0 |
| COLQ-031 | 支持跨 Renderer 色彩比较 | P1 |
| COLQ-032 | 评价结果绑定输出色彩空间 | P0 |
| COLQ-033 | 支持色彩异常 Finding | P0 |
| COLQ-034 | 支持自动与人工混合评价 | P0 |
| COLQ-035 | 不将 RGB 欧氏距离作为通用感知色差 | P0 |
| COLQ-036 | 不将色相角度作为唯一协调依据 | P0 |
| COLQ-037 | 不将高饱和度等同于高质量 | P0 |
| COLQ-038 | 不将 WCAG 对比度作为通用艺术评分 | P0 |
| COLQ-039 | 不将色彩情绪标签当作客观心理真值 | P0 |
| COLQ-040 | 支持可追溯的色彩质量评价报告 | P0 |

## 16. 分阶段实施计划

### Phase 1：色彩科学基础

交付：

- Color Quality Target。
- Color Space Correctness。
- Relative Luminance。
- OKLab/OKLCH Metrics。
- Delta E。
- Color Contrast。

### Phase 2：调色板与协调性

交付：

- Palette Analysis。
- Hue Structure。
- Chroma Structure。
- Lightness Structure。
- Harmony Evaluation。
- Color Role Analysis。

### Phase 3：色彩分布与视觉关系

交付：

- Color Region。
- Color Distribution。
- Color Entropy。
- Color Focus。
- Color Rhythm。
- Background Interaction。

### Phase 4：输出与感知质量

交付：

- Gamut Compatibility。
- Gamut Mapping Evaluation。
- Cross-renderer Color Comparison。
- Perceptual Quality。
- Alpha Composite Analysis。

### Phase 5：评价治理

交付：

- Color Evaluation Profile。
- Automated Findings。
- Human Review。
- Hybrid Evaluation。
- Color Quality Report。
- Reference Dataset。

## 17. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-COLQ-001 | 色彩评价本体 | 建立独立 Color Quality Model |
| ADR-COLQ-002 | 色彩空间 | 明确指标对应的计算空间 |
| ADR-COLQ-003 | 色差算法 | 支持多种色差模型 |
| ADR-COLQ-004 | 色彩协调 | 采用多因素评价 |
| ADR-COLQ-005 | 色彩分布 | 结合空间区域分析 |
| ADR-COLQ-006 | 色域适配 | 区分源色域和目标色域 |
| ADR-COLQ-007 | 情绪表达 | 作为上下文相关的感知评价 |
| ADR-COLQ-008 | 人工评价 | 与自动指标并行保留 |

## 18. 规范冻结建议

建议确立以下原则：

1. 色彩正确性与色彩质量必须分开评价。
2. 色彩协调性必须考虑色相、明度、色度、面积比例和空间关系。
3. 色彩评价必须明确计算空间和输出空间。
4. 感知色差不能使用普通 RGB 欧氏距离替代。
5. 相对亮度必须基于正确的线性化色彩数据。
6. 色域适配必须区分原始色彩意图和最终输出。
7. 色彩分布必须结合空间上下文。
8. 色彩情绪属于语境相关的感知评价，不是普遍客观规律。
9. 用户锁定的色彩不得被评价系统擅自修改。
10. 自动评价必须保留指标来源、模型版本和评价限制。

**当前规范状态：V1.0 / Proposed。**

本规范定义色彩质量评价契约，不代表已经实现完整色彩感知模型、色彩协调评分系统或跨设备色彩验证体系。

---

## 19. GAQ-11 系列进度

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理规范 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价规范 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价规范 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价规范 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价规范 | 待生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价规范 | 待生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价规范 | 待生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价规范 | 待生成 |
| GAQ-11-09 | 自动化视觉评价算法、指标与评分模型规范 | 待生成 |
| GAQ-11-10 | 专家评价、用户评价与视觉质量基准体系规范 | 待生成 |

**GAQ-11 当前进度：4/10。下一篇：GAQ-11-05《材质表现、纹理质量与视觉质感评价规范》。**