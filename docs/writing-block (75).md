
# GAQ-10-04：TypeScript 类型体系与 API 声明治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-04 |
| 规范名称 | TypeScript 类型体系与 API 声明治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| 产品包 | `@regalpine/generative-art` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-10-01、GAQ-10-02、GAQ-10-03 |
| 适用范围 | TypeScript、Domain Types、Public API Types、Declaration Files、Type Compatibility |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 的 TypeScript 类型体系、公共类型边界、类型声明生成、API 类型兼容性及类型质量治理要求。

目标是建立统一、稳定、可演进的类型系统，使类型不仅描述代码结构，还能够表达领域约束、运行时契约、资源所有权、异步行为及 API 兼容性。

重点解决：

1. 如何组织领域类型、运行时类型和公共 API 类型。
2. 如何避免内部实现类型泄漏到公共 API。
3. 如何表达六层语义模型及其约束。
4. 如何统一泛型、联合类型、品牌类型和不可变类型的使用。
5. 如何表达异步、错误、生命周期和资源所有权。
6. 如何保证生成的 `.d.ts` 文件完整、稳定、可消费。
7. 如何评估类型变更对公共 API 的兼容性。

### 1.1 核心原则

- Domain-driven Types：类型应表达领域语义，而非仅描述数据结构。
- Public API Isolation：公共类型与内部类型明确分离。
- Soundness First：优先保证类型安全，不通过宽泛类型掩盖问题。
- Explicit Contracts：关键约束必须显式表达。
- Immutable by Default：只读快照和配置类型优先采用不可变表达。
- Runtime Validation：静态类型不能替代运行时数据验证。
- Declaration Stability：类型声明属于公共 API 的一部分。
- Compatibility Awareness：类型变化必须经过兼容性审查。

---

## 2. 类型体系总体架构

### 2.1 类型分层

类型体系划分为六个层次：

| 层次 | 类型类别 | 职责 |
|---|---|---|
| T1 | Primitive Types | 基础值和基础约束 |
| T2 | Domain Types | 领域实体与值对象 |
| T3 | Contract Types | 模块和组件交互契约 |
| T4 | Runtime Types | 执行状态、资源和生命周期 |
| T5 | Public API Types | 对外稳定类型 |
| T6 | Declaration Types | 最终发布的类型声明 |

### 2.2 类型依赖关系

```mermaid
flowchart TD
    P["Primitive Types"]
    D["Domain Types"]
    C["Contract Types"]
    R["Runtime Types"]
    A["Public API Types"]
    DT["Declaration Types"]

    P --> D
    P --> C
    D --> C
    C --> R
    D --> A
    C --> A
    R --> A
    A --> DT
```

该图表示逻辑依赖关系，不意味着所有类型都必须在运行时相互引用。

### 2.3 类型与实现分离

类型定义应表达稳定契约。

实现细节不得因为 TypeScript 自动推导而无意进入公共声明。

公共类型应经过显式导出和审查，不允许将内部模块的所有类型自动重新导出。

---

## 3. 类型目录与组织规范

### 3.1 Core 类型目录

建议结构：

```text
packages/core/src/
├── domain/
│   ├── geometry/
│   ├── pattern/
│   ├── layout/
│   ├── motion/
│   ├── color/
│   └── material/
│
├── contracts/
│   ├── pipeline/
│   ├── renderer/
│   ├── worker/
│   └── extensions/
│
├── engine/
│   └── types/
│
├── scene/
│   └── types/
│
├── resources/
│   └── types/
│
└── public-api/
    ├── types/
    └── index.ts
```

### 3.2 类型职责

- `domain/`：领域实体、值对象、领域约束。
- `contracts/`：模块边界和交互协议。
- `engine/types/`：Runtime 状态、配置和执行类型。
- `scene/types/`：Scene、Snapshot、ChangeSet 等类型。
- `resources/types/`：资源、所有权和生命周期类型。
- `public-api/types/`：明确允许外部使用的类型。

