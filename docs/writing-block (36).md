# GAQ-05-06：OffscreenCanvas 与 Worker 渲染执行集成规范

- **规范编号**：GAQ-05-06
- **规范名称**：OffscreenCanvas and Worker Rendering Integration Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-05 Worker 与并行计算治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Worker Runtime、Render Worker、OffscreenCanvas、Canvas2D Renderer、WebGL Renderer、WebGPU Renderer、Frame Scheduler
- **前置规范**：
  - GAQ-04-01 Renderer 抽象架构与统一接口规范
  - GAQ-04-02 Canvas2D Renderer 架构与实现规范
  - GAQ-04-03 WebGL Renderer 架构与实现规范
  - GAQ-04-04 WebGPU Renderer 架构与实现规范
  - GAQ-04-05 Renderer Selector 与后端选择规范
  - GAQ-04-07 Renderer 资源管理与生命周期规范
  - GAQ-04-08 Renderer 执行调度与帧渲染规范
  - GAQ-05-01 Worker Execution Architecture 与 Task Model 规范
  - GAQ-05-02 Worker Message Protocol 与 Serialization Contract 规范
  - GAQ-05-03 Worker Pool、Task Scheduling 与并发控制规范
  - GAQ-05-04 Worker Cancellation、Timeout、Retry 与 Recovery 规范
  - GAQ-05-05 Worker 与 Semantic Pipeline 集成及计算任务分解规范

---

## 1. 规范目标

本规范定义 OffscreenCanvas 与 Worker 渲染执行体系的集成架构。

核心目标：

1. 将部分渲染工作从主线程转移至 Worker。
2. 降低主线程的渲染和计算负担。
3. 支持 Canvas2D、WebGL 和 WebGPU 的 Worker 执行能力。
4. 建立主线程与 Render Worker 之间的统一渲染通信协议。
5. 明确 Canvas 控制权转移和渲染资源所有权。
6. 统一 Frame Scheduling、Viewport、DPR 和 Resize 管理。
7. 支持 Worker 渲染故障检测、恢复和降级。
8. 保证 Worker 渲染与主线程渲染的语义一致性。

本规范不要求所有 Renderer 都必须运行于 Worker，也不要求所有浏览器环境都支持 OffscreenCanvas。

OffscreenCanvas 是可选执行能力，不是 Generative Geometric Art Engine 的基础运行前提。

---

## 2. 核心概念与边界

### 2.1 OffscreenCanvas

`OffscreenCanvas` 是可以脱离 DOM Canvas 元素进行绘制的 Canvas 接口。

它可以在支持该能力的 Worker 环境中使用，适用于：

- Canvas2D 渲染。
- WebGL 渲染。
- 部分浏览器支持的图像处理和离屏绘制。
- 与 ImageBitmap 等图像资源进行协作。

### 2.2 Render Worker

Render Worker 是专门承担渲染执行工作的 Worker 逻辑角色。

它负责：

- 接收渲染任务。
- 接收 Render Graph 或渲染命令。
- 管理其拥有的 Renderer 实例。
- 执行 Frame。
- 管理 Worker 内部渲染资源。
- 返回帧执行状态和诊断信息。

Render Worker 不负责：

- 管理整个 Runtime 生命周期。
- 修改 Scene 主状态。
- 决定语义层业务规则。
- 管理其他 Worker 的任务调度。
- 直接操作主线程 DOM。

### 2.3 Offscreen Rendering

Offscreen Rendering 是一种渲染执行模式，不等同于 OffscreenCanvas。

它可以使用：

- OffscreenCanvas。
- 独立 Canvas Surface。
- GPU Texture。
- ImageBitmap。
- 其他后端私有输出目标。

### 2.4 主要对象边界

| 对象 | 所属边界 |
|---|---|
| HTMLCanvasElement | 主线程 DOM |
| OffscreenCanvas | 渲染执行环境 |
| Render Worker | Worker Runtime |
| Renderer Instance | 对应渲染执行环境 |
| Render Graph | 渲染领域执行图 |
| Frame Descriptor | 帧调度契约 |
| ImageBitmap | 可转移图像资源 |
| GPUDevice | GPU 执行环境 |
| SceneSnapshot | 领域状态快照 |

---

## 3. 总体架构

```text
                       Main Thread
                            |
                            v
                    GenerativeArtInstance
                            |
             +--------------+--------------+
             |                             |
             v                             v
       Scene / Pipeline              Frame Scheduler
             |                             |
             v                             v
        Scene Snapshot                Render Graph
             |                             |
             +--------------+--------------+
                            |
                            v
                    Render Worker Bridge
                            |
                            v
                    Worker Message Protocol
                            |
                            v
                       Render Worker
                            |
             +--------------+--------------+
             |              |              |
             v              v              v
          Canvas2D        WebGL          WebGPU
          Renderer       Renderer       Renderer
             |              |              |
             +--------------+--------------+
                            |
                            v
                    Offscreen Surface
                            |
                            v
                     Frame Execution
                            |
             +--------------+--------------+
             |                             |
             v                             v
        Frame Metrics                 Output Surface
```

