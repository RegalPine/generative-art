/**
 * M6-01 — Extension lifecycle state machine (GAQ-07-01 §8.1–§8.3).
 *
 * Table-driven exactly like `src/core/lifecycle.ts`: one `Record<state, allowed-successors>`
 * and two functions over it. Keeping the graph as *data* is what lets the Step-1 test
 * assert the outgoing edge set of every state item-by-item, instead of trusting prose.
 *
 * Rules encoded below:
 *  - The happy path is strictly linear (discovered → validated → resolved → loaded →
 *    initialized → active), so an extension can never skip validation or dependency
 *    resolution and claim to be active (§8.2, §7.3 "不兼容扩展不得进入 Active 状态").
 *  - Every non-terminal state may enter `failed` (§8.2 :496 "任意阶段可能进入 Failed").
 *  - `failed` is not a dead end: it can still reach `disposing` so resources are released
 *    in a controlled way rather than leaking.
 *  - `inactive → active` is the activate/deactivate cycle; `inactive → disposing` is the
 *    normal teardown route. `active → disposing` is deliberately absent — deactivate
 *    first, so the deactivation path always runs.
 *  - `disposed` has no outgoing edges; it is the only terminal state.
 */

import { ExtensionError } from './errors'
import type { ExtensionState } from './types'
import { EXTENSION_STATES } from './types'

/** The state every freshly discovered extension starts in. */
export const INITIAL_EXTENSION_STATE: ExtensionState = 'discovered'

/** States from which no further transition is possible. */
export const TERMINAL_EXTENSION_STATES: readonly ExtensionState[] = ['disposed']

/**
 * Adjacency table: `EXTENSION_TRANSITIONS[from]` is the exhaustive set of legal
 * successors. Keyed by every member of {@link EXTENSION_STATES} — TypeScript's
 * `Record` makes a missing row a compile error, the Step-1 test makes a wrong row fail.
 */
export const EXTENSION_TRANSITIONS: Readonly<Record<ExtensionState, readonly ExtensionState[]>> = {
  discovered: ['validated', 'failed'],
  validated: ['resolved', 'failed'],
  resolved: ['loaded', 'failed'],
  loaded: ['initialized', 'failed'],
  initialized: ['active', 'failed'],
  active: ['inactive', 'failed'],
  inactive: ['active', 'disposing', 'failed'],
  failed: ['disposing'],
  disposing: ['disposed', 'failed'],
  disposed: [],
}

/** Linear progression used for "is this state further along than that one" checks. */
const STATE_RANK: Readonly<Record<ExtensionState, number>> = {
  discovered: 0,
  validated: 1,
  resolved: 2,
  loaded: 3,
  initialized: 4,
  active: 5,
  inactive: 5,
  failed: 6,
  disposing: 7,
  disposed: 8,
}

/** Legal outgoing edges of a state (frozen slice of the table). */
export function allowedTransitions(from: ExtensionState): readonly ExtensionState[] {
  return EXTENSION_TRANSITIONS[from]
}

/** Non-throwing question: may an extension move from `from` to `to`? */
export function canTransitionExtension(from: ExtensionState, to: ExtensionState): boolean {
  return EXTENSION_TRANSITIONS[from].includes(to)
}

/** Is this state final (nothing may follow it)? */
export function isTerminalExtensionState(state: ExtensionState): boolean {
  return TERMINAL_EXTENSION_STATES.includes(state)
}

/** Relative progress of two states; equal ranks mean "same phase, different activity". */
export function extensionStateRank(state: ExtensionState): number {
  return STATE_RANK[state]
}

/**
 * Assert a transition, throwing {@link ExtensionError} with reason `STATE_NOT_ALLOWED`
 * when the table forbids it. Callers branch on `error.reason`, never on the message.
 */
export function assertExtensionTransition(from: ExtensionState, to: ExtensionState): void {
  if (canTransitionExtension(from, to)) return
  throw new ExtensionError('STATE_NOT_ALLOWED', '', `Extension cannot move ${from} → ${to}`, {
    from,
    to,
    allowed: EXTENSION_TRANSITIONS[from].length,
  })
}

/**
 * A tiny mutable wrapper over the table, for hosts that need to *track* a state rather
 * than just check one edge (the plugin manager in Step 3, the adapter controller in
 * Step 6 use their own, larger tables — this one serves extension bookkeeping only).
 */
export interface ExtensionStateTracker {
  readonly state: ExtensionState
  /** `true` when the move was legal and applied, `false` when the table refused it. */
  to(next: ExtensionState): boolean
  /** Like {@link to} but throws `STATE_NOT_ALLOWED` instead of returning false. */
  transitionOrThrow(next: ExtensionState): void
  is(state: ExtensionState): boolean
  canGoTo(state: ExtensionState): boolean
}

/** Create a tracker starting at `discovered` (or an explicit override). */
export function createExtensionStateTracker(
  start: ExtensionState = INITIAL_EXTENSION_STATE,
): ExtensionStateTracker {
  let current = start
  return {
    get state() {
      return current
    },
    to(next: ExtensionState): boolean {
      if (!canTransitionExtension(current, next)) return false
      current = next
      return true
    },
    transitionOrThrow(next: ExtensionState): void {
      assertExtensionTransition(current, next)
      current = next
    },
    is(state: ExtensionState): boolean {
      return current === state
    },
    canGoTo(state: ExtensionState): boolean {
      return canTransitionExtension(current, state)
    },
  }
}

/** All states, in specification order — re-exported so consumers need only one module. */
export const ALL_EXTENSION_STATES: readonly ExtensionState[] = EXTENSION_STATES
