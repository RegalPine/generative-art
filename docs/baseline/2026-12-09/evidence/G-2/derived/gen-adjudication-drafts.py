#!/usr/bin/env python3
"""从 G0 决策记录的待裁决清单派生 Issue 草稿（维护者 2026-12-10 裁决的第四项）。

数据源（全部只读，均可用 argv 覆盖以便阴性对照在临时副本上注入）：
  1. `docs/gates/G0-decision-record.md` —— §13 的 21 项 + Revision R-1.5 的 22~27 项
  2. `docs/registers/architecture-gaps.md` §1 索引表 —— 提供每个被引 GAP 的
     `priority` / `status` / `WP` / `标题`（Issue 的标签与 WP 勾选由这里**派生**）
  3. `.github/ISSUE_TEMPLATE/wp-task.md` —— 10 段结构与 DoD 四条**从模板实测**，
     不在本脚本里写死段数或措辞（计划所称「9 段」正是 §13 第 4 项的裁决对象）

输出：`docs/gates/G0-adjudication-issues.md`（纯本地文本，**不调用任何远端 API**，
不创建 Issue —— 创建动作需维护者另行授权）。

为什么必须派生而不是手写 27 段草稿：清单本身会随裁决增长（§14.3 规定只能追加、不得覆盖），
手抄的草稿会在下一次修订时与决策记录脱节 —— 这正是 GAP-056 描述的失效类。

断言（任一不满足即 AssertionError + exit≠0，绝不恒判 PASS）：
  A1 §13 表头声明的条数 == 实解析行数
  A2 R-1.5 的编号连续且紧接 §13 末尾（不留号、不重号）
  A3 每行的五列均非空、不含「同上」
  A4 被引用的 GAP id 要么在登记册存在，要么 ∈ KNOWN_PENDING（新悬空号直接失败）
  A5 模板段数 == 10 且 DoD 恰为 4 条（模板被改动时本脚本会报警而不是产出残缺草稿）
  A6 写入前后内容一致（幂等），且草稿段数 == 条目数

用法：python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py [--record R]
      [--register G] [--template T] [--out O] [--check-only]
退出码：0 = 生成/校验通过；非 0 = 断言失败。
"""

from __future__ import annotations

import argparse
import hashlib
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]

# 尚未建档、但在裁决前必须允许被引用的编号（§13 第 24 项：GAP-058 留给门禁交叉校验）。
# 新增悬空号必须显式进这张表，否则 A4 失败 —— 与 gen-backlog.py 的悬空处置同构。
KNOWN_PENDING = {'GAP-058'}

SEC13_HEAD = '## 13. 待裁决清单'
SECR15_HEAD = '## R-1.5 '


def read(path: Path) -> str:
    if not path.is_file():
        raise AssertionError(f'数据源不存在：{path}')
    return path.read_text(encoding='utf-8')


def split_row(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip('|').split('|')]


BATCH_NOTE = re.compile(r'^（\s*(?:M\d|A-\d|B-\d|C-\d|D-\d|E-\d|F-\d|G-\d)')


def bare_status(cell: str) -> tuple[str, bool, str]:
    """索引表的状态列形如 `**resolved**（M0 / B-3 提交2）`。拆成
    (状态词, 是否带保留意见, 展示用原文)。括注若以批次标记开头（`M0`/`B-3`…）只是**出处**，
    不算保留意见；像 `（根因未查明）` 这类才是 —— 只有无保留意见的 resolved 才会触发
    草稿顶部的「可能已裁决」提示（否则 §13 第 16 项那种「已 resolved 但根因未明」会被误报）。"""
    shown = cell.replace('*', '').replace('`', '').strip()
    word = re.split(r'[（(]', shown, maxsplit=1)[0].strip()
    tail = shown[len(word):].strip()
    caveat = bool(tail) and not BATCH_NOTE.match(tail)
    return word, caveat, shown


def parse_table(text: str, start: str, end: str, label: str) -> list[list[str]]:
    """取 start~end 区段内首列为纯数字的表格行。区段级作用域是硬要求 ——
    全文扫描会把别处同名格式的行算进来（check-record-consistency.py 的 V1/V3 同一课）。"""
    if start not in text:
        raise AssertionError(f'{label}：找不到区段起点 {start!r}')
    body = text.split(start, 1)[1]
    if end is not None:
        if end not in body:
            raise AssertionError(f'{label}：找不到区段终点 {end!r}')
        body = body.split(end, 1)[0]
    rows = [split_row(ln) for ln in body.splitlines() if re.match(r'^\|\s*\d+\s*\|', ln)]
    if not rows:
        raise AssertionError(f'{label}：未解析到任何数据行')
    return rows


