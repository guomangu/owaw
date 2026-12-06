import { randomUUID } from 'node:crypto'
import { ApiError } from '../../src/lib/errors.js'
import type { ReleaseDef, ReleaseInput, ReleaseItem, ReleaseItemInput, ReleaseStore } from '../../src/cms/releases/release-store.js'

/** ReleaseStore mémoire pour tests. */
export function createMemoryReleaseStore(): ReleaseStore & { releases: Map<string, ReleaseDef>; items: Map<string, ReleaseItem> } {
  const releases = new Map<string, ReleaseDef>()
  const items = new Map<string, ReleaseItem>()
  const now = () => new Date().toISOString()
  return {
    releases,
    items,
    create: async (siteId, input: ReleaseInput) => {
      const row: ReleaseDef = {
        id: randomUUID(), siteId, name: input.name, description: input.description ?? null, status: 'draft',
        scheduledAt: null, publishedAt: null, rolledBackAt: null, createdBy: input.createdBy ?? null, createdAt: now(), updatedAt: now(),
      }
      releases.set(row.id, row)
      return { ...row }
    },
    listBySite: async (siteId) => [...releases.values()].filter((r) => r.siteId === siteId).map((r) => ({ ...r })),
    get: async (id) => {
      const row = releases.get(id)
      return row ? { ...row } : null
    },
    setStatus: async (id, status, patch = {}) => {
      const row = releases.get(id)
      if (!row) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
      Object.assign(row, { status, ...(patch.scheduledAt !== undefined ? { scheduledAt: patch.scheduledAt } : {}), ...(patch.publishedAt !== undefined ? { publishedAt: patch.publishedAt } : {}), ...(patch.rolledBackAt !== undefined ? { rolledBackAt: patch.rolledBackAt } : {}), updatedAt: now() })
    },
    delete: async (id) => {
      for (const [itemId, item] of items) if (item.releaseId === id) items.delete(itemId)
      releases.delete(id)
    },
    addItem: async (releaseId, input: ReleaseItemInput) => {
      const row: ReleaseItem = { id: randomUUID(), releaseId, docRowId: input.docRowId, entityUid: input.entityUid, snapshot: input.snapshot, previousSnapshot: null, createdAt: now() }
      items.set(row.id, row)
      return { ...row }
    },
    listItems: async (releaseId) => [...items.values()].filter((i) => i.releaseId === releaseId).map((i) => ({ ...i })),
    removeItem: async (id) => {
      items.delete(id)
    },
    setItemPrevious: async (itemId, snapshot) => {
      const row = items.get(itemId)
      if (row) row.previousSnapshot = snapshot
    },
  }
}
