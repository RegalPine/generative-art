/**
 * M6-08 — the React binding against an injected hook implementation (GAQ-08-02 / M6-AC-006).
 *
 * There is no `react` in this repository and none will be added, so the hooks are faked — but faked
 * with React's *semantics*, not with a call log: `useRef` is positional and seeded once, `useMemo`
 * re-evaluates only on a dependency move, `useEffect` defers its body to a commit phase and runs the
 * previous cleanup first, `useSyncExternalStore` subscribes after render and reads during it. Every
 * assertion below is about what the binding did through those semantics, which is exactly the part of
 * AC-006 that is provable without a renderer. The unprovable part (a real render tree, real
 * `useSyncExternalStore` tearing rules) is registered as `partial` with that reason.
 *
 * The claims pinned here, clause by clause:
 *  - §5.1/§15.1 nothing is created during render, and a missing host yields `unavailable`, not a throw;
 *  - §16.2/§16.3 five re-renders with equal-but-fresh props cost zero engine work; a semantic change
 *    costs one `update`; `seed` costs a new binding; `animated` costs a lifecycle move;
 *  - §20.3 a burst of patches inside one window costs one `engine.update`;
 *  - §13.5 a size burst inside the merge window costs one `engine.resize`;
 *  - §14.2/§14.3 Strict Mode's cleanup-then-rerun cycle produces a second, *live* binding, and no
 *    global flag is involved (the counters move on their own);
 *  - §23.15 work that lands after unmount is counted in `staleCallbacks` and never applied;
 *  - §8.2/§12 the store hooks subscribe after render, hand back a reference-stable snapshot, and are
 *    released by the cleanup;
 *  - §10.4 an event burst with `latestOnly` delivers once, and the handler is the newest one.
 */

import { describe, expect, it } from 'vitest'
import { createReactBinding } from './hooks'
import type { ReactBinding, ReactControllerProps, ReactHostHooks } from './hooks'
import type {
  AdapterEngine,
  CanvasLike,
  HostRef,
  SizeObserverLike,
  TimerHandle,
  TimerHost,
} from '../contract'
import { createEngineEventDispatcher } from '../events'
import { createManualClock } from '../../performance/perf-clock'
import type { ResizeObserverConstructorLike } from '../size-observer'
import type { EngineStateStore } from '../bridge'
import type { SemanticArtConfig } from '../../core/types'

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
    update: (config: Partial<SemanticArtConfig>) =>
      void calls.push(`update:${String(config.density)}`),
    setPreset: (id: string) => void calls.push(`preset:${id}`),
    resetAppearance: () => void calls.push('resetAppearance'),
    destroy: () => void calls.push('destroy'),
  }
}

function fakeCanvas(width = 240, height = 160): CanvasLike {
  return {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    getBoundingClientRect: () => ({ width, height }),
  }
}

/** A manual-clock timer host: due callbacks run when the test says so, never on wall time. */
function fakeTimers(now: () => number): TimerHost & { due(): void; pending(): number } {
  const jobs = new Map<number, { at: number; run: () => void }>()
  let seq = 0
  return {
    setTimeout(handler: () => void, delay: number): TimerHandle {
      seq += 1
      const key = seq
      jobs.set(key, { at: now() + delay, run: handler })
      // The handle is opaque to the scheduler, so a number is as good a stand-in as a Node Timeout.
      return key as unknown as TimerHandle
    },
    clearTimeout(handle: TimerHandle): void {
      jobs.delete(Number(handle))
    },
    due(): void {
      const stamp = now()
      for (const [key, job] of Array.from(jobs.entries())) {
        if (job.at > stamp) continue
        jobs.delete(key)
        job.run()
      }
    },
    pending(): number {
      return jobs.size
    },
  }
}

type FakeObserver = SizeObserverLike & {
  observes: number
  unobserves: number
  disconnects: number
  emit: (width: number, height: number) => void
}

