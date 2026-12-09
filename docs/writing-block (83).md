# GAQ-11-01：视觉质量评价本体、维度体系与总体治理规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-01 |
| 文档名称 | 视觉质量评价本体、维度体系与总体治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | 几何生成、图案、空间布局、运动、色彩、材质及整体艺术表现 |
| 上游规范 | GAQ-00、GAQ-02、GAQ-03、GAQ-04、GAQ-06、GAQ-09 |
| 下游规范 | GAQ-11-02 至 GAQ-11-10 |

---

## 1. 目的

本规范建立 Generative Geometric Art Engine 的视觉质量与艺术评价基础体系。

Generative Geometric Art Engine 不应只被视为几何图形生成和渲染工具。它的核心价值还包括：

- 生成具有结构秩序的几何形态。
- 构造具有节奏和规律的图案。
- 组织具有空间美感的构图。
- 生成具有连续性和表现力的运动。
- 构建具有感知一致性的色彩体系。
- 表现具有层次、质感和视觉特征的材质。
- 形成具有整体协调性和艺术表现力的视觉作品。

因此，系统必须建立独立于具体 Renderer 的视觉质量评价体系。

本规范重点解决：

1. 什么是生成式几何艺术中的视觉质量。
2. 如何区分技术正确性与艺术质量。
3. 如何建立统一的视觉评价维度。
4. 如何评价六层语义模型对最终视觉质量的贡献。
5. 如何评价局部质量和整体质量。
6. 如何建立可计算指标与主观审美评价之间的边界。
7. 如何避免单一评分掩盖局部缺陷。
8. 如何评价视觉一致性、复杂度、秩序和多样性。
9. 如何评价不同 Renderer 生成的视觉结果。
10. 如何建立可追踪、可解释、可演进的质量评价体系。

最终目标：

**让视觉质量从主观描述转变为具有明确评价对象、评价维度、评价方法和证据依据的工程治理体系，同时保留艺术审美不可被简单量化的属性。**

## 2. 基本概念

### 2.1 Visual Quality

Visual Quality 指视觉输出在结构、构图、色彩、运动、材质、感知一致性等方面所表现出的综合质量。

它关注视觉结果是否具备：

- 清晰性。
- 完整性。
- 协调性。
- 可辨识性。
- 结构秩序。
- 感知一致性。
- 视觉表现力。

Visual Quality 不等同于技术正确性，也不等同于艺术价值。

### 2.2 Artistic Quality

Artistic Quality 指作品在形式语言、创意表达、审美独特性、视觉张力和艺术表现方面所体现的质量。

它具有更强的语境依赖性和主观评价属性。

### 2.3 Technical Quality

Technical Quality 指视觉结果在技术层面是否正确、稳定、完整和符合执行契约。

包括：

- 几何有效性。
- 坐标计算正确性。
- 渲染正确性。
- 资源完整性。
- 色彩空间处理正确性。
- 生命周期正确性。
- 跨 Renderer 语义一致性。

### 2.4 Perceptual Quality

Perceptual Quality 指视觉结果在人类视觉感知层面表现出的可辨识性、层次、连续性、空间关系和感知舒适度。

它既包含可计算的视觉特征，也包含需要人工观察的感知判断。

### 2.5 Aesthetic Experience

Aesthetic Experience 指观察者在观看作品时产生的整体审美体验。

它受到作品本身、观察者经验、文化语境、观看环境和个人偏好的共同影响。

不能将其完全归结为图像像素或几何参数。

## 3. 评价对象本体

### 3.1 评价对象层次

视觉评价必须明确评价对象。

定义五级评价对象：

| 层级 | 评价对象 | 说明 |
|---|---|---|
| L0 | Semantic Element | 单个语义元素 |
| L1 | Visual Component | 局部视觉组件 |
| L2 | Scene Composition | 场景构图 |
| L3 | Rendered Artwork | 完整视觉作品 |
| L4 | Artwork Collection | 多作品集合 |

### 3.2 L0：Semantic Element

评价单个语义元素，例如：

- Circle。
- Polygon。
- Path。
- Spiral。
- Repeated Pattern Element。
- Color Palette Entry。
- Material Definition。
- Motion Segment。

主要评价：

- 参数有效性。
- 几何合理性。
- 结构完整性。
- 视觉可辨识性。
- 语义正确性。

### 3.3 L1：Visual Component

评价局部组合，例如：

