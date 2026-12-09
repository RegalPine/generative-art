# GAQ-06-04：GPU 性能优化与渲染效率治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-06-04 |
| 规范名称 | GPU 性能优化与渲染效率治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 所属系列 | GAQ-06 性能与资源管理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-02 系列、GAQ-03 系列、GAQ-04 系列、GAQ-05 系列、GAQ-06-01、GAQ-06-02、GAQ-06-03 |

---

## 1. 概述

### 1.1 建设背景

Generative Geometric Art Engine 支持 Canvas2D、WebGL 和 WebGPU 等渲染后端。

不同后端具有不同的执行机制：

- Canvas2D 以浏览器管理的绘制命令和内部状态为基础。
- WebGL 通过 OpenGL ES 风格的图形 API 提交绘制命令。
- WebGPU 通过显式资源、Pipeline、BindGroup 和 Command Buffer 组织 GPU 工作。

虽然这些后端的底层执行模型不同，但它们都受到相似的性能因素影响：

- 几何数据规模。
- 绘制指令数量。
- 状态切换频率。
- Shader 复杂度。
- Buffer 和 Texture 数据规模。
- Render Pass 数量。
- Framebuffer 切换。
- GPU 内存带宽。
- CPU/GPU 同步。
- 资源上传和销毁。
- Overdraw 与像素填充成本。

因此，需要建立统一的 GPU 性能治理体系，同时允许不同 Renderer 根据后端能力采用差异化优化策略。

### 1.2 建设目标

1. 建立 GPU 计算和渲染成本模型。
2. 规范 Draw Call 和状态切换优化。
3. 建立跨后端 Batching 治理。
4. 规范 Shader 与 Pipeline 优化。
5. 优化 Geometry、Buffer 和 Texture 数据组织。
6. 建立 Render Pass 与 Framebuffer 优化策略。
7. 降低 Overdraw 和不必要的像素计算。
8. 规范 GPU 资源上传与同步。
9. 建立 WebGL/WebGPU 差异化能力适配。
10. 保持不同 Renderer 的视觉语义一致性。

### 1.3 非目标

本规范不负责：

- GPU Profiling 基础数据模型，归属 GAQ-06-02。
- CPU 算法优化，归属 GAQ-06-03。
- GPU 资源完整生命周期治理，归属 GAQ-06-05。
- Adaptive Quality 的完整决策算法，归属 GAQ-06-06。
- 完整性能基准测试治理，归属 GAQ-06-07。
- 将所有 Canvas2D 绘制操作强制转换为 GPU Shader。
- 要求 WebGL 和 WebGPU 使用完全相同的底层实现。
- 在缺少平台能力时模拟不存在的 GPU 特性。

---

## 2. GPU 性能治理原则

### 2.1 统一语义，差异执行

所有 Renderer 必须遵循相同的上层语义契约，但允许采用不同的 GPU 数据结构、Shader、资源组织和执行策略。

### 2.2 减少无效 GPU 工作

优先减少：

- 不必要的 Draw Call。
- 重复状态设置。
- 重复资源上传。
- 不必要的 Render Pass。
- 无效像素计算。
- 重复 Shader 编译。
- 不必要的 GPU Readback。
- 不必要的 CPU/GPU 同步。

### 2.3 GPU 异步执行

GPU 命令提交与 GPU 实际完成必须分离。

CPU 不得在每帧主动等待 GPU 完成，除非某项明确的导出、读取或同步操作确实需要该结果。

### 2.4 资源复用

优先复用稳定的：

- Shader Module。
- Pipeline。
- Buffer。
- Texture。
- Sampler。
- BindGroup。
- Framebuffer。
- Render Target。

资源复用必须遵循 GAQ-04-07 和 GAQ-06-05 的生命周期与回收规则。

### 2.5 优化可验证

任何 GPU 优化必须同时验证：

- GPU 执行时间。
- CPU 命令构建时间。
- 命令提交时间。
- 内存和带宽成本。
- 最终视觉结果。
- 跨后端一致性。

不能仅以 Draw Call 数量减少认定整体性能一定提升。

---

## 3. GPU 成本模型

### 3.1 成本分类

| 成本 | 说明 |
|---|---|
| Command Cost | GPU 命令构建和提交成本 |
| Draw Cost | 绘制调用和实例执行成本 |
| Vertex Cost | 顶点处理成本 |
| Fragment Cost | 片元处理成本 |
| Shader Cost | Shader 计算复杂度 |
| Texture Cost | 纹理采样与访问成本 |
| Memory Bandwidth Cost | GPU 数据读写带宽成本 |
| Render Target Cost | 渲染目标切换和存储成本 |
| Pass Cost | Render Pass 执行成本 |
| Upload Cost | CPU 到 GPU 的数据上传成本 |
| Synchronization Cost | CPU/GPU 同步成本 |
| Readback Cost | GPU 到 CPU 的数据读取成本 |

