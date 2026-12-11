/**
 * Appearance override on the LEGACY builder path.
 *
 * `applyAppearanceToScene` is the only seam the 59 non-pipeline presets have (TD-019), so the
 * rules that keep it from becoming a global find-and-replace are the thing under test: the
 * no-op identity for an empty override, and the per-command-type `lineWidth` restriction.
 */

import { describe, it, expect } from 'vitest'
import { applyAppearanceToScene } from './appearance-override'
import { normalizeAppearance } from '../domain/appearance'
import type { DrawCommand, RenderLayer, RenderScene } from '../renderer/types'

function command(type: string, style: Record<string, unknown>): DrawCommand {
  return { type, path: null, style }
}

function scene(...commands: DrawCommand[]): RenderScene {
  const layer: RenderLayer = { id: 'l0', drawCommands: commands, zIndex: 0, opacity: 1 }
  return { layers: [layer], width: 800, height: 600, time: 0 }
}

function styles(result: RenderScene): Array<Record<string, unknown>> {
  return result.layers[0]!.drawCommands.map((c) => c.style as Record<string, unknown>)
}

describe('applyAppearanceToScene', () => {
  it('returns the same instance when there is nothing to apply', () => {
    const original = scene(command('curve', { color: '#111', lineWidth: 1 }))
    for (const appearance of [undefined, normalizeAppearance(), normalizeAppearance({})]) {
      expect(applyAppearanceToScene(original, appearance)).toBe(original)
    }
  })

  it('never mutates the builder output', () => {
    const cmd = command('curve', { color: '#111', lineWidth: 1 })
    const original = scene(cmd)
    const result = applyAppearanceToScene(original, normalizeAppearance({ color: '#f00' }))
    expect(cmd.style).toEqual({ color: '#111', lineWidth: 1 })
    expect(result).not.toBe(original)
    expect(result.layers[0]).not.toBe(original.layers[0])
  })

  it('replaces color and follows it through gradient / glow endpoints', () => {
    const result = applyAppearanceToScene(
      scene(
        command('curve', {
          color: '#111',
          colorEnd: '#222',
          glowColor: '#333',
        }),
        command('curve', { color: '#111' }),
      ),
      normalizeAppearance({ color: '#f00' }),
    )
    expect(styles(result)).toEqual([
      { color: '#f00', colorEnd: '#f00', glowColor: '#f00' },
      { color: '#f00' },
    ])
  })

  it('uses colorSecondary for the gradient end when both are given', () => {
    const result = applyAppearanceToScene(
      scene(command('curve', { color: '#111', colorEnd: '#222' })),
      normalizeAppearance({ color: '#f00', colorSecondary: '#00f' }),
    )
    expect(styles(result)[0]).toEqual({ color: '#f00', colorEnd: '#00f' })
  })

  it('applies lineWidth only to stroked commands', () => {
    const result = applyAppearanceToScene(
      scene(
        command('curve', { lineWidth: 1 }),
        command('line', { lineWidth: 1 }),
        // band width, not stroke width
        command('filled-curve', { lineWidth: 12 }),
        // dot radius, not stroke width
        command('points', { lineWidth: 2 }),
      ),
      normalizeAppearance({ lineWidth: 5 }),
    )
    expect(styles(result).map((s) => s.lineWidth)).toEqual([5, 5, 12, 2])
  })

  it('applies blendMode to every command', () => {
    const result = applyAppearanceToScene(
      scene(command('curve', {}), command('points', { blendMode: 'screen' })),
      normalizeAppearance({ blendMode: 'multiply' }),
    )
    expect(styles(result).map((s) => s.blendMode)).toEqual(['multiply', 'multiply'])
  })

  it('leaves a command without an object style untouched instead of inventing one', () => {
    const noStyle = { type: 'curve', path: null, style: null } as unknown as DrawCommand
    const result = applyAppearanceToScene(
      scene(noStyle, command('curve', { color: '#111' })),
      normalizeAppearance({ color: '#f00' }),
    )
    expect(result.layers[0]!.drawCommands[0]).toBe(noStyle)
    expect(styles(result)[1]).toEqual({ color: '#f00' })
  })

  it('preserves unrelated style fields and scene metadata', () => {
    const original = scene(command('curve', { color: '#111', opacity: 0.4, glow: 3 }))
    original.background = { colors: ['#000'] }
    const result = applyAppearanceToScene(original, normalizeAppearance({ color: '#f00' }))
    expect(styles(result)[0]).toEqual({ color: '#f00', opacity: 0.4, glow: 3 })
    expect(result.width).toBe(800)
    expect(result.background).toEqual({ colors: ['#000'] })
  })
})
