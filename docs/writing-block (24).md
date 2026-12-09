# GAQ-04-05：Renderer Selector 与后端选择规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-04-05 |
| 规范名称 | Renderer Selector 与后端选择规范 |
| 所属系列 | GAQ-04：多 Renderer 治理 |
| 适用产品 | Generative Geometric Art Engine |
| NPM 包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 规范级别 | Architecture / Runtime / Backend Selection |
| 上游规范 | GAQ-01-01、GAQ-01-06、GAQ-04-01、GAQ-04-02、GAQ-04-03、GAQ-04-04 |
| 关联规范 | GAQ-04-06、GAQ-04-07、GAQ-04-08、GAQ-04-09、GAQ-04-10 |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 多 Renderer 环境下的后端注册、候选发现、能力检测、选择策略、初始化、切换、降级和恢复机制。

Renderer Selector 是 Runtime 与具体 Renderer Backend 之间的决策协调组件。

其核心职责不是简单判断浏览器是否支持某个 API，而是结合运行环境、用户配置、Renderer 能力、场景需求、资源限制和运行状态，选择满足当前渲染任务要求的后端。

本规范解决以下问题：

1. 多 Renderer Backend 的统一注册和发现。
2. WebGPU、WebGL、Canvas2D 的后端候选管理。
3. 用户偏好与自动选择策略。
4. Renderer Capability 与场景需求匹配。
5. 后端初始化失败和候选回退。
6. Renderer 运行时切换。
7. Context Lost、Device Lost 和资源恢复。
8. Renderer 优先级与性能策略。
9. 后端选择过程的诊断和可观测性。
10. Renderer Selector 与 Runtime、Renderer Manager 的职责边界。

本规范定义目标架构，不代表现有 Runtime 已实现完整后端选择能力。

## 2. Renderer Selector 的定位

### 2.1 核心定义

Renderer Selector 是一个基于能力、约束、偏好和运行状态的后端决策组件。

它将：

- Renderer Registry 提供的候选后端；
- Runtime 提供的渲染环境；
- Scene/Render Graph 提供的任务需求；
- 用户提供的 Renderer Preference；
- Renderer Capability Provider 提供的能力信息；

综合为一个可解释的 Renderer Selection Result。

### 2.2 核心职责

Renderer Selector 负责：

- 获取可用 Renderer Provider。
- 收集候选 Renderer Capability。
- 评估硬性需求。
- 评估软性偏好。
- 计算候选优先级。
- 生成选择结果。
- 组织候选初始化尝试。
- 返回初始化结果。
- 提供选择原因和诊断信息。

### 2.3 非职责

Renderer Selector 不负责：

- 实际 GPU 命令执行。
- Scene Graph 修改。
- Render Graph 编译。
- GPU 资源具体分配。
- Canvas2D 绘制。
- Shader 编译。
- Renderer 内部资源恢复。
- 六层语义计算。

这些工作分别属于 Renderer、Renderer Manager、Render Graph 和 Runtime。

### 2.4 架构位置

```text
GenerativeArtInstance
        |
        v
      Runtime
        |
        v
  Renderer Manager
        |
        +------------------------+
        |                        |
        v                        v
 Renderer Selector       Renderer Lifecycle Manager
        |                        |
        v                        v
 Renderer Registry        Renderer Instance
        |
        v
 Renderer Provider
        |
        +-----------+------------+
        |           |            |
        v           v            v
     WebGPU       WebGL        Canvas2D
```

### 2.5 设计原则

1. 能力优先于后端名称。
2. 硬性约束优先于用户偏好。
3. 用户明确指定的后端必须得到明确处理结果。
4. 自动选择必须可解释。
5. 候选排序与实际初始化分离。
6. 初始化失败必须允许尝试下一个合格候选。
7. 运行时切换必须具备事务语义。
8. Renderer 切换不得改变 Scene 领域语义。
9. 后端能力不足必须可观测。
10. 不得通过 User Agent 推断 GPU 能力。
11. 选择策略必须确定、可测试。
12. Renderer Selector 不得承担后端实现细节。

## 3. Renderer Backend 分类

### 3.1 标准后端

| Backend ID | 名称 | 定位 |
|---|---|---|
| `webgpu` | WebGPU Renderer | 现代 GPU 高级渲染 |
| `webgl` | WebGL Renderer | GPU 兼容渲染 |
| `canvas2d` | Canvas2D Renderer | 基础二维渲染与兼容回退 |

### 3.2 后端职责

**WebGPU**

- 现代 GPU 执行。
- 高级 Render Pipeline。
- 大规模 GPU 绘制。
- 可选 Compute 能力。
- 多阶段 Render Pass。

