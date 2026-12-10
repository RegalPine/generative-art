/**
 * M6-06 — Dependency graph tests: order, cycle *paths*, robustness.
 *
 * The three claims this file exists to prove:
 *  1. the algorithms are **iterative** — a 5,000-node chain resolves without touching the
 *     call stack, which a recursive implementation could not claim;
 *  2. a cycle is reported as a **concrete path**, and only *required* cycles block (§11.8);
 *  3. the same input always yields the **same order** (determinism, no Map-iteration luck).
 */

import { describe, it, expect } from 'vitest'
import {
  createDependencyGraph,
  dependencyChainTo,
  detectCycles,
  edgesFromNodes,
  hasRequiredCycle,
  isCyclicNode,
  topoSort,
} from './graph'
import type { DependencyEdge } from './graph'

function edge(
  from: string,
  to: string,
  kind: 'required' | 'optional' = 'required',
): DependencyEdge {
  return { from, to, kind }
}

describe('M6-06 topological order', () => {
  it('puts dependencies before dependents', () => {
    const result = topoSort(['app', 'core', 'plugin'], [edge('app', 'core'), edge('app', 'plugin')])
    expect(result.complete).toBe(true)
    expect(result.order.indexOf('core')).toBeLessThan(result.order.indexOf('app'))
    expect(result.order.indexOf('plugin')).toBeLessThan(result.order.indexOf('app'))
  })

  it('settles every node in one drain — no rescanning', () => {
    const nodes = ['a', 'b', 'c', 'd', 'e']
    const edges = [edge('b', 'a'), edge('c', 'b'), edge('d', 'c'), edge('e', 'd')]
    const result = topoSort(nodes, edges)
    expect(result.settled).toBe(nodes.length)
    // Every node enters the frontier exactly once: pushes == nodes, proving a single pass.
    expect(result.frontierPushes).toBe(nodes.length)
    expect(result.order).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('is deterministic: the same input gives an identical order twice and across fresh graphs', () => {
    const nodes = ['zeta', 'alpha', 'mid', 'beta', 'omega']
    const edges = [
      edge('zeta', 'alpha'),
      edge('mid', 'alpha'),
      edge('beta', 'mid'),
      edge('omega', 'zeta'),
      edge('omega', 'beta'),
    ]
    const first = topoSort(nodes, edges).order
    const second = topoSort([...nodes].reverse(), edges).order
    expect(second).toEqual(first)
    expect(first).toEqual(['alpha', 'mid', 'beta', 'zeta', 'omega'])
  })

  it('survives a 5,000-node chain because the frontier is explicit, not the call stack', () => {
    const size = 5_000
    const nodes: string[] = []
    const edges: DependencyEdge[] = []
    for (let index = 0; index < size; index += 1) {
      const id = `n${String(index).padStart(5, '0')}`
      nodes.push(id)
      if (index > 0) edges.push(edge(id, `n${String(index - 1).padStart(5, '0')}`))
    }
    const result = topoSort(nodes, edges)
    expect(result.complete).toBe(true)
    expect(result.order).toHaveLength(size)
    expect(result.order[0]).toBe('n00000')
    expect(result.order.at(-1)).toBe(`n${String(size - 1).padStart(5, '0')}`)
  })

  it('reports a dependency that is simply not in the graph instead of dropping it', () => {
    const result = topoSort(['app'], [edge('app', 'absent')])
    expect(result.complete).toBe(false)
    expect(result.unresolved).toEqual([
      { from: 'app', dependency: 'absent', kind: 'required', reason: 'missing-node' },
    ])
  })

  it('treats an optional dangling dependency as non-blocking noise', () => {
    const result = topoSort(['app'], [edge('app', 'maybe', 'optional')])
    expect(result.unresolved[0]?.kind).toBe('optional')
    expect(result.blockingCycles).toEqual([])
  })
})

describe('M6-06 cycle paths', () => {
  it('names the exact triple a→b→c→a rather than returning a boolean', () => {
    const cycles = detectCycles(['a', 'b', 'c'], [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')])
    expect(cycles).toHaveLength(1)
    const cycle = cycles[0] as ReturnType<typeof detectCycles>[number]
    expect(cycle.nodes).toEqual(['a', 'b', 'c'])
    expect(cycle.path).toEqual(['a', 'b', 'c', 'a'])
    expect(cycle.requiredOnly).toBe(true)
  })

  it('reports one cycle per loop even when entered from several roots', () => {
    const nodes = ['a', 'b', 'c', 'd']
    const edges = [edge('a', 'b'), edge('b', 'c'), edge('c', 'a'), edge('d', 'a')]
    expect(detectCycles(nodes, edges)).toHaveLength(1)
    expect(detectCycles([...nodes].reverse(), [...edges].reverse())).toHaveLength(1)
  })

  it('separates two independent loops', () => {
    const nodes = ['a', 'b', 'x', 'y']
    const edges = [edge('a', 'b'), edge('b', 'a'), edge('x', 'y'), edge('y', 'x')]
    const cycles = detectCycles(nodes, edges)
    expect(cycles.map((cycle) => cycle.path.join('→'))).toEqual(['a→b→a', 'x→y→x'])
  })

  it('catches a self-dependency, which a DFS cannot see on its own', () => {
    const cycles = detectCycles(['solo'], [edge('solo', 'solo')])
    expect(cycles).toHaveLength(1)
    expect(cycles[0]?.path).toEqual(['solo', 'solo'])
    expect(isCyclicNode(cycles, 'solo')).toBe(true)
  })

  it('marks a loop containing an optional edge advisory, not blocking (§11.8)', () => {
    const nodes = ['a', 'b']
    const edges = [edge('a', 'b'), edge('b', 'a', 'optional')]
    const cycles = detectCycles(nodes, edges)
    expect(cycles).toHaveLength(1)
    expect(cycles[0]?.requiredOnly).toBe(false)
    expect(hasRequiredCycle(nodes, edges)).toBe(false)
    expect(topoSort(nodes, edges).blockingCycles).toEqual([])
  })

  it('leaves the cyclic nodes unsettled so the caller can see who is stuck', () => {
    const nodes = ['a', 'b', 'c', 'innocent']
    const edges = [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')]
    const result = topoSort(nodes, edges)
    expect(result.order).toEqual(['innocent'])
    expect(result.settled).toBe(1)
    expect(result.complete).toBe(false)
    expect(result.cycles[0]?.path).toEqual(['a', 'b', 'c', 'a'])
  })
})

describe('M6-06 graph container', () => {
  it('keeps required and optional edges in separate tables', () => {
    const graph = createDependencyGraph([
      { id: 'app', dependencies: [{ id: 'core' }, { id: 'maybe', optional: true }] },
    ])
    expect(graph.requiredEdges().map((entry) => entry.to)).toEqual(['core'])
    expect(graph.optionalEdges().map((entry) => entry.to)).toEqual(['maybe'])
    expect(graph.dependenciesOf('app')).toEqual(['core', 'maybe'])
    expect(graph.dependenciesOf('app', 'required')).toEqual(['core'])
    expect(graph.dependentsOf('core')).toEqual(['app'])
    expect(graph.hasNode('maybe')).toBe(true)
    expect(graph.size()).toBe(3)
  })

  it('accepts the loose spec form and flattens it into edges', () => {
    const edges = edgesFromNodes([
      { id: 'a', dependencies: [{ id: 'b' }, { id: 'c', optional: true }] },
      { id: 'b' },
    ])
    expect(edges).toEqual([
      { from: 'a', to: 'b', kind: 'required' },
      { from: 'a', to: 'c', kind: 'optional' },
    ])
  })

  it('answers "who needs this" with a concrete chain', () => {
    const edges = [edge('leaf', 'mid'), edge('mid', 'root')]
    expect(dependencyChainTo(['leaf', 'mid', 'root'], edges, 'root')).toEqual([
      'leaf',
      'mid',
      'root',
    ])
    expect(dependencyChainTo(['leaf', 'mid', 'root'], edges, 'unknown')).toEqual([])
  })

  it('clear() drops nodes and both adjacency tables', () => {
    const graph = createDependencyGraph([{ id: 'a', dependencies: [{ id: 'b' }] }])
    graph.clear()
    expect(graph.size()).toBe(0)
    expect(graph.edges()).toEqual([])
    expect(graph.topoSort().order).toEqual([])
  })

  it('is idempotent about duplicate declarations (an in-degree cannot strand a node)', () => {
    const nodes = ['app', 'core']
    const edges = [edge('app', 'core'), edge('app', 'core')]
    const result = topoSort(nodes, edges)
    expect(result.complete).toBe(true)
    expect(result.order).toEqual(['core', 'app'])
  })
})
