# GAQ-04-01：Renderer 抽象架构与统一接口规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-04-01 |
| 规范名称 | Renderer 抽象架构与统一接口规范 |
| 所属系列 | GAQ-04：多 Renderer 治理 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Engineering |
| 上游规范 | GAQ-00、GAQ-01、GAQ-03 |
| 关联规范 | GAQ-04-02 至 GAQ-04-10 |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 Renderer 抽象架构、统一接口、后端适配边界、能力声明、生命周期和执行契约。

Renderer 是引擎负责将 Render Execution Plan 转换为实际视觉输出的执行子系统。

引擎应通过统一 Renderer Contract 支持不同渲染后端，而不要求 Runtime、Scene Model、Render Graph 或 Semantic Pipeline 理解各个后端的底层 API。

首期目标后端：

- Canvas2D。
- WebGL。
- WebGPU。

未来允许扩展：

- SVG Renderer。
- Static Image Renderer。
- Server-side Renderer。
- Custom Renderer。
- Experimental Renderer。

本规范重点解决：

1. Renderer 的领域定位与架构边界。
2. Renderer、Renderer Adapter 和 Renderer Backend 的职责划分。
3. Renderer 统一接口与生命周期。
4. Renderer Capability 声明与协商。
5. Renderer 初始化、执行、调整尺寸、恢复和销毁。
6. Render Execution Plan 的统一消费方式。
7. Renderer 与 Runtime、Render Graph、资源管理器的协作。
8. 多 Renderer 实例的隔离和共享策略。
9. 错误处理、降级和可观测性。
10. 后续不同后端规范的统一约束。

本规范只定义公共抽象，不定义 Canvas2D、WebGL 或 WebGPU 的具体实现细节。

## 2. 核心架构原则

### 2.1 Backend Independent

Renderer 公共接口不得依赖某个后端的私有类型。

公共接口不得暴露：

- `CanvasRenderingContext2D`。
- `WebGLRenderingContext`。
- `WebGL2RenderingContext`。
- `GPUDevice`。
- `GPUQueue`。
- `GPUCommandEncoder`。
- `GPUTexture`。
- 后端私有 Shader 类型。

这些对象只能存在于对应 Backend Adapter 内部。

### 2.2 Capability-driven

Renderer 必须主动声明实际支持的能力。

Runtime 和 Render Graph Compiler 不得仅凭 Renderer 名称推断能力。

### 2.3 Lifecycle Explicit

Renderer 必须具有明确的初始化、执行、调整尺寸、暂停、恢复和销毁契约。

不得将 Renderer 的初始化和销毁隐藏在首次绘制操作中。

### 2.4 Execution Plan Based

Renderer 的核心输入是 Render Execution Plan，而不是 Scene Graph。

Renderer 不应重新解析 Scene Domain Model。

### 2.5 Resource Ownership Explicit

Renderer 必须明确资源创建者、持有者、使用者和释放者。

禁止通过隐式引用关系管理 GPU 或 Canvas 资源。

### 2.6 Replaceable Backend

Runtime 应能够在满足兼容条件时替换 Renderer。

Renderer 替换不应要求重建整个 Scene Domain Model。

### 2.7 Consistent Semantics

不同 Renderer 可以采用不同底层实现，但必须遵守统一的绘制语义和结果约束。

## 3. Renderer 架构定位

### 3.1 总体架构

```text
GenerativeArtInstance
        |
        v
Runtime
        |
        v
Render Coordinator
        |
        +-----------------------+
        |                       |
        v                       v
Render Graph Compiler    Renderer Manager
        |                       |
        v                       v
Execution Plan           Renderer Selection
        |                       |
        +-----------+-----------+
                    |
                    v
             Renderer Contract
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Canvas2D   WebGL     WebGPU
       Adapter    Adapter   Adapter
          |         |         |
          v         v         v
       Canvas    WebGL API  WebGPU API
```

### 3.2 Renderer 核心职责

Renderer 负责：

- 接收 Render Execution Plan。
- 执行渲染任务。
- 管理后端执行状态。
- 管理后端资源。
- 提供 Capability。
- 处理后端错误。
- 支持尺寸变化。
- 支持资源恢复。
- 输出执行结果。
- 提供运行时诊断信息。

### 3.3 Renderer 非职责

Renderer 不负责：

