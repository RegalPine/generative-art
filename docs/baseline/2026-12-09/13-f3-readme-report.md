# F-3 取证报告：README 事实校正（M0-10 / T0-14）

- 起点 commit：`f3cfee2`（E-6 / F-1）
- 交付文件：`README.md`（156 → **213 行**）
- 关联缺口：GAP-017（本次置 `resolved`）、GAP-018（LICENSE，待 B-3）、GAP-035（API_REFERENCE，待 F-4）
- 关联约束：ADR-IMP-015 **C3**（「只能记录实测值 + 标注未决，不得凭空选择 8 或 60 作为承诺」）、
  ADR-IMP-009 **C5 / §11 步骤 3**、ADR-IMP-023 **MR2 / §11 步骤 4**

## 1. 为什么不对 README 跑 prettier

`npx prettier --check README.md` 在本批之前即为 **warn**（README 从未被格式化，且
`npm run format:check` 的作用域只有 `src/**/*.ts`）。若在事实校正的同时跑 `--write`，
会把无关表格整体重排，混入本批 diff —— 与 F-2 期间 `docs/writing-block.md` 的教训同类。
故本批全部为**外科式替换**，diff 只含事实性内容。

## 2. 计划 8 项 + 第 9 项的逐条处置（每项一手证据）

| #   | 计划要求的修正                      | 改前                                                     | 实测证据                                                                                                                                                                                                                                       | 改后                                                                                                    |
| --- | ----------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | 8 Preset → 8 具名导出 + 60 已注册   | 「**8 个内置 Preset**: flow / …」                        | `src/preset/built-in.ts:890` 的 `BUILT_IN_PRESETS` **元素数 60**（脚本按 `= [` 到 `;` 逐项计数）；`src/index.ts:161-166` 具名导出恰为 8 个                                                                                                     | 特性列表拆成两句；代码块改为 `BUILT_IN_PRESETS.length // → 60` + `slice(0,8).map`                       |
| 2   | 三渲染器自动选择 → 仅 Canvas2D 接入 | 「三种渲染器…自动选择 + Fallback 链」                    | `src/core/runtime.ts:133` = `renderer = new Canvas2DRenderer()`，全文件无 `createRenderer` / 选择器调用                                                                                                                                        | 明确「WebGL / WebGPU / Selector 已实现但尚未接入（M3）」并给出行锚                                      |
| 3   | 性能自适应 → 固定 tier 0            | 「4 级档位…自动设备检测 + FPS 监控 + 动态降级」          | `src/core/runtime.ts:121` = `quality: { tier: 0 as const, … }`                                                                                                                                                                                 | 特性行改为「已实现但尚未接入」；`性能系统` 小节加 ⚠ 说明 API 可独立使用但 Runtime 不调用                |
| 4   | Worker 未接入执行链                 | 「Field / Motion 计算可卸载到 Web Worker」               | `src/worker/`（`protocol.ts` / `manager.ts` / `field.ts` / `motion.ts`）存在，但 `src/core`、`src/renderer` 内无 `WorkerManager` 引用；全仓唯一 `new Worker(` 在 `src/renderer/offscreen.ts:150`                                               | 改为「协议与 Manager 已实现，未接入执行链（M4；`Scene` 含闭包不可 `structuredClone`，GAP-030）」        |
| 5   | 插件 Registry 未接入                | 「自定义 Geometry / Field / Motion / Material / Preset」 | `src/plugin/registry.ts:17/:33` 写入 `geometryGenerators`，唯一读取者是 `:98` 的 `getGeometryGenerator`；`grep -rn 'getGeometryGenerator' src` **排除 registry 自身后为 0 命中**                                                               | 保留可用 API 示例（已核实签名存在），追加 ⚠：注册的生成器不参与场景构建（M6，GAP-019）                  |
| 6   | Auto Init 双入口导出                | 「框架适配: React / Vue / Web Component / Auto Init」    | `src/index.ts:195` = `export { autoInit } from './adapter/auto'`；`./auto` 侧见 `08-b2-c2-auto-entry-report.md`                                                                                                                                | 写明「根入口与 `./auto` 均已导出（M0 修复，此前 `src/auto.ts` 为空模块）；DOM 初始化行为待 M6-16 验证」 |
| 7   | 六层描述暂不改 + 加指引             | 原第 1 条特性行                                          | ADR-IMP-009 `:5` Status = **Accepted**（G-2 需复核）；`:124` 明示「不一致持续到 M8」                                                                                                                                                           | 保留原文，追加引用块指向 `docs/adr/ADR-IMP-009.md` + GAP-008 + M8 统一改写                              |
| 8   | 规模表用实测值                      | 106+ / 13,000+ / 250+ / 98 / ESM ~188 KB                 | `find src -name '*.ts' ! -name '*.test.ts'` = **106 文件 / 16,408 行**；测试 **9 文件 / 2,296 行**；`npm run test` = **127**；E-3 = **376 导出**；`npm run build` 后 `stat`/`gzip`：ESM 282,665/56,280｜CJS 288,784/57,035｜DTS 104,022/24,759 | 全部换成实测值 + 取证文件指引 + 标注原声明不符（GAP-017）                                               |
| 9   | `docs/API_REFERENCE.md` 坏链        | `[docs/API_REFERENCE.md](./docs/API_REFERENCE.md)`       | README 相对链接存在性扫描：`MISS docs/API_REFERENCE.md`、`MISS LICENSE`                                                                                                                                                                        | **本批不改**，由 F-4 按 GAP-035 决议 A（恢复文件 + 历史快照声明头）处置                                 |

