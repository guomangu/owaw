-- 1. Rôles RBAC
CREATE TABLE IF NOT EXISTS cms_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO cms_roles (slug, name, permissions, is_system) VALUES
  ('admin', 'Administrateur', '["*"]'::jsonb, true),
  ('architect', 'Architecte', '["site:*","schema:*","cards:*","views:*","pages:*","content:*","ai:read"]'::jsonb, true),
  ('editor', 'Éditeur', '["content:*","media:*","views:read","cards:read","pages:read"]'::jsonb, true),
  ('viewer', 'Lecteur', '["content:read","views:read","pages:read"]'::jsonb, true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Utilisateurs (Authentification Frictionless PIN / Magic Link + Soft-Delete)
CREATE TABLE IF NOT EXISTS cms_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  pin_hash text,
  magic_token_hash text,
  magic_expires_at timestamptz,
  role_slug text NOT NULL DEFAULT 'viewer' REFERENCES cms_roles(slug),
  account_status text NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'DELETED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Tokens API & IA scopés
CREATE TABLE IF NOT EXISTS cms_api_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  token_prefix text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  actor_kind text NOT NULL DEFAULT 'ai' CHECK (actor_kind IN ('ai', 'service', 'personal')),
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  allowed_site_ids jsonb,
  rate_limit_rpm integer NOT NULL DEFAULT 120,
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_api_tokens_kind_idx ON cms_api_tokens (actor_kind) WHERE revoked_at IS NULL;

-- 4. Snapshots de configuration (Export Config-as-Code & Rollback Blueprint IA)
CREATE TABLE IF NOT EXISTS cms_config_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  label text NOT NULL,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('ai_blueprint', 'manual', 'pre_rollback')),
  actor_id text,
  idempotency_key text,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_snapshots_idempotency_idx
  ON cms_config_snapshots (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS cms_snapshots_site_recent_idx
  ON cms_config_snapshots (site_id, created_at DESC);

-- 5. Journal d'audit immuable
CREATE TABLE IF NOT EXISTS cms_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid,
  actor_type text NOT NULL CHECK (actor_type IN ('user', 'ai', 'harvester', 'system')),
  actor_id text,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  diff_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_audit_site_recent_idx ON cms_audit_logs (site_id, created_at DESC);
CREATE INDEX IF NOT EXISTS cms_audit_resource_idx ON cms_audit_logs (resource_type, resource_id);
