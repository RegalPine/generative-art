# GAQ-08-10：Adapter 一致性测试、示例与发布治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-08-10 |
| 规范名称 | Adapter 一致性测试、示例与发布治理规范 |
| 所属系列 | GAQ-08：框架适配与公共 API |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 适配包 | `@regalpine/generative-art-react`、`@regalpine/generative-art-vue`、`@regalpine/generative-art-elements` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-08-01 ～ GAQ-08-09 |
| 关联规范 | GAQ-01、GAQ-03、GAQ-04、GAQ-05、GAQ-06、GAQ-09、GAQ-10 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Framework Adapter 的统一测试、示例、兼容性验证和发布治理体系，确保 React、Vue、Web Component 三类适配器具有一致的 Engine 接入语义、生命周期行为、状态订阅行为、资源所有权和错误处理能力。

本规范重点解决：

1. 不同框架 Adapter 的公共 API 语义不一致。
2. 相同 Engine 操作在不同框架下行为不一致。
3. 生命周期和资源清理缺乏跨框架一致性验证。
4. SSR、Hydration 和浏览器环境兼容性缺少系统测试。
5. 示例代码与真实 API 契约脱节。
6. Adapter Package 之间的版本和依赖关系缺乏治理。
7. 发布过程缺乏兼容性检查和质量门禁。
8. 用户无法通过标准示例快速理解不同框架的集成方式。

### 1.2 核心原则

| 原则 | 规范要求 |
|---|---|
| Contract First | 先定义统一契约，再实现框架适配 |
| Semantic Consistency | 不同 Adapter 不得改变 Core 语义 |
| Testable Lifecycle | 生命周期必须可自动化验证 |
| Ownership Safety | 资源所有权必须可验证 |
| Example as Specification | 示例必须体现真实公共 API |
| Compatibility Governance | 兼容性必须有明确矩阵 |
| Release Reproducibility | 发布过程必须可重复 |
| Independent Packaging | 每个 Adapter 可以独立安装和发布 |
| Core Isolation | Core 不得依赖任何具体 UI 框架 |
| Backward Compatibility | 公共 API 变更必须遵循版本治理 |

### 1.3 非目标

本规范不负责：

- Core Runtime 内部测试框架的全部设计。
- Renderer 的底层一致性测试。
- 六层语义算法的完整测试体系。
- NPM Registry 的运营管理。
- 应用产品自身的业务测试。

这些内容由对应的 Core、Renderer、Semantic 和产品工程规范管理。

---

## 2. Adapter 一致性模型

### 2.1 一致性定义

Adapter 一致性不是要求不同框架具有完全相同的 API 形式，而是要求它们遵循相同的底层行为契约。

例如：

| 能力 | React | Vue | Web Component |
|---|---|---|---|
| Engine 注入 | Context/Props | provide/inject | Property |
| 状态订阅 | Hooks | Composables | Property/Event |
| 生命周期 | Effect | Lifecycle Hooks | Custom Element Lifecycle |
| 事件通知 | Callback/Hook | Event/Composable | CustomEvent |
| 尺寸同步 | Host Binding | Host Binding | Host Binding |
| 资源清理 | Effect Cleanup | Scope Cleanup | Disconnect/Dispose |
| SSR | Framework SSR | Framework SSR | 客户端注册 |

形式可以不同，但 Engine 生命周期、资源所有权、错误语义和运行结果必须一致。

### 2.2 一致性层级

定义四个层级：

| 层级 | 名称 | 说明 |
|---|---|---|
| A0 | API Consistency | 公共能力和参数语义一致 |
| A1 | Behavioral Consistency | 操作结果和状态转换一致 |
| A2 | Lifecycle Consistency | 生命周期与资源清理一致 |
| A3 | Operational Consistency | 异常、恢复和环境行为一致 |

所有正式发布的 Adapter 必须通过 A0、A1、A2。

A3 必须覆盖其声明支持的运行环境和能力范围。

### 2.3 一致性测试对象

统一测试对象：

- Engine Creation。
- Engine Initialization。
- Engine Start/Stop。
- Engine Suspend/Resume。
- Engine State Subscription。
- Scene Snapshot Subscription。
- Event Subscription。
- Configuration Update。
- Host Binding。
- Resize/DPR。
- Resource Ownership。
- Cleanup/Dispose。
- Error Propagation。
- Async Generation Guard。
- SSR/Hydration。
- Multi-instance Isolation。

---

## 3. 统一测试架构

### 3.1 测试体系

