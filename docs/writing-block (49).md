# GAQ-07-05：Plugin 安全、权限与隔离模型规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-07-05 |
| 规范名称 | Plugin 安全、权限与隔离模型规范 |
| 所属产品 | Generative Geometric Art Engine |
| NPM Package | `@regalpine/generative-art` |
| 所属系列 | GAQ-07 扩展体系治理 |
| 规范版本 | V1.0 |
| 规范状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-07-01、GAQ-07-03、GAQ-07-04、GAQ-05-01、GAQ-06-05 |
| 适用范围 | Plugin 权限声明、授权、能力访问控制、执行隔离、资源限制、安全审计和故障遏制 |

---

## 1. 概述

### 1.1 建设背景

Plugin 是 Generative Geometric Art Engine 的可扩展执行单元。Plugin 可以注册算法、图案、布局、运动、色彩、材质、Renderer 和其他扩展能力。

扩展能力增加了系统灵活性，同时引入新的安全边界：

- Plugin 可能访问不必要的引擎能力。
- Plugin 可能修改不属于自身的 Scene 数据。
- Plugin 可能创建过多任务或资源。
- Plugin 可能执行非预期的网络或文件访问。
- Plugin 可能通过共享对象污染其他扩展。
- Plugin 可能在卸载后仍保留活动任务。
- Plugin 可能通过递归调用、超大输入或无限循环耗尽资源。
- 不可信 Plugin 可能尝试突破宿主提供的执行边界。

因此必须建立统一的安全治理体系。

### 1.2 建设目标

1. 建立 Plugin 安全威胁模型。
2. 建立权限声明与授权机制。
3. 实现最小权限原则。
4. 建立 Capability 级访问控制。
5. 定义不同执行隔离等级。
6. 明确 Worker、iframe 和宿主沙箱的安全边界。
7. 建立 CPU、内存、GPU、任务和资源配额。
8. 防止 Plugin 越权访问 Runtime、Scene 和 Renderer。
9. 建立 Plugin 来源完整性和信任策略。
10. 建立安全审计、故障遏制和违规处理机制。

### 1.3 非目标

本规范不负责：

- Plugin 生命周期状态机，见 GAQ-07-04。
- Plugin API 的完整接口定义，见 GAQ-07-03。
- Plugin Marketplace 的交易和发布流程。
- 通用 Web 应用安全体系。
- 浏览器或操作系统级安全机制的实现。
- 提供绝对安全的 JavaScript 沙箱承诺。

---

## 2. 安全治理原则

### 2.1 最小权限

Plugin 只能获得完成其声明功能所必需的权限。

默认拒绝未声明、未授权和未知权限。

### 2.2 默认不可信

第三方 Plugin 默认不应被视为可信代码。

Plugin 来源可信、签名有效和代码行为安全是不同概念，不得混淆。

### 2.3 能力授权优先

通过受控 Capability API 暴露引擎能力。

禁止将 Runtime、Scene、Renderer、Resource Manager 等内部对象整体传递给 Plugin。

### 2.4 权限与执行隔离分离

权限控制决定 Plugin 可以做什么。

执行隔离决定 Plugin 在什么边界内运行。

两者必须共同生效。

### 2.5 宿主最终控制

Plugin 无权自行扩大权限、修改权限策略或改变安全等级。

### 2.6 资源配额

Plugin 的 CPU、内存、任务、资源和 GPU 使用必须受到预算约束。

### 2.7 安全失败

权限检查、隔离初始化和资源配额无法确认时，必须拒绝相关操作。

### 2.8 可审计

权限授予、拒绝、变更和安全违规必须留下结构化记录。

---

## 3. 威胁模型

### 3.1 保护资产

| 资产 | 保护目标 |
|---|---|
| Runtime | 防止未授权修改和控制 |
| Scene | 防止越权读取、修改和删除 |
| Semantic Pipeline | 防止绕过执行契约 |
| Renderer | 防止非法注册和资源滥用 |
| Worker | 防止任务资源耗尽 |
| GPU Resources | 防止超额分配和泄漏 |
| Plugin Registry | 防止未授权注册和替换 |
| User Configuration | 防止未授权读取和修改 |
| Local Assets | 防止路径越权和非法读取 |
| Network Resources | 防止未授权网络访问 |
| Other Plugins | 防止跨 Plugin 数据污染 |
| Diagnostics | 防止敏感信息泄露 |

### 3.2 威胁主体

- 恶意 Plugin。
- 存在漏洞的 Plugin。
- 被篡改的 Plugin 包。
- 受污染的依赖模块。
- 被错误配置的宿主应用。
- 恶意或异常输入数据。
- 资源消耗型算法。
- 多个 Plugin 之间的协同滥用。

### 3.3 主要威胁

