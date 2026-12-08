import { Hono } from 'hono'
import { getCookie, deleteCookie } from 'hono/cookie'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import type { AuthDeps } from './cms-auth.js'
import { createUserAuthorizer } from '../cms/auth/user-authorizer.js'
import { createSession, refreshSession, revokeByAccessToken, hashToken, type IssuedSession } from '../cms/auth/session-service.js'

const RegisterSchema = z.object({
  email: z.string().trim().email().max(255),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(8).max(256),
  invitationToken: z.string().optional(),
})
const LoginSchema = z.object({ email: z.string().trim().email().max(255), password: z.string().min(1).max(256) })

export interface SessionsHelpers {
  limited: (c: { req: { header: (n: string) => string | undefined } }) => Promise<void>
  setSessionCookies: (c: { header: (name: string, value: string, opts?: { append?: boolean }) => void }, tokens: IssuedSession, secure: boolean) => void
  secure: boolean
  userAuth: ReturnType<typeof createUserAuthorizer>
}

/** Routes de session : register (1er compte = admin, puis invitation), login, refresh rotatif, logout, me. */
export function createAuthSessionsRouter(deps: AuthDeps, h: SessionsHelpers): Hono {
  const router = new Hono()

  router.post('/api/v1/auth/register', async (c) => {
    await h.limited(c)
    const input = RegisterSchema.parse(await c.req.json().catch(() => ({})))
    const count = await deps.users.countUsers()
    let roleSlug = 'viewer'
    let inviteSiteId: string | null = null
    if (count === 0) {
      roleSlug = 'admin'
    } else if (input.invitationToken) {
      const invitation = await deps.users.findInvitationByTokenHash(hashToken(input.invitationToken))
      if (!invitation || invitation.acceptedAt || new Date(invitation.expiresAt) < new Date()) {
        throw new ApiError(400, 'INVITATION_INVALID', 'Invitation invalide ou expirée.')
      }
      roleSlug = invitation.roleSlug
      inviteSiteId = invitation.siteId
      await deps.users.markInvitationAccepted(invitation.id)
    } else {
      throw new ApiError(403, 'INVITATION_REQUIRED', 'Inscription sur invitation uniquement (premier compte libre).')
    }
    const passwordHash = await deps.hasher.hash(input.password)
    const user = await deps.users.createUser({ email: input.email, displayName: input.displayName, passwordHash, roleSlug })
    if (inviteSiteId) {
      await deps.users.upsertMember({ userId: user.id, siteId: inviteSiteId, roleSlug, rowRules: {}, fieldRules: {} })
    }
    const tokens = await createSession(deps.users, user.id, { userAgent: c.req.header('user-agent'), ip: c.req.header('x-forwarded-for') ?? undefined })
    h.setSessionCookies(c, tokens, h.secure || c.req.header('x-forwarded-proto') === 'https')
    return c.json({ user, tokens: { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken } }, 201)
  })

  router.post('/api/v1/auth/login', async (c) => {
    await h.limited(c)
    const input = LoginSchema.parse(await c.req.json().catch(() => ({})))
    const record = await deps.users.findUserByEmail(input.email)
    const dummyHash = await deps.hasher.hash('dummy-password-for-timing')
    const ok = record?.passwordHash ? await deps.hasher.verify(record.passwordHash, input.password) : await deps.hasher.verify(dummyHash, input.password)
    if (!record || !ok || record.accountStatus !== 'ACTIVE') {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Identifiants invalides.')
    }
    const tokens = await createSession(deps.users, record.id, { userAgent: c.req.header('user-agent'), ip: c.req.header('x-forwarded-for') ?? undefined })
    h.setSessionCookies(c, tokens, h.secure || c.req.header('x-forwarded-proto') === 'https')
    return c.json({ user: await deps.users.findUserById(record.id), accessToken: tokens.accessToken, refreshToken: tokens.refreshToken })
  })

  router.post('/api/v1/auth/refresh', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { refreshToken?: string }
    const refreshToken = body.refreshToken ?? getCookie(c, 'rsk_refresh') ?? ''
    const tokens = await refreshSession(deps.users, refreshToken, { userAgent: c.req.header('user-agent') })
    if (!tokens) throw new ApiError(401, 'REFRESH_INVALID', 'Refresh token invalide ou révoqué.')
    h.setSessionCookies(c, tokens, h.secure || c.req.header('x-forwarded-proto') === 'https')
    return c.json({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken })
  })

  router.post('/api/v1/auth/logout', async (c) => {
    const access = c.req.header('authorization')?.replace(/^Bearer\s+/i, '') ?? getCookie(c, 'rsk_access') ?? ''
    if (access) await revokeByAccessToken(deps.users, access)
    deleteCookie(c, 'rsk_access', { path: '/' })
    deleteCookie(c, 'rsk_refresh', { path: '/' })
    return c.json({ loggedOut: true })
  })

  router.get('/api/v1/auth/me', async (c) => {
    const actor = await h.userAuth.authorize(c, 'content:read')
    const user = await deps.users.findUserById(actor.id)
    return c.json({ user, scopes: actor.scopes, rowRules: actor.rowRules ?? null, fieldRules: actor.fieldRules ?? null })
  })

  return router
}
