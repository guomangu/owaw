import { ApiError } from '../../lib/errors.js'
import type { FieldDef } from '../registry/registry.types.js'
import { FILTER_OPERATORS, type FilterNode, type FilterOperator, type NearFilter } from './document.types.js'

/** AST normalis\u00e9 d'un filtre, \u00e9valuable en SQL (filter-sql) ou en JS (filter-eval). */
export type FilterAst =
  | { kind: 'and' | 'or'; children: FilterAst[] }
  | { kind: 'not'; child: FilterAst }
  | { kind: 'cmp'; field: string; op: FilterOperator; value: unknown }
  | { kind: 'near'; field: string; lat: number; lng: number; radiusKm: number }
  | { kind: 'search'; q: string }
  | { kind: 'relation'; field: string; child: FilterAst }

export interface FilterContext {
  allowed: Set<string>
  fieldByName: Map<string, FieldDef>
  resolveRelationTarget: (fieldName: string) => FilterContext | null
}

const MAX_DEPTH = 4
const MAX_RELATION_DEPTH = 3
const CMP_OPS = new Set(['$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$notIn', '$contains', '$containsi', '$startsWith', '$endsWith', '$null', '$notNull', '$between', '$notContains', '$notContainsi', '$startsWithi', '$endsWithi'])

function badField(field: string): never {
  throw new ApiError(400, 'INVALID_QUERY_FIELD', `Champ de filtre inconnu : "${field}".`)
}

function compileCmp(field: string, ops: Record<string, unknown>, ctx: FilterContext): FilterAst[] {
  const out: FilterAst[] = []
  for (const [rawOp, value] of Object.entries(ops)) {
    if (!FILTER_OPERATORS.includes(rawOp as FilterOperator)) badField(`${field}.${rawOp}`)
    const op = rawOp as FilterOperator
    if (op === '$near') {
      if (ctx.fieldByName.get(field)?.fieldType !== 'geo_point') badField(field)
      const n = value as NearFilter
      if (typeof n?.lat !== 'number' || typeof n?.lng !== 'number' || typeof n?.radiusKm !== 'number') {
        throw new ApiError(400, 'INVALID_QUERY_FIELD', '$near exige { lat, lng, radiusKm } num\u00e9riques.')
      }
      if (n.lat < -90 || n.lat > 90 || n.lng < -180 || n.lng > 180 || n.radiusKm <= 0 || n.radiusKm > 500) {
        throw new ApiError(400, 'INVALID_QUERY_FIELD', '$near : bornes WGS 84 / rayon 0..500 km viol\u00e9es.')
      }
      out.push({ kind: 'near', field, lat: n.lat, lng: n.lng, radiusKm: n.radiusKm })
      continue
    }
    if (!CMP_OPS.has(op)) badField(`${field}.${op}`)
    out.push({ kind: 'cmp', field, op, value })
  }
  return out
}

function compileNode(node: FilterNode, ctx: FilterContext, depth: number, relDepth: number): FilterAst {
  if (depth > MAX_DEPTH) throw new ApiError(400, 'FILTER_TOO_DEEP', `Filtre imbriqu\u00e9 au-del\u00e0 de ${MAX_DEPTH} niveaux.`)
  const parts: FilterAst[] = []
  for (const [key, value] of Object.entries(node)) {
    if (key === '$and' || key === '$or') {
      if (!Array.isArray(value) || value.length === 0) throw new ApiError(400, 'INVALID_QUERY_FIELD', `${key} exige un tableau non vide.`)
      parts.push({ kind: key === '$and' ? 'and' : 'or', children: value.map((v) => compileNode(v as FilterNode, ctx, depth + 1, relDepth)) })
      continue
    }
    if (key === '$not') {
      parts.push({ kind: 'not', child: compileNode(value as FilterNode, ctx, depth + 1, relDepth) })
      continue
    }
    if (key === '$search') {
      if (typeof value !== 'string' || !value.trim()) throw new ApiError(400, 'INVALID_QUERY_FIELD', '$search exige une cha\u00eene non vide.')
      parts.push({ kind: 'search', q: value.trim().slice(0, 200) })
      continue
    }
    if (!ctx.allowed.has(key)) badField(key)
    const def = ctx.fieldByName.get(key)
    if (def?.fieldType === 'relation') {
      if (relDepth >= MAX_RELATION_DEPTH) throw new ApiError(400, 'FILTER_TOO_DEEP', `Filtre relation imbriqu\u00e9 au-del\u00e0 de ${MAX_RELATION_DEPTH} niveaux.`)
      const target = ctx.resolveRelationTarget(key)
      if (!target) badField(key)
      parts.push({ kind: 'relation', field: key, child: compileNode(value as FilterNode, target, depth + 1, relDepth + 1) })
      continue
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every((k) => k.startsWith('$'))) {
      parts.push(...compileCmp(key, value as Record<string, unknown>, ctx))
      continue
    }
    parts.push({ kind: 'cmp', field: key, op: '$eq', value })
  }
  if (parts.length === 1) return parts[0]
  return { kind: 'and', children: parts }
}

/** Valide et normalise un filtre brut en AST (l\u00e8ve 400 INVALID_QUERY_FIELD si champ inconnu). */
export function compileFilter(filter: FilterNode, ctx: FilterContext): FilterAst {
  return compileNode(filter, ctx, 0, 0)
}
