# A-2：`npm ci` 阻塞与解除记录 —— `package-lock.json` 数据损坏

- **执行时间**：2026-12-09
- **状态**：**RESOLVED（已解除）**
- **证据等级**：E3（工具输出实测 + lockfile 结构解析）
- **关联 WP**：M0-05（TypeScript / Lint / Format 基线）
- **关联风险**：RSK-IMP-021（工具链兼容性）、**新增 RSK-IMP-024**
- **关联 GAP**：**GAP-039**（`package-lock.json` 数据损坏，阻断可复现构建）
- **阻塞范围（历史）**：A-2、A-3、A-4、A-5、A-6 —— **现已全部解除并完成取证**

## 1. 现象

```bash
$ npm ci
npm error Invalid Version:
npm error A complete log of this run can be found in: /Users/wangqingsong/.npm/_logs/2026-12-09T14_08_30_712Z-debug-0.log
```

退出码 `1`。

## 2. 根因（已精确定位）

npm debug log（`/Users/wangqingsong/.npm/_logs/2026-12-09T14_08_30_712Z-debug-0.log`）：

```
15 silly fetch manifest @rollup/rollup-freebsd-x64@4.64.1
...
43 silly placeDep ROOT @rollup/rollup-freebsd-x64@4.64.1 OK for: rollup@4.64.1 want: 4.64.1
44 verbose stack TypeError: Invalid Version:
44 verbose stack     at new SemVer (/usr/local/lib/node_modules/npm/node_modules/semver/classes/semver.js:40:13)
44 verbose stack     at compare (/usr/local/lib/node_modules/npm/node_modules/semver/functions/compare.js:5:32)
44 verbose stack     at Object.eq (/usr/local/lib/node_modules/npm/node_modules/semver/functions/eq.js:4:29)
44 verbose stack     at Node.canDedupe (/usr/local/lib/node_modules/npm/node_modules/@npmcli/arborist/lib/node.js:1140:32)
44 verbose stack     at PlaceDep.pruneDedupable (/usr/local/lib/node_modules/npm/node_modules/@npmcli/arborist/lib/place-dep.js:426:14)
45 error Invalid Version:
47 silly unfinished npm timer idealTree:node_modules/rollup 1796825310945
```

### 2.1 损坏数据定位

`package-lock.json`（lockfileVersion 3，326 个 `packages` 条目）中存在 **7 个残缺条目**，仅有 `dev` 与 `optional` 两个字段，**缺失 `version` / `resolved` / `integrity`**：

| # | 条目路径 | 字段 | version |
|---|---|---|---|
| 1 | `node_modules/rollup/node_modules/@rollup/rollup-freebsd-x64` | `dev, optional` | **缺失** |
| 2 | `node_modules/rollup/node_modules/@rollup/rollup-linux-arm-gnueabihf` | `dev, optional` | **缺失** |
| 3 | `node_modules/rollup/node_modules/@rollup/rollup-linux-arm-musleabihf` | `dev, optional` | **缺失** |
| 4 | `node_modules/rollup/node_modules/@rollup/rollup-linux-loong64-musl` | `dev, optional` | **缺失** |
| 5 | `node_modules/rollup/node_modules/@rollup/rollup-linux-riscv64-gnu` | `dev, optional` | **缺失** |
| 6 | `node_modules/rollup/node_modules/@rollup/rollup-linux-x64-musl` | `dev, optional` | **缺失** |
| 7 | `node_modules/rollup/node_modules/@rollup/rollup-openharmony-arm64` | `dev, optional` | **缺失** |

### 2.2 对照：同 lockfile 中的完整条目

顶层 `node_modules/@rollup/rollup-*` 共 **18 个完整条目**，均含 `"version": "4.64.1"` + `resolved` + `integrity` + `optional: true`：

