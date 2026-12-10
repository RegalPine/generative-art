# ADR-IMP-009: 采用 GAQ-01-07 / GAQ-02 的六层语义定义（Geometry / Pattern / Layout / Motion / Color / Material）

## Metadata

- Status: **Accepted**（见 §14 的单批准人偏差声明；G-2 需复核确认）
- Date: 2026-12-10
- Decision Owner: 架构负责人
- Reviewers: Runtime 负责人、渲染负责人、Extension 负责人
- Decision Type: Architecture（语义分层）
- Importance: **D0**（GAQ-13-01 §6.2：需完整架构评审 + Architecture Owner 正式批准）
- Reversibility: **Difficult**（层定义决定 M1 全部 WP 的归属，改回需重做契约映射）
- Affected Domains: 六层语义、`src/field`、`src/composition`、`src/material`、`src/renderer`
- Related Specifications: GAQ-00-01 §4.4 / §4.6、GAQ-01-07、GAQ-02-01～06
- Related Decisions: ADR-IMP-010（Field 归属）、ADR-IMP-011（Composition→Layout）、ADR-IMP-012（Color 独立）
- Supersedes: 无（但**修订** GAQ-00-01 §4.4 的六层枚举）

## 1. Context

仓库同时存在三套「层」的说法，且都仍在被引用：

1. **GAQ-00-01 §4.4（旧六层）**：`Geometry / Field / Composition / Motion / Material / Renderer`
2. **GAQ-01-07 + GAQ-02-01～06（新六层）**：`Geometry / Pattern / Layout / Motion / Color / Material`
3. **代码现实**：`src/` 下为 `geometry` `field`（7 文件 / 1,465 行）、`composition`（6 / 1,185）、
   `motion`（580）、`material`（7 / 734）、`renderer`（22 文件 / 3,151），
   **不存在** `pattern` `layout` `color` 目录。

`docs/IMPLEMENTATION_PLAN.md` §3 把这一冲突登记为 ADR-IMP-009，并在 §2.4 记为
`GAP-008`（目标六层缺 Pattern / Layout / Color，`High` / `P0`）。

## 2. Problem Statement

不决策的直接后果：

- **M1 无法开工**：M1-03（Pattern Layer）、M1-04（Layout）、M1-06（Color）三个 WP 的
  规范依据取决于选哪套层名；选旧六层则这三个 WP **没有对应规范**（GAQ-02 是按新六层写的
  6 份独立规范）。
- **返工放大**：若 M1 中途改层定义，已建立的契约、类型、测试全部重做（RSK-IMP-002，`High`）。
- **能力虚报持续**：`Renderer` 被列为语义层是 `Scene.drawCommands`（GAP-003）存在的概念根源。

## 3. Constraints

- **C1（本 ADR 的核心约束）**：M0/M1 期间 `src/` 目录名**一律不变**，不移动、不重命名任何文件。
- **C2**：公共导出面已被 `src/public-api.snapshot.test.ts`（C-1）锁定 —— 376 个符号
  （value 231 / type 144 / both 1）任何路径变化都会使快照失败。
- **C3**：M0 的核心取舍是「零运行时行为变更」，本 ADR 只能改**定义与文档**，不能改代码。
- **C4**：`field/operations.ts` 与 `composition/composition.ts` 在公开导出面内且**零测试覆盖**
  → 移动它们属无护栏破坏性变更（ADR-IMP-024 明确禁止）。
- **C5**：README 已公开承诺旧六层，M0 只能加指引，不能反复改（F-3 第 7 项）。

## 4. Decision Drivers

- **DD1**：哪套定义能让 M1 的 16 个 WP 全部有规范依据？
- **DD2**：哪套定义与代码现实的距离最近（返工最小）？
- **DD3**：哪套定义不破坏 GAQ-02 这一「M1 全部语义范围」的规范集合？
- **DD4**：`Renderer` 是否应属于语义层？

## 5. Considered Options

### Option A — 保留 GAQ-00-01 旧六层（Geometry/Field/Composition/Motion/Material/Renderer）

