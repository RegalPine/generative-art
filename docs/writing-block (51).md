# GAQ-07-07：Preset Repository、导入导出与分发治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-07 |
| 规范名称 | Preset Repository、导入导出与分发治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P1 |
| 前置规范 | GAQ-07-01、GAQ-07-02、GAQ-07-03、GAQ-07-05、GAQ-07-06、GAQ-03-01、GAQ-03-03 |
| 适用范围 | Preset 存储、组织、查询、导入、导出、版本管理、依赖解析、完整性校验和分发 |

---

## 1. 概述

### 1.1 建设背景

Preset 是 Generative Geometric Art Engine 的声明式创作配置单元，用于描述可复用的生成式视觉方案。

随着 Preset 数量增长，需要建立统一的管理和分发机制，解决：

- Preset 如何组织、分类和检索。
- Preset 如何与 Scene Model、六层语义体系关联。
- Preset 如何描述所需 Extension 和 Capability。
- Preset 如何导入、验证和应用。
- Preset 如何导出并保持可复现性。
- Preset 如何进行版本管理和迁移。
- Preset 如何管理外部资源引用。
- Preset 如何避免执行未经授权的代码。
- Preset 如何支持本地仓库和未来远程仓库。
- Preset 如何在不同引擎版本和 Renderer 环境中保持兼容。

本规范建立 Preset Repository 及其导入、导出和分发治理机制。

### 1.2 建设目标

1. 建立统一 Preset Repository 模型。
2. 建立 Preset 元数据和索引规范。
3. 定义 Preset 与 Scene、六层语义模型的关系。
4. 定义 Preset 与 Extension Dependency 的关系。
5. 建立 Preset 导入和验证流程。
6. 建立 Preset 导出和打包规范。
7. 建立 Preset 版本和迁移机制。
8. 建立资源引用、完整性和安全检查。
9. 支持本地仓库和可扩展的远程仓库适配。
10. 支持分类、标签、搜索和收藏。
11. 建立可复现性和兼容性治理。
12. 建立 Preset 生命周期及审计机制。

### 1.3 非目标

本规范不负责：

- Preset Schema 的具体字段定义，见 GAQ-07-02。
- Plugin 可执行代码的分发。
- Marketplace 支付、授权和商业结算。
- 云端账号体系。
- 完整的素材编辑系统。
- Scene Model 的内部定义。
- 自动生成未经用户确认的远程依赖。

---

## 2. 核心概念

### 2.1 Preset

Preset 是声明式创作配置，用于定义一组可复用的生成参数、语义配置、依赖声明和资源引用。

Preset 本身不应包含任意可执行代码。

### 2.2 Preset Definition

Preset Definition 是 Preset 的逻辑定义。

### 2.3 Preset Package

Preset Package 是用于导入、导出和分发的标准化文件包。

### 2.4 Preset Repository

Preset Repository 是 Preset 的存储、索引、版本和查询管理单元。

### 2.5 Preset Instance

Preset Instance 是 Preset 应用到具体 Scene 后形成的配置实例。

Preset Instance 不等同于 Preset Definition。

### 2.6 Preset Revision

Preset Revision 是 Preset Definition 的一个不可变版本。

### 2.7 Preset Resource

Preset Resource 是 Preset 所引用的外部资源，例如：

- 图片。
- 纹理。
- 字体引用。
- 调色板。
- 纹理描述。
- 其他静态素材。

### 2.8 Preset Dependency

Preset Dependency 描述 Preset 对以下对象的依赖：

- Engine Version。
- Extension。
- Capability。
- Contract Version。
- Resource。

---

## 3. 总体架构

### 3.1 子系统组成

| 模块 | 职责 |
|---|---|
| Preset Repository | Preset 持久化与查询 |
| Preset Catalog | 分类、标签和元数据索引 |
| Preset Metadata Manager | 元数据管理 |
| Preset Package Manager | 打包与解包 |
| Preset Importer | 导入流程 |
| Preset Exporter | 导出流程 |
| Preset Validator | Schema 和内容验证 |
| Preset Migration Engine | 版本迁移 |
| Preset Dependency Resolver | 扩展与资源依赖解析 |
| Preset Resource Manager | 资源管理 |
| Preset Integrity Verifier | 完整性验证 |
| Preset Search Index | 搜索索引 |
| Preset Application Service | 将 Preset 应用到 Scene |
| Preset Diagnostics | 诊断与审计 |

### 3.2 架构关系

```mermaid
flowchart TD
    A[Preset Package] --> B[Importer]
    B --> C[Integrity Verifier]
    C --> D[Schema Validator]
    D --> E[Migration Engine]
    E --> F[Dependency Resolver]
    F --> G[Resource Manager]
    G --> H[Repository]
    H --> I[Catalog and Search Index]
    H --> J[Preset Query API]
    J --> K[Preset Application Service]
    K --> L[Scene Builder / Runtime]
    M[Repository] --> N[Exporter]
    N --> O[Package Manager]
    O --> P[Preset Package]
```

