"""把 storybook/.verify-report.txt 另存为本批的浏览器侧证据（preset.material 第三级接入）。

`storybook/.verify-*` 按 storybook/README.md 的约定是 gitignored 的可重生产物，
所以「留存浏览器侧证据」必须由本脚本落一份进本目录。

前提：先跑过 `python storybook/scripts/run-verify.py`（dev server 需在跑），
否则本脚本读到的是上一次遗留的报告 —— 数字会对不上本批代码。

与 `M1-appearance/save-excerpt.py` 的差别：那份只留 seed + 外观两段；本批的结论
依赖「**默认格本身**变了」（preset 声明生效），所以渲染抽查段（flow / aurora 的
基线格）必须一起留存，否则只能看到「覆盖仍然生效」，看不到「中间级生效」。

用法：python docs/baseline/2026-12-09/evidence/M1-preset-material/save-excerpt.py
"""

from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[4] / "storybook" / ".verify-report.txt"
DST = HERE / "verify-report-excerpt.txt"

lines = SRC.read_text(encoding="utf-8").splitlines()

out = [
    "preset.material 第三级接入 · 浏览器侧取证摘录（由 storybook/scripts/run-verify.py 生成后另存）",
    "生成命令：npm run storybook（dev server 需在跑）→ python storybook/scripts/run-verify.py",
    "另存命令：python docs/baseline/2026-12-09/evidence/M1-preset-material/save-excerpt.py（即本脚本）",
    "原始报告：storybook/.verify-report.txt（gitignored，可重跑）",
    "口径：32×32 网格采样的 lit 计数与平均色；成对 iframe 在同一同步块取值（压掉动画相位）。",
    "读法：默认格（args=（默认））的 mean 现在由 preset.material 决定；覆盖格仍由用户 appearance 决定。",
    "",
] + lines + [""]

DST.write_text("\n".join(out), encoding="utf-8", newline="\n")
print("wrote", DST, len(out), "lines")
