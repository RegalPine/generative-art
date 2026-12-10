/**
 * M6-02 — Preset migration kernel: purity, ordering, and honest refusal.
 *
 * All 60 built-ins are at `1.0.0`, so there is no real route to exercise yet. The tests
 * therefore drive the kernel with synthetic steps — which is the point: the mechanism must
 * be proven *before* the first divergence, not reverse-engineered after it. Every refusal
 * is asserted by `error.code`, never by message text.
 */

import { describe, it, expect } from 'vitest'
import {
  EMPTY_PRESET_MIGRATIONS,
  PresetMigrationError,
  canMigratePreset,
  clonePresetData,
  createPresetMigrationCatalog,
  migratePreset,
  planPresetMigrations,
  presetMigrationErrorCode,
} from './migration'
import type { PresetMigration, PresetMigrationCatalog } from './migration'
import type { PresetSchema } from './types'

function preset(overrides: Partial<PresetSchema> = {}): PresetSchema {
  return {
    id: 'flow',
    version: '1.0.0',
    geometry: { type: 'ribbon', count: 15, points: 8 },
    motion: { type: 'flow', speed: 0.5 },
    semantic: { density: 0.6, energy: 0.4 },
    metadata: { name: 'Flow', tags: ['flow', 'ribbon'], performanceProfile: 'balanced' },
    ...overrides,
  }
}

/** `1 → 2`: a derived field appears, and a marker tag records that the hop ran. */
const STEP_1_TO_2: PresetMigration = {
  id: 'flow:1→2',
  from: 1,
  to: 2,
  migrate(p) {
    return {
      ...p,
      metadata: { ...(p.metadata ?? {}), tags: [...(p.metadata?.tags ?? []), 'migrated-1-2'] },
      field: { ...(p.field ?? {}), semanticBudget: p.semantic?.density ?? 0.5 },
    }
  },
}

/** `2 → 3`: renames the preset (must be undone by the kernel) and bumps a value. */
const STEP_2_TO_3: PresetMigration = {
  id: 'flow:2→3',
  from: 2,
  to: 3,
  migrate(p) {
    return {
      ...p,
      id: 'renamed-by-step',
      // `MotionConfig.type` is required, so a step that edits motion must supply a base.
      motion: { ...(p.motion ?? { type: 'flow' }), speed: 1 },
      metadata: { ...(p.metadata ?? {}), tags: [...(p.metadata?.tags ?? []), 'migrated-2-3'] },
    }
  },
}

const CATALOG: PresetMigrationCatalog = createPresetMigrationCatalog([STEP_1_TO_2, STEP_2_TO_3])

/** Run `body`, capture the thrown migration code (or `null`). */
function codeOf(body: () => void): string | null {
  try {
    body()
  } catch (error) {
    return presetMigrationErrorCode(error)
  }
  return null
}

describe('M6-02 migratePreset purity', () => {
  it('leaves the input preset byte-for-byte untouched', () => {
    const input = preset()
    const before = clonePresetData(input)
    migratePreset(input, '3', CATALOG)
    expect(input).toEqual(before)
    expect(input.version).toBe('1.0.0')
    expect(input.metadata?.tags).toEqual(['flow', 'ribbon'])
  })

  it('shares no nested object between input and output', () => {
    const input = preset()
    const { preset: output } = migratePreset(input, '2', CATALOG)
    expect(output).not.toBe(input)
    expect(output.metadata).not.toBe(input.metadata)
    expect(output.motion).not.toBe(input.motion)
    expect(output.geometry).not.toBe(input.geometry)
    expect(output.metadata?.tags).not.toBe(input.metadata?.tags)
  })

  it('a step that mutates its input cannot reach the caller (defensive copy)', () => {
    const destructive: PresetMigrationCatalog = createPresetMigrationCatalog([
      {
        id: 'hostile:1→2',
        from: 1,
        to: 2,
        migrate(p) {
          p.metadata?.tags?.push('tampered')
          return p
        },
      },
    ])
    const input = preset()
    migratePreset(input, '2', destructive)
    expect(input.metadata?.tags).toEqual(['flow', 'ribbon'])
  })

  it('produces identical results for identical inputs (determinism)', () => {
    const first = migratePreset(preset(), '3', CATALOG)
    const second = migratePreset(preset(), '3', CATALOG)
    expect(first.preset).toEqual(second.preset)
    expect(first.applied).toEqual(second.applied)
  })
})

