# GAQ-04-11：Renderer 一致性验证与兼容性测试规范

- **规范编号**：GAQ-04-11
- **规范名称**：Renderer Conformance Validation and Compatibility Testing Specification
- **所属产品**：Generative Geometric Art Engine
- **所属系列**：GAQ-04 Renderer 治理
- **版本**：V1.0
- **状态**：Proposed
- **优先级**：P0
- **适用范围**：Canvas2D、WebGL、WebGPU 及未来 Renderer Backend
- **关联规范**：GAQ-01、GAQ-02、GAQ-03、GAQ-04-01 至 GAQ-04-10

---

## 1. 规范目标

本规范建立 Renderer 的统一一致性验证、浏览器兼容性测试、设备兼容性测试和后端回归测试体系。

GAQ-04-09 已定义输出、色彩空间与像素一致性契约；GAQ-04-10 已定义诊断和性能观测能力。本规范进一步明确如何将这些契约转化为可自动执行、可重复、可追踪的验证活动。

核心目标：

1. 建立跨 Renderer 的统一 Conformance Test Model。
2. 建立 Renderer Contract 的自动化验证机制。
3. 验证 Canvas2D、WebGL、WebGPU 的语义一致性。
4. 建立浏览器、操作系统和 GPU 环境兼容性矩阵。
5. 建立像素回归和视觉回归测试体系。
6. 建立 Renderer Capability 与实际行为的一致性验证。
7. 建立设备丢失、资源恢复和生命周期异常测试。
8. 建立兼容性测试报告与质量门禁。
9. 将 Renderer 验证纳入 CI/CD 和发布治理。

本规范不要求所有 Renderer 在不同硬件上产生完全相同的像素结果，也不将单一浏览器或单一 GPU 的测试结果视为完整兼容性证明。

## 2. 测试治理原则

### 2.1 契约优先

测试必须来源于明确的 Renderer Contract、Output Contract 和 Lifecycle Contract。

不得以当前某个 Renderer 的偶然实现行为作为统一规范。

### 2.2 语义一致优先

跨后端测试首先验证领域语义一致性，其次验证数值和视觉差异。

不能因为像素差异而忽略更严重的语义错误。

### 2.3 环境差异显式化

测试结果必须记录浏览器、操作系统、GPU、驱动和实际 Renderer Backend。

不同环境的结果不能在缺少环境信息时直接合并。

### 2.4 自动化与人工验证结合

自动化测试负责稳定、重复和可量化的验证。

人工视觉检查负责发现自动指标难以识别的艺术质量问题。

### 2.5 测试分层

不同测试应在适合的执行环境中运行，避免所有测试都依赖真实 GPU 或浏览器。

### 2.6 失败可归因

测试失败必须尽可能区分：

- 领域语义错误。
- Renderer 实现错误。
- 色彩和 Alpha 错误。
- 浏览器兼容性问题。
- GPU 能力差异。
- 测试环境异常。
- 参考图像或测试数据问题。

---

## 3. Renderer Conformance Model

### 3.1 一致性验证对象

Renderer Conformance 不只是验证最终图片，还必须覆盖完整的 Renderer 契约。

| 验证对象 | 验证内容 |
|---|---|
| Renderer Lifecycle | 初始化、暂停、恢复、销毁 |
| Renderer Capability | 能力声明与实际行为 |
| Renderer Execution | Graph 和 Pass 执行 |
| Renderer Resource | 资源创建、更新和释放 |
| Renderer Output | 尺寸、色彩、Alpha、格式 |
| Renderer Error | 错误分类与传播 |
| Renderer Recovery | Context/Device 恢复 |
| Renderer Diagnostics | 指标、事件和 Trace |

### 3.2 Conformance Level

定义四级一致性：

| 等级 | 名称 | 验证目标 |
|---|---|---|
| C0 | Contract Conformance | 接口与生命周期契约 |
| C1 | Semantic Conformance | 领域语义一致 |
| C2 | Output Conformance | 输出像素与视觉容差 |
| C3 | Operational Conformance | 资源、恢复、性能和稳定性 |

