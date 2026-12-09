# GAQ-11-06：动态视觉、运动节奏与时间连续性评价规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-11-06 |
| 文档名称 | 动态视觉、运动节奏与时间连续性评价规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-11 视觉质量与艺术评价 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 上游规范 | GAQ-02-04、GAQ-03-01、GAQ-04-08、GAQ-05-01、GAQ-09-07、GAQ-11-01 |
| 下游规范 | GAQ-11-07、GAQ-11-08、GAQ-11-09、GAQ-11-10 |

---

## 1. 目的

本规范定义生成式几何艺术的动态视觉质量评价模型，建立运动表现、时间组织、连续性、节奏和动态构图的评价方法。

动态艺术不是静态画面的简单连续播放。运动会改变对象的空间关系、视觉层次、色彩关系、材质表现和整体构图。

一个动态作品即使每一帧单独看来都很优秀，也可能因为时间组织不当而产生：

- 运动突变。
- 速度不稳定。
- 视觉焦点混乱。
- 运动轨迹不自然。
- 周期衔接不连续。
- 多对象运动冲突。
- 动态构图失衡。
- 闪烁和视觉疲劳。

本规范重点解决：

1. 如何评价动态作品的运动质量。
2. 如何评价时间连续性。
3. 如何评价速度、加速度和运动节奏。
4. 如何评价运动轨迹与空间路径。
5. 如何评价多对象运动之间的协调性。
6. 如何评价动态构图与视觉焦点变化。
7. 如何评价循环动画的首尾衔接。
8. 如何识别抖动、闪烁、跳变和运动伪影。
9. 如何评价动态色彩和材质变化。
10. 如何将时间维度的客观指标与艺术表现评价结合。

核心原则：

**动态视觉质量不仅取决于运动是否平滑，更取决于运动是否具有清晰的时间结构、合理的变化节奏和符合设计意图的视觉表达。**

## 2. 评价范围与边界

### 2.1 评价范围

本规范覆盖：

- Motion Quality。
- Temporal Continuity。
- Motion Smoothness。
- Velocity Profile。
- Acceleration Profile。
- Motion Rhythm。
- Motion Trajectory。
- Motion Coordination。
- Temporal Composition。
- Visual Focus Movement。
- Temporal Stability。
- Loop Continuity。
- Dynamic Color。
- Dynamic Material。
- Temporal Visual Artifacts。

### 2.2 与其他规范的关系

| 内容 | 负责规范 |
|---|---|
| Motion Layer 领域模型 | GAQ-02-04 |
| Motion 执行与时间驱动 | GAQ-02-04 |
| Frame Scheduler | GAQ-04-08 |
| Worker 任务调度 | GAQ-05 系列 |
| 静态视觉评价 | GAQ-11-01～GAQ-11-05 |
| 动态视觉回归测试 | GAQ-09-07 |
| 整体艺术表现 | GAQ-11-07 |

本规范评价动态视觉结果，不重新定义 Motion Layer 的运动算法，也不替代 Frame Scheduler 的帧执行治理。

### 2.3 运动正确性与动态质量

**Motion Correctness**

- 时间输入合法。
- 运动状态转换正确。
- 运动参数有效。
- 运动计算符合定义。
- 固定输入与时间能够产生可复现结果。
- 运动状态符合生命周期契约。

**Motion Visual Quality**

- 运动是否清晰。
- 运动是否连续。
- 速度变化是否合理。
- 节奏是否具有组织性。
- 多对象运动是否协调。
- 动态构图是否稳定。
- 运动是否符合艺术表达意图。

运动计算正确不代表动态视觉质量优秀。

## 3. 动态视觉评价本体

### 3.1 Temporal Evaluation Target

```ts
interface TemporalEvaluationTarget {
  targetId: string;

  sceneSnapshotId: string;

  motionLayerVersion: string;

  startTime: number;

  endTime: number;

  sampleTimes: number[];

  frameRate?: number;

  evaluationProfileId: string;

  loopDescriptor?: LoopDescriptor;
}
```

时间单位必须统一。建议内部使用秒作为标准时间单位，并明确区分 Animation Time、Wall Clock Time 和 Simulation Time。

### 3.2 Motion Evaluation Subject

```ts
interface MotionEvaluationSubject {
  subjectId: string;

  elementId: string;

  motionTrackIds: string[];

  initialState?: Record<string, unknown>;

  expectedBehavior?: string[];

  importance?: number;
}
```

