import type { FilterAst } from './filter-compiler.js'
import type { DocumentRow } from './document-store.types.js'
/** \u00c9valuateur JS de l'AST (magasin m\u00e9moire de tests). */
export type RelationTargets = (docId: string, field: string) => DocumentRow[]
function docValue(doc: DocumentRow, field: string): unknown {
  const system: Record<string, unknown> = {
    id: doc.id,
    documentId: doc.documentId,
    entityUid: doc.entityUid,
    slug: doc.slug,
    locale: doc.locale,
    status: doc.status,
    version: doc.version,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    publishedAt: doc.publishedAt,
  }
  if (field in system) return system[field]
  return doc.data[field]
}
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6_371_000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * r * Math.asin(Math.sqrt(a))
}
function cmp(a: unknown, op: string, b: unknown): boolean {
  switch (op) {
    case '$eq':
      return a === b
    case '$ne':
      return a !== b
    case '$gt':
      return (a as number) > (b as number)
    case '$gte':
      return (a as number) >= (b as number)
    case '$lt':
      return (a as number) < (b as number)
    case '$lte':
      return (a as number) <= (b as number)
    case '$in':
      return Array.isArray(b) && b.includes(a)
    case '$notIn':
      return Array.isArray(b) && !b.includes(a)
    case '$contains':
      return String(a ?? '').includes(String(b))
    case '$containsi':
      return String(a ?? '').toLowerCase().includes(String(b).toLowerCase())
    case '$startsWith':
      return String(a ?? '').toLowerCase().startsWith(String(b).toLowerCase())
    case '$endsWith':
      return String(a ?? '').toLowerCase().endsWith(String(b).toLowerCase())
    case '$between':
      return Array.isArray(b) && (a as number) >= (b[0] as number) && (a as number) <= (b[1] as number)
    case '$notContains':
      return !String(a ?? '').includes(String(b))
    case '$notContainsi':
      return !String(a ?? '').toLowerCase().includes(String(b).toLowerCase())
    case '$startsWithi':
      return String(a ?? '').toLowerCase().startsWith(String(b).toLowerCase())
    case '$endsWithi':
      return String(a ?? '').toLowerCase().endsWith(String(b).toLowerCase())
    case '$null':
      return a === null || a === undefined
    case '$notNull':
      return a !== null && a !== undefined
    default:
      return true
  }
}
/** \u00c9value l'AST contre un document (+ acc\u00e8s relations pour les filtres imbriqu\u00e9s). */
export function matchesAst(doc: DocumentRow, ast: FilterAst, relTargets: RelationTargets): boolean {
  switch (ast.kind) {
    case 'and':
      return ast.children.every((c) => matchesAst(doc, c, relTargets))
    case 'or':
      return ast.children.some((c) => matchesAst(doc, c, relTargets))
    case 'not':
      return !matchesAst(doc, ast.child, relTargets)
    case 'cmp':
      return cmp(docValue(doc, ast.field), ast.op, ast.value)
    case 'search': {
      const hay = `${doc.searchText} ${JSON.stringify(doc.data)}`.toLowerCase()
      return ast.q.toLowerCase().split(/\s+/).every((token) => hay.includes(token))
    }
    case 'near': {
      if (doc.latitude == null || doc.longitude == null) return false
      return haversineMeters(ast.lat, ast.lng, doc.latitude, doc.longitude) <= ast.radiusKm * 1000
    }
    case 'relation':
      return relTargets(doc.id, ast.field).some((target) => matchesAst(target, ast.child, relTargets))
  }
}