C0 至 C3 不是单纯的难度等级，而是不同验证维度。

一个 Renderer 可以通过 C0 和 C1，但在 C2 或 C3 上存在未解决的问题。

### 3.3 Conformance Result

```ts
interface ConformanceResult {
  suiteId: string;
  rendererId: string;

  level: "C0" | "C1" | "C2" | "C3";

  status:
    | "passed"
    | "failed"
    | "partial"
    | "skipped"
    | "blocked";

  environmentId: string;

  total: number;
  passed: number;
  failed: number;
  skipped: number;

  failures: ConformanceFailure[];

  startedAt: number;
  completedAt: number;
}
```

### 3.4 结果状态语义

- Passed：所有适用测试均通过。
- Failed：存在明确违反规范的失败。
- Partial：部分能力或测试项未完成。
- Skipped：因明确条件不满足而跳过。
- Blocked：环境或前置依赖导致无法执行。

Skipped 和 Blocked 不得统计为 Passed。

---

## 4. 测试体系架构

### 4.1 总体结构

```text
Renderer Conformance System
          |
          +-- Contract Test Suite
          |
          +-- Semantic Test Suite
          |
          +-- Output Test Suite
          |
          +-- Lifecycle Test Suite
          |
          +-- Resource Test Suite
          |
          +-- Compatibility Test Suite
          |
          +-- Recovery Test Suite
          |
          +-- Performance Test Suite
          |
          +-- Visual Regression Suite
                    |
                    v
             Test Result Processor
                    |
                    v
             Conformance Report
                    |
                    v
             Quality Gate
```

### 4.2 测试组件

| 组件 | 职责 |
|---|---|
| Conformance Runner | 执行统一测试 |
| Renderer Test Adapter | 初始化具体 Renderer |
| Test Fixture Registry | 管理测试场景 |
| Reference Image Store | 管理参考图像 |
| Environment Collector | 收集环境信息 |
| Pixel Comparator | 像素比较 |
| Visual Comparator | 视觉差异分析 |
| Failure Classifier | 分类失败 |
| Report Generator | 生成报告 |
| Quality Gate | 判断是否满足发布要求 |

### 4.3 测试边界

测试系统可以调用 Renderer 公共接口和明确开放的测试诊断接口。

不得依赖 Renderer 私有实现中的临时变量或内部类。

确有必要测试内部实现时，应通过受控的 Test Adapter 暴露，不得将测试专用接口扩展为正式公共 API。

---

## 5. 测试分层

### 5.1 Unit Tests

验证最小独立逻辑：

- Geometry Adapter。
- Material Adapter。
- Transform Mapping。
- Color Conversion。
- Alpha Conversion。
- Pixel Format Conversion。
- Resource Key。
- Capability Matching。
- Error Mapping。

特点：

- 快速。
- 不依赖浏览器。
- 不依赖真实 GPU。
- 结果高度确定。

### 5.2 Contract Tests

验证统一 Renderer 接口：

- initialize。
- execute。
- resize。
- suspend。
- resume。
- recover。
- dispose。
- capability reporting。

所有 Renderer Provider 都必须通过统一 Contract Test Suite。

### 5.3 Integration Tests

验证多个组件协作：

- Runtime 与 Renderer。
- Render Graph 与 Backend Executor。
- Resource Manager 与 Renderer。
- Output Pipeline 与 Readback。
- Diagnostics 与 Frame Scheduler。

### 5.4 Browser Tests

在真实浏览器环境中验证：

- Canvas2D API 行为。
- WebGL 上下文创建。
- WebGPU 设备申请。
- OffscreenCanvas。
- ImageBitmap。
- Resize 与 DPR。
- 浏览器资源限制。
- 浏览器色彩管理。

### 5.5 Device Tests

在真实设备上验证：

- GPU 能力。
- Device Lost。
- Context Lost。
- GPU Timing。
- 资源限制。
- 不同驱动的实际行为。
- 长时间运行稳定性。

### 5.6 Visual Regression Tests

通过参考图像和比较算法验证：