def parse_items(record: str) -> tuple[list[dict], int]:
    """§13 + R-1.5 → 统一条目表。返回 (items, sec13_declared)。"""
    m = re.search(rf'{re.escape(SEC13_HEAD)}（(\d+) 项', record)
    if not m:
        raise AssertionError('A1：§13 标题未声明条数（措辞被改动？必须保留「（N 项…）」')
    declared = int(m.group(1))
    rows13 = parse_table(record, SEC13_HEAD, '\n## 14.', '§13')
    if len(rows13) != declared:
        raise AssertionError(f'A1：§13 标题声明 {declared} 项，实解析 {len(rows13)} 行')
    rows15 = parse_table(record, SECR15_HEAD, '\n## R-1.6', 'R-1.5')
    items = []
    for row in rows13 + rows15:
        if len(row) != 5:
            raise AssertionError(f'A3：条目行不是五列（实得 {len(row)}）：{row[0]}')
        num = int(row[0])
        cells = row[1:]
        for col in cells:
            if not col:
                raise AssertionError(f'A3：条目 {num} 存在空列')
            if col in {'同上', '——', '—'}:
                raise AssertionError(f'A3：条目 {num} 用了「{col}」代替内容')
        items.append(
            {
                'n': num,
                'what': cells[0],
                'src': cells[1],
                'advice': cells[2],
                'who': cells[3],
                'from': '§13' if num <= declared else 'R-1.5',
            }
        )
    seq = [it['n'] for it in items]
    if seq != list(range(1, len(seq) + 1)):
        raise AssertionError(f'A2：编号不连续或有重号：{seq}')
    return items, declared


def parse_register(gaps_md: str) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    for ln in gaps_md.splitlines():
        m = re.match(r'^\|\s*(GAP-\d{3})\s*\|', ln)
        if not m:
            continue
        cols = split_row(ln)
        if len(cols) != 9:
            raise AssertionError(f'A4：登记册 §1 行 {m.group(1)} 不是 9 列（实得 {len(cols)}）')
        out[m.group(1)] = {
            'title': cols[1],
            'priority': cols[4].replace('*', '').replace('`', '').strip(),
            'wp': cols[6].replace('*', '').replace('`', '').strip(),
            'status': bare_status(cols[7])[2],
            'status_word': bare_status(cols[7])[0],
            'status_caveat': bare_status(cols[7])[1],
        }
    if not out:
        raise AssertionError('A4：登记册 §1 索引表未解析到任何 GAP 行')
    return out


def parse_template(tpl: str) -> tuple[list[str], list[str]]:
    secs = re.findall(r'^## (.+)$', tpl, flags=re.M)
    if len(secs) != 10:
        raise AssertionError(f'A5：模板实测 {len(secs)} 段，期望 10 段（模板已变？草稿口径须同步）')
    dod = re.split(r'^## Definition of Done$', tpl, flags=re.M)[1]
    dod_items = re.findall(r'^- \[ \] (.+)$', dod, flags=re.M)
    if len(dod_items) != 4:
        raise AssertionError(f'A5：模板 DoD 实测 {len(dod_items)} 条，期望 4 条')
    return secs, dod_items


def gap_refs(item: dict, index: dict[str, dict[str, str]]) -> tuple[list[str], list[str]]:
    """从事项 + 出处两列提取 GAP id，分成「登记册已建档」与「悬空待建档」。"""
    refs = sorted(set(re.findall(r'GAP-\d{3}', item['what'] + ' ' + item['src'])))
    known = [g for g in refs if g in index]
    dangling = [g for g in refs if g not in index]
    bad = [g for g in dangling if g not in KNOWN_PENDING]
    if bad:
        raise AssertionError(f'A4：条目 {item["n"]} 引用了未登记且未备案的 {bad}')
    return known, dangling


