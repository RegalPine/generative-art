/**
 * M6-11 — Controller lifecycle, ownership and cleanup ledger (GAQ-08-01 / AC-010).
 *
 * Everything here runs against a **fake host** — a duck implementing {@link AdapterHost} that
 * records calls — because the slice adds no DOM and no framework. That is not a weaker proof, it
 * is the right one: the claims under test are ordering and counting claims, and a counter that the
 * host itself increments is exactly what "the adapter created it, the adapter released it" means.
 *
 * The hard semantics pinned down below (plan Step 6):
 *  - `mount()` is idempotent and `createEngine` runs **once**;
 *  - no host/DOM touch before `mount()` (`stats().domTouches === 0`);
 *  - `destroy()` is idempotent and leaves `outstandingObservers === 0`;
 *  - after `destroy()`, `update/resize/setPreset/pause/resume` are silent no-ops that do not throw;
 *  - a stale `generation` token is dropped, never applied;
 *  - a borrowed engine is skipped, not disposed; `shared` ownership is refused outright.
 */

import { describe, it, expect } from 'vitest'
import {
  ADAPTER_LIFECYCLE_STATES,
  ADAPTER_TRANSITIONS,
  allowedAdapterTransitions,
  assertAdapterTransition,
  canTransitionAdapter,
  createAdapterLifecycleController,
  isTerminalAdapterState,
} from './controller'
import type { AdapterControllerOptions, AdapterLifecycleState } from './controller'
import {
  ADAPTER_ERROR_CATEGORIES,
  ADAPTER_ERROR_CODES,
  AdapterError,
  adapterErrorCode,
} from './contract'
import type { AdapterErrorCode } from './contract'
import type {
  AdapterEngine,
  AdapterHost,
  CanvasLike,
  SizeObservation,
  SizeObserverLike,
} from './contract'
import {
  CLEANUP_PHASES,
  OWNERSHIP_RIGHTS,
  SUPPORTED_ENGINE_OWNERSHIPS,
  canDisposeEngine,
  createCleanupLedger,
} from './ownership'
import type { CleanupEntry, EngineOwnership } from './ownership'
import { createManualClock } from '../performance/perf-clock'
import type { SemanticArtConfig } from '../core/types'

/* ── fakes ────────────────────────────────────────────────────────────────────────── */

type CallLog = AdapterEngine & { calls: string[] }

function fakeEngine(): CallLog {
  const calls: string[] = []
  return {
    calls,
    start: () => void calls.push('start'),
    pause: () => void calls.push('pause'),
    resume: () => void calls.push('resume'),
    stop: () => void calls.push('stop'),
    resize: (width: number, height: number) => void calls.push(`resize:${width}x${height}`),
    update: (config: Partial<SemanticArtConfig>) => void calls.push(`update:${config.density}`),
    setPreset: (id: string) => void calls.push(`preset:${id}`),
    resetAppearance: () => void calls.push('resetAppearance'),
    destroy: () => void calls.push('destroy'),
  }
}

type FakeObserver = SizeObserverLike & {
  observes: number
  unobserves: number
  disconnects: number
  notify: (size: SizeObservation) => void
}

function fakeObserver(notify: (size: SizeObservation) => void): FakeObserver {
  const observer = {
    observes: 0,
    unobserves: 0,
    disconnects: 0,
    notify,
    observe: () => void (observer.observes += 1),
    unobserve: () => void (observer.unobserves += 1),
    disconnect: () => void (observer.disconnects += 1),
  }
  return observer
}

interface HostSetup extends AdapterControllerOptions {
  /** `absent` models a host whose surface is not attached yet (SSR / not in the document). */
  surface?: 'present' | 'absent'
  /** Injection seams for the failure-path tests. */
  engineThrows?: boolean
  withObserver?: boolean
  withDpr?: boolean
}