- 几何轮廓。
- 图案结构。
- 布局。
- 渐变。
- 材质。
- 透明度。
- 混合。
- 抗锯齿。
- 最终输出。

### 5.7 End-to-End Tests

验证从创建实例到输出图像的完整流程：

```text
Create Instance
      |
Configure Scene
      |
Build Semantic Pipeline
      |
Create Scene Snapshot
      |
Compile Render Graph
      |
Select Renderer
      |
Execute Frame
      |
Produce Output
      |
Verify Result
      |
Dispose Instance
```

---

## 6. Renderer Contract Test

### 6.1 Provider 验证

每个 Renderer Provider 必须满足：

- 可注册。
- 可查询。
- 可报告能力。
- 可创建 Renderer。
- 初始化失败能够返回结构化错误。
- 创建和销毁符合资源所有权规则。

### 6.2 生命周期验证

必须测试：

1. 正常初始化。
2. 初始化失败。
3. 初始化取消。
4. 重复初始化请求。
5. 正常执行。
6. 暂停。
7. 恢复。
8. 设备丢失。
9. 设备恢复。
10. 正常销毁。
11. 重复销毁。
12. 销毁期间存在执行任务。

重复销毁应符合幂等契约。

已经销毁的 Renderer 不得继续接受新任务。

### 6.3 错误契约

测试必须验证：

- 错误码稳定。
- 错误分类正确。
- 错误阶段准确。
- 可恢复错误与不可恢复错误区分明确。
- 初始化错误不会留下部分有效资源。
- 错误传播不会导致 Runtime 状态不一致。

### 6.4 并发与竞态

必须验证：

- 并发执行请求。
- 执行与 resize 竞争。
- 执行与 dispose 竞争。
- 初始化与取消竞争。
- Recovery 与新任务竞争。
- 多次 Recovery 请求。

所有竞态必须具有明确的执行或拒绝语义。

---

## 7. Semantic Conformance Tests

### 7.1 Geometry

测试范围：

- Point。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Rounded Rectangle。
- Circle。
- Ellipse。
- Arc。
- Path。
- Compound Path。

验证：

- 坐标语义。
- 闭合路径。
- 填充规则。
- 描边位置和宽度。
- Path 方向。
- Transform。
- 边界框。

### 7.2 Transform

测试范围：

- Translation。
- Rotation。
- Scale。
- Skew。
- Pivot。
- Nested Transform。
- Negative Scale。
- Non-uniform Scale。
- Singular Matrix。

验证：

- Local 到 World 映射。
- World 到 View 映射。
- 变换组合顺序。
- 坐标原点转换。
- 旋转角度单位。

### 7.3 Material

测试范围：

- Solid Fill。
- Gradient Fill。
- Stroke。
- Opacity。
- Blend Mode。
- Shadow。
- Blur。
- Clip。
- Mask。

验证 Material 语义是否在不同 Renderer 中保持一致。

对于后端不支持的功能，应验证能力声明和降级行为，而不是要求强行产生相同输出。

### 7.4 Layer Integration

必须验证 Geometry、Pattern、Layout、Motion、Color、Material 六层语义结果进入 Render Graph 后没有发生语义丢失。

测试必须覆盖：

- 单层输入。
- 多层组合。
- 局部更新。
- 增量更新。
- 完整重算。
- 缓存命中。
- 缓存失效。

---

## 8. Capability Conformance

### 8.1 声明与实际能力一致

Renderer 报告的 Capability 必须与实际执行行为一致。

每项能力需要验证：

- Native。
- Emulated。
- Partial。
- Unsupported。
- Unknown。

### 8.2 能力测试

示例：

| 能力 | 验证内容 |
|---|---|
| Offscreen Rendering | 能否在离屏表面执行 |
| Alpha | 透明输出是否符合契约 |
| Gradient | 渐变语义是否符合要求 |
| Clip | 裁剪结果是否正确 |
| Mask | Mask 组合行为 |
| Blend | 混合模式行为 |
| Readback | 是否能读取像素 |
| Export | 是否能生成目标编码 |
| Wide Gamut | 是否真正支持目标色彩空间 |
| GPU Timing | 是否提供真实 GPU 时间 |
| Recovery | 是否支持资源恢复 |

