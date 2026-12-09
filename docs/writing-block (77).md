# GAQ-10-05：公共 API、导出策略与兼容性治理规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-05 |
| 文档名称 | 公共 API、导出策略与兼容性治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Core、React、Vue、Web Component、Extension API |
| 上游规范 | GAQ-10-01、GAQ-10-02、GAQ-10-03、GAQ-10-04、GAQ-08 |
| 下游规范 | GAQ-10-06、GAQ-10-07、GAQ-10-08、GAQ-10-09、GAQ-10-10 |

---

## 1. 目的

本规范定义 Generative Geometric Art Engine 的公共 API 设计、导出、稳定性、兼容性和演进治理机制。

公共 API 是用户、应用开发者、框架适配层和扩展开发者与引擎建立长期依赖关系的正式边界。

公共 API 不仅包括函数和类，还包括：

- 类型声明。
- Package Entry Point。
- 配置结构。
- 事件和错误模型。
- 生命周期和状态转换。
- 资源所有权与释放约定。
- 异步行为和取消语义。
- 序列化结构。
- 可观察的运行时行为。

因此，API 兼容性不能只通过比较导出符号判断，还必须检查类型、行为、状态和资源契约。

本规范的核心目标是：

1. 建立统一、清晰的 API 分层。
2. 明确各 Package 的公共导出边界。
3. 防止内部实现意外成为公共契约。
4. 建立可执行的 API 稳定性管理机制。
5. 建立 SemVer 与 API 变更之间的映射关系。
6. 为长期维护和生态扩展提供兼容性保障。

## 2. 规范范围

### 2.1 纳入范围

| 领域 | 治理内容 |
|---|---|
| API 设计 | 命名、参数、返回值、错误与行为契约 |
| API 分层 | Core、Adapter、Extension、Experimental、Internal |
| Package 导出 | Root Entry、Subpath Export、Exports Map |
| 类型声明 | TypeScript Public Types、Declaration Files |
| 事件 API | Event Name、Payload、Subscription |
| 配置 API | Configuration、Patch、Validation |
| 生命周期 | Initialize、Start、Stop、Dispose |
| 兼容性 | Source、Type、Runtime、Behavior |
| 版本治理 | SemVer、Deprecation、Migration |
| API 测试 | Surface Snapshot、Contract、Consumer Test |
| API 文档 | Reference、Examples、Migration Guide |

### 2.2 不纳入范围

本规范不重新定义：

- 六层语义领域模型。
- Runtime 内部执行机制。
- Renderer 内部接口。
- Worker 内部消息协议。
- React、Vue 和 Web Component 的具体生命周期实现。
- Plugin 生命周期内部实现。

上述内容分别由对应 GAQ 规范负责。

## 3. 公共 API 的定义

### 3.1 API Surface

API Surface 是一个 Package 对外暴露的全部可观察契约集合。

定义：

```ts
interface ApiSurface {
  packageName: string;
  packageVersion: string;

  entryPoints: ApiEntryPoint[];
  exports: ApiExport[];
  contracts: ApiContract[];
}
```

其中：

| 组成 | 含义 |
|---|---|
| Package | 产品包 |
| Entry Point | 正式导入入口 |
| Export | 导出的符号 |
| Contract | API 行为契约 |
| Type | 类型声明 |
| Stability | 稳定性等级 |
| Compatibility | 兼容性承诺 |

API Surface 必须能够被自动提取、比较和审查。

### 3.2 API 的完整构成

一个 API 的正式契约至少包含：

1. 名称和所属 Package。
2. 导入路径。
3. 输入参数。
4. 返回值。
5. 类型约束。
6. 同步或异步行为。
7. 错误行为。
8. 生命周期要求。
9. 资源所有权。
10. 并发与取消语义。
11. 稳定性等级。
12. 版本兼容承诺。

仅有 TypeScript 函数签名，不足以构成完整 API 契约。

### 3.3 API 契约示例

```ts
interface ApiContract {
  id: string;

  name: string;
  packageName: string;
  entryPoint: string;

  stability: ApiStability;

  inputSchema?: string;
  outputSchema?: string;

  execution: {
    mode: "sync" | "async";
    cancellable: boolean;
    idempotent: boolean;
  };

  ownership?: "owned" | "borrowed" | "shared";

  errors: string[];
}
```

该模型用于治理和文档生成，不要求作为运行时公共类型直接导出。

## 4. API 分层模型

### 4.1 分层定义

