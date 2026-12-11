# Storybook 工作台（预设画廊 + API 沙盘）

`http://127.0.0.1:6006` —— 60 个内置 preset 与全部集成方式的**可视化对照台**。

它同时是本仓库唯一能一眼看到「真实浏览器里到底画没画东西」的地方：`src/**` 下的测试全部跑在
node 环境（`vitest.config.ts:6 environment: 'node'`），`tests/` 的 Playwright 只做定点断言。

## 快速开始

```powershell
npm run storybook:install   # = cd storybook && npm install（首次必须）
npm run storybook           # dev server，默认 http://127.0.0.1:6006
npm run storybook:build     # 静态导出到 storybook/storybook-static/
```

无头 / CI 用 `npm run dev:ci`（`--ci --quiet --no-version-updates`）。
注意 **Storybook 11 已移除 `--no-open`**，写了会直接 `unknown option` 退出（实测）。

## 为什么是独立子包，而不是 root 的 devDependency

`src/extension/m6.conformance.test.ts:319` 把 root 的 devDependencies **冻结为 9 项**
（M6 裁定 1「零新依赖」，另见 `docs/testing/TEST_ARCHITECTURE.md` §2）。往 root manifest 加
storybook 会让阻塞门禁 `npm run test` 当场变红。所以这里与 `tests/` 同构：自带
`package.json` / `package-lock.json` / `node_modules`，不进 root lockfile，也不进发布清单。

两个连带后果，配置时必须知道：

1. **版本是精确 pin 而不是 caret**。`@storybook/html-vite@11.0.4` 声明 peer
   `storybook@^11.0.4`，而 registry 上最高的 `storybook` 是 `11.0.3` —— caret 区间必然 ERESOLVE。
2. **stories 直取 `src/` 源码而不是 `dist/`**。`.storybook/main.ts` 的 vite alias
   `@engine → ../src` 与 `tsconfig.json` 的 `paths` 必须同义；`viteFinal` 里额外把仓库根加进
   `server.fs.allow`，否则跨子包边界的请求会被 vite 的文件守卫拒掉。好处是改引擎代码即时生效，
   不需要先 `npm run build`。

## 目录

```
.storybook/main.ts        配置：framework/addons/alias/fs.allow
.storybook/preview.ts     layout: fullscreen + storySort 顺序
.storybook/preview.css    舞台与 HUD 样式（深色，避免背景色骗人）
stories/_art.ts           所有 stories 共用的挂载层（见下）
stories/0-start/          入门/最小接入(4) · 入门/交互沙盘(2)
stories/1-integration/    集成方式/web-component(2) · 集成方式/声明式入口(3)
stories/2-performance/    性能与判定/档位与压力(2)
stories/3-gallery/        预设画廊 14 组，共 60 条（脚本生成，勿手改）
scripts/gen-gallery.py    画廊生成器 + `--check` 一致性校验
scripts/verify-render.mjs 浏览器侧取证模块（由 dev server 伺服）
scripts/run-verify.py     取证驱动（playwright-cli），产出 .verify-report.txt
scripts/stop-dev.py       按端口收尾 dev server（Windows 下 netstat + taskkill /T）
```

合计 **73 条 story + 5 个 autodocs 页**。侧边栏顺序由 `preview.ts` 的
`storySort.order = ['入门', '集成方式', '性能与判定', '预设画廊']` 决定。

**autodocs 需要显式装 addon**：Storybook 11 把 docs 拆成了独立包，`meta` 里写
`tags: ['autodocs']` 而不在 `main.ts` 的 `addons` 列出 `@storybook/addon-docs`，
侧边栏不会出现 Docs 页，直接访问 `<title>--docs` 抛 `SB_PREVIEW_API_0009 (NoStoryMatchError)`。
实测未装时 `/index.json` 只有 73 条 story、零条 docs。画廊 14 组**刻意不挂 autodocs**
（`tags: []`）—— 文档页会把整组十几个动画实例同屏挂载，那是噪声不是证据。

## 挂载层 `stories/_art.ts` 必须做对的三件事

1. **延后 `start()` 到一次 rAF 之后**。Storybook 是在 render 函数**返回之后**才把节点插进
   iframe 的 DOM，而引擎用 `canvas.getBoundingClientRect()` 决定 viewport 与 backing store
   （`src/core/runtime.ts:183 updateViewport`）。同步 start 量到 0×0，画布永远空白。
