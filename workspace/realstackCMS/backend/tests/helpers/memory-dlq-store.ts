import { randomUUID } from 'node:crypto'
import type { DlqEntry, DlqInput, DlqStore } from '../../src/cms/webhooks/dlq-store.js'

/** DlqStore mémoire pour tests (avec état exposé). */
export function createMemoryDlqStore(): DlqStore & { rows: Map<string, DlqEntry> } {
  const rows = new Map<string, DlqEntry>()
  return {
    rows,
    record: async (input: DlqInput) => {
      const entry: DlqEntry = {
        id: randomUUID(),
        siteId: input.siteId ?? null,
        kind: input.kind,
        refId: input.refId,
        eventType: input.eventType ?? null,
        payload: input.payload,
        attempts: input.attempts,
        lastError: input.lastError ?? null,
        status: 'failed',
        failedAt: new Date().toISOString(),
        replayedAt: null,
      }
      rows.set(entry.id, entry)
      return { ...entry }
    },
    listBySite: async (siteId, status) =>
      [...rows.values()].filter((r) => r.siteId === siteId && (!status || r.status === status)).map((r) => ({ ...r })),
    get: async (id) => {
      const row = rows.get(id)
      return row ? { ...row } : null
    },
    markReplayed: async (id) => {
      const row = rows.get(id)
      if (row) {
        row.status = 'replayed'
        row.replayedAt = new Date().toISOString()
      }
    },
    remove: async (id) => {
      rows.delete(id)
    },
  }
}
