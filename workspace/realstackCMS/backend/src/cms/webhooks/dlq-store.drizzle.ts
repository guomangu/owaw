import { and, desc, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDlq } from '../../db/schema/dlq.js'
import type { DlqEntry, DlqInput, DlqStore } from './dlq-store.js'

const toEntry = (row: typeof cmsDlq.$inferSelect): DlqEntry => ({
  id: row.id,
  siteId: row.siteId,
  kind: row.kind as DlqEntry['kind'],
  refId: row.refId,
  eventType: row.eventType,
  payload: (row.payload ?? {}) as Record<string, unknown>,
  attempts: row.attempts,
  lastError: row.lastError,
  status: row.status as DlqEntry['status'],
  failedAt: row.failedAt.toISOString(),
  replayedAt: row.replayedAt ? row.replayedAt.toISOString() : null,
})

/** DlqStore Drizzle/Postgres (table cms_dlq, migration 0012). */
export function createDrizzleDlqStore(): DlqStore {
  const db = () => getDb()
  return {
    record: async (input: DlqInput) => {
      const [row] = await db()
        .insert(cmsDlq)
        .values({
          siteId: input.siteId ?? null,
          kind: input.kind,
          refId: input.refId,
          eventType: input.eventType ?? null,
          payload: input.payload,
          attempts: input.attempts,
          lastError: input.lastError ?? null,
        })
        .returning()
      return toEntry(row)
    },
    listBySite: async (siteId, status) => {
      const cond = status ? and(eq(cmsDlq.siteId, siteId), eq(cmsDlq.status, status)) : eq(cmsDlq.siteId, siteId)
      const rows = await db().select().from(cmsDlq).where(cond).orderBy(desc(cmsDlq.failedAt)).limit(200)
      return rows.map(toEntry)
    },
    get: async (id) => {
      const [row] = await db().select().from(cmsDlq).where(eq(cmsDlq.id, id)).limit(1)
      return row ? toEntry(row) : null
    },
    markReplayed: async (id) => {
      await db().update(cmsDlq).set({ status: 'replayed', replayedAt: new Date() }).where(eq(cmsDlq.id, id))
    },
    remove: async (id) => {
      await db().delete(cmsDlq).where(eq(cmsDlq.id, id))
    },
  }
}