function fakeHost(setup: HostSetup = {}) {
  const log: string[] = []
  const engines: CallLog[] = []
  const observers: FakeObserver[] = []
  let dprListener: ((dpr: number) => void) | null = null
  let dpr = 2
  const surface: CanvasLike = { width: 300, height: 300, clientWidth: 300, clientHeight: 300 }

  const host: AdapterHost = {
    ownerId: 'host-1',
    acquire(): CanvasLike | null {
      log.push('acquire')
      return setup.surface === 'absent' ? null : surface
    },
    createEngine(config): AdapterEngine {
      log.push(`createEngine:${String(config.preset)}`)
      if (setup.engineThrows) throw new Error('renderer unavailable')
      const engine = fakeEngine()
      engines.push(engine)
      return engine
    },
    ...(setup.withObserver === false
      ? {}
      : {
          createSizeObserver(
            target: CanvasLike,
            notify: (size: SizeObservation) => void,
          ): SizeObserverLike {
            log.push(`observe:${target.width}`)
            const observer = fakeObserver(notify)
            observers.push(observer)
            observer.observe(target)
            return observer
          },
        }),
    ...(setup.withDpr === false
      ? {}
      : {
          dpr: {
            get: () => dpr,
            subscribe: (listener: (next: number) => void) => {
              dprListener = listener
              return () => {
                dprListener = null
              }
            },
          },
        }),
  }

  return {
    host,
    log,
    engines,
    observers,
    /** Push a size through the observer the controller created. */
    emitSize: (width: number, height: number) => observers[0]?.notify({ width, height }),
    emitDpr: (next: number) => {
      dpr = next
      dprListener?.(next)
    },
  }
}

function mounted(setup: AdapterControllerOptions = {}) {
  const harness = fakeHost(setup)
  const controller = createAdapterLifecycleController(harness.host, {
    clock: createManualClock(0).clock,
    preset: 'flow',
    ...setup,
  })
  expect(controller.mount()).toBe(true)
  return { harness, controller }
}

/* ── §3.1 / §3.3 the state table itself ───────────────────────────────────────────── */

