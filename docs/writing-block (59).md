# GAQ-08-08：Adapter 尺寸、DPR 与宿主容器适配规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-08 |
| 规范名称 | Adapter 尺寸、DPR 与宿主容器适配规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Core Runtime、Renderer、React、Vue、Web Component |
| 上游规范 | GAQ-08-01～GAQ-08-07、GAQ-03-04、GAQ-04-02、GAQ-04-03、GAQ-04-04、GAQ-04-08 |

---

## 1. 建设目标

### 1.1 目标

建立统一的尺寸和视口管理体系，使 Engine 在不同宿主容器、浏览器窗口、显示设备和 Renderer 后端中保持正确的空间映射关系。

重点解决：

1. 容器尺寸与 Canvas 尺寸不同步。
2. 浏览器窗口变化不能正确触发 Renderer Resize。
3. DPR 变化导致 Canvas 模糊或像素尺寸错误。
4. CSS 尺寸与物理像素尺寸混淆。
5. React、Vue、Web Component 重复实现尺寸观察逻辑。
6. ResizeObserver 高频触发造成重复渲染。
7. 隐藏容器、零尺寸容器引起错误初始化。
8. 全屏、容器嵌套、CSS Transform 等场景下坐标映射不一致。
9. OffscreenCanvas Worker 的尺寸状态同步不及时。
10. 不同 Renderer 对 Resize 和 Viewport 的处理不一致。

### 1.2 核心目标

统一管理：

- Host Element。
- Container Bounds。
- Logical Size。
- Physical Pixel Size。
- Device Pixel Ratio。
- Viewport。
- Canvas Surface。
- Resize Observation。
- Coordinate Mapping。
- Renderer Resize。
- Visibility State。

### 1.3 非目标

本规范不负责：

- 定义六层语义中的 Layout。
- 定义 Scene Transform 的矩阵规则。
- 替代浏览器 CSS 布局系统。
- 实现通用响应式 UI 框架。
- 负责页面滚动和导航。
- 强制引擎控制宿主容器的 CSS 尺寸。
- 自动修改用户页面的布局属性。

---

## 2. 核心概念与边界

### 2.1 尺寸体系

必须区分以下尺寸：

| 名称 | 定义 | 单位 |
|---|---|---|
| CSS Size | 宿主容器在 CSS 布局中的尺寸 | CSS Pixel |
| Logical Size | Engine 使用的逻辑画布尺寸 | Logical Unit |
| Physical Size | Renderer 输出表面的实际像素尺寸 | Device Pixel |
| Viewport Size | 当前渲染视口尺寸 | Logical Unit |
| Drawing Buffer Size | Renderer 绘制缓冲区尺寸 | Device Pixel |
| Content Size | 容器内容区域尺寸 | CSS Pixel |
| Border Box Size | 容器边框盒尺寸 | CSS Pixel |

默认情况下，Logical Unit 与 CSS Pixel 保持 1:1 映射，但必须允许显式配置。

### 2.2 DPR

Device Pixel Ratio 表示设备像素与 CSS 像素之间的比例。

\[
DPR=\frac{PhysicalPixel}{CSSPixel}
\]

例如：

- CSS 宽度：800 CSS px。
- DPR：2。
- 物理像素宽度：1600 px。

DPR 不能被视为固定常量。

### 2.3 核心边界

| 模块 | 职责 |
|---|---|
| Host Container Adapter | 管理宿主元素绑定 |
| Size Observer | 观察容器尺寸变化 |
| DPR Observer | 检测 DPR 变化 |
| Viewport Manager | 管理逻辑视口 |
| Surface Manager | 管理渲染表面尺寸 |
| Resize Coordinator | 合并和调度尺寸更新 |
| Coordinate Mapper | 提供坐标空间映射 |
| Renderer Adapter | 将尺寸配置应用到具体后端 |

### 2.4 职责约束

Framework Adapter 负责连接宿主元素与统一尺寸服务。

Core Runtime 负责处理标准化尺寸更新。

Renderer 负责更新自身输出表面和后端视口。

不得由 React、Vue 和 Web Component 分别实现不同的 DPR 计算规则。

---

## 3. 统一尺寸领域模型

### 3.1 Size2D

```ts
interface Size2D {
  readonly width: number

  readonly height: number
}
```

