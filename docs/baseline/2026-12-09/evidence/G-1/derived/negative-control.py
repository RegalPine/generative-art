#!/usr/bin/env python3
"""G-1 阴性对照 —— 证明「修复后的治理门禁真的会失败」。

背景：B-6 期间发现 tally-gaps / tally-debt / tally-risks / tally-capability /
scan-dependencies 五个脚本会打印「✗ 自检未通过」却恒返回 exit 0（假门禁，
wp-tracker.md §5.15）。只声明「已补 process.exit」并不足以排除另一种失效 ——
判定条件本身可能永不触发。因此必须在**故意注入缺陷**的数据上实测非零退出码。

安全性：全部注入发生在一个 detached git worktree 内，每例跑完立即
`git checkout -- .` 还原；主工作树与远端不受影响。

用法：python3 docs/baseline/2026-12-09/evidence/G-1/derived/negative-control.py <worktree>
退出码：注入用例中「未被门禁捕获」的条数（0 = 门禁全部有效）。
"""

import json
import pathlib
import shutil
import subprocess
import sys

WT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/g1neg').resolve()
if not (WT / 'docs' / 'registers').is_dir():
    print(f'✗ {WT} 不是本仓库的 worktree', file=sys.stderr)
    sys.exit(2)

TOOLS = WT / 'docs/baseline/2026-12-09/evidence/tools'
REG = WT / 'docs/registers'


def git(*args):
    return subprocess.run(['git', *args], cwd=WT, capture_output=True, text=True)


def run_node(script, args=()):
    p = subprocess.run(['node', str(TOOLS / script), *args], cwd=WT, capture_output=True, text=True)
    return p.returncode, (p.stdout or '') + (p.stderr or '')


def read(p):
    return p.read_text(encoding='utf-8')


def write(p, s):
    p.write_text(s, encoding='utf-8')


def mutate_section_headings(path, heading_prefix):
    """删除某个条目的小节标题行 → 索引行数与小节数不再相等。"""
    s = read(path)
    lines = s.split('\n')
    idx = next(i for i, ln in enumerate(lines) if ln.startswith(heading_prefix))
    lines.pop(idx)
    write(path, '\n'.join(lines))


def mutate_within_section(path, heading_prefix, old, new):
    """只在指定小节内部替换，避免全文件锚点不唯一。"""
    s = read(path)
    head = s.index(heading_prefix)
    nxt = s.find('\n#### ', head + 1)
    end = nxt if nxt != -1 else len(s)
    block = s[head:end]
    assert old in block, f'小节 {heading_prefix} 内未找到 {old!r}'
    write(path, s[:head] + block.replace(old, new, 1) + s[end:])


def mutate_field_line(path, field_prefix, old, new):
    """只在 `- <field_prefix>` 那一行内替换（ADR 的 Metadata 字段、登记册的正文键）。"""
    s = read(path)
    lines = s.split('\n')
    idx = next(i for i, ln in enumerate(lines) if ln.startswith(field_prefix))
    assert old in lines[idx], f'{field_prefix} 行内未找到 {old!r}：{lines[idx]}'
    lines[idx] = lines[idx].replace(old, new, 1)
    write(path, '\n'.join(lines))


def mutate_exports(old_subpath='./ghost'):
    pkg = json.loads(read(WT / 'package.json'))
    pkg['exports'][old_subpath] = {'import': './dist/does-not-exist.js'}
    write(WT / 'package.json', json.dumps(pkg, indent=2, ensure_ascii=False) + '\n')


def mutate_index_row(path, row_id, old, new):
    """只在 §1 索引表中该 ID 所在行内替换 —— 校验器读取的是索引表列，不是小节正文。"""
    s = read(path)
    lines = s.split('\n')
    idx = next(i for i, ln in enumerate(lines) if ln.startswith(f'| {row_id} ') or
               ln.startswith(f'| {row_id}  ') or ln.startswith(f'| {row_id} |'))
    assert old in lines[idx], f'{row_id} 行内未找到 {old!r}：{lines[idx]}'
    lines[idx] = lines[idx].replace(old, new, 1)
    write(path, '\n'.join(lines))


