# GAQ-10-10：NPM 发布、包完整性与产品交付验收规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-10 |
| 文档名称 | NPM 发布、包完整性与产品交付验收规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | 官方 NPM Package、发布产物、包完整性、安装消费与交付验收 |
| 上游规范 | GAQ-10-01 至 GAQ-10-09 |
| 下游规范 | GAQ-11 视觉质量与艺术评价 |

---

## 1. 目的

本规范定义 Generative Geometric Art Engine 官方 NPM Package 的构建产物要求、包内容完整性、发布权限、NPM 分发、消费者安装验证和正式交付验收标准。

GAQ-10-08 负责自动化验证和质量门禁，GAQ-10-09 负责版本与发布流程，本规范进一步明确：

1. 最终发布到 NPM 的包必须包含什么。
2. 哪些源码、测试和内部文件不得进入发布包。
3. ESM、类型声明、资源文件和导出路径如何保持一致。
4. 如何验证实际发布包，而不是仅验证仓库内源码。
5. 如何保证 Core 与 Adapter 包的依赖关系正确。
6. 如何管理 NPM 发布权限和发布凭据。
7. 如何验证包安装、导入、运行和类型消费。
8. 如何建立发布后验证和交付验收机制。
9. 如何识别错误包、缺失资源、依赖异常和不可复现产物。
10. 如何形成可追溯的正式交付证据。

本规范的最终目标是确保：

**用户从 NPM 安装到的内容，与项目承诺交付的产品能力一致。**

## 2. 适用 Package

### 2.1 官方 Package 清单

| Package | 产品职责 | 发布类型 |
|---|---|---|
| `@regalpine/generative-art` | Generative Art Core Engine | Core |
| `@regalpine/generative-art-react` | React Adapter | Adapter |
| `@regalpine/generative-art-vue` | Vue Adapter | Adapter |
| `@regalpine/generative-art-elements` | Web Component Adapter | Adapter |

以上是官方 Package 目标清单，不代表所有包已经完成开发或正式发布。

### 2.2 Package 职责边界

Core Package 应提供：

- 六层语义能力。
- Runtime。
- Semantic Pipeline。
- Scene Model。
- Render Graph。
- Renderer 管理和选择。
- Worker 执行基础设施。
- Resource Management。
- Extension System。
- Core Public API。

Adapter Package 应提供：

- Framework Lifecycle Binding。
- State Subscription。
- Event Bridge。
- Host Container Binding。
- Framework-specific Components、Hooks 或 Composables。
- 与 Core API 的兼容性集成。

Adapter 不得复制一份 Core 实现，也不得通过内部路径访问 Core 私有模块。

## 3. NPM 发布治理原则

### 3.1 Artifact First

发布验收必须以实际生成的 NPM Package Tarball 为对象。

源码构建成功不等于发布包正确。

### 3.2 Package Completeness

发布包必须包含运行、导入和类型消费所必需的全部文件。

### 3.3 Minimal Distribution

不应将完整开发仓库直接打包发布。

测试数据、开发工具、无关示例和内部脚本不应进入正式 Package。

### 3.4 Reproducible Delivery

每个正式版本必须具备可追溯的源码、构建配置、依赖锁定信息和产物校验记录。

### 3.5 Consumer-oriented Verification

必须使用独立消费者工程验证实际安装和使用过程。

### 3.6 Least Privilege Publishing

NPM 发布权限必须与普通 CI 验证权限分离。

### 3.7 No Artifact Ambiguity

发布包中的代码、类型、资源、版本和导出路径必须相互一致。

## 4. Package 发布目录规范

### 4.1 Core Package

建议发布结构：

```text
generative-art/
├── package.json
├── README.md
├── LICENSE
├── CHANGELOG.md
├── dist/
│   ├── index.js
│   ├── index.d.ts
│   ├── domain/
│   ├── engine/
│   ├── scene/
│   ├── render-graph/
│   ├── renderer/
│   ├── worker/
│   ├── resources/
│   ├── extensions/
│   └── assets/
└── ...
```

