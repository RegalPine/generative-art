/**
 * M6-05 — Permission model and the guarded context (`writing-block (49).md` §4–§6).
 *
 * The plan's headline case: a plugin that never declared `geometry.register` calls
 * `registerGeometry` on its guarded context and must (a) get a `PERMISSION_DENIED` throw,
 * (b) leave exactly one `permission.denied` diagnostic behind, and (c) leave the host's plugin
 * list and geometry table **untouched**. Nothing here returns a quiet `undefined`.
 *
 * The last block records the honest limit: a guard wrapping a context the plugin already holds
 * is a policy layer, not an execution boundary. Real isolation needs a Worker/Realm domain,
 * which M6 does not ship — so AC-004 is `partial`, and this file proves *why*.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  CONTEXT_PERMISSIONS,
  FORBIDDEN_IMPLICIT_DESCRIPTIONS,
  FORBIDDEN_IMPLICIT_PERMISSIONS,
  GUARDED_MEMBERS,
  HIGH_RISK_PERMISSIONS,
  PERMISSION_IDS,
  PERMISSION_OPERATIONS,
  PERMISSION_RESOURCES,
  assertGrantable,
  createGuardedContext,
  createPermissionGate,
  evaluatePermission,
  isForbiddenImplicitPermission,
  isHighRiskPermission,
  isPermissionId,
  normalizeGrants,
  parsePermissionId,
} from './permissions'
import type { PermissionGrant } from './permissions'
import type { PluginContext } from '../plugin/types'
import { createPluginRegistry, listPlugins } from '../plugin/registry'
import { createExtensionDiagnosticSink } from './diagnostics'
import { createManualClock } from '../performance/perf-clock'
import { extensionErrorReason } from './errors'

const generator = { generate: () => [] } as never
const factory = () => ({})

function grant(permission: string, overrides: Partial<PermissionGrant> = {}): PermissionGrant {
  return {
    grantId: `grant:${permission}`,
    pluginId: 'paintbox',
    instanceId: 'paintbox#1',
    permission,
    decision: 'granted',
    ...overrides,
  }
}

/** A real host context, captured from the plugin registry so pollution is observable. */
function host() {
  const manual = createManualClock(10_000)
  const registry = createPluginRegistry({ clock: manual.clock })
  let captured: PluginContext | null = null
  registry.install({
    meta: { name: 'paintbox', version: '1.0.0' },
    install(context) {
      captured = context
    },
  })
  const context = captured as unknown as PluginContext
  const diagnostics = createExtensionDiagnosticSink({ clock: manual.clock })
  return { manual, registry, context, diagnostics }
}

function denyReasonOf(body: () => void): string | null {
  try {
    body()
  } catch (error) {
    const reason = extensionErrorReason(error)
    if (reason !== 'PERMISSION_DENIED') return reason
    return (error as { details: { denyReason?: string } }).details.denyReason ?? 'denied'
  }
  return null
}

describe('M6-05 permission namespace (§4.2 / §4.3)', () => {
  it('carries the eighteen specified permissions, all in <resource>.<operation> form', () => {
    expect(PERMISSION_IDS).toHaveLength(18)
    expect(new Set(PERMISSION_IDS).size).toBe(18)
    for (const permission of PERMISSION_IDS) {
      const parsed = parsePermissionId(permission)
      expect(parsed, permission).not.toBeNull()
      expect(PERMISSION_RESOURCES, `${permission} resource`).toContain(parsed?.resource)
      expect(PERMISSION_OPERATIONS, `${permission} operation`).toContain(parsed?.operation)
      expect(isPermissionId(permission)).toBe(true)
    }
    expect(isPermissionId('registry.geometry')).toBe(false)
    expect(isPermissionId(undefined)).toBe(false)
  })

  it('lists the nine forbidden implicit permissions with an explanation each (§4.6)', () => {
    expect(FORBIDDEN_IMPLICIT_PERMISSIONS).toHaveLength(9)
    for (const forbidden of FORBIDDEN_IMPLICIT_PERMISSIONS) {
      expect(FORBIDDEN_IMPLICIT_DESCRIPTIONS[forbidden].length).toBeGreaterThan(3)
      expect(isForbiddenImplicitPermission(forbidden)).toBe(true)
      expect(() => assertGrantable(forbidden)).toThrow()
      expect(extensionErrorReason(caught(() => assertGrantable(forbidden)))).toBe(
        'PERMISSION_DENIED',
      )
      // A forbidden name is also, by construction, not a grantable permission id.
      expect(isPermissionId(forbidden)).toBe(false)
    }
    expect(() => assertGrantable('geometry.register')).not.toThrow()
  })

  it('every protected context member maps to a declared permission', () => {
    const members = Object.keys(CONTEXT_PERMISSIONS)
    expect(members).toEqual([
      'registerGeometry',
      'registerPreset',
      'registerField',
      'registerMotion',
      'registerMaterial',
    ])
    for (const permission of Object.values(CONTEXT_PERMISSIONS)) {
      expect(isPermissionId(permission)).toBe(true)
    }
    // `getEngineVersion` is deliberately ungated, so it must not appear in the mapping.
    expect(CONTEXT_PERMISSIONS.getEngineVersion).toBeUndefined()
    expect(GUARDED_MEMBERS).toContain('getEngineVersion')
    expect(HIGH_RISK_PERMISSIONS.every(isHighRiskPermissionCheck)).toBe(true)
  })
})

