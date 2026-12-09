# GAQ-09-02：核心领域模型与语义层单元测试规范

| 属性 | 内容 |
|---|---|
| 规范编号 | GAQ-09-02 |
| 规范名称 | 核心领域模型与语义层单元测试规范 |
| 所属系列 | GAQ-09：测试与质量保证 |
| 适用产品 | Generative Geometric Art Engine |
| 核心包 | `@regalpine/generative-art` |
| 版本 | V1.0 |
| 状态 | Proposed |
| 优先级 | P0 |
| 前置规范 | GAQ-02-01 ～ GAQ-02-06、GAQ-09-01 |
| 后续规范 | GAQ-09-03 ～ GAQ-09-10 |

---

## 1. 规范目标

### 1.1 建设目标

建立六层核心语义模型的单元测试体系，确保 Geometry、Pattern、Layout、Motion、Color、Material 六个领域层具有独立、可重复、可验证的正确性保障。

本规范重点解决：

1. 领域模型是否符合各自的语义边界。
2. 输入参数是否经过正确验证。
3. 领域计算是否满足数学和业务不变量。
4. 相同输入和确定性条件下是否产生一致结果。
5. 数值边界和异常输入是否得到正确处理。
6. 六层之间是否存在越权修改或隐式耦合。
7. 领域模型升级是否能够通过回归测试发现语义变化。

### 1.2 核心原则

| 原则 | 要求 |
|---|---|
| Domain First | 优先测试领域行为 |
| Layer Isolation | 六层具有独立测试边界 |
| Contract Driven | 测试依据领域契约 |
| Invariant Based | 以不变量验证正确性 |
| Property Based | 对适合的数学属性进行性质测试 |
| Deterministic | 随机算法使用固定 Seed |
| Boundary Complete | 覆盖边界与非法输入 |
| Implementation Independent | 不依赖具体 Renderer |
| Regression Protected | 历史缺陷必须保留回归用例 |

### 1.3 测试边界

本规范负责领域层的单元测试，不负责：

- Semantic Pipeline 的整体执行编排。
- Scene Graph 和 Snapshot 事务。
- Render Graph 的执行正确性。
- Renderer 的像素输出。
- Worker 并发调度。
- 框架 Adapter 的响应式更新。
- 视觉艺术质量的主观评审。

上述内容由 GAQ-09 其他专项规范负责。

---

## 2. 测试对象与领域边界

### 2.1 六层领域模型

| Layer | 输入对象 | 输出对象 | 核心职责 |
|---|---|---|---|
| Geometry | GeometryDefinition | GeometryResult | 几何对象定义与计算 |
| Pattern | PatternDefinition | PatternResult | 图案结构生成 |
| Layout | LayoutDefinition | LayoutResult | 空间组织与布局 |
| Motion | MotionDefinition + Time | MotionState | 时间驱动属性变化 |
| Color | ColorDefinition | ColorResult | 色彩计算与分配 |
| Material | MaterialDefinition | MaterialResult | 视觉材质定义与解析 |

测试必须尊重六层的职责边界。

例如：

- Geometry 测试不能通过 Renderer 输出验证几何正确性。
- Pattern 测试不能将 Canvas 绘制结果作为图案结构正确性的唯一依据。
- Layout 测试不能隐式依赖 DOM 布局。
- Motion 测试不能依赖真实动画帧率。
- Color 测试不能仅通过截图判断颜色空间计算正确性。
- Material 测试不能要求领域模型直接创建 GPU Shader。

### 2.2 测试分层

每层至少建立以下测试类型：

1. Model Test：领域对象结构。
2. Validation Test：输入验证。
3. Algorithm Test：算法正确性。
4. Invariant Test：领域不变量。
5. Boundary Test：边界条件。
6. Property Test：数学性质。
7. Determinism Test：确定性。
8. Regression Test：历史缺陷。

### 2.3 领域测试结构

建议采用统一目录：