- 优点：与当前目录名**完全一致**，零映射成本。
- 否决理由：① GAQ-00-01 §4.4 **自我矛盾** —— 同段已写「Renderer 工程上必须通过独立的渲染
  抽象实现」，且 §4.6 单独列出 Rendering Abstraction Layer；② GAQ-02 是 6 份独立规范，
  构成 M1 的全部语义范围，选旧六层会让 **M1-03/04/06 失去规范依据**；③ `SceneLayer.drawCommands`
  （GAP-003，Critical/P0）正是「Renderer 被算作语义层」的产物，保留旧六层等于为缺陷背书。

### Option B — 七层混合（新六层 + Field 作为独立第七层）

- 优点：无需解释 Field 的去向。
- 否决理由：凭空加层**无任何规范支撑**；Field 的归属本属 ADR-IMP-010 的决议范围，
  在此预判会剥夺该 ADR 的决策空间；且违反「六层」这一贯穿 GAQ-01/GAQ-02 的不变量。

### Option C — 采纳新六层并立即重命名目录（`field/` → `pattern/` 等）

- 优点：定义与代码一步到位。
- 否决理由：**直接违反 C1/C2/C4** —— `field/` 7 文件 + `composition/` 6 文件全部落在
  公开导出面内（`public-api-inventory.md`），其中 `field/operations.ts`（252 行）零覆盖，
  重命名 = 无护栏的破坏性变更，且会让 M0 基线归因失效。

### Option D — 采纳新六层 + 目录名冻结 + 契约层映射表（**选中**）

## 6. Decision

**采纳 GAQ-01-07 / GAQ-02 的六层定义作为目标基线**：

```
Geometry / Pattern / Layout / Motion / Color / Material
```

并作出四项具体决定：

1. **修订 GAQ-00-01 §4.4**：把 `Renderer` 从六层枚举中移出，归入 §4.6 Rendering Abstraction Layer。
2. **建立层名 ↔ 目录映射表**（见 §10），新层名**只在契约层引入**，不触碰文件系统。
3. **目录名冻结（硬约束）**：M0 与 M1 期间 `src/` 全部目录名保持不变；任何重命名动作
   推迟到 **M8-06**，且必须先有导出面兼容策略（re-export 垫片 + 消费者测试）。
4. **M0 对 README 只做指引**：加一行「目标六层定义见 ADR-IMP-009」，**不改写**六层描述正文
   （理由：决议刚冻结即改 README 会造成二次变更，与 F-3 的「每个数字可溯源」原则冲突）。

Field / Layout / Color 的具体归属分别由 **ADR-IMP-010 / 011 / 012** 决议，本 ADR 只定顶层框架。

## 7. Rationale

选择 D 的四个理由：

1. **此刻决议的返工成本恰好为零** —— `pattern` `layout` `color` 三个模块**目前均不存在**
   （capability-matrix §2 记为 `Missing`）。等 M1 建好再改，代价是 3 个 WP 的返工。
2. **把「改定义」与「改代码」解耦**（对应 R-11 的缓解设计）：即使层名仍有争议，
   只要目录不动就不产生返工；这使 ADR-009 可以立即批准而不阻塞 M1。
3. **与验收规范同源**：GAQ-02 的 6 份规范是 M1 出口条件的判定依据，层名不一致会导致
   Gate Decision Record 无法逐条对应。
4. **消除缺陷的概念根源**：Renderer 出列后，GAP-003 从「设计选择」被正名为「边界违规」，
   M2 的 Scene / Render Graph 分离才有明确判据。

## 8. Consequences

**正面**：

- M1-03 / M1-04 / M1-06 获得规范依据；GAP-008 可由 `analyzing` 转为已决议。
- 后续所有「层」的讨论有单一权威定义。

**负面 / 代价（必须公开）**：

