# GAQ-05-08：Worker 安全边界、隔离与运行环境治理规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-05-08 |
| 规范名称 | Worker 安全边界、隔离与运行环境治理规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 规范系列 | GAQ-05 Worker 与并行计算 |
| 当前版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 适用范围 | Worker Runtime、Task Scheduler、Worker Pool、Resource Manager、Renderer、Plugin Runtime |
| 上游规范 | GAQ-01、GAQ-04、GAQ-05-01～GAQ-05-07 |

---

## 1. 规范目标

本规范定义 Generative Geometric Art Engine 中 Worker 的安全边界、运行环境隔离、代码执行限制、消息信任模型、资源访问权限和故障 containment 机制。

Worker 是并行计算和渲染执行环境，不应被视为天然可信的安全沙箱。

本规范的目标：

1. 明确 Main Thread、Worker、Renderer 和 Plugin 之间的信任边界。
2. 建立 Worker 消息输入验证机制。
3. 限制 Worker 对资源、任务和运行时能力的访问范围。
4. 隔离不同 Runtime、不同任务和不同插件的执行状态。
5. 防止恶意或错误输入造成资源耗尽、无限计算和内存泄漏。
6. 建立 Worker 崩溃、超时和异常行为的隔离与恢复机制。
7. 建立 CSP、跨源隔离和浏览器安全策略的兼容边界。
8. 防止 Worker 权限扩散及不受控制的动态代码执行。
9. 为未来 Plugin 和扩展体系提供统一安全契约。

核心原则：

**Worker 是并发执行边界，不是自动可信边界；消息是外部输入，资源访问必须授权，执行能力必须受限。**

## 2. 设计范围

### 2.1 包含范围

- Worker Trust Boundary
- Execution Isolation
- Runtime Identity
- Worker Identity
- Task Authorization
- Message Validation
- Resource Access Control
- Capability-based Security
- Plugin Isolation
- Worker Resource Limits
- Execution Timeout
- Cancellation Enforcement
- CSP Compatibility
- Cross-Origin Isolation
- Worker Script Loading
- Error Containment
- Security Diagnostics
- Browser Environment Compatibility

### 2.2 非目标

本规范不负责：

- 替代浏览器自身安全机制。
- 提供操作系统级进程隔离。
- 实现通用 JavaScript 安全沙箱。
- 保证同源脚本之间具有浏览器级安全隔离。
- 对恶意浏览器扩展或已被攻陷的页面环境提供完整防护。
- 负责用户身份认证系统。
- 负责网络服务端安全架构。
- 将 Worker 作为执行不可信任意代码的默认环境。

## 3. 安全架构与信任边界

### 3.1 执行环境

系统包含以下执行环境：

| 执行环境 | 主要职责 | 信任定位 |
|---|---|---|
| Main Thread | Runtime 管理、UI 集成、调度 | Runtime 权威协调方 |
| Worker Runtime | 并行计算与任务执行 | 受限执行方 |
| Render Worker | OffscreenCanvas 渲染 | 受限渲染执行方 |
| Renderer Backend | Canvas2D/WebGL/WebGPU | 受控执行组件 |
| Plugin Runtime | 扩展能力执行 | 按来源和能力分类 |
| Resource Manager | 资源登记、授权、生命周期 | 资源管理权威方 |

### 3.2 信任模型

默认采用以下信任原则：

- Main Thread 不得无条件信任 Worker 返回的数据。
- Worker 不得无条件信任 Main Thread 传入的复杂数据。
- Plugin 不得默认获得 Runtime 全部权限。
- Renderer 不得绕过 Resource Manager 获取其他执行环境的资源。
- Task 不得通过伪造 ID 获取其他 Task 的结果。
- Resource ID 不等于访问授权。
- 同一页面中的 Worker 不构成相互独立的安全主体。

### 3.3 信任边界图

```mermaid
flowchart TB
    A["Application / User Input"]
    B["Runtime Authority"]
    C["Worker Security Gateway"]
    D["Compute Worker"]
    E["Render Worker"]
    F["Renderer Backend"]
    G["Resource Manager"]
    H["Plugin Runtime"]

    A --> B
    B --> C
    C --> D
    C --> E
    E --> F
    D --> G
    E --> G
    B --> G
    H --> C
    G --> B
```

