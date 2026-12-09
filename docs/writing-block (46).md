# GAQ-07-02：Preset Schema、参数模型与版本迁移规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-02 |
| 规范名称 | Preset Schema、参数模型与版本迁移规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-07-01、GAQ-02-01～06、GAQ-03-01、GAQ-03-03、GAQ-01-04 |
| 适用范围 | Preset Schema、参数定义、验证、组合、加载、应用、迁移、导入与导出 |

---

## 1. 概述

### 1.1 建设背景

Preset 是 Generative Geometric Art Engine 面向创作配置、算法复用和场景初始化的基础扩展形式。

随着引擎支持 Geometry、Pattern、Layout、Motion、Color、Material 六层语义，以及不同 Renderer、资源和扩展能力，Preset 不再只是简单的参数对象。

Preset 必须具备：

- 稳定的数据结构。
- 明确的参数语义。
- 可验证的配置约束。
- 可追踪的版本身份。
- 可预测的组合和覆盖规则。
- 可复现的随机生成行为。
- 可控的资源引用机制。
- 跨版本迁移能力。
- 安全的加载与应用机制。

本规范建立统一的 Preset 数据模型、Schema 契约、参数模型和迁移机制。

### 1.2 建设目标

1. 建立统一的 Preset Descriptor 和 Schema。
2. 建立类型安全、语义明确的参数模型。
3. 规范 Preset 与六层语义模型的映射关系。
4. 建立参数校验和依赖能力验证机制。
5. 规范 Preset 组合、继承和覆盖语义。
6. 建立随机种子和确定性生成机制。
7. 建立资源引用、完整性和安全验证机制。
8. 建立 Schema 版本管理与迁移机制。
9. 保证 Preset 导入、导出和应用具有明确的事务边界。
10. 为未来 Preset Repository、Preset Marketplace 和可视化编辑器提供数据基础。

### 1.3 非目标

本规范不负责：

- Plugin 可执行代码的定义与加载。
- Extension API 的完整设计。
- Preset Marketplace 的商业与分发体系。
- Preset 编辑器的 UI 交互规范。
- Scene Graph 内部数据结构的重新定义。
- Renderer 内部材质和 GPU 资源实现。
- 任意 JavaScript 表达式执行。
- 远程代码下载和执行。

这些能力由对应规范负责。

---

## 2. 核心设计原则

### 2.1 声明式原则

Preset 必须以声明式数据表达创作配置。

Preset 描述：

- 使用什么生成能力。
- 参数取值是什么。
- 需要什么资源。
- 依赖哪些扩展能力。
- 如何组合不同语义配置。
- 如何初始化场景。

Preset 不直接描述任意可执行程序。

### 2.2 Schema 优先原则

任何进入 Runtime 的 Preset 都必须经过 Schema 验证。

禁止：

- 未定义字段直接进入核心运行时。
- 未验证参数直接传递给语义层。
- 通过类型断言绕过校验。
- 将不可信 JSON 直接转换为内部领域对象。

### 2.3 语义完整性原则

Preset 参数必须符合所属领域的语义约束。

例如：

- Geometry 参数不能直接修改 Renderer 状态。
- Color 参数必须符合颜色空间约束。
- Motion 参数必须符合时间和运动语义。
- Material 参数不能直接操作 GPU 资源句柄。

### 2.4 确定性原则

Preset 应支持通过固定种子和算法版本复现生成结果。

随机性必须显式声明，不能依赖隐式全局随机状态。

### 2.5 版本透明原则

Preset Schema 版本、Preset 内容版本、Engine 版本和 Extension API 版本必须独立管理。

禁止使用单一 version 字段表达所有版本语义。

### 2.6 安全默认原则

Preset 是不可信输入。

必须执行结构校验、参数校验、资源校验和依赖校验，不得默认信任本地文件或远程来源。

---

## 3. Preset 领域模型

### 3.1 核心对象

Preset 由以下对象构成：

| 对象 | 职责 |
|---|---|
| PresetDescriptor | Preset 身份和基础元数据 |
| PresetVersion | Preset 内容版本 |
| PresetSchema | 数据结构及约束定义 |
| PresetParameter | 参数定义和值 |
| PresetDependency | 扩展能力依赖 |
| PresetAssetReference | 外部资源引用 |
| PresetComposition | Preset 组合关系 |
| PresetMetadata | 作者、标签、分类等描述信息 |
| PresetMigration | Schema 版本迁移定义 |
| PresetValidationResult | 验证结果 |
| PresetApplyOptions | 应用策略 |

### 3.2 PresetDescriptor

```ts
interface PresetDescriptor {
  id: string;
  name: string;
  description?: string;

  presetVersion: string;
  schemaId: string;
  schemaVersion: string;

  engineVersionRange?: string;
  extensionApiVersion?: string;

  category: PresetCategory;
  tags?: string[];

  dependencies?: PresetDependency[];
  assets?: PresetAssetReference[];

  metadata?: PresetMetadata;
}
```

约束：