### 3.3 Motion Sample

```ts
interface MotionSample {
  subjectId: string;

  timestamp: number;

  position?: Vector2;

  rotation?: number;

  scale?: Vector2;

  opacity?: number;

  color?: ColorValue;

  bounds?: Bounds2D;
}
```

Motion Sample 是评价数据，不要求 Motion Layer 必须以该结构作为内部执行模型。

### 3.4 Temporal Evaluation Result

```ts
interface TemporalEvaluationResult {
  targetId: string;

  dimensions: TemporalDimensionResult[];

  motionAnalysis?: MotionAnalysisResult;

  rhythmAnalysis?: RhythmAnalysisResult;

  continuityAnalysis?: ContinuityAnalysisResult;

  findings: QualityFinding[];

  evidence: QualityEvidence[];

  limitations: string[];
}
```

结果必须绑定评价时间范围、采样策略和输入版本。

## 4. 动态视觉质量维度

### 4.1 一级评价维度

| 编号 | 维度 | 英文名称 | 评价重点 |
|---|---|---|---|
| MOT-01 | 运动清晰度 | Motion Clarity | 运动是否容易感知 |
| MOT-02 | 时间连续性 | Temporal Continuity | 时间变化是否连续 |
| MOT-03 | 运动平滑性 | Motion Smoothness | 位置和属性变化是否平滑 |
| MOT-04 | 速度结构 | Velocity Structure | 速度变化是否合理 |
| MOT-05 | 加速度结构 | Acceleration Structure | 加速度变化是否合理 |
| MOT-06 | 运动轨迹 | Motion Trajectory | 路径形态与运动方向 |
| MOT-07 | 运动节奏 | Motion Rhythm | 时间变化的节奏组织 |
| MOT-08 | 多对象协调 | Motion Coordination | 多对象运动关系 |
| MOT-09 | 动态构图 | Temporal Composition | 构图随时间的变化 |
| MOT-10 | 动态焦点 | Dynamic Visual Focus | 视觉注意力变化 |
| MOT-11 | 时间稳定性 | Temporal Stability | 是否存在非预期抖动 |
| MOT-12 | 循环连续性 | Loop Continuity | 循环边界是否自然 |
| MOT-13 | 动态色彩 | Dynamic Color Quality | 色彩随时间变化的质量 |
| MOT-14 | 动态材质 | Dynamic Material Quality | 材质随时间变化的质量 |
| MOT-15 | 动态艺术表达 | Dynamic Artistic Expression | 运动与艺术意图的匹配 |

## 5. 时间模型与评价采样

### 5.1 时间概念

必须区分：

| 时间类型 | 定义 | 评价用途 |
|---|---|---|
| Wall Clock Time | 真实时钟时间 | 运行环境与延迟 |
| Animation Time | 动画逻辑时间 | 运动状态评价 |
| Simulation Time | 模拟时间 | 物理或状态演化 |
| Frame Time | 帧时间 | 帧执行分析 |
| Presentation Time | 实际呈现时间 | 播放体验分析 |

不得使用 Wall Clock Time 代替 Animation Time 进行运动语义评价。

### 5.2 评价时间范围

支持：

- Single Interval。
- Full Animation。
- Selected Interval。
- Loop Cycle。
- Transition Segment。
- Event-driven Segment。

### 5.3 采样策略

支持：

- Uniform Temporal Sampling。
- Adaptive Temporal Sampling。
- Event-based Sampling。
- Keyframe Sampling。
- Boundary Sampling。
- Motion-change Sampling。

评价报告必须记录采样策略和采样数量。

### 5.4 采样局限

采样可能遗漏快速变化和短时异常。

因此：

- 对高频运动应提高采样率。
- 对关键帧边界增加采样。
- 对循环边界单独采样。
- 对突变和事件增加局部采样。
- 对无法观察的时间区间明确标记。

不能将低采样率下未发现异常解释为不存在异常。

## 6. 时间连续性评价

### 6.1 Temporal Continuity

评价运动对象的属性是否随时间连续变化。

主要检查：

- Position Continuity。
- Rotation Continuity。
- Scale Continuity。
- Opacity Continuity。
- Color Continuity。
- Material Continuity。
- Path Continuity。

### 6.2 Position Continuity

位置变化应根据运动类型判断是否符合预期。

