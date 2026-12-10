# 规范索引（M0 / F-2 / M0-09 / T0-13）

> **本索引是 M0 唯一的规范命名治理产物**：只建映射，**不重命名、不移动、不删除任何** `docs/writing-block*.md`（计划 F-2 `:363`；ADR-IMP-018 §6 第 2 条）。重命名统一推迟到 **M8-06**。
>
> 数据源（唯一）：`docs/baseline/2026-12-09/evidence/F-2/derived/spec-index.json` —— 由脚本解析生成，请勿手工增删下表行。
>
> **WP 编号权威源**（GAP-037 / ADR-IMP-020）：执行 ID 取 `docs/IMPLEMENTATION_PLAN.md` §6.3 的 **`M0-01`～`M0-14`（14 个）**；GAQ-12-01 §5.2 的 8 个 WP 编号**保留不改**，其映射列属 ADR §11 步骤 6、排在 **M8**，故本文件**不**增删该映射。两套编号的冲突登记见 `KNOWN-ISSUES.md` §KI-06（`:68`）；对照表见 `docs/governance/wp-tracker.md` §1。本行由 M0 / F-5 补写，仅补充说明，不改动下表任何行。

## 1. 实测总览

| 项                  | 实测值    | 说明                                                                   |
| ------------------- | --------- | ---------------------------------------------------------------------- |
| Markdown 文件总数   | **110**   | 含 1 份非规范（`IMPLEMENTATION_PLAN.md`，`id: null`）                  |
| 带 GAQ 编号的行数   | **109**   | 即计划所称「109 条映射」                                               |
| 唯一编号数          | **108**   | 109 − 1 = 108，差值来自 `GAQ-10-05` 重复                               |
| `status = Proposed` | **90**    | 全部规范均未批准 → 见 ADR-IMP-019 §2（以未批准规范作依据的结构性矛盾） |
| `status` 未标注     | **20**    | 无状态字段，无法参与生命周期判定                                       |
| 编号重复            | **1** 组  | `GAQ-10-05` = `writing-block (76).md` + `(77).md`                      |
| 字节级相同          | **1** 组  | 同上，sha256 前缀 `03043b8b761b00ba`                                   |
| 编号/标题不一致     | **12** 处 | 见 §4                                                                  |

**编号系列分布**（110 行按 GAQ-XX 分组）：

| 系列                           | 份数 | 第一批 | 阶段绑定                             |
| ------------------------------ | ---- | ------ | ------------------------------------ |
| GAQ-00 总体架构                | 1    | 1      | M8                                   |
| GAQ-01 运行时                  | 7    | 7      | M8                                   |
| GAQ-02 领域语义层              | 6    | 6      | M8                                   |
| GAQ-03 Scene/Render Graph      | 6    | 1      | M2（Scene Model 与 Render Graph）    |
| GAQ-04 Renderer                | 11   | 0      | M3（Renderer 与输出一致性）          |
| GAQ-05 状态与配置              | 8    | 0      | M4（Worker 与资源管理）              |
| GAQ-06 性能                    | 6    | 0      | M5（性能与视觉质量）                 |
| GAQ-07 Preset/Plugin/Extension | 7    | 0      | M6（Extension 与 Framework Adapter） |
| GAQ-08 平台与生态              | 10   | 0      | M6（Extension 与 Framework Adapter） |
| GAQ-09 测试                    | 10   | 0      | M7（完整质量验证体系）               |
| GAQ-10 工程治理                | 11   | 4      | M1 前 / M8                           |
| GAQ-11 Worker                  | 10   | 0      | M5 判据 / M7 评审体系                |
| GAQ-12 实施与门禁              | 6    | 3      | M1 前 / M8（第二批）                 |
| GAQ-13 治理与迁移              | 10   | 2      | M1 前 / M8                           |
| ）                             | 1    | 0      | M8                                   |

## 2. 主索引表（110 行）

