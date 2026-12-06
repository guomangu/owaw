import type { SiteDef } from '../registry/registry.types.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import { isLocaleEnabled, localeFallbackChain } from './locale-service.js'

type Row = Awaited<ReturnType<DocumentStore['findByIdOrSlug']>>

/**
 * findByIdOrSlug avec repli sur la chaîne de fallback de la locale demandée
 * (uniquement si la locale demandée est activée sur le site).
 */
export async function findByIdOrSlugWithFallback(
  store: DocumentStore,
  siteResolver: ((siteId: string) => Promise<SiteDef | null>) | undefined,
  siteId: string,
  entityUid: string,
  idOrSlug: string,
  locale: string | undefined
): Promise<Row> {
  const direct = await store.findByIdOrSlug(siteId, entityUid, idOrSlug, locale)
  if (direct || !locale || !siteResolver) return direct
  const site = await siteResolver(siteId)
  if (!site || !isLocaleEnabled(site, locale)) return null
  for (const fallback of localeFallbackChain(site, locale)) {
    const row = await store.findByIdOrSlug(siteId, entityUid, idOrSlug, fallback)
    if (row) return row
  }
  return null
}