### 3.2 GPU 时间模型

GPU 执行成本可抽象为：

\[
T_{gpu} =
T_{vertex} +
T_{fragment} +
T_{memory} +
T_{pass} +
T_{dependency}
\]

该模型用于概念分析，不表示实际 GPU 各阶段一定完全串行。

### 3.3 CPU 与 GPU 时间分离

必须独立记录：

| 指标 | 含义 |
|---|---|
| CPU Encode Duration | CPU 构建命令耗时 |
| CPU Submit Duration | CPU 提交命令耗时 |
| GPU Execution Duration | GPU 执行耗时 |
| GPU Queue Delay | GPU 工作排队或等待时间，可用时 |
| GPU Completion Time | GPU 工作完成时间 |
| Presentation Time | 最终呈现时间，可观测时 |

不能使用 CPU 提交耗时推断 GPU 执行耗时。

### 3.4 性能瓶颈分类

- CPU-bound：CPU 命令构建、调度或数据准备成为主要瓶颈。
- GPU-bound：GPU 执行成为主要瓶颈。
- Memory-bound：数据访问和带宽成为主要瓶颈。
- Fill-rate-bound：像素填充和片元处理成为主要瓶颈。
- Synchronization-bound：同步等待成为主要瓶颈。
- Upload-bound：资源上传成为主要瓶颈。

实际环境中可能同时存在多个瓶颈。

---

## 4. Renderer GPU 性能指标

### 4.1 基础指标

建议使用以下指标：

| 指标 | 单位 | 说明 |
|---|---|---|
| `gaq.gpu.draw.calls` | count | 绘制调用数量 |
| `gaq.gpu.draw.instances` | count | 绘制实例数量 |
| `gaq.gpu.vertices` | count | 顶点数量 |
| `gaq.gpu.indices` | count | 索引数量 |
| `gaq.gpu.triangles` | count | 三角形数量 |
| `gaq.gpu.render.passes` | count | Render Pass 数量 |
| `gaq.gpu.state.changes` | count | GPU 状态变化次数 |
| `gaq.gpu.shader.switches` | count | Shader/Pipeline 切换次数 |
| `gaq.gpu.texture.binds` | count | Texture 绑定次数 |
| `gaq.gpu.buffer.upload.bytes` | bytes | Buffer 上传数据量 |
| `gaq.gpu.texture.upload.bytes` | bytes | Texture 上传数据量 |
| `gaq.gpu.frame.duration` | ms | 可测量时的 GPU 帧执行时间 |
| `gaq.gpu.readback.bytes` | bytes | GPU Readback 数据量 |

### 4.2 指标质量

所有指标遵循 GAQ-06-02 的数据质量规则。

例如：

- Draw Call 数量：应用可直接统计时为 measured。
- 顶点数量：由实际提交数据统计时为 measured。
- GPU 执行时间：通过有效 GPU Timing Query 获得时为 measured。
- GPU 内存占用：若根据资源描述推算，则为 estimated。
- GPU 内部缓存和驱动开销：无法获取时为 unknown。

### 4.3 指标维度

允许使用：

- rendererType。
- passType。
- resourceType。
- pipelineType。
- materialType。
- executionMode。

高基数对象 ID 应保留在 Trace 中，不得直接作为全局 Metric 标签。

---

## 5. Draw Call 治理

### 5.1 Draw Call 成本

Draw Call 不仅包含 GPU 绘制本身，还可能涉及：

- CPU 参数准备。
- Buffer 和 Texture 绑定。
- Shader/Pipeline 切换。
- Uniform 更新。
- 状态校验。
- 命令提交。

因此，Draw Call 数量是重要指标，但不能独立代表 GPU 总成本。

### 5.2 减少 Draw Call

优先考虑：

1. 合并相同材质的绘制对象。
2. 合并兼容几何数据。
3. 使用索引绘制。
4. 使用 Instanced Rendering。
5. 共享 Shader/Pipeline。
6. 减少不必要的中间 Render Target。
7. 合并兼容的 Render Pass。

### 5.3 合并约束

只有满足兼容条件时才允许合并：

- 相同或兼容的 Shader/Pipeline。
- 相同 Render Target。
- 相同 Blend 状态。
- 相同 Depth/Stencil 状态。
- 相同或兼容的 Texture 资源。
- 相同绘制阶段。
- 不改变绘制顺序语义。
- 不破坏透明合成结果。

### 5.4 绘制顺序

不透明对象可以在不影响语义的前提下进行状态排序。

透明对象通常受到混合顺序约束，不得为了减少 Draw Call 任意重排。

### 5.5 Draw Call Budget

Render Graph 可定义：

- Target Draw Calls。
- Warning Draw Calls。
- Hard Draw Calls。

阈值由 GAQ-06-01 的性能预算策略提供，并根据目标设备和场景复杂度校准。

