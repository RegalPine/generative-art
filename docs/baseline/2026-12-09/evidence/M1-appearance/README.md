# M1 外观批次 · 浏览器侧证据（ADR-IMP-025 §12 V6 / §10 MR4）

> ⚠ **本目录的「默认侧」数字已过期**（2026-12-11，`preset.material` 第三级接入之后）。
> 采集时默认格画的是 builder / stage 的硬编码色；现在默认格画的是
> `PresetSchema.material` 的声明值（flow `#4488cc` / aurora `#44cc88`），所以下文
> `45,135,215`、`48,138,222`、`73,191,118`、`62,142,218` 这类**基线侧**数值只描述
> 接入前的世界，不得再当回归参照。**覆盖侧**数字（`255,97,39` / `255,102,52` /
> `hit=253,562` / 线宽四步墨迹像素）仍然有效 —— 用户 `appearance` 的优先级没有变。
> 现行默认侧证据见 `../M1-preset-material/`（落笔参数口径，能逐字符对上声明值）。

采集日期：2026-12-11 · 环境：Windows 24H2 / storybook dev 11.0.3（`npm run storybook`，端口 6006）/
Chromium（playwright-cli 0.1.7）· 后端一律解析为 Canvas2D（GAP-005 处置）

## 结论

三条入口在真实浏览器里都确实改变了画面，且**几何不变、只换外观**：

| 入口                | 载体                                                                     | 实测信号                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 配置对象 / controls | `appearanceColor` + `appearanceLineWidth`                                | 平均色 `45,135,215 → 255,97,39`；墨迹采样 `532 → 659`                                                                                             |
| 实例方法（热更新）  | `art.update({ appearance })`                                             | 线宽 0.6/2/4/10 的墨迹像素 `101675 / 141437 / 185302 / 284777`（单调）                                                                            |
| 声明式              | `--ga-color` / `--ga-line-width`、`data-ga-color` / `data-ga-line-width` | 同页两格对照：无属性格 `mean=48,138,222`（离橙 407）仍是 preset 蓝，带 `data-ga-color` 格 `mean=255,102,51`（离橙 7）、63% 网格采样命中 `#ff6b35` |
| legacy 路径 shim    | 非白名单 preset（aurora）+ 覆盖                                          | 平均色 `73,191,118 → 255,102,52`，几何与「新建实例的 aurora」一致                                                                                 |

表内数字取自**单次运行**；跨次重跑的漂移范围见「复现」节（结论与方向一致）。

`resetAppearance()` 后指纹与初始默认**逐字段相同**（`ink=120544`、`mean=[62,142,218]`、
`hit=[0,0,0,0,0,0]`），即覆盖被完整清回 preset 自带外观，不是「留下一层淡覆盖」。
⚠ 但这条只到 **1024 采样网格**的口径：`01-default.png` 与 `04-after-reset.png` 的 sha256 **不同**
（`a9c10c9a…` vs `22d4f577…`）—— 画面本身在动，逐像素回到初始帧本来就不是可实现的断言，
也别把它写成「像素级回到初始」。

## 文件

