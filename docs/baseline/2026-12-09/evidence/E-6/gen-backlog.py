#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""E-6 / F-1 生成器：docs/registers/migration-backlog.md

设计约束（务必遵守，否则产物失真）：
1. 唯一数据源 = docs/registers/architecture-gaps.md，禁止在本脚本内手抄 Gap 字段。
   手抄会让 Backlog 与登记册漂移，而「每条 Gap 至少映射到 1 个 WP」是可机检的不变式。
2. 字段解析口径与 tally-gaps.mjs:125 保持一致 —— 只把以 `- ` 开头的行视为字段行，
   因此 `workPackageIds:` 必须落在 `- ` 行内（F-6 期间已因此踩过一次）。
3. 「预估规模」不是工时：M0 没有历史速率数据（A-5/D-3 未采集工时），故只给相对量级，
   并把推导规则公开在 §2，供 G-2 复核。凭空写数字违反 GAQ-06-06 §5.2「Unknown 不得解释为零」。

重跑：python3 docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py
"""
import re
import sys
import pathlib
import collections

# 输出全是给人/CI 看的日志，不参与产物计算。Windows 控制台默认 cp936，日志里的
# ✓ 会直接 UnicodeEncodeError —— 且崩在 OUT.write_text 之后，等于产物已正确却返回
# 非零退出码，让 `derived evidence must be up to date` 这一步在 Windows 上必然误红。
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parents[5]
SRC = ROOT / "docs/registers/architecture-gaps.md"
OUT = ROOT / "docs/registers/migration-backlog.md"

# 阶段名权威源：docs/writing-block (95).md:591-599（GAQ-12-03 §8 阶段矩阵）
STAGE_NAME = {
    0: "M0 工程基线（Gate G0）",
    1: "M1 Runtime 与六层语义（G1）",
    2: "M2 Scene Model 与 Render Graph（G2）",
    3: "M3 Renderer 与输出一致性（G3）",
    4: "M4 Worker 与资源管理（G4）",
    5: "M5 性能与视觉质量（G5）",
    6: "M6 Extension 与 Framework Adapter（G6）",
    7: "M7 完整质量验证体系（G6 补充验收 / G7 前置）",
    8: "M8 产品工程与 NPM 发布（G7）",
}
# 阶段前置：`(前置, 依据)`，依据只收录登记册原文或已冻结 ADR 的引用，推断项显式标注
predep = {
    1: (
        "M0 出口（G-2 / G0 Gate 批准）+ ADR-IMP-009 六层定义冻结",
        "GAP-008 → ADR-IMP-009（F-6 已冻结）；GAP-006 → 登记册原文「依赖 M1-09、M1-10、M1-11」",
    ),
    2: (
        "M1 六层语义贯通（GAP-001 / GAP-002）",
        "GAP-003 的 `drawCommands`、GAP-004 的 Render Graph 均以 M1 语义产出为输入（**推断，须 G-2 确认**）",
    ),
    3: (
        "M2 Render Graph 编译产物（M2-06～M2-08）",
        "GAP-004 的 WP 串含 `M3-01`；GAP-031 → `M2-06、M3-01`；GAP-023 属输出一致性",
    ),
    4: (
        "M2-09 Scene 序列化（先解除闭包阻断）",
        "登记册原文「**前置 M2-09 序列化**」（GAP-014）；GAP-030 含闭包不可 `structuredClone`",
    ),
    5: (
        "M3 渲染输出可度量 + M5-01 / M5-02 采集器",
        "登记册原文「依赖 M5-01、M5-02」（GAP-013）；GAP-020 视觉质量评价体系完全缺失",
    ),
    6: (
        "M1 语义层 + M3 Renderer Contract",
        "GAP-019 → M6-08～M6-11；GAP-010 残留 GAP-041 → M6-16；GAP-050 → M1-02、M6-07",
    ),
    7: (
        "M4～M6 能力面稳定（否则评审对象仍在变动）",
        "GAP-015 → `M7-01～M7-12`；GAP-016 真实视觉回归 → M7-07；GAP-028 → M7-08",
    ),
    8: (
        "M7 完整质量验证体系通过",
        "GAP-022 → M8-07、GAP-018 / GAP-038 → M8-08、GAP-021 → M8-06、GAP-042 → M8-02、GAP-054 → M8",
    ),
}


def parse():
    raw = SRC.read_text(encoding="utf-8")

    # --- §1 索引表：ID | 标题 | 类别 | 严重性 | 优先级 | 策略 | 目标 | 状态 | 证据 ---
    meta = {}
    for line in raw.split("\n"):
        m = re.match(r"^\| (GAP-\d{3}) \|(.*)$", line)
        if not m:
            continue
        c = [x.strip() for x in m.group(2).split("|")]
        meta[m.group(1)] = {
            "title": c[0],
            "category": c[1],
            "severity": c[2],
            "priority": c[3],
            "strategy": c[4],
            "target": c[5],
            "status": c[6],
            "evidence": c[7],
        }

    # --- §2 逐条小节 ---
    parts = re.split(r"^#### (GAP-\d{3})", raw, flags=re.M)[1:]
    rows = []
    for gid, body in zip(parts[0::2], parts[1::2]):
        # 截断到下一个 `##` / `###`，否则最后一条会把 §3 自检块的内容当作自身字段
        body = re.split(r"^#{2,3} ", body, maxsplit=1, flags=re.M)[0]
        field_lines = "\n".join(l for l in body.split("\n") if l.startswith("- "))

        wp = re.search(r"workPackageIds:\s*(.+)", field_lines)
        if not wp:
            sys.exit(f"✗ {gid} 无 workPackageIds（与 tally-gaps 同口径解析）")
        wp_raw = wp.group(1).strip()

        # primary stage = WP 字符串中**首次出现**的 M<n>，而非最小值。
        # 反例：`**M4-01…**（前置 M2-09 序列化）` 取最小值会得到 M2，把 Worker 条目错分进 M2。
        seq = [int(t) for t in re.findall(r"\bM([0-8])\b", wp_raw)]
        if not seq:
            sys.exit(f"✗ {gid} 的 workPackageIds 未含任何 M<n>：{wp_raw}")
        primary = seq[0]

        acc = re.search(r"解除条件(?:（[^）]*）)?[：:]\s*(.+)", body)
        acc_kind = "解除条件"
        if not acc:
            acc = re.search(r"§8\.3 达成度[：:]\s*(.+)", body)
            acc_kind = "§8.3 达成度"
        if not acc:
            sys.exit(f"✗ {gid} 既无解除条件也无 §8.3 达成度")

        # 依赖列只收录**登记册中真实存在**的 GAP id。反例：GAP-057 正文的「编号说明」
        # 提到 GAP-058（决策记录 §13 第 12 项若获批将占用的号），那是一条尚未存在的编号，
        # 写进依赖列即制造悬空引用。被剔除的悬空提及单独收集，在 §6 与控制台如实列出。
        deps = sorted((set(re.findall(r"GAP-\d{3}", body)) & set(meta)) - {gid})
        dangling = sorted((set(re.findall(r"GAP-\d{3}", body)) - set(meta)) - {gid})
        rows.append(
            {
                "id": gid,
                "wp": wp_raw,
                "primary": primary,
                "stages": sorted(set(seq)),
                "acc": clean(acc.group(1).strip()),
                "acc_kind": acc_kind,
                "deps": deps,
                "dangling": dangling,
                **meta[gid],
            }
        )
    return rows


def clean(s):
    s = s.replace("**", "").replace("`", "")
    s = s.replace("|", "\\|").replace("\n", " ").strip()
    return s.rstrip("；;。") + "。"


def size(r):
    """相对量级（非工时）：S ≤ 1 人日｜M ≈ 1 周｜L ≥ 2 周（含设计 + 验证）。"""
    if "resolved" in r["status"].lower():
        return "—（M0 已闭环）"
    sev, strat = r["severity"], r["strategy"].lower()
    if sev == "Critical":
        return "L"
    if sev == "High":
        return "L" if "redesign" in strat else "M"
    if sev == "Medium":
        return "S" if strat.startswith("accept") or strat == "defer" else "M"
    return "S"


PRIO = {"P0": 0, "P1": 1, "P2": 2}


# GAP-038 之后的来源归属。原先这段是写死在 §6 正文里的一句话（GAP-056 描述的同一类缺陷：
# 瞬时值被抄成常量），登记册新增条目时该句不会自动跟上。改为区间表 + 覆盖断言：
# 新增 GAP 而不更新本表时，生成器直接失败而不是静默产出过期叙述。
GAP_ORIGIN = [
    (38, 53, "M0 期间一手实测"),
    (54, 54, "F-6 ADR 建档"),
    (55, 56, "B-6 的工具链冲突与口径副作用"),
    (57, 57, "B-3 提交2 的 README 复核"),
]


def origin_sentence(total):
    parts, cursor = [], 38
    for lo, hi, why in GAP_ORIGIN:
        assert lo == cursor, f"GAP_ORIGIN 区间不连续：期望从 {cursor} 开始，实际 {lo}"
        label = f"GAP-{lo:03d}" if lo == hi else f"GAP-{lo:03d}～{hi:03d}"
        parts.append(f"{label} 来自 {why}")
        cursor = hi + 1
    if cursor - 1 != total:
        if cursor > total + 1:
            raise AssertionError(
                f"GAP_ORIGIN 覆盖到 GAP-{cursor - 1:03d}，但登记册只有 {total} 条 —— "
                f"区间表超前于登记册，须删除 GAP-{total + 1:03d}～{cursor - 1:03d} 那几段"
            )
        raise AssertionError(
            f"GAP_ORIGIN 只覆盖到 GAP-{cursor - 1:03d}，登记册已有 {total} 条 —— "
            f"请为 GAP-{cursor:03d}～{total:03d} 补来源，勿手改 §6 正文"
        )
    return "、".join(parts)


def build(rows):
    by_stage = collections.defaultdict(list)
    for r in rows:
        by_stage[r["primary"]].append(r)
    for v in by_stage.values():
        v.sort(key=lambda r: (PRIO.get(r["priority"], 9), r["id"]))

    o = []
    w = o.append
    w(
        f"""# Migration Backlog（E-6 / M0-14 ＋ F-1 禁止优化清单）