- 一个图案区域。
- 一组几何形态。
- 一组重复排列的元素。
- 一个色彩区域。
- 一个运动片段。
- 一个材质组合。

重点评价：

- 局部构图。
- 元素关系。
- 密度分布。
- 局部节奏。
- 色彩关系。
- 层次结构。

### 3.4 L2：Scene Composition

评价 Scene 中多个组件的整体组织。

重点评价：

- 空间平衡。
- 视觉重心。
- 构图关系。
- 视觉层次。
- 复杂度分布。
- 空间留白。
- 视觉连续性。

### 3.5 L3：Rendered Artwork

评价最终渲染的完整作品。

包括：

- 技术正确性。
- 整体视觉质量。
- 感知质量。
- 艺术表现力。
- 作品完整性。

### 3.6 L4：Artwork Collection

评价多个作品构成的集合。

重点评价：

- 风格一致性。
- 作品差异性。
- 生成多样性。
- 系列化表达。
- 作品间视觉关系。
- 生成结果的分布质量。

### 3.7 评价对象与 Scene Model 的关系

评价体系应能够引用：

- Scene ID。
- Snapshot ID。
- Node ID。
- Component ID。
- Renderer ID。
- Frame ID。
- Configuration Version。
- Evaluation Context。

评价结果必须能够追溯到具体 Scene Snapshot 和渲染环境。

不得将某次渲染的评价结果直接归属于所有后续版本的 Scene。

## 4. 视觉质量评价本体

### 4.1 总体评价结构

定义四个一级质量域：

| 一级质量域 | 英文名称 | 评价目标 |
|---|---|---|
| 技术质量 | Technical Quality | 输出是否正确、稳定、完整 |
| 视觉质量 | Visual Quality | 视觉结构和表现是否协调 |
| 感知质量 | Perceptual Quality | 人类视觉感知是否清晰、舒适、有层次 |
| 艺术质量 | Artistic Quality | 作品是否具有表现力、独特性和审美价值 |

四个质量域彼此关联，但不能互相替代。

### 4.2 技术质量

包括：

1. 几何正确性。
2. 语义执行正确性。
3. 渲染正确性。
4. 色彩处理正确性。
5. 材质执行正确性。
6. 输出完整性。
7. 确定性与稳定性。
8. 跨 Renderer 语义一致性。

技术质量属于可验证性较强的评价领域。

### 4.3 视觉质量

包括：

1. 几何形式质量。
2. 图案结构质量。
3. 空间构图质量。
4. 视觉层次质量。
5. 色彩协调质量。
6. 材质表现质量。
7. 运动表现质量。
8. 整体视觉一致性。

### 4.4 感知质量

包括：

1. 视觉清晰性。
2. 视觉可辨识性。
3. 视觉平衡感。
4. 感知连续性。
5. 视觉密度感。
6. 视觉节奏感。
7. 视觉舒适度。
8. 视觉注意力引导。

### 4.5 艺术质量

包括：

1. 创意表达。
2. 形式独特性。
3. 艺术表现力。
4. 风格完整性。
5. 视觉张力。
6. 情绪表达。
7. 审美丰富性。
8. 艺术探索价值。

艺术质量不能仅通过图像统计指标决定。

## 5. 六层语义质量映射

GAQ-02 定义了 Geometry、Pattern、Layout、Motion、Color、Material 六层语义体系。

GAQ-11 必须建立六层语义结果与视觉质量之间的评价映射。

### 5.1 Geometry Quality

评价几何形态本身：

- 几何完整性。
- 形状合理性。
- 曲线平滑性。
- 轮廓质量。
- 形态比例。
- 几何复杂度。
- 形态辨识度。
- 退化和异常形态控制。

几何复杂并不自动意味着几何质量高。

### 5.2 Pattern Quality

评价图案结构：

- 重复规律。
- 元素间距。
- 分布均匀性。
- 对称性。
- 变异程度。
- 图案密度。
- 局部规律与整体规律。
- 视觉节奏。

图案完全规则并不一定优于具有适度变化的图案。

### 5.3 Layout Quality

评价空间组织：

- 构图平衡。
- 视觉重心。
- 空间利用率。
- 留白质量。
- 元素分布。
- 层次组织。
- 对齐关系。
- 空间张力。

布局质量必须考虑画布尺寸、作品主题和设计意图。

### 5.4 Motion Quality