```text
src/
  domain/
    geometry/
    pattern/
    layout/
    motion/
    color/
    material/

tests/
  domain/
    geometry/
      model/
      validation/
      algorithm/
      invariant/
      property/
      determinism/
      regression/
    pattern/
    layout/
    motion/
    color/
    material/
  fixtures/
  generators/
  assertions/
  helpers/
```

具体目录可根据项目现有结构调整，但测试分类和职责必须保持一致。

---

## 3. 测试基础设施

### 3.1 Domain Test Harness

建立领域测试辅助层：

```ts
interface DomainTestContext {
  seed: number;
  precision: NumericPrecisionPolicy;
  environment: TestEnvironment;
}

interface NumericPrecisionPolicy {
  absoluteTolerance: number;
  relativeTolerance: number;
  angularTolerance: number;
}

interface TestEnvironment {
  engineVersion: string;
  testRunId: string;
}
```

`DomainTestContext` 用于统一控制随机数、数值容差和测试环境。

### 3.2 数值断言

禁止所有浮点测试都使用严格相等判断。

应区分：

- Exact Equality：精确相等。
- Absolute Tolerance：绝对误差。
- Relative Tolerance：相对误差。
- Angular Tolerance：角度误差。
- Geometric Tolerance：几何距离或面积误差。

建议统一定义：

\[
|a-b| \leq \epsilon_{abs}
\]

或者：

\[
|a-b| \leq
\max(\epsilon_{abs},\epsilon_{rel}\cdot\max(|a|,|b|))
\]

对于角度和周期变量，应先进行规范化，再比较最小角距离。

不得使用一个全局固定容差解决所有数学问题。

### 3.3 随机数测试

生成式算法必须支持可控随机数来源。

```ts
interface RandomSource {
  next(): number;
  nextInt(min: number, max: number): number;
  fork(namespace: string): RandomSource;
}
```

要求：

- Seed 可记录。
- 相同 Seed 和相同算法版本可复现。
- 子算法随机流具有明确隔离策略。
- 测试失败时输出 Seed。
- 不依赖系统当前时间作为隐式 Seed。

如果算法不承诺跨版本结果一致，则必须声明版本边界。

### 3.4 测试生成器

建立可复用输入生成器：

- 合法输入生成器。
- 边界输入生成器。
- 非法输入生成器。
- 极端复杂度输入生成器。
- 数值退化输入生成器。

Property-based Testing 应使用可缩减的输入生成策略，以便从失败样本中提取最小复现案例。

### 3.5 测试断言

公共断言应覆盖：

- 数值容差。
- 几何相等。
- 向量和矩阵关系。
- 角度周期关系。
- 拓扑合法性。
- 颜色空间相等。
- 时间采样关系。
- 资源和引用完整性。

测试辅助工具不得改变被测领域对象的语义。

---

## 4. Geometry Layer 测试规范

### 4.1 测试目标

验证几何定义、几何计算和几何结果的正确性。

主要对象：

- Point。
- Vector。
- Line。
- Polyline。
- Polygon。
- Rectangle。
- Circle。
- Ellipse。
- Arc。
- Path。
- Compound Path。
- Bounding Box。
- Geometry Transform。

### 4.2 模型测试

验证：

- 必需字段存在。
- 参数类型正确。
- 坐标系声明明确。
- 几何对象身份稳定。
- 几何类型与数据结构一致。
- 不支持的几何形式被明确拒绝。

### 4.3 参数验证测试

必须覆盖：

| 参数 | 合法场景 | 非法或退化场景 |
|---|---|---|
| 坐标 | 有限数值 | NaN、Infinity |
| 半径 | 正数 | 负数、零 |
| 宽高 | 非负或正值，依契约而定 | 非法负值 |
| 角度 | 合法弧度值 | 非有限值 |
| 顶点 | 满足最低数量 | 空数组、重复或退化 |
| Path | 合法指令序列 | 不完整指令 |
| Transform | 可处理矩阵 | 奇异或非有限矩阵 |

零尺寸对象是否允许，应由具体几何类型契约决定，不得由测试框架擅自统一。

### 4.4 几何不变量

**Point**

