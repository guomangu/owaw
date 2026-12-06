-- Phase 3 / D11 : Content Releases atomiques multi-documents (publication groupée + preview + rollback).
-- Pas de ON DELETE CASCADE (invariant du dépôt) : nettoyage applicatif côté store.
CREATE TABLE IF NOT EXISTS cms_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft', -- draft | scheduled | published | rolled_back
  scheduled_at timestamptz,
  published_at timestamptz,
  rolled_back_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_releases_site_idx ON cms_releases (site_id, status);

CREATE TABLE IF NOT EXISTS cms_release_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id uuid NOT NULL REFERENCES cms_releases(id),
  doc_row_id uuid NOT NULL REFERENCES cms_documents(id),
  entity_uid text NOT NULL,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb, -- { data, slug, status } à publier
  previous_snapshot jsonb, -- état avant publication (rollback atomique)
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_release_items_release_idx ON cms_release_items (release_id);
CREATE INDEX IF NOT EXISTS cms_release_items_doc_idx ON cms_release_items (doc_row_id);
