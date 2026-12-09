# E-1 Module Inventory（M0-01 / T0-09）

- 日期：2026-12-09
- 采集器（可复现）：`evidence/tools/scan-dependencies.mjs`
- 派生数据：`evidence/E-1/derived/module-inventory.json`
- 统计口径（**必须写明，否则数字不可比**）：
  - 只统计 `src/` 下 **非测试** `.ts`（排除 `*.test.ts` / `*.spec.ts`）
  - `行数` = 换行符数量，等价 `wc -l`
  - `导出符号名` = 各文件 `export const|function|class|interface|type|enum|default` 与
    `export {…} from` 名称集合，**按文件求和**（同一目录内跨文件同名不去重）
- 实测总量：**106 个生产 `.ts` / 16,408 行**（17 个目录 104 个文件 16,142 行 + 根文件 2 个 266 行）
- 交叉验证（GAQ-12-03 §6 证据互证）：根节点导出名 **378** vs C-1 快照测得的
  `src/index.ts` 声明导出 **376** —— 差 2 即 `src/auto.ts` 的 `autoInit` + `AutoInitResult`
  （已由 `evidence/E-3/derived/public-api.json` 的 `./auto` 条目逐项确认），**吻合**
- 测试侧：9 个 `*.test.ts` / 2,296 行；`src/` 全部 `.ts` = 115 文件 / 18,704 行

## 目录清单

| 目录                                 | 文件 | 行数  | 导出符号名 | 职责                                                                                      | 跨目录出边                                        | 被引用文件数 | 接入运行时       | 对应 GAQ 规范                                 |
| ------------------------------------ | ---- | ----- | ---------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------ | ---------------- | --------------------------------------------- |
| `core`                               | 8    | 1,130 | 52         | Runtime 主干、生命周期、配置默认值、数学/seed 原语                                        | geometry, preset, renderer, scene                 | 21           | ✅ 是            | GAQ-01-01 / 01-03 / 01-04 / 01-06             |
| `geometry`                           | 12   | 2,408 | 115        | 曲线/图案几何生成、采样、专业曲线族                                                       | core                                              | **25**       | ✅ 是            | GAQ-02-01                                     |
| `renderer`                           | 22   | 3,151 | 171        | Canvas2D / WebGL / WebGPU / Offscreen / Compositing / Postprocess / Selector / Capability | geometry, material                                | 4            | ⚠️ 仅 `canvas2d` | GAQ-04-01～04-11                              |
| `scene`                              | 1    | 784   | 52         | 数学曲线 → Scene 构建器（单文件）                                                         | core, geometry                                    | 1            | ✅ 是            | GAQ-03-01 / 03-02                             |
| `preset`                             | 8    | 1,449 | 120        | 60 个内置 preset、registry、Schema、校验、能力协商                                        | composition, geometry, material, motion, renderer | 7            | ✅ 是            | GAQ-07-01 / 07-02                             |
| `material`                           | 7    | 734   | 82         | 材质/调色板/渐变解析与求解器                                                              | core, geometry                                    | 7            | ⚠️ 仅 `resolver` | GAQ-02-06                                     |
| `field`                              | 7    | 1,465 | 79         | 场/图案语义模型（向量场、噪声）                                                           | core, geometry                                    | 4            | ❌ 否            | GAQ-02-02（Pattern/Field 归属待 ADR-IMP-009） |
| `composition`                        | 6    | 1,185 | 84         | 布局与构图语义模型                                                                        | core, field, geometry                             | 2            | ❌ 否            | GAQ-02-03（归属待 ADR-IMP-009）               |
| `motion`                             | 4    | 580   | 38         | 时间驱动运动语义模型                                                                      | field, geometry                                   | 2            | ❌ 否            | GAQ-02-04                                     |
| `adapter`                            | 5    | 434   | 31         | React / Vue / Web Component / auto 入口适配                                               | core, css                                         | 2            | ⚠️ 仅 `auto`     | GAQ-08-01～08-10                              |
| `css`                                | 3    | 228   | 18         | CSS 样式解析与响应式断点解析                                                              | core                                              | 2            | ❌ 否            | **无对应规范条目**（见下）                    |
| `worker`                             | 5    | 619   | 48         | Worker 协议、Manager、序列化                                                              | —（无跨目录出边）                                 | 1            | ❌ 否            | GAQ-05-01～05-08                              |
| `performance`                        | 6    | 516   | 36         | 档位检测、自适应降级、FPS 监控                                                            | —                                                 | 2            | ❌ 否            | GAQ-06-01～06-06                              |
| `tools`                              | 3    | 266   | 20         | preset 校验器等开发期 CLI 工具                                                            | performance, preset                               | 1            | ❌ 否            | GAQ-09-10 / GAQ-12-03                         |
| `plugin`                             | 4    | 216   | 26         | Plugin / Extension Registry                                                               | geometry, preset                                  | 1            | ❌ 否            | GAQ-07-03～07-06                              |
| `marketplace`                        | 1    | 176   | 8          | `createMockMarketplaceAPI`（mock 分发 API）                                               | preset                                            | **1**        | ❌ 否            | GAQ-07-07                                     |
| `benchmarks`                         | 2    | 801   | 20         | 性能 harness（含 D 阶段真实渲染路径采集器）                                               | core, renderer                                    | 0            | n/a（测试专用）  | GAQ-06-02 / GAQ-09-08                         |
| `.`（`src/index.ts`、`src/auto.ts`） | 2    | 266   | 378        | 公共入口与 `./auto` 子路径                                                                | 15 个目录                                         | 0            | ✅ 是            | GAQ-10-05 / GAQ-10-10                         |

