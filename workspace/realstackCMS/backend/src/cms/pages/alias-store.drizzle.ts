import { and, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsUrlAliases } from '../../db/schema.js'
import type { AliasRow, AliasStore } from './page-repo.js'

const aliasRow = (r: Record<string, unknown>): AliasRow => ({
  sourcePath: String(r.sourcePath),
  targetPath: String(r.targetPath),
  httpCode: Number(r.httpCode ?? 301),
  entityDocId: r.entityDocId == null ? null : String(r.entityDocId),
})

/** AliasStore Drizzle (redirections 301/302/307/308). */
export function createDrizzleAliasStore(): AliasStore {
  const db = () => getDb()
  return {
    findBySource: async (siteId, sourcePath) => {
      const [row] = await db()
        .select()
        .from(cmsUrlAliases)
        .where(and(eq(cmsUrlAliases.siteId, siteId), eq(cmsUrlAliases.sourcePath, sourcePath)))
        .limit(1)
      return row ? aliasRow(row) : null
    },
    create: async (input) => {
      await db()
        .insert(cmsUrlAliases)
        .values({
          siteId: input.siteId,
          sourcePath: input.sourcePath,
          targetPath: input.targetPath,
          httpCode: input.httpCode ?? 301,
          entityDocId: input.entityDocId ?? null,
        })
        .onConflictDoNothing()
    },
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsUrlAliases).where(eq(cmsUrlAliases.siteId, siteId))
      return rows.map((r) => aliasRow(r))
    },
  }
}
