# GAQ-10-06：依赖安全、许可证与供应链治理规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-06 |
| 文档名称 | 依赖安全、许可证与供应链治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Monorepo、官方 Package、构建工具、测试工具、开发依赖、发布产物 |
| 上游规范 | GAQ-10-01、GAQ-10-02、GAQ-10-03、GAQ-10-05 |
| 下游规范 | GAQ-10-07、GAQ-10-08、GAQ-10-09、GAQ-10-10 |

---

## 1. 目的

本规范建立 Generative Geometric Art Engine 的第三方依赖、安全风险、开源许可证和软件供应链治理体系。

引擎采用 Monorepo 和多 Package 交付模式。第三方依赖不仅影响源码构建，还可能进入最终 NPM 产物、浏览器运行环境、Worker 执行环境和开发者应用。

因此，依赖治理必须覆盖从引入、评估、锁定、更新、构建到发布的完整生命周期。

本规范重点解决：

1. 第三方依赖引入缺乏统一审查的问题。
2. 运行时依赖和开发工具依赖边界不清的问题。
3. 传递依赖带来的安全风险。
4. 开源许可证不兼容和版权义务遗漏。
5. Lockfile、构建环境和发布产物不可追溯的问题。
6. 依赖更新缺乏风险分级和验证机制的问题。
7. 发布包中混入不必要依赖、源码或敏感信息的问题。

核心原则：

**依赖必须有来源、有用途、有版本、有许可证、有风险评估、有验证证据。**

## 2. 规范范围

### 2.1 治理对象

| 对象 | 内容 |
|---|---|
| Runtime Dependency | 产品运行时依赖 |
| Peer Dependency | 宿主环境提供的依赖 |
| Development Dependency | 开发和测试依赖 |
| Build Dependency | 构建工具及插件 |
| Optional Dependency | 可选能力依赖 |
| Transitive Dependency | 传递依赖 |
| Native/Binary Dependency | 原生或二进制依赖 |
| Browser Dependency | 浏览器运行时依赖 |
| Worker Dependency | Worker 环境依赖 |
| Release Tool | 发布和供应链工具 |

### 2.2 不纳入范围

本规范不重新定义：

- Monorepo Package 边界。
- API 兼容性。
- 构建系统内部架构。
- CI/CD 工作流的完整实现。
- NPM 发布步骤。

上述内容分别由 GAQ-10-02、GAQ-10-03、GAQ-10-05、GAQ-10-08 和 GAQ-10-10 管理。

## 3. 依赖治理架构

### 3.1 治理生命周期

```text
Dependency Proposal
        |
        v
Purpose & Necessity Review
        |
        v
Security Assessment
        |
        v
License Assessment
        |
        v
Compatibility Assessment
        |
        v
Approval
        |
        v
Installation & Locking
        |
        v
Continuous Monitoring
        |
        v
Update / Replace / Remove
        |
        v
Release Verification
```

任何新增直接依赖必须经过必要性、安全性、许可证和兼容性评估。

传递依赖通过自动化扫描进行治理；发现高风险传递依赖时，必须追溯到引入它的直接依赖。

### 3.2 治理组件

| 组件 | 职责 |
|---|---|
| Dependency Registry | 依赖清单 |
| Dependency Policy | 依赖准入规则 |
| Dependency Review | 新增依赖评审 |
| Version Controller | 版本约束 |
| Lockfile Manager | 依赖锁定 |
| Vulnerability Scanner | 漏洞扫描 |
| License Scanner | 许可证扫描 |
| SBOM Generator | 软件物料清单生成 |
| Provenance Validator | 来源和构建证明验证 |
| Dependency Auditor | 依赖审计 |
| Remediation Manager | 风险修复 |

V1.0 不要求所有组件独立实现，可以通过现有包管理工具、CI 工具和自动化脚本组合实现。

## 4. 依赖分类与准入策略

### 4.1 依赖分类

依赖必须根据实际使用位置分类。

