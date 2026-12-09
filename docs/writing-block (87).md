# GAQ-11-05：材质表现、纹理质量与视觉质感评价规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-05 |
| 文档名称 | 材质表现、纹理质量与视觉质感评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 上游规范 | GAQ-02-06、GAQ-03-01、GAQ-04-01、GAQ-04-09、GAQ-09-07、GAQ-11-01 |
| 下游规范 | GAQ-11-07、GAQ-11-08、GAQ-11-09、GAQ-11-10 |

---

## 1. 目的

本规范定义生成式几何艺术中的材质表现、纹理质量和视觉质感评价体系。

材质决定视觉对象表面如何呈现。它不仅影响颜色和明暗，也影响观察者对对象表面属性、空间层次、视觉重量、细节丰富度和艺术风格的理解。

同样的几何对象，可以通过不同材质形成完全不同的视觉语言：

- 光滑与粗糙。
- 透明与不透明。
- 柔和与坚硬。
- 哑光与高光。
- 均匀与颗粒化。
- 平面与具有空间深度的表面。
- 规则纹理与有机纹理。

本规范重点解决：

1. 如何建立材质视觉质量评价本体。
2. 如何评价材质参数与最终视觉表现的一致性。
3. 如何评价纹理结构、尺度和细节质量。
4. 如何评价粗糙度、光泽、透明度和表面层次。
5. 如何评价材质与几何形态的适配性。
6. 如何评价材质与色彩、构图和艺术风格的协调性。
7. 如何识别纹理重复、噪声、混叠、断层和不自然伪影。
8. 如何评价视觉质感与目标表达意图的匹配程度。
9. 如何区分材质技术正确性与艺术表现质量。
10. 如何建立自动指标、视觉模型和专家评价相结合的质量体系。

核心原则：

**材质质量不等于材质参数的复杂程度，而在于表面属性、纹理结构、几何形态、色彩关系和视觉意图之间是否形成有效的整体表达。**

## 2. 评价范围与边界

### 2.1 评价范围

本规范覆盖：

- Material Appearance。
- Surface Quality。
- Texture Quality。
- Texture Scale。
- Texture Density。
- Texture Continuity。
- Roughness Appearance。
- Gloss Appearance。
- Transparency Appearance。
- Layering。
- Surface Detail。
- Lighting Interaction。
- Material Consistency。
- Material-Geometry Compatibility。
- Visual Tactility。
- Material Style。
- Rendering Artifacts。

### 2.2 与其他规范的关系

| 内容 | 负责规范 |
|---|---|
| Material Layer 领域模型 | GAQ-02-06 |
| Material 参数与语义 | GAQ-02-06 |
| Renderer 材质实现 | GAQ-04 系列 |
| 色彩质量 | GAQ-11-04 |
| 空间构图 | GAQ-11-03 |
| 动态材质变化 | GAQ-11-06 |
| 整体艺术表现 | GAQ-11-07 |
| 自动视觉评价算法 | GAQ-11-09 |

本规范评价最终可观察的材质视觉表现，不重新定义 Shader、材质执行管线或 GPU 渲染算法。

### 2.3 正确性与表现质量

必须区分：

**Material Correctness**

- 材质参数有效。
- 参数范围合法。
- 材质模型契约符合要求。
- 材质输入和输出语义正确。
- 资源引用有效。
- Renderer 映射符合约定。

**Material Visual Quality**

- 材质是否具有清晰的视觉特征。
- 表面细节是否合理。
- 纹理尺度是否适当。
- 光影表现是否协调。
- 材质是否适合几何对象。
- 是否符合整体视觉风格。
- 是否有效支持艺术表达。

材质参数合法并不意味着最终视觉效果优秀。

## 3. 材质评价本体

### 3.1 Material Evaluation Target

```ts
interface MaterialEvaluationTarget {
  targetId: string;

  sceneSnapshotId: string;

  materialLayerVersion: string;

  materialAssignments: MaterialAssignment[];

  geometryReferences: string[];

  regionReferences?: string[];

  outputDescriptor?: MaterialOutputDescriptor;

  evaluationProfileId: string;
}
```

### 3.2 Material Assignment

