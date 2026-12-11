# ADR-IMP-025: 外观参数（appearance）作为独立契约通道 —— 声明位、覆盖点与三级优先级链

## Metadata

- Status: **Accepted**（单批准人偏差同 ADR-IMP-009 §14，须 G-2 复核；偏离授权见 §14）
- Date: 2026-12-11
- Decision Owner: 架构负责人
- Reviewers: Runtime 负责人、Rendering 负责人、质量治理负责人
- Decision Type: Architecture（新增公共契约通道 + 类型声明位迁移）
- Importance: **D1**（新增公共 API 面且改变 `GenerativeArt` 接口形状；不涉及 M0 基线合法性）
- Reversibility: **Difficult**（6 个新增导出与 `CSS_VARIABLES` 的新取值一旦随版本发布即成对外契约，
  回收需 MAJOR；`BlendMode` 声明位可回迁但会重新引入目录级环）
- Affected Domains: `src/domain/`、`src/color/`、`src/material/`、`src/core/`、`src/scene/`、
  `src/css/`、`src/adapter/auto/`、`src/preset/`（**第三级已接**，范围见 §6.4）、`storybook/`
- Related Specifications: GAQ-01-06 `docs/writing-block (6).md`（Runtime 公共 API 契约）、
  GAQ-02-05 `docs/writing-block (12).md`（Color Layer）、GAQ-02-06 `docs/writing-block (13).md`
  （Material Layer）、GAQ-01-07 `docs/writing-block (7).md`（六层集成边界）——
  ⚠ 四者状态均为 `Proposed`（`docs/specs/INDEX.md` F-2 实测），依 KNOWN-ISSUES KI-01 的口径，
  本 ADR 引用它们作为**方向依据**而非已生效的合规判据
- Related Decisions: **ADR-IMP-012**（契约所有者目录 vs 文件位置 —— 本 ADR §6.3 是同一手法的应用）、
  **ADR-IMP-016**（`Scene` 承载绘制命令 —— 决定 legacy 覆盖只能落 `RenderScene`）、
  **ADR-IMP-024**（§6.3 冻结清单含 `src/scene/**`、`src/core/runtime.ts`；本批据 §10 MR3 前提
  「先补测试再改冻结文件」执行，见 §12 V5）

## 1. Context

用户的原始问题是一句话：**「线条颜色 线条粗细不能控制吗」**。回答是：**不能，且此前无任何入口**。

一手实测（本批开工前）：

| 事实                                                             | 位置                                         | 后果                                                                |
| ---------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| 颜色由公式硬编码 `hsl(210, 70%, ${45 + f * 20}%)`                | `src/color/stage.ts`（改动前 `:41`）         | 用户无法换色                                                        |
| 线宽由常量硬编码 `lineWidth: 1.2`                                | `src/material/stage.ts`（改动前 `:65`）      | 用户无法改粗细                                                      |
| `DrawCommand.style.color` / `.lineWidth` 是三后端**真实输入**    | `src/renderer/`（canvas2d / webgl / webgpu） | 下游完全有能力，缺的只是入口                                        |
| `SemanticParameters` 的八个字段全部是 [0,1] 归一化「意图量」     | `src/domain/semantic.ts`                     | 颜色不是 [0,1] 量，塞进去会被 `clamp01` 变成 `NaN`/`1`              |
| 60/60 内置 preset 声明 `material: { color, opacity, blendMode }` | `src/preset/built-in.ts:33` 等               | **死配置**：无一进入 Scene 构建（GAP-007）→ **第二批已接**，见 §6.4 |

结构性约束有两条：① `src/domain/` 是零依赖叶子层，跨层 plain-data 契约都放这里（`outputs.ts`、
`semantic.ts` 先例）；② E-2 的依赖图**节点 = `src/<top-dir>`**
（`docs/baseline/2026-12-09/dependency-graph.md:8-9`），目录级环会被采集器与 CI 门禁直接暴露。

## 2. Problem Statement

要给出「能控制线条颜色/粗细」的答案，必须同时回答四个问题，而它们彼此冲突：

1. **契约放哪**：外观是语义的一部分（复用 `SemanticParameters`），还是并列的第二通道？
2. **在哪覆盖**：改 stage 内部（进 `inputHash`/缓存）还是在场景末端改 `style`？
   两条渲染路径（pipeline / legacy `switch (presetId)`）如何共用同一语义？
3. **类型声明位**：`blendMode` 需要 `BlendMode` 联合，而该联合原先声明在 `src/material/types.ts`，
   `material` 已依赖 `core` —— `core` 反向引用即成 `core ↔ material` 环。
4. **零行为变更前提**：M1 的像素基线、`renderer/conformance` 的 `lineWidth === 1.2` 与
   `hsl(210, 70%, …)` 断言、`determinism.test.ts` 都必须原样通过 —— 即**默认值不许改**。
   （⚠ 该前提在 §6.4 被用户裁决改写：中间级接入后默认渲染全量改变，见 §3 C1。）

## 3. Constraints

- **C1（已被 §6.4 的裁决改写）**：原约束是「默认配置下的输出**逐字节不变**」。用户批准
  「现在就全量接入 `preset.material`」之后，该承诺**主动作废** —— 60 个 preset 的默认渲染
  全部改变（§6.4）。改写后的可验证承诺是：① 用户**不传** `appearance` 时，输出等于
  `preset.material` 声明值（不是任何硬编码常量）；② 用户**传**的字段逐字段胜出；
  ③ `appearance: {}` 与完全不传等价。像素基线的滚动因此成为**前置**而非可选（§10 MR1）。
- **C2**：不得新增目录级依赖边/环（E-2 派生证据 + `scan-dependencies.mjs` 门禁）。
  §6.4 新增 `preset → domain` 一条目录级边（**非环**，见 §12 V3）。
- **C3**：公共导出面变更必须显式滚动快照并留痕（`docs/API_REFERENCE.md` 的治理条款；
  基线口径见 `docs/baseline/2026-12-09/public-api-inventory.md:5`、`:7`）。
- **C4**：外观改动是**视觉**改动，不得用 determinism/单测冒充浏览器证据
  （ADR-IMP-014 / RSK-IMP-020）→ 必须补 playwright 实测。
