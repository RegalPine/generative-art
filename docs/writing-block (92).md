# GAQ-11-10：视觉质量评价基准集、专家评审与验证规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-10 |
| 规范名称 | 视觉质量评价基准集、专家评审与验证规范 |
| 所属产品 | Generative Geometric Art Engine |
| 所属系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Benchmark / Expert Review / Evaluation Validation |
| 前置规范 | GAQ-11-01 ～ GAQ-11-09 |

---

## 1. 目的与范围

### 1.1 目的

建立视觉质量评价体系的基准数据、专家评审、受众评价和验证机制，使 GAQ-11 系列定义的评价维度、指标、评分模型、诊断方法和优化建议能够通过可追溯的证据进行验证。

本规范重点解决：

1. 如何建立覆盖不同几何艺术作品的评价基准集？
2. 如何保证基准作品具有足够的类型和风格覆盖度？
3. 如何建立专家评审流程和评价标准？
4. 如何衡量不同评审者之间的一致性？
5. 如何识别评价指标与人类感知之间的偏差？
6. 如何验证综合评分模型的有效性？
7. 如何验证自动评价模型的稳定性、公平性和泛化能力？
8. 如何持续维护基准数据和参考答案？
9. 如何验证优化建议是否真正改善作品质量？
10. 如何防止基准集过拟合和评价指标被错误优化？

### 1.2 适用范围

本规范覆盖：

- Benchmark Dataset。
- Benchmark Scene。
- Reference Rendering。
- Evaluation Profile。
- Expert Review。
- Audience Study。
- Pairwise Preference。
- Rating Scale。
- Inter-rater Reliability。
- Ground Truth 与 Reference Consensus。
- Evaluation Model Validation。
- Score Calibration。
- Robustness Validation。
- Bias Analysis。
- Cross-renderer Validation。
- Temporal Evaluation Benchmark。
- Recommendation Validation。
- Benchmark Versioning。
- Quality Evidence。

### 1.3 非目标

本规范不负责：

- 定义新的几何生成算法。
- 规定唯一正确的艺术风格。
- 建立跨所有艺术门类的统一审美真值。
- 将专家评价结果直接等同于客观真理。
- 仅以专家投票决定所有评价标准。
- 仅以自动指标代替专家评审。
- 保证基准集覆盖所有未来艺术创作形式。

---

## 2. 基准验证总体原则

### 2.1 多来源验证

评价体系应综合使用：

- Rule-based Validation。
- Metric-based Validation。
- Expert Review。
- Audience Study。
- Pairwise Preference。
- Controlled Experiment。
- Cross-renderer Comparison。
- Temporal Perception Study。

不同方法回答不同问题，不应将它们简单合并成一个未经解释的准确率。

### 2.2 评价目标与评价方法分离

必须区分：

- 被评价的作品质量。
- 专家对作品的判断。
- 普通受众的感知偏好。
- 自动评价器的输出。
- 评价模型与人类判断的一致程度。

这些对象之间存在关联，但不具有天然等价关系。

### 2.3 基准集不等于审美真值

Benchmark 记录的是特定评价目标、作品范围、受众和上下文下的参考证据。

同一作品可能存在不同且合理的评价。

因此，基准数据应允许：

- 多个专家评分。
- 不同受众群体的评分。
- 评分分布。
- 评价理由。
- 评价分歧。
- 不确定性。
- 上下文依赖。

### 2.4 可复现原则

每项基准评价必须能够追溯：

- Benchmark Version。
- Scene Snapshot。
- Render Output。
- Evaluation Profile。
- Evaluator Version。
- Reviewer Identity（使用匿名标识）。
- Evaluation Protocol。
- Environment。
- Evaluation Timestamp。
- Evidence。

---

## 3. 基准集总体架构

### 3.1 Benchmark Architecture

```text
Visual Quality Benchmark System
│
├── Benchmark Governance
│   ├── Dataset Registry
│   ├── Version Management
│   ├── License Management
│   └── Quality Control
│
├── Benchmark Dataset
│   ├── Scene Fixtures
│   ├── Rendered Images
│   ├── Animation Sequences
│   ├── Evaluation Profiles
│   └── Metadata
│
├── Reference Evaluation
│   ├── Expert Reviews
│   ├── Audience Reviews
│   ├── Pairwise Preferences
│   └── Consensus Records
│
├── Evaluation Validation
│   ├── Metric Validation
│   ├── Score Calibration
│   ├── Reliability Analysis
│   ├── Robustness Testing
│   └── Bias Analysis
│
├── Recommendation Validation
│   ├── Proposed Changes
│   ├── Candidate Snapshots
│   ├── Before/After Evaluation
│   └── Human Acceptance
│
└── Benchmark Reporting
    ├── Evaluation Reports
    ├── Validation Reports
    ├── Regression Reports
    └── Release Quality Evidence
```

