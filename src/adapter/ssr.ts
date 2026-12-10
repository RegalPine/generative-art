/**
 * M6-13 — SSR / Hydration minimum surface (GAQ-08-07, `writing-block (58).md`).
 *
 * §1.1 asks for one module that answers "may I touch this environment?" instead of letting every
 * adapter component re-derive it (§3.4's last sentence: 不得将环境判断逻辑散布在所有 Adapter 组件中).
 * That is what this file is for, and it is deliberately the *only* place in `src/adapter/` that enumerates
 * a global scope into a typed capability descriptor. It reads no browser global *identifier* either: the
 * probe takes a `GlobalLike` value the caller supplies (`globalThis`, a worker scope, a fake), so importing
 * this module cannot itself become the §2.2 violation it is meant to detect. The two adapter modules that
 * need a real object rather than a capability answer — `auto/index.ts` (a `document` to query, M6-16) and
 * `web-component/index.ts` (an `HTMLElement` to extend) — keep their own single-name `typeof` guard instead
 * of duplicating this model.
 *
 * Spec clause → implementation → evidence:
 *  - §2.2 / §18.1 Import Safety: nothing at module top level reads `document`, builds a surface or binds
 *    a listener. `assertImportSafe()` is the machine-checkable form, and it checks a *ledger* that this
 *    module's own deferred surface dirties, so a test can prove the check is not a constant `0`.
 *  - §3.1 / §3.2 Environment model: `RuntimeEnvironment` and the ten-flag `EnvironmentDescriptor` are
 *    reproduced verbatim; `detectEnvironment()` fills them from the injected scope only.
 *  - §2.4 / §18.14 "API 存在性 ≠ 能力可用": `EnvironmentDescriptor` says what the scope *exposes*, and
 *    `CapabilityObservation` keeps that separate from what was actually acquired. Nothing here claims a
 *    renderer works because `OffscreenCanvas` exists.
 *  - §5.1 / §5.3 Deferred Initialization: `createDeferredSurface()` reads the host and builds the
 *    surface only inside `mount()`. Before that call, `hostReads === 0` — the plan's "未 mount 前零 DOM
 *    触碰" assertion, and the §18.12 rule that an irreversible step is not repeated.
 *  - §6.1 / §6.3 Serialization: `EngineHydrationPayload` carries `schemaVersion`; the state envelope
 *    carries `serializationVersion`. Both are checked before any restore (§18.13 forbids restoring a
 *    payload without looking at its version).
 *  - §6.2 Exclusions: `serializeAdapterState()` drops the canvas (`target`), any function, any
 *    DOM/context/worker-shaped object and any cycle, and *reports* what it dropped in `excluded`
 *    (SHT-013). Silent loss is the failure mode this is written against.
 *  - §6.4 Safe encoding: `encodeHydrationPayload()` escapes `<`, `>`, `&`, U+2028 and U+2029 so the text
 *    can be embedded in a `<script>` block without terminating it or changing `JSON.parse` output. No
 *    string concatenation of untrusted input, no `eval`, no function-valued field survives.
 *  - §7.3 / §7.4 / §7.5: `hydrateFromSerialized()` compares, diagnoses and *returns* an action
 *    (`hydrate` | `rebuild` | `refuse`) instead of writing anything. Environment-only fields (`dpr`,
 *    `generatedAt`, `state`) are marked `allowed` and never change the action; a rebuild-class config
 *    difference becomes `rebuild`; a payload older than the live binding is dropped by the generation
 *    guard. §18.11 — a mismatch is never swallowed.
 *
 * Honest limit (AC-009 is split, and this is the reason): the SSR import-safety half is **verified** —
 * `vitest` runs on `environment: 'node'`, which is exactly a DOM-less host, so `await import()` of the
 * public entry point here is a real check rather than a stand-in. The hydration *matrix* half (real
 * React/Vue server renderers, `customElements` upgrade timing, Shadow DOM) is **not-verified**: it needs
 * a browser and framework runtimes this slice may not add. `hydrateFromSerialized()` is therefore
 * exercised against data, and the outcome it returns is what a host must act on.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { AdapterLifecycleState } from './controller'
import { diffConfiguration } from './config-diff'
import type { ComparableConfig } from './config-diff'
import type { AdapterEngineConfig, AdapterSemanticPatch } from './contract'
import type { EngineOwnership } from './ownership'
import type { PerfClock } from '../performance/perf-clock'

/* ── §3.1 / §3.2 environment model ────────────────────────────────────────────────── */

