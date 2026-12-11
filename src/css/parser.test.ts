/**
 * CSS variable parsing for the appearance group.
 *
 * Runs under the `node` vitest environment, so `getComputedStyle` is stubbed — the parser only
 * ever needs `getPropertyValue`, which is exactly the contract the browser gives it.
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  parseCSSVariables,
  semanticToCSSVariables,
  createCSSObserver,
  CSS_VARIABLES,
  APPEARANCE_VARIABLES,
} from './parser'
import type { SemanticArtConfig } from '../core/types'

const EL = {} as HTMLElement

function stubComputedVars(vars: Record<string, string>): void {
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (name: string) => vars[name] ?? '',
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CSS variable inventory', () => {
  it('CSS_VARIABLES covers both groups, appearance separately listed', () => {
    expect(CSS_VARIABLES).toHaveLength(11)
    expect(APPEARANCE_VARIABLES).toEqual(['--ga-color', '--ga-color-secondary', '--ga-line-width'])
    for (const name of APPEARANCE_VARIABLES) expect(CSS_VARIABLES).toContain(name)
  })
})

describe('parseCSSVariables — appearance group', () => {
  it('omits appearance entirely when no appearance variable is set', () => {
    stubComputedVars({ '--ga-density': '0.4' })
    expect(parseCSSVariables(EL)).toEqual({ density: 0.4 })
  })

  it('keeps a color token verbatim instead of parseFloat-ing it to NaN', () => {
    stubComputedVars({ '--ga-color': '#ff6b35', '--ga-color-secondary': 'rgb(0, 0, 255)' })
    expect(parseCSSVariables(EL).appearance).toEqual({
      color: '#ff6b35',
      colorSecondary: 'rgb(0, 0, 255)',
    })
  })

  it('does not clamp a line width into [0, 1]', () => {
    stubComputedVars({ '--ga-line-width': '3.5' })
    expect(parseCSSVariables(EL).appearance?.lineWidth).toBe(3.5)
  })

  it('drops a non-positive or unparseable line width (invisible strokes are worse than default)', () => {
    for (const raw of ['0', '-2', 'thick', '']) {
      stubComputedVars({ '--ga-line-width': raw })
      expect(parseCSSVariables(EL).appearance).toBeUndefined()
    }
  })

  it('still clamps the intent knobs', () => {
    stubComputedVars({ '--ga-energy': '2' })
    expect(parseCSSVariables(EL).energy).toBe(1)
  })
})

describe('semanticToCSSVariables round-trip', () => {
  it('emits the appearance variables it was given', () => {
    const config = {
      ...normalizeSampleSemantic(),
      appearance: { color: '#f00', lineWidth: 4 },
    }
    const css = semanticToCSSVariables(config)
    expect(css).toContain('--ga-color: #f00')
    expect(css).toContain('--ga-line-width: 4')
  })

  it('reads back what it wrote', () => {
    const css = semanticToCSSVariables({
      ...normalizeSampleSemantic(),
      appearance: { color: '#0f0' },
    })
    const vars: Record<string, string> = {}
    for (const line of css.split(';\n')) {
      const [name, value] = line.split(':')
      if (name !== undefined && value !== undefined) vars[name.trim()] = value.trim()
    }
    stubComputedVars(vars)
    expect(parseCSSVariables(EL).appearance).toEqual({ color: '#0f0' })
  })

  it('is unchanged when no appearance is present', () => {
    expect(semanticToCSSVariables(normalizeSampleSemantic())).not.toContain('--ga-color')
  })
})

describe('createCSSObserver', () => {
  it('reports a color-only change', () => {
    vi.useFakeTimers()
    let calls = 0
    stubComputedVars({ '--ga-color': '#f00' })
    const observer = createCSSObserver(EL, () => calls++)
    observer.start()
    vi.advanceTimersByTime(200)
    expect(calls).toBe(1)
    // an identical re-read must not fire again
    vi.advanceTimersByTime(200)
    expect(calls).toBe(1)
    stubComputedVars({ '--ga-color': '#00f' })
    vi.advanceTimersByTime(200)
    expect(calls).toBe(2)
    observer.stop()
    vi.useRealTimers()
  })

  it('reports an intent-only change (regression: the maps are keyed by CSS name, config by field)', () => {
    vi.useFakeTimers()
    const seen: Array<Record<string, unknown>> = []
    stubComputedVars({ '--ga-density': '0.2' })
    const observer = createCSSObserver(EL, (config) => {
      seen.push(config as Record<string, unknown>)
    })
    observer.start()
    vi.advanceTimersByTime(200)
    expect(seen).toEqual([{ density: 0.2 }])
    stubComputedVars({ '--ga-density': '0.8' })
    vi.advanceTimersByTime(200)
    expect(seen).toEqual([{ density: 0.2 }, { density: 0.8 }])
    observer.stop()
    vi.useRealTimers()
  })
})

function normalizeSampleSemantic(): SemanticArtConfig {
  return {
    density: 0.5,
    complexity: 0.5,
    energy: 0.5,
    focus: 0.5,
    softness: 0.5,
    depth: 0.5,
    rhythm: 0.5,
    turbulence: 0.5,
  }
}