### 3.1 Main Thread 职责

- 管理 DOM Canvas。
- 管理 Runtime 生命周期。
- 管理 Scene Snapshot。
- 构建或获取 Render Graph。
- 管理 Frame Scheduler。
- 创建和管理 Render Worker Bridge。
- 处理用户交互。
- 管理 Worker 的初始化、关闭和故障恢复。
- 验证 Worker 返回的状态和结果。

### 3.2 Render Worker 职责

- 接收初始化消息。
- 接收 OffscreenCanvas 或其他输出资源。
- 初始化 Renderer。
- 接收 Frame Descriptor。
- 执行 Render Graph。
- 管理 Worker 内部 Renderer 资源。
- 返回 Frame Completion 和 Diagnostics。
- 处理 Resize、Suspend、Resume、Dispose。

### 3.3 架构边界

主线程不应在每一帧都向 Worker 发送大量逐对象绘制消息。

优先传递：

- 不可变 Render Graph。
- 紧凑型 Render Command Buffer。
- 版本化资源引用。
- 帧级配置。
- 增量变化描述。

避免将 Worker 通信退化为逐绘制指令的高频 RPC。

---

## 4. Worker Rendering Execution Mode

### 4.1 执行模式

```ts
type WorkerRenderingMode =
  | "main-thread"
  | "offscreen-worker"
  | "hybrid"
  | "auto";
```

| 模式 | 说明 |
|---|---|
| main-thread | 所有渲染在主线程执行 |
| offscreen-worker | 渲染主要在 Render Worker 执行 |
| hybrid | 根据渲染阶段和能力分配执行环境 |
| auto | 由运行时能力和成本模型选择 |

### 4.2 默认策略

默认建议采用 `auto`。

当 OffscreenCanvas 或对应后端能力不可用时，必须能够退回主线程渲染。

### 4.3 Hybrid 模式

Hybrid 模式可以将不同任务放在不同环境：

| 任务 | 执行环境 |
|---|---|
| Scene Interaction | Main Thread |
| Semantic Pipeline | Main Thread / Compute Worker |
| Render Graph Compilation | Main Thread / Compute Worker |
| Canvas2D Draw | Main Thread / Render Worker |
| WebGL Draw | Main Thread / Render Worker |
| WebGPU Command Encoding | Main Thread / Render Worker |
| Frame Presentation | 由输出目标和浏览器机制决定 |

不得假设所有阶段都适合迁移到 Worker。

---

## 5. OffscreenCanvas 能力检测

### 5.1 能力模型

```ts
interface OffscreenCanvasCapability {
  available: boolean;

  transferable: boolean;

  canvas2D: boolean;

  webGL: boolean;

  webGL2: boolean;

  webGPU: boolean;

  imageBitmapTransfer: boolean;

  workerResize: boolean;

  workerAnimationFrame: boolean;
}
```

能力报告必须区分：

- API 是否存在。
- 是否允许在当前 Worker 环境创建上下文。
- 是否成功初始化。
- 实际 Renderer 能力是否满足要求。

### 5.2 检测原则

不得仅通过以下方式判断 Worker 渲染能力：

- User Agent 字符串。
- 浏览器品牌。
- 浏览器版本。
- 单一全局 API 存在性。

必须使用实际能力检测和必要的初始化探测。

### 5.3 能力矩阵

| 能力 | 检测方式 | 处理策略 |
|---|---|---|
| OffscreenCanvas | API 检测及创建测试 | 不支持则回退 |
| Transferable Canvas | 转移能力测试 | 不支持则使用其他模式 |
| 2D Context | 实际获取上下文 | 不支持则拒绝该后端 |
| WebGL | 实际创建 Context | 不支持则选择其他后端 |
| WebGL2 | 实际创建 Context | 按要求降级 |
| WebGPU | Worker 环境下实际初始化 | 不支持则回退 |
| ImageBitmap | 创建及传递测试 | 不支持则替代传输 |

### 5.4 Capability Profile

```ts
interface WorkerRenderingProfile {
  workerAvailable: boolean;

  offscreenCanvasAvailable: boolean;

  supportedBackends: Array<
    "canvas2d" | "webgl" | "webgpu"
  >;

  transferableCanvas: boolean;

  maxCanvasSize?: {
    width: number;
    height: number;
  };

  limitations: string[];
}
```

具体资源限制必须来源于实际检测或可靠的运行环境数据。

---

## 6. Canvas 控制权转移

### 6.1 基本规则

当主线程将 `HTMLCanvasElement` 转换为 `OffscreenCanvas` 并转移到 Worker 后，主线程不再拥有该 Canvas 的正常绘制控制权。

典型流程：

```ts
const offscreen =
  canvas.transferControlToOffscreen();

worker.postMessage(
  {
    type: "INIT_RENDERER",
    canvas: offscreen,
  },
  [offscreen]
);
```

