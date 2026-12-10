/**
 * M6-06 — Dependency graph: topological ordering and cycle *paths* (GAQ-07-05).
 *
 * `writing-block (50).md` requires the resolver to answer "which nodes form the cycle", not
 * merely "there is a cycle" — a boolean tells a user nothing to fix. So {@link detectCycles}
 * returns concrete paths (`a → b → c → a`) and {@link topoSort} reports which edges are
 * unresolved and which cycles actually block order.
 *
 * Both algorithms are **iterative with explicit stacks**. A recursive DFS over a
 * plugin-supplied graph would let hostile or deeply-chained manifests blow the call stack,
 * and a stack overflow inside the extension loader is precisely the failure this layer exists
 * to classify. Iteration is therefore a robustness requirement here, not a style choice.
 *
 * Required and optional edges live in **separate tables** (§11.8): a required cycle is
 * blocking, an optional one is advisory. Ordering honours both kinds whenever both can be
 * satisfied, so an optional edge never silently vanishes from the resolution report.
 *
 * Determinism: nodes and adjacency lists are visited in lexicographic order, so identical
 * input always yields an identical order — the property the plan names
 * (`同输入两次拓扑序逐项相等`).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

/* ── Vocabulary ───────────────────────────────────────────────────────────── */

/** §11.8 edge weights: only `required` edges may block activation. */
export type DependencyEdgeKind = 'required' | 'optional'

/** `from` depends on `to`. */
export interface DependencyEdge {
  readonly from: string
  readonly to: string
  readonly kind: DependencyEdgeKind
}

/** A node plus the dependency declarations that produced its outgoing edges. */
export interface DependencyNodeInput {
  readonly id: string
  readonly dependencies?: readonly { readonly id: string; readonly optional?: boolean }[]
}

/** A concrete cycle: `path` repeats its first node at the end so it reads as a loop. */
export interface DependencyCycle {
  readonly nodes: readonly string[]
  readonly path: readonly string[]
  /** True when every edge in the loop is required, i.e. §11.8 forbids it outright. */
  readonly requiredOnly: boolean
}

/** An edge naming something the graph does not contain (or naming itself). */
export interface UnresolvedEdge {
  readonly from: string
  readonly dependency: string
  readonly kind: DependencyEdgeKind
  readonly reason: 'missing-node' | 'self-dependency'
}

export interface TopoSortResult {
  /** Ids in dependency-first order. May be partial when the graph is not resolvable. */
  readonly order: readonly string[]
  readonly unresolved: readonly UnresolvedEdge[]
  readonly cycles: readonly DependencyCycle[]
  /** Cycles made only of required edges — the ones that must fail activation. */
  readonly blockingCycles: readonly DependencyCycle[]
  /** True when every node settled and nothing required was left dangling. */
  readonly complete: boolean
  /** Evidence counters: one Kahn drain, no re-scanning. */
  readonly settled: number
  readonly frontierPushes: number
}

/* ── Graph container (two adjacency tables + reverse index) ───────────────── */

export interface DependencyGraph {
  addNode(id: string): void
  hasNode(id: string): boolean
  addEdge(from: string, to: string, kind?: DependencyEdgeKind): void
  nodes(): readonly string[]
  size(): number
  requiredEdges(): readonly DependencyEdge[]
  optionalEdges(): readonly DependencyEdge[]
  dependenciesOf(id: string, kind?: DependencyEdgeKind): readonly string[]
  dependentsOf(id: string): readonly string[]
  edges(): readonly DependencyEdge[]
  topoSort(): TopoSortResult
  detectCycles(): readonly DependencyCycle[]
  /** One concrete chain of dependents ending at `id` — the "who needs this" answer. */
  explainDependency(id: string): readonly string[]
  clear(): void
}

/**
 * Build a mutable graph. Edges pointing at nodes nobody registered are *kept*, because that
 * is how a missing dependency gets reported instead of being dropped on the floor.
 */
