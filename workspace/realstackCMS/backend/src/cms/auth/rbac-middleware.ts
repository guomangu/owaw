import type { Context } from 'hono'
import { ApiError } from '../../lib/errors.js'
import { hasScope, type ActorContext, type Authorizer } from './authorizer.js'
import { hashToken, safeEqualHash, tokenPrefixOf } from './token-service.js'
import type { TokenStore } from './token-store.js'

/** Client Redis minimal pour le rate-limit glissant (INCR + EXPIRE 60). */
export interface RateLimitRedis {
  incr: (key: string) => Promise<number>
  expire: (key: string, seconds: number) => Promise<unknown>
}

export interface TokenAuthorizerDeps {
  tokens: TokenStore
  redis?: RateLimitRedis
  bootstrapToken?: string
}

function unauthorized(code: string, message: string): never {
  throw new ApiError(401, code, message)
}

/**
 * Authorizer RBAC : Bearer rsk_ai_*, lookup par pr\u00e9fixe, hash timing-safe,
 * v\u00e9rifie r\u00e9vocation/expiration/scope/site autoris\u00e9 + rate-limit 60 s.
 */
export function createTokenAuthorizer(deps: TokenAuthorizerDeps): Authorizer {
  return {
    authorize: async (c: Context, scope: string): Promise<ActorContext> => {
      const header = c.req.header('authorization') ?? ''
      const plaintext = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
      if (!plaintext) unauthorized('TOKEN_MISSING', 'En-t\u00eate Authorization: Bearer requis.')
      const prefix = tokenPrefixOf(plaintext)
      const record = await deps.tokens.findByPrefix(prefix)
      if (record) {
        if (!safeEqualHash(record.hash, hashToken(plaintext))) {
          unauthorized('TOKEN_INVALID', 'Token invalide.')
        }
        if (record.expiresAt && record.expiresAt.getTime() <= Date.now()) {
          unauthorized('TOKEN_EXPIRED', 'Token expir\u00e9.')
        }
      } else if (deps.bootstrapToken && safeEqualHash(hashToken(deps.bootstrapToken), hashToken(plaintext))) {
        const actor: ActorContext = { type: 'ai', id: 'bootstrap', scopes: ['*'] }
        await rateLimit(deps, 'bootstrap', 600)
        return actor
      } else {
        unauthorized('TOKEN_INVALID', 'Token invalide.')
      }
      const actor: ActorContext = { type: record.actorKind as ActorContext['type'], id: record.id, scopes: record.scopes }
      if (!hasScope(actor, scope)) {
        throw new ApiError(403, 'INSUFFICIENT_SCOPE', `Scope requis : ${scope}.`)
      }
      const routeSite = c.req.param('siteSlug')
      const headerSite = c.req.header('x-site-slug')
      if (routeSite && headerSite && routeSite !== headerSite) {
        throw new ApiError(403, 'SITE_MISMATCH', 'The site header does not match the route site.')
      }
      const siteSlug = routeSite ?? headerSite
      if (record.allowedSiteIds && siteSlug && !record.allowedSiteIds.includes(siteSlug)) {
        throw new ApiError(403, 'SITE_NOT_ALLOWED', `Ce token n'est pas autoris\u00e9 sur le site ${siteSlug}.`)
      }
      await rateLimit(deps, record.id, record.rateLimitRpm)
      await deps.tokens.touchLastUsed(record.id).catch(() => {})
      return actor
    },
  }
}

async function rateLimit(deps: TokenAuthorizerDeps, key: string, rpm: number): Promise<void> {
  if (!deps.redis) return
  const redisKey = `cms:ratelimit:${key}`
  const count = await deps.redis.incr(redisKey)
  if (count === 1) await deps.redis.expire(redisKey, 60)
  if (count > rpm) {
    throw new ApiError(429, 'RATE_LIMITED', 'Trop de requ\u00eates, r\u00e9essayez dans 60 s.')
  }
}
