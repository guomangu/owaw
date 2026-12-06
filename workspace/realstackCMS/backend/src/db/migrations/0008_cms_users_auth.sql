-- Auth utilisateurs Studio : mot de passe (Argon2id), sessions rotatives, invitations, membres par site (RBAC ligne/champ)
ALTER TABLE cms_users ADD COLUMN IF NOT EXISTS password_hash text;

CREATE TABLE IF NOT EXISTS cms_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cms_users(id),
  access_token_hash text NOT NULL UNIQUE,
  refresh_token_hash text NOT NULL UNIQUE,
  user_agent text,
  ip text,
  expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_sessions_user_idx ON cms_sessions (user_id, revoked_at);

CREATE TABLE IF NOT EXISTS cms_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  site_id uuid REFERENCES cms_sites(id),
  role_slug text NOT NULL DEFAULT 'editor' REFERENCES cms_roles(slug),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_invitations_email_idx ON cms_invitations (email);

CREATE TABLE IF NOT EXISTS cms_site_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cms_users(id),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  role_slug text NOT NULL REFERENCES cms_roles(slug),
  row_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  field_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, site_id)
);
