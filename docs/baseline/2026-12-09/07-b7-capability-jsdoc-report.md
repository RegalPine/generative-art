# B-7 / T0-07：Runtime 能力声明校正（纯 JSDoc）

- **执行时间**：2026-12-09
- **证据等级**：**E3**（产物哈希 + 注释剥离比对实测）
- **文件**：`src/core/types.ts`（唯一改动文件）
- **性质**：纯注释，零逻辑、零签名变更

## 1. 目的

`core/types.ts` 的公开类型声明与实际运行时行为不一致，违反 GAQ-00-01 §3.5
Explicit Capability。M0 不修行为（属破坏性变更范围，见计划 Rejected Alternatives），
改为**如实声明现状 + 标注生效阶段**。

## 2. 逐项改动与代码证据

| 类型成员                       | 声明                                         | 实测实现（一手证据）                                                                                      | 新增声明                                                                             |
| ------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GenerativeArtConfig.renderer` | 4 值联合                                     | `runtime.ts:133` 固定 `renderer = new Canvas2DRenderer()`                                                 | 「当前实现忽略此字段」+ GAP-005 + **M3 生效** + `@experimental`                      |
| `GenerativeArt.update()`       | 「Update semantic configuration at runtime」 | `runtime.ts:149-151` 仅 `currentSemantic = normalizeSemanticConfig({...})`，不重建                        | 「当前实现不触发场景重建」+ GAP-001 + **M1 生效**                                    |
| `GenerativeArt.setPreset()`    | 「Switch preset」                            | `runtime.ts:152` `setPreset(_id: string): void {` —— **空函数体**                                         | 「当前实现为 no-op」+ GAP-006 + **M1（M1-13）实现** + 迁移建议（`destroy()` 后重建） |
| `Scene` / `SceneLayer`         | 无稳定性标注                                 | `SceneLayer` 的 `geometries`/`drawCommands`/`material` 全为 `unknown[]`                                   | `@experimental — unstable / 将在 M2 替换`，写明 GAP-003 / GAP-031 与 §5.1 违规       |
| `core.PresetConfig`            | 「(simplified)」                             | 与 `preset/types.ts` 同名类型结构不兼容（索引签名 vs `overrides` 具名字段）；未被 `src/index.ts` 公开导出 | 写明不兼容性（GAP-025）、暴露路径、`PresetReference` 别名、归 **M1-01**              |

`Scene`/`SceneLayer`/`PresetConfig` 的标注同时落实计划 **R-03 缓解步骤 ②**
（「M0 只加 `@experimental`/`@internal` JSDoc，零运行时影响、零导出删除」）
与 **E-3 API 稳定性分级表**要求（把三者标为 `unstable / to-be-replaced-in-M2`），
成本为零且为 M2 的破坏性变更建立前置豁免。

> **行内 GAP 编号校正（E-4 期间发现并已修）**：本表初版（commit `8682c49`）曾把三处
> 编号写成 `GAP-004` / `GAP-006` / `GAP-005`，与权威定义（`docs/IMPLEMENTATION_PLAN.md`
> §2.4）不符——`GAP-004` = 「不存在 Render Graph」（M2）、`GAP-005` = 「Renderer 后端
> 硬编码，`renderer` 配置声明未实现」（M3）、`GAP-006` = 「`setPreset()` 空实现」（M1）。
> `src/core/types.ts:77/126/134` 的 JSDoc 与本表已同步改为 **GAP-005 / GAP-001 / GAP-006**
> （`update()` 归 GAP-001「六层语义与 Runtime 未贯通，语义参数不生效」）。
> 教训：跨文档引用稳定 ID 必须回查登记表，不能按「相邻编号」推断。

## 3. **修正计划的一处事实错误**

计划 B-7 的验证标准写作：

> typecheck / lint / test / build 产物与 A-3～A-6 基线**逐字节一致**（**注释不进产物**）

**「注释不进产物」这一前提经实测证伪。**

证据：`grep -n -B2 'renderer?:' dist/index.d.ts` 显示

```
52-    seed?: number;
53-    /** Renderer preference: 'auto' | 'canvas2d' | 'webgl' | 'webgpu' */
54:    renderer?: 'auto' | 'canvas2d' | 'webgl' | 'webgpu';
```

→ **tsup 的 dts 产物保留源文件 JSDoc**（`rollup-plugin-dts` 行为）。因此任何 JSDoc 改动都会使 `dist/index.d.ts` / `index.d.cts` 的字节内容变化。

**结论**：`.d.ts` 是公共 API 面的一部分，**文档文本即 API 面**。这条对 M1/M8 的
API 变更治理有直接影响 —— 「只改注释」不等于「只改文档」，它是一次 d.ts 发布变更。

## 4. 替代验证判据（采用）

原「逐字节一致」判据不成立，改用可精确表达「零行为变更」语义的两条判据：

| 判据                                                                                                                                                                                   | 结果                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **运行时产物逐字节一致**：`dist/index.js`、`dist/index.cjs`、`dist/auto.js`、`dist/auto.cjs`、`dist/auto.d.ts`、`dist/auto.d.cts` 与 B-7 前快照（`07-build-SHA256-before-b7.txt`）比对 | **6/6 全部 IDENTICAL** ✅                            |
| **类型结构一致**：`dist/index.d.ts` 剥离 `/* */` 与 `//` 注释（含字符串字面量状态机保护）并归一空白后，与 B-7 前副本比对                                                               | **逐字符一致，61,145 == 61,145 字符** ✅             |
| `npm run typecheck`                                                                                                                                                                    | exit 0，**0 错误**（与基线一致）                     |
| `npm run lint`                                                                                                                                                                         | exit 0，**0 error / 6 warning**（与 B-5 后基线一致） |
| `npx vitest run`                                                                                                                                                                       | exit 0，**5 files / 98 tests passed**（与基线一致）  |
| `npm run build`                                                                                                                                                                        | exit 0                                               |

唯一预期内的差异是 `dist/index.d.ts` / `index.d.cts` 的**注释文本增加**，
以及内嵌 `sourcesContent` 的 `.map` 变化 —— 二者均非类型或行为差异。

## 5. 回退

单提交 revert。注释不进入运行时产物，回退不影响任何行为。

## 6. 后续（非本任务）

GAP-001 / GAP-005 / GAP-006 的状态更新（`identified + deferred-to-M1/M3` + 解除条件）
在 **E-4 Gap Register**（`docs/registers/architecture-gaps.md`）中统一登记。