### 3.3 职责边界

Preset Repository 管理 Preset 定义和版本。

Preset Application Service 负责将 Preset 应用到 Scene。

Runtime 负责执行 Semantic Pipeline。

Renderer 负责将生成结果输出。

Preset Repository 不应直接操作 Renderer 或 GPU 资源。

---

## 4. Preset Definition 模型

### 4.1 标准结构

```ts
interface PresetDefinition {
  presetId: string;

  version: string;

  schemaVersion: string;

  metadata: PresetMetadata;

  compatibility: PresetCompatibility;

  dependencies: PresetDependency[];

  resources: PresetResourceReference[];

  configuration: PresetConfiguration;

  integrity?: PresetIntegrity;
}
```

### 4.2 Preset Metadata

```ts
interface PresetMetadata {
  name: string;

  description?: string;

  author?: string;

  license?: string;

  category?: string;

  tags?: string[];

  thumbnail?: string;

  createdAt?: string;

  updatedAt?: string;

  locale?: string;
}
```

### 4.3 Preset Compatibility

```ts
interface PresetCompatibility {
  engineVersionRange: string;

  requiredApiVersion?: string;

  requiredCapabilities?: string[];

  rendererRequirements?: string[];

  minimumSchemaVersion?: string;
}
```

Renderer Requirements 表示运行条件或质量要求，不应将 Preset 与某个具体 Renderer 实现永久绑定，除非该 Preset 明确要求特定后端能力。

### 4.4 Preset Configuration

Configuration 应引用 GAQ-07-02 定义的 Preset Schema。

必须区分：

- Preset Metadata。
- Preset Configuration。
- Runtime Configuration。
- Scene State。

Preset 不得直接包含任意 Runtime 内部状态。

### 4.5 不可执行约束

Preset 只允许声明式数据。

禁止在 Preset Definition 中直接包含：

- JavaScript 函数。
- 动态模块入口。
- 任意脚本。
- `eval` 表达式。
- 任意代码片段。
- 未经验证的 Shader 执行逻辑。

如果 Preset 需要扩展算法，必须通过 Capability ID 引用已注册 Extension。

---

## 5. Preset Repository

### 5.1 仓库职责

Repository 负责：

- 创建 Preset。
- 保存 Preset Revision。
- 查询 Preset。
- 列出 Preset。
- 删除或归档 Preset。
- 管理分类和标签。
- 管理收藏。
- 查询依赖。
- 管理导入来源。
- 提供只读 Snapshot。

### 5.2 仓库类型

| 类型 | 说明 |
|---|---|
| Built-in Repository | 引擎内置 Preset |
| Application Repository | 应用自带 Preset |
| User Repository | 用户个人 Preset |
| Workspace Repository | 项目或工作区 Preset |
| Remote Repository | 远程 Preset 仓库 |

V1.0 必须实现 Built-in、Application、User 和 Workspace 的逻辑边界。

Remote Repository 通过适配接口预留，不要求 V1.0 实现远程 Marketplace。

### 5.3 Repository Interface

```ts
interface PresetRepository {
  create(
    definition: PresetDefinition
  ): Promise<PresetRecord>;

  update(
    presetId: string,
    definition: PresetDefinition
  ): Promise<PresetRecord>;

  get(
    presetId: string,
    version?: string
  ): Promise<PresetRecord | undefined>;

  list(
    query: PresetQuery
  ): Promise<PresetQueryResult>;

  archive(
    presetId: string
  ): Promise<void>;

  restore(
    presetId: string
  ): Promise<void>;

  delete(
    presetId: string
  ): Promise<void>;

  createSnapshot(): Promise<PresetRepositorySnapshot>;
}
```

### 5.4 Repository Record

```ts
interface PresetRecord {
  presetId: string;

  version: string;

  definition: PresetDefinition;

  source: PresetSource;

  status: PresetStatus;

  createdAt: number;

  updatedAt: number;

  contentHash: string;

  repositoryRevision: number;
}
```

### 5.5 Preset Status

```ts
type PresetStatus =
  | "draft"
  | "published"
  | "archived"
  | "disabled"
  | "invalid";
```

### 5.6 删除策略

删除必须考虑：

- Preset Revision 是否被引用。
- 是否为 Built-in Preset。
- 是否被 Workspace 引用。
- 是否存在外部资源依赖。
- 是否存在正在进行的应用事务。

Built-in Preset 默认不允许物理删除。

User Preset 默认先归档，再由明确的清理操作执行物理删除。