```ts
interface MaterialAssignment {
  assignmentId: string;

  elementId: string;

  materialId: string;

  materialRole?: string;

  materialParameters: Record<string, unknown>;

  regionId?: string;
}
```

材质参数应由 GAQ-02-06 定义的正式类型约束。上述 `Record` 仅用于说明评价模型的引用关系，不代表公共 API 可以绕过类型契约。

### 3.3 Surface Region

```ts
interface SurfaceRegion {
  regionId: string;

  elementIds: string[];

  bounds?: Bounds2D;

  visibleAreaRatio?: number;

  materialId?: string;

  textureRegionId?: string;
}
```

### 3.4 Texture Descriptor

```ts
interface TextureDescriptor {
  textureId: string;

  textureType:
    | "procedural"
    | "image"
    | "pattern"
    | "noise"
    | "hybrid";

  scale?: number;

  density?: number;

  orientation?: number;

  repetitionMode?: string;

  continuityMode?: string;

  sourceVersion?: string;
}
```

### 3.5 Material Design Intent

```ts
interface MaterialDesignIntent {
  materialStyle?: string[];

  intendedSurface?: string[];

  roughnessPreference?: string;

  glossPreference?: string;

  texturePreference?: string;

  depthPreference?: string;

  realismPreference?: string;

  visualTactility?: string[];

  protectedMaterialAssignments?: string[];
}
```

### 3.6 Material Evaluation Result

```ts
interface MaterialQualityResult {
  targetId: string;

  dimensions: MaterialDimensionResult[];

  textureAnalysis?: TextureQualityResult;

  surfaceAnalysis?: SurfaceQualityResult;

  findings: QualityFinding[];

  evidence: QualityEvidence[];

  limitations: string[];
}
```

评价结果必须保留维度分数、证据、评价条件和限制。

## 4. 材质视觉质量维度

### 4.1 一级维度

| 编号 | 维度 | 英文名称 | 评价重点 |
|---|---|---|---|
| MAT-01 | 材质表达清晰度 | Material Identity Clarity | 材质特征是否容易辨识 |
| MAT-02 | 表面质量 | Surface Quality | 表面视觉连续性与完整性 |
| MAT-03 | 纹理质量 | Texture Quality | 纹理结构与细节表现 |
| MAT-04 | 纹理尺度 | Texture Scale | 纹理与对象尺度的匹配 |
| MAT-05 | 纹理密度 | Texture Density | 细节数量和空间分布 |
| MAT-06 | 纹理连续性 | Texture Continuity | 纹理连接与变化 |
| MAT-07 | 粗糙度表现 | Roughness Appearance | 表面粗糙程度的视觉表达 |
| MAT-08 | 光泽表现 | Gloss Appearance | 高光与反射特征 |
| MAT-09 | 透明度表现 | Transparency Appearance | 透明和半透明视觉表现 |
| MAT-10 | 表面层次 | Surface Layering | 材质层次与深度 |
| MAT-11 | 材质光影关系 | Material Lighting Interaction | 材质与光照的相互作用 |
| MAT-12 | 材质一致性 | Material Consistency | 同一材质规则的稳定性 |
| MAT-13 | 几何适配性 | Material-Geometry Compatibility | 材质与形态的匹配 |
| MAT-14 | 视觉质感 | Visual Tactility | 可感知的表面质感 |
| MAT-15 | 艺术风格适配 | Material Style Compatibility | 材质与整体风格的匹配 |

## 5. 材质表达清晰度

### 5.1 Material Identity Clarity

评价观察者能否识别材质所表达的表面特征。

例如：

- 金属质感。
- 玻璃质感。
- 陶瓷质感。
- 石材质感。
- 木质质感。
- 纸张质感。
- 布料质感。
- 液态质感。
- 抽象合成材质。

这些类别是表达参考，不是必须实现的真实物理材质模型。

### 5.2 Identity Evidence

可以结合：

- 高光分布。
- 明暗变化。
- 纹理方向。
- 表面细节。
- 透明度。
- 反射特征。
- 边缘表现。
- 材质与几何的关系。

### 5.3 风格化材质

抽象和风格化作品不要求真实物理材质。

评价重点应是：

- 表达是否清晰。
- 视觉语言是否统一。
- 特征是否稳定。
- 是否符合设计意图。

不能以物理真实程度作为唯一质量标准。

