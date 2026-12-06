import { eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocuments } from '../../db/schema.js'
import { docRow } from './document-mappers.js'
import type { DocumentStore, NewDocumentRow } from './document-store.types.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** author_id est un uuid en base : un id d'acteur non-uuid (ex. 'integration') devient null. */
const asUuidOrNull = (value: string | null | undefined): string | null => (value && UUID_RE.test(value) ? value : null)

/** Impl\u00e9mentation Drizzle des \u00e9critures : documents, relations, r\u00e9visions. */
export function createDrizzleDocumentWrites(): Pick<DocumentStore, 'insertDocument' | 'updateDocument' | 'softDeleteDocument'> {
  const db = () => getDb()

  return {
    insertDocument: async (row: NewDocumentRow) => {
      const [inserted] = await db()
        .insert(cmsDocuments)
        .values({
          documentId: row.documentId,
          siteId: row.siteId,
          entityTypeId: row.entityTypeId,
          entityUid: row.entityUid,
          slug: row.slug,
          locale: row.locale,
          status: row.status,
          data: row.data,
          searchText: row.searchText,
          searchVector: sql`to_tsvector('french', ${row.searchText})`,
          latitude: row.latitude,
          longitude: row.longitude,
          geom:
            row.latitude != null && row.longitude != null
              ? sql`ST_SetSRID(ST_MakePoint(${row.longitude}, ${row.latitude}), 4326)`
              : null,
          externalSource: row.externalSource,
          externalId: row.externalId,
          authorId: asUuidOrNull(row.authorId),
          publishedAt: row.publishedAt as Date | null,
          firstPublishedAt: row.firstPublishedAt as Date | null,
          scheduledAt: row.scheduledAt as Date | null,
          scheduledUnpublishAt: row.scheduledUnpublishAt as Date | null,
          version: row.version,
        })
        .returning()
      return docRow(inserted)
    },
    updateDocument: async (id, patch) => {
      const values: Record<string, unknown> = { ...patch, updatedAt: new Date() }
      if (patch.searchText !== undefined) values.searchVector = sql`to_tsvector('french', ${patch.searchText})`
      if (patch.latitude !== undefined || patch.longitude !== undefined) {
        values.geom = sql`ST_SetSRID(ST_MakePoint(COALESCE(${patch.longitude}, ${cmsDocuments.longitude}), COALESCE(${patch.latitude}, ${cmsDocuments.latitude})), 4326)`
      }
      const [row] = await db().update(cmsDocuments).set(values).where(eq(cmsDocuments.id, id)).returning()
      return row ? docRow(row) : null
    },
    softDeleteDocument: async (id) => {
      const [row] = await db()
        .update(cmsDocuments)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(eq(cmsDocuments.id, id))
        .returning()
      return row ? docRow(row) : null
    },
  }
}