CASES = [
    # (用例名, 注入函数, 目标脚本, 期望)  期望='caught' 表示门禁必须报错；
    # 'known-uncovered' 表示本批已知该维度**不在**校验范围内，用于把缺口显式记录下来。
    ('tally-gaps: 删除 GAP-056 小节标题', lambda: mutate_section_headings(
        REG / 'architecture-gaps.md', '#### GAP-056'), 'tally-gaps.mjs', 'caught'),
    ('tally-gaps: 索引行 category 改为词表外值', lambda: mutate_index_row(
        REG / 'architecture-gaps.md', 'GAP-056', 'Verification Gap', 'Imagination Gap'),
     'tally-gaps.mjs', 'caught'),
    ('tally-gaps: 索引行 severity 改为词表外值', lambda: mutate_index_row(
        REG / 'architecture-gaps.md', 'GAP-056', '| Low      |', '| Huge     |'),
     'tally-gaps.mjs', 'caught'),
    ('tally-gaps: 小节正文 category 改词表外（索引行不动）', lambda: mutate_within_section(
        REG / 'architecture-gaps.md', '#### GAP-056', 'Verification Gap', 'Imagination Gap'),
     'tally-gaps.mjs', 'known-uncovered'),
    ('tally-debt: 删除 TD-018 小节标题', lambda: mutate_section_headings(
        REG / 'technical-debt.md', '#### TD-018'), 'tally-debt.mjs', 'caught'),
    ('tally-debt: 正文删除 Severity 必填字段', lambda: mutate_within_section(
        REG / 'technical-debt.md', '#### TD-018', 'Severity: Medium', 'SeverityX: Medium'),
     'tally-debt.mjs', 'caught'),
    ('tally-debt: 索引行偿还阶段改为 M9（越界）', lambda: mutate_index_row(
        REG / 'technical-debt.md', 'TD-018', 'M0-13 / M8-04', 'M9-13 / M9-04'),
     'tally-debt.mjs', 'caught'),
    ('tally-risks: 删除 RSK-IMP-020 小节标题', lambda: mutate_section_headings(
        REG / 'risks.md', '#### RSK-IMP-020'), 'tally-risks.mjs', 'caught'),
    ('tally-risks: 索引行 score 与 概率×影响 不自洽', lambda: mutate_index_row(
        REG / 'risks.md', 'RSK-IMP-020', '| 15   |', '| 99   |'), 'tally-risks.mjs', 'caught'),
    ('tally-risks: 索引行声明等级改错（High → Critical）', lambda: mutate_index_row(
        REG / 'risks.md', 'RSK-IMP-020', '| High     |', '| Critical |'), 'tally-risks.mjs',
     'known-uncovered'),
    ('tally-risks: 概率括号数值改错（中 3 → 中 9）', lambda: mutate_index_row(
        REG / 'risks.md', 'RSK-IMP-020', '中 3', '中 9'), 'tally-risks.mjs', 'known-uncovered'),
    ('tally-capability: 状态词改为词表外值', lambda: mutate_within_section(
        REG / 'capability-matrix.md', '| 架构基线可复现采集', '**Integrated**', '**Magicked**'),
     'tally-capability.mjs', 'caught'),
    ('tally-adrs: Status 改为词表外值', lambda: mutate_field_line(
        WT / 'docs/adr/ADR-IMP-009.md', '- Status:', '**Accepted**', '**Ratified**'),
     'tally-adrs.mjs', 'caught'),
    ('tally-adrs: 删除 `## 6. Decision` 十五段标题', lambda: mutate_section_headings(
        WT / 'docs/adr/ADR-IMP-009.md', '## 6. Decision'), 'tally-adrs.mjs', 'caught'),
    ('check-exports-artifacts: 注入幽灵 exports["./ghost"]', mutate_exports,
     'check-exports-artifacts.mjs', 'caught'),
]

