# GAQ-02-04：Motion Layer 领域语义模型与时间驱动运动规范

- **规范编号**：GAQ-02-04
- **规范名称**：Motion Layer Domain Semantic Model and Time-driven Motion Specification
- **所属项目**：Generative Geometric Art Engine
- **NPM Package**：`@regalpine/generative-art`
- **规范版本**：V1.0
- **规范状态**：Proposed
- **所属系列**：GAQ-02 六层语义执行体系
- **前置规范**：
  - GAQ-00-01：总体质量治理与架构基线规范
  - GAQ-01-01：核心运行时架构重构规范
  - GAQ-01-02：Semantic Pipeline 执行模型与阶段编排规范
  - GAQ-01-03：Runtime 生命周期、状态机与资源所有权规范
  - GAQ-01-05：Runtime 事件系统、错误传播与可观测性规范
  - GAQ-01-07：Runtime 与六层语义体系的集成及执行边界规范
  - GAQ-02-01：Geometry Layer 领域语义模型与几何生成规范
  - GAQ-02-02：Pattern Layer 领域语义模型与生成式图案规范
  - GAQ-02-03：Layout Layer 领域语义模型与空间布局规范

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 六层语义体系中 Motion Layer 的领域本体、时间模型、运动描述、动画曲线、轨迹系统、状态求值、时间控制、执行契约，以及与 Runtime、Layout、Geometry 和 Scene Model 的协作边界。

Motion Layer 的核心任务是：

> 将运动意图、时间参数、运动函数和动画状态转化为可确定求值的动态空间属性，使场景对象能够随时间产生连续、可控、可组合的视觉变化。

本规范重点解决以下问题：

1. 明确 Motion Layer 与 Layout、Geometry、Renderer 的职责边界。
2. 建立统一的运动领域对象模型。
3. 建立时间轴、时间源和时间状态模型。
4. 定义属性动画、轨迹运动和程序化运动。
5. 定义缓动函数、插值函数和关键帧模型。
6. 支持多个运动行为的组合、叠加和优先级管理。
7. 支持暂停、恢复、反向、循环、跳转和时间缩放。
8. 建立确定性求值和可重复执行机制。
9. 支持帧级增量求值与场景更新。
10. 明确 Motion Layer 与 Semantic Pipeline、Runtime、Scene Manager 的集成方式。
11. 建立可测试、可观测、可扩展的运动执行体系。

## 2. 设计原则

### 2.1 运动语义独立

Motion Layer 是独立的时间驱动语义层。

不得将动画逻辑直接散落在 Geometry Generator、Layout Strategy 或 Renderer 实现中。

### 2.2 声明式运动定义

调用方优先声明：

- 运动对象。
- 目标属性。
- 起始状态和目标状态。
- 时间范围。
- 缓动曲线。
- 循环和播放规则。
- 运动组合关系。

Motion Engine 根据声明计算某一时间点的运动状态。

### 2.3 时间与帧率解耦

运动结果必须由时间状态决定，而不是由累计帧数决定。

相同时间输入应产生相同运动状态，不得依赖设备实际帧率。

### 2.4 纯求值优先

运动求值应尽可能采用纯函数模型：

\[
S(t)=F(D,t,C)
\]

其中：

- \(S(t)\)：时间 \(t\) 对应的运动状态。
- \(D\)：运动定义。
- \(t\)：时间输入。
- \(C\)：求值上下文。

对于相同的 \(D\)、\(t\) 和 \(C\)，应产生一致结果。

### 2.5 静态布局与动态运动分离

Layout Layer 定义静态空间组织结果。

Motion Layer 根据时间生成动态状态。

运动结果可以覆盖或叠加到布局基准状态，但不得无条件修改 LayoutDefinition 或静态 LayoutResult。

### 2.6 不依赖渲染后端

Motion Layer 只输出与渲染后端无关的运动状态。

不得直接操作 Canvas、WebGL 或 WebGPU 的绘制资源。

---

## 3. Motion Layer 本体定位

六层语义体系的职责关系：

| 语义层 | 核心问题 | 主要职责 |
|---|---|---|
| Geometry | 对象是什么形状 | 几何定义与生成 |
| Pattern | 对象如何形成图案 | 重复、对称、分布和结构 |
| Layout | 对象如何占据空间 | 空间组织和布局求解 |
| Motion | 对象如何随时间变化 | 时间驱动、动画与运动求值 |
| Color | 对象如何表达颜色 | 色彩定义与色彩关系 |
| Material | 对象如何表达视觉表面 | 材质及渲染表现 |

### 3.1 Motion 的核心定义

Motion 是对对象属性随时间变化的声明式描述和求值机制。