### 3.2 Rect2D

```ts
interface Rect2D {
  readonly x: number

  readonly y: number

  readonly width: number

  readonly height: number
}
```

### 3.3 HostSizeSnapshot

```ts
interface HostSizeSnapshot {
  readonly hostId: string

  readonly version: number

  readonly contentSize: Size2D

  readonly borderBoxSize: Size2D

  readonly contentRect: Rect2D

  readonly timestamp: number

  readonly visible: boolean
}
```

### 3.4 ViewportDescriptor

```ts
interface ViewportDescriptor {
  readonly version: number

  readonly logicalSize: Size2D

  readonly physicalSize: Size2D

  readonly pixelRatio: number

  readonly origin: 'top-left'

  readonly coordinateSpace: 'viewport'
}
```

### 3.5 SurfaceDescriptor

```ts
interface SurfaceDescriptor {
  readonly surfaceId: string

  readonly logicalSize: Size2D

  readonly physicalSize: Size2D

  readonly pixelRatio: number

  readonly colorSpace?: string

  readonly format?: string

  readonly version: number
}
```

### 3.6 Size Validation

所有尺寸输入必须满足：

- width、height 为有限数值。
- width、height 不得为负数。
- DPR 必须为有限正数。
- 物理像素尺寸不得超过资源预算。
- 非法输入不得传播至 Renderer。

零尺寸是合法的容器状态，但不能被直接解释为正常可绘制视口。

---

## 4. Host Container Binding

### 4.1 宿主容器

Engine 通过 Host Binding 与 DOM Element 建立连接。

```ts
interface HostContainerBinding {
  readonly hostId: string

  readonly active: boolean

  getElement(): HTMLElement | null

  bind(element: HTMLElement): void

  unbind(): void

  dispose(): void
}
```

该接口仅用于浏览器环境。

Core Domain 不得直接引用 HTMLElement。

### 4.2 宿主容器所有权

Host Element 默认由应用程序拥有。

Engine 只借用宿主容器，不得：

- 删除宿主元素。
- 替换宿主元素。
- 擅自修改宿主元素的结构。
- 修改与渲染无关的 CSS。
- 覆盖用户定义的布局规则。

Engine 可以管理自身创建的 Canvas 或其他渲染子元素，但必须遵循明确的资源所有权契约。

### 4.3 容器绑定状态

```text
unbound
   │
   ▼
binding
   │
   ▼
bound
   │
   ▼
observing
   │
   ▼
active
   │
   ▼
unbinding
   │
   ▼
unbound
```

绑定失败不得导致 Engine 本身进入不可恢复状态。

### 4.4 多容器策略

V1.0 默认一个 Renderer Surface 绑定一个 Host Container。

同一 Engine 可以支持多个独立 Binding，但必须显式声明每个 Binding 的 Surface 和资源所有权。

不得让两个独立 Binding 无意中同时修改同一个 Canvas Surface。

---

## 5. 尺寸观察体系

### 5.1 Size Observer

统一定义：

```ts
interface HostSizeObserver {
  observe(
    element: HTMLElement,
    callback: (size: HostSizeSnapshot) => void
  ): HostSizeObservation

  dispose(): void
}

interface HostSizeObservation {
  readonly id: string

  disconnect(): void
}
```

### 5.2 ResizeObserver

浏览器环境优先使用 ResizeObserver。

默认观察目标是宿主容器的 Content Box。

如果实现需要 Border Box，必须明确声明并使用对应测量结果。

### 5.3 Window Resize

Window Resize 不能作为唯一尺寸观察机制。

因为容器尺寸可能由于以下原因变化：

- 父级布局变化。
- Grid 重新分配空间。
- Flex 布局变化。
- 侧边栏展开。
- 面板拖动。
- 字体加载。
- 内容变化。
- CSS Media Query。

这些变化不一定伴随 Window Resize。

### 5.4 Resize Fallback

当 ResizeObserver 不可用时，可以使用受控的降级方案：

1. Window Resize。
2. 已知布局变更事件。
3. 显式 `refreshSize()`。
4. 受控轮询，仅作为可选兼容策略。

不得默认无限制使用高频轮询。

### 5.5 ResizeObserver 回调