### 5.7 Revision

Preset Definition 一经发布，应视为不可变。

更新已发布 Preset 必须产生新版本。

Draft 可以在未发布阶段编辑，但不能覆盖已有 Published Revision。

---

## 6. Preset Catalog 与搜索

### 6.1 Catalog 职责

Catalog 提供 Preset 的分类和发现能力。

### 6.2 分类模型

支持：

- Geometry。
- Pattern。
- Layout。
- Motion。
- Color。
- Material。
- Composition。
- Texture。
- Generative Art。
- Custom Category。

分类可以采用多标签，而不是强制单一分类。

### 6.3 标签

标签用于描述：

- 视觉风格。
- 形态特征。
- 色彩倾向。
- 构图类型。
- 适用场景。
- 技术能力要求。

标签不得替代正式 Capability 声明。

### 6.4 搜索条件

```ts
interface PresetQuery {
  keyword?: string;

  categories?: string[];

  tags?: string[];

  authors?: string[];

  versions?: string[];

  requiredCapabilities?: string[];

  compatibility?: string;

  status?: PresetStatus[];

  sortBy?:
    | "name"
    | "updatedAt"
    | "createdAt"
    | "relevance";

  page?: number;

  pageSize?: number;
}
```

### 6.5 搜索原则

- 搜索结果必须可分页。
- 默认排序必须稳定。
- 失效索引不得导致错误数据被展示为可用。
- 搜索结果必须能够追溯到实际 Repository Record。
- 搜索结果不得绕过权限检查。

### 6.6 缩略图

缩略图是展示资源，不是 Preset 内容的权威来源。

缩略图缺失不应导致 Preset Definition 无法读取。

---

## 7. Preset Package 格式

### 7.1 文件格式

V1.0 采用 ZIP 容器作为标准 Preset Package。

建议扩展名：

`.gapreset`

### 7.2 包结构

```text
example.gapreset
|
+-- manifest.json
+-- preset.json
+-- resources/
|   +-- images/
|   +-- textures/
|   +-- palettes/
|   +-- fonts/
+-- previews/
|   +-- thumbnail.png
|   +-- preview.png
+-- integrity/
    +-- checksums.json
```

### 7.3 manifest.json

Manifest 描述包级元数据。

```ts
interface PresetPackageManifest {
  packageFormatVersion: string;

  packageId: string;

  presetId: string;

  presetVersion: string;

  schemaVersion: string;

  engineVersionRange: string;

  files: PackageFileEntry[];

  dependencies: PresetDependency[];
}
```

### 7.4 文件条目

```ts
interface PackageFileEntry {
  path: string;

  mediaType: string;

  size: number;

  checksum: string;

  required: boolean;
}
```

### 7.5 文件路径规范

- 使用相对路径。
- 统一使用 `/` 分隔符。
- 禁止绝对路径。
- 禁止 `..` 路径穿越。
- 禁止符号链接逃逸。
- 禁止重复路径。
- 禁止大小写归一化后产生路径冲突。

### 7.6 包大小限制

导入和导出必须支持：

- 单文件大小限制。
- 总包大小限制。
- 文件数量限制。
- 解压后总大小限制。
- 最大压缩比限制。
- 最大目录深度限制。

具体数值由宿主配置，不在本规范中设定跨平台统一常数。

### 7.7 包完整性

Manifest 中的文件清单必须与实际包内容一致。

所有文件必须经过完整性校验。

### 7.8 确定性打包

在相同 Preset Definition 和资源输入下，Exporter 应尽可能生成确定性 Package。

应规范：

- 文件路径排序。
- JSON 序列化。
- 时间戳处理。
- 文件元数据。
- 校验和算法。
- 压缩参数。

如果压缩工具或算法不能保证二进制完全一致，应至少保证内容清单和语义内容可复现。

---

## 8. Preset 导入流程

### 8.1 导入阶段

```text
Package Input
      |
      v
File Type Validation
      |
      v
Archive Safety Check
      |
      v
Manifest Parsing
      |
      v
Integrity Verification
      |
      v
Schema Validation
      |
      v
Version Compatibility
      |
      v
Schema Migration
      |
      v
Dependency Resolution
      |
      v
Resource Validation
      |
      v
Repository Transaction
      |
      v
Import Result
```

### 8.2 Import Request

```ts
interface PresetImportRequest {
  source: PresetImportSource;

  conflictPolicy:
    | "reject"
    | "skip"
    | "create-new"
    | "replace-draft";

  dependencyPolicy:
    | "strict"
    | "allow-missing-optional";

  resourcePolicy:
    | "embed"
    | "reference"
    | "reject-external";
}
```

### 8.3 安全检查

必须检查：