### 3.2 核心组件

| 组件 | 职责 |
|---|---|
| Benchmark Registry | 基准集注册和查询 |
| Dataset Manager | 数据集管理 |
| Fixture Manager | 场景和渲染样本管理 |
| Reference Renderer | 生成参考输出 |
| Evaluation Profile Registry | 评价配置管理 |
| Review Platform | 专家与受众评审 |
| Reviewer Manager | 评审者资格和匿名身份管理 |
| Consensus Analyzer | 参考评价整合 |
| Reliability Analyzer | 评审一致性分析 |
| Calibration Engine | 评分校准 |
| Validation Runner | 自动验证执行 |
| Benchmark Reporter | 生成验证报告 |

---

## 4. Benchmark Dataset 领域模型

### 4.1 Benchmark Dataset

基准数据集是具有明确用途、范围、版本和质量约束的评价样本集合。

```ts
interface BenchmarkDataset {
  datasetId: string;

  name: string;
  description: string;

  version: string;

  scope: BenchmarkScope;

  fixtures: BenchmarkFixtureReference[];

  evaluationProfiles: string[];

  license: string;

  provenance: DatasetProvenance;

  status:
    | "draft"
    | "review"
    | "approved"
    | "released"
    | "deprecated";

  createdAt: string;
  updatedAt: string;
}
```

### 4.2 Benchmark Fixture

```ts
interface BenchmarkFixture {
  fixtureId: string;

  datasetId: string;
  version: string;

  sceneSnapshotId?: string;

  sourceType:
    | "native-scene"
    | "rendered-image"
    | "animation"
    | "external-reference";

  artworkCategory: string;

  styleProfile?: string;

  artisticIntent?: string;

  evaluationProfileId: string;

  outputReferences: BenchmarkOutputReference[];

  metadata: Record<string, unknown>;

  expectedEvaluationDimensions: string[];

  provenance: DatasetProvenance;
}
```

### 4.3 Benchmark Output

```ts
interface BenchmarkOutputReference {
  outputId: string;

  mediaType:
    | "image"
    | "animation"
    | "scene"
    | "metadata";

  uri: string;

  contentHash: string;

  width?: number;
  height?: number;

  frameRate?: number;
  duration?: number;

  colorProfile?: string;

  rendererProfile?: string;
}
```

### 4.4 数据来源

基准数据可以来自：

1. 引擎生成的标准场景。
2. 人工设计的受控样本。
3. 专家创作或审定的作品。
4. 用户授权提供的作品。
5. 合法授权的外部参考作品。
6. 专门用于边界和异常测试的合成样本。

所有外部数据必须记录来源、许可、使用范围和必要的署名要求。

### 4.5 数据治理

必须记录：

- 来源。
- 创作者或来源主体（在许可范围内）。
- 使用授权。
- 采集时间。
- 修改历史。
- 处理流程。
- 版本。
- 内容哈希。
- 删除和撤回状态。

不得将来源不明的网络图片直接纳入正式基准集。

---

## 5. 基准样本覆盖体系

### 5.1 作品类型覆盖

基准集应覆盖不同生成艺术类型：

| 类型 | 代表内容 |
|---|---|
| Geometric Minimalism | 极简几何 |
| Repetitive Patterns | 重复图案 |
| Parametric Composition | 参数化构图 |
| Organic Geometry | 有机几何 |
| Symmetric Art | 对称艺术 |
| Asymmetric Composition | 非对称构图 |
| Generative Typography | 生成式文字图形 |
| Layered Composition | 多层构图 |
| Abstract Color Fields | 抽象色彩场 |
| Textural Geometry | 纹理几何 |
| Motion Graphics | 动态图形 |
| Particle Systems | 粒子系统 |
| Generative Ornament | 生成式装饰图案 |
| Experimental Art | 实验性艺术 |

### 5.2 质量等级覆盖

每类作品应包含不同质量水平的样本：

- Clearly Defective。
- Weak。
- Acceptable。
- Good。
- Excellent。
- Intentional Experimental。

