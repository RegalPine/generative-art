/**
 * M6-07 — Preset Package encode/decode (GAQ-07-07, `writing-block (51).md` §7).
 *
 * The spec's canonical container is ZIP with a `.gapreset` extension (§7.1). Shipping ZIP here
 * would mean a deflate dependency, which the slice's zero-new-deps ruling forbids, so this file
 * implements the **manifest and the rules** — the part that carries the security burden — over a
 * JSON envelope, and leaves the byte container to M8 packaging work. Everything §7.3–§7.7 defines
 * is enforced verbatim: manifest fields, path rules, size/count/depth limits, checksum agreement,
 * engine range, deterministic output.
 *
 * What a hostile package gets you (all refusals, never partial acceptance):
 * - `/etc/passwd` → `PATH_ABSOLUTE`, `../../x` → `PATH_TRAVERSAL`, `a/./b` → `MANIFEST_INVALID`;
 * - `resources/palette.json` next to `resources/PALETTE.JSON` → `PATH_CASE_CONFLICT`;
 * - more files / bigger files / deeper trees than the host budget → `TOO_MANY_FILES`,
 *   `FILE_TOO_LARGE`, `PACKAGE_TOO_LARGE`, `DEPTH_EXCEEDED`;
 * - a `checksum` that does not recompute → `CHECKSUM_MISMATCH`;
 * - an `engineVersionRange` the host does not satisfy → `ENGINE_RANGE_UNSUPPORTED`;
 * - a `targetMajor` the host's catalog cannot serve → `MIGRATION_FAILED` (the migration's own code
 *   rides in `details.reason`, so nothing but `PresetPackageError` ever escapes the decoder).
 *
 * Nothing in this module touches `presetRegistry`: `adoptInto(registry)` is the only write path
 * and the caller supplies the target. Copying is a hand-written recursion (`clonePresetData`) —
 * no dynamic code execution of any kind (`eval` / function-from-string) appears in this file.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { PresetRegistry, PresetSchema } from '../preset/types'
import { validatePreset } from '../preset/validation'
import { clonePresetData, migratePreset, presetMigrationErrorCode } from '../preset/migration'
import type { PresetMigrationCatalog } from '../preset/migration'
import { contentHashOf } from '../performance/cache'
import { satisfiesRange } from '../extension/semver'
import { presetContentHash } from './repository'

/** Format tag written into every manifest (§7.3 `packageFormatVersion`). */
export const PACKAGE_FORMAT_VERSION = 'gapreset/1'

/** The five directories of §7.2. Anything else is not a layer we recognise. */
export type PackageLayer = 'manifest' | 'preset' | 'resources' | 'previews' | 'integrity'

export const PACKAGE_LAYERS: readonly PackageLayer[] = Object.freeze([
  'manifest',
  'preset',
  'resources',
  'previews',
  'integrity',
])

/** §7.4 verbatim (`required`/`checksum` included) plus the derived `layer`. */
export interface PackageFileEntry {
  readonly path: string
  readonly mediaType: string
  readonly size: number
  readonly checksum: string
  readonly required: boolean
  readonly layer: PackageLayer
}

/** A package-level dependency on another preset (§7.3 `dependencies`). */
export interface PresetPackageDependency {
  readonly presetId: string
  readonly versionRange: string
  readonly optional?: boolean
}

export interface PresetPackageManifest {
  readonly packageFormatVersion: string
  readonly packageId: string
  readonly presetId: string
  readonly presetVersion: string
  readonly schemaVersion: string
  readonly engineVersionRange: string
  readonly files: readonly PackageFileEntry[]
  readonly dependencies: readonly PresetPackageDependency[]
}

/** The JSON envelope: manifest + payload + per-path content (§7.2 file tree). */
export interface PresetPackageEnvelope {
  readonly manifest: PresetPackageManifest
  readonly preset: PresetSchema
  readonly resources?: Readonly<Record<string, string>>
  readonly previews?: Readonly<Record<string, string>>
}

export type PresetPackageErrorCode =
  | 'MANIFEST_INVALID'
  | 'FORMAT_UNSUPPORTED'
  | 'ENGINE_RANGE_UNSUPPORTED'
  | 'UNKNOWN_LAYER'
  | 'PATH_ABSOLUTE'
  | 'PATH_TRAVERSAL'
  | 'PATH_DUPLICATE'
  | 'PATH_CASE_CONFLICT'
  | 'DEPTH_EXCEEDED'
  | 'TOO_MANY_FILES'
  | 'FILE_TOO_LARGE'
  | 'PACKAGE_TOO_LARGE'
  | 'CHECKSUM_MISMATCH'
  | 'MISSING_REQUIRED_FILE'
  | 'INVALID_PRESET'
  | 'MALFORMED_JSON'
  | 'MIGRATION_FAILED'

