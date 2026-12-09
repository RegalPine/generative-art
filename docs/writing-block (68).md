# GAQ-09-07：视觉回归、图像比较与确定性测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-07 |
| 规范名称 | 视觉回归、图像比较与确定性测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-02、GAQ-03、GAQ-04、GAQ-06、GAQ-09-01 ～ GAQ-09-06 |
| 后续规范 | GAQ-09-08 |

---

## 1. 规范目标

### 1.1 建设目标

建立统一的视觉质量验证体系，确保生成式几何艺术在算法、布局、色彩、材质、渲染后端和运行环境发生变化时，能够发现可感知的视觉回归。

重点解决：

1. 相同输入能否产生稳定的视觉结果。
2. 算法变化是否意外改变构图和图案结构。
3. 色彩、材质和运动是否出现非预期变化。
4. 不同 Renderer 是否保持合理的视觉一致性。
5. 图像差异是否能够被量化、定位和解释。
6. 视觉回归是否能够通过固定 Fixture 重现。
7. Golden Image 是否经过受控审核。
8. 不同环境的合理栅格化差异是否被正确处理。
9. 自适应质量变化是否违反视觉质量约束。
10. 视觉质量验证能否进入 CI/CD 质量门禁。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Reproducibility | 测试输入、Seed 和环境必须可追踪 |
| Semantic First | 优先验证视觉语义，再比较像素 |
| Multi-metric | 不依赖单一图像差异指标 |
| Human Review | 重要视觉基线变更必须人工审核 |
| Controlled Tolerance | 容差必须有依据 |
| Golden Governance | Golden Image 必须版本化 |
| Backend Awareness | 不同 Renderer 的差异必须分类 |
| No Silent Update | 禁止自动接受未知视觉变化 |

### 1.3 测试范围

本规范覆盖：

- Golden Image 管理。
- Visual Fixture。
- Image Capture。
- Pixel Difference。
- Perceptual Difference。
- Structural Similarity。
- Color Difference。
- Geometry Difference。
- Layout Difference。
- Visual Determinism。
- Cross-renderer Visual Comparison。
- Motion Frame Comparison。
- Visual Regression Report。

本规范不替代：

- Geometry、Pattern、Layout 等领域算法单元测试。
- Renderer 接口与资源生命周期测试。
- 性能基准测试。
- 艺术审美的全部主观评价。

---

## 2. 视觉质量测试架构

### 2.1 子系统划分

视觉回归测试平台由以下组件组成：

| 子系统 | 职责 |
|---|---|
| Visual Test Runner | 执行视觉测试 |
| Visual Fixture Registry | 管理视觉测试输入 |
| Golden Image Store | 管理基准图像 |
| Image Capture Adapter | 获取 Renderer 输出 |
| Image Normalizer | 统一图像格式和元数据 |
| Pixel Comparator | 像素差异比较 |
| Perceptual Comparator | 感知差异比较 |
| Structural Comparator | 结构特征比较 |
| Color Comparator | 色彩差异比较 |
| Geometry Comparator | 几何特征比较 |
| Difference Renderer | 生成差异可视化 |
| Review Workflow | 人工审核基准变化 |
| Visual Report Generator | 生成测试报告 |

### 2.2 数据流

```text
Visual Fixture
      |
      v
Scene / Configuration / Seed
      |
      v
Runtime + Renderer
      |
      v
Image Capture
      |
      v
Image Normalization
      |
      +-------------------+
      |                   |
      v                   v
Actual Image         Golden Image
      |                   |
      +---------+---------+
                |
                v
       Visual Comparison
                |
                v
       Difference Analysis
                |
                v
       Classification
                |
                v
       Quality Gate
                |
                v
       Review / Report
```

### 2.3 比较层级

| 层级 | 名称 | 主要内容 |
|---|---|---|
| V0 | Metadata | 尺寸、格式、色彩空间、Alpha |
| V1 | Pixel | 逐像素差异 |
| V2 | Color | 色彩分布与颜色差异 |
| V3 | Structure | 图像结构和局部特征 |
| V4 | Geometry | 轮廓、位置和空间结构 |
| V5 | Perceptual | 人类视觉感知差异 |
| V6 | Temporal | 时间序列和动画差异 |