### 8.3 能力误报

当 Renderer 声明 Native，但测试发现实际只能通过降级或模拟实现时，应判定为 Capability Conformance Failure。

能力误报属于 P0 缺陷。

### 8.4 能力变化

浏览器或设备能力变化后，应重新验证相关 Capability。

不得永久缓存一个与当前设备状态不符的能力结论。

---

## 9. Pixel Conformance

### 9.1 比较前提

像素比较前必须统一：

- 输出宽高。
- 色彩空间。
- Alpha Mode。
- Pixel Format。
- Pixel Origin。
- Orientation。
- 量化规则。

不得直接比较两个格式或色彩空间不同的原始缓冲区。

### 9.2 比较方式

支持：

- Exact Match。
- Per-Channel Tolerance。
- MAE。
- RMSE。
- PSNR。

测试配置应明确采用哪种方式。

### 9.3 精确匹配适用范围

Exact Match 主要用于：

- 纯色填充。
- 固定像素格式转换。
- 规范化色彩运算。
- 不涉及后端采样差异的确定性算法。

不得对所有复杂渲染结果默认使用 Exact Match。

### 9.4 容差策略

容差应根据测试对象分类：

| 测试对象 | 比较策略 |
|---|---|
| 纯色与通道转换 | 严格数值比较 |
| 色彩转换 | 明确浮点容差 |
| 简单几何填充 | 像素容差 |
| 抗锯齿边缘 | 区域容差 |
| 阴影和滤镜 | 视觉指标 |
| 复杂材质 | 多指标联合判断 |

所有容差必须经过测试基线验证，不得为了通过测试而任意放宽。

---

## 10. Visual Regression

### 10.1 Reference Fixture

每个视觉测试必须具有：

- Fixture ID。
- Scene Snapshot。
- Renderer 配置。
- Output Profile。
- 输出尺寸。
- DPR。
- 固定随机种子。
- 参考图像。
- 比较策略。
- 容差配置。

### 10.2 Fixture 分类

建议建立以下测试集：

| Fixture 类别 | 主要内容 |
|---|---|
| geometry-basic | 基础几何 |
| geometry-complex | 复杂路径 |
| transform | 空间变换 |
| pattern | 生成式图案 |
| layout | 空间布局 |
| motion | 时间状态 |
| color | 色彩转换 |
| material | 材质效果 |
| composition | 多层合成 |
| transparency | Alpha |
| export | 输出和导出 |
| stress | 大规模场景 |

### 10.3 比较报告

视觉回归失败时应提供：

- Expected Image。
- Actual Image。
- Difference Image。
- Overlay Image。
- MAE。
- RMSE。
- PSNR。
- SSIM（适用时）。
- Masked Region Results。

### 10.4 基线更新

更新 Reference Image 必须满足：

1. 有明确变更原因。
2. 有对应规范或实现变更。
3. 有人工审查记录。
4. 保留历史基线。
5. 更新对应环境和版本信息。

不得将测试失败自动转换成新基线。

---

## 11. 浏览器兼容性矩阵

### 11.1 环境信息

每次浏览器测试必须记录：

```ts
interface BrowserTestEnvironment {
  browserName: string;
  browserVersion: string;

  operatingSystem: string;
  operatingSystemVersion: string;

  architecture: string;

  gpuVendor?: string;
  gpuRenderer?: string;
  driverVersion?: string;

  webglVersion?: string;
  webgpuAvailable: boolean;

  devicePixelRatio: number;

  testTimestamp: number;
}
```

GPU 信息可能因浏览器隐私保护策略而不可获取。

不可获取时必须标记为 Unknown，不得推断。

### 11.2 浏览器覆盖

测试矩阵应覆盖项目正式支持的主流浏览器及其当前支持版本。

至少关注：

- Chromium 系浏览器。
- Firefox。
- Safari。

具体版本范围由产品支持策略定义，并随发布周期更新。

### 11.3 后端覆盖

浏览器测试必须分别验证：

- Canvas2D。
- WebGL。
- WebGL2（适用时）。
- WebGPU（可用时）。

