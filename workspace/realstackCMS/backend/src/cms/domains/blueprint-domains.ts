import { normalizeHostname, type DomainRole } from './domain.types.js'
import type { TagCache } from '../cache/tag-cache.js'
import type { DomainStore } from './domain-store.js'
import { generateVerificationToken } from './domain-service.js'


export interface BlueprintDomainInput {
  hostname: string
  role?: DomainRole
  redirectToPrimary?: boolean
}

interface BlueprintLikeSite {
  domains?: BlueprintDomainInput[]
}
interface BlueprintLike {
  site?: BlueprintLikeSite
}

/** Crée les domaines déclarés dans un blueprint (étape A), idempotent par hostname. */
export async function applyBlueprintDomains(
  deps: { domains?: DomainStore; tagCache?: TagCache },
  siteId: string,
  bp?: BlueprintLike
): Promise<void> {
  if (!deps.domains) return
  const list = bp?.site?.domains ?? []
  for (const d of list) {
    const hostname = normalizeHostname(d.hostname)
    if (!(await deps.domains.findByHostname(hostname))) {
      await deps.domains.create(siteId, {
        hostname,
        role: d.role ?? 'alias',
        redirectToPrimary: d.redirectToPrimary ?? false,
        verificationToken: generateVerificationToken(),
      })
    }
  }
  if (list.length > 0) await deps.tagCache?.invalidateTags(['domains', `site:${siteId}`])
}