| 类别 | 使用位置 | 发布影响 |
|---|---|---|
| Runtime | Core 或 Adapter 运行时 | 可能进入消费者安装依赖 |
| Peer | 宿主框架或宿主能力 | 由消费者提供 |
| Development | 本地开发与测试 | 不应进入运行时依赖 |
| Build | 构建和打包 | 不应进入运行时依赖 |
| Optional | 可选功能 | 必须有降级策略 |
| Tooling | 代码生成和维护工具 | 不应进入产品运行时 |

不得因为某个库在开发阶段使用，就将它声明为 Runtime Dependency。

### 4.2 依赖准入原则

新增依赖必须满足以下条件：

1. 具有明确的业务或工程用途。
2. 无合理的内建能力可以替代，或引入依赖明显降低长期维护成本。
3. 许可证允许预期的使用和分发方式。
4. 安全风险处于可接受范围。
5. 支持目标浏览器和 JavaScript 运行环境。
6. 不会无必要地扩大 Bundle。
7. 维护状态和更新机制可接受。
8. 不会引入不合理的全局副作用。
9. 不会破坏 Core 与 Adapter 的依赖边界。
10. 可以通过测试验证其使用行为。

### 4.3 依赖必要性评估

依赖评估应比较：

- 自研成本。
- 维护成本。
- 依赖体积。
- 性能影响。
- 安全风险。
- 许可证风险。
- 可替换性。
- 长期维护风险。

不能仅以下载量、GitHub Stars 或短期流行度决定引入。

### 4.4 依赖评分

建议使用以下初始评估维度：

| 维度 | 权重 |
|---|---:|
| 功能必要性 | 20% |
| 维护成熟度 | 15% |
| 安全状况 | 20% |
| 许可证适配 | 15% |
| 运行时性能 | 10% |
| 包体积影响 | 10% |
| 可替换性 | 10% |

评分用于辅助评审，不得替代安全和许可证硬性门禁。

存在不可接受许可证或严重安全风险时，不得通过其他维度的高分抵消。

## 5. 第三方依赖清单

### 5.1 Dependency Manifest

每个直接依赖必须在治理清单中具有明确记录。

建议模型：

```ts
interface DependencyRecord {
  name: string;
  versionRange: string;

  dependencyType:
    | "runtime"
    | "peer"
    | "development"
    | "build"
    | "optional";

  usedBy: string[];

  purpose: string;

  licenseExpression?: string;
  repositoryUrl?: string;

  securityStatus:
    | "unknown"
    | "clear"
    | "review-required"
    | "blocked";

  approvalStatus:
    | "proposed"
    | "approved"
    | "rejected";
}
```

该模型属于治理数据，不要求作为产品运行时 API 导出。

### 5.2 依赖来源

依赖来源必须可追溯：

- 官方 NPM Registry。
- 经批准的私有 Registry。
- 官方源码仓库。
- 经审核的镜像源。
- 明确批准的 Git URL 或 Tarball。

禁止使用来源不明的安装包。

### 5.3 Git 依赖

Git 依赖应谨慎使用。

如果确有必要：

- 必须固定 Commit。
- 必须记录来源仓库。
- 必须检查许可证。
- 必须记录更新策略。
- 必须验证构建产物。
- 不得依赖浮动分支作为正式发布依据。

正式产品依赖优先使用有版本和可验证来源的发布包。

### 5.4 本地路径依赖

本地 Workspace 依赖可以用于 Monorepo 内部开发。

但发布包不得包含指向开发者本地文件系统的依赖路径。

打包验证必须确认依赖已被正确转换为可安装形式。

## 6. 版本锁定与 Lockfile 治理

### 6.1 版本策略

采用以下分层：

| 依赖类型 | 版本策略 |
|---|---|
| 直接依赖 | 明确版本范围 |
| 传递依赖 | 由 Lockfile 锁定解析结果 |
| 官方 Workspace | 统一版本策略或明确内部版本关系 |
| 安全敏感依赖 | 严格控制升级范围 |
| 构建工具 | 固定可复现的依赖解析结果 |

