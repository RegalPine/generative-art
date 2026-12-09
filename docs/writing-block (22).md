# GAQ-04-03：WebGL Renderer 架构与实现规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-04-03 |
| 规范名称 | WebGL Renderer 架构与实现规范 |
| 所属系列 | GAQ-04：多 Renderer 治理 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Engineering / Backend Implementation |
| 上游规范 | GAQ-03-06、GAQ-04-01、GAQ-04-02 |
| 关联规范 | GAQ-04-04 至 GAQ-04-10 |

---

## 1. 规范目标

本规范定义 WebGL Renderer 的总体架构、GPU 执行模型、几何数据转换、Shader 管理、GPU 资源管理、绘制批处理、性能优化、错误恢复和测试要求。

WebGL Renderer 是 Generative Geometric Art Engine 的 GPU 加速二维渲染后端，主要面向大量几何对象、复杂路径、重复图形、动态动画和高密度视觉场景。

WebGL Renderer 必须遵循 GAQ-04-01 定义的统一 Renderer Contract，并与 Canvas2D Renderer 保持一致的领域语义和视觉行为。

本规范重点解决：

1. WebGL Renderer 内部模块架构。
2. Render Execution Plan 到 GPU Draw Command 的转换。
3. Geometry 到 GPU Buffer 的转换。
4. Shader 与 Material 的映射。
5. GPU Resource 生命周期。
6. Draw Call 与 Batch 管理。
7. Render Target 和 Framebuffer 管理。
8. Blend、Clip、Mask 和 Effect 的 GPU 实现。
9. WebGL Context 丢失与恢复。
10. WebGL1/WebGL2 能力差异。
11. 与 Canvas2D 的视觉语义一致性。

本规范定义目标架构，不代表当前代码已经具备相应能力。

## 2. WebGL Renderer 定位

### 2.1 核心定位

WebGL Renderer 负责将后端无关的 Render Execution Plan 编译为 WebGL 可执行的 GPU 命令。

主要职责：

- GPU 几何数据准备。
- 顶点和索引缓冲区管理。
- Shader Program 管理。
- Material 参数绑定。
- Draw Call 提交。
- Texture 管理。
- Framebuffer 管理。
- GPU 状态管理。
- 图层合成。
- GPU 资源回收。
- GPU 性能诊断。

WebGL Renderer 不负责：

- 几何领域模型定义。
- Pattern 生成。
- Layout 求解。
- Motion 时间计算。
- Color Palette 生成。
- Material 领域模型定义。
- Scene Graph 管理。
- Render Graph 的领域语义定义。

### 2.2 架构位置

```text
Runtime
   |
   v
Render Coordinator
   |
   v
Render Graph Compiler
   |
   v
Render Execution Plan
   |
   v
WebGL Renderer
   |
   +--------------------------+
   |                          |
   v                          v
GPU Command Compiler     GPU Resource Manager
   |                          |
   v                          v
GPU Draw Commands         Resource Cache
   |                          |
   +------------+-------------+
                |
                v
         WebGL State Manager
                |
                v
          WebGL Context
                |
                v
          GPU Execution
                |
                v
           Frame Output
```

### 2.3 设计原则

1. 后端无关的 Render Graph IR 不得依赖 WebGL。
2. WebGL 专用命令只存在于 Renderer 内部。
3. GPU 资源必须具有明确所有权。
4. Shader Program 必须由 Material 与 Pipeline 共同解析。
5. Draw Batching 不得破坏绘制顺序。
6. GPU 状态必须集中管理。
7. GPU 异步行为必须纳入执行调度。
8. Context 丢失必须具备恢复路径。
9. WebGL 能力必须通过 Capability 声明。
10. WebGL 特性不得污染统一 Renderer API。

## 3. WebGL 版本策略

### 3.1 WebGL2 优先

默认优先选择 WebGL2。

WebGL2 提供更完整的 GPU 功能，包括：

- Vertex Array Objects。
- Uniform Buffer Objects。
- Instanced Rendering。
- Transform Feedback。
- Integer Vertex Attributes。
- 3D Texture。
- 多种纹理格式和采样能力。
- 更完整的 Framebuffer 能力。

WebGL1 作为兼容性后端能力保留，不要求所有高级功能在 WebGL1 上完全等价实现。

### 3.2 版本选择

```ts
type WebGLVersion = "webgl1" | "webgl2";

interface WebGLContextOptions {
  readonly alpha?: boolean;
  readonly antialias?: boolean;
  readonly depth?: boolean;
  readonly stencil?: boolean;
  readonly premultipliedAlpha?: boolean;
  readonly preserveDrawingBuffer?: boolean;
  readonly powerPreference?: WebGLPowerPreference;
}
```

Renderer Provider 必须根据实际运行环境选择上下文。

### 3.3 能力检测

不得仅通过浏览器名称或 User Agent 推断 WebGL 能力。

必须以实际 Context、扩展和参数检测结果为准。

## 4. 模块架构

### 4.1 目标目录结构