**WebGL**

- GPU 加速二维绘制。
- Shader Pipeline。
- Buffer 与 Texture 管理。
- Instanced Rendering。
- 离屏渲染。

**Canvas2D**

- 基础二维绘制。
- 兼容性渲染。
- 不依赖 WebGL/WebGPU 的回退路径。
- 简单场景的低复杂度执行。

### 3.3 后端不是严格等级关系

不能假定 WebGPU 在所有场景中必然优于 WebGL。

也不能假定 WebGL 在所有场景中必然优于 Canvas2D。

选择必须考虑：

- 场景规模。
- 几何复杂度。
- Material 特性。
- Effect 数量。
- 纹理规模。
- 动画更新频率。
- GPU 资源预算。
- 初始化成本。
- 当前设备运行状态。

## 4. 核心领域模型

### 4.1 Renderer Provider

Provider 描述某种 Renderer Backend 的创建能力。

```ts
interface RendererProvider {
  readonly id: string;

  readonly backend: RendererBackendType;

  readonly version: string;

  readonly priority: number;

  detectCapabilities(
    context: RendererDetectionContext
  ): Promise<RendererCapabilityReport>;

  create(
    context: RendererCreationContext
  ): Promise<Renderer>;
}

type RendererBackendType =
  | "webgpu"
  | "webgl"
  | "canvas2d";
```

Provider 不等同于 Renderer 实例。

Provider 可以创建多个 Renderer 实例，但每个实例必须拥有独立生命周期。

### 4.2 Renderer Registry

```ts
interface RendererRegistry {
  register(provider: RendererProvider): void;

  unregister(providerId: string): void;

  get(providerId: string): RendererProvider | undefined;

  getByBackend(
    backend: RendererBackendType
  ): readonly RendererProvider[];

  list(): readonly RendererProvider[];
}
```

Registry 负责 Provider 的注册、查询和管理，不执行实际后端选择。

### 4.3 Renderer Candidate

```ts
interface RendererCandidate {
  readonly providerId: string;

  readonly backend: RendererBackendType;

  readonly providerVersion: string;

  readonly capabilities: RendererCapabilityReport;

  readonly availability: RendererAvailability;

  readonly priority: number;

  readonly diagnostics: readonly RendererDiagnostic[];
}
```

### 4.4 Renderer Selection Result

```ts
interface RendererSelectionResult {
  readonly selectionId: string;

  readonly selectedBackend: RendererBackendType;

  readonly selectedProviderId: string;

  readonly selectedCandidate: RendererCandidate;

  readonly candidates: readonly RendererCandidate[];

  readonly rejectedCandidates: readonly RendererCandidateRejection[];

  readonly reason: RendererSelectionReason;

  readonly policy: RendererSelectionPolicy;
}
```

### 4.5 Candidate Rejection

```ts
interface RendererCandidateRejection {
  readonly providerId: string;

  readonly backend: RendererBackendType;

  readonly reason: RendererRejectionReason;

  readonly diagnostics: readonly RendererDiagnostic[];
}
```

### 4.6 领域边界

Renderer Selector 只生成选择决策。

Renderer Manager 负责根据决策创建、初始化、激活和管理 Renderer 实例。

## 5. Renderer Preference

### 5.1 配置模型

用户可以明确指定 Renderer，也可以要求自动选择。

```ts
type RendererPreference =
  | {
      readonly mode: "auto";
      readonly preferredOrder?: readonly RendererBackendType[];
    }
  | {
      readonly mode: "preferred";
      readonly backend: RendererBackendType;
      readonly allowFallback?: boolean;
    }
  | {
      readonly mode: "strict";
      readonly backend: RendererBackendType;
    };
```

### 5.2 Auto

自动选择模式：

- 收集候选。
- 检测能力。
- 排除不满足硬性需求的后端。
- 计算候选评分。
- 按评分和策略排序。
- 逐个尝试初始化。

### 5.3 Preferred

偏好模式：

- 优先尝试指定后端。
- 初始化失败后可以根据 `allowFallback` 回退。
- 如果不允许回退，必须返回失败结果。

### 5.4 Strict

严格模式：

- 只允许指定后端。
- 不允许自动切换到其他后端。
- 后端不可用或初始化失败时返回明确错误。

### 5.5 默认策略

建议默认使用 Auto。

推荐默认候选优先顺序：

```text
WebGPU
   |
   v
WebGL
   |
   v
Canvas2D
```

该顺序是初始偏好，不代表最终选择结果。

### 5.6 用户偏好优先级