评价运动表现：

- 运动连续性。
- 时间节奏。
- 速度变化。
- 加速度变化。
- 运动轨迹质量。
- 时间一致性。
- 循环衔接。
- 运动与视觉结构的协调性。

运动质量不能只通过帧率或帧间像素差异衡量。

### 5.5 Color Quality

评价色彩表现：

- 色彩协调性。
- 明度层次。
- 色相关系。
- 饱和度关系。
- 色彩对比。
- 色彩分布。
- 色彩一致性。
- 色彩与主题的适配性。

必须区分颜色计算正确性与色彩审美质量。

### 5.6 Material Quality

评价材质表现：

- 材质层次。
- 填充质量。
- 描边质量。
- 阴影关系。
- 纹理表现。
- 透明度关系。
- 混合效果。
- 材质与几何形态的适配性。

材质效果复杂不意味着材质质量更高。

## 6. 视觉质量评价维度体系

### 6.1 一级评价维度

建立以下一级维度：

| 编号 | 维度 | 英文名称 | 评价对象 |
|---|---|---|---|
| VQ-01 | 几何形式 | Geometric Form | 形态和轮廓 |
| VQ-02 | 图案结构 | Pattern Structure | 重复、规律和变异 |
| VQ-03 | 空间构图 | Spatial Composition | 位置、比例和空间组织 |
| VQ-04 | 视觉层次 | Visual Hierarchy | 重要性和层级关系 |
| VQ-05 | 色彩表现 | Color Expression | 色彩关系和分布 |
| VQ-06 | 材质表现 | Material Expression | 纹理、透明度和表面效果 |
| VQ-07 | 运动表现 | Motion Expression | 时间变化和运动节奏 |
| VQ-08 | 整体协调 | Global Coherence | 整体视觉一致性 |
| VQ-09 | 感知体验 | Perceptual Experience | 清晰度、舒适度和注意力 |
| VQ-10 | 艺术表现 | Artistic Expression | 创意、独特性和表现力 |

### 6.2 维度关系

这些维度不是完全独立的。

例如：

- 几何形式影响图案结构。
- 图案结构影响空间构图。
- 空间构图影响视觉层次。
- 色彩和材质共同影响感知层次。
- 运动影响动态构图。
- 整体协调受到全部局部维度影响。
- 艺术表现可能有意打破局部协调原则。

因此，评价体系必须允许维度间存在依赖关系和合理冲突。

### 6.3 维度与评价对象的适用性

不是每个维度都适用于所有对象。

例如：

- 静态作品不必评价运动质量。
- 纯几何数据不必评价艺术表现力。
- 单个颜色值不必评价整体构图。
- Artwork Collection 需要额外评价作品多样性。

不适用的维度必须标记为 Not Applicable，而不是记为零分。

## 7. 评价方法分类

### 7.1 Objective Evaluation

客观评价主要依据明确规则和可重复计算的指标。

适用：

- 几何边界。
- 元素数量。
- 空间重叠。
- 坐标分布。
- 色彩数值。
- 帧间时间间隔。
- 输出完整性。
- 资源状态。

客观指标必须明确输入、计算方式、单位、边界和误差。

### 7.2 Perceptual Evaluation

感知评价通过视觉特征和感知模型判断视觉结果。

适用：

- 视觉显著性。
- 局部对比。
- 视觉密度。
- 结构相似性。
- 感知色差。
- 轮廓连续性。
- 视觉复杂度。

感知模型可能与真实观察者判断存在差异，必须保留模型适用范围。

### 7.3 Expert Evaluation

专家评价由具备相关视觉设计、艺术设计或视觉计算经验的评价者完成。

适用：

- 构图质量。
- 视觉层次。
- 风格完整性。
- 艺术表现。
- 视觉张力。
- 设计意图实现程度。

### 7.4 User Evaluation

用户评价反映真实使用者的体验和偏好。

适用：

- 主观吸引力。
- 风格偏好。
- 作品满意度。
- 使用场景适配性。
- 作品辨识度。
- 长期视觉体验。

用户评价必须记录评价语境和样本特征，不能直接推广为普遍审美规律。

### 7.5 Hybrid Evaluation

Hybrid Evaluation 将客观指标、感知指标和人工评价组合使用。

适合评价完整作品和艺术生成结果。

但组合时必须保留各类证据，不允许只输出一个没有解释的总分。

## 8. 评价指标的证据等级

