/**
 * M1-02~07 — Minimal Stage contract for the M1 vertical slice.
 *
 * A `SemanticStage` is the unit of execution in the Semantic Pipeline: it
 * declares its dependencies, determinism and cacheability, builds a hashable
 * input from the run context + upstream outputs, and executes into a plain-data
 * output. `buildInput`/`execute` are separated so the pipeline can hash the
 * declared input BEFORE running the (possibly expensive) execution.
 *
 * Six-layer semantic mapping (the single authoritative routing of the 8 knobs):
 * - `density` / `complexity` → Geometry + Layout (count / scale)
 * - `energy` / `rhythm` / `turbulence` → Motion
 * - `softness` / `depth` → Material (via `semanticToMaterialOverrides`)
 * - `focus` → Layout
 */

import type { SemanticLayerId } from './seed'
import type { SemanticParameters } from './semantic'

/** How reproducible a stage's output is across runs. */
export type StageDeterminism = 'DETERMINISTIC' | 'TIME_DEPENDENT' | 'NON_DETERMINISTIC'

/** A declared edge in the semantic DAG. */
export interface StageDependency {
  readonly stageId: SemanticLayerId
  readonly required: boolean
}

/** Viewport dimensions passed into a stage (DIP, not device pixels). */
export interface StageViewport {
  readonly width: number
  readonly height: number
}

/** Everything a stage may read during a single run — all fields frozen. */
export interface StageContext {
  readonly seed: number
  readonly stageSeed: number
  readonly semantic: SemanticParameters
  readonly viewport: StageViewport
  readonly time: number
  readonly delta: number
  readonly tier: number
  readonly signal: AbortSignal
  readonly upstream: Readonly<Record<string, unknown>>
}

/** Metadata describing whether a result may be reused on the next run. */
export interface StageResultMetadata {
  readonly deterministic: boolean
  readonly cacheable: boolean
}

/** A single stage's committed output, wrapped with its hash provenance. */
export interface StageResult<TOut> {
  readonly layerId: SemanticLayerId
  readonly executionId: number
  readonly inputHash: string
  readonly outputHash: string
  readonly value: TOut
  readonly metadata: StageResultMetadata
}

/** Whether a stage's output is invariant across animation frames. */
export type StageKind = 'static' | 'dynamic'

/**
 * The execution unit of the Semantic Pipeline.
 *
 * @typeParam TOut - plain-data output type (hashable, no closures)
 */
export interface SemanticStage<TOut = unknown> {
  readonly id: SemanticLayerId
  readonly version: string
  readonly dependencies: readonly StageDependency[]
  readonly determinism: StageDeterminism
  readonly cacheable: boolean
  readonly kind: StageKind
  /** Build the hashable input descriptor from the run context + upstream outputs. */
  buildInput(ctx: StageContext, upstream: Readonly<Record<string, unknown>>): unknown
  /** Produce the plain-data output; MUST NOT mutate `ctx` or `upstream`. */
  execute(input: unknown, ctx: StageContext): TOut
}
