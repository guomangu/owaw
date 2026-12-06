import { Hono } from 'hono'
import type { RateLimiter } from '../lib/rate-limit.js'
import type { AuthStore } from '../cms/auth/member-store.js'
import type { PasswordHasher } from '../cms/auth/password-hasher.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { Authorizer } from '../cms/auth/authorizer.js'
import { createUserAuthorizer } from '../cms/auth/user-authorizer.js'
import { createSessionHelpers } from './cms-auth-helpers.js'
import { createAuthAdminRouter, type AuthAdminDeps } from './cms-auth-admin.js'
import { createAuthSessionsRouter } from './cms-auth-sessions.js'
import { createAuthStatusRouter } from './cms-auth-status.js'
import { createAuthOidcRouter, type AuthOidcDeps } from './cms-auth-oidc.js'
import { createAuthProfileRouter } from './cms-auth-profile.js'
import type { EmailService } from '../cms/email/email-service.js'

export interface AuthDeps extends AuthAdminDeps, AuthOidcDeps {
  users: AuthStore
  sites: SiteStore
  hasher: PasswordHasher
  rateLimiter?: RateLimiter
  authorizer?: Authorizer
  email?: EmailService
}

/** Routes d'authentification Studio : sessions + admin + OIDC. */
export function createAuthRouter(deps: AuthDeps): Hono {
  const router = new Hono()
  const secure = false // cookies Secure si l'API est servie en https (derrière Caddy TLS en prod)
  const helpers = createSessionHelpers(deps.rateLimiter, secure)
  const userAuth = createUserAuthorizer({ users: deps.users, sites: deps.sites })
  router.route('/', createAuthStatusRouter(deps))
  router.route('/', createAuthProfileRouter({ ...deps, authorizer: userAuth }))
  router.route('/', createAuthSessionsRouter(deps, { ...helpers, userAuth }))
  router.route('/', createAuthAdminRouter(deps))
  router.route('/', createAuthOidcRouter(deps))
  return router
}
