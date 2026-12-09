# GAQ-09-09：兼容性、跨浏览器与跨设备测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-09 |
| 规范名称 | 兼容性、跨浏览器与跨设备测试规范 |
| 所属系列 | GAQ-09 测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-00-01、GAQ-04-01、GAQ-04-11、GAQ-08-01、GAQ-08-07、GAQ-08-08、GAQ-09-01、GAQ-09-05、GAQ-09-07 |
| 关联规范 | GAQ-04、GAQ-05、GAQ-06、GAQ-08、GAQ-09-08 |

---

## 1. 规范目标

### 1.1 建设目标

建立统一的兼容性测试体系，验证 Generative Geometric Art Engine 在不同浏览器、操作系统、硬件设备、GPU 后端、显示环境和运行模式下的可用性与行为一致性。

兼容性质量必须具备：

1. **环境可识别性**：能够识别当前运行环境及其实际能力。
2. **功能可用性**：核心功能在声明支持的环境中能够正常运行。
3. **语义一致性**：相同输入和配置能够保持相同的领域语义。
4. **视觉可接受性**：不同渲染后端和设备产生的视觉差异处于规定容差内。
5. **降级可控性**：高级能力不可用时能够执行明确的回退策略。
6. **故障可恢复性**：环境能力变化、资源丢失和运行时故障不会导致不可控状态。
7. **兼容性可追踪性**：每项兼容性结论都能够关联浏览器、设备、Renderer、测试场景和测试证据。

### 1.2 核心问题

本规范重点验证：

- 不同浏览器是否能够加载和运行核心引擎。
- 不同 JavaScript 引擎是否存在行为差异。
- Canvas2D、WebGL、WebGPU 的能力是否符合预期。
- 不同 GPU、驱动和浏览器组合是否产生异常。
- Worker、OffscreenCanvas 和 Transferable 是否正常工作。
- 不同设备像素比和显示分辨率是否影响输出。
- 不同色彩空间和 Alpha 模式是否导致不可接受的视觉差异。
- 不同浏览器的字体、文本测量和图像处理是否存在差异。
- React、Vue 和 Web Component Adapter 是否能够在目标框架环境中正常工作。
- SSR、Hydration、Worker 和浏览器主线程环境是否具有正确的隔离边界。
- 设备能力变化时，Renderer Selector 是否能够正确选择或回退。

### 1.3 非目标

本规范不负责：

- 定义 Renderer 的内部实现架构。
- 定义浏览器和 GPU 的底层实现细节。
- 规定所有浏览器必须提供相同的硬件加速能力。
- 要求不同 GPU 产生逐像素完全相同的输出。
- 代替视觉回归测试。
- 代替性能基准和压力测试。
- 维护所有第三方浏览器和设备的无限兼容矩阵。
- 对未经验证的浏览器版本作兼容性承诺。

---

## 2. 兼容性质量模型

### 2.1 兼容性维度

兼容性分为八个维度：

| 维度 | 英文 | 验证内容 |
|---|---|---|
| 浏览器兼容性 | Browser Compatibility | 浏览器 API 和执行行为 |
| 操作系统兼容性 | OS Compatibility | 操作系统环境差异 |
| 设备兼容性 | Device Compatibility | 桌面、移动和其他设备 |
| GPU 兼容性 | GPU Compatibility | GPU、驱动和图形能力 |
| Renderer 兼容性 | Renderer Compatibility | Canvas2D、WebGL、WebGPU |
| 显示兼容性 | Display Compatibility | DPR、分辨率、色彩和 Alpha |
| 框架兼容性 | Framework Compatibility | React、Vue、Web Component |
| 运行模式兼容性 | Execution Compatibility | Main Thread、Worker、SSR 等 |

### 2.2 兼容性等级

定义五级兼容性等级：

| 等级 | 名称 | 含义 |
|---|---|---|
| C0 | Unsupported | 不在支持范围内 |
| C1 | Basic Compatible | 核心基础能力可用 |
| C2 | Functional Compatible | 声明的主要功能可用 |
| C3 | Semantic Compatible | 核心语义和行为符合契约 |
| C4 | Verified Compatible | 通过完整兼容性验证 |

等级描述的是验证范围和证据完整度，不是浏览器性能排名。

例如：

- 某浏览器支持 Canvas2D，但不支持 WebGPU，可以达到 C2。
- 某设备能够正确执行六层语义 Pipeline，但视觉差异尚未完成验证，可以达到 C3 的部分能力结论。
- 某浏览器、设备和 Renderer 组合通过全部指定测试，才可以对该组合声明 C4。

### 2.3 兼容性声明的粒度

兼容性声明必须关联：

```text
Browser
  + Browser Version
  + Operating System
  + Device Class
  + GPU Profile
  + Renderer
  + Execution Mode
  + Feature Set
  + Test Evidence
```

不得仅使用“支持 Chrome”或“支持 Safari”这样的宽泛描述作为完整兼容性声明。

### 2.4 兼容性与一致性的区别

必须区分：

- API Compatibility：API 是否可用。
- Functional Compatibility：功能是否能够执行。
- Semantic Compatibility：语义结果是否一致。
- Visual Compatibility：视觉输出是否符合容差。
- Performance Compatibility：性能是否达到目标。
- Operational Compatibility：生命周期、恢复和资源管理是否正常。

某项功能能够运行，不代表它的语义、视觉和性能均已验证。

---

## 3. 兼容性测试总体架构

### 3.1 逻辑架构

```mermaid
flowchart TD
    A[Compatibility Test Specification] --> B[Environment Matrix]
    B --> C[Browser and Device Collector]
    C --> D[Capability Detection]
    D --> E[Compatibility Test Planner]
    E --> F[Browser Test Runner]
    E --> G[Device Test Runner]
    E --> H[Renderer Test Runner]
    F --> I[Result Collector]
    G --> I
    H --> I
    I --> J[Compatibility Analyzer]
    J --> K[Compatibility Evidence]
    K --> L[Support Matrix]
    L --> M[Release Quality Gate]
```

