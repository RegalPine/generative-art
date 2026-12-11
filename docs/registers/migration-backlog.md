# Migration Backlog（E-6 / M0-14 ＋ F-1 禁止优化清单）

- 基线 commit：`c913c36`｜生成时间：2026-12-10
- 唯一数据源：`docs/registers/architecture-gaps.md`（GAP-001～057，共 **57** 条）
- 生成器（可重跑）：`docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py`
- 阶段名与 Gate 权威源：`docs/writing-block (95).md:591-599`（GAQ-12-03 §8 阶段矩阵）
- 上游文档：`IMPLEMENTATION_PLAN.md` §2.4｜`risks.md`｜`technical-debt.md`｜`docs/adr/`

> **本文件不含 M0 实施动作**。M0 只做基线与治理；此处所有条目都是 **M1～M8 的待办**。

## 0. 速览

| 阶段 | 主归属条数 | P0 | P1 | P2 | Critical | High | Medium | Low |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| M0 工程基线（Gate G0） | **15** | 5 | 10 | 0 | 1 | 8 | 6 | 0 |
| M1 Runtime 与六层语义（G1） | **24** | 10 | 11 | 3 | 2 | 9 | 11 | 2 |
| M2 Scene Model 与 Render Graph（G2） | **4** | 4 | 0 | 0 | 2 | 2 | 0 | 0 |
| M3 Renderer 与输出一致性（G3） | **3** | 1 | 1 | 1 | 0 | 2 | 1 | 0 |
| M4 Worker 与资源管理（G4） | **1** | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| M5 性能与视觉质量（G5） | **4** | 0 | 2 | 2 | 0 | 1 | 3 | 0 |
| M6 Extension 与 Framework Adapter（G6） | **2** | 0 | 2 | 0 | 0 | 1 | 1 | 0 |
| M7 完整质量验证体系（G6 补充验收 / G7 前置） | **2** | 1 | 0 | 1 | 0 | 1 | 1 | 0 |
| M8 产品工程与 NPM 发布（G7） | **2** | 1 | 1 | 0 | 0 | 1 | 1 | 0 |
| **合计** | **57** | 22 | 28 | 7 | 5 | 26 | 24 | 2 |

主归属为 0 条的阶段：**无** —— M0～M8 每段均有主归属条目。跨阶段条目（`workPackageIds` 含 ≥2 个阶段）**21** 条，「主归属」取 WP 串中首次出现的阶段，其余阶段在 §3 表格的 WP 列内完整保留，不做拆分（拆分导致同一 Gap 被重复计数）。复算口径变更见 §6 偏差 3。

---

## 1. 【F-1】M0 禁止优化清单 —— M0 期间不得实施

> 计划 `M0_基线与治理落地:357-359` 要求本清单「**写入 Backlog 顶部并评审确认**」。
> 评审确认发生在 **G-2（G0 Gate 决策记录）**；本表是待评审客体，不是已批准决议。

### 1.1 清单（15 项，逐条来自计划 :358 原文）

