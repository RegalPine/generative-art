# E-6 / F-1 取证报告：Migration Backlog + M0 禁止优化清单

- 基线 commit（起点）：`c913c36`（F-2）
- 交付文件：`docs/registers/migration-backlog.md`（**323 行**）
- 生成器：`docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py`
- 校验器：`docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs`
- 计划条款：E-6（`:348-351`）、F-1（`:357-359`）、依赖链（`:555`：`E-4 → F-6 → E-6 → G-2`）

## 1. 为什么用生成器而不是手写

Backlog 的唯一数据源是 `architecture-gaps.md` 的 54 条 Gap。手写会立刻产生两份事实，
而「每条 Gap 至少映射到 1 个 WP」是**可机检的不变式**——只有从同一份源解析才能保证其成立。
因此本文件与 F-2 的 `gen-spec-index.py` 同属「可重跑的派生产物」：
登记册变动后重跑生成器，`git diff` 即为漂移信号。

## 2. 解析口径（三条，均为踩坑后的定版）

| 口径       | 定版                                                   | 踩坑过程                                                                                 |
| ---------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 字段行识别 | 只取以 `- ` 开头的行（与 `tally-gaps.mjs:125` 同口径） | F-6 期间 GAP-054 因字段落在软换行续行被判「缺字段」                                      |
| 主归属阶段 | `workPackageIds` 串中**首次出现**的 `M<n>`             | 初版取 `min(stages)`，把 `GAP-014`（`M4-01…（前置 M2-09）`）误分到 M2，导致 M4 显示 0 条 |
| 小节边界   | 解析前用 `^#{2,3} ` 截断 body                          | 未截断时最后一条 `GAP-054` 会把 §3 自检块里的 13 个 GAP 引用当成自身依赖                 |

验收条件取 `解除条件：`，缺失时退化取 `§8.3 达成度：`（5 条 M0 已 `resolved` 项用后者），
GAP-021 的 `解除条件（M0 口径）：` 亦可识别——**不要求改写登记册**。

## 3. 生成结果（脚本自检输出，非手写）

```
✓ 写出 docs/registers/migration-backlog.md（323 行）
  GAP 条目=54  分阶段=M0:14 M1:22 M2:4 M3:3 M4:1 M5:4 M6:2 M7:2 M8:2
  合计阶段=54  验收条件形态=解除条件:49 §8.3 达成度:5
  ✓ 54/54 均有 workPackageIds；GAP-001～010 均有 WP + 验收条件
```

表完整性复核（防止生成器把表格写成「表头 + 游离段落」）：

```
拆散表格位置: 无
表块数= 16  各表行数= [12, 17, 6, 8, 3, 16, 24, 6, 5, 3, 6, 4, 4, 4, 10, 8]
GAP 数据行总数= 54
```

`16 + 24 + 6 + 5 + 3 + 6 + 4 + 4 + 4 = 54`（九个阶段表的数据行，去表头/分隔行后与分阶段计数一致）。

## 4. F-1 清单：15 项逐条映射

计划 `:358` 用顿号连接的原文逐项计数为 **15**（先前草稿误记为 16，已按原文重数修正）。
每项均给出：依赖的架构前置（来自计划 `:359`）、关联 GAP（**标题已回登记册核实**）、
最早解禁阶段、M0 实测状态。解禁阶段与 GAP 编号均非新造，逐条取自登记册的 `workPackageIds` 与标题列。

## 5. 校验器输出

```
$ node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs
F-1 清单行数=15（期望 15）
被禁实现关键词命中：生产路径=0 测量/快照=0
引用的 GAP id 悬空数=0

RESULT: PASS
```

首轮该脚本曾报 `F-1 清单行数=0 → FAIL`：根因是 `prettier --write` 把
`| 1 |` 填充为 `|  1 |`，而校验器正则写成 `^\| \d+ \|`（硬编码单空格）。
改为 `^\|\s*\d+\s*\|` 后通过。**教训与 F-6 同源：匹配必须按文件实际内容，而非记忆中的排版。**

### 5.1 两套关键词口径（避免「0 命中」被误读）

