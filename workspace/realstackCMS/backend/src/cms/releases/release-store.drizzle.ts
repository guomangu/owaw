import { asc, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsReleaseItems, cmsReleases } from '../../db/schema/releases.js'
import type { ReleaseDef, ReleaseInput, ReleaseItem, ReleaseItemInput, ReleaseStore } from './release-store.js'

const toRelease = (row: typeof cmsReleases.$inferSelect): ReleaseDef => ({
  id: row.id,
  siteId: row.siteId,
  name: row.name,
  description: row.description,
  status: row.status as ReleaseDef['status'],
  scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
  publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  rolledBackAt: row.rolledBackAt ? row.rolledBackAt.toISOString() : null,
  createdBy: row.createdBy,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
})

const toItem = (row: typeof cmsReleaseItems.$inferSelect): ReleaseItem => ({
  id: row.id,
  releaseId: row.releaseId,
  docRowId: row.docRowId,
  entityUid: row.entityUid,
  snapshot: (row.snapshot ?? {}) as Record<string, unknown>,
  previousSnapshot: (row.previousSnapshot ?? null) as Record<string, unknown> | null,
  createdAt: row.createdAt.toISOString(),
})

/** ReleaseStore Drizzle/Postgres (migration 0014). */
export function createDrizzleReleaseStore(): ReleaseStore {
  const db = () => getDb()
  return {
    create: async (siteId, input) => {
      const [row] = await db().insert(cmsReleases).values({ siteId, name: input.name, description: input.description ?? null, createdBy: input.createdBy ?? null }).returning()
      return toRelease(row)
    },
    listBySite: async (siteId) => (await db().select().from(cmsReleases).where(eq(cmsReleases.siteId, siteId)).orderBy(asc(cmsReleases.createdAt))).map(toRelease),
    get: async (id) => {
      const [row] = await db().select().from(cmsReleases).where(eq(cmsReleases.id, id)).limit(1)
      return row ? toRelease(row) : null
    },
    setStatus: async (id, status, patch = {}) => {
      await db()
        .update(cmsReleases)
        .set({ status, ...(patch.scheduledAt !== undefined ? { scheduledAt: patch.scheduledAt ? new Date(patch.scheduledAt) : null } : {}), ...(patch.publishedAt !== undefined ? { publishedAt: patch.publishedAt ? new Date(patch.publishedAt) : null } : {}), ...(patch.rolledBackAt !== undefined ? { rolledBackAt: patch.rolledBackAt ? new Date(patch.rolledBackAt) : null } : {}), updatedAt: new Date() })
        .where(eq(cmsReleases.id, id))
    },
    delete: async (id) => {
      await db().delete(cmsReleaseItems).where(eq(cmsReleaseItems.releaseId, id))
      await db().delete(cmsReleases).where(eq(cmsReleases.id, id))
    },
    addItem: async (releaseId, input) => {
      const [row] = await db().insert(cmsReleaseItems).values({ releaseId, docRowId: input.docRowId, entityUid: input.entityUid, snapshot: input.snapshot }).returning()
      return toItem(row)
    },
    listItems: async (releaseId) => (await db().select().from(cmsReleaseItems).where(eq(cmsReleaseItems.releaseId, releaseId))).map(toItem),
    removeItem: async (id) => {
      await db().delete(cmsReleaseItems).where(eq(cmsReleaseItems.id, id))
    },
    setItemPrevious: async (itemId, snapshot) => {
      await db().update(cmsReleaseItems).set({ previousSnapshot: snapshot }).where(eq(cmsReleaseItems.id, itemId))
    },
  }
}
