# GAQ-10-07：文档体系、开发者体验与示例工程规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-07 |
| 文档名称 | 文档体系、开发者体验与示例工程规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | 产品文档、API Reference、教程、示例工程、开发者门户 |
| 上游规范 | GAQ-10-01 至 GAQ-10-06、GAQ-08 |
| 下游规范 | GAQ-10-08、GAQ-10-09、GAQ-10-10 |

---

## 1. 目的

本规范建立 Generative Geometric Art Engine 的统一文档体系、开发者体验和示例工程治理机制。

文档不是源码的附属说明，而是产品公共 API、架构决策、使用方式和工程能力的重要交付组成。

本规范重点解决：

1. 文档结构分散，缺少统一信息架构。
2. 架构规范、开发指南和 API Reference 边界不清。
3. 文档描述与实际 API、实现和版本不一致。
4. 用户难以从安装快速进入第一个可运行示例。
5. 示例代码不能独立运行或长期失效。
6. 不同 Package 的文档缺少一致性。
7. 开发者遇到问题时缺少可定位、可复现的诊断信息。
8. 文档更新未纳入工程质量门禁。

目标是建立从首次接触、安装、学习、集成、扩展到问题诊断的完整开发者体验。

## 2. 设计原则

### 2.1 文档即产品交付

每个正式发布的 Package 必须具备相应文档。

API 文档、使用指南和迁移指南属于正式交付物。

### 2.2 单一事实来源

同一 API 的参数、返回值、错误和生命周期语义不得在多个文档中分别维护不同版本。

优先从 TypeScript 声明、API 注释、Schema 和正式规范生成基础文档。

### 2.3 由浅入深

开发者应能沿着清晰路径学习：

```text
Introduction
    |
    v
Installation
    |
    v
Quick Start
    |
    v
Core Concepts
    |
    v
Guides
    |
    v
API Reference
    |
    v
Advanced Topics
    |
    v
Troubleshooting
```

### 2.4 示例优先

复杂概念必须提供可运行示例。

示例应展示真实 API 的正确使用方式，而不是为了展示效果而绕过正式契约。

### 2.5 版本一致

每份文档必须明确适用版本或版本范围。

正式发布文档不得默认混用不同主版本 API。

## 3. 文档体系总体架构

### 3.1 文档分类

| 文档类别 | 目标 | 主要读者 |
|---|---|---|
| Product Documentation | 产品整体介绍 | 所有用户 |
| Getting Started | 安装和快速入门 | 新用户 |
| Concepts | 核心概念解释 | 应用开发者 |
| Guides | 具体功能操作 | 应用开发者 |
| API Reference | 公共 API 契约 | 开发者 |
| Architecture | 系统架构 | 架构师和贡献者 |
| Extension Guide | 扩展开发 | 插件开发者 |
| Examples | 可运行示例 | 所有开发者 |
| Migration Guide | 版本迁移 | 现有用户 |
| Troubleshooting | 问题定位 | 所有用户 |
| Contribution Guide | 参与项目开发 | 贡献者 |
| Governance | 质量和工程治理 | 维护者 |

### 3.2 文档分层

建议采用四层信息架构：

**L1：用户入口层**

- Introduction
- Features
- Installation
- Quick Start

**L2：学习与使用层**

- Concepts
- Guides
- Tutorials
- Examples

**L3：技术参考层**

- API Reference
- Architecture
- Extension API
- Compatibility

**L4：工程治理层**

- Contribution
- Development
- Testing
- Release
- Security
- ADR

### 3.3 文档导航

文档门户必须提供：

- 全局导航。
- 侧边目录。
- 页面目录。
- 版本切换。
- 搜索。
- 代码复制。
- 页面锚点。
- 上一篇/下一篇导航。
- 文档反馈入口。

不要求 V1.0 同时实现所有高级交互，但核心导航和搜索必须可用。

## 4. 文档目录规范

### 4.1 推荐目录