Motion 可以作用于：

- Position。
- Rotation。
- Scale。
- Opacity。
- Geometry Parameters。
- Color Properties。
- Material Properties。
- 其他允许动画化的语义属性。

Motion 不负责定义这些属性本身的领域含义，而负责描述它们如何随时间变化。

### 3.2 Motion 与 Animation 的关系

本规范统一使用 Motion Layer 作为语义层名称。

Animation 是 Motion 的一种实现形式，主要描述属性随时间的插值变化。

Motion 的范围还包括：

- 轨迹运动。
- 周期运动。
- 程序化运动。
- 物理启发式运动。
- 多行为组合。
- 时间驱动的状态变化。

因此，Motion 不应被简单等同于传统 Tween Animation。

---

## 4. 核心领域模型

### 4.1 MotionDefinition

MotionDefinition 表示一个运动定义。

```ts
interface MotionDefinition {
  id: string;

  type: MotionType;

  target: MotionTarget;

  timing: MotionTiming;

  behavior: MotionBehavior;

  composition?: MotionComposition;

  enabled: boolean;

  metadata?: Record<string, unknown>;
}
```

字段说明：

| 字段 | 说明 |
|---|---|
| id | 运动定义唯一标识 |
| type | 运动类型 |
| target | 运动目标 |
| timing | 时间参数 |
| behavior | 运动行为定义 |
| composition | 运动组合方式 |
| enabled | 是否启用 |
| metadata | 扩展元数据 |

MotionDefinition 是声明式定义，不应包含某一帧的临时计算状态。

### 4.2 MotionInstance

MotionInstance 表示 MotionDefinition 在运行时的执行实例。

```ts
interface MotionInstance {
  id: string;

  definitionId: string;

  status: MotionStatus;

  startTime: number;

  currentTime: number;

  iteration: number;

  progress: number;

  lastEvaluatedTime?: number;

  version: number;
}
```

运动实例状态：

```ts
type MotionStatus =
  | "idle"
  | "scheduled"
  | "running"
  | "paused"
  | "completed"
  | "cancelled"
  | "failed";
```

MotionInstance 可以保存播放进度和执行状态，但不得成为唯一的运动求值依据。

运动结果必须能够根据定义和时间上下文重新计算。

### 4.3 MotionTarget

MotionTarget 描述运动作用对象。

```ts
interface MotionTarget {
  objectId: string;

  propertyPath: string;

  propertyType: MotionPropertyType;

  space?: "local" | "world";

  priority?: number;
}
```

目标属性必须能够通过统一的属性访问契约解析。

不允许使用无法验证的任意对象路径直接修改内部运行时对象。

### 4.4 MotionResult

MotionResult 表示某次运动求值的输出。

```ts
interface MotionResult {
  motionId: string;

  targetId: string;

  time: number;

  progress: number;

  values: Record<string, unknown>;

  status: MotionStatus;

  diagnostics: MotionDiagnostic[];
}
```

对于多个运动共同作用于一个对象的场景，应由 Motion Composition 机制产生统一的最终属性状态。

### 4.5 MotionState

MotionState 表示指定时间点的动态属性集合。

```ts
interface MotionState {
  objectId: string;

  time: number;

  properties: Record<string, unknown>;

  sourceMotionIds: string[];

  version: number;
}
```

MotionState 是时间求值结果，不应直接替代 Geometry、Layout 或其他语义层的基础定义。

---

## 5. 运动类型体系

### 5.1 MotionType

初始运动类型：

```ts
type MotionType =
  | "tween"
  | "keyframe"
  | "path"
  | "procedural"
  | "spring"
  | "sequence"
  | "parallel";
```

以上类型是初始语义分类，不要求所有类型在首个实现版本同时完成。

### 5.2 Tween Motion

Tween Motion 在起始值与目标值之间进行插值。

适用于：

- 平移。
- 旋转。
- 缩放。
- 透明度变化。
- 数值属性变化。
- 支持插值的颜色和材质属性。

基础模型：

\[
V(t)=I(V_0,V_1,E(P(t)))
\]

其中：

- \(V_0\)：起始值。
- \(V_1\)：目标值。
- \(P(t)\)：归一化时间进度。
- \(E\)：缓动函数。
- \(I\)：插值函数。

### 5.3 Keyframe Motion

关键帧运动通过多个时间节点定义属性状态。

```ts
interface MotionKeyframe<T = unknown> {
  id: string;

  time: number;

  value: T;

  easing?: EasingDefinition;

  interpolation?: InterpolationType;
}
```

关键帧必须按照时间顺序进行规范化。

