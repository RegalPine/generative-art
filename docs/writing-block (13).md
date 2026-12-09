

# GAQ-02-06：Material Layer 领域语义模型与视觉材质规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-02-06 |
| 规范名称 | Material Layer 领域语义模型与视觉材质规范 |
| 所属系列 | GAQ-02 六层语义执行体系 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 适用项目 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 上游规范 | GAQ-00-01、GAQ-01 系列、GAQ-02-01 至 GAQ-02-05 |
| 下游规范 | GAQ-03 场景模型与渲染图、GAQ-04 多 Renderer 治理 |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 中 Material Layer 的领域本体、核心数据模型、材质属性、材质组合、参数系统、生成机制、跨语义层协作关系及 Renderer 适配边界。

Material Layer 是六层语义执行体系的最后一层，负责定义几何对象或场景元素的视觉表面表现。

本规范需要解决以下问题：

1. 建立独立于具体 Renderer 的材质领域模型。
2. 明确 Color 与 Material 的职责边界。
3. 建立适用于二维生成式艺术的基础材质体系。
4. 为纹理、渐变、混合、遮罩和视觉效果提供可扩展模型。
5. 建立材质参数、材质组合与材质生成机制。
6. 定义材质与 Geometry、Pattern、Layout、Motion 的协作关系。
7. 建立 Canvas2D、WebGL、WebGPU 之间的材质能力抽象。
8. 为 Scene Model 和 Render Graph 提供稳定的材质输入。

本规范不要求一次性实现所有材质类型，也不要求所有 Renderer 支持相同的高级视觉能力。

## 2. 设计原则

### 2.1 语义独立性

Material 描述视觉对象如何呈现，不负责定义对象的几何结构、空间位置、运动时间或颜色生成算法。

### 2.2 Renderer 无关性

Material Definition 不得直接包含 Canvas2D、WebGL、WebGPU 的底层实现细节。

### 2.3 二维优先

基础材质模型以二维生成式艺术为主要目标，优先支持：

- Fill
- Stroke
- Gradient
- Opacity
- Blend
- Texture
- Pattern Texture
- Shadow
- Glow
- Blur

三维 PBR 属性作为可选扩展，不得成为基础材质模型的强制依赖。

### 2.4 声明式定义

材质应优先通过声明式 Definition 表达，避免将材质逻辑绑定到具体 Renderer 或命令式绘制代码。

### 2.5 能力诚实

Renderer 必须准确声明自身支持的材质能力。无法实现的属性必须明确降级、诊断或拒绝，不得静默忽略并宣称完整支持。

### 2.6 可复现性

材质生成、参数解析和随机纹理生成必须支持确定性种子及可复现结果。

### 2.7 可组合性

材质应支持基础属性组合、高级效果组合以及可验证的材质图结构。

## 3. Material Layer 本体定位

### 3.1 本体定义

Material Layer 是六层语义执行体系中负责视觉表面表达的语义层。

它接收上游语义层产生的几何对象、空间关系、颜色结果及时间驱动参数，生成可以被 Scene Model 和 Renderer 消费的材质描述。

Material Layer 负责回答：

- 对象表面使用什么视觉表达？
- 颜色如何作用于对象表面？
- 对象边缘如何呈现？
- 对象是否具有纹理？
- 多种视觉效果如何组合？
- 材质参数如何响应时间和状态变化？

Material Layer 不负责回答：

- 对象是什么形状？
- 对象如何排列？
- 对象位于什么位置？
- 对象如何运动？
- 使用什么算法生成颜色？

### 3.2 Material 与 Shader 的区别

| 概念 | 职责 |
|---|---|
| Material | 跨 Renderer 的视觉材质语义 |
| Material Definition | 材质的声明式定义 |
| Material Instance | 某个对象使用的材质实例 |
| Material Adapter | 将材质语义转换为 Renderer 可执行表达 |
| Shader | GPU 渲染实现中的着色程序 |
| Texture Resource | 材质使用的纹理资源 |
| Render State | Renderer 执行绘制时需要的状态 |

Material 不是 Shader 的别名。

