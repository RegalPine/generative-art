# Changelog

All notable changes to `@regalpine/generative-art` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **版本口径声明**（2026-12-10，M0 / B-3 提交2；闭合 GAP-018、GAP-038）
>
> 本包**从未发布到 npm registry**：`npm view @regalpine/generative-art versions` 返回 `E404`
> （取证 `docs/baseline/2026-12-09/00-npm-publish-status.md` §2）。因此本文下方的 `[2.0.0]` 与
> `[1.0.0]` 两节记录的是**设计里程碑声明，不是发布历史** —— 其中列出的能力（WebGPU、Worker、
> 后期处理、Marketplace 等）在 M0 期间**没有浏览器侧运行证据**，能力现状一律以
> `docs/registers/capability-matrix.md` 的判定为准。首个真实版本号取 `0.1.0`，与 `package.json`
> 一致。历史节原文保留不删，是为了不销毁既有开发记录；但任何人不得据此判断发布序列或成熟度。

---

## [Unreleased] — 外观参数接线批次（线条颜色 / 粗细首次可控；尚未发布）

> 起因是一句用户提问：「线条颜色 线条粗细不能控制吗」—— 答：**此前无任何入口**
> （`color/stage.ts` 硬编码 `hsl(210, 70%, …)`、`material/stage.ts` 硬编码 `lineWidth: 1.2`，
> 而三后端的 `DrawCommand.style` 完全认这两个字段）。用户经 AskUserQuestion 选定
> **「全链路接线（推荐）」**：stage 支持注入配置、`GenerativeArtConfig` 新增 `appearance`、
> `update()` 生效、`MaterialConfig` 补 `lineWidth`，**默认值不变以保像素一致性**，同步滚动公共 API 快照。
> 决策与偏离记录见 **ADR-IMP-025**（M0 之后首个续号 ADR）。
> ⚠ 第一批把已批准优先级链的中间级 `preset.material` 记为**刻意未接**并请求复核；用户随后批准
> 「现在就全量接入」，该偏离已在本节闭合 —— **代价是默认渲染不再逐字节不变**（见下 Changed 与
> Other 段），`tests/visual/golden/` 的三张基线图因此陈旧、待获批环境滚动。

### Added

- **`src/domain/appearance.ts`（新契约，零依赖叶子层）**：`AppearanceParameters`
  （`color` / `colorSecondary` / `lineWidth` / `blendMode`，全 readonly 可选）、
  `DEFAULT_APPEARANCE = Object.freeze({})`、`normalizeAppearance`（trim 去空、`lineWidth` 限定
  [0.1, 512]、非有限值**丢弃**而非夹紧）、`sameAppearance`。契约核心是
  「**每个字段都是 override，不是 default**」——`{}` 必须等价于「没传」，否则默认渲染会被钉死。
- **五个生效入口首次贯通**：① `createGenerativeArt({ appearance })`；② `art.update({ appearance })`
  （逐字段与已提交值合并，缺省字段保持既有覆盖）；③ `art.resetAppearance()`（`update()` 会合并，
  「省略」在它里面无法表达「撤销」，故单列一个方法）；④ CSS 变量 `--ga-color` /
  `--ga-color-secondary` / `--ga-line-width`；⑤ 声明式 `data-ga-color` / `data-ga-color-secondary` /
  `data-ga-line-width`（autoInit，次序与意图量一致：`data-*` > CSS 变量）。
  `--ga-blend-mode` **刻意不存在**：CSS 侧无法校验联合成员，合成只保留程序侧旋钮。
- **pipeline 路径注入**：`createColorStage(appearance)` / `createMaterialStage(appearance)` 在**构造期**
  接收覆盖，并把 `lineWidth` / `blendMode` 写进 `buildInput` 返回值 → 进入 `inputHash` 与 StageResult
  缓存语义；`createFlowPipeline(appearance)` 只递给 color / material 两层，结构层永不见外观。
  缺省常量 `1.2` / `'screen'` 原样保留。
- **legacy 路径 shim（`src/scene/appearance-override.ts`）**：其余 59 个 preset 无 stage 可注入，
  覆盖改在唯一咽喉 `RenderScene` 上施加，规则**刻意收窄**：`lineWidth` 仅作用 `'curve'` / `'line'`
  （`filled-curve` 的同名字段是带宽、`points` 的是半径），`color` 跟随 `colorEnd` / `glowColor`，
  无覆盖时**返回同一实例**（默认路径零分配、零差异）。
- **6 个向后兼容导出**：`normalizeAppearance`、`DEFAULT_APPEARANCE`、`AppearanceParameters`、
  `AppearanceConfig`、`isParseableCSSColor`、`APPEARANCE_VARIABLES`。E-3 重跑实测
  **ADDED 恰为此 6 个、REMOVED 为空集**；type-only 口径 **175 → 177**，`total 592 → 598`，
  `src/public-api.snapshot.test.ts` 两张 inline snapshot 已滚动。
- **新增测试文件**：`src/scene/appearance-override.test.ts`、`src/core/runtime-appearance.test.ts`、
  `src/css/parser.test.ts`；并在 `src/pipeline/stages.test.ts` 断言「带 appearance 的 stage 输入
  ≠ 不带的输入」、在 `src/domain/domain.test.ts` / `src/core/core.test.ts` 覆盖归一化与配置面。
  （依 ADR-IMP-024 §10 MR3「先补测试再改冻结文件」的前提执行。）
- **`MaterialConfig.lineWidth`** 声明补齐（`src/material/types.ts:33`）：该层此前只能把线宽埋在
  builder 常量里。**注意**：第二批起它已有消费者（经 `resolveAppearance` 投影），但 60/60 内置 preset
  无一声明它，故默认路径的线宽仍由 builder 常量决定（见 Changed）。
- **`src/preset/material-appearance.ts`（第二批，内部模块，不导出）**：`presetMaterialToAppearance` +
  `resolveAppearance` —— 三级优先级链的中间级。投影范围**刻意收窄**为
  `material.color.value → color`、`material.color.secondary → colorSecondary`、
  `material.lineWidth → lineWidth`、`material.blendMode → blendMode`；`opacity` / `gradient` / `glow` /
  `blur` / `grain` / `noise` / `depth` **不投影**（appearance 契约没有这些字段，凭空发明会静默加宽公共
  契约）。合并规则不对称：`lineWidth` / `blendMode` 逐字段合并；颜色对**成对**裁决 —— 用户给了 `color`
  则整对归用户（丢弃 preset 的 `secondary`，与外来 base 配出没人要的渐变更糟），只给 `colorSecondary`
  则保留 preset 的 base（没有 base 的端点不是颜色）。preset 数据与用户输入走同一个 `normalizeAppearance`。
  新增 `src/preset/material-appearance.test.ts`（10 例）+ `src/core/runtime-appearance.test.ts` 补 3 例。

### Changed

- **`BlendMode` 声明位迁移**：`src/material/types.ts` → `src/domain/appearance.ts`，原位置改
  `export type { BlendMode }` re-export。动因是 `core/types.ts` 需要该联合收窄
  `AppearanceConfig.blendMode`，而 `material` 已依赖 `core`，反向 import 会闭合
  `core ↔ material` 目录级环（E-2 图定义见 `docs/baseline/2026-12-09/dependency-graph.md:8-9`）。
  效果：`BlendMode` 仍可从 `material` 导入，**公共导出集逐字节不变**，且实测零新增目录级边。
  手法与 ADR-IMP-012「契约所有者目录 vs 文件位置」同构。
- **`CSS_VARIABLES` 取值 8 → 11 项**（导出名与类型不变）：意图量与外观量分表，因为颜色是不透明
  token、线宽是无界像素值，共表会把 `#f00` 变成 `NaN`、把 `3` 变成 `1`。为避免宿主沿用
  「统一 clamp01」的旧假设，同批拆出 `APPEARANCE_VARIABLES` 供控制面板使用。
- **`interpolateOKLab` 由 `parseHexColor` 改走 `parseCSSColor`**，`parseCSSColor` 自身补
  `hsl()` / `rgba()`（逗号与空格两种语法）支持。hex 输入路径逐字节不变（`#` 前缀仍走 `parseHexColor`）。
  配套新增 `isParseableCSSColor` 作为**混合前的网关**：浏览器能画但引擎不能混的颜色
  （`orange`、`lab()`…）此前被静默当成黑色参与 OKLab 混合。
- **`buildScene()` 参数收窄**为 `Pick<GenerativeArtConfig, 'preset'>`（内部函数，非公共面）：
  其余字段都在别处解析（semantic 走 builder 自身常量、appearance 走 `rebuild()` 末端覆盖），
  只声明真实依赖以避免归一化后的 `appearance` 形状在此不可赋值。
- **`preset.material` 中间级：先记偏离、后经批准接入**。第一批把它登记为对已批准方案的**单点偏离**
  （实测 `src/preset/built-in.ts` 的 **60/60** preset 都声明 `material: { color, opacity, blendMode }`，
  一旦生效即覆盖 color 层派生色、**默认渲染全量改变**，与「默认值零行为变更」前提互斥），并请求复核；
  用户随后批准「现在就全量接入」，第二批由 `src/preset/material-appearance.ts` 的 `resolveAppearance`
  在 `runtime.ts` 的 `rebuild()` 里**单点解析**，pipeline 与 legacy 两条路径同源喂入。
  **行为后果（全部如实登记）**：
  ① 默认渲染**不再逐字节不变** —— 60 个 preset 的默认色由各自 builder 调色板变为声明的单色
  （flow `#4488cc`、aurora `#44cc88`），flow 的 `blendMode` 由 stage 默认 `'screen'` 变为声明的
  `'normal'`（浏览器侧实测 `composite='source-over'`）；
  ② legacy 路径的渐变被**抹平为单色** —— 60/60 preset 无一声明 `color.secondary`，而
  `appearance-override.ts:56` 的 `colorEnd = colorSecondary ?? color` 会把 builder 的另一端点一并改成
  base 色（实测 aurora `gradientStops=[]`），视觉丰富度下降是**事实**；
  ③ `tests/visual/golden/canvas2d/dpr1/` 的三张基线图（flow / mesh / waves）**已陈旧**，本批
  **只登记不重生成**（`golden/index.json` 要求覆盖需审批，且禁止用 `--update-snapshots` 掩盖回归），
  滚动须在获批环境单独做；
  ④ `material.opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth` 仍只声明未消费
  → **GAP-007** 维持 `identified`，口径与 `docs/API_REFERENCE.md`「Appearance Controls」节一致。

### Fixed

- **`createCSSObserver` 此前对所有变量都静默失效**：`hasChanged` 用 CSS 变量名（`--ga-density`）
  去索引以配置字段名（`density`）为键的对象，两侧恒为 `undefined` → 恒判「未变化」。
  改为按 `Object.values(map)` 比对并追加 appearance 一轮。即「改 `--ga-*` 没反应」不是配置问题，
  是这个缺陷。
- **治理采集器的 Windows 缺陷（b1）**：`scan-public-api.mjs` / `scan-dependencies.mjs` /
  `scan-spec-index.mjs` 三处 —— `new URL(...).pathname` 在本机得到 `/F:/…` 而非可解析路径、
  `path.relative` 产出反斜杠导致键不匹配、Python `open()` 未指定 encoding 落 cp936。
  一手实测后果：**未改动的** `scan-spec-index.mjs` 在 Windows 上把 111 行全部判为过期，
  同一文件在 ubuntu 上 0 行。根因（缺 `.gitattributes` + `core.autocrlf=true`）登记为 **TD-021**。
- **storybook 热更新页的日志把关键信息冲掉**：`button()` 包装器在 `run()` 之后无条件写
  `${label} → ok`，而 `run()` 内部刚写完 `update → appearance={…}` —— 于是「实际提交了哪组外观」
  这行最有取证价值的内容被覆盖，浏览器侧只能靠像素反推。改为 `run()` 可返回一句更具体的日志。
- **同页 density 首点是空操作**：`DENSITY_STEPS` 从 `0` 起步时第一下落在 `0.5`
  === `DEFAULT_SEMANTIC.density`，被 `update()` 的 `sameSemantic` 短路（GAP-002）判为无变化直接
  return，画面不动却被记成 ok。两个计数器改从 `-1` 起步，第一击即序列首格。
- **本批 `pickAppearance()` 的 3 处 readonly 赋值**（`storybook/stories/_art.ts`）：
  `AppearanceConfig` 的字段是 `readonly`（契约不可变），往空对象上直接写字段是 **TS2540**。
  之所以到取证阶段才被发现：`storybook/tsconfig.json` 不在任何 CI 门禁里，stories 又由 vite
  的 esbuild 转译（不做类型检查）。改为沿用 `normalizeAppearance` 的
  `{ -readonly [K in keyof AppearanceConfig]: AppearanceConfig[K] }` 同型写法
  （`src/domain/appearance.ts:93`），**运行时逐字节等价**（重跑 `appearanceProbe` 数值不变），
  修后 `npx tsc -p tsconfig.json --noEmit`（storybook 目录）**EXIT=0**。
- **本批引入并即时修掉的 9 个测试侧类型错误**：`buildInput(ctx)` → `buildInput(ctx, {})`
  （`domain/stage.ts:80` 要求两个必填参数），4 处 `GenerativeArt` mock 补 `resetAppearance`
  （`AdapterEngine = GenerativeArt`，`adapter/contract.ts:85`）。修完经 A/B 比对确认
  `typecheck:test` 报错集合与 HEAD **逐条相同**（各 24 条，新增 0 / 消除 0）。

### Other

- **质量门禁实测**：`npm run typecheck` **EXIT=0**、`npm run lint` **EXIT=0（0 error / 13 既有 warning）**、
  `npm run build` **EXIT=0**、`npm test` = **80 文件 / 1264 测试**，失败**全部是墙钟超时**：
  两次全量分别 **2 例**（`src/worker/pool.test.ts`、`src/adapter/ssr.test.ts:114`）与 **1 例**（只剩 pool）
  ⇒ ssr 属间歇。定性判据（可复用）：`npx vitest run --reporter=basic --testTimeout=30000`
  同一份代码 **80 文件全绿**；而 `vitest.config.ts` 根本**没配** `testTimeout`，所有用例都吃
  vitest 默认的 5000ms，ssr 那条独跑就要 **4948ms**（余量 52ms）。已连根因一起登记进 **TD-008**。
  pool 一实例沿用既有归因：同一台机器交替各跑 3 轮「HEAD 工作树 vs 本批工作树」
  实证：HEAD = 4028 / 4065 / **5265(TIMEOUT)** ms，本批 = 4038 / **5246(TIMEOUT)** / **5252(TIMEOUT)** ms，
  通过态两侧一致（≈4.03 s）⇒ **既有 flaky，与本批无关**。
- **格式化只碰本批文件**（依 RSK-IMP-017 的教训，未跑全仓 `npm run format`）：对 28 个触碰文件跑
  `prettier --write`，并逐行核对 prettier 想改的行**全部**落在新增代码上。全仓文件数口径
  （本批不合规 **250** vs HEAD **273**）会被 Windows CRLF 淹没而失真，因此另做一版
  **LF 归一后统计 prettier 需要改动的行数**的精确口径（同一把尺同时量 HEAD 与工作树）：
  新建 / 大改的 markdown 全部收敛到 **0 差异行**（`ADR-IMP-025.md`、证据目录 `README.md`、
  `docs/adr/INDEX.md` 15 → 0、`storybook/README.md` 6 → 0、`technical-debt.md` 回到 0 = HEAD 0），
  `CHANGELOG.md` 停在 **50 = HEAD 50**（本批新增行零贡献），`architecture-gaps.md` **59 < HEAD 60**，
  `capability-matrix.md` 69 = HEAD 69、`API_REFERENCE.md` 71 = HEAD 71
  —— 存量表格的不合规不随本批重写，以免格式 diff 淹没 review。
  判据是「**working ≤ HEAD**」而不是「绝对 0」；这把尺已收进仓库，退出码可直接当门禁：
  `python docs/baseline/2026-12-09/evidence/tools/check-md-prettier-drift.py <文件…>`（实测 **EXIT=0**）。
  对照事实：HEAD 的 `ADR-IMP-021～024.md` 同口径差异行均为 **0**，说明仓库约定里 **markdown 也归
  prettier 管**，新建文档不能豁免。
- **两个测量坑（都是本批自己写的尺子带出来的）**：
  ① 用 `subprocess(text=True)` 把 CRLF 内容喂给 `prettier --stdin-filepath`，会被 Python 再翻一次
  换行（`\r\n` → `\r\r\n`），`CHANGELOG.md` 一度被读成 107 乃至 956 条差异（bytes 管道后真值 50）。
  ② 尺子初版**按行号逐行比对**，而 prettier 会增删行（markdown 列表前后补空行），行数一变整段错位——
  `docs/API_REFERENCE.md` 被读成 HEAD 455 / working 520，改成 difflib opcodes 口径后真值 **71 / 88**。
  错位噪声把「本批让文件更不合规」这件事掩盖了 4 倍，修好尺子才暴露出 3 处真实违规。
  收敛办法不是整文件 `--write`（那会顺带重排存量 68 行），而是
  `apply-prettier-to-added-lines.py` —— **只采纳落在本批改动区间内的 prettier 结果**；
  表格类则靠压缩新增单元格文案（prettier 按显示宽度补白，CJK 计 2 列，
  新行不超过该列原宽就不触发整列重排）。下钻工具一并入库：
  `explain-md-prettier-drift.py`（哪几段）、`explain-md-table-width.py`（哪一列被谁顶宽）。
  **换尺子之后要回头重测已经写进文档的每个数字** —— 本批这条教训兑现了两次。