### 3.3 禁止事项

- 不允许所有类型集中到一个无限增长的 `types.ts`。
- 不允许使用 `common.ts` 成为跨领域类型垃圾箱。
- 不允许通过 `export *` 无条件公开内部类型。
- 不允许在多个模块重复定义同一领域概念。
- 不允许以类型别名掩盖不同领域对象的语义差异。

---

## 4. 基础类型治理

### 4.1 Primitive Type

基础类型应优先使用明确的 TypeScript 原生类型：

- `string`
- `number`
- `boolean`
- `bigint`
- `symbol`
- `null`
- `undefined`

避免没有语义价值的宽泛包装。

### 4.2 禁止滥用 any

生产源码不得随意使用 `any`。

推荐：

```ts
function handleError(error: unknown): void {
  if (error instanceof Error) {
    report(error.message);
    return;
  }

  report("Unknown error");
}
```

禁止：

```ts
function handleError(error: any): void {
  report(error.message);
}
```

确实需要使用 `any` 时，必须限定在明确的第三方边界或无法表达的兼容层，并说明原因。

### 4.3 Unknown

外部输入、动态数据和未验证的消息应优先使用 `unknown`。

以下数据默认视为不可信：

- JSON 输入。
- Worker Message。
- 插件提供的数据。
- 外部序列化数据。
- 用户配置。
- 跨版本持久化数据。

必须先验证，再转换为领域类型。

### 4.4 Never

`never` 用于表达不可能状态及穷尽性检查。

```ts
function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
```

状态机、事件类型和错误分类应尽可能使用穷尽性检查。

---

## 5. 领域类型与值对象

### 5.1 领域类型原则

领域类型必须具有明确语义。

例如：

```ts
interface Point2D {
  readonly x: number;
  readonly y: number;
}

interface Size2D {
  readonly width: number;
  readonly height: number;
}

interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
```

不同领域对象即使结构相同，也不能未经评估就合并为同一个类型。

### 5.2 Branded Types

对于具有不同语义但底层表示相同的值，应评估使用品牌类型。

```ts
declare const sceneIdBrand: unique symbol;
declare const nodeIdBrand: unique symbol;

type SceneId = string & {
  readonly [sceneIdBrand]: true;
};

type NodeId = string & {
  readonly [nodeIdBrand]: true;
};
```

品牌类型可以防止不同 ID 被误用。

品牌类型只能在经过验证的创建入口中生成，不能将任意字符串直接断言为合法领域 ID。

### 5.3 数值约束

TypeScript 的 `number` 无法自动保证：

- 非 NaN。
- 有限数值。
- 正数。
- 非负数。
- 合法角度。
- 合法透明度。
- 合法尺寸。

需要通过构造函数或运行时 Schema 验证。

例如：

```ts
type Radians = number & {
  readonly __unit: "radians";
};

function createRadians(value: number): Radians {
  if (!Number.isFinite(value)) {
    throw new RangeError("Radians must be finite");
  }

  return value as Radians;
}
```

### 5.4 单位语义

下列类型必须明确单位：

- Angle：弧度。
- Time：毫秒或秒。
- Length：逻辑像素或其他明确单位。
- Velocity：单位长度/秒。
- Scale：无量纲。
- Color Channel：归一化数值或明确整数范围。

禁止在公共 API 中使用含义不明确的裸数字参数。

---

## 6. 六层语义类型体系

### 6.1 Geometry Layer

Geometry 类型表达几何对象及其参数。

示例：

```ts
interface CircleGeometry {
  readonly kind: "circle";
  readonly center: Point2D;
  readonly radius: number;
}

interface RectangleGeometry {
  readonly kind: "rectangle";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

type Geometry =
  | CircleGeometry
  | RectangleGeometry;
```

要求：

- 使用明确的几何类型区分不同形状。
- 关键参数具有运行时验证。
- 几何结构不混入 Layout、Motion 和 Material 语义。
- 退化几何必须有明确处理策略。