```text
Adapter Test System
    │
    ├── Contract Test Suite
    │
    ├── Behavioral Test Suite
    │
    ├── Lifecycle Test Suite
    │
    ├── Framework Integration Suite
    │
    ├── SSR/Hydration Suite
    │
    ├── Compatibility Suite
    │
    ├── Performance Suite
    │
    ├── Example Verification Suite
    │
    └── Release Verification Suite
```

### 3.2 核心测试组件

| 组件 | 职责 |
|---|---|
| Adapter Test Runner | 统一测试执行 |
| Contract Fixture | 提供统一契约测试数据 |
| Mock Engine | 模拟 Core Engine |
| Real Engine Fixture | 使用真实 Core Engine 验证 |
| Lifecycle Tracker | 记录生命周期行为 |
| Resource Tracker | 记录资源创建和释放 |
| Event Recorder | 记录事件顺序 |
| State Recorder | 记录状态变化 |
| Environment Matrix | 管理运行环境 |
| Compatibility Reporter | 输出兼容性报告 |
| Example Verifier | 验证示例代码 |
| Release Gate | 发布质量门禁 |

### 3.3 Mock 与 Real Engine

两类测试必须同时存在。

**Mock Engine 测试：**

用于：

- 生命周期边界。
- 异步操作。
- 错误注入。
- 调用顺序。
- 资源释放次数。
- 事件通知。
- Generation Guard。

**Real Engine 测试：**

用于：

- 实际 Core API 集成。
- Runtime 行为。
- Scene Snapshot。
- Renderer Binding。
- Resize 和 DPR。
- 真实资源生命周期。

不得仅通过 Mock Engine 测试证明 Adapter 完整兼容 Core。

### 3.4 测试隔离

每个测试必须具有独立的：

- Engine Instance。
- Adapter Instance。
- Container。
- Event Recorder。
- Resource Tracker。
- Subscription Scope。

测试结束后必须验证没有遗留资源和未完成任务。

---

## 4. 跨框架公共契约测试

### 4.1 Contract Test Definition

建议建立统一的契约测试定义：

```ts
interface AdapterContractSuite {
  adapterName: string;
  adapterVersion: string;

  createFixture(): Promise<AdapterFixture>;

  testInitialization(): Promise<void>;
  testLifecycle(): Promise<void>;
  testStateSubscription(): Promise<void>;
  testEventSubscription(): Promise<void>;
  testOwnership(): Promise<void>;
  testCleanup(): Promise<void>;
  testErrorPropagation(): Promise<void>;
}
```

该接口用于描述测试能力，不意味着三个框架必须公开同一套运行时 API。

### 4.2 Engine Creation

必须验证：

- 可以使用外部 Engine Instance。
- 可以由 Adapter 创建 Engine（如果该 Adapter 提供此模式）。
- Owned/Borrowed 语义正确。
- 创建失败可以正确传播。
- 多实例之间相互隔离。
- 不会在组件 Render 阶段执行非预期副作用。

### 4.3 Initialization

必须验证：

- 初始化成功。
- 初始化失败。
- 重复初始化。
- 并发初始化。
- 初始化中途销毁。
- 初始化完成后组件已失效。
- 初始化结果与 Generation 一致。

重复初始化的行为必须符合 Core API 契约，不得由不同 Adapter 自行定义不同语义。

### 4.4 Lifecycle

统一验证：

```text
Created
  │
  ▼
Initializing
  │
  ▼
Ready
  │
  ▼
Active
  │
  ├── Suspend
  │      │
  │      ▼
  │   Suspended
  │      │
  │      ▼
  │    Resume
  │
  ▼
Unbinding
  │
  ▼
Releasing
  │
  ▼
Disposed
```

必须覆盖：

- 正常状态转换。
- 非法状态转换。
- 重复调用。
- 异步竞态。
- 中途失败。
- 组件重挂载。
- Engine 外部销毁。
- Adapter 主动销毁。

### 4.5 State Subscription

必须验证：

- 初始状态可获取。
- 状态变化可以通知。
- 无关状态变化不会导致不必要通知。
- 订阅者可以独立取消订阅。
- 多订阅者互不影响。
- 取消订阅后不会继续接收通知。
- Snapshot 满足稳定性约束。
- 过期 Generation 的通知不会污染新实例。

### 4.6 Event Subscription

必须验证：

- 事件类型正确。
- 事件顺序正确。
- 事件数据完整。
- 监听器异常隔离。
- 监听器重复注册行为明确。
- 取消订阅后事件不再分发。
- 关键事件不被错误合并。
- 可合并事件遵循声明策略。

### 4.7 Ownership