- 文件格式。
- ZIP 结构。
- 路径穿越。
- 解压炸弹。
- 文件大小。
- 文件数量。
- Manifest 完整性。
- 内容哈希。
- JSON 深度。
- 字符串长度。
- 嵌套对象数量。
- 未知字段。
- 资源类型。
- 外部 URI。

### 8.4 导入事务

导入必须是事务性的。

失败时：

- 不得留下半完成 Repository Record。
- 不得留下孤立资源。
- 不得覆盖已有 Preset。
- 必须回滚临时文件和临时索引。
- 必须保留诊断结果。

### 8.5 导入冲突

如果 Preset ID 已存在：

- Reject：拒绝导入。
- Skip：跳过。
- Create New：生成新的 Preset ID。
- Replace Draft：只替换允许覆盖的 Draft。

默认策略为 Reject。

不得默认覆盖已发布 Preset。

### 8.6 导入结果

```ts
interface PresetImportResult {
  status:
    | "imported"
    | "skipped"
    | "rejected"
    | "failed";

  presetId?: string;

  version?: string;

  warnings: readonly string[];

  errors: readonly PresetImportError[];
}
```

---

## 9. Preset 导出流程

### 9.1 导出目标

导出必须能够生成独立、完整且可验证的 Preset Package。

### 9.2 Export Request

```ts
interface PresetExportRequest {
  presetId: string;

  version?: string;

  includeResources: boolean;

  includePreview: boolean;

  dependencyMode:
    | "metadata-only"
    | "include-lock";

  formatVersion: string;
}
```

### 9.3 导出阶段

```text
Select Preset Revision
        |
        v
Validate Preset
        |
        v
Resolve Dependencies
        |
        v
Resolve Resources
        |
        v
Build Manifest
        |
        v
Generate Checksums
        |
        v
Package Files
        |
        v
Validate Package
        |
        v
Export Result
```

### 9.4 导出资源策略

支持：

- Embed：将资源嵌入包。
- Reference：只保存受控资源引用。
- Exclude：不导出可选资源。

默认推荐：

- 必需资源使用 Embed。
- 可选资源可以使用 Exclude。
- 外部资源引用必须明确声明。

### 9.5 依赖锁定

如果选择 `include-lock`，必须记录：

- Extension ID。
- Provider ID。
- Extension Version。
- Contract Version。
- Engine Version。
- Integrity Metadata。

依赖锁定用于复现和兼容性判断，不代表自动下载或执行依赖。

### 9.6 导出完整性

导出前必须检查所有必需资源和依赖信息。

缺少必需资源时默认拒绝导出完整包。

---

## 10. Preset Dependency 管理

### 10.1 依赖类型

```ts
type PresetDependencyKind =
  | "extension"
  | "capability"
  | "engine"
  | "resource"
  | "preset";
```

### 10.2 依赖模型

```ts
interface PresetDependency {
  dependencyId: string;

  dependencyKind: PresetDependencyKind;

  versionRange?: string;

  required: boolean;

  integrityHash?: string;

  resourcePath?: string;

  reason?: string;
}
```

### 10.3 Extension Dependency

Preset 可以声明需要的 Extension 或 Capability。

解析必须复用 GAQ-07-06 的 Dependency Resolver。

不得另建一套不兼容的 Extension 版本解析规则。

### 10.4 缺失依赖

缺失必需依赖时：

- 可以导入为待处理状态。
- 不得直接应用为完全可用状态。
- 必须在应用前完成依赖解析。

缺失可选依赖时可以允许应用，但必须产生警告或执行声明式回退。

### 10.5 Preset 依赖

Preset 对其他 Preset 的引用必须显式声明。

默认不允许循环依赖。

如果一个 Preset 组合多个子 Preset，必须明确组合顺序和覆盖策略。

---

## 11. Preset Resource 管理

### 11.1 资源类型

- Image。
- Texture。
- Palette。
- Font Reference。
- Vector Asset。
- Binary Asset。
- Preview Image。

### 11.2 资源模型

```ts
interface PresetResourceReference {
  resourceId: string;

  path?: string;

  uri?: string;

  mediaType: string;

  size?: number;

  checksum?: string;

  required: boolean;

  embedded: boolean;
}
```

### 11.3 资源存储

资源可以采用：

- Package Embedded。
- Repository Managed。
- Application Managed。
- External Reference。

### 11.4 资源身份

资源身份不能只依赖文件名。

应优先使用稳定 Resource ID 和内容哈希。

### 11.5 外部资源

外部资源必须遵循 GAQ-07-05 的安全策略。

必须验证：

- URI Scheme。
- 域名范围。
- 文件大小。
- 媒体类型。
- 内容完整性。
- 资源许可。

### 11.6 资源生命周期