| GAQ 编号  | 当前文件路径                                    | 标题（H1 / 属性）                                                 | 状态       | 版本 | 行数 | 冻结批次                                        | 标记                 |
| --------- | ----------------------------------------------- | ----------------------------------------------------------------- | ---------- | ---- | ---- | ----------------------------------------------- | -------------------- |
| GAQ-00-01 | `docs/writing-block.md`                         | Generative Geometric Art Engine 总体质量治理与架构基线规范        | Proposed   | V1.0 | 631  | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-01 | `docs/writing-block (1).md`                     | 核心运行时架构重构规范                                            | Proposed   | V1.0 | 966  | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-02 | `docs/writing-block (2).md`                     | Semantic Pipeline 执行模型与阶段编排规范                          | Proposed   | V1.0 | 820  | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-03 | `docs/writing-block (3).md`                     | Runtime 生命周期、状态机与资源所有权规范                          | Proposed   | V1.0 | 999  | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-04 | `docs/writing-block (4).md`                     | Runtime 配置管理、变更检测与事务更新规范                          | Proposed   | V1.0 | 1330 | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-05 | `docs/writing-block (5).md`                     | Runtime 事件系统、错误传播与可观测性规范                          | Proposed   | V1.0 | 1419 | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-06 | `docs/writing-block (6).md`                     | Runtime 公共 API、实例化模型与调用契约规范                        | Proposed   | V1.0 | 1234 | **第一批（M1 开工前）**                         | —                    |
| GAQ-01-07 | `docs/writing-block (7).md`                     | Runtime 与六层语义体系的集成及执行边界规范（H1≠属性）             | Proposed   | V1.0 | 1306 | **第一批（M1 开工前）**                         | —                    |
| GAQ-02-01 | `docs/writing-block (8).md`                     | Geometry Layer 领域语义模型与几何生成规范（H1≠属性）              | Proposed   | V1.0 | 1305 | **第一批（M1 开工前）**                         | —                    |
| GAQ-02-02 | `docs/writing-block (9).md`                     | Pattern Layer 领域语义模型与生成式图案规范（H1≠属性）             | Proposed   | V1.0 | 1426 | **第一批（M1 开工前）**                         | —                    |
| GAQ-02-03 | `docs/writing-block (10).md`                    | Layout Layer 领域语义模型与空间布局规范（H1≠属性）                | **未标注** | —    | 1432 | **第一批（M1 开工前）**                         | 标题不一致；无状态   |
| GAQ-02-04 | `docs/writing-block (11).md`                    | Motion Layer 领域语义模型与时间驱动运动规范（H1≠属性）            | **未标注** | —    | 1580 | **第一批（M1 开工前）**                         | 标题不一致；无状态   |
| GAQ-02-05 | `docs/writing-block (12).md`                    | Color Layer 领域语义模型与生成式色彩规范（H1≠属性）               | **未标注** | —    | 1617 | **第一批（M1 开工前）**                         | 标题不一致；无状态   |
| GAQ-02-06 | `docs/writing-block (13).md`                    | Material Layer 领域语义模型与视觉材质规范（H1≠属性）              | Proposed   | V1.0 | 1298 | **第一批（M1 开工前）**                         | —                    |
| GAQ-03-01 | `docs/writing-block (14).md`                    | Scene Model 领域模型与场景图架构规范（H1≠属性）                   | Proposed   | V1.0 | 1208 | **第一批（M1 开工前）**                         | —                    |
| GAQ-03-02 | `docs/writing-block (15).md`                    | Scene Graph 关系模型与节点组织规范（H1≠属性）                     | Proposed   | V1.0 | 1114 | M2（Scene Model 与 Render Graph）               | —                    |
| GAQ-03-03 | `docs/writing-block (16).md`                    | Scene Snapshot、版本与事务更新规范（H1≠属性）                     | Proposed   | V1.0 | 1473 | M2（Scene Model 与 Render Graph）               | —                    |
| GAQ-03-04 | `docs/writing-block (17).md`                    | Scene Transform 与空间计算规范（H1≠属性）                         | Proposed   | V1.0 | 1085 | M2（Scene Model 与 Render Graph）               | —                    |
| GAQ-03-05 | `docs/writing-block (18).md`                    | Scene ChangeSet 与增量失效规范（H1≠属性）                         | Proposed   | V1.0 | 1216 | M2（Scene Model 与 Render Graph）               | —                    |
| GAQ-03-06 | `docs/writing-block (19).md`                    | Render Graph 架构与执行模型规范（H1≠属性）                        | Proposed   | V1.0 | 1445 | M2（Scene Model 与 Render Graph）               | —                    |
| GAQ-04-01 | `docs/writing-block (20).md`                    | Renderer 抽象架构与统一接口规范（H1≠属性）                        | Proposed   | V1.0 | 1242 | M3（Renderer 与输出一致性）                     | —                    |
| GAQ-04-02 | `docs/writing-block (21).md`                    | Canvas2D Renderer 架构与实现规范（H1≠属性）                       | Proposed   | V1.0 | 1464 | M3（Renderer 与输出一致性）                     | —                    |
| GAQ-04-03 | `docs/writing-block (22).md`                    | WebGL Renderer 架构与实现规范（H1≠属性）                          | Proposed   | V1.0 | 1754 | M3（Renderer 与输出一致性）                     | —                    |
| GAQ-04-04 | `docs/writing-block (23).md`                    | WebGPU Renderer 架构与实现规范（H1≠属性）                         | Proposed   | V1.0 | 1995 | M3（Renderer 与输出一致性）                     | —                    |
| GAQ-04-05 | `docs/writing-block (24).md`                    | Renderer Selector 与后端选择规范（H1≠属性）                       | Proposed   | V1.0 | 1578 | M3（Renderer 与输出一致性）                     | —                    |
| GAQ-04-06 | `docs/writing-block (25).md`                    | Renderer Capability 与特性协商规范                                | **未标注** | V1.0 | 1994 | M3（Renderer 与输出一致性）                     | 无状态               |
| GAQ-04-07 | `docs/writing-block (26).md`                    | Renderer 资源管理与生命周期规范                                   | **未标注** | V1.0 | 1652 | M3（Renderer 与输出一致性）                     | 无状态               |
| GAQ-04-08 | `docs/writing-block (27).md`                    | Renderer 执行调度与帧渲染规范                                     | **未标注** | V1.0 | 1705 | M3（Renderer 与输出一致性）                     | 无状态               |
| GAQ-04-09 | `docs/writing-block (28).md`                    | Renderer 输出、色彩空间与像素一致性规范（H1≠属性）                | **未标注** | —    | 1422 | M3（Renderer 与输出一致性）                     | 标题不一致；无状态   |
| GAQ-04-10 | `docs/writing-block (29).md`                    | Renderer 诊断、性能分析与可视化调试规范（H1≠属性）                | **未标注** | —    | 1492 | M3（Renderer 与输出一致性）                     | 标题不一致；无状态   |
| GAQ-04-11 | `docs/writing-block (30).md`                    | Renderer 一致性验证与兼容性测试规范（H1≠属性）                    | **未标注** | —    | 1304 | M3（Renderer 与输出一致性）                     | 标题不一致；无状态   |
| GAQ-05-01 | `docs/writing-block (31).md`                    | Worker Execution Architecture 与 Task Model 规范（H1≠属性）       | **未标注** | —    | 1862 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-02 | `docs/writing-block (32).md`                    | Worker Message Protocol 与 Serialization Contract 规范（H1≠属性） | **未标注** | —    | 1782 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-03 | `docs/writing-block (33).md`                    | Worker Pool、Task Scheduling 与并发控制规范（H1≠属性）            | **未标注** | —    | 1554 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-04 | `docs/writing-block (34).md`                    | Worker Cancellation、Timeout、Retry 与 Recovery 规范（H1≠属性）   | **未标注** | —    | 1635 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-05 | `docs/writing-block (35).md`                    | Worker 与 Semantic Pipeline 集成及计算任务分解规范（H1≠属性）     | **未标注** | —    | 1585 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-06 | `docs/writing-block (36).md`                    | OffscreenCanvas 与 Worker 渲染执行集成规范（H1≠属性）             | **未标注** | —    | 1547 | M4（Worker 与资源管理）                         | 标题不一致；无状态   |
| GAQ-05-07 | `docs/writing-block (37).md`                    | Worker 与 Renderer 资源传输、共享及所有权管理规范（H1≠属性）      | Proposed   | —    | 1422 | M4（Worker 与资源管理）                         | —                    |
| GAQ-05-08 | `docs/writing-block (38).md`                    | Worker 安全边界、隔离与运行环境治理规范（H1≠属性）                | Proposed   | —    | 1190 | M4（Worker 与资源管理）                         | —                    |
| GAQ-06-01 | `docs/writing-block (39).md`                    | 性能治理总体架构与性能预算体系规范（H1≠属性）                     | Proposed   | —    | 1319 | M5（性能与视觉质量）                            | —                    |
| GAQ-06-02 | `docs/writing-block (40).md`                    | 性能监控、指标采集与 Profiling 规范（H1≠属性）                    | Proposed   | V1.0 | 1860 | M5（性能与视觉质量）                            | —                    |
| GAQ-06-03 | `docs/writing-block (41).md`                    | CPU 性能优化与计算效率治理规范（H1≠属性）                         | Proposed   | V1.0 | 1608 | M5（性能与视觉质量）                            | —                    |
| GAQ-06-04 | `docs/writing-block (42).md`                    | GPU 性能优化与渲染效率治理规范（H1≠属性）                         | Proposed   | V1.0 | 1418 | M5（性能与视觉质量）                            | —                    |
| GAQ-06-05 | `docs/writing-block (43).md`                    | 内存管理、缓存与资源回收治理规范（H1≠属性）                       | Proposed   | V1.0 | 1323 | M5（性能与视觉质量）                            | —                    |
| GAQ-06-06 | `docs/writing-block (44).md`                    | 自适应质量控制与动态性能降级规范（H1≠属性）                       | Proposed   | V1.0 | 1210 | M5（性能与视觉质量）                            | —                    |
| GAQ-07-01 | `docs/writing-block (45).md`                    | Preset、Plugin 与 Extension 总体架构规范（H1≠属性）               | Proposed   | V1.0 | 1154 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-02 | `docs/writing-block (46).md`                    | Preset Schema、参数模型与版本迁移规范（H1≠属性）                  | Proposed   | V1.0 | 1716 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-03 | `docs/writing-block (47).md`                    | Plugin API、Extension Contract 与开发规范（H1≠属性）              | Proposed   | V1.0 | 1526 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-04 | `docs/writing-block (48).md`                    | Plugin 生命周期、加载与卸载治理规范（H1≠属性）                    | Proposed   | V1.0 | 1526 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-05 | `docs/writing-block (49).md`                    | Plugin 安全、权限与隔离模型规范（H1≠属性）                        | Proposed   | V1.0 | 1443 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-06 | `docs/writing-block (50).md`                    | Extension Registry、发现与依赖解析规范（H1≠属性）                 | Proposed   | V1.0 | 1743 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-07-07 | `docs/writing-block (51).md`                    | Preset Repository、导入导出与分发治理规范（H1≠属性）              | Proposed   | V1.0 | 1690 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-01 | `docs/writing-block (52).md`                    | Framework Adapter 总体架构与公共 API 治理规范（H1≠属性）          | Proposed   | V1.0 | 1093 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-02 | `docs/writing-block (53).md`                    | React Adapter、Hooks 与生命周期集成规范（H1≠属性）                | Proposed   | V1.0 | 1325 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-03 | `docs/writing-block (54).md`                    | Vue Adapter、Composables 与响应式集成规范（H1≠属性）              | Proposed   | V1.0 | 1315 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-04 | `docs/writing-block (55).md`                    | Web Component Adapter 与 Custom Element 规范（H1≠属性）           | Proposed   | V1.0 | 1263 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-05 | `docs/writing-block (56).md`                    | Adapter 生命周期、所有权与资源清理统一规范（H1≠属性）             | Proposed   | V1.0 | 1189 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-06 | `docs/writing-block (57).md`                    | Adapter 事件、状态订阅与响应式桥接规范（H1≠属性）                 | Proposed   | V1.0 | 1182 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-07 | `docs/writing-block (58).md`                    | Adapter SSR、Hydration 与跨环境兼容规范（H1≠属性）                | Proposed   | V1.0 | 1206 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-08 | `docs/writing-block (59).md`                    | Adapter 尺寸、DPR 与宿主容器适配规范（H1≠属性）                   | Proposed   | V1.0 | 1473 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-09 | `docs/writing-block (60).md`                    | Adapter 性能优化与更新调度规范（H1≠属性）                         | Proposed   | V1.0 | 1319 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-08-10 | `docs/writing-block (61).md`                    | Adapter 一致性测试、示例与发布治理规范（H1≠属性）                 | Proposed   | V1.0 | 1373 | M6（Extension 与 Framework Adapter）            | —                    |
| GAQ-09-01 | `docs/writing-block (62).md`                    | 测试体系总体架构与质量策略规范（H1≠属性）                         | Proposed   | V1.0 | 1130 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-02 | `docs/writing-block (63).md`                    | 核心领域模型与语义层单元测试规范（H1≠属性）                       | Proposed   | V1.0 | 1318 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-03 | `docs/writing-block (64).md`                    | Semantic Pipeline 契约与集成测试规范（H1≠属性）                   | Proposed   | V1.0 | 1054 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-04 | `docs/writing-block (65).md`                    | Scene Model、Snapshot 与事务测试规范（H1≠属性）                   | Proposed   | V1.0 | 1091 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-05 | `docs/writing-block (66).md`                    | Render Graph 与 Renderer 一致性测试规范（H1≠属性）                | Proposed   | V1.0 | 1283 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-06 | `docs/writing-block (67).md`                    | Worker、并发与异步任务测试规范（H1≠属性）                         | Proposed   | V1.0 | 1289 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-07 | `docs/writing-block (68).md`                    | 视觉回归、图像比较与确定性测试规范（H1≠属性）                     | Proposed   | V1.0 | 1196 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-08 | `docs/writing-block (69).md`                    | 性能基准、压力测试与稳定性验证规范（H1≠属性）                     | Proposed   | V1.0 | 1691 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-09 | `docs/writing-block (70).md`                    | 兼容性、跨浏览器与跨设备测试规范（H1≠属性）                       | Proposed   | V1.0 | 1727 | M7（完整质量验证体系）                          | —                    |
| GAQ-09-10 | `docs/writing-block (71).md`                    | 测试自动化、质量门禁与缺陷治理规范（H1≠属性）                     | Proposed   | V1.0 | 1670 | M7（完整质量验证体系）                          | —                    |
| GAQ-10-01 | `docs/writing-block (72).md`                    | 产品工程总体架构与工程治理基线规范（H1≠属性）                     | Proposed   | V1.0 | 1165 | M8（第二批）                                    | —                    |
| GAQ-10-02 | `docs/writing-block (73).md`                    | Monorepo、Package 边界与依赖治理规范（H1≠属性）                   | Proposed   | V1.0 | 1226 | M8（第二批）                                    | —                    |
| GAQ-10-03 | `docs/writing-block (74).md`                    | 构建系统、编译配置与产物治理规范（H1≠属性）                       | Proposed   | V1.0 | 1087 | **第一批（M1 开工前）**                         | —                    |
| GAQ-10-04 | `docs/writing-block (75).md`                    | TypeScript 类型体系与 API 声明治理规范（H1≠属性）                 | Proposed   | V1.0 | 1152 | **第一批（M1 开工前）**                         | —                    |
| GAQ-10-05 | `docs/writing-block (76).md`                    | 公共 API、导出策略与兼容性治理规范                                | Proposed   | V1.0 | 1380 | **第一批（M1 开工前）**                         | ⚠ 重复编号；字节相同 |
| GAQ-10-05 | `docs/writing-block (77).md`                    | 公共 API、导出策略与兼容性治理规范                                | Proposed   | V1.0 | 1380 | **第一批（M1 开工前）**                         | ⚠ 重复编号；字节相同 |
| GAQ-10-06 | `docs/writing-block (78).md`                    | 依赖安全、许可证与供应链治理规范                                  | Proposed   | V1.0 | 1121 | M8（第二批）                                    | —                    |
| GAQ-10-07 | `docs/writing-block (79).md`                    | 文档体系、开发者体验与示例工程规范                                | Proposed   | V1.0 | 1160 | M8（第二批）                                    | —                    |
| GAQ-10-08 | `docs/writing-block (80).md`                    | CI/CD、自动化质量门禁与工程工作流规范                             | Proposed   | V1.0 | 1148 | M8（第二批）                                    | —                    |
| GAQ-10-09 | `docs/writing-block (81).md`                    | 版本管理、变更日志与发布流程规范                                  | Proposed   | V1.0 | 1099 | M8（第二批）                                    | —                    |
| GAQ-10-10 | `docs/writing-block (82).md`                    | NPM 发布、包完整性与产品交付验收规范                              | Proposed   | V1.0 | 1233 | M8（第二批）                                    | —                    |
| GAQ-11-01 | `docs/writing-block (83).md`                    | 视觉质量评价本体、维度体系与总体治理规范                          | Proposed   | V1.0 | 1100 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-02 | `docs/writing-block (84).md`                    | 几何形式与图案结构质量评价规范                                    | Proposed   | V1.0 | 1396 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-03 | `docs/writing-block (85).md`                    | 空间构图、视觉层次与布局质量评价规范                              | Proposed   | V1.0 | 1271 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-04 | `docs/writing-block (86).md`                    | 色彩科学、色彩协调与感知质量评价规范                              | Proposed   | V1.0 | 1293 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-05 | `docs/writing-block (87).md`                    | 材质表现、纹理质量与视觉质感评价规范                              | Proposed   | V1.0 | 1311 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-06 | `docs/writing-block (88).md`                    | 动态视觉、运动节奏与时间连续性评价规范                            | Proposed   | V1.0 | 1271 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-07 | `docs/writing-block (89).md`                    | 整体视觉协调性与艺术表现力评价规范（H1≠属性）                     | Proposed   | V1.0 | 1413 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-08 | `docs/writing-block (90).md`                    | 视觉复杂度、信息密度与审美多样性评价规范（H1≠属性）               | Proposed   | V1.0 | 1444 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-09 | `docs/writing-block (91).md`                    | 视觉质量综合评分、诊断与优化建议规范（H1≠属性）                   | Proposed   | V1.0 | 1371 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-11-10 | `docs/writing-block (92).md`                    | 视觉质量评价基准集、专家评审与验证规范（H1≠属性）                 | Proposed   | V1.0 | 1370 | M5 判据 / M7 评审体系                           | —                    |
| GAQ-12-01 | `docs/writing-block (93).md`                    | 分阶段实施总体规划与工程交付治理规范（H1≠属性）                   | Proposed   | V1.0 | 1204 | **第一批（M1 开工前）**                         | —                    |
| GAQ-12-02 | `docs/writing-block (94).md`                    | 实施工作包分解、任务依赖与优先级治理规范（H1≠属性）               | Proposed   | V1.0 | 1170 | **第一批（M1 开工前）**                         | —                    |
| GAQ-12-03 | `docs/writing-block (95).md`                    | 分阶段验收标准、质量门禁与交付证据规范（H1≠属性）                 | Proposed   | V1.0 | 1652 | **第一批（M1 开工前）**                         | —                    |
| GAQ-12-04 | `docs/writing-block (96).md`                    | 分阶段实施风险、回退与变更控制规范（H1≠属性）                     | Proposed   | V1.0 | 1577 | M8（第二批，超出 ADR-IMP-019 枚举，见 §5 注 c） | —                    |
| GAQ-12-05 | `docs/writing-block (97).md`                    | 实施进度、资源与交付状态监控规范（H1≠属性）                       | Proposed   | V1.0 | 1674 | M8（第二批，超出 ADR-IMP-019 枚举，见 §5 注 c） | —                    |
| GAQ-12-06 | `docs/writing-block (98).md`                    | 项目完成度评估与最终交付验收规范（H1≠属性）                       | Proposed   | V1.0 | 1411 | M8（第二批，超出 ADR-IMP-019 枚举，见 §5 注 c） | —                    |
| GAQ-13-01 | `docs/writing-block (99).md`                    | 架构决策治理体系与决策生命周期规范（H1≠属性）                     | Proposed   | V1.0 | 943  | **第一批（M1 开工前）**                         | —                    |
| GAQ-13-02 | `docs/writing-block (100).md`                   | 架构基线盘点、现状映射与目标架构差异分析规范（H1≠属性）           | Proposed   | V1.0 | 1067 | **第一批（M1 开工前）**                         | —                    |
| GAQ-13-03 | `docs/writing-block - 2026-12-09T202310.169.md` | 架构决策冲突检测与跨规范一致性治理规范（H1≠属性）                 | Proposed   | V1.0 | 1220 | M8（第二批）                                    | —                    |
| GAQ-13-04 | `docs/writing-block - 2026-12-09T202644.253.md` | 公共 API 兼容性与契约演进规范（H1≠属性）                          | Proposed   | V1.0 | 1140 | M8（第二批）                                    | —                    |
| GAQ-13-05 | `docs/writing-block - 2026-12-09T203050.103.md` | 数据模型、序列化与 Schema 迁移规范（H1≠属性）                     | Proposed   | V1.0 | 1310 | M8（第二批）                                    | —                    |
| GAQ-13-06 | `docs/writing-block - 2026-12-09T203453.655.md` | Runtime、Renderer 与 Worker 兼容性矩阵规范                        | **未标注** | —    | 1245 | M8（第二批）                                    | 无状态               |
| GAQ-13-07 | `docs/writing-block - 2026-12-09T203651.688.md` | 配置、Preset 与 Plugin 兼容性迁移规范                             | **未标注** | —    | 1146 | M8（第二批）                                    | 无状态               |
| GAQ-13-08 | `docs/writing-block - 2026-12-09T203858.805.md` | 依赖升级、替换与技术栈迁移规范                                    | **未标注** | —    | 1133 | M8（第二批）                                    | 无状态               |
| GAQ-13-09 | `docs/writing-block - 2026-12-09T204123.587.md` | 历史版本兼容、弃用与破坏性变更治理规范                            | **未标注** | —    | 1082 | M8（第二批）                                    | 无状态               |
| GAQ-13-10 | `docs/writing-block - 2026-12-09T204511.372.md` | 架构演进审查、规范收敛与最终基线冻结规范                          | **未标注** | —    | 1274 | M8（第二批）                                    | 无状态               |
| —         | `docs/IMPLEMENTATION_PLAN.md`                   | 与实际生成文件标题不一致（H1≠属性）                               | Proposed   | V1.0 | 1231 | 不适用（非规范，M0 计划本体）                   | 非规范               |