### 3.2 核心组件

| 组件 | 职责 |
|---|---|
| Compatibility Specification | 定义兼容性要求 |
| Environment Matrix | 管理测试环境组合 |
| Environment Collector | 收集浏览器和设备信息 |
| Capability Detector | 检测实际运行能力 |
| Compatibility Test Planner | 生成测试计划 |
| Browser Test Runner | 执行浏览器测试 |
| Device Test Runner | 执行设备测试 |
| Renderer Test Runner | 执行图形后端测试 |
| Result Collector | 汇总测试结果 |
| Compatibility Analyzer | 分析差异和失败 |
| Compatibility Evidence Store | 保存兼容性证据 |
| Support Matrix | 维护支持声明 |
| Release Quality Gate | 执行兼容性门禁 |

### 3.3 测试原则

1. 以实际能力检测为基础，不以浏览器名称推断能力。
2. 测试环境必须可识别、可追踪。
3. 不同兼容性维度必须独立判定。
4. 兼容性测试必须区分功能失败与环境不支持。
5. 视觉差异必须结合语义和色彩标准判断。
6. 浏览器升级必须触发必要的回归验证。
7. 兼容性支持范围必须与真实测试证据一致。

---

## 4. 浏览器兼容性治理

### 4.1 浏览器测试范围

建议覆盖以下浏览器系列：

| 浏览器系列 | 重点环境 |
|---|---|
| Chromium 系 | Chrome、Edge 及其他 Chromium 浏览器 |
| Firefox 系 | Firefox Desktop |
| WebKit 系 | Safari macOS、Safari iOS |
| 移动 Chromium 系 | Android Chrome |
| 其他目标浏览器 | 按实际产品支持政策纳入 |

具体浏览器及版本范围由产品支持政策决定。

浏览器名称相同不代表运行环境完全相同。不同操作系统、GPU 驱动和浏览器版本可能影响实际能力。

### 4.2 浏览器版本管理

必须区分：

- Current Stable。
- Previous Stable。
- Extended Support Version（如适用）。
- Preview/Beta。
- Legacy Version。

建议策略：

- Stable 是正式兼容性验证基线。
- Previous Stable 用于验证升级兼容性。
- Preview/Beta 用于提前发现潜在破坏性变化。
- Legacy 仅在产品明确承诺支持时进入正式矩阵。

Preview/Beta 测试结果不能自动作为正式支持声明。

### 4.3 浏览器功能测试

至少覆盖：

- ES Module 加载。
- Package Exports。
- JavaScript 语言特性。
- TypedArray。
- WebAssembly（如使用）。
- Canvas2D。
- WebGL。
- WebGPU。
- Worker。
- OffscreenCanvas。
- ResizeObserver。
- requestAnimationFrame。
- ImageBitmap。
- Font Loading。
- Blob 与图像导出。
- Pointer Events。
- AbortController。
- Web Crypto（如使用）。

具体 API 是否进入测试集合，应由引擎实际依赖决定。

### 4.4 JavaScript 运行时差异

必须测试：

- 浮点数运算和容差。
- TypedArray 行为。
- 排序稳定性和显式排序规则。
- Promise 和异步任务顺序。
- 微任务与宏任务调度。
- Worker 消息顺序。
- 结构化克隆。
- 资源回收行为。
- 错误传播和异常处理。

不能将依赖特定浏览器执行顺序的偶然行为作为引擎契约。

### 4.5 浏览器测试矩阵

浏览器测试至少包括：

| 测试类型 | 验证目标 |
|---|---|
| Module Loading | 包加载与导入 |
| API Availability | Web API 可用性 |
| Core Runtime | Runtime 生命周期 |
| Semantic Pipeline | 六层语义执行 |
| Canvas Rendering | Canvas2D 输出 |
| WebGL Rendering | WebGL 输出 |
| WebGPU Rendering | WebGPU 输出 |
| Worker Execution | Worker 任务执行 |
| Resource Lifecycle | 资源管理 |
| Export | 图像导出 |
| Recovery | Renderer 和 Runtime 恢复 |
| Framework Adapter | 框架集成 |

---

## 5. 操作系统兼容性

### 5.1 测试范围

建议覆盖：

- Windows。
- macOS。
- Linux。
- Android。
- iOS/iPadOS。

实际支持范围以产品目标市场和发布策略为准。

### 5.2 操作系统差异

重点关注：

- 浏览器图形栈。
- GPU 驱动。
- 字体系统。
- 图像解码。
- 色彩管理。
- 高 DPI 显示。
- 文件导出。
- Worker 调度。
- 电源与热管理。
- 浏览器后台节流。

### 5.3 系统能力不可假设

引擎不得假定：

- 所有操作系统都具有相同的 GPU 能力。
- 所有桌面浏览器都提供相同的图形扩展。
- 所有移动设备都允许持续后台渲染。
- 所有系统都支持相同的字体和文本测量结果。
- 所有系统都具有相同的最大纹理尺寸或资源限制。

能力差异必须进入 Capability Profile。

---

## 6. 设备兼容性与设备分层

### 6.1 设备分类

建议定义：

| 设备类别 | 典型特征 |
|---|---|
| Desktop High | 高性能桌面设备 |
| Desktop Standard | 常规桌面设备 |
| Laptop | 笔记本设备 |
| Tablet | 平板设备 |
| Mobile High | 高性能移动设备 |
| Mobile Standard | 常规移动设备 |
| Low Resource | 低资源设备 |

设备分类是测试分层，不是对具体产品的性能保证。

### 6.2 设备描述模型