| 威胁 | 风险 |
|---|---|
| Privilege Escalation | 权限提升 |
| Unauthorized Access | 越权访问 |
| Data Exfiltration | 数据外泄 |
| Resource Exhaustion | 资源耗尽 |
| Dependency Confusion | 依赖混淆 |
| Supply Chain Attack | 供应链攻击 |
| Prototype Pollution | 原型污染 |
| Arbitrary Code Execution | 非预期代码执行 |
| Cross-plugin Interference | 跨 Plugin 干扰 |
| Sandbox Escape | 隔离边界突破 |
| Stale Callback | 卸载后旧回调执行 |
| Denial of Service | 拒绝服务 |

### 3.4 安全边界

必须区分以下边界：

1. API Contract Boundary：API 契约边界。
2. Capability Boundary：能力访问边界。
3. Permission Boundary：权限授权边界。
4. Execution Boundary：执行环境边界。
5. Resource Boundary：资源预算边界。
6. Data Boundary：数据访问边界。
7. Trust Boundary：代码来源和信任边界。

API 封装本身不能被视为安全沙箱。

---

## 4. Plugin 权限模型

### 4.1 权限体系

采用 Capability-based Permission Model。

权限以具体操作能力为单位，不以 Plugin 名称或开发者身份直接推导全部访问权限。

### 4.2 权限命名

统一采用：

`<resource>.<operation>`

例如：

- `scene.read`
- `scene.write`
- `resource.read`
- `resource.allocate`
- `pipeline.register`
- `renderer.register`
- `worker.create`
- `diagnostics.read`

### 4.3 权限分类

| 类别 | 权限 | 说明 |
|---|---|---|
| Scene | scene.read | 读取授权范围内的 Scene |
| Scene | scene.write | 修改授权范围内的 Scene |
| Geometry | geometry.register | 注册几何生成器 |
| Pattern | pattern.register | 注册图案生成器 |
| Layout | layout.register | 注册布局算法 |
| Motion | motion.register | 注册运动算法 |
| Color | color.register | 注册色彩算法 |
| Material | material.register | 注册材质算法 |
| Pipeline | pipeline.register | 注册 Pipeline 扩展 |
| Renderer | renderer.register | 注册 Renderer Provider |
| Resource | resource.read | 读取授权资源 |
| Resource | resource.allocate | 分配受控资源 |
| Worker | worker.create | 创建受管理 Worker 任务 |
| Diagnostics | diagnostics.read | 读取授权诊断数据 |
| Network | network.fetch | 请求受控网络资源 |
| Storage | storage.read | 读取 Plugin 私有存储 |
| Storage | storage.write | 写入 Plugin 私有存储 |
| Export | output.export | 导出受支持的结果 |

### 4.4 权限粒度

权限不仅要声明操作类型，还应在适用时声明资源范围。

例如：

```ts
interface PermissionScope {
  resourceTypes?: string[];

  sceneIds?: string[];

  resourceIds?: string[];

  domains?: string[];

  maxBytes?: number;

  maxRequests?: number;
}
```

### 4.5 权限默认值

- 未声明权限：拒绝。
- 未知权限：拒绝。
- 权限范围不明确：拒绝高风险操作。
- 可选权限未授权：对应能力不可用。
- 必需权限未授权：Plugin 不得激活。

### 4.6 禁止的隐式权限

以下行为不得仅凭普通 Plugin 权限获得：

- 任意访问宿主文件系统。
- 任意执行系统命令。
- 任意访问所有网络地址。
- 读取其他 Plugin 的私有存储。
- 直接修改 Runtime 内部状态。
- 绕过 Scene Transaction。
- 访问未经授权的 GPU Device。
- 直接修改权限管理器。
- 动态加载未经验证的代码。

---

## 5. 权限声明与授权流程

### 5.1 Plugin Permission Manifest

Plugin Manifest 必须包含权限声明。

```ts
interface PluginPermissionManifest {
  required: PluginPermissionDeclaration[];

  optional?: PluginPermissionDeclaration[];
}

interface PluginPermissionDeclaration {
  permission: string;

  reason: string;

  scope?: PermissionScope;
}
```

### 5.2 权限申请流程

```text
Discover Plugin
      |
      v
Read Permission Manifest
      |
      v
Validate Permission Names
      |
      v
Evaluate Trust Policy
      |
      v
Evaluate User / Host Policy
      |
      v
Grant / Deny / Restrict
      |
      v
Create Permission Context
      |
      v
Activate Plugin
```

### 5.3 授权主体

授权决策由 Host Permission Manager 执行。

授权策略可以包含：

- Application Policy。
- User Policy。
- Organization Policy。
- Runtime Policy。
- Plugin-specific Policy。

低层策略不得覆盖更高优先级的拒绝规则。

### 5.4 授权决策

```ts
type PermissionDecision =
  | "granted"
  | "denied"
  | "restricted"
  | "pending";
```