引擎采用五级 API 分层。

| 层级 | 名称 | 目标用户 | 兼容承诺 |
|---|---|---|---|
| L1 | Core Public API | 引擎使用者 | 稳定 |
| L2 | Adapter Public API | 框架集成开发者 | 稳定 |
| L3 | Extension API | 扩展开发者 | 独立版本治理 |
| L4 | Experimental API | 早期使用者 | 有限承诺 |
| L5 | Internal API | 引擎内部模块 | 不承诺 |

### 4.2 Core Public API

Core Public API 是产品最重要的公共接口。

负责：

- Engine 创建。
- Runtime 生命周期。
- Scene 管理。
- 配置管理。
- 渲染请求。
- 状态查询。
- 事件订阅。
- 资源管理。
- 公共错误访问。

Core API 必须保持框架无关。

禁止在 Core Public API 中引入 React、Vue 等 UI 框架依赖。

### 4.3 Adapter Public API

Adapter API 面向具体集成环境。

包括：

- React Provider 和 Hooks。
- Vue Composables。
- Web Component 注册与组件属性。
- 框架状态桥接。
- 容器尺寸绑定。
- Adapter 生命周期管理。

Adapter API 可以使用对应框架的类型，但不能改变 Core API 的基础语义。

### 4.4 Extension API

Extension API 面向 Preset、Plugin 和第三方扩展开发者。

包括：

- Extension Contract。
- Capability Contract。
- Layer Extension Contract。
- Renderer Provider Contract。
- Resource Access Contract。
- Extension Context。

Extension API 必须具有独立的版本兼容策略。

插件不得依赖 Core Internal API 来实现正式扩展。

### 4.5 Experimental API

Experimental API 用于验证尚未稳定的设计。

必须明确标注：

```ts
/**
 * @experimental
 */
export interface ExperimentalFeature {
  // ...
}
```

治理要求：

- 文档必须明确标记。
- 不承诺跨小版本兼容。
- 必须提供使用风险说明。
- 不得作为 Stable API 的隐式依赖。
- 转为 Stable 时必须经过正式评审。

### 4.6 Internal API

Internal API 仅用于内部实现。

包括：

- Runtime 内部调度器。
- Renderer 私有执行器。
- 内部缓存实现。
- 私有资源池。
- 内部状态机辅助工具。
- 构建期和测试期辅助模块。

Internal API 不得通过正式 Package Entry Point 导出。

## 5. API 设计原则

### 5.1 最小公共表面

公共 API 应遵循最小化原则。

只有满足至少一项条件的能力，才应考虑公开：

- 用户必须直接使用。
- 第三方扩展必须依赖。
- 多个官方 Package 必须共享。
- 需要形成长期稳定的开发契约。

内部实现便利性不能成为公开 API 的理由。

### 5.2 显式优先

API 应明确表达：

- 输入。
- 输出。
- 状态。
- 所有权。
- 生命周期。
- 失败行为。

避免依赖隐式全局状态、隐式资源释放和不透明默认行为。

### 5.3 组合优先

API 应允许用户组合能力，而不是强制使用单一的大型入口对象。

但不能为了追求组合性而公开过多低层内部对象。

### 5.4 领域语义优先

API 命名应表达业务和领域含义。

例如：

```ts
engine.scene.getSnapshot();
engine.render.requestFrame();
engine.events.subscribe("frame.completed", listener);
```

不应直接暴露内部实现细节：

```ts
engine.internal.pipelineExecutor.runStage(...);
engine.renderer.backend.contextManager.reset();
```

## 6. Package 公共入口治理

### 6.1 官方 Package

| Package | 公共职责 |
|---|---|
| `@regalpine/generative-art` | Core Engine API |
| `@regalpine/generative-art-react` | React Adapter |
| `@regalpine/generative-art-vue` | Vue Adapter |
| `@regalpine/generative-art-elements` | Web Component Adapter |

各 Package 必须独立声明公共入口。

### 6.2 Core Entry Point

推荐主入口：

```ts
import {
  createEngine,
  Engine,
  type EngineOptions,
  type EngineInstance,
} from "@regalpine/generative-art";
```

主入口只暴露常用、稳定、经过审核的 API。

不应将所有内部模块重新导出到根入口。

### 6.3 Subpath Export

只有具备明确独立使用价值的能力，才允许建立子路径。

候选形式：

