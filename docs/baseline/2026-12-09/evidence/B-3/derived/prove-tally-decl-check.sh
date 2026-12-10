#!/usr/bin/env bash
# B-3 提交2：证明 tally-gaps.mjs 新增的「校验项 7 = §1 手写分布反向核对」真的会 FAIL。
#
# 为什么要双向证明：首版 tally-gaps.mjs 的注释头写着「校验 §1/§3 的手写统计数字」，
# 但代码里只输出分布、不比对 —— 于是 architecture-gaps.md §1 的分布从 54 条时代起
# 与 §2 实际条目脱节，门禁始终 exit=0（wp-tracker.md §5.22 第 1 项）。
# 只在「已修正的当前文件」上跑一次 PASS 什么也证明不了，必须同时在**历史树**上跑一次
# 并证明它 FAIL，才算给这条判定提供了存在性证据。
#
# 历史树用 `git worktree` 而非临时副本：脚本按 `__file__` 上溯 5 级推导 REPO，
# 副本换目录会让 docs/registers 落空（同 negative-control-audit.py 的教训）。
set -uo pipefail

REPO=$(git rev-parse --show-toplevel)
HEAD_SHA=$(git rev-parse --short HEAD)
WT=/tmp/gaphead-wt
TALLY="docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs"

echo "# 命令：bash docs/baseline/2026-12-09/evidence/B-3/derived/prove-tally-decl-check.sh"
echo "# 锚点 HEAD：${HEAD_SHA}｜采集时间：$(date +%Y-%m-%dT%H:%M:%S%z)"
echo "# A 侧 = 当前工作区（登记册已刷新，期望 exit=0）"
echo "# B 侧 = HEAD 的 worktree（登记册为修订前内容，期望 exit=1）"
echo
echo "=== A. 当前工作区 ==="
( cd "$REPO" && node "$TALLY" )
rcA=$?
echo "exit=$rcA"
echo
echo "=== B. HEAD 树（同一份新脚本、旧的 architecture-gaps.md）==="
git worktree add -q --detach "$WT" HEAD 2>/dev/null || true
cp "$REPO/$TALLY" "$WT/$TALLY"
( cd "$WT" && node "$TALLY" )
rcB=$?
echo "exit=$rcB"
git worktree remove --force "$WT" 2>/dev/null || rm -rf "$WT"
echo
echo "worktree 已清理：$([ -d "$WT" ] && echo '残留' || echo '否')"
echo "期望 A=0 且 B≠0 → 实际 A=${rcA} B=${rcB}"
if [ "$rcA" -eq 0 ] && [ "$rcB" -ne 0 ]; then
  echo "RESULT PASS（判定确实会 FAIL，PASS 侧亦成立）"
  exit 0
fi
echo "RESULT FAIL（判定未生效或 PASS 侧被破坏）"
exit 1
