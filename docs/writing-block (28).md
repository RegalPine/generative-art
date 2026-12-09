# GAQ-04-09：Renderer 输出、色彩空间与像素一致性规范

- **规范编号**：GAQ-04-09
- **规范名称**：Renderer Output, Color Space and Pixel Consistency Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-04 Renderer 治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Canvas2D、WebGL、WebGPU 及未来 Renderer Backend
- **关联规范**：GAQ-01、GAQ-02、GAQ-03、GAQ-04-01 至 GAQ-04-08

---

## 1. 规范目标

本规范建立 Generative Geometric Art Engine 的统一输出模型、色彩处理体系、像素格式契约和跨 Renderer 一致性标准。

核心目标：

1. 建立独立于具体 Renderer 的 Output Domain Model。
2. 统一逻辑尺寸、物理像素尺寸和设备像素比的计算规则。
3. 明确色彩空间、色彩转换、混合、透明度和 Alpha 表示方式。
4. 统一不同后端的像素格式语义。
5. 建立渲染结果的呈现、读取和导出契约。
6. 建立跨 Canvas2D、WebGL、WebGPU 的像素及视觉一致性验证体系。
7. 为高分辨率输出、宽色域输出和未来 HDR 能力预留扩展边界。

本规范不要求所有 Renderer 在所有设备上产生完全相同的底层像素，而要求其遵守统一的视觉语义和可验证的误差边界。

## 2. 设计原则

### 2.1 输出语义独立

Output Domain 不依赖 Canvas2D、WebGL 或 WebGPU 的内部对象。

Renderer 只负责将统一输出契约映射到具体后端。

### 2.2 逻辑语义一致

相同 Scene Snapshot、Render Graph、Output Profile 和确定性参数，应产生语义一致的输出结果。

### 2.3 色彩计算与显示输出分离

必须区分：

- 颜色设计空间。
- 颜色计算空间。
- 颜色合成空间。
- 最终输出空间。
- 显示设备色彩空间。

不得将 OKLCH、Linear sRGB 和 Display P3 当作同一类空间使用。

### 2.4 显式转换

任何色彩空间转换、Alpha 转换、像素格式转换和量化过程，都必须有明确的转换边界。

禁止依赖不透明的隐式转换作为跨 Renderer 一致性的基础。

### 2.5 能力协商

Renderer 可以因浏览器、设备和后端能力不同而采用不同实现，但必须报告能力、降级行为和输出限制。

### 2.6 可测量的视觉一致性

视觉一致性通过参考图像、误差指标、区域掩码和容差策略验证，不以主观判断作为唯一验收依据。

---

## 3. 输出领域模型

### 3.1 核心对象

统一输出模型包含：

| 对象 | 职责 |
|---|---|
| OutputTarget | 输出目的地 |
| OutputSurface | 实际承载输出的表面 |
| OutputAttachment | 输出所包含的颜色或辅助附件 |
| OutputDescriptor | 输出尺寸和格式契约 |
| OutputProfile | 输出色彩与 Alpha 配置 |
| PixelBuffer | 可读取的像素数据 |
| OutputResult | 一次输出操作的结果 |
| ExportOptions | 导出参数 |
| ColorPipelineConfig | 色彩处理配置 |

### 3.2 OutputTarget

OutputTarget 表示输出目的地，不代表具体 Renderer。

支持以下目标类型：

- Canvas：浏览器可呈现的 Canvas。
- OffscreenCanvas：离屏渲染表面。
- ImageBitmap：可传递的图像对象。
- ImageData：CPU 侧像素数据。
- Blob：编码后的图像数据。
- GPUTexture：GPU 侧纹理。
- ExternalSurface：由外部系统管理的输出表面。

目标分类：

| 分类 | 目标 | 主要用途 |
|---|---|---|
| Presentable | Canvas | 浏览器显示 |
| Presentable | ExternalSurface | 外部显示集成 |
| Intermediate | OffscreenCanvas | 离屏计算 |
| Intermediate | GPUTexture | GPU 中间结果 |
| Transferable | ImageBitmap | 跨上下文传递 |
| Readable | ImageData | 像素读取 |
| Exportable | Blob | 图片导出 |

同一个目标可以具有多个能力属性，但不得仅根据对象类型推断其完整能力。

### 3.3 OutputSurface

OutputSurface 是一次输出操作实际使用的渲染表面。

建议结构：

```ts
interface OutputSurface {
  id: string;
  target: OutputTarget;
  width: number;
  height: number;
  descriptor: OutputDescriptor;
  profile: OutputProfile;
}
```

OutputSurface 应具有明确的创建者和所有者。

生命周期规则：

- Runtime 管理由 Runtime 创建的 Surface。
- Renderer 管理后端内部 Surface。
- 外部传入的 Surface 默认由调用方所有。
- 借用的 Surface 不得被 Renderer 擅自销毁。
- Surface 销毁后不得继续提交新的渲染任务。