## 6. 表面质量评价

### 6.1 Surface Quality

评价材质表面的完整性和视觉连续性。

包括：

- Surface Smoothness。
- Surface Continuity。
- Surface Uniformity。
- Surface Detail Integrity。
- Surface Boundary Quality。
- Surface Artifact Level。

### 6.2 表面异常

重点识别：

- 非预期断裂。
- 不连续边界。
- 异常高光。
- 不自然明暗跳变。
- 纹理拉伸。
- 材质覆盖缺失。
- 边缘接缝。
- 不合理的表面重复。
- 视觉噪声。

### 6.3 表面均匀性

表面均匀性不是越高越好。

例如：

- 光滑陶瓷可能要求较高均匀性。
- 天然石材可能需要局部变化。
- 手工纸张可能包含微小的不规则纹理。
- 有机材质可能需要非均匀分布。

评价必须基于 Material Evaluation Profile。

## 7. 纹理质量评价

### 7.1 Texture Quality

纹理质量是材质视觉表现的重要组成部分。

评价：

- Texture Structure。
- Texture Frequency。
- Texture Density。
- Texture Contrast。
- Texture Orientation。
- Texture Repetition。
- Texture Continuity。
- Texture Complexity。
- Texture Naturalness。
- Texture-Geometry Alignment。

### 7.2 纹理结构

可以将纹理划分为：

- Regular Texture。
- Periodic Texture。
- Directional Texture。
- Random Texture。
- Fractal-like Texture。
- Organic Texture。
- Procedural Texture。
- Hybrid Texture。

不同纹理类型具有不同的合理性标准。

### 7.3 Texture Frequency

评价纹理在空间中的变化频率。

可以使用：

- Spatial Frequency。
- Frequency Spectrum。
- Multi-scale Frequency。
- Local Frequency Distribution。

高频纹理并不必然更精细。

过高频率可能导致：

- 混叠。
- 摩尔纹。
- 细节闪烁。
- 视觉疲劳。
- 纹理与几何结构冲突。

### 7.4 Texture Scale

评价纹理与对象尺度的关系。

重点：

- Texture-to-Object Scale Ratio。
- Feature Size。
- Repetition Unit Size。
- Multi-scale Detail。
- Texture Perspective。
- Resolution Compatibility。

纹理尺度需要与画布分辨率和实际显示尺寸关联。

同一纹理在不同 DPR 和视口下可能呈现不同视觉效果。

### 7.5 Texture Density

可以定义：

\[
D_t=\frac{N_t}{A}
\]

其中：

- \(N_t\) 为指定分析区域内的有效纹理特征数量。
- \(A\) 为分析区域面积。

对于非离散纹理，可以使用频率能量、局部熵或特征点密度等替代指标。

不能将纹理密度直接等同于视觉丰富度。

### 7.6 Texture Continuity

评价纹理在以下位置的连续性：

- 图形边界。
- 几何连接处。
- 相邻区域。
- 纹理重复边界。
- 渐变区域。
- 材质切换区域。

连续性要求取决于纹理类型。

有意断裂的纹理不应被自动判定为缺陷。

### 7.7 Texture Repetition

评价周期性纹理的重复质量。

识别：

- Repetition Seam。
- Pattern Drift。
- Periodic Artifact。
- Unintended Repetition。
- Texture Phase Discontinuity。

对于有意重复的几何图案，应结合 GAQ-11-02 的图案结构评价。

## 8. 粗糙度与光泽表现

### 8.1 Roughness Appearance

粗糙度是材质表面特征之一。

评价重点：

- 高光扩散程度。
- 明暗过渡。
- 局部细节。
- 表面反差。
- 视觉平滑程度。
- 粗糙度变化是否符合设计意图。

### 8.2 Gloss Appearance

评价光泽的可见表达：

- 高光清晰度。
- 高光区域分布。
- 高光边缘。
- 高光连续性。
- 高光与表面形态关系。
- 高光与色彩关系。

高光不应与普通的高亮色块混为一谈。

### 8.3 Roughness 与 Gloss 的关系

粗糙度和光泽通常存在关联，但不能在所有材质模型中视为简单的互补参数。

评价应依据实际 Material Model 的参数语义。

