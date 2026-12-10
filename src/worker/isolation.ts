/**
 * M4-08 — Isolation & Security Boundary (node-safe).
 *
 * Three narrow concerns, all pure logic so they run under `environment: 'node'`:
 *  1. {@link assertTaskIsolated} — the GAP-030 pre-flight circuit breaker: reject a task
 *     whose payload carries a closure, symbol, or weak collection that could not cross a
 *     worker boundary. This mirrors the clone predicate in `envelope.ts` but lives at the
 *     isolation layer so a caller can gate BEFORE the pool even reserves a slot.
 *  2. {@link toSafeWorkerError} — collapse an arbitrary throw / ErrorEvent into a
 *     whitelisted {@link WorkerErrorReason} shape and never leak stack or host detail.
 *  3. {@link reportWorkerEnvironment} — honest capability probe; the only signal is whether
 *     a `Worker` constructor exists (no OffscreenCanvas probing here — that is M4-06).
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`. `WorkerErrorReason` is imported
 * type-only from `pool.ts` (no runtime cycle: pool does not import this module).
 */

import { WORKER_PROTOCOL_VERSION } from './envelope'
import type { WorkerTaskRecord } from './task'
import type { WorkerErrorReason } from './pool'

export type IsolationReason = 'CLONABLE_VIOLATION'

export interface IsolationVerdict {
  readonly ok: boolean
  readonly reason?: IsolationReason
  readonly detail?: string
}

/** Depth-bounded closure/host-object detector (same shape rules as the clone boundary). */
function hasNonClonable(value: unknown, depth: number, path: Set<object>): boolean {
  if (value === null || value === undefined) return false
  const t = typeof value
  if (t === 'function' || t === 'symbol') return true
  if (t !== 'object') return false

  const obj = value as object
  if (obj instanceof WeakMap || obj instanceof WeakSet) return true
  if (
    ArrayBuffer.isView(obj) ||
    obj instanceof ArrayBuffer ||
    obj instanceof Date ||
    obj instanceof RegExp
  ) {
    return false // clone-safe builtins
  }
  if (path.has(obj)) return false // cycle: clone supports it, not a violation
  if (depth > 4) return false

  path.add(obj)
  if (Object.getOwnPropertySymbols(obj).length > 0) {
    path.delete(obj)
    return true // a symbol key would be dropped by clone
  }
  for (const key of Object.keys(obj)) {
    if (hasNonClonable((obj as Record<string, unknown>)[key], depth + 1, path)) {
      path.delete(obj)
      return true
    }
  }
  path.delete(obj)
  return false
}

/**
 * Decide whether `payload` is safe to hand to a worker for `task`. Rejects closures,
 * symbols and weak collections with `CLONABLE_VIOLATION` rather than letting a later
 * clone throw deep inside the transport. `task` supplies the identifying context only.
 */
export function assertTaskIsolated(task: WorkerTaskRecord, payload: unknown): IsolationVerdict {
  if (hasNonClonable(payload, 0, new Set<object>())) {
    return {
      ok: false,
      reason: 'CLONABLE_VIOLATION',
      detail: `task ${task.taskId} carries a non-cloneable member`,
    }
  }
  return { ok: true }
}

export interface SafeWorkerError {
  readonly reason: WorkerErrorReason
  readonly code: string
  readonly message: string
}

/** Lower-cased, host-agnostic fingerprint of an arbitrary thrown value (no stack). */
function fingerprint(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  if (typeof raw === 'string') return raw.toLowerCase()
  if (raw instanceof Error) return `${raw.name} ${raw.message}`.toLowerCase()
  if (typeof raw !== 'object') return String(raw).toLowerCase()
  const rec = raw as Record<string, unknown>
  const name = typeof rec['name'] === 'string' ? rec['name'] : ''
  const message = typeof rec['message'] === 'string' ? rec['message'] : ''
  const type = typeof rec['type'] === 'string' ? rec['type'] : ''
  return `${name} ${message} ${type}`.toLowerCase()
}

/**
 * Normalize any worker failure (ErrorEvent, Error, string, null) into a whitelisted
 * {@link WorkerErrorReason} with a stable code and a generic message. Deliberately does
 * not forward `stack`, `filename`, or the original message text, so a crash inside a
 * worker cannot leak host information across the boundary.
 */
export function toSafeWorkerError(raw: unknown): SafeWorkerError {
  const s = fingerprint(raw)
  if (s.includes('abort') || s.includes('cancel')) {
    return { reason: 'CANCELLED', code: 'worker.cancelled', message: 'Worker task was cancelled' }
  }
  if (s.includes('timeout') || s.includes('deadline') || s.includes('expired')) {
    return {
      reason: 'TIMEOUT',
      code: 'worker.timeout',
      message: 'Worker task exceeded its deadline',
    }
  }
  if (s.includes('overflow')) {
    return { reason: 'POOL_OVERFLOW', code: 'worker.overflow', message: 'Worker pool is saturated' }
  }
  if (s.includes('clonable') || s.includes('dataclone') || s.includes('could not be cloned')) {
    return {
      reason: 'CLONABLE_VIOLATION',
      code: 'worker.unclonable',
      message: 'Payload cannot cross the worker boundary',
    }
  }
  if (s.includes('respawn') || s.includes('budget')) {
    return {
      reason: 'RESPAWN_EXHAUSTED',
      code: 'worker.respawn-exhausted',
      message: 'Worker respawn budget exhausted',
    }
  }
  return {
    reason: 'WORKER_CRASHED',
    code: 'worker.crashed',
    message: 'Worker terminated unexpectedly',
  }
}

export interface WorkerEnvironmentReport {
  readonly kind: 'browser' | 'node' | 'unknown'
  readonly workerAvailable: boolean
  readonly protocolVersion: number
}

/**
 * Honest capability probe. `workerAvailable` is decided solely by `typeof Worker` — we do
 * not probe OffscreenCanvas/GPU here (renderer concerns, deferred to M4-06). `kind`
 * distinguishes node from an unknown host via a globalThis-anchored node marker, so no
 * `@types/node` global is required to compile.
 */
export function reportWorkerEnvironment(): WorkerEnvironmentReport {
  const workerAvailable = typeof Worker !== 'undefined'
  const proc = (globalThis as { process?: { versions?: { node?: string } } }).process
  const isNode = typeof proc !== 'undefined' && typeof proc.versions?.node === 'string'
  const kind: WorkerEnvironmentReport['kind'] = workerAvailable
    ? 'browser'
    : isNode
      ? 'node'
      : 'unknown'
  return { kind, workerAvailable, protocolVersion: WORKER_PROTOCOL_VERSION }
}