```text
src/
  renderer/
    webgl/
      index.ts

      webgl-renderer.ts
      webgl-provider.ts
      webgl-capabilities.ts
      webgl-context.ts

      compiler/
        gpu-command-compiler.ts
        gpu-command.ts
        gpu-command-validator.ts
        draw-plan-compiler.ts

      executor/
        gpu-command-executor.ts
        webgl-frame-executor.ts
        webgl-state-manager.ts
        webgl-context-manager.ts

      geometry/
        geometry-tessellator.ts
        vertex-layout.ts
        vertex-buffer-builder.ts
        index-buffer-builder.ts
        geometry-upload-manager.ts

      shader/
        shader-compiler.ts
        shader-program.ts
        shader-library.ts
        shader-cache.ts
        shader-reflection.ts

      material/
        webgl-material-adapter.ts
        material-binding.ts
        uniform-resolver.ts
        texture-binding.ts

      resources/
        gpu-resource-manager.ts
        gpu-resource-descriptor.ts
        gpu-buffer-resource.ts
        gpu-texture-resource.ts
        gpu-framebuffer-resource.ts
        gpu-renderbuffer-resource.ts
        gpu-vertex-array-resource.ts

      render-target/
        render-target-manager.ts
        framebuffer-manager.ts
        viewport-manager.ts

      optimization/
        draw-batcher.ts
        instanced-batcher.ts
        state-sorter.ts
        buffer-pool.ts
        texture-atlas.ts

      diagnostics/
        webgl-diagnostics.ts
        gpu-timing.ts
        context-loss-handler.ts
```

### 4.2 模块职责

| 模块 | 职责 |
|---|---|
| WebGLRenderer | 实现统一 Renderer Contract |
| WebGLProvider | 创建 WebGL Context 和 Renderer |
| GPU Command Compiler | 编译 Render Execution Plan |
| Geometry Tessellator | 将几何转换为可绘制网格 |
| Buffer Builder | 构建顶点和索引数据 |
| Shader Compiler | 编译和链接 Shader |
| Material Adapter | 将 Material 转换为 GPU 参数 |
| GPU Resource Manager | 管理 GPU 资源 |
| WebGL State Manager | 管理 WebGL 状态 |
| Draw Batcher | 生成批量绘制计划 |
| Framebuffer Manager | 管理离屏渲染目标 |
| Diagnostics | 性能和错误诊断 |

## 5. WebGL Renderer 统一接口

### 5.1 Renderer 实现

```ts
class WebGLRenderer implements Renderer {
  readonly id: string;

  readonly backend = "webgl" as const;

  readonly version: WebGLVersion;

  readonly capabilities: RendererCapabilities;

  readonly status: RendererStatus;

  initialize(
    context: RendererInitializationContext
  ): Promise<RendererInitializationResult>;

  execute(
    plan: RenderExecutionPlan,
    context: RenderExecutionContext
  ): Promise<RenderExecutionResult>;

  resize(viewport: Viewport): Promise<void>;

  suspend(): Promise<void>;

  resume(): Promise<void>;

  recover(): Promise<RendererRecoveryResult>;

  dispose(): Promise<void>;
}
```

### 5.2 初始化阶段

初始化过程包括：

1. 验证 RenderTarget。
2. 获取 WebGL Context。
3. 检测 WebGL 版本。
4. 检测 GPU 参数和扩展。
5. 初始化 WebGL State Manager。
6. 初始化 GPU Resource Manager。
7. 初始化 Shader Library。
8. 初始化基础 Shader Program。
9. 初始化 Framebuffer Manager。
10. 生成实际 Capability。
11. 设置 Renderer 状态为 Ready。

### 5.3 初始化事务

如果初始化任一关键阶段失败，必须执行逆序清理。

不得保留部分创建但无法追踪的 GPU 资源。

## 6. GPU Command 中间表示

### 6.1 设计目标

GPU Command IR 是 WebGL 后端内部的执行表示。

它负责将通用 Render Execution Plan 转换为 GPU 资源绑定和绘制操作。

### 6.2 GPUCommand

```ts
interface GPUCommand {
  readonly id: string;

  readonly type: GPUCommandType;

  readonly pipelineId?: string;

  readonly resourceBindings?: readonly GPUResourceBinding[];

  readonly draw?: DrawCommand;

  readonly state?: GPUStateDescriptor;

  readonly sourceNodeId?: string;
}
```

### 6.3 GPUCommandType

```ts
type GPUCommandType =
  | "begin-frame"
  | "end-frame"
  | "begin-pass"
  | "end-pass"
  | "bind-framebuffer"
  | "bind-pipeline"
  | "bind-buffer"
  | "bind-texture"
  | "bind-uniforms"
  | "set-viewport"
  | "set-scissor"
  | "set-blend"
  | "clear"
  | "draw"
  | "draw-indexed"
  | "draw-instanced"
  | "copy-resource"
  | "composite";
```

### 6.4 DrawCommand

```ts
interface DrawCommand {
  readonly primitive:
    | "points"
    | "lines"
    | "line-strip"
    | "triangles"
    | "triangle-strip";

  readonly first?: number;

  readonly count: number;

  readonly indexType?: number;

  readonly indexOffset?: number;

  readonly instanceCount?: number;
}
```

