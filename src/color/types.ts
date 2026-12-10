/**
 * M1-06 — Color layer contract owner (ADR-IMP-012 §6).
 *
 * `ColorConfig` moves here as its single source of truth; `material/types.ts`
 * re-exports it (no duplicate definition). This module holds only TYPE
 * declarations — no function bodies — per ADR-IMP-012 §12 V1.
 */

/** Color configuration — supports multiple color spaces */
export interface ColorConfig {
  /** CSS color string or OKLCH values */
  value: string
  /** Optional secondary color for gradients */
  secondary?: string
}