`pending` 表示需要进一步授权，不得被解释为已授权。

### 5.5 权限授予结果

```ts
interface PermissionGrant {
  grantId: string;

  pluginId: string;

  instanceId: string;

  permission: string;

  scope?: PermissionScope;

  decision: PermissionDecision;

  grantedAt?: number;

  expiresAt?: number;
}
```

### 5.6 权限撤销

权限撤销后：

1. 禁止新的对应操作。
2. 检查在途操作。
3. 取消可取消任务。
4. 释放相关授权资源。
5. 更新 Capability Availability。
6. 记录撤销事件。

如果必需权限被撤销，Plugin 必须停用或进入受控故障状态。

---

## 6. 权限执行与访问控制

### 6.1 统一 Permission Guard

所有受保护的 Host API 必须经过 Permission Guard。

```text
Plugin
  |
  v
Host Capability API
  |
  v
Permission Guard
  |
  +-- Identity Check
  +-- Permission Check
  +-- Scope Check
  +-- Quota Check
  |
  v
Authorized Host Service
```

### 6.2 授权上下文

```ts
interface PermissionContext {
  pluginId: string;

  instanceId: string;

  generation: number;

  grants: readonly PermissionGrant[];

  policyVersion: string;
}
```

### 6.3 检查顺序

每次受保护操作必须执行：

1. Plugin Instance 身份验证。
2. Generation 验证。
3. 生命周期状态验证。
4. 权限存在性验证。
5. 资源范围验证。
6. 配额验证。
7. 操作参数验证。
8. Host Service 执行。

### 6.4 防止身份伪造

Plugin 不得自行指定可信的 `pluginId` 或 `instanceId`。

身份必须由 Host 在创建 Extension Context 时绑定。

### 6.5 直接对象访问

不允许将 Host 内部可变对象直接传递给 Plugin。

推荐使用：

- Read-only Snapshot。
- Narrow Interface。
- Command API。
- Query API。
- Transaction API。
- Resource Handle。

### 6.6 数据最小化

只返回完成操作所需的数据。

敏感字段应在 Host API 层过滤，而不是依赖 Plugin 自觉不读取。

---

## 7. 执行隔离模型

### 7.1 隔离等级

定义四种隔离等级。

| 等级 | 名称 | 说明 |
|---|---|---|
| L0 | Trusted In-Process | 宿主信任的进程内扩展 |
| L1 | Guarded In-Process | 受 API 和权限控制的进程内扩展 |
| L2 | Worker-Isolated | 在 Worker 执行环境中运行 |
| L3 | Sandboxed Host | 运行于受限独立宿主环境 |

### 7.2 L0：Trusted In-Process

适用：

- 引擎内置扩展。
- 经充分审核的宿主级扩展。

特点：

- 与 Host 共享 JavaScript Realm。
- 访问速度较高。
- 不具备可靠的代码隔离。
- 必须遵守 API Contract 和生命周期约束。

L0 不应开放给来源未知的第三方 Plugin。

### 7.3 L1：Guarded In-Process

适用：

- 来源可信但仍需权限约束的扩展。
- 需要直接使用部分 Host API 的扩展。

特点：

- 通过受控 Extension Context 暴露能力。
- 通过 Permission Guard 执行授权。
- 通过 Resource Budget 限制资源使用。

重要限制：

同一 JavaScript Realm 中运行的代码仍可能访问全局对象、修改共享对象或影响宿主执行。因此 L1 是 API 治理边界，不是强安全沙箱。

### 7.4 L2：Worker-Isolated

适用：

- 计算密集型扩展。
- 可序列化输入输出的算法。
- 不依赖 DOM 的图案和几何计算。

特点：

- 具有独立 Worker Global Scope。
- 使用消息协议通信。
- 可限制可传输的数据和能力。
- 通过 Task Contract 管理执行。

限制：

- Worker 不自动构成完整安全沙箱。
- Worker 仍可能消耗大量 CPU 和内存。
- 浏览器 Worker 不提供通用文件系统隔离保证。
- Worker 不自动限制网络访问。
- Worker 无法替代权限检查。
- Worker 无法可靠终止已经提交的 GPU 操作。

### 7.5 L3：Sandboxed Host

适用：

- 来源不完全可信的扩展。
- 需要较强隔离的第三方代码。
- 需要受控网络、存储或执行能力的插件环境。

可选实现：

- 受限 iframe。
- 独立 Worker Host。
- 独立 Web Application Context。
- 服务端或独立进程沙箱。

L3 必须结合宿主平台实际能力定义，不得假定所有浏览器和桌面环境提供相同隔离能力。

### 7.6 隔离等级选择