必须覆盖：

| Ownership | 预期行为 |
|---|---|
| Owned | Adapter 负责销毁 |
| Borrowed | Adapter 不得销毁外部 Engine |
| Shared | 按共享管理契约释放租约 |

必须验证：

- 不重复 Dispose。
- 不提前 Dispose。
- 不遗漏 Owned Engine。
- 不销毁 Borrowed Engine。
- 多 Adapter 共享实例时遵循统一管理策略。

### 4.8 Cleanup

清理测试必须验证：

1. Subscription 已取消。
2. Event Listener 已移除。
3. Resize Observer 已释放。
4. Pending Operation 已取消或失效。
5. Temporary Resource 已释放。
6. Owned Engine 已按策略销毁。
7. Cleanup 重复执行具有幂等性。
8. 清理失败能够被记录和报告。

---

## 5. React Adapter 测试规范

### 5.1 测试环境

建议采用：

- React Testing Library。
- Vitest 或 Jest。
- jsdom 或真实浏览器环境。
- React Profiler。
- Mock ResizeObserver。
- Mock Engine Fixture。

具体版本必须由项目依赖基线确定。

### 5.2 Provider 测试

必须覆盖：

- Provider 正常初始化。
- Provider 嵌套。
- Provider 替换 Engine。
- Provider 使用 Borrowed Engine。
- Provider 使用 Owned Engine。
- Provider 卸载。
- 初始化失败。
- Strict Mode 重复 Effect。
- 多 Provider 实例隔离。

### 5.3 Hooks 测试

必须覆盖：

- `useEngine`
- `useEngineState`
- `useEngineStatus`
- `useEngineEvent`
- `useSceneSnapshot`
- `useEngineSelector`
- `useEngineReady`

重点验证：

- Hook 订阅生命周期。
- Hook 返回值稳定性。
- Selector 更新范围。
- Equality Function 行为。
- 组件卸载后不再更新。
- 异步回调 Generation Guard。

### 5.4 React 并发与 Strict Mode

测试必须覆盖：

- Strict Mode。
- Effect 重复建立和清理。
- 组件快速挂载和卸载。
- Suspense 场景（若支持）。
- Concurrent Rendering 下的纯 Render 行为。
- Engine 初始化期间组件替换。

不得依赖某次特定 Effect 调用次数来证明正确性。

### 5.5 React 浏览器集成

必须通过真实浏览器测试：

- Canvas 容器绑定。
- ResizeObserver。
- DPR 变化。
- 页面可见性变化。
- 多组件共享 Engine。
- 多 Engine 独立运行。

---

## 6. Vue Adapter 测试规范

### 6.1 测试环境

建议采用：

- Vue Test Utils。
- Vitest。
- jsdom 或真实浏览器。
- Mock ResizeObserver。
- Mock Engine Fixture。

### 6.2 Provider 与 Composable

必须覆盖：

- provide/inject。
- 多层组件注入。
- Provider 替换。
- Composable 初始化。
- Scope Dispose。
- 多 Engine 实例。
- Owned/Borrowed/Shared。

### 6.3 响应式行为

必须验证：

- Engine Instance 不被深度代理。
- Snapshot 更新行为正确。
- Selector 仅在相关状态变化时更新。
- Computed 结果正确。
- 不相关属性变化不会引发无意义更新。
- 深层 Scene 不会触发全量 Watch。
- 订阅释放后不再触发回调。

### 6.4 Vue 生命周期

必须覆盖：

- onMounted。
- onUnmounted。
- onScopeDispose。
- KeepAlive 激活和停用。
- 组件重挂载。
- Async Setup（若支持）。
- Suspense（若支持）。
- 异步初始化失败。

### 6.5 Vue 浏览器集成

必须测试：

- 容器绑定。
- Resize。
- DPR。
- 多组件共享 Engine。
- Teleport 场景（若支持）。
- 页面可见性。
- 容器移除与恢复。

---

## 7. Web Component Adapter 测试规范

### 7.1 测试环境

必须支持：

- Custom Elements。
- Shadow DOM。
- DOM Event。
- Attribute/Property。
- 浏览器生命周期。
- 多实例隔离。

可使用 jsdom 进行基础测试，但涉及真实渲染、布局、ResizeObserver 和 Shadow DOM 浏览器差异的测试必须使用真实浏览器。

### 7.2 注册测试

必须覆盖：

- 显式注册。
- 重复注册。
- 自定义 Tag Name。
- 注册前创建元素。
- 注册后升级元素。
- SSR 环境不触发自动注册。
- `/auto` 入口的副作用行为。

