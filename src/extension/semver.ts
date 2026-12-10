/**
 * M6-06 — Version range parsing for extension dependency edges (GAQ-07-05).
 *
 * `src/preset/version.ts` already owns *exact* version comparison and sits inside the
 * public API snapshot, so this module reads it (`compareVersions`) and never edits it.
 * What presets never needed — and the dependency resolver does — is a **range** language:
 * `>=1.2.0 <2.0.0`, `^1.2.3`, `~1.2.3`, `1.2.x`, `*`.
 *
 * Two honesty notes baked into the design:
 *  - The grammar accepted here is exactly the one `types.ts:isVersionRange()` admits at
 *    intake. A range that parses to zero usable clauses is reported as unsatisfiable
 *    rather than quietly passing, so a typo cannot become a silent "any version" grant.
 *  - Comparators must be written tight to the number (`>= 1.2.0` is two clauses: `>=`
 *    alone is not a clause and makes the whole range unsatisfiable). That is a deliberate
 *    restriction, not an oversight — npm's full semantics (hyphen ranges, OR via `||`,
 *    prerelease tags) are out of scope for M6 and pretending otherwise would overstate
 *    what `satisfiesRange()` proves.
 *
 * Compilation results are memoized through a **bounded** cache so a host that resolves the
 * same 200 manifests repeatedly does not re-tokenize, while a hostile caller throwing
 * fresh range strings cannot grow module state without limit.
 *
 * Kept INTERNAL — not re-exported from `src/index.ts`.
 */

import { compareVersions } from '../preset/version'
import { ExtensionError } from './errors'

/* ── Exact versions ───────────────────────────────────────────────────────── */

/** A parsed `major.minor.patch` triple. */
export interface SemverTriple {
  readonly major: number
  readonly minor: number
  readonly patch: number
}

const TRIPLE = /^(\d+)\.(\d+)\.(\d+)$/

/** Parse a strict triple; returns `null` instead of throwing so callers can degrade. */
export function parseSemver(input: string): SemverTriple | null {
  if (typeof input !== 'string') return null
  const match = TRIPLE.exec(input.trim())
  if (!match) return null
  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) return null
  return { major, minor, patch }
}

/** Render a triple back to `major.minor.patch`. */
export function formatSemver(triple: SemverTriple): string {
  return `${triple.major}.${triple.minor}.${triple.patch}`
}

/** Total order over triples, delegated to the preset version comparator (single source). */
export function compareSemver(a: SemverTriple, b: SemverTriple): -1 | 0 | 1 {
  return compareVersions(formatSemver(a), formatSemver(b))
}

/** Throw the dependency-resolution error code when a manifest carries an unusable version. */
export function assertSemver(version: string, extensionId: string): SemverTriple {
  const parsed = parseSemver(version)
  if (!parsed) {
    throw new ExtensionError(
      'VERSION_INCOMPATIBLE',
      extensionId,
      `Extension version "${version}" is not a major.minor.patch triple`,
    )
  }
  return parsed
}

/* ── Ranges ───────────────────────────────────────────────────────────────── */

/**
 * The clause operators this grammar supports. `exact` covers a bare number, `any` covers
 * `*`; the rest carry their documented caret/tilde/comparator semantics.
 */
export type RangeOperator = 'any' | 'exact' | '^' | '~' | '>=' | '<=' | '>' | '<' | '='

/** One whitespace-separated clause of a range, compiled into a testable form. */
export interface RangeClause {
  readonly operator: RangeOperator
  /** How many components the author actually wrote (1 for `1`, 3 for `1.2.3`). */
  readonly precision: 1 | 2 | 3
  /** True when the author wrote an `x` / `X` / `*` tail, e.g. `1.2.x`. */
  readonly wildcard: boolean
  readonly base: SemverTriple
  /** Inclusive lower bound; `null` when the clause has no lower bound. */
  readonly lower: SemverTriple | null
  /** Exclusive upper bound; `null` when the clause is unbounded above. */
  readonly upper: SemverTriple | null
  readonly text: string
}

/** A compiled range: `valid` is false when nothing usable could be parsed. */
export interface CompiledRange {
  readonly range: string
  readonly valid: boolean
  readonly clauses: readonly RangeClause[]
}

const CLAUSE = /^(>=|<=|\^|~|>|<|=)?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.[xX*])?$/
const ANY_CLAUSE = /^\*$/
const WILDCARD_TAIL = /\.[xX*]$/

function zeroAfter(triple: SemverTriple, keepPrecision: 1 | 2 | 3): SemverTriple {
  if (keepPrecision === 1) return { major: triple.major, minor: 0, patch: 0 }
  if (keepPrecision === 2) return { major: triple.major, minor: triple.minor, patch: 0 }
  return triple
}

