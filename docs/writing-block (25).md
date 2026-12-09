# GAQ-04-06：Renderer Capability 与特性协商规范

| 属性 | 内容 |
|---|---|
| 文档编号 | GAQ-04-06 |
| 文档名称 | Renderer Capability 与特性协商规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 文档状态 | Proposed |
| 所属系列 | GAQ-04 Renderer 治理 |
| 前置规范 | GAQ-04-01、GAQ-04-02、GAQ-04-03、GAQ-04-04、GAQ-04-05 |
| 后续规范 | GAQ-04-07 Renderer 资源管理与生命周期规范 |

---

## 1. 概述

### 1.1 建设背景

Generative Geometric Art Engine 计划支持 Canvas2D、WebGL 和 WebGPU 等不同渲染后端。

不同后端在图形能力、资源限制、执行模型、硬件支持、浏览器环境和运行时稳定性方面存在显著差异。

如果 Runtime 和上层语义系统直接依赖后端特有能力，将导致：

- 上层功能与具体 Renderer 强耦合。
- 相同场景在不同后端产生不可预测的行为差异。
- 后端切换时无法准确判断功能兼容性。
- 缺少统一的降级与替代策略。
- 无法可靠地描述硬件资源限制。
- Renderer Selector 缺少标准化的能力输入。

因此，需要建立统一的 Renderer Capability 与 Feature Negotiation 体系。

### 1.2 建设目标

建立跨渲染后端的能力描述、检测、协商和降级机制，实现：

1. 统一表达不同 Renderer 的能力。
2. 统一描述标准图形特性及其支持等级。
3. 标准化能力检测流程。
4. 统一管理设备资源限制。
5. 建立特性依赖和冲突模型。
6. 根据场景需求完成 Feature Negotiation。
7. 为 Renderer Selector 提供可靠的能力报告。
8. 在能力不足时提供明确的替代策略。
9. 支持运行期间能力变化与重新协商。
10. 保证跨后端语义一致性和行为可解释性。

### 1.3 核心设计原则

- **能力描述统一**：上层只依赖标准 Feature ID。
- **检测与选择分离**：Capability Detection 不负责选择 Renderer。
- **选择与协商分离**：Renderer Selection 不负责定义场景所需的全部特性。
- **显式支持等级**：不能将部分支持伪装成完整支持。
- **限制必须量化**：资源限制必须有明确的单位、来源和有效范围。
- **降级必须透明**：任何功能降级都必须可诊断。
- **检测必须安全**：能力探测不能产生不可控的资源副作用。
- **报告必须版本化**：能力变化必须产生新的报告版本。
- **跨后端语义稳定**：同一标准 Feature 应具有统一语义。

---

## 2. 架构定位与职责边界

### 2.1 在整体架构中的位置

Renderer Capability 位于 Renderer Provider、Renderer 实例和 Feature Negotiation 之间。

```text
                 Runtime
                    |
             Scene Requirements
                    |
             Feature Negotiator
                    |
           Negotiated Feature Set
                    |
              Renderer Selector
                    |
              Renderer Registry
                    |
              Renderer Provider
                    |
          Capability Detection
                    |
          Capability Report
                    |
        +-----------+-----------+
        |           |           |
     Canvas2D      WebGL       WebGPU
        |           |           |
     Browser     GL Context   GPU Device
     Context
```

上述结构表达职责关系，不代表必须采用严格的同步调用顺序。

### 2.2 三个核心概念

| 概念 | 核心问题 | 主要职责 |
|---|---|---|
| Capability Detection | 后端能做什么？ | 发现、检测和描述能力 |
| Feature Negotiation | 当前任务可以使用什么？ | 根据需求和限制求解可用特性 |
| Renderer Selection | 应当使用哪个后端？ | 根据偏好、能力和策略选择后端 |

三者必须保持独立。

### 2.3 Capability Detection

负责：

- 检查环境和设备能力。
- 获取后端支持的 Feature。
- 获取资源限制。
- 描述支持等级。
- 生成 Capability Report。
- 检测报告失效和能力变化。

不负责：

- 决定使用哪个 Renderer。
- 决定当前场景必须启用哪些特性。
- 修改 Scene。
- 执行渲染任务。

### 2.4 Feature Negotiation

负责：

- 接收场景和 Runtime 的 Feature Requirements。
- 检查 Capability Report。
- 解析 Feature Dependencies。
- 解决 Feature Conflicts。
- 评估资源限制。
- 生成 NegotiatedFeatureSet。
- 确定降级策略。

不负责：

- 创建 GPU Device。
- 创建 Renderer 实例。
- 执行图形命令。
- 修改底层设备能力。

### 2.5 Renderer Selection

Renderer Selection 遵循 GAQ-04-05。

其输入包括：

- Renderer Preference。
- Capability Report。
- Feature Negotiation Result。
- Runtime Requirements。
- 稳定性与兼容性信息。

其输出是 Renderer Selection Result。

---

## 3. Capability 领域模型

### 3.1 Capability 本体

Capability 表示一个 Renderer Backend 在特定运行环境和设备上下文中能够提供的功能、执行能力和资源边界。

Capability 分为六类：

| 类别 | 说明 |
|---|---|
| Backend Capability | 后端本身支持的能力 |
| Device Capability | 当前设备提供的能力 |
| Renderer Capability | Renderer 实现实际暴露的能力 |
| Feature Capability | 某项标准功能的支持情况 |
| Resource Limit | 可用资源和资源上限 |
| Execution Capability | 执行方式、并行能力及运行约束 |

### 3.2 Backend Capability

描述后端类型及其基础能力。

例如：

- Canvas2D API。
- WebGL 1。
- WebGL 2。
- WebGPU。
- OffscreenCanvas。
- ImageBitmap。