### 7.3 生命周期测试

必须覆盖：

- connectedCallback。
- disconnectedCallback。
- 重复连接。
- 断开后重新连接。
- 显式 dispose。
- Owned Engine 销毁。
- Borrowed Engine 保留。
- 异步初始化与断开竞态。

### 7.4 Attribute 与 Property

必须验证：

- Attribute 解析。
- Attribute 移除。
- Property 更新。
- Property 与 Attribute 冲突优先级。
- 复杂对象不会被错误序列化。
- 更新不会产生重复 Engine 操作。

### 7.5 Custom Event

必须验证：

- Event Name 稳定。
- Detail Schema 正确。
- Bubbles 行为正确。
- Composed 行为正确。
- 事件监听器清理。
- 关键事件不丢失。
- 重复连接不产生重复事件。

---

## 8. SSR 与 Hydration 测试

### 8.1 SSR 测试目标

验证服务端导入和渲染不会访问浏览器专属资源。

必须覆盖：

- Core Package 导入。
- React Adapter 导入。
- Vue Adapter 导入。
- Web Component Adapter 导入。
- 服务端请求隔离。
- SSR 多请求 Engine 隔离。
- 客户端延迟初始化。

### 8.2 Hydration

必须验证：

- 服务端和客户端结构一致。
- Hydration 不产生无意 DOM Mismatch。
- Engine 初始化发生在适当的客户端阶段。
- Hydration Payload Schema 正确。
- 运行时资源不进入 Payload。
- 过期 Generation 的异步结果被忽略。

### 8.3 环境隔离

测试必须模拟：

- 无 `window`。
- 无 `document`。
- 无 `navigator`。
- 无 Canvas。
- 无 Worker。
- 无 WebGL。
- 无 WebGPU。

Adapter 必须根据实际环境和能力处理初始化，而不是假定浏览器 API 总是存在。

---

## 9. 跨框架一致性测试矩阵

### 9.1 统一场景

每个 Adapter 必须运行相同语义测试场景。

| 测试场景 | React | Vue | Web Component |
|---|---|---|---|
| Engine Initialization | 必须 | 必须 | 必须 |
| Start/Stop | 必须 | 必须 | 必须 |
| Suspend/Resume | 必须 | 必须 | 必须 |
| State Subscription | 必须 | 必须 | 必须 |
| Event Subscription | 必须 | 必须 | 必须 |
| Ownership | 必须 | 必须 | 必须 |
| Cleanup | 必须 | 必须 | 必须 |
| Resize | 必须 | 必须 | 必须 |
| DPR | 必须 | 必须 | 必须 |
| Multi-instance | 必须 | 必须 | 必须 |
| Error Propagation | 必须 | 必须 | 必须 |
| SSR/Hydration | 适用时 | 适用时 | 客户端注册策略 |
| Async Race | 必须 | 必须 | 必须 |

### 9.2 一致性断言

对于相同输入和相同 Core Engine 版本，必须保证：

- Engine 最终状态一致。
- Scene Revision 一致。
- Scene Snapshot 语义一致。
- Engine 操作结果一致。
- 资源所有权结果一致。
- 关键事件语义一致。
- 错误分类一致。

框架自身的 Render 次数和调度时间允许存在差异，但不得改变 Engine 结果。

### 9.3 Golden Contract Fixture

建立统一的 Golden Contract Fixture。

```ts
interface AdapterFixtureDefinition {
  fixtureId: string;
  initialEngineState: EngineStateSnapshot;
  operations: AdapterOperation[];
  expectedFinalState: EngineStateSnapshot;
  expectedEvents: ExpectedEngineEvent[];
  expectedOwnership: OwnershipExpectation[];
}
```

同一 Fixture 必须在所有 Adapter 中执行。

---

## 10. 浏览器兼容性测试

### 10.1 浏览器矩阵

建议覆盖：

- Chromium 系浏览器。
- Firefox。
- Safari。
- 主要移动端浏览器。

具体最低版本必须由产品发布策略确定，不得在没有实际验证的情况下声明兼容。

### 10.2 能力矩阵

必须分别检测：

- Canvas2D。
- OffscreenCanvas。
- WebGL。
- WebGL2。
- WebGPU。
- ResizeObserver。
- Worker。
- ImageBitmap。
- DPR 变化。
- 页面可见性 API。

API 存在不等于能力可用，能力可用也不等于 Engine 初始化成功。

### 10.3 浏览器测试等级

