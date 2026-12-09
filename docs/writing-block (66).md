# GAQ-09-05：Render Graph 与 Renderer 一致性测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-05 |
| 规范名称 | Render Graph 与 Renderer 一致性测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-03-06、GAQ-04-01 ～ GAQ-04-11、GAQ-09-01 ～ GAQ-09-04 |
| 后续规范 | GAQ-09-06 |

---

## 1. 规范目标

### 1.1 建设目标

建立 Render Graph、Renderer 抽象接口和具体渲染后端的一致性测试体系，验证从场景渲染描述到最终输出的正确性。

重点保证：

1. Render Graph 结构合法。
2. Pass 依赖和资源读写关系正确。
3. Render Graph 执行顺序符合依赖约束。
4. 不同 Renderer 遵循统一接口契约。
5. Canvas2D、WebGL、WebGPU 对共同语义具有一致解释。
6. Renderer Capability 与 Feature Negotiation 结果真实可靠。
7. 资源生命周期和错误恢复符合契约。
8. 输出尺寸、色彩空间和 Alpha 语义正确。
9. 后端切换不会破坏 Runtime 和 Scene 状态。
10. 跨后端差异能够被准确分类和诊断。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Graph Correctness | Render Graph 结构必须合法 |
| Contract Conformance | Renderer 遵循统一接口 |
| Semantic Consistency | 共同语义保持一致 |
| Capability Truthfulness | 能力声明必须可验证 |
| Resource Safety | 资源生命周期必须正确 |
| Output Correctness | 输出契约必须明确 |
| Backend Isolation | 后端实现细节不得泄漏至 Core |
| Recoverability | 后端故障必须可验证地恢复或降级 |

### 1.3 测试边界

本规范负责 Render Graph 和 Renderer 的契约及集成测试。

不负责：

- 六层领域算法正确性，由 GAQ-09-02 负责。
- Scene 和 Snapshot 事务，由 GAQ-09-04 负责。
- Worker 内部调度与传输，由 GAQ-09-06 负责。
- 专门的视觉差异和 Golden Image 管理，由 GAQ-09-07 负责。
- 性能基准，由 GAQ-09-08 负责。

本规范可以使用图像比较作为 Renderer 输出的基础一致性断言，但不替代 GAQ-09-07 的完整视觉回归体系。

---

## 2. 测试架构

### 2.1 测试对象

| 对象 | 核心验证 |
|---|---|
| Render Graph | 节点、依赖和执行结构 |
| Render Pass | 输入、输出和执行契约 |
| Render Resource | 资源描述与读写关系 |
| Graph Compiler | 领域输出到渲染图的转换 |
| Graph Validator | 结构和资源合法性 |
| Graph Executor | Pass 调度与执行 |
| Renderer Contract | 统一后端接口 |
| Renderer Provider | 后端发现与实例化 |
| Renderer Selector | 后端能力匹配与选择 |
| Renderer Capability | 能力检测与声明 |
| Backend Adapter | 后端语义映射 |
| Output Surface | 输出目标和像素格式 |

### 2.2 测试目录

建议结构：

```text
tests/
  rendering/
    render-graph/
      definition/
      dependency/
      resource/
      compiler/
      executor/
      regression/
    renderer-contract/
    renderer-selector/
    capability/
    canvas2d/
    webgl/
    webgpu/
    cross-backend/
    output/
    recovery/
  fixtures/
    render-graphs/
    render-resources/
    renderer-scenes/
    output-contracts/
```

### 2.3 测试环境

测试平台必须支持：

- Mock Renderer。
- Contract Test Runner。
- Render Graph Fixture Builder。
- Resource Tracker。
- Capability Test Harness。
- Backend Environment Collector。
- Output Surface Comparator。
- Renderer Lifecycle Coordinator。
- GPU Failure Injection（适用环境）。

Mock Renderer 用于验证 Core 契约，不得替代真实 Canvas2D、WebGL、WebGPU 后端的集成测试。

---

## 3. Render Graph Definition 测试

### 3.1 Graph 基础结构

验证：

- Graph ID 唯一。
- Graph Version 有效。
- Pass ID 唯一。
- Resource ID 唯一。
- Graph 输入输出声明完整。
- Pass 类型有效。
- 依赖引用有效。
- Graph Metadata 合法。

### 3.2 Pass 定义

每个 Pass 必须声明：

