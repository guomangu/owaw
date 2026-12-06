import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { SchemaRegistry } from '../cms/registry/schema-registry.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import type { DocumentStore } from '../cms/documents/document-store.types.js'
import type { EventBus } from '../cms/events/event-bus.js'
import type { TagCache } from '../cms/cache/tag-cache.js'
import { translateDocumentDraft } from '../cms/i18n/translate-service.js'

const TranslateSchema = z.object({
  targetLocale: z.string().min(2).max(10),
  translations: z.record(z.string(), z.unknown()).optional(),
})

export interface I18nDeps {
  sites: SiteStore
  service: ReturnType<typeof createDocumentService>
  docStore: DocumentStore
  registry: SchemaRegistry
  tagCache?: TagCache
  events?: EventBus
  authorizer?: Authorizer
}

/** Traduction assistée REST : POST .../translate -> brouillon en locale cible (équivalent MCP cms_translate_document_blueprint). */
export function createI18nRouter(deps: I18nDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.post('/api/v1/cms/:siteSlug/:entityUid/:docId/translate', async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const siteSlug = c.req.param('siteSlug') as string
    const entityUid = c.req.param('entityUid') as string
    const site = await deps.sites.findBySlug(siteSlug)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const doc = await deps.service.documents(site.id, entityUid).findOne(c.req.param('docId') as string, { status: 'all' })
    if (!doc) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document introuvable.')
    const body = TranslateSchema.parse(await c.req.json().catch(() => ({})))
    const draft = await translateDocumentDraft(
      { sites: deps.sites, docStore: deps.docStore, registry: deps.registry, tagCache: deps.tagCache, events: deps.events },
      site,
      { entityUid, documentId: doc.id, targetLocale: body.targetLocale, translations: body.translations },
      actor
    )
    return c.json(draft, 201)
  })

  return router
}