| 等级 | 方式 | 目的 |
|---|---|---|
| B0 | Static/Type Test | API 和类型 |
| B1 | DOM Test | 基础组件行为 |
| B2 | Browser Integration | 浏览器实际集成 |
| B3 | Device Compatibility | 设备兼容 |
| B4 | Performance Validation | 性能与稳定性 |

正式发布必须通过与声明支持范围相对应的等级。

---

## 11. 示例工程治理

### 11.1 示例的定位

示例不仅用于演示功能，还应作为：

- 公共 API 的使用参考。
- 开发者入门材料。
- 集成测试输入。
- 文档正确性验证。
- 框架差异解释材料。

示例必须遵循正式公共 API，不得调用内部模块或未公开符号。

### 11.2 示例分类

| 示例编号 | 示例名称 | 内容 |
|---|---|---|
| EX-01 | Basic Initialization | 最小初始化 |
| EX-02 | External Engine | 外部 Engine 注入 |
| EX-03 | Owned Engine | Adapter 创建和销毁 |
| EX-04 | Engine State | 状态订阅 |
| EX-05 | Scene Snapshot | 场景快照 |
| EX-06 | Event Subscription | 事件监听 |
| EX-07 | Configuration Update | 配置更新 |
| EX-08 | Resize and DPR | 尺寸和像素比 |
| EX-09 | Multiple Instances | 多实例 |
| EX-10 | Error Handling | 错误处理 |
| EX-11 | Lifecycle Management | 生命周期 |
| EX-12 | SSR/Hydration | 服务端渲染 |
| EX-13 | Performance Optimization | 性能优化 |
| EX-14 | Worker Rendering | Worker 渲染集成 |
| EX-15 | Custom Preset | Preset 集成 |

### 11.3 React 示例

必须至少包含：

- EngineProvider。
- useEngineState。
- useEngineEvent。
- EngineCanvas。
- 外部 Engine 注入。
- 多实例。
- 生命周期清理。

### 11.4 Vue 示例

必须至少包含：

- Provider/Inject。
- Composables。
- EngineCanvas。
- shallowRef 管理。
- Scope 清理。
- 多实例。
- 配置更新。

### 11.5 Web Component 示例

必须至少包含：

- 显式注册。
- Attribute 配置。
- Property 注入。
- Custom Event。
- Engine 方法调用。
- 断开和重连。
- 显式 Dispose。

### 11.6 示例质量要求

每个示例必须具备：

- 示例目标。
- 适用场景。
- 完整代码。
- 依赖说明。
- 运行方式。
- 预期行为。
- 常见错误。
- 对应公共 API 链接。

不得使用伪造的 API、未实现的接口或不明确的生命周期行为。

### 11.7 示例自动验证

所有示例必须进入 CI：

- Type Check。
- Build。
- Lint。
- Unit Test。
- Browser Test（适用时）。
- API Import Verification。

文档代码片段如果不能独立执行，必须明确标记为伪代码或局部片段。

---

## 12. API 与类型一致性治理

### 12.1 API Manifest

每个 Adapter 必须维护 API Manifest。

```ts
interface AdapterApiManifest {
  packageName: string;
  packageVersion: string;
  coreCompatibility: string;

  exports: ApiExportDescriptor[];
  peerDependencies: Record<string, string>;
}
```

### 12.2 公共导出验证

必须验证：

- 导出名称。
- 类型声明。
- 导入路径。
- ESM 入口。
- CommonJS 支持策略（若提供）。
- 子路径 Export。
- Tree Shaking 行为。
- 类型与运行时实现一致。

不得存在声明导出但运行时不存在的 API。

### 12.3 API 变更分类

| 变更类型 | SemVer |
|---|---|
| 新增兼容 API | Minor |
| 修复不改变契约的错误 | Patch |
| 删除公共 API | Major |
| 改变参数语义 | Major |
| 改变生命周期契约 | Major |
| 放宽兼容约束 | 根据实际影响 |
| 收紧 Peer Dependency | 评估后决定 |

### 12.4 Deprecation

废弃 API 必须：

- 提供替代 API。
- 标注废弃版本。
- 提供迁移说明。
- 设置移除版本范围。
- 在移除前执行兼容性检查。

不得在 Patch 版本中静默删除公共能力。

---

## 13. Package 与版本治理

### 13.1 包结构

建议保持独立包：

```text
packages/
  generative-art/
  generative-art-react/
  generative-art-vue/
  generative-art-elements/
```

### 13.2 依赖方向

```text
React Adapter ───────┐
Vue Adapter ─────────┤
Web Component ───────┼──> Core Engine
                     │
                     ▼
               Public API
```

禁止：

