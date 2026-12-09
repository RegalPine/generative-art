# GAQ-08-04：Web Component Adapter 与 Custom Element 规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-04 |
| 规范名称 | Web Component Adapter 与 Custom Element 规范 |
| 所属系列 | GAQ-08 Framework Adapter 与公共 API |
| 产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art-elements` |
| 规范版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Web Components、Custom Elements、Shadow DOM |
| 上游规范 | GAQ-08-01、GAQ-08-03、GAQ-01、GAQ-03、GAQ-04 |

---

## 1. 建设目标

### 1.1 目标

建立基于浏览器原生 Web Components 标准的引擎集成层，使引擎能够不依赖特定前端框架运行。

需要实现：

1. 通过 Custom Elements 提供标准 HTML 标签。
2. 通过 Shadow DOM 隔离组件内部结构和样式。
3. 通过 HTML Attributes、DOM Properties 和 Custom Events 提供标准交互接口。
4. 正确处理 Element 生命周期与 Engine Runtime 生命周期。
5. 支持 Engine Instance 注入和多实例管理。
6. 支持动态配置、Scene 更新和渲染尺寸同步。
7. 支持异步初始化、断开连接和重新连接。
8. 支持 Vue、React、原生 HTML 等宿主环境。
9. 避免 Custom Element 与 Core Runtime 之间形成反向依赖。

### 1.2 非目标

本规范不负责：

- 实现新的 Renderer。
- 将 Web Component 作为 Scene Model。
- 将 DOM 节点转换成 Scene Node。
- 将 Shadow DOM 作为 Renderer 的内部实现。
- 将 Web Component 作为唯一的框架适配方式。
- 在 Custom Element 内实现完整的应用状态管理。

### 1.3 核心原则

| 原则 | 说明 |
|---|---|
| Standards First | 遵循 Web Components 标准 |
| Framework Neutrality | 不依赖 Vue、React 等框架 |
| Core Independence | Core 不依赖 Custom Element |
| Explicit Ownership | Engine 所有权显式定义 |
| Reconnection Safety | 支持断开后重新连接 |
| Attribute Discipline | 区分 Attribute 与 Property |
| Event Contract | 统一 Custom Event 契约 |
| Shadow Isolation | 明确 Shadow DOM 隔离边界 |

---

## 2. Package Architecture

### 2.1 Package 定义

```json
{
  "name": "@regalpine/generative-art-elements",
  "peerDependencies": {
    "@regalpine/generative-art": "^1.0.0"
  }
}
```

该包只依赖 Core Public API，不依赖 Vue 或 React。

### 2.2 目录结构

```text
packages/
└── generative-art-elements/
    ├── src/
    │   ├── elements/
    │   │   ├── generative-art.ts
    │   │   ├── generative-art-canvas.ts
    │   │   └── generative-art-controls.ts
    │   ├── base/
    │   │   ├── EngineElement.ts
    │   │   ├── ElementLifecycle.ts
    │   │   └── ElementOwnership.ts
    │   ├── attributes/
    │   │   ├── AttributeSchema.ts
    │   │   ├── AttributeParser.ts
    │   │   └── PropertyBridge.ts
    │   ├── events/
    │   │   ├── EventBridge.ts
    │   │   └── EventSchema.ts
    │   ├── shadow/
    │   │   ├── ShadowRootManager.ts
    │   │   └── StyleManager.ts
    │   ├── binding/
    │   │   ├── EngineBinding.ts
    │   │   ├── ResizeBinding.ts
    │   │   └── StateBinding.ts
    │   ├── registration/
    │   │   ├── defineElements.ts
    │   │   └── RegistryGuard.ts
    │   └── index.ts
    └── tests/
        ├── unit/
        ├── browser/
        ├── lifecycle/
        ├── integration/
        └── accessibility/
```

### 2.3 架构分层

```text
Host Application
       │
       ▼
Custom Element
       │
       ├── Attribute / Property Bridge
       ├── Event Bridge
       ├── Shadow DOM
       ├── Lifecycle Controller
       ├── Ownership Controller
       └── Resize Controller
       │
       ▼
Web Component Adapter
       │
       ▼
Engine Public API
       │
       ▼
Core Runtime
       │
       ├── Semantic Pipeline
       ├── Scene Model
       ├── Renderer
       ├── Resource Manager
       └── Worker System