- **C5**：不做全仓 `prettier --write`（RSK-IMP-017 的教训：格式 diff 淹没 review）。

## 4. Decision Drivers

- **DD1**：哪一处改动是「唯一正确覆盖点」，使 pipeline 与 legacy 两条路径语义一致？
- **DD2**：怎样在不改导出集的前提下解决 `BlendMode` 的声明位冲突？
- **DD3**：`{}`（用户什么都没填）必须等价于「不传 appearance」，否则任何默认渲染都会被钉死。
- **DD4**：用户批准的三级优先级链（`appearance` > `preset.material` > 内置默认值）与 C1 互斥时如何裁决？

## 5. Considered Options

- **A. 扩 `SemanticParameters`，把 `color` / `lineWidth` 当作第九、十个语义参数** → **否决**：
  八个意图量共享 `clamp01` + `normalizeSemantic` + CSS [0,1] 解析三条管线，
  一个颜色字符串走这条管线会得到 `NaN`；且 `semantic` 的快照与 conformance 断言会全量重写，直接违反 C1。
- **B. 只在 legacy `buildScene()` 末端覆盖 `style`（一处改完）** → **否决**：
  绕过 stage 后 appearance 不进 `inputHash`，StageResult 缓存与「参数变了要重算」的既有语义被打断，
  与 GAP-001 已经确立的「参数进 stage」方向相反。
- **C. 在 renderer 层做全局 tint / 线宽缩放** → **否决**：
  三个后端各有一份实现面，且 WebGL/WebGPU 的线宽要改写顶点几何而非 uniform；
  等于把同一语义复制三份，且丧失确定性归因。
- **D. `BlendMode` 留在 `material/types.ts`，由 `core/types.ts` 引用** → **否决**：
  违反 C2（`material` 已依赖 `core`，反向 import 造 `core ↔ material` 目录级环，E-2 立刻显形）。
- **E. 独立外观契约 + stage 注入 + legacy 末端 shim + 声明位迁 `domain` 并 re-export** → **选中**

## 6. Decision

### 6.1 外观是与语义并列的第二通道，不是语义的子集

新增 `src/domain/appearance.ts`（零依赖叶子层），承载 `AppearanceParameters`
（`color` / `colorSecondary` / `lineWidth` / `blendMode`，**全部 readonly 可选**）、
`DEFAULT_APPEARANCE`、`normalizeAppearance`、`sameAppearance`。

**核心契约（`src/domain/appearance.ts:14-16`）：每个字段都是 override，不是 default。**
`DEFAULT_APPEARANCE = Object.freeze({})`（`:71`），即「未配置」与「配置成图层自身默认值」
必须是两个可区分的状态 —— 这是 C1 成立的唯一理由。校验规则集中在 `normalizeAppearance`
（`:90`）：字符串 trim 去空、`lineWidth` 限定 [0.1, 512] 且非有限值**丢弃而非夹紧**
（镜像 `normalizeSemantic` 拒绝传播 NaN 的做法）。

### 6.2 覆盖点分两处，但共用同一份契约

- **pipeline 路径（`flow`）**：`createColorStage(appearance)`（`src/color/stage.ts:39`）与
  `createMaterialStage(appearance)`（`src/material/stage.ts:34`）在**构造期**接收覆盖，
  并把 `lineWidth` / `blendMode` 写进 `buildInput` 的返回值 —— 于是它们进入 `inputHash` 与缓存键。
  缺省时 `DEFAULT_FLOW_LINE_WIDTH = 1.2`、`DEFAULT_FLOW_BLEND_MODE = 'screen'`（`:24`、`:37`）原样保留。
  由 `createFlowPipeline(appearance)`（`src/scene/semantic-scene.ts:63`）只递给 color / material 两层，
  结构层永不见外观。
- **legacy 路径（其余 59 个 preset）**：在唯一的公共咽喉 `RenderScene` 上应用
  `applyAppearanceToScene(scene, appearance)`（`src/scene/appearance-override.ts:77`），
  而不是去改 59 个 builder。规则是**刻意收窄**的（且收窄本身就是契约）：
  `lineWidth` 只作用于 `'curve'` / `'line'`（`filled-curve` 的该字段是带宽、`points` 的是半径，
  混用会把极光压成发丝线）；`color` 跟随 `colorEnd` / `glowColor`，避免渐变换了底色却留着旧调色板；
  无覆盖时**返回同一实例**，保证默认路径零分配、零差异。
  ⚠ §6.4 接入后，`preset.material` 的声明值**优先于**这里的缺省常量 —— flow 实测 `blendMode`
  由 stage 默认的 `'screen'` 变为声明的 `'normal'`（`composite='source-over'`）。

### 6.3 `BlendMode` 声明位迁至 `domain`，`material` 保留 re-export

`BlendMode` 联合原先声明在 `src/material/types.ts`。`core` 需要它（`AppearanceConfig.blendMode`
要收窄成联合，否则拼错只得到静默回退），而 `material` 已依赖 `core`。裁决：
**声明移到 `src/domain/appearance.ts:38`，`src/material/types.ts:67` 改为 `export type { BlendMode }`**。
效果是 E-3 导出名集合不变（`BlendMode` 仍从 `material` 可导入）、公共导出集逐字节相同，
且零新增目录级边 —— 这正是 ADR-IMP-012 §6 第 1 条「契约所有者与文件位置解耦」手法的再次应用。

配套取舍：`AppearanceParameters.blendMode` 仍是 `string` 而非联合（`src/domain/appearance.ts:63`）——
material 层合理地会产出 `ExtendedBlendMode`（`difference`、`exclusion`…），把域契约收窄成
「用户可选集合」会让它对自己的输出说谎。收窄只发生在**公共入口** `AppearanceConfig`（`src/core/types.ts:34`）。

### 6.4 三级优先级链已闭合：`appearance` > `preset.material` > 内置默认值

**本节原为「只实现两级、`preset.material` 刻意未接」的显式偏离登记；用户随后批准
「现在就全量接入」，该偏离已关闭。** 关闭的代价写在 §3 C1（默认输出不再逐字节不变）与
§10 MR1（像素基线滚动成为前置）。

