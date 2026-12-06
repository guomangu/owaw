import { index, pgTable, text, timestamp, uuid, vector } from 'drizzle-orm/pg-core'
import { cmsSites } from './sites.js'
import { cmsDocuments } from './documents.js'

export const EMBEDDING_DIM = 1536

/** Embeddings pgvector des chunks de documents (D14) — index HNSW en migration 0015. */
export const cmsDocumentEmbeddings = pgTable(
  'cms_document_embeddings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    siteId: uuid('site_id').notNull().references(() => cmsSites.id),
    docRowId: uuid('doc_row_id').notNull().references(() => cmsDocuments.id),
    entityUid: text('entity_uid').notNull(),
    chunk: text('chunk').notNull(),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIM }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cms_embeddings_doc_idx').on(table.docRowId), index('cms_embeddings_site_idx').on(table.siteId, table.entityUid)]
)
