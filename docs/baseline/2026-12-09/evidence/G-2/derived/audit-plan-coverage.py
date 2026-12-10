#!/usr/bin/env python3
"""M0 计划 39 步的完成度审计 —— 只读，不写仓库。

为什么需要它：G-2 的 Gate 记录声称「39 个步骤全部交付」，这句话本身必须由脚本
证明，而不是由执行方的记忆支撑（GAP-056 / wp-tracker.md §6 规则 5）。

审计口径（三条独立断言，任一不满足即 FAIL）：
  V1 计划里 `### [A-G]-N` 小节恰为 39 个，且编号在七个阶段内连续无重号；
  V2 每个步骤 ID 都出现在 wp-tracker.md 中（否则该步骤无主，等价于漏做）；
  V3 每个步骤正文里反引号引用的**仓库交付物路径**在磁盘上真实存在。

V3 的归一化规则（不是放宽，是消除计划文本自身的书写差异，每条都在代码里有对应分支）：
  - `path:12-30` 形式的行号锚点剥掉（那是引用位置，不是文件）；
  - `<date>` 占位替换为实际基线目录（计划 8 处用 `docs/baseline/<date>/`）；
  - 裸文件名 `perf-*.json|md` 补上基线目录前缀（计划 D-3/G-2 有时省略目录，实测落
    `docs/baseline/2026-12-09/perf-…`）；
  - 无扩展名的裸名（如 `CHANGELOG`）补 `.md` 再试；
  - 含 `*?[` 的引用按 glob 匹配（如 D-6 的 `src/**/index.ts`）。
例外清单 EXCEPTIONS 与非路径实体清单 NON_PATH 逐条写明理由 —— 禁止用「跳过」掩盖未核对。

**本审计的边界（必须知道它证明不了什么）**：V3 只验**路径存在性**，不验内容语义。
例如 `CHANGELOG.md` 存在即通过，但「M0 条目是否已写入」属 B-3 提交2 的遗留决策
（GAP-018），由决策记录 §13 第 18 项与人工评审判定，不由本脚本判定。把「文件在」
当成「步骤做完了」正是 GAQ-12-03 §6.6 明令禁止的口径。

用法：python3 audit-plan-coverage.py [计划文件路径] [tracker 路径]
      （两个参数都可省；第二个参数是为 `negative-control-audit.py` 的注入用例留的，
      正式审计一律用默认值。禁止把它当「忽略 tracker」的后门。）
退出码：0 = 全部通过；1 = 有未映射步骤或缺失交付物；2 = 计划文件不可读/口径错误。
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
TRACKER = REPO / 'docs/governance/wp-tracker.md'
BASELINE_DIR = '2026-12-09'
DEFAULT_PLAN = Path(
    '/Users/wangqingsong/Library/Application Support/Qoder/SharedClientCache/cache/plans'
    '/M0_基线与治理落地_ddc79c38.md'
)
STAGE_ORDER = list('ABCDEFG')

WILDCARDS = '*?['


def is_glob(path: str) -> bool:
    return any(ch in path for ch in WILDCARDS)


# 看起来像路径、但计划里其实是在说**别的实体**。不登记就会把 CI job 名当成缺失文件。
NON_PATH = {
    'perf-baseline': '是 `ci.yml` 的 job 名 / 产物归档名（计划 :261「产出 `perf-baseline` '
    'artifact 归档」、:412「`perf-baseline` job：observe-only」）；'
    'job 存在性由 `raw/g2-evidence-*.txt` 的 ci.yml 结构段实测（该 job steps=5）',
}

# 计划正文引用、但 M0 有意**不产出**的路径。每条都给理由与出处，供人工复核。
# ⚠ 例外必须是「永久不产出」而非「暂时未产出」：`LICENSE` 曾在此列出（B-3 提交2 之前），
# 该落地件于 PR-19a 交付后已移除 —— 下方 stale 检查会把「例外对应路径已存在」判为 FAIL，
# 防止例外清单腐化成永久豁免（同 §5.18 的「声明有判定、实际无判定」失效类）。
EXCEPTIONS = {
    # B-4 是重命名，源路径按定义必须消失。
    'src/visual-regression.test.ts': 'B-4 重命名的**旧**路径，存在即为回归',
    # A-0 的计划路径未带 <date> 前缀，与计划自身其余 8 处约定冲突 → tracker §5.21。
    'docs/baseline/npm-publish-status.md': '计划 :68/:478 的口径与自身 <date> 约定不一致，'
    '实际交付 `docs/baseline/2026-12-09/00-npm-publish-status.md`（见 §5.21）',
}


def parse_steps(text: str) -> list[tuple[int, str]]:
    """返回**未去重**的 (行号, 步骤 ID) 列表 —— 必须保留重号, 否则 V1 的「无重号」
    断言会因 dict 天然去重而恒真（该缺陷由 negative-control-audit.py 的 D-6→D-5 用例暴露）。
    """
    return [
        (i, m.group(1))
        for i, line in enumerate(text.split('\n'))
        if (m := re.match(r'^### ([A-G]-\d+)', line))
    ]


def sections(text: str, heads: list[tuple[int, str]]) -> dict[str, str]:
    lines = text.split('\n')
    return {
        sid: '\n'.join(lines[i : (heads[k + 1][0] if k + 1 < len(heads) else len(lines))])
        for k, (i, sid) in enumerate(heads)
    }


def check_v1(heads: list[tuple[int, str]]) -> list[str]:
    ids = [sid for _, sid in heads]
    bad = []
    if len(ids) != 39:
        bad.append(f'✗ V1 计划步骤小节数 = {len(ids)}，期望 39（按小节计，重号不合并）')
    dup = sorted({s for s in ids if ids.count(s) > 1})
    if dup:
        bad.append(f'✗ V1 步骤 ID 重号：{dup}')
    by_stage: dict[str, list[int]] = {}
    for sid in ids:
        stage, num = sid.split('-')
        by_stage.setdefault(stage, []).append(int(num))
    for stage in sorted(by_stage):
        nums = sorted(by_stage[stage])
        if stage == 'A' and nums[0] != 0:
            bad.append(f'✗ V1 {stage} 阶段未从 0 起：{nums}')
        if nums != list(range(nums[0], nums[0] + len(nums))):
            bad.append(f'✗ V1 {stage} 阶段编号不连续/有重号：{nums}')
    if list(by_stage) != STAGE_ORDER:
        bad.append(f'✗ V1 阶段集合 = {list(by_stage)}，期望 {STAGE_ORDER}')
    return bad


def deliverables(body: str) -> set[str]:
    out = set()
    for tok in re.findall(r'`([^`]+)`', body):
        t = tok.strip()
        t = re.sub(r':\d+(?:-\d+)?$', '', t)
        t = t.replace('<date>', BASELINE_DIR)
        if ' ' in t or '<' in t or '=' in t:
            continue
        if not re.match(r'^(src|docs|examples|\.github)/|^(README|package|tsconfig|vitest|\.nvmrc|'
                        r'\.eslintrc|\.prettierrc|CHANGELOG|LICENSE|perf-)', t):
            continue
        out.add(t)
    return out


def resolve(path: str) -> list[Path]:
    """该引用口径下所有可接受的候选落位（任一存在即视为已交付）。"""
    if is_glob(path):
        return [REPO / path]
    cands = [REPO / path]
    if '/' not in path and path.startswith('perf-'):
        cands.append(REPO / 'docs/baseline' / BASELINE_DIR / path)
    if '.' not in path:  # 计划里偶有裸名, 如 `CHANGELOG` 指 CHANGELOG.md
        cands.append(REPO / f'{path}.md')
    return cands


def present(path: str) -> bool:
    if is_glob(path):
        return bool(list(REPO.glob(path)))
    return any(p.exists() for p in resolve(path))


def check_v3(steps: dict[str, str]) -> tuple[list[str], int, int, int]:
    bad, checked, excepted, nonpath = [], 0, 0, 0
    for sid, body in steps.items():
        for path in sorted(deliverables(body)):
            if path in NON_PATH:
                nonpath += 1
                continue
            if path in EXCEPTIONS:
                excepted += 1
                continue
            checked += 1
            if not present(path):
                where = ' 或 '.join(str(p.relative_to(REPO)) for p in resolve(path))
                bad.append(f'✗ V3 {sid} 引用的交付物不存在：{where}')
    return bad, checked, excepted, nonpath


def main() -> int:
    plan = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PLAN
    # argv[2] 只服务注入用例；它能让 V2 变严（抹 token）也能被伪造变松，
    # 故正式审计一律不传 —— 传了会在输出里显式登记，不给静默空间。
    tracker_path = Path(sys.argv[2]) if len(sys.argv) > 2 else TRACKER
    if not plan.is_file():
        print(f'FATAL: 计划文件不可读 {plan}')
        print('       （该路径在本机之外，属 §5.9 登记的结构性缺口 → 本脚本不可进 CI）')
        return 2
    if not tracker_path.is_file():
        print(f'FATAL: tracker 不可读 {tracker_path}')
        return 2
    if not (REPO / 'package.json').is_file():
        print(f'FATAL: 仓库根推导错误（{REPO} 下无 package.json）')
        return 2

    heads = parse_steps(plan_src_text := plan.read_text(encoding='utf-8'))
    steps = sections(plan_src_text, heads)
    tracker = tracker_path.read_text(encoding='utf-8')

    problems = check_v1(heads)
    unmapped = sorted({sid for _, sid in heads} - set(re.findall(r'[A-G]-\d+', tracker)))
    if unmapped:
        problems.append(f'✗ V2 未在 wp-tracker.md 出现的步骤：{unmapped}')
    v3, checked, excepted, nonpath = check_v3(steps)
    problems += v3
    # 例外腐化检查：路径已存在却仍挂豁免 = 理由过期（历史上 `LICENSE` 就属于「暂时未产出」）
    stale = sorted(p for p in EXCEPTIONS if present(p))
    if stale:
        problems.append(f'✗ V3 例外清单已过期（对应路径已存在，须删除该豁免）：{stale}')

    print(f'V1 步骤小节={len(steps)} 阶段={"、".join(sorted({s.split("-")[0] for s in steps}))}')
    if tracker_path != TRACKER:
        print(f'⚠ tracker 被显式覆盖为 {tracker_path}（仅注入用例允许，正式审计不得传 argv[2]）')
    uniq = {sid for _, sid in heads}
    print(f'V2 步骤去重数={len(uniq)} tracker 覆盖={len(uniq) - len(unmapped)}/{len(uniq)}（无主步骤={unmapped or "无"}）')
    print(f'V3 交付物路径校验={checked} 条通过｜例外={excepted} 条｜非路径实体={nonpath} 条')
    for path, reason in EXCEPTIONS.items():
        print(f'    · 例外 {path} → {reason}｜当前是否存在={"是（异常，应删豁免）" if present(path) else "否"}')
    for path, reason in NON_PATH.items():
        print(f'    · 非路径 {path} → {reason}')
    if problems:
        print('\n' + '\n'.join(problems))
        print(f'\nRESULT: FAIL（{len(problems)} 处）')
        return 1
    print('\nRESULT: PASS —— 39 步全部映射，引用交付物全部存在（例外均附理由）')
    return 0


if __name__ == '__main__':
    sys.exit(main())
