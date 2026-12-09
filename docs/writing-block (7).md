# GAQ-01-07：Runtime 与六层语义体系的集成及执行边界规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-01-07 |
| 规范名称 | Runtime 与六层语义体系的集成及执行边界规范 |
| 所属系列 | GAQ-01 核心运行时治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| 适用包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-01-01、GAQ-01-02、GAQ-01-04、GAQ-01-05、GAQ-01-06 |
| 下游规范 | GAQ-02 六层语义执行体系、GAQ-03 场景模型与渲染图 |

---

## 1. 规范目标

### 1.1 背景

Generative Geometric Art Engine 已建立六层语义模型：

1. Geometry
2. Pattern
3. Layout
4. Motion
5. Color
6. Material

六层模型构成生成式几何艺术的核心领域表达体系。

但领域模块的存在并不意味着它们已经成为 Runtime 的真实执行组成部分。若六层仅以类型、配置对象、工具函数或独立模块的形式存在，而没有进入统一执行链路，就无法保证：

- 六层语义按照明确的依赖关系执行；
- 配置变化能够准确触发对应层重新计算；
- 语义结果能够稳定传递到 Scene Model；
- 不同 Renderer 获得一致的场景语义；
- 执行过程具备可观测性、错误隔离和增量计算能力。

因此，需要建立六层语义体系与 Runtime 之间的正式集成契约。

### 1.2 规范目标

本规范定义：

- 六层语义模型在整体架构中的职责；
- 六层与 Runtime、Semantic Pipeline 的关系；
- 各层统一的执行接口；
- 层间依赖和执行规划规则；
- 语义配置与执行结果的绑定机制；
- 增量失效和缓存边界；
- 静态语义与动态帧级求值的分离；
- 六层结果向 Scene Model 的交付契约；
- 层级执行的可观测性、错误处理与测试要求。

### 1.3 规范边界

本规范不重新定义六层内部的完整领域模型。

各层内部语义、算法、数据结构和具体生成策略由 GAQ-02 系列进一步规定。

本规范只回答一个核心问题：

**六层语义如何作为正式的可执行领域阶段，接入统一 Runtime，并向场景系统交付确定、可验证的结果。**

---

## 2. 架构定位与基本原则

### 2.1 六层语义体系的架构定位

六层语义体系是生成式艺术引擎的领域执行模型。

它不是：

- 六个互不相关的工具模块；
- 六组静态配置类型；
- 六个 Renderer 子模块；
- 六个只能由用户直接调用的函数集合。

它应当是：

- 领域语义的组织体系；
- Semantic Pipeline 的执行组成部分；
- Scene Model 的上游语义来源；
- 配置变更和增量计算的基本边界；
- 可独立测试、组合和扩展的领域执行单元。

### 2.2 Runtime 的职责

Runtime 不应重新实现六层的领域算法。

Runtime 负责：

1. 管理语义执行环境；
2. 解析六层执行定义；
3. 构建执行依赖图；
4. 创建执行计划；
5. 调度同步、异步或 Worker 执行；
6. 管理输入、输出和中间结果；
7. 执行失效传播与缓存协调；
8. 收集执行事件和诊断信息；
9. 将语义结果交付 Scene Manager。

Runtime 是执行协调中心，而不是领域算法中心。

### 2.3 基本架构原则

| 原则 | 规范要求 |
|---|---|
| 领域独立 | 六层不依赖具体 Renderer |
| 执行统一 | 六层通过 Semantic Pipeline 执行 |
| 契约一致 | 所有层遵循统一 Layer Contract |
| 依赖显式 | 层间依赖必须声明 |
| 结果不可变 | 已提交的语义结果不可被原地修改 |
| 增量优先 | 支持基于依赖关系的局部重算 |
| 语义一致 | 不同 Renderer 消费相同的规范化场景语义 |
| 可观测 | 每层执行可追踪、可诊断 |
| 可扩展 | 允许新增语义层和替代实现 |
| 可验证 | 执行顺序、结果和依赖关系能够测试 |

---

## 3. 六层语义职责与边界

### 3.1 Geometry Layer