```text
docs/
├── index.md
├── introduction/
│   ├── overview.md
│   ├── features.md
│   └── architecture-overview.md
│
├── getting-started/
│   ├── installation.md
│   ├── quick-start.md
│   ├── first-scene.md
│   └── troubleshooting.md
│
├── concepts/
│   ├── engine.md
│   ├── scene-model.md
│   ├── semantic-layers.md
│   ├── render-graph.md
│   ├── renderer.md
│   ├── resources.md
│   └── extensions.md
│
├── guides/
│   ├── geometry.md
│   ├── pattern.md
│   ├── layout.md
│   ├── motion.md
│   ├── color.md
│   ├── material.md
│   ├── rendering.md
│   ├── workers.md
│   └── performance.md
│
├── integrations/
│   ├── vanilla-js.md
│   ├── react.md
│   ├── vue.md
│   └── web-components.md
│
├── extensions/
│   ├── overview.md
│   ├── plugin-development.md
│   ├── preset-development.md
│   └── renderer-extension.md
│
├── api/
│   ├── core/
│   ├── react/
│   ├── vue/
│   └── elements/
│
├── migration/
│
├── troubleshooting/
│
├── contribution/
│
└── governance/
```

该目录为目标结构，允许根据文档工具调整物理组织，但必须保持逻辑分类一致。

### 4.2 规范目录

工程规范继续采用独立目录：

```text
specs/
└── GAQ/
    ├── GAQ-00/
    ├── GAQ-01/
    ├── GAQ-02/
    ├── GAQ-03/
    ├── GAQ-04/
    ├── GAQ-05/
    ├── GAQ-06/
    ├── GAQ-07/
    ├── GAQ-08/
    ├── GAQ-09/
    └── GAQ-10/
```

GAQ 规范是工程治理依据，不应直接替代面向普通用户的产品文档。

### 4.3 文档命名

建议采用：

- 文件名：`kebab-case.md`
- 目录名：`kebab-case`
- 标题：清晰、具体、描述性。
- API 页面：遵循 Package 和模块分类。
- 架构文档：明确版本和适用范围。

避免使用无语义名称，例如：

```text
misc.md
other.md
temp.md
new-doc.md
```

## 5. 文档元数据与状态

### 5.1 文档元数据

每份正式文档应具备基本元数据：

```yaml
---
title: Scene Model
description: Understand the scene model and its relationships.
version: 1.0
status: stable
category: concepts
package: "@regalpine/generative-art"
lastReviewed: 2026-12-09
---
```

字段可以按文档类型扩展。

### 5.2 文档状态

| 状态 | 含义 |
|---|---|
| Draft | 草稿 |
| Review | 审核中 |
| Stable | 正式文档 |
| Deprecated | 已弃用 |
| Archived | 归档 |

文档状态与 API 稳定性状态必须分离。

例如，某个 API 可以是 Experimental，而其介绍文档本身是 Stable。

### 5.3 文档适用版本

文档必须说明：

- 对应 Package。
- 对应版本。
- 适用环境。
- 相关依赖版本。
- 是否属于 Experimental 能力。

不能只在文档首页标注版本，而忽略页面中的实际兼容范围。

## 6. 内容写作规范

### 6.1 文档结构

技术文档建议采用：

1. 目的。
2. 适用范围。
3. 前置条件。
4. 核心概念。
5. 操作或实现步骤。
6. 示例。
7. 约束和边界。
8. 常见问题。
9. 相关链接。

不是所有页面都必须机械地包含所有章节，应根据文档类型选择。

### 6.2 术语一致性

以下术语必须保持一致：

- Engine。
- Runtime。
- Scene。
- Scene Graph。
- Render Graph。
- Renderer。
- Semantic Pipeline。
- Geometry。
- Pattern。
- Layout。
- Motion。
- Color。
- Material。
- Preset。
- Plugin。
- Extension。

禁止在没有明确映射关系时将 Scene Graph 与 Render Graph 混用。

### 6.3 规范与建议的区分

文档必须区分：

- 必须执行的要求。
- 推荐的最佳实践。
- 可选能力。
- 实验性能力。
- 当前不支持的能力。

避免将建议描述成强制约束，也不能把尚未实现的设计描述成现有能力。

### 6.4 技术示例

示例必须：

- 与对应版本 API 一致。
- 具有必要的上下文。
- 不省略影响运行结果的关键步骤。
- 使用正确的资源释放方式。
- 说明适用环境。
- 不依赖未公开的内部模块。

### 6.5 图片与可视化