### 3.4 OutputAttachment

OutputAttachment 描述输出中的数据附件。

V1.0 支持：

- Color Attachment。
- Depth Attachment（后端可选）。
- Stencil Attachment（后端可选）。
- Auxiliary Attachment（扩展能力）。

本产品当前主要关注 Color Attachment。

深度和模板附件属于 Renderer 实现能力，不得成为六层语义模型的直接依赖。

---

## 4. Output Descriptor

### 4.1 统一描述

```ts
interface OutputDescriptor {
  logicalWidth: number;
  logicalHeight: number;

  pixelWidth: number;
  pixelHeight: number;

  devicePixelRatio: number;
  scaleFactor: number;

  colorSpace: ColorSpace;
  pixelFormat: PixelFormat;
  alphaMode: AlphaMode;

  origin: OutputOrigin;
  orientation: OutputOrientation;

  usage: OutputUsage[];
}
```

### 4.2 尺寸语义

必须区分：

- Logical Size：逻辑尺寸。
- Physical Size：实际像素尺寸。
- Device Pixel Ratio：设备像素比。
- Scale Factor：额外渲染缩放系数。

基本关系：

\[
W_p = \operatorname{round}(W_l \times DPR \times S)
\]

\[
H_p = \operatorname{round}(H_l \times DPR \times S)
\]

其中：

- \(W_p\)：物理像素宽度。
- \(H_p\)：物理像素高度。
- \(W_l\)：逻辑宽度。
- \(H_l\)：逻辑高度。
- \(DPR\)：设备像素比。
- \(S\)：渲染缩放系数。

所有尺寸必须为正整数，且必须经过设备最大尺寸与资源预算校验。

### 4.3 DPR 规则

DPR 由 Runtime 环境和 Output Configuration 协商确定。

必须遵守：

1. Scene 几何坐标默认使用逻辑坐标。
2. Renderer 负责逻辑坐标到物理像素的映射。
3. DPR 不得在多个层级重复应用。
4. PixelBuffer 的尺寸必须是物理像素尺寸。
5. 导出尺寸由 ExportOptions 明确决定，不得默认继承显示画布的 DPR。

### 4.4 Supersampling

Supersampling 是为了提升最终输出质量而采用的额外采样策略。

例如：

- 逻辑尺寸：800 × 600。
- DPR：1。
- Supersampling：2。
- 中间渲染尺寸：1600 × 1200。
- 最终输出尺寸：800 × 600。

Supersampling 必须由输出管线统一管理。

禁止 Renderer、Runtime 和 Exporter 分别独立叠加缩放系数。

### 4.5 Origin 与 Orientation

OutputOrigin：

- TopLeft。
- BottomLeft。

OutputOrientation：

- Normal。
- FlipY。
- Rotate90。
- Rotate180。
- Rotate270。

默认输出方向为 Normal，默认可读像素原点为 TopLeft。

WebGL、WebGPU 和 Canvas2D 的底层坐标约定不同，必须在后端适配层完成统一转换。

禁止将后端纹理原点差异泄漏到公共 API。

---

## 5. 色彩空间体系

### 5.1 色彩空间分类

本产品必须区分设计空间、计算空间和输出空间。

| 空间 | 类型 | 主要用途 |
|---|---|---|
| sRGB | 标准显示色彩空间 | 默认输出 |
| Linear sRGB | 线性 RGB 计算空间 | 光照、混合、合成 |
| Display P3 | 广色域显示空间 | 广色域输出 |
| OKLab | 感知均匀色彩空间 | 色彩设计与距离计算 |
| OKLCH | 感知均匀极坐标空间 | 调色板与色彩生成 |

### 5.2 设计空间

Color Layer 可以使用 OKLab 和 OKLCH 进行：

- 色彩生成。
- 色彩距离计算。
- 明度调整。
- 色相旋转。
- 调色板插值。
- 感知均匀性约束。

这些空间不应直接作为最终像素存储格式。

### 5.3 计算空间

默认颜色合成计算空间为 Linear sRGB。

如果目标输出空间为 Display P3，应通过明确的色彩转换过程进入相应线性计算空间。

颜色运算应避免直接在非线性编码的 sRGB 数值上执行需要线性光照语义的混合操作。

### 5.4 输出空间

V1.0 默认输出：

- sRGB。
- RGBA8。
- 透明度模式由 OutputProfile 决定。

可选输出：

- Display P3。
- RGBA16F。
- 其他后端支持的宽色域或高精度格式。

不支持目标输出空间时，必须执行显式降级或返回能力错误。

### 5.5 色彩转换

色彩转换管线必须明确：