实现只有一处：`src/preset/material-appearance.ts` 的 `resolveAppearance(material, user)`，
由 `runtime.ts` 的 `rebuild()` **每轮解析一次**，结果同时喂给 pipeline 路径
（`buildSceneModelViaPipeline`）与 legacy 路径（`applyAppearanceToScene`）——
两条构建路径必须同源，否则「preset 声明生效」会在其中一条上悄悄漏掉。

投影范围**刻意收窄**为 appearance 通道能表达的四个字段：
`material.color.value → color`、`material.color.secondary → colorSecondary`、
`material.lineWidth → lineWidth`、`material.blendMode → blendMode`。
`opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth` **不投影**：
appearance 契约没有这些字段，在这里凭空发明会静默加宽公共契约；它们仍是只声明未消费的
死配置（GAP-007 未闭合部分，见 §8 与 `docs/API_REFERENCE.md`）。

合并规则不对称，且不对称是刻意的：

- `lineWidth` / `blendMode` **逐字段**合并（用户只需声明想改的那个）；
- 颜色对**成对**裁决 —— `colorSecondary` 的语义是「色带的另一端」，相对 `color` 才有意义：
  用户给了 `color` ⇒ 整对归用户，preset 的 `secondary` 被**丢弃**（与外来 base 配出一个
  没人要的渐变比丢掉更糟）；用户只给 `colorSecondary` ⇒ 保留 preset 的 base
  （没有 base 的端点根本不是一个颜色）。

preset 数据**不比用户输入更可信**：投影走同一个 `normalizeAppearance`（空串丢弃、
`lineWidth` clamp 到 [0.1, 512]、非有限值丢弃）。60/60 内置 preset 声明 `material`，
但**无一声明 `lineWidth`、无一声明 `color.secondary`** —— 这直接决定了两个可观测后果：
legacy 路径的 `colorEnd` 被抹平为单色（`appearance-override.ts:56` 的
`colorSecondary ?? color`），以及线宽在默认路径上仍由各 builder 常量决定（TD-019 未闭合）。
两者都已如实登记在 §8 与证据目录 README。

### 6.5 CSS 侧接入三条变量，但拒绝第四条

`--ga-color`、`--ga-color-secondary`、`--ga-line-width` 进入 `APPEARANCE_VAR_MAP`
（`src/css/parser.ts:58`），并**与八条意图变量分表**：意图量走 `parseFloat` + `clamp01`，
颜色是不透明 token、线宽是无界像素值，共表会把 `#f00` 变成 `NaN`、把 `3` 变成 `1`。
`CSS_VARIABLES` 因此从 8 项变 11 项，为避免宿主误 clamp，另导出 `APPEARANCE_VARIABLES`
（`:68`）供面板构建使用。**`--ga-blend-mode` 刻意不存在**：合成与图层栈/后期管线交互，
只保留在程序侧 `appearance.blendMode`，那里 `BlendMode` 联合才拦得住拼错。

`data-ga-color` / `data-ga-color-secondary` / `data-ga-line-width` 同步接入 autoInit
（`src/adapter/auto/index.ts:31`），优先级 `data-*` > CSS 变量，与意图量既有次序一致。

### 6.6 顺带修复的两处既有缺陷（不改语义即无行为变更）

1. **`hasChanged` 此前恒为 `false`**（`src/css/parser.ts:155`）：旧实现用 CSS 变量名
   （`--ga-density`）去索引以配置字段名（`density`）为键的对象，两侧恒为 `undefined`，
   于是 `createCSSObserver` 对**所有**变量都不触发回调。本批改为按 `Object.values(map)` 比对。
2. **`interpolateOKLab` 只认 hex**（`src/material/color.ts:100`）：改调 `parseCSSColor`，
   并新增 `isParseableCSSColor`（`:192`）作为混合前的网关 —— 浏览器能画但引擎不能混的
   颜色（`orange`、`lab()`…）此前会被静默当成黑色混合；`parseCSSColor` 本身补 `hsl()` 与
   `rgba()` 支持。hex 输入路径逐字节不变（`#` 前缀仍走 `parseHexColor`）。

## 7. Rationale

- **为什么不复用 `semantic`（DD1/A）**：量纲不同的东西不该共享同一条归一化管线；
  共享一次，就得为颜色在 `clamp01` 前开一个例外分支，那个分支就是「伪装的第二个通道」。
- **为什么 stage 注入优先于末端 shim（B）**：appearance 进 `inputHash` 才有正确的缓存失效语义；
  legacy 用末端覆盖纯粹是因为 59 个 builder 没有 stage 可注入，而咽喉只有一个。
- **为什么声明位迁移而不是 `core` 直接 import `material`（D）**：环的代价由 E-2 派生证据付，
  而 re-export 的代价由阅读者付 —— 前者是门禁硬失败，后者是一句注释就能说明的解耦。
- **为什么先登记偏离、拿到批准后才接（§6.4）**：接上 `preset.material` 只需几十行，
  但它会让「本批默认输出不变」这一可验证承诺变成不可验证；把不可验证的改动混进 API 接线批次，
  等于放弃归因。所以第一批把它记成**显式偏离**并请求复核，等到用户批准「现在就全量接入」
  之后才动，并单独承担像素基线滚动的代价 —— **顺序本身是归因的一部分**。
- **为什么 `blendMode` 不进 CSS（§6.5）**：CSS 侧无法校验联合成员，接受即承诺，
  而承诺一个只能静默回退的旋钮比不提供更糟。

## 8. Consequences

- 正面：`color` / `colorSecondary` / `lineWidth` / `blendMode` 首次可通过
  `createGenerativeArt({ appearance })`、`update({ appearance })`、`resetAppearance()`、
  CSS 变量、`data-ga-*` 五个入口控制，且**用户 `appearance` 逐字段胜过一切**。
- 正面：`preset.material` 不再是死配置（部分）—— 60/60 preset 声明的
  `color` / `blendMode` 首次进入 Scene 构建，默认外观由**声明**而非硬编码常量决定，
  GAP-007 的这一条分支闭合。
- 正面：CSS observer 的失效缺陷（§6.6-1）被顺带关闭；此前「改 `--ga-*` 无反应」不是配置问题而是缺陷。
- 负面：**`GenerativeArt` 接口新增必需方法 `resetAppearance()`** → 凡外部自行实现该接口者
  升级即编译失败（本仓内 4 处 mock 已同步补齐）。这是本批最主要的兼容性代价，见 §9。