## 3. 重复与字节级相同：`GAQ-10-05`

| 文件                         | sha256（前 16）    | 处置                                                                                                       |
| ---------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `docs/writing-block (76).md` | `03043b8b761b00ba` | **权威副本**（编号序列在前）                                                                               |
| `docs/writing-block (77).md` | `03043b8b761b00ba` | 标记为 `(76)` 的**重复副本**；**只标记不删除**（计划 `:364`；GAQ-13-02 §10.3 历史基线不可覆盖），删除留 M8 |

两者 `bytes` / `lines` / `title` / `version` / `status` **完全一致**（32,709 B / 1,380 行），故判定为复制事故而非版本演进 —— 这是 ADR-IMP-019 §3 C3「未去重不得冻结」的直接依据。

## 4. 编号/标题不一致清单（12 处）

`titleMismatch = true` 表示文件内 H1 与「文档标题」属性字段不相等。逐条（GAQ-10-10 §文档要求）：

| 文件                         | GAQ 编号  | H1                                                     | 属性标题                                                                       |
| ---------------------------- | --------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `docs/writing-block (10).md` | GAQ-02-03 | Layout Layer 领域语义模型与空间布局规范                | Layout Layer Domain Semantic Model and Spatial Layout Specification            |
| `docs/writing-block (11).md` | GAQ-02-04 | Motion Layer 领域语义模型与时间驱动运动规范            | Motion Layer Domain Semantic Model and Time-driven Motion Specification        |
| `docs/writing-block (12).md` | GAQ-02-05 | Color Layer 领域语义模型与生成式色彩规范               | Color Layer Domain Semantic Model and Generative Color Specification           |
| `docs/writing-block (28).md` | GAQ-04-09 | Renderer 输出、色彩空间与像素一致性规范                | Renderer Output, Color Space and Pixel Consistency Specification               |
| `docs/writing-block (29).md` | GAQ-04-10 | Renderer 诊断、性能分析与可视化调试规范                | Renderer Diagnostics, Performance Profiling and Visual Debugging Specification |
| `docs/writing-block (30).md` | GAQ-04-11 | Renderer 一致性验证与兼容性测试规范                    | Renderer Conformance Validation and Compatibility Testing Specification        |
| `docs/writing-block (31).md` | GAQ-05-01 | Worker Execution Architecture 与 Task Model 规范       | Worker Execution Architecture and Task Model Specification                     |
| `docs/writing-block (32).md` | GAQ-05-02 | Worker Message Protocol 与 Serialization Contract 规范 | Worker Message Protocol and Serialization Contract Specification               |
| `docs/writing-block (33).md` | GAQ-05-03 | Worker Pool、Task Scheduling 与并发控制规范            | Worker Pool, Task Scheduling and Concurrency Control Specification             |
| `docs/writing-block (34).md` | GAQ-05-04 | Worker Cancellation、Timeout、Retry 与 Recovery 规范   | Worker Cancellation, Timeout, Retry and Recovery Specification                 |
| `docs/writing-block (35).md` | GAQ-05-05 | Worker 与 Semantic Pipeline 集成及计算任务分解规范     | Worker Integration with Semantic Pipeline and Task Decomposition Specification |
| `docs/writing-block (36).md` | GAQ-05-06 | OffscreenCanvas 与 Worker 渲染执行集成规范             | OffscreenCanvas and Worker Rendering Integration Specification                 |