### 6.5 IR 边界

GPU Command IR：

- 不属于 Scene Domain Model。
- 不属于 Render Graph 公共 IR。
- 不得持有不可序列化的 WebGL Context。
- 不得直接持有 WebGLBuffer、WebGLTexture 等运行时对象。
- 应通过 Resource ID 引用 GPU Resource Manager 中的资源。

## 7. Geometry 到 GPU 数据转换

### 7.1 转换流程

```text
Geometry Result
      |
      v
Geometry Normalization
      |
      v
Geometry Tessellation
      |
      v
Vertex Layout
      |
      v
Vertex Buffer Data
      |
      v
Index Buffer Data
      |
      v
GPU Upload
      |
      v
Drawable Geometry
```

### 7.2 Geometry Tessellation

WebGL 的基础绘制以图元为核心，因此复杂二维几何必须转换为 GPU 可绘制图元。

主要支持：

- Point。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Circle。
- Ellipse。
- Arc。
- Path。
- Compound Path。

### 7.3 Tessellation 职责

Geometry Tessellator 负责：

- Path 扁平化。
- 曲线细分。
- 多边形三角化。
- 顶点生成。
- 索引生成。
- 法线或辅助属性生成（按效果需要）。
- 退化几何检测。

### 7.4 曲线细分

曲线细分应根据：

- 曲率。
- 投影尺寸。
- 视口分辨率。
- 目标误差。
- 当前质量等级。

决定细分精度。

不得使用完全固定且不考虑显示尺度的细分策略作为唯一方案。

### 7.5 多边形三角化

必须正确处理：

- 凸多边形。
- 凹多边形。
- 多轮廓。
- 孔洞。
- 自交路径的明确规则。
- 非零环绕规则。
- 奇偶填充规则。

复杂 Compound Path 应通过经过验证的三角化算法实现。

### 7.6 Vertex Layout

```ts
interface VertexAttributeDescriptor {
  readonly name: string;

  readonly location: number;

  readonly size: number;

  readonly type: number;

  readonly normalized: boolean;

  readonly offset: number;

  readonly stride: number;
}

interface VertexLayout {
  readonly stride: number;

  readonly attributes: readonly VertexAttributeDescriptor[];
}
```

顶点布局应支持按实际需要选择：

- Position。
- Color。
- UV。
- Transform Index。
- Material Index。
- Auxiliary Data。

避免在所有顶点中无条件存储不需要的属性。

### 7.7 Buffer 数据策略

根据几何特点选择：

- Static Buffer。
- Dynamic Buffer。
- Stream Buffer。

Buffer 使用策略必须考虑数据更新频率和生命周期。

## 8. Shader 架构

### 8.1 Shader 职责

Shader 负责将顶点数据和 Material 参数转换为最终 GPU 像素输出。

Shader 不应承担领域语义生成职责。

### 8.2 Shader 分层

```text
Shader Library
   |
   +-- Common Shader
   |
   +-- Geometry Shader
   |
   +-- Material Shader
   |
   +-- Effect Shader
   |
   +-- Composite Shader
```

### 8.3 基础 Shader

首期至少提供：

- Solid Color Shader。
- Vertex Color Shader。
- Texture Shader。
- Gradient Shader。
- Basic Stroke Shader。
- Basic Composite Shader。

### 8.4 Shader Program

```ts
interface ShaderProgramDescriptor {
  readonly programId: string;

  readonly vertexSource: string;

  readonly fragmentSource: string;

  readonly defines?: Readonly<Record<string, string | number | boolean>>;

  readonly version: number;
}
```

### 8.5 编译与链接

Shader Compiler 负责：

1. 生成目标版本 Shader Source。
2. 编译 Vertex Shader。
3. 编译 Fragment Shader。
4. 检查编译状态。
5. 链接 Program。
6. 检查链接状态。
7. 读取 Attribute 和 Uniform 信息。
8. 缓存编译结果。

### 8.6 Shader 失败

Shader 编译失败必须返回结构化错误。

错误信息至少包含：

- Shader ID。
- Shader Stage。
- WebGL Version。
- 编译日志。
- Source Version。
- 相关 Material ID。

禁止静默使用错误 Shader。

### 8.7 Shader 变体

Shader Variant 应由明确的功能组合决定。

例如：

```text
Base Shader
  + Texture
  + Gradient
  + Vertex Color
  + Alpha
  + Clip
```

不得通过无限增加独立 Shader 文件解决所有 Material 组合。

应通过可控的 Shader Variant 管理机制减少编译组合爆炸。

## 9. Material 与 GPU Pipeline

### 9.1 Material Adapter

```ts
interface WebGLMaterialAdapter {
  resolve(
    material: MaterialResult,
    capabilities: RendererCapabilities
  ): WebGLMaterialBinding;
}
```

### 9.2 Material Binding

```ts
interface WebGLMaterialBinding {
  readonly materialId: string;

  readonly shaderProgramId: string;

  readonly uniforms: Readonly<Record<string, UniformValue>>;

  readonly textures: readonly TextureBinding[];

  readonly blendState: GPUBlendState;

  readonly depthState?: GPUDepthState;
}
```

