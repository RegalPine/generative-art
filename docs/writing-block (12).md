# GAQ-02-05：Color Layer 领域语义模型与生成式色彩规范

- **规范编号**：GAQ-02-05
- **规范名称**：Color Layer Domain Semantic Model and Generative Color Specification
- **所属项目**：Generative Geometric Art Engine
- **NPM Package**：`@regalpine/generative-art`
- **规范版本**：V1.0
- **规范状态**：Proposed
- **所属系列**：GAQ-02 六层语义执行体系
- **前置规范**：
  - GAQ-00-01：总体质量治理与架构基线规范
  - GAQ-01-01：核心运行时架构重构规范
  - GAQ-01-02：Semantic Pipeline 执行模型与阶段编排规范
  - GAQ-01-05：Runtime 事件系统、错误传播与可观测性规范
  - GAQ-01-07：Runtime 与六层语义体系的集成及执行边界规范
  - GAQ-02-01：Geometry Layer 领域语义模型与几何生成规范
  - GAQ-02-02：Pattern Layer 领域语义模型与生成式图案规范
  - GAQ-02-03：Layout Layer 领域语义模型与空间布局规范
  - GAQ-02-04：Motion Layer 领域语义模型与时间驱动运动规范

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 六层语义体系中 Color Layer 的领域本体、色彩数据模型、色彩空间、调色板、色彩关系、生成规则、色彩分配、色彩变换、动态色彩协作及执行契约。

Color Layer 的核心任务是：

> 将色彩意图、色彩空间、调色板、色彩关系和生成规则转化为具有明确语义、可计算、可复现且可被渲染系统消费的色彩结果。

本规范重点解决以下问题：

1. 明确 Color Layer 与 Geometry、Pattern、Layout、Motion、Material 的职责边界。
2. 建立统一的色彩领域对象模型。
3. 规范颜色表示、色彩空间和颜色转换。
4. 建立调色板及其生成、管理和组合机制。
5. 建立色彩关系与配色规则模型。
6. 支持基于对象属性、空间位置和图案结构的色彩分配。
7. 建立颜色变换、色彩插值和色彩渐变机制。
8. 支持程序化、随机化和确定性配色。
9. 支持 Motion 驱动的动态色彩变化。
10. 明确 ColorResult 与 Scene Model、Material Layer 的集成方式。
11. 建立色彩缓存、增量计算、测试和质量验证体系。

## 2. 设计原则

### 2.1 色彩语义独立

Color Layer 负责色彩定义、生成、关系和分配。

它不负责：

- 定义几何形状。
- 决定对象的空间排列。
- 定义对象的运动轨迹。
- 决定材质如何实现表面视觉效果。
- 直接调用 Renderer 的绘制 API。

### 2.2 色彩空间显式化

所有颜色数据必须具有明确的色彩空间语义。

不得将不同色彩空间中的数值视为可以直接互换的通用 RGB 数值。

### 2.3 感知一致性

涉及色彩差异、色彩插值、明度变化和调色板生成时，应优先考虑感知均匀性。

不得仅依赖 RGB 数值的线性变化来代表视觉上均匀的色彩变化。

### 2.4 声明式配色

调用方优先声明：

- 配色意图。
- 调色板。
- 色彩关系。
- 色彩分配策略。
- 色彩约束。
- 生成参数。

Color Engine 根据声明生成最终色彩结果。

### 2.5 确定性

相同色彩定义、相同输入、相同配置和相同随机种子，应产生一致的色彩结果。

### 2.6 与渲染实现解耦

ColorResult 必须是与具体渲染后端无关的语义数据。

Canvas2D、WebGL 和 WebGPU 可以采用不同的底层颜色表示和转换方式，但必须遵循统一的 ColorResult 语义。

---

## 3. Color Layer 本体定位

六层语义体系的职责关系：

| 语义层 | 核心问题 | 主要职责 |
|---|---|---|
| Geometry | 对象是什么形状 | 几何定义与生成 |
| Pattern | 对象如何形成图案 | 重复、对称、分布和结构 |
| Layout | 对象如何占据空间 | 空间组织和布局求解 |
| Motion | 对象如何随时间变化 | 时间驱动和运动求值 |
| Color | 对象如何表达颜色 | 色彩定义、关系、生成和分配 |
| Material | 对象如何表达视觉表面 | 材质与表面表现 |

### 3.1 Color 的核心定义

Color 是描述视觉对象颜色属性及其关系的语义模型。

Color Layer 管理：

- 单个颜色。
- 颜色集合。
- 调色板。
- 色彩关系。
- 色彩生成规则。
- 色彩分配规则。
- 色彩变换。
- 色彩插值。
- 色彩约束。

### 3.2 Color 与 Material 的区别

Color 描述颜色本身。

Material 描述对象如何通过表面属性表达视觉效果。

例如：