此清单即 **PLAN 附录 A 待处理事项 2**（GAQ-13-02 §19「规范名称与实际文件标题不一致」）的实测展开，修正动作归 M8 第二批（与 ADR-IMP-018 重命名同批）。

## 5. 冻结批次判定规则

第一批成员逐条来自 **ADR-IMP-019 §6 第 1 条**表格（合计 **23** 份；计划原文称「共 22 份」，差额已由该 ADR §6 第 2 条并列展示并交 **G-2** 裁定，本索引不自行取一）。

- **注 a**：`GAQ-10-05` 虽在第一批内，但受 ADR-IMP-019 §3 C3 阻塞（须先去重）。另外第一批的 **23 个唯一编号**在 §2 表中占 **24 行**（`GAQ-10-05` 因重复出现两次）—— 行数 ≠ 份数，核对时须按编号去重。
- **注 b**：`GAQ-00-01` 与 `GAQ-12-01` 受 §3 C4 / ADR-IMP-009、013、020 的「待修订」阻塞。
- **注 c**：`GAQ-12-04`～`12-06`、`GAQ-03-02`～`03-06` 未出现在 ADR-IMP-019 §6 第 5 条的阶段枚举中，本表按主题就近推导（GAQ-03 → M2、GAQ-12 余下 → M8），**标注为推导值**，须由 G-2 确认。

