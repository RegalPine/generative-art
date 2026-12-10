/**
 * M6-17 — the cross-host adapter contract suite (GAQ-09-01, `writing-block (61).md` §4.1).
 *
 * §12.4's rule is "Adapter 不得复制 Core Runtime"; the matching rule for *verification* is that three
 * host bindings must not carry three private definitions of "correct". So the seven checks below exist
 * exactly once, in this file, and each host contributes only a {@link AdapterContractFixture} — the
 * adapter's own observable surface, reached through the same seams a consumer uses. §4.1's interface is
 * reproduced field for field (`adapterName`, `adapterVersion`, `createFixture`, and the seven
 * `test*` methods); the method bodies are shared, which is what makes "consistency" a checkable claim
 * instead of a hope (M6-AC-010, G6).
 *
 * Two honesty rules are built into the shape:
 *  - A host path that structurally *cannot* exercise a check must declare it through
 *    {@link AdapterContractDriver.notApplicable} **with a reason**. A missing reason turns the result
 *    into `failed`, because an unexplained skip is exactly how capability over-claiming starts.
 *  - Nothing here pretends to reach a browser or a framework runtime. The React/Vue fixtures drive the
 *    binding through the injected duck hooks (`injection-contract`), the Web Component fixture through a
 *    stand-in element (`dom-shim`), and `auto` only through what a DOM-less process can observe.
 *    The scopes and the split verdicts live in `src/extension/conformance/types.ts`.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`: this is a verification harness, not an API.
 */

import type { AdapterLifecycleState } from './controller'
import type { AdapterSemanticPatch } from './contract'
import type { EngineOwnership } from './ownership'

/** §4.1's seven methods, in the spec's order. */
export const ADAPTER_CONTRACT_TESTS = [
  'testInitialization',
  'testLifecycle',
  'testStateSubscription',
  'testEventSubscription',
  'testOwnership',
  'testCleanup',
  'testErrorPropagation',
] as const

export type AdapterContractTest = (typeof ADAPTER_CONTRACT_TESTS)[number]

/** Which host family a fixture drives. */
export type AdapterContractScope = 'react' | 'vue' | 'web-component' | 'auto'

/**
 * The adapter surface a check is allowed to touch. Every member is something a real consumer also has:
 * no reaching into the controller, no reading private counters. `calls()` is the engine-side method log
 * in arrival order (`create`, `start`, `update`, `setPreset`, `resize`, `pause`, `resume`, `destroy`),
 * which is what makes "N host writes cost 1 engine call" a statement about the engine rather than about
 * the binding's own bookkeeping.
 */
export interface AdapterContractFixture {
  /** The host path this fixture stands for, for the report line. */
  readonly host: string
  /** Idempotent by contract: a second `mount()` must not create a second engine (§4.3). */
  mount(ownership?: EngineOwnership): void
  /** The unmount/disconnect/dispose entry point, also idempotent. */
  unmount(): void
  update(patch: AdapterSemanticPatch): void
  setPreset(id: string): void
  resize(width: number, height: number): void
  pause(): void
  resume(): void
  /** Drain whatever the binding queued; returns how many items the batch carried. */
  flush(): number
  /** State subscription; the returned function is the unsubscribe. */
  subscribe(listener: () => void): () => void
  calls(): readonly string[]
  /** Engine/adapter events this host actually observed. */
  events(): readonly string[]
  /** How many state notifications reached the host. */
  notifications(): number
  /** How many engine instances this path has created in total. */
  creations(): number
  /** Is the engine this binding last drove still alive? Ownership's whole question. */
  engineAlive(): boolean
  /** Observers, listeners and subscriptions still open right now. Must reach 0. */
  outstanding(): number
  state(): AdapterLifecycleState | 'unbound'
  /** The last failure the binding *reported*. Never a thrown escape (§4.2: 创建失败可以正确传播). */
  lastError(): { readonly code: string } | null
  /** Make the next mount fail inside the engine factory. */
  armFailure(): void
}