function isHighRiskPermissionCheck(permission: string): boolean {
  return isHighRiskPermission(permission as never)
}

function caught(body: () => void): unknown {
  try {
    body()
  } catch (error) {
    return error
  }
  return null
}

describe('M6-05 pure evaluation (§4.5, §5.4)', () => {
  it('denies what was never declared and what is unknown', () => {
    expect(evaluatePermission([], 'geometry.register').denyReason).toBe('not-declared')
    expect(evaluatePermission([grant('registry.geometry')], 'geometry.register').denyReason).toBe(
      'not-declared',
    )
    expect(evaluatePermission([grant('geometry.register')], 'made.up').denyReason).toBe(
      'unknown-permission',
    )
    expect(evaluatePermission([grant('runtime.internals')], 'runtime.internals').denyReason).toBe(
      'unknown-permission',
    )
  })

  it('reads `pending` as not authorized (§5.4) and `denied` as terminal (§5.3)', () => {
    expect(
      evaluatePermission(
        [grant('geometry.register', { decision: 'pending' })],
        'geometry.register',
        {
          now: 1,
        },
      ).denyReason,
    ).toBe('decision-pending')
    expect(
      evaluatePermission([grant('geometry.register', { decision: 'denied' })], 'geometry.register')
        .denyReason,
    ).toBe('decision-denied')
    // A denial does not stop a *separate* granted record from being evaluated, but a `pending`
    // one can never become a pass by waiting for another grant.
    expect(
      evaluatePermission(
        [
          grant('geometry.register', { decision: 'pending' }),
          grant('geometry.register', { decision: 'granted', grantId: 'second' }),
        ],
        'geometry.register',
      ).allowed,
    ).toBe(true)
  })

  it('honours expiry against the injected clock, never against the wall clock', () => {
    const grants = [grant('motion.register', { expiresAt: 1_000 })]
    expect(evaluatePermission(grants, 'motion.register', { now: 999 }).allowed).toBe(true)
    expect(evaluatePermission(grants, 'motion.register', { now: 1_000 }).denyReason).toBe('expired')
    expect(evaluatePermission(grants, 'motion.register', { now: 5_000 }).denyReason).toBe('expired')
  })

  it('refuses a grant belonging to a different plugin or instance (§6.1 identity check)', () => {
    const grants = [grant('geometry.register', { pluginId: 'someone-else' })]
    expect(
      evaluatePermission(grants, 'geometry.register', { pluginId: 'paintbox' }).denyReason,
    ).toBe('identity-mismatch')
    expect(
      evaluatePermission(
        [grant('geometry.register', { instanceId: 'paintbox#7' })],
        'geometry.register',
        {
          pluginId: 'paintbox',
          instanceId: 'paintbox#1',
        },
      ).denyReason,
    ).toBe('identity-mismatch')
  })

  it('applies scope and quota to a restricted grant (§4.4, §6.1)', () => {
    const scoped = [
      grant('geometry.register', {
        decision: 'restricted',
        scope: { resourceTypes: ['allowed-shape'], maxEntries: 2 },
      }),
    ]
    expect(
      evaluatePermission(scoped, 'geometry.register', { subjectType: 'allowed-shape' }).allowed,
    ).toBe(true)
    expect(
      evaluatePermission(scoped, 'geometry.register', { subjectType: 'other-shape' }).denyReason,
    ).toBe('scope-resource-type')
    expect(
      evaluatePermission(scoped, 'geometry.register', {
        subjectType: 'allowed-shape',
        entryCount: () => 2,
      }).denyReason,
    ).toBe('quota-entries')

    const budgeted = [
      grant('motion.register', { decision: 'restricted', scope: { maxRequests: 1 } }),
    ]
    expect(
      evaluatePermission(budgeted, 'motion.register', { operationCount: () => 0 }).allowed,
    ).toBe(true)
    expect(
      evaluatePermission(budgeted, 'motion.register', { operationCount: () => 1 }).denyReason,
    ).toBe('quota-operations')
  })

  it('a restricted high-risk permission without any boundary is unclear and must be refused', () => {
    const vague = [grant('scene.write', { decision: 'restricted' })]
    expect(evaluatePermission(vague, 'scene.write').denyReason).toBe('scope-unclear')
    expect(
      evaluatePermission(
        [grant('scene.write', { decision: 'restricted', scope: { sceneIds: ['s-1'] } })],
        'scene.write',
      ).allowed,
    ).toBe(true)
  })

  it('normalizes every accepted input shape, and nothing turns into an empty allow-list silently', () => {
    expect(normalizeGrants(grant('scene.read'))).toHaveLength(1)
    expect(normalizeGrants([grant('scene.read'), grant('storage.read')])).toHaveLength(2)
    expect(
      normalizeGrants({
        pluginId: 'paintbox',
        instanceId: 'paintbox#1',
        generation: 1,
        policyVersion: 'policy/1',
        grants: [grant('scene.read')],
      }),
    ).toHaveLength(1)
    expect(normalizeGrants(() => [grant('scene.read')])).toHaveLength(1)
    expect(normalizeGrants('geometry.register' as never)).toEqual([])
    expect(evaluatePermission('geometry.register' as never, 'geometry.register').allowed).toBe(
      false,
    )
  })
})