| 口径       | 定义                                                                                                                                                                                    | 结果                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A 实现特征 | `new Float32Array`、`new Path2D`、`structuredClone(`、`createImageBitmap(`、`dirtyRect`、`batchDraw`/`drawInstanced`/`instancing`/`instanceCount`、`new OffscreenCanvas(`、`glowSprite` | **全 0**（`git diff -U0 5b35032..HEAD -- src` 的新增行） |
| B 宽松字样 | 裸关键词 `shadowBlur` / `OffscreenCanvas`                                                                                                                                               | `shadowBlur` 7、`OffscreenCanvas` 2                      |

口径 B 的 9 处命中经逐条核对，全部属于**测量既有行为**或**导出面快照**，不是新优化：
`src/benchmarks/fixtures.ts`（ctx 属性清单 + 压力场景文案）、
`src/benchmarks/render-path.baseline.test.ts`（`expect(sets.has('shadowBlur'))` 只读断言）、
`src/benchmarks/render-path.bench.ts`（D-3 最坏值构造与计数）、
`src/public-api.snapshot.test.ts`（`isOffscreenCanvasAvailable` —— 该符号在
`5b35032:src/renderer/offscreen.ts:167` 已存在且 M0 未改动，`git grep` 复核）。

结论：**F-1 的核心断言「M0 未实施任何被禁优化」成立**，且判定过程可复跑。

## 6. 基线对比四项（与 A-3～A-6 及 c913c36 一致）

| 项                                          | 基线（A-3～A-6）             | 本批实测                                      | 变化   |
| ------------------------------------------- | ---------------------------- | --------------------------------------------- | ------ |
| `npm run typecheck`                         | exit 0                       | exit 0                                        | 无     |
| `npm run typecheck:test`                    | exit 0                       | exit 0                                        | 无     |
| `npm run lint`（= `eslint src/ --ext .ts`） | 0 error / 14 warning         | 0 error / 14 warning                          | 无     |
| `npm run test`                              | 9 files / 127 passed         | 9 files / 127 passed                          | 无     |
| 产物                                        | A-6 为 12 个，B-2 后为 14 个 | 未重建（本批 0 改动 `src` 与 `package.json`） | 不适用 |

登记册与 ADR 自检：`tally-gaps ✓`、`tally-risks ✓`、`tally-debt ✓`、`tally-adrs PASS 16/16`。

本批为**纯文档新增**（1 个 register + 2 个 evidence 脚本），零 `src` 改动，零运行时行为变更。

## 7. 已知限制与 G-2 待复核项

1. **范围偏差**：计划 E-6 写「GAP-001～037」，实际登记册已到 **GAP-054** → Backlog 覆盖 001～054。
2. **阶段偏差**：计划要求按 M1～M8 归类，实测 **14 条主归属为 M0**（M0 期间已修复或已排入
   M0 计划项）→ 增设 §3.0 并写明「已修复 ≠ 已关闭」（§8.3 的 ⑤⑥ 留 G-2）。
3. **规模列无工时依据**：只给相对量级 S/M/L，推导规则公开在 Backlog §2.1。
4. **依赖列是提取而非声明**：`ArchitectureGap` 17 字段无 `dependsOn`，故由正文提及提取，
   可能含「本条导致的 GAP」而非「本条前置」，M1 规划时需人工定向。
5. ⚠ **工具链覆盖缺口（新发现，G-1 前必须处置）**：`npm run lint` 的作用域是
   `eslint src/ --ext .ts`，**不含** `docs/baseline/**/evidence/**/*.mjs`。若改用 `npx eslint .`
   全仓 lint，会因 `.eslintrc.json` 的 `parserOptions.project`（指向 `tsconfig.json`，其
   `include` 不含这些脚本）对**全部 9 个 evidence 脚本**报 `Parsing error`——其中 8 个是既有脚本，
   1 个是本批新增。故 G-1 的 CI **必须调用 `npm run lint`**；若希望 CI 覆盖证据脚本，
   需为 `docs/**/*.mjs` 追加 ESLint `overrides`（`parserOptions.project: null` +
   `sourceType: "module"`），该项归 G-1 实施，不在本批擅自改配置。