### 6.2 Pattern Layer

Pattern 类型描述生成式图案结构。

应包含：

- Pattern Kind。
- Generation Parameters。
- Distribution Model。
- Symmetry Model。
- Seed。
- Output Constraints。

Pattern 的随机性必须能够通过明确 Seed 控制。

### 6.3 Layout Layer

Layout 类型表达空间组织和布局约束。

应区分：

- Layout Input。
- Layout Constraints。
- Layout Result。
- Layout Diagnostics。

不能将几何对象的位置与布局算法的配置混为一体。

### 6.4 Motion Layer

Motion 类型表达时间驱动行为。

必须区分：

- Time。
- Delta Time。
- Duration。
- Keyframe。
- Interpolation。
- Loop Configuration。
- Motion State。

时间单位必须在 API 中明确。

### 6.5 Color Layer

Color 类型必须表达颜色空间。

建议采用显式结构：

```ts
type ColorSpace =
  | "srgb"
  | "linear-srgb"
  | "display-p3"
  | "oklab"
  | "oklch";

interface ColorValue {
  readonly space: ColorSpace;
  readonly channels: readonly number[];
  readonly alpha: number;
}
```

实际实现应对不同颜色空间定义独立通道约束，不能仅依赖统一数组长度。

### 6.6 Material Layer

Material 类型应表达：

- Fill。
- Stroke。
- Opacity。
- Blend。
- Texture。
- Shadow。
- Filter。

Material 类型不得直接暴露某个 Renderer 的私有 Shader 内部结构，除非该能力被正式定义为跨后端公共契约。

---

## 7. 联合类型与状态建模

### 7.1 Discriminated Union

状态、事件、结果和不同领域变体优先采用可辨识联合类型。

```ts
type RendererState =
  | { readonly status: "uninitialized" }
  | { readonly status: "initializing" }
  | { readonly status: "ready" }
  | { readonly status: "failed"; readonly error: Error };
```

禁止通过大量可选字段构造含义不明确的状态对象。

### 7.2 状态机类型

状态转换应与对应规范中的状态机一致。

例如 Worker Task：

```ts
type TaskStatus =
  | "created"
  | "queued"
  | "scheduled"
  | "dispatched"
  | "running"
  | "cancelling"
  | "cancelled"
  | "completed"
  | "failed"
  | "timed-out"
  | "rejected";
```

该类型仅描述状态集合，不能单独保证转换合法性。合法转换仍需由运行时状态机验证。

### 7.3 穷尽性检查

新增联合类型成员时，相关处理逻辑必须能够通过类型检查发现遗漏。

对于公共状态类型，新增成员应视为潜在兼容性变化。

---

## 8. 泛型与类型参数治理

### 8.1 使用原则

泛型用于表达真实的类型关系，而不是为了抽象而抽象。

适合使用泛型的场景：

- Pipeline Stage 输入输出。
- Event Payload。
- Result。
- Resource Handle。
- Typed Configuration。
- Extension Contract。

### 8.2 Pipeline 类型

示例：

```ts
interface PipelineStage<
  TInput,
  TOutput
> {
  readonly id: string;

  execute(
    input: TInput
  ): Promise<TOutput>;
}
```

实际 Pipeline Contract 还应包括错误、取消、资源和执行上下文，不应只以输入输出泛型代表全部契约。

### 8.3 泛型复杂度

禁止：

- 无明确业务意义的多层嵌套泛型。
- 通过复杂条件类型模拟运行时逻辑。
- 为少量调用场景引入难以理解的类型元编程。
- 让公共 API 类型声明难以阅读或编译。

### 8.4 类型推导

公共 API 应尽可能让消费者获得合理的类型推导。

不应要求用户在每次调用时重复提供能够自动推导的类型参数。

---

## 9. 不可变类型与只读契约

### 9.1 默认只读

以下对象默认采用只读表达：