### 8.1 Evidence Class

定义五种证据类型：

| 类型 | 名称 | 说明 |
|---|---|---|
| E0 | Contract Evidence | 契约和规则验证 |
| E1 | Numerical Evidence | 数值计算结果 |
| E2 | Image Evidence | 图像分析结果 |
| E3 | Perceptual Evidence | 感知模型评价 |
| E4 | Human Evidence | 人工评价结果 |

### 8.2 证据边界

例如：

| 评价问题 | 主要证据 |
|---|---|
| 多边形是否闭合 | E0/E1 |
| 图案分布是否均匀 | E1/E2 |
| 视觉焦点是否清晰 | E2/E3/E4 |
| 色差是否超过阈值 | E1/E2 |
| 色彩是否具有审美吸引力 | E3/E4 |
| 构图是否符合设计意图 | E4 |
| 作品是否具有原创表现 | E4，结合创作语境 |

### 8.3 证据可信度

每项评价必须能够说明：

- 使用了什么数据。
- 使用了什么算法或方法。
- 使用了什么评价环境。
- 是否存在已知偏差。
- 是否需要人工复核。

不得将算法输出包装成未经限定的客观审美事实。

## 9. 评价结果模型

### 9.1 Evaluation Result

统一评价结果应包括：

- Evaluation ID。
- Evaluation Target。
- Evaluation Context。
- Evaluation Dimensions。
- Metrics。
- Evidence。
- Findings。
- Warnings。
- Limitations。
- Overall Assessment。

### 9.2 评价状态

定义：

| 状态 | 含义 |
|---|---|
| Passed | 满足明确的质量要求 |
| Failed | 未满足明确的质量要求 |
| Warning | 存在风险或质量不足 |
| Inconclusive | 证据不足，无法判断 |
| Not Applicable | 不适用 |
| Pending Review | 等待人工评价 |

艺术质量不得因为缺少自动化评分而默认 Passed。

### 9.3 评价结果示例

```ts
interface VisualQualityEvaluation {
  evaluationId: string;

  target: {
    type:
      | "semantic-element"
      | "visual-component"
      | "scene"
      | "artwork"
      | "artwork-collection";

    targetId: string;
    sceneSnapshotId?: string;
  };

  context: {
    rendererId?: string;
    viewport?: {
      width: number;
      height: number;
    };
    devicePixelRatio?: number;
    colorProfile?: string;
    evaluationVersion: string;
  };

  dimensions: VisualQualityDimensionResult[];

  evidence: QualityEvidence[];

  findings: QualityFinding[];

  overallAssessment?: {
    status:
      | "passed"
      | "failed"
      | "warning"
      | "inconclusive"
      | "pending-review";

    summary: string;
  };
}
```

以上为评价领域模型建议，不代表已经形成正式公共 TypeScript API。

## 10. 综合评分治理

### 10.1 不设唯一审美分数

系统可以提供综合评分，但不得把它作为唯一质量依据。

原因：

1. 不同艺术类型具有不同评价目标。
2. 不同风格对秩序、复杂度和对称性的偏好不同。
3. 部分艺术表现力来自有意的非对称和不规则。
4. 不同观察者的审美偏好存在差异。
5. 自动化指标无法覆盖全部艺术意图。

### 10.2 评分模型

建议将评分分为：

- Technical Score。
- Visual Score。
- Perceptual Score。
- Artistic Assessment。

其中 Technical Score 可以采用较强的规则化计算；Visual 和 Perceptual Score 需要结合具体评价模型；Artistic Assessment 应保留人工评价和语境信息。

### 10.3 权重治理

如果采用加权评分：

\[
S=\sum_{i=1}^{n}w_i s_i
\]

必须明确：

- 权重适用的作品类型。
- 维度适用性。
- 数据归一化方法。
- 缺失指标处理。
- 评价模型版本。
- 权重调整记录。

不得将某一套固定权重应用于所有艺术作品。

### 10.4 维度冲突

综合评分必须能够揭示维度间冲突。

例如：

- 高对称性但低独特性。
- 高复杂度但低可读性。
- 高色彩对比但低协调性。
- 高运动活跃度但低观看舒适度。
- 高视觉密度但低空间呼吸感。

不能仅依赖总分掩盖这些问题。

## 11. 视觉质量等级

### 11.1 等级模型

建议建立五级质量描述：