最后一类特别重要：具有意图的实验性表达不能自动归入低质量样本。

### 5.3 质量边界样本

基准集应包含具有争议或边界特征的作品，例如：

- 高复杂度但低可读性。
- 高对称性但缺乏表达张力。
- 低复杂度但构图完整。
- 高色彩对比但整体协调。
- 有意不协调的色彩关系。
- 极简但具有强烈视觉辨识度。
- 动态变化丰富但运动不稳定。
- 运动平滑但缺乏节奏变化。
- 风格融合但并非风格冲突。
- 视觉密度高但信息层次清晰。

### 5.4 维度覆盖矩阵

基准集必须维护：

| 评价维度 | 基准覆盖要求 |
|---|---|
| Geometry | 形态、轮廓、拓扑、尺度 |
| Pattern | 重复、密度、对称、随机 |
| Composition | 平衡、层次、负空间、焦点 |
| Color | 明度、色相、色度、色彩关系 |
| Material | 纹理、透明度、阴影、表面表现 |
| Motion | 连续性、节奏、轨迹、循环 |
| Harmony | 协调性、统一性、张力、整合 |
| Artistic Expression | 意图、辨识度、表达 |
| Complexity | 复杂度、密度、多样性 |

### 5.5 覆盖度报告

每个 Dataset Release 必须附带：

- 样本数量。
- 类型分布。
- 风格分布。
- 评价维度覆盖。
- 质量等级分布。
- 边界样本数量。
- 静态与动态样本比例。
- 来源和许可分布。

不得只以样本总量代表基准集质量。

---

## 6. 基准样本标准化

### 6.1 Scene 标准化

对于原生 Scene 样本，必须记录：

- Scene Snapshot Identity。
- Scene Schema Version。
- Layer Configuration。
- Seed。
- Generation Configuration。
- Asset Dependencies。
- Scene Bounds。
- Viewport。
- Time Configuration。

### 6.2 Render 标准化

必须记录：

- Renderer。
- Renderer Version。
- Browser Environment。
- Device Profile。
- Output Dimensions。
- DPR。
- Color Space。
- Alpha Mode。
- Anti-aliasing。
- Capture Method。
- Render Completion State。

### 6.3 动态作品标准化

动态基准必须记录：

- Animation Duration。
- Frame Rate。
- Sampling Strategy。
- Animation Time。
- Loop Type。
- Start State。
- End State。
- Frame Sequence Hash。

### 6.4 标准化边界

标准化的目标是保证样本可比较，不是抹平作品本身的艺术差异。

例如：

- 不得为了统一比较而改变原始构图比例。
- 不得擅自改变作品色彩。
- 不得删除有意保留的透明区域。
- 不得改变动态作品的播放速度。
- 不得使用有损转换破坏关键纹理细节。

必要的标准化副本必须与原始作品分别保存。

---

## 7. 专家评审体系

### 7.1 Reviewer Profile

```ts
interface ReviewerProfile {
  reviewerId: string;

  expertiseAreas: string[];

  experienceLevel:
    | "professional"
    | "advanced"
    | "intermediate"
    | "general-audience";

  evaluationQualifications: string[];

  conflictOfInterest: boolean;

  status:
    | "active"
    | "suspended"
    | "retired";
}
```

### 7.2 评审者分类

| 类型 | 主要作用 |
|---|---|
| Art Director | 艺术方向与整体表达 |
| Visual Designer | 构图、层次和视觉组织 |
| Generative Artist | 生成艺术与算法表达 |
| Color Specialist | 色彩关系和色彩感知 |
| Motion Designer | 动态节奏和运动表达 |
| Technical Reviewer | 技术视觉完整性 |
| General Audience | 普通受众感知和偏好 |

评审者分类不是严格互斥的，一个评审者可以拥有多个专业领域。

### 7.3 专家评审流程

```text
Reviewer Assignment
    ↓
Conflict of Interest Check
    ↓
Evaluation Profile Review
    ↓
Benchmark Sample Presentation
    ↓
Independent Assessment
    ↓
Evidence and Comments
    ↓
Consensus Analysis
    ↓
Disagreement Review
    ↓
Approved Reference Record
```

### 7.4 独立评审

正式基准评价应优先采用独立评审。

评审者在提交初始评分之前，不应看到：

- 其他评审者的评分。
- 自动评价模型的分数。
- 作品生成参数中可能影响判断的非必要信息。
- 其他评审者的评论。