Backend Capability 不代表具体 Renderer 一定完整支持相应功能。

### 3.3 Device Capability

描述当前设备和执行上下文的能力。

包括：

- GPU 类型和特征。
- 设备支持的功能。
- 资源限制。
- 设备丢失状态。
- 设备可用性。
- 安全策略限制。

不允许将设备能力直接等同于 Renderer 能力。

### 3.4 Renderer Capability

描述当前 Renderer 实现实际可以提供的能力。

例如：

- 后端支持 Gradient。
- Renderer 尚未实现某种 Gradient。
- 后端支持 Texture。
- Renderer 只实现部分 Texture 类型。

Renderer Capability 是上层功能协商的直接依据。

### 3.5 Feature Capability

每个标准 Feature 必须有独立的能力描述。

其基本信息包括：

- Feature ID。
- Feature Version。
- Support Level。
- 支持范围。
- 参数限制。
- 依赖关系。
- 冲突关系。
- 降级策略。

### 3.6 Execution Capability

描述后端执行模型。

包括：

- Synchronous Execution。
- Asynchronous Execution。
- GPU Execution。
- Compute Execution。
- Worker Execution。
- Offscreen Execution。
- Parallel Execution。
- Readback。
- Transferable Resource。

执行能力不应与具体业务任务混为一谈。

---

## 4. Capability Report

### 4.1 定义

Capability Report 是某个 Renderer Provider 或 Renderer 实例对当前能力状态的标准化描述。

报告必须具有明确的身份、版本和有效范围。

### 4.2 核心结构

```typescript
interface RendererCapabilityReport {
  reportId: string;

  schemaVersion: string;
  reportVersion: number;

  provider: RendererProviderDescriptor;
  backend: RendererBackendDescriptor;

  device?: RendererDeviceDescriptor;

  features: FeatureCapability[];

  limits: ResourceLimitReport;

  execution: ExecutionCapabilityReport;

  extensions: RendererExtensionCapability[];

  confidence: CapabilityConfidence;

  diagnostics: CapabilityDiagnostic[];

  generatedAt: number;
  expiresAt?: number;

  contextIdentity?: string;
  deviceIdentity?: string;
}
```

### 4.3 Provider Descriptor

```typescript
interface RendererProviderDescriptor {
  providerId: string;
  name: string;
  version: string;
}
```

Provider ID 必须稳定。

### 4.4 Backend Descriptor

```typescript
type RendererBackendType =
  | "canvas2d"
  | "webgl"
  | "webgl2"
  | "webgpu";

interface RendererBackendDescriptor {
  backendType: RendererBackendType;
  backendVersion?: string;
  apiVersion?: string;
}
```

### 4.5 Device Descriptor

```typescript
interface RendererDeviceDescriptor {
  deviceId?: string;

  vendor?: string;
  architecture?: string;

  deviceClass?:
    | "integrated"
    | "discrete"
    | "virtual"
    | "unknown";

  isSoftware?: boolean;

  availability:
    | "available"
    | "unavailable"
    | "lost"
    | "unknown";
}
```

设备识别信息应遵循浏览器隐私和安全限制。

不允许为了识别设备而采集不必要的硬件指纹信息。

### 4.6 报告不可变性

Capability Report 一经发布，不允许原地修改。

能力变化必须生成新的报告版本。

```typescript
interface CapabilityReportIdentity {
  reportId: string;
  reportVersion: number;
  generatedAt: number;
}
```

Renderer 和 Negotiator 必须能够判断报告是否过期。

---

## 5. Feature Taxonomy

### 5.1 统一命名原则

Feature ID 必须：

- 使用稳定命名空间。
- 使用小写点分隔形式。
- 不依赖具体后端名称。
- 具有明确语义。
- 可以独立进行版本演进。

示例：

```text
render.geometry.path
render.geometry.stroke
render.geometry.fill

render.color.gradient
render.color.alpha

render.text.basic
render.text.advanced

render.texture.image
render.texture.pattern

render.composite.blend
render.composite.mask

render.effect.shadow
render.effect.blur
render.effect.filter

render.execution.offscreen
render.execution.worker
render.execution.async

render.gpu.instancing
render.gpu.compute
render.gpu.readback
```

### 5.2 标准 Feature 分类

| 分类 | Feature | 说明 |
|---|---|---|
| Geometry | `render.geometry.path` | 路径绘制 |
| Geometry | `render.geometry.stroke` | 描边 |
| Geometry | `render.geometry.fill` | 填充 |
| Geometry | `render.geometry.clip` | 几何裁剪 |
| Color | `render.color.gradient` | 渐变 |
| Color | `render.color.alpha` | 透明度 |
| Color | `render.color.wide-gamut` | 广色域 |
| Text | `render.text.basic` | 基础文本 |
| Text | `render.text.advanced` | 高级文本排版 |
| Texture | `render.texture.image` | 图像纹理 |
| Texture | `render.texture.pattern` | 图案纹理 |
| Composite | `render.composite.blend` | 混合模式 |
| Composite | `render.composite.mask` | 遮罩 |
| Effect | `render.effect.shadow` | 阴影 |
| Effect | `render.effect.blur` | 模糊 |
| Effect | `render.effect.filter` | 滤镜 |
| Execution | `render.execution.offscreen` | 离屏渲染 |
| Execution | `render.execution.worker` | Worker 执行 |
| Execution | `render.execution.async` | 异步执行 |
| GPU | `render.gpu.instancing` | 实例化绘制 |
| GPU | `render.gpu.compute` | GPU Compute |
| GPU | `render.gpu.readback` | GPU 数据回读 |
| GPU | `render.gpu.msaa` | 多重采样抗锯齿 |
| GPU | `render.gpu.hdr` | 高动态范围输出 |