### 9.3 Material 与 Shader 分离

Material 表达视觉属性。

Shader 表达 GPU 执行逻辑。

Material 不得直接持有 WebGLProgram。

### 9.4 Uniform 类型

```ts
type UniformValue =
  | number
  | boolean
  | readonly number[]
  | Float32Array
  | Int32Array
  | Uint32Array;
```

### 9.5 Uniform 更新

Uniform Resolver 应：

- 检测 Uniform 变化。
- 缓存 Uniform Location。
- 避免重复上传相同参数。
- 支持数组和矩阵。
- 校验参数类型与 Shader 声明。

### 9.6 Material Capability

如果 Material 要求的特性超出 WebGL 当前能力：

1. 选择等价 Shader 实现。
2. 使用替代 Pass。
3. 使用简化效果。
4. 返回 Unsupported Feature。

具体降级行为必须可观测。

## 10. GPU Resource Manager

### 10.1 管理范围

GPU Resource Manager 负责：

- WebGLBuffer。
- WebGLTexture。
- WebGLFramebuffer。
- WebGLRenderbuffer。
- WebGLProgram。
- WebGLShader。
- WebGLVertexArrayObject。
- WebGLSampler（WebGL2）。
- GPU 相关临时资源。

### 10.2 资源描述与资源实例分离

```ts
interface GPUResourceDescriptor {
  readonly resourceId: string;

  readonly kind: GPUResourceKind;

  readonly sizeBytes?: number;

  readonly usage?: readonly string[];

  readonly version: number;

  readonly contentHash?: string;
}

type GPUResourceKind =
  | "buffer"
  | "texture"
  | "framebuffer"
  | "renderbuffer"
  | "program"
  | "vertex-array"
  | "sampler";
```

GPUResourceDescriptor 是可记录的资源描述。

实际 WebGL 对象由 Renderer 内部资源实例管理。

### 10.3 资源实例

```ts
interface GPUResourceEntry<T> {
  readonly resourceId: string;

  readonly descriptor: GPUResourceDescriptor;

  readonly handle: T;

  readonly ownership: "owned" | "borrowed";

  readonly generation: number;
}
```

### 10.4 资源所有权

Owned：

- 由当前 Renderer 创建。
- 由当前 Renderer 释放。

Borrowed：

- 由外部或上层管理。
- 当前 Renderer 不得擅自释放。

### 10.5 资源状态

```ts
type GPUResourceStatus =
  | "pending"
  | "ready"
  | "invalid"
  | "lost"
  | "disposed";
```

### 10.6 资源生命周期

```text
Create Descriptor
      |
      v
Allocate GPU Resource
      |
      v
Upload Data
      |
      v
Ready
      |
      +----> Update
      |
      +----> Invalidate
      |
      +----> Context Lost
      |
      v
Dispose
```

### 10.7 Buffer Pool

可以采用 Buffer Pool 降低频繁分配成本。

必须考虑：

- Buffer 容量。
- 使用类型。
- 更新频率。
- 资源版本。
- 最大内存预算。
- 释放和复用条件。

### 10.8 Texture Cache

Texture Cache 应考虑：

- Texture Identity。
- Texture Version。
- 尺寸。
- 格式。
- 采样方式。
- Wrap Mode。
- Color Space。
- Alpha Mode。

### 10.9 Context Lost

Context 丢失后，原有 GPU 对象不可继续使用。

Resource Manager 必须使相关资源全部进入 Lost 或 Invalid 状态。

不得将旧 WebGL Handle 误认为恢复后仍然有效。

## 11. Render Target 与 Framebuffer

### 11.1 Render Target

WebGL Renderer 应支持：

- Default Framebuffer。
- Offscreen Framebuffer。
- Texture-backed Render Target。
- Multi-stage Intermediate Target。

### 11.2 Framebuffer Manager

负责：

- Framebuffer 创建。
- Attachment 绑定。
- 完整性检查。
- 尺寸调整。
- 资源复用。
- 释放。

### 11.3 Framebuffer 描述

```ts
interface WebGLRenderTargetDescriptor {
  readonly targetId: string;

  readonly width: number;

  readonly height: number;

  readonly colorFormat: string;

  readonly depthStencil?: boolean;

  readonly samples?: number;
}
```

### 11.4 Attachment

需要明确：

- Color Attachment。
- Depth Attachment。
- Stencil Attachment。
- Texture Attachment。
- Renderbuffer Attachment。

### 11.5 多重采样

多重采样能力根据 WebGL 版本和实际支持情况检测。

对于需要输出到 Texture 的场景，应明确解析和复制过程。

不得假定所有 Render Target 都支持相同的采样配置。

## 12. GPU 状态管理

### 12.1 统一状态管理

WebGL State Manager 是唯一负责常规 WebGL 状态变更的模块。

```ts
interface GPUStateDescriptor {
  readonly blend?: GPUBlendState;

  readonly depth?: GPUDepthState;

  readonly stencil?: GPUStencilState;

  readonly scissor?: GPUScissorState;

  readonly cull?: GPUCullState;

  readonly colorMask?: readonly [boolean, boolean, boolean, boolean];

  readonly viewport?: Viewport;
}
```