```ts
import {
  type Geometry,
  type Pattern,
} from "@regalpine/generative-art/domain";

import {
  type RendererProvider,
} from "@regalpine/generative-art/extensions";
```

以上路径为候选设计，正式发布前必须完成依赖隔离和 API 稳定性审查。

禁止：

```ts
import { InternalRuntime }
  from "@regalpine/generative-art/dist/internal/runtime";
```

### 6.4 Exports Map

Package 必须通过 `exports` 显式管理导出。

示例：

```json
{
  "name": "@regalpine/generative-art",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./domain": {
      "types": "./dist/domain/index.d.ts",
      "import": "./dist/domain/index.js"
    },
    "./extensions": {
      "types": "./dist/extensions/index.d.ts",
      "import": "./dist/extensions/index.js"
    }
  }
}
```

约束：

1. 每个导出入口必须存在对应实现。
2. 每个导出入口必须存在匹配的类型声明。
3. 不得导出 `src` 或内部构建目录。
4. 不得依赖未声明的文件路径约定。
5. 不得让 TypeScript 声明与实际 JavaScript 入口不一致。

### 6.5 Web Component 副作用入口

自动注册入口必须单独隔离。

例如：

```ts
import "@regalpine/generative-art-elements/auto";
```

该入口允许执行 Custom Element 注册副作用。

但主入口必须保持显式注册：

```ts
import {
  defineGenerativeArtElements,
} from "@regalpine/generative-art-elements";
```

不得让普通模块导入隐式修改全局 Custom Element Registry。

## 7. API 命名规范

### 7.1 命名规则

| 类型 | 规则 | 示例 |
|---|---|---|
| Class | PascalCase | `EngineInstance` |
| Interface | PascalCase | `RendererProvider` |
| Type | PascalCase | `SceneSnapshot` |
| Function | camelCase | `createEngine` |
| Method | camelCase | `requestFrame` |
| Constant | UPPER_SNAKE_CASE 或明确语义常量 | `DEFAULT_QUALITY` |
| Event | namespace.action | `frame.completed` |
| Error Code | 模块前缀 + 编号 | `GAQ-API-001` |

### 7.2 动词约定

| 动词 | 语义 |
|---|---|
| create | 创建新实例 |
| get | 获取当前信息 |
| set | 设置明确值 |
| update | 更新已有对象或状态 |
| patch | 部分更新 |
| resolve | 解析引用或依赖 |
| execute | 执行任务或阶段 |
| render | 执行渲染相关操作 |
| request | 提交请求 |
| subscribe | 建立订阅 |
| unsubscribe | 取消订阅 |
| dispose | 释放实例持有的资源 |
| validate | 执行验证 |

不得混用具有不同生命周期语义的动词。

例如，`dispose()` 不应仅代表暂停或解除绑定。

### 7.3 缩写约束

公共 API 避免使用不常见缩写。

可以保留行业标准术语：

- GPU
- API
- DOM
- DPR
- SSR
- ESM

不应创造只有内部开发者理解的缩写。

## 8. 参数与返回值设计

### 8.1 Options Object

当函数包含多个可选参数或具有扩展需求时，优先使用 Options Object。

推荐：

```ts
const engine = createEngine({
  renderer: "auto",
  quality: "balanced",
  width: 1200,
  height: 800,
});
```

不推荐：

```ts
const engine = createEngine(
  "auto",
  "balanced",
  1200,
  800,
);
```

### 8.2 默认值

默认值必须：

- 有明确文档。
- 可预测。
- 不依赖隐式环境状态。
- 不造成意外高资源消耗。
- 在兼容性变更中接受审查。

### 8.3 单位表达

公共数值参数必须明确单位。

例如：

```ts
interface MotionOptions {
  durationMs: number;
  delayMs: number;
  rotationRadians: number;
}
```

不应使用缺乏单位语义的模糊字段：

```ts
interface MotionOptions {
  duration: number;
  rotation: number;
}
```

若领域模型已有明确单位规范，应复用其定义。

### 8.4 Null 与 Undefined

必须明确区分：

- 字段缺失：使用默认值或保持原值。
- `undefined`：遵循字段缺失语义。
- `null`：显式清空或表示无值。
- 空数组：显式表示没有元素。
- 空对象：显式表示空配置。

不得让 `null` 在不同 API 中具有互相矛盾的含义。

### 8.5 返回值

返回值必须明确表达操作结果。

对于可能失败的异步操作，可以采用 Promise 与结构化错误机制。

```ts
const result = await engine.initialize();
```

