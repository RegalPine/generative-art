/**
 * M6-13 — the SSR / Hydration minimum surface (GAQ-08-07, M6-AC-009).
 *
 * AC-009 is deliberately split, and this file is the reason it can be:
 *  - **SSR import safety = `verified`.** Vitest runs on `environment: 'node'`, which is a DOM-less scope
 *    with no `document`, no `HTMLElement`, no `customElements` and no `ResizeObserver`. Importing the
 *    public entry point there is the real check, not a stand-in for one.
 *  - **Hydration matrix = `not-verified`.** A genuine server render plus a client `hydrateRoot`, a real
 *    `customElements` upgrade and Shadow DOM scoping need a browser and framework runtimes (§13.1 of the
 *    plan's four rulings: zero new dependencies, no jsdom). What *is* proven here is the decision the
 *    host must act on, over injected data — `hydrateFromSerialized()` writes nothing, so its output is
 *    the whole contract.
 *
 * Everything environment-shaped arrives as a parameter, including the scope the probes read. Timing is a
 * manual clock (D6), and no wall-clock threshold is asserted anywhere.
 */

import { describe, expect, it, vi } from 'vitest'
import {
  ADAPTER_STATE_VERSION,
  ALLOWED_ENVIRONMENT_FIELDS,
  HYDRATION_SCHEMA_VERSION,
  assertImportSafe,
  createDeferredSurface,
  decodeHydrationPayload,
  detectEnvironment,
  encodeHydrationPayload,
  hydrateFromSerialized,
  importLedger,
  isBrowserEnvironment,
  isServerEnvironment,
  serializeAdapterState,
} from './ssr'
import type {
  AdapterHydrationSource,
  AdapterSsrError,
  EngineHydrationPayload,
  EnvironmentDescriptor,
  GlobalLike,
  HydrationDiagnostic,
  SerializableAdapterState,
  SerializableEngineConfig,
} from './ssr'
import type { AdapterEngineConfig } from './contract'
import { createManualClock } from '../performance/perf-clock'

/** A scope that answers like a browser, without one: only presence is ever probed. */
const BROWSER_SCOPE: GlobalLike = {
  document: {},
  window: {},
  HTMLElement: class {},
  customElements: {},
  ResizeObserver: class {},
  OffscreenCanvas: class {},
  Worker: class {},
  ImageBitmap: {},
  navigator: {},
  devicePixelRatio: 2,
}

/** The scope a Node process actually has — read, not invented, so §16.1's claim is evidence-based. */
const LIVE_SCOPE = globalThis as unknown as GlobalLike

function fakeCanvas(): { nodeType: number; getContext(): unknown } {
  return { nodeType: 1, getContext: () => null }
}

/** The config a binding would actually hold, so each test only states the field it changes. */
function baseConfig(): AdapterEngineConfig {
  return {
    target: fakeCanvas() as unknown as AdapterEngineConfig['target'],
    preset: 'flow',
    semantic: { density: 0.6, energy: 0.4 },
    seed: 7,
    renderer: 'canvas2d',
    animated: true,
    maxDpr: 2,
  }
}

function source(
  overrides: Partial<AdapterHydrationSource> = {},
  configPatch: Record<string, unknown> = {},
): AdapterHydrationSource {
  return {
    config: { ...baseConfig(), ...configPatch } as AdapterEngineConfig,
    state: 'ready',
    generation: 3,
    ownership: 'owned',
    bindingId: 'binding-1',
    ownerId: 'owner-1',
    dpr: 2,
    error: null,
    ...overrides,
  }
}

/* ── 1. import safety in a DOM-less process (§16.1 / SHT-001 / SHT-002) ─────────────── */

