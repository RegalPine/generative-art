/**
 * M6-01 — Extension error model (GAQ-07-01 §6.1: a contract must carry an error model).
 *
 * The reason codes are the machine-readable half of the Extension contract: callers
 * branch on `error.reason`, never on the human-readable message (which is free to be
 * reworded). Step-4's registry, dependency resolver and permission guard all throw
 * through this single vocabulary so the conformance test in Step 13 can assert codes.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit
 * decides which names the public contract actually needs.
 */

/** Why an extension operation was refused — stable, matchable identifiers. */
export type ExtensionErrorReason =
  | 'INVALID_DESCRIPTOR'
  | 'CONTRACT_VIOLATION'
  | 'ALREADY_REGISTERED'
  | 'NOT_FOUND'
  | 'DEPENDENCY_MISSING'
  | 'CYCLIC_DEPENDENCY'
  | 'VERSION_INCOMPATIBLE'
  | 'PERMISSION_DENIED'
  | 'STATE_NOT_ALLOWED'
  | 'DUPLICATE_VERSION'

/** Optional machine-readable context carried alongside a reason code. */
export type ExtensionErrorDetails = Readonly<Record<string, string | number | boolean | null>>

/**
 * A single error type for the whole extension subsystem.
 *
 * `details` never holds a reference to a caller-owned object graph — only primitives —
 * so an error can be logged or serialised without dragging a descriptor (or anything a
 * plugin considers private) along with it.
 */
export class ExtensionError extends Error {
  readonly reason: ExtensionErrorReason
  readonly extensionId: string
  readonly details: ExtensionErrorDetails

  constructor(
    reason: ExtensionErrorReason,
    extensionId: string,
    message: string,
    details: ExtensionErrorDetails = {},
  ) {
    super(message)
    this.name = 'ExtensionError'
    this.reason = reason
    this.extensionId = extensionId
    this.details = details
  }
}

/** Narrow an unknown thrown value to an `ExtensionError` (tests assert on `reason`). */
export function isExtensionError(value: unknown): value is ExtensionError {
  return value instanceof ExtensionError
}

/** Read the reason code of a thrown value, or `null` when it is not an extension error. */
export function extensionErrorReason(value: unknown): ExtensionErrorReason | null {
  return isExtensionError(value) ? value.reason : null
}
