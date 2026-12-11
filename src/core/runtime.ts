/**
 * Core runtime — Mathematical curve backgrounds.
 *
 * Parametric curves, special functions, and fractal curves
 * for generative art backgrounds.
 */

import { normalizeConfig } from './config'
import { createLifecycleStateMachine, LifecycleState } from './lifecycle'
import { createSeed } from './seed'
import { createScheduler } from './scheduler'
import { normalizeSemantic } from '../domain/semantic'
import type { SemanticParameters } from '../domain/semantic'
import { DEFAULT_APPEARANCE, normalizeAppearance, sameAppearance } from '../domain/appearance'
import type { AppearanceParameters } from '../domain/appearance'
import { createPipelineError } from '../domain/errors'
import { buildSceneModelViaPipeline } from '../scene/semantic-scene'
import { applyAppearanceToScene } from '../scene/appearance-override'
import type { SceneModel } from '../scene/scene-model'
import { createSnapshot } from '../scene/scene-snapshot'
import { toRenderScene } from '../scene/render-bridge'
import { analyzeScene, compileRenderGraph, validateRenderGraph } from '../render-graph'
import { buildExecutionPlan, type RenderExecutionPlan } from '../render-graph/execution-plan'
import type {
  AppearanceConfig,
  GenerativeArt,
  GenerativeArtConfig,
  SemanticArtConfig,
  Viewport,
} from './types'
import type { Renderer, RenderScene, RenderLayer } from '../renderer/types'
import { createRendererById } from '../renderer/registry'
import { resolveSelection } from '../renderer/selection'
import { Canvas2DPlanAdapter } from '../renderer/plan-adapter'
import { getPreset } from '../preset/registry'
import { resolveAppearance } from '../preset/material-appearance'
import type { Point } from '../geometry/types'
import { createSmoothCurve, type ArtCurve } from '../geometry/math-curves'
import {
  buildLissajousScene,
  buildRoseScene,
  buildLogSpiralScene,
  buildArchimedeanSpiralScene,
  buildCycloidScene,
  buildCardioidScene,
  buildAstroidScene,
  buildAMWaveScene,
  buildFMWaveScene,
  buildMoireScene,
  buildFourierScene,
  buildGaussianScene,
  buildSincScene,
  buildCatenaryScene,
  buildKochScene,
  buildDragonScene,
  buildHilbertScene,
  buildLevyCScene,
  buildSierpinskiTriangleScene,
  buildFractalTreeScene,
  buildPeanoScene,
  buildMobiusStripScene,
  buildTorusScene,
  buildTrefoilKnotScene,
  buildFigure8KnotScene,
  buildBorromeanRingsScene,
  buildSuperellipseScene,
  buildLemniscateScene,
  buildFoliumScene,
  buildWitchOfAgnesiScene,
  buildFermatSpiralScene,
  buildHyperbolicSpiralScene,
  buildEpicycloidScene,
  buildHypocycloidScene,
  buildInvoluteScene,
  buildConchoidScene,
  buildCissoidScene,
  buildTrisectrixScene,
  buildCassiniScene,
  buildButterflyScene,
  buildTorusKnotScene,
  buildParabolicSpiralScene,
  buildCartesianScene,
  buildSpringScene,
  buildDecayLissajousScene,
  buildRhodonea3DScene,
  buildHarmonographScene,
  buildSpirographScene,
  buildHeartScene,
  buildTheodorusScene,
  buildEpitrochoidScene,
  buildHypotrochoidScene,
} from '../scene/math-scene-builders'

const TAU = Math.PI * 2

/** Field-by-field equality for change detection in `update()` (GAP-002). */
const SEMANTIC_KEYS = [
  'density',
  'complexity',
  'energy',
  'softness',
  'depth',
  'rhythm',
  'turbulence',
  'focus',
] as const satisfies readonly (keyof SemanticParameters)[]

function sameSemantic(a: SemanticParameters, b: SemanticParameters): boolean {
  for (const key of SEMANTIC_KEYS) {
    if (a[key] !== b[key]) return false
  }
  return true
}

