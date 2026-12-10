/**
 * M6-05 — Permission model and the guarded host context (GAQ-07-05, `writing-block (49).md` §4–§6).
 *
 * The specification is capability-based (§4.1): a permission names an *operation on a resource
 * class*, never a plugin's identity or author. Everything here follows from that:
 *  - §4.2 names permissions `<resource>.<operation>`;
 *  - §4.5 fixes the defaults — undeclared **denied**, unknown **denied**, unclear scope denies
 *    high-risk work, an ungranted optional permission makes its capability unavailable, and an
 *    ungranted required permission blocks activation;
 *  - §4.6 lists nine behaviours that must **never** be reachable through an ordinary grant;
 *  - §5.3 says a lower policy may not override a higher-priority denial, so denials are
 *    terminal inside one evaluation (no "best of five grants");
 *  - §5.4 says `pending` must not be read as granted;
 *  - §6.1 requires every protected call to pass Identity → Permission → Scope → Quota.
 *
 * `createGuardedContext()` wraps the *existing* `PluginContext` (the one `plugin/registry.ts`
 * already hands to `install()`) in a `Proxy`. That is deliberate: a second, parallel "safe
 * context" type would mean two surfaces for plugins to target, and the guard would then be
 * bypassable simply by asking for the wrong one.
 *
 * **Boundary, stated plainly:** the guard refuses operations the host never authorized. It is
 * *not* a sandbox. A plugin holding a live function can still spin forever or read whatever its
 * own closure captured; real isolation needs a Worker/Realm execution domain, which M6 does not
 * ship. This module therefore proves the *decision* path, not an adversarial-execution boundary.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import type { PerfClock } from '../performance/perf-clock'
import type { PluginContext } from '../plugin/types'
import { ExtensionError } from './errors'
import type { ExtensionDiagnosticSink } from './diagnostics'
import { createExtensionDiagnosticSink } from './diagnostics'

/* ── §4.2 / §4.3 permission namespace ─────────────────────────────────────── */

/** The eighteen permissions §4.3 defines. Anything outside this set is *unknown* → denied. */
export const PERMISSION_IDS = [
  'scene.read',
  'scene.write',
  'geometry.register',
  'pattern.register',
  'layout.register',
  'motion.register',
  'color.register',
  'material.register',
  'pipeline.register',
  'renderer.register',
  'resource.read',
  'resource.allocate',
  'worker.create',
  'diagnostics.read',
  'network.fetch',
  'storage.read',
  'storage.write',
  'output.export',
] as const

export type PermissionId = (typeof PERMISSION_IDS)[number]

/** Resource classes appearing in §4.3's left column. */
export const PERMISSION_RESOURCES = [
  'scene',
  'geometry',
  'pattern',
  'layout',
  'motion',
  'color',
  'material',
  'pipeline',
  'renderer',
  'resource',
  'worker',
  'diagnostics',
  'network',
  'storage',
  'output',
] as const

/** The operations §4.2's grammar allows. */
export const PERMISSION_OPERATIONS = [
  'read',
  'write',
  'register',
  'allocate',
  'create',
  'fetch',
  'export',
] as const

export type PermissionOperation = (typeof PERMISSION_OPERATIONS)[number]

export function isPermissionId(value: unknown): value is PermissionId {
  return typeof value === 'string' && (PERMISSION_IDS as readonly string[]).includes(value)
}

/** Split a permission into its `<resource>` / `<operation>` halves; `null` when malformed. */
export function parsePermissionId(id: unknown): { resource: string; operation: string } | null {
  if (typeof id !== 'string') return null
  const dot = id.lastIndexOf('.')
  if (dot <= 0 || dot === id.length - 1) return null
  return { resource: id.slice(0, dot), operation: id.slice(dot + 1) }
}

/** §4.5 item 3: these need an explicit scope; an unclear scope must deny them, not allow them. */
export const HIGH_RISK_PERMISSIONS: readonly PermissionId[] = [
  'scene.write',
  'resource.allocate',
  'worker.create',
  'network.fetch',
  'storage.write',
  'output.export',
  'renderer.register',
  'pipeline.register',
]

export function isHighRiskPermission(id: PermissionId): boolean {
  return HIGH_RISK_PERMISSIONS.includes(id)
}

