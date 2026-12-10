/**
 * M6-11 — Engine ownership and the unified cleanup protocol (GAQ-08-01,
 * `writing-block (52).md` §6, `writing-block (56).md` §4, §5, §9, §10).
 *
 * Two problems live here, and both are stated as *data* so a test can enumerate them:
 *
 *  1. **Who may destroy the engine** (§4.5 decision table). A borrowed engine must never be
 *     disposed by the adapter that merely uses it, and `shared` needs a lease manager this slice
 *     does not have — so the mode is declared (§4.1/§5.4 keep the model boundary) and refused at
 *     the controller seam rather than silently behaving like `owned`.
 *  2. **How resources are released** (§9.1–§9.5, §10.1–§10.4). Release runs in *reverse
 *     registration order* — §9.3 forbids release in registration order — one entry at a time,
 *     each wrapped so a throwing cleaner cannot strand the rest, and the outcome is a
 *     `CleanupReport` object that diagnostics can read (§10.4: a log line is not acceptable).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { PerfClock } from '../performance/perf-clock'
import { AdapterError } from './contract'

/* ── §4.1 / §4.5 ownership ────────────────────────────────────────────────────────── */

/** §4.1 verbatim. `shared` is part of the model but not executable in M6 (see below). */
export type EngineOwnership = 'owned' | 'borrowed' | 'shared'

/** The modes {@link createAdapterLifecycleController} will actually run (§5.4 V1.0 boundary). */
export type SupportedOwnership = 'owned' | 'borrowed'

export const ENGINE_OWNERSHIPS: readonly EngineOwnership[] = Object.freeze([
  'owned',
  'borrowed',
  'shared',
] as const)

/**
 * M6 implements `owned` and `borrowed`. `shared` requires the Lease Manager of §4.4/§8.3
 * (per-lease ids, lease state tracking, a distinct shared owner); shipping a `shared` branch
 * without leases would report an ownership guarantee the code cannot keep, so the controller
 * refuses the mode up front with `OWNERSHIP_CONFLICT`.
 */
export const SUPPORTED_ENGINE_OWNERSHIPS: readonly SupportedOwnership[] = Object.freeze([
  'owned',
  'borrowed',
] as const)

/** The §4.5 decision table, one row of booleans per mode. */
export interface OwnershipRights {
  readonly subscribe: boolean
  readonly bindHost: boolean
  readonly updateConfig: boolean
  readonly suspendBinding: boolean
  readonly releaseAdapterResources: boolean
  readonly releaseLease: boolean
  readonly disposeEngine: boolean
}

export const OWNERSHIP_RIGHTS: Readonly<Record<EngineOwnership, OwnershipRights>> = {
  owned: {
    subscribe: true,
    bindHost: true,
    updateConfig: true,
    suspendBinding: true,
    releaseAdapterResources: true,
    releaseLease: false,
    // §4.5: "所有者允许".
    disposeEngine: true,
  },
  borrowed: {
    subscribe: true,
    bindHost: true,
    updateConfig: true,
    suspendBinding: true,
    releaseAdapterResources: true,
    releaseLease: false,
    // §4.5: "禁止" — §6.3 of the framework spec repeats it ("Adapter 不得默认销毁").
    disposeEngine: false,
  },
  shared: {
    subscribe: true,
    bindHost: true,
    updateConfig: true,
    suspendBinding: true,
    releaseAdapterResources: true,
    releaseLease: true,
    // §4.5: "仅 Shared Owner" — a plain adapter binding is not that owner.
    disposeEngine: false,
  },
}

/** May this ownership mode dispose the engine? (§4.5 last row.) */
export function canDisposeEngine(ownership: EngineOwnership): boolean {
  return OWNERSHIP_RIGHTS[ownership].disposeEngine
}