- Pass ID。
- Pass Type。
- Read Resources。
- Write Resources。
- Dependencies。
- Execution Constraints。
- Capability Requirements。
- Failure Policy。

### 3.3 依赖图测试

必须覆盖：

- 单 Pass。
- 线性 Pass。
- 分支 Pass。
- 汇合 Pass。
- 独立 Pass。
- 重复依赖。
- 缺失依赖。
- 自循环。
- 多节点循环。
- 无法执行的依赖链。

Render Graph 必须构成合法 DAG，或由明确支持的图结构规则解释其执行关系。

### 3.4 拓扑排序

验证：

1. 依赖 Pass 必须先完成必要执行阶段。
2. 独立 Pass 可以并行。
3. 稳定排序策略可重复。
4. 不存在重复调度。
5. 不存在遗漏 Pass。
6. 资源依赖和显式依赖保持一致。

### 3.5 Graph Validation

Graph Validator 必须能够发现：

- 非法 Pass。
- 无效资源引用。
- 读写冲突。
- 未声明依赖。
- 循环依赖。
- 不兼容的 Pass 类型。
- 不满足的 Capability Requirement。

非法 Graph 必须在执行前被拒绝，不能依靠后端运行时错误发现所有结构问题。

---

## 4. Render Resource 测试

### 4.1 资源模型

覆盖：

- Buffer。
- Texture。
- Render Target。
- Framebuffer。
- Canvas Surface。
- Image Resource。
- Intermediate Resource。
- External Resource。
- Transient Resource。

### 4.2 资源描述

验证：

- Resource ID。
- Resource Type。
- Format。
- Width/Height。
- Sample Count。
- Usage。
- Color Space。
- Alpha Mode。
- Resource Lifetime。
- Ownership。
- Version。

### 4.3 资源读写关系

必须验证：

- Pass 读取资源前资源已经有效。
- Pass 写入资源前目标资源已创建。
- 读写冲突具有明确处理策略。
- 未声明读写不得绕过 Graph 资源模型。
- 资源依赖顺序正确。
- 资源版本与 Graph Version 匹配。

### 4.4 Read/Write Hazard

覆盖：

- Read After Write（RAW）。
- Write After Read（WAR）。
- Write After Write（WAW）。

测试必须确认：

- 资源依赖能够正确建立。
- 不合法访问顺序能够识别。
- 允许的资源复用遵循明确规则。
- 不会因错误依赖导致读取旧内容。

### 4.5 Resource Lifetime

验证：

- Graph Scope。
- Pass Scope。
- Frame Scope。
- Persistent Scope。
- External Scope。

Transient Resource 在最后一次有效使用后才能释放。

Persistent Resource 不得因为单帧 Graph 执行结束而被错误释放。

### 4.6 Resource Pool

测试：

- 资源创建。
- 资源复用。
- 资源尺寸变化。
- 格式变化。
- 生命周期结束。
- 引用计数。
- 池容量限制。
- 资源淘汰。

资源复用必须验证描述符兼容性，不能只依据尺寸相同判断可复用。

---

## 5. Render Graph Compiler 测试

### 5.1 测试目标

验证 Scene、Semantic Result、Material 和 Output Descriptor 能够正确转换为 Render Graph。

### 5.2 输入验证

必须覆盖：

- 有效 Scene Snapshot。
- 空 Scene。
- 不完整语义结果。
- 无效 Material。
- 缺失资源引用。
- 不支持的视觉特性。
- 不兼容输出目标。

### 5.3 编译结果

验证：

- Pass 数量正确。
- Pass 类型正确。
- Pass 依赖完整。
- 资源读写声明完整。
- Output Target 正确。
- Capability Requirement 正确。
- 不存在无效资源。
- Graph Version 与输入版本关联。

### 5.4 编译确定性

对于确定性编译：

相同输入、配置和编译器版本应产生相同的规范化 Graph 描述。

不要求内部临时对象的内存地址相同。

### 5.5 编译缓存

验证：

- 缓存 Key 完整。
- 输入变化正确失效。
- 配置变化正确失效。
- Compiler Version 变化正确失效。
- 旧 Graph 不覆盖新 Graph。
- 资源版本变化能够触发必要重编译。

---

## 6. Render Graph Executor 测试

### 6.1 执行状态

至少验证：

- Created。
- Validating。
- Prepared。
- Executing。
- Completed。
- Failed。
- Cancelling。
- Cancelled。
- Disposed。