| Plugin 类型 | 建议隔离等级 |
|---|---|
| Built-in Algorithm | L0 或 L1 |
| Trusted Extension | L1 |
| Third-party Geometry Plugin | L2 |
| Third-party Pattern Plugin | L2 |
| Third-party Layout Plugin | L2 |
| Third-party Asset Processor | L2 |
| Untrusted External Plugin | L3 |
| Renderer Provider | L1 或经验证的专用执行环境 |

隔离等级必须与 Plugin 能力需求共同评估。

---

## 8. Worker 安全治理

### 8.1 Worker 创建

Worker 必须通过 Host Worker Manager 创建。

Plugin 不得绕过管理器创建无法追踪的长期 Worker。

### 8.2 Worker Context

Worker 只能获得明确授权的消息接口和资源引用。

禁止直接传入完整 Runtime、Scene Graph 或内部 Registry。

### 8.3 消息验证

所有跨 Worker 消息必须验证：

- Protocol Version。
- Message Type。
- Plugin Instance ID。
- Generation。
- Task ID。
- Payload Size。
- Payload Schema。
- Resource Reference。
- Operation Permission。

### 8.4 消息限制

必须限制：

- 单消息大小。
- 消息频率。
- 待处理消息数量。
- 并发任务数量。
- 任务执行时间。
- 可传输资源数量。

### 8.5 Worker 崩溃

Worker 异常退出时：

- 终止或标记关联任务。
- 释放可回收资源。
- 使旧 Context 失效。
- 记录故障。
- 按 GAQ-05 恢复策略决定是否重建。

### 8.6 共享内存

SharedArrayBuffer 作为可选能力。

必须考虑：

- COOP/COEP 等跨源隔离要求。
- 共享内存并发访问。
- 原子操作。
- 内存配额。
- 数据竞争。
- 生命周期管理。

默认不向第三方 Plugin 开放共享内存。

---

## 9. 资源配额与执行限制

### 9.1 配额分类

| 资源 | 配额指标 |
|---|---|
| CPU | 单任务执行预算、计算预算 |
| Memory | 内存预算估计 |
| Worker | Worker 数量 |
| Task | 并发任务数、队列长度 |
| GPU | GPU 资源预算估计 |
| Texture | 纹理数量和尺寸 |
| Buffer | Buffer 数量和字节数 |
| Scene | 节点数量和修改规模 |
| Resource | 资源数量和总大小 |
| Network | 请求数、数据量、域名范围 |
| Storage | 持久化数据量 |
| Export | 输出文件大小 |

### 9.2 配额模型

```ts
interface PluginResourceBudget {
  maxConcurrentTasks?: number;

  maxWorkerCount?: number;

  maxTaskQueueSize?: number;

  maxEstimatedMemoryBytes?: number;

  maxGpuResourceBytes?: number;

  maxTextureCount?: number;

  maxTextureDimension?: number;

  maxSceneChanges?: number;

  maxResourceCount?: number;

  maxNetworkRequests?: number;

  maxNetworkBytes?: number;

  maxStorageBytes?: number;
}
```

所有配额字段均为 Host 策略控制值，不允许 Plugin 自行提高。

### 9.3 配额来源

最终有效配额取以下约束的最严格值：

- Engine Default Budget。
- Application Budget。
- Runtime Budget。
- Plugin-specific Budget。
- User or Organization Policy。

### 9.4 CPU 限制

JavaScript 环境通常无法提供可靠的单个同步函数硬 CPU 限额。

因此采用：

- Worker 隔离。
- 任务超时。
- 协作式取消。
- 分片计算。
- 最大输入规模。
- 调度频率限制。
- 异常任务终止。

不得将任务超时描述为精确 CPU 时间限制。

### 9.5 内存限制

内存预算可以基于：

- 已知 Buffer 字节数。
- Image 尺寸估算。
- Texture 尺寸估算。
- Resource Handle 计数。
- Worker 任务估计。
- Cache 占用估计。

必须区分 Measured、Estimated 和 Unknown。

### 9.6 GPU 限制

GPU 内存使用通常无法由浏览器统一精确测量。

必须采用：

- 资源尺寸估算。
- Texture 和 Buffer 配额。
- Render Target 配额。
- 资源创建频率限制。
- GPU 资源租约。
- Context/Device Lost 处理。

### 9.7 超额处理

```ts
type QuotaExceededPolicy =
  | "reject"
  | "defer"
  | "throttle"
  | "degrade"
  | "terminate";
```

默认：

- 普通资源请求：reject。
- 可延迟任务：defer。
- 高频任务：throttle。
- 可声明降级能力：degrade。
- 恶意或严重违规行为：terminate。

---

## 10. Scene 与 Semantic Pipeline 安全边界

### 10.1 Scene 访问

Plugin 只能通过授权的 Scene API 访问数据。

读取操作优先返回不可变 Snapshot。

写入操作必须经过 Scene Transaction。