适合采用可视化的内容包括：

- 六层语义体系。
- Scene Graph。
- Render Graph。
- Runtime 生命周期。
- Worker 消息流程。
- Renderer 选择流程。
- 插件生命周期。
- 资源所有权关系。

图示必须有标题、说明和维护责任。

图示与文字描述冲突时，应以经过审核的正式契约为准，并及时修复冲突。

## 7. API Reference 生成规范

### 7.1 数据来源

API Reference 应优先从以下信息生成：

- TypeScript Public Declaration。
- TSDoc/JSDoc 注释。
- Public API Export Manifest。
- Event Schema。
- Error Code Registry。

不得从内部源码目录无差别扫描并公开所有符号。

### 7.2 API 页面结构

每个 API 页面至少包含：

- 名称。
- 所属 Package。
- 导入方式。
- 稳定性等级。
- 类型签名。
- 参数。
- 返回值。
- 错误。
- 使用示例。
- 生命周期。
- 资源所有权（适用时）。
- 兼容性信息。

### 7.3 API 与实现一致性

文档构建必须检查：

- API 是否存在。
- 导入路径是否有效。
- 类型是否存在。
- 参数是否一致。
- Deprecated 标记是否同步。
- 示例是否使用有效导出。

生成工具不能验证的行为语义必须经过人工评审。

### 7.4 API 文档版本化

不同 MAJOR 版本的 API Reference 必须能够独立访问。

旧版本文档不应被新版本内容无提示覆盖。

## 8. Getting Started 与快速入门

### 8.1 用户学习路径

新用户必须能够通过短路径完成：

1. 安装 Package。
2. 创建 Engine。
3. 创建或加载 Scene。
4. 配置 Renderer。
5. 执行渲染。
6. 正确释放资源。

### 8.2 Quick Start

快速入门必须：

- 使用最小必要依赖。
- 不要求先理解全部架构。
- 明确运行环境。
- 给出完整安装命令。
- 提供可复制代码。
- 给出预期结果。
- 说明清理方式。

### 8.3 第一个场景

建议提供独立的 First Scene 教程。

内容包括：

- Engine 初始化。
- Scene 创建。
- Geometry 创建。
- Pattern 或 Layout 配置。
- Color 与 Material 应用。
- Renderer 选择。
- 渲染和生命周期管理。

教程应体现六层语义体系，但不应将全部层都设为入门前置知识。

## 9. 核心概念文档

必须覆盖以下概念。

| 概念 | 解释重点 |
|---|---|
| Engine | 产品入口和能力边界 |
| Runtime | 生命周期和执行协调 |
| Semantic Pipeline | 六层语义执行关系 |
| Scene Model | 场景领域模型 |
| Scene Graph | 节点层级关系 |
| Render Graph | 渲染依赖和执行组织 |
| Renderer | 后端抽象和能力 |
| Worker | 并行计算和消息传输 |
| Resource Management | 资源所有权与回收 |
| Extensions | Preset、Plugin 和 Extension |
| Quality Control | 性能预算和自适应质量 |

概念文档应解释“是什么、为什么存在、与相邻概念有什么区别”。

具体 API 调用应链接到 API Reference，不应将概念文档写成冗长的函数清单。

## 10. 使用指南与教程

### 10.1 Guides

Guides 以解决具体任务为中心。

例如：

- 创建几何图形。
- 生成重复图案。
- 实现空间布局。
- 创建时间驱动运动。
- 构建色彩系统。
- 使用材质。
- 选择 Renderer。
- 启用 Worker。
- 控制性能预算。
- 创建 Preset。
- 开发 Plugin。

### 10.2 Tutorials

Tutorial 应包含完整任务链路。

推荐教程：

- 从零创建生成式几何作品。
- 创建可复用 Pattern Preset。
- 构建动画场景。
- 为不同 Renderer 适配同一 Scene。
- 开发一个基础 Extension。

### 10.3 教程验收

教程必须能够由未参与教程编写的开发者按照步骤完成。

不得依赖作者未写出的本地环境、隐式配置或私有文件。

## 11. Framework Integration 文档

### 11.1 Vanilla JavaScript

必须提供不依赖 UI 框架的基础集成教程。

它是 Core API 的基础消费者示例。