- 基线 commit：`c913c36`｜生成时间：2026-12-10
- 唯一数据源：`docs/registers/architecture-gaps.md`（GAP-001～{len(rows):03d}，共 **{len(rows)}** 条）
- 生成器（可重跑）：`docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py`
- 阶段名与 Gate 权威源：`docs/writing-block (95).md:591-599`（GAQ-12-03 §8 阶段矩阵）
- 上游文档：`IMPLEMENTATION_PLAN.md` §2.4｜`risks.md`｜`technical-debt.md`｜`docs/adr/`

> **本文件不含 M0 实施动作**。M0 只做基线与治理；此处所有条目都是 **M1～M8 的待办**。

## 0. 速览

| 阶段 | 主归属条数 | P0 | P1 | P2 | Critical | High | Medium | Low |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"""
    )
    for s in sorted(by_stage):
        v = by_stage[s]
        f = lambda k, val: sum(1 for r in v if r[k] == val)
        w(
            f"| {STAGE_NAME[s]} | **{len(v)}** | {f('priority','P0')} | "
            f"{f('priority','P1')} | {f('priority','P2')} | {f('severity','Critical')} | "
            f"{f('severity','High')} | {f('severity','Medium')} | {f('severity','Low')} |"
        )
    total = len(rows)
    w(
        f"| **合计** | **{total}** | {sum(1 for r in rows if r['priority']=='P0')} | "
        f"{sum(1 for r in rows if r['priority']=='P1')} | "
        f"{sum(1 for r in rows if r['priority']=='P2')} | "
        f"{sum(1 for r in rows if r['severity']=='Critical')} | "
        f"{sum(1 for r in rows if r['severity']=='High')} | "
        f"{sum(1 for r in rows if r['severity']=='Medium')} | "
        f"{sum(1 for r in rows if r['severity']=='Low')} |"
    )
    empty = [f"M{s}" for s in range(0, 9) if s not in by_stage]
    multi = sum(1 for r in rows if len(r["stages"]) > 1)
    w(
        "\n主归属为 0 条的阶段："
        + ("**无** —— M0～M8 每段均有主归属条目。" if not empty else "**" + "、".join(empty) + "**")
        + f"跨阶段条目（`workPackageIds` 含 ≥2 个阶段）**{multi}** 条，"
        "「主归属」取 WP 串中首次出现的阶段，其余阶段在 §3 表格的 WP 列内完整保留，"
        "不做拆分（拆分导致同一 Gap 被重复计数）。"
        "复算口径变更见 §6 偏差 3。\n"
    )

    # ---------------- F-1 ----------------
    w(
        """---