用户明确配置的 Strict 和 Preferred 策略必须被尊重。

自动选择不得覆盖用户的明确限制。

## 6. Renderer Detection Context

### 6.1 定义

检测上下文描述 Renderer Provider 进行能力检测时可使用的信息。

```ts
interface RendererDetectionContext {
  readonly canvas?: HTMLCanvasElement | OffscreenCanvas;

  readonly environment: RuntimeEnvironment;

  readonly requestedFeatures: readonly RendererFeature[];

  readonly resourceBudget?: RendererResourceBudget;

  readonly diagnosticsEnabled: boolean;
}
```

### 6.2 Runtime Environment

```ts
interface RuntimeEnvironment {
  readonly executionTarget:
    | "browser-main"
    | "browser-worker"
    | "node"
    | "unknown";

  readonly hasDOM: boolean;

  readonly hasOffscreenCanvas: boolean;

  readonly devicePixelRatio?: number;

  readonly browserCapabilities?: Readonly<Record<string, boolean>>;
}
```

环境信息仅用于能力探测和运行条件判断。

不得使用浏览器名称代替实际能力检测。

### 6.3 检测副作用

Capability Detection 必须明确区分：

- 静态能力探测。
- 实际 Context 创建。
- GPU Device 创建。
- Renderer 完整初始化。

不得为了简单检测而无约束创建大量 GPU 资源。

对于需要真实 Context 或 Device 才能确认的能力，应记录探测行为及其副作用。

## 7. Renderer Requirement

### 7.1 设计目标

Renderer Requirement 描述当前渲染任务对后端能力的要求。

```ts
interface RendererRequirement {
  readonly requiredFeatures: readonly RendererFeature[];

  readonly preferredFeatures: readonly RendererFeature[];

  readonly unsupportedFallbacks: readonly RendererFeature[];

  readonly minimumResourceBudget?: RendererResourceBudget;
}
```

### 7.2 Feature 分类

```ts
type RendererFeature =
  | "basic-2d"
  | "path-rendering"
  | "gradient"
  | "texture"
  | "blend"
  | "clip"
  | "mask"
  | "offscreen"
  | "instancing"
  | "advanced-effects"
  | "compute"
  | "high-precision-rendering";
```

Feature 是引擎统一能力标识，不是 WebGPU 或 WebGL 原生 Feature 名称。

### 7.3 Required Features

Required Feature 是当前任务必须满足的能力。

候选 Renderer 不满足任何 Required Feature 时，必须排除。

### 7.4 Preferred Features

Preferred Feature 是优先考虑的能力。

不支持 Preferred Feature 不应直接排除候选。

### 7.5 Unsupported Fallbacks

用于声明当前任务允许的功能降级方式。

例如：

- 高级 Blur 降级为简化 Blur。
- Compute 降级为 CPU 计算。
- 高级 Clip 降级为基础 Clip。
- 高分辨率离屏目标降级为较低分辨率。

每种降级都必须保留诊断记录。

## 8. Capability Matching

### 8.1 匹配模型

Renderer Selector 必须将：

- Renderer Capability。
- Renderer Requirement。
- Runtime Environment。
- Resource Budget。

进行综合匹配。

### 8.2 能力等级

```ts
type CapabilityLevel =
  | "native"
  | "emulated"
  | "partial"
  | "unsupported";
```

### 8.3 匹配规则

| 能力等级 | Required Feature | Preferred Feature |
|---|---|---|
| Native | 满足 | 高优先级 |
| Emulated | 按要求策略判断 | 可接受 |
| Partial | 仅满足明确覆盖的部分 | 降低优先级 |
| Unsupported | 不满足 | 不加分 |

### 8.4 部分能力

Partial 必须描述具体支持范围。

不能仅以 Partial 标记代替实际能力说明。

例如：

```ts
interface PartialCapability {
  readonly feature: RendererFeature;

  readonly supportedCases: readonly string[];

  readonly unsupportedCases: readonly string[];

  readonly fallbackAvailable: boolean;
}
```

### 8.5 硬性约束

以下条件属于硬性约束：

- Required Feature 不满足。
- Renderer 初始化环境不满足。
- 必需资源预算不足。
- 用户 Strict 模式指定其他后端。
- Provider 不可用。
- Renderer 已进入不可恢复状态。

硬性约束不得被评分机制覆盖。

## 9. Renderer Selection Policy

### 9.1 策略分类

```ts
type RendererSelectionPolicy =
  | "performance"
  | "compatibility"
  | "quality"
  | "balanced"
  | "user-preference";
```

### 9.2 Performance