- 红色属于 Color。
- 金属表面属于 Material。
- 红色金属属于 Color 与 Material 的组合。
- 发光材质的发光强度属于 Material 属性，而其发光颜色属于 Color 属性。

不得将颜色、材质和渲染效果混合成一个不可区分的数据结构。

---

## 4. 核心领域模型

### 4.1 ColorDefinition

ColorDefinition 表示一个颜色定义。

```ts
type ColorSpace =
  | "srgb"
  | "linear-srgb"
  | "display-p3"
  | "hsl"
  | "hsv"
  | "oklab"
  | "oklch";

interface ColorDefinition {
  id: string;

  space: ColorSpace;

  components: number[];

  alpha?: number;

  metadata?: Record<string, unknown>;
}
```

要求：

1. 每个 ColorDefinition 必须声明色彩空间。
2. 分量数量必须与对应色彩空间一致。
3. 分量范围必须经过校验。
4. Alpha 必须具有明确的范围约定。
5. 不允许使用无色彩空间声明的裸数组作为正式领域颜色对象。

### 4.2 ColorInstance

ColorInstance 表示某个颜色定义在当前执行上下文中的实例。

```ts
interface ColorInstance {
  id: string;

  definitionId: string;

  resolvedColor: ColorDefinition;

  version: number;

  status: "resolved" | "invalid" | "pending";
}
```

ColorInstance 可以包含解析后的颜色，但不得直接包含 Renderer 私有颜色资源。

### 4.3 ColorToken

ColorToken 表示具有语义名称的颜色。

```ts
interface ColorToken {
  id: string;

  name: string;

  role:
    | "primary"
    | "secondary"
    | "accent"
    | "background"
    | "foreground"
    | "surface"
    | "highlight"
    | "muted"
    | "custom";

  color: ColorDefinition;

  aliases?: string[];
}
```

ColorToken 用于表达色彩语义，而不是仅使用颜色值作为标识。

### 4.4 ColorResult

ColorResult 表示一次色彩生成或解析的结果。

```ts
interface ColorResult {
  colorId: string;

  version: number;

  colors: ResolvedColor[];

  assignments: ColorAssignment[];

  diagnostics: ColorDiagnostic[];

  metadata?: Record<string, unknown>;
}
```

单个解析颜色：

```ts
interface ResolvedColor {
  id: string;

  sourceColorId?: string;

  color: ColorDefinition;

  role?: string;
}
```

ColorResult 必须能够追踪颜色来源、生成规则和分配关系。

---

## 5. 色彩空间模型

### 5.1 色彩空间的必要性

颜色分量数值只有在明确色彩空间后才具有完整意义。

例如，同样的三个数值在 sRGB、Linear sRGB、OKLab 和 OKLCH 中代表不同的颜色语义。

因此，Color Layer 必须把色彩空间作为颜色数据模型的一部分。

### 5.2 初始支持空间

| 色彩空间 | 主要用途 | 规范定位 |
|---|---|---|
| sRGB | 通用屏幕颜色输入与输出 | 基础兼容空间 |
| Linear sRGB | 线性光相关计算 | 数值计算空间 |
| Display P3 | 广色域颜色表达 | 扩展输出空间 |
| HSL | 色相、饱和度、明度表达 | 便捷编辑空间 |
| HSV | 色相、饱和度、明度表达 | 便捷生成空间 |
| OKLab | 感知色彩计算 | 感知计算空间 |
| OKLCH | 感知色相、彩度、明度表达 | 感知配色空间 |

以上是目标支持范围，不代表现有实现已经全部具备。

### 5.3 色彩空间使用原则

- 普通输入和兼容性输出可以采用 sRGB。
- 需要线性光计算时采用 Linear sRGB。
- 感知均匀的插值和色彩关系计算优先考虑 OKLab 或 OKLCH。
- HSL 和 HSV 可用于用户友好的参数化操作，但不应被视为感知均匀空间。
- Display P3 必须明确目标显示设备与输出能力。

### 5.4 颜色转换

必须建立统一的 Color Space Conversion 接口。

```ts
interface ColorConverter {
  convert(
    color: ColorDefinition,
    targetSpace: ColorSpace
  ): ColorDefinition;
}
```

转换要求：

1. 输入和输出必须明确色彩空间。
2. 转换必须保持颜色语义，允许因色域限制产生可诊断的差异。
3. 转换必须定义数值精度策略。
4. 必须明确色域外颜色的处理方式。
5. 必须避免重复转换造成不必要的精度损失。

### 5.5 色域管理

当颜色超出目标色彩空间可表示范围时，必须采用明确的 Gamut Mapping 策略。

可选策略包括：

- Clip。
- Chroma Reduction。
- Perceptual Mapping。
- Reject。

不得在未声明的情况下静默改变颜色。

### 5.6 颜色格式解析

Color Layer 可以提供以下格式的输入解析：

