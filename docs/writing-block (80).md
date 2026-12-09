# GAQ-10-08：CI/CD、自动化质量门禁与工程工作流规范

| 文档属性 | 内容 |
|---|---|
| 规范编号 | GAQ-10-08 |
| 文档名称 | CI/CD、自动化质量门禁与工程工作流规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Scope | `@regalpine` |
| 规范系列 | GAQ-10 产品工程与发布治理 |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Monorepo、官方 Package、自动化构建、测试、质量门禁与发布工作流 |
| 上游规范 | GAQ-10-01 至 GAQ-10-07、GAQ-09 |
| 下游规范 | GAQ-10-09、GAQ-10-10 |

---

## 1. 目的

本规范建立 Generative Geometric Art Engine 的持续集成、持续交付和自动化质量门禁体系。

CI/CD 不只是执行构建命令的自动化工具，而是将工程规范、质量要求、架构边界和发布约束转化为可重复执行的工程控制机制。

本规范重点解决：

1. 代码变更缺少统一验证流程。
2. 不同 Package 的构建和测试标准不一致。
3. 六层语义、Scene、Renderer、Worker 等关键模块缺少系统化质量门禁。
4. PR 与正式发布采用不同甚至不一致的验证流程。
5. 测试失败、Flaky Test 和跳过测试缺少治理机制。
6. 工程质量证据无法关联到具体代码提交。
7. 自动化发布权限和安全边界不清。
8. 质量门禁缺乏分级，导致验证速度和覆盖范围难以平衡。

目标是形成从开发者提交代码到正式交付的完整自动化验证链路。

## 2. 设计原则

### 2.1 Quality as a Gate

质量要求必须转化为可执行检查，而不是停留在文档声明。

### 2.2 Fail Fast

低成本、高确定性的检查应优先执行，尽早发现明显错误。

### 2.3 Progressive Verification

根据变更范围和风险逐步增加验证深度。

### 2.4 Evidence-based Release

正式发布必须具有可追溯的构建、测试、安全和兼容性证据。

### 2.5 Reproducibility

相同代码提交、依赖锁定文件和构建配置应尽可能产生一致的验证结果。

### 2.6 Least Privilege

普通 CI 不应获得 NPM 发布权限；只有受控的发布工作流才能访问必要凭据。

### 2.7 No Silent Failure

不得将未执行、跳过、超时或被隔离的测试伪装为通过。

## 3. CI/CD 总体架构

### 3.1 架构分层

| 层级 | 组件 | 职责 |
|---|---|---|
| Trigger Layer | Event Trigger | 触发工作流 |
| Orchestration Layer | Workflow Orchestrator | 组织 Job 和依赖 |
| Execution Layer | Runner | 执行构建和测试 |
| Verification Layer | Quality Validator | 执行质量检查 |
| Evidence Layer | Evidence Collector | 收集质量证据 |
| Gate Layer | Gate Evaluator | 判断是否允许进入下一阶段 |
| Delivery Layer | Release Workflow | 交付和发布 |

### 3.2 总体工作流

```text
Code Change
    |
    v
Trigger & Context Detection
    |
    v
Change Scope Analysis
    |
    v
Static Verification
    |
    v
Type & Build Verification
    |
    v
Unit & Contract Tests
    |
    v
Integration Tests
    |
    v
Browser & Renderer Tests
    |
    v
Visual & Performance Verification
    |
    v
Security & License Audit
    |
    v
Quality Evidence Collection
    |
    v
Quality Gate Evaluation
    |
    +------ Rejected
    |
    v
Approved
    |
    v
Merge / Release Candidate
    |
    v
Release Verification
```

并非每次提交都需要执行所有验证阶段。验证深度应由变更范围、风险等级和工作流类型决定。

## 4. 工作流分类

### 4.1 Workflow 类型

| 工作流 | 触发条件 | 主要目的 |
|---|---|---|
| Pull Request CI | PR 创建或更新 | 变更验证 |
| Main CI | 主分支提交 | 主干完整性 |
| Scheduled CI | 定时触发 | 长周期质量检查 |
| Nightly CI | 每日或每夜 | 全量和压力测试 |
| Release Candidate CI | RC 创建 | 发布候选验证 |
| Stable Release CI | 正式发布触发 | 发布门禁 |
| Maintenance CI | 依赖更新或维护任务 | 依赖和工具链治理 |