对于普通连续运动，位置跳变可能构成异常。

对于传送、切换、离散动画或刻意跳跃，位置不连续可能是设计意图。

### 6.3 Rotation Continuity

旋转角度必须考虑角度周期性。

例如，359° 到 0° 不一定代表实际发生了 359° 的反向旋转。

评价应考虑：

- Angle Wrapping。
- Rotation Direction。
- Angular Velocity。
- Rotation Discontinuity。

### 6.4 Scale Continuity

检查：

- 尺度突变。
- 非预期缩放跳跃。
- X/Y 比例变化。
- 缩放中心偏移。
- 负缩放和镜像变化。

### 6.5 Property Continuity

对于颜色、透明度和材质参数，应按参数自身语义判断连续性。

不能对所有属性使用相同的差分和阈值。

## 7. 运动平滑性评价

### 7.1 Motion Smoothness

运动平滑性关注运动属性随时间变化的连续程度。

评价内容：

- Position Smoothness。
- Velocity Smoothness。
- Acceleration Smoothness。
- Angular Smoothness。
- Scale Smoothness。
- Path Smoothness。

### 7.2 速度估计

离散位置采样可用于估计速度：

\[
v_i=\frac{p_{i+1}-p_i}{t_{i+1}-t_i}
\]

对于二维位置：

\[
v_i=(v_{x,i},v_{y,i})
\]

### 7.3 加速度估计

\[
a_i=\frac{v_{i+1}-v_i}{t_{i+1}-t_i}
\]

离散差分可能放大采样噪声。

评价报告必须记录采样间隔、差分方法和滤波策略。

### 7.4 Jerk

Jerk 表示加速度随时间的变化率。

\[
j(t)=\frac{da(t)}{dt}
\]

Jerk 可以辅助识别突然的运动变化。

但不能要求所有艺术运动都必须最小化 Jerk。

机械、震荡、冲击和爆发式运动可能需要明显的加速度变化。

### 7.5 Smoothness 与 Expressiveness

必须区分：

- 非预期运动抖动。
- 有意震动。
- 节奏性跳跃。
- 机械运动。
- 脉冲运动。
- 爆发式运动。

平滑性是上下文相关指标，不是无条件越高越好。

## 8. 速度与加速度结构

### 8.1 Velocity Profile

评价速度随时间的变化方式。

包括：

- Constant Speed。
- Accelerating。
- Decelerating。
- Ease-in。
- Ease-out。
- Ease-in-out。
- Pulsating。
- Oscillating。
- Irregular。

### 8.2 Velocity Consistency

对目标为匀速的运动，评价速度偏差。

对目标为变速的运动，评价其是否符合设计的速度曲线。

### 8.3 Acceleration Profile

评价：

- 加速度方向。
- 加速度幅度。
- 加速度变化。
- 运动阶段转换。
- 速度曲线与设计意图匹配。

### 8.4 Motion Phase

建议将复杂运动分解为：

- Preparation。
- Acceleration。
- Main Movement。
- Deceleration。
- Settling。
- Recovery。

该分解仅作为可选分析模型，不强制所有动画采用相同阶段。

## 9. 运动轨迹评价

### 9.1 Motion Trajectory

评价对象运动路径的空间质量。

包括：

- Path Smoothness。
- Path Curvature。
- Path Continuity。
- Path Consistency。
- Path Complexity。
- Path-to-Composition Relationship。

### 9.2 Curvature

对于参数化曲线，可使用曲率辅助分析：

\[
\kappa=
\frac{|x'y''-y'x''|}
{(x'^2+y'^2)^{3/2}}
\]

对于退化路径、零速度区间和离散采样，应采用适当的数值处理。

### 9.3 Trajectory Findings

识别：

- Unexpected Path Discontinuity。
- Sharp Direction Change。
- Path Oscillation。
- Path Boundary Collision。
- Trajectory Drift。
- Unintended Self-intersection。
- Excessive Path Complexity。

轨迹自交不必然是缺陷，应依据运动语义和艺术意图判断。

## 10. 运动节奏评价

### 10.1 Motion Rhythm

运动节奏是动态作品中运动变化的时间组织方式。

包括：

- 运动重复。
- 运动间隔。
- 速度变化。
- 停顿。
- 加速与减速。
- 周期性。
- 多对象运动交替。

### 10.2 Rhythm Pattern

可识别：

