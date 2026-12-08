import { randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { z } from 'zod'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { AuthStore } from '../cms/auth/member-store.js'
import { hashToken } from '../cms/auth/session-service.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { ApiError } from '../lib/errors.js'

const InvitationSchema = z.object({
  email: z.string().trim().email().max(255),
  roleSlug: z.string().trim().min(1).max(64).default('editor'),
  ttlHours: z.coerce.number().int().min(1).max(24 * 30).default(72),
})

const MemberSchema = z.object({
  userId: z.string().uuid().optional(),
  email: z.string().trim().email().optional(),
  roleSlug: z.string().trim().min(1).max(64),
  rowRules: z.record(z.string(), z.unknown()).default({}),
  fieldRules: z.record(z.string(), z.unknown()).default({}),
})

export interface AuthAdminDeps {
  users: AuthStore
  sites: SiteStore
  authorizer?: Authorizer
}

/** Routes admin d'auth : invitations + membres par site (règles ligne/champ). */
export function createAuthAdminRouter(deps: AuthAdminDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const safeDto = (value: any): any => Array.isArray(value) ? value.map(safeDto) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([key]) => !/(password|secret|token|credential)/i.test(key)).map(([key, item]) => [key, safeDto(item)])) : value

  router.post('/api/v1/admin/invitations', async (c) => {
    await auth.authorize(c, 'site:write')
    const input = InvitationSchema.parse(await c.req.json().catch(() => ({})))
    const token = `rsk_inv_${randomBytes(32).toString('base64url')}`
    const invitation = await deps.users.createInvitation({
      email: input.email,
      siteId: null,
      roleSlug: input.roleSlug,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + input.ttlHours * 3600 * 1000),
    })
    return c.json({ invitation: safeDto(invitation), token }, 201) // token affiché une seule fois
  })

  router.get('/api/v1/admin/sites/:siteSlug/members', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return c.json({ items: safeDto(await deps.users.listMembersBySite(site.id)) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/members', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const input = MemberSchema.parse(await c.req.json().catch(() => ({})))
    const userId = input.userId ?? (await deps.users.findUserByEmail(input.email ?? ''))?.id
    if (!userId) throw new ApiError(400, 'USER_REQUIRED', 'userId ou email requis.')
    return c.json(safeDto(await deps.users.upsertMember({ userId, siteId: site.id, roleSlug: input.roleSlug, rowRules: input.rowRules, fieldRules: input.fieldRules })), 201)
  })

  router.delete('/api/v1/admin/sites/:siteSlug/members/:memberId', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const memberId = c.req.param('memberId'), members = await deps.users.listMembersBySite(site.id)
    if (!members.some((item: any) => item.id === memberId || item.memberId === memberId)) throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Membre introuvable.')
    await deps.users.deleteMember(memberId)
    return c.json({ deleted: true })
  })

  return router
}