- Core 依赖 React。
- Core 依赖 Vue。
- Core 依赖 Custom Elements。
- React Adapter 依赖 Vue Adapter。
- Vue Adapter 依赖 React Adapter。
- Web Component Adapter 依赖具体框架 Adapter。

### 13.3 Peer Dependencies

框架依赖必须通过 Peer Dependency 声明。

建议：

- React Adapter 声明 React Peer Dependency。
- Vue Adapter 声明 Vue Peer Dependency。
- Web Component Adapter 不强制引入 React/Vue。
- Core Engine 保持框架无关。

具体版本范围必须通过兼容性测试确认。

### 13.4 版本策略

建议初期采用统一 Release Train：

```text
@regalpine/generative-art          1.0.0
@regalpine/generative-art-react    1.0.0
@regalpine/generative-art-vue      1.0.0
@regalpine/generative-art-elements 1.0.0
```

当各包发布成熟后，可根据实际依赖关系采用独立版本。

无论采用统一还是独立版本，都必须维护 Core Compatibility Range。

### 13.5 版本兼容矩阵

每个版本必须公开：

| Adapter Version | Core Range | Framework Range | Status |
|---|---|---|---|
| 版本号 | 兼容范围 | 兼容范围 | Supported/Deprecated/Unsupported |

兼容矩阵必须来源于实际测试结果。

---

## 14. CI/CD 与发布质量门禁

### 14.1 CI Pipeline

```text
Pull Request
    │
    ▼
Static Analysis
    │
    ▼
Type Check
    │
    ▼
Unit Tests
    │
    ▼
Contract Tests
    │
    ▼
Framework Integration
    │
    ▼
SSR/Hydration
    │
    ▼
Browser Compatibility
    │
    ▼
Example Verification
    │
    ▼
Performance Regression
    │
    ▼
Package Validation
    │
    ▼
Release Approval
    │
    ▼
NPM Publish
```

### 14.2 Pull Request Gate

PR 必须通过：

- Lint。
- Type Check。
- Unit Tests。
- Contract Tests。
- API Export Check。
- Example Build。
- Dependency Validation。

涉及生命周期、所有权、SSR 或框架兼容性的变更必须增加对应专项测试。

### 14.3 Release Gate

正式发布必须通过：

- 所有核心 Contract Tests。
- Framework Integration Tests。
- Lifecycle Tests。
- Ownership Tests。
- SSR/Hydration Tests（适用时）。
- Browser Compatibility Tests。
- Example Verification。
- Package Validation。
- Changelog Validation。
- Version Compatibility Validation。

### 14.4 发布产物

每个 Adapter 包必须包含：

- JavaScript Runtime。
- TypeScript Declaration。
- Package Metadata。
- README。
- API Documentation。
- Changelog。
- License。
- 示例或示例链接。
- 兼容性说明。

### 14.5 发布安全

必须：

- 固定发布来源。
- 使用受控 CI 发布凭据。
- 避免在仓库中提交令牌。
- 验证发布包内容。
- 验证包名和版本。
- 保留发布记录。
- 支持必要的撤回和弃用流程。

---

## 15. 文档治理

### 15.1 必须维护的文档

每个 Adapter 必须具备：

1. README。
2. Installation Guide。
3. Quick Start。
4. API Reference。
5. Lifecycle Guide。
6. Ownership Guide。
7. State Subscription Guide。
8. Event Guide。
9. Resize/DPR Guide。
10. SSR Guide（适用时）。
11. Performance Guide。
12. Migration Guide。
13. Compatibility Matrix。
14. Troubleshooting。

### 15.2 文档一致性

文档中的 API 必须与实际公共导出一致。

必须检查：

- 方法名称。
- 参数类型。
- 返回值。
- Promise 行为。
- 生命周期副作用。
- 所有权语义。
- 错误行为。
- 版本范围。

### 15.3 文档示例

文档示例必须通过自动化验证。

对于不能直接运行的示例，必须说明：

- 省略了哪些内容。
- 假定了哪些上下文。
- 如何补全为完整示例。

### 15.4 迁移文档

每个 Major 版本必须提供：

- 变更摘要。
- API 删除清单。
- API 替换清单。
- 行为变化说明。
- 配置迁移方法。
- 迁移前后示例。
- 常见问题。

---

## 16. 质量指标与发布判定

### 16.1 测试覆盖

建议至少统计：

- Statement Coverage。
- Branch Coverage。
- Function Coverage。
- Contract Coverage。
- Lifecycle Transition Coverage。
- Ownership Path Coverage。

代码覆盖率不得代替行为覆盖率。