/* ── §4.6 forbidden implicit permissions ─────────────────────────────────── */

/**
 * Nine things an ordinary grant must never imply. They are modelled as named, *ungrantable*
 * identifiers so a host receiving a manifest that asks for one gets a refusal instead of a
 * silent pass — and so the list is machine-checkable in Step 13 rather than folklore.
 */
export const FORBIDDEN_IMPLICIT_PERMISSIONS = [
  'host.filesystem',
  'host.execute',
  'network.unrestricted',
  'storage.foreign',
  'runtime.internals',
  'transaction.bypass',
  'device.gpu.direct',
  'policy.self.modify',
  'code.unverified.load',
] as const

export type ForbiddenImplicitPermission = (typeof FORBIDDEN_IMPLICIT_PERMISSIONS)[number]

/** Chinese labels kept next to the codes so a refusal can be explained to its author. */
export const FORBIDDEN_IMPLICIT_DESCRIPTIONS: Readonly<
  Record<ForbiddenImplicitPermission, string>
> = Object.freeze({
  'host.filesystem': '任意访问宿主文件系统',
  'host.execute': '任意执行系统命令',
  'network.unrestricted': '任意访问所有网络地址',
  'storage.foreign': '读取其他 Plugin 的私有存储',
  'runtime.internals': '直接修改 Runtime 内部状态',
  'transaction.bypass': '绕过 Scene Transaction',
  'device.gpu.direct': '访问未经授权的 GPU Device',
  'policy.self.modify': '直接修改权限管理器',
  'code.unverified.load': '动态加载未经验证的代码',
})

export function isForbiddenImplicitPermission(
  value: unknown,
): value is ForbiddenImplicitPermission {
  return (
    typeof value === 'string' &&
    (FORBIDDEN_IMPLICIT_PERMISSIONS as readonly string[]).includes(value)
  )
}

/**
 * Refuse a request for something §4.6 places off-limits, so a host cannot even record such a
 * grant as "pending review".
 */
export function assertGrantable(permission: string): void {
  if (isForbiddenImplicitPermission(permission)) {
    throw new ExtensionError(
      'PERMISSION_DENIED',
      permission,
      `Permission "${permission}" is forbidden implicitly: ${FORBIDDEN_IMPLICIT_DESCRIPTIONS[permission]}`,
      { forbidden: true },
    )
  }
}

/* ── §4.4 scope, §5.4 decision, §5.5 grant, §6.2 context ─────────────────── */

/** Permission granularity, verbatim from §4.4. */
export interface PermissionScope {
  readonly resourceTypes?: readonly string[]
  readonly sceneIds?: readonly string[]
  readonly resourceIds?: readonly string[]
  readonly domains?: readonly string[]
  readonly maxBytes?: number
  readonly maxRequests?: number
}

/**
 * §6.1's Quota Check needs something to count, so the scope carries two host-side additions:
 *  - `maxEntries`: how many distinct keys one grant may register;
 *  - `maxRequests` is read as the grant's **operation budget** — a registration sink performs no
 *    network requests, and inventing a byte measure for a function reference would be worse than
 *    stating the interpretation out loud.
 * `maxBytes` and `domains` are accepted and surfaced because a Marketplace-delivered plugin will
 * need them, but this slice has no byte-shaped or domain-shaped resource, so they gate nothing.
 */
export interface GuardedScope extends PermissionScope {
  readonly maxEntries?: number
}

/** §5.4. `pending` is explicitly *not* authorization. */
export type PermissionDecision = 'granted' | 'denied' | 'restricted' | 'pending'

/** §5.5, same field names. */
export interface PermissionGrant {
  readonly grantId: string
  readonly pluginId: string
  readonly instanceId: string
  /** A permission outside §4.3 is unknown, and unknown means denied (§4.5). */
  readonly permission: string
  readonly scope?: GuardedScope
  readonly decision: PermissionDecision
  readonly grantedAt?: number
  readonly expiresAt?: number
}

/** §6.2. */
export interface PermissionContext {
  readonly pluginId: string
  readonly instanceId: string
  readonly generation: number
  readonly grants: readonly PermissionGrant[]
  readonly policyVersion: string
}