不能仅依靠 V1 像素比较判断所有视觉回归。

---

## 3. Visual Fixture 规范

### 3.1 Fixture 模型

每个视觉测试必须具有稳定 Fixture ID。

建议模型：

```ts
interface VisualFixture {
  id: string;
  version: string;

  sceneSnapshotId?: string;
  sceneDefinition: unknown;

  configuration: unknown;

  seed: number;

  viewport: {
    width: number;
    height: number;
    dpr: number;
  };

  rendererProfile: {
    rendererId: string;
    requiredFeatures?: string[];
  };

  colorProfile: {
    colorSpace: string;
    alphaMode: string;
  };

  capture: {
    frameIndex?: number;
    timestamp?: number;
    format: string;
  };

  comparisonProfileId: string;
}
```

该接口为规范性示例，实际字段应与公共类型定义保持一致。

### 3.2 Fixture 分类

| 类型 | 目的 |
|---|---|
| Minimal | 最小绘制场景 |
| Typical | 常见生成场景 |
| Boundary | 极端边界场景 |
| Complex | 复杂组合场景 |
| Color | 色彩测试 |
| Material | 材质测试 |
| Layout | 构图和布局测试 |
| Motion | 动画帧测试 |
| CrossBackend | 跨后端测试 |
| Regression | 已发现问题的回归场景 |
| Stress | 高复杂度视觉场景 |

### 3.3 Fixture 不变量

Fixture 必须固定或明确记录：

- Scene Snapshot。
- Configuration。
- Seed。
- Renderer Profile。
- Viewport。
- DPR。
- Color Profile。
- Alpha Mode。
- Capture Time。
- Fixture Version。

任何关键输入发生变化，都必须更新 Fixture Version 或创建新的 Fixture。

### 3.4 Fixture 隔离

Fixture 不得依赖：

- 当前系统时间。
- 随机默认 Seed。
- 用户本地字体的隐式变化。
- 未固定的浏览器环境。
- 不确定的外部资源。
- 未版本化的远程图片。
- 未记录的 Renderer 自动选择结果。

---

## 4. Image Capture 与 Normalization

### 4.1 Capture Source

支持以下输出来源：

- Canvas2D Canvas。
- OffscreenCanvas。
- WebGL Canvas。
- WebGPU Canvas。
- ImageBitmap。
- ImageData。
- Blob。
- 明确支持的 GPU Readback 输出。

### 4.2 Capture Contract

每次 Capture 必须记录：

- Capture ID。
- Fixture ID。
- Renderer ID。
- Graph Version。
- Frame ID。
- Width。
- Height。
- Pixel Format。
- Color Space。
- Alpha Mode。
- Capture Time。
- Environment ID。

### 4.3 Capture 时机

必须明确：

- Graph Execution Completed。
- Backend Submitted。
- GPU Completed。
- Presentation Completed。

若测试需要 GPU 最终输出，必须等待相应后端提供的有效完成信号。

不得将 CPU 侧提交完成误认为 GPU 输出已完成。

### 4.4 Image Normalization

比较前必须统一或明确：

- 图像宽度和高度。
- 像素格式。
- 色彩空间。
- Alpha 表示。
- 图像方向。
- 像素原点。
- 透明背景处理。
- 取样方式。

### 4.5 透明图像

对于透明图像，必须明确比较方式：

1. 比较 RGBA 原始数据。
2. 比较 Premultiplied Alpha 数据。
3. 合成到固定背景后比较。
4. 分离 Alpha 和 RGB 通道比较。

不得在未说明 Alpha 语义时直接比较图像。

### 4.6 色彩管理

图像比较必须考虑：

- sRGB。
- Linear sRGB。
- Display P3。
- OKLab/OKLCH。
- 色域映射。
- Gamma 编码。
- 线性光合成。

比较器必须明确输入颜色空间和转换路径。

不能把不同色彩空间下的相同数值直接认定为相同颜色。

---

## 5. Golden Image 管理

### 5.1 Golden Image 定义

Golden Image 是经审核并批准的视觉基准。