附带：badge `gzip-~100KB` → `~55KB`（实测 ESM gzip 56,280 B）；架构树的 `renderer/`、
`preset/` 注释同步为「Canvas2D 已接入 / 60 Built-in（8 具名导出）」。

## 3. 超出计划 8 项清单的补充修正（同类虚报，如实登记）

计划的清单是**最小集**而非穷举。核查中发现三处与 item 1～5 同类的过度承诺，一并修正：

1. **语义参数小节**：表格呈现 8 个参数却无任何生效说明，而 `runtime.ts:149-151` 的
   `update()` 只做 `normalizeSemanticConfig` → 追加 ⚠ 指向 **GAP-001**（Critical/P0）。
2. **CSS 变量集成小节**：`parseCSSVariables` 的唯一调用者是 `src/adapter/auto/index.ts:17`，
   即 `createGenerativeArt()` 路径根本不读 `--ga-*` → 追加 ⚠（含 GAP-051 的 `src/css/` 无规范条目）。
3. **确定性生成条目**：追加「60 个 preset 中 9 个真正读取 `seed`」，与 **GAP-040** 一致。
4. **新增 `## 已知限制（M0 基线）` 章节**（13 行表，逐行给 GAP 编号）——这是
   **GAP-017 解除条件的明文要求**（「且新增「已知限制」章节」），不是自由发挥。

### 3.1 首版遗漏、随后补齐的三项（计划 :381 明列）

计划 F-3 对「已知限制」章节点名要求三项：`setPreset()`/`update()` 当前不生效、
`renderer` 配置当前被忽略、`PresetSchema` 未被运行时消费。首版提交 `f850c6b` 只覆盖了
`update()`，**漏掉 `renderer` 配置项、`setPreset()`、`PresetSchema` 三项**，本补充提交已加入。
补测证据：

| 项                      | 一手证据（本批实测）                                                                                                                                                             | 缺口    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `renderer` 配置被忽略   | `src/core/types.ts:82` 声明四个取值；`grep -n '\.renderer' src/core/runtime.ts` **0 命中**（Runtime 从不读取）                                                                   | GAP-005 |
| `setPreset()` 空实现    | `src/core/runtime.ts:152-153`：`setPreset(_id)` 仅做 lifecycle 判断后返回                                                                                                        | GAP-006 |
| `PresetSchema` 未被消费 | `runtime.ts:178` `const preset = getPreset(presetId)` → 仅在 `:179` 判空；`awk NR>=185 && NR<=260 && /preset\./` **0 命中**，实际由 `:185` 的 `switch (presetId)` 调手写 builder | GAP-007 |

## 4. 执行中发现并纠正的一处既有错误

`architecture-gaps.md` GAP-017 的 `actualElements` 原写「README 声明 **109 文件 / 16,699 行** /
8 preset / 98 测试」。核对 README 原文后确认：README 实际写的是 `106+` / `13,000+`；
**109 / 16,699 是计划 F-3 第 8 项自带的前提数字**（且 109 恰与 `docs/` 规范文件数相同，易混淆）。
已在该小节内改写为 README 真实原声明，并保留一句 ⚠ 说明误记来源，不做静默覆盖。

## 5. 基线对比四项（本批零 `src` 改动）

| 项                       | 基线                 | 本批实测             | 变化 |
| ------------------------ | -------------------- | -------------------- | ---- |
| `npm run typecheck`      | exit 0               | exit 0               | 无   |
| `npm run typecheck:test` | exit 0               | exit 0               | 无   |
| `npm run lint`           | 0 error / 14 warning | 0 error / 14 warning | 无   |
| `npm run test`           | 9 files / 127 passed | 9 files / 127 passed | 无   |

登记册与校验器：`tally-gaps ✓`（状态分布同步为 `resolved 7｜planned 2`）、`tally-adrs PASS 16/16`、
`check-forbidden PASS`、Backlog 重跑后分阶段计数不变（`M0:14 M1:22 M2:4 M3:3 M4:1 M5:4 M6:2 M7:2 M8:2`）。

`npm run build` 已重跑一次用于产物实测；结果与 `f3cfee2` 前的 `dist` 字节一致
（`dist/index.js` 282,665 B、`dist` 文件数 14、共享 chunk 仍为 `auto-T10vRhP0.d.*` → GAP-042 依然成立）。
`dist/` 不入版本库，故不影响 git 状态。

## 6. 联动更新

- `architecture-gaps.md`：GAP-017 → `resolved`（含 §8.3 达成度行，⑤⑥ 留 B-3 / G-2）+ §1 索引行 + 分布计数
- `docs/adr/ADR-IMP-009.md` §11 步骤 3 → **M0 已完成（F-3）**
- `docs/registers/migration-backlog.md` 重跑生成（GAP-017 规模列变为「—（M0 已闭环）」）

## 7. 遗留（不属 F-3）

| 项                                                        | 归属                               | 说明                                        |
| --------------------------------------------------------- | ---------------------------------- | ------------------------------------------- |
| `./docs/API_REFERENCE.md` 坏链                            | F-4                                | GAP-035 决议 A                              |
| `./LICENSE` 坏链（文件不存在，`package.json` 却声明 MIT） | B-3 提交2                          | GAP-018；需用户提供版权主体，禁止我代为拟定 |
| CHANGELOG 补 M0 修复条目                                  | B-3 提交2 / ADR-IMP-022 §11 步骤 4 | 与 version 决策同批                         |
| README 六层段落的最终改写                                 | M8                                 | ADR-IMP-009 §124 明示                       |