版本范围表达的是允许解析的版本集合，不等于实际使用版本。

### 6.2 Lockfile

Monorepo 必须维护统一 Lockfile。

要求：

1. Lockfile 纳入版本控制。
2. 依赖安装采用锁定模式。
3. CI 不得静默修改 Lockfile。
4. Lockfile 更新必须与依赖变更一起提交。
5. 必须检查异常 Registry 地址和来源变化。
6. 必须检查解析结果是否出现非预期升级。
7. 不允许通过删除 Lockfile 规避依赖冲突。

### 6.3 可复现安装

本地和 CI 环境应采用一致的锁定安装方式。

例如：

```bash
npm ci
```

具体命令必须与选定的包管理器和 Lockfile 类型一致。

### 6.4 版本漂移

以下情况必须触发审查：

- Lockfile 出现大规模无关变更。
- 传递依赖发生重大升级。
- 依赖解析来源改变。
- 相同提交在不同环境得到不同依赖树。
- 包管理器版本变化造成解析结果改变。

## 7. 安全治理

### 7.1 安全风险分类

| 风险类型 | 示例 |
|---|---|
| Known Vulnerability | 已公开漏洞 |
| Malicious Package | 恶意依赖包 |
| Account Compromise | 维护者账户被盗 |
| Dependency Confusion | 依赖混淆 |
| Typosquatting | 相似名称仿冒包 |
| Supply Chain Injection | 构建链路注入 |
| Unmaintained Dependency | 长期无人维护 |
| Unsafe Runtime Behavior | 不安全动态执行或数据处理 |
| Secret Exposure | 敏感信息泄露 |
| Compromised Artifact | 发布产物被篡改 |

### 7.2 漏洞扫描

必须对直接和传递依赖执行漏洞扫描。

扫描结果应包含：

- Package Name。
- Resolved Version。
- Vulnerability ID。
- Severity。
- Affected Range。
- Fixed Version。
- Dependency Path。
- Remediation Status。

漏洞来源应优先使用可信安全公告、CVE、GHSA 和生态系统安全数据库。

### 7.3 漏洞严重等级

建议统一映射：

| 等级 | 处理策略 |
|---|---|
| Critical | 立即阻断发布并启动应急修复 |
| High | 原则上阻断正式发布 |
| Moderate | 评估暴露面并制定修复计划 |
| Low | 纳入常规维护 |
| Informational | 记录和跟踪 |

漏洞评分不能单独决定是否阻断。

还应考虑：

- 是否影响实际使用路径。
- 是否存在可利用入口。
- 是否运行在浏览器环境。
- 是否进入最终发布产物。
- 是否存在可行的缓解措施。

### 7.4 漏洞例外

例外必须记录：

- 漏洞编号。
- 受影响依赖。
- 影响分析。
- 不立即修复的原因。
- 缓解措施。
- 责任人。
- 复查日期。
- 失效条件。

不得使用永久性、无期限的安全例外。

### 7.5 恶意包防护

新增依赖必须核查：

- 包名和维护者。
- 官方仓库和发布来源。
- 安装脚本。
- 生命周期脚本。
- 动态下载行为。
- 混淆代码和异常网络访问。
- 依赖名称相似性。
- 包发布历史。

对于不需要安装脚本的环境，优先使用禁止或限制安装脚本的安装策略；确需执行时必须明确授权。

### 7.6 安装脚本

`preinstall`、`install`、`postinstall` 等脚本必须经过审查。

禁止在安装过程中执行与依赖用途无关的：

- 远程脚本下载。
- 未经授权的系统命令。
- 敏感文件读取。
- 凭据收集。
- 持久化修改。
- 不透明二进制下载。

### 7.7 敏感信息

禁止将以下内容提交到 Repository 或 NPM 包：