/**
 * Build the [lower, upper) window a clause accepts. Prefix forms (`1`, `1.2`, `1.2.x`)
 * widen to the whole prefix bucket; caret follows the usual major/minor/patch special
 * cases; tilde pins the major and allows the next minor.
 */
function windowFor(
  operator: RangeOperator,
  base: SemverTriple,
  precision: 1 | 2 | 3,
  wildcard: boolean,
): { lower: SemverTriple | null; upper: SemverTriple | null } {
  const normalized = zeroAfter(base, precision)
  if (operator === 'any') return { lower: null, upper: null }
  if (operator === '^') {
    if (normalized.major > 0) {
      return { lower: normalized, upper: { major: normalized.major + 1, minor: 0, patch: 0 } }
    }
    if (normalized.minor > 0) {
      return { lower: normalized, upper: { major: 0, minor: normalized.minor + 1, patch: 0 } }
    }
    return { lower: normalized, upper: { major: 0, minor: 0, patch: normalized.patch + 1 } }
  }
  if (operator === '~') {
    if (precision === 1) {
      return { lower: normalized, upper: { major: normalized.major + 1, minor: 0, patch: 0 } }
    }
    return {
      lower: normalized,
      upper: { major: normalized.major, minor: normalized.minor + 1, patch: 0 },
    }
  }
  if (operator === '>=' || operator === '>') {
    return { lower: normalized, upper: null }
  }
  if (operator === '<=' || operator === '<') {
    return { lower: null, upper: normalized }
  }

  // `exact` / `=`: a prefix (or an explicit `x` tail) is a bucket, not a point.
  if (precision < 3 || wildcard) {
    const upper: SemverTriple =
      precision === 1
        ? { major: normalized.major + 1, minor: 0, patch: 0 }
        : { major: normalized.major, minor: normalized.minor + 1, patch: 0 }
    return { lower: normalized, upper }
  }
  return { lower: normalized, upper: incrementPatch(normalized) }
}

function incrementPatch(triple: SemverTriple): SemverTriple {
  return { major: triple.major, minor: triple.minor, patch: triple.patch + 1 }
}

/**
 * Compile one clause. Returns `null` for anything outside the supported grammar, which the
 * caller turns into an unsatisfiable range.
 */
export function parseRangeClause(text: string): RangeClause | null {
  if (typeof text !== 'string' || text.trim() === '') return null
  const token = text.trim()
  if (ANY_CLAUSE.test(token)) {
    return {
      operator: 'any',
      precision: 3,
      wildcard: false,
      base: { major: 0, minor: 0, patch: 0 },
      lower: null,
      upper: null,
      text: token,
    }
  }
  const match = CLAUSE.exec(token)
  if (!match) return null

  const symbol = match[1]
  const majorText = match[2]
  const minorText = match[3]
  const patchText = match[4]
  if (typeof majorText !== 'string') return null
  // A comparator must be tight to the number; `>= 1.2.0` reaches here as `>=` alone.
  // The clause regex already requires digits after an optional comparator, so a lone
  // marker such as `>=` never reaches this function at all.

  const major = Number(majorText)
  const minor = minorText === undefined ? 0 : Number(minorText)
  const patch = patchText === undefined ? 0 : Number(patchText)
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) return null

  const precision: 1 | 2 | 3 = patchText !== undefined ? 3 : minorText !== undefined ? 2 : 1
  const operator: RangeOperator =
    symbol === '>=' || symbol === '<=' || symbol === '>' || symbol === '<' || symbol === '='
      ? symbol
      : symbol === '^'
        ? '^'
        : symbol === '~'
          ? '~'
          : 'exact'

  const base = { major, minor, patch }
  const { lower, upper } = windowFor(operator, base, precision, WILDCARD_TAIL.test(token))
  return {
    operator,
    precision,
    wildcard: WILDCARD_TAIL.test(token),
    base,
    lower,
    upper,
    text: token,
  }
}

