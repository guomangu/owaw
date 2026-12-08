import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsSites } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import { siteRowToDef } from './mappers.js'
import type { SiteStore, SiteInput, SitePatch } from './site-store.js'
import type { SiteDef } from '../registry/registry.types.js'

function conflict(error: unknown, slug: string): never {
  throw new ApiError(409, 'SITE_CONFLICT', `Un site actif existe déjà avec ce slug/domaine : ${slug}.`, error)
}

/** Impl\u00e9mentation Drizzle/Postgres du SiteStore. */
export function createDrizzleSiteStore(): SiteStore {
  const db = () => getDb()
  return {
    listActive: async () => {
      const rows = await db().select().from(cmsSites).where(isNull(cmsSites.deletedAt))
      return rows.map((r) => siteRowToDef(r))
    },
    findBySlug: async (slug) => {
      const [row] = await db()
        .select()
        .from(cmsSites)
        .where(and(eq(cmsSites.slug, slug), isNull(cmsSites.deletedAt)))
        .limit(1)
      return row ? siteRowToDef(row) : null
    },
    findById: async (id) => {
      const [row] = await db()
        .select()
        .from(cmsSites)
        .where(and(eq(cmsSites.id, id), isNull(cmsSites.deletedAt)))
        .limit(1)
      return row ? siteRowToDef(row) : null
    },
    create: async (input) => {
      try {
        const [row] = await db()
          .insert(cmsSites)
          .values({
            slug: input.slug,
            name: input.name,
            domain: input.domain ?? null,
            defaultLocale: input.defaultLocale ?? 'fr',
            locales: input.locales ?? ['fr'],
            localeFallback: input.localeFallback ?? {},
            themeTokens: input.themeTokens ?? {},
            siteVariables: input.siteVariables ?? {},
            navigation: input.navigation ?? [],
            seoDefaults: input.seoDefaults ?? {},
            preferences: input.preferences ?? {},
            status: input.status ?? 'draft',
          })
          .returning()
        return siteRowToDef(row)
      } catch (error) {
        conflict(error, input.slug)
      }
    },
    update: async (id, patch) => {
      try {
        const [row] = await db()
          .update(cmsSites)
          .set({ ...patch, updatedAt: new Date() })
          .where(and(eq(cmsSites.id, id), isNull(cmsSites.deletedAt)))
          .returning()
        if (!row) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
        return siteRowToDef(row)
      } catch (error) {
        if (error instanceof ApiError) throw error
        conflict(error, patch.slug ?? id)
      }
    },
    softDelete: async (id) => {
      const [row] = await db()
        .update(cmsSites)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(cmsSites.id, id), isNull(cmsSites.deletedAt)))
        .returning()
      if (!row) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    },
  }
}