- 坐标必须满足有限数值约束。
- 坐标变换结果符合矩阵定义。

**Vector**

- 向量加法满足结合律（在容差范围内）。
- 零向量归一化必须具有明确行为。
- 点与向量的语义不能混淆。

**Line**

- 方向向量与端点关系正确。
- 退化线段具有明确结果。

**Polygon**

- 顶点数量符合类型要求。
- 闭合语义明确。
- 面积计算符合顶点顺序约定。
- 自交检测遵循明确策略。
- 退化多边形有确定处理方式。

**Circle**

\[
A=\pi r^2
\]

\[
C=2\pi r
\]

**Rectangle**

\[
A=w\cdot h
\]

必须覆盖正负方向和零尺寸策略。

### 4.5 变换性质测试

对于可逆矩阵：

\[
M^{-1}(M(p))\approx p
\]

连续变换：

\[
(M_2M_1)p=M_2(M_1p)
\]

单位矩阵：

\[
I p=p
\]

测试必须验证：

- 平移。
- 旋转。
- 缩放。
- 斜切。
- 复合变换。
- 父子变换组合。
- 矩阵分解与重建。

### 4.6 Geometry Regression

历史缺陷应覆盖：

- 旋转中心错误。
- 负缩放导致方向错误。
- Bounding Box 计算错误。
- Path 闭合错误。
- 多边形面积符号错误。
- 退化矩阵处理错误。
- 浮点误差累计。

---

## 5. Pattern Layer 测试规范

### 5.1 测试目标

验证几何对象如何形成图案结构。

主要测试对象：

- Repetition。
- Grid Pattern。
- Radial Pattern。
- Symmetry。
- Tessellation。
- Distribution。
- Pattern Generator。
- Pattern Instance。
- Pattern Constraints。

### 5.2 结构测试

验证：

- Pattern ID 唯一性。
- 实例数量符合生成规则。
- 实例索引稳定。
- 实例与源几何引用正确。
- Pattern 参数与实例结构一致。
- 不存在未声明的实例引用。

### 5.3 重复图案测试

对于固定间距的一维重复：

\[
p_i=p_0+i\cdot d
\]

验证：

- 数量。
- 起点。
- 间距。
- 终点。
- 边界裁剪策略。

二维网格：

\[
p_{i,j}=p_0+i\cdot d_x+j\cdot d_y
\]

必须覆盖：

- 行列数。
- 非均匀间距。
- 旋转网格。
- 边界约束。
- 零行列和非法数量。

### 5.4 径向图案测试

对于均匀径向分布：

\[
\theta_i=\theta_0+\frac{2\pi i}{N}
\]

验证：

- 实例数量。
- 角度间距。
- 中心位置。
- 起始角度。
- 旋转方向。
- 环形半径。

当 \(N=0\) 或 \(N=1\) 时必须遵循明确的边界契约。

### 5.5 对称性测试

支持的对称变换必须验证：

- 变换数量。
- 变换矩阵。
- 对称中心或轴。
- 变换组合。
- 对称后实例关系。

对于声明具有旋转对称性的图案：

\[
R(\theta)\cdot P \approx P
\]

比较方式必须依据图案集合语义，而不是简单比较实例数组顺序。

### 5.6 分布算法测试

对于随机分布：

- 固定 Seed 可复现。
- 分布范围符合约束。
- 数量符合要求。
- 非法参数被拒绝。
- 空间最小距离约束有效。
- 边界条件得到正确处理。

统计分布测试应采用明确的统计检验和置信水平，不能用一次随机结果证明分布算法正确。

### 5.7 Pattern Regression

重点覆盖：

- 重复数量偏差。
- 索引错位。
- 径向角度偏移。
- 对称矩阵方向错误。
- 随机 Seed 不稳定。
- 实例边界裁剪错误。

---

## 6. Layout Layer 测试规范

### 6.1 测试目标

验证图案和几何对象在空间中的组织关系。

主要测试对象：

- Grid Layout。
- Radial Layout。
- Flow Layout。
- Constraint Layout。
- Alignment。
- Distribution。
- Spacing。
- Layout Bounds。
- Layout Solver。

