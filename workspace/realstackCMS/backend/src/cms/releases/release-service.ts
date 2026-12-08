import { ApiError } from '../../lib/errors.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import type { EventBus } from '../events/event-bus.js'
import type { TagCache } from '../cache/tag-cache.js'
import type { ReleaseDef, ReleaseItem, ReleaseStore } from './release-store.js'

export interface ReleaseServiceDeps {
  releases: ReleaseStore
  docStore: DocumentStore
  tagCache?: TagCache
  events?: EventBus
  /** Exécute fn dans une transaction SQL (atomicité release). Par défaut : séquentiel. */
  tx?: <T>(fn: () => Promise<T>) => Promise<T>
}

export interface PublishResult {
  release: ReleaseDef
  published: string[]
}

/** Snapshot du contenu cible d'un document pour une release. */
export async function snapshotOfDoc(docStore: DocumentStore, docRowId: string): Promise<Record<string, unknown>> {
  const [row] = await docStore.docsByIds([docRowId])
  if (!row) throw new ApiError(404, 'DOC_NOT_FOUND', `Document ${docRowId} introuvable.`)
  return { data: row.data, slug: row.slug, status: row.status }
}

/**
 * Publie une release atomiquement : pour chaque item, sauvegarde l'état précédent
 * (rollback) puis applique le snapshot (data + status published), le tout dans `tx`.
 */
export async function publishRelease(deps: ReleaseServiceDeps, releaseId: string): Promise<PublishResult> {
  const release = await deps.releases.get(releaseId)
  if (!release) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
  if (release.status === 'published') throw new ApiError(409, 'RELEASE_ALREADY_PUBLISHED', 'Release déjà publiée.')
  const items = await deps.releases.listItems(releaseId)
  if (items.length === 0) throw new ApiError(400, 'RELEASE_EMPTY', 'Release sans document.')
  const run = deps.tx ?? (async <T>(fn: () => Promise<T>) => fn())
  const published = await run(async () => {
    const done: string[] = []
    for (const item of items) {
      const [current] = await deps.docStore.docsByIds([item.docRowId])
      if (!current) throw new ApiError(404, 'DOC_NOT_FOUND', `Document ${item.docRowId} introuvable.`)
      await deps.releases.setItemPrevious(item.id, { data: current.data, slug: current.slug, status: current.status })
      const snap = item.snapshot as { data?: Record<string, unknown>; slug?: string | null }
      await deps.docStore.updateDocument(item.docRowId, {
        data: snap.data ?? current.data,
        slug: snap.slug ?? current.slug,
        status: 'published',
        publishedAt: new Date(),
        version: current.version + 1,
      })
      done.push(item.docRowId)
    }
    await deps.releases.setStatus(releaseId, 'published', { publishedAt: new Date().toISOString(), scheduledAt: null })
    return done
  })
  await deps.tagCache?.invalidateTags([`site:${release.siteId}`])
  await deps.events?.emit({ type: 'release.published', siteId: release.siteId, payload: { releaseId, documents: published } })
  const updated = (await deps.releases.get(releaseId)) as ReleaseDef
  return { release: updated, published }
}

/** Rollback atomique d'une release publiée : restaure les previousSnapshot de chaque item. */
export async function rollbackRelease(deps: ReleaseServiceDeps, releaseId: string): Promise<ReleaseDef> {
  const release = await deps.releases.get(releaseId)
  if (!release) throw new ApiError(404, 'RELEASE_NOT_FOUND', 'Release introuvable.')
  if (release.status !== 'published') throw new ApiError(409, 'RELEASE_NOT_PUBLISHED', 'Seule une release publiée peut être annulée.')
  const items = await deps.releases.listItems(releaseId)
  const run = deps.tx ?? (async <T>(fn: () => Promise<T>) => fn())
  await run(async () => {
    for (const item of items) {
      if (!item.previousSnapshot) continue
      const [current] = await deps.docStore.docsByIds([item.docRowId])
      const prev = item.previousSnapshot as { data?: Record<string, unknown>; slug?: string | null; status?: string }
      await deps.docStore.updateDocument(item.docRowId, {
        data: prev.data ?? current?.data ?? {},
        slug: prev.slug ?? current?.slug ?? null,
        status: (prev.status ?? 'published') as never,
        version: (current?.version ?? 0) + 1,
      })
    }
    await deps.releases.setStatus(releaseId, 'rolled_back', { rolledBackAt: new Date().toISOString() })
  })
  await deps.tagCache?.invalidateTags([`site:${release.siteId}`])
  await deps.events?.emit({ type: 'release.rolled_back', siteId: release.siteId, payload: { releaseId } })
  return (await deps.releases.get(releaseId)) as ReleaseDef
}

/** Override de preview : contenu d'un document dans la perspective d'une release. */
export async function releaseOverride(releases: ReleaseStore, releaseId: string, docRowId?: string): Promise<ReleaseItem | null> {
  const items = await releases.listItems(releaseId)
  return items.find((i) => !docRowId || i.docRowId === docRowId) ?? null
}

export { createReleasePublisher, publishReleaseBundle } from './release-publish-service.js'
