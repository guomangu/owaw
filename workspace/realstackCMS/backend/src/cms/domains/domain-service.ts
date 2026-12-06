import { randomBytes } from 'node:crypto'
import { ApiError } from '../../lib/errors.js'
import type { SiteStore } from '../admin/site-store.js'
import type { TagCache } from '../cache/tag-cache.js'
import type { EventBus } from '../events/event-bus.js'
import type { DomainStore } from './domain-store.js'
import { normalizeHostname, type DomainDef, type DomainInput, type DomainRole } from './domain.types.js'
import { verifyDomainOwnership, type DnsResolver, type VerifyOptions } from './domain-verifier.js'

export interface DomainServiceDeps {
  sites: SiteStore
  domains: DomainStore
  tagCache?: TagCache
  resolver?: DnsResolver
  cnameTarget?: string
  events?: EventBus
}

export interface DnsInstructions {
  txt: { name: string; value: string }
  cname: { name: string; value: string }
}

export interface CreateDomainResult {
  domain: DomainDef
  dnsInstructions: DnsInstructions
}

/** Génère un jeton de vérification DNS (`_realstack-verify.<hôte>` en TXT). */
export function generateVerificationToken(): string {
  return `rsk_verify_${randomBytes(24).toString('base64url')}`
}

/** Crée un domaine pour un site et renvoie les instructions DNS exactes à copier. */
export async function createDomain(
  deps: DomainServiceDeps,
  siteSlug: string,
  rawInput: DomainInput,
  cnameTarget = 'cms.realstack.local'
): Promise<CreateDomainResult> {
  const site = await deps.sites.findBySlug(siteSlug)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  const hostname = normalizeHostname(rawInput.hostname)
  const token = generateVerificationToken()
  const domain = await deps.domains.create(site.id, { ...rawInput, hostname, verificationToken: token })
  await deps.tagCache?.invalidateTags(['domains', `site:${site.id}`])
  return {
    domain,
    dnsInstructions: {
      txt: { name: `_realstack-verify.${hostname}`, value: token },
      cname: { name: hostname, value: cnameTarget },
    },
  }
}

/** Lance la vérification DNS immédiate et met à jour le statut (pending/verified/failed). */
export async function verifyDomainNow(
  deps: DomainServiceDeps,
  domainId: string,
  opts: VerifyOptions = {}
): Promise<DomainDef> {
  const domain = await deps.domains.findById(domainId)
  if (!domain) throw new ApiError(404, 'DOMAIN_NOT_FOUND', 'Domaine introuvable.')
  const result = await verifyDomainOwnership(domain, { resolver: opts.resolver ?? deps.resolver, cnameTarget: opts.cnameTarget ?? deps.cnameTarget })
  const updated = await deps.domains.setDnsStatus(domain.id, result.ok ? 'verified' : 'failed', result.ok ? new Date() : null)
  if (result.ok) await deps.events?.emit({ type: 'domain.verified', siteId: domain.siteId, payload: { hostname: domain.hostname } })
  await deps.tagCache?.invalidateTags(['domains', `site:${domain.siteId}`])
  return updated
}

/** Bascule le domaine principal d'un site (transaction SQL côté store). */
export async function setPrimaryDomain(deps: DomainServiceDeps, siteId: string, domainId: string): Promise<DomainDef> {
  const domain = await deps.domains.setPrimary(siteId, domainId)
  await deps.tagCache?.invalidateTags(['domains', `site:${siteId}`])
  return domain
}
