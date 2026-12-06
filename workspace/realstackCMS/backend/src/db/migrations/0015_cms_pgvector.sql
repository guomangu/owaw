-- Phase 4 / D14 : RAG natif pgvector (extension vector + embeddings de documents, index HNSW cosinus).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS cms_document_embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  doc_row_id uuid NOT NULL REFERENCES cms_documents(id),
  entity_uid text NOT NULL,
  chunk text NOT NULL,
  embedding vector(1536) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_embeddings_doc_idx ON cms_document_embeddings (doc_row_id);
CREATE INDEX IF NOT EXISTS cms_embeddings_site_idx ON cms_document_embeddings (site_id, entity_uid);
-- Index vectoriel HNSW (cosine) pour la recherche sémantique rapide.
CREATE INDEX IF NOT EXISTS cms_embeddings_hnsw_idx ON cms_document_embeddings USING hnsw (embedding vector_cosine_ops);
