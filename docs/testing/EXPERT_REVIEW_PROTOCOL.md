# M7-10 · Visual Quality Benchmark & Expert Review Protocol

> WP: **M7-10**（`IMPLEMENTATION_PLAN` §13.3）｜规范: GAQ-11-10｜验收: **M7-AC-009**｜优先级 **P1**｜关联 **GAP-020**
> 状态：`in-progress` —— 评价 kernel 已在 `src/evaluation/`（dimensions/scoring/characterization）覆盖；
> **基准集扩充与真人评审执行属人工门控，只有维护者/评审人能推进**（本文件只立协议与记录模板，不伪造评审结论）。

## 1. 目标

为「视觉质量」建立**可复现基准 + 独立于算法专家评审**的评价闭环，避免"覆盖率高但关键 P0 缺失"式质量假象
（GAQ-12-03 §15.3）。评审结论必须绑定证据（被评对象、Commit、构建产物、环境、时间、评分者、完整性）。

## 2. 评价模型（与 `src/evaluation` 对齐，不发明新维度）

复用既有维度词表（VQ-01～VQ-05，见 `src/evaluation/dimensions.ts`）：

| 维度 | 含义 | 客观代理（kernel 已测） | 主观补充（需评审） |
|---|---|---|---|
| VQ-01 | 结构清晰度 | 层次/分布统计 | 视觉分组是否自然 |
| VQ-02 | 色彩和谐 | OKLab 距离 | 情绪/张力是否达意 |
| VQ-03 | 构图平衡 | 质心/留白 | 焦点引导有效性 |
| VQ-04 | 节奏与运动 | 时域方差 | 动效可读性 |
| VQ-05 | 整体美学 | —（不可纯客观） | 专家 1～5 打分 |

> kernel 的 `scoring` 处于 `uncalibrated`（见 `src/evaluation/calibration`），因此**客观分仅作排序线索**，
> 不作为 M7-AC-009 达成证据；达成证据 = 本协议产出的真人评审记录。

## 3. 基准集（分批，先覆盖代表性作品）

- 首批：每 preset 家族取 1～2 个固定 seed 渲染，纳入 M7-07 Golden 子集（`tests/visual/golden/`）。
- 后续按 M5-08/M5-09 能力面稳定情况扩充；**未经审批不得改动既有基准条目**（GAQ-12-03 §20）。
- 每条基准登记：`fixtureId / preset / seed / backend / dpr / 生成环境 / inputHash`（见 golden `index.json`）。

## 4. 评审协议（双盲、可审计）

1. 呈现：对每条基准同时展示 kernel 客观分与匿名渲染图，隐藏算法标识。
2. 打分：≥2 名评审人独立对 VQ-01～VQ-05 打 1～5 分并给出理由；记录分歧（差 ≥2 触发复评）。
3. 一致性：报告评审人间一致度（如加权 Kappa）；不一致项列入待裁决。
4. 归档：评审记录为**原始证据不可覆盖**，落 `docs/baseline/**/evidence/M7-10/raw/`，衍生汇总落 `derived/`。
5. 校准：当样本量足够再议 `scoring` calibration，届时以 ADR 记录口径变更。

## 5. 记录表模板

| fixtureId | 评审人 | 日期 | Commit | VQ-01 | VQ-02 | VQ-03 | VQ-04 | VQ-05 | 理由摘要 |
|---|---|---|---|---|---|---|---|---|---|
| flow-seed20261209 | 〈姓名/匿名ID〉 | YYYY-MM-DD | 〈sha〉 | /5 | /5 | /5 | /5 | /5 | 〈文本〉 |

## 6. 边界与诚实性

- 本切片**不产出**任何真人评分；上表为空模板。缺基准数据集与真人记录时，GAP-020 保持 `in-progress`，
  **不得虚报 `verified`**（GAQ-12-03 §6 诚实性、禁止事项 2）。
- 真人评审的执行、争议裁决、以及对 `uncalibrated` 的放行 = 只有维护者/评审人能推进。