**职责：定义艺术对象的几何基础。**

主要负责：

- 几何原语；
- 几何实体；
- 几何参数；
- 几何变换；
- 几何关系；
- 几何边界；
- 几何派生结果。

输入：

- 几何配置；
- 随机种子；
- 可选的上游几何约束；
- Geometry 执行上下文。

输出：

- Geometry Result；
- 几何实体集合；
- 几何属性；
- 几何拓扑或空间关系；
- 几何边界信息。

不负责：

- 图形在画布中的最终排布；
- 动画时间求值；
- 颜色分配；
- 材质表现；
- Renderer API 调用。

### 3.2 Pattern Layer

**职责：定义重复、组织和生成式结构模式。**

主要负责：

- 重复规则；
- 图案结构；
- 生成规则；
- 元素分布关系；
- 图案组合；
- 模式参数；
- 图案派生。

输入：

- Pattern 配置；
- Geometry Result 或其他声明的依赖；
- Seed；
- Pattern 执行上下文。

输出：

- Pattern Result；
- 图案实例；
- 结构关系；
- 元素集合；
- 图案生成元数据。

不负责：

- 最终空间布局；
- 动画播放；
- 颜色和材质渲染；
- Renderer 特定对象创建。

### 3.3 Layout Layer

**职责：定义元素在空间中的组织和布局关系。**

主要负责：

- 布局策略；
- 元素定位；
- 空间分配；
- 对齐和分布；
- 层级组织；
- 空间约束；
- 布局结果验证。

输入：

- Layout 配置；
- Geometry Result；
- Pattern Result；
- 其他显式声明的空间约束。

输出：

- Layout Result；
- 元素位置；
- 元素变换；
- 布局层级；
- 空间约束结果。

不负责：

- 几何实体本身的定义；
- 颜色生成；
- 材质定义；
- 每帧动画计算；
- Renderer 绘制。

### 3.4 Motion Layer

**职责：定义对象随时间变化的语义。**

主要负责：

- 动画参数；
- 时间函数；
- 运动轨迹；
- 状态转换；
- 动态变换；
- 动画约束；
- 帧级求值。

输入：

- Motion 配置；
- 时间上下文；
- 需要被驱动的对象标识；
- 可选的 Geometry 和 Layout 结果。

输出：

- Motion Definition；
- Motion Evaluation；
- 当前帧动态属性；
- 动态变换；
- 动画状态信息。

不负责：

- 管理 Runtime 的全局生命周期；
- 控制浏览器动画循环；
- 直接调用 Renderer；
- 修改静态语义结果。

### 3.5 Color Layer

**职责：定义艺术对象的颜色语义。**

主要负责：

- 色彩方案；
- 色彩关系；
- 色彩分配；
- 色彩渐变；
- 色彩变体；
- 调色规则；
- 颜色约束。

输入：

- Color 配置；
- 对象语义；
- Pattern 或 Layout 的显式关联信息；
- Seed；
- Color 执行上下文。

输出：

- Color Result；
- 颜色值；
- 颜色角色；
- 色彩分配关系；
- 渐变和调色数据。

不负责：

- 几何生成；
- 空间排布；
- 动画调度；
- 材质混合和 Renderer 着色器实现。

### 3.6 Material Layer

**职责：定义对象的视觉表现属性。**

主要负责：

- 透明度；
- 描边属性；
- 填充表现；
- 线条表现；
- 混合语义；
- 表面表现参数；
- 材质级视觉属性。

输入：

- Material 配置；
- Geometry、Layout 和 Color 的相关结果；
- 材质约束；
- Material 执行上下文。

输出：

- Material Result；
- 规范化材质属性；
- 对象表现参数；
- 材质能力要求；
- Renderer 无关的视觉属性描述。

不负责：

- 具体 GPU Shader 编译；
- Canvas2D 绘制指令；
- WebGL/WebGPU 资源创建；
- Renderer 私有状态管理。

### 3.7 Color 与 Material 的边界

Color 和 Material 必须保持明确分离。