describe('M6-06 guarded context over a real plugin registry', () => {
  let harness: ReturnType<typeof host>

  beforeEach(() => {
    harness = host()
  })

  it('AC-004 core case: undeclared registerGeometry is denied, audited, and writes nothing', () => {
    const pluginsBefore = listPlugins().length
    const guarded = createGuardedContext(harness.context, [], {
      // With an empty grant set there is nothing to infer the subject from, so the host states
      // the identity explicitly — the audit record must name the plugin, not "anonymous".
      pluginId: 'paintbox',
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })

    expect(denyReasonOf(() => guarded.registerGeometry('sneaky', generator))).toBe('not-declared')

    const events = harness.diagnostics.byKind('permission.denied')
    expect(events).toHaveLength(1)
    expect(events[0]?.extensionId).toBe('paintbox')
    expect(events[0]?.related).toEqual(['registerGeometry', 'not-declared'])
    expect(events[0]?.blocking).toBe(true)
    expect(harness.diagnostics.count()).toBe(1)
    expect(harness.registry.getGeometryGenerator('sneaky')).toBeUndefined()
    expect(listPlugins()).toHaveLength(pluginsBefore)
    expect(harness.registry.has('sneaky')).toBe(false)
  })

  it('a granted registration passes straight through to the host sink', () => {
    const guarded = createGuardedContext(harness.context, [grant('geometry.register')], {
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })
    guarded.registerGeometry('legal-shape', generator)
    expect(harness.registry.getGeometryGenerator('legal-shape')).toBe(generator)
    expect(harness.diagnostics.count()).toBe(0)
    expect(harness.registry.list()).toHaveLength(1)
  })

  it('each registration keeps its own permission (no family-wide grant implied)', () => {
    const guarded = createGuardedContext(harness.context, [grant('geometry.register')], {
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })
    guarded.registerGeometry('only-geometry', generator)
    expect(denyReasonOf(() => guarded.registerMotion('nope', factory))).toBe('not-declared')
    expect(denyReasonOf(() => guarded.registerMaterial('nope', factory))).toBe('not-declared')
    expect(denyReasonOf(() => guarded.registerField('nope', factory))).toBe('not-declared')
    expect(denyReasonOf(() => guarded.registerPreset({ id: 'nope', version: '1.0.0' }))).toBe(
      'not-declared',
    )
    expect(harness.registry.getMotionFactory('nope')).toBeUndefined()
  })

  it('forwards every family when its permission is granted, and never needs one for the version', () => {
    const guarded = createGuardedContext(
      harness.context,
      [
        grant('geometry.register'),
        grant('layout.register'),
        grant('motion.register'),
        grant('material.register'),
        grant('pattern.register'),
      ],
      { diagnostics: harness.diagnostics, clock: harness.manual.clock },
    )
    expect(guarded.getEngineVersion()).toBe('1.0.0')
    guarded.registerGeometry('g', generator)
    guarded.registerField('f', factory)
    guarded.registerMotion('m', factory)
    guarded.registerMaterial('mat', factory)
    expect(harness.registry.getFieldFactory('f')).toBeDefined()
    expect(harness.registry.getMotionFactory('m')).toBeDefined()
    expect(harness.registry.getMaterialFactory('mat')).toBeDefined()
  })

  it('exposes only the declared surface, so no implicit channel reaches registry internals (§4.6)', () => {
    const guarded = createGuardedContext(harness.context, [grant('geometry.register')], {
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })
    expect((guarded as unknown as Record<string, unknown>).ledgers).toBeUndefined()
    expect((guarded as unknown as Record<string, unknown>).anythingElse).toBeUndefined()
    expect('registerGeometry' in guarded).toBe(true)
    expect('install' in guarded).toBe(false)
    expect(Object.keys(guarded).sort()).toEqual([...GUARDED_MEMBERS].sort())
    expect(() => {
      ;(guarded as unknown as { registerGeometry: unknown }).registerGeometry = null
    }).toThrow()
    expect(() => {
      delete (guarded as unknown as { registerGeometry?: unknown }).registerGeometry
    }).toThrow()
    expect(
      extensionErrorReason(caught(() => guarded.registerPreset({ id: 'x', version: '1.0.0' }))),
    ).toBe('PERMISSION_DENIED')
  })

  it('a denied call inside install() would abort the plugin, so the ledger matters (cross-check)', () => {
    const guarded = createGuardedContext(harness.context, [grant('motion.register')], {
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })
    guarded.registerMotion('partial-ok', factory)
    expect(denyReasonOf(() => guarded.registerGeometry('partial-no', generator))).toBe(
      'not-declared',
    )
    expect(harness.registry.getMotionFactory('partial-ok')).toBeDefined()
    expect(harness.registry.getGeometryGenerator('partial-no')).toBeUndefined()
  })
})