### 6.2 空间不变量

必须验证：

- 对象位置符合布局约束。
- 对齐关系正确。
- 间距满足定义。
- 边界约束有效。
- 不允许的重叠能够被识别。
- 布局结果与输入对象身份保持关联。

### 6.3 Grid Layout 测试

覆盖：

- 行列数。
- 单元尺寸。
- 行列间距。
- 对齐方式。
- 不完整末行。
- 容器边界。
- 不同对象尺寸。

验证布局坐标与计算公式一致。

### 6.4 Alignment 测试

至少验证：

- Left。
- Center。
- Right。
- Top。
- Middle。
- Bottom。
- Baseline（适用时）。

对于中心对齐：

\[
center(A)\approx center(B)
\]

对于等间距分布，应验证相邻间距差处于规定容差内。

### 6.5 Constraint Layout 测试

必须覆盖：

- 可满足约束。
- 不可满足约束。
- 冲突约束。
- 优先级约束。
- 多解场景。
- 求解失败。
- 约束收敛。

当求解结果不唯一时，必须明确测试采用的解选择策略。

### 6.6 布局稳定性测试

对输入顺序不应影响结果的布局算法，应执行排列不变性测试。

对于输入顺序本身具有语义的布局算法，必须保留顺序并测试该约束。

### 6.7 Layout Regression

覆盖：

- 对齐偏移。
- 间距累计误差。
- 容器边界越界。
- 约束冲突遗漏。
- 多对象尺寸计算错误。
- 增量更新导致布局漂移。

---

## 7. Motion Layer 测试规范

### 7.1 测试目标

验证时间驱动的属性变化和运动状态计算。

主要测试对象：

- Motion Definition。
- Timeline。
- Keyframe。
- Easing。
- Interpolation。
- Motion State。
- Motion Channel。
- Time Sampling。

### 7.2 时间模型测试

必须区分：

- Absolute Time。
- Relative Time。
- Delta Time。
- Animation Time。
- Simulation Time。

核心算法必须允许显式传入时间。

禁止通过真实 `requestAnimationFrame` 执行时间采样单元测试。

### 7.3 插值测试

线性插值：

\[
v(t)=v_0+(v_1-v_0)u
\]

其中：

\[
u=\frac{t-t_0}{t_1-t_0}
\]

测试必须覆盖：

- 起点。
- 终点。
- 中间点。
- 时间区间外。
- 零时长。
- 反向时间输入。
- 不同插值策略。

### 7.4 Easing 测试

对于每种 Easing Function，验证：

- 输入域。
- 输出域。
- 起点和终点。
- 连续性要求。
- 单调性要求（仅对声明单调的曲线）。
- 数值稳定性。

不能要求所有 Easing 曲线都单调，因为某些弹性和回弹曲线具有超调。

### 7.5 Keyframe 测试

覆盖：

- 时间顺序。
- 重复时间点。
- 空关键帧。
- 单关键帧。
- 多关键帧。
- 缺失属性。
- 关键帧插值模式。
- 关键帧边界策略。

重复时间点必须有明确策略，例如拒绝、合并或按稳定顺序处理。

### 7.6 时间确定性

同一 Motion Definition 和同一时间输入必须产生相同结果：

\[
M(t, D)=M(t, D)
\]

对随机运动，必须显式注入随机数来源和 Seed。

### 7.7 Motion Regression

覆盖：

- 时间边界错误。
- 关键帧排序错误。
- Easing 参数异常。
- Delta Time 累计漂移。
- 时间回退时状态污染。
- 重复时间戳处理错误。

---

## 8. Color Layer 测试规范

### 8.1 测试目标

验证颜色空间转换、调色板生成、色彩插值和颜色分配。

主要对象：

- Color。
- Color Space。
- Palette。
- Color Scale。
- Color Interpolation。
- Color Assignment。
- Color Transform。

### 8.2 颜色空间测试

必须明确区分：

