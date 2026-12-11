# M1 `preset.material` 第三级接入 · 浏览器侧证据（ADR-IMP-025 §6.4 / §12 V9）

采集日期：2026-12-11 · 环境：Windows 24H2 / storybook dev 11.0.3（`npm run storybook`，端口 6006）/
Chromium（playwright-cli 0.1.7）· 后端一律解析为 Canvas2D（GAP-005 处置）

## 结论

三级优先级链的中间级**已生效**：默认格现在画的就是 `preset.material` 的声明值，
用户 `appearance` 仍然逐字段胜出。

| 格                                 | 路径                   | 落笔参数（实测，非平均色）                                            |
| ---------------------------------- | ---------------------- | --------------------------------------------------------------------- |
| flow 默认                          | pipeline（stage 注入） | `strokeStyle='#4488cc'`、`composite='source-over'`、`stroke()` 600 次 |
| flow + `appearanceColor:#ff6b35`   | pipeline               | `strokeStyle='#ff6b35'`（用户胜出）                                   |
| aurora 默认                        | legacy（末端 shim）    | `fillStyle='#44cc88'`、`composite='screen'`、`fill()` 176 次          |
| aurora + `appearanceColor:#ff6b35` | legacy                 | `fillStyle='#ff6b35'`（用户胜出）                                     |

声明值与实测值**逐字符相同**（`#4488cc` / `#44cc88` / `normal`→`source-over` / `screen`），
这正是本批与 M1-appearance 的口径差别：那一批只需证明「画面变了」，这一批必须证明
「变成的就是声明的那个值」。

`appearanceProbe` 的六对 `shotPair` 在本批代码上仍全部「改变」（主色、线宽、第二色、
blendMode、非 hex 颜色、legacy 覆盖），即中间级接入**没有**吃掉用户覆盖。

## 口径：为什么读落笔参数而不是平均色

`fingerprint()` 的 `mean` 是 lit 采样的平均色，会被 glow、透明度与背景混掉 —— 它能说明
「变了」，说不出「变成了声明的那个值」。因此本批新增 `strokeStyleProbe`（见
`storybook/scripts/verify-render.mjs`）：在已出图的 story iframe 里包一层
`CanvasRenderingContext2D` 的 `stroke` / `fill` / 两个渐变工厂，采样 700ms 后还原原型，
记录**实际落到画布**的 `strokeStyle` / `fillStyle` / 渐变色标 / `lineWidth` /
`globalCompositeOperation`。

三个必须做对的细节（都踩过）：

1. **等出图之后再挂钩**：第一帧在 `load` 前后就画完了，先挂钩会漏采（`calls=0`）。
2. **必须同时包 `fill` 与渐变工厂**：legacy 的 band / points 类 preset（aurora）走的是
   `fill()`，只包 `stroke()` 会得到「无落笔」的假结论（首版实测 `calls=0`）；且
   `colorEnd` 存在时 `fillStyle` 是 `CanvasGradient`，`String(gradient)` 只会得到
   `[object CanvasGradient]`，所以色标必须在 `addColorStop` 上取。
3. **必须还原原型**：不还原会污染同一页面后续所有 probe（它们共用 iframe 的 realm）。

线宽实测为 `[1.2000000476837158, 5.199999809265137]` —— 即 glow 段
`baseWidth + glowIntensity * 0.5`（1.2 + 8×0.5 = 5.2）与 core 段 `baseWidth`（1.2），
float32 读回误差是画布 API 自身的，不是引擎算错。

## 文件

| 文件                        | 内容                                                                    |
| --------------------------- | ----------------------------------------------------------------------- |
| `verify-report-excerpt.txt` | `python storybook/scripts/run-verify.py` 全量报告（**可重跑**）         |
| `save-excerpt.py`           | 从 `storybook/.verify-report.txt` 另存本目录摘录（报告本体 gitignored） |

与 `M1-appearance/save-excerpt.py` 的差别：那份只留 seed + 外观两段；本批结论依赖
「**默认格本身**变了」，所以渲染抽查段（flow / aurora 的基线格）必须一起留存，否则只能看到
「覆盖仍然生效」，看不到「中间级生效」。

## 复现

```text
npm run storybook                       # dev server，端口 6006
playwright-cli open http://127.0.0.1:6006/
python storybook/scripts/run-verify.py  # 产出 storybook/.verify-report.txt
python docs/baseline/2026-12-09/evidence/M1-preset-material/save-excerpt.py
```

## 如实披露（本批的代价，不是副作用）

1. **默认渲染不再逐字节不变**。这是「现在就全量接入」这个裁决的直接后果，与 M1-appearance
   批次的「默认值零行为变更」承诺互斥 —— 该承诺在本批被**主动放弃**，ADR-IMP-025 §3 C1 已改写。
   后果落在三处：flow 的派生色 `hsl(210, 70%, …)` 被 `#4488cc` 取代、flow 的
   `DEFAULT_FLOW_BLEND_MODE = 'screen'` 被 preset 声明的 `normal` 取代（实测
   `composite='source-over'`）、其余 59 个 preset 的 builder 调色板被各自的声明色取代。
2. **legacy 路径的渐变被抹平为单色**。`src/scene/appearance-override.ts:56` 的规则是
   `colorEnd = appearance.colorSecondary ?? color`，而 60/60 内置 preset **无一声明**
   `material.color.secondary` ⇒ 所有带 `colorEnd` 的 builder 输出现在都退化成单色
   （实测 aurora `gradientStops=[]`）。视觉丰富度下降是**事实**，不是待办：
   `material.gradient.stops` 仍是死配置，接它属于另一个批次。
3. **`tests/visual/golden/canvas2d/dpr1/*.png` 已陈旧**（flow 53422 B / mesh 79470 B /
   waves 762 B）。本机 `tests/node_modules` 不存在，该 spec 跑不起来；`index.json` 明确写着
   「Overwriting goldens requires approval (GAQ-12-03 §20); `--update-snapshots` must never
   be used to mask a real regression」。因此本批**只登记、不重生成** —— 视觉基线滚动需要在
   获批环境里单独做。
4. **投影范围刻意收窄**：`opacity` / `gradient` / `glow` / `blur` / `grain` / `noise` /
   `depth` 仍只声明未消费（GAP-007 未闭合部分）。`src/preset/material-appearance.ts` 的
   docstring 写明了不投影的理由：appearance 通道没有这些字段，在这里凭空发明会静默加宽公共契约。
5. **一个语义边界（对内置零影响）**：`hasOverrides()`（`appearance-override.ts:35`）不看
   `colorSecondary`。若某个**第三方** preset 只声明 `material.color.secondary` 而不声明
   `color.value`，legacy 路径会因「没有任何可覆盖项」而整体跳过。60 个内置 preset 全部
   声明 `color.value`，故本批实测不受影响；登记在此以免下一个接 `secondary` 的人踩坑。

## 与 M1-appearance 证据的关系

`M1-appearance/` 的**默认侧**数字（`45,135,215` / `48,138,222` / `73,191,118` 等）采集于
`preset.material` 接入之前，现已**过期**：那时的默认格画的是 builder / stage 的硬编码色。
该目录的**覆盖侧**数字（`255,97,39` / `255,102,52` / `hit=253,562`）仍然有效，因为用户
覆盖的优先级没有变。目录顶部已加同样的注记。