实际文件结构应根据最终构建产物确定，不要求每个源码目录都独立映射为发布目录。

### 4.2 React Adapter

```text
generative-art-react/
├── package.json
├── README.md
├── LICENSE
├── CHANGELOG.md
└── dist/
    ├── index.js
    ├── index.d.ts
    ├── components/
    ├── hooks/
    └── ...
```

### 4.3 Vue Adapter

```text
generative-art-vue/
├── package.json
├── README.md
├── LICENSE
├── CHANGELOG.md
└── dist/
    ├── index.js
    ├── index.d.ts
    ├── composables/
    ├── components/
    └── ...
```

### 4.4 Web Component Adapter

```text
generative-art-elements/
├── package.json
├── README.md
├── LICENSE
├── CHANGELOG.md
└── dist/
    ├── index.js
    ├── index.d.ts
    ├── elements/
    ├── registration/
    └── ...
```

### 4.5 不发布的内容

默认禁止发布：

- 源码测试文件。
- 单元测试 Fixture。
- 测试报告。
- Coverage。
- CI 配置。
- 开发脚本。
- 本地缓存。
- 临时构建产物。
- Benchmark 原始数据。
- 内部开发文档。
- 私有凭据。
- 环境变量文件。
- 不必要的 Source Map。
- 与包运行无关的示例资源。

如果某类文件对调试或消费有明确价值，可以通过正式决策加入发布包。

## 5. Package Manifest 规范

### 5.1 package.json 基本要求

每个官方 Package 必须声明：

- `name`
- `version`
- `description`
- `license`
- `repository`
- `homepage`
- `bugs`
- `type`
- `exports`
- `files`
- `engines`
- `dependencies`
- `peerDependencies`
- `devDependencies`

根据 Package 实际需要提供：

- `sideEffects`
- `types`
- `publishConfig`
- `funding`
- `keywords`

不得声明与实际产物不一致的入口。

### 5.2 Core Manifest 示例

```json
{
  "name": "@regalpine/generative-art",
  "version": "1.0.0",
  "description": "Generative Geometric Art Engine",
  "type": "module",
  "license": "MIT",
  "files": [
    "dist",
    "README.md",
    "LICENSE",
    "CHANGELOG.md"
  ],
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "publishConfig": {
    "access": "public"
  }
}
```

该示例是目标配置示意。正式发布前必须根据实际生成文件、许可证和构建策略调整。

### 5.3 Manifest 一致性

必须验证：

1. Package Name 与仓库定义一致。
2. Package Version 与 Release Manifest 一致。
3. `exports` 指向真实存在的文件。
4. `types` 指向真实存在的声明。
5. `files` 不遗漏必要资源。
6. 依赖声明与代码实际导入一致。
7. Peer Dependency 范围与兼容性矩阵一致。
8. `publishConfig.access` 符合 Scope 发布策略。

### 5.4 Package Metadata

建议统一：

- 作者或组织信息。
- Repository 地址。
- Issue Tracker。
- 文档入口。
- 产品关键词。
- 许可证。
- 支持环境。

不得为了提高搜索曝光而使用与产品功能无关的关键词。

## 6. ESM 与模块导出治理

### 6.1 ESM

V1.0 默认以 ESM 作为正式模块格式。

必须保证：

- 导入路径正确。
- 相对路径符合 Node ESM 解析要求。
- 构建产物不存在缺失扩展名等解析问题。
- 不依赖 Monorepo 源码路径。
- 不访问未经声明的开发环境全局对象。

### 6.2 CommonJS

CommonJS 不作为 V1.0 默认交付要求。

如果未来提供 CJS：

- 必须单独生成。
- 必须具有明确导出条件。
- 必须执行独立 Consumer Tests。
- 不得与 ESM 入口混用错误的模块语义。

