import { Hono } from 'hono'
import { setCookie, getCookie, deleteCookie } from 'hono/cookie'
import { ApiError } from '../lib/errors.js'
import type { AuthStore } from '../cms/auth/member-store.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { createSession, sessionCookieHeaders } from '../cms/auth/session-service.js'
import {
  buildAuthorizationUrl,
  createOidcState,
  discoverOidc,
  exchangeOidcCode,
  fetchOidcUserInfo,
  verifyOidcState,
  type OidcConfig,
} from '../cms/auth/oidc-client.js'

export interface AuthOidcDeps {
  users: AuthStore
  sites: SiteStore
  oidc?: { config: OidcConfig; fetchImpl?: typeof fetch }
  stateSecret?: string
  postLoginRedirect?: string
}

/** Login OIDC/OAuth2 générique (Google, GitHub, Keycloak, Authentik...) : /login + /callback. */
export function createAuthOidcRouter(deps: AuthOidcDeps): Hono {
  const router = new Hono()
  const secret = deps.stateSecret ?? process.env.AUTH_SECRET ?? 'dev-state-secret'
  const redirectAfter = deps.postLoginRedirect ?? '/studio'

  router.get('/api/v1/auth/oidc/login', async (c) => {
    if (!deps.oidc) throw new ApiError(501, 'OIDC_DISABLED', 'OIDC non configuré (OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_REDIRECT_URI).')
    const doc = await discoverOidc({ config: deps.oidc.config, fetchImpl: deps.oidc.fetchImpl })
    const state = createOidcState(secret)
    setCookie(c, 'rsk_oidc_state', state, { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 600 })
    return c.redirect(buildAuthorizationUrl(doc, deps.oidc.config, state))
  })

  router.get('/api/v1/auth/oidc/callback', async (c) => {
    if (!deps.oidc) throw new ApiError(501, 'OIDC_DISABLED', 'OIDC non configuré.')
    const code = c.req.query('code') ?? ''
    const state = c.req.query('state') ?? ''
    const cookieState = getCookie(c, 'rsk_oidc_state') ?? ''
    if (!code || !state || state !== cookieState || !verifyOidcState(state, secret)) {
      throw new ApiError(400, 'OIDC_STATE_INVALID', 'State OIDC invalide (anti-CSRF).')
    }
    deleteCookie(c, 'rsk_oidc_state', { path: '/' })
    const doc = await discoverOidc({ config: deps.oidc.config, fetchImpl: deps.oidc.fetchImpl })
    const { accessToken } = await exchangeOidcCode({ config: deps.oidc.config, fetchImpl: deps.oidc.fetchImpl }, doc, code)
    const profile = await fetchOidcUserInfo({ config: deps.oidc.config, fetchImpl: deps.oidc.fetchImpl }, doc, accessToken)
    const existing = await deps.users.findUserByEmail(profile.email)
    const user = existing ?? (await deps.users.createUser({ email: profile.email, displayName: profile.name, passwordHash: null, roleSlug: 'viewer' }))
    const tokens = await createSession(deps.users, user.id, { userAgent: c.req.header('user-agent') })
    for (const cookie of sessionCookieHeaders(tokens, false)) c.header('set-cookie', cookie)
    return c.redirect(redirectAfter)
  })

  return router
}