该目录是标准 Feature 的初始分类，不代表所有功能都必须由所有后端支持。

### 5.3 Feature 分类等级

Feature 可以具有以下属性：

- Core：核心标准能力。
- Optional：可选标准能力。
- Extension：扩展能力。
- Experimental：实验能力。
- Deprecated：已废弃能力。

Core 表示引擎标准模型中的核心能力，不意味着每个后端都必须原生实现。

### 5.4 Feature Descriptor

```typescript
interface FeatureDescriptor {
  featureId: string;

  version: string;
  category: string;

  maturity:
    | "core"
    | "optional"
    | "extension"
    | "experimental"
    | "deprecated";

  description?: string;

  dependencies?: FeatureDependency[];
  conflicts?: FeatureConflict[];

  parameters?: FeatureParameterDescriptor[];

  constraints?: FeatureConstraint[];

  fallbackStrategies?: string[];
}
```

Feature Descriptor 应由统一 Feature Registry 管理。

---

## 6. Feature Support Level

### 6.1 支持等级

```typescript
type FeatureSupportLevel =
  | "native"
  | "emulated"
  | "partial"
  | "unsupported"
  | "unknown";
```

| 等级 | 含义 | 协商含义 |
|---|---|---|
| Native | 后端原生支持 | 可以直接使用 |
| Emulated | 通过引擎模拟实现 | 需评估成本和语义 |
| Partial | 仅支持部分范围 | 必须检查具体限制 |
| Unsupported | 不支持 | 不可直接使用 |
| Unknown | 未知 | 不得默认视为支持 |

### 6.2 Native

后端具备原生能力，且 Renderer 已经实现对应适配。

Native 不意味着不同后端产生的像素结果完全相同。

仍需遵循统一语义契约。

### 6.3 Emulated

通过软件计算或多个基础能力组合模拟实现。

例如：

- 使用多个图层模拟某种 Blend Mode。
- 使用几何路径模拟特定 Mask。
- 使用多次绘制模拟部分 Effect。

必须声明：

- 模拟方法。
- 资源成本。
- 时间成本。
- 视觉差异。
- 最大支持范围。

### 6.4 Partial

只支持某个 Feature 的子集。

例如：

- 支持部分 Blend Mode。
- 支持有限种类的 Filter。
- 支持有限纹理尺寸。
- 支持特定类型的 Gradient。

必须提供明确的支持范围。

### 6.5 Unsupported

当前 Renderer 无法提供该 Feature。

不能通过默认值或静默忽略的方式伪装支持。

### 6.6 Unknown

尚未完成能力检测，或检测结果不可靠。

Unknown 不允许通过乐观假设进入严格执行路径。

### 6.7 Feature Capability

```typescript
interface FeatureCapability {
  featureId: string;

  version: string;

  support: FeatureSupportLevel;

  supportedParameters?: Record<string, unknown>;

  unsupportedParameters?: string[];

  constraints?: FeatureConstraint[];

  fallbackStrategies?: string[];

  estimatedCost?: FeatureCostEstimate;

  diagnostics?: string[];
}
```

---

## 7. Capability Detection

### 7.1 检测阶段

能力检测由以下阶段组成：

```text
Static Detection
       |
Context Detection
       |
Device Detection
       |
Feature Detection
       |
Resource Detection
       |
Validation
       |
Capability Report
```

### 7.2 Static Detection

检测不依赖具体设备实例的静态能力：

- Provider 声明的功能。
- Renderer 已实现的适配器。
- 引擎支持的 Feature。
- 后端 API 类型。
- Renderer 版本和实现版本。

### 7.3 Context Detection

检测当前执行上下文：

- Canvas Context 是否可用。
- WebGL Context 是否成功创建。
- WebGPU 是否可用。
- OffscreenCanvas 是否可用。
- Worker 环境是否可用。

Context Detection 不得假设浏览器 API 一定可用。

### 7.4 Device Detection

检测当前设备实例的能力。

WebGPU 以实际获得的 GPUAdapter、GPUDevice 和其可用特性为准。

WebGL 以实际 Context 和扩展查询结果为准。

Canvas2D 以实际 Context 和可验证的 API 能力为准。

### 7.5 Feature Detection

逐项检查标准 Feature 是否能够由当前 Renderer 提供。

检测结果必须综合：

1. 后端原生能力。
2. Renderer 实现能力。
3. 引擎适配能力。
4. 当前运行环境限制。

### 7.6 Resource Detection

检测资源限制。

资源检测应区分：

- API 明确报告的上限。
- 引擎能够安全使用的上限。
- 当前运行时分配预算。
- 通过安全探测获得的估计值。

不得通过无边界的大量资源分配来测试设备极限。

### 7.7 Validation

验证能力报告内部一致性。

包括：

- Feature ID 是否存在。
- Support Level 是否合法。
- 参数限制是否有效。
- 依赖是否满足。
- Resource Limit 是否合理。
- Device 状态是否有效。
- Report Version 是否正确。

### 7.8 检测副作用约束

Capability Detection 不得：

- 创建永久性资源。
- 无限制分配 GPU Buffer。
- 修改当前 Scene。
- 修改 Runtime 配置。
- 长时间阻塞主线程。
- 隐式启动 Worker。
- 产生不可控的显存压力。

需要创建临时 Context 或资源时，必须明确生命周期并及时释放。

---

## 8. WebGL、WebGPU 与 Canvas2D 能力映射

### 8.1 统一映射原则

统一 Feature 描述的是引擎语义，不是底层 API 的简单名称映射。

同一个 Feature 可以由不同底层机制实现。

### 8.2 Canvas2D

Canvas2D 典型能力包括：

- Path 绘制。
- Fill 和 Stroke。
- Gradient。
- 基础 Text。
- Image Drawing。
- Alpha。
- 部分 Composite Operation。
- 部分 Filter。
- OffscreenCanvas（环境支持时）。

