/**
 * Appearance end-to-end through the public entry (`GenerativeArtConfig.appearance` →
 * `update()` → committed `RenderScene`).
 *
 * The unit-level stage tests prove the override is computed; this proves it reaches the scene the
 * renderer is handed, for **both** build paths (pipeline-backed `flow` and a legacy `switch`
 * preset), and that the merge semantics of `update()` hold. Scenes are captured by patching
 * `Canvas2DRenderer.prototype.render`, i.e. observed at the consumer boundary rather than through
 * an accessor added just for the test.
 *
 * Since the `preset.material` level was wired, "no user appearance" no longer means "layer
 * constants": the preset declaration sits in between (user `appearance` > `preset.material` >
 * layer constants), so the default expectations below are the **preset's** declared look.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  FIXED_SEED,
  createStubCanvas,
  createStubContext,
  installStubEnvironment,
} from '../benchmarks/fixtures'
import { createGenerativeArt } from './runtime'
import { Canvas2DRenderer } from '../renderer/canvas2d'
import { registerPreset } from '../preset/registry'
import { FLOW_PRESET } from '../preset/built-in'
import type { GenerativeArt } from './types'
import type { AppearanceConfig } from './types'
import type { RenderFrameContext, RenderScene } from '../renderer/types'

const VIEWPORT = { width: 800, height: 600 }

interface Style {
  color?: string
  lineWidth?: number
  blendMode?: string
}

let lastScene: RenderScene | null = null
let originalRender: (scene: RenderScene, context: RenderFrameContext) => void

beforeAll(() => {
  originalRender = Canvas2DRenderer.prototype.render
  Canvas2DRenderer.prototype.render = function patched(
    this: Canvas2DRenderer,
    scene: RenderScene,
    context: RenderFrameContext,
  ): void {
    lastScene = scene
    originalRender.call(this, scene, context)
  }
})

afterAll(() => {
  Canvas2DRenderer.prototype.render = originalRender
})

/** A booted instance plus the stub frame pump, so a test can advance after `update()`. */
function boot(
  preset: string,
  appearance?: AppearanceConfig,
): {
  instance: GenerativeArt
  styles(): Style[]
  step(): void
  dispose(): void
} {
  lastScene = null
  const env = installStubEnvironment(1)
  const { ctx } = createStubContext()
  const { canvas } = createStubCanvas(ctx, VIEWPORT)
  const instance = createGenerativeArt({
    target: canvas,
    preset,
    seed: FIXED_SEED,
    animated: true,
    appearance,
  })
  instance.start()
  let time = 0
  const step = (): void => {
    time += 16.6667
    env.nextFrame()?.(time)
  }
  step()
  expect(lastScene, `${preset} produced no rendered scene`).not.toBeNull()
  return {
    instance,
    styles: () =>
      (lastScene as RenderScene).layers.flatMap((l) =>
        l.drawCommands.map((c) => (c.style as Style | null) ?? {}),
      ),
    step,
    dispose: () => {
      instance.destroy()
      env.teardown()
    },
  }
}

describe('appearance reaches the renderer (pipeline path, flow)', () => {
  it('without a user appearance the committed scene carries the flow preset material', () => {
    const h = boot('flow')
    const first = h.styles()[0]
    h.dispose()
    // `#4488cc` / `normal` come from FLOW_PRESET.material; flow declares no lineWidth,
    // so the material stage's own `1.2` default still applies.
    expect(first?.color).toBe('#4488cc')
    expect(first?.lineWidth).toBe(1.2)
    expect(first?.blendMode).toBe('normal')
  })

  it('color / lineWidth / blendMode from the config all land on the draw commands', () => {
    const h = boot('flow', { color: '#ff0000', lineWidth: 6, blendMode: 'multiply' })
    const styles = h.styles()
    h.dispose()
    expect(new Set(styles.map((s) => s.color))).toEqual(new Set(['#ff0000']))
    expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([6]))
    expect(new Set(styles.map((s) => s.blendMode))).toEqual(new Set(['multiply']))
  })

  it('an unresolved color still reaches the renderer rather than being dropped', () => {
    // `normalizeAppearance` is not a validator; the browser decides what to paint.
    const h = boot('flow', { color: 'orange' })
    const styles = h.styles()
    h.dispose()
    expect(new Set(styles.map((s) => s.color))).toEqual(new Set(['orange']))
  })
})