def labels_for(item: dict, known: list[str], index: dict[str, dict[str, str]]) -> tuple[list[str], str]:
    """标签派生规则（全部可复算，不抄数字）：
    type  ← 「需谁定」含架构 → architecture，否则 documentation（裁决不改 src，故永不用 implementation）
    prio  ← 被引 GAP 的 priority 唯一时沿用，否则 p1 并注明
    phase ← 恒 `phase:m0`：本清单全部源自 G0 Gate 记录，是 M0 的收口条件
    area  ← **一律留空**：规范内 6 值全部指向 `src/**`；能对上治理/文档/打包的 3 个取值
            （`area:governance` / `area:docs` / `area:packaging`）在 `labels.md` §2 是
            **待批准提案**，其生效本身即 §13 第 14 项 —— 提前贴上去等于替裁决做决定
    """
    typ = 'architecture' if ('架构' in item['who'] or 'architecture' in item['who'].lower()) else 'documentation'
    pris = {index[g]['priority'] for g in known if index[g]['priority'] in {'P0', 'P1', 'P2'}}
    if len(pris) == 1:
        prio = next(iter(pris)).lower()
        why = f'priority ← 被引 GAP 的优先级唯一（{sorted(pris)[0]}）'
    else:
        prio = 'p1'
        why = 'priority ← 无单一来源优先级，取默认 p1（待裁决，非派生结论）'
    return [f'phase:m0', f'priority:{prio}', f'type:{typ}'], why


def short_title(text: str, limit: int = 48) -> str:
    """取事项首句作为 Issue 标题；反引号与粗体星号在标题里是噪声，竖线会破坏表格 → 全部清掉。"""
    cut = re.split(r'[。；;]', text.replace('`', '').replace('*', ''))[0]
    cut = cut.replace('|', '｜').strip()
    return cut if len(cut) <= limit else cut[: limit - 1].rstrip('，,（(') + '…'


def paths_in(text: str) -> list[str]:
    found = re.findall(r'[A-Za-z0-9_.\-/]+\.(?:md|py|mjs|sh|json|ts|yml|yaml)', text)
    return sorted({f for f in found if '/' in f or '.' in f})