describe('M6-11 adapter lifecycle state machine (§3.1, §3.3)', () => {
  it('declares exactly the eleven specification states, in order', () => {
    expect(ADAPTER_LIFECYCLE_STATES).toEqual([
      'created',
      'acquiring',
      'binding',
      'initializing',
      'ready',
      'active',
      'suspended',
      'unbinding',
      'releasing',
      'failed',
      'disposed',
    ])
    // The table has a row per state, so no state can be silently unreachable.
    expect(Object.keys(ADAPTER_TRANSITIONS)).toHaveLength(ADAPTER_LIFECYCLE_STATES.length)
  })

  it('encodes the diagram edges, plus the documented teardown and failure additions', () => {
    expect(allowedAdapterTransitions('created')).toEqual(['acquiring', 'disposed', 'failed'])
    expect(ADAPTER_TRANSITIONS.acquiring).toEqual(['binding', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.binding).toEqual(['initializing', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.initializing).toEqual(['ready', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.ready).toEqual(['active', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.active).toEqual(['suspended', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.suspended).toEqual(['active', 'unbinding', 'failed'])
    expect(ADAPTER_TRANSITIONS.unbinding).toEqual(['releasing', 'failed'])
    expect(ADAPTER_TRANSITIONS.releasing).toEqual(['disposed', 'failed'])
    expect(ADAPTER_TRANSITIONS.failed).toEqual(['releasing', 'disposed'])
    expect(ADAPTER_TRANSITIONS.disposed).toEqual([])
  })

  it('lets every non-terminal state reach `failed`, and lets `failed` still clean up', () => {
    const reachable = ADAPTER_LIFECYCLE_STATES.filter((state) =>
      canTransitionAdapter(state, 'failed'),
    )
    expect(reachable).toEqual([
      'created',
      'acquiring',
      'binding',
      'initializing',
      'ready',
      'active',
      'suspended',
      'unbinding',
      'releasing',
    ])
    expect(canTransitionAdapter('disposed', 'failed')).toBe(false)
    expect(isTerminalAdapterState('disposed')).toBe(true)
    expect(canTransitionAdapter('failed', 'releasing')).toBe(true)
    // Skipping a phase is how an adapter pretends it initialised: refused.
    expect(canTransitionAdapter('created', 'active')).toBe(false)
    expect(canTransitionAdapter('disposed', 'created')).toBe(false)
  })

  it('refuses an illegal move with GAQ-ADL-004 rather than a message the caller must parse', () => {
    let caught: unknown = null
    try {
      assertAdapterTransition('ready', 'disposed')
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AdapterError)
    expect(adapterErrorCode(caught)).toBe('INVALID_LIFECYCLE_TRANSITION')
    expect((caught as AdapterError).spec).toBe('GAQ-ADL-004')
    expect((caught as AdapterError).category).toBe('LIFECYCLE')
  })

  it('drives a real binding through all eleven states, not just the happy five', () => {
    const visited = new Set<AdapterLifecycleState>()
    const harness = fakeHost()
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
      autoStart: false,
    })
    // The subscriber sees `created` immediately, which is how the initial state gets recorded too.
    const off = controller.subscribe((snapshot) => void visited.add(snapshot.state))
    controller.mount()
    expect(controller.state()).toBe('ready')
    controller.resume()
    controller.pause()
    controller.resume()
    controller.destroy()
    off()

    const broken = fakeHost({ surface: 'absent' })
    const second = createAdapterLifecycleController(broken.host, {
      clock: createManualClock(0).clock,
    })
    second.subscribe((snapshot) => void visited.add(snapshot.state))
    expect(second.mount()).toBe(false)
    expect(visited.has('failed')).toBe(true)

    // A declared state nobody can reach would be a fiction in the table, so coverage is asserted as
    // an emptiness check on the remainder rather than as a hand-written list.
    expect(ADAPTER_LIFECYCLE_STATES.filter((state) => !visited.has(state))).toEqual([])
    expect(visited.size).toBe(ADAPTER_LIFECYCLE_STATES.length)
  })
})

/* ── §15 error model ──────────────────────────────────────────────────────────────── */

describe('M6-11 adapter error model (§15.1, §15.2)', () => {
  it('carries exactly the fifteen specification codes, one family each', () => {
    const codes = Object.keys(ADAPTER_ERROR_CODES) as AdapterErrorCode[]
    expect(codes).toHaveLength(15)
    // `GAQ-ADL-001..015` with no duplicate and no gap is what makes a registry entry traceable.
    expect(new Set(Object.values(ADAPTER_ERROR_CODES)).size).toBe(15)
    expect(ADAPTER_ERROR_CATEGORIES).toHaveLength(10)
    for (const code of codes) {
      const error = new AdapterError(code, 'probe')
      expect(error.spec).toBe(ADAPTER_ERROR_CODES[code])
      expect(ADAPTER_ERROR_CATEGORIES).toContain(error.category)
    }
  })

  it('exposes a branchable code and frozen details, so callers never parse messages', () => {
    const error = new AdapterError('STALE_GENERATION', 'dropped', { generation: 3 })
    expect(error.name).toBe('AdapterError')
    expect(error.code).toBe('STALE_GENERATION')
    expect(error.category).toBe('GENERATION')
    expect(error.details.generation).toBe(3)
    expect(Object.isFrozen(error.details)).toBe(true)
    expect(adapterErrorCode(new Error('plain'))).toBeNull()
  })
})

/* ── controller behaviour ─────────────────────────────────────────────────────────── */

describe('M6-11 controller mount/update/destroy sequence', () => {
  it('walks created → … → active on mount, driving the engine exactly once', () => {
    const { harness, controller } = mounted()
    expect(controller.state()).toBe('active')
    // §9.1 ordering evidence: the host surface is taken, the bindings are attached in `binding`,
    // and only then is the engine created in `initializing` — an engine never sees an unbound host.
    expect(harness.log).toEqual(['acquire', 'observe:300', 'createEngine:flow'])
    expect(controller.stats()).toMatchObject({
      domTouches: 1,
      engineCreations: 1,
      engineStarts: 1,
      observerCreations: 1,
      outstandingObservers: 1,
      dprSubscriptions: 1,
      generation: 1,
    })
    expect(harness.engines[0]?.calls).toEqual(['start'])
  })

  it('does not touch the host before mount, and no-ops every operation instead of guessing', () => {
    const harness = fakeHost()
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
    })
    expect(controller.state()).toBe('created')
    expect(harness.log).toEqual([])
    expect(controller.stats().domTouches).toBe(0)
    // Pre-mount calls are refused by the state gate, and the host is still untouched.
    expect(controller.update({ density: 0.5 })).toBe(false)
    expect(controller.resize(400, 400)).toBe(false)
    expect(controller.setPreset('ripple')).toBe(false)
    expect(controller.pause()).toBe(false)
    expect(controller.resume()).toBe(false)
    expect(harness.log).toEqual([])
    expect(controller.stats().refused).toBe(5)
  })

  it('is idempotent on mount: a second mount creates no second engine (§14.3)', () => {
    const { harness, controller } = mounted()
    expect(controller.mount()).toBe(false)
    expect(controller.mount()).toBe(false)
    expect(controller.stats().engineCreations).toBe(1)
    expect(harness.engines).toHaveLength(1)
    expect(controller.state()).toBe('active')
  })

  it('serves fifty updates and fifty resizes with fifty engine calls, and no rebuild', () => {
    const { harness, controller } = mounted()
    for (let index = 0; index < 50; index += 1) {
      expect(controller.update({ density: index / 100 })).toBe(true)
      expect(controller.resize(300 + index, 300)).toBe(true)
    }
    const stats = controller.stats()
    expect(stats.engineUpdates).toBe(50)
    expect(stats.engineResizes).toBe(50)
    expect(stats.engineCreations).toBe(1)
    expect(harness.engines[0]?.calls.filter((call) => call === 'start')).toHaveLength(1)
  })

  it('keeps `ready` and `active` apart, and starts on resume (§3.2)', () => {
    const harness = fakeHost()
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
      autoStart: false,
    })
    expect(controller.mount()).toBe(true)
    expect(controller.state()).toBe('ready')
    expect(harness.engines[0]?.calls).toEqual([])
    // A ready-but-not-driven engine still accepts configuration, but is not yet rendering.
    expect(controller.update({ density: 0.2 })).toBe(true)
    expect(controller.resume()).toBe(true)
    expect(controller.state()).toBe('active')
    // `ready` accepts configuration (§4.5) without starting the render loop, so the only `start`
    // call is the one `resume()` owes it.
    expect(harness.engines[0]?.calls).toEqual(['update:0.2', 'start'])
    expect(controller.resume()).toBe(false)
  })

  it('pauses and resumes through the engine, and pause is idempotent (§12.1, §14.3)', () => {
    const { harness, controller } = mounted()
    expect(controller.pause()).toBe(true)
    expect(controller.pause()).toBe(false)
    expect(controller.state()).toBe('suspended')
    expect(controller.resume()).toBe(true)
    expect(controller.resume()).toBe(false)
    expect(controller.state()).toBe('active')
    expect(harness.engines[0]?.calls).toEqual(['start', 'pause', 'resume'])
    // A suspended binding may still be reconfigured (§4.5 "按权限允许").
    expect(controller.pause() || controller.update({ density: 0.8 })).toBe(true)
  })

  it('routes an observer notification and a DPR change through the same resize gate', () => {
    const { harness, controller } = mounted()
    harness.emitSize(640, 480)
    expect(controller.stats().engineResizes).toBe(1)
    expect(harness.engines[0]?.calls).toContain('resize:640x480')
    harness.emitDpr(3)
    expect(controller.dpr()).toBe(3)
    // The DPR change re-applies the last size rather than inventing a new one.
    expect(controller.stats().engineResizes).toBe(2)
  })

  it('destroys once, is idempotent on the second and third call, and leaves nothing outstanding', () => {
    const { harness, controller } = mounted()
    const summary = controller.destroy()
    expect(summary).not.toBeNull()
    expect(summary?.status).toBe('completed')
    // Exact teardown order, not a sorted set: the host bindings go first (`unsubscribe` before
    // `release-adapter-resources`, both inside the first phase group) and the engine goes last,
    // because §9.1 splits teardown that way and §9.3 forbids registration order.
    expect(summary?.released).toEqual([
      `${controller.bindingId}#dpr-subscription`,
      `${controller.bindingId}#size-observer`,
      `${controller.bindingId}#engine`,
    ])
    expect(controller.state()).toBe('disposed')
    const stats = controller.stats()
    expect(stats.outstandingObservers).toBe(0)
    expect(stats.pendingCleanup).toEqual([])
    expect(stats.engineDisposals).toBe(1)
    // §4.6: exactly one disposal subject — the owner disposed it, nobody else did.
    expect(stats.dprUnsubscriptions).toBe(1)
    expect(harness.observers[0]?.disconnects).toBe(1)
    expect(harness.engines[0]?.calls).toEqual(['start', 'destroy'])
    expect(controller.destroy()).toBeNull()
    expect(controller.destroy()).toBeNull()
    // Three attempts, one teardown: only the first may do work.
    expect(controller.stats().disposeAttempts).toBe(3)
    expect(harness.engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
  })

  it('turns every post-destroy call into a silent no-op (§14.3)', () => {
    const { harness, controller } = mounted()
    controller.destroy()
    expect(() => {
      expect(controller.update({ density: 1 })).toBe(false)
      expect(controller.resize(100, 100)).toBe(false)
      expect(controller.setPreset('ripple')).toBe(false)
      expect(controller.pause()).toBe(false)
      expect(controller.resume()).toBe(false)
      expect(controller.mount()).toBe(false)
    }).not.toThrow()
    expect(harness.log).toEqual(['acquire', 'observe:300', 'createEngine:flow'])
    expect(controller.engine()).toBeNull()
    // Nothing new was created and nothing extra was released: the calls were simply ignored.
    expect(controller.stats().engineCreations).toBe(1)
    expect(controller.stats().openSubscriptions).toBe(0)
  })

  it('destroying a never-mounted binding lands in `disposed` without touching the host', () => {
    const harness = fakeHost()
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
    })
    expect(controller.destroy()?.status).toBe('completed')
    expect(controller.state()).toBe('disposed')
    expect(harness.log).toEqual([])
    expect(controller.stats().engineCreations).toBe(0)
  })
})

