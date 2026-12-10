/**
 * M1-08 — Semantic DAG validation and deterministic topological ordering.
 *
 * The pipeline MUST run over a real dependency graph, not a hard-coded array
 * order (GAQ-12-01 §6.3). `topoOrder` therefore derives execution order from the
 * stages' declared dependencies, and breaks ties by `stageId` lexicographic order
 * so the resulting sequence is fully deterministic regardless of the order the
 * stages were registered in.
 */

import type { SemanticLayerId } from '../domain/seed'
import type { SemanticStage } from '../domain/stage'
import { createPipelineError } from '../domain/errors'

/**
 * Validate the stage graph before execution.
 *
 * @throws PipelineError `DEPENDENCY_UNDECLARED` on duplicate stage ids or a
 *   dependency referencing an id that is not registered; `DEPENDENCY_MISSING`
 *   when a *required* dependency is absent from the graph.
 */
export function validateStageGraph(stages: readonly SemanticStage<unknown>[]): void {
  const ids = new Set<SemanticLayerId>()
  for (const stage of stages) {
    if (ids.has(stage.id)) {
      throw createPipelineError(
        'DEPENDENCY_UNDECLARED',
        `Duplicate stage id "${stage.id}" — the graph may not declare a layer twice`,
      )
    }
    ids.add(stage.id)
  }

  for (const stage of stages) {
    for (const dep of stage.dependencies) {
      const known = ids.has(dep.stageId)
      if (!known) {
        // A required dependency points at a layer that is not registered — hard
        // failure. An optional one referencing an unregistered layer is simply
        // ignored at run time, so only surface it as undeclared when required.
        if (dep.required) {
          throw createPipelineError(
            'DEPENDENCY_MISSING',
            `Stage "${stage.id}" requires dependency "${dep.stageId}" which is not registered`,
          )
        }
        throw createPipelineError(
          'DEPENDENCY_UNDECLARED',
          `Stage "${stage.id}" references unknown dependency "${dep.stageId}"`,
        )
      }
      if (dep.stageId === stage.id) {
        throw createPipelineError('DEPENDENCY_CYCLE', `Stage "${stage.id}" depends on itself`)
      }
    }
  }
}

/**
 * Produce a deterministic execution order via Kahn's algorithm.
 *
 * Ties (multiple stages with in-degree 0) are resolved by ascending `stageId`, so
 * the order is stable and independent of registration order.
 *
 * @throws PipelineError `DEPENDENCY_CYCLE` if the graph cannot be fully drained.
 */
export function topoOrder(stages: readonly SemanticStage<unknown>[]): SemanticLayerId[] {
  const byId = new Map<SemanticLayerId, SemanticStage<unknown>>(stages.map((s) => [s.id, s]))

  const inDegree = new Map<SemanticLayerId, number>()
  const dependents = new Map<SemanticLayerId, SemanticLayerId[]>()
  for (const stage of stages) {
    if (!inDegree.has(stage.id)) inDegree.set(stage.id, 0)
    if (!dependents.has(stage.id)) dependents.set(stage.id, [])
  }

  for (const stage of stages) {
    // Deduplicate: a stage listing the same dependency twice must not double-count.
    const uniqueDeps = new Set<SemanticLayerId>()
    for (const dep of stage.dependencies) {
      if (byId.has(dep.stageId) && dep.stageId !== stage.id) uniqueDeps.add(dep.stageId)
    }
    for (const dep of uniqueDeps) {
      inDegree.set(stage.id, (inDegree.get(stage.id) ?? 0) + 1)
      dependents.get(dep)!.push(stage.id)
    }
  }

  const ready: SemanticLayerId[] = []
  for (const [id, degree] of inDegree) {
    if (degree === 0) ready.push(id)
  }
  ready.sort()

  const order: SemanticLayerId[] = []
  while (ready.length > 0) {
    const id = ready.shift() as SemanticLayerId
    order.push(id)
    for (const next of dependents.get(id) ?? []) {
      const degree = (inDegree.get(next) ?? 0) - 1
      inDegree.set(next, degree)
      if (degree === 0) {
        ready.push(next)
        ready.sort()
      }
    }
  }

  if (order.length !== stages.length) {
    throw createPipelineError(
      'DEPENDENCY_CYCLE',
      'Dependency cycle detected — topological sort could not drain all stages',
    )
  }
  return order
}