ResizeObserver 回调不得直接执行复杂的同步渲染工作。

推荐流程：

```text
ResizeObserver Callback
          │
          ▼
Normalize Size
          │
          ▼
Validate Size
          │
          ▼
Update Pending Snapshot
          │
          ▼
Resize Coordinator
          │
          ▼
Apply Resize
          │
          ▼
Request Render
```

### 5.6 观察生命周期

Observer 必须关联 Host Binding Scope。

Host Unbind 或 Dispose 时必须解除观察。

重复 Bind 不得产生重复 Observer。

---

## 6. DPR 管理

### 6.1 DPR Provider

```ts
interface PixelRatioProvider {
  getPixelRatio(): number

  subscribe(
    listener: (pixelRatio: number) => void
  ): () => void

  dispose(): void
}
```

### 6.2 DPR 来源

默认使用浏览器提供的设备像素比例。

但必须允许用户指定 DPR 策略。

```ts
type PixelRatioPolicy =
  | 'device'
  | 'fixed'
  | 'capped'
  | 'adaptive'
```

### 6.3 DPR 配置

```ts
interface PixelRatioOptions {
  readonly policy: PixelRatioPolicy

  readonly fixedValue?: number

  readonly maxValue?: number

  readonly minValue?: number
}
```

### 6.4 DPR 限制

对于高 DPR 设备，应允许限制最大 DPR。

例如：

- Device DPR：3。
- Configured Max DPR：2。
- Effective DPR：2。

限制 DPR 是资源和性能策略，不应改变逻辑场景尺寸。

### 6.5 DPR 变化

DPR 可能由于以下原因变化：

- 浏览器缩放。
- 窗口移动到不同像素密度的显示器。
- 显示器配置变化。
- 系统显示设置变化。

因此不能只在 Engine 初始化时读取一次 DPR。

### 6.6 DPR 更新

当有效 DPR 变化时：

1. 更新 Pixel Ratio Snapshot。
2. 重新计算 Physical Size。
3. 更新 Surface Descriptor。
4. 通知 Renderer。
5. 重新建立相关像素级缓存。
6. 请求重新渲染。

不得无条件重新生成所有六层语义数据。

---

## 7. Logical Size 与 Physical Size 映射

### 7.1 默认映射

默认：

\[
LogicalSize=CSSSize
\]

\[
PhysicalSize=LogicalSize\times DPR
\]

### 7.2 像素取整

物理尺寸必须映射为整数像素。

建议：

\[
PhysicalWidth=round(LogicalWidth\times DPR)
\]

\[
PhysicalHeight=round(LogicalHeight\times DPR)
\]

实现必须在整个系统中采用一致的取整策略。

不得在不同 Renderer 中随意使用不同的宽高取整规则。

### 7.3 映射误差

由于取整，实际有效比例可能略有偏差。

建议记录：

```ts
interface EffectivePixelRatio {
  readonly x: number

  readonly y: number
}
```

其中：

\[
DPR_x=\frac{PhysicalWidth}{LogicalWidth}
\]

\[
DPR_y=\frac{PhysicalHeight}{LogicalHeight}
\]

在小数尺寸场景下，不应假定 X、Y 两个方向的有效比例完全相同。

### 7.4 坐标映射

默认逻辑坐标与 CSS 坐标保持一致。

物理坐标通过有效像素比例转换。

不得将 Physical Pixel 坐标直接用于 Geometry 或 Layout 语义计算。

---

## 8. Viewport 管理

### 8.1 Viewport Manager

负责维护：

- Logical Viewport。
- Physical Viewport。
- Pixel Ratio。
- Viewport Version。
- Visibility。
- Resize State。

### 8.2 Viewport 更新

Viewport 更新应采用原子更新。

不能先更新宽度、后更新高度，再将不完整状态暴露给 Renderer。

### 8.3 Resize Transaction

```ts
interface ViewportUpdate {
  readonly previous: ViewportDescriptor

  readonly next: ViewportDescriptor

  readonly reason:
    | 'container-resize'
    | 'pixel-ratio-change'
    | 'manual'
    | 'restore'

  readonly version: number
}
```

一次更新必须具有明确版本。

### 8.4 No-op Resize

如果新尺寸与当前有效尺寸一致：

