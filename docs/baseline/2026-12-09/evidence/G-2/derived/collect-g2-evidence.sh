#!/usr/bin/env bash
# G-2 决策记录取证采集器
# 用途: 把 docs/gates/G0-decision-record.md 里每一条数字判定重跑一遍, 输出落 raw/
# 用法: bash docs/baseline/2026-12-09/evidence/G-2/derived/collect-g2-evidence.sh
# 依赖: 无 (内部已 cd 到仓库根, 任意 cwd 可执行)
set -uo pipefail

# 仓库根由脚本位置推导 (本脚本位于 docs/baseline/<date>/evidence/G-2/derived/, 距根 6 级),
# 不依赖调用方 cwd; 用 package.json 存在性断言防止层数写错
DERIVED_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DERIVED_DIR/../../../../../.." && pwd)"
[ -f "$REPO/package.json" ] || {
  printf 'FATAL: 仓库根推导错误 (%s 下无 package.json)\n' "$REPO" >&2
  exit 1
}
TOOLS=docs/baseline/2026-12-09/evidence/tools
RAW="$REPO/docs/baseline/2026-12-09/evidence/G-2/raw"
NODE=$(command -v node)
OUT="$RAW/g2-evidence-$(cd "$REPO" && git rev-parse --short HEAD).txt"
cd "$REPO" || exit 1

{
  printf 'G-2 决策记录取证 (由 collect-g2-evidence.sh 生成, 勿手工编辑)\n'
  printf 'HEAD=%s  branch=%s  ahead=%s\n' \
    "$(git rev-parse --short HEAD)" "$(git branch --show-current)" \
    "$(git rev-list --count 5b35032..HEAD)"
  printf 'node=%s  npm=%s\n' "$(node -v)" "$(npm -v)"
  printf '工作区未提交项:\n'
  git status --porcelain
  printf '\n### M0 逐提交清单 (决策记录 §11 的分批依据)\n'
  git log --format='%h %s' 5b35032..HEAD | cat -n
} >"$OUT"

{
  printf '\n### 版本口径 (GAP-018)\n'
  printf 'package.json version=%s\n' "$(node -p "require('./package.json').version")"
  printf 'CHANGELOG 首个版本行=%s\n' "$(grep -m1 -E '^## \[' CHANGELOG.md)"
  printf 'LICENSE 存在=%s\n' "$([ -f LICENSE ] && echo yes || echo no)"

  printf '\n### 计划步骤与 AC 计数\n'
  printf 'PLAN §6.5 的 M0-AC 条数=%s\n' \
    "$(grep -c 'M0-AC-00' docs/IMPLEMENTATION_PLAN.md)"
  printf '决策记录表中 AC 行数=%s\n' \
    "$(grep -c '^| M0-AC-' docs/gates/G0-decision-record.md)"
  printf '决策记录状态分布:\n'
  grep '^| M0-AC-' docs/gates/G0-decision-record.md |
    grep -o '\*\*Passed with Conditions\*\*\|\*\*Passed\*\*\|\*\*Blocked\*\*\|\*\*Failed\*\*\|\*\*Waived\*\*' |
    sort | uniq -c

  printf '\n### 基线文件行数与产物数\n'
  printf 'ci.yml 行数=%s\n' "$(wc -l <.github/workflows/ci.yml | tr -d ' ')"
  printf 'ci.yml 结构 (js-yaml 解析, 阻塞性依据 job 级 continue-on-error):\n'
  node -e '
    const y = require("js-yaml"), fs = require("fs")
    const d = y.load(fs.readFileSync(".github/workflows/ci.yml", "utf8"))
    for (const [j, v] of Object.entries(d.jobs)) {
      console.log(
        `  ${j}: steps=${(v.steps || []).length} ` +
          `blocking=${v["continue-on-error"] !== true}`
      )
    }
  '
  printf 'prettier printWidth=%s\n' "$(node -p "require('fs').readFileSync('.prettierrc','utf8')" | grep -o 'printWidth.*' )"
  printf 'dist 产物数=%s\n' "$(find dist -type f 2>/dev/null | wc -l | tr -d ' ')"
  printf 'perf-baseline scenarios=%s\n' \
    "$(node -p "JSON.parse(require('fs').readFileSync('docs/baseline/2026-12-09/perf-baseline.json','utf8')).scenarios.length")"
  printf 'package.json exports 条目=%s\n' \
    "$(node -p "Object.keys(require('./package.json').exports).length")"
} >>"$OUT"

