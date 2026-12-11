# Risk Register（E-5 / M0-11）

- 基线 commit：`e3013d6`
- 数据模型：GAQ-12-04 §3.2 `RiskRecord`（`docs/writing-block (96).md:158-222`）
- 评分依据：GAQ-12-04 §16 决策「V1.0 使用 1～5 概率与影响等级的乘积作为初始风险评分」
  （同文件 `:1496`）→ `inherentRiskScore = probability × impact`
- 权威来源分工：**RSK-IMP-001～016** 定义于 `docs/IMPLEMENTATION_PLAN.md` §16（初稿，
  状态一律 `open`、责任人「待 M0-11 指定」）；**RSK-IMP-017～023** 由 M0 计划 E-5 点名新增
- 关联：差异见 → `architecture-gaps.md`；债务见 → `technical-debt.md`；能力现状见 → `capability-matrix.md`

## 0. 字段、词表与评分约定

### 0.1 字段排版约定

每条风险用一个 `####` 小节，`RiskRecord` 的 24 个字段按 6 行压缩表达：

| 行     | 承载字段                                                                     |
| ------ | ---------------------------------------------------------------------------- |
| 分级行 | `category`、`probability`、`impact`、`inherentRiskScore`、声明等级、`status` |
| 范围行 | `phaseIds`、`workPackageIds`、`affectedComponents`                           |
| 处置行 | `responseStrategy`、`mitigationActions`、`contingencyActions`                |
| 监控行 | `triggerConditions`、`monitoringIndicators`                                  |
| 证据行 | `evidenceIds` + `owner`                                                      |
| 叙述行 | `title` / `description`（小节标题即 `title`）                                |

`createdAt` 全表统一为 `2026-12-09`（M0 基线日），`updatedAt` 为 `2026-12-10`（E-5 定稿日）；
`reviewAt` 仅在需复审的条目显式给出，避免噪声。

### 0.2 词表（严格取自规范，不扩展）

- `category`（GAQ-12-04 §3.2，14 值）：`architecture`｜`technical`｜`domain`｜`integration`｜
  `performance`｜`reliability`｜`resource`｜`security`｜`compatibility`｜`dependency`｜`quality`｜
  `delivery`｜`scope`｜`capacity`
- `responseStrategy`（4 值）：`avoid`｜`mitigate`｜`transfer`｜`accept`
- `status`（7 值）：`identified`｜`assessed`｜`treating`｜`monitoring`｜`escalated`｜`closed`｜`occurred`
- 概率/影响 → 数值映射：**低 = 1｜中 = 3｜高 = 5**（跳过 2/4，避免制造不存在的精度）
- 分数 → 等级阈值：**≥25 Critical｜15–24 High｜9–14 Medium｜≤8 Low**

### 0.3 编号约定的偏差（必须记录）

GAQ-12-04 §3.3 建议编号格式为 `GAQ-RISK-{CATEGORY}-{NNN}`（同文件 `:224-237`），
而 `IMPLEMENTATION_PLAN.md` §16 实际使用 `RSK-IMP-{NNN}`。本登记册**沿用 `RSK-IMP-NNN`**，
理由：PLAN 的 16 条编号已被 §6.7 出口条件与多份 ADR 引用，改号造成的引用断裂风险
高于「格式不统一」本身。该偏差已列入 `docs/specs/KNOWN-ISSUES.md`（F-2）待统一处置。

### 0.4 PLAN 声明等级与规范评分矩阵的 5 处不一致

PLAN §16 的「等级」列并非全部可由 概率×影响 推出。按 §0.2 阈值重算后：

| Risk ID     | 概率/影响 | 推导分数 | 推导等级 | PLAN 声明等级 | 处置                               |
| ----------- | --------- | -------- | -------- | ------------- | ---------------------------------- |
| RSK-IMP-005 | 高/高     | 25       | Critical | High          | **保留 PLAN 声明**，此处仅记录差异 |
| RSK-IMP-006 | 高/中     | 15       | High     | Medium        | 同上                               |
| RSK-IMP-015 | 高/高     | 25       | Critical | High          | 同上（M0 已部分缓解，见 §2）       |
| RSK-IMP-022 | 高/中     | 15       | High     | Medium        | 同上（计划 E-5 原文即给 Medium）   |
| RSK-IMP-023 | 高/高     | 25       | Critical | High          | 同上（计划 E-5 原文即给 High）     |

> **不擅自改写他方文档的声明值**：本表只做「声明 vs 推导」并列展示，
> 最终以哪一值为准属 **G-2 Gate 决策**范围。反向证据：PLAN §16 内部同样把
> `高/中` 判为 Medium（006）与 High（012）两种结果，说明声明值本身不自洽。

## 1. 索引表（23 条）

