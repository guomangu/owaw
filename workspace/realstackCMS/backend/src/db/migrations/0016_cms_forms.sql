-- Phase 4 / D12 : plugin Formulaires officiel (définitions + soumissions, anti-spam applicatif).
-- Pas de ON DELETE CASCADE (invariant du dépôt) : nettoyage applicatif côté store.
CREATE TABLE IF NOT EXISTS cms_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid REFERENCES cms_sites(id),
  uid text NOT NULL,
  name text NOT NULL,
  entity_uid text,
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  honeypot text NOT NULL DEFAULT 'website',
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cms_forms_site_uid ON cms_forms (site_id, uid);
CREATE INDEX IF NOT EXISTS cms_forms_site_idx ON cms_forms (site_id, status);

CREATE TABLE IF NOT EXISTS cms_form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid REFERENCES cms_sites(id),
  form_id uuid NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  status text NOT NULL DEFAULT 'received', -- 'received' | 'spam'
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_form_sub_site_idx ON cms_form_submissions (site_id, form_id, created_at);