---

## 6. Batching 治理

### 6.1 Batching 类型

| 类型 | 说明 |
|---|---|
| Geometry Batching | 合并多个几何数据 |
| Material Batching | 合并兼容材质绘制 |
| Texture Batching | 使用兼容纹理组织 |
| Instance Batching | 使用实例化绘制 |
| Command Batching | 合并命令提交 |
| Pass Batching | 合并兼容渲染阶段 |

### 6.2 Batch Key

Batch Key 至少考虑：

```ts
interface GpuBatchKey {
  rendererType: string;

  pipelineKey: string;
  materialKey: string;

  renderTargetKey: string;

  blendMode: string;
  depthMode?: string;
  stencilMode?: string;

  textureSetKey?: string;

  primitiveType: string;
}
```

实际实现可以使用整数哈希、稳定 ID 或其他低成本索引方式。

### 6.3 Batch Builder

```ts
interface GpuBatchDescriptor {
  batchId: string;

  key: GpuBatchKey;

  itemCount: number;

  vertexCount: number;
  indexCount: number;

  estimatedMemoryBytes?: number;

  orderingConstraint:
    | "opaque"
    | "transparent"
    | "strict";
}
```

### 6.4 批次规模

批次必须有界。

限制维度：

- 顶点数量。
- 索引数量。
- Buffer 大小。
- Texture 数量。
- 实例数量。
- 单批 CPU 构建成本。
- GPU 资源预算。

不能假定越大的 Batch 越高效。

### 6.5 动态场景

对于高频变化的几何数据，应评估：

- 完整重新上传。
- 部分 Buffer 更新。
- 分区 Buffer。
- 双缓冲或环形缓冲。
- 实例属性更新。

批处理不得导致局部变化演变成全量大规模数据上传。

---

## 7. Shader 与 Pipeline 优化

### 7.1 Shader 治理目标

优化：

- Shader 编译成本。
- Pipeline 创建成本。
- 顶点处理成本。
- Fragment 处理成本。
- 分支和循环成本。
- 纹理采样成本。
- Uniform 和参数更新成本。

### 7.2 Shader Variant

Shader Variant 必须受控。

不允许因任意 Material 参数变化就创建新的 Shader Program 或 Pipeline。

优先将：

- 结构性变化放入 Shader Variant。
- 高频变化放入 Uniform 或可更新 Buffer。
- 可复用参数放入共享数据结构。

### 7.3 Shader Cache

Cache Key 应包含：

- Shader 语言和版本。
- Shader 源码或稳定源码哈希。
- Vertex Layout。
- Render Target 格式。
- Blend/Depth/Stencil 状态。
- 相关 GPU Feature。
- 影响 Pipeline 结构的配置。

Cache 失效必须明确。

### 7.4 编译与创建

Shader 编译和 Pipeline 创建不应无条件发生在关键帧路径中。

建议：

- 预编译常用 Shader。
- 对已知材质建立 Pipeline 预热。
- 缓存成功创建的 Pipeline。
- 对异步编译使用可用的平台能力。
- 编译失败时提供结构化错误。
- 不支持异步创建的后端采用明确的初始化策略。

### 7.5 Shader 复杂度

优化关注：

- 无效计算。
- 重复矩阵运算。
- 不必要的纹理采样。
- 过多动态分支。
- 过高循环次数。
- 不必要的高精度运算。
- 不必要的 varying 数据传输。

Shader 优化必须在目标 GPU 和浏览器环境中验证。

### 7.6 精度策略

Shader Precision 必须满足视觉和数值质量要求。

不得无条件将高精度数据降为低精度。

不同 GPU 的浮点执行结果可能存在差异，应通过跨后端视觉一致性测试验证。

---

## 8. Geometry 与 GPU Buffer 优化

### 8.1 数据布局

支持：

- Interleaved Vertex Buffer。
- Separate Attribute Buffer。
- Indexed Geometry。
- Instanced Attribute。
- Dynamic Buffer。
- Static Buffer。

选择依据：

- 属性访问模式。
- 更新频率。
- GPU 后端能力。
- 内存带宽。
- 上传成本。
- Batch 结构。

### 8.2 Vertex Layout

```ts
interface VertexAttributeDescriptor {
  name: string;

  location: number;

  format: string;

  offset: number;

  stride: number;

  normalized?: boolean;
}

interface VertexLayoutDescriptor {
  attributes: VertexAttributeDescriptor[];

  stride: number;
}
```

必须保证：

- 属性格式与 Shader 输入一致。
- Offset 和 Stride 正确。
- 对齐满足后端要求。
- 数据类型转换可解释。
- 资源生命周期明确。

### 8.3 Index Buffer

对于重复顶点和共享几何结构，优先评估 Index Buffer。

需要检测：

- 索引数据类型。
- 最大索引值。
- 后端支持范围。
- 数据上传量。
- 索引缓存收益。