/** The `ResizeObserver` stand-in: same construction contract, plus a way to push an entry in. */
function fakeResizeObserver(): {
  ctor: ResizeObserverConstructorLike
  instances: FakeObserver[]
  last: () => FakeObserver
} {
  const instances: FakeObserver[] = []
  class Observer implements SizeObserverLike {
    observes = 0

    unobserves = 0

    disconnects = 0

    constructor(
      callback: (entries: readonly { contentRect?: { width: number; height: number } }[]) => void,
    ) {
      this.callback = callback
      instances.push(this as unknown as FakeObserver)
    }

    private readonly callback: (
      entries: readonly { contentRect?: { width: number; height: number } }[],
    ) => void

    observe(): void {
      this.observes += 1
    }

    unobserve(): void {
      this.unobserves += 1
    }

    disconnect(): void {
      this.disconnects += 1
    }

    emit(width: number, height: number): void {
      this.callback([{ contentRect: { width, height } }])
    }
  }
  return {
    ctor: Observer as unknown as ResizeObserverConstructorLike,
    instances,
    last: () => instances[instances.length - 1] as FakeObserver,
  }
}

interface FakeReact {
  hooks: ReactHostHooks
  /**
   * One render of one component. `key` identifies the component: React gives every component its own
   * hook list, and a fake that shared one list between the controller and a consumer hook would let the
   * second component read the first one's `useMemo` slots — which is a fake bug, not a finding.
   */
  render: <T>(component: () => T, key?: string) => T
  commit: () => void
  unmount: () => void
  /** React 18 Strict Mode: every effect's cleanup runs, then its body runs again. */
  doubleInvoke: () => void
  /** §14.2's repeated mount/unmount, without any re-render in between. */
  remount: () => void
  reads: () => number
  subscribes: () => number
  unsubscribes: () => number
  storeNotifications: () => number
}

interface EffectSlot {
  deps: readonly unknown[] | undefined
  body: (() => void | (() => void)) | null
  cleanup: (() => void) | null
  due: (() => void | (() => void)) | null
  superseded: (() => void) | null
}

interface FakeScope {
  refs: HostRef<unknown>[]
  effects: EffectSlot[]
  memos: { deps: readonly unknown[] | undefined; value: unknown }[]
  stores: {
    subscribe: (onChange: () => void) => () => void
    getSnapshot: () => unknown
    off: (() => void) | null
  }[]
}