## 「仅导出、无运行时调用点」清单（计划 E-1 必标注项）

计划点名 11 项，实测**全部成立**，并补充 2 项：

- 目录级：`worker/`、`performance/`、`plugin/`、`css/`、`marketplace/`、`tools/`、
  `field/`、`composition/`、`motion/`
- 文件级（`renderer/` 内）：`compositing.ts`、`postprocess.ts`、`offscreen.ts`、
  `selector.ts`、`capabilities.ts`（`core/runtime.ts:133` 只 `new Canvas2DRenderer()`）
- **补充**：`material/` 只有 `resolver` 被 `renderer/canvas2d.ts:21` 使用，其余 6 个文件未接入；
  `adapter/` 只有 `auto` 可达（B-2 修复后），`react` / `vue` / `web-component` 未验证（M6-16）

> 该清单是 R-03 风险的定量依据：**约 60% 的公开导出符号属「仅导出、无运行时调用点」**。

## 与计划记录的两处偏差（一手数据为准）

| 计划表述                                                  | 实测                                                             | 处置                   |
| --------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------- |
| 「20 个 `src/` 目录」                                     | **17 个目录 + 根文件节点**（`ls -d src/*/ \| wc -l` = 17）       | 以实测为准，本表即交付 |
| 「16,699 行 / 109 文件」（README 规模声明，F-3 需实测值） | **16,408 行 / 106 文件**（生产）；18,704 行 / 115 文件（含测试） | 交 F-3 校正 README     |

## barrel 引用实况（GAP-026 校正，M0 不删除）

`src/` 下目录级 `index.ts` 共 **22 个**（不含 `src/index.ts` 根入口）。逐条取证（解析
`from '...'` → 目录/文件命中，脚本见「附：barrel 取证命令」）：