此措施用于降低锚定效应和从众偏差。

### 7.5 评审内容

专家应分别评价：

1. 技术视觉完整性。
2. 几何与图案质量。
3. 空间构图质量。
4. 色彩与材质表现。
5. 动态视觉质量（适用时）。
6. 整体视觉协调性。
7. 艺术表现力。
8. 复杂度与多样性。
9. 创作意图一致性。
10. 整体体验。

不适用的维度应明确标记，不应强制评分。

---

## 8. 专家评分与评价协议

### 8.1 评分方式

支持：

- Absolute Rating。
- Ordinal Rating。
- Pairwise Comparison。
- Ranking。
- Semantic Review。
- Open-ended Commentary。

不同方式不得未经转换规则直接混合。

### 8.2 评分量表

推荐采用 5 级或 7 级评分量表。

示例：

| 级别 | 含义 |
|---|---|
| 1 | 明显不足 |
| 2 | 较弱 |
| 3 | 基本可接受 |
| 4 | 良好 |
| 5 | 表现突出 |

对于艺术表达、原创性和风格辨识度，必须提供评价说明，不能仅依赖数字等级。

### 8.3 评价锚点

每个评价维度必须定义：

- 维度定义。
- 评价对象。
- 评分范围。
- 高分表现。
- 低分表现。
- 边界案例。
- 不适用条件。
- 可能的评价偏差。

### 8.4 评价指导材料

正式评审前，应提供：

- 评价规范。
- 维度说明。
- 评分锚点。
- 参考样本。
- 争议案例。
- 评价操作说明。

培训不得要求评审者对所有艺术风格持相同偏好。

---

## 9. 评审一致性与分歧治理

### 9.1 一致性分析

应根据评价数据类型选择统计方法。

| 数据类型 | 可选方法 |
|---|---|
| 连续评分 | ICC |
| 序数评分 | Weighted Kappa |
| 类别判断 | Cohen's Kappa / Fleiss' Kappa |
| 排名 | Kendall's W |
| 成对偏好 | Bradley-Terry Model |
| 相关性 | Spearman / Pearson |

统计方法的适用前提必须经过检查。

例如，Pearson 相关性较高并不意味着评分者之间具有良好的一致性。

### 9.2 Inter-rater Reliability

应分别评估：

- 同一维度的评分一致性。
- 不同专业领域的评分一致性。
- 同一评审者的重复评价稳定性。
- 不同评价批次的一致性。
- 不同作品类型之间的一致性。

### 9.3 分歧记录

```ts
interface ReviewDisagreement {
  disagreementId: string;

  fixtureId: string;

  dimensionId: string;

  reviewerScores: {
    reviewerId: string;
    score: number;
    rationale?: string;
  }[];

  disagreementType:
    | "score-dispersion"
    | "interpretation-conflict"
    | "intent-conflict"
    | "style-preference"
    | "evidence-conflict"
    | "unknown";

  resolutionStatus:
    | "unresolved"
    | "clarified"
    | "consensus"
    | "retained-as-diversity";
}
```

### 9.4 分歧处理原则

评审分歧不一定代表数据质量问题。

以下分歧可以保留：

- 艺术风格偏好不同。
- 对有意张力的理解不同。
- 对实验性表达的评价不同。
- 不同受众的情绪体验不同。

只有在评价定义不清、样本信息错误或评审过程不合规时，才应要求重新评审。

### 9.5 Consensus Reference

参考结果可以采用：

- Mean。
- Median。
- Weighted Mean。
- Distribution。
- Pairwise Preference Model。
- Expert Panel Decision。
- Multi-group Reference。

对于具有明显审美分歧的作品，优先保留评分分布，而不是强制生成唯一平均分。

---

## 10. Audience Study 受众评价

### 10.1 目标

普通受众研究用于验证作品的实际感知和体验，不应被误认为专业艺术质量评价的替代品。

### 10.2 受众研究内容

可以研究：

- 第一视觉焦点。
- 视觉层次识别。
- 构图理解。
- 视觉舒适度。
- 色彩感知。
- 运动可读性。
- 情绪和氛围印象。
- 作品记忆度。
- 风格辨识度。
- 主观偏好。

### 10.3 受众分组

可以根据研究问题划分：

- 一般受众。
- 设计相关背景受众。
- 生成艺术相关受众。
- 不同视觉经验群体。
- 不同使用场景受众。

