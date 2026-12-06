import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocumentRevisions } from '../../db/schema.js'
import { revRow } from './document-mappers.js'
import type { DocumentStore } from './document-store.types.js'

/** Écritures/lectures des révisions (Drizzle). */
export function createDrizzleRevisionWrites(): Pick<DocumentStore, 'insertRevision' | 'listRevisions' | 'findRevision'> {
  const db = () => getDb()
  return {
    insertRevision: async (rev) => {
      const [row] = await db()
        .insert(cmsDocumentRevisions)
        .values({
          docRowId: rev.docRowId,
          version: rev.version,
          status: rev.status,
          data: rev.data,
          relationsSnapshot: rev.relationsSnapshot,
          actorType: rev.actorType,
          actorId: rev.actorId,
          changeSummary: rev.changeSummary,
        })
        .returning()
      return revRow(row)
    },
    listRevisions: async (docRowId, limit) => {
      const rows = await db()
        .select()
        .from(cmsDocumentRevisions)
        .where(eq(cmsDocumentRevisions.docRowId, docRowId))
        .orderBy(sql`${cmsDocumentRevisions.createdAt} DESC`)
        .limit(limit)
      return rows.map((r) => revRow(r as unknown as Record<string, unknown>))
    },
    findRevision: async (docRowId, version) => {
      const [row] = await db()
        .select()
        .from(cmsDocumentRevisions)
        .where(and(eq(cmsDocumentRevisions.docRowId, docRowId), eq(cmsDocumentRevisions.version, version)))
        .limit(1)
      return row ? revRow(row as unknown as Record<string, unknown>) : null
    },
  }
}