| barrel                                                                                                                                            | 生产引用者                                                                  | 结论                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| `core` / `renderer` / `field` / `motion` / `material` / `composition` / `css` / `performance` / `plugin` / `worker` / `tools` / `adapter`（顶层） | **0**                                                                       | 真·零引用 barrel（12 个）                |
| `geometry/index.ts`                                                                                                                               | `src/index.ts:32`                                                           | **非零引用** —— 其导出面直接进入公共 API |
| `preset/index.ts`                                                                                                                                 | 0 个生产引用者；唯一引用是 M0 新增的 `src/preset/preset-baseline.test.ts:2` | M0 之前为零引用                          |
| `marketplace/index.ts`                                                                                                                            | `src/index.ts:247`                                                          | 公共 API 经 barrel 暴露                  |
| `adapter/{react,vue,auto,web-component}/index.ts`                                                                                                 | 各 2～3（`src/index.ts:191-198`、`src/auto.ts:14`）                         | 公共 API 经 barrel 暴露                  |
| `tools/{perf-panel,preset-validator}/index.ts`                                                                                                    | 各 2（`src/index.ts:241-243`、`src/tools/index.ts`）                        | 公共 API 经 barrel 暴露                  |

**计划 E-1 表述被部分证伪**：计划点名「8 个零引用 barrel」=
`core`/`preset`/`renderer`/`field`/`motion`/`material`/`composition`/`geometry`。
实测其中 **6 个确为零引用**，但：

1. `geometry/index.ts` 被公共入口 `src/index.ts:32` 引用 → 它的导出面**不是死代码**，
   其漂移会直接影响公开 API（M1 删除前必须先做 E-3 对照）；
2. `preset/index.ts` 生产零引用，但 M0 的 C-3 基线测试引用了它 → 现在起它有了引用者。

**根入口的接入方式是混合的**：`src/index.ts` 有 **100 条具体文件路径** re-export +
**16 条 barrel** re-export（`geometry` / `marketplace` / 4 个 adapter / 2 个 tools）。
→ 公共 API 的 62% 依赖具体路径、38% 依赖 barrel，两者导出面互不校验 ——
这正是 `core/index.ts` 与 `preset/index.ts` 能各自导出同名不同义 `PresetConfig`（GAP-025）而长期不报错的结构性原因。

→ 维持 **GAP-026**，但把范围从「8 个」校正为「**12 个真·零引用 barrel + 10 个经 barrel 暴露的公共入口**」；
M0 只登记不删（计划 E-1 明令，避免污染文件数基线）。

## `css/` 无对应规范条目（新发现）

109 份规范中没有任何一条描述「CSS 样式解析 / 响应式断点」职责：
series 02 无 CSS 层，series 08 讲的是框架 Adapter，series 01-04 讲 Runtime 配置。
→ `css/` 属**未被规范覆盖的实现自由区**，登记 **GAP-051**（Medium，M1 随 ADR-IMP-009 归类）。

## 附：barrel 取证命令（可复现）

```bash
node -e '
const fs=require("fs"),path=require("path");
function walk(d,o=[]){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);
  if(e.isDirectory())walk(f,o);else if(f.endsWith(".ts")&&!/\.(test|spec)$/.test(f))o.push(f)}return o}
const all=walk("src");
const barrels=all.filter(f=>path.basename(f)==="index.ts"&&path.dirname(f)!=="src").sort();
const cache=new Map(all.map(f=>[f,fs.readFileSync(f,"utf8")]));
for(const b of barrels){const dirAbs=path.resolve(path.dirname(b));const imp=[];
  for(const f of all){if(f===b)continue;const t=cache.get(f);
    const re=/(?:from|import)\s+["'"'"'](\.[^"'"'"']*)["'"'"']/g;
    for(let m=re.exec(t);m;m=re.exec(t)){const abs=path.resolve(path.dirname(f),m[1]);
      if(abs===dirAbs||abs===path.resolve(b)||path.join(abs,"index.ts")===path.resolve(b)||abs+".ts"===path.resolve(b)){
        imp.push(f+":"+t.slice(0,m.index).split("\n").length);break}}}
  console.log(b+" importers="+imp.length+(imp.length?" ["+imp.join(" ")+"]":""))}'
```

口径说明：命中判定覆盖 `from './<dir>'`（目录 → `index.ts`）与 `from './<dir>/index'` 两种写法；
测试文件不计入引用者，但会被列出以便区分「M0 前零引用」。
