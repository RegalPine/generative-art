/**
 * M6-01 — Extension contract types: vocabulary, manifest validation, read-copy discipline.
 *
 * Two invariants carry the AC-001 evidence here:
 *  1. `assertManifest` refuses every malformed descriptor with a *classified* reason code
 *     (tests assert `error.reason`, never the message text).
 *  2. GAQ-07 §7.3 "Registry 查询结果不得暴露内部可变对象" — a manifest handed to a caller
 *     must be an independent, frozen copy, so mutating what you got back cannot corrupt
 *     what the registry stores. Proven below against a stand-in registry view built from
 *     `copyManifest`; Step 4 proves it again against the real `ExtensionRegistry`.
 */

import { describe, it, expect } from 'vitest'
import {
  EXTENSION_KINDS,
  SEMVER_EXACT,
  STABILITIES,
  assertDescriptor,
  assertManifest,
  copyManifest,
  descriptorToManifest,
  freezeManifest,
  isExtensionKind,
  isManifestLike,
  isStability,
  isVersionRange,
} from './types'
import type {
  ExtensionDependency,
  ExtensionDescriptor,
  ExtensionManifest,
  ExtensionRegistryView,
  ExtensionState,
} from './types'
import { extensionErrorReason } from './errors'

const VALID: ExtensionManifest = {
  id: 'motion.orbit-swarm',
  kind: 'motion',
  version: '1.2.0',
  stability: 'verified',
  capabilities: ['motion.operator.orbit'],
  dependencies: [{ id: 'preset.base', versionRange: '>=1.0.0 <2.0.0', optional: false }],
  apiVersion: '1',
  engines: '>=0.1.0',
}

/** Fresh clone of `VALID` so mutations in one case cannot bleed into another. */
function manifestWith(overrides: Partial<ExtensionManifest>): ExtensionManifest {
  return { ...VALID, ...overrides }
}

/** Run `body`, returning the extension error reason it threw (or `null`). */
function reasonOf(body: () => void): string | null {
  try {
    body()
  } catch (error) {
    return extensionErrorReason(error)
  }
  return null
}

describe('M6-01 kind and stability vocabularies (GAQ-07 §5.4, ADR-IMP-015 §5)', () => {
  it('exposes the six hostable extension families, no more', () => {
    expect([...EXTENSION_KINDS]).toEqual([
      'preset',
      'geometry',
      'field',
      'motion',
      'material',
      'plugin',
    ])
  })

  it('narrows kinds with a guard that rejects look-alikes', () => {
    for (const kind of EXTENSION_KINDS) {
      expect(isExtensionKind(kind)).toBe(true)
    }
    expect(isExtensionKind('renderer')).toBe(false)
    expect(isExtensionKind('PRESET')).toBe(false)
    expect(isExtensionKind(7)).toBe(false)
  })

  it('keeps stability at exactly two grades', () => {
    expect([...STABILITIES]).toEqual(['verified', 'experimental'])
    expect(isStability('verified')).toBe(true)
    expect(isStability('deprecated')).toBe(false)
  })

  it('pins the exact-version pattern to major.minor.patch', () => {
    expect(SEMVER_EXACT.test('1.2.0')).toBe(true)
    expect(SEMVER_EXACT.test('v1.2.0')).toBe(false)
    expect(SEMVER_EXACT.test('1.2')).toBe(false)
    expect(SEMVER_EXACT.test('1.2.0-beta.1')).toBe(false)
  })
})

