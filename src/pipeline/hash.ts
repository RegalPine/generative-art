/**
 * M1-08 — Deterministic hashing primitives for the Semantic Pipeline.
 *
 * `stableStringify` produces a canonical string for plain-data values so that
 * structurally-identical inputs always hash the same, independent of key
 * insertion order. It FAILS LOUD on function / symbol values (which would make
 * the cache key non-deterministic and are forbidden in Stage outputs) rather
 * than silently skipping them.
 */

/** FNV-1a (32-bit) string hash rendered as 8 hex chars. Deterministic. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function stringifyValue(value: unknown, seen: WeakSet<object>): string {
  if (value === null) return 'null'
  const t = typeof value
  switch (t) {
    case 'number': {
      const n = value as number
      // NaN / ±Infinity are not JSON-representable; encode as a stable token so
      // they never collide with a finite value of the same "shape".
      return Number.isFinite(n) ? String(n) : `"${String(n)}"`
    }
    case 'boolean':
      return value ? 'true' : 'false'
    case 'string':
      return JSON.stringify(value)
    case 'undefined':
      return 'null'
    case 'bigint':
      return `"${value as bigint}n"`
    case 'function':
    case 'symbol':
      throw new TypeError(`stableStringify: unsupported ${t} value in hashable input`)
    default:
      break
  }
  const obj = value as object
  if (seen.has(obj)) throw new TypeError('stableStringify: cyclic structure not supported')
  seen.add(obj)
  let out: string
  if (Array.isArray(value)) {
    out = `[${value.map((v) => stringifyValue(v, seen)).join(',')}]`
  } else {
    const record = obj as Record<string, unknown>
    const keys = Object.keys(record).sort()
    out = `{${keys
      .map((k) => `${JSON.stringify(k)}:${stringifyValue(record[k], seen)}`)
      .join(',')}}`
  }
  seen.delete(obj)
  return out
}

/** Canonical JSON-ish stringify with sorted object keys. Throws on function/symbol. */
export function stableStringify(value: unknown): string {
  return stringifyValue(value, new WeakSet())
}

/** Hash any plain-data value to a short stable hex string. */
export function hashOf(value: unknown): string {
  return fnv1a(stableStringify(value))
}