### 12.2 状态范围

至少管理：

- Current Program。
- Active Texture Unit。
- Bound Textures。
- Bound Buffers。
- Vertex Array。
- Framebuffer。
- Viewport。
- Scissor。
- Blend。
- Depth。
- Stencil。
- Cull Face。
- Color Mask。

### 12.3 状态缓存

状态缓存用于减少冗余 WebGL API 调用。

必须在以下情况重新同步：

- Context 恢复。
- 外部 Context 操作。
- Renderer 状态重置。
- 资源绑定失效。
- 调试模式发现状态不一致。

### 12.4 外部 Context

默认不允许业务代码直接使用 Renderer 管理的 WebGL Context。

如需外部扩展，应使用受控 Extension Contract。

外部扩展执行后必须使受影响的状态缓存失效。

## 13. Draw Call 与 Batch

### 13.1 Draw Call

Draw Call 是向 GPU 提交一次绘制操作。

WebGL Renderer 应通过合理的批处理降低 Draw Call 数量。

### 13.2 Draw Batcher

```ts
interface DrawBatch {
  readonly batchId: string;

  readonly pipelineId: string;

  readonly materialId: string;

  readonly geometryIds: readonly string[];

  readonly drawOrderRange: readonly [number, number];

  readonly instanceCount?: number;
}
```

### 13.3 Batch 兼容条件

只有满足以下条件才允许合并：

- Shader Pipeline 兼容。
- Material 状态兼容。
- Vertex Layout 兼容。
- Texture Binding 兼容。
- Blend State 兼容。
- 绘制顺序约束允许。
- Clip 和 Effect 约束允许。

### 13.4 Instanced Rendering

对于大量重复几何，应优先评估 Instanced Rendering。

典型场景：

- 点阵。
- 圆形阵列。
- 重复图形。
- Pattern。
- 大量相似图标。
- 参数化几何实例。

WebGL1 需要通过实际扩展能力判断是否支持实例化。

### 13.5 State Sorting

可以按 Pipeline、Material、Texture 和 Buffer 对兼容命令排序。

但排序必须服从 Render Graph 的绘制顺序和合成约束。

透明对象默认不得仅按 Material 排序。

### 13.6 Batch 失效

以下变化应触发相应 Batch 重建：

- Geometry 变化。
- Material 变化。
- Texture 变化。
- Shader Variant 变化。
- Draw Order 变化。
- Clip 或 Effect 变化。

## 14. Blend、Clip、Mask 与 Effect

### 14.1 Blend

Blend State 必须具有统一语义描述。

```ts
interface GPUBlendState {
  readonly enabled: boolean;

  readonly sourceRGB: number;

  readonly destinationRGB: number;

  readonly sourceAlpha: number;

  readonly destinationAlpha: number;

  readonly equationRGB: number;

  readonly equationAlpha: number;
}
```

Blend 参数必须由统一 Blend Resolver 转换。

### 14.2 Alpha

必须明确采用的 Alpha 语义：

- Straight Alpha。
- Premultiplied Alpha。

Texture 上传、Shader 输出和 Blend State 必须遵循同一约定。

### 14.3 Clip

基础 Clip 可通过：

- Scissor Test。
- Stencil Test。
- Shader Clip。
- Mask Texture。

实现。

选择策略由 Clip 复杂度、几何形态和能力共同决定。

### 14.4 Mask

Mask 应通过明确的 GPU Pass 和中间资源实现。

必须区分：

- Alpha Mask。
- Luminance Mask。
- Geometry Mask。

### 14.5 Effect

Effect 通过独立 Render Pass 或 Shader Pipeline 执行。

典型效果：

- Blur。
- Glow。
- Shadow。
- Color Transform。
- Displacement。
- Composite。

### 14.6 Effect 限制

不支持的效果不得静默丢弃。

应返回结构化诊断，并按降级策略执行。

## 15. GPU 执行模型

### 15.1 执行阶段

```text
Render Execution Plan
         |
         v
GPU Command Compilation
         |
         v
Resource Preparation
         |
         v
Pipeline Preparation
         |
         v
GPU State Synchronization
         |
         v
Pass Execution
         |
         v
Resource Finalization
         |
         v
Frame Completion
```

### 15.2 编译与执行分离

GPU Command Compiler 不得直接执行 WebGL API 调用。

GPU Command Executor 负责实际执行。

### 15.3 执行上下文

```ts
interface WebGLExecutionContext {
  readonly rendererId: string;

  readonly frameId: string;

  readonly planId: string;

  readonly snapshotIdentity: string;

  readonly viewConfigurationIdentity: string;

  readonly signal?: AbortSignal;
}
```

### 15.4 执行结果

```ts
interface WebGLExecutionResult {
  readonly frameId: string;

  readonly status: "success" | "partial" | "failed" | "cancelled";

  readonly drawCalls: number;

  readonly resourceUploads: number;

  readonly diagnostics: readonly RendererDiagnostic[];

  readonly duration?: number;
}
```