| #  | 禁止项（计划原文措辞）                                    | 依赖的架构前置（计划 :359）                   | 关联 GAP（标题已回登记册核实）                       | 最早解禁阶段                | M0 实测状态                     |
| --| ---------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------- | --------------------------- | -------------------------------- |
| 1 | Geometry / Resource Cache | M1 的 Stage Result Cache Key（M1-09） | GAP-002 不存在 Semantic Pipeline | M1-09 落地之后 | `structuredClone`/cache 键新增 0 |
| 2 | dirty-rect | M2 的 Render Graph 编译产物 | GAP-004 不存在 Render Graph | M2-06～M2-08 之后 | `dirtyRect`/`dirty-rect` 新增 0 |
| 3 | layer sort 提升 | M1 六层语义 + ADR-IMP-009 目标六层定义 | GAP-001 六层未贯通；GAP-008 缺 Pattern/Layout/Color | M1 且 ADR-IMP-009 冻结后 | 层级排序逻辑改动 0（`src` diff 无相关 hunk） |
| 4 | shadowBlur 替换（预渲染 glow sprite / offscreen blur） | M3 的 Renderer Contract + 输出一致性判据 | GAP-005 后端硬编码；GAP-023 未声明属性；GAP-045 ctx 超集 | M3 之后，且需 M5 视觉判据（GAP-020） | 新增 0；7 处命中全在基准/断言代码内（测量既有行为） |
| 5 | `Float32Array` 几何缓冲 | M2 Scene 图模型（先解决 `drawCommands: unknown[]`） | GAP-003 `Scene` 持有 `drawCommands: unknown[]` | M2-01 之后 | `Float32Array` 新增 0 |
| 6 | `Path2D` 复用 | M3 的 Renderer Contract | GAP-005 Renderer 后端硬编码 | M3-01/M3-05 之后 | `Path2D` 新增 0 |
| 7 | 合批 / 实例化 | M2 Render Graph + M3 Renderer Contract | GAP-004 不存在 Render Graph；GAP-031 | M2 → M3 之后 | 合批/实例化实现新增 0 |
| 8 | `sample(300)` 自适应分段 | M5 视觉质量判据（无判据即无法证明无质量回退） | GAP-020 视觉质量评价体系缺失；GAP-048 指标不可归因 | M5 且 M7 评审体系就位后 | 采样分段改动 0 |
| 9 | Worker 卸载 `buildScene` | M2-09 Scene 序列化（闭包使 `Scene` 不可结构化克隆） | GAP-014 Worker 未接入执行链；GAP-030 含闭包不可克隆 | M4，前置 M2-09 | 执行链未改动（`Worker` 接入 0） |
| 10 | `performance/adaptive` + `tier` 接入 | M5-01 / M5-02（Runtime 当前硬编码 tier 0） | GAP-013 性能系统未接入；GAP-020 | M5 之后 | `tier` 接入改动 0（B-7 仅改 JSDoc） |
| 11 | `seed` 默认值变更 | 属破坏性公共契约变更，须走 semver 主版本决策 | GAP-040 51/60 preset 与 `seed` 无关 | M8（发布决策），不在 M1～M7 | `seed` 默认值未变（A-6 产物哈希可比前提） |
| 12 | `renderer` 抛错 | M3 的 Renderer Contract（先有可承诺的取值域再抛错） | GAP-005 `renderer` 配置声明未实现 | M3-01/M3-06 之后 | 抛错行为未引入（零运行时行为变更） |
| 13 | `setPreset` 实现 | M1 Semantic Pipeline（M1-13，依赖 M1-09/10/11） | GAP-006 `setPreset()` 空实现；GAP-001 | M1-13 之后 | 仍为空实现（E-4 口径未变） |
| 14 | Scene 结构变更 | M2 Scene Model + ADR-IMP-009 冻结的六层 | GAP-003；GAP-030；GAP-049 `core` 双角色环路 | M2-01/M2-06 之后 | `Scene` 类型未改（`types.ts` 仅注释） |
| 15 | 语义类型收敛 | M1-01 / M1-02 前置的公共类型稳定性分级 | GAP-049；GAP-053 标注覆盖率 1.1% | M1-01/M1-02 之后 | 导出面 376 符号未收敛（C-1 快照 PASS） |

### 1.2 理由（计划 :359 原文）

> 这些优化的正确性依赖 **M1 的 Stage Result Cache Key（M1-09）**、**M2 的 Render Graph 编译产物**、
> **M3 的 Renderer Contract**；提前实施会被后续架构推翻，且在无基线时无法证明收益（**RSK-IMP-009**）。

补充口径 —— 与 **ADR-IMP-024 §6.5** 的衔接（该 ADR §11 步骤 5 明确要求本清单引用其一次性限定）：

1. **本清单自身是一次性的**：它只约束 **M0 窗口**。解禁条件已逐条写入表内「最早解禁阶段」列，
   每条解禁需在对应阶段的工作包评审中单独确认；不存在「整体解除」这一步。
2. **§6.5 的一次性许可覆盖的是另一件事**，不可混用：它只允许 B-5 对 §6.3 冻结清单中的文件做
   三类改动（删除死代码 / 重命名未使用形参 / 纯注释），且**不构成对 §6.3 的永久放宽**。
   本清单**不豁免**该许可，也不得被援引为「M1 起可继续改冻结文件」的先例 ——
   ADR-IMP-024 §6.5 原文即写明 M1 起须**先补测试**再改（其 §11 步骤 6）。
3. 两者共同针对的风险是 **RSK-IMP-009**（性能优化过早掩盖架构错误，`risks.md:266`）：
   提前优化既无法证明收益，又会把尚未冻结的架构选择固化进代码。

### 1.3 机器校验

`node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs` —— 校验两件事：

1. 结构完整性：15 项齐全，且每项都有「依赖的架构前置」「关联 GAP」「最早解禁阶段」；
   引用的每个 `GAP-nnn` 必须存在于 `architecture-gaps.md`（防引用悬空）。
2. 代码侧不变式：M0 变更范围（`5b35032..HEAD`）在 `src` 新增行中不得出现被禁优化的实现关键词。

**本批实测（2026-12-10）**：两套口径必须分开陈述，否则「0 命中」会被误读为「没有任何相关字样」。

口径 A —— **实现特征**（`check-forbidden.mjs` 的判定对象，即真正构成被禁优化的构造）：
`new Float32Array` 0｜`new Path2D` 0｜`structuredClone(` 0｜`createImageBitmap(` 0｜
`dirtyRect`/`dirty_regions` 0｜`batchDraw`/`drawInstanced`/`instancing`/`instanceCount` 0｜
`new OffscreenCanvas(` 0｜`glowSprite` 0。脚本输出原样：

```
F-1 清单行数=15（期望 15）
被禁实现关键词命中：生产路径=0 测量/快照=0
引用的 GAP id 悬空数=0

RESULT: PASS
```

