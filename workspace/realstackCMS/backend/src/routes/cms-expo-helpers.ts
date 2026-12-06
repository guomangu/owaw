import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { DomainStore } from '../cms/domains/domain-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { ExpoStore } from '../cms/expo/expo-store.js'
import { ApiError } from '../lib/errors.js'

export async function findAppGlobal(deps: { sites: SiteStore; expo: ExpoStore }, appSlug: string) {
  const sites = await deps.sites.listActive()
  for (const site of sites) {
    const app = await deps.expo.findAppBySlug(site.id, appSlug)
    if (app) return app
  }
  throw new ApiError(404, 'EXPO_APP_NOT_FOUND', `App "${appSlug}" introuvable.`)
}

export async function siteOr404(deps: { sites: SiteStore }, slug: string) {
  const site = await deps.sites.findBySlug(slug)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site
}