- Registry Token。
- 发布凭据。
- 私钥。
- API Secret。
- 用户数据。
- 内部服务凭据。
- 未公开的安全配置。

应采用 Secret Scanner 和发布前敏感信息检查。

## 8. 开源许可证治理

### 8.1 许可证审查目标

所有直接和传递依赖必须具有可识别的许可证信息，或被标记为待审查。

许可证治理必须考虑：

- 源码使用。
- 二进制分发。
- NPM Package 分发。
- 修改和再分发。
- 版权声明。
- NOTICE 文件。
- 许可证文本保留。
- 专利授权和相关限制。

### 8.2 许可证分类

以下仅作为初始风险分类，最终必须依据具体许可证文本和分发方式判断。

| 类别 | 示例 | 初始策略 |
|---|---|---|
| Permissive | MIT、BSD-2-Clause、BSD-3-Clause、ISC | 通常可接受 |
| Permissive with Patent Terms | Apache-2.0 | 通常可接受，保留相关义务 |
| Weak Copyleft | MPL-2.0、LGPL 系列 | 需要专项审查 |
| Strong Copyleft | GPL 系列 | 默认阻断，除非完成法律评估 |
| Network Copyleft | AGPL 系列 | 默认阻断，专项评估 |
| Proprietary | 商业许可证 | 必须取得适当授权 |
| Unknown | 未知或无法确认 | 阻断正式发布 |

该分类不是法律结论。许可证名称相似并不代表义务相同。

### 8.3 MIT 与 BSD

采用 MIT 或 BSD 许可证的依赖，通常需要：

- 保留版权声明。
- 保留许可证文本。
- 遵守相应免责声明要求。

不得因依赖已经被打包或压缩，就省略其许可证义务。

### 8.4 Apache-2.0

使用 Apache-2.0 依赖时，应检查：

- LICENSE。
- NOTICE（如适用）。
- 修改文件的相关声明。
- 专利授权条款。
- 相关再分发要求。

### 8.5 Copyleft 许可证

对于 GPL、AGPL、LGPL 等许可证，必须根据实际使用、链接方式、修改情况和分发模式进行专项审查。

不得仅凭“它是一个 NPM 包”就断言其许可证一定兼容或不兼容。

未完成评估前，不得将此类依赖纳入正式发布产物。

### 8.6 License Expression

许可证应尽可能采用 SPDX 表达式记录。

例如：

```text
MIT
Apache-2.0
BSD-3-Clause
MIT OR Apache-2.0
```

复合表达式必须保留其真实逻辑关系，不得随意拆解或简化。

### 8.7 许可证文件归档

发布时应根据适用许可证义务生成：

- LICENSE。
- THIRD_PARTY_LICENSES。
- NOTICE（如适用）。
- 第三方组件清单。

具体文件名可以由发布规范统一，但内容必须完整、可追溯。

## 9. 传递依赖治理

### 9.1 传递依赖可见性

不能只审查 `package.json` 中的直接依赖。

必须能够追溯传递依赖链：

```text
Official Package
    |
    v
Direct Dependency
    |
    v
Transitive Dependency
    |
    v
Resolved Artifact
```

### 9.2 依赖树审计

应定期检查：

- 重复依赖。
- 多版本并存。
- 已废弃依赖。
- 无维护依赖。
- 不必要的大型依赖。
- 未使用依赖。
- 许可证未知依赖。
- 存在漏洞的传递依赖。

### 9.3 重复依赖

允许多个版本共存，但必须评估：

- Bundle 增长。
- 运行时重复代码。
- 类型冲突。
- 全局状态重复。
- 兼容性差异。
- 安全修复成本。

不得为减少版本数量而强制覆盖不兼容依赖。

### 9.4 Override 与 Resolution

使用 NPM Overrides 或其他包管理器等效机制时：

1. 必须记录原因。
2. 必须说明覆盖范围。
3. 必须验证 API 和行为兼容。
4. 必须有测试证据。
5. 必须跟踪上游修复。
6. 不能无限期保留临时覆盖。

