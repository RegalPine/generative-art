"""驱动 probe-color-arg.js，把「URL args 能不能带 # 色值」的探针结果落成 UTF-8 JSON。

和 `collect-runtime.py` 同一个理由：`playwright-cli run-code` 的 VM 里没有 `require` / `process`，
取证脚本只能 `return` 字符串，由本脚本解析后写文件（顺带避开 PowerShell 的 cp936 重定向乱码）。

前提：`npm run storybook` 在跑（6006），且已 `playwright-cli open http://localhost:6006/`。
用法：python docs/baseline/2026-12-09/evidence/M1-appearance/probe-color-arg.py
"""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]  # M1-appearance → evidence → 2026-12-09 → baseline → docs → 仓库根
SCRIPT = HERE / "probe-color-arg.js"
DST = HERE / "color-arg-probe.json"


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    p = subprocess.run(
        ["playwright-cli.cmd", "--raw", "run-code", "--filename=" + str(SCRIPT)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(REPO),
    )
    out = (p.stdout or "").strip()
    if p.returncode != 0:
        print(f"EXIT={p.returncode}\nstderr={p.stderr[:400]}")
        return 1
    try:
        payload = json.loads(out)
        if isinstance(payload, str):  # run-code 会把返回值再包一层字符串
            payload = json.loads(payload)
    except Exception as exc:  # noqa: BLE001
        print(f"PARSE_FAIL={exc}\nraw_head={out[:1200]!r}")
        return 1

    DST.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    for row in payload:
        print(f"{row['label']:34s} hud={row['hud']!r:44} control={row['control']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
