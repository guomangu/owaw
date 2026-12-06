import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsDocumentEmbeddings } from '../../db/schema/embeddings.js'
import type { EmbeddingStore, SimilarHit } from './embedding-store.js'

/** EmbeddingStore pgvector : distance cosinus (`<=>`) via HNSW. */
export function createDrizzleEmbeddingStore(): EmbeddingStore {
  const db = () => getDb()
  return {
    upsertChunk: async (input) => {
      await db()
        .insert(cmsDocumentEmbeddings)
        .values({ siteId: input.siteId, docRowId: input.docRowId, entityUid: input.entityUid, chunk: input.chunk, embedding: input.embedding })
    },
    deleteForDoc: async (docRowId) => {
      await db().delete(cmsDocumentEmbeddings).where(eq(cmsDocumentEmbeddings.docRowId, docRowId))
    },
    searchSimilar: async (siteId, embedding, limit, entityUid) => {
      const vec = `[${embedding.join(',')}]`
      const cond = entityUid ? and(eq(cmsDocumentEmbeddings.siteId, siteId), eq(cmsDocumentEmbeddings.entityUid, entityUid)) : eq(cmsDocumentEmbeddings.siteId, siteId)
      const rows = await db()
        .select({ docRowId: cmsDocumentEmbeddings.docRowId, chunk: cmsDocumentEmbeddings.chunk, distance: sql<number>`${cmsDocumentEmbeddings.embedding} <=> ${vec}::vector` })
        .from(cmsDocumentEmbeddings)
        .where(cond)
        .orderBy(sql`${cmsDocumentEmbeddings.embedding} <=> ${vec}::vector`)
        .limit(limit)
      return rows.map((r) => ({ docRowId: r.docRowId, chunk: r.chunk, distance: Number(r.distance) }) as SimilarHit)
    },
  }
}