- 不应重复分配 Surface。
- 不应重复重建 Renderer。
- 不应无意义递增版本。
- 不应重复触发完整渲染。

### 8.5 零尺寸状态

当宿主容器尺寸为零时：

- 保留 Engine。
- 不启动无意义绘制。
- 可以暂停 Frame Scheduler。
- 不应将零尺寸直接解释为 Dispose。
- 容器恢复有效尺寸后重新计算 Viewport。

---

## 9. Canvas Surface 管理

### 9.1 Canvas2D

Canvas2D 必须区分：

- CSS Width / Height。
- Canvas Element Width / Height。
- Logical Viewport。
- Physical Drawing Buffer。

示意：

```ts
canvas.style.width = `${logicalWidth}px`

canvas.style.height = `${logicalHeight}px`

canvas.width = physicalWidth

canvas.height = physicalHeight
```

Canvas Element 的 Width 和 Height 是物理像素缓冲区尺寸，不等同于 CSS 尺寸。

修改 Canvas Width 或 Height 会重置绘图状态，因此更新后必须重新应用 Renderer State。

### 9.2 WebGL

WebGL Renderer 必须同步：

- Drawing Buffer Size。
- Canvas Size。
- Viewport。
- Scissor。
- 相关离屏目标。

默认 Viewport：

```ts
gl.viewport(
  0,
  0,
  physicalWidth,
  physicalHeight
)
```

其他状态必须由 Renderer State Manager 统一管理。

### 9.3 WebGPU

WebGPU Renderer 必须根据 Surface Descriptor 更新：

- Canvas Configuration。
- Canvas Context Size。
- Texture Size。
- Render Target Size。
- Viewport。
- Scissor Rect。

配置变化必须考虑现有 Texture 和 Attachment 的重新分配。

不得在每次 Resize 时无条件重新创建 GPU Device。

### 9.4 Surface 生命周期

Surface 更新必须遵循资源生命周期规范：

1. 计算新尺寸。
2. 验证资源预算。
3. 准备新资源。
4. 切换 Surface Descriptor。
5. 释放旧资源。
6. 请求重新渲染。

如果新资源创建失败，应保留可恢复的旧状态，或进入明确的 Renderer Failure 状态。

---

## 10. Resize Coordinator

### 10.1 职责

统一管理尺寸变化、DPR 变化和 Renderer Resize。

```ts
interface ResizeCoordinator {
  request(update: ViewportUpdate): void

  flush(): Promise<void>

  cancel(): void

  dispose(): void
}
```

### 10.2 合并策略

短时间内多个尺寸变化可以合并。

例如：

```text
800 × 600
810 × 600
820 × 600
830 × 600
```

如果这些变化发生在同一调度窗口内，可以只应用最终尺寸。

### 10.3 合并限制

不得合并具有独立业务意义的操作。

例如：

- Surface Ownership Transfer。
- Renderer Switch。
- Device Lost Recovery。
- Explicit Export Size Change。

这些操作必须拥有独立事务边界。

### 10.4 调度模式

支持：

- Immediate。
- Animation Frame。
- Batched。
- Explicit Flush。

默认建议 Animation Frame 或 Batched。

### 10.5 Resize 与 Frame Scheduler

Resize 需要请求新 Frame，但不应直接绕过 Frame Scheduler。

推荐：

```text
Resize Coordinator
        │
        ▼
Viewport Updated
        │
        ▼
Frame Scheduler Request
        │
        ▼
Render Graph Execution
```

### 10.6 Resize 竞态

每次 Resize 必须带版本。

旧版本 Resize 任务执行完成时，不得覆盖更新版本的尺寸。

---

## 11. 坐标空间与宿主容器映射

### 11.1 坐标空间

本规范涉及：

- Host Space。
- CSS Content Space。
- Logical Canvas Space。
- Physical Pixel Space。
- Renderer Viewport Space。
- Scene View Space。
- Scene World Space。

Scene World Space 与 Local Space 仍由 GAQ-03-04 定义。

### 11.2 坐标映射链

```text
Pointer Client Coordinates
          │
          ▼
Host Element Coordinates
          │
          ▼
CSS Content Coordinates
          │
          ▼
Logical Canvas Coordinates
          │
          ▼
Scene View Coordinates
          │
          ▼
Scene World Coordinates
```

