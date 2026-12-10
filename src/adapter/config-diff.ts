/**
 * M6-08 / M6-09 — the one configuration-change classifier both framework bindings share
 * (`writing-block (53).md` §16.1–§16.4, `writing-block (54).md` §10.1–§10.3).
 *
 * Both specs describe the same pipeline in different words: reactive host input → **config diff** →
 * a patch, a preset switch, a lifecycle move, or (rarely) a new binding. Neither is allowed to
 * rebuild the runtime because an object literal got a fresh identity:
 *  - React §16.2 「不能仅因为 Props 对象引用变化就触发完整 Runtime 重建」, §16.4 「Adapter 自身必须
 *    具有明确的配置变更检测机制」;
 *  - Vue §10.1 「Vue Reactive Configuration → Watch → Config Diff → Configuration Patch」,
 *    §10.3 「No-op 不触发无意义的 Pipeline 重算」。
 *
 * Two bindings written independently would invent two answers, which is exactly what §2.4 of the
 * lifecycle spec forbids for DPR and what plan decision D4 forbids in general — so the comparison
 * lives here once, and `react/hooks.ts` and `vue/composables.ts` both read it.
 *
 * The classification is deliberately conservative about what Core can do at runtime in M6:
 *  - `seed` / `renderer` / `maxDpr` have no runtime setter on `GenerativeArt`, so changing them
 *    requires a new binding. Declaring them "configuration transactions" would be a promise this
 *    codebase cannot keep (renderer preference is GAP-005's remaining scope, `maxDpr` is read at
 *    init by `core/runtime.ts`);
 *  - `animated` *does* have a runtime surface (`start`/`pause`/`resume`), so it is a lifecycle move
 *    and not a rebuild — the cheaper answer is also the correct one;
 *  - `preset` given as a string id maps onto `setPreset`; as an object it is opaque (the type has no
 *    identity field to compare), so any change to it is a rebuild.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PresetConfig } from '../core/types'
import type { AdapterSemanticPatch } from './contract'

/** The host-side view of an engine configuration: the fields a binding is allowed to receive. */
export interface ComparableConfig {
  readonly preset?: string | PresetConfig
  readonly semantic?: AdapterSemanticPatch
  readonly seed?: number
  readonly renderer?: 'auto' | 'canvas2d' | 'webgl' | 'webgpu'
  readonly animated?: boolean
  readonly maxDpr?: number
}

/** The highest-impact change in a diff. The work itself is carried by {@link ConfigDiff}'s fields. */
export type ConfigChangeKind = 'noop' | 'lifecycle' | 'semantic' | 'preset' | 'rebuild'

/** Fields whose change Core cannot absorb without a new engine instance. */
export const REBUILD_FIELDS = ['seed', 'renderer', 'maxDpr'] as const

/** @see the header: `animated` is lifecycle, not rebuild; `preset` is conditional. */
export const LIFECYCLE_FIELDS = ['animated'] as const

export interface ConfigDiff {
  readonly kind: ConfigChangeKind
  /** §10.3 "Patch 具备明确版本" is Core's job; the adapter's contribution is this bit. */
  readonly isEmpty: boolean
  /** Every field that actually differs, by name — the answer to "why did anything run?". */
  readonly changed: readonly string[]
  /** The subset that needs a new binding. Non-empty ⇒ the host must rebind, not patch. */
  readonly rebuild: readonly string[]
  /** Semantic fields to forward to `engine.update`, or `null` when there is no semantic change. */
  readonly patch: AdapterSemanticPatch | null
  /** A preset *id* to switch to via `setPreset`, or `null` when the preset did not change. */
  readonly presetId: string | null
  /** Set only when `animated` moved: `true` ⇒ resume/start, `false` ⇒ pause. */
  readonly animated: boolean | null
}

const EMPTY_DIFF: ConfigDiff = Object.freeze({
  kind: 'noop' as ConfigChangeKind,
  isEmpty: true,
  changed: Object.freeze([]) as readonly string[],
  rebuild: Object.freeze([]) as readonly string[],
  patch: null,
  presetId: null,
  animated: null,
})

/**
 * Field-order-independent signature of a semantic patch. `undefined` and an absent key are the same
 * intent, which is why the comparison below is value-based rather than `Object.keys().length`-based.
 */