## 10. 依赖维护与更新

### 10.1 更新分类

| 更新类型 | 处理策略 |
|---|---|
| Security Update | 优先修复 |
| Patch Update | 自动化验证后更新 |
| Minor Update | 评估新增功能和行为变化 |
| Major Update | 专项迁移评审 |
| Abandoned Dependency | 评估替换 |
| License Change | 重新审查 |

### 10.2 更新频率

建议：

- Critical/High 漏洞：发现后立即评估。
- 安全扫描：每次 PR 和正式发布执行。
- 常规依赖检查：至少每周一次。
- 依赖健康度审查：至少每季度一次。

具体频率可以根据项目规模调整，但不能完全依赖人工偶发检查。

### 10.3 自动更新

Dependabot、Renovate 或其他依赖更新工具可以用于：

- 创建更新 PR。
- 识别安全公告。
- 分组低风险更新。
- 生成变更摘要。
- 自动触发测试。

自动合并只能用于风险明确、验证充分的低风险更新。

安全风险较高或涉及 Major 更新时必须人工审核。

### 10.4 依赖替换

依赖替换应评估：

- 功能覆盖。
- API 迁移。
- 输出行为。
- 性能差异。
- 许可证变化。
- 包体积。
- 维护状态。
- 迁移成本。

不能仅因替代库体积更小就认定替换成功。

## 11. 构建供应链安全

### 11.1 构建输入

构建过程必须能够追踪：

- Git Commit。
- Source Tree。
- Node.js Version。
- Package Manager Version。
- Lockfile Hash。
- Build Tool Versions。
- Build Configuration。
- Environment Configuration。
- Build Command。
- Build Artifact Hash。

### 11.2 构建隔离

CI 构建应使用隔离环境。

要求：

- 不使用开发者本地凭据。
- 最小化 CI Token 权限。
- 不向不可信 PR 暴露发布凭据。
- 发布凭据仅在发布阶段注入。
- 限制构建脚本的外部访问。
- 保护主分支和发布分支。

### 11.3 Artifact Integrity

构建产物应计算内容哈希。

建议：

- SHA-256。
- 构建清单。
- Package Tarball Hash。
- SBOM 与产物关联。
- 发布前后产物完整性验证。

### 11.4 Provenance

正式发布应逐步建立构建来源证明。

至少记录：

- 源码提交。
- 构建工作流。
- 构建环境。
- 构建产物。
- 发布 Package。
- 产物与源码之间的关联。

当工具链支持时，可以采用标准化的 Build Provenance 和签名机制。

不得仅凭一份普通 JSON 清单宣称构建产物已获得密码学证明。

## 12. SBOM 软件物料清单

### 12.1 目标

SBOM（Software Bill of Materials）用于记录发布软件包含的第三方组件及其关系。

SBOM 应覆盖：

- 官方 Package。
- 直接依赖。
- 传递依赖。
- 相关许可证。
- 组件版本。
- 来源信息。
- 已知漏洞状态（如生成工具支持）。

### 12.2 格式

建议优先考虑：

- SPDX。
- CycloneDX。

V1.0 可以选择其中一种作为正式发布格式，另一种作为后续扩展。

不得在没有必要的情况下同时维护两套互相矛盾的人工清单。

### 12.3 生成时机

至少在以下时机生成：

1. Release Candidate。
2. Stable Release。
3. 重要安全修复发布。

SBOM 必须与具体 Package 版本和产物关联。

### 12.4 SBOM 质量

必须检查：

- 组件名称。
- 组件版本。
- 许可证。
- 依赖关系。
- 生成时间。
- 生成工具版本。
- 对应产物身份。

未知字段应明确标记，不得伪造完整性。

## 13. NPM 发布包安全

### 13.1 Package 内容检查

发布前必须检查：

