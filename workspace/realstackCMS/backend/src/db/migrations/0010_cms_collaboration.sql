-- Chantier 9 (collaboration) : verrous souples (soft locks) par document, TTL ~30s via heartbeat.
-- Pas de FK en cascade (invariant du dépôt) : le nettoyage se fait dans le LockStore (releaseForDoc).
CREATE TABLE IF NOT EXISTS cms_document_locks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_row_id uuid NOT NULL,
  user_id text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cms_doc_locks_doc_idx ON cms_document_locks (doc_row_id);
CREATE INDEX IF NOT EXISTS cms_doc_locks_expires_idx ON cms_document_locks (expires_at);