- Hex。
- RGB。
- RGBA。
- HSL。
- HSLA。
- HSV。
- 自身领域对象。

解析后必须转换为具有明确色彩空间声明的 ColorDefinition。

---

## 6. Color Palette 调色板模型

### 6.1 PaletteDefinition

PaletteDefinition 表示一个调色板定义。

```ts
interface PaletteDefinition {
  id: string;

  name: string;

  colors: ColorToken[];

  strategy?: PaletteStrategyType;

  constraints?: PaletteConstraint[];

  metadata?: Record<string, unknown>;
}
```

### 6.2 PaletteInstance

PaletteInstance 表示调色板的运行实例。

```ts
interface PaletteInstance {
  id: string;

  definitionId: string;

  resolvedColors: ColorDefinition[];

  version: number;

  seed?: number;
}
```

### 6.3 调色板策略

初始策略：

```ts
type PaletteStrategyType =
  | "static"
  | "monochromatic"
  | "analogous"
  | "complementary"
  | "split-complementary"
  | "triadic"
  | "tetradic"
  | "gradient"
  | "procedural"
  | "custom";
```

### 6.4 Static Palette

Static Palette 由明确的颜色集合组成。

适用于：

- 固定品牌色彩。
- 指定主题。
- 手工设计的艺术配色。
- 可复现的作品配置。

### 6.5 Monochromatic Palette

单色调色板围绕一个基础色构建不同的明度和彩度变化。

必须明确：

- 基础颜色。
- 明度变化范围。
- 彩度变化范围。
- 颜色数量。
- 变化曲线。

### 6.6 Analogous Palette

邻近色调色板围绕基础色相，在指定色相范围内生成颜色。

必须明确：

- 基础色相。
- 色相跨度。
- 色相方向。
- 颜色数量。
- 明度和 Chroma 控制。

### 6.7 Complementary Palette

互补色调色板根据色相关系生成互补颜色。

必须通过指定色彩空间和色相定义计算，不得简单对 RGB 分量进行取反。

### 6.8 Split-complementary、Triadic 与 Tetradic

这些策略应使用统一的色相关系模型。

每种策略必须定义：

- 基准色。
- 色相偏移规则。
- 色彩数量。
- 明度控制。
- Chroma 控制。
- 色域约束。

### 6.9 Procedural Palette

Procedural Palette 根据规则和参数生成颜色。

必须支持：

- 随机种子。
- 生成范围。
- 颜色数量限制。
- 色彩约束。
- 确定性复现。

---

## 7. 色彩关系模型

### 7.1 ColorRelationship

ColorRelationship 描述两个或多个颜色之间的关系。

```ts
interface ColorRelationship {
  id: string;

  type: ColorRelationshipType;

  colorIds: string[];

  parameters?: Record<string, number>;
}
```

初始关系类型：

```ts
type ColorRelationshipType =
  | "similarity"
  | "contrast"
  | "complementary"
  | "analogous"
  | "triadic"
  | "split-complementary"
  | "monochromatic"
  | "custom";
```

### 7.2 色相关系

色相关系必须在适当的色彩空间中计算。

必须明确角度环绕规则，避免 0° 和 360° 附近出现错误的色相距离。

### 7.3 色彩相似性

颜色相似性不能简单通过 RGB 欧氏距离进行判断。

需要根据具体任务采用合适的感知色彩距离模型。

### 7.4 色彩对比

色彩对比至少需要区分：

- 明度对比。
- 色相对比。
- 彩度对比。
- 色彩差异。
- 背景与前景的可辨识度。

对于需要量化的颜色差异，应采用明确的色彩差异算法和计算空间。

### 7.5 关系约束

关系约束可以用于调色板生成和颜色分配。

例如：

- 颜色之间保持一定色相差。
- 前景与背景保持最低明度差。
- 调色板整体保持指定彩度范围。
- 强调色数量不超过指定比例。

约束必须能够被校验和诊断。

---

## 8. Palette Constraint 调色板约束

### 8.1 约束模型

```ts
interface PaletteConstraint {
  id: string;

  type: PaletteConstraintType;

  strength: "required" | "strong" | "medium" | "weak";

  parameters: Record<string, number | string | boolean>;
}
```

### 8.2 初始约束类型

| 类型 | 说明 |
|---|---|
| hue-range | 色相范围 |
| lightness-range | 明度范围 |
| chroma-range | 彩度范围 |
| color-count | 颜色数量 |
| minimum-contrast | 最低对比要求 |
| maximum-difference | 最大色彩差异 |
| gamut | 色域限制 |
| alpha-range | 透明度范围 |
| relationship | 色彩关系 |

### 8.3 约束冲突

当调色板生成无法同时满足全部 Required 约束时，应报告生成失败。

软约束可以在明确策略下进行权衡，但必须输出诊断信息。

不得静默修改 Required 约束。