- 创建 Scene Node。
- 管理 Scene Graph。
- 执行 Geometry 生成。
- 执行 Pattern 生成。
- 求解 Layout。
- 计算 Motion Timeline。
- 生成 Color Palette。
- 定义 Material 领域模型。
- 构建 Render Graph。
- 决定 Runtime 生命周期。
- 管理用户业务配置。
- 决定应用级渲染策略。

## 4. 核心领域概念

### 4.1 Renderer

Renderer 是统一渲染执行能力的抽象。

```ts
interface Renderer {
  readonly id: string;

  readonly backend: RendererBackend;

  readonly capabilities: RendererCapabilities;

  readonly status: RendererStatus;

  initialize(
    context: RendererInitializationContext
  ): Promise<RendererInitializationResult>;

  execute(
    plan: RenderExecutionPlan,
    context: RenderExecutionContext
  ): Promise<RenderExecutionResult>;

  resize(
    viewport: Viewport
  ): Promise<void>;

  suspend(): Promise<void>;

  resume(): Promise<void>;

  recover(): Promise<RendererRecoveryResult>;

  dispose(): Promise<void>;
}
```

Renderer 是公共契约，不要求所有后端具有相同的底层执行机制。

### 4.2 Renderer Backend

Renderer Backend 表示具体渲染技术。

```ts
type RendererBackend =
  | "canvas2d"
  | "webgl"
  | "webgpu"
  | "svg"
  | "image"
  | "custom";
```

### 4.3 Renderer Adapter

Renderer Adapter 是某个后端对统一 Renderer Contract 的实现。

职责：

- 后端初始化。
- 后端资源创建。
- 执行计划映射。
- 后端命令提交。
- 后端错误转换。
- 后端资源释放。

Renderer Adapter 不应包含应用级 Renderer 选择逻辑。

### 4.4 Renderer Provider

Renderer Provider 负责创建 Renderer 实例。

```ts
interface RendererProvider {
  readonly backend: RendererBackend;

  readonly providerId: string;

  probe(
    request: RendererProbeRequest
  ): Promise<RendererProbeResult>;

  create(
    options: RendererCreateOptions
  ): Promise<Renderer>;
}
```

Provider 不持有具体场景状态。

### 4.5 Renderer Manager

Renderer Manager 管理 Renderer 实例及其生命周期。

```ts
interface RendererManager {
  registerProvider(
    provider: RendererProvider
  ): void;

  create(
    request: RendererCreateRequest
  ): Promise<Renderer>;

  get(
    rendererId: string
  ): Renderer | undefined;

  replace(
    rendererId: string,
    request: RendererCreateRequest
  ): Promise<Renderer>;

  dispose(
    rendererId: string
  ): Promise<void>;

  disposeAll(): Promise<void>;
}
```

Renderer Manager 不负责决定每个 RenderNode 的具体绘制方式。

## 5. Renderer 状态模型

### 5.1 RendererStatus

```ts
type RendererStatus =
  | "created"
  | "initializing"
  | "ready"
  | "executing"
  | "suspended"
  | "recovering"
  | "failed"
  | "disposing"
  | "disposed";
```

### 5.2 状态转换

```text
created
   |
   v
initializing
   |
   +------> failed
   |
   v
ready
   |
   +------> executing
   |            |
   |            v
   |           ready
   |
   +------> suspended
   |            |
   |            v
   |           ready
   |
   +------> recovering
   |            |
   |            +------> ready
   |            |
   |            +------> failed
   |
   v
disposing
   |
   v
disposed
```

### 5.3 状态约束

1. 只有 `ready` 状态允许接收新的正常渲染任务。
2. `executing` 状态允许按后端能力处理并发任务，但必须有明确调度策略。
3. `suspended` 状态不得提交新的渲染任务。
4. `recovering` 状态不得接收普通执行请求。
5. `failed` 状态必须通过恢复或替换操作重新建立可用实例。
6. `disposed` 是终态，不允许重新初始化同一个实例。

## 6. Renderer 初始化契约

### 6.1 RendererInitializationContext

```ts
interface RendererInitializationContext {
  readonly target: RenderTarget;

  readonly viewport: Viewport;

  readonly options: RendererOptions;

  readonly signal?: AbortSignal;
}
```

### 6.2 RenderTarget

```ts
interface RenderTarget {
  readonly targetId: string;

  readonly kind:
    | "canvas"
    | "offscreen-canvas"
    | "external";

  readonly width: number;

  readonly height: number;

  readonly pixelRatio: number;
}
```