### 11.3 Pointer Mapping

默认情况下，可以通过宿主元素的边界矩形建立 Client Coordinates 到容器坐标的平移映射。

但必须考虑：

- Border。
- Padding。
- Scroll。
- CSS Transform。
- Canvas 与 Host 的尺寸差异。

### 11.4 CSS Transform

当宿主元素或其祖先使用旋转、缩放、倾斜等 CSS Transform 时，简单的 `getBoundingClientRect()` 比例映射可能不足以恢复完整局部坐标。

实现需要在支持范围内采用矩阵逆变换。

如果遇到无法可靠反演的变换，应返回明确的映射失败或降级结果。

### 11.5 Pointer Event

尺寸和坐标映射系统应为 Pointer Event 提供统一转换接口。

不得让 React、Vue 和 Web Component 使用不同的坐标映射规则。

---

## 12. 响应式容器与布局策略

### 12.1 容器尺寸策略

建议支持：

```ts
type HostSizingMode =
  | 'container'
  | 'fixed'
  | 'aspect-ratio'
  | 'content'
```

### 12.2 Container Mode

以宿主容器尺寸作为逻辑画布尺寸。

默认推荐。

### 12.3 Fixed Mode

使用固定逻辑尺寸。

宿主容器只负责展示，显示时采用明确的缩放和对齐策略。

### 12.4 Aspect Ratio Mode

按照指定宽高比计算逻辑视口。

```ts
interface AspectRatioOptions {
  readonly ratio: number

  readonly fit:
    | 'contain'
    | 'cover'
    | 'stretch'
}
```

### 12.5 Content Mode

以显式内容尺寸作为逻辑尺寸。

必须明确溢出、裁剪和缩放策略。

### 12.6 CSS 边界

Engine 不应默认修改宿主容器的：

- `position`。
- `display`。
- `overflow`。
- `width`。
- `height`。
- `aspect-ratio`。

如果组件需要推荐 CSS，应通过公开文档和样式入口提供。

---

## 13. React Adapter 集成

### 13.1 EngineCanvas

React Adapter 应提供统一 Canvas 组件。

```tsx
interface EngineCanvasProps {
  readonly className?: string

  readonly style?: React.CSSProperties

  readonly pixelRatio?: PixelRatioOptions

  readonly sizingMode?: HostSizingMode

  readonly onResize?: (
    viewport: ViewportDescriptor
  ) => void
}
```

### 13.2 生命周期

- Ref 获取 DOM 容器。
- Effect 建立 Binding。
- ResizeObserver 由统一 Host Size Service 管理。
- Resize 更新进入 Resize Coordinator。
- Cleanup 解除观察和 Binding。

### 13.3 React Render

禁止在 Render 阶段执行：

- `getBoundingClientRect()` 作为持续布局读取。
- 创建 ResizeObserver。
- 修改 Canvas Width/Height。
- 更新 Renderer Viewport。
- 启动 Resize 事务。

### 13.4 多组件共享

EngineProvider 管理 Engine 所有权。

EngineCanvas 管理自己的 Host Binding。

一个 Engine 可以存在多个不同 Surface，但不得无意间共享同一个可变 Surface。

---

## 14. Vue Adapter 集成

### 14.1 EngineCanvas

Vue Adapter 提供等价的 EngineCanvas 组件或 Composable。

### 14.2 生命周期

- `ref` 获取容器。
- `onMounted` 建立 Binding。
- `onScopeDispose` 释放 Binding。
- 尺寸变化通过统一 Resize Coordinator。

### 14.3 响应式状态

可以暴露：

- `viewport`。
- `pixelRatio`。
- `visible`。
- `sizingState`。

不应将所有 ResizeObserver 原始记录直接放入深层 Reactive State。

### 14.4 Watch

不得对整个 Engine Options 使用深度 Watch 来响应尺寸变化。

尺寸更新必须通过专门的 Size Bridge。

---

## 15. Web Component 集成

### 15.1 Custom Element

`<generative-art-canvas>` 应支持：

- Host Binding。
- Resize Observation。
- DPR 管理。
- Viewport 状态。
- 显示与隐藏。
- 显式 Resize。

### 15.2 Attributes

适合使用 Attribute 的简单属性：