### 6.3 Conditional Exports

如果一个 Package 支持多个环境或入口，必须明确：

- `import`
- `types`
- `browser`（确有必要时）
- `node`（确有必要时）
- `default`

不得为了增加入口数量而暴露不稳定内部实现。

### 6.4 Subpath Exports

允许通过显式 Subpath Exports 提供稳定功能入口。

例如：

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./presets": {
      "types": "./dist/presets/index.d.ts",
      "import": "./dist/presets/index.js"
    }
  }
}
```

是否开放某个 Subpath，必须经过 Public API Review。

### 6.5 Deep Import

禁止用户依赖未声明的内部路径。

例如，不应将以下路径作为稳定公共接口：

```text
@regalpine/generative-art/dist/internal/runtime/private.js
```

内部文件结构允许随版本演进调整。

## 7. Type Declaration 发布治理

### 7.1 类型声明要求

所有官方 Package 必须发布与运行时入口一致的 TypeScript Declaration。

必须检查：

- 声明文件完整。
- 类型引用可解析。
- 公共类型均可访问。
- 不引用未发布的内部文件。
- 不引用 Monorepo 源码路径。
- 不依赖未声明的类型包。
- 导出结构与 Runtime API 一致。

### 7.2 Declaration Consumer Test

必须建立独立 TypeScript Consumer Fixture。

至少验证：

```ts
import {
  createEngine
} from "@regalpine/generative-art";
```

Adapter Consumer Fixture 应验证：

- React Hooks 和 Components。
- Vue Composables。
- Web Component 注册入口。
- Peer Dependency。
- 类型推导。
- 公共 API 导出。

具体 API 名称必须与实际实现一致，不得以示例代码代替真实 API 审核。

### 7.3 类型兼容性

需要检查：

- 新增联合类型成员。
- 泛型参数变化。
- 函数重载变化。
- 可选属性变更。
- 默认类型参数变化。
- 公共接口继承关系变化。

类型声明的破坏性变化应纳入 GAQ-10-09 的 SemVer 判断。

## 8. Browser 与 Worker 资源治理

### 8.1 资源类型

Engine 可能使用：

- Worker Script。
- OffscreenCanvas 相关模块。
- WGSL Shader。
- WebGL Shader。
- WebGPU Pipeline 辅助资源。
- 字体或纹理资源。
- 默认 Preset。
- 静态配置文件。

### 8.2 Worker 资源

Worker 入口必须在正式 Package 中可访问。

必须验证：

- Worker 文件真实存在。
- 构建后的相对路径正确。
- Browser Bundler 能正确解析。
- Worker 初始化成功。
- Worker 失败能够被诊断。
- 发布包不依赖开发服务器路径。

不得假设所有消费者的 Bundler 都会自动识别同一种 Worker URL 写法。

如果采用 URL 构造或资源内联，必须通过独立 Consumer Fixture 验证目标工具链。

### 8.3 WGSL 与 Shader

Shader 文件必须明确采用：

- 构建内联。
- 独立静态资源。
- 模块化资源导出。

具体策略由 GAQ-04 Renderer 规范和 GAQ-10-03 构建规范共同决定。

必须保证：

- 文件未被漏打包。
- 编译后内容完整。
- 路径不依赖源码目录。
- 资源加载失败有明确错误。

### 8.4 Worker 和 Shader 的版本一致性

Worker 和 Shader 属于对应 Package 的发布资源。

不得单独更新资源而不更新对应 Package 版本。

## 9. Tree Shaking 与副作用

### 9.1 Tree Shaking

Package 应尽可能支持按需导入。

要求：

- 公共导出明确。
- 不必要的模块级副作用受控。
- 内部模块避免无意义的全局初始化。
- 不在模块导入阶段创建 GPU、Canvas 或 Worker。
- 不因导入一个工具而初始化整个 Runtime。

### 9.2 sideEffects

只有经过实际验证后才能声明：

```json
{
  "sideEffects": false
}
```

如果存在：

- Custom Element 自动注册。
- 全局 Polyfill。
- CSS 注入。
- 模块级注册操作。

必须准确声明副作用范围。

### 9.3 自动注册入口

Web Component 自动注册应与显式注册入口分离。

例如：

```text
@regalpine/generative-art-elements
@regalpine/generative-art-elements/auto
```

自动注册入口必须明确标记副作用，避免被错误 Tree Shake。

## 10. Package 依赖与 Peer Dependency

### 10.1 Core Dependency

Adapter 应依赖 Core 的正式 Package。

禁止直接依赖 Core 的内部源码目录。

### 10.2 Framework Peer Dependency

React Adapter、Vue Adapter 应将对应框架作为 Peer Dependency，而不是无条件打包一份独立 Framework Runtime。

### 10.3 Peer Dependency 范围

必须根据实际兼容性测试确定。

例如，React 的支持范围不能仅由 Package 开发时使用的版本决定。

Vue 版本也必须根据真实集成测试确定。

### 10.4 依赖重复

必须检查：

- Core 是否被重复打包。
- Framework Runtime 是否被重复打包。
- 是否存在不必要的传递依赖。
- 是否存在依赖冲突。
- 是否存在 Peer Dependency 警告。

### 10.5 Optional Dependency

Optional Dependency 必须具有明确降级行为。

如果缺少可选依赖会影响功能，必须向用户提供明确诊断，而不是静默失败。

## 11. Package Tarball 完整性

### 11.1 Tarball 生成

正式发布前必须生成 Package Tarball。

建议使用：

```bash
npm pack --dry-run
npm pack
```

### 11.2 Tarball 检查

检查：

- 文件清单。
- 文件数量。
- 文件大小。
- 入口完整性。
- 类型声明。
- License。
- README。
- Changelog。
- 静态资源。
- 不应发布的内部文件。

### 11.3 文件白名单

优先采用 `files` 白名单控制发布内容。

不能仅依赖 `.npmignore` 排除开发文件。

### 11.4 包体积

必须统计：

- 压缩包大小。
- 解压大小。
- JavaScript 产物大小。
- 类型声明大小。
- 静态资源大小。
- 大型依赖贡献。

包体积阈值应通过实际产品规模和基准数据建立，不应在缺乏测量的情况下随意制定硬性限制。

### 11.5 敏感信息检查

Tarball 必须执行敏感信息扫描。

检查范围：

- API Token。
- Private Key。
- Password。
- 环境变量。
- 内部服务器地址。
- 开发环境配置。
- 私有路径。
- 不应公开的内部数据。

## 12. 独立 Consumer 验证

### 12.1 Consumer Fixture

必须建立独立消费工程：

```text
consumer-fixtures/
├── vanilla-esm/
├── typescript/
├── react/
├── vue/
├── web-components/
├── browser-bundler/
└── worker-rendering/
```

这些 Fixture 不应依赖 Monorepo 源码别名。

### 12.2 安装方式

验证应使用实际生成的 Tarball：

```bash
npm install ../artifacts/generative-art-1.0.0.tgz
```

正式 CI 中应使用动态生成的真实文件路径，不应硬编码示例版本。

### 12.3 验证范围

| Consumer | 验证目标 |
|---|---|
| Vanilla ESM | Core 导入和基本运行 |
| TypeScript | 类型声明和类型推导 |
| React | Provider、Hooks、生命周期 |
| Vue | Composables、响应式集成 |
| Web Components | 注册、事件和生命周期 |
| Browser Bundler | 浏览器构建 |
| Worker Rendering | Worker 资源加载与执行 |

### 12.4 独立环境

Consumer Fixture 必须验证：

- 不依赖 Workspace Symlink。
- 不依赖源码路径。
- 不依赖内部构建缓存。
- 不依赖开发服务器。
- 不依赖未声明的 Peer Dependency。
- 不依赖开发环境全局变量。

## 13. NPM 发布权限与安全

### 13.1 权限隔离

至少划分：

| 身份 | 权限 |
|---|---|
| Developer | 代码提交和 PR |
| CI Validator | 构建与测试 |
| Release Approver | 批准发布 |
| Publisher | 执行 NPM 发布 |
| Package Maintainer | 管理 Package 权限 |

普通 CI Runner 不应持有长期 NPM 发布 Token。

### 13.2 Trusted Publishing

在 NPM 和 CI 平台支持条件满足时，优先评估 Trusted Publishing 与 OIDC。

目标是减少长期静态 Token 的使用。

如果无法使用 Trusted Publishing，应采用：

- 最小权限 Token。
- 明确的有效期和轮换策略。
- 受保护的发布环境。
- 审计日志。
- 独立发布身份。

### 13.3 发布审批

Stable Release 必须满足：

- 目标 Tag 已验证。
- 版本号正确。
- G4 门禁通过。
- 发布人员或自动化身份已授权。
- Release Manifest 已生成。

### 13.4 防止供应链攻击

必须控制：

- 第三方 CI Action。
- 发布脚本。
- 依赖安装生命周期脚本。
- 发布环境变量。
- NPM 权限。
- 构建产物来源。
- Release Artifact 完整性。

## 14. NPM 发布执行流程

### 14.1 发布前检查

```text
Release Tag
    |
    v