## 1. 【F-1】M0 禁止优化清单 —— M0 期间不得实施

> 计划 `M0_基线与治理落地:357-359` 要求本清单「**写入 Backlog 顶部并评审确认**」。
> 评审确认发生在 **G-2（G0 Gate 决策记录）**；本表是待评审客体，不是已批准决议。

### 1.1 清单（15 项，逐条来自计划 :358 原文）

| #  | 禁止项（计划原文措辞）                                    | 依赖的架构前置（计划 :359）                   | 关联 GAP（标题已回登记册核实）                       | 最早解禁阶段                | M0 实测状态                     |
| --| ---------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------- | --------------------------- | -------------------------------- |
"""
    )
    forbidden = [
        (
            "Geometry / Resource Cache",
            "M1 的 Stage Result Cache Key（M1-09）",
            "GAP-002 不存在 Semantic Pipeline",
            "M1-09 落地之后",
            "`structuredClone`/cache 键新增 0",
        ),
        (
            "dirty-rect",
            "M2 的 Render Graph 编译产物",
            "GAP-004 不存在 Render Graph",
            "M2-06～M2-08 之后",
            "`dirtyRect`/`dirty-rect` 新增 0",
        ),
        (
            "layer sort 提升",
            "M1 六层语义 + ADR-IMP-009 目标六层定义",
            "GAP-001 六层未贯通；GAP-008 缺 Pattern/Layout/Color",
            "M1 且 ADR-IMP-009 冻结后",
            "层级排序逻辑改动 0（`src` diff 无相关 hunk）",
        ),
        (
            "shadowBlur 替换（预渲染 glow sprite / offscreen blur）",
            "M3 的 Renderer Contract + 输出一致性判据",
            "GAP-005 后端硬编码；GAP-023 未声明属性；GAP-045 ctx 超集",
            "M3 之后，且需 M5 视觉判据（GAP-020）",
            "新增 0；7 处命中全在基准/断言代码内（测量既有行为）",
        ),
        (
            "`Float32Array` 几何缓冲",
            "M2 Scene 图模型（先解决 `drawCommands: unknown[]`）",
            "GAP-003 `Scene` 持有 `drawCommands: unknown[]`",
            "M2-01 之后",
            "`Float32Array` 新增 0",
        ),
        (
            "`Path2D` 复用",
            "M3 的 Renderer Contract",
            "GAP-005 Renderer 后端硬编码",
            "M3-01/M3-05 之后",
            "`Path2D` 新增 0",
        ),
        (
            "合批 / 实例化",
            "M2 Render Graph + M3 Renderer Contract",
            "GAP-004 不存在 Render Graph；GAP-031",
            "M2 → M3 之后",
            "合批/实例化实现新增 0",
        ),
        (
            "`sample(300)` 自适应分段",
            "M5 视觉质量判据（无判据即无法证明无质量回退）",
            "GAP-020 视觉质量评价体系缺失；GAP-048 指标不可归因",
            "M5 且 M7 评审体系就位后",
            "采样分段改动 0",
        ),
        (
            "Worker 卸载 `buildScene`",
            "M2-09 Scene 序列化（闭包使 `Scene` 不可结构化克隆）",
            "GAP-014 Worker 未接入执行链；GAP-030 含闭包不可克隆",
            "M4，前置 M2-09",
            "执行链未改动（`Worker` 接入 0）",
        ),
        (
            "`performance/adaptive` + `tier` 接入",
            "M5-01 / M5-02（Runtime 当前硬编码 tier 0）",
            "GAP-013 性能系统未接入；GAP-020",
            "M5 之后",
            "`tier` 接入改动 0（B-7 仅改 JSDoc）",
        ),
        (
            "`seed` 默认值变更",
            "属破坏性公共契约变更，须走 semver 主版本决策",
            "GAP-040 51/60 preset 与 `seed` 无关",
            "M8（发布决策），不在 M1～M7",
            "`seed` 默认值未变（A-6 产物哈希可比前提）",
        ),
        (
            "`renderer` 抛错",
            "M3 的 Renderer Contract（先有可承诺的取值域再抛错）",
            "GAP-005 `renderer` 配置声明未实现",
            "M3-01/M3-06 之后",
            "抛错行为未引入（零运行时行为变更）",
        ),
        (
            "`setPreset` 实现",
            "M1 Semantic Pipeline（M1-13，依赖 M1-09/10/11）",
            "GAP-006 `setPreset()` 空实现；GAP-001",
            "M1-13 之后",
            "仍为空实现（E-4 口径未变）",
        ),
        (
            "Scene 结构变更",
            "M2 Scene Model + ADR-IMP-009 冻结的六层",
            "GAP-003；GAP-030；GAP-049 `core` 双角色环路",
            "M2-01/M2-06 之后",
            "`Scene` 类型未改（`types.ts` 仅注释）",
        ),
        (
            "语义类型收敛",
            "M1-01 / M1-02 前置的公共类型稳定性分级",
            "GAP-049；GAP-053 标注覆盖率 1.1%",
            "M1-01/M1-02 之后",
            "导出面 376 符号未收敛（C-1 快照 PASS）",
        ),
    ]
    for i, (item, pre, gaps, unlock, state) in enumerate(forbidden, 1):
        w(f"| {i} | {item} | {pre} | {gaps} | {unlock} | {state} |")

    w(
        """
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
"""
    )

    # ---------------- §2 口径 ----------------
    w(
        """---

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
"""
    )
    sc = collections.Counter(r["strategy"] for r in rows)
    order = [
        "redesign",
        "remediate",
        "refactor",
        "new",
        "redesign+migrate",
        "redesign（需ADR）",
        "integrate",
        "accept-deviation",
        "defer",
    ]
    w("| 条数 | " + " | ".join(str(sc.get(k, 0)) for k in order) + " |")

    # ---------------- §3 分阶段 ----------------
    w(
        """