1. 源色彩空间识别。
2. 源颜色解码。
3. 转换到统一计算空间。
4. 执行颜色运算。
5. 转换到目标色彩空间。
6. Gamut Mapping。
7. 目标编码和量化。

转换过程应避免多次不必要的编码和解码。

### 5.6 Gamut Mapping

当源颜色超出目标色域时，必须执行明确的 Gamut Mapping 策略。

V1.0 支持以下策略：

- Clip：直接裁剪超出范围的通道。
- Preserve Hue：尽量保持色相。
- Perceptual：以感知差异为目标进行映射。

默认策略建议为 Preserve Hue。

具体算法允许按目标色彩空间和质量配置实现，但必须通过统一测试样例验证。

不得静默丢弃超出目标色域的信息而不记录降级状态。

### 5.7 色彩管理

OutputProfile 可以声明 ICC Profile 或标准色彩空间标识。

但必须区分：

- 引擎内部色彩空间转换。
- 浏览器 Canvas 色彩管理。
- 浏览器图像编码和解码。
- 操作系统显示色彩管理。
- 显示器实际色彩特性。

引擎无法保证浏览器、操作系统和显示器最终呈现完全一致。

当浏览器不支持指定色彩空间时，必须回退到可用空间，并在诊断信息中记录实际输出空间。

---

## 6. Alpha 与透明度规范

### 6.1 AlphaMode

统一支持：

```ts
type AlphaMode =
  | "straight"
  | "premultiplied";
```

- Straight Alpha：颜色通道不预乘 Alpha。
- Premultiplied Alpha：颜色通道已经乘以 Alpha。

对于颜色分量 \(C\) 和透明度 \(A\)：

\[
C_p = C \times A
\]

其中 \(C_p\) 表示预乘后的颜色。

### 6.2 内部处理规则

内部合成管线应优先使用 Premultiplied Alpha，以降低透明边缘插值和合成中的颜色污染风险。

但具体后端 API 可能具有不同的 Alpha 约定，必须通过 Backend Adapter 转换。

### 6.3 Alpha 转换

Straight 转 Premultiplied：

\[
C_p = C \times A
\]

Premultiplied 转 Straight：

\[
C =
\begin{cases}
C_p/A & A > 0 \\
0 & A = 0
\end{cases}
\]

当 Alpha 为零时，输出 RGB 必须使用明确的规范值，默认设置为零。

### 6.4 合成规则

默认使用 Source Over 合成语义。

在预乘 Alpha 表示下：

\[
C_{out} = C_s + C_d(1-A_s)
\]

\[
A_{out} = A_s + A_d(1-A_s)
\]

其中：

- \(C_s\)：源预乘颜色。
- \(C_d\)：目标预乘颜色。
- \(A_s\)：源 Alpha。
- \(A_d\)：目标 Alpha。

### 6.5 禁止事项

- 禁止重复执行 Alpha 预乘。
- 禁止在未转换的情况下混合 Straight 与 Premultiplied 数据。
- 禁止在 Alpha 为零时执行无保护的反预乘。
- 禁止将 Alpha 模式差异泄漏为公共 API 的隐式行为。

滤镜、模糊、纹理采样、图像插值和导出操作都必须遵守 Alpha 契约。

---

## 7. Pixel Format

### 7.1 统一格式

V1.0 重点支持：

| 格式 | 说明 | 典型用途 |
|---|---|---|
| RGBA8 | 8 位 RGBA | 默认输出 |
| BGRA8 | 8 位 BGRA | 后端适配 |
| RGBA16F | 16 位浮点 RGBA | 高精度与 HDR 扩展 |

具体格式是否可用由 Renderer Capability 决定。

### 7.2 逻辑通道语义

引擎统一采用 RGBA 逻辑通道语义。

物理存储格式可以采用 BGRA 或其他后端原生格式，但必须通过 Pixel Format Adapter 转换。

### 7.3 量化

从浮点颜色转换到 8 位整数时，必须明确：

- 目标颜色范围。
- 量化规则。
- 舍入策略。
- 饱和策略。
- Alpha 处理方式。

默认采用四舍五入后钳制到合法范围。

量化规则必须统一，不能由各 Renderer 随意决定。

### 7.4 高精度格式

RGBA16F 主要用于：

- 高动态范围中间计算。
- 高精度渐变。
- GPU 中间纹理。
- 减少多阶段运算中的精度损失。

RGBA16F 不等同于完整 HDR 显示能力。

HDR 输出还涉及传递函数、亮度范围、显示设备能力及色调映射策略。

---

## 8. Color Pipeline

### 8.1 标准执行顺序

统一输出管线：

```text
Scene Snapshot
      |
Render Graph
      |
Backend Rendering
      |
Color Resolve
      |
Composite
      |
Tone Mapping (Optional)
      |
Gamut Mapping
      |
Alpha Resolve
      |
Pixel Format Conversion
      |
Encoding / Presentation
```