RenderTarget 是逻辑目标描述。

具体 DOM Canvas、OffscreenCanvas 或后端上下文的访问方式由对应 Adapter 管理。

### 6.3 RendererOptions

```ts
interface RendererOptions {
  readonly antialias?: boolean;

  readonly alpha?: boolean;

  readonly powerPreference?:
    | "default"
    | "low-power"
    | "high-performance";

  readonly preserveDrawingBuffer?: boolean;

  readonly colorSpace?: RenderColorSpace;

  readonly quality?: RenderQuality;

  readonly extensions?: Readonly<Record<string, unknown>>;
}
```

`extensions` 只能用于明确注册的扩展配置，不得成为绕过公共契约的任意后端参数通道。

### 6.4 初始化结果

```ts
interface RendererInitializationResult {
  readonly rendererId: string;

  readonly backend: RendererBackend;

  readonly capabilities: RendererCapabilities;

  readonly diagnostics: readonly RendererDiagnostic[];
}
```

初始化必须报告实际可用能力，而不是直接返回理论支持能力。

## 7. Renderer Capability 契约

### 7.1 RendererCapabilities

```ts
interface RendererCapabilities {
  readonly rendererId: string;

  readonly backend: RendererBackend;

  readonly features: readonly RendererFeature[];

  readonly limits: RendererLimits;

  readonly qualityLevels: readonly RenderQuality[];

  readonly extensions: readonly string[];
}
```

### 7.2 RendererFeature

```ts
type RendererFeature =
  | "path-rendering"
  | "text-rendering"
  | "gradient"
  | "pattern-fill"
  | "texture"
  | "blend-mode"
  | "mask"
  | "clip"
  | "filter"
  | "offscreen"
  | "instancing"
  | "batch-rendering"
  | "advanced-compositing"
  | "custom-shader"
  | "high-dynamic-range"
  | "worker-execution";
```

### 7.3 RendererLimits

```ts
interface RendererLimits {
  readonly maxTextureSize?: number;

  readonly maxRenderTargetSize?: number;

  readonly maxBufferSize?: number;

  readonly maxBatchSize?: number;

  readonly maxRenderTargets?: number;

  readonly maxVertexAttributes?: number;

  readonly maxSamples?: number;
}
```

未声明的限制不得被当作无限制。

### 7.4 Capability 来源

Capability 可以来自：

- 浏览器 API 能力检测。
- 后端上下文实际初始化结果。
- GPU Adapter 和 Device 查询。
- Renderer 实现本身的限制。
- 用户显式配置。
- 扩展能力注册。

Capability 应区分理论支持、当前可用和当前配置启用。

### 7.5 Capability 版本

Renderer Capability 变化必须生成新的 Capability Identity。

已编译 Execution Plan 必须校验 Capability Identity，防止使用过期能力信息执行。

## 8. Renderer 执行契约

### 8.1 Execute

```ts
execute(
  plan: RenderExecutionPlan,
  context: RenderExecutionContext
): Promise<RenderExecutionResult>;
```

执行前必须校验：

1. Renderer 状态为 Ready。
2. Plan 与 Renderer Capability 兼容。
3. Plan 的资源引用有效。
4. Plan 的 Snapshot Identity 合法。
5. Viewport 与输出目标匹配。
6. 执行请求未被取消。
7. Plan 版本与编译版本一致。

### 8.2 RenderExecutionContext

```ts
interface RenderExecutionContext {
  readonly viewId: string;

  readonly viewport: Viewport;

  readonly frameId: number;

  readonly signal?: AbortSignal;

  readonly quality: RenderQuality;

  readonly timestamp?: number;
}
```

`timestamp` 必须由 Runtime 或调用方提供，不得由不同后端各自生成并作为语义时间依据。

### 8.3 执行结果

```ts
interface RenderExecutionResult {
  readonly success: boolean;

  readonly rendererId: string;

  readonly planId: string;

  readonly snapshotIdentity: SnapshotIdentity;

  readonly frameId: number;

  readonly executedNodeCount: number;

  readonly skippedNodeCount: number;

  readonly diagnostics: readonly RendererDiagnostic[];
}
```

执行结果必须能够追溯到对应 Snapshot 和 Execution Plan。

### 8.4 执行原子性

