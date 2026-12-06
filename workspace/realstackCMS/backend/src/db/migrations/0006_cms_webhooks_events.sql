-- Webhooks signés (HMAC-SHA256, en-tête X-RealStack-Signature) + historique des livraisons
CREATE TABLE IF NOT EXISTS cms_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  name text NOT NULL,
  url text NOT NULL,
  events jsonb NOT NULL DEFAULT '[]'::jsonb,
  secret text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  headers_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_webhooks_site_idx ON cms_webhooks (site_id, enabled);

CREATE TABLE IF NOT EXISTS cms_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES cms_webhooks(id),
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status_code integer,
  latency_ms integer,
  attempt integer NOT NULL DEFAULT 1,
  delivered boolean NOT NULL DEFAULT false,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_webhook_deliveries_hook_idx ON cms_webhook_deliveries (webhook_id, created_at DESC);

-- Publication programmée : unpublish différé (publish différé = scheduled_at existant)
ALTER TABLE cms_documents ADD COLUMN IF NOT EXISTS scheduled_unpublish_at timestamptz;
CREATE INDEX IF NOT EXISTS cms_docs_scheduled_idx
  ON cms_documents (scheduled_at) WHERE deleted_at IS NULL AND status = 'scheduled';