上述示例仅展示基本浏览器 API 用法，实际传输必须使用 GAQ-05-02 定义的版本化消息 Envelope。

### 6.2 转移约束

1. 一个 HTMLCanvasElement 只能按浏览器规定的生命周期执行控制权转移。
2. 转移后主线程不得继续使用原 Canvas 的上下文执行绘制。
3. 同一个 Canvas 不得重复转移。
4. 转移失败必须产生明确错误。
5. 转移成功后必须记录 Canvas 与 Worker 的所有权关系。
6. Worker 初始化失败后，不得假定原 Canvas 可以恢复为可自由绘制状态。

### 6.3 Canvas Ownership

```ts
type CanvasOwnershipState =
  | "main-thread-owned"
  | "transfer-pending"
  | "worker-owned"
  | "disposed"
  | "lost";
```

### 6.4 转移失败处理

如果转移失败：

- 记录具体失败原因。
- 保留主线程渲染路径。
- 不得重复执行已经成功的转移动作。
- 根据浏览器限制决定是否创建新的 Canvas。
- 不得通过非法方式重新获取已经转移的上下文。

### 6.5 重新创建 Canvas

在 Worker 渲染失败后，如果原 Canvas 无法重新接管，应允许上层 Adapter 创建新的 Canvas 元素并重新初始化渲染环境。

该操作由 Runtime 与 UI Adapter 协调，不由 Render Worker 直接操作 DOM。

---

## 7. Render Worker 生命周期

### 7.1 状态模型

```ts
type RenderWorkerState =
  | "created"
  | "initializing"
  | "ready"
  | "rendering"
  | "suspended"
  | "recovering"
  | "failed"
  | "disposing"
  | "disposed";
```

### 7.2 生命周期流程

```text
Created
   |
   v
Initializing
   |
   v
Ready
   |
   v
Rendering <------+
   |             |
   v             |
Suspended        |
   |             |
   v             |
Ready -----------+
   |
   v
Disposing
   |
   v
Disposed
```

### 7.3 初始化流程

1. 创建 Worker。
2. 建立 Message Channel。
3. 发送初始化消息。
4. 转移 OffscreenCanvas。
5. 初始化 Renderer Provider。
6. 检查后端能力。
7. 创建 Renderer Instance。
8. 创建资源管理器。
9. 返回 READY。
10. 注册到 Render Worker Manager。

### 7.4 初始化失败

初始化失败必须：

- 终止初始化过程。
- 清理已经创建的资源。
- 释放消息通道。
- 标记 Worker 为 failed。
- 通知 Runtime。
- 启动后端回退或主线程恢复流程。

### 7.5 生命周期所有权

Render Worker Manager 负责 Worker 的创建和销毁。

Renderer Instance 负责具体后端资源。

Runtime 负责整体协调。

不得让 Renderer Instance 自行销毁不属于它的 Worker。

---

## 8. Worker Rendering Message Protocol

### 8.1 消息类型

```ts
type RenderWorkerMessageType =
  | "INIT"
  | "READY"
  | "INIT_FAILED"
  | "CONFIGURE"
  | "RESIZE"
  | "RENDER_FRAME"
  | "FRAME_ACCEPTED"
  | "FRAME_COMPLETED"
  | "FRAME_FAILED"
  | "CANCEL_FRAME"
  | "SUSPEND"
  | "RESUME"
  | "RECOVER"
  | "DISPOSE"
  | "DISPOSED"
  | "DIAGNOSTICS";
```

### 8.2 消息 Envelope

所有消息继承 GAQ-05-02 定义的通用 Envelope。

```ts
interface RenderWorkerEnvelope {
  protocolVersion: string;

  messageType: RenderWorkerMessageType;

  messageId: string;

  correlationId: string;

  runtimeGeneration: number;

  workerGeneration: number;

  timestamp: number;

  payload: unknown;
}
```

### 8.3 INIT

```ts
interface RenderWorkerInitPayload {
  backendPreference:
    | "auto"
    | "canvas2d"
    | "webgl"
    | "webgpu";

  canvasTransferred: boolean;

  initialSize: {
    width: number;
    height: number;
  };

  devicePixelRatio: number;

  rendererOptions: Record<string, unknown>;
}
```

### 8.4 RENDER_FRAME

```ts
interface RenderFramePayload {
  frameId: string;

  graphId: string;

  graphVersion: string;

  snapshotId: string;

  snapshotRevision: number;

  viewport: ViewportDescriptor;

  timing: FrameTimingDescriptor;

  renderData: unknown;
}
```

### 8.5 FRAME_COMPLETED

```ts
interface RenderFrameCompletedPayload {
  frameId: string;

  graphVersion: string;

  startedAt: number;

  completedAt: number;

  cpuDurationMs?: number;

  gpuDurationMs?: number;

  presentationStatus:
    | "submitted"
    | "completed"
    | "unknown";
}
```

### 8.6 协议约束

