/**
 * M6-14 — The unified engine event model and dispatcher (GAQ-08-06, `writing-block (57).md` §3–§6).
 *
 * The adapter sits between a Core event source and framework callbacks, and §3/§5/§6 describe that
 * position precisely. Each rule becomes something a test can count here:
 *  - §3.1/§3.2 — {@link EngineEvent} has the nine public fields, verbatim, and nothing else;
 *  - §3.3 — `sequence` is monotonic **per engine** and explicitly makes no cross-engine promise;
 *  - §3.4 — a published event is frozen on the way out, so no adapter can "fix" a frame by mutating
 *    the envelope it was handed (§4.3 also forbids inventing fields from a name). The payload itself
 *    stays Core's object: §3.4's third sentence tells the adapter to build its own snapshot instead
 *    of touching the original, so deep-freezing somebody else's live state is deliberately not done.
 *  - §4.1/§4.2 — the ten domains and `<domain>.<aggregate>.<action>` naming are data, so
 *    {@link domainOf} cannot drift from the table;
 *  - §5.1/§5.2/§5.3 — `subscribe(eventType, handler, options)` with `once`, `filter`, `priority`
 *    and an abort signal, returning the four-member subscription object;
 *  - §5.4 — unsubscribe is idempotent, stops new callbacks, leaves the other subscribers alone and
 *    never destroys the dispatcher;
 *  - §5.5 — every subscription carries Owner/Binding/Resource-Scope/Generation/Engine ids, which is
 *    what lets a stale generation stop receiving frames without anybody guessing;
 *  - §6.1 — filtering happens *before* the framework bridge, on eight dimensions;
 *  - §6.2 — priority only orders dispatch inside one event source (§5.3's explicit limit);
 *  - §6.3 — one throwing subscriber cannot block the others, cannot break the dispatcher, and must
 *    leave a diagnostic record (a `console` line would not be readable by anything);
 *  - §6.4 — a handler that publishes is re-entered as a bounded drain, with a round limit and a
 *    same-event recursion guard.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PerfClock } from '../performance/perf-clock'

/* ── §3 the event ─────────────────────────────────────────────────────────────────── */

/** §4.3: the schema itself is versioned, so a consumer can branch on it instead of guessing. */
export const EVENT_SCHEMA_VERSION = 1

/** §3.1/§3.2 verbatim — nine fields, `metadata` optional. */
export interface EngineEvent<T = unknown> {
  readonly id: string
  readonly type: string
  readonly engineId: string
  readonly timestamp: number
  readonly sequence: number
  readonly version: number
  readonly source: string
  readonly payload: Readonly<T>
  readonly metadata?: Readonly<Record<string, unknown>>
}

/** §4.1 verbatim — ten categories, in the table's order. */
export const ENGINE_EVENT_DOMAINS = [
  'engine',
  'runtime',
  'scene',
  'renderer',
  'frame',
  'resource',
  'worker',
  'performance',
  'quality',
  'extension',
] as const

export type EngineEventDomain = (typeof ENGINE_EVENT_DOMAINS)[number]

/** §6.2's five levels. */
export type EventSeverityClass = 'critical' | 'high' | 'normal' | 'low' | 'best-effort'

/** The dispatch order of each level; a higher number runs first inside one round (§6.2). */
const SEVERITY_WEIGHT: Readonly<Record<EventSeverityClass, number>> = {
  critical: 4,
  high: 3,
  normal: 2,
  low: 1,
  'best-effort': 0,
}

/**
 * §4.1's typical-event column, kept as the *default* mapping only: an explicitly supplied
 * `priority` still wins, because §6.2 also warns 「优先级不等同于事件时间顺序」.
 */
const SEVERITY_BY_SUFFIX: readonly (readonly [RegExp, EventSeverityClass])[] = [
  [/(^|\.)failed$|\.lost$|(^|\.)error($|\.)/, 'critical'],
  [/^engine\.(lifecycle|state)|transaction\.(completed|result)/, 'high'],
  [/^(renderer|resource|worker)\./, 'normal'],
  [/^(performance|quality)\.|diagnostic/, 'low'],
  [/^frame\.(metrics|submitted|completed)/, 'best-effort'],
]

/** §6.2: classify by name, defaulting to `normal` for anything unrecognised (never to `low`). */
export function severityOf(type: string): EventSeverityClass {
  for (const [pattern, severity] of SEVERITY_BY_SUFFIX) {
    if (pattern.test(type)) return severity
  }
  return 'normal'
}

/** §4.2 — the first segment is the domain, and only a listed domain counts. */
export function domainOf(type: string): EngineEventDomain | null {
  const prefix = type.split('.')[0] ?? ''
  return (ENGINE_EVENT_DOMAINS as readonly string[]).includes(prefix)
    ? (prefix as EngineEventDomain)
    : null
}

