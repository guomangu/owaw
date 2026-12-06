import { eq } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { cmsDocuments, cmsReleaseItems, cmsReleases } from '../db/schema.js'

export interface ReleasePublishPayload {
  releaseId: string
  siteId: string
  mode?: 'require_all_ready' | 'publish_ready_only'
}

export interface ReleaseDocRow {
  id: string
  data: Record<string, unknown>
  slug: string | null
  status: string
  version: number
}

export interface ReleasePublishDeps {
  findRelease: (releaseId: string) => Promise<{ id: string; siteId: string; status: string } | null>
  listItems: (releaseId: string) => Promise<{ id: string; docRowId: string; snapshot: Record<string, unknown>; action?: 'publish' | 'unpublish'; ready?: boolean }[]>
  findDoc: (docRowId: string) => Promise<ReleaseDocRow | null>
  savePrevious: (itemId: string, snapshot: Record<string, unknown>) => Promise<void>
  applySnapshot: (docRowId: string, snapshot: Record<string, unknown>, previous: ReleaseDocRow) => Promise<void>
  setReleasePublished: (releaseId: string) => Promise<void>
  /** Transaction SQL (atomicité) ; par défaut : séquentiel. */
  tx?: <T>(fn: () => Promise<T>) => Promise<T>
}

/**
 * Publie une release atomiquement (D11) : sauvegarde l'état précédent de chaque item
 * (rollback) puis applique le snapshot, le tout dans une transaction si fournie.
 */
export async function runReleasePublish(deps: ReleasePublishDeps, payload: ReleasePublishPayload): Promise<{ published: string[]; publishedCount?: number; unpublishedCount?: number; skippedItems?: string[] }> {
  const release = await deps.findRelease(payload.releaseId)
  if (!release || release.siteId !== payload.siteId || release.status === 'published') return { published: [] }
  const items = await deps.listItems(payload.releaseId)
  const skippedItems = items.filter((item) => item.ready === false).map((item) => item.id)
  if (payload.mode === 'require_all_ready' && skippedItems.length) return { published: [], publishedCount: 0, unpublishedCount: 0, skippedItems }
  const run = deps.tx ?? (async <T>(fn: () => Promise<T>) => fn())
  const published = await run(async () => {
    const done: string[] = []
    let unpublishedCount = 0
    for (const item of items.filter((entry) => entry.ready !== false)) {
      const doc = await deps.findDoc(item.docRowId)
      if (!doc) continue
      await deps.savePrevious(item.id, { data: doc.data, slug: doc.slug, status: doc.status })
      const snap = item.snapshot as { data?: Record<string, unknown>; slug?: string | null; status?: string }
      await deps.applySnapshot(item.docRowId, item.action === 'unpublish' ? { ...snap, status: 'draft' } : snap, doc)
      if (item.action === 'unpublish') unpublishedCount += 1
      else done.push(item.docRowId)
    }
    await deps.setReleasePublished(payload.releaseId)
    return { done, unpublishedCount }
  })
  return { published: published.done, publishedCount: published.done.length, unpublishedCount: published.unpublishedCount, skippedItems }
}

/** Deps réels Drizzle/Postgres (transaction SQL unique). */
export function createRealReleasePublishDeps(): ReleasePublishDeps {
  const db = () => getDb()
  return {
    findRelease: async (releaseId) => {
      const [row] = await db().select().from(cmsReleases).where(eq(cmsReleases.id, releaseId)).limit(1)
      return row ? { id: row.id, siteId: row.siteId, status: row.status } : null
    },
    listItems: async (releaseId) => {
      const rows = await db().select().from(cmsReleaseItems).where(eq(cmsReleaseItems.releaseId, releaseId))
      return rows.map((r) => ({ id: r.id, docRowId: r.docRowId, snapshot: (r.snapshot ?? {}) as Record<string, unknown> }))
    },
    findDoc: async (docRowId) => {
      const [row] = await db().select().from(cmsDocuments).where(eq(cmsDocuments.id, docRowId)).limit(1)
      return row ? { id: row.id, data: row.data as Record<string, unknown>, slug: row.slug, status: row.status, version: row.version } : null
    },
    savePrevious: async (itemId, snapshot) => {
      await db().update(cmsReleaseItems).set({ previousSnapshot: snapshot }).where(eq(cmsReleaseItems.id, itemId))
    },
    applySnapshot: async (docRowId, snapshot, previous) => {
      const state = snapshot as { data?: Record<string, unknown>; slug?: string | null; status?: string }
      await db()
        .update(cmsDocuments)
        .set({ data: (state.data ?? previous.data) as never, slug: (state.slug ?? previous.slug) as never, status: state.status ?? 'published', publishedAt: state.status === 'draft' ? null : new Date(), version: previous.version + 1 })
        .where(eq(cmsDocuments.id, docRowId))
    },
    setReleasePublished: async (releaseId) => {
      await db().update(cmsReleases).set({ status: 'published', publishedAt: new Date(), scheduledAt: null }).where(eq(cmsReleases.id, releaseId))
    },
    tx: <T>(fn: () => Promise<T>) => db().transaction(fn) as Promise<T>,
  }
}