Renderer 不要求所有后端都具备真正的硬件级原子绘制能力。

但必须定义失败时的输出状态：

- 完整输出。
- 部分输出。
- 输出无效。
- 输出保留上一帧。

Runtime 必须能够识别这些状态，不能将部分输出误认为成功结果。

## 9. Viewport 与尺寸管理

### 9.1 Viewport

```ts
interface Viewport {
  readonly x: number;

  readonly y: number;

  readonly width: number;

  readonly height: number;

  readonly pixelRatio: number;
}
```

### 9.2 Resize

尺寸变化可能导致：

- Canvas Backing Store 变化。
- WebGL Render Target 重建。
- WebGPU Texture 重建。
- 中间资源失效。
- Execution Plan 部分重新编译。

Renderer 必须正确处理资源失效和重新创建。

### 9.3 DPR

Pixel Ratio 必须明确区分：

- Logical Size。
- Physical Size。

物理像素尺寸由逻辑尺寸和 DPR 计算。

Renderer 不得自行改变 Scene World Space 的坐标语义。

## 10. Color Space 与输出语义

### 10.1 RenderColorSpace

```ts
type RenderColorSpace =
  | "srgb"
  | "display-p3"
  | "linear-srgb";
```

### 10.2 色彩处理边界

Renderer 负责：

- 解释 Render Graph 的颜色空间声明。
- 完成必要的后端色彩转换。
- 应用输出色彩空间。
- 保持 Alpha 语义一致。
- 报告不支持的色彩能力。

Color Layer 负责颜色定义、配色和颜色变换。

Renderer 不得自行重新生成 Color Palette。

### 10.3 输出一致性

不同 Renderer 必须遵循统一的：

- Alpha Convention。
- Blend Semantics。
- Color Space。
- Gradient Semantics。
- Output Transform。

具体转换算法由后续 Renderer 专项规范定义。

## 11. Renderer 生命周期管理

### 11.1 创建

Renderer 由 Renderer Provider 创建，Renderer Manager 管理注册和实例。

Runtime 不应直接通过 `new Canvas2DRenderer()` 之类的方式绑定某个后端实现。

### 11.2 暂停

暂停可能由以下事件触发：

- 页面不可见。
- Runtime 暂停。
- 用户主动暂停。
- GPU 资源不可用。
- 输出目标暂时不可用。

暂停时应停止新的执行任务，并按后端能力保留或释放可重建资源。

### 11.3 恢复

恢复过程必须：

1. 检查后端上下文状态。
2. 验证资源有效性。
3. 重建丢失资源。
4. 更新 Capability Identity。
5. 使旧 Execution Plan 失效或重新验证。
6. 恢复正常调度。

### 11.4 销毁

销毁必须：

- 拒绝新任务。
- 取消可取消任务。
- 等待或终止进行中的任务。
- 释放后端资源。
- 清理事件订阅。
- 清理缓存和引用。
- 将状态设置为 `disposed`。

销毁操作应支持重复调用且保持安全。

## 12. Renderer 替换

### 12.1 替换场景

Renderer 替换可能由以下原因触发：

- 后端不可用。
- 用户更改渲染偏好。
- GPU 上下文丢失。
- 性能策略变化。
- 新 Renderer 能力更匹配。
- 当前 Renderer 初始化失败。

### 12.2 替换流程

```text
Current Renderer
       |
       v
Select Replacement
       |
       v
Create New Renderer
       |
       v
Initialize New Renderer
       |
       v
Validate Capabilities
       |
       v
Compile New Execution Plan
       |
       v
Switch Active Renderer
       |
       v
Dispose Old Renderer
```

### 12.3 替换约束

1. 新 Renderer 初始化成功前，旧 Renderer 不应提前销毁。
2. 新 Renderer 必须满足当前 View 的关键能力要求。
3. 替换后必须重新验证 Execution Plan。
4. 不得跨后端直接复用不兼容的物理资源。
5. 替换失败时应保留旧 Renderer 的可用状态。
6. 如果旧 Renderer 已不可恢复，应允许进入明确的降级状态。

### 12.4 替换一致性

Renderer 替换不应改变：

- Scene Snapshot。
- Scene Node Identity。
- Semantic Results。
- Material Definition。
- Geometry Definition。
- View 的逻辑尺寸。
- 用户级渲染配置。

## 13. 多 Renderer 实例管理