- 消息必须携带协议版本。
- 消息必须携带 Runtime Generation。
- 帧消息必须携带 Frame ID。
- 响应必须能关联原始请求。
- 不允许依赖消息到达时间决定业务顺序。
- Worker 不得重复确认同一 Frame 的完成。
- 过期 Frame 必须拒绝提交或标记 Superseded。

---

## 9. Render Graph 传输与执行

### 9.1 传输原则

主线程应传递可序列化的 Render Graph 表示或专用 Render Command Buffer。

不得直接传递包含函数、闭包、DOM 对象或 Renderer Instance 的图对象。

### 9.2 Render Graph DTO

```ts
interface RenderGraphDTO {
  graphId: string;

  graphVersion: string;

  snapshotId: string;

  passes: RenderPassDTO[];

  resources: RenderResourceReference[];

  output: RenderOutputDescriptor;
}
```

### 9.3 Graph Transfer Mode

```ts
type RenderGraphTransferMode =
  | "full"
  | "incremental"
  | "reference";
```

- full：传输完整图。
- incremental：传输图变化。
- reference：传输资源引用或已存在的图版本。

### 9.4 Graph Version

Worker 必须维护已接收的 Graph Version。

Incremental 更新必须验证其 Base Graph Version。

如果版本不匹配，应请求完整 Graph，而不是在未知状态下应用增量变化。

### 9.5 Graph Execution

Render Worker 负责：

1. 验证 Graph DTO。
2. 验证依赖和资源引用。
3. 编译后端执行计划。
4. 分配必要资源。
5. 执行 Pass。
6. 收集 Frame Metrics。
7. 返回执行状态。

Render Worker 不负责重新解释 Geometry、Pattern、Layout 等领域语义。

---

## 10. Canvas2D Worker Rendering

### 10.1 适用范围

Canvas2D Worker Rendering 适合：

- 大量路径绘制。
- 大规模几何对象绘制。
- 复杂静态场景。
- 批量图像合成。
- 不依赖主线程 DOM 的渲染任务。

### 10.2 Renderer 初始化

Worker 内部通过 Canvas2D Renderer Provider 创建 Renderer。

```ts
interface Canvas2DWorkerOptions {
  alpha?: boolean;

  desynchronized?: boolean;

  colorSpace?: PredefinedColorSpace;
}
```

实际支持情况由浏览器和 Canvas2D 实现决定。

### 10.3 绘制约束

Canvas2D Worker 必须遵守 GAQ-04-02：

- Canvas State Manager。
- Geometry Adapter。
- Material Adapter。
- Resource Manager。
- Draw Batching。
- Dirty Region。
- Diagnostics。

### 10.4 字体资源

Worker 需要显式处理字体可用性和加载状态。

不得假设主线程已加载的字体在 Worker 中立即可用。

### 10.5 图像资源

图像资源应通过 ImageBitmap 或明确的资源传输协议提供。

跨域限制、解码状态和资源所有权必须由资源管理器处理。

---

## 11. WebGL Worker Rendering

### 11.1 适用范围

在支持 OffscreenCanvas WebGL Context 的环境中，可以在 Render Worker 内创建 WebGL 或 WebGL2 Context。

### 11.2 初始化流程

1. 接收 OffscreenCanvas。
2. 创建 WebGL Context。
3. 初始化 Context State。
4. 初始化 Shader Program。
5. 初始化 Buffer 和 Texture 管理器。
6. 初始化 Framebuffer。
7. 验证必要能力。
8. 返回 READY。

### 11.3 资源管理

WebGL 资源必须由 Worker 内 Renderer Resource Manager 管理。

包括：

- Buffer。
- Vertex Array。
- Shader。
- Program。
- Texture。
- Framebuffer。
- Renderbuffer。

### 11.4 Context Lost

发生 Context Lost 时：

- 暂停 Frame 执行。
- 标记 Worker Renderer 为不可用。
- 通知主线程。
- 根据恢复策略尝试重建 Context。
- 无法恢复时进入 Renderer Fallback。

### 11.5 限制

WebGL Worker Rendering 不意味着所有 WebGL 扩展、设备能力和性能特征都与主线程完全相同。

必须通过 Capability Detection 验证。

---

## 12. WebGPU Worker Rendering

### 12.1 能力边界

WebGPU 的可用性取决于浏览器、设备和 Worker 执行环境。

不得将 WebGPU 在 Worker 中可用视为所有浏览器的普遍保证。

### 12.2 初始化

```ts
interface WebGPUWorkerContext {
  adapter?: GPUAdapter;

  device?: GPUDevice;

  queue?: GPUQueue;
}
```

实际对象由 Worker 内部创建和管理。

### 12.3 资源管理

Worker 需要管理：

- GPUAdapter。
- GPUDevice。
- GPUQueue。
- GPUBuffer。
- GPUTexture。
- GPUBindGroup。
- GPURenderPipeline。
- GPUComputePipeline。

资源管理必须遵守 GAQ-04-04。

### 12.4 Device Lost