| Risk ID     | 风险（缩写）                                       | 类别          | 概率 | 影响 | 分数 | 声明等级 | 策略     | 状态         | 关联阶段   |
| ----------- | -------------------------------------------------- | ------------- | ---- | ---- | ---- | -------- | -------- | ------------ | ---------- |
| RSK-IMP-001 | 代码与规范差距超预期                               | architecture  | 高 5 | 高 5 | 25   | Critical | mitigate | assessed     | M0～M1     |
| RSK-IMP-002 | 六层定义冲突未冻结致返工                           | architecture  | 中 3 | 高 5 | 15   | High     | mitigate | treating     | M0～M1     |
| RSK-IMP-003 | Runtime 职责继续膨胀                               | architecture  | 中 3 | 高 5 | 15   | High     | mitigate | monitoring   | M1         |
| RSK-IMP-004 | Scene 与 Render Graph 职责混淆                     | architecture  | 中 3 | 高 5 | 15   | High     | mitigate | monitoring   | M2         |
| RSK-IMP-005 | 多 Renderer 行为差异致一致性不达标                 | compatibility | 高 5 | 高 5 | 25   | High     | mitigate | identified   | M3         |
| RSK-IMP-006 | WebGPU / OffscreenCanvas 环境受限                  | compatibility | 高 5 | 中 3 | 15   | Medium   | mitigate | identified   | M3～M4     |
| RSK-IMP-007 | Worker 引入并发与所有权风险                        | technical     | 中 3 | 高 5 | 15   | High     | mitigate | identified   | M4         |
| RSK-IMP-008 | GPU 资源泄漏                                       | resource      | 中 3 | 高 5 | 15   | High     | mitigate | identified   | M3～M4     |
| RSK-IMP-009 | 性能优化过早掩盖架构错误                           | scope         | 中 3 | 中 3 | 9    | Medium   | mitigate | treating     | M5         |
| RSK-IMP-010 | Adapter 重复实现核心逻辑                           | architecture  | 中 3 | 中 3 | 9    | Medium   | mitigate | identified   | M6         |
| RSK-IMP-011 | 视觉评价主观偏差导致错误优化                       | quality       | 中 3 | 中 3 | 9    | Medium   | mitigate | identified   | M5、M7     |
| RSK-IMP-012 | 规范体系过度扩展致交付延迟                         | scope         | 高 5 | 中 3 | 15   | High     | mitigate | monitoring   | 全程       |
| RSK-IMP-013 | 浏览器测试环境不可用或不稳定                       | quality       | 中 3 | 高 5 | 15   | High     | mitigate | treating     | M0、M3、M7 |
| RSK-IMP-014 | 依赖安装 / 工具链问题阻塞基线                      | dependency    | 中 3 | 中 3 | 9    | Medium   | mitigate | **occurred** | M0         |
| RSK-IMP-015 | 发布产物与声明不一致                               | delivery      | 高 5 | 高 5 | 25   | High     | mitigate | treating     | M0、M8     |
| RSK-IMP-016 | 阶段并行导致契约漂移                               | scope         | 中 3 | 中 3 | 9    | Medium   | mitigate | monitoring   | M4～M7     |
| RSK-IMP-017 | 全仓 `prettier --write` 格式 diff 淹没 review      | delivery      | 高 5 | 中 3 | 15   | High     | mitigate | treating     | M0（B-6）  |
| RSK-IMP-018 | `PresetRegistry` 无 `implements`，契约漂移静默通过 | quality       | 中 3 | 高 5 | 15   | High     | mitigate | assessed     | M1-16      |
| RSK-IMP-019 | preset 三处同步，漏改无编译错误                    | architecture  | 高 5 | 高 5 | 25   | Critical | mitigate | treating     | M0～M2     |
| RSK-IMP-020 | 历史 playwright 证据被误当 E4 使用                 | quality       | 中 3 | 高 5 | 15   | High     | mitigate | treating     | M0～M1     |
| RSK-IMP-021 | Node 24 与 tsup8/vitest1.4/eslint8 兼容性未验证    | compatibility | 中 3 | 高 5 | 15   | High     | avoid    | **closed**   | M0（A-1）  |
| RSK-IMP-022 | stub-ctx harness 不触发真实光栅化 → 虚假安全感     | quality       | 高 5 | 中 3 | 15   | Medium   | mitigate | treating     | M0、M3、M5 |
| RSK-IMP-023 | 过早优化 `sample(300)`/shadowBlur/layer sort       | scope         | 高 5 | 高 5 | 25   | High     | mitigate | treating     | M0（F-1）  |

**分布**（脚本 `docs/baseline/2026-12-09/evidence/tools/tally-risks.mjs` 实测，非手写估算）：
见 §4 自检输出。

## 2. 逐条登记（GAQ-12-04 §3.2 全字段）

### 2.1 M0 期间已发生或正在处置（001–004、013–015、019、021–023）

#### RSK-IMP-001 — 现有代码与规范差距较大，重构范围超预期

- category: architecture｜probability: 高(5)｜impact: 高(5)｜inherentRiskScore: 25｜声明 Critical｜status: **assessed**
- phaseIds: M0, M1｜workPackageIds: M0-12（E-1～E-6）、M1-01～M1-16｜affectedComponents: `src/**`（106 生产文件 / 16,408 行）
- responseStrategy: mitigate｜mitigationActions: M0 先完成审计与 Gap 登记（已完成）；M1 采用过渡适配层分批迁移｜contingencyActions: 缩小首批迁移 preset 范围，保留 legacy 路径
- triggerConditions: M1 中任一 WP 的实际改动文件数超预估 2 倍；或适配层需要修改公共类型｜monitoringIndicators: Gap 总数（登记时为 53，M0 期间随实测增至 56，见 `architecture-gaps.md` §1）、能力项不合格率（41/78 = 52.6%）、每 PR 的基线回退次数
- evidenceIds: `architecture-gaps.md` §1（56 条，口径锚当前 HEAD；登记时为 53 条）；`capability-matrix.md` §4；`module-inventory.md`；`dependency-graph.md`｜owner: 架构负责人
- description: PLAN 初稿假设差距「较大」但无量化。M0 已把它变成可核对的数字：**56 条 Gap**
  （Critical 5 / High 26 / Medium 23 / Low 2；`tally-gaps.mjs` 实测，登记时首值为 54 条）、**78 项能力中 41 项不合格**、**8 个整目录共 4,985 行（30.4%，行数口径锚 `5b35032`，格式化后重算 29.1%，见 GAP-056）
  从未接入运行时**。风险因此从"未知规模"转为"已知且可分批"，故状态由 `identified` 升为 `assessed`。
- 残余：数字已确定但 M1 的 16 个 WP 仍未逐项估工，故不标 `treating`。

#### RSK-IMP-002 — 六层定义冲突未及时冻结导致返工

- category: architecture｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: **treating**
- phaseIds: M0, M1｜workPackageIds: M0-08（F-6 / ADR-IMP-009～012）｜affectedComponents: `src/field`, `src/composition`, `src/material`, `src/renderer`
- responseStrategy: mitigate｜mitigationActions: M0 强制完成 ADR-IMP-009～012｜contingencyActions: 冻结最小契约，争议项延后
- triggerConditions: ADR-IMP-009 在 M0 未定稿；或 M1 期间出现第 3 套六层定义｜monitoringIndicators: `GAP-008` 状态（现 `analyzing`）、ADR-IMP-009 是否 `Accepted`
- evidenceIds: `architecture-gaps.md` GAP-008；`capability-matrix.md` §2 GAQ-00/§2 GAQ-02；计划 F-6 条目｜owner: 架构负责人
- description: GAQ-00-01 §4.4 旧六层含 `Renderer`，GAQ-01-07 新六层含 `Pattern/Layout/Color`，
  而仓库实际目录是 `field/composition/material` —— 三套命名并存，M1-03/04/06 无归属定义。
