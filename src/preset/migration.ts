/**
 * M6-02 — Preset version migration kernel (GAQ-07-02, M6-02 deliverable half 2).
 *
 * A preset is versioned `MAJOR.MINOR.PATCH` (see `version.ts`) and all 60 built-ins ship
 * at `1.0.0` today, so there is *nothing to migrate yet*. That is exactly why this module
 * delivers the mechanism rather than a table of conversions: the first time a preset's
 * shape genuinely diverges, the route, the error codes and the purity guarantees already
 * exist and can be tested before it matters.
 *
 * Guarantees, each covered by `migration.test.ts`:
 *  - **Pure.** The input preset is never mutated; the output shares no nested object with
 *    it. Copying is hand-written (`clonePresetData`) — no structuredClone, no JSON
 *    round-trip that would silently drop `undefined`-valued keys.
 *  - **Ordered.** Major steps are applied strictly ascending; one step's output is the
 *    next step's input.
 *  - **Honest about gaps.** A missing intermediate step is `NO_MIGRATION_PATH`, never a
 *    silent jump. A step that throws is wrapped as `MIGRATION_STEP_FAILED` with the step
 *    id, so a bad migration cannot masquerade as a bad preset.
 *  - **Identity-stable.** A migration may reshape a preset but may not rename it; the
 *    original `id` is restored, because the id is the registry key.
 *
 * Kept INTERNAL — the Step-12 export audit decides whether migration authoring is public.
 */

import type { PresetSchema } from './types'
import { parseVersion } from './version'

/* ── Errors ───────────────────────────────────────────────────────────────── */

/** Machine-readable reasons; callers switch on `code`, never on the message. */
export type PresetMigrationErrorCode =
  | 'UNKNOWN_VERSION'
  | 'INVALID_TARGET'
  | 'NO_MIGRATION_PATH'
  | 'DUPLICATE_MIGRATION'
  | 'NON_ASCENDING_MIGRATION'
  | 'DOWNGRADE_UNSUPPORTED'
  | 'MIGRATION_STEP_FAILED'

export interface PresetMigrationErrorDetails {
  readonly presetId?: string
  readonly version?: string
  readonly target?: string
  readonly stepId?: string
  readonly cause?: unknown
}

/** One refused migration, classified. */
export class PresetMigrationError extends Error {
  readonly code: PresetMigrationErrorCode
  readonly details: PresetMigrationErrorDetails

  constructor(
    code: PresetMigrationErrorCode,
    message: string,
    details: PresetMigrationErrorDetails = {},
  ) {
    super(message)
    this.name = 'PresetMigrationError'
    this.code = code
    this.details = details
  }
}

/** Read a migration error's code out of an unknown thrown value. */
export function presetMigrationErrorCode(error: unknown): PresetMigrationErrorCode | null {
  return error instanceof PresetMigrationError ? error.code : null
}

/* ── Migration contract ───────────────────────────────────────────────────── */

/**
 * A single major-version hop. `from`/`to` are major numbers because the route is walked
 * one major at a time; `minor`/`patch` moves never need a step.
 */
export interface PresetMigration {
  /** Stable identifier for reporting (`flow:1→2`). */
  readonly id: string
  readonly from: number
  readonly to: number
  /** Receives the already-copied preset; returns the reshaped one. Must not mutate input. */
  migrate(preset: PresetSchema): PresetSchema
}

/** The set of known hops. Immutable by convention — build once, pass in. */
export interface PresetMigrationCatalog {
  readonly steps: readonly PresetMigration[]
}

/**
 * No built-in preset has diverged from `1.0.0`, so the shipped catalog is empty by design.
 * A caller (host application, or a future M7 preset bump) supplies its own steps.
 */
export const EMPTY_PRESET_MIGRATIONS: PresetMigrationCatalog = { steps: [] }

/**
 * Validate and freeze a catalog. Rejects duplicate majors (which step would you take?)
 * and non-advancing hops (`to <= from` is not a migration).
 */
export function createPresetMigrationCatalog(
  steps: readonly PresetMigration[] = [],
): PresetMigrationCatalog {
  const byMajor = new Map<number, PresetMigration>()
  for (const step of steps) {
    if (!Number.isInteger(step.from) || !Number.isInteger(step.to)) {
      throw new PresetMigrationError(
        'INVALID_TARGET',
        `Migration "${step.id}" must use integer major versions`,
        { stepId: step.id },
      )
    }
    if (step.to <= step.from) {
      throw new PresetMigrationError(
        'NON_ASCENDING_MIGRATION',
        `Migration "${step.id}" must advance forward (${step.from} → ${step.to})`,
        { stepId: step.id },
      )
    }
    const existing = byMajor.get(step.from)
    if (existing) {
      throw new PresetMigrationError(
        'DUPLICATE_MIGRATION',
        `Two migrations leave major ${step.from}: "${existing.id}" and "${step.id}"`,
        { stepId: step.id },
      )
    }
    byMajor.set(step.from, step)
  }
  return Object.freeze({ steps: Object.freeze(steps.slice()) })
}

/* ── Copying ──────────────────────────────────────────────────────────────── */

/** Presets are JSON-shaped, so the only kinds a copy has to understand are these. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Hand-written recursive copy. Functions are passed through by reference (there are none
 * in the schema); `undefined` members survive, which a JSON round-trip would lose.
 */
function copyValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return (value as unknown[]).map((entry) => copyValue(entry)) as unknown as T
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value)) {
      out[key] = copyValue(value[key])
    }
    return out as unknown as T
  }
  return value
}