/** Accept only the two executable modes; anything else is an explicit, coded refusal. */
export function assertSupportedOwnership(ownership: EngineOwnership): SupportedOwnership {
  if (SUPPORTED_ENGINE_OWNERSHIPS.includes(ownership as SupportedOwnership)) {
    return ownership as SupportedOwnership
  }
  throw new AdapterError(
    'OWNERSHIP_CONFLICT',
    `Ownership "${ownership}" needs a lease manager, which M6 does not ship (§4.4, §5.4)`,
    { ownership, supported: SUPPORTED_ENGINE_OWNERSHIPS.length },
  )
}

/* ── §5 Ownership Transfer (model boundary only) ──────────────────────────────────── */

/**
 * §5.2 verbatim. Declared so the data model reserves the boundary the spec asks for in §5.4;
 * **no transfer is executed in M6** — there is no cross-application engine hand-off in this slice,
 * and a half-implemented transfer would be worse than an absent one.
 */
export interface OwnershipTransfer {
  readonly transferId: string
  readonly engineId: string
  readonly fromOwnerId: string
  readonly toOwnerId: string
  readonly generation: number
  readonly status: 'pending' | 'accepted' | 'committed' | 'rejected' | 'failed'
}

/* ── §9.1 cleanup phases ──────────────────────────────────────────────────────────── */

/** §9.1 — the eight phases, in the protocol's order. */
export const CLEANUP_PHASES = [
  'quiesce',
  'unbind',
  'cancel',
  'unsubscribe',
  'release-adapter-resources',
  'release-lease',
  'dispose-owned-engine',
  'finalize',
] as const

export type CleanupPhase = (typeof CLEANUP_PHASES)[number]

/* ── §10 Cleanup Report ───────────────────────────────────────────────────────────── */

/** §10.3 verbatim. */
export type CleanupSkipReason =
  'borrowed' | 'already_released' | 'ownership_mismatch' | 'dependency_blocked'

/** §10.2 — the error field is an `AdapterError`, i.e. it carries a `code` and a category. */
export interface CleanupFailure {
  readonly resourceId: string
  readonly resourceKind: string
  readonly error: AdapterError
}

export interface CleanupSkip {
  readonly resourceId: string
  readonly reason: CleanupSkipReason
}

/** §10.1 — `status` meanings are fixed by §10.4. */
export interface CleanupReport {
  readonly cleanupId: string
  readonly ownerId: string
  readonly startedAt: number
  readonly completedAt?: number
  readonly status: 'completed' | 'partial' | 'failed'
  readonly released: readonly string[]
  readonly failed: readonly CleanupFailure[]
  readonly skipped: readonly CleanupSkip[]
  /** Phases actually touched, in protocol order — so a reader can see where cleanup stopped. */
  readonly phases: readonly CleanupPhase[]
}

/** What one releasable resource looks like to the ledger. */
export interface CleanupEntry {
  readonly id: string
  readonly kind: string
  readonly phase: CleanupPhase
  readonly release: () => void
  /** Release only while the ledger reports this mode (§4.5's "按所有权策略"). */
  readonly requiresOwnership?: EngineOwnership
  /**
   * Ids that must be released *before* this one. Reverse registration order already satisfies
   * this for the usual "register the dependent last" case; the explicit edge lets the ledger
   * defer an entry whose dependency is still outstanding instead of tearing it down early (§9.4).
   */
  readonly dependsOn?: readonly string[]
}

export interface CleanupLedgerStats {
  readonly registered: number
  readonly released: number
  readonly failed: number
  readonly skipped: number
  readonly pending: number
  readonly runs: number
}

export interface CleanupLedger {
  readonly ownerId: string
  /** Register a resource; returns `false` when the id was already taken (no silent overwrite). */
  register(entry: CleanupEntry): boolean
  /** Record that a resource went away on its own path, so it is not reported as a leak. */
  settle(id: string): boolean
  pending(): readonly string[]
  stats(): CleanupLedgerStats
  /** The most recent report, or `null` before the first run (§10.4 readback requirement). */
  report(): CleanupReport | null
  /** Run every phase. Idempotent: a call with nothing pending still reports `completed`. */
  disposeAll(ownership?: EngineOwnership): CleanupReport
  /**
   * Run only the listed phases (§9.1), which is how a controller drains host bindings before it
   * touches the engine — the two halves of teardown stay attributable in the report.
   */
  runPhases(phases: readonly CleanupPhase[], ownership?: EngineOwnership): CleanupReport
}

