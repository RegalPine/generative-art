# GAQ-06-06：自适应质量控制与动态性能降级规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-06 |
| 规范名称 | 自适应质量控制与动态性能降级规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-06 性能与资源管理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Runtime、Semantic Pipeline、Renderer、Worker、Frame Scheduler、Performance Controller |

---

## 1. 规范目标

### 1.1 建设目标

建立统一的自适应质量控制机制，使引擎能够根据设备能力、运行负载、帧时间、资源压力和用户质量偏好，动态调整渲染与计算质量。

核心目标：

1. 在不同设备和运行环境中保持稳定的交互体验。
2. 在性能压力出现时优先调整可降级的计算与渲染参数。
3. 在性能恢复后逐步恢复质量。
4. 防止频繁质量切换造成视觉抖动和性能振荡。
5. 保证自适应调整不会破坏场景语义和用户明确指定的视觉属性。
6. 建立可解释、可配置、可关闭的质量控制体系。
7. 为不同 Renderer 和设备提供统一的质量等级与能力映射。
8. 使性能优化与视觉质量之间形成可量化、可验证的权衡关系。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| User Intent First | 用户明确指定的视觉属性优先 |
| Quality Bounded | 质量调整必须具有上下界 |
| Performance Driven | 调整依据真实运行指标 |
| Semantic Preservation | 不得破坏场景语义 |
| Stable Adaptation | 避免频繁切换 |
| Reversible Adjustment | 支持恢复原始质量 |
| Explainable Decision | 每次调整均可解释 |
| Progressive Degradation | 优先采用渐进式降级 |
| Backend Neutrality | 质量策略不绑定具体 Renderer |
| Opt-in Control | 自动质量控制允许用户关闭 |

### 1.3 非目标

本规范不负责：

- 自动修改用户创作的几何定义。
- 自动修改用户明确指定的颜色和材质。
- 通过降低分辨率解决所有性能问题。
- 将帧率作为唯一的质量控制依据。
- 强制所有设备使用同一质量等级。
- 代替 GAQ-04 Renderer Selector。
- 代替 GAQ-06-01 性能预算管理。
- 使用不透明的机器学习模型决定质量参数。

---

## 2. 体系定位与职责边界

### 2.1 自适应质量控制架构

```text
Performance Monitor
        |
Performance Analyzer
        |
Quality Signal Aggregator
        |
Adaptive Quality Controller
        |
Quality Policy Engine
        |
Quality Decision Planner
        |
Quality Parameter Resolver
        |
Runtime / Pipeline / Renderer
        |
Quality Outcome Monitor
```

### 2.2 核心组件

| 组件 | 职责 |
|---|---|
| Performance Monitor | 收集帧时间、CPU/GPU、内存和队列指标 |
| Performance Analyzer | 分析当前性能状态 |
| Quality Signal Aggregator | 聚合性能、资源和设备信号 |
| Adaptive Quality Controller | 管理自适应控制周期 |
| Quality Policy Engine | 根据策略判断是否调整质量 |
| Quality Decision Planner | 生成质量调整计划 |
| Quality Parameter Resolver | 将质量等级映射为具体参数 |
| Quality Outcome Monitor | 验证调整后的性能与视觉效果 |

### 2.3 职责边界

Adaptive Quality Controller 负责决定质量调整方向，不直接修改 Renderer 内部状态。

Quality Parameter Resolver 负责将策略决策转换为各模块可执行的参数。

Renderer 负责验证参数支持情况并应用。

Runtime 负责协调参数更新、失效传播和必要的重新执行。

---

## 3. 质量模型

### 3.1 Quality Profile

Quality Profile 是一组具有明确边界的质量参数。

```ts
interface QualityProfile {
  profileId: string;
  name: string;

  level: QualityLevel;

  render: RenderQualitySettings;
  geometry: GeometryQualitySettings;
  pattern: PatternQualitySettings;
  motion: MotionQualitySettings;
  material: MaterialQualitySettings;

  metadata?: Record<string, unknown>;
}
```