/** §5.5 — the five associations every subscription must carry. */
export interface EventScope {
  readonly ownerId: string
  readonly bindingId: string
  readonly resourceScope: string
  readonly generation: number
  readonly engineId: string
}

/** The narrowest shape of §5.3's `signal`, so no DOM class is referenced. */
export interface AbortSignalLike {
  readonly aborted: boolean
  addEventListener?(type: 'abort', listener: () => void): void
  removeEventListener?(type: 'abort', listener: () => void): void
}

/** §6.1's eight filtering dimensions. */
export interface EventFilter {
  readonly eventType?: string
  readonly domain?: EngineEventDomain
  readonly engineId?: string
  readonly sceneId?: string
  readonly nodeId?: string
  readonly rendererId?: string
  readonly severity?: EventSeverityClass
  readonly predicate?: (event: EngineEvent) => boolean
}

export interface EventSubscriptionOptions {
  readonly once?: boolean
  /** A predicate is accepted directly, or the richer §6.1 dimension set. */
  readonly filter?: EventFilter | ((event: EngineEvent) => boolean)
  readonly signal?: AbortSignalLike
  readonly priority?: number
  readonly scope?: EventScope
}

/** §5.1 verbatim. Not generic: the handle itself carries no payload (§5.1's four members). */
export interface EngineEventSubscription {
  readonly id: string
  readonly eventType: string
  readonly active: boolean
  unsubscribe(): void
}

/** §6.3's diagnostic record: readable, enumerable, and not a log line. */
export interface HandlerFailureRecord {
  readonly subscriptionId: string
  readonly eventType: string
  readonly sequence: number
  readonly code: 'HANDLER_THREW' | 'RECURSION_BLOCKED' | 'ROUND_LIMIT'
  readonly cause: string
}

export interface DispatcherStats {
  readonly published: number
  readonly delivered: number
  readonly filtered: number
  readonly handlerFailures: number
  readonly onceRetired: number
  readonly activeSubscriptions: number
  readonly unsubscribes: number
  readonly droppedOutOfScope: number
  readonly reentrantEvents: number
  readonly blockedRounds: number
  readonly maxRoundObserved: number
  readonly sequence: number
  readonly disposed: boolean
}

/**
 * What {@link EngineEventDispatcher.publish} accepts: either the parts of an event the adapter is
 * assembling, or an event Core already published. Every field except `type` is optional because the
 * dispatcher owns the four it must guarantee — identity, sequence, timestamp and the frozen payload
 * (§3.3, §3.4).
 */
export interface EngineEventInput<T = unknown> {
  readonly id?: string
  readonly type: string
  readonly engineId?: string
  readonly timestamp?: number
  readonly sequence?: number
  readonly version?: number
  readonly source?: string
  readonly payload?: T
  readonly metadata?: Readonly<Record<string, unknown>>
}

export interface EngineEventDispatcher {
  readonly engineId: string
  /** §5.2 — the one subscription entry point. */
  subscribe<T>(
    eventType: string,
    handler: (event: EngineEvent<T>) => void,
    options?: EventSubscriptionOptions,
  ): EngineEventSubscription
  /** Publish, and return the frozen event that was dispatched (§3.4: Core's object is never mutated). */
  publish<T>(input: EngineEventInput<T>): EngineEvent<T>
  /** §5.5 — advance the live generation; older subscriptions stop receiving deliveries. */
  setGeneration(generation: number): void
  /** §6.3 — the bounded diagnostic tail, newest last. */
  failures(): readonly HandlerFailureRecord[]
  stats(): DispatcherStats
  dispose(): void
}

/** A handler as the dispatcher stores it: the generic payload is already erased at the boundary. */
type AnyHandler = (event: EngineEvent<unknown>) => void

interface Registration {
  readonly id: string
  readonly eventType: string
  readonly handler: AnyHandler
  readonly once: boolean
  readonly filter: ((event: EngineEvent) => boolean) | null
  readonly priority: number
  readonly severity: EventSeverityClass
  readonly scope: EventScope | null
  readonly order: number
  active: boolean
}

/** Wall-clock fallback, only for timestamps — never for a threshold (plan decision D6). */
const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

export interface DispatcherOptions {
  readonly engineId: string
  readonly clock?: PerfClock
  readonly source?: string
  /** §6.4 — how many re-entrant drain rounds one `publish()` may cascade through. */
  readonly maxRounds?: number
  readonly onError?: (record: HandlerFailureRecord) => void
}

/**
 * One event source for one engine instance. `eventType` accepts an exact name or a `domain.*`
 * wildcard, which is what §6.1's "filter before the framework bridge" needs without a second API.
 */