所有跨边界调用必须经过明确的消息验证和权限检查。

## 4. Runtime Identity 与执行身份

### 4.1 身份体系

每个执行上下文必须具有稳定的逻辑身份：

- runtimeId
- workerId
- taskId
- rendererId
- pluginId（插件适用）
- resourceId

这些 ID 用于关联和授权，不应被当作秘密凭证。

### 4.2 执行身份

```ts
interface ExecutionIdentity {
  runtimeId: string;

  workerId?: string;
  taskId?: string;

  rendererId?: string;
  pluginId?: string;

  generation: number;
}
```

### 4.3 身份校验

接收消息时必须验证：

1. Runtime 是否仍然有效。
2. Worker 是否属于当前 Runtime。
3. Task 是否由当前 Runtime 授权。
4. 消息是否属于当前 Worker Generation。
5. Resource 是否属于允许访问的资源范围。
6. Plugin 是否拥有所需能力。

禁止仅根据消息中的 `runtimeId`、`workerId` 或 `resourceId` 判断授权。

身份与授权上下文必须由可信的控制面维护。

## 5. Worker 隔离模型

### 5.1 隔离维度

系统应支持以下逻辑隔离：

| 隔离维度 | 目标 |
|---|---|
| Runtime Isolation | 不同 Runtime 的任务和资源相互隔离 |
| Worker Isolation | Worker 内部状态独立 |
| Task Isolation | 任务输入输出与临时资源隔离 |
| Renderer Isolation | Renderer 私有资源独立 |
| Plugin Isolation | 插件能力和资源访问受限 |
| Resource Isolation | 资源访问遵守 Owner 和 Lease |
| Failure Isolation | 单个 Worker 故障不影响整个 Runtime |

### 5.2 Worker 隔离边界

Dedicated Worker 可以提供独立的 JavaScript 执行上下文，但不意味着：

- 独立操作系统进程。
- 独立安全主体。
- 独立 GPU 设备。
- 完整的内存配额隔离。
- 自动防止同源恶意代码访问。
- 自动阻止浏览器资源耗尽。

### 5.3 Worker Pool 隔离

Worker Pool 应按 Runtime 或安全域进行逻辑分组。

不同安全域之间不得默认共享：

- 可变资源。
- Task Queue。
- Plugin Capability。
- Runtime 私有缓存。
- 未授权的 MessagePort。

允许共享浏览器级底层能力，但必须通过显式资源协议管理。

### 5.4 Worker 重用

Worker Pool 可以重用 Worker，但必须避免前一个 Task 的状态污染后一个 Task。

任务完成后应：

1. 清理 Task Scope。
2. 释放临时资源。
3. 移除 Task 专属监听器。
4. 清除临时状态。
5. 结束或清理未完成的异步操作。
6. 验证 Worker 仍然处于健康状态。

对于无法可靠清理的 Worker，应直接销毁并重建，而不是继续复用。

## 6. Capability-based Security

### 6.1 设计原则

Worker 权限采用 Capability-based Security。

Capability 表示执行主体获得的明确能力，不代表完整 Runtime 权限。

例如：

- geometry.compute
- pattern.generate
- layout.calculate
- motion.evaluate
- color.resolve
- material.compile
- renderer.execute
- resource.read
- resource.write
- resource.transfer
- image.decode
- diagnostics.read

### 6.2 Capability Descriptor

```ts
type WorkerCapability =
  | "geometry.compute"
  | "pattern.generate"
  | "layout.calculate"
  | "motion.evaluate"
  | "color.resolve"
  | "material.compile"
  | "renderer.execute"
  | "resource.read"
  | "resource.write"
  | "resource.transfer"
  | "image.decode"
  | "diagnostics.read";

interface CapabilityGrant {
  grantId: string;

  runtimeId: string;
  workerId: string;

  capabilities: WorkerCapability[];

  resourceScopes: string[];

  expiresAt?: number;

  generation: number;
}
```

### 6.3 最小权限原则

- Worker 只获得完成任务所需的最小能力。
- Compute Worker 默认不获得 Renderer 管理权限。
- Render Worker 不得修改 Runtime 配置。
- Asset Worker 不得访问无关 Scene 资源。
- Plugin 不得默认获得任意资源读写权限。
- Capability 不得通过普通消息自行扩展。