不能在未检测能力时假定所有后端都支持相同索引格式。

### 8.4 Buffer 更新

根据更新特征选择：

- Static Allocation。
- Dynamic Update。
- Partial Update。
- Ring Buffer。
- Double Buffer。
- Orphaning（适用后端）。

更新策略应考虑 GPU 是否仍在使用旧数据，避免产生隐式同步。

### 8.5 Buffer 上传

不得在每帧无条件重新上传全部静态几何数据。

应区分：

- Static Geometry。
- Dynamic Geometry。
- Per-frame Attributes。
- Instance Data。
- Transform Data。

只有变化的数据才需要更新。

---

## 9. Texture 优化

### 9.1 Texture 成本

主要成本包括：

- Texture 创建。
- Texture 上传。
- Texture 解码。
- Texture 格式转换。
- Texture 采样。
- Mipmap 生成。
- Texture 绑定。
- GPU 内存占用。

### 9.2 Texture Format

格式选择需要考虑：

- 目标 GPU 支持。
- 精度要求。
- 透明通道。
- 采样方式。
- 压缩支持。
- Render Target 兼容性。
- 跨后端一致性。

### 9.3 Texture Atlas

适合大量小尺寸纹理的场景可评估 Texture Atlas。

必须处理：

- UV 坐标映射。
- Padding。
- Mipmap 边缘污染。
- Texture 尺寸限制。
- 更新和重建成本。
- 透明边缘。

### 9.4 Mipmap

Mipmap 可减少远距离或缩小纹理采样的成本和闪烁。

但生成 Mipmap 本身需要时间和额外存储。

只有在纹理使用方式和质量要求适合时才启用。

### 9.5 Texture 上传

优先：

- 预处理图片。
- 批量上传。
- 避免重复上传。
- 复用 Texture。
- 异步准备可用的数据。
- 控制单帧上传量。

不得将图片解码时间、CPU 数据转换时间和 GPU 上传时间混为一谈。

---

## 10. Render Pass 与 Framebuffer 优化

### 10.1 Pass 成本

Render Pass 的成本包括：

- Pass 初始化。
- Render Target 切换。
- Attachment 管理。
- Load/Clear 操作。
- 绘制命令。
- Store 操作。
- Pass 间资源依赖。

### 10.2 Pass 合并

只有在以下条件满足时才考虑合并：

- Render Target 兼容。
- Attachment 兼容。
- 执行依赖允许。
- Load/Store 语义兼容。
- Blend/Depth/Stencil 状态兼容。
- 不改变最终视觉结果。

### 10.3 Render Target

必须控制：

- 分辨率。
- Attachment 数量。
- 格式和精度。
- 多重采样。
- 中间目标生命周期。
- 不必要的清除操作。
- 不必要的读回操作。

### 10.4 Clear 与 Load/Store

清除操作应根据 Pass 的实际输出需求决定。

如果 Pass 完全覆盖目标区域，可以在语义允许时避免冗余清除。

对于 WebGPU，应正确使用 Render Pass Attachment 的 Load/Store 配置。

对于 WebGL，应根据 Framebuffer 使用和后端能力采用适合的优化方式，不得将 WebGPU 的 Pass 语义机械套用到 WebGL。

### 10.5 Framebuffer 切换

减少不必要的 Framebuffer Bind 和 Attachment 重配置。

对于多 Pass 场景，应分析目标切换频率和中间结果需求。

---

## 11. Overdraw 与 Fill-rate 优化

### 11.1 Overdraw

Overdraw 指同一像素在一个或多个绘制阶段被重复处理。

过高 Overdraw 可能导致：

- Fragment Shader 重复执行。
- Blend 成本增加。
- 带宽压力增加。
- GPU 填充能力成为瓶颈。

### 11.2 优化方法

可采用：

- 不透明对象前置绘制。
- 合理的绘制顺序。
- 裁剪区域。
- Scissor。
- 视口裁剪。
- 减少不必要的大面积透明图层。
- 合并不必要的透明覆盖。
- 减少无效中间 Render Target。

### 11.3 透明绘制

透明对象需要遵循混合顺序语义。

不得仅为了降低 Overdraw 任意改变透明对象顺序。

### 11.4 裁剪

裁剪信息可以来自：

- Scene Bounds。
- World Bounds。
- View Bounds。
- Clip Region。
- Viewport。

CPU 侧裁剪结果应与实际 Renderer 坐标空间一致。

---

## 12. GPU 同步与 Readback

### 12.1 同步成本

GPU 同步可能导致 CPU 等待 GPU，破坏 CPU/GPU 并行执行。

必须谨慎使用：

- WebGL `finish()`。
- 同步式 GPU Readback。
- 高频 Buffer 映射。
- 每帧强制 GPU 完成等待。

### 12.2 WebGL