1. `id` 必须稳定且唯一。
2. `presetVersion` 表示 Preset 内容版本。
3. `schemaId` 标识 Schema 类型。
4. `schemaVersion` 标识数据结构版本。
5. `engineVersionRange` 描述适用的引擎版本范围。
6. `extensionApiVersion` 描述依赖的扩展契约版本。

### 3.3 Preset 分类

```ts
type PresetCategory =
  | "geometry"
  | "pattern"
  | "layout"
  | "motion"
  | "color"
  | "material"
  | "scene"
  | "quality"
  | "composite";
```

分类与六层语义的关系：

| 分类 | 对应领域 | 说明 |
|---|---|---|
| geometry | Geometry Layer | 几何生成配置 |
| pattern | Pattern Layer | 图案生成配置 |
| layout | Layout Layer | 空间布局配置 |
| motion | Motion Layer | 时间与运动配置 |
| color | Color Layer | 色彩配置 |
| material | Material Layer | 视觉材质配置 |
| scene | Scene Model | 场景初始化配置 |
| quality | Quality Control | 质量配置 |
| composite | 多领域组合 | 多个领域配置组合 |

`quality` Preset 只能配置允许用户控制的质量策略，不得绕过 GAQ-06-06 的语义保护规则。

### 3.4 Preset 内容模型

```ts
interface PresetDocument {
  descriptor: PresetDescriptor;

  parameters: Record<string, unknown>;

  composition?: PresetComposition;

  random?: PresetRandomPolicy;

  assets?: PresetAssetReference[];

  extensions?: Record<string, unknown>;
}
```

`extensions` 只允许存放具有明确命名空间的扩展数据。

核心模块不得自动解释未知扩展字段。

---

## 4. Preset Schema 规范

### 4.1 Schema 基础结构

Preset Schema 使用 JSON-compatible 声明式结构。

```ts
interface PresetSchema {
  $schema?: string;

  schemaId: string;
  schemaVersion: string;

  title?: string;
  description?: string;

  category: PresetCategory;

  engineVersionRange?: string;
  extensionApiVersion?: string;

  parameters: Record<string, ParameterSchema>;

  required?: string[];

  additionalProperties?: boolean;
}
```

### 4.2 Schema 身份

Schema 必须具有稳定身份：

```text
schemaId + schemaVersion
```

示例：

```text
@regalpine/generative-art/preset/pattern-radial
@regalpine/generative-art/preset/pattern-radial@1.0.0
```

Schema 标识不得依赖文件路径或本地安装位置。

### 4.3 参数类型

V1.0 必须支持以下参数类型：

```ts
type ParameterType =
  | "boolean"
  | "integer"
  | "number"
  | "string"
  | "enum"
  | "color"
  | "vector2"
  | "vector3"
  | "angle"
  | "duration"
  | "range"
  | "array"
  | "object"
  | "asset-reference";
```

各类型必须具有明确的序列化格式。

例如：

```json
{
  "rotation": {
    "type": "angle",
    "value": 1.57079632679,
    "unit": "rad"
  }
}
```

角度在内部领域模型中统一使用弧度。

### 4.4 参数约束

参数 Schema 应支持：

- 类型约束。
- 必填约束。
- 默认值。
- 最小值和最大值。
- 数值精度。
- 步进值。
- 枚举值。
- 字符串长度。
- 数组长度。
- 对象结构。
- 单位约束。
- 自定义语义验证。

```ts
interface ParameterSchema {
  type: ParameterType;

  title?: string;
  description?: string;

  required?: boolean;
  defaultValue?: unknown;

  minimum?: number;
  maximum?: number;

  minLength?: number;
  maxLength?: number;

  enumValues?: unknown[];

  unit?: string;

  precision?: number;
  step?: number;

  items?: ParameterSchema;
  properties?: Record<string, ParameterSchema>;

  additionalProperties?: boolean;

  deprecated?: boolean;
  replacement?: string;
}
```

Schema 负责声明约束，领域验证器负责检查跨字段和领域语义关系。

### 4.5 未知字段策略

Schema 必须明确声明 `additionalProperties`。

| 设置 | 行为 |
|---|---|
| true | 允许额外字段，但不自动解释 |
| false | 拒绝未声明字段 |
| 未定义 | 默认按严格模式处理 |

核心 Preset Schema 默认采用严格模式。

扩展字段必须使用命名空间，避免与未来核心字段冲突。

---

## 5. Parameter Model 参数模型

### 5.1 参数定义

```ts
interface PresetParameter {
  id: string;
  path: string;

  type: ParameterType;

  value: unknown;
  defaultValue?: unknown;

  unit?: string;

  constraints?: ParameterConstraints;

  metadata?: ParameterMetadata;
}
```

### 5.2 参数路径

参数必须具有稳定路径。

示例：

```text
geometry.radius
geometry.vertexCount
pattern.count
pattern.rotation
layout.spacing
motion.duration
color.palette
material.opacity
```

路径规则：

1. 使用点分隔层级。
2. 路径区分大小写。
3. 禁止空路径段。
4. 禁止隐式覆盖父级对象。
5. 数组元素可使用稳定索引或业务 ID。
6. 参数路径必须在所属 Schema 内唯一。

