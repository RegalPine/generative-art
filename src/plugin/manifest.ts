/**
 * M6-03 — Plugin manifest contract (GAQ-07-03; shape from `writing-block (45).md` §5.2).
 *
 * Today a plugin announces itself with `PluginMeta { name, version, description, author }`
 * and nothing else, which is why the current installer cannot validate before it runs
 * arbitrary code. This module adds the declaration the lifecycle needs — engine floor,
 * capability list, permission list, dependency edges, entry budget — without touching
 * `PluginMeta` (a public type in the API snapshot) and without making `manifest` a
 * required member of `Plugin`, which would break every existing plugin implementation.
 *
 * A plugin that ships no manifest gets one derived from its `meta`
 * ({@link manifestFromPlugin}) and is therefore graded by the *strictest* defaults:
 * no capabilities, no permissions, budget of one entry. Omission never widens authority.
 */

import type { Plugin } from './types'
import { PluginInstallError } from './errors'
import { compareVersions } from '../preset/version'

/** `x.y.z` — the same discipline `preset-baseline.test.ts` holds presets to. */
const SEMVER = /^\d+\.\d+\.\d+$/

/** Default ceiling on registry entries one plugin may add, absent an explicit budget. */
export const DEFAULT_ENTRY_LIMIT = 1

/** Above this, a budget is almost certainly a typo or a denial-of-service attempt. */
export const MAX_ENTRY_LIMIT = 4096

/** A declared dependency on another plugin (`writing-block (45).md` §5.3). */
export interface PluginDependencySpec {
  readonly id: string
  readonly versionRange: string
  readonly optional?: boolean
}

/** Capability/permission/engine/resource declaration for one plugin. */
export interface PluginManifest {
  /** Logical identity — the registry key; `PluginMeta.name` today. */
  readonly id: string
  /** Plugin's own semver. */
  readonly version: string
  /** Display name, when different from `id`. */
  readonly name?: string
  /** Extension contract revision the plugin was written against. */
  readonly apiVersion?: string
  readonly engines?: { readonly minVersion?: string }
  readonly capabilities?: readonly string[]
  readonly permissions?: readonly string[]
  readonly dependencies?: readonly PluginDependencySpec[]
  readonly resources?: { readonly entryLimit?: number }
  readonly entrypoint?: string
  readonly description?: string
  readonly author?: string
}

/**
 * Derive the manifest of a plugin that declares none.
 *
 * Deliberately conservative: `capabilities`/`permissions` stay empty and `entryLimit`
 * falls to {@link DEFAULT_ENTRY_LIMIT}, so an un-announced plugin passes structural
 * validation but cannot pass the Step-4 permission guard. That is the intended asymmetry
 * — declaring is what buys authority.
 */
export function manifestFromPlugin(plugin: Plugin, declared?: PluginManifest): PluginManifest {
  if (declared) return declared
  return {
    id: plugin.meta.name,
    version: plugin.meta.version,
    name: plugin.meta.name,
    description: plugin.meta.description,
    author: plugin.meta.author,
    capabilities: [],
    permissions: [],
    resources: { entryLimit: DEFAULT_ENTRY_LIMIT },
  }
}