- sRGB。
- Linear sRGB。
- Display P3。
- OKLab。
- OKLCH。

每个转换函数必须声明输入和输出空间。

### 8.3 转换测试

对于支持往返转换的颜色空间：

\[
C_{out}=Convert_{B\rightarrow A}(Convert_{A\rightarrow B}(C))
\]

应在指定数值容差内满足：

\[
C_{out}\approx C
\]

对于超出目标色域的颜色，必须验证指定的色域映射策略。

### 8.4 sRGB 与 Linear sRGB

必须覆盖分段转换函数的边界。

sRGB 解码：

\[
C_{linear}=
\begin{cases}
C_{srgb}/12.92 & C_{srgb}\leq 0.04045\\
((C_{srgb}+0.055)/1.055)^{2.4} & C_{srgb}>0.04045
\end{cases}
\]

测试必须验证：

- 黑色。
- 白色。
- 分段阈值附近。
- 中间值。
- RGB 各通道独立计算。
- 非法通道值。

### 8.5 OKLab / OKLCH 测试

覆盖：

- 笛卡尔与极坐标转换。
- Hue 角度规范化。
- 低饱和度颜色的 Hue 边界。
- 负角度和超过一周的角度。
- 数值误差。
- 色域映射。

低色度颜色的 Hue 可能不稳定，不能对接近中性的颜色强制执行普通 Hue 精确相等断言。

### 8.6 色彩插值测试

必须区分：

- sRGB Interpolation。
- Linear-light Interpolation。
- OKLab Interpolation。
- OKLCH Interpolation。

对于 OKLCH，必须明确 Hue 插值方向和环绕策略。

### 8.7 Palette 测试

覆盖：

- 颜色数量。
- 颜色顺序。
- 调色板约束。
- 色彩范围。
- 明暗层次。
- 色域边界。
- 随机调色板 Seed。

### 8.8 Color Regression

覆盖：

- Gamma 转换错误。
- 颜色空间混用。
- Hue 环绕错误。
- 色域裁剪错误。
- Alpha 通道错误。
- 插值路径不连续。

---

## 9. Material Layer 测试规范

### 9.1 测试目标

验证视觉材质的领域定义和解析行为。

主要对象：

- Fill。
- Stroke。
- Gradient。
- Pattern Fill。
- Opacity。
- Blend Mode。
- Shadow。
- Filter。
- Texture Reference。

### 9.2 模型测试

验证：

- Material ID。
- Material Type。
- 参数类型。
- 默认值。
- 参数约束。
- 资源引用。
- 版本兼容。

### 9.3 Fill 测试

覆盖：

- Solid Fill。
- Linear Gradient。
- Radial Gradient。
- Pattern Fill。
- No Fill。

验证：

- 参数合法性。
- 渐变停止点排序策略。
- 停止点颜色空间。
- 渐变坐标空间。
- 无填充语义。

### 9.4 Stroke 测试

覆盖：

- Width。
- Line Cap。
- Line Join。
- Miter Limit。
- Dash Pattern。
- Stroke Alignment。

验证零宽度、负宽度和异常虚线参数的处理策略。

### 9.5 Blend Mode 测试

领域层应验证 Blend Mode 的标识和参数契约。

如果领域层定义了可执行混合公式，则应对公式进行独立数学测试。

不得在 Material 单元测试中要求实际创建 WebGL 或 WebGPU Pipeline。

### 9.6 Shadow 与 Filter 测试

覆盖：

- Offset。
- Blur。
- Spread。
- Color。
- Opacity。
- Filter Chain。
- 参数范围。
- 组合顺序。

过滤器的执行结果属于后端测试范围，Material 单元测试主要验证声明和解析结果。

### 9.7 Material Regression

覆盖：

- 默认材质值错误。
- Gradient Stop 排序错误。
- Stroke 参数边界错误。
- Blend Mode 标识映射错误。
- Filter 顺序错误。
- 资源引用丢失。

---

## 10. 跨层领域边界测试

### 10.1 测试目标

确保六层之间保持正确的职责分离。

### 10.2 允许的语义依赖