/**
 * A cleanup ledger: reverse-order release, per-entry failure isolation, explicit skips and a
 * structured report. Timestamps come from the injected clock, and the `cleanupId` is a
 * deterministic counter rather than a random value, so two runs of one script compare equal.
 */
export function createCleanupLedger(options: {
  ownerId: string
  clock: PerfClock
  /** Ownership the ledger starts in; `disposeAll` may be told a different one. */
  ownership?: EngineOwnership
}): CleanupLedger {
  const { ownerId, clock } = options
  const entries: CleanupEntry[] = []
  const byId = new Map<string, CleanupEntry>()
  /** Released outside `disposeAll` — reported once as `already_released`, then forgotten. */
  const settled: string[] = []
  const released = new Set<string>()
  let ownership = options.ownership ?? 'owned'
  let runs = 0
  let failures = 0
  let skips = 0
  let lastReport: CleanupReport | null = null

  return {
    ownerId,

    register(entry: CleanupEntry): boolean {
      if (byId.has(entry.id)) return false
      byId.set(entry.id, entry)
      entries.push(entry)
      return true
    },

    settle(id: string): boolean {
      if (!byId.has(id) || released.has(id)) return false
      released.add(id)
      settled.push(id)
      return true
    },

    pending(): readonly string[] {
      return entries.filter((entry) => !released.has(entry.id)).map((entry) => entry.id)
    },

    stats(): CleanupLedgerStats {
      return {
        registered: entries.length,
        released: released.size,
        failed: failures,
        skipped: skips,
        pending: entries.filter((entry) => !released.has(entry.id)).length,
        runs,
      }
    },

    report(): CleanupReport | null {
      return lastReport
    },

    disposeAll(next?: EngineOwnership): CleanupReport {
      return run(CLEANUP_PHASES, next)
    },

    runPhases(phases: readonly CleanupPhase[], next?: EngineOwnership): CleanupReport {
      return run(phases, next)
    },
  }

  /** The one teardown implementation: phase filter in, `CleanupReport` out. */
  function run(phases: readonly CleanupPhase[], next?: EngineOwnership): CleanupReport {
    const wanted = new Set(phases)
    ownership = next ?? ownership
    const mode = ownership
    runs += 1
    const startedAt = clock.now()
    const done: string[] = []
    const failed: CleanupFailure[] = []
    const skipped: CleanupSkip[] = []
    const touched = new Set<CleanupPhase>()

    // A resource that went away on its own side still belongs in the report (§10.3).
    for (const id of settled.splice(0, settled.length)) {
      const entry = byId.get(id)
      if (entry === undefined || !wanted.has(entry.phase)) continue
      skipped.push({ resourceId: id, reason: 'already_released' })
      skips += 1
      touched.add(entry.phase)
    }

    // §9.3 — reverse registration order, never forward; §9.4 — dependencies go first.
    const queue = entries
      .slice()
      .reverse()
      .filter((entry) => !released.has(entry.id) && wanted.has(entry.phase))
    const waiting = new Set(queue.map((entry) => entry.id))

    while (waiting.size > 0) {
      let progressed = false
      for (const entry of queue) {
        if (!waiting.has(entry.id)) continue
        // A dependency outside this phase group is already gone, so it must not block (§9.2).
        if (entry.dependsOn?.some((id) => waiting.has(id))) continue
        waiting.delete(entry.id)
        progressed = true
        const reason = skipReasonFor(entry, mode)
        if (reason !== null) {
          // §4.5: not ours to free — a skip, never a failure.
          released.add(entry.id)
          skipped.push({ resourceId: entry.id, reason })
          skips += 1
          touched.add(entry.phase)
          continue
        }
        try {
          entry.release()
          done.push(entry.id)
        } catch (cause) {
          // §9.5: one throwing cleaner must not strand the independent resources after it.
          failed.push({
            resourceId: entry.id,
            resourceKind: entry.kind,
            error: asAdapterError(entry, cause),
          })
          failures += 1
        }
        released.add(entry.id)
        touched.add(entry.phase)
      }
      if (!progressed) {
        // Only a cycle, or a dependency that was never registered, can strand entries here. They
        // are reported as skipped *and* kept outstanding: §10.4 calls such a run `failed` because
        // the resources may still leak, and clearing them off the books would turn an honest leak
        // report into a claim that cleanup finished.
        for (const id of waiting) {
          skipped.push({ resourceId: id, reason: 'dependency_blocked' })
          skips += 1
          const entry = byId.get(id)
          if (entry !== undefined) touched.add(entry.phase)
        }
        break
      }
    }

    const status = classifyCleanup(done.length, failed.length, skipped)

    lastReport = {
      cleanupId: `${ownerId}#cleanup-${runs}`,
      ownerId,
      startedAt,
      completedAt: clock.now(),
      status,
      released: done,
      failed,
      skipped,
      phases: CLEANUP_PHASES.filter((phase) => touched.has(phase)),
    }
    return lastReport
  }
}