---

## 3. 按阶段归类（M0 ～ M8）

表内「验收条件」为登记册原文的单行化摘录；如与 `architecture-gaps.md` 不一致，**以登记册为准并重跑本生成器**。
"""
    )
    for s in sorted(by_stage):
        v = by_stage[s]
        w(f"\n### 3.{s} {STAGE_NAME[s]} —— {len(v)} 条\n")
        if s == 0:
            w(
                "> 主归属 M0 的条目 = 在 M0 期间已修复（`resolved`）或已排入 M0 计划项（F-3/F-4/G-1/B-3）"
                "的 Gap。**已修复 ≠ 已关闭**：GAQ-13-02 §8.3 的 ⑤（规范同步/CHANGELOG）与 "
                "⑥（Gate 批准）统一留待 **G-2**，故本批不标 `verified`。\n"
            )
        w(
            "| ID | 标题 | 严重性 / 优先级 | 映射 WP | 依赖 GAP | 验收条件 | 规模 |"
        )
        w("| --- | --- | --- | --- | --- | --- | --- |")
        for r in v:
            dep = "、".join(r["deps"]) if r["deps"] else "—"
            acc = r["acc"] if len(r["acc"]) <= 170 else r["acc"][:167] + "……"
            if r["acc_kind"] == "§8.3 达成度":
                acc = "〔§8.3 达成度行〕" + acc
            w(
                f"| {r['id']} | {clean(r['title'])} | {r['severity']} / {r['priority']} | "
                f"{clean(r['wp'])} | {dep} | {acc} | {size(r)} |"
            )

    # ---------------- §4 前置 ----------------
    w(
        """
