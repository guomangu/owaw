import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import { SiteInputSchema, SitePatchSchema } from '../cms/admin/admin-schemas.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { ApiError } from '../lib/errors.js'
import { createAdminSiteThemeRouter } from './cms-admin-site-theme.js'

export interface AdminSitesDeps {
  sites: SiteStore
  authorizer?: Authorizer
}

/** Routes d'administration des sites : /api/v1/admin/sites*. */
export function createAdminSitesRouter(deps: AdminSitesDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  router.route('/', createAdminSiteThemeRouter(deps))

  router.get('/api/v1/admin/sites', async (c) => {
    await auth.authorize(c, 'site:read')
    return c.json({ items: await deps.sites.listActive() })
  })

  router.post('/api/v1/admin/sites', async (c) => {
    await auth.authorize(c, 'site:write')
    const input = SiteInputSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.sites.create(input), 201)
  })

  router.get('/api/v1/admin/sites/:siteSlug', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return c.json(site)
  })

  router.patch('/api/v1/admin/sites/:siteSlug', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const patch = SitePatchSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.sites.update(site.id, patch))
  })

  router.delete('/api/v1/admin/sites/:siteSlug', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    await deps.sites.softDelete(site.id)
    return c.json({ id: site.id, slug: site.slug, deleted: true })
  })

  return router
}
