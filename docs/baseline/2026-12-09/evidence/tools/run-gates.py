"""本地复跑 ci.yml 的派生证据链 + 治理门禁，并核验字节级幂等。

为什么需要它：ci.yml 把 9 个校验器分散在 quality job 里逐个调用，本地没有等价入口，
于是「全部门禁绿」只能靠手抄命令；漏跑一个就得到假绿。本脚本把两件事合成一条命令：

1. **freshness 链**：重跑采集器 + 派生文档生成器（`docs/baseline` / `docs/registers` /
   `docs/specs` 的可再生产物）。判据是 sha256 清单，而**不是** `git diff --numstat` ——
   行数相同但内容不同也会漏判，而 CI 的 `git diff --exit-code` 等价于「字节稳定」。
2. **9 个治理门禁**：tally-* / check-* / G-2 一致性。
3. **本地专属门禁**（`LOCAL_ONLY_GATES`，ci.yml 尚无对应 job）：本批触碰的 md 的
   prettier 合规度不得比 HEAD 更差。这一段**故意与 CI 不同**，输出里单独分节，
   避免「本地全绿」被误读成「CI 全绿」。

用法（仓库根目录执行）：

    python docs/baseline/2026-12-09/evidence/tools/run-gates.py

退出码：0 = 派生链幂等且全部门禁通过；1 = 有漂移或有门禁失败。
链的幂等性按**两轮**判定：首轮有漂移时再跑一轮，第二轮归零算 `SETTLED`
（首轮漂移只是产物陈旧，不是采集器不确定），第二轮仍漂移才算 `NOT IDEMPOTENT`。
漂移通常意味着**改了 src 或被扫描的文档却没重跑采集器**。`--no-chain` 只跑门禁。

Windows 注意：所有子进程都按 UTF-8 解码。校验器的输出含中文，缺 encoding 会落 cp936 并
在 `⚠`/`──` 处抛 UnicodeDecodeError（同一类缺陷见 TD-021 与 scan-*.mjs 的修复注释）。
"""

import argparse
import hashlib
import io
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))  # .../docs/baseline/2026-12-09/evidence/tools
# tools → evidence → 2026-12-09 → baseline → docs → 仓库根（少推一级会得到 `REPO/docs/docs/...`）
REPO = os.path.abspath(os.path.join(ROOT, '..', '..', '..', '..', '..'))
assert os.path.isfile(os.path.join(REPO, 'package.json')), f'REPO 推导错误: {REPO}'

# 顺序即 ci.yml 的 freshness 链顺序；prettier 那一步依赖 docs/specs/INDEX.md 已被上一步重写。
CHAIN = [
    ['node', 'docs/baseline/2026-12-09/evidence/tools/scan-dependencies.mjs'],
    ['node', 'docs/baseline/2026-12-09/evidence/tools/scan-public-api.mjs'],
    ['node', 'docs/baseline/2026-12-09/evidence/tools/scan-spec-index.mjs'],
    ['python', 'docs/baseline/2026-12-09/evidence/F-2/gen-spec-index.py'],
    ['npx.cmd', 'prettier', '--write', 'docs/specs/INDEX.md'],
    ['python', 'docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py'],
]

GATES = [
    'check-exports-artifacts.mjs',
    'check-tracker.mjs',
    'tally-gaps.mjs',
    'tally-debt.mjs',
    'tally-risks.mjs',
    'tally-capability.mjs',
    'tally-adrs.mjs',
]

# 不在 evidence/tools 下的两个门禁
EXTRA_GATES = [
    ['node', 'docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs'],
    ['python', 'docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py'],
]

# ⚠ 本批（2026-12-11）新增的**本地**门禁，ci.yml 里**还没有**对应 job。
# 放在这里是为了让「本地全绿」与「CI 全绿」的差异**显式可见**，而不是悄悄扩大等价范围；
# 是否入 CI 待 G-2 复核。判据：本批触碰过的 md 不得比 HEAD 更不合规（working ≤ HEAD）。
LOCAL_ONLY_GATES = [
    ('check-md-prettier-drift.py (touched md)', 'md-drift'),
]


def touched_md():
    """本批改动的 markdown 文件名（含新增文件），相对仓库根、正斜杠。"""
    names = set()
    for args in (['git', 'diff', '--name-only', '--diff-filter=ACMR', 'HEAD'],
                 ['git', 'ls-files', '--others', '--exclude-standard']):
        r = subprocess.run(args, cwd=REPO, capture_output=True, text=True,
                           encoding='utf-8', errors='replace')
        if r.returncode == 0:
            names.update(x for x in r.stdout.splitlines() if x.lower().endswith('.md'))
    return sorted(names)


