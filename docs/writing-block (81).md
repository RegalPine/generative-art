# GAQ-10-09：版本管理、变更日志与发布流程规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-09 |
| 文档名称 | 版本管理、变更日志与发布流程规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | 官方 Package、版本管理、变更分类、变更日志、Release 流程 |
| 上游规范 | GAQ-10-01 至 GAQ-10-08 |
| 下游规范 | GAQ-10-10 |

---

## 1. 目的

本规范定义 Generative Geometric Art Engine 的版本治理、变更分类、兼容性判断、变更日志生成和正式发布流程。

版本管理不仅是修改 `package.json` 中的版本号，而是产品公共契约、依赖关系、用户升级路径和发布质量的统一治理机制。

本规范解决以下问题：

1. 多个官方 Package 如何保持版本关系。
2. 哪些变更属于 Patch、Minor 或 Major。
3. 如何判断 TypeScript API 和运行时行为的兼容性。
4. 如何处理实验性 API、废弃 API 和内部 API。
5. 如何生成准确、可追溯的变更日志。
6. 如何管理预发布版本和正式版本。
7. 如何协调多个 Package 的发布顺序。
8. 如何处理版本回退、紧急修复和发布失败。
9. 如何将规范、代码、测试、变更日志和 Release Artifact 关联起来。

## 2. 版本治理原则

### 2.1 Semantic Versioning

官方 Package 默认采用 Semantic Versioning 2.0.0。

版本格式：

```text
MAJOR.MINOR.PATCH[-PRERELEASE][+BUILD]
```

例如：

```text
1.0.0
1.1.0
1.1.1
2.0.0
2.0.0-beta.1
2.0.0-rc.1
```

### 2.2 Contract-based Versioning

版本变化必须基于公共契约变化，而不是简单根据代码提交数量或修改规模决定。

### 2.3 Explicit Compatibility

兼容性判断必须考虑：

- Runtime API。
- TypeScript API。
- 类型声明。
- 事件和错误契约。
- 配置结构。
- 序列化格式。
- 生命周期。
- 资源所有权。
- Renderer Contract。
- Worker Protocol。
- Plugin Contract。
- Framework Adapter Contract。

### 2.4 Traceable Changes

每个正式版本必须能够追溯到：

- Git Commit。
- Pull Request。
- 变更记录。
- 测试证据。
- 版本决策。
- 发布产物。

### 2.5 No Silent Breaking Changes

不得通过 Patch 或 Minor 版本引入未经声明的破坏性变更。

## 3. Package 版本治理模型

### 3.1 官方 Package

| Package | 职责 |
|---|---|
| `@regalpine/generative-art` | Core Engine |
| `@regalpine/generative-art-react` | React Adapter |
| `@regalpine/generative-art-vue` | Vue Adapter |
| `@regalpine/generative-art-elements` | Web Component Adapter |

每个 Package 都必须具有独立的版本声明、发布记录和兼容性信息。

### 3.2 版本策略

V1.0 建议采用统一版本节奏、Package 独立发布的治理方式。

即：

- 官方 Package 使用同一产品版本基线。
- 只有发生实际变化且满足发布条件的 Package 才发布新版本。
- Package 之间通过明确的依赖版本范围建立兼容关系。
- 不要求每次 Core 发布都强制重新发布所有 Adapter。
- 所有 Package 的兼容性必须经过验证。

例如：

```text
@regalpine/generative-art             1.2.0
@regalpine/generative-art-react       1.2.0
@regalpine/generative-art-vue         1.1.0
@regalpine/generative-art-elements    1.2.0
```

上述示例仅用于说明版本独立性，不代表已经存在这些正式版本。

### 3.3 版本一致性

允许 Package 版本不同，但必须明确：

- Package 自身版本。
- Core 兼容范围。
- Peer Dependency 范围。
- Extension Contract 版本。
- Worker Protocol 版本。
- Preset Schema 版本。

不得把所有版本概念混为一体。

## 4. Semantic Versioning 规则

### 4.1 MAJOR

MAJOR 用于不兼容的公共契约变更。

