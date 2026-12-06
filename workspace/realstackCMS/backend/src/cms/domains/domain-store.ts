import type { DomainDef, DomainInput, DomainPatch, DnsStatus } from './domain.types.js'

/** Port d'accès aux domaines de sites (implémentation Drizzle injectable pour les tests). */
export interface DomainStore {
  listBySite: (siteId: string) => Promise<DomainDef[]>
  findByHostname: (hostname: string) => Promise<DomainDef | null>
  findById: (id: string) => Promise<DomainDef | null>
  findPrimary: (siteId: string) => Promise<DomainDef | null>
  create: (siteId: string, input: DomainInput & { verificationToken: string }) => Promise<DomainDef>
  update: (id: string, patch: DomainPatch) => Promise<DomainDef>
  setDnsStatus: (id: string, status: DnsStatus, verifiedAt: Date | null) => Promise<DomainDef>
  setPrimary: (siteId: string, domainId: string) => Promise<DomainDef>
  delete: (id: string) => Promise<void>
}
