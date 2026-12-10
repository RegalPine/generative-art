#!/usr/bin/env python3
"""check-record-consistency.py 的阴性对照 —— 证明它是真门禁而不是橡皮章。

做法：把正式决策记录复制到临时文件，逐例注入一类不一致，断言校验器
`exit != 0` 且输出含 `RESULT: FAIL`；另跑一次未注入的基线断言 `exit == 0`。

门禁必须双向：既要抓得住不一致，也要对**合规追加**保持沉默。后者由 `PASS_CASES` 承担
（追加 Revision 块，内含 `| M0-AC-` 行与 `| 1 |` 行）—— 它对应 §14.3「修订只能新增
Revision」，若校验器按全文/到 EOF 扫描就会误报，11 例注入 + 1 例追加共同界定作用域。

用法：python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control.py
退出码：0 = 全部用例符合期望；1 = 有用例未被捕获（说明门禁失效）。
"""

from __future__ import annotations

import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]
CHECKER = HERE / 'check-record-consistency.py'
RECORD = REPO / 'docs/gates/G0-decision-record.md'


def line_mutate(text: str, anchor: str, old: str, new: str) -> str:
    """只在包含 anchor 的那一行内替换，避免误伤同名串。"""
    out, hit = [], 0
    for ln in text.splitlines(keepends=True):
        if anchor in ln and old in ln and not hit:
            ln = ln.replace(old, new, 1)
            hit = 1
        out.append(ln)
    if not hit:
        raise AssertionError(f'注入锚点失效: {anchor!r} / {old!r}')
    return ''.join(out)


CASES = [
    (
        'V1 汇总声明改错（Passed 6→5）',
        lambda t: t.replace('`Passed 6｜', '`Passed 5｜', 1),
    ),
    (
        'V1 表内状态改判（AC-012 Passed→Blocked，汇总不同步）',
        lambda t: line_mutate(t, 'M0-AC-012', '**Passed**', '**Blocked**'),
    ),
    (
        'V1 汇总合计改错（12→11）',
        lambda t: t.replace('（合计 12 ✓）', '（合计 11 ✓）', 1),
    ),
    (
        'V2 批次计数改错（A 取证 3→4）',
        lambda t: re.sub(r'(\| A 取证\s*\| )3', r'\g<1>4', t, count=1),
    ),
    (
        'V2 幽灵 commit（§11 内真实 sha 换成区间外的 0f1e2d3）',
        # 不能用全文 replace(...,1)：`7e11649` 在 §7 的 src 归因里也出现且更靠前，
        # 首版那样写命中了 §7，等于没注入 §11（本脚本第一跑就是靠这个假用例暴露的）。
        lambda t: line_mutate(t, '7e11649`(B-5)', '`7e11649`', '`0f1e2d3`'),
    ),
    (
        'V2 批次行失配（B/C 混合 标签被改写 → 该行不再计入加总，等价于漏列一批提交）',
        lambda t: line_mutate(t, 'B/C 混合', '| B/C 混合', '| ~~B/C 混合'),
    ),
    (
        'V3 §13 声明项数改错（21→19）',
        lambda t: t.replace('（21 项：', '（19 项：', 1),
    ),
    (
        'V3 §13 编号断号（第 20 行改成 21 → 与既有第 21 行重号且缺 20）',
        lambda t: re.sub(r'^\| 20(\s*\|)', r'| 21\1', t, count=1, flags=re.M),
    ),
    (
        'V3 §13 末行被删（整行删除第 21 项 → 声明 21 实际 20）',
        # 这一例专为「清单会增长」而写：G-2 加入第 21 项时若不回头改标题，
        # 前两个用例（改标题 / 改编号）都抓不到「少一行」这种失效。
        lambda t: re.sub(r'^\| 21\s*\|.*\n', '', t, count=1, flags=re.M),
    ),
    (
        'V1 作用域收紧后仍须抓得住 §3 表内多出的 AC 行（12→13 行且状态分布不同步）',
        lambda t: line_mutate(
            t, '| M0-AC-012', '| M0-AC-012', '| M0-AC-013 | 注入行 | **Passed** |\n| M0-AC-012'
        ),
    ),
    (
        'V3 作用域收紧后仍须抓得住 §13 表尾多出的编号行（加第 22 项而不改标题）',
        lambda t: (lambda i: t[:i] + '| 22 | 注入的待裁决项（标题未改） | — |\n\n' + t[i:])(
            t.index('## 14.')
        ),
    ),
]