## 6. 与 ADR 的关系

- **ADR-IMP-018**：本索引是其 §6 第 1 条的实施产物；重命名与去重归 M8。
- **ADR-IMP-019**：§2 的 `Proposed 90 / 未标注 20` 是其「以未批准规范作依据」的问题陈述量化来源。
- **ADR-IMP-013**：Gate 词表以 `GAQ-12-03`（`docs/writing-block (95).md`）为权威源。
- **ADR-IMP-009/010/011/012**：分别在 `GAQ-00-01`、`GAQ-02-02`、`GAQ-02-03`、`GAQ-02-05` 行需要「现有实现」标注 —— 见下表。

| 规范              | 现有实现（M0 实测）                                | 依据                             |
| ----------------- | -------------------------------------------------- | -------------------------------- |
| GAQ-02-02 Pattern | `src/field/`（7 文件 / 1,465 行，运行时调用点 ❌） | ADR-IMP-010 §6 / §10 MR2         |
| GAQ-02-03 Layout  | `src/composition/`（6 文件 / 1,185 行，❌ 纯导出） | ADR-IMP-011 §6 / §10 MR2         |
| GAQ-02-05 Color   | `src/material/color.ts`（8 个导出符号）            | ADR-IMP-012 §6 第 1 条 / §10 MR3 |
| GAQ-04-* Renderer | 仅 `src/renderer/canvas2d.ts` 接入运行时           | module-inventory `:23`、GAP-004  |