| 维度 | Color | Material |
|---|---|---|
| 核心问题 | 对象呈现什么颜色 | 对象如何表现 |
| 主要对象 | 颜色、色彩角色、调色方案 | 填充、描边、透明度、混合等 |
| 主要结果 | Color Result | Material Result |
| 主要依赖 | 对象语义、色彩配置 | 对象语义、颜色结果、材质配置 |
| Renderer 关系 | 提供颜色语义 | 提供规范化表现属性 |

Material 可以引用 Color Result，但不得将 Color Layer 的领域职责整体吸收进 Material Layer。

---

## 4. 六层执行关系

### 4.1 不采用无条件固定串行

六层语义不应被简单定义为：

`Geometry → Pattern → Layout → Motion → Color → Material`

该顺序可以作为一种常见执行路径，但不代表所有层在所有场景中都存在严格的串行依赖。

例如：

- Geometry 和独立 Color Scheme 可以并行计算；
- Pattern 可以依赖 Geometry，也可以通过其他输入独立生成；
- Motion 可以依赖 Layout，也可以仅作用于已有对象；
- Material 可以依赖 Color，但某些材质参数可以独立计算。

因此，执行关系必须由依赖声明决定。

### 4.2 依赖分类

| 依赖类型 | 含义 | 示例 |
|---|---|---|
| Required | 执行必须具备 | Layout 必须取得其声明的对象输入 |
| Optional | 存在时使用 | Motion 可选读取 Layout Result |
| Conditional | 满足条件时依赖 | Material 的渐变模式依赖 Color Result |
| Independent | 不存在执行依赖 | 独立 Color Scheme |
| Temporal | 时间维度依赖 | Motion Evaluation 依赖 FrameContext |

### 4.3 推荐的默认依赖关系

以下是建议的默认依赖关系，不构成所有项目必须采用的唯一拓扑：

```text
                 ┌──────────────┐
                 │ Configuration│
                 └──────┬───────┘
                        │
              ┌─────────┴─────────┐
              │                   │
        ┌─────▼─────┐       ┌─────▼─────┐
        │ Geometry  │       │   Color   │
        └─────┬─────┘       └─────┬─────┘
              │                   │
        ┌─────▼─────┐             │
        │  Pattern  │             │
        └─────┬─────┘             │
              │                   │
        ┌─────▼─────┐             │
        │  Layout   │             │
        └─────┬─────┘             │
              │                   │
        ┌─────▼─────┐             │
        │   Motion  │             │
        └─────┬─────┘             │
              │                   │
              └────────┬──────────┘
                       │
                ┌──────▼──────┐
                │  Material   │
                └──────┬──────┘
                       │
                ┌──────▼──────┐
                │ Scene Model │
                └─────────────┘
```

实际实现应允许：

- 跳过未启用的可选层；
- 根据输入条件改变依赖关系；
- 对无依赖关系的节点并行执行；
- 根据失效范围只执行必要阶段；
- 在依赖不满足时拒绝执行或使用明确声明的降级策略。

### 4.4 依赖图约束

执行依赖图必须满足：

1. 不允许存在未声明的数据依赖；
2. 不允许存在循环依赖；
3. Required 依赖必须能够解析；
4. Optional 依赖不得成为隐式必需依赖；
5. Conditional 依赖必须具备明确的启用条件；
6. Temporal 依赖必须使用帧级上下文；
7. 图结构变化必须触发重新规划。

依赖图验证失败时，不得进入正式执行阶段。

---

## 5. Layer Contract

### 5.1 统一执行接口

所有语义层必须实现统一的 Layer Contract。

```ts
type SemanticLayerId =
  | 'geometry'
  | 'pattern'
  | 'layout'
  | 'motion'
  | 'color'
  | 'material';

interface LayerDefinition<TInput, TOutput> {
  id: SemanticLayerId | string;
  version: string;

  dependencies: LayerDependency[];

  validate(
    input: TInput,
    context: LayerContext
  ): ValidationResult;

  execute(
    input: TInput,
    context: LayerContext
  ): Promise<LayerResult<TOutput>> | LayerResult<TOutput>;
}
```

接口中的类型仅定义架构契约。具体 TypeScript 类型和字段由各层专项规范确定。