- 负面：**默认渲染全量改变**（§6.4 / §3 C1）。60 个 preset 的默认色由各自 builder 调色板
  变为单一声明色，flow 的 `blendMode` 由 stage 默认 `'screen'` 变为声明的 `'normal'`。
  浏览器侧实测：flow 默认 `strokeStyle='#4488cc'` / `composite='source-over'`，
  aurora 默认 `fillStyle='#44cc88'` / `composite='screen'`（§12 V9）。
- 负面：**legacy 路径的渐变被抹平为单色**。60/60 preset 无一声明 `color.secondary`，
  而 `appearance-override.ts:56` 的 `colorEnd = colorSecondary ?? color` 会把 builder 的
  另一端点一并改成 base 色（实测 aurora `gradientStops=[]`）。视觉丰富度下降是**事实**，
  `material.gradient.stops` 仍为死配置、接它属于另一批次。
- 负面：**`tests/visual/golden/canvas2d/dpr1/*.png` 已陈旧**（flow / mesh / waves 三张）。
  本机 `tests/node_modules` 不存在，该 spec 跑不起来；`golden/index.json` 要求覆盖 golden
  需审批且**不得**用 `--update-snapshots` 掩盖回归 ⇒ 本批**只登记不重生成**，滚动须在获批环境
  单独做（§10 MR1）。
- 负面：`material.opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` / `depth`
  仍是死配置，且现在外观通道「看起来已支持」它们 → 误读风险上升，由 §6.4 的收窄说明、
  模块 docstring 与 GAP-007 的「部分闭合」口径缓解。
- 制度成本：`tally-adrs.mjs` 的编号区间原硬编码为 009..024（M0 交付集），本 ADR 触发其改为
  按实际最大编号推导连续性（保留 M0 交付数 16 的表述），属必要配套修改而非门禁放宽。
- 制度成本：`src/extension/m6.conformance.test.ts` 的锚点按 `file:line → 原文` 钉住，
  `runtime.ts` 新增解析行导致锚点行号 **228 → 235**；该行只移动了行号、被守语句逐字节未变，
  锚点与注释已同步（`207 → 228 → 235`）。这是「行号锚点」这种护栏形态的固有维护成本。

## 9. Compatibility Impact

- **新增导出（向后兼容）**：`normalizeAppearance`、`DEFAULT_APPEARANCE`、`AppearanceParameters`、
  `AppearanceConfig`、`isParseableCSSColor`、`APPEARANCE_VARIABLES` —— E-3 实测
  **ADDED 恰为这 6 个、REMOVED 为空集**；type-only 口径 **175 → 177**，
  `total 592 → 598`（`src/public-api.snapshot.test.ts:418`、`:81` 两张 inline snapshot 已滚动）。
- **`GenerativeArt` 接口形状**：`update()` 参数**放宽**（新增可选 `appearance`，旧调用完全兼容）；
  `resetAppearance()` 为**新增必需方法** → 对「实现方」是破坏性的，对「使用方」不是。
  SemVer 判定：MINOR + 在 `docs/API_REFERENCE.md` 标注「实现 `GenerativeArt` 需补 1 个方法」；
  是否在 M8-08 冻结前改为 optional 记为待决（§10 MR2）。
- **`CSS_VARIABLES` 取值变化（8 → 11 项）**：导出名与类型不变但内容变，
  依赖它自动生成面板并统一 clamp 的宿主会得到错误结果 → 同批提供 `APPEARANCE_VARIABLES` 作为正确用法。
- **变更面（§6.4 引入）**：默认参数下的场景输出**改变**（C1 改写）；`dist/` 导出集合**不变**
  （`src/preset/material-appearance.ts` 是内部模块，不进 `src/index.ts`，E-3 实测 ADDED/REMOVED
  与第一批相同）；E-2 目录级边**新增一条** `preset → domain`（非环，`twoNodeCycles` 仍为空）。
  `BlendMode` 的 re-export 与 `CSS_VARIABLES` 的 11 项取值不受影响。

## 10. Migration Requirements

- **MR1（部分履行）**：`PresetSchema.material` 的 `color` / `colorSecondary` / `lineWidth` /
  `blendMode` 已接（§6.4），GAP-007 的这一分支闭合。**剩余两项**：① `opacity` / `gradient` /
  `glow` / `blur` / `grain` / `noise` / `depth` 仍待 M1-16 / M2-01 随其余 Schema 字段收口；
  ② `tests/visual/golden/canvas2d/dpr1/` 的三张 golden（flow / mesh / waves）因默认输出改变而
  **陈旧**，须在获批环境（`tests/node_modules` 可装、且有人批准覆盖 golden）单独滚动，
  **不得**用 `--update-snapshots` 掩盖回归 —— 本批只登记、不重生成。
- **MR2**：M8-08 版本冻结前决定 `resetAppearance` 是否降级为 optional 成员（影响外部实现方）。
- **MR3（部分履行）**：`MaterialConfig.lineWidth` 现有消费者（`resolveAppearance` 把它投影进
  appearance，再由 stage / override 落笔），但 60/60 内置 preset **无一声明**它 ⇒ 默认路径的线宽
  仍由 builder 常量决定（TD-019 未闭合）。⚠ 仍须先统一后端口径：WebGL/WebGPU 读的是
  `style.radius ?? style.lineWidth`（`webgl.ts:217` / `webgpu.ts:262`），与 Canvas2D 的 stroke
  宽度并不等价 —— 在 preset 声明 `lineWidth` 之前必须先让三后端语义一致。
- **MR4**：外观属视觉改动，浏览器侧证据必须留存（§12 V6），依 ADR-IMP-021 的口径归入
  `docs/baseline/` 之后的当前证据序列，不得复用 `.playwright-cli/` 历史文件。
  **已履行**：留存于 `docs/baseline/2026-12-09/evidence/M1-appearance/`（12 张 PNG + 4 份 JSON +
  `verify-report-excerpt.txt` + `README.md`），并把三条路径都收进可重跑入口：
  `storybook/scripts/verify-render.mjs` 的 `appearanceProbe` / `declarativeProbe`（controls 与声明式），
  以及同目录入库的 `collect-runtime.js` + `collect-runtime.py`（热更新按钮路径）。
  ⚠ 如实登记：`controls-evidence.json` / `declarative-evidence.json` 的**原始一次性采集脚本未入库即被清理**，
  其 `99.6%` 一类数字已不可复现，只作当时那次采集的快照保留（见该 README「坑」第 7 条）。
  `.playwright-cli/` 未被引用。