function createFakeReact(options: { sync?: boolean } = {}): FakeReact {
  const scopes = new Map<string, FakeScope>()
  const cursor = { ref: 0, effect: 0, memo: 0, store: 0 }
  let active: FakeScope = { refs: [], effects: [], memos: [], stores: [] }
  const pending: { scope: FakeScope; index: number }[] = []
  const pendingStores: { scope: FakeScope; index: number }[] = []
  const counters = { renders: 0, reads: 0, subscribes: 0, unsubscribes: 0, notifications: 0 }

  const same = (
    previous: readonly unknown[] | undefined,
    next: readonly unknown[] | undefined,
  ): boolean => {
    if (previous === undefined || next === undefined) return false
    return (
      previous.length === next.length &&
      previous.every((entry, index) => Object.is(entry, next[index]))
    )
  }

  const hooks: ReactHostHooks = {
    useRef<T>(initial: T | null): HostRef<T> {
      const index = cursor.ref
      cursor.ref += 1
      const existing = active.refs[index]
      if (existing !== undefined) return existing as HostRef<T>
      const created: HostRef<T> = { current: initial }
      active.refs[index] = created
      return created
    },
    useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
      const index = cursor.effect
      cursor.effect += 1
      let slot = active.effects[index]
      if (slot === undefined) {
        slot = { deps: undefined, body: null, cleanup: null, due: null, superseded: null }
        active.effects[index] = slot
      }
      const first = slot.body === null
      slot.body = effect
      if (first || !same(slot.deps, deps)) {
        slot.deps = deps
        slot.due = effect
        slot.superseded = slot.cleanup
        slot.cleanup = null
        pending.push({ scope: active, index })
      }
    },
    useMemo<T>(factory: () => T, deps?: readonly unknown[]): T {
      const index = cursor.memo
      cursor.memo += 1
      const slot = active.memos[index]
      if (slot !== undefined && same(slot.deps, deps)) return slot.value as T
      const value = factory()
      active.memos[index] = { deps, value }
      return value
    },
    // §8.2 makes the store hook *preferred*, not mandatory, so a host may legitimately not have it. It
    // is left off the object entirely in that case rather than throwing when called — otherwise the
    // fallback path could not be exercised at all.
    ...(options.sync === false
      ? {}
      : {
          useSyncExternalStore<T>(
            subscribe: (onChange: () => void) => () => void,
            getSnapshot: () => T,
          ): T {
            const index = cursor.store
            cursor.store += 1
            let slot = active.stores[index]
            if (slot === undefined) {
              slot = { subscribe, getSnapshot, off: null }
              active.stores[index] = slot
            } else {
              slot.subscribe = subscribe
              slot.getSnapshot = getSnapshot
            }
            if (slot.off === null) pendingStores.push({ scope: active, index })
            counters.reads += 1
            return getSnapshot() as T
          },
        }),
  }

  return {
    hooks,
    render<T>(component: () => T, key = 'default'): T {
      let scope = scopes.get(key)
      if (scope === undefined) {
        scope = { refs: [], effects: [], memos: [], stores: [] }
        scopes.set(key, scope)
      }
      active = scope
      cursor.ref = 0
      cursor.effect = 0
      cursor.memo = 0
      cursor.store = 0
      counters.renders += 1
      return component()
    },
    commit(): void {
      for (const { scope, index } of pending.splice(0, pending.length)) {
        const slot = scope.effects[index]
        if (slot === undefined || slot.due === null) continue
        slot.superseded?.()
        slot.superseded = null
        const off = slot.due()
        slot.due = null
        slot.cleanup = typeof off === 'function' ? off : null
      }
      for (const { scope, index } of pendingStores.splice(0, pendingStores.length)) {
        const slot = scope.stores[index]
        if (slot === undefined || slot.off !== null) continue
        counters.subscribes += 1
        slot.off = slot.subscribe(() => {
          counters.notifications += 1
        })
      }
    },
    unmount(): void {
      for (const scope of scopes.values()) {
        for (const slot of scope.effects) {
          slot.cleanup?.()
          slot.cleanup = null
          slot.due = null
        }
        for (const slot of scope.stores) {
          slot.off?.()
          slot.off = null
          counters.unsubscribes += 1
        }
      }
    },
    doubleInvoke(): void {
      for (const scope of scopes.values()) {
        for (const slot of scope.effects) {
          if (slot.body === null) continue
          slot.cleanup?.()
          const off = slot.body()
          slot.cleanup = typeof off === 'function' ? off : null
        }
      }
    },
    remount(): void {
      for (const scope of scopes.values()) {
        for (const slot of scope.effects) {
          if (slot.body === null) continue
          const off = slot.body()
          slot.cleanup = typeof off === 'function' ? off : null
        }
      }
    },
    reads: () => counters.reads,
    subscribes: () => counters.subscribes,
    unsubscribes: () => counters.unsubscribes,
    storeNotifications: () => counters.notifications,
  }
}

interface Snapshot {
  readonly version: number
  readonly density: number
}

function fakeStore(initial: Snapshot): EngineStateStore<Snapshot> & {
  set(density: number): void
  notifyCount(): number
} {
  let snapshot = initial
  const listeners = new Set<() => void>()
  let notifies = 0
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set(density: number): void {
      snapshot = { version: snapshot.version + 1, density }
      notifies += 1
      for (const listener of Array.from(listeners)) listener()
    },
    notifyCount: () => notifies,
  }
}

/* ── §5.1 / §15.1 render purity and the SSR-shaped host ───────────────────────────── */

