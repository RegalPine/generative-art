# tests/integration — 端到端集成测试占位（M7-04 / M7-06）

真实浏览器下的集成/并发测试落点：Worker + OffscreenCanvas 真实卸载（GAP-014 解除条件）、
Scene→RenderGraph→Renderer 端到端。node 层集成/压力已过（`src/worker/`、`src/pipeline/`）。

- M7-01 仅占位，不写用例。
- 涉及 `new OffscreenCanvas(` 等禁串字面**必须**写在本目录（`src/` 外，`check-forbidden` 不扫）。