一个 Material 可以在 Canvas2D 中转换为绘制参数，在 WebGL/WebGPU 中转换为 Shader 参数和 GPU 资源。

这些实现可以不同，但应尽可能保持相同的语义结果。

## 4. 核心领域模型

### 4.1 MaterialDefinition

MaterialDefinition 描述一个可复用的材质定义。

核心字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | 全局或命名空间内唯一标识 |
| name | string | 材质名称 |
| version | string | 材质定义版本 |
| description | string | 材质说明 |
| category | MaterialCategory | 材质分类 |
| properties | MaterialProperty[] | 材质属性 |
| parameters | MaterialParameter[] | 可配置参数 |
| composition | MaterialComposition | 可选组合定义 |
| metadata | Record | 扩展元数据 |

MaterialDefinition 应当是不可变定义。

运行时修改应通过创建新版本或 MaterialInstance 参数覆盖实现，不得直接修改共享定义。

### 4.2 MaterialInstance

MaterialInstance 表示材质在具体场景或对象上的实例。

核心字段：

- instanceId
- definitionId
- definitionVersion
- parameterValues
- overrides
- resourceBindings
- status
- metadata

MaterialInstance 必须与 MaterialDefinition 分离。

同一个 MaterialDefinition 可以被多个对象实例化，每个实例拥有独立的参数覆盖。

### 4.3 MaterialProperty

MaterialProperty 表示材质中的具体视觉属性。

核心字段：

- name
- type
- value
- defaultValue
- constraints
- animatable
- rendererRequirements

属性值必须具有明确类型和语义。

禁止将所有属性统一存储为无类型字符串。

### 4.4 MaterialParameter

MaterialParameter 是可以被外部修改或动画驱动的材质参数。

核心字段：

- name
- type
- defaultValue
- min
- max
- unit
- enumValues
- animatable
- description

参数应支持运行时验证。

### 4.5 MaterialResult

MaterialResult 是材质语义解析后的标准结果。

建议包含：

- materialInstanceId
- resolvedProperties
- resolvedColorReferences
- resolvedResources
- compositionPlan
- requiredCapabilities
- diagnostics
- cacheKey

MaterialResult 不得直接包含具体 Renderer 的内部对象。

### 4.6 MaterialBinding

MaterialBinding 描述材质与场景对象之间的关联。

核心字段：

- targetId
- materialInstanceId
- bindingType
- priority
- enabled
- overrides

一个对象可以拥有多个材质绑定，但其叠加顺序必须明确。

### 4.7 MaterialVariant

MaterialVariant 表示同一材质定义的可选视觉变体。

例如：

- Light
- Dark
- Soft
- HighContrast
- Grainy
- Minimal

变体应通过参数差异或组合差异定义，不应复制整套材质实现。

### 4.8 MaterialComposition

MaterialComposition 表示多个材质或材质效果组成的复合材质。

组合必须具有明确的输入、输出和执行顺序。

## 5. 材质属性分类

### 5.1 基础二维属性

基础二维材质属性包括：

| 属性 | 语义 | 优先级 |
|---|---|---|
| Fill | 内部填充 | P0 |
| Stroke | 边缘描绘 | P0 |
| Opacity | 整体透明度 | P0 |
| Blend | 混合模式 | P1 |
| Gradient | 渐变表达 | P0 |
| Texture | 表面纹理 | P1 |
| Pattern Texture | 程序化纹理 | P1 |
| Shadow | 阴影效果 | P2 |
| Glow | 发光效果 | P2 |
| Blur | 模糊效果 | P2 |

P0 为基础能力，P1 为重要扩展，P2 为高级视觉能力。

### 5.2 Fill

Fill 定义几何区域内部的视觉填充。

建议支持：

- Solid Fill
- Linear Gradient
- Radial Gradient
- Conic Gradient
- Texture Fill
- Procedural Fill

Fill 应引用 Color Layer 的颜色结果，不应重新实现颜色生成和调色板管理。

### 5.3 Stroke

Stroke 定义几何对象边缘的视觉表现。

建议支持：