### 5.3 参数元数据

```ts
interface ParameterMetadata {
  label?: string;
  description?: string;

  group?: string;

  visible?: boolean;
  advanced?: boolean;

  order?: number;

  readOnly?: boolean;

  semanticRole?: string;
}
```

参数元数据可以支持未来可视化编辑器，但不得决定核心运行时语义。

### 5.4 参数依赖

参数可以声明依赖关系。

例如：

- `geometry.innerRadius` 依赖 `geometry.outerRadius`。
- `motion.duration` 仅在启用运动时有效。
- `material.texture` 依赖纹理能力。

```ts
interface ParameterDependency {
  parameterPath: string;

  operator:
    | "equals"
    | "not-equals"
    | "greater-than"
    | "less-than"
    | "exists";

  value?: unknown;
}
```

依赖规则必须声明式表达。

禁止将 JavaScript 函数或任意表达式字符串作为参数依赖条件执行。

### 5.5 派生参数

派生参数是由其他参数计算得到的只读参数。

```ts
interface DerivedParameter {
  path: string;

  dependencies: string[];

  derivationId: string;

  readOnly: true;
}
```

`derivationId` 必须映射到受信任的内部计算实现。

Preset 不得携带可执行函数定义。

### 5.6 参数规范化

参数规范化包括：

- 默认值填充。
- 数值精度统一。
- 单位转换。
- 枚举值验证。
- 字符串规范化。
- 向量维度验证。
- 空值处理。

规范化必须是确定性的。

不得通过自动截断或静默修正隐藏非法输入。

对于超出范围的参数，默认拒绝；只有 Schema 明确声明允许 Clamp 时，才可执行范围裁剪。

---

## 6. 随机种子与确定性生成

### 6.1 随机策略

```ts
interface PresetRandomPolicy {
  seed: number | string;

  algorithmId: string;

  algorithmVersion: string;

  randomnessPolicy:
    | "deterministic"
    | "seeded"
    | "unseeded";
}
```

### 6.2 确定性要求

对于相同的：

- Preset 内容。
- Schema 版本。
- Engine 兼容版本。
- Algorithm ID。
- Algorithm Version。
- Random Seed。
- 输入资源版本。

引擎应在相同计算语义和兼容环境下产生可复现的语义输出。

必须区分：

1. 语义生成确定性。
2. 浮点计算确定性。
3. Renderer 输出像素确定性。

三者不是同一个保证等级。

不同 GPU、浏览器和 Renderer 之间不保证无条件逐像素一致。

### 6.3 随机数隔离

随机数生成器必须具备明确作用域。

禁止：

- 使用不可控的全局随机状态。
- 不同 Pipeline Task 共享可变随机序列。
- 依赖任务执行顺序决定随机结果。

建议通过稳定的 Task ID 和 Seed 派生子随机流。

---

## 7. Preset 资源引用

### 7.1 资源模型

```ts
interface PresetAssetReference {
  id: string;

  uri: string;

  assetType: string;

  hash?: string;

  format?: string;

  size?: number;

  license?: string;

  required?: boolean;
}
```

### 7.2 资源定位

资源 URI 必须经过解析器验证。

支持的资源来源由 Asset Resolver 的能力声明决定，例如：

- Preset 包内部资源。
- 应用资源仓库。
- 用户授权的本地资源。
- 受信任的远程资源。

不得默认允许任意协议、任意文件路径或任意远程地址。

### 7.3 完整性验证

资源加载必须支持：

- 资源身份验证。
- Hash 校验。
- 文件格式校验。
- 文件大小限制。
- MIME 与实际内容一致性检查。
- 加载失败处理。
- 资源生命周期管理。

### 7.4 二进制数据策略

大型二进制资源不得直接嵌入 Preset JSON。

推荐使用独立资源文件和资源引用。

小型内联数据只有在 Schema 明确允许、大小受到限制且经过验证时才可使用。

### 7.5 资源许可证

当资源具有许可证信息时，Preset 应保留许可证标识和来源信息。

Preset 导出不得擅自改变原始资源的授权属性。

---

## 8. Preset Composition 组合模型

### 8.1 组合方式

Preset 支持：

- Reference：引用另一个 Preset。
- Composition：组合多个 Preset。
- Overlay：对已有配置进行覆盖。
- Inheritance：继承基础 Preset 配置。

V1.0 不允许任意可执行组合逻辑。

### 8.2 组合模型

```ts
interface PresetComposition {
  mode: "reference" | "composition" | "overlay" | "inheritance";

  sources: PresetCompositionSource[];

  overrides?: Record<string, unknown>;
}

interface PresetCompositionSource {
  presetId: string;

  presetVersion?: string;

  required?: boolean;
}
```

### 8.3 覆盖优先级

Preset 参数的有效值采用以下优先级：

```text
Explicit Apply Override
    >
Composition Override
    >
Child Preset Value
    >
Parent Preset Value
    >
Schema Default
```

高优先级值覆盖低优先级值。

覆盖行为必须记录来源，以支持诊断和可视化解释。

### 8.4 组合循环