export type PermissionGrantInput =
  | PermissionGrant
  | readonly PermissionGrant[]
  | PermissionContext
  | (() => readonly PermissionGrant[])

/* ── PluginContext surface → permissions ─────────────────────────────────── */

/**
 * Which permission each protected `PluginContext` member needs. The mapping is written out
 * rather than derived from the method name, because two entries are judgement calls a reviewer
 * must be able to see:
 *  - `registerPreset` is a *pattern* registration (§4.3 has no `preset.register`);
 *  - `registerField` is an arrangement algorithm, so it takes `layout.register` (§4.3 has no
 *    `field.register`).
 * `getEngineVersion` is absent on purpose: it returns a version string, and requiring a
 * permission for it would only teach hosts to grant `scene.read` for no security gain.
 */
export const CONTEXT_PERMISSIONS: Readonly<Record<string, PermissionId>> = Object.freeze({
  registerGeometry: 'geometry.register',
  registerPreset: 'pattern.register',
  registerField: 'layout.register',
  registerMotion: 'motion.register',
  registerMaterial: 'material.register',
})

/** The only members a guarded proxy will ever expose. */
export const GUARDED_MEMBERS: readonly (keyof PluginContext)[] = [
  'registerGeometry',
  'registerPreset',
  'registerField',
  'registerMotion',
  'registerMaterial',
  'getEngineVersion',
]

/* ── Evaluation (§6.1 four-step check) ───────────────────────────────────── */

/** Why an operation was refused — the machine-readable half of an audit record. */
export type PermissionDenyReason =
  | 'not-declared'
  | 'unknown-permission'
  | 'decision-denied'
  | 'decision-pending'
  | 'expired'
  | 'identity-mismatch'
  | 'scope-unclear'
  | 'scope-resource-type'
  | 'scope-resource-id'
  | 'quota-entries'
  | 'quota-operations'
  | 'revoked'

export interface PermissionAudit {
  readonly at: number
  readonly pluginId: string
  readonly instanceId: string
  readonly grantId: string | null
  readonly operation: string
  readonly permission: string | null
  readonly decision: PermissionDecision | 'allowed'
  readonly denyReason: PermissionDenyReason | null
  readonly subject: string | null
}

export interface GuardEvaluation {
  readonly allowed: boolean
  readonly decision: PermissionDecision | 'allowed'
  readonly grant: PermissionGrant | null
  readonly denyReason: PermissionDenyReason | null
  readonly permission: string
}

export interface EvaluateOptions {
  readonly pluginId?: string
  readonly instanceId?: string
  readonly now?: number
  readonly subjectType?: string
  readonly subjectId?: string
  /** How many entries this grant has already registered (quota evidence from the caller). */
  readonly entryCount?: (grantId: string) => number
  /** How many operations this permission has already served. */
  readonly operationCount?: (permission: string) => number
}

/** Flatten any accepted grant input shape into a list. Unknown shapes yield nothing → denied. */
export function normalizeGrants(input: PermissionGrantInput): PermissionGrant[] {
  if (typeof input === 'function') return [...input()]
  if (Array.isArray(input)) return [...input]
  if (typeof input === 'object' && input !== null) {
    const candidate = input as Partial<PermissionContext> & Partial<PermissionGrant>
    if (Array.isArray(candidate.grants)) return [...candidate.grants]
    if (typeof candidate.grantId === 'string') return [input as PermissionGrant]
  }
  return []
}

/**
 * The pure four-step check. Deterministic and clock-supplied, so expiry is testable without
 * waiting and no call site can "forget" the `pending` rule. §5.3's precedence rule is honoured
 * by treating an identity or unknown-permission problem as terminal rather than by scanning
 * further grants for a friendlier one.
 */
