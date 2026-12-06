-- Hub Expo : registre d'apps (branding/navigation/feature flags) + releases OTA (protocole Expo Updates)
CREATE TABLE IF NOT EXISTS cms_expo_apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  slug text NOT NULL,
  name text NOT NULL,
  ios_bundle_id text,
  android_package text,
  runtime_version text NOT NULL DEFAULT '1.0.0',
  branding_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  navigation_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  feature_flags_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id, slug)
);

CREATE TABLE IF NOT EXISTS cms_expo_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id uuid NOT NULL REFERENCES cms_expo_apps(id),
  channel text NOT NULL DEFAULT 'production' CHECK (channel IN ('dev', 'staging', 'production')),
  runtime_version text NOT NULL,
  platform text NOT NULL DEFAULT 'all' CHECK (platform IN ('ios', 'android', 'all')),
  bundle_asset_id uuid,
  assets_manifest_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  commit_sha text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_expo_releases_app_idx ON cms_expo_releases (app_id, is_active, created_at DESC);
