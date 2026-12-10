/**
 * M5-05 — Memory budget + resource accounting + GC probe (GAQ-06-05 §4/§9; GAP-048 kernel).
 *
 * Provides the memory pressure model, an idempotent {@link Reservation} ledger,
 * an allocation gate, and a `--expose-gc` capability PROBE (injected host, never
 * a global read). Honesty rules baked in:
 *  - `probeGcCapability` only reports `exposeGc: true` when a `gc` function is
 *    actually present on the injected host; it never falls back to
 *    `process.memoryUsage` (the repo has no `@types/node`).
 *  - `buildMemoryReport` with no GC is FORCED to `state: 'not-verified'` +
 *    `liveBytes: 'Unavailable'` — a raw before/after delta MUST NOT be dressed
 *    up as true live-heap (GAP-048: trends are trustworthy, absolute bytes are not).
 *  - There is intentionally NO `totalUsedBytes()` aggregation (§9.1: layer budgets
 *    share underlying memory and must not be summed into "system usage").
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { BudgetProvenance } from './budget'

/** Memory domain — GAQ-06-05 §4.1 (:146-167). */
export type MemoryDomain = 'js-heap' | 'detached' | 'gpu' | 'canvas' | 'external' | 'unknown'

/** Resource scope — GAQ-06-05 §9.1 (seven values). */
export type ResourceScope =
  'runtime' | 'scene' | 'renderer' | 'cache' | 'worker' | 'gpu' | 'frameTemporary'

/** A single memory observation. */
export interface MemoryReading {
  readonly domain: MemoryDomain
  readonly bytes: number
  readonly provenance: BudgetProvenance
}

/** Injected host seam for GC / heap introspection (no global reads). */
export interface GcHost {
  gc?: () => void
  heapUsed?: () => number
}

/** Result of probing whether a real collector is reachable. */
export interface GcCapability {
  readonly exposeGc: boolean
  readonly note: string
  readonly collect: (() => void) | null
}

/**
 * Probe an injected host for an explicit `gc` function. Absence is reported
 * faithfully (`exposeGc: false`) — we do NOT synthesize one from process APIs.
 */
export function probeGcCapability(host: unknown): GcCapability {
  const maybe = (host as { gc?: unknown } | null | undefined)?.gc
  if (typeof maybe === 'function') {
    return {
      exposeGc: true,
      note: 'explicit gc() present on host',
      collect: maybe as () => void,
    }
  }
  return {
    exposeGc: false,
    note: 'no --expose-gc; live-heap cannot be measured (GAP-048), report stays not-verified',
    collect: null,
  }
}

/** A resource budget for one scope (GAQ-06-05 §9.2 :639-649). */
export interface ResourceBudget {
  readonly budgetId: string
  readonly scope: ResourceScope
  readonly softLimitBytes: number
  readonly hardLimitBytes: number
  readonly currentEstimatedBytes: number
  readonly reservedBytes: number
}

/** Six-tier pressure — GAQ-06-05 §9.4 (never collapsed). */
export type PressureLevel =
  'normal' | 'near-soft' | 'over-soft' | 'near-hard' | 'over-hard' | 'unrecoverable'

/** An idempotent reservation — GAQ-06-05 §9.5 (:684-695). */
export interface Reservation {
  readonly reservationId: string
  readonly estimatedBytes: number
  commit(actualBytes?: number): void
  release(): void
}

/** Allocation gate outcome. */
export interface AllocationVerdict {
  readonly admit: boolean
  readonly pressure: PressureLevel
  readonly verdict: 'accept' | 'warn-soft' | 'reject-hard' | 'reject-unaccounted'
}

/** Immutable snapshot returned by the accounting ledger. */
export interface MemoryBudgetAccounting {
  reserve(reservationId: string, estimatedBytes: number): Reservation
  release(reservationId: string): void
  snapshot(): ResourceBudget
  pressure(): PressureLevel
}

/** Fraction at which "near-*" pressure is flagged (policy constant, not a measured limit). */
const NEAR_RATIO = 0.9

function pressureFor(
  total: number,
  budget: Pick<ResourceBudget, 'softLimitBytes' | 'hardLimitBytes'>,
): PressureLevel {
  const { softLimitBytes, hardLimitBytes } = budget
  if (total > hardLimitBytes) return 'over-hard'
  if (total >= hardLimitBytes * NEAR_RATIO) return 'near-hard'
  if (total > softLimitBytes) return 'over-soft'
  if (total >= softLimitBytes * NEAR_RATIO) return 'near-soft'
  return 'normal'
}

/**
 * Gate a prospective allocation against a budget. `estimated === false` marks an
 * unaccounted allocation → refused (`reject-unaccounted`, never silently
 * admitted). A request that alone exceeds the hard limit is `unrecoverable`.
 * Exceeding hard → `admit: false` without silent failure (§9.4 last line).
 */