```ts
interface DeviceProfile {
  deviceId: string;

  category:
    | 'desktop-high'
    | 'desktop-standard'
    | 'laptop'
    | 'tablet'
    | 'mobile-high'
    | 'mobile-standard'
    | 'low-resource';

  operatingSystem: string;
  browser: string;
  browserVersion: string;

  cpu?: {
    architecture?: string;
    logicalCoreCount?: number;
  };

  memory?: {
    reportedBytes?: number;
    confidence: 'measured' | 'estimated' | 'unknown';
  };

  gpu?: {
    vendor?: string;
    model?: string;
    renderer?: string;
  };

  display: {
    width: number;
    height: number;
    devicePixelRatio: number;
  };
}
```

设备信息必须尊重浏览器隐私限制。

无法取得的字段应为 Unknown，不得通过 User Agent 或设备名称臆造硬件信息。

### 6.3 设备代表性

正式设备矩阵应覆盖：

- 高性能设备。
- 常规设备。
- 低资源设备。
- 高 DPR 设备。
- 大分辨率设备。
- 小屏幕设备。
- 触摸输入设备。
- 不同 GPU 厂商或图形架构。

不要求测试所有具体设备型号，但必须覆盖具有实质差异的设备类别。

### 6.4 设备降级验证

低资源设备必须重点验证：

- Renderer 回退。
- Quality Profile 降级。
- Worker 数量限制。
- 资源预算。
- 大场景拒绝或受控处理。
- 长时间运行稳定性。
- 页面恢复和重新初始化。

---

## 7. GPU 与图形设备兼容性

### 7.1 GPU 兼容性范围

覆盖：

- GPU Vendor。
- GPU Architecture。
- Driver Version。
- Graphics API。
- Browser Graphics Backend。
- Device Limits。
- Shader/Feature Support。
- Context/Device Recovery。

### 7.2 GPU Profile

建议定义：

```ts
interface GPUProfile {
  vendor?: string;
  architecture?: string;
  deviceModel?: string;
  driverVersion?: string;

  backend: 'webgl' | 'webgpu' | 'unknown';

  limits?: Record<string, number>;

  features?: string[];

  confidence:
    | 'verified'
    | 'reported'
    | 'unknown';
}
```

GPU Profile 必须区分浏览器提供的信息和实际验证结果。

### 7.3 WebGL 兼容性

必须验证：

- WebGL 版本。
- Context 创建。
- Required Extensions。
- Shader Compilation。
- Texture Limits。
- Buffer Limits。
- Framebuffer Completeness。
- Blend State。
- Context Lost。
- Context Restore。
- Offscreen Worker 支持情况。

扩展缺失时应进入 Capability Negotiation，而不是假定所有设备均支持。

### 7.4 WebGPU 兼容性

必须验证：

- `navigator.gpu` 能力入口。
- Adapter 请求。
- Adapter 可用性。
- Device 创建。
- Feature 支持。
- Limits。
- WGSL 编译。
- Pipeline 创建。
- Texture 和 Buffer 能力。
- Queue 提交。
- Device Lost。
- Worker 中的实际可用性。

以下状态必须区分：

1. API 不存在。
2. API 存在但无可用 Adapter。
3. Adapter 可用但缺少 Required Feature。
4. Device 创建失败。
5. Device 创建成功但执行失败。
6. Device 正常执行。
7. Device Lost 后恢复成功或失败。

不能仅通过 `navigator.gpu` 是否存在判断 WebGPU 完全可用。

### 7.5 GPU 驱动兼容性

GPU 驱动变化可能影响：

- Shader 编译。
- 图形资源分配。
- 渲染输出。
- 性能表现。
- Context 稳定性。
- Device 恢复行为。

兼容性测试必须保留驱动信息（如果可获取），并将驱动升级纳入代表性回归。

---

## 8. Renderer 跨后端兼容性

### 8.1 后端覆盖

| Renderer | 基础验证 | 语义验证 | 输出验证 | 恢复验证 |
|---|---|---|---|---|
| Canvas2D | 必须 | 必须 | 必须 | 必须 |
| WebGL | 必须 | 必须 | 必须 | 必须 |
| WebGPU | 必须 | 必须 | 必须 | 必须 |

不支持某个后端的环境必须明确记录 Unsupported 或 Blocked，而不是将其作为测试失败。

### 8.2 统一语义输入

跨 Renderer 测试必须使用相同的：

- Scene Snapshot。
- Semantic Pipeline 输入。
- Geometry 数据。
- Pattern 数据。
- Layout 结果。
- Motion 时间点。
- Color 配置。
- Material 描述。
- Viewport。
- DPR。
- 输出色彩配置。

### 8.3 语义一致性

必须验证：

- 几何位置与尺寸。
- 变换矩阵。
- 图案实例数量。
- 图层和绘制顺序。
- 裁剪语义。
- Fill Rule。
- Stroke 语义。
- Alpha 语义。
- Blend Mode 语义。
- 纹理坐标。
- 渐变方向和范围。

后端可以采用不同实现方式，但不能擅自改变领域语义。

### 8.4 后端差异分类

跨 Renderer 差异分为：

| 差异类型 | 示例 | 处理方式 |
|---|---|---|
| Semantic Difference | 几何位置错误 | 必须修复 |
| Contract Difference | API 行为不一致 | 必须修复 |
| Rasterization Difference | 边缘像素差异 | 容差判断 |
| Color Difference | 色彩转换差异 | 色彩规范验证 |
| Performance Difference | 执行耗时不同 | 性能基准判断 |
| Capability Difference | 缺少某项 GPU Feature | 能力协商和回退 |

### 8.5 Renderer 回退

必须验证：

- WebGPU 初始化失败后选择 WebGL。
- WebGL 不可用时选择 Canvas2D。
- 用户 Strict Preference 下不允许静默回退。
- Preferred Preference 下能够按照策略回退。
- Auto Preference 下能够根据实际能力选择。
- 回退结果可解释、可诊断。
- 后端切换不污染 Runtime 和 Scene 状态。

具体回退路径必须服从 Renderer Selector 的配置和能力约束，不能假定所有环境都必然存在完整的后备链。

---

## 9. 显示、DPR 与输出兼容性

