# GAQ-11-07：整体视觉协调性与艺术表现力评价规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-07 |
| 规范名称 | 整体视觉协调性与艺术表现力评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| 所属系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Visual Quality / Artistic Evaluation |
| 前置规范 | GAQ-11-01 ～ GAQ-11-06 |

---

## 1. 目的与范围

### 1.1 目的

建立面向生成式几何艺术作品的整体视觉协调性与艺术表现力评价体系。

前置规范分别定义了几何、图案、构图、色彩、材质和动态视觉质量的专项评价。本规范在此基础上，建立跨维度的综合评价能力，重点回答：

1. 各视觉元素是否形成协调的整体？
2. 不同视觉层次之间是否存在清晰且合理的关系？
3. 作品是否准确表达预期的艺术意图？
4. 视觉统一性与多样性是否取得适当平衡？
5. 视觉张力、对比和冲突是否具有表达价值？
6. 作品是否形成鲜明、连贯且可辨识的视觉体验？
7. 作品是否具有超越局部技术正确性的艺术表现力？

### 1.2 评价范围

本规范覆盖：

- 整体视觉协调性。
- 视觉统一性与多样性。
- 跨维度视觉关系。
- 艺术意图与表达一致性。
- 视觉张力和动态平衡。
- 艺术风格一致性与融合。
- 情绪氛围和感知体验。
- 视觉辨识度与差异性。
- 原创性相关的辅助评价。
- 整体艺术表现力综合评价。

### 1.3 非目标

本规范不负责：

- 重新定义 Geometry、Pattern、Layout、Motion、Color、Material 的专项质量指标。
- 自动修改作品的几何、布局、色彩或材质参数。
- 为所有作品建立统一且绝对的审美标准。
- 仅凭单张图像判断作品的原创性或版权归属。
- 将机器视觉模型的判断视为艺术质量的最终结论。
- 将统一、对称、简洁或复杂等单一特征视为艺术质量的充分条件。

---

## 2. 核心评价原则

### 2.1 意图优先原则

艺术质量评价必须以作品的创作意图和目标体验为依据。

同一种视觉特征，在不同艺术方向中可能具有完全不同的评价意义。

例如：

- 高度对称可能适合秩序感和仪式感。
- 不对称可能适合表现动态张力。
- 高密度可能适合复杂装饰艺术。
- 大面积负空间可能适合极简表达。
- 强烈色彩冲突可能是刻意的艺术策略。

因此，评价系统不得将某种视觉风格作为所有作品的默认标准。

### 2.2 整体优先原则

整体质量不能由局部质量简单相加得到。

局部几何、色彩、材质均达到较高质量，并不意味着整体视觉效果必然优秀。

评价必须识别不同视觉维度之间的相互作用。

### 2.3 统一与多样性平衡原则

统一性不等于重复，多样性也不等于混乱。

高质量作品通常需要在以下因素之间建立合理关系：

- Unity：统一。
- Variety：变化。
- Contrast：对比。
- Coherence：连贯。
- Tension：张力。
- Integration：整合。

### 2.4 表达优先于指标优化

评价指标用于提供证据，而不是直接定义艺术价值。

不得为了提高某项指标而破坏作品的表达意图。

### 2.5 多证据原则

整体艺术评价应综合使用：

- 结构分析。
- 几何和空间指标。
- 色彩和材质分析。
- 时间序列分析。
- 视觉模型辅助。
- 专家评价。
- 目标受众研究。

评价结果必须区分客观测量、算法推断和主观判断。

---

## 3. 评价本体模型

### 3.1 核心实体

定义以下领域实体：

| 实体 | 说明 |
|---|---|
| Artwork | 被评价的艺术作品 |
| ArtisticIntent | 作品的艺术意图 |
| VisualSystem | 作品的整体视觉系统 |
| VisualRelationship | 视觉元素之间的关系 |
| PerceptualExperience | 观察者的感知体验 |
| ArtisticEvaluationContext | 艺术评价上下文 |
| ArtisticEvaluationProfile | 艺术评价配置 |
| ArtisticQualityResult | 艺术质量评价结果 |
| ArtisticFinding | 艺术质量问题或优势发现 |
| EvaluationEvidence | 评价证据 |
| AudienceProfile | 目标受众描述 |

### 3.2 本体关系

```mermaid
flowchart TD
    A[Artwork] --> B[VisualSystem]
    A --> C[ArtisticIntent]
    A --> D[ArtisticEvaluationContext]

    B --> E[VisualRelationship]
    B --> F[PerceptualExperience]

    C --> G[Art Direction]
    C --> H[Expected Experience]

    D --> I[ArtisticEvaluationProfile]
    I --> J[Evaluation Strategy]

    B --> K[ArtisticQualityResult]
    C --> K
    D --> K

    K --> L[Dimension Scores]
    K --> M[Artistic Findings]
    K --> N[Evaluation Evidence]
    K --> O[Confidence and Limitations]
```