当 GPUDevice 进入 Lost 状态时：

1. 停止新的 GPU 任务。
2. 记录 Device Lost 原因。
3. 使依赖旧 Device 的资源失效。
4. 通知主线程。
5. 尝试重新获取 Adapter 和 Device。
6. 重建资源。
7. 恢复执行或触发后端降级。

不得将旧 Device 上的资源句柄直接用于新 Device。

### 12.5 GPU 完成语义

必须区分：

- Command Encoding Completed。
- Queue Submitted。
- GPU Work Completed。
- Presentation Completed。

Worker 收到帧执行完成消息，不应被误认为显示器已经完成呈现。

---

## 13. Frame Scheduling 与 Worker 同步

### 13.1 帧调度职责

主线程 Frame Scheduler 负责：

- 接收动画和场景更新请求。
- 生成 Frame Descriptor。
- 控制待执行帧数量。
- 合并过期请求。
- 管理 Latest-wins。
- 协调 Runtime 生命周期。

Render Worker 负责：

- 接收帧。
- 执行帧。
- 返回帧状态。
- 报告执行指标。

### 13.2 Frame Descriptor

```ts
interface WorkerFrameDescriptor {
  frameId: string;

  runtimeGeneration: number;

  graphVersion: string;

  snapshotRevision: number;

  frameIndex: number;

  timestamp: number;

  deltaTime: number;

  viewportVersion: number;
}
```

### 13.3 帧队列

Worker 侧不得无限积累待渲染帧。

应使用有界队列，并明确：

- 最大待处理帧数。
- 是否允许替换旧帧。
- 是否支持帧取消。
- 是否支持优先级。
- 是否支持背压通知。

### 13.4 Latest-wins

对于实时预览场景，建议保留最新有效帧。

如果 Worker 正在执行旧帧：

- 可以请求协作式取消。
- 可以标记旧帧为 Superseded。
- 不允许旧帧覆盖更新后的图形状态。

### 13.5 时间同步

Frame Timing 必须明确使用的时间基准。

主线程和 Worker 不得各自生成互不一致的动画时间轴。

动画采样时间应由统一的 Frame Descriptor 传递。

### 13.6 requestAnimationFrame

Worker 环境中的 `requestAnimationFrame` 支持情况应通过能力检测决定。

默认由主线程 Frame Scheduler 驱动 Render Worker。

只有经过验证且具备明确调度策略时，才允许 Worker 自主调度动画帧。

---

## 14. Viewport、Resize 与 DPR

### 14.1 Viewport Descriptor

```ts
interface ViewportDescriptor {
  width: number;

  height: number;

  pixelWidth: number;

  pixelHeight: number;

  devicePixelRatio: number;

  viewportVersion: number;
}
```

### 14.2 Resize 流程

```text
Main Thread Resize
        |
        v
Calculate Logical Size
        |
        v
Calculate Physical Size
        |
        v
Increment Viewport Version
        |
        v
Send RESIZE
        |
        v
Worker Updates Surface
        |
        v
Invalidate View-dependent Resources
        |
        v
Return RESIZE ACK
```

### 14.3 DPR 规则

物理像素尺寸：

\[
W_p = W_l \times DPR
\]

\[
H_p = H_l \times DPR
\]

其中：

- \(W_l\)、\(H_l\)：逻辑尺寸。
- \(W_p\)、\(H_p\)：物理尺寸。

实际尺寸必须进行整数化和最大尺寸约束检查。

### 14.4 Resize 竞态

如果连续发生多次 Resize：

- 可以合并尚未处理的 Resize。
- Worker 应优先处理最新版本。
- 旧 Viewport Version 的 Frame 必须失效或重新规划。

### 14.5 零尺寸处理

Canvas 宽度或高度为零时：

- 不应执行无意义的完整渲染。
- 可以进入 Suspended 状态。
- 尺寸恢复后重新初始化必要的 View-dependent 状态。

---

## 15. Transferable Resource 管理

### 15.1 资源类型

重点管理：

- OffscreenCanvas。
- ImageBitmap。
- ArrayBuffer。
- MessagePort。
- 适用环境中的其他 Transferable 对象。

### 15.2 所有权转移

Transferable 对象在转移后，发送端不能继续假定原对象仍然可用。

资源管理器必须记录：

- Resource ID。
- Owner ID。
- Transfer State。
- Target Worker。
- Resource Generation。
- Release State。

### 15.3 ImageBitmap

ImageBitmap 可以作为渲染资源传递。

使用结束后必须明确由谁调用 `close()` 释放资源。

### 15.4 资源生命周期

```text
Created
   |
   v
Registered
   |
   v
Transfer Pending
   |
   v
Transferred
   |
   v
In Use
   |
   v
Released
```

### 15.5 Worker 崩溃

Worker 崩溃后，主线程必须检查：

- 已转移资源。
- 未确认资源。
- 待返回资源。
- Worker 私有缓存。
- 图像和 GPU 资源。

