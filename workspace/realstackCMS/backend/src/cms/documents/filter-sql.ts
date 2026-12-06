import { sql, type SQL } from 'drizzle-orm'
import { cmsDocumentRelations, cmsDocuments } from '../../db/schema.js'
import type { FieldDef } from '../registry/registry.types.js'
import type { FilterAst } from './filter-compiler.js'
const SYSTEM_SQL: Record<string, SQL> = {
  id: sql`${cmsDocuments.id}::text`,
  documentId: sql`${cmsDocuments.documentId}::text`,
  entityUid: sql`${cmsDocuments.entityUid}`,
  slug: sql`${cmsDocuments.slug}`,
  locale: sql`${cmsDocuments.locale}`,
  status: sql`${cmsDocuments.status}`,
  version: sql`${cmsDocuments.version}::text`,
  createdAt: sql`${cmsDocuments.createdAt}`,
  updatedAt: sql`${cmsDocuments.updatedAt}`,
  publishedAt: sql`${cmsDocuments.publishedAt}`,
}
function jsonbValue(field: string, def: FieldDef | undefined): SQL {
  const raw = sql`${cmsDocuments.data}->>${field}`
  if (def?.fieldType === 'number' || def?.fieldType === 'integer') return sql`(${raw})::double precision`
  if (def?.fieldType === 'boolean') return sql`(${raw})::boolean`
  if (def?.fieldType === 'date' || def?.fieldType === 'datetime') return sql`(${raw})::timestamptz`
  return raw
}
function likeEscape(value: string): string { return value.replace(/[%_\\]/g, (m) => `\\${m}`) }
function cmpSql(node: Extract<FilterAst, { kind: 'cmp' }>, def: FieldDef | undefined): SQL {
  const col = SYSTEM_SQL[node.field] ?? jsonbValue(node.field, def)
  switch (node.op) {
    case '$eq':
      return sql`${col} = ${node.value as string}`
    case '$ne':
      return sql`${col} != ${node.value as string}`
    case '$gt':
      return sql`${col} > ${node.value as string}`
    case '$gte':
      return sql`${col} >= ${node.value as string}`
    case '$lt':
      return sql`${col} < ${node.value as string}`
    case '$lte':
      return sql`${col} <= ${node.value as string}`
    case '$in':
      return sql`${col} = ANY(${node.value as string[]})`
    case '$notIn':
      return sql`NOT (${col} = ANY(${node.value as string[]}))`
    case '$contains':
      return sql`${col} LIKE ${`%${likeEscape(String(node.value))}%`}`
    case '$containsi':
      return sql`${col} ILIKE ${`%${likeEscape(String(node.value))}%`}`
    case '$startsWith':
      return sql`${col} ILIKE ${`${likeEscape(String(node.value))}%`}`
    case '$endsWith':
      return sql`${col} ILIKE ${`%${likeEscape(String(node.value))}`}`
    case '$between': {
      const bounds = node.value as [string | number, string | number]
      return sql`${col} BETWEEN ${bounds[0]} AND ${bounds[1]}`
    }
    case '$notContains':
      return sql`${col} NOT LIKE ${`%${likeEscape(String(node.value))}%`}`
    case '$notContainsi':
      return sql`${col} NOT ILIKE ${`%${likeEscape(String(node.value))}%`}`
    case '$startsWithi':
      return sql`${col} ILIKE ${`${likeEscape(String(node.value))}%`}`
    case '$endsWithi':
      return sql`${col} ILIKE ${`%${likeEscape(String(node.value))}`}`
    case '$null': return sql`${col} IS NULL`
    case '$notNull': return sql`${col} IS NOT NULL`
    default:
      return sql`TRUE`
  }
}
/** Compile l'AST en condition SQL Drizzle (filtres JSONB, relations EXISTS, PostGIS $near). */
export function filterAstToSql(ast: FilterAst, fieldByName: Map<string, FieldDef>): SQL {
  switch (ast.kind) {
    case 'and':
      return sql`(${sql.join(ast.children.map((c) => filterAstToSql(c, fieldByName)), sql` AND `)})`
    case 'or':
      return sql`(${sql.join(ast.children.map((c) => filterAstToSql(c, fieldByName)), sql` OR `)})`
    case 'not':
      return sql`NOT (${filterAstToSql(ast.child, fieldByName)})`
    case 'cmp':
      return cmpSql(ast, fieldByName.get(ast.field))
    case 'search':
      return sql`(${cmsDocuments.searchVector} @@ plainto_tsquery('french', ${ast.q}) OR ${cmsDocuments.searchText} ILIKE ${`%${likeEscape(ast.q)}%`})`
    case 'near': {
      const ref = sql`ST_SetSRID(ST_MakePoint(${ast.lng}, ${ast.lat}), 4326)`
      return sql`ST_DWithin(${cmsDocuments.geom}::geography, ${ref}::geography, ${ast.radiusKm * 1000})`
    }
    case 'relation': {
      const inner = filterAstToSql(ast.child, fieldByName)
      return sql`EXISTS (
        SELECT 1 FROM ${cmsDocumentRelations} r
        JOIN ${cmsDocuments} t ON t.id = r.target_doc_id
        WHERE r.source_doc_id = ${cmsDocuments.id}
          AND r.field_name = ${ast.field}
          AND t.deleted_at IS NULL
          AND ${inner}
      )`
    }
  }
}