它不是任意一次测试的输出截图。

### 5.2 Golden Image 元数据

每个 Golden Image 必须记录：

- Golden ID。
- Fixture ID。
- Fixture Version。
- Image Hash。
- Renderer Profile。
- Browser Environment。
- Color Profile。
- Capture Configuration。
- Approved Version。
- Approval Record。
- Creation Time。

### 5.3 Golden Image 分层

建议分为：

- Core Golden：核心语义基准。
- Renderer Golden：具体后端基准。
- Environment Golden：特定环境基准。
- Motion Golden：时间序列基准。
- Regression Golden：缺陷修复基准。

### 5.4 Golden Image 版本管理

Golden Image 更新必须产生新版本。

禁止直接覆盖历史版本。

每次更新必须关联：

- 变更原因。
- 关联需求或缺陷。
- 预期视觉变化。
- 比较报告。
- 审核人。
- 批准记录。

### 5.5 Golden Image 审核

审核流程：

```text
Baseline Change
      |
      v
Generate Candidate
      |
      v
Compare With Current
      |
      v
Inspect Difference
      |
      v
Review Expected Change
      |
      v
Approve / Reject
      |
      v
Publish New Version
```

自动生成候选基准不等于自动批准基准。

### 5.6 多后端基准

对于存在合理栅格化差异的后端，可以维护独立 Backend Golden。

同时必须保留共同语义 Fixture，防止独立 Golden 掩盖后端语义偏差。

---

## 6. Pixel Difference 测试

### 6.1 基础指标

定义两张图像 A、B，尺寸为 \(W \times H\)，通道数为 \(C\)。

像素绝对误差：

\[
D(x,y,c)=|A(x,y,c)-B(x,y,c)|
\]

平均绝对误差：

\[
MAE=\frac{1}{WHC}\sum_{x,y,c}D(x,y,c)
\]

均方误差：

\[
MSE=\frac{1}{WHC}\sum_{x,y,c}(A(x,y,c)-B(x,y,c))^2
\]

均方根误差：

\[
RMSE=\sqrt{MSE}
\]

### 6.2 Pixel Mismatch Ratio

定义超过阈值 \(\epsilon\) 的像素比例：

\[
PMR=
\frac{
|\{(x,y):\max_c D(x,y,c)>\epsilon\}|
}{WH}
\]

### 6.3 最大差异

必须记录：

- Maximum Pixel Error。
- Maximum Channel Error。
- Mismatch Pixel Count。
- Mismatch Ratio。
- Difference Bounding Box。

### 6.4 比较策略

支持：

- Exact Match。
- Absolute Tolerance。
- Relative Tolerance。
- Per-channel Tolerance。
- Region-based Tolerance。

阈值必须由测试场景定义，不得所有 Fixture 使用统一的宽松阈值。

### 6.5 适用边界

Pixel Difference 适合：

- 固定环境。
- 固定 Renderer。
- 确定性简单图形。
- 精确颜色转换测试。
- Alpha 和输出格式测试。

不适合单独用于：

- 跨设备字体比较。
- 跨浏览器抗锯齿比较。
- 不同 GPU 驱动的全部场景。
- 动画和运动的完整感知评价。

---

## 7. Perceptual Difference 测试

### 7.1 测试目标

验证视觉差异是否具有明显感知影响。

感知比较必须与原始像素指标同时保留。

### 7.2 SSIM

结构相似性指标：

\[
SSIM(x,y)=
\frac{(2\mu_x\mu_y+C_1)(2\sigma_{xy}+C_2)}
{(\mu_x^2+\mu_y^2+C_1)(\sigma_x^2+\sigma_y^2+C_2)}
\]

适用于评估亮度、对比度和结构相似性。

SSIM 不应被当作所有艺术图像的唯一质量标准。

### 7.3 多尺度比较

对不同尺度进行比较：

- Full Resolution。
- Half Resolution。
- Quarter Resolution。

用于发现：

- 大尺度构图变化。
- 中尺度结构变化。
- 小尺度细节变化。

### 7.4 特征级比较

在适用时比较：

- 边缘分布。
- 轮廓结构。
- 主要形状。
- 局部纹理。
- 显著区域。
- 空间密度。