具体后端可以将部分步骤合并到 Shader、Canvas 操作或 GPU Pass 中，但不得改变可观察的输出语义。

### 8.2 Color Resolve

负责：

- 多采样颜色解析。
- 中间颜色附件转换。
- 统一目标色彩空间。

### 8.3 Composite

负责：

- 多层场景合成。
- Blend Mode。
- Group Opacity。
- Mask。
- Clip。
- Filter。

需要线性光照语义的颜色合成必须在明确的线性空间中执行。

### 8.4 Tone Mapping

Tone Mapping 为可选阶段。

主要用于：

- 高亮值压缩。
- HDR 中间结果映射到 SDR。
- 控制输出动态范围。

SDR 默认输出不要求执行 Tone Mapping。

### 8.5 Alpha Resolve

负责将内部 Alpha 表示转换为目标格式要求的表示。

必须保证输出 Alpha 与 RGB 数据相互匹配。

### 8.6 Encoding 与 Presentation

最终阶段负责：

- Pixel Format 转换。
- 颜色编码。
- 输出数据写入。
- Canvas 呈现。
- 图像编码或导出。

不得将 Encoding 与 Presentation 视为同一操作。

---

## 9. Antialiasing 与采样质量

### 9.1 支持策略

Renderer 可以采用：

- MSAA。
- Coverage Antialiasing。
- Analytic Antialiasing。
- Supersampling。
- Post-process Antialiasing。

### 9.2 后端策略

| Renderer | 可选策略 |
|---|---|
| Canvas2D | 浏览器原生抗锯齿、Supersampling |
| WebGL | MSAA、Shader AA、Supersampling |
| WebGPU | MSAA、Shader AA、Supersampling |

具体能力必须由 Capability 协商，不得假定所有设备均支持相同采样配置。

### 9.3 质量要求

抗锯齿策略可以不同，但必须保证：

- 边缘视觉质量处于容差范围。
- 透明边缘不产生明显黑边或白边。
- 细线和小尺寸几何对象不出现明显丢失。
- 缩放和旋转过程不存在不可接受的锯齿。

不得要求不同后端在所有边缘位置产生完全相同的采样值。

---

## 10. Output Profile

### 10.1 定义

OutputProfile 是一组可复用的输出质量与格式配置。

```ts
interface OutputProfile {
  id: string;
  name: string;

  colorSpace: ColorSpace;
  pixelFormat: PixelFormat;
  alphaMode: AlphaMode;

  antialiasing: AntialiasingConfig;

  toneMapping?: ToneMappingConfig;
  gamutMapping?: GamutMappingConfig;

  precision: "standard" | "high";
  usage: OutputUsage[];
}
```

### 10.2 内置 Profile

V1.0 建议提供：

| Profile | 色彩空间 | 格式 | 用途 |
|---|---|---|---|
| screen-default | sRGB | RGBA8 | 常规显示 |
| transparent-export | sRGB | RGBA8 | 透明图片导出 |
| high-quality | sRGB | RGBA16F 中间处理 | 高质量输出 |
| wide-gamut | Display P3 | 后端支持格式 | 广色域输出 |

Profile 只描述目标，不保证所有后端均能原生满足。

### 10.3 Profile 协商

当目标 Profile 不受支持时：

1. 检查 Required Features。
2. 检查 Preferred Features。
3. 选择可兼容格式。
4. 计算降级路径。
5. 生成实际 OutputProfile。
6. 返回 Capability Report。
7. 记录降级原因。

Strict 模式下，Required Features 不满足时必须失败。

---

## 11. Readback 与 Export

### 11.1 Readback

Readback 是将渲染结果从后端资源读取到 CPU 可访问内存的过程。

支持：

- ImageData。
- PixelBuffer。
- ImageBitmap。
- Blob。

Readback 必须是明确的操作，不能在每帧渲染时默认执行。

### 11.2 GPU Readback

WebGL 和 WebGPU 的 GPU Readback 可能产生显著同步成本。

必须遵守：

1. 优先采用异步读取。
2. 不得在主线程执行不可控的同步 GPU 等待。
3. 避免重复读取相同内容。
4. 提供取消或过期结果丢弃机制。
5. 限制单次读取尺寸和内存占用。

### 11.3 ExportOptions

```ts
interface ExportOptions {
  format: "png" | "jpeg" | "webp";

  width?: number;
  height?: number;

  scaleFactor?: number;

  quality?: number;

  backgroundColor?: string;

  outputProfile?: OutputProfile;

  includeAlpha?: boolean;
}
```

JPEG 不支持 Alpha。

当 includeAlpha 为 true 但目标格式不支持 Alpha 时，必须返回明确的配置错误，或者根据显式策略执行背景合成。

### 11.4 Export Pipeline