Preset 组合必须构建依赖图。

禁止：

- 直接循环引用。
- 间接循环引用。
- 无限制递归展开。
- 未解析的必需依赖进入应用阶段。

发现循环时，必须返回明确的依赖错误。

### 8.5 组合冲突

当多个来源修改同一参数时：

1. 按声明的组合顺序处理。
2. 按覆盖优先级确定最终值。
3. 对不允许覆盖的参数直接拒绝。
4. 对无法自动解决的冲突返回结构化诊断。

禁止依赖对象遍历顺序产生不确定的覆盖结果。

---

## 9. Preset 验证体系

### 9.1 验证阶段

Preset 验证分为六个阶段：

| 阶段 | 验证内容 |
|---|---|
| Structure Validation | JSON 结构与字段类型 |
| Schema Validation | Schema 约束 |
| Semantic Validation | 领域语义正确性 |
| Dependency Validation | Engine 和 Extension 能力依赖 |
| Asset Validation | 资源引用与完整性 |
| Runtime Validation | 应用前运行时约束 |

### 9.2 验证结果

```ts
interface PresetValidationResult {
  valid: boolean;

  errors: PresetValidationIssue[];

  warnings: PresetValidationIssue[];

  normalizedDocument?: PresetDocument;
}

interface PresetValidationIssue {
  code: string;

  message: string;

  path?: string;

  severity: "error" | "warning" | "info";

  source?: string;
}
```

### 9.3 错误定位

所有验证问题必须尽可能提供参数路径。

推荐采用 JSON Pointer：

```text
/parameters/geometry/radius
/parameters/pattern/count
/assets/0/hash
/composition/sources/1/presetId
```

### 9.4 验证失败原则

存在 Error 级问题时：

- 不允许应用 Preset。
- 不允许部分写入 Runtime。
- 不允许忽略必需资源缺失。
- 不允许静默删除非法字段。

Warning 不必然阻止应用，但必须被保留并可查询。

---

## 10. Preset 加载与应用流程

### 10.1 标准加载流程

```text
Preset Input
    |
    v
Parse
    |
    v
Structure Validation
    |
    v
Schema Validation
    |
    v
Engine Compatibility
    |
    v
Dependency Resolution
    |
    v
Asset Resolution
    |
    v
Parameter Normalization
    |
    v
Semantic Validation
    |
    v
Build Scene Configuration
    |
    v
Apply Transaction
    |
    v
Committed Runtime State
```

### 10.2 加载阶段职责

| 阶段 | 责任组件 |
|---|---|
| Parse | Preset Parser |
| Structure Validation | Structure Validator |
| Schema Validation | Schema Validator |
| Engine Compatibility | Compatibility Resolver |
| Dependency Resolution | Dependency Resolver |
| Asset Resolution | Asset Resolver |
| Parameter Normalization | Parameter Normalizer |
| Semantic Validation | Semantic Validator |
| Build Scene Configuration | Preset Scene Builder |
| Apply Transaction | Runtime/Scene Transaction |

### 10.3 事务要求

Preset 应用必须遵循事务原则。

应用前：

- 验证目标 Runtime 状态。
- 解析完整依赖。
- 完成必要资源准备。
- 生成候选 Scene Configuration。
- 执行语义校验。

应用时：

- 在事务中修改 Scene 或 Runtime 配置。
- 验证变更结果。
- 成功后提交。
- 失败时回滚。

Preset 应用失败不得导致 Runtime 进入部分更新状态。

### 10.4 应用策略

```ts
type PresetApplyMode =
  | "replace"
  | "merge"
  | "overlay"
  | "instantiate";
```

| 模式 | 语义 |
|---|---|
| replace | 替换目标配置 |
| merge | 合并配置，遵循字段级规则 |
| overlay | 对现有配置执行显式覆盖 |
| instantiate | 根据 Preset 创建独立实例 |

默认模式为 `instantiate`。

`replace` 必须要求明确的目标范围，禁止隐式替换整个 Runtime。

### 10.5 缺省值语义

必须区分：

- 字段不存在。
- 字段显式设置为 null。
- 字段设置为默认值。
- 字段继承自组合来源。

缺省字段不得一律解释为 null 或覆盖目标值。

---

## 11. Schema 与内容版本管理

### 11.1 版本维度

必须分别管理：

| 版本 | 说明 |
|---|---|
| Preset Version | Preset 内容版本 |
| Schema Version | Preset 数据结构版本 |
| Engine Version | 引擎版本 |
| Extension API Version | 扩展 API 版本 |
| Algorithm Version | 生成算法版本 |

### 11.2 Schema 版本

Schema 使用语义化版本管理。

- MAJOR：结构或语义存在不兼容变化。
- MINOR：新增向后兼容字段或能力。
- PATCH：修正描述、约束元数据或不改变数据语义的错误。

如果默认值变化会改变既有 Preset 的生成结果，应视为可能影响语义的兼容性变化，不能仅以 PATCH 处理。

### 11.3 Preset 内容版本

Preset Version 记录内容演进。

参数值、资源引用、组合关系或生成策略发生变化时，应根据发布规则更新内容版本。

