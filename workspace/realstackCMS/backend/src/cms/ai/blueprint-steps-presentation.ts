import { randomUUID } from 'node:crypto'
import type { EntityStore, FieldStore } from '../admin/entity-store.types.js'
import type { SiteStore } from '../admin/site-store.js'
import type { CardStore } from '../cards/card-repo.js'
import type { ViewStore } from '../views/view-repo.js'
import type { PageStore } from '../pages/page-repo.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { Blueprint } from './blueprint.schema.js'

export interface StepDeps {
  sites: SiteStore
  entities: EntityStore
  fields: FieldStore
  cards: CardStore
  views: ViewStore
  pages: PageStore
  docStore: DocumentStore
  registry: SchemaRegistry
}

export interface StepSummary {
  created: number
  updated: number
}

import { buildSearchText, extractGeo, autoSlug } from '../documents/search-indexer.js'
import { resolveRelations, syncRelations } from '../documents/relation-sync.js'
import { validateDocumentData } from '../registry/zod-compiler.js'

/** Étapes E-G : card templates, vues, pages (upsert). */
export async function applyPresentationSteps(deps: StepDeps, bp: Blueprint, siteId: string, summary: StepSummary): Promise<void> {
  for (const card of bp.cardTemplates) {
    if (await deps.cards.findByUid(siteId, card.uid)) summary.updated += 1
    else summary.created += 1
    await deps.cards.upsert(siteId, card as never)
  }
  for (const view of bp.views) {
    if (await deps.views.findByUid(siteId, view.uid)) summary.updated += 1
    else summary.created += 1
    await deps.views.upsert(siteId, view as never)
  }
  const existingPages = await deps.pages.listBySite(siteId)
  for (const page of bp.pages) {
    const found = existingPages.find((p) => p.path === page.path && p.locale === page.locale)
    if (found) summary.updated += 1
    else summary.created += 1
    await deps.pages.upsert(siteId, found?.id ?? null, page as never)
  }
}

/** Étape H : seedDocuments avec r\u00e9solution des $ref symboliques. */
export async function applySeedDocuments(deps: StepDeps, bp: Blueprint, siteId: string, summary: StepSummary): Promise<void> {
  const schema = await deps.registry.getSchema(siteId)
  const byUid = new Map(schema.entityTypes.map((e) => [e.uid, e]))
  const refToId = new Map<string, string>()
  for (const seed of bp.seedDocuments) {
    const entity = byUid.get(seed.entityUid)
    if (!entity) continue
    const existing = seed.ref ? refToId.get(`$${seed.ref}`) : undefined
    if (existing) continue
    const validation = validateDocumentData(entity, seed.data)
    if (!validation.success) throw new Error(`seedDocument ${seed.ref ?? seed.entityUid} invalide: ${JSON.stringify(validation.errors)}`)
    const geo = extractGeo(entity, seed.data)
    const row = await deps.docStore.insertDocument({
      documentId: randomUUID(),
      siteId,
      entityTypeId: entity.id,
      entityUid: entity.uid,
      slug: seed.slug ?? autoSlug(entity, seed.data),
      locale: seed.locale,
      status: seed.status,
      data: seed.data,
      searchText: buildSearchText(entity, seed.data),
      latitude: geo.latitude,
      longitude: geo.longitude,
      externalSource: null,
      externalId: null,
      authorId: null,
      publishedAt: seed.status === 'published' ? new Date() : null,
      scheduledAt: null,
        scheduledUnpublishAt: null,
      version: 1,
      deletedAt: null,
    })
    if (seed.ref) refToId.set(`$${seed.ref}`, row.id)
    if (seed.relations) {
      const resolved: Record<string, string | string[]> = {}
      for (const [field, value] of Object.entries(seed.relations)) {
        const ids = (Array.isArray(value) ? value : [value]).map((v) => (v.startsWith('$') ? refToId.get(v) : v))
        resolved[field] = (Array.isArray(value) ? ids : ids[0]) as string | string[]
      }
      await syncRelations(deps.docStore, siteId, row, await resolveRelations({ store: deps.docStore, siteId }, entity, resolved))
    }
    summary.created += 1
  }
}