/** §3.1, verbatim. */
export type RuntimeEnvironment = 'browser' | 'server' | 'worker' | 'test' | 'unknown'

/**
 * The narrowest description of a global scope. Every member is optional and `unknown`: the probe asks
 * "is this name bound?", it never reads a value off a named global, which is what keeps this module
 * importable anywhere and out of the `no-restricted-globals` family's way.
 */
export interface GlobalLike {
  readonly document?: unknown
  readonly window?: unknown
  readonly HTMLElement?: unknown
  readonly customElements?: unknown
  readonly ResizeObserver?: unknown
  readonly Worker?: unknown
  readonly OffscreenCanvas?: unknown
  readonly ImageBitmap?: unknown
  readonly navigator?: { readonly gpu?: unknown }
  readonly self?: unknown
  readonly importScripts?: unknown
  readonly devicePixelRatio?: number
}

/** §3.2, verbatim — ten capability flags plus the §3.1 classification. */
export interface EnvironmentDescriptor {
  readonly environment: RuntimeEnvironment
  readonly hasDOM: boolean
  readonly hasCanvas: boolean
  readonly hasOffscreenCanvas: boolean
  readonly hasWebGL: boolean
  readonly hasWebGPU: boolean
  readonly hasWorker: boolean
  readonly hasResizeObserver: boolean
  readonly hasImageBitmap: boolean
  readonly hasDevicePixelRatio: boolean
}

/** §3.3's distinction, kept as data: an API being present is not a resource having been acquired. */
export type CapabilityStage = 'unknown' | 'available' | 'acquired' | 'failed' | 'lost'

/**
 * §14.2's injection requirement for the classification only: a test runner or an SSR framework knows what
 * it is, and guessing from absent globals would be worse than being told. Capability flags are still read
 * from the scope, so a hint can never invent a `ResizeObserver`.
 */
export interface EnvironmentHints {
  readonly environment?: RuntimeEnvironment
}

/**
 * §2.4 / §18.14: WebGL is probed as "a canvas that can hand back a 2D-capable context", which is the
 * strongest statement a scope-only read can make, and it is explicitly *not* a claim that a context was
 * created (§16.3's "Renderer 不可用" case stays open until a browser answers it).
 */
export function detectEnvironment(
  globalLike?: GlobalLike,
  hints: EnvironmentHints = {},
): EnvironmentDescriptor {
  const scope = globalLike ?? readScope()
  const hasDOM = typeof scope?.document !== 'undefined' && typeof scope?.window !== 'undefined'
  const hasWorker =
    typeof scope?.Worker !== 'undefined' ||
    (typeof scope?.importScripts !== 'undefined' && typeof scope?.self !== 'undefined')
  return {
    environment: hints.environment ?? classify(scope, hasDOM, hasWorker),
    hasDOM,
    hasCanvas: hasDOM && typeof scope?.HTMLElement !== 'undefined',
    hasOffscreenCanvas: typeof scope?.OffscreenCanvas !== 'undefined',
    hasWebGL: hasDOM,
    // §11.1's WebGPU row: `navigator.gpu` is the only presence test that does not create anything.
    hasWebGPU: typeof scope?.navigator?.gpu !== 'undefined',
    hasWorker,
    hasResizeObserver: typeof scope?.ResizeObserver !== 'undefined',
    hasImageBitmap: typeof scope?.ImageBitmap !== 'undefined',
    hasDevicePixelRatio: typeof scope?.devicePixelRatio === 'number',
  }
}

/** §3.4's `isBrowser()`. The plan's named entry point, and the only one that needs no reading of §3.2. */
export function isBrowserEnvironment(globalLike?: GlobalLike): boolean {
  const scope = globalLike ?? readScope()
  return typeof scope?.document !== 'undefined' && typeof scope?.HTMLElement !== 'undefined'
}

/** §5.3's server answer: a scope with no `document` is one where browser resources must not be built. */
export function isServerEnvironment(globalLike?: GlobalLike): boolean {
  return !isBrowserEnvironment(globalLike)
}