/* ─── Instance Creation ─── */

export function createGenerativeArt(config: GenerativeArtConfig): GenerativeArt {
  const normalized = normalizeConfig(config)
  const lifecycle = createLifecycleStateMachine()
  const _seed = createSeed(normalized.seed)
  const scheduler = createScheduler()

  let committedSemantic: SemanticParameters = normalizeSemantic(normalized.semantic)
  let committedAppearance: AppearanceParameters = normalizeAppearance(normalized.appearance)
  let currentPreset: GenerativeArtConfig['preset'] = normalized.preset
  let viewport: Viewport = { width: 0, height: 0, dpr: 1, aspectRatio: 1 }
  let renderer: Renderer | null = null
  let canvas: HTMLCanvasElement | null = null
  let currentScene: RenderScene = { layers: [], width: 0, height: 0, time: 0 }
  // The snapshot-bound execution plan produced by the render-graph compile (M2-08). From
  // M3-02 it is fed to the Canvas2D plan adapter so the compiled order is authoritative.
  let currentPlan: RenderExecutionPlan | null = null
  let planAdapter: Canvas2DPlanAdapter | null = null
  let animationTime = 0

  /**
   * Compile a flow {@link SceneModel} through the render graph and bridge the ordered,
   * validated result into a renderer `RenderScene`. An invalid graph never reaches the
   * bridge with a bad order — it degrades to the model's own order (still command-typed).
   */
  function bridgeFlowScene(model: SceneModel, vp: { width: number; height: number }): RenderScene {
    const snapshot = createSnapshot(model)
    const graph = compileRenderGraph(analyzeScene(snapshot))
    const validation = validateRenderGraph(graph)
    if (!validation.valid) {
      currentPlan = null
      return toRenderScene(model, { width: vp.width, height: vp.height, time: animationTime })
    }
    currentPlan = buildExecutionPlan(graph, 'canvas2d')
    return toRenderScene(model, {
      width: vp.width,
      height: vp.height,
      time: animationTime,
      orderedNodeIds: graph.commands.map((c) => c.transformRef),
    })
  }

  /**
   * Rebuild the current scene. Whitelisted presets (flow) route through the typed Scene
   * Model → Snapshot → Render Graph compile → Execution Plan → bridge (GAP-003/004).
   * Everything else falls back byte-for-byte to the legacy builder. The commit is atomic
   * (a fresh frozen scene object), never an in-place mutation.
   *
   * The appearance is resolved **once** here — user `appearance` > `preset.material` >
   * the layers' own constants (`preset/material-appearance.ts`) — and the same resolved
   * value feeds both paths, so a preset declaration cannot mean one thing on the
   * pipeline and another on the legacy builders.
   */
  function rebuild(): void {
    const presetId = typeof currentPreset === 'string' ? currentPreset : currentPreset?.id
    if (!presetId) return
    const vp = { width: viewport.width, height: viewport.height }
    const appearance = resolveAppearance(getPreset(presetId)?.material, committedAppearance)
    const model = buildSceneModelViaPipeline(
      presetId,
      committedSemantic,
      vp,
      _seed.value,
      appearance,
    )
    if (model) {
      currentScene = Object.freeze(bridgeFlowScene(model, vp))
      // Feed the compiled plan to the adapter so the Execution Plan becomes the paint-order
      // authority (GAP-004/031). The frame loop keeps rendering `currentScene` directly.
      if (planAdapter && currentPlan) planAdapter.bind(currentPlan, currentScene)
      return
    }
    const scene = buildScene({ preset: currentPreset }, viewport, _seed.value)
    // Legacy builder already emits the renderer's RenderScene shape (command authority
    // lives in renderer/types after GAP-003), so no cast is needed on the commit.
    // Appearance is applied here because these builders paint their own constants
    // (TD-019); the pipeline path already folded the same overrides into its stages.
    currentPlan = null
    currentScene = Object.freeze({
      ...applyAppearanceToScene(scene, appearance),
      time: animationTime,
    })
  }

  function resolveCanvas(target: HTMLCanvasElement | string): HTMLCanvasElement {
    if (typeof target === 'string') {
      const el = document.querySelector(target)
      if (!el || !(el instanceof HTMLCanvasElement)) {
        throw new Error(`Canvas element not found: ${target}`)
      }
      return el
    }
    return target
  }

  function updateViewport(): void {
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const maxDpr = normalized.maxDpr ?? 2
    const effectiveDpr = Math.min(window.devicePixelRatio, maxDpr)
    viewport = {
      width: rect.width,
      height: rect.height,
      dpr: effectiveDpr,
      aspectRatio: rect.width / rect.height,
    }
    canvas.width = rect.width * effectiveDpr
    canvas.height = rect.height * effectiveDpr
  }

  function frame(time: number, delta: number): void {
    animationTime = time
    currentScene = { ...currentScene, time: animationTime }
    if (renderer && canvas) {
      renderer.render(currentScene, {
        time: animationTime,
        delta,
        viewport,
        dpr: viewport.dpr,
        quality: { tier: 0 as const, dpr: viewport.dpr, maxGeometryCount: 1000 },
      })
    }
  }

  const instance: GenerativeArt = {
    start(): void {
      if (!lifecycle.transition(LifecycleState.INITIALIZED)) {
        if (!lifecycle.is(LifecycleState.INITIALIZED)) return
      }
      canvas = resolveCanvas(normalized.target)
      updateViewport()
      // GAP-005: honour config.renderer through the registry + selection policy instead of
      // hardcoding Canvas2D. This slice pins every request (incl. 'auto') to the one
      // conformance-verified backend (Canvas2D), so the default output is byte-for-byte M1.
      const selection = resolveSelection(normalized.renderer ?? 'auto', 'preferred')
      renderer = createRendererById(selection.rendererId)
      renderer.initialize({
        canvas,
        width: viewport.width,
        height: viewport.height,
        dpr: viewport.dpr,
        capabilities: renderer.capabilities,
      })
      // M3-02: the plan adapter wraps the same renderer instance, so the frozen `RendererAdapter`
      // contract is satisfied without altering the (benchmark-captured) prototype render path.
      planAdapter = new Canvas2DPlanAdapter(renderer)
      rebuild()
      lifecycle.transition(LifecycleState.RUNNING)
      if (normalized.animated !== false) scheduler.start(frame)
    },
    pause(): void {
      if (lifecycle.transition(LifecycleState.PAUSED)) scheduler.pause()
    },
    resume(): void {
      if (lifecycle.transition(LifecycleState.RUNNING)) scheduler.resume()
    },
    stop(): void {
      lifecycle.transition(LifecycleState.STOPPED)
      scheduler.stop()
      animationTime = 0
    },
    resize(width: number, height: number): void {
      if (!lifecycle.is(LifecycleState.RUNNING) && !lifecycle.is(LifecycleState.PAUSED)) return
      if (canvas) {
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
      }
      updateViewport()
      if (renderer)
        renderer.resize({ width: viewport.width, height: viewport.height, dpr: viewport.dpr })
      currentScene = { ...currentScene, width: viewport.width, height: viewport.height }
    },
    update(config: SemanticArtConfig & { appearance?: AppearanceConfig }): void {
      const { appearance, ...semantic } = config
      const nextSemantic = normalizeSemantic({ ...committedSemantic, ...semantic })
      // Absent `appearance` means "leave the appearance alone"; an explicit
      // `undefined` inside it clears that single override (spread → dropped by
      // `normalizeAppearance`), which is how a field goes back to the layer default.
      const nextAppearance =
        appearance === undefined
          ? committedAppearance
          : normalizeAppearance({ ...committedAppearance, ...appearance })
      if (
        sameSemantic(committedSemantic, nextSemantic) &&
        sameAppearance(committedAppearance, nextAppearance)
      ) {
        return
      }
      // Atomic commit: replace the frozen reference (never mutate in place).
      committedSemantic = nextSemantic
      committedAppearance = nextAppearance
      if (lifecycle.is(LifecycleState.RUNNING) || lifecycle.is(LifecycleState.PAUSED)) {
        rebuild()
      }
    },
    resetAppearance(): void {
      if (sameAppearance(committedAppearance, DEFAULT_APPEARANCE)) return
      committedAppearance = DEFAULT_APPEARANCE
      if (lifecycle.is(LifecycleState.RUNNING) || lifecycle.is(LifecycleState.PAUSED)) {
        rebuild()
      }
    },
    setPreset(id: string): void {
      const preset = getPreset(id)
      if (!preset) {
        throw createPipelineError('PRESET_NOT_FOUND', `Preset "${id}" is not registered`)
      }
      currentPreset = id
      if (lifecycle.is(LifecycleState.RUNNING) || lifecycle.is(LifecycleState.PAUSED)) {
        rebuild()
      }
    },
    destroy(): void {
      scheduler.stop()
      planAdapter = null
      if (renderer) {
        renderer.dispose()
        renderer = null
      }
      canvas = null
      currentScene = { layers: [], width: 0, height: 0, time: 0 }
      lifecycle.transition(LifecycleState.DESTROYED)
    },
  }

  if (lifecycle.is(LifecycleState.CREATED)) lifecycle.transition(LifecycleState.INITIALIZED)
  return instance
}