- strokeColor
- strokeWidth
- lineCap
- lineJoin
- miterLimit
- dashArray
- dashOffset
- alignment

Stroke 的几何边界由 Geometry 提供，Stroke 的视觉表现由 Material 定义。

### 5.4 Opacity

Opacity 定义材质整体透明度。

其有效值范围为：

\[
0 \leq opacity \leq 1
\]

Opacity 与 Color Alpha 必须有明确的合成规则。

建议采用：

\[
\alpha_{effective}
=
\alpha_{color}
\times
opacity_{material}
\]

如果材质组合中存在多级透明度，还必须定义每一级的合成顺序。

### 5.5 Blend

Blend 定义当前材质与目标绘制上下文之间的混合方式。

基础模式建议包括：

- Normal
- Multiply
- Screen
- Overlay
- Darken
- Lighten
- Difference
- Exclusion

Renderer 必须声明每种模式是否原生支持，以及是否需要离屏缓冲或其他替代实现。

### 5.6 Texture

Texture 定义材质表面的纹理表达。

纹理类型包括：

- Image Texture
- Noise Texture
- Grain Texture
- Dot Texture
- Line Texture
- Grid Texture
- Procedural Texture

TextureDefinition 应包含：

- textureType
- parameters
- coordinateSpace
- scale
- rotation
- offset
- repeatMode
- resourceReference

程序化纹理应支持确定性生成。

### 5.7 PBR 扩展属性

以下属性可以作为高级扩展：

- Metallic
- Roughness
- Specular
- Normal
- Ambient Occlusion
- Transmission

这些属性主要服务于具备相应渲染能力的扩展 Renderer。

基础二维 Renderer 不需要实现完整 PBR 模型。

如果某个 Renderer 不支持这些属性，必须通过能力声明和诊断机制说明。

### 5.8 效果类属性

Shadow、Glow、Blur、Displacement 等效果应被定义为可组合的 Material Effect。

应区分：

1. 材质核心语义。
2. 可选效果语义。
3. Renderer 专属效果实现。

Renderer 专属效果不得反向污染跨 Renderer 的基础材质定义。

## 6. 二维材质模型与 PBR 扩展模型

### 6.1 基础二维模型

基础二维模型应覆盖：

- Fill
- Stroke
- Gradient
- Opacity
- Blend
- Texture
- Material Effect

它应当成为引擎最先实现和稳定维护的材质能力集合。

### 6.2 PBR 扩展模型

PBR 属性应位于独立扩展命名空间。

例如：

`extensions.pbr.metallic`

`extensions.pbr.roughness`

扩展字段必须包含能力要求和兼容性信息。

### 6.3 不得混淆的设计边界

不得将 WebGL Shader Uniform、WebGPU BindGroup、CanvasRenderingContext2D 参数直接定义为通用 MaterialProperty。

这些对象属于 Renderer Adapter 的实现层。

## 7. Material Graph 与材质组合

### 7.1 组合模型

Material Graph 用于表达材质的组合和效果处理关系。

建议节点类型：

- Material Input
- Color Input
- Texture Input
- Fill
- Stroke
- Blend
- Mask
- Transform
- Effect
- Output

### 7.2 图结构要求

Material Graph 必须满足：

1. 节点具有稳定 ID。
2. 连接具有明确类型。
3. 输入输出类型兼容。
4. 不允许非法循环。
5. 执行顺序可以确定。
6. 不支持的节点可以被诊断。
7. 图结构可以序列化和反序列化。

### 7.3 循环检测

基础材质图采用 DAG 模型。

\[
G=(V,E)
\]

必须确保：

\[
G \text{ is acyclic}
\]

未来若需要支持反馈效果，应通过独立的时间反馈扩展实现，不得破坏基础 DAG 执行模型。

### 7.4 材质组合执行

MaterialComposition 应生成 CompositionPlan。

CompositionPlan 负责表达节点执行顺序、资源依赖、Renderer 能力要求和中间结果。

Material Layer 负责生成计划，不负责执行具体绘制命令。

## 8. 材质参数系统