Preset 被归档或删除时，不得直接删除仍被其他 Preset 或 Scene 引用的共享资源。

应采用引用追踪和安全回收机制。

---

## 12. Preset 应用模型

### 12.1 应用边界

Preset 应用由 Preset Application Service 执行。

Repository 不直接修改 Scene。

### 12.2 应用流程

```text
Preset Definition
      |
      v
Validate Schema
      |
      v
Resolve Dependencies
      |
      v
Resolve Resources
      |
      v
Build Preset Application Plan
      |
      v
Validate Scene Compatibility
      |
      v
Create Scene Transaction
      |
      v
Apply Configuration
      |
      v
Commit / Rollback
      |
      v
Runtime Pipeline
```

### 12.3 应用模式

```ts
type PresetApplyMode =
  | "replace"
  | "merge"
  | "create-scene";
```

- Replace：替换目标范围内的 Preset 管理配置。
- Merge：按照明确的字段合并策略更新配置。
- Create Scene：创建新的 Scene 并应用 Preset。

### 12.4 合并策略

Merge 必须明确：

- 字段覆盖。
- 数组替换或合并。
- 缺失字段处理。
- 默认值处理。
- 用户修改保护。
- 只读字段保护。

不得使用隐式深度合并作为通用默认策略。

### 12.5 用户修改保护

Preset 再次应用时，不得默认覆盖所有用户修改。

建议提供：

- Replace Managed Fields。
- Preserve User Overrides。
- Explicit Conflict Resolution。

### 12.6 事务

应用过程必须基于 Scene Transaction。

失败时必须回滚，不得留下部分更新的 Scene。

### 12.7 应用结果

必须记录：

- Preset ID。
- Preset Version。
- Target Scene ID。
- Application Mode。
- Applied Configuration Revision。
- Dependency Resolution。
- Resource Resolution。
- Warnings。
- Errors。

---

## 13. 版本管理与迁移

### 13.1 版本区分

必须区分：

- Preset Version。
- Preset Schema Version。
- Package Format Version。
- Engine Version。
- Extension Contract Version。

### 13.2 版本迁移

迁移必须使用 GAQ-07-02 定义的 Schema Migration Engine。

### 13.3 迁移原则

- 迁移必须显式。
- 迁移必须可追踪。
- 迁移不得静默丢弃未知关键字段。
- 迁移失败必须保留原始包。
- 迁移前后必须进行 Schema Validation。
- 迁移不应直接修改已存储的原始 Revision。

### 13.4 迁移记录

```ts
interface PresetMigrationRecord {
  presetId: string;

  sourceVersion: string;

  targetVersion: string;

  sourceSchemaVersion: string;

  targetSchemaVersion: string;

  migrationPath: readonly string[];

  status:
    | "completed"
    | "failed"
    | "skipped";

  migratedAt: number;
}
```

### 13.5 兼容性状态

```ts
type PresetCompatibilityStatus =
  | "compatible"
  | "compatible-with-warnings"
  | "migration-required"
  | "missing-dependencies"
  | "unsupported"
  | "invalid";
```

---

## 14. 完整性、来源与许可治理

### 14.1 内容哈希

Preset Package 必须具备完整性校验信息。

推荐 SHA-256 或更强的哈希算法。

### 14.2 来源记录

```ts
interface PresetSource {
  sourceType:
    | "builtin"
    | "application"
    | "user"
    | "workspace"
    | "remote";

  sourceId?: string;

  importedAt?: number;

  originalPackageHash?: string;

  publisher?: string;
}
```

### 14.3 签名

可以支持 Package Signature。

签名用于验证发布来源和包完整性，不等同于内容安全认证。

### 14.4 许可

Preset 可以声明：

- License ID。
- License URL。
- Attribution。
- Redistribution Policy。
- Asset License Metadata。

导出时必须保留必要的许可和署名信息。

### 14.5 许可冲突

当 Preset 包含多个资源时，应分别记录资源许可。

不得假定整个 Preset Package 自动继承某一个资源的许可。

---

## 15. Repository 持久化与数据一致性

### 15.1 存储边界

Preset Repository 可以采用：

- 文件系统。
- IndexedDB。
- SQLite。
- 宿主应用提供的 Repository Adapter。

核心领域模型不得直接依赖具体存储引擎。

### 15.2 存储模型

建议逻辑实体：

- Preset。
- Preset Revision。
- Preset Metadata。
- Preset Dependency。
- Preset Resource。
- Preset Category。
- Preset Tag。
- Preset Source。
- Preset Import Record。
- Preset Migration Record。
- Preset Application Record。

### 15.3 一致性

以下操作必须保证原子性：

- Preset 创建。
- Revision 发布。
- Preset 导入。
- Preset 删除。
- 资源关联。
- 索引更新。