跨层依赖必须遵循 GAQ-02 定义的层级契约。

测试需要验证：

- 上游输入可以被下游消费。
- 下游结果不能反向修改上游定义。
- 层间数据转换具有明确契约。
- 共享对象具有明确所有权。
- 依赖变化能够正确影响结果。

### 10.3 越权修改测试

必须验证：

- Pattern 不直接修改 Geometry Definition。
- Layout 不修改 Geometry 原始定义。
- Motion 不修改静态几何定义。
- Color 不修改几何拓扑。
- Material 不修改 Pattern 和 Layout 结构。

允许生成派生结果，但必须通过明确的输出模型表达。

### 10.4 跨层一致性

同一 Scene 输入经过不同合法执行路径时，领域结果应满足对应语义等价要求。

本篇仅验证领域对象和计算结果，不负责验证 Pipeline 的完整执行调度。

---

## 11. Property-based Testing 策略

### 11.1 适用范围

优先用于具有数学性质或大量参数组合的领域算法。

包括：

- 向量与矩阵。
- 几何变换。
- 图案重复。
- 对称变换。
- 布局约束。
- 时间插值。
- 颜色空间转换。
- 色彩插值。

### 11.2 性质测试定义

每个 Property Test 必须包含：

- 输入生成器。
- 约束条件。
- 预期性质。
- 数值容差。
- 失败缩减策略。
- 最大测试样本数。
- Seed。

### 11.3 性质测试示例

```ts
property("identity transform preserves points", pointGenerator, point => {
  const result = transformPoint(identityMatrix(), point);

  expectPointClose(result, point);
});
```

```ts
property("color conversion round-trip is stable", colorGenerator, color => {
  const result = convertColor(
    convertColor(color, "srgb", "oklab"),
    "oklab",
    "srgb"
  );

  expectColorClose(result, color);
});
```

示例仅表达测试意图，实际断言必须根据颜色空间、色域和数值策略确定。

### 11.4 性质测试边界

Property-based Testing 不能替代：

- 具体业务示例测试。
- 边界条件测试。
- 历史缺陷回归测试。
- 跨模块集成测试。

---

## 12. 测试覆盖策略

### 12.1 覆盖率指标

必须分别观察：

- Statement Coverage。
- Branch Coverage。
- Function Coverage。
- Line Coverage。
- Domain Rule Coverage。
- Invariant Coverage。
- Boundary Case Coverage。

### 12.2 覆盖率目标

建议初始目标：

| 测试对象 | 行覆盖目标 | 分支覆盖目标 |
|---|---:|---:|
| 核心领域算法 | ≥ 90% | ≥ 85% |
| 参数验证 | ≥ 95% | ≥ 90% |
| 数学基础模块 | ≥ 95% | ≥ 90% |
| 普通领域模型 | ≥ 85% | ≥ 80% |
| 辅助工具 | ≥ 80% | ≥ 75% |

这些是工程治理目标，不是正确性的充分证明。

对于无法合理覆盖的环境相关分支，应记录原因和替代验证方式。

### 12.3 领域规则覆盖

每个领域规则必须具有对应测试用例。

建议建立映射：

```text
Domain Rule
    │
    ├── Rule ID
    ├── Source Specification
    ├── Implementation Symbol
    ├── Test Case IDs
    └── Verification Status
```

### 12.4 变更影响测试

领域模型发生变化时，必须识别：

- 直接受影响的测试。
- 上下游层测试。
- 共享数学基础模块测试。
- 历史回归测试。

不得仅执行修改文件所在目录的测试而忽略语义依赖。

---

## 13. 测试报告与缺陷管理

### 13.1 测试报告

每次领域测试必须记录：

- Test Run ID。
- Engine Version。
- Commit ID。
- Domain Layer。
- Fixture Version。
- Random Seed。
- Numeric Precision Policy。
- Test Result。
- Failure Details。

### 13.2 失败信息

失败报告应尽可能包含：

- 输入参数。
- 实际结果。
- 预期结果。
- 数值误差。
- Seed。
- 失败断言。
- 最小复现输入。