不能只测试浏览器默认自动选择的 Renderer。

### 11.4 能力不可用

某浏览器不支持 WebGPU 时：

- WebGPU 测试可以标记为 Skipped。
- Canvas2D 和 WebGL 测试仍应继续。
- 必须验证 Renderer Selector 能够正确选择可用后端。
- 不得把 WebGPU Skipped 计入 Passed。

### 11.5 兼容性分级

建议采用：

- Supported：完整满足支持契约。
- Supported with Degradation：通过明确降级满足基本契约。
- Experimental：仅通过部分测试。
- Unsupported：不满足基本契约。

---

## 12. GPU 与设备兼容性

### 12.1 测试维度

覆盖：

- 集成 GPU。
- 独立 GPU。
- Apple GPU。
- 不同厂商 GPU。
- 不同驱动版本。
- 不同设备资源限制。

### 12.2 测试目标

重点验证：

- Shader 编译。
- Pipeline 创建。
- Buffer/Texture 限制。
- Render Target。
- MSAA。
- GPU Timing。
- Device Lost。
- Context Lost。
- Resource Recovery。

### 12.3 设备差异

不同设备可能采用不同浮点精度、纹理限制和驱动实现。

测试必须区分：

- 违反统一语义。
- 合理的数值误差。
- 能力不足导致的降级。
- 驱动或浏览器缺陷。

### 12.4 设备分层

建议建立三类设备：

| 类别 | 说明 |
|---|---|
| Tier A | 主流目标设备 |
| Tier B | 中低端和资源受限设备 |
| Tier C | 实验性或边缘环境 |

每个 Tier 必须有明确的能力和性能基线。

不得用一台高性能 GPU 代表所有目标设备。

---

## 13. Lifecycle 与 Recovery Conformance

### 13.1 生命周期测试

必须覆盖：

- Create。
- Initialize。
- Execute。
- Suspend。
- Resume。
- Resize。
- Recover。
- Dispose。

### 13.2 Context Lost

WebGL 测试应验证：

- Context Lost 事件。
- Renderer 状态转换。
- 后续任务处理。
- 资源失效标记。
- Context 恢复。
- 资源重建。
- 恢复失败处理。

### 13.3 Device Lost

WebGPU 测试应验证：

- Device Lost 通知。
- 当前任务结果处理。
- Runtime 状态转换。
- 资源失效。
- Device 重新创建。
- Pipeline 和资源重建。
- 无法恢复时的后端回退。

### 13.4 Recovery 结果

Recovery 不得仅以重新创建 Renderer 实例作为成功标准。

必须验证：

- 场景能够重新呈现。
- 资源引用有效。
- Output Profile 满足要求。
- 关键 Capability 重新协商。
- 旧资源没有泄漏。
- 后续 Frame 能正常执行。

---

## 14. 性能与稳定性测试

### 14.1 性能测试场景

至少包含：

- Small Scene。
- Medium Scene。
- Large Scene。
- High Complexity Geometry。
- High Draw Count。
- High Texture Count。
- High Material Complexity。
- High Resolution Output。
- Frequent Resize。
- Frequent Scene Update。

### 14.2 性能指标

采集：

- Frame CPU Duration。
- GPU Duration（可用时）。
- Frame Interval。
- Graph Compilation Duration。
- Pass Duration。
- Resource Allocation Count。
- Estimated Memory。
- Readback Duration。
- Export Duration。

### 14.3 稳定性测试

覆盖：

- 连续运行。
- 高频更新。
- 多次切换 Renderer。
- 多次暂停恢复。
- 多次 Resize。
- 多次导出。
- 长时间缓存运行。
- Device Lost 后恢复。

### 14.4 性能回归

性能回归必须在可比较环境中进行。

测试报告应记录：

- 测试设备。
- 浏览器版本。
- GPU 和驱动信息（可用时）。
- Renderer 版本。
- 测试场景。
- 观察窗口。
- 样本数量。
- 百分位指标。

不允许仅根据不同设备的单次结果判断版本性能回归。

---

