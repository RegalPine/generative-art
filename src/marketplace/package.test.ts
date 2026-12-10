/**
 * M6-07 — Package encode/decode: round-trip fidelity, determinism, and the hostile-manifest gauntlet.
 *
 * The plan's requirement is blunt: **未知 layer / 超 range ⇒ 拒绝**. This file therefore spends
 * most of its length trying to smuggle bad things past the decoder, and asserts the exact refusal
 * `code` for each. The remaining cases are the two properties an importer actually needs: the
 * decoded document is structurally equal to what was exported and shares **no references** with it,
 * and adoption writes only into a registry the caller hands over.
 */

import { describe, it, expect } from 'vitest'
import {
  DEFAULT_PACKAGE_LIMITS,
  PACKAGE_FORMAT_VERSION,
  PACKAGE_LAYERS,
  PresetPackageError,
  assertPackagePath,
  decodePresetPackage,
  encodePresetPackage,
  layerOfPath,
  packageChecksum,
  presetPackageErrorCode,
} from './package'
import type { DecodePackageOptions, PresetPackageEnvelope } from './package'
import { presetContentHash } from './repository'
import { createPresetMigrationCatalog } from '../preset/migration'
import type { PresetRegistry, PresetSchema } from '../preset/types'
import { presetRegistry } from '../preset/registry'

const PRESET_BASELINE = 60
const ENGINE = { engineVersion: '1.4.0' }

function goodEnvelope(): PresetPackageEnvelope {
  return {
    manifest: {
      packageFormatVersion: PACKAGE_FORMAT_VERSION,
      packageId: 'pkg-flow-a',
      presetId: 'flow-a',
      presetVersion: '1.0.0',
      schemaVersion: 'preset/1',
      engineVersionRange: '>=1.0.0',
      files: [],
      dependencies: [{ presetId: 'core', versionRange: '^1.0.0', optional: true }],
    },
    preset: {
      id: 'flow-a',
      version: '1.0.0',
      geometry: { type: 'curve', count: 120 },
      metadata: { name: 'Flow A', description: 'Fixture package', tags: ['flow', 'curve'] },
      semantic: { density: 0.4 },
    },
    resources: { 'palette.json': JSON.stringify({ stops: ['#ffffff', '#000000'] }) },
    previews: { 'thumbnail.txt': 'preview-bytes' },
  }
}

/** Encode a valid package, then hand the parsed document to `mutate` and re-serialize it. */
function forged(mutate: (doc: Record<string, unknown>) => void): string {
  const text = encodePresetPackage(goodEnvelope())
  const doc = JSON.parse(text) as Record<string, unknown>
  mutate(doc)
  return JSON.stringify(doc)
}

/**
 * Tamper with `preset.json` **and** re-seal its manifest entry, so the integrity gate is satisfied
 * and only payload validation can refuse the package. The encoded document is already key-sorted,
 * and re-sorting a sorted object is a no-op, so `JSON.stringify(doc.preset)` reproduces the exact
 * bytes the encoder checksums.
 */
function resealed(mutate: (doc: Record<string, unknown>) => void): string {
  const doc = JSON.parse(encodePresetPackage(goodEnvelope())) as Record<string, unknown>
  mutate(doc)
  const manifest = doc.manifest as {
    files: { path: string; size?: number; checksum: string }[]
  }
  const entry = manifest.files.find((file) => file.path === 'preset.json')
  if (!entry) throw new Error('fixture lost preset.json')
  const content = JSON.stringify(doc.preset)
  entry.size = content.length
  entry.checksum = packageChecksum(content)
  return JSON.stringify(doc)
}

function decodeCode(text: string, options: Partial<DecodePackageOptions> = {}): string | null {
  try {
    decodePresetPackage(text, { ...ENGINE, ...options })
  } catch (error) {
    if (!(error instanceof PresetPackageError)) return `unexpected:${String(error)}`
    return presetPackageErrorCode(error)
  }
  return null
}

function encodeCode(
  envelope: PresetPackageEnvelope,
  options?: Parameters<typeof encodePresetPackage>[1],
): string | null {
  try {
    encodePresetPackage(envelope, options)
  } catch (error) {
    return presetPackageErrorCode(error)
  }
  return null
}

function fakeRegistry(): PresetRegistry & { stored: PresetSchema[] } {
  const stored: PresetSchema[] = []
  return {
    stored,
    register(preset) {
      stored.push(preset)
    },
    unregister(id) {
      const index = stored.findIndex((entry) => entry.id === id)
      if (index >= 0) stored.splice(index, 1)
    },
    get(id) {
      return stored.find((entry) => entry.id === id)
    },
    getAll() {
      return stored
    },
    has(id) {
      return stored.some((entry) => entry.id === id)
    },
  }
}