### 7.5 感知阈值

感知阈值应根据：

- 场景类型。
- 图像复杂度。
- 比较算法。
- 图像尺寸。
- 后端差异。
- 业务质量要求。

建立分级阈值，而不是使用单一固定数值。

---

## 8. Color Difference 测试

### 8.1 色彩比较目标

验证：

- 调色板是否变化。
- 色彩分配是否变化。
- 色彩插值是否正确。
- 色彩空间转换是否正确。
- 色域映射是否产生异常。
- Alpha 合成是否影响颜色。

### 8.2 色彩空间

至少覆盖：

- sRGB。
- Linear sRGB。
- Display P3。
- OKLab。
- OKLCH。

### 8.3 Delta E

在适当的 Lab 色彩定义和参考白点条件下，可使用 CIEDE2000 作为颜色差异指标。

\[
\Delta E_{00}=f(L_1,a_1,b_1,L_2,a_2,b_2)
\]

实现必须采用经过验证的 CIEDE2000 算法。

### 8.4 色彩测试指标

记录：

- Mean Delta E。
- Maximum Delta E。
- Percentile Delta E。
- Out-of-gamut Ratio。
- Color Distribution Difference。
- Alpha Difference。

### 8.5 色彩差异分类

- Color Conversion Error。
- Interpolation Error。
- Gamut Mapping Difference。
- Alpha Composition Difference。
- Renderer Color Management Difference。

---

## 9. Geometry 与 Layout 视觉比较

### 9.1 几何轮廓

对于能够提取几何结构的场景，优先比较语义几何，而不是仅比较栅格图像。

验证：

- Bounding Box。
- Center。
- Rotation。
- Scale。
- Path Bounds。
- Shape Count。
- Contour。
- Geometry Hash。

### 9.2 轮廓比较

可采用：

- Hausdorff Distance。
- Chamfer Distance。
- Intersection over Union。
- Contour Overlap。

使用前必须明确轮廓提取方式、坐标空间和归一化规则。

### 9.3 Layout 比较

验证：

- 元素数量。
- 空间分布。
- 密度。
- 对齐关系。
- 分组关系。
- 重叠情况。
- 边界留白。
- 主要视觉重心。

### 9.4 语义变化与栅格变化

必须区分：

- Geometry Semantic Change。
- Layout Semantic Change。
- Rasterization Change。

几何语义发生变化时，不得仅因 SSIM 较高就认定没有回归。

---

## 10. Visual Determinism 测试

### 10.1 确定性目标

验证相同输入在约定条件下能够产生符合预期确定性等级的视觉结果。

### 10.2 输入控制

必须固定：

- Seed。
- Scene Snapshot。
- Configuration。
- Renderer。
- Viewport。
- DPR。
- Color Profile。
- Animation Time。
- External Assets。
- Relevant Environment。

### 10.3 确定性等级

| 等级 | 测试要求 |
|---|---|
| D0 | 图像数据完全一致 |
| D1 | 视觉语义一致 |
| D2 | 数值差异在明确容差内 |
| D3 | 视觉差异在明确容差内 |
| D4 | 环境相关，需记录环境并执行受控验证 |

### 10.4 重复执行

同一 Fixture 应支持：

- 同一进程重复执行。
- 新 Runtime 实例执行。
- 新 Renderer 实例执行。
- 不同任务调度顺序执行。
- 不同 Worker 执行模式执行。

### 10.5 随机数治理

随机生成必须：

- 使用显式 Seed。
- 使用受控随机数生成器。
- 记录算法版本。
- 避免隐式依赖系统随机源。
- 记录随机调用顺序相关约束。

### 10.6 确定性失败分类

- Seed Mismatch。
- Random Generator Change。
- Scheduling Difference。
- Floating-point Difference。
- Renderer Difference。
- Environment Difference。
- Uncontrolled Asset。
- Time-dependent Difference。

---

## 11. Cross-renderer Visual Comparison

### 11.1 测试目标

验证 Canvas2D、WebGL 和 WebGPU 在共同语义范围内产生合理一致的视觉结果。

### 11.2 统一输入