> ⚠ `css/`（3 文件 / 228 行）在 **109 份规范中无对应条目**（GAP-051）：本索引无法为其建立映射行，归类随 ADR-IMP-009 在 M1 完成。

## 7. GAQ-00-01 §11 断链修正记录

`docs/writing-block.md:615-627`（GAQ-00-01 §11「规范关联」）以纯文本列出 **11** 份已在 `74467f5` 移除的旧规范名，无任何可解析链接。F-2 已按**编号双写**方式重写该表（GAQ 编号 + 当前文件路径 + 「历史继承」注记），映射关系如下：

| 旧规范名（GAQ-00-01 §11 原文）  | 现 GAQ 编号    | 当前文件                | 备注                                                 |
| ------------------------------- | -------------- | ----------------------- | ---------------------------------------------------- |
| 原架构设计与规范 V1.0           | GAQ-00-01      | `writing-block.md`      | 本文档自身即其后继                                   |
| 核心语义模型与运行时规范 V1.1   | GAQ-01-01      | `writing-block (1).md`  | GAQ-01 系列共 7 份                                   |
| 几何规范 V1.2                   | GAQ-02-01      | `writing-block (8).md`  | Geometry Layer                                       |
| Field Specification V1.3        | GAQ-02-02      | `writing-block (9).md`  | 现标题为 Pattern Layer；Field 归属待 ADR-IMP-009/010 |
| Composition Specification V1.4  | GAQ-02-03      | `writing-block (10).md` | 现标题为 Layout Layer；ADR-IMP-011                   |
| Motion Specification V1.5       | GAQ-02-04      | `writing-block (11).md` | —                                                    |
| Material Specification V1.6     | GAQ-02-06      | `writing-block (13).md` | Color 独立见 GAQ-02-05 / ADR-IMP-012                 |
| Preset Specification V1.7       | GAQ-07-02      | `writing-block (46).md` | 总纲 GAQ-07-01                                       |
| CSS Variable Specification V1.8 | （无对应条目） | `—`                     | GAP-051：`src/css/` 在 109 份规范中无条目            |
| Renderer Contract V1.9          | GAQ-04-01      | `writing-block (20).md` | GAQ-04 系列共 11 份                                  |
| NPM Package Contract V2.0       | GAQ-10-10      | `writing-block (82).md` | 导出策略见 GAQ-10-05 / 去重见 §3                     |