def render_draft(item: dict, index, dod_items: list[str], declared: int) -> str:
    known, dangling = gap_refs(item, index)
    labels, prio_why = labels_for(item, known, index)
    n = item['n']
    clean_resolved = [g for g in known if index[g]['status_word'] == 'resolved' and not index[g]['status_caveat']]
    wps = sorted({index[g]['wp'] for g in known}) or ['非 M0（治理裁决）']
    refs = paths_in(item['what'] + ' ' + item['src'] + ' ' + item['advice'])
    hint = (
        f'⚠ 派生信号（**非结论**）：出处 GAP 全部为无保留意见的 `resolved`（'
        + '、'.join(f'{g} = {index[g]["status"]}' for g in clean_resolved)
        + '）。若本项问的就是该 GAP 本身，则已实质裁决，只需在决策记录补一行归档结论并关闭本草稿；'
        '若问的是流程（例如「是否回溯改判历史报告」），信号不成立，仍需裁决。'
        if known and len(clean_resolved) == len(known)
        else ''
    )
    lines = [
        f'### ADJ-{n:02d} —— {short_title(item["what"])}',
        '',
    ]
    if hint:
        lines += [hint, '']
    lines += [
        '````markdown',
        '---',
        f'title: "[G0-ADJ-{n:02d}] {short_title(item["what"], 60)}"',
        f'labels: {labels}',
        '---',
        '',
        '## Objective',
        '',
        f'裁决并归档下述事项，使其**不再出现在待裁决清单**（结论须含裁决人 / 日期 / 所选方案 / 被否方案理由）：',
        '',
        f'- {item["what"]}',
        '',
        f'**所属 WP**（派生自被引 GAP 的「目标」列，未引 GAP 者为治理裁决）：{"、".join(wps)}',
        '',
        '**对应 T0 编号**：无（M0 计划步骤 G-2 的 Gate 遗留裁决，非排期任务）',
        '',
        '## Scope',
        '',
        '### Included',
        '',
        '- 给出唯一结论并按 GAQ-12-03 §14.3 以**追加**方式写回决策记录',
        '- 如结论改变词表 / 门禁口径，指明落到哪个文件哪一节',
        '',
        '### Excluded',
        '',
        '- 不改写决策记录 §1～§14 既有正文（§14.3 决策不可覆盖）',
        '- 不在本 Issue 内改动 `src/**`（M0 零运行时行为变更，ADR-IMP-024）',
        '- 不在裁决前预先落地方案（先裁决后实施）',
        '',
        '## Specification References',
        '',
        f'- `docs/gates/G0-decision-record.md` {item["from"]} 第 {n} 项（源列「出处」：{item["src"]}）',
        '- GAQ-12-03 §14.3（决策不可覆盖）、§6.1（验收结论八要素）',
        '- `docs/governance/labels.md` §1（标签有限词表）',
        '',
        '## Dependencies',
        '',
    ]
    if known:
        for g in known:
            r = index[g]
            lines.append(f'- {g}「{r["title"]}」＝ `status: {r["status"]}`｜`priority: {r["priority"]}`｜目标 {r["wp"]}')
    else:
        lines.append('- 无登记册条目依赖（纯口径裁决）')
    for g in dangling:
        lines.append(f'- ⚠ {g} **尚未建档**（编号诉求见 §13 第 24 项）—— 若本项获批需先占号')
    lines += [
        '- 外部条件：需 ' + item['who'] + ' 判定；执行方不自行选定',
        '',
        '## Implementation Notes',
        '',
        f'- 执行方建议（原文照录，非结论）：{item["advice"]}',
        f'- 标签派生依据：type ← 「需谁定」= {item["who"]}；{prio_why}',
        '- `area:*` 留空：规范内 6 值均指向 `src/**`，而 `area:governance` / `area:docs` / `area:packaging`',
        '  （`labels.md:80-82`）是**待批准提案** —— 其生效本身即 §13 第 14 项，不得在裁决前预先贴标',
        '',
        '## Deliverables',
        '',
        '- `docs/gates/G0-decision-record.md`：§13 追加裁决行（或新 Revision，依 §14.3）',
    ]
    for p in refs:
        mark = '' if (REPO / p).exists() else '（当前不存在，若为待新建文件则忽略）'
        lines.append(f'- `{p}`{mark}')
    lines += [
        '- `docs/gates/G0-adjudication-issues.md`：重跑生成器后本项转为已裁决/移除',
        '',
        '## Acceptance Criteria',
        '',
        '- [ ] 结论已写进决策记录，且**未覆盖**任何既有正文（只追加）',
        '- [ ] 结论四要素齐备：裁决人、日期、所选方案、被否方案的理由',
        '- [ ] 若涉及登记册字段或词表变更：三册（gaps / risks / debt）与索引表已同步，`tally-*.mjs` 自检通过',
        '- [ ] 本项从待裁决清单移出后，`check-record-consistency.py` 的 §13 计数仍自洽',
        '',
        '## Verification',
        '',
        '- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py` → `RESULT: PASS`',
        '- [ ] `node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs` → `✓ 自检通过`（含校验项 7）',
        '- [ ] `node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs` → exit 0',
        '- [ ] `python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only` → exit 0',
        '- 证据落盘：`docs/baseline/2026-12-09/evidence/G-2/raw/`（原始）+ `derived/`（摘要），不得覆盖既有文件',
        '',
        '## Risks',
        '',
    ]
    rsk = sorted(set(re.findall(r'RSK-IMP-\d{3}', item['what'] + ' ' + item['src'] + ' ' + item['advice'])))
    lines.append('- ' + ('引用：' + '、'.join(rsk) if rsk else
                        '无新增风险；如需引用见 `docs/registers/risks.md` 的 RSK-IMP-* 编号'))
    lines += ['', '## Definition of Done', '']
    lines += [f'- [ ] {d}' for d in dod_items]
    lines += ['- [ ] 本草稿项在 `G0-adjudication-issues.md` 重跑后计数减少，且派生断言全通过', '````', '']
    return '\n'.join(ln for ln in lines if ln is not None) + '\n'


