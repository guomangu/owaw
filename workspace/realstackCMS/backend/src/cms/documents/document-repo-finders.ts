import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocumentRelations, cmsDocuments } from '../../db/schema.js'
import { docRow, relRow } from './document-mappers.js'
import type { DocumentRow, DocumentStore, RelationRow } from './document-store.types.js'

/** Lectures unitaires et par lots du DocumentStore (Drizzle). */
export function createDrizzleDocumentFinders(): Pick<
  DocumentStore,
  'findByIdOrSlug' | 'findByExternal' | 'docsByIds' | 'relationsForSources' | 'relationsForDoc' | 'relationsForTarget'
> {
  const db = () => getDb()
  const mapRel = (r: unknown) => relRow(r as Record<string, unknown>)
  return {
    findByIdOrSlug: async (siteId, entityUid, idOrSlug, locale) => {
      const conditions = [
        eq(cmsDocuments.siteId, siteId),
        eq(cmsDocuments.entityUid, entityUid),
        isNull(cmsDocuments.deletedAt),
        sql2(idOrSlug),
      ]
      if (locale) conditions.push(eq(cmsDocuments.locale, locale))
      const [row] = await db().select().from(cmsDocuments).where(and(...conditions)).limit(1)
      return row ? docRow(row) : null
    },
    findByExternal: async (siteId, entityUid, source, externalId) => {
      const [row] = await db()
        .select()
        .from(cmsDocuments)
        .where(
          and(
            eq(cmsDocuments.siteId, siteId),
            eq(cmsDocuments.entityUid, entityUid),
            eq(cmsDocuments.externalSource, source),
            eq(cmsDocuments.externalId, externalId),
            isNull(cmsDocuments.deletedAt)
          )
        )
        .limit(1)
      return row ? docRow(row) : null
    },
    docsByIds: async (ids) => {
      if (ids.length === 0) return []
      const rows = await db().select().from(cmsDocuments).where(and(inArray(cmsDocuments.id, ids), isNull(cmsDocuments.deletedAt)))
      return rows.map((r) => docRow(r)) as DocumentRow[]
    },
    relationsForSources: async (sourceDocIds, fieldNames) => {
      if (sourceDocIds.length === 0) return []
      const conditions = [inArray(cmsDocumentRelations.sourceDocId, sourceDocIds)]
      if (fieldNames && fieldNames.length > 0) conditions.push(inArray(cmsDocumentRelations.fieldName, fieldNames))
      const rows = await db().select().from(cmsDocumentRelations).where(and(...conditions))
      return rows.map(mapRel) as RelationRow[]
    },
    relationsForDoc: async (docId) => {
      const rows = await db().select().from(cmsDocumentRelations).where(eq(cmsDocumentRelations.sourceDocId, docId))
      return rows.map(mapRel)
    },
    relationsForTarget: async (docId) => {
      const rows = await db().select().from(cmsDocumentRelations).where(eq(cmsDocumentRelations.targetDocId, docId))
      return rows.map(mapRel)
    },
  }
}

function sql2(idOrSlug: string) {
  return sql`(${cmsDocuments.id}::text = ${idOrSlug} OR ${cmsDocuments.slug} = ${idOrSlug})`
}