- Regular Rhythm。
- Accelerating Rhythm。
- Decelerating Rhythm。
- Alternating Rhythm。
- Syncopated Rhythm。
- Cyclic Rhythm。
- Irregular Rhythm。
- Layered Rhythm。

### 10.3 Temporal Density

评价单位时间内运动事件的密度。

\[
D_t=\frac{N_e}{T}
\]

其中：

- \(N_e\) 为指定时间段内的有效运动事件数量。
- \(T\) 为时间长度。

事件数量必须基于明确的事件定义。

### 10.4 Pause and Rest

停顿是时间节奏的重要组成部分。

评价：

- Pause Duration。
- Pause Placement。
- Pause Consistency。
- Pause-to-Movement Ratio。

停顿可能强化视觉焦点，不应被默认视为运动不足。

### 10.5 Rhythm Consistency

评价重复运动是否具有稳定节奏。

对于有意变化的节奏，应依据目标节奏模型判断，而不是强制周期完全相同。

## 11. 多对象运动协调

### 11.1 Motion Coordination

评价多个对象之间的运动关系。

包括：

- Synchronization。
- Phase Relationship。
- Direction Relationship。
- Speed Relationship。
- Spatial Separation。
- Motion Hierarchy。
- Group Motion。
- Relative Timing。

### 11.2 Synchronization

可分析对象之间的时间同步程度。

但同步不等于协调。

不同对象可以通过错位、交替、延迟和反向运动形成有效的动态关系。

### 11.3 Phase Relationship

对于周期性运动，可以评价：

- Same Phase。
- Opposite Phase。
- Fixed Phase Offset。
- Variable Phase Offset。

### 11.4 Motion Hierarchy

评价主要运动与次要运动之间是否具有清晰层次。

检查：

- 主运动是否突出。
- 次要运动是否干扰主体。
- 背景运动是否过度活跃。
- 多个焦点是否产生竞争。
- 群体运动是否形成可辨识结构。

### 11.5 Collision and Overlap

评价运动对象之间的空间交互。

是否需要避免碰撞取决于场景语义。

不能将所有对象重叠都视为缺陷。

## 12. 动态构图与视觉焦点

### 12.1 Temporal Composition

静态构图评价画面在某个时间点的空间组织。

动态构图进一步评价：

- 构图如何变化。
- 主体如何移动。
- 负空间如何变化。
- 视觉重心如何移动。
- 对象之间的空间关系如何演化。

### 12.2 Composition Stability

评价构图是否保持目标稳定程度。

对于静态背景和固定主体，构图漂移可能是问题。

对于流动、扩散和旋转作品，构图变化可能正是主要艺术表达。

### 12.3 Dynamic Visual Focus

评价视觉焦点在时间上的变化。

包括：

- Focus Position。
- Focus Duration。
- Focus Transition。
- Focus Competition。
- Focus Stability。

### 12.4 Temporal Hierarchy

检查主要对象和次要对象是否在不同时间阶段形成清晰层次。

动态焦点可以变化，但变化应符合设计意图。

## 13. 时间稳定性与视觉伪影

### 13.1 Temporal Stability

评价运动是否存在非预期的时间波动。

包括：

- Position Jitter。
- Rotation Jitter。
- Scale Jitter。
- Opacity Flicker。
- Color Flicker。
- Texture Flicker。
- Frame Instability。

### 13.2 Flicker

闪烁可能来自：

- 颜色快速变化。
- 透明度快速变化。
- 高频细节变化。
- 亚像素位置变化。
- 抗锯齿差异。
- 帧间采样不稳定。
- 资源加载变化。

必须区分设计性闪烁和非预期渲染伪影。

### 13.3 Temporal Aliasing

当运动变化频率超过采样和显示条件能够稳定表达的范围时，可能产生时间混叠。

评价应结合：

- 运动频率。
- 采样频率。
- 实际呈现帧率。
- 对象空间频率。
- 显示环境。

### 13.4 Dropped Frame

Dropped Frame 属于运行时与呈现质量问题。

应与运动语义评价分开报告。

运动时间线可以正确，但实际播放仍可能由于帧丢失产生不连续。

### 13.5 Jitter 与 Dropped Frame 的边界