Canvas2D 对部分高级图形能力需要软件模拟或多层绘制。

### 8.3 WebGL

WebGL 典型能力包括：

- Buffer。
- Shader。
- Texture。
- Framebuffer。
- Blend。
- Stencil。
- 多边形绘制。
- 实例化绘制（能力取决于版本和扩展）。
- MSAA（受 Context 和目标限制）。

Compute Shader 不属于 WebGL 的标准能力。

不得将 WebGL 的多次绘制模拟误认为原生 Compute。

### 8.4 WebGPU

WebGPU 典型能力包括：

- Render Pipeline。
- Compute Pipeline。
- Bind Group。
- Storage Buffer。
- Storage Texture。
- 多重采样。
- GPU Resource Management。
- 异步设备初始化。
- GPU Queue。

具体能力必须以实际 Device 和当前 Renderer 实现为准。

### 8.5 后端扩展命名空间

后端特有能力使用命名空间。

```text
backend.canvas2d.*
backend.webgl.*
backend.webgl2.*
backend.webgpu.*
```

例如：

```text
backend.webgpu.timestamp-query
backend.webgpu.storage-texture
backend.webgl.instanced-arrays
```

通用 API 不得暴露 WebGL Context、GPUDevice 等底层对象作为标准 Feature 的替代品。

---

## 9. Resource Limits

### 9.1 资源限制模型

Resource Limit 用于描述后端可使用资源的边界。

必须区分三个概念：

| 类型 | 说明 |
|---|---|
| Hardware Limit | 设备或 API 报告的限制 |
| Safe Limit | 引擎根据稳定性策略确定的安全限制 |
| Runtime Budget | 当前实例实际允许使用的资源预算 |

三者不可混淆。

### 9.2 标准资源限制

```typescript
interface ResourceLimitReport {
  textures?: TextureLimits;

  buffers?: BufferLimits;

  vertex?: VertexLimits;

  framebuffer?: FramebufferLimits;

  bindings?: BindingLimits;

  compute?: ComputeLimits;

  memory?: MemoryLimits;

  canvas?: CanvasLimits;
}
```

### 9.3 Texture Limits

```typescript
interface TextureLimits {
  maxTextureDimension2D?: number;

  maxTextureDimension3D?: number;

  maxTextureArrayLayers?: number;

  maxTextureUnits?: number;

  maxTextureSize?: number;
}
```

不同后端可能不支持全部字段。

### 9.4 Buffer Limits

```typescript
interface BufferLimits {
  maxBufferSize?: number;

  maxUniformBufferBindingSize?: number;

  maxStorageBufferBindingSize?: number;

  maxBufferBindings?: number;
}
```

### 9.5 Vertex Limits

```typescript
interface VertexLimits {
  maxVertexAttributes?: number;

  maxVertexBuffers?: number;

  maxVertexBufferArrayStride?: number;
}
```

### 9.6 Framebuffer Limits

```typescript
interface FramebufferLimits {
  maxColorAttachments?: number;

  maxSamples?: number;

  maxFramebufferWidth?: number;

  maxFramebufferHeight?: number;
}
```

### 9.7 Binding Limits

```typescript
interface BindingLimits {
  maxBindGroups?: number;

  maxBindingsPerGroup?: number;

  maxDynamicUniformBuffers?: number;

  maxDynamicStorageBuffers?: number;
}
```

### 9.8 Compute Limits

```typescript
interface ComputeLimits {
  maxComputeWorkgroupsPerDimension?: number;

  maxComputeWorkgroupSizeX?: number;

  maxComputeWorkgroupSizeY?: number;

  maxComputeWorkgroupSizeZ?: number;

  maxComputeInvocationsPerWorkgroup?: number;
}
```

### 9.9 Memory Limits

```typescript
interface MemoryLimits {
  estimatedAvailableMemoryBytes?: number;

  engineBudgetBytes?: number;

  maxSingleAllocationBytes?: number;

  confidence?: "high" | "medium" | "low";
}
```

无法可靠获取显存时，不允许伪造显存数值。

### 9.10 Limit Source

每个限制都应保留来源。

```typescript
interface ResourceLimitValue {
  value: number;

  unit: string;

  source:
    | "hardware"
    | "api"
    | "engine-policy"
    | "runtime-budget"
    | "estimated";

  confidence:
    | "high"
    | "medium"
    | "low";
}
```

### 9.11 资源预算

引擎应允许通过 Runtime 配置设定预算。

例如：

- Texture Memory Budget。
- Geometry Buffer Budget。
- Temporary Render Target Budget。
- Worker Transfer Budget。
- Per-frame Allocation Budget。

预算不应直接覆盖设备硬限制。

---

## 10. Feature Dependency 与 Conflict Graph

### 10.1 设计目标

Feature 之间可能存在依赖和冲突。

必须在协商阶段解析依赖关系，避免得到无法执行的 Feature Set。

### 10.2 Dependency Model

```typescript
interface FeatureDependency {
  featureId: string;

  relation:
    | "required"
    | "optional"
    | "alternative";
}
```

### 10.3 Conflict Model

```typescript
interface FeatureConflict {
  featureId: string;

  reason: string;

  resolution:
    | "reject"
    | "prefer-current"
    | "prefer-dependency"
    | "fallback";
}
```

### 10.4 依赖闭包

当 Feature A 依赖 Feature B 时，启用 A 必须同时满足 B。

协商器需要计算依赖闭包。

```text
Feature A
   |
   +---- Feature B
             |
             +---- Feature C
```

最终结果必须包含 A、B、C，或明确拒绝 A。

### 10.5 冲突检测

如果两个 Feature 无法同时启用：