适用于：

- 大规模几何。
- 大量重复对象。
- 高频动画。
- GPU 计算密集任务。

优先考虑实际 GPU 执行能力、批处理能力和资源容量。

### 9.3 Compatibility

适用于：

- 浏览器兼容性优先。
- 环境限制较多。
- 稳定性优先。
- 需要可靠回退。

### 9.4 Quality

适用于：

- 高精度几何。
- 多阶段 Effect。
- 复杂 Material。
- 高质量离屏合成。

### 9.5 Balanced

综合考虑：

- 功能满足程度。
- 初始化成本。
- 运行性能。
- 资源消耗。
- 兼容性。
- 恢复能力。

### 9.6 User Preference

用户明确指定的偏好应优先参与候选排序。

但不能覆盖 Required Feature 和实际可用性。

## 10. 候选评分模型

### 10.1 评分目标

在通过硬性约束的候选中，计算综合评分。

```ts
interface RendererCandidateScore {
  readonly providerId: string;

  readonly capabilityScore: number;

  readonly performanceScore: number;

  readonly compatibilityScore: number;

  readonly resourceScore: number;

  readonly preferenceScore: number;

  readonly stabilityScore: number;

  readonly totalScore: number;
}
```

### 10.2 基础评分

建议采用加权模型：

\[
S = \sum_{i=1}^{n} w_i s_i
\]

其中：

- \(S\)：候选总分。
- \(w_i\)：各维度权重。
- \(s_i\)：归一化评分。

建议初始权重：

| 维度 | Balanced 权重 |
|---|---:|
| Capability | 30% |
| Performance | 20% |
| Compatibility | 15% |
| Resource | 10% |
| Preference | 15% |
| Stability | 10% |

权重属于策略配置，不得固化在 Renderer Provider 内部。

### 10.3 评分数据来源

评分只能使用：

- 实际 Capability 检测结果。
- 可验证的运行环境信息。
- 当前场景需求。
- 用户配置。
- 已观测的运行指标。

不得虚构 GPU 性能分数。

### 10.4 缺失数据

无法获取的性能指标应采用中性处理或降低置信度。

不得将缺失指标直接解释为高性能。

### 10.5 评分解释

每次自动选择必须能够输出：

- 候选评分。
- 各维度得分。
- 排除原因。
- 最终选择原因。
- 评分策略版本。

## 11. 候选排序

### 11.1 排序流程

```text
Renderer Registry
       |
       v
Candidate Discovery
       |
       v
Capability Detection
       |
       v
Hard Constraint Filtering
       |
       v
Candidate Scoring
       |
       v
Candidate Sorting
       |
       v
Initialization Attempt
       |
       v
Selected Renderer
```

### 11.2 排序规则

排序必须满足：

1. 硬性约束不满足的候选排除。
2. 用户 Strict 配置优先。
3. 用户 Preferred 配置优先尝试。
4. Required Feature 满足程度不得被低权重维度抵消。
5. 总分相同时按明确的稳定规则排序。
6. 不得依赖不稳定的注册顺序作为唯一决策依据。

### 11.3 稳定排序

建议使用：

1. Total Score。
2. User Preferred Order。
3. Provider Priority。
4. Backend ID。

保证相同输入和相同策略版本得到相同候选顺序。

## 12. Renderer 初始化协调

### 12.1 选择与初始化分离

Selector 只负责候选选择。

Renderer Lifecycle Manager 负责实际实例创建和初始化。

### 12.2 初始化事务

```text
Selection Result
       |
       v
Create Renderer
       |
       v
Initialize Renderer
       |
       +------> Success
       |           |
       |           v
       |        Activate
       |
       +------> Failure
                   |
                   v
             Record Failure
                   |
                   v
             Try Next Candidate
```

### 12.3 初始化失败

初始化失败必须返回：

- Provider ID。
- Backend。
- Failure Stage。
- Error Category。
- Diagnostics。
- Retryable。
- Fallback Allowed。

### 12.4 回退规则

Auto 模式下可以尝试下一个合格候选。

Preferred 模式依据 `allowFallback` 决定。

Strict 模式不得回退。

### 12.5 初始化并发

默认不并发初始化多个 GPU Renderer。

原因：

- 多个 Context/Device 可能增加资源压力。
- 初始化可能产生较大 GPU 资源分配。
- 竞争结果会影响确定性。
- 多个初始化过程可能占用相同 Canvas。

如果未来支持并发预热，必须建立独立资源预算和取消策略。

## 13. Renderer Manager

### 13.1 定位

Renderer Manager 是 Renderer 生命周期的管理中心。