| 现象 | 主要归属 |
|---|---|
| 运动轨迹自身抖动 | Motion Quality |
| 时间采样不稳定 | Temporal Sampling |
| 帧提交延迟 | Renderer Runtime |
| 实际呈现帧丢失 | Presentation Quality |
| 色彩在连续帧中异常变化 | Temporal Color Quality |
| 纹理细节闪烁 | Temporal Rendering Quality |

## 14. 循环动画质量

### 14.1 Loop Continuity

循环动画必须评价循环边界。

检查：

- Position Continuity。
- Rotation Continuity。
- Scale Continuity。
- Opacity Continuity。
- Color Continuity。
- Material Continuity。
- Velocity Continuity。
- Visual Composition Continuity。

### 14.2 Loop Boundary

对于循环区间 \([t_0,t_1]\)，必须明确：

- 起始状态。
- 结束状态。
- 时间区间是否包含终点。
- 播放器如何处理循环边界。
- 是否重复首帧。

### 14.3 Loop State

对于要求状态连续的循环：

\[
S(t_0)\approx S(t_1)
\]

其中 S 表示评价所需的视觉状态。

### 14.4 Velocity Continuity

位置相同不代表循环自然。

还应评价：

\[
v(t_0)\approx v(t_1)
\]

对于要求加速度连续的运动，可以进一步检查：

\[
a(t_0)\approx a(t_1)
\]

这些要求应根据循环类型配置，不应对所有动画强制执行。

### 14.5 Loop Types

支持：

- Seamless Loop。
- Periodic Loop。
- Ping-pong Loop。
- Reset Loop。
- Event-based Loop。

Reset Loop 可以存在有意的状态跳转，不应使用 Seamless Loop 的标准评价。

## 15. 动态色彩与材质评价

### 15.1 Dynamic Color Quality

评价色彩随时间变化的质量。

包括：

- Hue Transition。
- Chroma Transition。
- Lightness Transition。
- Palette Consistency。
- Color Drift。
- Color Flicker。
- Temporal Harmony。

详细色彩指标继承 GAQ-11-04。

### 15.2 Color Transition

需要检查：

- 插值空间。
- 色相跨越方向。
- 色度变化。
- 明度变化。
- 色域约束。
- Alpha 变化。

不能仅根据 RGB 通道变化的线性程度判断色彩过渡质量。

### 15.3 Dynamic Material Quality

评价材质属性随时间变化的质量。

包括：

- Roughness Transition。
- Gloss Transition。
- Texture Transition。
- Transparency Transition。
- Surface Detail Stability。

详细材质评价继承 GAQ-11-05。

### 15.4 Material Flicker

识别：

- 纹理闪烁。
- 高频细节跳变。
- 粗糙度突变。
- 高光不稳定。
- 透明度跳变。

## 16. 动态视觉评价配置

### 16.1 Temporal Evaluation Profile

```ts
interface TemporalEvaluationProfile {
  profileId: string;

  motionStyle?: string[];

  motionType?: string[];

  expectedRhythm?: string[];

  smoothnessPreference?: string;

  trajectoryPreference?: string;

  compositionStability?: string;

  loopType?: string;

  expectedFrameRate?: number;

  temporalSamplingStrategy?: string;

  requiredDimensions: string[];

  optionalDimensions: string[];
}
```

### 16.2 Profile 类型

建议提供：

- Smooth Motion。
- Mechanical Motion。
- Organic Motion。
- Oscillating Motion。
- Cyclic Motion。
- Particle Motion。
- Flowing Motion。
- Explosive Motion。
- Minimal Motion。
- Experimental Motion。

Profile 是评价上下文，不是运动算法模板。

### 16.3 用户锁定运动

用户锁定的运动参数和关键帧不得被评价系统擅自修改。

系统可以报告：

- 运动不连续。
- 速度突变。
- 循环不匹配。
- 视觉焦点冲突。

但修正动作必须经过独立授权。

## 17. 评价指标与评分模型

### 17.1 指标集合