对于需要返回可区分业务失败的纯计算 API，可以采用 Result 类型。

不应为所有 API 强制引入相同的包装结构，应根据调用场景选择。

## 9. API 行为契约

### 9.1 同步与异步

公共 API 必须明确是否返回 Promise。

以下行为不得混淆：

| 操作 | 语义 |
|---|---|
| initialize | 初始化完成后返回 |
| start | 启动操作完成后返回 |
| stop | 停止操作完成后返回 |
| requestFrame | 提交帧请求，不代表已显示 |
| render | 具体完成语义由 API 契约定义 |
| dispose | 释放操作完成后返回 |

特别注意：

`requestFrame()` 成功不代表 GPU 已完成执行，也不代表浏览器已经完成画面呈现。

### 9.2 错误行为

每个公共 API 必须明确：

- 可能出现的错误。
- 错误代码。
- 错误是否可恢复。
- 是否存在部分副作用。
- 调用者可以采取的措施。

禁止将所有错误都转换为无信息量的普通字符串。

### 9.3 取消语义

异步 API 如果支持取消，必须说明：

- 是否接受 `AbortSignal`。
- 取消是否立即生效。
- 是否协作式取消。
- 已提交的 GPU 工作能否取消。
- 取消后资源如何释放。
- 取消是否属于正常终态。

### 9.4 幂等性

涉及创建、销毁、注册、配置更新的 API 必须说明幂等性。

例如：

- 重复 `dispose()` 应具有明确行为。
- 重复注册相同 ID 必须有确定结果。
- 相同配置重复提交应尽可能成为 No-op。
- 重复执行非幂等任务不得被误认为安全重试。

### 9.5 资源所有权

公共 API 必须明确资源所有权。

| 所有权 | 含义 |
|---|---|
| Owned | 当前对象负责释放 |
| Borrowed | 仅借用，不负责释放 |
| Shared | 按共享租约或引用契约释放 |

API 不得通过模糊的返回值隐藏所有权转移。

## 10. Event API 治理

### 10.1 事件命名

采用：

`domain.action`

例如：

```ts
type EngineEventName =
  | "engine.ready"
  | "engine.error"
  | "engine.disposed"
  | "scene.changed"
  | "frame.requested"
  | "frame.completed"
  | "renderer.changed"
  | "quality.changed";
```

事件名称一旦公开，应纳入 API Surface 管理。

### 10.2 事件 Payload

事件 Payload 必须是稳定的数据契约。

```ts
interface EngineEvent<T = unknown> {
  type: string;
  timestamp: number;
  sequence: number;
  generation: number;
  payload: T;
}
```

Payload 应避免暴露内部可变对象、GPU 对象或未经约束的内部引用。

### 10.3 订阅接口

推荐形式：

```ts
const subscription = engine.events.subscribe(
  "frame.completed",
  (event) => {
    // Handle event.
  },
);

subscription.unsubscribe();
```

也可以提供：

```ts
const unsubscribe = engine.events.on(
  "scene.changed",
  listener,
);
```

两种形式不能在同一 API 中造成不一致的释放语义。

### 10.4 事件契约

必须明确：

- 事件触发时机。
- 是否保证顺序。
- 是否可能合并。
- 是否可能丢弃。
- 回调异常如何处理。
- 订阅期间对象是否有效。
- Dispose 后订阅如何终止。

事件回调异常不得破坏 Runtime 核心执行循环。

## 11. Configuration API 治理

### 11.1 配置更新模式

配置更新应明确支持哪种语义：

| 模式 | 语义 |
|---|---|
| Replace | 完整替换 |
| Merge | 按定义合并 |
| Patch | 局部变更 |
| Reset | 恢复默认配置 |

不得让同一个 API 的不同调用路径产生不一致的更新结果。

### 11.2 配置更新契约

```ts
interface ConfigurationUpdateOptions {
  mode: "replace" | "merge" | "patch";
  validate?: boolean;
}
```

该示例仅表示契约方向，最终配置接口需要与 GAQ-01-04 保持一致。

### 11.3 原子更新

涉及多个关联参数的配置变更应具备事务语义：

1. 验证完整配置。
2. 计算变更集。
3. 检查约束。
4. 创建新配置 Snapshot。
5. 原子提交。
6. 触发失效传播。
7. 发布变更事件。

更新失败不得留下部分生效的配置状态。

### 11.4 配置兼容性

配置字段属于公共 API。

