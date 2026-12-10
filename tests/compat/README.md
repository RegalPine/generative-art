# tests/compat — 兼容性矩阵测试占位（M7-09）

跨浏览器（firefox/webkit）、DPR{1,2,3}、viewport 断点、reduced-motion、GPU 能力等级的矩阵用例落点。
输入矩阵见 `docs/testing/ENVIRONMENT_MATRIX.md`。

- M7-01 仅占位；`tests/playwright.config.ts` 当前只启 chromium（firefox/webkit 注释待此 WP 启用）。
- GPU 相关在 CI 无真 GPU 一律 `not-verifiable + blockedBy RSK-IMP-022`（禁伪造）。
