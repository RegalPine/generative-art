/**
 * M6-09 — the Vue binding against injected reactivity primitives (GAQ-08-03 / M6-AC-007).
 *
 * There is no `vue` in this repository and none will be added. The fake below is therefore not a call
 * log but a small *reactive system*: cells track the job that read them, a write schedules that job,
 * `flush()` is Vue's pre-flush queue, and a scope owns the cleanups. That is what makes the plan's
 * claims testable instead of merely asserted — in particular §11.1's "the Vue queue is not the engine
 * queue", which cannot be shown by a stub that records names.
 *
 * Claims pinned here, clause by clause:
 *  - §7.2: setup creates cells and a watcher only. With the host still `null` nothing DOM-shaped is
 *    touched and nothing is created; the same watcher run that finds a surface is the one that mounts.
 *  - §10.1/§10.2/§10.3: an equal-but-fresh config object re-runs the watcher and costs zero engine
 *    work; `semantic` becomes one `engine.update`; a preset id becomes `setPreset`; `animated` becomes
 *    a lifecycle move; `seed` (and an opaque preset) become a new binding.
 *  - §11.1/§11.2: N watcher runs inside one scheduling window cost one timer, one batch and one engine
 *    call — never one engine call per run.
 *  - §4.2: the engine reaches `shallowRef` (+ `markRaw` when present) and is *never* handed to a deep
 *    `ref()`; a host without `shallowRef` keeps the engine outside the reactive system instead.
 *  - §7.4/§16.3/§16.4: `onScopeDispose` releases everything once and in reverse, and the same release
 *    is reachable without a scope through `disposeAll()` / `handle.dispose()`.
 *  - §6.2/§6.6: cells move on a version move only, and a `latestOnly` event burst delivers once through
 *    the newest handler (§15.1/§15.2). A throwing handler is reported and does not stop the next one.
 *
 * What is *not* claimed here: a real component tree, real `shallowRef` proxying, Vue's actual flush
 * tiers and template-ref timing. Those need the framework runtime and are registered `partial`.
 */

import { describe, expect, it } from 'vitest'
import { createVueBinding } from './composables'
import type {
  ReactiveSource,
  VueBinding,
  VueBindingHooks,
  VueControllerProps,
  VueRefCell,
} from './composables'
import type { AdapterEngine, CanvasLike, TimerHandle, TimerHost } from '../contract'
import { createEngineEventDispatcher } from '../events'
import { createManualClock } from '../../performance/perf-clock'
import type { ResizeObserverConstructorLike } from '../size-observer'
import type { EngineStateStore, VersionedSnapshot } from '../bridge'
import type { SemanticArtConfig } from '../../core/types'

/* ── engine / canvas stand-ins ──────────────────────────────────────────────────────── */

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