### 3.2 QualityLevel

```ts
type QualityLevel =
  | "minimal"
  | "low"
  | "balanced"
  | "high"
  | "ultra"
  | "custom";
```

质量等级仅作为预设配置，不应被解释为跨设备完全相同的视觉质量保证。

### 3.3 质量维度

| 维度 | 可调参数示例 | 主要影响 |
|---|---|---|
| Resolution | Render Scale、Supersampling | 像素质量和 GPU 成本 |
| Geometry | Tessellation、Subdivision | 几何精细度 |
| Pattern | Instance Density、Pattern Detail | 图案密度 |
| Material | Shadow、Blur、Filter | 材质表现 |
| Texture | Resolution、Mipmap | 纹理质量 |
| Anti-aliasing | AA Level、Sample Count | 边缘质量 |
| Motion | Update Frequency | 动态更新成本 |
| Effects | Blur、Glow、Distortion | 后处理成本 |
| Composition | Culling、Visibility | 绘制范围 |
| Execution | Worker Parallelism、Batching | 计算和调度效率 |

### 3.4 质量维度边界

质量控制必须区分：

- 语义属性：场景本身表达的内容。
- 视觉属性：用户指定的颜色、形状、构图和材质。
- 实现参数：分辨率、细分级别、缓存策略和渲染路径。
- 执行参数：并行度、批处理和调度频率。

默认只允许自动调整明确标记为可降级的实现参数和执行参数。

---

## 4. Quality Parameter 分类

### 4.1 参数优先级

```ts
type QualityParameterPriority =
  | "user-locked"
  | "semantic-critical"
  | "visual-critical"
  | "adaptive"
  | "optional";
```

| 优先级 | 含义 | 是否自动调整 |
|---|---|---|
| user-locked | 用户显式锁定 | 禁止 |
| semantic-critical | 语义关键参数 | 禁止 |
| visual-critical | 视觉关键参数 | 默认禁止 |
| adaptive | 允许自适应 | 允许 |
| optional | 可选效果 | 优先降级 |

### 4.2 QualityParameterDescriptor

```ts
interface QualityParameterDescriptor {
  parameterId: string;
  domain: string;

  priority: QualityParameterPriority;

  defaultValue: number;
  minimumValue: number;
  maximumValue: number;

  step?: number;

  estimatedCostImpact?: number;
  estimatedQualityImpact?: number;

  supportedBackends?: string[];
}
```

### 4.3 参数约束

每个可调参数必须声明：

- 默认值。
- 最小值。
- 最大值。
- 合法调整步长。
- 参数所属维度。
- 对应的 Renderer 能力要求。
- 性能成本影响。
- 视觉质量影响。
- 是否支持动态调整。

未声明自适应能力的参数不得由控制器修改。

---

## 5. 性能信号与质量决策输入

### 5.1 信号分类

| 信号类别 | 指标 |
|---|---|
| Frame | Frame Duration、FPS、Frame Jitter |
| CPU | CPU Execution Time、Main Thread Blocking |
| GPU | GPU Execution Time、GPU Queue Pressure |
| Worker | Queue Wait、Task Duration、Worker Saturation |
| Memory | Estimated Memory、Budget Utilization |
| Renderer | Draw Calls、Pass Count、Resource Pressure |
| Pipeline | Semantic Stage Duration、Recompute Cost |
| Device | Capability Profile、Viewport、DPR |

### 5.2 QualitySignal

```ts
interface QualitySignal {
  signalId: string;
  category: string;

  value: number;
  unit: string;

  confidence:
    | "measured"
    | "estimated"
    | "unknown";

  timestamp: number;
}
```

只有具备有效测量可信度的信号才能用于对应的定量判断。

Unknown 信号不得被解释为零。

### 5.3 性能状态

```ts
type PerformanceCondition =
  | "healthy"
  | "degraded"
  | "critical"
  | "recovering"
  | "unknown";
```

状态含义：