def build_gate_cmd(kind):
    """返回要执行的命令；None 表示本批没有适用对象，跳过。"""
    if kind == 'md-drift':
        files = touched_md()
        if not files:
            return None
        return (['python',
                 'docs/baseline/2026-12-09/evidence/tools/check-md-prettier-drift.py'] + files)
    raise AssertionError(kind)


WATCH = ['docs/baseline', 'docs/registers', 'docs/specs']


def digest():
    """受影响目录的 sha256 清单。忽略 EOL：工作树是 CRLF 而 blob 是 LF（autocrlf，TD-021）。"""
    acc = {}
    for root in WATCH:
        for dirpath, _dirnames, filenames in os.walk(os.path.join(REPO, root)):
            for fn in filenames:
                p = os.path.join(dirpath, fn)
                rel = os.path.relpath(p, REPO).replace('\\', '/')
                with io.open(p, 'rb') as fh:
                    acc[rel] = hashlib.sha256(fh.read().replace(b'\r\n', b'\n')).hexdigest()
    return acc


def run(cmd):
    return subprocess.run(
        cmd, cwd=REPO, capture_output=True, text=True, encoding='utf-8', errors='replace'
    )


def main():
    # 校验器输出含中文，Windows 控制台默认 cp936 会在 `⚠` 处抛 UnicodeEncodeError
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    ap = argparse.ArgumentParser()
    ap.add_argument('--no-chain', action='store_true', help='跳过 freshness 链，只跑门禁')
    args = ap.parse_args()

    bad = 0
    drift = []

    if not args.no_chain:
        # 一轮 drift ≠ 链不幂等。若本轮之前产物已**陈旧**（例如批次里改了 API_REFERENCE.md
        # 这类被扫描的文件），第一次跑必然要重写它，读到的其实是「陈旧 → 最新」而不是
        # 「同样输入两次跑出不同结果」。所以有漂移就再跑一轮，用第二轮的漂移定性；
        # 第二轮仍有漂移 = 采集器真的不确定（实测本批第一轮 drift=1、第二轮 drift=0）。
        for round_no in (1, 2):
            before = digest()
            for cmd in CHAIN:
                r = run(cmd)
                print(f'chain[{round_no}] {" ".join(cmd)} -> EXIT={r.returncode}')
                if r.returncode != 0:
                    bad += 1
                    print((r.stdout or '')[-1200:])
                    print((r.stderr or '')[-800:])
            after = digest()
            drift = sorted(k for k in set(before) | set(after) if before.get(k) != after.get(k))
            for k in drift:
                print(f'  round{round_no} CHANGED ' + k)
            print(f'round {round_no} byte-level drift: {len(drift)}')
            if not drift:
                if round_no == 1:
                    print('IDEMPOTENT')
                else:
                    print('SETTLED（首轮漂移只是产物陈旧，第二轮已幂等）')
                break
        else:
            print('NOT IDEMPOTENT（连续两轮都在改产物）')
            bad += len(drift)

    print('--- gates ---')
    for name in GATES:
        r = run(['node', f'docs/baseline/2026-12-09/evidence/tools/{name}'])
        print(f'{name:40s} EXIT={r.returncode}')
        if r.returncode != 0:
            bad += 1
            print((r.stdout or '')[-1200:])
            print((r.stderr or '')[-600:])
    for cmd in EXTRA_GATES:
        r = run(cmd)
        print(f'{cmd[1].rsplit("/", 1)[-1]:40s} EXIT={r.returncode}')
        if r.returncode != 0:
            bad += 1
            print((r.stdout or '')[-1200:])
            print((r.stderr or '')[-600:])

    print('--- local-only gates (不在 ci.yml) ---')
    for label, kind in LOCAL_ONLY_GATES:
        cmd = build_gate_cmd(kind)
        if cmd is None:
            print(f'{label:40s} SKIPPED（本批未触碰 md）')
            continue
        r = run(cmd)
        print(f'{label:40s} EXIT={r.returncode}')
        if r.returncode != 0:
            bad += 1
            print((r.stdout or '')[-2000:])
            print((r.stderr or '')[-600:])

    print(f'FAILED = {bad}  (drift={len(drift)})')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