### 15.5 异步语义

WebGL API 的多数命令提交是同步调用，但 GPU 实际执行通常异步完成。

因此必须区分：

- CPU Command Compilation。
- CPU Command Submission。
- GPU Execution Completion。

不得将 JavaScript 提交命令的耗时直接等同 GPU 执行耗时。

### 15.6 GPU 同步

在 WebGL2 环境中，可以根据需要使用 Sync Object。

同步等待必须受到严格限制，避免频繁阻塞主线程。

## 16. WebGL 性能优化

### 16.1 优化目标

- 降低 Draw Call。
- 降低 Buffer Upload。
- 降低 Texture Binding。
- 降低 Shader 切换。
- 降低状态切换。
- 降低临时资源创建。
- 减少 GPU/CPU 同步。
- 提高批量几何吞吐量。

### 16.2 Buffer 更新

优先使用合理的数据更新策略：

- Static：长期不变。
- Dynamic：持续更新。
- Stream：短生命周期数据。

对于局部变化，应评估 Buffer Sub Data 等局部更新机制。

### 16.3 Texture Atlas

对于大量小纹理，可以使用 Texture Atlas 减少绑定切换。

必须考虑：

- UV 映射。
- Padding。
- 纹理过滤。
- 边缘采样。
- 资源版本。
- Atlas 重建成本。

### 16.4 Instancing

实例化应优先应用于结构一致、状态一致的重复对象。

### 16.5 GPU Timer

支持计时扩展时，可以测量 GPU 时间。

必须避免在每帧强制同步读取结果。

### 16.6 自适应质量

Renderer 可以根据帧预算调整：

- 曲线细分等级。
- Effect 分辨率。
- 阴影采样质量。
- 离屏目标分辨率。
- 粒子或重复图形细节。

质量调整必须保持语义边界清晰，不得改变 Geometry、Pattern 等领域结果。

### 16.7 性能回退

当 GPU 资源不足或执行失败时，可以：

- 降低离屏目标分辨率。
- 简化非关键 Effect。
- 减少可选细分精度。
- 释放不活跃缓存。
- 请求 Renderer Selector 切换后端。

所有降级必须可观测。

## 17. Context Lost 与恢复

### 17.1 Context Lost

WebGL Context 可能因系统资源压力、GPU 重置或浏览器策略而丢失。

Renderer 必须监听：

- `webglcontextlost`
- `webglcontextrestored`

### 17.2 Context Lost 处理

Context Lost 后：

1. 停止提交 GPU 命令。
2. 取消待执行的相关任务。
3. 标记所有 GPU Handle 失效。
4. 保留可重建的 Resource Descriptor。
5. 清理依赖旧 Context 的缓存。
6. 通知 Runtime。
7. 等待恢复或后端替换。

### 17.3 Context Restored

恢复后：

1. 重新检测 Capability。
2. 重新创建 Shader。
3. 重新创建 Buffer。
4. 重新创建 Texture。
5. 重新创建 Framebuffer。
6. 重建 VAO。
7. 重建 GPU State。
8. 重建缓存。
9. 请求完整帧重绘。

### 17.4 资源重建

资源恢复依赖可重建数据。

对于只有 GPU 副本、没有 CPU 重建来源的资源，必须明确其恢复限制。

### 17.5 恢复失败

恢复失败时必须返回结构化错误，由 Renderer Manager 决定：

- 重试。
- 降级。
- 切换 Canvas2D。
- 终止当前渲染实例。

## 18. 多实例隔离

每个 WebGL Renderer 必须具有独立的：

- WebGL Context。
- GPU Resource Manager。
- Shader Cache。
- State Manager。
- Framebuffer Manager。
- Context Loss Handler。
- Diagnostics。

不得在多个 Renderer 实例之间共享依赖特定 Context 的 WebGL Handle。

可以共享不可变 Shader Source、Geometry CPU Data 和其他可安全复用的纯数据。

## 19. Capability 声明

### 19.1 能力范围

| 能力 | 说明 |
|---|---|
| WebGL Version | WebGL1 / WebGL2 |
| Vertex Buffer | 顶点缓冲 |
| Index Buffer | 索引缓冲 |
| Instancing | 实例化绘制 |
| Vertex Array | VAO |
| Float Texture | 浮点纹理 |
| Texture Atlas | 纹理图集 |
| Framebuffer | 离屏目标 |
| Multiple Render Targets | 多渲染目标 |
| Stencil | 模板测试 |
| Blend | 混合 |
| Derivatives | 导数 |
| Timer Query | GPU 计时 |
| Sync Object | GPU 同步 |
| Offscreen | OffscreenCanvas 执行 |

### 19.2 能力等级

每项能力采用：

- Native。
- Emulated。
- Partial。
- Unsupported。

### 19.3 Capability 限制

Capability 必须基于实际检测结果。

扩展名称存在不代表所有相关操作均成功。

关键资源创建失败也必须影响最终能力报告。

## 20. 诊断与可观测性

### 20.1 诊断信息

至少记录：