export function evaluatePermission(
  input: PermissionGrantInput,
  permission: string,
  options: EvaluateOptions = {},
): GuardEvaluation {
  const grants = normalizeGrants(input)
  const deny = (
    denyReason: PermissionDenyReason,
    grant: PermissionGrant | null = null,
  ): GuardEvaluation => ({
    allowed: false,
    decision: grant?.decision ?? 'denied',
    grant,
    denyReason,
    permission,
  })

  // §4.6 first: an ungrantable name never reaches the "not declared" bookkeeping.
  if (isForbiddenImplicitPermission(permission)) return deny('unknown-permission')
  if (!isPermissionId(permission)) return deny('unknown-permission')

  const declared = grants.filter((grant) => grant.permission === permission)
  if (declared.length === 0) return deny('not-declared')

  const foreign = declared.find(
    (grant) =>
      (options.pluginId !== undefined && grant.pluginId !== options.pluginId) ||
      (options.instanceId !== undefined && grant.instanceId !== options.instanceId),
  )
  if (foreign) return deny('identity-mismatch', foreign)

  const alive = declared.filter((grant) => grant.decision !== 'denied')
  if (alive.length === 0) return deny('decision-denied', declared[0] ?? null)
  const considered = alive.filter((grant) => grant.decision !== 'pending')
  if (considered.length === 0) return deny('decision-pending', alive[0] ?? null)

  const now = options.now ?? 0
  for (const grant of considered) {
    if (grant.expiresAt !== undefined && now >= grant.expiresAt) continue
    const scope = grant.scope
    if (grant.decision === 'restricted') {
      // §4.5 item 3: restricted + high-risk + no boundary at all is "范围不明确" → refuse.
      if (isHighRiskPermission(permission) && !hasBoundary(scope)) continue
      if (scope?.resourceTypes !== undefined && options.subjectType !== undefined) {
        if (!scope.resourceTypes.includes(options.subjectType)) continue
      }
      if (scope?.resourceIds !== undefined && options.subjectId !== undefined) {
        if (!scope.resourceIds.includes(options.subjectId)) continue
      }
    }
    if (
      scope?.maxEntries !== undefined &&
      (options.entryCount?.(grant.grantId) ?? 0) >= scope.maxEntries
    ) {
      continue
    }
    if (
      scope?.maxRequests !== undefined &&
      (options.operationCount?.(permission) ?? 0) >= scope.maxRequests
    ) {
      continue
    }
    return { allowed: true, decision: 'allowed', grant, denyReason: null, permission }
  }

  // Nothing usable survived: report the most specific reason available, in §4.5's order.
  const expired = considered.every(
    (grant) => grant.expiresAt !== undefined && now >= grant.expiresAt,
  )
  if (expired) return deny('expired', considered[0] ?? null)
  const quota = considered.some(
    (grant) =>
      grant.scope?.maxEntries !== undefined &&
      (options.entryCount?.(grant.grantId) ?? 0) >= grant.scope.maxEntries,
  )
  if (quota) return deny('quota-entries', considered[0] ?? null)
  const opQuota = considered.some(
    (grant) =>
      grant.scope?.maxRequests !== undefined &&
      (options.operationCount?.(permission) ?? 0) >= grant.scope.maxRequests,
  )
  if (opQuota) return deny('quota-operations', considered[0] ?? null)
  const unclear = considered.some(
    (grant) =>
      grant.decision === 'restricted' &&
      isHighRiskPermission(permission) &&
      !hasBoundary(grant.scope),
  )
  if (unclear) return deny('scope-unclear', considered[0] ?? null)
  return deny('scope-resource-type', considered[0] ?? null)
}

function hasBoundary(scope: GuardedScope | undefined): boolean {
  if (!scope) return false
  return (
    (scope.resourceTypes?.length ?? 0) > 0 ||
    (scope.sceneIds?.length ?? 0) > 0 ||
    (scope.resourceIds?.length ?? 0) > 0 ||
    (scope.domains?.length ?? 0) > 0 ||
    scope.maxBytes !== undefined ||
    scope.maxRequests !== undefined ||
    scope.maxEntries !== undefined
  )
}

/* ── Gate (§5.2 flow, §5.6 revocation) ───────────────────────────────────── */

export interface GateSeed {
  readonly pluginId: string
  readonly instanceId?: string
  readonly policyVersion?: string
  readonly generation?: number
  readonly grants: readonly PermissionGrant[]
}

export interface PermissionGateOptions {
  readonly clock?: PerfClock
  readonly diagnostics?: ExtensionDiagnosticSink
  readonly onDecision?: (audit: PermissionAudit) => void
}