```text
Export Request
      |
Resolve Export Dimensions
      |
Build Export Output Descriptor
      |
Render to Export Surface
      |
Color Conversion
      |
Alpha Processing
      |
Pixel Readback
      |
Image Encoding
      |
Blob Result
```

导出尺寸可以不同于当前显示尺寸。

导出任务不得依赖当前屏幕 Canvas 的实际像素大小。

### 11.5 安全与跨域

从外部图片或资源读取像素时，必须考虑浏览器的跨域安全限制。

当 Canvas 被标记为 tainted 时：

- 不得假定可以执行像素读取。
- 不得假定可以导出 Blob。
- 必须返回可识别错误。
- 应提供资源来源和失败阶段诊断。

### 11.6 内存预算

高分辨率输出可能占用大量内存。

系统应根据：

- 输出宽高。
- 每像素字节数。
- 中间缓冲数量。
- 多采样附件。
- 导出编码临时空间。

估算任务内存预算。

超出预算时，应拒绝任务或采用明确的分块、降采样策略。

---

## 12. 跨 Renderer 一致性

### 12.1 一致性层级

定义三个一致性层级：

| 层级 | 名称 | 目标 |
|---|---|---|
| L1 | Semantic Conformance | 渲染语义一致 |
| L2 | Pixel Conformance | 像素结果满足数值容差 |
| L3 | Visual Conformance | 最终视觉结果满足感知容差 |

### 12.2 Semantic Conformance

所有 Renderer 必须遵守：

- 几何语义一致。
- Transform 语义一致。
- Material 语义一致。
- Blend 语义一致。
- Clip 与 Mask 语义一致。
- 色彩空间转换语义一致。
- Alpha 语义一致。

不允许通过后端差异改变场景本身的含义。

### 12.3 Pixel Conformance

Pixel Conformance 用于数值级别的输出比较。

适合测试：

- 颜色转换。
- Alpha 运算。
- 像素格式转换。
- 简单几何填充。
- 确定性渐变。
- 基础合成。

不同后端允许有受控的浮点误差。

### 12.4 Visual Conformance

Visual Conformance 主要用于：

- 抗锯齿。
- 渐变。
- 复杂路径。
- 阴影。
- 纹理。
- 多层合成。
- 复杂材质。

不同 Renderer 不要求逐像素完全相同，但最终视觉质量必须处于设定容差范围。

### 12.5 误差指标

可选指标：

**MAE**

\[
MAE = \frac{1}{N}\sum_{i=1}^{N}|I_i-R_i|
\]

**RMSE**

\[
RMSE = \sqrt{\frac{1}{N}\sum_{i=1}^{N}(I_i-R_i)^2}
\]

**PSNR**

\[
PSNR = 10\log_{10}\left(\frac{MAX^2}{MSE}\right)
\]

SSIM 可以作为感知结构相似度的辅助指标。

指标使用规则：

- MAE：总体像素偏差。
- RMSE：对较大误差更敏感。
- PSNR：衡量信号重建误差。
- SSIM：衡量结构相似性。

不允许仅凭单一指标判断所有类型的图像质量。

### 12.6 区域掩码

参考图像可以定义 Mask Region：

- Geometry Region。
- Edge Region。
- Gradient Region。
- Text Region。
- Transparent Region。
- Background Region。

不同区域可以采用不同容差。

例如，文本和几何轮廓区域可以设置更严格的误差要求，抗锯齿边缘可以采用较宽容差。

### 12.7 参考图像

每个核心测试样例应维护：

- 输入 Scene Snapshot。
- 固定随机种子。
- Renderer 配置。
- Output Descriptor。
- Output Profile。
- Reference Image。
- Mask Definition。
- Expected Metrics。

参考图像必须有明确版本和生成环境记录。

不得在测试失败后无条件更新参考图像。

---

## 13. 确定性与数值一致性

### 13.1 确定性输入

确定性测试必须固定：

- Scene Snapshot。
- 随机种子。
- 语义配置。
- Output Profile。
- 逻辑尺寸。
- DPR。
- 时间参数。
- 资源版本。

### 13.2 浮点规则

不同 GPU 和浏览器可能存在浮点计算差异。

必须明确：

- 浮点精度要求。
- 中间结果容差。
- 最终量化策略。
- 颜色转换精度。
- Shader 数值误差边界。

### 13.3 结果确定性等级

| 等级 | 说明 |
|---|---|
| D0 | 不保证结果确定性 |
| D1 | 固定输入下语义确定 |
| D2 | 固定后端环境下像素近似确定 |
| D3 | 固定后端环境下像素严格确定 |

V1.0 默认目标为 D1，关键数学和色彩转换模块应尽可能达到 D2。

不得承诺跨 GPU、跨浏览器、跨操作系统的 D3。

---