/** Structural validation (§6.3 items 1–4, 6, 8, 10). Throws `PluginInstallError`. */
export function assertPluginManifest(manifest: PluginManifest): void {
  if (typeof manifest.id !== 'string' || manifest.id.trim() === '') {
    throw new PluginInstallError('MANIFEST_INVALID', 'Plugin manifest requires a non-blank id', {
      pluginId: manifest.id,
      stage: 'manifest',
    })
  }
  if (!SEMVER.test(manifest.version)) {
    throw new PluginInstallError(
      'MANIFEST_INVALID',
      `Plugin '${manifest.id}' version "${manifest.version}" must be MAJOR.MINOR.PATCH`,
      { pluginId: manifest.id, stage: 'version' },
    )
  }
  const minVersion = manifest.engines?.minVersion
  if (minVersion !== undefined && !SEMVER.test(minVersion)) {
    throw new PluginInstallError(
      'MANIFEST_INVALID',
      `Plugin '${manifest.id}' engines.minVersion "${minVersion}" must be MAJOR.MINOR.PATCH`,
      { pluginId: manifest.id, stage: 'engine' },
    )
  }
  assertUniqueTokens(manifest, 'capabilities')
  assertUniqueTokens(manifest, 'permissions')

  for (const dependency of manifest.dependencies ?? []) {
    if (dependency.id === manifest.id) {
      throw new PluginInstallError(
        'MANIFEST_INVALID',
        `Plugin '${manifest.id}' cannot depend on itself`,
        { pluginId: manifest.id, dependency: dependency.id, stage: 'dependency' },
      )
    }
    if (dependency.id.trim() === '' || dependency.versionRange.trim() === '') {
      throw new PluginInstallError(
        'MANIFEST_INVALID',
        `Plugin '${manifest.id}' has a dependency entry without an id or version range`,
        { pluginId: manifest.id, dependency: dependency.id, stage: 'dependency' },
      )
    }
  }

  const limit = entryLimitOf(manifest)
  if (!Number.isInteger(limit) || limit < 0 || limit > MAX_ENTRY_LIMIT) {
    throw new PluginInstallError(
      'ENTRY_LIMIT_EXCEEDED',
      `Plugin '${manifest.id}' requests an entry budget of ${limit} (0..${MAX_ENTRY_LIMIT})`,
      { pluginId: manifest.id, limit, stage: 'resources' },
    )
  }
}

function assertUniqueTokens(manifest: PluginManifest, field: 'capabilities' | 'permissions'): void {
  const tokens = manifest[field] ?? []
  const seen = new Set<string>()
  for (const token of tokens) {
    if (typeof token !== 'string' || token.trim() === '') {
      throw new PluginInstallError(
        'MANIFEST_INVALID',
        `Plugin '${manifest.id}' declares an empty ${field.slice(0, -1)}`,
        { pluginId: manifest.id, stage: field },
      )
    }
    if (seen.has(token)) {
      throw new PluginInstallError(
        'MANIFEST_INVALID',
        `Plugin '${manifest.id}' declares ${field.slice(0, -1)} '${token}' twice`,
        { pluginId: manifest.id, stage: field },
      )
    }
    seen.add(token)
  }
}

/** The resolved entry budget (never `undefined` — callers must not re-implement the default). */
export function entryLimitOf(manifest: PluginManifest): number {
  return manifest.resources?.entryLimit ?? DEFAULT_ENTRY_LIMIT
}

/** Did the manifest declare this permission? Empty/absent lists answer `false`. */
export function declaresPermission(manifest: PluginManifest, permission: string): boolean {
  return (manifest.permissions ?? []).includes(permission)
}

/**
 * Engine floor check (`writing-block (45).md` §5.2 `engineVersionRange`, §6.3 item 5).
 * A missing `engines.minVersion` is treated as "works with anything", matching how every
 * existing plugin behaves today; the strictness lives in the permission layer instead.
 */
export function isEngineCompatible(manifest: PluginManifest, engineVersion: string): boolean {
  const minVersion = manifest.engines?.minVersion
  if (!minVersion) return true
  return compareVersions(engineVersion, minVersion) >= 0
}

/** Refuse the install when the host engine is older than the manifest's floor. */
export function assertEngineCompatible(manifest: PluginManifest, engineVersion: string): void {
  if (isEngineCompatible(manifest, engineVersion)) return
  throw new PluginInstallError(
    'ENGINE_INCOMPATIBLE',
    `Plugin '${manifest.id}' needs engine >= ${manifest.engines?.minVersion}, host is ${engineVersion}`,
    { pluginId: manifest.id, stage: 'engine' },
  )
}