- **一次实际违反与回滚**：收尾时对 `CHANGELOG.md` 跑了 `prettier --write`，把该文件 HEAD 侧本就
  存在的 **50 行不合规**一并重排，混进 diff。量化后逐行还原（对齐关系：`git show HEAD:` 原文与其
  prettier 输出行数相同 ⇒ 按行号可一一对应），最终 `git diff --numstat -- CHANGELOG.md` = **`154 0`**
  —— 154 行本批新增、**零删除**。教训：markdown 的 `--write` 不是无害操作，动手前先量 HEAD 基线，
  动手后必须复测 diff 的行数构成（详见 `ADR-IMP-025.md` §13 RSK-IMP-017）。
- **派生证据链字节级幂等**：重跑 ci.yml 的 freshness 链后，`docs/baseline` + `docs/registers` +
  `docs/specs` 的 sha256 清单零漂移（不止 `git diff --numstat` 相同；比对时忽略 EOL，否则 TD-021 的
  CRLF 会让清单永远「漂移」），9 个治理门禁
  （`check-exports-artifacts` / `check-tracker` / `tally-gaps` / `tally-debt` / `tally-risks` /
  `tally-capability` / `tally-adrs` / `check-forbidden` / G-2 `check-record-consistency`）**全部 EXIT=0**。
  这条链原先只能手抄 15 条命令，漏跑就得到假绿 —— 已收进
  `python docs/baseline/2026-12-09/evidence/tools/run-gates.py`（失败返回非 0，可当本地门禁）。
  该入口在本批修掉一个**自身误判**：改了被扫描的文档（如 `docs/API_REFERENCE.md`）之后首轮必然重写
  派生 JSON，旧逻辑把这报成 `NOT IDEMPOTENT`；现按**两轮**定性 —— 第二轮归零记 `SETTLED`，
  连续两轮都漂移才算真不幂等。另加一条**仅本地**的门禁（本批触碰的 md 的 prettier 合规度
  working ≤ HEAD），输出单独分节标注「不在 ci.yml」，防止把本地全绿读成 CI 全绿。
- **登记册同步**：GAP-001 追加「五个入口首次贯通」进度、GAP-007 追加 `preset.material` 未接证据、
  GAP-051 行数口径 230 → **321**（E-1 实测 `src/css/` 3 文件）、GAP-053 用 `git show HEAD:` 证明
  「376 / `@deprecated` 0」在本批之前就已失真（HEAD 实为 total 592）；技术债新增 **TD-021**
  （EOL 漂移）+ TD-008 新实例（20 条 → **21 条**）；risks.md 的 RSK→TD 反向映射补 `014↔TD-021`
  并声明该映射自始不完整。
- **浏览器侧实测已完成**（依 ADR-IMP-014 / RSK-IMP-020，不用 determinism 或单测冒充视觉证据）：
  playwright-cli 0.1.7 + storybook dev 11.0.3 实测三条入口与热更新按钮，全部改变画面且方向正确 ——
  线宽 0.6/2/4/10 的墨迹像素 `101675 / 141437 / 185302 / 284777` 单调递增、
  `resetAppearance()` 后指纹与初始默认逐字段相同（`ink=120544` / `mean=[62,142,218]`）、
  legacy 路径（aurora）覆盖生效、非 hex 的 `rgb(255,0,0)` 平均色实测就是 `[255,0,0]`；
  声明式入口走**绝对**断言且同格回显「因」：继承 `--ga-color` 的格 mean `255,100,32`，
  带 `data-ga-color` 的格 mean `255,102,51`（63% 网格采样命中），同页只写 `data-ga-density`
  的格 mean `48,138,222` 保持 preset 默认蓝。按钮路径连采两帧的噪声地板为 0，且用入库脚本
  重跑后 `ink` / `mean` 逐字段一致，故该路径数字可作回归参照；`appearanceProbe` 的 `shotPair`
  则**同命令连跑五次**核对 —— 6 对结论与方向五次一致，但带动画格的基线侧聚合值随采集相位漂移，
  且第 4、5 次又摆回第 1 次的值（实测某对基线 mean `73,191,118` → `58,188,95` → `73,191,118`），
  所以引用的 `shotPair` 数字标注为单次采样、只作同次内成对比较。
  证据留存 `docs/baseline/2026-12-09/evidence/M1-appearance/`（12 PNG + 4 JSON + README），三条路径
  都收进了可重跑入口：`storybook/scripts/verify-render.mjs` 的 `appearanceProbe` /
  `declarativeProbe`，以及同目录入库的 `collect-runtime.js` + `collect-runtime.py`。
  ⚠ 顺带登记一处处置失当：`controls-evidence.json` / `declarative-evidence.json` 的一次性采集脚本
  未入库即被清理，其「主色覆盖 99.6% 像素」一类数字（用的是较松的颜色阈值，且 JSON 没记阈值）
  已不可复现，只作为当时那次采集的快照保留；本批起以 45 阈值的新口径为准。
  另记两个坑：Storybook 11 不认 `!23` 转义（`%23` 才有效）、`run-code` 的 VM 里没有
  `require`/`process`。`typecheck:test` job 仍为 observe-only（`ci.yml:113-125`，C-4 裁定），非阻塞。
- **第二批（`preset.material` 中间级接入）实测**：
  ① 全量 `npx vitest run --reporter=basic --testTimeout=30000` = **81 文件 / 1277 测试全绿**
  （较第一批 +1 文件 / +13 测试）；`npm run typecheck` **EXIT=0**、`npm run lint` **EXIT=0
  （0 error / 13 既有 warning）**、`npm run build` **EXIT=0**。
  ⚠ 收尾首轮全量曾 **1 例失败**：`perf.bench.test.ts > parseVersion + compareVersions: 5000 ops < 20ms`
  （实测 **22.90ms**）—— 该轮我**并行**执行了 `playwright-cli close` 与 `stop-dev.py`（终止 4 个进程），
  属自造干扰；单跑该文件 **30/30 通过**、无并行操作的全量重跑 **81/1277 全绿**。该断言是绝对墙钟阈值
  而非行为断言，是否登记为新技术债条目待 G-2 复核。
  ② E-2 与 HEAD 逐项比对：边 **88 → 89**，**ADDED 恰为 `preset → domain`、REMOVED 为空集**，
  `twoNodeCycles` / `threeNodeCycles` 与 HEAD **完全一致**（零新增环）；E-3 **零新增导出**
  （新模块不进 `src/index.ts`，两张 inline snapshot 无需再滚动）。
  ③ 治理链 `python docs/baseline/2026-12-09/evidence/tools/run-gates.py` 复跑：派生链 `SETTLED`
  （首轮 2 处陈旧、第二轮归零）、9 个治理门禁全 **EXIT=0**。
  ④ 浏览器侧（playwright-cli）新增「`preset.material` 落笔样式」段：包住 `stroke` / `fill` /
  两个渐变工厂读**实际落笔参数** —— 平均色只能说明「变了」，说不出「变成的就是声明的那个值」。
  实测 flow 默认 `strokeStyle='#4488cc'` / `composite='source-over'`、aurora 默认
  `fillStyle='#44cc88'` / `composite='screen'`，加用户主色后分别为 `#ff6b35`：声明值与实测值
  **逐字符相同**，且六对 `shotPair` 仍全部「改变」（中间级没有吃掉用户覆盖）。证据
  `docs/baseline/2026-12-09/evidence/M1-preset-material/`；`M1-appearance/` 的**默认侧**数字已在其
  README 顶部标注过期（覆盖侧仍有效）。
  ⑤ `src/extension/m6.conformance.test.ts` 的行号锚点因 `runtime.ts` 新增解析行由 **228 → 235**，
  被守语句逐字节未变（锚点与注释已同步为 `207 → 228 → 235`）。

---

## [Unreleased] — M8 产品化准备批次（单包 + 子路径导出；尚未发布）

> M7 出口门禁（7 项断言）全绿后启动。用户决策：**沿用单包 + 子路径导出，不迁 Monorepo**；
> M8-08 版本决策 / M8-09 registry 发布 / M8-10 架构冻结 **排除**（只有用户能推进）。
> 全程守 root `devDependencies` 冻结、`dependencies`/`peerDependencies` 必须 `undefined`、
> 175 type-only 快照 + 两张 inline snapshot 不滚动、byte-for-byte M1 AST 等价、`quality` 阻塞 job 一字不改。

### Fixed

- **文档一致性补齐批次（仅 docs/，零代码/导出改动）**：① `capability-matrix.md` §4 手写口径对齐脚本
  实测（`Missing 16→14`、`Partial 27→29`、`56→54 项 / 55.4%→53.5%`），并在 `tally-capability.mjs` 新增
  「反向核对 §4」校验项（照 `tally-gaps.mjs` 校验项 7 写法）纳入 `ci.yml` 阻塞门禁，杜绝再漂移；
  ② 修复 `scan-spec-index.mjs` status 采集器覆盖缺陷——20 份「缺状态」经核为正文已写 `Proposed`、
  仅标签形态不被识别（KNOWN-ISSUES KI-03 重定性为采集器缺陷），带编号 `未标注 20→0`；③ KI-02 的 12 个
  `writing-block` 属性区 `规范名称` 同值对齐 H1（`titleMismatch 12→0`）；④ GAP-051/TD-016/README 的
  `css/` 行数去硬编码（改「以 E-1 派生为准，现 230」）；⑤ KI-05/06 待修订标记落 `docs/adr/INDEX.md §4`、
  risks/technical-debt/ADR 的 `90/20` 旧口径同步为 `109/0` 并加校正括注。规范批准（`Proposed→Accepted`）、
  `(76)/(77)` 删除、`src/css/` 归属仍为人工/M8 阻塞项（见 `docs/specs/KNOWN-ISSUES.md` §5）。

- **M8-03 / GAP-043（P0）**：发布的 `dist/index.d.ts` 不再引用 `@webgpu/types` 全局 ——
  `requestWebGPUDevice`（`src/renderer/webgpu/pipeline.ts`）与公共类型 `WebGPUBlendParams`
  （`src/renderer/webgpu/material.ts`）改用**不导出的**结构性类型收敛（字面量联合 + `as unknown as`，
  运行时擦除）。新增 `examples/consumer/` 最小消费者工程，`"types": []` + `"skipLibCheck": false`
  下 `tsc --noEmit` **EXIT=0**（GAP-043 一手 E4 证据）。零导出变更（`src/index.ts` 零 diff）、
  dist JS 逐字节相同、`check-exports-artifacts` PASS。registry 纯净 `npm i` 复核待发布 → GAP-043 记 `in-progress`。

### Changed

- **M8-01 / ADR-IMP-017**：`docs/adr/ADR-IMP-017.md` Status `Proposed → Accepted`（裁定单包 + 子路径，
  不迁 Monorepo）；核实 `package.json:36-39` `sideEffects` 隐患 —— esbuild 严格摇树下 61 内置 preset
  存活（`src/preset/registry.ts` 顶层循环 + 导出的 `listPresets`/`presetRegistry` 在入口图活跃），
  判非活动缺陷、不改 `package.json`（维持 ADR-IMP-023 §V4 的 2 条目）。

### Other

- **M8-07 / CI/CD 产品化准备 job（非阻塞）**：`.github/workflows/ci.yml` 末尾追加 observe-only
  `productization-prep` job（`npm ci` → `npm run build` → consumer `tsc` → `npm pack --dry-run` 清单 →
  `npm audit --omit=dev` → 上传证据），严格 `continue-on-error: true`，与 M7-11 `browser-tests`/`compat-matrix`
  同构。阻塞门禁 `quality` job（`:34-110`）**零 hunk**、`permissions: contents: read` 未放宽、缓存分层复用
  `setup-node cache:npm`。GAP-022 保持 `deferred`（远端首绿需用户推送授权）。GAQ-10-08 / M8-AC-006。
- **M8-04 / 公共 API 与兼容性治理**：`docs/API_REFERENCE.md` 新增「Public API & Compatibility Governance」
  节 —— SemVer 变更→快照影响对照表、弃用四步流程（标记→过渡期→MAJOR 移除→双登记留痕），并重述
  「API 变更必须显式滚动 175 type-only 快照 + 两张 inline snapshot = 强制评审」条款。零导出变更：
  `git diff --exit-code src/index.ts src/public-api.snapshot.test.ts` 为空（**API Diff = 空集**即本批成果）。
  同步修正 `Entry Points` 表 —— 删除并不存在的 `./styles.css` 行（现 `exports` 仅 `.` + `./auto`）。
- **M8-06 / 文档体系与示例**：`README.md` 已知限制表下新增「M7/M8 批次后的实况更新」节
  （视觉回归 无→partial、GAP-043 类型收敛 in-progress、CI 非阻塞 job partial，均带诚实状态；**保留 M0
  基线快照不删**），并新增 `示例` 节复用 `examples/consumer/` 作为消费者示例工程。`:32-34` 及上表「未发布」
  措辞按裁定**原样保留**（发布属 M8-08）。`docs/API_REFERENCE.md` 一致性修正在 M8-04 完成。
  `writing-block(1..109).md → GAQ 命名`重命名（GAP-021 / ADR-IMP-018，109 文件 git mv）按裁定**推迟**为
  需用户单独批准的独立批次。
- **M8-05 / 依赖安全与 SBOM**：`evidence/M8-05/` 取证 —— 运行时 `dependencies`/`peerDependencies`/
  `optionalDependencies` 全 `undefined`（`npm ls --prod` = `(empty)`），`npm audit --omit=dev` **0 漏洞**，
  CycloneDX SBOM **components=0** → 发布产物不含第三方运行时代码，许可证 = 本包 MIT。完整 dev 审计受
  镜像 registry（`npmmirror.com` 未实现 security 端点）限制未跑通，已如实登记为环境限制（非漏洞结论）。
- **M8-02 / GAP-042**：`npm pack --dry-run` 取证 17 files（dist 14 + LICENSE/README/package.json）。
  tsup 8.5.1 在 `splitting: false` 下无 dts chunk 确定性命名选项，强改会重写 `index.d.ts` import 结构
  撞 byte-for-byte 等价 → 本批不改 `tsup.config.ts`，GAP-042 记 `identified → in-progress`，
  证据 `evidence/M8-02/`。

---

## [Unreleased] — M7-02～12 功能测试补齐（M8 准入硬门禁，尚未发布）

> M7「测试体系与视觉质量验证」的**第二轮（功能测试批次）**：在 M7-01 底座之上补齐 M7-02～12，
> 作为 M8 准入（`IMPLEMENTATION_PLAN` §14.2「M7 通过」）的硬门禁。全程守四道 `src/` 护栏 +
> 零污染 root：**node 基线 77 files / 1214 → 1220 tests（+6，files Δ=0，仅追加至既有文件末尾）**；
> `devDependencies` 仍 9 项、`dependencies` 仍 undefined、`vitest.config.ts` include 未动、
> 175 type-only 快照 + 两张 inline snapshot 未滚动、byte-for-byte AST 等价、`quality` job 一字未改。
> 浏览器/GPU/DOM 用例全部落 `tests/` 子包（结构性豁免护栏）：chromium 多 project **本机 13 passed**。

### Added

- **M7-02 领域单元零头**：`src/determinism.test.ts` 末追加边界/property describe（同 seed 纯函数、
  noise 有限且 seed 确定、density 0/1 边界）；不引 fast-check（root devDeps 冻结），复用仓内 LCG/同 seed 法。
- **M7-03 Pipeline 契约**：`src/pipeline/equivalence.test.ts` 末追加 failure/cancellation describe
  （stage 抛错→`PipelineError` 且 `getCommitted` 不污染、预 abort→cancel、成功 run 的 `results` frozen）。
- **M7-05 后端一致性**：`tests/contract/renderer.contract.browser.spec.ts`——能力门 `skipIf` 只断言
  「无 WebGPU/WebGL→优雅降级 canvas2d」（`fallbackUsed` + 诊断 `backend-fallback`）；真实 GPU `not-verifiable`。
- **M7-06 Worker/OffscreenCanvas 卸载**：`tests/integration/worker-offscreen.browser.spec.ts`
  （真 Blob worker + `new OffscreenCanvas(...)` 绘制 + `structuredClone` 回传，禁串字面只落 `tests/`）。
- **M7-07 视觉回归体系**：`tests/visual/canvas2d.visual.spec.ts`（Playwright 原生 `toHaveScreenshot`）
  + `tests/visual/golden/canvas2d/dpr1/{flow,waves,mesh}-seed20261209.png` + `golden/index.json`
  （记生成环境 + `inputHash`，复用 `stableStringify`；容差走 config `maxDiffPixelRatio`，不改 src 阈值）。
- **M7-09 跨环境矩阵**：`tests/compat/environment.matrix.spec.ts`（DPR{1,2,3} backing store、
  reduced-motion 确定性、viewport 断点）；firefox/webkit 经 `PW_MATRIX` 门控仅 main/定时（成本闸门）。
- **M7-10 专家评审协议**：`docs/testing/EXPERT_REVIEW_PROTOCOL.md`（复用 VQ-01～05 维度 + 双盲记录表模板；
  不产出真人评分，GAP-020 保持 `in-progress`）。
- **M7-11 隔离与门禁**：`docs/testing/QUARANTINE.md`（`@quarantine` grepInvert 不计 Passed + 转阻塞三判据 +
  缺陷分级复用既有三登记册，**不新建 defect-register**）。
- **M7-12 质量证据库**：`docs/baseline/2026-12-09/evidence/M7/{raw,derived}/`（沿用既有布局，无新 validator）。
- `tests/fixtures/harness.ts`（共享浏览器测试 harness：esbuild 打 src→IIFE、`loadEngine`、
  `renderProbe`/`probeSelection`/`probeCapabilities`）；`tests/fixtures/entry.ts` 暴露 test-only `__gaProbe`
  （非公共 API）。

### Changed