## 11. Implementation Plan

| 步骤 | 动作                                                            | 状态                             |
| ---- | --------------------------------------------------------------- | -------------------------------- |
| 1    | `src/domain/appearance.ts` 契约 + `BlendMode` 声明位迁入        | **已完成**                       |
| 2    | color / material stage 构造期注入（默认值原样保留）             | **已完成**                       |
| 3    | `createFlowPipeline(appearance)` 透传 + legacy 末端 shim        | **已完成**                       |
| 4    | `GenerativeArtConfig.appearance` / `update()` / 配置归一化      | **已完成**                       |
| 5    | CSS 三变量 + `data-ga-*` + `resetAppearance()`                  | **已完成**                       |
| 6    | `src/index.ts` 导出 + 两张 inline snapshot 滚动                 | **已完成**                       |
| 7    | 测试补齐（3 个新测试文件 + 2 个新实现文件）+ storybook controls | **已完成**                       |
| 8    | 接 `preset.material` 第三级（4 字段）                           | **已完成**（§6.4 / §12 V9）      |
| 9    | 浏览器侧实测外观热更新                                          | **已完成**（§12 V6，证据见 MR4） |

## 12. Verification Criteria

- **V1**：`npm test` = **80 文件 / 1264 测试**，失败**全部是墙钟超时、无一处行为破坏**。
  收尾全量实测两次：第一次 **2 例失败**（`src/worker/pool.test.ts` + `src/adapter/ssr.test.ts:114`），
  第二次 **1 例失败**（只剩 pool）⇒ ssr 那例是间歇性。定性证据：
  `npx vitest run --reporter=basic --testTimeout=30000` 同一份代码 **80 文件全绿**；
  而 `src/adapter/ssr.test.ts` 单文件独跑 **4948ms**（离 vitest 1.6.1 的 5000ms 默认线只差 52ms），
  且 `vitest.config.ts` **没有配置任何** `testTimeout` / `hookTimeout` —— 根因是缺全局超时配置，
  不是本批往公共入口加了什么（本批只多导出几个符号）。
  pool 一实例既有归因不变：同一台机器交替各跑 3 轮实测 HEAD = 4028 / 4065 / **5265(TIMEOUT)** ms，
  本批 = 4038 / **5246(TIMEOUT)** / **5252(TIMEOUT)** ms，通过态两侧一致 ⇒ 与本批无关。
  两条都已按 TD-008 同口径登记（含 ssr 这个新实例与放宽超时的判据）。
  ⚠ 本文早先版本写的「**唯一**失败为 pool」是**错的**，当时只跑过一轮。
  **第二批（§6.4 接入）实测**：`npx vitest run --reporter=basic --testTimeout=30000` =
  **81 文件 / 1277 测试全绿**（较第一批 +1 文件 / +13 测试：`src/preset/material-appearance.test.ts`
  10 例 + `src/core/runtime-appearance.test.ts` 新增 3 例）。两个「本该被击穿」的断言逐一核对过：
  `renderer/conformance` 断言的是 pipeline 与 legacy 的**等价性**（`style.color === ref.color`、
  `style.lineWidth === ref.lineWidth`）而非硬编码色，故 preset 声明生效不构成破坏；
  `m6.conformance` 的行号锚点因 `runtime.ts` 新增解析行由 228 漂到 235，已同步（§8 制度成本）。
  ⚠ **收尾时的一次失败及其定性**：首轮全量 **1 例失败** ——
  `src/benchmarks/perf.bench.test.ts > parseVersion + compareVersions: 5000 ops < 20ms`（实测
  **22.90ms**）。该轮运行期间我**并行**执行了 `playwright-cli close` 与 `stop-dev.py`（终止 4 个进程），
  属自造干扰；随后单跑该文件 **30/30 通过**（tests 51ms），**无任何并行操作**的全量重跑
  **81 文件 / 1277 测试全绿**。该断言是**绝对墙钟阈值**（`< 20ms`）而非行为断言，与本批代码路径
  （semver 版本解析 vs 外观链路）无交集；「性能基准用绝对墙钟阈值」是否登记为新的技术债条目
  **待 G-2 复核** —— 本批不擅自改动 `technical-debt.md` 的编号序列。
- **V2**：`npm run typecheck` **EXIT=0**；`npm run lint` **EXIT=0（0 error / 13 既有 warning）**；
  `npm run typecheck:test` 的报错集合与 HEAD **逐条相同（各 24 条，新增 0 / 消除 0）** —— 该 job 为
  observe-only（`ci.yml:113-125`，C-4 裁定），非阻塞。
- **V3**：E-2 重跑后与 HEAD（`git show HEAD:…/E-2/derived/dependency-graph.json`）逐项比对：
  边 **88 → 89**，**ADDED 恰为 `preset → domain`、REMOVED 为空集**（evidence
  `src/preset/material-appearance.ts:32-33`）；`twoNodeCycles`（`color↔material`、`core↔geometry`）
  与 `threeNodeCycles`（11 条）与 HEAD **完全一致** —— §6.4 未引入任何新环，§6.3 的
  `core ↔ material` 环仍被避免。（第一批的结论「零新增边」在此被**修正**：中间级接入确实新增了一条边，
  此前写的是接入前的状态。）
- **V4**：E-3 重跑后 ADDED = 6、REMOVED = []（§9 口径）；`check-exports-artifacts.mjs` PASS。
  第二批**零新增导出**：`src/preset/material-appearance.ts` 是内部模块，不进 `src/index.ts`，
  故两张 inline snapshot 与第一批相同、无需再滚动。