- `files` 配置。
- `exports`。
- `package.json`。
- LICENSE。
- NOTICE（如适用）。
- 类型声明。
- 构建产物。
- Source Map 策略。
- 测试文件。
- 临时文件。
- 本地路径。
- Secret 和环境配置。

### 13.2 发布包最小化

不应将以下内容默认放入正式 Package：

- 完整测试数据。
- 本地缓存。
- 临时构建文件。
- 私有凭据。
- 内部开发脚本。
- 无必要的源码工程配置。
- 无关文档草稿。

### 13.3 Tarball 检查

必须通过真实打包产物检查，而不是仅检查源码目录。

示例：

```bash
npm pack --dry-run
```

正式验证还应生成实际 Tarball，并在隔离的 Consumer Fixture 中安装和运行。

### 13.4 安装脚本和产物行为

发布 Package 应尽可能避免安装阶段执行复杂脚本。

浏览器运行时包不应要求消费者执行与浏览器功能无关的原生编译步骤。

## 14. 供应链风险响应

### 14.1 响应流程

```text
Risk Detection
      |
      v
Impact Assessment
      |
      v
Severity Classification
      |
      v
Containment
      |
      v
Remediation
      |
      v
Verification
      |
      v
Release / Disclosure
      |
      v
Post-incident Review
```

### 14.2 事件类型

包括：

- 已发布依赖存在严重漏洞。
- 依赖包被确认遭到恶意篡改。
- 发布凭据泄露。
- NPM Package 被未授权发布。
- Lockfile 被恶意修改。
- 构建工作流遭到入侵。
- 发布产物与预期源码不一致。

### 14.3 应急措施

根据事件性质，可以采取：

- 暂停相关发布。
- 撤销或轮换凭据。
- 锁定受影响依赖版本。
- 回退依赖。
- 替换依赖。
- 发布修复版本。
- 对外发布安全公告。
- 审查历史发布产物。

对于已公开发布的 Package，不能仅依赖删除或撤回旧版本解决风险。

### 14.4 事件记录

安全事件必须记录：

- 发现时间。
- 影响版本。
- 影响 Package。
- 风险等级。
- 依赖路径。
- 修复措施。
- 验证结果。
- 后续预防措施。

## 15. 依赖治理自动化

### 15.1 自动化能力

| 能力 | 自动化要求 |
|---|---|
| Dependency Inventory | 必须 |
| Lockfile Validation | 必须 |
| Vulnerability Scan | 必须 |
| License Scan | 必须 |
| Secret Scan | 必须 |
| Dependency Diff | 必须 |
| SBOM Generation | Release 阶段必须 |
| Artifact Integrity | Release 阶段必须 |
| Provenance | 逐步建立 |
| Dependency Health | 定期执行 |

### 15.2 CI 门禁

建议分为：

**Pull Request**

- 检查依赖新增和升级。
- 执行漏洞扫描。
- 执行许可证扫描。
- 检查 Lockfile。
- 执行 Secret Scan。

**Main Branch**

- 执行完整依赖审计。
- 生成依赖报告。
- 检查传递依赖变化。

**Release Candidate**

- 生成 SBOM。
- 执行许可证完整性检查。
- 执行 Tarball 审计。
- 检查构建产物哈希。

**Stable Release**

- 验证发布来源。
- 验证发布产物。
- 归档 SBOM 和安全报告。
- 检查发布权限和凭据使用记录。

### 15.3 误报治理

扫描工具的结果可能存在误报。

必须保留：

- 原始扫描结果。
- 人工复核结论。
- 例外审批记录。
- 复查日期。

不得直接关闭扫描规则来消除误报。

## 16. 质量指标

建议跟踪以下指标：

| 指标 | 含义 |
|---|---|
| Direct Dependency Count | 直接依赖数量 |
| Transitive Dependency Count | 传递依赖数量 |
| Vulnerability Count | 漏洞数量 |
| Critical/High Vulnerability Count | 高风险漏洞数量 |
| Unknown License Count | 未知许可证数量 |
| Unmaintained Dependency Count | 无维护依赖数量 |
| Duplicate Dependency Ratio | 重复依赖比例 |
| Dependency Update Lag | 依赖更新延迟 |
| SBOM Coverage | SBOM 覆盖率 |
| Dependency Remediation Time | 风险修复时间 |