### 3.3 Artwork

Artwork 表示一个完整的生成式艺术作品。

```ts
interface Artwork {
  artworkId: string;
  sceneId: string;
  snapshotRevision: number;

  artworkType: ArtworkType;
  artisticIntent?: ArtisticIntent;
  styleProfile?: StyleProfile;

  semanticVersion: string;
  outputVersion: string;
}
```

Artwork 必须关联确定的 Scene Snapshot 和输出版本。

### 3.4 ArtisticIntent

```ts
interface ArtisticIntent {
  intentId: string;

  concept?: string;
  artDirection?: string;

  intendedExperience?: string[];

  visualPrinciples?: string[];

  preferredTension?: TensionPreference;
  preferredComplexity?: ComplexityPreference;

  stylePolicy?: StylePolicy;
}
```

艺术意图可以是结构化描述，也可以包含自然语言说明。

系统不得假定所有艺术意图都能够被完全量化。

### 3.5 VisualRelationship

VisualRelationship 表示作品中不同视觉要素之间的关系。

```ts
interface VisualRelationship {
  relationshipId: string;

  sourceElementIds: string[];
  targetElementIds: string[];

  relationshipType: VisualRelationshipType;

  strength?: number;
  intentionality?: Intentionality;

  evidence?: string[];
}
```

Relationship Type 包括：

- Alignment
- Repetition
- Contrast
- Symmetry
- Continuity
- Hierarchy
- Containment
- Overlap
- Interaction
- Temporal Coordination
- Color Association
- Material Association

关系强度只能作为辅助描述，不能直接等同于视觉质量。

---

## 4. 整体视觉协调性评价体系

### 4.1 核心维度

定义整体视觉协调性评价维度：

| 编号 | 维度 | 说明 |
|---|---|---|
| AVQ-01 | Visual Harmony | 整体视觉和谐性 |
| AVQ-02 | Visual Coherence | 视觉连贯性 |
| AVQ-03 | Visual Consistency | 视觉一致性 |
| AVQ-04 | Unity | 整体统一性 |
| AVQ-05 | Variety | 视觉多样性 |
| AVQ-06 | Contrast Integration | 对比关系整合质量 |
| AVQ-07 | Visual Balance | 整体视觉平衡 |
| AVQ-08 | Visual Rhythm | 整体视觉节奏 |
| AVQ-09 | Cross-dimensional Integration | 跨维度整合质量 |
| AVQ-10 | Intent Alignment | 艺术意图一致性 |
| AVQ-11 | Visual Tension | 视觉张力 |
| AVQ-12 | Artistic Expressiveness | 艺术表现力 |
| AVQ-13 | Style Identity | 风格辨识度 |
| AVQ-14 | Atmospheric Quality | 整体氛围质量 |
| AVQ-15 | Artistic Distinctiveness | 艺术差异性 |

### 4.2 Visual Harmony

评价不同视觉元素是否形成适当的整体关系。

主要考察：

- 形状之间的协调关系。
- 色彩之间的协调关系。
- 纹理与材质之间的协调关系。
- 空间结构与视觉重心之间的关系。
- 运动与静态结构之间的关系。
- 细节复杂度与整体结构之间的关系。

和谐不意味着消除所有差异。

评价时必须考虑作品的艺术方向和表达目标。

### 4.3 Visual Coherence

评价作品是否具有清晰的整体视觉逻辑。

主要考察：

- 视觉元素是否具有可理解的组织关系。
- 局部细节是否能够融入整体结构。
- 视觉语言是否保持可识别的连续性。
- 不同区域是否具有合理的关联。
- 视觉变化是否具有可解释的组织原则。

典型问题：

- 局部装饰缺乏整体依据。
- 不同区域存在无意的风格断裂。
- 视觉元素之间缺少关联。
- 局部表现与主体结构脱节。

### 4.4 Unity

评价作品是否形成统一的视觉身份。

Unity 可以来源于：

- 几何语言统一。
- 形状家族统一。
- 色彩系统统一。
- 材质语言统一。
- 空间组织统一。
- 运动规律统一。
- 视觉主题统一。

不得将重复率或相似度直接作为 Unity 的充分依据。

### 4.5 Variety

评价作品是否具有适当的变化和视觉丰富度。

变化可以来自：

- 形状差异。
- 尺度变化。
- 空间密度变化。
- 色彩变化。
- 材质变化。
- 运动差异。
- 局部结构变化。

变化过少可能造成单调，但变化过多也可能破坏整体连贯性。

### 4.6 Contrast Integration

评价不同视觉元素之间的对比是否形成有效表达。

对比类型包括：