### 5.2 LayerDependency

```ts
interface LayerDependency {
  layerId: string;

  type:
    | 'required'
    | 'optional'
    | 'conditional'
    | 'temporal';

  condition?: string;

  output?: string;
}
```

依赖声明必须具备稳定标识，以便：

- 执行图构建；
- 依赖验证；
- 失效传播；
- 缓存计算；
- 诊断定位。

### 5.3 LayerContext

```ts
interface LayerContext {
  instanceId: string;
  executionId: string;

  seed: number;

  configurationVersion: number;
  sceneVersion: number;

  signal: AbortSignal;

  dependencies: LayerDependencyResults;

  diagnostics: LayerDiagnostics;
}
```

LayerContext 应提供当前执行所需的最小上下文。

禁止将完整 Runtime 实例直接暴露给所有语义层。

### 5.4 LayerResult

```ts
interface LayerResult<T> {
  layerId: string;
  layerVersion: string;

  executionId: string;

  inputHash: string;
  outputHash: string;

  value: T;

  metadata: {
    duration: number;
    deterministic: boolean;
    cacheable: boolean;
  };
}
```

LayerResult 必须具备可追踪的执行身份和输入输出摘要。

### 5.5 不可变输出

层执行结果必须遵循不可变原则：

- 不允许原地修改已提交结果；
- 不允许下游阶段修改上游结果；
- 不允许共享可变数组或对象作为隐式状态；
- 输出必须能够进行版本识别；
- 需要修改时必须产生新的结果版本。

---

## 6. Layer Registry 与执行规划

### 6.1 Layer Registry

Runtime 应通过 Layer Registry 管理语义层定义。

```ts
interface LayerRegistry {
  register(definition: LayerDefinition<any, any>): void;

  unregister(layerId: string): void;

  resolve(layerId: string): LayerDefinition<any, any> | undefined;

  list(): LayerDefinition<any, any>[];
}
```

Registry 负责：

- 注册层定义；
- 解析层实现；
- 检查重复标识；
- 验证版本；
- 管理扩展层；
- 提供能力信息。

Registry 不负责执行调度。

### 6.2 Layer Resolver

Layer Resolver 根据当前配置和场景要求确定：

- 哪些层需要启用；
- 哪些层可以跳过；
- 哪些依赖需要解析；
- 哪些实现满足能力要求；
- 是否存在缺失实现。

解析失败必须在 Pipeline 正式执行前暴露。

### 6.3 Execution Planner

Execution Planner 将 Layer Registry 和依赖声明转换为 Semantic Pipeline Execution Plan。

其职责包括：

1. 解析启用层；
2. 构建依赖图；
3. 验证依赖完整性；
4. 检测循环；
5. 拓扑排序；
6. 识别可并行执行阶段；
7. 计算失效传播范围；
8. 生成执行计划。

Execution Planner 不应直接执行领域算法。

### 6.4 与 GAQ-01-02 的关系

GAQ-01-02 定义统一 Semantic Pipeline 的执行模型。

本规范定义六层如何成为该 Pipeline 的执行节点。

关系如下：

```text
Layer Registry
      │
      ▼
Layer Resolver
      │
      ▼
Execution Planner
      │
      ▼
Semantic Pipeline
      │
      ├── Geometry Stage
      ├── Pattern Stage
      ├── Layout Stage
      ├── Motion Stage
      ├── Color Stage
      └── Material Stage
      │
      ▼
Scene Manager
```

六层不得自行建立与 Runtime 并行的第二套执行调度系统。

---

## 7. 配置绑定与失效传播

### 7.1 配置绑定原则

每个语义层必须能够声明其配置依赖。

例如：

| 配置类别 | 主要关联层 | 可能影响 |
|---|---|---|
| 几何参数 | Geometry | Pattern、Layout、Motion、Scene |
| 图案规则 | Pattern | Layout、Motion、Scene |
| 空间约束 | Layout | Motion、Scene |
| 动画参数 | Motion | 帧级动态结果 |
| 色彩方案 | Color | Material、Scene |
| 表现参数 | Material | Scene、Render Preparation |