### 9.1 显示环境

测试应覆盖：

- 不同屏幕分辨率。
- 不同 CSS 尺寸。
- 不同 DPR。
- DPR 动态变化。
- 浏览器缩放。
- 页面缩放。
- 横竖屏变化。
- 容器尺寸变化。
- 零尺寸和隐藏状态。

### 9.2 DPR 兼容性

必须验证：

- Logical Size。
- Physical Size。
- Drawing Buffer Size。
- Surface Size。
- Viewport Size。

各尺寸之间的换算必须符合 GAQ-08-08。

不能假定设备 DPR 恒定，也不能将浏览器窗口尺寸直接作为物理像素尺寸。

### 9.3 色彩空间兼容性

覆盖：

- sRGB。
- Linear sRGB。
- Display P3（环境支持时）。
- OKLab。
- OKLCH。
- Alpha。
- Premultiplied Alpha。

必须区分：

- 引擎内部颜色表达。
- Renderer 内部计算空间。
- 输出 Surface 色彩空间。
- 浏览器合成与显示行为。

### 9.4 Alpha 兼容性

验证：

- Straight Alpha。
- Premultiplied Alpha。
- Transparent Background。
- Opaque Background。
- Blend。
- Image Export。

特别检查不同浏览器对透明画布、图像导出和颜色合成的差异。

### 9.5 输出格式兼容性

根据实际产品需求验证：

- ImageData。
- ImageBitmap。
- Blob。
- PNG。
- JPEG。
- WebP（环境支持时）。

格式不可用时应返回明确能力信息或错误，不得静默输出错误格式。

---

## 10. 字体、文本与图像资源兼容性

### 10.1 字体兼容性

不同浏览器和操作系统可能采用不同字体回退、字形布局和抗锯齿实现。

必须测试：

- Font Loading。
- Font Family Fallback。
- Font Weight。
- Font Style。
- Font Size。
- Text Measurement。
- Baseline。
- Letter Spacing。
- Text Alignment。
- Missing Font。
- Font Load Failure。

### 10.2 文本一致性

应区分：

- 文本内容一致性。
- 字符编码一致性。
- 排版语义一致性。
- 文本尺寸一致性。
- 字形栅格化一致性。

不能要求不同操作系统下所有字体像素完全相同。

如果文字布局参与几何定位，必须为文本测量建立明确的误差容忍范围。

### 10.3 图像兼容性

必须验证：

- 图片解码。
- ImageBitmap 创建。
- 图片方向。
- 图像尺寸。
- Alpha 通道。
- 色彩配置。
- 跨域加载限制。
- 资源释放。
- 图像导出。

图像跨域失败必须有明确错误状态，不能静默使用不完整资源。

### 10.4 外部资源隔离

测试 Fixture 应优先使用：

- 固定本地资源。
- 版本化测试资源。
- 确定性资源地址。
- 可验证内容 Hash 的资源。

不应依赖不稳定的公共远程资源作为正式基准输入。

---

## 11. Worker 与 OffscreenCanvas 兼容性

### 11.1 Worker 基础能力

必须验证：

- Dedicated Worker。
- Worker Module。
- MessageChannel。
- Structured Clone。
- Transferable。
- ArrayBuffer。
- ImageBitmap。
- Worker Error。
- Worker Termination。
- Worker Recovery。

### 11.2 OffscreenCanvas 能力

必须分别验证：

1. OffscreenCanvas API 是否存在。
2. 是否可以创建 OffscreenCanvas。
3. 是否支持 Canvas 转移。
4. Worker 是否能够取得有效 Rendering Context。
5. 实际绘制是否成功。
6. 输出是否正确。
7. 资源是否能够正确释放。

不能仅凭 API 存在就认定完整 Worker Rendering 可用。

### 11.3 SharedArrayBuffer

SharedArrayBuffer 属于可选能力。

测试必须考虑：

- 跨源隔离要求。
- COOP/COEP。
- 浏览器安全策略。
- 共享内存创建。
- Atomics 能力。
- 资源生命周期。

核心功能不得强制依赖 SharedArrayBuffer。

### 11.4 Worker 执行模式

至少验证：

- Main Thread。
- Single Worker。
- Worker Pool。
- Offscreen Worker。
- Hybrid。

每种模式都必须遵循统一 Task Contract 和资源所有权规则。

### 11.5 Worker 兼容性降级

Worker 不可用时：

- 应依据任务类型决定是否回退主线程。
- 大任务不应无条件回退。
- 资源所有权不得发生非法转移。
- 取消和超时语义必须保持一致。
- 降级状态必须可观察。

---

## 12. 框架与集成环境兼容性

### 12.1 React Adapter

验证：

- React 版本兼容。
- Provider。
- Hooks。
- Strict Mode。
- Concurrent Rendering。
- useSyncExternalStore。
- SSR。
- Hydration。
- Mount/Unmount。
- 多实例。
- Engine Ownership。

不得依赖 React Render 阶段执行引擎副作用。

### 12.2 Vue Adapter

验证：

- Vue 版本兼容。
- Composition API。
- provide/inject。
- Composables。
- shallowRef。
- markRaw。
- Lifecycle。
- KeepAlive。
- SSR。
- Hydration。
- 多实例。

Engine Instance 不应被深度响应式代理。

### 12.3 Web Component Adapter

验证：

- Custom Elements 注册。
- Shadow DOM。
- Attribute/Property。
- connectedCallback。
- disconnectedCallback。
- Reconnection。
- Custom Events。
- CSS Parts。
- SSR 安全导入。

重复注册和多实例场景必须具有确定行为。

### 12.4 框架版本矩阵

正式兼容性矩阵应管理：

- 当前支持的框架主版本。
- 必要的最低版本。
- 计划验证的未来版本。
- 已停止支持的版本。

具体最低版本必须根据实际依赖、构建和测试结果确认，不能仅依据文档中的候选版本形成正式承诺。

