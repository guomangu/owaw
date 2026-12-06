-- Phase 2 / D07 : moteur de redirections HTTP par site (301/302/307/308/410, wildcard ou regex, compteur d'impacts).
-- Pas de ON DELETE CASCADE (invariant du dépôt) : nettoyage applicatif côté store.
CREATE TABLE IF NOT EXISTS cms_redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  source_path text NOT NULL,
  target_path text NOT NULL,
  status_code integer NOT NULL CHECK (status_code IN (301, 302, 307, 308, 410)),
  is_regex boolean NOT NULL DEFAULT false,
  hit_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_redirects_site_idx ON cms_redirects (site_id, source_path);