- `sizing-mode`。
- `pixel-ratio-policy`。
- `max-pixel-ratio`。
- `aspect-ratio`。

复杂配置应使用 Property。

### 15.3 CSS Parts

可以提供：

```css
generative-art-canvas::part(container) {
  width: 100%;
  height: 100%;
}

generative-art-canvas::part(surface) {
  display: block;
}
```

具体 Part 名称必须在组件实现中保持稳定。

### 15.4 Resize Event

可以发布：

```text
ga-viewport-change
ga-surface-resized
ga-visibility-change
```

事件 Payload 应使用不可变 DTO。

高频 Resize 事件应经过合并，避免 DOM Event 泛洪。

---

## 16. Visibility 与 OffscreenCanvas

### 16.1 Visibility State

建议统一：

```ts
type HostVisibility =
  | 'visible'
  | 'hidden'
  | 'zero-sized'
  | 'detached'
  | 'unknown'
```

### 16.2 Visibility Observer

可以组合：

- ResizeObserver。
- IntersectionObserver。
- Host Connection State。

不能将元素尺寸非零直接等同于元素在视口内可见。

### 16.3 Hidden 策略

当容器隐藏时，可以：

- 停止非必要连续渲染。
- 暂停非必要动画。
- 保留 Engine 状态。
- 保留 Scene Snapshot。
- 等待恢复后重新渲染。

不得因为隐藏就自动 Dispose Borrowed Engine。

### 16.4 OffscreenCanvas

OffscreenCanvas Worker 模式下：

主线程负责：

- Host Size Observation。
- DPR Observation。
- Logical Viewport 计算。
- Resize Version 管理。

Worker 负责：

- Surface Resize 应用。
- Drawing Buffer 更新。
- Renderer Viewport 更新。
- Resize 完成确认。

### 16.5 Resize Protocol

建议增加：

```text
RESIZE_REQUEST
RESIZE_ACCEPTED
RESIZE_APPLIED
RESIZE_FAILED
```

消息必须包含：

- Binding ID。
- Surface ID。
- Resize Version。
- Logical Size。
- Physical Size。
- DPR。

### 16.6 过期消息

Worker 必须忽略旧 Resize Version。

如果 Worker 尚未处理旧版本而新版本已经到达，可以按 Latest-wins 规则合并尺寸更新。

---

## 17. 性能与资源预算

### 17.1 物理像素预算

物理像素面积：

\[
PixelArea=PhysicalWidth\times PhysicalHeight
\]

RGBA8 单缓冲区理论基础内存估算：

\[
MemoryBytes=PixelArea\times 4
\]

该值不包含：

- 多重采样。
- 深度缓冲。
- 模板缓冲。
- 多个 Attachment。
- 中间 Render Target。
- GPU 内部对齐和额外开销。

### 17.2 最大尺寸限制

必须允许配置：

- Max Width。
- Max Height。
- Max Pixel Area。
- Max Pixel Ratio。

超出限制时，应选择明确策略：

- Reject。
- Clamp。
- Lower Pixel Ratio。
- Adaptive Quality。

默认优先限制资源分配，不得无提示地分配超大缓冲区。

### 17.3 高 DPR 治理

DPR 过高时，允许通过 Pixel Ratio Policy 降低物理像素尺寸。

不得修改 Logical Size 以伪装 DPR 降低。

### 17.4 Resize 频率

应采集：

- Resize Request Count。
- Applied Resize Count。
- Coalesced Resize Count。
- Resize Duration。
- Surface Allocation Count。
- Resize Failure Count。

### 17.5 与 Adaptive Quality 集成

GAQ-06-06 的 Adaptive Quality 可以影响有效 DPR。

但必须遵循：

- 用户锁定优先。
- 最小 DPR 限制。
- 质量策略可解释。
- 恢复策略明确。
- 不改变 Scene 几何语义。

---

## 18. 错误模型与诊断

### 18.1 错误分类

| 分类 | 说明 |
|---|---|
| HOST | 宿主绑定失败 |
| SIZE | 尺寸非法 |
| DPR | DPR 获取或计算失败 |
| VIEWPORT | Viewport 更新失败 |
| SURFACE | Surface 分配失败 |
| RESIZE | Resize 事务失败 |
| MAPPING | 坐标映射失败 |
| OBSERVER | Observer 失效 |
| WORKER | Worker Resize 同步失败 |
| BUDGET | 尺寸超过资源预算 |

