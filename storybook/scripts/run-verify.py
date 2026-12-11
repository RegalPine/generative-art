#!/usr/bin/env python
"""跑浏览器侧的渲染取证（scripts/verify-render.mjs）并输出 UTF-8 报告。

为什么绕这一圈：
- `playwright-cli run-code --filename=...` 受 daemon 的文件根守卫约束（daemon 可能是
  从别的工程目录起来的），读不到本仓库的文件；改成同源 `import()` 由 vite 伺服该模块，
  一行 `eval` 就能跑，且取证逻辑本来就该在页面里做。
- PowerShell 的 `>` 重定向会按控制台宽度折行，长 JSON 会被截断成非法内容；
  中文 story id 直接打印也会因代码页 936 花屏。所以统一由本脚本捕获 stdout、
  解码、写 `.verify-report.txt`。

用法（cwd = storybook/，dev server 需在跑）：
  playwright-cli open http://127.0.0.1:6006/
  python scripts/run-verify.py
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import urllib.parse
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EVAL_EXPR = "import('/scripts/verify-render.mjs').then(m => m.run())"


def cli(*args: str) -> str:
    exe = shutil.which("playwright-cli") or shutil.which("playwright-cli.cmd")
    if not exe:
        print("playwright-cli 不可用（npm i -g @playwright/cli）", file=sys.stderr)
        raise SystemExit(2)
    proc = subprocess.run(
        [exe, *args], shell=False, capture_output=True, encoding="utf-8", errors="replace"
    )
    ROOT.joinpath(".verify-stdout.txt").write_text(proc.stdout or "", encoding="utf-8", newline="\n")
    if proc.returncode != 0:
        raise SystemExit(f"playwright-cli {' '.join(args)} 失败：\n{(proc.stdout or '')[:400]}")
    return proc.stdout or ""


def unquote(value: str) -> str:
    return urllib.parse.unquote(value or "")


def main() -> int:
    cli("goto", "http://127.0.0.1:6006/")
    out = cli("--raw", "eval", EVAL_EXPR)
    quoted = re.search(r'"(?:[^"\\]|\\.)*"', out, re.DOTALL)
    if not quoted:
        print("未取到结果，原始输出见 .verify-stdout.txt", file=sys.stderr)
        return 1
    try:
        payload = json.loads(quoted.group(0))
        data = json.loads(payload) if isinstance(payload, str) else payload
    except json.JSONDecodeError as e:
        print(f"解析失败：{e}\n匹配到：{quoted.group(0)[:200]}\n原始输出见 .verify-stdout.txt", file=sys.stderr)
        return 1

    lines: list[str] = []
    lines.append(f"index.json HTTP {data['indexStatus']} / story {data['storyCount']} 条 / docs 页 {data['docsCount']} 条")
    lines.append("分组: " + " | ".join(f"{unquote(k)} = {v}" for k, v in data["groups"].items()))
    lines.append("")
    lines.append("── 渲染抽查（lit = 32×32=1024 网格采样里的非透明点数）──")
    blank: list[str] = []
    offscreen: list[str] = []
    for story in data["audit"]:
        cells = []
        for c in story["painted"]:
            if "note" in c:
                cells.append(f"{c['note']} backing{tuple(c['backing'])} state={c.get('state', '?')}")
            else:
                cells.append(
                    f"{tuple(c['backing'])} css{tuple(c['css'])} lit={c['lit']}/1024 #{c['hash']} {c.get('state', '?')}"
                )
                if c["lit"] == 0:
                    # 区分两种空白：被 IntersectionObserver 暂停 = 装置行为，滚回视口就画；
                    # 其余（no-frame-loop / unmanaged）才是需要解释的空白。
                    bucket = offscreen if c.get("state") == "offscreen-paused" else blank
                    bucket.append(unquote(story["id"]))
        lines.append(f"[{unquote(story['id'])}] canvas={len(story['painted'])}")
        if cells:
            lines.append("    " + "  |  ".join(cells))
        lines.append("    text: " + repr(unquote(story["text"])))
    lines.append("")
    lines.append("引擎未出图的空白格: " + (", ".join(sorted(set(blank))) or "无"))
    lines.append("离屏被暂停的格（装置行为，非缺陷）: " + (", ".join(sorted(set(offscreen))) or "无"))

    lines.append("")
    lines.append("── autodocs 文档页 ──")
    if not data["docsProbe"]:
        lines.append("index.json 里没有 docs 条目 —— @storybook/addon-docs 未装或未列进 main.ts 的 addons")
    for s in data["docsProbe"]:
        lines.append(f"[{unquote(s['id'])}] canvas={len(s['painted'])} text={unquote(s['text'])[:70]!r}")

    lines.append("")
    lines.append("── seed 敏感性（同一条 story 并排两个 iframe：seed=20261211 vs seed=7）──")
    lines.append(
        "   口径：两份指纹在同一同步块里取，以压掉动画相位差（分开采会把噪声当结论）。"
        "权威证据仍是「入门-最小接入--seed-determinism」的同页并排格与 src/determinism.test.ts，"
    )
    lines.append(
        "   本节只作全库趋势参考。⚠ 跨次重跑时带动画格的左侧哈希会变（实测 flow 基线格 e99b79a8 → "
        "99ddb9a1，静态的 hilbert / organic 稳定），故本节的哈希只能同次内成对读，不可抄成回归基线。"
    )
    for p in data["seedProbe"]:
        if p.get("bothBlank"):
            verdict = "两侧均未出图 → 不可判"
        else:
            verdict = (
                "改变（该 preset 吃 seed）" if p["differs"] else "逐像素相同（该 preset 不吃 seed）"
            )
        lines.append(f"[{unquote(p['id'])}] {p['hashA']} -> {p['hashB']}  {verdict}")

    lines.append("")
    lines.append("── 外观通道（只差 appearance args 的两个 iframe，同块取指纹）──")
    lines.append(
        "   口径：mean = 32×32 网格里 lit 点的平均色（判颜色），lit = 墨迹采样数（判线宽覆盖）。"
        "成对给「基线 vs 覆盖」，所以「控件没进引擎」与「进了引擎但画面没变」分得开。"
    )
    for p in data.get("appearanceProbe", []):
        if p.get("bothBlank"):
            verdict = "两侧均未出图 → 不可判"
        elif not p["differs"]:
            verdict = "画面未改变 → 外观 args 没生效"
        else:
            verdict = "改变"
        lines.append(f"[{p['name']}] {unquote(p['id'])}")
        lines.append(f"    args: {unquote(p['argsA']) or '(默认)'} -> {unquote(p['argsB'])}")
        lines.append(
            f"    mean: {p['meanA']} -> {p['meanB']}   lit: {p['litA']} -> {p['litB']}   {verdict}"
        )

    lines.append("")
    lines.append("── preset.material 落笔样式（包住 stroke/fill/渐变工厂读实际落笔参数，非平均色）──")
    lines.append(
        "   口径：strokeStyles / fillStyles / gradientStops / lineWidths / compositeOps 是采样窗口内"
        "**实际落到画布**的值集合；默认格该等于 preset 声明（flow #4488cc / normal，"
        "aurora #44cc88 / screen），覆盖格该等于用户 appearance —— 这才分得开「声明生效」与"
        "「颜色碰巧变了」。legacy band 类 preset 走 fill()，色标在 gradientStops 里。"
    )
    for p in data.get("presetStyleProbe", []):
        lines.append(f"[{p['name']}] {unquote(p['id'])}")
        lines.append(f"    args: {unquote(p['args']) or '(默认)'}")
        lines.append(
            f"    stroke={p['strokeStyles']} fill={p.get('fillStyles')} "
            f"stops={p.get('gradientStops')} lineWidth={p['lineWidths']} "
            f"composite={p['compositeOps']} calls={p['calls']} lit={p['lit']}"
        )

    lines.append("")
    lines.append("── 声明式入口（story 自己写死变量值，没有对照格 → 只能做绝对断言）──")
    lines.append(
        "   口径：主色看 mean（lit 采样的平均色离 #ff6b35 的曼哈顿距离 < 60 判「橙」）；"
        "hit = 与目标色距离 < 45 的采样数，[orange, green] 依次是 #ff6b35 / #12b886。"
        "**ratio 只在双色渐变下才有意义**：默认第二色也在画，所以橙占五成上下是预期内的，"
        "别把 42% 读成「没生效」——判颜色用 mean，判线宽覆盖用 lit。"
    )
    lines.append(
        "   预期：--css-variables 格该橙（继承 --ga-color），--auto-init 第二格该橙（data-ga-color），"
        "第一格（flow，只写 density/energy）该保持 preset 默认蓝。declared / --ga-color 是这一格的「因」，"
        "text 是页面回显的 parseCSSVariables() / autoInit() 原文，于是「CSS 解出的配置」和「像素结果」对得上。"
    )
    lines.append(
        "   ⚠ `state=unmanaged` 是**装置**标记，不是引擎没接管：`data-ga-state` 由 `_art.ts` 的绑定器写，"
        "而这两条 story 自己建 DOM 直接调 autoInit()/createGenerativeArt()，所以没有该属性。"
        "接管是否成功看 text 里的实例数（期望 2）与像素结果。"
    )
    for s in data.get("declarativeProbe", []):
        lines.append(f"[{unquote(s['id'])}] canvas={len(s['painted'])}")
        for c in s["painted"]:
            if "lit" not in c:
                lines.append(f"    {c.get('note')}")
                continue
            lit = c["lit"]
            hits = c.get("hit") or [0, 0]
            ratio = (100.0 * hits[0] / lit) if lit else 0.0
            mean = c["mean"] or []
            dmean = (
                sum(abs(a - b) for a, b in zip(mean, (255, 107, 53))) if len(mean) == 3 else 999
            )
            verdict = "主色=橙" if dmean < 60 else "主色≠橙"
            lines.append(
                f"    {verdict}（mean={','.join(str(v) for v in mean)} 距橙 {dmean}）"
                f"  lit={lit}/1024 hit[orange]={hits[0]}（{ratio:.0f}%）hit[green]={hits[1]}"
            )
            lines.append(
                f"    因: data-ga-color={c.get('declaredColor') or '-'}"
                f" data-ga-line-width={c.get('declaredLineWidth') or '-'}"
                f" --ga-color={c.get('cssColor') or '-'}  state={c.get('state')}"
            )
        lines.append(f"    text: {unquote(s['text'])[:700]!r}")

    report = ROOT / ".verify-report.txt"
    report.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"report -> {report}")
    print(
        f"stories={len(data['audit'])} docs={len(data['docsProbe'])} seedProbe={len(data['seedProbe'])} "
        f"appearance={len(data.get('appearanceProbe', []))} "
        f"presetStyle={len(data.get('presetStyleProbe', []))} "
        f"declarative={len(data.get('declarativeProbe', []))} "
        f"blank={len(set(blank))} offscreen={len(set(offscreen))}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
