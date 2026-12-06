import { eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsAuditLogs } from '../../db/schema.js'

export interface AuditEntry {
  siteId?: string | null
  actorType: 'user' | 'ai' | 'harvester' | 'system'
  actorId?: string | null
  action: string
  resourceType: string
  resourceId: string
  diffSummary?: Record<string, unknown>
  requestId?: string | null
}

export interface AuditStore {
  log: (entry: AuditEntry) => Promise<void>
  listRecent: (siteId: string, limit: number) => Promise<AuditEntry[]>
}

/** AuditStore Drizzle (journal immuable cms_audit_logs). */
export function createDrizzleAuditStore(): AuditStore {
  return {
    log: async (entry) => {
      await getDb().insert(cmsAuditLogs).values({
        siteId: entry.siteId ?? null,
        actorType: entry.actorType,
        actorId: entry.actorId ?? null,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        diffSummary: entry.diffSummary ?? {},
        requestId: entry.requestId ?? null,
      })
    },
    listRecent: async (siteId, limit) => {
      const rows = await getDb()
        .select()
        .from(cmsAuditLogs)
        .where(eq(cmsAuditLogs.siteId, siteId))
        .orderBy(cmsAuditLogs.createdAt)
        .limit(limit)
      return rows.map((r) => ({
        siteId: r.siteId ?? null,
        actorType: r.actorType as AuditEntry['actorType'],
        actorId: r.actorId,
        action: r.action,
        resourceType: r.resourceType,
        resourceId: r.resourceId,
        diffSummary: (r.diffSummary ?? {}) as Record<string, unknown>,
        requestId: r.requestId,
      }))
    },
  }
}