状态转换必须符合执行契约。

### 6.2 Pass 执行

验证：

- Pass 仅在依赖满足后执行。
- Pass 输入资源有效。
- Pass 输出资源正确登记。
- Pass 错误具有明确归属。
- 执行结果能够关联 Graph Run。
- 必需 Pass 失败时整体失败策略正确。

### 6.3 并行 Pass

对于无数据依赖且资源访问安全的 Pass：

- 允许并行执行。
- 不允许未声明的资源竞争。
- 汇合点等待必需依赖。
- 并行结果与串行结果满足语义等价。

### 6.4 执行取消

验证：

- 未执行 Pass 可以取消。
- 正在执行的 CPU Pass 遵循协作式取消契约。
- 已提交 GPU 命令不能假定能够撤销。
- 取消后临时资源得到正确处理。
- 已提交的有效输出不被错误覆盖。

### 6.5 执行失败

测试：

- Pass 创建失败。
- Resource Allocation 失败。
- Backend Execution 失败。
- Output Submission 失败。
- GPU Context Lost。
- Device Lost。

必须区分：

- Graph Execution Completed。
- Backend Submitted。
- GPU Completed。
- Presentation Completed。

不能将 Pass 执行完成误认为画面已经显示。

---

## 7. Renderer Contract 测试

### 7.1 统一接口

Mock Renderer 和真实 Renderer 必须执行同一套公共 Contract Test。

测试接口覆盖：

- Initialize。
- Execute。
- Resize。
- Suspend。
- Resume。
- Recover。
- Dispose。
- GetCapabilities。
- GetDiagnostics。

具体 API 必须与 GAQ-04-01 最终契约保持一致。

### 7.2 生命周期测试

验证：

- 初始化成功。
- 重复初始化。
- 初始化失败。
- 执行前未初始化。
- Suspend 后执行。
- Resume 后执行。
- Recover 后执行。
- Dispose 后调用。
- 重复 Dispose。

### 7.3 错误契约

错误至少需要包含：

- Error Code。
- Renderer ID。
- Operation。
- Recoverability。
- Cause。
- Context。

验证错误分类和传播，不允许后端吞掉关键错误并返回伪造成功状态。

### 7.4 异步契约

对于异步 Renderer：

- Promise 完成。
- Promise 拒绝。
- 并发调用。
- 重复调用。
- 取消。
- Dispose 期间存在执行任务。

必须验证异步操作不会在资源释放后继续访问失效资源。

### 7.5 契约一致性

所有 Renderer Provider 必须通过公共 Contract Test。

不能因为某后端 API 不同而绕过公共生命周期、错误和资源所有权契约。

---

## 8. Renderer Capability 与 Feature Negotiation 测试

### 8.1 Capability 数据模型

验证：

- Capability ID。
- Capability Version。
- Support Level。
- Limits。
- Dependencies。
- Restrictions。
- Detection Status。

Support Level 必须区分：

- Native。
- Emulated。
- Partial。
- Unsupported。
- Unknown。

### 8.2 能力检测

必须区分：

1. API 存在。
2. 能力可用。
3. 初始化成功。
4. 实际执行成功。

仅检测到 API 对象存在，不能声明对应功能已经可用。

### 8.3 特性协商

验证：

- Required Feature。
- Preferred Feature。
- Optional Feature。
- Conflicting Feature。
- Fallback Feature。

必须覆盖：

- 全部能力满足。
- 必需能力缺失。
- 可选能力缺失。
- 部分能力支持。
- 模拟能力支持。
- 能力冲突。
- 初始化阶段失败。

### 8.4 Renderer Selector 测试

验证：

- 候选发现。
- Capability 匹配。
- Preference 处理。
- Strict 模式。
- Auto 模式。
- Preferred 模式。
- 初始化失败回退。
- 回退原因诊断。

Strict 模式不得静默回退到其他 Renderer。

### 8.5 能力失效

验证：

- WebGL Context Lost。
- WebGPU Device Lost。
- Canvas Surface 不可用。
- 输出目标失效。
- 设备能力变化。
- Renderer Recovery 后能力重新检测。

---

## 9. Canvas2D Renderer 集成测试

### 9.1 初始化与 Surface

验证：

- Canvas 初始化。
- Context 获取。
- Logical Size。
- Physical Size。
- DPR。
- Resize。
- Zero-size 状态。