- 根据优先级决定保留对象。
- 根据策略寻找替代 Feature。
- 无法解决时返回协商失败。

不得通过任意删除 Feature 的方式解决冲突。

### 10.6 循环依赖

Feature Dependency Graph 必须是有向无环图。

注册阶段应检测循环依赖。

发现循环时：

- 阻止相关 Feature 注册。
- 返回结构化错误。
- 输出依赖链。
- 不进入正式协商流程。

---

## 11. Feature Negotiation

### 11.1 协商目标

Feature Negotiation 根据当前场景要求和 Capability Report，计算当前 Renderer 可以实际提供的 Feature Set。

### 11.2 输入

```typescript
interface FeatureNegotiationRequest {
  requestId: string;

  requiredFeatures: FeatureRequirement[];

  preferredFeatures?: FeatureRequirement[];

  profile?: CapabilityProfileId;

  constraints?: NegotiationConstraint[];

  fallbackPolicy?: FallbackPolicy;
}
```

### 11.3 Feature Requirement

```typescript
interface FeatureRequirement {
  featureId: string;

  version?: string;

  priority:
    | "critical"
    | "high"
    | "normal"
    | "low";

  parameters?: Record<string, unknown>;

  allowEmulation?: boolean;

  allowPartial?: boolean;
}
```

### 11.4 协商流程

```text
Negotiation Request
        |
Validate Requirements
        |
Load Capability Report
        |
Resolve Feature Dependencies
        |
Evaluate Support Levels
        |
Check Resource Limits
        |
Resolve Conflicts
        |
Apply Fallback Policy
        |
Build Negotiated Feature Set
        |
Validate Final Result
        |
Negotiation Result
```

### 11.5 协商结果

```typescript
interface FeatureNegotiationResult {
  requestId: string;

  reportId: string;

  reportVersion: number;

  status:
    | "success"
    | "partial"
    | "failed";

  negotiatedFeatures: NegotiatedFeature[];

  rejectedFeatures: RejectedFeature[];

  fallbackDecisions: FallbackDecision[];

  resourceAllocation: ResourceAllocationPlan;

  diagnostics: CapabilityDiagnostic[];
}
```

### 11.6 Negotiated Feature

```typescript
interface NegotiatedFeature {
  featureId: string;

  version: string;

  effectiveSupport:
    | "native"
    | "emulated"
    | "partial";

  selectedParameters?: Record<string, unknown>;

  executionStrategy?: string;

  visualDeviation?: VisualDeviation;
}
```

### 11.7 协商成功条件

当所有 Critical Feature 都满足要求时，协商才可以返回 success。

当 Critical Feature 不满足，但允许明确的替代实现时，可以返回 partial。

存在无法满足的 Critical Feature 且没有合法替代策略时，必须返回 failed。

### 11.8 协商结果稳定性

相同的：

- Capability Report。
- Negotiation Request。
- Feature Registry Version。
- Negotiation Policy Version。

应产生确定性的协商结果。

不能依赖不稳定的注册顺序或随机选择。

---

## 12. Degradation 与 Fallback Contract

### 12.1 降级原则

降级是功能实现策略，不是隐藏错误的机制。

任何降级都必须具有明确记录。

### 12.2 降级等级

```text
Native
  |
Emulated
  |
Partial
  |
Fallback
  |
Unsupported
```

上述顺序表示可能的替代方向，不表示所有 Feature 都必须经过每一级。

### 12.3 Fallback Policy

```typescript
interface FallbackPolicy {
  allowNative: boolean;

  allowEmulation: boolean;

  allowPartial: boolean;

  allowVisualDeviation: boolean;

  maxVisualDeviation?: number;

  onUnsupported:
    | "reject"
    | "skip"
    | "substitute";
}
```

### 12.4 Fallback Strategy

```typescript
interface FallbackStrategy {
  strategyId: string;

  featureId: string;

  description: string;

  requiredFeatures: string[];

  estimatedCost?: FeatureCostEstimate;

  visualDeviation?: VisualDeviation;

  constraints?: FeatureConstraint[];
}
```

### 12.5 视觉差异标记

```typescript
interface VisualDeviation {
  level:
    | "none"
    | "minor"
    | "moderate"
    | "significant";

  reasons: string[];

  affectedProperties?: string[];
}
```

### 12.6 禁止静默降级

例如：

- 请求复杂 Blend Mode，但只实现基础 Alpha Composite。
- 请求高质量 Blur，但改为低质量近似。
- 请求特定 Gradient 行为，但替换成近似色带。
- 请求高精度路径，但降低采样精度。

上述变化必须产生诊断记录。

### 12.7 语义一致性

降级后仍必须遵守 Feature 的核心语义契约。

如果无法满足核心语义，不能将其标记为 Emulated。

必须返回 Partial 或 Unsupported。

---

## 13. Capability Profiles

### 13.1 定义

Capability Profile 是一组预定义的 Feature Requirements。

Profile 用于简化常见运行需求，不代表具体 Renderer 后端。

### 13.2 标准 Profile

| Profile | 目标 |
|---|---|
| Basic 2D | 基础二维图形绘制 |
| Advanced 2D | 高级二维效果与组合 |
| GPU Accelerated 2D | GPU 加速二维渲染 |
| Compute Enhanced | 包含 GPU Compute 的计算任务 |
| High Quality | 高视觉质量和较严格的效果要求 |

### 13.3 Basic 2D

要求：

- Geometry Fill。
- Geometry Stroke。
- Basic Path。
- Alpha。
- Basic Text。

允许基础后端实现。

### 13.4 Advanced 2D

增加：

- Gradient。
- Blend。
- Clip。
- Mask。
- Shadow。
- Filter。

允许部分 Feature 使用 Emulated，但必须符合视觉偏差策略。

### 13.5 GPU Accelerated 2D