内容版本变化不意味着 Schema 版本必须变化。

### 11.4 版本兼容

Preset Loader 必须检查：

1. Schema 是否受支持。
2. Engine 是否满足版本范围。
3. Extension API 是否兼容。
4. 必需算法版本是否存在。
5. 必需资源是否可用。

不兼容时必须明确失败原因。

---

## 12. Schema Migration 迁移体系

### 12.1 迁移目标

Migration 用于将旧版本 Preset 转换为新版本 Schema 所定义的数据结构。

迁移必须显式、可追踪、可验证。

禁止在加载过程中隐式修改原始文件。

### 12.2 Migration Descriptor

```ts
interface PresetMigration {
  id: string;

  schemaId: string;

  sourceVersion: string;

  targetVersion: string;

  migrationVersion: string;

  description?: string;

  reversible: boolean;
}
```

### 12.3 Migration Contract

```ts
interface PresetMigrationContext {
  schemaId: string;

  sourceVersion: string;

  targetVersion: string;
}

interface PresetMigrationResult {
  document: PresetDocument;

  changes: PresetMigrationChange[];

  warnings: string[];
}

interface PresetMigrationChange {
  path: string;

  operation:
    | "add"
    | "remove"
    | "rename"
    | "transform"
    | "default"
    | "preserve";

  description: string;
}
```

### 12.4 迁移规则

Migration 必须：

- 明确源版本和目标版本。
- 具有确定性。
- 采用纯函数式转换。
- 不依赖外部可变状态。
- 保留可识别的原始信息。
- 输出迁移报告。
- 在目标 Schema 下重新验证。

### 12.5 迁移链

当源版本与目标版本之间存在多个版本时，Migration Resolver 必须构建迁移路径。

例如：

```text
Schema 1.0
    |
    v
Migration 1.0 -> 1.1
    |
    v
Schema 1.1
    |
    v
Migration 1.1 -> 2.0
    |
    v
Schema 2.0
```

迁移路径必须明确，不得通过猜测字段结构自动转换。

### 12.6 迁移失败

迁移失败时：

- 原始文档保持不变。
- 不得提交部分迁移结果。
- 返回失败阶段和错误路径。
- 保留迁移诊断信息。
- 不得静默删除未知字段。

### 12.7 未知字段处理

未知字段必须采用显式策略：

```ts
type UnknownFieldPolicy =
  | "reject"
  | "preserve"
  | "quarantine";
```

| 策略 | 行为 |
|---|---|
| reject | 发现未知字段即拒绝 |
| preserve | 在受控扩展区保留 |
| quarantine | 隔离保存，不进入核心语义模型 |

默认采用 `reject`。

迁移过程中不得将未知字段直接映射为核心参数。

### 12.8 Deprecated 字段

废弃字段必须：

- 标记废弃版本。
- 声明替代字段。
- 提供迁移策略。
- 在兼容周期内产生警告。
- 在删除前经过主版本升级。

禁止在没有迁移说明的情况下直接删除公开参数。

### 12.9 可逆性

Migration 可以声明是否可逆。

`reversible: true` 必须具有经过验证的逆向转换。

如果转换丢失精度、合并字段或删除信息，不得声明可逆。

---

## 13. 序列化与内容完整性

### 13.1 序列化格式

V1.0 使用 JSON 作为 Preset 的标准交换格式。

要求：

- UTF-8 编码。
- 标准 JSON 语法。
- 明确 Schema 身份。
- 不包含可执行代码。
- 不依赖对象属性的隐式顺序。
- 不允许 NaN 和 Infinity。
- 数值精度符合参数 Schema。

### 13.2 Canonical JSON

为保证内容 Hash、版本比较和缓存身份稳定，应提供 Canonical JSON 规范化过程。

规范化要求：

1. 对象键按确定性规则排序。
2. 数值按统一规则序列化。
3. 不允许非有限数值。
4. 明确 null 和字段缺省的差异。
5. 不改变数组顺序。
6. 不删除有语义的字段。
7. 不依赖运行环境的默认格式化行为。

### 13.3 内容 Hash

Preset Content Hash 用于内容完整性和缓存识别。

Hash 必须基于规范化后的内容计算。

必须区分：

- Preset ID。
- Preset Version。
- Schema Version。
- Content Hash。

Content Hash 不可替代版本号。

### 13.4 Round-trip

必须满足：

```text
Parse
  -> Normalize
  -> Serialize
  -> Parse
  -> Normalize
```

在相同 Schema 和规范化规则下，语义结果应保持一致。

---

## 14. 导入与导出安全

### 14.1 导入安全

Preset 导入必须检查：

- 文件大小。
- JSON 深度。
- 数组长度。
- 对象属性数量。
- 字符串长度。
- 参数数量。
- 组合递归深度。
- 资源数量。
- 资源总大小。
- URI 合法性。
- Schema 兼容性。

限制值应由 Engine Security Policy 统一配置。

### 14.2 资源安全

禁止：