### 8.1 参数类型

基础参数类型：

- number
- integer
- boolean
- string
- enum
- color-reference
- vector2
- vector3
- resource-reference

### 8.2 参数验证

参数必须支持：

- 类型验证
- 数值范围验证
- 枚举值验证
- 单位验证
- 引用有效性验证
- 资源存在性验证

非法参数不得静默转换为默认值。

### 8.3 参数动画

MaterialParameter 可以声明 `animatable`。

Motion Layer 可以驱动：

- Opacity
- Stroke Width
- Gradient Offset
- Texture Scale
- Texture Rotation
- Glow Intensity
- Blur Radius
- Blend Parameters

Material Layer 只定义参数及其求值结果，不负责时间线和动画调度。

### 8.4 参数默认值

所有可选参数必须具有明确默认值或明确的未设置语义。

不得依赖不同 Renderer 的隐式默认行为。

## 9. Material Generator、Registry 与 Preset

### 9.1 Material Generator

Material Generator 负责根据材质定义和上下文生成 MaterialInstance 或 MaterialResult。

生成器必须遵循统一输入输出契约。

输入包括：

- MaterialDefinition
- MaterialGenerationContext
- ParameterOverrides
- RandomSeed
- ResourceResolver

输出包括：

- MaterialResult
- Diagnostics
- ResourceDependencies

### 9.2 Material Registry

MaterialRegistry 负责注册和查询材质定义及生成器。

必须支持：

- register
- unregister
- get
- has
- list
- resolve
- validate

重复 ID 注册必须具有明确策略，默认禁止无提示覆盖。

### 9.3 Material Preset

Preset 是可复用的材质配置模板。

建议初始分类：

- Minimal
- Geometric
- Editorial
- Organic
- Technical
- Retro
- Gradient
- Textured

Preset 不应与具体 Renderer 绑定。

### 9.4 扩展机制

第三方材质扩展应提供：

- Definition
- Generator
- Parameter Schema
- Capability Requirements
- Resource Requirements
- Compatibility Metadata

扩展加载必须经过合法性验证。

## 10. Material 与 Color Layer 的协作

### 10.1 职责边界

Color Layer 负责颜色语义。

Material Layer 负责颜色在视觉表面上的应用方式。

| 能力 | 所属层 |
|---|---|
| 色彩空间 | Color |
| 调色板生成 | Color |
| 色彩关系 | Color |
| 颜色分配 | Color |
| Fill 使用颜色 | Material |
| Stroke 使用颜色 | Material |
| 纹理颜色混合 | Material |
| 渐变在表面上的表达 | Material |
| 材质透明度 | Material |

### 10.2 颜色引用

Material 应通过引用使用 Color Layer 的结果。

引用类型可以包括：

- ColorDefinition Reference
- ColorToken Reference
- ColorInstance Reference
- ColorResult Reference

不得在 Material 中复制完整的 Palette Generator 或 Color Assignment 逻辑。

### 10.3 色彩空间一致性

Material Adapter 必须遵循 Color Layer 的色彩空间约定。

对于需要颜色插值、混合或纹理合成的操作，必须明确其计算空间。

不得因为 Renderer 不同而随意改变颜色语义。

## 11. 与其他语义层的边界

### 11.1 Geometry Layer

Geometry 提供几何区域和边界。

Material 负责将材质绑定到几何区域。

Material 不得改变 Geometry 的拓扑结构。

### 11.2 Pattern Layer

Pattern 可以为纹理和材质分区提供结构信息。

Material 可以利用 Pattern 的结果生成程序化表面表达。

但 Pattern 不负责定义材质属性和材质组合。

### 11.3 Layout Layer

Layout 提供空间组织和变换结果。

Material 可以使用对象的局部坐标或世界坐标进行纹理映射。

Material 不得修改 Layout 结果。

### 11.4 Motion Layer

Motion 可以驱动材质参数。

Material 不负责时间线、关键帧、插值和动画调度。

### 11.5 Color Layer

Color 提供颜色结果。

Material 决定颜色如何参与 Fill、Stroke、Texture 和 Blend。