它协调 Selector、Provider、Renderer 实例和 Runtime。

### 13.2 接口

```ts
interface RendererManager {
  initialize(
    request: RendererSelectionRequest
  ): Promise<RendererManagerResult>;

  getActiveRenderer(): Renderer | undefined;

  switchRenderer(
    request: RendererSwitchRequest
  ): Promise<RendererSwitchResult>;

  recover(): Promise<RendererRecoveryResult>;

  dispose(): Promise<void>;
}
```

### 13.3 内部职责

- Provider 注册管理。
- Renderer 实例创建。
- Renderer 初始化。
- 当前实例管理。
- 实例切换。
- 旧实例释放。
- 失败恢复。
- 生命周期事件发布。

### 13.4 Active Renderer

同一 Runtime 实例默认只有一个 Active Renderer。

可以存在非活动候选实例，但不得同时控制同一个 Canvas 输出目标。

## 14. Renderer 运行时切换

### 14.1 切换场景

以下情况可能触发 Renderer 切换：

- 用户修改 Renderer Preference。
- 当前 Renderer 发生不可恢复错误。
- WebGPU Device Lost。
- WebGL Context Lost。
- 新的 Render Requirement 超出当前能力。
- Runtime 资源预算发生变化。
- 当前后端性能无法满足目标。

### 14.2 切换流程

```text
Active Renderer
      |
      v
Switch Requested
      |
      v
Validate New Requirement
      |
      v
Select Candidate
      |
      v
Create New Renderer
      |
      v
Initialize New Renderer
      |
      v
Restore Scene Resources
      |
      v
Render Validation Frame
      |
      v
Commit Switch
      |
      v
Dispose Old Renderer
```

### 14.3 切换事务

Renderer 切换必须具备事务语义：

- Prepare。
- Initialize。
- Restore。
- Validate。
- Commit。
- Cleanup。

### 14.4 失败回滚

如果新 Renderer 初始化失败：

- 旧 Renderer 仍然有效时，继续使用旧 Renderer。
- 旧 Renderer 已失效时，继续尝试合格回退候选。
- 无候选可用时，向 Runtime 返回最终失败。

### 14.5 Scene 保持不变

切换 Renderer 不得修改：

- Scene Snapshot。
- Scene Node Identity。
- Geometry Domain Data。
- Pattern Definition。
- Layout Result。
- Motion Timeline。
- Color Definition。
- Material Definition。

后端专属资源可以重新创建。

### 14.6 首帧验证

新 Renderer 应在正式提交切换前完成必要的初始化和验证。

可以采用离屏或受控验证目标，避免初始化失败时直接破坏现有输出。

## 15. Renderer 资源迁移

### 15.1 迁移原则

Renderer 切换不是 GPU Handle 的直接转移。

Renderer A 的 GPU 资源不得直接交给 Renderer B 使用。

### 15.2 可迁移数据

可以迁移：

- Scene Snapshot。
- Render Graph。
- Render Execution Plan（需要重新验证时）。
- CPU Geometry Data。
- CPU Texture Source。
- Material Definition。
- Shader Source。
- Resource Descriptor。
- Random Seed。
- Runtime Configuration。

### 15.3 不可直接迁移数据

不得直接迁移：

- WebGLBuffer。
- WebGLTexture。
- WebGLProgram。
- GPUBuffer。
- GPUTexture。
- GPURenderPipeline。
- GPUComputePipeline。
- WebGL Context。
- GPUDevice。

### 15.4 迁移流程

```text
Old Renderer
      |
      v
Export Rebuildable Descriptors
      |
      v
Preserve CPU-side Data
      |
      v
Create New Renderer
      |
      v
Recreate GPU Resources
      |
      v
Rebuild Backend Bindings
      |
      v
Render Validation Frame
```

## 16. 自动降级策略

### 16.1 降级层级

建议降级顺序：

1. 关闭非关键高级 Effect。
2. 降低离屏目标分辨率。
3. 降低曲线细分等级。
4. 采用简化 Material。
5. 将部分计算移交 CPU。
6. 切换 WebGPU 到 WebGL。
7. 切换 WebGL 到 Canvas2D。

该顺序是建议策略，不是所有场景的固定顺序。

### 16.2 降级约束

降级不得：

- 修改 Scene Domain Data。
- 改变节点身份。
- 改变 Geometry 拓扑定义。
- 破坏透明度语义。
- 静默丢弃关键效果。
- 隐藏实际执行能力差异。

### 16.3 降级结果