| 指标 | 英文名称 | 评价含义 |
|---|---|---|
| 位置连续性 | Position Continuity | 位置随时间的连续程度 |
| 速度变化 | Velocity Variation | 速度变化情况 |
| 加速度变化 | Acceleration Variation | 加速度变化情况 |
| Jerk | Jerk Magnitude | 加速度变化率 |
| 轨迹平滑度 | Trajectory Smoothness | 轨迹连续程度 |
| 曲率变化 | Curvature Variation | 路径曲率变化 |
| 运动节奏 | Motion Rhythm | 时间变化组织 |
| 事件密度 | Temporal Event Density | 单位时间事件数量 |
| 停顿比例 | Pause Ratio | 停顿与运动时间比例 |
| 同步程度 | Motion Synchronization | 多对象时间关系 |
| 相位差 | Phase Difference | 周期运动相位关系 |
| 动态焦点稳定性 | Dynamic Focus Stability | 焦点变化情况 |
| 构图漂移 | Composition Drift | 动态构图变化 |
| 运动抖动 | Motion Jitter | 非预期运动波动 |
| 闪烁强度 | Flicker Intensity | 帧间亮度或色彩波动 |
| 循环边界差异 | Loop Boundary Difference | 首尾状态差异 |
| 循环速度差异 | Loop Velocity Difference | 首尾速度差异 |
| 色彩时间稳定性 | Temporal Color Stability | 色彩随时间变化稳定性 |
| 材质时间稳定性 | Temporal Material Stability | 材质变化稳定性 |

### 17.2 指标方向

指标必须声明：

- Higher-is-better。
- Lower-is-better。
- Target-range。
- Context-dependent。
- Diagnostic-only。

例如：

- Jerk 并非越低越好。
- 运动同步并非越高越好。
- 构图稳定性并非越高越好。
- 运动事件密度并非越低越好。
- 循环边界差异取决于循环类型。

### 17.3 综合评分

建议将结果划分为：

1. Temporal Correctness。
2. Motion Continuity。
3. Motion Quality。
4. Rhythm Quality。
5. Coordination Quality。
6. Temporal Composition。
7. Dynamic Expression。

评分模型必须保留维度、权重、阈值、采样和证据来源。

不得将单一运动平滑度作为整体动态视觉质量。

## 18. 自动评价与人工评价

### 18.1 自动评价

适合自动化：

- 运动轨迹采样。
- 速度和加速度估计。
- Jerk 估计。
- 周期性检测。
- 循环边界检查。
- 位置和尺度抖动检测。
- 颜色帧间差异。
- 纹理闪烁检测。
- 动态构图变化统计。
- 多对象相位关系分析。

### 18.2 视觉模型辅助

视觉模型可以辅助识别：

- 运动风格。
- 动态焦点。
- 运动协调。
- 运动节奏。
- 视觉冲突。
- 动态构图变化。

模型输出必须绑定采样帧、时间区间和置信度。

仅通过稀疏关键帧不能可靠判断全部时间连续性。

### 18.3 人工评价

专家评价重点：

- 运动是否自然或有意图。
- 节奏是否具有表现力。
- 运动是否服务于主题。
- 动态构图是否有效。
- 多对象关系是否协调。
- 循环是否具有观看连贯性。
- 运动是否产生视觉疲劳。

### 18.4 Hybrid Evaluation

建议流程：

1. Motion Contract Validation。
2. Temporal Sampling。
3. Motion Metrics。
4. Temporal Artifact Analysis。
5. Perceptual Review。
6. Expert Evaluation。
7. Combined Quality Report。

## 19. 测试与质量验证

### 19.1 单元测试

覆盖：

- Position Continuity。
- Velocity Calculation。
- Acceleration Calculation。
- Jerk Calculation。
- Rotation Wrapping。
- Trajectory Curvature。
- Rhythm Analysis。
- Phase Analysis。
- Loop State Comparison。
- Loop Velocity Comparison。
- Flicker Detection。
- Temporal Color Difference。

### 19.2 属性测试

建议验证：

1. 固定 Scene、Seed、配置和 Animation Time 应产生可复现的运动结果。
2. 时间平移不应改变与绝对时间无关的周期运动结构。
3. 坐标系整体平移不应改变运动速度和加速度的相对评价。
4. 时间单位转换不应改变物理意义一致的评价结果。
5. 旋转角度跨越周期边界时不得产生错误的大幅跳变。
6. 周期运动应满足其声明的周期关系。
7. Loop 类型必须决定边界连续性要求。
8. 采样率变化必须记录，不能将采样误差解释为真实运动变化。
9. 相同的运动语义在不同执行模式下应保持结果一致。
10. Worker 异步结果不得覆盖较新时间版本的评价结果。

### 19.3 视觉测试集

建议建立：