### 12.5 集成兼容性

还应验证：

- Vite。
- Webpack。
- Rollup。
- 其他声明支持的构建工具。
- ESM。
- TypeScript。
- Tree Shaking。
- Package Exports。
- CSS 导入。
- SSR 构建。

构建工具兼容性必须与浏览器运行时兼容性分开判定。

---

## 13. SSR、Hydration 与跨环境兼容性

### 13.1 SSR 测试

验证：

- 模块导入不访问浏览器专属全局对象。
- 服务端不创建 Canvas。
- 服务端不创建 Worker。
- 服务端不初始化 GPU。
- Runtime 创建与初始化分离。
- 不同请求之间 Engine Instance 隔离。

### 13.2 Hydration 测试

验证：

- 服务端输出与客户端初始结构一致。
- Hydration 不触发重复初始化。
- 不产生不必要的 Runtime。
- Generation Guard 生效。
- 浏览器能力检测在客户端执行。
- Renderer 选择在合法环境中执行。

### 13.3 Worker 环境

Worker 环境与 Window 环境必须使用不同的 Environment Profile。

不允许假定 Worker 中存在：

- document。
- window。
- DOM。
- 完整 Canvas DOM API。

### 13.4 Node.js 与测试环境

若核心包声明支持 Node.js 或无浏览器测试环境，必须单独验证：

- 模块加载。
- 领域算法。
- Scene Model。
- 序列化。
- 非浏览器 Runtime 能力。
- Renderer 缺失时的明确行为。

不能将 Node.js 中的 Mock Canvas 结果等同于真实浏览器 Renderer 兼容性。

---

## 14. 环境能力检测与协商

### 14.1 Environment Provider

建议统一环境能力描述：

```ts
interface EnvironmentCapability {
  name: string;

  availability:
    | 'available'
    | 'unavailable'
    | 'unknown';

  verification:
    | 'detected'
    | 'initialized'
    | 'executed'
    | 'verified';

  source:
    | 'api-detection'
    | 'runtime-probe'
    | 'integration-test'
    | 'user-configuration';

  reason?: string;
}
```

### 14.2 能力检测层级

能力检测分为：

| 层级 | 说明 |
|---|---|
| L0 API Detection | API 是否存在 |
| L1 Capability Detection | 是否支持所需能力 |
| L2 Initialization Probe | 是否能够初始化 |
| L3 Execution Probe | 是否能够执行实际任务 |
| L4 Conformance Verification | 是否符合行为契约 |

能力检测的层级越高，结论越可靠。

### 14.3 检测原则

- User Agent 仅用于环境标识和辅助诊断。
- 不使用 User Agent 直接决定所有 Renderer 能力。
- 不使用浏览器名称代替 Feature Detection。
- 不使用 GPU 名称推断所有 GPU Limits。
- 不使用 API 存在推断初始化成功。
- 不使用初始化成功推断实际执行正确。

### 14.4 Capability Profile

能力配置必须能够被 Runtime、Renderer Selector 和 Adapter 使用。

```ts
interface EnvironmentProfile {
  profileId: string;
  environment: string;

  capabilities: EnvironmentCapability[];

  rendererCandidates: string[];
  executionModes: string[];

  detectedAt: string;
  version: string;
}
```

Profile 应具有版本号和生成时间。

### 14.5 能力动态变化

测试以下变化：

- WebGL Context Lost。
- WebGPU Device Lost。
- 页面进入后台。
- 页面恢复前台。
- 设备屏幕方向变化。
- DPR 变化。
- 容器尺寸变化。
- Worker 异常退出。
- 浏览器资源限制变化。

能力状态变化后，必须验证相关缓存和执行策略能够正确失效或重新评估。

---

## 15. 跨环境一致性验证

### 15.1 一致性层级

跨环境测试采用以下层级：

| 层级 | 名称 | 验证目标 |
|---|---|---|
| E0 | API Consistency | 公共 API 契约一致 |
| E1 | Semantic Consistency | 领域语义一致 |
| E2 | Structural Consistency | 场景和输出结构一致 |
| E3 | Numerical Consistency | 数值结果在容差内 |
| E4 | Visual Consistency | 视觉输出在容差内 |
| E5 | Operational Consistency | 生命周期和恢复行为一致 |

### 15.2 数值一致性

数值比较应区分：

- Exact Equality。
- Absolute Tolerance。
- Relative Tolerance。
- Domain-specific Tolerance。

浮点运算不应默认要求所有环境都产生完全相同的二进制结果。

但对于不应产生差异的稳定领域数据，必须执行严格相等性验证。

### 15.3 视觉一致性

视觉测试必须复用 GAQ-09-07：

- Pixel Difference。
- Color Difference。
- Structural Difference。
- Geometry Difference。
- Perceptual Difference。
- Temporal Difference。

不得仅使用像素差异判断所有视觉兼容问题。

### 15.4 确定性要求

跨环境确定性等级遵循 GAQ-09-01：

- D0：完全确定。
- D1：语义确定。
- D2：数值容差确定。
- D3：视觉容差确定。
- D4：环境依赖。

每个测试场景必须声明预期确定性等级。

---

## 16. 兼容性测试矩阵设计

### 16.1 矩阵维度

完整矩阵可能包含：

```text
Browser
× Browser Version
× Operating System
× Device Class
× GPU Profile
× Renderer
× Execution Mode
× Display Profile
× Framework
× Framework Version
```

组合数量会快速增长，因此不要求所有组合都进行全量测试。

### 16.2 测试矩阵分层

建议采用四级矩阵：

| 矩阵 | 范围 | 执行频率 |
|---|---|---|
| M0 Core | 核心浏览器与桌面环境 | 每次 PR |
| M1 Extended | 扩展浏览器和设备类别 | Main/Nightly |
| M2 Full | 完整目标支持矩阵 | RC |
| M3 Exploratory | 新浏览器、新设备和 Preview | 定期探索 |

### 16.3 组合测试策略