export function semanticSignature(patch: AdapterSemanticPatch | undefined): string {
  if (patch === undefined) return ''
  const record = patch as Record<string, unknown>
  return Object.keys(record)
    .sort()
    .map((key) => `${key}=${String(record[key])}`)
    .join(',')
}

/** A stable, allocation-cheap identity for the whole config: two equal configs ⇒ equal signatures. */
export function configSignature(config: ComparableConfig): string {
  return [
    `preset=${typeof config.preset === 'string' ? config.preset : config.preset === undefined ? '' : 'object'}`,
    `semantic=${semanticSignature(config.semantic)}`,
    `seed=${config.seed ?? ''}`,
    `renderer=${config.renderer ?? ''}`,
    `animated=${config.animated === undefined ? '' : String(config.animated)}`,
    `maxDpr=${config.maxDpr ?? ''}`,
  ].join('|')
}

/**
 * Fold an incoming patch into what the host already asked for. React and Vue both accumulate, so a
 * burst of partial patches inside one scheduling window still describes the *whole* intent when the
 * single `engine.update` finally runs.
 */
export function mergeSemantic(
  base: AdapterSemanticPatch | undefined,
  patch: AdapterSemanticPatch,
): AdapterSemanticPatch {
  const merged: Record<string, unknown> = {}
  if (base !== undefined) {
    for (const [key, value] of Object.entries(base as Record<string, unknown>)) merged[key] = value
  }
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    merged[key] = value
  }
  return merged as AdapterSemanticPatch
}

/** Is a preset expressed as something the adapter can switch to without rebuilding? */
export function presetIdOf(preset: string | PresetConfig | undefined): string | null {
  return typeof preset === 'string' ? preset : null
}

/**
 * Compare two host configs field by field. `previous` is what the binding last *applied*, not what
 * it was first handed, so a re-render with an equal-but-fresh object literal is a genuine no-op.
 */
export function diffConfiguration(
  previous: ComparableConfig | null,
  next: ComparableConfig,
): ConfigDiff {
  // The first config a binding sees is not a diff — it is the whole intent, and `mount()` already
  // applied it. Reporting it as a change would make a fresh binding send a redundant `update` (§16.2).
  if (previous === null) return EMPTY_DIFF

  const changed: string[] = []
  const rebuild: string[] = []

  const presetMoved = !samePreset(previous.preset, next.preset)
  if (presetMoved) changed.push('preset')
  if (semanticSignature(previous.semantic) !== semanticSignature(next.semantic)) {
    changed.push('semantic')
  }
  for (const field of REBUILD_FIELDS) {
    if (!sameScalar(previous[field], next[field])) {
      changed.push(field)
      rebuild.push(field)
    }
  }
  const animatedMoved = previous.animated !== next.animated
  if (animatedMoved) changed.push('animated')

  if (changed.length === 0) return EMPTY_DIFF

  const patch = changed.includes('semantic') ? copyPatch(next.semantic) : null
  const presetId = presetMoved ? presetIdOf(next.preset) : null
  if (presetMoved && presetId === null) rebuild.push('preset')

  const kind: ConfigChangeKind =
    rebuild.length > 0
      ? 'rebuild'
      : presetId !== null
        ? 'preset'
        : patch !== null
          ? 'semantic'
          : 'lifecycle'

  return Object.freeze({
    kind,
    isEmpty: false,
    changed: Object.freeze(changed),
    rebuild: Object.freeze(rebuild),
    patch,
    presetId,
    animated: animatedMoved ? (next.animated ?? false) : null,
  })
}

function samePreset(
  previous: string | PresetConfig | undefined,
  next: string | PresetConfig | undefined,
): boolean {
  if (previous === next) return true
  const left = presetIdOf(previous)
  const right = presetIdOf(next)
  if (left !== null && right !== null) return left === right
  // Two opaque objects cannot be compared by the adapter without a Core identity it does not have.
  return false
}

function sameScalar(previous: unknown, next: unknown): boolean {
  return Object.is(previous, next)
}

function copyPatch(patch: AdapterSemanticPatch | undefined): AdapterSemanticPatch {
  return patch === undefined
    ? {}
    : ({ ...(patch as Record<string, unknown>) } as AdapterSemanticPatch)
}
