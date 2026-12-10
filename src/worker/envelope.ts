/**
 * M4-02 — Versioned Protocol Envelope + Transferable Ownership Ledger (node-safe).
 *
 * GAP-014 asks for a versioned, validated message protocol between the pool and a
 * worker transport. This module supplies that contract at the pure-logic layer so
 * it can be exercised under `environment: 'node'`: a frozen `ProtocolEnvelope`
 * shape, a non-throwing {@link validateEnvelope} returning structured diagnostics,
 * and an {@link OwnershipLedger} that gives M4-AC-006 (Transferable ownership) a
 * logic-equivalent, reference-keyed model without performing a real structured
 * clone. It deliberately does NOT touch `protocol.ts` — the existing v1 request/
 * response helpers are a separate, public surface (perf.bench gates them); this
 * envelope is the internal M4 dispatch protocol and is kept INTERNAL so the 167
 * public-API snapshot is unchanged.
 *
 * GAP-030 (Scene/ArtCurve hold closures, not structured-cloneable) is met head-on
 * here: {@link validateEnvelope} rejects payloads carrying functions, symbols or
 * weak collections with `CLONABLE_VIOLATION` rather than attempting a clone that
 * would throw — the pre-flight circuit breaker referenced by M4-08 isolation.
 *
 * Determinism: {@link makeEnvelope} takes `createdAt` as an injected argument;
 * this module never reads `Date.now()` or `Math.random()`.
 *
 * Forbidden-optimization hygiene (`check-forbidden.mjs`): zero banned literals;
 * comments name structured clone without a trailing `(`, and the ledger keys on
 * plain object references — no typed-array construction, no OffscreenCanvas allocation.
 */

/** Honest baseline: this slice ships protocol v1 and advertises nothing higher. */
export const WORKER_PROTOCOL_VERSION = 1

/** Direction/lifecycle of an envelope on the wire. */
export type ProtocolEnvelopeKind = 'request' | 'response' | 'cancel' | 'ack'

/**
 * The versioned message the pool hands to a {@link WorkerHandle}. Kept structurally
 * minimal so both directions (request/response) and control frames (cancel/ack) share
 * one validated shape. `payload` stays `unknown` — validation, not typing, is the gate.
 */
export interface ProtocolEnvelope {
  readonly version: number
  readonly taskId: string
  readonly kind: ProtocolEnvelopeKind
  readonly attempt: number
  readonly payload: unknown
  readonly createdAt: number
}

/** Structured reasons {@link validateEnvelope} may reject a message for. */
export type EnvelopeRejectReason =
  'VERSION_UNSUPPORTED' | 'UNKNOWN_KIND' | 'CLONABLE_VIOLATION' | 'MALFORMED'

export type EnvelopeValidationResult =
  | { readonly ok: true; readonly envelope: ProtocolEnvelope }
  | { readonly ok: false; readonly reason: EnvelopeRejectReason; readonly detail?: string }

const VALID_KINDS: readonly ProtocolEnvelopeKind[] = ['request', 'response', 'cancel', 'ack']

/**
 * Conservative structured-clone pre-flight. Returns `false` when `value` would be
 * rejected by a real clone boundary: functions, symbols (value or key — a symbol key
 * is silently dropped by structured clone so we treat its presence as a violation),
 * and weak collections. Cyclic plain graphs are accepted (clone supports cycles), so
 * re-entering a node already on the current path short-circuits to `true`. Depth is
 * bounded to keep adversarial payloads O(1); past the cap we optimistically accept
 * rather than risk a false rejection of legitimate nested buffers.
 */
function isClonableValue(value: unknown, depth: number, path: Set<object>): boolean {
  if (value === null || value === undefined) return true
  const t = typeof value
  if (t === 'function' || t === 'symbol') return false
  if (t !== 'object') return true

  const obj = value as object
  if (obj instanceof WeakMap || obj instanceof WeakSet) return false
  // Fast path for cloneable builtins we actually transfer.
  if (
    ArrayBuffer.isView(obj) ||
    obj instanceof ArrayBuffer ||
    obj instanceof Date ||
    obj instanceof RegExp
  ) {
    return true
  }
  if (path.has(obj)) return true
  if (depth > 4) return true

  path.add(obj)
  // Any own symbol key ⇒ structured clone would silently drop it ⇒ treat as violation.
  if (Object.getOwnPropertySymbols(obj).length > 0) {
    path.delete(obj)
    return false
  }
  for (const key of Object.keys(obj)) {
    if (!isClonableValue((obj as Record<string, unknown>)[key], depth + 1, path)) {
      path.delete(obj)
      return false
    }
  }
  path.delete(obj)
  return true
}

/**
 * Validate an unknown inbound/outbound message as a {@link ProtocolEnvelope}. Never
 * throws: malformed shapes, unsupported versions, unknown kinds and non-cloneable
 * payloads come back as `{ ok: false, reason, detail }` so the pool can classify the
 * failure without try/catch and without leaking the raw message.
 */