function fakeTimers(now: () => number): TimerHost & { due(): void; scheduled(): number } {
  const jobs = new Map<number, { at: number; run: () => void }>()
  let seq = 0
  return {
    setTimeout(handler: () => void, delay: number): TimerHandle {
      seq += 1
      jobs.set(seq, { at: now() + delay, run: handler })
      return seq as unknown as TimerHandle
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
    scheduled: () => seq,
  }
}

type FakeObserver = {
  observes: number
  unobserves: number
  disconnects: number
  emit: (width: number, height: number) => void
}

function fakeResizeObserver(): { ctor: ResizeObserverConstructorLike; last: () => FakeObserver } {
  const instances: FakeObserver[] = []
  class Observer {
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
    last: () => instances[instances.length - 1] as FakeObserver,
  }
}

/* ── the reactive fake ──────────────────────────────────────────────────────────────── */

type Subscriber = Set<FakeJob>

interface FakeJob {
  run(): void
  stop(): void
  runs(): number
  stopped(): boolean
}

interface FakeVueCell<T> extends VueRefCell<T> {
  readonly subscribers: Subscriber
  /** How many times the *host* read it, i.e. how much re-render work a change would cost. */
  reads(): number
}

interface FakeVue {
  readonly ref: <T>(initial: T) => FakeVueCell<T>
  readonly shallowRef: <T>(initial: T) => FakeVueCell<T>
  readonly markRaw: <T>(value: T) => T
  hooks: VueBindingHooks
  /** Vue's queue: run every job a write scheduled. Returns how many jobs ran. */
  flush(): number
  /** The component going away: `onScopeDispose` callbacks in reverse, then the watcher stops. */
  disposeScope(): void
  /** Every non-primitive that was ever stored through a deep `ref()` (§4.2's forbidden set). */
  deepStored(): readonly unknown[]
  watchRuns(): number
  rawMarked(): number
  provided(): ReadonlyMap<string, unknown>
}

/**
 * A miniature reactive core. `shallow` marks the cell as one the host would not proxy deeply, which is
 * the only difference Vue's two factories have here — enough to make §4.2 falsifiable.
 */
function createFakeVue(
  options: { shallow?: boolean; markRaw?: boolean; scope?: boolean } = {},
): FakeVue {
  const hasShallow = options.shallow !== false
  const hasMarkRaw = options.markRaw !== false
  const hasScope = options.scope !== false
  const jobs: FakeJob[] = []
  const queue = new Set<FakeJob>()
  const scopeCleanups: Array<() => void> = []
  const provided = new Map<string, unknown>()
  const deepStored: unknown[] = []
  let active: FakeJob | null = null
  let activeSources: Set<Subscriber> | null = null
  let watchEffects = 0
  let rawMarked = 0

  function cell<T>(initial: T, shallow: boolean): FakeVueCell<T> {
    const subscribers: Subscriber = new Set()
    let value = initial
    let reads = 0
    if (!shallow && initial !== null && typeof initial === 'object') deepStored.push(initial)
    return {
      subscribers,
      get value(): T {
        reads += 1
        if (active !== null && activeSources !== null) {
          subscribers.add(active)
          activeSources.add(subscribers)
        }
        return value
      },
      set value(next: T) {
        if (!shallow && next !== null && typeof next === 'object') deepStored.push(next)
        if (Object.is(next, value)) return
        value = next
        for (const job of Array.from(subscribers)) queue.add(job)
      },
      reads: () => reads,
    }
  }

  function createJob(body: (onCleanup: (fn: () => void) => void) => void): FakeJob {
    const sources = new Set<Subscriber>()
    let cleanup: (() => void) | null = null
    let runs = 0
    let stopped = false
    const job: FakeJob = {
      run(): void {
        if (stopped) return
        cleanup?.()
        cleanup = null
        for (const source of Array.from(sources)) source.delete(job)
        sources.clear()
        const previousJob = active
        const previousSources = activeSources
        active = job
        activeSources = sources
        try {
          body((fn) => {
            cleanup = fn
          })
        } finally {
          active = previousJob
          activeSources = previousSources
        }
        runs += 1
      },
      stop(): void {
        if (stopped) return
        stopped = true
        cleanup?.()
        cleanup = null
        for (const source of Array.from(sources)) source.delete(job)
        sources.clear()
        queue.delete(job)
      },
      runs: () => runs,
      stopped: () => stopped,
    }
    return job
  }

  const shallowFactory = <T>(initial: T): FakeVueCell<T> => cell(initial, true)
  const deepFactory = <T>(initial: T): FakeVueCell<T> => cell(initial, false)

  const hooks: VueBindingHooks = {
    ref: deepFactory as VueBindingHooks['ref'],
    watchEffect(effect) {
      watchEffects += 1
      const job = createJob(effect)
      jobs.push(job)
      // Vue runs the effect once at creation, which is the whole reason §7.2's setup purity is visible.
      job.run()
      return () => job.stop()
    },
    ...(hasScope
      ? {
          onScopeDispose(fn: () => void): void {
            scopeCleanups.push(fn)
          },
        }
      : {}),
    ...(hasShallow ? { shallowRef: shallowFactory as VueBindingHooks['shallowRef'] } : {}),
    ...(hasMarkRaw
      ? {
          markRaw: <T>(value: T): T => {
            rawMarked += 1
            return value
          },
        }
      : {}),
    provide<T>(key: string, value: T): void {
      provided.set(key, value)
    },
    inject<T>(key: string): T | undefined {
      return provided.get(key) as T | undefined
    },
  }

  return {
    ref: deepFactory,
    shallowRef: shallowFactory,
    markRaw: <T>(value: T): T => value,
    hooks,
    flush(): number {
      let ran = 0
      let guard = 0
      while (queue.size > 0 && guard < 32) {
        const batch = Array.from(queue)
        queue.clear()
        for (const job of batch) {
          job.run()
          ran += 1
        }
        guard += 1
      }
      return ran
    },
    disposeScope(): void {
      const list = scopeCleanups.splice(0, scopeCleanups.length)
      for (let index = list.length - 1; index >= 0; index -= 1) list[index]?.()
      for (const job of jobs) job.stop()
    },
    deepStored: () => deepStored,
    watchRuns: () => watchEffects,
    rawMarked: () => rawMarked,
    provided: () => provided,
  }
}

/** A reactive config source: the Vue answer to React's fresh props object per render. */
function source<T>(vue: FakeVue, initial: T): { ref: FakeVueCell<T>; reactive: ReactiveSource<T> } {
  const ref = vue.ref<T>(initial)
  return { ref, reactive: { get: () => ref.value } }
}

/* ── harness ────────────────────────────────────────────────────────────────────────── */

interface Harness {
  vue: FakeVue
  binding: VueBinding
  engines: CallLog[]
  host: { ref: FakeVueCell<CanvasLike | null>; reactive: ReactiveSource<CanvasLike | null> }
  config: {
    ref: FakeVueCell<VueControllerProps>
    reactive: ReactiveSource<VueControllerProps>
  }
  handle: ReturnType<VueBinding['useGenerativeArt']>
  manual: ReturnType<typeof createManualClock>
  timers: TimerHost & { due(): void; scheduled(): number }
  set(patch: VueControllerProps): number
}

function harness(
  overrides: {
    vue?: Parameters<typeof createFakeVue>[0]
    options?: Parameters<typeof createVueBinding>[1]
    props?: VueControllerProps
    host?: CanvasLike | null
  } = {},
): Harness {
  const vue = createFakeVue(overrides.vue ?? {})
  const manual = createManualClock(0)
  const timers = fakeTimers(() => manual.current())
  const engines: CallLog[] = []
  const binding = createVueBinding(vue.hooks, {
    clock: manual.clock,
    timers,
    windowMs: 16,
    createEngine: () => {
      const engine = fakeEngine()
      engines.push(engine)
      return engine
    },
    ...overrides.options,
  })
  const host = source<CanvasLike | null>(
    vue,
    overrides.host === undefined ? fakeCanvas() : overrides.host,
  )
  const config = source<VueControllerProps>(vue, overrides.props ?? { preset: 'flow' })
  const handle = binding.useGenerativeArt(host.reactive, config.reactive)
  return {
    vue,
    binding,
    engines,
    host,
    config,
    handle,
    manual,
    timers,
    set(patch): number {
      config.ref.value = patch
      return vue.flush()
    },
  }
}

/* ── §7.2 setup purity, and the host that is not there yet ───────────────────────────── */

describe('createVueBinding — setup touches no host (§7.2)', () => {
  it('defers while the template ref is still null, and creates nothing', () => {
    const h = harness({ host: null })
    expect(h.handle.unavailable).toBe(true)
    expect(h.handle.state()).toBe('unbound')
    expect(h.engines).toHaveLength(0)
    expect(h.binding.stats().deferredMounts).toBe(1)
    expect(h.binding.stats().bindings).toBe(0)
    expect(h.binding.stats().errors).toBe(0)
    // §7.2's list of things a setup must not reach for: none of it happened.
    expect(h.handle.stats()).toBeNull()
    expect(h.handle.engine()).toBeNull()
  })

  it('mounts on the watcher run that first finds a surface, without a second composable call', () => {
    const h = harness({ host: null })
    h.host.ref.value = fakeCanvas()
    expect(h.vue.flush()).toBe(1)
    expect(h.engines).toHaveLength(1)
    expect(h.handle.unavailable).toBe(false)
    expect(h.handle.state()).toBe('active')
    expect(h.handle.status.value).toBe('active')
    expect(h.handle.ready.value).toBe(true)
    expect(h.binding.stats().bindings).toBe(1)
    expect(h.binding.stats().composables).toBe(1)
    expect(h.engines[0]?.calls).toEqual(['start'])
  })

  it('never throws for a missing host, and `mount()` completes the deferred attempt', () => {
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const engines: CallLog[] = []
    const binding = createVueBinding(vue.hooks, {
      clock: manual.clock,
      createEngine: () => {
        const engine = fakeEngine()
        engines.push(engine)
        return engine
      },
    })
    const host = source<CanvasLike | null>(vue, null)
    const config = source<VueControllerProps>(vue, { preset: 'flow' })
    let handle!: ReturnType<VueBinding['useGenerativeArt']>
    expect(() => {
      handle = binding.useGenerativeArt(host.reactive, config.reactive)
    }).not.toThrow()
    expect(handle.mount()).toBe(false)
    expect(engines).toHaveLength(0)
    host.ref.value = fakeCanvas()
    expect(handle.retry()).toBe(true)
    expect(engines).toHaveLength(1)
    expect(handle.unavailable).toBe(false)
    // `retry()` on a live binding must not open a second one.
    expect(handle.retry()).toBe(false)
    expect(engines).toHaveLength(1)
  })
})

/* ── §10.1 / §10.2 / §10.3 config diff decides the work ─────────────────────────────── */

describe('createVueBinding — config diff decides the work (§10.1–§10.3)', () => {
  it('re-runs the watcher on an equal-but-fresh config and costs no engine call', () => {
    const h = harness({ props: { preset: 'flow', semantic: { density: 0.5 }, seed: 7 } })
    for (let index = 0; index < 5; index += 1) {
      h.set({ preset: 'flow', semantic: { density: 0.5 }, seed: 7 })
    }
    expect(h.binding.stats().watchRuns).toBe(6) // creation plus five re-runs
    expect(h.engines).toHaveLength(1)
    expect(h.engines[0]?.calls).toEqual(['start'])
    expect(h.binding.stats().patchEnqueues).toBe(0)
    expect(h.binding.stats().rebindings).toBe(0)
    expect(h.binding.stats().bindings).toBe(1)
  })

  it('a semantic change becomes one `engine.update`, never a new binding', () => {
    const h = harness({ props: { preset: 'flow' } })
    h.set({ preset: 'flow', semantic: { density: 0.8 } })
    h.manual.advance(16)
    h.timers.due()
    expect(h.binding.stats().patchEnqueues).toBe(1)
    expect(h.binding.stats().patchApplies).toBe(1)
    expect(h.engines).toHaveLength(1)
    expect(h.engines[0]?.calls).toContain('update:0.8')
  })

  it('a preset id becomes `setPreset`', () => {
    const h = harness({ props: { preset: 'flow' } })
    h.set({ preset: 'spiral' })
    h.manual.advance(16)
    h.timers.due()
    expect(h.engines[0]?.calls).toContain('preset:spiral')
    expect(h.binding.stats().presetSwitches).toBe(1)
    expect(h.binding.stats().patchEnqueues).toBe(0)
    expect(h.engines).toHaveLength(1)
  })

  it('`animated` is a lifecycle move, not a rebuild', () => {
    const h = harness({ props: { preset: 'flow', animated: true } })
    h.set({ preset: 'flow', animated: false })
    h.manual.advance(16)
    h.timers.due()
    expect(h.engines[0]?.calls).toContain('pause')
    expect(h.engines[0]?.calls).not.toContain('destroy')
    expect(h.binding.stats().lifecycleMoves).toBe(1)
    expect(h.binding.stats().rebindings).toBe(0)
    expect(h.handle.status.value).toBe('suspended')
    expect(h.handle.ready.value).toBe(true)
  })

  it('`seed` rebinds: the old engine is destroyed and a new one created', () => {
    const h = harness({ props: { preset: 'flow', seed: 1 } })
    h.set({ preset: 'flow', seed: 2 })
    expect(h.engines).toHaveLength(2)
    expect(h.engines[0]?.calls).toContain('destroy')
    expect(h.binding.stats().rebindings).toBe(1)
    expect(h.binding.stats().releases).toBe(1)
    expect(h.binding.stats().bindings).toBe(2)
    expect(h.handle.engineRef.value).toBe(h.engines[1] ?? null)
  })

  it('an opaque preset object cannot be diffed, so it rebinds instead of lying', () => {
    const h = harness({ props: { preset: 'flow' } })
    h.set({ preset: { layers: [{ kind: 'flow' }] } as unknown as string })
    expect(h.engines).toHaveLength(2)
    expect(h.binding.stats().rebindings).toBe(1)
  })
})

/* ── §11.1 the Vue queue is not the engine queue ────────────────────────────────────── */

describe('createVueBinding — the two queues stay separate (§11.1/§11.2)', () => {
  it('four watcher runs in one window cost one timer and one engine call', () => {
    const h = harness({ props: { preset: 'flow' } })
    const before = h.timers.scheduled()
    for (let density = 1; density <= 4; density += 1) {
      h.set({ preset: 'flow', semantic: { density } })
    }
    expect(h.binding.stats().watchRuns).toBe(5)
    expect(h.binding.stats().patchEnqueues).toBe(4)
    // One window, one timer: the four asks after the first were suppressed, not queued as work.
    expect(h.timers.scheduled() - before).toBe(1)
    h.manual.advance(16)
    h.timers.due()
    const updates = h.engines[0]?.calls.filter((call) => call.startsWith('update:')) ?? []
    expect(updates).toEqual(['update:4'])
    expect(h.binding.stats().patchApplies).toBe(1)
  })

  it('without a scheduling window the enqueue site drains, so nothing sits in the queue', () => {
    const h = harness({ props: { preset: 'flow' }, options: { windowMs: 0 } })
    const engineCalls = (): number =>
      (h.engines[0]?.calls ?? []).filter((call) => call.startsWith('update:')).length
    h.set({ preset: 'flow', semantic: { density: 0.25 } })
    expect(engineCalls()).toBe(1)
    h.set({ preset: 'flow', semantic: { density: 0.5 } })
    expect(engineCalls()).toBe(2)
    expect(h.binding.stats().patchApplies).toBe(2)
  })
})

/* ── §4.2 how the engine is allowed to meet reactivity ──────────────────────────────── */

describe('createVueBinding — the engine never enters a deep ref (§4.2)', () => {
  it('uses shallowRef plus markRaw when the host has both', () => {
    const h = harness()
    const engine = h.engines[0]
    expect(h.handle.engineRefKind).toBe('shallow-marked')
    expect(h.handle.engineRef.value).toBe(engine ?? null)
    expect(h.binding.stats().shallowEngineRefs).toBe(1)
    expect(h.binding.stats().plainEngineRefs).toBe(0)
    expect(h.binding.stats().markRawApplied).toBe(1)
    // The host's own count, so §4.2's compliance is not the binding grading itself.
    expect(h.vue.rawMarked()).toBe(1)
    expect(h.vue.deepStored()).not.toContain(engine)
  })

  it('keeps the engine outside the reactive system when only `ref` exists', () => {
    const h = harness({ vue: { shallow: false, markRaw: false } })
    const engine = h.engines[0]
    expect(h.handle.engineRefKind).toBe('plain')
    expect(h.binding.stats().plainEngineRefs).toBe(1)
    expect(h.binding.stats().markRawApplied).toBe(0)
    expect(h.vue.rawMarked()).toBe(0)
    // A host whose only factory deep-proxies must not be handed the engine, so it was never stored.
    expect(h.vue.deepStored()).not.toContain(engine)
    expect(h.handle.unavailable).toBe(false)
  })

  it('is usable without a scope at all (§7.4 component-less path)', () => {
    const h = harness({ vue: { scope: false } })
    expect(h.handle.disposed()).toBe(false)
    expect(h.binding.disposeAll()).toBeGreaterThan(0)
    expect(h.engines[0]?.calls).toContain('destroy')
    expect(h.binding.stats().openBindings).toBe(0)
    // §16.4: disposing twice is a no-op, not a second destroy.
    expect(h.binding.disposeAll()).toBe(0)
    expect(h.engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
  })
})

/* ── §7.4 / §16.3 scope disposal ────────────────────────────────────────────────────── */

describe('createVueBinding — scope disposal releases everything exactly once', () => {
  it('destroys the engine once, stops the watcher and is idempotent', () => {
    const h = harness()
    h.vue.disposeScope()
    expect(h.engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(h.binding.stats().scopeCleanups).toBe(1)
    expect(h.binding.stats().releases).toBe(1)
    expect(h.binding.stats().openBindings).toBe(0)
    expect(h.binding.stats().unreleasedBindings).toBe(0)
    expect(h.handle.engineRef.value).toBeNull()
    expect(h.handle.status.value).toBe('unbound')
    expect(h.handle.ready.value).toBe(false)

    // A late watcher tick after disposal must not resurrect anything (§23.15's rule, Vue side).
    h.host.ref.value = fakeCanvas()
    h.config.ref.value = { preset: 'spiral' }
    h.vue.flush()
    expect(h.engines).toHaveLength(1)
    expect(h.binding.stats().scopeCleanups).toBe(1)

    h.vue.disposeScope()
    expect(h.binding.stats().releases).toBe(1)
  })

  it('handle.dispose() is the explicit answer and a scope dispose afterwards does nothing', () => {
    const h = harness()
    expect(h.handle.dispose()).toBe(true)
    expect(h.handle.disposed()).toBe(true)
    expect(h.binding.stats().manualDisposes).toBe(1)
    expect(h.engines[0]?.calls).toContain('destroy')
    expect(h.handle.dispose()).toBe(false)
    h.vue.disposeScope()
    expect(h.binding.stats().releases).toBe(1)
  })

  it('work asked for after release is refused and counted, never applied', () => {
    const h = harness()
    h.vue.disposeScope()
    const before = (h.engines[0]?.calls ?? []).length
    expect(h.handle.update({ density: 1 })).toBe(false)
    expect(h.handle.setPreset('spiral')).toBe(false)
    expect(h.handle.resize(10, 10)).toBe(false)
    expect(h.handle.pause()).toBe(false)
    expect(h.handle.state()).toBe('unbound')
    expect((h.engines[0]?.calls ?? []).length).toBe(before)
    expect(h.binding.stats().staleCallbacks).toBe(3)
  })
})

/* ── §13.5 size and DPR ─────────────────────────────────────────────────────────────── */

describe('createVueBinding — size observations are merged (§13.5)', () => {
  function sizeHarness() {
    const size = fakeResizeObserver()
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const timers = fakeTimers(() => manual.current())
    const engines: CallLog[] = []
    const binding = createVueBinding(vue.hooks, {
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
    const host = source<CanvasLike | null>(vue, fakeCanvas(100, 100))
    const config = source<VueControllerProps>(vue, { preset: 'flow' })
    const handle = binding.useGenerativeArt(host.reactive, config.reactive)
    return { binding, engines, handle, manual, size, timers, vue }
  }

  it('a three-step burst becomes one `engine.resize`', () => {
    const { engines, handle, manual, size, timers } = sizeHarness()
    const observer = size.last()
    observer.emit(300, 300)
    observer.emit(300, 300)
    observer.emit(301, 300)
    manual.advance(16)
    timers.due() // the size observer's merge window
    manual.advance(16)
    timers.due() // the update scheduler's batch window
    const resizes = (engines[0]?.calls ?? []).filter((call) => call.startsWith('resize:'))
    expect(resizes).toEqual(['resize:301x300'])
    expect(handle.size()?.width).toBe(301)
  })

  it('a zero size is refused and never reaches the engine', () => {
    const { engines, handle, manual, size, timers } = sizeHarness()
    size.last().emit(0, 0)
    manual.advance(16)
    timers.due()
    expect(handle.size()?.zeroSized).toBe(true)
    const resizes = (engines[0]?.calls ?? []).filter((call) => call.startsWith('resize:'))
    expect(resizes).toHaveLength(0)
    expect(engines[0]?.calls).toEqual(['start'])
  })

  it('disconnects once when the scope goes away', () => {
    const { binding, engines, size, vue } = sizeHarness()
    vue.disposeScope()
    expect(size.last().disconnects).toBe(1)
    expect(engines[0]?.calls.filter((call) => call === 'destroy')).toHaveLength(1)
    expect(binding.stats().unreleasedBindings).toBe(0)
  })
})

/* ── §6.2 / §6.6 / §15 the read-side composables ────────────────────────────────────── */

interface Snapshot extends VersionedSnapshot {
  readonly version: number
  readonly density: number
}

function fakeStore(initial: Snapshot): EngineStateStore<Snapshot> & {
  set(density: number): void
  notify(): void
} {
  let snapshot = initial
  const listeners = new Set<() => void>()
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
      for (const listener of Array.from(listeners)) listener()
    },
    /** A churn notification: the store announces, but the versioned snapshot reference does not move. */
    notify(): void {
      for (const listener of Array.from(listeners)) listener()
    },
  }
}

describe('createVueBinding — state and selector cells', () => {
  it('moves the cell on a version move and dedupes an unchanged notification', () => {
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const binding = createVueBinding(vue.hooks, { clock: manual.clock })
    const store = fakeStore({ version: 1, density: 0.5 })
    const cell = binding.useEngineState(store)
    expect(cell.value.density).toBe(0.5)
    expect(binding.stats().storeBridges).toBe(1)
    expect(binding.stats().storeSubscribes).toBe(1)

    store.set(0.7)
    const moved = cell.value
    expect(moved.version).toBe(2)
    expect(binding.stats().stateUpdates).toBe(1)
    // One dedupe already happened: `subscribe` replays the current snapshot, and the bridge returns the
    // *same* reference (§4.4), so the identity test fired and Vue scheduled nothing. That is the point of
    // the counter, not a stray update.
    expect(binding.stats().stateDeduped).toBe(1)

    // A notification that does not move the version must not move the cell, so Vue schedules nothing.
    store.notify()
    expect(cell.value).toBe(moved)
    expect(binding.stats().stateUpdates).toBe(1)
    expect(binding.stats().stateDeduped).toBe(2)
    expect(vue.flush()).toBe(0)
    vue.disposeScope()
    expect(binding.stats().storeReleases).toBe(1)
    expect(binding.stats().openBindings).toBe(0)
  })

  it('gates a projection through `equals` and bounds evaluations by version moves', () => {
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const binding = createVueBinding(vue.hooks, { clock: manual.clock })
    const store = fakeStore({ version: 1, density: 0.5 })
    let evaluations = 0
    const cell = binding.useEngineSelector(
      store,
      (snapshot) => {
        evaluations += 1
        return snapshot.density > 0.6 ? 'high' : 'low'
      },
      (previous, next) => previous === next,
    )
    expect(cell.value).toBe('low')
    // §6.6: the projection evaluated once to seed itself; no component update can force another.
    expect(evaluations).toBe(1)

    store.set(0.65)
    expect(cell.value).toBe('high')
    expect(evaluations).toBe(2)
    expect(binding.stats().selectorSubscriptions).toBe(1)
    vue.disposeScope()
    expect(binding.stats().storeReleases).toBe(1)
  })
})

describe('createVueBinding — engine events (§6.4/§15)', () => {
  it('delivers, folds a burst with `latestOnly`, and always runs the newest handler', () => {
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const timers = fakeTimers(() => manual.current())
    const dispatcher = createEngineEventDispatcher({ engineId: 'v1', clock: manual.clock })
    const binding = createVueBinding(vue.hooks, {
      clock: manual.clock,
      timers,
      events: dispatcher,
      eventWindowMs: 16,
    })
    const seen: number[] = []
    let handler = (event: { payload?: unknown }): void => {
      seen.push(Number(event.payload))
    }
    binding.useEngineEvent('frame.metrics', (event) => handler(event), { latestOnly: true })
    expect(binding.stats().eventSubscriptions).toBe(1)

    dispatcher.publish({ type: 'frame.metrics', payload: 1 })
    dispatcher.publish({ type: 'frame.metrics', payload: 2 })
    // §15.1: the handler is re-created by the host on every setup run; the subscription must follow it.
    handler = (event) => {
      seen.push(Number(event.payload) * 10)
    }
    manual.advance(16)
    timers.due()
    expect(seen).toEqual([20])
    expect(binding.stats().eventDeliveries).toBe(1)

    vue.disposeScope()
    dispatcher.publish({ type: 'frame.metrics', payload: 3 })
    expect(seen).toEqual([20])
  })

  it('a throwing handler is reported and the next delivery still runs', () => {
    const vue = createFakeVue()
    const manual = createManualClock(0)
    const dispatcher = createEngineEventDispatcher({ engineId: 'v2', clock: manual.clock })
    const errors: string[] = []
    const binding = createVueBinding(vue.hooks, {
      clock: manual.clock,
      events: dispatcher,
      onError: (error) => errors.push(error.code),
    })
    let calls = 0
    binding.useEngineEvent('engine.error', () => {
      calls += 1
      if (calls === 1) throw new Error('host blew up')
    })
    dispatcher.publish({ type: 'engine.error' })
    dispatcher.publish({ type: 'engine.error' })
    expect(calls).toBe(2)
    // §15.3: the failure is adapter-visible, and the engine call was never at risk.
    expect(errors).toEqual(['BINDING_CONFLICT'])
    expect(dispatcher.stats().handlerFailures).toBe(0)
    expect(binding.stats().eventDeliveries).toBe(2)
  })

  it('refuses to pretend a subscription exists without a dispatcher', () => {
    const vue = createFakeVue()
    const binding = createVueBinding(vue.hooks)
    binding.useEngineEvent('scene.changed', () => undefined)
    expect(binding.stats().eventSubscriptions).toBe(0)
    expect(binding.stats().refusedEventSubscriptions).toBe(1)
  })
})

/* ── §5.3 / §5.4 the injection seam ─────────────────────────────────────────────────── */

describe('createVueBinding — provide / inject instead of a global singleton', () => {
  it('publishes the handle and reads the engine back through the injection key', () => {
    const h = harness()
    h.binding.provideEngine(h.handle)
    expect(h.vue.provided().size).toBe(1)
    expect(h.binding.useEngineInstance()).toBe(h.engines[0] ?? null)
  })

  it('returns null when nothing was provided, rather than reaching for a global', () => {
    const vue = createFakeVue()
    const binding = createVueBinding(vue.hooks)
    expect(binding.useEngineInstance()).toBeNull()
  })

  it('exposes the spec name and the plan name as one implementation', () => {
    const h = harness()
    expect(h.binding.useEngine).toBe(h.binding.useGenerativeArt)
  })

  it('reports the handle cells through the §6.3/§6.7 aliases', () => {
    const h = harness()
    expect(h.binding.useEngineStatus(h.handle)).toBe(h.handle.status)
    expect(h.binding.useEngineReady(h.handle)).toBe(h.handle.ready)
    expect(h.handle.status.value).toBe('active')
    expect(h.handle.ready.value).toBe(true)
  })
})