字段删除、类型变化、默认值变化、枚举值变化和字段语义变化都必须经过兼容性审查。

## 12. API 稳定性等级

### 12.1 稳定性定义

| 等级 | 含义 | 变更要求 |
|---|---|---|
| Stable | 正式稳定 API | 严格兼容治理 |
| Experimental | 实验性 API | 明确变更风险 |
| Deprecated | 已弃用 API | 提供迁移路径 |
| Internal | 内部 API | 不承诺兼容 |

### 12.2 Stable API

进入 Stable 前必须满足：

- 设计评审通过。
- 类型定义稳定。
- 行为契约明确。
- 测试覆盖充分。
- 文档完整。
- 使用场景得到验证。
- 兼容性影响经过审查。

### 12.3 稳定性标记

```ts
/**
 * Creates a new engine instance.
 *
 * @public
 */
export function createEngine(
  options?: EngineOptions,
): EngineInstance;
```

Experimental API：

```ts
/**
 * @experimental
 */
export function createExperimentalRenderer(
  options: ExperimentalRendererOptions,
): ExperimentalRenderer;
```

内部 API 不应仅依赖注释保护，而应通过 Package Export 边界阻止外部访问。

## 13. SemVer 兼容性治理

### 13.1 基本规则

采用 Semantic Versioning：

`MAJOR.MINOR.PATCH`

| 版本部分 | 变更类型 |
|---|---|
| MAJOR | 不兼容变更 |
| MINOR | 向后兼容的新功能 |
| PATCH | 向后兼容的问题修复 |

### 13.2 API 变更分类

| 变更 | 默认级别 |
|---|---|
| 新增 Stable API | MINOR |
| 新增可选配置字段 | MINOR |
| 修复不符合既有契约的实现缺陷 | PATCH |
| 删除 Stable API | MAJOR |
| 修改 Stable API 参数类型 | MAJOR |
| 修改返回值结构 | MAJOR |
| 修改枚举并破坏穷尽性 | 通常 MAJOR |
| 修改公开事件 Payload | 按兼容影响判定 |
| 修改默认值且改变可观察行为 | 视影响判定 |
| 修改资源所有权语义 | MAJOR |
| 修改异步完成语义 | MAJOR |
| 新增 Experimental API | MINOR 或预发布版本 |

### 13.3 类型兼容性

TypeScript 类型变化必须从消费者角度判断。

例如：

```ts
type RendererMode =
  | "canvas2d"
  | "webgl"
  | "webgpu";
```

新增枚举成员：

```ts
type RendererMode =
  | "canvas2d"
  | "webgl"
  | "webgpu"
  | "experimental";
```

虽然对部分调用者是兼容扩展，但对于使用穷尽性 `switch` 的调用者可能构成破坏。

因此不能简单地把所有新增联合成员视为完全兼容。

### 13.4 行为兼容性

以下变化也属于 API 变化：

- 同步行为变成异步。
- 原子操作变成部分提交。
- 原本保证顺序的事件变成无序。
- 资源从 Borrowed 变成 Owned。
- 原本不抛错的调用开始抛错。
- 初始化完成时机发生变化。
- 取消行为发生变化。

API 兼容审查必须包含行为层面。

## 14. Deprecation 生命周期

### 14.1 生命周期

```text
Stable
  |
  v
Deprecated
  |
  v
Migration Window
  |
  v
Removed
```

### 14.2 弃用要求

弃用一个 Stable API 时必须：

1. 明确弃用原因。
2. 提供替代 API。
3. 提供迁移示例。
4. 说明影响范围。
5. 确定移除版本。
6. 更新 API Reference。
7. 增加兼容性测试。
8. 在必要时提供迁移工具。

### 14.3 弃用时间窗口

建议：

- 普通 API：至少提供一个合理的 MINOR 迁移窗口。
- 核心 API：原则上跨越至少两个 MINOR 版本。
- 安全或严重缺陷：允许按风险调整，但必须记录 ADR 和迁移影响。

时间窗口不是无条件保留旧接口的承诺。

### 14.4 弃用示例

```ts
/**
 * @deprecated Use requestFrame() instead.
 */
function renderNow(): void;
```

弃用提示不能改变旧 API 在迁移窗口内的既有行为契约。

## 15. API 兼容性模型

### 15.1 五种兼容性

