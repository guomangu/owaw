import type { EmbeddingChunkInput, EmbeddingStore, SimilarHit } from '../../src/cms/ai/embedding-store.js'

function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / ((Math.sqrt(na) || 1) * (Math.sqrt(nb) || 1))
}

/** Store d'embeddings en mémoire (cosinus) pour les tests RAG sans pgvector. */
export function createMemoryEmbeddingStore(): EmbeddingStore & { chunks: EmbeddingChunkInput[] } {
  const chunks: EmbeddingChunkInput[] = []
  const store: EmbeddingStore & { chunks: EmbeddingChunkInput[] } = {
    chunks,
    upsertChunk: async (input) => {
      chunks.push(input)
    },
    deleteForDoc: async (docRowId) => {
      for (let i = chunks.length - 1; i >= 0; i--) if (chunks[i].docRowId === docRowId) chunks.splice(i, 1)
    },
    searchSimilar: async (siteId, embedding, limit, entityUid): Promise<SimilarHit[]> =>
      chunks
        .filter((c) => c.siteId === siteId && (!entityUid || c.entityUid === entityUid))
        .map((c) => ({ docRowId: c.docRowId, chunk: c.chunk, distance: 1 - cosine(embedding, c.embedding) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, limit),
  }
  return store
}
