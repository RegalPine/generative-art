# GAQ-04-02：Canvas2D Renderer 架构与实现规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-04-02 |
| 规范名称 | Canvas2D Renderer 架构与实现规范 |
| 所属系列 | GAQ-04：多 Renderer 治理 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Engineering / Backend Implementation |
| 上游规范 | GAQ-03-06、GAQ-04-01 |
| 关联规范 | GAQ-04-05、GAQ-04-06、GAQ-04-07、GAQ-04-08、GAQ-04-09 |

---

## 1. 规范目标

本规范定义 Canvas2D Renderer 的架构、模块边界、渲染执行模型、资源管理、绘制语义、性能优化和测试要求。

Canvas2D Renderer 是 Generative Geometric Art Engine 的基础二维渲染后端。

其核心职责是将 Render Execution Plan 转换为 Canvas 2D 绘制操作，完成几何图形、路径、颜色、材质、透明度、裁剪、渐变和基础合成效果的渲染。

Canvas2D Renderer 必须遵循 GAQ-04-01 定义的统一 Renderer Contract，不得形成独立于引擎整体架构之外的渲染体系。

本规范重点解决：

1. Canvas2D Renderer 的内部架构。
2. Render Execution Plan 到 Canvas 命令的映射。
3. Path、Shape、Text 和 Image 的绘制模型。
4. Transform、Clip、Alpha 和 Blend 的语义。
5. Material 到 Canvas 状态的映射。
6. Canvas 状态管理和命令执行。
7. OffscreenCanvas 与离屏渲染。
8. Canvas 资源缓存和生命周期。
9. 绘制批处理和性能优化。
10. Canvas2D 与其他 Renderer 的视觉语义一致性。

## 2. Canvas2D Renderer 定位

### 2.1 核心定位

Canvas2D Renderer 是基于浏览器 Canvas 2D API 的二维渲染执行后端。

它提供：

- 二维路径绘制。
- 几何图形填充。
- 轮廓绘制。
- 渐变。
- 透明度。
- 基础混合。
- 裁剪。
- 文本绘制。
- 图像绘制。
- 离屏合成。
- 基础滤镜。

Canvas2D 是基础后端和兼容性后端，不应被设计成所有高级视觉效果的唯一实现载体。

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
Canvas2D Renderer
   |
   +----------------------+
   |                      |
   v                      v
Canvas Command Compiler  Canvas Resource Manager
   |                      |
   v                      v
Canvas Command Executor  Resource Cache
   |                      |
   +-----------+----------+
               |
               v
        Canvas 2D Context
               |
               v
         Canvas Output
```

### 2.3 设计原则

1. 统一 Renderer Contract。
2. 不直接依赖 Scene Graph。
3. 不负责语义生成。
4. 不直接操作 Scene Domain Model。
5. Canvas API 仅存在于后端内部。
6. Canvas 状态必须显式管理。
7. 资源生命周期必须可追踪。
8. 不支持的效果必须明确降级。
9. 绘制顺序必须确定。
10. 优化不得改变视觉语义。

## 3. 模块架构

### 3.1 目标目录结构

```text
src/
  renderer/
    canvas2d/
      index.ts

      canvas2d-renderer.ts
      canvas2d-provider.ts
      canvas2d-capabilities.ts

      compiler/
        canvas-command-compiler.ts
        canvas-command.ts
        canvas-command-validator.ts
        canvas-state-planner.ts

      executor/
        canvas-command-executor.ts
        canvas-context-manager.ts
        canvas-state-manager.ts
        canvas-frame-executor.ts

      geometry/
        path-renderer.ts
        shape-renderer.ts
        geometry-adapter.ts

      material/
        canvas-material-adapter.ts
        canvas-gradient-resolver.ts
        canvas-blend-resolver.ts

      text/
        text-renderer.ts
        text-measurer.ts
        font-resource-manager.ts

      resources/
        canvas-resource-manager.ts
        canvas-resource-cache.ts
        canvas-resource-descriptor.ts
        canvas-image-resource.ts
        canvas-offscreen-resource.ts

      optimization/
        draw-batcher.ts
        state-change-tracker.ts
        dirty-region-tracker.ts

      diagnostics/
        canvas2d-diagnostics.ts
