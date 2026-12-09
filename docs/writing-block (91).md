# GAQ-11-09：视觉质量综合评分、诊断与优化建议规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-09 |
| 规范名称 | 视觉质量综合评分、诊断与优化建议规范 |
| 所属产品 | Generative Geometric Art Engine |
| 所属系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 规范类型 | Quality Scoring / Visual Diagnosis / Optimization Recommendation |
| 前置规范 | GAQ-11-01 ～ GAQ-11-08 |

---

## 1. 目的与范围

### 1.1 目的

建立统一的视觉质量综合评价、问题诊断和优化建议体系，将 GAQ-11-01 至 GAQ-11-08 定义的专项评价能力整合为可解释、可追踪、可复现的质量评价流程。

本规范重点解决：

1. 如何综合不同视觉维度的评价结果？
2. 如何建立具有明确含义的视觉质量等级？
3. 如何区分技术缺陷、视觉问题和艺术表达问题？
4. 如何识别问题的根因及其影响范围？
5. 如何根据问题生成有依据的优化建议？
6. 如何评估建议的预期收益、风险和副作用？
7. 如何验证优化是否真正改善视觉质量？
8. 如何避免自动优化破坏用户创作意图？

### 1.2 评价范围

包括：

- 多维质量评价结果整合。
- 视觉质量评分模型。
- 质量等级与质量门槛。
- Finding 聚合和去重。
- 问题严重度与优先级。
- 根因分析和影响分析。
- 优化建议生成。
- 优化建议排序。
- 优化效果预测。
- 优化前后对比。
- 人工审核与自动优化边界。
- 评价报告与质量证据治理。

### 1.3 非目标

本规范不负责：

- 替代各专项质量评价算法。
- 将所有艺术作品转换成统一的审美排名。
- 无条件追求更高的自动评分。
- 自动修改用户锁定的生成参数。
- 保证每条优化建议都能提高艺术质量。
- 将视觉模型生成的建议直接视为正确方案。
- 将单次图像比较结果作为最终质量结论。

---

## 2. 核心治理原则

### 2.1 多维评价原则

视觉质量是多维质量属性的综合结果。

必须分别保留：

- 几何形式质量。
- 图案结构质量。
- 空间构图质量。
- 色彩质量。
- 材质质量。
- 动态视觉质量。
- 整体协调性。
- 艺术表现力。
- 视觉复杂度。
- 信息密度。
- 审美多样性。

不得以单一总分替代专项评价结果。

### 2.2 意图一致性原则

评价和优化必须以 ArtisticIntent、EvaluationProfile 和 StyleProfile 为依据。

如果作品的某项特征属于明确的创作意图，不得仅因其偏离通用审美指标而认定为缺陷。

### 2.3 证据优先原则

每一项评分、诊断和建议都必须有明确证据来源。

证据不足时应输出：

- Unknown。
- Insufficient Evidence。
- Needs Human Review。

不得使用虚构的置信度或无依据的评分。

### 2.4 可解释原则

综合分数必须能够追溯至：

- 专项评价结果。
- 评价维度。
- 原始指标。
- 质量 Finding。
- 评价 Profile。
- 评价算法版本。
- 输入 Scene Snapshot。
- 输出图像版本。

### 2.5 优化非强制原则

质量评价系统默认只提供诊断和建议。

任何涉及 Scene、Layer Configuration、Motion、Color、Material 或 Runtime 参数的修改，都必须经过明确的创作操作或授权的优化工作流。

---

## 3. 质量评价总体架构

### 3.1 分层架构

```text
Visual Quality Evaluation
│
├── 1. Evaluation Input
│   ├── Scene Snapshot
│   ├── Semantic Layer Results
│   ├── Renderer Output
│   ├── Artistic Intent
│   └── Evaluation Profile
│
├── 2. Specialized Evaluations
│   ├── Geometry & Pattern
│   ├── Composition & Layout
│   ├── Color
│   ├── Material
│   ├── Motion
│   ├── Artistic Quality
│   └── Complexity & Diversity
│
├── 3. Evaluation Integration
│   ├── Result Normalization
│   ├── Dimension Mapping
│   ├── Evidence Aggregation
│   └── Finding Deduplication
│
├── 4. Quality Assessment
│   ├── Dimension Scoring
│   ├── Quality Gates
│   ├── Overall Scoring
│   └── Quality Classification
│
├── 5. Diagnosis
│   ├── Finding Classification
│   ├── Root Cause Analysis
│   ├── Impact Analysis
│   └── Priority Assessment
│
├── 6. Recommendation
│   ├── Recommendation Generation
│   ├── Risk Assessment
│   ├── Expected Impact
│   └── Recommendation Ranking
│
└── 7. Evaluation Report
    ├── Scores
    ├── Findings
    ├── Recommendations
    ├── Evidence
    └── Limitations
```

