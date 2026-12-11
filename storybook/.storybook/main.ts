import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/html-vite'

/**
 * Storybook 配置（预设画廊 + API 工作台）。
 *
 * 为什么整个 workbench 是仓库根的**独立子包**而不是 root devDependencies：
 * `src/extension/m6.conformance.test.ts:319` 把 root devDependencies 冻结为 9 项
 * （M6 裁定 1「零新依赖」，见 `docs/testing/TEST_ARCHITECTURE.md` §2），
 * 往 root manifest 加 storybook 会直接把阻塞门禁 `npm run test` 跑红。
 * 处置与 `tests/` 子包同构：自带 node_modules + lockfile，root 三件套
 * （package.json / package-lock.json / tsconfig.json）一字不改。
 *
 * 由此产生的两个必要配置，见下方 `alias` 与 `server.fs.allow`：
 * stories 跨过子包边界直取 **`src/` 源码**（而非 `dist/`），改引擎代码即时生效，
 * 不需要先 `npm run build`；代价是 vite 默认只允许服务 project root 内的文件，
 * 必须显式放行仓库根，否则 `../../src/**` 的请求会被 fs 守卫拒绝。
 */

const here = path.dirname(fileURLToPath(import.meta.url))
/** 仓库根 = storybook/.storybook/../.. */
const repoRoot = path.resolve(here, '..', '..')

const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.ts'],
  // SB 11 把 docs 拆成了独立 addon：不列在这里，meta 的 `tags: ['autodocs']` 会被
  // 愉快地忽略——侧边栏没有 Docs 页、`<title>--docs` 直接抛 NoStoryMatchError。
  // （实测过：未装 addon 时 index.json 只有 73 条 story，零条 docs）
  addons: ['@storybook/addon-docs'],
  framework: {
    name: '@storybook/html-vite',
    // 该渲染器没有需要透传给 builder 的选项；保持空对象以便 diff 时一眼看出「未配置」。
    options: {},
  },
  core: {
    // 遥测会向 registry 发请求；本仓库 CI 明确禁止隐式网络副作用（见 ci.yml 头注）。
    disableTelemetry: true,
  },
  // SB11 的 StorybookConfig 没有 `types` 字段（`npx tsc -p .` 报 TS2353）。
  // SB7/8 的 `types: { storyNameFromExport }` 已移除：`node_modules/storybook/dist/chunk-*.d.ts`
  // 里 storyNameFromExport 只剩 CSF 工具函数的导出，配置面 `StorybookConfigRaw` 的合法键
  // 为 addons/core/docs/features/staticDirs/storySorts/tags/typescript/…，不含 types。
  // 侧边栏标题因此一律走 meta 的 `name`（各 stories 已显式给出中文名）。
  async viteFinal(existing) {
    return {
      ...existing,
      resolve: {
        ...existing.resolve,
        alias: {
          ...existing.resolve?.alias,
          // 与 root tsconfig.json 的 `paths: { "@/*": ["./src/*"] }` 同义，
          // 让 stories 里的 import 路径与引擎源码里的写法保持一致。
          '@engine': path.join(repoRoot, 'src'),
        },
      },
      server: {
        ...existing.server,
        fs: {
          ...existing.server?.fs,
          allow: [...(existing.server?.fs?.allow ?? []), repoRoot],
        },
      },
    }
  },
}

export default config