同一时间点存在多个冲突关键帧时，必须根据显式规则处理，不得依赖数组遍历顺序产生不确定结果。

### 5.4 Path Motion

Path Motion 让对象沿指定轨迹运动。

轨迹可以来自：

- Geometry Path。
- Bezier Curve。
- Parametric Curve。
- 自定义 Path Provider。

```ts
interface PathMotionDefinition {
  pathRef: string;

  startProgress: number;

  endProgress: number;

  orientation: "none" | "tangent" | "normal";

  direction: "forward" | "reverse";
}
```

路径运动必须明确：

- 路径参数化方式。
- 起点和终点。
- 运动方向。
- 轨迹切线方向。
- 是否跟随轨迹旋转。

### 5.5 Procedural Motion

Procedural Motion 根据时间和参数计算属性。

例如：

- 正弦振荡。
- 周期旋转。
- 波动。
- 噪声扰动。
- 螺旋运动。
- 复杂函数驱动运动。

```ts
interface ProceduralMotionDefinition {
  functionId: string;

  parameters: Record<string, number>;

  seed?: number;
}
```

程序化运动必须通过注册机制提供函数实现，不得允许未经约束的任意代码执行。

### 5.6 Spring Motion

Spring Motion 使用弹簧式动态响应模型。

适用于：

- 回弹。
- 柔性跟随。
- 惯性过渡。
- 弹性位移。

Spring Motion 应定义：

- 目标值。
- 质量或等效惯性参数。
- 刚度。
- 阻尼。
- 初始速度。
- 数值积分策略。

对于需要历史状态的 Spring Solver，必须提供明确的状态初始化、时间推进和重置语义。

### 5.7 Sequence Motion

Sequence Motion 按顺序执行多个运动。

```ts
interface MotionSequence {
  id: string;

  motions: MotionDefinition[];

  gap?: number;

  playbackMode?: "sequential";
}
```

### 5.8 Parallel Motion

Parallel Motion 允许多个运动在同一时间范围内执行。

```ts
interface MotionParallelGroup {
  id: string;

  motions: MotionDefinition[];

  conflictPolicy: MotionConflictPolicy;
}
```

多个运动作用于同一属性时，必须明确冲突处理策略。

---

## 6. 时间模型

### 6.1 时间基础

Motion Layer 使用统一的时间单位。

默认使用毫秒作为公共 API 的时间单位。

内部计算可以转换为秒，但所有接口必须明确单位，不得混用。

### 6.2 MotionTiming

```ts
interface MotionTiming {
  delay: number;

  duration: number;

  iterations: number | "infinite";

  direction:
    | "normal"
    | "reverse"
    | "alternate"
    | "alternate-reverse";

  fillMode:
    | "none"
    | "forwards"
    | "backwards"
    | "both";
}
```

### 6.3 归一化进度

在有效运动区间内：

\[
p(t)=\frac{t-t_0}{d}
\]

其中：

- \(t_0\)：运动开始时间。
- \(d\)：运动持续时间。

求值前必须根据 delay、duration、iteration 和 direction 规范化进度。

当 duration 为零时，必须定义明确的瞬时状态语义，避免除零。

### 6.4 迭代与循环

系统必须支持：

- 单次执行。
- 固定次数循环。
- 无限循环。
- 往返循环。
- 反向循环。

循环边界必须明确，尤其是相邻迭代之间的端点状态，避免产生意外跳变。

### 6.5 Fill Mode

Fill Mode 决定运动开始前和结束后的属性状态：

| 模式 | 开始前 | 结束后 |
|---|---|---|
| none | 不应用运动值 | 不保留运动值 |
| forwards | 不应用运动值 | 保留结束值 |
| backwards | 应用起始值 | 不保留运动值 |
| both | 应用起始值 | 保留结束值 |

实际属性合成还必须考虑其他运动的优先级与基准状态。

---

## 7. 时间源与时钟管理

### 7.1 MotionClock

MotionClock 为 Motion Engine 提供统一时间。

```ts
interface MotionClock {
  now(): number;

  getTimeScale(): number;

  setTimeScale(scale: number): void;

  pause(): void;

  resume(): void;

  reset(time?: number): void;
}
```

### 7.2 时间源抽象

MotionClock 不应直接绑定某一个浏览器计时 API。

应支持可替换的时间源：

```ts
interface MotionTimeSource {
  now(): number;
}
```

可实现：

- Browser Frame Time Source。
- Monotonic Clock Source。
- Manual Time Source。
- Test Time Source。

### 7.3 时间一致性

同一帧中的所有 Motion 求值必须使用同一个 Frame Timestamp。

禁止在每个 Motion 对象内部独立读取时间并产生帧内时间差。