避免在正常渲染路径中频繁调用会强制等待的同步操作。

对于异步查询和资源读取，应使用适当的异步轮询机制。

### 12.3 WebGPU

使用 Queue Completion、Buffer Mapping 和相关异步 API 时：

- 避免每帧等待所有 GPU 工作完成。
- 仅对确实需要 CPU 读取的数据执行 Readback。
- 控制 Readback 数据规模。
- 复用适当的 staging Buffer。
- 避免在关键路径中执行高频 Map/Unmap。

### 12.4 GPU Readback

GPU Readback 常用于：

- 图像导出。
- 像素分析。
- 截图。
- 测试和视觉回归。
- 计算结果回传。

必须与正常交互渲染路径隔离。

### 12.5 同步策略

支持：

- Asynchronous Completion。
- Deferred Readback。
- Batched Readback。
- Explicit Synchronization。

同步操作必须具有明确调用目的和生命周期。

---

## 13. Canvas2D 性能治理

### 13.1 Canvas2D 特征

Canvas2D 的内部栅格化和 GPU 加速由浏览器实现决定。

引擎不能假定 Canvas2D 的所有操作都由 GPU 执行。

### 13.2 优化策略

- 复用 Path2D。
- 避免重复状态设置。
- 合理使用 Save/Restore。
- 控制 Canvas 状态切换。
- 合并兼容绘制。
- 采用合理的 Dirty Region。
- 控制离屏 Canvas 数量。
- 避免无必要的像素读回。
- 管理图像和字体资源。

### 13.3 Dirty Region

只有在区域变化和合成语义允许时才使用局部重绘。

Dirty Region 需要评估：

- 区域数量。
- 区域面积。
- 区域合并成本。
- 实际绘制成本。
- 全量重绘成本。

当局部重绘成本高于全量重绘时，应回退完整绘制。

### 13.4 Canvas2D 与 GPU 指标

Canvas2D 可以统计命令数量和 CPU 提交区间，但不能仅凭 Canvas API 调用次数推断浏览器内部 GPU Draw Call 数量。

---

## 14. WebGL 性能治理

### 14.1 状态管理

建立集中式 State Cache，记录：

- Program。
- Buffer。
- Vertex Array。
- Texture。
- Sampler。
- Framebuffer。
- Blend State。
- Depth State。
- Stencil State。
- Viewport。
- Scissor。

只有状态确实变化时才提交对应状态设置。

### 14.2 Program 与 Shader

- 复用 Program。
- 避免重复编译。
- 缓存 Uniform Location。
- 合并兼容材质。
- 减少 Shader Variant。
- 控制 Uniform 更新频率。

### 14.3 Buffer 与 VAO

在支持 VAO 的环境中使用并复用。

避免每次绘制都重新构建完整顶点属性状态。

### 14.4 Extension

所有 WebGL Extension 必须检测。

不能将某个 Extension 视为 WebGL 1 或 WebGL 2 的必然能力。

### 14.5 Context Loss

Context Lost 后：

- 停止无效 GPU 提交。
- 标记 GPU 资源失效。
- 保留必要的 CPU 侧资源描述。
- 通过 GAQ-04-07 的生命周期策略重建资源。
- 恢复后重新验证 Capability。

---

## 15. WebGPU 性能治理

### 15.1 Pipeline

复用：

- RenderPipeline。
- ComputePipeline。
- BindGroupLayout。
- PipelineLayout。
- ShaderModule。

Pipeline Key 必须包含所有影响 Pipeline 结构的配置。

### 15.2 BindGroup

BindGroup 应根据资源绑定结构和版本复用。

不得因每帧数据变化就无条件重建所有 BindGroup。

对于动态数据，优先评估 Buffer 更新、动态 Offset 和其他适合的绑定方案。

### 15.3 Command Encoder

减少无效 Command Encoder 创建。

合理组织：

- Command Encoder。
- Render Pass Encoder。
- Compute Pass Encoder。
- Command Buffer。

### 15.4 Render Pass

控制：

- Pass 数量。
- Attachment 数量。
- Load/Store 操作。
- 中间 Texture。
- Pass 依赖。
- Render Target 尺寸。

### 15.5 Queue

利用 GPU Queue 的异步提交模型。

不得在每帧强制等待 `onSubmittedWorkDone()` 完成。

该方法应主要用于确实需要确认提交工作完成的生命周期或导出流程。

### 15.6 Feature 与 Limit

所有可选 GPU Feature 和资源 Limit 必须在设备初始化时检测。

不得假定不同 GPUAdapter 具有相同的 Buffer、Texture、BindGroup 或 Compute 能力。

---

## 16. CPU/GPU 协同优化

### 16.1 数据流

```text
Scene Snapshot
    ↓
Semantic Results
    ↓
Render Graph
    ↓
Renderer Compiler
    ↓
GPU Resource Preparation
    ↓
Command Encoding
    ↓
GPU Queue Submission
    ↓
GPU Execution
    ↓
Output Surface
```