该表描述常见依赖关系。实际失效范围必须由具体 LayerDefinition 声明，不能仅依赖硬编码映射。

### 7.2 配置变更传播

配置更新应通过 GAQ-01-04 定义的 Configuration Transaction 完成。

基本流程：

```text
Configuration Update
        │
        ▼
Configuration Validation
        │
        ▼
Configuration Diff
        │
        ▼
Layer Dependency Resolution
        │
        ▼
Invalidation Propagation
        │
        ▼
Execution Plan
        │
        ▼
Pipeline Execution
        │
        ▼
Scene Commit
```

### 7.3 失效传播规则

当某一层输入发生变化时：

1. 标记该层输出失效；
2. 查找直接依赖该输出的下游层；
3. 递归传播失效状态；
4. 排除不受影响的独立分支；
5. 重新生成执行计划；
6. 执行必要阶段；
7. 提交新的 Scene Snapshot。

### 7.4 增量执行安全条件

只有同时满足以下条件，才允许复用既有结果：

- 输入摘要一致；
- 层实现版本一致；
- 配置版本兼容；
- 依赖结果摘要一致；
- Seed 一致；
- 确定性要求满足；
- 缓存结果未被标记为失效。

无法证明缓存有效时，必须重新执行。

---

## 8. 静态语义与帧级求值

### 8.1 两类执行阶段

六层语义执行需要区分：

**静态语义生成（Static Semantic Generation）**

负责生成场景的稳定语义结构。

典型阶段：

- Geometry Generation；
- Pattern Generation；
- Layout Resolution；
- Color Assignment；
- Material Resolution；
- Motion Definition。

**帧级动态求值（Frame Evaluation）**

负责根据当前时间计算动态属性。

典型阶段：

- Motion Evaluation；
- 动态变换；
- 动态透明度；
- 动态颜色参数；
- 动态材质属性。

### 8.2 Motion Definition 与 Motion Evaluation

Motion Layer 必须分离动画定义和动画求值。

```ts
interface MotionDefinition {
  id: string;
  targetId: string;
  duration?: number;
  repeat?: boolean;
}

interface MotionEvaluationContext {
  time: number;
  deltaTime: number;
  frameIndex: number;
}

interface MotionEvaluation {
  targetId: string;
  transform?: Transform;
  opacity?: number;
  properties?: Record<string, unknown>;
}
```

以上仅为概念性契约，具体动画属性由 GAQ-02-04 定义。

### 8.3 帧级求值约束

帧级求值必须：

- 使用明确的 FrameContext；
- 不修改静态语义结果；
- 不重新执行无关的 Geometry 或 Pattern 阶段；
- 支持基于绝对时间的确定性求值；
- 在必要时支持基于 deltaTime 的状态更新；
- 能够响应暂停、恢复和停止；
- 能够处理时间跳变。

优先使用基于绝对时间的求值模型，以便支持暂停恢复、跳帧、时间定位和可重复测试。

### 8.4 帧级调度边界

Runtime 的 FrameScheduler 负责：

- 获取当前帧时间；
- 创建 FrameContext；
- 调度 Motion Evaluation；
- 收集动态结果；
- 向 Rendering Coordinator 提交当前帧状态。

Motion Layer 不得自行创建浏览器动画循环或直接调用 `requestAnimationFrame`。

---

## 9. Scene Model 交付契约

### 9.1 六层结果的最终归属

六层语义执行结果应由 Scene Manager 统一接收和组织。

Scene Model 是领域语义与 Renderer 之间的稳定边界。

```text
Six Semantic Layers
        │
        ▼
Layer Results
        │
        ▼
Semantic Pipeline
        │
        ▼
Scene Manager
        │
        ▼
Scene Snapshot
        │
        ▼
Rendering Coordinator
        │
        ▼
Renderer
```

### 9.2 Scene Model 的职责

Scene Model 负责：

- 对象身份；
- 对象层级；
- 几何引用；
- 空间变换；
- 颜色语义；
- 材质语义；
- 动态属性引用；
- 场景版本；
- 场景完整性。

### 9.3 Renderer 输入约束

