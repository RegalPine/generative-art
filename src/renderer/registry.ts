/**
 * M3-01 — Renderer Registry & Factory.
 *
 * Backend selection used to be hardcoded: `runtime.ts` unconditionally did
 * `new Canvas2DRenderer()` and discarded `config.renderer` entirely (GAP-005).
 * This registry is the single, backend-neutral place that maps a config request
 * (`'auto' | 'canvas2d' | 'webgl' | 'webgpu'`) to a concrete `Renderer` factory,
 * so the runtime can honour configuration without importing a specific backend.
 *
 * Mirror of `src/preset/registry.ts` (singleton Map + thin top-level functions +
 * auto-register built-ins). Kept INTERNAL on purpose: none of these symbols are
 * re-exported from `src/index.ts`, so the public API snapshot surface is untouched.
 *
 * THIS SLICE (M3): only Canvas2D is conformance-verified with runtime evidence.
 * WebGL/WebGPU are registered (so the selector/registry wiring is exercised) but
 * flagged `conformsThisSlice: false` — `resolveRendererType` therefore keeps every
 * request, including `'auto'`, pinned to Canvas2D. This is deliberate: naively
 * wiring `'auto'` through `selector.detectBestRenderer()` would resolve to WebGL on
 * a browser that has it (see `capabilities.ts:93-97`), which would silently change
 * the default flow output and break the M1-equivalence guardrail. Full multi-backend
 * wiring is deferred to M3-03 / M3-04.
 */

import type { Renderer, RendererCapabilities } from './types'
import { Canvas2DRenderer } from './canvas2d'
import { WebGLRenderer } from './webgl'
import { WebGPURenderer } from './webgpu'

/** Concrete backend ids the registry can build (mirrors `RendererAdapter`'s backend set minus 'custom'). */
export type RendererBackendId = 'canvas2d' | 'webgl' | 'webgpu'

/** The value a user may request via `config.renderer` (after normalisation). */
export type RendererRequest = 'auto' | RendererBackendId

/** A registered backend: its declared capabilities, whether it conforms this slice, and its factory. */
export interface RendererDefinition {
  readonly id: RendererBackendId
  /** Reported capabilities, never assumed from the backend name. */
  readonly capabilities: RendererCapabilities
  /** Whether this backend has runtime/conformance evidence for the current milestone. */
  readonly conformsThisSlice: boolean
  /** Build a fresh, uninitialized renderer instance (no DOM/GPU touched until `initialize()`). */
  create(): Renderer
}

/** Renderer registry — singleton store for all available backends. */
class RendererRegistryImpl {
  private defs = new Map<RendererBackendId, RendererDefinition>()

  /** Register a backend definition; rejects duplicate ids so a backend cannot be silently shadowed. */
  register(def: RendererDefinition): void {
    if (this.defs.has(def.id)) {
      throw new Error(`Renderer "${def.id}" is already registered`)
    }
    this.defs.set(def.id, def)
  }

  /** Get a backend definition by id. */
  get(id: RendererBackendId): RendererDefinition | undefined {
    return this.defs.get(id)
  }

  /** Check whether a backend id is registered. */
  has(id: RendererBackendId): boolean {
    return this.defs.has(id)
  }

  /** List all registered backend definitions (registration order). */
  list(): RendererDefinition[] {
    return Array.from(this.defs.values())
  }
}

/** Global renderer registry singleton. */
export const rendererRegistry = new RendererRegistryImpl()

/** Register a renderer backend definition. */
export function registerRenderer(def: RendererDefinition): void {
  rendererRegistry.register(def)
}

/** Get a backend definition by id. */
export function getRendererDefinition(id: RendererBackendId): RendererDefinition | undefined {
  return rendererRegistry.get(id)
}

/** List all registered backend definitions. */
export function listRendererDefinitions(): RendererDefinition[] {
  return rendererRegistry.list()
}

// Auto-register built-in backends. Constructors are side-effect free (they only set
// fields), so reading `.capabilities` off a throwaway instance is safe in node and does
// not acquire a canvas/WebGL/GPU context. `create()` builds a fresh instance lazily.
registerRenderer({
  id: 'canvas2d',
  capabilities: new Canvas2DRenderer().capabilities,
  conformsThisSlice: true,
  create: () => new Canvas2DRenderer(),
})
registerRenderer({
  id: 'webgl',
  capabilities: new WebGLRenderer().capabilities,
  conformsThisSlice: false,
  create: () => new WebGLRenderer(),
})
registerRenderer({
  id: 'webgpu',
  capabilities: new WebGPURenderer().capabilities,
  conformsThisSlice: false,
  create: () => new WebGPURenderer(),
})

/**
 * Resolve which backend a config request maps to FOR THIS SLICE.
 *
 * Only a requested backend that is both registered and `conformsThisSlice` wins;
 * everything else (including `'auto'`) resolves to `'canvas2d'`, the one backend with
 * verified execution this milestone. `'webgl'`/`'webgpu'` therefore currently downgrade
 * to Canvas2D here; the honest capability report (M3-06) and the deferred multi-backend
 * wiring (M3-03/04) account for that. This is what lets `runtime.ts` drop its hardcoded
 * `new Canvas2DRenderer()` (GAP-005) without changing the default output.
 */
export function resolveRendererType(requested: RendererRequest): RendererBackendId {
  if (requested !== 'auto') {
    const def = rendererRegistry.get(requested)
    if (def && def.conformsThisSlice) return def.id
  }
  return 'canvas2d'
}

/**
 * Build a renderer by resolved backend id. Falls back to Canvas2D if the id is unknown
 * (defensive: `resolveRendererType` always returns a registered id this slice).
 */
export function createRendererById(id: RendererBackendId): Renderer {
  const def = rendererRegistry.get(id) ?? rendererRegistry.get('canvas2d')
  if (!def) {
    // Unreachable in practice (Canvas2D auto-registers), but keep the failure explicit.
    throw new Error('Renderer registry is missing the Canvas2D fallback entry')
  }
  return def.create()
}