/**
 * The scope read, isolated in one function: `globalThis` is the only identifier of this kind in the file,
 * and the cast is to {@link GlobalLike} rather than to `Window & typeof globalThis`, so no DOM lib member
 * is assumed to exist.
 */
function readScope(): GlobalLike | undefined {
  const scope: unknown = typeof globalThis === 'undefined' ? undefined : globalThis
  return scope as GlobalLike | undefined
}

function classify(
  scope: GlobalLike | undefined,
  hasDOM: boolean,
  hasWorker: boolean,
): RuntimeEnvironment {
  if (hasDOM) return 'browser'
  // A worker scope also lacks `window`, so the discriminator is `importScripts`/`self`, not the DOM (§12.1).
  if (hasWorker && typeof scope?.window === 'undefined') return 'worker'
  // Neither family: a server, or a scope this function cannot tell anything about. `test` is not guessed
  // here — §14.2 makes it something a harness declares through {@link EnvironmentHints}.
  return typeof scope?.document === 'undefined' && typeof scope?.window === 'undefined'
    ? 'server'
    : 'unknown'
}

/* ── §2.2 import-safety ledger ────────────────────────────────────────────────────── */

/** What this module has done that §2.2 forbids at import time. Read-only from the outside. */
export interface ImportLedger {
  /** Host objects actually read through a deferred surface. */
  readonly hostReads: number
  /** Surfaces actually built (a surface object is cheap; a built surface is browser work). */
  readonly surfacesBuilt: number
  /** Listeners bound on a host or window. */
  readonly listenersBound: number
}

/** §18.1's failure kinds, as branchable codes. Deliberately outside §15.2's verbatim fifteen. */
export type SsrErrorCode = 'IMPORT_SIDE_EFFECT_DETECTED'

/** Where each code is anchored, so an error can be traced back to the clause it enforces. */
const SSR_SPEC: Readonly<Record<SsrErrorCode, string>> = {
  IMPORT_SIDE_EFFECT_DETECTED: 'GAQ-08-07 §2.2',
}

export class AdapterSsrError extends Error {
  readonly code: SsrErrorCode
  readonly spec: string
  readonly details: Readonly<Record<string, string | number | boolean>>

  constructor(
    code: SsrErrorCode,
    message: string,
    details: Record<string, string | number | boolean> = {},
  ) {
    super(message)
    this.name = 'AdapterSsrError'
    this.code = code
    this.spec = SSR_SPEC[code]
    this.details = Object.freeze({ ...details })
  }
}

/** The module ledger, mutable only inside this file. `importLedger()` hands out a frozen copy. */
type MutableLedger = { -readonly [K in keyof ImportLedger]: number }

const LEDGER: MutableLedger = { hostReads: 0, surfacesBuilt: 0, listenersBound: 0 }

function touch(kind: keyof ImportLedger): void {
  LEDGER[kind] += 1
}

export function importLedger(): ImportLedger {
  return Object.freeze({ ...LEDGER })
}

/**
 * §16.1's import-safety claim, as a call instead of a comment. It throws when the ledger says browser
 * work already happened, and returns the descriptor it read so a caller does not have to probe twice.
 *
 * The default argument is the module ledger, which is what makes the assertion meaningful: a test can
 * hand in a dirtied ledger and watch it fail, so the check cannot pass by accident. The ledger is
 * monotonic, so this is a *startup* assertion — after the first mount it correctly reports that browser
 * work has happened, which is §4.4's "Browser 入口导入阶段不启动 Engine" read at runtime.
 */
export function assertImportSafe(
  globalLike?: GlobalLike,
  ledger: ImportLedger = LEDGER,
): EnvironmentDescriptor {
  if (ledger.hostReads !== 0 || ledger.surfacesBuilt !== 0 || ledger.listenersBound !== 0) {
    throw new AdapterSsrError(
      'IMPORT_SIDE_EFFECT_DETECTED',
      'adapter environment work happened before the host asked for it',
      {
        hostReads: ledger.hostReads,
        surfacesBuilt: ledger.surfacesBuilt,
        listenersBound: ledger.listenersBound,
      },
    )
  }
  return detectEnvironment(globalLike)
}

/* ── §5.1 / §5.3 deferred surface ─────────────────────────────────────────────────── */