Renderer 只能消费规范化的 Scene Snapshot 或明确规定的帧级渲染状态。

Renderer 不得：

- 直接解析六层原始配置；
- 自行执行 Geometry Generation；
- 自行执行 Pattern Generation；
- 自行决定 Layout 语义；
- 直接修改语义层结果；
- 为不同 Renderer 重复实现领域算法。

### 9.4 Scene Commit

六层执行完成后，必须经过 Scene Commit。

Scene Commit 应验证：

1. 必需结果是否完整；
2. 对象引用是否有效；
3. 依赖版本是否一致；
4. 结果是否属于当前执行；
5. 场景约束是否满足；
6. 是否存在已取消或过期的执行。

验证通过后，生成新的 Scene Snapshot。

验证失败时，不得覆盖当前有效场景。

### 9.5 事务性提交

Scene Commit 应具备事务语义：

- 新结果在提交前保持隔离；
- 提交成功后统一切换场景版本；
- 提交失败时保留上一有效版本；
- 过期执行不得覆盖更新版本；
- 取消的执行不得提交结果。

---

## 10. 确定性、随机种子与缓存

### 10.1 Seed 管理

随机种子由 Runtime Execution Context 提供。

各层可以基于主 Seed 派生独立子种子，避免不同层的随机调用相互干扰。

推荐采用稳定派生方式：

```text
Master Seed
    │
    ├── Geometry Seed
    ├── Pattern Seed
    ├── Layout Seed
    ├── Color Seed
    └── Material Seed
```

子种子必须由稳定输入计算，不得依赖执行顺序或系统时间。

### 10.2 确定性等级

每个 LayerDefinition 应声明确定性等级：

| 等级 | 含义 | 缓存要求 |
|---|---|---|
| Deterministic | 相同输入产生相同结果 | 可缓存 |
| Conditionally Deterministic | 满足指定条件时结果稳定 | 条件满足时可缓存 |
| Non-deterministic | 结果可能变化 | 默认不缓存 |

### 10.3 缓存 Key

建议采用以下逻辑组成：

```text
Layer Cache Key =
  Layer ID
  + Layer Version
  + Input Hash
  + Dependency Hash
  + Configuration Version
  + Seed
  + Determinism Context
```

缓存 Key 必须包含影响结果的全部语义输入。

### 10.4 缓存边界

缓存属于执行基础设施，不属于语义层内部状态。

Layer 可以声明：

- 是否允许缓存；
- 缓存有效条件；
- 缓存依赖；
- 结果是否可序列化。

实际缓存存储、淘汰和容量管理由 GAQ-06 定义。

---

## 11. 层级能力与可选执行

### 11.1 Capability 声明

每个语义层应声明其能力。

例如：

```ts
interface LayerCapabilities {
  deterministic: boolean;
  supportsIncremental: boolean;
  supportsWorker: boolean;
  supportsAsync: boolean;
  supportsTemporalEvaluation: boolean;
}
```

实际能力必须由实现提供，不得仅通过配置声明虚构能力。

### 11.2 可选层

六层中的某些层可以在特定场景中被禁用。

禁用规则：

- 禁用层不得被加入执行计划；
- Required 依赖指向禁用层时必须报错；
- Optional 依赖指向禁用层时可以跳过；
- Conditional 依赖应根据条件重新解析；
- Scene Model 必须能够识别缺失语义的合法状态。

### 11.3 缺失能力处理

当某个 Renderer 或执行环境不支持所需语义时，应由能力协商机制决定：

- 直接拒绝；
- 使用等价降级；
- 使用受限表现；
- 要求更换 Renderer。

不得静默忽略关键语义。

能力降级必须记录诊断事件。

---

## 12. 错误处理与可观测性

### 12.1 错误分类

语义层错误至少包括：

| 错误类别 | 说明 |
|---|---|
| LayerNotFound | 找不到指定层 |
| LayerVersionMismatch | 层版本不兼容 |
| DependencyMissing | 缺失必需依赖 |
| DependencyCycle | 依赖图存在循环 |
| InputValidationFailed | 输入验证失败 |
| LayerExecutionFailed | 层执行失败 |
| LayerExecutionTimeout | 层执行超时 |
| LayerExecutionCancelled | 层执行取消 |
| ResultValidationFailed | 输出结果验证失败 |
| SceneCommitFailed | 场景提交失败 |