describe('M6-07 package layers and path rules (§7.2, §7.5)', () => {
  it('maps the five container directories and nothing else', () => {
    expect(PACKAGE_LAYERS).toHaveLength(5)
    expect(layerOfPath('manifest.json')).toBe('manifest')
    expect(layerOfPath('preset.json')).toBe('preset')
    expect(layerOfPath('resources/palettes/p.json')).toBe('resources')
    expect(layerOfPath('previews/thumbnail.png')).toBe('previews')
    expect(layerOfPath('integrity/checksums.json')).toBe('integrity')
    // A bare directory name is not a file, and anything outside the five layers is unknown.
    expect(layerOfPath('resources')).toBeNull()
    expect(layerOfPath('secrets/x.txt')).toBeNull()
    expect(layerOfPath('vendor/lib.json')).toBeNull()
  })

  it('refuses absolute, escaped and dot-laden paths', () => {
    expect(() => assertPackagePath('/etc/passwd')).toThrowError(PresetPackageError)
    expect(presetPackageErrorCode(caught(() => assertPackagePath('/etc/passwd')))).toBe(
      'PATH_ABSOLUTE',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('https://x/y')))).toBe(
      'PATH_ABSOLUTE',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('..\\escape.png')))).toBe(
      'PATH_ABSOLUTE',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('../up.png')))).toBe(
      'PATH_TRAVERSAL',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('resources/./a.png')))).toBe(
      'MANIFEST_INVALID',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('resources//a.png')))).toBe(
      'MANIFEST_INVALID',
    )
    expect(presetPackageErrorCode(caught(() => assertPackagePath('')))).toBe('MANIFEST_INVALID')
    expect(() => assertPackagePath('resources/a.png')).not.toThrow()
  })

  it('reports the depth and layer violations separately', () => {
    const deep = 'resources/a/b/c/d/e.png'
    expect(presetPackageErrorCode(caught(() => assertPackagePath(deep)))).toBe('DEPTH_EXCEEDED')
    expect(presetPackageErrorCode(caught(() => assertPackagePath('vendor/x.json')))).toBe(
      'UNKNOWN_LAYER',
    )
    // A host may raise the depth budget; the rule is host-configurable (§7.6).
    expect(() => assertPackagePath(deep, { ...DEFAULT_PACKAGE_LIMITS, maxDepth: 7 })).not.toThrow()
  })
})

function caught(body: () => void): unknown {
  try {
    body()
  } catch (error) {
    return error
  }
  return null
}