| 等级 | 名称 | 说明 |
|---|---|---|
| Q0 | Invalid | 输出无效或无法评价 |
| Q1 | Basic | 满足基础结构要求 |
| Q2 | Functional | 具备完整、可辨识的视觉表现 |
| Q3 | Refined | 具有较好的构图、协调性和细节表现 |
| Q4 | Exceptional | 在明确评价语境下表现出突出的视觉或艺术品质 |

### 11.2 等级使用原则

质量等级不是普遍审美排名。

Q4 必须具有明确评价依据，不能仅由算法分数自动认定。

### 11.3 技术门槛

Q0 和部分 Q1 可以通过明确的技术规则判定。

Q2～Q4 通常需要结合感知分析或人工评价。

### 11.4 等级独立性

技术质量等级与艺术质量等级应分开记录。

例如，一个作品可以：

- 技术质量优秀。
- 视觉协调性一般。
- 艺术独特性突出。

不得强行将它们合并成单一等级。

## 12. 评价语境与作品类型

### 12.1 Evaluation Context

评价必须明确作品的预期类型和目标。

建议包括：

- Abstract Geometry。
- Generative Pattern。
- Geometric Composition。
- Parametric Artwork。
- Motion Artwork。
- Color Study。
- Material Study。
- Interactive Artwork。
- Experimental Artwork。

### 12.2 Design Intent

如果生成过程具有明确设计意图，必须尽可能记录：

- 作品主题。
- 预期风格。
- 构图目标。
- 主要视觉元素。
- 色彩目标。
- 运动目标。
- 允许的变化范围。

评价时必须考虑设计意图。

例如：

不对称并不必然意味着构图失衡；高密度并不必然意味着空间组织失败；随机性也不必然意味着缺乏秩序。

### 12.3 Style Profile

可以引入 Style Profile 描述风格特征：

- Minimal。
- Geometric。
- Organic。
- Symmetric。
- Asymmetric。
- Rhythmic。
- Dense。
- Sparse。
- Structured。
- Experimental。

Style Profile 是评价语境，不是统一审美标准。

## 13. 评价体系与 Renderer 的关系

### 13.1 Renderer Independence

视觉质量评价模型必须与 Canvas2D、WebGL 和 WebGPU 的具体实现解耦。

### 13.2 Evaluation Input

评价可以使用：

- Scene Snapshot。
- Semantic Layer Output。
- Rendered Image。
- Rendered Frame Sequence。
- Renderer Diagnostics。
- Color Profile。
- Output Descriptor。

### 13.3 Semantic Evaluation 与 Pixel Evaluation

必须区分：

**Semantic Evaluation**

评价几何、图案、布局、运动、颜色和材质的语义结果。

**Rendered Output Evaluation**

评价最终像素输出、色彩表现、边缘、层次和视觉结果。

两个层面互为补充。

### 13.4 Cross-renderer

不同 Renderer 的像素输出可能存在合理差异。

评价时必须区分：

- 语义不一致。
- 视觉差异。
- 栅格化差异。
- 色彩管理差异。
- 环境差异。

不能因为像素不完全一致就直接认定艺术质量不同。

## 14. 评价治理架构

### 14.1 子系统划分

建议建立：

| 子系统 | 职责 |
|---|---|
| Evaluation Model | 评价本体和领域模型 |
| Evaluation Context | 评价环境和语境 |
| Metric Registry | 指标注册和版本治理 |
| Evaluation Engine | 评价任务执行 |
| Evidence Manager | 证据管理 |
| Scoring Engine | 评分和等级计算 |
| Human Review | 人工审查 |
| Report Generator | 评价报告 |
| Quality Profile | 评价配置管理 |
| Benchmark Registry | 基准作品和数据集管理 |

### 14.2 分层架构

```text
Visual Quality Evaluation
    |
    +-- Evaluation Model
    |
    +-- Evaluation Context
    |
    +-- Metric Registry
    |
    +-- Evaluation Engine
    |      |
    |      +-- Technical Metrics
    |      +-- Geometric Metrics
    |      +-- Spatial Metrics
    |      +-- Color Metrics
    |      +-- Motion Metrics
    |      +-- Material Metrics
    |
    +-- Evidence Manager
    |
    +-- Scoring Engine
    |
    +-- Human Review
    |
    +-- Report Generator
```

### 14.3 与 Core Runtime 的边界

评价体系不应成为 Runtime 的强制同步执行阶段。

