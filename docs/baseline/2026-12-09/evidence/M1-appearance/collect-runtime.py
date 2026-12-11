"""驱动 collect-runtime.js 采「热更新按钮」路径的浏览器侧证据（ADR-IMP-025 §12 V6 / §10 MR4）。

为什么要单独一个驱动：`playwright-cli run-code` 的 VM 上下文里没有 `require` / `process`，
取证脚本自己不能落盘（实测 `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`），只能 `return` 一个
JSON 字符串，由本脚本解析后写文件。

前提：
1. `npm run storybook` 在跑（端口 6006）；
2. 已 `playwright-cli open http://localhost:6006/`（脚本自己会 goto 目标 story）；
3. `collect-runtime.js` 里的 EVID 常量指向**本仓库 checkout** —— 本脚本会校验，不符就直接失败，
   免得截图被 Playwright 写到别的地方去（它的 cwd 是 daemon 的启动目录）。

用法：python docs/baseline/2026-12-09/evidence/M1-appearance/collect-runtime.py
"""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]  # M1-appearance → evidence → 2026-12-09 → baseline → docs → 仓库根
SCRIPT = HERE / "collect-runtime.js"


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    js = SCRIPT.read_text(encoding="utf-8")
    want = "const EVID = '" + HERE.as_posix() + "'"
    if want not in js:
        print(f"collect-runtime.js 的 EVID 与实际目录不一致，应先改脚本再跑。期望片段：{want}")
        return 1

    p = subprocess.run(
        ["playwright-cli.cmd", "--raw", "run-code", "--filename=" + str(SCRIPT)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(REPO),
    )
    out = (p.stdout or "").strip()
    lines = [f"EXIT={p.returncode}", f"stderr={p.stderr[:400]}" if p.stderr else ""]
    if p.returncode != 0:
        print("\n".join(x for x in lines if x))
        return 1

    try:
        payload = json.loads(out)
        if isinstance(payload, str):  # run-code 会把返回值再包一层字符串
            payload = json.loads(payload)
    except Exception as exc:  # noqa: BLE001
        print(f"PARSE_FAIL={exc}\nraw_head={out[:1500]!r}")
        return 1

    (HERE / "browser-evidence.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n"
    )

    nf = payload["noiseFloor"]
    noise = 0
    if len(nf) >= 2:
        a, b = nf[0], nf[1]
        noise = abs(a["ink"] - b["ink"])
        lines.append(
            "noise: ink %d vs %d (delta %.3f%%)" % (a["ink"], b["ink"], 100 * noise / max(a["ink"], 1))
        )
        lines.append("noise: mean %s vs %s" % (a["mean"], b["mean"]))
    lines.append("")
    lines.append("%-32s %-9s %-7s %-8s %-16s %s" % ("step", "ink", "d ink%", "state", "mean", "hit[6]"))
    base = payload["samples"][0]["fp"]["ink"]
    for s in payload["samples"]:
        fp = s["fp"]
        d = 100 * (fp["ink"] - base) / max(base, 1)
        flag = "" if abs(fp["ink"] - base) > noise * 2 else "  (< 2x noise)"
        lines.append(
            "%-32s %-9d %-7.2f %-8s %-16s %s%s"
            % (s["label"], fp["ink"], d, fp["state"], fp["mean"], fp["hit"], flag)
        )
    lines.append("")
    for s in payload["samples"]:
        lines.append("log[%s] = %s" % (s["label"], s["log"]))

    print("\n".join(x for x in lines if x))
    return 0


if __name__ == "__main__":
    sys.exit(main())