### 10.2 修改范围

Plugin 的 Scene Write 权限必须能够限制：

- 目标 Scene。
- 目标 Node。
- 可修改 Component。
- 允许的操作类型。
- 最大变更规模。

### 10.3 事务约束

Plugin 不得直接修改 Scene 内部数据结构。

必须遵循：

```text
Plugin
  |
  v
Scene Command API
  |
  v
Permission Guard
  |
  v
Scene Transaction
  |
  v
Validation
  |
  v
Commit / Rollback
```

### 10.4 Semantic Pipeline

Plugin 注册的语义扩展必须遵守对应 Layer Contract。

禁止：

- 绕过语义校验。
- 修改其他 Layer 的私有状态。
- 在未声明的阶段修改输出。
- 绕过 Runtime 执行调度。
- 将任意执行代码注入核心 Pipeline。

### 10.5 输入规模限制

必须限制：

- Geometry 顶点数量。
- Pattern 生成数量。
- Layout 节点规模。
- Motion 关键帧数量。
- Material 纹理数量。
- Color Palette 项目数量。
- 递归组合深度。

具体默认值应由 Engine Profile 配置，不在本规范中固化为跨设备通用常数。

---

## 11. Renderer 与 GPU 安全边界

### 11.1 Renderer 注册

Renderer Plugin 必须经过：

- Manifest 验证。
- Capability 检查。
- 权限检查。
- Renderer Contract 验证。
- 资源预算检查。

### 11.2 Renderer 访问

Plugin 不得直接访问其他 Renderer 的内部资源。

Renderer Provider 必须通过 Renderer Registry 和 Selector 管理。

### 11.3 GPU 资源

Plugin 创建的 GPU 资源必须：

- 记录所属 Plugin Instance。
- 受资源预算约束。
- 通过 Resource Manager 管理。
- 支持 Device Lost 处理。
- 支持确定性释放。

### 11.4 Shader 与材质

如果 Plugin 可以提供自定义 Shader：

- 必须经过语法和接口验证。
- 必须限制输入规模和资源绑定。
- 必须遵守后端能力要求。
- 必须处理编译失败。
- 不得将 Shader 编译成功视为安全证明。

### 11.5 GPU 隔离限制

同一个 GPU Device 通常不是不同 Plugin 之间的强安全隔离边界。

Host 必须通过资源所有权、资源配额和受控 API 管理 GPU 访问。

---

## 12. 网络、存储与外部资源访问

### 12.1 网络访问

网络请求必须通过 Host 提供的受控资源获取接口。

如果 Plugin 需要网络能力，必须声明 `network.fetch`。

### 12.2 域名范围

权限可以限定允许访问的域名。

禁止默认向 Plugin 开放任意网络访问。

### 12.3 SSRF 与 URL 风险

宿主在代理网络请求时必须考虑：

- 私有地址访问。
- 本地回环地址。
- 内部网络地址。
- 协议降级。
- 重定向。
- DNS 解析变化。
- 非预期端口。
- 超大响应。
- MIME 类型伪装。

具体策略由宿主应用结合部署环境实现。

### 12.4 存储隔离

Plugin 私有存储必须按 Plugin ID 和实例策略隔离。

禁止默认读取其他 Plugin 的存储空间。

### 12.5 资源引用

外部资源引用必须验证：

- URI 格式。
- 来源策略。
- 资源类型。
- 文件大小。
- 内容完整性。
- MIME 类型。
- 许可信息。

不得仅依赖文件扩展名判断内容类型。

### 12.6 本地文件访问

浏览器环境下 Plugin 不得假定拥有任意文件系统访问能力。

桌面宿主如果提供文件访问，必须通过用户授权的 Host API 和路径范围限制。

---

## 13. Plugin 来源完整性与信任

### 13.1 信任等级

| 等级 | 名称 | 说明 |
|---|---|---|
| T0 | Built-in Trusted | 引擎内置 |
| T1 | Verified Publisher | 发布者身份经过验证 |
| T2 | Verified Package | 包完整性经过验证 |
| T3 | User Approved | 用户明确批准 |
| T4 | Unknown | 来源未知 |

信任等级不等同于安全等级。

### 13.2 完整性验证

Plugin 包可以使用内容哈希验证完整性。

```ts
interface PluginIntegrity {
  algorithm: "sha256" | "sha384" | "sha512";

  digest: string;

  verified: boolean;

  verifiedAt?: number;
}
```

### 13.3 签名

签名机制可以用于验证发布者和包来源。

但必须明确：

- 签名证明来源或完整性，不证明代码无漏洞。
- 已签名代码仍可能具有恶意行为。
- 密钥撤销必须能够被宿主识别。
- 签名策略必须有明确的信任根。

### 13.4 依赖安全

依赖包必须经过版本和来源验证。