describe('M6-01 assertManifest (GAQ-07 §7.3)', () => {
  it('accepts a well-formed manifest', () => {
    expect(() => assertManifest(VALID)).not.toThrow()
    expect(() => assertManifest(manifestWith({ dependencies: undefined }))).not.toThrow()
    expect(() => assertManifest(manifestWith({ stability: 'experimental' }))).not.toThrow()
  })

  it('refuses a blank id with INVALID_DESCRIPTOR', () => {
    expect(reasonOf(() => assertManifest(manifestWith({ id: '   ' })))).toBe('INVALID_DESCRIPTOR')
    expect(reasonOf(() => assertManifest(manifestWith({ id: '' })))).toBe('INVALID_DESCRIPTOR')
  })

  it('refuses an unknown kind with INVALID_DESCRIPTOR', () => {
    const hostile = { ...VALID, kind: 'shader' } as unknown as ExtensionManifest
    expect(reasonOf(() => assertManifest(hostile))).toBe('INVALID_DESCRIPTOR')
  })

  it.each(['1.2', 'v1.2.0', '', 'latest'])(
    'refuses version "%s" with INVALID_DESCRIPTOR',
    (version) => {
      expect(reasonOf(() => assertManifest(manifestWith({ version })))).toBe('INVALID_DESCRIPTOR')
    },
  )

  it('refuses an unknown stability with INVALID_DESCRIPTOR', () => {
    const hostile = { ...VALID, stability: 'stable' } as unknown as ExtensionManifest
    expect(reasonOf(() => assertManifest(hostile))).toBe('INVALID_DESCRIPTOR')
  })

  it('refuses an empty capability list with CONTRACT_VIOLATION', () => {
    expect(reasonOf(() => assertManifest(manifestWith({ capabilities: [] })))).toBe(
      'CONTRACT_VIOLATION',
    )
  })

  it('refuses a blank capability token with CONTRACT_VIOLATION', () => {
    expect(reasonOf(() => assertManifest(manifestWith({ capabilities: ['ok', '  '] })))).toBe(
      'CONTRACT_VIOLATION',
    )
  })

  it('refuses a duplicated capability with CONTRACT_VIOLATION', () => {
    expect(
      reasonOf(() => assertManifest(manifestWith({ capabilities: ['a.b', 'c.d', 'a.b'] }))),
    ).toBe('CONTRACT_VIOLATION')
  })

  it('refuses a self-dependency with CYCLIC_DEPENDENCY (caught at intake, not at resolve)', () => {
    expect(
      reasonOf(() =>
        assertManifest(manifestWith({ dependencies: [{ id: VALID.id, versionRange: '>=1.0.0' }] })),
      ),
    ).toBe('CYCLIC_DEPENDENCY')
  })

  it('refuses a blank dependency id with CONTRACT_VIOLATION', () => {
    expect(
      reasonOf(() =>
        assertManifest(manifestWith({ dependencies: [{ id: '', versionRange: '1' }] })),
      ),
    ).toBe('CONTRACT_VIOLATION')
  })

  it.each(['', '   ', 'abc', '>=x', '>= 1.0.0', '~', '1.2.0 || '])(
    'refuses dependency range "%s" with INVALID_DESCRIPTOR',
    (versionRange) => {
      expect(
        reasonOf(() =>
          assertManifest(manifestWith({ dependencies: [{ id: 'preset.base', versionRange }] })),
        ),
      ).toBe('INVALID_DESCRIPTOR')
    },
  )
})

describe('M6-01 version range shape test', () => {
  it.each([
    '*',
    '1',
    '1.2',
    '1.2.3',
    '^1.2.3',
    '~1.2.3',
    '>=1.0.0',
    '>1.0.0',
    '<=2.0.0',
    '<2.0.0',
    '=1.2.3',
    '>=1.0.0 <2.0.0',
    '1.2.x',
  ])('accepts the range form %s', (range) => {
    expect(isVersionRange(range)).toBe(true)
  })

  it.each(['', ' ', 'x.y.z', '>= x', 'latest', '1.2.0 abc', '1..2', '>=1.2.0 <'])(
    'rejects the range form "%s"',
    (range) => {
      expect(isVersionRange(range)).toBe(false)
    },
  )

  it('is a shape gate only: a well-formed but unsatisfiable range still passes', () => {
    // `1.2.0 3.0.0` is an intersection that nothing can satisfy. Deciding that is the
    // resolver's job (Step 4 reports VERSION_INCOMPATIBLE); intake must not guess.
    expect(isVersionRange('1.2.0 3.0.0')).toBe(true)
  })

  it('rejects non-strings without throwing', () => {
    expect(isVersionRange(undefined)).toBe(false)
    expect(isVersionRange(12)).toBe(false)
  })
})