不能假设 Worker 终止会自动完成所有应用层资源清理。

---

## 16. Worker Render Diagnostics

### 16.1 基础指标

- Worker Initialization Duration。
- Renderer Initialization Duration。
- Frame Queue Length。
- Frame Dispatch Latency。
- Frame Execution Duration。
- Frame Completion Latency。
- Graph Transfer Duration。
- Resource Transfer Duration。
- Resize Latency。
- Worker Utilization。

### 16.2 帧指标

必须区分：

| 指标 | 含义 |
|---|---|
| Dispatch Time | 主线程发送任务耗时 |
| Queue Wait | Worker 等待执行耗时 |
| CPU Execution | CPU 执行耗时 |
| GPU Submission | GPU 命令提交耗时 |
| GPU Completion | GPU 执行完成耗时 |
| Presentation | 浏览器呈现状态 |

如果浏览器无法提供精确 GPU 或 Presentation 指标，应标记为 unavailable，而不是使用 CPU 耗时替代。

### 16.3 Debug Mode

建议支持：

- Worker State。
- Renderer Backend。
- Canvas Ownership。
- Frame Queue。
- Graph Version。
- Viewport Version。
- GPU Device State。
- Resource Count。
- Recovery History。

---

## 17. 故障恢复与降级

### 17.1 故障类型

- Worker 初始化失败。
- OffscreenCanvas 转移失败。
- Renderer 初始化失败。
- Worker 无响应。
- WebGL Context Lost。
- WebGPU Device Lost。
- Frame 执行失败。
- 消息协议错误。
- 资源传输失败。
- Worker Crash。

### 17.2 恢复策略

```text
Render Worker Failure
         |
         v
Mark Renderer Unhealthy
         |
         v
Stop New Frames
         |
         v
Cancel Pending Frames
         |
         v
Cleanup Worker Resources
         |
         v
Attempt Recovery
         |
    +----+----+
    |         |
    v         v
 Success    Failure
    |         |
    v         v
 Resume    Select Fallback
              |
        +-----+------+
        |            |
        v            v
     WebGL/2D     Main Thread
        |            |
        +-----+------+
              |
              v
       Recreate Surface
```

### 17.3 Fallback 顺序

Fallback 顺序必须由 Renderer Selector 决定，不能在 Render Worker 内硬编码。

可选候选：

- WebGPU Worker。
- WebGL Worker。
- Canvas2D Worker。
- WebGPU Main Thread。
- WebGL Main Thread。
- Canvas2D Main Thread。

候选是否可用由能力检测和用户偏好共同决定。

### 17.4 Canvas 重建

由于 Canvas 控制权已经转移，故障后可能需要创建新的 HTMLCanvasElement。

重建过程必须由 Runtime 和 Adapter 协调。

### 17.5 恢复后的状态

恢复后必须重新验证：

- Scene Snapshot。
- Render Graph Version。
- Runtime Generation。
- Viewport Version。
- Renderer Capability。
- Resource Availability。

旧 Worker 的结果不得进入新 Renderer 的执行上下文。

---

## 18. 安全与资源限制

### 18.1 内存预算

必须控制：

- Canvas Surface 内存。
- ImageBitmap 内存。
- Texture 内存。
- Buffer 内存。
- Render Graph 数据。
- Frame Queue。
- Worker 内部缓存。

### 18.2 输入验证

Worker 接收 Render Graph 和资源引用后必须验证：

- Schema。
- 数据长度。
- 资源 ID。
- 尺寸上限。
- 数值有效性。
- 图依赖。
- 协议版本。

### 18.3 消息背压

当 Worker 无法及时处理 Frame 时，主线程必须控制消息发送速率。

不得无限发送 Frame 消息导致内存持续增长。

### 18.4 资源隔离

不同 Runtime Instance 的 Render Worker 和资源不得默认共享可变状态。

资源共享必须通过明确的共享所有权契约。

---

## 19. 测试与验证

### 19.1 Capability Tests

- OffscreenCanvas API 存在性。
- Worker 内创建 OffscreenCanvas。
- Canvas Transfer。
- Canvas2D Context。
- WebGL Context。
- WebGL2 Context。
- WebGPU 初始化。
- ImageBitmap Transfer。
- Worker Resize。
- Worker Animation Frame。

### 19.2 Lifecycle Tests

- 正常初始化。
- 初始化失败。
- 正常渲染。
- Suspend。
- Resume。
- Dispose。
- 重复 Dispose。
- Worker Crash。
- Worker Rebuild。

### 19.3 Frame Tests

- 单帧执行。
- 连续帧执行。
- Latest-wins。
- Frame Cancellation。
- Frame Queue Backpressure。
- 结果乱序。
- 旧帧结果拒绝。
- Resize 与 Frame 并发。

### 19.4 Resource Tests

- OffscreenCanvas 转移。
- ImageBitmap 转移和释放。
- ArrayBuffer 转移。
- Worker 终止后的资源清理。
- GPU 资源释放。
- 资源重复释放。
- 多 Runtime 隔离。

