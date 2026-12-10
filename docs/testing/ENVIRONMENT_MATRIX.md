# M7-01 · 测试环境矩阵（Environment Matrix）

M7-01「测试环境矩阵」子项，同时是 **M7-09 兼容性测试的输入表**。
维度词汇复用既有登记，不新造：`scope` 取 `src/extension/conformance/types.ts:39-40`
（`node-logic | injection-contract | dom-shim | framework-runtime | browser | bundler`）；
后端与维度取 `src/renderer/conformance/types.ts`（`canvas2d|webgl|webgpu` × `order|style|pixels`）；
GPU 能力取 `src/renderer/capabilities.ts`。

## 1. 环境矩阵

| 环境 / 维度 | 状态 | 归属 WP | 关联 GAP / RSK | 依赖决策 |
| --- | --- | --- | --- | --- |
| node（vitest，无 DOM） | **covered**（77 files / 1220 tests，M7-02～03 追加边界/cancel 用例） | M7-02～04、06 扩 | GAP-015 | 无（现状） |
| playwright-chromium | **landed-unverified**（M7-05～09 多 project，本机 13 passed；远端未绿=GAP-022） | M7-07/09 | GAP-015 | `tests/` 子包 `@playwright/test` |
| playwright-firefox | **partial**（`tests/compat` project 已配，经 `PW_MATRIX=1` 仅 main/定时；本机未跑远端未绿） | M7-09 | GAP-015 | CI 矩阵扩展时安装（成本闸门） |
| playwright-webkit | **partial**（同 firefox，`PW_MATRIX` 门控；GH runner 慢 → 非常驻 PR） | M7-09 | GAP-015 | 下载体积/稳定性，仅定时 |
| Canvas2D 真实光栅 | **landed**（getImageData 非空白 + golden） | M7-05/07 | RSK-IMP-022（node stub 不光栅） | 需真浏览器 |
| WebGL 后端 | **not-verifiable**（CI 无 GPU；`tests/contract` 仅测无能力→降级） | M7-05/09 | RSK-IMP-022 | 能力门 skip + 本地/自托管取证 |
| WebGPU 后端 | **not-verifiable**（CI 无 GPU/无 flag） | M7-05/09 | RSK-IMP-022 | 同上，仅测「无能力→优雅降级」 |
| OffscreenCanvas | **landed-unverified**（M7-06 `tests/integration` 真 `OffscreenCanvas` 绘制 + 像素回传，skipIf 降级） | M7-06 | GAP-014 | 字面写 `tests/`（`check-forbidden` 不扫） |
| Web Worker 真实卸载 | **landed-unverified**（M7-06 Blob worker + `structuredClone` 回传） | M7-06 | GAP-014 | 引擎常态接线仍属 M4 决策，非本轮 |
| DPR {1, 2, 3} | **landed-unverified**（M7-09 `deviceScaleFactor` 参数化，backing store 断言） | M7-09 | GAP-015 | chromium 常驻 |
| viewport 断点集 | **landed-unverified**（M7-09 `tests/compat` viewport 断点） | M7-09 | GAP-019 | 与 adapter size 观察联动 |
| reduced-motion | **landed-unverified**（M7-09 `reducedMotion` 确定性首帧） | M7-09 | GAP-015 | `prefers-reduced-motion` 媒体特征 |
| SSR（无 DOM import 安全） | **covered**（node 即无 DOM，`src/adapter/ssr.test.ts`） | M7-04 | — | 现状 |

## 2. 状态词表

- **covered**：该类断言已在对应环境执行且过门禁。
- **landed / landed-unverified**：底座与用例已写；因 GAP-022 远端 CI 从未跑，本地跑通也仅记 `landed-unverified`（不虚报 verified）。
- **partial**：部分维度已证（如 Canvas2D 过、WebGL/WebGPU 未接）。
- **deferred**：排期到具体 WP，本轮不做。
- **not-verifiable + blockedBy**：环境物理不可得（CI 无 GPU），必须显式挂 RSK-IMP-022，**禁止用替身冒充**。

## 3. GPU 能力的诚实边界（RSK-IMP-022）

GitHub `ubuntu-latest` runner 无真实 GPU，软件光栅数字不可比（`docs/registers/risks.md` RSK-IMP-022；
`src/m5-scenarios` 已把 gpu-intensive 标 `not-verifiable`）。因此：

- CI 中 WebGL/WebGPU 一律 `describe.skipIf(!能力)`，只跑「能力缺失 → 明确降级/报错」断言。
- 真实 GPU 证据只能来自本地或自托管 runner，归档为 `docs/baseline/**/{raw,derived}/` 并在矩阵标 `not-verifiable + blockedBy`。
- **不得**为让绿灯而放宽阈值或伪造 GPU 结论（GAQ-12-03 §20）。

## 4. 升级到阻塞门禁的前置条件

`browser-tests` 当前 `continue-on-error: true`（非阻塞）。转正式门禁（M7-11）需同时满足：

1. 远端 CI 首次绿跑达成（GAP-022，**用户授权 push** 后才能证）。
2. Flaky 治理就位（Quarantined 不计 Passed，PLAN §13.7 / §5）。
3. 若要进 root `devDependencies` 统一 `npm ci`，需维护者裁定并出 ADR-IMP-025（打破 M6 零依赖裁定）；否则维持 `tests/` 子包隔离。