- **三套名字将长期并存**（层名 ↔ 目录名 ↔ 类型名），新人认知成本上升 → 由 §10 映射表缓解。
- README 的旧六层描述与 ADR 不一致的状态将持续到 M8 → 已在 F-3 第 7 项登记为已知偏差。
- GAQ-00-01 需实际修订，但规范修订属 M8-06 范围 → M0 仅在 `docs/specs/KNOWN-ISSUES.md` 登记。

## 9. Compatibility Impact

- **无破坏性变更**：本 ADR 不改动任何代码、类型、导出或产物。
- 依据：M0 结束时 `npm run typecheck` = 0 error、`npm test` = 9 files / 127 passed、
  产物仍为 14 个、C-1 快照未变。
- 面向未来：因 §6 第 3 条的目录冻结，消费者在 M1 期间**不会**遭遇 import 路径变化。

## 10. Migration Requirements

**层名 ↔ 目录映射表（本 ADR 的执行产物，M1 全程有效）**：

| 目标层   | 现有目录 / 文件                             | M1 动作                                                  | 依据 ADR |
| -------- | ------------------------------------------- | -------------------------------------------------------- | -------- |
| Geometry | `src/geometry/`                             | 直接对接，无需迁移                                       | —        |
| Pattern  | `src/field/`（7 文件 / 1,465 行）           | 保留目录名，作为 Pattern 的生成规则子域                  | **010**  |
| Layout   | `src/composition/`（6 文件 / 1,185 行）     | 保留目录名，视为 Layout 的现有实现                       | **011**  |
| Motion   | `src/motion/`（580 行，未接入）             | 接线 + 重建契约                                          | —        |
| Color    | `src/material/color.ts`（**8 个导出符号**） | 保留文件位置，新建 `src/color/` 作契约所有者并 re-export | **012**  |
| Material | `src/material/`（7 文件 / 734 行）          | 收窄为「视觉表现」（填充/描边/混合/效果）                | 012      |
| Renderer | `src/renderer/`（22 文件 / 3,151 行）       | **移出语义层**，归 GAQ-00-01 §4.6                        | 本 ADR   |

后续迁移要求：

- **MR1**：`docs/specs/INDEX.md`（F-2）须登记「GAQ-00-01 §4.4 待按本 ADR 修订」。
- **MR2**：M1-01 建立语义契约时，层名只出现在**类型与文档**中，目录结构不变。
- **MR3**：M8-06 若决定重命名目录，必须先提供 re-export 垫片并通过消费者测试。

## 11. Implementation Plan

| 步骤 | 动作                                                    | 阶段          |
| ---- | ------------------------------------------------------- | ------------- |
| 1    | 本 ADR 定稿并登记 `docs/adr/`（F-6）                    | **M0 已完成** |
| 2    | `architecture-gaps.md` GAP-008 → `planned`，补 ADR 引用 | M0（E-6 时）  |
| 3    | README 加指引行「目标六层定义见 ADR-IMP-009」           | **M0 已完成（F-3）**     |
| 4    | `docs/specs/KNOWN-ISSUES.md` 登记 GAQ-00-01 §4.4 待修订 | M0（F-2）     |
| 5    | `migration-backlog.md` 按 §10 映射表归类 M1 各 WP       | M0（E-6）     |
| 6    | M1-01/03/04/06 依映射表建立契约（不动目录）             | M1            |
| 7    | 实现位置：`src/domain/` 契约 + 六层 `src/{geometry,field,composition,motion,color,material}/stage.ts` + `src/scene/semantic-scene.ts`（`PIPELINE_PRESET_IDS` 仅 flow），见 CHANGELOG `[Unreleased]` | **M1 已完成（flow）** |

## 12. Verification Criteria

- **V1**：`docs/adr/ADR-IMP-009.md` 存在且含 §4.3 的 15 段结构。
- **V2**：`grep -rn "src/field\|src/composition" docs/adr/ADR-IMP-010.md docs/adr/ADR-IMP-011.md`
  可确认目录名冻结被下游 ADR 继承。
- **V3**：M1 结束时任一 `src/` 目录**未发生重命名**（`git log --diff-filter=R --name-only` 应为空）。
- **V4**：C-1 快照测试自本 ADR 落地后始终通过（证明导出面未被波及）。