### 4.2 Pull Request CI

PR 工作流应优先完成：

- 代码格式检查。
- 静态检查。
- Type Check。
- Package Build。
- Unit Tests。
- Contract Tests。
- 关键集成测试。
- 依赖和安全扫描。
- 文档基础检查。

PR 不应因为无关的长周期测试而长期阻塞。

但关键路径测试不能因为执行成本较高而永久从 PR 门禁中移除。

### 4.3 Main CI

主分支 CI 必须比 PR 验证更完整。

包括：

- Workspace 全量构建。
- 所有官方 Package 构建。
- 完整 Unit/Contract Tests。
- 主要 Integration Tests。
- Package Consumer Tests。
- 文档构建。
- 安全和许可证扫描。
- 关键浏览器测试。

### 4.4 Scheduled CI

定时工作流用于执行不适合每个 PR 都运行的任务：

- 全量属性测试。
- 长时间随机测试。
- Renderer 兼容性矩阵。
- GPU 资源压力测试。
- Worker 并发压力测试。
- 长时间生命周期稳定性测试。
- 性能基准趋势。
- 依赖健康检查。

### 4.5 Release CI

正式发布工作流必须重新验证目标提交。

不得仅因为 PR 曾经通过，就跳过发布阶段必要的产物验证。

## 5. 变更范围分析

### 5.1 Change Scope

CI 应识别变更涉及的：

- Package。
- Module。
- Public API。
- Type Declaration。
- Semantic Layer。
- Runtime。
- Scene Model。
- Renderer。
- Worker。
- Resource Management。
- Extension。
- Framework Adapter。
- Documentation。
- Build Configuration。
- Dependency Manifest。

### 5.2 依赖图驱动验证

根据 GAQ-10-02 的 Package 依赖图和 GAQ-01 的运行时依赖关系，确定受影响范围。

例如：

```text
Core Change
    |
    +--> Core Tests
    |
    +--> React Adapter Tests
    |
    +--> Vue Adapter Tests
    |
    +--> Web Component Tests
    |
    +--> Consumer Package Tests
```

这是验证影响范围的示意，并不意味着每个 Core 内部变更都必须无条件运行全部测试。

### 5.3 验证范围规则

变更范围分析必须保守。

如果工具无法确定受影响模块，应执行更广泛的验证，而不是错误地缩小测试范围。

公共 API、类型声明、构建配置和全局依赖变更默认属于高影响变更。

## 6. 质量门禁分级

### 6.1 Gate 模型

采用五级门禁：

| Gate | 名称 | 目标 |
|---|---|---|
| G0 | Local Verification | 本地快速检查 |
| G1 | Pull Request Gate | PR 合并前验证 |
| G2 | Main Branch Gate | 主分支完整性 |
| G3 | Release Candidate Gate | 发布候选验证 |
| G4 | Stable Release Gate | 正式发布验证 |

### 6.2 G0：Local Verification

建议检查：

- Format。
- Lint。
- Type Check。
- 受影响 Package Build。
- 相关 Unit Tests。

目标是快速发现开发过程中的错误。

本地检查不能代替 CI 验证。

### 6.3 G1：Pull Request Gate

必须检查：

- 静态代码检查。
- Type Check。
- 受影响 Package Build。
- 核心 Unit Tests。
- 关键 Contract Tests。
- 依赖边界检查。
- Public API 变更检查。
- Secret Scan。
- 漏洞和许可证扫描。
- 必要文档检查。

未通过 G1 不得合并，除非经过正式批准的例外流程。

### 6.4 G2：Main Branch Gate

必须检查：

- 全量 Workspace Build。
- 完整核心测试。
- Package Consumer Tests。
- 关键 Integration Tests。
- 文档构建。
- API Surface 验证。
- 依赖和许可证完整扫描。
- 主要浏览器测试。

主分支失败必须触发修复或回退流程。

### 6.5 G3：Release Candidate Gate

必须检查：

- Release Candidate 构建。
- 所有官方 Package Tarball。
- Consumer Installation Tests。
- API 和类型声明验证。
- 视觉回归。
- Renderer Conformance。
- 兼容性测试。
- 性能基准。
- SBOM。
- 安全与许可证报告。
- Release Notes。

