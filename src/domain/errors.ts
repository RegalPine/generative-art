/**
 * M1-08/09/13 — Pipeline / runtime error contract.
 *
 * A single typed error carries a machine-readable `reason` so callers can branch
 * on failure kind (cycle vs. missing dependency vs. cancellation) without string
 * matching. Factory style mirrors `createSeed` / `createScheduler`.
 */

/** Exhaustive set of pipeline failure reasons used in the M1 slice. */
export type PipelineErrorReason =
  | 'DEPENDENCY_CYCLE'
  | 'DEPENDENCY_MISSING'
  | 'DEPENDENCY_UNDECLARED'
  | 'STAGE_FAILED'
  | 'CANCELLED'
  | 'PRESET_NOT_FOUND'

/** Error thrown by the Semantic Pipeline and preset lookup paths. */
export class PipelineError extends Error {
  readonly reason: PipelineErrorReason

  constructor(reason: PipelineErrorReason, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'PipelineError'
    this.reason = reason
  }
}

/**
 * Create a {@link PipelineError}.
 *
 * @param reason - machine-readable failure kind
 * @param message - human-readable description
 * @param cause - optional underlying error (kept via `ErrorOptions`)
 */
export function createPipelineError(
  reason: PipelineErrorReason,
  message: string,
  cause?: unknown,
): PipelineError {
  return new PipelineError(reason, message, cause === undefined ? undefined : { cause })
}