### 18.2 错误码

```text
GAQ-HSZ-001 HOST_BIND_FAILED
GAQ-HSZ-002 HOST_SIZE_INVALID
GAQ-HSZ-003 HOST_SIZE_UNAVAILABLE
GAQ-HSZ-004 DPR_DETECTION_FAILED
GAQ-HSZ-005 DPR_INVALID
GAQ-HSZ-006 VIEWPORT_UPDATE_FAILED
GAQ-HSZ-007 SURFACE_RESIZE_FAILED
GAQ-HSZ-008 SURFACE_ALLOCATION_EXCEEDED
GAQ-HSZ-009 RESIZE_OBSERVER_FAILED
GAQ-HSZ-010 RESIZE_VERSION_STALE
GAQ-HSZ-011 COORDINATE_MAPPING_FAILED
GAQ-HSZ-012 WORKER_RESIZE_TIMEOUT
GAQ-HSZ-013 WORKER_RESIZE_REJECTED
GAQ-HSZ-014 HOST_DETACHED
GAQ-HSZ-015 PIXEL_BUDGET_EXCEEDED
```

### 18.3 Diagnostics

诊断系统至少暴露：

- Host ID。
- Binding ID。
- Surface ID。
- CSS Size。
- Logical Size。
- Physical Size。
- Effective DPR。
- Resize Version。
- Visibility State。
- Surface Allocation。
- Resize Duration。
- Resize Failure Reason。

---

## 19. 测试与验收

### 19.1 单元测试

- Size Normalizer。
- DPR Calculator。
- Physical Size Calculator。
- Viewport Manager。
- Resize Coordinator。
- Coordinate Mapper。
- Resource Budget Validator。

### 19.2 浏览器测试

覆盖：

- ResizeObserver。
- Window Resize。
- DPR 变化。
- 容器隐藏和显示。
- Grid/Flex 容器变化。
- 页面缩放。
- Canvas Resize。
- WebGL Viewport。
- WebGPU Surface Resize。

### 19.3 框架测试

React、Vue 和 Web Component 必须验证相同输入下的尺寸语义一致。

### 19.4 Worker 测试

覆盖：

- Resize 消息传输。
- Resize Version。
- Latest-wins。
- Worker 延迟。
- Worker 失败。
- Worker 恢复。

### 19.5 验收清单

| ID | 验收标准 |
|---|---|
| HZA-001 | CSS、Logical、Physical Size 定义明确 |
| HZA-002 | DPR 语义统一 |
| HZA-003 | Host Container Binding 独立 |
| HZA-004 | Host Element 所有权明确 |
| HZA-005 | 支持 ResizeObserver |
| HZA-006 | 支持 Window Resize 降级 |
| HZA-007 | 支持显式 Refresh Size |
| HZA-008 | Observer 生命周期正确 |
| HZA-009 | 支持 DPR 动态变化 |
| HZA-010 | 支持 DPR Policy |
| HZA-011 | Physical Size 取整一致 |
| HZA-012 | Viewport 原子更新 |
| HZA-013 | 支持 No-op Resize |
| HZA-014 | 零尺寸容器处理正确 |
| HZA-015 | Canvas CSS 与 Buffer Size 区分 |
| HZA-016 | Canvas2D Resize 正确 |
| HZA-017 | WebGL Viewport Resize 正确 |
| HZA-018 | WebGPU Surface Resize 正确 |
| HZA-019 | Resize 资源生命周期正确 |
| HZA-020 | 支持 Resize 合并 |
| HZA-021 | 过期 Resize 任务不能覆盖新版本 |
| HZA-022 | 坐标映射接口统一 |
| HZA-023 | CSS Transform 映射边界明确 |
| HZA-024 | 支持 Container Sizing Mode |
| HZA-025 | 不擅自修改宿主布局 |
| HZA-026 | React Adapter 尺寸适配正确 |
| HZA-027 | Vue Adapter 尺寸适配正确 |
| HZA-028 | Web Component 尺寸适配正确 |
| HZA-029 | 支持隐藏容器策略 |
| HZA-030 | 支持 OffscreenCanvas Resize |
| HZA-031 | Worker Resize Version 正确 |
| HZA-032 | Pixel Budget 生效 |
| HZA-033 | Resize Diagnostics 完整 |
| HZA-034 | 跨框架尺寸一致性测试通过 |
| HZA-035 | Resize 性能测试和文档完整 |