### 6.6 G4：Stable Release Gate

必须满足：

1. G3 全部通过。
2. 发布版本和 Git Tag 一致。
3. 所有正式产物验证通过。
4. 许可证和安全门禁通过。
5. 版本与变更日志一致。
6. 发布凭据权限正确。
7. 发布来源可追溯。
8. 发布后能够验证 Package 安装和消费。

## 7. 测试执行策略

### 7.1 测试分层

沿用 GAQ-09 的测试体系：

| 测试类型 | 主要用途 |
|---|---|
| Static | 静态结构和规则 |
| Unit | 单元行为 |
| Contract | API 和模块契约 |
| Integration | 模块集成 |
| System | 系统级行为 |
| Visual | 视觉结果 |
| Performance | 性能和资源 |
| Compatibility | 环境兼容性 |
| Reliability | 长期稳定性 |

### 7.2 Fast Verification

适用于 G0 和 G1。

特点：

- 执行时间可控。
- 失败反馈及时。
- 覆盖高风险基础路径。
- 使用固定 Fixture。
- 避免无必要的随机长时间测试。

### 7.3 Full Verification

适用于 G2、G3 和定时工作流。

包括：

- 完整测试集。
- 属性测试。
- 随机测试。
- 视觉回归。
- 跨 Renderer 验证。
- 浏览器矩阵。
- 性能和稳定性测试。

### 7.4 测试结果状态

必须区分：

- Passed。
- Failed。
- Skipped。
- Blocked。
- Flaky。
- Quarantined。
- Timed Out。
- Not Executed。

只有符合门禁要求的 Passed 才能计为通过。

### 7.5 Flaky Test 治理

不稳定测试必须：

1. 标记 Flaky。
2. 保留失败日志。
3. 记录环境和复现条件。
4. 指定修复责任。
5. 限制隔离时间。
6. 定期重新启用。

不得通过无限重试将随机失败伪装为成功。

## 8. 静态代码质量门禁

### 8.1 检查范围

- ESLint 或等效工具。
- Prettier 或等效格式化工具。
- TypeScript Compiler。
- Import Boundary。
- Dependency Boundary。
- Dead Code。
- Unused Export。
- Public API Surface。
- 禁止模式检查。

### 8.2 架构边界检查

必须检查：

- Core 不依赖 React、Vue 和 Web Component Adapter。
- Adapter 只依赖 Core 公共 API。
- Package 之间不存在未批准的循环依赖。
- Public API 不直接导出内部模块。
- Renderer 后端不反向依赖 UI Framework。
- 六层语义职责不发生未经批准的越界耦合。

### 8.3 类型门禁

必须执行：

- Strict Type Check。
- Declaration Generation。
- Declaration Validation。
- Public Type Export Check。
- Consumer Type Test。

不能以源码编译通过代替 `.d.ts` 声明验证。

## 9. 构建门禁

### 9.1 Package Build

所有官方 Package 必须能够独立构建。

目标 Package：

- `@regalpine/generative-art`
- `@regalpine/generative-art-react`
- `@regalpine/generative-art-vue`
- `@regalpine/generative-art-elements`

### 9.2 构建产物验证

必须检查：

- ESM 入口。
- Type Declaration。
- Package Exports。
- 文件清单。
- 依赖声明。
- Side Effects。
- Source Map 策略。
- Worker 资源。
- WGSL/Shader 资源。
- 构建 Hash。

### 9.3 Consumer Test

不能只在 Monorepo 内验证。

必须从生成的 Tarball 安装到独立 Consumer Fixture，验证：

- 安装成功。
- 导入路径有效。
- 类型声明可用。
- Runtime API 正常。
- Adapter Peer Dependency 正确。
- 不依赖 Monorepo 内部路径。

## 10. Semantic Pipeline 与领域质量门禁

### 10.1 六层语义

对 Geometry、Pattern、Layout、Motion、Color、Material 的核心契约执行持续验证。

重点包括：

- 输入输出结构。
- 不变量。
- 边界条件。
- 错误处理。
- 确定性。
- 数值稳定性。
- 版本兼容性。

### 10.2 Pipeline

必须验证：