- **V5**：冻结文件改动有测试兜底（ADR-IMP-024 §10 MR3 前提）：新增
  `src/scene/appearance-override.test.ts`、
  `src/core/runtime-appearance.test.ts`、`src/css/parser.test.ts`，并在
  `src/pipeline/stages.test.ts` 断言「带 appearance 的 stage 输入 ≠ 不带 appearance 的输入」。
- **V6**：浏览器侧实测**已交付**（C4）。三条入口 + 热更新按钮全部改变画面，且差值方向与字段语义一致：
  storybook `appearanceProbe` 六对 `shotPair` 全「改变」（主色 mean `45,135,215 → 255,97,39`、
  线宽 lit `532 → 659`、第二色 mean `255,97,39 → 168,144,86`、`rgb(255,0,0)` mean `→ 255,0,0`、
  legacy 路径 aurora mean `73,191,118 → 255,102,52`）；`art.update({appearance})` 四步线宽
  0.6/2/4/10 的墨迹像素 `101675 / 141437 / 185302 / 284777` **单调递增**；`resetAppearance()` 后
  指纹与初始默认逐字段相同（`ink=120544` / `mean=[62,142,218]` / `hit=[0,0,0,0,0,0]`）。
  声明式入口没有对照格，故 `declarativeProbe` 做**绝对**断言并同格回显「因」：继承
  `--ga-color: #ff6b35` 的格 mean `255,100,32`（离橙 28），`data-ga-color="#ff6b35"` 的格
  mean `255,102,51`（离橙 7）、63% 网格采样命中目标色，而同页只写 `data-ga-density` 的格
  mean `48,138,222`（离橙 407）保持 preset 默认蓝 —— 覆盖只作用于声明了它的那一格。
  **口径边界（如实降级）**：按钮路径连采两帧的噪声地板实测为 0，且用入库脚本重跑一次后
  `ink` / `mean` 与首轮**逐字段一致**，故该路径数字可作回归参照；`shotPair` 侧则是**同一命令连跑五次**
  核对 —— 六对的结论与方向五次全一致，但带动画格的**基线侧绝对值**随采集相位漂移，且第 4、5 次
  **又摆回**第 1 次的值（legacy 对基线 mean `73,191,118` / `58,188,95` / `73,191,118`），
  所以上面的 `shotPair` 数字是**单次采样值**、只能读作同次内成对差值（漂移表见证据 README「复现」节）。
  证据：`docs/baseline/2026-12-09/evidence/M1-appearance/`（口径与坑见其 `README.md`），
  可重跑入口 `python storybook/scripts/run-verify.py`（`appearanceProbe` + `declarativeProbe` 两段）
  与 `python docs/baseline/2026-12-09/evidence/M1-appearance/collect-runtime.py`（按钮路径）。
  ⚠ 本节的**基线侧**数字（`45,135,215` / `73,191,118` / `48,138,222` / `62,142,218`）采集于
  §6.4 接入之前，**现已过期**（默认格现在画的是 `preset.material` 的声明色）；**覆盖侧**数字仍有效，
  因为用户 `appearance` 的优先级没有变。现行默认侧证据见 V9。
- **V7**：派生证据链**字节级幂等**：受影响目录 sha256 清单在重跑整条 freshness 链后零漂移
  （`IDEMPOTENT`），9 个治理门禁全部 EXIT=0。复现入口已收进仓库：
  `python docs/baseline/2026-12-09/evidence/tools/run-gates.py`（退出码 0/1，`--no-chain` 只跑门禁）。
  本批又给该入口补了两件事，都源于一次实测误判：① 收尾时改了被扫描的 `docs/API_REFERENCE.md`，
  首轮链如实重写 `evidence/F-2/derived/spec-index.json`，旧逻辑把这种**产物陈旧**误报成
  `NOT IDEMPOTENT`（drift=1），手工再跑第二轮才归零 ⇒ 现在链按**两轮**定性，第二轮归零记
  `SETTLED`；② 新增一条 `LOCAL_ONLY_GATES`（本批触碰的 md 的 prettier 合规度 working ≤ HEAD），
  输出里单独分节标注「不在 ci.yml」，避免本地全绿被误读成 CI 全绿，是否入 CI 待 G-2。
- **V8**：markdown 的 prettier 合规度按「**同一把尺下 working ≤ HEAD**」判，尺子已入库：
  `python docs/baseline/2026-12-09/evidence/tools/check-md-prettier-drift.py <文件…>`（EXIT 可当门禁）。
  本批全量实测（12 个触碰过的 md）：`CHANGELOG.md` 50 = HEAD 50、`docs/adr/INDEX.md` 15 → 0、
  `storybook/README.md` 6 → 0、`architecture-gaps.md` 59 < HEAD 60、`technical-debt.md` 0 = HEAD 0、
  `capability-matrix.md` 69 = HEAD 69、`API_REFERENCE.md` 71 = HEAD 71、`migration-backlog.md` 140 = 140、
  `risks.md` / `docs/specs/INDEX.md` 0 = 0，新建的 `ADR-IMP-025.md` 与证据 `README.md` 均 0。
  ⚠ **尺子自身在本批被发现并修掉一个缺陷**：初版按行号逐行比对，遇到 prettier **增删行**
  （markdown 列表前后补空行）时整段错位，对 `docs/API_REFERENCE.md` 读出 HEAD **455** / working **520**
  两个假数；改成 difflib opcodes 口径（改/删的当前行 + 需补插的行）后真值是 **71 / 88** ——
  即「比 HEAD 更差」这件事一直存在，只是被错位噪声掩盖了 4 倍。修正后暴露出 3 个真实违规
  （`technical-debt.md` 0→23、`capability-matrix.md` 69→77、`API_REFERENCE.md` 71→88），
  本批已逐一收敛：表格类**压缩新增单元格文案**（prettier 按显示宽度补白，CJK 计 2 列，
  新增行只要不超过该列原宽就不产生整列重排），代码块/列表类用
  `apply-prettier-to-added-lines.py` **只规范化本批动过的行**（`API_REFERENCE.md` 采纳 17 行、
  保留存量 68 行）。下钻入口 `explain-md-prettier-drift.py` / `explain-md-table-width.py`。
  口径细节与 `subprocess(text=True)` 的换行二次转换坑写在该脚本文件头。