- 明度对比。
- 色相对比。
- 尺度对比。
- 形状对比。
- 方向对比。
- 密度对比。
- 材质对比。
- 静态与动态对比。
- 规则与随机对比。

评价重点不是对比强度本身，而是对比是否具有明确的组织作用。

### 4.7 Visual Balance

评价作品整体视觉力量的分布。

应综合考虑：

- 几何面积。
- 视觉密度。
- 明度和色彩显著性。
- 纹理复杂度。
- 视觉焦点。
- 空间位置。
- 动态活动强度。

Visual Balance 不得被简化为几何对称性。

---

## 5. 跨维度视觉关系评价

### 5.1 六层语义关系

整体视觉协调性必须能够识别六层语义之间的关系。

| 语义层 | 主要视觉贡献 | 重点关系 |
|---|---|---|
| Geometry | 形态与结构 | 形状、比例、轮廓 |
| Pattern | 重复与组织 | 密度、节奏、规律 |
| Layout | 空间组织 | 层次、分布、平衡 |
| Motion | 时间变化 | 动态协调、节奏 |
| Color | 色彩表达 | 对比、统一、层次 |
| Material | 表面表现 | 质感、细节、光影 |

### 5.2 跨维度评价矩阵

| 关系 | 评价内容 |
|---|---|
| Geometry × Pattern | 图案组织是否符合几何形式特征 |
| Geometry × Layout | 几何尺度与空间分布是否协调 |
| Geometry × Color | 形态结构与色彩表达是否匹配 |
| Geometry × Material | 材质是否强化或削弱形态 |
| Pattern × Layout | 图案密度与空间组织是否协调 |
| Pattern × Motion | 图案变化与运动规律是否协调 |
| Pattern × Color | 重复结构与色彩节奏是否协调 |
| Layout × Motion | 空间层次与动态路径是否协调 |
| Layout × Color | 空间区域与色彩层次是否协调 |
| Layout × Material | 空间组织与材质层次是否协调 |
| Motion × Color | 动态变化与色彩变化是否协调 |
| Motion × Material | 运动与材质表现是否协调 |
| Color × Material | 色彩与表面质感是否协调 |

### 5.3 Cross-dimensional Integration

跨维度整合质量主要评价：

1. 各层视觉语义是否互相支持。
2. 不同层是否具有一致的表达方向。
3. 是否存在明显的语义冲突。
4. 冲突是否属于有意的艺术设计。
5. 局部层次是否破坏整体表达。
6. 不同层是否形成具有识别度的组合特征。

### 5.4 冲突分类

```ts
type VisualConflictType =
  | "intentional"
  | "productive"
  | "neutral"
  | "accidental"
  | "destructive"
  | "unknown";
```

解释：

- Intentional：明确的有意冲突。
- Productive：产生积极表达效果的冲突。
- Neutral：对整体表达影响有限。
- Accidental：非预期且缺乏合理依据的冲突。
- Destructive：明显损害作品整体表达。
- Unknown：证据不足，无法判断。

系统不得在缺少意图信息时，将所有视觉冲突认定为错误。

---

## 6. 艺术表现力评价

### 6.1 核心维度

艺术表现力包含：

| 维度 | 说明 |
|---|---|
| Expressiveness | 表达强度与表现能力 |
| Intentionality | 设计意图的可感知程度 |
| Conceptual Clarity | 概念表达清晰度 |
| Emotional Impression | 情绪感知印象 |
| Atmospheric Quality | 氛围塑造质量 |
| Visual Identity | 视觉身份 |
| Distinctiveness | 与其他作品的差异程度 |
| Artistic Originality | 辅助原创性评价 |

### 6.2 Expressiveness

评价作品是否通过视觉形式形成明确、有力且有层次的表达。

评价因素：

- 视觉主题的呈现。
- 形式语言与表达内容的匹配。
- 视觉焦点的表达作用。
- 对比、节奏和张力的组织。
- 局部细节对整体主题的支持。
- 静态或动态表现的有效性。

### 6.3 Intentionality

评价作品的视觉选择是否体现出明确的设计意图。

重点考察：

- 主要视觉特征是否具有明确作用。
- 视觉变化是否有组织依据。
- 风格特征是否具有连续性。
- 细节是否具有表达价值。
- 作品是否存在明显的无意偏差。

Intentionality 不等于所有视觉元素都必须规则化。

有意制造偶然性、随机性或不确定性，同样可以具有明确的创作意图。

### 6.4 Conceptual Clarity

评价作品是否能够通过视觉形式传达其概念方向。

应区分：

- 创作者声明的概念。
- 作品实际呈现的视觉特征。
- 观察者能够感知的概念。
- 不同观察者之间的理解差异。

系统不得将单一观察者的解释视为作品的唯一正确含义。

### 6.5 Emotional Impression