- `tests/playwright.config.ts`：单 chromium → 多 project（`chromium`/`contract`/`integration`/`visual`/`compat`），
  注入顶层 `grepInvert: /@quarantine/`、`retries: CI?1:0`、visual `snapshotPathTemplate` 固定 canvas2d/dpr1、
  `PW_MATRIX` 门控 firefox/webkit。
- `.github/workflows/ci.yml`：末尾追加**非阻塞** `compat-matrix` job（`if: workflow_dispatch || schedule`、
  `continue-on-error: true`、装三浏览器、`PW_MATRIX=1`）；`quality` job 与 `browser-tests` job **一字未改**。
- `docs/testing/TEST_ARCHITECTURE.md` / `ENVIRONMENT_MATRIX.md`：10 层/矩阵状态 partial→covered/landed，
  口径 1214→1220。
- `docs/registers/architecture-gaps.md`：GAP-015 追加 M7-02～12 进度注；GAP-014（M7-06）、GAP-020（M7-10）、
  GAP-028（M7-08）各追加进度注。
- `docs/registers/capability-matrix.md`：GAQ-09 单元测试口径更新 + Scene describe 指向、视觉回归
  `Missing → Partial（landed-unverified）`、浏览器/E2E、性能基准行更新。
- `.gitignore`：追加 `tests/.out/`。

### 未纳入本切片（只有维护者能推进）

- 浏览器 lane 转正式**阻塞**门禁（远端连续绿 + flaky 率达标 + 依赖裁定，见 `QUARANTINE.md` §3）。
- 真实 GPU（WebGL/WebGPU）E4 证据（CI 无 GPU，RSK-IMP-022）、真人专家评审执行（GAP-020）、
  Golden Image 覆盖审批、远端 CI 首绿（GAP-022，需授权 push）。

## [Unreleased] — M7-01 测试治理基线 + 跨环境测试平台底座（基础设施批次，尚未发布）

> M7「测试体系与视觉质量验证」的**第一轮（基础设施批次）**：交付 M7-01 治理基线（分层/命名/Fixture/
> 环境矩阵）+ 跨环境测试平台底座，**不写 M7-02～M7-12 的功能测试本体**。全程 **零触碰** root
> `devDependencies`（仍 9 项，`m6.conformance.test.ts:319` `FROZEN_DEV_DEPS` 不动）、`vitest.config.ts`
> （include 受 PLAN §D-5 冻结）、`src/**` 与 `package-lock.json`：node 基线 **77 files / 1214 tests 不变**。

### Added

- **M7-01 治理基线**（`docs/testing/`，纯文档，不入 CI 派生 freshness 范围）：`TEST_ARCHITECTURE.md`
  （10 层矩阵 + WP→project→目录映射，M7-AC-001 证据）、`NAMING_AND_NUMBERING.md`（后缀语义/用例 ID/
  describe 约定，存量 observe、增量强制）、`FIXTURE_GOVERNANCE.md`（8 分类 + `TestFixtureDescriptor` 契约
  + Golden 审批链，复用 `src/pipeline/hash.ts` 的 `stableStringify`）、`ENVIRONMENT_MATRIX.md`
  （环境矩阵 + GPU `not-verifiable + blockedBy RSK-IMP-022`，M7-09 输入）。
- **M7-01 跨环境平台底座**（`tests/` 独立 Playwright 子包，非 root devDeps）：`tests/package.json`
  （`@playwright/test` + `esbuild`，隔离安装）、`tests/playwright.config.ts`（本 round 只启 chromium，
  firefox/webkit 注释留 M7-09）、`tests/fixtures/entry.ts`（esbuild 打包 `src/index` 为浏览器 IIFE）、
  `tests/browser/canvas2d.smoke.spec.ts`（**首条真浏览器渲染断言**：一次性 rAF 桩在 t=0 触发单帧 →
  真 `<canvas>` + `getImageData` 非空白 + 同 seed 帧哈希相等，补 TD-007 / GAP-015 空洞）、
  `tests/{contract,integration,compat,visual/golden}/` 占位。

### Changed

- `.gitignore`：忽略 `tests/test-results/`、`tests/playwright-report/`、`tests/browser/.out/`。
- `package.json`：新增 **script 糖** `"test:browser": "cd tests && npm test"`（不装依赖、不改任何门禁）；
  `devDependencies` 保持 9 项不变。
- `.github/workflows/ci.yml`：追加**非阻塞** `browser-tests` job（`continue-on-error: true`，缓存
  `~/.cache/ms-playwright`，仅 chromium）；`quality` 阻塞门禁 **一字未改**。
- `docs/registers/architecture-gaps.md`：GAP-015 追加 M7-01 进度注（状态仍 `in-progress`）；GAP-016 追加
  澄清注（PLAN §13.3「替换 visual-regression.test.ts」措辞过时，该文件已于 M0 `git mv` → `determinism.test.ts`）。
- `docs/registers/capability-matrix.md`：GAQ-09「浏览器 / E2E」`Missing → Partial（landed，远端未绿）`。

### 未纳入本切片（归后续 M7 WP）

- M7-07 视觉回归体系（比较器 + Golden Store，见 `docs/testing/FIXTURE_GOVERNANCE.md` §4）。
- M7-05 WebGL/WebGPU 跨后端 conformance、M7-09 firefox/webkit/DPR/reduced-motion/GPU 矩阵
  （CI 无真 GPU → RSK-IMP-022）、M7-06 Worker+OffscreenCanvas 真实卸载（GAP-014）。
- 浏览器 lane 转正式阻塞门禁 = M7-11（届时或需 ADR-IMP-025 裁定把 Playwright 提到 root devDeps）。
- **远端 CI 首次绿跑**（GAP-022）需用户授权 push 后才能证明；本切片证据为「本地实测通过」。

### 验证

- `npm run typecheck` 0 错；`npm run lint` 0 error / 12 warning；`npm run format:check` 干净；
  `npx vitest run` **77 files / 1214 tests 全过**（node 基线零回归）；7 治理校验器 + `check-forbidden` PASS。
- `cd tests && npm test`（chromium）**1 passed**（真浏览器光栅 + 确定性，本地实测）。

---

## [Unreleased] — M6 扩展体系与框架适配（端到端最小垂直切片 · node 内核 + 注入式 Adapter，尚未发布）

> 本切片在 M5 已交付的性能/评价内核之上,为 M6「Extension 与 Framework Adapter」补上 **17 个工作包
> （M6-01 ～ M6-17）全部落地**的可运行最小面:Extension 契约词汇表与 10 态状态机、Preset 分级与版本迁移、
> Plugin 契约 / 生命周期 / 失败回滚 / 资源账本、Extension Registry 与依赖解析（迭代 Kahn + 迭代 DFS 环路径）、
> 权限守卫与扩展诊断、Preset Repository 与包格式 + loader 有界化、Adapter 统一生命周期控制器（**11 态**）与所有权、
> 尺寸/DPR/事件/状态桥/更新调度、React / Vue **注入式**绑定、Web Component Adapter 就地升级、SSR 导入安全与
> Hydration 最小面、`autoInit` 修复（GAP-041）、M6 conformance registry 与四宿主契约套件。路线沿用 M4/M5 已验证的
> 「**纯函数内核 + 注入接缝 + conformance 登记表**」三件套:全部时序行为经注入 `PerfClock` / `TimerHost` 推进,
> 全部「性能改善」用**调用次数与上界**证明（`resolveCount`、`fetchLike` 调用数、`initCount`、`update()` 次数、
> `droppedCount`）,**本切片一个墙钟阈值断言都不加**（GAP-028 现状不动）。
>
> **四条硬前提全部守住**:① **零新依赖** —— `package.json` / `package-lock.json` / `vitest.config.ts` /
> `.eslintrc.json` / `tsconfig*.json` **一行未改**,`devDependencies` 仍为 **9 项**且不含 `react` / `vue` / `jsdom` /
> `happy-dom`（`m6.conformance.test.ts` 第 ④ 段以断言锁定）,React/Vue 走鸭子契约注入;② ADR-IMP-015 **只落分级机制、
> 不改承诺** —— `README.md` 不动、ADR 保持 `Proposed`、`PresetSchema` 未加必填字段;③ DOM/WCE 用**测试内替身** +
> `scope` 诚实标注,不引 jsdom、`environment: 'node'` 不动;④ 17 WP 全做,延后项逐条落 `M6_DEFERRED_WP`（6 项）。
> `src/core/runtime.ts`（ADR-IMP-024 §6.3 冻结清单第 1 项）、`preset/{built-in,registry,version}.ts`、
> `preset-baseline.test.ts`、`src/benchmarks/**`、`src/performance/**`、`src/evaluation/**` **全程不在 diff 内**。

### Added

- **M6-01** Extension 契约词汇表 `src/extension/types.ts`（440 行）：`ExtensionKind` 6 值（`preset|geometry|field|motion|material|plugin`）
  + `EXTENSION_KINDS` / `Stability`（`verified|experimental`）/ `ExtensionState`（**10 态,逐字对齐规范 `writing-block (45).md:461-470`**）
  + `ExtensionDependency`/`ExtensionManifest`/`ExtensionDescriptor`/`ExtensionContext`/`Extension`/`ExtensionRegistryView`
  + `SEMVER_EXACT` + `ExtensionLogger`；只读性由 `assertManifest` / `assertDescriptor` / `copyManifest` / `freezeManifest` /
  `isManifestLike` / `descriptorToManifest` 承担（`findByCapability` 类返回值改副本,不污染源）。
  `src/extension/states.ts`（139 行）：`EXTENSION_TRANSITIONS` **表驱动转移表**（复刻 `src/core/lifecycle.ts:20-35` 写法）+
  `INITIAL_EXTENSION_STATE` / `TERMINAL_EXTENSION_STATES` / `ALL_EXTENSION_STATES` / `allowedTransitions` / `canTransitionExtension` /
  `isTerminalExtensionState` / `extensionStateRank` / `assertExtensionTransition` / `createExtensionStateTracker`。
  `src/extension/errors.ts`（63 行）：`ExtensionErrorReason` 7 类（`ALREADY_REGISTERED|DEPENDENCY_MISSING|CYCLIC_DEPENDENCY|VERSION_INCOMPATIBLE|PERMISSION_DENIED|CONTRACT_VIOLATION|STATE_NOT_ALLOWED`）
  + `ExtensionError`（带 `code`,测试**断 code 不断 message**）+ `isExtensionError` / `extensionErrorReason`。
  测试 `states.test.ts`（10 态合法出边集合逐项相等）+ `types.test.ts`。
- **M6-02** Preset 分级 `src/preset/stability.ts`（130 行,**旁挂查找表,不改 `built-in.ts` / `PresetSchema`**）：
  `VERIFIED_PRESET_IDS`（8 项,取自 `preset/index.ts` 已具名导出的内置 preset）+ `BUILT_IN_PRESET_IDS` / `EXPERIMENTAL_PRESET_IDS` /
  编译期常量 `PRESET_STABILITY_SUMMARY`（`{verified:8, experimental:52, total:60}` —— **把 60 vs README 承诺 8 的差额显式化**）+
  `classifyPresetStability` / `stabilityOrExperimental` / `isVerifiedPreset` / `listPresetsByStability` / `listPresetSchemasByStability` /
  `presetStabilityTable` / `isGradedPreset`。版本迁移 `src/preset/migration.ts`（312 行）：`PresetMigration` /
  `PresetMigrationCatalog` + `createPresetMigrationCatalog` / `planPresetMigrations` / `canMigratePreset` / `migratePreset`
  （按 major 顺序应用,**纯函数,入参不变**）/ `clonePresetData`（手写递归浅展开,**不使用运行时结构化克隆**）/
  `PresetMigrationError` + `presetMigrationErrorCode`。测试 `stability.test.ts`（差额断言 `60 − 8 = 52`、两集合互斥且并集 = `BUILT_IN_IDS`,
  **从 `listPresets()` 只读取数,不在导入期注册**）+ `migration.test.ts`（同输入两次结果逐项相等）。
- **M6-03 / M6-04** Plugin 契约 `src/plugin/manifest.ts`（182 行：`PluginManifest` id/semver/`capabilities[]`/`permissions[]`/
  `engines.minVersion`/`resources.entryLimit` + `manifestFromPlugin` / `assertPluginManifest` / `entryLimitOf` / `declaresPermission` /
  `isEngineCompatible` / `assertEngineCompatible` + `DEFAULT_ENTRY_LIMIT` / `MAX_ENTRY_LIMIT`）、`src/plugin/errors.ts`
  （112 行：`PluginErrorCode` + `PluginError` / `PluginInstallError` / `PluginPermissionError` / `PluginDependencyError`）、
  `src/plugin/lifecycle.ts`（468 行：`PluginLifecycleState` **17 态** + `PLUGIN_LIFECYCLE_TRANSITIONS` / `canTransitionPlugin` /
  `assertPluginTransition`、`ResourceLedger` + `createResourceLedger`（**逐 key 记账每个 `register*` 写入,卸载逆序精确回收**）、
  `createPluginLifecycleManager(registry)` —— 以参数注入既有 registry,**不新建第二套全局注册表**）。
  **就地改造 `src/plugin/registry.ts`（+202 −38）**：`install()` 前置 `validate` + 快照受影响 Map + `try/catch` 回滚；
  `uninstall()` 传**可撤销 context**（记录该插件写入的 key 并精确 `delete`,原实现传 no-op context）；`Date.now()` → 注入 `PerfClock`。
  既有 4 个导出名与签名逐字保留。**先写 characterization 锁现状**：`registry.characterization.test.ts`（244 行）把
  「第 3 个 `register` 抛错时前 2 个已泄漏」这一**当前缺陷**固定为断言,再由 `lifecycle.test.ts` 证明修复：
  **回滚后 `presetRegistry.list()` 长度回到 60**（AC-003 核心断言）、二次 `uninstall` 幂等、`ResourceLedger` 卸载后归零。
- **M6-05 / M6-06** Extension Registry `src/extension/registry.ts`（750 行）：主 `Map` + 三张二级索引
  （`byCapability`/`byProvider`/`byKind`）增量维护 + `resolutionCache` 配 **`generation` 整数计数器**（任何 mutation `generation++`
  整体失效,零遍历）+ `detectConflicts()` 单趟 O(n) 同族多版本；`createExtensionRegistry` / `assertRegistryResolvable` /
  `ResolveResult` / `ExtensionConflict` / `MissingDependency` / `IncompatibleDependency` / `RegistryStats`。
  依赖图 `src/extension/graph.ts`（488 行）：`topoSort()` **迭代 Kahn（显式栈,不用递归）** + `detectCycles()` **迭代 DFS + on-stack 集**,
  返回**环路径集合**而非布尔（规范 `writing-block (50).md:1421` 要求可答「哪个节点构成循环依赖」）+ `hasRequiredCycle` /
  `isCyclicNode` / `dependencyChainTo` / `createDependencyGraph` / `edgesFromNodes`；required / optional 两种边权分开入表。
  区间匹配 `src/extension/semver.ts`（380 行）：`parseSemver` / `formatSemver` / `compareSemver` / `assertSemver` /
  `compileRange` / `satisfiesRange`（`>=x <y`、`^x`、`~x`）+ `createRangeMatcher`（结果随 descriptor 缓存 + `sharedRangeStats` 可断言）——
  **`preset/version.ts` 只读复用,未改一字**（它在公共快照内）。权限 `src/extension/permissions.ts`（835 行）：
  `PERMISSION_IDS` 命名空间 + `PERMISSION_RESOURCES`/`PERMISSION_OPERATIONS` + `HIGH_RISK_PERMISSIONS` +
  `FORBIDDEN_IMPLICIT_PERMISSIONS`（规范「禁止的隐式权限」逐条）+ `assertGrantable` + `createPermissionGate` +
  **`createGuardedContext(ctx, grant)` —— Proxy 包既有 `PluginContext`,未授权方法抛 `PERMISSION_DENIED` 且必产一条审计事件（不可静默）**。
  诊断 `src/extension/diagnostics.ts`（241 行）：`ExtensionDiagnosticEvent` 5 类（`registry.conflict|dependency.cycle|version.incompatible|permission.denied|lifecycle.rolled_back`,
  形状对齐 `performance/degradation.ts` 的 `DecisionEvent`）+ `createExtensionDiagnosticSink`（`EXTENSION_DIAGNOSTIC_CAPACITY` 有界）+
  `buildExtensionDiagnosticReport()` 产 `schema: 'gaq.ext-metrics/1'` + `extensionMetricViolations`（沿用 `'Unavailable'` 与
  「Unknown 不得写成 0」纪律）+ `eventCountsByKind` / `extensionEventMetrics`。测试 `registry.test.ts` / `graph.test.ts`
  （**计数器证明复杂度**：200 descriptor 后连续 `resolve()` × 50 无 mutation ⇒ `resolveCount === 1`；mutation 一次 ⇒ `=== 2`；
  环 `a→b→c→a` 报出的路径集合恰为该三元环）、`permissions.test.ts`（未声明即调 `registerGeometry` ⇒ deny + 审计事件且 `listPlugins()` 不被污染）。