describe('createReactBinding — no engine during render, no throw without a host', () => {
  it('reports `unavailable` for a host ref that is still null (§18.2 SSR)', () => {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const manual = createManualClock(0)
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: null }

    let handle!: ReturnType<ReactBinding['useGenerativeArtController']>
    expect(() => {
      handle = fake.render(() => binding.useGenerativeArtController(hostRef, { preset: 'flow' }))
      fake.commit()
    }).not.toThrow()

    expect(handle.unavailable).toBe(true)
    expect(handle.state()).toBe('unbound')
    expect(engines).toHaveLength(0)
    // §5.1: `host.acquire()` never ran, so nothing DOM-shaped was touched.
    expect(handle.stats()).toBeNull()
    expect(binding.stats().engineCreations).toBe(0)
    expect(binding.stats().staleCallbacks).toBe(0)
    // The mount was deferred, not attempted-and-refused: a server render must not report an error, and
    // `RESOURCE_SCOPE_NOT_FOUND` is the controller's answer to a host that is genuinely required.
    expect(binding.stats().deferredMounts).toBe(1)
    expect(binding.stats().errors).toBe(0)
    expect(binding.stats().bindings).toBe(0)
    expect(binding.stats().openBindings).toBe(0)
    // The diff effect found no binding and said so: a refused change is counted, and the config it was
    // asked for is what `retry()` will configure the engine with, so nothing is lost or hidden.
    expect(binding.stats().unmountedDiffs).toBe(1)
  })

  it('does not create the engine until the commit phase (§15.1 render purity)', () => {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const binding = createReactBinding(fake.hooks, {
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: fakeCanvas() }
    const handle = fake.render(() =>
      binding.useGenerativeArtController(hostRef, { preset: 'flow' }),
    )
    expect(engines).toHaveLength(0)
    expect(handle.unavailable).toBe(true)
    fake.commit()
    expect(engines).toHaveLength(1)
    expect(handle.unavailable).toBe(false)
  })
})

/* ── §16.2 / §16.3 props changes are classified, not obeyed blindly ────────────────── */