- Stage Contract。
- DAG 合法性。
- 拓扑排序。
- 依赖失效。
- Full/Incremental 语义一致性。
- Sync/Async/Worker 结果一致性。
- 取消和过期结果保护。

### 10.3 Scene

必须验证：

- Scene Graph 结构。
- Snapshot 不可变。
- Transaction 原子性。
- ChangeSet 正确性。
- Dependency Graph。
- Invalidation Planner。
- Transform 计算。
- 序列化和版本迁移。

### 10.4 失败策略

六层核心语义和 Scene 数据完整性测试属于关键门禁。

不得以视觉差异容忍度为理由放过语义不一致。

## 11. Renderer 与视觉质量门禁

### 11.1 Renderer Conformance

覆盖：

- Canvas2D。
- WebGL。
- WebGPU。

验证：

- Renderer Contract。
- Capability。
- 生命周期。
- 资源所有权。
- 错误恢复。
- Render Graph 执行。
- Output Contract。

### 11.2 浏览器矩阵

建议按实际目标用户群选择：

- Chromium 系浏览器。
- Firefox。
- Safari。

不能仅通过单一浏览器测试推断所有浏览器兼容。

### 11.3 GPU 环境

GPU 测试应区分：

- 真实 GPU。
- 软件渲染。
- Headless 环境。
- 不支持目标 API 的环境。

测试报告必须标明实际环境。

### 11.4 视觉门禁

视觉回归必须：

- 使用版本化 Golden Image。
- 统一输出尺寸。
- 统一色彩和 Alpha 规范。
- 记录 Renderer 和环境。
- 生成差异报告。
- 保留人工审核流程。

Golden Image 更新必须经过审核，不允许 CI 自动覆盖参考图。

### 11.5 性能门禁

性能测试必须记录：

- 测试设备。
- 浏览器版本。
- Renderer。
- 场景 Fixture。
- DPR。
- 预热策略。
- 样本数量。
- 统计方法。

不同硬件和环境的数据不能直接混合成一个基准。

对于波动明显的 GPU 测试，门禁应采用经过验证的统计阈值，而不是单次执行结果。

## 12. Worker 与并发质量门禁

必须验证：

- Worker 初始化。
- 消息协议。
- Serialization。
- Transferable Ownership。
- Task Scheduler。
- Backpressure。
- Cancellation。
- Timeout。
- Retry。
- Recovery。
- OffscreenCanvas。
- Frame Queue。
- Worker 生命周期。

高风险场景包括：

- 重复消息。
- 消息乱序。
- Worker 崩溃。
- 任务超时。
- 资源所有权转移。
- 取消与完成竞态。
- 旧 Generation 结果返回。
- Renderer 和 Worker 同时恢复。

不得仅通过普通 Unit Test 认定并发行为可靠。

## 13. 文档与示例门禁

依据 GAQ-10-07：

必须验证：

- Markdown 构建。
- 内部链接。
- API Reference。
- 示例安装。
- 示例构建。
- 示例类型检查。
- Quick Start。
- 核心框架集成示例。
- 文档版本标识。

公共 API 变更必须同时检查对应文档和示例。

## 14. 安全与供应链门禁

依据 GAQ-10-06：

必须执行：

- Dependency Audit。
- Vulnerability Scan。
- License Scan。
- Secret Scan。
- Lockfile Validation。
- Package Tarball Audit。
- SBOM Generation。
- Artifact Integrity Verification。

Critical 漏洞、未知许可证和敏感信息泄露属于发布阻断项。

安全例外必须有正式审批、期限和复查记录。

## 15. CI 执行架构

### 15.1 Job 分类

建议将 CI Job 划分为：

```text
ci/
├── validate/
│   ├── format
│   ├── lint
│   ├── typecheck
│   └── boundaries
│
├── build/
│   ├── core
│   ├── react
│   ├── vue
│   └── elements
│
├── test/
│   ├── unit
│   ├── contract
│   ├── integration
│   ├── browser
│   └── visual
│
├── quality/
│   ├── performance
│   ├── compatibility
│   └── reliability
│
├── security/
│   ├── dependency
│   ├── license
│   └── secrets
│
└── release/
    ├── package
    ├── sbom
    ├── provenance
    └── verification
```