原因：

- 部分评价计算成本较高。
- 图像感知分析可能需要独立计算资源。
- 人工评价不属于 Runtime 执行。
- 评价过程不应阻塞正常渲染。

评价体系可以消费 Runtime 和 Scene 的结果，但不应反向修改 Scene 或 Runtime 状态。

### 14.4 与 Adaptive Quality 的边界

GAQ-06 的 Adaptive Quality 负责在允许范围内调整质量参数。

GAQ-11 负责评价视觉质量。

两者之间允许建立反馈关系，但必须遵循：

- 评价结果不能直接覆盖用户语义配置。
- 艺术评价不能自动决定所有降级行为。
- 质量调整必须具有明确策略。
- 用户锁定参数不得被评价引擎擅自修改。

## 15. 质量评价的确定性与版本治理

### 15.1 Evaluation Version

每次评价必须记录：

- Evaluation Schema Version。
- Metric Version。
- Scoring Model Version。
- Fixture Version。
- Renderer Version。
- Environment Version。

### 15.2 Determinism

对于确定性数值指标，同一输入和同一评价配置应尽可能产生相同结果。

对于依赖模型推断或人工判断的评价，应记录模型、提示配置或评价流程版本。

### 15.3 Evaluation Reproducibility

评价报告应能够重现：

- 输入 Scene Snapshot。
- 输出图像或帧序列。
- 指标计算过程。
- 评价配置。
- 环境信息。
- 人工审查记录。

### 15.4 Historical Comparison

评价模型发生变化时，不能将新旧分数直接视为完全可比。

必须记录模型版本，并在必要时对历史基准重新计算。

## 16. 质量治理与禁止事项

### 16.1 治理要求

1. 评价维度必须具有明确语义。
2. 指标必须具有定义和计算边界。
3. 每个结果必须具有评价语境。
4. 评价必须保留证据。
5. 自动评价和人工评价必须区分。
6. 不适用维度不得默认计零。
7. 评分模型必须版本化。
8. 评价结果不能直接修改原始作品。
9. 不同 Renderer 的输出差异必须分类处理。
10. 艺术评价必须保留设计意图和观察者语境。

### 16.2 禁止事项

- 禁止用单一分数定义全部艺术质量。
- 禁止将对称性作为所有作品的必要条件。
- 禁止将规则性等同于美感。
- 禁止将复杂度等同于艺术表现力。
- 禁止将像素相似度等同于审美相似度。
- 禁止将自动化感知指标称为绝对审美事实。
- 禁止忽略作品类型和设计意图。
- 禁止混淆技术正确性与艺术质量。
- 禁止将不适用维度记为零分。
- 禁止在没有证据的情况下宣称作品达到最高质量等级。

## 17. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| VQG-001 | 建立视觉质量评价本体 | P0 |
| VQG-002 | 区分 Technical、Visual、Perceptual、Artistic Quality | P0 |
| VQG-003 | 建立五级评价对象 | P0 |
| VQG-004 | 支持 Semantic Element 评价 | P1 |
| VQG-005 | 支持 Visual Component 评价 | P1 |
| VQG-006 | 支持 Scene Composition 评价 | P0 |
| VQG-007 | 支持完整 Artwork 评价 | P0 |
| VQG-008 | 支持 Artwork Collection 评价 | P1 |
| VQG-009 | 建立六层语义质量映射 | P0 |
| VQG-010 | 建立十个一级视觉评价维度 | P0 |
| VQG-011 | 定义维度间依赖关系 | P1 |
| VQG-012 | 支持维度不适用状态 | P0 |
| VQG-013 | 区分客观、感知、专家和用户评价 | P0 |
| VQG-014 | 建立混合评价模型 | P0 |
| VQG-015 | 建立五级证据分类 | P0 |
| VQG-016 | 评价结果关联具体 Scene Snapshot | P0 |
| VQG-017 | 评价结果具有可追溯身份 | P0 |
| VQG-018 | 建立统一 Evaluation Result 模型 | P0 |
| VQG-019 | 建立评价状态体系 | P0 |
| VQG-020 | 综合评分保留维度明细 | P0 |
| VQG-021 | 支持维度冲突分析 | P1 |
| VQG-022 | 建立五级视觉质量描述 | P1 |
| VQG-023 | 区分技术等级和艺术等级 | P0 |
| VQG-024 | 评价模型支持 Design Intent | P0 |
| VQG-025 | 支持 Style Profile | P1 |
| VQG-026 | 评价体系与 Renderer 解耦 | P0 |
| VQG-027 | 区分语义评价和像素评价 | P0 |
| VQG-028 | 支持跨 Renderer 结果比较 | P1 |
| VQG-029 | 评价不阻塞 Runtime 正常执行 | P0 |
| VQG-030 | 评价与 Adaptive Quality 边界明确 | P0 |
| VQG-031 | 指标和评分模型具有版本 | P0 |
| VQG-032 | 支持评价复现 | P0 |
| VQG-033 | 支持历史评价比较 | P1 |
| VQG-034 | 自动评价与人工评价明确区分 | P0 |
| VQG-035 | 禁止单一评分代替完整评价 | P0 |