| 文件                        | 内容                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------- |
| `verify-report-excerpt.txt` | `python storybook/scripts/run-verify.py` 报告的外观/seed/声明式段（**可重跑**）        |
| `save-excerpt.py`           | 从 `storybook/.verify-report.txt` 另存本目录摘录（报告本体 gitignored）                |
| `collect-runtime.js`        | 热更新按钮路径的取证脚本（在页面里点按钮 + 取指纹），**入库可重跑**                    |
| `collect-runtime.py`        | 上面那个脚本的驱动（run-code 的 VM 不能自己落盘，见「坑」第 4 条）                     |
| `browser-evidence.json`     | 热更新按钮逐格指纹（含噪声地板、每步日志原文、错误路径）＝上面两条的产物               |
| `probe-color-arg.js`        | URL args 色值探针（HUD + 控件 DOM 双读）                                               |
| `probe-color-arg.py`        | 上面那个探针的驱动，**入库可重跑**                                                     |
| `color-arg-probe.json`      | 探针产物（记录 Storybook 11 不认 `!23` 转义，见「坑」第 1 条）＝上面两条的产物         |
| `controls-evidence.json`    | ⚠ 一次性脚本产物，脚本未入库；覆盖已由 `appearanceProbe` 承接（见「复现」）            |
| `declarative-evidence.json` | ⚠ 一次性脚本产物，脚本未入库且**没记自己的颜色阈值**；断言已由 `declarativeProbe` 重做 |
| `01..05-*.png`              | 热更新按钮路径的画布截图（默认 → 四步覆盖 → reset → aurora）                           |
| `10..13-*.png`              | controls 路径（默认 / 主色+线宽 / 第二色+blendMode / rgb+hsl）                         |
| `30..32-*.png`              | 声明式路径（CSS 变量、data 属性、aurora 原生参照）                                     |

## 复现

**外观对照 + 声明式入口（首选，在仓库里）**：`appearanceProbe`（六对 `shotPair`）与
`declarativeProbe`（两格绝对断言）都已收进 `storybook/scripts/verify-render.mjs`，
驱动是 `python storybook/scripts/run-verify.py`。报告本体落在 `storybook/.verify-report.txt`，
按 `storybook/README.md` 的约定是 gitignored 的可重生产物，所以本目录只留摘录，
由 `python docs/baseline/2026-12-09/evidence/M1-appearance/save-excerpt.py` 另存。

**热更新按钮路径（在仓库里）**：`python docs/baseline/2026-12-09/evidence/M1-appearance/collect-runtime.py`
会校验 `collect-runtime.js` 的 `EVID` 绝对路径指向本 checkout，再驱动 `playwright-cli run-code` 重生成
`browser-evidence.json` 与 `01..05-*.png`。换机器复跑要改 `EVID` 那一行。

**色值 URL 探针（在仓库里）**：`python docs/baseline/2026-12-09/evidence/M1-appearance/probe-color-arg.py`
重生成 `color-arg-probe.json`。实测重跑一次，五个变体的 HUD 与存档逐字相同（含 `!23` 那格的
`（跟随 preset）`）—— 这是个**装置**事实，不是引擎事实，但不知道它就会误判「颜色控件没接线」。

**跨次重跑的实测（按钮路径）**：本目录的 `browser-evidence.json` 用入库脚本重跑过一次，
`ink` / `mean` 与首轮**逐字段一致**（`120544 → 185302 / 101675 / 141437 / 284777`，四步线宽值全等，
`resetAppearance()` 后回到 `120544`），只有 `hit` 变了 —— 首轮的一次性脚本用的是较松的颜色阈值，
入库脚本统一到 **45**。所以按钮路径的数字**可以**当回归参照。

**但 `shotPair` 侧的绝对值不能**（另一个口径，别混用）—— 漂移表见本节末尾。

**逐格像素指纹（本目录 JSON 的口径）**：在 story 页里对 canvas 取
`getContext('2d').getImageData()`，统计「墨迹像素数 / 平均色 / 与目标色的曼哈顿距离命中数」。
阈值取 45 —— 60 会把 `#ff6b35` 与 `hsl(20,100%,50%)`（相距 58）混为一谈。

**噪声地板（同实例口径）**：`browser-evidence.json.noiseFloor` 是不做任何操作连取两帧的结果，实测
`ink` 与 `mean` **完全相同**（flow 场景在该口径下不随帧变化），所以**按钮路径**（同一实例逐格点按钮）
的差值可直接归因于外观改动。

**`shotPair` 基线侧的跨次漂移**（同一条命令连跑五次）：