/* ─── Scene Builder ─── */

/**
 * Legacy scene builder — dispatches on the preset id only.
 *
 * Its parameter is deliberately `Pick<…, 'preset'>`: every other config field is
 * resolved elsewhere (semantic in the builders' own constants, appearance as a
 * post-build override in `rebuild()`), and naming the real dependency keeps a
 * normalized `GenerativeArtConfig` (whose `appearance` is the validated
 * `AppearanceParameters`, not the user-facing union) from being unassignable here.
 */
function buildScene(
  config: Pick<GenerativeArtConfig, 'preset'>,
  viewport: Viewport,
  seedValue: number,
): RenderScene {
  const presetId = typeof config.preset === 'string' ? config.preset : config.preset?.id
  if (!presetId) return { layers: [], width: viewport.width, height: viewport.height, time: 0 }

  const preset = getPreset(presetId)
  if (!preset) return { layers: [], width: viewport.width, height: viewport.height, time: 0 }

  const seed = createSeed(seedValue)
  const layers: RenderLayer[] = []
  const basePhase = seed.range(0, TAU)

  switch (presetId) {
    case 'flow':
      buildFlow(layers, basePhase)
      break
    case 'aurora':
      buildAurora(layers, basePhase)
      break
    case 'wave':
      buildWave(layers, basePhase)
      break
    case 'ribbon':
      buildRibbon(layers, basePhase)
      break
    case 'organic':
      buildOrganic(layers)
      break
    case 'orbital':
      buildOrbital(layers)
      break
    case 'mesh':
      buildMesh(layers, basePhase)
      break
    case 'atmosphere':
      buildAtmosphere(layers, basePhase)
      break
    // Parametric curves
    case 'lissajous':
      buildLissajousScene(layers, basePhase)
      break
    case 'rose':
      buildRoseScene(layers, basePhase)
      break
    case 'logspiral':
      buildLogSpiralScene(layers, basePhase)
      break
    case 'archspiral':
      buildArchimedeanSpiralScene(layers, basePhase)
      break
    case 'cycloid':
      buildCycloidScene(layers, basePhase)
      break
    case 'cardioid':
      buildCardioidScene(layers, basePhase)
      break
    case 'astroid':
      buildAstroidScene(layers, basePhase)
      break
    // Modulation functions
    case 'amwave':
      buildAMWaveScene(layers, basePhase)
      break
    case 'fmwave':
      buildFMWaveScene(layers, basePhase)
      break
    case 'moire':
      buildMoireScene(layers, basePhase)
      break
    case 'fourier':
      buildFourierScene(layers, basePhase)
      break
    // Natural forms
    case 'gaussian':
      buildGaussianScene(layers, basePhase)
      break
    case 'sinc':
      buildSincScene(layers, basePhase)
      break
    case 'catenary':
      buildCatenaryScene(layers, basePhase)
      break
    // Fractal curves
    case 'koch':
      buildKochScene(layers, basePhase)
      break
    case 'dragon':
      buildDragonScene(layers, basePhase)
      break
    case 'hilbert':
      buildHilbertScene(layers, basePhase)
      break
    case 'levyc':
      buildLevyCScene(layers, basePhase)
      break
    case 'sierpinski':
      buildSierpinskiTriangleScene(layers, basePhase)
      break
    case 'fractaltree':
      buildFractalTreeScene(layers, basePhase)
      break
    case 'peano':
      buildPeanoScene(layers, basePhase)
      break
    // Topological curves
    case 'mobius':
      buildMobiusStripScene(layers, basePhase)
      break
    case 'torus':
      buildTorusScene(layers, basePhase)
      break
    case 'trefoil':
      buildTrefoilKnotScene(layers, basePhase)
      break
    case 'fig8knot':
      buildFigure8KnotScene(layers, basePhase)
      break
    case 'borromean':
      buildBorromeanRingsScene(layers, basePhase)
      break
    // Classical curves
    case 'superellipse':
      buildSuperellipseScene(layers, basePhase)
      break
    case 'lemniscate':
      buildLemniscateScene(layers, basePhase)
      break
    case 'folium':
      buildFoliumScene(layers, basePhase)
      break
    case 'witch':
      buildWitchOfAgnesiScene(layers, basePhase)
      break
    case 'fermat':
      buildFermatSpiralScene(layers, basePhase)
      break
    case 'hypspiral':
      buildHyperbolicSpiralScene(layers, basePhase)
      break
    // Cycloid variants
    case 'epicycloid':
      buildEpicycloidScene(layers, basePhase)
      break
    case 'hypocycloid':
      buildHypocycloidScene(layers, basePhase)
      break
    case 'involute':
      buildInvoluteScene(layers, basePhase)
      break
    // Special curves
    case 'conchoid':
      buildConchoidScene(layers, basePhase)
      break
    case 'cissoid':
      buildCissoidScene(layers, basePhase)
      break
    case 'trisectrix':
      buildTrisectrixScene(layers, basePhase)
      break
    // New beautiful curves
    case 'cassini':
      buildCassiniScene(layers, basePhase)
      break
    case 'butterfly':
      buildButterflyScene(layers, basePhase)
      break
    case 'torusknot':
      buildTorusKnotScene(layers, basePhase)
      break
    case 'paraspiral':
      buildParabolicSpiralScene(layers, basePhase)
      break
    case 'cartesian':
      buildCartesianScene(layers, basePhase)
      break
    case 'spring':
      buildSpringScene(layers, basePhase)
      break
    case 'decaylissajous':
      buildDecayLissajousScene(layers, basePhase)
      break
    case 'rhodonea3d':
      buildRhodonea3DScene(layers, basePhase)
      break
    case 'harmonograph':
      buildHarmonographScene(layers, basePhase)
      break
    case 'spirograph':
      buildSpirographScene(layers, basePhase)
      break
    case 'heart':
      buildHeartScene(layers, basePhase)
      break
    case 'theodorus':
      buildTheodorusScene(layers, basePhase)
      break
    case 'epitrochoid':
      buildEpitrochoidScene(layers, basePhase)
      break
    case 'hypotrochoid':
      buildHypotrochoidScene(layers, basePhase)
      break
    default:
      buildDefault(layers, basePhase)
  }

  return { layers, width: viewport.width, height: viewport.height, time: 0 }
}