### 15.4 索引恢复

如果 Repository 主数据与搜索索引不一致：

- 主数据为权威来源。
- 搜索索引必须可以重建。
- 不得以搜索索引作为唯一数据存储。

### 15.5 并发更新

Preset Revision 更新必须支持乐观并发控制。

如果基于旧 Revision 更新，必须返回冲突，而不是静默覆盖。

---

## 16. 远程仓库扩展边界

### 16.1 Remote Repository

V1.0 只定义接口边界。

```ts
interface RemotePresetRepository {
  search(
    query: PresetQuery
  ): Promise<PresetQueryResult>;

  fetchPackage(
    presetId: string,
    version: string
  ): Promise<PresetPackageReference>;

  publish?(
    packageReference: PresetPackageReference
  ): Promise<PublishResult>;
}
```

### 16.2 远程访问约束

远程仓库必须遵循：

- Host 网络访问策略。
- HTTPS 要求。
- 域名授权。
- 包完整性验证。
- 资源大小限制。
- 用户授权。
- 失败重试和速率限制。

### 16.3 下载与执行分离

下载 Preset 不代表允许自动加载相关 Plugin。

Preset 依赖缺失时，只能展示依赖信息和解析结果，不得未经授权自动执行第三方代码。

### 16.4 Marketplace 边界

Marketplace 未来可以建立在 Remote Repository 之上，但不属于 Repository 核心领域模型。

---

## 17. 可观测性与审计

### 17.1 指标

建议采集：

- `preset.repository.count`
- `preset.revision.count`
- `preset.import.duration`
- `preset.import.failure.count`
- `preset.export.duration`
- `preset.export.failure.count`
- `preset.validation.failure.count`
- `preset.migration.count`
- `preset.dependency.missing.count`
- `preset.resource.resolve.failure.count`
- `preset.application.duration`
- `preset.application.failure.count`
- `preset.package.size.bytes`

### 17.2 审计事件

- Preset Created。
- Preset Updated。
- Preset Published。
- Preset Archived。
- Preset Deleted。
- Preset Imported。
- Preset Exported。
- Preset Migrated。
- Preset Applied。
- Preset Dependency Rejected。
- Preset Integrity Failed。

### 17.3 审计记录

必须记录：

- Preset ID。
- Version。
- Source。
- Operation。
- Actor。
- Timestamp。
- Repository Revision。
- Result。
- Failure Reason。

---

## 18. 错误模型

错误码采用 `GAQ-PRE` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-PRE-001 | Preset Definition 无效 |
| GAQ-PRE-002 | Preset ID 无效 |
| GAQ-PRE-003 | Preset Version 无效 |
| GAQ-PRE-004 | Schema Version 不兼容 |
| GAQ-PRE-005 | Engine Version 不兼容 |
| GAQ-PRE-006 | Preset 不存在 |
| GAQ-PRE-007 | Preset Revision 冲突 |
| GAQ-PRE-008 | Preset 状态不允许操作 |
| GAQ-PRE-009 | Package 格式无效 |
| GAQ-PRE-010 | Package Manifest 无效 |
| GAQ-PRE-011 | Package 路径非法 |
| GAQ-PRE-012 | Package 文件缺失 |
| GAQ-PRE-013 | Package 完整性验证失败 |
| GAQ-PRE-014 | Package 解压限制超限 |
| GAQ-PRE-015 | Preset 导入冲突 |
| GAQ-PRE-016 | Preset 导出失败 |
| GAQ-PRE-017 | 必需依赖缺失 |
| GAQ-PRE-018 | 依赖版本不兼容 |
| GAQ-PRE-019 | 资源缺失 |
| GAQ-PRE-020 | 外部资源访问被拒绝 |
| GAQ-PRE-021 | 资源完整性验证失败 |
| GAQ-PRE-022 | Preset 迁移失败 |
| GAQ-PRE-023 | Preset 应用失败 |
| GAQ-PRE-024 | Scene Transaction 失败 |
| GAQ-PRE-025 | Preset 许可信息缺失 |
| GAQ-PRE-026 | Preset Repository 事务失败 |
| GAQ-PRE-027 | Repository Snapshot 失效 |
| GAQ-PRE-028 | 搜索索引不一致 |

---

## 19. 测试与验收标准

### 19.1 测试分层

- Preset Definition Unit Test。
- Repository Contract Test。
- Repository Transaction Test。
- Catalog Search Test。
- Package Format Test。
- Import Security Test。
- Export Determinism Test。
- Schema Migration Test。
- Dependency Resolution Test。
- Resource Integrity Test。
- Scene Application Integration Test。
- Repository Recovery Test。
- Cross-platform Compatibility Test。

