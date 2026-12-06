import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { DomainStore } from '../cms/domains/domain-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { ExpoStore } from '../cms/expo/expo-store.js'
import { ApiError } from '../lib/errors.js'

import { buildAppConfig, signPreviewLink, verifiedHostnamesOfSite } from '../cms/expo/expo-service.js'
import { buildUpdatesManifest, parseExpoHeaders, selectUpdate, updatesResponseHeaders } from '../cms/expo/updates-protocol.js'
import { findAppGlobal } from './cms-expo-helpers.js'

export interface ExpoPublicDeps {
  sites: SiteStore
  expo: ExpoStore
  domains?: DomainStore
  baseUrl?: string
  previewSecret?: string
}

/** Routes publiques Expo : app.config dynamique + protocole Updates (OTA auto-hébergé). */
export function createExpoPublicRouter(deps: ExpoPublicDeps): Hono {
  const router = new Hono()
  const baseUrl = deps.baseUrl ?? 'http://localhost:3000'

  // --- Public : app.config + protocole Expo Updates ---
  router.get('/api/v1/expo/:appSlug/config', async (c) => {
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const site = await deps.sites.findById(app.siteId)
    const hosts = deps.domains ? await verifiedHostnamesOfSite(deps.domains, app.siteId) : []
    return c.json(buildAppConfig(app, site?.slug ?? app.slug, hosts))
  })

  router.get('/api/v1/expo/:appSlug/updates', async (c) => {
    const app = await findAppGlobal(deps, c.req.param('appSlug'))
    const headers = parseExpoHeaders(c.req.raw.headers)
    const active = await deps.expo.findActiveRelease(app.id, { platform: headers.platform ?? undefined, channel: headers.channel ?? undefined, runtimeVersion: headers.runtimeVersion ?? undefined })
    const decision = selectUpdate(headers.currentUpdateId, active)
    if (decision.kind === 'not-modified') return c.body(null, 304, updatesResponseHeaders())
    if (decision.kind === 'no-update') return c.body(null, 204, updatesResponseHeaders())
    return c.json(buildUpdatesManifest(decision.release, app.slug, baseUrl), 200, updatesResponseHeaders())
  })

  return router
}