要求：

- GPU Rendering。
- Buffer Management。
- Texture。
- Shader Pipeline。
- Render Target。

不能仅凭后端名称认定满足要求。

### 13.6 Compute Enhanced

要求：

- Compute Execution。
- GPU Buffer。
- Storage Resource。
- Compute Workgroup。
- 异步执行与资源同步。

### 13.7 High Quality

要求：

- 高精度几何处理。
- 高质量抗锯齿。
- 高质量 Gradient。
- 高质量 Composite。
- 严格色彩与透明度语义。
- 受控的视觉偏差。

### 13.8 Profile 可扩展性

允许用户定义自定义 Profile。

但必须遵循标准 Feature ID 和依赖规则。

---

## 14. 动态能力变化

### 14.1 变化来源

Capability 可能在 Runtime 运行期间发生变化。

例如：

- WebGL Context Lost。
- WebGPU Device Lost。
- GPU 资源分配失败。
- Worker 终止。
- OffscreenCanvas 不可用。
- 内存压力。
- 设备恢复。
- Renderer Backend Switch。

### 14.2 Capability Invalidation

当检测到关键能力变化时，当前 Capability Report 必须失效。

```typescript
interface CapabilityInvalidationEvent {
  reportId: string;

  reportVersion: number;

  reason:
    | "context-lost"
    | "device-lost"
    | "resource-failure"
    | "worker-failure"
    | "environment-change"
    | "manual-refresh";

  timestamp: number;
}
```

### 14.3 重新检测

重新检测后生成新报告。

旧报告不得继续用于创建新的 NegotiatedFeatureSet。

### 14.4 运行时重新协商

重新协商需要：

1. 使旧能力结果失效。
2. 检测当前能力。
3. 生成新 Capability Report。
4. 重新协商 Feature。
5. 判断当前 Scene 是否仍然可执行。
6. 决定继续、降级或切换 Renderer。
7. 生成诊断事件。

### 14.5 事务约束

运行中的能力变化不得导致半更新状态。

新的 Feature Set 必须经过验证后才能提交。

如果重新协商失败，应进入明确的 Runtime 错误或降级状态。

---

## 15. Capability Cache

### 15.1 缓存目标

避免重复执行昂贵的能力检测。

### 15.2 Cache Key

```typescript
interface CapabilityCacheKey {
  providerId: string;

  backendType: string;

  backendVersion?: string;

  contextIdentity?: string;

  deviceIdentity?: string;

  featureRegistryVersion: string;
}
```

### 15.3 缓存范围

| 缓存范围 | 内容 |
|---|---|
| Provider Cache | 静态 Provider 能力 |
| Backend Cache | 后端实现能力 |
| Context Cache | Context 特有能力 |
| Device Cache | 设备特有能力 |
| Runtime Cache | 当前实例预算与运行约束 |

### 15.4 缓存失效

以下情况必须触发相应缓存失效：

- Context Lost。
- Device Lost。
- Renderer Provider 更新。
- Feature Registry 更新。
- Runtime Budget 修改。
- 浏览器环境变化。
- 能力检测结果过期。

### 15.5 跨实例隔离

不得将一个 WebGL Context 或 WebGPU Device 的实例级能力结果直接复用到另一个实例。

静态能力可以共享。

设备和 Context 相关能力必须遵循身份隔离。

---

## 16. 与 Semantic Pipeline 的集成

### 16.1 集成定位

Feature Negotiation 是 Semantic Pipeline 与 Renderer Backend 之间的能力约束层。

六层语义模型不应直接依赖具体 Renderer API。

### 16.2 集成流程

```text
Geometry
   |
Pattern
   |
Layout
   |
Motion
   |
Color
   |
Material
   |
Scene Snapshot
   |
Render Graph
   |
Feature Requirements
   |
Feature Negotiation
   |
Renderer Execution
```

### 16.3 Feature Requirements 来源

Feature Requirements 可以来自：

- Scene Node。
- Material Definition。
- Render Graph Pass。
- Runtime Configuration。
- User Quality Profile。
- Renderer Extension。

### 16.4 语义层约束

Material Layer 可以声明需要的 Blend、Gradient、Shadow 等能力。

Geometry Layer 可以声明路径和几何精度要求。

Color Layer 可以声明色彩空间和输出要求。

但语义层不得直接查询 WebGL Extension 或 GPUDevice。

### 16.5 Pipeline 执行约束

Pipeline 在生成最终 Render Graph 前，应确保必要 Feature 已经完成协商。

无法满足要求时，必须根据策略拒绝、降级或选择其他 Renderer。

---

## 17. 公共 API 设计

### 17.1 Capability Service

```typescript
interface RendererCapabilityService {
  detect(
    provider: RendererProvider,
    context?: CapabilityDetectionContext
  ): Promise<RendererCapabilityReport>;

  getReport(
    reportId: string
  ): RendererCapabilityReport | undefined;

  invalidate(
    reportId: string,
    reason: string
  ): void;

  refresh(
    provider: RendererProvider
  ): Promise<RendererCapabilityReport>;
}
```

### 17.2 Feature Negotiator

```typescript
interface FeatureNegotiator {
  negotiate(
    request: FeatureNegotiationRequest,
    report: RendererCapabilityReport
  ): FeatureNegotiationResult;
}
```

### 17.3 Feature Registry

```typescript
interface FeatureRegistry {
  register(
    descriptor: FeatureDescriptor
  ): void;

  get(
    featureId: string
  ): FeatureDescriptor | undefined;

  list(): FeatureDescriptor[];

  validate(): FeatureRegistryValidationResult;
}
```

### 17.4 Capability Profile Registry

```typescript
interface CapabilityProfileRegistry {
  register(profile: CapabilityProfile): void;

  get(
    profileId: CapabilityProfileId
  ): CapabilityProfile | undefined;

  list(): CapabilityProfile[];
}
```