以上是逻辑组织建议，不要求每个 Job 都单独维护一个 Workflow 文件。

### 15.2 并行执行

没有依赖关系的 Job 可以并行执行。

例如：

- Type Check。
- Lint。
- 许可证扫描。
- 单元测试。

存在明确依赖的任务必须按 DAG 顺序执行。

### 15.3 缓存

允许缓存：

- Package Manager Cache。
- 构建缓存。
- 测试 Fixture。
- 浏览器二进制。
- 编译缓存。

缓存必须：

- 有明确 Key。
- 具备失效策略。
- 不作为质量证据。
- 不缓存敏感信息。
- 不影响构建可复现性。

缓存命中不能替代验证执行。

### 15.4 Runner

Runner 应根据任务选择环境：

| 任务 | 推荐环境 |
|---|---|
| Lint/Type Check | 普通 CI Runner |
| Core Build | 普通 CI Runner |
| Unit Test | 普通 CI Runner |
| Browser Test | 浏览器环境 Runner |
| GPU Test | 可识别 GPU 能力的 Runner |
| Performance Test | 相对稳定的基准环境 |
| Release | 隔离的受控 Runner |

不能假设普通云 Runner 一定具备真实 WebGPU 或 GPU 资源。

## 16. 质量证据与报告

### 16.1 Quality Evidence

每次 CI 执行必须关联：

- Repository。
- Commit SHA。
- Workflow ID。
- Workflow Run ID。
- Branch/Tag。
- Package。
- Toolchain。
- Test Suite。
- Test Result。
- Artifact Hash。
- Environment。

### 16.2 质量报告

建议生成统一报告：

```ts
interface QualityReport {
  commitSha: string;
  workflowRunId: string;

  overallStatus:
    | "passed"
    | "failed"
    | "blocked"
    | "incomplete";

  gates: QualityGateResult[];

  artifacts: ArtifactEvidence[];

  environment: ExecutionEnvironment;

  generatedAt: string;
}
```

该模型用于工程治理，不作为 Runtime 公共 API。

### 16.3 证据保存

证据应保留：

- 测试日志。
- 失败报告。
- 视觉差异图。
- 性能报告。
- 安全扫描报告。
- SBOM。
- 构建产物清单。

保留周期应结合项目规模、存储成本和安全要求确定。

## 17. 失败处理与例外治理

### 17.1 失败分类

| 失败类型 | 处理 |
|---|---|
| Code Failure | 修复代码 |
| Test Failure | 修复代码或测试 |
| Infrastructure Failure | 恢复执行环境 |
| Flaky Failure | 复现并治理 |
| Resource Exhaustion | 调整资源或任务设计 |
| External Service Failure | 识别外部依赖并重试 |
| Policy Violation | 修改变更或正式审批 |

### 17.2 Retry

允许对基础设施级瞬时失败执行有限重试。

不得对确定性代码失败进行无限重试。

### 17.3 Gate Exception

例外必须包含：

- Gate ID。
- 失败项。
- 原因。
- 风险评估。
- 影响范围。
- 批准人。
- 失效时间。
- 修复计划。

安全 Critical、敏感信息泄露和未经授权发布不能通过普通例外绕过。

### 17.4 主分支失败

主分支 CI 失败时：

1. 阻止新的正式发布。
2. 识别引入失败的提交。
3. 选择修复或回退。
4. 重新执行相关门禁。
5. 保存事件记录。

## 18. Git 与 Pull Request 工作流

### 18.1 PR 要求

PR 必须说明：

- 变更目的。
- 影响模块。
- 是否修改 Public API。
- 是否修改类型声明。
- 是否影响 Renderer 或 Worker。
- 是否修改文档。
- 测试内容。
- 兼容性影响。
- 风险和回退策略。

### 18.2 Code Review

评审应关注：

- 架构边界。
- 领域不变量。
- API 兼容性。
- 资源所有权。
- 生命周期。
- 并发安全。
- 性能影响。
- 安全影响。
- 文档完整性。

### 18.3 Branch Protection

主分支应配置：

- 必需 CI Checks。
- 必要审批。
- 禁止未经批准的直接推送。
- 必要的代码所有者审查。
- 受保护的 Release Tag。

### 18.4 CODEOWNERS