典型情况：

- 删除稳定公共 API。
- 修改公共方法参数或返回类型，导致现有调用方无法兼容。
- 修改公共类型结构，造成实质性调用兼容问题。
- 修改配置默认值，导致既有程序行为不兼容。
- 修改事件名称或 Payload 契约。
- 修改资源所有权语义。
- 修改生命周期状态转换契约。
- 修改序列化格式且不再兼容旧格式。
- 修改 Plugin 或 Renderer Contract。
- 删除已经承诺支持的运行环境。

### 4.2 MINOR

MINOR 用于向后兼容的功能扩展。

典型情况：

- 增加稳定公共 API。
- 增加新的 Geometry 类型。
- 增加新的 Pattern 算法。
- 增加新的 Layout 能力。
- 增加新的 Renderer Capability。
- 增加新的 Plugin Extension Point。
- 增加新的 Adapter 功能。
- 增加新的配置可选项。
- 增加新的诊断能力。

新增能力不得破坏现有用户代码的正常运行。

特别注意：新增 TypeScript 联合类型成员可能破坏使用穷尽性 `switch` 的调用方。此类变化不能仅因代码表面上是“新增功能”就自动归类为兼容 Minor，必须进行消费者兼容性评估。

### 4.3 PATCH

PATCH 用于向后兼容的问题修复。

典型情况：

- 修复几何算法错误。
- 修复 Scene Transaction 错误。
- 修复 Renderer 资源泄漏。
- 修复 Worker 消息竞态。
- 修复颜色空间转换错误。
- 修复类型声明缺陷。
- 修复构建产物问题。
- 修复文档示例错误。

如果修复改变了用户依赖的既有行为，必须重新评估是否属于行为兼容性变化。

### 4.4 版本判断表

| 变更 | 建议版本 |
|---|---|
| 修复内部算法 Bug | PATCH |
| 修复类型声明错误 | PATCH，视消费者影响判断 |
| 增加稳定公共 API | MINOR |
| 增加可选配置项 | MINOR |
| 删除稳定公共 API | MAJOR |
| 修改稳定 API 参数契约 | MAJOR |
| 新增实验性 API | 通常 MINOR 或预发布 |
| 废弃稳定 API | 通常 MINOR |
| 删除已废弃 API | MAJOR |
| 修改私有实现 | 不一定需要版本变化 |
| 仅修改文档 | PATCH 或不发布，按交付策略决定 |

## 5. API 稳定性与版本策略

### 5.1 API Stability Level

沿用 GAQ-10-05 的 API 分类：

| 稳定性 | 定义 | 兼容承诺 |
|---|---|---|
| Stable | 正式稳定 API | 遵循 SemVer |
| Experimental | 实验性 API | 允许受控调整 |
| Internal | 内部 API | 不承诺外部兼容 |
| Deprecated | 已废弃 API | 提供迁移周期 |
| Compatibility | 兼容性辅助 API | 按单独契约治理 |

### 5.2 Experimental API

实验性 API 必须：

- 明确标记。
- 提供使用限制。
- 记录预期演进方向。
- 不默认承诺完整 SemVer 兼容。
- 不与 Stable API 混淆。

实验性 API 的变化仍然必须通过变更记录说明。

### 5.3 Deprecated API

废弃 API 必须具有：

- 废弃原因。
- 废弃版本。
- 替代 API。
- 迁移说明。
- 计划移除的最早版本。
- 兼容性影响。

推荐使用 TSDoc：

```ts
/**
 * @deprecated Use createSceneSnapshot() instead.
 * This API is planned for removal in a future major version.
 */
export function createLegacySnapshot(): SceneSnapshot;
```

上述示例仅表示文档标记方式，不代表该 API 已存在。

### 5.4 Deprecated 生命周期

```text
Stable
  |
  v
Deprecated
  |
  v
Migration Period
  |
  v
Removal in Major Release
```

不得在没有合理迁移说明的情况下突然删除稳定 API。

## 6. 变更分类与版本决策

### 6.1 Change Category

每项变更应归入以下类别之一：

