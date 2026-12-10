/**
 * M6-01 — Extension contract vocabulary (GAQ-07-01 §6, §7.2, §8.3).
 *
 * This file is the single source of truth for what "an extension" IS in this codebase:
 * the kind vocabulary, the ten lifecycle states, the stability grade, the manifest a
 * host validates before it will load anything, the context handed to an extension, and
 * the read-only registry view a consumer may query. State *transitions* live in
 * `states.ts`; error *codes* live in `errors.ts`. Nothing here touches Core Runtime,
 * Renderer or Scene — GAQ-07 §12.4 requires the extension layer to be framework- and
 * renderer-agnostic, and the Step-13 boundary test enforces that.
 *
 * Naming follows the specification's own identifiers where they exist
 * (`writing-block (45).md` §6.3 / §7.2 / §8.1). The spec's `ExtensionDescriptor`
 * carries free-form `extensionType: string`; this layer adds the concrete `kind` /
 * `stability` / structured `dependencies` that M6-02 and M6-05 actually need, and
 * `descriptorToManifest()` bridges the loose form into it.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import { ExtensionError } from './errors'

/* ── Kind ─────────────────────────────────────────────────────────────────── */

/**
 * The six capability families M6 can actually host (GAQ-07 §5.4 collapses the spec's
 * eleven categories into the ones with a real registration path today). A new family
 * is an explicit edit here, never a free string from a third party.
 */
export type ExtensionKind = 'preset' | 'geometry' | 'field' | 'motion' | 'material' | 'plugin'

/** Exhaustive, ordered list of {@link ExtensionKind} — handy for iteration and tests. */
export const EXTENSION_KINDS: readonly ExtensionKind[] = [
  'preset',
  'geometry',
  'field',
  'motion',
  'material',
  'plugin',
]

/** Narrow an unknown value to {@link ExtensionKind}. */
export function isExtensionKind(value: unknown): value is ExtensionKind {
  return typeof value === 'string' && (EXTENSION_KINDS as readonly string[]).includes(value)
}

/* ── Stability ────────────────────────────────────────────────────────────── */

/**
 * Two grades only, per ADR-IMP-015 Option C: `verified` ships with a promise,
 * `experimental` is exposed but explicitly un-promise-bearing. There is deliberately
 * no third "deprecated" value — deprecation is a lifecycle concern, not a grade.
 */
export type Stability = 'verified' | 'experimental'

/** Exhaustive list of {@link Stability}. */
export const STABILITIES: readonly Stability[] = ['verified', 'experimental']

/** Narrow an unknown value to {@link Stability}. */
export function isStability(value: unknown): value is Stability {
  return typeof value === 'string' && (STABILITIES as readonly string[]).includes(value)
}

/* ── Lifecycle state vocabulary ───────────────────────────────────────────── */

/**
 * The ten extension lifecycle states, verbatim from `writing-block (45).md` §8.1
 * (:461-470). The transition *rules* are in `states.ts`; this is only the alphabet.
 */
export type ExtensionState =
  | 'discovered'
  | 'validated'
  | 'resolved'
  | 'loaded'
  | 'initialized'
  | 'active'
  | 'inactive'
  | 'failed'
  | 'disposing'
  | 'disposed'

/** Exhaustive, spec-ordered list of {@link ExtensionState}. */
export const EXTENSION_STATES: readonly ExtensionState[] = [
  'discovered',
  'validated',
  'resolved',
  'loaded',
  'initialized',
  'active',
  'inactive',
  'failed',
  'disposing',
  'disposed',
]

/** Narrow an unknown value to {@link ExtensionState}. */
export function isExtensionState(value: unknown): value is ExtensionState {
  return typeof value === 'string' && (EXTENSION_STATES as readonly string[]).includes(value)
}

/* ── Manifest ─────────────────────────────────────────────────────────────── */

/**
 * A declared dependency on another extension. `versionRange` is a semver-ish range
 * string interpreted by `semver.ts` (Step 4); this layer only validates its shape.
 */