export class PresetPackageError extends Error {
  readonly code: PresetPackageErrorCode
  readonly details: Readonly<Record<string, string | number>>

  constructor(
    code: PresetPackageErrorCode,
    message: string,
    details: Record<string, string | number> = {},
  ) {
    super(message)
    this.name = 'PresetPackageError'
    this.code = code
    this.details = Object.freeze({ ...details })
  }
}

/** Read a package error's code out of an unknown thrown value. */
export function presetPackageErrorCode(error: unknown): PresetPackageErrorCode | null {
  return error instanceof PresetPackageError ? error.code : null
}

/** §7.6 — every bound is host-configurable; these are the decoder's conservative defaults. */
export interface PackageLimits {
  readonly maxFiles: number
  readonly maxFileBytes: number
  readonly maxTotalBytes: number
  readonly maxDepth: number
}

export const DEFAULT_PACKAGE_LIMITS: PackageLimits = Object.freeze({
  maxFiles: 64,
  maxFileBytes: 65_536,
  maxTotalBytes: 262_144,
  maxDepth: 4,
})

const MANIFEST_FIELDS = [
  'packageFormatVersion',
  'packageId',
  'presetId',
  'presetVersion',
  'schemaVersion',
  'engineVersionRange',
  'files',
  'dependencies',
] as const

/** Map a relative path onto its §7.2 layer. Dot-suffixed roots (`manifest.json`) are layers too. */
export function layerOfPath(path: string): PackageLayer | null {
  const head = path.split('/')[0] ?? ''
  if (head === 'manifest.json') return 'manifest'
  if (head === 'preset.json') return 'preset'
  if (head === 'resources' || head === 'previews' || head === 'integrity') {
    return path.split('/').length > 1 ? head : null
  }
  return null
}

/**
 * §7.5 path rules, applied to one entry at a time. Ordered so the *first* violation reported is
 * the least surprising one (an absolute path is never also called a traversal).
 */
export function assertPackagePath(
  path: string,
  limits: PackageLimits = DEFAULT_PACKAGE_LIMITS,
): void {
  if (typeof path !== 'string' || path.length === 0) {
    throw new PresetPackageError('MANIFEST_INVALID', 'A package path must be a non-empty string')
  }
  if (path.startsWith('/') || /^\w+:\/\//.test(path) || path.includes('\\')) {
    throw new PresetPackageError('PATH_ABSOLUTE', `Package path "${path}" is not relative (§7.5)`, {
      path,
    })
  }
  const segments = path.split('/')
  if (segments.some((segment) => segment === '' || segment === '.')) {
    throw new PresetPackageError(
      'MANIFEST_INVALID',
      `Package path "${path}" contains an empty or dot segment`,
      { path },
    )
  }
  if (segments.some((segment) => segment === '..')) {
    throw new PresetPackageError(
      'PATH_TRAVERSAL',
      `Package path "${path}" escapes the package root`,
      {
        path,
      },
    )
  }
  if (segments.length > limits.maxDepth) {
    throw new PresetPackageError(
      'DEPTH_EXCEEDED',
      `Package path "${path}" is ${segments.length} deep, limit is ${limits.maxDepth}`,
      { path, depth: segments.length, maxDepth: limits.maxDepth },
    )
  }
  if (layerOfPath(path) === null) {
    throw new PresetPackageError(
      'UNKNOWN_LAYER',
      `Package path "${path}" does not belong to a known layer (§7.2)`,
      { path },
    )
  }
}

/** Key-sorted JSON so identical content always encodes to identical bytes (§7.8). */
function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson)
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(source).sort()) out[key] = canonicalJson(source[key])
    return out
  }
  return value
}

/** The checksum algorithm is the one the cache already uses: FNV-1a over the text, 8 hex. */
export function packageChecksum(content: string): string {
  return contentHashOf([content])
}

