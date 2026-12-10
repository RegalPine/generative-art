#!/usr/bin/env bash
# G-1 —— 本地等价执行 .github/workflows/ci.yml 的 `quality` job（唯一阻塞门禁）。
#
# 为什么需要这个脚本：本仓库推送远端需 PAT/SSH（GAP-022 blocked），CI 从未在
# GitHub 上真跑过，因此「CI 是否可用」只能靠本地按 job 定义逐步复现来证明。
# 步骤顺序与 ci.yml 的 steps 一一对应，任何一步的 exit code 都被记录而不中断，
# 这样才能一次看完全部失败点（GitHub Actions 默认首败即停，会掩盖后续问题）。
#
# 用法：bash docs/baseline/2026-12-09/evidence/G-1/derived/run-quality-steps.sh
# 退出码：0 = 全部步骤 exit 0；否则 = 失败步骤数
set -u

# 用 git 定位仓库根，避免手写 `../` 层数出错（本脚本位于 evidence/G-1/derived，深度 6 层）。
REPO=$(git rev-parse --show-toplevel 2>/dev/null)
[ -n "$REPO" ] || {
  echo "✗ 不在 git 仓库内，无法定位仓库根" >&2
  exit 2
}
cd "$REPO" || exit 2

TOOLS=docs/baseline/2026-12-09/evidence/tools
OUT=${1:-/dev/stdout}

fails=0
checks=0
step() {
  local name=$1
  shift
  checks=$((checks + 1))
  "$@" >"/tmp/g1-step.out" 2>&1
  local rc=$?
  printf '%-42s exit=%s\n' "$name" "$rc" >>"$OUT"
  tail -2 /tmp/g1-step.out | sed 's/^/      | /' >>"$OUT"
  [ "$rc" -ne 0 ] && fails=$((fails + 1))
  return 0
}

step "install (npm ci)" npm ci
step "typecheck" npm run typecheck
step "lint" npm run lint
step "format:check" npm run format:check
step "test" npm run test
step "build" npm run build
step "verify exports vs artifacts" node "$TOOLS/check-exports-artifacts.mjs"
step "check-tracker" node "$TOOLS/check-tracker.mjs"
step "tally-gaps" node "$TOOLS/tally-gaps.mjs"
step "tally-debt" node "$TOOLS/tally-debt.mjs"
step "tally-risks" node "$TOOLS/tally-risks.mjs"
step "tally-capability" node "$TOOLS/tally-capability.mjs"
step "tally-adrs" node "$TOOLS/tally-adrs.mjs"
step "check-forbidden" node docs/baseline/2026-12-09/evidence/E-6/check-forbidden.mjs
# G-2 新增（自此 checks 由 21 变 22；早于本行的 raw/quality-steps-run{1,2,3}*.txt
# 是旧版脚本的历史快照，不复现此步，属正常而非证据缺失）。
step "check-record-consistency" python3 docs/baseline/2026-12-09/evidence/G-2/derived/check-record-consistency.py
step "scan-dependencies" node "$TOOLS/scan-dependencies.mjs"
step "scan-public-api" node "$TOOLS/scan-public-api.mjs"
step "scan-spec-index" node "$TOOLS/scan-spec-index.mjs"
step "gen-spec-index" python3 docs/baseline/2026-12-09/evidence/F-2/gen-spec-index.py
step "prettier docs/specs/INDEX.md" npx prettier --write docs/specs/INDEX.md
step "gen-backlog" python3 docs/baseline/2026-12-09/evidence/E-6/gen-backlog.py

git diff --exit-code docs/baseline docs/registers docs/specs >"/tmp/g1-step.out" 2>&1
rc=$?
checks=$((checks + 1))
printf '%-42s exit=%s\n' "derived evidence must be up to date" "$rc" >>"$OUT"
[ "$rc" -ne 0 ] && {
  fails=$((fails + 1))
  git diff --stat docs/baseline docs/registers docs/specs | sed 's/^/      | /' >>"$OUT"
}

printf '%s\n' "-------------------------------------------" >>"$OUT"
printf '%s\n' "checks=$checks failures=$fails" >>"$OUT"
exit "$fails"