describe('appearance reaches the renderer (legacy builder path)', () => {
  it('a user color recolors a non-pipeline preset on top of its own declaration', () => {
    const plain = boot('aurora')
    const plainColors = new Set(plain.styles().map((s) => s.color))
    plain.dispose()

    const tinted = boot('aurora', { color: '#ff0000' })
    const tintedColors = new Set(tinted.styles().map((s) => s.color))
    tinted.dispose()

    // The builder's own palette no longer survives: AURORA_PRESET.material declares
    // `#44cc88`, and the declaration outranks the hardcoded builder constants.
    expect(plainColors).toEqual(new Set(['#44cc88']))
    expect(tintedColors).toEqual(new Set(['#ff0000']))
  })
})

describe('preset.material is the middle level of the chain', () => {
  it('the legacy path reads the same declaration (aurora: #44cc88 / screen)', () => {
    const h = boot('aurora')
    const styles = h.styles()
    h.dispose()
    expect(new Set(styles.map((s) => s.color))).toEqual(new Set(['#44cc88']))
    expect(new Set(styles.map((s) => s.blendMode))).toEqual(new Set(['screen']))
  })

  it('a preset that declares lineWidth now drives the stroke width', () => {
    // `MaterialConfig.lineWidth` used to be declared-only; this is the first consumer.
    registerPreset({ ...FLOW_PRESET, material: { ...FLOW_PRESET.material, lineWidth: 4 } })
    try {
      const h = boot('flow')
      const styles = h.styles()
      h.dispose()
      expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([4]))
    } finally {
      registerPreset(FLOW_PRESET)
    }
  })

  it('a user lineWidth still wins over the preset declaration', () => {
    registerPreset({ ...FLOW_PRESET, material: { ...FLOW_PRESET.material, lineWidth: 4 } })
    try {
      const h = boot('flow', { lineWidth: 9 })
      const styles = h.styles()
      h.dispose()
      expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([9]))
    } finally {
      registerPreset(FLOW_PRESET)
    }
  })
})

describe('update() commit semantics', () => {
  it('merges field-by-field: a lone color change keeps the committed width', () => {
    const h = boot('flow', { color: '#ff0000', lineWidth: 6 })
    h.instance.update({ appearance: { color: '#00ff00' } })
    h.step()
    const styles = h.styles()
    h.dispose()
    expect(new Set(styles.map((s) => s.color))).toEqual(new Set(['#00ff00']))
    expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([6]))
  })

  it('an appearance-free semantic update survives the rebuild it triggers', () => {
    const h = boot('flow', { color: '#ff0000', lineWidth: 5 })
    const before = h.styles().length
    h.instance.update({ density: 1 })
    h.step()
    const styles = h.styles()
    h.dispose()
    // the semantic change took effect…
    expect(styles.length).toBeGreaterThan(before)
    // …and the appearance overrides were carried into the rebuilt scene instead of reset
    expect(new Set(styles.map((s) => s.color))).toEqual(new Set(['#ff0000']))
    expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([5]))
  })

  it('resetAppearance() returns to the preset defaults', () => {
    const h = boot('flow', { color: '#ff0000', lineWidth: 6, blendMode: 'multiply' })
    h.instance.resetAppearance()
    h.step()
    const styles = h.styles()
    h.dispose()
    // "Preset defaults" = FLOW_PRESET.material (`#4488cc` / `normal`) + the stage's own
    // `1.2`, i.e. exactly what a fresh instance without `appearance` renders.
    expect(styles[0]?.color).toBe('#4488cc')
    expect(new Set(styles.map((s) => s.lineWidth))).toEqual(new Set([1.2]))
    expect(new Set(styles.map((s) => s.blendMode))).toEqual(new Set(['normal']))
  })

  it('resetAppearance() on an already-default instance is inert', () => {
    const h = boot('flow')
    const before = h.styles()[0]
    h.instance.resetAppearance()
    h.step()
    const after = h.styles()[0]
    h.dispose()
    expect(after).toEqual(before)
  })
})
