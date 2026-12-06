import { ApiError } from '../../lib/errors.js'

export interface SortClause {
  field: string
  dir: 'asc' | 'desc'
}

export const MAX_LIMIT = 200
export const DEFAULT_LIMIT = 25
export const MAX_OFFSET = 50_000

/**
 * Parse en clauses ordonn\u00e9es. Formats accept\u00e9s par champ :
 * 'champ:asc' | 'champ:desc' (canon), '-champ' = d\u00e9croissant, '+champ' ou 'champ' = croissant.
 */
export function parseSort(sort?: string | string[]): SortClause[] {
  const raw = Array.isArray(sort) ? sort : sort ? [sort] : []
  const clauses = raw
    .filter((s) => typeof s === 'string' && s.trim())
    .map((s) => {
      const trimmed = s.trim()
      if (trimmed.startsWith('-')) return { field: trimmed.slice(1).trim(), dir: 'desc' as const }
      if (trimmed.startsWith('+')) return { field: trimmed.slice(1).trim(), dir: 'asc' as const }
      const [field, dir] = trimmed.split(':')
      return { field: field.trim(), dir: dir?.toLowerCase() === 'desc' ? 'desc' as const : 'asc' as const }
    })
    .filter((c) => c.field)
  return clauses.length > 0 ? clauses : [{ field: 'createdAt', dir: 'desc' }]
}

/** Valide les champs de tri contre la liste blanche (sinon 400 INVALID_QUERY_FIELD). */
export function validateSort(clauses: SortClause[], allowed: Set<string>): void {
  for (const clause of clauses) {
    if (!allowed.has(clause.field)) {
      throw new ApiError(400, 'INVALID_QUERY_FIELD', `Champ de tri inconnu : "${clause.field}".`)
    }
  }
}

/** limit par d\u00e9faut 25, strictement plafonn\u00e9 \u00e0 Math.min(raw, 200). */
export function clampLimit(raw?: number): number {
  if (raw === undefined || Number.isNaN(raw)) return DEFAULT_LIMIT
  return Math.min(Math.max(Math.trunc(raw), 1), MAX_LIMIT)
}

/** offset born\u00e9 [0..50000]. */
export function clampOffset(raw?: number): number {
  if (raw === undefined || Number.isNaN(raw)) return 0
  return Math.min(Math.max(Math.trunc(raw), 0), MAX_OFFSET)
}

/** Curseur opaque = offset encod\u00e9 en base64url. */
export function encodeCursor(offset: number): string {
  return Buffer.from(`off:${offset}`, 'utf8').toString('base64url')
}

export function decodeCursor(cursor: string): number {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8')
    const match = /^off:(\d+)$/.exec(decoded)
    return match ? clampOffset(Number(match[1])) : 0
  } catch {
    return 0
  }
}