- 默认执行任意 URL 协议。
- 未经授权访问本地任意路径。
- 通过路径穿越读取非授权文件。
- 将未经验证的资源直接传入 Renderer。
- 因导入 Preset 自动执行远程代码。

### 14.3 导出要求

导出必须明确：

- Preset 是否包含外部资源。
- 是否包含资源副本。
- 是否仅导出资源引用。
- 是否包含扩展数据。
- 是否包含迁移历史。
- 是否包含来源和许可证信息。

导出不得将不可访问的资源伪装成完整资源。

---

## 15. 核心模块职责

| 模块 | 职责 |
|---|---|
| Preset Parser | 解析输入 |
| Preset Schema Registry | 管理 Schema |
| Preset Validator | 执行结构和语义验证 |
| Parameter Normalizer | 参数规范化 |
| Preset Dependency Resolver | 解析扩展依赖 |
| Preset Asset Resolver | 解析资源 |
| Preset Composition Resolver | 展开组合关系 |
| Preset Migration Resolver | 查找迁移路径 |
| Preset Migration Runner | 执行迁移 |
| Preset Scene Builder | 构建 Scene 配置 |
| Preset Apply Service | 事务式应用 |
| Preset Serializer | 序列化和规范化 |
| Preset Diagnostics | 记录验证和迁移诊断 |

各模块必须保持单一职责。

Preset Schema Registry 不负责远程 Marketplace 检索。

Preset Migration Runner 不负责修改 Runtime。

Preset Scene Builder 不负责直接创建 Renderer GPU 资源。

---

## 16. TypeScript 公共 API

建议提供以下 API：

```ts
interface PresetService {
  parse(input: string | object): PresetDocument;

  validate(
    document: PresetDocument
  ): Promise<PresetValidationResult>;

  normalize(
    document: PresetDocument
  ): Promise<PresetDocument>;

  migrate(
    document: PresetDocument,
    targetSchemaVersion: string
  ): Promise<PresetMigrationResult>;

  compose(
    sources: PresetDocument[]
  ): Promise<PresetDocument>;

  apply(
    document: PresetDocument,
    options?: PresetApplyOptions
  ): Promise<PresetApplyResult>;

  serialize(
    document: PresetDocument
  ): string;
}
```

应用选项：

```ts
interface PresetApplyOptions {
  mode?: PresetApplyMode;

  targetSceneId?: string;

  overrides?: Record<string, unknown>;

  validateBeforeApply?: boolean;

  preserveExistingResources?: boolean;
}
```

应用结果：

```ts
interface PresetApplyResult {
  success: boolean;

  sceneId?: string;

  revision?: number;

  errors?: PresetValidationIssue[];

  warnings?: PresetValidationIssue[];
}
```

约束：

1. `parse` 只负责解析，不意味着数据可信。
2. `validate` 必须可独立调用。
3. `normalize` 不得静默改变语义。
4. `migrate` 不修改输入对象。
5. `compose` 必须执行依赖循环检查。
6. `apply` 必须使用事务边界。
7. `serialize` 必须遵循 Canonical JSON 规则。

---

## 17. 错误模型

错误码采用 `GAQ-PSET` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-PSET-001 | JSON 解析失败 |
| GAQ-PSET-002 | Preset Descriptor 无效 |
| GAQ-PSET-003 | Schema 不存在 |
| GAQ-PSET-004 | Schema 版本不兼容 |
| GAQ-PSET-005 | 参数类型错误 |
| GAQ-PSET-006 | 参数约束不满足 |
| GAQ-PSET-007 | 参数依赖不满足 |
| GAQ-PSET-008 | 未知字段 |
| GAQ-PSET-009 | Preset 组合循环 |
| GAQ-PSET-010 | 组合冲突 |
| GAQ-PSET-011 | 必需扩展依赖缺失 |
| GAQ-PSET-012 | 资源引用无效 |
| GAQ-PSET-013 | 资源完整性校验失败 |
| GAQ-PSET-014 | 资源安全策略拒绝 |
| GAQ-PSET-015 | 随机算法版本不兼容 |
| GAQ-PSET-016 | Migration 路径不存在 |
| GAQ-PSET-017 | Migration 执行失败 |
| GAQ-PSET-018 | Migration 后验证失败 |
| GAQ-PSET-019 | Engine 版本不兼容 |
| GAQ-PSET-020 | Preset 应用事务失败 |
| GAQ-PSET-021 | Canonical Serialization 失败 |
| GAQ-PSET-022 | Preset 内容 Hash 不匹配 |
| GAQ-PSET-023 | Preset 资源预算超限 |
| GAQ-PSET-024 | Preset 结构复杂度超限 |

错误必须包含：

- Error Code。
- Message。
- JSON Pointer。
- Failure Stage。
- Source Preset ID。
- Schema Identity。
- Recoverability。

---

## 18. 事件与可观测性

建议提供：

```ts
type PresetEventType =
  | "preset.parsed"
  | "preset.validated"
  | "preset.normalized"
  | "preset.migration.started"
  | "preset.migration.completed"
  | "preset.migration.failed"
  | "preset.composition.resolved"
  | "preset.assets.resolved"
  | "preset.apply.started"
  | "preset.apply.completed"
  | "preset.apply.failed";
```

