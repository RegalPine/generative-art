# tests/visual/golden — Golden Image Store (M7-07)

视觉回归基准图像的存放目录。布局约定 `golden/<backend>/<dpr>/<fixtureId>.png`，
`index.json` 记录 `fixtureId + inputHash + 生成环境`。

- 本目录在 M7-01 **仅占位**，不产出任何 Golden 图像。
- 纪律（GAQ-12-03 §20）：禁止未经审批覆盖 Golden；原始证据不可被静默替换。
- 实现归属：M7-07（比较器 + 容差策略 + 更新审批），门禁转阻塞归属 M7-11。

详见 `docs/testing/FIXTURE_GOVERNANCE.md` §4。