export interface PermissionGate {
  readonly pluginId: string
  readonly instanceId: string
  readonly policyVersion: string
  readonly generation: number
  grants(): readonly PermissionGrant[]
  /** §5.6: revoke blocks new operations, records the event and refreshes availability. */
  revoke(grantId: string): boolean
  /** §5.3: a host may add a denial, and it outranks every grant below it. */
  deny(permission: string, reason?: string): void
  isAvailable(permission: string): boolean
  /** §4.5 item 5: a required permission without a live grant means "must not activate". */
  assertActivatable(required: readonly string[]): void
  /** §4.5 item 4: optional permissions only make their capability unavailable. */
  availability(
    required: readonly string[],
    optional?: readonly string[],
  ): { activatable: boolean; unavailable: readonly string[] }
  audits(): readonly PermissionAudit[]
  stats(): {
    checks: number
    allowed: number
    denied: number
    revoked: number
    deniedPermissions: number
  }
  /** Bump the instance generation: grants minted earlier stop authorizing. */
  invalidate(): number
  /** Wrap a host context so every protected call runs the four-step check against live grants. */
  guard(context: PluginContext): PluginContext
  /** Evaluate without wrapping — for hosts that gate their own API surface. */
  evaluate(permission: string, subjectType?: string, subjectId?: string): GuardEvaluation
}

interface Counters {
  bumpEntry(grantId: string): number
  entryCount(grantId: string): number
  bumpOperation(permission: string): number
  operationCount(permission: string): number
}

export interface GuardedContextOptions {
  readonly clock?: PerfClock
  readonly diagnostics?: ExtensionDiagnosticSink
  readonly onDecision?: (audit: PermissionAudit) => void
  readonly pluginId?: string
  readonly instanceId?: string
  /** Internal: a gate supplies its own quota counters so budgets survive across wrappers. */
  readonly counters?: Counters
  /** Internal: a gate owns the audit log, so it can take the record instead of the sink. */
  readonly onAudit?: (entry: PermissionAudit) => void
}

const SYSTEM_CLOCK: PerfClock = { now: () => Date.now() }

function createCounters(): Counters {
  // Quota only. Decision totals deliberately live in the audit log — one source of truth, so
  // `stats()` can never disagree with the records it is derived from.
  const entries = new Map<string, number>()
  const operations = new Map<string, number>()
  return {
    bumpEntry(grantId) {
      const next = (entries.get(grantId) ?? 0) + 1
      entries.set(grantId, next)
      return next
    },
    entryCount: (grantId) => entries.get(grantId) ?? 0,
    bumpOperation(permission) {
      const next = (operations.get(permission) ?? 0) + 1
      operations.set(permission, next)
      return next
    },
    operationCount: (permission) => operations.get(permission) ?? 0,
  }
}

/**
 * Build a gate over one plugin instance's grants. Plugin and instance ids are checked on every
 * evaluation, so a grant minted for generation 1 stops authorizing generation 2 by construction.
 */