受众分组必须有明确研究目的，不能为了获得预期结论而事后选择分组方式。

### 10.4 研究设计

应考虑：

- 样本招募。
- 样本量规划。
- 评审任务设计。
- 随机呈现顺序。
- 设备与显示环境。
- 研究时长。
- 注意力检查。
- 数据质量检查。
- 知情同意。
- 隐私和数据保留政策。

涉及人类参与者的研究应遵循适用的伦理、隐私和研究治理要求。

---

## 11. Pairwise Preference 与排序验证

### 11.1 成对比较

对于难以绝对评分的艺术作品，可以采用成对比较。

评审问题示例：

- 哪个作品的构图更清晰？
- 哪个作品的色彩关系更协调？
- 哪个作品更符合指定艺术方向？
- 哪个作品更具有视觉辨识度？
- 哪个作品更符合给定创作意图？

### 11.2 比较条件

成对比较必须固定：

- 评价目标。
- 评价 Profile。
- 呈现尺寸。
- 展示环境。
- 评价说明。
- 比较对象数量。

### 11.3 Pairwise Model

可以使用 Bradley-Terry Model 估计相对偏好：

\[
P(A \succ B)=\frac{e^{s_A}}{e^{s_A}+e^{s_B}}
\]

其中：

- \(s_A\)：作品 A 的相对偏好参数。
- \(s_B\)：作品 B 的相对偏好参数。

模型结果只表达特定评审群体和评价任务下的相对偏好，不代表普遍艺术价值。

### 11.4 排序稳定性

应评估：

- 评审者变化。
- 样本子集变化。
- 评价任务变化。
- 风格分组变化。
- 评价 Profile 变化。

如果排序对样本或评审者变化高度敏感，应报告其不确定性。

---

## 12. 自动评价模型验证

### 12.1 验证目标

自动评价模型应分别验证：

- Dimension Classification。
- Metric Estimation。
- Score Prediction。
- Finding Detection。
- Root Cause Prediction。
- Recommendation Quality。
- Intent Alignment。
- Cross-style Generalization。

### 12.2 评价方法

根据任务类型选择：

| 任务 | 验证方法 |
|---|---|
| 连续分数预测 | MAE / RMSE |
| 排序预测 | Spearman / Kendall |
| 类别判断 | Precision / Recall / F1 |
| Finding 检测 | Precision / Recall / F1 |
| 置信度预测 | Calibration Error |
| 偏好预测 | Pairwise Accuracy |
| 建议质量 | Expert Acceptance / Outcome Validation |

### 12.3 不能只看相关性

自动模型与专家评分的相关性不能单独证明模型有效。

还需要评估：

- 系统性偏差。
- 不同作品类型的误差。
- 不同风格的误差。
- 评审分歧较大作品的误差。
- 对极简和实验性作品的误判。
- 对有意不协调作品的误判。
- 置信度与实际错误率之间的关系。

### 12.4 模型版本治理

每次模型更新必须记录：

- Model ID。
- Model Version。
- Training Dataset Version（适用时）。
- Validation Dataset Version。
- Evaluation Protocol。
- Metrics。
- Known Limitations。
- Approval Status。

模型版本变化不得覆盖历史评价结果。

---

## 13. 评分校准与基准有效性

### 13.1 Calibration

评分校准用于使自动评价结果与指定参考评价体系保持合理对应。

校准对象包括：

- 维度分数。
- 综合分数。
- 质量等级。
- 置信度。
- Finding Severity。

### 13.2 校准数据集

必须区分：

- Training Set。
- Calibration Set。
- Validation Set。
- Test Set。
- External Holdout Set。

同一作品及其高度相似的变体不得未经审查地跨越训练集与测试集，否则可能产生数据泄漏。

### 13.3 校准策略

可以采用：

- Linear Calibration。
- Isotonic Regression。
- Platt Scaling（适用于相应概率任务）。
- Ordinal Calibration。
- Group-wise Calibration。

校准方法必须与任务类型相匹配。

### 13.4 基准有效性

应持续检查：

- Construct Validity。
- Content Validity。
- Criterion Validity。
- Convergent Validity。
- Discriminant Validity。
- External Validity。

评价模型与基准集一致，并不自动证明评价体系本身具有充分效度。

---

## 14. 稳健性、泛化与偏差验证

### 14.1 稳健性测试

测试评价结果是否受到以下因素的不合理影响：

