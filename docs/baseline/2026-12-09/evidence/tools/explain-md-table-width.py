"""对比同一张 markdown 表格在 HEAD 与工作树里各列的**显示宽度**，定位是谁撑宽了列。

背景（本仓库实测）：prettier 补白 markdown 表格用的是**显示宽度**，CJK / 全角标点按 **2 列**计，
而不是字符数。所以「往表格里加一句话」的实际代价是：

    该列最大宽度一旦超过 HEAD 的列宽 → prettier 要重排**整列所有行** → 一份纯格式 diff。

`check-md-prettier-drift.py` 只能告诉你「多了 N 行不合规」，本脚本告诉你 N 来自哪一列、
被哪一行顶宽、要缩多少字才免掉重排。

用法：
    python docs/baseline/2026-12-09/evidence/tools/explain-md-table-width.py <file> <表首行号>

行号取工作树里的表头行（`| --- |` 分隔行是第二行）。新建文件（HEAD 无此文件）只打印工作树侧。
"""

import subprocess
import sys
import unicodedata
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]


def dw(s: str) -> int:
    """prettier 口径的显示宽度：East Asian Wide/Full 计 2，其余计 1。"""
    return sum(2 if unicodedata.east_asian_width(c) in ("W", "F") else 1 for c in s)


def read_table(text: str, start: int) -> list[list[str]]:
    lines = text.split("\n")
    rows = []
    for i in range(start - 1, len(lines)):
        if not lines[i].startswith("|"):
            break
        rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
    return rows


def load(rel: str, start: int):
    sides = {}
    p = subprocess.run(["git", "show", f"HEAD:{rel}"], capture_output=True, cwd=str(REPO))
    if p.returncode == 0:
        sides["HEAD"] = read_table(p.stdout.replace(b"\r\n", b"\n").decode("utf-8"), start)
    raw = (REPO / rel).read_bytes().replace(b"\r\n", b"\n").decode("utf-8")
    # 工作树的行号即读入行号；HEAD 侧同一张表起始行可能不同，按表头文本再定位一次
    if "HEAD" in sides:
        head_lines = p.stdout.replace(b"\r\n", b"\n").decode("utf-8").split("\n")
        header = raw.split("\n")[start - 1]
        idx = next((i for i, l in enumerate(head_lines) if l == header), start - 1)
        sides["HEAD"] = read_table("\n".join(head_lines), idx + 1)
    sides["WORK"] = read_table(raw, start)
    return sides


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if len(argv) < 2:
        print(__doc__)
        return 2
    rel, start = argv[0], int(argv[1])
    sides = load(rel, start)
    ncol = max(max((len(r) for r in rows), default=0) for rows in sides.values())
    for name, rows in sides.items():
        print(f"--- {name}  表行数={len(rows)} 列数={ncol}")
        for col in range(ncol):
            vals = [
                (i + 1, dw(r[col])) for i, r in enumerate(rows) if col < len(r) and i != 1
            ]  # i == 1 是 | --- | 分隔行，它的长度是「当前补白结果」而非内容
            if not vals:
                continue
            mx = max(v for _, v in vals)
            worst = [ln for ln, v in vals if v == mx]
            print(f"    列{col} 最大显示宽={mx} 达到该宽的行={worst}")
    if "HEAD" in sides and "WORK" in sides:
        print("  列宽变化（HEAD → WORK）:")
        for col in range(ncol):
            def mx(rows):
                vals = [
                    dw(r[col]) for i, r in enumerate(rows) if col < len(r) and i != 1
                ]
                return max(vals) if vals else 0

            h, w = mx(sides["HEAD"]), mx(sides["WORK"])
            if h != w:
                n = sum(1 for r in sides["WORK"] if col < len(r))
                print(f"    列{col}: {h} → {w}  (+{w - h}) ⇒ 该列 {n} 行会被 prettier 重排")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