必须固定：

- Scene Snapshot。
- Render Graph。
- Viewport。
- DPR。
- Color Profile。
- Alpha Mode。
- Renderer Requirement。
- Capture Timing。

### 11.3 比较策略

分三层：

1. Semantic Comparison：比较语义结构。
2. Output Contract Comparison：比较输出格式和色彩语义。
3. Perceptual Comparison：比较视觉效果。

### 11.4 后端独立基准

对于字体、抗锯齿、纹理过滤等存在合理后端差异的内容，可以使用独立 Backend Golden。

但必须定义差异边界和共同语义断言。

### 11.5 禁止事项

禁止通过无限放宽跨后端容差来掩盖：

- 几何位置偏移。
- 颜色空间错误。
- Alpha 错误。
- Transform 错误。
- Fill Rule 错误。
- Blend Mode 错误。

---

## 12. Motion 与时间序列视觉测试

### 12.1 时间采样

Motion Fixture 必须固定：

- Animation Seed。
- Start Time。
- Sample Time。
- Delta Time。
- Frame Index。
- Fixed-step Configuration。

### 12.2 帧序列

覆盖：

- Start Frame。
- Intermediate Frame。
- End Frame。
- Loop Boundary。
- Pause/Resume。
- Reverse Playback（支持时）。
- Long-duration Sampling。

### 12.3 时间一致性

验证：

- 相同时间采样产生一致状态。
- 时间单调推进符合定义。
- 固定步长模拟结果可复现。
- 暂停和恢复不会产生意外跳变。
- Loop 边界连续性符合运动定义。

### 12.4 时间序列比较

记录：

- Frame-to-frame Difference。
- Temporal SSIM（若采用）。
- Motion Vector Difference（若可提取）。
- Flicker Metric。
- Temporal Stability。

### 12.5 动画回归

必须区分：

- 单帧视觉变化。
- 时间采样变化。
- 运动轨迹变化。
- 帧率变化。
- 插值变化。
- 循环连续性变化。

不能只比较首帧和末帧来证明动画正确。

---

## 13. 差异可视化与诊断

### 13.1 差异图

比较器应能够生成：

- Absolute Difference Image。
- Threshold Difference Image。
- Overlay Image。
- Heatmap。
- Bounding Box Visualization。
- Region Difference Image。

### 13.2 差异定位

报告必须定位：

- 差异区域。
- 差异像素数量。
- 最大差异。
- 差异通道。
- 对应 Fixture。
- 对应 Renderer。
- 对应 Scene Node（可关联时）。
- 对应 Render Pass（可关联时）。

### 13.3 差异分类

至少包含：

| 分类 | 说明 |
|---|---|
| Geometry Regression | 几何结构变化 |
| Layout Regression | 空间布局变化 |
| Color Regression | 色彩变化 |
| Material Regression | 材质变化 |
| Rasterization Difference | 栅格化差异 |
| Alpha Regression | 透明度错误 |
| Renderer Regression | 后端行为变化 |
| Environment Difference | 环境差异 |
| Temporal Regression | 时间序列变化 |
| Expected Change | 经批准的预期变化 |

### 13.4 报告证据

每个失败报告必须包含：

- Golden Image。
- Actual Image。
- Difference Image。
- Fixture Metadata。
- Comparison Metrics。
- Environment Metadata。
- Classification。
- Review Status。

---

## 14. Visual Regression 审核流程

### 14.1 变更流程

```text
Code Change
    |
    v
Visual Test Execution
    |
    v
Difference Detection
    |
    v
Regression Classification
    |
    +---- No Difference ----> Pass
    |
    v
Expected Change?
    |
    +---- No ----> Fail
    |
    v
Human Review
    |
    +---- Reject ----> Fail
    |
    v
Approve Baseline Update
    |
    v
Versioned Golden Image
```

### 14.2 审核权限

以下变化必须人工审核：

- Core Golden 更新。
- 跨后端公共 Golden 更新。
- 色彩基准更新。
- 大面积视觉差异。
- 感知指标阈值调整。
- 视觉质量门禁调整。

### 14.3 审核记录

必须保存：