| 类别 | 标识 | 内容 |
|---|---|---|
| Feature | feat | 新功能 |
| Fix | fix | 问题修复 |
| Performance | perf | 性能优化 |
| Refactor | refactor | 内部重构 |
| Documentation | docs | 文档变更 |
| Test | test | 测试变更 |
| Build | build | 构建系统变更 |
| Infrastructure | ci | CI/CD 变更 |
| Security | security | 安全修复 |
| Deprecation | deprecate | API 废弃 |
| Breaking | breaking | 破坏性变更 |

分类标签不直接决定版本号。

版本号必须由实际兼容性影响决定。

### 6.2 Change Impact

每项变更应评估：

- Public API Impact。
- Type Impact。
- Runtime Behavior Impact。
- Data Compatibility Impact。
- Plugin Compatibility Impact。
- Renderer Compatibility Impact。
- Adapter Compatibility Impact。
- Performance Impact。
- Security Impact。

### 6.3 Version Decision Record

重要版本决策应形成记录：

```ts
interface VersionDecision {
  packageName: string;

  currentVersion: string;
  targetVersion: string;

  changeCategory: string[];

  compatibilityImpact: {
    publicApi: boolean;
    typeContract: boolean;
    runtimeBehavior: boolean;
    serializedData: boolean;
    extensionContract: boolean;
  };

  semverLevel: "major" | "minor" | "patch";

  rationale: string;
  approvedBy?: string;
}
```

该模型用于版本治理和自动化工具集成，不是产品 Runtime 公共 API。

## 7. Conventional Commits 与变更记录

### 7.1 Commit Message

建议采用 Conventional Commits 作为提交信息规范。

基本格式：

```text
<type>(<scope>): <description>
```

例如：

```text
feat(geometry): add parametric spiral generator

fix(renderer): release stale texture resources

perf(pattern): reduce repeated geometry allocation

docs(api): clarify engine lifecycle ownership

refactor(scene): simplify snapshot comparison
```

### 7.2 Breaking Change

破坏性变更必须显式标记：

```text
feat(runtime)!: replace legacy lifecycle contract

BREAKING CHANGE:
The previous lifecycle method has been removed.
Use the new initialization contract.
```

### 7.3 Scope

Scope 建议使用：

- core
- geometry
- pattern
- layout
- motion
- color
- material
- runtime
- scene
- render-graph
- renderer
- worker
- resources
- extensions
- react
- vue
- elements
- build
- docs

### 7.4 提交信息的限制

Commit Message 可以辅助自动化生成变更记录，但不能替代人工兼容性审查。

不得仅根据提交前缀自动判定 Major、Minor 或 Patch。

## 8. Changelog 治理

### 8.1 Changelog 目标

Changelog 必须回答：

1. 这个版本增加了什么？
2. 修复了什么？
3. 哪些行为发生变化？
4. 是否存在破坏性变更？
5. 用户是否需要迁移？
6. 哪些问题仍然已知？

### 8.2 文件结构

建议使用根目录：

```text
CHANGELOG.md
```

各 Package 可以维护独立变更记录：

```text
packages/
├── core/
│   └── CHANGELOG.md
├── react/
│   └── CHANGELOG.md
├── vue/
│   └── CHANGELOG.md
└── elements/
    └── CHANGELOG.md
```

V1.0 可以先采用根级统一 Changelog，待独立 Package 发布频率和维护成本明确后再决定是否拆分。

### 8.3 Changelog 分类

建议包含：

```markdown
## [1.2.0] - YYYY-MM-DD

### Added

### Changed

### Fixed

### Performance

### Deprecated

### Removed

### Security

### Breaking Changes

### Migration
```

空分类可以省略。

### 8.4 用户可读性

Changelog 不应只是 Commit Message 的机械拼接。

每条记录应说明：

- 变化内容。
- 影响对象。
- 使用价值。
- 是否需要用户操作。

内部重构不应占据面向用户的主要变更记录。

### 8.5 Breaking Changes

必须单独列出：