### 9.2 绘制语义

覆盖：

- Path。
- Fill。
- Stroke。
- Transform。
- Clip。
- Alpha。
- Composite。
- Gradient。
- Text。
- Image。
- Shadow。
- Filter。

验证绘制命令映射正确，不能将 Canvas2D 状态泄漏到后续绘制任务。

### 9.3 Canvas State

必须验证：

- Save/Restore 平衡。
- Transform 恢复。
- Alpha 恢复。
- Composite 恢复。
- Clip 恢复。
- 异常路径后状态恢复。

### 9.4 资源测试

验证：

- Path2D 缓存。
- Gradient 资源。
- ImageBitmap。
- OffscreenCanvas。
- Text Measurement Cache。
- Resource Disposal。

### 9.5 OffscreenCanvas

验证：

- 能力检测。
- Worker Context 初始化。
- Canvas Ownership Transfer。
- Resize 同步。
- Worker 失败后的恢复或重建策略。

Worker 内部消息和并发细节交由 GAQ-09-06。

---

## 10. WebGL Renderer 集成测试

### 10.1 初始化

验证：

- WebGL Context 获取。
- WebGL 版本检测。
- Extension 检测。
- Context Attributes。
- 初始化失败。
- Context Lost。

### 10.2 GPU 对象

覆盖：

- Shader。
- Program。
- Buffer。
- Vertex Array。
- Texture。
- Framebuffer。
- Renderbuffer。
- Uniform。
- Pipeline State。

验证：

- 创建成功。
- 参数正确。
- 绑定关系正确。
- 资源更新。
- 释放。
- 重复释放。
- Context Lost 后失效。

### 10.3 Shader 测试

验证：

- Shader Compile Success。
- Shader Compile Failure。
- Program Link Success。
- Program Link Failure。
- Uniform Binding。
- Attribute Binding。
- Shader Version Compatibility。

失败必须产生可诊断信息。

### 10.4 渲染状态

验证：

- Blend State。
- Depth State（适用时）。
- Stencil State（适用时）。
- Viewport。
- Scissor。
- Clear State。
- Framebuffer Binding。

状态切换不得污染其他 Pass。

### 10.5 Context Recovery

模拟 Context Lost：

1. 原资源被标记失效。
2. 执行停止或进入恢复状态。
3. Context 恢复后重建资源。
4. Renderer 恢复能力检测。
5. 后续帧能够正常执行。

不得复用已经失效的 WebGL 资源对象。

---

## 11. WebGPU Renderer 集成测试

### 11.1 初始化

验证：

- Adapter 请求。
- Device 创建。
- Queue 可用。
- Feature 请求。
- Limits 检测。
- Device Lost。
- 初始化拒绝。

### 11.2 GPU 资源

覆盖：

- GPUBuffer。
- GPUTexture。
- GPUSampler。
- BindGroup。
- BindGroupLayout。
- ShaderModule。
- RenderPipeline。
- ComputePipeline。

验证创建、更新、绑定、销毁和设备丢失行为。

### 11.3 Pass 执行

验证：

- Render Pass Descriptor。
- Compute Pass Descriptor。
- Attachment。
- BindGroup。
- Pipeline。
- Draw。
- Dispatch。
- Command Submission。

### 11.4 WGSL

验证：

- Shader Module 创建。
- 编译信息。
- Pipeline 创建。
- Binding Layout。
- 类型和布局兼容性。

不能仅依赖 Shader 源码字符串匹配判断执行正确性。

### 11.5 Device Lost

模拟：

- Device Lost。
- Pipeline 创建失败。
- Queue Submission 失败。
- GPU Resource 失效。
- Device Recovery。

Device Lost 后，原 GPU 资源必须按生命周期契约重新创建。

### 11.6 GPU Completion

必须区分：

- Command Encoding Completed。
- Queue Submitted。
- Queue Work Done。
- Output Presented。

测试不得使用 CPU 提交完成时间冒充 GPU 执行完成时间。

---

## 12. 跨 Renderer 一致性测试

### 12.1 测试目标

验证 Canvas2D、WebGL 和 WebGPU 对共同语义的实现是否符合统一契约。

### 12.2 统一测试场景

建立一组后端无关的基础场景：

- Simple Geometry。
- Compound Path。
- Transform。
- Fill and Stroke。
- Gradient。
- Alpha。
- Blend。
- Clip。
- Text。
- Image。
- Shadow。
- Multiple Pass。
- Resource Reuse。