- Change ID。
- Golden Version。
- Old/New Hash。
- Difference Report。
- Change Reason。
- Reviewer。
- Approval。
- Timestamp。

### 14.4 自动化限制

自动化可以：

- 生成候选基准。
- 生成差异报告。
- 分类差异。
- 计算指标。

自动化不得在没有批准的情况下自动接受核心视觉基准变化。

---

## 15. 质量门禁与阈值治理

### 15.1 门禁模式

支持：

- Strict。
- Tolerance-based。
- Perceptual。
- Semantic。
- Review-required。

### 15.2 阈值配置

每个 Comparison Profile 必须定义：

- Pixel Threshold。
- Mismatch Ratio。
- MAE Threshold。
- SSIM Threshold（如使用）。
- Delta E Threshold（如使用）。
- Geometry Tolerance。
- Temporal Tolerance。
- Environment Scope。

### 15.3 阈值治理

阈值变更必须：

1. 说明业务依据。
2. 关联测试场景。
3. 提供历史数据。
4. 评估误报和漏报风险。
5. 经审核批准。

### 15.4 阈值禁止事项

禁止：

- 为通过 CI 临时扩大阈值。
- 对所有场景使用同一阈值。
- 删除失败 Fixture 来消除回归。
- 将差异较大但未经审查的结果设为 Golden。
- 用感知指标掩盖确定性的语义错误。

---

## 16. 验收标准

### 16.1 Fixture 与 Capture

- [ ] VRT-001：Visual Fixture 具有稳定 ID 和版本。
- [ ] VRT-002：Seed 和关键输入完整记录。
- [ ] VRT-003：Renderer Profile 明确。
- [ ] VRT-004：Capture 元数据完整。
- [ ] VRT-005：Capture 完成阶段定义正确。
- [ ] VRT-006：图像尺寸和格式得到验证。
- [ ] VRT-007：色彩空间和 Alpha 语义明确。

### 16.2 Golden Image 与 Pixel

- [ ] VRT-008：Golden Image 具有版本管理。
- [ ] VRT-009：Golden 更新具备审核流程。
- [ ] VRT-010：历史 Golden 不被覆盖。
- [ ] VRT-011：Exact Match 测试正确。
- [ ] VRT-012：MAE、MSE 和 RMSE 计算正确。
- [ ] VRT-013：Pixel Mismatch Ratio 计算正确。
- [ ] VRT-014：差异区域定位正确。
- [ ] VRT-015：透明图像比较遵循 Alpha 契约。

### 16.3 感知与色彩

- [ ] VRT-016：SSIM 或其他感知比较实现经过验证。
- [ ] VRT-017：多尺度比较有效。
- [ ] VRT-018：Delta E 算法符合选定标准。
- [ ] VRT-019：色彩空间转换路径明确。
- [ ] VRT-020：色域差异能够识别。
- [ ] VRT-021：Geometry 与 Layout 差异能够识别。

### 16.4 确定性与跨后端

- [ ] VRT-022：相同 Seed 的重复执行满足预期等级。
- [ ] VRT-023：不同 Runtime 实例的确定性得到验证。
- [ ] VRT-024：Worker 执行模式的视觉语义得到验证。
- [ ] VRT-025：Canvas2D 基础视觉基准完整。
- [ ] VRT-026：WebGL 基础视觉基准完整。
- [ ] VRT-027：WebGPU 基础视觉基准完整。
- [ ] VRT-028：跨后端语义比较正确。
- [ ] VRT-029：后端差异分类正确。

### 16.5 Motion 与质量治理

- [ ] VRT-030：Motion 时间采样固定。
- [ ] VRT-031：动画多帧比较有效。
- [ ] VRT-032：Loop Boundary 连续性得到验证。
- [ ] VRT-033：Temporal Regression 能够识别。
- [ ] VRT-034：差异可视化报告完整。
- [ ] VRT-035：阈值具有版本治理。
- [ ] VRT-036：未经批准的 Golden 更新不能通过。
- [ ] VRT-037：视觉回归分类可追踪。
- [ ] VRT-038：CI 视觉门禁能够执行。
- [ ] VRT-039：环境差异能够识别。
- [ ] VRT-040：完整视觉回归报告能够复现。