- **M0 实况**：ADR-IMP-009 属 F-6 待办，**尚未定稿**，因此本风险仍在处置中而非关闭。

#### RSK-IMP-003 — Runtime 职责继续膨胀

- category: architecture｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: **monitoring**
- phaseIds: M1｜workPackageIds: M1-15（场景构建函数拆出）｜affectedComponents: `src/core/runtime.ts`
- responseStrategy: mitigate｜mitigationActions: 明确模块边界与依赖方向检查（C-5 ESLint 守卫已建）；契约先行｜contingencyActions: 拆分 Runtime 职责并回迁到领域层
- triggerConditions: `runtime.ts` 行数重新超过 M0 基线；或新增第 61 个 `case` 分支｜monitoringIndicators: `runtime.ts` 行数 = **609**（`split` 口径；基线 `5b35032` 为 628，B-5 删未用导入 -19）、`case '` 计数 = **60**
- evidenceIds: `dependency-graph.md`；`.eslintrc.json`（C-5 守卫）；本文件 TD-001｜owner: Runtime 负责人
- description: 单文件同时承担生命周期、preset 分派、场景构建、性能采样。M0 期间它**净减 19 行**
  （唯一一次变化来自 B-5 的 lint 修复），故风险处于受控监测而非恶化。

#### RSK-IMP-004 — Scene 与 Render Graph 职责混淆

- category: architecture｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: **monitoring**
- phaseIds: M2｜workPackageIds: M2-01、M2-06｜affectedComponents: `src/core/types.ts`、`src/scene`、`src/renderer`
- responseStrategy: mitigate｜mitigationActions: 强制编译边界 + 静态规则守护｜contingencyActions: 回退到全量编译，暂停增量
- triggerConditions: M2 开工时 `Scene.drawCommands` 仍存在；或有第 2 个后端直接读 `Scene`｜monitoringIndicators: `drawCommands` 的 `unknown[]` 是否仍在公共 `Scene`（现仍在）
- evidenceIds: `architecture-gaps.md` GAP-003、GAP-004；`07-b7-capability-jsdoc-report.md` §2｜owner: 渲染负责人
- description: `SceneLayer.drawCommands: unknown[]` 让场景层直接携带渲染指令；B-7 已加
  `@experimental — unstable` 标注作为 M2 破坏性变更的**事前豁免**，但结构本身未动
  （M0 禁止，见 F-1「Scene 结构变更」条目）。

#### RSK-IMP-013 — 测试环境（浏览器）不可用或不稳定

- category: quality｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: **treating**
- phaseIds: M0, M3, M7｜workPackageIds: M0-05（C-1～C-5）、M0-06、M7-01｜affectedComponents: `vitest.config.ts`（environment: node）、`src/benchmarks`
- responseStrategy: mitigate｜mitigationActions: M0 建立分层（node 层护栏 + stub-ctx harness）；固定环境与隔离 Flaky｜contingencyActions: 以 node 层测试为最低门禁，浏览器测试延后
- triggerConditions: 任一门禁依赖真实 DOM/Canvas；或 `perf.bench.test.ts` 在 CI 抖动｜monitoringIndicators: 测试规模 9 files / 127 tests；`perf.bench` 是否已从默认 `npm test` 分离
- evidenceIds: `10-c-phase-guardrail-report.md`；`11-d-phase-perf-baseline-report.md`；`architecture-gaps.md` GAP-015、GAP-028｜owner: 测试负责人
- description: 风险已部分**变为事实**：本仓库无任何浏览器执行证据，`.playwright-cli/` 只有
  历史日志（属被排除的陈旧证据，见 RSK-IMP-020）。M0 的处置是承认边界 —— 用 node stub-ctx
  harness 取代之，并强制标注 `Unavailable`，而不是伪造 E4。

#### RSK-IMP-014 — 依赖安装 / 工具链问题阻塞基线

- category: dependency｜probability: 中(3)｜impact: 中(3)｜inherentRiskScore: 9｜声明 Medium｜status: **occurred**
- phaseIds: M0｜workPackageIds: M0-01（A-1）、M0-02（A-2）｜affectedComponents: `package-lock.json`、Node 24.13.0
- responseStrategy: mitigate｜mitigationActions: 固定 Node 版本（`.nvmrc`）与 lockfile；CI 复现｜contingencyActions: 记录 Blocked，不伪造基线
- triggerConditions: **已触发**｜monitoringIndicators: `npm ci` 退出码；lockfile 完整性
- evidenceIds: `architecture-gaps.md` GAP-039（Critical）；A-2 修复记录（commit `6f67056`）；03 号基线日志｜owner: 包维护者
- description: **本风险在 M0 真实发生**：`package-lock.json` 含 7 个残缺条目导致 `npm ci` 失败，
  一度阻断全部后续基线。经用户决策采用「精确移除 7 个残缺条目」方案修复；**根因至今未查明**，
  故 GAP-039 记 `resolved`（根因未查明）而非关闭本风险的 `closed` 状态。
- 关闭依据缺失（GAQ-12-04 `:133`「风险关闭必须具有关闭依据」）：根因未知即无法证明不再复发，
  留 G-2 评审是否降级为 `monitoring`。

#### RSK-IMP-015 — 发布产物与声明不一致（`styles.css`、`./auto`）

- category: delivery｜probability: 高(5)｜impact: 高(5)｜inherentRiskScore: 25｜声明 High（§0.4 差异）｜status: **treating**
- phaseIds: M0, M8｜workPackageIds: M0-04（B-1/B-2/B-3）、M8-02、M8-03｜affectedComponents: `package.json` `exports`、`dist/`、发布的 `d.ts`
- responseStrategy: mitigate｜mitigationActions: M0 修复 + Tarball 审查 + Consumer 测试｜contingencyActions: 移除未实现导出，回退到安全子集
- triggerConditions: `exports` 任一路径无对应产物；或 `files` 与实际产物数不符｜monitoringIndicators: 产物数 = **14**；`exports` 2 subpath / 8 解析路径全存在；dts chunk 名稳定性
- evidenceIds: `05-build-report.md` §3；`api-audit.md` §1 #9、#10；GAP-009 / GAP-010 / GAP-018 / GAP-038 / GAP-042 / GAP-043｜owner: 包维护者
- description: 原 PLAN 举的两个实例（`./styles.css` 幽灵导出、`./auto` 空模块）**均已在 M0 闭合**
  （B-1 `7538d37`、B-2 `980a711`）。但同类问题继续被实测发现：dts 产物数 14 多于 `files` 预期（GAP-042）、
  发布的 `d.ts` 依赖 `@webgpu/types` 全局致消费者不可独立编译（GAP-043，P0）、
  `CHANGELOG` 声明 `[2.0.0]` 与 registry 实际不符（GAP-038）。**故风险等级不降**。