错误应遵循 GAQ-01-05 定义的错误分类和传播机制。

### 12.2 事件要求

每次层执行至少产生以下可观测信息：

- Layer Started；
- Layer Completed；
- Layer Failed；
- Layer Skipped；
- Layer Cache Hit；
- Layer Cache Miss；
- Layer Invalidated；
- Layer Result Committed。

事件必须携带：

- instanceId；
- executionId；
- layerId；
- configurationVersion；
- sceneVersion；
- duration；
- resultHash 或错误信息。

### 12.3 性能指标

至少采集：

- 每层执行耗时；
- 每层缓存命中率；
- 每层执行失败率；
- 每次 Pipeline 总耗时；
- 并行阶段耗时；
- 增量执行比例；
- Scene Commit 耗时；
- 帧级 Motion Evaluation 耗时。

---

## 13. 扩展层与兼容性

### 13.1 扩展层

架构允许在未来增加新的语义层，例如：

- Lighting；
- Texture；
- Composition；
- Spatial Effects；
- Post Processing Semantics。

扩展层必须遵循统一 Layer Contract。

### 13.2 扩展约束

扩展层不得：

- 绕过 Pipeline；
- 直接修改其他层的结果；
- 隐式创建依赖；
- 绕过 Scene Commit；
- 直接绑定某一种 Renderer。

### 13.3 版本兼容

LayerDefinition 必须具有独立版本。

层实现升级时应检查：

- 输入结构兼容性；
- 输出结构兼容性；
- 依赖声明变化；
- 缓存兼容性；
- Scene Model 兼容性。

不兼容升级必须明确声明版本边界。

---

## 14. 测试规范

### 14.1 单层契约测试

每个语义层必须覆盖：

- 输入校验；
- 正常执行；
- 输出结构；
- 错误处理；
- 取消行为；
- 确定性；
- 缓存条件；
- 版本信息。

### 14.2 依赖图测试

必须覆盖：

- 正常拓扑排序；
- 独立节点并行；
- Required 依赖缺失；
- Optional 依赖缺失；
- Conditional 依赖；
- 循环依赖检测；
- 禁用层处理；
- 扩展层注册。

### 14.3 Pipeline 集成测试

必须覆盖：

- 六层完整执行；
- 部分层执行；
- 增量执行；
- 配置变化后的失效传播；
- 结果缓存复用；
- 执行取消；
- 执行失败后的回滚；
- Scene Commit；
- 过期执行隔离。

### 14.4 Motion 测试

必须覆盖：

- 相同时间点结果一致；
- 暂停后恢复；
- 时间跳变；
- 时间倒退；
- 动态属性与静态结果隔离；
- 不触发无关静态阶段；
- 帧级执行取消。

### 14.5 一致性测试

必须验证：

- FULL 与 INCREMENTAL 语义结果等价；
- 缓存命中与重新计算结果等价；
- 不同执行调度顺序不改变确定性结果；
- 不同 Renderer 接收相同 Scene Snapshot；
- Scene Snapshot 不包含未提交的中间结果。

---

## 15. 验收标准

GAQ-01-07 的实现必须满足以下验收要求：