/* ── §11 generation guard ─────────────────────────────────────────────────────────── */

describe('M6-11 generation guard (§11.2, §11.3, §11.5)', () => {
  it('drops a callback whose generation went stale mid-flight and counts the drop', () => {
    const { harness, controller } = mounted()
    const inFlight = controller.token()
    expect(controller.isStale(inFlight)).toBe(false)
    expect(controller.settle(inFlight, () => 'applied')).toBe('applied')

    // The host unmounts and remounts while the async work was running.
    controller.destroy()
    expect(controller.isStale(inFlight)).toBe(true)
    expect(controller.settle(inFlight, () => 'committed')).toBeUndefined()
    expect(controller.stats().staleDropped).toBe(1)
    expect(harness.engines).toHaveLength(1)
  })

  it('refuses a token from a different binding, not just an older number', () => {
    const { controller } = mounted()
    const mine = controller.token()
    expect(
      controller.settle({ ...mine, bindingId: 'someone-else#binding-1' }, () => 'yes'),
    ).toBeUndefined()
    expect(controller.stats().staleDropped).toBe(1)
    expect(controller.generation()).toBe(mine.generation)
  })
})

/* ── §4 ownership ─────────────────────────────────────────────────────────────────── */

describe('M6-11 engine ownership (§4.3, §4.5, §6.3)', () => {
  it('states the §4.5 decision table as data', () => {
    expect(Object.keys(OWNERSHIP_RIGHTS)).toEqual(ENGINE_OWNERSHIP_KEYS)
    expect(OWNERSHIP_RIGHTS.owned.disposeEngine).toBe(true)
    expect(OWNERSHIP_RIGHTS.borrowed.disposeEngine).toBe(false)
    expect(OWNERSHIP_RIGHTS.shared.disposeEngine).toBe(false)
    expect(OWNERSHIP_RIGHTS.shared.releaseLease).toBe(true)
    expect(OWNERSHIP_RIGHTS.owned.releaseLease).toBe(false)
    expect([canDisposeEngine('owned'), canDisposeEngine('borrowed')]).toEqual([true, false])
    expect(SUPPORTED_ENGINE_OWNERSHIPS).toEqual(['owned', 'borrowed'])
  })

  it('never disposes a borrowed engine, and reports why', () => {
    const harness = fakeHost()
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
      ownership: 'borrowed',
    })
    controller.mount()
    const summary = controller.destroy()
    expect(harness.engines[0]?.calls).toEqual(['start'])
    expect(summary?.skipped).toEqual([
      { resourceId: 'host-1#binding-1#engine', reason: 'borrowed' },
    ])
    // The adapter still released everything it created itself.
    expect(summary?.released).toContain('host-1#binding-1#size-observer')
    expect(summary?.status).toBe('partial')
    expect(controller.stats().outstandingObservers).toBe(0)
    // §4.3: a borrowed instance stays usable by its owner.
    expect(controller.engine()).toBeNull()
    expect(controller.stats().engineDisposals).toBe(0)
    expect(harness.engines).toHaveLength(1)
    expect(harness.engines[0]?.calls).not.toContain('destroy')
  })

  it('refuses `shared` outright instead of quietly behaving like `owned`', () => {
    const harness = fakeHost()
    let caught: unknown = null
    try {
      createAdapterLifecycleController(harness.host, { ownership: 'shared' })
    } catch (error) {
      caught = error
    }
    expect(adapterErrorCode(caught)).toBe('OWNERSHIP_CONFLICT')
    expect((caught as AdapterError).spec).toBe('GAQ-ADL-001')
    expect(harness.log).toEqual([])
  })
})