- 轻微尺寸变化。
- 合理的 DPR 变化。
- 图像编码差异。
- 无损格式转换。
- 轻微色彩空间转换。
- 等价几何表达。
- 不改变语义的节点顺序变化。
- 合理的时间采样变化。

### 14.2 跨 Renderer 验证

应区分：

1. 相同语义、不同 Renderer 的结果差异。
2. 不同 Renderer 的输出像素差异。
3. Renderer 实现错误。
4. 合理的后端栅格化差异。

不得将所有像素差异都判定为视觉质量下降。

### 14.3 风格偏差

重点检查：

- 极简风格是否被系统性低估。
- 高复杂度风格是否获得不合理高分。
- 对称作品是否被过度偏好。
- 高饱和度作品是否获得不合理优势。
- 写实材质是否被错误视为更高质量。
- 实验性风格是否被过度惩罚。
- 非主流构图是否被误判为结构缺陷。

### 14.4 偏差报告

```ts
interface EvaluationBiasReport {
  reportId: string;

  evaluatorVersion: string;

  datasetVersion: string;

  analyzedGroups: string[];

  metrics: {
    groupId: string;
    sampleCount: number;
    errorRate?: number;
    meanError?: number;
    calibrationError?: number;
  }[];

  detectedBiases: string[];

  limitations: string[];

  remediationActions: string[];
}
```

### 14.5 外部泛化

正式发布前，应使用未参与模型开发和校准的独立样本进行验证。

对于无法覆盖的艺术类型，应明确列出适用边界，而不是宣称通用评价能力。

---

## 15. 优化建议验证

### 15.1 验证目标

GAQ-11-09 的优化建议必须通过独立验证判断是否有效。

重点检查：

- 建议是否解决原始 Finding。
- 目标维度是否改善。
- 其他维度是否发生退化。
- 创作意图是否得到保留。
- 用户是否接受优化结果。
- 改善是否能够复现。

### 15.2 验证流程

```mermaid
flowchart TD
    A[Original Artwork] --> B[Baseline Evaluation]
    B --> C[Recommendation]
    C --> D[Candidate Generation]
    D --> E[Controlled Evaluation]
    E --> F[Expert Review]
    F --> G[Audience Feedback]
    G --> H[Multi-dimensional Comparison]
    H --> I{Validated Improvement?}
    I -->|Yes| J[Accept Recommendation]
    I -->|No| K[Reject or Revise]
    I -->|Uncertain| L[Further Study]
```

### 15.3 优化效果分类

| 结果 | 含义 |
|---|---|
| Validated Improvement | 已有证据支持改善 |
| Partial Improvement | 部分维度改善 |
| No Significant Change | 未发现明显变化 |
| Regression | 质量退化 |
| Intent Violation | 破坏创作意图 |
| Inconclusive | 证据不足 |

### 15.4 多目标验证

优化前后必须分别比较：

- 目标维度。
- 非目标维度。
- 综合质量。
- 创作意图一致性。
- 用户偏好。
- 作品辨识度。

不得仅以总分上升认定优化成功。

---

## 16. Benchmark 版本与数据治理

### 16.1 版本策略

建议采用语义版本：

- MAJOR：基准评价语义、样本结构或核心协议发生不兼容变化。
- MINOR：新增样本、维度或兼容扩展。
- PATCH：修正元数据、描述或非语义性错误。

### 16.2 数据集变更

每次变更必须记录：

- 变更原因。
- 变更范围。
- 新增或删除样本。
- 样本来源。
- 评价影响。
- 兼容性。
- 审批记录。

### 16.3 Golden Benchmark

正式基准样本必须经过审核。

Golden Benchmark 不得由评价模型自动生成并直接批准。

### 16.4 数据集分层

建议分为：

```text
benchmarks/
├── core/
│   ├── geometry/
│   ├── pattern/
│   ├── composition/
│   ├── color/
│   ├── material/
│   └── motion/
├── artistic/
│   ├── harmony/
│   ├── expression/
│   └── diversity/
├── integration/
├── cross-renderer/
├── edge-cases/
├── expert-reviewed/
└── external-holdout/
```

目录仅为逻辑组织建议，实际存储应结合样本规模和资源管理策略决定。

### 16.5 数据安全与许可

必须：

- 检查作品使用授权。
- 保护评审者隐私。
- 对外发布前进行敏感信息检查。
- 记录撤回和删除请求。
- 对外部样本保留必要来源信息。
- 避免将未授权作品用于训练或模型微调。

---