情绪评价应采用描述性模型。

可使用：

- Calm
- Energetic
- Tense
- Playful
- Mysterious
- Minimal
- Dramatic
- Organic
- Mechanical
- Meditative
- Chaotic
- Monumental

以上词汇是体验描述标签，不是固定的审美等级。

禁止建立缺乏证据的固定映射，例如：

- 某种颜色必然代表某种情绪。
- 某种几何形状必然产生某种心理反应。
- 某种构图必然适合所有文化和受众。

情绪判断应记录受众、文化背景、媒介和评价方法。

---

## 7. 视觉风格与身份评价

### 7.1 StyleProfile

```ts
interface StyleProfile {
  styleId: string;
  styleName?: string;

  visualCharacteristics: string[];

  geometryProfile?: string[];
  patternProfile?: string[];
  layoutProfile?: string[];
  motionProfile?: string[];
  colorProfile?: string[];
  materialProfile?: string[];

  stylePolicy:
    | "consistent"
    | "hybrid"
    | "experimental"
    | "unconstrained";
}
```

### 7.2 Style Consistency

评价风格特征是否保持合理的一致性。

主要考察：

- 形状语言。
- 线条语言。
- 色彩语言。
- 材质语言。
- 空间组织方式。
- 运动特征。
- 细节处理方式。

风格一致性不要求所有元素完全相同。

### 7.3 Style Fusion

对于混合风格作品，应评价不同风格是否形成有效融合。

评价内容：

1. 各风格是否具有明确的视觉特征。
2. 风格之间是否具有合理的组织关系。
3. 是否形成新的整体视觉语言。
4. 是否存在未整合的局部风格。
5. 风格变化是否符合创作意图。

### 7.4 Visual Identity

视觉身份主要考察：

- 作品是否形成独特的视觉特征组合。
- 是否存在明确的主导视觉语言。
- 是否能够与同类作品形成可辨识差异。
- 作品是否具有稳定的识别特征。

不得仅凭某一个视觉元素认定作品具有独特身份。

---

## 8. 原创性与艺术差异性

### 8.1 评价边界

原创性属于复杂的艺术和知识产权问题。

本系统只提供辅助性差异分析，不提供法律意义上的原创性结论。

### 8.2 Artistic Distinctiveness

可以评价：

- 形状组合的差异性。
- 图案组织方式的差异性。
- 构图特征的差异性。
- 色彩和材质组合的差异性。
- 运动规律的差异性。
- 多层视觉语言的组合特征。

### 8.3 Artistic Originality

原创性辅助评价应具备：

- 明确的比较参考集。
- 可解释的特征提取方式。
- 参考集来源和版本。
- 作品输入版本。
- 比较结果和局限性。
- 人工复核机制。

不得仅根据视觉嵌入距离或图像相似度推断原创性。

### 8.4 原创性结果

```ts
interface OriginalityAssessment {
  assessmentLevel:
    | "insufficient-evidence"
    | "low-distinctiveness"
    | "moderate-distinctiveness"
    | "high-distinctiveness";

  referenceSetId?: string;
  referenceSetVersion?: string;

  observedSimilarities?: string[];
  observedDifferences?: string[];

  confidence: number;
  limitations: string[];
}
```

`assessmentLevel` 表示相对于指定参考集的差异性观察，不代表作品在法律或历史意义上具有原创性。

---

## 9. 感知路径与体验评价

### 9.1 Perceptual Experience

评价作品在观察过程中的感知组织。

建议分为：

1. First Impression：第一印象。
2. Initial Focus：初始视觉焦点。
3. Exploration Path：视觉浏览路径。
4. Structural Recognition：整体结构识别。
5. Detail Discovery：局部细节发现。
6. Overall Impression：整体体验。
7. Visual Recall：视觉记忆和辨识。

### 9.2 视觉浏览路径

评价内容：

- 焦点是否容易识别。
- 视觉引导是否合理。
- 浏览路径是否具有连续性。
- 是否存在无意义的视觉跳转。
- 细节是否支持进一步探索。
- 观察者是否容易建立整体结构认知。

### 9.3 多尺度体验

评价应覆盖三个尺度：

| 尺度 | 评价对象 |
|---|---|
| Micro | 轮廓、线条、局部纹理、微小细节 |
| Meso | 图案单元、区域结构、视觉层次 |
| Macro | 整体构图、主题、视觉身份 |

不同尺度之间应建立合理关系。

局部细节质量不能替代整体结构质量。

### 9.4 受众差异

不同受众可能具有不同的视觉经验和审美偏好。

评价记录应支持：

- Audience Segment。
- Experience Level。
- Cultural Context。
- Viewing Distance。
- Display Medium。
- Evaluation Method。

不得将某一受众群体的偏好直接推广为普遍审美规律。

---