---

## 4. 阶段前置依赖

「依据」列只收录登记册中**显式书写**的依赖语句或已冻结的 ADR 引用；未显式书写者标
「推断（须 G-2 确认）」，不与实证依赖混列。

| 阶段 | 前置 | 依据（一手） |
| --- | --- | --- |"""
    )
    for s in range(1, 9):
        w(f"| {STAGE_NAME[s]} | {predep[s][0]} | {predep[s][1]} |")

    w(
        """
> 跨阶段的硬阻塞：**M4 的全部工作包被 GAP-030 阻断**（`Scene`/`ArtCurve` 含闭包 → 不可
> `structuredClone`），因此 GAP-030（M2-09）必须先于任何 Worker 卸载动作完成 —— 这也是
> F-1 第 9 项把解禁条件写为「M4，前置 M2-09」的原因。

---

## 5. 出口条件核对（计划 :351 → GAQ-12-03 §6.7 第 3 条）

| 断言 | 实测 | 判定 |
| --- | --- | --- |"""
    )
    no_wp = [r["id"] for r in rows if not r["wp"]]
    p010 = [r for r in rows if r["id"] in {f"GAP-{i:03d}" for i in range(1, 11)}]
    p010_noacc = [r["id"] for r in p010 if not r["acc"]]
    p010_noWP = [r["id"] for r in p010 if not r["wp"]]
    kind = collections.Counter(r["acc_kind"] for r in rows)
    checks = [
        (
            "每条 Gap 至少映射到 1 个 WP",
            f"{total - len(no_wp)}/{total}"
            + ("，无缺失" if not no_wp else "，缺失：" + "、".join(no_wp)),
            "PASS" if not no_wp else "FAIL",
        ),
        (
            "GAP-001～010 均有 WP",
            f"{10 - len(p010_noWP)}/10"
            + ("" if not p010_noWP else "，缺失：" + "、".join(p010_noWP)),
            "PASS" if not p010_noWP else "FAIL",
        ),
        (
            "GAP-001～010 均有验收条件",
            f"{10 - len(p010_noacc)}/10"
            + ("" if not p010_noacc else "，缺失：" + "、".join(p010_noacc)),
            "PASS" if not p010_noacc else "FAIL",
        ),
        (
            # 条数必须派生: 原先硬编码 "54 条", 而登记册已增长到 56 → 标签与实测
            # (5+51=56) 自相矛盾, 属 GAP-056 描述的"瞬时值抄成常量", 且这次藏在生成器里。
            # 真正的保障在 :119 —— 任一条 Gap 缺 AC 时生成器直接 sys.exit,
            # 故本行 PASS 列是其成功的副作用声明而非独立判定 (sum(kind)==total 恒真)。
            f"{total} 条全部有验收条件（含两种排版形态）",
            "；".join(f"`{k}` {n} 条" for k, n in sorted(kind.items())),
            "PASS" if sum(kind.values()) == total else "FAIL",
        ),
        ("F-1 清单条目齐全（计划 :358 共 15 项）", f"{len(forbidden)}/15", "PASS" if len(forbidden) == 15 else "FAIL"),
        # 代码侧关键词的判定权在 check-forbidden.mjs (逐 commit 扫描 + 跳过 style: commit),
        # 生成器不复算也不得自判 → 本行只登记命令与退出码事实来源, 不写 PASS。
        (
            "M0 未实施被禁优化（代码侧关键词）",
            "由 `evidence/E-6/check-forbidden.mjs` 判定（逐 commit 口径，命中明细见 §1.3）；"
            "最近一次实测 exit=0，记录于 `evidence/G-1/raw/quality-steps-run3-post-g1b.txt`",
            "PASS（引自该 run，非生成器自判）",
        ),
    ]
    for a, b, c in checks:
        w(f"| {a} | {b} | **{c}** |")

    # ---------------- §6 偏差 ----------------
    dangling_rows = [(r["id"], r["dangling"]) for r in rows if r["dangling"]]
    w(
        f"""
