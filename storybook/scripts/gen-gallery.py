#!/usr/bin/env python
"""生成 `storybook/stories/3-gallery/*.stories.ts`（60 个内置 preset 各一条 story）。

为什么用脚本而不是手写：story 的权威来源是 `src/preset/built-in.ts`，
分类与中文名来自 `examples/demo.html`。两处都会随里程碑变动，
手抄 60 条迟早漂移；脚本重跑即收敛，并把漂移直接打印成差异报告。

导出必须是静态的 —— Storybook 的 indexer 逐个读 `export const`，
用循环动态挂 story 会让侧边栏/文档页失去可寻址性（M7 视觉回归要靠 story id 定位）。

用法：python storybook/scripts/gen-gallery.py [--check]
  --check  只校验现有产物是否与源一致，不写文件（不一致时退出码 1）
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILT_IN = ROOT / "src" / "preset" / "built-in.ts"
DEMO = ROOT / "examples" / "demo.html"
OUT_DIR = ROOT / "storybook" / "stories" / "3-gallery"

# 分类 -> ASCII 文件名（Windows / CI 上都避免出现编码相关的路径问题）
CATEGORY_SLUG = {
    "基础曲线": "basic",
    "参数曲线": "parametric",
    "调制函数": "modulation",
    "自然形态": "natural",
    "分形曲线": "fractal",
    "拓扑曲线": "topology",
    "经典曲线": "classical",
    "摆线变体": "cycloid",
    "特殊曲线": "special",
    "优美曲线": "elegant",
    "物理曲线": "physics",
    "扩展曲线": "extended",
    "艺术曲线": "artistic",
    "螺线族": "spirals",
}

ID_RE = re.compile(r"^  id: '([a-z0-9]+)',", re.MULTILINE)
# demo.html 的 <script> 整体缩进 4 空格，条目再进一层；宽度不写死，只锚定行首空白。
CATEGORIES_RE = re.compile(r"^\s+'([^']+)':\s*\[([^\]]*)\],", re.MULTILINE)
DESCRIPTIONS_RE = re.compile(r"^\s+([a-z0-9]+):\s*'([^']*)',", re.MULTILINE)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def parse_source() -> tuple[list[str], dict[str, list[str]], dict[str, str]]:
    ids = ID_RE.findall(read(BUILT_IN))
    demo = read(DEMO)
    categories_section = demo.split("const categories = {", 1)[1].split("\n    }", 1)[0]
    categories: dict[str, list[str]] = {}
    for name, body in CATEGORIES_RE.findall(categories_section):
        categories[name] = re.findall(r"'([a-z0-9]+)'", body)

    desc_section = demo.split("const presetDescriptions = {", 1)[1].split("\n    }", 1)[0]
    descriptions = dict(DESCRIPTIONS_RE.findall(desc_section))
    return ids, categories, descriptions


def story_name(preset_id: str, label: str | None) -> str:
    """`lissajous · 李萨如图形`；没有中文名就只用 id（侧边栏仍可寻址）"""
    return f"{preset_id} · {label}" if label else preset_id


def short_label(preset_id: str, descriptions: dict[str, str]) -> str | None:
    text = descriptions.get(preset_id)
    if not text:
        return None
    # demo.html 里既有「李萨如图形 — 谐波比对称图案」也有整句描述，取破折号前的短标签
    return text.split(" — ")[0].split("，")[0].strip() or None


def render(category: str, preset_ids: list[str], descriptions: dict[str, str]) -> str:
    lines = [
        "// 由 storybook/scripts/gen-gallery.py 从 src/preset/built-in.ts + examples/demo.html 生成。",
        "// 改 preset 清单请改源文件后重跑脚本，不要手改本文件。",
        "import type { Meta, StoryObj } from '@storybook/html'",
        "import { ART_ARGS, ART_ARG_TYPES, mountArt } from '../_art'",
        "import type { ArtArgs } from '../_art'",
        "",
        "const meta: Meta<ArtArgs> = {",
        f"  title: '预设画廊/{category}',",
        "  argTypes: ART_ARG_TYPES,",
        "  args: ART_ARGS,",
        "  // 画廊刻意不挂 autodocs：文档页会把本分类全部 canvas 同屏挂载，",
        "  // 单页十几个动画实例不是有用的证据，只是噪声。",
        "  tags: [],",
        "}",
        "export default meta",
        "type Story = StoryObj<ArtArgs>",
        "",
    ]
    for preset_id in preset_ids:
        label = short_label(preset_id, descriptions)
        lines += [
            "export const %s: Story = {" % preset_id,
            f"  name: '{story_name(preset_id, label)}',",
            f"  render: (args) => mountArt(args, {{ preset: '{preset_id}' }}),",
            "}",
            "",
        ]
    return "\n".join(lines) + ""


def drift_report(ids: list[str], categories: dict[str, list[str]], descriptions: dict[str, str]) -> list[str]:
    known = set(ids)
    categorized = [p for members in categories.values() for p in members]
    problems: list[str] = []
    if len(ids) != 60:
        problems.append(f"src/preset/built-in.ts 解析到 {len(ids)} 个 preset id，基线断言是 60")
    missing = sorted(known - set(categorized))
    ghost = sorted(set(categorized) - known)
    if missing:
        problems.append(f"未归入任何分类：{', '.join(missing)}")
    if ghost:
        problems.append(f"demo.html 引用了不存在的 id：{', '.join(ghost)}")
    dup = sorted({p for p in categorized if categorized.count(p) > 1})
    if dup:
        problems.append(f"重复归类：{', '.join(dup)}")
    no_desc = sorted(p for p in known if p not in descriptions)
    if no_desc:
        problems.append(f"demo.html 缺中文描述（story 名将只用 id）：{', '.join(no_desc)}")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="只比对，不写文件")
    args = parser.parse_args()

    ids, categories, descriptions = parse_source()
    for problem in drift_report(ids, categories, descriptions):
        print(f"[drift] {problem}", file=sys.stderr)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stale: list[str] = []
    expected: dict[Path, str] = {}
    for index, (category, members) in enumerate(categories.items(), start=1):
        present = [p for p in members if p in set(ids)]
        if not present:
            continue
        path = OUT_DIR / f"{index:02d}-{CATEGORY_SLUG[category]}.stories.ts"
        content = render(category, present, descriptions)
        expected[path] = content
        if args.check:
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                stale.append(path.name)
        else:
            path.write_text(content, encoding="utf-8", newline="\n")
            print(f"wrote {path.relative_to(ROOT).as_posix()} ({len(present)} stories)")

    if not args.check:
        for path in OUT_DIR.glob("*.stories.ts"):
            if path not in expected:
                print(f"[warn] 多余产物未清理：{path.name}", file=sys.stderr)
        return 0

    if stale:
        print(f"[check] 过期文件：{', '.join(stale)}（请重跑 gen-gallery.py）", file=sys.stderr)
        return 1
    print(f"[check] {len(expected)} 个画廊文件与源一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