Verify Commit
    |
    v
Install Locked Dependencies
    |
    v
Build Official Packages
    |
    v
Generate Tarballs
    |
    v
Validate Package Manifest
    |
    v
Inspect Tarball Contents
    |
    v
Run Consumer Tests
    |
    v
Security & License Audit
    |
    v
Generate Release Evidence
    |
    v
Approval
```

### 14.2 发布执行

正式发布必须：

1. 使用受保护的发布工作流。
2. 使用已经验证的 Release Tag。
3. 使用经过验证的构建产物。
4. 按依赖关系确定发布顺序。
5. 对每个 Package 执行发布结果检查。
6. 保存 NPM 发布信息。

### 14.3 发布顺序

Core 和 Adapter 存在依赖关系时，必须先确保 Core 对应版本可用，再发布依赖它的 Adapter。

不能假设多个 Package 的发布是原子事务。

### 14.4 Dist Tag

建议：

| Dist Tag | 用途 |
|---|---|
| latest | 正式稳定版本 |
| beta | Beta 预发布 |
| rc | Release Candidate |
| alpha | Alpha 预发布 |
| next | 其他受控预发布 |

正式版本发布后，应验证 `latest` 指向符合预期。

### 14.5 发布后验证

必须从 NPM Registry 获取发布包并验证：

- 版本号。
- Package Metadata。
- 文件清单。
- 安装结果。
- 入口导入。
- 类型声明。
- 依赖关系。
- 资源加载。
- Dist Tag。

发布成功消息不能代替实际安装验证。

## 15. 产物完整性与来源证明

### 15.1 Artifact Identity

每个正式 Package 应具有唯一产物身份：

```ts
interface PackageArtifactIdentity {
  packageName: string;
  version: string;