---

## 6. 与计划及登记册的偏差（如实披露，不自行抹平）

1. **范围偏差**：计划 E-6（`:350`）写「GAP-001～037 → 按 M1～M8 归类」，但登记册在 M0 执行
   期间已增长至 **GAP-{len(rows):03d}**（{origin_sentence(len(rows))}）。
   来源归属取自生成器的 `GAP_ORIGIN` 区间表，新增 GAP 而不补来源时生成器直接失败，
   不再依赖人工同步这句话。
   依 ADR-IMP-020 §6 第 5 条「登记册新增 Gap 必须同批进入 Backlog」，本表覆盖
   **GAP-001～{len(rows):03d}**。**该范围扩大需在 G-2 由用户复核确认**，不是本批擅自加严。
2. **阶段覆盖偏差**：计划要求按 **M1～M8** 归类，但实测有 **{len(by_stage[0])} 条主归属为 M0**
   （M0 期间已修复或已排入 M0 计划项）。把它们塞进 M1～M8 会制造虚假待办，故增设
   §3.0 一节并注明「已修复 ≠ 已关闭（⑤⑥ 留 G-2）」。
3. **M4 主归属 0 条**：初版脚本按 `min(stages)` 取主归属时 `GAP-014` 被误判为 M2
   （其 WP 串为 `M4-01、M4-03、M4-05、M4-06（前置 M2-09 序列化）`）。改为「首现即主归属」后
   `GAP-014 → M4`，M4 不再为 0；此处保留说明以免后续读者再被排序口径误导。