```

---

## 3. Custom Element 体系

### 3.1 元素命名

建议采用以下命名：

| Element | 职责 |
|---|---|
| `<generative-art>` | 完整引擎宿主 |
| `<generative-art-canvas>` | 渲染画布宿主 |
| `<generative-art-controls>` | 可选控制界面宿主 |

所有元素必须包含连字符，遵循 Custom Element 命名规则。

### 3.2 核心元素边界

`<generative-art>` 是完整的引擎集成入口。

`<generative-art-canvas>` 是渲染宿主，不应默认创建独立 Runtime。

`<generative-art-controls>` 是可选的 UI 扩展，不得将控制组件职责混入 Core。

### 3.3 元素注册

提供显式注册入口：

```ts
import {
  defineGenerativeArtElements
} from '@regalpine/generative-art-elements'

defineGenerativeArtElements()
```

注册逻辑：

1. 检查 Custom Elements Registry。
2. 检查目标名称是否已经注册。
3. 判断是否为本包对应的构造函数。
4. 对重复注册执行幂等处理。
5. 对名称冲突提供明确错误。

不得静默覆盖其他库已经注册的 Custom Element。

### 3.4 自动注册

可以提供单独的自动注册入口：

```ts
import '@regalpine/generative-art-elements/auto'
```

自动注册必须与默认主入口分离，避免：

- 模块导入时产生不可控副作用。
- SSR 环境发生注册错误。
- 测试环境污染全局 Registry。
- 应用无法控制注册时机。

---

## 4. Shadow DOM 架构

### 4.1 使用原则

默认采用 Shadow DOM，以隔离：

- 内部 Canvas。
- 内部布局结构。
- 组件样式。
- 内部状态展示元素。

但 Shadow DOM 不承担引擎资源隔离职责。

### 4.2 Shadow Mode

```ts
type ShadowMode =
  | 'open'
  | 'closed'
  | 'none'
```

| 模式 | 说明 |
|---|---|
| open | 外部可通过 `shadowRoot` 访问 |
| closed | 外部不能通过标准 `shadowRoot` 属性访问 |
| none | 不创建 Shadow Root |

默认推荐 `open`。

`closed` 不能被视为安全沙箱，也不能阻止脚本通过其他引用访问内部对象。

### 4.3 内部结构

```html
<generative-art>
  #shadow-root
    <div part="container">
      <canvas part="canvas"></canvas>
      <div part="status"></div>
    </div>
</generative-art>
```

内部 DOM 结构不是公共稳定 API，除非通过明确的 Part、Slot 或其他契约公开。

### 4.4 CSS Parts

推荐公开：

| Part | 用途 |
|---|---|
| container | 根容器 |
| canvas | 渲染画布 |
| status | 状态区域 |
| error | 错误展示 |
| loading | 加载展示 |

外部可以使用：

```css
generative-art::part(container) {
  border-radius: 12px;
}

generative-art::part(canvas) {
  display: block;
}
```

### 4.5 CSS Custom Properties

推荐支持：

```css
generative-art {
  --ga-background: transparent;
  --ga-border-radius: 0;
  --ga-loading-color: currentColor;
  --ga-error-color: #c0392b;
}
```

CSS Custom Properties 是外部样式输入，不应直接修改 Engine Material 或 Scene Model。

### 4.6 Slot

允许公开以下插槽：

- `loading`：加载状态展示。
- `error`：错误状态展示。
- `overlay`：外部叠加内容。

Slot 内容属于宿主 UI，不自动进入引擎 Scene。

---

## 5. Attribute 与 Property 契约

### 5.1 基本原则

Custom Element 的外部输入分为：

1. HTML Attribute。
2. JavaScript Property。
3. 方法调用。

三者必须有明确边界。

### 5.2 Attribute 适用范围

适合使用 Attribute 的数据：

- 布尔开关。
- 简单字符串。
- 简单数值。
- 稳定的配置标识。
- 低复杂度展示选项。

不建议使用 Attribute 传递：

- Engine Instance。
- Scene Snapshot。
- 大型 Geometry 数据。
- GPU Resource。
- Worker 对象。
- 回调函数。
- 复杂循环引用对象。

### 5.3 推荐 Attribute

```html
<generative-art
  auto-resize
  observe-dpr
  renderer="auto"
  quality="balanced"
  width="800"
  height="600">