### 12.3 一致性层级

| 级别 | 名称 | 验证内容 |
|---|---|---|
| C0 | Contract Conformance | 公共接口与生命周期 |
| C1 | Semantic Conformance | 绘制语义 |
| C2 | Output Conformance | 输出像素和色彩 |
| C3 | Operational Conformance | 故障、恢复和资源行为 |

### 12.4 语义等价

不同后端必须对共同支持的语义给出一致解释。

例如：

- Transform 顺序。
- 坐标空间。
- Fill Rule。
- Stroke 语义。
- Alpha 语义。
- Clip 语义。
- Gradient 坐标。
- Blend Mode 定义。

如果某特性只能部分支持，必须在 Capability 中明确标记，不得伪装为完全支持。

### 12.5 输出比较

对完全相同的简单几何和明确色彩空间，可采用像素比较。

对抗锯齿、字体栅格化等环境差异，应采用受控容差。

具体图像相似度算法、Golden Image 审查和视觉回归治理由 GAQ-09-07 定义。

### 12.6 后端差异分类

跨后端差异至少分为：

- Contract Violation。
- Semantic Violation。
- Numeric Difference。
- Rasterization Difference。
- Color Management Difference。
- Capability Difference。
- Environment Difference。

每类差异必须能够关联后端、场景和环境。

---

## 13. Output Surface 与像素输出测试

### 13.1 Output Descriptor

验证：

- Width。
- Height。
- Logical Size。
- Physical Size。
- DPR。
- Pixel Format。
- Color Space。
- Alpha Mode。
- Origin。
- Orientation。

### 13.2 色彩空间

覆盖：

- sRGB。
- Linear sRGB。
- Display P3。
- HDR（仅在明确支持的能力范围内）。

验证输入、渲染、合成和输出阶段的色彩空间转换。

### 13.3 Alpha

覆盖：

- Straight Alpha。
- Premultiplied Alpha。
- Transparent Background。
- Opaque Output。
- Alpha Composition。

必须验证 Alpha 语义一致，避免边缘出现错误色边或透明度偏差。

### 13.4 尺寸与 DPR

验证：

- CSS Size。
- Logical Size。
- Physical Size。
- Drawing Buffer Size。
- DPR 变化。
- Resize。
- 超采样策略。

必须验证物理像素尺寸和逻辑尺寸之间的映射。

### 13.5 导出

覆盖：

- ImageData。
- ImageBitmap。
- Blob。
- GPU Texture Readback。
- PNG 等明确支持的导出目标。

必须区分：

- Render Output。
- Export Output。
- Readback Output。

导出行为不得意外改变 Renderer 的当前状态。

---

## 14. Renderer 资源生命周期与故障恢复测试

### 14.1 生命周期

验证：

- Resource Creation。
- Resource Update。
- Resource Retain。
- Resource Release。
- Resource Reuse。
- Resource Disposal。

### 14.2 泄漏测试

通过 Resource Tracker 记录：

- 创建数量。
- 释放数量。
- 当前活动资源。
- 失效资源。
- 未释放资源。
- 资源引用关系。

测试结束后必须清理测试专属资源。

### 14.3 故障恢复

覆盖：

- Renderer Initialize Failure。
- Render Pass Failure。
- Canvas Context Lost。
- WebGL Context Lost。
- WebGPU Device Lost。
- Surface Invalidated。
- Resource Allocation Failure。
- Renderer Dispose Failure。

### 14.4 回退测试

验证：

- Renderer Selector 重新评估能力。
- 旧 Renderer 停止使用。
- 新 Renderer 正确初始化。
- 必要资源重新创建。
- Scene Snapshot 保持有效。
- 旧 Renderer 不再接收新任务。

回退成功不能仅以新 Renderer 初始化成功为准，还必须验证其实际执行能力。

---

## 15. Fixture 与测试报告

### 15.1 Render Fixture

每个 Fixture 应包含：

- Fixture ID。
- Fixture Version。
- Scene Snapshot。
- Render Graph。
- Renderer Requirement。
- Expected Output Contract。
- Expected Capability。
- Environment Constraints。

### 15.2 后端 Fixture

对于同一场景，使用统一输入和输出描述运行不同 Renderer。

必须记录：

- Renderer ID。
- Renderer Version。
- Backend Version。
- Browser Version。
- GPU Information（可获得时）。
- Capability Snapshot。
- Output Descriptor。