- **M6-07** Preset Repository `src/marketplace/repository.ts`（727 行）：`PresetRepository` 接口（`list/get/put/remove`）+
  `PresetRecord`/`PresetSourceKind`/`PresetRecordStatus`（规范状态词表）+ `InMemoryPresetRepository` +
  `RemotePresetRepository`（注入自有最小签名的 `FetchLike`,**不依赖 DOM / `@types/node` 全局**）+ `adoptInto` / `adoptRecord`
  （**导入结果绝不写入全局 `presetRegistry`,只提供调用方显式触发的收养**）+ `presetContentHash` + `PresetRepositoryError`（带 `code`）+ `RepositoryStats`。
  包格式 `src/marketplace/package.ts`（599 行）：`PresetPackageManifest`/`PresetPackageEnvelope`/`PACKAGE_FORMAT_VERSION`/
  `PACKAGE_LAYERS` + `encodePresetPackage` / `decodePresetPackage`（**只走 JSON + 手写递归克隆**）+ `packageChecksum` +
  `DEFAULT_PACKAGE_LIMITS`/`PackageLimits` + `assertPackagePath`/`layerOfPath`（未知 layer / 超 range / 恶意 manifest ⇒ 拒绝并带 `code`）。
  **就地有界化 `src/marketplace/index.ts`（+146 −26）**：无界 `Map` → `createBoundedCache`（键走
  `cacheKeyOf({namespace:'preset', resourceType:'asset', contentHash, version})`）、并发去重走 `beginCreate/endCreate`、
  TTL 走注入 `PerfClock`；3 个既有导出加 `@experimental` JSDoc（**符号名一字未改**）。测试 `repository.test.ts`
  （LRU 驱逐后 `stats().evictions > 0`；**同 URL 并发 ×8 ⇒ `fetchLike` 调用 ≤ 1**；`clock.advance` 过期项可重取）、`package.test.ts`
  （往返深相等、导入对象与源对象无共享引用）。真实服务端分发 = `not-verified` + `blockedReason: '无 Marketplace 服务端与网络出口'`。
- **M6-11** Adapter 宿主鸭子契约 `src/adapter/contract.ts`（201 行）：`HostRef<T>{current}` / `HostHooks{useRef,useEffect,useMemo}` /
  `SizeObserverLike` / `DprSource` / `CanvasLike` / `TimerHost`（句柄写 `ReturnType<typeof setTimeout>`,**零 `NodeJS.*` 类型**）+
  `AdapterEngine`/`AdapterEngineConfig`/`AdapterHost`/`AdapterSemanticPatch` + `ADAPTER_ERROR_CATEGORIES`/`ADAPTER_ERROR_CODES` + `AdapterError`。
  控制器 `src/adapter/controller.ts`（672 行）：`AdapterLifecycleState`（**11 态,逐字对齐 `writing-block (56).md:140-152`**）+
  `ADAPTER_TRANSITIONS` / `allowedAdapterTransitions` / `assertAdapterTransition` / `isTerminalAdapterState` +
  `createAdapterLifecycleController(host, options)` → `{mount,update,setPreset,resize,pause,resume,destroy,subscribe,state,generation,stats}`；
  硬语义全部可断言：`mount()` 幂等、`createGenerativeArt` **只被调用一次**、`destroy()` 幂等 + 账本（`outstandingObservers === 0`）、
  **`mount()` 前不触碰 DOM**（Deferred Initialization）、陈旧 `GenerationToken` 回调被丢弃。
  所有权 `src/adapter/ownership.ts`（432 行）：`EngineOwnership`（`owned|borrowed|shared`）+ `SUPPORTED_ENGINE_OWNERSHIPS` +
  `OWNERSHIP_RIGHTS` / `canDisposeEngine` / `assertSupportedOwnership`（决定 destroy 是否释放宿主 canvas）+ `createCleanupLedger`
  （`registerCleanup`/`disposeAll` **逆序、幂等、异常隔离** —— 一个清理器抛错不阻塞其余,`CLEANUP_PHASES` 分阶段）+ `summarizeCleanup` / `CleanupReport`。
  测试 `controller.test.ts`（758 行：替身 host 下 mount→update×50→destroy×3 完整调用序列；destroy 后 `update/resize/setPreset` 为
  no-op 不抛；11 态全转移覆盖）。
- **M6-12 / M6-14 / M6-15** 尺寸与 DPR `src/adapter/size-observer.ts`（649 行）：`createSizeObserver(target, {ResizeObserverCtor, windowLike, fallback, mergeWindowMs, clock})`
  （**RO 缺失时降级并记账**,`SizeSourceMode` + `observer/disconnect` 计数可断言）+ `readDpr(win, maxDpr)` / `resolvePixelRatio` /
  `createDprProvider` / `withDpr` / `DEFAULT_MAX_DPR` + `validateSize` / `toPhysicalSize` / `toLogicalSize` / `buildViewport`（`ViewportDescriptor`）。
  事件模型 `src/adapter/events.ts`（526 行）：`EngineEvent`（**9 字段,对齐 `writing-block (57).md:123-229`** + `EVENT_SCHEMA_VERSION`）+
  `ENGINE_EVENT_DOMAINS` / `severityOf` / `domainOf` + `createEngineEventDispatcher` → `subscribe(filter, priority)` /
  **单回调抛错不影响其余**（`HandlerFailureRecord` 计数）/ 事件重入保护 / `AbortSignalLike`。
  状态桥 `src/adapter/bridge.ts`（339 行）：`createStateBridge(store, scheduler)` → `EngineStateBridge`,`latestSnapshot()`
  **同逻辑状态返回同一引用**（稳定快照,`toBe` 可断言）+ `VersionedSnapshot` + 监听器异常记账。
  更新调度 `src/adapter/scheduling.ts`（503 行）：`createUpdateScheduler({clock, timerHost, coalescing:'none'|'latest-wins'|'merge', maxQueueLength})`
  → `{enqueue, requestFlush, flush, cancelGeneration, pending, stats}`;`NON_DISCARDABLE`（`engine.error`/`lifecycle.transition`/
  `transaction.result`/`resource.failure`/`renderer.failure`/`task.failure`）**永不过滤** + `MERGEABLE`/`SAMPLEABLE` 分档 +
  `flushScheduled` 布尔防重入 + `EnqueueOutcome`（队列满时不可丢弃事件仍送达且顺序在前）+ `mergeSizeObservation(last, incoming, policy)`
  （尺寸+DPR 三元组抖动并为一次 resize,`NON_MERGEABLE_RESIZE_REASONS` 例外）+ `cancelGeneration(staleGen)` 丢弃陈旧批次。
  测试 `size-observer.test.ts` / `events.test.ts` / `bridge.test.ts` / `scheduling.test.ts`（同帧 `enqueue` 同 semantic × 100 ⇒
  `update()` 实际调用 `=== 1`；`(300,300,dpr1)→(300,300,dpr2)→(301,300,dpr2)` 在合并窗口内 ⇒ `resize()` `=== 1`）。
- **M6-08 / M6-09** React 注入式绑定 `src/adapter/react/hooks.ts`（1,247 行）：`createReactBinding(hooks: ReactHostHooks)` →
  `useGenerativeArtController(hostRef, props)`;内部**只调鸭子接口,零 `import 'react'`**,复用 M6-11 控制器 + `createRuntimeEngine` 工厂接缝 +
  `ReactStoreTriple`（`useSyncExternalStore` 形态以契约注入）+ `ReactBindingStatus`（host 缺失即 `unavailable`,**不抛**）。
  Vue 注入式绑定 `src/adapter/vue/composables.ts`（1,227 行）：`createVueBinding({ref, watchEffect, onScopeDispose})` →
  `useGenerativeArt(source)`,响应式源以 `ReactiveSource{get(): T}` 契约读取 + `VueCleanupRegistrar`/`VueStopHandle`。
  共享配置差分 `src/adapter/config-diff.ts`（202 行,`diffAdapterConfig` 类语义:props 变更走 `update` 而非重建）。
  **`src/adapter/react/index.ts` / `vue/index.ts` 的 4 + 3 个既有导出逐字未改**（旧函数保留为命令式薄壳）。
  测试 `hooks.test.ts`（951 行）/ `composables.test.ts`（905 行）：手写 `FakeReactHooks`（ref 对象 + effect 队列 + 依赖比较）与
  `FakeVueRef`;断言重复 render 不重复初始化（`createGenerativeArt` 计数 `=== 1`）、unmount 时 `destroy` 恰 1 次、props 变更走 `update`、
  host 缺失（SSR）⇒ 返 `unavailable` 而非抛错、`watchEffect` 重跑 N 次只产 1 次 flush。
- **M6-10** Web Component Adapter **就地升级** `src/adapter/web-component/index.ts`（+747 −104）：
  **保留**惰性建类与 `typeof HTMLElement` 守卫（既有 SSR 安全姿势,未回退）；`connect/disconnect/attributeChanged/adoptedCallback`
  **全部委托** `adapter/controller.ts` + `adapter/scheduling.ts`；属性变更不再 `destroyInstance()+initInstance()`,改为 `enqueue` +
  **一次批次只 init 一次**（消除「N 属性 = N 重建」实测缺陷）；canvas/style/ShadowRoot 建立移入幂等 `ensureSurface()`;
  ResizeObserver 回调改走合并 + DPR 抖动抑制；shadow style 字符串提为模块级常量（只注入一次）;新增 `adoptedCallback` 与只读观测面。
  导出面 `WEB_COMPONENT_TAG` / `GenerativeArtElement` / `registerWebComponent` / `isWebComponentRegistered` **名称与语义不变**。
  测试 `src/adapter/contract-suite.test.ts`（Step 9 建 770 行,Step 13 扩至 **1,651 行**）自建 `FakeCustomElementRegistry` + `FakeHTMLElement` + `FakeResizeObserver`
  断言同批 3 次 `setAttribute` ⇒ 引擎只收 1 次更新、`disconnectedCallback` ⇒ `disconnect` 必达、二次 `define` 幂等不抛 `TypeError`。
- **M6-13** SSR / Hydration 最小面 `src/adapter/ssr.ts`（755 行）：`detectEnvironment` / `isBrowserEnvironment(globalLike)` /
  `isServerEnvironment`（纯 `typeof x === 'undefined'` 探测,**不引用任何全局标识符**,规避 `no-restricted-globals` 家族）+
  `assertImportSafe` + `createDeferredSurface`（**mount 时才检查宿主**）+ `serializeAdapterState(instance)` /
  `encodeHydrationPayload` / `decodeHydrationPayload` / `hydrateFromSerialized(payload, target)`（含 `HYDRATION_SCHEMA_VERSION`
  与 `ADAPTER_STATE_VERSION`,版本不符 ⇒ `HydrationRefusal` + `HydrationDiagnostic`,不静默降级）+ `importLedger`（`ImportLedger` 记录触碰过的模块）。
  测试 `ssr.test.ts`（482 行）：在 `globalThis` 无 `document/window/HTMLElement/customElements/ResizeObserver` 下动态 import 公共入口**不抛**、
  `createDeferredSurface()` 未 mount 前零 DOM 触碰、`serialize → hydrate` 往返状态字段全等。
  **AC-009 按事实拆分**：SSR 导入安全 = 真实 `verified`（node 恰是无 DOM 环境,非替身）；Hydration 矩阵 = `not-verified` + `blockedReason`。
- **M6-17** Conformance 登记表 `src/extension/conformance/types.ts`（205 行,**`Kept INTERNAL — not re-exported from src/index.ts.`**）：
  `M6AC`（10 项）/ `M6ConformanceStatus`（`verified|partial|not-verified`）/ `M6Scope`（`node-logic|injection-contract|dom-shim|framework-runtime|browser|bundler`）/
  `M6ACRecord`（`ac/status/scope/evidence[]/measurementBoundary` 必填 `/blockedBy?`）/ `M6_CONFORMANCE_REGISTRY` / `M6_DEFERRED_WP`。
  Adapter 契约套件 `src/adapter/contract-suite.ts`（447 行）：`AdapterContractSuite`（GAQ-09-01 §4.1 的 **7 个 test 方法**,
  `ADAPTER_CONTRACT_TESTS` 顺序即规范顺序）+ `createAdapterContractSuite(driver)` + `AdapterContractReport`;**N/A 必须带 `reason`,否则判 failed**。
  六段自证 `src/extension/m6.conformance.test.ts`（**32 用例**）：① registry 诚实性（10 条 AC 编号连续、每条 `verified` 的 evidence 路径
  `readFileSync` 真实存在、每条非 `verified` 的 `blockedBy` 非空 —— **把「不做能力虚报」变成会失败的断言**）；② **禁串自证:对原文匹配、不剥注释**
  （严格于 M5 的口径,与 `check-forbidden.mjs:131` 等价,覆盖 `src/extension/**`、`src/adapter/**`、`src/preset/{stability,migration}.ts`、
  `src/marketplace/**`、`src/plugin/**`;并含**正对照用例**证明扫描器真会命中注释原文,避免「0 命中 = 空跑」）；③ 边界自证（`src/extension/**`
  不 import `../renderer/**`;`src/adapter/**` 对 `../core/*` 的引用集合**恰为 `{runtime, types}`**,不含 `scene`/`render-graph`）；
  ④ 零依赖自证（`from 'react'|'vue'|'jsdom'|happy-dom` 全库 0 命中 + `package.json` 无 dependencies/peerDependencies/optionalDependencies、
  `devDependencies` 逐项等于 9 项冻结清单）；⑤ 锚点未动自证（`preset-baseline.test.ts` 六个锚 + `runtime.ts:207` + `fixtures.ts:BENCH_SCENARIOS` +
  `render-path.baseline.test.ts:150` 源级逐行复核）；⑥ 确定性（同 seed + 同 descriptor 集合 ⇒ 拓扑序逐项相等,反序输入仍得同一 order/cycles）。
  `contract-suite.test.ts` 第 8 段让 **React / Vue / WCE / `./auto` 四条宿主路径跑同一个套件**（react 7/7、vue 7/7、wce 5 passed + 2 有据 N/A、
  auto 3 passed + 4 有据 N/A）—— 这是 AC-010 与 G6「一致性 = 同一套断言三种宿主全过」的核心证据形态。
- **出口收口（Step 12,唯一改公共出口面的 commit）** `src/index.ts`（+259 −1）：在既有 `Plugin` / `Adapter` / `Marketplace` 三段追加 M6 增量,
  并仿既有先例写一段显式说明注释（哪些出口、哪些刻意不出口 —— 如 `M6_CONFORMANCE_REGISTRY` 属内部证据表,**不出口**）。
  **未新增任何 subpath**：`tsup.config.ts` 仍只有 `index` + `auto` 两 entry 且 `splitting: false`,新增入口会使每个 entry 各自内联全量运行时
  （≈ +1.3 MB × 2 格式）,故经 `src/index.ts` 出口,`package.json#exports` / `tsup.config.ts` / `check-exports-artifacts.mjs` 三处联动面**零变动**。
  同步重算 `src/public-api.snapshot.test.ts` 的值/声明两处 inline snapshot 与 type-only 断言数字。

### Changed

- **GAP-041** `identified → resolved`（**唯一被授权改变的既有可观察行为,M6-16**）：`src/adapter/auto/index.ts:35` 的默认参数
  `= document` 移除,改为 `autoInit(root?: HTMLElement | Document)` 并在函数体首行解析作用域 —— 无 `document` 且无实参时
  **返回空 `instances` + no-op `destroy`,不再抛 `ReferenceError`**;`AutoInitResult` 形状不变。`src/auto.test.ts` 按 `:59-61` 的
  `TODO(M6-16)` 原文逐字翻转为 `expect(() => autoInit()).not.toThrow()` + `instances.size === 0`,describe 名改为
  `GAP-041 fixed in M6-16`（**+18 −16,这是全切片唯一改动的既有用例**）。`src/auto.ts`（16 行）、`tsup.config.ts`、
  `package.json` 不动 ⇒ `check-exports-artifacts.mjs` 的 `./auto` 断言仍 PASS,`sideEffects` 声明无需修改;影响面自证:
  `adapter/auto` 唯一 importer 是 `src/auto.ts`,其唯一消费者是测试 ⇒ 变更不可能进入 `core/runtime.ts` 或渲染路径。
  遗留项显式写明:真实浏览器 DOM 属 M7 E2E。
- **GAP-019** `identified → in-progress`：M6-08/09 交付注入式 `createReactBinding` / `createVueBinding` + M6-11 控制器,
  四宿主跑同一契约套件;**真框架渲染树需宿主运行时**（零新依赖裁定下不可得）→ 不 resolved。`workPackageIds` **首 token 一律未动**
  （`gen-backlog.py:107-112` 首 token 定归因,括注写最后）。
- **GAP-044** `identified → in-progress`：M6-05/06 把注册链改为**记录 validation 诊断**（`ExtensionDiagnosticSink` +
  `buildExtensionDiagnosticReport`）;12 项白名单 vs 60 的差额**仍未收口,归因仍 M1-16**。
- **GAP-050** `identified → in-progress`：M6-07 交付 `PresetRepository` 两实现 + 有界缓存;真实分发服务端仍缺。
- **状态原样不动的条目**（本切片不碰,`tally-gaps` 复核）：GAP-007（Schema 消费侧未动、`core/runtime.ts` 未改）、
  GAP-011/030/031/036/037/045/047/049/051/052/053、GAP-010/013/020/032/048（M5 遗留）。
- `architecture-gaps.md` §1 底部分布同步（**`tally-gaps.mjs` 实测回填,禁手推**）：
  **identified 24→20｜resolved 15→16｜in-progress 15→18**（合计 **57 不变**,本切片 **0 新增 GAP**）;§3 快照块
  追加一条 `M6 第八次刷新` 注（历史快照原样保留,不重写历史;并注明 `gen-backlog.py:151-152` 对 `resolved` 条目固定输出
  「`—（M0 已闭环）`」这一文案,GAP-041 实际闭环阶段是 M6-16）。自检:`小节数=57 索引行数=57 字段缺失小节数=0 词表违规数=0 §1 手写分布不符项=0 ✓ 自检通过`。
