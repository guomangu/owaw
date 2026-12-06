import { findByIdOrSlugWithFallback } from '../i18n/document-locale-fallback.js'
import { populateDocuments } from './populate-engine.js'
import { popCtx, toEnvelope } from './document-context.js'
import { releaseOverride } from '../releases/release-service.js'
import type { DocumentQuery, DocumentEnvelope } from './document.types.js'
import type { DocumentRow } from './document-store.types.js'
import type { DocumentServiceDeps } from './document-service.js'
import type { EntityTypeDef } from '../registry/registry.types.js'
import { projectDocumentData } from './document-projection.js'

type Common = (siteId: string, entityUid: string) => Promise<{ entity: EntityTypeDef; byUid: Map<string, EntityTypeDef> }>

/** findOne avec repli locale + override de preview de release (D11, `?releaseId=`). */
export function makeFindOne(deps: DocumentServiceDeps, common: Common, siteId: string, entityUid: string) {
  return async (idOrSlug: string, opts: Pick<DocumentQuery, 'fields' | 'populate' | 'locale' | 'status' | 'releaseId'> = {}): Promise<DocumentEnvelope | null> => {
    const { entity, byUid } = await common(siteId, entityUid)
    let row: DocumentRow | null = await findByIdOrSlugWithFallback(deps.store, deps.siteResolver, siteId, entityUid, idOrSlug, opts.locale === '*' ? undefined : opts.locale)
    if (!row) return null
    if (opts.releaseId && deps.releases) {
      const item = await releaseOverride(deps.releases, opts.releaseId, row.id)
      if (item) {
        const snap = item.snapshot as { data?: Record<string, unknown>; slug?: string | null; status?: string }
        row = { ...row, data: snap.data ?? row.data, slug: snap.slug ?? row.slug, status: (snap.status ?? row.status) as DocumentRow['status'] }
      }
    }
    const wanted = opts.status ?? 'published'
    if (wanted !== 'all' && row.status !== wanted) return null
    const populated = await populateDocuments([row], opts.populate, popCtx(entity, byUid, deps.store))
    return { ...toEnvelope(row, populated.get(row.id) ?? {}), data: projectDocumentData(row.data, opts.fields) }
  }
}
