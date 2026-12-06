import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsCardTemplates } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import type { CardTemplate } from './card.types.js'

export interface CardInput {
  uid: string
  name: string
  entityUid: string
  defaultDepth?: 1 | 2 | 3
  layoutVariant?: CardTemplate['layoutVariant']
  slots?: CardTemplate['slots']
  styleConfig?: Record<string, unknown>
  interactionConfig?: Record<string, unknown>
}

export interface CardStore {
  listBySite: (siteId: string) => Promise<CardTemplate[]>
  findByUid: (siteId: string, uid: string) => Promise<CardTemplate | null>
  upsert: (siteId: string, input: CardInput) => Promise<CardTemplate>
  softDelete: (siteId: string, uid: string) => Promise<void>
}

function rowToCard(r: Record<string, unknown>): CardTemplate {
  return {
    id: String(r.id),
    siteId: String(r.siteId),
    uid: String(r.uid),
    name: String(r.name),
    entityUid: String(r.entityUid),
    defaultDepth: Number(r.defaultDepth ?? 2) as CardTemplate['defaultDepth'],
    layoutVariant: String(r.layoutVariant ?? 'stack') as CardTemplate['layoutVariant'],
    slots: (r.slots ?? {}) as CardTemplate['slots'],
    styleConfig: (r.styleConfig ?? {}) as Record<string, unknown>,
    interactionConfig: (r.interactionConfig ?? {}) as Record<string, unknown>,
    version: Number(r.version ?? 1),
  }
}

/** CardStore Drizzle (upsert par (site_id, uid) sur index partiel actif). */
export function createDrizzleCardStore(): CardStore {
  const db = () => getDb()
  return {
    listBySite: async (siteId) => {
      const rows = await db().select().from(cmsCardTemplates).where(and(eq(cmsCardTemplates.siteId, siteId), isNull(cmsCardTemplates.deletedAt)))
      return rows.map((r) => rowToCard(r))
    },
    findByUid: async (siteId, uid) => {
      const [row] = await db()
        .select()
        .from(cmsCardTemplates)
        .where(and(eq(cmsCardTemplates.siteId, siteId), eq(cmsCardTemplates.uid, uid), isNull(cmsCardTemplates.deletedAt)))
        .limit(1)
      return row ? rowToCard(row) : null
    },
    upsert: async (siteId, input) => {
      const existing = await db()
        .select()
        .from(cmsCardTemplates)
        .where(and(eq(cmsCardTemplates.siteId, siteId), eq(cmsCardTemplates.uid, input.uid), isNull(cmsCardTemplates.deletedAt)))
        .limit(1)
      if (existing[0]) {
        const [row] = await db()
          .update(cmsCardTemplates)
          .set({ ...input, version: Number(existing[0].version) + 1, updatedAt: new Date() })
          .where(eq(cmsCardTemplates.id, existing[0].id))
          .returning()
        return rowToCard(row)
      }
      const [row] = await db().insert(cmsCardTemplates).values({ siteId, ...input }).returning()
      return rowToCard(row)
    },
    softDelete: async (siteId, uid) => {
      const [row] = await db()
        .update(cmsCardTemplates)
        .set({ deletedAt: new Date() })
        .where(and(eq(cmsCardTemplates.siteId, siteId), eq(cmsCardTemplates.uid, uid), isNull(cmsCardTemplates.deletedAt)))
        .returning()
      if (!row) throw new ApiError(404, 'CARD_NOT_FOUND', 'Mod\u00e8le de carte introuvable.')
    },
  }
}
