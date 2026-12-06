import { and, eq, gt, isNull, lt } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocumentLocks, cmsDocuments } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { AcquireLockInput, DocumentLock, LockStore } from './lock-store.js'

const toLock = (r: Record<string, unknown>): DocumentLock => ({
  id: String(r.id),
  docRowId: String(r.docRowId),
  userId: String(r.userId),
  displayName: String(r.displayName ?? ''),
  expiresAt: new Date(r.expiresAt as string | Date).toISOString(),
  createdAt: new Date(r.createdAt as string | Date).toISOString(),
})

/** LockStore Drizzle : un verrou actif par document, heartbeat, purge des expirés. */
export function createDrizzleLockStore(): LockStore {
  const db = () => getDb()
  return {
    acquire: async (input: AcquireLockInput) => {
      const now = input.now ?? new Date()
      const expiresAt = new Date(now.getTime() + input.ttlSec * 1000)
      const [cur] = await db().select().from(cmsDocumentLocks).where(eq(cmsDocumentLocks.docRowId, input.docRowId)).limit(1)
      if (cur && cur.userId !== input.userId && new Date(cur.expiresAt) > now) {
        throw new ApiError(409, 'LOCK_HELD', 'Document verrouillé par un autre utilisateur.')
      }
      if (cur) {
        const [row] = await db().update(cmsDocumentLocks).set({ userId: input.userId, displayName: input.displayName, expiresAt }).where(eq(cmsDocumentLocks.id, cur.id)).returning()
        return toLock(row as unknown as Record<string, unknown>)
      }
      const [row] = await db().insert(cmsDocumentLocks).values({ docRowId: input.docRowId, userId: input.userId, displayName: input.displayName, expiresAt }).returning()
      return toLock(row as unknown as Record<string, unknown>)
    },
    heartbeat: async (docRowId, userId, ttlSec, now) => {
      const at = now ?? new Date()
      const expiresAt = new Date(at.getTime() + ttlSec * 1000)
      const rows = await db().update(cmsDocumentLocks).set({ expiresAt }).where(and(eq(cmsDocumentLocks.docRowId, docRowId), eq(cmsDocumentLocks.userId, userId))).returning()
      return rows[0] ? toLock(rows[0] as unknown as Record<string, unknown>) : null
    },
    release: async (docRowId, userId) => {
      const rows = await db().delete(cmsDocumentLocks).where(and(eq(cmsDocumentLocks.docRowId, docRowId), eq(cmsDocumentLocks.userId, userId))).returning()
      return rows.length > 0
    },
    getActive: async (docRowId, now) => {
      const at = now ?? new Date()
      const rows = await db().select().from(cmsDocumentLocks).where(and(eq(cmsDocumentLocks.docRowId, docRowId), gt(cmsDocumentLocks.expiresAt, at))).limit(1)
      return rows[0] ? toLock(rows[0] as unknown as Record<string, unknown>) : null
    },
    listActiveBySite: async (siteId, now) => {
      const at = now ?? new Date()
      const rows = await db()
        .select({ lock: cmsDocumentLocks })
        .from(cmsDocumentLocks)
        .innerJoin(cmsDocuments, eq(cmsDocumentLocks.docRowId, cmsDocuments.id))
        .where(and(eq(cmsDocuments.siteId, siteId), isNull(cmsDocuments.deletedAt), gt(cmsDocumentLocks.expiresAt, at)))
      return rows.map((r) => toLock(r.lock as unknown as Record<string, unknown>))
    },
    releaseForDoc: async (docRowId) => {
      await db().delete(cmsDocumentLocks).where(eq(cmsDocumentLocks.docRowId, docRowId))
    },
    purgeExpired: async (now) => {
      const at = now ?? new Date()
      const rows = await db().delete(cmsDocumentLocks).where(lt(cmsDocumentLocks.expiresAt, at)).returning()
      return rows.length
    },
  }
}