## 17. 质量证据与报告

### 17.1 Benchmark Validation Report

正式报告至少包含：

```text
Benchmark Validation Report
├── Dataset Information
├── Evaluation Scope
├── Sample Coverage
├── Reviewer Composition
├── Evaluation Protocol
├── Inter-rater Reliability
├── Consensus Analysis
├── Model Validation
├── Calibration Results
├── Robustness Results
├── Bias Analysis
├── Recommendation Validation
├── Known Limitations
└── Approval Decision
```

### 17.2 Evidence Model

每项结论应关联：

- Dataset Version。
- Fixture IDs。
- Reviewer Cohort。
- Evaluation Protocol Version。
- Evaluator Version。
- Statistical Method。
- Result Artifact。
- Approval Record。

### 17.3 证据状态

```ts
type BenchmarkEvidenceStatus =
  | "planned"
  | "collected"
  | "analyzed"
  | "reviewed"
  | "accepted"
  | "rejected"
  | "superseded";
```

不得将 Planned 或 Collected 误标为 Accepted。

---

## 18. 自动化测试与验收矩阵

| 编号 | 验收内容 | 预期结果 |
|---|---|---|
| BV-001 | Dataset Schema | 数据集结构合法 |
| BV-002 | Fixture Integrity | 样本引用完整 |
| BV-003 | Content Hash | 内容哈希一致 |
| BV-004 | Provenance | 来源可追溯 |
| BV-005 | License Validation | 许可合规 |
| BV-006 | Dataset Versioning | 版本变化可追踪 |
| BV-007 | Coverage Matrix | 覆盖度正确 |
| BV-008 | Quality Level Distribution | 质量分布可分析 |
| BV-009 | Boundary Cases | 边界样本完整 |
| BV-010 | Scene Reproducibility | Scene 可复现 |
| BV-011 | Render Reproducibility | 输出可复现 |
| BV-012 | Animation Sampling | 动态样本可复现 |
| BV-013 | Evaluation Profile | Profile 版本正确 |
| BV-014 | Reviewer Assignment | 评审分配有效 |
| BV-015 | Conflict of Interest | 利益冲突可识别 |
| BV-016 | Independent Review | 独立评审有效 |
| BV-017 | Rating Scale | 评分量表合法 |
| BV-018 | Review Completeness | 评审数据完整 |
| BV-019 | Inter-rater Reliability | 一致性可计算 |
| BV-020 | Disagreement Record | 分歧可保留 |
| BV-021 | Consensus Analysis | 参考结果可追踪 |
| BV-022 | Audience Study | 受众研究可执行 |
| BV-023 | Pairwise Comparison | 成对比较有效 |
| BV-024 | Ranking Stability | 排序稳定性可分析 |
| BV-025 | Model Validation | 自动评价器可验证 |
| BV-026 | Score Calibration | 分数校准有效 |
| BV-027 | Dataset Leakage | 数据泄漏可检测 |
| BV-028 | External Holdout | 独立样本验证有效 |
| BV-029 | Robustness Testing | 稳健性可分析 |
| BV-030 | Cross-renderer Validation | 跨后端差异可分析 |
| BV-031 | Style Bias Analysis | 风格偏差可识别 |
| BV-032 | Confidence Calibration | 置信度可验证 |
| BV-033 | Recommendation Validation | 建议有效性可验证 |
| BV-034 | Multi-objective Comparison | 多目标结果可比较 |
| BV-035 | Benchmark Regression | 基准回归可检测 |
| BV-036 | Reviewer Privacy | 评审者隐私受到保护 |
| BV-037 | Dataset Withdrawal | 撤回流程有效 |
| BV-038 | Validation Report | 验证报告完整 |
| BV-039 | Evidence Traceability | 证据可追溯 |
| BV-040 | Release Approval | 基准发布经过审批 |

---

## 19. 实施阶段

| 阶段 | 实施内容 | 交付物 |
|---|---|---|
| Phase 1 | Benchmark 数据模型与治理 | Benchmark Registry |
| Phase 2 | 样本采集、标准化和覆盖管理 | Initial Dataset |
| Phase 3 | 专家评审与一致性分析 | Expert Review Platform |
| Phase 4 | 自动评价验证、校准与偏差分析 | Evaluation Validation |
| Phase 5 | 优化建议验证与基准发布 | Benchmark Release |

建议先建立规模适中、覆盖明确、经过人工审定的初始基准集，再逐步扩充，不应以大规模未经审核的数据代替高质量基准。

