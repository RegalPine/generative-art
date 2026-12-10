# M8-05 · 依赖安全、许可证与 SBOM（证据登记）

## 核心事实：运行时零第三方依赖

`package.json` 的 `dependencies` / `peerDependencies` / `optionalDependencies` **全部 `undefined`**
（见 `raw/deps-summary.txt`；此状态受 `m6.conformance.test.ts:309-314` 断言锁定，是零依赖裁定的护栏）。
`npm ls --prod` 输出 `└── (empty)`（`raw/npm-ls-prod.txt`）。

⇒ **发布产物（dist 14 文件）不含任何第三方运行时代码**，SBOM 供应链面 = 仅自研代码，
许可证风险 = 本包自身 **MIT**（`license: MIT`）。

## 证据

| 项 | 命令 | 结果 | 原始文件 |
| --- | --- | --- | --- |
| 生产侧漏洞 | `npm audit --omit=dev --json` | **0 vulnerabilities**（total=0；prod 组件=1 即本包自身） | `raw/npm-audit-prod.json` |
| 运行时依赖树 | `npm ls --prod --all` | `(empty)` | `raw/npm-ls-prod.txt` |
| SBOM（CycloneDX 1.5，仅 prod） | `npm sbom --sbom-format cyclonedx --omit=dev` | **components = 0** | `raw/sbom-prod.cdx.json` |
| 许可证 | `package.json#license` | `MIT` | `raw/deps-summary.txt` |
| 构建期依赖（不随包发布） | `package.json#devDependencies` | 9 项（tsup/typescript/vitest/eslint/prettier/@webgpu/types/…） | `raw/dev-dependencies.txt` |

## 限制与诚实声明

- **完整 dev 审计（含 325 个构建期依赖）未跑通**：本环境 `npm registry` 为镜像
  `https://registry.npmmirror.com`（`raw/npm-registry.txt`），其 `/-/npm/v1/security/*`
  端点返回 `404 NOT_IMPLEMENTED`，`npm audit`（全量）报端点错误（`raw/npm-audit-full.txt`）。
  这是**镜像环境限制，非漏洞结论**；dev 依赖只在构建机使用、**不进入发布产物**，故对终端用户的
  供应链风险为 0。真实审计需在官方 registry 环境执行 → 归入**只有用户能推进**（CI 环境 / registry 选择）。
- **不新增校验器 / lockfile 政策工具**：本轮只落证据目录 + 复用既有 `deps` 事实，遵守「禁止治理自我繁殖」。
- SBOM 组件为 0 是**运行时**口径；构建期 SBOM（`npm sbom` 含 dev）可后续在 CI 生成，非本批强制项。

## 门禁影响

若 B7 追加 CI `npm audit` job，**必须 `continue-on-error: true`（非阻塞）** —— 审计端点属外部拉取，
镜像/网络抖动易红，不得染阻塞门禁。