describe('M6-05 permission gate (§5.2 flow, §5.6 revocation)', () => {
  let harness: ReturnType<typeof host>

  beforeEach(() => {
    harness = host()
  })

  function gate(grants: readonly PermissionGrant[]) {
    return createPermissionGate(
      { pluginId: 'paintbox', instanceId: 'paintbox#1', grants },
      { clock: harness.manual.clock, diagnostics: harness.diagnostics },
    )
  }

  it('separates capability availability from lifecycle state (§4.5 items 4 and 5)', () => {
    const opened = gate([
      grant('geometry.register'),
      grant('pattern.register', { decision: 'pending' }),
    ])
    expect(opened.isAvailable('geometry.register')).toBe(true)
    expect(opened.isAvailable('pattern.register')).toBe(false)
    expect(() => opened.assertActivatable(['geometry.register'])).not.toThrow()
    expect(extensionErrorReason(caught(() => opened.assertActivatable(['motion.register'])))).toBe(
      'PERMISSION_DENIED',
    )
    const availability = opened.availability(
      ['geometry.register'],
      ['pattern.register', 'worker.create'],
    )
    expect(availability.activatable).toBe(true)
    expect(availability.unavailable).toEqual(['pattern.register', 'worker.create'])
  })

  it('revoking stops new operations, records the event and updates availability (§5.6)', () => {
    const opened = gate([grant('geometry.register')])
    const guarded = opened.guard(harness.context)
    guarded.registerGeometry('before-revoke', generator)
    expect(opened.revoke('grant:geometry.register')).toBe(true)
    expect(opened.revoke('grant:geometry.register')).toBe(false)

    expect(denyReasonOf(() => guarded.registerGeometry('after-revoke', generator))).toBe(
      'not-declared',
    )
    expect(opened.isAvailable('geometry.register')).toBe(false)
    expect(opened.grants()).toEqual([])
    expect(opened.stats().revoked).toBe(1)
    const revocation = opened.audits().find((audit) => audit.operation === 'permission.revoke')
    expect(revocation?.denyReason).toBe('revoked')
    expect(harness.diagnostics.byKind('permission.denied').length).toBeGreaterThanOrEqual(2)
    expect(harness.registry.getGeometryGenerator('after-revoke')).toBeUndefined()
    expect(harness.registry.getGeometryGenerator('before-revoke')).toBe(generator)
  })

  it('a revoked grant that expired naturally reports `expired`, not a phantom allow', () => {
    const opened = gate([grant('motion.register', { expiresAt: 10_500 })])
    expect(opened.isAvailable('motion.register')).toBe(true)
    harness.manual.advance(1_000)
    expect(opened.isAvailable('motion.register')).toBe(false)
    expect(opened.evaluate('motion.register').denyReason).toBe('expired')
    expect(opened.grants()).toEqual([])
  })

  it('a host denial outranks a plugin grant (§5.3 precedence)', () => {
    const opened = gate([grant('motion.register')])
    expect(opened.isAvailable('motion.register')).toBe(true)
    opened.deny('motion.register', 'user-policy')
    expect(opened.isAvailable('motion.register')).toBe(false)
    expect(opened.evaluate('motion.register').allowed).toBe(false)
    expect(opened.stats().deniedPermissions).toBe(1)
  })

  it('enforces an entry budget across a single wrapper and counts audits', () => {
    const opened = gate([
      grant('geometry.register', { decision: 'restricted', scope: { maxEntries: 2 } }),
    ])
    const guarded = opened.guard(harness.context)
    guarded.registerGeometry('entry-1', generator)
    guarded.registerGeometry('entry-2', generator)
    expect(denyReasonOf(() => guarded.registerGeometry('entry-3', generator))).toBe('quota-entries')
    expect(opened.stats().checks).toBeGreaterThanOrEqual(3)
    expect(opened.audits().filter((audit) => audit.denyReason === null)).toHaveLength(2)
  })

  it('bumping the instance generation stops old grants from authorizing new instances', () => {
    const opened = gate([grant('geometry.register')])
    expect(opened.instanceId).toBe('paintbox#1')
    expect(opened.generation).toBe(1)
    expect(opened.invalidate()).toBe(2)
    // A grant minted for instance #1 cannot authorize instance #2.
    const next = createPermissionGate(
      { pluginId: 'paintbox', instanceId: 'paintbox#2', grants: [grant('geometry.register')] },
      { clock: harness.manual.clock, diagnostics: harness.diagnostics },
    )
    expect(next.evaluate('geometry.register').denyReason).toBe('identity-mismatch')
  })

  it('records every decision through onDecision for host-side logging', () => {
    const seen: string[] = []
    const opened = createPermissionGate(
      { pluginId: 'paintbox', instanceId: 'paintbox#1', grants: [grant('geometry.register')] },
      {
        clock: harness.manual.clock,
        diagnostics: harness.diagnostics,
        onDecision: (audit) => seen.push(`${audit.operation}:${audit.denyReason ?? 'allowed'}`),
      },
    )
    const guarded = opened.guard(harness.context)
    guarded.registerGeometry('logged', generator)
    expect(denyReasonOf(() => guarded.registerMotion('refused', factory))).toBe('not-declared')
    expect(seen).toEqual(['registerGeometry:allowed', 'registerMotion:not-declared'])
  })

  it('BOUNDARY: the guard is a policy layer, not an execution domain', () => {
    const guarded = createGuardedContext(harness.context, [], {
      diagnostics: harness.diagnostics,
      clock: harness.manual.clock,
    })
    expect(denyReasonOf(() => guarded.registerGeometry('via-guard', generator))).toBe(
      'not-declared',
    )
    // A plugin that kept a reference to the *unwrapped* context still reaches the host sink.
    // Proving this is why AC-004 is `partial`: real isolation needs a Worker/Realm execution
    // domain, which this slice does not ship.
    harness.context.registerGeometry('via-leak', generator)
    expect(harness.registry.getGeometryGenerator('via-leak')).toBe(generator)
    expect(harness.registry.getGeometryGenerator('via-guard')).toBeUndefined()
  })
})