- **V9**：`preset.material` 中间级的浏览器侧实测**已交付**（C4，§6.4）。口径与第一批不同 ——
  平均色只能说「变了」，本批要证明「变成的就是**声明的那个值**」，故新增 `strokeStyleProbe`
  （`storybook/scripts/verify-render.mjs`）包住 `stroke` / `fill` / 两个渐变工厂读**实际落笔参数**。
  实测：flow（pipeline）默认 `strokeStyle='#4488cc'`、`composite='source-over'`、`stroke()` 600 次，
  加 `appearanceColor:#ff6b35` 后 `strokeStyle='#ff6b35'`（用户胜出）；aurora（legacy）默认
  `fillStyle='#44cc88'`、`composite='screen'`、`fill()` 176 次，加同一覆盖后 `fillStyle='#ff6b35'`。
  声明值与实测值**逐字符相同**，且 `appearanceProbe` 六对 `shotPair` 仍全部「改变」——
  中间级没有吃掉用户覆盖。证据：`docs/baseline/2026-12-09/evidence/M1-preset-material/`
  （其「如实披露」节登记了默认渲染改变、legacy 渐变被抹平为单色、golden 陈旧、投影范围收窄、
  以及 `hasOverrides` 不看 `colorSecondary` 的边界）；可重跑入口
  `python storybook/scripts/run-verify.py` + 同目录 `save-excerpt.py`。
- **HEAD 侧对照（V1 / V2 / §8 制度成本）的复现口径**：这些数字来自一次性 A/B 脚本，**未入库**（判据是
  「跑完即弃、结论已逐条落到本文」）。要复核就自己开一个 HEAD worktree（`git worktree add
../ga-head HEAD`），两侧分别跑：
  `npx vitest run src/worker/pool.test.ts --reporter=basic`（交替各 3 轮摊平机器负载，读
  `pool.test.ts (15 tests …) NNNNms` 与 `Test timed out in 5000ms`）；
  `npx tsc --noEmit -p tsconfig.test.json`（比报错**集合**，键 = 文件 + 错误码 + 消息前 60 字符，
  行号不进键 —— 本批插行会让行号位移，按行号比会得到假的「新增」）。
  §8 那句「HEAD 版 `tally-adrs.mjs` 见 025 必 FAIL」的实证做法不同：把 `git show HEAD:` 的脚本
  原样写到**同目录**的临时文件再 `node` 它（该脚本按自身位置推导仓库根，换个目录跑语义就变），
  跑完删除。
  ⚠ 用 worktree 而**不是** `git stash`：stash 会动到本批未提交的工作树，风险不对称。

## 13. Risks

- **RSK-IMP-017**（全仓格式化淹没 review）：**主动规避** —— 未跑 `npm run format`，
  只对本批触碰的 28 个文件跑 `prettier --write`，并逐行核对 prettier 想改的行**全部**落在我新增代码上。
  ⚠ **本批一次实际违反与回滚**：收尾时对 `CHANGELOG.md` 跑了 `prettier --write`，而该文件在 HEAD 上本有
  50 行不合规 —— 于是 diff 里混进 **50 行与本批内容无关的纯格式重排**。量化方法（可复用）：
  对 `git show HEAD:` 的原文单独跑一次 prettier 得到「纯格式行集合」，再与工作树逐行按位置对齐比对，
  落进该集合的即为 churn；据此**逐行还原**这 50 行后，`git diff --numstat` = **`154 0`**
  （154 行本批新增、零删除），V8 的尺子也回到 `50 = HEAD 50`。教训：**markdown 的 `--write` 不是无害操作**，
  动手前先用 V8 的尺子量 HEAD 侧基线，动手后必须复测 diff 的行数构成。
  环境侧事实：Windows 工作树 `format:check` 不合规文件数 本批 **250** < HEAD **273**，
  差异成因为 `core.autocrlf=true` 且无 `.gitattributes`，叠加 `.prettierrc` 的 `endOfLine: "lf"`
  （同一内容仅换行尾实测：LF 副本 `--check` exit=0 / CRLF 副本 exit=1）—— 新登记 **TD-021**，非本批引入。
- **RSK-IMP-020**（拿 determinism 冒充视觉证据）：**已闭合** —— V6 的浏览器侧证据已留存并可重跑，
  「外观生效」不再只有 node 侧结论。仍须警惕的是口径本身：`shotPair` 的差值只在
  「两个 iframe 同块取值」时才可归因，分开采会把动画相位当结论；且**同块只保证同次内可比**，
  跨次重跑基线侧绝对值仍会漂（V6 的五次实测，且第 4、5 次又摆回第 1 次的值）。
  该口径写进证据目录 README 与 `verify-render.mjs` 注释。
- 新增：**storybook 侧类型错误不会被任何 CI 门禁拦住**。`storybook/tsconfig.json` 不进 ci.yml，
  stories 又由 vite 转译（不做类型检查），所以本批 `pickAppearance()` 里对 readonly 字段的赋值
  （3 条 TS2540）直到手工 `tsc -p storybook/tsconfig.json` 才暴露 —— 修法是沿用
  `normalizeAppearance` 的 `-readonly` 同型写法（`src/domain/appearance.ts:93`）。
  候选入技术债登记，待 G-2 复核决定是否给 storybook 加一条独立 typecheck 门禁。
- **RSK-IMP-019**（preset 三处同步，漏改无编译错误）：第一批把 `preset.material` 保持未接，
  正是为避免在**没有编译期护栏**的情况下引入第三处需要同步的语义。第二批接入后该风险**转为已承担**：
  「preset 声明的颜色」与「builder 硬编码调色板」两套真相并存，谁生效由 `resolveAppearance` 的
  投影范围决定 —— 漏改一个 builder 不会有编译错误，只会让该 preset 悄悄退化成单色（§8 负面）。
  缓解：投影规则集中在**一个模块**、测试直接断言「声明值原样落到落笔参数」
  （`src/preset/material-appearance.test.ts` 10 例 + 浏览器侧 V9），未投影字段在 docstring 与
  GAP-007 里显式列出。
- 新增：**接口新增必需方法的外部实现方破坏**（§9）→ 缓解为 MINOR + 文档标注 + MR2 复议 optional 化。

## 14. Review Conditions