### 3.2 核心子系统

| 子系统 | 职责 |
|---|---|
| Evaluation Orchestrator | 组织评价流程 |
| Evaluation Result Normalizer | 统一专项结果表达 |
| Dimension Mapper | 维度映射 |
| Evidence Aggregator | 证据整合 |
| Finding Aggregator | Finding 聚合与去重 |
| Quality Scorer | 质量评分 |
| Quality Gate Evaluator | 质量门槛判断 |
| Root Cause Analyzer | 根因分析 |
| Impact Analyzer | 影响范围分析 |
| Recommendation Engine | 优化建议生成 |
| Recommendation Ranker | 建议排序 |
| Evaluation Report Builder | 报告生成 |

---

## 4. 专项评价结果统一模型

### 4.1 评价结果输入

专项评价结果必须经过统一适配，不得直接假定不同评价器使用相同分数含义。

```ts
interface SpecializedEvaluationResult {
  evaluationId: string;

  evaluatorId: string;
  evaluatorVersion: string;

  dimensionId: string;

  inputIdentity: EvaluationInputIdentity;

  score?: number;
  scoreRange?: [number, number];

  scoreDirection:
    | "higher-is-better"
    | "lower-is-better"
    | "target-range"
    | "context-dependent"
    | "diagnostic-only";

  rawMetrics: EvaluationMetric[];

  findings: QualityFinding[];

  evidence: QualityEvidence[];

  confidence: number;

  limitations: string[];

  status:
    | "completed"
    | "partial"
    | "insufficient-evidence"
    | "failed"
    | "skipped";
}
```

### 4.2 统一指标模型

```ts
interface EvaluationMetric {
  metricId: string;

  value: number;
  unit?: string;

  normalizedValue?: number;

  interpretation?: string;

  direction:
    | "higher-is-better"
    | "lower-is-better"
    | "target-range"
    | "context-dependent"
    | "diagnostic-only";

  applicableRange?: [number, number];
}
```

### 4.3 结果适配

结果适配必须明确：

- 原始分数范围。
- 指标方向。
- 归一化方式。
- 适用条件。
- 评价置信度。
- 数据缺失情况。
- 版本兼容性。

禁止直接将不同评价器的 80 分视为相同质量水平。

---

## 5. 综合评价维度模型

### 5.1 一级质量维度

定义以下一级质量维度：

| 编号 | 一级维度 | 评价内容 |
|---|---|---|
| QD-01 | Technical Visual Integrity | 技术视觉完整性 |
| QD-02 | Geometric Quality | 几何形式质量 |
| QD-03 | Pattern Quality | 图案结构质量 |
| QD-04 | Composition Quality | 构图与布局质量 |
| QD-05 | Color Quality | 色彩质量 |
| QD-06 | Material Quality | 材质质量 |
| QD-07 | Motion Quality | 动态视觉质量 |
| QD-08 | Visual Harmony | 整体视觉协调性 |
| QD-09 | Artistic Expression | 艺术表现力 |
| QD-10 | Complexity & Diversity | 复杂度与审美多样性 |

### 5.2 二级维度

一级维度应进一步关联专项规范中的评价指标。

例如：

```text
Composition Quality
├── Composition Integrity
├── Visual Center
├── Spatial Balance
├── Negative Space
├── Visual Hierarchy
├── Alignment
├── Spacing
├── Spatial Density
└── Multi-scale Composition
```

二级维度映射必须维护版本，避免专项规范变化后综合评价出现隐式语义漂移。

### 5.3 维度适用性

不同作品不必启用全部维度。

例如：

- 静态作品可以不启用 Motion Quality。
- 无复杂纹理的作品可以降低 Material Quality 的评价权重。
- 极简作品不能因为元素数量少而降低其艺术表现力评分。
- 实验性作品可以采用不同的风格一致性和张力评价策略。