/** What a host path contributes: a fixture, plus the checks it cannot exercise and why. */
export interface AdapterContractDriver {
  readonly adapterName: string
  readonly adapterVersion: string
  readonly scope: AdapterContractScope
  createFixture(): AdapterContractFixture | Promise<AdapterContractFixture>
  /** Mandatory reason per skipped check; a skip without one is reported as a failure. */
  readonly notApplicable?: Partial<Record<AdapterContractTest, string>>
}

export type AdapterContractOutcome = 'passed' | 'failed' | 'not-applicable'

export interface AdapterContractResult {
  readonly test: AdapterContractTest
  readonly outcome: AdapterContractOutcome
  /** What was asserted, or why it could not be. Always non-empty either way. */
  readonly detail: string
  /** Present exactly when `outcome === 'not-applicable'`. */
  readonly reason?: string
}

export interface AdapterContractReport {
  readonly adapterName: string
  readonly adapterVersion: string
  readonly scope: AdapterContractScope
  readonly results: readonly AdapterContractResult[]
  readonly passed: number
  readonly failed: number
  readonly notApplicable: number
  /** `true` only when nothing is `failed` and every skip carries a reason. */
  readonly allPassed: boolean
}

/** Terminal states a released binding may legitimately report. */
const RELEASED_STATES: ReadonlySet<string> = new Set(['disposed', 'released', 'unbound', 'errored'])

function countCall(calls: readonly string[], name: string): number {
  let n = 0
  for (const call of calls) if (call === name) n += 1
  return n
}

function firstIndexOf(calls: readonly string[], name: string): number {
  return calls.indexOf(name)
}

function fail(test: AdapterContractTest, detail: string): AdapterContractResult {
  return { test, outcome: 'failed', detail }
}

function pass(test: AdapterContractTest, detail: string): AdapterContractResult {
  return { test, outcome: 'passed', detail }
}

/** §4.2 / §4.3: one engine per binding, created lazily, and a repeated mount is not a second creation. */
function checkInitialization(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount()
  const afterFirst = fixture.creations()
  fixture.mount()
  fixture.mount()
  const calls = fixture.calls()
  if (afterFirst !== 1) {
    return fail(test, `mount() created ${afterFirst} engines; the contract allows exactly 1`)
  }
  if (fixture.creations() !== 1) {
    return fail(
      test,
      `three mount() calls created ${fixture.creations()} engines (重复初始化语义未收口)`,
    )
  }
  if (calls[0] !== 'create') {
    return fail(test, `the first engine call was "${calls[0] ?? 'none'}", expected "create"`)
  }
  if (fixture.state() === 'unbound') {
    return fail(test, 'a mounted binding still reported `unbound`')
  }
  return pass(test, 'one engine across three mounts, created before any other engine call')
}

/**
 * §4.4: the lifecycle order is visible on the engine, and release happens once. `flush()` sits between
 * the two moves because a host may queue them (the element folds attribute writes into a batch); a suite
 * that only ever drove the synchronous hosts would not notice a folding bug, and one that never flushed
 * would report a faithful binder as broken.
 */
function checkLifecycle(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount()
  fixture.pause()
  fixture.flush()
  fixture.resume()
  fixture.flush()
  fixture.unmount()
  fixture.unmount()
  const calls = fixture.calls()
  const paused = firstIndexOf(calls, 'pause')
  const resumed = firstIndexOf(calls, 'resume')
  if (paused < 0 || resumed < 0) {
    return fail(test, `pause/resume never reached the engine: [${calls.join(', ')}]`)
  }
  if (resumed < paused) {
    return fail(test, `resume (${resumed}) arrived before pause (${paused})`)
  }
  if (countCall(calls, 'destroy') !== 1) {
    return fail(
      test,
      `two unmount() calls produced ${countCall(calls, 'destroy')} destroys, expected 1`,
    )
  }
  if (!RELEASED_STATES.has(fixture.state())) {
    return fail(test, `after release the state was "${fixture.state()}"`)
  }
  return pass(test, 'pause→resume ordered, destroy exactly once, state terminal after release')
}