- 触发重审：① M1-16/M2-01 接 `preset.material` 时（§6.4 的偏离被闭合或再次延后）；
  ② M8-08 版本冻结前（`resetAppearance` 的接口形状裁决）；③ 出现第二个「与语义量纲不同」的
  参数族时（是否再开第三条通道，还是把 `domain` 契约泛化为参数族注册表）。
- 状态历史：本 ADR 由 **Proposed → Accepted（同批）**：方案经用户在 AskUserQuestion 中选择
  「全链路接线（推荐）」授权，其选项原文含「stage 支持注入配置 + `GenerativeArtConfig` 新增 `appearance`
  - `update()` 生效 + `MaterialConfig` 补 `lineWidth`，默认值不变以保像素一致性，同步更新公共 API 快照」
    —— 六项承诺在第一批全部落地；当时**唯一未落地项是三级优先级链的中间级**，按 §6.4 单独登记并请求复核。
    **第二批**：用户批准「现在就全量接入」，该偏离已关闭（§6.4）；代价是 §3 C1 的改写与
    §10 MR1 的 golden 滚动待办，两者都已如实登记而非默默承担。
- 单批准人偏差：本仓库单一维护者，GAQ-13-01 §6.1 的「提出/批准/验证主体分离」未满足，
  如实披露，待 G-2 复核。

## 15. References

- `docs/baseline/2026-12-09/public-api-inventory.md:5` —— E-3 派生数据口径（逐符号带类别与声明位置）
- `docs/baseline/2026-12-09/public-api-inventory.md:7` —— 权威回归护栏 `src/public-api.snapshot.test.ts`
- `docs/baseline/2026-12-09/public-api-inventory.md:14` —— `.` 入口基线 376 符号（本批 total 592 → 598）
- `docs/baseline/2026-12-09/dependency-graph.md:8-9` —— E-2 图定义（节点 = `src/<top-dir>`，同目录引用不计），
  §6.3 声明位迁移的裁决依据
- `docs/baseline/2026-12-09/03-lint-format-report.md:13-14` —— lint / format 基线原始退出码
  （`format:check` 自 M0 起即非 0），§13 的 Windows 侧对照以之为参照
- `docs/baseline/2026-12-09/04-test-report.md:70-95` —— §5 零覆盖链路清单（§6.2 两处改动落在此列，
  故依 ADR-IMP-024 §10 MR3 先补测试）
- `docs/baseline/2026-12-09/evidence/E-3/derived/public-api.json` —— 本批 ADDED/REMOVED 的一手机器输出
- `docs/baseline/2026-12-09/evidence/tools/tally-adrs.mjs:166-178` —— 编号连续性校验（本批改为按实际最大编号推导）
- `docs/baseline/2026-12-09/evidence/M1-appearance/README.md` —— V6 浏览器侧证据的口径、文件清单与坑
- `docs/baseline/2026-12-09/evidence/M1-appearance/collect-runtime.js:19`、`:34` —— 按钮路径复现的两个前提：
  `EVID` 必须是绝对路径（run-code 的 VM 没有 `process.cwd()`）、颜色阈值 45 而非 60
- `src/domain/appearance.ts:14-16`、`:38`、`:71`、`:90`、`:63` —— override-not-default 契约、`BlendMode` 声明位、
  `DEFAULT_APPEARANCE`、`normalizeAppearance`、域内 `blendMode: string` 的取舍
- `src/scene/appearance-override.ts:32`、`:77` —— 仅 stroke 命令受 `lineWidth`、同实例返回的零分配约定
- `src/color/stage.ts:39`、`:47`；`src/material/stage.ts:24`、`:34`、`:37` —— 构造期注入与默认常量保留
- `src/css/parser.ts:58`、`:68`、`:155` —— 分表、`APPEARANCE_VARIABLES`、`hasChanged` 缺陷修复
- `src/material/color.ts:100`、`:192` —— `interpolateOKLab` 走 `parseCSSColor`、`isParseableCSSColor` 网关
- `src/core/types.ts:34`、`:91`、`:152-161`；`src/core/runtime.ts:123`、`:188`、`:304`、`:350` ——
  公共入口、`buildScene` 参数收窄、`resetAppearance`
- `src/adapter/auto/index.ts:31`；`src/scene/semantic-scene.ts:63`、`:70` —— 声明式入口与 DAG 透传
- `src/preset/built-in.ts:33-45`、`:89-101` —— FLOW / AURORA 的 `material` 声明值样本
  （§6.4 投影的一手输入；60/60 preset 无一声明 `lineWidth` 与 `color.secondary`）
- `src/preset/material-appearance.ts:42`、`:70` —— 投影范围与颜色对的不对称合并规则
- `src/core/runtime.ts:36`、`:173` —— 单点解析（`resolveAppearance`）与两条路径同源喂入
- `src/scene/appearance-override.ts:35`、`:56` —— `hasOverrides` 不看 `colorSecondary`、
  `colorEnd = colorSecondary ?? color` 造成的单色退化
- `storybook/scripts/verify-render.mjs` 的 `strokeStyleProbe` —— 落笔参数口径（V9）
- `docs/baseline/2026-12-09/evidence/M1-preset-material/README.md` —— V9 的口径、复现与如实披露
- `tests/visual/golden/index.json` —— 覆盖 golden 需审批、禁止用 `--update-snapshots` 掩盖回归
- `src/material/types.ts:33`、`:67` —— `lineWidth` 的消费者现状、`BlendMode` re-export
- `docs/adr/ADR-IMP-012.md` §6 / §10 —— 契约所有者与文件位置解耦的先例
- `docs/adr/ADR-IMP-016.md` §6 —— `RenderScene` 是命令权威（决定 legacy 覆盖只能落在它上面）
- `docs/adr/ADR-IMP-024.md` §6.3、§10 MR3 —— 冻结清单与「先补测试」准入前提
- `docs/registers/architecture-gaps.md` GAP-007 / GAP-001 —— 死配置登记与本批进度
- `docs/registers/technical-debt.md` TD-008 / TD-019 / TD-021 —— 超时抖动同口径新实例、
  builder 常量、`core.autocrlf` EOL 漂移
- `docs/IMPLEMENTATION_PLAN.md:499` —— R-04 零覆盖定性（禁止无护栏改动的来源）