</generative-art>
```

### 5.4 Property API

复杂对象应通过 Property 传入：

```ts
const element = document.querySelector(
  'generative-art'
) as GenerativeArtElement

element.engine = engine

element.configuration = {
  renderer: 'auto',
  quality: 'balanced'
}
```

Property 传递必须保留对象引用，不进行 JSON 字符串化。

### 5.5 Attribute Schema

```ts
interface ElementAttributeDescriptor<T> {
  name: string

  type:
    | 'string'
    | 'number'
    | 'boolean'
    | 'enum'

  defaultValue?: T

  validate?: (value: unknown) => boolean

  parse?: (value: string | null) => T
}
```

所有公开 Attribute 必须登记在统一 Schema 中。

### 5.6 observedAttributes

```ts
static observedAttributes = [
  'renderer',
  'quality',
  'auto-resize',
  'observe-dpr',
  'width',
  'height'
]
```

`attributeChangedCallback` 必须：

- 验证输入。
- 识别无效值。
- 比较新旧值。
- 生成配置 Patch。
- 避免重复更新。
- 处理初始化前的属性变化。

### 5.7 Property 与 Attribute 同步

需要区分：

- Attribute 是字符串化声明输入。
- Property 是 JavaScript 运行时对象输入。

不得无条件双向同步所有 Property 和 Attribute。

对有明确映射关系的简单属性，应定义唯一的数据优先级和更新规则。

---

## 6. Engine Instance 注入与所有权

### 6.1 注入方式

支持三种模式：

| 模式 | 说明 |
|---|---|
| Internal Owned | Element 内部创建 Engine |
| External Borrowed | 外部传入 Engine |
| External Shared | 外部提供共享 Engine 访问租约 |

默认情况下，Element 不应在无法确定所有权时自动销毁外部实例。

### 6.2 Property 契约

```ts
interface GenerativeArtElement {
  engine: EngineInstance | null

  configuration: EngineConfiguration

  readonly status: EngineStatus

  readonly error: EngineError | null
}
```

### 6.3 所有权模型

```ts
type EngineOwnership =
  | 'owned'
  | 'borrowed'
  | 'shared'
```

行为：

| 所有权 | Element Disconnect | Element Dispose |
|---|---|---|
| Owned | 按策略暂停或释放 | 销毁实例 |
| Borrowed | 解除绑定 | 不销毁实例 |
| Shared | 释放当前租约 | 释放当前租约 |

### 6.4 Engine 替换

如果外部重新设置 `engine`：

1. 解除旧 Engine Binding。
2. 取消旧实例的事件订阅。
3. 释放旧实例的 Adapter 资源。
4. 根据所有权策略处理旧实例。
5. 创建新的 Engine Binding。
6. 建立新实例事件订阅。
7. 更新状态。

所有替换操作必须具备 Generation Guard，防止旧实例异步回调污染新实例。

---

## 7. Element 生命周期

### 7.1 Custom Element 生命周期

| 回调 | Adapter 行为 |
|---|---|
| constructor | 初始化轻量状态 |
| connectedCallback | 建立宿主绑定 |
| disconnectedCallback | 解除或暂停绑定 |
| attributeChangedCallback | 更新配置 |
| adoptedCallback | 处理文档迁移 |

### 7.2 生命周期状态机

```text
CREATED
   │
   ▼
CONNECTED
   │
   ▼
INITIALIZING
   │
   ▼
READY
   │
   ▼
DISCONNECTING
   │
   ├── RECONNECTING
   │
   └── DISPOSED