2. **自己回收引擎**。`@storybook/html` v11 只导出类型，没有 React 那样的 unmount 钩子；
   改一次 controls 就新建一个实例，旧实例的 rAF 还在跑。做法：每次挂载前清理
   `canvas.isConnected === false` 的实例，并把生命周期绑到 IntersectionObserver
   （滚出视口 `pause()`，回来 `resume()`）。自带引擎的集成类 story 用 `autoDispose(node, fn)`。
3. **HUD 说真话**。`config.renderer` 经 `resolveSelection(..., 'preferred')` 目前**一律解析为
   Canvas2D**（GAP-005，见 `src/core/types.ts:68-79`）。所以 HUD 并列显示
   `请求后端 / 能力探测 / 档位`，不把请求值当实际值；帧率行叫 **`rAF`** 而不是 `fps` ——
   它数的是页面 rAF 心跳，不是引擎提交帧数。

另外每个受管 canvas 都带 `canvas.dataset.gaState`：`running` / `offscreen-paused` /
`frozen` / `no-frame-loop`。没有这个标记，取证就只能把「引擎本来就不画」和「被 IO 暂停」
混写成同一个「没出图」。

## 本工作台实测出的引擎事实

这些结论都进了 stories 的注释与 HUD，不是推测：

| 事实                                                   | 证据位置                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `animated: false` 时**连第一帧都不绘制**，画布始终空白 | `入门/最小接入 · 静态帧` 左格（`lit=0`，state=`no-frame-loop`）。根源 `src/core/runtime.ts:236`：`start()` 里的 `rebuild()` 只建场景不绘制，`scheduler.start(frame)` 是唯一绘制入口，且公开 API 没有「渲染单帧」的入口。`<generative-art animated="false">` 同理（`src/adapter/web-component/index.ts:495`） |
| 要静态图只能「起循环 → 画一帧 → `pause()`」            | 同故事右格（`lit=399`，state=`frozen`），即 `mountArt(..., { singleFrame: true })`。**M7 的 golden-image 对照只能走这条路径**                                                                                                                                                                                |
| `singleFrame` 不能挂 IntersectionObserver              | IO `observe()` 后的首次回调必然 `isIntersecting: true`，会把刚 `pause()` 的引擎又 `resume()` 回去，「一帧」白冻                                                                                                                                                                                              |
| 换 seed 不一定换画面：多数 preset 与 seed 无关         | `入门/最小接入 · seed 确定性对照`。`flow` 分叉、`hilbert`/`organic` 逐像素相同 —— 与 **GAP-040（51/60 个 preset 与 seed 无关）** 一致。**「seed 不敏感」不等于「不确定性」**，别把它当回归失败                                                                                                               |
| 对比格必须定尺寸                                       | 自适应网格会把最后一格矮 20px，而 viewport 本身是渲染输入，尺寸不同的两格无法下「同图/异图」结论                                                                                                                                                                                                             |

## 取证（功能核验口径）

按仓库规则，浏览器核验走 `playwright-cli` 技能：

```powershell
npm run storybook                      # 另开一个终端
playwright-cli open http://127.0.0.1:6006/
cd storybook; python scripts/run-verify.py
```

报告落在 `.verify-report.txt`（连同其余 `.verify-*` 一起被 gitignore —— 哈希随帧变化，
每次跑都不同，属可重生产物，不是可追溯证据；**要留的结论写进本文件**）。它回答三件事：

1. 抽查的 story iframe 里**到底有没有非透明像素**（32×32=1024 网格采样，`lit` 计数 + FNV-1a 哈希）；
2. 同一条 story 只换 seed，画面是否改变。
3. 只差 `appearance*` args 时画面是否改变（外观通道，2026-12-11 随 ADR-IMP-025 加入）。

**不做**任何性能/画质结论 —— 墙钟结论只认 `docs/baseline/2026-12-09/perf-baseline.json` 的口径。

最近一次实测：`story 73 / docs 5`，抽查 20 条全部有内容，canvas 类全部出图，
唯一 `lit=0` 的格子是「静态帧」左格（`no-frame-loop`，即预期行为），`pageErrors: []`。

外观通道 6 对全部「改变」，且差值方向与字段含义一致（`mean` 看颜色、`lit` 看线宽覆盖）：