| 状态 | 判断 |
|---|---|
| Healthy | 性能满足目标预算 |
| Degraded | 性能持续偏离目标 |
| Critical | 超出关键预算或出现严重资源压力 |
| Recovering | 性能正在恢复 |
| Unknown | 信号不足或不可信 |

### 5.4 性能状态判定

性能状态不能只依据瞬时 FPS。

至少考虑：

- 滚动时间窗口内的帧时间分布。
- 帧时间 P50、P95。
- 帧时间抖动。
- CPU/GPU 资源瓶颈。
- Worker 队列积压。
- 内存预算压力。
- 连续超预算时间。

建议初始观察窗口为 1～3 秒，实际参数应允许按设备和场景配置。

---

## 6. Quality Controller 状态机

### 6.1 状态定义

```ts
type QualityControllerState =
  | "disabled"
  | "initializing"
  | "monitoring"
  | "degrading"
  | "stable"
  | "recovering"
  | "suspended"
  | "failed";
```

### 6.2 状态转换

```text
Disabled
   |
Initializing
   |
Monitoring
   |
   +---- Healthy --------> Stable
   |
   +---- Degraded -------> Degrading
   |
   +---- Critical -------> Degrading
                              |
                              v
                            Stable
                              |
                         Performance
                           Recovery
                              |
                              v
                          Recovering
                              |
                         Quality Stable
                              |
                              v
                            Stable
```

### 6.3 状态约束

- Disabled 状态不允许自动修改质量参数。
- Suspended 状态暂停策略执行。
- Degrading 状态必须记录调整原因。
- Recovering 状态不得快速恢复所有参数。
- Failed 状态不得继续执行不可信的质量决策。
- 所有状态变化必须可观测。

---

## 7. 自适应降级策略

### 7.1 降级原则

降级顺序应综合性能瓶颈和视觉影响，而不是固定地从最低分辨率开始。

建议默认优先级：

1. 关闭可选后处理效果。
2. 降低非关键动态效果更新频率。
3. 减少可替代的几何细分。
4. 减少允许降级的图案细节。
5. 降低允许降级的纹理分辨率。
6. 降低渲染分辨率。
7. 减少允许降级的采样级别。
8. 使用经过验证的替代执行路径。

如果瓶颈不在某个维度，不应无条件调整该维度。

例如：

- CPU 瓶颈不应默认先降低 GPU 分辨率。
- GPU Fill-rate 瓶颈可以考虑降低分辨率或后处理成本。
- Worker 队列积压应优先优化任务调度。
- 内存压力应优先释放缓存和临时资源。

### 7.2 Degradation Action

```ts
interface QualityAdjustment {
  parameterId: string;

  previousValue: number;
  targetValue: number;

  reason: string;
  priority: number;

  reversible: boolean;
}
```

### 7.3 渐进式调整

每次质量调整应限制变化幅度。

不得在单次控制周期内从 Ultra 直接跳到 Minimal，除非出现明确的严重资源风险，且对应策略允许紧急降级。

### 7.4 降级代价

质量决策应考虑：

- 预计节省的 CPU 时间。
- 预计节省的 GPU 时间。
- 预计减少的内存。
- 对视觉效果的影响。
- 参数恢复成本。
- 参数调整引发的重新计算成本。

质量影响估算值必须标记为 Estimated，不得伪装为精确视觉质量分数。

---

## 8. 自适应恢复策略

### 8.1 恢复原则

恢复应比降级更加谨慎。

系统必须避免：

- 性能短暂改善后立即恢复全部质量。
- 恢复过程中再次触发降级。
- 高频切换相邻质量等级。
- 恢复用户已经锁定的参数。

### 8.2 恢复条件

恢复必须满足：

1. 性能指标连续处于目标范围。
2. 内存压力已解除或下降至安全范围。
3. Worker 队列不存在持续积压。
4. Renderer 能力满足目标质量参数。
5. 当前没有正在执行的降级事务。

### 8.3 Hysteresis

系统必须采用滞回机制。