describe('M6-01 spec §6.3 descriptor bridge', () => {
  const descriptor: ExtensionDescriptor = {
    extensionId: 'geometry.lissajous',
    extensionType: 'geometry',
    version: '0.3.1',
    apiVersion: '1',
    capabilities: ['geometry.primitive.lissajous'],
    dependencies: ['preset.base@>=1.0.0 <2.0.0', 'motion.orbit-swarm'],
  }

  it('promotes a conforming descriptor into a validated manifest', () => {
    const manifest = descriptorToManifest(descriptor)
    expect(manifest.id).toBe('geometry.lissajous')
    expect(manifest.kind).toBe('geometry')
    expect(manifest.version).toBe('0.3.1')
    expect(manifest.dependencies).toEqual([
      { id: 'preset.base', versionRange: '>=1.0.0 <2.0.0', optional: false },
      { id: 'motion.orbit-swarm', versionRange: '*', optional: false },
    ])
  })

  it('defaults an undeclared stability to the honest experimental grade', () => {
    expect(descriptorToManifest(descriptor).stability).toBe('experimental')
    expect(descriptorToManifest({ ...descriptor, stability: 'verified' }).stability).toBe(
      'verified',
    )
  })

  it('routes an unknown extensionType into the generic plugin family', () => {
    expect(descriptorToManifest({ ...descriptor, extensionType: 'renderer' }).kind).toBe('plugin')
  })

  it('refuses a malformed descriptor with INVALID_DESCRIPTOR before any indexing', () => {
    expect(reasonOf(() => descriptorToManifest({ ...descriptor, extensionId: '  ' }))).toBe(
      'INVALID_DESCRIPTOR',
    )
    expect(reasonOf(() => descriptorToManifest({ ...descriptor, version: '0.3' }))).toBe(
      'INVALID_DESCRIPTOR',
    )
    expect(
      reasonOf(() =>
        descriptorToManifest({ ...descriptor, capabilities: undefined as unknown as string[] }),
      ),
    ).toBe('INVALID_DESCRIPTOR')
    expect(reasonOf(() => assertDescriptor(undefined as unknown as ExtensionDescriptor))).toBe(
      'INVALID_DESCRIPTOR',
    )
  })

  it('refuses a blank or id-less dependency entry with CONTRACT_VIOLATION', () => {
    expect(reasonOf(() => descriptorToManifest({ ...descriptor, dependencies: [''] }))).toBe(
      'CONTRACT_VIOLATION',
    )
    expect(
      reasonOf(() => descriptorToManifest({ ...descriptor, dependencies: ['@>=1.0.0'] })),
    ).toBe('CONTRACT_VIOLATION')
  })
})