### 16.2 发布质量指标

| 指标 | 发布要求 |
|---|---|
| Contract Tests | 全部通过 |
| Lifecycle Tests | 全部通过 |
| Ownership Tests | 全部通过 |
| Type Check | 无错误 |
| Public Export Validation | 全部通过 |
| Example Verification | 全部通过 |
| Critical Compatibility Tests | 全部通过 |
| Critical Security Findings | 不允许未处理 |
| Known Critical Bugs | 不允许存在 |
| Performance Regression | 不超过批准门槛 |

具体覆盖率阈值应在项目基准测试完成后确定，避免使用没有实际依据的统一数字。

### 16.3 发布状态

| 状态 | 定义 |
|---|---|
| Development | 开发阶段 |
| Experimental | 实验性能力 |
| Preview | 预览发布 |
| Stable | 稳定发布 |
| Deprecated | 已废弃 |
| Unsupported | 不再支持 |

Experimental API 不得被描述为稳定公共 API。

---

## 17. 验收标准

### 17.1 一致性测试

- [ ] ADA-001：具备统一 Adapter Contract Suite。
- [ ] ADA-002：具备 Mock Engine 测试。
- [ ] ADA-003：具备 Real Engine 集成测试。
- [ ] ADA-004：三类 Adapter 使用统一语义 Fixture。
- [ ] ADA-005：Engine 最终状态跨框架一致。
- [ ] ADA-006：关键事件语义跨框架一致。
- [ ] ADA-007：Scene Snapshot 语义跨框架一致。

### 17.2 生命周期与所有权

- [ ] ADA-008：覆盖完整生命周期状态转换。
- [ ] ADA-009：覆盖异步初始化竞态。
- [ ] ADA-010：覆盖 Generation Guard。
- [ ] ADA-011：覆盖 Owned Engine。
- [ ] ADA-012：覆盖 Borrowed Engine。
- [ ] ADA-013：覆盖 Shared Engine。
- [ ] ADA-014：验证清理幂等性。
- [ ] ADA-015：验证资源释放完整性。

### 17.3 框架测试

- [ ] ADA-016：React Provider 和 Hooks 测试完整。
- [ ] ADA-017：React Strict Mode 测试通过。
- [ ] ADA-018：Vue Composables 测试完整。
- [ ] ADA-019：Vue Effect Scope 清理测试通过。
- [ ] ADA-020：Web Component 注册和生命周期测试完整。
- [ ] ADA-021：Web Component 重连测试通过。

### 17.4 环境和兼容性

- [ ] ADA-022：SSR 导入安全。
- [ ] ADA-023：Hydration 测试通过。
- [ ] ADA-024：浏览器能力检测完整。
- [ ] ADA-025：Resize/DPR 测试通过。
- [ ] ADA-026：多实例隔离测试通过。
- [ ] ADA-027：声明支持的浏览器矩阵有实际测试依据。

### 17.5 示例与发布

- [ ] ADA-028：每个 Adapter 有完整 Quick Start。
- [ ] ADA-029：公共 API 示例经过自动验证。
- [ ] ADA-030：API Manifest 与实际导出一致。
- [ ] ADA-031：Peer Dependency 声明正确。
- [ ] ADA-032：Core Compatibility Range 明确。
- [ ] ADA-033：Changelog 和 Migration Guide 完整。
- [ ] ADA-034：CI/CD 发布门禁完整。
- [ ] ADA-035：发布产物通过 Package Validation。

---

## 18. 分阶段实施计划

### Phase 1：统一契约测试

交付：

- Adapter Contract Suite。
- Mock Engine。
- Golden Contract Fixture。
- Lifecycle Tracker。
- Resource Tracker。

### Phase 2：框架测试覆盖

交付：

- React Test Suite。
- Vue Test Suite。
- Web Component Test Suite。
- Cross-framework Consistency Report。

### Phase 3：浏览器与 SSR 测试

交付：

- Browser Compatibility Matrix。
- SSR/Hydration Test Suite。
- Resize/DPR Test Suite。
- Multi-instance Test Suite。

### Phase 4：示例与文档治理

交付：

- Example Repository。
- Quick Start。
- API Reference。
- Migration Guide。
- Example CI Validation。

### Phase 5：发布治理

交付：

- Package Manifest。
- Compatibility Matrix。
- Release Pipeline。
- Release Quality Gate。
- NPM Publishing Workflow。

---

## 19. 禁止事项

