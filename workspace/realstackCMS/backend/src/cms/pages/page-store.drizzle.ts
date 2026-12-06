import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsPages } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { Page, PageInput, PageStore } from './page-repo.js'

const pageRow = (r: Record<string, unknown>): Page => ({
  id: String(r.id),
  siteId: String(r.siteId),
  slug: String(r.slug),
  path: String(r.path),
  title: String(r.title),
  pageKind: String(r.pageKind ?? 'static') as Page['pageKind'],
  boundEntityUid: r.boundEntityUid == null ? null : String(r.boundEntityUid),
  blocks: (r.blocks ?? []) as Page['blocks'],
  tree: (r.tree ?? []) as Page['tree'],
  seo: (r.seo ?? {}) as Record<string, unknown>,
  status: String(r.status ?? 'draft') as Page['status'],
  locale: String(r.locale ?? 'fr'),
  version: Number(r.version ?? 1),
})

/** PageStore Drizzle. */
export function createDrizzlePageStore(): PageStore {
  const db = () => getDb()
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsPages).where(and(eq(cmsPages.siteId, siteId), isNull(cmsPages.deletedAt)))
      return rows.map((r) => pageRow(r))
    },
    findPublishedByPath: async (siteId, path, locale) => {
      const [row] = await db()
        .select()
        .from(cmsPages)
        .where(and(eq(cmsPages.siteId, siteId), eq(cmsPages.path, path), eq(cmsPages.locale, locale), eq(cmsPages.status, 'published'), isNull(cmsPages.deletedAt)))
        .limit(1)
      return row ? pageRow(row) : null
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsPages).where(and(eq(cmsPages.id, id), isNull(cmsPages.deletedAt))).limit(1)
      return row ? pageRow(row) : null
    },
    upsert: async (siteId, id, input: PageInput) => {
      if (id) {
        const [row] = await db().update(cmsPages).set({ ...input, updatedAt: new Date() }).where(eq(cmsPages.id, id)).returning()
        if (!row) throw new ApiError(404, 'PAGE_NOT_FOUND', 'Page introuvable.')
        await db().update(cmsPages).set({ version: Number(row.version) + 1 }).where(eq(cmsPages.id, id))
        return pageRow(row)
      }
      const [row] = await db().insert(cmsPages).values({ siteId, ...input }).returning()
      return pageRow(row)
    },
    softDelete: async (siteId, id) => {
      const [row] = await db()
        .update(cmsPages)
        .set({ deletedAt: new Date() })
        .where(and(eq(cmsPages.siteId, siteId), eq(cmsPages.id, id), isNull(cmsPages.deletedAt)))
        .returning()
      if (!row) throw new ApiError(404, 'PAGE_NOT_FOUND', 'Page introuvable.')
    },
  }
}