/**
 * §10.4's three statuses, decided by one rule: `already_released` is a **benign** skip — the
 * resource is gone, just not by this run's hand — so it may not downgrade a teardown that otherwise
 * finished. A hard skip (`borrowed`, `ownership_mismatch`, `dependency_blocked`) leaves something
 * outstanding, and `failed` is reserved for a run that released nothing at all.
 */
function classifyCleanup(
  released: number,
  failures: number,
  skipped: readonly CleanupSkip[],
): CleanupReport['status'] {
  const hard = skipped.filter((skip) => skip.reason !== 'already_released').length
  if (failures === 0 && hard === 0) return 'completed'
  return released === 0 ? 'failed' : 'partial'
}

/** §4.5: an ownership refusal is a skip, and the reason distinguishes "borrowed" from "mismatch". */
function skipReasonFor(entry: CleanupEntry, ownership: EngineOwnership): CleanupSkipReason | null {
  if (entry.requiresOwnership === undefined || entry.requiresOwnership === ownership) return null
  return ownership === 'borrowed' ? 'borrowed' : 'ownership_mismatch'
}

/** A cleaner that throws an ordinary `Error` is still reported as a coded `AdapterError`. */
function asAdapterError(entry: CleanupEntry, cause: unknown): AdapterError {
  return cause instanceof AdapterError
    ? cause
    : new AdapterError('RESOURCE_RELEASE_FAILED', `Cleanup of "${entry.id}" threw`, {
        kind: entry.kind,
        phase: entry.phase,
        cause: cause instanceof Error ? cause.message : String(cause),
      })
}

/**
 * Aggregate view over several runs — a teardown split across phase groups (§9.1) is one story to a
 * diagnostic reader, so the controller reports the union rather than making callers concatenate.
 */
export interface CleanupSummary {
  readonly status: 'completed' | 'partial' | 'failed'
  readonly released: readonly string[]
  readonly failed: readonly CleanupFailure[]
  readonly skipped: readonly CleanupSkip[]
  readonly runs: readonly CleanupReport[]
}

export function summarizeCleanup(runs: readonly CleanupReport[]): CleanupSummary {
  const released = runs.flatMap((report) => report.released as string[])
  const failed = runs.flatMap((report) => report.failed as CleanupFailure[])
  const skipped = runs.flatMap((report) => report.skipped as CleanupSkip[])
  return {
    status: classifyCleanup(released.length, failed.length, skipped),
    released,
    failed,
    skipped,
    runs,
  }
}