### 16.2 数据转换

应减少重复：

- Scene DTO 转换。
- Geometry 数据转换。
- Vertex Buffer 打包。
- Material 参数规范化。
- Texture 格式转换。
- BindGroup 数据准备。

### 16.3 资源上传调度

可以将非关键资源上传分散到多个 Frame。

必须保证：

- 资源状态可追踪。
- 资源未准备完成时有明确处理策略。
- 不出现无效引用。
- 不破坏资源版本一致性。

### 16.4 双缓冲与环形缓冲

适用于动态 GPU 数据的缓冲策略可以包括：

- Double Buffer。
- Ring Buffer。
- Frame Resource Buffer。
- Staging Buffer。

必须考虑 GPU 尚未完成使用的数据，避免覆盖仍在使用的缓冲区域。

---

## 17. GPU 预算与动态治理接口

### 17.1 GpuPerformanceBudget

```ts
interface GpuPerformanceBudget {
  maxDrawCalls?: number;

  maxVertices?: number;
  maxIndices?: number;

  maxRenderPasses?: number;

  maxTextureUploadsPerFrame?: number;
  maxBufferUploadBytesPerFrame?: number;

  maxEstimatedGpuMemoryBytes?: number;

  targetGpuDurationMs?: number;
}
```

这些字段用于预算约束，不意味着所有平台都能够精确测量每项资源和时间。

### 17.2 超预算策略

支持：

- Warn。
- Defer。
- Batch。
- Reuse。
- Reduce Upload Frequency。
- Reduce Intermediate Targets。
- Fallback。

对于可能影响视觉质量的操作，应由 GAQ-06-06 的 Adaptive Quality Policy 统一管理。

### 17.3 GPU Optimization Report

```ts
interface GpuOptimizationReport {
  generatedAt: number;

  rendererType: string;

  bottlenecks: GpuBottleneck[];

  recommendations: GpuOptimizationRecommendation[];

  measurementQuality: MeasurementQuality;
}

interface GpuBottleneck {
  category:
    | "command"
    | "draw"
    | "vertex"
    | "fragment"
    | "memory"
    | "upload"
    | "synchronization"
    | "unknown";

  severity: "critical" | "high" | "medium" | "low";

  evidence: string[];
}

interface GpuOptimizationRecommendation {
  id: string;

  strategy: string;

  expectedBenefit: string;

  risks: string[];
}
```

---

## 18. 视觉一致性与优化约束

### 18.1 视觉语义

GPU 优化不得破坏：

- Geometry 轮廓。
- Transform。
- Blend。
- Alpha。
- Clip。
- Mask。
- Color Space。
- Material。
- Z-order。
- 输出尺寸和分辨率。

### 18.2 允许差异

某些 GPU 后端可能由于：

- 浮点精度。
- Shader 编译器。
- 光栅化规则。
- 抗锯齿。
- Texture Filtering。
- 色彩管理。

出现合理的像素差异。

这些差异必须由 GAQ-04-11 的 Renderer Conformance 体系验证。

### 18.3 优化前后比较

必须比较：

- Reference Output。
- Optimized Output。
- Pixel Difference。
- Visual Similarity。
- Geometry Bounds。
- Alpha Behavior。
- Color Space。
- Render Target Format。

不能以单一图像平均误差掩盖局部明显视觉缺陷。

---

## 19. 测试策略

### 19.1 单元测试

覆盖：

- Batch Key。
- Batch Compatibility。
- Pipeline Cache Key。
- Shader Variant。
- Vertex Layout。
- Index Format。
- Buffer Update。
- Texture Format。
- Render Pass 合并条件。
- GPU Budget。
- GPU Resource Version。

### 19.2 集成测试

覆盖：

- Canvas2D 命令优化。
- WebGL State Cache。
- WebGL Draw Batching。
- WebGPU Pipeline Cache。
- WebGPU BindGroup 复用。
- Render Pass 合并。
- Buffer/Texture 更新。
- GPU Query。
- Context Lost。
- Device Lost。

### 19.3 视觉测试

使用统一 Reference Scene：

- 大量独立几何。
- 大量重复图案。
- 大量透明对象。
- 大量材质。
- 多 Render Pass。
- 大尺寸纹理。
- 动态几何。
- 高频 Transform 更新。

### 19.4 性能测试

测量：

- CPU Encode Duration。
- CPU Submit Duration。
- GPU Execution Duration（可用时）。
- Draw Calls。
- State Changes。
- Buffer Upload Bytes。
- Texture Upload Bytes。
- Render Pass Count。
- Readback Cost。
- Frame P95/P99。

所有数据必须注明后端、浏览器、设备和测量质量。

---

## 20. 验收标准

