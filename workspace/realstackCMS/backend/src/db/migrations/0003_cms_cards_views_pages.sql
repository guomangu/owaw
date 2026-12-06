-- 1. Modèles de Cartes Récurssives
CREATE TABLE IF NOT EXISTS cms_card_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  uid text NOT NULL,
  name text NOT NULL,
  entity_uid text NOT NULL,
  default_depth integer NOT NULL DEFAULT 2 CHECK (default_depth BETWEEN 1 AND 3),
  layout_variant text NOT NULL DEFAULT 'stack'
    CHECK (layout_variant IN ('stack', 'row', 'hero', 'compact', 'map_pin', 'kanban')),
  slots jsonb NOT NULL DEFAULT '{}'::jsonb,
  style_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  interaction_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_cards_site_uid_idx
  ON cms_card_templates (site_id, uid) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_cards_site_entity_idx
  ON cms_card_templates (site_id, entity_uid) WHERE deleted_at IS NULL;

-- 2. Vues déclaratives (Requêtes Strapi-like + Mode d'affichage)
CREATE TABLE IF NOT EXISTS cms_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  uid text NOT NULL,
  name text NOT NULL,
  entity_uid text NOT NULL,
  query_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  exposed_filters jsonb NOT NULL DEFAULT '[]'::jsonb,
  display_mode text NOT NULL DEFAULT 'grid'
    CHECK (display_mode IN ('grid', 'list', 'map', 'table', 'kanban', 'carousel')),
  card_template_uid text NOT NULL,
  layout_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  cache_ttl_sec integer NOT NULL DEFAULT 60,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_views_site_uid_idx
  ON cms_views (site_id, uid) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_views_site_entity_idx
  ON cms_views (site_id, entity_uid) WHERE deleted_at IS NULL;

-- 3. Pages et assemblage de sections L1
CREATE TABLE IF NOT EXISTS cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  slug text NOT NULL,
  path text NOT NULL,
  title text NOT NULL,
  page_kind text NOT NULL DEFAULT 'static'
    CHECK (page_kind IN ('static', 'collection', 'entity_detail')),
  bound_entity_uid text,
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  locale text NOT NULL DEFAULT 'fr',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_pages_site_path_locale_idx
  ON cms_pages (site_id, path, locale) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cms_pages_site_status_idx
  ON cms_pages (site_id, status) WHERE deleted_at IS NULL;

-- 4. Alias d'URL & Redirections 301 automatiques (Pathauto)
CREATE TABLE IF NOT EXISTS cms_url_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES cms_sites(id),
  source_path text NOT NULL,
  target_path text NOT NULL,
  http_code integer NOT NULL DEFAULT 301 CHECK (http_code IN (301, 302, 307, 308)),
  entity_doc_id uuid REFERENCES cms_documents(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS cms_url_aliases_site_src_idx
  ON cms_url_aliases (site_id, source_path);