不能跨不同 Renderer 或材质模型直接比较同名参数数值，并假定其视觉意义完全一致。

## 9. 透明度与半透明表现

### 9.1 Transparency Appearance

评价：

- Transparency Clarity。
- Opacity Consistency。
- Layer Visibility。
- Background Interaction。
- Edge Transparency。
- Composite Quality。

### 9.2 Alpha 与合成

透明度评价必须考虑：

- Alpha Mode。
- Blend Mode。
- Compositing Space。
- Background。
- Layer Order。
- Render Pass。

只分析单层 RGBA 数值不能充分判断最终透明视觉效果。

### 9.3 透明材质异常

包括：

- 不自然透明边缘。
- 透明度断层。
- 错误混合。
- 背景污染。
- Alpha Halo。
- 层级遮挡异常。

## 10. 表面层次与视觉深度

### 10.1 Surface Layering

评价材质是否形成清晰、合理的表面层次。

例如：

- Base Surface。
- Texture Layer。
- Highlight Layer。
- Shadow Layer。
- Overlay Layer。
- Decorative Layer。

这些是视觉分析层次，不要求对应具体 Shader Pass。

### 10.2 Visual Depth

评价：

- 前后层次。
- 表面起伏感。
- 明暗层次。
- 局部细节层次。
- 纹理与形态的空间关系。

不能仅凭阴影或高光存在就判断对象具有真实空间深度。

### 10.3 Layer Conflict

识别：

- 层次冲突。
- 高光遮蔽纹理。
- 纹理覆盖主要轮廓。
- 阴影污染相邻区域。
- 材质层级关系不明确。

## 11. 材质与光照关系

### 11.1 Lighting Interaction

评价材质对光照的视觉响应。

可以分析：

- Highlight Distribution。
- Shadow Distribution。
- Local Contrast。
- Surface Gradient。
- Reflection-like Appearance。
- Light Direction Consistency。

对于不使用真实光照模型的二维艺术作品，可以将其作为风格化视觉特征评价，而不是物理正确性要求。

### 11.2 光影连续性

识别：

- 光照方向不一致。
- 高光位置异常。
- 阴影方向冲突。
- 明暗断层。
- 光照与几何边界不匹配。

### 11.3 Lighting Profile

评价上下文应明确：

- Lighting Model。
- Light Direction。
- Light Intensity（可用时）。
- Background。
- Material Model。
- Renderer Output。

无法确定的光照条件应标记 Unknown。

## 12. 材质与几何适配性

### 12.1 Material-Geometry Compatibility

评价材质是否适合对象的几何形态。

分析：

- Texture Alignment。
- Surface Orientation。
- Boundary Behavior。
- Curvature Compatibility。
- Scale Compatibility。
- Detail-to-Shape Relationship。

### 12.2 纹理与轮廓

纹理不应无意破坏几何对象的主要轮廓和结构辨识。

但在特定风格中，纹理可以主动弱化、打断或重构轮廓。

评价必须参考设计意图。

### 12.3 多尺度几何适配

应考虑：

- 细小几何对象。
- 大尺度区域。
- 复杂路径。
- 高曲率区域。
- 重复图案。
- 密集布局。

纹理在局部细节和整体轮廓之间应保持适当关系。

## 13. 视觉质感评价

### 13.1 Visual Tactility

Visual Tactility 指作品在视觉上产生的表面触感联想。

例如：

- Smooth。
- Rough。
- Soft。
- Hard。
- Matte。
- Glossy。
- Grainy。
- Fibrous。
- Metallic-like。
- Liquid-like。

它是视觉感知概念，不代表实际触觉测量。

### 13.2 质感评价维度

| 维度 | 评价重点 |
|---|---|
| Surface Definition | 表面特征清晰度 |
| Detail Richness | 细节丰富程度 |
| Material Coherence | 材质表现统一性 |
| Tactile Impression | 视觉触感联想 |
| Surface Depth | 表面层次感 |
| Texture Naturalness | 纹理自然程度 |
| Style Compatibility | 风格适配程度 |

### 13.3 质感与复杂度

质感不能简单等同于细节数量。

过多纹理、过强高光和复杂表面效果可能导致：

- 视觉噪声。
- 细节竞争。
- 主体轮廓弱化。
- 构图层次混乱。
- 视觉风格不统一。