## 15. 测试数据与版本管理

### 15.1 Test Fixture Registry

建议统一管理：

```ts
interface RendererTestFixture {
  id: string;
  version: number;

  category: string;

  sceneSnapshotRef: string;

  seed: number;

  outputDescriptor: OutputDescriptor;

  expectedCapabilities?: string[];

  referenceImageRef?: string;

  toleranceProfile: string;
}
```

### 15.2 Fixture 版本

Fixture 变更必须产生新版本。

历史测试结果应能够关联原始 Fixture 版本。

### 15.3 Reference Image 存储

参考图像应独立于普通构建产物进行版本管理。

要求：

- 可追踪。
- 可审查。
- 可回滚。
- 可按 Renderer 和环境分类。
- 可关联 Scene Snapshot。

### 15.4 测试数据确定性

所有需要确定性验证的测试必须固定：

- 随机种子。
- 场景输入。
- 运行时间。
- 动画时间。
- 输出配置。
- 资源版本。

对于 Motion 测试，必须明确测试时刻，不得依赖实际等待时间。

---

## 16. CI/CD 质量门禁

### 16.1 Pull Request Gate

建议必须通过：

- Type Check。
- Unit Tests。
- Contract Tests。
- Semantic Tests。
- 基础 Output Tests。
- 基础 Visual Regression。
- Package Build。

### 16.2 Main Branch Gate

增加：

- 全量 Renderer Contract Tests。
- 多后端 Integration Tests。
- 浏览器自动化测试。
- Capability Tests。
- Lifecycle Tests。
- Resource Tests。

### 16.3 Release Gate

增加：

- 目标浏览器矩阵。
- 代表性 GPU 环境。
- Recovery Tests。
- 完整 Visual Regression。
- 性能基准。
- 长时间稳定性测试。
- 文档和测试报告归档。

### 16.4 门禁状态

| 状态 | 处理方式 |
|---|---|
| Passed | 允许进入下一阶段 |
| Failed | 阻止发布 |
| Partial | 需评审未完成项 |
| Skipped | 记录跳过原因 |
| Blocked | 修复环境或依赖后重试 |

P0 测试失败必须阻止正式发布。

P1 测试失败必须有明确风险评估和处理计划。

### 16.5 Flaky Test

不稳定测试必须标记为 Flaky，并记录：

- 失败频率。
- 环境。
- 重试结果。
- 可能原因。
- 处理责任。

重试通过不能直接抹去首次失败记录。

---

## 17. 测试报告

### 17.1 报告结构

建议报告包含：

1. 测试概要。
2. 版本信息。
3. 环境信息。
4. Renderer Capability。
5. Contract Conformance。
6. Semantic Conformance。
7. Pixel Conformance。
8. Visual Regression。
9. Lifecycle 与 Recovery。
10. Performance。
11. Resource Stability。
12. Failure Summary。
13. 风险与建议。

### 17.2 测试结果摘要

```ts
interface RendererTestReport {
  reportId: string;

  productVersion: string;
  rendererVersion: string;

  environment: BrowserTestEnvironment;

  suites: ConformanceResult[];

  overallStatus:
    | "passed"
    | "failed"
    | "partial"
    | "blocked";

  generatedAt: number;
}
```

### 17.3 报告可追踪性

报告必须能够关联：

- Git Commit。
- Package Version。
- Test Fixture Version。
- Browser Environment。
- Renderer Backend。
- Test Suite Version。

不得只保存测试总通过率。

---

## 18. 测试安全与资源隔离

### 18.1 测试隔离

每个测试必须明确管理：

- Runtime。
- Renderer。
- Canvas。
- GPU 资源。
- Worker。
- 事件监听器。
- 定时任务。
- 临时文件。

测试完成后必须执行清理。

### 18.2 GPU 资源限制

大规模压力测试必须设置：

- 最大纹理尺寸。
- 最大 Buffer 容量。
- 最大资源数量。
- 最大测试时间。
- 最大并发任务数。

### 18.3 浏览器隔离

浏览器自动化测试应隔离不同测试用例的页面和资源状态，避免上一个用例的 GPU 或 Canvas 状态污染后续测试。