```

该目录是目标模块边界，不代表现有代码已经完成对应实现。

### 3.2 模块职责

| 模块 | 职责 |
|---|---|
| Canvas2DRenderer | 实现统一 Renderer Contract |
| Canvas2DProvider | 创建 Canvas2D Renderer |
| Canvas Command Compiler | 编译执行计划为 Canvas 命令 |
| Canvas State Planner | 规划 Canvas 状态变化 |
| Canvas Command Executor | 执行 Canvas 命令 |
| Canvas State Manager | 管理绘制状态 |
| Path Renderer | 绘制 Path |
| Shape Renderer | 绘制基础几何图形 |
| Material Adapter | 将 Material 转换为 Canvas 绘制状态 |
| Gradient Resolver | 解析渐变 |
| Text Renderer | 文本绘制 |
| Resource Manager | 资源生命周期 |
| Draw Batcher | 绘制批处理 |
| Dirty Region Tracker | 脏区域分析 |

## 4. Canvas2D Renderer 统一接口

### 4.1 实现 Renderer Contract

```ts
class Canvas2DRenderer implements Renderer {
  readonly id: string;

  readonly backend = "canvas2d" as const;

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

### 4.2 初始化

初始化过程必须完成：

1. 验证 RenderTarget。
2. 获取或创建 Canvas。
3. 获取 2D Context。
4. 验证目标色彩空间能力。
5. 初始化 Context Manager。
6. 初始化 State Manager。
7. 初始化 Resource Manager。
8. 初始化命令执行器。
9. 生成实际 Capability。
10. 设置 Renderer 状态为 Ready。

### 4.3 Context 获取

```ts
interface Canvas2DContextOptions {
  readonly alpha?: boolean;
  readonly colorSpace?: PredefinedColorSpace;
  readonly desynchronized?: boolean;
  readonly willReadFrequently?: boolean;
}
```

Context Options 必须在创建上下文时确定。

不得假定同一个 Canvas 可以在上下文创建后任意切换 Context 类型或配置。

### 4.4 初始化失败

以下情况必须报告初始化失败：

- Canvas 不可用。
- 2D Context 获取失败。
- RenderTarget 类型不兼容。
- 关键能力无法满足。
- 初始化被取消。
- 必要资源无法创建。

## 5. Canvas Command 中间表示

### 5.1 设计目标

Canvas Command 是 Render Execution Plan 与 Canvas 2D API 之间的后端专用中间表示。

其目标是：

- 降低执行阶段的动态解析开销。
- 将状态设置与绘制操作分离。
- 支持命令验证。
- 支持批处理。
- 支持调试和性能分析。
- 允许未来替换具体命令执行策略。

Canvas Command 不属于 Render Graph 公共 IR。

### 5.2 CanvasCommand

```ts
interface CanvasCommand {
  readonly id: string;

  readonly type: CanvasCommandType;

  readonly state?: CanvasDrawingState;

  readonly payload?: CanvasCommandPayload;

  readonly sourceNodeId?: string;
}
```

### 5.3 CanvasCommandType

```ts
type CanvasCommandType =
  | "save"
  | "restore"
  | "set-transform"
  | "set-alpha"
  | "set-composite"
  | "set-fill"
  | "set-stroke"
  | "set-line-style"
  | "set-font"
  | "set-clip"
  | "fill-path"
  | "stroke-path"
  | "fill-rect"
  | "stroke-rect"
  | "draw-image"
  | "draw-text"
  | "clear"
  | "apply-filter"
  | "composite";
```

### 5.4 命令分组

Canvas Command 应按执行阶段组织：

```text
Frame Commands
  |
  +-- Frame Initialization
  |
  +-- State Preparation
  |
  +-- Geometry Drawing
  |
  +-- Material Application
  |
  +-- Effects
  |
  +-- Composition
  |
  +-- Frame Completion
```

### 5.5 命令不可变性

编译后的 Canvas Command 默认不可变。

如果资源内容发生变化，应重新生成对应命令或更新受控资源引用。

禁止执行过程中随意修改正在消费的命令集合。

## 6. Canvas 状态管理

### 6.1 状态模型

Canvas 2D Context 具有大量隐式可变状态。

Canvas State Manager 必须将状态管理集中化。

```ts
interface CanvasDrawingState {
  readonly transform?: Matrix2D;

  readonly globalAlpha?: number;

  readonly globalCompositeOperation?: GlobalCompositeOperation;

  readonly fillStyle?: CanvasStyle;

  readonly strokeStyle?: CanvasStyle;

  readonly lineWidth?: number;

  readonly lineCap?: CanvasLineCap;

  readonly lineJoin?: CanvasLineJoin;

  readonly miterLimit?: number;

  readonly lineDash?: readonly number[];

  readonly lineDashOffset?: number;

  readonly filter?: string;

  readonly shadow?: CanvasShadowState;
}
```

### 6.2 状态应用

Canvas State Manager 负责：

- 比较当前状态与目标状态。
- 只更新必要属性。
- 记录状态版本。
- 处理状态栈。
- 避免状态泄漏。
- 在帧边界恢复基准状态。

### 6.3 Save/Restore

`save()` 和 `restore()` 应用于具有明确作用域的状态隔离。

典型使用场景：

- Group。
- Transform。
- Clip。
- Mask。
- 局部透明度。
- 局部 Blend。

不得为每个普通绘制命令无条件调用 `save()` 和 `restore()`。

### 6.4 状态污染防护

每个 RenderExecutionPlan 执行结束后，Renderer 必须恢复约定的基准状态。

异常执行时也必须尽可能恢复状态，避免影响后续帧。

### 6.5 状态缓存

状态缓存只能作为优化机制。

当 Canvas Context 状态可能被外部修改时，必须重新同步或重置状态缓存。

Renderer 应避免向外部暴露可随意修改的原始 Context。

## 7. Geometry 绘制

### 7.1 Geometry Adapter

Geometry Adapter 将 Geometry Result 转换为 Canvas 可执行几何描述。

```ts
interface CanvasGeometryAdapter {
  compile(
    geometry: GeometryResult
  ): CanvasGeometryCommand;
}
```

### 7.2 支持的几何类型

首期支持：

- Point。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Rounded Rectangle。
- Circle。
- Ellipse。
- Arc。
- Path。
- Compound Path。

### 7.3 Path 模型

```ts
interface CanvasPathCommand {
  readonly operations: readonly PathOperation[];
}

type PathOperation =
  | { type: "moveTo"; x: number; y: number }
  | { type: "lineTo"; x: number; y: number }
  | {
      type: "quadraticCurveTo";
      cpx: number;
      cpy: number;
      x: number;
      y: number;
    }
  | {
      type: "bezierCurveTo";
      cp1x: number;
      cp1y: number;
      cp2x: number;
      cp2y: number;
      x: number;
      y: number;
    }
  | { type: "arc"; x: number; y: number; radius: number; start: number; end: number; counterclockwise?: boolean }
  | { type: "closePath" };
```

路径操作必须明确坐标空间。

### 7.4 Path2D

可以使用 `Path2D` 缓存复杂路径，但必须考虑：

- 浏览器兼容性。
- 路径变更。
- 缓存容量。
- 路径版本。
- Transform 对路径的影响。
- Worker 环境支持差异。

Path2D 是后端优化对象，不应进入 Geometry Domain Model。

### 7.5 Fill Rule

必须明确支持：

- `nonzero`
- `evenodd`

对于复杂 Compound Path，必须通过一致性测试验证填充结果。

### 7.6 Stroke

必须正确处理：

- Line Width。
- Line Cap。
- Line Join。
- Miter Limit。
- Dash Pattern。
- Dash Offset。
- Stroke Alignment 的能力限制。

Canvas2D 不支持的描边对齐语义必须采用明确替代方案或诊断，不得静默改变几何语义。

## 8. Transform 映射

### 8.1 Matrix Mapping

Scene Transform 使用 GAQ-03-04 定义的矩阵语义。

Canvas2D Renderer 必须将统一 Matrix2D 转换为 Canvas Transform 参数。

```ts
interface Matrix2D {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}
```

### 8.2 坐标空间

必须明确区分：

- Local Space。
- World Space。
- View Space。
- Canvas Logical Space。
- Canvas Device Space。

Renderer 不得混用逻辑像素和物理像素。

### 8.3 DPR 处理

建议采用统一策略：

1. Canvas Backing Store 使用物理像素。
2. Scene 和 View 使用逻辑像素。
3. 在帧开始时应用 DPR 转换。
4. 后续绘制操作遵循统一逻辑坐标。

### 8.4 Transform 优化

当连续命令使用相同 Transform 时，可以合并状态更新。

但不得为了减少状态切换而破坏绘制顺序。

## 9. Material 映射

### 9.1 Material Adapter

```ts
interface CanvasMaterialAdapter {
  resolve(
    material: MaterialResult
  ): CanvasMaterialState;
}
```

### 9.2 CanvasMaterialState

```ts
interface CanvasMaterialState {
  readonly fill?: CanvasStyle;

  readonly stroke?: CanvasStyle;

  readonly opacity?: number;

  readonly blendMode?: string;

  readonly lineWidth?: number;

  readonly lineStyle?: CanvasLineStyle;

  readonly shadow?: CanvasShadowState;

  readonly filter?: string;
}
```

### 9.3 Fill

支持：

- Solid Color。
- Linear Gradient。
- Radial Gradient。
- Pattern Fill。
- Transparent Fill。

### 9.4 Stroke

支持：

- Solid Color。
- Gradient Stroke（按能力实现）。
- Width。
- Cap。
- Join。
- Dash。
- Miter Limit。

### 9.5 Shadow

Shadow 应明确：

- Offset X。
- Offset Y。
- Blur。
- Color。

对于多层 Shadow，应通过多个绘制步骤或中间合成实现。

### 9.6 Filter

Canvas Filter 支持情况必须通过 Capability 检测。

不支持的 Filter 应：

- 使用等价替代方案。
- 降级为基础效果。
- 或返回 Unsupported Feature。

不得静默忽略关键效果。

## 10. Color Space 与渐变

### 10.1 Color Space

Canvas2D Renderer 必须遵守 Color Layer 的颜色空间语义。

需要区分：

- 输入颜色空间。
- Canvas Context 色彩空间。
- 渐变插值空间。
- 输出色彩空间。

### 10.2 Gradient Resolver

```ts
interface CanvasGradientResolver {
  resolve(
    gradient: GradientDefinition,
    context: CanvasRenderingContext2D
  ): CanvasGradient;
}
```

渐变缓存必须考虑：

- Gradient Identity。
- Gradient Version。
- Geometry Bounds。
- Transform。
- Color Stops。
- Interpolation Semantics。
- Context Identity。

### 10.3 色彩一致性

Canvas2D 的渐变实现可能受浏览器色彩管理行为影响。

因此，跨 Renderer 一致性应以明确的参考用例和容差评估为准，而不是假定不同 API 的默认行为完全一致。

## 11. Clip、Mask 与 Composite

### 11.1 Clip

Clip 必须具有明确作用域。

典型实现：

```text
Save State
   |
   v
Apply Transform
   |
   v
Define Clip Path
   |
   v
Execute Child Drawing
   |
   v
Restore State
```

### 11.2 Mask

Mask 需要根据实际语义采用：

- Clip Path。
- Alpha Mask。
- Luminance Mask。
- Offscreen Composition。

不同 Mask 类型必须通过 Capability 声明。

### 11.3 Composite

Composite 负责组合多个绘制结果。

对于需要隔离合成的 Group，必须使用独立中间目标或等价实现。

### 11.4 离屏策略

离屏渲染不是默认行为。

只有当效果语义或后端实现要求时才应创建中间 Canvas。

### 11.5 透明度

Group Opacity 与 Child Opacity 必须区分。

对 Group 应用统一透明度时，不得简单地对每个 Child 重复乘以透明度，造成重叠区域语义变化。

必要时应使用隔离合成。

## 12. Text Rendering

### 12.1 文本职责

Text Renderer 负责将 Text RenderNode 转换为 Canvas 文本绘制命令。

### 12.2 Text 描述

```ts
interface CanvasTextStyle {
  readonly fontFamily: string;

  readonly fontSize: number;

  readonly fontWeight?: string;

  readonly fontStyle?: string;

  readonly lineHeight?: number;

  readonly textAlign?: CanvasTextAlign;

  readonly textBaseline?: CanvasTextBaseline;

  readonly direction?: CanvasDirection;
}
```

### 12.3 字体资源

字体加载应独立管理。

文本绘制前必须检查字体可用性，必要时使用明确的字体回退链。

### 12.4 文本测量

Text Measurer 负责：

- 文本宽度。
- 文本实际边界。
- 基线。
- 字体加载状态。
- 文本布局缓存。

文本测量结果必须绑定字体版本和文本样式版本。

### 12.5 文本一致性

不同浏览器和 Renderer 的字体栅格化可能存在差异。

一致性测试应区分：

- 文本布局语义。
- 文本实际栅格化结果。

不得将像素级字体差异简单判定为领域模型错误。

## 13. Image Rendering

### 13.1 Image Resource

```ts
interface CanvasImageResource {
  readonly resourceId: string;

  readonly width: number;

  readonly height: number;

  readonly version: number;

  readonly source: CanvasImageSource;
}
```

上述接口仅属于 Canvas2D 后端内部。

### 13.2 图像来源

可以支持：

- HTMLImageElement。
- ImageBitmap。
- HTMLCanvasElement。
- OffscreenCanvas。
- VideoFrame（按能力和生命周期支持）。

### 13.3 图像资源校验

必须考虑：

- 图像加载状态。
- 尺寸有效性。
- 资源来源。
- 跨域安全限制。
- 资源释放。
- 版本变化。

### 13.4 ImageBitmap

对于适合的图像资源，可以使用 ImageBitmap 降低重复处理开销。

必须明确 ImageBitmap 的所有权和 `close()` 时机。

## 14. OffscreenCanvas 与离屏渲染

### 14.1 支持目标

Canvas2D Renderer 应支持在能力允许时使用：

- OffscreenCanvas。
- 离屏 Canvas。
- Worker 中的 Canvas2D 执行。

### 14.2 Offscreen Resource

```ts
interface CanvasOffscreenResource {
  readonly resourceId: string;

  readonly width: number;

  readonly height: number;

  readonly pixelRatio: number;

  readonly version: number;
}
```

### 14.3 使用场景

- Group Isolation。
- Mask。
- Filter。
- 复杂合成。
- 静态内容缓存。
- 大型图层预渲染。

### 14.4 Worker 边界

OffscreenCanvas 是否可转移取决于实际运行环境。

Renderer 不得假定所有 Canvas 实例都能在 Worker 中使用。

Worker 执行能力必须由 Capability 显式报告。

### 14.5 输出合成

离屏结果必须以明确的资源依赖关系回到主输出目标。

不得通过隐式全局变量共享 Canvas 状态。

## 15. Canvas Resource Manager

### 15.1 职责

Canvas Resource Manager 负责管理 Canvas 后端资源：

- Path2D。
- Gradient。
- Pattern。
- ImageBitmap。
- OffscreenCanvas。
- 中间渲染目标。
- 文本测量缓存。

### 15.2 资源描述

```ts
interface CanvasResourceDescriptor {
  readonly resourceId: string;

  readonly kind: string;

  readonly contentHash?: string;

  readonly version: number;

  readonly estimatedBytes?: number;
}
```

### 15.3 缓存策略

缓存应支持：

- LRU 或其他可配置淘汰策略。
- 最大容量限制。
- 资源版本校验。
- 依赖失效。
- 显式释放。
- 多实例隔离。

### 15.4 资源生命周期

资源应根据所属级别管理：

| 资源级别 | 生命周期 |
|---|---|
| Frame | 当前帧 |
| Graph | 当前 Render Graph |
| Snapshot | 当前 Scene Snapshot |
| Runtime | Runtime 实例 |
| Persistent | 显式持久化管理 |

### 15.5 资源释放

必须释放：

- 不再使用的 ImageBitmap。
- 不再引用的离屏 Canvas。
- 已失效缓存。
- 临时渲染目标。
- 关联事件和引用。

Canvas2D 没有统一的 GPU 资源销毁接口，因此应通过引用解除、缓存淘汰和后端允许的资源关闭操作管理生命周期。

## 16. 绘制批处理与性能优化

### 16.1 优化目标

Canvas2D 优化重点：

- 减少状态切换。
- 减少重复路径构建。
- 减少重复文本测量。
- 减少离屏分配。
- 减少无效绘制。
- 减少大范围重绘。
- 降低 JavaScript 命令执行开销。

### 16.2 Draw Batching

可以对具有相同状态的绘制命令进行批处理。

允许合并的条件：

- 绘制顺序允许。
- Material 状态兼容。
- Transform 状态兼容或可正确组合。
- 不存在跨节点合成约束。
- 不改变透明度和 Blend 语义。

### 16.3 Path Cache

复杂 Path 可以基于 Geometry Identity 和版本缓存。

缓存 Key 至少考虑：

- Geometry ID。
- Geometry Version。
- Path Construction Options。

### 16.4 Dirty Region

对于局部更新，可以根据前后 Bounds 计算 Dirty Region。

```ts
interface DirtyRegion {
  readonly x: number;

  readonly y: number;

  readonly width: number;

  readonly height: number;
}
```

Dirty Region 需要同时考虑：

- 旧 Bounds。
- 新 Bounds。
- Stroke 扩展。
- Shadow。
- Filter。
- Clip。
- 合成影响范围。

### 16.5 全量重绘回退

以下情况应采用全量重绘：

- Dirty Region 覆盖范围过大。
- 合成依赖复杂。
- 透明度导致局部更新不可靠。
- 状态失效无法精确定位。
- Renderer 恢复后缓存不可信。

### 16.6 避免无效优化

不得：

- 无条件缓存所有路径。
- 无条件离屏绘制。
- 无条件拆分每个图形。
- 无条件将所有绘制命令排序。
- 为减少 API 调用改变绘制顺序。
- 使用未经测量的启发式策略作为默认优化。

## 17. Canvas2D Capability 声明

### 17.1 基础能力

Canvas2D Renderer 至少应按实际环境检测：

| 能力 | 说明 |
|---|---|
| Path Rendering | 路径绘制 |
| Fill | 填充 |
| Stroke | 描边 |
| Gradient | 渐变 |
| Alpha | 透明度 |
| Blend Mode | 混合模式 |
| Clip | 裁剪 |
| Text Rendering | 文本 |
| Image Rendering | 图像 |
| Offscreen | 离屏能力 |
| Filter | 滤镜 |
| Worker Execution | Worker 执行 |

### 17.2 能力等级

每项能力应具有：

- Native。
- Emulated。
- Partial。
- Unsupported。

Capability 报告应包含能力等级和必要的限制说明。

### 17.3 降级策略

| 功能 | 降级策略 |
|---|---|
| 高级 Blend | 使用可兼容模式或拒绝 |
| Mask | 使用离屏 Alpha 合成 |
| Filter | 使用离屏替代或拒绝 |
| Offscreen | 回退主线程 Canvas |
| Path2D | 回退直接 Path 命令 |
| Worker | 回退主线程执行 |
| 高级色彩空间 | 使用明确的颜色转换或报告限制 |

## 18. Renderer 生命周期与恢复

### 18.1 Suspend

暂停时：

- 停止接收新帧。
- 取消尚未执行的可取消任务。
- 保留可复用缓存。
- 标记可能失效的资源。
- 释放不必要的临时资源。

### 18.2 Resume

恢复时：

1. 验证 Canvas 和 Context。
2. 恢复基准状态。
3. 检查资源版本。
4. 清理失效缓存。
5. 更新 Viewport。
6. 请求 Runtime 重新提交必要渲染任务。

### 18.3 Recover

Canvas2D Renderer 的恢复重点是：

- Context 状态重置。
- Canvas 尺寸重设。
- 缓存重建。
- 资源重新绑定。
- 完整帧重绘。

如果 Canvas 或 Context 已不可用，应报告不可恢复错误，由 Renderer Manager 负责替换实例。

## 19. 诊断与可观测性

### 19.1 诊断数据

必须支持：

- Renderer ID。
- Canvas Target ID。
- Frame ID。
- Plan ID。
- Snapshot Identity。
- Command Count。
- Draw Count。
- Resource Count。
- Cache Hit/Miss。
- Dirty Region Count。
- Fallback Count。
- Execution Duration。

### 19.2 性能指标

| 指标 | 说明 |
|---|---|
| Command Compilation Duration | 命令编译耗时 |
| Command Execution Duration | 命令执行耗时 |
| Draw Operation Count | 绘制操作数 |
| State Change Count | 状态切换次数 |
| Path Cache Hit Rate | 路径缓存命中率 |
| Resource Cache Hit Rate | 资源缓存命中率 |
| Offscreen Allocation Count | 离屏分配次数 |
| Full Redraw Count | 全量重绘次数 |
| Dirty Redraw Count | 局部重绘次数 |
| Frame Failure Count | 帧执行失败次数 |

### 19.3 Debug Mode

Debug Mode 应支持：

- 绘制节点边界。
- 显示 World Bounds。
- 显示 Dirty Region。
- 显示 Draw Order。
- 显示资源引用。
- 显示命令执行耗时。
- 显示降级能力。

Debug Mode 不得影响正式执行语义。

## 20. 测试规范

### 20.1 基础绘制测试

覆盖：

- Point。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Circle。
- Ellipse。
- Arc。
- Compound Path。

### 20.2 状态测试

覆盖：

- Transform。
- Alpha。
- Fill。
- Stroke。
- Blend。
- Clip。
- Shadow。
- Filter。
- Save/Restore。
- 状态异常恢复。

### 20.3 Material 测试

覆盖：

- Solid Fill。
- Linear Gradient。
- Radial Gradient。
- Pattern Fill。
- Stroke Material。
- Transparency。
- Blend Mode。
- Group Opacity。

### 20.4 资源测试

覆盖：

- Path Cache。
- ImageBitmap。
- OffscreenCanvas。
- Resource Eviction。
- Resource Disposal。
- 资源版本变化。
- 多 Renderer 实例隔离。

### 20.5 视觉回归

必须建立标准测试场景：

1. 基础几何组合。
2. 高密度路径。
3. 复杂渐变。
4. 多层透明对象。
5. 多级 Group。
6. Clip 和 Mask。
7. Filter 和 Shadow。
8. 文本。
9. 图像。
10. 复杂合成。

### 20.6 性能测试

至少覆盖：

- 1,000 个绘制对象。
- 10,000 个绘制对象。
- 大量复杂路径。
- 高频 Transform 更新。
- 高频 Material 更新。
- 大量重复图形。
- 多层离屏合成。
- 高频 Resize。

性能基准必须记录浏览器、操作系统、硬件和测试场景。

不得使用未经实际测量的性能目标作为已达成结论。

## 21. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| C2D-001 | 实现统一 Renderer Contract | P0 |
| C2D-002 | 支持 Canvas2D Provider | P0 |
| C2D-003 | 支持 Render Execution Plan | P0 |
| C2D-004 | 支持 Canvas Command IR | P0 |
| C2D-005 | 支持命令验证 | P0 |
| C2D-006 | 支持集中化 Canvas State Manager | P0 |
| C2D-007 | 支持基础几何绘制 | P0 |
| C2D-008 | 支持 Path 绘制 | P0 |
| C2D-009 | 支持统一 Transform 语义 | P0 |
| C2D-010 | 支持 Fill 和 Stroke | P0 |
| C2D-011 | 支持 Gradient | P0 |
| C2D-012 | 支持 Alpha 和基础 Blend | P0 |
| C2D-013 | 支持 Clip | P0 |
| C2D-014 | 支持 Text 和 Image | P1 |
| C2D-015 | 支持 Offscreen 渲染 | P1 |
| C2D-016 | 支持 Resource Manager | P0 |
| C2D-017 | 支持资源版本和生命周期 | P0 |
| C2D-018 | 支持基础缓存优化 | P1 |
| C2D-019 | 支持 Dirty Region 分析 | P1 |
| C2D-020 | 支持 Renderer Capability 声明 | P0 |
| C2D-021 | 支持统一错误处理 | P0 |
| C2D-022 | 支持 Suspend、Resume 和 Recover | P1 |
| C2D-023 | 通过 Renderer Contract Tests | P0 |
| C2D-024 | 通过基础视觉回归 | P0 |
| C2D-025 | 建立可重复性能基准 | P1 |

## 22. 分阶段实施计划

### Phase 1：Canvas2D 基础后端

- 实现 Canvas2D Provider。
- 实现 Canvas2D Renderer。
- 实现 Context Manager。
- 实现 Renderer 生命周期。
- 实现基础绘制命令。
- 接入 Render Execution Plan。

### Phase 2：几何与材质

- 实现 Geometry Adapter。
- 实现 Path Renderer。
- 实现 Material Adapter。
- 实现 Gradient Resolver。
- 实现 Transform。
- 实现基础 Blend 和 Clip。

### Phase 3：资源和高级效果

- 实现 Canvas Resource Manager。
- 实现 Path Cache。
- 实现 Image Resource。
- 实现 OffscreenCanvas。
- 实现 Mask 和 Filter。
- 实现 Text Renderer。

### Phase 4：性能优化

- 实现 Draw Batcher。
- 实现 State Change Tracker。
- 实现 Dirty Region。
- 优化缓存策略。
- 建立性能基准。
- 实现安全的全量重绘回退。

### Phase 5：一致性与产品化

- 完成 Renderer Contract Tests。
- 建立 Render Semantic Conformance 测试。
- 建立视觉回归基线。
- 完成诊断和错误恢复。
- 验证与 WebGL、WebGPU 的语义一致性。

## 23. 禁止事项

1. 禁止在 Canvas2D Renderer 中实现 Scene Model。
2. 禁止绕过 Render Execution Plan 直接读取 Scene Graph。
3. 禁止将 Canvas Context 暴露到公共 API。
4. 禁止在业务层直接修改 Renderer 的 Canvas 状态。
5. 禁止在每个绘制命令中无条件执行 Save/Restore。
6. 禁止使用全局可变状态作为绘制状态存储。
7. 禁止忽略 DPR 和坐标空间转换。
8. 禁止缓存没有版本约束的 Geometry。
9. 禁止不受限制地创建离屏 Canvas。
10. 禁止资源释放时影响其他 Renderer 实例。
11. 禁止为批处理改变透明度和混合顺序。
12. 禁止将 Canvas2D 的局限性扩散到统一 Render Graph IR。
13. 禁止将 Canvas2D 后端实现细节泄漏到 Runtime。
14. 禁止在未测量的情况下宣称性能优化有效。

## 24. 冻结建议

建议冻结以下核心决策：

1. Canvas2D 是基础二维 Renderer。
2. Canvas2D Renderer 实现 GAQ-04-01 的统一 Renderer Contract。
3. Canvas Command 是后端私有中间表示。
4. Canvas State Manager 统一管理 Context 状态。
5. Geometry、Material、Text 和 Image 通过独立 Adapter 转换。
6. Canvas Resource Manager 统一管理后端资源。
7. OffscreenCanvas 是可选执行能力。
8. Draw Batching 必须保持原始视觉语义。
9. Renderer Capability 必须反映实际运行环境。
10. 所有 Canvas2D 优化必须具有正确性回退路径。

**当前规范状态：Proposed。**

完成 Canvas2D Renderer 的架构评审、基础绘制实现、资源生命周期测试和视觉一致性验证后，再调整为 Frozen。

---

## 附录 A：Canvas2D 执行链

```text
Render Execution Plan
         |
         v
Canvas Command Compiler
         |
         v
Canvas Command IR
         |
         v
Canvas Command Validator
         |
         v
Canvas State Planner
         |
         v
Canvas Command Executor
         |
         +-------------------+
         |                   |
         v                   v
Canvas State Manager   Canvas Resource Manager
         |                   |
         +---------+---------+
                   |
                   v
            Canvas 2D Context
                   |
                   v
              Canvas Output
```

## 附录 B：后端模块依赖约束

```text
Canvas2D Renderer
       |
       +----> Canvas Command Compiler
       |
       +----> Canvas Command Executor
       |
       +----> Canvas State Manager
       |
       +----> Geometry Adapter
       |
       +----> Material Adapter
       |
       +----> Canvas Resource Manager
       |
       +----> Diagnostics
```

依赖规则：

- Compiler 可以依赖 Render Graph Contract。
- Executor 可以依赖 Canvas API。
- State Manager 可以依赖 Canvas API。
- Resource Manager 可以依赖 Canvas API。
- Geometry Adapter 可以依赖 Geometry Result。
- Material Adapter 可以依赖 Material Result。
- Runtime 不得依赖 Canvas2D 内部模块。
- Scene Domain Model 不得依赖 Canvas2D。

## 附录 C：关键架构决策

**ADR-C2D-001：Canvas Command IR**

采用后端私有 Canvas Command IR，隔离通用 Render Execution Plan 与 Canvas API。

**ADR-C2D-002：Centralized State Management**

Canvas Context 状态由统一 State Manager 管理。

**ADR-C2D-003：Explicit Resource Ownership**

Path、ImageBitmap、OffscreenCanvas 等资源由 Canvas Resource Manager 管理。

**ADR-C2D-004：Semantic-preserving Optimization**

批处理、状态缓存和局部重绘不得改变视觉语义。

**ADR-C2D-005：Capability-based Degradation**

Canvas2D 的高级能力根据实际运行环境声明，不支持时采用显式降级或拒绝策略。

