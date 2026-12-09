# T0-00 / A-0：npm 发布状态核实

- **执行时间**：2026-12-09
- **执行者**：M0 实施（Iteration 0）
- **证据等级**：E3（工具输出实测）
- **关联 WP**：M0-03（公共 API 与导出盘点）、M0-04（构建与发布基线修复）
- **关联 ADR**：ADR-IMP-015（Preset 产品范围）、ADR-IMP-024（M0 代码改动边界）

## 1. 执行命令

```bash
npm view @regalpine/generative-art versions --json
npm view @regalpine/generative-art dist-tags
```

## 2. 原始输出

```
npm error code E404
npm error 404 Not Found - GET https://registry.npmjs.org/@regalpine%2fgenerative-art - Not found
npm error 404
npm error 404  The requested resource '@regalpine/generative-art@*' could not be found or you do not have permission to access it.
{
  "error": {
    "code": "E404",
    "summary": "Not Found - GET https://registry.npmjs.org/@regalpine%2fgenerative-art - Not found",
    "detail": "The requested resource '@regalpine/generative-art@*' could not be found or you do not have permission to access it."
  }
}
```

`dist-tags` 查询同样返回 E404。

## 3. 结论

**`@regalpine/generative-art` 从未发布到 npm registry。**

## 4. 对 M0/M1 决策的影响

| 项 | 结论 | 影响 |
|---|---|---|
| `package.json:3` `version: "0.0.0"` | **真实** | 与 registry 状态一致 |
| `CHANGELOG.md:9` `[2.0.0] — 2026-10-07` 及 Sprint 18–21 记录 | **虚假声明** | 需在 M0-10 降级标注为「历史声明（未发布，能力未验证）」 |
| 公开导出符号（`src/index.ts`）是否存在真实消费者 | **npm 路径无消费者** | 导出面收窄的破坏性风险大幅下降 |
| GAQ-10-05 §14.3 弃用窗口（核心 API ≥2 MINOR / 普通 API ≥1 MINOR） | **不适用 npm 消费者** | M1 可在必要时直接收窄导出面，无需走完整弃用流程 |
| GAQ-13-09 §4.2 破坏性变更清单 | **仍需遵守** | 仓库为公开 GitHub（`RegalPine/generative-art`），git-based 消费者理论上存在；破坏性变更仍需 Change Record |

## 5. 风险与边界

- **不构成"可以随意破坏"的许可**：仓库为公开 GitHub 仓库，存在 git URL 安装路径（`npm i github:RegalPine/generative-art`）。M1 收窄导出面时仍需：
  1. 产出 Change Record（GAQ-13-09 §12.2 变更等级判定）；
  2. 在 `CHANGELOG.md` 显著标注;
  3. 保留 `README.md` 迁移说明。
- **不得据此降低 M0 的基线要求**：A-3～A-6 基线取证仍为硬门禁（R-01）。

## 6. 后续动作

1. M0-04（T0-08）：`version` 与 `CHANGELOG` 统一 —— 建议 `0.1.0`，并把 `[2.0.0]` / `[1.0.0]` 标注为「历史声明（未发布，能力未验证）」。**需用户确认后执行。**
2. M0-03（T0-11）：导出面快照测试（C-1）仍需建立 —— 锁定当前导出面作为 M1 变更的对照基准。
3. E-4（GAP Register）：登记 `GAP-038` —— `CHANGELOG` 版本声明与 registry 实际状态不一致。