### 17.5 Profile Model

```typescript
type CapabilityProfileId =
  | "basic-2d"
  | "advanced-2d"
  | "gpu-accelerated-2d"
  | "compute-enhanced"
  | "high-quality";

interface CapabilityProfile {
  profileId: CapabilityProfileId | string;

  version: string;

  requirements: FeatureRequirement[];

  constraints?: NegotiationConstraint[];
}
```

### 17.6 API 设计约束

- Capability Report 必须只读。
- Feature ID 必须稳定。
- 标准接口不得暴露底层 API 对象。
- 检测接口必须支持异步执行。
- 协商结果必须可序列化。
- 失败结果必须包含诊断信息。
- 资源限制不得缺省为虚构的无限值。

---

## 18. Diagnostics 与 Error Model

### 18.1 Capability Diagnostic

```typescript
interface CapabilityDiagnostic {
  code: string;

  severity:
    | "info"
    | "warning"
    | "error";

  featureId?: string;

  message: string;

  details?: Record<string, unknown>;
}
```

### 18.2 错误分类

| 错误码 | 含义 |
|---|---|
| GAE-CAP-001 | Capability Detection Failed |
| GAE-CAP-002 | Context Unavailable |
| GAE-CAP-003 | Device Unavailable |
| GAE-CAP-004 | Capability Report Invalid |
| GAE-CAP-005 | Unknown Feature |
| GAE-CAP-006 | Feature Dependency Missing |
| GAE-CAP-007 | Feature Conflict |
| GAE-CAP-008 | Feature Unsupported |
| GAE-CAP-009 | Resource Limit Exceeded |
| GAE-CAP-010 | Negotiation Failed |
| GAE-CAP-011 | Capability Report Expired |
| GAE-CAP-012 | Capability Changed |
| GAE-CAP-013 | Fallback Not Allowed |
| GAE-CAP-014 | Feature Version Incompatible |

### 18.3 Metrics

应提供以下指标：

- Capability Detection Duration。
- Capability Cache Hit Rate。
- Capability Report Count。
- Feature Negotiation Duration。
- Negotiation Success Rate。
- Feature Rejection Count。
- Fallback Count。
- Emulated Feature Count。
- Resource Limit Rejection Count。
- Capability Invalidation Count。

指标必须能够按 Backend Type、Feature ID 和 Runtime Instance 进行分析。

---

## 19. 测试规范

### 19.1 单元测试

覆盖：

- Feature Descriptor。
- Support Level。
- Feature Dependency。
- Feature Conflict。
- Resource Limit。
- Feature Negotiator。
- Capability Profile。
- Fallback Policy。
- Report Validation。

### 19.2 Provider Contract Test

所有 Renderer Provider 必须通过统一能力契约测试。

测试内容：

- 能力报告结构合法。
- Feature ID 合法。
- Support Level 正确。
- Resource Limit 来源明确。
- 报告版本正确。
- 不支持的能力不被声明为 Native。
- 检测过程不存在资源泄漏。

### 19.3 后端测试

分别验证：

- Canvas2D Capability Detection。
- WebGL Capability Detection。
- WebGPU Capability Detection。

测试必须考虑浏览器和运行环境差异。

### 19.4 协商测试

验证：

- Critical Feature 不满足时正确失败。
- Optional Feature 不满足时正确降级。
- Emulated Feature 受策略控制。
- Partial Feature 检查参数约束。
- Dependency Closure 正确。
- Conflict Resolution 确定。
- 资源限制拒绝正确。

### 19.5 动态能力测试

模拟：

- Context Lost。
- Device Lost。
- Worker Failure。
- Resource Allocation Failure。
- Capability Report Expiration。
- Renderer Switch。

验证旧协商结果不会继续被错误使用。

### 19.6 跨后端一致性测试

相同 Feature Requirements 在不同后端进行协商。

验证：

- Feature 语义一致。
- 支持等级准确。
- 降级信息完整。
- 不支持能力明确拒绝。
- 不产生静默语义变化。

---

## 20. 验收标准

| 编号 | 验收项 | 验收要求 |
|---|---|---|
| RCAP-001 | Capability Model | 建立统一能力领域模型 |
| RCAP-002 | Report Schema | Capability Report 结构完整 |
| RCAP-003 | Report Version | 支持报告版本管理 |
| RCAP-004 | Feature Registry | 支持标准 Feature 注册 |
| RCAP-005 | Feature Taxonomy | 建立统一 Feature 分类 |
| RCAP-006 | Support Level | 支持五种能力等级 |
| RCAP-007 | Capability Detection | 支持分阶段能力检测 |
| RCAP-008 | Detection Safety | 检测无不可控资源副作用 |
| RCAP-009 | Canvas2D Mapping | 支持 Canvas2D 能力映射 |
| RCAP-010 | WebGL Mapping | 支持 WebGL 能力映射 |
| RCAP-011 | WebGPU Mapping | 支持 WebGPU 能力映射 |
| RCAP-012 | Resource Limits | 建立统一资源限制模型 |
| RCAP-013 | Limit Source | 区分硬件、API、安全限制和预算 |
| RCAP-014 | Dependency Graph | 支持 Feature 依赖解析 |
| RCAP-015 | Conflict Resolution | 支持 Feature 冲突处理 |
| RCAP-016 | Negotiation | 支持需求与能力协商 |
| RCAP-017 | Negotiated Set | 生成可验证协商结果 |
| RCAP-018 | Fallback Contract | 建立显式降级契约 |
| RCAP-019 | Visual Deviation | 能够描述视觉偏差 |
| RCAP-020 | Capability Profiles | 提供标准 Profile |
| RCAP-021 | Dynamic Invalidation | 支持动态能力失效 |
| RCAP-022 | Capability Cache | 支持分层能力缓存 |
| RCAP-023 | Pipeline Integration | 与 Semantic Pipeline 集成 |
| RCAP-024 | Diagnostics | 提供结构化诊断 |
| RCAP-025 | Provider Contract Test | Provider 通过能力契约测试 |
| RCAP-026 | Cross-backend Test | 支持跨后端协商一致性测试 |