## 14. 公共 API 与类型契约

### 14.1 基础类型

```ts
type ColorSpace =
  | "srgb"
  | "linear-srgb"
  | "display-p3";

type PixelFormat =
  | "rgba8"
  | "bgra8"
  | "rgba16f";

type AlphaMode =
  | "straight"
  | "premultiplied";

type OutputOrigin =
  | "top-left"
  | "bottom-left";

type OutputOrientation =
  | "normal"
  | "flip-y"
  | "rotate-90"
  | "rotate-180"
  | "rotate-270";

type OutputUsage =
  | "present"
  | "readback"
  | "export"
  | "intermediate"
  | "transfer";
```

### 14.2 ColorPipelineConfig

```ts
interface ColorPipelineConfig {
  workingColorSpace: ColorSpace;

  outputColorSpace: ColorSpace;

  compositingSpace: ColorSpace;

  gamutMapping:
    | "clip"
    | "preserve-hue"
    | "perceptual";

  toneMapping?:
    | "none"
    | "reinhard"
    | "aces";

  alphaMode: AlphaMode;
}
```

### 14.3 OutputResult

```ts
interface OutputResult {
  outputId: string;

  width: number;
  height: number;

  colorSpace: ColorSpace;
  pixelFormat: PixelFormat;
  alphaMode: AlphaMode;

  actualProfile: OutputProfile;

  degradationReasons: string[];

  durationMs: number;

  success: boolean;
}
```

### 14.4 导出 API

建议在 GenerativeArtInstance 上提供：

```ts
interface OutputAPI {
  getOutputDescriptor(): OutputDescriptor;

  setOutputProfile(
    profile: OutputProfile
  ): Promise<void>;

  readPixels(
    options?: ReadbackOptions
  ): Promise<PixelBuffer>;

  exportImage(
    options: ExportOptions
  ): Promise<Blob>;
}
```

接口应纳入现有 GenerativeArtInstance Facade。

不得让调用方直接依赖 WebGLTexture、GPUTexture 或 CanvasRenderingContext2D 才能完成常规输出操作。

---

## 15. 错误模型

输出系统使用统一错误结构：

```ts
interface OutputError {
  code: string;
  message: string;

  stage:
    | "descriptor"
    | "color"
    | "alpha"
    | "readback"
    | "encoding"
    | "presentation";

  recoverable: boolean;

  details?: Record<string, unknown>;
}
```

建议错误码：

| 错误码 | 含义 |
|---|---|
| GAE-OUT-001 | 无效输出尺寸 |
| GAE-OUT-002 | 超出最大纹理尺寸 |
| GAE-OUT-003 | 输出格式不支持 |
| GAE-OUT-004 | 色彩空间不支持 |
| GAE-OUT-005 | Alpha 模式不匹配 |
| GAE-OUT-006 | 色彩转换失败 |
| GAE-OUT-007 | Gamut Mapping 失败 |
| GAE-OUT-008 | Readback 失败 |
| GAE-OUT-009 | 跨域像素读取受限 |
| GAE-OUT-010 | 图像编码失败 |
| GAE-OUT-011 | 输出资源预算超限 |
| GAE-OUT-012 | 输出 Surface 已销毁 |
| GAE-OUT-013 | 不支持的导出格式 |
| GAE-OUT-014 | 输出能力协商失败 |
| GAE-OUT-015 | 输出任务已取消 |

错误必须包含发生阶段和必要上下文，不得只返回模糊的通用异常。

---

## 16. 诊断与指标

### 16.1 输出诊断

必须能够查看：

- Requested Output Profile。
- Actual Output Profile。
- Requested Color Space。
- Actual Color Space。
- Pixel Format。
- Alpha Mode。
- Logical Size。
- Physical Size。
- DPR。
- Supersampling Factor。
- Gamut Mapping 状态。
- Tone Mapping 状态。
- 降级原因。
- Readback 和 Encoding 状态。

### 16.2 性能指标

建议采集：

| 指标 | 说明 |
|---|---|
| output.resolve.duration | 输出解析耗时 |
| output.color.duration | 色彩转换耗时 |
| output.composite.duration | 合成耗时 |
| output.readback.duration | 像素读取耗时 |
| output.encode.duration | 图像编码耗时 |
| output.bytes | 输出数据大小 |
| output.memory.estimated | 估算内存 |
| output.degradation.count | 输出降级次数 |
| output.conformance.error | 一致性误差 |

### 16.3 诊断边界

诊断信息属于 Runtime Observability。

不得让 Output Pipeline 直接依赖特定日志库或监控服务。

---

## 17. 测试规范

### 17.1 色彩空间测试

覆盖：

- sRGB 解码和编码。
- Linear sRGB 转换。
- Display P3 转换。
- OKLab/OKLCH 与 RGB 空间转换。
- Gamut Mapping。
- 色彩边界值。
- 超出色域颜色。

