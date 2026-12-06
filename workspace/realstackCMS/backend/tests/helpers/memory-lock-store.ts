import { ApiError } from '../../src/lib/errors.js'
import type { AcquireLockInput, DocumentLock, LockStore } from '../../src/cms/collaboration/lock-store.js'

type MemRow = DocumentLock & { siteId: string }

/** LockStore mémoire avec horloge injectable (tests de TTL/heartbeat). */
export function createMemoryLockStore(): LockStore & { rows: Map<string, MemRow> } {
  const rows = new Map<string, MemRow>()
  let seq = 0
  const toLock = (r: MemRow): DocumentLock => ({ id: r.id, docRowId: r.docRowId, userId: r.userId, displayName: r.displayName, expiresAt: r.expiresAt, createdAt: r.createdAt })
  return {
    rows,
    acquire: async (input: AcquireLockInput) => {
      const now = input.now ?? new Date()
      const cur = rows.get(input.docRowId)
      if (cur && cur.userId !== input.userId && new Date(cur.expiresAt) > now) {
        throw new ApiError(409, 'LOCK_HELD', 'Document verrouillé par un autre utilisateur.')
      }
      seq += 1
      const lock: MemRow = {
        id: `lock-${seq}`,
        docRowId: input.docRowId,
        siteId: input.siteId,
        userId: input.userId,
        displayName: input.displayName,
        expiresAt: new Date(now.getTime() + input.ttlSec * 1000).toISOString(),
        createdAt: now.toISOString(),
      }
      rows.set(input.docRowId, lock)
      return toLock(lock)
    },
    heartbeat: async (docRowId, userId, ttlSec, now) => {
      const at = now ?? new Date()
      const cur = rows.get(docRowId)
      if (!cur || cur.userId !== userId) return null
      cur.expiresAt = new Date(at.getTime() + ttlSec * 1000).toISOString()
      return toLock(cur)
    },
    release: async (docRowId, userId) => {
      const cur = rows.get(docRowId)
      if (!cur || cur.userId !== userId) return false
      rows.delete(docRowId)
      return true
    },
    getActive: async (docRowId, now) => {
      const at = now ?? new Date()
      const cur = rows.get(docRowId)
      return cur && new Date(cur.expiresAt) > at ? toLock(cur) : null
    },
    listActiveBySite: async (siteId, now) => {
      const at = now ?? new Date()
      return [...rows.values()].filter((r) => r.siteId === siteId && new Date(r.expiresAt) > at).map(toLock)
    },
    releaseForDoc: async (docRowId) => {
      rows.delete(docRowId)
    },
    purgeExpired: async (now) => {
      const at = now ?? new Date()
      let n = 0
      for (const [key, row] of rows) {
        if (new Date(row.expiresAt) <= at) {
          rows.delete(key)
          n += 1
        }
      }
      return n
    },
  }
}