| 采样        | flow 基线格哈希         | `非 hex` 对的基线侧         | `legacy` 对的基线侧          |
| ----------- | ----------------------- | --------------------------- | ---------------------------- |
| 第 1 / 2 次 | `e99b79a8` / `99ddb9a1` | mean `255,97,39`、lit `532` | mean `73,191,118`、lit `920` |
| 第 3 次     | `99ddb9a1`              | mean `255,76,25`、lit `439` | mean `58,188,95`、lit `861`  |
| 第 4 / 5 次 | `99ddb9a1`              | 回到 `255,97,39` / `532`    | 回到 `73,191,118` / `920`    |

`declarativeProbe` 那两格则在第 4、5 次之间**逐字段相同**（`lit=603 / mean=255,100,32 /
hit=253`，`lit=895 / mean=255,102,51 / hit=562`）—— 绝对断言的两侧都稳定，所以它的数字比
`shotPair` 的更硬，但样本只有两次，别当成永久保证。

漂移全部落在**带动画格的基线侧**（采集时刻的动画相位不同），且第 4、5 次**又摆回**第 1 次的值 ——
它不是单调发散，而是来回摆，所以这些绝对值比一般意义的「噪声」更没资格当基线。
而五次运行里六对的**结论与方向逐条一致**（`改变` 6/6 × 5，覆盖侧目标色 `255,0,0` / `255,102,52`
稳定，线宽 lit 单调升）。
因此本目录的摘录与上面表格里的数字是**单次采样值**，只能读作「同次内成对差值」，
不可抄成跨次回归基线；要断言绝对像素一致得用 `src/determinism.test.ts` 那条静态口径。

## 坑（写给下一个取证的人）

1. **Storybook 11 不认 `!23` 转义**。`&args=appearanceColor:!23ff6b35` 会让该 arg 直接丢失
   （HUD「外观」显示 `（跟随 preset）`），而 `&args=appearanceColor:%23ff6b35` 正常。
   `rgb()` / `hsl()` 原样可用（`%` 自己写成 `%25`）。见 `color-arg-probe.json`。
   这不是引擎缺陷，但会让人误判「颜色控件没接线」。
2. **HUD 的「外观」行是控件原值，不是 `normalizeAppearance` 之后的生效值**：
   `appearanceLineWidth:520` 在 HUD 里仍显示 520（引擎侧 clamp 到 [0.1, 512]）。
3. **控制台只有一条 warning**：`Canvas2D: Multiple readback operations using getImageData ...
willReadFrequently`。这是**取证脚本自己**反复 `getImageData` 造成的，不是引擎噪音。
   另有一条 `favicon.ico 404`（首次进 iframe 时），同样与引擎无关。
4. **`run-code --filename` 的 VM 上下文里既没有 `require` 也没有 `process`**（实测
   `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`），所以证据 JSON 只能由脚本 `return`、外层 python 落盘；
   截图走 Playwright 自己的文件写入不受影响。这也是 `verify-render.mjs` 选择「由 dev server 伺服、
   页面内执行」的原因。
5. **`state=unmanaged` ≠ 引擎没接管**。`data-ga-state` 是 storybook 装置（`_art.ts` 的绑定器）写的，
   声明式那两条 story 自己建 DOM 直接调 `autoInit()` / `createGenerativeArt()`，所以没这个属性。
   判断接管看回显的实例数（期望 2）和像素。
6. **回显文本的截断长度是会咬人的口径**。默认只留 90 字符，而 `parseCSSVariables()` 把
   `appearance` 排在八个 intent 键之后 —— 正好被切掉，于是「CSS 解出的配置」这条证据没了。
   声明式段用 `textChars: 700`。
7. **一次性脚本必须当场入库**。本目录的 `controls-evidence.json` / `declarative-evidence.json` 的采集脚本
   在清理临时文件时被删了（且 JSON 里没记自己的颜色阈值，`99.6%` 那种数字从此无法复现）。
   现在的处置是把两条路径收编成 `appearanceProbe` / `declarativeProbe` 与 `collect-runtime.js`，
   两份旧 JSON 只作为**当时那次采集的快照**保留，数字以新口径为准。