describe('createReactBinding — config diff decides the work (§16.2/§16.3)', () => {
  function setup(props: ReactControllerProps) {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const manual = createManualClock(0)
    const timers = fakeTimers(() => manual.current())
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      timers,
      windowMs: 16,
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: fakeCanvas() }
    let current = props
    const renderWith = (
      next: ReactControllerProps,
    ): ReturnType<ReactBinding['useGenerativeArtController']> => {
      current = next
      return fake.render(() => binding.useGenerativeArtController(hostRef, current))
    }
    const handle = renderWith(props)
    fake.commit()
    return { fake, engines, binding, handle, renderWith, manual, timers }
  }

  it('five re-renders with equal-but-fresh props cost no engine call', () => {
    const { fake, engines, binding, renderWith } = setup({
      preset: 'flow',
      semantic: { density: 0.5 },
      seed: 7,
    })
    for (let index = 0; index < 5; index += 1) {
      renderWith({ preset: 'flow', semantic: { density: 0.5 }, seed: 7 })
      fake.commit()
    }
    expect(engines).toHaveLength(1)
    expect(engines[0]?.calls).toEqual(['start'])
    expect(binding.stats().bindings).toBe(1)
    expect(binding.stats().rebindings).toBe(0)
    expect(binding.stats().patchEnqueues).toBe(0)
    expect(fake.reads()).toBe(0)
  })

  it('a semantic change goes to `update`, and a burst inside the window collapses to one call', () => {
    const { fake, engines, binding, renderWith, timers, manual } = setup({
      preset: 'flow',
      seed: 7,
    })
    for (let density = 1; density <= 4; density += 1) {
      renderWith({ preset: 'flow', seed: 7, semantic: { density } })
      fake.commit()
    }
    // Four renders asked for four patches; the queue holds one item per merge key.
    expect(binding.stats().patchEnqueues).toBe(4)
    expect(engines[0]?.calls.filter((call) => call.startsWith('update:'))).toHaveLength(0)
    manual.advance(16)
    timers.due()
    const updates = engines[0]?.calls.filter((call) => call.startsWith('update:')) ?? []
    expect(updates).toEqual(['update:4'])
    expect(binding.stats().patchApplies).toBe(1)
    expect(engines).toHaveLength(1)
  })

  it('a preset id goes to `setPreset`, not to a new binding', () => {
    const { fake, engines, binding, renderWith, timers, manual } = setup({ preset: 'flow' })
    renderWith({ preset: 'spiral' })
    fake.commit()
    manual.advance(16)
    timers.due()
    expect(engines[0]?.calls).toContain('preset:spiral')
    expect(engines).toHaveLength(1)
    expect(binding.stats().presetSwitches).toBe(1)
    expect(binding.stats().patchEnqueues).toBe(0)
  })

  it('`animated` is a lifecycle move, which is cheaper than a rebuild and still correct', () => {
    const { fake, engines, binding, renderWith, manual, timers } = setup({
      preset: 'flow',
      animated: true,
    })
    renderWith({ preset: 'flow', animated: false })
    fake.commit()
    manual.advance(16)
    timers.due()
    const calls = engines[0]?.calls ?? []
    expect(calls).toContain('pause')
    expect(calls).not.toContain('destroy')
    expect(binding.stats().lifecycleMoves).toBe(1)
    expect(binding.stats().rebindings).toBe(0)
    expect(engines).toHaveLength(1)
  })

  it('`seed` is a rebuild: the old binding is released, the new engine created', () => {
    const { fake, engines, binding, renderWith } = setup({ preset: 'flow', seed: 1 })
    renderWith({ preset: 'flow', seed: 2 })
    fake.commit()
    expect(engines).toHaveLength(2)
    expect(engines[0]?.calls).toContain('destroy')
    expect(binding.stats().bindings).toBe(2)
    expect(binding.stats().releases).toBe(1)
    // §16.2's point: the second engine is not *also* an update on the first.
    expect(engines[1]?.calls.filter((call) => call.startsWith('update:'))).toHaveLength(0)
  })

  it('an opaque preset object cannot be diffed, so it is reported as a rebuild', () => {
    const { fake, engines, binding, renderWith } = setup({ preset: 'flow' })
    renderWith({ preset: { layers: [{ kind: 'flow' }] } as unknown as string })
    fake.commit()
    expect(engines).toHaveLength(2)
    expect(binding.stats().bindings).toBe(2)
  })
})

/* ── §13.5 size and DPR ───────────────────────────────────────────────────────────── */

describe('createReactBinding — the size source is merged, not forwarded', () => {
  function sizeHarness() {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const manual = createManualClock(0)
    const timers = fakeTimers(() => manual.current())
    const size = fakeResizeObserver()
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      timers,
      windowMs: 16,
      sizeMergeWindowMs: 16,
      ResizeObserverCtor: size.ctor,
      dpr: { get: () => 2 },
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: fakeCanvas(100, 100) }
    const handle = fake.render(() =>
      binding.useGenerativeArtController(hostRef, { preset: 'flow' }),
    )
    fake.commit()
    return { fake, engines, handle, manual, size, timers, binding }
  }

  it('a three-step burst becomes one `engine.resize`', () => {
    const { engines, manual, size, timers } = sizeHarness()
    const observer = size.last()
    // M6-12's handle observes at construction, which is why the controller's own `observe` on the
    // facade is inert — the ledger counts one registration per binding, not two.
    expect(observer.observes).toBe(1)
    observer.emit(300, 300)
    observer.emit(300, 300)
    observer.emit(301, 300)
    manual.advance(16)
    timers.due() // the size observer's merge window
    manual.advance(16)
    timers.due() // the update scheduler's batch window
    const resizes = (engines[0]?.calls ?? []).filter((call) => call.startsWith('resize:'))
    expect(resizes).toEqual(['resize:301x300'])
  })

  it('an invalid (zero) size is refused and counted, never handed to the engine', () => {
    const { engines, handle, manual, size, timers } = sizeHarness()
    size.last().emit(0, 0)
    manual.advance(16)
    timers.due()
    expect(handle.size()).not.toEqual({ width: 0, height: 0 })
    const resizes = (engines[0]?.calls ?? []).filter((call) => call.startsWith('resize:'))
    expect(resizes).toHaveLength(0)
  })

  it('`disconnect` runs exactly once, and the ledger closes at zero', () => {
    const { fake, binding, engines, size } = sizeHarness()
    fake.unmount()
    const observer = size.last()
    expect(observer.disconnects).toBe(1)
    expect(engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(binding.stats().unreleasedBindings).toBe(0)
    expect(binding.stats().openBindings).toBe(0)
  })
})

