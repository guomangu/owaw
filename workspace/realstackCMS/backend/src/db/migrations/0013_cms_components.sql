-- Phase 3 / D08 : composants réutilisables par site (champs `component` et `blocks` polymorphes).
-- Pas de ON DELETE CASCADE (invariant du dépôt) : nettoyage applicatif côté store.
CREATE TABLE IF NOT EXISTS cms_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  uid text NOT NULL,
  display_name text NOT NULL,
  description text,
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id, uid)
);
CREATE INDEX IF NOT EXISTS cms_components_site_idx ON cms_components (site_id);
