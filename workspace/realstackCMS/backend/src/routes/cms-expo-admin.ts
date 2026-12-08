import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { DomainStore } from '../cms/domains/domain-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { ExpoStore } from '../cms/expo/expo-store.js'
import { ApiError } from '../lib/errors.js'

import { ExpoAppInputSchema, ExpoAppPatchSchema, ExpoReleaseInputSchema } from '../cms/expo/expo.types.js'
import { findAppGlobal, siteOr404 } from './cms-expo-helpers.js'
import { signPreviewLink } from '../cms/expo/expo-service.js'

export interface ExpoAdminDeps {
  sites: SiteStore
  expo: ExpoStore
  events?: EventBus
  audit?: AuditStore
  previewSecret?: string
  authorizer?: Authorizer
}

/** Routes admin du hub Expo : apps, releases, rollback, lien de preview signé. */
export function createExpoAdminRouter(deps: ExpoAdminDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const emitRelease = (appId: string, siteId: string, releaseId: string) =>
    deps.events?.emit({ type: 'expo.release.published', siteId, payload: { appId, releaseId } })
  const siteOf = (slug: string) => siteOr404(deps, slug)
  const appOr404 = async (siteId: string, appSlug: string) => {
    const app = await deps.expo.findAppBySlug(siteId, appSlug)
    if (!app) throw new ApiError(404, 'EXPO_APP_NOT_FOUND', 'App introuvable.')
    return app
  }

  // --- Admin apps ---
  router.get('/api/v1/admin/sites/:siteSlug/expo/apps', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOf(c.req.param('siteSlug'))
    return c.json({ items: await deps.expo.listAppsBySite(site.id) })
  })
  router.post('/api/v1/admin/sites/:siteSlug/expo/apps', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c.req.param('siteSlug'))
    const input = ExpoAppInputSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.expo.createApp(site.id, input), 201)
  })
  router.patch('/api/v1/admin/sites/:siteSlug/expo/apps/:appSlug', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c.req.param('siteSlug'))
    const app = await appOr404(site.id, c.req.param('appSlug'))
    const patch = ExpoAppPatchSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.expo.updateApp(app.id, patch))
  })
  router.delete('/api/v1/admin/sites/:siteSlug/expo/apps/:appSlug', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c.req.param('siteSlug'))
    const app = await appOr404(site.id, c.req.param('appSlug'))
    await deps.expo.deleteApp(app.id)
    return c.json({ deleted: true })
  })

  // --- Admin releases + rollback ---
  router.get('/api/v1/admin/expo/apps/:appSlug/releases', async (c) => {
    await auth.authorize(c, 'site:read')
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const requested=Number(c.req.query('limit')??50),limit=Math.max(1,Math.min(200,Math.trunc(Number.isFinite(requested)?requested:50)))
    return c.json({ items: await deps.expo.listReleases(app.id, limit) })
  })
  router.post('/api/v1/admin/expo/apps/:appSlug/releases', async (c) => {
    const actor = await auth.authorize(c, 'site:write')
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const input = ExpoReleaseInputSchema.parse(await c.req.json().catch(() => ({})))
    const release = await deps.expo.createRelease(app.id, input)
    await emitRelease(app.id, app.siteId, release.id)
    await deps.audit?.log({ siteId: app.siteId, actorType: actor.type, actorId: actor.id, action: 'expo.release.create', resourceType: 'expo_release', resourceId: release.id, diffSummary: { channel: release.channel, runtimeVersion: release.runtimeVersion } })
    return c.json(release, 201)
  })
  router.post('/api/v1/admin/expo/apps/:appSlug/releases/:releaseId/rollback', async (c) => {
    const actor = await auth.authorize(c, 'site:write')
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const target = await deps.expo.findReleaseById(c.req.param('releaseId'))
    if (!target || target.appId !== app.id) throw new ApiError(404, 'EXPO_RELEASE_NOT_FOUND', 'Release introuvable.')
    const active = await deps.expo.setActiveRelease(app.id, target.id)
    await emitRelease(app.id, app.siteId, active.id)
    await deps.audit?.log({ siteId: app.siteId, actorType: actor.type, actorId: actor.id, action: 'expo.release.rollback', resourceType: 'expo_release', resourceId: active.id, diffSummary: { rolledBackTo: active.id } })
    return c.json(active)
  })

  // --- Admin preview link (signé) ---
  router.get('/api/v1/admin/expo/apps/:appSlug/preview-link', async (c) => {
    await auth.authorize(c, 'site:read')
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const site = await deps.sites.findById(app.siteId)
    const secret = deps.previewSecret ?? process.env.CMS_PREVIEW_TOKEN ?? 'dev-preview'
    return c.json({ url: signPreviewLink(app.slug, site?.slug ?? '', secret), app: app.slug, site: site?.slug ?? '' })
  })

  return router
}