未启用的维度必须标记为 Not Applicable，而不是赋予零分。

---

## 6. 综合评分模型

### 6.1 评分结构

采用分层评分结构：

\[
Q_{overall}=F(Q_{technical},Q_{visual},Q_{artistic})
\]

其中：

- \(Q_{technical}\)：技术视觉完整性。
- \(Q_{visual}\)：视觉结构和表现质量。
- \(Q_{artistic}\)：艺术表达和意图一致性。

函数 \(F\) 不限定为简单加权平均。

### 6.2 维度加权模型

对于适用的评价维度，可以采用：

\[
Q_w=\frac{\sum_{i=1}^{n}w_iq_i}{\sum_{i=1}^{n}w_i}
\]

其中：

- \(q_i\)：维度评分。
- \(w_i\)：维度权重。
- \(n\)：适用维度数量。

权重必须满足：

\[
w_i\geq 0
\]

并且：

\[
\sum_{i=1}^{n}w_i>0
\]

权重配置必须来自明确的 Evaluation Profile，不得隐藏在评价器实现中。

### 6.3 评分范围

建议统一采用 0～100 的展示范围。

| 分数区间 | 初始等级 | 解释 |
|---|---|---|
| 90～100 | Excellent | 表现突出 |
| 80～89 | Good | 整体表现良好 |
| 70～79 | Acceptable | 达到基本要求 |
| 60～69 | Needs Improvement | 存在较明显改进空间 |
| 0～59 | Poor | 存在明显质量问题 |

以上区间仅为初始展示建议。

实际阈值必须通过参考作品、专家评价和验证数据校准，不得将这些数字视为已经验证的通用审美标准。

### 6.4 评分方向

所有指标必须明确方向：

- Higher Is Better。
- Lower Is Better。
- Target Range。
- Context Dependent。
- Diagnostic Only。

对于目标区间指标，应采用距离目标区间的偏差模型，而不是简单地越高越好或越低越好。

### 6.5 置信度与数据完整性

评分必须同时考虑：

- 输入完整性。
- 专项评价覆盖度。
- 证据质量。
- 评价器可靠性。
- 环境一致性。
- 评价方法的不确定性。

置信度不得直接作为质量分数的乘数。

应分别表达 Quality Score、Confidence 和 Coverage。

### 6.6 覆盖度

```ts
interface EvaluationCoverage {
  applicableDimensions: number;
  evaluatedDimensions: number;
  skippedDimensions: number;
  failedDimensions: number;

  coverageRatio: number;

  missingDimensions: string[];
}
```

覆盖度不足时，可以输出部分评价结果，但必须明确限制。

---

## 7. 质量门槛与不可补偿约束

### 7.1 质量门槛

综合评分不能掩盖严重缺陷。

建议建立以下门槛：

| 门槛 | 说明 |
|---|---|
| GQ-01 | 输出完整性 |
| GQ-02 | 几何结构有效性 |
| GQ-03 | Scene 与渲染结果一致性 |
| GQ-04 | 关键视觉元素完整性 |
| GQ-05 | 用户创作意图约束 |
| GQ-06 | 严重色彩或材质错误 |
| GQ-07 | 动态作品时间连续性 |
| GQ-08 | 评价证据完整性 |

### 7.2 门槛状态

```ts
type QualityGateStatus =
  | "passed"
  | "failed"
  | "warning"
  | "not-applicable"
  | "insufficient-evidence";
```

### 7.3 不可补偿缺陷

以下情况不得被其他维度的高分抵消：

- 关键视觉内容缺失。
- 输出严重损坏。
- 作品明显违反核心创作意图。
- 关键几何结构发生错误。
- 主要色彩或材质表达失效。
- 动态作品出现破坏性时间错误。
- 评价输入与输出版本不一致。

### 7.4 门槛与评分分离

质量门槛负责判断是否存在不可接受的问题。

综合评分负责描述整体质量水平。

两者必须分别保留，不得通过降低总分替代门槛状态。

---

## 8. Finding 聚合与去重

### 8.1 Finding 来源

Finding 可以来自：

- GAQ-11-02 几何与图案评价。
- GAQ-11-03 构图评价。
- GAQ-11-04 色彩评价。
- GAQ-11-05 材质评价。
- GAQ-11-06 动态评价。
- GAQ-11-07 整体艺术评价。
- GAQ-11-08 复杂度和多样性评价。
- 技术完整性检查。