- Constant Motion。
- Accelerating Motion。
- Decelerating Motion。
- Ease-in-out。
- Oscillating Motion。
- Rotational Motion。
- Scale Motion。
- Particle Motion。
- Multi-object Motion。
- Organic Motion。
- Mechanical Motion。
- Cyclic Motion。
- Ping-pong Motion。
- Reset Loop。
- Dynamic Color。
- Dynamic Material。
- High-frequency Motion。

### 19.4 播放验证

应区分：

- Motion Evaluation。
- Frame Execution。
- Frame Submission。
- Presentation。
- Actual Playback。

在条件允许时，记录实际呈现时间和帧间隔。

离线渲染结果不能直接代表实时播放体验。

## 20. 性能与资源要求

### 20.1 计算成本

| 任务 | 成本特征 |
|---|---|
| Position Sampling | 与对象数量和采样数相关 |
| Velocity Analysis | 与时间样本数量相关 |
| Acceleration Analysis | 与时间样本数量相关 |
| Trajectory Analysis | 与轨迹长度相关 |
| Rhythm Analysis | 与事件数量和时间长度相关 |
| Multi-object Coordination | 与对象数量和关系数量相关 |
| Temporal Image Analysis | 与图像尺寸和帧数量相关 |
| Flicker Detection | 与连续帧数量相关 |
| Visual Model Analysis | 取决于模型规模和输入帧数 |

### 20.2 采样优化

可以使用：

- Uniform Sampling。
- Adaptive Sampling。
- Keyframe Sampling。
- Event-driven Sampling。
- Multi-resolution Sampling。

不得在没有记录采样策略的情况下比较不同评价结果。

### 20.3 Worker

适合在 Worker 中执行：

- 长时间运动轨迹分析。
- 多对象运动统计。
- 多帧色彩差异分析。
- 纹理闪烁检测。
- 多尺度时间分析。

### 20.4 缓存

缓存键至少包含：

- Scene Snapshot ID。
- Motion Layer Version。
- Animation Time Range。
- Sampling Strategy。
- Renderer Version。
- Evaluation Profile Version。
- Metric Version。

## 21. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| TMQ-001 | 建立 Temporal Quality 评价本体 | P0 |
| TMQ-002 | 支持 Temporal Evaluation Target | P0 |
| TMQ-003 | 支持 Motion Evaluation Subject | P0 |
| TMQ-004 | 支持 Motion Sample | P0 |
| TMQ-005 | 建立十五个一级评价维度 | P0 |
| TMQ-006 | 支持 Position Continuity | P0 |
| TMQ-007 | 支持 Rotation Continuity | P0 |
| TMQ-008 | 支持 Scale Continuity | P0 |
| TMQ-009 | 支持 Velocity Analysis | P0 |
| TMQ-010 | 支持 Acceleration Analysis | P0 |
| TMQ-011 | 支持 Jerk Analysis | P1 |
| TMQ-012 | 支持 Trajectory Analysis | P0 |
| TMQ-013 | 支持 Curvature Analysis | P1 |
| TMQ-014 | 支持 Motion Rhythm Analysis | P0 |
| TMQ-015 | 支持 Temporal Event Density | P1 |
| TMQ-016 | 支持 Pause Analysis | P1 |
| TMQ-017 | 支持 Multi-object Coordination | P0 |
| TMQ-018 | 支持 Phase Relationship | P1 |
| TMQ-019 | 支持 Dynamic Composition | P0 |
| TMQ-020 | 支持 Dynamic Visual Focus | P0 |
| TMQ-021 | 支持 Motion Jitter Detection | P0 |
| TMQ-022 | 支持 Flicker Detection | P0 |
| TMQ-023 | 支持 Temporal Aliasing Analysis | P1 |
| TMQ-024 | 支持 Loop Continuity | P0 |
| TMQ-025 | 支持 Loop Velocity Comparison | P1 |
| TMQ-026 | 支持 Dynamic Color Evaluation | P1 |
| TMQ-027 | 支持 Dynamic Material Evaluation | P1 |
| TMQ-028 | 支持 Temporal Evaluation Profile | P0 |
| TMQ-029 | 支持用户锁定运动保护 | P0 |
| TMQ-030 | 支持自适应时间采样 | P1 |
| TMQ-031 | 支持运动伪影 Finding | P0 |
| TMQ-032 | 支持评价结果绑定输入版本 | P0 |
| TMQ-033 | 支持不同执行模式结果一致性测试 | P0 |
| TMQ-034 | 支持离线与实时播放评价边界 | P0 |
| TMQ-035 | 不将平滑性等同于动态质量 | P0 |
| TMQ-036 | 不将同步程度等同于运动协调性 | P0 |
| TMQ-037 | 不将构图稳定性作为所有动态作品的目标 | P0 |
| TMQ-038 | 不将稀疏采样结果解释为完整时间验证 | P0 |
| TMQ-039 | 支持可追溯的动态质量报告 | P0 |
| TMQ-040 | 支持证据、采样策略和评价限制记录 | P0 |