- Domain Value Object。
- SceneSnapshot。
- Render Graph Snapshot。
- Configuration Snapshot。
- Event Payload。
- Build Manifest。
- Diagnostics Snapshot。

### 9.2 Readonly 使用

```ts
interface SceneSnapshot {
  readonly sceneId: SceneId;
  readonly revision: number;
  readonly nodes: readonly SceneNode[];
}
```

### 9.3 深层只读

对于嵌套数据，应评估深层只读类型。

但不建议对所有类型机械应用复杂的 `DeepReadonly`。

原因：

- 类型递归可能影响编译性能。
- Map、Set、TypedArray 等类型有特殊语义。
- 只读类型不能阻止运行时对象被修改。

不可变性必须由运行时实现和数据所有权契约共同保证。

### 9.4 Mutable 与 Immutable 边界

应明确区分：

- Mutable Draft。
- Immutable Snapshot。
- Mutable Builder。
- Readonly Result。

禁止将可变 Builder 直接作为稳定公共快照返回。

---

## 10. 异步、错误与取消类型

### 10.1 Promise Contract

所有异步公共 API 必须明确：

- 成功结果。
- 失败语义。
- 是否支持取消。
- 是否支持超时。
- 是否具有幂等性。
- 是否可能部分完成。

### 10.2 Result 类型

对于需要显式处理失败分支的领域操作，可使用：

```ts
type Result<T, E> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly error: E;
    };
```

是否使用 Result，应根据 API 设计确定。

不能为了统一风格而把所有 Promise 强行转换为 Result，也不能将错误全部隐藏在未检查的返回值中。

### 10.3 错误类型

建议使用结构化错误：

```ts
interface EngineError {
  readonly code: string;
  readonly message: string;
  readonly category: string;
  readonly cause?: unknown;
  readonly details?: Readonly<Record<string, unknown>>;
}
```

具体错误码和错误分类应由各领域规范定义。

### 10.4 Cancellation

支持取消的 API 应显式声明：

```ts
interface ExecutionOptions {
  readonly signal?: AbortSignal;
}
```

但 `AbortSignal` 仅表达取消请求，不代表底层操作一定能够立即停止。

对于已提交 GPU 命令、不可中断计算或外部资源操作，必须遵循对应执行规范。

---

## 11. 资源所有权与生命周期类型

### 11.1 所有权模型

公共类型应能够表达：

- Owned。
- Borrowed。
- Shared。

不能仅使用布尔值表示复杂资源所有权关系。

### 11.2 资源句柄

```ts
interface ResourceHandle<T> {
  readonly id: string;
  readonly kind: string;
  readonly value: T;
}
```

该结构仅为概念示例。

真实资源句柄还必须明确：

- 生命周期。
- 所有权。
- 引用关系。
- 释放责任。
- 资源有效性。
- Generation。

### 11.3 不暴露内部资源实现

不得将以下内部实现类型直接作为稳定公共 API：

- WebGLBuffer。
- WebGLTexture。
- GPUBuffer。
- GPUTexture。
- CanvasRenderingContext2D 私有状态封装。
- 内部资源池节点。

如需向外部提供底层资源访问，应设计独立的能力接口和生命周期契约。

---

## 12. 公共 API 类型边界

### 12.1 Public Type 分类

公共类型分为：

| 类型 | 说明 |
|---|---|
| Stable Public Type | 稳定公共类型 |
| Experimental Public Type | 实验性公共类型 |
| Internal Type | 内部实现类型 |
| Deprecated Type | 已弃用类型 |
| Compatibility Type | 兼容性类型 |

### 12.2 公共类型导出

所有公共类型必须从明确的公共入口导出。

示例：

```ts
export type {
  Point2D,
  Size2D,
  Rect2D,
  Geometry,
  ColorValue
} from "./types";
```

禁止把整个内部目录作为公共导出入口。

### 12.3 内部类型泄漏

以下情况视为公共 API 泄漏：