/* ─── Helper: create a curve layer ─── */

function makeCurveLayer(
  id: string,
  curve: ArtCurve,
  color: string,
  opacity: number,
  lineWidth: number,
  zIndex: number,
  blendMode: string = 'normal',
): RenderLayer {
  return {
    id,
    drawCommands: [
      {
        type: 'curve',
        path: curve,
        style: {
          color,
          opacity,
          blendMode,
          lineWidth,
          glow: 8,
          glowColor: color,
          lineCap: 'round',
          lineJoin: 'round',
        },
      },
    ],
    zIndex,
    opacity,
  }
}

function makeBandLayer(
  id: string,
  curve: ArtCurve,
  color: string,
  opacity: number,
  bandWidth: number,
  zIndex: number,
  blendMode: string = 'screen',
): RenderLayer {
  return {
    id,
    drawCommands: [
      {
        type: 'filled-curve',
        path: curve,
        style: {
          color,
          opacity: opacity * 0.4,
          blendMode,
          lineWidth: bandWidth,
          glow: 20,
          glowColor: color,
          gradient: 'linear',
        },
      },
    ],
    zIndex,
    opacity,
  }
}

/* ─── FLOW — Same shape, phase-shifted sine waves ─── */

function buildFlow(layers: RenderLayer[], basePhase: number): void {
  const count = 12
  const frequency = 3 // Same for all lines
  const amplitude = 0.03 // Same for all lines
  const phaseStep = Math.PI / 6 // Regular phase increment

  for (let i = 0; i < count; i++) {
    const baseY = 0.08 + (i / (count - 1)) * 0.84
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 80
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.2 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.6
    const color = `hsl(210, 70%, ${45 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 20}%)`
    layers.push(makeCurveLayer(`flow-${i}`, curve, color, opacity, 1.2, i, 'screen'))
  }
}