export interface ExtensionDependency {
  readonly id: string
  readonly versionRange: string
  /** Optional edges may be absent without failing resolution (§11.8 required/optional). */
  readonly optional?: boolean
}

/**
 * The identity card an extension presents to the registry. Validated before load
 * (§7.3 "注册前必须验证 Descriptor"); never mutated in place afterwards.
 */
export interface ExtensionManifest {
  /** Globally unique (§7.3). */
  readonly id: string
  readonly kind: ExtensionKind
  /** Strict `major.minor.patch` — same discipline `preset-baseline.test.ts` enforces. */
  readonly version: string
  readonly stability: Stability
  /** Capability tokens this extension provides; non-empty and duplicate-free (§7.3). */
  readonly capabilities: readonly string[]
  readonly dependencies?: readonly ExtensionDependency[]
  /** Contract revision of the extension API itself (spec §6.3 `apiVersion`). */
  readonly apiVersion?: string
  /** Engine version range this manifest is known to work against (spec §5.2). */
  readonly engines?: string
}

/**
 * The specification's looser §6.3 shape, kept so a descriptor written against GAQ-07
 * verbatim (free-form `extensionType`, plain `string[]` dependencies) can be admitted
 * without the author having to know about this codebase's tighter vocabulary.
 */
export interface ExtensionDescriptor {
  readonly extensionId: string
  readonly extensionType: string
  readonly version: string
  readonly apiVersion: string
  readonly capabilities: readonly string[]
  readonly dependencies?: readonly string[]
  readonly stability?: Stability
}

/** `x.y.z` with no leading `v`, no prerelease tag — the shape M6 admits today. */
export const SEMVER_EXACT = /^\d+\.\d+\.\d+$/

/* ── Base contract + context ──────────────────────────────────────────────── */

/** One `key: value` bag attached to a log line; primitives only, never object graphs. */
export type ExtensionLogFields = Readonly<Record<string, string | number | boolean>>

/** Minimal logger surface — extensions must not receive a host logger by reference. */
export interface ExtensionLogger {
  info(message: string, fields?: ExtensionLogFields): void
  warn(message: string, fields?: ExtensionLogFields): void
  error(message: string, fields?: ExtensionLogFields): void
}

/** Read-only configuration view; `get` returns primitives only. */
export interface ExtensionConfiguration {
  get(key: string): string | number | boolean | undefined
  has(key: string): boolean
}

/**
 * What an extension is allowed to see (spec §6.4, :395-397). The spec forbids handing
 * over Runtime internals, private renderer handles or the full resource registry, so
 * those are *absent by construction* rather than merely discouraged — there is no field
 * on this type through which a plugin could reach them. Permission-gated capability
 * services are layered on top by `permissions.ts` (Step 4) via `createGuardedContext`.
 */
export interface ExtensionContext {
  readonly engineVersion: string
  readonly apiVersion: string
  readonly logger: ExtensionLogger
  readonly configuration: ExtensionConfiguration
}

/**
 * The base behavioural contract (spec §6.2, :347-359). Every kind refines it; nothing
 * may register without satisfying it.
 */
export interface Extension {
  readonly descriptor: ExtensionManifest
  initialize(context: ExtensionContext): Promise<void>
  activate(): Promise<void>
  deactivate(): Promise<void>
  dispose(): Promise<void>
}

/**
 * The read query surface promised to consumers (spec §7.2, :425-443). Declared here so
 * the Step-4 registry and its tests share one interface; every returned descriptor is a
 * copy (§7.3 "查询结果不得暴露内部可变对象").
 */
export interface ExtensionRegistryView {
  get(id: string): ExtensionManifest | undefined
  findByCapability(capability: string): readonly ExtensionManifest[]
  list(): readonly ExtensionManifest[]
  stateOf(id: string): ExtensionState | undefined
}

/* ── Validation ───────────────────────────────────────────────────────────── */