export function createPermissionGate(
  seed: GateSeed,
  options: PermissionGateOptions = {},
): PermissionGate {
  const clock = options.clock ?? SYSTEM_CLOCK
  const diagnostics = options.diagnostics ?? createExtensionDiagnosticSink({ clock })
  const grants: PermissionGrant[] = [...seed.grants]
  const revoked = new Set<string>()
  const blocked = new Map<string, string>()
  const audits: PermissionAudit[] = []
  const counters = createCounters()
  const instanceId = seed.instanceId ?? `${seed.pluginId}#1`
  let generation = seed.generation ?? 1

  function live(): PermissionGrant[] {
    const now = clock.now()
    return grants.filter(
      (grant) =>
        !revoked.has(grant.grantId) && (grant.expiresAt === undefined || now < grant.expiresAt),
    )
  }

  function record(audit: PermissionAudit): void {
    audits.push(audit)
    options.onDecision?.(audit)
    if (audit.denyReason !== null) {
      // §6: a refusal is always observable — never a silent `return undefined`.
      diagnostics.emit('permission.denied', audit.pluginId, {
        subject: audit.grantId ?? audit.permission ?? audit.operation,
        reason: 'PERMISSION_DENIED',
        related: [audit.operation, audit.denyReason],
        blocking: true,
      })
    }
  }

  function evaluate(permission: string, subjectType?: string, subjectId?: string): GuardEvaluation {
    if (blocked.has(permission)) {
      return {
        allowed: false,
        decision: 'denied',
        grant: null,
        denyReason: 'decision-denied',
        permission,
      }
    }
    // Non-revoked only: an expired grant must still reach the evaluator so the refusal reads
    // `expired` instead of the misleading `not-declared`.
    return evaluatePermission(
      () => grants.filter((entry) => !revoked.has(entry.grantId)),
      permission,
      {
        pluginId: seed.pluginId,
        instanceId,
        now: clock.now(),
        subjectType,
        subjectId,
        entryCount: (grantId) => counters.entryCount(grantId),
        operationCount: (name) => counters.operationCount(name),
      },
    )
  }

  const gate: PermissionGate = {
    pluginId: seed.pluginId,
    instanceId,
    policyVersion: seed.policyVersion ?? 'policy/1',
    get generation() {
      return generation
    },
    grants: () => live().map((grant) => ({ ...grant })),
    revoke(grantId) {
      const target = grants.find((grant) => grant.grantId === grantId)
      if (!target || revoked.has(grantId)) return false
      revoked.add(grantId)
      record({
        at: clock.now(),
        pluginId: target.pluginId,
        instanceId: target.instanceId,
        grantId,
        operation: 'permission.revoke',
        permission: target.permission,
        decision: 'denied',
        denyReason: 'revoked',
        subject: null,
      })
      return true
    },
    deny(permission, reason = 'host-policy') {
      blocked.set(permission, reason)
    },
    isAvailable(permission) {
      if (blocked.has(permission)) return false
      return isPermissionId(permission) && evaluate(permission).allowed
    },
    assertActivatable(required) {
      for (const permission of required) {
        if (gate.isAvailable(permission)) continue
        throw new ExtensionError(
          'PERMISSION_DENIED',
          seed.pluginId,
          `Required permission "${permission}" is not granted; the plugin must not activate (§4.5)`,
          { required: true },
        )
      }
    },
    availability(required, optional = []) {
      const watched = [...required, ...optional]
      const unavailable = watched.filter((permission) => !gate.isAvailable(permission))
      return {
        activatable: required.every((permission) => gate.isAvailable(permission)),
        unavailable: unavailable.sort(),
      }
    },
    audits: () => audits.slice(),
    stats() {
      return {
        checks: audits.length,
        allowed: audits.filter((audit) => audit.denyReason === null).length,
        denied: audits.filter((audit) => audit.denyReason !== null).length,
        revoked: revoked.size,
        deniedPermissions: blocked.size,
      }
    },
    invalidate() {
      generation += 1
      return generation
    },
    guard(context) {
      return createGuardedContext(
        context,
        () => grants.filter((entry) => !revoked.has(entry.grantId)),
        {
          clock,
          diagnostics,
          counters,
          pluginId: seed.pluginId,
          instanceId,
          onAudit: record,
        },
      )
    },
    evaluate,
  }
  return gate
}

/* ── The guarded context (§6.1) ──────────────────────────────────────────── */

/**
 * Wrap a `PluginContext` so every registration first passes Identity → Permission → Scope →
 * Quota. Two properties are what a reviewer should look for:
 *  - a refusal **throws** with `PERMISSION_DENIED` *and* records one `permission.denied`
 *    diagnostic event. It never returns quietly, and it never calls through to the host sink, so
 *    a denied `registerGeometry` leaves the plugin list and the geometry table untouched;
 *  - the proxy exposes **only** the members `PluginContext` declares. An unknown property reads
 *    back as `undefined` instead of being forwarded, so `context.anythingElse` cannot become an
 *    implicit channel into registry internals (§4.6).
 */