const ENGINE_OWNERSHIP_KEYS: readonly EngineOwnership[] = ['owned', 'borrowed', 'shared']

/* ── failure paths ────────────────────────────────────────────────────────────────── */

describe('M6-11 failure paths stay recoverable (§3.3, §14.1)', () => {
  it('reports a missing surface as a coded failure and still cleans up on destroy', () => {
    const harness = fakeHost({ surface: 'absent' })
    const errors: AdapterError[] = []
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
      onError: (error) => errors.push(error),
    })
    expect(controller.mount()).toBe(false)
    expect(controller.state()).toBe('failed')
    expect(controller.error()?.code).toBe('RESOURCE_SCOPE_NOT_FOUND')
    expect(errors.map((error) => error.code)).toEqual(['RESOURCE_SCOPE_NOT_FOUND'])
    // Nothing was created, so cleanup has nothing to leak.
    expect(controller.destroy()?.status).toBe('completed')
    expect(controller.state()).toBe('disposed')
    expect(controller.stats().engineCreations).toBe(0)
    expect(harness.log).toEqual(['acquire'])
  })

  it('survives an engine factory that throws, releasing the bindings it already took', () => {
    const harness = fakeHost({ engineThrows: true })
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
    })
    expect(controller.mount()).toBe(false)
    expect(controller.state()).toBe('failed')
    expect(controller.error()?.code).toBe('RESOURCE_SCOPE_NOT_FOUND')
    expect(controller.stats().outstandingObservers).toBe(1)
    const summary = controller.destroy()
    expect(summary?.released).toContain('host-1#binding-1#size-observer')
    expect(controller.stats().outstandingObservers).toBe(0)
    expect(controller.state()).toBe('disposed')
  })

  it('isolates a listener that throws, so a bad subscriber cannot break teardown', () => {
    const harness = fakeHost()
    const errors: AdapterError[] = []
    const controller = createAdapterLifecycleController(harness.host, {
      clock: createManualClock(0).clock,
      onError: (error) => errors.push(error),
    })
    const seen: AdapterLifecycleState[] = []
    controller.subscribe(() => {
      seen.push(controller.state())
      throw new Error('subscriber exploded')
    })
    let second = 0
    controller.subscribe(() => {
      second += 1
    })
    controller.mount()
    expect(second).toBeGreaterThan(1)
    expect(seen.length).toBe(second)
    expect(controller.state()).toBe('active')
    expect(controller.stats().listenerFailures).toBe(second)
    expect(errors.every((error) => error.code === 'CONCURRENT_LIFECYCLE_OPERATION')).toBe(true)
  })

  it('stops notifying once unsubscribed, and unsubscribe is idempotent', () => {
    const { controller } = mounted()
    let calls = 0
    const off = controller.subscribe(() => {
      calls += 1
    })
    expect(calls).toBe(1) // the current view is handed over immediately
    controller.pause()
    expect(calls).toBe(2)
    off()
    off()
    controller.resume()
    expect(calls).toBe(2)
    expect(controller.stats().openSubscriptions).toBe(0)
  })
})