建议对高风险模块设置代码所有者：

- Runtime。
- Scene。
- Render Graph。
- Renderer。
- Worker。
- Resource Management。
- Extension System。
- Public API。
- Release Workflow。

## 19. 自动化工具选型原则

### 19.1 CI 平台

可以选择 GitHub Actions 或其他成熟 CI 平台。

选择标准：

- Monorepo 支持。
- Matrix Job。
- 并发控制。
- Secret 管理。
- Artifact 管理。
- 权限隔离。
- 可复现执行。
- 可维护性。

具体平台不在本规范中冻结。

### 19.2 工具分类

| 工具类别 | 候选方向 |
|---|---|
| CI Orchestration | GitHub Actions |
| Package Manager | NPM |
| Lint | ESLint |
| Formatting | Prettier |
| Type Check | TypeScript |
| Unit Test | Vitest 或等效工具 |
| Browser Test | Playwright |
| Visual Test | Playwright + 视觉比较工具 |
| Dependency Audit | NPM Audit、OSV 等 |
| License Scan | SPDX 兼容扫描工具 |
| SBOM | Syft 或等效工具 |
| Provenance | SLSA 兼容工具链 |

工具选择应通过实际 PoC 验证，不应把候选清单视为已经冻结的技术栈。

## 20. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| CIC-001 | 建立统一 CI/CD 架构 | P0 |
| CIC-002 | 区分 PR、Main、Scheduled、Release 工作流 | P0 |
| CIC-003 | 建立五级质量门禁 | P0 |
| CIC-004 | G0 提供本地快速验证 | P1 |
| CIC-005 | G1 阻止未通过 PR 合并 | P0 |
| CIC-006 | G2 验证主分支完整性 | P0 |
| CIC-007 | G3 验证 Release Candidate | P0 |
| CIC-008 | G4 验证 Stable Release | P0 |
| CIC-009 | CI 支持变更范围分析 | P1 |
| CIC-010 | 无法确定影响范围时执行保守验证 | P0 |
| CIC-011 | Lint 纳入 PR 门禁 | P0 |
| CIC-012 | Type Check 纳入 PR 门禁 | P0 |
| CIC-013 | Public API 边界纳入检查 | P0 |
| CIC-014 | Package Dependency Boundary 纳入检查 | P0 |
| CIC-015 | 官方 Package 独立构建 | P0 |
| CIC-016 | Declaration Validation 纳入检查 | P0 |
| CIC-017 | Package Tarball Consumer Test | P0 |
| CIC-018 | 六层语义核心测试纳入门禁 | P0 |
| CIC-019 | Scene Transaction 测试纳入门禁 | P0 |
| CIC-020 | Semantic Pipeline 集成测试纳入门禁 | P0 |
| CIC-021 | Renderer Contract 测试纳入门禁 | P0 |
| CIC-022 | Worker 生命周期和并发测试纳入门禁 | P0 |
| CIC-023 | 关键视觉回归纳入 RC 门禁 | P0 |
| CIC-024 | 性能基准纳入 RC 或定时验证 | P1 |
| CIC-025 | 浏览器兼容性测试纳入验证 | P0 |
| CIC-026 | GPU 测试明确真实环境与软件渲染环境 | P0 |
| CIC-027 | 文档构建纳入 CI | P0 |
| CIC-028 | 示例工程自动验证 | P0 |
| CIC-029 | 漏洞扫描纳入 CI | P0 |
| CIC-030 | 许可证扫描纳入 CI | P0 |
| CIC-031 | Secret Scan 纳入 CI | P0 |
| CIC-032 | SBOM 在正式发布阶段生成 | P0 |
| CIC-033 | 构建产物具备完整性验证 | P0 |
| CIC-034 | 测试结果区分 Passed/Failed/Skipped 等状态 | P0 |
| CIC-035 | Flaky Test 有明确治理机制 | P0 |
| CIC-036 | Gate Exception 具备期限和审批记录 | P0 |
| CIC-037 | 质量证据关联 Commit SHA | P0 |
| CIC-038 | CI 失败能够阻断相应发布阶段 | P0 |
| CIC-039 | 发布凭据与普通 CI 隔离 | P0 |
| CIC-040 | 建立统一质量报告 | P0 |