- 未闭合项含 B-3 提交2（`repository`/`author`/`version`）—— 需用户决策，见 §3。

#### RSK-IMP-019 — 60 分支 `switch` + 60 个 preset const + 60 个数组项三处同步

- category: architecture｜probability: 高(5)｜impact: 高(5)｜inherentRiskScore: 25｜声明 Critical｜status: **treating**
- phaseIds: M0～M2｜workPackageIds: M1-16、M2-01｜affectedComponents: `src/core/runtime.ts`、`src/preset/*`、`src/scene/math-scene-builders.ts`
- responseStrategy: mitigate｜mitigationActions: C-3 preset 事实基线测试（`src/preset/preset-baseline.test.ts`，216 行）｜contingencyActions: 新增 preset 走清单化流程 + 强制补 C-3 断言
- triggerConditions: 新增 preset 未同步三处；或 C-3 测试被跳过｜monitoringIndicators: `case '` 计数 = **60**；preset 数组项 = 60；C-3 通过状态
- evidenceIds: `10-c-phase-guardrail-report.md`；`architecture-gaps.md` GAP-007、GAP-040；本文件 TD-001｜owner: Runtime 负责人
- description: 计划 E-5 点名的 Critical 风险。M0 已用 C-3 建立**可执行护栏**（60/60 事实基线），
  故由 `identified` 升为 `treating`；三处同步的结构性根因（无 Preset 驱动构建）须到 M2 才消除。
- **M6 进度注（状态 `treating` 不变，仍待 M1-16 / M2-01 消除结构性根因）**：M6-02 把「**60 个内置 preset vs README 只承诺 8 个**」
  这一数量差额从口头争议变成**可机检的数字** —— `src/preset/stability.ts` 导出 `VERIFIED_PRESET_IDS`（8）与编译期常量
  `PRESET_STABILITY_SUMMARY`（`{verified:8, experimental:52, total:60}`），`stability.test.ts` 以差额断言（`registered=60`、
  `verified=8`、`registered − verified = 52`、两集合互斥且并集 = `BUILT_IN_IDS`）锁死；`preset-baseline.test.ts` 的
  `:161/:162/:179/:180/:213/:214` 六个锚点由 `src/extension/m6.conformance.test.ts` 第 ⑤ 段做**源级复核**（锚被动即红）。
  本切片**只做逻辑分级、不物理拆分 `built-in.ts`、不给 `PresetSchema` 加必填字段、`runtime.ts` 的 60 分支 `switch` 一字未动**
  （ADR-IMP-015 保持 `Proposed`、README 不改）→ 三处同步的风险面**没有缩小**，故状态不上调；分级机制的交付使后续裁决
  （8 / 52 / 60 三选一）有数据可依，物理拆分与 switch 消除仍归 **M2-01**（延后清单见 `M6_DEFERRED_WP`）。

#### RSK-IMP-021 — Node 24 与 tsup 8 / vitest 1.4 / eslint 8 兼容性未验证

- category: compatibility｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: **closed**
- phaseIds: M0｜workPackageIds: M0-01（A-1）｜affectedComponents: Node 24.13.0、tsup 8、vitest 1.6.1、eslint 8.57、typescript 5.9.3
- responseStrategy: **avoid**（固定版本而非验证兼容性矩阵）｜mitigationActions: `.nvmrc` 锁定 Node 24；A-3～A-6 全链跑通即视为可用｜contingencyActions: 回退到 LTS 18/20 并重建基线
- triggerConditions: **未触发**｜monitoringIndicators: 四项基线命令在 Node 24.13.0 下的退出码
- evidenceIds: A-1 环境冻结记录；`01`～`05` 号基线日志；E-4 复核输出（typecheck 0 / typecheck:test 0 / lint 0e-14w / test 9f-127t / build 14）｜owner: 包维护者
- description: 计划要求「可能阻塞全部基线」的事前评估。M0 全程在 Node 24.13.0 执行 **7 类命令 ×
  14 次提交**，无一例工具链失败，风险未materialize。
- **关闭依据（满足 GAQ-12-04 `:133`）**：一手命令输出归档于 `docs/baseline/2026-12-09/`，
  且 E-4 定稿时逐项复核仍为绿。残余不确定性属「CI 环境差异」，转由 G-1 承接而非本风险。

#### RSK-IMP-022 — stub-ctx harness 不触发真实光栅化，可能给出虚假安全感

- category: quality｜probability: 高(5)｜impact: 中(3)｜inherentRiskScore: 15｜声明 Medium（§0.4 差异）｜status: **treating**
- phaseIds: M0, M3, M5｜workPackageIds: M0-07（D-1～D-6）、M3、M5-05｜affectedComponents: `src/benchmarks/fixtures.ts`、`render-path.bench.ts`、`perf-baseline.json`
- responseStrategy: mitigate｜mitigationActions: D-1 对未支持路径强制标注 `Unavailable`；报告首页显式声明测量边界；指标字典区分「CPU 侧提交耗时」与「真实帧耗时」｜contingencyActions: 浏览器基线（M3+）就绪前，禁止用 node 数值做优化决策
- triggerConditions: 有人引用 node 数值宣称性能提升；或 D 指标被当作 M5 预算依据｜monitoringIndicators: `perf-environment.md` 的边界声明是否在引用处同步
- evidenceIds: `11-d-phase-perf-baseline-report.md`；`perf-environment.md`；`metrics-dictionary.md`；GAP-045、GAP-048｜owner: 性能负责人
- description: 计划 E-5 原文给「高/中/Medium」。node stub-ctx 只记录调用次数，不经过光栅化，
  测得耗时与浏览器不可比 —— 这是**方法学缺陷**而非实现缺陷，故缓解手段只能是「显式声明边界」。
