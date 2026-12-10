/**
 * M5-06 — Degradation decision table + AdaptiveGovernor (GAQ-06-06 §7/§8/§9.3).
 *
 * The kernel turns {@link PerfCondition} observations into tier moves through a
 * DATA TABLE (§9.3 「决策规则必须表化」) rather than scattered if-else, and the
 * governor enforces:
 *  - single-step moves `step ∈ {-1, 0, 1}` (§7.3 — never Ultra→Minimal);
 *  - hysteresis: degradation and recovery use SEPARATE windows, so one FPS
 *    value cannot trigger both, and a `cooldownMs` gap blocks a reverse switch
 *    (§8.3);
 *  - user-lock supremacy: a locked governed parameter yields `toTier === fromTier`
 *    with `skippedLocked` populated (§8.1 + §11.4);
 *  - honesty: an `'unknown'` condition causes NO adjustment (§5.2).
 *
 * Relationship to `adaptive.ts`: `AdaptivePerformance` is the coarse public
 * controller (kept for the 167 snapshot + characterization anchors); this
 * governor is the finer decision core. They do NOT import each other (locked by
 * the Step 7 boundary test). Convergence to a single entry point is a deferred
 * M5-06 wiring task.
 *
 * Kept INTERNAL — not wired; the replacement point is `runtime.ts:207`.
 */

import {
  assertQualityTransition,
  canQualityTransition,
  classifyCondition,
  DEFAULT_QUALITY_POLICY,
  type PerfCondition,
  type QualityParameterPriority,
  type QualityPolicy,
  type QualitySignal,
  type QualityState,
} from './quality-policy'
import type { FrameStats } from './frame-stats'
import type { PerfClock } from './perf-clock'
import { clampTier, type PerformanceTier } from './tier'

/** A single row of the degradation decision table — GAQ-06-06 §9.3 (:531-545). */
export interface DegradationRule {
  readonly ruleId: string
  readonly priority: number
  readonly condition: PerfCondition
  readonly minTier: PerformanceTier
  readonly maxTier: PerformanceTier
  readonly action: 'hold' | 'downgrade' | 'restore' | 'reject-new-work'
  readonly step: -1 | 0 | 1
  readonly requiresReversible: boolean
}

/**
 * The decision table. Covers every `PerfCondition × tier-band` combination:
 *  - at the floor (tier 0) degraded/critical can only `reject-new-work` (never
 *    downgrade below 0);
 *  - at the ceiling (tier 3) healthy just holds;
 *  - `'unknown'` always holds with `observe` (insufficient-signal).
 * All steps are within `{-1, 0, 1}` (§7.3).
 */
export const M5_DEGRADATION_TABLE: readonly DegradationRule[] = [
  {
    ruleId: 'critical-down',
    priority: 100,
    condition: 'critical',
    minTier: 1,
    maxTier: 3,
    action: 'downgrade',
    step: -1,
    requiresReversible: false,
  },
  {
    ruleId: 'degraded-down',
    priority: 90,
    condition: 'degraded',
    minTier: 1,
    maxTier: 3,
    action: 'downgrade',
    step: -1,
    requiresReversible: true,
  },
  {
    ruleId: 'healthy-up',
    priority: 60,
    condition: 'healthy',
    minTier: 0,
    maxTier: 2,
    action: 'restore',
    step: 1,
    requiresReversible: false,
  },
  {
    ruleId: 'recover-hold',
    priority: 60,
    condition: 'recovering',
    minTier: 0,
    maxTier: 3,
    action: 'hold',
    step: 0,
    requiresReversible: false,
  },
  {
    ruleId: 'healthy-hold-ceiling',
    priority: 40,
    condition: 'healthy',
    minTier: 3,
    maxTier: 3,
    action: 'hold',
    step: 0,
    requiresReversible: false,
  },
  {
    ruleId: 'degraded-floor',
    priority: 30,
    condition: 'degraded',
    minTier: 0,
    maxTier: 0,
    action: 'reject-new-work',
    step: 0,
    requiresReversible: false,
  },
  {
    ruleId: 'critical-floor',
    priority: 30,
    condition: 'critical',
    minTier: 0,
    maxTier: 0,
    action: 'reject-new-work',
    step: 0,
    requiresReversible: false,
  },
  {
    ruleId: 'unknown-hold',
    priority: 10,
    condition: 'unknown',
    minTier: 0,
    maxTier: 3,
    action: 'hold',
    step: 0,
    requiresReversible: false,
  },
]

/**
 * Parameters that MUST NOT be auto-degraded (GAQ-06-06 §11.2 core composition /
 * pattern-rule parameters). Membership is by parameterId; the semantics are
 * "these carry meaning, not just pixels".
 */