```

实际状态模型还应包括：

- INITIALIZATION_FAILED。
- SUSPENDED。
- RECOVERING。
- DISPOSING。

### 7.3 构造函数约束

Custom Element 构造函数应保持轻量。

禁止在 constructor 中：

- 创建 GPU Device。
- 初始化 Worker。
- 执行 Renderer 初始化。
- 访问依赖连接状态的 DOM。
- 执行耗时同步计算。
- 创建不可释放的全局资源。

### 7.4 连接与初始化

`connectedCallback` 可以启动异步初始化，但必须具备：

- 幂等初始化。
- 异步错误处理。
- 连接状态校验。
- Generation Guard。
- 重复连接防护。

### 7.5 断开与重新连接

浏览器 DOM 操作可能导致元素短暂断开后重新插入。

因此：

`disconnectedCallback` 不得无条件销毁 Engine Instance。

推荐：

1. 标记当前连接 Generation。
2. 解除 DOM 监听和 ResizeObserver。
3. 按策略暂停渲染。
4. 等待明确的永久销毁操作。
5. 重新连接时验证实例状态。
6. 恢复或重建宿主绑定。

不得依赖不受控的固定延时判断永久卸载。

### 7.6 显式 Dispose

提供：

```ts
interface DisposableElement {
  dispose(): Promise<void>
}
```

显式 Dispose 应：

- 阻止新的初始化。
- 取消可取消任务。
- 清理订阅。
- 解除宿主绑定。
- 释放 Adapter 资源。
- 根据所有权处理 Engine。
- 标记终态。

---

## 8. 事件系统

### 8.1 事件命名

统一使用：

```text
ga-engine-ready
ga-engine-error
ga-engine-status-change
ga-scene-change
ga-frame-complete
ga-quality-change
ga-renderer-change
```

事件名称使用小写 kebab-case。

### 8.2 Custom Event

```ts
interface EngineElementEvent<T> {
  type: string
  detail: T
}
```

推荐：

```ts
element.dispatchEvent(
  new CustomEvent('ga-engine-ready', {
    detail: {
      engineId: engine.id
    },
    bubbles: true,
    composed: true
  })
)
```

### 8.3 Event Contract

| 字段 | 说明 |
|---|---|
| type | 事件名称 |
| detail | 结构化数据 |
| bubbles | 是否冒泡 |
| composed | 是否跨 Shadow DOM 边界 |
| cancelable | 是否允许取消 |

### 8.4 Shadow DOM 事件边界

需要让宿主外部监听的事件，应根据契约设置 `composed: true`。

不需要外部访问的内部事件不得无条件暴露。

### 8.5 事件数据

`detail` 必须是稳定的数据契约。

不得直接暴露：

- GPU Device。
- Renderer 内部对象。
- Worker 内部实例。
- 可变 Scene 内部对象。
- Runtime 私有字段。

### 8.6 高频事件

Frame 级事件可能非常频繁。

必须支持：

- 事件过滤。
- 节流。
- 批量通知。
- 订阅级别开关。
- 事件采样。

默认不建议将每帧完整指标作为 DOM Custom Event 对外广播。

### 8.7 事件异常隔离

宿主事件监听器异常不得破坏 Runtime。

Adapter 必须将 Engine 内部事件转发与 DOM 事件分发分离。

---

## 9. 公共方法

### 9.1 方法定义

```ts
interface GenerativeArtElement {
  initialize(): Promise<void>

  start(): Promise<void>

  stop(): Promise<void>

  suspend(): Promise<void>

  resume(): Promise<void>

  render(): Promise<FrameResult>

  dispose(): Promise<void>
}
```

以上方法必须映射到 Core Public API 中真实存在的能力。

如果 Core 尚未提供某项能力，Adapter 不得自行伪造同名语义。

### 9.2 方法约束

- 方法调用应具有明确状态前置条件。
- 非法状态应返回结构化错误。
- 重复调用必须具备幂等或明确拒绝语义。
- 异步调用必须能够识别过期 Generation。
- `dispose()` 后不允许重新初始化同一终态实例。

### 9.3 公共状态

```ts
type ElementStatus =
  | 'created'
  | 'connected'
  | 'initializing'
  | 'ready'
  | 'suspended'
  | 'failed'
  | 'disposing'
  | 'disposed'
```

Element Status 与 Engine Status 不得混为一个状态机。

---

## 10. 尺寸与 DPR 管理

### 10.1 宿主尺寸

Element 必须支持：

- 固定宽高。
- CSS 自适应。
- 容器尺寸监听。
- DPR 变化检测。
- 隐藏状态下的尺寸处理。

### 10.2 ResizeObserver

默认使用 ResizeObserver。

要求：

1. 连接后创建。
2. 断开时释放。
3. 忽略无效尺寸。
4. 合并高频尺寸变化。
5. 通过版本号防止过期 Resize。
6. 不在尺寸未变化时重复提交更新。

### 10.3 DPR

必须区分：

- CSS Pixel。
- Logical Pixel。
- Device Pixel。
- Renderer Attachment Size。

DPR 更新需要通过 Engine Resize Contract 完成。

不得将 DPR 直接写入 Scene Transform。

### 10.4 零尺寸

当 Element 宽或高为零时：

- 不得执行无意义的资源分配。
- 可以暂停渲染。
- 必须保留必要状态。
- 恢复有效尺寸后重新调度渲染。

---

## 11. 配置更新与属性变更

### 11.1 更新流程

```text
HTML Attribute / JS Property
            │
            ▼
       Input Parser
            │
            ▼
       Schema Validation
            │
            ▼
       Configuration Diff
            │
            ▼
      Configuration Patch
            │
            ▼
        Engine API
            │
            ▼
    Pipeline Invalidation
