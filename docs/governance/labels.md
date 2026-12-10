# 标签词表（M0 / F-5 / M0-12 / T0-16）

- 权威来源：`docs/writing-block (94).md` **§11.3 标签治理**（GAQ-12-02）。
  原文写出 **16 个反引号标签字面量**，其中 `phase:m0 ～ phase:m8` 与 `priority:p0 ～ priority:p3`
  为**范围写法**，展开后共 **25 个**标签 = phase 9 + priority 4 + type 4 + area 6 + status 2
  （`docs/writing-block (94).md:809-830`）。
- 交叉引用：`docs/adr/ADR-IMP-020.md` §6 第 3 条（ID 空间分工）、
  `docs/governance/wp-tracker.md`（状态表）、`.github/ISSUE_TEMPLATE/wp-task.md`
- 原则（§11.3 原文）：**「标签应保持有限和稳定，复杂分类优先使用 Project 字段。」**

## 0. 与规范原文的关系（先说偏差，避免误读为「规范就这么写的」）

§11.3 只给了**标签名清单**，未给语义定义、未给取值域来源约束。本文件做三件事：

1. 给每个规范标签补上**可判定的定义**（依据 `src/` 实际目录，见 §1 的 `area:*` 表）；
2. 补 **6 个扩展标签**，因为按 §11.3 原样建标签，PLAN §19 的 18 个任务里
   **有 9 个**（6 `build` + 2 `analysis` + 1 `release`）无法用 `type:*` 表达（映射缺口见 §3）；
3. 把扩展标签标注为**待批准提案** —— 它们需要 (a) GAQ-12-02 §11.3 的修订或 (b) G-2 判定接受，
   在两者之前**仅用于本地 tracker**，不得视为已生效的规范词表。

## 1. 规范原样（§11.3，14 条显式 + 2 条范围 = 展开 25 个）

### `phase:*` —— 阶段（取值域权威源见 §4 注）

`phase:m0` `phase:m1` `phase:m2` `phase:m3` `phase:m4` `phase:m5` `phase:m6` `phase:m7` `phase:m8`

定义：该 Issue **交付所在的迁移阶段**，不是「预计开始时间」。
阶段名取 `docs/writing-block (95).md:591-599`（GAQ-12-03 §8 矩阵）：
M0 工程基线 / M1 Runtime 与六层语义 / M2 Scene Model 与 Render Graph /
M3 Renderer 与输出一致性 / M4 Worker 与资源管理 / M5 性能与视觉质量 /
M6 Extension 与 Framework Adapter / M7 完整质量验证体系 / M8 产品工程与 NPM 发布。

### `priority:*`

`priority:p0` `priority:p1` `priority:p2` `priority:p3`

定义与登记册 `priority` 字段同词表（`docs/registers/architecture-gaps.md` §0；
GAQ-13-02 §7.2）。⚠ §11.3 含 `p3`，而现有 GAP 登记册**实测只出现 P0/P1/P2** →
`priority:p3` 保留但当前零使用，不得为凑数而滥用。
复算口径（不抄数字，依 `wp-tracker.md` §6 规则 5 与 GAP-056）：
`node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` 的「优先级」行，
于 `e418818` 实测为 `{"P0":22,"P1":27,"P2":7}`，合计 **56 = 登记册条数**、无 P3。
（本节原先写死 `{"P0":22,"P1":27,"P2":5}` —— 那是 GAP-055/056 入库**之前**的瞬时值，
已随登记册增长过期，正是 GAP-056 描述的失效类，故改为命令 + 锚点 commit。）

### `type:*`（规范内 4 个）

| 标签                  | 定义                                         |
| --------------------- | -------------------------------------------- |
| `type:architecture`   | 影响模块边界、依赖方向、数据模型的决议或盘点 |
| `type:implementation` | 改动 `src/**` 的生产代码实现                 |
| `type:testing`        | 新增/调整测试、测试分层、测试配置            |
| `type:documentation`  | 文档、索引、README、登记册内容               |

### `area:*`（规范内 6 个）

| 标签            | 定义（本文件补，非规范原文）                                   |
| --------------- | -------------------------------------------------------------- |
| `area:runtime`  | `src/core/`（Runtime、生命周期、语义配置归一化）               |
| `area:scene`    | `src/scene/` 及 Scene Model / Snapshot / ChangeSet             |
| `area:renderer` | `src/renderer/`（含 Canvas2D / WebGL / WebGPU / Offscreen）    |
| `area:worker`   | `src/worker/`（protocol / manager / field / motion）           |
| `area:adapter`  | `src/adapter/`（React / Vue / Web Component / auto）           |
| `area:quality`  | 视觉与质量体系（`src/benchmarks/` 的视觉部分、M5/M7 评价体系） |

### `status:*`（规范内 2 个）

