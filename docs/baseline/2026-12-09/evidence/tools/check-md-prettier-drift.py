"""markdown 的 prettier 合规度量化器：LF 归一后统计 prettier 需要改动的行数。

为什么不用 `npm run format:check`：本仓库 `core.autocrlf=true` 且没有 `.gitattributes`（TD-021），
工作树全是 CRLF，于是 `--check` 报的「不合规文件数」（本批 250 / HEAD 273）几乎全是 EOL 噪声，
既不能证明本批没变糟，也不能定位到底哪几行不合规。本脚本给出可比较的行数：

    python docs/baseline/2026-12-09/evidence/tools/check-md-prettier-drift.py CHANGELOG.md docs/adr/INDEX.md

判据不是「绝对 0」而是「**同一把尺下 working ≤ HEAD**」——存量文件的历史不合规行不该由无关批次重排
（依 RSK-IMP-017：格式 diff 会淹没 review），但新建文件必须 0（HEAD 的 ADR-IMP-021～024 均为 0，
说明仓库约定里 markdown 也归 prettier 管，新建文档不豁免）。

四个必须做对的细节：
1. 喂给 prettier 的字节要**先归一成 LF**，否则 CRLF 会被算成整文件差异；
2. 子进程必须走 **bytes 管道**：`subprocess(..., text=True)` 写 stdin 时会把 `\\n` 再按 os.linesep
   翻一次，CRLF 内容进去变成 `\\r\\n` → `\\r\\r\\n`，差异行数虚高数倍
   （实测同一份 CHANGELOG.md 用 text=True 读出 107 / 956，真值 50）；
3. **不能按行号逐行比**（本脚本第一版就是这么写的，被 `docs/API_REFERENCE.md` 打穿）：
   prettier 会增删行，行数一旦不同，后续全部行都错位判差异。初版对 API_REFERENCE 读出
   HEAD 455 / working 520 两个假数，换成 difflib opcodes 后真值是 **HEAD 71 / working 88**。
   教训：任何「按行号对齐」的差异计数都必须先断言行数相等，否则改用编辑距离口径。
4. **跨行的 inline code span 会被 prettier 改掉续行缩进**：本批写 `technical-debt.md` 时，嵌套
   bullet 里 `` `...does not throw and\n    touches nothing` `` 的续行被要求去掉前导 4 空格
   （量化器读数 0 → 1）。处置是把用例名从反引号改成普通文本 —— prettier 的 `proseWrap`
   默认 `preserve`（本仓库 `.prettierrc` 未设该键），纯文本续行不会被重排，改后读数回到 0。

配套下钻：`explain-md-prettier-drift.py`（看具体哪几段）、`explain-md-table-width.py`
（表格列宽被哪一行顶宽）、`apply-prettier-to-added-lines.py`（只规范化本批动过的行）。
"""

import difflib
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
PRETTIER = REPO / "node_modules" / "prettier" / "bin" / "prettier.cjs"


def drift(path: str, data: bytes) -> int:
    """data 必须是 LF 归一后的字节；返回 prettier 想改动的行数。

    度量 = 「需要被改/删的当前行数」+「prettier 需要补插的行数」。
    ⚠ 不能按行号逐行比：prettier 会增删行（markdown 列表前后补空行），一旦行数不同，
    按位置对齐会把后续**全部**行判为差异，读出的是错位噪声而非真实值
    （实测 `docs/API_REFERENCE.md` 581 行 vs prettier 584 行，按位置比得 455/520 两个假数）。
    """
    if not PRETTIER.is_file():
        raise SystemExit(f"找不到 prettier：{PRETTIER}（先在仓库根 npm install）")
    p = subprocess.run(
        ["node", str(PRETTIER), "--stdin-filepath", path],
        input=data,
        capture_output=True,
        cwd=str(REPO),
    )
    if p.returncode != 0:
        print(f"ERR {path}: {p.stderr.decode('utf-8', 'replace')[:300]}", file=sys.stderr)
        return -1
    a = data.decode("utf-8").split("\n")
    b = p.stdout.decode("utf-8").split("\n")
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    rewrite = insert = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag in ("replace", "delete"):
            rewrite += i2 - i1
        elif tag == "insert":
            insert += j2 - j1
    return rewrite + insert


def head(path: str) -> bytes | None:
    p = subprocess.run(["git", "show", f"HEAD:{path}"], capture_output=True, cwd=str(REPO))
    if p.returncode != 0:
        return None  # 本批新建文件
    return p.stdout.replace(b"\r\n", b"\n")


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if not argv:
        print(__doc__)
        return 2
    bad = 0
    for f in argv:
        raw = (REPO / f).read_bytes().replace(b"\r\n", b"\n")
        w = drift(f, raw)
        h = head(f)
        if h is None:
            print(f"HEAD   n/a  working {w:5d}  {f}")
            bad += w > 0
        else:
            hc = drift(f, h)
            print(f"HEAD {hc:5d}  working {w:5d}  {f}   same={h == raw}")
            bad += w > hc  # 只拦「比 HEAD 更不合规」，存量不合规不算本批的账
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