describe('M6-02 route execution', () => {
  it('applies hops in ascending major order and reports them', () => {
    const result = migratePreset(preset(), '3', CATALOG)
    expect(result.applied).toEqual(['flow:1→2', 'flow:2→3'])
    expect(result.from).toBe('1.0.0')
    expect(result.to).toBe('3.0.0')
    expect(result.changed).toBe(true)
    // Ordering evidence: the second step ran on the first step's output.
    expect(result.preset.metadata?.tags).toEqual(['flow', 'ribbon', 'migrated-1-2', 'migrated-2-3'])
    expect(result.preset.field).toMatchObject({ semanticBudget: 0.6 })
  })

  it('restores the preset id — a migration reshapes, it never renames', () => {
    expect(migratePreset(preset(), '3', CATALOG).preset.id).toBe('flow')
  })

  it('honours an exact target version and stamps it last', () => {
    const result = migratePreset(preset(), '2.4.1', CATALOG)
    expect(result.to).toBe('2.4.1')
    expect(result.preset.version).toBe('2.4.1')
    expect(result.applied).toEqual(['flow:1→2'])
  })

  it('is a no-op (aside from stamping) when already at the target major', () => {
    const result = migratePreset(preset(), '1', CATALOG)
    expect(result.applied).toEqual([])
    expect(result.changed).toBe(false)
    expect(result.preset).toEqual(preset())
  })

  it('marks changed when only the patch level moved, with no hop applied', () => {
    const result = migratePreset(preset(), '1.2.0', CATALOG)
    expect(result.applied).toEqual([])
    expect(result.changed).toBe(true)
    expect(result.preset.version).toBe('1.2.0')
  })

  it('plans a route without touching any preset', () => {
    expect(planPresetMigrations(1, 3, CATALOG).map((step) => step.id)).toEqual([
      'flow:1→2',
      'flow:2→3',
    ])
    expect(planPresetMigrations(2, 2, CATALOG)).toEqual([])
  })
})

