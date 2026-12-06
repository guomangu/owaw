import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import type { AuthDeps } from './cms-auth.js'
import { hashToken } from '../cms/auth/session-service.js'

/** Routes publiques d'état d'authentification : jamais de 401 parasite en console. */
export function createAuthStatusRouter(deps: AuthDeps): Hono {
  const router = new Hono()

  /** État d'amorçage : inscription du 1er admin ouvertement, OIDC disponible ou non. */
  router.get('/api/v1/auth/status', async (c) => {
    const count = await deps.users.countUsers()
    return c.json({ hasUsers: count > 0, registrationOpen: count === 0, oidcConfigured: Boolean(deps.oidc) })
  })

  /** Session courante sans 401 : 200 {authenticated:false} si aucun cookie valide. */
  router.get('/api/v1/auth/session', async (c) => {
    const bearer = c.req.header('authorization')?.replace(/^Bearer\s+/i, '') ?? getCookie(c, 'rsk_access') ?? ''
    const session = bearer.startsWith('rsk_acc_') ? await deps.users.findSessionByAccessHash(hashToken(bearer)) : null
    const valid = Boolean(session && !session.revokedAt && new Date(session.expiresAt) > new Date() && session.user?.accountStatus === 'ACTIVE')
    return c.json({ authenticated: valid, user: valid ? session!.user : null })
  })

  return router
}