### 6.4 权限检查

每次受保护操作都必须执行权限检查。

授权失败必须返回结构化错误。

禁止将“Worker 已启动”视为“Worker 拥有全部权限”。

### 6.5 Capability 生命周期

Capability 应绑定：

- Runtime Identity。
- Worker Identity。
- Generation。
- 有效期或作用域。
- 资源访问范围。

Worker 重建后，旧 Generation 的 Capability 必须失效。

## 7. Worker Message Security

### 7.1 消息输入验证

所有 Worker 消息均视为需要验证的输入。

验证项目：

- Protocol Version。
- Message Type。
- Message Size。
- Required Fields。
- Field Types。
- Numeric Range。
- String Length。
- Array Length。
- Nesting Depth。
- Resource References。
- Runtime Identity。
- Worker Generation。
- Task Authorization。

### 7.2 消息大小限制

系统应为不同消息类型设置独立大小限制。

例如：

| 消息类别 | 限制策略 |
|---|---|
| Control Message | 小型固定上限 |
| Task Descriptor | 按任务类型限制 |
| Progress Message | 限制频率和载荷 |
| Scene Snapshot | 按资源预算限制 |
| Geometry Buffer | 按 Buffer Budget 限制 |
| Image Resource | 按像素数和解码成本限制 |
| Diagnostics | 限制输出频率和长度 |

具体阈值由 Runtime 配置和目标环境决定，不得写死为所有浏览器通用的固定值。

### 7.3 消息防重放

对于需要状态变更的消息，应校验：

- correlationId。
- sequenceNumber。
- generation。
- transactionId。
- 当前任务状态。

重复消息必须具有明确处理规则。

### 7.4 协议兼容

Worker Message Protocol 必须具有协议版本。

不支持的协议版本应拒绝执行，不得通过猜测字段含义继续运行。

### 7.5 消息错误

```ts
interface WorkerSecurityError {
  code: string;

  category:
    | "identity"
    | "authorization"
    | "validation"
    | "protocol"
    | "resource"
    | "quota"
    | "execution";

  message: string;

  retryable: boolean;

  taskId?: string;
  workerId?: string;
}
```

错误信息不得包含不必要的敏感环境信息。

## 8. Task 执行安全

### 8.1 Task Contract

每个 Task 必须具有明确的执行契约：

- Task Type。
- Input Schema。
- Output Schema。
- Required Capabilities。
- Resource Budget。
- Execution Deadline。
- Cancellation Policy。
- Retry Policy。
- Idempotency。
- Generation。

### 8.2 输入数据约束

Worker 不得无边界接受：

- 超大数组。
- 深层嵌套对象。
- 无限递归结构。
- 非法数值。
- NaN 或 Infinity（不符合具体算法契约时）。
- 负数尺寸。
- 超出约束的几何精度。
- 非法图像尺寸。
- 无效资源引用。

领域数据必须经过 Schema Validation 和 Domain Validation。

### 8.3 执行时间限制

Task 必须有执行预算。

系统应支持：

- Deadline。
- Timeout。
- Cancellation。
- Watchdog。
- Worker Termination。

需要注意：JavaScript Worker 无法保证对任意同步无限循环执行协作式取消。

对于不响应取消的 Worker，必须允许通过终止 Worker 进行强制隔离。

### 8.4 计算复杂度约束

高成本算法必须具有明确的复杂度边界。

例如：

- Geometry 顶点数量上限。
- Pattern 递归深度上限。
- Layout 迭代次数上限。
- Motion Sample 数量上限。
- Color LUT 尺寸上限。
- Material 纹理数量上限。

算法不得仅依赖任务超时作为唯一资源保护手段。

## 9. 资源访问安全

### 9.1 Resource Access Control

资源访问必须通过 Resource Manager 授权。

检查：

1. Resource Identity。
2. Owner。
3. Lease。
4. Capability。
5. Generation。
6. Resource Scope。
7. Access Mode。

### 9.2 访问权限

| 权限 | 允许操作 |
|---|---|
| Read | 读取资源 |
| Write | 修改资源 |
| Transfer | 转移资源 |
| Dispose | 释放资源 |
| Reconstruct | 重建资源 |