---

## 9. Color Generation 色彩生成体系

### 9.1 ColorGenerator

```ts
interface ColorGenerator {
  id: string;

  type: string;

  validate(
    configuration: ColorGenerationConfig
  ): ColorValidationResult;

  generate(
    context: ColorGenerationContext
  ): Promise<ColorGenerationResult>;
}
```

### 9.2 ColorGenerationContext

```ts
interface ColorGenerationContext {
  seed?: number;

  baseColor?: ColorDefinition;

  palette?: PaletteDefinition;

  constraints?: PaletteConstraint[];

  count: number;

  targetSpace: ColorSpace;

  configuration: Record<string, unknown>;
}
```

### 9.3 生成类型

初始支持：

- Palette-based Generation。
- Relationship-based Generation。
- Gradient-based Generation。
- Procedural Generation。
- Distribution-based Generation。
- Custom Generator。

### 9.4 生成结果

```ts
interface ColorGenerationResult {
  colors: ColorDefinition[];

  paletteId?: string;

  seed?: number;

  diagnostics: ColorDiagnostic[];
}
```

### 9.5 随机生成

随机生成必须具备：

1. 显式随机种子。
2. 可复现的随机数生成器。
3. 明确的色彩空间。
4. 明确的生成范围。
5. 色域校验。
6. 生成结果诊断。

不得在生成器内部隐式使用不可控的随机源。

---

## 10. Color Assignment 色彩分配

### 10.1 目标

Color Assignment 将颜色或调色板中的颜色分配给 Geometry、Pattern、Layout 或 Scene 对象。

分配策略应与调色板生成策略分离。

### 10.2 ColorAssignment

```ts
interface ColorAssignment {
  id: string;

  targetId: string;

  colorId: string;

  property: string;

  strategy: ColorAssignmentStrategy;

  metadata?: Record<string, unknown>;
}
```

### 10.3 分配策略

```ts
type ColorAssignmentStrategy =
  | "fixed"
  | "sequential"
  | "random"
  | "weighted"
  | "by-index"
  | "by-group"
  | "by-depth"
  | "by-position"
  | "by-pattern"
  | "by-attribute"
  | "custom";
```

### 10.4 Fixed Assignment

为对象指定固定颜色。

适用于：

- 指定视觉角色。
- 固定强调色。
- 背景和前景颜色。
- 需要稳定识别的对象。

### 10.5 Sequential Assignment

按照对象顺序循环分配调色板颜色。

必须明确：

- 顺序来源。
- 起始索引。
- 循环规则。
- 超出颜色数量时的处理方式。

### 10.6 Random Assignment

随机分配必须使用显式种子。

对于同一组稳定对象，在输入不变时应保持分配结果一致。

### 10.7 Weighted Assignment

根据指定权重分配颜色。

权重必须满足明确的有效性规则，不能出现未处理的负数、无穷大或非法总权重。

### 10.8 By Group Assignment

根据 Pattern Group、Layout Group 或其他领域分组进行颜色分配。

应允许为不同分组设置独立颜色策略。

### 10.9 By Position Assignment

根据对象空间位置分配颜色。

例如：

- 从左到右渐变。
- 从中心向外变化。
- 根据径向距离改变明度。
- 根据垂直位置改变色相。

位置输入必须明确采用局部空间还是全局空间。

### 10.10 By Pattern Assignment

根据图案结构进行颜色分配。

例如：

- 对称元素使用对应颜色。
- 不同图案层级使用不同颜色。
- 周期结构使用循环调色板。
- 不同 Pattern Group 使用不同配色。

### 10.11 分配确定性

Assignment 必须能够追踪：

- Target ID。
- Palette ID。
- Color ID。
- Assignment Strategy。
- Random Seed。
- 输入版本。

不得将对象数组当前索引作为唯一长期分配身份。

---

## 11. Color Transform 色彩变换

### 11.1 变换模型

ColorTransform 用于在已有颜色基础上执行可控变换。

```ts
interface ColorTransform {
  id: string;

  type: ColorTransformType;

  parameters: Record<string, number>;

  inputSpace?: ColorSpace;

  outputSpace?: ColorSpace;
}
```

初始变换类型：

- Hue Shift。
- Lightness Adjustment。
- Chroma Adjustment。
- Saturation Adjustment。
- Alpha Adjustment。
- Contrast Adjustment。
- Gamut Mapping。
- Color Space Conversion。

### 11.2 变换组合

多个 ColorTransform 可以组合执行。

必须明确执行顺序，因为不同变换之间通常不满足交换律。

### 11.3 不可变性

颜色变换应生成新的 ColorDefinition 或新的解析结果。

不得无条件修改共享的基础颜色定义。

### 11.4 变换校验

变换必须校验：

- 输入颜色是否合法。
- 参数是否处于有效范围。
- 输入空间是否支持当前变换。
- 输出空间是否有效。
- 是否发生色域越界。