- 额外披露：D-1 的 ctx 方法清单是能力**超集**，4 个基准场景仅触达 10/14（GAP-045）；
  内存指标未在 `--expose-gc` 下采集，不可归因（GAP-048）。
- **M5 进度注（状态 treating 不变）**：M5-05/M5-07 已把该风险**落实为数据**——`src/benchmarks/m5-scenarios.ts` 中 worker-intensive / gpu-intensive 两场景显式 `measurable:'not-verifiable'` + `blockedReason: 'node 无 Worker/GPU 上下文;光栅化成本不可测(RSK-IMP-022 / GAQ-06-01 §5.3)'` → node 下**不产数字、不假测**;`M5_CONFORMANCE_REGISTRY` 内 AC-003（GPU 基准）/ AC-004（内存,`--expose-gc` 待接入）保持 `not-verified` / `partial` 并引本 RSK;`m5.baseline.test.ts` 集成 `probeGcCapability(globalThis)` 结果到 JSON 的 `honesty.gc` 字段,GC 不可用时 `memory.liveBytes='Unavailable'` + `state:'not-verified'`,不提供误导性 `totalUsedBytes()` 聚合。

#### RSK-IMP-023 — 过早优化 `sample(300)` / shadowBlur / layer sort

- category: scope｜probability: 高(5)｜impact: 高(5)｜inherentRiskScore: 25｜声明 High（§0.4 差异）｜status: **treating**
- phaseIds: M0（防护期）｜workPackageIds: M0-14（E-6 / F-1 禁止清单）｜affectedComponents: `src/renderer/canvas2d.ts`、`src/geometry`
- responseStrategy: mitigate｜mitigationActions: F-1 禁止优化清单写入 Backlog 顶部并评审确认；TD-002 登记具体热点并锁定偿还阶段｜contingencyActions: 一旦发现 M0 期间有优化混入，立即 revert 并记为基线事件
- triggerConditions: `git log` 出现对 `sample(300)`、`shadowBlur`、`sort` 的行为性改动；或 d.ts 导出面变化未被 C-1 捕获｜monitoringIndicators: 每个 PR 的「基线对比」四项 + C-1 快照 diff
- evidenceIds: 计划 F-1 条目；本文件 TD-002；`architecture-gaps.md` GAP-002（缺 Cache Key → 优化无正确性前提）｜owner: 架构负责人
- description: 这三处是全仓最"显眼"的性能点，因而最容易被顺手改掉。但它们的正确性依赖 M1 的
  Stage Result Cache Key 与 M2 的 Render Graph 编译产物，提前改会在后续被推翻，
  且在无浏览器基线时无法证明收益（与 RSK-IMP-009 同源，但本条特指 M0 窗口内的操作风险）。

### 2.2 未触发或仅登记（005–012、016–018、020）

#### RSK-IMP-005 — 多 Renderer 行为差异导致一致性不达标

- category: compatibility｜probability: 高(5)｜impact: 高(5)｜inherentRiskScore: 25｜声明 High（§0.4）｜status: identified
- phaseIds: M3｜workPackageIds: M3-01、M3-05、M3-06、M3-11｜affectedComponents: `src/renderer/{canvas2d,webgl,webgpu,selector,capabilities,offscreen}`
- responseStrategy: mitigate｜mitigationActions: 先建 Conformance Suite 与容差，再优化后端｜contingencyActions: 降低后端承诺范围，如实报告能力
- triggerConditions: 第 2 个后端接入运行时；或 `config.renderer` 开始生效｜monitoringIndicators: 后端数量（现 1）；`renderer` 字段读取点（现 **0**）
- evidenceIds: `architecture-gaps.md` GAP-004、GAP-005；`capability-matrix.md` §3 渲染执行链｜owner: 渲染负责人
- description: M0 期间不可能触发 —— WebGL/WebGPU/Selector 全部**未接入**（`api-audit.md` §1 #2：
  `grep "\.renderer\b" src/core/runtime.ts` 无输出）。登记价值在于：M3 接线时一致性套件的优先级
  必须先于后端优化，否则本风险直接升级为 Critical。

#### RSK-IMP-006 — WebGPU / OffscreenCanvas 运行环境受限

- category: compatibility｜probability: 高(5)｜impact: 中(3)｜inherentRiskScore: 15｜声明 Medium（§0.4）｜status: identified
- phaseIds: M3～M4｜workPackageIds: M3-05、M4-02｜affectedComponents: `src/renderer/webgpu.ts`、`offscreen.ts`
- responseStrategy: mitigate｜mitigationActions: 明确不可用路径与如实能力报告｜contingencyActions: 以 Canvas2D / WebGL 为发布基线
- triggerConditions: 任一无 GPU 环境成为 CI 门禁｜monitoringIndicators: `capabilities.ts` 是否被运行时调用（现否）
- evidenceIds: `capability-matrix.md` §2 GAQ-04；GAP-005｜owner: 渲染负责人
- description: 概率取「高」是环境事实（WebGPU 覆盖仍不完整），影响取「中」因 Canvas2D 主路径不受影响。
  M0 未接入任何后端选择逻辑，故风险不触发；但 README 若宣称支持 WebGPU 会立即把它变为事实 → 交 F-3 校正。

#### RSK-IMP-007 — Worker 引入并发与所有权风险

- category: technical｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: identified
- phaseIds: M4｜workPackageIds: M4-01～M4-06｜affectedComponents: `src/worker/`（5 文件 / 619 行）
- responseStrategy: mitigate｜mitigationActions: 先定义任务模型、协议与所有权，再扩大使用｜contingencyActions: 关闭 Worker 路径，回退主线程执行
- triggerConditions: Worker 路径进入默认执行链｜monitoringIndicators: `worker/` 的运行时调用点（现 **0**）
- evidenceIds: `module-inventory.md`；`capability-matrix.md` §2 GAQ-05（GAP-014）；GAP-030｜owner: 并发负责人
- description: 关键前置事实：**`Scene`/`ArtCurve` 含闭包，不可结构化克隆**（GAP-030）⇒
  在未做数据化改造前，Worker 化在物理上不可行。这是 M4 必须先解决 GAP-030 的硬依据。

#### RSK-IMP-008 — GPU 资源泄漏导致稳定性下降

