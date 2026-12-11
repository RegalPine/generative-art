"""定位 markdown 里「prettier 想改哪几行」—— check-md-prettier-drift.py 的下钻配套。

用法：
    python docs/baseline/2026-12-09/evidence/tools/explain-md-prettier-drift.py docs/API_REFERENCE.md

输出每个差异段的当前行号区间、当前内容与 prettier 期望内容。
度量口径与 `check-md-prettier-drift.py` 一致（difflib opcodes，LF 归一，bytes 管道），
所以本脚本看到的段数与总行数应与量化器对得上。

为什么要单独一个脚本：量化器只给一个数字，而修格式需要知道**是不是本批新增的行**在作乱
—— 存量不合规按 RSK-IMP-017 不该由无关批次重排，只有本批引入的差异才要就地修。
"""

import difflib
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
PRETTIER = REPO / "node_modules" / "prettier" / "bin" / "prettier.cjs"
MAX_SAMPLES = 8


def formatted(path: str, data: bytes) -> bytes:
    p = subprocess.run(
        ["node", str(PRETTIER), "--stdin-filepath", path],
        input=data,
        capture_output=True,
        cwd=str(REPO),
    )
    if p.returncode != 0:
        raise SystemExit(f"prettier 失败 {path}: {p.stderr.decode('utf-8', 'replace')[:300]}")
    return p.stdout


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if not argv:
        print(__doc__)
        return 2
    for f in argv:
        raw = (REPO / f).read_bytes().replace(b"\r\n", b"\n")
        a = raw.decode("utf-8").split("\n")
        b = formatted(f, raw).decode("utf-8").split("\n")
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        ops = [op for op in sm.get_opcodes() if op[0] != "equal"]
        rewrite = sum(i2 - i1 for tag, i1, i2, j1, j2 in ops if tag in ("replace", "delete"))
        insert = sum(j2 - j1 for tag, i1, i2, j1, j2 in ops if tag == "insert")
        print(f"=== {f}  行数 {len(a)} → {len(b)}  差异段 {len(ops)}  " f"量化器读数 {rewrite + insert}")
        for tag, i1, i2, j1, j2 in ops[:MAX_SAMPLES]:
            print(f"  [{tag}] 当前 L{i1 + 1}-{i2} → 期望 L{j1 + 1}-{j2}")
            for line in a[i1:i2][:4]:
                print(f"    now : {line[:160]!r}")
            for line in b[j1:j2][:4]:
                print(f"    want: {line[:160]!r}")
        if len(ops) > MAX_SAMPLES:
            print(f"  …（还有 {len(ops) - MAX_SAMPLES} 段未展开）")
        print()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