### 8.2 聚合原则

相同根因可能引起多个不同表现。

例如：

- 空间密度失衡可能导致视觉焦点竞争。
- 材质对比不足可能导致视觉层次不清晰。
- 运动节奏不协调可能导致动态构图不稳定。

因此，Finding 聚合应区分：

- Root Finding：根因问题。
- Symptom Finding：表现症状。
- Related Finding：关联问题。
- Independent Finding：独立问题。

### 8.3 Finding 身份

```ts
interface QualityFinding {
  findingId: string;

  category: string;

  sourceEvaluatorId: string;

  affectedDimensions: string[];

  affectedElementIds?: string[];
  affectedRegions?: string[];

  severity:
    | "critical"
    | "high"
    | "medium"
    | "low"
    | "informational";

  confidence: number;

  evidenceIds: string[];

  rootCauseId?: string;

  intentRelation:
    | "supports-intent"
    | "violates-intent"
    | "neutral"
    | "unknown";
}
```

### 8.4 去重策略

可以依据以下信息判断重复：

- Finding Category。
- Root Cause。
- Affected Elements。
- Affected Regions。
- Evidence Similarity。
- Evaluation Context。

不能仅因为两个 Finding 文本相似就合并。

### 8.5 严重程度

严重程度应综合考虑：

- 对整体表达的影响。
- 影响区域范围。
- 影响持续时间。
- 是否违反创作意图。
- 是否影响核心视觉结构。
- 是否存在可靠证据。

---

## 9. 根因分析与影响分析

### 9.1 Root Cause Analysis

根因分析需要区分：

- 直接原因。
- 上游原因。
- 传播影响。
- 伴随现象。
- 无法确定的原因。

### 9.2 根因模型

```ts
interface QualityRootCause {
  rootCauseId: string;

  causeType:
    | "geometry"
    | "pattern"
    | "layout"
    | "motion"
    | "color"
    | "material"
    | "scene"
    | "renderer"
    | "configuration"
    | "unknown";

  description: string;

  affectedFindings: string[];

  upstreamDependencies?: string[];

  confidence: number;

  evidenceIds: string[];
}
```

### 9.3 依赖关系分析

根因分析可以参考：

- Semantic Pipeline DAG。
- Scene Dependency Graph。
- Layer Contract。
- Render Graph。
- Resource Dependency。
- Runtime Configuration。
- Renderer Capability。

### 9.4 影响分析

评价问题的影响范围：

- 单一元素。
- 局部区域。
- 图案单元。
- Scene 子树。
- 单个语义层。
- 多个语义层。
- 整体视觉输出。
- 整个动态时间区间。

### 9.5 因果判断边界

依赖关系不等于因果关系。

如果系统只能观察到相关性，应标记为 Possible Cause 或 Suspected Cause。

未经实验验证，不得将推断根因表达为确定事实。

---

## 10. 优化建议体系

### 10.1 Recommendation

优化建议是针对质量 Finding 提供的可执行改进方向。

建议类型：

| 类型 | 说明 |
|---|---|
| Structural Adjustment | 结构调整 |
| Geometric Adjustment | 几何调整 |
| Pattern Adjustment | 图案调整 |
| Layout Adjustment | 构图和布局调整 |
| Color Adjustment | 色彩调整 |
| Material Adjustment | 材质调整 |
| Motion Adjustment | 运动调整 |
| Density Adjustment | 密度调整 |
| Diversity Adjustment | 多样性调整 |
| Rendering Adjustment | 渲染调整 |
| Artistic Direction | 艺术方向建议 |
| No Change | 保持现状 |

### 10.2 建议模型

```ts
interface QualityRecommendation {
  recommendationId: string;

  findingIds: string[];

  title: string;
  description: string;

  recommendationType: string;

  targetLayer?: string;
  targetElementIds?: string[];

  suggestedChanges?: ParameterChange[];

  expectedBenefits: string[];

  potentialRisks: string[];

  estimatedImpact:
    | "high"
    | "medium"
    | "low"
    | "unknown";

  confidence: number;

  requiresUserApproval: boolean;

  reversibility:
    | "fully-reversible"
    | "partially-reversible"
    | "irreversible"
    | "unknown";
}
```