例如：

- 性能连续低于目标阈值一段时间后才触发降级。
- 性能持续高于恢复阈值一段时间后才触发恢复。
- 恢复阈值应与降级阈值分离。

不得使用同一个临界阈值同时触发降级和恢复。

### 8.4 恢复步长

每次恢复只提升有限数量的参数或质量等级。

每次恢复后必须观察新的性能结果，再决定是否继续恢复。

---

## 9. 自适应策略引擎

### 9.1 Policy Model

```ts
interface QualityPolicy {
  policyId: string;
  enabled: boolean;

  targetFrameRate?: number;

  observationWindowMs: number;
  degradationDurationMs: number;
  recoveryDurationMs: number;

  cooldownMs: number;

  hysteresisRatio: number;

  minimumQuality: QualityLevel;
  maximumQuality: QualityLevel;
}
```

具体参数应根据设备和场景配置，不得将示例值作为所有设备的硬性保证。

### 9.2 Policy Evaluation

策略评估过程：

```text
Collect Signals
      |
Validate Signal Confidence
      |
Determine Performance Condition
      |
Identify Bottleneck
      |
Check User Locks
      |
Evaluate Quality Constraints
      |
Generate Adjustment Plan
      |
Validate Renderer Capabilities
      |
Apply Adjustment
      |
Observe Outcome
```

### 9.3 决策规则

决策引擎 V1.0 默认采用确定性规则系统。

规则必须：

- 有明确触发条件。
- 有明确参数范围。
- 有优先级。
- 有冷却时间。
- 有互斥或组合约束。
- 可记录决策原因。
- 可通过配置关闭。

不允许在 V1.0 中引入无法解释的黑盒质量控制模型作为核心决策机制。

---

## 10. Quality Decision Planner

### 10.1 规划模型

```ts
interface QualityDecisionPlan {
  planId: string;

  condition: PerformanceCondition;

  adjustments: QualityAdjustment[];

  estimatedPerformanceGain?: number;
  estimatedQualityLoss?: number;

  reasonCodes: string[];

  createdAt: number;
}
```

### 10.2 计划验证

应用前必须验证：

1. 参数存在。
2. 参数允许自适应。
3. 参数目标值合法。
4. Renderer 支持目标设置。
5. 参数之间不存在冲突。
6. 用户锁定约束得到满足。
7. 预算允许执行调整。
8. 调整不会破坏语义正确性。

### 10.3 原子应用

同一组相互依赖的参数必须作为一个质量事务应用。

事务失败时：

- 保留原有有效配置。
- 回滚可回滚的参数。
- 记录失败原因。
- 不得报告质量调整成功。

---

## 11. 六层语义体系集成

### 11.1 Geometry Layer

允许：

- 调整允许降级的细分级别。
- 使用经过验证的低精度近似几何。
- 减少冗余派生几何计算。

禁止：

- 改变用户定义的基本几何语义。
- 擅自删除关键几何结构。
- 改变具有明确设计意义的几何比例。

### 11.2 Pattern Layer

允许：

- 调整可降级的图案细节。
- 降低非关键实例密度。
- 合并视觉上允许合并的重复结构。

禁止：

- 改变图案的核心生成规则。
- 破坏具有语义意义的排列关系。
- 擅自改变用户指定的随机种子和确定性结果。

### 11.3 Layout Layer

默认不允许自动改变核心布局结果。

可以在明确声明允许时：

- 降低布局辅助计算频率。
- 复用已验证的布局结果。
- 延迟非关键布局更新。

不得通过自动降级改变用户明确指定的构图。

### 11.4 Motion Layer

允许：

- 降低非关键动画更新频率。
- 合并相邻的中间状态计算。
- 使用经过验证的插值简化策略。

不得：

- 改变动画的语义持续时间。
- 擅自修改用户指定的运动轨迹。
- 破坏确定性时间模型。

### 11.5 Color Layer

默认不允许自动改变：

- 用户指定的颜色值。
- 调色板定义。
- 色彩空间。
- 颜色分配规则。