/**
 * Validate a manifest. Pure: throws {@link ExtensionError} instead of returning a flag,
 * because every caller (registry, loader, marketplace import) must fail the same way.
 *
 * Rejected: blank id, unknown kind, non-`x.y.z` version, unknown stability, empty or
 * duplicated capability list, blank/malformed dependency entries, self-dependency.
 */
export function assertManifest(manifest: ExtensionManifest): void {
  if (typeof manifest.id !== 'string' || manifest.id.trim() === '') {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      typeof manifest.id === 'string' ? manifest.id : '',
      'Extension manifest requires a non-blank id',
    )
  }
  if (!isExtensionKind(manifest.kind)) {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      manifest.id,
      `Extension kind "${String(manifest.kind)}" is not one of the supported families`,
      { allowed: EXTENSION_KINDS.length },
    )
  }
  if (!SEMVER_EXACT.test(manifest.version)) {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      manifest.id,
      `Extension version "${manifest.version}" must match major.minor.patch`,
    )
  }
  if (!isStability(manifest.stability)) {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      manifest.id,
      `Extension stability "${String(manifest.stability)}" must be "verified" or "experimental"`,
    )
  }
  if (!Array.isArray(manifest.capabilities) || manifest.capabilities.length === 0) {
    throw new ExtensionError(
      'CONTRACT_VIOLATION',
      manifest.id,
      'Extension manifest must declare at least one capability',
    )
  }
  const seen = new Set<string>()
  for (const capability of manifest.capabilities) {
    if (typeof capability !== 'string' || capability.trim() === '') {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        manifest.id,
        'Extension capabilities must be non-blank strings',
      )
    }
    if (seen.has(capability)) {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        manifest.id,
        `Extension capability "${capability}" is declared more than once`,
      )
    }
    seen.add(capability)
  }

  for (const dependency of manifest.dependencies ?? []) {
    if (typeof dependency.id !== 'string' || dependency.id.trim() === '') {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        manifest.id,
        'Extension dependency entries require a non-blank id',
      )
    }
    if (dependency.id === manifest.id) {
      throw new ExtensionError(
        'CYCLIC_DEPENDENCY',
        manifest.id,
        'Extension manifest must not depend on itself',
      )
    }
    if (!isVersionRange(dependency.versionRange)) {
      throw new ExtensionError(
        'INVALID_DESCRIPTOR',
        manifest.id,
        `Extension dependency range "${dependency.versionRange}" is not a supported version range`,
        { dependedOn: dependency.id },
      )
    }
  }
}

/**
 * Shape test for a version *range* (as opposed to an exact version). Deliberately
 * permissive about ordering — `satisfiesRange()` in Step 4 does the semantic work; this
 * only refuses obviously garbage input before anything is indexed.
 *
 * Accepted clause forms: `*`, `1` / `1.2` / `1.2.3`, `^1.2.3`, `~1.2.3`, `>=1.2.0`,
 * `>1.2.0`, `<=1.2.0`, `<1.2.0`, `=1.2.0`, and `1.2.x`. Clauses are whitespace-separated
 * and intersect (`>=1.2.0 <2.0.0`). Comparators must be written tight to the number.
 */
export function isVersionRange(range: unknown): range is string {
  if (typeof range !== 'string' || range.trim() === '') return false
  return range
    .trim()
    .split(/\s+/)
    .every((clause) => RANGE_CLAUSE.test(clause))
}

const RANGE_CLAUSE = /^(?:\*|(?:[\^~]|>=|<=|>|<|=)?\d+(?:\.\d+){0,2}(?:\.[xX*])?)$/

/**
 * Structural check for the spec §6.3 loose form, performed before property access so a
 * hostile or malformed payload cannot make the bridge throw something unclassified.
 */