### 7.4 时间缩放

时间缩放定义全局时间推进速度。

- `1`：正常速度。
- 大于 `1`：加速。
- 大于 `0` 且小于 `1`：减速。
- `0`：时间停止。
- 负值：只有在求值模型明确支持反向时间时才允许。

不得通过修改每个 MotionDefinition 的 duration 实现全局时间缩放。

### 7.5 手动时间控制

必须支持外部直接指定时间进行求值。

该能力用于：

- 测试。
- 离线渲染。
- 时间轴编辑。
- 截帧生成。
- 确定性复现。

---

## 8. Easing 与 Interpolation

### 8.1 EasingDefinition

Easing 描述时间进度到有效进度的映射。

```ts
interface EasingDefinition {
  type: EasingType;

  parameters?: Record<string, number>;
}
```

初始类型：

```ts
type EasingType =
  | "linear"
  | "ease-in"
  | "ease-out"
  | "ease-in-out"
  | "cubic-bezier"
  | "steps"
  | "custom";
```

### 8.2 缓动函数契约

```ts
interface EasingFunction {
  id: string;

  evaluate(progress: number): number;
}
```

要求：

1. 输入为归一化进度。
2. 输出为经过变换的进度。
3. 是否允许超出 `[0, 1]` 必须由函数能力声明。
4. 必须处理边界输入。
5. 必须支持确定性测试。

允许 Back、Elastic 等产生超出标准区间的缓动效果，但属性插值器必须能够安全处理此类结果。

### 8.3 InterpolationType

```ts
type InterpolationType =
  | "number"
  | "vector2"
  | "vector3"
  | "angle"
  | "color"
  | "transform"
  | "discrete"
  | "custom";
```

### 8.4 插值契约

```ts
interface Interpolator<T = unknown> {
  type: InterpolationType;

  interpolate(
    from: T,
    to: T,
    progress: number
  ): T;
}
```

### 8.5 插值边界

不同属性类型必须使用正确的插值规则。

例如：

- 数值属性采用数值插值。
- 向量属性按分量插值。
- 角度属性必须明确旋转方向和角度环绕规则。
- 颜色属性必须遵循 GAQ-02-05 定义的色彩空间与插值约束。
- 离散属性不得被错误地进行数值插值。

Transform 插值必须明确平移、旋转和缩放的分量处理方式。

---

## 9. 运动组合与属性冲突

### 9.1 Motion Composition

多个 Motion 可以作用于同一对象的不同属性，也可以共同作用于同一属性。

必须建立统一的属性合成机制。

```ts
type MotionCompositionMode =
  | "replace"
  | "add"
  | "multiply"
  | "blend";
```

### 9.2 合成模式

| 模式 | 说明 |
|---|---|
| replace | 使用当前运动结果替代基准属性 |
| add | 将运动增量叠加到基准属性 |
| multiply | 通过乘法组合属性 |
| blend | 根据权重混合多个运动结果 |

不同属性类型并不一定支持全部合成模式。

例如，离散属性通常不支持 add 或 multiply。

### 9.3 MotionComposition

```ts
interface MotionComposition {
  mode: MotionCompositionMode;

  weight?: number;

  priority?: number;

  conflictPolicy?: MotionConflictPolicy;
}
```

### 9.4 冲突策略

```ts
type MotionConflictPolicy =
  | "priority"
  | "latest"
  | "first"
  | "reject"
  | "blend";
```

默认应优先采用显式优先级。

不得将执行顺序作为未声明的冲突解决规则。

### 9.5 属性合成管线

建议采用以下处理流程：

```text
Base Property State
        |
        v
Motion Evaluation
        |
        v
Property Type Validation
        |
        v
Composition Resolution
        |
        v
Resolved Motion State
        |
        v
Scene Update
```

合成结果必须能够追踪来源 Motion ID。

---

## 10. Motion 与 Geometry 的协作边界

Geometry Layer 定义几何对象及其固有属性。

Motion Layer 可以驱动允许动画化的几何参数，但不应直接改变 Geometry Definition 的不可变基础结构。

### 10.1 可动画化几何属性

例如：

- 半径。
- 顶点参数。
- 曲线控制点。
- 多边形边数（离散变化）。
- 几何变换。
- 形状参数。

### 10.2 几何变形

需要改变几何形状的运动，应通过明确的 Geometry Parameter 或 Geometry Deformation 接口表达。

Motion 负责产生参数状态，Geometry Generator 或 Geometry Evaluation 负责将参数状态转换为几何结果。

### 10.3 执行边界

Motion 不应直接修改共享的 Geometry Definition。

需要重新生成 Geometry 时，必须通过 Pipeline 失效传播机制触发相应计算。

