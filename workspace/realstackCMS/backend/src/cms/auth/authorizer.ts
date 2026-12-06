import type { Context } from 'hono'

import type { FieldRules, RowRules } from './field-row-rules.js'

/** Acteur authentifi\u00e9 (utilisateur, IA, harvester ou syst\u00e8me interne). */
export interface ActorContext {
  type: 'user' | 'ai' | 'harvester' | 'system'
  id: string
  scopes: string[]
  rowRules?: RowRules
  fieldRules?: FieldRules
}

/** Port d'autorisation : r\u00e9sout l'acteur et v\u00e9rifie le scope requis. */
export interface Authorizer {
  authorize: (c: Context, scope: string) => Promise<ActorContext>
}

/** Autoriseur permissif par d\u00e9faut (d\u00e9veloppement) ; remplac\u00e9 par le RBAC token en Phase 4. */
export const allowAllAuthorizer: Authorizer = {
  authorize: async () => ({ type: 'system', id: 'dev', scopes: ['*'] }),
}

/** V\u00e9rifie un scope atomique avec jokers `*` et `prefix:*`. */
export function hasScope(actor: ActorContext, scope: string): boolean {
  return actor.scopes.some(
    (s) => s === '*' || s === scope || (s.endsWith(':*') && scope.startsWith(s.slice(0, -1)))
  )
}

/** Essaie d'autoriser sans lever : retourne null si non authentifié (lecture publique). */
export async function tryAuthorize(auth: Authorizer, c: Context, scope: string): Promise<ActorContext | null> {
  try {
    return await auth.authorize(c, scope)
  } catch {
    return null
  }
}