口径 B —— **宽松字样**（`git diff -U0 5b35032..HEAD -- src | grep -c '^+.*<kw>'`，会命中属性名与文案）：
`Float32Array` 0｜`Path2D` 0｜`structuredClone` 0｜`createImageBitmap` 0｜`dirtyRect`/`dirty-rect` 0｜
`shadowBlur` **7**｜`OffscreenCanvas` **2**。两处非零命中逐条核对后确认**均为既有行为的测量或导出快照**，
不是新优化：

| 命中位置 | 性质 | 判定依据 |
| --- | --- | --- |
| `src/benchmarks/fixtures.ts`（`'shadowBlur'` 属性名、`stress` 文案） | D-1 harness 的 ctx 属性清单 | 记录被调用的 setter，不改变渲染行为 |
| `src/benchmarks/render-path.baseline.test.ts`（`expect(sets.has('shadowBlur'))`） | 断言「渲染确实写过该属性」 | 只读断言 |
| `src/benchmarks/render-path.bench.ts`（`shadowOpCount`、抬 glow 放大成本） | D-3 最坏值场景构造 | 基准专用，不在 `src` 生产路径 |
| `src/public-api.snapshot.test.ts`（`isOffscreenCanvasAvailable`） | C-1 导出面快照 | 该符号在基线 `5b35032:src/renderer/offscreen.ts:167` 已存在且未改动 |

> 校验器对口径 B 的文件命中不报警（白名单 `src/benchmarks/`、`*.test.ts`、`snapshot`），
> 但**命中明细仍应人工判读** —— 白名单只保证「不在生产路径」，不保证「语义无害」。
> 上述四处的判定理由即为该人工环节的留痕。

结论：**F-1 的「M0 未实施任何被禁优化」成立**，且判定过程可复跑，不依赖人工承诺。

---

## 2. 字段口径与推导规则

| 列 | 来源 | 说明 |
| --- | --- | --- |
| ID / 标题 / 类别 / 严重性 / 优先级 / 策略 / 状态 | `architecture-gaps.md` §1 索引表逐列搬运 | 不重写、不改写，避免二次漂移 |
| 映射 WP（`workPackageIds`） | §2 小节 `- ` 行内解析 | 与 `tally-gaps.mjs:125` 同口径；`**` 加粗已剥离 |
| 主归属阶段 | WP 串中**首次出现**的 `M<n>` | 取首现而非最小值，见生成器注释中的反例 |
| 依赖 | 该 GAP 小节正文中出现的**其他** `GAP-nnn` | 登记册未单独设 `dependsOn` 字段，故从 `rootCause`/`impact`/`解除条件` 中提取；无则为 `—` |
| 验收条件 | `解除条件：` 行；缺失时退化为 `§8.3 达成度：` 行 | 两种形态逐条已在表内标注；权威全文在登记册 |
| 预估规模 | 由严重性 + 策略推导的**相对量级**（§2.1） | 不是工时；`resolved` 条目标 `—（M0 已闭环）` |

### 2.1 规模的推导规则（公开，便于反驳）

`Critical → L`；`High → redesign 类 L，其余 M`；`Medium → accept-deviation / defer 策略 S，其余 M`；
`Low → S`。档位含义：**S** ≤ 1 人日｜**M** ≈ 1 周｜**L** ≥ 2 周（含设计与验证成本）。

> 不给数字型估算的理由：M0 未采集历史速率数据（A-5 只取测试通过数，D-3 只取耗时），
> 任何「3.5 人日」都属无依据的精确化。GAQ-06-06 §5.2 明确 **Unknown 不得解释为零**，
> 同理不得解释为一个具体数字。M1 起有实际燃尽数据后再回填。

### 2.2 策略分布（实测，用于解释 §2.1）

| 策略 | redesign | remediate | refactor | new | redesign+migrate | redesign（需ADR） | integrate | accept-deviation | defer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 条数 | 8 | 33 | 5 | 3 | 1 | 0 | 2 | 2 | 2 |

---

## 3. 按阶段归类（M0 ～ M8）

表内「验收条件」为登记册原文的单行化摘录；如与 `architecture-gaps.md` 不一致，**以登记册为准并重跑本生成器**。


### 3.0 M0 工程基线（Gate G0） —— 15 条