---

## 11. Motion 与 Layout 的协作边界

Layout Layer 生成静态空间基准。

Motion Layer 在基准状态上产生动态变化。

### 11.1 基准状态

LayoutResult 提供对象的基础位置、尺寸、变换和层级关系。

Motion 使用这些数据作为运动起点或运动参考。

### 11.2 运动覆盖

Motion 可以驱动：

- Position。
- Rotation。
- Scale。
- 其他明确允许动态更新的属性。

但不得直接回写 LayoutDefinition。

### 11.3 动态重排

动态重排属于独立的协调机制。

当对象数量或布局空间变化时，可以重新触发 Layout Stage。

Motion 必须能够感知新的 LayoutResult 版本，并按照明确的重定位或过渡规则处理状态衔接。

### 11.4 避免双重控制

同一 Position 属性不能同时被 Layout 和 Motion 以不明确的方式控制。

必须定义：

- Layout Base Position。
- Motion Offset。
- Resolved Position。

推荐采用基准位置加运动偏移的组合方式：

\[
P_{final}=P_{layout}+P_{motion}
\]

该表达仅适用于采用加法组合的属性；其他情况必须遵循相应的合成规则。

---

## 12. Motion 与 Color、Material 的协作边界

Motion 可以驱动 Color 和 Material 的动态属性，但不负责定义它们的领域语义。

### 12.1 Color 动态属性

例如：

- 色相变化。
- 明度变化。
- 饱和度变化。
- 透明度变化。
- 调色板切换。

具体色彩插值方式由 Color Layer 规范约束。

### 12.2 Material 动态属性

例如：

- 材质参数变化。
- 表面透明度变化。
- 发光强度变化。
- 纹理参数变化。

Motion 只提供时间驱动的参数值。

Material Layer 负责解释这些参数的视觉语义。

### 12.3 依赖方向

Motion 不应反向依赖 Renderer 的材质实现。

动态属性必须通过统一的属性注册与访问契约进行绑定。

---

## 13. Motion Engine 执行架构

### 13.1 核心组件

建议 Motion Engine 由以下组件构成：

| 组件 | 职责 |
|---|---|
| Motion Registry | 管理 Motion Definition |
| Motion Scheduler | 管理待执行运动 |
| Motion Clock | 提供统一时间 |
| Motion Evaluator | 执行时间求值 |
| Easing Registry | 管理缓动函数 |
| Interpolator Registry | 管理插值器 |
| Motion Composer | 合成多个运动结果 |
| Motion State Store | 保存运行时运动状态 |
| Motion Diagnostics | 收集运动诊断信息 |

### 13.2 MotionEvaluator

```ts
interface MotionEvaluator {
  evaluate(
    definition: MotionDefinition,
    time: MotionEvaluationTime,
    context: MotionContext
  ): MotionResult;
}
```

### 13.3 MotionContext

```ts
interface MotionContext {
  clock: MotionClock;

  baseState: MotionBaseState;

  configuration: MotionConfiguration;

  seed?: number;

  diagnostics: boolean;
}
```

### 13.4 求值阶段

建议统一执行以下阶段：

1. 读取 MotionDefinition。
2. 解析目标对象和属性。
3. 读取基准属性状态。
4. 计算局部时间。
5. 计算归一化进度。
6. 应用方向与循环规则。
7. 应用 Easing。
8. 执行 Interpolation 或行为求值。
9. 校验属性类型。
10. 进行多运动结果合成。
11. 生成 MotionState。
12. 输出诊断和指标。

### 13.5 求值与状态推进分离

对于 Tween、Keyframe、Path 和确定性 Procedural Motion，优先采用时间输入驱动的直接求值。

对于 Spring 等具有历史状态的模型，允许使用状态推进求值，但必须提供明确的时间步进和状态重建策略。

不得将两种执行模型混为一谈。

---

## 14. Runtime 与 FrameScheduler 集成

### 14.1 Runtime 职责

Runtime 负责协调 Motion Engine 与帧调度器。

Motion Engine 不应自行创建独立的浏览器动画循环。

### 14.2 帧级执行

每一帧应使用统一 FrameContext。

建议：

```ts
interface MotionFrameContext {
  frameId: number;

  timestamp: number;

  deltaTime: number;

  timeScale: number;

  isPaused: boolean;
}
```

### 14.3 帧执行流程

```text
Runtime FrameScheduler
        |
        v
Frame Timestamp
        |
        v
Motion Clock
        |
        v
Motion Scheduler
        |
        v
Motion Evaluator
        |
        v
Motion Composer
        |
        v
Motion State
        |
        v
Scene Manager
        |
        v
Renderer
```