| 编号 | 验收项 | 通过条件 |
|---|---|---|
| GPUO-001 | GPU Cost Model | 建立统一 GPU 成本分类 |
| GPUO-002 | GPU Metrics | 支持统一 GPU 指标 |
| GPUO-003 | Timing Semantics | 区分 CPU 与 GPU 时间 |
| GPUO-004 | Draw Call Tracking | 支持 Draw Call 统计 |
| GPUO-005 | State Change Tracking | 支持状态切换统计 |
| GPUO-006 | Draw Batching | 支持兼容对象批处理 |
| GPUO-007 | Instance Batching | 支持适用场景的实例化 |
| GPUO-008 | Ordering Safety | 保持透明对象绘制顺序语义 |
| GPUO-009 | Shader Cache | 支持 Shader 缓存 |
| GPUO-010 | Pipeline Cache | 支持 Pipeline 复用 |
| GPUO-011 | Shader Variants | 控制 Variant 数量 |
| GPUO-012 | Vertex Layout | 支持标准化顶点布局 |
| GPUO-013 | Index Buffer | 支持索引几何 |
| GPUO-014 | Buffer Update | 支持局部和动态更新 |
| GPUO-015 | Texture Management | 支持 Texture 复用和格式治理 |
| GPUO-016 | Texture Atlas | 支持适用场景的 Atlas 策略 |
| GPUO-017 | Render Pass | 支持 Pass 成本观测 |
| GPUO-018 | Framebuffer | 支持 Render Target 管理 |
| GPUO-019 | Overdraw | 支持裁剪和 Overdraw 治理 |
| GPUO-020 | GPU Synchronization | 避免不必要同步等待 |
| GPUO-021 | GPU Readback | 支持受控异步读取 |
| GPUO-022 | Canvas2D | 支持 Canvas2D 命令优化 |
| GPUO-023 | WebGL | 支持 WebGL State Cache |
| GPUO-024 | WebGPU | 支持 WebGPU Pipeline/BindGroup 复用 |
| GPUO-025 | Capability | 支持 GPU 能力检测 |
| GPUO-026 | GPU Budget | 支持 GPU 性能预算 |
| GPUO-027 | Resource Upload | 支持上传成本治理 |
| GPUO-028 | Visual Consistency | 优化前后视觉结果满足一致性要求 |
| GPUO-029 | Device Loss | 支持设备丢失后的资源恢复 |
| GPUO-030 | Performance Evidence | GPU 优化具有可验证测量依据 |

---

## 21. 分阶段实施计划

### Phase 1：GPU 性能可观测性

工作内容：

- 集成 GAQ-06-02。
- Draw Call 统计。
- State Change 统计。
- Buffer/Texture 上传统计。
- Render Pass 统计。
- CPU Encode/Submit Timing。
- GPU Timing 能力检测。

交付结果：建立 GPU 性能基线。

### Phase 2：绘制与批处理优化

工作内容：

- Draw Batching。
- Geometry Batching。
- Material Batching。
- Instance Batching。
- Draw Ordering。
- State Cache。

交付结果：减少冗余绘制命令和状态切换。

### Phase 3：GPU 数据与资源优化

工作内容：

- Vertex Layout。
- Index Buffer。
- Dynamic Buffer。
- Texture Format。
- Texture Atlas。
- Resource Upload。
- Buffer/Texture 复用。

交付结果：降低数据上传和资源访问成本。

### Phase 4：Shader 与 Render Pass 优化

工作内容：

- Shader Cache。
- Pipeline Cache。
- Shader Variant 治理。
- Render Pass 合并。
- Framebuffer 优化。
- Overdraw 治理。
- Readback 优化。

交付结果：降低 GPU 执行成本。

### Phase 5：跨后端治理与验证

工作内容：

- Canvas2D 优化。
- WebGL 优化。
- WebGPU 优化。
- GPU Budget 集成。
- Visual Conformance。
- 性能回归测试。
- Device Loss 验证。

交付结果：建立跨 Renderer GPU 优化体系。

---

## 22. 禁止事项

1. 禁止将 Draw Call 数量作为唯一 GPU 性能评价指标。
2. 禁止将 CPU 提交时间视为 GPU 执行时间。
3. 禁止每帧强制等待 GPU 完成。
4. 禁止在没有收益证据时盲目合并 Draw Call。
5. 禁止破坏透明对象绘制顺序。
6. 禁止无限制创建 Shader Variant。
7. 禁止每帧重新创建全部 Pipeline。
8. 禁止无条件重新上传静态 Geometry。
9. 禁止无条件重新上传全部 Texture。
10. 禁止无条件合并所有 Render Pass。
11. 禁止在不满足能力条件时使用可选 GPU Feature。
12. 禁止在正常渲染路径中执行不必要的 GPU Readback。
13. 禁止把 GPU 资源估算量描述为真实 GPU Memory。
14. 禁止将 Canvas2D API 调用数量描述为浏览器内部 GPU Draw Call。
15. 禁止为了减少 Overdraw 破坏透明合成语义。
16. 禁止未经视觉一致性验证降低 Shader 精度。
17. 禁止将 WebGL 与 WebGPU 的资源管理模型强行统一为同一套底层实现。
18. 禁止在设备丢失后继续使用失效 GPU 资源。