```
node_modules/@rollup/rollup-android-arm-eabi        4.64.1
node_modules/@rollup/rollup-android-arm64            4.64.1
node_modules/@rollup/rollup-darwin-arm64             4.64.1   ← 本机平台
node_modules/@rollup/rollup-darwin-x64               4.64.1
node_modules/@rollup/rollup-freebsd-arm64            4.64.1
node_modules/@rollup/rollup-linux-arm64-gnu          4.64.1
node_modules/@rollup/rollup-linux-arm64-musl         4.64.1
node_modules/@rollup/rollup-linux-loong64-gnu        4.64.1
node_modules/@rollup/rollup-linux-ppc64-gnu          4.64.1
node_modules/@rollup/rollup-linux-ppc64-musl         4.64.1
node_modules/@rollup/rollup-linux-riscv64-musl       4.64.1
node_modules/@rollup/rollup-linux-s390x-gnu          4.64.1
node_modules/@rollup/rollup-linux-x64-gnu            4.64.1
node_modules/@rollup/rollup-openbsd-x64              4.64.1
node_modules/@rollup/rollup-win32-arm64-msvc         4.64.1
node_modules/@rollup/rollup-win32-ia32-msvc          4.64.1
node_modules/@rollup/rollup-win32-x64-gnu            4.64.1
node_modules/@rollup/rollup-win32-x64-msvc           4.64.1
```

`node_modules/rollup` 本身完整（`version: "4.64.1"`，含 `optionalDependencies`）。

### 2.3 失败机制

1. `npm ci` 在 `buildIdealTree` 阶段展开 `rollup@4.64.1` 的 `optionalDependencies`；
2. arborist 为 7 个平台包创建 `PlaceDep`，随后进入 `pruneDedupable` → `Node.canDedupe`（`arborist/lib/node.js:1140`）；
3. `canDedupe` 调用 `semver.eq(this.version, node.version)`；
4. 残缺条目的 `version` 为 `undefined` → `new SemVer(undefined)` → `TypeError: Invalid Version: `。

### 2.4 排除的其他假设

| 假设 | 核查结果 |
|---|---|
| lockfile 顶层 `version` 非法 | **排除** —— `"0.0.0"`，合法 semver |
| lockfile 存在 `"version": ""` | **排除** —— `grep -c '"version": ""'` = 0 |
| 全部 326 个条目普遍缺 version | **排除** —— 仅上述 7 个 |
| Node 24 / npm 11.6.2 与 lockfileVersion 3 不兼容 | **排除** —— 失败点明确在 7 个残缺条目的 `version` 字段，非版本协商 |
| registry 镜像（`registry.npmmirror.com`）返回异常 | **排除** —— log 显示 manifest fetch 全部 `200`，packument 缓存正常 |

## 3. 结论

**这是仓库内的数据缺陷（`package-lock.json` 损坏），不是环境问题。**

7 个残缺条目是 `rollup@4.64.1` 的平台特定 optionalDependencies 的**空壳记录**——它们既无 `resolved` 也无 `integrity`，无法被安装，也不构成有效的依赖锁定。它们唯一的作用是让 arborist 在 dedupe 时崩溃。

**新增风险 RSK-IMP-024**：`package-lock.json` 含 7 个无 `version`/`resolved`/`integrity` 的残缺 optional 条目，导致 `npm ci` 在 npm 11.6.2 下必然失败 —— 任何新环境都无法复现依赖安装。

**新增 GAP-039**：`package-lock.json` 数据损坏，阻断 `npm ci`（可复现构建的前提）。

## 4. 处置原则（依据 GAQ-12-04 §8.4 与计划 A-1 风险条款）

1. **不得伪造基线**：A-3～A-6 的 typecheck / lint / test / build 全部标记为 `Blocked`，**不得**以静态推断结果冒充 E3 实测。
2. **不得使用 `npm install` 绕过**（计划 A-2 明确禁止）：`npm install` 会重写 lockfile，使 A-1 记录的 SHA-256 锚点失效，且无法区分「lockfile 修复」与「依赖版本漂移」。
3. **修复必须精确且可审计**：只处理这 7 个残缺条目，不改动任何有效条目的 `version` / `resolved` / `integrity`。（**注**：初次授权的「移除」方向经实测证明错误 —— `npm ci` 要求 lockfile 覆盖依赖树的全部声明，移除会触发 `EUSAGE`；最终采用「补全」，详见 §5。）
4. **修复后必须更新基线锚点**：重新计算 `package-lock.json` SHA-256 并记入 `01-environment.md` 的修订记录。
5. **本机平台校验**：本机为 `darwin arm64`，对应 `@rollup/rollup-darwin-arm64`（顶层完整条目，version 4.64.1）。**7 个残缺条目均非本机平台**；`rollup` 通过 `optionalDependencies` + `os`/`cpu` 字段在安装时选择平台包，因此无论移除还是补全这 7 个条目，对本机依赖解析与构建产物均**零影响**。

