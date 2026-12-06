import type { Context, Next } from 'hono'
import type { DomainRole } from './domain.types.js'
import { normalizeHostnameSafe } from './domain.types.js'
import type { DomainStore } from './domain-store.js'

export interface ResolvedDomain {
  siteId: string
  domainId: string
  role: DomainRole
  hostname: string
  redirectToPrimary: boolean
}

// Stockage par requête (évite toute friction de variance sur les génériques Hono).
const resolvedByRequest = new WeakMap<Request, ResolvedDomain>()

/**
 * Middleware `Host` -> domaine -> site : résout `Host`/`X-Forwarded-Host`, mémorise
 * le domaine résolu pour la requête et renvoie une 301 vers le domaine primary
 * si `redirect_to_primary` est actif (chemin + query conservés).
 */
export function createDomainResolverMiddleware(deps: { domains: DomainStore }) {
  return async function domainResolver(c: Context, next: Next): Promise<Response | void> {
    const raw = c.req.header('x-forwarded-host') ?? c.req.header('host')
    const host = normalizeHostnameSafe(raw)
    if (host) {
      const domain = await deps.domains.findByHostname(host)
      if (domain) {
        const resolved: ResolvedDomain = {
          siteId: domain.siteId,
          domainId: domain.id,
          role: domain.role,
          hostname: domain.hostname,
          redirectToPrimary: domain.redirectToPrimary,
        }
        resolvedByRequest.set(c.req.raw, resolved)
        c.header('x-resolved-site-id', domain.siteId)
        if (domain.role !== 'primary' && domain.redirectToPrimary) {
          const primary = await deps.domains.findPrimary(domain.siteId)
          if (primary && primary.hostname !== host) {
            const url = new URL(c.req.url)
            url.protocol = 'https:'
            url.host = primary.hostname
            return c.redirect(url.toString(), 301)
          }
        }
      }
    }
    await next()
  }
}

/** Domaine résolu pour la requête courante (middleware exécuté avant), sinon undefined. */
export function resolvedDomainOf(c: Context): ResolvedDomain | undefined {
  return resolvedByRequest.get(c.req.raw)
}

/** Origine du site résolu (`https://<hôte>`) pour autoriser le CORS dynamique, sinon null. */
export function siteOriginOf(c: Context): string | null {
  const domain = resolvedDomainOf(c)
  return domain ? `https://${domain.hostname}` : null
}
