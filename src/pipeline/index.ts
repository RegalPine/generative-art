/**
 * M1-08/09 — Pipeline barrel.
 *
 * Re-exports the DAG execution engine. `src/pipeline/` depends only on
 * `src/domain/` (leaf) — never on renderer / runtime / core — keeping the
 * dependency direction acyclic. Public curation happens in Step 7.
 */

export { createSemanticPipeline } from './pipeline'
export type {
  PipelineMode,
  PipelineInput,
  PipelineRunOptions,
  PipelineRunResult,
  SemanticPipeline,
  StageResultSet,
} from './pipeline'

export { validateStageGraph, topoOrder } from './dag'
export { fnv1a, stableStringify, hashOf } from './hash'