- 公共函数参数引用内部类型。
- 公共返回值包含内部类。
- 公共泛型约束依赖未导出的内部类型。
- 公共声明文件引用未发布的内部模块。
- 公共类型依赖消费者无法解析的路径。

所有发布声明必须通过独立 Consumer 验证。

### 12.4 Experimental 类型

实验性类型必须明确标记。

实验性类型不应隐式承诺长期兼容性。

正式升级为 Stable 前必须经过：

- 使用场景审查。
- 类型设计审查。
- 文档审查。
- 兼容性审查。
- 测试验证。

---

## 13. Type Declaration 生成与治理

### 13.1 声明生成

官方 Package 必须生成 TypeScript 声明文件。

类型声明必须与实际运行时导出保持一致。

### 13.2 声明文件结构

建议：

```text
dist/
├── index.js
├── index.d.ts
├── types/
│   ├── domain.d.ts
│   ├── engine.d.ts
│   └── renderer.d.ts
└── index.js.map
```

实际结构由构建工具决定，但公共入口必须稳定。

### 13.3 声明验证

必须验证：

- 声明文件存在。
- 声明文件能够解析。
- 导出符号存在。
- 类型依赖路径有效。
- 没有引用源码目录的路径。
- 没有依赖未发布的内部 Package。
- 消费者可以通过标准 TypeScript 配置使用。

### 13.4 Declaration Map

Declaration Map 可用于开发者定位类型定义来源。

是否随正式 NPM 包发布，应根据源码暴露策略和调试需求决定。

### 13.5 声明文件审查

以下变化必须进入类型 API 审查：

- 公共类型新增或删除。
- 属性可选性变化。
- 属性只读性变化。
- 联合类型成员变化。
- 泛型约束变化。
- 函数参数变化。
- 返回类型变化。
- 错误类型变化。
- 导出路径变化。

---

## 14. 类型兼容性治理

### 14.1 兼容性判断

类型变化应从消费者角度判断，而不是仅从实现是否能够编译判断。

### 14.2 变化分类

| 变化 | 通常的兼容性判断 |
|---|---|
| 新增独立类型导出 | 通常兼容 |
| 删除公共类型 | 破坏性 |
| 必填属性改为可选 | 通常兼容，但需评估 |
| 可选属性改为必填 | 破坏性 |
| 参数类型收窄 | 通常破坏性 |
| 返回类型收窄 | 需评估调用方影响 |
| 新增联合类型成员 | 可能破坏穷尽性处理 |
| 删除联合类型成员 | 需评估 |
| 泛型约束收紧 | 通常破坏性 |
| 修改类型导出路径 | 可能破坏性 |

上述判断不是机械规则，必须结合 TypeScript 的结构化类型系统和真实消费者场景分析。

### 14.3 类型兼容测试

必须建立公共 API 类型测试：

- 正向类型测试。
- 负向类型测试。
- 泛型推导测试。
- 联合类型穷尽性测试。
- 类型导入测试。
- 不同 TypeScript 版本兼容测试。

### 14.4 类型回归

对于核心公共 API，应保存代表性类型测试用例。

当类型声明变化时，CI 应能够识别不兼容变化。

---

## 15. Runtime Validation 与 Schema

### 15.1 类型不等于验证

TypeScript 类型只在编译期提供约束。

不能将以下数据直接断言为可信领域类型：

- 用户 JSON。
- Worker 消息。
- 插件输出。
- 持久化文件。
- 网络数据。
- 跨版本 Scene 数据。

### 15.2 Schema Contract

外部输入必须经过运行时验证。

验证应包含：

- 字段存在性。
- 字段类型。
- 数值范围。
- 枚举值。
- 结构版本。
- 关联约束。
- 资源限制。

### 15.3 类型与 Schema 一致性

如采用 Schema 驱动类型生成，应避免 Schema 与手工类型双重维护造成漂移。

需要建立一致性检查。