> 主归属 M0 的条目 = 在 M0 期间已修复（`resolved`）或已排入 M0 计划项（F-3/F-4/G-1/B-3）的 Gap。**已修复 ≠ 已关闭**：GAQ-13-02 §8.3 的 ⑤（规范同步/CHANGELOG）与 ⑥（Gate 批准）统一留待 **G-2**，故本批不标 `verified`。

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-009 | exports 声明 ./styles.css 但产物不存在。 | High / P0 | M0-04（B-1）。 | — | 〔§8.3 达成度行〕①②③④ ✅；⑤（规范同步 / CHANGELOG）与 ⑥（Gate 批准）留待 G-2、F-6 ADR-IMP-023。 | —（M0 已闭环） |
| GAP-010 | ./auto 入口为空实现。 | High / P0 | M0-04（B-2） + M6-16。 | GAP-041 | 〔§8.3 达成度行〕①②③④ ✅；⑤⑥ 留待 G-2。 | —（M0 已闭环） |
| GAP-027 | 测试文件被 tsconfig exclude + eslint project:null 双重排除。 | High / P0 | M0-06（C-4）。 | — | 〔§8.3 达成度行〕①②③④ ✅；CI 侧（G-1）暂把 typecheck:test 记为 non-blocking，故 ⑤ 待 G-1/G-2。 | —（M0 已闭环） |
| GAP-029 | 真实渲染路径无任何性能测量。 | High / P0 | M0-06（D-1～D-4）。 | GAP-013、GAP-028、GAP-040 | 〔§8.3 达成度行〕①③④ ✅，② 部分（真实浏览器侧仍未测）→ 严格说这是「建立了基线」的 resolved，不是「性能达标」的 resolved；G-2 判定须按此措辞。 | —（M0 已闭环） |
| GAP-039 | package-lock.json 数据损坏，阻断 npm ci。 | Critical / P0 | M0-04（A-2）。 | GAP-022 | 跨平台（linux/darwin/win32）各跑一次 npm ci 通过 → 需 CI（GAP-022）提供证据，故本条严格说处于「已修复但未跨平台验证」。 | —（M0 已闭环） |
| GAP-016 | visual-regression.test.ts 命名与能力不符。 | Medium / P1 | M0-05（B-4）；真实视觉回归 → M7-07。 | — | 〔§8.3 达成度行〕①②③④ ✅（npx vitest run 全绿、总数不变）；⑤⑥ 留待 G-2。 | —（M0 已闭环） |
| GAP-017 | README 指标与实际不符。 | Medium / P1 | M0-10（F-3）。 | GAP-057 | F-3 完成后每个数字有 docs/baseline/2026-12-09/ 出处，且新增「已知限制」章节。 | —（M0 已闭环） |
| GAP-018 | 版本不一致、缺 LICENSE、repository 为空。 | High / P1 | M0-04（B-3）、M8-08。 | — | npm pack --dry-run 确认 LICENSE 进入 tarball ✅（total files: 17，含 LICENSE）；A-0 的 registry 差异被消解 ✅（对外口径已改为「从未发布，首个版本 0.1.0」，与 E404 一致）。⚠ 实际发布动作属 M8-08，不在本条关闭范围；§8.3 第 ⑥ 条（验收…… | —（M0 已闭环） |
| GAP-021 | 规范文件命名混乱、重复、无索引 + @/* 死别名。 | Medium / P1 | M0-09（F-2）、M8-06；别名清理 → M1。 | — | docs/specs/INDEX.md 覆盖 109 条映射 + KNOWN-ISSUES.md 记录 (76)/(77) 与 12 处标题不一致；不重命名任何文件（GAQ-13-02 §10.3 历史基线不可覆盖）。 | M |
| GAP-022 | 无 CI/CD、无发布流水线、无依赖安全审计。 | High / P1 | M0-13（G-1）、M8-07。 | — | G-1 workflow 在远端首次绿跑（且 format:check 必须在 B-6 之后加入）。 | M |
| GAP-028 | perf.bench.test.ts 30+ 墙钟断言位于默认 npm test。 | High / P1 | M0-13（G-1）、M7-08。 | — | perf 标签独立（continue-on-error / observe-only），功能测试仍为 blocking。 | M |
| GAP-035 | docs/API_REFERENCE.md 被删除致 README 坏链 + §11 断链。 | Medium / P1 | M0-10（F-4 选 A：恢复 + 历史快照声明头；F-2 修 §11 断链）。 | GAP-018 | 两处链接均可解析，且恢复的 API_REFERENCE 带「历史快照，非权威」声明。 | —（M0 已闭环） |
| GAP-037 | M0 WP 编号在 GAQ-12-01 §5.2 与 PLAN §6.3 间冲突。 | Medium / P1 | M0-08（F-6 / ADR-IMP-020）。 | — | ADR 定稿并在 docs/specs/INDEX.md 标注权威源。 | S |
| GAP-038 | CHANGELOG 声明 [2.0.0] 与 registry 实际状态不一致。 | High / P1 | M0-04（B-3 提交2）、M8-08。 | GAP-018 | 用户就 version 取值决策后，CHANGELOG 与 package.json、registry 三者一致 ✅ —— 决策已下达（0.1.0），三者现均为「未发布，首个版本 0.1.0」。保留事项：历史节的原文未删除，若 M8-08 真要发布，必须再核对这些能力是否已具备 E4 证据（否则该节须移入 docs/register…… | —（M0 已闭环） |
| GAP-057 | README 的 npm install @regalpine/generative-art 不可执行（包从未发布）。 | Medium / P1 | M0-10（B-3 提交2 同批）、M8-08。 | — | README 的安装段落只包含当前状态可执行的命令，且显式声明发布状态与取证出处。✅ 已满足；M8-08 发布后需把 npm install @regalpine/generative-art 重新加回并复核。 | —（M0 已闭环） |

### 3.1 M1 Runtime 与六层语义（G1） —— 24 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-001 | 六层语义与 Runtime 未贯通，语义参数不生效。 | Critical / P0 | M1-08、M1-09、M1-11、M1-14。 | GAP-002、GAP-007 | update(config) 后画面按 config 变化，且由浏览器/离屏像素证据（M3+）与单元断言双重证明。 | L |
| GAP-002 | 不存在 Semantic Pipeline。 | Critical / P0 | M1-08、M1-09、M1-14。 | — | 存在可单测的 Stage 接口 + 至少一条真实链路走通并有 benchmark 对比。 | L |
| GAP-006 | setPreset() 空实现。 | High / P0 | M1-13（依赖 M1-09、M1-10、M1-11）。 | GAP-001 | 切换后场景实际变化，或按 GAQ-00-01 §3.5 改为显式抛 NotImplemented（M0 禁止改行为 → F-1「setPreset 实现」条目）。 | M |
| GAP-007 | Preset Schema 未被运行时消费。 | High / P0 | M1-16、M2-01。 | GAP-001 | 删除 switch (presetId)，preset 成为唯一输入；C-3 基线测试保持 60/60 通过。 | L |
| GAP-008 | 目标六层缺 Pattern / Layout / Color。 | High / P0 | ADR-IMP-009（F-6） → M1-03、M1-04、M1-06、M1-07。 | — | ADR-IMP-009 定稿，且 src/ 目录名在 M0/M1 保持不变（计划硬约束）+ 提供映射表。 | L |
| GAP-025 | 4 份语义模型 + 5 份 renderer 联合 + 2 份 PresetConfig 重复定义。 | High / P0 | M1-01。 | GAP-012 | docs/adr/ADR-IMP-011（领域类型归属）落地 + 重复定义清单归零。 | —（M0 已闭环） |
| GAP-033 | seed 默认 Date.now()，默认路径不可复现。 | High / P0 | M1-01、M1-11。 | — | 默认 seed 固定（或显式 random 开关），M0 禁止改默认值（F-1「seed 默认值变更」条目）。 | M |
| GAP-036 | 4 条依赖方向违规（scene/css→core/types；canvas2d→material/resolver）。 | High / P0 | M1-01、M2-01、M3-01。 | GAP-049 | C-5 守卫覆盖全部 11 条（当前仅 3 条命中）且违规数归零。 | M |
| GAP-040 | 51/60 个 preset 与 seed 完全无关（确定性声明名不副实）。 | High / P0 | M1-16、M2-01（与 Semantic Pipeline 同批）。 | — | 每个 preset 的输出对 seed 敏感且有区分力断言；M0 禁止修（会改变 51 个 preset 的公共可观察输出，违反 ADR-IMP-024）。 | L |
| GAP-049 | core 双角色 → core ↔ geometry 运行时双向依赖 + core ↔ scene 模块图环路。 | High / P0 | ADR-IMP-009 → M1-01、M1-02。 | — | core 角色拆分或显式允许清单 + C-5 pattern 覆盖 core/math/core/seed。 | L |
| GAP-011 | PresetRegistry.getAll() 声明未实现。 | Medium / P1 | M1-16（加 implements + getAll()）。 | — | implements 存在且 getAll() 返回 60 项；C-1 快照同步更新。 | M |
| GAP-012 | 领域模型重复定义（两处 PresetConfig）。 | Medium / P1 | M1-01。 | GAP-025 | 仅存一处定义，另一处为 re-export 或别名，且 public-api 快照无未声明删除。 | —（M0 已闭环） |
| GAP-024 | clamp01(NaN) 返回 NaN，归一化不保证有限值。 | Medium / P1 | M1-01。 | — | 显式契约（抛错或回落默认值）+ 单元测试覆盖 NaN/Infinity。 | M |
| GAP-026 | 12 个真·零引用 barrel 且已漂移（计划原称 8 个）。 | Medium / P1 | M1-02。 | — | 逐个 barrel 有「删除/保留」决议，且 C-1 快照测试保持零漂移。 | M |
| GAP-034 | stop() 后 start() 静默失败，无重启能力。 | Medium / P1 | M1-10。 | — | 重启路径有明确契约（新增合法迁移或抛错），且 core.test.ts 同步更新。 | M |
| GAP-042 | tsup dts 拆分使发布产物数（14）多于 files 预期且名称不稳定。 | Medium / P1 | M1-02、M8-02。 | — | npm pack --dry-run 清单与 exports 一致且无未声明文件。 | M |
| GAP-044 | Preset 注册链从不调用校验 + 白名单 12 项 vs 60 preset（52 warning）。 | Medium / P1 | M1-16。 | — | 注册链调用校验且 60/60 无 warning；计划原预期「会报 error」已被实测证伪（0 error / 52 warning）。 | M |
| GAP-047 | 场景构建函数全为 runtime.ts 私有，无单元级可测入口。 | High / P1 | M1-15。 | — | builder 提为可导出（或内部可注入）单元，并有独立基准指标。 | M |
| GAP-051 | css/（3 文件，行数以 E-1 派生为准，现 321）在 109 份规范中无对应条目。 | Medium / P1 | ADR-IMP-009 → M1-11。 | GAP-056 | 为 CSS 变量能力补规范条目，或在 ADR 中确认其归属并写入 docs/specs/KNOWN-ISSUES.md。 | M |
| GAP-052 | composition→core/seed、field→core/math 等 VALUE 级下层→主干依赖，部分目录不在守卫范围。 | Medium / P1 | M1-01（随六层定义补守卫）。 | — | 守卫覆盖全部目录且首次运行为 0 error（当前为基线豁免态）。 | M |
| GAP-053 | 376 导出仅 4 处 @experimental、0 处 @internal/@deprecated（标注覆盖率 1.1%）。 | Medium / P1 | M1-01、M1-02 前置。 | GAP-056 | api-audit.md §2 分级表的每一级在代码注释中可枚举（脚本可校验数量）。 | M |
| GAP-050 | marketplace/ 176 行仅由 src/index.ts:247 re-export，零生产调用点。 | Medium / P2 | M1-02、M6-07。 | — | 给出 @internal 标注 / 移除 / 真实实现三选一的 ADR 或 WP 结论。 | S |
| GAP-055 | prettier semi:false 与 ESLint no-extra-semi 互斥，两门禁不可同时绿。 | Low / P2 | M1（与 ESLint flat config 迁移同批接管互斥规则集）。 | — | 互斥规则集由 eslint-config-prettier（或 flat config 等价物）统一提供，no-extra-semi 不再需要手工 off。在此之前，M1+ 每次出现同类冲突都应回到本条追加现场，而不是继续 eslint-disable。 | S |
| GAP-056 | 治理证据内嵌手写基线常量（条数/行数），格式化或代码增长即失真。 | Low / P2 | M1（随派生链重建：登记册定量结论改为脚本生成或加基线对照行）。 | GAP-055 | 登记册的定量结论具备可重算路径（脚本或 CI 步骤输出与文件内容比对），且任何以「行数」为口径的指标都注明锚点 commit。在此之前，M1+ 的代码量变化都应视为口径漂移而非结论变化。 | S |

### 3.2 M2 Scene Model 与 Render Graph（G2） —— 4 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-003 | Scene 直接持有 drawCommands: unknown[]。 | Critical / P0 | M2-01、M2-06。 | GAP-008 | drawCommands 从公共 Scene 中移除，E-3 已标 unstable / to-be-replaced-in-M2 作为前置豁免。 | —（M0 已闭环） |
| GAP-004 | 不存在 Render Graph。 | Critical / P0 | M2-06、M2-07、M2-08、M3-01。 | — | 至少 Canvas2D 与 WebGL 两条后端由同一 Graph 驱动，且 M3-11 一致性套件通过。 | L |
| GAP-030 | Scene/ArtCurve 含闭包，不可结构化克隆 → 阻断 Worker 化。 | High / P0 | M2-09（Scene 序列化）。 | — | M2-09 提供纯数据 Scene 表示 + 序列化测试通过。 | L |
| GAP-031 | DrawCommand 全 unknown/string，无批处理信息。 | High / P0 | M2-06、M3-01。 | GAP-003 | Render Graph 取代 drawCommands，且 Scene 公共类型无 unknown[]。 | L |

### 3.3 M3 Renderer 与输出一致性（G3） —— 3 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-005 | Renderer 后端硬编码，renderer 配置声明未实现。 | High / P0 | M3-01、M3-05、M3-06。 | — | 4 个取值全部有运行证据，或（若 M3 前不做）types.ts JSDoc + README + docs/specs/KNOWN-ISSUES.md 三处一致声明「当前忽略」。M0 已完成 JSDoc 侧。 | M |
| GAP-023 | canvas2d.ts:85 读未声明的 Scene.background（全仓唯一 any）。 | High / P1 | M3-09（输出与色彩空间）+ M2-01。 | — | Scene.background 正式声明且 grep "as any" src = 0。 | —（M0 已闭环） |
| GAP-045 | D-1 ctx 方法清单为能力超集，4 场景仅触达 10/14。 | Medium / P2 | M3-02、M3-11。 | — | 场景集扩含渐变与闭合路径且各分支均有指标。 | S |

### 3.4 M4 Worker 与资源管理（G4） —— 1 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-014 | Worker / OffscreenCanvas 未接入执行链。 | High / P1 | M4-01、M4-02、M4-03、M4-04、M4-08、M4-10（前置 M2-09 序列化；M4-05/06/07/09 浏览器接入延后）。 | GAP-022、GAP-030 | 至少一个 stage 在 Worker 中执行且结果回主线程渲染，浏览器侧有证据（M4-10）。 | M |

### 3.5 M5 性能与视觉质量（G5） —— 4 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-013 | 性能系统未接入 Runtime（硬编码 tier 0）。 | High / P1 | M5-06（前置 M5-01、M5-02;接线延后 M7）。 | — | tier 由检测得出且 maxGeometryCount 取自 getTierConfig(tier)，并有 M5-07 固定场景基准对比。 | M |
| GAP-032 | FPSMonitor 只算平均 FPS（违反 GAQ-06-01 §7.3）。 | Medium / P1 | M5-02（回流 monitor 公共出口延后 M5-06 接线）。 | — | 指标集与 GAQ-06-01 §7.3 一致且 M5-01 预算体系可消费。 | M |
| GAP-020 | 视觉质量评价体系完全缺失。 | Medium / P2 | M5-08、M5-09（前置 M2-03 快照;完整 10 维 + 专家评审延后 M7-10）。 | — | M5-08 最小可用引擎 + M7-10 基准与专家评审。 | M |
| GAP-048 | 性能基线未在 --expose-gc 下采集，内存指标不可归因。 | Medium / P2 | M5-05（真实采集延后 M7-08）。 | — | --expose-gc 下的分配/存活双指标 + 至少 5 次重复的离散度。 | S |

### 3.6 M6 Extension 与 Framework Adapter（G6） —— 2 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-019 | React / Vue Adapter 非 hooks/组件实现。 | Medium / P1 | M6-08、M6-09、M6-10、M6-11。 | — | M6-16 验证通过（含 SSR/Hydration）。 | M |
| GAP-041 | autoInit() 无实参调用抛 ReferenceError（默认参数在模块求值期之外才安全）。 | High / P1 | M6-16。 | — | 显式传 root 可正常工作 + 无实参在非浏览器环境安全降级，两者均有测试。 | —（M0 已闭环） |

### 3.7 M7 完整质量验证体系（G6 补充验收 / G7 前置） —— 2 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-015 | 测试体系仅 node 环境，无浏览器/契约/集成层。 | High / P0 | M7-01～M7-12。 | GAP-020、GAP-022、GAP-028 | GAQ-09 的 10 份规范逐条有对应测试类型与证据。 | M |
| GAP-046 | vitest.config.ts:12 排除 src//index.ts 致覆盖率虚高。 | Medium / P2 | M7-01。 | — | 覆盖率报告区分「可测代码」与「纯 re-export」，或给出显式排除理由。 | M |

### 3.8 M8 产品工程与 NPM 发布（G7） —— 2 条

| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-043 | 发布的 d.ts 依赖 @webgpu/types 全局，消费者侧不可独立编译。 | High / P0 | M8-03（+ M0 只登记）。 | — | examples/ 消费者工程在纯净 npm i @regalpine/generative-art 下 tsc 通过。 | M |
| GAP-054 | ADR-IMP-001～008 只有「标题 + 一句决定」，未按 GAQ-13-01 §4.3 十五段建档。 | Medium / P1 | M8（与 ADR-IMP-018 重命名、ADR-IMP-019 第二批冻结同批）。 | — | docs/adr/ 下存在 ADR-IMP-001～008 八个文件，且。 | M |

---

## 4. 阶段前置依赖

「依据」列只收录登记册中**显式书写**的依赖语句或已冻结的 ADR 引用；未显式书写者标
「推断（须 G-2 确认）」，不与实证依赖混列。

| 阶段 | 前置 | 依据（一手） |
| --- | --- | --- |
| M1 Runtime 与六层语义（G1） | M0 出口（G-2 / G0 Gate 批准）+ ADR-IMP-009 六层定义冻结 | GAP-008 → ADR-IMP-009（F-6 已冻结）；GAP-006 → 登记册原文「依赖 M1-09、M1-10、M1-11」 |
| M2 Scene Model 与 Render Graph（G2） | M1 六层语义贯通（GAP-001 / GAP-002） | GAP-003 的 `drawCommands`、GAP-004 的 Render Graph 均以 M1 语义产出为输入（**推断，须 G-2 确认**） |
| M3 Renderer 与输出一致性（G3） | M2 Render Graph 编译产物（M2-06～M2-08） | GAP-004 的 WP 串含 `M3-01`；GAP-031 → `M2-06、M3-01`；GAP-023 属输出一致性 |
| M4 Worker 与资源管理（G4） | M2-09 Scene 序列化（先解除闭包阻断） | 登记册原文「**前置 M2-09 序列化**」（GAP-014）；GAP-030 含闭包不可 `structuredClone` |
| M5 性能与视觉质量（G5） | M3 渲染输出可度量 + M5-01 / M5-02 采集器 | 登记册原文「依赖 M5-01、M5-02」（GAP-013）；GAP-020 视觉质量评价体系完全缺失 |
| M6 Extension 与 Framework Adapter（G6） | M1 语义层 + M3 Renderer Contract | GAP-019 → M6-08～M6-11；GAP-010 残留 GAP-041 → M6-16；GAP-050 → M1-02、M6-07 |
| M7 完整质量验证体系（G6 补充验收 / G7 前置） | M4～M6 能力面稳定（否则评审对象仍在变动） | GAP-015 → `M7-01～M7-12`；GAP-016 真实视觉回归 → M7-07；GAP-028 → M7-08 |
| M8 产品工程与 NPM 发布（G7） | M7 完整质量验证体系通过 | GAP-022 → M8-07、GAP-018 / GAP-038 → M8-08、GAP-021 → M8-06、GAP-042 → M8-02、GAP-054 → M8 |

> 跨阶段的硬阻塞：**M4 的全部工作包被 GAP-030 阻断**（`Scene`/`ArtCurve` 含闭包 → 不可
> `structuredClone`），因此 GAP-030（M2-09）必须先于任何 Worker 卸载动作完成 —— 这也是
> F-1 第 9 项把解禁条件写为「M4，前置 M2-09」的原因。

---

## 5. 出口条件核对（计划 :351 → GAQ-12-03 §6.7 第 3 条）

| 断言 | 实测 | 判定 |
| --- | --- | --- |
| 每条 Gap 至少映射到 1 个 WP | 57/57，无缺失 | **PASS** |
| GAP-001～010 均有 WP | 10/10 | **PASS** |
| GAP-001～010 均有验收条件 | 10/10 | **PASS** |
| 57 条全部有验收条件（含两种排版形态） | `§8.3 达成度` 5 条；`解除条件` 52 条 | **PASS** |
| F-1 清单条目齐全（计划 :358 共 15 项） | 15/15 | **PASS** |
| M0 未实施被禁优化（代码侧关键词） | 由 `evidence/E-6/check-forbidden.mjs` 判定（逐 commit 口径，命中明细见 §1.3）；最近一次实测 exit=0，记录于 `evidence/G-1/raw/quality-steps-run3-post-g1b.txt` | **PASS（引自该 run，非生成器自判）** |

---

## 6. 与计划及登记册的偏差（如实披露，不自行抹平）

1. **范围偏差**：计划 E-6（`:350`）写「GAP-001～037 → 按 M1～M8 归类」，但登记册在 M0 执行
   期间已增长至 **GAP-057**（GAP-038～053 来自 M0 期间一手实测、GAP-054 来自 F-6 ADR 建档、GAP-055～056 来自 B-6 的工具链冲突与口径副作用、GAP-057 来自 B-3 提交2 的 README 复核）。
   来源归属取自生成器的 `GAP_ORIGIN` 区间表，新增 GAP 而不补来源时生成器直接失败，
   不再依赖人工同步这句话。
   依 ADR-IMP-020 §6 第 5 条「登记册新增 Gap 必须同批进入 Backlog」，本表覆盖
   **GAP-001～057**。**该范围扩大需在 G-2 由用户复核确认**，不是本批擅自加严。
2. **阶段覆盖偏差**：计划要求按 **M1～M8** 归类，但实测有 **15 条主归属为 M0**
   （M0 期间已修复或已排入 M0 计划项）。把它们塞进 M1～M8 会制造虚假待办，故增设
   §3.0 一节并注明「已修复 ≠ 已关闭（⑤⑥ 留 G-2）」。
3. **M4 主归属 0 条**：初版脚本按 `min(stages)` 取主归属时 `GAP-014` 被误判为 M2
   （其 WP 串为 `M4-01、M4-03、M4-05、M4-06（前置 M2-09 序列化）`）。改为「首现即主归属」后
   `GAP-014 → M4`，M4 不再为 0；此处保留说明以免后续读者再被排序口径误导。
4. **验收条件存在两种排版形态**：52 条用 `解除条件：`，
   5 条（GAP-009/010/016/027/029 等 M0 已 `resolved` 项）用
   `§8.3 达成度：` 表达等价信息。GAP-021 写作 `解除条件（M0 口径）：`。
   生成器对三者统一识别，**不要求改写登记册**。
5. **依赖列是提取而非声明字段**：`ArchitectureGap` 17 字段中无 `dependsOn`，
   本表的「依赖 GAP」由小节正文的 `GAP-nnn` 提及提取，可能包含「被本条导致的 GAP」而非
   「本条的前置」。逐条语义仍需 M1 规划时人工定向；机器提取只为保证**不漏项**。
   仅提取**登记册中已存在**的 id：正文若提到尚未建档的编号（GAP-057 正文提及 GAP-058），
   该提及不进依赖列，只在生成器控制台输出悬空清单 —— 否则 Backlog 会引用不存在的条目。
6. **规模列无工时依据**：见 §2.1。M1 起须以真实燃尽数据回填，否则该列不可用于排期承诺。

---

## 7. 复核命令

```bash
# 重跑本文件（幂等；输出差异即为登记册与 Backlog 的漂移信号）
python3 docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py

# F-1 结构与代码侧不变式
node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs

# 上游登记册自检（GAP 总数、字段完整性、词表）
node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs

# M0 关键词命中复核（须逐条判读，脚本只列明细）
node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs
```

> **口径警告（B-6 之后生效）**：不要用 `git diff -U0 5b35032..HEAD -- src | grep -nE '^\+.*(Float32Array|…)'`
> 这类**累积 diff** 命令做命中复核。B-6 的纯格式化 commit 会把既有实现行重新排版，这些行在累积 diff
> 里全部变成 `+` 行 ⇒ 命中从未改动过的既有实现（实测 2 条假阳性，`src/renderer/webgl/gradient.ts`）。
> 正确口径是**逐 commit** 扫描并跳过 `style:` 格式化 commit，已由 `check-forbidden.mjs` 实现；
> 取证见 `evidence/B-6/raw/forbidden-false-positive.txt`。

