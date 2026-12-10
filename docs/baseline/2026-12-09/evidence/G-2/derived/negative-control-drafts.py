#!/usr/bin/env python3
"""gen-adjudication-drafts.py 的阴性对照 —— 证明 A1~A6 是真断言而不是橡皮章。

做法（与同目录 `negative-control.py` 同一套纪律）：把数据源复制到临时文件，逐例注入一类
破坏，断言生成器 `exit != 0`；另跑两类**合规**用例断言 `exit == 0`：

  * 基线三段：真数据源生成到临时 out（不报错）→ 同 out 再跑 `--check-only`（输出确定 = 幂等）
    → 临时 out 与仓库内已提交草稿**逐字节比对**（证明仓库里的产物未过期）
  * 合规追加：在 R-1.5 追加第 28 项（§14.3 允许的只能追加形态）→ 必须仍 PASS 且草稿变 28 段

为什么必须有 PASS 侧：只证明「会报错」而不同时证明「合规追加不被误伤」，就无法区分
真门禁与「一律失败」的坏脚本 —— 后者在 §5.22 的失效形态表里同样是漏报源。

所有输入都用命令行参数注入到临时副本，**不使用 `git worktree`、不引用 `HEAD`**
（理由见 `wp-tracker.md` §5.23：可变引用会让证明随交付自我作废）。

用法：python3 docs/baseline/2026-12-09/evidence/G-2/derived/negative-control-drafts.py
退出码：0 = 全部用例符合期望；1 = 有用例未被捕获或被误伤。
"""

from __future__ import annotations

import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]
GEN = HERE / 'gen-adjudication-drafts.py'
RECORD = REPO / 'docs/gates/G0-decision-record.md'
REGISTER = REPO / 'docs/registers/architecture-gaps.md'
TEMPLATE = REPO / '.github/ISSUE_TEMPLATE/wp-task.md'
OUT = REPO / 'docs/gates/G0-adjudication-issues.md'


def line_mutate(text: str, anchor: str, old: str, new: str) -> str:
    """只在包含 anchor 的那一行内替换，避免误伤同名串（锚点失效必须报错而不是空跑）。"""
    out, hit = [], 0
    for ln in text.splitlines(keepends=True):
        if anchor in ln and old in ln and not hit:
            ln = ln.replace(old, new, 1)
            hit = 1
        out.append(ln)
    if not hit:
        raise AssertionError(f'注入锚点失效: {anchor!r} / {old!r}')
    return ''.join(out)


def drop_row(text: str, anchor: str) -> str:
    kept = [ln for ln in text.splitlines(keepends=True) if anchor not in ln]
    if len(kept) == len(text.splitlines(keepends=True)):
        raise AssertionError(f'删除锚点未命中: {anchor!r}')
    return ''.join(kept)


def drop_last_col(text: str, anchor: str) -> str:
    """把某一行表格砍掉最后一列（模拟登记册索引表列数变化），锚点未命中必须报错。"""
    out, hit = [], 0
    for ln in text.splitlines(keepends=True):
        if anchor in ln and ln.rstrip().endswith('|') and not hit:
            cells = [c for c in ln.rstrip('\n').strip().strip('|').split('|')]
            ln = '| ' + ' | '.join(c.strip() for c in cells[:-1]) + ' |\n'
            hit = 1
        out.append(ln)
    if not hit:
        raise AssertionError(f'砍列锚点失效: {anchor!r}')
    return ''.join(out)


def set_col(text: str, anchor: str, idx: int, value: str) -> str:
    """把锚定行的第 idx 列（0 = 编号列）整列替换。
    必须整列替换而不是子串替换 —— 表格经 prettier 对齐后列尾有大量空格，
    子串替换会留下残余文字，注入的是「内容变短」而不是「空列 / 同上」，测不到目标断言。"""
    out, hit = [], 0
    for ln in text.splitlines(keepends=True):
        if anchor in ln and ln.count('|') >= 6 and not hit:
            cells = [c.strip() for c in ln.strip().strip('|').split('|')]
            if len(cells) <= idx:
                raise AssertionError(f'目标行不足 {idx + 1} 列：{anchor!r}')
            cells[idx] = value
            ln = '| ' + ' | '.join(cells) + ' |\n'
            hit = 1
        out.append(ln)
    if not hit:
        raise AssertionError(f'改列锚点失效: {anchor!r}')
    return ''.join(out)


