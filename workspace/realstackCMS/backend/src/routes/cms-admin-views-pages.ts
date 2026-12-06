import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { ViewStore } from '../cms/views/view-repo.js'
import type { PageStore } from '../cms/pages/page-repo.js'
import { PageInputSchema, ViewInputSchema } from '../cms/presentation-schemas.js'
import { ApiError } from '../lib/errors.js'
import { siteIdOf } from './cms-helpers.js'

export interface AdminViewsPagesDeps {
  sites: SiteStore
  views: ViewStore
  pages: PageStore
  authorizer?: Authorizer
}

/** CRUD admin des vues d\u00e9claratives et des pages. */
export function createAdminViewsPagesRouter(deps: AdminViewsPagesDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const base = '/api/v1/admin/sites/:siteSlug'

  router.get(`${base}/views`, async (c) => {
    await auth.authorize(c, 'views:read')
    return c.json({ items: await deps.views.listBySite(await siteIdOf(deps.sites, c)) })
  })

  router.post(`${base}/views`, async (c) => {
    await auth.authorize(c, 'views:write')
    const sid = await siteIdOf(deps.sites, c)
    const input = ViewInputSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.views.upsert(sid, input as never), 201)
  })

  router.get(`${base}/views/:viewUid`, async (c) => {
    await auth.authorize(c, 'views:read')
    const found = await deps.views.findByUid(await siteIdOf(deps.sites, c), c.req.param('viewUid'))
    if (!found) throw new ApiError(404, 'VIEW_NOT_FOUND', 'Vue introuvable.')
    return c.json(found)
  })

  router.delete(`${base}/views/:viewUid`, async (c) => {
    await auth.authorize(c, 'views:write')
    const sid = await siteIdOf(deps.sites, c)
    await deps.views.softDelete(sid, c.req.param('viewUid'))
    return c.json({ uid: c.req.param('viewUid'), deleted: true })
  })

  router.get(`${base}/pages`, async (c) => {
    await auth.authorize(c, 'pages:read')
    return c.json({ items: await deps.pages.listBySite(await siteIdOf(deps.sites, c)) })
  })

  router.post(`${base}/pages`, async (c) => {
    await auth.authorize(c, 'pages:write')
    const sid = await siteIdOf(deps.sites, c)
    const input = PageInputSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.pages.upsert(sid, null, input as never), 201)
  })

  router.patch(`${base}/pages/:pageId`, async (c) => {
    await auth.authorize(c, 'pages:write')
    const sid = await siteIdOf(deps.sites, c), id = c.req.param('pageId')
    const current = await deps.pages.findById(id)
    if (!current || current.siteId !== sid) throw new ApiError(404, 'PAGE_NOT_FOUND', 'Page introuvable.')
    return c.json(await deps.pages.upsert(sid, id, { ...current, ...await c.req.json() }))
  })

  router.delete(`${base}/pages/:pageId`, async (c) => {
    await auth.authorize(c, 'pages:write')
    const sid = await siteIdOf(deps.sites, c)
    await deps.pages.softDelete(sid, c.req.param('pageId'))
    return c.json({ id: c.req.param('pageId'), deleted: true })
  })

  return router
}