- category: resource｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: identified
- phaseIds: M3～M4｜workPackageIds: M3-08、M4-05｜affectedComponents: `src/renderer/*`、`src/resource`（未接入）
- responseStrategy: mitigate｜mitigationActions: 统一资源生命周期 + 压力测试 + 回收证据｜contingencyActions: 禁用相关后端路径并发布修复
- triggerConditions: 存在 GPU 资源分配路径｜monitoringIndicators: `dispose()` 覆盖率；D-3 内存指标（现不可归因，GAP-048）
- evidenceIds: `perf-environment.md`；GAP-013、GAP-048｜owner: 渲染负责人
- description: M0 无 GPU 后端接入 ⇒ 无泄漏面。登记理由：M0 的 node harness **无法**证明无泄漏
  （既无真实资源也无 `--expose-gc`），因此不得把「未观测到泄漏」当证据。

#### RSK-IMP-009 — 性能优化过早，掩盖架构错误

- category: scope｜probability: 中(3)｜impact: 中(3)｜inherentRiskScore: 9｜声明 Medium｜status: treating
- phaseIds: M5｜workPackageIds: M0-14（F-1）、M5-01～M5-06｜affectedComponents: `src/**`
- responseStrategy: mitigate｜mitigationActions: 先建 Benchmark 与预算（D 阶段已建 node 侧最小基线）；架构缺陷优先｜contingencyActions: 暂停优化，回到正确性工作
- triggerConditions: 出现无 Gap 编号支撑的性能改动｜monitoringIndicators: F-1 清单的遵守情况；`perf-baseline.json` 是否被引用
- evidenceIds: `11-d-phase-perf-baseline-report.md`；计划 F-1；RSK-IMP-023（本条在 M0 窗口内的具体化）｜owner: 性能负责人
- description: 与 023 的分工 —— 本条是**全程**范围风险（PLAN 原义），023 专指 M0 期间三个具体热点。

#### RSK-IMP-010 — Adapter 重复实现核心逻辑

- category: architecture｜probability: 中(3)｜impact: 中(3)｜inherentRiskScore: 9｜声明 Medium｜status: identified
- phaseIds: M6｜workPackageIds: M6-08、M6-09、M6-16｜affectedComponents: `src/adapter/*`
- responseStrategy: mitigate｜mitigationActions: 统一 Core API；Adapter 仅桥接｜contingencyActions: 回退到 Core-only 使用方式
- triggerConditions: Adapter 内出现场景构建或状态机逻辑｜monitoringIndicators: Adapter 文件行数增长
- evidenceIds: `architecture-gaps.md` GAP-019（React/Vue Adapter 非 hooks/组件实现，E1）、GAP-041｜owner: Adapter 负责人
- description: B-2 接线 `./auto` 时发现的第 2 类问题：`autoInit()` 无实参调用抛 `ReferenceError`
  （GAP-041，E4 实测），说明 adapter 层缺少契约测试。M0 仅补了入口存在性（C-2，5 tests）。
- **M6 进度注（状态 `identified` 不变；本条是 §1 中唯一 `关联阶段 = M6` 的条目）**：
  ① **「缺少契约测试」这半个问题已闭合** —— `src/adapter/contract-suite.ts` 按 GAQ-09-01 §4.1 逐字实现 7 个 test 方法，
  React / Vue / WCE / `./auto` **四条宿主路径跑同一个套件**（`contract-suite.test.ts` 第 8 段：react 7/7、vue 7/7、
  wce 5 passed + 2 有据 N/A、auto 3 passed + 4 有据 N/A；**N/A 不带理由即判 failed**）。
  ② **「Adapter 复制 Core 逻辑」由源级断言防住**：`m6.conformance.test.ts` 第 ③ 段断言 `src/adapter/**` 对 `../core/*`
  的引用集合**恰为 `{runtime, types}`**、不含 `scene`/`renderer`/`render-graph`/`worker`，`src/extension/**` 零 core 引用 ——
  落实 GAQ-12-01 §12.4「Adapter 不得复制 Core Runtime」。三宿主共享 `adapter/controller.ts` 单一底座（旧薄壳逐字保留）。
  ③ **两条既有指标必须如实回填**：`monitoringIndicators`（Adapter 文件行数增长）**已触发** —— `src/adapter/` 现为
  17 生产文件 / 8,302 行；`triggerConditions`（Adapter 内出现状态机逻辑）**部分命中** —— `AdapterLifecycleState` 是
  **11 态宿主生命周期**状态机（mount/update/resize/pause/resume/destroy 与 canvas/observer 所有权），不含场景构建、
  preset 分派或渲染状态，且 `core/runtime.ts` 全程未改。二者构成本轮**不上调状态**的理由：真实浏览器/框架运行时下的
  重复实现风险仍不可证伪（AC-006/007/008 均 `partial`），GAP-019 只推进到 `in-progress`。
  ④ **计划要求的「Plugin 越权 / 能力虚报」主题在本登记册无对应条目**（`grep -n "插件\|plugin" risks.md` 于 §2 命中 0 次），
  按「不新增条目」纪律本轮**不新增 RSK 行**；该两项证据改锚 `src/extension/conformance/types.ts` 的 AC-004（`partial` +
  `blockedBy`）与 `M6_CONFORMANCE_REGISTRY` 的强制非空 `blockedBy` 断言（`m6.conformance.test.ts` 第 ① 段），
  见 `capability-matrix.md` GAQ-07 的「权限守卫与扩展诊断」行。

#### RSK-IMP-011 — 视觉评价主观偏差导致错误优化

- category: quality｜probability: 中(3)｜impact: 中(3)｜inherentRiskScore: 9｜声明 Medium｜status: identified
- phaseIds: M5、M7｜workPackageIds: M5-07、M7-05｜affectedComponents: 视觉评价体系（**不存在**）
- responseStrategy: mitigate｜mitigationActions: 专家与受众双重验证；评价不单独作为优化依据｜contingencyActions: 暂停自动建议，仅保留诊断
- triggerConditions: 任何自动评分被用作回归门禁｜monitoringIndicators: GAP-020 状态（`identified`，能力完全缺失）
- evidenceIds: `capability-matrix.md` §2 GAQ-11、§3 质量评价链（**整链缺失**）；GAP-020、GAP-016｜owner: 质量负责人
- description: B-4 已把名为 `visual-regression.test.ts` 的文件更名（它只做确定性断言，
  无视觉比较）→ GAP-016 闭合。但更名只是消除误导，**真实视觉回归仍是 Missing**，
  且这 51 个 preset 因无随机源使既有确定性断言**恒真、不具区分力**（GAP-040）。