export function checkAllocation(
  b: Pick<
    ResourceBudget,
    'softLimitBytes' | 'hardLimitBytes' | 'currentEstimatedBytes' | 'reservedBytes'
  >,
  requestBytes: number,
  estimated: boolean,
): AllocationVerdict {
  const total = b.currentEstimatedBytes + b.reservedBytes + requestBytes
  if (!estimated) {
    return { admit: false, pressure: pressureFor(total, b), verdict: 'reject-unaccounted' }
  }
  if (requestBytes > b.hardLimitBytes) {
    return { admit: false, pressure: 'unrecoverable', verdict: 'reject-hard' }
  }
  if (total > b.hardLimitBytes) {
    return { admit: false, pressure: 'over-hard', verdict: 'reject-hard' }
  }
  const p = pressureFor(total, b)
  if (total > b.softLimitBytes) {
    return { admit: true, pressure: p, verdict: 'warn-soft' }
  }
  return { admit: true, pressure: p, verdict: 'accept' }
}

/**
 * Create an accounting ledger. Reservations are idempotent on `release` (a
 * second release never drives `reservedBytes` negative); `commit(actualBytes)`
 * below the reservation refunds the difference. `snapshot()` returns a NEW
 * immutable object each call.
 */
export function createMemoryBudget(init: {
  budgetId: string
  scope: ResourceScope
  softLimitBytes: number
  hardLimitBytes: number
  currentEstimatedBytes?: number
}): MemoryBudgetAccounting {
  let currentEstimatedBytes = init.currentEstimatedBytes ?? 0
  const reservations = new Map<string, { estimatedBytes: number; released: boolean }>()

  function reservedBytes(): number {
    let sum = 0
    for (const r of reservations.values()) if (!r.released) sum += r.estimatedBytes
    return sum
  }

  function total(): number {
    return currentEstimatedBytes + reservedBytes()
  }

  return {
    reserve(reservationId: string, estimatedBytes: number): Reservation {
      reservations.set(reservationId, { estimatedBytes, released: false })
      let settled = false
      return {
        reservationId,
        estimatedBytes,
        commit(actualBytes?: number): void {
          if (settled) return
          const rec = reservations.get(reservationId)
          if (!rec || rec.released) return
          // Move the reservation into current usage; if the actual footprint came
          // in under the reservation, only the actual is counted (refund diff).
          const counted =
            typeof actualBytes === 'number'
              ? Math.min(actualBytes, rec.estimatedBytes)
              : rec.estimatedBytes
          currentEstimatedBytes += counted
          reservations.delete(reservationId)
          settled = true
        },
        release(): void {
          if (settled) return
          reservations.delete(reservationId)
          settled = true
        },
      }
    },
    release(reservationId: string): void {
      const rec = reservations.get(reservationId)
      if (rec) reservations.delete(reservationId)
    },
    snapshot(): ResourceBudget {
      return {
        budgetId: init.budgetId,
        scope: init.scope,
        softLimitBytes: init.softLimitBytes,
        hardLimitBytes: init.hardLimitBytes,
        currentEstimatedBytes,
        reservedBytes: reservedBytes(),
      }
    },
    pressure(): PressureLevel {
      return pressureFor(total(), init)
    },
  }
}

/** Memory report bundle. */
export interface MemoryReport {
  readonly allocationDeltaBytes: number
  readonly liveBytes: number | 'Unavailable'
  readonly gcAvailable: boolean
  readonly state: 'measured' | 'not-verified'
  readonly note: string
}

/** Inputs to {@link buildMemoryReport}. */
export interface MemoryReportInput {
  readonly before?: MemoryReading
  readonly after?: MemoryReading
  readonly gc: GcCapability
  readonly samples?: readonly MemoryReading[]
}

/**
 * Build an honest memory report. Without a GC the live set is UNMEASURABLE:
 * `state: 'not-verified'`, `liveBytes: 'Unavailable'`. The before/after delta is
 * reported (a trustworthy trend) but NEVER laundered into "live bytes".
 */
export function buildMemoryReport(input: MemoryReportInput): MemoryReport {
  const delta = input.before && input.after ? input.after.bytes - input.before.bytes : NaN

  if (!input.gc.exposeGc) {
    return {
      allocationDeltaBytes: delta,
      liveBytes: 'Unavailable',
      gcAvailable: false,
      state: 'not-verified',
      note: 'allocation delta is a trend only; live set unmeasurable without --expose-gc (GAP-048)',
    }
  }
  const live = input.after ? input.after.bytes : 'Unavailable'
  return {
    allocationDeltaBytes: delta,
    liveBytes: live,
    gcAvailable: true,
    state: live === 'Unavailable' ? 'not-verified' : 'measured',
    note: 'post-GC reading; live heap reflects reachable objects only',
  }
}
