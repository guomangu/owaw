import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer } from '../cms/auth/authorizer.js'
import { publishRelease, rollbackRelease, snapshotOfDoc } from '../cms/releases/release-service.js'
import { ItemInputSchema, ReleaseInputSchema, publishReleaseBundle, siteOr404, type ReleasesDeps } from './cms-releases-helpers.js'

/** Releases de contenu (D11) : CRUD, ajout de documents (snapshot), publish/rollback atomiques, planification. */
export function createReleasesRouter(deps: ReleasesDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const serviceDeps = { releases: deps.releases, docStore: deps.docStore, tagCache: deps.tagCache, events: deps.events, tx: deps.tx }

  router.get('/api/v1/admin/sites/:siteSlug/releases', async (c) => {
    await auth.authorize(c, 'content:read')
    return c.json({ items: await deps.releases.listBySite((await siteOr404(deps, c)).id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/releases', async (c) => {
    await auth.authorize(c, 'content:write')
    const site = await siteOr404(deps, c)
    const input = ReleaseInputSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.releases.create(site.id, { ...input, createdBy: 'studio' }), 201)
  })

  router.get('/api/v1/admin/sites/:siteSlug/releases/:id', async (c) => {
    await auth.authorize(c, 'content:read')
    const release = await deps.releases.get(c.req.param('id') as string)
    if (!release) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
    return c.json({ release, items: await deps.releases.listItems(release.id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/releases/:id/items', async (c) => {
    await auth.authorize(c, 'content:write')
    const site = await siteOr404(deps, c)
    const release = await deps.releases.get(c.req.param('id') as string)
    if (!release || release.siteId !== site.id) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
    const input = ItemInputSchema.parse(await c.req.json().catch(() => ({})))
    if ('pageId' in input) {
      if (!deps.pageReleases) throw new ApiError(501, 'PAGE_RELEASES_UNAVAILABLE', 'Pages en release indisponibles.')
      const snapshot = await deps.pageReleases.snapshot(site.id, input.pageId)
      return c.json(await deps.pageReleases.addItem(release.id, { pageId: input.pageId, snapshot }), 201)
    }
    const snapshot = await snapshotOfDoc(deps.docStore, input.docRowId)
    return c.json(await deps.releases.addItem(release.id, { docRowId: input.docRowId, entityUid: input.entityUid, snapshot }), 201)
  })

  router.delete('/api/v1/admin/sites/:siteSlug/releases/:id/items/:itemId', async (c) => {
    await auth.authorize(c, 'content:write')
    await deps.releases.removeItem(c.req.param('itemId') as string)
    return c.json({ deleted: true })
  })

  router.post('/api/v1/admin/sites/:siteSlug/releases/:id/publish', async (c) => {
    await auth.authorize(c, 'content:write')
    const site = await siteOr404(deps, c), releaseId = c.req.param('id') as string
    const release = await deps.releases.get(releaseId)
    if (!release || release.siteId !== site.id) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
    const publishDocs = () => publishRelease(deps.pageReleases ? { ...serviceDeps, tx: undefined } : serviceDeps, releaseId)
    return c.json(await publishReleaseBundle(deps, releaseId, publishDocs))
  })

  router.post('/api/v1/admin/sites/:siteSlug/releases/:id/rollback', async (c) => {
    await auth.authorize(c, 'content:write')
    return c.json({ release: await rollbackRelease(serviceDeps, c.req.param('id') as string) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/releases/:id/schedule', async (c) => {
    await auth.authorize(c, 'content:write')
    const body = z.object({ scheduledAt: z.string() }).parse(await c.req.json().catch(() => ({})))
    const at = new Date(body.scheduledAt)
    const release = await deps.releases.get(c.req.param('id') as string)
    if (!release) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
    await deps.releases.setStatus(release.id, 'scheduled', { scheduledAt: at.toISOString() })
    await deps.enqueue?.('cms-scheduled-publish', 'release.publish', { releaseId: release.id, siteId: release.siteId }, { jobId: `release-${release.id}`, delay: Math.max(at.getTime() - Date.now(), 0) })
    return c.json({ scheduled: true, scheduledAt: at.toISOString() })
  })

  router.delete('/api/v1/admin/sites/:siteSlug/releases/:id', async (c) => {
    await auth.authorize(c, 'content:write')
    await deps.releases.delete(c.req.param('id') as string)
    return c.json({ deleted: true })
  })

  return router
}