### 17.2 Alpha 测试

覆盖：

- Straight Alpha。
- Premultiplied Alpha。
- 双重预乘检测。
- Alpha 为零。
- 半透明边缘。
- Source Over。
- Filter 和 Blur。
- 图像插值。

### 17.3 像素格式测试

覆盖：

- RGBA8。
- BGRA8。
- RGBA16F。
- 通道顺序。
- 量化。
- 舍入。
- 饱和。
- Alpha 转换。

### 17.4 尺寸与方向测试

覆盖：

- DPR = 1。
- DPR = 1.5。
- DPR = 2。
- Supersampling。
- 非整数尺寸映射。
- TopLeft/BottomLeft。
- FlipY。
- 导出尺寸独立于显示尺寸。

### 17.5 跨 Renderer 测试

必须对 Canvas2D、WebGL、WebGPU 分别建立：

- 统一输入样例。
- 统一输出配置。
- 参考图像。
- Pixel Conformance 测试。
- Visual Conformance 测试。

测试应区分：

1. 语义错误。
2. 色彩转换错误。
3. Alpha 错误。
4. 数值精度差异。
5. 抗锯齿差异。
6. 浏览器色彩管理差异。

不得把环境导致的合理差异误判为领域语义错误。

### 17.6 导出测试

覆盖：

- PNG。
- JPEG。
- WebP。
- 透明导出。
- 背景合成。
- 高分辨率导出。
- GPU Readback。
- Blob 编码。
- 跨域失败。
- 取消和超时。
- 内存预算限制。

---

## 18. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| ROUP-001 | 存在统一 Output Domain Model | P0 |
| ROUP-002 | Output Descriptor 明确区分逻辑与物理尺寸 | P0 |
| ROUP-003 | DPR 只应用一次 | P0 |
| ROUP-004 | 支持统一色彩空间标识 | P0 |
| ROUP-005 | 设计空间与输出空间分离 | P0 |
| ROUP-006 | 支持 Linear sRGB 计算语义 | P0 |
| ROUP-007 | 支持明确的 Gamut Mapping 策略 | P1 |
| ROUP-008 | 支持 Straight/Premultiplied Alpha | P0 |
| ROUP-009 | 防止双重 Alpha 预乘 | P0 |
| ROUP-010 | 统一 RGBA 逻辑通道语义 | P0 |
| ROUP-011 | 支持 RGBA8 输出 | P0 |
| ROUP-012 | 输出格式通过 Capability 协商 | P0 |
| ROUP-013 | 输出管线具有明确阶段定义 | P0 |
| ROUP-014 | 支持独立于显示尺寸的导出 | P0 |
| ROUP-015 | GPU Readback 不阻塞主线程 | P0 |
| ROUP-016 | 跨域读取失败能够明确诊断 | P0 |
| ROUP-017 | 输出资源具有内存预算 | P1 |
| ROUP-018 | 存在 Pixel Conformance 测试 | P0 |
| ROUP-019 | 存在 Visual Conformance 测试 | P0 |
| ROUP-020 | 参考图像具有版本管理 | P1 |
| ROUP-021 | 存在确定性测试配置 | P0 |
| ROUP-022 | 不同 Renderer 遵守统一 Alpha 语义 | P0 |
| ROUP-023 | 不同 Renderer 遵守统一色彩转换语义 | P0 |
| ROUP-024 | 存在输出降级诊断 | P1 |
| ROUP-025 | 输出性能指标可以采集 | P1 |

---

## 19. 分阶段实施计划

### Phase 1：Output Contract

- 建立 OutputDescriptor。
- 建立 OutputProfile。
- 建立 OutputTarget。
- 建立 OutputResult。
- 统一逻辑尺寸、物理尺寸和 DPR。
- 建立统一像素格式定义。

交付目标：所有 Renderer 使用相同的输出描述契约。

### Phase 2：Color Pipeline

- 建立 ColorPipelineConfig。
- 实现 sRGB 和 Linear sRGB 转换。
- 实现 Alpha 转换。
- 建立统一合成语义。
- 实现 RGBA8 格式转换。
- 建立色彩单元测试。

交付目标：核心色彩运算和透明度语义统一。

### Phase 3：Backend Integration

- 接入 Canvas2D。
- 接入 WebGL。
- 接入 WebGPU。
- 建立 Output Capability Negotiation。
- 处理各后端的像素原点、通道顺序和 Alpha 差异。

交付目标：三种 Renderer 具备统一输出行为。

### Phase 4：Readback and Export

- 建立 Readback API。
- 实现异步 GPU Readback。
- 实现 PNG、JPEG、WebP 导出。
- 实现导出尺寸控制。
- 增加跨域和内存限制处理。