---

## 23. 架构决策记录（ADR）

### ADR-GPUO-001：GPU 优化采用统一语义与差异执行

**决策：** 上层统一 Renderer Contract，底层允许 Canvas2D、WebGL、WebGPU 使用不同优化实现。

**理由：** 保持语义一致，同时利用不同后端的原生能力。

### ADR-GPUO-002：Draw Call 优化必须考虑完整执行成本

**决策：** Draw Call 数量不能单独作为优化成功标准。

**理由：** 过度合并可能增加数据准备、内存和状态管理成本。

### ADR-GPUO-003：GPU 数据更新采用变化驱动

**决策：** 静态数据复用，动态数据按变化范围更新。

**理由：** 减少重复上传和无效资源操作。

### ADR-GPUO-004：Shader 与 Pipeline 必须支持缓存

**决策：** Shader Program 和 GPU Pipeline 采用规范化 Cache Key。

**理由：** 避免重复编译和创建。

### ADR-GPUO-005：GPU 执行采用异步提交

**决策：** 正常渲染路径不强制等待 GPU 完成。

**理由：** 保持 CPU/GPU 并行执行能力。

### ADR-GPUO-006：Render Pass 优化必须保持执行语义

**决策：** 仅在 Attachment、依赖和 Load/Store 语义兼容时合并 Pass。

**理由：** 避免破坏最终输出。

### ADR-GPUO-007：GPU 优化必须通过视觉一致性验证

**决策：** 所有重要 GPU 优化必须通过 Renderer Conformance 测试。

**理由：** 避免性能优化引入视觉质量退化。

---

## 24. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-03 | 使用 Scene、Transform 和 Render Graph 数据 |
| GAQ-04 | 定义 Renderer 和 GPU 后端实现边界 |
| GAQ-05 | 管理 Worker 与 GPU 执行协同 |
| GAQ-06-01 | 提供 GPU 性能预算 |
| GAQ-06-02 | 提供 GPU Profiling 数据 |
| GAQ-06-03 | 提供 CPU/GPU 数据准备协同优化 |
| GAQ-06-05 | 提供 GPU 资源生命周期和内存治理 |
| GAQ-06-06 | 管理动态分辨率和视觉质量调节 |
| GAQ-06-07 | 提供 GPU 性能基准与回归验证 |

---

## 25. 冻结建议

建议将以下决策作为 GAQ-06-04 核心冻结候选：

1. GPU 优化必须区分 CPU 命令构建、CPU 提交和 GPU 执行时间。
2. Draw Call、State Change、Buffer Upload 和 Render Pass 纳入统一观测。
3. 支持 Geometry、Material、Texture 和 Instance Batching。
4. Batching 必须保持透明绘制和合成语义。
5. Shader 与 Pipeline 必须具备缓存机制。
6. 静态 GPU 数据必须支持复用。
7. 动态 GPU 数据应支持局部更新。
8. Render Pass 合并必须保持 Attachment 和依赖语义。
9. GPU Readback 必须受控并优先异步执行。
10. WebGL/WebGPU 使用各自原生能力实现优化。
11. GPU 资源估算和真实测量必须明确区分。
12. 重要 GPU 优化必须通过视觉一致性和性能回归验证。

**当前状态：Proposed。** 本规范定义 GPU 优化设计基线，不代表所有后端能力已经实现或完成性能验证。

---

## 26. 系列进度

GAQ-06 性能与资源管理系列共规划 7 篇：

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-06-01 | 性能治理总体架构与性能预算体系规范 | 已生成 |
| GAQ-06-02 | 性能监控、指标采集与 Profiling 规范 | 已生成 |
| GAQ-06-03 | CPU 性能优化与计算效率治理规范 | 已生成 |
| GAQ-06-04 | GPU 性能优化与渲染效率治理规范 | 已生成 |
| GAQ-06-05 | 内存管理、缓存与资源回收治理规范 | 待生成 |
| GAQ-06-06 | Adaptive Quality 与动态性能调节规范 | 待生成 |
| GAQ-06-07 | 性能基准测试与回归治理规范 | 待生成 |

**下一篇：GAQ-06-05《内存管理、缓存与资源回收治理规范》。**

下一篇将统一治理 JavaScript Heap、CPU Buffer、GPU Buffer、Texture、Scene Snapshot、Renderer Resource、Worker Transferable、Cache 和资源生命周期，重点解决内存增长、资源泄漏、缓存失效、跨线程所有权与确定性释放问题。