| 类型 | 检查内容 |
|---|---|
| Source Compatibility | 调用代码是否仍能编译 |
| Type Compatibility | 类型约束是否仍成立 |
| Runtime Compatibility | 运行时调用是否正常 |
| Behavior Compatibility | 可观察行为是否保持 |
| Serialization Compatibility | 持久化数据和协议是否兼容 |

五种兼容性必须独立评估。

源码兼容不代表行为兼容；类型兼容也不代表序列化兼容。

### 15.2 API Compatibility Report

每次涉及公共 API 的发布必须生成兼容性报告。

```ts
interface ApiCompatibilityReport {
  packageName: string;

  previousVersion: string;
  currentVersion: string;

  added: string[];
  changed: string[];
  deprecated: string[];
  removed: string[];

  breakingChanges: string[];

  compatibility: {
    source: "pass" | "fail" | "unknown";
    types: "pass" | "fail" | "unknown";
    runtime: "pass" | "fail" | "unknown";
    behavior: "pass" | "fail" | "unknown";
    serialization: "pass" | "fail" | "unknown";
  };
}
```

`unknown` 不得自动解释为 `pass`。

## 16. API 测试体系

### 16.1 测试架构

API 测试至少包含：

| 测试类型 | 目标 |
|---|---|
| API Surface Test | 导出集合稳定 |
| Type Test | 类型契约正确 |
| Consumer Test | 外部导入和调用正常 |
| Runtime Contract Test | 行为符合约定 |
| Compatibility Test | 跨版本兼容 |
| Documentation Test | 文档示例可执行 |

### 16.2 API Surface Snapshot

为每个官方 Package 生成 API Surface Snapshot。

记录：

- Entry Points。
- Exported Symbols。
- Exported Types。
- Function Signatures。
- Class Members。
- Enum Members。
- Event Types。
- Stability Metadata。

发布前比较当前 Snapshot 与上一个正式版本。

任何差异必须有明确分类和审批记录。

### 16.3 Consumer Fixture

必须建立独立消费者测试项目。

测试项目不能直接访问 Monorepo 内部源码，应通过 Package 的真实构建产物进行验证。

重点验证：

- ESM 导入。
- TypeScript 声明解析。
- Root Entry。
- Subpath Entry。
- Package 安装。
- Peer Dependency。
- Tree Shaking。
- 浏览器运行环境。
- React、Vue 与 Web Component 集成。

### 16.4 类型兼容测试

至少覆盖：

- 正常调用。
- 参数边界。
- 返回值推导。
- 泛型约束。
- 联合类型。
- 可选字段。
- 错误类型。
- 资源所有权类型。
- API Deprecated 标记。

### 16.5 运行时契约测试

必须覆盖：

- 生命周期。
- 错误。
- 事件顺序。
- 异步完成语义。
- 取消。
- 幂等性。
- 资源释放。
- 配置更新。
- 版本兼容。

## 17. API 文档治理

### 17.1 文档类型

每个公共 API 至少需要：

1. API Reference。
2. 参数说明。
3. 返回值说明。
4. 错误说明。
5. 生命周期说明。
6. 所有权说明（适用时）。
7. 使用示例。
8. 兼容性说明。

### 17.2 文档来源

优先从 TypeScript 声明和 API 注释生成基础 API Reference。

但自动生成不能替代人工解释。

尤其是以下内容必须人工审查：

- 行为语义。
- 生命周期。
- 资源所有权。
- 错误恢复。
- 异步完成时机。
- 兼容性限制。

### 17.3 示例质量

示例必须：

- 使用正式公共入口。
- 不依赖内部源码。
- 能够独立运行。
- 覆盖正确的资源释放方式。
- 与当前版本 API 一致。

禁止文档示例使用已删除或未公开的内部 API。

## 18. Extension API 兼容性

### 18.1 独立版本关系

Extension API 必须区分：

- Engine Version。
- Extension API Version。
- Plugin Version。
- Contract Version。

不能将 Engine Version 与 Extension API Version 简单等同。

### 18.2 兼容声明

扩展必须声明其支持的契约版本范围。

```ts
interface ExtensionManifest {
  id: string;
  version: string;

  engineVersionRange: string;
  extensionApiVersionRange: string;
}
```

### 18.3 兼容性约束

- Extension API 必须公开、可文档化。
- Internal API 不得成为扩展契约。
- Extension Contract 变化必须执行兼容性审查。
- 不兼容的扩展必须被明确拒绝或要求升级。
- 不得通过静默降级掩盖契约不匹配。

## 19. 迁移治理

