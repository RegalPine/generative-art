/**
 * M6-11 — Host contracts for the framework adapters (GAQ-08-01, `writing-block (56).md` §2–§4,
 * `writing-block (52).md` §6).
 *
 * Why this file exists: the slice may not add `react`, `vue` or `jsdom` as dependencies, and
 * `vitest` runs with `environment: 'node'`, so no DOM global is even *typed* as available at
 * runtime. The consequence is a good one — every host capability the controller needs is declared
 * here as a **duck contract**, which means
 *  - a test can hand the controller a counter-shaped fake and prove the real semantics,
 *  - a React host, a Vue host and a custom element can all be wired by supplying the same shape,
 *  - nothing in `src/adapter/*` dereferences `document`, `window` or `HTMLElement`.
 *
 * §15.1/§15.2 of the lifecycle spec define the error taxonomy and the fifteen `GAQ-ADL-*` codes;
 * both are encoded verbatim below, and every refusal this package raises carries a `code` so
 * callers can branch on data instead of on message text.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts` until the Step-12 export audit.
 */

import type { GenerativeArt, GenerativeArtConfig, SemanticArtConfig } from '../core/types'

/* ── §13 host ducks ───────────────────────────────────────────────────────────────── */

/** A mutable box, structurally identical to React's `RefObject` and Vue's template ref. */
export interface HostRef<T> {
  current: T | null
}

/**
 * The three hook-shaped primitives a binding needs. A real React/Vue host passes its own
 * implementations; a test passes a fake that records calls. `useMemo` is included because a
 * controller must survive re-renders without being rebuilt (§13.1).
 */
export interface HostHooks {
  useRef<T>(initial: T | null): HostRef<T>
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void
  useMemo<T>(factory: () => T, deps?: readonly unknown[]): T
}

/** What a size source reports about the host surface. */
export interface SizeObservation {
  readonly width: number
  readonly height: number
}

/** The observer the controller creates and *owns* — §2.3 puts observers created by the Adapter
 * under Adapter responsibility, so `disconnect()` must be reachable from `destroy()`. */
export interface SizeObserverLike {
  observe(target: unknown): void
  unobserve(target: unknown): void
  disconnect(): void
}

/** Where the device pixel ratio comes from. `subscribe` is optional: not every host can hear it. */
export interface DprSource {
  get(): number
  subscribe?(listener: (dpr: number) => void): () => void
}

/**
 * The canvas the controller paints into — deliberately the *minimum* it reads and writes, so
 * `HTMLCanvasElement` satisfies it without this module naming a DOM type. The optional members
 * are how a size observer can fall back when `ResizeObserver` is missing (M6-12).
 */
export interface CanvasLike {
  width: number
  height: number
  readonly clientWidth?: number
  readonly clientHeight?: number
  getBoundingClientRect?(): SizeObservation
}

/** Timer handle type that works with and without `@types/node` (there is none in this repo). */
export type TimerHandle = ReturnType<typeof setTimeout>

/** Timer capabilities, injected so Step 7's scheduler can be driven by a manual clock. */
export interface TimerHost {
  setTimeout(handler: () => void, delay: number): TimerHandle
  clearTimeout(handle: TimerHandle): void
}

/* ── Engine duck ──────────────────────────────────────────────────────────────────── */

/** The engine the controller drives. It *is* `GenerativeArt` — the adapter adds no dialect. */
export type AdapterEngine = GenerativeArt

/**
 * Engine configuration with the host surface typed as {@link CanvasLike} instead of
 * `HTMLCanvasElement | string`. The production host widens it back at its own boundary; the
 * controller never learns what a DOM node is.
 */
export type AdapterEngineConfig = Omit<GenerativeArtConfig, 'target'> & {
  readonly target: CanvasLike
}

/**
 * Everything the lifecycle controller may ask of a host. `acquire` is called **only** from
 * `mount()` — that single sentence is what makes Deferred Initialization (and therefore SSR)
 * provable rather than intended.
 */
export interface AdapterHost {
  /** Stable identity of the owner: component instance, element, provider. §4.6 needs it. */
  readonly ownerId: string
  /** Resolve the surface to paint into; `null` means "the host is not attached yet". */
  acquire(): CanvasLike | null
  /** Create the engine. The production wiring puts `createGenerativeArt` here. */
  createEngine(config: AdapterEngineConfig): AdapterEngine
  /** Optional size observation. If absent, the controller cannot observe and says so in `stats`. */
  createSizeObserver?(target: CanvasLike, notify: (size: SizeObservation) => void): SizeObserverLike
  /** Optional DPR source. */
  readonly dpr?: DprSource
  /** Optional timer host, used for coalescing work (Step 7) rather than for sleeping. */
  readonly timers?: TimerHost
}