/* ─── AURORA — Same shape, phase-shifted wide bands ─── */

function buildAurora(layers: RenderLayer[], basePhase: number): void {
  const count = 8
  const frequency = 2 // Same for all
  const amplitude = 0.04 // Same for all
  const phaseStep = Math.PI / 4

  for (let i = 0; i < count; i++) {
    const baseY = 0.1 + (i / (count - 1)) * 0.8
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 80
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.3 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.5
    const color = `hsl(150, 55%, ${40 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 25}%)`
    layers.push(makeBandLayer(`aurora-${i}`, curve, color, opacity, 30, i, 'screen'))
  }
}

/* ─── WAVE — Same shape, phase-shifted sine waves ─── */

function buildWave(layers: RenderLayer[], basePhase: number): void {
  const count = 12
  const frequency = 2.5 // Same for all
  const amplitude = 0.025 // Same for all
  const phaseStep = Math.PI / 6

  for (let i = 0; i < count; i++) {
    const baseY = 0.08 + (i / (count - 1)) * 0.84
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 80
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.2 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.6
    const color = `hsl(250, 60%, ${45 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 20}%)`
    layers.push(makeCurveLayer(`wave-${i}`, curve, color, opacity, 1.2, i))
  }
}

/* ─── RIBBON — Same shape, phase-shifted wide bands ─── */