### 18.4 外部资源

测试默认使用本地 Fixture。

不得将不稳定的外部网络图片作为核心一致性测试的必要输入。

---

## 19. 验收标准

| 编号 | 验收要求 | 优先级 |
|---|---|---|
| RCON-001 | 存在统一 Renderer Conformance Model | P0 |
| RCON-002 | 定义 C0 至 C3 验证维度 | P0 |
| RCON-003 | 所有 Renderer Provider 通过 Contract Tests | P0 |
| RCON-004 | 生命周期关键路径具备自动化测试 | P0 |
| RCON-005 | 错误码和错误传播具备验证 | P0 |
| RCON-006 | 六层语义集成具备跨后端测试 | P0 |
| RCON-007 | Capability 声明与实际行为经过验证 | P0 |
| RCON-008 | Pixel Conformance 具备统一比较前提 | P0 |
| RCON-009 | Visual Regression 具备参考图像管理 | P0 |
| RCON-010 | 测试失败可输出差异图 | P1 |
| RCON-011 | 支持浏览器环境信息采集 | P0 |
| RCON-012 | 支持 Canvas2D、WebGL、WebGPU 独立测试 | P0 |
| RCON-013 | 不支持的后端能力正确标记 Skipped | P0 |
| RCON-014 | Device Lost 与 Context Lost 具备测试 | P0 |
| RCON-015 | Recovery 后能够重新呈现场景 | P0 |
| RCON-016 | 具备 GPU 资源与内存稳定性测试 | P1 |
| RCON-017 | 具备性能基准和回归测试 | P1 |
| RCON-018 | 测试数据具有版本管理 | P1 |
| RCON-019 | CI 具备 P0 测试质量门禁 | P0 |
| RCON-020 | Flaky Test 能够识别和追踪 | P1 |
| RCON-021 | 测试报告可关联 Commit 和环境 | P0 |
| RCON-022 | 测试资源能够可靠清理 | P0 |
| RCON-023 | 视觉回归基线更新经过审查 | P0 |
| RCON-024 | 测试失败能够分类和定位 | P0 |
| RCON-025 | 发布具备明确的 Renderer 兼容性报告 | P0 |

---

## 20. 分阶段实施计划

### Phase 1：Conformance Foundation

交付：

- Conformance Result。
- Renderer Test Adapter。
- Contract Test Suite。
- Lifecycle Test Suite。
- Environment Collector。

验收：所有 Renderer Provider 使用统一契约测试。

### Phase 2：Semantic and Output Validation

交付：

- 六层语义测试。
- Transform 测试。
- Material 测试。
- Color/Alpha 测试。
- Pixel Comparator。
- 基础 Reference Fixture。

验收：核心渲染语义和输出契约具备自动化验证。

### Phase 3：Browser and Device Compatibility

交付：

- Browser Test Matrix。
- Capability Conformance。
- WebGL Context Lost 测试。
- WebGPU Device Lost 测试。
- 代表性设备测试环境。

验收：能够识别浏览器和 GPU 能力差异。

### Phase 4：Visual Regression and Performance

交付：

- Visual Comparator。
- Difference Image。
- Performance Benchmark。
- Resource Stability Tests。
- Flaky Test Registry。

验收：建立可重复的视觉和性能回归体系。

### Phase 5：Release Quality Governance

交付：

- CI Quality Gate。
- Release Test Report。
- 兼容性矩阵。
- 测试数据归档。
- 参考图像审批机制。

验收：Renderer 发布具备完整质量证据。

---

## 21. 禁止事项

1. 禁止仅使用单一 Renderer 作为全部后端的质量代表。
2. 禁止仅依赖单一浏览器完成兼容性验收。
3. 禁止把 Skipped 或 Blocked 统计为 Passed。
4. 禁止忽略测试环境和 GPU 信息。
5. 禁止将所有视觉差异都判定为实现缺陷。
6. 禁止为了通过测试而无依据地放宽容差。
7. 禁止自动覆盖参考图像。
8. 禁止将一次测试成功视为长期稳定性证明。
9. 禁止忽略 Flaky Test。
10. 禁止在测试结束后遗留 GPU、Canvas 或 Worker 资源。
11. 禁止把估算 GPU 指标当作精确性能数据。
12. 禁止在缺乏环境控制时直接比较不同设备的性能结果。
13. 禁止将测试专用接口无约束地暴露为公共 API。
14. 禁止通过隐藏失败或删除失败记录来提高通过率。
15. 禁止在缺乏 P0 质量证据时发布正式 Renderer 版本。

