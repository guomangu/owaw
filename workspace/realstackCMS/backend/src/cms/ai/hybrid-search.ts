import type { Embedder } from './embeddings.js'
import type { EmbeddingStore } from './embedding-store.js'
import type { DocumentServiceApi } from '../documents/document-service.js'
import type { DocumentEnvelope } from '../documents/document.types.js'

export interface HybridSearchDeps {
  service: DocumentServiceApi
  embeddings: EmbeddingStore
  embedder: Embedder
}

export interface HybridHit {
  doc: DocumentEnvelope
  score: number
  lexical: boolean
  semantic: boolean
}
export type StudioSearchHit = HybridHit & { label: string; entityUid: string; status: string }

/** RRF (Reciprocal Rank Fusion) : score = Σ 1/(k + rang), k = 60. */
export function rrfScore(ranks: number[], k = 60): number {
  return ranks.reduce((s, r) => s + 1 / (k + r), 0)
}

/**
 * Recherche hybride (D14) : plein texte PostgreSQL + similarité cosinus pgvector,
 * fusionnés par RRF. Respecte les droits via le service de documents (RBAC appelant).
 */
export async function hybridSearch(deps: HybridSearchDeps, opts: { siteId: string; entityUid: string; q: string; limit?: number }): Promise<StudioSearchHit[]> {
  const limit = Math.max(1, Math.min(opts.limit ?? 20, 100))
  const [qvec] = await deps.embedder.embed([opts.q])
  const [similar, lexical] = await Promise.all([
    deps.embeddings.searchSimilar(opts.siteId, qvec, limit * 3, opts.entityUid),
    deps.service.findMany({ q: opts.q, limit: limit * 3, status: 'published' }),
  ])
  const byId = new Map<string, HybridHit>()
  similar.forEach((hit, rank) => {
    const existing = byId.get(hit.docRowId)
    if (existing) existing.score += 1 / (60 + rank)
    else byId.set(hit.docRowId, { doc: { id: hit.docRowId } as DocumentEnvelope, score: 1 / (60 + rank), lexical: false, semantic: true })
  })
  lexical.items.forEach((doc, rank) => {
    const existing = byId.get(doc.id)
    if (existing) {
      existing.score += 1 / (60 + rank)
      existing.lexical = true
      existing.doc = doc
    } else {
      byId.set(doc.id, { doc, score: 1 / (60 + rank), lexical: true, semantic: false })
    }
  })
  // hydrater les hits purement sémantiques via findOne (le service applique le statut publié)
  for (const hit of byId.values()) {
    if (!hit.lexical) {
      const full = await deps.service.findOne(hit.doc.id, { status: 'published' })
      if (full) hit.doc = full
    }
  }
  return [...byId.values()].filter((h) => h.doc.data).sort((a, b) => b.score - a.score).slice(0, limit).map((hit) => ({
    ...hit, label: String(hit.doc.data.title ?? hit.doc.data.name ?? hit.doc.slug ?? hit.doc.id),
    entityUid: hit.doc.entityUid ?? opts.entityUid, status: hit.doc.status ?? 'published',
  }))
}

export async function searchStudio(deps: HybridSearchDeps, opts: { siteId: string; entityUid: string; q: string; limit?: number }) {
  const items = await hybridSearch(deps, opts)
  return { items, resultCount: items.length }
}