## 18. 分阶段实施计划

### Phase 1：评价本体

交付：

- Visual Quality 定义。
- Technical/Visual/Perceptual/Artistic 四域。
- 五级评价对象。
- 六层语义映射。
- 十个一级评价维度。

### Phase 2：评价领域模型

交付：

- Evaluation Target。
- Evaluation Context。
- Evaluation Result。
- Evaluation Evidence。
- Quality Finding。
- Evaluation Status。

### Phase 3：评价方法体系

交付：

- Objective Evaluation。
- Perceptual Evaluation。
- Expert Evaluation。
- User Evaluation。
- Hybrid Evaluation。

### Phase 4：评分与治理

交付：

- Quality Profile。
- Scoring Model。
- Quality Level。
- Dimension Conflict。
- Evaluation Versioning。

### Phase 5：工程集成

交付：

- Scene Snapshot Integration。
- Renderer Output Integration。
- Evaluation Engine。
- Evidence Manager。
- Report Generator。
- Benchmark Registry。

## 19. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-VQG-001 | 质量评价本体 | 四域评价模型 |
| ADR-VQG-002 | 评价对象 | 五级评价对象 |
| ADR-VQG-003 | 评价维度 | 十个一级维度 |
| ADR-VQG-004 | 评价方法 | 客观、感知、专家、用户、混合评价 |
| ADR-VQG-005 | 评分模型 | 多维评分，不设唯一审美分数 |
| ADR-VQG-006 | 评价边界 | 与 Runtime 和 Renderer 解耦 |
| ADR-VQG-007 | 评价证据 | 建立分级证据体系 |
| ADR-VQG-008 | 评价版本 | 指标、模型和环境版本化 |

## 20. 规范冻结建议

建议将以下原则作为 GAQ-11 的总体基线：

1. 视觉质量由技术、视觉、感知和艺术四个质量域组成。
2. 评价对象分为语义元素、视觉组件、场景构图、完整作品和作品集合五级。
3. 六层语义体系是评价体系的重要基础，但不是全部评价对象。
4. 评价体系采用十个一级视觉评价维度。
5. 客观指标、感知模型、专家评价和用户评价必须明确区分。
6. 综合评分不能代替评价维度和证据。
7. 评价必须考虑作品类型、设计意图和风格语境。
8. 评价体系与 Runtime、Renderer 和 Adaptive Quality 保持职责分离。
9. 所有评价结果必须具有版本和可追溯证据。
10. 艺术审美不能被单一自动化指标完全替代。

**当前规范状态：V1.0 / Proposed。**

本规范定义视觉质量评价的基础本体和总体治理架构，不代表评价算法、评分模型或人工评价体系已经实现或经过实验验证。

---

## 21. GAQ-11 后续规范规划

| 编号 | 文档名称 | 核心内容 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理规范 | 评价本体与治理基线 |
| GAQ-11-02 | 几何形式与图案结构质量评价规范 | Geometry、Pattern 质量 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价规范 | Layout、Composition |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价规范 | Color、Color Harmony |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价规范 | Material、Texture |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价规范 | Motion、Temporal Quality |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价规范 | Global Coherence、Artistic Quality |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价规范 | Complexity、Diversity |
| GAQ-11-09 | 自动化视觉评价算法、指标与评分模型规范 | Metrics、Scoring、Evaluation Engine |
| GAQ-11-10 | 专家评价、用户评价与视觉质量基准体系规范 | Human Evaluation、Benchmark |

**本篇完成 GAQ-11-01。下一篇：GAQ-11-02《几何形式与图案结构质量评价规范》。**