export function assertDescriptor(descriptor: ExtensionDescriptor): void {
  const value: unknown = descriptor
  if (typeof value !== 'object' || value === null) {
    throw new ExtensionError('INVALID_DESCRIPTOR', '', 'Extension descriptor must be an object')
  }
  const id = (value as Partial<ExtensionDescriptor>).extensionId
  if (typeof id !== 'string' || id.trim() === '') {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      typeof id === 'string' ? id : '',
      'Extension descriptor requires extensionId',
    )
  }
  const declaredVersion = (value as Partial<ExtensionDescriptor>).version
  if (typeof declaredVersion !== 'string' || !SEMVER_EXACT.test(declaredVersion)) {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      id,
      `Extension descriptor version "${String(declaredVersion)}" must match major.minor.patch`,
    )
  }
  if (!Array.isArray((value as Partial<ExtensionDescriptor>).capabilities)) {
    throw new ExtensionError(
      'INVALID_DESCRIPTOR',
      id,
      'Extension descriptor requires a capabilities array',
    )
  }
}

/**
 * Bridge the loose spec form into the tight {@link ExtensionManifest}. Unknown
 * `extensionType` becomes `plugin` (the generic family) and un-declared stability
 * defaults to the honest `experimental` — a descriptor written without a promise never
 * acquires one by omission.
 */
export function descriptorToManifest(descriptor: ExtensionDescriptor): ExtensionManifest {
  assertDescriptor(descriptor)
  const id = descriptor.extensionId
  const dependencies = (descriptor.dependencies ?? []).map((entry) => {
    const [depId, range] = splitDependency(entry, id)
    return { id: depId, versionRange: range, optional: false }
  })
  const manifest: ExtensionManifest = {
    id,
    kind: isExtensionKind(descriptor.extensionType) ? descriptor.extensionType : 'plugin',
    version: descriptor.version,
    stability: descriptor.stability ?? 'experimental',
    capabilities: descriptor.capabilities.slice(),
    dependencies,
    apiVersion: descriptor.apiVersion,
  }
  assertManifest(manifest)
  return manifest
}

/** Parse a spec §6.3 dependency string (`"other-ext"` or `"other-ext@>=1.0.0 <2.0.0"`). */
function splitDependency(entry: string, dependentId: string): [string, string] {
  if (typeof entry !== 'string' || entry.trim() === '') {
    throw new ExtensionError(
      'CONTRACT_VIOLATION',
      dependentId,
      'Extension dependency entries must be non-blank strings',
    )
  }
  const at = entry.indexOf('@')
  if (at < 0) return [entry.trim(), '*']
  const depId = entry.slice(0, at).trim()
  const range = entry.slice(at + 1).trim()
  if (depId === '') {
    throw new ExtensionError(
      'CONTRACT_VIOLATION',
      dependentId,
      `Extension dependency entry "${entry}" is missing an id`,
    )
  }
  return [depId, range === '' ? '*' : range]
}

/**
 * Deep-copy a manifest for handing to a caller (§7.3). The arrays are fresh and the
 * result is frozen, so neither `manifest.capabilities.push(...)` nor a reassignment can
 * reach back into the registry's own storage.
 */
export function copyManifest(manifest: ExtensionManifest): ExtensionManifest {
  return freezeManifest({
    id: manifest.id,
    kind: manifest.kind,
    version: manifest.version,
    stability: manifest.stability,
    capabilities: manifest.capabilities.slice(),
    dependencies: (manifest.dependencies ?? []).map((dependency) => ({ ...dependency })),
    apiVersion: manifest.apiVersion,
    engines: manifest.engines,
  })
}

/** Freeze a manifest in place and hand it back typed (used by registry intake). */
export function freezeManifest(manifest: ExtensionManifest): ExtensionManifest {
  if (manifest.dependencies) {
    for (const dependency of manifest.dependencies) Object.freeze(dependency)
    Object.freeze(manifest.dependencies)
  }
  Object.freeze(manifest.capabilities)
  return Object.freeze(manifest)
}

/** Shallow, non-throwing manifest check — for call sites that must degrade, not fail. */
export function isManifestLike(value: unknown): value is ExtensionManifest {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<ExtensionManifest>
  return (
    typeof candidate.id === 'string' &&
    isExtensionKind(candidate.kind) &&
    typeof candidate.version === 'string' &&
    isStability(candidate.stability) &&
    Array.isArray(candidate.capabilities)
  )
}