## 10. ArtisticEvaluationProfile

### 10.1 配置模型

```ts
interface ArtisticEvaluationProfile {
  profileId: string;
  profileVersion: string;

  artworkType: ArtworkType;

  artDirection?: string;
  intendedExperience?: string[];

  audienceProfile?: AudienceProfile;

  stylePolicy:
    | "consistent"
    | "hybrid"
    | "experimental"
    | "unconstrained";

  tensionPreference:
    | "low"
    | "moderate"
    | "high"
    | "contextual";

  innovationPreference:
    | "conservative"
    | "balanced"
    | "experimental";

  preferredDimensions: string[];
  requiredDimensions: string[];

  evaluationMethods: EvaluationMethod[];

  outputMedium?: string;
}
```

### 10.2 Profile 分类

建议提供以下初始评价 Profile：

| Profile | 评价重点 |
|---|---|
| Minimal Composition | 极简、统一、负空间与细节控制 |
| Geometric Order | 几何秩序、结构关系与视觉节奏 |
| Organic Expression | 自然形态、有机变化与整体连贯 |
| Generative Complexity | 复杂结构、层次与组织质量 |
| Abstract Expression | 表达张力、视觉身份与感知体验 |
| Dynamic Artwork | 动态协调、时间体验与运动表达 |
| Experimental Fusion | 风格融合、视觉创新与跨维度整合 |

这些 Profile 是初始模板，不构成固定艺术分类体系。

---

## 11. 综合评分模型

### 11.1 评分原则

综合评价不得机械地将所有专项分数进行算术平均。

原因包括：

- 不同维度的重要性取决于艺术意图。
- 不同作品类型具有不同的质量目标。
- 某些缺陷可能无法由其他维度的高分抵消。
- 主观评价和自动指标具有不同的证据属性。

### 11.2 分层评价结构

建议采用：

```text
Artistic Quality
├── Technical Foundation
├── Visual Structure
│   ├── Geometry
│   ├── Pattern
│   └── Composition
├── Visual Expression
│   ├── Color
│   ├── Material
│   └── Motion
├── Cross-dimensional Integration
├── Intent Alignment
└── Artistic Experience
    ├── Expressiveness
    ├── Visual Identity
    ├── Atmospheric Quality
    └── Distinctiveness
```

### 11.3 评分模型

```ts
interface ArtisticDimensionScore {
  dimensionId: string;

  score?: number;
  scoreRange?: [number, number];

  scoreDirection:
    | "higher-is-better"
    | "lower-is-better"
    | "target-range"
    | "context-dependent"
    | "diagnostic-only";

  confidence: number;

  evidenceIds: string[];
  limitations: string[];
}
```

建议分数采用 0～100 的归一化表达，但必须同时保留原始指标和证据。

### 11.4 权重治理

权重必须由 Evaluation Profile 和艺术意图共同决定。

建议支持：

- Required：必选维度。
- Primary：主要评价维度。
- Secondary：辅助评价维度。
- Diagnostic：诊断维度。
- Excluded：明确排除的维度。

### 11.5 不可补偿约束

某些问题不应被其他高分抵消。

例如：

- 作品明显偏离用户声明的核心意图。
- 关键视觉内容发生严重缺失。
- 输出存在严重的渲染错误。
- 关键动态表达无法正常呈现。

这些情况应通过质量门槛、严重度或独立结论表达，而不是简单扣减平均分。

### 11.6 评价结论

```ts
type ArtisticQualityLevel =
  | "insufficient-evidence"
  | "needs-improvement"
  | "acceptable"
  | "good"
  | "excellent";
```

综合等级必须附带：

- Profile。
- 评价维度。
- 证据。
- 置信度。
- 未评价维度。
- 主要限制。
- 评价上下文。

---

## 12. ArtisticFinding 发现模型

### 12.1 Finding 分类

| Finding | 说明 |
|---|---|
| Visual Fragmentation | 整体视觉结构碎片化 |
| Over-coherence | 统一性过强，缺乏有效变化 |
| Style Conflict | 风格之间存在未解决冲突 |
| Intent Mismatch | 实际表现偏离创作意图 |
| Focal Competition | 多个焦点发生竞争 |
| Visual Monotony | 视觉变化不足 |
| Unresolved Tension | 张力未形成有效组织 |
| Expressive Weakness | 表达力度不足 |
| Accidental Inconsistency | 存在非预期的不一致 |
| Unintegrated Detail | 局部细节未融入整体 |
| Generic Appearance | 视觉特征缺乏明显辨识度 |
| Excessive Uniformity | 过度均质化 |
| Cross-layer Conflict | 跨语义层冲突 |
| Weak Visual Identity | 整体视觉身份不明确 |
| Ambiguous Intent | 作品表达意图难以判断 |
| Perceptual Discontinuity | 感知路径存在明显断裂 |