禁止：

- 未声明的运行时依赖。
- 不受控的动态依赖下载。
- 依赖版本范围无限扩张。
- 依赖解析结果不留记录。

### 13.5 可复现性

Plugin 安装记录应保存：

- Plugin ID。
- Plugin Version。
- Package Hash。
- Dependency Lock。
- Contract Version。
- Permission Grant。
- Source Metadata。

---

## 14. 安全隔离与故障遏制

### 14.1 Plugin 故障域

每个 Plugin Instance 必须具备可识别的故障域。

一个 Plugin 的失败不应自动导致整个 Runtime 失败。

### 14.2 故障分类

- Plugin-local Failure。
- Capability Failure。
- Task Failure。
- Worker Failure。
- Renderer Failure。
- Runtime Critical Failure。

### 14.3 故障处理策略

| 故障级别 | 处理 |
|---|---|
| Task | 终止任务并报告 |
| Capability | 隔离单项能力 |
| Plugin | 停用或卸载 Plugin |
| Worker | 重建执行环境 |
| Renderer | 触发 Renderer 恢复或切换 |
| Runtime | 按核心运行时故障策略处理 |

### 14.4 熔断

对重复失败的 Capability，可以采用 Circuit Breaker：

- Closed。
- Open。
- Half-open。

熔断状态必须可观察和可恢复。

### 14.5 旧实例隔离

Plugin 被卸载或重新加载后：

- 旧 Context 必须失效。
- 旧 Generation 回调必须被拒绝。
- 旧任务结果不得提交 Scene。
- 旧资源句柄不得被新实例复用，除非经过明确的所有权转移。

---

## 15. 安全审计与诊断

### 15.1 审计事件

```ts
type PluginSecurityEventType =
  | "permission.requested"
  | "permission.granted"
  | "permission.denied"
  | "permission.revoked"
  | "permission.violation"
  | "quota.exceeded"
  | "integrity.verified"
  | "integrity.failed"
  | "sandbox.initialized"
  | "sandbox.failed"
  | "resource.access.denied"
  | "plugin.isolated"
  | "plugin.terminated"
  | "security.policy.changed";
```

### 15.2 审计记录

```ts
interface PluginSecurityAuditRecord {
  auditId: string;

  timestamp: number;

  pluginId: string;

  instanceId: string;

  generation: number;

  eventType: PluginSecurityEventType;

  permission?: string;

  resourceId?: string;

  decision?: PermissionDecision;

  policyVersion: string;

  reason?: string;
}
```

### 15.3 敏感信息

审计记录不得默认保存：

- 用户隐私内容。
- 完整访问令牌。
- 密码。
- 不必要的文件内容。
- 未脱敏的网络凭据。

### 15.4 诊断视图

建议提供：

- Plugin Trust Level。
- Isolation Level。
- Granted Permissions。
- Denied Permissions。
- Resource Budget。
- Current Resource Usage。
- Active Tasks。
- Security Violations。
- Integrity Status。
- Last Security Event。

---

## 16. 安全错误模型

错误码采用 `GAQ-SEC` 前缀。

| 错误码 | 含义 |
|---|---|
| GAQ-SEC-001 | 未声明权限 |
| GAQ-SEC-002 | 权限未授权 |
| GAQ-SEC-003 | 权限已撤销 |
| GAQ-SEC-004 | 权限范围不匹配 |
| GAQ-SEC-005 | Plugin Instance 身份无效 |
| GAQ-SEC-006 | Generation 不匹配 |
| GAQ-SEC-007 | 生命周期状态不允许操作 |
| GAQ-SEC-008 | 资源配额超限 |
| GAQ-SEC-009 | Worker 创建受限 |
| GAQ-SEC-010 | 非法消息协议 |
| GAQ-SEC-011 | 消息体超过限制 |
| GAQ-SEC-012 | 非法 Scene 访问 |
| GAQ-SEC-013 | 非法 Pipeline 操作 |
| GAQ-SEC-014 | Renderer 权限不足 |
| GAQ-SEC-015 | GPU 资源预算超限 |
| GAQ-SEC-016 | 网络访问被拒绝 |
| GAQ-SEC-017 | 存储访问被拒绝 |
| GAQ-SEC-018 | Plugin 完整性验证失败 |
| GAQ-SEC-019 | Plugin 签名验证失败 |
| GAQ-SEC-020 | 依赖完整性验证失败 |
| GAQ-SEC-021 | 执行隔离初始化失败 |
| GAQ-SEC-022 | 安全策略冲突 |
| GAQ-SEC-023 | Plugin 安全违规 |
| GAQ-SEC-024 | Plugin 熔断 |
| GAQ-SEC-025 | Plugin 隔离或终止失败 |

---

## 17. 测试与验收标准

### 17.1 测试分层

