/**
 * M5-02 — PerfClock injection seam (GAQ-06-02 §7 / node-safe).
 *
 * The node test environment has no meaningful wall-clock contract we want to
 * depend on, and the plan forbids `performance.now()` in the new kernel modules
 * (determinism + no browser globals). Every timed construct in this slice takes
 * a `PerfClock` as an injected dependency, mirroring `src/worker/pool.ts`'s
 * `WorkerTimers` seam.
 *
 * `createManualClock` is the test-side hand-driven clock — we never use
 * `vi.useFakeTimers`; the suite advances time explicitly so sampling / rate
 * limits / cooldowns are pure functions of `advance(ms)` calls.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` (167 snapshot holds).
 */

/** A monotonic time source in milliseconds. */
export interface PerfClock {
  now(): number
}

/** A hand-driven clock for deterministic tests (no fake-timer machinery). */
export interface ManualClock {
  readonly clock: PerfClock
  /** Advance the clock by `ms` (must be >= 0). */
  advance(ms: number): void
  /** Current reading (same as `clock.now()`). */
  current(): number
}

/** Create a manual clock starting at `initial` ms. */
export function createManualClock(initial = 0): ManualClock {
  let t = initial
  return {
    clock: { now: () => t },
    advance(ms: number) {
      if (ms < 0) throw new RangeError('PerfClock cannot move backwards')
      t += ms
    },
    current: () => t,
  }
}

/** A constant clock (always returns the same value) — handy for edge cases. */
export function fixedClock(value: number): PerfClock {
  return { now: () => value }
}
