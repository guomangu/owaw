export interface EmbeddingChunkInput {
  siteId: string
  docRowId: string
  entityUid: string
  chunk: string
  embedding: number[]
}

export interface SimilarHit {
  docRowId: string
  chunk: string
  distance: number
}

/** Port de persistance des embeddings (pgvector en prod, mémoire en test). */
export interface EmbeddingStore {
  upsertChunk: (input: EmbeddingChunkInput) => Promise<void>
  deleteForDoc: (docRowId: string) => Promise<void>
  searchSimilar: (siteId: string, embedding: number[], limit: number, entityUid?: string) => Promise<SimilarHit[]>
}