### 13.1 实例隔离

每个 Renderer 实例必须拥有独立的：

- Renderer Identity。
- 生命周期状态。
- 执行队列。
- 后端上下文。
- 资源管理器。
- 错误状态。
- Capability Identity。

### 13.2 允许共享的对象

可以共享：

- 不可变 Geometry Data。
- 不可变 Material Definition。
- 逻辑 Texture Source。
- 只读 Scene Snapshot。
- 符合共享规则的 CPU 计算缓存。

### 13.3 禁止直接共享的对象

不同 Renderer 实例不得默认共享：

- GPU Device 私有资源。
- WebGL Context 私有资源。
- Renderer State。
- 可变执行队列。
- 未验证兼容性的 Render Target。

### 13.4 多 View

同一 Runtime 可以管理多个 Renderer 实例，以支持多 View、多输出目标或不同质量配置。

是否共享后端资源由具体 Renderer 和 Resource Manager 决定。

## 14. Renderer 错误模型

### 14.1 RendererError

```ts
interface RendererError {
  readonly code: string;

  readonly category: RendererErrorCategory;

  readonly message: string;

  readonly rendererId: string;

  readonly recoverable: boolean;

  readonly cause?: unknown;

  readonly metadata?: Readonly<Record<string, unknown>>;
}
```

### 14.2 错误类别

```ts
type RendererErrorCategory =
  | "initialization"
  | "capability"
  | "execution"
  | "resource"
  | "context-lost"
  | "device-lost"
  | "timeout"
  | "cancelled"
  | "disposal"
  | "unknown";
```

### 14.3 错误处理策略

| 错误类别 | 默认处理 |
|---|---|
| Initialization | 尝试其他候选后端 |
| Capability | 重新协商或降级 |
| Execution | 记录失败并判断输出有效性 |
| Resource | 尝试重建资源 |
| Context Lost | 尝试恢复或替换 |
| Device Lost | 尝试恢复或替换 |
| Timeout | 取消任务并记录诊断 |
| Cancelled | 正常结束取消流程 |
| Disposal | 记录释放异常并继续清理 |

### 14.4 错误码

| 错误码 | 说明 |
|---|---|
| `GAE-RND-0101` | Renderer Initialization Failed |
| `GAE-RND-0102` | Renderer Not Ready |
| `GAE-RND-0103` | Renderer Capability Mismatch |
| `GAE-RND-0104` | Renderer Execution Failed |
| `GAE-RND-0105` | Renderer Resource Lost |
| `GAE-RND-0106` | Renderer Context Lost |
| `GAE-RND-0107` | Renderer Device Lost |
| `GAE-RND-0108` | Renderer Recovery Failed |
| `GAE-RND-0109` | Renderer Replacement Failed |
| `GAE-RND-0110` | Renderer Plan Version Mismatch |

## 15. 可观测性

Renderer 必须提供结构化诊断信息。

建议指标：

| 指标 | 说明 |
|---|---|
| Initialization Duration | 初始化耗时 |
| Execution Duration | 执行耗时 |
| Frame Duration | 单帧耗时 |
| Submitted Node Count | 提交节点数 |
| Skipped Node Count | 跳过节点数 |
| Resource Allocation Count | 资源分配次数 |
| Resource Reuse Count | 资源复用次数 |
| Recovery Count | 恢复次数 |
| Replacement Count | 替换次数 |
| Execution Failure Count | 执行失败次数 |
| Capability Fallback Count | 能力降级次数 |

诊断信息必须包含 Renderer ID、Backend、Frame ID、Plan ID 和 Snapshot Identity。

不得在每帧正常执行路径中默认输出大量同步日志。

## 16. TypeScript 公共 API 组织

建议公共 API 组织如下：

```text
src/
  renderer/
    contracts/
      renderer.ts
      renderer-provider.ts
      renderer-manager.ts
      renderer-capabilities.ts
      renderer-context.ts
      renderer-errors.ts

    core/
      renderer-manager-impl.ts
      renderer-registry.ts
      renderer-lifecycle.ts
      renderer-selection.ts

    adapters/
      canvas2d/
      webgl/
      webgpu/

    resources/
      renderer-resource-manager.ts
      renderer-resource.ts

    testing/
      renderer-test-adapter.ts
      renderer-conformance.ts
```

以上是目标目录结构，不代表当前代码已具备这些模块。