### 12.2 Finding 模型

```ts
interface ArtisticFinding {
  findingId: string;

  category: string;
  severity:
    | "critical"
    | "high"
    | "medium"
    | "low"
    | "informational";

  description: string;

  affectedDimensions: string[];
  affectedElementIds?: string[];

  intentRelation:
    | "violates-intent"
    | "supports-intent"
    | "neutral"
    | "unknown";

  evidenceIds: string[];

  confidence: number;

  recommendation?: string;
}
```

### 12.3 Finding 约束

每条 Finding 必须满足：

1. 有明确的评价对象。
2. 有可追溯的证据。
3. 有明确的严重程度。
4. 有评价上下文。
5. 区分事实观察与审美判断。
6. 不将不确定的推断表达为事实。
7. 不自动修改作品。

---

## 13. 评价方法与证据治理

### 13.1 评价方法

支持以下评价方法：

| 方法 | 适用范围 |
|---|---|
| Rule-based | 结构规则和明确约束 |
| Metric-based | 可量化的视觉指标 |
| Vision Model | 感知特征和视觉关系辅助分析 |
| Expert Review | 专业艺术评价 |
| User Study | 目标受众体验研究 |
| Hybrid Evaluation | 多种方法组合 |

### 13.2 证据类型

```ts
type EvaluationEvidenceType =
  | "structural"
  | "geometric"
  | "spatial"
  | "colorimetric"
  | "material"
  | "temporal"
  | "image-metric"
  | "vision-model"
  | "expert-review"
  | "user-study";
```

### 13.3 证据来源

每项证据应记录：

- Evidence ID。
- Evidence Type。
- Source。
- Source Version。
- Input Snapshot。
- Evaluation Profile。
- Evaluation Time。
- Method Version。
- Confidence。
- Limitations。

### 13.4 评价来源融合

不同评价来源不得直接视为等价。

例如：

- 结构算法能够确认某项结构关系。
- 图像指标能够描述像素或感知差异。
- 视觉模型可以提出可能的视觉问题。
- 专家可以提供专业审美判断。
- 用户研究能够反映特定受众的体验。

融合结果必须保留来源和权重。

---

## 14. 与 Engine 架构集成

### 14.1 集成边界

Artistic Evaluation Engine 属于质量分析体系，不属于六层语义生成 Pipeline。

建议架构：

```text
Scene Snapshot
      |
      v
Evaluation Context Builder
      |
      v
Artistic Evaluation Engine
      |
      +--------------------+
      |                    |
      v                    v
Structural Analysis   Visual Analysis
      |                    |
      +---------+----------+
                |
                v
      Cross-dimensional Analysis
                |
                v
       Intent Alignment Analysis
                |
                v
       Artistic Quality Aggregator
                |
                v
       ArtisticQualityResult
```

### 14.2 输入边界

评价引擎可以读取：

- SceneSnapshot。
- 六层语义结果。
- Render Graph 元数据。
- Renderer Output。
- Motion Samples。
- ArtisticEvaluationProfile。
- ArtisticIntent。

### 14.3 输出边界

评价引擎输出：

- ArtisticQualityResult。
- Dimension Scores。
- Cross-dimensional Findings。
- Intent Alignment。
- Evidence。
- Confidence。
- Limitations。
- Recommendations。

评价引擎不得直接写入 Scene、Runtime Configuration 或用户锁定参数。

### 14.4 结果版本绑定

评价结果必须关联：

```ts
interface ArtisticEvaluationIdentity {
  sceneId: string;
  snapshotRevision: number;

  profileId: string;
  profileVersion: string;

  semanticVersion: string;
  outputVersion?: string;

  evaluatorVersion: string;
  evaluationId: string;
}
```

Scene Snapshot、Profile、Evaluator 或输出版本发生变化时，原评价结果应标记为 Stale 或要求重新评价。

---

## 15. 综合评价结果模型

```ts
interface ArtisticQualityResult {
  evaluationId: string;

  artworkId: string;
  identity: ArtisticEvaluationIdentity;

  overallLevel: ArtisticQualityLevel;

  dimensionScores: ArtisticDimensionScore[];

  crossDimensionalFindings: ArtisticFinding[];

  intentAlignment: {
    level: "strong" | "partial" | "weak" | "unknown";
    confidence: number;
    evidenceIds: string[];
  };

  experienceProfile?: {
    dominantImpressions: string[];
    perceptualCharacteristics: string[];
    audienceContext?: string;
  };

  originalityAssessment?: OriginalityAssessment;

  evidence: EvaluationEvidence[];

  limitations: string[];

  confidence: number;

  createdAt: string;
}
```

---

## 16. 测试与质量保证

### 16.1 测试范围

测试必须覆盖：