| 对照                           | mean                      | lit                             |
| ------------------------------ | ------------------------- | ------------------------------- |
| 主色 `#ff6b35`                 | `45,135,215 → 255,97,39`  | 532 → 532                       |
| 线宽 `8`                       | `45,135,215 → 51,141,218` | **532 → 659**                   |
| 第二色 `#12b886`（已给主色）   | `255,97,39 → 168,144,86`  | 532 → 532                       |
| `blendMode:multiply`           | `45,135,215 → 44,133,215` | 532 → 532（只改合成，不改覆盖） |
| 非 hex `rgb(255,0,0)`          | `255,97,39 → 255,0,0`     | 532 → 532                       |
| legacy 路径（aurora）主色+线宽 | `73,191,118 → 255,102,52` | 920 → 920                       |

⚠ 上表是**单次采样**。同一条命令连跑五次：6 对的结论与方向五次全一致，但**带动画格的基线侧**
`lit` / `mean` 会漂（实测 `非 hex` 对基线 `255,97,39`/532 → `255,76,25`/439 → 又回到
`255,97,39`/532，`legacy` 对基线 `73,191,118`/920 → `58,188,95`/861 → 回到 `73,191,118`/920）
—— 即上面「哈希每次跑都不同」那句话同样适用于聚合值，只是幅度小，而且它不是单调发散是来回摆。
所以本节的数只能同次内成对读，别抄成回归基线；漂移表见证据目录 README。

紧随其后的「声明式入口」段是**绝对**断言（`declarativeProbe`）：`--ga-*` / `data-ga-*` 的值由 story
自己写死、没有对照格，所以只能问「这一格的主色是不是它声明的那个色」，并同格回显 `data-ga-color` /
计算后的 `--ga-color` 作为「因」。这两格的 `lit` / `mean` / `hit` 在第 4、5 次之间逐字段相同。

逐格像素指纹与截图（含 `resetAppearance()` 回到初始指纹、`update()` 线宽单调、声明式两条入口）
留存在 `docs/baseline/2026-12-09/evidence/M1-appearance/`，其 `README.md` 记录了口径与坑。

### 取证脚本踩过的坑（改它之前先读）

- **模块跑在浏览器侧而不是 node 侧**。`playwright-cli run-code --filename=...` 受 daemon 的
  文件根守卫约束（daemon 可能是从别的工程目录起来的），读本仓库路径会被拒；而 dev server 本来
  就会伺服 `/scripts/verify-render.mjs`，同源 `import()` 一行 `eval` 就能跑。
  即便守卫没拦住，`run-code` 的 VM 上下文里**既没有 `require` 也没有 `process`**，
  `import()` 会抛 `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING` —— 所以取证模块自己不能落盘。
- **storybook 的类型错误没有任何门禁会拦**。`tsconfig.json` 不在 ci.yml 里，stories 由 vite
  转译（`esbuild` 不做类型检查），所以 stories/辅助模块写错类型也能照常渲染出来、跑完取证。
  改完这里要手工 `cd storybook; npx tsc -p tsconfig.json --noEmit`（2026-12-11 就是靠这条抓到
  `pickAppearance()` 里 3 处对 readonly 字段的赋值）。
- **args 里的 `#` 只能百分号编码，不能用 `!23`**。Storybook 11 对
  `&args=appearanceColor:!23ff6b35` 直接把该 arg 丢掉（实测 HUD 回落到「跟随 preset」），
  `%23ff6b35` 才有效；`verify-render.mjs` 走 `encodeURIComponent(args)` 所以天然正确。
  在浏览器地址栏手工试色值时务必用 `%23`，否则会误判「颜色控件没接线」。
- **跨 realm 的 `instanceof` 恒为 false**。取证模块住在 manager 页面，被采样的节点属于 iframe，
  `el instanceof HTMLCanvasElement` 一律 false（实测把 9 格全报成 0 canvas）。改用
  `tagName === 'CANVAS' && typeof getContext === 'function'`。
- **必须在 `frame.remove()` 之前采样**。节点脱离文档后 `getBoundingClientRect()` 全是 0×0。
- **iframe 尺寸取 1400×900（真实窗口尺寸）**。`display:none` 会让引擎量到 0×0；拉到 2200 高反而
  把九宫格拉出视口，被 IO 暂停掉而报出一片 `lit=0`。