当完整矩阵过大时，可以采用：

- Pairwise Testing。
- Risk-based Selection。
- Boundary Combination。
- Capability-based Partitioning。
- Historical Failure-based Selection。

但必须遵守：

1. 核心支持组合不能仅依靠 Pairwise 覆盖。
2. 关键 GPU 后端必须有实际执行环境。
3. Worker 和 OffscreenCanvas 必须有独立测试组合。
4. SSR 和 Hydration 必须在真实服务端环境验证。
5. 重大浏览器升级必须重新评估高风险组合。

### 16.4 代表性设备集

建议建立可维护的代表性设备集合：

- 桌面 Chromium + 主流 GPU。
- 桌面 Firefox + 独立或集成 GPU。
- macOS Safari + Apple GPU。
- iOS Safari + 移动 GPU。
- Android Chrome + 移动 GPU。
- 低资源设备 + Canvas2D 回退。
- WebGPU 可用环境。
- WebGPU 不可用环境。

该集合是测试覆盖建议，不构成对所有设备型号的支持承诺。

---

## 17. 兼容性故障分类

### 17.1 故障分类

| 类型 | 说明 |
|---|---|
| API Missing | API 不存在 |
| Feature Missing | 缺少必要能力 |
| Initialization Failure | 初始化失败 |
| Execution Failure | 实际执行失败 |
| Semantic Mismatch | 语义结果不一致 |
| Visual Mismatch | 视觉输出不一致 |
| Numerical Mismatch | 数值超出容差 |
| Performance Degradation | 性能明显退化 |
| Lifecycle Failure | 生命周期异常 |
| Recovery Failure | 故障恢复失败 |
| Integration Failure | 框架或构建集成失败 |

### 17.2 故障严重级别

| 级别 | 说明 | 示例 |
|---|---|---|
| P0 | 核心功能不可用或数据破坏 | Runtime 状态损坏 |
| P1 | 主要能力不可用 | 主流环境核心渲染失败 |
| P2 | 局部能力不可用 | 某个非核心 Renderer Feature 失败 |
| P3 | 有限视觉或性能差异 | 非关键像素差异 |
| P4 | 诊断和文档问题 | 环境信息不完整 |

### 17.3 故障归因

故障应关联：

- Browser。
- Browser Version。
- OS。
- Device。
- GPU。
- Driver。
- Renderer。
- Capability Profile。
- Scenario。
- Fixture。
- Engine Version。
- Error Code。

如果证据不足以归因，必须标记 Unknown，不得直接归咎于浏览器或硬件。

---

## 18. 兼容性支持政策

### 18.1 支持状态

定义五种支持状态：

| 状态 | 说明 |
|---|---|
| Supported | 已纳入正式支持范围 |
| Verified | 已通过指定验证矩阵 |
| Conditional | 满足特定能力条件后支持 |
| Experimental | 实验性支持 |
| Unsupported | 不支持 |

### 18.2 支持声明

每项支持声明至少包含：

- 浏览器和版本范围。
- 操作系统。
- 设备类别。
- 必要能力。
- 可用 Renderer。
- 已验证功能。
- 已知限制。
- 测试证据版本。

### 18.3 条件支持

Conditional 支持必须明确：

- 依赖的 API。
- 必要 Feature。
- 降级路径。
- 不支持的功能。
- 用户可见的限制。

不能以“理论上可以运行”作为正式支持依据。

### 18.4 弃用政策

停止支持某环境时，应：

1. 识别受影响的用户环境。
2. 更新支持矩阵。
3. 更新文档和发布说明。
4. 处理必要的 API 降级。
5. 保留历史兼容性证据。
6. 明确最后支持版本。

---

## 19. 测试自动化与执行策略

### 19.1 自动化架构

兼容性测试平台应支持：

- Browser Launcher。
- Device Connector。
- Environment Collector。
- Capability Probe。
- Test Fixture Loader。
- Test Runner。
- Renderer Adapter。
- Screenshot Capture。
- Result Aggregator。
- Compatibility Analyzer。

### 19.2 浏览器自动化

浏览器自动化可以使用 Playwright 等工具作为测试执行基础设施。

工具选择不应改变测试契约。

测试平台必须明确：

- 浏览器版本。
- 浏览器启动参数。
- GPU 加速配置。
- 是否使用 Headless。
- 是否启用真实 GPU。
- 是否使用模拟设备。
- 是否启用网络隔离。

### 19.3 真实设备与模拟设备

模拟设备适用于：

- 视口尺寸测试。
- DPR 测试。
- 部分输入事件测试。
- 基础响应式布局测试。

真实设备用于验证：

- 实际 GPU。
- 驱动行为。
- 真实 Worker 能力。
- 设备内存限制。
- 移动浏览器生命周期。
- 真实触摸输入。
- 热降频与电源管理。

模拟设备通过不代表真实设备通过。

### 19.4 自动化结果

每个环境执行结果必须具备：

- Environment ID。
- Test Run ID。
- Browser Version。
- OS。
- Device Profile。
- Renderer。
- Capability Profile。
- Scenario ID。
- Result。
- Evidence Reference。

### 19.5 执行失败策略

必须区分：

- Test Failed。
- Environment Unavailable。
- Browser Launch Failed。
- Device Disconnected。
- Capability Unsupported。
- Infrastructure Failure。
- Test Inconclusive。

基础设施失败不得作为引擎兼容性失败，也不得自动标记为通过。

---

## 20. 兼容性质量门禁

### 20.1 门禁等级

| 门禁 | 测试要求 |
|---|---|
| G0 Local | 本地核心环境验证 |
| G1 PR | 核心浏览器与基础 Renderer |
| G2 Main | 扩展浏览器与核心能力 |
| G3 Nightly | 多设备和多后端矩阵 |
| G4 RC | 完整支持矩阵和回归 |
| G5 Release | 正式兼容性声明审核 |

### 20.2 门禁规则

