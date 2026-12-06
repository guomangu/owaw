import type { Context } from 'hono'
import { getCookie } from 'hono/cookie'
import { ApiError } from '../../lib/errors.js'
import { hasScope, type ActorContext, type Authorizer } from './authorizer.js'
import type { FieldRules, RowRules } from './field-row-rules.js'
import { hashToken } from './session-service.js'
import type { AuthStore } from './member-store.js'
import type { SiteStore } from '../admin/site-store.js'

export interface UserAuthorizerDeps {
  users: AuthStore
  sites?: SiteStore
}

/**
 * Authorizer par session utilisateur : Bearer `rsk_acc_*` ou cookie `rsk_access`.
 * Scopes = permissions du rôle ; si l'en-tête `X-Site-Slug` est présent, les règles
 * ligne/champ du membre du site sont attachées à l'acteur.
 */
export function createUserAuthorizer(deps: UserAuthorizerDeps): Authorizer {
  return {
    authorize: async (c: Context, scope: string): Promise<ActorContext> => {
      const bearer = c.req.header('authorization')?.replace(/^Bearer\s+/i, '') ?? getCookie(c, 'rsk_access') ?? ''
      if (!bearer.startsWith('rsk_acc_')) throw new ApiError(401, 'UNAUTHORIZED', 'Session requise (rsk_acc_*).')
      const session = await deps.users.findSessionByAccessHash(hashToken(bearer))
      if (!session || session.revokedAt || new Date(session.expiresAt) < new Date() || session.user.accountStatus !== 'ACTIVE') {
        throw new ApiError(401, 'SESSION_EXPIRED', 'Session invalide ou expirée.')
      }
      const permissions = await deps.users.findRolePermissions(session.user.roleSlug)
      const actor: ActorContext = { type: 'user', id: session.user.id, scopes: permissions }
      const siteSlug = c.req.header('x-site-slug')
      if (siteSlug && deps.sites) {
        const site = await deps.sites.findBySlug(siteSlug)
        if (site) {
          const member = await deps.users.findMember(session.user.id, site.id)
          if (member) {
            actor.rowRules = member.rowRules as RowRules
            actor.fieldRules = member.fieldRules as FieldRules
            const memberPerms = await deps.users.findRolePermissions(member.roleSlug)
            actor.scopes = [...new Set([...permissions, ...memberPerms])]
          }
        }
      }
      if (!hasScope(actor, scope)) throw new ApiError(403, 'FORBIDDEN', `Scope requis : ${scope}.`)
      return actor
    },
  }
}

/** Essaie chaque authorizer dans l'ordre (token API, puis session utilisateur). */
export function createCompositeAuthorizer(authorizers: Authorizer[]): Authorizer {
  return {
    authorize: async (c, scope) => {
      let last: unknown = null
      for (const authorizer of authorizers) {
        try {
          return await authorizer.authorize(c, scope)
        } catch (error) {
          last = error
        }
      }
      throw last instanceof ApiError ? last : new ApiError(401, 'UNAUTHORIZED', "Aucun moyen d'authentification valide.")
    },
  }
}