/* ── §14.2 / §14.3 Strict Mode and repeated mount/unmount ─────────────────────────── */

describe('createReactBinding — mount cycles are re-entrant by construction', () => {
  function cycle() {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const manual = createManualClock(0)
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      createEngine: () => {
        // §20.4 initialization duration is measured on the injected clock, so the fake moves it.
        manual.advance(7)
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: fakeCanvas() }
    const first = fake.render(() => binding.useGenerativeArtController(hostRef, { preset: 'flow' }))
    fake.commit()
    return { fake, binding, engines, first, hostRef }
  }

  it('Strict Mode creates, destroys and creates again — no global marker short-circuits it', () => {
    const { fake, binding, engines } = cycle()
    fake.doubleInvoke()
    expect(engines).toHaveLength(2)
    expect(engines[0]?.calls).toContain('destroy')
    expect(engines[1]?.calls).toContain('start')
    expect(binding.stats().rebindings).toBe(1)
    expect(binding.stats().initDurationMs).toBe(14)
    expect(binding.stats().cleanupDurationMs).toBeGreaterThanOrEqual(0)
  })

  it('unmount destroys exactly once and later work is counted, not applied (§23.15)', () => {
    const { binding, engines, fake, first } = cycle()
    first.update({ density: 1 })
    fake.unmount()
    expect(engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(binding.stats().releases).toBe(1)
    const before = (engines[0]?.calls ?? []).length
    expect(first.update({ density: 2 })).toBe(false)
    expect(first.setPreset('spiral')).toBe(false)
    expect(first.resize(10, 10)).toBe(false)
    expect(first.state()).toBe('unbound')
    expect(engines[0]?.calls).toHaveLength(before)
    expect(binding.stats().staleCallbacks).toBe(3)
    expect(binding.stats().openBindings).toBe(0)
  })

  it('a host that attaches after the first commit is opened by `retry()` (§18.2)', () => {
    const fake = createFakeReact()
    const engines: CallLog[] = []
    const manual = createManualClock(0)
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: null }
    const server = fake.render(() =>
      binding.useGenerativeArtController(hostRef, { preset: 'flow' }),
    )
    fake.commit()
    expect(server.unavailable).toBe(true)
    expect(binding.stats().deferredMounts).toBe(1)
    expect(engines).toHaveLength(0)

    // The client attached the ref afterwards: `retry()` is the completion of the deferred mount.
    hostRef.current = fakeCanvas()
    expect(server.retry()).toBe(true)
    expect(engines).toHaveLength(1)
    expect(server.unavailable).toBe(false)
    expect(server.state()).toBe('active')
    expect(binding.stats().bindings).toBe(1)
    expect(binding.stats().deferredMounts).toBe(1)

    fake.unmount()
    expect(engines[0]?.calls).toContain('destroy')
    expect(binding.stats().openBindings).toBe(0)
  })

  it('a live binding survives its ref being swapped, and `retry()` refuses to rebuild it', () => {
    const { binding, engines, fake, first, hostRef } = cycle()
    expect(first.unavailable).toBe(false)
    hostRef.current = null
    // React does not re-run effects because a ref changed, so the binding is still the mounted one:
    // `retry()` is for an unmounted binding only, and saying so is what keeps it from double-creating.
    expect(first.retry()).toBe(false)
    expect(engines).toHaveLength(1)
    expect(first.state()).toBe('active')
    hostRef.current = fakeCanvas()
    const second = fake.render(() =>
      binding.useGenerativeArtController(hostRef, { preset: 'flow' }),
    )
    expect(second.retry()).toBe(false)
    expect(engines).toHaveLength(1)
    expect(binding.stats().bindings).toBe(1)
  })
})