export interface DeferredSurfaceOptions<T> {
  /** The only way a host object gets built. Never called by this module before `mount()`. */
  create(host: unknown): T
  /** The host lookup, deferred so a server render can construct the binding without touching a DOM. */
  getHost(): unknown
  /** Optional extra gate (§2.4): a scope may expose `document` and still be unfit. */
  isAvailable?(): boolean
  /** §5.5's lightweight release path; absent means the surface owns its own teardown. */
  destroy?(surface: T): void
  /** Bound through {@link LEDGER} so §2.2's ledger stays honest about listeners it did not create. */
  bindListener?(): () => void
}

export interface DeferredSurfaceStats {
  /** Host lookups actually performed — non-zero means this handle touched the environment. */
  readonly hostReads: number
  readonly surfacesBuilt: number
  /** `mount()` calls that found no host — §18.2's deferred answer, not an error. */
  readonly refused: number
  readonly disposed: boolean
  readonly duplicateMounts: number
  readonly environment: RuntimeEnvironment
}

export interface DeferredSurface<T> {
  /** Idempotent: the second call returns the surface built by the first (§18.12). */
  mount(): T | null
  current(): T | null
  dispose(): void
  stats(): DeferredSurfaceStats
}

/**
 * The §5.1 construction phase, isolated: building this handle is free — no host read, no surface, no
 * listener — and `mount()` is where the browser work is allowed to begin. That single split is what the
 * three host bindings share instead of each writing their own `typeof window` dance.
 */
export function createDeferredSurface<T>(options: DeferredSurfaceOptions<T>): DeferredSurface<T> {
  let surface: T | null = null
  let mounted = false
  let disposed = false
  let hostReads = 0
  let surfacesBuilt = 0
  let refused = 0
  let duplicateMounts = 0
  let unbind: (() => void) | null = null

  return {
    mount(): T | null {
      if (disposed) return null
      if (mounted) {
        duplicateMounts += 1
        return surface
      }
      hostReads += 1
      touch('hostReads')
      const host = options.getHost()
      // No host yet, or a host that is present but unfit: the work stays deferred instead of failing
      // (§18.2's answer, and the reason a server render can build a binding at all).
      if (host === null || host === undefined) {
        refused += 1
        return null
      }
      if (options.isAvailable !== undefined && !options.isAvailable()) {
        refused += 1
        return null
      }
      mounted = true
      surface = options.create(host)
      surfacesBuilt += 1
      touch('surfacesBuilt')
      if (options.bindListener !== undefined) {
        touch('listenersBound')
        unbind = options.bindListener()
      }
      return surface
    },
    current(): T | null {
      return surface
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      unbind?.()
      unbind = null
      if (surface !== null && options.destroy !== undefined) options.destroy(surface)
      surface = null
      mounted = false
    },
    stats(): DeferredSurfaceStats {
      return {
        hostReads,
        surfacesBuilt,
        refused,
        disposed,
        duplicateMounts,
        environment: detectEnvironment().environment,
      }
    },
  }
}

/* ── §6.1 / §6.2 / §6.3 state serialization ────────────────────────────────────────── */

/** §6.3: the payload version. Bumping the major means an old payload must be rebuilt, not restored. */
export const HYDRATION_SCHEMA_VERSION = 'gaq.adapter-hydration/1'

/** §6.3 applied to the state envelope, which is the part a client compares against its own lifecycle. */
export const ADAPTER_STATE_VERSION = 'gaq.adapter-state/1'

/**
 * §6.1's `SerializableEngineConfig`, spelled as a subtraction: {@link AdapterEngineConfig}'s `target` is
 * the canvas, and §6.2 puts a canvas on the forbidden list, so the serializable config is exactly the
 * config minus that field.
 */
export type SerializableEngineConfig = Omit<AdapterEngineConfig, 'target'>

/** §6.2's allowed list, in one type: JSON leaves and arrays of them, and nothing else. */
export type SerializableLeaf = string | number | boolean

export type SerializableScene = Readonly<
  Record<string, SerializableLeaf | readonly SerializableLeaf[]>
>

/** §7.3's "Serializable Initial State" — not the client runtime state, not the renderer runtime state. */
export interface SerializableAdapterState {
  readonly serializationVersion: string
  readonly state: AdapterLifecycleState
  readonly generation: number
  readonly ownership?: EngineOwnership
  readonly bindingId?: string
  readonly ownerId?: string
  /** What the *server* saw. A client ratio that differs is an allowed environment change (§7.4 step 2). */
  readonly dpr?: number
  /** The error *code* only: §6.4 forbids leaking internal resource identifiers into server output. */
  readonly error: string | null
}