- 旧 API。
- 新 API。
- 不兼容原因。
- 迁移代码。
- 数据兼容性。
- Adapter 和 Plugin 影响。

## 9. Release 类型

### 9.1 Stable Release

面向正式用户的稳定版本。

要求：

- 稳定 API。
- 完整质量证据。
- 发布说明。
- 兼容性验证。
- 正式 Package 产物。

### 9.2 Prerelease

预发布版本用于验证尚未正式稳定的版本。

建议采用：

- `alpha`：早期开发验证。
- `beta`：功能和 API 验证。
- `rc`：正式发布候选。

示例：

```text
1.0.0-alpha.1
1.0.0-beta.1
1.0.0-rc.1
1.0.0
```

预发布版本不得被描述为正式稳定版本。

### 9.3 Hotfix Release

Hotfix 用于修复正式版本中的严重问题。

必须：

- 关联原始问题。
- 评估最小修复范围。
- 执行针对性回归测试。
- 评估是否需要更新多个 Package。
- 保留完整发布记录。

### 9.4 Maintenance Release

维护版本可以包含：

- 安全修复。
- 依赖升级。
- 文档修复。
- 构建兼容性修复。
- 已知问题修复。

仍必须遵循对应的 SemVer 规则。

## 10. Release Branch 与 Tag 治理

### 10.1 Branch Strategy

建议采用：

- `main`：主开发分支。
- `feature/*`：功能开发。
- `fix/*`：问题修复。
- `release/*`：发布候选维护。
- `hotfix/*`：紧急修复。

不要求长期保留所有 Release Branch。

### 10.2 Release Tag

正式版本必须创建不可随意移动的 Git Tag。

推荐格式：

```text
v1.0.0
v1.1.0
v1.1.1
```

如果采用独立 Package 版本发布，必须明确 Tag 的版本归属和发布范围。

不得在没有明确治理规则的情况下让多个不同 Package 的同版本 Tag 产生歧义。

### 10.3 Tag 与 Artifact

Release Tag 必须关联：

- Commit SHA。
- Package Version。
- Release Workflow。
- 构建产物。
- Changelog。
- 质量报告。

## 11. Release Workflow

### 11.1 标准流程

```text
Release Planning
    |
    v
Change Collection
    |
    v
Compatibility Assessment
    |
    v
Version Decision
    |
    v
Changelog Generation
    |
    v
Release Branch / Candidate
    |
    v
Release Candidate Build
    |
    v
Full Verification
    |
    v
Review & Approval
    |
    v
Git Tag
    |
    v
Release Handoff
    |
    v
Release Verification
```

本规范定义版本和发布流程；具体 NPM 发布、Package Tarball 校验及产物交付要求由 GAQ-10-10 进一步规定。

### 11.2 Release Planning

发布计划必须确定：

- 发布目标。
- 涉及 Package。
- 变更范围。
- 版本级别。
- 兼容性风险。
- 预期发布日期。
- 必要测试。
- 发布负责人。

### 11.3 Release Candidate

RC 阶段必须：

- 冻结本次候选变更范围。
- 生成候选产物。
- 执行完整门禁。
- 修复阻断问题。
- 重新生成候选版本。

RC 的修复必须可追踪。

### 11.4 Release Approval

正式发布前应确认：

- 版本号正确。
- Changelog 正确。
- 质量门禁通过。
- API 兼容性已审查。
- 安全扫描通过。
- 发布产物完整。
- 发布责任人明确。

### 11.5 Release Verification

发布后必须确认：

- 发布记录存在。
- 版本元数据正确。
- Package 可获取。
- 依赖声明正确。
- 用户安装路径有效。
- Release Artifact 与预期构建一致。

## 12. 多 Package 发布协调

### 12.1 Package Release Graph

官方 Package 存在依赖关系：

```text
@regalpine/generative-art
    |
    +--> @regalpine/generative-art-react
    |
    +--> @regalpine/generative-art-vue
    |
    +--> @regalpine/generative-art-elements
```

发布时必须根据实际依赖关系确定版本约束和发布顺序。

### 12.2 Core 版本变化

