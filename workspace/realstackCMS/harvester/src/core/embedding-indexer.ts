import { eq } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { cmsDocuments } from '../db/schema.js'
import { mockEmbed } from './embed-mock.js'

export const EMBEDDING_QUEUE = 'cms-embedding-index'
export const EMBEDDING_DIM = Number(process.env.EMBEDDING_DIM ?? 1536)
const CHUNK_SIZE = 800

export interface IndexerDeps {
  embed: (texts: string[]) => Promise<number[][]>
  upsertChunk: (input: { siteId: string; docRowId: string; entityUid: string; chunk: string; embedding: number[] }) => Promise<void>
  deleteForDoc: (docRowId: string) => Promise<void>
  findDoc: (docRowId: string) => Promise<{ id: string; siteId: string; entityUid: string; status: string; data: Record<string, unknown>; searchText: string | null } | null>
}

/** Découpe un texte en chunks de ~CHUNK_SIZE caractères (par mots). */
export function chunkText(text: string, size = CHUNK_SIZE): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  let current = ''
  for (const w of words) {
    if ((current + ' ' + w).length > size && current) {
      chunks.push(current)
      current = w
    } else current = current ? `${current} ${w}` : w
  }
  if (current) chunks.push(current)
  return chunks.length ? chunks : [text.slice(0, size)]
}

/** Indexe (ou réindexe) un document publié : chunks du searchText → embeddings → upsert. */
export async function indexDocument(deps: IndexerDeps, payload: { siteId: string; docRowId: string; entityUid: string }): Promise<{ chunks: number }> {
  const doc = await deps.findDoc(payload.docRowId)
  if (!doc || doc.status !== 'published' || doc.siteId !== payload.siteId) return { chunks: 0 }
  const text = doc.searchText ?? JSON.stringify(doc.data)
  const chunks = chunkText(text)
  const vectors = await deps.embed(chunks)
  await deps.deleteForDoc(doc.id)
  for (let i = 0; i < chunks.length; i++) {
    await deps.upsertChunk({ siteId: doc.siteId, docRowId: doc.id, entityUid: doc.entityUid, chunk: chunks[i], embedding: vectors[i] })
  }
  return { chunks: chunks.length }
}

/** Supprime les embeddings d'un document supprimé. */
export async function deindexDocument(deps: IndexerDeps, payload: { docRowId: string }): Promise<void> {
  await deps.deleteForDoc(payload.docRowId)
}

/** Deps réels : embedder mock déterministe (ou provider via env côté backend) + Drizzle pgvector. */
export function createRealIndexerDeps(): IndexerDeps {
  return {
    embed: async (texts) => texts.map((t) => mockEmbed(t, EMBEDDING_DIM)),
    findDoc: async (docRowId) => {
      const [row] = await getDb().select().from(cmsDocuments).where(eq(cmsDocuments.id, docRowId)).limit(1)
      return row ? { id: row.id, siteId: row.siteId, entityUid: row.entityUid, status: row.status, data: row.data as Record<string, unknown>, searchText: row.searchText } : null
    },
    upsertChunk: async (input) => {
      const { cmsDocumentEmbeddings } = await import('../db/schema.js')
      await getDb().insert(cmsDocumentEmbeddings).values({ siteId: input.siteId, docRowId: input.docRowId, entityUid: input.entityUid, chunk: input.chunk, embedding: input.embedding })
    },
    deleteForDoc: async (docRowId) => {
      const { cmsDocumentEmbeddings } = await import('../db/schema.js')
      await getDb().delete(cmsDocumentEmbeddings).where(eq(cmsDocumentEmbeddings.docRowId, docRowId))
    },
  }
}