## 12. Scene Model 集成

### 12.1 材质绑定

Scene Node 可以通过 MaterialBinding 引用一个或多个 MaterialInstance。

Scene Node 不应复制 MaterialDefinition 的完整内容。

### 12.2 Scene Snapshot

Scene Snapshot 必须能够确定：

- 材质定义版本
- 材质实例参数
- 材质资源引用
- 材质组合关系
- 材质能力需求

这样才能保证场景快照可复现。

### 12.3 资源依赖

MaterialResult 必须声明其依赖的纹理、渐变缓存、图形资源和外部资源。

Scene Runtime 应能够根据场景引用关系管理这些资源的生命周期。

### 12.4 与 Render Graph 的关系

Material Layer 输出材质语义结果和组合计划。

Render Graph 决定这些结果如何进入渲染执行流程。

Material Layer 不得直接控制 Render Graph 的底层 Pass 调度。

## 13. Renderer 能力抽象

### 13.1 MaterialCapability

Renderer 必须声明自身的材质能力。

建议能力项：

| 能力 | Canvas2D | WebGL | WebGPU |
|---|---|---|---|
| Solid Fill | 基础支持 | 基础支持 | 基础支持 |
| Stroke | 基础支持 | 需适配 | 需适配 |
| Linear Gradient | 基础支持 | 需适配 | 需适配 |
| Radial Gradient | 基础支持 | 需适配 | 需适配 |
| Blend | 部分支持 | 需适配 | 需适配 |
| Texture | 部分支持 | 需适配 | 需适配 |
| Procedural Texture | 受限 | 可扩展 | 可扩展 |
| Shadow | 基础支持 | 需适配 | 需适配 |
| Glow | 需扩展 | 可扩展 | 可扩展 |
| PBR | 不要求 | 可扩展 | 可扩展 |

表中描述的是能力设计方向，不代表当前代码已经实现这些能力。

### 13.2 MaterialAdapter

MaterialAdapter 负责将 MaterialResult 转换为目标 Renderer 的材质执行描述。

建议接口：

- supports
- validate
- compile
- resolveResources
- createBindings
- dispose

### 13.3 能力匹配

Renderer 选择完成后，Runtime 应执行材质能力匹配。

如果目标 Renderer 不支持某个属性，应按以下策略处理：

1. 使用语义等价的替代实现。
2. 使用明确声明的近似降级。
3. 禁用非关键效果并产生诊断。
4. 对不可降级的关键属性拒绝执行。

### 13.4 降级策略

每个可降级属性应声明：

- fallbackMode
- fallbackValue
- visualDeviation
- diagnosticCode

不得将不可实现的属性静默删除。

### 13.5 跨 Renderer 一致性

一致性不意味着不同 Renderer 必须使用相同底层算法。

一致性意味着：

- 属性含义一致。
- 参数范围一致。
- 透明度规则一致。
- 颜色空间规则一致。
- 组合顺序一致。
- 降级行为可解释。

## 14. 材质资源管理

### 14.1 资源分类

材质资源包括：

- Image Texture
- Procedural Texture
- Gradient Resource
- GPU Texture
- GPU Buffer
- Intermediate Render Target
- Effect Resource

### 14.2 Resource Ownership

资源必须具有明确所有者。

建议生命周期：

1. 创建资源。
2. 注册资源引用。
3. 绑定 MaterialInstance。
4. 被 Scene 使用。
5. 解除引用。
6. 回收资源。

### 14.3 引用计数

共享资源可以采用引用计数管理。

资源销毁必须满足：

\[
refCount=0
\]

但 GPU 资源还需要考虑异步提交和 GPU 使用完成状态，不能仅根据 JavaScript 引用消失就立即释放。

### 14.4 缓存

材质缓存应区分：

- Definition Cache
- Instance Resolution Cache
- Composition Plan Cache
- Texture Cache
- Renderer Resource Cache

不同 Renderer 的资源缓存不得混用。

### 14.5 资源释放

MaterialAdapter 必须提供资源释放能力。