export function createDependencyGraph(seed?: Iterable<DependencyNodeInput>): DependencyGraph {
  const nodeSet = new Set<string>()
  const required = new Map<string, Set<string>>()
  const optional = new Map<string, Set<string>>()
  const reverse = new Map<string, Set<string>>()

  function link(table: Map<string, Set<string>>, from: string, to: string): void {
    const bucket = table.get(from)
    if (bucket) bucket.add(to)
    else table.set(from, new Set([to]))
  }

  function addNode(id: string): void {
    nodeSet.add(id)
  }

  function addEdge(from: string, to: string, kind: DependencyEdgeKind = 'required'): void {
    addNode(from)
    addNode(to)
    link(kind === 'optional' ? optional : required, from, to)
    link(reverse, to, from)
  }

  function tablesFor(kind?: DependencyEdgeKind): readonly Map<string, Set<string>>[] {
    if (kind === 'required') return [required]
    if (kind === 'optional') return [optional]
    return [required, optional]
  }

  function outgoing(id: string, kind?: DependencyEdgeKind): readonly string[] {
    const merged = new Set<string>()
    for (const table of tablesFor(kind)) {
      const bucket = table.get(id)
      if (bucket) for (const target of bucket) merged.add(target)
    }
    return [...merged].sort()
  }

  function allEdges(): DependencyEdge[] {
    const edges: DependencyEdge[] = []
    for (const [from, targets] of required) {
      for (const to of targets) edges.push({ from, to, kind: 'required' })
    }
    for (const [from, targets] of optional) {
      for (const to of targets) edges.push({ from, to, kind: 'optional' })
    }
    return edges
  }

  for (const node of seed ?? []) {
    addNode(node.id)
    for (const dependency of node.dependencies ?? []) {
      addEdge(node.id, dependency.id, dependency.optional === true ? 'optional' : 'required')
    }
  }

  return {
    addNode,
    hasNode: (id) => nodeSet.has(id),
    addEdge,
    nodes: () => [...nodeSet].sort(),
    size: () => nodeSet.size,
    requiredEdges: () => allEdges().filter((edge) => edge.kind === 'required'),
    optionalEdges: () => allEdges().filter((edge) => edge.kind === 'optional'),
    dependenciesOf: (id, kind) => outgoing(id, kind),
    dependentsOf: (id) => [...(reverse.get(id) ?? [])].sort(),
    edges: () => allEdges(),
    topoSort: () => topoSort([...nodeSet], allEdges()),
    detectCycles: () => detectCycles([...nodeSet], allEdges()),
    explainDependency: (id) => dependencyChainTo([...nodeSet], allEdges(), id),
    clear() {
      nodeSet.clear()
      required.clear()
      optional.clear()
      reverse.clear()
    },
  }
}

/** Flatten manifest-shaped input into edges, splitting required from optional declarations. */
export function edgesFromNodes(nodes: Iterable<DependencyNodeInput>): DependencyEdge[] {
  const edges: DependencyEdge[] = []
  for (const node of nodes) {
    for (const dependency of node.dependencies ?? []) {
      edges.push({
        from: node.id,
        to: dependency.id,
        kind: dependency.optional === true ? 'optional' : 'required',
      })
    }
  }
  return edges
}

/* ── Kahn (iterative) ─────────────────────────────────────────────────────── */

/** Insert into a descending-sorted array so `pop()` yields the smallest id in O(1). */
function insertDescending(list: string[], value: string): void {
  let low = 0
  let high = list.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if ((list[mid] as string) < value) high = mid
    else low = mid + 1
  }
  list.splice(low, 0, value)
}

/**
 * Topologically order a dependency graph with Kahn's algorithm over an explicit frontier.
 *
 * Edge direction convention: `from → to` means "`from` needs `to`", so a node is ready only
 * once every node it depends on has settled — dependency-first.
 */