评价应关注细节是否服务于整体表达。

## 14. 材质风格与艺术表达

### 14.1 Material Style

建议建立以下材质风格参考：

- Minimal。
- Flat。
- Geometric。
- Organic。
- Natural。
- Industrial。
- Metallic。
- Glass-like。
- Paper-like。
- Fabric-like。
- Liquid。
- Futuristic。
- Experimental。

风格标签可以组合，不构成封闭分类。

### 14.2 Style Compatibility

评价材质是否与作品整体视觉语言一致。

例如：

- 极简作品中的细节控制。
- 有机作品中的纹理变化。
- 几何作品中的规则性。
- 实验性作品中的材质冲突。
- 未来主义作品中的高反差与表面表现。

风格一致不代表必须消除对比。

艺术作品可以有意混合不同材质语言。

### 14.3 Material Design Intent

评价必须考虑：

- 预期材质。
- 表面表现目标。
- 纹理风格。
- 细节密度。
- 粗糙度偏好。
- 光泽偏好。
- 真实感程度。
- 风格化程度。

## 15. 材质异常与质量发现

### 15.1 Finding Classification

| Finding | 说明 |
|---|---|
| Material Identity Ambiguity | 材质特征不清晰 |
| Surface Discontinuity | 表面不连续 |
| Texture Stretching | 纹理拉伸 |
| Texture Aliasing | 纹理混叠 |
| Moire Artifact | 摩尔纹伪影 |
| Texture Repetition Artifact | 非预期纹理重复 |
| Texture Scale Mismatch | 纹理尺度不匹配 |
| Texture Density Imbalance | 纹理密度失衡 |
| Texture Seam | 纹理接缝 |
| Surface Noise | 表面噪声 |
| Highlight Artifact | 高光异常 |
| Shadow Inconsistency | 阴影不一致 |
| Transparency Artifact | 透明度伪影 |
| Alpha Halo | Alpha 光晕 |
| Material Boundary Conflict | 材质边界冲突 |
| Geometry Material Mismatch | 材质与几何不匹配 |
| Excessive Surface Detail | 表面细节过度 |
| Material Style Conflict | 材质风格冲突 |

### 15.2 Finding Model

```ts
interface MaterialQualityFinding {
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

### 15.3 艺术意图保护

必须区分：

- 技术伪影。
- 非预期纹理异常。
- 有意的材质冲突。
- 实验性表面表现。
- 风格化视觉效果。

自动评价不得直接消除作品中的不规则性和实验性。

## 16. 材质评价配置

### 16.1 Material Evaluation Profile

```ts
interface MaterialEvaluationProfile {
  profileId: string;

  targetStyle: string[];

  targetMedium:
    | "digital-art"
    | "web"
    | "print"
    | "presentation"
    | "experimental"
    | "custom";

  realismLevel?:
    | "abstract"
    | "stylized"
    | "semi-realistic"
    | "realistic";

  texturePreference?: string[];

  surfacePreference?: string[];

  detailDensityPreference?: string;

  transparencyRequirement?: string;

  lightingRequirement?: string;

  requiredDimensions: string[];