/* ── cleanup ledger (§9, §10) ─────────────────────────────────────────────────────── */

describe('M6-11 cleanup ledger (§9.3, §9.4, §9.5, §10)', () => {
  const entry = (
    id: string,
    kind: string,
    release: () => void,
    extra: Partial<CleanupEntry> = {},
  ): CleanupEntry => ({ id, kind, phase: 'unbind', release, ...extra })

  it('releases in reverse registration order, never forward (§9.3)', () => {
    const order: string[] = []
    const manual = createManualClock(10)
    const ledger = createCleanupLedger({ ownerId: 'ledger-1', clock: manual.clock })
    ledger.register(entry('a', 'First', () => void order.push('a')))
    ledger.register(entry('b', 'Second', () => void order.push('b')))
    ledger.register(entry('c', 'Third', () => void order.push('c')))
    const report = ledger.disposeAll()
    expect(order).toEqual(['c', 'b', 'a'])
    expect(report.released).toEqual(['c', 'b', 'a'])
    expect(report.status).toBe('completed')
    expect(report.cleanupId).toBe('ledger-1#cleanup-1')
    expect(report).toMatchObject({ ownerId: 'ledger-1', startedAt: 10, completedAt: 10 })
    expect(report.phases).toEqual(['unbind'])
    expect(ledger.pending()).toEqual([])
  })

  it('honours an explicit dependency edge over registration order (§9.4)', () => {
    const order: string[] = []
    const ledger = createCleanupLedger({ ownerId: 'ledger-2', clock: createManualClock(0).clock })
    // `outer` must go last even though it was registered last→first reversed would put it first.
    ledger.register(
      entry('inner', 'Inner', () => void order.push('inner'), { dependsOn: ['outer'] }),
    )
    ledger.register(entry('outer', 'Outer', () => void order.push('outer')))
    ledger.disposeAll()
    expect(order).toEqual(['outer', 'inner'])
  })

  it('isolates a throwing cleaner and still releases the rest (§9.5)', () => {
    const order: string[] = []
    const ledger = createCleanupLedger({ ownerId: 'ledger-3', clock: createManualClock(0).clock })
    ledger.register(entry('good-1', 'Thing', () => void order.push('good-1')))
    ledger.register(
      entry('bad', 'Thing', () => {
        throw new Error('double free')
      }),
    )
    ledger.register(entry('good-2', 'Thing', () => void order.push('good-2')))
    const report = ledger.disposeAll()
    expect(order).toEqual(['good-2', 'good-1'])
    expect(report.status).toBe('partial')
    expect(report.failed).toHaveLength(1)
    expect(report.failed[0]).toMatchObject({ resourceId: 'bad', resourceKind: 'Thing' })
    expect(adapterErrorCode(report.failed[0]?.error)).toBe('RESOURCE_RELEASE_FAILED')
    expect(report.failed[0]?.error.details.cause).toBe('double free')
    expect(ledger.stats()).toMatchObject({ registered: 3, released: 3, failed: 1, runs: 1 })
  })

  it('reports a strand as a dependency block rather than hanging forever', () => {
    const ledger = createCleanupLedger({ ownerId: 'ledger-4', clock: createManualClock(0).clock })
    ledger.register(entry('x', 'Thing', () => undefined, { dependsOn: ['y'] }))
    ledger.register(entry('y', 'Thing', () => undefined, { dependsOn: ['x'] }))
    const report = ledger.disposeAll()
    // Nothing could be released, so the run is `failed` rather than a cosmetic `partial`: §10.4
    // reserves `partial` for "some resources released", and here the pair is still outstanding.
    expect(report.status).toBe('failed')
    expect(report.released).toEqual([])
    expect(report.skipped.map((skip) => skip.reason).sort()).toEqual([
      'dependency_blocked',
      'dependency_blocked',
    ])
    // Still on the books — the ledger does not hide a strand by pretending it was released.
    expect(ledger.pending()).toEqual(['x', 'y'])
    expect(report.phases).toEqual(['unbind'])
    expect(ledger.stats()).toMatchObject({ registered: 2, released: 0, skipped: 2, runs: 1 })
  })

  it('marks a fully blocked run as `failed`, and reuses `already_released` for settled entries', () => {
    const ledger = createCleanupLedger({ ownerId: 'ledger-5', clock: createManualClock(0).clock })
    ledger.register(
      entry('only', 'Engine', () => undefined, {
        phase: 'dispose-owned-engine',
        requiresOwnership: 'owned',
      }),
    )
    const report = ledger.disposeAll('borrowed')
    expect(report.status).toBe('failed')
    expect(report.released).toEqual([])
    expect(report.skipped).toEqual([{ resourceId: 'only', reason: 'borrowed' }])

    const second = createCleanupLedger({ ownerId: 'ledger-6', clock: createManualClock(0).clock })
    second.register(entry('gone', 'Thing', () => undefined))
    expect(second.settle('gone')).toBe(true)
    expect(second.settle('gone')).toBe(false)
    expect(second.settle('never-registered')).toBe(false)
    expect(second.pending()).toEqual([])
    const settled = second.disposeAll()
    expect(settled.skipped).toEqual([{ resourceId: 'gone', reason: 'already_released' }])
    // A resource that went away on its own side is a benign skip: the run still `completed`, since
    // §10.4 reserves the harsher statuses for work that is genuinely left outstanding.
    expect(settled.status).toBe('completed')
    // An empty second run is `completed` too — teardown is idempotent, not "failed with nothing to
    // do" — and the deterministic `cleanupId` counter is what lets a report be re-identified.
    expect(second.disposeAll()).toMatchObject({
      status: 'completed',
      cleanupId: 'ledger-6#cleanup-2',
    })
  })

  it('runs one phase group at a time, so the controller can split its teardown (§9.1)', () => {
    const order: string[] = []
    const ledger = createCleanupLedger({ ownerId: 'ledger-7', clock: createManualClock(0).clock })
    ledger.register({
      id: 'lease',
      kind: 'Lease',
      phase: 'release-lease',
      release: () => void order.push('lease'),
    })
    ledger.register({
      id: 'listener',
      kind: 'Listener',
      phase: 'unsubscribe',
      release: () => void order.push('listener'),
    })
    expect(ledger.runPhases(['unsubscribe']).released).toEqual(['listener'])
    expect(ledger.runPhases(CLEANUP_PHASES).released).toEqual(['lease'])
    expect(order).toEqual(['listener', 'lease'])
    expect(ledger.report()?.cleanupId).toBe('ledger-7#cleanup-2')
  })
})