describe('the module and the public entry import without a DOM', () => {
  it('node reports no browser capability, and the probe needs no global identifier', () => {
    expect(typeof HTMLElement).toBe('undefined')
    expect(isBrowserEnvironment(LIVE_SCOPE)).toBe(false)
    expect(isServerEnvironment(LIVE_SCOPE)).toBe(true)
    const descriptor = detectEnvironment(LIVE_SCOPE)
    expect(descriptor.environment).toBe('server')
    expect(descriptor.hasDOM).toBe(false)
    expect(descriptor.hasResizeObserver).toBe(false)
    expect(descriptor.hasCanvas).toBe(false)
    expect(descriptor.hasWorker).toBe(false)
    expect(descriptor.hasDevicePixelRatio).toBe(false)
  })

  it('importing the public entry point does not throw and touches nothing', async () => {
    const mod = await import('../index')
    expect(typeof mod.createGenerativeArt).toBe('function')
    // §16.1's four negatives, read from the live scope rather than asserted as a wish.
    const after: EnvironmentDescriptor = detectEnvironment(LIVE_SCOPE)
    expect(after.hasDOM).toBe(false)
    expect(isBrowserEnvironment()).toBe(false)
  })

  it('a browser-shaped scope answers the other way, so the probe is not a constant', () => {
    const descriptor = detectEnvironment(BROWSER_SCOPE)
    expect(isBrowserEnvironment(BROWSER_SCOPE)).toBe(true)
    expect(descriptor.environment).toBe('browser')
    expect(descriptor.hasDOM).toBe(true)
    expect(descriptor.hasOffscreenCanvas).toBe(true)
    expect(descriptor.hasImageBitmap).toBe(true)
    expect(descriptor.hasDevicePixelRatio).toBe(true)
    // §2.4 / §18.14: presence is not acquisition — WebGPU stays false without `navigator.gpu`.
    expect(descriptor.hasWebGPU).toBe(false)
    expect(detectEnvironment({ ...BROWSER_SCOPE, navigator: { gpu: {} } }).hasWebGPU).toBe(true)
  })

  it('a worker scope is classified as a worker, and a hint cannot invent capabilities', () => {
    const worker: GlobalLike = { self: {}, importScripts: () => undefined }
    expect(detectEnvironment(worker).environment).toBe('worker')
    expect(isBrowserEnvironment(worker)).toBe(false)
    const hinted = detectEnvironment(LIVE_SCOPE, { environment: 'test' })
    expect(hinted.environment).toBe('test')
    expect(hinted.hasResizeObserver).toBe(false)
  })

  it('assertImportSafe passes on a fresh module and fails once a surface has been built', async () => {
    // The ledger is what keeps this assertion non-vacuous: the same call must answer differently once the
    // module has done browser work, so a passing first call cannot be a hard-coded `0`.
    vi.resetModules()
    const fresh = await import('./ssr')
    expect(() => fresh.assertImportSafe()).not.toThrow()
    expect(fresh.importLedger()).toEqual({ hostReads: 0, surfacesBuilt: 0, listenersBound: 0 })
    fresh.createDeferredSurface({ create: () => ({}), getHost: () => ({ node: 1 }) }).mount()
    let thrown: unknown = null
    try {
      fresh.assertImportSafe()
    } catch (error) {
      thrown = error
    }
    // `vi.resetModules()` gives a *second* instance of the module, so its `AdapterSsrError` class identity
    // differs from the statically imported one. The contract that matters is structural: name, code, details.
    expect(thrown).toBeInstanceOf(fresh.AdapterSsrError)
    expect((thrown as AdapterSsrError).name).toBe('AdapterSsrError')
    expect((thrown as AdapterSsrError).code).toBe('IMPORT_SIDE_EFFECT_DETECTED')
    expect((thrown as AdapterSsrError).spec).toBe('GAQ-08-07 §2.2')
    expect((thrown as AdapterSsrError).details.surfacesBuilt).toBe(1)
  })

  it('an explicit ledger is checked too, so a caller can audit its own scope', () => {
    expect(() =>
      assertImportSafe(LIVE_SCOPE, { hostReads: 0, surfacesBuilt: 0, listenersBound: 1 }),
    ).toThrow()
    expect(() =>
      assertImportSafe(LIVE_SCOPE, { hostReads: 0, surfacesBuilt: 0, listenersBound: 0 }),
    ).not.toThrow()
  })
})

/* ── 2. deferred surface (§5.1 / §5.3 / §18.12) ─────────────────────────────────────── */