1. 禁止只测试 Mock Engine 而不进行真实 Core 集成测试。
2. 禁止以组件 Render 次数证明 Engine 行为正确。
3. 禁止不同 Adapter 自行改变 Engine 生命周期语义。
4. 禁止使用不真实的 API 编写示例。
5. 禁止文档描述未公开的内部 API。
6. 禁止发布未经验证的 Peer Dependency 范围。
7. 禁止将 API 存在等同于浏览器能力可用。
8. 禁止在 SSR 导入阶段访问浏览器全局对象。
9. 禁止在清理测试中忽略未释放资源。
10. 禁止通过跳过测试解决兼容性问题。
11. 禁止在 Patch 版本中引入未声明的破坏性变化。
12. 禁止将 Experimental API 默认标记为 Stable。
13. 禁止没有兼容性证据就发布支持声明。
14. 禁止将代码覆盖率作为唯一质量指标。

---

## 20. 架构决策记录（ADR）

### ADR-ADA-001：统一语义契约测试

**决策：** 三类 Adapter 使用统一 Contract Fixture 和行为断言，允许框架 API 形式不同，但必须保证 Core 语义一致。

### ADR-ADA-002：Mock 与 Real Engine 双轨测试

**决策：** Mock 测试负责边界和异常，Real Engine 测试负责实际集成与语义验证。

### ADR-ADA-003：示例代码纳入 CI

**决策：** 示例是公共 API 的使用契约，必须自动构建和验证。

### ADR-ADA-004：兼容性声明必须具有测试依据

**决策：** 任何 Framework、Browser、Core 版本兼容声明必须对应测试结果。

### ADR-ADA-005：Adapter 包独立发布

**决策：** Core 和各 Adapter 独立打包，保持单向依赖和独立安装能力。

### ADR-ADA-006：初期采用统一 Release Train

**决策：** 初期保持 Core 和 Adapter 版本协同，降低兼容矩阵复杂度；成熟后允许独立版本。

### ADR-ADA-007：发布质量门禁强制化

**决策：** Contract、Lifecycle、Ownership、Type、Example 和 Package Validation 是稳定发布的必要条件。

### ADR-ADA-008：API 文档与实际导出自动对齐

**决策：** 使用 API Manifest 和自动化验证降低文档、类型和运行时实现之间的不一致。

---

## 21. 冻结建议

建议将 GAQ-08 系列确立为统一 Framework Adapter 架构基线。

建议冻结以下约束：

1. Core Engine 保持框架无关。
2. React、Vue、Web Component 使用统一 Adapter Contract。
3. 生命周期、所有权、错误语义跨框架一致。
4. 状态和事件订阅遵循统一契约。
5. SSR/Hydration 不依赖浏览器全局对象的导入期可用性。
6. Resize/DPR 使用统一 Host Binding 机制。
7. Adapter 不拥有独立 Renderer 调度权。
8. 性能诊断和优化遵循 GAQ-08-09。
9. 所有公共示例纳入自动化验证。
10. 所有正式发布必须通过一致性和兼容性质量门禁。

**当前状态：V1.0 / Proposed。**

本规范定义测试与发布目标，不代表对应测试体系、示例工程或 CI 流程已经实际完成。

---

## 22. GAQ-08 系列完成情况

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-08-01 | Framework Adapter 总体架构与公共 API 治理规范 | 已生成 |
| GAQ-08-02 | React Adapter、Hooks 与生命周期集成规范 | 已生成 |
| GAQ-08-03 | Vue Adapter、Composables 与响应式集成规范 | 已生成 |
| GAQ-08-04 | Web Component Adapter 与 Custom Element 规范 | 已生成 |
| GAQ-08-05 | Adapter 生命周期、所有权与资源清理统一规范 | 已生成 |
| GAQ-08-06 | Adapter 事件、状态订阅与响应式桥接规范 | 已生成 |
| GAQ-08-07 | Adapter SSR、Hydration 与跨环境兼容规范 | 已生成 |
| GAQ-08-08 | Adapter 尺寸、DPR 与宿主容器适配规范 | 已生成 |
| GAQ-08-09 | Adapter 性能优化与更新调度规范 | 已生成 |
| GAQ-08-10 | Adapter 一致性测试、示例与发布治理规范 | 本篇完成 |

**GAQ-08 系列：10/10 篇完成。**

---

## 23. 下一阶段规划

下一系列进入：

**GAQ-09：测试与质量保证**

建议目录：

| 编号 | 规范名称 |
|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 |

GAQ-09 将从整个 Engine 的质量保证角度建立体系，与 GAQ-08-10 中针对 Adapter 的专项一致性测试形成上下层关系，避免重复定义。