---

## 21. 分阶段实施计划

### Phase 1：能力模型基础

实现：

- Capability Domain Model。
- RendererCapabilityReport。
- Feature Descriptor。
- Feature Registry。
- Support Level。
- Capability Report Validation。

交付目标：建立统一能力表达模型。

### Phase 2：后端能力检测

实现：

- Canvas2D Detector。
- WebGL Detector。
- WebGPU Detector。
- Resource Limit Detector。
- Capability Cache。
- Report Invalidation。

交付目标：三个后端能够输出标准化能力报告。

### Phase 3：Feature Negotiation

实现：

- Feature Dependency Graph。
- Conflict Resolution。
- Feature Negotiator。
- NegotiatedFeatureSet。
- Capability Profiles。

交付目标：能够根据任务需求计算可执行 Feature 集合。

### Phase 4：降级与动态协商

实现：

- Fallback Strategy。
- Visual Deviation。
- Runtime Capability Invalidation。
- Re-negotiation。
- Diagnostics。

交付目标：能力变化时能够安全降级或重新协商。

### Phase 5：系统集成

实现：

- Runtime Integration。
- Renderer Selector Integration。
- Render Graph Integration。
- Provider Contract Tests。
- Cross-backend Conformance Tests。

交付目标：形成完整的能力检测、协商和 Renderer 选择体系。

---

## 22. 禁止事项

禁止：

1. 将 Renderer Backend 名称直接当作 Capability。
2. 将设备能力等同于 Renderer 已实现能力。
3. 将 Unknown 当作 Native。
4. 将 Partial 当作完整支持。
5. 静默忽略不支持的 Feature。
6. 在通用 API 中直接暴露 GPUDevice 或 WebGL Context。
7. 将 Capability Detection 和 Renderer Selection 合并为一个不可分割模块。
8. 将 Renderer Preference 当作 Feature Requirement。
9. 无限制地分配资源探测硬件上限。
10. 在 Context 或 Device 已失效后继续使用旧报告。
11. 将不同 Context 的能力结果无条件共享。
12. 通过不稳定的注册顺序决定协商结果。
13. 使用未声明的近似算法冒充 Native Feature。
14. 以估算值冒充硬件真实资源限制。
15. 在协商失败后继续执行不满足要求的 Render Graph。

---

## 23. 架构决策记录

### ADR-04-06-001：Capability Detection 与 Feature Negotiation 分离

**决策：** 两者采用独立模块。

理由：能力发现和任务约束求解具有不同的职责、输入和生命周期。

### ADR-04-06-002：采用统一 Feature ID

**决策：** 标准能力使用引擎定义的 Feature ID，后端特有能力使用命名空间扩展。

理由：避免上层直接依赖底层图形 API。

### ADR-04-06-003：采用显式 Support Level

**决策：** Native、Emulated、Partial、Unsupported、Unknown 五级支持模型。

理由：准确表达能力边界，避免错误假设。

### ADR-04-06-004：Capability Report 不可变

**决策：** 每次能力变化产生新的报告版本。

理由：确保协商结果可追踪，并避免并发状态污染。

### ADR-04-06-005：资源限制区分来源

**决策：** 区分 Hardware、API、Engine Policy、Runtime Budget 和 Estimated。

理由：避免将不同性质的限制混淆。

### ADR-04-06-006：降级必须显式

**决策：** 所有非 Native 实现都必须记录支持等级、替代策略和必要的视觉差异。

理由：保障跨后端行为可解释性。

---

## 24. 冻结建议

建议将以下内容作为 GAQ-04-06 的架构基线：

1. 建立统一 Renderer Capability Model。
2. 建立版本化 Capability Report。
3. 建立标准 Feature Taxonomy。
4. 采用五级 Feature Support Level。
5. Capability Detection、Feature Negotiation、Renderer Selection 三者职责分离。
6. 采用标准 Resource Limit 模型。
7. 建立 Feature Dependency 与 Conflict Graph。
8. 建立 NegotiatedFeatureSet。
9. 降级策略必须显式声明。
10. 支持动态能力失效和重新协商。
11. Capability Report 不可变。
12. 与 Runtime、Render Graph 和 Renderer Selector 形成完整集成。

**当前状态：Proposed，等待架构评审与确认。**

---

## 25. 系列进度

GAQ-04 Renderer 治理系列：

| 编号 | 文档 | 状态 |
|---|---|---|
| GAQ-04-01 | Renderer 抽象架构与统一接口规范 | 已生成 |
| GAQ-04-02 | Canvas2D Renderer 架构与实现规范 | 已生成 |
| GAQ-04-03 | WebGL Renderer 架构与实现规范 | 已生成 |
| GAQ-04-04 | WebGPU Renderer 架构与实现规范 | 已生成 |
| GAQ-04-05 | Renderer Selector 与后端选择规范 | 已生成 |
| GAQ-04-06 | Renderer Capability 与特性协商规范 | 已生成 |
| GAQ-04-07 | Renderer 资源管理与生命周期规范 | 待生成 |

**下一篇：GAQ-04-07《Renderer 资源管理与生命周期规范》**

下一篇将统一管理 GPU Buffer、Texture、Shader、Pipeline、Framebuffer、Canvas 资源、临时渲染目标及其跨帧、跨场景和跨 Runtime 的所有权与释放机制。