### 19.1 Migration Guide

不兼容变更必须提供迁移指南。

迁移指南至少包括：

- 旧 API。
- 新 API。
- 差异原因。
- 代码修改示例。
- 配置迁移。
- 行为变化。
- 可能的资源影响。
- 迁移验证方式。

### 19.2 自动迁移工具

Codemod 可以作为未来能力。

V1.0 不要求所有 API 变更都提供自动迁移工具。

但对于大规模、机械化、风险较低的变更，可以优先考虑。

### 19.3 兼容适配层

只有在成本合理且不会造成长期复杂度失控时，才允许保留兼容适配层。

兼容适配层必须：

- 有明确目标版本。
- 有测试。
- 有移除计划。
- 不改变新 API 的正式语义。

## 20. 质量门禁

### 20.1 API 发布门禁

发布前必须满足：

- [ ] 所有公共入口均已登记。
- [ ] 所有公共符号均有稳定性标记。
- [ ] 没有意外暴露 Internal API。
- [ ] 类型声明与实现一致。
- [ ] API Surface Diff 已生成。
- [ ] 兼容性差异已分类。
- [ ] Breaking Change 已有批准记录。
- [ ] Deprecated API 已有迁移指南。
- [ ] Consumer Fixture 验证通过。
- [ ] 文档示例与实际 API 一致。
- [ ] Extension Contract 兼容性已验证。

### 20.2 质量状态

| 状态 | 含义 |
|---|---|
| Proposed | 规范已提出 |
| Implemented | API 治理机制已实现 |
| Verified | 自动化和人工验证通过 |
| Accepted | 评审接受 |
| Frozen | 规则正式冻结 |

不得因为规范文档已经编写，就将 API 治理状态标记为 Implemented 或 Verified。

## 21. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| API-001 | 定义统一 API Surface 模型 | P0 |
| API-002 | 明确五级 API 分层 | P0 |
| API-003 | Core API 保持框架无关 | P0 |
| API-004 | Adapter API 独立治理 | P0 |
| API-005 | Extension API 独立版本管理 | P0 |
| API-006 | Experimental API 有明确标记 | P0 |
| API-007 | Internal API 不进入正式导出 | P0 |
| API-008 | Root Entry 有明确职责 | P0 |
| API-009 | Subpath Export 有审批规则 | P1 |
| API-010 | Exports Map 与类型声明一致 | P0 |
| API-011 | 禁止未声明深层导入 | P0 |
| API-012 | Web Component 自动注册入口隔离 | P0 |
| API-013 | API 命名符合统一约定 | P1 |
| API-014 | 参数和默认值语义明确 | P0 |
| API-015 | 数值参数具有明确单位 | P0 |
| API-016 | Null 和 Undefined 语义明确 | P1 |
| API-017 | 同步和异步行为明确 | P0 |
| API-018 | 错误行为具有稳定契约 | P0 |
| API-019 | 取消语义明确 | P1 |
| API-020 | 幂等性要求明确 | P0 |
| API-021 | 资源所有权明确 | P0 |
| API-022 | Event API 具有稳定命名 | P0 |
| API-023 | Event Payload 具有稳定类型 | P0 |
| API-024 | 订阅释放语义明确 | P0 |
| API-025 | Configuration 更新模式明确 | P0 |
| API-026 | 配置更新具有原子性约束 | P0 |
| API-027 | API Stability 等级可追踪 | P0 |
| API-028 | Stable API 具备准入条件 | P0 |
| API-029 | SemVer 规则覆盖类型与行为变化 | P0 |
| API-030 | API 变更具有兼容性分类 | P0 |
| API-031 | Deprecation 具有完整生命周期 | P0 |
| API-032 | Breaking Change 具有迁移指南 | P0 |
| API-033 | API Surface Snapshot 自动生成 | P1 |
| API-034 | API Surface Diff 自动检查 | P1 |
| API-035 | Consumer Fixture 独立验证 | P0 |
| API-036 | Type Compatibility Test 已建立 | P0 |
| API-037 | Runtime Contract Test 已建立 | P0 |
| API-038 | API 文档与导出保持一致 | P0 |
| API-039 | Extension Contract 不依赖 Internal API | P0 |
| API-040 | 发布流程包含 API 兼容性门禁 | P0 |

## 22. 分阶段实施计划

### Phase 1：公共 API 边界建立

交付：

- API Surface 定义。
- 五级 API 分层。
- Package Entry Point 规范。
- Exports Map。
- Internal API 隔离。