- `capability-matrix.md` GAQ-07 追加 **6 行**（Extension 契约与 10 态 / Preset 分级与迁移 / Plugin 生命周期与回滚 /
  Extension Registry 与依赖解析 / 权限守卫与扩展诊断 / Marketplace Repository·package·有界 loader）、
  GAQ-08 追加 **9 行**（Adapter 控制器与所有权 / 更新调度 / 尺寸 DPR / 状态桥与事件 / SSR / React 绑定 / Vue 绑定 / WCE 接入控制器 / 契约套件）,
  **状态词只用既有七档,未新增**（`Implemented（node,…）` / `Partial`）;既有行只改 `实现位置`/`关联 Gap` 单元格
  （`preset/` 8→10 文件、`plugin/` 4→7 文件、`marketplace/` re-export `:247 → :662`、`./auto` 行改为「GAP-041 已于 M6-16 闭合」、
  React/Vue/WCE 追加注入式定位）,**状态词与既有条数不变**。`tally-capability.mjs` 实测 `rows=101 classified=101 unmatched=0 ✓ 全部行均已归类`。
  ⚠ **同时更正本表 §4 的既有失真**：M6 开工前 §4 手写 `rows=78｜Missing 17｜Implemented 15`,而 `git show HEAD` 同一脚本口径实测为
  `rows=86｜Missing 16｜Implemented 24` —— 差 8 行,系 M5 追加行时只改表格未回填 §4（该校验器只判「每行可归类」,不比对 §4 手写数字,故未拦截,
  同 GAP-056 一类问题）;本轮按实测一次改正并留此归因,**不新增 GAP/TD 条目**。
- `technical-debt.md` **未新增 TD 行**（不衍生新治理层）：TD-006（阶段 token **M2～M5 原样**）追加 M6 进度注 —— `plugin` 4→7 文件 /
  216→1,152 行、`marketplace` 1→3 文件 / 176→1,623 行,两者**首次出现生产引用点**,且 `adapter/controller.ts` 成为三宿主共享底座;
  但 `runtime.ts` 全程未改、六个目录无新增引用点 ⇒ 「未接入渲染主链路」判断**对 8 个目录依然成立**;TD-016 追加注（其 Remediation Plan
  点名的 **M6-07 已执行**,`marketplace/` 「无实现支撑」的事实已改变,但真实服务端缺失 ⇒ **本条不关闭**;`css/` M6 完全未触碰）。
  `tally-debt.mjs` 仍 `✓ 自检通过`（小节数=20 索引行数=20 词表/阶段违规数=0）。
- `risks.md` **状态与行一律不动**（先读文件确认实际状态词再写注）：RSK-IMP-019（状态 **`treating` 不变**）追加注 —— M6-02 把
  「60 个内置 preset vs README 只承诺 8 个」变成可机检数字（`PRESET_STABILITY_SUMMARY` + 差额断言 + 六锚点源级复核）,但因不物理拆分
  `built-in.ts`、`runtime.ts` 的 60 分支 `switch` 一字未动,**风险面没有缩小**故状态不上调;RSK-IMP-010（§1 中唯一 `关联阶段 = M6` 的条目,
  状态 **`identified` 不变**）追加注 —— 「缺少契约测试」半段已闭合、Adapter 复制 Core 由源级断言防住,但其 `monitoringIndicators`
  （Adapter 文件行数增长）**已触发**（`src/adapter/` 现为 17 生产文件 / 8,302 行）、`triggerConditions`（出现状态机逻辑）**部分命中**
  （11 态宿主生命周期状态机,不含场景构建/渲染状态）→ 如实回填,不上调状态。计划点名的「Plugin 越权 / 能力虚报」主题
  **在本登记册无对应条目**（`risks.md` 全文无 `plugin`/`插件` 命中）,按不新增条目纪律**未新增 RSK 行**,证据改锚 AC-004 `partial` +
  `M6_CONFORMANCE_REGISTRY` 的强制非空 `blockedBy`。`tally-risks.mjs` 仍 `✓ 自检通过`（状态分布逐字未变）。
- `migration-backlog.md` 由 `gen-backlog.py` **重生成**（非手改）：唯一 diff 是 GAP-041 行的规模列 `M → —（M0 已闭环）`
  （生成器对 `resolved` 的固定文案,实际闭环阶段为 M6-16,已在 gaps 登记册注明);阶段分布 `M0:15 M1:24 M2:4 M3:3 M4:1 M5:4 M6:2 M7:2 M8:2`、
  `57/57 均有 workPackageIds`。
- **公共出口实测数字**：`src/index.ts` 出口 **值导出 +181**、总符号 `403 → 592`、**type-only `167 → 175`（+8）**
  —— 理由一句话:值导出优先（type-only 中性）,8 个类型是消费者编写宿主绑定所必需（`Extension`/`ExtensionManifest`/`ExtensionContext`/
  `PluginManifest`/`AdapterControllerOptions`/`AdapterLifecycleState`/`UpdateScheduler` 一类）,`public-api.snapshot.test.ts:1104-1108`
  按既有先例**追加** `M6 Step12: +8 type-only` 一行并**保留 M1/M2 历史注释**;`./auto` 入口仍 `2` 个符号（未动）;
  `@experimental` 标注 `1 → 4`（marketplace 三个既有导出）。E-3 派生 JSON 已同步重跑。
- **产物体积（`npm run build` 实测,口径锚 `c1d0e26` 同 commit 重跑对照）**：`dist/index.js` **338,909 → 587,575 B**（+248,666 B）,
  `dist/auto.js` **224,253 → 224,303 B**（+50 B,仅来自 `adapter/auto/index.ts` 改动）。归因:`splitting: false` 下 Step 12 的 +181 值导出
  使此前可被摇掉的 `extension/` / `adapter/` 新模块 / `marketplace/{repository,package}` / `plugin/{manifest,lifecycle,errors}` /
  `preset/{stability,migration}` 全部留在 `index.js` 中;`./auto` 入口几乎不受影响即为「未新增 subpath」决策的直接证据。
  `check-exports-artifacts.mjs` → `exports 解析路径=8 条（subpath=2 个）｜dist 产物=14 个 ✓ PASS`（无幽灵、无漏声明）。
- **零新依赖 + 零回归**：`package.json` / `package-lock.json` / `vitest.config.ts` / `tsconfig*.json` / `.eslintrc.json` /
  `src/core/runtime.ts` / `src/preset/{built-in,registry,version}.ts` / `src/preset/preset-baseline.test.ts` /
  `src/benchmarks/**` / `src/performance/**` / `src/evaluation/**` / `README.md` / `docs/specs/**` / 任何治理校验器 **一行未改**;
  `eslint` 仍 **0 error**（12 warning 为既有基线）;`npx vitest run src/benchmarks` 全绿,`render-path.baseline.test.ts:150` 的
  `results.length === 4` 硬锚与既有 30+ 墙钟断言逐字保持。**测试基线 `667 → 1214` 全绿**（`77 files / 1214 passed`,除 `src/auto.test.ts`
  中被逐字授权翻转的 1 用例外无任何用例状态变化;全程**未使用 `vitest -u`**,除 Step 12 仅限 `public-api.snapshot.test.ts` 一次并由 `git diff` 目视复核)。
  规模:`src` 生产文件 **31 个 / +13,985 −177**,测试文件 **23 个 / +10,560 −17**（Step 1~12 的 12 个 commit;Step 13 另加
  `src/adapter/contract-suite.ts` + `src/extension/conformance/types.ts` + `src/extension/m6.conformance.test.ts`）。

### 未纳入本切片（延后）

逐条登记于 `src/extension/conformance/types.ts` 的 `M6_DEFERRED_WP`（**6 项**,含 `reason` 与 `unlock`）：

- **M6-08/09 真实 React/Vue 运行时集成与渲染树** —— 需用户改判「零新依赖」裁定;本切片只有鸭子契约注入,无框架包可装（解锁:依赖裁定变更 + M7-09）;
- **M6-10/13 Browser Test 矩阵**（真实 `customElements` 注册与 upgrade 时序、Shadow DOM 样式隔离、真实 `ResizeObserver.contentRect`、Hydration）—— M7-09;
- **M6-04 Plugin Worker-Isolated 沙箱级隔离** —— 需 Worker 环境与运行时克隆语义（与禁串纪律冲突）,M7;
- **M6-07 Marketplace 真实服务端分发** —— 无服务端与网络出口,`RemotePresetRepository` 只能对注入的 `fetchLike` 断言,`not-verified`;
- **M6-02 `built-in.ts` 物理拆分（8 verified / 52 experimental 两文件）** —— 收益是按需打包,风险是触碰 `preset-baseline` 锚与全量重排;M6 只做逻辑分级,M7/M8;
- **`package.json#sideEffects` 与 `preset/registry.ts:66-68` 顶层自动注册的隐患** —— **发现但未处置**:该声明把顶层注册标为无副作用,
  消费者 tree-shaking 可能摇掉注册;属 M8 包治理（ADR-IMP-017）范畴,**本切片不改、不新增 GAP**,仅在此记录;
- `runtime.ts:207` 自适应质量接线与 governor 双路径收敛、`--expose-gc` 真实采集 —— **M5 已登记**,本切片**不重复登记**;
- **AC 诚实判定（G6 预期结论 = Passed with Conditions）**：`M6-AC-001/002/003/005` = `verified`,
  `M6-AC-004/006/007/008/009/010` = `partial`（**0 条 `not-verified`**）,每条非 `verified` 均带非空 `blockedBy` 且由
  `m6.conformance.test.ts` 第 ① 段以断言强制 —— **证据说话,不为 G6 好看升级**。

---

## [Unreleased] — M5 性能与质量控制（端到端最小垂直切片 · node 内核层，尚未发布）

> 本切片在 M4 已交付的 Worker 内核层之上,为 M5「性能与质量控制」补上「**性能预算模型、指标采集与帧时间
> 分位统计、内存预算与 Resource Cache、自适应质量决策内核、固定基准场景集、视觉评价最小引擎、综合评分内核、
> M5 conformance registry**」的可运行 node 内核层——以**注入时钟 + 注入 seed + 注入 gc 探针**承载全部语义,
> 使预算/采集/判定/降级/评价在纯 node 逻辑下可单测/契约测。**零触碰**既有公共导出面
> （`src/index.ts` / `runtime.ts` / `protocol.ts` / `performance/{monitor,tier,quality,adaptive,detect,index}.ts` /
> `benchmarks/{fixtures,render-path.bench,render-path.baseline.test,perf.bench.test}.ts`）与 CI 门禁;全部新增
> 文件落既有 `src/performance/`（含新子目录 `src/performance/conformance/`）、既有 `src/benchmarks/`,新建
> `src/evaluation/`（依 GAP-020 `resolutionStrategy: new` 授权,不建 `index.ts` barrel）,167 快照天然不变。
> M5-03（CPU 热点消除）、M5-04（GPU 优化,依 `check-forbidden.mjs:71` 硬禁 + node 无 GPU 计时 RSK-IMP-022）、
> M5-06 Runtime 接线（改 `runtime.ts:207` 会破坏 byte-for-byte M1 等价不变量,且后端目前**零读取** `quality.tier`,
> 仅 `plan-adapter.ts:161` 一处透传）、M5-08 完整 10 维与专家评审（GAQ-11-10 M7-10）、M5-09 权重校准（依真实
> 基准数据 M7-08）、`tools/perf-panel` DOM 接入（M7-09/M7-11）、`--expose-gc` 真实采集（GAP-048 解除条件,M7-08）
> **明确延后**,逐条登记 `M5_DEFERRED_WP`（7 项）。GAP-013/020/032/048 仅 `identified → in-progress`,不 resolved。

### Added

- **M5-01** 性能预算数据模型 `src/performance/budget.ts`：`PerformanceBudget`（不可变,`target`/
  `warningThreshold`/`hardLimit` 三值全可选,未实测即「不写」GAQ-12-03 §8.7）、`BudgetScope` 8 值 /
  `BudgetWindowType` 3 值 / `BudgetPriority` 4 值 / `BudgetAction` 5 值 / `BudgetProvenance` 4 值
  （与 `render-path.bench.ts:37` 同名同集,注释登记「避免 `src/performance/` 引用 `src/benchmarks/` 白名单」）;
  `budgetsForTier(tier)` **派生自** `getTierConfig`——不新增第 5 套常量表;`SceneComplexityProfile` 12 字段 +
  `ComplexityGrade` C0–C5 + `M5_COMPLEXITY_BANDS` 三维边界（节点/drawCall/estimatedBytes,§8.3「不得单用节点数」）+
  `gradeComplexity` 纯函数;`evaluateBudget(b, observed)` 五态,`'Unavailable'` 强制 `not-measured` +
  `action:'observe'`（GAQ-06-06 §5.2「Unknown 不得解释为零」直接落地）;`PROVISIONAL_FRAME_BUDGETS` 6 条全
  `provenance:'estimated'`,本批一个 `'measured'` 都不发,并提供 `budgetIsCalibrated` 辅助;
  `assertBudgetInheritance` §6.4 子预算不得突破父预算;`GAQ_METRIC_IDS` 9 项逐字取自 `render-path.bench.ts:40-54`,
  防词表漂移。测试 `budget.test.ts`。
- **M5-02** 注入时钟接缝 `src/performance/perf-clock.ts`：`PerfClock { now(): number }` +
  `createManualClock(initial)` 手写手动时钟（仿 M4 `WorkerTimers`,不用 `vi.useFakeTimers`,不引浏览器全局）。
- **M5-02** 指标目录与采集 `src/performance/metrics.ts`：`MetricType` 4 值 / `MetricDomain` 6 值 /
  `AggregationKind` 9 值 / `MetricDefinition` / `M5_METRIC_CATALOGUE`（⊇ `GAQ_METRIC_IDS` 9 项 + 本批新增
  `gaq.performance.frame.{p50,p95,p99,dropped_ratio,long_count}` 等）/ `MetricSample`（`value: number | 'Unavailable'`
  + `provenance` + 可选 `critical`）/ `SamplingPolicy` 三模式（always/probabilistic/rate-limited,`maxBufferSize`
  + `maxSessionDurationMs`）/ `createCollector(policy, clock, seed)` **有界 ring buffer**,溢出 `droppedCount++`
  且优先保留 `critical=true` 样本（GAQ-06-02 §7.4「丢弃必须记录计数」）。测试 `metrics.test.ts`。
- **M5-02** 帧时统计内核 `src/performance/frame-stats.ts`（GAP-032 修复证据本体,不改 `monitor.ts`）：
  `FrameStats`（`sampleCount`/`average`/`p50`/`p95`/`p99`/`maxInterval`/`droppedRatio`/`longFrameCount`,
  GAQ-06-01 §7.3 六项齐全）/ `EMPTY_FRAME_STATS` 全 `NaN`（不用 0,避免「完美 0 卡顿」假象）/ `percentile` 线性
  插值纯函数（越界 q clamp 0..100,空数组返 `NaN` 不返 0）/ `computeFrameStats(intervalsMs, opts)`
  `droppedRatio = 计数(interval > 2 × targetInterval) / length`,`longFrameCount` 支持自定义 factor /
  `frameStatsFromMonitor` 允许调用方把 `monitor.ts` 窗口数组搬过来算,不做接线（不 import `monitor.ts`）。
  测试 `frame-stats.test.ts` 反例 `[16.67×99, 500]` → `p50≈16.67`、`p99≥500 附近`、`longFrameCount===1`、
  `droppedRatio>0`,同时 `averageFps > 50`——**这条断言即「平均 FPS 掩盖卡顿」的修复证据**。
- **M5-02** 诊断导出 `src/performance/diagnostics.ts`：`DiagnosticReport` schema `gaq.perf-metrics/1`
  （形状与 `render-path.baseline.test.ts:156-173` 已发射的 `gaq.perf-baseline/1` 对齐——同 honesty 段、
  同 `'Unavailable'` 纪律）/ `serializeDiagnosticReport` 键序稳定可 diff / `unavailableMetricsOf` /
  `assertNoZeroForUnknown` 拒绝把 `Unavailable` 写成 0。测试 `diagnostics.test.ts`。
- **M5-05** 内存预算与 GcProbe `src/performance/memory.ts`（GAP-048 内核）：`MemoryDomain` 6 值 /
  `ResourceScope` 7 值 / `MemoryReading` / `GcHost` 宿主注入接口（生产代码不引用全局 `gc` / `process.memoryUsage`,
  仓库无 `@types/node`）/ `probeGcCapability(host)` 显式探测,不存在即 `exposeGc:false`,**不 fallback** /
  `ResourceBudget`（`estimated ≠ 物理内存`,注释明述）/ `PressureLevel` §9.4 六档（normal / near-soft /
  over-soft / near-hard / over-hard / unrecoverable,不折叠）/ `Reservation` §9.5 幂等释放（二次 `release`
  不产生负 `reservedBytes`,`commit(小于预留)` 回落差额）/ `checkAllocation` 超 hard → `admit:false`,**不静默
  失败** / `createMemoryBudget` 不可变返回新值 / `buildMemoryReport` 无 `gc` 时**强制** `state:'not-verified'` +
  `liveBytes:'Unavailable'`（不假 PASS）。**不提供 `totalUsedBytes()` 误导聚合**（GAQ-06-05 §9.1 原文明确
  「各层预算可能共享底层内存,不得简单累加」）。测试 `memory.test.ts`。