---

## 12. Gradient 与 Color Interpolation

### 12.1 ColorGradient

```ts
interface ColorGradient {
  id: string;

  stops: ColorGradientStop[];

  interpolationSpace: ColorSpace;

  interpolationMode: "linear" | "smooth" | "step";
}
```

### 12.2 Gradient Stop

```ts
interface ColorGradientStop {
  id: string;

  offset: number;

  color: ColorDefinition;

  easing?: string;
}
```

### 12.3 Gradient 类型

初始支持：

- Linear Gradient。
- Radial Gradient。
- Conic Gradient。
- Multi-stop Gradient。

Gradient 的方向、中心、半径和坐标空间必须在使用时明确声明。

### 12.4 插值空间

Gradient 必须显式指定插值空间。

感知色彩过渡优先评估 OKLab 或 OKLCH。

在 OKLCH 中进行插值时，必须定义色相角度环绕策略，特别是低 Chroma 或接近无色的颜色。

### 12.5 插值器契约

```ts
interface ColorInterpolator {
  interpolate(
    from: ColorDefinition,
    to: ColorDefinition,
    progress: number,
    space: ColorSpace
  ): ColorDefinition;
}
```

### 12.6 Alpha 处理

颜色透明度插值必须明确采用何种 Alpha 语义。

如涉及预乘 Alpha，必须明确转换发生的位置，并保证不同 Renderer 的处理结果符合统一语义。

---

## 13. Color 与 Motion 的协作边界

Motion Layer 负责时间驱动。

Color Layer 负责颜色定义、解析和插值语义。

### 13.1 可动画化颜色属性

包括：

- Hue。
- Lightness。
- Chroma。
- Saturation。
- Alpha。
- Palette Selection。
- Gradient Position。
- Color Token Transition。

### 13.2 执行关系

Motion 可以向 Color Layer 提供时间进度和目标参数。

Color Layer 根据指定色彩空间和插值策略产生颜色结果。

### 13.3 边界约束

Motion 不得自行实现一套与 Color Layer 不一致的色彩插值逻辑。

Color Layer 不得管理 Motion Clock 或动画播放生命周期。

### 13.4 动态调色板

动态调色板可以随时间发生变化，但必须明确：

- 动态属性。
- 时间求值来源。
- 插值空间。
- 调色板版本。
- 是否允许随机变化。
- 随机种子的生命周期。

对于连续动画，优先采用可确定求值的时间函数，而不是每帧重新随机生成颜色。

---

## 14. Color 与 Material 的协作边界

Color Layer 输出颜色语义。

Material Layer 决定颜色如何参与材质表现。

### 14.1 Color 输出

可以包含：

- Base Color。
- Emissive Color。
- Accent Color。
- Gradient。
- Alpha。
- Color Token。

### 14.2 Material 消费

Material 可以引用 ColorDefinition、ColorToken 或 ColorResult。

Material 负责定义这些颜色如何影响表面表现。

### 14.3 职责限制

Color 不应定义：

- Metallic。
- Roughness。
- Normal。
- Surface Texture。
- Lighting Model。
- Shader Implementation。

Material 不应重新实现调色板生成和颜色关系计算。

---

## 15. Color 与 Renderer 的协作边界

### 15.1 语义结果

ColorResult 是渲染前的颜色语义结果。

Renderer 负责将其转换为目标渲染后端能够使用的表示。

### 15.2 Renderer 适配

不同 Renderer 可以拥有各自的颜色适配器：

- Canvas2D Color Adapter。
- WebGL Color Adapter。
- WebGPU Color Adapter。

### 15.3 一致性要求

不同 Renderer 必须遵守相同的：

- 颜色空间声明。
- Alpha 语义。
- 色彩转换规则。
- Gradient 语义。
- Gamut Mapping 约束。
- Color Token 解析结果。

### 15.4 输出差异

不同设备和显示环境可能导致最终视觉结果存在差异。

因此必须区分：

- Color Layer 语义一致性。
- Renderer 数值实现一致性。
- 显示设备视觉一致性。

不能仅凭不同屏幕上的视觉差异判断 Color Layer 计算错误。

---

## 16. Semantic Pipeline 集成

Color Layer 必须作为独立语义阶段接入 Semantic Pipeline。

建议阶段标识：

```ts
const COLOR_STAGE = "color";
```

### 16.1 输入

包括：

- ColorDefinition。
- PaletteDefinition。
- Color Relationship。
- Color Assignment。
- GeometryResult。
- PatternResult。
- LayoutResult。
- Color Configuration。
- Execution Context。

### 16.2 输出

包括：

- ColorResult。
- ResolvedColor。
- ColorAssignment。
- ColorDiagnostic。
- ColorMetrics。

### 16.3 依赖关系

默认数据流：