{
  printf '\n### src/ 变更归因 (决策记录 §7)\n'
  printf '触碰 src 的提交数=%s\n' "$(git log --format='%%h' 5b35032..HEAD -- src | wc -l | tr -d ' ')"
  printf 'src 变更文件数=%s\n' "$(git diff --name-only 5b35032..HEAD -- src | wc -l | tr -d ' ')"
  printf '其中测试/benchmarks=%s\n' \
    "$(git diff --name-only 5b35032..HEAD -- src | grep -c 'test\|benchmarks')"
  printf '逐提交:\n'
  git log --format='  %h %s' 5b35032..HEAD -- src
  printf 'E-4 (e3013d6) 对 src 的 diff —— 应全部为注释行:\n'
  git show e3013d6 -- src/core/types.ts | grep -E '^[+-] ' | grep -v '^[+-][+-]' |
    sed -n '1,6p'
} >>"$OUT"

{
  printf '\n### 治理校验器全量退出码\n'
  for s in tally-gaps tally-debt tally-risks tally-capability tally-adrs check-tracker check-exports-artifacts; do
    "$NODE" "${TOOLS}/${s}.mjs" >"${RAW}/_${s}.tmp" 2>&1
    printf '%-26s exit=%s\n' "${s}.mjs" "$?"
  done
  printf '\n--- tally-gaps 详情 ---\n'
  cat "${RAW}/_tally-gaps.tmp"
  printf '\n--- tally-risks 详情 (含等级偏离) ---\n'
  cat "${RAW}/_tally-risks.tmp"
  printf '\n--- tally-debt 详情 ---\n'
  cat "${RAW}/_tally-debt.tmp"
  printf '\n--- tally-capability 详情 ---\n'
  cat "${RAW}/_tally-capability.tmp"
  printf '\n--- tally-adrs 详情 ---\n'
  cat "${RAW}/_tally-adrs.tmp"
  printf '\n--- check-tracker 详情 ---\n'
  cat "${RAW}/_check-tracker.tmp"
  rm -f "${RAW}"/_*.tmp
} >>"$OUT"

{
  printf '\n### tally-adrs 的 cwd 无关性复验 (G-1 修复回归防护)\n'
  # 仓库根由脚本自身位置推导: /tmp 下 git rev-parse 会失败, 不能依赖 cwd
  for d in "." "$TOOLS" "/tmp"; do
    printf 'cwd=%-46s ' "$d"
    (cd "$d" && "$NODE" "$REPO/$TOOLS/tally-adrs.mjs" >"$RAW/_t.tmp" 2>&1
      printf 'exit=%s md5=%s\n' "$?" "$(md5 <"$RAW/_t.tmp")")
  done
  rm -f "$RAW/_t.tmp"
} >>"$OUT"

printf '\n### typecheck:test (单独跑, 耗时较长)\n' >>"$OUT"
(
  npm run typecheck:test >"$RAW/_tc.tmp" 2>&1
  printf 'exit=%s\n' "$?"
  printf 'error 行数=%s\n' "$(grep -c 'error TS' "$RAW/_tc.tmp" || echo 0)"
  tail -5 "$RAW/_tc.tmp"
  rm -f "$RAW/_tc.tmp"
) >>"$OUT"

{
  printf '\n### 门禁覆盖范围实测 (决策记录 §13 第 21 项的依据)\n'
  printf 'format:check = %s\n' "$(node -p "require('./package.json').scripts['format:check']")"
  printf 'lint         = %s\n' "$(node -p "require('./package.json').scripts.lint")"
  printf '.prettierignore 存在 = %s\n' "$([ -f .prettierignore ] && echo yes || echo no)"
  # 把 docs 强行纳入 prettier 会立刻变红 → 数字如下, 均为本轮一手 exit code
  for g in md json; do
    npx prettier --check "docs/**/*.${g}" >"$RAW/_p.tmp" 2>&1
    printf 'prettier --check docs/**/*.%-4s exit=%s｜不合规=%s｜tracked 总数=%s\n' \
      "${g}" "$?" "$(grep -c '^\[warn\] docs' "$RAW/_p.tmp")" \
      "$(git ls-files -- "docs" | grep -c "\.${g}\$")"
  done
  npx prettier --check "$DERIVED_DIR/check-record-consistency.py" >"$RAW/_p.tmp" 2>&1
  printf 'prettier --check *.py exit=%s (%s)\n' "$?" \
    "$(grep -m1 -o 'No parser could be inferred' "$RAW/_p.tmp" || echo ok)"
  printf '本批脚本超 printWidth(100) 的行数: '
  for f in "$DERIVED_DIR"/*.py "$DERIVED_DIR"/*.sh "$REPO/docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py"; do
    printf '%s=%s(最长 %s) ' "$(basename "$f")" \
      "$(awk 'length>100' "$f" | wc -l | tr -d ' ')" \
      "$(awk '{ if (length>m) m=length } END { print m+0 }' "$f")"
  done
  printf '\n'
  rm -f "$RAW/_p.tmp"
} >>"$OUT"

printf '\n采集完成 -> %s\n' "$OUT"