- **M5-05** Resource Cache `src/performance/cache.ts`：`ResourceType` 8 值 / `CachePolicy` 6 值（**只实现
  `lru` + `cost-aware`,其余 4 值抛 `UnsupportedCachePolicy`**,GAQ-06-05 §8.4 `:558` 明示「默认 LRU 与 Cost-aware
  相结合」;其余策略待有真实消费者）/ `CacheKey`（namespace + resourceType + contentHash + version + 可选 backend/capabilityProfile,
  §8.2「不得仅用随机 ID 作缓存键」）/ `CacheEntry<T>`（含 `estimatedBytes` / `pinned` / `dependencies` / 单调 `seq`）/
  `BoundedCache`（`get/set/has/evict/beginCreate/endCreate/invalidate/stats/totalBytes`）/ `getOrCreate` **同步
  factory** 并发去重（同 key 二次调用 factory 计数 === 1;factory 抛错后 pending 清空、可重试;§8.6 末行;注释登记
  「规范示例是 `Promise<T>`,本批同步化因 node 无异步资源」）/ `contentHashOf(parts)` **FNV-1a 32bit 十六进制**
  自实现（offset 0x811c9dc5,prime 0x01000193,分隔符 0x1f,8hex,零依赖,不 `import 'node:crypto'`）/
  `cacheKeyOf` / `sceneInvalidationKey` 用 `SceneSnapshot.sceneVersion/revision/contentHash`（`import type`
  from `scene/scene-snapshot`,不引值）+ `backendId` + `budgetTier`;淘汰排序键 `(pinned, cost desc, lastAccessSeq asc)`
  走模块级 `nextSeq()` 单调计数器（仿 M4 `task.ts`,不用时基）。测试 `cache.test.ts`。
- **M5-06** 自适应质量决策 `src/performance/quality-policy.ts` + `src/performance/degradation.ts`
  （GAP-013 内核层）：`QualityParameterPriority` 5 档（前 3 档禁止自动调整,GAQ-06-06 §4.1）/ `PerfCondition`
  5 态（healthy / degraded / critical / recovering / **unknown**,§5.3,§5.2「Unknown 不得判为 healthy 或 critical」）/
  `QualitySignalConfidence` 3 值 / `QualitySignal` 6 kind（frame-interval / dropped-ratio / long-frame-count /
  memory-pressure / worker-queue-depth / renderer-error）/ `QualityState` 8 态 + `QUALITY_TRANSITIONS` 转移表
  （仿 `core/lifecycle.ts:20-35`）+ `assertQualityTransition` 非法抛错 / `QualityPolicy` §9.1 +
  `DEFAULT_QUALITY_POLICY`（数值锚 `adaptive.ts:25-32` 现有 `DEFAULT_ADAPTIVE_CONFIG`,downgrade 24fps / 60 帧,
  upgrade 55fps / 120 帧,**不新造第 2 组阈值词汇**）/ `classifyCondition(signals, policy, stats, clock)` 全部
  `Unavailable` / `confidence:'unknown'` → `'unknown'`（**不得判为 healthy 或 critical**,§5.2）;吃 `FrameStats`
  （p95 + droppedRatio + 连续超预算时长）,**不吃瞬时 FPS**（§5.4 `:300-312`）。
  `M5_DEGRADATION_TABLE` §9.3「决策规则必须表化」数据表,穷举 `PerfCondition × tier`,单步 `step∈{-1,0,1}`
  （§7.3 `:415-419` 禁止 Ultra→Minimal 跳档）;`NON_DEGRADABLE_PARAMETERS` 语义锁定白名单（§11.2 核心构图/图案规则参数）;
  `LockSet` 用户锁定接缝 / `QualityAdjustment` §7.2 / `DecisionEvent` §17.2 可观测（含 `ruleId`、`fromTier`、
  `toTier`、`inputs`、`skippedLocked`、`skippedNonDegradable`、`reason∈{budget-over-window, recover-observed,
  locked-by-user, at-bound, insufficient-signal, cooldown}`）;`createAdaptiveGovernor` **与既有 `AdaptivePerformance`
  并存不替换**,文件头注 `Kept INTERNAL — not wired; replacement point is runtime.ts:207`（仿 `worker/pool.ts:26`）;
  §8.3 Hysteresis 落实（降级阈值与恢复阈值双分离,阈值来自 `policy.degradationDurationMs` vs `recoveryDurationMs`,
  窗口来自 `downgradeFrames` vs `upgradeFrames`,同一 FPS 值不可能同时触发降级与恢复）;§8.1 + §11.4 用户锁定
  （`locks.isLocked(...)` → 记入 `skippedLocked`,`toTier===fromTier` 时 `reason:'locked-by-user'`,**恢复不得越过
  用户锁定**）;§9.3 所有 tier 变化通过查表得出,不散在 if-else。测试 `quality-policy.test.ts` / `degradation.test.ts`
  + characterization 三锚 `runtime.characterization.test.ts`（锁 `runtime.ts:207` 硬编码 `{tier:0, maxGeometryCount:1000}`
  现态,接线即红 → 强制显式评审）/ `monitor.characterization.test.ts`（锁 `FPSMonitor` 现态:公共 `FPSMonitorState` 6 keys
  **无 `p50/p95/p99` 字段**）/ `adaptive.characterization.test.ts`（锁 `DEFAULT_ADAPTIVE_CONFIG` 五值 + `update()`
  60/120 帧阈值语义 + `setTier` 回调）。
- **M5-07** 固定基准场景集 `src/benchmarks/m5-scenarios.ts` + `src/benchmarks/m5.baseline.test.ts`：
  `M5PerfScenario`（含 `measurable:'node-cpu'|'node-structural'|'not-verifiable'` + `blockedReason`
  measurement boundary 显式化,G5 通过条件「CPU/GPU/内存指标具有明确测量边界」）/ `StressDimension` 8 类
  （layer-count / geometry / pattern-density / material / motion / composition-depth / worker / gpu）/
  `M5_ENV_CONTRACT` 复用 `fixtures.ts` 既有常量（`FIXED_SEED=20261209` / `BENCH_VIEWPORT` / `BENCH_FRAMES=30`,
  `rasterizationIncluded:false`——**不新增第 2 套固定环境** PGOV-022）/ `M5_SCENARIO_SET` **10 场景**逐条对齐
  §11.3 点名清单（small C0 / high-motion C1 / medium C2 / high-pattern C3 / high-material C3 / multi-layer C3 /
  high-geometry C4 / large C4 / worker-intensive C5 / gpu-intensive C5）;C0–C5 六档齐全;worker-intensive 与
  gpu-intensive 显式 `measurable:'not-verifiable'` + `blockedReason` 引 RSK-IMP-022 → node 下**不产数字,不假测**;
  `scenariosByGrade` / `collectableScenarios`（8 项）。`m5.baseline.test.ts` 发射 schema `gaq.perf-baseline/2`
  （与既有 `/1` 并存不冲突）,集成 `probeGcCapability(globalThis)` 结果到 `honesty.gc`,GC 不可用时
  `memory.liveBytes='Unavailable'` + `state:'not-verified'`;**全部 observe-only**,不加任何 `toBeLessThan(墙钟)`,
  避免给 GAP-028 添新债。测试 `m5-scenarios.test.ts`（19 例,含既有 `fixtures.ts:BENCH_SCENARIOS.length===4`
  硬锚保护）。**不追加 `BENCH_SCENARIOS`**,保 `render-path.baseline.test.ts:150` 硬锚不受影响。
- **M5-08** 视觉评价最小引擎 `src/evaluation/{types,dimensions,scoring}.ts`（依 GAP-020 授权,新建目录）：
  `DimensionId` 10 维枚举齐全（VQ-01～VQ-10,GAQ-11-01 §6.1;枚举齐全 ≠ 全实现）/ `DimensionOutcome` 三态
  类型化（`scored` / `not-applicable` / `not-verified`,§6.3「Not Applicable 不记零分」直接落地）/ `TargetKind`
  5 级 L0–L4 / `MetricDirection` 5 向 / `EvidenceClass` E0–E4 5 级 / `EvaluationProfile` 权重显式（§6.2「权重
  必须来自明确 Profile,不得隐藏在评价器实现中」）/ `DEFAULT_EVALUATION_PROFILE` `enabled` **恰 5 维**（VQ-01/
  02/03/04/05,不含 VQ-06/07/08/09/10）+ `weights` 各 0.2 和为 1 / `EvaluationInput`（含 `SceneSnapshot` 与注入 `Seed`）
  / `DimensionEvaluator` 唯一「可插」接缝（**数组注入,非 plugin loader**）。5 个纯函数 objective evaluator,
  全 `evidenceClass:'E1'`,不吹 E2/E3:VQ-01 Geometric Form（基于 `controlPoints` + `localBounds`）、VQ-02 Pattern
  Structure（`influence` 分布离散度 `Math.tanh(cv*1.5)`,n<2 → not-applicable）、VQ-03 Spatial Composition（质心
  偏移 + 象限覆盖,`score=100*(0.6*(1-offsetRatio)+0.4*quadrantRatio)`）、VQ-04 Visual Hierarchy（`zIndex` distinct
  + `weightSpan`）、VQ-05 Color Expression（复用 `parseHexColor` 亮度跨度 + distinct）。浮点归约一律先按 node id
  字典序排序再累加（仿 `pipeline/hashOf` canonical 纪律）。其余 5 维由 `notVerifiedResult` 工厂显式产出,指向 M7-05
  多帧快照 / M7-10 专家评审——**这是「最小可用」的诚实边界,不是漏做**。
- **M5-09** 综合评分内核 `src/evaluation/scoring.ts`：`EvaluationCoverage` §6.6 逐字 / `QualityGate` 4 值 /
  `Band` 5 档（≥90 excellent / ≥75 good / ≥60 acceptable / ≥40 needs-improvement / else poor,注释显式声明
  「本批 0–100 数字未经校准,不视为已验证的通用审美标准」§6.3 `:387-401`）/ `QualityAssessment` /
  `compositeScore` §6.2 加权平均（分母只含 `enabled ∩ scored`,缺维**不计入并重新归一,绝不补 0**）/
  `aggregateFindings` 去重身份 = `(code, dimension, sortedTargetIds)` / `assessQuality` §6.5 **三重分离**
  （`score` / `confidence` / `coverage` 独立导出,`confidence` **绝不参与** `score` 乘法——单独立测守住这条最
  易写错的规范）/ §7.4 门禁与评分分离（存在 `critical` finding → `gate:'fail'` 但 `score` 保留原值、**不归零**——
  §11.4「综合评分不替代严重缺陷门禁」的反向语义:门禁也不该吞掉分数）/ `calibration:'uncalibrated'` 写死进类型
  （§6.3 的 0–100 五档永不伪装成已验证审美标准,编译期阻止任何代码把它当已校准结论消费）/ `evaluationId='eval:${contentHash}:${profileId}'`
  不用 `Date.now()` / 覆盖度不足 → `score:null` + `gate:'inconclusive'` + `limitations`（§6.6「可输出部分结果
  但必须明确限制」）。测试 `dimensions.test.ts` / `scoring.test.ts` / `evaluation.characterization.test.ts`。
  **`src/evaluation/` 不建 `index.ts` barrel,不出口 `src/index.ts`** → 167 快照不变,规避 TD-005 零引用 barrel 陷阱。
- **M5-10** Conformance Registry `src/performance/conformance/types.ts`（纯数据 registry,同构 M3 `renderer/conformance`
  + M4 `worker/conformance`）：`M5AC` 10 项 / `M5ConformanceStatus` 3 值（`verified` / `partial` / `not-verified`）/
  `M5Scope` 5 值（node-logic / node-render-path / browser / gpu / expert-review）/ `M5ACRecord` 含
  `measurementBoundary` 显式字段（呼应 G5 通过条件）+ `blockedBy`;`M5_CONFORMANCE_REGISTRY` 判定基线
  （诚实性即交付）：**verified 4**（AC-001 指标可采集 node-logic / AC-005 Adaptive 决策边界,not wired / AC-006
  评价维度可执行,5/10 objective / AC-009 评分/置信/覆盖三分离 + 门禁不替代）;**partial 3**（AC-002 CPU 基准,
  8 场景 node 侧,无光栅化 / AC-004 内存预算抽象在,`--expose-gc` 未接入 / AC-007 构图可验,色彩需专家评审 M7-10）;
  **not-verified 3**（AC-003 GPU 基准,blocker:`check-forbidden.mjs:71` 无阶段感知 + node 无 GPU 上下文 +
  `technical-debt.md` 已记用户决策 / AC-008 Motion 时序评价,blocker:多帧快照需 M7-05/M7-10 / AC-010 代表性作品
  基准,blocker:参考数据集待 M7-10）;`M5_DEFERRED_WP` 7 项逐条登记（M5-03 需 M5-02 数据 / M5-04 禁串撞 +
  后端未接线 M3-03/04 / M5-05 真实 `--expose-gc` 采集 M7-08 / M5-06 Runtime 接线 公共出口变更 + characterization
  锚 / M5-08 完整 10 维 GAQ-11-10 M7 / M5-09 权重校准基准数据 M7-08 / `tools/perf-panel` DOM 接入 M7-09/M7-11）。
  测试 `m5.conformance.test.ts`（38 例 9 段：① 闭环串联 budget → stats → classify → governor,② 反向自洽 targetFps
  30/60 droppedRatio 不同,③ assessQuality 全链字段齐 + 三重分离,④ 词表对账 `GAQ_METRIC_IDS` ⊆ `M5_METRIC_NAMES`,
  ⑤ Registry 诚实性 verified=4/partial=3/not-verified=3 合计 10,`verified` evidence 用 `readFileSync` 探测真实
  存在测试文件路径,⑥ 源级 boundary（13 新文件 stripComments 后不含 `../core/runtime` / `../renderer/` /
  `../scene/scene-graph` / `../render-graph/` / `../worker/`;evaluation 对 scene 仅 `import type`;
  `src/performance/index.ts` 逐字未变;`src/index.ts` 无 evaluation / 新 performance 出口）,⑦ 禁串源级自证
  （stripComments 后 8 正则 `/i` 双层门禁）,⑧ 回归 observe-only（分位单调可计算,不断言任何耗时阈值）,
  ⑨ 全流程确定性）+ `stress.test.ts`（8 例：10 万帧注入 → collector 缓冲有界 + droppedCount 单调 + critical 保留;
  100× 突发下 `accepted ≤ maxSamplesPerSecond × 窗口秒数`;同 seed 概率采样两次全等;1 万帧交替 starving/headroom
  → tier 变化次数被 hysteresis + cooldown 抑制在常数内;cache 1 万 entry / maxBytes 上限 → `totalBytes ≤ maxBytes`,
  `pinned` 永不出,并发去重 factory 调用 ≤ 1 per key;预算 soft/hard 精确等值不误判,`'Unavailable'` 100 次 →
  `not-measured` 100 次不假 PASS;`contentHashOf` 100 组单字符改动 → ≥99 组 hash 变化）。

### Changed

- **GAP-013** `identified → in-progress`（**implemented (kernel, not wired)**:M5-06 决策内核已建
  `quality-policy.ts` + `degradation.ts` 决策表化 + Hysteresis 分离阈值 + user-lock `LockSet` /
  `NON_DEGRADABLE_PARAMETERS` + 单步 ±1 约束 + 五态 `PerfCondition` + `DecisionEvent` 可观测;`runtime.ts:207`
  硬编码 `{tier:0, maxGeometryCount:1000}` 现态由 `runtime.characterization.test.ts` 锁定,接线即红 → 强制显式
  评审;`budgetsForTier` 派生自 `getTierConfig`,把「1000 属 tier2 不在 tier0」的矛盾固化为断言。后端目前**零读取**
  `quality.tier`（`grep quality\.(tier|maxGeometryCount|dpr) src` 仅 `plan-adapter.ts:161` 一处透传）,接线待
  有真实后端消费者 + 浏览器 E4）。`workPackageIds: M5-06（前置 M5-01、M5-02;接线延后 M7）`,**M5-06 前置**
  以避 `gen-backlog.py:107-110` 归因陷阱。
- **GAP-020** `identified → in-progress`（**implemented (kernel)**:M5-08/09 已交付 `src/evaluation/`
  最小可用引擎;VQ-01/02/03/04/05 objective/E1 五维可算;VQ-06/07/08/09/10 显式 `not-verified` 指向 M7-10;
  §6.5 Score/Confidence/Coverage 三重分离 + §11.4 严重缺陷门禁不被综合分替代 + 权重来自 `EvaluationProfile`
  §6.2）。`workPackageIds: M5-08、M5-09（前置 M2-03 快照;完整 10 维 + 专家评审延后 M7-10）`,**M5-08 前置**。
- **GAP-032** `identified → in-progress`（**implemented (kernel, not wired)**:M5-02 `frame-stats.ts` 已交付
  P50/P95/P99 + `droppedRatio` + `longFrameCount` 纯函数内核（GAQ-06-01 §7.3 六项齐全）;`monitor.ts` 现态由
  `monitor.characterization.test.ts` 锁定;回流至 `FPSMonitorState` 属 M5-06 接线窗口——触碰即动
  `perf.bench.test.ts:353` 墙钟靶点）。`workPackageIds: M5-02（回流 monitor 公共出口延后 M5-06 接线）`,
  **M5-02 前置**。
- **GAP-048** `identified → in-progress`（**implemented (kernel, not wired)**:M5-05 `memory.ts` 已建
  `probeGcCapability` 注入接缝 + `PressureLevel` 六档 + `Reservation` 幂等;当前 node 默认环境
  `exposeGcAvailable===false`,内存指标诚实标 `not-verified`（不假 PASS）;真实 `--expose-gc` 采集与 ≥5 次
  重复离散度延后至 M7-08 CI 容器化）。`workPackageIds: M5-05（真实采集延后 M7-08）`,**M5-05 前置**。
- **GAP-028**（状态 `in-progress` 不变）：仅追加进度注——「M5 **未新增任何墙钟断言**;基准全部 observe-only;
  `perf.bench.test.ts:396-416` 与 `results.length===4` 硬锚逐字未动;分离处置仍属 M7-08」。
- **GAP-029**（状态 `resolved` 不变）：仅追加进度注——「M5-07 场景表扩至 **10 类**（`benchmarks/m5-scenarios.ts`
  schema `gaq.perf-baseline/2`）;既有 `fixtures.ts:BENCH_SCENARIOS.length===4` 硬锚保护」。