**11 行中 10 行可映射到现存规范，1 行（CSS Variable）无对应条目** —— 该缺口不掩盖，登记为 GAP-051。

**本表的实测校正（计划 F-2 表述 vs `git show --name-status 74467f5` 输出）**：

| 项                         | 计划表述                    | 实测                                                                                                                                                       |
| -------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `74467f5` 删除的文件数     | 仅提及「11 份已删除旧规范」 | **14 个文件删除** = **13 份规范** + `docs/API_REFERENCE.md`（后者属 F-4 范围）                                                                             |
| GAQ-00-01 §11 列出的条目数 | 11                          | **11** ✓（逐行核对，均为已删除文件）                                                                                                                       |
| 被删但未列入 §11 的规范    | 未提及                      | **2 份**：`Aesthetic Principles Specification V2.1`（后继为 GAQ-11 系列 10 份）、`分阶段实现计划 V1.0`（后继为 GAQ-12-01 / `docs/IMPLEMENTATION_PLAN.md`） |

结论：§11 的「11 条断链」表述**成立但不完整** —— 遗漏的 2 份同样是历史继承关系却未被记录。
该不完整已登记为 **KNOWN-ISSUES KI-07**，修正动作与 §11 重写同批（M8）。

**§11 的实际改写方式**（本次已执行）：保留原 11 行的「旧规范名 + 关系」两列不动，
**新增第三列** `现 GAQ 编号 / 当前文件`，并在表头上方加一行说明
「以下旧规范文件已在 `74467f5` 移除，本表由 F-2 补注现存对应项」——
不删除、不重排原文，以免破坏 GAQ-00-01 的历史表述（GAQ-13-02 §10.3 历史基线不可覆盖）。