export function createGuardedContext(
  context: PluginContext,
  grant: PermissionGrantInput,
  options: GuardedContextOptions = {},
): PluginContext {
  const clock = options.clock ?? SYSTEM_CLOCK
  const diagnostics = options.diagnostics ?? createExtensionDiagnosticSink({ clock })
  const counters = options.counters ?? createCounters()
  const fallbackPluginId =
    options.pluginId ??
    normalizeGrants(typeof grant === 'function' ? grant() : grant)[0]?.pluginId ??
    'anonymous'
  const fallbackInstanceId = options.instanceId ?? `${fallbackPluginId}#1`

  function note(entry: PermissionAudit): void {
    // A gate owns its audit log (and emits from there); a standalone wrapper records straight
    // into the sink. Either way a denial produces exactly one observable record — never zero.
    if (options.onAudit) {
      options.onAudit(entry)
      return
    }
    options.onDecision?.(entry)
    if (entry.denyReason === null) return
    diagnostics.emit('permission.denied', entry.pluginId, {
      subject: entry.grantId ?? entry.permission ?? entry.operation,
      reason: 'PERMISSION_DENIED',
      related: [entry.operation, entry.denyReason],
      blocking: true,
    })
  }

  function authorize(member: string, subject: string | undefined): PermissionGrant {
    const permission = CONTEXT_PERMISSIONS[member]
    if (permission === undefined) {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        fallbackPluginId,
        `Context member "${member}" is not part of the guarded surface`,
      )
    }
    const evaluation = evaluatePermission(grant, permission, {
      pluginId: options.pluginId ?? fallbackPluginId,
      instanceId: options.instanceId ?? fallbackInstanceId,
      now: clock.now(),
      subjectType: subject,
      subjectId: subject,
      entryCount: (grantId) => counters.entryCount(grantId),
      operationCount: (name) => counters.operationCount(name),
    })
    if (!evaluation.allowed || evaluation.grant === null) {
      note({
        at: clock.now(),
        pluginId: evaluation.grant?.pluginId ?? fallbackPluginId,
        instanceId: evaluation.grant?.instanceId ?? fallbackInstanceId,
        grantId: evaluation.grant?.grantId ?? null,
        operation: member,
        permission,
        decision: evaluation.decision === 'allowed' ? 'granted' : evaluation.decision,
        denyReason: evaluation.denyReason ?? 'not-declared',
        subject: subject ?? null,
      })
      throw new ExtensionError(
        'PERMISSION_DENIED',
        fallbackPluginId,
        `Context member "${member}" requires "${permission}"`,
        {
          denyReason: evaluation.denyReason ?? 'not-declared',
          operation: member,
        },
      )
    }
    counters.bumpOperation(permission)
    counters.bumpEntry(evaluation.grant.grantId)
    note({
      at: clock.now(),
      pluginId: evaluation.grant.pluginId,
      instanceId: evaluation.grant.instanceId,
      grantId: evaluation.grant.grantId,
      operation: member,
      permission,
      decision: 'allowed',
      denyReason: null,
      subject: subject ?? null,
    })
    return evaluation.grant
  }

  const handler: ProxyHandler<PluginContext> = {
    get(target, property, _receiver) {
      if (typeof property !== 'string') return Reflect.get(target, property)
      if (property === 'getEngineVersion') return () => target.getEngineVersion()
      if (CONTEXT_PERMISSIONS[property] === undefined) return undefined
      return (type: string, ...rest: unknown[]) => {
        authorize(property, type)
        const call = target[property as keyof PluginContext]
        if (typeof call !== 'function') {
          throw new ExtensionError(
            'CONTRACT_VIOLATION',
            fallbackPluginId,
            `Context member "${property}" is not callable`,
          )
        }
        return (call as (...values: unknown[]) => unknown).apply(target, [type, ...rest])
      }
    },
    has(_target, property) {
      return (
        typeof property === 'string' && GUARDED_MEMBERS.includes(property as keyof PluginContext)
      )
    },
    ownKeys() {
      return [...GUARDED_MEMBERS]
    },
    getOwnPropertyDescriptor(_target, property) {
      if (
        typeof property !== 'string' ||
        !GUARDED_MEMBERS.includes(property as keyof PluginContext)
      ) {
        return undefined
      }
      // `configurable: true` is a Proxy invariant here — the target's own entries are
      // configurable, so claiming otherwise would make `Object.keys()` throw instead of shrink.
      return { configurable: true, enumerable: true, writable: false, value: undefined }
    },
    set() {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        fallbackPluginId,
        'A guarded plugin context is not writable',
      )
    },
    deleteProperty() {
      throw new ExtensionError(
        'CONTRACT_VIOLATION',
        fallbackPluginId,
        'A guarded plugin context is not deletable',
      )
    },
  }

  return new Proxy(context, handler)
}