  optionalDimensions: string[];
}
```

### 16.2 Profile 类型

建议提供：

- Flat Material。
- Smooth Surface。
- Organic Texture。
- Geometric Texture。
- Grainy Material。
- Metallic Appearance。
- Glass Appearance。
- Paper Appearance。
- Layered Material。
- Experimental Material。

这些 Profile 只定义评价偏好，不是固定的材质参数模板。

## 17. 评价指标与评分模型

### 17.1 指标集合

| 指标 | 英文名称 | 评价含义 |
|---|---|---|
| 材质清晰度 | Material Identity Clarity | 材质特征是否可辨识 |
| 表面连续性 | Surface Continuity | 表面是否存在非预期断裂 |
| 纹理完整性 | Texture Integrity | 纹理结构是否完整 |
| 纹理频率 | Texture Frequency | 空间频率分布 |
| 纹理尺度比 | Texture Scale Ratio | 纹理与对象尺度关系 |
| 纹理密度 | Texture Density | 单位面积纹理特征数量 |
| 纹理熵 | Texture Entropy | 纹理局部信息分布 |
| 纹理方向一致性 | Texture Orientation Consistency | 方向组织情况 |
| 纹理重复异常 | Texture Repetition Artifact | 非预期重复和接缝 |
| 粗糙度表现 | Roughness Appearance | 粗糙表面视觉表现 |
| 光泽质量 | Gloss Quality | 高光分布与清晰度 |
| 透明度一致性 | Transparency Consistency | 半透明效果稳定性 |
| 表面层次 | Surface Layering | 视觉层次是否清晰 |
| 材质几何适配 | Material Geometry Compatibility | 材质与形态的匹配 |
| 视觉质感 | Visual Tactility | 视觉触感表现 |
| 材质风格匹配 | Material Style Match | 与目标风格的匹配程度 |

### 17.2 指标方向

指标必须明确方向类型：

- Higher-is-better。
- Lower-is-better。
- Target-range。
- Context-dependent。
- Diagnostic-only。

例如：

纹理密度、纹理熵、表面粗糙度和高光强度都不能简单地以越高越好作为评分原则。

### 17.3 评分模型

建议将材质评价结果分为：

1. Technical Validity。
2. Surface Integrity。
3. Texture Quality。
4. Material Readability。
5. Style Compatibility。
6. Visual Tactility。

总分应采用可配置权重。

必须保留：

- 原始指标。
- 归一化方式。
- 指标权重。
- Profile。
- 证据来源。
- 置信度。
- 评价限制。

不得将自动模型给出的材质评分解释为客观艺术价值。

## 18. Renderer 与输出证据

### 18.1 Output Evidence

材质评价可以使用：

- Material Layer Result。
- Scene Snapshot。
- Rendered Image。
- Texture Map。
- Surface Region。
- Renderer Output。
- Multi-scale Image。
- Temporal Sample（动态材质由 GAQ-11-06 进一步评价）。

### 18.2 输出版本绑定

评价结果应绑定：

- Scene Snapshot ID。
- Material Layer Version。
- Material Assignment Version。
- Renderer ID。
- Renderer Version。
- Output Color Space。
- Viewport。
- DPR。
- Texture Resource Version。
- Evaluation Profile Version。

### 18.3 跨 Renderer 比较

跨后端比较需要区分：

- Material Semantic Equivalence。
- Texture Semantic Equivalence。
- Output Pixel Difference。
- Perceptual Material Difference。

不同 Renderer 的采样、过滤和抗锯齿可能造成可接受的输出差异。

但不能掩盖纹理坐标错误、材质参数映射错误或资源损坏。

## 19. 自动评价与人工评价

### 19.1 自动评价

适合自动化：

- 纹理频率分析。
- 纹理密度统计。
- 局部熵。
- 方向一致性。
- 重复纹理检测。
- 接缝检测。
- 表面连续性分析。
- 高光区域分析。
- 局部对比度。
- 多尺度细节分析。
- 伪影检测。

### 19.2 视觉模型辅助

视觉模型可以辅助识别：

- 材质类别。
- 质感特征。
- 表面异常。
- 纹理自然程度。
- 风格匹配。
- 材质冲突。

模型输出必须保留置信度、输入图像版本和适用限制。

不能将模型推断的物理材质属性当成真实测量结果。

### 19.3 专家评价

专家评价重点：

- 材质表达是否清晰。
- 纹理是否具有审美价值。
- 材质是否服务于作品主题。
- 质感是否符合艺术方向。
- 细节是否过度或不足。
- 材质是否形成独特视觉语言。

### 19.4 Hybrid Evaluation

建议流程：

1. Material Contract Validation。
2. Texture Metrics。
3. Surface Analysis。
4. Perceptual Model。
5. Expert Review。
6. Combined Quality Report。

## 20. 测试与质量验证

### 20.1 单元测试

覆盖：

- Material Assignment Validation。
- Texture Descriptor Validation。
- Texture Frequency。
- Texture Density。
- Texture Entropy。
- Orientation Consistency。
- Surface Continuity。
- Repetition Detection。
- Seam Detection。
- Transparency Analysis。
- Highlight Analysis。

### 20.2 属性测试

建议验证：

1. 同一材质输入在固定渲染条件下应产生可复现的评价指标。
2. 图像平移不应无故改变与平移无关的纹理统计指标。
3. 缩放应按指标定义改变纹理尺度和频率。
4. 纹理重复周期应在对应频域中体现。
5. 不同背景下的半透明材质应产生相应的可见结果差异。
6. 材质角色不应因为输入元素排列顺序变化而改变。
7. 相同材质在不同 Renderer 中应遵循明确的语义一致性契约。
8. 采样率改变必须记录，不能将采样误差解释为材质变化。

### 20.3 视觉测试集

建议包括：

- Flat Surface。
- Smooth Surface。
- Rough Surface。
- Metallic-like Surface。
- Glass-like Surface。
- Paper-like Surface。
- Organic Texture。
- Periodic Texture。
- Directional Texture。
- Noise Texture。
- Layered Texture。
- Transparent Texture。
- High-frequency Texture。
- Multi-scale Texture。

### 20.4 人工评价

人工评价应记录：

- 评价者背景。
- 目标艺术方向。
- 观看环境。
- 评价任务。
- 评价尺度。
- 评价者间一致性。
- 评价偏差。
- 评价限制。

## 21. 性能与资源要求

### 21.1 计算成本

| 任务 | 成本特征 |
|---|---|
| Material Parameter Validation | 低 |
| Texture Statistics | 与采样数量相关 |
| Frequency Analysis | 与图像规模和算法相关 |
| Entropy Analysis | 与区域采样规模相关 |
| Seam Detection | 与纹理结构相关 |
| Surface Analysis | 与图像分辨率相关 |
| Multi-scale Analysis | 多层图像处理成本 |
| Perceptual Model | 取决于模型规模 |

### 21.2 采样策略

支持：

- Uniform Sampling。
- Multi-scale Sampling。
- Region-based Sampling。
- Edge-aware Sampling。
- Saliency-weighted Sampling。

评价报告必须记录采样策略。

### 21.3 缓存

缓存键至少包含：

- Scene Snapshot ID。
- Material Layer Version。
- Material Assignment Version。
- Texture Resource Version。
- Renderer Version。
- Output Profile。
- Evaluation Profile Version。
- Metric Version。

### 21.4 Worker

适合放入 Worker 的任务：

- 纹理频谱分析。
- 大规模纹理统计。
- 局部熵分析。
- 接缝检测。
- 多尺度图像分析。

Worker 结果必须关联输入版本，禁止使用过期材质评价结果覆盖最新结果。

## 22. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| MATQ-001 | 建立 Material Quality 评价本体 | P0 |
| MATQ-002 | 支持 Material Evaluation Target | P0 |
| MATQ-003 | 支持 Material Assignment | P0 |
| MATQ-004 | 支持 Surface Region | P1 |
| MATQ-005 | 建立十五个一级评价维度 | P0 |
| MATQ-006 | 支持 Material Identity Clarity | P0 |
| MATQ-007 | 支持 Surface Quality | P0 |
| MATQ-008 | 支持 Texture Quality | P0 |
| MATQ-009 | 支持 Texture Frequency | P1 |
| MATQ-010 | 支持 Texture Scale | P0 |
| MATQ-011 | 支持 Texture Density | P0 |
| MATQ-012 | 支持 Texture Continuity | P0 |
| MATQ-013 | 支持 Texture Repetition 检测 | P1 |
| MATQ-014 | 支持 Roughness Appearance | P1 |
| MATQ-015 | 支持 Gloss Appearance | P1 |
| MATQ-016 | 支持 Transparency Appearance | P0 |
| MATQ-017 | 支持 Surface Layering | P1 |
| MATQ-018 | 支持 Lighting Interaction | P1 |
| MATQ-019 | 支持 Material Consistency | P0 |
| MATQ-020 | 支持 Material-Geometry Compatibility | P0 |
| MATQ-021 | 支持 Visual Tactility | P1 |
| MATQ-022 | 支持 Material Style Compatibility | P0 |
| MATQ-023 | 支持 Texture Entropy | P1 |
| MATQ-024 | 支持 Texture Orientation Analysis | P1 |
| MATQ-025 | 支持 Texture Seam Detection | P1 |
| MATQ-026 | 支持 Texture Aliasing 检测 | P0 |
| MATQ-027 | 支持 Transparency Composite Analysis | P0 |
| MATQ-028 | 支持 Material Evaluation Profile | P0 |
| MATQ-029 | 支持用户锁定材质保护 | P0 |
| MATQ-030 | 支持多尺度纹理评价 | P1 |
| MATQ-031 | 支持 Surface Artifact Finding | P0 |
| MATQ-032 | 支持 Material Output Version Binding | P0 |
| MATQ-033 | 支持跨 Renderer 材质比较 | P1 |
| MATQ-034 | 支持自动与人工混合评价 | P0 |
| MATQ-035 | 不将纹理密度等同于纹理质量 | P0 |
| MATQ-036 | 不将物理真实程度等同于艺术质量 | P0 |
| MATQ-037 | 不将所有表面不规则性视为缺陷 | P0 |
| MATQ-038 | 不将同名材质参数视为跨 Renderer 完全等价 | P0 |
| MATQ-039 | 支持可追溯的材质质量评价报告 | P0 |
| MATQ-040 | 支持材质评价证据和限制说明 | P0 |

## 23. 分阶段实施计划

### Phase 1：材质评价基础

交付：

- Material Evaluation Target。
- Material Assignment。
- Material Identity Clarity。
- Surface Quality。
- Material Consistency。
- Material Finding。

### Phase 2：纹理分析

交付：

- Texture Descriptor。
- Texture Frequency。
- Texture Density。
- Texture Entropy。
- Texture Orientation。
- Texture Continuity。
- Texture Seam Detection。

### Phase 3：表面表现分析

交付：

- Roughness Appearance。
- Gloss Appearance。
- Transparency Appearance。
- Surface Layering。
- Lighting Interaction。

### Phase 4：质感与艺术评价

交付：

- Material-Geometry Compatibility。
- Visual Tactility。
- Material Style Compatibility。
- Perceptual Material Analysis。
- Expert Evaluation。

### Phase 5：评价治理

交付：

- Material Evaluation Profile。
- Multi-scale Evaluation。
- Cross-renderer Comparison。
- Hybrid Evaluation。
- Material Quality Report。
- Reference Dataset。

## 24. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-MATQ-001 | 材质评价本体 | 建立独立 Material Quality Model |
| ADR-MATQ-002 | 纹理评价 | 采用多尺度纹理分析 |
| ADR-MATQ-003 | 纹理密度 | 作为上下文相关指标 |
| ADR-MATQ-004 | 质感评价 | 区分视觉触感和物理触觉 |
| ADR-MATQ-005 | 材质真实感 | 不作为唯一质量目标 |
| ADR-MATQ-006 | 跨 Renderer | 区分语义等价和像素等价 |
| ADR-MATQ-007 | 自动评价 | 结合规则和感知模型 |
| ADR-MATQ-008 | 人工评价 | 保留专家和用户评价 |

## 25. 规范冻结建议

建议确立以下原则：

1. 材质技术正确性与视觉表现质量分离。
2. 材质评价必须同时考虑纹理、表面、几何和色彩关系。
3. 纹理质量必须考虑尺度、密度、频率和连续性。
4. 粗糙度、光泽和透明度必须结合最终输出进行评价。
5. 视觉质感属于感知评价，不等同于物理触觉。
6. 材质真实感不是抽象艺术的强制目标。
7. 不规则纹理和材质冲突可能是有意表达。
8. 评价结果必须绑定 Scene、Material、Renderer 和输出环境版本。
9. 自动评价不能擅自修改用户锁定的材质。
10. 材质质量评价必须保留可解释证据和上下文限制。

**当前规范状态：V1.0 / Proposed。**

本规范定义材质视觉质量评价契约，不代表已经实现完整纹理识别、材质感知模型或专家评价基准。

---

## 26. GAQ-11 系列进度

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理规范 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价规范 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价规范 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价规范 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价规范 | 已生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价规范 | 待生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价规范 | 待生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价规范 | 待生成 |
| GAQ-11-09 | 自动化视觉评价算法、指标与评分模型规范 | 待生成 |
| GAQ-11-10 | 专家评价、用户评价与视觉质量基准体系规范 | 待生成 |

**GAQ-11 当前进度：5/10。下一篇：GAQ-11-06《动态视觉、运动节奏与时间连续性评价规范》。**