不得将依赖数量越少直接等同于安全性越高。

质量指标应结合实际风险和依赖用途解释。

## 17. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| DSC-001 | 建立统一依赖治理架构 | P0 |
| DSC-002 | 明确依赖分类 | P0 |
| DSC-003 | 新增直接依赖必须经过评估 | P0 |
| DSC-004 | 依赖具有明确用途 | P0 |
| DSC-005 | 依赖来源可追溯 | P0 |
| DSC-006 | Git 依赖固定 Commit | P1 |
| DSC-007 | 建立 Dependency Manifest | P1 |
| DSC-008 | 区分 Runtime 与 Development Dependency | P0 |
| DSC-009 | 区分 Peer 与 Optional Dependency | P0 |
| DSC-010 | 维护统一 Lockfile | P0 |
| DSC-011 | CI 使用锁定安装模式 | P0 |
| DSC-012 | Lockfile 变更接受审查 | P0 |
| DSC-013 | 检查依赖来源异常 | P0 |
| DSC-014 | 执行直接依赖漏洞扫描 | P0 |
| DSC-015 | 执行传递依赖漏洞扫描 | P0 |
| DSC-016 | 漏洞具有严重等级 | P0 |
| DSC-017 | Critical 风险阻断发布 | P0 |
| DSC-018 | High 风险具有明确处理策略 | P0 |
| DSC-019 | 安全例外具有期限 | P0 |
| DSC-020 | 审查安装生命周期脚本 | P0 |
| DSC-021 | 执行恶意依赖风险检查 | P1 |
| DSC-022 | 执行 Secret Scan | P0 |
| DSC-023 | 直接依赖许可证可识别 | P0 |
| DSC-024 | 传递依赖许可证可识别 | P0 |
| DSC-025 | 未知许可证阻断正式发布 | P0 |
| DSC-026 | Copyleft 依赖经过专项审查 | P0 |
| DSC-027 | 许可证义务文件得到保留 | P0 |
| DSC-028 | 生成第三方许可证清单 | P0 |
| DSC-029 | 检查重复依赖 | P1 |
| DSC-030 | Override 有审查和验证记录 | P1 |
| DSC-031 | 建立依赖更新策略 | P0 |
| DSC-032 | 安全更新具有优先处理机制 | P0 |
| DSC-033 | 构建输入可追溯 | P0 |
| DSC-034 | 发布凭据与普通构建隔离 | P0 |
| DSC-035 | 构建产物具有完整性哈希 | P0 |
| DSC-036 | 正式版本生成 SBOM | P0 |
| DSC-037 | SBOM 与 Package 版本关联 | P0 |
| DSC-038 | 发布 Tarball 经过审计 | P0 |
| DSC-039 | 发布包不包含敏感信息 | P0 |
| DSC-040 | 供应链风险具有响应流程 | P0 |

## 18. 分阶段实施计划

### Phase 1：依赖基线

交付：

- 依赖分类规范。
- Dependency Manifest。
- Lockfile 治理。
- 新增依赖评审模板。
- 来源追踪。

重点验收 DSC-001～013。

### Phase 2：安全扫描

交付：

- 漏洞扫描。
- 传递依赖审计。
- Secret Scan。
- 安全例外机制。
- 恶意包审查规则。

重点验收 DSC-014～022。

### Phase 3：许可证治理

交付：

- SPDX 识别。
- 许可证扫描。
- Copyleft 审查。
- 第三方许可证归档。
- 许可证发布门禁。

重点验收 DSC-023～030。

### Phase 4：供应链验证

交付：

- 依赖更新流程。
- 构建来源追踪。
- Artifact Hash。
- SBOM 生成。
- NPM Tarball 审计。

