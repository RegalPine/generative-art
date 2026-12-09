# GAQ-04-04：WebGPU Renderer 架构与实现规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-04-04 |
| 规范名称 | WebGPU Renderer 架构与实现规范 |
| 所属系列 | GAQ-04：多 Renderer 治理 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Engineering / Backend Implementation |
| 上游规范 | GAQ-03-06、GAQ-04-01、GAQ-04-03 |
| 关联规范 | GAQ-04-05 至 GAQ-04-10 |

---

## 1. 规范目标

本规范定义 WebGPU Renderer 的架构定位、GPU Device 管理、Shader 编译、Pipeline 创建、Buffer 与 Texture 管理、Render Pass 执行、GPU 资源生命周期、错误恢复、性能优化及测试要求。

WebGPU Renderer 是 Generative Geometric Art Engine 面向现代 GPU 图形执行环境的高级渲染后端。

与 WebGL 相比，WebGPU 提供更明确的资源绑定模型、Pipeline 描述、Command Encoder、Compute Pipeline 和 GPU Buffer 管理机制，适合构建更复杂的渲染流水线和 GPU 计算能力。

本规范的目标是建立一个：

- 与通用 Render Graph 解耦的 WebGPU 后端。
- 与 WebGL、Canvas2D 遵循相同 Renderer Contract 的实现。
- 能够充分利用 WebGPU GPU 执行模型的后端。
- 具备 GPU 资源显式管理和可恢复能力的后端。
- 支持 Render Pass、Compute Pass 和多阶段合成的执行体系。
- 可持续扩展 Geometry、Material、Effect 和 GPU Compute 能力的架构。

本规范定义目标架构，不代表当前代码已经实现 WebGPU 能力。

## 2. WebGPU Renderer 定位

### 2.1 核心定位

WebGPU Renderer 负责将后端无关的 Render Execution Plan 转换为 WebGPU Command Buffer，并通过 GPUQueue 提交执行。

核心职责：

1. GPU Adapter 和 Device 初始化。
2. GPU Capability 检测。
3. Shader Module 管理。
4. Render Pipeline 管理。
5. Compute Pipeline 管理。
6. Buffer 与 Texture 管理。
7. Bind Group 管理。
8. Render Pass 执行。
9. Compute Pass 执行。
10. Render Target 管理。
11. GPU Resource 生命周期管理。
12. GPU 错误捕获与诊断。
13. Device Lost 处理和恢复。

### 2.2 不负责的职责

WebGPU Renderer 不负责：

- Scene Graph 的领域模型管理。
- 六层语义生成。
- Geometry 领域定义。
- Pattern 生成规则。
- Layout 求解。
- Motion 时间计算。
- Color Palette 生成。
- Material 领域定义。
- 通用 Render Graph 定义。
- Runtime 生命周期管理。

这些职责分别由上层领域模型、Semantic Pipeline、Scene、Render Graph 和 Runtime 承担。

### 2.3 架构定位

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
WebGPU Renderer
   |
   +--------------------------+
   |                          |
   v                          v
GPU Command Compiler     GPU Resource Manager
   |                          |
   v                          v
Command Encoder           GPU Resource Registry
   |                          |
   +------------+-------------+
                |
                v
          GPUQueue Submit
                |
                v
             GPU Device
                |
                v
             GPU Output
```

## 3. 设计原则

### 3.1 Backend Isolation

WebGPU API 类型和对象不得泄漏到通用领域模型或公共 Renderer Contract。

### 3.2 Explicit Resource Management

GPUBuffer、GPUTexture、GPURenderPipeline、GPUBindGroup 等资源必须由 WebGPU Resource Manager 管理。

### 3.3 Pipeline-first Architecture

WebGPU 渲染必须以 Pipeline Descriptor 和 Bind Group Layout 为核心建立执行模型。

### 3.4 Command Encoding Separation

Command Compilation、Command Encoding 和 Command Submission 必须具有明确的职责边界。

### 3.5 Semantic Consistency

WebGPU Renderer 必须遵循统一的 Geometry、Color、Material、Transform、Blend 和 Composite 语义。

### 3.6 Asynchronous Initialization

GPU Adapter、Device、Shader Pipeline 的创建必须支持异步执行和失败处理。

### 3.7 Recoverability

GPU Device 丢失后必须能够根据 CPU 侧资源描述和数据重建 GPU 资源。

### 3.8 Capability-driven Execution

所有高级功能必须基于实际 GPU Capability 和 Feature 检测。

### 3.9 Compute Optionality

Compute Pipeline 是 WebGPU 的扩展能力，不应成为基础二维 Renderer 正常工作的前提。

## 4. WebGPU 版本与运行环境

### 4.1 WebGPU 定位

WebGPU 是现代浏览器和支持 WebGPU 的运行环境中的高级 GPU 后端。

不能假设所有浏览器、设备和运行环境都提供 WebGPU。

### 4.2 初始化策略

```ts
interface WebGPUInitializationOptions {
  readonly powerPreference?: GPUPowerPreference;

  readonly requiredFeatures?: readonly GPUFeatureName[];

  readonly optionalFeatures?: readonly GPUFeatureName[];

  readonly requiredLimits?: Record<string, number>;

