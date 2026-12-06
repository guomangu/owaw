import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { cmsDocumentRelations, cmsDocuments } from '../db/schema.js'
import type { CmsSinkInput, CmsSinkStore } from './cms-sink.js'

/** Impl\u00e9mentation Drizzle du CmsSinkStore (upsert sur l'index partiel externe). */
export function createDrizzleCmsSinkStore(): CmsSinkStore {
  const db = () => getDb()
  return {
    findByExternal: async (input) => {
      const [row] = await db()
        .select({ id: cmsDocuments.id })
        .from(cmsDocuments)
        .where(
          and(
            eq(cmsDocuments.siteId, input.siteId),
            eq(cmsDocuments.entityUid, input.entityUid),
            eq(cmsDocuments.externalSource, input.externalSource),
            eq(cmsDocuments.externalId, input.externalId),
            isNull(cmsDocuments.deletedAt)
          )
        )
        .limit(1)
      return row ?? null
    },
    insertDoc: async (input) => {
      const [row] = await db()
        .insert(cmsDocuments)
        .values({
          documentId: input.documentId,
          siteId: input.siteId,
          entityTypeId: sql`(SELECT id FROM cms_entity_types WHERE site_id = ${input.siteId} AND uid = ${input.entityUid} AND deleted_at IS NULL)`,
          entityUid: input.entityUid,
          slug: input.slug ?? null,
          locale: input.locale ?? 'fr',
          status: input.status ?? 'published',
          data: input.data,
          searchText: input.searchText ?? '',
          searchVector: sql`to_tsvector('french', ${input.searchText ?? ''})`,
          externalSource: input.externalSource,
          externalId: input.externalId,
        })
        .returning({ id: cmsDocuments.id })
      return row
    },
    updateDoc: async (id, input) => {
      await db()
        .update(cmsDocuments)
        .set({ ...input, updatedAt: new Date(), searchVector: sql`to_tsvector('french', ${input.searchText ?? ''})` })
        .where(eq(cmsDocuments.id, id))
    },
    link: async (entry) => {
      await db()
        .insert(cmsDocumentRelations)
        .values({
          siteId: sql`(SELECT site_id FROM cms_documents WHERE id = ${entry.sourceDocId})`,
          sourceDocId: entry.sourceDocId,
          sourceEntityUid: sql`(SELECT entity_uid FROM cms_documents WHERE id = ${entry.sourceDocId})`,
          fieldName: entry.fieldName,
          targetDocId: entry.targetDocId,
          targetEntityUid: sql`(SELECT entity_uid FROM cms_documents WHERE id = ${entry.targetDocId})`,
          position: entry.position,
        })
        .onConflictDoNothing()
    },
  }
}