export function topoSort(
  nodes: readonly string[],
  edges: readonly DependencyEdge[],
): TopoSortResult {
  const known = new Set(nodes)
  const sortedNodes = [...nodes].sort()
  const pendingCount = new Map<string, number>()
  /** who waits on a node (reverse adjacency) */
  const waiters = new Map<string, string[]>()
  const unresolved: UnresolvedEdge[] = []
  let frontierPushes = 0

  for (const id of sortedNodes) pendingCount.set(id, 0)

  // Deduplicate by (from,to,kind): re-adding the same declaration must not strand a node
  // behind an in-degree that can never reach zero.
  const seen = new Set<string>()
  for (const edge of edges) {
    const key = `${edge.from}\u0000${edge.to}\u0000${edge.kind}`
    if (seen.has(key)) continue
    seen.add(key)
    if (edge.from === edge.to) {
      unresolved.push({
        from: edge.from,
        dependency: edge.to,
        kind: edge.kind,
        reason: 'self-dependency',
      })
      continue
    }
    if (!known.has(edge.to) || !known.has(edge.from)) {
      unresolved.push({
        from: edge.from,
        dependency: edge.to,
        kind: edge.kind,
        reason: 'missing-node',
      })
      continue
    }
    pendingCount.set(edge.from, (pendingCount.get(edge.from) ?? 0) + 1)
    const bucket = waiters.get(edge.to)
    if (bucket) bucket.push(edge.from)
    else waiters.set(edge.to, [edge.from])
  }
  for (const bucket of waiters.values()) bucket.sort()

  const frontier: string[] = []
  for (const id of sortedNodes) {
    if ((pendingCount.get(id) ?? 0) === 0) {
      insertDescending(frontier, id)
      frontierPushes += 1
    }
  }

  const order: string[] = []
  const settled = new Set<string>()
  while (frontier.length > 0) {
    const current = frontier.pop() as string
    if (settled.has(current)) continue
    settled.add(current)
    order.push(current)
    for (const waiter of waiters.get(current) ?? []) {
      const remaining = (pendingCount.get(waiter) ?? 0) - 1
      pendingCount.set(waiter, remaining)
      if (remaining === 0) {
        insertDescending(frontier, waiter)
        frontierPushes += 1
      }
    }
  }

  const cycles = detectCycles(nodes, edges)
  const blockingCycles = cycles.filter((cycle) => cycle.requiredOnly)
  // A required dependency that names nothing in the graph is as blocking as a cycle: the
  // dependent can never be initialised, whatever order we produce.
  const blockingGaps = unresolved.some(
    (entry) => entry.kind === 'required' && entry.reason === 'missing-node',
  )
  return {
    order,
    unresolved,
    cycles,
    blockingCycles,
    complete:
      !blockingGaps &&
      settled.size === known.size &&
      blockingCycles.length === 0 &&
      order.length === known.size,
    settled: settled.size,
    frontierPushes,
  }
}

/* ── Cycles (iterative DFS with an on-stack set) ──────────────────────────── */

interface DfsFrame {
  readonly node: string
  neighborIndex: number
}

/**
 * Find every cycle, as concrete paths. Iterative on purpose — see the module header. Cycles
 * are normalized to their lexicographically smallest rotation so the same loop entered from
 * two different roots is reported exactly once.
 */