describe('createDeferredSurface builds nothing until mount is called', () => {
  it('constructing the handle performs zero host reads', () => {
    let hostReads = 0
    let creations = 0
    const before = importLedger().hostReads
    const surface = createDeferredSurface<{ node: number }>({
      getHost: () => {
        hostReads += 1
        return null
      },
      create: () => {
        creations += 1
        return { node: 1 }
      },
    })
    expect(hostReads).toBe(0)
    expect(creations).toBe(0)
    expect(surface.current()).toBeNull()
    expect(surface.stats()).toMatchObject({
      hostReads: 0,
      surfacesBuilt: 0,
      refused: 0,
      disposed: false,
    })
    // §2.2's ledger agrees with the handle's own counters.
    expect(importLedger().hostReads).toBe(before)
  })

  it('a missing host defers rather than fails, and every attempt is counted', () => {
    const surface = createDeferredSurface<{ node: number }>({
      getHost: () => null,
      create: () => ({ node: 1 }),
    })
    expect(surface.mount()).toBeNull()
    expect(surface.mount()).toBeNull()
    expect(surface.stats()).toMatchObject({ hostReads: 2, surfacesBuilt: 0, refused: 2 })
  })

  it('one host yields one surface; a second mount is a repeat ask, not a second build', () => {
    let creations = 0
    let destroyed = 0
    const surface = createDeferredSurface<{ node: number }>({
      getHost: () => ({ node: 1 }),
      create: () => {
        creations += 1
        return { node: 1 }
      },
      destroy: () => {
        destroyed += 1
      },
    })
    const first = surface.mount()
    const second = surface.mount()
    expect(first).toEqual({ node: 1 })
    expect(second).toBe(first)
    expect(creations).toBe(1)
    expect(surface.current()).toBe(first)
    expect(surface.stats()).toMatchObject({ surfacesBuilt: 1, duplicateMounts: 1 })
    surface.dispose()
    surface.dispose()
    expect(destroyed).toBe(1)
    expect(surface.mount()).toBeNull()
    expect(surface.stats().disposed).toBe(true)
    // After disposal the handle still reports the work it did, which is what §2.3's ledger needs.
    expect(surface.stats().surfacesBuilt).toBe(1)
  })

  it('an unfit host is refused before anything is created (§2.4)', () => {
    let creations = 0
    const surface = createDeferredSurface({
      getHost: () => ({ node: 1 }),
      isAvailable: () => false,
      create: () => {
        creations += 1
        return 'never'
      },
    })
    expect(surface.mount()).toBeNull()
    expect(creations).toBe(0)
    expect(surface.stats()).toMatchObject({ hostReads: 1, surfacesBuilt: 0, refused: 1 })
  })
})

/* ── 3. serialization (§6.1 / §6.2 / §6.3 / SHT-012 / SHT-013) ─────────────────────── */

describe('serializeAdapterState keeps only §6.2-permitted data', () => {
  it('carries the version fields and the public config', () => {
    const payload = serializeAdapterState(source())
    expect(payload.schemaVersion).toBe(HYDRATION_SCHEMA_VERSION)
    expect(payload.initialState?.serializationVersion).toBe(ADAPTER_STATE_VERSION)
    expect(payload.engineConfig.preset).toBe('flow')
    expect(payload.engineConfig.seed).toBe(7)
    expect(payload.engineConfig.maxDpr).toBe(2)
    expect(payload.generatedAt).toBeUndefined()
    expect(payload.excluded).toEqual(['engineConfig.target'])
  })

  it('the canvas, a function and a cycle are excluded, and reported as such', () => {
    type Loose = Record<string, unknown>
    const cyclic: Loose = { depth: 1 }
    cyclic.self = cyclic
    const payload = serializeAdapterState(
      source(
        {},
        {
          renderer: 'webgl',
          hooks: () => undefined,
          listener: { addEventListener: () => undefined },
          nested: cyclic,
        },
      ),
    )
    const config = payload.engineConfig as unknown as Loose
    expect(config.target).toBeUndefined()
    expect(config.hooks).toBeUndefined()
    expect(config.listener).toBeUndefined()
    // The cycle is cut rather than the whole branch dropped: `depth` is data and survives.
    expect(config.nested).toEqual({ depth: 1 })
    expect(payload.excluded).toContain('engineConfig.target')
    expect(payload.excluded).toContain('engineConfig.hooks')
    expect(payload.excluded).toContain('engineConfig.listener')
    expect(payload.excluded).toContain('engineConfig.nested.self#cycle')
    // SHT-013 with teeth: the payload survives a JSON round trip, so nothing unserializable is left in it.
    expect(() => JSON.parse(JSON.stringify(payload))).not.toThrow()
  })

  it('generatedAt comes from the injected clock only, so the payload stays deterministic', () => {
    const manual = createManualClock(1_000)
    const clock = manual.clock
    expect(serializeAdapterState(source({ clock })).generatedAt).toBe(1_000)
    manual.advance(250)
    expect(serializeAdapterState(source({ clock })).generatedAt).toBe(1_250)
    expect(serializeAdapterState(source()).generatedAt).toBeUndefined()
  })

  it('the scene passes through when supplied, and an error becomes a code rather than a message', () => {
    const payload = serializeAdapterState(
      source({ scene: { nodes: 12, preset: 'flow' }, error: { code: 'RESOURCE_SCOPE_NOT_FOUND' } }),
    )
    expect(payload.initialScene).toEqual({ nodes: 12, preset: 'flow' })
    expect(payload.initialState?.error).toBe('RESOURCE_SCOPE_NOT_FOUND')
  })
})