# §14.3 规定后续修订只能以新增 Revision 追加，而 Revision 必然重述 `| M0-AC-` 行与
# `| 1 |` 式编号表格行。这些用例断言的是**反向**性质：合规追加不得被误判为不一致 ——
# 若校验器仍扫全文/取到 EOF，本例会 FAIL，从而暴露首版的作用域缺陷。
REVISION_SNIPPET = """

---

## Revision R-1（阴性对照用的示例追加块）

| # | 差异项 | 原判定 | R-1 判定 |
| --- | --- | --- | --- |
| 1 | AC-008 条件 C3 | 未闭合 | 已闭合 |
| 2 | §9 解除条件 ③ | 未满足 | 已满足 |

| AC | 原状态 | 新状态 |
| --- | --- | --- |
| M0-AC-008 | **Passed with Conditions** | **Passed with Conditions** |
"""

PASS_CASES = [
    ('追加含 `| M0-AC-` 行与 `| 1 |` 行的 Revision → 必须仍 PASS', lambda t: t + REVISION_SNIPPET),
]


def run(path: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(CHECKER), str(path)],
        capture_output=True,
        text=True,
        cwd=REPO,
    )


def main() -> int:
    src = RECORD.read_text(encoding='utf-8')
    tmpdir = Path(tempfile.mkdtemp(prefix='g2neg-'))
    tmp = tmpdir / 'record.md'
    failures = 0

    print('=== 基线：未注入必须 PASS ===')
    tmp.write_text(src, encoding='utf-8')
    base = run(tmp)
    base_ok = base.returncode == 0 and 'RESULT: PASS' in base.stdout
    print(f'  exit={base.returncode} {"[OK] 全绿" if base_ok else "[BAD] 正式记录本身不就绿"}')
    if not base_ok:
        print(base.stdout)
        failures += 1

    print('\n=== 注入用例：每例必须 FAIL ===')
    for name, mut in CASES:
        try:
            mutated = mut(src)
        except AssertionError as exc:
            print(f'  [BAD] {name} → {exc}')
            failures += 1
            continue
        if mutated == src:
            print(f'  [BAD] {name} → 注入未改变文件')
            failures += 1
            continue
        tmp.write_text(mutated, encoding='utf-8')
        res = run(tmp)
        caught = res.returncode != 0 and 'RESULT: FAIL' in res.stdout
        detail = next((l for l in res.stdout.splitlines() if l.startswith('✗')), '（无明细）')
        print(f'  [{"OK" if caught else "BAD"}] {name} → exit={res.returncode}｜{detail.strip()}')
        if not caught:
            failures += 1

    print('\n=== 合规追加用例：Revision 式追加必须仍 PASS ===')
    for name, mut in PASS_CASES:
        mutated = mut(src)
        if mutated == src:
            print(f'  [BAD] {name} → 追加未改变文件')
            failures += 1
            continue
        tmp.write_text(mutated, encoding='utf-8')
        res = run(tmp)
        ok = res.returncode == 0 and 'RESULT: PASS' in res.stdout
        detail = next((l for l in res.stdout.splitlines() if l.startswith('✗')), '')
        print(f'  [{"OK" if ok else "BAD"}] {name} → exit={res.returncode}{"｜" + detail.strip() if detail else ""}')
        if not ok:
            failures += 1

    print(f'\n=== 结论：{len(CASES)} 例注入 + {len(PASS_CASES)} 例合规追加 + 1 例基线，未达期望 {failures} 处 ===')
    print(
        'RESULT: '
        + ('PASS —— 一致性校验器对全部注入均报警、对合规追加均不报警' if failures == 0 else f'FAIL（{failures}）')
    )
    return 0 if failures == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