以下情况不得通过正式发布门禁：

- 声明支持的核心环境出现 P0 故障。
- 核心 Semantic Contract 不一致。
- 主流支持环境无法完成初始化。
- Renderer 回退违反用户配置。
- 资源所有权发生错误转移。
- Worker 故障导致 Runtime 不可恢复。
- 关键视觉语义超出容差。
- 兼容性报告缺少关键环境信息。

### 20.3 豁免机制

兼容性测试豁免必须具备：

- 豁免原因。
- 影响环境。
- 影响功能。
- 风险评估。
- 临时处理策略。
- 责任人。
- 过期时间。
- 重新验证计划。

不得永久豁免关键兼容性问题。

---

## 21. 兼容性证据与报告

### 21.1 CompatibilityEvidence

```ts
interface CompatibilityEvidence {
  evidenceId: string;

  environmentId: string;
  browser: string;
  browserVersion: string;
  operatingSystem: string;

  deviceProfileId?: string;
  gpuProfileId?: string;

  renderer: string;
  executionMode: string;

  capabilityProfileVersion: string;

  testSuiteVersion: string;
  engineVersion: string;
  commitHash?: string;

  passedCount: number;
  failedCount: number;
  skippedCount: number;
  blockedCount: number;

  compatibilityLevel: string;
  supportStatus: string;

  knownLimitations?: string[];

  createdAt: string;
}
```

### 21.2 报告内容

兼容性报告至少包含：

1. 测试环境。
2. 浏览器和版本。
3. 操作系统。
4. 设备类别。
5. GPU 信息。
6. Renderer。
7. 执行模式。
8. 能力检测结果。
9. 测试场景。
10. 功能测试结果。
11. 语义测试结果。
12. 视觉测试结果。
13. 生命周期测试结果。
14. 已知限制。
15. 支持状态。
16. 证据引用。

### 21.3 历史证据

兼容性证据应按 Engine Version 和环境版本保存。

浏览器升级后应保留升级前的证据，以便比较兼容性变化。

---

## 22. 验收标准

### 22.1 浏览器与操作系统

- CTC-001：建立正式浏览器支持矩阵。
- CTC-002：支持浏览器版本记录。
- CTC-003：支持操作系统环境记录。
- CTC-004：能够区分 Stable、Preview 和 Legacy 环境。
- CTC-005：核心模块能够在声明支持的浏览器环境加载。
- CTC-006：支持核心 JavaScript 行为测试。
- CTC-007：支持浏览器 API 能力检测。
- CTC-008：支持不同操作系统环境的代表性测试。

### 22.2 设备与 GPU

- CTC-009：建立设备分类模型。
- CTC-010：支持设备环境信息采集。
- CTC-011：无法获取的硬件信息标记为 Unknown。
- CTC-012：建立 GPU Profile。
- CTC-013：支持 WebGL 初始化和执行验证。
- CTC-014：支持 WebGPU 分阶段能力验证。
- CTC-015：支持 Context Lost 和 Device Lost 测试。
- CTC-016：支持 GPU Feature 和 Limits 验证。

### 22.3 Renderer 与显示

- CTC-017：支持 Canvas2D 兼容性测试。
- CTC-018：支持 WebGL 兼容性测试。
- CTC-019：支持 WebGPU 兼容性测试。
- CTC-020：支持 Renderer 回退测试。
- CTC-021：支持跨后端语义一致性验证。
- CTC-022：支持 DPR 和视口变化测试。
- CTC-023：支持色彩空间和 Alpha 测试。
- CTC-024：支持图像导出格式验证。

### 22.4 Worker 与框架

- CTC-025：支持 Worker 基础能力验证。
- CTC-026：支持 OffscreenCanvas 分阶段能力验证。
- CTC-027：支持 Worker 故障和恢复测试。
- CTC-028：支持 React Adapter 兼容性测试。
- CTC-029：支持 Vue Adapter 兼容性测试。
- CTC-030：支持 Web Component Adapter 兼容性测试。
- CTC-031：支持 SSR 和 Hydration 测试。

### 22.5 一致性与治理

- CTC-032：支持跨环境语义一致性验证。
- CTC-033：支持视觉容差和差异报告。
- CTC-034：支持兼容性故障分类。
- CTC-035：支持 Compatibility Evidence。
- CTC-036：支持兼容性矩阵分级。
- CTC-037：支持正式支持状态管理。
- CTC-038：支持 CI 兼容性质量门禁。
- CTC-039：不将模拟设备结果等同于真实设备验证。
- CTC-040：所有正式兼容性声明均能够追踪到有效测试证据。

---

## 23. 分阶段实施计划

### Phase 1：环境模型与基础矩阵

目标：

- 建立 Environment Profile。
- 建立 Browser Matrix。
- 建立 Device Profile。
- 建立 Capability Profile。
- 建立 Compatibility Evidence。

交付：

- 环境模型。
- 浏览器支持矩阵。
- 基础能力检测。
- 兼容性报告结构。

### Phase 2：浏览器与 Renderer 验证

目标：

- 覆盖主要浏览器。
- 覆盖 Canvas2D、WebGL、WebGPU。
- 验证 Renderer Selector 和回退。
- 建立基础跨后端语义测试。

交付：

- Browser Compatibility Suite。
- Renderer Compatibility Suite。
- Capability Negotiation Tests。
- Renderer Fallback Tests。

### Phase 3：设备与显示环境验证

目标：

- 覆盖桌面、移动和平板设备。
- 覆盖不同 GPU 类别。
- 覆盖 DPR、分辨率和色彩环境。
- 建立真实设备测试能力。

交付：

- Device Matrix。
- GPU Compatibility Suite。
- Display Compatibility Suite。
- 真实设备证据。

### Phase 4：Worker 与框架集成验证

目标：

- 覆盖 Worker 和 OffscreenCanvas。
- 覆盖 React、Vue 和 Web Component。
- 覆盖 SSR 和 Hydration。
- 验证不同运行模式的行为一致性。