交付目标：形成独立于屏幕呈现的输出与导出能力。

### Phase 5：Conformance and Quality

- 建立 Reference Image。
- 建立 Pixel Conformance。
- 建立 Visual Conformance。
- 建立区域掩码。
- 建立跨后端误差报告。
- 将一致性测试纳入 CI。

交付目标：形成可持续执行的跨 Renderer 输出质量门禁。

---

## 20. 禁止事项

1. 禁止将 Canvas 像素尺寸直接等同于逻辑尺寸。
2. 禁止多个模块重复应用 DPR。
3. 禁止混淆 OKLCH、sRGB 和 Linear sRGB。
4. 禁止在需要线性光照语义的合成中直接使用非线性 RGB 数值。
5. 禁止混合不同 Alpha 表示而不转换。
6. 禁止对已经预乘的颜色重复预乘。
7. 禁止假定所有 Renderer 使用相同物理像素通道顺序。
8. 禁止把 GPU Texture 直接暴露为公共领域模型。
9. 禁止默认在每帧执行 GPU Readback。
10. 禁止同步阻塞主线程等待 GPU 读取。
11. 禁止假定所有设备支持 Display P3 或 HDR。
12. 禁止要求所有 Renderer 在所有设备上逐像素完全一致。
13. 禁止忽略跨域资源导致的 Canvas 导出限制。
14. 禁止在输出资源超出预算时继续无约束分配。
15. 禁止在未验证新参考图像的情况下直接覆盖基线。

---

## 21. 架构决策记录

### ADR-ROUP-001：统一输出领域模型

**决策**：采用独立于 Renderer 的 Output Domain Model。

**理由**：避免不同 Renderer 各自定义输出尺寸、像素格式和导出契约。

### ADR-ROUP-002：默认计算空间

**决策**：默认使用 Linear sRGB 作为标准线性计算空间。

**理由**：为颜色混合、透明度合成和滤镜处理提供明确语义。

### ADR-ROUP-003：默认 Alpha 模式

**决策**：内部合成优先使用 Premultiplied Alpha，公共 API 显式声明 AlphaMode。

**理由**：减少透明边缘颜色污染，同时保证外部格式兼容性。

### ADR-ROUP-004：跨 Renderer 一致性

**决策**：采用 Semantic、Pixel、Visual 三层一致性标准。

**理由**：区分必须严格一致的领域语义与允许存在合理数值差异的底层实现。

### ADR-ROUP-005：导出与显示分离

**决策**：Export Pipeline 使用独立 Output Descriptor 和 Surface。

**理由**：避免导出结果依赖屏幕 DPR、显示画布尺寸和当前视口状态。

---

## 22. 冻结建议

建议将以下决策作为 GAQ-04 系列的统一输出基线：

1. Output Domain 与 Renderer Backend 解耦。
2. Logical Size 与 Physical Pixel Size 分离。
3. Linear sRGB 作为默认线性计算空间。
4. OKLab/OKLCH 保留为感知色彩设计空间。
5. 内部合成优先使用 Premultiplied Alpha。
6. 公共像素语义统一采用 RGBA。
7. 输出格式必须经过 Capability Negotiation。
8. Readback 与 Export 独立于实时显示管线。
9. 跨 Renderer 采用三层一致性验证。
10. 不承诺跨设备、跨浏览器逐像素绝对一致。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 23. GAQ-04 系列完成状态

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-04-01 | Renderer 抽象架构与统一接口规范 | 已生成 |
| GAQ-04-02 | Canvas2D Renderer 架构与实现规范 | 已生成 |
| GAQ-04-03 | WebGL Renderer 架构与实现规范 | 已生成 |
| GAQ-04-04 | WebGPU Renderer 架构与实现规范 | 已生成 |
| GAQ-04-05 | Renderer Selector 与后端选择规范 | 已生成 |
| GAQ-04-06 | Renderer Capability 与特性协商规范 | 待核对正文记录 |
| GAQ-04-07 | Renderer 资源管理与生命周期规范 | 已生成 |
| GAQ-04-08 | Renderer 执行调度与帧渲染规范 | 已生成 |
| GAQ-04-09 | Renderer 输出、色彩空间与像素一致性规范 | 已生成 |

**系列结论：** GAQ-04 已形成 Renderer 抽象、具体后端、后端选择、资源管理、执行调度和输出一致性的主体治理框架。GAQ-04-06 的正文生成记录需要在后续文档归档审计中确认，不影响当前进入下一系列。

下一系列：

**GAQ-05：Worker 与并行计算治理**

首篇建议：

**GAQ-05-01：Worker Execution Architecture 与 Task Model 规范**

重点建立 Worker Runtime、Task Model、Task Scheduler、Execution Context、消息协议、任务生命周期、取消与超时、错误恢复，以及主线程与 Worker 之间的职责边界。