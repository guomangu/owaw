import { eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocumentRelations } from '../../db/schema.js'
import type { DocumentStore } from './document-store.types.js'

/** Écritures des relations (Drizzle). */
export function createDrizzleRelationWrites(): Pick<DocumentStore, 'replaceRelations' | 'upsertRelation'> {
  const db = () => getDb()
  return {
    replaceRelations: async (docId, entries) => {
      await db().delete(cmsDocumentRelations).where(eq(cmsDocumentRelations.sourceDocId, docId))
      if (entries.length === 0) return
      await db()
        .insert(cmsDocumentRelations)
        .values(
          entries.map((e) => ({
            siteId: sql`(SELECT site_id FROM cms_documents WHERE id = ${docId})`,
            sourceDocId: docId,
            sourceEntityUid: sql`(SELECT entity_uid FROM cms_documents WHERE id = ${docId})`,
            fieldName: e.fieldName,
            targetDocId: e.targetDocId,
            targetEntityUid: sql`(SELECT entity_uid FROM cms_documents WHERE id = ${e.targetDocId})`,
            position: e.position,
          }))
        )
        .onConflictDoNothing()
    },
    upsertRelation: async (entry) => {
      await db()
        .insert(cmsDocumentRelations)
        .values({
          siteId: sql`(SELECT site_id FROM cms_documents WHERE id = ${entry.sourceDocId})`,
          sourceDocId: entry.sourceDocId,
          sourceEntityUid: entry.sourceEntityUid,
          fieldName: entry.fieldName,
          targetDocId: entry.targetDocId,
          targetEntityUid: entry.targetEntityUid,
          position: entry.position,
        })
        .onConflictDoNothing()
    },
  }
}