权限之间不能默认继承。

例如，Read 不意味着 Write；Write 不意味着 Dispose。

### 9.3 资源范围

资源访问范围必须与 Runtime、Worker、Task 和 Renderer 生命周期一致。

禁止：

- 使用猜测 Resource ID 访问资源。
- 访问其他 Runtime 的私有资源。
- 访问已释放资源。
- 使用旧 Generation 的资源句柄。
- 在没有 Lease 的情况下修改共享资源。

### 9.4 Transferable 安全

Transferable 转移必须验证：

- 当前 Owner。
- 目标 Worker。
- Transfer Capability。
- Resource Version。
- Resource Generation。
- Transfer Transaction。

转移后必须更新逻辑所有权记录。

## 10. Plugin 安全边界

### 10.1 Plugin 与 Worker 的关系

Plugin Runtime 和 Worker Runtime 是不同概念。

Worker 不能自动使 Plugin 安全。

如果 Plugin 使用 Worker 执行，应继续执行 Plugin Capability 检查。

### 10.2 Plugin 权限模型

Plugin 应具有明确声明的能力：

- Geometry Extension。
- Pattern Extension。
- Layout Extension。
- Motion Extension。
- Color Extension。
- Material Extension。
- Renderer Extension。
- Diagnostics Extension。

扩展能力必须通过 Runtime 注册和授权。

### 10.3 Plugin 输入输出

Plugin 必须通过明确的 Extension Contract 交换数据。

禁止 Plugin 直接访问：

- Runtime 内部状态。
- Resource Registry 私有数据。
- 其他 Plugin 的私有资源。
- Renderer 未公开的 GPU 句柄。
- 未授权的 Worker MessagePort。

### 10.4 不可信 Plugin

对不可信任的第三方代码：

- 不得将普通 Worker 当成完整安全沙箱。
- 不得默认提供 DOM、网络、文件和资源管理能力。
- 不得通过动态导入任意代码来规避扩展注册机制。
- 必须采用独立的权限策略和必要的外部隔离方案。

如果产品未来需要执行不可信插件，应单独制定插件安全架构，不得将本规范中的 Worker 隔离能力解释为完整沙箱保证。

## 11. Worker Script Loading 与代码执行

### 11.1 Worker 创建

Worker 创建应通过统一 Worker Factory。

职责：

- Script URL 管理。
- Worker Type 管理。
- Runtime Identity 注入。
- 初始化消息。
- Capability Grant。
- 错误监听。
- 生命周期管理。

### 11.2 Worker Script 来源

生产环境应优先使用：

- 包内受控 Worker Entry。
- 构建系统生成的 Worker Bundle。
- 经明确注册的扩展 Worker。

不得默认从任意外部 URL 加载 Worker 脚本。

### 11.3 动态代码执行

默认禁止将以下能力作为核心执行机制：

- `eval()`。
- `new Function()`。
- 不受控动态脚本拼接。
- 任意远程脚本执行。
- 未验证的插件代码动态加载。

如扩展机制确实需要动态模块加载，必须通过独立的模块来源、完整性、权限和兼容性策略治理。

### 11.4 Blob Worker

Blob URL Worker 可以作为受控构建或特殊运行环境下的实现方式，但必须评估：

- CSP `worker-src`。
- Blob URL 生命周期。
- 脚本来源。
- 调试和错误定位。
- 浏览器兼容性。
- 安全策略限制。

不得假设 Blob Worker 在所有部署环境中都可用。

## 12. 浏览器安全策略兼容

### 12.1 Content Security Policy

系统必须考虑 CSP 对 Worker 的影响。

重点检查：

- `worker-src`。
- `script-src`。
- `connect-src`。
- `img-src`。
- `font-src`。

Worker 创建方式必须与应用部署策略兼容。

不得要求用户无条件放宽 CSP。

### 12.2 Cross-Origin Isolation

SharedArrayBuffer 通常要求安全上下文及跨源隔离条件。

部署环境应正确处理：

- COOP。
- COEP。
- 相关跨源资源加载策略。

系统必须检测实际可用能力，而不是仅根据配置推断。

### 12.3 安全上下文

依赖安全上下文的能力必须执行运行时检测。