export const NON_DEGRADABLE_PARAMETERS: readonly string[] = [
  'composition.rules',
  'pattern.rule-set',
  'seed',
  'palette.mapping',
]

/** The pseudo-parameter the governor moves; lockable by the user. */
export const GOVERNED_TIER_PARAMETER = 'quality.tier'

/** A tunable quality parameter — GAQ-06-06 §4.1. */
export interface QualityParameter {
  readonly parameterId: string
  readonly priority: QualityParameterPriority
  readonly defaultValue: number
  readonly minValue: number
  readonly maxValue: number
  readonly step?: number
}

/** User-lock seam — GAQ-06-06 §8.1. */
export interface LockSet {
  isLocked(parameterId: string): boolean
}

/** An individual parameter adjustment — GAQ-06-06 §7.2 (:399-412). */
export interface QualityAdjustment {
  readonly parameterId: string
  readonly previousValue: number
  readonly targetValue: number
  readonly reason: string
  readonly priority: number
  readonly reversible: boolean
}

/** Why a decision landed where it did — GAQ-06-06 §15/§17 (observable). */
export type DecisionReason =
  | 'budget-over-window'
  | 'recover-observed'
  | 'locked-by-user'
  | 'at-bound'
  | 'insufficient-signal'
  | 'cooldown'

/** An auditable decision event — GAQ-06-06 §17.2 (:931). */
export interface DecisionEvent {
  readonly at: number
  readonly ruleId: string | null
  readonly fromTier: PerformanceTier
  readonly toTier: PerformanceTier
  readonly inputs: readonly QualitySignal[]
  readonly skippedLocked: readonly string[]
  readonly skippedNonDegradable: readonly string[]
  readonly reason: DecisionReason
}

/** The result of one `observe` tick. */
export interface QualityDecision {
  readonly condition: PerfCondition
  readonly tier: PerformanceTier
  readonly state: QualityState
  readonly event: DecisionEvent
  readonly adjustments: readonly QualityAdjustment[]
}

/** Governor surface. */
export interface AdaptiveGovernor {
  observe(signals: readonly QualitySignal[], stats: FrameStats | null): QualityDecision
  tier(): PerformanceTier
  state(): QualityState
  events(): readonly DecisionEvent[]
}

/** Options for {@link createAdaptiveGovernor}. */
export interface GovernorOptions {
  readonly initialTier: PerformanceTier
  readonly policy?: QualityPolicy
  readonly locks?: LockSet
  readonly clock: PerfClock
  readonly table?: readonly DegradationRule[]
  readonly nonDegradable?: readonly string[]
}

const NO_LOCKS: LockSet = { isLocked: () => false }

/** Pick the highest-priority rule matching `condition` whose tier band holds `tier`. */
function pickRule(
  table: readonly DegradationRule[],
  condition: PerfCondition,
  tier: PerformanceTier,
): DegradationRule | null {
  let best: DegradationRule | null = null
  for (const rule of table) {
    if (rule.condition !== condition) continue
    if (tier < rule.minTier || tier > rule.maxTier) continue
    if (best === null || rule.priority > best.priority) best = rule
  }
  return best
}

/**
 * Build a governor. It advances an injected clock, classifies each observation,
 * accumulates the sustained-degradation / sustained-recovery windows (hysteresis)
 * and consults the table. It NEVER changes tier on an `unknown` condition and
 * NEVER crosses a user lock.
 */