/* ── 4. safe encoding (§6.4 / SHT-014) ─────────────────────────────────────────────── */

describe('encodeHydrationPayload is safe to embed', () => {
  it('a hostile preset id cannot close a script tag', () => {
    const payload = serializeAdapterState(
      source({}, { preset: '</script><img src=x onerror=alert(1)>' }),
    )
    const text = encodeHydrationPayload(payload)
    expect(text).not.toContain('</script>')
    expect(text).not.toContain('<')
    expect(text).not.toContain('>')
    expect(text).not.toContain('&')
    const decoded = decodeHydrationPayload(text)
    expect(decoded?.engineConfig.preset).toBe('</script><img src=x onerror=alert(1)>')
  })

  it('decode accepts a valid document and refuses the two things a host can actually produce', () => {
    const text = encodeHydrationPayload(serializeAdapterState(source()))
    expect(decodeHydrationPayload(text)).not.toBeNull()
    expect(decodeHydrationPayload('not json')).toBeNull()
    expect(decodeHydrationPayload('{"engineConfig":{}}')).toBeNull()
    expect(decodeHydrationPayload('42')).toBeNull()
  })
})

/* ── 5. hydration validation (§7.3 / §7.4 / §7.5) ──────────────────────────────────── */

function target(config: Partial<SerializableEngineConfig> = {}) {
  return {
    config: {
      preset: 'flow',
      semantic: { density: 0.6, energy: 0.4 },
      seed: 7,
      renderer: 'canvas2d',
      animated: true,
      maxDpr: 2,
      ...config,
    } as SerializableEngineConfig,
    state: 'ready' as const,
    generation: 3,
    dpr: 2,
  }
}

const browserOptions = { globalLike: BROWSER_SCOPE }