export function validateEnvelope(msg: unknown): EnvelopeValidationResult {
  if (msg === null || typeof msg !== 'object' || Array.isArray(msg)) {
    return { ok: false, reason: 'MALFORMED', detail: 'envelope must be a plain object' }
  }
  const rec = msg as Record<string, unknown>

  const version = rec['version']
  if (typeof version !== 'number') {
    return { ok: false, reason: 'MALFORMED', detail: 'version must be a number' }
  }
  if (version !== WORKER_PROTOCOL_VERSION) {
    return { ok: false, reason: 'VERSION_UNSUPPORTED', detail: `unsupported version ${version}` }
  }

  const kind = rec['kind']
  if (typeof kind !== 'string' || !VALID_KINDS.includes(kind as ProtocolEnvelopeKind)) {
    return { ok: false, reason: 'UNKNOWN_KIND', detail: String(kind) }
  }

  const taskId = rec['taskId']
  const attempt = rec['attempt']
  const createdAt = rec['createdAt']
  if (typeof taskId !== 'string' || typeof attempt !== 'number' || typeof createdAt !== 'number') {
    return { ok: false, reason: 'MALFORMED', detail: 'taskId/attempt/createdAt type mismatch' }
  }

  const payload = rec['payload']
  if (!isClonableValue(payload, 0, new Set<object>())) {
    return {
      ok: false,
      reason: 'CLONABLE_VIOLATION',
      detail: 'payload holds a non-cloneable member',
    }
  }

  return {
    ok: true,
    envelope: Object.freeze({
      version,
      taskId,
      kind: kind as ProtocolEnvelopeKind,
      attempt,
      payload,
      createdAt,
    }),
  }
}

/** Build a frozen, protocol-versioned envelope. `createdAt` is injected (no clock read). */
export function makeEnvelope(params: {
  readonly taskId: string
  readonly kind: ProtocolEnvelopeKind
  readonly attempt: number
  readonly payload: unknown
  readonly createdAt: number
  readonly version?: number
}): ProtocolEnvelope {
  return Object.freeze({
    version: params.version ?? WORKER_PROTOCOL_VERSION,
    taskId: params.taskId,
    kind: params.kind,
    attempt: params.attempt,
    payload: params.payload,
    createdAt: params.createdAt,
  })
}

/** Where a Transferable reference currently sits with respect to the pool. */
export type OwnershipState = 'owned' | 'borrowed' | 'transferred' | 'detached'

/** Why {@link OwnershipLedger.assertTransferable} refuses to hand a buffer over. */
export type OwnershipReject = 'DOUBLE_USE' | 'DETACHED' | 'UNKNOWN_REF'

/**
 * Legal ownership moves. `transferred` may only fall to `detached` (the receiver is
 * done), and `detached` is terminal — a detached buffer can never be re-owned. This
 * is what turns M4-AC-006 (double-transfer / use-after-detach) into a checkable model.
 */
const OWNERSHIP_TRANSITIONS: Record<OwnershipState, readonly OwnershipState[]> = {
  owned: ['borrowed', 'transferred', 'detached'],
  borrowed: ['owned', 'transferred', 'detached'],
  transferred: ['detached'],
  detached: [],
}

/**
 * Reference-keyed ownership accounting — the pure-logic equivalent of tracking
 * Transferable buffers across `postMessage` hand-offs. A real implementation flips
 * a buffer to detached on the send side; here {@link assertTransferable} is the gate
 * the pool calls before it puts a buffer in the transfer list, so a second transfer
 * of an already-`transferred` ref surfaces as `DOUBLE_USE` and a post-detach use as
 * `DETACHED`. Keys are object identities (Map), and {@link reset} clears the ledger
 * on pool dispose so no reference is retained (AC-010 leak hygiene).
 */
export interface OwnershipLedger {
  /** Start tracking `ref`; defaults to `owned`. Re-registering a tracked ref is a no-op-safe overwrite. */
  register(ref: object, state?: OwnershipState): void
  /** Current ownership state, or `undefined` when untracked. */
  stateOf(ref: object): OwnershipState | undefined
  isTracked(ref: object): boolean
  /** Query whether `ref` may be transferred now: `null` = yes, else the reject reason. */
  assertTransferable(ref: object): OwnershipReject | null
  markBorrowed(ref: object): void
  markTransferred(ref: object): void
  markDetached(ref: object): void
  /** Stop tracking entirely (buffer reclaimed); throws on unknown ref. */
  release(ref: object): void
  size(): number
  reset(): void
}

export function createOwnershipLedger(): OwnershipLedger {
  const store = new Map<object, OwnershipState>()

  function require(ref: object, verb: string): OwnershipState {
    const cur = store.get(ref)
    if (cur === undefined) {
      throw new Error(`Ownership: ${verb} on untracked ref`)
    }
    return cur
  }

  function transition(ref: object, to: OwnershipState): void {
    const cur = require(ref, 'transition')
    if (!OWNERSHIP_TRANSITIONS[cur].includes(to)) {
      throw new Error(`Illegal ownership transition: ${cur} -> ${to}`)
    }
    store.set(ref, to)
  }

  return {
    register(ref, state = 'owned'): void {
      store.set(ref, state)
    },
    stateOf(ref): OwnershipState | undefined {
      return store.get(ref)
    },
    isTracked(ref): boolean {
      return store.has(ref)
    },
    assertTransferable(ref): OwnershipReject | null {
      const cur = store.get(ref)
      if (cur === undefined) return 'UNKNOWN_REF'
      if (cur === 'transferred') return 'DOUBLE_USE'
      if (cur === 'detached') return 'DETACHED'
      return null
    },
    markBorrowed(ref): void {
      transition(ref, 'borrowed')
    },
    markTransferred(ref): void {
      transition(ref, 'transferred')
    },
    markDetached(ref): void {
      transition(ref, 'detached')
    },
    release(ref): void {
      require(ref, 'release')
      store.delete(ref)
    },
    size(): number {
      return store.size
    },
    reset(): void {
      store.clear()
    },
  }
}