  readonly fallbackToWebGL?: boolean;
}
```

`requiredFeatures` 必须严格验证。

`optionalFeatures` 应在设备创建前根据 Adapter 实际能力筛选。

### 4.3 运行环境检测

必须通过实际 API 检测：

- `navigator.gpu` 是否可用。
- Adapter 是否成功获取。
- Device 是否成功创建。
- 请求的 Features 是否可用。
- 所需 Limits 是否满足。

不得仅通过 User Agent 判断 WebGPU 支持情况。

### 4.4 兼容性策略

当 WebGPU 不可用时，由 Renderer Selector 选择其他后端。

WebGPU Renderer 不负责自行创建 WebGL Renderer 或 Canvas2D Renderer。

## 5. 模块架构

### 5.1 目标目录结构

```text
src/
  renderer/
    webgpu/
      index.ts

      webgpu-renderer.ts
      webgpu-provider.ts
      webgpu-capabilities.ts
      webgpu-device.ts
      webgpu-adapter.ts

      device/
        device-manager.ts
        device-request.ts
        device-loss-handler.ts
        device-recovery.ts
        device-error-scope.ts

      compiler/
        gpu-command-compiler.ts
        render-plan-compiler.ts
        compute-plan-compiler.ts
        gpu-command.ts
        gpu-command-validator.ts

      pipeline/
        pipeline-manager.ts
        render-pipeline.ts
        compute-pipeline.ts
        pipeline-layout.ts
        pipeline-cache.ts
        pipeline-key.ts

      shader/
        shader-module.ts
        shader-library.ts
        shader-compiler.ts
        shader-cache.ts
        shader-diagnostics.ts
        shader-reflection.ts

      geometry/
        geometry-tessellator.ts
        vertex-layout.ts
        vertex-buffer-builder.ts
        index-buffer-builder.ts
        geometry-upload-manager.ts

      material/
        material-adapter.ts
        material-binding.ts
        uniform-resolver.ts
        bind-group-builder.ts
        texture-binding.ts

      resources/
        gpu-resource-manager.ts
        gpu-resource-registry.ts
        gpu-resource-descriptor.ts
        gpu-buffer-resource.ts
        gpu-texture-resource.ts
        gpu-sampler-resource.ts
        gpu-bind-group-resource.ts
        gpu-render-target-resource.ts

      executor/
        command-encoder.ts
        render-pass-executor.ts
        compute-pass-executor.ts
        command-submitter.ts
        frame-executor.ts

      render-target/
        render-target-manager.ts
        texture-view-manager.ts
        canvas-context-manager.ts
        viewport-manager.ts

      compute/
        compute-manager.ts
        compute-kernel.ts
        compute-dispatch.ts
        compute-resource-binding.ts

      optimization/
        draw-batcher.ts
        instanced-batcher.ts
        buffer-pool.ts
        pipeline-cache.ts
        bind-group-cache.ts
        texture-atlas.ts

      diagnostics/
        webgpu-diagnostics.ts
        gpu-timing.ts
        device-loss-diagnostics.ts
        resource-diagnostics.ts
```

### 5.2 模块职责

| 模块 | 职责 |
|---|---|
| WebGPURenderer | 实现统一 Renderer Contract |
| WebGPUProvider | 提供 WebGPU 后端 |
| Device Manager | 管理 Adapter 和 Device |
| Pipeline Manager | 管理 Render/Compute Pipeline |
| Shader Library | 管理 WGSL Shader |
| GPU Resource Manager | 管理 GPU 资源 |
| Bind Group Builder | 构建资源绑定 |
| Command Encoder | 编码 GPU 命令 |
| Render Pass Executor | 执行渲染 Pass |
| Compute Pass Executor | 执行计算 Pass |
| Command Submitter | 提交 Command Buffer |
| Device Recovery | 处理 Device Lost 与恢复 |
| Diagnostics | 收集性能和错误信息 |

## 6. Device 管理

### 6.1 Device 生命周期

WebGPU Device 是后端的核心资源上下文。

```text
Uninitialized
      |
      v
Requesting Adapter
      |
      v
Adapter Ready
      |
      v
Requesting Device
      |
      v
Device Ready
      |
      +------> Device Lost
      |             |
      |             v
      |        Recovery Pending
      |             |
      |             v
      |        Request New Device
      |
      v
Device Disposed
```

### 6.2 Device Manager

```ts
interface WebGPUDeviceManager {
  initialize(
    options: WebGPUInitializationOptions
  ): Promise<WebGPUDeviceInitializationResult>;

  getDevice(): GPUDevice;

  getAdapterInfo(): Promise<GPUAdapterInfo>;

  getCapabilities(): WebGPUCapabilities;

  waitForIdle(): Promise<void>;

  dispose(): Promise<void>;
}
```

`getDevice()` 只能在 Device Ready 状态下调用。

### 6.3 Device 初始化

初始化过程：

1. 检查 `navigator.gpu`。
2. 请求 GPUAdapter。
3. 检测 Adapter Features。
4. 检测 Adapter Limits。
5. 解析 Required Features。
6. 解析 Optional Features。
7. 构建 Device Descriptor。
8. 请求 GPUDevice。
9. 注册 Device Lost Handler。
10. 注册 Uncaptured Error Handler。
11. 初始化基础 GPU Resource Manager。
12. 初始化 Pipeline Manager。
13. 初始化 Canvas Context。
14. 生成 Capability Report。

### 6.4 Feature 与 Limit

必须区分：

- Features：设备支持的可选功能。
- Limits：设备资源容量和上限。
- Renderer Capability：引擎实际能够使用的能力。

不能将 Adapter 的全部能力直接等同于 Renderer Capability。

### 6.5 Device Lost

必须监听：

```ts
device.lost
```

Device Lost 后，当前 Device 创建的 GPU 资源全部视为不可用。

Renderer 必须进入 Lost 状态，停止继续提交依赖旧 Device 的命令。

## 7. WebGPU Renderer Contract

### 7.1 统一接口实现

```ts
class WebGPURenderer implements Renderer {
  readonly id: string;