当能力不可用时，应：

- 禁用相关可选能力。
- 提供明确诊断。
- 使用可行的替代执行方式。

### 12.4 外部资源

图像、字体和其他外部资源必须遵守浏览器跨源访问规则。

不得假定 Worker 能绕过 CORS 或 Canvas Tainting 限制。

## 13. Worker 运行环境能力检测

### 13.1 Runtime Environment Profile

```ts
interface WorkerEnvironmentProfile {
  workerSupported: boolean;

  dedicatedWorkerSupported: boolean;

  moduleWorkerSupported: boolean;

  offscreenCanvasSupported: boolean;

  sharedArrayBufferSupported: boolean;

  crossOriginIsolated: boolean;

  webGLSupported: boolean;
  webGPUSupported: boolean;

  transferableImageBitmapSupported: boolean;

  secureContext: boolean;

  environmentVersion: string;
}
```

该接口为建议模型。能力字段必须通过实际运行环境检测获取。

### 13.2 能力检测原则

- API 存在不代表实际初始化成功。
- 初始化成功不代表长时间运行稳定。
- 可用能力不代表具有足够性能。
- 浏览器版本不代表具体 GPU 功能完整。
- 能力检测必须区分 Supported、Available、Initialized 和 Operational。

### 13.3 降级策略

| 不可用能力 | 降级方式 |
|---|---|
| Dedicated Worker | 主线程执行 |
| Module Worker | 使用受控兼容构建产物 |
| OffscreenCanvas | 主线程 Renderer |
| SharedArrayBuffer | Transferable / Clone |
| WebGPU | WebGL / Canvas2D |
| WebGL | Canvas2D |
| 跨源隔离 | 禁用依赖共享内存的路径 |

降级必须由 Runtime 和 Renderer Selector 协调，不能由业务算法静默切换执行语义。

## 14. 资源消耗与拒绝服务防护

### 14.1 资源限制

Worker 必须受到以下资源约束：

- Task Count。
- Queue Length。
- Execution Time。
- Buffer Bytes。
- Image Pixels。
- Geometry Complexity。
- GPU Resource Budget。
- Transfer Bytes。
- Concurrent Task Count。
- Retry Count。

### 14.2 限制策略

超过限制时可采取：

- Reject。
- Defer。
- Cancel。
- Throttle。
- Reduce Quality。
- Fallback。
- Terminate Worker。

具体策略必须结合任务类型和用户体验要求。

### 14.3 无界队列禁止

所有 Worker Task Queue 和 Transfer Queue 必须具有上限。

当系统压力超过阈值时，应触发背压机制，而不是持续堆积任务。

### 14.4 递归与复杂度保护

Pattern、Geometry 和 Layout 等生成算法必须限制：

- 递归深度。
- 节点数量。
- 迭代次数。
- 中间结果数量。
- 数据结构体积。

对于输入驱动的生成算法，应在实际执行前进行预算估算。

## 15. 错误隔离与恢复

### 15.1 故障分类

| 故障 | 处理方式 |
|---|---|
| Worker Script Load Failed | 初始化失败或主线程回退 |
| Worker Initialization Failed | 销毁并重新初始化 |
| Protocol Violation | 拒绝消息 |
| Authorization Failed | 拒绝操作并记录事件 |
| Task Timeout | 取消或终止 Worker |
| Worker Crash | 隔离、清理、重建 |
| Resource Access Violation | 拒绝访问 |
| Memory Pressure | 背压和资源回收 |
| Renderer Context Lost | Renderer 恢复流程 |
| GPU Device Lost | GPU 资源重建 |
| Plugin Failure | 隔离插件执行 |

### 15.2 故障传播边界

单个 Task 故障不应默认导致：

- 整个 Runtime 退出。
- 其他 Worker 全部终止。
- 其他 Plugin 被卸载。
- 所有 Renderer 资源被释放。

只有在 Runtime 级别不可恢复的错误下，才允许扩大故障影响范围。

### 15.3 Worker Termination

强制终止 Worker 后必须：

1. 更新 Worker 状态。
2. 增加 Worker Generation。
3. 使旧 Capability 失效。
4. 使旧 Task 结果失效。
5. 清理 Worker Scope。
6. 清理可确认归属的资源。
7. 处理未完成 Transfer Transaction。
8. 根据任务策略决定重试或失败。