### 15.3 失败报告

报告至少包括：

- Test Case ID。
- Render Graph ID。
- Pass ID。
- Resource ID。
- Renderer ID。
- Environment。
- Expected Result。
- Actual Result。
- Error Code。
- Output Artifact Reference（如有）。

### 15.4 结果分类

测试状态：

- Passed。
- Failed。
- Skipped。
- Blocked。
- Flaky。
- Unsupported。
- Environment Unavailable。

Unsupported 不得被报告为 Passed。

---

## 16. CI 执行策略

### 16.1 Fast Verification

每次提交执行：

- Render Graph Definition Test。
- Graph Dependency Test。
- Mock Renderer Contract Test。
- 基础 Capability Test。
- 基础 Canvas2D Integration Test。
- 基础 Output Contract Test。

### 16.2 Backend Verification

按可用环境执行：

- Canvas2D。
- WebGL。
- WebGPU。

无法提供真实后端的 CI 环境应明确标记为 Blocked 或 Environment Unavailable，不得自动通过。

### 16.3 Full Verification

定期执行：

- 全部 Renderer Contract。
- 跨后端语义测试。
- GPU 资源生命周期。
- Context/Device Lost。
- 恢复与回退。
- 大型 Render Graph。
- 多 Pass 资源读写。
- 输出一致性。

### 16.4 质量门禁

以下情况必须阻断发布：

- Render Graph 存在非法依赖。
- Renderer 未通过公共 Contract。
- 必需能力虚假声明。
- 资源生命周期违反所有权规则。
- 必需语义出现后端不一致。
- 设备丢失后仍使用失效资源。
- 旧 Renderer 仍接收新执行任务。
- 必需输出契约未满足。

---

## 17. 验收标准

### 17.1 Render Graph

- [ ] RGT-001：Graph Definition 结构合法。
- [ ] RGT-002：Pass ID 和 Resource ID 唯一。
- [ ] RGT-003：依赖图循环能够识别。
- [ ] RGT-004：拓扑排序正确。
- [ ] RGT-005：Graph Validation 能够拒绝非法图。
- [ ] RGT-006：资源读写关系正确。
- [ ] RGT-007：RAW、WAR、WAW 冲突得到验证。
- [ ] RGT-008：Transient Resource 生命周期正确。
- [ ] RGT-009：Graph Compiler 输出符合契约。
- [ ] RGT-010：Graph Cache 失效策略正确。

### 17.2 Graph Executor

- [ ] RGT-011：Pass 执行状态机正确。
- [ ] RGT-012：Pass 依赖调度正确。
- [ ] RGT-013：并行 Pass 满足资源安全约束。
- [ ] RGT-014：执行取消语义正确。
- [ ] RGT-015：Pass 失败传播正确。
- [ ] RGT-016：Graph Completion 与 GPU Completion 区分正确。

### 17.3 Renderer Contract

- [ ] RGT-017：所有后端通过公共 Contract Test。
- [ ] RGT-018：Renderer 生命周期正确。
- [ ] RGT-019：异步执行错误传播正确。
- [ ] RGT-020：Renderer Dispose 后资源不再被访问。
- [ ] RGT-021：Renderer Capability 声明真实。
- [ ] RGT-022：Strict、Preferred、Auto 选择策略正确。

### 17.4 后端集成

- [ ] RGT-023：Canvas2D 基础绘制语义正确。
- [ ] RGT-024：Canvas2D 状态隔离正确。
- [ ] RGT-025：WebGL 资源和 Shader 生命周期正确。
- [ ] RGT-026：WebGL Context Lost 恢复正确。
- [ ] RGT-027：WebGPU Pipeline 和资源创建正确。
- [ ] RGT-028：WebGPU Device Lost 处理正确。
- [ ] RGT-029：OffscreenCanvas 所有权和初始化正确。
- [ ] RGT-030：Renderer Recovery 后能够重新执行。

### 17.5 跨后端与输出

- [ ] RGT-031：共同绘制语义具有跨后端测试。
- [ ] RGT-032：Transform 语义一致。
- [ ] RGT-033：Alpha 和 Blend 语义一致。
- [ ] RGT-034：色彩空间和输出描述正确。
- [ ] RGT-035：Logical Size、Physical Size 和 DPR 映射正确。
- [ ] RGT-036：输出差异能够分类和诊断。
- [ ] RGT-037：Renderer 切换不破坏 Scene Snapshot。
- [ ] RGT-038：Renderer 资源释放符合所有权契约。
- [ ] RGT-039：GPU 故障后不再使用失效资源。
- [ ] RGT-040：真实后端验证结果具有环境证据。