验收重点：API-001～012。

### Phase 2：API 契约治理

交付：

- 命名规范。
- 参数和返回值规范。
- 错误契约。
- 生命周期契约。
- 资源所有权契约。
- Event API 和 Configuration API。

验收重点：API-013～026。

### Phase 3：兼容性体系

交付：

- Stability Metadata。
- SemVer 规则。
- Deprecation 流程。
- Migration Guide 模板。
- API Compatibility Report。

验收重点：API-027～032。

### Phase 4：自动化验证

交付：

- API Surface Snapshot。
- API Diff。
- Consumer Fixture。
- Type Compatibility Test。
- Runtime Contract Test。

验收重点：API-033～037。

### Phase 5：发布门禁

交付：

- API Reference 生成流程。
- Extension Contract 检查。
- 发布兼容性门禁。
- API 变更审查流程。

验收重点：API-038～040。

## 23. 禁止事项

1. 禁止未经审核将内部模块导出到 Root Entry。
2. 禁止将 Internal API 作为 Plugin 正式依赖。
3. 禁止 Experimental API 伪装为 Stable API。
4. 禁止无迁移路径删除 Stable API。
5. 禁止仅根据 TypeScript 编译通过判定兼容。
6. 禁止忽略事件、错误和默认值变化的兼容性影响。
7. 禁止隐式改变资源所有权。
8. 禁止将请求提交成功描述为 GPU 渲染完成。
9. 禁止在没有验证的情况下宣称 API 跨版本兼容。
10. 禁止通过无限期保留旧接口解决所有兼容性问题。
11. 禁止让 API 文档与实际导出长期不一致。
12. 禁止以内部实现便利性为理由扩大公共 API Surface。

## 24. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-API-001 | 公共 API 分层 | 五级分层 |
| ADR-API-002 | Package 导出策略 | Exports Map 显式管理 |
| ADR-API-003 | Root Entry 策略 | 最小稳定入口 |
| ADR-API-004 | API 稳定性 | Stable/Experimental/Deprecated/Internal |
| ADR-API-005 | 版本兼容策略 | SemVer + 行为兼容审查 |
| ADR-API-006 | 弃用机制 | 分阶段弃用与迁移 |
| ADR-API-007 | API 自动化验证 | Surface Snapshot + Consumer Test |
| ADR-API-008 | Extension API | 独立契约版本治理 |

上述 ADR 为建议决策，正式冻结前应完成实现成本和生态影响评审。

## 25. 规范冻结建议

建议冻结以下基线：

1. 所有官方 Package 必须明确公共 API 边界。
2. 通过 Exports Map 控制正式导出。
3. Root Entry 保持最小化。
4. Core、Adapter、Extension API 分层治理。
5. Experimental 和 Internal API 不得获得 Stable API 的兼容承诺。
6. API 兼容性覆盖源码、类型、运行时、行为和序列化五个维度。
7. Stable API 的不兼容变更必须经过 MAJOR 版本治理。
8. 每次正式发布必须执行 API Surface Diff 和 Consumer Test。
9. 扩展开发者只能依赖正式 Extension API。

**当前规范状态：V1.0 / Proposed。**

本规范定义的是目标治理契约，不代表现有代码已经完成公共 API 整理、兼容性自动化或发布门禁建设。

---

## 26. 后续规范

GAQ-10 系列共规划 10 篇。

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-10-01 | 产品工程总体架构与工程治理基线规范 | 已生成 |
| GAQ-10-02 | Monorepo、Package 边界与依赖治理规范 | 已生成 |
| GAQ-10-03 | 构建系统、编译配置与产物治理规范 | 已生成 |
| GAQ-10-04 | TypeScript 类型体系与 API 声明治理规范 | 已生成 |
| GAQ-10-05 | 公共 API、导出策略与兼容性治理规范 | 已生成 |
| GAQ-10-06 | 依赖安全、许可证与供应链治理规范 | 待生成 |
| GAQ-10-07 | 文档体系、开发者体验与示例工程规范 | 待生成 |
| GAQ-10-08 | CI/CD、自动化质量门禁与工程工作流规范 | 待生成 |
| GAQ-10-09 | 版本管理、变更日志与发布流程规范 | 待生成 |
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 待生成 |

**系列进度：已生成 5/10 篇，剩余 5 篇。**

下一篇：**GAQ-10-06《依赖安全、许可证与供应链治理规范》**。