- **M5 进度注（状态 `identified` 不变,仍待 M7 专家评审解锁）**：M5-06 `createAdaptiveGovernor` 已内建 `LockSet` + `NON_DEGRADABLE_PARAMETERS` + Hysteresis 分离阈值 + 单步 ±1 约束 + `DecisionEvent` 可观测 → Runtime 接线时须复用（不重新发明阈值,不越过用户锁定）。M5-08/09 `src/evaluation/` 已交付 **5 维 objective/E1 内核 + Score/Confidence/Coverage 三重分离**——`calibration:'uncalibrated'` 写死进类型（编译期阻止任何代码把它当已校准结论消费）;`critical` finding → `gate:'fail'` 但 `score` 保留（§11.4 门禁不被综合分替代,反向亦然）;缺维**不补 0**、`score=null` + `gate:'inconclusive'`;VQ-06/07/08/09/10 显式 `not-verified` + `blocker` 指向 M7-05/M7-10。本批不引入主观结论,评价不单独作为优化依据的缓解措施继续生效;基准集与 ≥2 位评审的标注一致性数据仍待 M7-10。

#### RSK-IMP-012 — 规范体系过度扩展导致交付延迟

- category: scope｜probability: 高(5)｜impact: 中(3)｜inherentRiskScore: 15｜声明 High｜status: monitoring
- phaseIds: 全程｜workPackageIds: M0-09（F-2）、M8-06｜affectedComponents: `docs/`（110 个 md / 109 个带 GAQ id）
- responseStrategy: mitigate｜mitigationActions: 范围控制与变更治理；非关键规范延后冻结｜contingencyActions: 采用分批冻结，缩小首版范围
- triggerConditions: 规范数量继续增长而实现未跟进；或索引缺失导致引用断链｜monitoringIndicators: `Proposed` 占比（实测 **109/109** 带编号行，采集器口径补齐后；原 90/109 为 F-2 判定快照）、未标注状态 **0**、重复 GAQ 编号 **1**（`GAQ-10-05` = `(76)`/`(77)`，只标记未删除）、标题不一致 **0** 处（本批修 `titleMismatch` 数组 12→0；§2 逐行「（H1≠属性）」属 `gen-spec-index.py` 分立口径，见 KNOWN-ISSUES KI-02）
- evidenceIds: `evidence/F-2/derived/spec-index.json`；`evidence/tools/scan-spec-index.mjs`；GAP-021、GAP-035、GAP-051｜owner: 规范负责人
- description: 一手数据支持本风险：109 份带编号规范状态**全部为 `Proposed`（未冻结，0 份 `Accepted`）**——「以未批准规范作依据」的结构性矛盾不因口径校正而缓解（数量反而从误判的 90 修正为 109）。另存在 1 组字节级重复文件（`(76)`/`(77)`）；「文件名 ≠ 文内标题」已在本批归零。F-2 采用「只建索引、不改名」正是为此。

#### RSK-IMP-016 — 阶段并行导致契约漂移

- category: scope｜probability: 中(3)｜impact: 中(3)｜inherentRiskScore: 9｜声明 Medium｜status: monitoring
- phaseIds: M4～M7｜workPackageIds: 全部并行 WP｜affectedComponents: 公共类型、`exports`、事件契约
- responseStrategy: mitigate｜mitigationActions: 契约先行 + 变更影响分析｜contingencyActions: 暂停并行，回到串行
- triggerConditions: 同一 PR 跨越 2 个以上阶段主题｜monitoringIndicators: C-1 导出面快照 diff 次数
- evidenceIds: `src/public-api.snapshot.test.ts`（C-1，705 行 / 4 tests）；`public-api-inventory.md`｜owner: 架构负责人
- description: M0 以 C-1 快照测试把「契约漂移」变成可自动检出的事件 —— 376 个导出符号
  （value 231 / type 144 / both 1）任何增删改名都会使快照失败。这是本风险目前唯一的工程护栏。

#### RSK-IMP-017 — 全仓 `prettier --write` 产生数十文件格式 diff，淹没基线与 review

- category: delivery｜probability: 高(5)｜impact: 中(3)｜inherentRiskScore: 15｜声明 High｜status: treating
- phaseIds: M0｜workPackageIds: M0-04（B-6）｜affectedComponents: 62 个文件（A-4 `format:check` 基线口径）
- responseStrategy: mitigate｜mitigationActions: B-6 独立隔离 commit + `.git-blame-ignore-revs`；G-1 的 `format:check` 必须排在 B-6 **之后**｜contingencyActions: 放弃全仓格式化，改为逐目录渐进
- triggerConditions: 格式 diff 与行为 diff 混在同一 commit｜monitoringIndicators: B-6 commit 是否只含格式变化；`format:check` 当前失败文件数
- evidenceIds: `04-lint-format-report.md`（A-4 基线）；计划 B-6 / G-1 的硬约束｜owner: 包维护者
- description: **本风险尚未处置完毕** —— B-6 仍待执行，因此状态只能是 `treating`。
  M0 期间已做的规避：每次只对本轮新增/改动的文件跑 `prettier --write`（如 E-4 的 5 个文件），
  不触碰未修改文件，使格式变更不被引入基线 commit。
- 已知连带：G-1 的 CI 若早于 B-6 加入 `format:check`，CI 必红 → 计划把「B-6 先于 G-1」列为硬约束。

#### RSK-IMP-018 — `PresetRegistry` 无 `implements`，未来契约漂移仍会静默通过

- category: quality｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: assessed
- phaseIds: M1｜workPackageIds: M1-16｜affectedComponents: `src/preset/types.ts:52,56`、`src/preset/registry.ts:13,37`
- responseStrategy: mitigate｜mitigationActions: M1-16 加 `implements PresetRegistry` + 实现 `getAll()`｜contingencyActions: 从公共类型中移除未实现方法
- triggerConditions: `grep implements src/preset/registry.ts` 仍为空｜monitoringIndicators: `implements` 计数 = **0**（实测）；C-1 是否覆盖 registry 契约
- evidenceIds: `api-audit.md` §1 #1；GAP-011（`getAll()` 声明未实现，E3）｜owner: Extension 负责人
- description: 计划点名新增。M0 已量化：**接口声明 `getAll()`，实现提供 `list()`**，
  且无 `implements` ⇒ `tsc` 永不报错，漂移完全静默。已升为 `assessed`（事实链闭合，含行号与 grep 结果）。