- `architecture-gaps.md` §1 底部分布同步（tally-gaps.mjs 实测回填,禁手推）：**identified 28→24｜in-progress 11→15**
  （合计 57 不变）。
- `capability-matrix.md` GAQ-06 追加 **5 行**（性能预算体系 / 指标采集与采样 / 帧时统计 P50/P95/P99/Dropped/Long /
  内存预算 · Resource Cache · GcProbe / 自适应质量决策内核,均 `Implemented（node,未接入 / 未回流 / 未接线）`）;
  GAQ-11 追加 **2 行**（视觉评价最小引擎 5/10 objective/E1 / 综合评分内核 Score/Confidence/Coverage 三重分离,
  均 `Implemented（node,uncalibrated）`,关联 **GAP-020**）。既有行不删,`tally-capability` 全归类。
- `technical-debt.md` TD-006（阶段 token **M2～M5 不动**）追加「`performance` → M5-01/02/05/06 决策内核已建,
  `runtime.ts:207` 接线待有真实质量消费者 + 浏览器 E4,故本目录仍 `Implemented` 非 `Integrated`」注;TD-002
  （阶段 token **必须留 M3**,改即破 `:445` 分布 `M3 1`）追加 M5 复核结论「分量 ①② 与 typed 缓冲 / 合批 /
  OffscreenCanvas 阻断条件未解除:门禁无阶段感知 + node 无法诚实度量帧收益(RSK-IMP-022);M5 已交付其**前置输入**:
  M5-01 预算模型、M5-02 指标采集、M5-07 固定场景;解禁需显式决策」;TD-015（阶段 **必须留 M5 / M7**）追加
  「M5-08/09 已交付 5 维 E1 内核 + 三重分离评分;基准集与专家评审待 M7-10」进度注。**未新增 TD 行**（不衍生
  新治理层）。
- `risks.md` RSK-IMP-022（状态 `treating` 不变）追加「M5-05/M5-07 已把该风险落实为数据:场景
  `measurable:'not-verifiable'` + `blockedReason` 引本 RSK;AC-003/AC-004 在 registry 内保持 `not-verified` /
  `partial`;`m5.baseline.test.ts` 集成 `probeGcCapability` 到 `honesty.gc`,GC 不可用时强制 `not-verified`」注;
  RSK-IMP-011（状态 `identified` 不变,仍待 M7 专家评审解锁）追加「M5-06 `createAdaptiveGovernor` 已内建
  `LockSet` + `NON_DEGRADABLE_PARAMETERS` + Hysteresis 分离阈值 + 单步约束 + Decision Event 可观测,Runtime
  接线时须复用;M5-08/09 `calibration:'uncalibrated'` 写死进类型,评价不单独作为优化依据」注。
- **零回归**：`protocol.ts` / `manager.ts` / `runtime.ts` / `src/index.ts` /
  `src/performance/{index,tier,detect,monitor,adaptive,quality}.ts` /
  `src/benchmarks/{fixtures,render-path.bench,render-path.baseline.test,perf.bench.test}.ts` /
  `vitest.config.ts` / `.eslintrc.json` / `wp-tracker.md` / 任何治理校验器 **一行不改**;新增落既有
  `src/performance/` + `src/benchmarks/`,新建 `src/evaluation/`;`src/index.ts` 不出口任何新符号 ⇒
  **167 快照不变**;`check-forbidden.mjs` 生产 0 命中（每含 src commit 后即时自证）。测试基线 **417 → 667**
  全绿,无回归;`npx vitest run src/benchmarks` 全绿,含 `render-path.baseline.test.ts:150 results.length===4`
  硬锚与既有 30+ `perf.bench.test.ts` 墙钟断言逐字保持。

### 未纳入本切片（延后）

- **M5-03**（CPU 优化真实热点消除,需 M5-02 采集数据先落地,登记 `M5_DEFERRED_WP` 第 1 项）;
- **M5-04**（GPU 优化,依 GAP `check-forbidden.mjs:71` 硬禁 `instancing/batchDraw/drawInstanced/instanceCount`
  + M3-03/04 后端 conformance 未交付 + node 无 GPU 计时 RSK-IMP-022 + `technical-debt.md` 已记「不改门禁、
  暂缓优化」用户决策）;
- **M5-06 Runtime 接线**（改 `runtime.ts:207` 会破坏 `render-path.baseline.test.ts` byte-for-byte M1 等价
  不变量,且后端目前**零读取** `quality.tier` → 收益为零;接线待有真实后端消费者 + 浏览器 E4,M7）;
- **M5-08** 完整 10 维与专家评审（GAQ-11-10 参考数据集与专家评审计划延后至 M7-10）;
- **M5-09** 权重校准（依真实基准数据,延后至 M7-08）;
- **`tools/perf-panel` DOM 接入**（node 无证据可产,延后至 M7-09/M7-11）;
- **M5-05** `--expose-gc` 真实采集（GAP-048 解除条件,延后至 M7-08 CI 容器化）;
- **AC-003 / AC-008 / AC-010** 在 conformance registry 内保持 `not-verified`,每个 `blockedBy` 非空可审。

---

## [Unreleased] — M4 Worker 与资源治理（端到端最小垂直切片 · node 内核层，尚未发布）

> 本切片为 GAP-014 补上「**Worker 任务模型、版本化协议、池化调度、取消/超时/重试/恢复语义、
> 隔离与 node 层 conformance**」的可运行 node 内核层：以**可注入抽象 transport**（进程内假 handle）
> 承载全部执行语义，使生命周期/调度/并发/背压/取消/重试/恢复/隔离在纯 node 逻辑下可单测/契约测。
> **零触碰**既有公共导出面（`protocol.ts`/`manager.ts`/`src/index.ts`/runtime/renderer）与 CI 门禁；
> 全部新增落既有 `src/worker/`（含 `src/worker/conformance/`），纯增不改既有文件、不出口 `src/index.ts`
> （167 快照不变）。真实浏览器 Worker/OffscreenCanvas 卸载（M4-05/06/07/09）依 GAP-030 序列化前置与
> 浏览器 E4 明确延后,故 GAP-014 仅 `identified → in-progress`,不 resolved。

### Added

- Worker Task Model / Lifecycle State Machine `src/worker/task.ts`（M4-01）：`WorkerTaskKind`
  （`compute`/`render`,`render` 本批 `isDispatchable:false`）、`WorkerTaskState` 8 态 +
  `TASK_TRANSITIONS` 穷举合法迁移 + `assertTaskTransition`、3 档 `WorkerTaskPriority`、
  `createTask`/`advanceTask`/`retryTask`（不可变 record,单调 `seq` 计数器,无 `Date.now()`）、
  `DispatchMode`（`sync`/`worker`/`auto`,注释登记 PLAN §10.2↔code `ExecutionMode` 偏差）。
- 版本化协议封套 + 所有权记账 `src/worker/envelope.ts`（M4-02）：`WORKER_PROTOCOL_VERSION=1`、
  `ProtocolEnvelope`、`validateEnvelope`（不抛错,返回 `VERSION_UNSUPPORTED`/`UNKNOWN_KIND`/
  `CLONABLE_VIOLATION`/`MALFORMED` 结构化诊断,直面 GAP-030 拒绝闭包/函数载荷）、`makeEnvelope`、
  `createOwnershipLedger`（AC-006 Transferable 所有权的纯逻辑等价:DOUBLE_USE/DETACHED 检测）。
- 抽象 Transport 接缝 `src/worker/transport.ts`（M4-01/03）：`WorkerHandle`/`WorkerTransport`
  纯接口/类型,无浏览器全局,假实现仅存在于测试。
- 有界优先级调度器 `src/worker/scheduler.ts`（M4-03）：`createScheduler({maxConcurrency,maxPending})`
  按 `(priority,seq)` 排序,队列满 `enqueue` 返回 false（背压 `POOL_OVERFLOW`,不无界增长）,
  纯确定性、不持定时器/handle。
- Worker Pool 编排 `src/worker/pool.ts`（M4-03/04）：`createWorkerPool` 承载 submit→dispatch→
  await→retry→finish,取消复用 `AbortSignal`、超时走注入时钟（deadline→expired,迟到回包丢弃）、
  幂等重试（仅 `idempotent && reason∈{WORKER_CRASHED,TIMEOUT} && attempt<maxAttempts`）、
  崩溃恢复隔离（`Map<instanceId,Set<taskId>>`,只 reject 崩溃 handle 的在飞,重建受 `respawnBudget`
  约束）、dispose/drainRemaining（`RESPAWN_EXHAUSTED` 快退,无悬挂 Promise）;`submit` 恒 resolve
  可审计的 `PoolResult`。
- 安全边界与隔离 `src/worker/isolation.ts`（M4-08）：`assertTaskIsolated`（GAP-030 前置熔断器,
  拒绝含函数/闭包/symbol/宿主对象的 payload）、`toSafeWorkerError`（任意 throw 收敛为白名单形状,
  不外泄 stack/宿主信息）、`reportWorkerEnvironment`（仅探测 `typeof Worker`,不越界探 OffscreenCanvas）。
- node 层 Conformance Registry `src/worker/conformance/types.ts`（M4-10）：`M4_WORKER_CORE_REGISTRY`
  逐 AC 记录（AC-001~006/008/010 = `verified`（node 逻辑）;AC-007/009 = `not-verified`,note 指向
  延后 WP）+ `DEFERRED_INTEGRATIONS`（M4-05/06/07/09 逐条诚实登记）。
- node 层测试 `src/worker/*.test.ts`（M4-10）：`task`/`envelope`/`scheduler`/`pool`/`isolation`
  单测 + `manager.characterization.test.ts`（锁定既有 `WorkerManager` 在 node 的现存行为为接线设尺）
  - `m4.conformance.test.ts`（全链路契约/调度/取消超时重试/崩溃隔离/所有权/熔断/registry 诚实性/
    确定性/源级 boundary 无越界 import）+ `stress.test.ts`（乱序·迟到回包、id 复用、崩溃风暴、背压
    风暴 190 overflow、2000 任务泄漏归零）。

### Changed

- **GAP-014**：`identified → in-progress`（node 内核层已交付;真实浏览器 Worker/OffscreenCanvas
  卸载仍延后 M4-05/06/07/09）。`architecture-gaps.md` §1 表 + §2 详情同步,§1 底部分布计数
  identified 29→28｜in-progress 10→11;`capability-matrix.md` GAQ-05 追加
  `Task Scheduler`/`Worker Task Model / Transport / Ownership` = `Implemented（node 契约,未接线）`;
  `technical-debt.md` TD-006 `worker` 偿还计划追加内核层进度注（阶段 token 不变）。

### 未纳入本切片（延后）

- M4-05（Pipeline Worker 真实卸载,依 GAP-030 序列化前置 M2-09 + 浏览器 E4）、M4-06（OffscreenCanvas
  集成,依 M3-07 + 门禁禁 `new OffscreenCanvas(`）、M4-07（资源传输 / GPU 所有权,依 M3-07）、
  M4-09（统一资源生命周期与缓存,依 M4-07/09）;M4-AC-007/009 在 conformance registry 登记为
  `not-verified`。

---

## [Unreleased] — M3 Renderer 与输出一致性（端到端最小垂直切片 · 仅 Canvas2D，尚未发布）

> 本切片把渲染执行收口到「**后端由配置驱动、命令顺序由 Execution Plan 权威决定、能力如实
> 协商**」的最小可运行链路：`config.renderer → Renderer Registry/Factory（+ Selection Policy）
→ 选定后端 → Canvas2D 按 plan 物化序消费 RenderScene → 输出`。真正推进 **GAP-005**（后端硬
> 编码，`config.renderer` 被忽略），并为 GAP-004/031 补上「Canvas2D 真正执行计划」一环、顺手
> 消除 **GAP-023**（全仓唯一 `any`）。**仅 Canvas2D 一条后端有运行/结构证据**；`'auto'` 恒解析为
> Canvas2D，WebGL/WebGPU 仅显式 opt-in 且登记 `not-verified`——默认输出与 M1 逐字节一致。

### Added

- Renderer Registry / Factory `src/renderer/registry.ts`（M3-01）：后端 id → `capabilities`/
  `factory`/`conformsThisSlice` 的注册表单例,`resolveRendererType`/`createRendererById` 收口后端
  创建;内置 `canvas2d`（conformed）、`webgl`/`webgpu`（`conformsThisSlice:false`）。
- Selection Policy `src/renderer/selection.ts`（M3-05）：`resolveSelection(requested, policy)`
  支持 `preferred`（未验证后端如实回退 canvas2d）与 `strict`（未 conformed 目标禁止隐式降级、
  返回结构化失败）;委托既有 `selector.ts`。
- Capability bridge `src/renderer/capability-bridge.ts`（M3-06）：单点收敛两套
  `RendererCapabilities`（运行时面 ↔ `render-graph` 契约面）互转 + `presetRequirementsFor` +
  `negotiateForBackend`;不支持项如实降级、不伪装。
- Canvas2D Plan Adapter `src/renderer/plan-adapter.ts`（M3-02）：`Canvas2DPlanAdapter implements
RendererAdapter`（满足 M2 冻结契约）,以 `bind(plan, scene)` 绑定 + 同步快路径 `executePrepared`
  按 `plan.stages` 物化序重排并委托被包裹的 `Canvas2DRenderer.render`;`execute()` 契约版无匹配
  绑定时回填诚实的 `success:false`。
- 最小 Conformance 框架 `src/renderer/conformance/`（M3-11）:纯数据一致性词表
  （`ConformanceCase`/`Tolerance`/`BackendConformanceRecord` + `M3_CONFORMANCE_REGISTRY`）+
  node 层运行证据 `canvas2d.conformance.test.ts`（录制式假 2D ctx 驱动全生命周期:契约完整性、
  计划序权威、逐层 style/zIndex == legacy `flow`（M1 等价复现）、capability 诚实、二次执行
  ctx 调用序全等）。WebGL/WebGPU 以 `not-verified` 显式登记,不谎报像素证据。

### Changed

- **GAP-005**：`src/core/runtime.ts:212` 的 `new Canvas2DRenderer()` 硬编码改为经
  `resolveSelection` + `createRendererById` 解析,`config.renderer` 首次生效;`core/types.ts` 的
  `renderer` 字段 JSDoc 从「当前忽略」更新为「M3 起生效但本切片仍解析 Canvas2D」。
- **GAP-004/031**：`canvas2d.ts` 依 `RenderScene.ordered` 门跳过每帧 `[...layers].sort(zIndex)`
  （计划序权威）,`render-bridge.ts` 在传入 `orderedNodeIds` 时置 `ordered=true`;legacy/未排序路径
  原样 sort（零回归）。
- `capabilities.ts` 的 `detectBestRenderer()` 结果模块级记忆化（一次探测替代每次建元素取上下文）,
  行为不变（node 仍返回 `'canvas2d'`）。

### Fixed

- **GAP-023**：`RenderScene` 声明 `background?: { colors?: string[]; angle?: number }`,
  `canvas2d.ts:85` 的 `(scene as any).background` 类型化读取,全仓生产 `as any` 计数 1→0。

### 未纳入本切片（延后）

- M3-03/04（WebGL/WebGPU 接线）、M3-07（资源生命周期 / Context Lost）、M3-08（帧调度重构）、
  M3-09（输出与色彩空间全量）、M3-10（诊断 / Profiling）、TD-002 性能实测（typed 缓冲 / 合批 /
  `OffscreenCanvas` / dirty-rect / sample 缓存 / 缩放 hoist，随门禁禁入 + node 无法诚实度量,推迟
  M5）、浏览器像素 / 帧耗时 E4 运行证据（待授权）。

---

## [Unreleased] — M2 Scene 与 Render Graph（端到端最小垂直切片 · 仅 flow，尚未发布）

> 本切片建立「Scene Model 表达结构语义、Render Graph 表达渲染执行依赖」的双层模型,并用
> **flow 一条链路端到端走通**:`语义 Stage 输出 → 类型化 SceneModel → Scene Graph → Snapshot
→ Transform/Bounds → Render Graph 编译 → Validation → Execution Plan →(桥接)renderer
RenderScene → 既有 Canvas2D`。真正闭合 **GAP-003**(`drawCommands` 从公共 `Scene` 移除),
> 推进 GAP-004/031。Canvas2D 逐字节不动;其余 59 preset 仍走 legacy `buildScene` switch。
> 依据 `ADR-IMP-016`(Option B→A)。

### Added

- 类型化 Scene Model `src/scene/scene-model.ts`:纯数据 / 无闭包 / 可 hash 的 `SceneModel`/
  `SceneNode`/`SceneComponent`(判别联合),`buildSceneModelFromSemantic` 从 Stage 输出的
  `controlPoints` 构造(命令不再混入模型,GAP-003 根因消解)。
