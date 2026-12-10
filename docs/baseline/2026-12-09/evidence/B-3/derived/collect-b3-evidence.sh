#!/usr/bin/env bash
# B-3 提交2 取证采集器（LICENSE / version / CHANGELOG）
# 用途: 把「B-3 提交2 到底改对了没有」这件事的每条判定重跑一遍, 输出落 raw/
# 用法: bash docs/baseline/2026-12-09/evidence/B-3/derived/collect-b3-evidence.sh
# 依赖: 无 (内部按脚本位置推导仓库根, 任意 cwd 可执行)
#
# 为什么需要脚本而不是在报告里贴一次输出: GAP-018 / GAP-038 的解除条件本身要求
# 「npm pack --dry-run 确认 LICENSE 进入 tarball」—— 这是一条**必须可复算**的断言,
# 手工贴的输出会随后续 commit 过期且无法证明当时状态（wp-tracker.md §6 规则 5）。
set -uo pipefail

DERIVED_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DERIVED_DIR/../../../../../.." && pwd)"
[ -f "$REPO/package.json" ] || {
  printf 'FATAL: 仓库根推导错误 (%s 下无 package.json)\n' "$REPO" >&2
  exit 1
}
cd "$REPO" || exit 1
RAW="docs/baseline/2026-12-09/evidence/B-3/raw"
OUT="$RAW/b3-commit2-$(git rev-parse --short HEAD).txt"
mkdir -p "$RAW"

{
  printf 'B-3 提交2 取证 (由 collect-b3-evidence.sh 生成, 勿手工编辑)\n'
  printf 'HEAD=%s  branch=%s  自基线起提交数=%s\n' \
    "$(git rev-parse --short HEAD)" "$(git branch --show-current)" \
    "$(git rev-list --count 5b35032..HEAD)"
  printf 'node=%s  npm=%s\n' "$(node -v)" "$(npm -v)"
  printf '工作区未提交项 (采集时点):\n'
  git status --porcelain

  printf '\n### 1. 包元数据三要素\n'
  printf 'version=%s\n' "$(node -p "require('./package.json').version")"
  printf 'license 字段=%s\n' "$(node -p "require('./package.json').license")"
  printf 'repository.url=%s\n' "$(node -p "require('./package.json').repository.url")"
  printf 'author=%s\n' "$(node -p "require('./package.json').author")"
  printf 'files[]=%s\n' "$(node -p "require('./package.json').files.join(',')")"
  printf 'LICENSE 文件存在=%s  行数=%s  首行=%s  版权行=%s\n' \
    "$([ -f LICENSE ] && echo yes || echo no)" \
    "$(wc -l <LICENSE | tr -d ' ')" \
    "$(sed -n '1p' LICENSE)" \
    "$(grep -m1 -i '^copyright' LICENSE)"
  printf 'MIT 关键条款命中数 (授权段 / 保留声明段 / 免责段, 期望各 1):\n'
  printf '  grant=%s  condition=%s  as_is=%s\n' \
    "$(grep -c 'Permission is hereby granted, free of charge' LICENSE)" \
    "$(grep -c 'The above copyright notice and this permission notice' LICENSE)" \
    "$(grep -c 'THE SOFTWARE IS PROVIDED "AS IS"' LICENSE)"

  printf '\n### 2. npm pack --dry-run (GAP-018 解除条件的直接证据)\n'
  npm pack --dry-run 2>&1

  printf '\n### 3. CHANGELOG 版本节与降级标注\n'
  grep -n '^## \[' CHANGELOG.md
  printf '标注「历史声明（未发布，能力未验证）」的节数=%s\n' \
    "$(grep -c '历史声明（未发布，能力未验证）' CHANGELOG.md)"
  printf '「M0 基线冻结点」条目存在=%s\n' \
    "$([ "$(grep -c '^## \[0\.1\.0\]' CHANGELOG.md)" -eq 1 ] && echo yes || echo no)"

  printf '\n### 4. README 的安装与 LICENSE 段落 (GAP-057 / GAP-018 的坏链侧)\n'
  printf -- '--- README 中的安装命令 ---\n'
  grep -n 'npm install\|npm pack' README.md
  printf -- '--- README 的 LICENSE 引用 ---\n'
  grep -n './LICENSE\|^## License' README.md
  printf 'LICENSE 文件存在: %s\n' "$([ -f LICENSE ] && echo 'yes → 相对链接可解析' || echo 'no → 坏链')"
  printf 'npm view 当前状态 (预期仍 E404): %s\n' \
    "$(npm view @regalpine/generative-art versions --json 2>&1 | grep -o 'E404' | head -1)"

  printf '\n### 5. 五项基线复跑 (M0 零行为变更断言)\n'
  for s in typecheck lint format:check test build typecheck:test; do
    printf -- '--- npm run %s ---\n' "$s"
    npm run "$s" >/tmp/b3-step.log 2>&1
    printf 'exit=%s\n' "$?"
    tail -6 /tmp/b3-step.log
  done

  printf '\n### 6. 产物与导出面核对\n'
  ls dist | wc -l | tr -d ' '
  node docs/baseline/2026-12-09/evidence/tools/check-exports-artifacts.mjs
  printf 'check-exports-artifacts exit=%s\n' "$?"

  printf '\n### 7. 登记册联动 (改判后必须重跑)\n'
  node docs/baseline/2026-12-09/evidence/tools/tally-gaps.mjs
  printf 'tally-gaps exit=%s\n' "$?"
  node docs/baseline/2026-12-09/evidence/tools/tally-capability.mjs
  printf 'tally-capability exit=%s\n' "$?"
  node docs/baseline/2026-12-09/evidence/tools/tally-risks.mjs
  printf 'tally-risks exit=%s\n' "$?"
  node docs/baseline/2026-12-09/evidence/tools/check-tracker.mjs
  printf 'check-tracker exit=%s\n' "$?"
  node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs
  printf 'check-forbidden exit=%s\n' "$?"
  python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py
  printf 'check-record-consistency exit=%s\n' "$?"
} >"$OUT" 2>&1

rc=$?
printf '采集完成 → %s (脚本 exit=%s)\n' "$OUT" "$rc"
exit "$rc"