---

## 20. 分阶段实施计划

### Phase 1：尺寸基础模型

- Size2D。
- Rect2D。
- HostSizeSnapshot。
- ViewportDescriptor。
- SurfaceDescriptor。
- Size Validation。

### Phase 2：Host 与 DPR 服务

- Host Container Binding。
- ResizeObserver。
- DPR Provider。
- Visibility Observer。
- Resize Fallback。

### Phase 3：Runtime 与 Renderer 集成

- Viewport Manager。
- Resize Coordinator。
- Canvas2D Resize。
- WebGL Resize。
- WebGPU Resize。
- Resource Budget。

### Phase 4：Framework Adapter 集成

- React EngineCanvas。
- Vue EngineCanvas。
- Web Component Canvas。
- Coordinate Mapping。
- 多 Binding 管理。

### Phase 5：Worker 与性能治理

- OffscreenCanvas Resize Protocol。
- Resize Coalescing。
- DPR Adaptive Policy。
- Pixel Budget。
- 性能诊断和测试。

---

## 21. 禁止事项

1. 将 CSS Pixel 和 Device Pixel 混为一谈。
2. 将 DPR 固定为 1。
3. 只依赖 Window Resize。
4. 在 React Render 阶段创建 ResizeObserver。
5. 在 Vue SSR 阶段访问 DOM。
6. 在不同 Adapter 中重复实现 DPR 计算。
7. 将零尺寸直接解释为 Engine Dispose。
8. 每次 Resize 都重新创建 GPU Device。
9. 不检查资源预算就分配超大 Surface。
10. 使用过期 Resize 消息覆盖新尺寸。
11. 将 Physical Pixel 坐标直接用于 Geometry Layer。
12. 未经授权修改宿主容器 CSS。
13. 在 ResizeObserver 回调中执行复杂同步渲染。
14. 将容器尺寸变化直接等同于 Scene 内容变化。
15. 让 Worker 与主线程独立维护互相矛盾的 Viewport。
16. 通过无界轮询替代正常尺寸观察机制。

---

## 22. 架构决策记录

### ADR-HZA-001：统一尺寸语义

决策：CSS Size、Logical Size、Physical Size 分离。

### ADR-HZA-002：采用统一 Host Size Observer

决策：不同 Framework Adapter 共用尺寸观察契约。

### ADR-HZA-003：DPR 独立管理

决策：建立 Pixel Ratio Provider 和可配置 DPR Policy。

### ADR-HZA-004：Viewport 原子更新

决策：Viewport 更新必须具有版本和事务边界。

### ADR-HZA-005：Resize Coordinator

决策：所有 Resize 操作统一调度和合并。

### ADR-HZA-006：Renderer Surface 独立管理

决策：Canvas、WebGL 和 WebGPU 的 Surface 更新由对应 Renderer 管理。

### ADR-HZA-007：零尺寸不等于销毁

决策：隐藏和零尺寸容器只影响渲染调度，不自动销毁 Engine。

### ADR-HZA-008：Worker Resize 版本化

决策：主线程和 Worker 通过版本化消息同步尺寸状态。

---

## 23. 冻结建议

建议将以下内容作为统一实现基线：

1. CSS、Logical、Physical Size 三层模型。
2. Host Container Binding。
3. ResizeObserver 优先的尺寸观察体系。
4. 独立 DPR Provider。
5. 可配置 Pixel Ratio Policy。
6. 统一 Viewport Manager。
7. 统一 Resize Coordinator。
8. Renderer Surface 独立生命周期。
9. 统一坐标映射。
10. 零尺寸与隐藏容器策略。
11. OffscreenCanvas Resize Version。
12. Pixel Budget 和 Adaptive DPR。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 24. GAQ-08 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 已生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 已生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 已生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 本篇完成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：8/10，剩余 2 篇。**

下一篇：**GAQ-08-09《Adapter 性能优化与更新调度规范》**。