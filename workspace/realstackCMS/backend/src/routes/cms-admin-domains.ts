import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { DomainInputSchema, DomainPatchSchema } from '../cms/domains/domain.types.js'
import type { DomainServiceDeps } from '../cms/domains/domain-service.js'
import { createDomain, setPrimaryDomain, verifyDomainNow } from '../cms/domains/domain-service.js'
import { ApiError } from '../lib/errors.js'

export interface AdminDomainsDeps extends DomainServiceDeps {
  authorizer?: Authorizer
}

/** Routes admin des domaines : /api/v1/admin/sites/:siteSlug/domains*. */
export function createAdminDomainsRouter(deps: AdminDomainsDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  const siteOr404 = async (slug: string) => {
    const site = await deps.sites.findBySlug(slug)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site
  }

  router.get('/api/v1/admin/sites/:siteSlug/domains', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOr404(c.req.param('siteSlug'))
    return c.json({ items: await deps.domains.listBySite(site.id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/domains', async (c) => {
    await auth.authorize(c, 'site:write')
    const input = DomainInputSchema.parse(await c.req.json().catch(() => ({})))
    const result = await createDomain(deps, c.req.param('siteSlug'), input)
    return c.json(result, 201)
  })

  router.post('/api/v1/admin/sites/:siteSlug/domains/:domainId/verify', async (c) => {
    await auth.authorize(c, 'site:write')
    const updated = await verifyDomainNow(deps, c.req.param('domainId'))
    return c.json(updated)
  })

  router.patch('/api/v1/admin/sites/:siteSlug/domains/:domainId', async (c) => {
    await auth.authorize(c, 'site:write')
    const patch = DomainPatchSchema.parse(await c.req.json().catch(() => ({})))
    const updated = await deps.domains.update(c.req.param('domainId'), patch)
    return c.json(updated)
  })

  router.patch('/api/v1/admin/sites/:siteSlug/domains/:domainId/primary', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(c.req.param('siteSlug'))
    return c.json(await setPrimaryDomain(deps, site.id, c.req.param('domainId')))
  })

  router.delete('/api/v1/admin/sites/:siteSlug/domains/:domainId', async (c) => {
    await auth.authorize(c, 'site:write')
    await deps.domains.delete(c.req.param('domainId'))
    await deps.tagCache?.invalidateTags(['domains'])
    return c.json({ deleted: true })
  })

  return router
}