function buildRibbon(layers: RenderLayer[], basePhase: number): void {
  const count = 8
  const frequency = 2 // Same for all
  const amplitude = 0.05 // Same for all
  const phaseStep = Math.PI / 4

  for (let i = 0; i < count; i++) {
    const baseY = 0.1 + (i / (count - 1)) * 0.8
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 80
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.3 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.5
    const color = `hsl(20, 65%, ${45 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 20}%)`
    layers.push(makeBandLayer(`ribbon-${i}`, curve, color, opacity, 28, i, 'screen'))
  }
}

/* ── ORGANIC — Fibonacci spiral points ─── */

function buildOrganic(layers: RenderLayer[]): void {
  const count = 50
  const pts: Point[] = []

  for (let i = 0; i < count; i++) {
    const angle = i * 2.399963 // Golden angle
    const r = Math.sqrt(i / count) * 0.4
    pts.push({
      x: 0.5 + Math.cos(angle) * r,
      y: 0.5 + Math.sin(angle) * r,
    })
  }

  layers.push({
    id: 'organic-all',
    drawCommands: [
      {
        type: 'points',
        path: pts,
        style: {
          color: '#55cc44',
          opacity: 0.6,
          lineWidth: 4,
          glow: 15,
          glowColor: '#66ee55',
        },
      },
    ],
    zIndex: 0,
    opacity: 0.6,
  })
}