### 14.4 静态与动态 Pipeline 分离

静态几何、Pattern 和 Layout 不应因每帧 Motion 求值而无条件重新执行。

建议区分：

- Static Semantic Pipeline：生成静态语义结果。
- Frame Motion Evaluation：计算当前时间点的动态状态。
- Scene Update：应用动态状态并更新场景。
- Render：输出当前帧。

当 Motion 驱动几何参数变化时，才根据依赖关系触发必要的 Geometry 更新。

### 14.5 帧时间异常

必须考虑：

- 帧间隔过长。
- 浏览器标签页休眠。
- Runtime 暂停后恢复。
- 时间源跳变。
- 大量积压的求值任务。

系统不得简单地假设每一帧具有固定时间间隔。

---

## 15. 生命周期与播放控制

### 15.1 控制接口

```ts
interface MotionController {
  play(): void;

  pause(): void;

  resume(): void;

  stop(): void;

  cancel(): void;

  seek(time: number): void;

  reverse(): void;

  setTimeScale(scale: number): void;
}
```

具体方法必须明确作用范围：单个 Motion、Motion Group 或整个 Motion Engine。

### 15.2 控制语义

| 操作 | 语义 |
|---|---|
| play | 开始执行 |
| pause | 暂停时间推进 |
| resume | 恢复执行 |
| stop | 停止并按策略重置状态 |
| cancel | 取消当前执行实例 |
| seek | 跳转到指定时间 |
| reverse | 改变时间方向 |
| setTimeScale | 修改时间推进速度 |

### 15.3 Pause 与 Stop 的区别

Pause 保留当前进度和状态。

Stop 结束当前播放过程，并根据 Fill Mode 和停止策略确定最终属性状态。

两者不得混用。

### 15.4 Runtime 生命周期协作

当 Runtime 进入 paused 状态时，Motion Clock 必须停止推进。

当 Runtime 恢复时，应按照明确的时间策略继续执行，不得因暂停期间的系统时间流逝造成意外跳跃。

当 Runtime destroy 时，Motion Scheduler 必须停止并释放其拥有的资源。

---

## 16. 确定性与可复现性

### 16.1 确定性要求

相同运动定义、相同时间、相同输入状态和相同随机种子，应得到一致的求值结果。

### 16.2 随机运动

随机运动必须显式声明随机种子。

随机数生成器应由受控上下文提供，不得在求值过程中隐式使用不可控随机源。

### 16.3 历史状态模型

对于依赖历史状态的运动：

- 必须定义初始状态。
- 必须定义状态推进规则。
- 必须定义时间步进策略。
- 必须支持状态重置。
- 必须明确是否支持任意时间跳转。

若无法从定义直接恢复某个时间点的状态，则必须通过检查点或确定性重放实现恢复能力。

### 16.4 离线求值

Motion Engine 必须支持不依赖实时帧循环的离线求值。

例如：

```ts
const result = motionEngine.evaluateAt({
  time: 1500,
  motionIds: ["motion-001"]
});
```

离线求值必须能够用于测试、预览和静态帧生成。

---

## 17. 性能与增量更新

### 17.1 求值优化

系统应避免：

- 对已完成且状态不变的运动持续求值。
- 对未变化的运动定义重复解析。
- 对同一帧多次读取时间源。
- 对同一对象重复执行属性合成。
- 每帧无条件重建整个 Scene。

### 17.2 运动分组

可以按照以下维度分组：

- 目标对象。
- 目标属性。
- 时间范围。
- 更新频率。
- 执行类型。
- 是否依赖历史状态。

### 17.3 静态优化

对于已完成、已暂停或未启用的运动，应根据其状态减少不必要的计算。

### 17.4 复杂运动执行

对于大量独立运动，可以评估 Worker 并行求值。

但必须保证：

- 输入可序列化。
- 求值上下文完整。
- 时间戳一致。
- 结果版本可校验。
- 取消机制有效。

### 17.5 性能指标

```ts
interface MotionMetrics {
  activeMotionCount: number;

  evaluatedMotionCount: number;

  skippedMotionCount: number;

  evaluationDuration: number;

  compositionDuration: number;

  generatedStateCount: number;

  frameId: number;
}
```

---

## 18. 错误处理与可观测性

### 18.1 MotionDiagnostic

```ts
interface MotionDiagnostic {
  code: string;

  severity: "info" | "warning" | "error";

  message: string;

  motionId?: string;

  targetId?: string;

  propertyPath?: string;

  details?: Record<string, unknown>;
}
```

### 18.2 错误类型

至少应覆盖：