  readonly backend = "webgpu" as const;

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

### 7.2 异步执行

WebGPU 的初始化和资源创建过程具有异步特征。

Renderer Contract 的 `execute()` 应支持异步返回。

### 7.3 帧提交语义

必须区分：

1. Command 编译完成。
2. Command Encoding 完成。
3. Command Buffer 提交。
4. GPU 工作完成。
5. 结果可读或可呈现。

`execute()` 返回成功，不应被误解为 GPU 已完成全部物理执行。

## 8. GPU Command IR

### 8.1 定位

GPU Command IR 是 WebGPU 后端内部执行表示。

它不属于通用 Render Graph IR。

### 8.2 Command 类型

```ts
type WebGPUCommandType =
  | "begin-frame"
  | "end-frame"
  | "begin-render-pass"
  | "end-render-pass"
  | "begin-compute-pass"
  | "end-compute-pass"
  | "set-pipeline"
  | "set-bind-group"
  | "set-vertex-buffer"
  | "set-index-buffer"
  | "set-viewport"
  | "set-scissor"
  | "draw"
  | "draw-indexed"
  | "draw-indirect"
  | "dispatch-workgroups"
  | "copy-buffer"
  | "copy-texture"
  | "copy-buffer-to-texture"
  | "copy-texture-to-buffer"
  | "clear";
```

### 8.3 Command 描述

```ts
interface WebGPUCommand {
  readonly id: string;

  readonly type: WebGPUCommandType;

  readonly passId?: string;

  readonly pipelineId?: string;

  readonly resourceIds?: readonly string[];

  readonly arguments?: Readonly<Record<string, unknown>>;

  readonly sourceNodeId?: string;
}
```

### 8.4 Command IR 约束

GPU Command IR：

- 不直接持有 GPUCommandEncoder。
- 不直接持有 GPURenderPassEncoder。
- 不直接持有 GPUBuffer。
- 不直接持有 GPUTexture。
- 不直接持有 GPUDevice。
- 通过 Resource ID 引用 GPU Resource Manager 管理的资源。

## 9. Shader 与 WGSL

### 9.1 Shader 语言

WebGPU Shader 使用 WGSL。

Shader Library 应提供统一的 Shader Module 管理。

### 9.2 Shader Module

```ts
interface WGSLModuleDescriptor {
  readonly moduleId: string;

  readonly source: string;

  readonly entryPoints?: {
    readonly vertex?: string;
    readonly fragment?: string;
    readonly compute?: string;
  };

  readonly version: number;

  readonly defines?: Readonly<Record<string, string | number | boolean>>;
}
```

### 9.3 Shader Module 管理

负责：

- WGSL Source 管理。
- Shader Module 创建。
- Compilation Info 获取。
- Entry Point 验证。
- Shader Version 管理。
- Shader Cache。
- Shader 诊断。

### 9.4 Shader 编译诊断

通过 Shader Module 的 Compilation Info 获取编译信息。

必须保留：

- Module ID。
- Shader Source Version。
- 编译消息类型。
- 行号和列号。
- 错误文本。
- 相关 Pipeline ID。

### 9.5 Shader 与 Material

Shader 不负责 Material 领域语义。

Material Adapter 将 MaterialResult 转换为：

- Shader Variant。
- Bind Group。
- Uniform Buffer。
- Texture Binding。
- Pipeline State。

## 10. Pipeline 架构

### 10.1 Pipeline 分类

基础 Pipeline 分为：

- Render Pipeline。
- Compute Pipeline。

Render Pipeline 用于图形绘制。

Compute Pipeline 用于 GPU 计算。

### 10.2 Render Pipeline

```ts
interface RenderPipelineDescriptor {
  readonly pipelineId: string;

  readonly shaderModuleId: string;

  readonly vertexEntryPoint: string;

  readonly fragmentEntryPoint: string;

  readonly vertexLayout: VertexLayout;

  readonly colorTargets: readonly ColorTargetDescriptor[];

  readonly primitive: PrimitiveStateDescriptor;

  readonly depthStencil?: DepthStencilStateDescriptor;

  readonly multisample?: MultisampleStateDescriptor;

  readonly bindGroupLayouts: readonly string[];
}
```

### 10.3 Pipeline Layout

Pipeline Layout 必须明确描述 Bind Group Layout 的顺序。

Bind Group Layout 的变化应影响 Pipeline Cache Identity。

### 10.4 Pipeline Cache

Pipeline Cache Key 至少包含：

- Shader Module Version。
- Entry Point。
- Vertex Layout。
- Primitive State。
- Color Target Format。
- Blend State。
- Depth/Stencil State。
- Multisample State。
- Bind Group Layout Identity。

### 10.5 Pipeline 创建

Pipeline 创建必须支持：

- 异步创建。
- 创建状态追踪。
- 错误捕获。
- 重复请求合并。
- 失败缓存策略。
- 资源释放。

### 10.6 Pipeline Cache

必须区分：

- Descriptor Cache。
- Pipeline Object Cache。
- Pipeline Creation Task Cache。

不得只以 Shader ID 作为 Pipeline Cache Key。

## 11. Bind Group 与资源绑定

### 11.1 设计目标

WebGPU 使用 Bind Group 组织资源绑定。

引擎必须提供统一的 Bind Group 构建和缓存机制。

### 11.2 Bind Group 分层

建议采用以下资源分组：

| Group | 语义 | 典型资源 |
|---|---|---|
| Group 0 | Frame | View、Projection、Frame Parameters |
| Group 1 | Material | Material Uniform、Texture、Sampler |
| Group 2 | Object | Object Transform、Object Parameters |
| Group 3 | Pass | Effect、Pass-specific Parameters |

分组属于引擎内部约定，不是 WebGPU API 的强制语义。

### 11.3 Bind Group Layout

```ts
interface BindGroupLayoutDescriptor {
  readonly layoutId: string;

  readonly entries: readonly BindGroupEntryDescriptor[];
}
```

### 11.4 Binding 类型

至少支持：

- Uniform Buffer。
- Storage Buffer。
- Read-only Storage Buffer。
- Sampled Texture。
- Storage Texture。
- Sampler。

具体支持情况由 Pipeline 和 Capability 决定。

### 11.5 Bind Group Cache

缓存身份必须包括：

- Layout Identity。
- Resource Identity。
- Resource Version。
- Buffer Binding Offset。
- Buffer Binding Size。
- Texture View Identity。
- Sampler Identity。

资源内容变化但绑定关系不变时，应根据实际变化判断是否需要重新创建 Bind Group。

## 12. Geometry 与 Buffer 管理

### 12.1 Geometry 转换

```text
Geometry Result
      |
      v
Geometry Normalization
      |
      v
Tessellation
      |
      v
Vertex Layout
      |
      v
Vertex Buffer
      |
      v
Index Buffer
      |
      v
GPU Upload
      |
      v
Drawable Geometry
```

### 12.2 Vertex Buffer

```ts
interface VertexBufferDescriptor {
  readonly bufferId: string;

  readonly byteLength: number;

  readonly usage: "static" | "dynamic" | "stream";

  readonly layoutId: string;

  readonly version: number;
}
```

### 12.3 Buffer Usage

根据实际用途组合 WebGPU Buffer Usage：

- VERTEX。
- INDEX。
- UNIFORM。
- STORAGE。
- COPY_SRC。
- COPY_DST。
- INDIRECT。
- MAP_READ。
- MAP_WRITE。

不得无条件为所有 Buffer 添加所有 Usage。

### 12.4 Buffer 对齐

必须遵守 WebGPU Buffer Binding、Copy 和 Mapping 的对齐要求。

Uniform Buffer 的数据布局应明确字段偏移和填充规则。

不得将 TypeScript 对象内存布局直接假定为 WGSL 数据布局。

### 12.5 Buffer Pool

Buffer Pool 应按照：

- 容量。
- Usage。
- 生命周期。
- 更新频率。
- Binding 类型。

进行分类。

Buffer 扩容或重新分配时，必须更新资源版本并使相关绑定失效。

### 12.6 Geometry Instancing

对于重复几何，可采用：

- Instance Vertex Buffer。
- Instance Storage Buffer。
- Instanced Draw。

具体选择应考虑数据大小、更新频率和设备能力。

## 13. Texture 与 Sampler

### 13.1 Texture 管理

必须支持：

- Texture 创建。
- Texture Upload。
- Texture Update。
- Texture View。
- Texture Copy。
- Texture 销毁。
- Texture 恢复。

### 13.2 Texture 描述

```ts
interface WebGPUTextureDescriptor {
  readonly textureId: string;

  readonly width: number;

  readonly height: number;

  readonly format: GPUTextureFormat;

  readonly usage: number;

  readonly dimension?: GPUTextureDimension;

  readonly mipLevelCount?: number;

  readonly sampleCount?: number;
}
```

### 13.3 Texture Usage

根据实际用途声明：

- TEXTURE_BINDING。
- STORAGE_BINDING。
- RENDER_ATTACHMENT。
- COPY_SRC。
- COPY_DST。

### 13.4 Texture View

Texture View 应明确：

- Format。
- Dimension。
- Base Mip Level。
- Mip Level Count。
- Base Array Layer。
- Array Layer Count。

### 13.5 Sampler

```ts
interface WebGPUSamplerDescriptor {
  readonly samplerId: string;

  readonly addressModeU: GPUAddressMode;

  readonly addressModeV: GPUAddressMode;

  readonly magFilter: GPUFilterMode;

  readonly minFilter: GPUFilterMode;

  readonly mipmapFilter: GPUMipmapFilterMode;

  readonly maxAnisotropy?: number;
}
```

### 13.6 Texture 格式

Texture Format 必须根据：

- 用途。
- 设备支持。
- 采样方式。
- 渲染目标要求。
- 内存成本。

进行选择。

不得默认所有格式都可以同时作为 Sampled Texture、Storage Texture 和 Render Attachment 使用。

### 13.7 色彩管理

必须明确：

- 输入色彩空间。
- Texture Format。
- Shader 中的颜色处理空间。
- 输出色彩空间。
- Alpha 表示方式。

颜色转换规则必须与 GAQ-02-05 保持一致。

### 13.8 外部图像资源

上传 HTMLImageElement、ImageBitmap、VideoFrame 等外部资源时，必须处理：

- 资源可用性。
- 跨域和安全限制。
- 资源尺寸。
- 上传格式。
- Alpha 语义。
- 资源生命周期。

## 14. Render Target 与 Render Pass

### 14.1 Render Target

WebGPU Renderer 应支持：

- Canvas Surface。
- Texture-backed Render Target。
- Intermediate Render Target。
- Multi-pass Render Target。

### 14.2 Canvas Context

WebGPU Canvas Context 由 Renderer 管理。

Renderer 必须负责：

- Canvas Context 获取。
- Surface Format 选择。
- Context Configuration。
- Resize。
- Current Texture 获取。
- Present 流程。

### 14.3 Surface Format

优先根据 WebGPU 推荐的 Canvas Format 选择，并结合颜色管理策略确定最终输出格式。

不能将 Canvas Surface Format 和内部中间 Texture Format 混为一谈。

### 14.4 Render Pass

```ts
interface RenderPassDescriptor {
  readonly passId: string;

  readonly colorAttachments: readonly ColorAttachmentDescriptor[];

  readonly depthStencilAttachment?: DepthStencilAttachmentDescriptor;

  readonly timestampWrites?: TimestampWritesDescriptor;
}
```

### 14.5 Pass 生命周期

```text
Create Command Encoder
        |
        v
Begin Render Pass
        |
        v
Set Pipeline
        |
        v
Set Bind Groups
        |
        v
Set Vertex/Index Buffers
        |
        v
Draw Commands
        |
        v
End Render Pass
        |
        v
Finish Command Encoder
        |
        v
Submit Command Buffer
```

### 14.6 Attachment Load/Store

每个 Attachment 必须明确：

- Load Operation。
- Store Operation。
- Clear Value。
- Resolve Target（需要时）。

### 14.7 Render Pass 合并

只有当 Pass 依赖、Attachment 生命周期和执行语义允许时，才可合并或重组 Pass。

不得为减少 Pass 数量破坏 Render Graph 的依赖关系。

## 15. Compute Pipeline

### 15.1 定位

Compute Pipeline 是 WebGPU Renderer 的扩展执行能力。

基础二维绘制不依赖 Compute Pipeline。

### 15.2 适用场景

- 大规模点集变换。
- 粒子模拟。
- 批量几何数据生成。
- 大规模属性计算。
- GPU 端数据转换。
- 部分图像处理。
- 适合并行执行的 Pattern 辅助计算。

### 15.3 Compute Kernel

```ts
interface ComputeKernelDescriptor {
  readonly kernelId: string;

  readonly shaderModuleId: string;

  readonly entryPoint: string;

  readonly bindGroupLayouts: readonly string[];

  readonly workgroupSize: readonly [number, number, number];
}
```

### 15.4 Dispatch

```ts
interface ComputeDispatch {
  readonly kernelId: string;

  readonly workgroups: readonly [number, number, number];

  readonly bindings: readonly GPUResourceBinding[];
}
```

### 15.5 Compute 资源约束

必须验证：

- Buffer Usage。
- Binding 类型。
- Storage 容量。
- Workgroup Size。
- Dispatch 数量。
- 读写冲突。
- Pass 依赖。

### 15.6 Compute 与 Render

Compute 输出可以作为后续 Render Pass 的输入。

必须通过 Render Graph 或明确的执行计划描述依赖关系。

不得绕过资源依赖管理直接在业务代码中提交 Compute Command。

### 15.7 CPU 回退

当 Compute 不可用时，必须明确：

- CPU 计算回退。
- 简化计算。
- 禁用非关键效果。

不能假定所有 Compute Kernel 都存在自动等价的 CPU 实现。

## 16. GPU Command Encoding 与执行

### 16.1 编码与提交分离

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
Resource Preparation
          |
          v
Pipeline Preparation
          |
          v
GPU Command Encoder
          |
          v
Command Buffer
          |
          v
GPUQueue Submit
          |
          v
GPU Execution
```

### 16.2 Command Encoder

Command Encoder 负责：

- 创建 Render Pass。
- 创建 Compute Pass。
- 资源复制。
- Pass 之间的执行组织。
- 生成 Command Buffer。

### 16.3 Command Submission

Command Submitter 负责：

- Command Buffer 提交。
- 提交顺序管理。
- 帧级追踪。
- GPU 工作完成跟踪。
- 错误捕获。

### 16.4 提交策略

默认以帧为单位组织 Command Buffer。

对于存在明确依赖的多个 Pass，可以在同一 Command Encoder 中编码。

### 16.5 GPU 工作完成

可通过 `GPUQueue.onSubmittedWorkDone()` 在确有需要时跟踪已提交工作完成。

不得将其作为每帧强制等待机制。

### 16.6 取消语义

GPU 命令一旦提交，不应假定可以像普通 JavaScript Promise 一样撤销。

取消必须区分：

- 编译前取消。
- 编码前取消。
- 编码中止。
- 已提交任务。
- 结果失效但 GPU 任务仍继续执行。

## 17. GPU Resource Manager

### 17.1 管理范围

GPU Resource Manager 管理：

- GPUBuffer。
- GPUTexture。
- GPUTextureView。
- GPUSampler。
- GPUBindGroup。
- GPUBindGroupLayout。
- GPUPipelineLayout。
- GPURenderPipeline。
- GPUComputePipeline。

### 17.2 资源描述

```ts
interface WebGPUResourceDescriptor {
  readonly resourceId: string;