- 整体协调性。
- 跨维度关系。
- 意图一致性。
- 统一与多样性。
- 视觉张力。
- 风格融合。
- 感知路径。
- 情绪氛围描述。
- 艺术差异性。
- 综合评分。
- 评价证据追踪。

### 16.2 测试矩阵

| 测试编号 | 测试内容 | 验收目标 |
|---|---|---|
| AVQT-001 | Unity 与 Variety | 能识别统一与变化的不同作用 |
| AVQT-002 | Harmony | 评价整体协调性 |
| AVQT-003 | Cross-layer Integration | 识别跨层关系 |
| AVQT-004 | Intent Alignment | 根据声明意图评价 |
| AVQT-005 | Intentional Conflict | 不误判有意冲突 |
| AVQT-006 | Accidental Conflict | 识别非预期冲突 |
| AVQT-007 | Style Consistency | 评价风格一致性 |
| AVQT-008 | Style Fusion | 评价混合风格 |
| AVQT-009 | Visual Identity | 识别视觉身份特征 |
| AVQT-010 | Expressiveness | 评价表达能力 |
| AVQT-011 | Emotional Impression | 输出描述性体验标签 |
| AVQT-012 | Audience Variation | 保留受众差异 |
| AVQT-013 | Multi-scale Evaluation | 覆盖三个观察尺度 |
| AVQT-014 | Perceptual Path | 评价视觉浏览路径 |
| AVQT-015 | Focal Competition | 识别焦点竞争 |
| AVQT-016 | Visual Monotony | 识别过度单调 |
| AVQT-017 | Over-coherence | 识别过度统一 |
| AVQT-018 | Cross-dimensional Balance | 评价跨维度平衡 |
| AVQT-019 | Artistic Distinctiveness | 比较参考集中的差异 |
| AVQT-020 | Originality Limitation | 不作法律原创性结论 |
| AVQT-021 | Profile Weighting | 权重随 Profile 变化 |
| AVQT-022 | Non-compensable Constraints | 检查不可补偿问题 |
| AVQT-023 | Evidence Traceability | 证据可追踪 |
| AVQT-024 | Confidence Calibration | 置信度表达合理 |
| AVQT-025 | Evaluator Versioning | 版本变化能够识别 |
| AVQT-026 | Snapshot Binding | 结果绑定正确 Snapshot |
| AVQT-027 | Stale Evaluation | 变化后识别过期结果 |
| AVQT-028 | Vision Model Bias | 检查模型评价偏差 |
| AVQT-029 | Expert Agreement | 检查专家评价一致性 |
| AVQT-030 | User Study | 支持目标受众研究 |
| AVQT-031 | Renderer Variation | 区分后端输出差异 |
| AVQT-032 | Output Environment | 控制媒介和显示环境 |
| AVQT-033 | Dynamic Artwork | 支持静态与动态作品 |
| AVQT-034 | Hybrid Evaluation | 融合多种评价来源 |
| AVQT-035 | Evaluation Reproducibility | 支持评价复现 |
| AVQT-036 | Recommendation Safety | 不擅自修改用户作品 |
| AVQT-037 | Finding Classification | Finding 分类准确 |
| AVQT-038 | Artistic Intent Conflict | 正确处理意图冲突 |
| AVQT-039 | Overall Quality Aggregation | 综合结论可解释 |
| AVQT-040 | Evaluation Report | 输出完整评价报告 |

### 16.3 专家评价一致性

专家评价应关注：

- 评价维度定义是否清晰。
- 评价标准是否可理解。
- 不同专家对同一作品的判断差异。
- 不同艺术方向下评价标准是否适用。
- 评价结论是否具有可解释证据。

一致性指标可采用适当的评分者一致性统计方法，但不得要求不同审美观点完全一致。

### 16.4 评价偏差测试

必须关注：

- 风格偏好偏差。
- 文化背景偏差。
- 复杂度偏差。
- 色彩偏好偏差。
- 对称性偏差。
- 训练数据分布偏差。
- 对非主流艺术表达的系统性低估。

---

## 17. 性能与可扩展性

### 17.1 性能原则

艺术评价属于可选分析任务，不得阻塞正常渲染和交互。

### 17.2 计算优化

支持：

- Scene Snapshot 级缓存。
- 视觉特征缓存。
- 跨维度关系缓存。
- 分区域分析。
- 分层评价。
- 增量评价。
- Worker 并行分析。
- 评价任务优先级管理。

### 17.3 缓存身份

缓存 Key 至少包含：

- Snapshot Identity。
- Evaluation Profile Version。
- Evaluator Version。
- Feature Extraction Version。
- Output Version（涉及图像分析时）。
- Evaluation Context。

### 17.4 资源治理

评价任务必须遵守：