```ts
interface RendererDegradationResult {
  readonly originalBackend: RendererBackendType;

  readonly activeBackend: RendererBackendType;

  readonly degradedFeatures: readonly RendererFeature[];

  readonly reason: string;

  readonly diagnostics: readonly RendererDiagnostic[];
}
```

### 16.4 用户可见性

如果降级显著影响视觉输出，必须通过诊断事件和公开状态让调用方能够感知。

## 17. Renderer Selection API

### 17.1 请求模型

```ts
interface RendererSelectionRequest {
  readonly preference: RendererPreference;

  readonly requirement: RendererRequirement;

  readonly policy: RendererSelectionPolicy;

  readonly detectionContext: RendererDetectionContext;
}
```

### 17.2 选择接口

```ts
interface RendererSelector {
  select(
    request: RendererSelectionRequest
  ): Promise<RendererSelectionResult>;

  explain(
    result: RendererSelectionResult
  ): RendererSelectionExplanation;
}
```

### 17.3 选择解释

```ts
interface RendererSelectionExplanation {
  readonly selectedBackend: RendererBackendType;

  readonly summary: string;

  readonly reasons: readonly string[];

  readonly rejectedCandidates: readonly string[];

  readonly limitations: readonly string[];
}
```

### 17.4 选择结果与实例分离

`RendererSelectionResult` 只描述选择结果。

不得直接返回具体 GPU Context、Device 或 Renderer 内部对象。

## 18. Runtime 配置集成

### 18.1 Runtime 配置

建议将 Renderer Preference 纳入 Runtime Configuration。

```ts
interface RuntimeRendererConfiguration {
  readonly preference: RendererPreference;

  readonly policy: RendererSelectionPolicy;

  readonly allowRuntimeSwitch: boolean;

  readonly allowFeatureDegradation: boolean;

  readonly diagnosticsEnabled: boolean;
}
```

### 18.2 配置变更

当 Renderer Preference 或 Renderer Requirement 发生变化时：

1. 生成配置变更记录。
2. 重新评估当前 Renderer。
3. 判断是否需要切换。
4. 执行切换事务。
5. 发布配置变更结果。

### 18.3 避免无效切换

如果当前 Renderer 已满足新配置，不应仅因配置对象变化而重复初始化。

### 18.4 配置与选择结果

配置描述用户意图。

选择结果描述运行时决策。

二者必须分离保存。

## 19. 事件与可观测性

### 19.1 事件类型

```ts
type RendererSelectionEventType =
  | "renderer:selection-started"
  | "renderer:candidate-discovered"
  | "renderer:candidate-rejected"
  | "renderer:candidate-selected"
  | "renderer:initialization-started"
  | "renderer:initialization-failed"
  | "renderer:initialization-completed"
  | "renderer:switch-started"
  | "renderer:switch-committed"
  | "renderer:switch-failed"
  | "renderer:degraded"
  | "renderer:recovery-started"
  | "renderer:recovery-completed";
```

### 19.2 事件内容

```ts
interface RendererSelectionEvent {
  readonly type: RendererSelectionEventType;

  readonly timestamp: number;

  readonly selectionId?: string;

  readonly rendererId?: string;

  readonly backend?: RendererBackendType;

  readonly reason?: string;

  readonly diagnostics?: readonly RendererDiagnostic[];
}
```

### 19.3 关键指标

| 指标 | 说明 |
|---|---|
| Candidate Count | 候选数量 |
| Rejected Candidate Count | 排除数量 |
| Capability Detection Duration | 能力检测耗时 |
| Selection Duration | 选择耗时 |
| Initialization Duration | 初始化耗时 |
| Switch Duration | 切换耗时 |
| Fallback Count | 回退次数 |
| Degradation Count | 降级次数 |
| Recovery Success Rate | 恢复成功率 |
| Selection Failure Count | 选择失败次数 |

### 19.4 选择日志

必须能够回答：

- 为什么选择 WebGPU？
- 为什么没有选择 WebGL？
- 为什么排除了 Canvas2D？
- 哪些 Required Feature 不满足？
- 哪些能力发生了降级？
- 初始化失败发生在哪个阶段？
- 当前选择是否符合用户偏好？

## 20. 错误模型

### 20.1 错误类型

```ts
type RendererSelectionErrorCategory =
  | "no-provider-registered"
  | "no-available-candidate"
  | "required-feature-unavailable"
  | "strict-backend-unavailable"
  | "capability-detection-failed"
  | "candidate-initialization-failed"
  | "fallback-exhausted"
  | "renderer-switch-failed"
  | "renderer-recovery-failed"
  | "resource-migration-failed";
```

### 20.2 错误处理

错误处理必须区分：