describe('hydrateFromSerialized decides instead of writing', () => {
  it('a matching payload hydrates as a no-op and keeps the generation', () => {
    const payload = serializeAdapterState(source())
    const outcome = hydrateFromSerialized(payload, target(), browserOptions)
    expect(outcome.action).toBe('hydrate')
    expect(outcome.accepted).toBe(true)
    expect(outcome.noOp).toBe(true)
    expect(outcome.patch).toBeNull()
    expect(outcome.generation).toBe(3)
    // §7.3: only the allowed environment fields differ, so nothing is reported as a mismatch.
    expect(outcome.diagnostics).toHaveLength(0)
  })

  it('a semantic drift comes back as a patch, not as a silent overwrite', () => {
    const payload = serializeAdapterState(source({}, { semantic: { density: 0.9 } }))
    const outcome = hydrateFromSerialized(payload, target(), browserOptions)
    expect(outcome.action).toBe('hydrate')
    expect(outcome.noOp).toBe(false)
    expect(outcome.patch).toEqual({ density: 0.9 })
    expect(outcome.diagnostics.map((d) => d.field)).toEqual(['semantic'])
  })

  it('a rebuild-class difference becomes a rebuild, per §7.4 step 3', () => {
    const payload = serializeAdapterState(source({}, { seed: 11 }))
    const outcome = hydrateFromSerialized(payload, target(), browserOptions)
    expect(outcome.action).toBe('rebuild')
    expect(outcome.accepted).toBe(true)
    expect(outcome.diagnostics.map((d) => d.field)).toEqual(['seed'])
  })

  it('an unreadable payload, a wrong version and a stale generation are all refused', () => {
    expect(hydrateFromSerialized(null, target(), browserOptions).reason).toBe('malformed-payload')
    const stale: EngineHydrationPayload = {
      ...serializeAdapterState(source()),
      schemaVersion: 'gaq.adapter-hydration/0',
    }
    expect(hydrateFromSerialized(stale, target(), browserOptions).reason).toBe(
      'schema-version-mismatch',
    )
    const serialized = serializeAdapterState(source())
    const oldState: EngineHydrationPayload = {
      ...serialized,
      initialState: {
        ...(serialized.initialState as SerializableAdapterState),
        serializationVersion: 'x/2',
      },
    }
    expect(hydrateFromSerialized(oldState, target(), browserOptions).reason).toBe(
      'state-version-mismatch',
    )
    const behind = serializeAdapterState(source({ generation: 1 }))
    expect(hydrateFromSerialized(behind, target(), browserOptions).reason).toBe('stale-generation')
  })

  it('hydration on a server scope is refused, and the refusal is diagnosable', () => {
    const collected: HydrationDiagnostic[] = []
    const outcome = hydrateFromSerialized(serializeAdapterState(source()), target(), {
      globalLike: LIVE_SCOPE,
      onDiagnostic: (diagnostic) => void collected.push(diagnostic),
    })
    expect(outcome.action).toBe('refuse')
    expect(outcome.reason).toBe('server-environment')
    expect(collected.map((d) => d.field)).toEqual(['environment'])
    // A static generator may still want the comparison, which is what `allowServer` is for.
    expect(
      hydrateFromSerialized(serializeAdapterState(source()), target(), {
        globalLike: LIVE_SCOPE,
        allowServer: true,
      }).action,
    ).toBe('hydrate')
  })

  it('environment-only drift is recorded as allowed and never changes the action', () => {
    const collected: HydrationDiagnostic[] = []
    const payload: EngineHydrationPayload = {
      ...serializeAdapterState(source({ dpr: 1, state: 'created' })),
      generatedAt: 4_000,
    }
    const outcome = hydrateFromSerialized(payload, target(), {
      ...browserOptions,
      onDiagnostic: (diagnostic) => void collected.push(diagnostic),
    })
    expect(outcome.action).toBe('hydrate')
    expect(outcome.accepted).toBe(true)
    expect(outcome.diagnostics).toHaveLength(0)
    const fields = collected.map((diagnostic) => diagnostic.field)
    expect(fields).toContain('state')
    expect(fields).toContain('dpr')
    expect(fields).toContain('generatedAt')
    for (const diagnostic of collected) {
      if (
        diagnostic.field === 'state' ||
        diagnostic.field === 'dpr' ||
        diagnostic.field === 'generatedAt'
      ) {
        expect(diagnostic.allowed).toBe(true)
      }
    }
    expect(ALLOWED_ENVIRONMENT_FIELDS).toEqual(['dpr', 'generatedAt', 'state'])
  })

  it('serialize → hydrate round trips every state field the payload may carry', () => {
    const payload = serializeAdapterState(source({ dpr: 3, bindingId: 'b-9', ownerId: 'o-9' }))
    const decoded = decodeHydrationPayload(encodeHydrationPayload(payload))
    expect(decoded).not.toBeNull()
    expect(decoded?.initialState).toEqual(payload.initialState)
    expect(decoded?.engineConfig).toEqual(payload.engineConfig)
    expect(decoded?.excluded).toEqual(payload.excluded)
    const outcome = hydrateFromSerialized(decoded, target(), browserOptions)
    expect(outcome.generation).toBe(payload.initialState?.generation)
    expect(outcome.action).toBe('hydrate')
  })
})