重点验收 DSC-031～039。

### Phase 5：风险响应

交付：

- 安全事件响应流程。
- 漏洞修复记录。
- 发布阻断策略。
- 供应链风险报告。
- 定期依赖健康审查。

重点验收 DSC-040。

## 19. 禁止事项

1. 禁止无明确用途引入第三方依赖。
2. 禁止正式发布使用来源不明的依赖。
3. 禁止绕过 Lockfile 进行不可追溯安装。
4. 禁止忽略传递依赖漏洞。
5. 禁止以工具误报为由直接关闭安全扫描。
6. 禁止未经审查引入许可证未知的依赖。
7. 禁止忽略第三方许可证声明和 NOTICE 义务。
8. 禁止将开发工具误打包为运行时依赖。
9. 禁止在安装脚本中执行无关或不透明操作。
10. 禁止将发布凭据暴露给不可信构建任务。
11. 禁止把未经验证的 SBOM 当作完整供应链证明。
12. 禁止发布包含敏感信息的 NPM Tarball。
13. 禁止无限期保留安全例外。
14. 禁止未经验证强制覆盖不兼容传递依赖。

## 20. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-DSC-001 | 依赖分类 | Runtime、Peer、Development、Build、Optional |
| ADR-DSC-002 | 依赖锁定 | Monorepo 单一 Lockfile |
| ADR-DSC-003 | 安全扫描 | 直接和传递依赖均扫描 |
| ADR-DSC-004 | 许可证策略 | SPDX 识别与风险分级 |
| ADR-DSC-005 | 未知许可证 | 正式发布阻断 |
| ADR-DSC-006 | SBOM | Stable Release 必须生成 |
| ADR-DSC-007 | 构建完整性 | Artifact Hash + 来源追踪 |
| ADR-DSC-008 | 供应链响应 | 建立漏洞和恶意依赖应急流程 |

上述决策为 Proposed，正式冻结前需要结合实际 Package 依赖树、所选扫描工具和许可证清单验证。

## 21. 规范冻结建议

建议将以下内容作为 V1.0 基线：

1. 所有直接依赖必须有明确用途和来源。
2. Monorepo 使用统一 Lockfile。
3. 直接依赖和传递依赖均纳入安全扫描。
4. 未知许可证不得进入正式发布产物。
5. 所有第三方许可证义务必须得到履行。
6. 安全例外必须具备期限和复查机制。
7. Stable Release 必须生成 SBOM。
8. NPM Tarball 必须经过内容审计。
9. 发布凭据必须与普通构建隔离。
10. 构建产物必须具备可追溯的完整性信息。

**当前规范状态：V1.0 / Proposed。**

本规范描述目标治理体系，不代表已经完成漏洞扫描、许可证审计、SBOM 生成或供应链安全验证。

---

## 22. 后续规范

GAQ-10 系列共规划 10 篇。

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-10-01 | 产品工程总体架构与工程治理基线规范 | 已生成 |
| GAQ-10-02 | Monorepo、Package 边界与依赖治理规范 | 已生成 |
| GAQ-10-03 | 构建系统、编译配置与产物治理规范 | 已生成 |
| GAQ-10-04 | TypeScript 类型体系与 API 声明治理规范 | 已生成 |
| GAQ-10-05 | 公共 API、导出策略与兼容性治理规范 | 已生成 |
| GAQ-10-06 | 依赖安全、许可证与供应链治理规范 | 已生成 |
| GAQ-10-07 | 文档体系、开发者体验与示例工程规范 | 待生成 |
| GAQ-10-08 | CI/CD、自动化质量门禁与工程工作流规范 | 待生成 |
| GAQ-10-09 | 版本管理、变更日志与发布流程规范 | 待生成 |
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 待生成 |

**系列进度：已生成 6/10 篇，剩余 4 篇。**

下一篇：**GAQ-10-07《文档体系、开发者体验与示例工程规范》**。