允许优化颜色计算缓存和重复插值计算。

### 11.6 Material Layer

允许：

- 关闭可选阴影。
- 降低非关键纹理细节。
- 关闭可选滤镜。
- 降低非关键后处理复杂度。

不得静默修改核心材质表达。

---

## 12. Renderer 适配

### 12.1 Backend Quality Mapping

Quality Profile 必须经过 Renderer Adapter 转换。

```ts
interface RendererQualityAdapter {
  supports(
    profile: QualityProfile
  ): boolean;

  resolve(
    profile: QualityProfile
  ): Promise<ResolvedRendererQuality>;

  apply(
    quality: ResolvedRendererQuality
  ): Promise<void>;
}
```

### 12.2 Canvas2D

重点支持：

- 绘制路径简化。
- 缓存复用。
- 图像分辨率调整。
- 非关键阴影和滤镜关闭。
- 非关键更新频率调整。

不得假设 Canvas2D 所有内部渲染成本都可直接测量。

### 12.3 WebGL

重点支持：

- Draw Call 控制。
- Shader Variant 控制。
- Texture Resolution。
- Render Target Resolution。
- Overdraw 优化。
- 可选后处理关闭。

### 12.4 WebGPU

重点支持：

- Pipeline 复用。
- BindGroup 复用。
- Texture 与 Buffer 预算控制。
- Render Pass 优化。
- Compute Workload 调整。
- 可选效果降级。

### 12.5 Backend Capability

质量参数必须经过 Capability 验证。

不支持的参数不得被静默忽略，应返回明确的支持状态：

```ts
type QualityCapabilityStatus =
  | "native"
  | "emulated"
  | "partial"
  | "unsupported";
```

---

## 13. 与 Renderer Selector 的关系

Renderer Selector 负责选择后端。

Adaptive Quality Controller 负责调整质量。

两者职责不可混淆。

```text
Renderer Selector
      |
Select Backend
      |
Renderer Initialization
      |
Adaptive Quality Controller
      |
Quality Profile Resolution
      |
Renderer Execution
```

在严重资源压力或后端能力不足时，质量控制器可以提出 Renderer 切换建议，但不能直接绕过 Renderer Selector。

Renderer 切换必须遵守 GAQ-04-05 的选择、回退和事务更新契约。

---

## 14. 与 Runtime 和 Frame Scheduler 的关系

### 14.1 Runtime 集成

质量配置属于 Runtime 可管理配置的一部分。

质量参数变更必须通过 Runtime 配置事务提交。

不得直接修改正在使用的不可变配置 Snapshot。

### 14.2 Frame Boundary

对于影响渲染状态的参数，应优先在安全的 Frame Boundary 应用。

避免在一帧渲染过程中改变共享的 Renderer 状态。

### 14.3 Pipeline Invalidation

质量参数变化应映射到明确的失效范围：

| 参数变化 | 可能失效范围 |
|---|---|
| Geometry Detail | Geometry、Render Graph |
| Pattern Density | Pattern、Layout、Render Graph |
| Motion Update Rate | Motion、Frame |
| Texture Resolution | Texture、Material、Render Graph |
| Render Scale | Output、Viewport、Render Targets |
| Post-processing | Material、Render Graph |
| Cache Policy | Cache，不一定触发重新渲染 |

不得因无关参数变化触发完整 Semantic Pipeline 重算。

---

## 15. 用户质量偏好与控制接口

### 15.1 Quality Preference

```ts
type QualityControlMode =
  | "manual"
  | "adaptive"
  | "performance-first"
  | "quality-first";
```

| 模式 | 行为 |
|---|---|
| Manual | 用户完全控制质量 |
| Adaptive | 根据运行指标动态调整 |
| Performance-first | 优先维持性能目标 |
| Quality-first | 优先保持高质量，必要时才降级 |

### 15.2 用户锁定

用户显式锁定的参数具有最高优先级。

锁定状态必须被保存在 Quality Configuration 中。