  readonly kind: WebGPUResourceKind;

  readonly version: number;

  readonly sizeBytes?: number;

  readonly contentHash?: string;

  readonly recoverable: boolean;
}

type WebGPUResourceKind =
  | "buffer"
  | "texture"
  | "texture-view"
  | "sampler"
  | "bind-group"
  | "bind-group-layout"
  | "pipeline-layout"
  | "render-pipeline"
  | "compute-pipeline";
```

### 17.3 资源状态

```ts
type WebGPUResourceStatus =
  | "pending"
  | "ready"
  | "invalid"
  | "lost"
  | "disposed";
```

### 17.4 资源所有权

每个资源必须具有：

- Resource ID。
- Owner。
- Descriptor。
- Version。
- Status。
- Dependencies。
- Recovery Strategy。

### 17.5 资源释放

必须根据资源依赖顺序释放。

释放资源时需要检查：

- 是否仍有有效引用。
- 是否正在被提交的命令使用。
- 是否属于共享资源。
- 是否属于当前 Renderer。
- 是否需要延迟回收。

### 17.6 销毁与回收

GPUBuffer 和 GPUTexture 等资源应显式调用对应的 `destroy()` 方法释放底层资源。

Bind Group、Pipeline 等对象虽然没有统一的 destroy 接口，仍应从 Resource Manager 的缓存和注册表中移除引用。

### 17.7 资源预算

必须支持资源统计和内存预算。

预算至少覆盖：

- Buffer Bytes。
- Texture Bytes。
- Render Target Bytes。
- Cached Pipeline Count。
- Cached Bind Group Count。
- Temporary Resource Count。

## 18. Device Lost 与恢复

### 18.1 Device Lost

WebGPU Device Lost 后，原 Device 及其相关 GPU 资源不能继续使用。

### 18.2 Device Lost 处理

1. 停止新 Command Encoding。
2. 停止向旧 Device 提交命令。
3. 标记所有 GPU 资源失效。
4. 取消尚未提交的任务。
5. 标记已提交任务结果不可继续用于当前帧。
6. 保留 CPU 侧资源描述。
7. 通知 Runtime。
8. 进入恢复或降级流程。

### 18.3 Device 恢复

恢复过程：

```text
Device Lost
     |
     v
Renderer Suspended
     |
     v
Request New Adapter
     |
     v
Request New Device
     |
     v
Rebuild Capabilities
     |
     v
Rebuild Shader Modules
     |
     v
Rebuild Pipelines
     |
     v
Rebuild Buffers
     |
     v
Rebuild Textures
     |
     v
Rebuild Bind Groups
     |
     v
Reconfigure Canvas
     |
     v
Full Re-render
```

### 18.4 恢复策略

恢复必须重新执行 Capability 检测。

新 Device 可能不具备原 Device 的全部能力。

### 18.5 恢复失败

恢复失败时，由 Renderer Manager 决定：

- 重试初始化。
- 降级功能。
- 切换 WebGL。
- 切换 Canvas2D。
- 终止当前 Renderer。

### 18.6 不可恢复资源

如果资源没有 CPU 侧数据或重建描述，必须标记为不可恢复。

不得假定 Device Lost 后资源仍然存在。

## 19. GPU 性能优化

### 19.1 优化目标

- 减少 Draw Call。
- 减少 Pipeline 创建。
- 减少 Bind Group 创建。
- 减少 Buffer Upload。
- 减少 Texture Upload。
- 降低 Command Encoding 开销。
- 减少 GPU 内存占用。
- 提高 Compute 吞吐量。
- 降低 CPU/GPU 同步。

### 19.2 Pipeline Cache

Pipeline 创建成本较高，应通过稳定 Pipeline Key 复用 Pipeline。

### 19.3 Bind Group Cache

根据 Layout 和资源绑定身份复用 Bind Group。

### 19.4 Buffer Reuse

对于频繁变化的数据，采用 Buffer Pool 和容量复用机制。

### 19.5 Dynamic Data

对于动态几何数据，应避免每帧创建新的 GPUBuffer。

优先考虑：

- 复用 Buffer。
- 局部写入。
- 合理分配容量。
- 批量上传。

### 19.6 Instanced Rendering

重复图形应优先评估实例化绘制。

### 19.7 Indirect Drawing

对于适合 GPU 生成绘制参数的场景，可以使用 Indirect Buffer。

但必须考虑设备 Feature 和 Limits。

### 19.8 Compute Optimization

Compute Kernel 应：

- 减少无效数据读取。
- 避免不必要的全局内存写入。
- 控制 Workgroup Size。
- 减少 CPU/GPU 数据往返。
- 避免过度细分小任务。

### 19.9 Readback 限制

GPU Buffer Mapping 和数据 Readback 可能引入等待。

不得将 Readback 用作普通渲染循环中的常规数据传输方式。

### 19.10 自适应质量

允许根据实际设备能力和运行表现调整：

- 几何细分。
- Effect 分辨率。
- 离屏 Render Target 尺寸。
- 粒子细节。
- 可选 Compute 效果。

调整必须保留领域语义结果。

## 20. Worker 与 OffscreenCanvas

### 20.1 Worker 定位

WebGPU 可以在满足环境条件时与 Worker 配合。

但 Worker 并不是 WebGPU Renderer 的强制运行环境。

### 20.2 Worker 职责

可以将以下工作转移到 Worker：

- Geometry 数据准备。
- Tessellation。
- GPU Command IR 编译。
- CPU 侧数据处理。
- Compute 任务规划。

### 20.3 OffscreenCanvas

当运行环境支持将 OffscreenCanvas 与 WebGPU Canvas Context 配合使用时，可以采用 Worker 渲染架构。

必须通过运行时特性检测确认能力。

### 20.4 线程边界

必须明确：

- Renderer 所属线程。
- Device 所属执行环境。
- Canvas 所属环境。
- 数据传输方式。
- 资源所有权。
- 错误传播路径。

### 20.5 Worker 降级

Worker 不可用时，Renderer 应允许在当前执行环境运行。

不能将 Worker 支持作为 WebGPU 基础功能的前置条件。

## 21. Capability 管理

### 21.1 Capability 范围

至少检测：

- WebGPU Availability。
- Adapter Availability。
- Device Creation。
- Features。
- Limits。
- Texture Formats。
- Storage Buffer。
- Storage Texture。
- Compute Pipeline。
- Timestamp Query。
- Indirect Drawing。
- Render Attachment。
- Texture Binding。
- Buffer Mapping。
- Multisampling。

### 21.2 能力模型

```ts
interface WebGPUCapabilities {
  readonly available: boolean;