诊断信息至少包含：

- Preset ID。
- Preset Version。
- Schema ID。
- Schema Version。
- Content Hash。
- Migration Path。
- Validation Duration。
- Asset Resolution Duration。
- Apply Duration。
- Failure Stage。

日志不得记录敏感的本地文件路径或未经授权的资源访问信息。

---

## 19. 测试规范

### 19.1 测试分层

| 测试层 | 测试内容 |
|---|---|
| Unit Test | 参数和 Schema 验证 |
| Contract Test | Preset API 契约 |
| Migration Test | 版本迁移 |
| Composition Test | 组合和覆盖 |
| Serialization Test | Canonical JSON |
| Security Test | 不可信输入和资源安全 |
| Integration Test | Preset 与 Runtime 集成 |
| Regression Test | 历史 Preset 兼容性 |

### 19.2 必测场景

- 合法 Preset 解析。
- 非法 JSON 拒绝。
- 缺少必需字段。
- 参数类型不匹配。
- 数值范围越界。
- 未知字段处理。
- 默认值填充。
- 参数单位转换。
- 参数依赖不满足。
- 派生参数计算。
- 随机种子复现。
- 组合循环检测。
- 组合覆盖优先级。
- 资源 Hash 不匹配。
- 资源路径穿越攻击。
- 非法 URI。
- Schema 主版本迁移。
- 多阶段 Migration。
- Migration 中途失败。
- 未知字段迁移保护。
- 序列化 Round-trip。
- Canonical Hash 稳定性。
- Apply Transaction 回滚。
- 大型 Preset 资源预算限制。
- 并发 Preset 应用冲突。

### 19.3 验收标准

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| PSET-001 | Preset Descriptor 完整 | P0 |
| PSET-002 | Schema 身份唯一 | P0 |
| PSET-003 | Schema 版本可验证 | P0 |
| PSET-004 | 核心参数类型完整 | P0 |
| PSET-005 | 参数约束验证正确 | P0 |
| PSET-006 | 参数路径稳定 | P0 |
| PSET-007 | 默认值处理确定 | P0 |
| PSET-008 | 未知字段策略明确 | P0 |
| PSET-009 | 参数依赖验证正确 | P1 |
| PSET-010 | 派生参数不可执行外部代码 | P0 |
| PSET-011 | 随机种子可复现 | P0 |
| PSET-012 | 随机算法版本可追踪 | P1 |
| PSET-013 | 资源引用可验证 | P0 |
| PSET-014 | 资源 Hash 校验正确 | P0 |
| PSET-015 | 资源 URI 安全 | P0 |
| PSET-016 | 组合关系可解析 | P1 |
| PSET-017 | 组合循环可检测 | P0 |
| PSET-018 | 覆盖优先级确定 | P0 |
| PSET-019 | 参数冲突可诊断 | P1 |
| PSET-020 | 六阶段验证流程完整 | P0 |
| PSET-021 | 验证错误具有路径定位 | P0 |
| PSET-022 | Apply 具有事务语义 | P0 |
| PSET-023 | Replace 范围必须明确 | P0 |
| PSET-024 | Schema 与内容版本独立 | P0 |
| PSET-025 | Migration 路径可解析 | P0 |
| PSET-026 | Migration 结果可重新验证 | P0 |
| PSET-027 | Migration 失败不污染原文档 | P0 |
| PSET-028 | 未知字段不被静默丢弃 | P0 |
| PSET-029 | Deprecated 字段具有迁移策略 | P1 |
| PSET-030 | Canonical JSON 稳定 | P0 |
| PSET-031 | Content Hash 可复现 | P0 |
| PSET-032 | Round-trip 语义一致 | P0 |
| PSET-033 | 导入复杂度受到限制 | P0 |
| PSET-034 | 导出资源状态透明 | P1 |
| PSET-035 | Preset API 契约测试通过 | P0 |

---

## 20. 分阶段实施计划

### Phase 1：Preset 基础模型

目标：

- PresetDescriptor。
- PresetDocument。
- PresetCategory。
- Preset Schema。
- 核心参数类型。
- Schema Validator。

交付：

- 基础领域模型。
- Schema 定义规范。
- 基础解析和验证 API。
- 单元测试。

### Phase 2：参数与语义验证

目标：

- Parameter Model。
- 参数依赖。
- 默认值。
- 单位与范围。
- 派生参数。
- 六层语义验证适配。

交付：

- Parameter Normalizer。
- Semantic Validator。
- 验证诊断体系。
- 参数测试集。

### Phase 3：Preset Composition

目标：

- Reference。
- Inheritance。
- Composition。
- Overlay。
- 覆盖优先级。
- 依赖循环检测。

交付：

- Composition Resolver。
- 冲突检测。
- 组合测试集。

### Phase 4：Migration 与版本治理

目标：

- Schema Version。
- Migration Descriptor。
- Migration Resolver。
- Migration Runner。
- Migration Report。
- Canonical JSON。

交付：