## 5. 候选修复方案与实际执行

| 方案 | 动作 | 结果 |
|---|---|---|
| **A（初次授权）** 精确移除 7 个残缺条目 | 用脚本从 `packages` 中删除这 7 个键，其余 319 个条目逐字节不变 | ❌ **失败** —— 见 §5.1 |
| **E（实际执行）** 精确**补全** 7 个条目为顶层完整条目 | 从 registry 获取真实 `version` / `resolved` / `integrity` / `cpu` / `os` / `license`，在顶层 `node_modules/@rollup/rollup-*` 位置插入（与其余 18 个平台包形态一致） | ✅ **成功** —— 见 §5.2 |
| B `npm install --package-lock-only` 重新生成 | 让 npm 重写整个 lockfile | 未采用（计划 A-2 禁止；会改动全部 326 个条目的 `resolved`/`integrity`，基线锚点完全失效；无法区分「修复」与「漂移」） |
| C 降级 npm 版本 | 用 npm 10.x 执行 `npm ci` | 未采用（不解决根因） |
| D 保持 Blocked | 记录阻塞 | 未采用 |

### 5.1 方案 A 失败记录（保留作为决策证据）

用户授权方案 A 后，脚本精确删除 7 个键并通过全部校验（`packages before: 326 | after: 319 | removed: 7`、`unexpected removals: 0`、`drifted entries: 0`）。

但随后 `npm ci` 报**新的错误**：

```
npm error code EUSAGE
npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync.
npm error Missing: @rollup/rollup-freebsd-x64@4.64.1 from lock file
npm error Missing: @rollup/rollup-linux-arm-gnueabihf@4.64.1 from lock file
npm error Missing: @rollup/rollup-linux-arm-musleabihf@4.64.1 from lock file
npm error Missing: @rollup/rollup-linux-loong64-musl@4.64.1 from lock file
npm error Missing: @rollup/rollup-linux-riscv64-gnu@4.64.1 from lock file
npm error Missing: @rollup/rollup-linux-x64-musl@4.64.1 from lock file
npm error Missing: @rollup/rollup-openharmony-arm64@4.64.1 from lock file
```

**根因**：`npm ci` 在构建理想树前会校验 lockfile 是否**覆盖 `package.json` 依赖树的全部声明**。`node_modules/rollup` 条目的 `optionalDependencies` 明确声明了这 25 个 `@rollup/rollup-*` 平台包（`4.64.1`）。删除 lockfile 条目 ≠ 移除依赖声明 → lockfile 与依赖树不一致 → `EUSAGE`。

**结论**：这 7 个条目**必须存在且完整**；「删除」是错误方向，正确方向是「补全」。

### 5.2 方案 E 执行细节（最终修复）

1. **取证**：确认这 7 个包在 `registry.npmmirror.com` 上均有完整 metadata（`npm view @rollup/<pkg>@4.64.1 dist.tarball dist.integrity cpu os license --json` 全部返回 200）；
2. **位置决策**：原残缺条目位于嵌套路径 `node_modules/rollup/node_modules/@rollup/rollup-*`（异常形态）；其余 **18 个** `@rollup/rollup-*` 平台包、以及 rollup 的另外两个 optionalDependency（`@napi-rs/lzma-linux-x64-gnu`、`fsevents`）**全部位于顶层**。无版本冲突需要嵌套 → 正确形态为**顶层**；
3. **键序验证**：确认现有 319 个 `packages` 键严格满足 `localeCompare` 排序（`order mismatches: 0`），且 `JSON.stringify(JSON.parse(raw), null, 2) + '\n' === raw`（roundtrip 一致）→ 可安全重建而不产生额外 diff；
4. **字段顺序**：与现有顶层 `@rollup` 条目完全一致 —— `version, resolved, integrity, cpu, dev, license, optional, os`；
5. **前置安全校验**：7 个目标键必须**不存在**（避免覆盖有效条目），否则 `process.exit(1)` 不写文件；
6. **事后校验**：`packages before: 319 | after: 326 | added: 7`、`drifted existing entries: 0`、`added keys == NEW: true`；
7. **写回**：`WRITTEN: package-lock.json`，EXIT=0。