- 选择失败。
- 初始化失败。
- 切换失败。
- 恢复失败。
- 资源迁移失败。

不得将所有问题统一包装为 Renderer Initialization Error。

### 20.3 错误传播

Renderer Selector 的决策错误传递给 Renderer Manager。

Renderer Manager 将最终状态传递给 Runtime。

Runtime 决定是否终止实例、降级或向应用层报告。

## 21. 测试规范

### 21.1 Registry 测试

- Provider 注册。
- Provider 注销。
- 重复注册。
- Provider 查询。
- 多 Provider 同 Backend。
- 空 Registry。

### 21.2 Capability Matching 测试

- Required Feature 全部满足。
- Required Feature 部分缺失。
- Preferred Feature 缺失。
- Partial Capability。
- Unsupported Capability。
- 资源预算不足。

### 21.3 Preference 测试

- Auto。
- Preferred。
- Strict。
- Allow Fallback。
- 禁止 Fallback。
- Preferred Order。

### 21.4 Selection Policy 测试

- Performance。
- Compatibility。
- Quality。
- Balanced。
- User Preference。
- 评分相同。
- 缺失性能数据。

### 21.5 Initialization 测试

- 首选候选成功。
- 首选候选失败。
- 第二候选成功。
- 全部候选失败。
- Strict 初始化失败。
- 初始化任务取消。

### 21.6 Runtime Switch 测试

- WebGPU 切换到 WebGL。
- WebGL 切换到 Canvas2D。
- Canvas2D 切换到 WebGPU。
- 新 Renderer 初始化失败。
- 资源重建失败。
- 旧 Renderer 仍可使用。
- 旧 Renderer 已不可用。

### 21.7 确定性测试

相同：

- Provider 集合。
- Capability Report。
- Preference。
- Requirement。
- Policy。

必须生成一致的候选排序和选择决策。

## 22. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| RSEL-001 | 实现 Renderer Registry | P0 |
| RSEL-002 | 实现 Renderer Provider Contract | P0 |
| RSEL-003 | 支持 WebGPU/WebGL/Canvas2D Provider | P0 |
| RSEL-004 | 支持 Renderer Candidate | P0 |
| RSEL-005 | 支持 Capability Detection | P0 |
| RSEL-006 | 支持 Required Feature Matching | P0 |
| RSEL-007 | 支持 Preferred Feature Matching | P0 |
| RSEL-008 | 支持 Auto Preference | P0 |
| RSEL-009 | 支持 Preferred Preference | P0 |
| RSEL-010 | 支持 Strict Preference | P0 |
| RSEL-011 | 支持 Selection Policy | P1 |
| RSEL-012 | 支持候选评分 | P1 |
| RSEL-013 | 支持稳定候选排序 | P0 |
| RSEL-014 | 支持初始化失败回退 | P0 |
| RSEL-015 | 支持 Renderer Manager | P0 |
| RSEL-016 | 支持运行时切换 | P0 |
| RSEL-017 | 支持切换事务与回滚 | P0 |
| RSEL-018 | 支持资源重建和迁移 | P0 |
| RSEL-019 | 支持自动降级 | P1 |
| RSEL-020 | 支持选择解释 | P0 |
| RSEL-021 | 支持结构化事件 | P0 |
| RSEL-022 | 支持选择诊断 | P0 |
| RSEL-023 | 通过确定性测试 | P0 |
| RSEL-024 | 通过多后端切换集成测试 | P0 |

## 23. 分阶段实施计划

### Phase 1：Provider 与 Registry

- 定义 RendererProvider。
- 定义 RendererRegistry。
- 实现 Canvas2D Provider。
- 实现 WebGL Provider。
- 实现 WebGPU Provider。
- 建立 Provider 单元测试。

### Phase 2：Capability Matching

- 定义 Renderer Requirement。
- 定义 Capability Report。
- 实现 Required Feature 匹配。
- 实现 Preferred Feature 匹配。
- 实现 Resource Budget 匹配。
- 建立能力匹配测试。

### Phase 3：Preference 与 Selection

- 实现 Auto。
- 实现 Preferred。
- 实现 Strict。
- 实现 Selection Policy。
- 实现候选评分。
- 实现稳定排序。
- 实现选择解释。

### Phase 4：Renderer Manager

- 实现 Renderer 创建。
- 实现 Renderer 初始化。
- 实现候选回退。
- 实现 Active Renderer 管理。
- 实现初始化失败处理。

### Phase 5：运行时切换

- 实现切换事务。
- 实现资源重建。
- 实现切换验证。
- 实现失败回滚。
- 实现自动降级。
- 实现 Runtime 集成。