export function createAdaptiveGovernor(opts: GovernorOptions): AdaptiveGovernor {
  const policy = opts.policy ?? DEFAULT_QUALITY_POLICY
  const table = opts.table ?? M5_DEGRADATION_TABLE
  const locks = opts.locks ?? NO_LOCKS
  const nonDegradable = opts.nonDegradable ?? NON_DEGRADABLE_PARAMETERS
  const clock = opts.clock

  let tier = opts.initialTier
  let state: QualityState = 'initializing'
  const events: DecisionEvent[] = []

  let degradeSince: number | null = null
  let recoverSince: number | null = null
  let lastChangeAt = -Infinity

  function moveTo(next: QualityState): void {
    if (canQualityTransition(state, next)) state = next
    // If a move would be illegal we simply keep the current state (defensive).
  }

  function commit(next: QualityState): void {
    assertQualityTransition(state, next)
    state = next
  }

  function emit(
    at: number,
    ruleId: string | null,
    from: PerformanceTier,
    to: PerformanceTier,
    inputs: readonly QualitySignal[],
    skippedLocked: readonly string[],
    skippedNonDegradable: readonly string[],
    reason: DecisionReason,
  ): void {
    events.push({
      at,
      ruleId,
      fromTier: from,
      toTier: to,
      inputs,
      skippedLocked,
      skippedNonDegradable,
      reason,
    })
  }

  function observe(signals: readonly QualitySignal[], stats: FrameStats | null): QualityDecision {
    const at = clock.now()
    const condition = classifyCondition(signals, policy, stats, clock)

    // Disabled policy — no moves.
    if (!policy.enabled) {
      moveTo('disabled')
      emit(at, null, tier, tier, signals, [], [], 'insufficient-signal')
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    // User lock on the governed tier — highest priority (§8.1 + §11.4).
    const skippedLocked = locks.isLocked(GOVERNED_TIER_PARAMETER) ? [GOVERNED_TIER_PARAMETER] : []
    if (skippedLocked.length > 0) {
      moveTo('locked')
      emit(at, null, tier, tier, signals, skippedLocked, [], 'locked-by-user')
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    // Sustained-window accumulation (hysteresis on TIME, not just value).
    const bad = condition === 'degraded' || condition === 'critical'
    if (bad) {
      recoverSince = null
      if (degradeSince === null) degradeSince = at
    } else if (condition === 'healthy') {
      degradeSince = null
      if (recoverSince === null) recoverSince = at
    } else {
      // unknown / recovering: no fresh evidence — reset accumulation.
      degradeSince = null
      recoverSince = null
    }

    const rule = pickRule(table, condition, tier)

    // Unknown or no matching rule → hold, count no change.
    if (condition === 'unknown' || rule === null) {
      moveTo('observing')
      emit(
        at,
        rule?.ruleId ?? null,
        tier,
        tier,
        signals,
        [],
        [],
        condition === 'unknown' ? 'insufficient-signal' : 'at-bound',
      )
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    // Hold rules (floor reject / ceiling).
    if (rule.step === 0) {
      moveTo(state === 'initializing' ? 'observing' : state)
      const reason: DecisionReason = rule.action === 'reject-new-work' ? 'at-bound' : 'at-bound'
      emit(at, rule.ruleId, tier, tier, signals, [], [], reason)
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    const cooldownOk = at - lastChangeAt >= policy.cooldownMs

    // Downgrade branch.
    if (rule.step < 0) {
      const windowMet = degradeSince !== null && at - degradeSince >= policy.degradationDurationMs
      if (!windowMet) {
        moveTo('observing')
        emit(at, rule.ruleId, tier, tier, signals, [], [], 'insufficient-signal')
        return {
          condition,
          tier,
          state,
          event: events[events.length - 1] as DecisionEvent,
          adjustments: [],
        }
      }
      if (!cooldownOk) {
        moveTo(state)
        emit(at, rule.ruleId, tier, tier, signals, [], [], 'cooldown')
        return {
          condition,
          tier,
          state,
          event: events[events.length - 1] as DecisionEvent,
          adjustments: [],
        }
      }
      const from = tier
      tier = clampTier(tier - 1)
      lastChangeAt = at
      degradeSince = null
      commit('degraded')
      emit(at, rule.ruleId, from, tier, signals, [], [], 'budget-over-window')
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    // Restore branch — only from a degraded-side state (nominal never jumps to recovering).
    if (rule.step > 0) {
      const degradedSide =
        state === 'degraded' ||
        state === 'degrading' ||
        state === 'recovering' ||
        state === 'observing'
      const windowMet = recoverSince !== null && at - recoverSince >= policy.recoveryDurationMs
      if (!degradedSide || !windowMet) {
        moveTo(state === 'initializing' ? 'nominal' : state)
        emit(at, rule.ruleId, tier, tier, signals, [], [], 'at-bound')
        return {
          condition,
          tier,
          state,
          event: events[events.length - 1] as DecisionEvent,
          adjustments: [],
        }
      }
      if (!cooldownOk) {
        emit(at, rule.ruleId, tier, tier, signals, [], [], 'cooldown')
        return {
          condition,
          tier,
          state,
          event: events[events.length - 1] as DecisionEvent,
          adjustments: [],
        }
      }
      const from = tier
      tier = clampTier(tier + 1)
      lastChangeAt = at
      recoverSince = null
      commit('recovering')
      emit(at, rule.ruleId, from, tier, signals, [], [], 'recover-observed')
      return {
        condition,
        tier,
        state,
        event: events[events.length - 1] as DecisionEvent,
        adjustments: [],
      }
    }

    // Unreachable (all branches above return), but keep nonDegradable reference honest.
    void nonDegradable
    return {
      condition,
      tier,
      state,
      event: events[events.length - 1] as DecisionEvent,
      adjustments: [],
    }
  }

  return {
    observe,
    tier: () => tier,
    state: () => state,
    events: () => events.slice(),
  }
}