### 13.3 缺陷处理

领域缺陷修复必须：

1. 添加失败复现测试。
2. 确认领域契约。
3. 修复实现。
4. 执行相关回归。
5. 检查跨层影响。
6. 更新质量证据。

不得仅修改预期值来消除失败。

---

## 14. 验收标准

### 14.1 测试基础设施

- [ ] DMT-001：建立统一 Domain Test Harness。
- [ ] DMT-002：建立数值容差策略。
- [ ] DMT-003：建立固定 Seed 的随机数测试机制。
- [ ] DMT-004：建立领域输入生成器。
- [ ] DMT-005：建立领域公共断言库。

### 14.2 Geometry

- [ ] DMT-006：基础几何对象具有模型测试。
- [ ] DMT-007：几何参数具有边界测试。
- [ ] DMT-008：核心几何算法具有数学性质测试。
- [ ] DMT-009：Transform 具有往返和组合测试。
- [ ] DMT-010：退化几何具有明确测试。

### 14.3 Pattern

- [ ] DMT-011：重复图案具有结构测试。
- [ ] DMT-012：径向图案具有角度分布测试。
- [ ] DMT-013：对称变换具有性质测试。
- [ ] DMT-014：随机分布支持 Seed 复现。
- [ ] DMT-015：实例索引和引用关系正确。

### 14.4 Layout

- [ ] DMT-016：Grid Layout 具有坐标和间距测试。
- [ ] DMT-017：Alignment 具有空间不变量测试。
- [ ] DMT-018：Constraint Layout 具有冲突测试。
- [ ] DMT-019：布局边界具有越界测试。
- [ ] DMT-020：增量计算具有稳定性测试。

### 14.5 Motion

- [ ] DMT-021：时间采样不依赖真实动画帧率。
- [ ] DMT-022：插值函数具有边界测试。
- [ ] DMT-023：Easing 函数具有性质测试。
- [ ] DMT-024：Keyframe 具有顺序和重复时间测试。
- [ ] DMT-025：相同时间输入具有确定性测试。

### 14.6 Color 与 Material

- [ ] DMT-026：颜色空间转换具有往返测试。
- [ ] DMT-027：sRGB 分段转换具有阈值测试。
- [ ] DMT-028：OKLab/OKLCH 具有角度和色域边界测试。
- [ ] DMT-029：Material 参数具有模型和验证测试。
- [ ] DMT-030：Gradient、Stroke、Filter 具有专项测试。

### 14.7 跨层与治理

- [ ] DMT-031：六层具有独立测试边界。
- [ ] DMT-032：跨层数据具有契约测试。
- [ ] DMT-033：禁止越权修改的规则具有测试。
- [ ] DMT-034：核心领域规则具有测试追踪。
- [ ] DMT-035：历史领域缺陷具有回归用例。

---

## 15. 分阶段实施计划

### Phase 1：测试基础设施

- 建立 Domain Test Harness。
- 建立数值断言。
- 建立随机数控制。
- 建立 Fixture 和 Generator。

### Phase 2：数学基础与 Geometry

- 优先覆盖向量、矩阵和几何基础。
- 建立 Geometry 不变量。
- 建立 Property-based Tests。
- 建立退化输入测试。

### Phase 3：Pattern、Layout 与 Motion

- 建立图案结构测试。
- 建立空间布局测试。
- 建立时间采样测试。
- 建立随机算法复现机制。

### Phase 4：Color 与 Material

- 建立颜色空间转换测试。
- 建立插值和调色板测试。
- 建立 Material 参数契约。
- 建立色彩和材质回归用例。

### Phase 5：跨层验证与持续治理

- 建立跨层边界测试。
- 建立领域规则追踪。
- 将核心领域测试接入 CI。
- 建立领域测试质量报告。

---

## 16. 禁止事项