### Phase 6：可观测性与质量

- 实现事件系统。
- 实现选择诊断。
- 实现指标采集。
- 完成确定性测试。
- 完成跨后端切换测试。
- 完成文档和示例。

## 24. 禁止事项

1. 禁止将 Renderer Selector 与 Renderer 实现耦合。
2. 禁止仅根据 User Agent 选择 Renderer。
3. 禁止将 WebGPU 存在等同于 WebGPU 初始化成功。
4. 禁止将 Provider 存在等同于 Renderer 可用。
5. 禁止忽略 Required Feature。
6. 禁止通过总评分覆盖硬性约束。
7. 禁止 Strict 模式自动切换其他后端。
8. 禁止将用户偏好默默覆盖。
9. 禁止无诊断地降级视觉功能。
10. 禁止无约束并发初始化多个 GPU Renderer。
11. 禁止在切换失败时无条件销毁仍可使用的旧 Renderer。
12. 禁止跨后端直接迁移 GPU Handle。
13. 禁止 Renderer 切换修改 Scene Domain Data。
14. 禁止 Renderer Selector 直接执行 GPU 命令。
15. 禁止将实际性能指标缺失解释为高性能。
16. 禁止使用不可解释的随机评分。
17. 禁止在 Runtime 配置未变化时无意义地重复切换。
18. 禁止将选择决策与 Renderer 实例混为一体。

## 25. 冻结建议

建议冻结以下架构决策：

1. Renderer Provider 与 Renderer Instance 分离。
2. Renderer Registry 统一管理 Provider。
3. Renderer Selector 负责能力匹配和选择决策。
4. Renderer Manager 负责实例生命周期和切换。
5. WebGPU、WebGL、Canvas2D 作为标准后端。
6. Renderer Preference 支持 Auto、Preferred、Strict。
7. Required Feature 是硬性约束。
8. Preferred Feature 参与候选排序。
9. 候选评分必须可解释和可重复。
10. 初始化失败支持受控回退。
11. Runtime 切换采用事务模型。
12. 后端切换依赖 CPU 侧可重建数据。
13. GPU Handle 不得跨 Renderer 迁移。
14. Renderer 降级必须可观测。
15. Scene Domain Data 不因 Renderer 切换而改变。

**当前规范状态：Proposed。**

完成 Provider、Capability Matching、自动选择、初始化回退和运行时切换测试后，再考虑冻结。

---

## 附录 A：完整选择架构

```text
Runtime Configuration
        |
        v
Renderer Preference
        |
        v
Renderer Selection Request
        |
        v
Renderer Selector
        |
        +-----------------------+
        |                       |
        v                       v
Renderer Registry       Renderer Requirement
        |                       |
        v                       |
Renderer Providers             |
        |                       |
        v                       v
Capability Detection
        |
        v
Candidate Discovery
        |
        v
Hard Constraint Filtering
        |
        v
Candidate Scoring
        |
        v
Stable Sorting
        |
        v
Renderer Selection Result
        |
        v
Renderer Manager
        |
        v
Renderer Initialization
        |
        v
Active Renderer
```

## 附录 B：运行时切换状态机

```text
Active
  |
  v
Switch Requested
  |
  v
Preparing
  |
  v
Initializing
  |
  v
Restoring Resources
  |
  v
Validating
  |
  +------> Validation Failed
  |               |
  |               v
  |          Rollback
  |               |
  |               v
  |          Keep Old Renderer
  |
  v
Committing
  |
  v
Disposing Old Renderer
  |
  v
Active New Renderer
```

## 附录 C：关键架构决策

**ADR-RSEL-001：Provider/Instance Separation**

Provider 负责创建 Renderer，Renderer Instance 负责实际执行和资源管理。

**ADR-RSEL-002：Capability-driven Selection**

后端选择必须以实际 Capability 和任务 Requirement 为基础。

**ADR-RSEL-003：Preference Modes**

支持 Auto、Preferred、Strict 三种选择模式。

**ADR-RSEL-004：Hard Constraint First**

Required Feature 和环境约束优先于评分和偏好。

**ADR-RSEL-005：Explainable Selection**

选择过程必须可解释、可诊断和可重复。

**ADR-RSEL-006：Transactional Switching**

Renderer 运行时切换必须采用事务模型，支持失败回滚。

**ADR-RSEL-007：Backend Resource Isolation**

不同 Renderer 的 GPU Handle 不得直接迁移。

**ADR-RSEL-008：Semantic Invariance**

Renderer 切换不得改变领域语义结果。