### 11.2 React

React 文档必须覆盖：

- 安装。
- Provider。
- Hooks。
- Engine 所有权。
- Strict Mode。
- 生命周期。
- SSR/Hydration。
- 容器尺寸适配。
- 错误处理。
- 资源释放。

### 11.3 Vue

Vue 文档必须覆盖：

- 安装。
- provide/inject。
- Composables。
- shallowRef 和 markRaw 使用边界。
- 生命周期。
- KeepAlive。
- SSR/Hydration。
- 配置响应式更新。
- 资源释放。

### 11.4 Web Component

Web Component 文档必须覆盖：

- 显式注册。
- 自动注册入口。
- Attributes 与 Properties。
- Custom Events。
- Shadow DOM。
- CSS Parts。
- 生命周期。
- SSR 限制。
- 显式 dispose。

### 11.5 跨框架一致性

各框架文档必须解释同一 Core 概念，不应产生不同的生命周期、所有权和错误语义。

## 12. 示例工程治理

### 12.1 示例分类

| 分类 | 目标 |
|---|---|
| Basic | 最小使用示例 |
| Feature | 单项功能展示 |
| Integration | 框架集成 |
| Advanced | 高级场景 |
| Performance | 性能优化 |
| Extension | 插件和扩展开发 |
| Showcase | 综合视觉作品 |

### 12.2 推荐目录

```text
examples/
├── vanilla/
│   ├── basic/
│   ├── geometry/
│   ├── patterns/
│   ├── animation/
│   └── advanced/
│
├── react/
│   ├── basic/
│   ├── scene-editor/
│   └── animation/
│
├── vue/
│   ├── basic/
│   └── scene-editor/
│
├── web-components/
│   ├── basic/
│   └── integration/
│
├── extensions/
│   ├── preset/
│   ├── plugin/
│   └── renderer/
│
└── showcase/
```

实际目录可以调整，但每个示例必须具有独立身份和维护责任。

### 12.3 Example Manifest

```ts
interface ExampleManifest {
  id: string;
  title: string;
  description: string;

  category:
    | "basic"
    | "feature"
    | "integration"
    | "advanced"
    | "performance"
    | "extension"
    | "showcase";

  framework: "vanilla" | "react" | "vue" | "web-components";

  packageDependencies: Record<string, string>;

  entry: string;

  expectedBehavior: string;
}
```

### 12.4 示例独立性

每个示例必须：

- 能够独立安装或通过统一工作区运行。
- 声明所需依赖。
- 不依赖其他示例的运行状态。
- 不引用开发者本地绝对路径。
- 不依赖隐藏环境变量。
- 具有明确入口。
- 具有可验证结果。

### 12.5 示例复杂度

示例应保持单一教学目标。

不应将所有功能塞入一个大型 Showcase，然后要求新用户通过阅读完整工程学习 API。

### 12.6 示例版本

示例必须与目标 Package 版本保持一致。

正式发布示例不得依赖尚未发布的 API，除非明确标注为开发预览。

## 13. 示例自动化验证

### 13.1 示例测试

示例至少应进行：

- 安装验证。
- Type Check。
- Build。
- 启动验证。
- 基础运行验证。

对于视觉示例，还应考虑：

- 页面加载。
- Canvas 创建。
- Renderer 初始化。
- 首帧执行。
- 资源释放。
- 视觉回归。

### 13.2 示例分类测试策略

| 示例类型 | 验证方式 |
|---|---|
| Basic | 完整自动化验证 |
| Feature | 构建与功能验证 |
| Integration | 框架测试与浏览器测试 |
| Advanced | 关键路径测试 |
| Performance | 指标基线与趋势 |
| Extension | Contract Test |
| Showcase | 构建、加载和视觉检查 |

### 13.3 视觉结果

Showcase 可以提供截图、录屏或在线演示。

这些内容必须与实际运行版本对应。

禁止使用与示例实现无关的图片冒充真实运行结果。

## 14. 开发者体验（DX）

### 14.1 DX 目标

开发者体验覆盖：

- 安装成本。
- 首次成功时间。
- API 可发现性。
- 错误可理解性。
- 文档可搜索性。
- 示例可运行性。
- 调试便利性。
- 升级迁移成本。

