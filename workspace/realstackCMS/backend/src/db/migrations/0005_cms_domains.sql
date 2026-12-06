-- Domaines personnalisés par site : vérification DNS (TXT _realstack-verify) + statut TLS
-- (Caddy on-demand TLS interroge GET /internal/tls-ask?domain=...).
-- NB : ON DELETE CASCADE ici uniquement car un domaine est une config jetable attachée au site.
CREATE TABLE IF NOT EXISTS cms_site_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id) ON DELETE CASCADE,
  hostname text NOT NULL,
  role text NOT NULL DEFAULT 'alias' CHECK (role IN ('primary', 'alias', 'preview', 'api')),
  redirect_to_primary boolean NOT NULL DEFAULT false,
  verification_token text NOT NULL,
  dns_status text NOT NULL DEFAULT 'pending' CHECK (dns_status IN ('pending', 'verified', 'failed')),
  tls_status text NOT NULL DEFAULT 'pending' CHECK (tls_status IN ('pending', 'active', 'error')),
  verified_at timestamptz,
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_site_domains_hostname_idx ON cms_site_domains (hostname);
CREATE INDEX IF NOT EXISTS cms_site_domains_site_idx ON cms_site_domains (site_id, role);
