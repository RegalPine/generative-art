/**
 * Appearance override for LEGACY-built scenes.
 *
 * The typed pipeline path applies {@link AppearanceParameters} inside the stages
 * themselves (`color/stage.ts`, `material/stage.ts`), which is the right place —
 * appearance becomes part of the hashed, cached StageResult. The presets that
 * still go through `runtime.ts`'s `switch (presetId)` have no such seam: every
 * builder paints its own hardcoded `style` object (recorded as technical debt,
 * TD-019 / the "builder constants" entry). Rather than editing 59 builders, the
 * override is applied once at the single choke point they all share — the
 * `RenderScene` they hand to the renderer.
 *
 * Deliberately narrow (and that narrowness is the contract):
 * - `color` replaces `style.color`, and follows through to `style.colorEnd` /
 *   `style.glowColor` when present, so a gradient or glow never keeps the old
 *   palette under a new base color;
 * - `lineWidth` applies to stroked line commands (`'curve'`) only. For
 *   `'filled-curve'` the same field means band width and for `'points'` it means
 *   dot radius — repurposing an art knob as a geometry knob would silently
 *   flatten auroras into hairlines;
 * - `blendMode` applies to every command.
 *
 * Pure and allocation-per-command: it returns a NEW scene and never mutates the
 * builder output (the runtime freezes what it commits, and `determinism.test.ts`
 * relies on identical inputs producing identical outputs).
 */

import type { AppearanceParameters } from '../domain/appearance'
import type { DrawCommand, RenderLayer, RenderScene } from '../renderer/types'

/** Command types whose `style.lineWidth` is a stroke width (not a radius or band). */
const STROKED_COMMAND_TYPES: ReadonlySet<string> = new Set(['curve', 'line'])

/** Does this appearance actually ask for anything? An empty override is a no-op. */
function hasOverrides(appearance: AppearanceParameters | undefined): boolean {
  if (!appearance) return false
  return (
    appearance.color !== undefined ||
    appearance.lineWidth !== undefined ||
    appearance.blendMode !== undefined
  )
}

function overrideCommand(command: DrawCommand, appearance: AppearanceParameters): DrawCommand {
  const style = command.style
  // Builders always pass a style object, but a hand-made scene may not: nothing to
  // override, so pass the command through untouched instead of inventing one.
  if (style === null || typeof style !== 'object') return command

  const mutable = style as Record<string, unknown>
  const next: Record<string, unknown> = { ...mutable }

  const color = appearance.color
  if (color !== undefined) {
    next.color = color
    if ('colorEnd' in mutable) next.colorEnd = appearance.colorSecondary ?? color
    if ('glowColor' in mutable) next.glowColor = color
  }
  if (appearance.lineWidth !== undefined && STROKED_COMMAND_TYPES.has(command.type)) {
    next.lineWidth = appearance.lineWidth
  }
  if (appearance.blendMode !== undefined) next.blendMode = appearance.blendMode

  return { ...command, style: next }
}

function overrideLayer(layer: RenderLayer, appearance: AppearanceParameters): RenderLayer {
  return { ...layer, drawCommands: layer.drawCommands.map((c) => overrideCommand(c, appearance)) }
}

/**
 * Return a scene whose draw commands carry `appearance`.
 *
 * @returns the same instance when there is nothing to apply — callers rely on this
 *   to keep the default path allocation-free and byte-identical.
 */
export function applyAppearanceToScene(
  scene: RenderScene,
  appearance: AppearanceParameters | undefined,
): RenderScene {
  if (!hasOverrides(appearance)) return scene
  const resolved = appearance as AppearanceParameters
  return { ...scene, layers: scene.layers.map((l) => overrideLayer(l, resolved)) }
}
