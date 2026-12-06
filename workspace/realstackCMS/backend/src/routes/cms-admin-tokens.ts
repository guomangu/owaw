import { Hono } from 'hono'
import { z } from 'zod'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { TokenStore } from '../cms/auth/token-store.js'
import { generateToken } from '../cms/auth/token-service.js'
import { ApiError } from '../lib/errors.js'

const SCOPES = [
  '*', 'ai:read', 'site:read', 'site:write', 'schema:read', 'schema:write', 'cards:read', 'cards:write',
  'views:read', 'views:write', 'pages:read', 'pages:write', 'content:read', 'content:write', 'content:publish',
  'media:write', 'blueprint:apply', 'snapshot:rollback', 'tokens:manage',
] as const

const TokenInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(['api', 'admin', 'transfer']).default('api'),
  description: z.string().max(500).default(''),
  actorKind: z.enum(['ai', 'service', 'personal']).default('ai'),
  scopes: z.array(z.enum(SCOPES)).min(1),
  allowedSiteIds: z.array(z.string().max(64)).nullable().optional(),
  rateLimitRpm: z.number().int().min(1).max(100_000).default(120),
  expiresAt: z.string().datetime().nullable().optional(),
})

export interface AdminTokensDeps {
  tokens: TokenStore
  authorizer?: Authorizer
}

/** CRUD des tokens IA/API (la cl\u00e9 en clair n'est renvoy\u00e9e qu'une seule fois). */
export function createAdminTokensRouter(deps: AdminTokensDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.get('/api/v1/admin/tokens', async (c) => {
    await auth.authorize(c, 'tokens:manage')
    return c.json({ items: await deps.tokens.list() })
  })

  router.post('/api/v1/admin/tokens', async (c) => {
    await auth.authorize(c, 'tokens:manage')
    const input = TokenInputSchema.parse(await c.req.json().catch(() => ({})))
    const generated = generateToken()
    const record = await deps.tokens.create(
      { ...input, expiresAt: input.expiresAt ? new Date(input.expiresAt) : null },
      generated.prefix,
      generated.hash
    )
    return c.json({ ...record, hash: undefined, token: generated.plaintext }, 201)
  })

  router.delete('/api/v1/admin/tokens/:tokenId', async (c) => {
    await auth.authorize(c, 'tokens:manage')
    const id = c.req.param('tokenId')
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new ApiError(400, 'INVALID_TOKEN_ID', 'Identifiant de token invalide.')
    await deps.tokens.revoke(id)
    return c.json({ id, revoked: true })
  })

  router.patch('/api/v1/admin/tokens/:tokenId', async (c) => {
    await auth.authorize(c, 'tokens:manage')
    const patch = TokenInputSchema.partial().pick({ name: true, kind: true, description: true, scopes: true, allowedSiteIds: true, rateLimitRpm: true, expiresAt: true }).parse(await c.req.json().catch(() => ({})))
    const { expiresAt, ...rest } = patch
    await deps.tokens.update(c.req.param('tokenId'), { ...rest, ...(expiresAt !== undefined ? { expiresAt: expiresAt ? new Date(expiresAt) : null } : {}) })
    return c.json({ id: c.req.param('tokenId'), updated: true })
  })
  router.post('/api/v1/admin/tokens/:tokenId/regenerate', async (c) => {
    await auth.authorize(c, 'tokens:manage')
    const generated = generateToken()
    await deps.tokens.regenerate(c.req.param('tokenId'), generated.prefix, generated.hash)
    return c.json({ id: c.req.param('tokenId'), token: generated.plaintext })
  })

  return router
}