### 19.2 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| PRE-001 | Preset Definition 模型完整 | P0 |
| PRE-002 | Preset 不包含任意可执行代码 | P0 |
| PRE-003 | Preset ID 稳定 | P0 |
| PRE-004 | Preset Revision 不可变 | P0 |
| PRE-005 | 支持多种 Repository 类型 | P1 |
| PRE-006 | Repository API 完整 | P0 |
| PRE-007 | Repository Transaction 正确 | P0 |
| PRE-008 | Repository Revision 正确 | P0 |
| PRE-009 | Catalog 分类与标签有效 | P1 |
| PRE-010 | 搜索支持分页和稳定排序 | P1 |
| PRE-011 | Package 格式可验证 | P0 |
| PRE-012 | ZIP 路径穿越防护有效 | P0 |
| PRE-013 | 解压大小限制有效 | P0 |
| PRE-014 | Package 内容哈希验证有效 | P0 |
| PRE-015 | Import 具有事务性 | P0 |
| PRE-016 | 导入冲突策略正确 | P0 |
| PRE-017 | 默认不覆盖 Published Preset | P0 |
| PRE-018 | Export 包含完整 Manifest | P0 |
| PRE-019 | Export 能验证必需资源 | P0 |
| PRE-020 | Export 依赖锁定信息完整 | P1 |
| PRE-021 | Extension Dependency 复用统一 Resolver | P0 |
| PRE-022 | Required Dependency 缺失时阻止应用 | P0 |
| PRE-023 | Optional Dependency 能够降级 | P1 |
| PRE-024 | 外部资源经过安全验证 | P0 |
| PRE-025 | 共享资源删除保护有效 | P0 |
| PRE-026 | Preset Apply 支持事务 | P0 |
| PRE-027 | Merge 策略明确 | P0 |
| PRE-028 | 用户修改保护策略有效 | P1 |
| PRE-029 | Schema Migration 可追踪 | P0 |
| PRE-030 | 迁移失败保留原始 Revision | P0 |
| PRE-031 | 来源和许可信息可追踪 | P0 |
| PRE-032 | Repository 索引可以重建 | P0 |
| PRE-033 | 并发更新冲突能够检测 | P0 |
| PRE-034 | 远程下载与 Plugin 执行分离 | P0 |
| PRE-035 | 导入、导出和应用操作均可审计 | P1 |
| PRE-036 | 相同输入可产生语义一致的导出内容 | P1 |
| PRE-037 | 不同平台导入兼容性得到验证 | P1 |

---

## 20. 分阶段实施计划

### Phase 1：Preset Repository Core

实现：

- Preset Definition。
- Preset Record。
- Preset Revision。
- Repository API。
- Repository Snapshot。
- Repository Transaction。

验收：

- 创建、查询、更新、归档。
- Revision 不可变。
- 乐观并发控制。
- 数据一致性。

### Phase 2：Preset Catalog

实现：

- 分类。
- 标签。
- 搜索。
- 分页。
- 收藏。
- 来源信息。

验收：

- 搜索结果稳定。
- 索引可重建。
- 元数据查询正确。

### Phase 3：Preset Package

实现：

- Manifest。
- ZIP Package。
- Package Exporter。
- Package Importer。
- Integrity Verifier。

验收：

- 标准包结构。
- 安全解压。
- 完整性验证。
- 确定性导出。

### Phase 4：Dependency 与 Resource

实现：

- Preset Dependency Resolver。
- Extension Resolver Adapter。
- Resource Manager Adapter。
- Dependency Lock。
- Missing Dependency Diagnostics。

验收：

- 依赖解析。
- 资源校验。
- 缺失依赖报告。
- 版本兼容性。

### Phase 5：Preset Application 与 Migration

实现：

- Preset Application Service。
- Apply Plan。
- Scene Transaction Adapter。
- Schema Migration。
- Application Audit。

验收：

- Replace/Merge/Create Scene。
- 用户修改保护。
- 迁移和回滚。
- 应用结果追踪。

### Phase 6：远程仓库扩展

实现：

- Remote Repository Adapter。
- Remote Search。
- Package Fetch。
- Integrity Verification。
- Publisher Metadata。

验收：

- 远程访问策略。
- 下载安全。
- 依赖审查。
- 下载与执行分离。

---

## 21. 禁止事项