---

## 17. 分阶段实施计划

### Phase 1：视觉 Fixture 与 Capture

建立 Fixture Registry、Image Capture Adapter 和 Image Normalizer。

### Phase 2：Golden Image 与 Pixel Comparator

建立 Golden Image Store、Hash、MAE、RMSE、Mismatch Ratio 和 Difference Image。

### Phase 3：感知与色彩比较

建立 SSIM、多尺度比较、Delta E 和色彩空间治理。

### Phase 4：语义与跨后端视觉验证

建立 Geometry、Layout、Renderer 和 Motion 视觉测试。

### Phase 5：审核与 CI 集成

建立 Golden Review Workflow、阈值治理、Visual Report 和质量门禁。

---

## 18. 禁止事项

1. 禁止使用不固定 Seed 的视觉测试作为确定性证明。
2. 禁止将不同色彩空间的数据直接比较。
3. 禁止忽略 Alpha Mode。
4. 禁止只使用单一像素指标评价视觉质量。
5. 禁止将 SSIM 等感知指标作为语义正确性的唯一证明。
6. 禁止自动覆盖 Golden Image。
7. 禁止未经审核扩大视觉容差。
8. 禁止删除回归 Fixture 规避质量门禁。
9. 禁止使用不同 Renderer 的合理栅格差异掩盖语义错误。
10. 禁止只比较动画首尾帧。
11. 禁止将 GPU 提交完成当作最终图像完成。
12. 禁止忽略字体、浏览器和设备环境。
13. 禁止将环境不可用的测试标记为通过。
14. 禁止把视觉差异报告等同于艺术质量评价。
15. 禁止把 Proposed 规范描述为已完成视觉回归验证。

---

## 19. 架构决策记录（ADR）

### ADR-VRT-001：视觉 Fixture 必须固定关键输入

**决策：** Seed、Scene、Configuration、Viewport、Renderer 和 Color Profile 必须可追踪。

### ADR-VRT-002：Golden Image 必须版本化

**决策：** Golden Image 更新不得覆盖历史版本，必须具有审核记录。

### ADR-VRT-003：采用多指标比较体系

**决策：** Pixel、Color、Structure、Geometry 和 Perceptual 指标协同使用。

### ADR-VRT-004：跨后端比较以语义为优先

**决策：** 优先验证共同语义和输出契约，再处理栅格化差异。

### ADR-VRT-005：Alpha 与色彩空间必须明确

**决策：** 图像比较必须显式定义颜色空间、Alpha 表示和转换路径。

### ADR-VRT-006：Motion 必须进行时间序列验证

**决策：** 动画视觉测试必须覆盖多个时间采样点和循环边界。

### ADR-VRT-007：核心 Golden 更新需要人工批准

**决策：** 自动化只生成候选基准，核心视觉基准更新必须经过审核。

### ADR-VRT-008：视觉回归与艺术评价分离

**决策：** 视觉回归负责检测非预期变化，艺术评价负责判断构图、色彩、节奏和质感的质量。

---

## 20. 冻结建议

建议确立以下基线：

1. 所有视觉测试必须具备稳定 Fixture。
2. Golden Image 必须版本化和审核。
3. 图像比较前必须完成格式、色彩和 Alpha 规范化。
4. Pixel、Perceptual、Color、Geometry 指标必须分层使用。
5. 确定性测试必须固定 Seed 和环境输入。
6. 跨 Renderer 测试必须区分语义差异和栅格化差异。
7. Motion 必须执行时间序列验证。
8. 核心视觉基准更新必须人工审核。
9. 视觉阈值必须具有依据和版本记录。
10. 视觉回归测试不得替代艺术质量评价。

**当前状态：V1.0 / Proposed。**

本规范定义视觉测试与基准治理要求，不代表已经建立 Golden Image 库、完成视觉基准测试或验证所有 Renderer 的视觉一致性。

---

## 21. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 已生成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 已生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 已生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 已生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 已生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 本篇完成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 7 篇，剩余 3 篇。**

下一篇：GAQ-09-08《性能基准、压力测试与稳定性验证规范》。