import { and, count, eq, gte, lte, desc } from 'drizzle-orm'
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
  query: (siteId: string, filters: AuditFilters) => Promise<{ items: AuditEntry[]; total: number }>
}

export interface AuditFilters { action?: string; actorId?: string; resourceType?: string; from?: Date; to?: Date; limit?: number; offset?: number }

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
    query: async (siteId, f) => {
      const where = and(eq(cmsAuditLogs.siteId, siteId), ...(f.action ? [eq(cmsAuditLogs.action, f.action)] : []), ...(f.actorId ? [eq(cmsAuditLogs.actorId, f.actorId)] : []), ...(f.resourceType ? [eq(cmsAuditLogs.resourceType, f.resourceType)] : []), ...(f.from ? [gte(cmsAuditLogs.createdAt, f.from)] : []), ...(f.to ? [lte(cmsAuditLogs.createdAt, f.to)] : []))
      const [total] = await getDb().select({ total: count() }).from(cmsAuditLogs).where(where)
      const rows = await getDb().select().from(cmsAuditLogs).where(where).orderBy(desc(cmsAuditLogs.createdAt)).limit(Math.min(f.limit ?? 100, 500)).offset(f.offset ?? 0)
      return { total: Number(total?.total ?? 0), items: rows.map((r) => ({ siteId: r.siteId, actorType: r.actorType as AuditEntry['actorType'], actorId: r.actorId, action: r.action, resourceType: r.resourceType, resourceId: r.resourceId, diffSummary: r.diffSummary as Record<string, unknown>, requestId: r.requestId })) }
    },
  }
}

