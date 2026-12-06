import { randomUUID } from 'node:crypto'
import type { DomainStore } from '../../src/cms/domains/domain-store.js'
import type { DomainDef, DomainInput, DomainPatch, DomainRole, DnsStatus } from '../../src/cms/domains/domain.types.js'
import { ApiError } from '../../src/lib/errors.js'

/** DomainStore en mémoire pour les tests (aucune DB). */
export function createMemoryDomainStore(): DomainStore & { rows: DomainDef[] } {
  const rows: DomainDef[] = []
  const toDef = (r: DomainDef): DomainDef => ({ ...r })
  return {
    rows,
    listBySite: async (siteId) => rows.filter((r) => r.siteId === siteId).map(toDef),
    findByHostname: async (hostname) => rows.find((r) => r.hostname === hostname) ?? null,
    findById: async (id) => rows.find((r) => r.id === id) ?? null,
    findPrimary: async (siteId) => rows.find((r) => r.siteId === siteId && r.role === 'primary') ?? null,
    create: async (siteId, input: DomainInput & { verificationToken: string }) => {
      if (rows.some((r) => r.hostname === input.hostname)) {
        throw new ApiError(409, 'DOMAIN_CONFLICT', `Le domaine ${input.hostname} est déjà enregistré.`)
      }
      const row: DomainDef = {
        id: randomUUID(),
        siteId,
        hostname: input.hostname,
        role: (input.role ?? 'alias') as DomainRole,
        redirectToPrimary: input.redirectToPrimary ?? false,
        verificationToken: input.verificationToken,
        dnsStatus: 'pending',
        tlsStatus: 'pending',
        verifiedAt: null,
        lastCheckedAt: null,
        createdAt: new Date().toISOString(),
      }
      rows.push(row)
      return toDef(row)
    },
    update: async (id, patch: DomainPatch) => {
      const row = rows.find((r) => r.id === id)
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      Object.assign(row, patch)
      return toDef(row)
    },
    setDnsStatus: async (id, status: DnsStatus, verifiedAt: Date | null) => {
      const row = rows.find((r) => r.id === id)
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      row.dnsStatus = status
      row.lastCheckedAt = new Date().toISOString()
      if (verifiedAt) row.verifiedAt = verifiedAt.toISOString()
      return toDef(row)
    },
    setPrimary: async (siteId, domainId) => {
      for (const r of rows) if (r.siteId === siteId && r.role === 'primary') r.role = 'alias'
      const row = rows.find((r) => r.id === domainId)
      if (!row) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      row.role = 'primary'
      return toDef(row)
    },
    delete: async (id) => {
      const idx = rows.findIndex((r) => r.id === id)
      if (idx < 0) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
      rows.splice(idx, 1)
    },
  }
}
