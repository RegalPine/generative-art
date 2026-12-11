"""把 storybook/.verify-report.txt 的相关段另存为可追溯证据（ADR-IMP-025 §10 MR4）。

`storybook/.verify-*` 按 storybook/README.md 的约定是 gitignored 的可重生产物，
所以「留存浏览器侧证据」必须由本脚本落一份进本目录。

前提：先跑过 `python storybook/scripts/run-verify.py`（dev server 需在跑），
否则本脚本读到的是上一次遗留的报告 —— 数字会对不上本批代码。

用法：python docs/baseline/2026-12-09/evidence/M1-appearance/save-excerpt.py
"""

from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[4] / "storybook" / ".verify-report.txt"
DST = HERE / "verify-report-excerpt.txt"

lines = SRC.read_text(encoding="utf-8").splitlines()
head = lines[:2]
seed = next(i for i, l in enumerate(lines) if l.startswith("── seed 敏感性"))
appear = next(i for i, l in enumerate(lines) if l.startswith("── 外观通道"))
# seed 段只取「标题 + 口径 + 四条实测」，跳过它自己那一大段跨次漂移告诫 —— 本目录 README 已有
body = lines[seed : seed + 7] + [""] + lines[appear:]

out = [
    "外观批次浏览器侧取证摘录（由 storybook/scripts/run-verify.py 生成后另存）",
    "生成命令：npm run storybook（dev server 需在跑）→ python storybook/scripts/run-verify.py",
    "另存命令：python docs/baseline/2026-12-09/evidence/M1-appearance/save-excerpt.py（即本脚本）",
    "原始报告：storybook/.verify-report.txt（gitignored，可重跑）",
    "口径：32×32 网格采样的 lit 计数与平均色；成对 iframe 在同一同步块取值（压掉动画相位）。",
    "注：报告中「引擎未出图的空白格: 入门-最小接入--static-frame」是 animated:false 的刻意演示格，非缺陷。",
    "",
] + head + [""] + body + [""]

DST.write_text("\n".join(out), encoding="utf-8", newline="\n")
print("wrote", DST, len(out), "lines")