交付：

- Worker Compatibility Suite。
- Framework Compatibility Suite。
- SSR/Hydration Suite。
- 跨环境集成报告。

### Phase 5：兼容性质量门禁

目标：

- 建立自动化矩阵执行。
- 建立兼容性历史证据。
- 建立支持政策。
- 建立发布门禁和回归机制。

交付：

- Compatibility Matrix Registry。
- Compatibility Analyzer。
- Compatibility Quality Gate。
- Release Compatibility Report。

---

## 24. 禁止事项

1. 禁止仅根据 User Agent 判断完整功能支持。
2. 禁止仅凭 API 存在判断能力可用。
3. 禁止仅凭初始化成功判断功能执行正确。
4. 禁止将模拟设备测试等同于真实设备测试。
5. 禁止将浏览器兼容性与 GPU 兼容性混为一谈。
6. 禁止将视觉差异全部视为语义错误。
7. 禁止使用视觉容差掩盖几何和领域语义错误。
8. 禁止假定不同 GPU 具有相同 Feature 和 Resource Limits。
9. 禁止假定 Worker 中存在完整 DOM API。
10. 禁止将 SharedArrayBuffer 作为核心功能的强制依赖。
11. 禁止在 Strict Renderer Preference 下静默切换后端。
12. 禁止将浏览器测试失败直接归因于引擎代码。
13. 禁止将环境或基础设施故障标记为兼容性通过。
14. 禁止在缺乏真实设备证据时声明全面移动设备兼容。
15. 禁止将未经验证的浏览器版本纳入正式支持声明。
16. 禁止在发布过程中无审查地扩大或缩小支持矩阵。
17. 禁止以兼容性测试通过替代性能和视觉质量验证。

---

## 25. 架构决策记录（ADR）

### ADR-CTC-001：以环境和能力为基础进行兼容性判断

**决策**：兼容性判断采用 Environment Profile 和 Capability Profile，不依赖浏览器名称进行硬编码推断。

**理由**：同一浏览器在不同操作系统、GPU 和驱动环境中可能具有不同能力。

### ADR-CTC-002：兼容性采用多维度分级

**决策**：将 API、功能、语义、视觉、性能和运行稳定性分别判定。

**理由**：单一的“支持/不支持”无法准确表达复杂运行环境中的能力差异。

### ADR-CTC-003：建立代表性设备矩阵

**决策**：采用设备类别、GPU 类别和风险驱动的代表性矩阵，而非穷举所有设备型号。

**理由**：完整设备组合不可穷举，必须通过风险和能力维度控制测试规模。

### ADR-CTC-004：真实设备测试与模拟设备测试分离

**决策**：模拟设备主要验证布局和部分输入行为，真实设备承担 GPU、资源和系统生命周期验证。

**理由**：模拟环境不能完全代表真实硬件行为。

### ADR-CTC-005：跨 Renderer 以语义一致为基础

**决策**：跨后端测试首先验证语义一致性，再验证输出容差。

**理由**：不同渲染技术可以具有合理的栅格化差异，但不能改变领域语义。

### ADR-CTC-006：能力检测采用分阶段验证

**决策**：区分 API Detection、Capability Detection、Initialization、Execution 和 Conformance。

**理由**：能力存在不代表能力可执行，更不代表执行结果正确。

### ADR-CTC-007：支持声明必须绑定测试证据

**决策**：所有正式兼容性声明必须关联环境、版本、测试结果和限制说明。

**理由**：避免无证据的兼容性承诺。

### ADR-CTC-008：兼容性矩阵分级执行

**决策**：采用 PR、Main、Nightly、RC 和 Release 分层矩阵。

**理由**：在保证关键覆盖的前提下控制测试成本。

---

## 26. 规范冻结建议

本规范建议作为 GAQ-09 系列兼容性治理基础规范进入评审。

建议冻结以下核心决策：

1. 兼容性采用多维度模型，不以单一浏览器标签定义。
2. 以 Environment Profile 和 Capability Profile 作为环境描述基础。
3. 浏览器、操作系统、设备和 GPU 分层治理。
4. API 存在、能力可用、初始化成功、实际执行和契约符合分别验证。
5. Canvas2D、WebGL、WebGPU 建立独立兼容性测试。
6. 跨 Renderer 首先保证语义一致，再验证视觉容差。
7. Worker 和 OffscreenCanvas 采用真实能力探测。
8. 框架 Adapter 与 SSR/Hydration 独立验证。
9. 采用代表性设备矩阵和风险驱动的组合策略。
10. 正式支持声明必须具备可追踪测试证据。

**当前状态：Proposed。**

本规范定义兼容性测试目标、架构、数据模型和验收标准，不代表已完成全部浏览器、操作系统、GPU 和真实设备的兼容性测试。

---

## 27. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-04-01 | Renderer 统一契约 |
| GAQ-04-05 | Renderer Selector |
| GAQ-04-06 | Capability Negotiation |
| GAQ-04-07 | Renderer 资源生命周期 |
| GAQ-04-08 | Renderer 执行调度 |
| GAQ-04-11 | Renderer 一致性测试 |
| GAQ-05-01 | Worker 架构 |
| GAQ-05-02 | Worker 消息协议 |
| GAQ-05-06 | OffscreenCanvas Worker 渲染 |
| GAQ-06-08 | 性能验证体系 |
| GAQ-08-01 | Framework Adapter 总体架构 |
| GAQ-08-07 | SSR 与 Hydration |
| GAQ-08-08 | 尺寸和 DPR 适配 |
| GAQ-09-01 | 测试体系总体治理 |
| GAQ-09-05 | Render Graph 与 Renderer 测试 |
| GAQ-09-07 | 视觉回归和确定性测试 |
| GAQ-09-08 | 性能基准与压力测试 |

---

**文档结束**

**规范编号：GAQ-09-09**

**版本：V1.0**

**状态：Proposed**