/**
 * Auto-initialization entry point (`@regalpine/generative-art/auto`).
 *
 * Re-exports `autoInit` from `./adapter/auto`, which scans the DOM for
 * `canvas[data-generative-art]` elements and creates one instance per element.
 *
 * This module is a pure static re-export: it has **no top-level side effects**.
 * Nothing touches `document` until the caller explicitly invokes `autoInit()`.
 *
 * Usage:
 *   import { autoInit } from '@regalpine/generative-art/auto'
 *   autoInit()
 */
export { autoInit } from './adapter/auto'
export type { AutoInitResult } from './adapter/auto'