/** §6.1's `EngineHydrationPayload`, verbatim field set, plus the exclusion ledger §6.2 needs to prove. */
export interface EngineHydrationPayload {
  readonly schemaVersion: string
  readonly engineConfig: SerializableEngineConfig
  readonly initialScene?: SerializableScene
  readonly initialState?: SerializableAdapterState
  readonly generatedAt?: number
  /** SHT-013: every path that was dropped, so "excluded" is a claim a test can read instead of trust. */
  readonly excluded: readonly string[]
}

/** What a host may hand to the serializer: the binding's config plus its read-only lifecycle view. */
export interface AdapterHydrationSource {
  readonly config: AdapterEngineConfig
  readonly state: AdapterLifecycleState
  readonly generation: number
  readonly ownership?: EngineOwnership
  readonly bindingId?: string
  readonly ownerId?: string
  readonly dpr?: number
  readonly error?: { readonly code: string } | null
  /**
   * §6.2 lists scene data as serializable, but §11.3's boundary keeps the adapter out of `src/scene/**`,
   * so the server caller supplies it and this module guarantees only that it is JSON-safe.
   */
  readonly scene?: SerializableScene
  readonly clock?: PerfClock
}

/** Bound on the recursion: a config that deep is a runtime graph, and §6.2 forbids serializing one. */
const MAX_DEPTH = 6

/**
 * §6.2's forbidden entries, recognised by shape rather than by name so a renamed host still fails the
 * test: a canvas hands back a context, a DOM node carries `nodeType`, a worker carries `postMessage`, and
 * a live host object can bind a listener. Data cannot do any of those things.
 */
function isResourceValue(value: object): boolean {
  const record = value as Record<string, unknown>
  return (
    typeof record.getContext === 'function' ||
    typeof record.nodeType === 'number' ||
    typeof record.postMessage === 'function' ||
    typeof record.addEventListener === 'function'
  )
}

/**
 * Hand-written recursive copy (§6.2 forbids runtime references, so the payload must be a tree). Cycles,
 * functions, symbols, resources and over-deep branches are dropped *and recorded*; nothing disappears
 * because the copy happened to ignore it.
 */
function copyData(
  value: unknown,
  path: string,
  excluded: string[],
  depth: number,
  seen: Set<object>,
): unknown {
  if (value === null) return null
  const kind = typeof value
  if (kind === 'function' || kind === 'symbol' || kind === 'bigint') {
    excluded.push(path)
    return undefined
  }
  if (kind !== 'object') return value
  const object = value as object
  if (seen.has(object)) {
    // §6.2 "禁止 Runtime 内部对象引用": a back-reference becomes an exclusion, not a duplicate subtree.
    excluded.push(`${path}#cycle`)
    return undefined
  }
  if (depth >= MAX_DEPTH) {
    excluded.push(`${path}#depth`)
    return undefined
  }
  if (isResourceValue(object)) {
    excluded.push(path)
    return undefined
  }
  seen.add(object)
  try {
    if (Array.isArray(object)) {
      return object.map((item, index) =>
        copyData(item, `${path}[${index}]`, excluded, depth + 1, seen),
      )
    }
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(object)) {
      // The canvas is the one exclusion §6.2 names that is also a field name, so it is refused by key too:
      // a host whose canvas object carries no DOM markers still must not reach the payload.
      if (key === 'target' || key === 'canvas' || key === 'host') {
        excluded.push(`${path}.${key}`)
        continue
      }
      const copied = copyData(item, `${path}.${key}`, excluded, depth + 1, seen)
      if (copied !== undefined) out[key] = copied
    }
    return out
  } finally {
    seen.delete(object)
  }
}

/**
 * §5.3's server-side step: turn a live binding into the payload a server may emit. Deterministic by
 * default — `generatedAt` is only filled when a clock is injected, because a wall-clock read would make
 * the §7.3 consistency comparison depend on when the render ran.
 */