| 标签                  | 触发条件（必须同时写进 Issue 正文）                            |
| --------------------- | -------------------------------------------------------------- |
| `status:blocked`      | 存在**本仓库外**的依赖未完成，无法继续；须写明阻塞方与解除条件 |
| `status:needs-review` | 交付已提交，等待验收责任人判定（对应 §8.3 的 ⑤⑥，见 G-2）      |

## 2. 扩展提案（6 个，M0 实测必要）

| 标签              | 为什么必须加                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `type:build`      | PLAN §19 有 **6 个**任务类型是 `build`（依赖安装、四项基线、CI），映射到 `implementation` 会丢失「不改生产代码」这一关键信息     |
| `type:analysis`   | PLAN §19 有 **2 个** `analysis` 任务（依赖图、API 盘点）；它们既非 architecture 决议也非文档                                     |
| `type:release`    | PLAN §19 有 **1 个** `release` 任务（T0-08 包元数据）；与 `build` 不同，它需**外部发布决策**                                     |
| `area:packaging`  | `package.json` / `exports` / `files` / `sideEffects` / `tsup` / `dist` —— M0-04 与 T0-05～T0-08 的主战场，6 个规范 area 均不覆盖 |
| `area:docs`       | `README.md`、`docs/**` 本体（M0-09、M0-10）                                                                                      |
| `area:governance` | 登记册、ADR、Issue 模板、tracker、CI 门禁（M0-07/08/11/12/13/14）                                                                |

⚠ 未加 `area:preset` / `area:performance` / `area:css` / `area:plugin` / `area:marketplace`：
§11.3 明确「复杂分类优先使用 Project 字段」。这些目录归属通过 tracker 的
**「映射 WP / 步骤」列 + `docs/registers/architecture-gaps.md` 的 `affectedPackages`** 表达，
不再增加标签基数。

## 3. 映射缺口证据（可复跑）

```
$ awk '/^\| T0-/{split($0,a,"|"); print a[4]}' docs/IMPLEMENTATION_PLAN.md | sort | uniq -c
   6  build          ← §11.3 无对应 type
   3  documentation  ← 有
   3  architecture   ← 有
   2  testing        ← 有
   2  analysis       ← §11.3 无对应 type
   1  release        ← §11.3 无对应 type
   1  implementation ← 有
```

即 **PLAN §19 使用 7 种类型，GAQ-12-02 §11.3 只定义 4 种** → **9/18** 个任务的类型无法直译。
两份文件都是既有权威源且互不一致，本批**不擅自统一**，而是加扩展标签 + 本节留证，
交由 **G-2** 判定「改规范」还是「改 PLAN §19 词表」。

## 5. ⚠ 与 ADR-IMP-020 **MR2** 的词表冲突（须 G-2 裁决）

两份权威源对 `phase` 给出**不同取值域**：

| 来源                                                | 原文                                           | 语义                 |
| --------------------------------------------------- | ---------------------------------------------- | -------------------- |
| `docs/writing-block (94).md:813`（GAQ-12-02 §11.3） | `phase:m0` ～ `phase:m8`                       | **迁移阶段**（9 个） |
| `docs/adr/ADR-IMP-020.md:150-151`（MR2）            | Issue 模板的 `phase` 标签词表取 `M0-01..M0-14` | **工作包**（14 个）  |

二者不是同一维度：`phase:m0` 与 `M0-12` 无法互相表达（一个 WP 属于一个阶段，
一个阶段含多个 WP）。**本批不擅自统一**，采取的可行处置是：

- `phase:*` 继续表示**迁移阶段**（保持 §11.3 语义，也与登记册「关联阶段」列的 `M[0-8]` 词表一致，
  见 ADR-IMP-020 §10 对 `M[0-8]` 校验的说明）；
- **工作包维度**改用 Issue 标题前缀 `[M0-NN]` + 模板内的 WP 勾选清单
  （`.github/ISSUE_TEMPLATE/wp-task.md` §Objective），其词表恰为 MR2 要求的 `M0-01..M0-14`；
- 即 MR2 的**目的**（Issue 可唯一定位 WP、且模板链接 ADR §6 映射表）已满足，
  但其**字面手段**（作为 label 维度）与 §11.3 冲突 → 记为待批准偏差。

**建议 G-2 判定**：把 MR2 改写为「WP 维度以标题前缀 + checklist 表达，`phase:*` 保留为阶段维度」，
或在 §11.3 增补 `wp:M0-NN` 标签组。二者都能消除冲突，选哪个属规范治理决策，不由执行者代定。

## 6. 创建与治理

- 远端标签创建需要仓库写权限（HTTPS/PAT）。M0 期间若不可用，**本文件即为词表权威**，
  tracker 用文本状态列而非远端 label（见 `wp-tracker.md` §4）。
- 变更规则：新增/删除标签必须同时 (a) 更新本文件的规范来源行号，(b) 在
  `docs/registers/architecture-gaps.md` 或 ADR 中登记理由，(c) 不批量重打历史 Issue 标签。