### 15.4 不可信数据边界

类型断言只能在经过验证的边界内部使用。

禁止在全局范围通过大量 `as SomeType` 绕过输入验证。

---

## 16. 类型质量与工程效率

### 16.1 类型复杂度

公共类型必须兼顾：

- 可理解性。
- 可推导性。
- 编译性能。
- 错误信息质量。
- IDE 自动补全体验。
- API 稳定性。

### 16.2 类型性能

大型条件类型、递归类型和复杂映射类型可能影响 TypeScript 编译性能。

应监测：

- 类型检查耗时。
- 声明生成耗时。
- 类型实例化复杂度。
- IDE 响应表现。

### 16.3 类型测试工具

可以采用：

- TypeScript Compiler API。
- `tsc --noEmit`。
- 编译型类型测试。
- 类型断言测试工具。

具体工具不在本规范中强制指定。

### 16.4 类型覆盖

类型覆盖率只能作为辅助指标。

不能以类型注解数量或 `any` 数量单独评价类型质量。

真正的质量标准是公共契约是否准确表达了合法输入、输出、状态及错误边界。

---

## 17. 分阶段实施计划

### TYP-M1：类型治理基线

- 建立类型分层。
- 建立公共类型目录。
- 建立严格类型检查。
- 明确领域类型命名。
- 明确类型导出规则。

交付：统一的类型治理基础。

### TYP-M2：领域类型体系

- 完善六层语义类型。
- 完善 Scene 和 Runtime 类型。
- 完善 Renderer 与 Worker Contract。
- 完善资源所有权类型。
- 完善错误类型。

交付：核心领域与执行契约类型体系。

### TYP-M3：公共 API 类型

- 建立公共类型入口。
- 清理内部类型泄漏。
- 统一泛型和联合类型策略。
- 建立不可变类型策略。
- 建立实验性类型治理。

交付：可供外部消费者使用的稳定类型 API。

### TYP-M4：声明文件质量

- 建立声明生成。
- 建立声明文件检查。
- 建立类型 Consumer Fixture。
- 建立 API 类型回归测试。
- 建立 TypeScript 版本兼容测试。

交付：可独立消费的声明文件。

### TYP-M5：类型演进治理

- 建立类型兼容性分析。
- 建立类型变更审查。
- 建立弃用机制。
- 监测类型检查性能。
- 与版本发布治理集成。

交付：可长期演进的公共类型体系。

---

## 18. 禁止事项

1. 禁止在生产核心代码中随意使用 `any`。
2. 禁止使用类型断言替代运行时输入验证。
3. 禁止将内部实现类型无条件导出。
4. 禁止让公共 API 依赖未发布的内部类型。
5. 禁止以复杂泛型掩盖领域语义。
6. 禁止使用可选字段集合表达含义不明确的状态。
7. 禁止把底层 Renderer 私有资源类型直接暴露为稳定 API。
8. 禁止将 TypeScript 编译成功等同于运行时契约正确。
9. 禁止将只读类型等同于运行时不可变。
10. 禁止未经兼容性评估修改公共联合类型。
11. 禁止忽略类型声明文件中的内部路径引用。
12. 禁止把类型覆盖率作为唯一质量指标。
13. 禁止未经验证声明支持某个 TypeScript 版本。
14. 禁止在公共 API 中使用没有明确单位的关键数值参数。

---

## 19. 测试与验收标准

### 19.1 类型基础

| 编号 | 验收标准 |
|---|---|
| TYP-001 | 建立统一类型分层 |
| TYP-002 | Core 类型目录符合领域边界 |
| TYP-003 | 公共类型与内部类型分离 |
| TYP-004 | 严格类型检查启用 |
| TYP-005 | 生产代码不存在未经批准的 any |
| TYP-006 | 外部输入优先采用 unknown |

### 19.2 领域类型

