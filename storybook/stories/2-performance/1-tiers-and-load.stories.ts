import type { Meta, StoryObj } from '@storybook/html'
import {
  clampTier,
  detectDevice,
  detectInitialTier,
  getTierConfig,
  prefersReducedMotion,
  TIER_LABELS,
} from '@engine/index'
import type { PerformanceTier } from '@engine/index'
import { ART_ARG_TYPES, ART_ARGS, mountGrid } from '../_art'
import type { ArtArgs } from '../_art'

type LoadArgs = ArtArgs & { cells: number }

/**
 * 性能档位与多实例压力。
 *
 * 页面里出现的任何数字都**不是基线**：本仓库的墙钟结论只认
 * `docs/baseline/2026-12-09/perf-baseline.json` 的口径，CI 里 perf 两条 job 也是
 * `continue-on-error`（见 `.github/workflows/ci.yml` :127-167）。这里给的是
 * 「在当前这台机器、这个浏览器里，档位实际把哪些上限生效」的读数。
 */

const TIERS: readonly PerformanceTier[] = [0, 1, 2, 3]

const meta: Meta<LoadArgs> = {
  title: '性能与判定/档位与压力',
  argTypes: {
    ...ART_ARG_TYPES,
    cells: {
      name: '同屏实例数',
      description: '每个格子都是一个独立引擎实例；滚出视口的格子会被 IntersectionObserver 暂停。',
      table: { category: '压力', defaultValue: { summary: '9' } },
      control: 'select',
      options: [4, 9, 16],
    },
  },
  args: { ...ART_ARGS, cells: 9 },
  tags: ['autodocs'],
}
export default meta
type Story = StoryObj<LoadArgs>

/** 四档上限一览 + 本机探测结果 */
export const TierSheet: Story = {
  name: '档位上限一览',
  render: () => {
    const root = document.createElement('div')
    root.className = 'ga-doc'

    const intro = document.createElement('p')
    const current = detectInitialTier()
    intro.textContent = `本机 detectInitialTier() = Tier ${String(current)}（${
      TIER_LABELS[current] ?? '?'
    }），clampTier(9) = ${String(clampTier(9))}，prefersReducedMotion() = ${String(
      prefersReducedMotion(),
    )}`
    root.append(intro)

    const table = document.createElement('table')
    table.style.cssText = 'border-collapse:collapse;font-size:12px;width:100%'
    const head = [
      'tier',
      'label',
      'maxDpr',
      'geometry',
      'octaves',
      'motion',
      'material',
      'fps',
      'blur',
      'glow',
      'instancing',
      'segments',
    ]
    const headerRow = document.createElement('tr')
    for (const h of head) {
      const th = document.createElement('th')
      th.textContent = h
      th.style.cssText =
        'padding:6px 8px;border-bottom:1px solid #2a2a32;text-align:left;color:#7d7d86;font-weight:600'
      headerRow.append(th)
    }
    table.append(headerRow)
    for (const tier of TIERS) {
      const cfg = getTierConfig(tier)
      const tr = document.createElement('tr')
      const cells = [
        String(cfg.tier),
        cfg.label,
        String(cfg.maxDpr),
        String(cfg.maxGeometryCount),
        String(cfg.maxFieldOctaves),
        String(cfg.maxMotionLayers),
        String(cfg.maxMaterialLayers),
        String(cfg.targetFps),
        String(cfg.enableBlur),
        String(cfg.enableGlow),
        String(cfg.enableInstancing),
        String(cfg.geometrySegments),
      ]
      for (const value of cells) {
        const td = document.createElement('td')
        td.textContent = value
        td.style.cssText = 'padding:6px 8px;border-bottom:1px solid #1a1a20'
        tr.append(td)
      }
      table.append(tr)
    }
    root.append(table)

    const device = document.createElement('pre')
    device.textContent = JSON.stringify(detectDevice(), null, 2)
    root.append(device)
    return root
  },
}

/** 同屏 N 个实例：肉眼判断掉帧与布局塌陷，不产出任何数字结论 */
export const MultiInstance: Story = {
  name: '同屏多实例',
  render: (args) => {
    const presets = ['flow', 'aurora', 'ribbon', 'orbital', 'mesh', 'organic', 'atmosphere', 'wave']
    const cells = Array.from({ length: args.cells }, (_, i) => ({
      preset: presets[i % presets.length] as string,
      title: `${String(i + 1)} · ${presets[i % presets.length] ?? '?'}`,
    }))
    return mountGrid(args, cells)
  },
}
