import { and, eq, isNull, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsApiTokens } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
export interface TokenRecord {
  id: string
  name: string
  prefix: string
  hash: string
  actorKind: string
  scopes: string[]
  allowedSiteIds: string[] | null
  rateLimitRpm: number
  expiresAt: Date | null
  revokedAt: Date | null
  kind: 'api' | 'admin' | 'transfer'
  description: string
}
export interface TokenInput {
  name: string
  actorKind?: 'ai' | 'service' | 'personal'
  scopes: string[]
  allowedSiteIds?: string[] | null
  rateLimitRpm?: number
  expiresAt?: Date | null
  kind?: 'api' | 'admin' | 'transfer'
  description?: string
}
export interface TokenStore {
  list: () => Promise<Omit<TokenRecord, 'hash'>[]>
  create: (input: TokenInput, prefix: string, hash: string) => Promise<TokenRecord>
  findByPrefix: (prefix: string) => Promise<TokenRecord | null>
  revoke: (id: string) => Promise<void>
  touchLastUsed: (id: string) => Promise<void>
  update: (id: string, patch: Partial<Pick<TokenInput, 'name' | 'kind' | 'description' | 'scopes' | 'allowedSiteIds' | 'rateLimitRpm' | 'expiresAt'>>) => Promise<void>
  regenerate: (id: string, prefix: string, hash: string) => Promise<void>
}
const rowToToken = (r: Record<string, unknown>): TokenRecord => ({
  id: String(r.id),
  name: String(r.name),
  prefix: String(r.tokenPrefix),
  hash: String(r.tokenHash),
  actorKind: String(r.actorKind ?? 'ai'),
  scopes: Array.isArray(r.scopes) ? (r.scopes as string[]) : [],
  allowedSiteIds: Array.isArray(r.allowedSiteIds) ? (r.allowedSiteIds as string[]) : null,
  rateLimitRpm: Number(r.rateLimitRpm ?? 120),
  expiresAt: (r.expiresAt as Date | null) ?? null,
  revokedAt: (r.revokedAt as Date | null) ?? null,
  kind: (r.kind ?? 'api') as TokenRecord['kind'],
  description: String(r.description ?? ''),
})
/** TokenStore Drizzle (le hash ne sort jamais des listes). */
export function createDrizzleTokenStore(): TokenStore {
  const db = () => getDb()
  return {
    list: async () => {
      const rows = await db().select().from(cmsApiTokens).where(isNull(cmsApiTokens.revokedAt))
      return rows.map((r) => {
        const { hash, ...rest } = rowToToken(r)
        void hash
        return rest
      })
    },
    create: async (input, prefix, hash) => {
      const [row] = await db()
        .insert(cmsApiTokens)
        .values({
          name: input.name,
          tokenPrefix: prefix,
          tokenHash: hash,
          actorKind: input.actorKind ?? 'ai',
          scopes: input.scopes,
          allowedSiteIds: input.allowedSiteIds ?? null,
          rateLimitRpm: input.rateLimitRpm ?? 120,
          expiresAt: input.expiresAt ?? null,
          kind: input.kind ?? 'api', description: input.description ?? '',
        })
        .returning()
      return rowToToken(row)
    },
    findByPrefix: async (prefix) => {
      const [row] = await db()
        .select()
        .from(cmsApiTokens)
        .where(and(eq(cmsApiTokens.tokenPrefix, prefix), isNull(cmsApiTokens.revokedAt)))
        .limit(1)
      return row ? rowToToken(row) : null
    },
    revoke: async (id) => { const [row] = await db().update(cmsApiTokens).set({ revokedAt: new Date() }).where(eq(cmsApiTokens.id, id)).returning(); if (!row) throw new ApiError(404, 'TOKEN_NOT_FOUND', 'Token introuvable.') },
    touchLastUsed: async (id) => { await db().update(cmsApiTokens).set({ lastUsedAt: sql`now()` }).where(eq(cmsApiTokens.id, id)) },
    update: async (id, patch) => { await db().update(cmsApiTokens).set(patch).where(eq(cmsApiTokens.id, id)) },
    regenerate: async (id, prefix, hash) => {
      const [row] = await db().update(cmsApiTokens).set({ tokenPrefix: prefix, tokenHash: hash, revokedAt: null }).where(eq(cmsApiTokens.id, id)).returning()
      if (!row) throw new ApiError(404, 'TOKEN_NOT_FOUND', 'Token introuvable.')
    },
  }
}