| 编号 | 验收标准 |
|---|---|
| TYP-007 | Geometry 类型具有明确语义 |
| TYP-008 | Pattern 类型具有明确生成参数 |
| TYP-009 | Layout 类型与 Geometry 类型分离 |
| TYP-010 | Motion 时间单位明确 |
| TYP-011 | Color 类型明确表达颜色空间 |
| TYP-012 | Material 类型不泄漏 Renderer 私有实现 |
| TYP-013 | 关键领域 ID 不会被任意字符串混用 |
| TYP-014 | 数值约束具有运行时验证 |
| TYP-015 | 状态类型支持穷尽性检查 |

### 19.3 API 与资源契约

| 编号 | 验收标准 |
|---|---|
| TYP-016 | 公共 API 参数和返回类型明确 |
| TYP-017 | 异步操作的失败语义明确 |
| TYP-018 | 取消能力具有显式契约 |
| TYP-019 | 资源所有权能够被表达 |
| TYP-020 | 不可变 Snapshot 具有明确类型边界 |
| TYP-021 | 实验性类型有明确标记 |
| TYP-022 | 公共类型不存在内部实现泄漏 |

### 19.4 声明与兼容性

| 编号 | 验收标准 |
|---|---|
| TYP-023 | 所有官方 Package 生成声明文件 |
| TYP-024 | 声明文件入口与 Exports 一致 |
| TYP-025 | 声明文件不引用未发布源码路径 |
| TYP-026 | 消费者可以独立导入公共类型 |
| TYP-027 | 正向类型测试通过 |
| TYP-028 | 负向类型测试通过 |
| TYP-029 | 泛型推导测试通过 |
| TYP-030 | 公共类型变化可以触发兼容性审查 |
| TYP-031 | TypeScript 版本兼容范围经过验证 |
| TYP-032 | 类型声明与运行时导出一致 |
| TYP-033 | Schema 与领域类型不存在未处理的漂移 |
| TYP-034 | 类型检查性能可追踪 |
| TYP-035 | 类型变更能够关联版本和迁移说明 |

---

## 20. 架构决策记录

### ADR-TYP-001：类型体系分层

决策：采用 Primitive、Domain、Contract、Runtime、Public API、Declaration 六层类型治理模型。

状态：Proposed。

### ADR-TYP-002：严格类型检查

决策：官方 Package 统一采用严格 TypeScript 检查。

状态：Proposed。

### ADR-TYP-003：公共类型边界

决策：公共类型必须通过显式入口导出。

状态：Proposed。

### ADR-TYP-004：领域数值约束

决策：单位、范围和数值有效性通过品牌类型与运行时验证共同表达。

状态：Proposed。

### ADR-TYP-005：不可变类型

决策：Snapshot、事件和配置快照优先使用只读类型。

状态：Proposed。

### ADR-TYP-006：运行时验证

决策：所有外部不可信数据必须经过运行时验证。

状态：Proposed。

### ADR-TYP-007：声明文件治理

决策：`.d.ts` 文件属于正式公共 API，必须独立验证。

状态：Proposed。

### ADR-TYP-008：类型兼容性治理

决策：公共类型变更必须经过消费者视角的兼容性评估。

状态：Proposed。

---

## 21. 规范冻结建议

建议将以下原则作为类型体系的基础约束：

1. 领域类型必须表达真实业务和几何语义。
2. 公共类型与内部实现类型分离。
3. Core、Adapter 和 Extension 使用统一类型治理规则。
4. 严格模式作为默认类型检查基线。
5. 关键数值必须具有明确单位和约束。
6. 状态机优先使用可辨识联合类型。
7. 外部输入必须经过运行时验证。
8. 只读类型与运行时不可变性分别治理。
9. 类型声明文件属于正式发布契约。
10. 公共类型变化必须进行兼容性审查。

本规范当前状态为 Proposed。

在类型体系完成落地、声明文件通过独立消费者测试、公共 API 类型兼容性检查建立之后，方可将相应条款标记为 Implemented 或 Verified。

---

**文档结束**