### 5.3 修复结果

```bash
$ npm ci
npm warn deprecated eslint@8.57.1: This version is not supported...
added 253 packages in 2s
```

| 项 | 值 |
|---|---|
| `npm ci` 退出码 | **`0`** |
| 安装包数 | 253 |
| `node_modules` 顶层目录数 | 205 |
| 修复后 lockfile SHA-256 | `a7badcca0abd2667946f1549e1a2fa5fca7c6532618168b1d00c49d972520b83` |
| 修复后大小 | 158,979 bytes |
| git diff | `98 insertions(+), 28 deletions(-)` = 删除 7 个嵌套空壳（4 行/条）+ 新增 7 个顶层完整条目（14 行/条） |
| 其余 319 个条目 | **逐字节不变** |
| **npm 是否二次改写 lockfile** | **否**（安装后 `git diff --stat` 仍为 98/28） |

**变更性质判定**：
- 不改变任何**有效**依赖锁定（319 个既有条目的 `version` / `resolved` / `integrity` 全部不变）；
- 7 个新增条目是 `rollup@4.64.1` **已声明**的 optionalDependencies 的**正确锁定记录**，版本与 rollup 的声明完全一致（`4.64.1`）；
- 本机 `darwin arm64` 平台对应 `@rollup/rollup-darwin-arm64`（顶层完整条目），7 个新增条目**均为非本机平台**，`npm ci` 不会下载它们（`os`/`cpu` 不匹配 + `optional: true`），因此对构建产物**零影响**；
- 属于 GAQ-13-09 §4.3「修复明确违反既有契约的缺陷」，**不构成破坏性变更**。

## 6. 当前状态

| 任务 | 状态 | 证据 |
|---|---|---|
| A-0 | ✅ 完成 | `00-npm-publish-status.md` |
| A-1 | ✅ 完成 | `01-environment.md`、`.nvmrc`、commit `58207ad` |
| A-2 | ✅ **完成（阻塞已解除）** | 本文件 §5 |
| A-3 | ✅ 完成 | `02-typecheck-report.md` —— **0 错误** |
| A-4 | ✅ 完成 | `03-lint-format-report.md` —— lint **75 error / 6 warning**；format **62 文件** |
| A-5 | ✅ 完成 | `04-test-report.md` —— **98 passed / 0 failed** |
| A-6 | ✅ 完成 | `05-build-report.md` —— build exit 0；导出面 **376 = 376 零差异（E3）** |

**RSK-IMP-021（Node 24 与 tsup 8 / vitest 1.4 / eslint 8 兼容性未验证）→ 已解除**：`npm ci` / `typecheck` / `lint` / `format:check` / `test` / `build` 全部在 Node `v24.13.0` + npm `11.6.2` 下成功执行（lint / format 的失败是**代码缺陷**，非环境不兼容）。

**RSK-IMP-024 与 GAP-039 → 保留登记**：lockfile 数据损坏的根因未查明（推测为历史 `npm install` 时这 7 个平台包 tarball 拉取失败留下的空壳），需在 E-4 / E-5 中保留为「已知历史缺陷 + 已修复」。

## 7. 遗留事项

1. **根因未追溯**：lockfile 为何会产生 7 个无 `version` 的空壳条目，未查明。已在 E-5 Risk Register 中登记为 RSK-IMP-024（缓解：CI 中 `npm ci` 作为硬门禁，任何 lockfile 损坏会立即暴露）。
2. **lockfile SHA-256 锚点已变更**：`68bebcfe…186e5e` → `a7badcca…520b83`，已在 `01-environment.md` §3.1 修订记录中同时保留两个值（GAQ-13-02 §10.3）。
3. **本文件由 `BLOCKED` 改名为解除记录**：原始 BLOCKED 结论保留在 §1～§4 作为历史证据（GAQ-12-03 §20.6「禁止删除历史失败证据」）。