- Worker 并发预算。
- 内存预算。
- 图像分析尺寸限制。
- 采样数量限制。
- 任务取消和超时。
- 过期结果丢弃。

---

## 18. 实施阶段

| 阶段 | 实施内容 | 交付物 |
|---|---|---|
| Phase 1 | 评价本体与结果模型 | Artistic Evaluation Domain |
| Phase 2 | 整体协调性与跨维度分析 | Cross-dimensional Evaluator |
| Phase 3 | 艺术意图与风格评价 | Intent and Style Evaluator |
| Phase 4 | 综合评价与证据治理 | Artistic Quality Aggregator |
| Phase 5 | 专家评价与用户研究集成 | Expert Review and User Study Framework |

实施顺序必须优先建立可追踪、可解释的评价基础，再引入复杂视觉模型和主观体验评价。

---

## 19. 禁止事项

1. 禁止将整体艺术质量简化为单一分数。
2. 禁止机械平均所有专项维度。
3. 禁止把对称、统一、简洁或复杂当作普遍审美标准。
4. 禁止将所有视觉冲突视为缺陷。
5. 禁止忽略创作意图。
6. 禁止将视觉模型输出当作艺术事实。
7. 禁止根据单一特征断言作品原创。
8. 禁止将某一受众群体的偏好推广到所有人。
9. 禁止评价系统擅自修改用户锁定的语义参数。
10. 禁止丢弃评价证据、上下文和置信度。
11. 禁止混淆 Renderer 输出差异与艺术表达差异。
12. 禁止将 Proposed 规范描述为已经实现或经过实际验证的功能。

---

## 20. 架构决策记录（ADR）

### ADR-AVQ-001：整体艺术评价独立于六层语义生成体系

决定：艺术评价作为独立分析体系，不直接进入六层语义生成 Pipeline。

### ADR-AVQ-002：艺术意图优先于通用审美模板

决定：评价结果必须考虑 ArtisticIntent 和 Evaluation Profile。

### ADR-AVQ-003：整体评分采用分层评价模型

决定：不采用所有维度的简单算术平均。

### ADR-AVQ-004：跨维度关系作为独立评价对象

决定：单项质量与整体整合质量分别评价。

### ADR-AVQ-005：保留有意冲突和实验性表达

决定：视觉冲突必须结合意图和证据分类。

### ADR-AVQ-006：原创性只提供辅助差异分析

决定：不输出法律意义上的原创性结论。

### ADR-AVQ-007：主观体验必须保留受众上下文

决定：情绪、氛围和感知体验评价必须记录评价上下文。

### ADR-AVQ-008：评价结果不可自动修改作品

决定：评价系统只提供诊断和建议，作品修改由创作流程显式触发。

---

## 21. 验收标准

本规范满足以下条件时，可进入 Implemented 状态：

- [ ] 艺术评价本体模型已建立。
- [ ] 整体协调性维度已定义。
- [ ] 跨维度关系模型已建立。
- [ ] 艺术意图能够进入评价上下文。
- [ ] 统一性与多样性能够分别评价。
- [ ] 视觉冲突能够按意图分类。
- [ ] 风格一致性和风格融合能够分别评价。
- [ ] 艺术表现力具有独立评价维度。
- [ ] 受众和文化上下文能够保留。
- [ ] 原创性评价具备明确边界。
- [ ] 综合评分具有可解释性。
- [ ] 评价结果绑定 Scene Snapshot 和版本。
- [ ] Finding 具有证据和置信度。
- [ ] 评价任务不阻塞正常渲染。
- [ ] 自动评价与人工评价具有明确边界。
- [ ] AVQT-001～040 测试已执行并形成质量证据。

---

## 22. 规范状态与冻结建议

当前状态：**Proposed**

建议冻结以下架构原则：

1. 整体艺术评价独立于语义生成 Pipeline。
2. 艺术意图优先于通用审美模板。
3. 整体协调性与局部专项质量分离评价。
4. 统一性、多样性、对比和张力必须综合考虑。
5. 跨维度关系是艺术质量的重要评价对象。
6. 原创性只能提供辅助差异分析。
7. 主观评价必须保留受众和上下文。
8. 评价结果必须可解释、可追踪、可复现。
9. 评价系统不得擅自修改用户作品。

本规范正式批准后，可将上述原则作为 GAQ-11 后续评价规范的继承约束。

---

## 23. 系列进度

GAQ-11 视觉质量与艺术评价系列：

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价 | 已生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价 | 已生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价 | 本篇完成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价 | 待生成 |
| GAQ-11-09 | 视觉质量综合评分、诊断与优化建议规范 | 待生成 |
| GAQ-11-10 | 视觉质量评价基准集、专家评审与验证规范 | 待生成 |

**当前进度：7/10。**

下一篇：**GAQ-11-08《视觉复杂度、信息密度与审美多样性评价规范》**。