## 13. Risks

- **RSK-IMP-002**（六层定义冲突未及时冻结致返工）：本 ADR 是其主缓解措施，状态 `treating`。
- **RSK-IMP-012**（规范体系过度扩展）：GAQ-00-01 的实际修订被推迟到 M8，期间文档与决议不一致。
- 新增风险：**映射表失效** —— 若 M1 有人按层名新建目录而不更新本表，会出现第四套命名。
  缓解：把 §10 表作为 M1 WP 的验收前置条件。

## 14. Review Conditions

- 触发重审：① GAQ-02 系列发生任何实质修订；② M1 出现无法归入六层的第四类语义概念；
  ③ M8-06 启动目录重命名决策。
- **单批准人偏差（如实披露）**：GAQ-13-01 §6.1 要求「Critical（此处 D0）决策应尽可能避免提出、
  批准和验证完全由同一责任主体完成」。本仓库为**单一维护者**，该条**未被满足**，
  本 ADR 的 `Accepted` 由项目负责人单方批准。已登记为治理偏差，须在 **G-2 G0 Gate 决策记录**
  中由用户复核确认；若用户不认可，状态按 §5.4 记为 `Proposed` 并保留变更历史。
- 状态变更历史（GAQ-13-01 §5.4）：`Proposed`（2026-12-10，E-4 期间 GAP-008 记 `analyzing`）
  → `Accepted`（2026-12-10，F-6 定稿；变更人：架构负责人；依据：本文件 §5～§7；
  关联变更请求：M0 计划 F-6）。**注意 §5.3：Accepted 不代表已实施** —— 实施项见 §11 步骤 2～6。

## 15. References

- `docs/baseline/2026-12-09/module-inventory.md:17` —— §目录清单（17 目录全表；实测行锚：
  `field` **`:27`** 7 文件 / 1,465 行、`composition` **`:28`** 6 / 1,185、`material` **`:26`** 7 / 734、
  `renderer` **`:23`** 22 / 3,151）
- `docs/baseline/2026-12-09/module-inventory.md:60` —— §barrel 引用实况（12 个真·零引用 barrel，`:67` 枚举，
  说明「目录存在」不等于「层已接入」）
- `docs/baseline/2026-12-09/public-api-inventory.md:10` —— §1 入口面；`:18` §2 导出类别构成（376 = value 231 + type 144 + both 1）
- `docs/registers/capability-matrix.md:38` —— §2 按规范系列矩阵（`pattern`/`layout`/`color` 均 `Missing`）；
  `:183` 六条链路断点；`:226` 状态变化
- `docs/registers/architecture-gaps.md` —— GAP-008（本 ADR 的目标）、GAP-003（Renderer 误列为语义层的产物）
- `docs/baseline/2026-12-09/dependency-graph.md:11` —— §实测规模；`:30` 双向环（2-节点，一手 file:line）、
  `:45` 本质 3-节点环（`core` 双角色与 `core ↔ geometry` 运行时环结论 —— GAP-049，与目录冻结约束同源）
- **`docs/baseline/2026-12-09/dependency-graph.md:22` —— 小节标题即为「⚠️ 计划前提被证伪（重要，须进入
  ADR-IMP-009 输入）」**：该文件自证「六层中 `material`/`renderer`/`core` 的 types 均为叶」的计划前提不成立
  （`:25`），本节即按该要求作为本 ADR §3 Constraints「目录冻结」的输入取证
- `docs/writing-block.md:615-627` —— GAQ-00-01 §4.4 原文（旧六层）与 §4.6（Rendering Abstraction）
- `docs/IMPLEMENTATION_PLAN.md:212` —— ADR-IMP-009 的登记条目与推荐决议
- `docs/writing-block (99).md:220-267` —— GAQ-13-01 §4.3 十五段结构；`:383-388` 审批矩阵；
  `:379` 单主体偏差依据；`:340` / `:347-359` 状态边界与变更历史要求
