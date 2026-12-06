import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsViews } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { ViewConfig, ViewInput } from './view.types.js'

export interface ViewStore {
  listBySite: (siteId: string) => Promise<ViewConfig[]>
  findByUid: (siteId: string, uid: string) => Promise<ViewConfig | null>
  upsert: (siteId: string, input: ViewInput) => Promise<ViewConfig>
  softDelete: (siteId: string, uid: string) => Promise<void>
}

function rowToView(r: Record<string, unknown>): ViewConfig {
  return {
    id: String(r.id),
    siteId: String(r.siteId),
    uid: String(r.uid),
    name: String(r.name),
    entityUid: String(r.entityUid),
    queryConfig: (r.queryConfig ?? {}) as ViewConfig['queryConfig'],
    exposedFilters: (r.exposedFilters ?? []) as ViewConfig['exposedFilters'],
    displayMode: String(r.displayMode ?? 'grid') as ViewConfig['displayMode'],
    cardTemplateUid: String(r.cardTemplateUid),
    layoutConfig: (r.layoutConfig ?? {}) as Record<string, unknown>,
    cacheTtlSec: Number(r.cacheTtlSec ?? 60),
    filterLogic: String(r.filterLogic ?? 'AND') as 'AND' | 'OR',
    contextualFilters: (r.contextualFilters ?? []) as unknown[],
    viewMode: String(r.viewMode ?? 'card'),
    paginationConfig: (r.paginationConfig ?? { mode: 'limit', limit: 20 }) as Record<string, unknown>,
  }
}

/** ViewStore Drizzle. */
export function createDrizzleViewStore(): ViewStore {
  const db = () => getDb()
  const active = (siteId: string, uid: string) =>
    and(eq(cmsViews.siteId, siteId), eq(cmsViews.uid, uid), isNull(cmsViews.deletedAt))
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsViews).where(and(eq(cmsViews.siteId, siteId), isNull(cmsViews.deletedAt)))
      return rows.map((r) => rowToView(r))
    },
    findByUid: async (siteId, uid) => {
      const [row] = await db().select().from(cmsViews).where(active(siteId, uid)).limit(1)
      return row ? rowToView(row) : null
    },
    upsert: async (siteId, input) => {
      const [existing] = await db().select().from(cmsViews).where(active(siteId, input.uid)).limit(1)
      if (existing) {
        const [row] = await db().update(cmsViews).set({ ...input, updatedAt: new Date() }).where(eq(cmsViews.id, existing.id)).returning()
        return rowToView(row)
      }
      const [row] = await db().insert(cmsViews).values({ siteId, ...input }).returning()
      return rowToView(row)
    },
    softDelete: async (siteId, uid) => {
      const [row] = await db().update(cmsViews).set({ deletedAt: new Date() }).where(active(siteId, uid)).returning()
      if (!row) throw new ApiError(404, 'VIEW_NOT_FOUND', 'Vue introuvable.')
    },
  }
}