export function detectCycles(
  nodes: readonly string[],
  edges: readonly DependencyEdge[],
): readonly DependencyCycle[] {
  const known = new Set(nodes)
  const adjacency = new Map<string, string[]>()
  const requiredEdge = new Set<string>()
  const selfEdges = new Set<string>()

  function noteEdge(edge: DependencyEdge): void {
    if (edge.kind === 'required') requiredEdge.add(`${edge.from}\u0000${edge.to}`)
  }

  for (const edge of edges) {
    if (!known.has(edge.from) || !known.has(edge.to)) continue
    noteEdge(edge)
    if (edge.from === edge.to) {
      selfEdges.add(edge.from)
      continue
    }
    const bucket = adjacency.get(edge.from)
    if (bucket) {
      if (!bucket.includes(edge.to)) bucket.push(edge.to)
    } else {
      adjacency.set(edge.from, [edge.to])
    }
  }
  for (const bucket of adjacency.values()) bucket.sort()

  const found = new Map<string, DependencyCycle>()

  function recordCycle(rotation: readonly string[], first: string): void {
    const requiredOnly = rotation.every((node, index) => {
      const next = rotation[(index + 1) % rotation.length] as string
      return requiredEdge.has(`${node}\u0000${next}`)
    })
    found.set(rotation.join('\u0000'), {
      nodes: [...rotation].sort(),
      path: [...rotation, first],
      requiredOnly,
    })
  }

  // A self-dependency is the one cycle shape the DFS below cannot see (the node is popped
  // before its own back-edge is examined), so it is enumerated from the edge list.
  for (const id of sortedUnique(selfEdges)) recordCycle([id], id)

  const finished = new Set<string>()
  const onStack = new Set<string>()
  const stack: DfsFrame[] = []
  const path: string[] = []

  for (const root of sortedUnique(nodes)) {
    if (finished.has(root)) continue
    onStack.add(root)
    path.push(root)
    stack.push({ node: root, neighborIndex: 0 })

    while (stack.length > 0) {
      const frame = stack[stack.length - 1] as DfsFrame
      const neighbors = adjacency.get(frame.node)
      const neighbor =
        neighbors !== undefined && frame.neighborIndex < neighbors.length
          ? neighbors[frame.neighborIndex]
          : undefined
      if (neighbor === undefined) {
        stack.pop()
        onStack.delete(frame.node)
        finished.add(frame.node)
        path.pop()
        continue
      }
      frame.neighborIndex += 1
      if (onStack.has(neighbor)) {
        const start = path.indexOf(neighbor)
        if (start < 0) continue
        const loop = path.slice(start)
        const rotation = smallestRotation(loop)
        recordCycle(rotation, rotation[0] as string)
        continue
      }
      if (finished.has(neighbor)) continue
      onStack.add(neighbor)
      path.push(neighbor)
      stack.push({ node: neighbor, neighborIndex: 0 })
    }
  }

  return [...found.values()].sort((a, b) => compareText(a.path[0] ?? '', b.path[0] ?? ''))
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort()
}

function compareText(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/** Rotate a cycle so it starts at its smallest id — the canonical form for dedup. */
function smallestRotation(loop: readonly string[]): readonly string[] {
  let bestIndex = 0
  for (let index = 1; index < loop.length; index += 1) {
    if ((loop[index] as string) < (loop[bestIndex] as string)) bestIndex = index
  }
  return [...loop.slice(bestIndex), ...loop.slice(0, bestIndex)]
}

/**
 * One concrete chain ending at `target`, i.e. `[dependent, …, target]` — the answer to
 * "which extension actually needs this one?". Chosen deterministically as the
 * lexicographically smallest reachable dependent; the chain itself is the BFS-shortest one.
 */
export function dependencyChainTo(
  nodes: readonly string[],
  edges: readonly DependencyEdge[],
  target: string,
): readonly string[] {
  if (!new Set(nodes).has(target)) return []
  const reverse = new Map<string, string[]>()
  for (const edge of edges) {
    if (edge.from === edge.to) continue
    const bucket = reverse.get(edge.to)
    if (bucket) {
      if (!bucket.includes(edge.from)) bucket.push(edge.from)
    } else {
      reverse.set(edge.to, [edge.from])
    }
  }

  const previous = new Map<string, string>()
  const queue: string[] = [target]
  const visited = new Set<string>([target])
  while (queue.length > 0) {
    const current = queue.shift() as string
    const dependents = reverse.get(current)
    if (!dependents) continue
    for (const dependent of [...dependents].sort()) {
      if (visited.has(dependent)) continue
      visited.add(dependent)
      previous.set(dependent, current)
      queue.push(dependent)
    }
  }

  for (const candidate of sortedUnique(visited)) {
    if (candidate === target) continue
    const chain: string[] = [candidate]
    let walker = candidate
    for (;;) {
      const next = previous.get(walker)
      if (next === undefined) break
      chain.push(next)
      walker = next
    }
    return chain
  }
  return []
}

/** Does the graph contain a cycle made only of required edges? (§11.8) */
export function hasRequiredCycle(
  nodes: readonly string[],
  edges: readonly DependencyEdge[],
): boolean {
  return detectCycles(nodes, edges).some((cycle) => cycle.requiredOnly)
}

/** Does `id` participate in any cycle? Handy for the conflict report's "blame" column. */
export function isCyclicNode(cycles: readonly DependencyCycle[], id: string): boolean {
  return cycles.some((cycle) => cycle.nodes.includes(id))
}