### 15.3 公共 API

```ts
interface QualityController {
  setMode(mode: QualityControlMode): void;

  setProfile(profile: QualityProfile): Promise<void>;

  lockParameter(parameterId: string): void;

  unlockParameter(parameterId: string): void;

  suspend(): void;
  resume(): void;

  getCurrentProfile(): QualityProfile;

  getState(): QualityControllerState;

  getLastDecision(): QualityDecisionPlan | undefined;
}
```

### 15.4 决策透明性

每次自动调整至少提供：

- 调整前参数。
- 调整后参数。
- 触发信号。
- 性能状态。
- 决策规则。
- 预计影响。
- 实际观测结果。

---

## 16. 质量稳定性与振荡控制

### 16.1 振荡风险

典型问题：

- 分辨率在两个档位之间反复切换。
- 后处理反复开启和关闭。
- 几何细分频繁变化。
- 性能恢复和质量降级互相触发。
- 不同质量策略产生冲突。

### 16.2 防振荡机制

必须实现：

1. Hysteresis。
2. Cooldown。
3. Minimum Dwell Time。
4. Adjustment Step Limit。
5. Consecutive Signal Validation。
6. Policy Priority。
7. Parameter Conflict Resolution。
8. Recovery Rate Limit。

### 16.3 参数冷却

同一参数在一次调整后，应经过最短观察时间才能再次自动调整。

紧急资源保护策略可以覆盖普通冷却，但必须记录原因。

### 16.4 最小驻留时间

质量等级切换后必须保持一段最小稳定时间。

该时间不适用于明确的资源安全保护和设备丢失恢复。

---

## 17. 可观测性与诊断

### 17.1 Quality Metrics

建议指标：

```text
gaq.quality.current_level
gaq.quality.adjustment_count
gaq.quality.degradation_count
gaq.quality.recovery_count
gaq.quality.adjustment_duration
gaq.quality.parameter_changes
gaq.quality.controller_state
gaq.quality.decision_rejections
gaq.quality.oscillation_count
gaq.quality.estimated_performance_gain
gaq.quality.estimated_visual_loss
```

### 17.2 Decision Event

```ts
interface QualityDecisionEvent {
  eventId: string;
  planId: string;

  previousLevel: QualityLevel;
  currentLevel: QualityLevel;

  condition: PerformanceCondition;
  reasonCodes: string[];

  adjustments: QualityAdjustment[];

  timestamp: number;
}
```

### 17.3 诊断要求

诊断必须支持：

- 当前质量等级。
- 当前自适应模式。
- 参数锁定状态。
- 最近一次质量调整。
- 调整原因。
- 调整成功或失败。
- 性能变化趋势。
- 恢复过程。
- 控制器状态。

诊断数据不得无界积累。

---

## 18. 错误模型

| 错误码 | 含义 |
|---|---|
| GAQ-ADQ-001 | Quality Profile Invalid |
| GAQ-ADQ-002 | Quality Parameter Unsupported |
| GAQ-ADQ-003 | User Locked Parameter |
| GAQ-ADQ-004 | Quality Adjustment Failed |
| GAQ-ADQ-005 | Quality Transaction Failed |
| GAQ-ADQ-006 | Performance Signal Invalid |
| GAQ-ADQ-007 | Quality Policy Conflict |
| GAQ-ADQ-008 | Quality Profile Out Of Range |
| GAQ-ADQ-009 | Quality Recovery Failed |
| GAQ-ADQ-010 | Quality Controller Failed |
| GAQ-ADQ-011 | Quality Capability Mismatch |
| GAQ-ADQ-012 | Quality Adjustment Rejected |

错误必须包含：

- 错误码。
- 参数或 Profile 标识。
- 当前控制器状态。
- 触发原因。
- 是否允许重试。
- 是否需要回退。

---

## 19. 测试与验收

### 19.1 测试场景