describe('M6-01 copyManifest / freezeManifest (GAQ-07 §7.3 no-leak rule)', () => {
  it('returns an equal but structurally independent manifest', () => {
    const copy = copyManifest(VALID)
    expect(copy).toEqual(VALID)
    expect(copy).not.toBe(VALID)
    expect(copy.capabilities).not.toBe(VALID.capabilities)
    expect(copy.dependencies).not.toBe(VALID.dependencies)
  })

  it('freezes the copy so neither fields nor nested arrays can be written', () => {
    const copy = copyManifest(VALID)
    expect(Object.isFrozen(copy)).toBe(true)
    expect(Object.isFrozen(copy.capabilities)).toBe(true)
    expect(Object.isFrozen(copy.dependencies)).toBe(true)
    expect(() => {
      ;(copy as { id: string }).id = 'tampered'
    }).toThrow(TypeError)
  })

  it('survives a hostile caller: mutating the returned arrays leaves the source untouched', () => {
    const stored = manifestWith({
      capabilities: ['a', 'b'],
      dependencies: [{ id: 'preset.base', versionRange: '^1.0.0' }],
    })
    const handedOut = copyManifest(stored)

    const capabilities = handedOut.capabilities as unknown as string[]
    const dependencies = (handedOut.dependencies ?? []) as unknown as ExtensionDependency[]
    expect(() => capabilities.push('injected')).toThrow(TypeError)
    expect(() => {
      dependencies[0] = { id: 'forged', versionRange: '*' }
    }).toThrow(TypeError)

    expect(stored.capabilities).toEqual(['a', 'b'])
    expect(stored.dependencies).toEqual([{ id: 'preset.base', versionRange: '^1.0.0' }])
  })

  it('adds empty arrays for omitted optional members so copies are uniform', () => {
    const copy = copyManifest(manifestWith({ dependencies: undefined }))
    expect(copy.dependencies).toEqual([])
  })

  it('freezeManifest seals an authored manifest in place', () => {
    const authored = freezeManifest(
      manifestWith({
        capabilities: ['a'],
        dependencies: [{ id: 'preset.base', versionRange: '1' }],
      }),
    )
    expect(Object.isFrozen(authored)).toBe(true)
    expect(Object.isFrozen(authored.capabilities)).toBe(true)
  })
})

describe('M6-01 registry view contract (AC-001 read side)', () => {
  /** Minimal view built exactly the way Step 4's registry must build results. */
  function fakeView(stored: readonly ExtensionManifest[]): ExtensionRegistryView {
    const state = new Map<string, ExtensionState>(stored.map((entry) => [entry.id, 'resolved']))
    return {
      get: (id) => {
        const hit = stored.find((entry) => entry.id === id)
        return hit ? copyManifest(hit) : undefined
      },
      findByCapability: (capability) =>
        stored.filter((entry) => entry.capabilities.includes(capability)).map(copyManifest),
      list: () => stored.map(copyManifest),
      stateOf: (id) => state.get(id),
    }
  }

  const stored = [
    VALID,
    manifestWith({
      id: 'material.foil',
      kind: 'material',
      capabilities: ['material.finish.foil'],
      dependencies: undefined,
    }),
  ]

  it('findByCapability returns copies, never the stored objects', () => {
    const view = fakeView(stored)
    const hits = view.findByCapability('motion.operator.orbit')
    expect(hits.map((entry) => entry.id)).toEqual(['motion.orbit-swarm'])
    expect(hits[0]).not.toBe(stored[0])
    expect(Object.isFrozen(hits[0] as unknown as object)).toBe(true)
  })

  it('mutating a query result cannot pollute the source (re-query is pristine)', () => {
    const view = fakeView(stored)
    const first = view.get(VALID.id) as ExtensionManifest
    expect(() => {
      ;(first.capabilities as string[]).push('injected')
    }).toThrow(TypeError)
    expect(view.get(VALID.id)?.capabilities).toEqual(['motion.operator.orbit'])
    expect(view.list()).toHaveLength(2)
  })

  it('stateOf exposes lifecycle without exposing internals', () => {
    expect(fakeView(stored).stateOf(VALID.id)).toBe('resolved')
    expect(fakeView(stored).stateOf('nope')).toBeUndefined()
  })
})

describe('M6-01 isManifestLike (degrade, do not throw)', () => {
  it('recognises conforming shapes and refuses junk without throwing', () => {
    expect(isManifestLike(VALID)).toBe(true)
    expect(isManifestLike(copyManifest(VALID))).toBe(true)
    expect(isManifestLike(null)).toBe(false)
    expect(isManifestLike('motion.orbit-swarm')).toBe(false)
    expect(isManifestLike({ ...VALID, kind: 'shader' })).toBe(false)
    expect(isManifestLike({ ...VALID, stability: 'stable' })).toBe(false)
    expect(isManifestLike({ ...VALID, capabilities: 'motion.operator.orbit' })).toBe(false)
  })
})