/** Compile a whole range (clauses intersect). See this module's header for the grammar. */
export function compileRange(range: string): CompiledRange {
  if (typeof range !== 'string' || range.trim() === '')
    return { range: String(range), valid: false, clauses: [] }
  const clauses: RangeClause[] = []
  for (const token of range.trim().split(/\s+/)) {
    const clause = parseRangeClause(token)
    if (!clause) return { range, valid: false, clauses: [] }
    clauses.push(clause)
  }
  if (clauses.length === 0) return { range, valid: false, clauses: [] }
  // An intersection containing only strict bounds that cannot overlap is unsatisfiable;
  // `>=2.0.0 <1.0.0` must never be reported as "no constraint".
  const lower = clauses
    .filter((clause) => clause.lower !== null)
    .reduce<SemverTriple | null>((best, clause) => {
      const candidate = clause.lower as SemverTriple
      return best === null || compareSemver(candidate, best) > 0 ? candidate : best
    }, null)
  const upper = clauses
    .filter((clause) => clause.upper !== null)
    .reduce<SemverTriple | null>((best, clause) => {
      const candidate = clause.upper as SemverTriple
      return best === null || compareSemver(candidate, best) < 0 ? candidate : best
    }, null)
  if (lower !== null && upper !== null && compareSemver(lower, upper) >= 0) {
    return { range, valid: false, clauses: [] }
  }
  return { range, valid: true, clauses }
}

/**
 * Does a triple fall inside one clause's window? The window was computed by
 * {@link parseRangeClause}, so all this does is apply the endpoint strictness that belongs
 * to the operator: `>` excludes its lower bound, `<=` includes its upper one, and every
 * other operator keeps a closed lower / open upper pair.
 */
export function testClause(version: SemverTriple, clause: RangeClause): boolean {
  if (clause.operator === 'any') return true
  const { lower, upper } = clause
  if (lower !== null) {
    const order = compareSemver(version, lower)
    if (clause.operator === '>' ? order <= 0 : order < 0) return false
  }
  if (upper !== null) {
    const order = compareSemver(version, upper)
    if (clause.operator === '<=' ? order > 0 : order >= 0) return false
  }
  return true
}

/* ── Memoized matcher ─────────────────────────────────────────────────────── */

export interface RangeMatcherOptions {
  /** Maximum distinct range strings kept compiled. Defaults to 256. */
  readonly maxCompiledRanges?: number
}

/** A range checker with a bounded compilation cache and call counters for evidence. */
export interface RangeMatcher {
  /** True when `version` satisfies `range`; an invalid range never matches. */
  satisfies(version: string, range: string): boolean
  /** Same, but reports *why* it failed so the resolver can pick its error code. */
  check(version: string, range: string): RangeCheck
  compiled(range: string): CompiledRange
  readonly stats: {
    checks: number
    compiles: number
    cacheHits: number
    evictions: number
    cacheSize: number
  }
  clear(): void
}

export interface RangeCheck {
  readonly satisfied: boolean
  readonly known: boolean
  readonly reason: 'ok' | 'invalid-version' | 'invalid-range' | 'out-of-range'
}

/**
 * Create an independent matcher. The module-level {@link satisfiesRange} shares one
 * instance so repeated resolution of the same manifest set stays cheap, but tests and any
 * caller wanting isolated counters can build their own.
 */
export function createRangeMatcher(options: RangeMatcherOptions = {}): RangeMatcher {
  const limit = Math.max(1, options.maxCompiledRanges ?? 256)
  const compiled = new Map<string, CompiledRange>()
  let checks = 0
  let compiles = 0
  let cacheHits = 0
  let evictions = 0

  function compile(range: string): CompiledRange {
    const existing = compiled.get(range)
    if (existing) {
      cacheHits += 1
      return existing
    }
    compiles += 1
    const created = compileRange(range)
    if (compiled.size >= limit) {
      const oldest = compiled.keys().next()
      if (!oldest.done) {
        compiled.delete(oldest.value)
        evictions += 1
      }
    }
    compiled.set(range, created)
    return created
  }

  function check(version: string, range: string): RangeCheck {
    checks += 1
    const parsed = parseSemver(version)
    if (!parsed) return { satisfied: false, known: false, reason: 'invalid-version' }
    const target = compile(range)
    if (!target.valid) return { satisfied: false, known: false, reason: 'invalid-range' }
    const satisfied = target.clauses.every((clause) => testClause(parsed, clause))
    return {
      satisfied,
      known: true,
      reason: satisfied ? 'ok' : 'out-of-range',
    }
  }

  return {
    satisfies(version, range) {
      return check(version, range).satisfied
    },
    check,
    compiled(range) {
      return compile(range)
    },
    get stats() {
      return { checks, compiles, cacheHits, evictions, cacheSize: compiled.size }
    },
    clear() {
      compiled.clear()
    },
  }
}

const SHARED = createRangeMatcher()

/** Convenience wrapper over the shared matcher (bounded cache). */
export function satisfiesRange(version: string, range: string): boolean {
  return SHARED.satisfies(version, range)
}

/** Expose the shared matcher's counters so a test can prove caching actually happened. */
export function sharedRangeStats(): RangeMatcher['stats'] {
  return SHARED.stats
}