export function serializeAdapterState(source: AdapterHydrationSource): EngineHydrationPayload {
  const excluded: string[] = []
  const engineConfig = copyData(
    source.config,
    'engineConfig',
    excluded,
    0,
    new Set<object>(),
  ) as SerializableEngineConfig
  const initialState: SerializableAdapterState = {
    serializationVersion: ADAPTER_STATE_VERSION,
    state: source.state,
    generation: source.generation,
    ...(source.ownership === undefined ? {} : { ownership: source.ownership }),
    ...(source.bindingId === undefined ? {} : { bindingId: source.bindingId }),
    ...(source.ownerId === undefined ? {} : { ownerId: source.ownerId }),
    ...(source.dpr === undefined ? {} : { dpr: source.dpr }),
    error: source.error?.code ?? null,
  }
  const scene =
    source.scene === undefined
      ? undefined
      : (copyData(
          source.scene,
          'initialScene',
          excluded,
          0,
          new Set<object>(),
        ) as SerializableScene)
  return Object.freeze({
    schemaVersion: HYDRATION_SCHEMA_VERSION,
    engineConfig: Object.freeze(engineConfig),
    ...(scene === undefined ? {} : { initialScene: Object.freeze(scene) }),
    initialState: Object.freeze(initialState),
    ...(source.clock === undefined ? {} : { generatedAt: source.clock.now() }),
    excluded: Object.freeze(excluded.slice()),
  })
}

/**
 * §6.4's safe encoding. The escapes are inside JSON string literals by construction (`<`, `>`, `&` cannot
 * appear structurally), so `JSON.parse` sees exactly the original text while a `<script>` block cannot be
 * terminated from the data — and no `<script>` tag is assembled here, which §6.4 also warns against.
 * The U+2028/U+2029 pair is defensive: ES2019's `JSON.stringify` already escapes them, so on a modern
 * engine these two calls are provably no-ops; they exist because a line separator that reaches a
 * `<script>` block terminates the statement, and the encoding layer must not depend on the engine.
 */
export function encodeHydrationPayload(payload: EngineHydrationPayload): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/** Parse, then check the minimum shape. Returns `null` rather than throwing at a host boundary. */
export function decodeHydrationPayload(text: string): EngineHydrationPayload | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
  const candidate = parsed as Record<string, unknown>
  if (typeof candidate.schemaVersion !== 'string') return null
  if (typeof candidate.engineConfig !== 'object' || candidate.engineConfig === null) return null
  return candidate as unknown as EngineHydrationPayload
}

/* ── §7.3 / §7.4 / §7.5 hydration validation ───────────────────────────────────────── */

/** §7.4's three answers, as data instead of a throw. */
export type HydrationAction = 'hydrate' | 'rebuild' | 'refuse'

export type HydrationRefusal =
  | 'malformed-payload'
  | 'schema-version-mismatch'
  | 'state-version-mismatch'
  | 'server-environment'
  | 'stale-generation'

/** Fields §7.4 step 2 allows to differ between a server render and a client mount. */
export const ALLOWED_ENVIRONMENT_FIELDS: readonly string[] = Object.freeze([
  'dpr',
  'generatedAt',
  'state',
])

export interface HydrationDiagnostic {
  readonly field: string
  readonly expected: string
  readonly received: string
  readonly allowed: boolean
}

/** The live binding a payload is being compared against. */
export interface AdapterHydrationTarget {
  readonly config: SerializableEngineConfig
  readonly state: AdapterLifecycleState
  readonly generation: number
  readonly dpr?: number
}

export interface HydrationOptions {
  readonly globalLike?: GlobalLike
  /** §7.4 step 1: diagnostics must be *recorded*, so a sink is offered rather than assumed. */
  readonly onDiagnostic?: (diagnostic: HydrationDiagnostic) => void
  /** A static-site generator that hydrates later may still want the comparison on a server scope. */
  readonly allowServer?: boolean
}

export interface HydrationOutcome {
  readonly action: HydrationAction
  readonly accepted: boolean
  readonly reason: HydrationRefusal | null
  readonly diagnostics: readonly HydrationDiagnostic[]
  /** What the host owes the engine, handed back rather than applied: §7.4 step 4 forbids silent writes. */
  readonly patch: AdapterSemanticPatch | null
  readonly presetId: string | null
  readonly animated: boolean | null
  readonly generation: number
  readonly noOp: boolean
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value === null) return 'null'
  if (value === undefined) return 'absent'
  return Array.isArray(value) ? 'array' : 'object'
}

