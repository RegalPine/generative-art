/**
 * M1-08/09 — The Semantic Pipeline execution engine.
 *
 * Responsibilities:
 * - Execute the six layers as a real DAG (order comes from {@link topoOrder}, not
 *   the registration array) —反驳约束 7 / GAQ-12-01 §6.3.
 * - Cache per-stage results inside the instance, keyed by a hash of the stage's
 *   *declared* input + upstream output hashes + sub-seed + version + tier. A
 *   cached result is reused only when the stage is `DETERMINISTIC` and `cacheable`.
 * - Commit transactionally: a run replaces the last committed results only when
 *   every stage succeeds and nothing aborted. Failure / cancellation leave the
 *   previous committed state untouched (GAP-009 slice-level semantics).
 * - Support `FULL` (recompute everything) and `INCREMENTAL` (reuse unchanged
 *   upstream subtrees) modes.
 */

import type { SemanticLayerId } from '../domain/seed'
import { deriveStageSeed } from '../domain/seed'
import type { SemanticParameters } from '../domain/semantic'
import { normalizeSemantic } from '../domain/semantic'
import type { StageContext, StageResult, SemanticStage } from '../domain/stage'
import { createPipelineError } from '../domain/errors'
import { hashOf } from './hash'
import { topoOrder, validateStageGraph } from './dag'

export type PipelineMode = 'FULL' | 'INCREMENTAL'

/** Per-run inputs handed to the pipeline. */
export interface PipelineInput {
  readonly semantic: Partial<SemanticParameters>
  readonly seed: number
  readonly viewport: { readonly width: number; readonly height: number }
  readonly time?: number
  readonly delta?: number
  readonly tier?: number
}

export interface PipelineRunOptions {
  readonly mode?: PipelineMode
  readonly signal?: AbortSignal
}

export type StageResultSet = Readonly<Partial<Record<SemanticLayerId, StageResult<unknown>>>>

export interface PipelineRunResult {
  readonly executionId: number
  readonly mode: PipelineMode
  readonly order: readonly SemanticLayerId[]
  readonly results: StageResultSet
  /** Layers whose value was recomputed (vs. served from cache) during this run. */
  readonly recomputed: readonly SemanticLayerId[]
}

export interface SemanticPipeline {
  readonly stages: readonly SemanticStage<unknown>[]
  readonly order: readonly SemanticLayerId[]
  run(input: PipelineInput, options?: PipelineRunOptions): PipelineRunResult
  /** The last successfully committed result set (empty before the first run). */
  getCommitted(): StageResultSet
}

/**
 * Create a pipeline bound to a set of stages.
 *
 * @throws PipelineError if the declared graph is invalid (duplicate / unknown /
 *   missing / cyclic).
 */
export function createSemanticPipeline(
  stages: readonly SemanticStage<unknown>[],
): SemanticPipeline {
  validateStageGraph(stages)
  const order = topoOrder(stages)
  const byId = new Map<SemanticLayerId, SemanticStage<unknown>>(stages.map((s) => [s.id, s]))

  // Instance-scoped mutable state.
  let committed: Partial<Record<SemanticLayerId, StageResult<unknown>>> = {}
  const cache = new Map<string, StageResult<unknown>>()
  let executionSeq = 0

  function run(input: PipelineInput, options: PipelineRunOptions = {}): PipelineRunResult {
    const mode: PipelineMode = options.mode ?? 'FULL'
    const signal = options.signal ?? new AbortController().signal
    const executionId = ++executionSeq

    const semantic = normalizeSemantic(input.semantic)
    const tier = input.tier ?? 0
    const time = input.time ?? 0
    const delta = input.delta ?? 0
    const viewport = Object.freeze({
      width: input.viewport.width,
      height: input.viewport.height,
    })

    const nextResults: Partial<Record<SemanticLayerId, StageResult<unknown>>> = {}
    const recomputed: SemanticLayerId[] = []

    for (const id of order) {
      if (signal.aborted) {
        throw createPipelineError('CANCELLED', `Pipeline cancelled before stage "${id}"`)
      }
      const stage = byId.get(id)
      /* v8 ignore next 3 */
      if (!stage) {
        throw createPipelineError('DEPENDENCY_MISSING', `Stage "${id}" vanished mid-run`)
      }
      const stageSeed = deriveStageSeed(input.seed, id)

      // Assemble this stage's upstream view from its declared dependencies only.
      const upstream: Record<string, unknown> = {}
      const upstreamHashes: Record<string, string> = {}
      for (const dep of stage.dependencies) {
        const depResult = nextResults[dep.stageId]
        if (depResult) {
          upstream[dep.stageId] = depResult.value
          upstreamHashes[dep.stageId] = depResult.outputHash
        }
      }

      const ctx: StageContext = Object.freeze({
        seed: input.seed,
        stageSeed,
        semantic,
        viewport,
        time,
        delta,
        tier,
        signal,
        upstream: Object.freeze(upstream),
      })

      const declared = stage.buildInput(ctx, ctx.upstream)
      const inputHash = hashOf({
        declared,
        upstreamHashes,
        stageSeed,
        version: stage.version,
        tier,
      })

      const canReuse =
        mode === 'INCREMENTAL' && stage.determinism === 'DETERMINISTIC' && stage.cacheable
      const cached = canReuse ? cache.get(inputHash) : undefined

      let result: StageResult<unknown>
      if (cached && cached.inputHash === inputHash) {
        // Re-stamp with the current execution id but keep the cached value.
        result = Object.freeze({ ...cached, executionId })
      } else {
        let value: unknown
        try {
          value = stage.execute(declared, ctx)
        } catch (cause) {
          throw createPipelineError(
            'STAGE_FAILED',
            `Stage "${id}" failed during execution`,
            cause,
          )
        }
        if (signal.aborted) {
          throw createPipelineError('CANCELLED', `Pipeline cancelled during stage "${id}"`)
        }
        const outputHash = hashOf(value)
        result = Object.freeze({
          layerId: id,
          executionId,
          inputHash,
          outputHash,
          value,
          metadata: Object.freeze({
            deterministic: stage.determinism === 'DETERMINISTIC',
            cacheable: stage.cacheable,
          }),
        })
        if (stage.determinism === 'DETERMINISTIC' && stage.cacheable) {
          cache.set(inputHash, result)
        }
        recomputed.push(id)
      }

      nextResults[id] = result
    }

    // Transactional commit: reached only when every stage succeeded and no abort
    // occurred, so any throw above leaves `committed` untouched.
    committed = nextResults
    return {
      executionId,
      mode,
      order,
      results: Object.freeze(nextResults),
      recomputed: Object.freeze(recomputed),
    }
  }

  return {
    stages,
    order,
    run,
    getCommitted: () => committed,
  }
}