/**
 * §6.x: a subscriber is told when the binding *moves*, and is not told any more once the release is
 * over. The driver is a lifecycle pair rather than a semantic patch because that is what the state
 * subscription carries (§6.3's status, not "every runtime event"); the baseline is read **after**
 * `unmount()`, since a release legitimately notifies about its own transitions and counting that as
 * "arrived after release" would be a false positive.
 */
function checkStateSubscription(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount()
  const unsubscribe = fixture.subscribe(() => undefined)
  const before = fixture.notifications()
  fixture.pause()
  fixture.resume()
  fixture.flush()
  if (fixture.notifications() <= before) {
    return fail(test, 'a lifecycle move reached no subscriber')
  }
  fixture.unmount()
  const settled = fixture.notifications()
  fixture.pause()
  fixture.resume()
  fixture.update({ density: 0.2 })
  fixture.flush()
  if (fixture.notifications() !== settled) {
    return fail(
      test,
      `${fixture.notifications() - settled} notifications arrived after release (订阅未收口)`,
    )
  }
  unsubscribe()
  return pass(test, 'notified while live, silent after release, unsubscribe returns cleanly')
}

/** §8.x: events stop at the binding boundary too, and the order the engine saw is the order delivered. */
function checkEventSubscription(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount()
  fixture.resize(320, 240)
  fixture.flush()
  const live = fixture.events()
  if (live.length === 0) {
    return fail(test, 'no engine event reached this host path')
  }
  const frozen = live.slice()
  fixture.unmount()
  fixture.resize(640, 480)
  fixture.flush()
  const after = fixture.events()
  if (after.length !== frozen.length) {
    return fail(test, `${after.length - frozen.length} events arrived after release`)
  }
  for (const [index, name] of frozen.entries()) {
    if (after[index] !== name) {
      return fail(test, `event order changed at index ${index}`)
    }
  }
  return pass(test, `${frozen.length} events delivered in engine order, none after release`)
}

/** §5.x / GAQ-08-03: `owned` releases the engine, `borrowed` must not. */
function checkOwnership(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount('owned')
  fixture.unmount()
  if (fixture.engineAlive()) {
    return fail(test, 'an owned engine survived unmount')
  }
  fixture.mount('borrowed')
  if (!fixture.engineAlive()) {
    return fail(test, 'a borrowed engine was destroyed by the binding that only holds it')
  }
  fixture.unmount()
  if (!fixture.engineAlive()) {
    return fail(test, 'releasing a borrowed binding disposed the host-owned engine')
  }
  return pass(test, 'owned disposes, borrowed never disposes — in both directions')
}

/**
 * AC-010: the ledger closes. Zero outstanding observers/subscriptions and one destroy is the whole
 * claim, and it is deliberately free of any subscription step — every host path has to be able to make
 * it, including the two that expose no subscriber at all.
 */
function checkCleanup(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.mount()
  fixture.resize(200, 100)
  fixture.flush()
  fixture.unmount()
  if (fixture.outstanding() !== 0) {
    return fail(test, `${fixture.outstanding()} observers/subscriptions left open`)
  }
  if (countCall(fixture.calls(), 'destroy') !== 1) {
    return fail(test, `destroy count was ${countCall(fixture.calls(), 'destroy')}, expected 1`)
  }
  if (fixture.creations() > 1) {
    return fail(test, `cleanup saw ${fixture.creations()} engines created for one binding`)
  }
  return pass(test, 'outstanding ledger is zero, destroy ran once, no extra engine was created')
}

/**
 * §4.2: a creation failure is propagated as a report, not as an escape, and it is retryable. The refused
 * mount registers the size observer and the DPR subscription *before* the factory throws
 * (`controller.ts` binds host capabilities in `binding`, then creates the engine in `initializing`), so
 * the ledger claim is made after the host's release — which is the release a real consumer still owes.
 */
function checkErrorPropagation(
  test: AdapterContractTest,
  fixture: AdapterContractFixture,
): AdapterContractResult {
  fixture.armFailure()
  let escaped: unknown = null
  try {
    fixture.mount()
  } catch (error) {
    escaped = error
  }
  if (escaped !== null) {
    return fail(test, 'a failing engine factory threw out of mount() instead of being reported')
  }
  const error = fixture.lastError()
  if (error === null || typeof error.code !== 'string' || error.code === '') {
    return fail(test, 'the failure was swallowed: no code was reported to the host')
  }
  fixture.unmount()
  if (fixture.outstanding() !== 0) {
    return fail(test, `the refused mount left ${fixture.outstanding()} resources registered`)
  }
  return pass(test, `failure surfaced as code "${error.code}" with nothing left behind`)
}