- INVALID_MOTION_DEFINITION
- INVALID_MOTION_TARGET
- UNSUPPORTED_PROPERTY_TYPE
- INVALID_TIMING_CONFIGURATION
- EASING_EVALUATION_FAILED
- INTERPOLATION_FAILED
- MOTION_COMPOSITION_CONFLICT
- MOTION_TIME_SOURCE_FAILED
- MOTION_EVALUATION_TIMEOUT
- MOTION_STATE_INVALID

### 18.3 事件

建议定义：

- `motion:scheduled`
- `motion:started`
- `motion:updated`
- `motion:paused`
- `motion:resumed`
- `motion:completed`
- `motion:cancelled`
- `motion:failed`
- `motion:seeked`
- `motion:conflict`

事件必须遵循 GAQ-01-05 的统一 Runtime 事件治理规范。

### 18.4 诊断要求

诊断信息应能够定位：

- Motion ID。
- Target ID。
- 属性路径。
- 当前时间。
- 求值阶段。
- 相关配置版本。

高频帧事件必须支持采样和聚合，避免诊断系统自身影响渲染性能。

---

## 19. 公共 API 设计要求

Motion Layer 应提供稳定的领域 API，供 Runtime、用户代码和框架适配层使用。

建议接口：

```ts
interface MotionEngine {
  register(
    definition: MotionDefinition
  ): void;

  unregister(
    motionId: string
  ): void;

  evaluateAt(
    options: MotionEvaluationOptions
  ): MotionEvaluationResult;

  getState(
    objectId: string
  ): MotionState | undefined;

  createController(
    motionId: string
  ): MotionController;

  clear(): void;
}
```

要求：

1. 公共 API 不暴露内部 Scheduler 实现。
2. 不暴露 Renderer 私有对象。
3. 所有时间参数必须明确单位。
4. 所有异步 API 必须定义取消和错误语义。
5. 所有对象引用必须具有稳定身份。
6. 公共类型应与实际实现保持一致。
7. React、Vue 等适配器只能通过 Runtime 公共 API 使用 Motion Engine。

---

## 20. 测试规范

### 20.1 领域模型测试

必须覆盖：

- MotionDefinition 校验。
- MotionTarget 解析。
- MotionTiming。
- MotionInstance 状态。
- MotionState 生成。
- MotionResult 结构。

### 20.2 时间模型测试

必须覆盖：

- delay。
- duration。
- iteration。
- direction。
- fillMode。
- timeScale。
- pause/resume。
- seek。
- reverse。
- 零时长。
- 长时间间隔。

### 20.3 Easing 与 Interpolation 测试

必须覆盖：

- Linear。
- 常见 Ease。
- Cubic Bezier。
- Steps。
- 数值插值。
- 向量插值。
- 角度插值。
- 离散属性。
- 自定义插值器。

### 20.4 组合测试

必须覆盖：

- 单对象多属性运动。
- 多 Motion 作用于同一属性。
- 优先级冲突。
- Additive Composition。
- Blend Composition。
- 不支持的合成类型。
- 冲突拒绝策略。

### 20.5 集成测试

必须覆盖：

- Layout → Motion。
- Motion → Scene Manager。
- Motion → Runtime FrameScheduler。
- Motion → Geometry Parameter Update。
- Motion → Color 属性更新。
- Motion → Material 属性更新。
- Runtime Pause/Resume/Destroy。
- Worker 求值与结果版本校验。

### 20.6 确定性测试

必须验证：

1. 同样的定义和时间产生相同结果。
2. 手动时间源能够复现指定状态。
3. 随机运动在相同种子下产生稳定结果。
4. 离线求值与实时求值在相同时间点具有相同语义结果。
5. 历史状态模型在规定条件下能够重放。

---

## 21. 验收标准

| 编号 | 验收项 | 标准 |
|---|---|---|
| MOT-001 | 领域模型 | MotionDefinition、MotionInstance、MotionState 完整 |
| MOT-002 | 目标模型 | 支持稳定对象身份和属性路径 |
| MOT-003 | 时间模型 | 支持统一时间单位和时间源 |
| MOT-004 | Tween | 支持基础属性插值 |
| MOT-005 | Keyframe | 支持多关键帧求值 |
| MOT-006 | Easing | 支持基础缓动及扩展注册 |
| MOT-007 | Interpolation | 支持多种属性类型 |
| MOT-008 | Path | 支持路径驱动运动 |
| MOT-009 | Procedural | 支持注册式程序化运动 |
| MOT-010 | Composition | 支持多运动组合与冲突处理 |
| MOT-011 | Playback | 支持暂停、恢复、停止和跳转 |
| MOT-012 | 确定性 | 支持指定时间点的稳定求值 |
| MOT-013 | Layout 集成 | 运动与静态布局保持边界 |
| MOT-014 | Runtime 集成 | 统一接入 FrameScheduler |
| MOT-015 | Scene 集成 | 能够增量更新场景动态状态 |
| MOT-016 | 生命周期 | 支持取消和资源释放 |
| MOT-017 | 可观测性 | 支持诊断、事件和指标 |
| MOT-018 | 测试体系 | 时间、插值、组合和集成测试通过 |