| 类型 | 内容 |
|---|---|
| Permission Unit Test | 权限规则 |
| Permission Integration Test | Host API 访问控制 |
| Scope Test | 资源范围 |
| Identity Test | Instance 和 Generation |
| Isolation Test | 执行隔离 |
| Quota Test | 资源配额 |
| Worker Security Test | Worker 消息与任务 |
| Scene Security Test | Scene 越权 |
| Renderer Security Test | GPU 和 Renderer 访问 |
| Supply Chain Test | 包完整性和依赖 |
| Adversarial Test | 恶意输入和异常调用 |
| Recovery Test | 故障遏制和恢复 |

### 17.2 验收清单

| 验收 ID | 验收要求 | 优先级 |
|---|---|---|
| SEC-001 | 威胁模型完整 | P0 |
| SEC-002 | 权限命名规范统一 | P0 |
| SEC-003 | 未声明权限默认拒绝 | P0 |
| SEC-004 | 未知权限默认拒绝 | P0 |
| SEC-005 | 必需权限缺失阻止激活 | P0 |
| SEC-006 | 可选权限缺失可降级 | P0 |
| SEC-007 | 权限范围检查有效 | P0 |
| SEC-008 | Permission Guard 覆盖受保护 API | P0 |
| SEC-009 | Plugin Instance 身份不可伪造 | P0 |
| SEC-010 | Generation 校验有效 | P0 |
| SEC-011 | 不暴露内部可变对象 | P0 |
| SEC-012 | L0～L3 隔离等级边界明确 | P0 |
| SEC-013 | Worker 不被误认为完整沙箱 | P0 |
| SEC-014 | 不可信 Plugin 不默认运行于 L0 | P0 |
| SEC-015 | Worker 消息协议验证有效 | P0 |
| SEC-016 | Worker 任务数量受限 | P0 |
| SEC-017 | CPU 任务预算和超时机制有效 | P0 |
| SEC-018 | 内存预算状态可区分估算与实测 | P1 |
| SEC-019 | GPU 资源配额有效 | P0 |
| SEC-020 | Scene 写入经过事务 | P0 |
| SEC-021 | Semantic Pipeline 扩展遵循 Contract | P0 |
| SEC-022 | Renderer 注册经过授权 | P0 |
| SEC-023 | 网络请求经过受控 Host API | P0 |
| SEC-024 | Plugin 私有存储隔离 | P0 |
| SEC-025 | 资源 URI 经过安全验证 | P0 |
| SEC-026 | Plugin 完整性验证有效 | P0 |
| SEC-027 | 签名验证与来源信任分离 | P1 |
| SEC-028 | 依赖版本和来源可追踪 | P0 |
| SEC-029 | Plugin 故障域隔离有效 | P0 |
| SEC-030 | 旧实例回调不能污染新实例 | P0 |
| SEC-031 | 重复安全违规能够触发熔断 | P1 |
| SEC-032 | 权限授予和撤销可审计 | P0 |
| SEC-033 | 安全日志不泄露敏感数据 | P0 |
| SEC-034 | 权限撤销能够阻止后续调用 | P0 |
| SEC-035 | 资源超限能够执行明确策略 | P0 |
| SEC-036 | 安全测试覆盖关键攻击路径 | P0 |
| SEC-037 | 安全故障不破坏 Runtime 核心状态 | P0 |

---

## 18. 分阶段实施计划

### Phase 1：权限基础

实现：

- Permission Manifest。
- Permission Registry。
- Permission Manager。
- Permission Context。
- Permission Guard。

验收：

- 默认拒绝。
- 权限范围验证。
- 权限撤销。
- 身份校验。

### Phase 2：执行隔离

实现：

- Isolation Profile。
- Worker Plugin Host。
- Message Validation。
- Context Boundary。
- Generation Guard。

验收：

- Worker 隔离。
- 消息验证。
- 旧实例隔离。
- 执行环境故障处理。

### Phase 3：资源预算

实现：

- Plugin Resource Budget。
- Quota Manager。
- Task Quota。
- Resource Quota。
- GPU Resource Budget。
- Network and Storage Limits。

验收：

- 配额超限拒绝。
- 任务节流。
- 资源释放。
- 配额诊断。

### Phase 4：来源完整性与信任

实现：

- Package Integrity。
- Plugin Trust Metadata。
- Dependency Lock。
- Signature Verification Interface。
- Source Policy。

验收：

- 包哈希验证。
- 依赖完整性验证。
- 未知来源策略。
- 签名验证接口。

### Phase 5：安全审计与故障遏制

实现：

- Security Audit Log。
- Violation Detector。
- Circuit Breaker。
- Plugin Isolation。
- Security Diagnostics。

验收：

- 违规审计。
- 故障域隔离。
- 自动熔断。
- 安全回归测试。

---