/* ─── ORBITAL — Concentric circles with points ─── */

function buildOrbital(layers: RenderLayer[]): void {
  const orbits = 5
  const fibRadius = [1, 2, 3, 5, 8]

  for (let orbit = 0; orbit < orbits; orbit++) {
    const radius = (fibRadius[orbit]! / 10) * 0.35
    const count = 8 + orbit * 3
    const pts: Point[] = []

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU
      pts.push({
        x: 0.5 + Math.cos(angle) * radius,
        y: 0.5 + Math.sin(angle) * radius,
      })
    }

    const opacity = 0.7 - orbit * 0.1
    layers.push({
      id: `orbital-${orbit}`,
      drawCommands: [
        {
          type: 'points',
          path: pts,
          style: {
            color: `hsl(${270 + orbit * 10}, 60%, ${55 + orbit * 5}%)`,
            opacity,
            lineWidth: 3.5 - orbit * 0.3,
            glow: 18 - orbit * 2,
            glowColor: `hsl(${270 + orbit * 10}, 70%, 60%)`,
          },
        },
      ],
      zIndex: orbit,
      opacity,
    })
  }
}

/* ─── MESH — Same shape, phase-shifted horizontal and vertical waves ─── */

function buildMesh(layers: RenderLayer[], basePhase: number): void {
  const count = 10
  const frequency = 3 // Same for all
  const amplitude = 0.02 // Same for all
  const phaseStep = Math.PI / 5

  // Horizontal waves
  for (let i = 0; i < count; i++) {
    const baseY = 0.08 + (i / (count - 1)) * 0.84
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 60
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.2 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.5
    const color = `hsl(185, 55%, ${45 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 20}%)`
    layers.push(makeCurveLayer(`mesh-h-${i}`, curve, color, opacity, 1.0, i))
  }

  // Vertical waves (same shape, perpendicular)
  for (let i = 0; i < count; i++) {
    const baseX = 0.08 + (i / (count - 1)) * 0.84
    const phase = basePhase + i * phaseStep + Math.PI / 2 // 90° offset

    const pts: Point[] = []
    const steps = 60
    for (let j = 0; j <= steps; j++) {
      const y = j / steps
      const x = baseX + Math.sin(y * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.15 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.4
    const color = `hsl(185, 50%, ${42 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 18}%)`
    layers.push(makeCurveLayer(`mesh-v-${i}`, curve, color, opacity, 0.8, count + i))
  }
}

/* ─── ATMOSPHERE — Same shape, phase-shifted gentle waves ─── */

function buildAtmosphere(layers: RenderLayer[], basePhase: number): void {
  const count = 6
  const frequency = 1.5 // Same for all
  const amplitude = 0.025 // Same for all
  const phaseStep = Math.PI / 3

  for (let i = 0; i < count; i++) {
    const baseY = 0.15 + (i / (count - 1)) * 0.7
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 60
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.25 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.4
    const color = `hsl(215, 35%, ${50 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 15}%)`
    layers.push(makeBandLayer(`atmosphere-${i}`, curve, color, opacity, 40, i, 'screen'))
  }
}

/* ─── DEFAULT — Same shape, phase-shifted ─── */

function buildDefault(layers: RenderLayer[], basePhase: number): void {
  const count = 8
  const frequency = 2.5
  const amplitude = 0.025
  const phaseStep = Math.PI / 4

  for (let i = 0; i < count; i++) {
    const baseY = 0.1 + (i / (count - 1)) * 0.8
    const phase = basePhase + i * phaseStep

    const pts: Point[] = []
    const steps = 60
    for (let j = 0; j <= steps; j++) {
      const x = j / steps
      const y = baseY + Math.sin(x * TAU * frequency + phase) * amplitude
      pts.push({ x, y })
    }

    const curve = createSmoothCurve(pts)
    const opacity = 0.3 + (1 - Math.abs(i / (count - 1) - 0.5) * 2) * 0.5
    layers.push(makeCurveLayer(`default-${i}`, curve, '#888888', opacity, 1.2, i))
  }
}