- 版本迁移框架。
- 迁移链测试。
- 序列化与 Hash 测试。

### Phase 5：Runtime 集成

目标：

- Asset Resolver。
- Preset Scene Builder。
- Preset Apply Service。
- Scene Transaction。
- 安全验证。
- 端到端测试。

交付：

- 完整 Preset 加载与应用流程。
- Runtime 集成测试。
- 安全测试。
- PSET 验收报告。

---

## 21. 禁止事项

1. 禁止 Preset 直接包含任意 JavaScript 执行代码。
2. 禁止未经 Schema 验证的数据进入 Runtime。
3. 禁止将 Schema Version 和 Preset Version 混为一谈。
4. 禁止通过对象遍历顺序决定组合覆盖结果。
5. 禁止不受限制的 Preset 递归组合。
6. 禁止静默删除未知字段。
7. 禁止迁移失败后保留部分修改。
8. 禁止通过默认值变化隐式改变历史 Preset 的语义。
9. 禁止未经验证的资源 URI 直接访问。
10. 禁止将大型二进制资源直接嵌入 Preset JSON。
11. 禁止依赖全局随机状态实现可复现生成。
12. 禁止将 GPU 资源句柄序列化为 Preset 持久化数据。
13. 禁止 Preset 绕过六层语义契约直接修改 Renderer。
14. 禁止 Preset 应用失败后污染现有 Scene 或 Runtime 状态。

---

## 22. 架构决策记录（ADR）

### ADR-PSET-001：Preset 使用声明式 JSON

**决策：** Preset 使用 JSON-compatible 声明式数据。

**原因：**

- 易于序列化。
- 便于版本迁移。
- 适合跨平台交换。
- 不需要执行不可信代码。

### ADR-PSET-002：Schema 与内容版本分离

**决策：** Schema Version 与 Preset Version 独立。

**原因：**

- 避免数据结构和内容演进耦合。
- 支持多个 Preset 共享 Schema。
- 支持独立迁移和版本治理。

### ADR-PSET-003：参数路径采用稳定语义路径

**决策：** 使用领域分层参数路径。

**原因：**

- 保持参数身份稳定。
- 支持编辑器和诊断工具。
- 支持差异比较与迁移。

### ADR-PSET-004：Preset 应用采用事务模型

**决策：** Preset Apply 必须在明确事务边界内完成。

**原因：**

- 防止部分应用。
- 保持 Scene Snapshot 一致性。
- 支持失败回滚。

### ADR-PSET-005：Migration 采用显式迁移链

**决策：** 不使用隐式字段推断进行自动迁移。

**原因：**

- 保证迁移行为可解释。
- 防止数据静默丢失。
- 支持历史版本追踪。

### ADR-PSET-006：Preset 不承载可执行逻辑

**决策：** 可执行能力由 Plugin 提供，Preset 仅声明配置和依赖。

**原因：**

- 分离数据与代码。
- 降低安全风险。
- 明确扩展边界。

### ADR-PSET-007：默认严格验证

**决策：** 核心 Schema 默认拒绝未声明字段。

**原因：**

- 防止未知数据污染领域模型。
- 保证参数语义清晰。
- 提升版本兼容性可控程度。

---

## 23. 冻结建议

建议将以下决策作为 GAQ-07-02 的核心冻结候选：

| 决策项 | 建议 |
|---|---|
| Preset 表达方式 | 声明式 JSON |
| Schema 版本 | 独立语义化版本 |
| 内容版本 | 独立语义化版本 |
| 参数类型 | 显式类型系统 |
| 参数路径 | 稳定语义路径 |
| 参数依赖 | 声明式规则 |
| 随机机制 | Seed + Algorithm Version |
| 组合方式 | Reference / Composition / Overlay / Inheritance |
| 覆盖策略 | 明确优先级 |
| 验证策略 | 六阶段验证 |
| 应用策略 | 事务式应用 |
| 迁移策略 | 显式 Migration Chain |
| 未知字段 | 默认拒绝 |
| 序列化 | Canonical JSON |
| 安全策略 | 不可信输入、最小权限 |

本规范当前状态为 Proposed。冻结前应通过领域模型评审、Schema 契约评审和迁移策略评审。

---

## 24. 与后续规范的关系

| 规范 | 负责内容 |
|---|---|
| GAQ-07-01 | Preset、Plugin、Extension 总体架构 |
| GAQ-07-02 | Preset Schema、参数模型与版本迁移 |
| GAQ-07-03 | Plugin API、Extension Contract 与开发规范 |
| GAQ-07-04 | Plugin 生命周期、加载与卸载治理 |
| GAQ-07-05 | Plugin 安全、权限与隔离模型 |
| GAQ-07-06 | Extension Registry、发现与依赖解析 |
| GAQ-07-07 | Preset Repository、导入导出与分发治理 |

GAQ-07-03 将以本规范的 Preset/Extension 边界为基础，进一步定义可执行扩展的公共契约。

---

**文档结束**

**规范状态：** V1.0 / Proposed  
**建议优先级：** P0  
**下一篇：** GAQ-07-03《Plugin API、Extension Contract 与开发规范》