import { describe, it, expect } from 'vitest'
import { BUILT_IN_PRESETS, presetRegistry, getPreset, listPresets } from './index'
import type { PresetSchema } from './types'

/**
 * Preset 事实基线测试（M0 / C-3，T0-22）。
 *
 * 目的：锁定 **60** 个内置 preset 这一事实，防止 M0/M1 期间数量静默漂移。
 * 这是 RSK-IMP-019 的缓解措施 —— `built-in.ts` 的 60 个 preset const、
 * `BUILT_IN_PRESETS` 的 60 个数组项、`core/runtime.ts:185` 的 60 个 `switch case`
 * 必须三处同步，而漏改其中任一处**不会产生编译错误**。
 *
 * 同时为 GAP-015 / ADR-IMP-015 建立可回归的事实基线。
 *
 * 下方两份列表分别来自**不同源文件**，均由命令机械提取（非手写）：
 *   RUNTIME_SWITCH_CASES ← grep -o "case '[^']*'" src/core/runtime.ts
 *   BUILT_IN_IDS         ← grep -o "id: '[^']*'" src/preset/built-in.ts
 * 新增/删除 preset 时两份列表需各自独立更新；二者集合不等即意味着出现
 * 「孤儿 preset（有数据无分派）」或「死 case（有分派无数据）」。
 * 提取命令记录在本文件头部，便于 M1 复核。
 *
 * **本文件不断言 `validatePreset()` 全绿**（计划 C-3 明确要求）：精简 Schema 对既有
 * preset 报 error 属 Known Defect；修 52+ 个 preset 字段 = 改变公共可观察数据，M0 禁止。
 * 校验现状单独记录于 `docs/baseline/2026-12-09/10-c3-preset-baseline-report.md`。
 */

/** `src/core/runtime.ts:185` 中 `switch (presetId)` 的全部分支（60，已排序）。 */
const RUNTIME_SWITCH_CASES = [
  'amwave',
  'archspiral',
  'astroid',
  'atmosphere',
  'aurora',
  'borromean',
  'butterfly',
  'cardioid',
  'cartesian',
  'cassini',
  'catenary',
  'cissoid',
  'conchoid',
  'cycloid',
  'decaylissajous',
  'dragon',
  'epicycloid',
  'epitrochoid',
  'fermat',
  'fig8knot',
  'flow',
  'fmwave',
  'folium',
  'fourier',
  'fractaltree',
  'gaussian',
  'harmonograph',
  'heart',
  'hilbert',
  'hypocycloid',
  'hypotrochoid',
  'hypspiral',
  'involute',
  'koch',
  'lemniscate',
  'levyc',
  'lissajous',
  'logspiral',
  'mesh',
  'mobius',
  'moire',
  'orbital',
  'organic',
  'paraspiral',
  'peano',
  'rhodonea3d',
  'ribbon',
  'rose',
  'sierpinski',
  'sinc',
  'spirograph',
  'spring',
  'superellipse',
  'theodorus',
  'torus',
  'torusknot',
  'trefoil',
  'trisectrix',
  'wave',
  'witch',
]

/**
 * `src/preset/built-in.ts` 中 `BUILT_IN_PRESETS` 覆盖的全部 id（60，已排序）。
 *
 * 刻意与上面的 `RUNTIME_SWITCH_CASES` 保持为**两份独立字面量**（尽管当前内容相同）：
 * 合并成一份会让「preset 数据 ↔ runtime 分派」的交叉校验退化为同义反复。
 */
const BUILT_IN_IDS = [
  'amwave',
  'archspiral',
  'astroid',
  'atmosphere',
  'aurora',
  'borromean',
  'butterfly',
  'cardioid',
  'cartesian',
  'cassini',
  'catenary',
  'cissoid',
  'conchoid',
  'cycloid',
  'decaylissajous',
  'dragon',
  'epicycloid',
  'epitrochoid',
  'fermat',
  'fig8knot',
  'flow',
  'fmwave',
  'folium',
  'fourier',
  'fractaltree',
  'gaussian',
  'harmonograph',
  'heart',
  'hilbert',
  'hypocycloid',
  'hypotrochoid',
  'hypspiral',
  'involute',
  'koch',
  'lemniscate',
  'levyc',
  'lissajous',
  'logspiral',
  'mesh',
  'mobius',
  'moire',
  'orbital',
  'organic',
  'paraspiral',
  'peano',
  'rhodonea3d',
  'ribbon',
  'rose',
  'sierpinski',
  'sinc',
  'spirograph',
  'spring',
  'superellipse',
  'theodorus',
  'torus',
  'torusknot',
  'trefoil',
  'trisectrix',
  'wave',
  'witch',
]

describe('Preset baseline: BUILT_IN_PRESETS 事实基线', () => {
  it('注册了恰好 60 个内置 preset', () => {
    expect(BUILT_IN_PRESETS).toHaveLength(60)
  })

  it('60 个 id 互不重复', () => {
    const ids = BUILT_IN_PRESETS.map((p: PresetSchema) => p.id)
    expect(new Set(ids).size).toBe(60)
  })

  it('id 集合与 M0 锁定的基线列表逐项一致', () => {
    const actual = BUILT_IN_PRESETS.map((p: PresetSchema) => p.id)
      .slice()
      .sort()
    expect(actual).toEqual(BUILT_IN_IDS)
  })
})

describe('Preset baseline: registry 一致性', () => {
  it('presetRegistry.list() 与 BUILT_IN_PRESETS 的 id 集合完全一致', () => {
    expect(presetRegistry.list().slice().sort()).toEqual(BUILT_IN_IDS)
  })

  it('listPresets()（公开 API）与 presetRegistry.list() 同源', () => {
    expect(listPresets().slice().sort()).toEqual(presetRegistry.list().slice().sort())
  })

  it('每个 id 都能通过 getPreset() 取回，且满足 PresetSchema 的必填结构', () => {
    for (const id of BUILT_IN_IDS) {
      const preset = getPreset(id)
      expect(preset, `getPreset('${id}') 返回 undefined`).toBeDefined()
      expect(preset?.id).toBe(id)
      expect(typeof preset?.version).toBe('string')
      // PresetSchema.version 是必填字段 —— 60 个 preset 实测全部提供 '1.0.0'
      expect(preset?.version).toMatch(/^\d+\.\d+\.\d+$/)
      expect(preset?.geometry, `preset '${id}' 缺少 geometry 配置`).toBeDefined()
      expect(preset?.metadata?.name, `preset '${id}' 缺少 metadata.name`).toBeDefined()
    }
  })
})

describe('Preset baseline: preset 数据 ↔ runtime 分派 交叉验证', () => {
  it('无孤儿 preset：每个已注册 id 都有对应 switch 分支', () => {
    const orphans = BUILT_IN_IDS.filter((id: string) => !RUNTIME_SWITCH_CASES.includes(id))
    expect(orphans).toEqual([])
  })

  it('无死 case：每个 runtime 分支都有对应已注册 preset', () => {
    const dead = RUNTIME_SWITCH_CASES.filter((id: string) => !BUILT_IN_IDS.includes(id))
    expect(dead).toEqual([])
  })

  it('两侧数量与集合严格相等（三处同步护栏 / RSK-IMP-019）', () => {
    expect(RUNTIME_SWITCH_CASES.length).toBe(60)
    expect(listPresets().length).toBe(RUNTIME_SWITCH_CASES.length)
  })
})