/* ── §8.2 / §12 the external-store hooks ─────────────────────────────────────────── */

describe('createReactBinding — state bridge hooks', () => {
  function storeHarness(sync: boolean) {
    const fake = createFakeReact({ sync })
    const manual = createManualClock(0)
    const binding = createReactBinding(fake.hooks, { clock: manual.clock })
    const store = fakeStore({ version: 1, density: 0.5 })
    return { fake, binding, store, manual }
  }

  it('subscribes after render, updates on a version move, dedupes an unchanged read', () => {
    const { fake, binding, store } = storeHarness(true)
    let snapshot!: Snapshot
    const read = (): Snapshot =>
      fake.render(() => {
        snapshot = binding.useEngineState(store)
        return snapshot
      })
    const first = read()
    fake.commit()
    expect(fake.subscribes()).toBe(1)
    expect(first).toEqual({ version: 1, density: 0.5 })

    store.set(0.7)
    const second = read()
    fake.commit()
    expect(second.version).toBe(2)
    expect(second).not.toBe(first)

    // A notification that does not move the version must not produce a new snapshot reference.
    const third = read()
    fake.commit()
    expect(third).toBe(second)
    expect(binding.stats().storeBridges).toBe(1)
    expect(binding.stats().storeSubscribes).toBe(1)
  })

  it('gates a projection through `equals`, and the selector runs per version only', () => {
    const { fake, binding, store } = storeHarness(true)
    let evaluations = 0
    const value = (): number =>
      fake.render(() =>
        binding.useEngineSelector(
          store,
          (snapshot) => {
            evaluations += 1
            return snapshot.version > 1 ? 1 : 0
          },
          (previous, next) => previous === next,
        ),
      )
    expect(value()).toBe(0)
    // (1) the cold render read happens before any projection exists, so it goes straight to the store.
    expect(evaluations).toBe(1)
    fake.commit()
    // (2) subscribing built the projection, which evaluated once to seed its own cache.
    expect(evaluations).toBe(2)

    store.set(0.9)
    expect(value()).toBe(1)
    // (3) the version moved, so the projection recomputed — and only a version move buys a recompute.
    expect(evaluations).toBe(3)
    fake.commit()

    const settled = evaluations
    expect(value()).toBe(1)
    fake.commit()
    // §12.3: the fourth read found the same version, so the selector did not run again.
    expect(evaluations).toBe(settled)

    // The cleanup releases both the projection and the bridge it sits on.
    fake.unmount()
    expect(binding.stats().storeReleases).toBeGreaterThan(0)
    expect(fake.unsubscribes()).toBe(1)
  })

  it('falls back to a direct read when the host has no `useSyncExternalStore` (§8.2 wording)', () => {
    const { binding, store, fake } = storeHarness(false)
    const value = fake.render(() => binding.useEngineState(store))
    fake.commit()
    expect(value).toEqual({ version: 1, density: 0.5 })
    expect(fake.subscribes()).toBe(0)
  })
})

/* ── §10.4 / §5.2 events ─────────────────────────────────────────────────────────── */