### 10.3 建议约束

每条建议必须：

1. 关联至少一条 Finding。
2. 说明预期改善内容。
3. 说明潜在风险。
4. 说明涉及的语义层。
5. 说明是否需要用户批准。
6. 保留原始参数和版本。
7. 支持优化前后对比。
8. 不违反用户锁定参数。
9. 不将推测描述为确定收益。

### 10.4 建议类型区分

应区分：

- Diagnostic Advice：诊断性建议。
- Conceptual Advice：创作方向建议。
- Parameter Suggestion：参数调整建议。
- Executable Change：可执行变更。
- Experimental Alternative：实验性替代方案。

默认只生成前三类。

Executable Change 必须进入独立的用户授权工作流。

---

## 11. 建议排序与收益评估

### 11.1 优先级因素

建议优先级可以考虑：

- Finding Severity。
- Intent Violation。
- Affected Scope。
- Evidence Confidence。
- Expected Quality Improvement。
- Implementation Cost。
- Potential Risk。
- Reversibility。
- Dependency Impact。

### 11.2 Recommendation Priority

```ts
type RecommendationPriority =
  | "critical"
  | "high"
  | "medium"
  | "low"
  | "experimental";
```

### 11.3 优先级原则

建议优先处理：

1. 关键内容缺失或严重输出错误。
2. 明确违反创作意图的问题。
3. 影响整体结构的根因问题。
4. 影响多个维度的共性问题。
5. 局部视觉质量问题。
6. 非必要的细节优化。

不得因为某项指标容易改善，就优先处理它而忽略更重要的根因。

### 11.4 预期收益

预期收益应使用描述性等级：

- High。
- Medium。
- Low。
- Unknown。

只有经过实验数据校准后，才允许提供量化收益预测。

---

## 12. 优化方案与验证闭环

### 12.1 Optimization Proposal

多个建议可以组成一个优化方案。

```ts
interface OptimizationProposal {
  proposalId: string;

  sourceEvaluationId: string;

  baseSnapshotId: string;

  recommendations: string[];

  proposedChanges: ParameterChange[];

  expectedBenefits: string[];

  risks: string[];

  approvalStatus:
    | "not-required"
    | "pending"
    | "approved"
    | "rejected";

  executionStatus:
    | "not-executed"
    | "executing"
    | "completed"
    | "failed"
    | "cancelled";
}
```

### 12.2 优化工作流

```mermaid id="w8k1s3"
flowchart TD
    A[Quality Evaluation] --> B[Finding Aggregation]
    B --> C[Root Cause Analysis]
    C --> D[Recommendation Generation]
    D --> E[Risk and Impact Assessment]
    E --> F[Optimization Proposal]
    F --> G{User Approval}
    G -->|Rejected| H[Keep Original Scene]
    G -->|Approved| I[Create New Scene Snapshot]
    I --> J[Re-evaluation]
    J --> K[Before/After Comparison]
    K --> L{Quality Improved?}
    L -->|Yes| M[Accept Result]
    L -->|No| N[Reject or Revise]
```

### 12.3 版本与回滚

优化必须基于明确的 Snapshot。

禁止直接覆盖原始 Scene Snapshot。

建议采用：

- 原始 Snapshot。
- Optimization Draft。
- Candidate Snapshot。
- Accepted Snapshot。

### 12.4 优化效果评价

前后对比必须使用：

- 相同 Evaluation Profile。
- 相同评价器版本，或明确记录版本差异。
- 相同视口和输出条件。
- 相同时间采样策略。
- 可比的 Renderer 输出条件。

如果评价环境发生变化，应明确标记比较结果的局限性。

### 12.5 多目标优化

优化时应同时考虑：

- 质量收益。
- 意图一致性。
- 视觉协调性。
- 多样性。
- 复杂度。
- 性能成本。
- 稳定性。

不得为了提升一个维度而无条件牺牲其他关键维度。

---

## 13. 评价结果模型

### 13.1 OverallQualityResult

