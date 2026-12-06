import { and, asc, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsComponents } from '../../db/schema/components.js'
import type { ComponentDef, ComponentFieldDef, ComponentInput, ComponentPatch } from './component.types.js'
import type { ComponentStore } from './component-store.js'

const toDef = (row: typeof cmsComponents.$inferSelect): ComponentDef => ({
  id: row.id,
  siteId: row.siteId,
  uid: row.uid,
  displayName: row.displayName,
  description: row.description,
  category: row.category,
  icon: row.icon,
  fields: (row.fields ?? []) as ComponentFieldDef[],
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
})

/** ComponentStore Drizzle/Postgres (table cms_components, migration 0013). */
export function createDrizzleComponentStore(): ComponentStore {
  const db = () => getDb()
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsComponents).where(eq(cmsComponents.siteId, siteId)).orderBy(asc(cmsComponents.uid))
      return rows.map(toDef)
    },
    findByUid: async (siteId, uid) => {
      const [row] = await db().select().from(cmsComponents).where(and(eq(cmsComponents.siteId, siteId), eq(cmsComponents.uid, uid))).limit(1)
      return row ? toDef(row) : null
    },
    create: async (siteId, input) => {
      const [row] = await db()
        .insert(cmsComponents)
        .values({ siteId, uid: input.uid, displayName: input.displayName, description: input.description ?? null, category: input.category, icon: input.icon, fields: input.fields })
        .returning()
      return toDef(row)
    },
    update: async (siteId, uid, patch) => {
      const [row] = await db()
        .update(cmsComponents)
        .set({ ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}), ...(patch.description !== undefined ? { description: patch.description } : {}), ...(patch.category !== undefined ? { category: patch.category } : {}), ...(patch.icon !== undefined ? { icon: patch.icon } : {}), ...(patch.fields !== undefined ? { fields: patch.fields } : {}), updatedAt: new Date() })
        .where(and(eq(cmsComponents.siteId, siteId), eq(cmsComponents.uid, uid)))
        .returning()
      if (!row) throw new Error(`Component ${uid} introuvable`)
      return toDef(row)
    },
    delete: async (siteId, uid) => {
      await db().delete(cmsComponents).where(and(eq(cmsComponents.siteId, siteId), eq(cmsComponents.uid, uid)))
    },
  }
}
