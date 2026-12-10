/**
 * M6-01 — Extension lifecycle state machine characterization.
 *
 * The specification states the states (`writing-block (45).md` §8.1) and says "任意阶段
 * 可能进入 Failed" (§8.2 :496); everything else is *our* interpretation. This test pins
 * the whole adjacency table literally so that a future edit to `EXTENSION_TRANSITIONS`
 * has to be a deliberate, reviewed change rather than a silent widening.
 */

import { describe, it, expect } from 'vitest'
import {
  ALL_EXTENSION_STATES,
  EXTENSION_TRANSITIONS,
  INITIAL_EXTENSION_STATE,
  TERMINAL_EXTENSION_STATES,
  allowedTransitions,
  assertExtensionTransition,
  canTransitionExtension,
  createExtensionStateTracker,
  extensionStateRank,
  isTerminalExtensionState,
} from './states'
import { EXTENSION_STATES, isExtensionState } from './types'
import type { ExtensionState } from './types'
import { extensionErrorReason } from './errors'

/** The table, transcribed independently of the implementation, in specification order. */
const EXPECTED: Record<ExtensionState, readonly ExtensionState[]> = {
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

describe('M6-01 extension state vocabulary (GAQ-07 §8.1)', () => {
  it('has exactly the ten specified states, in specification order', () => {
    expect(EXTENSION_STATES).toHaveLength(10)
    expect([...EXTENSION_STATES]).toEqual([
      'discovered',
      'validated',
      'resolved',
      'loaded',
      'initialized',
      'active',
      'inactive',
      'failed',
      'disposing',
      'disposed',
    ])
    expect(ALL_EXTENSION_STATES).toBe(EXTENSION_STATES)
  })

  it('keys the transition table over exactly the state alphabet (no extra, no missing)', () => {
    expect(Object.keys(EXTENSION_TRANSITIONS).sort()).toEqual([...EXTENSION_STATES].sort())
  })

  it('narrows known states and rejects unknown ones', () => {
    for (const state of EXTENSION_STATES) {
      expect(isExtensionState(state)).toBe(true)
    }
    expect(isExtensionState('loading')).toBe(false)
    expect(isExtensionState(undefined)).toBe(false)
  })
})

describe('M6-01 transition table (GAQ-07 §8.2)', () => {
  it.each(EXTENSION_STATES)('outgoing edges of "%s" match the specification literally', (from) => {
    expect([...EXTENSION_TRANSITIONS[from]]).toEqual([...EXPECTED[from]])
    expect([...allowedTransitions(from)]).toEqual([...EXPECTED[from]])
  })

  it('refuses every pair outside the table, across the full 10x10 matrix', () => {
    for (const from of EXTENSION_STATES) {
      for (const to of EXTENSION_STATES) {
        const legal = EXPECTED[from].includes(to)
        expect(canTransitionExtension(from, to)).toBe(legal)
      }
    }
  })

  it('forbids self-transition everywhere (a re-entry is not a transition)', () => {
    for (const state of EXTENSION_STATES) {
      expect(canTransitionExtension(state, state)).toBe(false)
    }
  })

  it('lets every pre-failure state reach failed, and treats failed as recoverable only via cleanup', () => {
    for (const state of EXTENSION_STATES) {
      if (state === 'disposed' || state === 'failed') continue
      expect(canTransitionExtension(state, 'failed')).toBe(true)
    }
    expect(canTransitionExtension('disposed', 'failed')).toBe(false)
    // A failure is never re-raised in place; it must be torn down first.
    expect(canTransitionExtension('failed', 'failed')).toBe(false)
  })

  it('keeps the happy path strictly linear — no phase may be skipped', () => {
    const happy: ExtensionState[] = [
      'discovered',
      'validated',
      'resolved',
      'loaded',
      'initialized',
      'active',
    ]
    for (let index = 0; index < happy.length - 1; index += 1) {
      const from = happy[index] as ExtensionState
      const to = happy[index + 1] as ExtensionState
      expect(canTransitionExtension(from, to)).toBe(true)
      // Jumping one phase ahead is never legal.
      const skip = happy[index + 2]
      if (skip) expect(canTransitionExtension(from, skip)).toBe(false)
    }
    expect(canTransitionExtension('discovered', 'active')).toBe(false)
    expect(canTransitionExtension('validated', 'active')).toBe(false)
  })

  it('requires deactivation before disposal (active cannot go straight to disposing)', () => {
    expect(canTransitionExtension('active', 'disposing')).toBe(false)
    expect(canTransitionExtension('inactive', 'disposing')).toBe(true)
  })

  it('allows the activate/deactivate cycle to repeat', () => {
    expect(canTransitionExtension('active', 'inactive')).toBe(true)
    expect(canTransitionExtension('inactive', 'active')).toBe(true)
  })

  it('has disposed as the single terminal state with no outgoing edges', () => {
    expect(EXTENSION_TRANSITIONS.disposed).toEqual([])
    expect(isTerminalExtensionState('disposed')).toBe(true)
    expect(TERMINAL_EXTENSION_STATES).toEqual(['disposed'])
    for (const state of EXTENSION_STATES.filter((entry) => entry !== 'disposed')) {
      expect(isTerminalExtensionState(state)).toBe(false)
    }
  })

  it('routes a failed extension through controlled cleanup instead of stranding it', () => {
    expect(canTransitionExtension('failed', 'disposing')).toBe(true)
    expect(canTransitionExtension('failed', 'disposed')).toBe(false)
    expect(canTransitionExtension('disposing', 'disposed')).toBe(true)
  })

  it('ranks progress so active/inactive share a phase', () => {
    expect(extensionStateRank('discovered')).toBeLessThan(extensionStateRank('validated'))
    expect(extensionStateRank('resolved')).toBeLessThan(extensionStateRank('active'))
    expect(extensionStateRank('active')).toBe(extensionStateRank('inactive'))
    expect(extensionStateRank('disposed')).toBeGreaterThan(extensionStateRank('disposing'))
  })
})

describe('M6-01 assertExtensionTransition (GAQ-07 §6.1 error model)', () => {
  it('does not throw for legal edges', () => {
    for (const from of EXTENSION_STATES) {
      for (const to of EXTENSION_TRANSITIONS[from]) {
        expect(() => assertExtensionTransition(from, to)).not.toThrow()
      }
    }
  })

  it('throws STATE_NOT_ALLOWED (asserted by code, never by message) for illegal edges', () => {
    const attempts: ReadonlyArray<readonly [ExtensionState, ExtensionState]> = [
      ['discovered', 'active'],
      ['active', 'disposing'],
      ['disposed', 'active'],
      ['failed', 'active'],
      ['validated', 'discovered'],
    ]
    for (const [from, to] of attempts) {
      let captured: unknown = null
      try {
        assertExtensionTransition(from, to)
      } catch (error) {
        captured = error
      }
      expect(captured).toBeInstanceOf(Error)
      expect(extensionErrorReason(captured)).toBe('STATE_NOT_ALLOWED')
      expect((captured as { extensionId: string }).extensionId).toBe('')
      expect((captured as { details: Record<string, unknown> }).details).toMatchObject({
        from,
        to,
      })
    }
  })
})

describe('M6-01 state tracker', () => {
  it('starts in discovered and walks the full legal sequence', () => {
    const tracker = createExtensionStateTracker()
    expect(tracker.state).toBe(INITIAL_EXTENSION_STATE)
    for (const next of ['validated', 'resolved', 'loaded', 'initialized', 'active'] as const) {
      expect(tracker.to(next)).toBe(true)
      expect(tracker.state).toBe(next)
    }
    expect(tracker.is('active')).toBe(true)
    expect(tracker.canGoTo('inactive')).toBe(true)
    expect(tracker.to('disposed')).toBe(false)
    expect(tracker.state).toBe('active')
  })

  it('transitionOrThrow leaves the state untouched when the edge is illegal', () => {
    const tracker = createExtensionStateTracker('discovered')
    let captured: unknown = null
    try {
      tracker.transitionOrThrow('active')
    } catch (error) {
      captured = error
    }
    expect(extensionErrorReason(captured)).toBe('STATE_NOT_ALLOWED')
    expect(tracker.state).toBe('discovered')
  })

  it('accepts an explicit start state for resumed bookkeeping', () => {
    const tracker = createExtensionStateTracker('failed')
    expect(tracker.canGoTo('disposed')).toBe(false)
    expect(tracker.to('disposing')).toBe(true)
    expect(tracker.to('disposed')).toBe(true)
    expect(tracker.state).toBe('disposed')
    expect(tracker.to('active')).toBe(false)
  })
})