  sourceCommit: string;
  releaseTag: string;

  artifactHash: string;
  buildWorkflowId: string;

  generatedAt: string;
}
```

### 15.2 Hash

建议使用 SHA-256 计算 Tarball Hash。

Hash 用于识别产物是否发生变化，不应被描述为完整的供应链来源证明。

### 15.3 Provenance

正式发布应逐步引入可验证的构建来源证明。

至少关联：

- Repository。
- Commit。
- Workflow。
- Build Environment。
- Artifact。
- Publisher Identity。

如采用 SLSA 兼容方案，必须遵循对应的实际证明格式和验证要求。

### 15.4 SBOM

正式 Package Release 应具有 SBOM。

SBOM 应描述：

- Package。
- 直接依赖。
- 传递依赖。
- 版本。
- 许可证。
- 组件来源。

可以采用 SPDX 或 CycloneDX。

### 15.5 Artifact Promotion

Release Candidate 和 Stable Release 应优先采用经过验证的相同产物晋级方式。

如果重新构建，必须重新执行必要验证并比较产物身份。

不能未经证明就宣称两个不同构建产物完全相同。

## 16. 产品交付验收

### 16.1 交付对象

正式交付不只是 NPM Package。

还包括：

- Core Package。
- Framework Adapter Packages。
- README。
- API Reference。
- Changelog。
- Migration Guide。
- Examples。
- License。
- SBOM。
- Release Manifest。
- Quality Report。
- Artifact Integrity Record。

### 16.2 交付完整性

每个正式版本应验证：

| 交付对象 | 验收内容 |
|---|---|
| Core | 安装、导入、基本运行 |
| React | Provider、Hooks、生命周期 |
| Vue | Composables、响应式集成 |
| Elements | Custom Element 注册与事件 |
| TypeScript | 类型声明和消费体验 |
| Renderer | 后端能力与资源加载 |
| Worker | Worker 初始化和资源加载 |
| Documentation | 文档可访问且版本一致 |
| Examples | 示例可独立构建运行 |
| Security | 漏洞、许可证、敏感信息 |
| Provenance | 源码和构建产物可追溯 |

### 16.3 发布后冒烟测试

建议对正式发布版本执行最小冒烟测试：

1. 从 NPM 安装 Core。
2. 创建最小 Engine Instance。
3. 创建最小 Scene。
4. 执行最小语义生成。
5. 选择可用 Renderer。
6. 执行最小渲染。
7. 验证资源释放。
8. 在目标 Adapter 中完成基本集成。

具体测试内容必须根据实际已实现 API 调整。

不得将未实现能力列为正式交付通过项。

## 17. 发布监控与问题响应

### 17.1 发布状态

至少区分：

- Prepared。
- Validated。
- Approved。
- Publishing。
- Published。
- Post-verified。
- Failed。
- Withdrawn。
- Deprecated。

### 17.2 发布失败

如果部分 Package 发布成功：

1. 暂停后续依赖包发布。
2. 识别已发布 Package。
3. 检查依赖关系是否仍然可用。
4. 决定继续发布或停止。
5. 形成恢复方案。
6. 更新发布记录。

### 17.3 错误版本

发现错误版本时：

- 判断是否影响用户。
- 判断是否涉及安全风险。
- 评估是否需要发布修复版本。
- 必要时调整 Dist Tag。
- 对有风险的版本发布弃用公告。
- 保留事件和处理记录。

### 17.4 用户反馈

正式版本应提供清晰的：

- Issue Tracker。
- Bug Report 入口。
- 安全问题报告渠道。
- 支持的环境说明。
- 已知问题说明。

## 18. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| NPM-001 | 建立官方 Package 发布清单 | P0 |
| NPM-002 | 所有 Package 使用统一发布治理规则 | P0 |
| NPM-003 | Core 与 Adapter 职责边界明确 | P0 |
| NPM-004 | 建立正式发布目录结构 | P0 |
| NPM-005 | 排除测试和内部开发文件 | P0 |
| NPM-006 | 建立 Package Manifest 校验 | P0 |
| NPM-007 | Package Name 与 Scope 正确 | P0 |
| NPM-008 | Package Version 与 Release Manifest 一致 | P0 |
| NPM-009 | Exports 指向真实文件 | P0 |
| NPM-010 | 类型声明入口真实存在 | P0 |
| NPM-011 | 依赖声明正确 | P0 |
| NPM-012 | Peer Dependency 范围已验证 | P0 |
| NPM-013 | ESM 独立消费验证通过 | P0 |
| NPM-014 | CJS 若提供则单独验证 | P1 |
| NPM-015 | Subpath Exports 经过公共 API 审查 | P0 |
| NPM-016 | 不依赖未声明 Deep Import | P0 |
| NPM-017 | 类型声明完整 | P0 |
| NPM-018 | TypeScript Consumer Tests 通过 | P0 |
| NPM-019 | Worker 资源完整 | P0 |
| NPM-020 | Shader 资源完整 | P0 |
| NPM-021 | 静态资源路径经过验证 | P0 |
| NPM-022 | Tree Shaking 行为经过验证 | P1 |
| NPM-023 | Side Effects 声明准确 | P0 |
| NPM-024 | Framework Peer Dependency 正确 | P0 |
| NPM-025 | 不存在未批准的重复 Core 依赖 | P0 |
| NPM-026 | Tarball 内容经过检查 | P0 |
| NPM-027 | Package 体积有统计记录 | P1 |
| NPM-028 | 敏感信息扫描通过 | P0 |
| NPM-029 | Consumer Fixture 不依赖 Workspace | P0 |
| NPM-030 | Vanilla ESM Consumer 验证通过 | P0 |
| NPM-031 | React Consumer 验证通过 | P0 |
| NPM-032 | Vue Consumer 验证通过 | P0 |
| NPM-033 | Web Component Consumer 验证通过 | P0 |
| NPM-034 | Worker Rendering Consumer 验证通过 | P0 |
| NPM-035 | NPM 发布权限隔离 | P0 |
| NPM-036 | 发布身份受到保护 | P0 |
| NPM-037 | Stable Release 具备审批 | P0 |
| NPM-038 | 发布流程使用受控 Release Tag | P0 |
| NPM-039 | Dist Tag 配置正确 | P0 |
| NPM-040 | 发布后从 Registry 获取包并验证 | P0 |
| NPM-041 | 每个正式产物具备 SHA-256 Hash | P0 |
| NPM-042 | 正式版本具备 SBOM | P0 |
| NPM-043 | 构建来源具备可追溯记录 | P0 |
| NPM-044 | 建立 Package 交付验收清单 | P0 |
| NPM-045 | 建立发布后冒烟测试 | P0 |
| NPM-046 | 部分 Package 发布失败具有恢复流程 | P0 |
| NPM-047 | 发布状态可追踪 | P0 |
| NPM-048 | 正式版本具备完整 Release Evidence | P0 |

## 19. 分阶段实施计划

### Phase 1：Package 产物基线

交付：

- Package Manifest。
- Exports。
- Files 白名单。
- ESM。
- Type Declaration。
- Package Tarball。

重点验收 NPM-001～018、NPM-026。

### Phase 2：资源和依赖完整性

交付：

- Worker 资源验证。
- Shader 资源验证。
- Tree Shaking。
- Peer Dependency。
- 依赖重复检查。

重点验收 NPM-019～025。

### Phase 3：Consumer Verification

交付：

- Vanilla Consumer。
- TypeScript Consumer。
- React Consumer。
- Vue Consumer。
- Web Component Consumer。
- Worker Rendering Consumer。

重点验收 NPM-029～034。

### Phase 4：NPM 发布安全

交付：

- 发布权限隔离。
- 受保护发布工作流。
- NPM Registry 验证。
- Dist Tag 管理。
- 发布后验证。

重点验收 NPM-035～040。

### Phase 5：交付完整性

交付：

- Artifact Hash。
- SBOM。
- Provenance。
- Release Manifest。
- 发布后冒烟测试。
- 完整交付验收报告。

重点验收 NPM-041～048。

## 20. 禁止事项

1. 禁止只验证源码而不验证 Tarball。
2. 禁止将 Monorepo 内部路径作为正式公共入口。
3. 禁止发布缺失类型声明的正式 Package。
4. 禁止发布缺失 Worker 或 Shader 资源的正式 Package。
5. 禁止将开发依赖错误地声明为运行时依赖。
6. 禁止将 Framework Runtime 无条件打包进 Adapter。
7. 禁止未经验证声明 `sideEffects: false`。
8. 禁止发布包含敏感信息的 Tarball。
9. 禁止普通 CI 使用 NPM 发布凭据。
10. 禁止发布后不验证 Registry 中的实际 Package。
11. 禁止将 Hash 误称为完整来源证明。
12. 禁止未经验证宣称 Package 兼容所有浏览器或 GPU 环境。
13. 禁止将尚未实现的能力作为交付完成项。
14. 禁止在多 Package 发布部分失败时继续盲目发布。
15. 禁止在没有恢复策略的情况下进行正式发布。

## 21. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-NPM-001 | 发布包内容 | 使用 `files` 白名单 |
| ADR-NPM-002 | 模块格式 | ESM 优先 |
| ADR-NPM-003 | 公共导出 | 显式 Exports |
| ADR-NPM-004 | 类型声明 | 所有官方 Package 必须交付 |
| ADR-NPM-005 | Consumer Validation | 使用真实 Tarball |
| ADR-NPM-006 | 发布权限 | 优先评估 Trusted Publishing |
| ADR-NPM-007 | 产物完整性 | SHA-256 + 来源追踪 |
| ADR-NPM-008 | 交付验收 | 发布后执行独立验证 |

上述决策均为 Proposed，正式冻结前必须通过实际构建、Tarball 检查和 Consumer PoC 验证。

## 22. 规范冻结建议

建议将以下决策作为 V1.0 发布基线：

1. 官方 Package 统一纳入 NPM 发布治理。
2. ESM 作为默认交付格式。
3. 使用显式 Exports 和 Files 白名单。
4. 所有 Package 必须发布正式类型声明。
5. Worker、Shader 和其他静态资源必须纳入产物完整性验证。
6. 发布前必须生成并检查真实 Tarball。
7. 必须通过独立 Consumer Fixture 验证。
8. 普通 CI 和 NPM 发布权限必须隔离。
9. 正式发布必须生成 SBOM、Hash 和 Release Manifest。
10. 发布后必须从 NPM Registry 执行独立验证。
11. 正式交付必须具有完整质量证据。
12. 多 Package 发布必须具有失败恢复策略。

**当前规范状态：V1.0 / Proposed。**

本规范定义 NPM 发布和产品交付的目标要求，不代表 Package 已经构建、发布或通过真实消费者环境验证。

---

# GAQ-10 系列完成总结

<badge color="success">系列文档全部生成</badge>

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
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 已生成 |

**GAQ-10 共 10 篇，完成 10/10。**

## GAQ-10 系列交付成果

本系列已经建立从工程结构到产品分发的完整治理链：

```text
工程架构
   |
   v
Monorepo 与 Package 边界
   |
   v
构建系统与编译产物
   |
   v
TypeScript 类型体系
   |
   v
公共 API 与兼容性
   |
   v
依赖安全与供应链
   |
   v
文档与开发者体验
   |
   v
CI/CD 与质量门禁
   |
   v
版本与发布流程
   |
   v
NPM 包完整性与交付验收
```

## 下一阶段建议

GAQ-10 完成了产品工程和交付治理，但还没有完整定义引擎最终输出的艺术质量评价体系。

下一阶段建议进入：

**GAQ-11：视觉质量与艺术评价规范**

建议首先生成：

`GAQ-11-01：视觉质量评价本体、维度体系与总体治理规范`

重点建立从几何正确性到艺术表现力的评价本体，区分：

- 几何质量。
- 图案质量。
- 空间构图质量。
- 运动质量。
- 色彩质量。
- 材质质量。
- 整体视觉质量。
- 艺术表现力。
- 视觉一致性。
- 审美多样性。

同时建立可计算指标、专家评价、用户感知评价和自动化评价之间的边界，避免把艺术审美简单化为单一分数。