- Renderer ID。
- WebGL Version。
- GPU Vendor（可用时）。
- GPU Renderer（可用时）。
- Context Generation。
- Frame ID。
- Plan ID。
- Draw Call Count。
- Batch Count。
- Shader Program Count。
- Buffer Count。
- Texture Count。
- Framebuffer Count。
- Resource Upload Bytes。
- GPU Error Count。
- Context Lost Count。

### 20.2 性能指标

| 指标 | 说明 |
|---|---|
| GPU Command Compile Duration | GPU 命令编译耗时 |
| CPU Submission Duration | CPU 提交耗时 |
| GPU Execution Duration | GPU 执行耗时 |
| Draw Call Count | 绘制调用数 |
| Batch Count | 批次数 |
| Shader Switch Count | Shader 切换次数 |
| Texture Bind Count | 纹理绑定次数 |
| Buffer Upload Bytes | Buffer 上传字节数 |
| Resource Allocation Count | 资源分配次数 |
| Framebuffer Switch Count | Framebuffer 切换次数 |
| Context Loss Count | Context 丢失次数 |

### 20.3 Debug Mode

应支持：

- Wireframe。
- Vertex Visualization。
- Draw Call Overlay。
- Batch Visualization。
- Texture Atlas Visualization。
- Framebuffer Preview。
- Render Pass Inspection。
- GPU Resource Inspection。
- Shader Compilation Diagnostics。

Debug Mode 不得改变正常渲染语义。

## 21. 测试规范

### 21.1 Geometry 测试

覆盖：

- 基础图元。
- 凹多边形。
- 孔洞。
- Compound Path。
- 曲线细分。
- 自交路径规则。
- 大型几何。
- 退化几何。

### 21.2 Shader 测试

覆盖：

- Shader 编译。
- Shader 链接。
- Uniform 类型。
- Shader Variant。
- Shader Cache。
- Shader 失败恢复。

### 21.3 Resource 测试

覆盖：

- Buffer 创建和更新。
- Texture 创建和更新。
- Framebuffer 完整性。
- Resource Pool。
- Resource Eviction。
- Context Lost。
- Context Restored。
- 多实例隔离。

### 21.4 Draw 测试

覆盖：

- 普通 Draw。
- Indexed Draw。
- Instanced Draw。
- Draw Batching。
- State Sorting。
- Blend。
- Clip。
- Mask。
- Composite。

### 21.5 视觉一致性

与 Canvas2D 建立共同参考场景：

1. 基础几何。
2. 复杂路径。
3. 多层 Transform。
4. 多层透明度。
5. Gradient。
6. Clip。
7. Mask。
8. Blend。
9. Shadow。
10. Effect。
11. 大量重复图形。
12. 动态场景。

视觉比较应区分：

- 领域语义错误。
- 几何转换误差。
- 色彩差异。
- 光栅化差异。
- 抗锯齿差异。

### 21.6 性能测试

至少测试：

- 1,000 个对象。
- 10,000 个对象。
- 大规模重复图形。
- 高频动态更新。
- 大型 Path。
- 多层 Effect。
- 大量 Texture。
- 多 Render Target。
- Context 恢复。

必须记录实际硬件、浏览器、WebGL 版本和测试条件。

## 22. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WGL-001 | 实现统一 Renderer Contract | P0 |
| WGL-002 | 支持 WebGL Provider | P0 |
| WGL-003 | 支持 WebGL2 优先选择 | P0 |
| WGL-004 | 支持 WebGL1 能力检测 | P1 |
| WGL-005 | 支持 GPU Command IR | P0 |
| WGL-006 | 支持 Geometry Tessellation | P0 |
| WGL-007 | 支持 Vertex/Index Buffer | P0 |
| WGL-008 | 支持基础 Shader Library | P0 |
| WGL-009 | 支持 Shader 编译与缓存 | P0 |
| WGL-010 | 支持 Material Adapter | P0 |
| WGL-011 | 支持 Uniform Resolver | P0 |
| WGL-012 | 支持 GPU Resource Manager | P0 |
| WGL-013 | 支持 GPU 资源生命周期 | P0 |
| WGL-014 | 支持 Framebuffer 管理 | P0 |
| WGL-015 | 支持 WebGL State Manager | P0 |
| WGL-016 | 支持基础 Draw Batching | P1 |
| WGL-017 | 支持 Instanced Rendering | P1 |
| WGL-018 | 支持基础 Blend 和 Clip | P0 |
| WGL-019 | 支持离屏合成 | P1 |
| WGL-020 | 支持 Context Lost 处理 | P0 |
| WGL-021 | 支持 Context 恢复 | P0 |
| WGL-022 | 支持 Capability 声明 | P0 |
| WGL-023 | 支持结构化错误诊断 | P0 |
| WGL-024 | 通过 Renderer Contract Tests | P0 |
| WGL-025 | 通过基础视觉回归 | P0 |
| WGL-026 | 建立可重复 GPU 性能基准 | P1 |

## 23. 分阶段实施计划

### Phase 1：WebGL 基础设施

- 实现 WebGL Provider。
- 实现 WebGL Context Manager。
- 实现 WebGL2 Capability 检测。
- 实现 WebGL Renderer。
- 实现 GPU Resource Manager。
- 实现 WebGL State Manager。