```text
Geometry
   |
   v
Pattern
   |
   v
Layout
   |
   v
Color
   |
   v
Scene Model
```

Color 可以依赖 Geometry、Pattern 和 Layout 提供的对象身份、分组、结构或空间位置。

但并非所有配色场景都必须依赖完整的上游阶段。

例如，固定调色板可以独立解析，不必重新执行 Geometry 和 Pattern。

### 16.4 执行模式

Color Stage 必须支持：

- FULL。
- INCREMENTAL。
- TARGETED。

增量执行必须根据调色板、颜色定义、分配规则及目标对象变化确定失效范围。

### 16.5 帧级动态色彩

由 Motion 驱动的动态颜色求值应优先使用轻量级帧级属性更新。

不得因为单个颜色属性变化而无条件重新执行完整的静态 Color Generation Pipeline。

---

## 17. 缓存与增量计算

### 17.1 缓存对象

可以缓存：

- Color Space Conversion。
- Palette Generation。
- Color Relationship Calculation。
- Gradient Evaluation。
- Color Assignment。
- Color Transform。

### 17.2 Cache Key

建议包含：

```text
Color Definition Version
+ Color Space
+ Palette Definition Version
+ Generation Strategy
+ Generation Parameters
+ Assignment Rule Version
+ Target Object Set Version
+ Random Seed
+ Configuration Version
```

### 17.3 失效来源

包括：

- ColorDefinition 更新。
- PaletteDefinition 更新。
- 色彩关系变化。
- Assignment Rule 更新。
- Target Object Set 变化。
- Geometry 或 Layout 输入变化。
- 色彩空间变化。
- Gamut Mapping 配置变化。

### 17.4 增量要求

仅受影响的颜色或分配结果应重新计算。

不相关的调色板和对象不应被无条件重新生成。

### 17.5 缓存正确性

缓存不得忽略色彩空间、插值空间、随机种子和转换配置。

如果关键输入无法完整表达，必须禁用该路径的缓存，而不是使用不完整 Key 产生错误复用。

---

## 18. 数值精度与色彩质量

### 18.1 数值精度

必须定义：

- 颜色分量精度。
- 转换精度。
- 插值精度。
- 色域判断容差。
- Alpha 精度。
- 输出量化规则。

### 18.2 量化

领域模型内部应尽可能保留足够精度。

只有在输出到特定 Renderer 或目标格式时，才按照目标格式进行量化。

### 18.3 感知差异

对于需要比较两个颜色是否足够接近的场景，应采用适合任务的感知色彩差异度量。

不得将 RGB 欧氏距离作为所有色彩质量问题的统一评价指标。

### 18.4 色彩质量检查

可以建立以下质量指标：

- Palette Diversity。
- Lightness Distribution。
- Chroma Distribution。
- Hue Distribution。
- Pairwise Color Difference。
- Contrast Distribution。
- Gamut Violation Count。

这些指标用于评价和诊断，不应被视为所有艺术风格都必须达到的固定阈值。

### 18.5 艺术性与约束的关系

色彩质量不仅是数值约束。

系统应允许艺术设计者明确偏好：

- 高对比。
- 低对比。
- 高彩度。
- 低彩度。
- 冷暖倾向。
- 单色秩序。
- 多色节奏。
- 色彩密度变化。

不得以单一审美评分规则限制所有生成式艺术作品。

---

## 19. 错误处理与可观测性

### 19.1 ColorDiagnostic

```ts
interface ColorDiagnostic {
  code: string;

  severity: "info" | "warning" | "error";

  message: string;

  colorId?: string;

  paletteId?: string;

  targetId?: string;

  details?: Record<string, unknown>;
}
```

### 19.2 错误类型

至少包括：

- INVALID_COLOR_DEFINITION
- UNSUPPORTED_COLOR_SPACE
- COLOR_CONVERSION_FAILED
- COLOR_OUT_OF_GAMUT
- INVALID_PALETTE_DEFINITION
- PALETTE_CONSTRAINT_CONFLICT
- COLOR_GENERATION_FAILED
- INVALID_COLOR_ASSIGNMENT
- COLOR_INTERPOLATION_FAILED
- COLOR_TRANSFORM_FAILED
- INVALID_COLOR_ALPHA
- COLOR_RESOURCE_LIMIT_EXCEEDED

### 19.3 事件

建议定义：

- `color:resolved`
- `color:generated`
- `color:assigned`
- `color:transformed`
- `color:invalidated`
- `color:gamut-warning`
- `color:failed`

事件必须遵循 GAQ-01-05 的 Runtime 事件和错误治理规范。

### 19.4 指标

```ts
interface ColorMetrics {
  colorCount: number;

  paletteCount: number;

  assignmentCount: number;

  conversionCount: number;

  generationDuration: number;

  assignmentDuration: number;

  cacheHit: boolean;

  gamutViolationCount: number;
}
```

---