- 不同质量等级之间的切换。
- CPU 瓶颈下的自适应策略。
- GPU 瓶颈下的自适应策略。
- Worker 队列积压时的质量调整。
- 内存压力下的缓存和资源降级。
- 性能恢复后的逐步恢复。
- 用户锁定参数保护。
- Renderer 切换后的质量参数映射。
- 参数不支持时的安全回退。
- 长时间运行下的振荡控制。
- Adaptive Mode 关闭后的行为。
- 质量事务失败后的状态恢复。

### 19.2 验收标准

| 编号 | 验收要求 |
|---|---|
| ADQ-001 | Quality Profile 具有明确版本和身份 |
| ADQ-002 | Quality Level 定义完整 |
| ADQ-003 | 所有可调参数具有上下界 |
| ADQ-004 | 用户锁定参数不会被自动修改 |
| ADQ-005 | 未声明可调的参数不会被修改 |
| ADQ-006 | 性能信号包含可信度 |
| ADQ-007 | Unknown 信号不会被解释为零 |
| ADQ-008 | 性能状态由时间窗口和多维信号判断 |
| ADQ-009 | CPU 与 GPU 瓶颈能够区分 |
| ADQ-010 | Worker 队列压力能够进入决策输入 |
| ADQ-011 | 内存压力能够进入决策输入 |
| ADQ-012 | 降级策略具有优先级 |
| ADQ-013 | 单次调整具有步长限制 |
| ADQ-014 | 恢复过程采用滞回机制 |
| ADQ-015 | 恢复速度受到限制 |
| ADQ-016 | 控制器具有完整状态机 |
| ADQ-017 | Disabled 状态不会执行自动调整 |
| ADQ-018 | Suspended 状态不会执行策略 |
| ADQ-019 | 每次调整具有明确原因 |
| ADQ-020 | 参数冲突能够被检测 |
| ADQ-021 | 质量调整能够原子应用 |
| ADQ-022 | 事务失败能够恢复有效配置 |
| ADQ-023 | Renderer Capability 能够约束参数映射 |
| ADQ-024 | Renderer 切换遵循 Renderer Selector 契约 |
| ADQ-025 | Pipeline 失效范围得到正确限制 |
| ADQ-026 | 六层语义边界得到保护 |
| ADQ-027 | 用户明确指定的色彩属性不会被自动修改 |
| ADQ-028 | 用户明确指定的构图不会被自动修改 |
| ADQ-029 | 长时间运行不存在持续质量振荡 |
| ADQ-030 | 性能恢复后质量能够逐步恢复 |
| ADQ-031 | 质量调整前后具有可观测记录 |
| ADQ-032 | 自适应控制关闭后恢复手动控制 |
| ADQ-033 | 不支持的质量参数不会被静默忽略 |
| ADQ-034 | 质量调整不会破坏 Renderer Conformance |
| ADQ-035 | 自动质量控制不会改变用户定义的随机种子 |

### 19.3 质量回归验证

必须建立固定场景集，对不同质量等级执行：

- 图像质量比较。
- 结构一致性验证。
- 颜色一致性验证。
- 几何偏差验证。
- 动画时间一致性验证。
- 性能指标对比。
- 恢复前后结果一致性验证。

质量降级允许存在经过声明的视觉差异，但不得出现未定义的语义变化。

---

## 20. 分阶段实施计划

### M1：质量模型与参数体系

- 建立 Quality Profile。
- 建立 Quality Level。
- 建立 Quality Parameter Descriptor。
- 建立参数优先级。
- 建立用户锁定机制。

**完成标准：** 质量参数具有统一描述和约束。

### M2：性能信号与策略引擎

- 集成 Performance Monitor。
- 建立 Quality Signal Aggregator。
- 建立 Performance Condition。
- 实现确定性规则引擎。
- 建立 Quality Decision Planner。

**完成标准：** 能够依据有效性能信号生成可解释的调整计划。

### M3：降级与恢复执行

- 实现渐进式降级。
- 实现 Hysteresis。
- 实现 Cooldown。
- 实现 Minimum Dwell Time。
- 实现质量事务。
- 实现逐步恢复。