## 21. 分阶段实施计划

### Phase 1：基础 CI

交付：

- PR Workflow。
- Main Workflow。
- Lint。
- Type Check。
- Package Build。
- Unit Tests。
- Branch Protection。

重点验收 CIC-001～017。

### Phase 2：核心质量门禁

交付：

- 六层语义测试。
- Scene 测试。
- Pipeline 测试。
- Renderer Contract 测试。
- Worker 测试。
- Package Consumer Tests。

重点验收 CIC-018～022。

### Phase 3：全链路验证

交付：

- Browser Tests。
- Visual Regression。
- Performance Baseline。
- Documentation Build。
- Example Validation。

重点验收 CIC-023～028。

### Phase 4：供应链治理

交付：

- Dependency Scan。
- License Scan。
- Secret Scan。
- SBOM。
- Artifact Integrity。
- Release Workflow。

重点验收 CIC-029～033、CIC-039。

### Phase 5：质量证据与发布门禁

交付：

- Quality Report。
- Gate Evaluator。
- Exception Workflow。
- Flaky Test Governance。
- 质量证据归档。

重点验收 CIC-034～040。

## 22. 禁止事项

1. 禁止将普通构建成功等同于产品质量通过。
2. 禁止将未执行测试标记为 Passed。
3. 禁止通过无限重试掩盖测试失败。
4. 禁止长期隔离关键测试而不修复。
5. 禁止在不理解影响范围时缩小测试集合。
6. 禁止仅依赖 Monorepo 内部测试验证发布包。
7. 禁止使用软件渲染测试结果冒充真实 GPU 验证。
8. 禁止自动覆盖 Golden Image。
9. 禁止将普通 CI 凭据授予 NPM 发布权限。
10. 禁止无期限质量门禁例外。
11. 禁止在缺少安全证据时发布正式版本。
12. 禁止将 CI 状态与实际执行证据脱离。

## 23. 架构决策记录

| ADR | 决策主题 | 建议 |
|---|---|---|
| ADR-CIC-001 | CI/CD 平台 | 优先评估 GitHub Actions |
| ADR-CIC-002 | 门禁分级 | G0～G4 五级门禁 |
| ADR-CIC-003 | 测试执行 | Fast/Full 双模式 |
| ADR-CIC-004 | 变更影响分析 | Package Dependency Graph 驱动 |
| ADR-CIC-005 | GPU 验证 | 明确真实 GPU 与软件渲染环境 |
| ADR-CIC-006 | 质量证据 | 关联 Commit、Workflow 和 Artifact |
| ADR-CIC-007 | 发布权限 | 普通 CI 与 Release Workflow 隔离 |
| ADR-CIC-008 | 质量例外 | 限时、审批、可追踪 |

上述决策均为 Proposed，正式冻结前应完成 CI PoC 和关键质量门禁验证。

## 24. 规范冻结建议

建议将以下内容作为 V1.0 基线：

1. 建立 PR、Main、Scheduled 和 Release 四类工作流。
2. 使用 G0～G4 五级质量门禁。
3. 所有官方 Package 必须独立构建和验证。
4. 六层语义、Scene、Pipeline、Renderer、Worker 纳入持续验证。
5. Release Candidate 必须执行视觉、性能和兼容性验证。
6. 文档、示例、安全、许可证和 SBOM 纳入正式交付门禁。
7. 所有测试状态必须真实、可追溯。
8. 质量例外必须限时且经过审批。
9. 发布凭据必须与普通 CI 隔离。
10. 正式发布必须关联完整质量证据。

**当前规范状态：V1.0 / Proposed。**

本规范定义 CI/CD 目标架构和门禁要求，不代表工作流、测试矩阵或发布流水线已经实际部署和通过验证。

---

## 25. 后续规范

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
| GAQ-10-08 | CI/CD、自动化质量门禁与工程工作流规范 | 已生成 |
| GAQ-10-09 | 版本管理、变更日志与发布流程规范 | 待生成 |
| GAQ-10-10 | NPM 发布、包完整性与产品交付验收规范 | 待生成 |

**系列进度：已生成 8/10 篇，剩余 2 篇。**

下一篇：**GAQ-10-09《版本管理、变更日志与发布流程规范》**。