### Phase 2：几何与 Shader

- 实现 Geometry Tessellator。
- 实现 Vertex/Index Buffer Builder。
- 实现基础 Shader Library。
- 实现 Shader Compiler。
- 实现 Material Adapter。
- 实现基础 Draw Command。

### Phase 3：Render Target 与效果

- 实现 Framebuffer Manager。
- 实现 Texture Resource。
- 实现 Blend。
- 实现 Clip。
- 实现 Mask。
- 实现 Effect Pass。
- 实现基础 Composite。

### Phase 4：性能优化

- 实现 Draw Batcher。
- 实现 Instanced Batcher。
- 实现 Buffer Pool。
- 实现 Texture Atlas。
- 实现状态缓存。
- 实现 GPU Timing。

### Phase 5：恢复与一致性

- 实现 Context Lost。
- 实现 Context Restore。
- 实现资源重建。
- 完成 Renderer Contract Tests。
- 完成 Canvas2D 视觉一致性测试。
- 建立性能基准和诊断体系。

## 24. 禁止事项

1. 禁止 WebGL Renderer 直接操作 Scene Graph。
2. 禁止将 WebGL API 暴露到公共领域模型。
3. 禁止将 WebGL Context 存入 Render Graph IR。
4. 禁止跨 Context 共享 WebGL Handle。
5. 禁止忽略 Context Lost。
6. 禁止使用不可恢复的 GPU 资源作为唯一数据来源。
7. 禁止 Material 直接持有 WebGLProgram。
8. 禁止 Shader Compiler 负责领域语义解释。
9. 禁止未经约束的 Draw Call 排序。
10. 禁止透明对象仅按 Material 排序。
11. 禁止无条件创建离屏 Framebuffer。
12. 禁止无约束地分配 GPU Buffer 和 Texture。
13. 禁止每帧执行强制 GPU 同步等待。
14. 禁止把 CPU 命令提交耗时误认为 GPU 执行耗时。
15. 禁止将 WebGL 特有能力扩散到统一 Render Graph IR。
16. 禁止未经测试宣称 WebGL 后端达到性能目标。

## 25. 冻结建议

建议冻结以下架构决策：

1. WebGL2 为默认优先后端。
2. WebGL1 作为能力受限的兼容性后端。
3. WebGL Renderer 实现统一 Renderer Contract。
4. GPU Command IR 仅属于 WebGL 后端。
5. Geometry 必须通过 Tessellator 转换为 GPU 图元。
6. Shader、Material 和 GPU Resource 必须保持职责分离。
7. GPU Resource Manager 负责资源所有权和生命周期。
8. WebGL State Manager 统一管理 GPU 状态。
9. Draw Batching 必须遵守绘制顺序约束。
10. Context Lost 必须具备可验证的恢复或降级路径。
11. Capability 必须由实际运行环境检测。
12. GPU 性能评估必须区分 CPU 提交和 GPU 执行。

**当前规范状态：Proposed。**

完成 WebGL 基础后端、GPU 资源生命周期、Context 恢复和视觉一致性验证后，再调整为 Frozen。

---

## 附录 A：WebGL 执行链

```text
Render Execution Plan
          |
          v
GPU Command Compiler
          |
          v
GPU Command IR
          |
          v
GPU Command Validator
          |
          v
Resource Preparation
          |
          v
Shader / Pipeline Preparation
          |
          v
GPU State Synchronization
          |
          v
GPU Command Executor
          |
          v
WebGL Context
          |
          v
GPU Execution
          |
          v
Render Target
          |
          v
Frame Output
```

## 附录 B：资源依赖关系

```text
Material
   |
   +----> Shader Program
   |
   +----> Texture Resource
   |
   +----> Uniform Binding

Geometry
   |
   +----> Vertex Buffer
   |
   +----> Index Buffer
   |
   +----> Vertex Array

Render Pass
   |
   +----> Framebuffer
   |
   +----> Texture Attachment
   |
   +----> Intermediate Resource
```

资源依赖应由 GPU Resource Manager 维护，不能仅依赖 JavaScript 对象引用关系。

## 附录 C：关键架构决策

**ADR-WGL-001：WebGL2 优先**

优先采用 WebGL2，WebGL1 作为受限兼容路径。

**ADR-WGL-002：Backend-private GPU Command IR**

GPU Command IR 仅属于 WebGL Renderer 内部，不污染通用 Render Graph。

**ADR-WGL-003：Geometry Tessellation**

复杂二维几何必须转换为可绘制 GPU 图元。

**ADR-WGL-004：Explicit GPU Resource Ownership**

所有 GPU Handle 必须具有明确的所有权、版本和生命周期。

**ADR-WGL-005：Centralized GPU State Management**

WebGL 状态必须由统一 State Manager 管理。

**ADR-WGL-006：Context Recovery**

Context 丢失后必须重建 GPU 资源，禁止复用旧 Context 的失效 Handle。

**ADR-WGL-007：Semantic-preserving Batching**

批处理和状态排序不得改变透明度、绘制顺序和合成语义。

