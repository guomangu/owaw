import { ApiError } from '../../lib/errors.js'
import type { SiteStore } from '../admin/site-store.js'
import type { EntityTypeDef, SiteDef } from '../registry/registry.types.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import type { ActorContext, DocumentEnvelope } from '../documents/document.types.js'
import { createDocumentService } from '../documents/document-service.js'
import type { EventBus } from '../events/event-bus.js'
import type { TagCache } from '../cache/tag-cache.js'
import { isLocaleEnabled } from './locale-service.js'

export interface TranslateInput {
  entityUid: string
  documentId: string
  targetLocale: string
  translations?: Record<string, unknown>
}

export interface TranslateDeps {
  sites: SiteStore
  docStore: DocumentStore
  registry: SchemaRegistry
  tagCache?: TagCache
  events?: EventBus
}

/** Données traduites : champs localisés remplacés, champs non localisés recopiés (partagés). */
export function buildTranslatedData(entity: EntityTypeDef, source: Record<string, unknown>, translations: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = { ...source }
  for (const field of entity.fields) {
    if (field.localized && field.name in translations) data[field.name] = translations[field.name]
  }
  return data
}

/** Crée un brouillon traduit dans la locale cible (snapshot via révision v1 + événement document.translated). */
export async function translateDocumentDraft(deps: TranslateDeps, site: SiteDef, input: TranslateInput, actor: ActorContext): Promise<DocumentEnvelope> {
  if (!isLocaleEnabled(site, input.targetLocale)) {
    throw new ApiError(400, 'LOCALE_NOT_ENABLED', `Locale "${input.targetLocale}" non activée sur ce site.`)
  }
  const service = createDocumentService({
    store: deps.docStore,
    registry: deps.registry,
    tagCache: deps.tagCache,
    events: deps.events,
    siteResolver: (id) => deps.sites.findById(id),
  })
  const api = service.documents(site.id, input.entityUid)
  const source = (await api.findOne(input.documentId, { status: 'all' })) ?? (await api.findOne(input.documentId, { status: 'all', locale: site.defaultLocale }))
  if (!source) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document source introuvable.')
  const entity = await deps.registry.entity(site.id, input.entityUid)
  const data = buildTranslatedData(entity, source.data, input.translations ?? {})
  const slug = source.slug ? `${source.slug}-${input.targetLocale}` : null
  const draft = await api.create({ data, locale: input.targetLocale, status: 'draft', slug }, actor)
  await deps.events?.emit({
    type: 'document.translated',
    siteId: site.id,
    documentId: draft.id,
    entityUid: input.entityUid,
    payload: { sourceDocumentId: source.id, sourceLocale: source.locale, targetLocale: input.targetLocale, status: draft.status },
  })
  return draft
}
