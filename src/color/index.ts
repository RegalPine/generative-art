/**
 * M1-06 — Color directory barrel (ADR-IMP-012 §6).
 *
 * Re-exports the color engine from `material/color` (no implementation copied)
 * plus the `ColorConfig` contract owned here and the Color Stage adapter.
 */

export {
  parseHexColor,
  parseCSSColor,
  rgbToOKLab,
  okLabToRGB,
  okLabToCSS,
  interpolateOKLab,
} from '../material/color'
export type { OKLabColor, RGBColor } from '../material/color'

export type { ColorConfig } from './types'
export { createColorStage } from './stage'