---

## 18. 分阶段实施计划

### Phase 1：Render Graph 测试

建立 Graph Definition、DAG、Resource Dependency 和 Validator 测试。

### Phase 2：Renderer Contract 测试

建立统一 Contract Test Runner 和 Mock Renderer。

### Phase 3：具体后端集成测试

分别建立 Canvas2D、WebGL、WebGPU 的真实后端测试。

### Phase 4：跨后端一致性

建立共同场景、语义比较、输出描述和差异分类。

### Phase 5：恢复与质量门禁

建立 Context/Device Lost、Renderer Switch、资源回收和 CI 门禁。

---

## 19. 禁止事项

1. 禁止仅使用 Mock Renderer 证明真实后端正确。
2. 禁止在非法 Render Graph 上直接执行。
3. 禁止忽略资源读写依赖。
4. 禁止将 GPU 提交完成等同于 GPU 执行完成。
5. 禁止将 API 存在等同于 Capability 可用。
6. 禁止把 Unsupported 或 Environment Unavailable 标记为 Passed。
7. 禁止在 Context Lost 或 Device Lost 后复用失效资源。
8. 禁止不同 Renderer 对共同语义采用未声明的不同解释。
9. 禁止以截图测试替代 Renderer Contract Test。
10. 禁止以像素完全一致作为所有后端的一般性要求。
11. 禁止忽略 DPR、色彩空间和 Alpha 差异。
12. 禁止资源所有权不明确时执行释放。
13. 禁止 Renderer 切换后保留旧后端的活动任务。
14. 禁止自动更新 Golden Image 掩盖真实差异。
15. 禁止把 Proposed 规范描述为已经通过 GPU 验证。

---

## 20. 架构决策记录（ADR）

### ADR-RGT-001：Render Graph 必须先验证后执行

**决策：** 所有 Render Graph 在执行前必须通过结构、依赖和资源验证。

### ADR-RGT-002：Renderer Contract 统一测试

**决策：** Mock Renderer 和真实 Renderer 使用同一套公共 Contract Test。

### ADR-RGT-003：能力声明必须可验证

**决策：** Renderer Capability 不能仅依赖 API 存在性推断。

### ADR-RGT-004：跨后端语义优先于像素一致

**决策：** 首先保证共同语义一致，再根据输出场景设置合理的像素容差。

### ADR-RGT-005：GPU 生命周期必须独立验证

**决策：** GPU 资源创建、提交、完成和释放必须具有独立测试证据。

### ADR-RGT-006：GPU 故障恢复必须重建资源

**决策：** Context/Device Lost 后不得继续使用旧 GPU 资源。

### ADR-RGT-007：输出契约必须包含色彩和 Alpha

**决策：** Output Descriptor 必须明确尺寸、像素格式、色彩空间和 Alpha Mode。

### ADR-RGT-008：视觉回归与后端契约测试分离

**决策：** Renderer Contract Test 验证行为与语义，完整图像比较由 GAQ-09-07 负责。

---

## 21. 冻结建议

建议将本规范确立为 Render Graph 与 Renderer 的统一一致性测试基线。

建议冻结：

1. Render Graph 必须先验证后执行。
2. Render Resource 必须具有明确读写依赖和生命周期。
3. Renderer 必须通过公共 Contract Test。
4. Capability 声明必须具备真实检测依据。
5. Canvas2D、WebGL、WebGPU 必须具有独立集成测试。
6. 共同渲染语义必须保持一致。
7. GPU Context/Device Lost 必须具有恢复测试。
8. Output Descriptor 必须明确色彩空间和 Alpha。
9. Renderer 切换必须保护 Scene 和 Runtime 状态。
10. 视觉回归与 Renderer 契约测试必须分层治理。

**当前状态：V1.0 / Proposed。**

本规范定义测试要求，不代表任何 Renderer 已完成全部测试或真实 GPU 验证。

---

## 22. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 已生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 已生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 已生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 本篇完成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 待生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 5 篇，剩余 5 篇。**

下一篇：GAQ-09-06《Worker、并发与异步任务测试规范》。