```

### 11.2 更新原则

- 无效属性不进入 Runtime。
- 相同值不产生重复更新。
- 多个属性变更可以合并为一个 Patch。
- 配置更新具有版本标识。
- 异步更新使用 Generation Guard。
- 复杂 Scene 修改必须通过 Scene Transaction。

### 11.3 初始化前属性变化

Custom Element 可能在连接之前就收到 Attribute 或 Property 设置。

Adapter 必须缓存初始化前的有效配置，并在 Engine 初始化时一次性应用。

不得因多个初始化前属性变化产生重复初始化。

---

## 12. SSR 与跨环境兼容

### 12.1 服务端导入

主入口必须允许在不支持 Custom Elements 的环境中安全导入。

模块顶层不得无条件访问：

- window。
- document。
- customElements。
- HTMLElement。
- HTMLCanvasElement。
- GPU。
- Worker。

### 12.2 注册时机

Custom Element 注册只能在浏览器环境显式执行。

推荐：

```ts
export function defineGenerativeArtElements(
  registry?: CustomElementRegistry
): void {
  const target =
    registry ??
    globalThis.customElements

  // 检查注册状态并定义元素
}
```

实际实现必须先验证 `globalThis.customElements` 是否存在，不得在 SSR 环境中无条件调用。

### 12.3 Declarative Shadow DOM

可以探索 Declarative Shadow DOM 以改善 SSR 输出，但 V1.0 不将其设为必要条件。

必须验证：

- 浏览器兼容性。
- Hydration 行为。
- Shadow Root 接管策略。
- 样式一致性。

### 12.4 Hydration

服务端可以输出占位结构。

客户端注册 Custom Element 后完成升级和初始化。

必须避免重复创建 Shadow Root、重复初始化 Engine 和重复注册事件。

---

## 13. 与 Vue、React 的集成

### 13.1 框架中立性

Web Component 是独立集成接口。

Vue 和 React Adapter 不应依赖 Web Component 才能运行。

三者通过 Core Public API 保持一致。

### 13.2 Vue

Vue 中可以直接使用：

```html
<generative-art
  renderer="auto"
  quality="balanced">
