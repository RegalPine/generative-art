#!/usr/bin/env python3
"""G-2 决策记录一致性校验器（GAQ-12-03 §14 的自检器）

判定对象是 `docs/gates/G0-decision-record.md` 自身的**内部一致性**，
不判定工程事实（工程事实由 tally-*/check-* 负责）。三组断言：

V1  §3 表的状态列分布 == §3 汇总行声明的数字，且表中行数 == 合计
    （判定作用域 = §3 正文，即 `## 3.` 到 `## 4.` 之间）
V2  §11 批次表的提交数加总 == `git log --format=%h 5b35032..判定锚点` 的实际条数，
    且表内引用的每个 7 位 sha 都真实落在该区间（无幽灵 commit、无漏列）
V3  §13 待裁决清单的行数 == 标题声明的项数，且编号连续无缺
    （判定作用域 = §13 正文，即 `## 13.` 到 `## 14.` 之间）

作用域限定不是方便起见，而是 **§14.3「修订只能以新增 Revision 追加」的直接要求**：
Revision 必然重述 AC 行与编号表格行，全文扫描会把合规追加误判为不一致（首版即如此，
B-3 提交2 追加 R-1 前修掉；阴性对照见 `negative-control.py` 用例 10～12）。

退出码：0 = 全部通过；1 = 存在不一致；2 = 记录文件缺失或结构无法解析。

重跑：python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

# 仓库根由脚本位置推导：docs/baseline/<date>/evidence/G-2/derived/ 距根 6 级
REPO = Path(__file__).resolve().parents[6]
# 可用 argv[1] 指定被测记录（阴性对照在临时副本上注入用）；缺省为仓库内正式记录
RECORD = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / 'docs/gates/G0-decision-record.md'
BASE = '5b35032'
STATUSES = ['Passed with Conditions', 'Passed', 'Blocked', 'Failed', 'Not Evaluated', 'Waived']

fails: list[str] = []


def fail(msg: str) -> None:
    fails.append(msg)


if not RECORD.is_file():
    print(f'✗ 记录不存在：{RECORD}')
    sys.exit(2)

text = RECORD.read_text(encoding='utf-8')

# ---------------- V1 §3 状态分布 ----------------
# 作用域必须限定在 §3 正文（首版扫全文）：§14.3 规定后续修订只能以新增 Revision 追加，
# 而 Revision 的差异表合法地会重述 `| M0-AC-xxx |` 行 —— 全文扫描会把合规追加误判为不一致。
sec3 = text.split('## 3. ')
if len(sec3) < 2:
    print('✗ 找不到 §3（标题措辞被改动？）')
    sys.exit(2)
sec3_body = sec3[1].split('## 4.')[0]
rows = [ln for ln in sec3_body.splitlines() if ln.startswith('| M0-AC-')]
if len(rows) != 12:
    fail(f'V1 §3 表行数 = {len(rows)}，期望 12')
actual = {s: 0 for s in STATUSES}
for ln in rows:
    hit = [s for s in STATUSES if f'**{s}**' in ln]
    if len(hit) != 1:
        fail(f'V1 行状态列异常（命中 {len(hit)} 个）：{ln[:40]}…')
    else:
        actual[hit[0]] += 1

summary = re.search(
    r'\*\*汇总\*\*：`([^`]+)`（合计 (\d+)',
    sec3_body,
)
if not summary:
    fail('V1 找不到 §3 汇总行（措辞被改动？）')
else:
    # 按标签配对而非按捕获组位置 —— 首版用 zip(STATUSES, groups) 把
    # 「Passed 6」错配给了「Passed with Conditions」（两者在串里的顺序 ≠ 常量表顺序）。
    pairs = re.findall(
        r'(Passed with Conditions|Passed|Blocked|Failed|Not Evaluated|Waived) (\d+)',
        summary.group(1),
    )
    if len(pairs) != len(STATUSES):
        fail(f'V1 汇总行解析到 {len(pairs)} 个状态，期望 {len(STATUSES)}')
    decl = dict((k, int(v)) for k, v in pairs)
    for k in STATUSES:
        if decl.get(k, -1) != actual[k]:
            fail(f'V1 状态 {k}：汇总声明 {decl.get(k, "缺失")}，实测 {actual[k]}')
    if sum(decl.values()) != int(summary.group(2)):
        fail(f'V1 汇总各项加总 {sum(decl.values())} ≠ 声明合计 {summary.group(2)}')
    if int(summary.group(2)) != len(rows):
        fail(f'V1 声明合计 {summary.group(2)} ≠ 表中行数 {len(rows)}')

# ---------------- V2 §11 提交对账 ----------------
sec11 = text.split('## 11. 关联 Commit')
if len(sec11) < 2:
    fail('V2 找不到 §11')
    sec11 = ['', '']
body = sec11[1].split('## 12.')[0]

anchor = re.search(r'判定锚点：`([0-9a-f]{7})`', body) or re.search(
    r'\| `commitSha`\s*\| `([0-9a-f]{7})`', text
)
if not anchor:
    fail('V2 找不到判定锚点 sha')
    real: list[str] = []
else:
    rng = f'{BASE}..{anchor.group(1)}'
    real = subprocess.check_output(
        ['git', 'log', '--format=%h', rng], cwd=REPO, text=True
    ).split()

counts = [int(n) for n in re.findall(
    r'\|\s*(?:A 取证|B 修复|B/C 混合|D 性能|E/F 盘点治理|G-1)\s*\|\s*(\d+)\s*\|', body
)]
if len(counts) != 6:
    fail(f'V2 §11 批次行解析到 {len(counts)} 行，期望 6')
if sum(counts) != len(real):
    fail(f'V2 批次加总 {sum(counts)} ≠ 实际提交数 {len(real)}')

cited = {c for c in re.findall(r'`([0-9a-f]{7})`', body) if c not in (BASE,)}
ghost = sorted(cited - set(real))
missing = sorted(set(real) - cited)
if ghost:
    fail(f'V2 §11 引用了区间外的幽灵 sha：{ghost}')
if missing:
    fail(f'V2 有 {len(missing)} 个真实提交未被 §11 任何批次列出：{missing}')

# ---------------- V3 §13 待裁决清单 ----------------
sec13 = text.split('## 13. 待裁决清单')
if len(sec13) < 2:
    fail('V3 找不到 §13')
    sec13 = ['', '']
head = re.match(r'[^\n]*?（(\d+) 项', sec13[1])
decl_n = int(head.group(1)) if head else -1
# 同 V1：首版取到文件末尾，故 §14 之后的 Revision 若含 `| 1 |` 式表格行（差异表、
# 新增待裁决项编号）会被计入 §13 行数。此处截断到 §14，判定对象只有 §13 本体。
sec13_body = sec13[1].split('## 14.')[0]
# 注：prettier 会把表格首列填充到表头宽度（`| 1  |`），故两侧空白用 \s* 而非单空格
nums = [int(m) for m in re.findall(r'^\|\s*(\d+)\s*\|', sec13_body, flags=re.M)]
if decl_n != len(nums):
    fail(f'V3 §13 标题声明 {decl_n} 项，实际表格行 {len(nums)} 项')
if nums and nums != list(range(1, len(nums) + 1)):
    fail(f'V3 §13 编号不连续：{nums}')

# ---------------- 输出 ----------------
print(f'V1 §3 表行数={len(rows)} 实测分布=' + '｜'.join(f'{k} {actual[k]}' for k in STATUSES if actual[k]))
print(f'V2 实际提交={len(real)} 批次加总={sum(counts)} 批次={counts} 引用 sha={len(cited)}')
print(f'V3 §13 声明={decl_n} 实际={len(nums)}')

if fails:
    print('\n'.join(f'✗ {m}' for m in fails))
    print(f'\nRESULT: FAIL（{len(fails)} 处不一致）')
    sys.exit(1)
print('\nRESULT: PASS —— 决策记录内部一致（§3 计数 / §11 提交对账 / §13 编号）')
sys.exit(0)