### 14.2 DX 设计要求

1. 提供清晰的安装命令。
2. 提供最短可运行路径。
3. 提供稳定的 API 命名。
4. 提供结构化错误信息。
5. 提供可复制示例。
6. 提供必要的诊断信息。
7. 提供版本迁移指南。
8. 减少无意义的配置步骤。
9. 避免强制依赖某种开发框架。
10. 保持 Core API 与 Adapter API 的清晰边界。

### 14.3 错误信息

错误信息应包含：

- 错误代码。
- 简明描述。
- 所属模块。
- 相关对象或操作。
- 是否可恢复。
- 建议处理方式。
- 相关文档链接（适用时）。

不应把内部堆栈或底层 GPU 错误原样作为唯一用户提示。

### 14.4 调试模式

可考虑提供开发模式诊断能力：

- Runtime 状态。
- Renderer 信息。
- Capability 信息。
- Frame Timing。
- Worker 状态。
- Resource 统计。
- Pipeline Trace。
- 最近错误。

诊断数据必须遵循隐私和资源安全边界。

## 15. 文档工具链

### 15.1 工具选型原则

文档工具必须满足：

- Markdown 支持。
- TypeScript API 文档集成。
- 代码高亮。
- 搜索。
- 版本化。
- 静态构建。
- 主题可定制。
- CI 自动验证。
- 可部署到静态托管环境。

具体文档框架不在本规范中冻结。

候选工具应通过小规模 PoC 比较维护成本、构建速度和 API 文档能力。

### 15.2 工具链组成

| 组件 | 职责 |
|---|---|
| Markdown Processor | Markdown 解析 |
| Documentation Site Generator | 文档站点构建 |
| API Generator | API Reference 生成 |
| Code Highlighter | 代码高亮 |
| Search Engine | 文档搜索 |
| Link Checker | 链接检查 |
| Example Validator | 示例验证 |
| Version Manager | 文档版本管理 |
| Deployment Pipeline | 文档发布 |

### 15.3 Markdown 规范

建议：

- UTF-8 编码。
- 文件名 kebab-case。
- 标题层级连续。
- 代码块声明语言。
- 表格字段含义明确。
- 链接使用相对路径或正式 URL。
- 图片使用受版本控制的资源路径。
- 避免过长页面和重复说明。

### 15.4 文档构建

文档构建必须能够检测：

- 无效 Markdown。
- 无效内部链接。
- 缺失图片。
- 错误锚点。
- API 页面生成失败。
- 示例引用失效。
- 未知文档状态。
- 不合法元数据。

## 16. 文档版本与变更治理

### 16.1 文档版本策略

文档版本应与 Package 版本建立明确关联。

建议：

- 主版本分支：保留不同 MAJOR 文档。
- 当前稳定版本：默认访问。
- 预发布文档：单独标识。
- 归档文档：保留历史访问能力。

### 16.2 文档变更分类

| 变更 | 处理方式 |
|---|---|
| 拼写修正 | 普通文档更新 |
| 示例修复 | 重新执行示例验证 |
| API 变化 | 与 API 变更同步 |
| 行为语义变化 | 必须重新审查 |
| 架构变化 | 更新概念与架构文档 |
| 重大版本迁移 | 提供 Migration Guide |

### 16.3 文档评审

以下变更必须接受技术审查：

- 公共 API 文档。
- 架构文档。
- Extension Guide。
- 迁移指南。
- 安全与兼容性说明。
- 对外发布的性能结论。

## 17. 开发者贡献文档

### 17.1 Contribution Guide

必须说明：

- Repository 结构。
- 环境准备。
- 依赖安装。
- 构建命令。
- 测试命令。
- 代码规范。
- Commit 规范。
- Pull Request 流程。
- 文档更新要求。
- Issue 报告方式。

### 17.2 Development Guide

贡献者应能够从干净环境开始：

1. 获取源码。
2. 安装依赖。
3. 执行构建。
4. 执行测试。
5. 启动示例。
6. 修改模块。
7. 验证变更。
8. 提交 PR。

### 17.3 规范与实现关系

GAQ 规范、ADR 和实现代码必须具有可追踪关系。

当实现与规范存在差异时，必须明确记录：