## 16. 安全日志与可观测性

### 16.1 安全事件

建议定义：

- WORKER_IDENTITY_REJECTED
- WORKER_CAPABILITY_DENIED
- WORKER_MESSAGE_INVALID
- WORKER_PROTOCOL_VIOLATION
- WORKER_RESOURCE_ACCESS_DENIED
- WORKER_RESOURCE_TRANSFER_REJECTED
- WORKER_TASK_QUOTA_EXCEEDED
- WORKER_TASK_TIMEOUT
- WORKER_EXECUTION_TERMINATED
- WORKER_SCRIPT_LOAD_FAILED
- WORKER_ENVIRONMENT_UNSUPPORTED
- WORKER_PLUGIN_CAPABILITY_DENIED
- WORKER_GENERATION_MISMATCH

### 16.2 日志字段

```ts
interface WorkerSecurityEvent {
  eventId: string;

  eventType: string;

  runtimeId: string;
  workerId?: string;
  taskId?: string;
  pluginId?: string;

  generation: number;

  severity:
    | "info"
    | "warning"
    | "error"
    | "critical";

  timestamp: number;

  errorCode?: string;
}
```

### 16.3 日志要求

- 不记录完整敏感资源内容。
- 不记录不必要的用户数据。
- 不将消息载荷完整复制到日志。
- 安全事件必须关联 Runtime 和 Worker。
- 对重复安全事件实施采样或聚合。
- 诊断数据应具有容量上限。

## 17. 公共安全接口建议

### 17.1 WorkerSecurityManager

```ts
interface WorkerSecurityManager {
  validateIdentity(
    identity: ExecutionIdentity
  ): SecurityValidationResult;

  authorize(
    identity: ExecutionIdentity,
    capability: WorkerCapability
  ): AuthorizationResult;

  validateMessage(
    message: unknown,
    context: WorkerMessageContext
  ): MessageValidationResult;

  validateResourceAccess(
    identity: ExecutionIdentity,
    resourceId: string,
    access: ResourceAccessMode
  ): ResourceAuthorizationResult;

  grantCapabilities(
    workerId: string,
    capabilities: WorkerCapability[]
  ): CapabilityGrant;

  revokeCapabilities(
    workerId: string,
    grantId?: string
  ): void;

  getEnvironmentProfile(): WorkerEnvironmentProfile;
}
```

### 17.2 SecurityValidationResult

```ts
interface SecurityValidationResult {
  valid: boolean;

  code?: string;
  reason?: string;
}
```

### 17.3 AuthorizationResult

```ts
interface AuthorizationResult {
  authorized: boolean;

  capability: WorkerCapability;

  reason?: string;
}
```

以上接口属于架构契约建议，不要求将所有安全逻辑集中在一个类中。实现可以拆分为 Identity Validator、Capability Authorizer、Message Validator 和 Resource Access Controller。

## 18. 测试规范

### 18.1 身份与权限测试

- 未知 Runtime ID。
- 未知 Worker ID。
- 过期 Generation。
- 伪造 Task ID。
- 非法 Capability。
- 已撤销 Capability。
- 跨 Runtime 资源访问。
- 未授权资源写入。
- 未授权资源释放。

### 18.2 消息安全测试

- 缺失必需字段。
- 错误消息类型。
- 非法 Protocol Version。
- 超大消息。
- 深层嵌套数据。
- 非法数值。
- 重复消息。
- 乱序消息。
- 过期消息。
- 非法 Resource Reference。

### 18.3 资源消耗测试

- 超大 Geometry。
- 极端 Pattern 递归。
- 超大 Layout 节点数。
- 高频 Task 提交。
- Transfer Queue 堆积。
- 图像像素数量超限。
- Worker 内存持续增长。
- 长时间运行任务。

### 18.4 Worker 故障测试

- Worker 初始化失败。
- Worker Crash。
- Worker 无响应。
- Worker 不响应取消。
- Worker Termination。
- Worker 重建。
- 旧 Generation 消息回放。
- 未完成 Transfer Transaction。
- Renderer Context Lost。
- GPU Device Lost。

### 18.5 浏览器兼容测试