```ts
interface OverallQualityResult {
  evaluationId: string;

  inputIdentity: EvaluationInputIdentity;

  profileId: string;
  profileVersion: string;

  overallScore?: number;
  overallLevel: QualityLevel;

  dimensionScores: DimensionQualityScore[];

  qualityGates: QualityGateResult[];

  coverage: EvaluationCoverage;

  findings: QualityFinding[];

  rootCauses: QualityRootCause[];

  recommendations: QualityRecommendation[];

  confidence: number;

  limitations: string[];

  evaluationStatus:
    | "completed"
    | "partial"
    | "insufficient-evidence"
    | "failed";

  createdAt: string;
}
```

### 13.2 DimensionQualityScore

```ts
interface DimensionQualityScore {
  dimensionId: string;

  score?: number;

  weight?: number;

  applicability:
    | "applicable"
    | "not-applicable";

  confidence: number;

  coverage: number;

  contributingEvaluations: string[];

  findings: string[];
}
```

### 13.3 QualityLevel

```ts
type QualityLevel =
  | "excellent"
  | "good"
  | "acceptable"
  | "needs-improvement"
  | "poor"
  | "insufficient-evidence";
```

### 13.4 结果完整性

综合结果必须保留：

- 原始专项结果。
- 归一化后的维度结果。
- 权重配置。
- 门槛结果。
- Finding。
- 根因分析。
- 优化建议。
- 证据。
- 置信度。
- 覆盖度。
- 限制说明。

不得只持久化最终总分。

---

## 14. 评价报告规范

### 14.1 报告结构

建议采用以下报告结构：

```text
Visual Quality Report
├── Executive Summary
├── Evaluation Context
├── Overall Quality
├── Dimension Scores
├── Quality Gates
├── Major Findings
├── Root Cause Analysis
├── Optimization Recommendations
├── Evidence
├── Before/After Comparison
└── Limitations
```

### 14.2 Executive Summary

摘要必须回答：

- 整体质量等级。
- 最突出的优势。
- 最主要的问题。
- 是否满足质量门槛。
- 评价覆盖度。
- 最值得优先处理的建议。

### 14.3 维度报告

每个维度应展示：

- 评分。
- 置信度。
- 覆盖度。
- 原始指标。
- 主要 Finding。
- 证据。
- 评价限制。

### 14.4 可视化诊断

报告可以提供：

- 质量维度雷达图。
- 区域密度热图。
- 几何差异图。
- 色彩分布图。
- 视觉层级图。
- 动态时间序列图。
- Finding 空间定位。
- 优化前后对比图。

可视化只是解释工具，不得替代原始证据。

---

## 15. 与现有架构集成

### 15.1 依赖边界

综合评价系统依赖：

- GAQ-01 Runtime。
- GAQ-02 六层语义体系。
- GAQ-03 Scene Model。
- GAQ-04 Renderer。
- GAQ-05 Worker。
- GAQ-06 性能与资源管理。
- GAQ-09 测试体系。
- GAQ-11 专项评价规范。

### 15.2 推荐模块

建议模块结构：

```text
src/
└── evaluation/
    ├── core/
    │   ├── evaluator/
    │   ├── context/
    │   ├── profile/
    │   └── result/
    ├── integration/
    │   ├── adapters/
    │   ├── normalizers/
    │   └── dimension-mapping/
    ├── scoring/
    │   ├── dimension-scorer/
    │   ├── aggregate-scorer/
    │   └── quality-gates/
    ├── diagnosis/
    │   ├── finding-aggregator/
    │   ├── root-cause/
    │   └── impact-analysis/
    ├── recommendation/
    │   ├── generator/
    │   ├── ranking/
    │   └── proposal/
    ├── reporting/
    │   ├── report-builder/
    │   └── visualization/
    └── tests/
```

以上为逻辑模块建议，实际目录应与现有代码组织保持一致，不要求机械迁移。

### 15.3 六层语义边界

评价系统可以读取六层语义结果，但不得：

- 直接修改 Layer 内部状态。
- 绕过 Runtime 执行配置更新。
- 绕过 Scene Transaction。
- 绕过用户授权。
- 直接调用 Renderer 私有实现修改输出。

所有变更必须经过正式的配置、事务和执行接口。

---

## 16. 测试与质量保证

### 16.1 测试矩阵