Core 发生兼容性变更时：

1. 评估所有 Adapter。
2. 检查 Peer Dependency。
3. 检查类型声明。
4. 执行 Adapter Consumer Tests。
5. 确定是否需要同步发布。

### 12.3 Adapter 独立发布

Adapter 内部功能变更可以只发布对应 Adapter。

不得为了表面版本一致而强制发布没有实际变化的 Package。

### 12.4 发布原子性

多个 Package 不应被假定能够通过 NPM 实现真正的跨包原子发布。

必须设计：

- 发布顺序。
- 依赖兼容范围。
- 部分发布失败处理。
- 恢复策略。
- 对外版本说明。

如果发布过程中部分 Package 成功、部分失败，应暂停后续发布并执行预定恢复方案。

## 13. 版本兼容性矩阵

### 13.1 Compatibility Matrix

建议维护：

| Core | React | Vue | Elements | 状态 |
|---|---|---|---|---|
| Version A | Version A | Version A | Version A | 已验证 |
| Version B | Version A | Version A | Version A | 待验证 |
| Version B | Version B | Version A | Version A | 待验证 |

实际矩阵必须由测试结果产生。

### 13.2 兼容性维度

至少包括：

- Core API Compatibility。
- Type Compatibility。
- Runtime Behavior Compatibility。
- Adapter Compatibility。
- Plugin Compatibility。
- Preset Schema Compatibility。
- Worker Protocol Compatibility。
- Serialized Scene Compatibility。

### 13.3 兼容性声明

必须区分：

- Supported。
- Compatible but not fully tested。
- Deprecated。
- Unsupported。
- Unknown。

未经验证不得声明 Supported。

## 14. 迁移治理

### 14.1 Migration Guide

Major Release 必须提供迁移指南。

内容包括：

- 版本差异。
- 删除和替代 API。
- 配置迁移。
- 数据迁移。
- Adapter 迁移。
- Plugin 迁移。
- 常见错误。
- 迁移验证方法。

### 14.2 Migration Tool

当迁移步骤可以确定性自动化时，可以提供 Codemod 或 Migration CLI。

自动迁移必须：

- 可重复执行。
- 具备 Dry Run。
- 保留原始文件备份或可恢复能力。
- 报告无法自动迁移的部分。
- 不得静默丢弃用户配置。

### 14.3 Schema Migration

Preset、Scene Snapshot 和其他持久化格式的迁移应由各自 Schema 规范定义。

不能把 NPM Package SemVer 当作唯一的数据迁移机制。

## 15. 发布失败与版本回退

### 15.1 发布前失败

如果 RC 验证失败：

- 不得发布 Stable。
- 修复问题。
- 重新执行受影响门禁。
- 必要时重新生成 RC。

### 15.2 发布后发现问题

必须评估：

- 是否影响所有用户。
- 是否涉及数据损坏。
- 是否涉及安全风险。
- 是否存在兼容性问题。
- 是否可以通过 Patch 修复。

### 15.3 NPM 发布不可逆性

正式版本发布后，不应将覆盖已发布版本作为常规回滚策略。

优先采用：

- 发布修复版本。
- 标记问题版本。
- 发布迁移说明。
- 在适用情况下调整 dist-tag。
- 对严重问题执行受控的撤回或弃用流程。

### 15.4 Version Rollback

Git 代码回退与 NPM Package 版本回退是不同操作。

必须分别治理：

- Source Code Rollback。
- Release Candidate Rollback。
- Package Distribution Recovery。
- Consumer Compatibility Recovery。

## 16. 版本治理自动化

### 16.1 Automation Responsibilities

自动化工具可以负责：

- 读取变更记录。
- 识别 Package 影响范围。
- 生成版本候选。
- 检查版本一致性。
- 生成 Changelog 草稿。
- 检查 Peer Dependency。
- 验证 Tag。
- 生成 Release Notes。

### 16.2 Human Approval

以下决策必须保留人工审批：

- Major Version 决策。
- Breaking Change 认定。
- Stable API 废弃。
- 重要数据格式迁移。
- 正式版本发布。
- 发布异常处置。