const CHECKS: Readonly<
  Record<
    AdapterContractTest,
    (test: AdapterContractTest, fixture: AdapterContractFixture) => AdapterContractResult
  >
> = {
  testInitialization: checkInitialization,
  testLifecycle: checkLifecycle,
  testStateSubscription: checkStateSubscription,
  testEventSubscription: checkEventSubscription,
  testOwnership: checkOwnership,
  testCleanup: checkCleanup,
  testErrorPropagation: checkErrorPropagation,
}

/**
 * §4.1's interface, instantiated for one host path. The methods are async because a real fixture may
 * need an await to settle (a deferred mount, a dynamic import); the checks themselves are synchronous
 * over the fixture's observable surface, so the report is deterministic.
 */
export interface AdapterContractSuite {
  readonly adapterName: string
  readonly adapterVersion: string
  createFixture(): Promise<AdapterContractFixture>
  testInitialization(): Promise<AdapterContractResult>
  testLifecycle(): Promise<AdapterContractResult>
  testStateSubscription(): Promise<AdapterContractResult>
  testEventSubscription(): Promise<AdapterContractResult>
  testOwnership(): Promise<AdapterContractResult>
  testCleanup(): Promise<AdapterContractResult>
  testErrorPropagation(): Promise<AdapterContractResult>
}

/** Build the suite for one host path. Fresh fixture per method (§3.4's isolation rule). */
export function createAdapterContractSuite(driver: AdapterContractDriver): AdapterContractSuite {
  async function createFixture(): Promise<AdapterContractFixture> {
    return await driver.createFixture()
  }

  async function run(test: AdapterContractTest): Promise<AdapterContractResult> {
    const skip = driver.notApplicable?.[test]
    if (skip !== undefined) {
      if (skip.trim() === '') {
        return fail(test, `${driver.adapterName} skipped ${test} without a reason`)
      }
      return {
        test,
        outcome: 'not-applicable',
        detail: `${test} is unreachable here`,
        reason: skip,
      }
    }
    const fixture = await createFixture()
    return CHECKS[test](test, fixture)
  }

  return {
    adapterName: driver.adapterName,
    adapterVersion: driver.adapterVersion,
    createFixture,
    testInitialization: () => run('testInitialization'),
    testLifecycle: () => run('testLifecycle'),
    testStateSubscription: () => run('testStateSubscription'),
    testEventSubscription: () => run('testEventSubscription'),
    testOwnership: () => run('testOwnership'),
    testCleanup: () => run('testCleanup'),
    testErrorPropagation: () => run('testErrorPropagation'),
  }
}

/** Run all seven and fold them into a report. */
export async function runAdapterContractSuite(
  driver: AdapterContractDriver,
): Promise<AdapterContractReport> {
  const suite = createAdapterContractSuite(driver)
  const results: AdapterContractResult[] = []
  results.push(await suite.testInitialization())
  results.push(await suite.testLifecycle())
  results.push(await suite.testStateSubscription())
  results.push(await suite.testEventSubscription())
  results.push(await suite.testOwnership())
  results.push(await suite.testCleanup())
  results.push(await suite.testErrorPropagation())

  const passed = results.filter((result) => result.outcome === 'passed').length
  const failed = results.filter((result) => result.outcome === 'failed').length
  const notApplicable = results.filter((result) => result.outcome === 'not-applicable').length
  const unjustified = results.some(
    (result) => result.outcome === 'not-applicable' && (result.reason ?? '') === '',
  )

  return {
    adapterName: driver.adapterName,
    adapterVersion: driver.adapterVersion,
    scope: driver.scope,
    results: Object.freeze(results),
    passed,
    failed,
    notApplicable,
    allPassed: failed === 0 && !unjustified,
  }
}