| 测试编号 | 测试内容 | 验收目标 |
|---|---|---|
| VQAT-001 | Result Normalization | 统一专项结果格式 |
| VQAT-002 | Dimension Mapping | 正确映射评价维度 |
| VQAT-003 | Score Direction | 正确处理指标方向 |
| VQAT-004 | Weight Configuration | 正确应用 Profile 权重 |
| VQAT-005 | Missing Dimension | 正确处理缺失维度 |
| VQAT-006 | Not Applicable | 不将未适用维度记为零分 |
| VQAT-007 | Coverage Calculation | 正确计算覆盖度 |
| VQAT-008 | Confidence Separation | 区分质量分数和置信度 |
| VQAT-009 | Quality Gates | 正确执行质量门槛 |
| VQAT-010 | Non-compensable Defect | 不允许严重缺陷被高分抵消 |
| VQAT-011 | Finding Aggregation | 聚合专项 Finding |
| VQAT-012 | Finding Deduplication | 识别重复问题 |
| VQAT-013 | Root Cause Mapping | 识别可能根因 |
| VQAT-014 | Symptom Classification | 区分根因和表现 |
| VQAT-015 | Impact Analysis | 识别影响范围 |
| VQAT-016 | Intent Alignment | 结合艺术意图评价 |
| VQAT-017 | Recommendation Generation | 生成有依据的建议 |
| VQAT-018 | Recommendation Traceability | 建议关联 Finding |
| VQAT-019 | Risk Assessment | 识别潜在副作用 |
| VQAT-020 | Recommendation Ranking | 正确排序建议 |
| VQAT-021 | Locked Parameter Protection | 保护用户锁定参数 |
| VQAT-022 | User Approval | 未授权不执行修改 |
| VQAT-023 | Snapshot Isolation | 优化不覆盖原始 Snapshot |
| VQAT-024 | Candidate Snapshot | 正确创建候选版本 |
| VQAT-025 | Re-evaluation | 优化后重新评价 |
| VQAT-026 | Before/After Comparison | 保持比较条件一致 |
| VQAT-027 | Quality Regression | 识别优化后的质量回退 |
| VQAT-028 | Multi-objective Optimization | 处理多目标冲突 |
| VQAT-029 | Evidence Aggregation | 汇总评价证据 |
| VQAT-030 | Confidence Propagation | 传播评价不确定性 |
| VQAT-031 | Evaluation Versioning | 追踪评价器版本 |
| VQAT-032 | Stale Result | 识别过期评价结果 |
| VQAT-033 | Report Generation | 生成完整报告 |
| VQAT-034 | Diagnosis Visualization | 显示问题定位 |
| VQAT-035 | Evaluation Reproducibility | 支持评价复现 |
| VQAT-036 | Partial Evaluation | 支持部分评价 |
| VQAT-037 | Failed Evaluator | 隔离专项评价失败 |
| VQAT-038 | Recommendation Uncertainty | 标记不确定建议 |
| VQAT-039 | Evaluation Performance | 满足性能预算 |
| VQAT-040 | End-to-end Quality Workflow | 完整执行评价闭环 |

### 16.2 关键不变量

必须满足：

1. 未评价维度不能被默认为零分。
2. 置信度不能替代质量分数。
3. 所有建议必须关联证据或明确标记为实验性建议。
4. 用户锁定参数不能被自动修改。
5. 优化必须创建新的候选版本。
6. 评价结果必须绑定输入版本。
7. 质量门槛失败不能被综合平均分掩盖。
8. 不同评价 Profile 的分数不得未经说明直接比较。

---

## 17. 性能与资源治理

### 17.1 执行原则

综合评价属于分析任务，应采用独立调度和资源预算。

### 17.2 计算优化

支持：

- 专项评价并行。
- 结果增量聚合。
- Finding 索引。
- 根因缓存。
- Recommendation 缓存。
- Worker 执行。
- 取消和超时。
- 过期结果清理。

### 17.3 缓存身份

缓存 Key 至少包含：

- Scene Snapshot Identity。
- Evaluation Profile Version。
- Specialized Evaluator Versions。
- Aggregation Model Version。
- Dimension Mapping Version。
- Evidence Version。
- Renderer Output Version（适用时）。

### 17.4 性能隔离

不得让综合评价阻塞：

- 正常渲染。
- 用户交互。
- Scene Transaction。
- Runtime 生命周期。
- 动画调度。

---

## 18. 实施阶段