### 19.5 Renderer Conformance Tests

同一 Render Graph 分别使用：

- Canvas2D Main Thread。
- Canvas2D Worker。
- WebGL Main Thread。
- WebGL Worker。
- WebGPU Main Thread。
- WebGPU Worker。

比较语义输出、像素输出和视觉输出。

测试必须根据各后端支持能力设置合理的 Conformance Level。

### 19.6 Browser Matrix

必须覆盖：

- 支持 OffscreenCanvas 的浏览器。
- 不支持相关 Worker 渲染能力的浏览器。
- WebGL 可用但 WebGPU 不可用的环境。
- Worker 初始化失败环境。
- GPU Context Lost 环境。
- 资源受限环境。

### 19.7 Performance Tests

比较：

- 主线程渲染耗时。
- Worker 渲染耗时。
- 消息传输耗时。
- Render Graph 序列化耗时。
- 帧延迟。
- 主线程阻塞时间。
- 内存增长。
- 帧率稳定性。

不得预设 Worker Rendering 一定比 Main Thread Rendering 更快。

---

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WOR-001 | 建立 OffscreenCanvas 能力检测 | P0 |
| WOR-002 | 建立 Render Worker 生命周期模型 | P0 |
| WOR-003 | 支持 Worker 初始化和握手 | P0 |
| WOR-004 | 支持 OffscreenCanvas Transfer | P0 |
| WOR-005 | 建立 Canvas Ownership 状态 | P0 |
| WOR-006 | 支持 Canvas2D Worker Rendering | P0 |
| WOR-007 | 支持 WebGL Worker Rendering | P1 |
| WOR-008 | 支持 WebGPU Worker Rendering 能力探测 | P1 |
| WOR-009 | 建立统一 Render Worker Protocol | P0 |
| WOR-010 | 支持 Render Graph DTO | P0 |
| WOR-011 | 支持 Graph Version 校验 | P0 |
| WOR-012 | 支持 Frame Descriptor | P0 |
| WOR-013 | 支持 Worker Frame Scheduling | P0 |
| WOR-014 | 支持有界 Frame Queue | P0 |
| WOR-015 | 支持 Latest-wins | P1 |
| WOR-016 | 支持 Frame Cancellation | P1 |
| WOR-017 | 支持 Resize 同步 | P0 |
| WOR-018 | 支持 DPR 和 Viewport Version | P0 |
| WOR-019 | 支持 ImageBitmap Transfer | P1 |
| WOR-020 | 支持资源所有权管理 | P0 |
| WOR-021 | 支持 Worker Suspend/Resume | P1 |
| WOR-022 | 支持 Worker 故障检测 | P0 |
| WOR-023 | 支持 Worker Recovery | P1 |
| WOR-024 | 支持 Renderer Fallback | P0 |
| WOR-025 | 支持 Canvas Surface 重建 | P1 |
| WOR-026 | 支持 Frame Diagnostics | P1 |
| WOR-027 | 支持跨执行环境语义一致性测试 | P0 |
| WOR-028 | 支持跨浏览器能力测试 | P0 |
| WOR-029 | 支持 Worker Resource Cleanup | P0 |
| WOR-030 | 支持 Runtime Dispose 集成 | P0 |

---

## 21. 分阶段实施计划

### Phase 1：OffscreenCanvas Foundation

交付：

- OffscreenCanvas Capability Detection。
- Canvas Ownership。
- Transfer 流程。
- Worker 初始化协议。

验收：支持环境能够将 Canvas 控制权转移至 Worker 并完成初始化。

### Phase 2：Canvas2D Worker Rendering

交付：

- Canvas2D Render Worker。
- Canvas2D Renderer Provider 集成。
- Render Graph DTO。
- Frame Execution。

验收：Canvas2D 可以在 Worker 内执行完整渲染任务。

### Phase 3：Frame Scheduling Integration

交付：

- Render Worker Bridge。
- Frame Descriptor。
- Frame Queue。
- Latest-wins。
- Resize 和 DPR 同步。

验收：主线程能够可靠地调度 Worker 帧执行。

### Phase 4：GPU Backend Integration

交付：

- WebGL Worker Renderer。
- WebGPU Worker Capability Detection。
- GPU Resource Management。
- Context/Device Lost 处理。

验收：支持环境能够在 Worker 中使用相应 GPU 后端。

### Phase 5：Recovery and Fallback

交付：

- Worker Failure Detection。
- Worker Rebuild。
- Renderer Fallback。
- Canvas Surface Recreate。
- Resource Cleanup。

验收：Worker 渲染失败后 Runtime 能够恢复或降级。

### Phase 6：Performance and Conformance

交付：

- Worker Rendering Benchmark。
- Frame Diagnostics。
- Cross-browser Tests。
- Renderer Conformance Tests。
- Resource Leak Tests。

验收：Worker 渲染具备可量化性能和可验证一致性。

---

## 22. 禁止事项