## 20. 公共 API 设计要求

建议提供统一 Color Engine 接口：

```ts
interface ColorEngine {
  resolve(
    color: ColorDefinition
  ): ResolvedColor;

  convert(
    color: ColorDefinition,
    targetSpace: ColorSpace
  ): ColorDefinition;

  generatePalette(
    definition: PaletteDefinition,
    options?: ColorGenerationOptions
  ): Promise<PaletteInstance>;

  assign(
    options: ColorAssignmentOptions
  ): Promise<ColorAssignmentResult>;

  interpolate(
    from: ColorDefinition,
    to: ColorDefinition,
    progress: number,
    space: ColorSpace
  ): ColorDefinition;

  transform(
    color: ColorDefinition,
    transform: ColorTransform
  ): ColorDefinition;
}
```

公共 API 要求：

1. 所有颜色参数必须具有明确色彩空间。
2. 所有生成 API 必须支持确定性种子。
3. 所有转换 API 必须明确目标色彩空间。
4. 所有插值 API 必须明确插值空间。
5. 不暴露 Renderer 私有颜色对象。
6. 不允许公共 API 返回缺乏色彩空间信息的裸颜色数组。
7. 所有错误必须能够被统一诊断体系捕获。
8. API 类型定义必须与实际实现保持一致。

---

## 21. 测试规范

### 21.1 领域模型测试

必须覆盖：

- ColorDefinition 校验。
- ColorToken。
- PaletteDefinition。
- ColorRelationship。
- ColorAssignment。
- ColorTransform。
- ColorResult。

### 21.2 色彩空间测试

必须覆盖：

- sRGB 转换。
- Linear sRGB 转换。
- Display P3 转换。
- HSL 与 HSV 转换。
- OKLab 转换。
- OKLCH 转换。
- 色域边界。
- 往返转换误差。

### 21.3 调色板测试

必须覆盖：

- Static Palette。
- Monochromatic Palette。
- Analogous Palette。
- Complementary Palette。
- Split-complementary Palette。
- Triadic Palette。
- Tetradic Palette。
- Procedural Palette。
- 约束冲突。
- 随机种子复现。

### 21.4 色彩分配测试

必须覆盖：

- Fixed。
- Sequential。
- Random。
- Weighted。
- By Group。
- By Position。
- By Pattern。
- By Attribute。
- 稳定对象身份。
- 增量分配一致性。

### 21.5 插值与变换测试

必须覆盖：

- 不同色彩空间中的插值。
- 色相环绕。
- 低 Chroma 条件。
- Alpha 插值。
- Gradient 多 Stop。
- Color Transform 组合。
- Gamut Mapping。

### 21.6 集成测试

必须覆盖：

- Pattern → Color。
- Layout → Color。
- Motion → Color。
- Color → Scene Manager。
- Color → Material。
- Color → Canvas2D Renderer。
- Color → WebGL Renderer。
- Color → WebGPU Renderer。

不同 Renderer 的测试必须使用统一语义输入进行比较。

### 21.7 确定性测试

必须验证：

1. 相同输入和种子产生一致调色板。
2. 相同对象集合产生稳定分配。
3. 增量结果与完整结果语义一致。
4. 离线求值与运行时求值在相同输入下保持一致。
5. 缓存命中与未命中不会改变语义结果。

---

## 22. 验收标准

| 编号 | 验收项 | 标准 |
|---|---|---|
| COL-001 | 领域模型 | ColorDefinition、ColorToken、ColorResult 完整 |
| COL-002 | 色彩空间 | 明确支持基础色彩空间模型 |
| COL-003 | 转换机制 | 提供统一 Color Space Conversion |
| COL-004 | 色域管理 | 支持明确的 Gamut Mapping 策略 |
| COL-005 | 调色板 | 支持 Static 与基础关系型调色板 |
| COL-006 | 色彩关系 | 支持色相、相似性和对比关系 |
| COL-007 | 色彩生成 | 支持可扩展生成器 |
| COL-008 | 随机生成 | 支持显式种子和确定性复现 |
| COL-009 | 色彩分配 | 支持固定、顺序、随机和结构化分配 |
| COL-010 | 色彩变换 | 支持统一变换契约 |
| COL-011 | Gradient | 支持多 Stop 和指定插值空间 |
| COL-012 | Motion 集成 | 支持动态色彩求值 |
| COL-013 | Material 集成 | 能够提供独立颜色语义 |
| COL-014 | Renderer 集成 | 不依赖具体渲染后端 |
| COL-015 | 增量计算 | 支持缓存和局部失效 |
| COL-016 | 可观测性 | 支持诊断、事件和指标 |
| COL-017 | 数值质量 | 具有转换和色域测试 |
| COL-018 | 测试体系 | 领域、算法、集成和确定性测试通过 |

以上为目标验收标准，不代表当前代码已经全部实现或通过测试。