---

## 22. 架构决策记录

### ADR-RCON-001：统一 Conformance Model

**决策**：所有 Renderer 使用统一的 C0～C3 验证模型。

**理由**：使不同后端的测试结果具备一致的分类和解释能力。

### ADR-RCON-002：语义与视觉验证分离

**决策**：Semantic Conformance 与 Visual Conformance 独立判定。

**理由**：避免将采样和浮点差异误判为领域语义错误。

### ADR-RCON-003：真实环境测试

**决策**：浏览器和 GPU 兼容性必须在真实浏览器环境中验证。

**理由**：模拟环境不能完整代表实际驱动、浏览器 API 和设备限制。

### ADR-RCON-004：参考图像审查

**决策**：视觉回归基线更新必须经过审查并保留历史版本。

**理由**：避免将意外视觉退化固化为新的正确结果。

### ADR-RCON-005：发布质量门禁

**决策**：P0 Conformance Failure 阻止正式发布。

**理由**：Renderer 是最终视觉输出的核心执行边界，其契约错误会影响整个产品。

---

## 23. 冻结建议

建议冻结以下测试治理原则：

1. 所有 Renderer 必须通过统一 Contract Test。
2. 六层语义必须具备跨后端一致性验证。
3. Capability 声明必须有行为测试支撑。
4. Pixel Conformance 与 Visual Conformance 分开管理。
5. 浏览器和 GPU 环境必须进入测试报告。
6. Context/Device Lost 和 Recovery 必须纳入正式测试。
7. 视觉回归基线必须经过审查。
8. P0 失败必须阻断正式发布。
9. 测试结果必须关联 Commit、Fixture 和运行环境。
10. 不以单一设备、单一浏览器或单次成功证明整体兼容性。

**当前状态：Proposed，等待架构评审与测试体系实施。**

---

## 24. GAQ-04 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-04-01 | Renderer 抽象架构与统一接口规范 | 已生成 |
| GAQ-04-02 | Canvas2D Renderer 架构与实现规范 | 已生成 |
| GAQ-04-03 | WebGL Renderer 架构与实现规范 | 已生成 |
| GAQ-04-04 | WebGPU Renderer 架构与实现规范 | 已生成 |
| GAQ-04-05 | Renderer Selector 与后端选择规范 | 已生成 |
| GAQ-04-06 | Renderer Capability 与特性协商规范 | 待核对正文记录 |
| GAQ-04-07 | Renderer 资源管理与生命周期规范 | 已生成 |
| GAQ-04-08 | Renderer 执行调度与帧渲染规范 | 已生成 |
| GAQ-04-09 | Renderer 输出、色彩空间与像素一致性规范 | 已生成 |
| GAQ-04-10 | Renderer 诊断、性能分析与可视化调试规范 | 已生成 |
| GAQ-04-11 | Renderer 一致性验证与兼容性测试规范 | 已生成 |

**系列状态：** GAQ-04 已形成完整的 Renderer 架构、执行、输出、诊断和质量验证规范框架。GAQ-04-06 仍需核对正文归档情况。

建议 GAQ-04 系列暂时结束。后续不再为已经覆盖的主题重复扩展规范，而将具体实现问题通过 ADR、缺陷记录和专项测试补充处理。

下一系列：

**GAQ-05：Worker 与并行计算治理**

下一篇：

**GAQ-05-01：Worker Execution Architecture 与 Task Model 规范**

重点：Worker Runtime、Task Model、Task Scheduler、Execution Context、消息协议、任务生命周期、取消与超时、错误恢复，以及主线程与 Worker 的职责边界。