1. 禁止将 OffscreenCanvas 作为所有浏览器的必备能力。
2. 禁止假设所有 GPU 后端都支持 Worker 执行。
3. 禁止在 Canvas 转移后继续使用原主线程上下文绘制。
4. 禁止重复转移同一个 Canvas。
5. 禁止将 Renderer Instance 直接传递给 Worker。
6. 禁止将 DOM Element 传递给普通 Worker。
7. 禁止逐对象发送高频绘制 RPC。
8. 禁止无限积累 Frame 消息。
9. 禁止让 Worker 自行修改 Scene 主状态。
10. 禁止忽略 Render Graph Version。
11. 禁止将 Frame Submitted 等同于 Presentation Completed。
12. 禁止忽略 DPR 和物理像素尺寸。
13. 禁止在 Resize 竞态中提交过期 Frame。
14. 禁止将旧 GPU Device 的资源用于新 Device。
15. 禁止在 Worker 崩溃后假定资源自动完成清理。
16. 禁止将 ImageBitmap 等 Transferable 资源视为永久可用。
17. 禁止将 Worker Rendering 默认视为性能更优。
18. 禁止在能力不满足时静默违反 Renderer Preference。
19. 禁止在 Renderer 恢复后跳过 Snapshot 和 Graph Version 验证。
20. 禁止让 Worker 生命周期绕过 Runtime 和 Renderer Manager。

---

## 23. 架构决策记录

### ADR-WOR-001：OffscreenCanvas 是可选能力

**决策**：OffscreenCanvas 不作为基础运行时依赖。

**理由**：不同浏览器和执行环境支持程度存在差异。

### ADR-WOR-002：Render Worker 是独立执行角色

**决策**：Render Worker 与普通 Compute Worker 在逻辑职责上分离。

**理由**：渲染任务具有独立的资源、帧调度和生命周期要求。

### ADR-WOR-003：主线程负责帧调度协调

**决策**：默认由主线程 Frame Scheduler 驱动 Render Worker。

**理由**：保持 Runtime 的统一调度与帧状态管理。

### ADR-WOR-004：Render Graph 使用 DTO 传输

**决策**：不直接跨 Worker 传递运行时对象图。

**理由**：减少序列化不确定性和对象生命周期耦合。

### ADR-WOR-005：Canvas 转移后 Worker 拥有绘制控制权

**决策**：Canvas Ownership 必须显式记录和管理。

**理由**：避免主线程与 Worker 同时操作同一 Canvas。

### ADR-WOR-006：Renderer Fallback 由 Selector 统一决策

**决策**：Render Worker 不硬编码后端降级顺序。

**理由**：保持 Renderer Selection Policy 的统一性。

### ADR-WOR-007：Worker 渲染必须支持主线程回退

**决策**：Worker Rendering 失败不得导致整个引擎不可用。

**理由**：保证跨浏览器可用性。

---

## 24. 冻结建议

建议冻结以下原则：

1. OffscreenCanvas 是可选渲染执行能力。
2. Render Worker 是独立的渲染执行角色。
3. Main Thread 负责 Runtime 和 Frame 调度协调。
4. Worker 负责具体渲染执行和内部资源管理。
5. Canvas 控制权转移必须具有明确生命周期。
6. Render Graph 必须通过可序列化 DTO 或专用 Command Buffer 传递。
7. Frame Scheduling 必须有界并支持背压。
8. Viewport、Resize 和 DPR 必须版本化。
9. Transferable 资源必须具备明确所有权。
10. WebGL 和 WebGPU Worker 能力必须实际检测。
11. Worker 故障必须支持资源清理、恢复和 Renderer Fallback。
12. Worker Rendering 必须通过跨环境一致性和性能测试。

**当前状态：Proposed，等待架构评审与实现验证。**

---

## 25. GAQ-05 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范 | 已生成 |
| GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | 已生成 |
| GAQ-05-03 | Worker Pool、Task Scheduling 与并发控制规范 | 已生成 |
| GAQ-05-04 | Worker Cancellation、Timeout、Retry 与 Recovery 规范 | 已生成 |
| GAQ-05-05 | Worker 与 Semantic Pipeline 集成及计算任务分解规范 | 已生成 |
| GAQ-05-06 | OffscreenCanvas 与 Worker 渲染执行集成规范 | 已生成 |

**下一篇：GAQ-05-07：Worker 与 Renderer 资源传输、共享及所有权管理规范**

重点覆盖：

- Worker 资源传输模型。
- Transferable 与 Structured Clone 边界。
- ArrayBuffer 复用与 Buffer Pool。
- ImageBitmap 生命周期。
- OffscreenCanvas 所有权。
- GPU 资源句柄与 Worker 边界。
- SharedArrayBuffer 可选共享模型。
- 资源引用与版本管理。
- 多 Worker 资源共享限制。
- 资源释放、回收与泄漏检测。
- Runtime、Worker Pool 与 Renderer 资源所有权协同。
- 资源传输性能测试和验收。