## 22. 分阶段实施计划

### Phase 1：时间评价基础

交付：

- Temporal Evaluation Target。
- Motion Sample。
- Position Continuity。
- Velocity Analysis。
- Acceleration Analysis。
- Temporal Evaluation Result。

### Phase 2：轨迹与节奏

交付：

- Trajectory Analysis。
- Curvature Analysis。
- Motion Rhythm。
- Temporal Event Density。
- Pause Analysis。

### Phase 3：多对象与动态构图

交付：

- Motion Coordination。
- Phase Relationship。
- Dynamic Composition。
- Dynamic Visual Focus。

### Phase 4：稳定性与循环

交付：

- Motion Jitter。
- Flicker Detection。
- Temporal Aliasing。
- Loop Continuity。
- Loop Boundary Analysis。

### Phase 5：艺术评价与治理

交付：

- Dynamic Color Evaluation。
- Dynamic Material Evaluation。
- Perceptual Review。
- Expert Evaluation。
- Hybrid Temporal Quality Report。

## 23. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-TMQ-001 | 时间模型 | 明确 Animation Time 与 Wall Clock Time |
| ADR-TMQ-002 | 时间采样 | 支持多种可追溯采样策略 |
| ADR-TMQ-003 | 运动平滑 | 采用上下文相关评价 |
| ADR-TMQ-004 | 运动节奏 | 建立独立 Rhythm Model |
| ADR-TMQ-005 | 多对象协调 | 区分同步与协调 |
| ADR-TMQ-006 | 循环评价 | 根据 Loop Type 决定边界要求 |
| ADR-TMQ-007 | 播放质量 | 分离运动语义与实际呈现 |
| ADR-TMQ-008 | 动态审美 | 自动指标与人工评价结合 |

## 24. 规范冻结建议

建议确立以下原则：

1. 动态质量必须独立于静态单帧质量评价。
2. 时间连续性与运动平滑性必须区分。
3. 速度、加速度和 Jerk 必须结合运动类型解释。
4. 运动节奏必须考虑停顿、重复、变化和事件密度。
5. 多对象同步不等于多对象协调。
6. 动态构图应允许有意的焦点移动和空间变化。
7. 闪烁、抖动和时间混叠必须结合设计意图和实际呈现条件。
8. 循环连续性必须由 Loop Type 决定。
9. 动态色彩和动态材质评价继承相应静态评价规范。
10. 用户锁定的运动参数不得被评价系统擅自修改。

**当前规范状态：V1.0 / Proposed。**

本规范定义动态视觉质量评价契约，不代表已经实现完整运动感知算法、实时播放质量分析或专家评价基准。

---

## 25. GAQ-11 系列进度

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-11-01 | 视觉质量评价本体、维度体系与总体治理规范 | 已生成 |
| GAQ-11-02 | 几何形式与图案结构质量评价规范 | 已生成 |
| GAQ-11-03 | 空间构图、视觉层次与布局质量评价规范 | 已生成 |
| GAQ-11-04 | 色彩科学、色彩协调与感知质量评价规范 | 已生成 |
| GAQ-11-05 | 材质表现、纹理质量与视觉质感评价规范 | 已生成 |
| GAQ-11-06 | 动态视觉、运动节奏与时间连续性评价规范 | 已生成 |
| GAQ-11-07 | 整体视觉协调性与艺术表现力评价规范 | 待生成 |
| GAQ-11-08 | 视觉复杂度、信息密度与审美多样性评价规范 | 待生成 |
| GAQ-11-09 | 自动化视觉评价算法、指标与评分模型规范 | 待生成 |
| GAQ-11-10 | 专家评价、用户评价与视觉质量基准体系规范 | 待生成 |

**GAQ-11 当前进度：6/10。下一篇：GAQ-11-07《整体视觉协调性与艺术表现力评价规范》。**