#### RSK-IMP-020 — 历史 playwright 证据若被误当 E4，M1 会基于错误基线决策

- category: quality｜probability: 中(3)｜impact: 高(5)｜inherentRiskScore: 15｜声明 High｜status: treating
- phaseIds: M0～M1｜workPackageIds: M0-12（E-4）、M0-08（ADR-IMP-021）｜affectedComponents: `.playwright-cli/`（77 份历史 console/page 日志）
- responseStrategy: mitigate｜mitigationActions: ADR-IMP-021 明确历史证据等级；`capability-matrix.md` §1 写明 E4 边界声明｜contingencyActions: 全部历史证据作废重跑
- triggerConditions: 任何登记册引用 `.playwright-cli/` 日志作为运行时证据｜monitoringIndicators: 登记册中 `E4` 标注的来源分布
- evidenceIds: `capability-matrix.md` §1（**E4 边界声明**：本仓库无任何浏览器执行证据）；GAP-015、GAP-020｜owner: 质量负责人
- description: `.playwright-cli/` 内 77 份 `page-*.yml` / `console-*.log` 时间戳为 2026-10-07，
  对应的是**已不存在的代码状态**，且未被 `.gitignore` 之外的任何机制标记其时效。
- M0 的处置：`capability-matrix.md` §1 显式规定「依赖真实渲染输出的能力上限记 E2」，
  即**宁可低估**也不复用历史证据；ADR-IMP-021 待 F-6 定稿。

## 3. M0 期间的状态变化与未决事项

PLAN §16 的 16 条状态一律写作 `open`（非规范词表值）。本登记册按 §0.2 的 7 值词表重新判定，变化如下：

| 变化                                    | 条目                                        | 依据                               |
| --------------------------------------- | ------------------------------------------- | ---------------------------------- |
| `open` → **`occurred`**（风险真实发生） | 014                                         | GAP-039 lockfile 损坏阻断 `npm ci` |
| `open` → **`closed`**（未触发且已验证） | 021                                         | Node 24.13.0 全程 14 次提交绿      |
| `open` → **`assessed`**（已量化）       | 001、018                                    | E-4 全量盘点 / 行号 + grep 事实链  |
| `open` → **`treating`**（已有护栏）     | 002、009、013、015、017、019、020、022、023 | C-1/C-3、D、B-1/B-2、E-4 声明      |
| `open` → **`monitoring`**               | 003、004、012、016                          | C-5 守卫、B-7 标注、F-2 待办       |
| 维持 **`identified`**（未触发）         | 005、006、007、008、010、011                | 相关路径运行时调用点为 0           |

**未决事项（须由用户或 Gate 决策，本登记册不擅自判定）**：

1. ~~**B-3 提交2**：`package.json` 的 `repository` 主体、`author`、`version`~~
   —— **已于 2026-12-10 由维护者裁决并落地**：`version = 0.1.0`、`LICENSE = MIT`（版权主体
   `RegalPine`）、`repository` / `author` 取 git 元数据（GAP-018 / GAP-038 → `resolved`）。
   本登记册不擅自判定，此处只如实记录决策来源与结果。
2. **RSK-IMP-014 的降级评审**：根因未查明，`occurred` 是否可转 `monitoring`。
3. **§0.4 的 5 处等级不一致**：以 PLAN 声明值还是推导值为准。
4. **B-6 的执行时点**：影响 RSK-IMP-017 与 G-1 的先后。

## 4. 自检

结构完整性与词表校验由脚本产出（不手写）：

```bash
node docs/baseline/2026-12-09/evidence/tools/tally-risks.mjs
```

校验项：① §1 索引行数 = `#### RSK-IMP-` 小节数；② ID 连续无缺号；
③ `category`/`responseStrategy`/`status` 落在 GAQ-12-04 §3.2 词表内；
④ `inherentRiskScore = probability × impact` 逐条复算；⑤ 输出三类分布供 §1/§3 引用。

实测输出（E-5 定稿时）：

```
小节数=23 索引行数=23
ID 范围=1..23 缺号=无 / 重复 ID=无
类别分布: architecture 6｜quality 5｜scope 4｜compatibility 3｜delivery 2
          ｜technical 1｜resource 1｜dependency 1
声明等级分布: Critical 2｜High 14｜Medium 7
状态分布: treating 9｜identified 6｜monitoring 4｜assessed 2｜occurred 1｜closed 1
声明与推导等级不一致=5 处（005、006、015、022、023 → 与 §0.4 表完全一致）
字段缺失小节数=0
✓ 自检通过
```

## 5. 与其他登记册的关系

- **RSK → GAP**：001↔全部 56 条；002↔GAP-008；003↔GAP-001/047；004↔GAP-003/004；
  005↔GAP-004/005；006↔GAP-005；007↔GAP-014/030；008↔GAP-013/048；010↔GAP-019/041；
  011↔GAP-020；012↔GAP-021/035/051；013↔GAP-015/028；015↔GAP-009/010/018/038/042/043；
  016↔GAP-012/025；018↔GAP-011；019↔GAP-007/040；020↔GAP-015；022↔GAP-045/048；023↔GAP-002。
- **RSK → TD**（`technical-debt.md`）：003/019↔TD-001；023/022↔TD-002；001↔TD-003；
  012↔TD-009；015↔TD-013；013↔TD-007；018↔TD-004；014↔TD-021。
  > 注：本反向映射自始**不完整** —— TD-019（003）、TD-020（003）与
  > TD-005/006/008/010/011/012/014/015/016/017/018 等关联关系未逐条回写，
  > 属 GAP-056 登记的「手写结论无对应命令」同类。仅本行新增部分（014↔TD-021）
  > 于 2026-12-11 补齐，余下回填留待 M1 派生链重建。
- **RSK → 禁止清单（F-1）**：009、023 是 F-1 全部 14 类禁止项的存在理由。