| 编号 | 验收项 | 通过标准 |
|---|---|---|
| AC-01 | 六层统一契约 | 所有内置层实现统一 Layer Contract |
| AC-02 | 层注册 | Layer Registry 能注册、解析和检查版本 |
| AC-03 | 依赖声明 | 每层依赖均可显式描述 |
| AC-04 | 依赖验证 | 能识别缺失依赖和循环依赖 |
| AC-05 | 执行规划 | 能生成有效 Pipeline Execution Plan |
| AC-06 | 并行执行 | 无依赖节点能够并行执行 |
| AC-07 | 配置绑定 | 配置变更能够定位受影响层 |
| AC-08 | 增量执行 | 能够执行受影响层及必要下游层 |
| AC-09 | 结果不可变 | 已提交 Layer Result 不可被原地修改 |
| AC-10 | Motion 分离 | 静态生成与帧级求值相互分离 |
| AC-11 | Scene 交付 | 六层结果统一交付 Scene Manager |
| AC-12 | 事务提交 | Scene Commit 具备原子提交语义 |
| AC-13 | 确定性 | 确定性层满足相同输入相同输出 |
| AC-14 | 缓存安全 | 缓存命中条件可验证 |
| AC-15 | 能力协商 | 不支持的能力不会被静默忽略 |
| AC-16 | 错误传播 | 层级错误遵循统一 Runtime 错误机制 |
| AC-17 | 可观测性 | 每层执行可追踪 |
| AC-18 | 多实例隔离 | 不同 Runtime 实例的层执行状态互不污染 |

---

## 16. 实施要求与边界

### 16.1 实施顺序

建议按以下顺序实施：

1. 定义统一 Layer Contract；
2. 建立 Layer Registry；
3. 将六层现有实现适配为 LayerDefinition；
4. 建立 Layer Resolver；
5. 建立 Execution Planner；
6. 将六层接入 GAQ-01-02 Semantic Pipeline；
7. 接入 GAQ-01-04 配置失效传播；
8. 接入 GAQ-01-05 事件与诊断机制；
9. 建立 Scene Manager 交付和事务提交；
10. 建立完整的六层集成测试。

### 16.2 渐进式迁移

本规范采用增量改造方式。

不要求一次性重写所有现有语义算法。

迁移过程中：

- 保留已有算法；
- 为已有算法增加统一执行适配器；
- 逐步将隐式依赖改为显式依赖；
- 将直接调用迁移到 Pipeline；
- 将 Renderer 侧语义处理迁移到 Scene Model 上游；
- 在兼容期保留必要的旧 API。

### 16.3 禁止事项

禁止出现以下实现：

1. Runtime 直接硬编码六层执行顺序；
2. 各层自行创建独立调度器；
3. 各层直接调用 Renderer；
4. Renderer 直接读取原始语义配置；
5. 下游层修改上游层结果；
6. Motion 每帧重新执行全部静态生成阶段；
7. 配置更新只修改内部对象而不触发执行；
8. 通过隐藏的全局变量传递层间数据；
9. 无法追踪来源的随机数；
10. 未验证依赖图就执行 Pipeline。

---

## 17. 与后续规范的关系

| 后续规范 | 负责内容 |
|---|---|
| GAQ-02-01 | Geometry Layer 领域语义模型 |
| GAQ-02-02 | Pattern Layer 领域语义模型 |
| GAQ-02-03 | Layout Layer 领域语义模型 |
| GAQ-02-04 | Motion Layer 领域语义模型 |
| GAQ-02-05 | Color Layer 领域语义模型 |
| GAQ-02-06 | Material Layer 领域语义模型 |
| GAQ-03 | Scene Model 与 Render Graph |
| GAQ-04 | 多 Renderer 语义一致性 |
| GAQ-05 | Worker 与并行计算 |
| GAQ-06 | 性能、缓存与资源管理 |

GAQ-02 系列应在本规范建立的 Layer Contract 基础上，进一步定义各层的领域对象、算法、输入输出结构和专项约束。

不得在 GAQ-02 中重新建立一套与 GAQ-01 不一致的执行机制。

---

## 18. 最终规范结论

六层语义体系必须从静态模块组织升级为 Runtime 中正式的领域执行体系。

其核心架构关系为：

- 六层定义领域语义；
- Layer Contract 统一执行接口；
- Layer Registry 管理层实现；
- Layer Resolver 解析层能力与依赖；
- Execution Planner 构建执行计划；
- Semantic Pipeline 统一调度；
- Scene Manager 接收和提交规范化结果；
- Rendering Coordinator 将 Scene Snapshot 交付具体 Renderer。

**最终架构原则：语义层负责生成语义，Runtime 负责协调执行，Scene Model 负责承载结果，Renderer 负责表现结果。**

这四个职责边界必须保持稳定。