/** Every file path the envelope carries, in the container's own terms (§7.2). */
function entriesOf(envelope: PresetPackageEnvelope): { path: string; content: string }[] {
  const files: { path: string; content: string }[] = [
    { path: 'manifest.json', content: JSON.stringify(canonicalJson(envelope.manifest)) },
    { path: 'preset.json', content: JSON.stringify(canonicalJson(envelope.preset)) },
  ]
  for (const [name, content] of Object.entries(envelope.resources ?? {})) {
    files.push({ path: `resources/${name}`, content })
  }
  for (const [name, content] of Object.entries(envelope.previews ?? {})) {
    files.push({ path: `previews/${name}`, content })
  }
  return files
}

/**
 * Build the `files` list from what is actually in the envelope, sorted by path so encoding is
 * reproducible (§7.8). The caller's manifest fields other than `files` are preserved.
 */
function sealManifest(
  manifest: Omit<PresetPackageManifest, 'files'>,
  envelope: PresetPackageEnvelope,
  checksums: Readonly<Record<string, string>> | undefined,
): readonly PackageFileEntry[] {
  // `manifest.json` is deliberately absent from its own inventory: a manifest cannot carry a
  // checksum of itself (§7.7 asks that the *listed* files agree with the package, not that the
  // manifest describe its own bytes).
  return entriesOf(envelope)
    .filter((file) => file.path !== 'manifest.json')
    .map((file) => ({
      path: file.path,
      mediaType: mediaTypeOf(file.path),
      size: file.content.length,
      checksum: checksums?.[file.path] ?? packageChecksum(file.content),
      required: file.path === 'preset.json',
      layer: layerOfPath(file.path) as PackageLayer,
    }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

function mediaTypeOf(path: string): string {
  if (path.endsWith('.json')) return 'application/json'
  if (path.endsWith('.png')) return 'image/png'
  if (path.endsWith('.svg')) return 'image/svg+xml'
  if (path.endsWith('.txt')) return 'text/plain'
  return 'application/octet-stream'
}

export interface EncodePackageOptions {
  readonly limits?: Partial<PackageLimits>
  readonly checksums?: Readonly<Record<string, string>>
}

/** Encode a package. The manifest's `files` list is regenerated from the real contents. */
export function encodePresetPackage(
  input: PresetPackageEnvelope,
  options: EncodePackageOptions = {},
): string {
  const limits = { ...DEFAULT_PACKAGE_LIMITS, ...options.limits }
  requireValidPresetPayload(input.preset)
  for (const file of entriesOf(input)) assertPackagePath(file.path, limits)
  const manifest: PresetPackageManifest = {
    ...input.manifest,
    packageFormatVersion: input.manifest.packageFormatVersion || PACKAGE_FORMAT_VERSION,
    files: sealManifest(input.manifest, input, options.checksums),
  }
  const envelope: PresetPackageEnvelope = {
    manifest,
    preset: clonePresetData(input.preset),
    ...(input.resources ? { resources: { ...input.resources } } : {}),
    ...(input.previews ? { previews: { ...input.previews } } : {}),
  }
  assertBudget(envelope, limits)
  return JSON.stringify(canonicalJson(envelope))
}

function assertBudget(envelope: PresetPackageEnvelope, limits: PackageLimits): void {
  const files = entriesOf(envelope)
  if (files.length > limits.maxFiles) {
    throw new PresetPackageError(
      'TOO_MANY_FILES',
      `Package declares ${files.length} files, limit is ${limits.maxFiles}`,
      { files: files.length, maxFiles: limits.maxFiles },
    )
  }
  let total = 0
  for (const file of files) {
    if (file.content.length > limits.maxFileBytes) {
      throw new PresetPackageError(
        'FILE_TOO_LARGE',
        `"${file.path}" is ${file.content.length} bytes, per-file limit is ${limits.maxFileBytes}`,
        { path: file.path, size: file.content.length },
      )
    }
    total += file.content.length
  }
  if (total > limits.maxTotalBytes) {
    throw new PresetPackageError(
      'PACKAGE_TOO_LARGE',
      `Package content is ${total} bytes, limit is ${limits.maxTotalBytes}`,
      { total, maxTotalBytes: limits.maxTotalBytes },
    )
  }
}

function requireValidPresetPayload(preset: PresetSchema): void {
  const validation = validatePreset(preset)
  if (!validation.valid) {
    throw new PresetPackageError(
      'INVALID_PRESET',
      `Package preset "${preset?.id}" fails validation: ${validation.errors
        .map((issue) => issue.message)
        .join(', ')}`,
      { presetId: String(preset?.id) },
    )
  }
}

export interface DecodePackageOptions {
  /** Host engine version, tested against the manifest's declared range (§7.3). */
  readonly engineVersion: string
  readonly limits?: Partial<PackageLimits>
  /** When given, an older preset is migrated to this major before validation. */
  readonly targetMajor?: number
  readonly migrations?: PresetMigrationCatalog
}

export interface DecodedPresetPackage {
  readonly manifest: PresetPackageManifest
  readonly preset: PresetSchema
  readonly resources: Readonly<Record<string, string>>
  readonly packageHash: string
  readonly contentHash: string
  /** Which migrations ran on the way in — empty means the payload was already current. */
  readonly appliedMigrations: readonly string[]
  /**
   * The only write path this module offers, and the target is always the caller's own registry.
   * Returns the number of records that became visible, which is 1 for a fresh adoption.
   */
  adoptInto(registry: PresetRegistry): number
}

/**
 * Decode and vet a package. Order is deliberate: parse → shape → format → paths → budget →
 * integrity → engine → payload. A failure at any stage throws with a `code`; nothing partially
 * decoded ever escapes this function.
 */
export function decodePresetPackage(
  text: string,
  options: DecodePackageOptions,
): DecodedPresetPackage {
  const limits = { ...DEFAULT_PACKAGE_LIMITS, ...options.limits }
  const packageHash = packageChecksum(text)
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (cause) {
    throw new PresetPackageError('MALFORMED_JSON', 'Package is not valid JSON', {
      cause: String(cause),
    })
  }
  const envelope = asEnvelope(parsed)
  const manifest = envelope.manifest

  if (manifest.packageFormatVersion !== PACKAGE_FORMAT_VERSION) {
    throw new PresetPackageError(
      'FORMAT_UNSUPPORTED',
      `Package format "${manifest.packageFormatVersion}" is not supported (expected "${PACKAGE_FORMAT_VERSION}")`,
      { format: manifest.packageFormatVersion },
    )
  }
  for (const field of MANIFEST_FIELDS) {
    if (manifest[field] === undefined || manifest[field] === null) {
      throw new PresetPackageError(
        'MANIFEST_INVALID',
        `Manifest is missing required field "${field}" (§7.3)`,
        { field },
      )
    }
  }
  if (
    manifest.presetId !== envelope.preset.id ||
    manifest.presetVersion !== envelope.preset.version
  ) {
    throw new PresetPackageError(
      'MANIFEST_INVALID',
      `Manifest identity "${manifest.presetId}@${manifest.presetVersion}" disagrees with preset.json "${envelope.preset.id}@${envelope.preset.version}"`,
      { manifestId: manifest.presetId, presetId: envelope.preset.id },
    )
  }

  // §7.5 path rules + duplicate/case-collision detection, then §7.6 budget.
  const files = entriesOf(envelope)
  if (files.length > limits.maxFiles) {
    throw new PresetPackageError(
      'TOO_MANY_FILES',
      `Package declares ${files.length} files, limit is ${limits.maxFiles}`,
      { files: files.length },
    )
  }
  const seen = new Set<string>()
  const seenFolded = new Set<string>()
  let total = 0
  for (const file of files) {
    assertPackagePath(file.path, limits)
    if (seen.has(file.path)) {
      throw new PresetPackageError('PATH_DUPLICATE', `Path "${file.path}" appears twice (§7.5)`, {
        path: file.path,
      })
    }
    const folded = file.path.toLowerCase()
    if (seenFolded.has(folded)) {
      throw new PresetPackageError(
        'PATH_CASE_CONFLICT',
        `Path "${file.path}" collides with an existing entry after case folding (§7.5)`,
        { path: file.path },
      )
    }
    seen.add(file.path)
    seenFolded.add(folded)
    if (file.content.length > limits.maxFileBytes) {
      throw new PresetPackageError(
        'FILE_TOO_LARGE',
        `"${file.path}" is ${file.content.length} bytes, per-file limit is ${limits.maxFileBytes}`,
        { path: file.path, size: file.content.length },
      )
    }
    total += file.content.length
  }
  if (total > limits.maxTotalBytes) {
    throw new PresetPackageError(
      'PACKAGE_TOO_LARGE',
      `Package content is ${total} bytes, limit is ${limits.maxTotalBytes}`,
      { total },
    )
  }

  // §7.7 integrity: the declared manifest must agree with the bytes being decoded. A manifest
  // that lists one path twice is refused before the map below can silently collapse the duplicate.
  const declaredPaths = manifest.files.map((entry) => entry.path)
  if (new Set(declaredPaths).size !== declaredPaths.length) {
    throw new PresetPackageError(
      'PATH_DUPLICATE',
      'The manifest lists the same path more than once (§7.5)',
      { paths: declaredPaths.length },
    )
  }
  const declared = new Map(manifest.files.map((entry) => [entry.path, entry]))
  for (const [path, entry] of declared) {
    if (entry.layer !== layerOfPath(path)) {
      throw new PresetPackageError(
        'UNKNOWN_LAYER',
        `Manifest entry "${path}" claims layer "${entry.layer}"`,
        { path, layer: entry.layer },
      )
    }
    const actual = files.find((file) => file.path === path)
    if (actual === undefined) {
      if (entry.required) {
        throw new PresetPackageError(
          'MISSING_REQUIRED_FILE',
          `Required package file "${path}" is absent (§7.7)`,
          { path },
        )
      }
      continue
    }
    if (actual.content.length !== entry.size) {
      throw new PresetPackageError(
        'CHECKSUM_MISMATCH',
        `"${path}" is ${actual.content.length} bytes but the manifest claims ${entry.size}`,
        { path, size: actual.content.length, claimed: entry.size },
      )
    }
    if (packageChecksum(actual.content) !== entry.checksum) {
      throw new PresetPackageError(
        'CHECKSUM_MISMATCH',
        `"${path}" does not match its manifest checksum (§7.7)`,
        { path },
      )
    }
  }

  if (!satisfiesRange(options.engineVersion, manifest.engineVersionRange)) {
    throw new PresetPackageError(
      'ENGINE_RANGE_UNSUPPORTED',
      `Engine ${options.engineVersion} does not satisfy "${manifest.engineVersionRange}" (§7.3)`,
      { engineVersion: options.engineVersion, range: manifest.engineVersionRange },
    )
  }

  let current = clonePresetData(envelope.preset)
  let appliedMigrations: readonly string[] = []
  if (options.targetMajor !== undefined) {
    try {
      const result = migratePreset(current, String(options.targetMajor), options.migrations)
      // `migratePreset` is pure with respect to its input and rewrites `version` to the target, so
      // an adopted record can legitimately carry a version newer than `manifest.presetVersion`.
      current = result.preset
      appliedMigrations = result.applied
    } catch (cause) {
      // A migration refusal is still a decode refusal: this module promises that only
      // `PresetPackageError` escapes it, and carries the original code in `details` for triage.
      throw new PresetPackageError(
        'MIGRATION_FAILED',
        `Preset "${manifest.presetId}" cannot be migrated to major ${options.targetMajor}`,
        {
          targetMajor: options.targetMajor,
          reason: String(presetMigrationErrorCode(cause) ?? 'UNKNOWN'),
        },
      )
    }
  }
  requireValidPresetPayload(current)

  return {
    manifest,
    preset: current,
    resources: { ...(envelope.resources ?? {}) },
    packageHash,
    contentHash: presetContentHash(current),
    appliedMigrations,
    adoptInto(registry) {
      registry.register(clonePresetData(current))
      return 1
    },
  }
}

function asEnvelope(value: unknown): {
  manifest: PresetPackageManifest
  preset: PresetSchema
  resources?: Record<string, string>
  previews?: Record<string, string>
} {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PresetPackageError('MANIFEST_INVALID', 'Package root must be an object')
  }
  const source = value as Record<string, unknown>
  const manifest = source.manifest as PresetPackageManifest | undefined
  const preset = source.preset as PresetSchema | undefined
  if (manifest === undefined || typeof manifest !== 'object' || preset === undefined) {
    throw new PresetPackageError(
      'MANIFEST_INVALID',
      'Package must carry both a "manifest" object and a "preset" object (§7.2)',
    )
  }
  if (!Array.isArray(manifest.files) || !Array.isArray(manifest.dependencies)) {
    throw new PresetPackageError(
      'MANIFEST_INVALID',
      'Manifest "files" and "dependencies" must be arrays (§7.3)',
    )
  }
  for (const entry of manifest.files) {
    if (entry === null || typeof entry !== 'object') {
      throw new PresetPackageError('MANIFEST_INVALID', 'A manifest file entry must be an object')
    }
    if (typeof entry.path !== 'string' || typeof entry.checksum !== 'string') {
      throw new PresetPackageError(
        'MANIFEST_INVALID',
        'A manifest file entry needs at least "path" and "checksum" (§7.4)',
      )
    }
  }
  return {
    manifest,
    preset,
    resources: source.resources as Record<string, string> | undefined,
    previews: source.previews as Record<string, string> | undefined,
  }
}