  readonly features: readonly string[];

  readonly limits: Readonly<Record<string, number>>;

  readonly render: {
    readonly instancing: boolean;
    readonly indirect: boolean;
    readonly multisampling: boolean;
    readonly storageTexture: boolean;
  };

  readonly compute: {
    readonly supported: boolean;
    readonly maxWorkgroupsPerDimension: number;
  };

  readonly diagnostics: {
    readonly timestampQuery: boolean;
  };
}
```

### 21.3 Capability 等级

统一采用：

- Native。
- Emulated。
- Partial。
- Unsupported。

### 21.4 动态能力变化

Device 恢复后必须重新检测 Capability。

不得继续使用旧 Device 的 Capability 快照。

## 22. 错误处理与诊断

### 22.1 错误类型

```ts
type WebGPUErrorCategory =
  | "adapter-unavailable"
  | "device-creation-failed"
  | "device-lost"
  | "shader-compilation-failed"
  | "pipeline-creation-failed"
  | "resource-creation-failed"
  | "resource-validation-failed"
  | "command-encoding-failed"
  | "command-submission-failed"
  | "out-of-memory"
  | "unsupported-feature"
  | "canvas-configuration-failed"
  | "recovery-failed";
```

### 22.2 Error Scope

必须使用 WebGPU Error Scope 捕获可归属的 GPU Validation Error 和 Out Of Memory Error。

同时监听 `uncapturederror`，处理未被预期 Error Scope 捕获的错误。

### 22.3 错误信息

至少包含：

- Error Category。
- Renderer ID。
- Device Generation。
- Frame ID。
- Pass ID。
- Pipeline ID。
- Resource ID。
- 原始错误信息。
- Recovery Recommendation。

### 22.4 诊断指标

| 指标 | 说明 |
|---|---|
| Adapter Request Duration | Adapter 请求耗时 |
| Device Creation Duration | Device 创建耗时 |
| Shader Compilation Duration | Shader 编译耗时 |
| Pipeline Creation Duration | Pipeline 创建耗时 |
| Command Encoding Duration | 命令编码耗时 |
| Queue Submission Duration | 提交耗时 |
| GPU Completion Duration | GPU 完成耗时 |
| Draw Call Count | 绘制调用数 |
| Render Pass Count | Render Pass 数量 |
| Compute Pass Count | Compute Pass 数量 |
| Buffer Upload Bytes | Buffer 上传字节数 |
| Texture Upload Bytes | Texture 上传字节数 |
| Bind Group Creation Count | Bind Group 创建次数 |
| Pipeline Switch Count | Pipeline 切换次数 |
| Device Lost Count | Device 丢失次数 |

### 22.5 GPU Timing

如果设备支持 Timestamp Query，可采用异步计时。

必须处理：

- Feature 检测。
- Query Set 创建。
- Query Resolve。
- Buffer Readback。
- 结果延迟。
- 资源回收。

不得假设所有 WebGPU 环境均支持 Timestamp Query。

## 23. 测试规范

### 23.1 Device 测试

覆盖：

- Adapter 获取成功。
- Adapter 获取失败。
- Device 创建成功。
- Device 创建失败。
- Feature 不满足。
- Limit 不满足。
- Device Lost。
- Device 恢复。

### 23.2 Shader 测试

覆盖：

- WGSL 编译成功。
- WGSL 编译失败。
- Entry Point 不存在。
- Bind Group Layout 不匹配。
- Shader Cache。
- Pipeline 创建失败。

### 23.3 Resource 测试

覆盖：

- Buffer 创建。
- Buffer 更新。
- Buffer Mapping。
- Texture 上传。
- Texture View。
- Sampler。
- Bind Group。
- Render Target。
- Resource Pool。
- Resource Destroy。
- Device Lost 后重建。

### 23.4 Render Pass 测试

覆盖：

- 基础 Render Pass。
- 多 Attachment。
- Clear。
- Load/Store。
- Texture-backed Render Target。
- 多阶段合成。
- Blend。
- Clip。
- Mask。
- Effect。

### 23.5 Compute 测试

覆盖：

- Compute Pipeline 创建。
- Dispatch。
- Storage Buffer。
- Storage Texture。
- Compute 到 Render 数据传递。
- CPU 回退。
- 不支持能力处理。

### 23.6 视觉一致性

与 Canvas2D 和 WebGL 建立统一参考场景。

必须覆盖：

- Geometry。
- Transform。
- Pattern。
- Layout。
- Motion。
- Color。
- Material。
- Blend。
- Clip。
- Mask。
- Effect。
- Alpha。
- Composite。

### 23.7 性能测试

建立以下测试：

- 大量简单图形。
- 大量复杂路径。
- 大规模 Pattern。
- 高频动画。
- 多层 Effect。
- 大量 Texture。
- 大量 Draw Call。
- 大型 Buffer 更新。
- Compute 密集任务。
- 多 Render Pass 场景。

性能结果必须记录：

- GPU 型号（可获取时）。
- 浏览器版本。
- 操作系统。
- WebGPU Feature。
- Canvas 尺寸。
- DPR。
- 场景规模。
- 测试轮数。
- 统计方法。

## 24. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WGPU-001 | 实现统一 Renderer Contract | P0 |
| WGPU-002 | 支持 WebGPU Provider | P0 |
| WGPU-003 | 支持 Adapter 初始化 | P0 |
| WGPU-004 | 支持 Device 初始化 | P0 |
| WGPU-005 | 支持 Feature 和 Limit 检测 | P0 |
| WGPU-006 | 支持 GPU Command IR | P0 |
| WGPU-007 | 支持 WGSL Shader Library | P0 |
| WGPU-008 | 支持 Shader 编译诊断 | P0 |
| WGPU-009 | 支持 Render Pipeline | P0 |
| WGPU-010 | 支持 Pipeline Cache | P1 |
| WGPU-011 | 支持 Bind Group 管理 | P0 |
| WGPU-012 | 支持 Vertex/Index Buffer | P0 |
| WGPU-013 | 支持 Texture 和 Sampler | P0 |
| WGPU-014 | 支持 GPU Resource Manager | P0 |
| WGPU-015 | 支持资源所有权与显式释放 | P0 |
| WGPU-016 | 支持 Canvas Surface 输出 | P0 |
| WGPU-017 | 支持 Render Pass | P0 |
| WGPU-018 | 支持离屏 Render Target | P1 |
| WGPU-019 | 支持基础 Blend 和 Composite | P0 |
| WGPU-020 | 支持 Device Lost 处理 | P0 |
| WGPU-021 | 支持 Device 恢复 | P0 |
| WGPU-022 | 支持 Capability 声明 | P0 |
| WGPU-023 | 支持结构化 GPU 错误诊断 | P0 |
| WGPU-024 | 通过 Renderer Contract Tests | P0 |
| WGPU-025 | 通过基础视觉回归 | P0 |
| WGPU-026 | 建立 GPU 性能基准 | P1 |
| WGPU-027 | 支持 Compute Pipeline | P2 |
| WGPU-028 | 支持 Worker/OffscreenCanvas 集成 | P2 |

## 25. 分阶段实施计划

### Phase 1：WebGPU 基础设施

- 实现 WebGPU Provider。
- 实现 Adapter Manager。
- 实现 Device Manager。
- 实现 Capability Detection。
- 实现 Device Lost Handler。
- 实现 GPU Resource Manager。

### Phase 2：Shader 与 Pipeline

- 实现 WGSL Shader Library。
- 实现 Shader Compiler。
- 实现 Render Pipeline Manager。
- 实现 Pipeline Cache。
- 实现 Bind Group Layout。
- 实现 Bind Group Cache。

### Phase 3：Geometry 与基础渲染

- 实现 Geometry Tessellator。
- 实现 Vertex Buffer Builder。
- 实现 Index Buffer Builder。
- 实现 Texture Manager。
- 实现 Render Pass Executor。
- 实现 Canvas Surface 输出。

### Phase 4：高级渲染能力

- 实现 Offscreen Render Target。
- 实现多阶段合成。
- 实现 Blend、Clip、Mask。
- 实现 Instanced Rendering。
- 实现 Buffer Pool。
- 实现高级 Material Pipeline。

### Phase 5：Compute 与性能

- 实现 Compute Pipeline。
- 实现 Compute Dispatch。
- 实现 GPU 数据处理。
- 实现异步 GPU Timing。
- 实现 Worker 集成。
- 完成性能优化。

### Phase 6：质量与恢复

- 完成 Device Lost 测试。
- 完成 Device Recovery。
- 完成 Renderer Contract Tests。
- 完成跨 Renderer 视觉回归。
- 完成性能基准。
- 完成文档和示例。

## 26. 禁止事项

1. 禁止将 WebGPU API 对象暴露到通用领域模型。
2. 禁止在业务代码中直接创建和管理 GPUDevice。
3. 禁止在业务代码中直接提交 GPUCommandBuffer。
4. 禁止将 GPU Resource Handle 存入通用 Render Graph。
5. 禁止混淆 Adapter Capability 和 Renderer Capability。
6. 禁止无约束创建 Pipeline。
7. 禁止无约束创建 Bind Group。
8. 禁止忽略 Buffer Usage 和对齐要求。
9. 禁止忽略 Texture Usage 和格式限制。
10. 禁止将 CPU 对象布局直接当作 WGSL Buffer Layout。
11. 禁止默认所有 Texture Format 都支持所有用途。
12. 禁止在普通渲染循环中强制等待 GPU 完成。
13. 禁止依赖 GPU Readback 实现常规数据传递。
14. 禁止将 Compute Pipeline 作为基础二维渲染的强制依赖。
15. 禁止忽略 Device Lost。
16. 禁止在 Device Lost 后继续使用旧 GPU 资源。
17. 禁止未经能力检测使用高级 Feature。
18. 禁止未经语义验证改变透明对象绘制顺序。
19. 禁止将 WebGPU 私有优化扩散到通用 Render Graph。
20. 禁止未经实际测试宣称性能指标达标。

## 27. 冻结建议

建议冻结以下架构决策：

1. WebGPU 作为独立 Renderer Backend。
2. WebGPU Renderer 实现统一 Renderer Contract。
3. Adapter 和 Device 由 WebGPU Device Manager 管理。
4. WGSL 作为 WebGPU Shader 语言。
5. Render Pipeline 与 Compute Pipeline 分离管理。
6. Bind Group 作为 GPU 资源绑定的基础抽象。
7. GPU Command IR 仅属于 WebGPU 后端。
8. GPU Resource Manager 统一管理 GPU 资源所有权和生命周期。
9. Command Encoding 与 Submission 分离。
10. Compute Pipeline 作为可选高级能力。
11. Device Lost 后必须重新创建 Device 和 GPU 资源。
12. 所有 Feature 和 Limit 必须经过运行时检测。
13. WebGPU 后端不得改变统一领域语义。
14. GPU 性能测试必须区分 CPU 编码、Queue 提交和 GPU 完成时间。

**当前规范状态：Proposed。**

完成基础 WebGPU 渲染、资源管理、Device Lost 恢复和跨 Renderer 视觉一致性验证后，再考虑冻结。

---

## 附录 A：WebGPU 完整执行链

```text
Scene Snapshot
      |
      v
Render Graph Compiler
      |
      v
Render Execution Plan
      |
      v
WebGPU Command Compiler
      |
      v
GPU Command IR
      |
      v
Resource Preparation
      |
      v
Shader / Pipeline Preparation
      |
      v
Bind Group Preparation
      |
      v
Command Encoder
      |
      +-----------------------+
      |                       |
      v                       v
Render Pass              Compute Pass
      |                       |
      v                       v
Draw Commands            Dispatch Commands
      |                       |
      +-----------+-----------+
                  |
                  v
             Command Buffer
                  |
                  v
              GPUQueue
                  |
                  v
              GPU Device
                  |
                  v
              GPU Output
```

## 附录 B：WebGPU 资源关系

```text
GPUDevice
   |
   +----> GPUBuffer
   |
   +----> GPUTexture
   |          |
   |          +----> GPUTextureView
   |
   +----> GPUSampler
   |
   +----> GPUBindGroupLayout
   |          |
   |          +----> GPUBindGroup
   |
   +----> GPUPipelineLayout
   |          |
   |          +----> GPURenderPipeline
   |          |
   |          +----> GPUComputePipeline
   |
   +----> GPUCommandEncoder
              |
              +----> GPURenderPassEncoder
              |
              +----> GPUComputePassEncoder
              |
              +----> GPUCommandBuffer
```

## 附录 C：关键架构决策

**ADR-WGPU-001：WebGPU 独立后端**

WebGPU 不作为 WebGL 的内部升级实现，而是独立 Renderer Backend。

**ADR-WGPU-002：Device Centralization**

GPUAdapter 和 GPUDevice 由 Device Manager 统一管理。

**ADR-WGPU-003：WGSL Shader Architecture**

所有 WebGPU Shader 通过统一 Shader Library 管理。

**ADR-WGPU-004：Pipeline-first Rendering**

Render Pipeline 和 Compute Pipeline 采用独立生命周期与缓存管理。

**ADR-WGPU-005：Bind Group Resource Model**

使用 Bind Group 统一管理 GPU 资源绑定。

**ADR-WGPU-006：Explicit Command Submission**

Command Encoding 与 GPUQueue Submission 分离。

**ADR-WGPU-007：Recoverable GPU Resources**

GPU 资源必须具备明确的重建数据来源和恢复策略。

**ADR-WGPU-008：Optional Compute**

Compute 是可选的高级执行能力，不是基础二维渲染的前置条件。

**ADR-WGPU-009：Capability-driven Execution**

所有高级能力必须根据当前 Device 的 Features 和 Limits 决定。

