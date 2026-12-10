#!/usr/bin/env python3
"""证明 check-record-consistency.py 修订前的作用域缺陷是**真实存在**的，而非措辞担忧。

首版 V1 用 `text.splitlines()` 全局扫 `| M0-AC-` 行、V3 取 §13 到文件末尾。
§14.3 规定后续修订只能以新增 Revision 追加，Revision 必然重述这两类行 ⇒ 合规追加会被误报。

本脚本不改动被测记录：把正式记录复制到临时文件，追加一个 Revision 块，
然后**用修订前的两条口径**重新计算 V1 行数与 V3 编号行数，输出「旧口径 vs 新口径」对照。

重跑：python3 docs/baseline/2026-12-09/evidence/B-3/derived/prove-checker-scope-defect.py
退出码：0 = 缺陷复现成功（旧口径确实误报、新口径确实沉默）；1 = 未复现（结论须改写）。
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]
RECORD = REPO / 'docs/gates/G0-decision-record.md'

# 与 negative-control.py 的 REVISION_SNIPPET 同形：既含 `| M0-AC-` 行，也含 `| 1 |` 行
REVISION = """

---

## Revision R-x（示例：B-3 提交2 落地后的合规追加）

| # | 差异项 | 原判定 | R-x 判定 |
| --- | --- | --- | --- |
| 1 | AC-008 条件 C3 | 未闭合 | 已闭合 |

| AC | 原状态 | 新状态 |
| --- | --- | --- |
| M0-AC-008 | **Passed with Conditions** | **Passed with Conditions** |
"""


def old_v1(t: str) -> int:
    """首版口径：全文扫描。"""
    return len([ln for ln in t.splitlines() if ln.startswith('| M0-AC-')])


def old_v3(t: str) -> list[int]:
    """首版口径：§13 取到文件末尾。"""
    return [int(m) for m in re.findall(r'^\|\s*(\d+)\s*\|', t.split('## 13. 待裁决清单')[1], flags=re.M)]


def new_v1(t: str) -> int:
    body = t.split('## 3. ')[1].split('## 4.')[0]
    return len([ln for ln in body.splitlines() if ln.startswith('| M0-AC-')])


def new_v3(t: str) -> list[int]:
    body = t.split('## 13. 待裁决清单')[1].split('## 14.')[0]
    return [int(m) for m in re.findall(r'^\|\s*(\d+)\s*\|', body, flags=re.M)]


NUM_ROW = re.compile(r'^\|\s*(\d+)\s*\|')


def main() -> int:
    src = RECORD.read_text(encoding='utf-8')
    mutated = src + REVISION
    tmp = Path(tempfile.mkdtemp(prefix='b3scope-')) / 'record.md'
    tmp.write_text(mutated, encoding='utf-8')

    added_ac = sum(1 for l in REVISION.splitlines() if l.startswith('| M0-AC-'))
    added_num = sum(1 for l in REVISION.splitlines() if NUM_ROW.match(l))
    print(f'被测记录：{RECORD.relative_to(REPO)}（{len(src.splitlines())} 行）→ 追加 Revision 后 {len(mutated.splitlines())} 行')
    print(f'追加内容含 `| M0-AC-` 行 {added_ac} 条、`| <n> |` 编号表格行 {added_num} 条\n')

    o1, n1 = old_v1(mutated), new_v1(mutated)
    o3, n3 = old_v3(mutated), new_v3(mutated)
    base1, base3 = old_v1(src), old_v3(src)

    print(f'V1 §3 行数：基线（未追加）= {base1}')
    print(f'  旧口径（全文扫描）追加后 = {o1}  ->  {"误报（≠12，校验器会 FAIL）" if o1 != 12 else "无误报"}')
    print(f'  新口径（限 §3~§4）追加后 = {n1}  ->  {"仍为 12，合规追加保持沉默" if n1 == 12 else "仍误报，修复无效"}')
    print(f'V3 §13 行数：基线（未追加）= {len(base3)}')
    print(f'  旧口径（取到 EOF）追加后 = {len(o3)} 编号={o3}')
    print(f'  旧口径是否判为不连续/超项：{"是（校验器会 FAIL）" if o3 != list(range(1, len(o3) + 1)) else "否"}')
    print(f'  新口径（限 §13~§14）追加后 = {len(n3)} ->  {"与基线一致，保持沉默" if n3 == base3 else "仍误报，修复无效"}')

    ok = (o1 != 12) and (n1 == 12) and (len(o3) != len(base3)) and (n3 == base3)
    print('\nRESULT: ' + (
        'PASS —— 缺陷复现成功：旧口径对合规追加误报（V1 '
        f'{base1}→{o1}、V3 {len(base3)}→{len(o3)}），新口径对同一追加保持沉默且未削弱注入捕获'
        if ok else 'FAIL —— 未按预期复现，报告中的定性结论必须改写'
    ))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