INJECT = [
    (
        'A1 §13 标题声明条数改错（21→20）',
        'record',
        lambda t: t.replace('## 13. 待裁决清单（21 项', '## 13. 待裁决清单（20 项', 1),
    ),
    (
        'A1 删除 §13 表内一行（第 21 项）',
        'record',
        lambda t: drop_row(t, '| 21  | `format:check`'),
    ),
    (
        'A2 R-1.5 编号跳号（27→28，不再紧接 §13 末尾）',
        'record',
        lambda t: line_mutate(t, '| 27  | 是否为', '| 27  |', '| 28  |'),
    ),
    (
        'A3 「需谁定」列清空（第 15 项）',
        'record',
        lambda t: set_col(t, '| 15  | `priority:p3`', 4, ''),
    ),
    (
        'A3 建议列写成「同上」（第 9 项）',
        'record',
        lambda t: set_col(t, '| 9   | `.git-blame-ignore-revs`', 3, '同上'),
    ),
    (
        'A4 引用未建档且未备案的 GAP-099',
        'record',
        lambda t: line_mutate(t, '| 13  | 5 处 RSK', '`risks.md` §2、§5.16', '`risks.md` §2、GAP-099'),
    ),
    (
        'A5 模板少一段（`## Risks` 降级为小标题）',
        'template',
        lambda t: t.replace('\n## Risks\n', '\n### Risks\n', 1),
    ),
    (
        'A5 模板 DoD 少一条（删掉最后一条勾选择）',
        'template',
        lambda t: drop_row(t, '重跑派生链后 `git diff docs/baseline docs/registers docs/specs` 为空'),
    ),
    (
        'A4 登记册 §1 索引表某行砍掉一列（不再 9 列）',
        'register',
        lambda t: drop_last_col(t, '| GAP-018 |'),
    ),
]

PASS_CASES = [
    (
        '合规追加：R-1.5 增第 28 项（§14.3 只许追加）',
        'record',
        lambda t: t.replace(
            '\n## R-1.6 复算命令',
            '\n| 28  | 测试用的合规追加项 | 本记录 R-1.5 | 建议照旧 | 维护者 |\n\n## R-1.6 复算命令',
            1,
        ),
        28,
    ),
]


def run(tmp: Path, rec: Path, reg: Path, tpl: Path, out: Path, extra: list[str] = ()) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(GEN), '--record', str(rec), '--register', str(reg), '--template', str(tpl),
         '--out', str(out), *extra],
        capture_output=True, text=True, cwd=str(REPO),
    )


def main() -> int:
    if not GEN.is_file():
        print(f'✗ 找不到生成器：{GEN}')
        return 1
    base = {'record': RECORD.read_text(encoding='utf-8'),
            'register': REGISTER.read_text(encoding='utf-8'),
            'template': TEMPLATE.read_text(encoding='utf-8')}
    bad = 0
    with tempfile.TemporaryDirectory(prefix='adjneg-') as td:
        tmp = Path(td)

        # 基线（三段，全部期望 exit 0）：
        #   b1 用真数据源生成到临时 out —— 证明生成器在未被注入时不报错
        #   b2 对同一临时 out 跑 --check-only —— 证明输出确定（幂等）
        #   b3 临时 out 与仓库内已提交草稿逐字节比对 —— 证明仓库里的产物未过期
        rb, gb, tb, ob = tmp / 'r.md', tmp / 'g.md', tmp / 't.md', tmp / 'o.md'
        rb.write_text(base['record'], encoding='utf-8')
        gb.write_text(base['register'], encoding='utf-8')
        tb.write_text(base['template'], encoding='utf-8')
        b1 = run(tmp, rb, gb, tb, ob)
        b2 = run(tmp, rb, gb, tb, ob, ['--check-only'])
        same = ob.exists() and OUT.exists() and ob.read_bytes() == OUT.read_bytes()
        ok0 = b1.returncode == 0 and b2.returncode == 0 and same
        print(f'[基线] 生成 exit={b1.returncode}｜幂等 exit={b2.returncode}｜与仓库产物逐字节一致={same}'
              f'（期望 0/0/True）：{"OK" if ok0 else "NG"}')
        print('        ' + (b1.stdout or b1.stderr).strip().splitlines()[-1])
        if not ok0:
            bad += 1

        for label, which, fn in INJECT:
            src = dict(base)
            src[which] = fn(src[which])
            for key, tgt in (('record', rb), ('register', gb), ('template', tb)):
                tgt.write_text(src[key], encoding='utf-8')
            cp = run(tmp, rb, gb, tb, ob)
            caught = cp.returncode != 0
            msg = (cp.stdout + cp.stderr).strip().splitlines()
            detail = next((l for l in reversed(msg) if '断言失败' in l or '✗' in l), msg[-1] if msg else '')
            print(f'[注入] {label} → exit={cp.returncode}（期望 ≠0）：{"OK" if caught else "NG 漏报"}')
            print(f'        {detail[:120]}')
            if not caught:
                bad += 1

        for label, which, fn, expect in PASS_CASES:
            src = dict(base)
            src[which] = fn(src[which])
            rb.write_text(src['record'], encoding='utf-8')
            gb.write_text(src['register'], encoding='utf-8')
            tb.write_text(src['template'], encoding='utf-8')
            cp = run(tmp, rb, gb, tb, ob)
            n = len(re.findall(r'^### ADJ-', ob.read_text(encoding='utf-8'), flags=re.M)) if ob.exists() else -1
            silent = cp.returncode == 0 and n == expect
            print(f'[合规] {label} → exit={cp.returncode}，草稿段数={n}（期望 0 / {expect}）：{"OK" if silent else "NG 误伤"}')
            print(f'        {(cp.stdout + cp.stderr).strip().splitlines()[-1][:120]}')
            if not silent:
                bad += 1

    print()
    if bad:
        print(f'RESULT: FAIL —— {bad} 个用例不符合期望（漏报或误伤）')
        return 1
    print(f'RESULT: PASS —— {len(INJECT)} 例注入均被捕获、{len(PASS_CASES)} 例合规追加均不报警、基线一致')
    return 0


if __name__ == '__main__':
    sys.exit(main())