</generative-art>
```

复杂对象应通过 DOM Property 设置，而不是直接将其序列化成 Attribute。

### 13.3 React

React 对 Custom Element 的 Property 和 Event 处理行为与普通 HTML Element 存在差异。

React 集成必须：

- 验证目标 React 版本。
- 明确复杂 Property 的赋值方式。
- 必要时使用 Ref 设置 DOM Property。
- 通过原生 Event Listener 处理自定义事件。
- 避免依赖未经验证的事件名称自动映射。

### 13.4 框架一致性

相同 Engine 配置在 Vue Adapter、React Adapter 和 Web Component Adapter 中应具有一致的引擎语义。

表现层差异不得改变 Scene、Pipeline 和 Renderer 的执行结果。

---

## 14. 安全与隔离

### 14.1 Shadow DOM 不等于安全沙箱

Shadow DOM 仅提供 DOM 和 CSS 封装，不提供 JavaScript 安全隔离。

不得将其描述为 Plugin Sandbox。

### 14.2 输入验证

所有 Attribute 和 Property 必须经过 Schema Validation。

禁止未经验证的外部输入直接进入：

- Renderer Configuration。
- Resource Allocation。
- Worker Task。
- Scene Transaction。

### 14.3 资源预算

Element 应支持与 Runtime 资源预算体系集成。

不得通过创建大量 Custom Element 绕过 Worker、GPU 或内存预算。

### 14.4 外部资源

图像、字体和其他外部资源必须遵循 Core Resource Manager 的安全策略。

跨域资源失败必须转换为结构化错误。

---

## 15. 诊断与错误模型

### 15.1 错误分类

| 分类 | 示例 |
|---|---|
| REGISTRATION | Custom Element 注册冲突 |
| ATTRIBUTE | Attribute 格式错误 |
| PROPERTY | Property 类型错误 |
| INITIALIZATION | Engine 初始化失败 |
| OWNERSHIP | 实例所有权冲突 |
| LIFECYCLE | 非法生命周期调用 |
| RENDERER | Renderer 初始化或执行失败 |
| RESOURCE | 资源加载或分配失败 |
| EVENT | 事件转发失败 |
| ENVIRONMENT | 浏览器能力不满足 |

### 15.2 错误码

建议：

```text
GAQ-WCE-001 REGISTRATION_CONFLICT
GAQ-WCE-002 INVALID_ATTRIBUTE
GAQ-WCE-003 INVALID_PROPERTY
GAQ-WCE-004 ENGINE_INITIALIZATION_FAILED
GAQ-WCE-005 OWNERSHIP_CONFLICT
GAQ-WCE-006 INVALID_LIFECYCLE_OPERATION
GAQ-WCE-007 STALE_GENERATION
GAQ-WCE-008 RENDERER_UNAVAILABLE
GAQ-WCE-009 RESOURCE_ALLOCATION_FAILED
GAQ-WCE-010 RESIZE_FAILED
GAQ-WCE-011 EVENT_DISPATCH_FAILED
GAQ-WCE-012 ENVIRONMENT_UNSUPPORTED
```

### 15.3 诊断指标

至少记录：

- Element ID。
- Engine ID。
- Element Lifecycle State。
- Engine Lifecycle State。
- Generation。
- Initialization Duration。
- Renderer Type。
- Resize Count。
- Event Dispatch Count。
- Resource Ownership Summary。
- Failure Count。

诊断信息不得包含敏感业务数据或未经授权的 Scene 内容。

---

## 16. 测试与质量保证

### 16.1 单元测试

- Attribute Parser。
- Attribute Schema。
- Property Bridge。
- Event Bridge。
- Registry Guard。
- Ownership Controller。
- Lifecycle Controller。
- Generation Guard。

### 16.2 浏览器测试

覆盖：

- Chromium。
- Firefox。
- WebKit。

重点测试 Custom Elements、Shadow DOM、ResizeObserver 和事件传播行为。

具体版本矩阵由发布时的浏览器支持政策确定。

### 16.3 生命周期测试

覆盖：

- Create → Connect。
- Connect → Disconnect。
- Disconnect → Reconnect。
- Connect → Dispose。
- Initialize → Disconnect。
- Initialize → Reconnect。
- Engine Replacement。
- Attribute Update。
- Adopted Into Another Document。

### 16.4 集成测试

覆盖：

- 原生 HTML。
- Vue。
- React。
- 多实例。
- 嵌套 DOM。
- Shadow DOM。
- SSR 安全导入。
- Hydration。
- GPU Context Lost。
- Worker 失败与恢复。

### 16.5 验收清单

| ID | 验收标准 |
|---|---|
| WCE-001 | Package 独立于框架 |
| WCE-002 | Core 不依赖 Web Component |
| WCE-003 | Custom Element 命名合法 |
| WCE-004 | 注册操作幂等 |
| WCE-005 | 注册冲突明确报告 |
| WCE-006 | 支持显式注册 |
| WCE-007 | 自动注册入口独立 |
| WCE-008 | 支持 Shadow DOM |
| WCE-009 | 支持 CSS Parts |
| WCE-010 | 支持 CSS Custom Properties |
| WCE-011 | 支持 Attribute Schema |
| WCE-012 | 支持复杂 Property |
| WCE-013 | Attribute 更新经过验证 |
| WCE-014 | 初始化前配置可以缓存 |
| WCE-015 | 支持 Owned Instance |
| WCE-016 | 支持 Borrowed Instance |
| WCE-017 | 支持 Shared Instance |
| WCE-018 | Engine 替换安全 |
| WCE-019 | 生命周期状态机完整 |
| WCE-020 | 支持断开后重新连接 |
| WCE-021 | 支持显式 Dispose |
| WCE-022 | 支持 Custom Event |
| WCE-023 | 事件冒泡行为明确 |
| WCE-024 | Shadow DOM 事件传播正确 |
| WCE-025 | 高频事件可控制 |
| WCE-026 | ResizeObserver 清理正确 |
| WCE-027 | DPR 更新正确 |
| WCE-028 | SSR 安全导入 |
| WCE-029 | Vue 和 React 集成通过测试 |
| WCE-030 | 生命周期、资源和错误诊断完整 |

---

## 17. 分阶段实施计划

### V1：Custom Element 基础

- 建立 Package。
- 实现 Element Base Class。
- 实现显式注册。
- 实现 Shadow DOM。
- 实现基础生命周期。

### V2：Engine 集成

- 实现 Engine Binding。
- 实现所有权模型。
- 实现初始化和销毁。
- 实现 Engine 替换。
- 实现 Generation Guard。

### V3：输入输出契约

- 实现 Attribute Schema。
- 实现 Property Bridge。
- 实现 Custom Event。
- 实现公共方法。
- 实现配置 Patch。

### V4：渲染宿主

- 实现 Canvas Host。
- 实现 ResizeObserver。
- 实现 DPR 管理。
- 实现加载和错误状态。
- 实现资源回收。

### V5：跨框架和发布

- Vue 集成验证。
- React 集成验证。
- SSR 安全测试。
- 浏览器兼容测试。
- 文档、示例和 CI。

---

## 18. 禁止事项

1. Core 依赖 Custom Element。
2. 模块导入时无条件注册元素。
3. 在 constructor 中初始化 GPU 或 Worker。
4. 在断开连接时无条件 Dispose Engine。
5. 将 Shadow DOM 当作安全沙箱。
6. 使用 Attribute 传递大型复杂对象。
7. 通过 JSON 序列化传递 Engine Instance。
8. 无条件双向同步 Property 和 Attribute。
9. 暴露 Runtime 内部对象作为 DOM Event Detail。
10. 将 Element Status 和 Engine Status 混为一体。
11. 未验证浏览器环境就访问 DOM API。
12. 允许旧 Generation 回调覆盖新实例。
13. 无界广播 Frame 级事件。
14. 通过 DOM 操作绕过 Scene Transaction。
15. 在没有资源预算约束的情况下无限创建 Engine Instance。

---

## 19. 架构决策记录

### ADR-WCE-001：采用独立 Web Component Package

**决策：** 使用 `@regalpine/generative-art-elements`。

理由：提供原生框架无关的集成方式。

### ADR-WCE-002：采用显式注册

**决策：** 默认通过 `defineGenerativeArtElements()` 注册。

理由：降低模块副作用，支持 SSR 和测试隔离。

### ADR-WCE-003：默认使用 Open Shadow DOM

**决策：** 默认使用 `open` Shadow Root。

理由：兼顾样式隔离、调试和集成能力。

### ADR-WCE-004：区分 Attribute 与 Property

**决策：** 简单声明值使用 Attribute，复杂对象使用 Property。

理由：遵循 Web Components 数据传递语义。

### ADR-WCE-005：断开连接不等同销毁

**决策：** Disconnect 与 Dispose 分离。

理由：支持 DOM 移动和重新连接。

### ADR-WCE-006：显式所有权管理

**决策：** Owned、Borrowed、Shared 三种所有权。

理由：防止外部 Engine 被错误释放。

### ADR-WCE-007：使用 Custom Events

**决策：** 采用结构化 Custom Event 对外暴露事件。

理由：提供跨框架统一的事件接口。

### ADR-WCE-008：SSR 安全导入

**决策：** 模块导入与元素注册分离。

理由：保证非浏览器环境兼容。

---

## 20. 冻结建议

建议将以下内容作为后续实现基线：

1. 独立 Web Component Package。
2. 显式 Custom Element 注册。
3. 默认 Open Shadow DOM。
4. Attribute 和 Property 分离。
5. Engine Instance 所有权显式管理。
6. Disconnect 与 Dispose 分离。
7. Custom Event 作为统一事件接口。
8. ResizeObserver 管理宿主尺寸。
9. SSR 环境安全导入。
10. Vue、React 与原生 HTML 共享同一 Core Contract。

**当前状态：Proposed，等待架构确认，不代表已经实现或通过测试。**

---

## 21. GAQ-08 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 本篇完成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 待生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 待生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 待生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 待生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 待生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 待生成 |

**GAQ-08 系列进度：4/10，剩余 6 篇。**

下一篇：**GAQ-08-05《Adapter 生命周期、所有权与资源清理统一规范》**。