| 阶段 | 实施内容 | 交付物 |
|---|---|---|
| Phase 1 | 专项评价结果统一与维度映射 | Evaluation Integration |
| Phase 2 | 综合评分和质量门槛 | Quality Scoring Engine |
| Phase 3 | Finding 聚合与根因分析 | Visual Diagnosis Engine |
| Phase 4 | 优化建议与风险评估 | Recommendation Engine |
| Phase 5 | 优化验证闭环与报告 | Quality Optimization Workflow |

建议先完成结果统一、评分和门槛治理，再实施根因推断和建议生成。

---

## 19. 禁止事项

1. 禁止只输出单一视觉质量总分。
2. 禁止将不同评价器的原始分数直接平均。
3. 禁止将缺失维度视为零分。
4. 禁止将置信度作为质量分数。
5. 禁止使用高分掩盖严重缺陷。
6. 禁止忽略 ArtisticIntent。
7. 禁止将相关性直接认定为因果关系。
8. 禁止生成没有 Finding 或证据依据的确定性建议。
9. 禁止自动修改用户锁定参数。
10. 禁止覆盖原始 Scene Snapshot。
11. 禁止在不同输出环境之间进行无条件质量比较。
12. 禁止将优化前后分数变化直接解释为真实艺术质量提升。
13. 禁止把未经校准的分数区间描述为已验证的客观标准。
14. 禁止把 Proposed 规范描述为已经实现或经过实际验证的功能。

---

## 20. 架构决策记录（ADR）

### ADR-VQAT-001：专项评价与综合评价分离

决定：专项评价器只负责其定义范围内的评价，综合系统负责结果整合。

### ADR-VQAT-002：评分、置信度与覆盖度分离

决定：三个维度独立表达，不互相替代。

### ADR-VQAT-003：质量门槛独立于综合分数

决定：严重问题不能被其他维度的高分抵消。

### ADR-VQAT-004：Finding 采用根因和症状分层

决定：支持跨维度问题聚合和根因分析。

### ADR-VQAT-005：建议必须具有证据追踪

决定：每项建议必须关联 Finding、证据和上下文。

### ADR-VQAT-006：优化采用候选 Snapshot

决定：所有优化都通过新版本执行，不覆盖原始作品。

### ADR-VQAT-007：优化需要明确授权

决定：评价系统默认不执行作品修改。

### ADR-VQAT-008：优化效果必须重新评价

决定：优化前后使用可比条件重新评价，不能仅凭预期收益判断成功。

---

## 21. 验收标准

- [ ] 专项评价结果统一模型已建立。
- [ ] 评价维度映射具有版本治理。
- [ ] 评分方向得到正确处理。
- [ ] 综合评分具有可解释权重。
- [ ] 质量门槛独立运行。
- [ ] 严重缺陷不能被平均分抵消。
- [ ] 缺失和不适用维度处理正确。
- [ ] 置信度和覆盖度独立表达。
- [ ] Finding 聚合和去重机制已建立。
- [ ] 根因与症状能够区分。
- [ ] 影响范围能够分析。
- [ ] 优化建议能够关联 Finding 和证据。
- [ ] 建议风险和收益能够描述。
- [ ] 用户锁定参数受到保护。
- [ ] 优化过程采用候选 Snapshot。
- [ ] 优化后能够重新评价。
- [ ] 报告能够完整追踪输入、算法和证据。
- [ ] VQAT-001～040 测试已执行并形成质量证据。

---

## 22. 规范状态与冻结建议

当前状态：**Proposed**

建议冻结以下原则：

1. 视觉质量采用分层、多维评价。
2. 专项评价与综合评价分离。
3. 质量分数、置信度和覆盖度独立表达。
4. 质量门槛独立于综合分数。
5. Finding 必须支持跨维度聚合和根因分析。
6. 优化建议必须具备证据、风险和预期收益。
7. 用户创作意图和锁定参数优先。
8. 优化必须采用新 Snapshot。
9. 优化结果必须重新评价和验证。
10. 所有评价和建议均可追踪、可解释、可复现。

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
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价 | 已生成 |
| GAQ-11-09 | 视觉质量综合评分、诊断与优化建议 | 本篇完成 |
| GAQ-11-10 | 视觉质量评价基准集、专家评审与验证规范 | 待生成 |

**当前进度：9/10。**

下一篇：**GAQ-11-10《视觉质量评价基准集、专家评审与验证规范》**。完成后，GAQ-11 系列即全部生成。