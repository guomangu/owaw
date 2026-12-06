import { Hono } from 'hono'
import type { Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { DomainStore } from '../cms/domains/domain-store.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { ExpoStore } from '../cms/expo/expo-store.js'
import { createExpoAdminRouter, type ExpoAdminDeps } from './cms-expo-admin.js'
import { createExpoPublicRouter, type ExpoPublicDeps } from './cms-expo-public.js'

export interface ExpoDeps extends ExpoAdminDeps, ExpoPublicDeps {
  authorizer?: Authorizer
}

/** Hub Expo : monte les routes admin (apps/releases/rollback/preview) et publiques (config/updates). */
export function createExpoRouter(deps: ExpoDeps): Hono {
  const router = new Hono()
  router.route('/', createExpoAdminRouter(deps))
  router.route('/', createExpoPublicRouter(deps))
  return router
}