describe('M6-07 encode/decode round-trip (§7.3, §7.7, §7.8)', () => {
  it('seals the manifest from the real contents and reads them back identically', () => {
    const text = encodePresetPackage(goodEnvelope())
    const decoded = decodePresetPackage(text, ENGINE)
    expect(decoded.preset).toEqual(goodEnvelope().preset)
    expect(decoded.resources).toEqual({
      'palette.json': goodEnvelope().resources?.['palette.json'],
    })
    expect(decoded.manifest.files.map((entry) => entry.path)).toEqual([
      'preset.json',
      'previews/thumbnail.txt',
      'resources/palette.json',
    ])
    expect(decoded.manifest.files.every((entry) => entry.checksum.length === 8)).toBe(true)
    expect(decoded.manifest.files.find((entry) => entry.path === 'preset.json')?.required).toBe(
      true,
    )
    expect(decoded.appliedMigrations).toEqual([])
    // A manifest never carries its own checksum (§7.7 asks the listed files to agree).
    expect(decoded.manifest.files.some((entry) => entry.path === 'manifest.json')).toBe(false)
  })

  it('is deterministic: identical content encodes byte-for-byte the same, twice, in any key order', () => {
    const first = encodePresetPackage(goodEnvelope())
    const second = encodePresetPackage(goodEnvelope())
    expect(second).toBe(first)
    // Same information, top-level keys written in the opposite order: the decoder reads fields, not
    // positions, so the document stays acceptable even though its bytes differ.
    const reordered = JSON.parse(first) as Record<string, unknown>
    const flipped = JSON.stringify({
      resources: reordered.resources,
      previews: reordered.previews,
      preset: reordered.preset,
      manifest: reordered.manifest,
    })
    expect(flipped).not.toBe(first)
    expect(decodeCode(flipped)).toBeNull()
    const reshuffled: PresetPackageEnvelope = {
      ...goodEnvelope(),
      preset: JSON.parse(
        JSON.stringify({
          metadata: { tags: ['flow', 'curve'], description: 'Fixture package', name: 'Flow A' },
          semantic: { density: 0.4 },
          geometry: { count: 120, type: 'curve' },
          version: '1.0.0',
          id: 'flow-a',
        }),
      ) as PresetSchema,
    }
    expect(encodePresetPackage(reshuffled)).toBe(first)
    expect(packageChecksum(first)).toBe(packageChecksum(encodePresetPackage(reshuffled)))
  })

  it('shares no references with its sources, in either direction', () => {
    const resources: Record<string, string> = {
      'palette.json': goodEnvelope().resources!['palette.json']!,
    }
    const envelope: PresetPackageEnvelope = { ...goodEnvelope(), resources }
    const text = encodePresetPackage(envelope)
    // Tampering with the sources after encoding must not reach the decoded document.
    ;(envelope.preset.geometry as unknown as { count: number }).count = 9_999
    resources['palette.json'] = 'tampered'

    const decoded = decodePresetPackage(text, ENGINE)
    expect((decoded.preset.geometry as unknown as { count: number }).count).toBe(120)
    expect(decoded.resources['palette.json']).not.toBe('tampered')

    const again = decodePresetPackage(text, ENGINE)
    ;(decoded.preset.metadata as { name: string }).name = 'mutated in place'
    expect(again.preset.metadata?.name).toBe('Flow A')
    expect(again.preset).not.toBe(decoded.preset)
    expect(decoded.packageHash).toBe(packageChecksum(text))
    expect(decoded.contentHash).toBe(presetContentHash(again.preset))
  })

  it('adopts only into the registry the caller supplies — the global one stays at 60', () => {
    const text = encodePresetPackage(goodEnvelope())
    const decoded = decodePresetPackage(text, ENGINE)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
    expect(presetRegistry.has('flow-a')).toBe(false)

    const target = fakeRegistry()
    expect(decoded.adoptInto(target)).toBe(1)
    expect(target.stored).toHaveLength(1)
    expect(presetRegistry.list()).toHaveLength(PRESET_BASELINE)
    expect(presetRegistry.has('flow-a')).toBe(false)

    // Adopting again hands over a fresh copy, so two registries can never alias one preset.
    const other = fakeRegistry()
    decoded.adoptInto(other)
    expect(other.stored[0]).not.toBe(target.stored[0])
    expect(other.stored[0]).toEqual(target.stored[0])
  })

  it('migrates on the way in when the host asks for a target major', () => {
    const catalog = createPresetMigrationCatalog([
      {
        id: 'flow:1→2',
        from: 1,
        to: 2,
        migrate: (input) => ({ ...input, version: '2.0.0', semantic: { density: 0.9 } }),
      },
    ])
    const decoded = decodePresetPackage(encodePresetPackage(goodEnvelope()), {
      ...ENGINE,
      targetMajor: 2,
      migrations: catalog,
    })
    expect(decoded.appliedMigrations).toEqual(['flow:1→2'])
    expect(decoded.preset.version).toBe('2.0.0')
    expect(decoded.preset.semantic?.density).toBe(0.9)
    // The manifest still describes the shipped version — the gap is reported, not hidden.
    expect(decoded.manifest.presetVersion).toBe('1.0.0')
  })

  it('refuses to migrate without a path, rather than guessing', () => {
    expect(decodeCode(encodePresetPackage(goodEnvelope()), { targetMajor: 3 })).toBe(
      'MIGRATION_FAILED',
    )
    // The migration's own code survives the translation, so a refusal is still diagnosable.
    try {
      decodePresetPackage(encodePresetPackage(goodEnvelope()), { ...ENGINE, targetMajor: 3 })
    } catch (error) {
      expect(error).toBeInstanceOf(PresetPackageError)
      expect((error as PresetPackageError).details).toEqual({
        targetMajor: 3,
        reason: 'NO_MIGRATION_PATH',
      })
    }
  })
})