### 16.3 Changesets

可以评估 Changesets 作为 Monorepo 版本管理工具。

其价值在于：

- 记录 Package 级变更。
- 管理版本升级建议。
- 自动生成 Changelog。
- 协调多 Package 发布。
- 支持预发布流程。

是否采用应通过实际 PoC 确定。

## 17. 版本信息与发布元数据

建议建立统一 Release Manifest：

```ts
interface ReleaseManifest {
  releaseId: string;
  releaseDate: string;

  source: {
    repository: string;
    commitSha: string;
    gitTag: string;
  };

  packages: Array<{
    name: string;
    version: string;
    changelogRef: string;
    artifactHash?: string;
  }>;

  compatibility: {
    coreVersion?: string;
    adapterCompatibility?: Record<string, string>;
  };

  verification: {
    workflowRunId: string;
    qualityReportRef: string;
    status: "passed" | "failed" | "incomplete";
  };
}
```

Release Manifest 用于记录发布元数据，不替代 GAQ-10-10 定义的正式 Package 产物清单。

## 18. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| VRM-001 | 建立官方 Package 版本治理规则 | P0 |
| VRM-002 | 采用 SemVer | P0 |
| VRM-003 | 明确 MAJOR 规则 | P0 |
| VRM-004 | 明确 MINOR 规则 | P0 |
| VRM-005 | 明确 PATCH 规则 | P0 |
| VRM-006 | 区分 Package Version 和 Contract Version | P0 |
| VRM-007 | 建立 API 稳定性分类 | P0 |
| VRM-008 | Experimental API 有明确标识 | P1 |
| VRM-009 | Deprecated API 提供迁移说明 | P0 |
| VRM-010 | 删除稳定 API 必须执行 Major 评估 | P0 |
| VRM-011 | 变更必须进行兼容性评估 | P0 |
| VRM-012 | 建立 Version Decision Record | P1 |
| VRM-013 | 建立变更分类体系 | P0 |
| VRM-014 | Commit Message 遵循统一格式 | P1 |
| VRM-015 | Breaking Change 必须显式标记 | P0 |
| VRM-016 | Changelog 具有统一结构 | P0 |
| VRM-017 | Changelog 面向用户可读 | P0 |
| VRM-018 | Breaking Change 单独说明 | P0 |
| VRM-019 | 建立 Stable Release 流程 | P0 |
| VRM-020 | 建立 Prerelease 流程 | P1 |
| VRM-021 | 建立 Hotfix 流程 | P0 |
| VRM-022 | Release Candidate 必须执行完整门禁 | P0 |
| VRM-023 | 正式版本必须关联 Git Tag | P0 |
| VRM-024 | Git Tag 必须关联 Commit SHA | P0 |
| VRM-025 | 建立 Package Release Graph | P0 |
| VRM-026 | Core 与 Adapter 兼容性必须验证 | P0 |
| VRM-027 | 支持 Adapter 独立发布 | P1 |
| VRM-028 | 建立版本兼容性矩阵 | P0 |
| VRM-029 | 兼容性声明必须具有验证依据 | P0 |
| VRM-030 | Major Release 必须提供迁移指南 | P0 |
| VRM-031 | Schema Migration 与 Package Version 分离治理 | P0 |
| VRM-032 | 建立发布失败恢复流程 | P0 |
| VRM-033 | 禁止覆盖已发布版本作为常规回滚策略 | P0 |
| VRM-034 | 建立 Release Manifest | P1 |
| VRM-035 | 版本和 Changelog 自动化检查 | P1 |
| VRM-036 | Major 和 Stable Release 保留人工审批 | P0 |

## 19. 分阶段实施计划

### Phase 1：SemVer 基线

交付：

- Package 版本规则。
- MAJOR/MINOR/PATCH 判定规则。
- API 稳定性分类。
- Deprecated 策略。

### Phase 2：变更记录体系

交付：

- Conventional Commits。
- Change Category。
- Version Decision Record。
- Changelog 模板。

### Phase 3：Release Workflow

交付：