- **不能固定等待，也不能「一有文本就采」**。固定 `load + 2200ms` 会漏掉首次按需编译慢的 story
  （实测 `螺线族--epitrochoid` 留下 `canvas=0 text=''`）；而文本在 DOM 插入当刻就有，引擎第一帧
  要到下一次 rAF 才提交，采太早会把 `runtime-update`/`auto-init` 误判成空白。所以分两段轮询：
  先等「有 canvas 或有文本」，再等「任一格 `lit>0`」，预算 8s；耗尽仍全 0 才记 blank。
  （`.sb-preparing-story` 节点挂载后仍留在 DOM 里只隐藏，**不能**当就绪信号。）
- **seed 对比必须同源同时刻**。两次 `shot()` 分开采，差值里混着动画相位 —— 实测 hilbert
  （GAP-040 已定为与 seed 无关）会被报成「改变」。所以走 `shotPair()`：两个 iframe 并排，
  两份指纹在**同一个同步块**里取。跨 iframe 复采只作趋势参考，权威证据是
  `入门/最小接入 · seed 确定性对照` 的同页并排格 + `src/determinism.test.ts`。
- **别用 PowerShell `>` 重定向收 JSON**。它会按控制台宽度折行把长 JSON 截断，中文 story id 在
  代码页 936 下还会花屏。所以 id 一律 `encodeURIComponent` 传输、python 侧 `unquote`，
  stdout 由 `run-verify.py` 以 `subprocess` 捕获后自己写 UTF-8 文件。

## 画廊的生成与漂移防护

`scripts/gen-gallery.py` 从两个权威源生成 `stories/3-gallery/*.stories.ts`：
preset 清单取 `src/preset/built-in.ts`，分类与中文名取 `examples/demo.html`。

```powershell
npm run gallery:gen     # 重生成
npm run gallery:check   # 只校验，不一致退出码 1
```

导出必须是静态的 `export const`：Storybook 的 indexer 逐个读导出，用循环动态挂 story 会让
侧边栏与 story id 失去可寻址性（M7 视觉回归要靠 id 定位）。文件名用 ASCII slug，
避免 Windows/CI 上的编码问题。

## 与门禁的关系

- **不进 CI**。`.github/workflows/ci.yml` 的 5 个阻塞步骤（typecheck / lint / format:check /
  test / build）全部围绕 `src/**`（`tests/` 另有自己的 job 与非阻塞 matrix），
  `vitest.config.ts` 的 `include` 也只有 `src/**/*.test.ts`。本目录的任何改动都不会让现有
  门禁变红，也不会改变发布产物（root `package.json` 的 `files` 是 `dist` / `README.md` / `LICENSE`，
  不含 `storybook/`）。
- 本目录自检三件套：
  ```powershell
  cd storybook; npx tsc --noEmit -p tsconfig.json   # stories 类型
  npm run gallery:check                              # 画廊未漂移
  npx prettier --check "storybook/**/*.ts" "storybook/**/*.mjs"   # 在仓库根执行
  ```
  2026-12-11 实测三者全绿（`npm run format:check` 本身对 `src/**` 是红的，见下）。

## 本机门禁现状（与本工作台无关，但会挡你的路）

在这个 Windows 工作区跑 root 门禁时会看到以下失败，**全部与 storybook 无关**
（`git status --short src/` 为空可佐证），如实记录以免被误读成本次改动引入的回归：

- `npm run test` → `src/public-api.snapshot.test.ts` 必然失败：`src/public-api.snapshot.test.ts:26`
  用 `new URL('index.ts', import.meta.url).pathname` 取文件路径，在 Windows 上得到
  `/F:/.../src/index.ts`（多一个前导斜杠），`program.getSourceFile()` 返回 undefined →
  抛「无法加载源文件」。这是 POSIX-only 假设，**未在 `docs/registers/` 登记**。
- `npm run test` → `src/adapter/ssr.test.ts` / `src/worker/pool.test.ts` /
  `src/benchmarks/perf.bench.test.ts` 的墙钟断言随负载抖动（单独跑 ssr 23/23 通过）。
  即已登记的 **GAP-028 / TD-008**。
- `npm run format:check` → `src/**` 273 个文件不符合 `.prettierrc`（本仓库既有状态）。

以上三条需要维护者决定是否登记/修复，不属于「搭工作台」可以顺手改的范围
（`src/` 与治理登记册有自己的评审流程，见 `docs/gates/G0-decision-record.md` §9-①）。
