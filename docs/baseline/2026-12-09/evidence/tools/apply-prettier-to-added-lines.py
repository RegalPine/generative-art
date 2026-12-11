"""只对「本批新增/修改的行」应用 prettier 的规范形态，存量不合规行一律不动。

为什么需要它：`prettier --write <file>` 是整文件操作。对存量本就不合规的文件
（如 `docs/API_REFERENCE.md`，HEAD 侧 71 行不合规）跑 `--write`，会把与本批无关的
历史格式一起重排，直接违反 RSK-IMP-017（格式 diff 淹没 review）；而完全不跑，
又会让本批自己引入的行违反 V8 判据（working ≤ HEAD）。本脚本把两者切开。

做法（三段对齐）：
  1. `git show HEAD:file` ↔ 工作树  → 得到「本批新增/改动」在工作树里的行区间；
  2. 工作树 ↔ prettier(工作树)      → 得到 prettier 想改的区间；
  3. 只把**完整落在本批区间内**的 prettier 结果采纳回写，其余保持原样。

已知局限（如实声明，别当万能格式化器用）：
  - 若 prettier 的改动跨越区间边界（典型：表格某一列因新增行变宽，需要重排**整表所有行**），
    该 hunk 不在本批区间内，脚本会跳过 —— 这类要单独决定「缩内容」还是「整表重排」；
  - 只处理整文件 prettier 能成功解析的文件。

用法：
    python docs/baseline/2026-12-09/evidence/tools/apply-prettier-to-added-lines.py [--dry] <file...>
"""

import difflib
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
PRETTIER = REPO / "node_modules" / "prettier" / "bin" / "prettier.cjs"


def head_text(rel: str) -> str | None:
    p = subprocess.run(["git", "show", f"HEAD:{rel}"], capture_output=True, cwd=str(REPO))
    if p.returncode != 0:
        return None
    return p.stdout.replace(b"\r\n", b"\n").decode("utf-8")


def prettier(rel: str, data: str) -> str | None:
    p = subprocess.run(
        ["node", str(PRETTIER), "--stdin-filepath", rel],
        input=data.encode("utf-8"),
        capture_output=True,
        cwd=str(REPO),
    )
    if p.returncode != 0:
        print(f"   prettier 解析失败：{p.stderr.decode('utf-8', 'replace')[:200]}")
        return None
    return p.stdout.decode("utf-8")


def added_ranges(head: str, work: str) -> list[tuple[int, int]]:
    """本批在工作树里动过的行区间（0-based，左闭右开）。"""
    sm = difflib.SequenceMatcher(a=head.split("\n"), b=work.split("\n"), autojunk=False)
    return [(j1, j2) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != "equal"]


def process(rel: str, dry: bool) -> tuple[int, int, int]:
    path = REPO / rel
    original = path.read_bytes()
    # 保留文件原有的行尾风格：prettier 的 endOfLine=lf 只作用于它自己的输出，
    # 本脚本只做「局部采纳」，不该顺手把 CRLF 文件翻成 LF（那是另一类无关变更）。
    crlf = original.count(b"\r\n") > original.count(b"\n") // 2
    work = original.replace(b"\r\n", b"\n").decode("utf-8")
    out = prettier(rel, work)
    if out is None:
        return (-1, 0, 0)
    head = head_text(rel)
    ranges = added_ranges(head, work) if head is not None else [(0, len(work.split("\n")))]
    a = work.split("\n")
    b = out.split("\n")
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    pieces: list[str] = []
    adopted = skipped = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            pieces.extend(a[i1:i2])
            continue
        if any(i1 >= lo and i2 <= hi for lo, hi in ranges):
            pieces.extend(b[j1:j2])
            adopted += max(i2 - i1, j2 - j1)
        else:
            pieces.extend(a[i1:i2])
            skipped += i2 - i1
    new = "\n".join(pieces)
    if not dry and new != work:
        data = new.replace("\n", "\r\n").encode("utf-8") if crlf else new.encode("utf-8")
        path.write_bytes(data)
    return (0, adopted, skipped)


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    dry = "--dry" in argv
    files = [x for x in argv if not x.startswith("--")]
    if not files:
        print(__doc__)
        return 2
    rc = 0
    for rel in files:
        code, taken, skipped = process(rel, dry)
        if code != 0:
            rc = 1
            print(f"FAIL {rel}")
            continue
        print(f"{'[dry] ' if dry else ''}OK {rel}: 采纳 {taken} 行, 保留存量 {skipped} 行")
    return rc


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