- 实现缺口。
- 暂时偏离原因。
- 修复计划。
- 是否影响公共契约。

不得静默改变规范要求。

## 18. 文档可用性与质量评估

### 18.1 质量维度

| 维度 | 评价内容 |
|---|---|
| Completeness | 内容完整性 |
| Correctness | 技术正确性 |
| Consistency | 术语和契约一致性 |
| Discoverability | 信息可发现性 |
| Usability | 操作可用性 |
| Reproducibility | 示例可复现性 |
| Maintainability | 维护成本 |
| Version Accuracy | 版本准确性 |

### 18.2 质量指标

建议跟踪：

- 文档构建成功率。
- 无效链接数量。
- 示例自动验证通过率。
- API Reference 覆盖率。
- Quick Start 完成率。
- 文档问题修复时间。
- 文档版本滞后数量。
- 用户反馈问题数量。

### 18.3 开发者体验指标

建议使用：

**Time to First Success（TTFS）**

衡量开发者从开始安装到成功运行第一个示例的时间。

该指标应通过实际用户或标准化测试任务测量，不能仅凭团队主观估计。

同时观察：

- 安装失败率。
- 首次运行失败率。
- 示例完成率。
- 文档搜索成功率。
- 常见问题重复发生率。

## 19. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| DOC-001 | 建立统一文档分类体系 | P0 |
| DOC-002 | 建立四层文档信息架构 | P0 |
| DOC-003 | 建立全局文档导航 | P0 |
| DOC-004 | 建立文档版本标识 | P0 |
| DOC-005 | 文档具有统一元数据 | P1 |
| DOC-006 | 文档状态与 API 稳定性分离 | P0 |
| DOC-007 | 建立统一术语体系 | P0 |
| DOC-008 | 文档明确区分要求与建议 | P0 |
| DOC-009 | 文档不虚构未实现能力 | P0 |
| DOC-010 | 建立规范与产品文档边界 | P0 |
| DOC-011 | 建立 Getting Started | P0 |
| DOC-012 | 提供可运行 Quick Start | P0 |
| DOC-013 | 提供 First Scene 教程 | P0 |
| DOC-014 | 建立 Core Concepts 文档 | P0 |
| DOC-015 | 六层语义体系具有独立说明 | P0 |
| DOC-016 | Scene Graph 与 Render Graph 明确区分 | P0 |
| DOC-017 | 建立主要功能 Guides | P0 |
| DOC-018 | 建立 Vanilla JavaScript 集成指南 | P0 |
| DOC-019 | 建立 React 集成指南 | P0 |
| DOC-020 | 建立 Vue 集成指南 | P0 |
| DOC-021 | 建立 Web Component 集成指南 | P0 |
| DOC-022 | API Reference 覆盖全部 Stable API | P0 |
| DOC-023 | API 文档与导出保持一致 | P0 |
| DOC-024 | API 文档包含生命周期和错误信息 | P0 |
| DOC-025 | 建立 Extension Development Guide | P1 |
| DOC-026 | 建立 Migration Guide 结构 | P0 |
| DOC-027 | 建立 Troubleshooting 文档 | P0 |
| DOC-028 | 建立 Contribution Guide | P1 |
| DOC-029 | 示例具有独立身份和入口 | P0 |
| DOC-030 | 示例声明依赖和适用环境 | P0 |
| DOC-031 | 示例不依赖内部 API | P0 |
| DOC-032 | 示例可以独立运行 | P0 |
| DOC-033 | 建立示例自动化验证 | P0 |
| DOC-034 | 视觉示例能够追溯实际运行版本 | P1 |
| DOC-035 | 文档构建支持链接检查 | P0 |
| DOC-036 | 文档构建支持元数据验证 | P1 |
| DOC-037 | 文档构建支持 API Reference 生成 | P0 |
| DOC-038 | 建立文档版本管理 | P0 |
| DOC-039 | 建立文档质量评估指标 | P1 |
| DOC-040 | 文档纳入正式发布质量门禁 | P0 |

## 20. 分阶段实施计划

### Phase 1：文档基础设施

交付：

- 文档目录。
- 文档分类。
- 导航结构。
- 元数据规范。
- 文档构建。

验收 DOC-001～010、DOC-035～036。

