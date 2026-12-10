/**
 * M6-03 — Plugin error model (GAQ-07-04 §4.4, PLM checklist PLG-009 family).
 *
 * Three named error classes because callers genuinely distinguish them: an installer UI
 * shows "already installed" differently from "you did not grant that permission" and from
 * "your dependency is missing". All three carry a machine-readable `code` so nothing has to
 * match on message text.
 *
 * The base class is exported too: a `catch (error) { if (error instanceof PluginError) … }`
 * is the cheapest way for the Step-4 permission guard and the Step-13 conformance test to
 * recognise a plugin-layer refusal.
 */

/** Stable refusal identifiers. Assert these, never the prose. */
export type PluginErrorCode =
  | 'MANIFEST_INVALID'
  | 'ALREADY_INSTALLED'
  | 'NOT_INSTALLED'
  | 'ENGINE_INCOMPATIBLE'
  | 'DEPENDENCY_MISSING'
  | 'DEPENDENCY_VERSION_UNSATISFIED'
  | 'PERMISSION_REQUIRED'
  | 'CAPABILITY_CONFLICT'
  | 'ENTRY_LIMIT_EXCEEDED'
  | 'STATE_NOT_ALLOWED'
  | 'INSTALL_FAILED'
  | 'ROLLBACK_FAILED'

export interface PluginErrorDetails {
  readonly pluginId?: string
  readonly stage?: string
  readonly permission?: string
  readonly dependency?: string
  readonly limit?: number
  readonly rollbackApplied?: boolean
  readonly cause?: unknown
}

/** Common carrier: every plugin-layer refusal is a `PluginError`. */
export class PluginError extends Error {
  readonly code: PluginErrorCode
  readonly details: PluginErrorDetails

  constructor(code: PluginErrorCode, message: string, details: PluginErrorDetails = {}) {
    super(message)
    this.name = 'PluginError'
    this.code = code
    this.details = details
  }
}

/**
 * Install (or its rollback) refused. `rollbackApplied` is a first-class field because
 * AC-003 is precisely the claim "a failed install left nothing behind" — a caller must be
 * able to check it without parsing the message.
 */
export class PluginInstallError extends PluginError {
  readonly rollbackApplied: boolean

  constructor(
    code: PluginErrorCode,
    message: string,
    details: PluginErrorDetails = {},
    rollbackApplied = false,
  ) {
    super(code, message, { ...details, rollbackApplied })
    this.name = 'PluginInstallError'
    this.rollbackApplied = rollbackApplied
  }
}

/** A capability was used that the manifest never declared (GAQ-07-05 permission boundary). */
export class PluginPermissionError extends PluginError {
  readonly permission: string

  constructor(permission: string, pluginId: string, message?: string) {
    super(
      'PERMISSION_REQUIRED',
      message ?? `Plugin '${pluginId}' requires permission '${permission}'`,
      {
        pluginId,
        permission,
      },
    )
    this.name = 'PluginPermissionError'
    this.permission = permission
  }
}

/** A declared dependency could not be satisfied. */
export class PluginDependencyError extends PluginError {
  readonly dependency: string
  readonly satisfied: boolean

  constructor(dependency: string, pluginId: string, missing: boolean, versionRange?: string) {
    super(
      missing ? 'DEPENDENCY_MISSING' : 'DEPENDENCY_VERSION_UNSATISFIED',
      missing
        ? `Plugin '${pluginId}' depends on '${dependency}', which is not installed`
        : `Plugin '${pluginId}' needs '${dependency}'${versionRange ? ` ${versionRange}` : ''}, which is not satisfied`,
      { pluginId, dependency },
    )
    this.name = 'PluginDependencyError'
    this.dependency = dependency
    this.satisfied = !missing
  }
}

/** Read a plugin error's code from an unknown thrown value. */
export function pluginErrorCode(error: unknown): PluginErrorCode | null {
  return error instanceof PluginError ? error.code : null
}