Runtime 销毁或 Renderer 切换时，应释放不再使用的 Renderer 专属资源。

## 15. 确定性、增量计算与缓存

### 15.1 确定性

同一 MaterialDefinition、参数集合、随机种子和资源输入，应产生相同的 MaterialResult。

### 15.2 缓存 Key

建议缓存 Key 由以下因素构成：

- definitionId
- definitionVersion
- parameterValues
- overrides
- colorReferenceVersion
- compositionVersion
- generatorVersion
- relevantResourceVersion

### 15.3 增量更新

只有受影响的材质属性发生变化时，才应重新计算对应结果。

例如：

- Opacity 变化，不应重新生成 Texture。
- Stroke Width 变化，不应重新生成 Color Palette。
- Texture Scale 变化，不应重新执行 Geometry Generator。
- ColorToken 变化，应使引用该 Token 的材质结果失效。

### 15.4 缓存失效

缓存失效必须遵循依赖关系。

不得因为局部材质属性更新而无条件清空全部场景资源。

## 16. 错误、诊断与可观测性

### 16.1 错误分类

建议定义：

| 错误类型 | 说明 |
|---|---|
| MATERIAL_DEFINITION_INVALID | 材质定义无效 |
| MATERIAL_PARAMETER_INVALID | 参数不合法 |
| MATERIAL_REFERENCE_NOT_FOUND | 引用不存在 |
| MATERIAL_GRAPH_INVALID | 材质图结构无效 |
| MATERIAL_CYCLE_DETECTED | 检测到非法循环 |
| MATERIAL_CAPABILITY_UNSUPPORTED | Renderer 不支持所需能力 |
| MATERIAL_RESOURCE_FAILED | 材质资源加载或创建失败 |
| MATERIAL_COMPILE_FAILED | 材质适配或编译失败 |
| MATERIAL_FALLBACK_APPLIED | 已应用降级策略 |

错误码应在正式实现中统一纳入 Runtime 错误体系。

### 16.2 诊断信息

诊断信息至少包含：

- code
- severity
- message
- materialId
- instanceId
- property
- renderer
- fallback
- cause

### 16.3 事件

建议事件：

- material:registered
- material:resolved
- material:updated
- material:invalidated
- material:fallback
- material:resource-created
- material:resource-disposed
- material:error

### 16.4 Metrics

建议监控：

- materialResolveDuration
- materialCompileDuration
- materialCacheHitRate
- materialCacheMissRate
- materialResourceCount
- materialFallbackCount
- materialGraphNodeCount
- materialUpdateCount

## 17. 公共 API 与 TypeScript 契约

以下接口用于定义目标契约，具体实现可以根据现有项目代码进行适配。

```ts
export type MaterialCategory =
  | "basic"
  | "gradient"
  | "textured"
  | "procedural"
  | "composite"
  | "extended";

export interface MaterialDefinition {
  id: string;
  name: string;
  version: string;
  category: MaterialCategory;
  properties: MaterialProperty[];
  parameters?: MaterialParameter[];
  composition?: MaterialComposition;
  metadata?: Record<string, unknown>;
}

export interface MaterialProperty {
  name: string;
  type: string;
  value: unknown;
  animatable?: boolean;
  constraints?: MaterialConstraints;
}

export interface MaterialParameter {
  name: string;
  type: string;
  defaultValue: unknown;
  min?: number;
  max?: number;
  unit?: string;
  animatable?: boolean;
}

export interface MaterialInstance {
  instanceId: string;
  definitionId: string;
  definitionVersion: string;
  parameterValues: Record<string, unknown>;
  overrides?: Record<string, unknown>;
}

export interface MaterialResult {
  materialInstanceId: string;
  resolvedProperties: Record<string, unknown>;
  resolvedResources: MaterialResourceReference[];
  requiredCapabilities: string[];
  diagnostics: MaterialDiagnostic[];
  cacheKey: string;
}

export interface MaterialBinding {
  targetId: string;
  materialInstanceId: string;
  priority?: number;
  enabled: boolean;
  overrides?: Record<string, unknown>;
}

export interface MaterialAdapter {
  readonly rendererId: string;

  supports(
    capability: MaterialCapability
  ): boolean;

  validate(
    material: MaterialResult
  ): MaterialDiagnostic[];

  compile(
    material: MaterialResult,
    context: MaterialAdapterContext
  ): Promise<MaterialAdapterResult>;

  dispose(): Promise<void>;
}
```

