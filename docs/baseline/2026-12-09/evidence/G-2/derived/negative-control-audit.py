#!/usr/bin/env python3
"""audit-plan-coverage.py 的阴性对照 —— 证明完成度审计不是橡皮章。

与 `negative-control.py`（针对决策记录自洽性）是两套独立门禁，各自都要被证伪过。
做法：把计划正文与 tracker 复制到临时目录，逐例注入一种缺陷，断言审计脚本给出**预期
退出码**；另跑一次未注入的基线断言 exit=0。每例都必须在审计输出里留下 `✗` 明细行，
否则就是「退出码对了但原因不对」的假阳性。

用法：python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control-audit.py
退出码：0 = 全部用例符合期望；1 = 有注入未按预期被捕获。

最后一例注入的对象是**审计脚本自己**（`stale_exception_case`）：例外清单若允许「路径已存在
仍挂豁免」，豁免就会随批次累积成永久盲区 —— B-3 提交2 落地 `LICENSE` 后正是靠这条把它从
例外表里清出去（V3 由「63 通过｜3 例外」变为「64 通过｜2 例外」）。
"""

from __future__ import annotations

import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]
AUDIT = HERE / 'audit-plan-coverage.py'
PLAN = Path(
    '/Users/wangqingsong/Library/Application Support/Qoder/SharedClientCache/cache/plans'
    '/M0_基线与治理落地_ddc79c38.md'
)
TRACKER = REPO / 'docs/governance/wp-tracker.md'

# (用例名, 计划改写, tracker 改写, 期望 exit, 期望明细里的关键词)
CASES = [
    (
        'V1 删掉一个步骤小节（G-2）→ 小节数 39→38',
        lambda t: re.sub(r'^### G-2.*?(?=^### |\Z)', '', t, count=1, flags=re.M | re.S),
        None,
        1,
        '步骤小节数',
    ),
    (
        'V1 阶段内重号（D-6 改成 D-5）',
        lambda t: t.replace('### D-6（新增）', '### D-5（新增）', 1),
        None,
        1,
        '不连续/有重号',
    ),
    (
        'V1 步骤总数改错（新增一个假的 E-99 小节 → 40）',
        lambda t: t.replace('### F-1', '### E-99（假）\n- 产出：`README.md`\n\n### F-1', 1),
        None,
        1,
        '期望 39',
    ),
    (
        'V2 tracker 抹掉 F-1 的全部 token → 该步骤无主',
        lambda t: t,
        lambda t: t.replace('F-1', 'F-x'),
        1,
        '未在 wp-tracker.md 出现的步骤',
    ),
    (
        'V3 把 A-1 的产出路径改成不存在的文件',
        lambda t: t.replace('`docs/baseline/<date>/01-environment.md`', '`docs/baseline/2026-12-09/nope-404.md`', 1),
        None,
        1,
        'nope-404.md',
    ),
    (
        'V3 例外清单被绕过（把 B-4 的旧路径换成一个真不存在的第三路径）',
        # 若把 src/visual-regression.test.ts 改成别的假名，EXCEPTIONS 就不命中 →
        # 必须仍被抓出来。这一例证明例外表没有顺手把整类问题吞掉。
        lambda t: t.replace('`src/visual-regression.test.ts`', '`src/visual-regression-RENAMED-GONE.ts`', 1),
        None,
        1,
        'visual-regression-RENAMED-GONE.ts',
    ),
    (
        '口径错误：计划文件不可读 → exit=2（须与「通过」「发现问题」都不同）',
        None,
        None,
        2,
        '计划文件不可读',
    ),
]


def run(plan: Path, tracker: Path | None) -> subprocess.CompletedProcess[str]:
    argv = [sys.executable, str(AUDIT), str(plan)]
    if tracker is not None:
        argv.append(str(tracker))
    return subprocess.run(argv, capture_output=True, text=True, cwd=REPO)


def stale_exception_case() -> tuple[int, str]:
    """对审计脚本**自身**注入：把一条已存在的路径放回例外表，断言被抓。

    不能改用临时副本 —— `audit-plan-coverage.py` 用 `__file__` 上溯 6 级推导仓库根，
    副本换目录会让路径校验全部落空（假绿）。这里用 importlib 原地加载后替换模块级
    `EXCEPTIONS`，`REPO` 仍指向真实仓库，注入的是判定条件而非路径基准。
    """
    import contextlib
    import importlib.util
    import io

    spec = importlib.util.spec_from_file_location('audit_probe', AUDIT)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not (mod.REPO / 'LICENSE').is_file():
        return -1, '仓库根推导异常：LICENSE 不存在'
    mod.EXCEPTIONS = dict(mod.EXCEPTIONS, LICENSE='注入用例：已存在的落地件仍挂豁免')
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = mod.main()
    return rc, buf.getvalue()


def main() -> int:
    plan_src = PLAN.read_text(encoding='utf-8')
    tracker_src = TRACKER.read_text(encoding='utf-8')
    tmp = Path(tempfile.mkdtemp(prefix='auditneg-'))
    tracker = tmp / 'wp-tracker.md'
    failures = 0

    print('=== 基线：未注入必须 exit=0 ===')
    plan = tmp / 'plan.md'
    plan.write_text(plan_src, encoding='utf-8')
    tracker.write_text(tracker_src, encoding='utf-8')
    base = run(plan, None)
    base_ok = base.returncode == 0 and 'RESULT: PASS' in base.stdout
    print(f'  exit={base.returncode} {"全绿" if base_ok else "[BAD] 正式审计本身不就绿"}')
    if not base_ok:
        print(base.stdout)
        failures += 1

    print('\n=== 注入用例：退出码与失败原因都必须对 ===')
    for name, pmut, tmut, want, keyword in CASES:
        if pmut is None:
            target = tmp / 'missing-plan.md'  # 故意不存在
        else:
            target = tmp / 'plan.md'
            target.write_text(pmut(plan_src), encoding='utf-8')
        tk = None
        if tmut is not None:
            tracker.write_text(tmut(tracker_src), encoding='utf-8')
            tk = tracker
        res = run(target, tk)
        detail = next((l for l in res.stdout.splitlines() if l.startswith('✗') or l.startswith('FATAL')), '')
        caught = res.returncode == want and keyword in res.stdout
        print(f'  [{"OK" if caught else "BAD"}] {name} → exit={res.returncode}（期望 {want}）｜{detail.strip()[:100]}')
        if not caught:
            failures += 1
        if tk is not None:
            tracker.write_text(tracker_src, encoding='utf-8')  # 复位, 避免污染后续用例

    print('\n=== 例外腐化用例：对审计脚本自身注入（已存在的路径不得留在例外表）===')
    rc, out = stale_exception_case()
    detail = next((l for l in out.splitlines() if l.startswith('✗')), '')
    caught = rc == 1 and '例外清单已过期' in out
    print(f'  [{"OK" if caught else "BAD"}] 把已存在的 `LICENSE` 放回 EXCEPTIONS → exit={rc}（期望 1）｜{detail.strip()[:110]}')
    if not caught:
        failures += 1

    print(f'\n=== 结论：{len(CASES)} 例注入 + 1 例脚本自身注入 + 1 例基线，未达期望 {failures} 处 ===')
    print('RESULT: ' + ('PASS —— 完成度审计对全部注入均按预期报警' if failures == 0 else f'FAIL（{failures}）'))
    return 0 if failures == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