1. 禁止在 Preset 中直接执行任意 JavaScript。
2. 禁止将 Preset Definition 与 Scene Runtime State 混合。
3. 禁止将 Repository Record 与 Preset Instance 混合。
4. 禁止覆盖已发布 Preset Revision。
5. 禁止导入时默认覆盖现有数据。
6. 禁止信任 ZIP 内的任意文件路径。
7. 禁止忽略解压大小和文件数量限制。
8. 禁止将文件扩展名作为唯一 MIME 判断依据。
9. 禁止将下载 Preset 等同于安装或执行 Plugin。
10. 禁止在缺少必需依赖时将 Preset 标记为完全可用。
11. 禁止绕过 Scene Transaction 应用 Preset。
12. 禁止隐式深度合并用户配置。
13. 禁止静默丢弃迁移过程中的关键字段。
14. 禁止在删除 Preset 时无条件删除共享资源。
15. 禁止将搜索索引作为 Repository 唯一权威数据。
16. 禁止将内容哈希验证解释为代码安全证明。
17. 禁止未经许可检查直接分发第三方资源。

---

## 22. 架构决策记录（ADR）

### ADR-PRE-001：Preset 采用声明式数据模型

**决策：** Preset 只保存声明式配置，不保存任意可执行代码。

**原因：**

- 提升安全性。
- 支持跨平台。
- 支持版本迁移。
- 支持可复现导入导出。

### ADR-PRE-002：Preset Repository 与 Runtime 分离

**决策：** Repository 只管理定义和版本，不直接操作 Runtime。

**原因：**

- 降低模块耦合。
- 保持持久化模型稳定。
- 支持不同运行环境。

### ADR-PRE-003：采用不可变 Revision

**决策：** 已发布 Preset Revision 不可原地修改。

**原因：**

- 支持版本追踪。
- 支持回滚。
- 支持内容完整性验证。

### ADR-PRE-004：采用 ZIP Package

**决策：** V1.0 采用 ZIP 作为标准分发容器，扩展名为 `.gapreset`。

**原因：**

- 资源打包成熟。
- 易于跨平台。
- 便于完整性校验。

### ADR-PRE-005：导入采用事务模型

**决策：** Preset 导入必须原子化。

**原因：**

- 避免部分写入。
- 避免孤立资源。
- 保护现有数据。

### ADR-PRE-006：复用 Extension Dependency Resolver

**决策：** Preset 不独立实现一套 Plugin 依赖解析算法。

**原因：**

- 保证版本语义一致。
- 降低重复实现。
- 统一诊断模型。

### ADR-PRE-007：Preset Application 采用 Scene Transaction

**决策：** Preset 应用通过 Scene Transaction 提交。

**原因：**

- 保证场景更新原子性。
- 支持失败回滚。
- 保护用户修改。

### ADR-PRE-008：远程仓库与 Marketplace 分离

**决策：** Remote Repository 是存储和分发接口，Marketplace 是未来上层产品能力。

**原因：**

- 避免过早引入商业系统复杂度。
- 保持核心扩展体系独立。

---

## 23. 冻结建议

| 决策项 | 建议 |
|---|---|
| Preset 本体 | 声明式 Definition |
| Preset Revision | 不可变 |
| Repository | Adapter-based |
| Repository 类型 | Built-in、Application、User、Workspace |
| Package 格式 | ZIP |
| Package 扩展名 | `.gapreset` |
| Manifest | 必需 |
| 完整性 | SHA-256 或更强 |
| Import | Transactional |
| Default Conflict Policy | Reject |
| Export | Deterministic |
| Dependency Resolver | 复用 GAQ-07-06 |
| Resource Management | 统一 Resource Manager |
| Apply | Scene Transaction |
| Apply Mode | Replace、Merge、Create Scene |
| Migration | 复用 GAQ-07-02 |
| Remote Repository | 预留 Adapter |
| Marketplace | 不纳入核心引擎 |

本规范状态为 Proposed。进入实现前应确认包格式版本策略、资源 URI 规则、Preset Merge 语义和跨平台持久化适配方案。

---

## 24. GAQ-07 系列完成情况

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-07-01 | Preset、Plugin 与 Extension 总体架构规范 | 已生成 |
| GAQ-07-02 | Preset Schema、参数模型与版本迁移规范 | 已生成 |
| GAQ-07-03 | Plugin API、Extension Contract 与开发规范 | 已生成 |
| GAQ-07-04 | Plugin 生命周期、加载与卸载治理规范 | 已生成 |
| GAQ-07-05 | Plugin 安全、权限与隔离模型规范 | 已生成 |
| GAQ-07-06 | Extension Registry、发现与依赖解析规范 | 已生成 |
| GAQ-07-07 | Preset Repository、导入导出与分发治理规范 | 本篇完成 |

**GAQ-07 系列至此完成，共 7 篇规范。**

下一系列进入：

**GAQ-08：框架适配与公共 API**

建议首篇：

**GAQ-08-01：Framework Adapter 总体架构与公共 API 治理规范**

重点建立核心引擎与 React、Vue、Web Component 之间的适配边界，统一实例生命周期、状态同步、事件订阅、资源清理、SSR 兼容性和框架无关 API。

---

**文档结束**