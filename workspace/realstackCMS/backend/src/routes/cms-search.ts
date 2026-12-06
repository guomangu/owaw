import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import { applyFieldRules } from '../cms/auth/field-row-rules.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import type { Embedder } from '../cms/ai/embeddings.js'
import type { EmbeddingStore } from '../cms/ai/embedding-store.js'
import { hybridSearch } from '../cms/ai/hybrid-search.js'

const SemanticBodySchema = z.object({
  q: z.string().trim().min(1).max(500),
  limit: z.number().int().min(1).max(100).optional(),
})

export interface SearchDeps {
  sites: SiteStore
  service: ReturnType<typeof createDocumentService>
  embeddings: EmbeddingStore
  embedder: Embedder
  authorizer?: Authorizer
}

/** Recherche hybride sémantique (D14) : POST /api/v1/cms/:site/:entity/semantic (RRF plein texte + pgvector). */
export function createSearchRouter(deps: SearchDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.post('/api/v1/cms/:siteSlug/:entityUid/semantic', async (c) => {
    const actor = await auth.authorize(c, 'content:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const body = SemanticBodySchema.parse(await c.req.json().catch(() => ({})))
    const hits = await hybridSearch(
      { service: deps.service.documents(site.id, c.req.param('entityUid') as string), embeddings: deps.embeddings, embedder: deps.embedder },
      { siteId: site.id, entityUid: c.req.param('entityUid') as string, q: body.q, limit: body.limit }
    )
    return c.json({ items: hits.map((h) => ({ ...applyFieldRules(h.doc, actor.fieldRules), score: h.score, lexical: h.lexical, semantic: h.semantic })) })
  })

  return router
}
