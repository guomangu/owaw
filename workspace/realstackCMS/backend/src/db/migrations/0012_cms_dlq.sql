-- Phase 2 / D17 : Dead Letter Queue inspectable (webhooks et jobs en échec définitif, rejeu manuel).
-- Pas de ON DELETE CASCADE (invariant du dépôt) : nettoyage applicatif côté store.
CREATE TABLE IF NOT EXISTS cms_dlq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid REFERENCES cms_sites(id),
  kind text NOT NULL, -- 'webhook' | 'job'
  ref_id text NOT NULL, -- webhookId ou jobId BullMQ
  event_type text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts integer NOT NULL DEFAULT 1,
  last_error text,
  status text NOT NULL DEFAULT 'failed', -- 'failed' | 'replayed'
  failed_at timestamptz NOT NULL DEFAULT now(),
  replayed_at timestamptz
);
CREATE INDEX IF NOT EXISTS cms_dlq_site_idx ON cms_dlq (site_id, status);
CREATE INDEX IF NOT EXISTS cms_dlq_ref_idx ON cms_dlq (kind, ref_id);