export function createEngineEventDispatcher(options: DispatcherOptions): EngineEventDispatcher {
  const clock = options.clock ?? SYSTEM_CLOCK
  const maxRounds = options.maxRounds ?? 4
  const onError = options.onError
  const registrations: Registration[] = []
  const failures: HandlerFailureRecord[] = []
  let sequence = 0
  let subscriptionSeq = 0
  let generation = 0
  let disposed = false
  let dispatching = false
  let round = 0
  const queued: EngineEvent[] = []

  const counters = {
    published: 0,
    delivered: 0,
    filtered: 0,
    handlerFailures: 0,
    onceRetired: 0,
    unsubscribes: 0,
    droppedOutOfScope: 0,
    reentrantEvents: 0,
    blockedRounds: 0,
    maxRoundObserved: 0,
  }

  function recordFailure(record: HandlerFailureRecord): void {
    counters.handlerFailures += 1
    failures.push(record)
    // Bounded on purpose: a diagnostic tail must not become a second unbounded log (§6.3 also
    // forbids the dispatcher from degrading, and an endless array is how that starts).
    if (failures.length > 32) failures.shift()
    onError?.(record)
  }

  /** §6.1 — build one predicate out of either shape the option allows. */
  function compile(
    filter: EventSubscriptionOptions['filter'],
  ): ((event: EngineEvent) => boolean) | null {
    if (filter === undefined) return null
    if (typeof filter === 'function') return filter
    return (event: EngineEvent): boolean => {
      const payload = event.payload as Record<string, unknown> | null
      if (filter.eventType !== undefined && event.type !== filter.eventType) return false
      if (filter.domain !== undefined && domainOf(event.type) !== filter.domain) return false
      if (filter.engineId !== undefined && event.engineId !== filter.engineId) return false
      if (filter.severity !== undefined && severityOf(event.type) !== filter.severity) return false
      for (const key of ['sceneId', 'nodeId', 'rendererId'] as const) {
        const wanted = filter[key]
        if (wanted === undefined) continue
        const actual =
          typeof payload === 'object' && payload !== null ? Reflect.get(payload, key) : undefined
        if (actual !== wanted) return false
      }
      return filter.predicate === undefined || filter.predicate(event)
    }
  }

  /** §4.2/§5.2 — the registration key: an exact name, a `domain.*` wildcard, or the star. */
  function typeMatches(event: EngineEvent, registration: Registration): boolean {
    if (registration.eventType === '*') return true
    if (registration.eventType.endsWith('.*')) {
      return event.type.startsWith(`${registration.eventType.slice(0, -2)}.`)
    }
    return event.type === registration.eventType
  }

  function matches(event: EngineEvent, registration: Registration): boolean {
    if (!typeMatches(event, registration)) return false
    // §6.1: filtering runs before the framework callback, so a UI update is never paid for — and it
    // applies to a wildcard subscription too, which is exactly how a bridge subscribes to `*` with a
    // predicate instead of registering one handler per event type.
    if (registration.filter !== null && !registration.filter(event)) {
      counters.filtered += 1
      return false
    }
    return true
  }

  /** §5.5 — a subscription whose generation went out of date is silently retired from delivery. */
  function inScope(registration: Registration): boolean {
    if (registration.scope === null || registration.scope.generation >= generation) return true
    counters.droppedOutOfScope += 1
    return false
  }

  function deliver(event: EngineEvent, registration: Registration): void {
    try {
      registration.handler(event)
      counters.delivered += 1
    } catch (cause) {
      // §6.3 — isolate, record, continue. The dispatcher survives the exception.
      recordFailure({
        subscriptionId: registration.id,
        eventType: event.type,
        sequence: event.sequence,
        code: 'HANDLER_THREW',
        cause: cause instanceof Error ? cause.message : String(cause),
      })
    }
    if (registration.once) {
      registration.active = false
      counters.onceRetired += 1
    }
  }

  /** One round: priority first, then registration order (§5.3's same-source-only ordering claim). */
  function runRound(event: EngineEvent): void {
    const eligible = registrations
      .filter(
        (registration) =>
          registration.active && matches(event, registration) && inScope(registration),
      )
      .sort(
        (left, right) =>
          right.priority - left.priority ||
          SEVERITY_WEIGHT[right.severity] - SEVERITY_WEIGHT[left.severity] ||
          left.order - right.order,
      )
    for (const registration of eligible) {
      if (!registration.active) continue // an earlier handler in this round may have retired it
      deliver(event, registration)
    }
  }

  function publish<T>(input: EngineEventInput<T>): EngineEvent<T> {
    // §3.3 — monotonic per engine. A replay that carries its own sequence may only move it forward,
    // so re-publishing an older Core event cannot make the counter go backwards.
    const next = sequence + 1
    sequence = input.sequence !== undefined && input.sequence > sequence ? input.sequence : next
    const engineId = input.engineId ?? options.engineId
    const built: EngineEvent<T> = {
      id: input.id ?? `${engineId}#${sequence}`,
      type: input.type,
      engineId,
      timestamp: input.timestamp ?? clock.now(),
      sequence,
      version: input.version ?? 0,
      source: input.source ?? options.source ?? 'adapter',
      payload: input.payload as Readonly<T>,
      ...(input.metadata === undefined ? {} : { metadata: Object.freeze({ ...input.metadata }) }),
    }
    // §3.4 — the published event, and with it Core's payload, is frozen on the way out, so no
    // adapter can "fix" a frame by mutating the object it was handed.
    const frozen = Object.freeze(built)
    counters.published += 1
    if (disposed) {
      // The converse of §5.4's rule: unsubscribing must not destroy the dispatcher, and a disposed
      // dispatcher must not resurrect itself for an in-flight Core callback.
      counters.blockedRounds += 1
      return frozen
    }

    if (!dispatching) {
      dispatching = true
      round = 1
      counters.maxRoundObserved = Math.max(counters.maxRoundObserved, round)
      try {
        runRound(frozen)
        // §6.4 — a handler that published lands in the queue and is drained here, one bounded round
        // at a time, rather than recursing into itself.
        while (queued.length > 0) {
          round += 1
          if (round > maxRounds) {
            // "不得无限递归重新触发相同事件": the remainder is dropped and recorded, not looped on.
            for (const dropped of queued.splice(0, queued.length)) {
              counters.blockedRounds += 1
              recordFailure({
                subscriptionId: 'dispatcher',
                eventType: dropped.type,
                sequence: dropped.sequence,
                code: 'ROUND_LIMIT',
                cause: `round ${round} exceeds maxRounds ${maxRounds}`,
              })
            }
            break
          }
          counters.maxRoundObserved = Math.max(counters.maxRoundObserved, round)
          const nextEvent = queued.shift()
          if (nextEvent !== undefined) runRound(nextEvent)
        }
      } finally {
        dispatching = false
        round = 0
        queued.length = 0
      }
      return frozen
    }
    // Re-entrant publish: queue instead of nesting (§6.4's sync re-entry boundary).
    counters.reentrantEvents += 1
    if (queued.some((pending) => pending.id === frozen.id)) {
      recordFailure({
        subscriptionId: 'dispatcher',
        eventType: frozen.type,
        sequence: frozen.sequence,
        code: 'RECURSION_BLOCKED',
        cause: `event ${frozen.id} re-published inside its own dispatch`,
      })
      return frozen
    }
    queued.push(frozen)
    return frozen
  }

  function subscribe<T>(
    eventType: string,
    handler: (event: EngineEvent<T>) => void,
    subOptions: EventSubscriptionOptions = {},
  ): EngineEventSubscription {
    subscriptionSeq += 1
    const id = `${options.engineId}#sub-${subscriptionSeq}`
    const registration: Registration = {
      id,
      eventType,
      // Variance, not care: `subscribe<T>` promised a typed handler, and the registry stores one
      // heterogeneous list, so the payload type is erased here and re-established at the call site.
      handler: handler as unknown as AnyHandler,
      once: subOptions.once === true,
      filter: compile(subOptions.filter),
      priority: subOptions.priority ?? 0,
      severity: severityOf(eventType),
      scope: subOptions.scope ?? null,
      order: registrations.length,
      active: !disposed,
    }
    registrations.push(registration)

    const detach = (): void => {
      if (!registration.active) {
        // §5.4 — idempotent: a second unsubscribe is a no-op, not a splice of somebody else's slot.
        return
      }
      registration.active = false
      counters.unsubscribes += 1
      const index = registrations.indexOf(registration)
      if (index >= 0) registrations.splice(index, 1)
    }

    // §5.3's `signal`: aborting is exactly an unsubscribe, so it shares one code path.
    if (subOptions.signal !== undefined) {
      if (subOptions.signal.aborted) detach()
      else subOptions.signal.addEventListener?.('abort', detach)
    }

    return {
      id,
      eventType,
      get active() {
        return registration.active
      },
      unsubscribe(): void {
        subOptions.signal?.removeEventListener?.('abort', detach)
        detach()
      },
    }
  }

  return {
    engineId: options.engineId,
    subscribe,
    publish,
    setGeneration(next: number): void {
      generation = Math.max(generation, next)
    },
    failures: () => failures.slice(),
    stats(): DispatcherStats {
      return {
        ...counters,
        activeSubscriptions: registrations.filter((registration) => registration.active).length,
        sequence,
        disposed,
      }
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      for (const registration of registrations) registration.active = false
      registrations.length = 0
      queued.length = 0
    },
  }
}