- CSP 严格模式。
- Module Worker。
- Blob Worker。
- SharedArrayBuffer 可用与不可用。
- OffscreenCanvas 可用与不可用。
- 跨源资源访问限制。
- 非安全上下文。
- 主线程降级路径。

## 19. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| WSEC-001 | Runtime、Worker、Task 身份明确 | P0 |
| WSEC-002 | 身份与授权分离 | P0 |
| WSEC-003 | Worker 消息默认经过验证 | P0 |
| WSEC-004 | Worker Generation 校验生效 | P0 |
| WSEC-005 | Capability 采用最小权限原则 | P0 |
| WSEC-006 | Compute Worker 默认不具有 Renderer 管理权限 | P0 |
| WSEC-007 | Resource Access 经过授权检查 | P0 |
| WSEC-008 | Resource ID 不作为访问凭证 | P0 |
| WSEC-009 | 消息大小具备限制 | P0 |
| WSEC-010 | 消息字段具备 Schema Validation | P0 |
| WSEC-011 | 重复和乱序消息具有处理策略 | P0 |
| WSEC-012 | Task 具有执行预算 | P0 |
| WSEC-013 | 无响应 Worker 可以强制终止 | P0 |
| WSEC-014 | Worker Pool 具备 Runtime 逻辑隔离 | P0 |
| WSEC-015 | Worker 重用具有状态清理机制 | P0 |
| WSEC-016 | Plugin 权限独立于 Worker 权限 | P0 |
| WSEC-017 | 不可信 Plugin 不被视为天然安全 | P0 |
| WSEC-018 | Worker Script 来源受控 | P0 |
| WSEC-019 | 动态代码执行不作为默认机制 | P0 |
| WSEC-020 | CSP 不兼容能够明确诊断 | P1 |
| WSEC-021 | SharedArrayBuffer 能力经过实际检测 | P0 |
| WSEC-022 | Cross-Origin Isolation 不可用时能够降级 | P0 |
| WSEC-023 | Worker 能力检测区分可用和初始化成功 | P0 |
| WSEC-024 | Task Queue 具有容量上限 | P0 |
| WSEC-025 | 高复杂度算法具有预算保护 | P0 |
| WSEC-026 | Worker 故障不会无条件扩散到 Runtime | P0 |
| WSEC-027 | Worker Termination 后旧权限失效 | P0 |
| WSEC-028 | 安全事件可以关联 Runtime 和 Worker | P1 |
| WSEC-029 | 安全日志不泄露完整资源内容 | P0 |
| WSEC-030 | 浏览器能力不足时具有明确降级路径 | P0 |

## 20. 分阶段实施计划

### Phase 1：基础安全身份

- Runtime Identity。
- Worker Identity。
- Generation。
- Task Authorization。
- 基础消息验证。
- 安全错误模型。

交付目标：建立可信控制面和基本身份校验。

### Phase 2：Capability 与资源访问控制

- Capability Descriptor。
- Capability Grant。
- Resource Access Control。
- Lease 校验。
- Capability Revocation。

交付目标：将 Worker 权限限制在明确授权范围。

### Phase 3：执行与资源限制

- Task Deadline。
- Timeout。
- Cancellation。
- Message Size Limit。
- Task Queue Limit。
- Resource Budget。
- Complexity Guard。

交付目标：降低错误任务和异常输入对 Runtime 的影响。

### Phase 4：环境与部署兼容

- Worker Factory。
- Script Loading Policy。
- CSP Compatibility。
- Cross-Origin Isolation Detection。
- Environment Profile。
- Capability Fallback。

交付目标：支持不同浏览器和部署环境下的安全运行。

### Phase 5：安全测试与治理

- Security Event。
- Fault Injection。
- Worker Isolation Test。
- Plugin Boundary Test。
- Resource Exhaustion Test。
- Long-running Stability Test。

交付目标：建立持续安全验证体系。

## 21. 禁止事项