### 17.1 接口约束

1. 公共 API 不得暴露 Renderer 私有对象。
2. MaterialDefinition 应保持不可变。
3. MaterialInstance 应允许独立参数覆盖。
4. MaterialResult 应可诊断、可缓存。
5. MaterialAdapter 必须具有资源释放契约。
6. 异步材质资源准备必须支持取消或失效处理。
7. API 应与 GAQ-01 的 Runtime 生命周期和错误传播机制一致。

## 18. 测试规范

### 18.1 领域模型测试

验证：

- MaterialDefinition 合法性。
- MaterialInstance 隔离性。
- 参数默认值。
- 属性类型。
- 版本管理。
- 材质引用完整性。

### 18.2 参数系统测试

验证：

- 类型检查。
- 范围检查。
- 单位检查。
- 默认值解析。
- 参数覆盖。
- 非法值诊断。

### 18.3 Material Graph 测试

验证：

- 图结构合法性。
- 节点连接。
- 类型兼容。
- 循环检测。
- 执行顺序。
- CompositionPlan 确定性。

### 18.4 Color 集成测试

验证：

- ColorToken 引用。
- ColorResult 引用。
- 颜色空间一致性。
- Alpha 合成规则。
- Color 更新后的缓存失效。

### 18.5 Motion 集成测试

验证：

- 可动画参数声明。
- 参数边界。
- 动画参数更新。
- 多实例参数隔离。
- 时间采样结果确定性。

### 18.6 Renderer 一致性测试

验证：

- 相同 MaterialResult 的不同 Renderer 输出。
- Fill、Stroke、Gradient 的基本一致性。
- Opacity 合成。
- Blend 降级。
- Texture 能力差异。
- 不支持属性的诊断行为。

### 18.7 资源生命周期测试

验证：

- 资源创建。
- 资源共享。
- 引用计数。
- Renderer 切换。
- Scene 销毁。
- 异步资源取消。
- GPU 资源释放。

### 18.8 视觉回归测试

建立基础材质样例集：

- Solid Fill
- Linear Gradient
- Radial Gradient
- Stroke
- Transparency
- Blend
- Texture
- Composite Material
- Shadow
- Glow

不同 Renderer 的视觉差异必须能够被量化或记录。

## 19. 验收标准

GAQ-02-06 的实现达到以下条件，方可视为完成：

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| MAT-001 | MaterialDefinition 与 MaterialInstance 分离 | P0 |
| MAT-002 | 基础二维材质属性模型完整 | P0 |
| MAT-003 | Fill、Stroke、Opacity 可解析 | P0 |
| MAT-004 | Material 可以引用 Color Layer 结果 | P0 |
| MAT-005 | MaterialBinding 可以关联 Scene Node | P0 |
| MAT-006 | 参数系统具备类型与范围验证 | P0 |
| MAT-007 | MaterialResult 不依赖具体 Renderer | P0 |
| MAT-008 | MaterialAdapter 具备能力检查 | P0 |
| MAT-009 | 不支持属性具有明确诊断或降级 | P0 |
| MAT-010 | Material 资源具备生命周期管理 | P1 |
| MAT-011 | Material Graph 支持组合与循环检测 | P1 |
| MAT-012 | 材质参数可以被 Motion 驱动 | P1 |
| MAT-013 | 材质结果具备缓存和增量失效机制 | P1 |
| MAT-014 | 至少完成 Canvas2D 基础材质适配 | P0 |
| MAT-015 | WebGL/WebGPU 能力声明与适配契约建立 | P1 |
| MAT-016 | 具备跨 Renderer 材质一致性测试 | P1 |
| MAT-017 | 高级 PBR 能力采用独立扩展模型 | P2 |