1. 禁止仅通过截图判断领域模型正确性。
2. 禁止将 Renderer 依赖引入领域单元测试。
3. 禁止所有浮点运算都使用严格相等。
4. 禁止使用未固定 Seed 的随机算法测试。
5. 禁止将真实动画帧率作为 Motion 单元测试时间来源。
6. 禁止将所有 Easing 曲线都假设为单调。
7. 禁止忽略颜色空间和色域差异。
8. 禁止使用单一全局数值容差处理所有数学问题。
9. 禁止只追求代码覆盖率而不验证领域不变量。
10. 禁止跨层测试通过修改上游领域对象来构造结果。
11. 禁止将 Property-based Testing 视为所有测试的替代品。
12. 禁止通过修改预期结果掩盖真实领域缺陷。
13. 禁止在缺少契约依据时为边界情况擅自定义行为。
14. 禁止将 Proposed 规范标记为已通过实现验证。

---

## 17. 架构决策记录（ADR）

### ADR-DMT-001：六层领域独立测试

**决策：** Geometry、Pattern、Layout、Motion、Color、Material 必须分别具有独立测试套件。

### ADR-DMT-002：领域不变量优先

**决策：** 领域测试以不变量和数学性质为核心，而不是仅测试函数是否返回预期值。

### ADR-DMT-003：统一数值容差体系

**决策：** 使用绝对、相对、角度和几何容差策略，避免浮点比较不一致。

### ADR-DMT-004：随机算法必须可复现

**决策：** 所有可控随机算法测试必须记录 Seed，并支持失败复现。

### ADR-DMT-005：Property-based Testing

**决策：** 对数学和生成算法使用性质测试，但保留示例、边界和回归测试。

### ADR-DMT-006：领域测试不依赖 Renderer

**决策：** 领域正确性必须独立于具体渲染后端验证。

### ADR-DMT-007：跨层边界必须可验证

**决策：** 六层之间的数据契约和禁止越权修改的规则必须具有测试覆盖。

### ADR-DMT-008：覆盖率不是质量结论

**决策：** 覆盖率必须与领域规则、不变量和缺陷回归证据联合使用。

---

## 18. 冻结建议

建议将本规范确立为六层领域模型的统一单元测试基线。

建议冻结：

1. 六层领域模型分别维护独立测试套件。
2. 核心领域算法必须具有数学不变量测试。
3. 数值测试必须采用明确容差策略。
4. 随机算法测试必须支持 Seed 复现。
5. Motion 测试必须使用显式时间输入。
6. Color 测试必须明确颜色空间和色域。
7. Material 测试不得依赖真实 GPU 后端。
8. Property-based Testing 与传统测试共同构成领域验证体系。
9. 领域测试必须覆盖跨层职责边界。
10. 测试覆盖率不能替代领域正确性证据。

**当前状态：V1.0 / Proposed。**

本规范定义测试要求和验收标准，不代表六层领域测试已经实际实现或执行。

---

## 19. GAQ-09 系列进度

| 编号 | 规范名称 | 状态 |
|---|---|---|
| GAQ-09-01 | 测试体系总体架构与质量策略规范 | 已生成 |
| GAQ-09-02 | 核心领域模型与语义层单元测试规范 | 本篇完成 |
| GAQ-09-03 | Semantic Pipeline 契约与集成测试规范 | 待生成 |
| GAQ-09-04 | Scene Model、Snapshot 与事务测试规范 | 待生成 |
| GAQ-09-05 | Render Graph 与 Renderer 一致性测试规范 | 待生成 |
| GAQ-09-06 | Worker、并发与异步任务测试规范 | 待生成 |
| GAQ-09-07 | 视觉回归、图像比较与确定性测试规范 | 待生成 |
| GAQ-09-08 | 性能基准、压力测试与稳定性验证规范 | 待生成 |
| GAQ-09-09 | 浏览器、设备与跨环境兼容性测试规范 | 待生成 |
| GAQ-09-10 | 测试数据、质量门禁与 CI 自动化规范 | 待生成 |

**GAQ-09 共 10 篇，已生成 2 篇，剩余 8 篇。**

下一篇：GAQ-09-03《Semantic Pipeline 契约与集成测试规范》。