## 19. 禁止事项

1. 禁止默认授予全部权限。
2. 禁止将 Plugin 来源可信等同于代码安全。
3. 禁止将 Worker 等同于完整安全沙箱。
4. 禁止直接向 Plugin 暴露 Runtime 内部对象。
5. 禁止通过 Plugin 自报身份完成权限校验。
6. 禁止绕过 Permission Guard 访问受保护 API。
7. 禁止 Plugin 自行扩大资源配额。
8. 禁止将任务超时描述为精确 CPU 硬限制。
9. 禁止将 GPU 资源估算描述为精确显存测量。
10. 禁止允许 Plugin 直接修改 Scene 内部结构。
11. 禁止默认开放任意网络和文件系统访问。
12. 禁止将签名验证视为安全审计的替代。
13. 禁止在权限撤销后继续接受新的受保护操作。
14. 禁止在旧 Generation 中提交新实例的任务结果。
15. 禁止安全日志保存不必要的敏感数据。
16. 禁止在没有隔离保证时声称插件代码具有强安全隔离。
17. 禁止将 Plugin 故障无条件传播为 Runtime 全局故障。

---

## 20. 架构决策记录（ADR）

### ADR-SEC-001：采用 Capability-based Permission Model

**决策：** 以具体能力和操作为权限单位。

**原因：**

- 权限粒度清晰。
- 易于审计。
- 支持最小权限。

### ADR-SEC-002：默认拒绝

**决策：** 未声明、未授权和未知权限默认拒绝。

**原因：**

- 避免权限隐式扩张。
- 保证安全策略可预测。

### ADR-SEC-003：权限与执行隔离分离

**决策：** Permission Model 和 Isolation Model 独立设计、共同生效。

**原因：**

- Worker 不等于安全授权。
- API 封装不等于代码隔离。
- 便于按平台选择执行环境。

### ADR-SEC-004：定义 L0～L3 隔离等级

**决策：** 根据代码信任程度和能力需求选择隔离等级。

**原因：**

- 避免对所有 Plugin 强制相同执行环境。
- 明确浏览器和桌面宿主能力差异。

### ADR-SEC-005：建立资源配额体系

**决策：** CPU、内存、Worker、GPU、网络和存储均纳入预算治理。

**原因：**

- 避免资源耗尽。
- 支持多 Plugin 公平使用资源。
- 提供可观测的限制依据。

### ADR-SEC-006：所有 Host API 执行权限检查

**决策：** 受保护操作统一经过 Permission Guard。

**原因：**

- 防止不同 API 各自实现不一致的权限逻辑。
- 支持权限撤销和审计。

### ADR-SEC-007：建立 Plugin 故障域

**决策：** Plugin 失败优先在 Plugin Instance 或 Capability 级别隔离。

**原因：**

- 保护 Runtime 核心稳定性。
- 降低扩展故障影响范围。

---

## 21. 冻结建议

| 决策项 | 建议 |
|---|---|
| 权限模型 | Capability-based |
| 默认策略 | Deny by Default |
| 权限主体 | Plugin Instance |
| 权限范围 | Resource-scoped |
| 权限执行 | Host Permission Guard |
| 执行隔离 | L0～L3 |
| 第三方计算扩展 | 优先 L2 |
| 不可信扩展 | 优先 L3 |
| Worker 安全定位 | 执行隔离，不等同强沙箱 |
| Scene 写入 | Transaction-based |
| 资源限制 | CPU、Memory、Worker、GPU、Network、Storage |
| 来源完整性 | Package Hash + Optional Signature |
| 故障处理 | Plugin Fault Domain |
| 安全审计 | Structured Security Audit |
| 违规策略 | Deny、Isolate、Terminate |

本规范为 Proposed。进入实现前应重点评审 L2/L3 在目标运行环境中的真实隔离能力、权限撤销语义和资源配额可执行性。

---

## 22. 与后续规范的关系

| 规范 | 负责内容 |
|---|---|
| GAQ-07-01 | Preset、Plugin 与 Extension 总体架构 |
| GAQ-07-02 | Preset Schema、参数模型与版本迁移 |
| GAQ-07-03 | Plugin API、Extension Contract 与开发规范 |
| GAQ-07-04 | Plugin 生命周期、加载与卸载治理 |
| GAQ-07-05 | Plugin 安全、权限与隔离模型 |
| GAQ-07-06 | Extension Registry、发现与依赖解析 |
| GAQ-07-07 | Preset Repository、导入导出与分发治理 |

GAQ-07-06 将规范 Extension Registry、Plugin 发现、版本解析、Capability 注册、依赖解析和冲突处理。

---

**文档结束**

**规范状态：** V1.0 / Proposed  
**建议优先级：** P0  
**下一篇：** GAQ-07-06《Extension Registry、发现与依赖解析规范》