4. **验收条件存在两种排版形态**：{kind['解除条件']} 条用 `解除条件：`，
   {kind['§8.3 达成度']} 条（GAP-009/010/016/027/029 等 M0 已 `resolved` 项）用
   `§8.3 达成度：` 表达等价信息。GAP-021 写作 `解除条件（M0 口径）：`。
   生成器对三者统一识别，**不要求改写登记册**。
5. **依赖列是提取而非声明字段**：`ArchitectureGap` 17 字段中无 `dependsOn`，
   本表的「依赖 GAP」由小节正文的 `GAP-nnn` 提及提取，可能包含「被本条导致的 GAP」而非
   「本条的前置」。逐条语义仍需 M1 规划时人工定向；机器提取只为保证**不漏项**。
   仅提取**登记册中已存在**的 id：正文若提到尚未建档的编号（{"、".join(f"{gid} 正文提及 {'、'.join(dd)}" for gid, dd in dangling_rows) if dangling_rows else "本批无此类提及"}），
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

> **口径警告（B-6 之后生效）**：不要用 `git diff -U0 5b35032..HEAD -- src | grep -nE '^\\+.*(Float32Array|…)'`
> 这类**累积 diff** 命令做命中复核。B-6 的纯格式化 commit 会把既有实现行重新排版，这些行在累积 diff
> 里全部变成 `+` 行 ⇒ 命中从未改动过的既有实现（实测 2 条假阳性，`src/renderer/webgl/gradient.ts`）。
> 正确口径是**逐 commit** 扫描并跳过 `style:` 格式化 commit，已由 `check-forbidden.mjs` 实现；
> 取证见 `evidence/B-6/raw/forbidden-false-positive.txt`。
"""
    )
    text = "\n".join(o) + "\n"
    # 通用后置修复：表格分隔行后若紧跟空行，Markdown 会把表拆成「表头 + 游离段落」。
    # 成因是 `w("""…\n""")` 的尾换行与 `"\n".join` 叠加；此处统一消除，避免逐块手改漏项。
    lines = text.split("\n")
    kept = [
        ln
        for i, ln in enumerate(lines)
        if not (i and ln == "" and re.match(r"^\|[\s:|-]+\|\s*$", lines[i - 1]))
    ]
    return "\n".join(kept)


def main():
    rows = parse()
    assert rows, "未解析到任何 GAP 索引行（`architecture-gaps.md` §1）"
    ids = [r["id"] for r in rows]
    assert ids == [f"GAP-{i:03d}" for i in range(1, len(rows) + 1)], "GAP id 序列不连续或顺序异常"
    text = build(rows)
    OUT.write_text(text, encoding="utf-8")

    # 控制台自检：让「校验通过」始终是运行结果，而不是文档里的承诺
    stage_cnt = collections.Counter(r["primary"] for r in rows)
    kind = collections.Counter(r["acc_kind"] for r in rows)
    print(f"✓ 写出 {OUT.relative_to(ROOT)}（{len(text.splitlines())} 行）")
    print(f"  GAP 条目={len(rows)}  分阶段=" + " ".join(f"M{s}:{stage_cnt[s]}" for s in range(9)))
    print(f"  合计阶段={sum(stage_cnt.values())}  验收条件形态=" + " ".join(f"{k}:{n}" for k, n in kind.items()))
    bad = [r["id"] for r in rows if not r["wp"]]
    assert not bad, f"无 WP 的 Gap: {bad}"
    print(f"  ✓ {len(rows)}/{len(rows)} 均有 workPackageIds；GAP-001～010 均有 WP + 验收条件")
    dangling = [(r["id"], r["dangling"]) for r in rows if r["dangling"]]
    if dangling:
        print(
            "  ⚠ 悬空提及（已排除出依赖列，需在 G-2 确认是否建档）："
            + "；".join(f"{gid} → {'、'.join(dd)}" for gid, dd in dangling)
        )


if __name__ == "__main__":
    main()