**完成标准：** 自适应质量调整稳定、可回滚、可恢复。

### M4：六层与 Renderer 集成

- 集成六层语义参数。
- 建立 Renderer Quality Adapter。
- 集成 Canvas2D。
- 集成 WebGL。
- 集成 WebGPU。
- 集成 Runtime 与 Frame Scheduler。

**完成标准：** 质量控制能够跨后端工作且不破坏语义边界。

### M5：诊断与验证

- 建立 Quality Decision Diagnostics。
- 建立视觉质量基准。
- 建立质量等级回归测试。
- 建立性能与质量联合报告。
- 接入 CI 质量门禁。

**完成标准：** 自适应质量系统可观测、可验证、可回归。

---

## 21. 架构禁止事项

禁止：

1. 将 FPS 作为唯一质量控制指标。
2. 无视 CPU/GPU 瓶颈差异。
3. 自动修改用户锁定的参数。
4. 自动修改用户明确指定的颜色和构图。
5. 静默改变几何和图案语义。
6. 将质量等级当成跨设备统一的绝对视觉标准。
7. 单次调整跨越多个质量等级。
8. 使用相同阈值触发降级和恢复。
9. 在没有观察窗口的情况下响应瞬时性能波动。
10. 频繁切换质量参数。
11. 将质量调整直接写入用户原始创作数据。
12. 绕过 Runtime 配置事务修改参数。
13. 绕过 Renderer Selector 更换后端。
14. 将不支持的参数静默忽略。
15. 使用不可解释的黑盒模型作为 V1.0 核心决策依据。
16. 在性能恢复后立即恢复所有质量参数。
17. 将预计性能收益当成实测结果。
18. 通过持续降低质量掩盖底层架构缺陷。

---

## 22. 架构决策记录

### ADR-ADQ-001：独立质量控制器

**决策：** 自适应质量控制作为独立模块，不与 Renderer Selector 合并。

### ADR-ADQ-002：参数优先级体系

**决策：** 建立 User Locked、Semantic Critical、Visual Critical、Adaptive 和 Optional 五级参数优先级。

### ADR-ADQ-003：规则驱动决策

**决策：** V1.0 采用确定性规则引擎，确保决策可解释和可测试。

### ADR-ADQ-004：滞回与冷却

**决策：** 降级和恢复必须采用滞回、冷却和最小驻留时间。

### ADR-ADQ-005：质量事务

**决策：** 相互依赖的质量参数必须通过事务方式应用。

### ADR-ADQ-006：语义保护

**决策：** 自动质量控制不得破坏用户定义的几何、构图、颜色和材质语义。

### ADR-ADQ-007：质量决策可观测

**决策：** 每次自动调整必须具有可追踪的决策原因和结果记录。

---

## 23. 冻结建议

建议冻结以下架构基线：

1. 独立 Adaptive Quality Controller。
2. 统一 Quality Profile。
3. Quality Parameter Priority。
4. Performance Condition 状态模型。
5. 确定性规则驱动策略引擎。
6. Quality Decision Planner。
7. 原子质量参数更新。
8. 渐进式降级与恢复。
9. Hysteresis、Cooldown 和 Minimum Dwell Time。
10. 用户锁定和语义保护机制。
11. Renderer Quality Adapter。
12. Quality Decision Diagnostics。

以上决策为 V1.0 Proposed 基线，完成实现和验收后再进入 Frozen 状态。

---

## 24. 最终规范结论

GAQ-06-06 建立了 Generative Geometric Art Engine 的自适应质量控制体系。

该体系以性能信号为依据，以质量参数为控制对象，以用户意图和语义完整性为边界，以可解释的策略规则为决策基础。

其核心不是单纯降低视觉质量以换取帧率，而是在不同运行条件下寻找性能与视觉质量之间的合理平衡。

**最终原则：性能可以自适应，质量必须有边界，语义不可被牺牲，调整必须可解释，恢复必须可验证。**