---

## 23. 分阶段实施建议

### Phase 1：基础色彩领域模型

- 定义 ColorDefinition。
- 定义 ColorToken。
- 定义 ColorResult。
- 建立色彩空间枚举。
- 建立颜色格式解析和校验。
- 建立基础 sRGB 转换能力。

### Phase 2：色彩空间与转换体系

- 实现 Linear sRGB。
- 实现 HSL 和 HSV。
- 实现 OKLab 和 OKLCH。
- 建立 ColorConverter。
- 实现色域检测和基础映射。
- 建立转换精度测试。

### Phase 3：调色板与色彩关系

- 定义 PaletteDefinition。
- 实现 Static Palette。
- 实现 Monochromatic Palette。
- 实现 Analogous Palette。
- 实现 Complementary Palette。
- 建立 ColorRelationship。
- 建立 PaletteConstraint。

### Phase 4：色彩生成与分配

- 建立 ColorGenerator Registry。
- 实现 Procedural Palette。
- 实现随机种子管理。
- 建立 ColorAssignment。
- 实现结构化分配。
- 实现稳定身份和增量分配。

### Phase 5：变换、渐变与动态色彩

- 实现 ColorTransform。
- 实现 ColorGradient。
- 建立 ColorInterpolator。
- 接入 Motion Layer。
- 支持动态调色板。
- 验证不同插值空间的结果。

### Phase 6：Scene 与 Renderer 集成

- 接入 Semantic Pipeline。
- 输出 ColorResult。
- 集成 Scene Manager。
- 建立 Material 引用契约。
- 建立 Canvas2D、WebGL、WebGPU 适配。
- 完成一致性测试。

### Phase 7：质量与性能完善

- 完善色彩差异计算。
- 建立色彩质量指标。
- 优化转换缓存。
- 优化增量分配。
- 建立视觉回归样例。
- 建立色彩性能基线。

---

## 24. 禁止事项

以下实现方式不符合本规范：

1. 将 RGB 三个数值作为不带色彩空间信息的正式领域对象。
2. 将 HSL 或 HSV 视为感知均匀色彩空间。
3. 使用 RGB 分量取反实现通用互补色生成。
4. 在不同 Renderer 中分别实现互不一致的色彩语义。
5. 在 Motion Layer 中重复实现颜色插值。
6. 将颜色与材质属性混合为一个不可区分的数据模型。
7. 在随机生成中隐式使用不可控随机源。
8. 将对象数组索引作为唯一长期颜色分配身份。
9. 在颜色超出目标色域时静默修改颜色。
10. 对不同色彩空间中的数值直接进行插值而不执行空间转换。
11. 使用不完整缓存 Key 复用色彩结果。
12. 让 Color Layer 直接创建 Renderer 私有资源。
13. 将单一色彩评价指标作为所有艺术风格的统一审美标准。
14. 在每一帧无条件重新生成完整调色板。
15. 让 Color Layer 管理 Motion Clock 或 Runtime 帧循环。

---

## 25. 与后续规范的关系

本规范建立六层语义体系中的 Color Layer 领域模型。

下一篇将定义：

**GAQ-02-06：Material Layer 领域语义模型与视觉材质规范**

该规范将重点解决：

- Material 本体。
- MaterialDefinition。
- MaterialInstance。
- 表面属性。
- 材质参数。
- 材质组合。
- 材质与 Color 的协作。
- 材质与 Renderer 的映射。
- Canvas2D、WebGL、WebGPU 的材质能力差异。
- 材质缓存、资源生命周期和质量验证。

Material Layer 是六层语义体系中最后一个语义层。

完成 GAQ-02-06 后，应对六层语义模型进行整体一致性检查，重点验证各层领域对象、输入输出契约、依赖方向、执行顺序和 Scene 集成关系。

---

## 26. 规范冻结建议

本规范建议冻结以下架构决策：

1. Color Layer 是独立的色彩语义层。
2. 所有正式颜色对象必须明确声明色彩空间。
3. ColorDefinition、PaletteDefinition 与 ColorResult 必须分离。
4. Color Space Conversion 必须采用统一转换接口。
5. 感知相关计算应优先采用适当的感知色彩空间。
6. 调色板生成与颜色分配必须分离。
7. 随机配色必须支持显式种子和确定性复现。
8. Color Interpolation 必须明确插值空间。
9. Gamut Mapping 必须采用显式策略。
10. Color Layer 与 Material Layer 必须保持领域边界。
11. Motion 驱动的动态色彩必须复用 Color Layer 的色彩语义和插值能力。
12. ColorResult 必须与 Renderer 私有资源解耦。
13. 增量计算必须保证与完整计算的结果语义一致。
14. 色彩质量评价必须允许不同艺术风格具有不同目标。

**规范状态：Proposed。**

上述决策在获得明确批准前，不视为正式冻结。