### 16.1 公共导出

```ts
export type {
  Renderer,
  RendererProvider,
  RendererManager,
  RendererCapabilities,
  RendererOptions,
  RendererBackend,
  RendererStatus,
  RendererFeature,
  RendererError,
  RendererExecutionContext,
};

export {
  createRendererManager,
};
```

具体导出名称在实现阶段应与最终接口统一。

### 16.2 后端私有导出

后端实现可以通过独立子路径导出：

```ts
@regalpine/generative-art/renderer/canvas2d
@regalpine/generative-art/renderer/webgl
@regalpine/generative-art/renderer/webgpu
```

公共入口不应强制加载所有后端依赖。

## 17. 测试规范

### 17.1 Contract Tests

所有 Renderer Adapter 必须通过统一契约测试：

- 初始化。
- 状态转换。
- 执行。
- Resize。
- Suspend。
- Resume。
- Recover。
- Dispose。
- 错误映射。
- Capability 报告。

### 17.2 Lifecycle Tests

测试：

- 重复初始化。
- 初始化失败。
- 初始化取消。
- 执行期间销毁。
- 暂停期间提交任务。
- 恢复失败。
- 重复销毁。
- Renderer 替换失败。

### 17.3 Capability Tests

测试：

- 能力声明正确性。
- 能力限制。
- 不支持能力。
- 降级行为。
- Capability Identity 更新。
- 旧 Execution Plan 失效。

### 17.4 Multi-instance Tests

测试：

- 多 Renderer 并存。
- 多 View。
- 资源隔离。
- 资源共享。
- 一个 Renderer 失败不影响其他实例。
- Renderer 替换。

### 17.5 Semantic Conformance

所有后端必须执行统一测试用例。

至少覆盖：

- Geometry。
- Transform。
- Draw Order。
- Color。
- Material。
- Alpha。
- Blend。
- Clip。
- Mask。
- Composite。

## 18. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| RND-001 | 存在统一 Renderer Contract | P0 |
| RND-002 | Renderer 与 Backend Adapter 分离 | P0 |
| RND-003 | Renderer Provider 可独立注册 | P0 |
| RND-004 | Renderer Manager 管理实例生命周期 | P0 |
| RND-005 | Renderer 不直接依赖 Scene Model | P0 |
| RND-006 | Renderer 消费 Render Execution Plan | P0 |
| RND-007 | Renderer 声明 Capability | P0 |
| RND-008 | Capability 支持实际能力检测 | P0 |
| RND-009 | Renderer 具有完整状态机 | P0 |
| RND-010 | 初始化与销毁契约明确 | P0 |
| RND-011 | 支持执行结果版本追踪 | P0 |
| RND-012 | 支持 Resize | P0 |
| RND-013 | 支持 Suspend 和 Resume | P1 |
| RND-014 | 支持 Recover | P1 |
| RND-015 | 支持 Renderer Replacement | P1 |
| RND-016 | 支持多 Renderer 实例 | P1 |
| RND-017 | 后端私有对象不泄漏到公共 API | P0 |
| RND-018 | 支持统一错误模型 | P0 |
| RND-019 | 支持 Renderer Contract Tests | P0 |
| RND-020 | 支持跨后端语义一致性测试 | P0 |

## 19. 分阶段实施计划

### Phase 1：统一接口

- 定义 Renderer Contract。
- 定义 Renderer Backend。
- 定义 Renderer Capability。
- 定义 Renderer Lifecycle。
- 定义统一错误模型。
- 建立 Mock Renderer。

### Phase 2：Renderer 管理体系

- 实现 Renderer Provider。
- 实现 Renderer Registry。
- 实现 Renderer Manager。
- 实现实例隔离。
- 实现基础生命周期管理。

### Phase 3：Canvas2D 集成

- 实现 Canvas2D Adapter。
- 集成 Render Execution Plan。
- 实现资源管理。
- 建立 Contract Tests。
- 验证 Runtime 解耦。

### Phase 4：GPU 后端接入

- 实现 WebGL Adapter。
- 实现 WebGPU Adapter。
- 建立 Capability 检测。
- 实现基础恢复策略。
- 建立多 Renderer 测试。

### Phase 5：生产级治理

- 实现 Renderer Replacement。
- 实现多 View。
- 完善资源生命周期。
- 建立 Semantic Conformance。
- 建立性能诊断和基准测试。

