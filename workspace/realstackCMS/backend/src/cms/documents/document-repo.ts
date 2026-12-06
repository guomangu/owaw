import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocuments } from '../../db/schema.js'
import type { FieldDef } from '../registry/registry.types.js'
import { docRow } from './document-mappers.js'
import { filterAstToSql } from './filter-sql.js'
import type { DocumentRow, DocumentStore, QueryParams } from './document-store.types.js'
import type { SortClause } from './sort-pagination.js'

const SYSTEM_ORDER: Record<string, SQL> = {
  id: sql`${cmsDocuments.id}`,
  createdAt: sql`${cmsDocuments.createdAt}`,
  updatedAt: sql`${cmsDocuments.updatedAt}`,
  publishedAt: sql`${cmsDocuments.publishedAt}`,
  slug: sql`${cmsDocuments.slug}`,
  status: sql`${cmsDocuments.status}`,
  version: sql`${cmsDocuments.version}`,
}

function orderBy(sort: SortClause[], fieldByName: Map<string, FieldDef>): SQL[] {
  return sort.map((clause) => {
    const base = SYSTEM_ORDER[clause.field] ?? sql`${cmsDocuments.data}->>${clause.field}`
    const numeric = fieldByName.get(clause.field)?.fieldType
    const col = numeric === 'number' || numeric === 'integer' ? sql`(${base})::double precision` : base
    return clause.dir === 'asc' ? asc(col) : desc(col)
  })
}

/** Lecture pagin\u00e9e des documents : filtres SQL (JSONB/PostGIS), tri s\u00e9curis\u00e9, limit/offset. */
export async function queryDocuments(params: QueryParams): Promise<{ items: DocumentRow[]; total: number }> {
  const conditions: SQL[] = [
    eq(cmsDocuments.siteId, params.siteId),
    eq(cmsDocuments.entityUid, params.entityUid),
    isNull(cmsDocuments.deletedAt),
  ]
  if (params.status && params.status !== 'all') conditions.push(eq(cmsDocuments.status, params.status))
  if (params.locale && params.locale !== '*') conditions.push(eq(cmsDocuments.locale, params.locale))
  if (params.ast) conditions.push(filterAstToSql(params.ast, params.fieldByName))
  if (params.q) {
    conditions.push(sql`(${cmsDocuments.searchVector} @@ plainto_tsquery('french', ${params.q}) OR ${cmsDocuments.searchText} ILIKE ${`%${params.q}%`})`)
  }
  let distance: SQL | null = null
  if (params.near) {
    const ref = sql`ST_SetSRID(ST_MakePoint(${params.near.lng}, ${params.near.lat}), 4326)`
    conditions.push(sql`ST_DWithin(${cmsDocuments.geom}::geography, ${ref}::geography, ${params.near.radiusKm * 1000})`)
    distance = sql<number>`ROUND(ST_DistanceSphere(${cmsDocuments.geom}, ${ref}))::double precision`
  }
  const where = and(...conditions)
  const order = params.near
    ? [sql`ST_DistanceSphere(${cmsDocuments.geom}, ST_SetSRID(ST_MakePoint(${params.near!.lng}, ${params.near!.lat}), 4326)) ASC`]
    : orderBy(params.sort, params.fieldByName)
  const rows = await getDb()
    .select(distance ? { doc: cmsDocuments, distanceMeters: distance } : { doc: cmsDocuments })
    .from(cmsDocuments)
    .where(where)
    .orderBy(...order)
    .limit(params.limit)
    .offset(params.offset)
  const countRows = await getDb().select({ count: sql<number>`count(*)::int` }).from(cmsDocuments).where(where)
  const items = rows.map((r) => docRow('doc' in r ? (r as { doc: Record<string, unknown> }).doc : (r as Record<string, unknown>)))
  return { items, total: countRows[0]?.count ?? 0 }
}

export type { DocumentStore }