/* ── §15.1 / §15.2 errors ─────────────────────────────────────────────────────────── */

/** §15.1 — the ten error categories, verbatim. */
export const ADAPTER_ERROR_CATEGORIES = [
  'OWNERSHIP',
  'LIFECYCLE',
  'BINDING',
  'RESOURCE',
  'SUBSCRIPTION',
  'ASYNC_OPERATION',
  'GENERATION',
  'CLEANUP',
  'CONCURRENCY',
  'TIMEOUT',
] as const

export type AdapterErrorCategory = (typeof ADAPTER_ERROR_CATEGORIES)[number]

/** §15.2 — the fifteen codes, verbatim, mapped to their `GAQ-ADL-*` identifiers. */
export const ADAPTER_ERROR_CODES = {
  OWNERSHIP_CONFLICT: 'GAQ-ADL-001',
  INVALID_OWNERSHIP_TRANSFER: 'GAQ-ADL-002',
  MULTIPLE_DISPOSAL_OWNERS: 'GAQ-ADL-003',
  INVALID_LIFECYCLE_TRANSITION: 'GAQ-ADL-004',
  BINDING_CONFLICT: 'GAQ-ADL-005',
  RESOURCE_SCOPE_NOT_FOUND: 'GAQ-ADL-006',
  RESOURCE_RELEASE_FAILED: 'GAQ-ADL-007',
  CLEANUP_PARTIAL_FAILURE: 'GAQ-ADL-008',
  CLEANUP_TIMEOUT: 'GAQ-ADL-009',
  STALE_GENERATION: 'GAQ-ADL-010',
  ASYNC_OPERATION_NOT_CANCELABLE: 'GAQ-ADL-011',
  LEASE_RELEASE_FAILED: 'GAQ-ADL-012',
  DISPOSE_ALREADY_RUNNING: 'GAQ-ADL-013',
  CONCURRENT_LIFECYCLE_OPERATION: 'GAQ-ADL-014',
  ENGINE_DISPOSAL_FORBIDDEN: 'GAQ-ADL-015',
} as const satisfies Record<string, string>

export type AdapterErrorCode = keyof typeof ADAPTER_ERROR_CODES

/** The §15.1 category each code belongs to — a code never has to guess its own family. */
const CODE_CATEGORY: Readonly<Record<AdapterErrorCode, AdapterErrorCategory>> = {
  OWNERSHIP_CONFLICT: 'OWNERSHIP',
  INVALID_OWNERSHIP_TRANSFER: 'OWNERSHIP',
  MULTIPLE_DISPOSAL_OWNERS: 'OWNERSHIP',
  INVALID_LIFECYCLE_TRANSITION: 'LIFECYCLE',
  BINDING_CONFLICT: 'BINDING',
  RESOURCE_SCOPE_NOT_FOUND: 'RESOURCE',
  RESOURCE_RELEASE_FAILED: 'RESOURCE',
  CLEANUP_PARTIAL_FAILURE: 'CLEANUP',
  CLEANUP_TIMEOUT: 'TIMEOUT',
  STALE_GENERATION: 'GENERATION',
  ASYNC_OPERATION_NOT_CANCELABLE: 'ASYNC_OPERATION',
  LEASE_RELEASE_FAILED: 'RESOURCE',
  DISPOSE_ALREADY_RUNNING: 'CONCURRENCY',
  CONCURRENT_LIFECYCLE_OPERATION: 'CONCURRENCY',
  ENGINE_DISPOSAL_FORBIDDEN: 'OWNERSHIP',
}

/** Every `code` is the branchable identity; `spec` is the `GAQ-ADL-*` id for traceability. */
export class AdapterError extends Error {
  readonly code: AdapterErrorCode
  readonly category: AdapterErrorCategory
  readonly spec: string
  readonly details: Readonly<Record<string, string | number | boolean>>

  constructor(
    code: AdapterErrorCode,
    message: string,
    details: Record<string, string | number | boolean> = {},
  ) {
    super(message)
    this.name = 'AdapterError'
    this.code = code
    this.category = CODE_CATEGORY[code]
    this.spec = ADAPTER_ERROR_CODES[code]
    this.details = Object.freeze({ ...details })
  }
}

/** Read an adapter error's `code` out of an unknown thrown value. */
export function adapterErrorCode(error: unknown): AdapterErrorCode | null {
  return error instanceof AdapterError ? error.code : null
}

/** Convenience for the semantic patch shape the host forwards to `engine.update`. */
export type AdapterSemanticPatch = Partial<SemanticArtConfig>