---

## 20. 禁止事项

1. 禁止将基准集当作普遍审美真值。
2. 禁止将专家平均分视为唯一正确答案。
3. 禁止忽略评审者之间的合理分歧。
4. 禁止只报告相关性而不报告一致性和误差。
5. 禁止训练集与测试集发生未受控的数据泄漏。
6. 禁止将自动评价器自己的输出作为唯一参考标签。
7. 禁止未经授权使用外部艺术作品。
8. 禁止在评审者未独立评分前展示其他评审结果。
9. 禁止将单一风格偏好推广为普遍质量规则。
10. 禁止将复杂度、对称性、饱和度等单一指标作为艺术质量代理。
11. 禁止忽略极简和实验性作品的评价偏差。
12. 禁止将优化后的自动评分上升直接视为真实质量提升。
13. 禁止用未经独立验证的样本证明模型泛化能力。
14. 禁止覆盖历史基准版本和评价证据。

---

## 21. 架构决策记录（ADR）

### ADR-BV-001：基准集采用版本化治理

决定：所有正式基准样本和数据集必须具有稳定身份与版本。

### ADR-BV-002：基准参考结果允许保留分布

决定：不强制将所有专家和受众评价压缩成单一平均分。

### ADR-BV-003：专家评价与受众评价分离

决定：专业质量判断与普通受众感知分别记录。

### ADR-BV-004：评价一致性与评价相关性分离

决定：相关性不能替代一致性分析。

### ADR-BV-005：训练、校准与测试数据隔离

决定：基准数据必须进行分层隔离和泄漏检查。

### ADR-BV-006：自动评价器必须接受独立验证

决定：模型输出不能成为其自身唯一验证依据。

### ADR-BV-007：艺术风格偏差纳入质量验证

决定：极简、实验性、非对称和其他不同风格均应纳入偏差检查。

### ADR-BV-008：优化建议采用结果验证

决定：建议必须通过多维度、可复现的优化前后比较验证有效性。

---

## 22. 验收标准

- [ ] Benchmark Dataset 领域模型已建立。
- [ ] 基准样本来源与许可可追溯。
- [ ] 作品类型和质量边界覆盖充分。
- [ ] Scene 和 Renderer 输出可复现。
- [ ] 静态与动态基准均有明确标准。
- [ ] 专家评审协议已建立。
- [ ] 评审者专业领域与资格信息可追踪。
- [ ] 独立评审机制已建立。
- [ ] 评分锚点和评价指导材料完整。
- [ ] 评审一致性可以计算。
- [ ] 合理分歧可以保留。
- [ ] 受众评价与专家评价分别管理。
- [ ] 成对偏好与排序分析可以执行。
- [ ] 自动评价模型经过独立验证。
- [ ] 训练、校准和测试数据隔离。
- [ ] 评分校准有独立证据。
- [ ] 稳健性和跨 Renderer 验证已建立。
- [ ] 风格偏差和模型偏差可以分析。
- [ ] 优化建议通过独立效果验证。
- [ ] 基准集版本、许可和证据管理完整。
- [ ] BV-001～040 测试已执行并形成质量证据。

---

## 23. GAQ-11 系列最终完成状态

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价 | 已生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价 | 已生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价 | 已生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价 | 已生成 |
| GAQ-11-09 | 视觉质量综合评分、诊断与优化建议 | 已生成 |
| GAQ-11-10 | 视觉质量评价基准集、专家评审与验证 | 本篇完成 |

**GAQ-11 系列：10/10 篇完成。**

---

## 24. GAQ-11 系列总体交付边界

GAQ-11 系列至此形成完整的视觉质量评价规范体系：

1. 评价本体与总体治理。
2. 几何形式与图案结构评价。
3. 空间构图与布局评价。
4. 色彩科学与感知评价。
5. 材质表现与视觉质感评价。
6. 动态视觉与时间连续性评价。
7. 整体协调性与艺术表现力评价。
8. 视觉复杂度与审美多样性评价。
9. 综合评分、诊断与优化建议。
10. 基准集、专家评审与验证。

系列完成意味着规范体系已覆盖评价定义、专项维度、综合诊断、优化闭环和验证治理；不意味着相关评价算法、专家评审平台或基准数据集已经实现。

后续实施应以 GAQ-12 分阶段实施与验收体系为承接，避免在 GAQ-11 内继续无边界扩展评价维度。