import { and, eq, ne } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsSiteDomains } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { DomainDef, DomainInput, DomainPatch, DomainRole, DnsStatus } from './domain.types.js'
import type { DomainStore } from './domain-store.js'

function rowToDef(row: typeof cmsSiteDomains.$inferSelect): DomainDef {
  return {
    id: String(row.id),
    siteId: String(row.siteId),
    hostname: row.hostname,
    role: row.role as DomainRole,
    redirectToPrimary: row.redirectToPrimary,
    verificationToken: row.verificationToken,
    dnsStatus: row.dnsStatus as DomainDef['dnsStatus'],
    tlsStatus: row.tlsStatus as DomainDef['tlsStatus'],
    verifiedAt: row.verifiedAt ? new Date(row.verifiedAt).toISOString() : null,
    lastCheckedAt: row.lastCheckedAt ? new Date(row.lastCheckedAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

/** Implémentation Drizzle/Postgres du DomainStore (bascule primary en transaction SQL). */
export function createDrizzleDomainStore(): DomainStore {
  const db = () => getDb()
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsSiteDomains).where(eq(cmsSiteDomains.siteId, siteId))
      return rows.map(rowToDef)
    },
    findByHostname: async (hostname) => {
      const [row] = await db().select().from(cmsSiteDomains).where(eq(cmsSiteDomains.hostname, hostname)).limit(1)
      return row ? rowToDef(row) : null
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsSiteDomains).where(eq(cmsSiteDomains.id, id)).limit(1)
      return row ? rowToDef(row) : null
    },
    findPrimary: async (siteId) => {
      const [row] = await db()
        .select()
        .from(cmsSiteDomains)
        .where(and(eq(cmsSiteDomains.siteId, siteId), eq(cmsSiteDomains.role, 'primary')))
        .limit(1)
      return row ? rowToDef(row) : null
    },
    create: async (siteId, input) => {
      try {
        const [row] = await db()
          .insert(cmsSiteDomains)
          .values({
            siteId,
            hostname: input.hostname,
            role: input.role ?? 'alias',
            redirectToPrimary: input.redirectToPrimary ?? false,
            verificationToken: input.verificationToken,
          })
          .returning()
        return rowToDef(row)
      } catch (error) {
        throw new ApiError(409, 'DOMAIN_CONFLICT', `Le domaine ${input.hostname} est déjà enregistré.`, error)
      }
    },
    update: async (id, patch) => {
      const [row] = await db().update(cmsSiteDomains).set(patch).where(eq(cmsSiteDomains.id, id)).returning()
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      return rowToDef(row)
    },
    setDnsStatus: async (id, status, verifiedAt) => {
      const [row] = await db()
        .update(cmsSiteDomains)
        .set({ dnsStatus: status, lastCheckedAt: new Date(), ...(verifiedAt ? { verifiedAt } : {}) })
        .where(eq(cmsSiteDomains.id, id))
        .returning()
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      return rowToDef(row)
    },
    setPrimary: async (siteId, domainId) => {
      return db().transaction(async (tx) => {
        await tx
          .update(cmsSiteDomains)
          .set({ role: 'alias' })
          .where(and(eq(cmsSiteDomains.siteId, siteId), eq(cmsSiteDomains.role, 'primary'), ne(cmsSiteDomains.id, domainId)))
        const [row] = await tx
          .update(cmsSiteDomains)
          .set({ role: 'primary' })
          .where(eq(cmsSiteDomains.id, domainId))
          .returning()
        if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
        return rowToDef(row)
      })
    },
    delete: async (id) => {
      const [row] = await db().delete(cmsSiteDomains).where(eq(cmsSiteDomains.id, id)).returning()
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
    },
  }
}