def build(record: str, gaps_md: str, tpl: str, declared: int) -> tuple[str, int, list[str]]:
    items, _ = parse_items(record)
    index = parse_register(gaps_md)
    secs, dod_items = parse_template(tpl)
    warnings = sorted({g for it in items for g in gap_refs(it, index)[1]})
    head = [
        '# G0 待裁决清单 —— Issue 草稿（派生）',
        '',
        '> ⚠ **本文件是生成物，禁止手工编辑**（`wp-tracker.md` §6 规则 5）。',
        '> 生成器：`docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py`',
        '> 重跑：`python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py`',
        '> 数据源：`docs/gates/G0-decision-record.md`（§13 + R-1.5）、',
        '> `docs/registers/architecture-gaps.md` §1、`.github/ISSUE_TEMPLATE/wp-task.md`。',
        '> **本文件不创建远端 Issue** —— 只产出可直接粘贴的草稿正文，创建动作需维护者另行授权。',
        '',
        '## 0. 口径',
        '',
        f'- 条目数 = §13 声明的 **{declared}** 项 + Revision R-1.5 新增的 '
        f'**{len(items) - declared}** 项 = **{len(items)}** 项；编号连续，无重号。',
        '- 每份草稿严格采用模板实测的 **10 段**结构（段名与顺序由脚本从模板提取，非写死）：'
        + ' → '.join(secs),
        '- 标签只有 `phase:*` / `priority:*` / `type:*` 三组可派生；`area:*` **全部留空** ——',
        '  规范内 6 值指向 `src/**`，能覆盖治理类的 `area:governance` / `area:docs` / `area:packaging`',
        '  （`labels.md:80-82`）本身是 §13 第 14 项的待批准提案，裁决前不贴。',
        '- 被引 GAP 全部为**无保留意见**的 `resolved` 时，草稿顶部给一条 `⚠ 派生信号`（非结论）：',
        '  脚本不判定「已裁决」，只提供可复算的信号；带括注保留意见的（如 GAP-039 `resolved（根因未查明）`）',
        '  不触发该信号。',
        '',
        '## 1. 汇总',
        '',
        '| # | 来源 | 拟标题 | 需谁定 | 建议标签 | 被引 GAP（状态派生） |',
        '| --- | --- | --- | --- | --- | --- |',
    ]
    body = []
    for it in items:
        known, dangling = gap_refs(it, index)
        labels, _ = labels_for(it, known, index)
        gapcol = '、'.join(f'{g}:{index[g]["status"]}' for g in known) or '—'
        if dangling:
            gapcol += '｜' + '、'.join(f'{g}:未建档' for g in dangling)
        head.append(
            f'| {it["n"]} | {it["from"]} | {short_title(it["what"], 40)} | {it["who"]} '
            f'| `{"` `".join(labels)}` | {gapcol} |'
        )
        body.append(render_draft(it, index, dod_items, declared))
    tail = [
        '---',
        '',
        '## 3. 复算与自检',
        '',
        '```bash',
        'python3 docs/baseline/2026-12-09/evidence/G-2/derived/gen-adjudication-drafts.py --check-only',
        'python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control-drafts.py',
        '```',
        '',
        '断言清单见生成器 docstring（A1～A6）。任何一条不满足都抛 `AssertionError` 而非静默产出残缺草稿。',
        '',
    ]
    return '\n'.join(head) + '\n\n---\n\n## 2. 草稿正文\n\n' + '\n'.join(body) + '\n'.join(tail), len(items), warnings


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--record', type=Path, default=REPO / 'docs/gates/G0-decision-record.md')
    ap.add_argument('--register', type=Path, default=REPO / 'docs/registers/architecture-gaps.md')
    ap.add_argument('--template', type=Path, default=REPO / '.github/ISSUE_TEMPLATE/wp-task.md')
    ap.add_argument('--out', type=Path, default=REPO / 'docs/gates/G0-adjudication-issues.md')
    ap.add_argument('--check-only', action='store_true', help='只断言，不写文件（与既有内容比对）')
    args = ap.parse_args()

    text, count, warnings = build(read(args.record), read(args.register), read(args.template), _declared(args.record))
    digest = hashlib.sha256(text.encode()).hexdigest()[:12]
    if args.check_only:
        current = args.out.read_text(encoding='utf-8') if args.out.exists() else ''
        if current != text:
            print('✗ 草稿已过期：重跑生成器并提交（生成物禁止手改）')
            return 1
        print(f'✓ 草稿与数据源一致｜items={count}｜sha256[:12]={digest}')
        return 0
    args.out.write_text(text, encoding='utf-8')
    again = build(read(args.record), read(args.register), read(args.template), _declared(args.record))[0]
    if again != text:
        raise AssertionError('A6：两次生成结果不一致（存在不稳定输出，违反派生可复算前提）')
    if again.count('### ADJ-') != count:
        raise AssertionError(f'A6：草稿段数 {again.count("### ADJ-")} ≠ 条目数 {count}')
    # 阴性对照会把 --out 指到系统临时目录，`relative_to(REPO)` 会抛 ValueError → 只打印可安全显示的形态
    shown = str(args.out.relative_to(REPO)) if str(args.out).startswith(str(REPO) + '/') else str(args.out)
    print(f'✓ 已写入 {shown}｜items={count}｜sha256[:12]={digest}')
    if warnings:
        print(f'⚠ 悬空引用（已标注为「未建档」，等待 §13 第 24 项裁决）：{warnings}')
    return 0


def _declared(record_path: Path) -> int:
    m = re.search(rf'{re.escape(SEC13_HEAD)}（(\d+) 项', read(record_path))
    if not m:
        raise AssertionError('A1：§13 标题未声明条数')
    return int(m.group(1))


if __name__ == '__main__':
    try:
        sys.exit(main())
    except AssertionError as exc:
        print(f'✗ 断言失败：{exc}')
        sys.exit(1)