describe('createReactBinding — engine events', () => {
  it('refuses to pretend a subscription exists without a dispatcher', () => {
    const fake = createFakeReact()
    const binding = createReactBinding(fake.hooks)
    fake.render(() => {
      binding.useEngineEvent('scene.changed', () => undefined)
      return null
    })
    fake.commit()
    expect(binding.stats().eventSubscriptions).toBe(0)
    expect(binding.stats().refusedEventSubscriptions).toBe(1)
  })

  it('delivers, folds a burst with `latestOnly`, and always runs the newest handler', () => {
    const fake = createFakeReact()
    const manual = createManualClock(0)
    const timers = fakeTimers(() => manual.current())
    const dispatcher = createEngineEventDispatcher({ engineId: 'e1', clock: manual.clock })
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      timers,
      events: dispatcher,
    })
    const seen: number[] = []
    let handler = (event: { payload?: unknown }): void => {
      seen.push(Number(event.payload))
    }
    const subscribeOnce = (): void => {
      fake.render(() => {
        binding.useEngineEvent('frame.metrics', (event) => handler(event), { latestOnly: true })
        return null
      })
      fake.commit()
    }
    subscribeOnce()
    dispatcher.publish({ type: 'frame.metrics', payload: 1 })
    dispatcher.publish({ type: 'frame.metrics', payload: 2 })
    // The newest closure wins without re-subscribing (§10.3's latest-callback-reference rule).
    handler = (event) => {
      seen.push(Number(event.payload) * 10)
    }
    subscribeOnce()
    expect(binding.stats().eventSubscriptions).toBe(1)
    manual.advance(16)
    timers.due()
    expect(seen).toEqual([20])
    expect(binding.stats().eventDeliveries).toBe(1)
    expect(binding.stats().coalescedEvents).toBe(1)

    fake.unmount()
    dispatcher.publish({ type: 'frame.metrics', payload: 3 })
    expect(seen).toEqual([20])
  })

  it('a throwing handler is reported and does not stop the next delivery', () => {
    const fake = createFakeReact()
    const manual = createManualClock(0)
    const dispatcher = createEngineEventDispatcher({ engineId: 'e2', clock: manual.clock })
    const errors: string[] = []
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      events: dispatcher,
      onError: (error) => errors.push(error.code),
    })
    let calls = 0
    fake.render(() => {
      binding.useEngineEvent('engine.error', () => {
        calls += 1
        if (calls === 1) throw new Error('host blew up')
      })
      return null
    })
    fake.commit()
    dispatcher.publish({ type: 'engine.error' })
    dispatcher.publish({ type: 'engine.error' })
    expect(calls).toBe(2)
    // The dispatcher owns handler-failure isolation; the binding adds no second error path.
    expect(errors).toEqual([])
    expect(dispatcher.stats().handlerFailures).toBe(1)
  })
})

/* ── §20.4 the count surface ─────────────────────────────────────────────────────── */

describe('createReactBinding — §20.4 metrics are real numbers, not comments', () => {
  it('counts renders, bindings, notifications and status deduping for one mount cycle', () => {
    const fake = createFakeReact()
    const manual = createManualClock(0)
    const engines: CallLog[] = []
    const binding = createReactBinding(fake.hooks, {
      clock: manual.clock,
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const hostRef: HostRef<CanvasLike> = { current: fakeCanvas() }
    const props: ReactControllerProps = { preset: 'flow' }
    const handle = fake.render(() => binding.useGenerativeArtController(hostRef, props))
    fake.commit()
    const readsAfterMount = fake.reads()
    let notified = 0
    const off = handle.subscribe(() => {
      notified += 1
    })
    handle.pause()
    handle.resume()
    // A second component, so §20.4's two render counts are counted over two hook lists.
    const status = fake.render(() => binding.useEngineStatus(handle), 'consumer')
    fake.commit()
    expect(status).toBe('active')
    const stats = binding.stats()
    expect(stats.renders).toBe(1)
    expect(stats.consumerRenders).toBe(1)
    expect(stats.bindings).toBe(1)
    expect(stats.engineCreations).toBe(1)
    expect(stats.lifecycleMoves).toBe(2)
    expect(stats.openBindings).toBe(1)
    expect(stats.unreleasedBindings).toBe(0)
    expect(notified).toBeGreaterThan(0)
    off()
    // The controller hook itself never touches the external store; only the consumer does.
    expect(readsAfterMount).toBe(0)
    expect(fake.reads()).toBe(1)
  })
})