1. 禁止将 Worker 解释为完整的操作系统安全沙箱。
2. 禁止信任未经验证的 Worker 消息。
3. 禁止仅凭 Resource ID 授予资源访问权。
4. 禁止 Worker 自行扩大 Capability。
5. 禁止跨 Runtime 共享可变资源而没有明确协议。
6. 禁止使用超时机制替代复杂度和资源预算。
7. 禁止假定所有 Worker 都能响应协作式取消。
8. 禁止将不可信 Plugin 直接运行在拥有完整 Runtime 权限的 Worker 中。
9. 禁止默认依赖 Blob Worker 或放宽 CSP。
10. 禁止假定 SharedArrayBuffer 在所有环境可用。
11. 禁止将 API 存在视为实际能力可用。
12. 禁止让单个 Worker 故障无条件终止整个 Runtime。
13. 禁止复用未完成状态清理的 Worker。
14. 禁止将安全日志设计为无限增长的数据存储。
15. 禁止把浏览器能力降级解释为安全校验可以省略。

## 22. 架构决策记录

### ADR-WSEC-001：Worker 不构成完整安全沙箱

决策：Worker 作为独立执行上下文和故障隔离单元，不作为完整安全边界保证。

理由：浏览器 Worker 的隔离能力受同源策略、宿主环境和浏览器实现约束。

### ADR-WSEC-002：采用 Capability-based Security

决策：Worker 通过明确授权的能力执行操作。

理由：避免将 Worker 身份与 Runtime 全部权限绑定。

### ADR-WSEC-003：消息默认不可信

决策：所有跨执行上下文消息必须进行 Schema 和上下文验证。

理由：防止错误消息、过期消息和伪造消息破坏运行状态。

### ADR-WSEC-004：不可信插件独立治理

决策：不将普通 Worker 作为不可信插件的完整安全沙箱。

理由：插件代码可能需要更强的隔离、权限控制和外部执行环境。

### ADR-WSEC-005：采用受控 Worker Factory

决策：统一管理 Worker Script 来源、初始化、权限注入和生命周期。

理由：减少分散创建 Worker 所导致的安全策略不一致。

### ADR-WSEC-006：安全降级必须显式化

决策：能力不可用时执行明确降级，并保留诊断信息。

理由：避免安全能力和执行能力在不同浏览器中出现不可解释的差异。

### ADR-WSEC-007：Worker 故障采用局部隔离

决策：优先限制故障影响范围，只有不可恢复的 Runtime 错误才扩大影响范围。

理由：提高系统稳定性和可恢复性。

## 23. 与其他规范的关系

| 规范 | 关系 |
|---|---|
| GAQ-01-03 | Runtime 生命周期与资源清理 |
| GAQ-01-05 | Runtime 事件和错误传播 |
| GAQ-01-06 | Runtime 公共 API |
| GAQ-03-03 | Snapshot 版本和事务 |
| GAQ-04-01 | Renderer 生命周期 |
| GAQ-04-05 | Renderer 选择与回退 |
| GAQ-04-07 | Renderer 资源管理 |
| GAQ-04-08 | 帧调度和执行 |
| GAQ-04-11 | Renderer 一致性验证 |
| GAQ-05-01 | Worker 执行架构 |
| GAQ-05-02 | Worker Message Protocol |
| GAQ-05-03 | Worker Pool 与调度 |
| GAQ-05-04 | Worker 故障恢复 |
| GAQ-05-05 | Semantic Pipeline 集成 |
| GAQ-05-06 | OffscreenCanvas Worker 渲染 |
| GAQ-05-07 | 资源传输与所有权 |
| GAQ-07 | Plugin 与扩展治理 |

本规范定义 Worker 的执行安全和权限边界；GAQ-07 负责扩展机制和插件生命周期的完整治理。

## 24. 冻结建议

建议将以下决策作为 GAQ-05 系列的最终冻结候选：

1. Worker 是并行执行和故障隔离单元，不是完整安全沙箱。
2. Worker 身份与操作权限分离。
3. 所有 Worker 消息默认不可信。
4. 采用 Capability-based Security。
5. 资源访问必须经过授权。
6. Task、消息和资源均具有明确的预算边界。
7. Worker 无响应时允许强制终止。
8. Worker Pool 具有 Runtime 级逻辑隔离。
9. 不可信 Plugin 必须采用独立安全治理。
10. Worker Script 来源受控。
11. CSP 和跨源隔离作为运行环境约束进行检测。
12. 能力不足时必须具有明确降级策略。

当前状态：V1.0 / Proposed，尚未冻结。

---

**文档结束**