- Release Planning。
- Release Candidate。
- Git Tag。
- Release Approval。
- Hotfix 流程。

### Phase 4：多 Package 协调

交付：

- Package Release Graph。
- Core/Adapter 兼容性矩阵。
- Peer Dependency 检查。
- 多 Package 发布失败处理。

### Phase 5：版本自动化

交付：

- Changesets 或等效工具。
- 自动 Changelog。
- Release Manifest。
- 版本一致性检查。
- 迁移指南检查。

## 20. 禁止事项

1. 禁止仅根据提交数量决定版本号。
2. 禁止通过 Patch 引入未经声明的破坏性变化。
3. 禁止将新增 TypeScript 类型成员一律认定为兼容 Minor。
4. 禁止删除未完成废弃周期的稳定 API。
5. 禁止将实验性 API 描述为稳定能力。
6. 禁止只记录内部提交而不解释用户影响。
7. 禁止将 Git 版本回退等同于 NPM 发布回退。
8. 禁止假定多个 Package 可以原子发布。
9. 禁止在兼容性未经验证时声明 Supported。
10. 禁止将 Package SemVer 与数据 Schema Version 混淆。
11. 禁止在缺少 Release Evidence 时发布正式版本。
12. 禁止未经审批移动正式 Release Tag。

## 21. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-VRM-001 | 版本规范 | Semantic Versioning 2.0.0 |
| ADR-VRM-002 | 多 Package 策略 | 统一版本节奏、独立 Package 发布 |
| ADR-VRM-003 | 变更记录 | Conventional Commits |
| ADR-VRM-004 | Changelog | 面向用户的结构化变更记录 |
| ADR-VRM-005 | 版本自动化 | 评估 Changesets |
| ADR-VRM-006 | 预发布策略 | Alpha/Beta/RC |
| ADR-VRM-007 | 发布恢复 | 修复版本优先，不覆盖既有版本 |
| ADR-VRM-008 | 发布元数据 | 建立 Release Manifest |

上述决策均为 Proposed，正式冻结前应结合实际 Monorepo 和发布流程验证。

## 22. 规范冻结建议

建议将以下决策作为 V1.0 基线：

1. 官方 Package 遵循 SemVer。
2. Package 采用统一版本节奏，但允许独立发布。
3. 版本判断必须依据公共契约兼容性。
4. Stable、Experimental、Internal、Deprecated API 必须明确区分。
5. 每个正式变更必须形成可追溯记录。
6. Changelog 必须以用户影响为中心。
7. Release Candidate 必须执行完整质量门禁。
8. Core 与 Adapter 之间必须建立兼容性矩阵。
9. Major Release 必须提供迁移指南。
10. 正式版本必须具有 Git Tag、Release Manifest 和质量证据。

**当前规范状态：V1.0 / Proposed。**

本规范定义版本治理和发布流程，不代表已经建立实际版本自动化、发布分支或 NPM 发布工作流。

---

## 23. GAQ-10 系列进度

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-10-01 | 产品工程总体架构与工程治理基线规范 | 已生成 |
| GAQ-10-02 | Monorepo、Package 边界与依赖治理规范 | 已生成 |
| GAQ-10-03 | 构建系统、编译配置与产物治理规范 | 已生成 |
| GAQ-10-04 | TypeScript 类型体系与 API 声明治理规范 | 已生成 |
| GAQ-10-05 | 公共 API、导出策略与兼容性治理规范 | 已生成 |
| GAQ-10-06 | 依赖安全、许可证与供应链治理规范 | 已生成 |
| GAQ-10-07 | 文档体系、开发者体验与示例工程规范 | 已生成 |
| GAQ-10-08 | CI/CD、自动化质量门禁与工程工作流规范 | 已生成 |
| GAQ-10-09 | 版本管理、变更日志与发布流程规范 | 已生成 |
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 待生成 |

**系列进度：9/10 篇，剩余 1 篇。**

下一篇：**GAQ-10-10《NPM 发布、包完整性与产品交付验收规范》**，完成 GAQ-10 产品工程与发布治理系列。