print('== 0) 注入前基线（全部应 exit 0）==')
for script in ('tally-gaps.mjs', 'tally-debt.mjs', 'tally-risks.mjs', 'tally-capability.mjs',
               'tally-adrs.mjs', 'check-exports-artifacts.mjs'):
    rc, _ = run_node(script)
    print(f'  {script:<32} exit={rc}')

print('\n== 1) 逐例注入 ==')
bad = 0
uncovered = []
for name, fn, script, expect in CASES:
    git('checkout', '--', '.')
    try:
        fn()
    except Exception as exc:  # noqa: BLE001 — 注入失败本身就是要报告的事实
        print(f'  [MUTATION-FAILED] {name}: {exc}')
        bad += 1
        continue
    rc, out = run_node(script)
    first = next((ln for ln in out.split('\n') if ln.startswith(('✗', 'RESULT: FAIL'))), '')
    caught = rc != 0
    ok_case = caught if expect == 'caught' else not caught
    if not ok_case:
        bad += 1
    if expect == 'known-uncovered':
        uncovered.append(name)
    tag = {'caught': '必须捕获', 'known-uncovered': '已知不覆盖'}[expect]
    print(f'  [{"OK" if ok_case else "UNEXPECTED"}] {name}')
    print(f'      期望={tag} 实际={"exit %d（捕获）" % rc if caught else "exit 0（未捕获）"}'
          f'{(" ｜ " + first) if first else ""}')
    git('checkout', '--', '.')

print('\n== 2) 新鲜度断言：改文档但不重跑派生链 ==')
git('checkout', '--', '.')
p = REG / 'architecture-gaps.md'
write(p, read(p) + '\n<!-- G-1 阴性对照：人为让证据与派生链脱节 -->\n')
rc = git('diff', '--exit-code', 'docs/baseline', 'docs/registers', 'docs/specs').returncode
print(f'  [{"OK" if rc else "UNEXPECTED"}] git diff --exit-code → exit={rc}（必须非 0）')
if not rc:
    bad += 1
git('checkout', '--', '.')

print('\n== 3) scan-* 的仓库根守卫（ROOT 解析错位必须 exit 2 而非静默产出空数据）==')
fake = pathlib.Path('/tmp/g1fake/docs/baseline/2026-12-09/evidence/tools')
shutil.rmtree('/tmp/g1fake', ignore_errors=True)
fake.mkdir(parents=True)
for script in ('scan-dependencies.mjs', 'scan-spec-index.mjs'):
    shutil.copy(TOOLS / script, fake / script)
    p2 = subprocess.run(['node', str(fake / script)], cwd='/tmp', capture_output=True, text=True)
    good = p2.returncode == 2
    if not good:
        bad += 1
    print(f'  [{"OK" if good else "UNEXPECTED"}] {script:<24} 伪仓库根下 exit={p2.returncode}（期望 2）'
          f'｜{(p2.stderr or p2.stdout).strip().splitlines()[:1]}')
shutil.rmtree('/tmp/g1fake', ignore_errors=True)

print('\n== 4) 还原后复验（必须回到全绿且工作树干净）==')
for script in ('tally-gaps.mjs', 'tally-debt.mjs', 'tally-risks.mjs', 'tally-capability.mjs',
               'tally-adrs.mjs', 'check-exports-artifacts.mjs'):
    rc, _ = run_node(script)
    print(f'  {script:<32} exit={rc}')
print('  git status --short:', repr(git('status', '--short').stdout.strip() or '<clean>'))

print('\n== 5) 已知门禁覆盖缺口（本轮实测确认，非推测）==')
for i, u in enumerate(uncovered, 1):
    print(f'  {i}. {u}')

print(f'\nRESULT: {"PASS — 除上述已记录缺口外，全部注入均被门禁捕获" if bad == 0 else f"FAIL — {bad} 例与期望不符"}')
sys.exit(0 if bad == 0 else 1)