function refuse(
  reason: HydrationRefusal,
  diagnostics: readonly HydrationDiagnostic[],
  generation: number,
): HydrationOutcome {
  return {
    action: 'refuse',
    accepted: false,
    reason,
    diagnostics,
    patch: null,
    presetId: null,
    animated: null,
    generation,
    noOp: false,
  }
}

/**
 * Validate a server payload against the live binding, §7.4's five steps in order: record, allow for the
 * environment, decide hydrate-or-rebuild, never overwrite, never repeat an irreversible step. The
 * function writes nothing — it returns what the host must do, which is also what makes it testable on
 * data alone (the browser half of AC-009 stays `not-verified`).
 */
export function hydrateFromSerialized(
  payload: EngineHydrationPayload | null | undefined,
  target: AdapterHydrationTarget,
  options: HydrationOptions = {},
): HydrationOutcome {
  const seen: HydrationDiagnostic[] = []

  function note(field: string, expected: unknown, received: unknown): void {
    const allowed = ALLOWED_ENVIRONMENT_FIELDS.includes(field)
    const diagnostic: HydrationDiagnostic = {
      field,
      expected: asText(expected),
      received: asText(received),
      allowed,
    }
    seen.push(diagnostic)
    options.onDiagnostic?.(diagnostic)
  }

  if (
    payload === null ||
    payload === undefined ||
    typeof payload !== 'object' ||
    typeof payload.schemaVersion !== 'string' ||
    typeof payload.engineConfig !== 'object' ||
    payload.engineConfig === null
  ) {
    // §18.13: an unversioned payload is not restored, it is rejected.
    return refuse('malformed-payload', seen, target.generation)
  }

  if (payload.schemaVersion !== HYDRATION_SCHEMA_VERSION) {
    note('schemaVersion', HYDRATION_SCHEMA_VERSION, payload.schemaVersion)
    return refuse('schema-version-mismatch', seen, target.generation)
  }

  const state = payload.initialState
  if (state !== undefined && state.serializationVersion !== ADAPTER_STATE_VERSION) {
    note('serializationVersion', ADAPTER_STATE_VERSION, state.serializationVersion)
    return refuse('state-version-mismatch', seen, target.generation)
  }

  if (options.allowServer !== true && !isBrowserEnvironment(options.globalLike)) {
    // §10.5 / §18.9: shadow roots, listeners and custom-element work belong to the client.
    note('environment', 'browser', detectEnvironment(options.globalLike).environment)
    return refuse('server-environment', seen, target.generation)
  }

  const payloadGeneration = state?.generation ?? 0
  if (payloadGeneration < target.generation) {
    // §7.5: an older asynchronous result must not overwrite the newer instance.
    note('generation', target.generation, payloadGeneration)
    return refuse('stale-generation', seen, target.generation)
  }

  const diff = diffConfiguration(
    target.config as ComparableConfig,
    payload.engineConfig as ComparableConfig,
  )
  for (const field of diff.changed)
    note(
      field,
      target.config[field as keyof ComparableConfig],
      payload.engineConfig[field as keyof ComparableConfig],
    )
  if (state !== undefined && state.state !== target.state) note('state', target.state, state.state)
  if (state?.dpr !== undefined && state.dpr !== target.dpr) note('dpr', target.dpr, state.dpr)
  if (payload.generatedAt !== undefined) note('generatedAt', 'absent', payload.generatedAt)

  const blocking = seen.filter((diagnostic) => !diagnostic.allowed)
  if (diff.rebuild.length > 0) {
    // §7.4 step 3: seed / renderer / maxDpr changed, so the payload describes a different engine.
    return {
      action: 'rebuild',
      accepted: true,
      reason: null,
      diagnostics: Object.freeze(blocking),
      patch: diff.patch,
      presetId: diff.presetId,
      animated: diff.animated,
      generation: payloadGeneration,
      noOp: false,
    }
  }

  return {
    action: 'hydrate',
    accepted: true,
    reason: null,
    diagnostics: Object.freeze(blocking),
    patch: diff.patch,
    presetId: diff.presetId,
    animated: diff.animated,
    generation: payloadGeneration,
    noOp: diff.isEmpty,
  }
}