### Phase 2：核心用户文档

交付：

- Introduction。
- Installation。
- Quick Start。
- First Scene。
- Core Concepts。
- Troubleshooting。

验收 DOC-011～017、DOC-027。

### Phase 3：API 与框架集成

交付：

- Core API Reference。
- React Guide。
- Vue Guide。
- Web Component Guide。
- Extension Guide。
- Migration Guide。

验收 DOC-018～028、DOC-037～038。

### Phase 4：示例工程

交付：

- Vanilla Examples。
- React Examples。
- Vue Examples。
- Web Component Examples。
- Extension Examples。
- Example Validation。

验收 DOC-029～034。

### Phase 5：文档治理

交付：

- 文档版本管理。
- 文档质量指标。
- 文档发布门禁。
- 文档更新审查流程。

验收 DOC-039～040。

## 21. 禁止事项

1. 禁止将 GAQ 规范直接当作面向普通用户的完整使用手册。
2. 禁止 API 文档与实际公共导出长期不一致。
3. 禁止文档示例依赖未公开的内部 API。
4. 禁止将未实现能力描述为已经可用。
5. 禁止使用无法独立运行的示例冒充完整示例。
6. 禁止在不同文档中重复维护互相冲突的 API 签名。
7. 禁止忽略文档版本和 Package 版本关系。
8. 禁止静默删除旧版本文档。
9. 禁止未经验证发布性能数据和视觉效果结论。
10. 禁止文档构建失败后仍将其视为合格发布产物。

## 22. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-DOC-001 | 文档信息架构 | 四层分层 |
| ADR-DOC-002 | 文档格式 | Markdown 为主 |
| ADR-DOC-003 | API Reference | 从公开类型和注释生成 |
| ADR-DOC-004 | 示例工程 | 独立、可运行、可验证 |
| ADR-DOC-005 | 文档版本 | 与 Package MAJOR 版本关联 |
| ADR-DOC-006 | 文档构建 | 纳入 CI |
| ADR-DOC-007 | 开发者体验 | 以首次成功和可复现性衡量 |
| ADR-DOC-008 | 文档发布 | 作为正式交付物管理 |

以上为 Proposed 决策，正式冻结前需要完成文档工具链 PoC 和目录落地评估。

## 23. 规范冻结建议

建议冻结以下 V1.0 基线：

1. 建立统一四层文档信息架构。
2. 产品文档与 GAQ 工程规范分离。
3. Stable API 必须具有 API Reference。
4. Quick Start 必须能够独立运行。
5. Vanilla、React、Vue、Web Component 均有对应集成文档。
6. 示例必须可运行、可验证、可追溯。
7. 文档版本与 Package 版本保持关联。
8. API Reference 尽可能自动生成，并经过人工审查。
9. 文档构建和示例验证纳入 CI。
10. 文档作为正式产品交付物参与发布验收。

**当前规范状态：V1.0 / Proposed。**

本规范定义目标文档和开发者体验体系，不代表文档站点、示例库或自动化验证已经实际建成。

---

## 24. 后续规范

GAQ-10 系列共规划 10 篇。

| 编号 | 文档名称 | 状态 |
|---|---|---|
| GAQ-10-01 | 产品工程总体架构与工程治理基线规范 | 已生成 |
| GAQ-10-02 | Monorepo、Package 边界与依赖治理规范 | 已生成 |
| GAQ-10-03 | 构建系统、编译配置与产物治理规范 | 已生成 |
| GAQ-10-04 | TypeScript 类型体系与 API 声明治理规范 | 已生成 |
| GAQ-10-05 | 公共 API、导出策略与兼容性治理规范 | 已生成 |
| GAQ-10-06 | 依赖安全、许可证与供应链治理规范 | 已生成 |
| GAQ-10-07 | 文档体系、开发者体验与示例工程规范 | 已生成 |
| GAQ-10-08 | CI/CD、自动化质量门禁与工程工作流规范 | 待生成 |
| GAQ-10-09 | 版本管理、变更日志与发布流程规范 | 待生成 |
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 待生成 |

**系列进度：已生成 7/10 篇，剩余 3 篇。**

下一篇：**GAQ-10-08《CI/CD、自动化质量门禁与工程工作流规范》**。