describe('M6-02 refusals are classified, not guessed', () => {
  it('rejects an unparseable source version with UNKNOWN_VERSION', () => {
    expect(codeOf(() => migratePreset(preset({ version: 'v1' }), '2', CATALOG))).toBe(
      'UNKNOWN_VERSION',
    )
    expect(codeOf(() => migratePreset(preset({ version: '' }), '2', CATALOG))).toBe(
      'UNKNOWN_VERSION',
    )
    expect(
      codeOf(() =>
        migratePreset(preset({ version: undefined as unknown as string }), '2', CATALOG),
      ),
    ).toBe('UNKNOWN_VERSION')
  })

  it('rejects a meaningless target with INVALID_TARGET', () => {
    for (const target of ['', '  ', 'x', 'latest', '1.x', '^2.0.0', '2.0']) {
      expect(codeOf(() => migratePreset(preset(), target, CATALOG))).toBe('INVALID_TARGET')
    }
  })

  it('rejects a downgrade with DOWNGRADE_UNSUPPORTED', () => {
    expect(codeOf(() => migratePreset(preset(), '0', CATALOG))).toBe('DOWNGRADE_UNSUPPORTED')
    expect(codeOf(() => migratePreset(preset({ version: '3.0.0' }), '2.0.0', CATALOG))).toBe(
      'DOWNGRADE_UNSUPPORTED',
    )
  })

  it('rejects a missing intermediate hop with NO_MIGRATION_PATH (never a silent jump)', () => {
    const onlyOneHop = createPresetMigrationCatalog([STEP_1_TO_2])
    expect(codeOf(() => migratePreset(preset(), '3', onlyOneHop))).toBe('NO_MIGRATION_PATH')
    expect(codeOf(() => migratePreset(preset(), '2', EMPTY_PRESET_MIGRATIONS))).toBe(
      'NO_MIGRATION_PATH',
    )
  })

  it('rejects a hop that overshoots the requested major', () => {
    const jumper = createPresetMigrationCatalog([{ ...STEP_1_TO_2, to: 5 }])
    expect(codeOf(() => migratePreset(preset(), '3', jumper))).toBe('NO_MIGRATION_PATH')
  })

  it('rejects two migrations leaving the same major with DUPLICATE_MIGRATION', () => {
    expect(
      codeOf(() => createPresetMigrationCatalog([STEP_1_TO_2, { ...STEP_1_TO_2, id: 'other' }])),
    ).toBe('DUPLICATE_MIGRATION')
  })

  it('rejects a non-advancing hop with NON_ASCENDING_MIGRATION', () => {
    expect(codeOf(() => createPresetMigrationCatalog([{ ...STEP_1_TO_2, to: 1 }]))).toBe(
      'NON_ASCENDING_MIGRATION',
    )
    expect(codeOf(() => createPresetMigrationCatalog([{ ...STEP_1_TO_2, from: 2, to: 1 }]))).toBe(
      'NON_ASCENDING_MIGRATION',
    )
  })

  it('wraps a throwing step as MIGRATION_STEP_FAILED, keeping the step id and cause', () => {
    const boom = new Error('shape validator exploded')
    const failing = createPresetMigrationCatalog([
      {
        id: 'flow:1→2(broken)',
        from: 1,
        to: 2,
        migrate() {
          throw boom
        },
      },
    ])
    let captured: unknown = null
    try {
      migratePreset(preset(), '2', failing)
    } catch (error) {
      captured = error
    }
    expect(captured).toBeInstanceOf(PresetMigrationError)
    const error = captured as PresetMigrationError
    expect(error.code).toBe('MIGRATION_STEP_FAILED')
    expect(error.details.stepId).toBe('flow:1→2(broken)')
    expect(error.details.presetId).toBe('flow')
    expect(error.details.cause).toBe(boom)
  })

  it('refuses a step that returns a non-object', () => {
    const broken = createPresetMigrationCatalog([
      {
        id: 'bad:1→2',
        from: 1,
        to: 2,
        migrate: (() => null) as unknown as PresetMigration['migrate'],
      },
    ])
    expect(codeOf(() => migratePreset(preset(), '2', broken))).toBe('MIGRATION_STEP_FAILED')
  })

  it('lets a migration error thrown by a step pass through unrewrapped', () => {
    const odd = createPresetMigrationCatalog([
      {
        id: 'odd:1→2',
        from: 1,
        to: 2,
        migrate() {
          throw new PresetMigrationError('UNKNOWN_VERSION', 'inner refusal')
        },
      },
    ])
    expect(codeOf(() => migratePreset(preset(), '2', odd))).toBe('UNKNOWN_VERSION')
  })
})

describe('M6-02 catalog and probe helpers', () => {
  it('defaults to the empty catalog (nothing has diverged yet)', () => {
    expect(EMPTY_PRESET_MIGRATIONS.steps).toEqual([])
    expect(canMigratePreset(preset(), '1')).toBe(true)
    expect(canMigratePreset(preset(), '2')).toBe(false)
    expect(canMigratePreset(preset({ version: 'nonsense' }), '2', CATALOG)).toBe(false)
  })

  it('freezes the catalog it builds', () => {
    expect(Object.isFrozen(CATALOG)).toBe(true)
    expect(Object.isFrozen(CATALOG.steps)).toBe(true)
  })

  it('rejects a non-integer major pair at catalog build time', () => {
    expect(
      codeOf(() =>
        createPresetMigrationCatalog([{ ...STEP_1_TO_2, from: 1.5, to: 2, id: 'fractional' }]),
      ),
    ).toBe('INVALID_TARGET')
  })
})

describe('M6-02 clonePresetData', () => {
  it('copies deeply and preserves undefined-valued members (no JSON round-trip)', () => {
    const source = preset({ responsive: { breakpoints: { wide: { count: 20 }, narrow: {} } } })
    const copy = clonePresetData(source)
    expect(copy).toEqual(source)
    expect(copy).not.toBe(source)
    expect(copy.responsive?.breakpoints).not.toBe(source.responsive?.breakpoints)
    expect(copy.responsive?.breakpoints?.wide).not.toBe(source.responsive?.breakpoints?.wide)
    expect(copy.semantic).not.toBe(source.semantic)
  })

  it('mutating the copy leaves the source pristine', () => {
    const source = preset()
    const copy = clonePresetData(source)
    if (copy.geometry) copy.geometry.count = 999
    copy.metadata?.tags?.push('tampered')
    expect(source.geometry?.count).toBe(15)
    expect(source.metadata?.tags).toEqual(['flow', 'ribbon'])
  })
})