- Scene Graph `src/scene/scene-graph.ts` + `dag.ts`:父子双向索引、确定性遍历、单根/id 唯一/
  悬空引用/**非法循环检测**。
- Snapshot 与 Transaction `src/scene/scene-snapshot.ts` + `scene-transaction.ts`:`Object.freeze`
  - 结构共享的深度不可变快照(`contentHash = hashOf(nodes)`)、copy-on-write 原子提交/回滚、
    revision 单调(失败与回滚不增 revision、旧快照引用不变)。
- Transform 与 Bounds `src/scene/scene-transform.ts` + `scene-bounds.ts`:世界矩阵
  `world = compose(parent.world, node.local)` 按内容哈希缓存(同 revision 内未变节点零重算)、
  节点 AABB 沿树上并、local↔world↔NDC 坐标转换(修每帧重算根因)。
- ChangeSet 与增量失效 `src/scene/scene-changeset.ts` + `scene-invalidation.ts`:
  `diffSnapshots → SceneChangeSet`、节点级失效传播产出 `affectedNodeIds`。
- Render Graph 领域模型 `src/render-graph/types.ts`(新增顶层目录,后端无关、descriptor 无
  GPU/Canvas 句柄):`RenderGraph`/`RenderNode`/`RenderEdge`/`RenderPass`(`reads`/`writes` 资源
  声明)/`RenderResource`/类型化 `RenderCommand`(`materialRef`/`transformRef`/`geometryRef`/
  `sortKey`,消 `unknown[]` → GAP-031)/`RenderOrderKey`。
- Render Graph Compiler `analyze.ts`/`compile.ts`/`validate.ts`:Scene Analysis → Graph Compilation
  (合成顺序**一次性物化**,修 `canvas2d.ts:88` 每帧 sort)→ Graph Validation(DAG 合法性 + 资源
  hazard 识别)。
- Executor 契约 `execution-plan.ts`(`RenderExecutionPlan` 绑定 snapshot identity)+
  `adapter.ts`(`RendererAdapter` 接口冻结,不含实现);`src/scene/render-bridge.ts`
  (`toRenderScene` 复刻 legacy style 逐字节,桥接既有 Canvas2D)。
- `.eslintrc.json`:新增 `src/render-graph/**` 后端隔离守卫(`no-restricted-globals`:
  window/document/canvas API),机器门禁「Render Graph 不得依赖后端实现」。
- 公共 API 追加最小公开面(**type-only**):`SceneModel`/`SceneNode`/`SceneComponent`/
  `SceneSnapshot`/`SceneTransaction`/`SceneChangeSet`/`RenderGraph`/`RenderPass`/`RenderResource`/
  `RenderExecutionPlan`/`RendererAdapter`。零删除符号;快照 type-only 差 **156 → 167**。
- 测试(M2-AC-001…010,`node` 环境无 DOM):Scene Model 不可变/无命令/无 renderer import;
  Graph 循环/多根/悬空负例;Snapshot 不可变/Transaction 原子回滚;ChangeSet diff;Transform 数值 +
  零重算不变量;Render Graph DAG/hazard;全量==增量编译等价;`render-bridge` 与 legacy 逐层 parity;
  依赖方向源级守卫。

### Changed

- **GAP-003 真解除**:`src/core/types.ts` 公共 `Scene`/`SceneLayer` **移除 `drawCommands`**
  (符号保留、标 `@deprecated` 指向 `SceneModel`);命令权威迁 `renderer/types` 的
  `RenderScene`/`RenderLayer`/`DrawCommand`。51 legacy preset 的 `buildScene` switch 与
  `scene/math-scene-builders.ts` 输出重指向 `RenderScene`(**运行时行为逐字节不变**)。
- **`flow` 现走 Render Graph 编译链**:`runtime.ts` 的 `rebuild()` 对白名单 preset 走
  `buildSceneModelViaPipeline → Snapshot → compileRenderGraph → validateRenderGraph →
buildExecutionPlan → toRenderScene`;`currentScene` 直接是 renderer `RenderScene`(去除对
  core `Scene.drawCommands` 的 `as unknown` 缝合)。默认 flow 输出 == M1(护栏:
  `semantic-e2e.test.ts` (d) + `render-bridge.test.ts` parity)。
- GAQ-13-09 豁免说明:被移除字段的宿主 `Scene` 原已标 `@experimental / to-be-replaced-in-M2`
  (E-3),故本破坏性收口在既定豁免窗口内。

### Fixed

- 修正 M2 期间 `.eslintrc.json` 把 `no-restricted-globals`(window/document)误并入含 `src/css/**`
  的守卫组,导致 `css/responsive.ts` 合法 `window` 用法被判 6 处 error:拆分为仅 `scene`/`render-graph`
  两组,恢复 `npm run lint` 0-error 门禁。

---

## [Unreleased] — M1 Core Runtime 与语义贯通（垂直切片，尚未发布）

> 本切片把 `flow` 一个 preset 端到端接入 Semantic Pipeline，使**语义参数首次真正改变画面**
> （闭合第一优先级 GAP-001 的 flow 侧）。其余 59 个 preset 仍走 legacy `buildScene` switch，
> 逐字节行为不变（回退成本 = 从 `PIPELINE_PRESET_IDS` 删 `'flow'`）。GAP-002/006/008/012/024/025 相应推进。

### Added

- 领域契约单一来源 `src/domain/`：`SemanticParameters`（8 字段权威）、`normalizeSemantic`
  （非有限值 NaN/Infinity 回落 0.5 → GAP-024）、顺序无关子种子 `deriveStageSeed`、Stage 契约
  （`SemanticStage`/`StageContext`/`StageResult`）、`PipelineError`。
- 执行模型 `src/pipeline/`：`createSemanticPipeline` —— 真实 DAG（拓扑排序，非固定数组）、
  `FULL`/`INCREMENTAL`、事务式提交（浅拷贝 + `Object.freeze`，失败/取消保留旧结果）、`AbortSignal`
  取消、按声明输入 + 上游 `outputHash` + `stageSeed` + `version` + `tier` 的缓存键（GAP-002 前半）。
- Color 层契约所有者 `src/color/`（`ADR-IMP-012 §6`）：`ColorConfig` 权威定义 + re-export
  `../material/color`，`ColorStage` 输出解析后颜色/luminance plain data。
- 六层 Stage 适配器（`stage.ts`）：geometry/field(Pattern)/composition(Layout)/motion/material，
  输出全部为可 hash 的 plain data；`src/scene/semantic-scene.ts` 为全仓唯一 `drawCommands` 生产点。
- 公共 API 追加最小公开面：值 `createSemanticPipeline`、`PipelineError`、`normalizeSemantic`、
  `deriveStageSeed`；类型 `SemanticParameters`/`SemanticLayerId`/`StageContext`/`StageResult`/
  `SemanticStage`/`PipelineMode` + 六层 `*StageOutput`。零删除；快照 type-only 差 144 → 156。
- 测试：`domain`/`pipeline`/`equivalence`/六层 `stages`/`semantic-e2e`（flow 端到端单调性 + 确定性
  - 与 legacy 结构等价）。

### Changed

- **`flow` 现由语义驱动**：`update(config)` 对 `committedSemantic` 逐字段变更检测 → 事务式重建 Scene；
  `density` 等语义参数改变 `layers`/`drawCommands` 数量（GAP-001 机器证据 = `semantic-e2e.test.ts`）。
- **`setPreset(id)` 真实生效**：已注册 preset 更新并 `rebuild()`；未注册抛 `PipelineError('PRESET_NOT_FOUND')`
  （原为静默空实现 → GAP-006）。
- `SemanticArtConfig` 改为对 `SemanticParameters` 的映射别名、`PresetConfig` 收敛为单一来源别名
  （GAP-012/025），四层内联语义投影引用 `SemanticParameters`；公共符号名不删，仅换源。

---

## [0.1.0] — 2026-12-10（M0 基线冻结点，尚未发布）

M0 的目标是「可信基线 + 冻结决策」，**零运行时行为变更**（边界由 `docs/adr/ADR-IMP-024.md` 定义，
等价性由 `docs/baseline/2026-12-09/evidence/tools/check-dist-ast-equivalence.mjs` 与
`check-exports-artifacts.mjs` 证明；口径见 `docs/governance/wp-tracker.md` §5.12）。

### Added

- `LICENSE`：MIT 全文，版权主体 `RegalPine`（此前 `package.json` 声明 MIT 但文件不存在）
- 治理基础设施：`docs/governance/wp-tracker.md`、`labels.md`、`.github/ISSUE_TEMPLATE/wp-task.md`、
  7 个治理校验器（`tally-{gaps,debt,risks,capability,adrs}` 等）、本地等价 CI
  `.github/workflows/ci.yml`（**未在远端运行过** → GAP-022）
- 测试基线：导出面快照 `src/public-api.snapshot.test.ts`、`auto` 入口契约、preset 事实基线、
  `tsconfig.test.json` + `npm run typecheck:test`、ESLint 依赖方向守卫、node 侧 stub-ctx 渲染路径
  harness 与 4 场景性能基线 → `npm run test` 实测 9 files / 127 passed
- 决议与台账：`docs/adr/ADR-IMP-009.md`～`024.md`（16 份）、`docs/registers/` 四册
  （architecture-gaps 56 条 / risks / technical-debt / migration-backlog）、
  `docs/gates/G0-decision-record.md`、`docs/baseline/2026-12-09/` 取证报告集
- `.nvmrc`（Node 24.13.0）与 `.git-blame-ignore-revs`

### Changed

- `package.json`：`version` `0.0.0` → `0.1.0`；补 `repository.url` 与 `author`（取自 git 元数据）
- `src/auto.ts`：由空实现改为 re-export `autoInit`（GAP-010，依据 ADR-IMP-022）
- `src/visual-regression.test.ts` → `src/determinism.test.ts`：原名声称做图像比较而实际没有（GAP-016）
- `src/core/runtime.ts`：删除 75 个未使用导入导致的 lint error（零行为变化）
- 全量 Prettier 格式化，隔离为单个 `style:` 提交以免污染 blame

### Removed

- `package.json` 的 `./styles.css` 幽灵导出：该产物从未被构建出来（GAP-009，依据 ADR-IMP-023）

### Fixed

- `package-lock.json` 的 7 个残缺平台可选依赖条目 → `npm ci` 恢复可用（GAP-039；**根因未查明、
  未跨平台验证**，仍保留观察）
- README 的规模/能力数字全部替换为实测值并标注取证出处，新增「已知限制」章节（GAP-017）
- `docs/API_REFERENCE.md` 被删除造成的 README 坏链与规范断链（GAP-035）

### 已知限制（M0 明确不做）

- 视觉回归（GAQ-09-07）= **Missing**，M7-07 交付；浏览器 / 集成层测试同样缺位
- `npm run test` 仍包含墙钟敏感的 `perf.bench.test.ts`（GAP-028，计划 D-5 禁止改 `vitest.config.ts`）
- **51/60 个 preset 与 `seed` 完全无关**（GAP-040，确定性声明名不副实）、
  React / Vue Adapter 非组件实现（GAP-019）
- 逐条待裁决见 `docs/gates/G0-decision-record.md` §13

---

## [2.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 本节及下一节写于 npm 发布之前，记录的是当时的**计划里程碑**。其中 WebGPU / Worker /
> `OffscreenRenderer` / 后期处理 / Marketplace 等条目的运行时行为在 M0 未取得浏览器侧证据
> （见 `capability-matrix.md` 与 GAP-016、GAP-019、GAP-040）。不得据此判断本包曾发布过 2.0.0。

### Added

#### WebGPU Renderer (Sprint 18)

- `WebGPURenderer` — GPU-accelerated renderer using WebGPU API
- WGSL shader modules (vertex + fragment)
- WebGPU render pipeline with interleaved vertex buffers
- Batch draw call submission
- WebGPU blend mode mapping (16 modes)
- `isWebGPUAvailable()` / `requestWebGPUDevice()` utilities
- `selectRendererAsync()` — async renderer selection with WebGPU support

#### Parallel Computation + Worker (Sprint 19)

- `WorkerManager` — Web Worker pool with request/response correlation
- Worker protocol with Transferable Objects for zero-copy data transfer
- `computeFieldInWorker()` — offload field computation to worker thread
- `computeMotionInWorker()` — offload motion computation to worker thread
- `OffscreenRenderer` — render in worker thread via OffscreenCanvas
- `isOffscreenCanvasAvailable()` detection

#### Advanced Compositing + Web Component (Sprint 20)

- Multi-pass compositing pipeline (`CompositePipeline`)
- Composite operations: over / in / out / atop / xor / plus
- Post-processing pipeline: bloom, DOF, vignette, chromatic-aberration, film-grain, color-grade
- CSS filter generation from post-processing config
- `GenerativeArtElement` — Web Component `<generative-art>`
- `registerWebComponent()` / `isWebComponentRegistered()` utilities

#### Tools + Ecosystem (Sprint 21)

- `PerfPanel` — real-time performance monitoring overlay (FPS, draw calls, tier)
- `validatePresetJSON()` / `validatePresetObject()` — preset validation tools
- `PresetLoader` — marketplace preset loading with cache
- `MarketplaceAPI` interface + `createMockMarketplaceAPI()` for development
- Preset search, download, publish protocol types

### Changed

- Renderer selector now supports WebGPU → WebGL → Canvas2D fallback chain
- `selectRendererAsync()` added alongside sync `selectRenderer()`
- `@webgpu/types` added as devDependency

---

## [1.0.0] — 2026-10-07 ｜ 历史声明（未发布，能力未验证）

> 同上：本节是里程碑声明。其中「8 built-in presets」与实测的 60 个 preset 定义 / 8 个具名导出不等价
> （`docs/baseline/2026-12-09/public-api-inventory.md`），且 `Renderer Layer` 条目的运行时行为未取证。

### Added

#### Core Architecture (P0 — Sprint 0~9)

- Six-layer semantic model: Geometry → Field → Composition → Motion → Material → Renderer
- `createGenerativeArt()` — main entry point
- Seed-based deterministic generation (`createSeed()`)
- Semantic config normalization (density, complexity, energy, etc.)
- Lifecycle state machine (idle → initializing → ready → rendering → paused → disposed)
- Delta-time scheduler (no fixed FPS assumption)
- Math utilities (vec2 operations, lerp, clamp, smoothstep)

#### Geometry Layer

- `CurveGeometry` — unified curve interface with arc-length parameterization
- `Polyline` — piecewise linear curves
- `QuadraticBezier` / `CubicBezier` — Bézier curves
- `Spline` — Catmull-Rom spline through control points
- `Circle` — circle/arc geometry
- `Wave` — parametric wave curves
- `Ribbon` — flowing ribbon geometry
- `DefaultGeometryGenerator` — config-driven geometry generation
- Transform matrix utilities (translate, rotate, scale, compose)

#### Field Layer

- `ScalarField` / `VectorField` interfaces
- `createSimplexNoise()` — seed-driven 2D/3D simplex noise
- `createFractalNoise()` — multi-octave fractal noise
- `ScalarNoiseField` / `VectorNoiseField` — noise-based fields
- `CurlField` — divergence-free curl noise field
- `CompositeField` — field superposition
- `TransformField` — field coordinate transformation
- `createForceField()` — attractor/repeller force fields
- Field operations: Subtract, Multiply, Scale, Normalize, Clamp, Rotate, Invert, Blend
- `FlowField` — grid-interpolated flow field
- `MagneticField` — multi-pole magnetic field
- `MaskedField` — field × mask modulation
- `RadialMask` / `RectMask` — field mask shapes
- `DomainWarpField` — dual-layer coordinate warping

#### Composition Layer

- 12 distribution algorithms: Uniform, Random, Radial, Flow, Poisson Disk, Spiral, Cluster, Edge, Center, Golden, Organic, Grid
- `applyNegativeSpace()` — protected region filtering
- `applySymmetry()` — 5 symmetry modes (horizontal, vertical, radial, rotational, mirror)
- `assignHierarchy()` — 3-level visual hierarchy
- `assignDepth()` — depth layer assignment with decay
- `applyRhythm()` — 5 rhythm patterns

#### Motion Layer

- 9 motion types: Flow, Drift, Wave, Breathing, Orbit, Pulse, Rotation, Parallax, Morph
- `MotionComposer` — priority + weight-based motion blending
- `ReducedMotion` — accessibility wrapper with energy reduction
- `prefersReducedMotion()` — browser preference detection

#### Material Layer

- OKLab color space for perceptually uniform interpolation
- `parseHexColor()` / `parseCSSColor()` — color parsing
- `resolveMaterial()` — semantic → material resolution
- 5 material effects: Glow, Blur, Grain, NoiseTexture, Shadow
- `MaterialStack` — multi-layer material composition
- 16 blend modes with Canvas2D composite operation mapping

#### Renderer Layer

- `Canvas2DRenderer` — Canvas 2D rendering
- `WebGLRenderer` — WebGL 1.0 rendering with shader pipeline
- `WebGPURenderer` — WebGPU rendering (v2.0)
- Capability negotiation (`negotiateCapabilities()`)
- Auto renderer selection (`selectRenderer()` / `selectRendererAsync()`)
- DPR management

#### Preset System

- 8 built-in presets: Flow, Aurora, Wave, Ribbon, Organic, Orbital, Mesh, Atmosphere
- Version management (parse, compare, satisfy, bump)
- Preset validation with error/warning reporting
- Performance profiles (light, balanced, rich, experimental)
- Preset capability negotiation

#### CSS Integration

- CSS variable parsing → semantic config
- CSS observer for live variable changes
- Semantic → CSS variable conversion
- Responsive breakpoints (mobile, tablet, desktop, large)

#### Plugin System

- `Plugin` contract with `install(PluginContext)`
- `pluginRegistry` — install/uninstall/list plugins
- Register custom geometry, field, motion, material, preset

#### Framework Adapters

- React adapter pattern (`createCanvasAdapter()`)
- Vue adapter pattern (`createVueAdapter()`)
- Auto-init from DOM data attributes (`autoInit()`)
- Web Component `<generative-art>` (`GenerativeArtElement`)

#### Performance System

- 4-tier performance model (0=low → 3=maximum)
- Device detection (mobile/tablet/desktop, WebGL/WebGPU, memory, cores)
- `FPSMonitor` — real-time frame rate tracking
- `AdaptivePerformance` — dynamic tier adjustment based on FPS
- Render quality settings per tier

---

## [0.0.0] — Project Initialization（占位版本，从未发布）

> `package.json` 长期停在脚手架默认值 `0.0.0`。M0 / B-3 提交2 起改为 `0.1.0`，本节保留为脚手架记录。

- Project scaffold (tsup, vitest, eslint, TypeScript strict)
- ESM + CJS dual format build
- Zero runtime dependency