describe('M6-07 hostile packages are refused, one code each', () => {
  it('rejects a traversal, an unknown layer claim and a duplicate path', () => {
    expect(
      decodeCode(
        forged((doc) => {
          const resources = doc.resources as Record<string, string>
          resources['../../escape.png'] = 'payload'
        }),
      ),
    ).toBe('PATH_TRAVERSAL')

    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { files: { layer: string }[] }
          manifest.files[0]!.layer = 'secrets'
        }),
      ),
    ).toBe('UNKNOWN_LAYER')

    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { files: unknown[] }
          manifest.files.push(manifest.files[0])
        }),
      ),
    ).toBe('PATH_DUPLICATE')

    expect(
      decodeCode(
        forged((doc) => {
          const resources = doc.resources as Record<string, string>
          resources['PALETTE.JSON'] = 'collides after case folding'
        }),
      ),
    ).toBe('PATH_CASE_CONFLICT')
  })

  it('rejects tampered bytes, an absent required file and a mismatched identity', () => {
    // Same length on purpose: the size gate must not be what catches this.
    expect(
      decodeCode(
        forged((doc) => {
          const preset = doc.preset as { semantic: { density: number } }
          preset.semantic.density = 0.9
        }),
      ),
    ).toBe('CHECKSUM_MISMATCH')

    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { files: unknown[] }
          manifest.files.push({
            path: 'resources/absent.png',
            mediaType: 'image/png',
            size: 10,
            checksum: 'deadbeef',
            required: true,
            layer: 'resources',
          })
        }),
      ),
    ).toBe('MISSING_REQUIRED_FILE')

    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { presetId: string }
          manifest.presetId = 'someone-elses-preset'
        }),
      ),
    ).toBe('MANIFEST_INVALID')
  })

  it('rejects a manifest that is not shaped like a manifest', () => {
    expect(
      decodeCode(
        forged((doc) => {
          delete (doc.manifest as { dependencies?: unknown }).dependencies
        }),
      ),
    ).toBe('MANIFEST_INVALID')

    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { files: { checksum?: string }[] }
          delete manifest.files[0]!.checksum
        }),
      ),
    ).toBe('MANIFEST_INVALID')

    expect(decodeCode('{"manifest":{"files":[]}}')).toBe('MANIFEST_INVALID')
    expect(decodeCode('[]')).toBe('MANIFEST_INVALID')
    expect(decodeCode('not json at all')).toBe('MALFORMED_JSON')
    expect(decodeCode('{"manifest":1,"preset":2,"files":[]}')).toBe('MANIFEST_INVALID')
  })

  it('rejects an unsupported format and an engine range the host does not meet', () => {
    expect(
      decodeCode(
        forged((doc) => {
          ;(doc.manifest as { packageFormatVersion: string }).packageFormatVersion = 'gapreset/0'
        }),
      ),
    ).toBe('FORMAT_UNSUPPORTED')

    // `^9.0.0` describes an engine this repository does not run: refused, not "best effort".
    const text = forged((doc) => {
      ;(doc.manifest as { engineVersionRange: string }).engineVersionRange = '^9.0.0'
    })
    expect(decodeCode(text)).toBe('ENGINE_RANGE_UNSUPPORTED')
    // A host far enough ahead accepts the very same package, so the gate is a range test and not a
    // denylist on the version string.
    expect(decodeCode(text, { engineVersion: '9.1.0' })).toBeNull()
    expect(decodeCode(text, { engineVersion: '1.0.0' })).toBe('ENGINE_RANGE_UNSUPPORTED')
  })

  it('rejects a package that exceeds the host budget (§7.6)', () => {
    const text = encodePresetPackage(goodEnvelope())
    expect(decodeCode(text, { limits: { maxFiles: 2 } })).toBe('TOO_MANY_FILES')
    expect(decodeCode(text, { limits: { maxFileBytes: 12 } })).toBe('FILE_TOO_LARGE')
    expect(decodeCode(text, { limits: { maxTotalBytes: 64 } })).toBe('PACKAGE_TOO_LARGE')
    expect(decodeCode(text, { limits: { maxDepth: 1 } })).toBe('DEPTH_EXCEEDED')
    // Encoding side enforces the same budget, so a host cannot build what it cannot read.
    expect(encodeCode({ ...goodEnvelope(), preset: { id: '', version: '1.0.0' } })).toBe(
      'INVALID_PRESET',
    )
    expect(
      encodeCode({
        ...goodEnvelope(),
        resources: { '../../out.png': 'nope' },
      }),
    ).toBe('PATH_TRAVERSAL')
    expect(
      encodeCode(
        {
          ...goodEnvelope(),
          preset: { id: 'huge', version: '1.0.0', metadata: { description: 'z'.repeat(70_000) } },
        },
        { limits: { maxFileBytes: 1_000 } },
      ),
    ).toBe('FILE_TOO_LARGE')
  })

  it('rejects an unparsable preset even when nothing claims a checksum', () => {
    // Re-sealed, so neither the size nor the checksum is what refuses this: only `validatePreset`
    // stands between the tampered document and adoption.
    expect(
      decodeCode(
        resealed((doc) => {
          const preset = doc.preset as { geometry: { count: number } }
          preset.geometry.count = 20_000
        }),
      ),
    ).toBe('INVALID_PRESET')
    // Same refusal when the manifest carries no inventory at all — an empty list is not a free pass.
    expect(
      decodeCode(
        forged((doc) => {
          const manifest = doc.manifest as { files: unknown[] }
          manifest.files = []
          const preset = doc.preset as { geometry: { count: number } }
          preset.geometry.count = 20_000
        }),
      ),
    ).toBe('INVALID_PRESET')
  })
})
