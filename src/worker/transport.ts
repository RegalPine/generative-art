/**
 * M4-01/03 — Abstract Transport Seam (pure types, node-safe).
 *
 * The pool consumes a `WorkerTransport` factory instead of a concrete browser
 * `Worker`. In M4 this slice we only ever instantiate an in-process fake
 * (constructed inside `.test.ts` files); the browser-Worker transport is
 * deferred to M4-05 wiring. Keeping the abstraction here lets pool/scheduler
 * logic be exercised deterministically in `environment: 'node'`, and pins
 * "Worker crash does not pollute Runtime" as a structural property: nothing
 * under `src/worker/**` imports runtime or renderer code.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`, so the 167-symbol
 * public API snapshot stays intact. No DOM/Worker/OffscreenCanvas globals
 * are referenced at the value level (only `import type` from `./envelope`).
 */

import type { ProtocolEnvelope } from './envelope'

/** A single live worker endpoint the pool can post to. */
export interface WorkerHandle {
  /** Stable per-spawn id; used by pool to isolate crash-recovery per handle. */
  readonly instanceId: number
  /** True until `terminate()` or an unhandled crash flips it off. */
  readonly alive: boolean
  /** Send a validated envelope; transports must not silently drop it. */
  post(envelope: ProtocolEnvelope): void
  /** Idempotent shutdown; implementations should be safe to call twice. */
  terminate(): void
}

/**
 * Transport factory. The pool asks for a fresh handle via `spawn()` (returning
 * `null` when the environment cannot supply one, e.g. `typeof Worker === 'undefined'`
 * in a future browser-transport), subscribes to per-handle message/error events,
 * and finally disposes. Every method MUST be safe to call in node without DOM.
 */
export interface WorkerTransport {
  spawn(): WorkerHandle | null
  onMessage(handle: WorkerHandle, cb: (envelope: ProtocolEnvelope) => void): void
  onError(handle: WorkerHandle, cb: (raw: unknown) => void): void
  dispose(handle: WorkerHandle): void
}

/** Factory thunk so the pool can be constructed without eagerly opening handles. */
export type WorkerTransportFactory = () => WorkerTransport