## 20. 分阶段实施建议

### Phase 1：基础材质领域模型

- MaterialDefinition
- MaterialInstance
- MaterialProperty
- MaterialParameter
- MaterialResult
- MaterialBinding

目标：建立独立、可验证的材质领域模型。

### Phase 2：基础二维材质

- Fill
- Stroke
- Opacity
- Gradient
- Blend

目标：完成 Canvas2D 基础材质表达。

### Phase 3：Color 与 Scene 集成

- Color Reference
- Material Binding
- Scene Snapshot
- Resource Dependency

目标：打通 Color、Material 和 Scene 的语义链路。

### Phase 4：材质组合和纹理

- Texture
- Procedural Texture
- Material Graph
- MaterialComposition
- Effect Pipeline

目标：建立可组合的生成式材质能力。

### Phase 5：多 Renderer 适配

- MaterialCapability
- MaterialAdapter
- Fallback Strategy
- WebGL/WebGPU Integration
- Conformance Tests

目标：建立跨 Renderer 的一致材质语义。

### Phase 6：性能与高级扩展

- Incremental Resolution
- Material Cache
- Resource Pool
- PBR Extension
- Advanced Effects

目标：形成可扩展、可维护的材质系统。

## 21. 禁止事项

以下设计不符合本规范：

1. 将 Material 与 Shader 直接等同。
2. 将 WebGL/WebGPU 私有字段放入通用材质模型。
3. 在 Material Layer 中重新实现 Color Generator。
4. 在 Material Layer 中修改 Geometry 拓扑。
5. 在 Material Layer 中管理 Motion Timeline。
6. 将所有材质属性定义为无类型对象。
7. 在不支持材质能力时静默忽略。
8. 将所有材质资源统一交给全局单例管理。
9. 因单个材质参数变化而无条件重建整个 Scene。
10. 将 PBR 作为所有 Renderer 的强制能力。
11. 将材质实例与材质定义混合存储。
12. 在 Renderer Adapter 中复制完整的领域材质规则。

## 22. 与后续规范的关系

GAQ-02-06 完成后，六层语义体系的领域规范全部具备独立定义：

| 语义层 | 规范编号 | 核心职责 |
|---|---|---|
| Geometry | GAQ-02-01 | 几何对象及其结构 |
| Pattern | GAQ-02-02 | 图案结构与生成 |
| Layout | GAQ-02-03 | 空间组织与布局 |
| Motion | GAQ-02-04 | 时间与运动 |
| Color | GAQ-02-05 | 色彩语义与生成 |
| Material | GAQ-02-06 | 表面视觉表达 |

下一阶段 GAQ-03 将把六层语义结果整合到统一场景模型中。

GAQ-03 必须重点解决：

- Scene Node 的领域模型。
- 六层语义结果如何进入 Scene。
- Scene Graph 的组织方式。
- Scene Snapshot 与不可变场景状态。
- Scene 与 Render Graph 的边界。
- Scene 更新与增量渲染。
- 场景资源依赖和生命周期。

MaterialResult 应作为 Scene Model 的一种语义输入，而不是直接成为 Renderer 的绘制命令。

## 23. 规范冻结建议

建议将以下决策作为 GAQ-02-06 的冻结候选：

1. Material Layer 是独立的视觉材质语义层。
2. Material 与 Shader 严格分离。
3. 二维材质模型是基础能力，PBR 是可选扩展。
4. MaterialDefinition 与 MaterialInstance 分离。
5. Material 通过 Color Reference 使用 Color Layer 的结果。
6. Material 通过 MaterialBinding 关联 Scene Node。
7. Material Graph 采用基础 DAG 模型。
8. MaterialAdapter 负责 Renderer 适配。
9. Renderer 必须声明材质能力并提供明确降级行为。
10. 材质资源必须具有明确的所有权和生命周期。
11. MaterialResult 必须支持确定性解析、诊断和缓存。
12. Motion 负责驱动材质参数，Material 不负责时间管理。

**当前状态：Proposed。**

本规范待评审确认后，方可冻结为正式基线。

---

**文档结束**