以上是目标验收标准，不代表当前代码已经全部实现或通过测试。

---

## 22. 分阶段实施建议

### Phase 1：基础领域模型与时间体系

- 定义 MotionDefinition。
- 定义 MotionInstance。
- 定义 MotionTarget。
- 定义 MotionTiming。
- 建立 MotionClock。
- 支持手动时间源。

### Phase 2：基础动画求值

- 实现 Tween Motion。
- 实现 Keyframe Motion。
- 实现 Easing Registry。
- 实现 Interpolator Registry。
- 建立 MotionEvaluator。
- 支持指定时间求值。

### Phase 3：运动组合与播放控制

- 实现 Motion Composer。
- 实现属性冲突管理。
- 实现 MotionController。
- 支持 Sequence 和 Parallel。
- 完成 Pause、Resume、Stop、Seek。

### Phase 4：轨迹与程序化运动

- 实现 Path Motion。
- 实现 Procedural Motion。
- 建立函数注册体系。
- 实现随机种子管理。
- 评估 Spring Motion 的数值求解方案。

### Phase 5：Runtime 与 Scene 集成

- 接入 FrameScheduler。
- 建立统一 Frame Timestamp。
- 接入 Scene Manager。
- 实现动态状态增量更新。
- 建立几何参数变化的 Pipeline 失效传播。

### Phase 6：性能与质量完善

- 实现运动分组。
- 优化重复求值。
- 建立确定性回归测试。
- 建立离线求值测试。
- 评估 Worker 并行执行。
- 建立运动性能基线。

---

## 23. 禁止事项

以下实现方式不符合本规范：

1. 将动画循环直接写入 Renderer。
2. 在每个 Motion 内独立读取时间源。
3. 使用累计帧数作为唯一运动进度依据。
4. 将 Motion 状态直接写入 LayoutDefinition。
5. 将运动过程无条件写回 Geometry 原始定义。
6. 允许多个 Motion 无规则地覆盖同一属性。
7. 在属性合成时忽略类型兼容性。
8. 在程序化运动中隐式使用不可控随机源。
9. 对具有历史状态的运动不定义初始化和重放策略。
10. 在 Runtime 暂停时继续推进 Motion Clock。
11. 每帧无条件重新执行全部静态语义阶段。
12. 让 Motion Layer 直接持有 GPU 或 Canvas 私有资源。
13. 将具体缓动函数和插值器硬编码在 MotionEvaluator 中，阻止扩展。
14. 将 Renderer 的帧率作为运动正确性的前提。
15. 将静态布局结果与动态运动状态混为一个不可区分的数据对象。

---

## 24. 与后续规范的关系

本规范定义了六层语义体系中的时间驱动运动能力。

后续规范将继续定义：

- **GAQ-02-05：Color Layer 领域语义模型与生成式色彩规范**：定义色彩本体、色彩空间、调色板、色彩关系、色彩生成和色彩分配。
- **GAQ-02-06：Material Layer 领域语义模型与视觉材质规范**：定义材质本体、材质参数、表面属性及其渲染映射。

Motion Layer 可以驱动 Color 和 Material 的动态属性，但必须遵循对应语义层的属性定义和插值约束。

---

## 25. 规范冻结建议

本规范建议冻结以下架构决策：

1. Motion Layer 是独立的时间驱动运动语义层。
2. MotionDefinition 与 MotionInstance 必须分离。
3. 运动求值必须与实际渲染帧率解耦。
4. 同一帧所有运动必须使用统一时间戳。
5. Tween、Keyframe、Path 和 Procedural Motion 采用统一求值契约。
6. Easing 与 Interpolation 必须采用可扩展注册机制。
7. 多运动属性冲突必须具有显式合成策略。
8. 静态 LayoutResult 与动态 MotionState 必须分离。
9. Motion Engine 必须由 Runtime FrameScheduler 协调，不得创建独立的隐式动画循环。
10. 必须支持手动时间控制和离线求值。
11. 具有历史状态的运动必须定义状态初始化、推进和恢复策略。
12. Motion Layer 不得依赖具体渲染后端。

**规范状态：Proposed。**

上述决策在获得明确批准前，不视为正式冻结。