/** Independent, structurally equal copy of a preset. */
export function clonePresetData(preset: PresetSchema): PresetSchema {
  return copyValue(preset)
}

/* ── Planning and execution ───────────────────────────────────────────────── */

const EXACT_VERSION = /^\d+\.\d+\.\d+$/
const MAJOR_ONLY = /^\d+$/

/** Source major of a preset, refusing anything that is not `x.y.z`. */
function requireSourceMajor(preset: PresetSchema): number {
  if (typeof preset.version !== 'string' || !EXACT_VERSION.test(preset.version)) {
    throw new PresetMigrationError(
      'UNKNOWN_VERSION',
      `Preset "${preset.id}" has an unparseable version "${String(preset.version)}"`,
      { presetId: preset.id, version: preset.version },
    )
  }
  return parseVersion(preset.version).major
}

/**
 * Normalise a target: `2` means "major 2, canonical 2.0.0", `2.3.1` is honoured exactly.
 * Anything else is refused — guessing a version from junk is how silent data loss starts.
 */
function parseTarget(target: string): { major: number; version: string } {
  const trimmed = typeof target === 'string' ? target.trim() : ''
  if (MAJOR_ONLY.test(trimmed)) {
    return { major: Number(trimmed), version: `${trimmed}.0.0` }
  }
  if (EXACT_VERSION.test(trimmed)) {
    return { major: parseVersion(trimmed).major, version: trimmed }
  }
  throw new PresetMigrationError('INVALID_TARGET', `Unsupported migration target "${target}"`, {
    target,
  })
}

/** The hops a preset must pass through to reach `targetMajor`, or throws. */
export function planPresetMigrations(
  fromMajor: number,
  targetMajor: number,
  catalog: PresetMigrationCatalog = EMPTY_PRESET_MIGRATIONS,
): readonly PresetMigration[] {
  if (targetMajor < fromMajor) {
    throw new PresetMigrationError(
      'DOWNGRADE_UNSUPPORTED',
      `Preset major ${fromMajor} cannot be downgraded to ${targetMajor}`,
      { version: `${fromMajor}.0.0`, target: `${targetMajor}.0.0` },
    )
  }
  const route: PresetMigration[] = []
  const outgoing = new Map<number, PresetMigration>(catalog.steps.map((step) => [step.from, step]))
  let cursor = fromMajor
  while (cursor < targetMajor) {
    const step = outgoing.get(cursor)
    if (!step) {
      throw new PresetMigrationError(
        'NO_MIGRATION_PATH',
        `No migration covers preset major ${cursor} → ${cursor + 1}`,
        { version: `${cursor}.0.0`, target: `${targetMajor}.0.0` },
      )
    }
    route.push(step)
    if (step.to > targetMajor) {
      throw new PresetMigrationError(
        'NO_MIGRATION_PATH',
        `Migration "${step.id}" overshoots the target major ${targetMajor}`,
        { stepId: step.id, target: `${targetMajor}.0.0` },
      )
    }
    cursor = step.to
  }
  return route
}

/** Non-throwing feasibility probe. */
export function canMigratePreset(
  preset: PresetSchema,
  target: string,
  catalog: PresetMigrationCatalog = EMPTY_PRESET_MIGRATIONS,
): boolean {
  try {
    planPresetMigrations(requireSourceMajor(preset), parseTarget(target).major, catalog)
    return true
  } catch (error) {
    if (error instanceof PresetMigrationError) return false
    throw error
  }
}

/** What a run produced — enough to log, without re-deriving anything. */
export interface PresetMigrationResult {
  readonly preset: PresetSchema
  readonly from: string
  readonly to: string
  /** Ids of the hops applied, in application order. */
  readonly applied: readonly string[]
  /** `true` when at least one hop ran, or the version string actually changed. */
  readonly changed: boolean
}

/**
 * Migrate `preset` to `target` (a major like `"2"` or a full `"2.1.0"`).
 *
 * Pure with respect to its input: everything downstream operates on {@link clonePresetData}
 * output, so a migration step that misbehaves and mutates can only damage a copy.
 */
export function migratePreset(
  preset: PresetSchema,
  target: string,
  catalog: PresetMigrationCatalog = EMPTY_PRESET_MIGRATIONS,
): PresetMigrationResult {
  const sourceMajor = requireSourceMajor(preset)
  const parsedTarget = parseTarget(target)
  const route = planPresetMigrations(sourceMajor, parsedTarget.major, catalog)

  const from = preset.version
  let current = clonePresetData(preset)
  const applied: string[] = []

  for (const step of route) {
    let next: PresetSchema
    try {
      next = step.migrate(current)
    } catch (error) {
      if (error instanceof PresetMigrationError) throw error
      throw new PresetMigrationError(
        'MIGRATION_STEP_FAILED',
        `Migration step "${step.id}" failed for preset "${preset.id}": ${
          error instanceof Error ? error.message : String(error)
        }`,
        { presetId: preset.id, stepId: step.id, cause: error },
      )
    }
    if (!isPlainObject(next)) {
      throw new PresetMigrationError(
        'MIGRATION_STEP_FAILED',
        `Migration step "${step.id}" did not return a preset object`,
        { presetId: preset.id, stepId: step.id },
      )
    }
    applied.push(step.id)
    current = next
  }

  current = { ...current, id: preset.id, version: parsedTarget.version }
  return {
    preset: current,
    from,
    to: parsedTarget.version,
    applied,
    changed: applied.length > 0 || from !== parsedTarget.version,
  }
}