## 20. 禁止事项

1. 禁止 Runtime 直接依赖具体 Renderer 实现类。
2. 禁止将 Canvas、WebGL 和 WebGPU 类型暴露在统一公共契约中。
3. 禁止 Renderer 直接读取和遍历 Scene Graph。
4. 禁止 Renderer 自行构建 Render Graph。
5. 禁止 Capability 声明与实际执行能力不一致。
6. 禁止 Renderer 在未完成初始化时接收执行任务。
7. 禁止 Renderer 在销毁后继续提交后端命令。
8. 禁止 Renderer 替换时提前释放仍在使用的旧实例资源。
9. 禁止不同 Renderer 实例无条件共享后端资源。
10. 禁止后端错误直接泄漏为 Runtime 的唯一错误语义。
11. 禁止使用过期 Capability 编译结果执行任务。
12. 禁止通过任意扩展参数绕过公共 API 契约。
13. 禁止把 Renderer 选择策略写入 Scene Domain Model。
14. 禁止将后端性能优化等同于改变统一渲染语义。

## 21. 与后续规范的关系

| 规范 | 主要职责 |
|---|---|
| GAQ-04-01 | Renderer 抽象与统一接口 |
| GAQ-04-02 | Canvas2D Renderer 实现 |
| GAQ-04-03 | WebGL Renderer 实现 |
| GAQ-04-04 | WebGPU Renderer 实现 |
| GAQ-04-05 | Renderer Selector |
| GAQ-04-06 | Capability 协商与降级 |
| GAQ-04-07 | Renderer 资源管理 |
| GAQ-04-08 | 跨 Renderer 语义一致性 |
| GAQ-04-09 | Renderer 状态与执行调度 |
| GAQ-04-10 | Renderer 测试与性能基准 |

## 22. 冻结建议

建议冻结以下核心决策：

1. Renderer 是独立的渲染执行子系统。
2. Renderer 通过统一 Contract 接入 Runtime。
3. Renderer Adapter 实现具体后端。
4. Renderer Provider 负责实例创建。
5. Renderer Manager 负责实例管理。
6. Renderer Capability 是执行计划编译的必要输入。
7. Renderer 统一消费 Render Execution Plan。
8. 后端私有对象不得泄漏到公共 API。
9. Renderer 生命周期必须显式管理。
10. Renderer 替换不得改变 Scene Domain Model 和 Semantic Results。

**当前规范状态：Proposed。**

完成接口评审、Canvas2D Adapter 验证和跨后端契约测试设计后，再进入 Frozen 状态。

---

## 附录 A：Renderer 核心抽象关系

```text
                 Renderer Manager
                        |
                        v
                Renderer Registry
                        |
                        v
                Renderer Provider
                        |
                        v
                  Renderer
                        |
             +----------+----------+
             |          |          |
             v          v          v
          Canvas2D    WebGL      WebGPU
          Adapter     Adapter   Adapter
             |          |          |
             v          v          v
          Canvas API  WebGL API  WebGPU API
```

## 附录 B：关键设计边界

| 对象 | 是否属于公共抽象 | 是否包含后端私有状态 |
|---|---|---|
| Renderer | 是 | 否 |
| RendererProvider | 是 | 否 |
| RendererManager | 是 | 否 |
| RendererCapabilities | 是 | 否 |
| RendererExecutionPlan | 是 | 否 |
| Canvas2DAdapter | 后端模块 | 是 |
| WebGLAdapter | 后端模块 | 是 |
| WebGPUAdapter | 后端模块 | 是 |
| GPUDevice | 否 | 是 |
| WebGLContext | 否 | 是 |
| CanvasRenderingContext2D | 否 | 是 |

## 附录 C：核心架构决策

**ADR-RND-001：统一 Renderer Contract**

采用统一 Renderer Contract，隔离 Runtime 与后端实现。

**ADR-RND-002：Capability-driven Compilation**

Renderer Capability 必须参与 Render Execution Plan 编译。

**ADR-RND-003：Explicit Lifecycle**

Renderer 生命周期由 Renderer Manager 和 Runtime 协同管理。

**ADR-RND-004：Backend Encapsulation**

后端私有 API 和资源必须封装在对应 Adapter 内部。

**ADR-RND-005：Replaceable Renderer**

Renderer 必须支持受控替换，不能与 Scene Domain Model 形成强耦合。

